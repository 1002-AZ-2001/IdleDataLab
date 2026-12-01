import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { at, SATURDAY, SCENARIO, SUNDAY } from '../src/content/scenario';
import { advanceTo } from '../src/game/engine';
import { absenceReport } from '../src/game/forecast';
import type { GameState } from '../src/game/types';
import { loadSave, openDb, writeSave } from '../src/storage/idb';
import { resumeSave, targetGameTime } from '../src/storage/resume';
import { makeSave, parseImport, serializeSave, validateSave } from '../src/storage/schema';
import { releaseLease, tryLease, type KeyValueStore } from '../src/storage/writerLock';
import { nightStrategy, saturatedStrategy, upgradeStrategy } from './helpers';

const END = SCENARIO.durationMin;
const MS = SCENARIO.realMsPerGameMinute;

/** Compare deux valeurs en tolérant un écart numérique minime. */
function expectClose(a: unknown, b: unknown, path = 'état', tol = 1e-6): void {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > tol) throw new Error(`${path} : ${a} ≠ ${b}`);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    expect(a.length, `${path}.length`).toBe(b.length);
    a.forEach((x, i) => expectClose(x, b[i], `${path}[${i}]`, tol));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).sort();
    expect(ka, path).toEqual(Object.keys(b).sort());
    for (const k of ka) expectClose((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`, tol);
    return;
  }
  expect(a, path).toEqual(b);
}

/** Données métier, sans l'historique technique. */
function business(s: GameState) {
  return {
    time: s.time,
    finished: s.finished,
    money: s.money,
    linkMbps: s.linkMbps,
    rack: s.rack,
    inventory: s.inventory,
    contracts: s.contracts,
    ledger: s.ledger,
    stats: s.stats,
    journal: s.journal.map(({ t, kind, client, text, amount }) => ({ t, kind, client, text, amount })),
  };
}

/** Générateur pseudo-aléatoire déterministe. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

describe('Équivalence temporelle', () => {
  for (const [name, make] of [
    ['nuit', nightStrategy],
    ['investissement', upgradeStrategy],
    ['saturée', saturatedStrategy],
  ] as const) {
    it(`stratégie ${name} : découpage arbitraire = avance unique`, () => {
      const start = make();
      const once = advanceTo(start, END);
      for (const seed of [1, 7, 42]) {
        const rand = rng(seed);
        let s = start;
        let t = 0;
        while (t < END) {
          t = Math.min(END, t + rand() * 97 + 0.0001);
          s = advanceTo(s, t);
        }
        expectClose(business(s), business(once));
        expectClose(s.history, once.history);
        expect(Math.round(s.money * 100)).toBe(Math.round(once.money * 100));
      }
    });
  }

  it('partie continue, par sauts, ou après fermeture : même état métier', () => {
    const start = nightStrategy();
    const anchor0 = { real: 1_000_000, game: 0 };
    // Continu : une mise à jour par seconde réelle sur tout le week-end.
    let cont = start;
    for (let t = 1; t <= END; t++) cont = advanceTo(cont, t);
    // Par sauts : quelques avances manuelles.
    let jumps = start;
    for (const t of [at(SATURDAY, 20), at(SATURDAY, 22), at(SUNDAY, 4), END]) jumps = advanceTo(jumps, t);
    // Fermeture : sauvegarde, onglet fermé 10 h réelles, réouverture, puis encore fermé.
    let save = makeSave(start, anchor0);
    let now = anchor0.real + 10 * 3600 * 1000;
    let r = resumeSave(save, now, MS);
    save = makeSave(r.world, r.anchor);
    now += 48 * 3600 * 1000;
    r = resumeSave(save, now, MS);
    const closed = r.world;

    expectClose(business(jumps), business(cont));
    expectClose(business(closed), business(cont));
    expect(closed.time).toBe(END);
  });
});

describe('Reprise', () => {
  it("une réouverture immédiate ne redéclenche aucun paiement et ne prolonge pas le scénario", () => {
    const anchor = { real: 5_000_000, game: 0 };
    const now = anchor.real + 40 * 60 * 1000; // 40 min réelles → 40 h de jeu
    const first = resumeSave(makeSave(nightStrategy(), anchor), now, MS);
    const save = makeSave(first.world, first.anchor);
    const again = resumeSave(save, now, MS);
    const again2 = resumeSave(makeSave(again.world, again.anchor), now + 1, MS);
    expect(again.world).toEqual(first.world);
    expect(again2.world.ledger.revenue.backup).toBe(110);
    expect(again2.world.ledger.revenue.tournamentBonus).toBe(80);
    expect(again2.world.journal.filter((e) => e.kind === 'tournament-won')).toHaveLength(1);
  });

  it('borne la simulation à lundi 07:00 et ignore une durée réelle négative', () => {
    const w = nightStrategy();
    expect(targetGameTime(w, { real: 1000, game: 0 }, 1000 + 999 * 3600 * 1000)).toBe(END);
    expect(targetGameTime(w, { real: 10_000, game: 0 }, 5_000)).toBe(0);
    const later = advanceTo(w, 100);
    expect(targetGameTime(later, { real: 10_000, game: 100 }, 1_000)).toBe(100);
  });

  it("deux onglets qui reprennent la même sauvegarde ne doublent aucune prime", () => {
    const anchor = { real: 1_000, game: 0 };
    const save = makeSave(upgradeStrategy(), anchor);
    const now = anchor.real + 30 * 3600 * 1000;
    const tabA = resumeSave(save, now, MS);
    const tabB = resumeSave(save, now + 500, MS);
    // B écrit après A : sa reprise part de l'état de A.
    const tabB2 = resumeSave(makeSave(tabA.world, tabA.anchor), now + 500, MS);
    for (const w of [tabA.world, tabB.world, tabB2.world]) {
      expect(w.ledger.revenue.tournamentBonus).toBe(80);
      expect(w.ledger.revenue.backup).toBe(110);
      expect(w.ledger.upgrades).toBe(100);
    }
    expectClose(business(tabB.world), business(tabB2.world));
  });

  it('le bail localStorage n’admet qu’un rédacteur à la fois', () => {
    const map = new Map<string, string>();
    const store: KeyValueStore = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
    expect(tryLease(store, 'A', 0)).toBe(true);
    expect(tryLease(store, 'B', 1000)).toBe(false);
    expect(tryLease(store, 'A', 2000)).toBe(true);
    expect(tryLease(store, 'B', 7000)).toBe(false);
    expect(tryLease(store, 'B', 9000)).toBe(true); // bail de A expiré
    releaseLease(store, 'A');
    expect(tryLease(store, 'A', 9500)).toBe(false);
    releaseLease(store, 'B');
    expect(tryLease(store, 'A', 9600)).toBe(true);
  });

  it("le récit d'absence vient du journal réel", () => {
    const before = advanceTo(nightStrategy(), at(SATURDAY, 19));
    const after = advanceTo(before, at(SUNDAY, 8));
    const rep = absenceReport(before, after);
    const text = rep.sentences.join(' ');
    expect(text).toMatch(/^Pendant ton absence, /);
    expect(text).toMatch(/le NAS a livré les 378 Go à 04 h/i);
    expect(text).toContain('La prime du tournoi est acquise');
    expect(rep.revenue).toBeCloseTo(after.ledger.revenue.gaming - before.ledger.revenue.gaming + 80 + 110, 9);
    expect(rep.profitDelta).toBeCloseTo(rep.revenue - rep.expenses, 12);
  });
});

describe('Export, import et IndexedDB', () => {
  it('export puis import restitue la même partie', () => {
    const w = advanceTo(nightStrategy(), 1234.5);
    const save = makeSave(w, { real: 42, game: w.time });
    const parsed = parseImport(serializeSave(save));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.save).toEqual(save);
  });

  it('rejette les fichiers invalides', () => {
    const w = nightStrategy();
    const good = makeSave(w, { real: 1, game: 0 });
    const cases: unknown[] = [
      null,
      { format: 'autre' },
      { ...good, version: 99 },
      { ...good, simTime: 5 },
      { ...good, world: { ...w, money: 'beaucoup' } },
      { ...good, world: { ...w, rack: [...w.rack, { uid: 'z', model: 'nas', startU: 11, on: true }] } },
      { ...good, world: { ...w, time: END + 1 }, simTime: END + 1 },
    ];
    for (const c of cases) expect(validateSave(c).ok).toBe(false);
    expect(parseImport('{pas du json').ok).toBe(false);
  });

  it('un import invalide préserve la partie enregistrée', async () => {
    const db = await openDb();
    const w = advanceTo(nightStrategy(), 600);
    const save = makeSave(w, { real: 10, game: 600 });
    await writeSave(db, save);
    // Simule le flux d'import de l'interface : on ne remplace que si la validation réussit.
    const imported = parseImport('{"format":"idledatalab-save","version":1,"world":{}}');
    expect(imported.ok).toBe(false);
    if (imported.ok) await writeSave(db, imported.save);
    const loaded = await loadSave(db);
    expect(loaded.kind).toBe('ok');
    if (loaded.kind === 'ok') expect(loaded.save).toEqual(save);
    db.close();
  });
});
