/** Sortie d'un produit, soldes et retrait du catalogue. */
import { FANS_PER_SCORE2, type WarrantyYears, PRICES, DISCOUNTS, type PriceId } from '../../content/hardware';
import { FLAW } from '../../content/events';
import { INK, INKS, type InkId } from '../../content/ink';
import { HYPE } from '../../content/business';
import { type Product, type GameState, type Result, fail, done, clone, log, inbox, getP } from './state';
import { eur, num, seeded } from './format';
import { bonus } from './bonus';
import { unitPriceOf } from './parts';
import { flawChance, warrantyDef, warrantyOptions, defaultWarranty, manufacturingCost } from './flaws';
import { unlockArchs } from './move';
import { lineReputation, lineEffect } from './rivals';
import { checkMilestones } from './career';
import { productExpenses, productReport } from './stats';

export function releaseProduct(s: GameState, pid: string, price: PriceId, warranty: WarrantyYears = defaultWarranty(s), ink: InkId = 'normal'): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'review') return fail('Ce produit n’est pas prêt.');
  if (!PRICES.some((x) => x.id === price)) return fail('Prix inconnu.');
  if (!warrantyOptions(s).includes(warranty)) return fail('Garantie indisponible.');
  if (!INKS.some((x) => x.id === ink)) return fail('Prix de l’encre inconnu.');
  if (ink !== 'normal' && p0.arch !== INK.arch) return fail('Ce produit n’utilise pas d’encre.');
  const n = clone(s);
  const p = getP(n, pid);
  p.status = 'market';
  p.price = price;
  p.warranty = warranty;
  p.ink = ink;
  p.unitCost = Math.round(manufacturingCost(n, p) * (1 + warrantyDef(warranty).cost));
  p.unitPrice = unitPriceOf(p, price);
  p.releaseWeek = n.week;
  if (seeded(`flaw:${p.id}`) < flawChance(p.score ?? 1)) {
    p.flaw = 'hidden';
    p.flawWeek = n.week + FLAW.found[0] + Math.floor(seeded(`flaw:${p.id}:w`) * (FLAW.found[1] - FLAW.found[0] + 1));
  }
  const gain = Math.round((p.score ?? 1) ** 2 * FANS_PER_SCORE2 * (1 + bonus(n, 'fans')));
  p.fansGained += gain;
  n.fans += gain;
  const k = `${p.arch}:${p.audience}`;
  if (!n.known.includes(k)) n.known.push(k);
  n.inbox = n.inbox.filter((i) => !(i.kind === 'review' && i.ref === pid));
  log(n, `${n.companyName} sort « ${p.name} » à ${eur(p.unitPrice)} : +${num(gain)} fans.`);
  let msg = `« ${p.name} » est en vente.`;
  const rep = lineReputation(n, p.line, p.id);
  p.lineBonus = lineEffect(rep).sales;
  if (rep !== null) {
    const pct = Math.round((p.lineBonus - 1) * 100);
    msg += ` Gamme ${p.line} : réputation ${rep.toLocaleString('fr-FR')}, ventes ${pct >= 0 ? '+' : '−'}${Math.abs(pct)} %.`;
  }
  if ((p.score ?? 0) < HYPE.letdownScore && p.hype >= HYPE.letdownHype) {
    const lost = Math.min(n.fans, p.hype * HYPE.letdownFans);
    n.fans -= lost;
    log(n, `Déception : « ${p.name} » était très attendu, ${num(lost)} fans s’en vont.`);
    msg += ` Déception : le public l’attendait mieux, −${num(lost)} fans.`;
  }
  for (const a of n.products.filter((x) => x.status === 'market' && x.id !== p.id && cannibalizedBy(n, x)?.id === p.id)) {
    inbox(n, 'line', a.id, `${a.name} vend moins`, [`Depuis la sortie de « ${p.name} ».`, 'Tu peux le solder ou le retirer.']);
  }
  unlockArchs(n);
  checkMilestones(n);
  return done(n, msg);
}

/** Prix de vente effectif, solde compris (centimes). */
export function salePrice(p: Pick<Product, 'unitPrice' | 'discount'>): number {
  return Math.round((p.unitPrice * (100 - p.discount)) / 100);
}

/** Successeur de la même gamme, en vente et au moins aussi bien noté, qui fait baisser les ventes de `p` (lot 11). */
export function cannibalizedBy(s: GameState, p: Product): Product | null {
  if (p.releaseWeek === null) return null;
  const line = p.line.toLowerCase();
  return (
    s.products.find(
      (b) => b.id !== p.id && b.status === 'market' && b.line.toLowerCase() === line && b.releaseWeek !== null && b.releaseWeek > p.releaseWeek! && b.releaseWeek <= s.week && (b.score ?? 0) >= (p.score ?? 0),
    ) ?? null
  );
}

/** Solde un produit en vente : 0 → 20 %, puis 20 → 40 %. */
export function discountProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'market') return fail('Ce produit n’est pas en vente.');
  const next = DISCOUNTS.find((d) => d.pct > p0.discount);
  if (!next) return fail('Ce produit est déjà soldé au maximum.');
  const n = clone(s);
  const p = getP(n, pid);
  p.discount = next.pct;
  log(n, `« ${p.name} » soldé à −${next.pct} %.`);
  return done(n);
}

/** Retire un produit du catalogue avant la fin de sa courbe de ventes. */
export function retireProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'market') return fail('Ce produit n’est pas en vente.');
  const n = clone(s);
  const p = getP(n, pid);
  log(n, `« ${p.name} » retiré du catalogue.`);
  retire(n, p);
  return done(n);
}

/** Fin de vie d'un produit (fin de la courbe de ventes ou retrait manuel) : statut, journal et rapport. */
export function retire(n: GameState, q: Product): void {
  q.status = 'retired';
  const t = productReport(q, productExpenses(n));
  log(n, `« ${q.name} » quitte le catalogue : ${num(t.units)} vendus.`);
  inbox(n, 'report', q.id, `${q.name} : terminé !`, [`${num(t.units)} unités vendues${q.fanUnits ? `, dont ${num(q.fanUnits)} achetées par tes fans` : ''}`, `Bénéfice : ${eur(t.net)}`, `+${num(q.fansGained)} fans`, ...(q.arch === INK.arch && t.units ? [`Son encre se vend encore pendant ${INK.years} ans.`] : [])]);
}
