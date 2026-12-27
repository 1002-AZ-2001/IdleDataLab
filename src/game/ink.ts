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

/** Semaines d'encre achetées par une imprimante depuis `age` semaines : la même part, cumulée. Le total d'un produit se lit sans refaire la somme. */
const BOUGHT = Object.fromEntries(
  INKS.map(({ id }) => {
    let sum = 0;
    return [id, LOYAL[id].map((x) => (sum += x))];
  }),
) as Record<InkId, number[]>;

/** Encre achetée par un client en une semaine (centimes, non arrondi). */
const weekly = (cost: number, ink: InkId): number => (cost * INK.margin * inkDef(ink).price) / WEEKS_PER_YEAR;

/** Arrondi à l'euro, comme les prix de vente. */
const euros = (cents: number): number => Math.round(cents / 100) * 100;

/** Encre rapportée par une imprimante pendant ses 4 ans. */
export function inkPerUnit(cost: number, ink: InkId): number {
  return euros(weekly(cost, ink) * BOUGHT[ink][INK.weeks]);
}

/** Clients qui achètent de l'encre à la semaine `week` ; une imprimante compte dès la semaine après sa vente. */
export function inkClients(p: Product, week: number): number {
  if (p.arch !== INK.arch) return 0;
  let clients = 0;
  // Ventes rangées par semaine : on part de la dernière et on s'arrête à 4 ans.
  for (let i = p.history.length - 1; i >= 0; i--) {
    const age = week - p.history[i].week;
    if (age > INK.weeks) break;
    if (age > 0) clients += p.history[i].units * LOYAL[p.ink][age];
  }
  return clients;
}

/** Recette d'encre d'une imprimante depuis sa sortie, semaines passées seulement. */
export function inkTotal(p: Product, cost: number, now: number): number {
  if (p.arch !== INK.arch) return 0;
  let bought = 0;
  for (const h of p.history) bought += h.units * BOUGHT[p.ink][Math.max(0, Math.min(INK.weeks, now - 1 - h.week))];
  return euros(bought * weekly(cost, p.ink));
}

/** Recette d'encre d'une imprimante pour une semaine : l'écart entre deux totaux, pour que la somme des semaines tombe juste. */
export function inkWeek(p: Product, cost: number, week: number): number {
  return inkTotal(p, cost, week + 1) - inkTotal(p, cost, week);
}
