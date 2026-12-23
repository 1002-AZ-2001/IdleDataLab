import { describe, expect, it } from 'vitest';
import { PLATFORM, PLATFORMS, type PlatformFee, type PlatformId } from '../src/content/platforms';
import { GAME_VERSION, START_CASH, WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import { createGame, incomeSources, platformFeeLock, setPlatformFee, startProduct, tick, type GameState, type Product, type Result } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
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

describe('plateformes, semaine après semaine', () => {
  const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
  const fees = (s: GameState) => s.ledger.filter((e) => e.id.startsWith('plateformes:'));

  it('ouvre avec l’année et un produit de la famille', () => {
    const early = world(1983, [sold('console', { [weekOf(1982)]: 10_000 })]);
    expect(ok(tick(early)).platforms.jeu.openWeek).toBeNull();
    const s = world(1984, [sold('console', { [weekOf(1983)]: 10_000 })]);
    const n = ok(tick(s));
    expect(n.platforms.jeu).toMatchObject({ openWeek: s.week, fee: 20, feeWeek: null });
    expect(n.platforms.jeu.catalogue).toBeGreaterThan(0);
    expect(n.platforms.ordinateurs.openWeek).toBeNull();
    expect(n.inbox.some((i) => i.kind === 'event' && i.title === 'Plateforme Jeu ouverte')).toBe(true);
    expect(ok(tick(world(1984, []))).platforms.jeu.openWeek).toBeNull();
    expect(s.platforms.jeu.openWeek).toBeNull();
  });

  it('vieille partie : pas de rattrapage à l’ouverture', () => {
    let s = world(2015, [sold('mobile', { [weekOf(2014)]: 5_000_000 })]);
    s = ok(tick(s));
    expect(s.platforms.mobile.openWeek).not.toBeNull();
    expect(fees(s)).toHaveLength(0);
    s = ok(tick(ok(tick(s))));
    expect(fees(s)).toHaveLength(2);
    expect(fees(s).every((e) => e.amount > 0 && e.kind === 'vente' && e.label === 'Commissions')).toBe(true);
  });

  it('écrit une seule ligne par semaine pour toutes les plateformes, et la trésorerie reste juste', () => {
    const w = weekOf(1990);
    const s0 = open(open(world(1990, [sold('console', { [w - 10]: 500_000 }), sold('os', { [w - 10]: 300_000 })]), 'jeu', 40), 'ordinateurs', 20, 30);
    const s = ok(tick({ ...s0, cash: sum(s0) }));
    const [e, ...rest] = fees(s);
    expect(rest).toHaveLength(0);
    expect(e.id).toBe(`plateformes:${w}`);
    expect(e.amount).toBe(weeklyCommission(500_000, 40, 20) + weeklyCommission(300_000, 20, 30));
    expect(s.cash).toBe(sum(s));
    expect(incomeSources(s).platforms).toBe(e.amount);
    expect(incomeSources(s).products).toBe(0);
  });

  it('sans client depuis plus de 3 ans : ni commission, ni valeur négative', () => {
    let s = open(world(1995, [sold('console', { [weekOf(1985)]: 500_000 })]), 'jeu', 1);
    for (let i = 0; i < 60; i++) s = ok(tick(s));
    expect(fees(s)).toHaveLength(0);
    expect(s.platforms.jeu.catalogue).toBeGreaterThanOrEqual(0);
    expect(s.platforms.jeu.catalogue).toBeLessThan(0.5);
  });

  it('le catalogue augmente les ventes, pas les achats des fans', () => {
    const w = weekOf(1990);
    const p: Product = { ...sold('console', {}), status: 'market', releaseWeek: w, unitPrice: 200_000, unitCost: 100_000 };
    const run = (catalogue: number) => ok(tick(open({ ...world(1990, [p]), fans: 1_000_000 }, 'jeu', catalogue))).products[0];
    const [none, full] = [run(0), run(100)];
    expect(none.fanUnits).toBeGreaterThan(0);
    expect(full.fanUnits).toBe(none.fanUnits);
    const base = (x: Product) => x.history[0].units - x.fanUnits;
    expect(base(full) / base(none)).toBeCloseTo(1 + PLATFORM.sales, 1);
  });

  it('change la commission une fois par an', () => {
    const s = open(world(1990, []), 'jeu', 40);
    expect(platformFeeLock(s, 'jeu')).toBeNull();
    const n = ok(setPlatformFee(s, 'jeu', 10));
    expect(n.platforms.jeu).toMatchObject({ fee: 10, feeWeek: s.week, catalogue: 40 });
    expect(s.platforms.jeu.fee).toBe(20);
    const again = setPlatformFee(n, 'jeu', 30);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error).toMatch(/Prochain changement/);
    expect(setPlatformFee({ ...n, week: n.week + 47 }, 'jeu', 30).ok).toBe(false);
    expect(ok(setPlatformFee({ ...n, week: n.week + 48 }, 'jeu', 30)).platforms.jeu.fee).toBe(30);
    expect(setPlatformFee(s, 'jeu', 20).ok).toBe(false);
    expect(setPlatformFee(s, 'mobile', 10).ok).toBe(false);
    expect(setPlatformFee(s, 'jeu', 0 as PlatformFee).ok).toBe(false);
  });
});

describe('sauvegarde des plateformes (v20)', () => {
  const load = (w: unknown, version = GAME_VERSION) => validateSave(JSON.parse(JSON.stringify({ ...makeSave(w as GameState, 1), version })));

  it('migre une partie v19 avec trois plateformes fermées', () => {
    const { platforms: _, ...old } = createGame();
    const v = load({ ...old, version: 19 }, 19);
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.save.world.version).toBe(GAME_VERSION);
      expect(v.save.world.platforms).toEqual(closedPlatforms());
    }
  });

  it('garde une plateforme ouverte à l’identique', () => {
    const g = createGame();
    const s: GameState = { ...g, week: 700, platforms: { ...g.platforms, jeu: { openWeek: 680, fee: 10, feeWeek: 690, catalogue: 12.345 } } };
    const v = load(s);
    expect(v.ok && v.save.world.platforms).toEqual(s.platforms);
  });

  it('refuse une plateforme invalide', () => {
    const g = createGame();
    const jeu = { openWeek: 680, fee: 10, feeWeek: null, catalogue: 12 };
    const bad = (platforms: unknown) => load({ ...g, week: 700, platforms }).ok;
    expect(bad({ ...g.platforms, jeu })).toBe(true);
    expect(bad({ ...g.platforms, jeu: { ...jeu, fee: 0 } })).toBe(false);
    expect(bad({ ...g.platforms, jeu: { ...jeu, catalogue: 500 } })).toBe(false);
    expect(bad({ ...g.platforms, jeu: { ...jeu, catalogue: Number.NaN } })).toBe(false);
    expect(bad({ ...g.platforms, jeu: { ...jeu, openWeek: 900 } })).toBe(false);
    expect(bad({ ...g.platforms, jeu: { ...jeu, feeWeek: 900 } })).toBe(false);
    expect(bad({ ...g.platforms, jeu: { ...jeu, openWeek: null } })).toBe(false);
    expect(bad({ jeu, mobile: g.platforms.mobile })).toBe(false);
    expect(bad({ ...g.platforms, tele: jeu })).toBe(false);
    expect(bad(null)).toBe(false);
  });
});
