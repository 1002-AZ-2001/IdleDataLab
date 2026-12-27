/** Quand sonner (lot 65) : compare la partie avant et après une action ou une semaine. Fonctions pures. */
import { WEEKS_PER_MONTH } from '../content/hardware';
import { cashAlert } from '../game/distress';
import { isNews, type GameState, type Product } from '../game/engine';
import type { CueId } from './synth';

const waits = (p: Product) => p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review';

/** Les éléments de `after` qui remplissent une condition que le même élément ne remplissait pas avant. */
function newly<T extends { id: string }>(before: T[], after: T[], test: (x: T) => boolean): boolean {
  return after.some((x) => test(x) && !before.some((y) => y.id === x.id && test(y)));
}

function soldLastMonth(s: GameState): boolean {
  const from = s.week - WEEKS_PER_MONTH;
  return s.products.some((p) => p.history.slice(-WEEKS_PER_MONTH).some((h) => h.week >= from && h.units > 0));
}

/** Le son du moment, ou `null`. `achieved` : un succès de carrière vient d'être débloqué. */
export function cueOf(before: GameState, after: GameState, achieved: boolean): CueId | null {
  if (after.cash < 0 ? before.cash >= 0 : cashAlert(after) && !cashAlert(before)) return 'alerte';
  if (achieved || after.milestones.length > before.milestones.length || newly(before.megaprojects, after.megaprojects, (m) => m.status === 'done')) return 'reussite';
  if (newly(before.products, after.products, (p) => p.status === 'market')) return 'sortie';
  if (newly(before.products, after.products, waits) || newly(before.inbox, after.inbox, (i) => !isNews(i))) return 'decision';
  if (after.researched.length > before.researched.length) return 'recherche';
  if (newly(before.contracts, after.contracts, (c) => c.status === 'done')) return 'vente';
  const newMonth = after.week > before.week && (after.week - 1) % WEEKS_PER_MONTH === 0;
  return newMonth && soldLastMonth(after) ? 'vente' : null;
}

/** À la vitesse ×4, un mois dure 4 secondes : les ventes sonnent moins souvent que ça. */
export const SALE_GAP_MS = 12_000;

/** Laisse passer un son à l'instant `now` (millisecondes), sauf une vente trop proche de la précédente. */
export function saleGate(): (id: CueId, now: number) => boolean {
  let last = -Infinity;
  return (id, now) => {
    if (id !== 'vente') return true;
    if (now - last < SALE_GAP_MS) return false;
    last = now;
    return true;
  };
}
