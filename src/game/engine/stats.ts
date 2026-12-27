/** Statistiques : bilans, recettes, parts de marché et prochaine action. */
import { START_CASH, WEEKS_PER_YEAR, type ArchId } from '../../content/hardware';
import { INK } from '../../content/ink';
import { inkTotal } from '../ink';
import type { Product, Contract, InboxItem, GameState } from './state';
import { devProducts, locationDef, weeklyCosts } from './lookup';
import { inkCostOf } from './parts';
import { isNews } from './news';
import { activeContracts, projectCount } from './contracts';
import { routesUpkeep, weeklyUpkeep } from './career';

/** Somme payée pour rappeler ce produit (0 s'il n'a pas été rappelé). */
export function recallSpent(s: GameState, p: Product): number {
  return productExpenses(s).get(p.id)?.recall ?? 0;
}

type Expenses = { dev: number; recall: number; /** Encre déjà vendue (lot 68) : une recette, comptée à part des ventes. */ ink: number };

/** Un passage sur le grand livre pour tout le catalogue, y compris les campagnes et l'encre. */
export function productExpenses(s: GameState): Map<string, Expenses> {
  const byProduct = new Map<string, Expenses>();
  for (const e of s.ledger) {
    if (e.kind !== 'dev' && e.kind !== 'charges') continue;
    const match = /^([^:]+):(dev|modules|pub:.+|rappel)$/.exec(e.id);
    if (!match) continue;
    const [, id, kind] = match;
    const costs = byProduct.get(id) ?? { dev: 0, recall: 0, ink: 0 };
    if (kind === 'rappel') costs.recall -= e.amount;
    else costs.dev -= e.amount;
    byProduct.set(id, costs);
  }
  for (const p of s.products) {
    const ink = p.arch === INK.arch ? inkTotal(p, inkCostOf(p), s.week) : 0;
    if (ink) byProduct.set(p.id, { ...(byProduct.get(p.id) ?? { dev: 0, recall: 0 }), ink });
  }
  return byProduct;
}

export function productReport(p: Product, expenses: Map<string, Expenses>) {
  const { dev, recall, ink } = expenses.get(p.id) ?? { dev: 0, recall: 0, ink: 0 };
  const totals = productTotals(p);
  return { ...totals, dev, recall, ink, net: totals.profit + ink - dev - recall };
}

export function incomeSources(s: GameState, weeks = WEEKS_PER_YEAR) {
  const result = { products: 0, patents: 0, contracts: 0, subsidiaries: 0, milestones: 0, platforms: 0, ink: 0 };
  for (const e of s.ledger) {
    if (e.kind !== 'vente' || e.week < s.week - weeks || e.week >= s.week) continue;
    if (e.id.startsWith('brevets:')) result.patents += e.amount;
    else if (e.id.startsWith('plateformes:')) result.platforms += e.amount;
    else if (e.id.startsWith('encre:')) result.ink += e.amount;
    else if (e.id.startsWith('filiales:')) result.subsidiaries += e.amount;
    else if (e.id.startsWith('ms:')) result.milestones += e.amount;
    else if (e.id.endsWith(':paie')) result.contracts += e.amount;
    else result.products += e.amount;
  }
  return result;
}

export function devCostOf(s: GameState, p: Product): number {
  return productExpenses(s).get(p.id)?.dev ?? 0;
}

export function productTotals(p: Product): { units: number; revenue: number; cost: number; profit: number; share: number } {
  let units = 0, revenue = 0, cost = 0, rivals = 0;
  for (const h of p.history) {
    units += h.units;
    revenue += h.revenue;
    cost += h.cost;
    rivals += h.rivals;
  }
  return { units, revenue, cost, profit: revenue - cost, share: units + rivals ? units / (units + rivals) : 0 };
}

/** Part de marché de la dernière semaine écoulée, tous produits confondus. */
export function marketShare(s: GameState): number {
  let ours = 0;
  // Les concurrents sont propres à chaque architecture : comptés une fois, même avec plusieurs produits en vente.
  const rivals = new Map<ArchId, number>();
  for (const p of s.products) {
    const h = p.history.find((x) => x.week === s.week - 1);
    if (!h) continue;
    ours += h.units;
    rivals.set(p.arch, h.rivals);
  }
  const all = ours + [...rivals.values()].reduce((a, v) => a + v, 0);
  return all ? ours / all : 0;
}

/** Entrées, sorties et trésorerie de chaque semaine écoulée, d'après le grand livre. */
export function weekLedger(s: GameState, limit = s.week): { week: number; income: number; spend: number; cash: number }[] {
  const start = Math.max(1, s.week - limit);
  const out = Array.from({ length: s.week - start }, (_, i) => ({ week: start + i, income: 0, spend: 0, cash: 0 }));
  let cash = START_CASH;
  for (const e of s.ledger) {
    if (e.week < start) cash += e.amount;
    else if (e.week < s.week) {
      const row = out[e.week - start];
      if (e.amount > 0) row.income += e.amount;
      else row.spend -= e.amount;
    }
  }
  for (const row of out) {
    cash += row.income - row.spend;
    row.cash = cash;
  }
  return out;
}

/** Résultat net de la dernière semaine écoulée. */
export function lastWeekNet(s: GameState): number {
  return s.ledger.filter((e) => e.week === s.week - 1).reduce((a, e) => a + e.amount, 0);
}

/** Ce que propose le bouton principal. */
export type NextAction =
  | { kind: 'inbox'; item: InboxItem }
  | { kind: 'hardware' | 'style' | 'release'; product: Product }
  | { kind: 'dev'; product: Product }
  | { kind: 'contract'; contract: Contract }
  | { kind: 'new' };

export function nextAction(s: GameState): NextAction {
  const ps = devProducts(s);
  const rel = ps.find((p) => p.status === 'review');
  if (rel) return { kind: 'release', product: rel };
  const item = s.inbox.find((i) => i.kind !== 'review' && !isNews(i));
  if (item) return { kind: 'inbox', item };
  const hw = ps.find((p) => p.status === 'needHardware');
  if (hw) return { kind: 'hardware', product: hw };
  const st = ps.find((p) => p.status === 'needStyle');
  if (st) return { kind: 'style', product: st };
  if (projectCount(s) >= locationDef(s.location).parallel) return ps[0] ? { kind: 'dev', product: ps[0] } : { kind: 'contract', contract: activeContracts(s)[0] };
  return { kind: 'new' };
}

/** Charges fixes d'une semaine : loyer, salaires, entretien et logistique. */
export function fixedCosts(s: GameState): number {
  const c = weeklyCosts(s);
  return c.rent + c.salaries + weeklyUpkeep(s) + routesUpkeep(s);
}
