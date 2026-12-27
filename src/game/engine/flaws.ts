/** Défauts, garanties et rappels (lots 12 et 37). */
import { LEGAL_WARRANTY_YEAR, WARRANTIES, type WarrantyYears } from '../../content/hardware';
import { FLAW } from '../../content/events';
import { type Product, type GameState, type Result, fail, done, clone, log, post, inbox, getP } from './state';
import { eur, num, calYear, seeded } from './format';
import { archDef } from './lookup';
import { bonusFor, slotCostOf, fabOf } from './bonus';
import { unitCostOf } from './parts';
import { shortageFactor } from './events';
import { productTotals } from './stats';

/** Risque qu'un produit cache un défaut, selon sa note. */
export function flawChance(score: number): number {
  return FLAW.chance.find((c) => score < c.below)!.p;
}

export function warrantyDef(years: number) {
  return WARRANTIES.find((w) => w.years === years) ?? WARRANTIES[0];
}

/** Garanties proposées à la sortie : plus d'un an dès la garantie légale européenne. */
export function warrantyOptions(s: GameState): WarrantyYears[] {
  return WARRANTIES.map((w) => w.years).filter((y) => y > 1 || calYear(s) < LEGAL_WARRANTY_YEAR);
}

export function defaultWarranty(s: GameState): WarrantyYears {
  return warrantyOptions(s)[0];
}

/** Coût de fabrication par unité au lieu actuel, avant garantie et pénuries. */
export function manufacturingCostOf(s: GameState, p: Product): number {
  return manufacturingCost(s, p);
}

export function manufacturingCost(s: GameState, p: Product): number {
  return unitCostOf(p, fabOf(s) * (1 + bonusFor(s, 'catFab', archDef(p.arch).category)), slotCostOf(s));
}

/** Coût unitaire affiché à la sortie : coût de base du lieu, pénuries en cours comprises. */
export function releaseUnitCost(s: GameState, p: Product): number {
  return Math.round(manufacturingCost(s, p) * shortageFactor(s, p));
}

/** Coût d'un rappel : la moitié du coût de fabrication des unités déjà vendues. */
export function recallCost(p: Product): number {
  return Math.round(productTotals(p).units * p.unitCost * FLAW.recallShare);
}

/** Rappelle un produit au défaut découvert : coût payé tout de suite, fans gardés, ventes continuées. */
export function recallProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.flaw !== 'found') return fail('Aucun défaut à traiter sur ce produit.');
  const cost = recallCost(p0);
  if (s.cash < cost) return fail('Pas assez d’argent pour rappeler.');
  const n = clone(s);
  const p = getP(n, pid);
  if (cost) post(n, `${pid}:rappel`, -cost, 'charges', `Rappel · ${p.name}`);
  p.flaw = 'recalled';
  n.inbox = n.inbox.filter((i) => !(i.kind === 'recall' && i.ref === pid));
  log(n, `Rappel de « ${p.name} » : ${eur(cost)}.`);
  return done(n, `« ${p.name} » est rappelé.`);
}

/** Ignore le défaut : rien à payer, mais un scandale peut éclater quelques semaines plus tard. */
export function ignoreFlaw(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.flaw !== 'found') return fail('Aucun défaut à traiter sur ce produit.');
  const n = clone(s);
  const p = getP(n, pid);
  p.flaw = 'ignored';
  const [a, b] = FLAW.scandalDelay;
  p.flawWeek = seeded(`scandal:${pid}`) < FLAW.scandalChance ? n.week + a + Math.floor(seeded(`scandal:${pid}:w`) * (b - a + 1)) : null;
  n.inbox = n.inbox.filter((i) => !(i.kind === 'recall' && i.ref === pid));
  log(n, `Défaut de « ${p.name} » ignoré.`);
  return done(n, `Défaut de « ${p.name} » ignoré.`);
}

/** Étapes datées des défauts : découverte (si le produit est en vente) ou scandale. */
export function advanceFlaws(n: GameState): void {
  for (const p of n.products) {
    if (p.flawWeek === null || p.flawWeek > n.week) continue;
    p.flawWeek = null;
    if (p.flaw === 'hidden' && p.status === 'market') {
      p.flaw = 'found';
      inbox(n, 'recall', p.id, `Défaut sur « ${p.name} »`, [
        `Des clients signalent un défaut sur « ${p.name} ».`,
        `Rappeler coûte ${eur(recallCost(p))} et garde la confiance du public.`,
        'Ignorer ne coûte rien, mais un scandale peut éclater.',
      ]);
      log(n, `Défaut découvert sur « ${p.name} ».`);
    } else if (p.flaw === 'ignored') {
      p.flaw = 'scandal';
      const lost = Math.round(n.fans * FLAW.scandalFans * warrantyDef(p.warranty).scandal);
      n.fans -= lost;
      inbox(n, 'scandal', p.id, `Scandale : « ${p.name} »`, [
        `La presse révèle le défaut caché de « ${p.name} ».`,
        `−${num(lost)} fans.`,
        ...(p.status === 'market' ? [`Ses ventes baissent de ${Math.round((1 - FLAW.scandalSales) * 100)} %.`] : []),
      ]);
      log(n, `Scandale : « ${p.name} », −${num(lost)} fans.`);
    }
  }
}
