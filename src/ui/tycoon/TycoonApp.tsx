/**
 * Mode Tycoon : le garage au centre, une carte projet en haut, la semaine et la trésorerie à droite,
 * un seul bouton contextuel en bas. Chaque décision est calculée par le moteur à la confirmation ;
 * la séquence animée ne fait que rejouer le résultat (vitesse, animations réduites ou rechargement n'y changent rien).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RECRUIT, SEASON_WEEKS, TOKENS, type PlanId, type TestId } from '../../content/tycoon';
import {
  ack,
  activeProject,
  confirmInstall,
  confirmPrep,
  confirmStage,
  confirmTest,
  declineProject,
  eur,
  freeWeek,
  labBusy,
  labProduct,
  launchEvent,
  nextAction,
  openBrief,
  physicalCapacity,
  projectDef,
  productsLastWeek,
  quoteOf,
  releaseProduct,
  reliability,
  segmentDef,
  startProduct,
  startProject,
  weeklyCosts,
  weeklyRevenue,
  type Activity,
  type Product,
  type Project,
  type Result,
  type TycoonState,
} from '../../tycoon/engine';
import { Icon } from '../career/Icon';
import type { Updates } from '../updates';
import { Bureau, type BureauTab } from './Bureau';
import { BriefDialog, EventDialog, FreeWeekDialog, InboxDialog, PhaseDialog } from './Decisions';
import { Garage, type GarageTarget, type Pose, type Spot } from './Garage';
import { LabStageDialog, LabStartDialog, ProductCards, ReleaseDialog, STAGE_STEPS } from './Lab';
import { STAGES } from '../../content/lab';
import type { TycoonSession } from './useTycoonSession';

interface Props {
  session: TycoonSession;
  updates: Updates;
  onHome(): void;
}

type Dialog = 'none' | 'brief' | 'phase' | 'event' | 'free' | 'inbox' | 'labStart' | 'labStage' | 'release';

interface Step {
  text: string;
  pose: Pose;
  at: Spot;
  ms: number;
  cut?: boolean;
  live?: boolean;
  reveal?: number;
}

interface Playback {
  title: string;
  steps: Step[];
  i: number;
  before: TycoonState;
  newEquip: string[];
  then: 'none' | 'inbox' | 'release';
}

type SeqKind = 'prep' | 'install' | 'test' | 'event' | 'lab' | Activity;

const SPEED_KEY = 'idledatalab-tycoon-speed';
const FIRST_START = 'idledatalab-tycoon-first-start';
const FIRST_MS = 'idledatalab-tycoon-first-ms';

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

const PHASES = ['Préparation', 'Installation', 'Essais', 'Rendez-vous'];
const PHASE_INDEX = { prep: 0, install: 1, test: 2, ready: 3, done: 4 } as const;

function spotOf(world: TycoonState, eid: string): Spot {
  return world.equipment.find((e) => e.id === eid)?.slot === 'B1' ? 'rackB' : 'rackA';
}

/** Construit la séquence à rejouer à partir de l'état avant et après la décision. */
function sequence(kind: SeqKind, before: TycoonState, after: TycoonState, pid: string | null): Omit<Playback, 'i' | 'before'> {
  const w = before.week;
  const p = pid && kind !== 'lab' ? after.projects.find((x) => x.id === pid)! : null;
  const def = p ? projectDef(p.id) : null;
  const newEquip = after.equipment.filter((e) => !before.equipment.some((b) => b.id === e.id)).map((e) => e.id);
  const steps: Step[] = [];
  let title = `Semaine ${w}`;
  if (kind === 'prep' && p && def) {
    title = `Semaine ${w} · Préparation`;
    steps.push({ text: `Tu écris la configuration de « ${p.name} ».`, pose: 'desk', at: 'desk', ms: 1300 });
    steps.push({
      text: `${p.capTokens} jeton(s) Capacité, ${TOKENS - (p.capTokens ?? 0)} Fiabilité : ${p.prepared} ${def.capacityUnit} préparé(s) pour ${quoteOf(p)!.load} demandé(s).`,
      pose: 'desk',
      at: 'desk',
      ms: 1700,
    });
    if (p.modelUsed) steps.push({ text: 'Plan déjà documenté : la semaine n’est pas consommée.', pose: 'desk', at: 'desk', ms: 1300 });
  } else if (kind === 'install' && p) {
    title = `Semaine ${w} · Installation`;
    const first = p.equipIds[0] ? spotOf(after, p.equipIds[0]) : 'rackA';
    steps.push({ text: `Tu descends le matériel pour « ${p.name} ».`, pose: 'walk', at: first, ms: 1200 });
    if (!newEquip.length) steps.push({ text: 'Le matériel déjà en place est réaffecté.', pose: 'rack', at: first, ms: 1200 });
    newEquip.forEach((eid, i) => {
      const e = after.equipment.find((x) => x.id === eid)!;
      if (i > 0 && spotOf(after, eid) !== spotOf(after, newEquip[i - 1])) steps.push({ text: 'Direction l’autre circuit.', pose: 'walk', at: spotOf(after, eid), ms: 900, reveal: i });
      steps.push({ text: `${e.label} monté sur le circuit ${e.slot === 'A1' ? 'A' : 'B'}.`, pose: 'rack', at: spotOf(after, eid), ms: 1200, reveal: i + 1 });
    });
    steps.push({ text: 'Câblage terminé, unités réservées. Retour au bureau.', pose: 'walk', at: 'desk', ms: 1200, reveal: newEquip.length });
  } else if (kind === 'test' && p && def && p.test) {
    title = `Semaine ${w} · Essais`;
    const t = p.test;
    const at = p.equipIds[0] ? spotOf(after, p.equipIds[0]) : 'rackA';
    steps.push({ text: `Essai : ${def.tests.find((x) => x.id === t.test)!.name.toLowerCase()}.`, pose: 'walk', at, ms: 1100 });
    if (t.test === 'failover') steps.push({ text: 'Tu coupes le circuit A pour de faux…', pose: 'rack', at, ms: 1300, cut: true });
    else steps.push({ text: t.test === 'restore' ? 'Un fichier de test est effacé, puis restauré…' : 'Montée en charge progressive…', pose: 'rack', at, ms: 1300 });
    steps.push({ text: t.detail, pose: 'rack', at, ms: 2200 });
    steps.push({ text: 'Retour au bureau.', pose: 'walk', at: 'desk', ms: 900 });
  } else if (kind === 'event' && p && def && p.outcome) {
    title = `Semaine ${w} · ${def.eventLabel}`;
    steps.push({ text: `${def.client} donne le signal.`, pose: 'desk', at: 'desk', ms: 1300, live: true });
    p.outcome.facts.forEach((f, i) => {
      steps.push({ text: f, pose: 'desk', at: 'desk', ms: 2000, live: true, cut: def.model === 'continuity' && i >= 1 });
    });
    steps.push({ text: `Fin. Note : ${p.outcome.note}/10.`, pose: 'desk', at: 'desk', ms: 1300 });
  } else if (kind === 'lab' && pid) {
    const pd = after.products.find((x) => x.id === pid)!;
    const st = STAGES[pd.kind][pd.stage - 1];
    const pts = pd.points[pd.stage - 1];
    title = `Semaine ${w} · Labo · ${st.label}`;
    steps.push({ text: `Tu travailles sur « ${pd.name} ».`, pose: 'desk', at: 'desk', ms: 1100 });
    steps.push({ text: st.axes.map((a, i) => `${a.label} ${pts[i]}`).join(' · '), pose: 'desk', at: 'desk', ms: 1500 });
    if (pd.status === 'ready') steps.push({ text: `Prototype terminé. Note : ${pd.note}/10.`, pose: 'walk', at: 'rackA', ms: 1500 });
  } else if (kind === 'support') {
    title = `Semaine ${w} · Support`;
    steps.push({ text: 'Tu fais le tour des machines et des demandes.', pose: 'walk', at: 'rackA', ms: 1200 });
    steps.push({ text: 'Mises à jour, câbles rangés, demandes traitées.', pose: 'rack', at: 'rackA', ms: 1400 });
    steps.push({ text: 'Retour au bureau.', pose: 'walk', at: 'desk', ms: 900 });
  } else if (kind === 'research') {
    title = `Semaine ${w} · Recherche`;
    steps.push({ text: 'Tu documentes tes plans livrés : rôles, dépendances, essais.', pose: 'desk', at: 'desk', ms: 1800 });
    steps.push({ text: 'Modèle de déploiement prêt.', pose: 'desk', at: 'desk', ms: 1200 });
  } else if (kind === 'sales') {
    title = `Semaine ${w} · Prospection`;
    steps.push({ text: 'Tu appelles les associations, organisateurs et studios du coin.', pose: 'desk', at: 'desk', ms: 1800 });
  } else if (kind === 'correction') {
    title = `Semaine ${w} · Correction`;
    steps.push({ text: 'Tu renforces la configuration et rejoues la recette.', pose: 'walk', at: 'rackA', ms: 1200 });
    steps.push({ text: 'Recette rejouée.', pose: 'rack', at: 'rackA', ms: 1200 });
    steps.push({ text: 'Retour au bureau.', pose: 'walk', at: 'desk', ms: 900 });
  }
  const weekPassed = after.week > before.week;
  if (after.recruit.hired && weekPassed && kind !== 'event' && steps.length) {
    steps.splice(1, 0, { text: `${RECRUIT.name} s’occupe ${after.recruit.post === 'support' ? 'du support' : 'de la prospection'}.`, pose: steps[0].pose, at: steps[0].at, ms: 900 });
  }
  const labReady = kind === 'lab' && !!pid && after.products.find((x) => x.id === pid)?.status === 'ready';
  return { title, steps, newEquip, then: kind === 'event' || kind === 'correction' ? 'inbox' : labReady ? 'release' : 'none' };
}

export function TycoonApp({ session, onHome }: Props) {
  const s = session.world;
  const readOnly = session.role !== 'writer';
  const reduced = useReducedMotion();
  const [dialog, setDialog] = useState<Dialog>('none');
  const [bureau, setBureau] = useState<BureauTab | null>(null);
  const [offerFrom, setOfferFrom] = useState<string | null>(null);
  const [speed, setSpeed] = useState<number>(() => {
    const v = Number(load(SPEED_KEY));
    return v === 2 || v === 4 ? v : 1;
  });
  const [play, setPlay] = useState<Playback | null>(null);
  const mainBtn = useRef<HTMLButtonElement>(null);

  const action = nextAction(s);
  const active = activeProject(s);
  const brief = openBrief(s);

  // Pendant la séquence, les cartes montrent la semaine rejouée ; l'état réel est déjà enregistré.
  const shown = play ? play.before : s;
  const step = play ? play.steps[Math.min(play.i, play.steps.length - 1)] : null;
  const hidden = useMemo(() => {
    if (!play) return new Set<string>();
    let revealed = 0;
    for (let k = 0; k <= play.i && k < play.steps.length; k++) revealed = play.steps[k].reveal ?? revealed;
    return new Set(play.newEquip.slice(revealed));
  }, [play]);

  const finish = useCallback(() => {
    setPlay((p) => {
      if (p?.then === 'inbox') setDialog('inbox');
      if (p?.then === 'release') setDialog('release');
      return null;
    });
    window.setTimeout(() => mainBtn.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!play) return;
    if (play.i >= play.steps.length) {
      finish();
      return;
    }
    const ms = reduced ? Math.min(play.steps[play.i].ms, 900) : play.steps[play.i].ms;
    const t = window.setTimeout(() => setPlay((p) => (p ? { ...p, i: p.i + 1 } : p)), ms / speed);
    return () => window.clearTimeout(t);
  }, [play, speed, reduced, finish]);

  const decide = (kind: SeqKind, pid: string | null, cmd: (w: TycoonState) => Result) => {
    const before = s;
    const box: { after: TycoonState | null } = { after: null };
    const ok = session.run((w) => {
      const r = cmd(w);
      if (r.ok) box.after = r.state;
      return r;
    });
    if (!ok || !box.after) return;
    setDialog('none');
    const seq = sequence(kind, before, box.after, pid);
    if (seq.steps.length) setPlay({ ...seq, i: 0, before });
    else if (seq.then === 'inbox') setDialog('inbox');
    else if (seq.then === 'release') setDialog('release');
  };

  const openMain = () => {
    if (play) return;
    if (action.kind === 'bilan') setDialog('inbox');
    else if (action.kind === 'event') setDialog('event');
    else if (action.kind === 'phase') setDialog('phase');
    else if (action.kind === 'lab') setDialog(action.product.status === 'ready' ? 'release' : 'labStage');
    else if (action.kind === 'brief') {
      if (action.project.id === 'docks' && !load(FIRST_START) && !load(FIRST_MS)) store(FIRST_START, String(Date.now()));
      setDialog('brief');
    } else setDialog('free');
  };

  // Chronométrage local du premier projet : de l'ouverture du premier brief au premier bilan.
  useEffect(() => {
    if (dialog !== 'inbox' || action.kind !== 'bilan' || action.item.kind !== 'debrief' || action.item.ref !== 'docks') return;
    const start = Number(load(FIRST_START));
    if (start && !load(FIRST_MS)) store(FIRST_MS, String(Date.now() - start));
  }, [dialog, action]);

  // Raccourcis : Entrée ouvre l'action principale ; Espace ou Entrée passe la séquence en cours.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const t = ev.target as HTMLElement;
      const onControl = t !== document.body && !!t.closest('button, input, select, textarea, a, [role="button"]');
      if (play && (ev.key === ' ' || ev.key === 'Enter')) {
        ev.preventDefault();
        finish();
        return;
      }
      if (!play && ev.key === 'Enter' && !onControl) {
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
  };

  const onGarage = (t: GarageTarget) => setBureau(t === 'desk' ? 'dossier' : t === 'rack' ? 'equipe' : 'portfolio');

  const mainLabel =
    action.kind === 'bilan'
      ? action.item.kind === 'debrief'
        ? 'Voir le bilan'
        : action.item.kind === 'season'
          ? 'Voir le bilan de saison'
          : 'Lire le message'
      : action.kind === 'event'
        ? projectDef(action.project.id).eventLabel
        : action.kind === 'phase'
          ? 'Voir le projet'
          : action.kind === 'lab'
            ? action.product.status === 'ready'
              ? 'Publier'
              : 'Développer'
          : action.kind === 'brief'
            ? 'Nouveau projet'
            : 'Semaine libre';

  const shownActive = activeProject(shown);
  const costs = weeklyCosts(shown);
  const net = weeklyRevenue(shown) + productsLastWeek(shown) - costs.total;
  const lab = labProduct(s);
  const labFree = !labBusy(s);

  return (
    <div className={`tycoon g-root${reduced ? ' is-reduced' : ''}`}>
      <header className="g-top">
        <div className="g-brand">
          <span className="logo" aria-hidden="true">
            <Icon name="rack" size={20} />
          </span>
          <h1>IdleDataLab</h1>
          <button type="button" className="g-icon tip-below" aria-label="Bureau" data-tip="Bureau" onClick={() => setBureau('dossier')}>
            <Icon name="briefcase" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Labo" data-tip="Labo" disabled={!!play} onClick={() => setDialog(lab ? (lab.status === 'ready' ? 'release' : 'labStage') : 'labStart')}>
            <Icon name="test" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Statistiques" data-tip="Statistiques" onClick={() => setBureau('stats')}>
            <Icon name="chart" size={18} />
          </button>
          <button type="button" className="g-icon tip-below" aria-label="Accueil" data-tip="Accueil" onClick={onHome}>
            <Icon name="home" size={18} />
          </button>
        </div>
        {!shownActive && labProduct(shown) ? <LabCard product={labProduct(shown)!} /> : <ProjectCard world={shown} project={shownActive} brief={openBrief(shown)} />}
        <dl className="g-card g-clock">
          <div>
            <dt>Semaine</dt>
            <dd>
              <strong>{shown.week > SEASON_WEEKS ? shown.week : `${shown.week}/${SEASON_WEEKS}`}</strong>
            </dd>
          </div>
          <div>
            <dt>Trésorerie</dt>
            <dd>
              <strong className={shown.cash < 0 ? 'neg' : ''}>{eur(shown.cash)}</strong>
              <span className="g-sub">
                {net >= 0 ? '+' : '−'}
                {eur(Math.abs(net))}/sem
              </span>
            </dd>
          </div>
        </dl>
      </header>

      {session.role === 'reader' && (
        <p className="banner" role="status">
          L’entreprise est ouverte dans un autre onglet. Cet onglet est en lecture seule.
        </p>
      )}
      {session.persistence === 'unavailable' && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : exporte ta partie depuis le bureau (fiche Partie).
        </p>
      )}
      {session.notice && !play && (
        <div className={`notice notice-${session.notice.kind}`} role={session.notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{session.notice.text}</span>
          <button type="button" className="g-icon" aria-label="Fermer le message" onClick={session.dismissNotice}>
            ✕
          </button>
        </div>
      )}

      <main className="g-stage">
        <Garage world={s} wall={shown} pose={step?.pose ?? 'desk'} at={step?.at ?? 'desk'} hidden={hidden} cut={!!step?.cut} live={!!step?.live} speed={speed} onOpen={onGarage} />
        {!play && <ProductCards world={s} onOpen={() => setBureau('stats')} />}
        {play && step && (
          <div className="g-caption" role="status" aria-live="polite">
            <p className="g-kicker">{play.title}</p>
            <p>{step.text}</p>
            <div className="g-dots" aria-hidden="true">
              {play.steps.map((_, k) => (
                <i key={k} className={k <= play.i ? 'on' : ''} />
              ))}
            </div>
            <button type="button" className="g-skip" onClick={finish}>
              Passer <kbd>Espace</kbd>
            </button>
          </div>
        )}
      </main>

      <footer className="g-bottom">
        <div className="g-speed" role="group" aria-label="Vitesse des séquences">
          {[1, 2, 4].map((v) => (
            <button key={v} type="button" className="g-pill" aria-pressed={speed === v} onClick={() => setSpeedSaved(v)}>
              ×{v}
            </button>
          ))}
        </div>
        <button ref={mainBtn} type="button" className="g-main" disabled={!!play || (readOnly && action.kind !== 'bilan')} onClick={openMain}>
          {mainLabel}
          <kbd aria-hidden="true">Entrée</kbd>
        </button>
        <div className="g-side-actions">
          {!play && (action.kind === 'phase' || action.kind === 'brief' || action.kind === 'lab') && (
            <button type="button" className="g-pill" disabled={readOnly} onClick={() => setDialog('free')}>
              Semaine libre
            </button>
          )}
          {!play && action.kind === 'free' && labFree && (
            <button type="button" className="g-pill g-pill-icon" disabled={readOnly} onClick={() => setDialog('labStart')}>
              <Icon name="test" size={16} /> Labo
            </button>
          )}
        </div>
      </footer>

      {dialog === 'brief' && brief && (
        <BriefDialog
          world={s}
          project={brief}
          readOnly={readOnly}
          onClose={() => setDialog('none')}
          onStart={(name, quoteId) => {
            if (session.run((w) => startProject(w, brief.id, name, quoteId))) setDialog('phase');
          }}
          onDecline={() => {
            if (session.run((w) => declineProject(w, brief.id))) setDialog('none');
          }}
        />
      )}
      {dialog === 'phase' && active && (active.phase === 'prep' || active.phase === 'install' || active.phase === 'test') && projectDef(active.id).eventWeek > s.week && (
        <PhaseDialog
          key={`${active.id}-${active.phase}`}
          world={s}
          project={active}
          readOnly={readOnly}
          onClose={() => setDialog('none')}
          onPrep={(cap) => decide('prep', active.id, (w) => confirmPrep(w, active.id, cap))}
          onInstall={(plan: PlanId) => decide('install', active.id, (w) => confirmInstall(w, active.id, plan))}
          onTest={(test: TestId) => decide('test', active.id, (w) => confirmTest(w, active.id, test))}
        />
      )}
      {dialog === 'event' && active && <EventDialog world={s} project={active} readOnly={readOnly} onClose={() => setDialog('none')} onLaunch={() => decide('event', active.id, (w) => launchEvent(w, active.id))} />}
      {dialog === 'free' && (
        <FreeWeekDialog
          world={s}
          readOnly={readOnly}
          onClose={() => setDialog('none')}
          onPick={(a) => {
            const corr = s.projects.find((p) => p.status === 'correction');
            decide(a, a === 'correction' && corr ? corr.id : null, (w) => freeWeek(w, a));
          }}
        />
      )}
      {dialog === 'labStart' && (
        <LabStartDialog
          world={s}
          readOnly={readOnly}
          onClose={() => setDialog('none')}
          onStart={(kind, seg, name) => {
            if (session.run((w) => startProduct(w, kind, seg, name))) setDialog('labStage');
          }}
        />
      )}
      {dialog === 'labStage' && lab && lab.status === 'dev' && (
        <LabStageDialog key={`${lab.id}-${lab.stage}`} world={s} product={lab} readOnly={readOnly} onClose={() => setDialog('none')} onConfirm={(pts) => decide('lab', lab.id, (w) => confirmStage(w, lab.id, pts))} />
      )}
      {dialog === 'release' && lab && lab.status === 'ready' && (
        <ReleaseDialog
          product={lab}
          readOnly={readOnly}
          onClose={() => setDialog('none')}
          onRelease={(price) => {
            if (session.run((w) => releaseProduct(w, lab.id, price))) {
              setDialog('none');
              setBureau('stats');
            }
          }}
        />
      )}
      {dialog === 'inbox' && s.inbox[0] && !play && (
        <InboxDialog
          key={s.inbox[0].id}
          world={s}
          item={s.inbox[0]}
          onAck={() => {
            const id = s.inbox[0].id;
            if (!readOnly) session.run((w) => ack(w, id));
            setDialog('none');
          }}
          onOffer={(pid) => {
            const id = s.inbox[0].id;
            if (!readOnly) session.run((w) => ack(w, id));
            setDialog('none');
            setOfferFrom(pid);
            setBureau('catalogue');
          }}
        />
      )}
      <Bureau
        session={session}
        tab={bureau}
        offerFrom={offerFrom}
        onTab={setBureau}
        onClose={() => {
          setBureau(null);
          setOfferFrom(null);
        }}
        onHome={onHome}
        onLab={() => {
          setBureau(null);
          setDialog(lab ? (lab.status === 'ready' ? 'release' : 'labStage') : 'labStart');
        }}
      />
    </div>
  );
}

function LabCard({ product }: { product: Product }) {
  const steps = STAGE_STEPS(product.kind);
  const idx = product.stage;
  return (
    <section className="g-card g-project" aria-label="Produit au labo">
      <p className="g-kicker">
        Labo · {segmentDef(product.segment).label}
      </p>
      <h2>{product.name}</h2>
      <p className="g-phase">{product.status === 'ready' ? `Prêt à publier · note ${product.note}/10` : `Phase ${idx + 1} sur 3 · ${steps[idx]}`}</p>
      <div className="g-progress" role="progressbar" aria-label="Avancement du produit" aria-valuemin={0} aria-valuemax={4} aria-valuenow={idx} aria-valuetext={steps[Math.min(idx, 3)]}>
        {steps.map((st, i) => (
          <i key={st} className={i < idx ? 'done' : i === idx ? 'now' : ''} />
        ))}
      </div>
    </section>
  );
}

function ProjectCard({ world, project, brief }: { world: TycoonState; project: Project | null; brief: Project | null }) {
  if (!project) {
    const next = world.projects.find((p) => p.status === 'upcoming');
    const corr = world.projects.find((p) => p.status === 'correction');
    return (
      <section className="g-card g-project" aria-label="Projet">
        <p className="g-kicker">{corr ? 'Correction attendue' : brief ? 'Nouveau brief' : 'Aucun projet en cours'}</p>
        <h2>{corr ? corr.name : brief ? projectDef(brief.id).title : next ? `Prochaine demande vers la semaine ${projectDef(next.id).briefWeek}` : 'Garage en exploitation'}</h2>
        <p className="g-sub">
          {corr
            ? `Avant la semaine ${corr.correctionWeek} : choisis « Corriger » en semaine libre.`
            : brief
              ? `${projectDef(brief.id).client} · rendez-vous semaine ${projectDef(brief.id).eventWeek}`
              : 'Semaine libre, ou conçois un produit au labo.'}
        </p>
      </section>
    );
  }
  const def = projectDef(project.id);
  const q = quoteOf(project)!;
  const idx = PHASE_INDEX[project.phase];
  const cap = project.plan ? Math.min(project.prepared, physicalCapacity(world, project.id)) : project.prepared;
  const event = world.week === def.eventWeek;
  return (
    <section className="g-card g-project" aria-label="Projet en cours">
      <p className="g-kicker">
        {def.client} · rendez-vous semaine {def.eventWeek}
      </p>
      <h2>{project.name}</h2>
      <p className="g-phase">{event ? def.eventLabel : idx < 3 ? `Phase ${idx + 1} sur 3 · ${PHASES[idx]}` : `Prêt · ${def.eventWeek - world.week} semaine(s) avant le rendez-vous`}</p>
      <div className="g-progress" role="progressbar" aria-label="Avancement du projet" aria-valuemin={0} aria-valuemax={4} aria-valuenow={Math.min(idx, 4)} aria-valuetext={PHASES[Math.min(idx, 3)]}>
        {PHASES.map((ph, i) => (
          <i key={ph} className={i < idx ? 'done' : i === idx ? 'now' : ''} />
        ))}
      </div>
      <div className="g-pills">
        <span className={`g-stat ${project.prepared ? (cap >= q.load ? 'ok' : 'ko') : ''}`}>
          Capacité <strong>{project.prepared ? `${cap}/${q.load}` : `—/${q.load}`}</strong>
        </span>
        <span className={`g-stat ${reliability(project) >= 3 ? 'ok' : ''}`}>
          Fiabilité <strong>{project.capTokens === null ? '—' : `${reliability(project)}/4`}</strong>
        </span>
      </div>
    </section>
  );
}
