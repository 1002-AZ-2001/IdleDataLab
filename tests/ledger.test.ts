import { afterEach, describe, expect, it } from 'vitest';
import { GAME_VERSION, LEDGER, START_CASH, WEEKS_PER_YEAR } from '../src/content/hardware';
import { MILESTONES } from '../src/content/career';
import {
  ack,
  archiveLedger,
  chooseHardware,
  chooseStyle,
  createGame,
  devProducts,
  ignoreFlaw,
  incomeSources,
  lastWeekNet,
  milestoneProgress,
  prefillHardware,
  prefillStyle,
  productExpenses,
  releaseProduct,
  startProduct,
  tick,
  weekLedger,
  type GameState,
  type Result,
} from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const tryDo = (s: GameState, r: Result) => (r.ok ? r.state : s);
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
const roundTrip = (s: GameState) => validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));

/** Carrière simple et reproductible : une calculatrice après l'autre, au prix juste. */
function career(weeks: number): GameState {
  let s = createGame();
  let k = 0;
  for (let w = 0; w < weeks; w++) {
    for (const i of s.inbox) {
      if (i.kind === 'review') s = ok(releaseProduct(s, i.ref!, 'juste'));
      else if (i.kind === 'recall') s = tryDo(s, ignoreFlaw(s, i.ref!));
      else s = tryDo(s, ack(s, i.id));
    }
    if (devProducts(s).length === 0) s = tryDo(s, startProduct(s, 'calc', 'bureau', `Calc ${++k}`));
    for (const p of s.products) {
      if (p.status === 'needHardware') {
        const h = prefillHardware(s, p);
        s = ok(chooseHardware(s, p.id, h.parts, h.tune));
      } else if (p.status === 'needStyle') s = ok(chooseStyle(s, p.id, prefillStyle(s, p)));
    }
    s = ok(tick(s));
  }
  return s;
}

const WEEKLY = /^(.+:w\d+:(vente|fab)|w\d+:(charges|salaires|entretien|logistique)|(filiales|brevets):\d+)$/;
const keep = LEDGER.keep;
afterEach(() => {
  LEDGER.keep = keep;
});

describe('grand livre archivé', () => {
  it('garde 2 ans de détail et archive le reste', () => {
    const s = career(5 * WEEKS_PER_YEAR);
    expect(LEDGER.keep).toBe(2 * WEEKS_PER_YEAR);
    expect(s.ledgerCut).toBeGreaterThan(1);
    expect(s.ledgerCut).toBeLessThanOrEqual(s.week - LEDGER.keep);
    expect(s.ledger.filter((e) => WEEKLY.test(e.id) && e.week < s.ledgerCut)).toEqual([]);
    expect(s.ledger.some((e) => e.id.endsWith(':archive:vente'))).toBe(true);
    expect(sum(s)).toBe(s.cash);
  });

  it('archiver ne change aucune statistique', () => {
    LEDGER.keep = 100_000;
    const s = career(4 * WEEKS_PER_YEAR + 10);
    expect(s.ledgerCut).toBe(1);
    LEDGER.keep = keep;
    const a = structuredClone(s);
    archiveLedger(a);
    expect(a.ledgerCut).toBe(s.week - keep);
    expect(a.ledger.length).toBeLessThan(s.ledger.length * 0.6);
    expect(sum(a)).toBe(a.cash);
    expect(weekLedger(a, 32)).toEqual(weekLedger(s, 32));
    expect(incomeSources(a)).toEqual(incomeSources(s));
    expect(lastWeekNet(a)).toBe(lastWeekNet(s));
    expect(productExpenses(a)).toEqual(productExpenses(s));
    for (const m of MILESTONES) expect(milestoneProgress(a, m.id)).toEqual(milestoneProgress(s, m.id));
    // Un second passage plus tard cumule les anciennes archives sans rien perdre.
    const b = structuredClone(a);
    b.week += WEEKS_PER_YEAR;
    archiveLedger(b);
    expect(sum(b)).toBe(b.cash);
    const ids = new Set(b.ledger.map((e) => e.id));
    for (const e of a.ledger) if (e.id.includes('archive:')) expect(ids.has(e.id)).toBe(true);
    expect(b.ledger.filter((e) => WEEKLY.test(e.id) && e.week < b.ledgerCut)).toEqual([]);
    expect(new Set(b.ledger.map((e) => e.id)).size).toBe(b.ledger.length);
  });

  it('la sauvegarde archivée reste valide', () => {
    const s = career(4 * WEEKS_PER_YEAR);
    const v = roundTrip(s);
    expect(v.ok && v.save.world.ledgerCut).toBe(s.ledgerCut);
  });

  it('archive les commissions des plateformes', () => {
    const week = LEDGER.keep + 50;
    const ledger = [1, 2, 3].map((w) => ({ id: `plateformes:${w}`, week: w, amount: 500, kind: 'vente' as const, label: 'Commissions' }));
    const s = { ...createGame(), week, ledger, cash: START_CASH + 1500 };
    archiveLedger(s);
    expect(s.ledger).toEqual([expect.objectContaining({ id: 'archive:plateformes', amount: 1500, label: 'Commissions (archives)' })]);
    expect(sum(s)).toBe(s.cash);
  });

  it('refuse une archive de ventes trafiquée', () => {
    const s = career(4 * WEEKS_PER_YEAR);
    const bad = structuredClone(s);
    bad.ledger = bad.ledger.map((e) => (e.id.endsWith(':archive:vente') ? { ...e, amount: e.amount + 1 } : e));
    bad.cash += bad.ledger.filter((e) => e.id.endsWith(':archive:vente')).length;
    expect(roundTrip(bad)).toEqual({ ok: false, error: 'Les ventes ne correspondent pas au grand livre' });
  });

  it('refuse une vente détaillée antérieure à l’archive', () => {
    const s = career(4 * WEEKS_PER_YEAR);
    const bad = structuredClone(s);
    bad.ledgerCut += 1;
    expect(roundTrip(bad).ok).toBe(false);
  });

  it('relit une sauvegarde v15 et archive au changement d’année suivant', () => {
    LEDGER.keep = 100_000;
    const s = career(3 * WEEKS_PER_YEAR + 40);
    LEDGER.keep = keep;
    const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    old.version = 15;
    delete old.ledgerCut;
    const v = validateSave({ ...makeSave(s, 1), version: 15, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world).toMatchObject({ version: GAME_VERSION, ledgerCut: 1, cash: s.cash });
    let n = v.save.world;
    for (let i = 0; i < 10; i++) n = ok(tick(n));
    expect(n.ledgerCut).toBeGreaterThan(1);
    expect(sum(n)).toBe(n.cash);
    expect(roundTrip(n).ok).toBe(true);
  });

  it('réduit le grand livre', () => {
    const s = career(10 * WEEKS_PER_YEAR);
    expect(s.ledger.length).toBeLessThan(2_000);
  });
});
