import { describe, expect, it } from 'vitest';
import { EXCLUSIVE, STUDIOS, TITLES } from '../src/content/exclusives';
import { WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import { PLATFORMS, type PlatformId } from '../src/content/platforms';
import { createGame, seeded, startProduct, type Exclusive, type GameState, type Product, type Result } from '../src/game/engine';
import { averageBoost, boostRange, currentExclusive, exclusivePrice, exclusiveSales, exclusiveScore, scoreBoost, yearlyMargin } from '../src/game/exclusives';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;
const EUR = 100;
const MODEL: Product = (() => {
  const g = createGame();
  return ok(startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas')).products[0];
})();
/** Produit retiré, avec la marge donnée (en euros) par semaine. */
function sold(arch: ArchId, margins: Record<number, number>, id = `p-${arch}`): Product {
  const list = Object.keys(margins).map(Number).sort((a, b) => a - b);
  return {
    ...MODEL, id, arch, name: id, line: id, status: 'retired', score: 7, price: 'juste', releaseWeek: list[0] ?? 1,
    history: list.map((week) => ({ week, units: 1000, revenue: margins[week] * 2 * EUR, cost: margins[week] * EUR, rivals: 0 })),
  };
}
const world = (year: number, products: Product[]): GameState => ({ ...createGame(), week: weekOf(year), products });
const deal = (signedWeek: number, changes: Partial<Exclusive> = {}): Exclusive => ({
  id: 'x1', platform: 'jeu', studio: STUDIOS[0].id, title: TITLES.jeu[0], price: 80_000_000 * EUR, signedWeek,
  releaseWeek: signedWeek + EXCLUSIVE.delay, endWeek: signedWeek + EXCLUSIVE.delay + EXCLUSIVE.weeks, score: 6.5, gain: 0, ...changes,
});

describe('règles des exclusivités', () => {
  it('a deux studios par nombre d’étoiles, et des noms uniques', () => {
    for (const stars of [1, 2, 3, 4, 5]) expect(STUDIOS.filter((x) => x.stars === stars)).toHaveLength(2);
    expect(new Set(STUDIOS.map((x) => x.id)).size).toBe(STUDIOS.length);
    expect(new Set(STUDIOS.map((x) => x.name)).size).toBe(STUDIOS.length);
    const titles = PLATFORMS.flatMap((p) => TITLES[p.id]);
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of PLATFORMS) expect(TITLES[p.id].length).toBeGreaterThanOrEqual(12);
  });

  it('tire la même note pour un même titre, autour de la moyenne du studio', () => {
    expect(exclusiveScore('x7', 3, seeded)).toBe(exclusiveScore('x7', 3, seeded));
    for (const stars of [1, 2, 3, 4, 5]) {
      const notes = Array.from({ length: 4000 }, (_, i) => exclusiveScore(`x${i}`, stars, seeded));
      expect(notes.every((n) => n >= 1 && n <= 10 && Number.isInteger(n * 2))).toBe(true);
      expect(Math.abs(notes.reduce((a, n) => a + n, 0) / notes.length - (EXCLUSIVE.mean + EXCLUSIVE.perStar * stars))).toBeLessThan(0.15);
    }
  });

  it('aide les ventes selon la note', () => {
    expect(scoreBoost(2)).toBe(EXCLUSIVE.floor);
    expect(scoreBoost(3)).toBe(EXCLUSIVE.floor);
    expect(scoreBoost(6.5)).toBeCloseTo(EXCLUSIVE.max / 2);
    expect(scoreBoost(10)).toBeCloseTo(EXCLUSIVE.max);
  });

  it('calcule l’aide moyenne et la fourchette d’un studio sans hasard', () => {
    let previous = 0;
    for (const stars of [1, 2, 3, 4, 5]) {
      const drawn = Array.from({ length: 4000 }, (_, i) => scoreBoost(exclusiveScore(`y${i}`, stars, seeded)));
      const mean = averageBoost(stars);
      expect(Math.abs(mean - drawn.reduce((a, b) => a + b, 0) / drawn.length)).toBeLessThan(0.005);
      expect(mean).toBeGreaterThan(previous);
      previous = mean;
      const { low, high } = boostRange(stars);
      expect(low).toBeLessThan(mean);
      expect(high).toBeGreaterThan(mean);
    }
  });

  it('retient la meilleure base entre la dernière année et la moyenne sur 3 ans', () => {
    const w = weekOf(1990);
    const busy = world(1990, [sold('console', { [w - 10]: 30_000_000 }), sold('camera', { [w - 10]: 90_000_000 })]);
    expect(yearlyMargin(busy, 'jeu')).toBe(30_000_000 * EUR);
    const idle = world(1990, [sold('console', { [w - 100]: 30_000_000 })]);
    expect(yearlyMargin(idle, 'jeu')).toBe(10_000_000 * EUR);
    expect(yearlyMargin(world(1990, []), 'jeu')).toBe(0);
  });

  it('fixe un prix à la taille de la plateforme', () => {
    const price = exclusivePrice(318_000_000 * EUR, 3) / EUR;
    expect(price).toBeGreaterThan(75_000_000);
    expect(price).toBeLessThan(83_000_000);
    expect(Number(price.toPrecision(2))).toBe(price);
    expect(exclusivePrice(318_000_000 * EUR, 5)).toBeGreaterThan(exclusivePrice(318_000_000 * EUR, 1));
  });

  it('n’aide que les produits de la plateforme, et seulement pendant l’exclusivité', () => {
    const x = deal(1000);
    const at = (week: number, arch: ArchId = 'console') => exclusiveSales({ ...world(1990, []), week, exclusives: [x] }, arch);
    expect(at(x.releaseWeek - 1)).toBe(0);
    expect(at(x.releaseWeek)).toBeCloseTo(0.125);
    expect(at(x.endWeek - 1)).toBeCloseTo(0.125);
    expect(at(x.endWeek)).toBe(0);
    expect(at(x.releaseWeek, 'pc')).toBe(0);
    const s = { ...world(1990, []), exclusives: [x] };
    const cur = (week: number, id: PlatformId = 'jeu') => currentExclusive({ ...s, week }, id)?.id ?? null;
    expect([cur(1000), cur(x.endWeek - 1), cur(x.endWeek), cur(1000, 'mobile')]).toEqual(['x1', 'x1', null, null]);
  });
});
