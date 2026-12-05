import { describe, expect, it } from 'vitest';
import { LAB, SEGMENTS, SERVER_CURVE } from '../src/content/lab';
import { START_CASH } from '../src/content/tycoon';
import {
  ack,
  buyEquipment,
  confirmStage,
  createTycoon,
  fame,
  freeWeek,
  hostingCapacity,
  kindLock,
  labBusy,
  nextAction,
  productNote,
  productTotals,
  releaseProduct,
  segmentDef,
  segmentLock,
  startProduct,
  startProject,
  weekLedger,
  type Result,
  type TycoonState,
} from '../src/tycoon/engine';
import { makeTycoonSave, validateTycoonSave } from '../src/tycoon/save';

function ok(r: Result): TycoonState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function clear(s: TycoonState): TycoonState {
  let n = s;
  while (n.inbox.length) n = ok(ack(n, n.inbox[0].id));
  return n;
}

const PME_PERFECT: [number, number, number][] = segmentDef('pme').ideal;
const EVEN: [number, number, number] = [2, 2, 2];

/** Développe un produit en trois phases avec la répartition donnée. */
function develop(s: TycoonState, kind: 'server' | 'hosting', seg: (typeof SEGMENTS)[number]['id'], name: string, pts: [number, number, number][]): TycoonState {
  let n = ok(startProduct(s, kind, seg, name));
  const id = n.products[n.products.length - 1].id;
  for (const p of pts) n = clear(ok(confirmStage(n, id, p)));
  return n;
}

function freeWeeks(s: TycoonState, k: number): TycoonState {
  let n = s;
  for (let i = 0; i < k; i++) n = clear(ok(freeWeek(n, 'support')));
  return n;
}

const ledgerSum = (s: TycoonState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);

describe('labo : conception', () => {
  it('démarre vide, seul le mini-serveur PME est ouvert', () => {
    const s = createTycoon();
    expect(s.products).toEqual([]);
    expect(segmentLock(s, segmentDef('pme'))).toBeNull();
    expect(segmentLock(s, segmentDef('stockage'))).toMatch(/Publie d’abord un serveur/);
    expect(kindLock(s, 'hosting')).toMatch(/serveur/);
    expect(startProduct(s, 'hosting', 'sites', 'Vitrine').ok).toBe(false);
  });

  it('refuse une répartition invalide', () => {
    const s = ok(startProduct(createTycoon(), 'server', 'pme', 'Tour 1'));
    const id = s.products[0].id;
    expect(confirmStage(s, id, [3, 3, 1]).ok).toBe(false);
    expect(confirmStage(s, id, [5, 1, 0]).ok).toBe(false);
    expect(confirmStage(s, id, [2, 2]).ok).toBe(false);
  });

  it('une phase coûte une semaine et son budget, une seule fois', () => {
    const s0 = ok(startProduct(createTycoon(), 'server', 'pme', 'Tour 1'));
    const s1 = ok(confirmStage(s0, s0.products[0].id, EVEN));
    expect(s1.week).toBe(2);
    expect(s1.ledger.filter((e) => e.kind === 'labo')).toHaveLength(1);
    expect(s1.ledger.find((e) => e.kind === 'labo')!.amount).toBe(-LAB.stageCost.server);
    expect(s1.products[0].stage).toBe(1);
    expect(ledgerSum(s1)).toBe(s1.cash);
  });

  it('note : 10 si la répartition colle au marché, 7 en répartition égale sur la PME, 4 sur le calcul', () => {
    expect(productNote(segmentDef('pme'), PME_PERFECT)).toBe(10);
    expect(productNote(segmentDef('pme'), [EVEN, EVEN, EVEN])).toBe(7);
    expect(productNote(segmentDef('calcul'), [EVEN, EVEN, EVEN])).toBe(4);
  });

  it('trois phases → prêt, avec une note, des retours et des axes révélés', () => {
    const s = develop(createTycoon(), 'server', 'pme', 'Tour 1', [EVEN, EVEN, EVEN]);
    const p = s.products[0];
    expect(p.status).toBe('ready');
    expect(p.note).toBe(7);
    expect(p.hints).toHaveLength(3);
    expect(p.hints[0]).toMatch(/Conception/);
    expect(s.known.pme?.length).toBeGreaterThan(0);
    expect(nextAction(s).kind).toBe('lab');
  });

  it('un seul chantier à la fois : pas de projet client pendant le labo', () => {
    const s = ok(startProduct(createTycoon(), 'server', 'pme', 'Tour 1'));
    expect(labBusy(s)).toMatch(/déjà en cours/);
    expect(startProject(s, 'docks', 'Docks', 'standard').ok).toBe(false);
    const p = ok(startProject(createTycoon(), 'docks', 'Docks', 'standard'));
    expect(startProduct(p, 'server', 'pme', 'Tour').ok).toBe(false);
  });
});

describe('labo : publication et ventes', () => {
  it('les ventes montent puis baissent, sans double comptage, puis le serveur est retiré', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', PME_PERFECT);
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    s = freeWeeks(s, SERVER_CURVE.length + 2);
    const p = s.products[0];
    expect(p.status).toBe('retired');
    expect(p.history).toHaveLength(SERVER_CURVE.length);
    const units = p.history.map((h) => h.units);
    const peak = units.indexOf(Math.max(...units));
    expect(peak).toBeGreaterThan(0);
    expect(units[units.length - 1]).toBeLessThan(units[peak]);
    const t = productTotals(p);
    expect(t.units).toBeGreaterThan(20);
    expect(t.profit).toBe(t.units * (segmentDef('pme').price - segmentDef('pme').cost));
    expect(new Set(s.ledger.map((e) => e.id)).size).toBe(s.ledger.length);
    expect(ledgerSum(s)).toBe(s.cash);
  });

  it('un meilleur produit vend plus ; le prix bas vend plus d’unités que le premium', () => {
    const sell = (pts: [number, number, number][], price: 'bas' | 'juste' | 'premium') => {
      let s = develop(createTycoon(), 'server', 'pme', 'Tour', pts);
      s = ok(releaseProduct(s, s.products[0].id, price));
      return productTotals(freeWeeks(s, 8).products[0]).units;
    };
    expect(sell(PME_PERFECT, 'juste')).toBeGreaterThan(sell([EVEN, EVEN, EVEN], 'juste'));
    expect(sell(PME_PERFECT, 'bas')).toBeGreaterThan(sell(PME_PERFECT, 'premium'));
  });

  it('publier un serveur débloque l’hébergement et le stockage ; une note de 7 débloque le calcul', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', [EVEN, EVEN, EVEN]);
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    expect(kindLock(s, 'hosting')).toBeNull();
    expect(segmentLock(s, segmentDef('stockage'))).toBeNull();
    expect(segmentLock(s, segmentDef('calcul'))).toBeNull();
    expect(segmentLock(s, segmentDef('sauvegarde'))).not.toBeNull();
    expect(fame(s)).toBeCloseTo(1.1);
  });

  it('hébergement : sans machine, la demande est perdue ; avec des machines, les abonnés paient chaque semaine', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', PME_PERFECT);
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    const ideal = segmentDef('sites').ideal;
    s = develop(s, 'hosting', 'sites', 'Vitrine', ideal);
    const h = s.products[1].id;
    s = ok(releaseProduct(s, h, 'juste'));
    expect(hostingCapacity(s)).toBe(0);
    let a = freeWeeks(s, 4);
    let hp = a.products[1];
    expect(hp.subs).toBe(0);
    expect(hp.history.reduce((x, w) => x + w.missed, 0)).toBeGreaterThan(0);
    s = ok(buyEquipment(s, 'host', 'A1'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    a = freeWeeks(s, 6);
    hp = a.products[1];
    expect(hp.subs).toBeGreaterThan(0);
    expect(hp.subs).toBeLessThanOrEqual(hostingCapacity(a));
    expect(a.ledger.filter((e) => e.kind === 'hebergement').length).toBeGreaterThan(0);
    expect(ledgerSum(a)).toBe(a.cash);
  });

  it('historique de trésorerie par semaine cohérent avec la caisse', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', PME_PERFECT);
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    s = freeWeeks(s, 5);
    const h = weekLedger(s);
    expect(h).toHaveLength(s.week - 1);
    expect(h[h.length - 1].cash).toBe(s.cash);
  });
});

describe('labo : sauvegarde', () => {
  it('relit une partie avec un produit en vente', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', PME_PERFECT);
    s = freeWeeks(ok(releaseProduct(s, s.products[0].id, 'juste')), 3);
    const v = validateTycoonSave(JSON.parse(JSON.stringify(makeTycoonSave(s, 1))));
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.save.world.products[0].history).toHaveLength(3);
  });

  it('migre une partie de la version 2 sans rien perdre', () => {
    const s = freeWeeks(createTycoon(), 2);
    const old = JSON.parse(JSON.stringify(makeTycoonSave(s, 1)));
    old.version = 2;
    old.world.version = 2;
    delete old.world.products;
    delete old.world.known;
    const v = validateTycoonSave(old);
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.save.world.products).toEqual([]);
      expect(v.save.world.cash).toBe(s.cash);
      expect(v.save.world.week).toBe(3);
    }
  });

  it('refuse une semaine de ventes comptée deux fois', () => {
    let s = develop(createTycoon(), 'server', 'pme', 'Tour 1', PME_PERFECT);
    s = freeWeeks(ok(releaseProduct(s, s.products[0].id, 'juste')), 2);
    const bad = JSON.parse(JSON.stringify(makeTycoonSave(s, 1)));
    bad.world.products[0].history.push(bad.world.products[0].history[0]);
    expect(validateTycoonSave(bad).ok).toBe(false);
  });
});
