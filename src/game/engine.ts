/**
 * Moteur de simulation pur. Aucun accès à React, au navigateur ni à l'heure système.
 *
 * advanceTo(state, target) avance par intervalles bornés par les changements
 * de demande, débuts de tâches, fins effectives, échéances et fin du scénario.
 * Sur chaque intervalle, le travail, l'énergie et les recettes sont intégrés
 * sans arrondi. À un même instant, l'ordre est : livraisons, fin du tournoi,
 * échéances, puis activation des nouvelles charges.
 */
import {
  CATALOG,
  CONTRACTS,
  GAMING_PROFILE_MBPS,
  INITIAL_SWITCH_U,
  SCENARIO,
  type ContractId,
} from '../content/scenario';
import { formatEur, formatMbps } from './format';
import { formatDuration, formatHour, hourOfDay } from './time';
import { STATE_VERSION, type GameState, type JournalEntry, type JournalKind, type Segment } from './types';

/** Tolérances numériques. */
const EPS_MBIT = 1e-3;
const EPS_UNIT_MIN = 1e-6;
const EPS_FRACTION = 1e-9;
const SNAP_MIN = 1e-9;

export const BACKUP_TOTAL_MBIT = CONTRACTS.backup.sizeGb * 8000; // Go décimaux → Mbit
export const RENDER_TOTAL_UNIT_MIN = CONTRACTS.render.unitHours * 60;

export function createNewGame(): GameState {
  return {
    version: STATE_VERSION,
    scenarioId: SCENARIO.id,
    time: 0,
    started: false,
    finished: false,
    money: SCENARIO.startMoney,
    linkMbps: SCENARIO.linkBaseMbps,
    linkUpgraded: false,
    rack: [{ uid: 'dev-1', model: 'switch', startU: INITIAL_SWITCH_U, on: true }],
    inventory: [{ uid: 'dev-2', model: 'server' }],
    nextUid: 3,
    contracts: {
      gaming: {
        status: 'offered',
        signedAt: null,
        revenue: 0,
        servedMinutes: 0,
        demandMinutes: 0,
        tournament: { status: 'pending', worstFraction: 1, shortfallMinutes: 0 },
      },
      backup: {
        status: 'offered',
        signedAt: null,
        slotStart: null,
        startedAt: null,
        remainingMbit: BACKUP_TOTAL_MBIT,
        deliveredAt: null,
        throttledMinutes: 0,
      },
      render: {
        status: 'offered',
        signedAt: null,
        remainingUnitMin: RENDER_TOTAL_UNIT_MIN,
        deliveredAt: null,
        paused: false,
        pausedMinutes: 0,
      },
    },
    ledger: {
      revenue: { gaming: 0, tournamentBonus: 0, backup: 0, render: 0 },
      purchases: 0,
      upgrades: 0,
      energy: 0,
      energyKWh: 0,
    },
    stats: { saturationMinutes: 0, saturationEpisodes: 0, peakDemandMbps: 0, peakAt: null },
    flags: { saturated: false, saturationStartedAt: null, dataReadyLogged: false },
    journal: [],
    nextJournalId: 1,
    history: [],
  };
}

export function cloneState(s: GameState): GameState {
  return structuredClone(s);
}

export function log(
  s: GameState,
  kind: JournalKind,
  client: ContractId | null,
  text: string,
  amount?: number,
): JournalEntry {
  const entry: JournalEntry = { id: s.nextJournalId++, t: s.time, kind, client, text };
  if (amount !== undefined) entry.amount = amount;
  s.journal.push(entry);
  return entry;
}

// ---------------------------------------------------------------------------
// Capacités et demandes instantanées
// ---------------------------------------------------------------------------

export function hasInstalled(s: GameState, model: 'switch' | 'server' | 'nas'): boolean {
  return s.rack.some((d) => d.model === model && d.on);
}

export function cpuCapacity(s: GameState): number {
  return s.rack.reduce((sum, d) => sum + (d.on ? CATALOG[d.model].cpuUnits ?? 0 : 0), 0);
}

export function linkCapacity(s: GameState): number {
  return hasInstalled(s, 'switch') ? s.linkMbps : 0;
}

export function powerWatts(s: GameState): number {
  return s.rack.reduce((sum, d) => sum + (d.on ? CATALOG[d.model].watts : 0), 0);
}

export function isTournament(t: number): boolean {
  return t >= CONTRACTS.gaming.tournamentStart && t < CONTRACTS.gaming.tournamentEnd;
}

export function gamingNetDemandAt(t: number): number {
  return GAMING_PROFILE_MBPS[hourOfDay(t)];
}

export function backupTransferring(s: GameState): boolean {
  const b = s.contracts.backup;
  return b.status === 'active' && b.startedAt !== null && b.remainingMbit > 0;
}

export function renderRunnable(s: GameState): boolean {
  const r = s.contracts.render;
  return r.status === 'active' && r.remainingUnitMin > 0;
}

export interface Rates {
  capMbps: number;
  gamingDemand: number;
  backupDemand: number;
  totalDemand: number;
  /** Règle réseau : même facteur pour toutes les demandes actives. */
  netFactor: number;
  gamingServed: number;
  backupServed: number;
  cpuCap: number;
  cpuGamingDemand: number;
  cpuGaming: number;
  cpuRender: number;
  /** Fraction du service gaming réellement assurée (réseau et calcul). */
  gamingFraction: number;
  watts: number;
  saturated: boolean;
}

/** Calcule les débits et allocations constants sur l'intervalle qui commence à s.time. */
export function computeRates(s: GameState): Rates {
  const t = s.time;
  const gamingActive = s.contracts.gaming.status === 'active';
  const capMbps = linkCapacity(s);
  const gamingDemand = gamingActive ? gamingNetDemandAt(t) : 0;
  const backupDemand = backupTransferring(s) && hasInstalled(s, 'nas') ? CONTRACTS.backup.rateMbps : 0;
  const totalDemand = gamingDemand + backupDemand;
  // Règle réseau : facteur commun min(1, capacité / demandeTotale), zéro si aucune demande.
  const netFactor = totalDemand > 0 ? Math.min(1, capMbps / totalDemand) : 0;
  const gamingServed = gamingDemand * netFactor;
  const backupServed = backupDemand * netFactor;

  // Règle CPU : le gaming est servi d'abord, le reliquat va au rendu.
  const cpuCap = cpuCapacity(s);
  const cpuGamingDemand = gamingActive
    ? isTournament(t)
      ? CONTRACTS.gaming.tournamentCpuUnits
      : CONTRACTS.gaming.cpuUnits
    : 0;
  const cpuGaming = Math.min(cpuGamingDemand, cpuCap);
  const cpuFree = Math.max(0, cpuCap - cpuGaming);
  const cpuRender = renderRunnable(s) ? Math.min(CONTRACTS.render.maxUnits, cpuFree) : 0;

  const netFraction = gamingDemand > 0 ? netFactor : 1;
  const cpuFraction = cpuGamingDemand > 0 ? cpuGaming / cpuGamingDemand : 1;
  const gamingFraction = gamingActive ? Math.min(netFraction, cpuFraction) : 0;

  return {
    capMbps,
    gamingDemand,
    backupDemand,
    totalDemand,
    netFactor,
    gamingServed,
    backupServed,
    cpuCap,
    cpuGamingDemand,
    cpuGaming,
    cpuRender,
    gamingFraction,
    watts: powerWatts(s),
    saturated: totalDemand > capMbps + EPS_FRACTION,
  };
}

// ---------------------------------------------------------------------------
// Bornes d'intervalle
// ---------------------------------------------------------------------------

function nextBoundary(s: GameState, rates: Rates): { t: number; completes: 'backup' | 'render' | null } {
  const t = s.time;
  const candidates: number[] = [SCENARIO.durationMin, (Math.floor(t / 60 + SNAP_MIN) + 1) * 60];
  const add = (x: number | null) => {
    if (x !== null && x > t + SNAP_MIN) candidates.push(x);
  };
  const g = CONTRACTS.gaming;
  add(g.tournamentStart);
  add(g.tournamentEnd);
  const b = s.contracts.backup;
  add(CONTRACTS.backup.dataAvailableAt);
  if (b.status === 'active') {
    add(b.slotStart);
    add(CONTRACTS.backup.deadline);
  }
  if (b.status === 'offered') add(CONTRACTS.backup.slots[CONTRACTS.backup.slots.length - 1]);
  if (s.contracts.render.status === 'active' || s.contracts.render.status === 'offered') add(CONTRACTS.render.deadline);

  let next = Math.min(...candidates);
  let completes: 'backup' | 'render' | null = null;
  if (rates.backupServed > 0) {
    const tc = t + b.remainingMbit / (rates.backupServed * 60);
    if (tc <= next) {
      next = tc;
      completes = 'backup';
    }
  }
  if (rates.cpuRender > 0) {
    const tc = t + s.contracts.render.remainingUnitMin / rates.cpuRender;
    if (tc < next || (tc === next && completes === null)) {
      next = tc;
      completes = 'render';
    }
  }
  const rounded = Math.round(next);
  if (Math.abs(next - rounded) < SNAP_MIN && rounded > t) next = rounded;
  return { t: next, completes };
}

// ---------------------------------------------------------------------------
// Intégration et événements
// ---------------------------------------------------------------------------

function clientsSaturated(r: Rates): string {
  const names: string[] = [];
  if (r.gamingDemand > 0) names.push(CONTRACTS.gaming.client);
  if (r.backupDemand > 0) names.push(CONTRACTS.backup.client);
  return names.join(', ');
}

function onIntervalStart(s: GameState, r: Rates): void {
  // Saturation : journaliser début et fin.
  if (r.saturated && !s.flags.saturated) {
    s.flags.saturated = true;
    s.flags.saturationStartedAt = s.time;
    s.stats.saturationEpisodes++;
    log(
      s,
      'saturation-start',
      r.gamingDemand > 0 ? 'gaming' : 'backup',
      `Saturation à ${formatHour(s.time)} : ${formatMbps(r.totalDemand)} demandés pour ${formatMbps(r.capMbps)} disponibles (${clientsSaturated(r)}). Dépassement de ${formatMbps(r.totalDemand - r.capMbps)}.`,
    );
  } else if (!r.saturated && s.flags.saturated) {
    const dur = s.time - (s.flags.saturationStartedAt ?? s.time);
    s.flags.saturated = false;
    s.flags.saturationStartedAt = null;
    log(s, 'saturation-end', null, `Fin de saturation à ${formatHour(s.time)}, après ${formatDuration(dur)}.`);
  }
  // Rendu : pause et reprise.
  const render = s.contracts.render;
  if (renderRunnable(s)) {
    if (r.cpuRender <= 0 && !render.paused) {
      render.paused = true;
      log(s, 'render-paused', 'render', `Rendu en pause à ${formatHour(s.time)} : aucune unité de calcul libre.`);
    } else if (r.cpuRender > 0 && render.paused) {
      render.paused = false;
      const leftH = render.remainingUnitMin / 60;
      log(
        s,
        'render-resumed',
        'render',
        `Rendu repris à ${formatHour(s.time)} sur ${r.cpuRender} unités (${leftH.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} unités-heures restantes).`,
      );
    }
  }
  if (r.totalDemand > s.stats.peakDemandMbps + EPS_FRACTION) {
    s.stats.peakDemandMbps = r.totalDemand;
    s.stats.peakAt = s.time;
  }
}

function integrate(s: GameState, r: Rates, dt: number): void {
  if (dt <= 0) return;
  const t0 = s.time;
  const g = s.contracts.gaming;
  if (g.status === 'active') {
    const earned = (CONTRACTS.gaming.revenuePerHour / 60) * r.gamingFraction * dt;
    g.revenue += earned;
    g.servedMinutes += r.gamingFraction * dt;
    g.demandMinutes += dt;
    s.ledger.revenue.gaming += earned;
    s.money += earned;
    if (isTournament(t0)) {
      g.tournament.worstFraction = Math.min(g.tournament.worstFraction, r.gamingFraction);
      if (r.gamingFraction < 1 - EPS_FRACTION) g.tournament.shortfallMinutes += dt;
    }
  }
  const b = s.contracts.backup;
  if (r.backupServed > 0) {
    b.remainingMbit = Math.max(0, b.remainingMbit - r.backupServed * 60 * dt);
    if (r.netFactor < 1 - EPS_FRACTION) b.throttledMinutes += dt;
  }
  const rd = s.contracts.render;
  if (r.cpuRender > 0) {
    rd.remainingUnitMin = Math.max(0, rd.remainingUnitMin - r.cpuRender * dt);
  } else if (renderRunnable(s)) {
    rd.pausedMinutes += dt;
  }
  const kwh = (r.watts / 1000) * (dt / 60);
  const cost = kwh * SCENARIO.electricityEurPerKWh;
  s.ledger.energyKWh += kwh;
  s.ledger.energy += cost;
  s.money -= cost;
  if (r.saturated) s.stats.saturationMinutes += dt;

  const seg: Segment = {
    from: t0,
    to: t0 + dt,
    capMbps: r.capMbps,
    gamingDemand: r.gamingDemand,
    backupDemand: r.backupDemand,
    gamingServed: r.gamingServed,
    backupServed: r.backupServed,
    cpuCap: r.cpuCap,
    cpuGamingDemand: r.cpuGamingDemand,
    cpuGaming: r.cpuGaming,
    cpuRender: r.cpuRender,
    watts: r.watts,
  };
  const last = s.history[s.history.length - 1];
  if (last && Math.abs(last.to - seg.from) < SNAP_MIN && sameRates(last, seg)) last.to = seg.to;
  else s.history.push(seg);
}

function sameRates(a: Segment, b: Segment): boolean {
  return (
    a.capMbps === b.capMbps &&
    a.gamingDemand === b.gamingDemand &&
    a.backupDemand === b.backupDemand &&
    a.gamingServed === b.gamingServed &&
    a.backupServed === b.backupServed &&
    a.cpuCap === b.cpuCap &&
    a.cpuGamingDemand === b.cpuGamingDemand &&
    a.cpuGaming === b.cpuGaming &&
    a.cpuRender === b.cpuRender &&
    a.watts === b.watts
  );
}

/** Traite tout ce qui se passe à l'instant s.time, dans l'ordre imposé. */
export function processInstant(s: GameState): void {
  const t = s.time;
  const b = s.contracts.backup;
  const r = s.contracts.render;
  const g = s.contracts.gaming;
  const C = CONTRACTS;

  // 1. Travail effectué et livraisons.
  if (b.status === 'active' && b.startedAt !== null && b.remainingMbit <= EPS_MBIT) {
    b.remainingMbit = 0;
    b.status = 'delivered';
    b.deliveredAt = t;
    s.ledger.revenue.backup += C.backup.payment;
    s.money += C.backup.payment;
    log(s, 'backup-delivered', 'backup', `Le NAS a livré les ${C.backup.sizeGb} Go de la photographe à ${formatHour(t)}.`, C.backup.payment);
  }
  if (r.status === 'active' && r.remainingUnitMin <= EPS_UNIT_MIN) {
    r.remainingUnitMin = 0;
    r.status = 'delivered';
    r.deliveredAt = t;
    r.paused = false;
    s.ledger.revenue.render += C.render.payment;
    s.money += C.render.payment;
    log(s, 'render-delivered', 'render', `Le rendu du studio d'animation est terminé à ${formatHour(t)}.`, C.render.payment);
  }

  // 2. Fin du tournoi.
  if (t >= C.gaming.tournamentEnd && g.tournament.status === 'running') {
    if (g.tournament.shortfallMinutes <= EPS_FRACTION) {
      g.tournament.status = 'won';
      s.ledger.revenue.tournamentBonus += C.gaming.tournamentBonus;
      s.money += C.gaming.tournamentBonus;
      log(s, 'tournament-won', 'gaming', 'Tournoi servi à 100 % de 20 h à 22 h : la prime est acquise.', C.gaming.tournamentBonus);
    } else {
      g.tournament.status = 'lost';
      const pct = Math.round(g.tournament.worstFraction * 1000) / 10;
      log(
        s,
        'tournament-lost',
        'gaming',
        `Prime du tournoi perdue : ${formatDuration(g.tournament.shortfallMinutes)} servies à moins de 100 % (au pire ${pct.toLocaleString('fr-FR')} %).`,
      );
    }
  }

  // 3. Échéances et offres expirées.
  if (b.status === 'active' && t >= C.backup.deadline) {
    b.status = 'failed';
    const done = (1 - b.remainingMbit / BACKUP_TOTAL_MBIT) * C.backup.sizeGb;
    log(s, 'backup-failed', 'backup', `Sauvegarde non livrée à l'échéance de ${formatHour(t)} : ${Math.floor(done)} Go sur ${C.backup.sizeGb} transférés.`);
  }
  if (b.status === 'offered' && t >= C.backup.slots[C.backup.slots.length - 1]) {
    b.status = 'expired';
    log(s, 'offer-expired', 'backup', "L'offre de la photographe a expiré : plus aucun créneau possible.");
  }
  if (r.status === 'active' && t >= C.render.deadline) {
    r.status = 'failed';
    log(s, 'render-failed', 'render', `Rendu non terminé à l'échéance de ${formatHour(t)}.`);
  }
  if (r.status === 'offered' && t >= C.render.deadline) {
    r.status = 'expired';
    log(s, 'offer-expired', 'render', "L'offre du studio d'animation a expiré.");
  }

  // 4. Activation des nouvelles charges.
  if (b.status === 'active' && !s.flags.dataReadyLogged && t >= C.backup.dataAvailableAt) {
    s.flags.dataReadyLogged = true;
    log(s, 'data-ready', 'backup', 'Les photos de la photographe sont disponibles au transfert.');
  }
  if (b.status === 'active' && b.startedAt === null && b.slotStart !== null && t >= b.slotStart && t >= C.backup.dataAvailableAt) {
    b.startedAt = t;
    log(s, 'backup-start', 'backup', `Début du transfert de la sauvegarde à ${formatHour(t)} (${formatMbps(C.backup.rateMbps)} demandés).`);
  }
  if (g.status === 'active' && g.tournament.status === 'pending' && t >= C.gaming.tournamentStart && t < C.gaming.tournamentEnd) {
    g.tournament.status = 'running';
    log(s, 'tournament-start', 'gaming', 'Le tournoi commence : 8 unités de calcul et débit plein exigés jusqu\'à 22 h.');
  }

  // 5. Fin du scénario.
  if (!s.finished && t >= SCENARIO.durationMin) {
    s.finished = true;
    if (g.status === 'active') g.status = 'ended';
    if (s.flags.saturated) {
      const dur = t - (s.flags.saturationStartedAt ?? t);
      s.flags.saturated = false;
      s.flags.saturationStartedAt = null;
      log(s, 'saturation-end', null, `Fin de saturation à ${formatHour(t)}, après ${formatDuration(dur)}.`);
    }
    log(s, 'scenario-end', null, `Lundi 07:00 : fin du week-end. Bénéfice du scénario ${formatEur(profit(s))}.`);
  }
}

/** Avance la simulation jusqu'à target (minutes de jeu), bornée à la fin du scénario. */
export function advanceTo(prev: GameState, target: number): GameState {
  const s = cloneState(prev);
  if (!s.started || s.finished) return s;
  const end = Math.min(target, SCENARIO.durationMin);
  processInstant(s);
  let guard = 0;
  while (s.time < end && !s.finished) {
    if (++guard > 100000) throw new Error('advanceTo : boucle infinie');
    const rates = computeRates(s);
    onIntervalStart(s, rates);
    const nb = nextBoundary(s, rates);
    const next = Math.min(nb.t, end);
    integrate(s, rates, next - s.time);
    s.time = next;
    if (next === nb.t && nb.completes === 'backup') s.contracts.backup.remainingMbit = 0;
    if (next === nb.t && nb.completes === 'render') s.contracts.render.remainingUnitMin = 0;
    processInstant(s);
  }
  return s;
}

// ---------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------

export function totalRevenue(s: GameState): number {
  const r = s.ledger.revenue;
  return r.gaming + r.tournamentBonus + r.backup + r.render;
}

export function totalExpenses(s: GameState): number {
  return s.ledger.purchases + s.ledger.upgrades + s.ledger.energy;
}

/** Bénéfice du scénario = recettes − achats − mise à niveau − énergie. */
export function profit(s: GameState): number {
  return totalRevenue(s) - totalExpenses(s);
}

export interface Objective {
  id: 'tournament' | 'backup' | 'profit';
  label: string;
  met: boolean;
  detail: string;
}

export function objectives(s: GameState): Objective[] {
  const g = s.contracts.gaming;
  const b = s.contracts.backup;
  const p = Math.round(profit(s) * 100) / 100;
  const tournamentDetail =
    g.tournament.status === 'won'
      ? 'Débit et calcul servis à 100 % de samedi 20 h à 22 h. Prime de 80 € acquise.'
      : g.tournament.status === 'lost'
        ? `${formatDuration(g.tournament.shortfallMinutes)} du tournoi servies à moins de 100 % (pire moment : ${(Math.round(g.tournament.worstFraction * 1000) / 10).toLocaleString('fr-FR')} %). Prime perdue.`
        : g.status === 'offered'
          ? 'Contrat gaming non signé.'
          : 'Le tournoi n’a pas encore eu lieu.';
  const backupDetail =
    b.status === 'delivered'
      ? `Livrée ${b.deliveredAt !== null ? 'à ' + formatHour(b.deliveredAt) : ''} avant l'échéance de dimanche 07 h. Paiement de 110 € reçu.`
      : b.status === 'failed'
        ? `Non livrée à dimanche 07 h : ${Math.floor((1 - b.remainingMbit / BACKUP_TOTAL_MBIT) * CONTRACTS.backup.sizeGb)} Go sur ${CONTRACTS.backup.sizeGb} transférés.`
        : b.status === 'expired'
          ? 'Offre expirée sans signature.'
          : b.status === 'offered'
            ? 'Contrat non signé.'
            : 'Transfert en cours ou à venir.';
  return [
    { id: 'tournament', label: 'Débit gaming assuré pendant tout le tournoi', met: g.tournament.status === 'won', detail: tournamentDetail },
    { id: 'backup', label: 'Sauvegarde livrée au plus tard dimanche 07 h', met: b.status === 'delivered', detail: backupDetail },
    {
      id: 'profit',
      label: 'Bénéfice du scénario positif',
      met: p > 0,
      detail: `Recettes ${formatEur(totalRevenue(s))} − dépenses ${formatEur(totalExpenses(s))} = ${formatEur(profit(s))}.`,
    },
  ];
}
