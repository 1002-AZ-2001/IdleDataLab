/** Calculs purs des exclusivités (lot 46). Types seulement depuis `engine` : pas d'import circulaire. */
import { STUDIOS, EXCLUSIVE, type StudioDef } from '../content/exclusives';
import { FAN, WEEKS_PER_YEAR, type ArchId } from '../content/hardware';
import { PLATFORMS, type PlatformId } from '../content/platforms';
import type { Exclusive, GameState } from './engine';
import { platformDef } from './platforms';

export function noOffers(): Record<PlatformId, null> {
  return { jeu: null, ordinateurs: null, mobile: null };
}

export function studioDef(id: string): StudioDef {
  return STUDIOS.find((x) => x.id === id)!;
}

/** Note au demi-point pour deux tirages entre 0 et 1. */
function noteOf(stars: number, a: number, b: number): number {
  const raw = EXCLUSIVE.mean + EXCLUSIVE.perStar * stars + EXCLUSIVE.spread * (a + b - 1);
  return Math.min(10, Math.max(1, Math.round(raw * 2) / 2));
}

/** Note d'un titre, toujours la même pour un même id. Cachée au joueur jusqu'à la sortie. */
export function exclusiveScore(id: string, stars: number, roll: (seed: string) => number): number {
  return noteOf(stars, roll(`exclu:${id}:a`), roll(`exclu:${id}:b`));
}

/** Ventes en plus pour une note (0,025 à 0,25). */
export function scoreBoost(score: number): number {
  return Math.max(EXCLUSIVE.floor, Math.min(EXCLUSIVE.max, (EXCLUSIVE.max * (score - 3)) / 7));
}

const GRID = 60;
const grids = new Map<number, number[]>();
/** Aides possibles d'un studio, triées, sur une grille fixe de tirages : ni hasard ni approximation différente d'une partie à l'autre. */
function boosts(stars: number): number[] {
  let list = grids.get(stars);
  if (!list) {
    list = [];
    for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) list.push(scoreBoost(noteOf(stars, (i + 0.5) / GRID, (j + 0.5) / GRID)));
    list.sort((a, b) => a - b);
    grids.set(stars, list);
  }
  return list;
}

export function averageBoost(stars: number): number {
  const list = boosts(stars);
  return list.reduce((a, b) => a + b, 0) / list.length;
}

/** Fourchette affichée : un titre sur dix fait moins bien, un sur dix fait mieux. */
export function boostRange(stars: number): { low: number; high: number } {
  const list = boosts(stars);
  return { low: list[Math.floor(list.length * 0.1)], high: list[Math.floor(list.length * 0.9)] };
}

/**
 * Marge annuelle des produits que la plateforme aide : la meilleure entre les 48 dernières semaines
 * et la moyenne sur 3 ans. Une année sans produit ne rend donc pas les offres presque gratuites.
 * Sans la part achetée par les fans, que l'exclusivité n'augmente pas.
 */
export function yearlyMargin(s: GameState, id: PlatformId): number {
  const { boosts: helped } = platformDef(id);
  let last = 0, total = 0;
  for (const p of s.products) {
    if (!helped.includes(p.arch)) continue;
    // Les fans n'achètent que les premières semaines (FAN.weeks) : on y répartit `fanUnits`, à la marge de ces semaines.
    const ages = p.history.map((h) => FAN.weeks[h.week - (p.releaseWeek ?? h.week)] ?? 0);
    const spread = ages.reduce((a, b) => a + b, 0);
    for (const [i, h] of p.history.entries()) {
      if (h.week <= s.week - 3 * WEEKS_PER_YEAR || h.week > s.week) continue;
      const fans = spread ? Math.min(h.units, (p.fanUnits * ages[i]) / spread) : 0;
      const margin = h.units ? (h.revenue - h.cost) * (1 - fans / h.units) : 0;
      total += margin;
      if (h.week > s.week - WEEKS_PER_YEAR) last += margin;
    }
  }
  return Math.round(Math.max(0, last, total / 3));
}

/** Prix équilibré : ce que le titre rapporte en moyenne à ventes constantes, à deux chiffres significatifs. */
export function exclusivePrice(margin: number, stars: number): number {
  const euros = (margin * (EXCLUSIVE.weeks / WEEKS_PER_YEAR) * averageBoost(stars)) / 100;
  return Number(euros.toPrecision(2)) * 100;
}

/** Exclusivité signée ou en cours sur une plateforme. */
export function currentExclusive(s: GameState, id: PlatformId): Exclusive | null {
  return s.exclusives.find((x) => x.platform === id && s.week < x.endWeek) ?? null;
}

/** Ventes en plus d'un produit grâce au titre exclusif de sa plateforme, à la semaine donnée. */
export function exclusiveSales(s: GameState, arch: ArchId, week = s.week): number {
  const def = PLATFORMS.find((p) => p.boosts.includes(arch));
  if (!def) return 0;
  const x = s.exclusives.find((e) => e.platform === def.id && e.score !== null && week >= e.releaseWeek && week < e.endWeek);
  return x ? scoreBoost(x.score!) : 0;
}
