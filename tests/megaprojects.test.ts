import { describe, expect, it } from 'vitest';
import { MEGAPROJECTS, MILESTONES } from '../src/content/career';
import { GAME_VERSION, START_CASH, WEEKS_PER_YEAR, type LocationId } from '../src/content/hardware';
import { makeSave, validateSave } from '../src/game/save';
import {
  bonus,
  createGame,
  fabOf,
  megaprojectDef,
  megaprojectInstallment,
  megaprojectLock,
  pauseMegaproject,
  resumeMegaproject,
  shortageFactor,
  startMegaproject,
  tick,
  type GameState,
  type Result,
} from '../src/game/engine';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
const EUR = 100;

/** Partie à une date et un lieu donnés, avec de l'argent ajouté au grand livre. */
function world(year: number, location: LocationId, euros: number): GameState {
  const g = createGame();
  const cash = euros * EUR;
  return {
    ...g,
    week: (year - 1970) * WEEKS_PER_YEAR + 1,
    location,
    cash: g.cash + cash,
    ledger: [...g.ledger, { id: 'cadeau', week: 1, amount: cash, kind: 'vente', label: 'test' }],
  };
}
const ticks = (s: GameState, k: number) => {
  let n = s;
  for (let i = 0; i < k; i++) n = ok(tick(n));
  return n;
};
const entries = (s: GameState, id: string) => s.ledger.filter((e) => e.id.endsWith(`chantier-${id}`));

describe('grands chantiers', () => {
  it('décrit 6 chantiers de 3 à 15 Md€ sans bonus de ventes', () => {
    expect(MEGAPROJECTS.map((d) => d.id)).toEqual(['fonderie', 'fondation', 'datacenter', 'labo-ia', 'campus-monumental', 'satellites']);
    for (const d of MEGAPROJECTS) {
      expect(d.cost).toBeGreaterThanOrEqual(3_000_000_000 * EUR);
      expect(d.cost).toBeLessThanOrEqual(15_000_000_000 * EUR);
      for (const e of d.effects ?? []) expect(e.effect).not.toBe('sales');
    }
    for (const id of ['chantier-1', 'chantiers-3', 'chantiers-6']) expect(MILESTONES.some((m) => m.id === id)).toBe(true);
  });

  it('verrouille selon l’année, le lieu et le nombre de chantiers en cours', () => {
    const fonderie = megaprojectDef('fonderie')!;
    expect(megaprojectLock(world(1985, 'usine', 0), fonderie)).toMatch(/1990/);
    expect(megaprojectLock(world(1995, 'atelier', 0), fonderie)).toMatch(/usine/);
    let s = world(2010, 'usine', 50_000_000_000);
    expect(megaprojectLock(s, fonderie)).toBeNull();
    s = ok(startMegaproject(s, 'fonderie'));
    s = ok(startMegaproject(s, 'fondation'));
    expect(megaprojectLock(s, megaprojectDef('datacenter')!)).toMatch(/2 chantiers/);
    expect(startMegaproject(s, 'datacenter').ok).toBe(false);
    expect(startMegaproject(s, 'fonderie').ok).toBe(false);
  });

  it('paie chaque semaine et solde exactement le coût', () => {
    const def = megaprojectDef('fondation')!;
    let s = ok(startMegaproject(world(2001, 'usine', 10_000_000_000), 'fondation'));
    expect(s.megaprojects).toEqual([{ id: 'fondation', paid: 0, status: 'building' }]);
    s = ticks(s, 1);
    expect(s.megaprojects[0].paid).toBe(megaprojectInstallment(def, 0));
    expect(entries(s, 'fondation')).toHaveLength(1);
    expect(entries(s, 'fondation')[0]).toMatchObject({ kind: 'investissement', amount: -megaprojectInstallment(def, 0) });
    s = ticks(s, def.weeks - 1);
    expect(s.megaprojects[0]).toEqual({ id: 'fondation', paid: def.cost, status: 'done' });
    expect(entries(s, 'fondation').reduce((a, e) => a + e.amount, 0)).toBe(-def.cost);
    expect(sum(s)).toBe(s.cash);
    const after = ticks(s, 3);
    expect(entries(after, 'fondation').reduce((a, e) => a + e.amount, 0)).toBe(-def.cost);
  });

  it('met en pause sans dette quand la trésorerie manque', () => {
    let s = ok(startMegaproject(world(2001, 'usine', 0), 'fondation'));
    s = { ...s, cash: 1, ledger: [...s.ledger, { id: 'perte', week: 1, amount: 1 - s.cash, kind: 'charges', label: 'test' }] };
    const n = ticks(s, 1);
    expect(n.megaprojects[0]).toMatchObject({ status: 'paused', paid: 0 });
    expect(entries(n, 'fondation')).toEqual([]);
    expect(n.inbox.find((i) => i.title.includes('Fondation'))?.ref).toBe('chantier:fondation');
    expect(sum(n)).toBe(n.cash);
  });

  it('se met en pause et reprend à la demande', () => {
    let s = ok(startMegaproject(world(2001, 'usine', 10_000_000_000), 'fondation'));
    s = ok(pauseMegaproject(s, 'fondation'));
    const paused = ticks(s, 2);
    expect(paused.megaprojects[0]).toMatchObject({ status: 'paused', paid: 0 });
    expect(pauseMegaproject(paused, 'fondation').ok).toBe(false);
    s = ticks(ok(resumeMegaproject(paused, 'fondation')), 1);
    expect(s.megaprojects[0].status).toBe('building');
    expect(s.megaprojects[0].paid).toBeGreaterThan(0);
  });

  it('applique les effets une fois le chantier terminé', () => {
    const done = (s: GameState, id: string): GameState => ({ ...s, megaprojects: [...s.megaprojects, { id, paid: megaprojectDef(id)!.cost, status: 'done' }] });
    const s = world(2016, 'campus', 0);
    expect(bonus(done(s, 'datacenter'), 'rp') - bonus(s, 'rp')).toBeCloseTo(0.3);
    expect(bonus(done(s, 'labo-ia'), 'dev') - bonus(s, 'dev')).toBeCloseTo(0.25);
    expect(fabOf(done(s, 'fonderie')) / fabOf(s)).toBeCloseTo((1 + bonus(s, 'fab') - 0.1) / (1 + bonus(s, 'fab')));
    const shortage = { ...s, events: [{ id: 'e1', kind: 'shortage' as const, target: 'cpu' as const, value: 0.5, start: 1, end: s.week + 100, title: 'Pénurie' }] };
    const p = { arch: 'pc' as const, parts: ['cpu2', 'ram2', 'mb2'], tune: null };
    expect(shortageFactor(shortage, p)).toBeGreaterThan(1);
    expect(shortageFactor(done(shortage, 'fonderie'), p)).toBe(1);
  });

  it('donne des fans : satellites à la fin, fondation chaque nouvelle année', () => {
    const sat = megaprojectDef('satellites')!;
    let s = ok(startMegaproject(world(2019, 'campus', 30_000_000_000), 'satellites'));
    s = { ...s, megaprojects: [{ id: 'satellites', paid: sat.cost - megaprojectInstallment(sat, 0), status: 'building' }] };
    s = { ...s, cash: s.cash, ledger: [...s.ledger, { id: 'w1:chantier-satellites', week: 1, amount: -(sat.cost - megaprojectInstallment(sat, 0)), kind: 'investissement', label: 'test' }] };
    s = { ...s, cash: sum(s) };
    const before = s.fans;
    s = ticks(s, 1);
    expect(s.megaprojects[0].status).toBe('done');
    expect(s.fans - before).toBeGreaterThanOrEqual(sat.fans!);
    expect(s.milestones.some((m) => m.id === 'chantier-1')).toBe(true);

    const fondation = megaprojectDef('fondation')!;
    let f: GameState = { ...world(2005, 'usine', 0), megaprojects: [{ id: 'fondation', paid: fondation.cost, status: 'done' }] };
    f = { ...f, week: (2006 - 1970) * WEEKS_PER_YEAR };
    const fans0 = f.fans;
    f = ticks(f, 1);
    expect(f.fans - fans0).toBeGreaterThanOrEqual(fondation.yearlyFans!);
  });
});

describe('sauvegarde des chantiers (v17)', () => {
  const save = (s: GameState) => validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
  const building = () => ticks(ok(startMegaproject(world(2001, 'usine', 10_000_000_000), 'fondation')), 3);

  it('relit une partie v16 sans chantier', () => {
    const s = world(2001, 'usine', 0);
    const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    old.version = 16;
    delete old.megaprojects;
    const v = validateSave({ ...makeSave(s, 1), version: 16, world: old });
    expect(v.ok && v.save.world.megaprojects).toEqual([]);
    expect(v.ok && v.save.world.version).toBe(GAME_VERSION);
  });

  it('garde un chantier en cours', () => {
    const s = building();
    const v = save(s);
    expect(v.ok && v.save.world.megaprojects).toEqual(s.megaprojects);
  });

  it('refuse un chantier incohérent', () => {
    const s = building();
    const def = megaprojectDef('fondation')!;
    const bad = (m: GameState['megaprojects']) => save({ ...s, megaprojects: m }).ok;
    expect(bad([{ id: 'pyramide', paid: 0, status: 'building' }])).toBe(false);
    expect(bad([{ ...s.megaprojects[0], paid: def.cost + 1 }])).toBe(false);
    expect(bad([{ ...s.megaprojects[0], status: 'done' }])).toBe(false);
    expect(bad([{ ...s.megaprojects[0], paid: s.megaprojects[0].paid + 1 }])).toBe(false);
    expect(bad([s.megaprojects[0], { id: 'fonderie', paid: 0, status: 'paused' }, { id: 'datacenter', paid: 0, status: 'paused' }])).toBe(false);
    expect(bad([s.megaprojects[0], s.megaprojects[0]])).toBe(false);
  });

  it('reste valide quand les versements sont archivés', () => {
    let s = building();
    s = ticks(s, 3 * WEEKS_PER_YEAR + 10);
    expect(s.ledger.some((e) => e.id === 'archive:chantier-fondation')).toBe(true);
    expect(save(s).ok).toBe(true);
  });
});

it('annonce le versement sans centimes', async () => {
  const { shortEur } = await import('../src/game/engine');
  const r = startMegaproject(world(1995, 'usine', 0), 'fonderie');
  expect(r.ok && r.message).toBe(`Fonderie de puces : chantier lancé. ${shortEur(megaprojectInstallment(megaprojectDef('fonderie')!, 0))} par semaine.`);
});
