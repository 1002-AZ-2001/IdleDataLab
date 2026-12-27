import { describe, expect, it } from 'vitest';
import { INK, INKS, type InkId } from '../src/content/ink';
import { GAME_VERSION, START_YEAR, WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import {
  archiveLedger, createGame, fanBuyers, incomeSources, inkCostOf, priceDemand, productExpenses, productReport, releaseProduct, retireProduct, tick, unitCostOf,
  type GameState, type Product, type Result,
} from '../src/game/engine';
import { inkClients, inkPerUnit, inkTotal, inkWeek } from '../src/game/ink';
import { makeSave, validateSave } from '../src/game/save';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const YEAR = 1990;
const WEEK = (YEAR - START_YEAR) * WEEKS_PER_YEAR + 1;
const at = (patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: WEEK, lastEventYear: YEAR, location: 'atelier', cash: 1e10, ...patch });
const IDS: InkId[] = ['doux', 'normal', 'cher'];

/** Imprimante sortie en `release`, avec des ventes passées `[semaine, unités]`. */
const printer = (patch: Partial<Product> = {}, sales: [number, number][] = [], arch: ArchId = 'printer'): Product => ({
  id: 'imp', name: 'Imp', arch, audience: 'bureau', status: 'market', phaseWeek: 0, startWeek: 1, parts: ['cpu1', 'ram1', 'mb1', 'ps1', 'io1'], tune: ['normal', 'normal', 'normal', 'normal', 'normal'], style: { shape: 'tour', finish: 'metal', color: 'gris', detail: 'aucun' },
  tech: 100, design: 100, dev: [], score: 8, reviews: [], price: 'juste', unitPrice: 20_000, unitCost: 10_000, releaseWeek: WEEK - 2,
  history: sales.map(([week, units]) => ({ week, units, revenue: units * 20_000, cost: units * 10_000, rivals: 0 })), acc: 0, fansGained: 0, fanUnits: 0,
  hype: 0, campaigns: [], line: 'Imp', prev: null, lineBonus: 1, flaw: 'none', flawWeek: null, warranty: 1, discount: 0, ink: 'normal', ...patch,
}) as unknown as Product;

describe('lot 68 : encre, calculs', () => {
  it('les trois prix suivent la spec', () => {
    expect(INKS.map(({ id, price, sales, leave }) => [id, price, sales, leave])).toEqual([['doux', 0.55, 0.15, 0.1], ['normal', 1, 0, 0.2], ['cher', 2, -0.2, 0.35]]);
    expect(IDS.map((id) => Math.round(inkPerUnit(100_000, id) / 1_000))).toEqual([72, 106, 152]);
  });

  it('commence la semaine suivante et finit exactement après 4 ans', () => {
    const p = printer({}, [[WEEK, 10_000]]);
    expect(INK.weeks).toBe(4 * WEEKS_PER_YEAR);
    expect([WEEK - 1, WEEK, WEEK + INK.weeks + 1].map((w) => inkWeek(p, 10_000, w))).toEqual([0, 0, 0]);
    expect(inkWeek(p, 10_000, WEEK + 1)).toBeGreaterThan(0);
    expect(inkWeek(p, 10_000, WEEK + INK.weeks)).toBeGreaterThan(0);
  });

  it('perd chaque année la part de clients annoncée', () => {
    const left = IDS.map((ink) => inkClients(printer({ ink }, [[WEEK, 10_000]]), WEEK + WEEKS_PER_YEAR));
    expect(left.map(Math.round)).toEqual([9_000, 8_000, 6_500]);
  });

  it('le total est la somme des semaines écoulées', () => {
    const p = printer({ ink: 'cher' }, [[WEEK, 3_333], [WEEK + 1, 0], [WEEK + 2, 777]]);
    const weeks = Array.from({ length: 250 }, (_, i) => WEEK + i);
    for (const now of [WEEK, WEEK + 1, WEEK + 7, WEEK + 194, WEEK + 249]) expect(inkTotal(p, 12_300, now), String(now - WEEK)).toBe(weeks.filter((w) => w < now).reduce((t, w) => t + inkWeek(p, 12_300, w), 0));
    expect(inkTotal(p, 12_300, WEEK + 5_000)).toBe(inkTotal(p, 12_300, WEEK + 249));
  });

  it('tombe toujours sur des euros entiers, comme les prix', () => {
    const p = printer({ ink: 'cher' }, [[WEEK, 3_333], [WEEK + 2, 777]]);
    const amounts = [...IDS.map((id) => inkPerUnit(48_300, id)), ...Array.from({ length: 200 }, (_, i) => inkWeek(p, 48_300, WEEK + i))];
    expect(amounts.filter((x) => x % 100 !== 0 || x < 0)).toEqual([]);
  });

  it('rien pour un autre produit, ni pour une imprimante sans vente', () => {
    expect(inkWeek(printer({}, [[WEEK, 10_000]], 'pc'), 10_000, WEEK + 1)).toBe(0);
    expect(inkTotal(printer({ status: 'retired' }), 10_000, WEEK + 50)).toBe(0);
  });

  it('le coût de base ignore le réglage des composants', () => {
    const p = printer({ tune: ['perf', 'perf', 'perf', 'perf', 'perf'] });
    expect(inkCostOf(p)).toBe(unitCostOf({ ...p, tune: null }));
    expect(inkCostOf(p)).toBeLessThan(unitCostOf(p));
  });
});

describe('lot 68 : encre, moteur', () => {
  const ready = (arch: ArchId = 'printer') => at({ products: [printer({ status: 'review', price: null, releaseWeek: null, unitPrice: 0, unitCost: 0 }, [], arch)] });

  it('le choix se fait à la sortie, pour les imprimantes seulement', () => {
    expect(ok(releaseProduct(ready(), 'imp', 'juste', 1, 'cher')).products[0].ink).toBe('cher');
    expect(ok(releaseProduct(ready(), 'imp', 'juste', 1)).products[0].ink).toBe('normal');
    expect(releaseProduct(ready(), 'imp', 'juste', 1, 'gratuit' as InkId).ok).toBe(false);
    const pc = at({ products: [printer({ status: 'review', price: null, releaseWeek: null, style: { shape: 'tour', finish: 'metal', color: 'gris' } as Product['style'] }, [], 'pc')] });
    expect(releaseProduct(pc, 'imp', 'juste', 1, 'cher').ok).toBe(false);
    expect(releaseProduct(pc, 'imp', 'juste', 1).ok).toBe(true);
  });

  it('le prix de l’encre change les ventes, fans compris', () => {
    const [soft, mid, dear] = IDS.map((ink) => printer({ ink }));
    expect(priceDemand(soft) / priceDemand(mid)).toBeCloseTo(1.15);
    expect(priceDemand(dear) / priceDemand(mid)).toBeCloseTo(0.8);
    const s = at({ fans: 5_000_000 });
    expect(fanBuyers(s, dear, 0) / fanBuyers(s, mid, 0)).toBeCloseTo(0.8, 2);
  });

  it('une écriture par semaine, pour toutes les imprimantes, retirées comprises', () => {
    const a = printer({}, [[WEEK - 1, 50_000]]);
    const b = printer({ id: 'old', status: 'retired', ink: 'cher', releaseWeek: WEEK - 100 }, [[WEEK - 100, 80_000]]);
    const s = ok(tick(at({ products: [a, b] })));
    const e = s.ledger.filter((x) => x.id.startsWith('encre:'));
    expect(e).toEqual([{ id: `encre:${WEEK}`, week: WEEK, amount: inkWeek(a, inkCostOf(a), WEEK) + inkWeek(b, inkCostOf(b), WEEK), kind: 'vente', label: 'Encre' }]);
    expect(e[0].amount).toBeGreaterThan(0);
  });

  it('aucune écriture sans encre à vendre', () => {
    const s = ok(tick(at({ products: [printer({ status: 'retired', releaseWeek: WEEK - 1 })] })));
    expect(s.ledger.filter((x) => x.id.startsWith('encre'))).toEqual([]);
  });

  it('retirer un modèle n’arrête pas son encre, et le rapport le dit', () => {
    let s = ok(retireProduct(at({ products: [printer({}, [[WEEK - 1, 50_000]])] }), 'imp'));
    expect(s.inbox.find((i) => i.kind === 'report')!.lines).toContain('Son encre se vend encore pendant 4 ans.');
    s = ok(tick(s));
    expect(s.ledger.some((x) => x.id === `encre:${WEEK}`)).toBe(true);
    const never = ok(retireProduct(at({ products: [printer({ releaseWeek: WEEK })] }), 'imp'));
    expect(never.inbox.find((i) => i.kind === 'report')!.lines.join()).not.toContain('encre');
  });

  it('compte dans l’origine des recettes et dans le bénéfice du produit', () => {
    let s = at({ products: [printer({}, [[WEEK - 1, 50_000]])] });
    for (let i = 0; i < 3; i++) s = ok(tick(s));
    const posted = s.ledger.filter((x) => x.id.startsWith('encre:')).reduce((t, e) => t + e.amount, 0);
    expect(incomeSources(s).ink).toBe(posted);
    const t = productReport(s.products[0], productExpenses(s));
    expect(t.ink).toBe(posted);
    expect(t.net).toBe(t.profit + posted - t.dev - t.recall);
    expect(t.profit).toBe(t.revenue - t.cost);
  });

  it('l’archivage regroupe l’encre sans changer la caisse', () => {
    const n = at({ week: WEEK + 500, ledger: [{ id: 'encre:10', week: 10, amount: 5, kind: 'vente', label: 'Encre' }, { id: 'encre:11', week: 11, amount: 7, kind: 'vente', label: 'Encre' }] });
    archiveLedger(n);
    expect(n.ledger).toEqual([expect.objectContaining({ id: 'archive:encre', amount: 12, kind: 'vente', label: 'Encre (archives)' })]);
  });
});

describe('lot 68 : sauvegarde v23', () => {
  const save = (s: GameState) => JSON.parse(JSON.stringify(makeSave(s, 1)));
  const world = (): GameState => {
    let s: GameState = at({ products: [printer({ releaseWeek: WEEK }), printer({ id: 'autre', name: 'Autre', releaseWeek: WEEK, parts: ['cpu1', 'ram1', 'mb1', 'ps1', 'io1'] })], archs: ['calc', 'printer'] });
    s = { ...s, cash: createGame().cash };
    for (let i = 0; i < 3; i++) s = ok(tick(s));
    return s;
  };

  it('une partie v22 se convertit sans autre changement', () => {
    expect(GAME_VERSION).toBe(23);
    const now = save(world());
    const old = structuredClone(now);
    old.version = old.world.version = 22;
    for (const p of old.world.products) delete p.ink;
    const v = validateSave(old);
    expect(v.ok ? null : v.error).toBeNull();
    expect(v.ok && JSON.parse(JSON.stringify(v.save))).toEqual(now);
  });

  it('refuse un prix d’encre inconnu, ou choisi pour un autre produit', () => {
    const wrong = (ink: unknown) => {
      const s = save(world());
      s.world.products[0].ink = ink;
      return validateSave(s);
    };
    expect(wrong('cher').ok).toBe(true);
    expect([wrong('gratuit').ok, wrong(undefined).ok]).toEqual([false, false]);
    const g = save(createGame());
    g.world.products = [{ ...printer({ status: 'conception', parts: null, style: null, price: null, releaseWeek: null, ink: 'cher' }, [], 'calc') }];
    expect(validateSave(g)).toEqual({ ok: false, error: 'Le prix de l’encre d’un produit est invalide' });
  });
});
