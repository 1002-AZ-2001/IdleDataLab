/** Textes et calculs partagés par les onglets du bureau. */
import { calYear, subsidiaryIncome, type GameState } from '../../../game/engine';

export const score1 = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Revenu moyen d'une filiale sur les 12 dernières semaines (estimation du rachat ou suivi). */
export function weeklyAverage(s: GameState, company: string): number {
  let t = 0;
  for (let w = Math.max(1, s.week - 12); w < s.week; w++) t += subsidiaryIncome(s, company, w);
  return Math.round(t / 12);
}

/** Année de la semaine `week` dans la partie. */
export const yearAt = (s: GameState, week: number) => calYear({ ...s, week });

/** « 4 ouvertes, 1 à venir », sans jamais écrire de zéro. */
export function restLabel(done: number, word: string, locked: number): string {
  return [done ? `${done} ${word}${done > 1 ? 's' : ''}` : '', locked ? `${locked} à venir` : ''].filter(Boolean).join(', ');
}

/** « 15 autres : 12 acquises, 3 à venir ». */
export function othersLabel(done: number, locked: number): string {
  const total = done + locked;
  return `${total} autre${total > 1 ? 's' : ''} : ${restLabel(done, 'acquise', locked)}`;
}
