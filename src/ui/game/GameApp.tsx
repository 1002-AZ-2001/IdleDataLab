/**
 * Écran du jeu : le garage au centre, le produit en cours en haut, la date et la trésorerie à droite,
 * lecture/pause, vitesse et un bouton principal contextuel en bas.
 * Le temps avance seul (une semaine toutes les 4 s à ×1) et s'arrête à chaque décision, fenêtre ouverte,
 * onglet masqué ou pause. Rien n'avance hors ligne : le jeu fermé, le calendrier est figé.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ARCHS, PHASES, RESEARCH, RESEARCH_FAMILIES, STAFF, WEEK_MS, partsOf, type ArchId, type AudienceId } from '../../content/hardware';
import {
  activeContracts,
  isNews,
  shortEur,
  archDef,
  audienceDef,
  bankrupt,
  bookShow,
  buyCampaign,
  clientDef,
  projectCount,
  calYear,
  chooseHardware,
  chooseStyle,
  dateLabel,
  devProducts,
  eur,
  hudEur,
  locationDef,
  lastWeekNet,
  nextAction,
  num,
  phaseIndex,
  phaseWeeks,
  releaseProduct,
  research,
  restructure,
  restructureLock,
  seeded,
  startProduct,
  successorName,
  releasedRivals,
  companyDef,
  tick,
  waitingDecision,
  firstProjectPending,
  ack,
  ignoreFlaw,
  recallProduct,
  type Contract,
  type Product,
  logoOf,
  setIdentity,
} from '../../game/engine';
import { Icon } from '../common/Icon';
import { CompanyLogo } from '../common/Logo';
import type { Updates } from '../updates';
import { CompanyNameDialog, HardwareDialog, InboxDialog, MarketingDialog, NewProductDialog, ReleaseDialog, type ProductPreset, ShowDialog, StyleDialog } from './Dialogs';
import { BankruptDialog, CashBanner, CashDialog, useCashOffer } from './CashAlert';
import { GuideCard } from './Guide';
import { viewsOf, type CameraView } from './scene/map';
import { useLevel } from './scene/useLevel';
import { SceneView } from './scene/SceneView';
import { useLightweight3D, useMotionPreference } from './scene/scenePrefs';
import { MuteButton } from './SoundSettings';
import { useGameSound } from './useGameSound';
import type { Bubble, GarageTarget } from './scene/types';
import { Office, type OfficeTab } from './Office';
import { ProductCards } from './office/ProductCards';
import type { GameSession } from './useGameSession';
import { guidePulse } from '../../game/guide';

interface Props {
  session: GameSession;
  updates: Updates;
}

type Dialog = 'none' | 'new' | 'hardware' | 'style' | 'release' | 'inbox' | 'marketing' | 'rename' | 'cash';

const SPEED_KEY = 'idledatalab-speed';

function store(k: string, v: string): void {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* stockage local indisponible : la préférence n'est pas gardée */
  }
}
function load(k: string): string | null {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
}

function useReducedMotion(): boolean {
  const [r, setR] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!m) return;
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
}

function useHidden(): boolean {
  const [h, setH] = useState(() => typeof document !== 'undefined' && document.visibilityState === 'hidden');
  useEffect(() => {
    const on = () => setH(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return h;
}

const STEP_LABEL: Record<Product['status'], string> = {
  conception: 'Conception',
  needHardware: 'Choix des composants',
  prototype: 'Prototype',
  needStyle: 'Choix de l’esthétique',
  finitions: 'Finitions',
  review: 'Tests de la presse',
  market: 'En vente',
  retired: 'Terminé',
};

/** Avancement global (0 à 1) d'un produit en développement. */
function progressOf(p: Product): number {
  const ph = phaseIndex(p);
  const inPhase = p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review' ? 1 : p.phaseWeek / phaseWeeks(p, ph);
  return Math.min(1, (ph + inPhase) / PHASES.length);
}

const FIRST_PROJECT = 'Lance un premier projet';

export function GameApp({ session, updates }: Props) {
  const s = session.world;
  const readOnly = session.role !== 'writer';
  const motion = useMotionPreference();
  const [lightweight] = useLightweight3D();
  const reduced = useReducedMotion() || motion.calm;
  const [{ view, shot }, setView] = useState<{ view: CameraView; shot: number }>({ view: 'all', shot: 0 });
  const views = useMemo(() => viewsOf(s), [s]);
  const [level, setLevel] = useLevel(s);
  const focus = views.some(([id]) => id === view) ? view : 'all';
  const newsCount = s.inbox.filter(isNews).length;
  const hidden = useHidden();
  const [dialog, setDialog] = useState<Dialog>('none');
  const [preset, setPreset] = useState<ProductPreset | null>(null);
  const [office, setOffice] = useState<OfficeTab | null>(null);
  const [paused, setPaused] = useState(false);
  const [later, setLater] = useState<string | null>(null);
  // Produit dont la fenêtre Marketing est ouverte.
  const [mkt, setMkt] = useState<string | null>(null);
  const [speed, setSpeed] = useState<number>(() => {
    const v = Number(load(SPEED_KEY));
    return v === 2 || v === 4 ? v : 1;
  });
  const mainBtn = useRef<HTMLButtonElement>(null);

  // Bandeau de la nouvelle année (avec ce qui apparaît), quand le calendrier avance.
  const year = calYear(s);
  const prev = useRef({ year, week: s.week });
  const [era, setEra] = useState<number | null>(null);
  useEffect(() => {
    // Seulement quand le temps passe (pas à l'import d'une partie).
    if (year > prev.current.year && s.week - prev.current.week <= 2) setEra(year);
    prev.current = { year, week: s.week };
  }, [year, s.week]);
  const eraText = (y: number) => {
    const archs = ARCHS.filter((a) => a.year === y && a.year > s.startYear).map((a) => a.label);
    if (archs.length) return `Nouveau : ${archs.join(', ')}`;
    const parts = RESEARCH_FAMILIES.flatMap((sl) => partsOf(sl, y)).filter((c) => c.year === y).length;
    return parts ? `${parts} nouveau${parts > 1 ? 'x' : ''} composant${parts > 1 ? 's' : ''} à rechercher` : '';
  };

  const action = nextAction(s);
  const devs = devProducts(s);
  const deals = activeContracts(s);
  const room = projectCount(s) < locationDef(s.location).parallel;
  // Produit visé par la décision en cours (composants, esthétique ou sortie).
  const target = action.kind === 'hardware' || action.kind === 'style' || action.kind === 'release' ? action.product : null;
  const broke = bankrupt(s);
  const actionKey =
    action.kind === 'inbox' ? `inbox:${action.item.id}` : action.kind === 'new' || action.kind === 'dev' || action.kind === 'contract' ? action.kind : `${action.kind}:${action.product.id}`;
  const decision = waitingDecision(s) || action.kind === 'inbox';

  // Pourquoi le temps est arrêté (affiché à côté du bouton lecture).
  const stopReason =
    session.role === 'loading'
      ? 'Chargement…'
      : readOnly
        ? 'Lecture seule'
        : broke
          ? 'Faillite'
          : dialog !== 'none' || office
            ? 'Fenêtre ouverte'
            : decision
              ? 'Décision à prendre'
              : firstProjectPending(s)
                ? FIRST_PROJECT
                : hidden
                  ? 'Onglet masqué'
                  : paused
                    ? 'En pause'
                    : null;
  const running = stopReason === null;
  // Avant le premier projet, le temps attend mais la rue vit déjà (lot 67) ; le bouton pause l'arrête.
  const streetAlive = running || (stopReason === FIRST_PROJECT && !paused && !hidden);
  useGameSound({ room: s.location, quiet: !running, hidden, active: !readOnly });

  // Horloge : une semaine toutes les WEEK_MS / vitesse.
  // `epoch` relance le fil de la semaine affiché sous la date à chaque redémarrage de l'horloge.
  const run = session.run;
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    if (!running) return;
    // oxlint-disable-next-line react/set-state-in-effect -- le fil doit repartir en même temps que l'horloge
    setEpoch((e) => e + 1);
    const t = window.setInterval(() => run(tick, true), WEEK_MS / speed);
    return () => window.clearInterval(t);
  }, [running, speed, run]);

  // Les décisions s'ouvrent d'elles-mêmes, sauf si le joueur a choisi « Plus tard » pour celle-ci.
  useEffect(() => {
    if (readOnly || dialog !== 'none' || office || later === actionKey) return;
    // oxlint-disable-next-line react/set-state-in-effect -- la décision vient de l'horloge du jeu, pas d'un clic
    if (action.kind === 'hardware') setDialog('hardware');
    else if (action.kind === 'style') setDialog('style');
    else if (action.kind === 'release') setDialog('release');
    else if (action.kind === 'inbox') setDialog('inbox');
  }, [actionKey, action.kind, dialog, office, later, readOnly]);

  // Dette trop lourde (lot 50) : la fenêtre s'ouvre une fois, après les décisions en attente.
  const openCash = useCallback(() => setDialog('cash'), []);
  useCashOffer(!broke && restructureLock(s) === null, !readOnly && dialog === 'none' && !office && (!decision || later === actionKey), openCash);

  const close = useCallback(() => {
    setLater(actionKey);
    setDialog('none');
    window.setTimeout(() => mainBtn.current?.focus(), 0);
  }, [actionKey]);

  const openMain = () => {
    if (readOnly && action.kind !== 'inbox') return;
    setLater(null);
    if (action.kind === 'new') {
      setPreset(null);
      setDialog('new');
    } else if (action.kind === 'hardware') setDialog('hardware');
    else if (action.kind === 'style') setDialog('style');
    else if (action.kind === 'release') setDialog('release');
    else if (action.kind === 'inbox') setDialog('inbox');
    else setOffice('stats');
  };

  // Raccourcis : Espace = lecture/pause ; Entrée = action principale.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const t = ev.target as HTMLElement;
      const onControl = t !== document.body && !!t.closest('button, input, select, textarea, a, [role="button"]');
      if (onControl) return;
      if (ev.key === ' ') {
        ev.preventDefault();
        setPaused((p) => !p);
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        openMain();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const setSpeedSaved = (v: number) => {
    setSpeed(v);
    store(SPEED_KEY, String(v));
    setPaused(false);
  };

  // Bulles : les points gagnés la semaine écoulée, rejoués pendant la semaine en cours,
  // au-dessus de l'écran de chacun (fondateur et employés).
  const working = deals.length > 0 || devs.some((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions');
  const lastWeek = s.week - 1;
  // Produits et contrats qui ont avancé la semaine écoulée.
  const fresh = [...devs, ...s.contracts].filter((p) => p.dev.at(-1)?.week === lastWeek);
  const freshKey = fresh.map((p) => p.id).join(',');
  const bubbles = useMemo<Bubble[]>(() => {
    if (reduced) return [];
    const make = (seat: number, kind: Bubble['kind'], pts: number, cap: number, per = 5) =>
      Array.from({ length: Math.min(cap, Math.ceil(pts / per)) }, (_, i) => ({
        key: `${lastWeek}-${seat}-${kind}-${i}`,
        seat,
        kind,
        dx: Math.round((seeded(`${seat}:${lastWeek}:${kind}:${i}`) * 2 - 1) * 26),
        delay: seeded(`${seat}:${lastWeek}:${kind}:${i}:d`) * 0.7,
      }));
    // Les chercheurs font sortir des bulles R chaque semaine, même sans produit en cours.
    const lab = s.staff.flatMap((e, i) => (e.role === 'chercheur' ? make(i + 1, 'research', e.research * RESEARCH.perStat, 3, 2) : []));
    if (!fresh.length) return lab;
    const tot = fresh.reduce((a, p) => ({ tech: a.tech + p.dev.at(-1)!.tech, design: a.design + p.dev.at(-1)!.design }), { tech: 0, design: 0 });
    const rp = fresh.reduce((a, p) => a + (p.dev.at(-1)!.research ?? 0), 0);
    // Phase jouée la semaine écoulée : celle du statut, ou la précédente si une décision vient de l'arrêter.
    const q = fresh.find((x): x is Product => 'arch' in x);
    const ph = !q ? 0 : q.status === 'needHardware' ? 0 : q.status === 'needStyle' ? 1 : q.status === 'review' ? 2 : phaseIndex(q);
    const f = STAFF.focus[ph];
    const workers = s.staff.map((e, i) => ({ seat: i + 1, tech: Math.round(e.tech * f.tech), design: Math.round(e.design * f.design) })).filter((w) => w.tech + w.design > 0);
    const founder = {
      seat: 0,
      tech: Math.max(0, tot.tech - workers.reduce((a, w) => a + w.tech, 0)),
      design: Math.max(0, tot.design - workers.reduce((a, w) => a + w.design, 0)),
    };
    return [
      ...[founder, ...workers].flatMap((w) => [...make(w.seat, 'tech', w.tech, w.seat ? 3 : 6), ...make(w.seat, 'design', w.design, w.seat ? 3 : 6)]),
      ...make(0, 'research', rp, 3, 2),
      ...lab,
    ];
    // oxlint-disable-next-line react/exhaustive-deps -- `fresh` est recréé à chaque rendu, `freshKey` le résume
  }, [freshKey, lastWeek, reduced, s.staff]);

  const onGarage = (t: GarageTarget) => {
    if (t === 'bench' && devs.length && !readOnly) {
      if (target) openMain();
      else {
        setMkt(devs.find(p => p.status === 'prototype' || p.status === 'finitions')?.id ?? devs[0].id);
        setDialog('marketing');
      }
    } else setOffice('stats');
  };

  const mainLabel =
    action.kind === 'new'
      ? 'Nouveau produit'
      : action.kind === 'hardware'
        ? 'Choisir les composants'
        : action.kind === 'style'
          ? 'Choisir l’esthétique'
          : action.kind === 'release'
            ? 'Voir les tests'
            : action.kind === 'inbox'
              ? 'Lire le message'
              : action.kind === 'contract'
                ? 'Contrat en cours…'
                : `${STEP_LABEL[action.product.status]}…`;
  const net = lastWeekNet(s);
  const weekMs = WEEK_MS / speed;

  return (
    <div
      className={`g-root${reduced ? ' is-reduced' : ''}${running ? '' : ' is-paused'}`}
      style={{ ['--g-week' as string]: `${weekMs}ms` }}
      data-guide-now={session.guideHidden ? undefined : (guidePulse(s) ?? undefined)}
    >
      <header className="g-top">
        <div className="g-brand">
          <CompanyLogo logo={logoOf(s)} name={s.companyName} size={36} />
          <h1 className="g-company-h">
            <button type="button" className="g-company tip-below" aria-label={`${s.companyName} : changer le nom ou le logo`} data-tip="Nom et logo" disabled={readOnly} onClick={() => setDialog('rename')}>
              <span>{s.companyName}</span>
              <Icon name="pencil" size={14} />
            </button>
          </h1>
          <button type="button" className="g-icon tip-below" aria-label="Statistiques" data-tip="Statistiques" onClick={() => setOffice('stats')}>
            <Icon name="chart" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Entreprise : lieu et équipe" data-tip="Entreprise" data-guide="atelier employe" onClick={() => setOffice('entreprise')}>
            <Icon name="building" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Recherche" data-tip="Recherche" data-guide="recherche" onClick={() => setOffice('recherche')}>
            <Icon name="test" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label={newsCount ? `Journal, ${newsCount} actualité${newsCount > 1 ? 's' : ''}` : 'Journal'} data-tip="Journal" onClick={() => setOffice('journal')}>
            <Icon name="list" size={18} />
            {newsCount > 0 && <span className="g-news-count" aria-hidden="true">{newsCount > 99 ? '99+' : newsCount}</span>}
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Partie et mises à jour" data-tip="Partie" onClick={() => setOffice('partie')}>
            <Icon name="folder" size={18} />
          </button>
        </div>
        {devs.length + deals.length ? (
          <div className="g-projects">
            {devs.map((p) => (
              <DevCard
                key={p.id}
                product={p}
                onMarketing={() => {
                  setMkt(p.id);
                  setDialog('marketing');
                }}
              />
            ))}
            {deals.map((c) => (
              <DealCard key={c.id} contract={c} week={s.week} onOpen={() => setOffice('contrats')} />
            ))}
          </div>
        ) : (
          <IdleCard place={locationDef(s.location).label} onContracts={() => setOffice('contrats')} />
        )}
        <dl className="g-card g-clock">
          <div>
            <dt>Date</dt>
            <dd>
              <strong>{dateLabel(s.week, s.startYear)}</strong>
              <span className="g-weekbar" aria-hidden="true">
                <i key={`${s.week}-${epoch}`} />
              </span>
            </dd>
          </div>
          <div>
            <dt>Trésorerie</dt>
            <dd>
              <strong title={eur(s.cash)} className={s.cash < 0 ? 'neg' : ''}>
                <span className="g-exact">{hudEur(s.cash)}</span><span className="g-compact">{shortEur(s.cash)}</span>
              </strong>
              <span className={`g-sub ${net >= 0 ? 'pos' : 'neg'}`}>
                {net >= 0 ? '+' : '−'}
                {shortEur(Math.abs(net))}/sem
              </span>
            </dd>
          </div>
          <div>
            <dt>Fans</dt>
            <dd>
              <strong>{num(s.fans)}</strong>
            </dd>
          </div>
          <div>
            <dt>Recherche</dt>
            <dd>
              <button type="button" className="g-rp" data-guide="recherche" aria-label={`${num(s.rp)} points de recherche : ouvrir la recherche`} onClick={() => setOffice('recherche')}>
                {num(s.rp)} pts
              </button>
            </dd>
          </div>
        </dl>
      </header>

      {session.role === 'reader' && (
        <p className="banner" role="status">
          La partie est ouverte dans un autre onglet. Cet onglet est en lecture seule.
        </p>
      )}
      {session.persistence === 'unavailable' && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : exporte ta partie (bouton Partie, en haut).
        </p>
      )}
      {session.notice && (
        <div className={`notice notice-${session.notice.kind}`} role={session.notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{session.notice.text}</span>
          <button type="button" className="g-icon" aria-label="Fermer le message" onClick={session.dismissNotice}>
            ✕
          </button>
        </div>
      )}

      {!broke && <CashBanner world={s} onOpen={openCash} />}

      <main className="g-stage">
        {!session.guideHidden && <GuideCard world={s} onHide={() => session.setGuideHidden(true)} />}
        <SceneView world={s} lightweight={lightweight} focus={focus} shot={shot} level={level} onLevel={setLevel} calm={reduced} bubbles={running ? bubbles : []} working={working && running && !reduced} running={running} streetAlive={streetAlive} speed={speed} onOpen={onGarage} />
        {era !== null && !reduced && (
          <div className="g-era" key={era} aria-hidden="true" onAnimationEnd={() => setEra(null)}>
            <strong>{era}</strong>
            {eraText(era) && <span>{eraText(era)}</span>}
          </div>
        )}
        <ProductCards world={s} onOpen={() => setOffice('stats')} />
      </main>

      <footer className="g-bottom">
        <div className="g-speed" role="group" aria-label="Temps et son">
          <button
            type="button"
            className="g-pill g-pill-icon"
            aria-label={paused ? 'Reprendre le temps' : 'Mettre le temps en pause'}
            onClick={() => setPaused((p) => !p)}
          >
            <Icon name={paused ? 'play' : 'pause'} size={16} />
          </button>
          {[1, 2, 4].map((v) => (
            <button key={v} type="button" className="g-pill" aria-pressed={speed === v} aria-label={`Vitesse ×${v}`} onClick={() => setSpeedSaved(v)}>
              ×{v}
            </button>
          ))}
          <MuteButton />
          <span className="g-sub g-state" role="status">
            {stopReason ?? 'Le temps passe'}
          </span>
        </div>
        <button ref={mainBtn} type="button" className="g-main" data-guide="produit composants esthetique sortie" disabled={(readOnly && action.kind !== 'inbox') || action.kind === 'dev' || action.kind === 'contract'} onClick={openMain}>
          {mainLabel}
          {action.kind !== 'dev' && action.kind !== 'contract' && <kbd aria-hidden="true">Entrée</kbd>}
        </button>
        <div className="g-side-actions g-views" role="group" aria-label="Cadrage">
          {views.length ? (
            views.map(([id, label]) => (
              <button type="button" className="g-pill" aria-pressed={focus === id} onClick={() => setView((v) => ({ view: id, shot: v.shot + 1 }))} key={id}>{label}</button>
            ))
          ) : (
            <button type="button" className="g-pill" onClick={() => setView((v) => ({ ...v, shot: v.shot + 1 }))}>Recadrer</button>
          )}
        </div>
      </footer>

      {dialog === 'new' && room && (
        <NewProductDialog
          key={preset?.prev ?? 'new'}
          world={s}
          readOnly={readOnly}
          preset={preset ?? undefined}
          onClose={() => {
            setPreset(null);
            close();
          }}
          onStart={(arch: ArchId, aud: AudienceId, name: string, line?: string, prev?: string) => {
            if (session.run((w) => startProduct(w, arch, aud, name, line, prev))) {
              setDialog('none');
              setPreset(null);
              setPaused(false);
            }
          }}
        />
      )}
      {dialog === 'hardware' && target?.status === 'needHardware' && (
        <HardwareDialog
          key={target.id}
          world={s}
          product={target}
          readOnly={readOnly}
          onClose={close}
          onConfirm={(parts, tune) => {
            if (session.run((w) => chooseHardware(w, target.id, parts, tune))) setDialog('none');
          }}
          onResearch={(id) => session.run((w) => research(w, id))}
        />
      )}
      {dialog === 'style' && target?.status === 'needStyle' && (
        <StyleDialog
          key={target.id}
          world={s}
          product={target}
          readOnly={readOnly}
          onClose={close}
          onConfirm={(style) => {
            if (session.run((w) => chooseStyle(w, target.id, style))) setDialog('none');
          }}
        />
      )}
      {dialog === 'release' && target?.status === 'review' && (
        <ReleaseDialog
          key={target.id}
          product={target}
          world={s}
          rivals={releasedRivals(s)
            .filter((r) => r.arch === target.arch && s.week - r.week < 20)
            .slice(0, 3)
            .map((r) => `${r.name} (${companyDef(r.company).label}, ${r.score.toLocaleString('fr-FR')}/10)`)}
          readOnly={readOnly}
          onClose={close}
          onRelease={(price, warranty, ink) => {
            if (session.run((w) => releaseProduct(w, target.id, price, warranty, ink))) setDialog('none');
          }}
        />
      )}
      {dialog === 'rename' && (
        <CompanyNameDialog
          kicker="IdleDataLab"
          title="Nom et logo de l’entreprise"
          text="Ils s’affichent partout : en-tête, parts de marché, enseigne. C’est gratuit."
          initial={s.companyName}
          initialLogo={s.logo}
          confirmLabel="Enregistrer"
          onClose={() => setDialog('none')}
          onConfirm={(name, logo) => {
            session.run((w) => setIdentity(w, name, logo));
            setDialog('none');
          }}
        />
      )}
      {dialog === 'marketing' && mkt && devs.some((p) => p.id === mkt) && (
        <MarketingDialog
          world={s}
          product={devs.find((p) => p.id === mkt)!}
          readOnly={readOnly}
          onClose={() => {
            setDialog('none');
            setMkt(null);
          }}
          onBuy={(id) => session.run((w) => buyCampaign(w, mkt, id))}
        />
      )}
      {dialog === 'inbox' && action.kind === 'inbox' && action.item.kind === 'show' && (
        <ShowDialog
          key={action.item.id}
          world={s}
          item={action.item}
          readOnly={readOnly}
          onBook={(stand) => {
            const id = action.item.id;
            if (session.run((w) => bookShow(w, id, stand))) setDialog('none');
          }}
          onSkip={() => {
            const id = action.item.id;
            if (!readOnly) session.run((w) => ack(w, id));
            setDialog('none');
          }}
        />
      )}
      {dialog === 'inbox' && action.kind === 'inbox' && action.item.kind !== 'show' && (
        <InboxDialog
          key={action.item.id}
          item={action.item}
          world={s}
          readOnly={readOnly}
          onAck={() => {
            // Un rappel attend un choix : fermer la fenêtre la remet à plus tard (bouton principal), sans la valider.
            if (action.item.kind === 'recall') return close();
            const id = action.item.id;
            if (!readOnly) session.run((w) => ack(w, id));
            setDialog('none');
          }}
          onRecall={() => {
            const ref = action.item.ref!;
            if (session.run((w) => recallProduct(w, ref))) setDialog('none');
          }}
          onIgnore={() => {
            const ref = action.item.ref!;
            if (session.run((w) => ignoreFlaw(w, ref))) setDialog('none');
          }}
        />
      )}
      {dialog === 'cash' && (
        <CashDialog
          world={s}
          readOnly={readOnly}
          onClose={close}
          onTab={(t) => {
            setDialog('none');
            setOffice(t);
          }}
          onRestructure={() => {
            if (session.run(restructure)) setDialog('none');
          }}
        />
      )}
      {broke && dialog === 'none' && !office && session.role === 'writer' && <BankruptDialog world={s} readOnly={readOnly} onRestructure={() => session.run(restructure)} onRestart={() => session.newGame(s.companyName, s.logo)} onExport={session.exportSave} />}
      <Office
        session={session}
        updates={updates}
        tab={office}
        onTab={setOffice}
        onClose={() => setOffice(null)}
        onNew={() => {
          if (!room || readOnly) return;
          setOffice(null);
          setPreset(null);
          setDialog('new');
        }}
        onSuccessor={(pid) => {
          const p = s.products.find((x) => x.id === pid);
          if (!p || projectCount(s) >= locationDef(s.location).parallel) return;
          setOffice(null);
          setPreset({ arch: p.arch, audience: p.audience, name: successorName(s, p.name), line: p.line, prev: p.id, prevName: p.name });
          setDialog('new');
        }}
      />
    </div>
  );
}

function DevCard({ product: p, onMarketing }: { product: Product; onMarketing(): void }) {
  const pct = Math.round(progressOf(p) * 100);
  return (
    <section className="g-card g-project" aria-label="Produit en développement">
      <button type="button" className="g-icon g-mkt" aria-label={`Marketing de ${p.name} : hype ${p.hype} sur 100`} title={`Marketing · hype ${p.hype}/100`} onClick={onMarketing}>
        <Icon name="megaphone" size={16} />
        {p.hype > 0 && <span className="g-mkt-n">{p.hype}</span>}
      </button>
      <p className="g-kicker">
        {archDef(p.arch).label} · {audienceDef(p.audience).label}
      </p>
      <h2>{p.name}</h2>
      <p className="g-phase"><span className={p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions' ? 'g-current-step' : undefined}>{STEP_LABEL[p.status]} </span><span className="g-next-step">
        {p.status === 'conception' ? '→ Composants' : p.status === 'prototype' ? '→ Style' : p.status === 'finitions' ? '→ Tests' : '· Décision'}
      </span></p>
      <div className="g-devbar" role="progressbar" aria-label="Avancement du développement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
        {PHASES.slice(1).map((_, k) => (
          <b key={k} style={{ left: `${((k + 1) / PHASES.length) * 100}%` }} />
        ))}
      </div>
      <div className="g-pills">
        <span className="g-stat g-stat-tech">
          <span className="g-stat-label">Technique</span> <strong>{p.tech}</strong>
        </span>
        <span className="g-stat g-stat-design">
          <span className="g-stat-label">Design</span> <strong>{p.design}</strong>
        </span>
      </div>
    </section>
  );
}

function DealCard({ contract: c, week, onOpen }: { contract: Contract; week: number; onOpen(): void }) {
  const cl = clientDef(c.client);
  const pct = Math.round(Math.min(1, (Math.min(c.techDone, c.tech) + Math.min(c.designDone, c.design)) / Math.max(1, c.tech + c.design)) * 100);
  const left = Math.max(0, (c.dueWeek ?? week) - week);
  return (
    <section className="g-card g-project g-deal-card" aria-label="Contrat en cours">
      <button type="button" className="g-icon g-mkt" aria-label="Ouvrir les contrats" title="Contrats" onClick={onOpen}>
        <Icon name="briefcase" size={16} />
      </button>
      <p className="g-kicker">Contrat · {cl.label}</p>
      <h2>{cl.job.charAt(0).toUpperCase() + cl.job.slice(1)}</h2>
      <p className="g-phase">
        Encore {left} semaine{left > 1 ? 's' : ''} · {eur(c.pay)}
      </p>
      <div className="g-devbar" role="progressbar" aria-label="Avancement du contrat" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="g-pills">
        <span className="g-stat g-stat-tech">
          <span className="g-stat-label">Technique</span> <strong>{Math.min(c.techDone, c.tech)}</strong>/{c.tech}
        </span>
        <span className="g-stat g-stat-design">
          <span className="g-stat-label">Design</span> <strong>{Math.min(c.designDone, c.design)}</strong>/{c.design}
        </span>
      </div>
    </section>
  );
}

function IdleCard({ place, onContracts }: { place: string; onContracts(): void }) {
  return (
    <section className="g-card g-project" aria-label="Produit">
      <p className="g-kicker">{place}</p>
      <h2>Aucun produit en développement</h2>
      <p className="g-sub">Lance un produit ou <button type="button" className="g-text-link" data-guide="contrat" onClick={onContracts}>consulte les contrats</button>.</p>
    </section>
  );
}
