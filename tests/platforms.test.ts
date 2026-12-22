import { describe, expect, it } from 'vitest';
import { PLATFORM, PLATFORMS, type PlatformFee, type PlatformId } from '../src/content/platforms';
import { WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import { createGame, startProduct, type GameState, type Product, type Result } from '../src/game/engine';
import { catalogueTarget, closedPlatforms, nextCatalogue, platformBase, platformDef, platformSales, weeklyCommission } from '../src/game/platforms';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;
const MODEL: Product = (() => {
  const g = createGame();
  return ok(startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas')).products[0];
})();

/** Produit retiré de la vente, avec les unités vendues données par semaine. */
function sold(arch: ArchId, weeks: Record<number, number>, id = `p-${arch}`): Product {
  const list = Object.keys(weeks).map(Number).sort((a, b) => a - b);
  return {
    ...MODEL, id, arch, name: id, line: id, status: 'retired', score: 7, price: 'juste', releaseWeek: list[0] ?? 1,
    history: list.map((week) => ({ week, units: weeks[week], revenue: 0, cost: 0, rivals: 0 })),
  };
}
function world(year: number, products: Product[]): GameState {
  return { ...createGame(), week: weekOf(year), products };
}
function open(s: GameState, id: PlatformId, catalogue: number, fee: PlatformFee = 20): GameState {
  return { ...s, platforms: { ...s.platforms, [id]: { openWeek: s.week - 1, fee, feeWeek: null, catalogue } } };
}

describe('règles des plateformes', () => {
  it('compte les clients des 3 dernières années', () => {
    const w = weekOf(1990);
    const s = world(1990, [sold('console', { [w - 144]: 100, [w - 143]: 100, [w]: 100 }), sold('pc', { [w]: 50 }), sold('os', { [w]: 30 })]);
    expect(platformBase(s, 'jeu')).toBe(200);
    expect(platformBase(s, 'ordinateurs')).toBe(30);
    expect(platformBase(s, 'mobile')).toBe(0);
  });

  it('vise un catalogue plus grand quand la commission est basse', () => {
    const jeu = platformDef('jeu');
    expect(([10, 20, 30] as const).map((f) => catalogueTarget(jeu, jeu.half, f))).toEqual([50, 40, 25]);
    expect(catalogueTarget(jeu, 0, 10)).toBe(0);
  });

  it('fait 1/48 du chemin par semaine, sans sortir de 0 à 100', () => {
    expect(nextCatalogue(0, 48)).toBe(1);
    expect(nextCatalogue(48, 0)).toBe(47);
    let c = 100;
    for (let i = 0; i < 2000; i++) {
      c = nextCatalogue(c, 0);
      expect(c).toBeGreaterThanOrEqual(0);
    }
    expect(c).toBeLessThan(0.1);
  });

  it('calcule la commission de la semaine en centimes entiers', () => {
    expect(weeklyCommission(1_000_000, 50, 20)).toBe(Math.round((1_000_000 * PLATFORM.spend * 0.5 * 0.2) / WEEKS_PER_YEAR));
    expect(weeklyCommission(0, 50, 20)).toBe(0);
  });

  it('aide à vendre les produits de la plateforme ouverte seulement', () => {
    const s = open(open(world(1990, []), 'jeu', 100), 'ordinateurs', 50);
    expect(platformSales(s, 'console')).toBeCloseTo(PLATFORM.sales);
    expect(platformSales(s, 'pc')).toBeCloseTo(PLATFORM.sales / 2);
    expect(platformSales(s, 'camera')).toBe(0);
    expect(platformSales({ ...s, platforms: closedPlatforms() }, 'console')).toBe(0);
  });

  it('commence une partie avec trois plateformes fermées, à 20 %', () => {
    const p = createGame().platforms;
    expect(Object.keys(p)).toEqual(PLATFORMS.map((x) => x.id));
    for (const x of Object.values(p)) expect(x).toEqual({ openWeek: null, fee: 20, feeWeek: null, catalogue: 0 });
  });

  it('aucune commission ne gagne toujours : 10 ou 20 % en croissance, 30 % en fin de vie', () => {
    const jeu = platformDef('jeu');
    const play = (bases: number[], fee: PlatformFee, start: number) => {
      let catalogue = start, fees = 0, sales = 0;
      for (const base of bases) {
        fees += weeklyCommission(base, catalogue, fee);
        // Appareil à 2 000 €, marge de 40 %, ventes de la semaine = base / 144.
        sales += (base / PLATFORM.weeks) * 200_000 * 0.4 * PLATFORM.sales * (catalogue / 100);
        catalogue = nextCatalogue(catalogue, catalogueTarget(jeu, base, fee));
      }
      return { fees, total: fees + sales };
    };
    const rise = Array.from({ length: 480 }, (_, w) => Math.round((2_000_000 * w) / 480));
    const [r10, r20, r30] = ([10, 20, 30] as const).map((f) => play(rise, f, 0).total);
    expect(Math.max(r10, r20)).toBeGreaterThan(r30);
    const fall = Array.from({ length: 96 }, (_, w) => Math.round(2_000_000 * (1 - w / 144)));
    const [f10, f20, f30] = ([10, 20, 30] as const).map((f) => play(fall, f, 53).fees);
    expect(f30).toBeGreaterThan(f20);
    expect(f20).toBeGreaterThan(f10);
  });
});
