import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CAREER, ENERGY, INCIDENTS, INFRA, MACHINES, STAGES, UPGRADES, type InfraId, type MachineId } from '../../content/career';
import {
  advanceStage,
  buyInfra,
  buyMachine,
  buyUpgrade,
  careerClick,
  clickSpike,
  prestige,
  quoteMachine,
  quoteSale,
  repairClick,
  sellMachine,
  type Quantity,
} from '../../career/commands';
import {
  ACHIEVEMENTS,
  batteryCapacity,
  solarPeak,
  careerRates,
  infraCapacity,
  infraCost,
  machineMultiplier,
  potentialInvestors,
  rackUnits,
  racksOwned,
  rushActive,
  upgradeUnlocked,
  usedFloorSlots,
  usedRackUnits,
  type CareerState,
} from '../../career/engine';
import { bandwidth, count, duration, money, percent, plural, rate, watts } from '../../career/format';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon, type IconName } from './Icon';
import { SceneView, type ViewInset } from './SceneView';
import { Guide } from './Guide';
import { Stats } from './Stats';
import { ClientsTab, TeamTab } from './TeamTab';
import { dayHours, gameClock } from './clock';
import { sfx, setSoundEnabled, soundEnabled } from './sound';
import { UpdateSettings, type Updates } from '../updates';
import { openExternal } from '../../update/platform';
import type { CareerSession } from './useCareerSession';

const SOURCE_URL = 'https://github.com/1002-AZ-2001/IdleDataLab';

type Tab = 'hardware' | 'upgrades' | 'infra' | 'team' | 'clients' | 'stats' | 'awards' | 'system';

const TABS: [Tab, string, IconName][] = [
  ['hardware', 'Matériel', 'server'],
  ['upgrades', 'Améliorations', 'wrench'],
  ['infra', 'Infrastructure', 'plug'],
  ['team', 'Équipe', 'users'],
  ['clients', 'Clients', 'briefcase'],
  ['awards', 'Succès', 'trophy'],
  ['stats', 'Statistiques', 'chart'],
  ['system', 'Système', 'sliders'],
];

/** Icône de chaque machine dans la boutique. */
const MACHINE_ICON: Record<MachineId, IconName> = {
  micro: 'box',
  occasion: 'server',
  server1u: 'server',
  storage: 'disk',
  gpu: 'gpu',
  blade: 'blade',
  grid: 'globe',
};

/** Marge d'une ressource : saturée (limite la production), tendue (≥ 85 %) ou confortable. */
function loadChip(load: number, limiting: boolean): { text: string; tone: 'warn' | 'ok' | 'danger' } {
  if (limiting) return { text: 'Saturé', tone: 'danger' };
  if (load >= 0.85) return { text: 'Tendu', tone: 'warn' };
  return { text: 'De la marge', tone: 'ok' };
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    /* préférence non conservée */
  }
}

const NO_INSET: ViewInset = { top: 0, right: 0, bottom: 0, left: 0 };

const INFRA_ICON: Record<InfraId, IconName> = {
  power: 'bolt',
  network: 'network',
  cooling: 'snow',
  solar: 'sun',
  battery: 'battery',
  rack: 'rack',
};

interface Float {
  id: number;
  x: number;
  y: number;
  text: string;
}


interface Props {
  session: CareerSession;
  updates: Updates;
  /** Retour à l'accueil (choix du mode). */
  onHome?(): void;
}

export function CareerApp({ session, updates, onHome }: Props) {
  const { world } = session;
  const readOnly = session.role !== 'writer';
  const [tab, setTab] = useState<Tab>('hardware');
  const [qty, setQty] = useState<Quantity>(1);
  const [floats, setFloats] = useState<Float[]>([]);
  const [lowQuality, setLowQuality] = useState(() => {
    try {
      return localStorage.getItem('idledatalab-low-quality') === '1';
    } catch {
      return false;
    }
  });
  const [confirm, setConfirm] = useState<null | 'reset' | 'prestige'>(null);
  const floatId = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const [announce, setAnnounce] = useState('');
  const [sell, setSell] = useState(false);
  const [guideOn, setGuideOn] = useState(() => {
    try {
      return localStorage.getItem('idledatalab-guide') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleGuide = (on: boolean) => {
    setGuideOn(on);
    try {
      localStorage.setItem('idledatalab-guide', on ? 'on' : 'off');
    } catch {
      /* préférence non conservée */
    }
  };
  const [soundOn, setSoundOn] = useState(soundEnabled);
  const [progressOpen, setProgressOpen] = useState(() => readFlag('idledatalab-progress-open', true));
  const toggleProgress = () => {
    writeFlag('idledatalab-progress-open', !progressOpen);
    setProgressOpen(!progressOpen);
  };

  // Grand écran : la scène occupe tout le fond et des panneaux la recouvrent en partie.
  // On mesure ce qu'ils cachent pour cadrer la pièce dans la zone restée visible.
  const mainRef = useRef<HTMLElement>(null);
  const [inset, setInset] = useState<ViewInset>(NO_INSET);
  useEffect(() => {
    const main = mainRef.current;
    if (!main || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const host = main.querySelector('.scene-host');
      if (!host) return;
      const h = host.getBoundingClientRect();
      const next = { top: 0, right: 0, bottom: 0, left: 0 };
      for (const el of main.querySelectorAll(':scope > .c-cards, :scope > .c-side, :scope > .c-progress')) {
        const r = el.getBoundingClientRect();
        const ox = Math.min(r.right, h.right) - Math.max(r.left, h.left);
        const oy = Math.min(r.bottom, h.bottom) - Math.max(r.top, h.top);
        if (ox <= 0 || oy <= 0) continue;
        if (ox > h.width * 0.5 && r.top <= h.top + 48) next.top = Math.max(next.top, Math.round(r.bottom - h.top));
        else if (oy > h.height * 0.4 && r.right >= h.right - 48) next.right = Math.max(next.right, Math.round(h.right - r.left));
        else if (ox > h.width * 0.3 && r.bottom >= h.bottom - 48)
          // Panneau du bas : il ne couvre qu'une partie de la largeur, on n'en compte que la moitié.
          next.bottom = Math.max(next.bottom, Math.round((h.bottom - r.top) / 2));
      }
      setInset((prev) => (prev.top === next.top && prev.right === next.right && prev.bottom === next.bottom && prev.left === next.left ? prev : next));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(main);
    for (const el of main.children) ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  // Chaque onglet s'ouvre en haut de sa liste, jamais au défilement de l'onglet précédent.
  const tabPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tabPanel.current) tabPanel.current.scrollTop = 0;
  }, [tab]);

  // Alertes sonores : nouvelle panne, nouveau pic de trafic.
  const seen = useRef({ incidents: world.incidents.count, spike: !!world.spikes.active });
  useEffect(() => {
    if (world.incidents.count > seen.current.incidents) sfx.alarm();
    if (world.spikes.active && !seen.current.spike) sfx.spike();
    seen.current = { incidents: world.incidents.count, spike: !!world.spikes.active };
  }, [world.incidents.count, world.spikes.active]);

  const rates = useMemo(() => careerRates(world), [world]);
  const stage = STAGES[world.stage];
  const next = STAGES[world.stage + 1];

  const addFloat = useCallback((x: number, y: number, text: string) => {
    const id = ++floatId.current;
    setFloats((f) => [...f.slice(-12), { id, x, y, text }]);
    window.setTimeout(() => setFloats((f) => f.filter((v) => v.id !== id)), 400);
  }, []);

  const doClick = useCallback(
    (x?: number, y?: number) => {
      let gain = 0;
      session.run((s) => {
        const r = careerClick(s);
        gain = r.gain ?? 0;
        return r;
      });
      if (gain > 0) sfx.click();
      if (gain > 0 && x !== undefined && y !== undefined) addFloat(x, y, `+${money(gain)}`);
    },
    [addFloat, session],
  );

  const catchSpike = useCallback(
    (x?: number, y?: number) => {
      let text = '';
      session.run((s) => {
        const r = clickSpike(s);
        if (r.outcome) text = r.outcome.kind === 'rush' ? `Rush ×5 pendant ${r.outcome.seconds} s !` : `Contrat éclair : +${money(r.outcome.amount)}`;
        return r;
      });
      if (text) {
        sfx.spike();
        setAnnounce(text);
        if (x !== undefined && y !== undefined) addFloat(x, y, text);
      }
    },
    [addFloat, session],
  );

  const repair = useCallback(
    (x?: number, y?: number) => {
      let done: boolean | undefined;
      const left = world.incidents.active?.clicksLeft ?? 0;
      session.run((s) => {
        const r = repairClick(s);
        done = r.repaired;
        return r;
      });
      if (done === undefined) return;
      if (done) {
        sfx.repaired();
        setAnnounce('Panne réparée.');
      } else sfx.click();
      if (x !== undefined && y !== undefined) addFloat(x, y, done ? 'Réparé !' : `🔧 ${left - 1}`);
    },
    [addFloat, session, world.incidents.active?.clicksLeft],
  );

  const view = useMemo(
    () => ({
      stage: world.stage,
      machines: world.machines,
      extraRacks: world.infra.rack,
      coolingLevel: world.infra.cooling,
      spike: !!world.spikes.active,
      incident: world.incidents.active?.kind ?? null,
      rush: rushActive(world),
      activity: rates.factor,
      dayHours: dayHours(world.time),
      solarLevel: world.infra.solar,
      batteryLevel: world.infra.battery,
    }),
    [world, rates.factor],
  );

  const gauges: { id: InfraId; label: string; icon: IconName; demand: number; cap: number; fmt: (x: number) => string }[] = [
    { id: 'power', label: 'Électricité', icon: 'bolt', demand: rates.watts, cap: rates.powerCap, fmt: watts },
    { id: 'network', label: 'Réseau', icon: 'network', demand: rates.mbps, cap: rates.networkCap, fmt: bandwidth },
    { id: 'cooling', label: 'Refroidissement', icon: 'snow', demand: rates.heat, cap: rates.coolingCap, fmt: watts },
  ];

  return (
    <div className="career">
      <header className="c-top">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            <Icon name="rack" size={22} />
          </span>
          <div>
            <h1>IdleDataLab</h1>
            <p className="muted small">
              Carrière · {stage.name} · {plural(racksOwned(world), 'baie', 'baies')}
            </p>
          </div>
        </div>
        <div className="c-balance">
          <span className="label">Solde</span>
          <strong className="value">{money(world.money)}</strong>
          <span className="muted small">{rate(rates.cash)} net</span>
        </div>
        <div className="c-top-actions">
          <span className={`chip chip-clock tariff-${rates.tariff}`}>
            <Icon name={rates.hour >= 7 && rates.hour < 19 ? 'sun' : 'moon'} size={16} />
            {gameClock(world.time)} · {ENERGY.tariffs[rates.tariff].name}
          </span>
          {rushActive(world) && <span className="pill pill-rush">Rush ×5 · {Math.ceil(world.spikes.rushUntil - world.time)} s</span>}
          {world.incidents.active && <span className="pill pill-alert">{INCIDENTS.kinds[world.incidents.active.kind].name}</span>}
          {onHome && (
            <button type="button" className="icon-btn tip-below" aria-label="Accueil" data-tip="Accueil" onClick={onHome}>
              <Icon name="home" />
            </button>
          )}
          <button
            type="button"
            className="icon-btn tip-below"
            aria-label={soundOn ? 'Couper le son' : 'Activer le son'}
            data-tip={soundOn ? 'Couper le son' : 'Activer le son'}
            onClick={() => {
              setSoundEnabled(!soundOn);
              setSoundOn(!soundOn);
            }}
          >
            <Icon name={soundOn ? 'sound' : 'mute'} />
          </button>
        </div>
      </header>

      {readOnly && session.role === 'reader' && (
        <p className="banner" role="status">
          Cette carrière est ouverte dans un autre onglet. Cet onglet est en lecture seule et prendra le relais quand l'autre sera fermé.
        </p>
      )}
      {session.persistence === 'unavailable' && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : utilise l'export JSON pour garder ta carrière.
        </p>
      )}
      {session.notice && (
        <div className={`notice notice-${session.notice.kind}`} role={session.notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{session.notice.text}</span>
          <button type="button" className="icon-btn" aria-label="Fermer le message" data-tip="Fermer le message" onClick={session.dismissNotice}>
            ✕
          </button>
        </div>
      )}

      {session.absence && (
        <section className="absence" role="status" aria-labelledby="absence-title">
          <div>
            <h2 id="absence-title">Bon retour !</h2>
            <p>
              Pendant ton absence ({duration(session.absence.seconds)}), ton datacenter a rapporté <strong>{money(session.absence.earned)}</strong>.
            </p>
            {session.absence.capped && <p className="muted">Le gain hors ligne est plafonné à 8 h : reviens plus souvent pour ne rien perdre.</p>}
            {session.absence.achievements.length > 0 && <p>Nouveaux succès : {session.absence.achievements.join(', ')}.</p>}
            {session.absence.spikesMissed > 0 && <p className="muted">{session.absence.spikesMissed > 1 ? `${session.absence.spikesMissed} pics de trafic sont passés sans toi.` : 'Un pic de trafic est passé sans toi.'}</p>}
            {session.absence.incidents > 0 && (
              <p className="muted">{session.absence.incidents > 1 ? `${session.absence.incidents} pannes réparées` : 'Une panne réparée'} par le technicien d'astreinte, avec une baisse de production le temps de la réparation.</p>
            )}
          </div>
          <button type="button" className="btn" onClick={session.dismissAbsence}>
            Fermer le récapitulatif
          </button>
        </section>
      )}

      <main className="c-main" ref={mainRef}>
        <section className="c-scene panel" aria-label="Datacenter">
          <SceneView
            view={view}
            lowQuality={lowQuality}
            onWork={(x, y) => !readOnly && doClick(x, y)}
            onSpike={(x, y) => !readOnly && catchSpike(x, y)}
            onIncident={(x, y) => !readOnly && repair(x, y)}
            inset={inset}
          />
          <div className="scene-ui">
          {guideOn && <Guide world={world} onClose={() => toggleGuide(false)} />}
          {floats.map((f) => (
            <span key={f.id} className="float" style={{ left: f.x, top: f.y }} aria-hidden="true">
              {f.text}
            </span>
          ))}
          <div className="c-scene-actions">
            <button
              type="button"
              className="btn btn-primary big-click"
              disabled={readOnly}
              onClick={(e) => {
                const host = (e.currentTarget.closest('.c-scene') as HTMLElement).getBoundingClientRect();
                const b = e.currentTarget.getBoundingClientRect();
                doClick(b.left - host.left + b.width / 2, b.top - host.top);
              }}
            >
              Traiter une requête <small>+{money(rates.click)}</small>
            </button>
            {world.incidents.active && (
              <button
                type="button"
                className="btn btn-repair"
                disabled={readOnly}
                onClick={(e) => {
                  const host = (e.currentTarget.closest('.c-scene') as HTMLElement).getBoundingClientRect();
                  const b = e.currentTarget.getBoundingClientRect();
                  repair(b.left - host.left + b.width / 2, b.top - host.top);
                }}
              >
                Réparer : {INCIDENTS.kinds[world.incidents.active.kind].short} ({world.incidents.active.clicksLeft} clics)
                <small>technicien dans {duration(Math.max(0, world.incidents.active.repairAt - world.time))}</small>
              </button>
            )}
            {world.spikes.active && (
              <button
                type="button"
                className="btn btn-spike"
                disabled={readOnly}
                onClick={(e) => {
                  const host = (e.currentTarget.closest('.c-scene') as HTMLElement).getBoundingClientRect();
                  const b = e.currentTarget.getBoundingClientRect();
                  catchSpike(b.left - host.left + b.width / 2, b.top - host.top);
                }}
              >
                Saisir le pic de trafic ({Math.max(0, Math.ceil(world.spikes.active.expiresAt - world.time))} s)
              </button>
            )}
          </div>
          <p className="ticker" aria-live="polite">
            {world.log.length ? world.log[world.log.length - 1].text : 'Clique sur le terminal ou sur le bouton pour traiter tes premières requêtes.'}
          </p>
          </div>
          <p className="sr-only" role="status">
            {announce}
          </p>
        </section>

        <section className="c-cards" aria-label="Indicateurs">
          <div className="c-card">
            <span className="card-icon" aria-hidden="true">
              <Icon name="pulse" />
            </span>
            <div className="card-body">
              <span className="label">Gain net</span>
              <strong className={rates.cash < 0 ? 'warn' : undefined}>{rate(rates.cash)}</strong>
              <span className="muted small">
                Brut {rate(rates.production)} · facture {rate(rates.bill)}
              </span>
              {(rates.contracts > 0 || rates.operators > 0 || rates.payroll > 0) && (
                <span className="muted small">
                  Contrats {rate(rates.contracts + rates.operators)} · salaires {rate(rates.payroll)}
                </span>
              )}
              <span className="muted small">
                Clic +{money(rates.click)} · ×{rates.multiplier.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          {gauges.map((g) => {
            const load = g.cap > 0 ? g.demand / g.cap : 0;
            const limiting = rates.limitedBy === g.id;
            const broken = world.incidents.active && INCIDENTS.kinds[world.incidents.active.kind].infra === g.id;
            const chip = broken ? { text: 'En panne', tone: 'danger' as const } : loadChip(load, limiting);
            return (
              <div key={g.id} className={`c-card ${limiting ? 'c-card-limit' : ''} ${broken ? 'c-card-broken' : ''}`}>
                <span className={`card-icon tone-${chip.tone}`} aria-hidden="true">
                  <Icon name={g.icon} />
                </span>
                <div className="card-body">
                  <span className="label">{g.label}</span>
                  <span className="card-value">
                    <strong>{percent(load)}</strong>
                    <span className={`chip chip-${chip.tone}`}>{chip.text}</span>
                  </span>
                  <span className="muted small">
                    {g.fmt(g.demand)} / {g.fmt(g.cap)}
                  </span>
                  <span className="meter" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, load * 100)}%` }} />
                  </span>
                  {limiting && <span className="warn small">Limite la production à {percent(rates.factor)}</span>}
                  {g.id === 'power' && (solarPeak(world) > 0 || batteryCapacity(world) > 0) && (
                    <span className="muted small">
                      {solarPeak(world) > 0 && `Solaire ${watts(rates.solarW)}`}
                      {solarPeak(world) > 0 && batteryCapacity(world) > 0 && ' · '}
                      {batteryCapacity(world) > 0 && `Batteries ${percent(world.energy.battery / batteryCapacity(world))}`}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          <div className="c-card">
            <span className="card-icon" aria-hidden="true">
              <Icon name="building" />
            </span>
            <div className="card-body">
              <span className="label">{stage.name}</span>
              <strong>
                {usedRackUnits(world)} / {rackUnits(world)}&nbsp;U
              </strong>
              <span className="muted small">
                {plural(racksOwned(world), 'baie', 'baies')} · étagères {usedFloorSlots(world)} / {stage.floorSlots}
              </span>
            </div>
          </div>
        </section>

        <aside className="c-side panel" aria-label="Gestion">
          <div
            className="c-tabs"
            role="tablist"
            aria-label="Catégories"
            onKeyDown={(e) => {
              // Onglets au clavier : flèches, Début, Fin (focus et sélection suivent).
              const ids = TABS.map(([id]) => id);
              const i = ids.indexOf(tab);
              const next = e.key === 'ArrowRight' ? (i + 1) % ids.length : e.key === 'ArrowLeft' ? (i - 1 + ids.length) % ids.length : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
              if (next < 0) return;
              e.preventDefault();
              setTab(ids[next]);
              (e.currentTarget.querySelector(`#tab-${ids[next]}`) as HTMLElement | null)?.focus();
            }}
          >
            {TABS.map(([id, label, icon]) => (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls="career-tabpanel"
                tabIndex={tab === id ? 0 : -1}
                className={tab === id ? 'c-tab active' : 'c-tab'}
                onClick={() => setTab(id)}
              >
                <span className="tab-icon">
                  <Icon name={icon} />
                  {id === 'upgrades' && availableUpgrades(world).length > 0 && <span className="badge-dot">{availableUpgrades(world).length}</span>}
                </span>
                <span className="tab-label">{label}</span>
              </button>
            ))}
          </div>
          <div ref={tabPanel} className="c-tabpanel" role="tabpanel" id="career-tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
            {tab === 'hardware' && <Hardware world={world} qty={qty} setQty={setQty} sell={sell} setSell={setSell} readOnly={readOnly} session={session} />}
            {tab === 'upgrades' && <Upgrades world={world} readOnly={readOnly} session={session} onShowHardware={() => setTab('hardware')} />}
            {tab === 'infra' && <Infra world={world} readOnly={readOnly} session={session} />}
            {tab === 'team' && <TeamTab world={world} readOnly={readOnly} session={session} />}
            {tab === 'clients' && <ClientsTab world={world} readOnly={readOnly} session={session} />}
            {tab === 'awards' && <Awards world={world} />}
            {tab === 'stats' && <Stats world={world} onShowHardware={() => setTab('hardware')} />}
            {tab === 'system' && (
              <SystemTab
                world={world}
                readOnly={readOnly}
                lowQuality={lowQuality}
                guideOn={guideOn}
                updates={updates}
                setGuideOn={toggleGuide}
                setLowQuality={(v) => {
                  setLowQuality(v);
                  try {
                    localStorage.setItem('idledatalab-low-quality', v ? '1' : '0');
                  } catch {
                    /* préférence non conservée */
                  }
                }}
                onExport={session.exportSave}
                onImport={() => fileInput.current?.click()}
                onReset={() => setConfirm('reset')}
                onPrestige={() => setConfirm('prestige')}
              />
            )}
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void session.importSave(f);
                e.target.value = '';
              }}
            />
          </div>
        </aside>

        <section className={progressOpen ? 'c-progress panel' : 'c-progress panel collapsed'} aria-labelledby="progress-title">
          <div className="progress-head">
            <h2 id="progress-title" className="h-panel">
              <Icon name="flag" size={18} /> Progression
            </h2>
            {/* Grand écran : la dernière nouvelle du journal s'affiche ici (copie visuelle du bandeau, déjà lu par les lecteurs d'écran). */}
            <span className="head-ticker muted small" aria-hidden="true">
              {world.log.length ? world.log[world.log.length - 1].text : ''}
            </span>
            {!progressOpen && next && <span className="muted small head-next">Prochain palier : {next.name}</span>}
            <button
              type="button"
              className="icon-btn"
              aria-expanded={progressOpen}
              aria-controls="progress-body"
              aria-label={progressOpen ? 'Replier la progression' : 'Déplier la progression'}
              data-tip={progressOpen ? 'Replier' : 'Déplier'}
              onClick={toggleProgress}
            >
              <Icon name={progressOpen ? 'chevronDown' : 'chevronUp'} />
            </button>
          </div>
          <div id="progress-body" className="progress-body" hidden={!progressOpen}>
            <div className="steps-wrap">
              <ol className="steps">
                {STAGES.map((st) => (
                  <li
                    key={st.index}
                    className={st.index < world.stage ? 'done' : st.index === world.stage ? 'current' : ''}
                    aria-current={st.index === world.stage ? 'step' : undefined}
                  >
                    <span className="dot" aria-hidden="true">
                      {st.index < world.stage ? '✓' : st.index + 1}
                    </span>
                    <span className="step-name">{st.name}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="next-goal">
              {next ? (
                <>
                  <span className="label">Prochain palier</span>
                  <span className="card-value">
                    <strong>{next.name}</strong>
                    <span className={`chip ${world.money >= next.cost ? 'chip-ok' : 'chip-info'}`}>{world.money >= next.cost ? 'Prêt' : 'Épargne'}</span>
                  </span>
                  <span className="muted small goal-desc">{next.description}</span>
                  <span className="meter" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (world.money / next.cost) * 100)}%` }} />
                  </span>
                  <button type="button" className="btn btn-primary" disabled={readOnly || world.money < next.cost} onClick={() => session.run(advanceStage) && sfx.stage()}>
                    Passer au palier · {money(next.cost)}
                  </button>
                  {world.money < next.cost && rates.cash > 0 && (
                    <span className="muted small next-eta">Encore {duration((next.cost - world.money) / rates.cash)} au rythme actuel</span>
                  )}
                </>
              ) : (
                <>
                  <span className="label">Tous les paliers sont atteints</span>
                  <strong>Prépare une levée de fonds</strong>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="c-footer">
        <p className="muted small source">
          IdleDataLab · logiciel libre sous licence AGPL-3.0 ·{' '}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              e.preventDefault();
              void openExternal(SOURCE_URL);
            }}
          >
            code source
          </a>
        </p>
      </footer>


      <ConfirmDialog
        open={confirm === 'reset'}
        title="Effacer la carrière en cours ?"
        text="Toute la carrière (argent, matériel, succès, investisseurs) sera effacée. Exporte-la d'abord si tu veux la garder."
        confirmLabel="Effacer la carrière"
        destructive
        onConfirm={session.newCareer}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'prestige'}
        title="Lever des fonds et repartir du garage ?"
        text={`Tu repars du garage avec ${plural(potentialInvestors(world) - world.investors, 'investisseur', 'investisseurs')} de plus (+${Math.round((potentialInvestors(world) - world.investors) * CAREER.investorBonus * 100)} % de production). Succès et investisseurs sont conservés.`}
        confirmLabel="Lever des fonds"
        destructive
        onConfirm={() => session.run(prestige)}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

function availableUpgrades(s: CareerState) {
  return UPGRADES.filter((u) => !s.upgrades.includes(u.id) && upgradeUnlocked(s, u));
}

function Hardware({
  world,
  qty,
  setQty,
  sell,
  setSell,
  readOnly,
  session,
}: {
  world: CareerState;
  qty: Quantity;
  setQty(q: Quantity): void;
  sell: boolean;
  setSell(v: boolean): void;
  readOnly: boolean;
  session: CareerSession;
}) {
  const firstLocked = MACHINES.findIndex((m) => world.stage < m.minStage);
  return (
    <div>
      <p className="muted small">
        Baies : {usedRackUnits(world)} / {rackUnits(world)}&nbsp;U · étagères : {usedFloorSlots(world)} / {STAGES[world.stage].floorSlots}
      </p>
      <div className="qty" role="group" aria-label="Quantité">
        {([1, 10, 100, 'max'] as Quantity[]).map((q) => (
          <button key={String(q)} type="button" aria-pressed={qty === q} className={qty === q ? 'qty-btn active' : 'qty-btn'} onClick={() => setQty(q)}>
            {q === 'max' ? 'Max' : `×${q}`}
          </button>
        ))}
        <button type="button" aria-pressed={sell} className={sell ? 'qty-btn active sell' : 'qty-btn'} onClick={() => setSell(!sell)}>
          Revendre
        </button>
      </div>
      {sell && <p className="warn small">Mode revente : tu récupères 50 % du prix des dernières unités achetées.</p>}
      <ul className="shop-list">
        {MACHINES.map((m, i) => {
          if (firstLocked !== -1 && i > firstLocked) return null;
          if (world.stage < m.minStage) {
            return (
              <li key={m.id} className="shop-item locked">
                <span className="item-icon" aria-hidden="true">
                  <Icon name="lock" size={18} />
                </span>
                <div>
                  <strong>???</strong>
                  <p className="muted small">Se découvre au palier « {STAGES[m.minStage].name} ».</p>
                </div>
              </li>
            );
          }
          const q = quoteMachine(world, m.id, qty);
          const sale = quoteSale(world, m.id, qty);
          const each = m.production * machineMultiplier(world, m.id) * careerRates(world).multiplier;
          return (
            <li key={m.id} className="shop-item">
              <span className="item-icon" aria-hidden="true">
                <Icon name={MACHINE_ICON[m.id as MachineId]} size={18} />
              </span>
              <div>
                <strong>{m.name}</strong> <span className="muted small">×&nbsp;{world.machines[m.id]}</span>
                <p className="muted small">{m.description}</p>
                <p className="stats-line small">
                  <span>{rate(each)}</span>
                  <span>{watts(m.watts)}</span>
                  <span>{bandwidth(m.mbps)}</span>
                  <span>{m.placement === 'floor' ? 'étagère' : `${m.units}\u00a0U`}</span>
                </p>
              </div>
              {sell ? (
                <button
                  type="button"
                  className="btn btn-buy btn-sell"
                  disabled={readOnly || sale.n === 0}
                  onClick={() => session.run((s) => sellMachine(s, m.id as MachineId, qty)) && sfx.sell()}
                >
                  {sale.n > 0 ? `Revendre ${sale.n} · +${money(sale.refund)}` : 'Rien à revendre'}
                </button>
              ) : (
                <div className="buy-col">
                  <button
                    type="button"
                    className="btn btn-buy"
                    disabled={readOnly || q.n === 0 || world.money < q.cost}
                    aria-describedby={q.reason ? `reason-${m.id}` : undefined}
                    onClick={() => session.run((s) => buyMachine(s, m.id as MachineId, qty)) && sfx.buy()}
                  >
                    Acheter {q.n > 1 ? `${q.n} · ` : ''}
                    {money(q.cost)}
                  </button>
                  {q.reason && (
                    <p id={`reason-${m.id}`} className="buy-reason small">
                      {q.reason}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Upgrades({ world, readOnly, session, onShowHardware }: { world: CareerState; readOnly: boolean; session: CareerSession; onShowHardware(): void }) {
  const avail = availableUpgrades(world).sort((a, b) => a.cost - b.cost);
  const owned = UPGRADES.filter((u) => world.upgrades.includes(u.id));
  const locked = UPGRADES.length - avail.length - owned.length;
  return (
    <div>
      {avail.length === 0 && (
        <div className="empty">
          <h4>Aucune amélioration à acheter</h4>
          <p className="muted">Les améliorations se débloquent en cliquant, en installant du matériel et en atteignant de nouveaux paliers.</p>
          <button type="button" className="btn" onClick={onShowHardware}>
            Voir le matériel
          </button>
        </div>
      )}
      <ul className="shop-list">
        {avail.map((u) => (
          <li key={u.id} className="shop-item">
            <span className="item-icon" aria-hidden="true">
              <Icon name="wrench" size={18} />
            </span>
            <div>
              <strong>{u.name}</strong>
              <p className="muted small">{u.description}</p>
            </div>
            <button type="button" className="btn btn-buy" disabled={readOnly || world.money < u.cost} onClick={() => session.run((s) => buyUpgrade(s, u.id)) && sfx.buy()}>
              Acheter · {money(u.cost)}
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">
        {plural(owned.length, 'acquise', 'acquises')} · {plural(locked, 'encore cachée', 'encore cachées')}.
      </p>
      {owned.length > 0 && (
        <details>
          <summary>Améliorations acquises</summary>
          <ul className="owned-list small">
            {owned.map((u) => (
              <li key={u.id}>
                <strong>{u.name}</strong> — {u.description}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Infra({ world, readOnly, session }: { world: CareerState; readOnly: boolean; session: CareerSession }) {
  const rows: { id: InfraId; now: string; next: string }[] = (['power', 'network', 'cooling'] as const).map((id) => {
    const fmt = id === 'network' ? bandwidth : watts;
    const cap = infraCapacity(world, id);
    return { id, now: fmt(cap), next: fmt(cap * INFRA[id].perLevel) };
  });
  const stage = STAGES[world.stage];
  const rackRoom = world.stage >= INFRA.rack.minStage && 1 + world.infra.rack < stage.maxRacks;
  return (
    <div>
      <p className="muted small">Quand une ressource sature, toute la production est multipliée par le même facteur : min(1, capacité ÷ demande).</p>
      <h3 className="list-section">Capacités</h3>
      <ul className="shop-list">
        {rows.map((r) => (
          <li key={r.id} className="shop-item">
            <span className="item-icon" aria-hidden="true">
              <Icon name={INFRA_ICON[r.id]} size={18} />
            </span>
            <div>
              <strong>{INFRA[r.id].name}</strong> <span className="muted small">niv.&nbsp;{world.infra[r.id]}</span>
              <p className="muted small">{INFRA[r.id].description}</p>
              <p className="stats-line small">
                <span>{r.now}</span>
                <span>→ {r.next}</span>
              </p>
            </div>
            <button type="button" className="btn btn-buy" disabled={readOnly || world.money < infraCost(world, r.id)} onClick={() => session.run((s) => buyInfra(s, r.id)) && sfx.buy()}>
              Améliorer · {money(infraCost(world, r.id))}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="list-section">Énergie verte</h3>
      <ul className="shop-list">
        {(['solar', 'battery'] as const).map((id) => {
          const d = INFRA[id];
          const lvl = world.infra[id];
          const unit = id === 'solar' ? (x: number) => `${watts(x)} crête` : (x: number) => `${watts(x).replace('W', 'Wh')}`;
          const now = lvl > 0 ? d.base * d.perLevel ** (lvl - 1) : 0;
          const after = d.base * d.perLevel ** lvl;
          const locked = world.stage < d.minStage;
          return (
            <li key={id} className={`shop-item ${locked ? 'locked' : ''}`}>
              <span className="item-icon" aria-hidden="true">
                <Icon name={locked ? 'lock' : INFRA_ICON[id]} size={18} />
              </span>
              <div>
                <strong>{d.name}</strong> <span className="muted small">niv.&nbsp;{lvl}</span>
                <p className="muted small">{locked ? `Disponible au palier « ${STAGES[d.minStage].name} ».` : d.description}</p>
                {!locked && (
                  <p className="stats-line small">
                    <span>{lvl > 0 ? unit(now) : 'aucun'}</span>
                    <span>→ {unit(lvl > 0 ? after : d.base)}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                className="btn btn-buy"
                disabled={readOnly || locked || world.money < infraCost(world, id)}
                onClick={() => session.run((s) => buyInfra(s, id)) && sfx.buy()}
              >
                {lvl > 0 ? 'Améliorer' : 'Installer'} · {money(infraCost(world, id))}
              </button>
            </li>
          );
        })}
      </ul>
      <h3 className="list-section">Espace</h3>
      <ul className="shop-list">
        <li className="shop-item">
          <span className="item-icon" aria-hidden="true">
            <Icon name="rack" size={18} />
          </span>
          <div>
            <strong>{INFRA.rack.name}</strong>{' '}
            <span className="muted small">
              {racksOwned(world)} / {stage.maxRacks} baies
            </span>
            <p className="muted small">
              {world.stage < INFRA.rack.minStage ? `Disponible au palier « ${STAGES[INFRA.rack.minStage].name} ».` : INFRA.rack.description}
            </p>
          </div>
          <button type="button" className="btn btn-buy" disabled={readOnly || !rackRoom || world.money < infraCost(world, 'rack')} onClick={() => session.run((s) => buyInfra(s, 'rack')) && sfx.buy()}>
            {rackRoom ? `Ajouter · ${money(infraCost(world, 'rack'))}` : 'Baies au complet'}
          </button>
        </li>
      </ul>
    </div>
  );
}

function Awards({ world }: { world: CareerState }) {
  // Succès hérités (mode retiré) : seulement s'ils ont été obtenus.
  const list = ACHIEVEMENTS.filter((a) => !a.hidden || world.achievements.includes(a.id));
  return (
    <div>
      <p className="muted small">
        {world.achievements.length} / {list.length} succès · chaque succès donne +1 % de production.
      </p>
      <ul className="awards">
        {list.map((a) => {
          const got = world.achievements.includes(a.id);
          return (
            <li key={a.id} className={got ? 'got' : ''} title={a.description}>
              <span aria-hidden="true">{got ? '★' : '☆'}</span>
              <div>
                <strong>{got ? a.name : '???'}</strong>
                <p className="muted small">{a.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SystemTab(props: {
  world: CareerState;
  readOnly: boolean;
  lowQuality: boolean;
  setLowQuality(v: boolean): void;
  guideOn: boolean;
  setGuideOn(v: boolean): void;
  updates: Updates;
  onExport(): void;
  onImport(): void;
  onReset(): void;
  onPrestige(): void;
}) {
  const { world } = props;
  const gain = potentialInvestors(world) - world.investors;
  const canPrestige = world.runEarned >= CAREER.prestigeThreshold && gain > 0;
  return (
    <div className="system">
      <h3>Levée de fonds</h3>
      <p className="small">
        Investisseurs : {world.investors} (+{Math.round(world.investors * CAREER.investorBonus * 100)} % de production). Possible après {money(CAREER.prestigeThreshold)} gagnés depuis la
        dernière levée ({money(world.runEarned)} pour l'instant). Nouveaux investisseurs disponibles : {Math.max(0, gain)}.
      </p>
      <button type="button" className="btn" disabled={props.readOnly || !canPrestige} onClick={props.onPrestige}>
        Lever des fonds…
      </button>
      <h3>Statistiques</h3>
      <dl className="specs small">
        <dt>Gagné depuis le début</dt>
        <dd>{money(world.allTimeEarned)}</dd>
        <dt>Requêtes traitées à la main</dt>
        <dd>
          {count(world.clicks)} ({money(world.clickEarned)})
        </dd>
        <dt>Pannes</dt>
        <dd>
          {world.incidents.count} · {plural(world.incidents.repairedByHand, 'réparée', 'réparées')} à la main
        </dd>
        <dt>Pics de trafic</dt>
        <dd>
          {world.spikes.clicked} saisis · {world.spikes.missed} manqués
        </dd>
        <dt>Temps de carrière</dt>
        <dd>{duration(world.time)}</dd>
      </dl>
      <h3>Affichage</h3>
      <label className="check">
        <input type="checkbox" checked={props.lowQuality} onChange={(e) => props.setLowQuality(e.target.checked)} /> Qualité 3D réduite (sans ombres, moins de calculs)
      </label>
      <label className="check">
        <input type="checkbox" checked={props.guideOn} onChange={(e) => props.setGuideOn(e.target.checked)} /> Afficher le guide de démarrage
      </label>
      <h3>Mises à jour</h3>
      <UpdateSettings updates={props.updates} />
      <h3>Sauvegarde</h3>
      <p className="muted small">La carrière est enregistrée dans ce navigateur. Le gain hors ligne est plafonné à 8 h.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={props.onExport}>
          Exporter (JSON)
        </button>
        <button type="button" className="btn" disabled={props.readOnly} onClick={props.onImport}>
          Importer…
        </button>
        <button type="button" className="btn btn-danger" disabled={props.readOnly} onClick={props.onReset}>
          Recommencer…
        </button>
      </div>
      <h3>Journal</h3>
      <ol className="c-log small">
        {[...world.log].reverse().map((e) => (
          <li key={e.id}>
            <span className="muted">{duration(e.t)}</span> {e.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
