import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../src/content/achievements';
import { ARCHS, START_YEAR, WEEKS_PER_YEAR, styleOf, type ArchId } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { companionBase, companionSales } from '../src/game/companion';
import { archDef, createGame, marketCurve, researchItems, type GameState, type Product } from '../src/game/engine';
import { faceColors, protoVolumes } from '../src/ui/game/protoVolumes';

const at = (year: number, patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: (year - START_YEAR) * WEEKS_PER_YEAR + 1, lastEventYear: year, ...patch });

describe('lot 68 : imprimantes', () => {
  it('le produit suit la spec', () => {
    expect(archDef('printer')).toMatchObject({ label: 'Imprimante', category: 'ordinateurs', year: 1984, location: 'atelier', research: 90, fans: 200_000, devCost: 35_000_000, market: 180, rivals: 2_000, marketShare: 0.2, software: false });
    expect(archDef('printer').affinity).toEqual({ bureau: 3, joueurs: 0, createurs: 2, entreprises: 3 });
  });

  it('le marché monte huit ans, reste plein jusqu’en 2007, puis baisse lentement', () => {
    expect(marketCurve('printer', 1984)).toBeCloseTo(0.85);
    expect(marketCurve('printer', 1992)).toBe(1);
    expect(marketCurve('printer', 2007)).toBe(1);
    expect(marketCurve('printer', 2019)).toBeCloseTo(0.7);
    expect(marketCurve('printer', 2090)).toBe(0.3);
  });

  it('deux concurrents dès 1984', () => {
    const from = (id: string) => COMPANIES.find((c) => c.id === id)?.archs;
    expect(from('hachepe')).toEqual([{ arch: 'printer', from: 1984, model: 'Hache-Pé Jet' }]);
    expect(from('epsonne')).toEqual([{ arch: 'printer', from: 1984, model: 'Epsonne Stylo' }]);
  });

  it('se recherche dès 1984 à l’atelier, et tout de suite dans une partie plus avancée', () => {
    const state = (year: number, location: GameState['location'] = 'atelier') => researchItems(at(year, { fans: 5_000_000, location })).find((x) => x.id === 'arch:printer')?.state;
    expect(state(1983)).toBe('locked');
    expect(state(1984, 'garage')).toBe('locked');
    expect(state(1984)).toBe('ready');
    expect(state(2030)).toBe('ready');
  });

  it('les formes et le détail récents ont leur date', () => {
    const st = styleOf('printer');
    const dates = (list: { id: string; year?: number; hidden?: boolean }[]) => Object.fromEntries(list.filter((o) => o.year && !o.hidden).map((o) => [o.id, o.year]));
    expect(dates(st.shapes)).toEqual({ multifonction: 1994, reservoirs: 2010 });
    expect(dates(st.details)).toEqual({ wifi: 2003 });
  });

  it('à l’établi : une feuille blanche sort de chaque forme', () => {
    for (const sh of styleOf('printer').shapes.filter((o) => !o.hidden)) expect(protoVolumes('printer', sh.id).some((v) => v.tone === 'paper'), sh.id).toBe(true);
    expect(faceColors('#c8443a', 'metal', 'paper').top).toBe('#fffaf1');
  });

  it('le succès « Touche-à-tout absolu » annonce le vrai nombre de produits', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'touche-a-tout')!.blurb).toBe(`Sortir un produit sur chacune des ${ARCHS.length} architectures.`);
  });
});

describe('lot 68 : lien avec les ordinateurs', () => {
  const W = (1990 - START_YEAR) * WEEKS_PER_YEAR + 1;
  const sold = (arch: ArchId, sales: [number, number][]) => ({ id: arch, arch, history: sales.map(([week, units]) => ({ week, units })) }) as unknown as Product;
  const bonus = (products: Product[], arch: ArchId = 'printer') => companionSales(at(1990, { products }), arch);

  it('0 sans ordinateur, 15 % pour 100 000 unités, jamais plus de 30 %', () => {
    expect(bonus([])).toBe(0);
    expect(bonus([sold('pc', [[W - 1, 60_000]]), sold('portable', [[W - 1, 40_000]])])).toBeCloseTo(0.15);
    expect(bonus([sold('pc', [[W - 1, 1e12]])])).toBeLessThanOrEqual(0.3);
  });

  it('additionne micro-ordinateurs et portables sur trois ans, rien d’autre', () => {
    const all = [sold('pc', [[W - 145, 100], [W - 144, 5], [W, 1000]]), sold('portable', [[W - 1, 7]]), sold('server', [[W - 1, 999]]), sold('printer', [[W - 1, 999]])];
    expect(companionBase(at(1990, { products: all }), 'printer')).toBe(12);
  });

  it('chaque produit garde son propre lien', () => {
    expect(bonus([sold('mobile', [[W - 1, 1_000_000]])])).toBe(0);
    expect(bonus([sold('pc', [[W - 1, 1_000_000]])], 'earbuds')).toBe(0);
    expect(bonus([sold('mobile', [[W - 1, 1_000_000]])], 'earbuds')).toBeCloseTo(0.15);
  });
});
