import { productReport, type productExpenses, type Product, type SalesWeek } from './engine';

/** Les montants réellement enregistrés tiennent compte des soldes et des pénuries. */
export function salesSummary(product: Product, expenses: ReturnType<typeof productExpenses>) {
  const report = productReport(product, expenses);
  let peak: SalesWeek | undefined;
  for (const row of product.history) {
    if (row.units > (peak?.units ?? 0)) peak = row;
  }
  return {
    ...report,
    product,
    peak: peak && { week: peak.week - product.releaseWeek! + 1, units: peak.units },
    averagePrice: report.units ? Math.round(report.revenue / report.units) : null,
    averageMargin: report.units ? Math.round(report.profit / report.units) : null,
  };
}

/** Choix initial, en privilégiant la filiation explicite du produit. */
export function comparisonPartner(product: Product, catalogue: Product[]) {
  const others = catalogue.filter(p => p.id !== product.id && p.releaseWeek !== null);
  return others.find(p => p.id === product.prev)
    ?? others.find(p => p.prev === product.id)
    ?? others.find(p => p.line.toLowerCase() === product.line.toLowerCase())
    ?? others.find(p => p.arch === product.arch)
    ?? others[0];
}

export type SalesMetric = 'units' | 'revenue';

export interface SalesPoint {
  week: number;
  a?: SalesWeek;
  b?: SalesWeek;
}

/** S1 désigne la semaine de sortie de chaque produit, même s’ils sont sortis à
 * des années d’intervalle. Une valeur absente ne vaut pas une vente à zéro. */
export function salesTimeline(a: Product, b?: Product) {
  const points = new Map<number, SalesPoint>();
  function add(p: Product, key: 'a' | 'b') {
    if (p.releaseWeek === null) return;
    for (const row of p.history) {
      const week = row.week - p.releaseWeek + 1;
      const point = points.get(week) ?? { week };
      point[key] = row;
      points.set(week, point);
    }
  }
  add(a, 'a');
  if (b) add(b, 'b');
  const rows = [...points.values()].sort((x, y) => x.week - y.week);
  // Seul le début continu des deux historiques permet de comparer les lancements.
  let common = 0;
  const left = { units: 0, revenue: 0 };
  const right = { units: 0, revenue: 0 };
  for (const row of rows) {
    if (!row.a || !row.b || row.week !== common + 1) break;
    common++;
    left.units += row.a.units;
    left.revenue += row.a.revenue;
    right.units += row.b.units;
    right.revenue += row.b.revenue;
  }
  return { rows, common, left, right };
}
