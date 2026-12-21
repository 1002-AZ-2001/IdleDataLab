import { describe, expect, it } from 'vitest';
import { FLAW } from '../src/content/events';
import { MONTHS_PER_YEAR, WEEKS_PER_MONTH, WEEKS_PER_YEAR, WARRANTIES } from '../src/content/hardware';
import {
  chooseHardware,
  chooseStyle,
  createGame,
  manufacturingCostOf,
  prefillHardware,
  prefillStyle,
  releaseProduct,
  seasonFactor,
  startProduct,
  tick,
  warrantyOptions,
  type GameState,
  type Result,
} from '../src/game/engine';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const weekOf = (year: number, month: number) => (year - 1970) * WEEKS_PER_YEAR + (month - 1) * WEEKS_PER_MONTH + 1;

/** Une calculatrice prête à sortir (tests de la presse terminés) à l'année donnée. */
function ready(year: number): { s: GameState; pid: string } {
  let s: GameState = { ...createGame(), week: weekOf(year, 3) };
  s = ok(startProduct(s, 'calc', 'bureau', 'Atlas'));
  const pid = s.products[0].id;
  for (let i = 0; i < 200 && s.products[0].status !== 'review'; i++) {
    const p = s.products[0];
    if (p.status === 'needHardware') {
      const h = prefillHardware(s, p);
      s = ok(chooseHardware(s, pid, h.parts, h.tune));
    } else if (p.status === 'needStyle') s = ok(chooseStyle(s, pid, prefillStyle(s, p)));
    else s = ok(tick(s));
  }
  expect(s.products[0].status).toBe('review');
  return { s, pid };
}

describe('saison des fêtes', () => {
  it('concentre les ventes en fin d’année sans changer le total', () => {
    const f = Array.from({ length: MONTHS_PER_YEAR }, (_, m) => seasonFactor(weekOf(1990, m + 1)));
    expect(f.reduce((a, v) => a + v, 0)).toBeCloseTo(12, 10);
    expect(f[11]).toBeGreaterThan(f[10]);
    expect(f[10]).toBeGreaterThan(f[5]);
    expect(f[5]).toBeGreaterThan(f[0]);
    expect((f[10] + f[11]) / 12).toBeCloseTo(2.9 / 12.7, 10);
  });
});

describe('garantie', () => {
  it('propose 1 à 3 ans avant 2002, puis 2 ou 3 ans', () => {
    expect(warrantyOptions({ ...createGame(), week: weekOf(1995, 1) })).toEqual([1, 2, 3]);
    expect(warrantyOptions({ ...createGame(), week: weekOf(2002, 1) })).toEqual([2, 3]);
    expect(WARRANTIES.map((w) => w.years)).toEqual([1, 2, 3]);
  });

  it('majore le coût par unité et garde un défaut selon l’époque', () => {
    const { s, pid } = ready(1995);
    const base = manufacturingCostOf(s, s.products[0]);
    expect(ok(releaseProduct(s, pid, 'juste')).products[0]).toMatchObject({ warranty: 1, unitCost: base });
    expect(ok(releaseProduct(s, pid, 'juste', 3)).products[0]).toMatchObject({ warranty: 3, unitCost: Math.round(base * 1.04) });
    const late = ready(2005);
    expect(releaseProduct(late.s, late.pid, 'juste', 1).ok).toBe(false);
    expect(ok(releaseProduct(late.s, late.pid, 'juste')).products[0].warranty).toBe(2);
  });

  it('fait vendre davantage avec une garantie longue', () => {
    const { s, pid } = ready(1995);
    // Sur 8 semaines, pour que l'arrondi des unités ne fausse pas le rapport.
    const base = (w: 1 | 3) => {
      let n = ok(releaseProduct(s, pid, 'juste', w));
      for (let i = 0; i < 8; i++) n = ok(tick(n));
      return n.products[0].history.reduce((a, h) => a + h.units, 0) - n.products[0].fanUnits;
    };
    const ratio = base(3) / base(1);
    expect(ratio).toBeGreaterThan(1.04);
    expect(ratio).toBeLessThan(1.08);
  });

  it('divise par deux les fans perdus dans un scandale avec 3 ans de garantie', () => {
    const { s, pid } = ready(1995);
    const lostWith = (w: 1 | 3) => {
      let n = ok(releaseProduct(s, pid, 'juste', w));
      n = { ...n, fans: 1_000_000, products: n.products.map((p) => ({ ...p, flaw: 'ignored' as const, flawWeek: n.week })) };
      const after = ok(tick(n));
      const line = after.inbox.find((i) => i.kind === 'scandal')!.lines[1];
      return { lost: Number(line.replace(/\D/g, '')), fans: after.fans + Number(line.replace(/\D/g, '')) };
    };
    const a = lostWith(1);
    const b = lostWith(3);
    expect(a.lost).toBe(Math.round(a.fans * FLAW.scandalFans));
    expect(b.lost).toBe(Math.round(b.fans * FLAW.scandalFans * 0.5));
  });
});

describe('sauvegarde de la garantie (v18)', () => {
  it('donne 1 an aux produits d’une partie v17 et refuse une garantie invalide', async () => {
    const { makeSave, validateSave } = await import('../src/game/save');
    const { GAME_VERSION } = await import('../src/content/hardware');
    const { s, pid } = ready(1995);
    const released = ok(releaseProduct(s, pid, 'juste', 3));
    const old = JSON.parse(JSON.stringify(released)) as Record<string, unknown>;
    old.version = 17;
    old.products = (old.products as Record<string, unknown>[]).map(({ warranty: _w, ...p }) => p);
    const v = validateSave({ ...makeSave(released, 1), version: 17, world: old });
    expect(v.ok && v.save.world.version).toBe(GAME_VERSION);
    expect(v.ok && v.save.world.products[0].warranty).toBe(1);
    const kept = validateSave(JSON.parse(JSON.stringify(makeSave(released, 1))));
    expect(kept.ok && kept.save.world.products[0].warranty).toBe(3);
    const bad = { ...released, products: released.products.map((p) => ({ ...p, warranty: 4 as never })) };
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(bad, 1)))).ok).toBe(false);
  });
});
