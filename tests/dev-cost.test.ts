import { describe, expect, it } from 'vitest';
import { ARCHS, DEV_COST, WEEKS_PER_YEAR } from '../src/content/hardware';
import { archDef, bankrupt, createGame, devCostAt, launchCost, startProduct, type GameState } from '../src/game/engine';

const EUR = 100;
const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;
const game = (year: number, cash: number): GameState => {
  const g = createGame();
  return { ...g, week: weekOf(year), cash, archs: ['calc', 'pc'] };
};

describe('coût de développement selon l’époque', () => {
  it('reste celui d’origine jusqu’en 1985, puis monte jusqu’à ×25 en 2015', () => {
    const pc = archDef('pc');
    expect(DEV_COST).toEqual({ from: 1985, to: 2015, max: 25 });
    expect(devCostAt(pc, 1970)).toBe(300_000 * EUR);
    expect(devCostAt(pc, 1985)).toBe(300_000 * EUR);
    expect(devCostAt(pc, 2000)).toBe(1_500_000 * EUR);
    expect(devCostAt(pc, 2015)).toBe(7_500_000 * EUR);
    expect(devCostAt(pc, 2060)).toBe(7_500_000 * EUR);
    expect(devCostAt(archDef('console'), 2015)).toBe(50_000_000 * EUR);
  });

  it('ne baisse jamais et s’arrondit à deux chiffres significatifs', () => {
    for (const a of ARCHS) {
      let previous = 0;
      for (let y = 1970; y <= 2030; y++) {
        const euros = devCostAt(a, y) / EUR;
        expect(euros).toBeGreaterThanOrEqual(previous);
        expect(Number(euros.toPrecision(2))).toBe(euros);
        previous = euros;
      }
    }
  });

  it('fait payer le coût de l’année au lancement, une seule fois', () => {
    const s = game(2015, 10_000_000 * EUR);
    expect(launchCost(s, 'pc')).toBe(7_500_000 * EUR);
    const r = startProduct(s, 'pc', 'bureau', 'Atlas');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.cash).toBe(2_500_000 * EUR);
    expect(r.state.ledger.filter((e) => e.kind === 'dev').map((e) => e.amount)).toEqual([-7_500_000 * EUR]);
    // L'année suivante, le produit déjà lancé garde le coût payé.
    expect({ ...r.state, week: weekOf(2016) }.ledger.filter((e) => e.kind === 'dev')).toHaveLength(1);
  });

  it('refuse avec le montant manquant de l’année', () => {
    const r = startProduct(game(2015, 7_000_000 * EUR), 'pc', 'bureau', 'Atlas');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.replace(/\s/g, ' ')).toContain('Il manque 500 000 €');
    expect(startProduct(game(1985, 7_000_000 * EUR), 'pc', 'bureau', 'Atlas').ok).toBe(true);
  });

  it('juge la faillite avec le coût de l’année', () => {
    // 1 M€ suffit pour une calculatrice en 1985 (0,15 M€), plus en 2015 (3,8 M€).
    expect(bankrupt({ ...game(1985, 1_000_000 * EUR), contracts: [] })).toBe(false);
    expect(bankrupt({ ...game(2015, 1_000_000 * EUR), contracts: [] })).toBe(true);
    expect(bankrupt({ ...game(2015, 4_000_000 * EUR), contracts: [] })).toBe(false);
  });
});
