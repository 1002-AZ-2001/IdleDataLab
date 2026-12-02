/**
 * Commandes du joueur en Carrière. Pures : nouvel état si accepté, état d'origine intact sinon.
 */
import { CAREER, INCIDENTS, INFRA, MISSIONS, RESALE_SHARE, SPIKES, STAGES, UPGRADES, type InfraId, type MachineId } from '../content/career';
import { formatEur } from '../game/format';
import {
  bulkCost,
  careerLog,
  careerRates,
  checkAchievements,
  cloneCareer,
  createCareer,
  earn,
  infraCost,
  machineDef,
  maxAffordable,
  nextRandom,
  potentialInvestors,
  roomFor,
  spikeInterval,
  incidentInterval,
  upgradeUnlocked,
  type CareerState,
} from './engine';

export type CareerResult = { ok: true; state: CareerState; message?: string } | { ok: false; error: string; state: CareerState };

const fail = (state: CareerState, error: string): CareerResult => ({ ok: false, error, state });

/** Un clic : traite des requêtes à la main. */
export function careerClick(state: CareerState): CareerResult & { gain?: number } {
  const s = cloneCareer(state);
  const gain = careerRates(s).click;
  earn(s, gain);
  s.clicks++;
  s.clickEarned += gain;
  checkAchievements(s);
  return { ok: true, state: s, gain };
}

export type Quantity = number | 'max';

export interface BuyQuote {
  n: number;
  cost: number;
  /** Raison si n = 0. */
  reason: string | null;
}

/** Devis d'achat : quantité réellement achetable et prix, compte tenu de l'argent et de la place. */
export function quoteMachine(s: CareerState, id: MachineId, qty: Quantity): BuyQuote {
  const m = machineDef(id);
  if (s.stage < m.minStage) return { n: 0, cost: 0, reason: `Disponible au palier « ${STAGES[m.minStage].name} ».` };
  const room = roomFor(s, id);
  const owned = s.machines[id];
  if (room === 0) {
    return {
      n: 0,
      cost: bulkCost(m.baseCost, owned, 1),
      reason: m.placement === 'floor' ? 'Étagères pleines : passe au palier suivant ou revends des microserveurs.' : `Il faut ${m.units} U libres : ajoute une baie ou revends du matériel.`,
    };
  }
  if (qty === 'max') {
    const n = Math.min(room, maxAffordable(m.baseCost, owned, s.money));
    return n > 0 ? { n, cost: bulkCost(m.baseCost, owned, n), reason: null } : { n: 0, cost: bulkCost(m.baseCost, owned, 1), reason: 'Fonds insuffisants.' };
  }
  if (!Number.isInteger(qty) || qty < 1) return { n: 0, cost: 0, reason: 'Quantité invalide.' };
  const n = Math.min(qty, room);
  const cost = bulkCost(m.baseCost, owned, n);
  return { n, cost, reason: s.money + 1e-9 < cost ? 'Fonds insuffisants.' : n < qty ? `Place pour ${n} seulement.` : null };
}

export function buyMachine(state: CareerState, id: MachineId, qty: Quantity): CareerResult {
  const q = quoteMachine(state, id, qty);
  if (q.n === 0 || state.money + 1e-9 < q.cost) return fail(state, q.reason ?? 'Achat impossible.');
  const s = cloneCareer(state);
  s.money -= q.cost;
  s.machines[id] += q.n;
  careerLog(s, `${q.n} × ${machineDef(id).name} pour ${formatEur(q.cost)}.`);
  checkAchievements(s);
  return { ok: true, state: s };
}

export function buyUpgrade(state: CareerState, id: string): CareerResult {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return fail(state, 'Amélioration inconnue.');
  if (state.upgrades.includes(id)) return fail(state, 'Déjà acquise.');
  if (!upgradeUnlocked(state, u)) return fail(state, 'Pas encore débloquée.');
  if (state.money + 1e-9 < u.cost) return fail(state, `Fonds insuffisants : ${formatEur(u.cost)} requis.`);
  const s = cloneCareer(state);
  s.money -= u.cost;
  s.upgrades.push(id);
  careerLog(s, `Amélioration : ${u.name} (${u.description})`);
  checkAchievements(s);
  return { ok: true, state: s };
}

export function buyInfra(state: CareerState, id: InfraId): CareerResult {
  const d = INFRA[id];
  if (state.stage < d.minStage) return fail(state, `Disponible au palier « ${STAGES[d.minStage].name} ».`);
  if (id === 'rack' && 1 + state.infra.rack >= STAGES[state.stage].maxRacks) {
    return fail(state, `Plus de place pour une baie : passe au palier suivant.`);
  }
  const cost = infraCost(state, id);
  if (state.money + 1e-9 < cost) return fail(state, `Fonds insuffisants : ${formatEur(cost)} requis.`);
  const s = cloneCareer(state);
  s.money -= cost;
  s.infra[id]++;
  careerLog(s, `${d.name} : niveau ${s.infra[id]} pour ${formatEur(cost)}.`);
  return { ok: true, state: s };
}

export function advanceStage(state: CareerState): CareerResult {
  const next = STAGES[state.stage + 1];
  if (!next) return fail(state, 'Dernier palier atteint.');
  if (state.money + 1e-9 < next.cost) return fail(state, `Fonds insuffisants : ${formatEur(next.cost)} requis.`);
  const s = cloneCareer(state);
  s.money -= next.cost;
  s.stage = next.index;
  careerLog(s, `Nouveau palier : ${next.name}. ${next.description}`);
  checkAchievements(s);
  return { ok: true, state: s };
}

export type SpikeOutcome = { kind: 'rush'; seconds: number } | { kind: 'flash'; amount: number };

/** Saisit le pic de trafic actif. */
export function clickSpike(state: CareerState): CareerResult & { outcome?: SpikeOutcome } {
  if (!state.spikes.active) return fail(state, 'Aucun pic de trafic en cours.');
  const s = cloneCareer(state);
  s.spikes.active = null;
  s.spikes.clicked++;
  let outcome: SpikeOutcome;
  if (nextRandom(s) < 0.5) {
    const durMult = s.upgrades.includes('autoscale') ? 2 : 1;
    const seconds = SPIKES.rush.duration * durMult;
    s.spikes.rushUntil = Math.max(s.spikes.rushUntil, s.time) + seconds;
    outcome = { kind: 'rush', seconds };
    careerLog(s, `Pic de trafic saisi : rush ×${SPIKES.rush.factor} pendant ${seconds} s.`);
  } else {
    const prod = careerRates(s).production;
    const amount = Math.min(s.money * SPIKES.flash.bankShare, prod * SPIKES.flash.productionSeconds) + SPIKES.flash.floor;
    earn(s, amount);
    outcome = { kind: 'flash', amount };
    careerLog(s, `Pic de trafic saisi : contrat éclair de ${formatEur(amount)}.`);
  }
  s.spikes.nextAt = s.time + spikeInterval(s);
  checkAchievements(s);
  return { ok: true, state: s, outcome };
}

/** Levée de fonds : repart de zéro avec des investisseurs qui augmentent la production. */
export function prestige(state: CareerState): CareerResult {
  if (state.runEarned < CAREER.prestigeThreshold) {
    return fail(state, `Il faut avoir gagné ${formatEur(CAREER.prestigeThreshold)} depuis la dernière levée.`);
  }
  const gained = potentialInvestors(state) - state.investors;
  if (gained <= 0) return fail(state, 'Aucun nouvel investisseur pour l’instant.');
  const fresh = createCareer(state.spikes.rng);
  const s: CareerState = {
    ...fresh,
    time: state.time,
    allTimeEarned: state.allTimeEarned,
    clicks: state.clicks,
    clickEarned: state.clickEarned,
    achievements: [...state.achievements],
    investors: state.investors + gained,
    prestiges: state.prestiges + 1,
    missionBest: { ...state.missionBest },
    log: [...state.log],
    nextLogId: state.nextLogId,
    // L'historique des statistiques continue après la levée de fonds.
    stats: structuredClone(state.stats),
    spikes: { ...fresh.spikes, clicked: state.spikes.clicked, missed: state.spikes.missed, nextAt: state.time + fresh.spikes.nextAt },
  };
  careerLog(s, `Levée de fonds : ${gained} investisseur(s) rejoignent l'aventure (+${Math.round(gained * CAREER.investorBonus * 100)} % de production).`);
  checkAchievements(s);
  return { ok: true, state: s };
}

/** Enregistre le résultat d'une mission (meilleur résultat conservé, jamais compté deux fois). */
export function recordMission(state: CareerState, missionId: string, objectivesMet: number): CareerResult {
  const m = MISSIONS.find((x) => x.id === missionId);
  if (!m) return fail(state, 'Mission inconnue.');
  const best = state.missionBest[missionId] ?? 0;
  const met = Math.max(0, Math.min(3, Math.floor(objectivesMet)));
  if (met <= best) return { ok: true, state, message: `Meilleur résultat conservé : ${best} / 3.` };
  const s = cloneCareer(state);
  s.missionBest[missionId] = met;
  careerLog(s, `Mission « ${m.name} » : ${met} / 3 objectifs. Bonus permanent +${Math.round((met - best) * CAREER.missionObjectiveBonus * 100)} % de production.`);
  checkAchievements(s);
  return { ok: true, state: s, message: `Nouveau record : ${met} / 3.` };
}

/** Un clic de réparation sur la panne en cours. La panne disparaît au dernier clic. */
export function repairClick(state: CareerState): CareerResult & { repaired?: boolean } {
  const a = state.incidents.active;
  if (!a) return fail(state, 'Aucune panne en cours.');
  const s = cloneCareer(state);
  const inc = s.incidents.active!;
  inc.clicksLeft--;
  if (inc.clicksLeft > 0) return { ok: true, state: s, repaired: false };
  careerLog(s, `${INCIDENTS.kinds[inc.kind].name} : réparation faite à la main.`);
  s.incidents.active = null;
  s.incidents.repairedByHand++;
  s.incidents.nextAt = s.time + incidentInterval(s);
  checkAchievements(s);
  return { ok: true, state: s, repaired: true };
}

export interface SaleQuote {
  n: number;
  refund: number;
}

/** Revente : rend une part du prix des dernières unités achetées. */
export function quoteSale(s: CareerState, id: MachineId, qty: Quantity): SaleQuote {
  const owned = s.machines[id];
  const n = qty === 'max' ? owned : Math.min(owned, Math.max(0, Math.floor(qty)));
  const m = machineDef(id);
  return { n, refund: bulkCost(m.baseCost, owned - n, n) * RESALE_SHARE };
}

export function sellMachine(state: CareerState, id: MachineId, qty: Quantity): CareerResult {
  const q = quoteSale(state, id, qty);
  if (q.n === 0) return fail(state, 'Rien à revendre.');
  const s = cloneCareer(state);
  s.machines[id] -= q.n;
  s.money += q.refund;
  careerLog(s, `Revente : ${q.n} × ${machineDef(id).name} pour ${formatEur(q.refund)}.`);
  return { ok: true, state: s };
}
