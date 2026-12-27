/**
 * Encre vendue après les imprimantes (lot 68), calculée depuis les ventes déjà enregistrées : aucun compteur à sauvegarder.
 * `cost` : coût de fabrication d'une imprimante au réglage Normal, en centimes. Types seulement depuis `engine` : pas d'import circulaire.
 */
import { WEEKS_PER_YEAR } from '../content/hardware';
import { INK, INKS, type InkDef, type InkId } from '../content/ink';
import type { Product } from './engine';

export const inkDef = (id: InkId): InkDef => INKS.find((x) => x.id === id)!;

/** Part des clients encore là `age` semaines après l'achat : calculée une fois par prix d'encre. */
const LOYAL = Object.fromEntries(
  INKS.map((d) => [d.id, Array.from({ length: INK.weeks + 1 }, (_, age) => (age ? (1 - d.leave) ** (age / WEEKS_PER_YEAR) : 0))]),
) as Record<InkId, number[]>;

/** Encre achetée par un client en une semaine (centimes, non arrondi). */
const weekly = (cost: number, ink: InkId): number => (cost * INK.margin * inkDef(ink).price) / WEEKS_PER_YEAR;

/** Encre rapportée par une imprimante pendant ses 4 ans. */
export function inkPerUnit(cost: number, ink: InkId): number {
  return Math.round(weekly(cost, ink) * LOYAL[ink].reduce((a, b) => a + b, 0));
}

/** Clients qui achètent de l'encre à la semaine `week` ; une imprimante compte dès la semaine après sa vente. */
export function inkClients(p: Product, week: number): number {
  if (p.arch !== INK.arch) return 0;
  let clients = 0;
  for (let i = p.history.length - 1; i >= 0; i--) {
    const age = week - p.history[i].week;
    if (age > INK.weeks) break;
    if (age > 0) clients += p.history[i].units * LOYAL[p.ink][age];
  }
  return clients;
}

/** Recette d'encre d'une imprimante pour une semaine. */
export function inkWeek(p: Product, cost: number, week: number): number {
  return Math.round(inkClients(p, week) * weekly(cost, p.ink));
}

/** Recette d'encre d'une imprimante depuis sa sortie, semaines passées seulement : la somme exacte des semaines. */
export function inkTotal(p: Product, cost: number, now: number): number {
  if (p.arch !== INK.arch || !p.history.length) return 0;
  let total = 0;
  const end = Math.min(now - 1, p.history.at(-1)!.week + INK.weeks);
  for (let w = p.history[0].week + 1; w <= end; w++) total += inkWeek(p, cost, w);
  return total;
}
