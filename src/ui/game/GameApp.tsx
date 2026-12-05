/**
 * Écran du jeu : le garage au centre, le produit en cours en haut, la date et la trésorerie à droite,
 * lecture/pause, vitesse et un bouton principal contextuel en bas.
 * Le temps avance seul (une semaine toutes les 4 s à ×1) et s'arrête à chaque décision, fenêtre ouverte,
 * onglet masqué ou pause. Rien n'avance hors ligne : le jeu fermé, le calendrier est figé.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PHASES, WEEK_MS, type ArchId, type AudienceId } from '../../content/hardware';
import {
  archDef,
  audienceDef,
  bankrupt,
  chooseHardware,
  chooseStyle,
  dateLabel,
  devProduct,
  eur,
  lastWeekNet,
  nextAction,
  num,
  phaseIndex,
  releaseProduct,
  seeded,
  startProduct,
  tick,
  waitingDecision,
  ack,
  type Product,
} from '../../game/engine';
import { Icon } from '../common/Icon';
import type { Updates } from '../updates';
import { BankruptDialog, HardwareDialog, InboxDialog, NewProductDialog, ReleaseDialog, StyleDialog } from './Dialogs';
import { Garage, type Bubble, type GarageTarget } from './Garage';
import { Office, ProductCards, type OfficeTab } from './Office';
import type { GameSession } from './useGameSession';

interface Props {
  session: GameSession;
  updates: Updates;
}

type Dialog = 'none' | 'new' | 'hardware' | 'style' | 'release' | 'inbox';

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
  const inPhase = p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review' ? 1 : p.phaseWeek / PHASES[ph].weeks;
  return Math.min(1, (ph + inPhase) / PHASES.length);
}

export function GameApp({ session, updates }: Props) {
  const s = session.world;
  const readOnly = session.role !== 'writer';
  const reduced = useReducedMotion();
  const hidden = useHidden();
  const [dialog, setDialog] = useState<Dialog>('none');
  const [office, setOffice] = useState<OfficeTab | null>(null);
  const [paused, setPaused] = useState(false);
  const [later, setLater] = useState<string | null>(null);
  const [speed, setSpeed] = useState<number>(() => {
    const v = Number(load(SPEED_KEY));
    return v === 2 || v === 4 ? v : 1;
  });
  const mainBtn = useRef<HTMLButtonElement>(null);

  const action = nextAction(s);
  const dev = devProduct(s);
  const broke = bankrupt(s);
  const actionKey = action.kind === 'inbox' ? `inbox:${action.item.id}` : action.kind === 'new' || action.kind === 'dev' ? action.kind : `${action.kind}:${action.product.id}`;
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
              : hidden
                ? 'Onglet masqué'
                : paused
                  ? 'En pause'
                  : null;
  const running = stopReason === null;

  // Horloge : une semaine toutes les WEEK_MS / vitesse.
  // `epoch` relance le fil de la semaine affiché sous la date à chaque redémarrage de l'horloge.
  const run = session.run;
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    if (!running) return;
    setEpoch((e) => e + 1);
    const t = window.setInterval(() => run(tick, true), WEEK_MS / speed);
    return () => window.clearInterval(t);
  }, [running, speed, run]);

  // Les décisions s'ouvrent d'elles-mêmes, sauf si le joueur a choisi « Plus tard » pour celle-ci.
  useEffect(() => {
    if (readOnly || dialog !== 'none' || office || later === actionKey) return;
    if (action.kind === 'hardware') setDialog('hardware');
    else if (action.kind === 'style') setDialog('style');
    else if (action.kind === 'release') setDialog('release');
    else if (action.kind === 'inbox') setDialog('inbox');
  }, [actionKey, action.kind, dialog, office, later, readOnly]);

  const close = useCallback(() => {
    setLater(actionKey);
    setDialog('none');
    window.setTimeout(() => mainBtn.current?.focus(), 0);
  }, [actionKey]);

  const openMain = () => {
    if (readOnly && action.kind !== 'inbox') return;
    setLater(null);
    if (action.kind === 'new') setDialog('new');
    else if (action.kind === 'hardware') setDialog('hardware');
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

  // Bulles : les points gagnés la semaine écoulée, rejoués pendant la semaine en cours.
  const last = dev?.dev.at(-1);
  const working = !!dev && (dev.status === 'conception' || dev.status === 'prototype' || dev.status === 'finitions');
  const bubbles = useMemo<Bubble[]>(() => {
    if (!dev || !last || reduced || last.week !== s.week - 1) return [];
    const make = (kind: 'tech' | 'design', pts: number) =>
      Array.from({ length: Math.min(6, Math.ceil(pts / 5)) }, (_, i) => ({
        key: `${last.week}-${kind}-${i}`,
        kind,
        dx: Math.round((seeded(`${dev.id}:${last.week}:${kind}:${i}`) * 2 - 1) * 26),
        delay: seeded(`${dev.id}:${last.week}:${kind}:${i}:d`) * 0.7,
      }));
    return [...make('tech', last.tech), ...make('design', last.design)];
  }, [dev, last, reduced, s.week]);

  const onGarage = (t: GarageTarget) => {
    if (t === 'bench' && dev && !readOnly) openMain();
    else setOffice('stats');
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
              : `${STEP_LABEL[action.product.status]}…`;
  const net = lastWeekNet(s);
  const weekMs = WEEK_MS / speed;

  return (
    <div className={`g-root${reduced ? ' is-reduced' : ''}${running ? '' : ' is-paused'}`} style={{ ['--g-week' as string]: `${weekMs}ms` }}>
      <header className="g-top">
        <div className="g-brand">
          <span className="logo" aria-hidden="true">
            <Icon name="cube" size={20} />
          </span>
          <h1>IdleDataLab</h1>
          <button type="button" className="g-icon tip-below" aria-label="Statistiques" data-tip="Statistiques" onClick={() => setOffice('stats')}>
            <Icon name="chart" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Journal" data-tip="Journal" onClick={() => setOffice('journal')}>
            <Icon name="list" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Partie et mises à jour" data-tip="Partie" onClick={() => setOffice('partie')}>
            <Icon name="folder" size={18} />
          </button>
        </div>
        {dev ? <DevCard product={dev} /> : <IdleCard />}
        <dl className="g-card g-clock">
          <div>
            <dt>Date</dt>
            <dd>
              <strong>{dateLabel(s.week)}</strong>
              <span className="g-weekbar" aria-hidden="true">
                <i key={`${s.week}-${epoch}`} />
              </span>
            </dd>
          </div>
          <div>
            <dt>Trésorerie</dt>
            <dd>
              <strong className={s.cash < 0 ? 'neg' : ''}>{eur(s.cash)}</strong>
              <span className={`g-sub ${net >= 0 ? 'pos' : 'neg'}`}>
                {net >= 0 ? '+' : '−'}
                {eur(Math.abs(net))}/sem
              </span>
            </dd>
          </div>
          <div>
            <dt>Fans</dt>
            <dd>
              <strong>{num(s.fans)}</strong>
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

      <main className="g-stage">
        <Garage world={s} bubbles={running ? bubbles : []} working={working && running} speed={speed} onOpen={onGarage} />
        <ProductCards world={s} onOpen={() => setOffice('stats')} />
      </main>

      <footer className="g-bottom">
        <div className="g-speed" role="group" aria-label="Temps">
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
          <span className="g-sub g-state" role="status">
            {stopReason ?? 'Le temps passe'}
          </span>
        </div>
        <button ref={mainBtn} type="button" className="g-main" disabled={(readOnly && action.kind !== 'inbox') || action.kind === 'dev'} onClick={openMain}>
          {mainLabel}
          {action.kind !== 'dev' && <kbd aria-hidden="true">Entrée</kbd>}
        </button>
        <div className="g-side-actions" />
      </footer>

      {dialog === 'new' && !dev && (
        <NewProductDialog
          world={s}
          readOnly={readOnly}
          onClose={close}
          onStart={(arch: ArchId, aud: AudienceId, name: string) => {
            if (session.run((w) => startProduct(w, arch, aud, name))) {
              setDialog('none');
              setPaused(false);
            }
          }}
        />
      )}
      {dialog === 'hardware' && dev?.status === 'needHardware' && (
        <HardwareDialog
          key={dev.id}
          world={s}
          product={dev}
          readOnly={readOnly}
          onClose={close}
          onConfirm={(parts, effort) => {
            if (session.run((w) => chooseHardware(w, dev.id, parts, effort))) setDialog('none');
          }}
        />
      )}
      {dialog === 'style' && dev?.status === 'needStyle' && (
        <StyleDialog
          key={dev.id}
          world={s}
          product={dev}
          readOnly={readOnly}
          onClose={close}
          onConfirm={(style) => {
            if (session.run((w) => chooseStyle(w, dev.id, style))) setDialog('none');
          }}
        />
      )}
      {dialog === 'release' && dev?.status === 'review' && (
        <ReleaseDialog
          key={dev.id}
          product={dev}
          readOnly={readOnly}
          onClose={close}
          onRelease={(price) => {
            if (session.run((w) => releaseProduct(w, dev.id, price))) setDialog('none');
          }}
        />
      )}
      {dialog === 'inbox' && action.kind === 'inbox' && (
        <InboxDialog
          key={action.item.id}
          item={action.item}
          readOnly={readOnly}
          onAck={() => {
            const id = action.item.id;
            if (!readOnly) session.run((w) => ack(w, id));
            setDialog('none');
          }}
        />
      )}
      {broke && dialog === 'none' && !office && session.role === 'writer' && <BankruptDialog world={s} readOnly={readOnly} onRestart={session.newGame} onExport={session.exportSave} />}
      <Office
        session={session}
        updates={updates}
        tab={office}
        onTab={setOffice}
        onClose={() => setOffice(null)}
        onNew={() => {
          setOffice(null);
          if (!devProduct(s)) setDialog('new');
        }}
      />
    </div>
  );
}

function DevCard({ product: p }: { product: Product }) {
  const pct = Math.round(progressOf(p) * 100);
  return (
    <section className="g-card g-project" aria-label="Produit en développement">
      <p className="g-kicker">
        {archDef(p.arch).label} · {audienceDef(p.audience).label}
      </p>
      <h2>{p.name}</h2>
      <p className="g-phase">{STEP_LABEL[p.status]}</p>
      <div className="g-devbar" role="progressbar" aria-label="Avancement du développement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
        {PHASES.slice(1).map((_, k) => (
          <b key={k} style={{ left: `${((k + 1) / PHASES.length) * 100}%` }} />
        ))}
      </div>
      <div className="g-pills">
        <span className="g-stat g-stat-tech">
          Technique <strong>{p.tech}</strong>
        </span>
        <span className="g-stat g-stat-design">
          Design <strong>{p.design}</strong>
        </span>
      </div>
    </section>
  );
}

function IdleCard() {
  return (
    <section className="g-card g-project" aria-label="Produit">
      <p className="g-kicker">Garage</p>
      <h2>Aucun produit en développement</h2>
      <p className="g-sub">Lance un nouveau produit : architecture, clientèle, puis composants et style.</p>
    </section>
  );
}
