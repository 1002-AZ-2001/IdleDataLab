import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CAREER, ENERGY, INCIDENTS, INFRA, MACHINES, MISSIONS, STAGES, UPGRADES, type InfraId, type MachineId } from '../../content/career';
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
  missionUnlocked,
  potentialInvestors,
  rackUnits,
  racksOwned,
  rushActive,
  upgradeUnlocked,
  usedFloorSlots,
  usedRackUnits,
  type CareerState,
} from '../../career/engine';
import { bandwidth, count, duration, money, percent, rate, watts } from '../../career/format';
import { ConfirmDialog } from '../Panels';
import { SceneView } from './SceneView';
import { Guide } from './Guide';
import { Stats } from './Stats';
import { dayHours, gameClock } from './clock';
import { sfx, setSoundEnabled, soundEnabled } from './sound';
import { UpdateSettings, type Updates } from '../updates';
import { openExternal } from '../../update/platform';
import type { CareerSession } from './useCareerSession';

const SOURCE_URL = 'https://github.com/1002-AZ-2001/IdleDataLab';

type Tab = 'hardware' | 'upgrades' | 'infra' | 'stats' | 'missions' | 'awards' | 'system';

const TABS: [Tab, string][] = [
  ['hardware', 'Matériel'],
  ['upgrades', 'Améliorations'],
  ['infra', 'Infrastructure'],
  ['missions', 'Missions'],
  ['awards', 'Succès'],
  ['stats', 'Statistiques'],
  ['system', 'Système'],
];

interface Float {
  id: number;
  x: number;
  y: number;
  text: string;
}

export interface MissionInfo {
  status: 'none' | 'running' | 'finished';
  label: string;
}

interface Props {
  session: CareerSession;
  mission: MissionInfo;
  updates: Updates;
  onOpenMission(): void;
}

export function CareerApp({ session, mission, updates, onOpenMission }: Props) {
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

  const gauges: { id: InfraId; label: string; demand: number; cap: number; fmt: (x: number) => string }[] = [
    { id: 'power', label: 'Électricité', demand: rates.watts, cap: rates.powerCap, fmt: watts },
    { id: 'network', label: 'Réseau', demand: rates.mbps, cap: rates.networkCap, fmt: bandwidth },
    { id: 'cooling', label: 'Refroidissement', demand: rates.heat, cap: rates.coolingCap, fmt: watts },
  ];

  return (
    <div className="career">
      <header className="c-top">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            ▦
          </span>
          <div>
            <h1>IdleDataLab</h1>
            <p className="muted">Carrière · {stage.name}</p>
          </div>
        </div>
        <div className="c-balance">
          <span className="label">Solde</span>
          <strong className="value">{money(world.money)}</strong>
          <span className="muted small">{rate(rates.net)} net</span>
        </div>
        <div className="c-top-actions">
          <span className={`status-text pill-tariff tariff-${rates.tariff}`}>
            {rates.hour >= 7 && rates.hour < 19 ? '☀' : '☾'} {gameClock(world.time)} · {ENERGY.tariffs[rates.tariff].name}
          </span>
          {mission.status !== 'none' && (
            <span className="status-text muted">
              Mission : {mission.label}
            </span>
          )}
          {rushActive(world) && <span className="pill pill-rush">Rush ×5 · {Math.ceil(world.spikes.rushUntil - world.time)} s</span>}
          {world.incidents.active && <span className="pill pill-alert">{INCIDENTS.kinds[world.incidents.active.kind].name}</span>}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSoundEnabled(!soundOn);
              setSoundOn(!soundOn);
            }}
          >
            {soundOn ? 'Couper le son' : 'Activer le son'}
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
            {session.absence.spikesMissed > 0 && <p className="muted">{session.absence.spikesMissed} pic(s) de trafic sont passés sans toi.</p>}
            {session.absence.incidents > 0 && (
              <p className="muted">{session.absence.incidents} panne(s) réparée(s) par le technicien d'astreinte, avec une baisse de production le temps de la réparation.</p>
            )}
          </div>
          <button type="button" className="btn" onClick={session.dismissAbsence}>
            Fermer le récapitulatif
          </button>
        </section>
      )}

      <section className="c-cards" aria-label="Indicateurs">
        <div className="c-card">
          <span className="label">Gain net</span>
          <strong>{rate(rates.net)}</strong>
          <span className="muted small">
            Brut {rate(rates.production)} · facture {rate(rates.bill)}
          </span>
          <span className="muted small">
            Clic +{money(rates.click)} · ×{rates.multiplier.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
          </span>
        </div>
        {gauges.map((g) => {
          const load = g.cap > 0 ? g.demand / g.cap : 0;
          const limiting = rates.limitedBy === g.id;
          const broken = world.incidents.active && INCIDENTS.kinds[world.incidents.active.kind].infra === g.id;
          return (
            <div key={g.id} className={`c-card ${limiting ? 'c-card-limit' : ''} ${broken ? 'c-card-broken' : ''}`}>
              <span className="label">
                {g.label}
                {broken && ' · panne'}
              </span>
              <strong>{percent(load)}</strong>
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
          );
        })}
        <div className="c-card">
          <span className="label">{stage.name}</span>
          <strong>
            {usedRackUnits(world)} / {rackUnits(world)} U
          </strong>
          <span className="muted small">
            {racksOwned(world)} baie(s) · étagères {usedFloorSlots(world)} / {stage.floorSlots}
          </span>
        </div>
      </section>

      <main className="c-main">
        <section className="c-scene panel" aria-label="Datacenter">
          <SceneView
            view={view}
            lowQuality={lowQuality}
            onWork={(x, y) => !readOnly && doClick(x, y)}
            onSpike={(x, y) => !readOnly && catchSpike(x, y)}
            onIncident={(x, y) => !readOnly && repair(x, y)}
          />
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
          <p className="sr-only" role="status">
            {announce}
          </p>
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
            {TABS.map(([id, label]) => (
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
                {label}
                {id === 'upgrades' && availableUpgrades(world).length > 0 && <span className="badge-dot">{availableUpgrades(world).length}</span>}
              </button>
            ))}
          </div>
          <div className="c-tabpanel" role="tabpanel" id="career-tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
            {tab === 'hardware' && <Hardware world={world} qty={qty} setQty={setQty} sell={sell} setSell={setSell} readOnly={readOnly} session={session} />}
            {tab === 'upgrades' && <Upgrades world={world} readOnly={readOnly} session={session} onShowHardware={() => setTab('hardware')} />}
            {tab === 'infra' && <Infra world={world} readOnly={readOnly} session={session} />}
            {tab === 'missions' && <Missions world={world} mission={mission} onOpen={onOpenMission} />}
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
      </main>

      <footer className="c-progress panel" aria-label="Progression">
        <ol className="steps">
          {STAGES.map((st) => (
            <li key={st.index} className={st.index < world.stage ? 'done' : st.index === world.stage ? 'current' : ''}>
              <span className="dot" aria-hidden="true">
                {st.index < world.stage ? '✓' : st.index + 1}
              </span>
              <span>{st.name}</span>
            </li>
          ))}
        </ol>
        <div className="next-goal">
          {next ? (
            <>
              <span className="label">Prochain palier</span>
              <strong>{next.name}</strong>
              <span className="muted small">{next.description}</span>
              <span className="meter" aria-hidden="true">
                <span style={{ width: `${Math.min(100, (world.money / next.cost) * 100)}%` }} />
              </span>
              <button type="button" className="btn btn-primary" disabled={readOnly || world.money < next.cost} onClick={() => session.run(advanceStage) && sfx.stage()}>
                Passer au palier · {money(next.cost)}
              </button>
              {world.money < next.cost && rates.net > 0 && (
                <span className="muted small">Encore {duration((next.cost - world.money) / rates.net)} au rythme actuel</span>
              )}
            </>
          ) : (
            <>
              <span className="label">Tous les paliers sont atteints</span>
              <strong>Prépare une levée de fonds</strong>
            </>
          )}
        </div>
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
        text={`Tu repars du garage avec ${potentialInvestors(world) - world.investors} investisseur(s) de plus (+${Math.round((potentialInvestors(world) - world.investors) * CAREER.investorBonus * 100)} % de production). Succès, records de mission et investisseurs sont conservés.`}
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
        Baies : {usedRackUnits(world)} / {rackUnits(world)} U · étagères : {usedFloorSlots(world)} / {STAGES[world.stage].floorSlots}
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
                <div>
                  <strong>???</strong>
                  <p className="muted small">Se découvre au palier « {STAGES[m.minStage].name} ».</p>
                </div>
              </li>
            );
          }
          const q = quoteMachine(world, m.id, qty);
          const sale = quoteSale(world, m.id, qty);
          const each = m.production * machineMultiplier(world, m.id) * careerRates(world).multiplier;
          return (
            <li key={m.id} className="shop-item">
              <div>
                <strong>{m.name}</strong> <span className="muted small">× {world.machines[m.id]}</span>
                <p className="muted small">{m.description}</p>
                <p className="stats-line small">
                  <span>{rate(each)}</span>
                  <span>{watts(m.watts)}</span>
                  <span>{bandwidth(m.mbps)}</span>
                  <span>{m.placement === 'floor' ? 'étagère' : `${m.units} U`}</span>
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
                <button
                  type="button"
                  className="btn btn-buy"
                  disabled={readOnly || q.n === 0 || world.money < q.cost}
                  title={q.reason ?? undefined}
                  onClick={() => session.run((s) => buyMachine(s, m.id as MachineId, qty)) && sfx.buy()}
                >
                  Acheter {q.n > 1 ? `${q.n} · ` : ''}
                  {money(q.cost)}
                  {q.reason && <small>{q.reason}</small>}
                </button>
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
        {owned.length} acquise(s) · {locked} encore cachée(s).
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
      <ul className="shop-list">
        {rows.map((r) => (
          <li key={r.id} className="shop-item">
            <div>
              <strong>{INFRA[r.id].name}</strong> <span className="muted small">niv. {world.infra[r.id]}</span>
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
        {(['solar', 'battery'] as const).map((id) => {
          const d = INFRA[id];
          const lvl = world.infra[id];
          const unit = id === 'solar' ? (x: number) => `${watts(x)} crête` : (x: number) => `${watts(x).replace('W', 'Wh')}`;
          const now = lvl > 0 ? d.base * d.perLevel ** (lvl - 1) : 0;
          const after = d.base * d.perLevel ** lvl;
          const locked = world.stage < d.minStage;
          return (
            <li key={id} className={`shop-item ${locked ? 'locked' : ''}`}>
              <div>
                <strong>{d.name}</strong> <span className="muted small">niv. {lvl}</span>
                <p className="muted small">{locked ? `Disponible au palier « ${STAGES[d.minStage].name} ».` : d.description}</p>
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
        <li className="shop-item">
          <div>
            <strong>{INFRA.rack.name}</strong>{' '}
            <span className="muted small">
              {racksOwned(world)} / {stage.maxRacks} baies
            </span>
            <p className="muted small">
              {world.stage < INFRA.rack.minStage ? `Disponible au palier « ${STAGES[INFRA.rack.minStage].name} ».` : INFRA.rack.description}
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

function Missions({ world, mission, onOpen }: { world: CareerState; mission: MissionInfo; onOpen(): void }) {
  return (
    <ul className="shop-list">
      {MISSIONS.map((m) => {
        const unlocked = missionUnlocked(world, m.id);
        const best = world.missionBest[m.id] ?? 0;
        return (
          <li key={m.id} className={`shop-item mission ${unlocked ? '' : 'locked'}`}>
            <div>
              <strong>{m.name}</strong>
              <p className="muted small">{m.description}</p>
              <p className="small">
                Meilleur résultat : {best} / 3 objectifs · bonus permanent +{Math.round(best * CAREER.missionObjectiveBonus * 100)} % de production
                {best < 3 && ` (jusqu'à +${Math.round(3 * CAREER.missionObjectiveBonus * 100)} %)`}.
              </p>
              {mission.status === 'running' && <p className="small">En cours : {mission.label}. Elle continue de tourner pendant ton absence.</p>}
            </div>
            <button type="button" className="btn btn-primary" disabled={!unlocked} onClick={onOpen}>
              {!unlocked ? `Débloquer au palier « ${STAGES[m.minStage].name} »` : mission.status === 'running' ? 'Reprendre' : mission.status === 'finished' ? 'Voir le bilan' : 'Lancer'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Awards({ world }: { world: CareerState }) {
  return (
    <div>
      <p className="muted small">
        {world.achievements.length} / {ACHIEVEMENTS.length} succès · chaque succès donne +1 % de production.
      </p>
      <ul className="awards">
        {ACHIEVEMENTS.map((a) => {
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
          {world.incidents.count} · {world.incidents.repairedByHand} réparée(s) à la main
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
