import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../src/content/achievements';
import { MEGAPROJECTS } from '../src/content/career';
import { ARCHS, WEEKS_PER_YEAR } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { achievementsMet, careerSummary, newAchievements } from '../src/game/achievements';
import { createGame, type GameState, type Product } from '../src/game/engine';

const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;
const at = (year: number, patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: weekOf(year), ...patch });
const product = (patch: Partial<Product>): Product => ({
  ...({} as Product),
  id: 'p1', name: 'Atlas', arch: 'calc', audience: 'bureau', status: 'market', line: 'Atlas', score: 7, releaseWeek: weekOf(1975), flaw: 'none', history: [],
  ...patch,
});
const has = (s: GameState, id: string) => achievementsMet(s).includes(id);

describe('succès de carrière', () => {
  it('décrit 12 succès aux identifiants uniques', () => {
    expect(ACHIEVEMENTS).toHaveLength(12);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(12);
  });

  it('Prodige : un 10/10 sorti avant 1980', () => {
    expect(has(at(1985, { products: [product({ score: 10, releaseWeek: weekOf(1978) })] }), 'prodige')).toBe(true);
    expect(has(at(1985, { products: [product({ score: 10, releaseWeek: weekOf(1981) })] }), 'prodige')).toBe(false);
  });

  it('Sans tache : 1990 atteint sans scandale', () => {
    expect(has(at(1990), 'sans-tache')).toBe(true);
    expect(has(at(1989), 'sans-tache')).toBe(false);
    expect(has(at(1990, { products: [product({ flaw: 'scandal' })] }), 'sans-tache')).toBe(false);
  });

  it('Milliardaire précoce et campus avant 2000 dépendent de la date', () => {
    expect(has(at(1989, { cash: 100_000_000_000 }), 'milliardaire')).toBe(true);
    expect(has(at(1990, { cash: 100_000_000_000 }), 'milliardaire')).toBe(false);
    const moved = (year: number) => at(2005, { location: 'campus', ledger: [{ id: 'move:campus', week: weekOf(year), amount: 0, kind: 'dev', label: 'test' }] });
    expect(has(moved(1998), 'campus-2000')).toBe(true);
    expect(has(moved(2001), 'campus-2000')).toBe(false);
  });

  it('Best-seller, touche-à-tout, saga, équipe', () => {
    expect(has(at(2000, { products: [product({ history: [{ week: 1, units: 10_000_000, revenue: 0, cost: 0, rivals: 0 }] })] }), 'best-seller')).toBe(true);
    const all = ARCHS.map((a, i) => product({ id: `p${i}`, arch: a.id }));
    expect(has(at(2020, { products: all }), 'touche-a-tout')).toBe(true);
    expect(has(at(2020, { products: all.slice(1) }), 'touche-a-tout')).toBe(false);
    const saga = Array.from({ length: 10 }, (_, i) => product({ id: `p${i}`, line: 'Atlas' }));
    expect(has(at(2000, { products: saga }), 'saga')).toBe(true);
    const staff = Array.from({ length: 16 }, (_, i) => ({ id: `e${i}` }) as GameState['staff'][number]);
    expect(has(at(2000, { staff }), 'equipe')).toBe(true);
  });

  it('bourse, rachats et chantiers', () => {
    const history = (met: boolean[]) => met.map((m, i) => ({ year: 1990 + i, revenue: 1, target: 1, met: m, price: 10_000 }));
    const bourse = (met: boolean[], listed = true) => ({ listed, stake: listed ? 75 : 100, price: 10_000, target: 1, blocked: false, lastRaise: null, history: history(met) });
    expect(has(at(2000, { bourse: bourse([false, true, true, true, true, true]) }), 'marches')).toBe(true);
    expect(has(at(2000, { bourse: bourse([true, true, true, true, false]) }), 'marches')).toBe(false);
    expect(has(at(2000, { bourse: bourse([], false) }), 'independance')).toBe(true);
    const subs = COMPANIES.map((c) => ({ company: c.id, week: 1, price: 1 }));
    expect(has(at(2000, { subsidiaries: subs as GameState['subsidiaries'] }), 'conquerant')).toBe(true);
    const done = MEGAPROJECTS.map((d) => ({ id: d.id, paid: d.cost, status: 'done' as const }));
    expect(has(at(2019, { megaprojects: done }), 'impossible')).toBe(true);
    expect(has(at(2021, { megaprojects: done }), 'impossible')).toBe(false);
  });

  it('ne signale que les nouveaux succès', () => {
    const s = at(1990);
    expect(newAchievements(s, {})).toEqual(['sans-tache']);
    expect(newAchievements(s, { 'sans-tache': { at: 1, year: 1990 } })).toEqual([]);
  });

  it('résume la partie', () => {
    const s = at(2000, {
      products: [product({ name: 'Atlas', score: 8, releaseWeek: weekOf(1974), history: [{ week: 1, units: 500, revenue: 1000, cost: 10, rivals: 0 }] }), product({ id: 'p2', name: 'Orion', score: 9, releaseWeek: weekOf(1980), history: [{ week: 2, units: 100, revenue: 500, cost: 5, rivals: 0 }] })],
      ledger: [{ id: 'move:atelier', week: weekOf(1976), amount: 0, kind: 'dev', label: 'test' }],
    });
    expect(careerSummary(s)).toMatchObject({ firstRelease: 1974, best: { name: 'Orion', score: 9 }, units: 600, revenue: 1500, moves: [{ location: 'atelier', year: 1976 }] });
  });
});
