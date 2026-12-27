/** Mise en forme des montants, des nombres et des dates ; hasard tiré d'une graine fixe. */
import { MONTHS_PER_YEAR, START_YEAR, WEEKS_PER_MONTH, WEEKS_PER_YEAR, partsOf, CORE_SLOT_DEFS } from '../../content/hardware';
import type { GameState } from './state';

const nfInt = new Intl.NumberFormat('fr-FR');
const nfDec = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function eur(cents: number): string {
  const v = cents / 100;
  return `${Number.isInteger(v) ? nfInt.format(v) : nfDec.format(v)} €`;
}

/** Montant de l'en-tête : jamais de centimes, forme courte à partir de 10 M€ (lot 34). */
export function hudEur(cents: number): string {
  if (Math.abs(cents) >= 1_000_000_000) return shortEur(cents);
  return eur(Math.sign(cents) * Math.round(Math.abs(cents) / 100) * 100);
}

export function num(n: number): string {
  return nfInt.format(n);
}

const nfShort = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** Nombre court (lot 28) : tel quel sous le million, puis « 1,85 M » et « 2,5 Md ». */
export function shortNum(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a < 1_000_000) return sign + nfInt.format(Math.round(a));
  if (a < 1_000_000_000) return `${sign}${nfShort.format(a / 1_000_000)}\u00a0M`;
  return `${sign}${nfShort.format(a / 1_000_000_000)}\u00a0Md`;
}

/** Montant court en euros, sans centimes (lot 28) : « 999 999 € », « 1,85 M€ ». */
export function shortEur(cents: number): string {
  const s = shortNum(Math.round(cents / 100));
  return /M|Md$/.test(s) ? `${s}€` : `${s}\u00a0€`;
}

/** Semaine absolue (1, 2, …) → année, mois et semaine du mois. */
export function dateOf(week: number): { year: number; month: number; week: number } {
  const w = week - 1;
  return { year: Math.floor(w / WEEKS_PER_YEAR) + 1, month: (Math.floor(w / WEEKS_PER_MONTH) % MONTHS_PER_YEAR) + 1, week: (w % WEEKS_PER_MONTH) + 1 };
}

export function dateLabel(week: number, startYear = START_YEAR): string {
  const d = dateOf(week);
  return `${startYear + d.year - 1} · M${d.month} · S${d.week}`;
}

/** Année du calendrier (1970, 1971…) de la partie. */
export function calYear(s: GameState): number {
  return s.startYear + dateOf(s.week).year - 1;
}

/** Technique des meilleurs composants sortis cette année-là (processeur + mémoire + carte mère). */
export function eraTech(year: number): number {
  return CORE_SLOT_DEFS.reduce((a, sl) => a + Math.max(...partsOf(sl, year).filter((c) => c.year <= year).map((c) => c.tech)), 0);
}

/** Nombre pseudo-aléatoire stable dans [0, 1) pour une graine texte. */
export function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Année du calendrier d'une semaine de la partie. */
export function yearOfWeek(s: GameState, week: number): number {
  return s.startYear + dateOf(week).year - 1;
}
