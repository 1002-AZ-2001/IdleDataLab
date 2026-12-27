/** Taille du public, saison, attente et demande. */
import { ARCHS, FAN, SEASON, MONTHS_PER_YEAR, PRICES, START_YEAR, type ArchDef, type ArchId, type AudienceId, DISCOUNTS, MARKET } from '../../content/hardware';
import { FLAW } from '../../content/events';
import { inkDef } from '../ink';
import { HYPE } from '../../content/business';
import type { Product, GameState } from './state';
import { dateOf, calYear } from './format';
import { archDef } from './lookup';

/** Facteur de saison de la semaine (lot 37) : fêtes en fin d'année, moyenne 1 sur l'année. */
export function seasonFactor(week: number): number {
  let sum = 0;
  for (let m = 1; m <= MONTHS_PER_YEAR; m++) sum += SEASON.months[m] ?? 1;
  return (SEASON.months[dateOf(week).month] ?? 1) / (sum / MONTHS_PER_YEAR);
}

/** Demande liée au prix et à la remise : le premium bien noté se vend mieux, une remise de 20 ou 40 % fait acheter plus. */
export function priceDemand(q: Product, price = q.price): number {
  const pr = PRICES.find((x) => x.id === price)!;
  const demand = pr.id === 'premium' && (q.score ?? 0) >= 8 ? 0.8 : pr.demand;
  return demand * (DISCOUNTS.find((d) => d.pct === q.discount)?.demand ?? 1) * (1 + inkDef(q.ink).sales);
}

/** Bonus de ventes des fans (lot 26) : ×3 à FAN.ref fans (600 000 depuis le lot 29), puis une pente douce sans plafond. */
export function fanBoost(fans: number): number {
  const f = Math.max(0, fans);
  return 1 + 2 * Math.min(1, f / FAN.ref) + FAN.boost * Math.log10(1 + f / FAN.ref);
}

/** Unités achetées par les fans pendant les 4 premières semaines d'un produit (lot 26). */
export function fanBuyers(s: GameState, q: Product, age: number): number {
  const w = FAN.weeks[age];
  if (!w || s.fans <= 0 || q.price === null) return 0;
  const scandal = q.flaw === 'scandal' ? FLAW.scandalSales : 1;
  return Math.round(s.fans * FAN.buy * ((q.score ?? 0) / 10) ** 2 * audienceSize(q.arch, q.audience) * priceDemand(q) * scandal * w);
}

/** Valeur de la courbe à l'apparition : 1 pour un marché déjà là en 1970, 0,7 sinon. */
export function marketStart(id: ArchId): number {
  return archDef(id).year <= START_YEAR ? 1 : MARKET.start;
}

/** Taille du marché d'une architecture une année donnée (0,7 à l'apparition, 1 au plein, puis déclin éventuel). */
export function marketCurve(id: ArchId, year: number): number {
  const a = archDef(id);
  const { rise, peak, fall, floor } = a.life;
  // Les marchés déjà là au début de la partie (1970) sont pleins ; les nouveaux démarrent à 70 %.
  const start = marketStart(id);
  if (year <= a.year) return start;
  if (year < a.year + rise) return start + ((1 - start) * (year - a.year)) / rise;
  if (peak === undefined || year <= peak) return 1;
  return Math.max(floor, 1 - fall * (year - peak));
}

/** Part de l'année : poids de l'architecture parmi celles déjà apparues (0 avant son apparition). */
export function marketShareAt(s: GameState, id: ArchId): number {
  const y = calYear(s);
  const w = (x: ArchDef) => (x.year <= y ? x.marketShare * marketCurve(x.id, y) : 0);
  const total = ARCHS.reduce((t, x) => t + w(x), 0);
  return total > 0 ? w(archDef(id)) / total : 0;
}

/** Tendance du marché sur 2 ans. */
export function marketTrend(s: GameState, id: ArchId): 'up' | 'down' | 'flat' {
  const y = calYear(s);
  const d = marketCurve(id, y + 2) - marketCurve(id, y);
  return d > 0.01 ? 'up' : d < -0.01 ? 'down' : 'flat';
}

/** Taille du public visé : selon l'affinité du produit avec ce public (0 = très petit, 3 = grand). */
export function audienceSize(id: ArchId, audience: AudienceId): number {
  return [0.4, 0.6, 0.8, 1][archDef(id).affinity[audience]];
}

export const HYPE_WEEKS = HYPE.weeks * HYPE.length;

/** Effet de la hype sur une semaine de ventes. L’âge commence à zéro. */
export function hypeBoost(p: Pick<Product, 'hype'>, age: number): number {
  const span = HYPE_WEEKS;
  if (age >= span) return 1;
  return 1 + (p.hype / 100) * HYPE.power * (1 - age / span);
}
