/**
 * Moteur du mode Carrière. Pur : aucun accès à React, au navigateur ni à l'heure système.
 *
 * advanceCareer(state, dt) intègre la production par segments bornés par la fin d'un rush,
 * l'apparition ou l'expiration d'un pic de trafic et le prochain palier de gains (succès).
 * Entre deux bornes, la production est constante : le résultat ne dépend pas du découpage.
 */
import {
  CAREER,
  CLICK_MILESTONES,
  EARNED_MILESTONES,
  FIRST_RACK_UNITS,
  INCIDENTS,
  INFRA,
  MACHINES,
  MISSIONS,
  SPIKE_MILESTONES,
  SPIKES,
  STAGES,
  UPGRADES,
  type AchievementDef,
  type IncidentKind,
  type InfraId,
  type MachineDef,
  type MachineId,
  type UpgradeDef,
} from '../content/career';

export const CAREER_VERSION = 2;

export interface Spike {
  spawnedAt: number;
  expiresAt: number;
}

export interface Incident {
  kind: IncidentKind;
  startedAt: number;
  /** Instant de l'auto-réparation par un technicien. */
  repairAt: number;
  clicksLeft: number;
}

export interface CareerLogEntry {
  id: number;
  t: number;
  text: string;
}

export interface CareerState {
  version: number;
  /** Secondes de carrière écoulées. */
  time: number;
  money: number;
  /** Gains depuis la dernière levée de fonds. */
  runEarned: number;
  /** Gains depuis le tout début, toutes levées de fonds confondues. */
  allTimeEarned: number;
  clicks: number;
  clickEarned: number;
  stage: number;
  machines: Record<MachineId, number>;
  infra: Record<InfraId, number>;
  upgrades: string[];
  achievements: string[];
  investors: number;
  prestiges: number;
  missionBest: Record<string, number>;
  spikes: {
    rng: number;
    nextAt: number;
    active: Spike | null;
    clicked: number;
    missed: number;
    rushUntil: number;
  };
  incidents: {
    nextAt: number;
    active: Incident | null;
    count: number;
    repairedByHand: number;
  };
  log: CareerLogEntry[];
  nextLogId: number;
}

const LOG_LIMIT = 60;
const EPS = 1e-9;

// ---------------------------------------------------------------------------
// Aléatoire déterministe (mulberry32), stocké dans l'état
// ---------------------------------------------------------------------------

export function nextRandom(s: CareerState): number {
  let t = (s.spikes.rng = (s.spikes.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function between(s: CareerState, range: readonly [number, number]): number {
  return range[0] + nextRandom(s) * (range[1] - range[0]);
}

// ---------------------------------------------------------------------------
// État initial
// ---------------------------------------------------------------------------

function zeroMachines(): Record<MachineId, number> {
  return Object.fromEntries(MACHINES.map((m) => [m.id, 0])) as Record<MachineId, number>;
}

export function createCareer(seed = 20261201): CareerState {
  const s: CareerState = {
    version: CAREER_VERSION,
    time: 0,
    money: 0,
    runEarned: 0,
    allTimeEarned: 0,
    clicks: 0,
    clickEarned: 0,
    stage: 0,
    machines: zeroMachines(),
    infra: { power: 0, network: 0, cooling: 0, rack: 0 },
    upgrades: [],
    achievements: [],
    investors: 0,
    prestiges: 0,
    missionBest: {},
    spikes: { rng: seed >>> 0, nextAt: 0, active: null, clicked: 0, missed: 0, rushUntil: 0 },
    incidents: { nextAt: 0, active: null, count: 0, repairedByHand: 0 },
    log: [],
    nextLogId: 1,
  };
  s.spikes.nextAt = between(s, SPIKES.firstDelay);
  s.incidents.nextAt = between(s, INCIDENTS.firstDelay);
  return s;
}

export function cloneCareer(s: CareerState): CareerState {
  return structuredClone(s);
}

export function careerLog(s: CareerState, text: string): void {
  s.log.push({ id: s.nextLogId++, t: s.time, text });
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

// ---------------------------------------------------------------------------
// Multiplicateurs et capacités
// ---------------------------------------------------------------------------

export function hasUpgrade(s: CareerState, id: string): boolean {
  return s.upgrades.includes(id);
}

function ownedUpgrades(s: CareerState): UpgradeDef[] {
  return UPGRADES.filter((u) => s.upgrades.includes(u.id));
}

function product(s: CareerState, pick: (u: UpgradeDef) => number): number {
  return ownedUpgrades(s).reduce((acc, u) => acc * pick(u), 1);
}

export function machineMultiplier(s: CareerState, id: MachineId): number {
  return product(s, (u) => (u.effect.kind === 'machineMult' && u.effect.machine === id ? u.effect.factor : 1));
}

export function globalMultiplier(s: CareerState): number {
  const upgrades = product(s, (u) => (u.effect.kind === 'globalMult' ? u.effect.factor : 1));
  const missions = Object.values(s.missionBest).reduce((a, b) => a + b, 0);
  return (
    upgrades *
    (1 + CAREER.achievementBonus * s.achievements.length) *
    (1 + CAREER.investorBonus * s.investors) *
    (1 + CAREER.missionObjectiveBonus * missions)
  );
}

export function wattsMultiplier(s: CareerState): number {
  return product(s, (u) => (u.effect.kind === 'wattsMult' ? u.effect.factor : 1));
}

export function infraCapacity(s: CareerState, id: 'power' | 'network' | 'cooling'): number {
  const def = INFRA[id];
  const base = def.base * def.perLevel ** s.infra[id];
  if (id === 'network') return base * product(s, (u) => (u.effect.kind === 'networkMult' ? u.effect.factor : 1));
  if (id === 'cooling') return base * product(s, (u) => (u.effect.kind === 'coolingMult' ? u.effect.factor : 1));
  return base;
}

export function rackUnits(s: CareerState): number {
  return (s.stage >= 1 ? FIRST_RACK_UNITS : 0) + s.infra.rack * INFRA.rack.perLevel;
}

export function racksOwned(s: CareerState): number {
  return (s.stage >= 1 ? 1 : 0) + s.infra.rack;
}

export function usedRackUnits(s: CareerState): number {
  return MACHINES.reduce((sum, m) => sum + (m.placement === 'rack' ? s.machines[m.id] * m.units : 0), 0);
}

export function usedFloorSlots(s: CareerState): number {
  return MACHINES.reduce((sum, m) => sum + (m.placement === 'floor' ? s.machines[m.id] : 0), 0);
}

export function rushActive(s: CareerState): boolean {
  return s.time < s.spikes.rushUntil - EPS;
}

export interface CareerRates {
  /** Production brute avant contraintes et rush. */
  base: number;
  multiplier: number;
  watts: number;
  mbps: number;
  heat: number;
  powerCap: number;
  networkCap: number;
  coolingCap: number;
  /** Facteur commun appliqué quand une ressource sature : min(1, capacité / demande). */
  factor: number;
  limitedBy: 'power' | 'network' | 'cooling' | null;
  rush: number;
  /** Euros par seconde réellement produits. */
  production: number;
  click: number;
}

export function careerRates(s: CareerState): CareerRates {
  let base = 0;
  let watts = 0;
  let mbps = 0;
  for (const m of MACHINES) {
    const n = s.machines[m.id];
    if (n === 0) continue;
    base += n * m.production * machineMultiplier(s, m.id);
    watts += n * m.watts;
    mbps += n * m.mbps;
  }
  watts *= wattsMultiplier(s);
  const heat = watts;
  const powerCap = infraCapacity(s, 'power') * incidentFactor(s, 'power');
  const networkCap = infraCapacity(s, 'network') * incidentFactor(s, 'network');
  const coolingCap = infraCapacity(s, 'cooling') * incidentFactor(s, 'cooling');
  const ratios: [CareerRates['limitedBy'], number][] = [
    ['power', watts > 0 ? powerCap / watts : Infinity],
    ['network', mbps > 0 ? networkCap / mbps : Infinity],
    ['cooling', heat > 0 ? coolingCap / heat : Infinity],
  ];
  let factor = 1;
  let limitedBy: CareerRates['limitedBy'] = null;
  for (const [k, r] of ratios) {
    if (r < factor) {
      factor = r;
      limitedBy = k;
    }
  }
  const multiplier = globalMultiplier(s);
  const rush = rushActive(s) ? SPIKES.rush.factor : 1;
  const production = base * multiplier * factor * rush;
  const clickMult = product(s, (u) => (u.effect.kind === 'clickMult' ? u.effect.factor : 1));
  const clickPct = ownedUpgrades(s).reduce((a, u) => a + (u.effect.kind === 'clickPct' ? u.effect.pct : 0), 0);
  const click = CAREER.clickBase * clickMult + clickPct * production;
  return { base, multiplier, watts, mbps, heat, powerCap, networkCap, coolingCap, factor, limitedBy, rush, production, click };
}

// ---------------------------------------------------------------------------
// Succès
// ---------------------------------------------------------------------------

function fmtShort(n: number): string {
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export const ACHIEVEMENTS: readonly (AchievementDef & { test: (s: CareerState) => boolean })[] = [
  ...EARNED_MILESTONES.map((n, i) => ({
    id: `earned-${i + 1}`,
    name: ['Premiers euros', 'Petit commerce', 'Affaire rentable', 'Milliardaire du rack', 'Empire des données', 'Au-delà du nuage'][i],
    description: `Gagner ${fmtShort(n)} € au total.`,
    test: (s: CareerState) => s.allTimeEarned >= n - EPS,
  })),
  ...CLICK_MILESTONES.map((n, i) => ({
    id: `clicks-${i + 1}`,
    name: ['Doigt agile', 'Tendinite évitée', 'Opérateur légendaire'][i],
    description: `Traiter ${fmtShort(n)} requêtes à la main.`,
    test: (s: CareerState) => s.clicks >= n,
  })),
  ...MACHINES.map((m) => ({
    id: `own-${m.id}-1`,
    name: `Premier ${m.name.toLowerCase()}`,
    description: `Installer un ${m.name.toLowerCase()}.`,
    test: (s: CareerState) => s.machines[m.id] >= 1,
  })),
  ...MACHINES.map((m) => ({
    id: `own-${m.id}-50`,
    name: `Flotte : ${m.name.toLowerCase()}`,
    description: `Posséder 50 ${m.name.toLowerCase()}s.`,
    test: (s: CareerState) => s.machines[m.id] >= 50,
  })),
  ...STAGES.slice(1).map((st) => ({
    id: `stage-${st.index}`,
    name: st.name,
    description: `Atteindre le palier « ${st.name} ».`,
    test: (s: CareerState) => s.stage >= st.index,
  })),
  ...SPIKE_MILESTONES.map((n, i) => ({
    id: `spikes-${i + 1}`,
    name: ['Réflexes', 'Astreinte', 'Chasseur de pics'][i],
    description: `Saisir ${n} pic${n > 1 ? 's' : ''} de trafic.`,
    test: (s: CareerState) => s.spikes.clicked >= n,
  })),
  {
    id: 'repair-1',
    name: 'Dépanneur',
    description: 'Réparer une panne à la main.',
    test: (s: CareerState) => s.incidents.repairedByHand >= 1,
  },
  {
    id: 'mission-weekend',
    name: 'Week-end parfait',
    description: 'Réussir les trois objectifs de la mission « Le week-end du tournoi ».',
    test: (s: CareerState) => (s.missionBest.weekend ?? 0) >= 3,
  },
  {
    id: 'prestige-1',
    name: 'Première levée de fonds',
    description: 'Convaincre des investisseurs une première fois.',
    test: (s: CareerState) => s.prestiges >= 1,
  },
];

/** Débloque les succès atteints. Renvoie les nouveaux. */
export function checkAchievements(s: CareerState): AchievementDef[] {
  const added: AchievementDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements.includes(a.id) && a.test(s)) {
      s.achievements.push(a.id);
      added.push(a);
      careerLog(s, `Succès débloqué : ${a.name} (+1 % de production).`);
    }
  }
  return added;
}

// ---------------------------------------------------------------------------
// Avance du temps
// ---------------------------------------------------------------------------

export function earn(s: CareerState, amount: number): void {
  s.money += amount;
  s.runEarned += amount;
  s.allTimeEarned += amount;
}

export function spikeInterval(s: CareerState): number {
  const f = product(s, (u) => (u.effect.kind === 'spikeInterval' ? u.effect.factor : 1));
  return between(s, SPIKES.interval) * f;
}

/** Capacité restante (0–1) d'une infrastructure touchée par une panne. */
export function incidentFactor(s: CareerState, infra: 'power' | 'network' | 'cooling'): number {
  const a = s.incidents.active;
  if (!a || INCIDENTS.kinds[a.kind].infra !== infra) return 1;
  const severity = product(s, (u) => (u.effect.kind === 'incidentSeverity' ? u.effect.factor : 1));
  return 1 - INCIDENTS.kinds[a.kind].loss * severity;
}

export function repairSeconds(s: CareerState): number {
  return INCIDENTS.autoRepairSeconds * product(s, (u) => (u.effect.kind === 'repairTime' ? u.effect.factor : 1));
}

export function incidentInterval(s: CareerState): number {
  return between(s, INCIDENTS.interval);
}

const INCIDENT_KINDS: IncidentKind[] = ['cooling', 'power', 'network'];

function processIncidents(s: CareerState): void {
  const inc = s.incidents;
  if (inc.active && s.time >= inc.active.repairAt - EPS) {
    careerLog(s, `${INCIDENTS.kinds[inc.active.kind].name} : réparation terminée par le technicien d'astreinte.`);
    inc.active = null;
    inc.nextAt = s.time + incidentInterval(s);
  }
  if (!inc.active && s.time >= inc.nextAt - EPS) {
    if (s.stage < INCIDENTS.minStage) {
      // Pas de panne au garage : on repousse.
      inc.nextAt = s.time + incidentInterval(s);
      return;
    }
    const kind = INCIDENT_KINDS[Math.floor(nextRandom(s) * INCIDENT_KINDS.length)];
    inc.active = { kind, startedAt: s.time, repairAt: s.time + repairSeconds(s), clicksLeft: INCIDENTS.repairClicks };
    inc.count++;
    careerLog(s, `${INCIDENTS.kinds[kind].name} ! Capacité réduite jusqu'à la réparation.`);
  }
}

function processSpikes(s: CareerState): void {
  const sp = s.spikes;
  if (sp.active && s.time >= sp.active.expiresAt - EPS) {
    sp.active = null;
    sp.missed++;
    sp.nextAt = s.time + spikeInterval(s);
  }
  if (!sp.active && s.time >= sp.nextAt - EPS) {
    sp.active = { spawnedAt: s.time, expiresAt: s.time + SPIKES.lifetime };
  }
}

function nextEarnedMilestone(s: CareerState): number | null {
  for (const n of EARNED_MILESTONES) if (s.allTimeEarned < n - EPS) return n;
  return null;
}

/** Avance de dt secondes (dt ≥ 0). Renvoie un nouvel état. */
export function advanceCareer(prev: CareerState, dt: number): CareerState {
  const s = cloneCareer(prev);
  if (!(dt > 0)) return s;
  const end = s.time + dt;
  processSpikes(s);
  processIncidents(s);
  let guard = 0;
  while (s.time < end - EPS) {
    if (++guard > 100_000) throw new Error('advanceCareer : boucle infinie');
    const r = careerRates(s);
    let next = end;
    let milestone: number | null = null;
    if (s.spikes.rushUntil > s.time + EPS) next = Math.min(next, s.spikes.rushUntil);
    if (s.spikes.active) next = Math.min(next, s.spikes.active.expiresAt);
    else next = Math.min(next, s.spikes.nextAt);
    if (s.incidents.active) next = Math.min(next, s.incidents.active.repairAt);
    else next = Math.min(next, s.incidents.nextAt);
    const ms = nextEarnedMilestone(s);
    if (ms !== null && r.production > 0) {
      const tm = s.time + (ms - s.allTimeEarned) / r.production;
      if (tm < next) {
        next = tm;
        milestone = ms;
      }
    }
    next = Math.max(next, s.time);
    earn(s, r.production * (next - s.time));
    if (milestone !== null) s.allTimeEarned = Math.max(s.allTimeEarned, milestone);
    s.time = next;
    processSpikes(s);
    processIncidents(s);
    checkAchievements(s);
  }
  s.time = end;
  return s;
}

// ---------------------------------------------------------------------------
// Coûts
// ---------------------------------------------------------------------------

export function machineDef(id: MachineId): MachineDef {
  return MACHINES.find((m) => m.id === id)!;
}

/** Prix de n machines à partir de `owned` déjà possédées (série géométrique). */
export function bulkCost(base: number, owned: number, n: number, r: number = CAREER.costGrowth): number {
  if (n <= 0) return 0;
  return (base * r ** owned * (r ** n - 1)) / (r - 1);
}

/** Nombre maximal achetable avec `money`. */
export function maxAffordable(base: number, owned: number, money: number, r: number = CAREER.costGrowth): number {
  const first = base * r ** owned;
  if (money < first) return 0;
  let n = Math.floor(Math.log((money * (r - 1)) / first + 1) / Math.log(r));
  // Corrige les erreurs d'arrondi du logarithme.
  while (n > 0 && bulkCost(base, owned, n, r) > money + EPS) n--;
  while (bulkCost(base, owned, n + 1, r) <= money + EPS) n++;
  return n;
}

/** Tailles des baies dans l'ordre d'affichage : la 12U du palier 1, puis les 42U. */
export function rackSizes(stage: number, extraRacks: number): number[] {
  return [...(stage >= 1 ? [FIRST_RACK_UNITS] : []), ...Array.from({ length: extraRacks }, () => INFRA.rack.perLevel)];
}

export interface RackPlacement {
  id: MachineId;
  /** Première unité occupée dans la baie (0 = bas). */
  startU: number;
  units: number;
}

/**
 * Range les machines de baie : les plus grandes d'abord, chacune dans la première baie qui a la place
 * (first-fit décroissant). Le même rangement sert à l'achat et à l'affichage : une machine payée a
 * toujours une place visible.
 */
export function packRacks(counts: Record<MachineId, number>, sizes: number[]): { racks: RackPlacement[][]; fits: boolean } {
  const free = [...sizes];
  const racks: RackPlacement[][] = sizes.map(() => []);
  const ordered = MACHINES.filter((m) => m.placement === 'rack').sort((a, b) => b.units - a.units);
  let fits = true;
  for (const m of ordered) {
    let left = counts[m.id];
    for (let r = 0; r < free.length && left > 0; r++) {
      const n = Math.min(left, Math.floor(free[r] / m.units));
      for (let k = 0; k < n; k++) racks[r].push({ id: m.id, startU: sizes[r] - free[r] + k * m.units, units: m.units });
      free[r] -= n * m.units;
      left -= n;
    }
    if (left > 0) fits = false;
  }
  return { racks, fits };
}

function fitsWith(s: CareerState, id: MachineId, n: number, sizes: number[]): boolean {
  return packRacks({ ...s.machines, [id]: s.machines[id] + n }, sizes).fits;
}

/** Place restante pour une machine (en nombre d'unités de cette machine). */
export function roomFor(s: CareerState, id: MachineId): number {
  const m = machineDef(id);
  if (m.placement === 'floor') return Math.max(0, STAGES[s.stage].floorSlots - usedFloorSlots(s));
  const sizes = rackSizes(s.stage, s.infra.rack);
  // Borne haute : l'espace libre total. Recherche du plus grand n qui se range réellement.
  let lo = 0;
  let hi = Math.max(0, Math.floor((rackUnits(s) - usedRackUnits(s)) / m.units));
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (fitsWith(s, id, mid, sizes)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function infraCost(s: CareerState, id: InfraId): number {
  const d = INFRA[id];
  return d.baseCost * d.costGrowth ** s.infra[id];
}

export function upgradeUnlocked(s: CareerState, u: UpgradeDef): boolean {
  const k = u.unlock;
  switch (k.kind) {
    case 'clicks':
      return s.clicks >= k.n;
    case 'earned':
      return s.allTimeEarned >= k.n;
    case 'owned':
      return s.machines[k.machine] >= k.n;
    case 'stage':
      return s.stage >= k.n;
    case 'spikes':
      return s.spikes.clicked >= k.n;
    case 'incidents':
      return s.incidents.count >= k.n;
  }
}

export function potentialInvestors(s: CareerState): number {
  return Math.floor(Math.cbrt(s.allTimeEarned / CAREER.prestigeUnit) + EPS);
}

export function missionUnlocked(s: CareerState, id: string): boolean {
  const m = MISSIONS.find((x) => x.id === id);
  return !!m && s.stage >= m.minStage;
}
