import { describe, expect, it } from 'vitest';
import { BOURSE } from '../src/content/finance';
import { START_CASH, WEEKS_PER_YEAR } from '../src/content/hardware';
import {
  buyBack,
  buyBackCost,
  capitalisation,
  createGame,
  goPublic,
  ipoLock,
  raiseCapital,
  revenue12,
  tick,
  type GameState,
  type Result,
} from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
const EUR = 100;

/** Partie à l'usine avec un chiffre d'affaires hebdomadaire fixe sur les 48 dernières semaines. */
function earning(weeklyEuros: number, year = 1995): GameState {
  const g = createGame();
  const week = (year - 1970) * WEEKS_PER_YEAR + 1;
  const ledger = Array.from({ length: WEEKS_PER_YEAR }, (_, i) => ({ id: `t:${i}`, week: week - WEEKS_PER_YEAR + i, amount: weeklyEuros * EUR, kind: 'vente' as const, label: 'test' }));
  const s: GameState = { ...g, week, location: 'usine', ledger, cash: 0 };
  return { ...s, cash: sum(s) };
}
/** Ajoute des recettes pour chaque semaine de `from` à `to` exclue. */
const sales = (s: GameState, weeklyEuros: number, weeks: number): GameState => {
  let n = s;
  for (let i = 0; i < weeks; i++) {
    n = { ...n, ledger: [...n.ledger, { id: `t:w${n.week}`, week: n.week, amount: weeklyEuros * EUR, kind: 'vente', label: 'test' }], cash: n.cash + weeklyEuros * EUR };
    n = ok(tick(n));
  }
  return n;
};

describe('introduction en bourse', () => {
  it('demande l’usine et 500 M€ de chiffre d’affaires sur 12 mois', () => {
    expect(BOURSE.minRevenue).toBe(500_000_000 * EUR);
    expect(revenue12(earning(11_000_000))).toBe(11_000_000 * EUR * WEEKS_PER_YEAR);
    expect(ipoLock(earning(5_000_000))).toMatch(/chiffre d’affaires/);
    expect(ipoLock({ ...earning(11_000_000), location: 'atelier' })).toMatch(/usine/);
    expect(ipoLock(earning(11_000_000))).toBeNull();
  });

  it('vend 25 % du capital au triple du chiffre d’affaires', () => {
    const s = earning(11_000_000);
    const cap = capitalisation(s, 10_000);
    expect(cap).toBe(3 * revenue12(s));
    const n = ok(goPublic(s));
    expect(n.bourse).toMatchObject({ listed: true, stake: 75, price: 10_000, blocked: false });
    expect(n.cash - s.cash).toBe(Math.round(cap * 0.25));
    expect(n.bourse!.target).toBe(Math.round(revenue12(s) * 1.1));
    expect(sum(n)).toBe(n.cash);
    expect(goPublic(n).ok).toBe(false);
  });

  it('fait monter le cours quand l’objectif annuel est atteint', () => {
    let s = ok(goPublic({ ...earning(11_000_000), week: (1995 - 1970) * WEEKS_PER_YEAR + 1 }));
    s = sales(s, 13_000_000, WEEKS_PER_YEAR);
    const last = s.bourse!.history.at(-1)!;
    expect(last.met).toBe(true);
    expect(s.bourse!.price).toBeGreaterThan(10_000);
    expect(s.bourse!.price).toBeLessThanOrEqual(16_000);
    expect(s.bourse!.blocked).toBe(false);
    expect(sum(s)).toBe(s.cash);
  });

  it('pression douce : un objectif raté baisse le cours, les fans et bloque les levées', () => {
    let s = ok(goPublic(earning(11_000_000)));
    s = { ...s, fans: 1_000_000 };
    s = sales(s, 9_000_000, WEEKS_PER_YEAR);
    const last = s.bourse!.history.at(-1)!;
    expect(last.met).toBe(false);
    expect(s.bourse!.price).toBe(8_000);
    expect(s.bourse!.blocked).toBe(true);
    const line = s.inbox.find((i) => i.ref === 'bourse')!.lines[1];
    const lost = Number(/−([\d\s\u202f\u00a0]+) fans/.exec(line)![1].replace(/\D/g, ''));
    expect(lost).toBe(Math.round((s.fans + lost) * 0.05));
    expect(raiseCapital(s).ok).toBe(false);
  });

  it('lève 10 % au plus tous les 2 ans, sans passer sous 51 %', () => {
    let s = ok(goPublic(earning(11_000_000)));
    // L'entrée compte comme une levée : la suivante attend 2 ans.
    expect(raiseCapital(s).ok).toBe(false);
    s = { ...s, bourse: { ...s.bourse!, lastRaise: s.bourse!.lastRaise! - 2 } };
    s = ok(raiseCapital(s));
    expect(s.bourse!.stake).toBe(65);
    expect(raiseCapital(s).ok).toBe(false);
    s = { ...s, bourse: { ...s.bourse!, stake: 55, lastRaise: null } };
    expect(raiseCapital(s).ok).toBe(false);
  });

  it('rachète avec une prime de 20 % et sort de la bourse à 100 %', () => {
    let s = ok(goPublic(earning(11_000_000)));
    s = { ...s, ledger: [...s.ledger, { id: 'riche', week: s.week, amount: 100_000_000_000 * EUR, kind: 'vente', label: 'test' }], cash: s.cash + 100_000_000_000 * EUR };
    const cap = capitalisation(s, s.bourse!.price);
    const partial = ok(buyBack(s, 10));
    expect(partial.bourse!.stake).toBe(85);
    expect(s.cash - partial.cash).toBe(Math.round(cap * 0.1 * 1.2));
    const all = ok(buyBack(s, 25));
    expect(all.bourse).toMatchObject({ listed: false, stake: 100 });
    expect(sum(all)).toBe(all.cash);
    expect(buyBack({ ...s, cash: 0 }, 10).ok).toBe(false);
  });
});

describe('sauvegarde de la bourse (v19)', () => {
  it('relit une partie v18 hors bourse et garde une partie cotée', () => {
    const s = earning(11_000_000);
    const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    old.version = 18;
    delete old.bourse;
    const v = validateSave({ ...makeSave(s, 1), version: 18, world: old });
    expect(v.ok && v.save.world.bourse).toBeNull();
    const listed = ok(goPublic(s));
    const w = validateSave(JSON.parse(JSON.stringify(makeSave(listed, 1))));
    expect(w.ok && w.save.world.bourse).toEqual(listed.bourse);
    const bad = validateSave(JSON.parse(JSON.stringify(makeSave({ ...listed, bourse: { ...listed.bourse!, stake: 40 } }, 1))));
    expect(bad.ok).toBe(false);
  });
});

it('fait payer chaque rachat, même après une levée dans la même semaine', () => {
  let s = ok(goPublic(earning(11_000_000)));
  s = { ...s, ledger: [...s.ledger, { id: 'riche', week: s.week, amount: 100_000_000_000 * EUR, kind: 'vente', label: 'test' }], cash: s.cash + 100_000_000_000 * EUR };
  s = ok(buyBack(s, 10));
  s = { ...s, bourse: { ...s.bourse!, lastRaise: null } };
  s = ok(raiseCapital(s));
  const before = s.cash;
  const cost = buyBackCost(s, 10);
  s = ok(buyBack(s, 10));
  expect(before - s.cash).toBe(cost);
  expect(sum(s)).toBe(s.cash);
});

it('ouvre la bourse en 1980, comme le repère d’Apple', () => {
  expect(BOURSE.year).toBe(1980);
  expect(ipoLock(earning(11_000_000, 1979))).toMatch(/1980/);
  expect(ipoLock(earning(11_000_000, 1980))).toBeNull();
});
