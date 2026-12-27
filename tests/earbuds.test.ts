import { describe, expect, it } from 'vitest';
import { COMPANION } from '../src/content/companion';
import { GAME_VERSION, START_YEAR, WEEKS_PER_YEAR, styleOf, type ArchId } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { companionBase, companionSales } from '../src/game/companion';
import { archDef, createGame, marketCurve, researchItems, tick, type GameState, type Product, type Result } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { protoVolumes } from '../src/ui/game/protoVolumes';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const YEAR = 2020;
const WEEK = (YEAR - START_YEAR) * WEEKS_PER_YEAR + 1;
const at = (year: number, patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: (year - START_YEAR) * WEEKS_PER_YEAR + 1, lastEventYear: year, ...patch });

/** Produit en vente depuis `release`, avec des ventes passées `[semaine, unités]`. */
const onSale = (id: string, arch: ArchId, release: number, sales: [number, number][] = []): Product => ({
  id, name: id, arch, audience: 'bureau', status: 'market', phaseWeek: 0, parts: null, tune: null, style: null, tech: 100, design: 100, dev: [], score: 8, reviews: [],
  price: 'juste', unitPrice: 20_000, unitCost: 10_000, releaseWeek: release, history: sales.map(([week, units]) => ({ week, units })), acc: 0, fansGained: 0, fanUnits: 0,
  hype: 0, campaigns: [], line: id, prev: null, lineBonus: 1, flaw: 'none', warranty: 1, discount: 0, ink: 'normal',
}) as unknown as Product;

describe('lot 63 : écouteurs sans fil', () => {
  it('le produit suit la spec', () => {
    expect(archDef('earbuds')).toMatchObject({ label: 'Écouteurs sans fil', category: 'image', year: 2016, location: 'atelier', research: 150, fans: 3_000_000, devCost: 40_000_000, market: 600, software: false });
    expect(archDef('earbuds').affinity).toEqual({ bureau: 3, joueurs: 2, createurs: 2, entreprises: 1 });
    expect(marketCurve('earbuds', 2016)).toBeLessThan(1);
    for (const y of [2021, 2030, 2100]) expect(marketCurve('earbuds', y)).toBe(1);
  });

  it('trois concurrents, à leur année', () => {
    const from = (id: string) => COMPANIES.find((c) => c.id === id)!.archs.find((a) => a.arch === 'earbuds');
    expect(from('pomme')).toEqual({ arch: 'earbuds', from: 2016, model: 'jePods' });
    expect(from('sonix')).toEqual({ arch: 'earbuds', from: 2017, model: 'Sonix Bulle' });
    expect(from('samsong')).toEqual({ arch: 'earbuds', from: 2019, model: 'Galaxie Boutons' });
  });

  it('une partie déjà après 2016 les trouve tout de suite à rechercher', () => {
    const s = at(2030, { fans: 5_000_000, location: 'campus' });
    expect(researchItems(s).find((x) => x.id === 'arch:earbuds')?.state).toBe('ready');
    const v = validateSave(makeSave({ ...s, archs: [...s.archs, 'earbuds'], researched: [...s.researched, 'arch:earbuds'] }, 1));
    expect(v.ok).toBe(true);
    expect(s.version).toBe(GAME_VERSION);
  });

  it('à l’établi : un boîtier ouvert et deux écouteurs, pour chaque forme', () => {
    const shapes = styleOf('earbuds').shapes.filter((o) => !o.hidden).map((o) => o.id);
    expect(shapes).toEqual(['tour', 'compact', 'rack', 'intra', 'ouverts']);
    for (const sh of shapes) {
      const v = protoVolumes('earbuds', sh);
      const body = v.filter((b) => b.tone === 'body');
      const lid = body.find((b) => b.y + b.d <= -0.1 && b.z + b.h >= 24);
      expect(lid, `${sh} couvercle`).toBeDefined();
      const buds = body.filter((b) => b.x > 0 && body.some((c) => Math.abs(c.x + c.w + b.x) < 1e-9 && c.y === b.y && c.z === b.z && c.h === b.h));
      expect(buds.length, `${sh} paire`).toBeGreaterThan(0);
    }
  });
});

describe('lot 63 : lien avec les smartphones', () => {
  const phone = (sales: [number, number][]) => onSale('tel', 'mobile', WEEK - 400, sales);

  it('0 sans smartphone, 15 % pour un million, jamais plus de 30 %', () => {
    expect(companionSales(at(YEAR), 'earbuds')).toBe(0);
    expect(companionSales(at(YEAR, { products: [phone([[WEEK - 1, 1_000_000]])] }), 'earbuds')).toBeCloseTo(0.15);
    const huge = companionSales(at(YEAR, { products: [phone([[WEEK - 1, 1e12]])] }), 'earbuds');
    expect(huge).toBeGreaterThan(0.29);
    expect(huge).toBeLessThanOrEqual(0.3);
  });

  it('compte les smartphones de l’entreprise sur trois ans, semaines passées seulement', () => {
    const base = (sales: [number, number][]) => companionBase(at(YEAR, { products: [phone(sales), onSale('tab', 'tablet', WEEK - 10, [[WEEK - 1, 999]])] }), 'earbuds');
    expect(COMPANION.weeks).toBe(3 * WEEKS_PER_YEAR);
    expect(base([[WEEK - 145, 100], [WEEK - 144, 5], [WEEK - 1, 7], [WEEK, 1000]])).toBe(12);
  });

  it('n’aide que les écouteurs', () => {
    const s = at(YEAR, { products: [phone([[WEEK - 1, 1_000_000]])] });
    for (const a of ['mobile', 'player', 'watch', 'tablet', 'camera'] as const) expect(companionSales(s, a), a).toBe(0);
  });

  it('une semaine de ventes monte du bonus, pas plus', () => {
    const week = (phones: number) => {
      const s = at(YEAR, { fans: 5_000_000, products: [phone([[WEEK - 1, phones]]), onSale('eco', 'earbuds', WEEK - 2)] });
      const q = ok(tick(s)).products.find((p) => p.id === 'eco')!;
      return q.history.at(-1)!.units - q.fanUnits;
    };
    expect(week(0)).toBeGreaterThan(1000);
    expect(week(1_000_000) / week(0)).toBeCloseTo(1.15, 2);
  });
});
