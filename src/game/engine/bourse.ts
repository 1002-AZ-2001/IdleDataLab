/** Bourse (lot 40) : entrée, levées de fonds, rachats et objectif annuel. */
import { WEEKS_PER_YEAR } from '../../content/hardware';
import { BOURSE } from '../../content/finance';
import { type GameState, type Result, fail, done, clone, newId, log, post, inbox } from './state';
import { num, shortEur, calYear } from './format';
import { locIndex, needLocation } from './lookup';

/** Chiffre d'affaires des 48 dernières semaines : toutes les recettes du grand livre. */
export function revenue12(s: GameState): number {
  return s.ledger.filter((e) => e.kind === 'vente' && e.week >= s.week - WEEKS_PER_YEAR && e.week < s.week).reduce((a, e) => a + e.amount, 0);
}

/** Capitalisation au cours donné (centièmes de point). */
export function capitalisation(s: GameState, price: number): number {
  return Math.round((BOURSE.multiple * revenue12(s) * price) / BOURSE.startPrice);
}

export function ipoLock(s: GameState): string | null {
  if (s.bourse) return s.bourse.listed ? 'Déjà en bourse.' : 'Tu as déjà quitté la bourse.';
  if (calYear(s) < BOURSE.year) return `Disponible en ${BOURSE.year}.`;
  if (locIndex(s.location) < locIndex('usine')) return needLocation('usine');
  const r = revenue12(s);
  if (r < BOURSE.minRevenue) return `Il faut ${shortEur(BOURSE.minRevenue)} de chiffre d’affaires sur 12 mois (${shortEur(r)} aujourd’hui).`;
  return null;
}

export function goPublic(s: GameState): Result {
  const lock = ipoLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const raised = Math.round((capitalisation(n, BOURSE.startPrice) * BOURSE.ipoShare) / 100);
  post(n, 'bourse:entree', raised, 'investissement', 'Entrée en bourse');
  n.bourse = { listed: true, stake: 100 - BOURSE.ipoShare, price: BOURSE.startPrice, target: Math.round(revenue12(n) * (1 + BOURSE.growth)), blocked: false, lastRaise: calYear(n), history: [] };
  log(n, `Entrée en bourse : ${BOURSE.ipoShare} % du capital vendus pour ${shortEur(raised)}.`);
  return done(n, `Entrée en bourse : ${shortEur(raised)} levés. Objectif des actionnaires : ${shortEur(n.bourse.target)} de chiffre d’affaires sur l’année.`);
}

export function raiseLock(s: GameState): string | null {
  const b = s.bourse;
  if (!b?.listed) return 'Il faut être en bourse.';
  if (b.blocked) return 'Les actionnaires attendent un objectif atteint.';
  if (b.stake - BOURSE.raiseShare < BOURSE.minStake) return `Tu dois garder au moins ${BOURSE.minStake} % du capital.`;
  if (b.lastRaise !== null && calYear(s) - b.lastRaise < BOURSE.raiseEvery) return `Prochaine levée en ${b.lastRaise + BOURSE.raiseEvery}.`;
  return null;
}

export function raiseCapital(s: GameState): Result {
  const lock = raiseLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const b = n.bourse!;
  const raised = Math.round((capitalisation(n, b.price) * BOURSE.raiseShare) / 100);
  post(n, `bourse:levee:${calYear(n)}`, raised, 'investissement', 'Levée de fonds');
  n.bourse = { ...b, stake: b.stake - BOURSE.raiseShare, lastRaise: calYear(n) };
  log(n, `Levée de fonds : ${BOURSE.raiseShare} % du capital pour ${shortEur(raised)}.`);
  return done(n, `Levée de fonds : ${shortEur(raised)}.`);
}

/** Prix d'un rachat de `pct` % du capital : cours du moment + prime. */
export function buyBackCost(s: GameState, pct: number): number {
  return s.bourse ? Math.round(((capitalisation(s, s.bourse.price) * pct) / 100) * (1 + BOURSE.buybackPremium)) : 0;
}

export function buyBack(s: GameState, pct: number): Result {
  const b = s.bourse;
  if (!b?.listed) return fail('Il faut être en bourse.');
  if (!Number.isInteger(pct) || pct <= 0 || b.stake + pct > 100) return fail('Part à racheter invalide.');
  const cost = buyBackCost(s, pct);
  if (s.cash < cost) return fail(`Il manque ${shortEur(cost - s.cash)}.`);
  const n = clone(s);
  // Identifiant unique : deux rachats dans la même semaine (avec une levée entre eux) restent deux écritures.
  post(n, newId(n, `bourse:rachat:${n.week}:`), -cost, 'investissement', 'Rachat d’actions');
  const stake = b.stake + pct;
  n.bourse = { ...b, stake, listed: stake < 100 };
  log(n, stake < 100 ? `Rachat de ${pct} % du capital pour ${shortEur(cost)}.` : `Rachat complet pour ${shortEur(cost)} : l’entreprise quitte la bourse.`);
  return done(n, stake < 100 ? `Rachat de ${pct} % du capital.` : 'L’entreprise quitte la bourse : plus d’objectifs à tenir.');
}

/** Bilan annuel face aux actionnaires (pression douce : jamais de fin de partie). */
export function reviewBourse(n: GameState): void {
  const b = n.bourse;
  if (!b?.listed) return;
  const revenue = revenue12(n);
  const met = revenue >= b.target;
  const base = b.target / (1 + BOURSE.growth);
  const growth = base > 0 ? revenue / base - 1 : 0;
  const factor = met ? Math.min(BOURSE.maxRise, Math.max(1, 1 + BOURSE.gain * (growth - BOURSE.growth))) : BOURSE.missPrice;
  const price = Math.max(1, Math.round(b.price * factor));
  const year = calYear(n) - 1;
  let lost = 0;
  if (!met) {
    lost = Math.round(n.fans * BOURSE.missFans);
    n.fans -= lost;
  }
  n.bourse = { ...b, price, blocked: !met, target: Math.round(revenue * (1 + BOURSE.growth)), history: [...b.history, { year, revenue, target: b.target, met, price }] };
  inbox(n, 'event', 'bourse', met ? `Bourse : objectif ${year} atteint` : `Bourse : objectif ${year} raté`, [
    `Chiffre d’affaires : ${shortEur(revenue)} pour un objectif de ${shortEur(b.target)}.`,
    met ? `Le cours monte à ${(price / 100).toLocaleString('fr-FR')} points.` : `Le cours baisse à ${(price / 100).toLocaleString('fr-FR')} points, −${num(lost)} fans, levées bloquées jusqu’au prochain objectif atteint.`,
  ]);
}
