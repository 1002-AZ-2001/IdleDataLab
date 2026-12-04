import { describe, expect, it } from 'vitest';
import { START_CASH, WEEKLY } from '../src/content/tycoon';
import {
  ack,
  briefsLostByFreeWeek,
  buyEquipment,
  confirmInstall,
  confirmPrep,
  confirmTest,
  createOffer,
  createTycoon,
  declineProject,
  freeWeek,
  hireRecruit,
  launchEvent,
  measure,
  moveEquipment,
  nextAction,
  physicalCapacity,
  planKey,
  quotePlan,
  runTest,
  seasonReport,
  setRecruitPost,
  startProject,
  testValid,
  type Result,
  type TycoonState,
} from '../src/tycoon/engine';
import { makeTycoonSave, validateTycoonSave } from '../src/tycoon/save';

function ok(r: Result): TycoonState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function clearInbox(s: TycoonState): TycoonState {
  let n = s;
  while (n.inbox.length) n = ok(ack(n, n.inbox[0].id));
  return n;
}

type Docks = { quote: 'standard' | 'continuity'; cap: number; plan: 'compact' | 'secours'; test: 'load' | 'failover' };

function playDocks(o: Docks, s0 = createTycoon()): TycoonState {
  let s = ok(startProject(s0, 'docks', 'Live Docks', o.quote));
  s = ok(confirmPrep(s, 'docks', o.cap));
  s = ok(confirmInstall(s, 'docks', o.plan));
  s = ok(confirmTest(s, 'docks', o.test));
  expect(s.week).toBe(4);
  return ok(launchEvent(s, 'docks'));
}

const docks = (s: TycoonState) => s.projects.find((p) => p.id === 'docks')!;

describe('Tycoon v2 · premier projet', () => {
  it('calcul de contrôle : acompte puis matériel secouru', () => {
    let s = createTycoon();
    expect(s.cash).toBe(START_CASH);
    s = ok(startProject(s, 'docks', 'Live', 'continuity'));
    expect(s.cash).toBe(972_000);
    expect(quotePlan(s, 'docks', 'secours').price).toBe(330_000);
    expect(quotePlan(s, 'docks', 'compact').price).toBe(120_000);
    s = ok(confirmPrep(s, 'docks', 1));
    s = ok(confirmInstall(s, 'docks', 'secours'));
    const material = s.ledger.filter((e) => e.kind === 'achat').reduce((a, e) => a + e.amount, 0);
    expect(972_000 + material).toBe(642_000);
  });

  it('parcours A : 3 Capacité, Compact, essai de charge → 7/10', () => {
    const s = playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' });
    const p = docks(s);
    expect(p.prepared).toBe(7);
    expect(p.checks).toBe(0);
    expect(p.outcome!.note).toBe(7);
    expect(p.outcome!.verdict).toBe('reussi');
    expect(p.status).toBe('delivered');
    expect(s.ledger.find((e) => e.id === 'docks:solde')!.amount).toBe(180_000);
    expect(p.outcome!.net).toBe(300_000 - 120_000);
    expect(p.outcome!.hint).toMatch(/Finition faible/);
  });

  it('parcours B : 1 Capacité, Avec secours, essai de reprise → 10/10 et référence', () => {
    const s = playDocks({ quote: 'continuity', cap: 1, plan: 'secours', test: 'failover' });
    const p = docks(s);
    expect(p.prepared).toBe(4);
    expect(p.checks).toBe(3);
    expect(p.outcome!.note).toBe(10);
    expect(p.outcome!.results.every((r) => r.ok)).toBe(true);
    expect(s.ledger.find((e) => e.id === 'docks:solde')!.amount).toBe(258_000);
    expect(s.refs).toContain('continuite');
    expect(s.research).toBe('available');
  });

  it('continuité sans essai de reprise : repli payé au standard (1 280 €)', () => {
    const s = playDocks({ quote: 'continuity', cap: 1, plan: 'secours', test: 'load' });
    const p = docks(s);
    expect(p.outcome!.verdict).toBe('partiel');
    expect(s.ledger.find((e) => e.id === 'docks:solde')!.amount).toBe(128_000);
    expect(p.outcome!.hint).toMatch(/bascule/);
  });

  it('continuité en Compact : un hôte sur B aurait sauvé le direct', () => {
    const s = playDocks({ quote: 'continuity', cap: 3, plan: 'compact', test: 'load' });
    expect(docks(s).outcome!.hint).toMatch(/circuit B/);
  });

  it('piège : 0 Capacité sans essai de charge → 3 unités pour 4, correction', () => {
    const s = playDocks({ quote: 'standard', cap: 0, plan: 'compact', test: 'failover' });
    const p = docks(s);
    expect(p.status).toBe('correction');
    expect(p.outcome!.note).toBeLessThan(4);
    expect(p.outcome!.hint).toMatch(/Il manquait 1 unité/);
    expect(s.ledger.some((e) => e.id === 'docks:solde')).toBe(false);
  });

  it('correction en semaine libre : +2 puis solde rattrapé', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 0, plan: 'compact', test: 'failover' }));
    s = clearInbox(ok(freeWeek(s, 'correction')));
    const p = docks(s);
    expect(p.status).toBe('delivered');
    expect(p.outcome!.verdict).toBe('rattrape');
    expect(s.ledger.find((e) => e.id === 'docks:solde')!.amount).toBe(180_000);
  });

  it('correction ignorée : solde perdu à l’échéance', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 0, plan: 'compact', test: 'failover' }));
    s = clearInbox(ok(freeWeek(s, 'support')));
    s = clearInbox(ok(freeWeek(s, 'support')));
    expect(docks(s).status).toBe('failed');
  });

  it('chaque phase consomme exactement une semaine et facture les charges une fois', () => {
    let s = ok(startProject(createTycoon(), 'docks', 'X', 'standard'));
    expect(s.week).toBe(1);
    s = ok(confirmPrep(s, 'docks', 2));
    expect(s.week).toBe(2);
    expect(s.ledger.filter((e) => e.id === 'w1:charges')).toHaveLength(1);
    expect(s.ledger.find((e) => e.id === 'w1:charges')!.amount).toBe(-WEEKLY.base);
    expect(confirmPrep(s, 'docks', 2).ok).toBe(false);
    expect(launchEvent(s, 'docks').ok).toBe(false);
  });

  it('un seul projet à la fois et nom obligatoire', () => {
    const s = createTycoon();
    expect(startProject(s, 'docks', '  ', 'standard').ok).toBe(false);
    const a = ok(startProject(s, 'docks', 'A', 'standard'));
    expect(startProject(a, 'docks', 'B', 'standard').ok).toBe(false);
  });

  it('bouton contextuel : projet puis bilan', () => {
    let s = createTycoon();
    expect(nextAction(s).kind).toBe('brief');
    s = ok(startProject(s, 'docks', 'X', 'standard'));
    expect(nextAction(s).kind).toBe('phase');
    s = playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' });
    expect(nextAction(s).kind).toBe('bilan');
    expect(nextAction(clearInbox(s)).kind).toBe('brief');
    expect(nextAction(ok(startProject(clearInbox(s), 'nuit', 'N', 'jour'))).kind).toBe('phase');
  });
});

describe('Tycoon v2 · essais et plan', () => {
  it('deux hôtes sur A : la coupure de A emporte tout', () => {
    let s = ok(startProject(createTycoon(), 'docks', 'X', 'continuity'));
    s = ok(confirmPrep(s, 'docks', 1));
    s = ok(confirmInstall(s, 'docks', 'secours'));
    const standby = docks(s).equipIds[1];
    s = ok(moveEquipment(s, standby, 'A1'));
    const m = measure(s, 'docks');
    expect(m.cut).toBe(0);
    expect(m.normal).toBe(4);
  });

  it('essai isolé : aucun effet sur la semaine ni la caisse', () => {
    let s = ok(startProject(createTycoon(), 'docks', 'X', 'continuity'));
    s = ok(confirmPrep(s, 'docks', 1));
    s = ok(confirmInstall(s, 'docks', 'secours'));
    const before = JSON.stringify(s);
    const { result } = runTest(s, 'docks', 'failover');
    expect(result.ok).toBe(true);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('déplacer une machine invalide l’essai de reprise', () => {
    let s = ok(startProject(createTycoon(), 'docks', 'X', 'continuity'));
    s = ok(confirmPrep(s, 'docks', 1));
    s = ok(confirmInstall(s, 'docks', 'secours'));
    s = ok(confirmTest(s, 'docks', 'failover'));
    expect(testValid(s, 'docks')).toBe(true);
    const key = planKey(s, 'docks');
    const standby = docks(s).equipIds[1];
    s = ok(moveEquipment(s, standby, 'A1'));
    expect(planKey(s, 'docks')).not.toBe(key);
    expect(testValid(s, 'docks')).toBe(false);
    expect(measure(s, 'docks').cut).toBe(0);
  });

  it('compteur Capacité : physique, avec secours = min(A, B)', () => {
    let s = ok(startProject(createTycoon(), 'docks', 'X', 'continuity'));
    s = ok(confirmPrep(s, 'docks', 1));
    s = ok(confirmInstall(s, 'docks', 'secours'));
    expect(physicalCapacity(s, 'docks')).toBe(6);
  });

  it('réutilise le matériel existant au lieu de racheter', () => {
    let s = ok(buyEquipment(createTycoon(), 'host', 'A1'));
    s = ok(startProject(s, 'docks', 'X', 'standard'));
    expect(quotePlan(s, 'docks', 'compact').price).toBe(0);
  });
});

describe('Tycoon v2 · sauvegarde', () => {
  it('rechargement sans double paiement', () => {
    const s = playDocks({ quote: 'continuity', cap: 1, plan: 'secours', test: 'failover' });
    const v = validateTycoonSave(JSON.parse(JSON.stringify(makeTycoonSave(s, 1))));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const re = v.save.world;
    expect(re.cash).toBe(s.cash);
    // Rejouer la recette après rechargement est refusé : la semaine est passée.
    expect(launchEvent(re, 'docks').ok).toBe(false);
    expect(re.ledger.filter((e) => e.id === 'docks:solde')).toHaveLength(1);
  });

  it('refuse une trésorerie trafiquée, une écriture en double, une semaine comptée deux fois', () => {
    const s = playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' });
    const a = structuredClone(s);
    a.cash += 1;
    expect(validateTycoonSave(makeTycoonSave(a, 1)).ok).toBe(false);
    const b = structuredClone(s);
    b.ledger.push({ ...b.ledger.find((e) => e.id === 'docks:solde')! });
    b.cash += b.ledger.at(-1)!.amount;
    expect(validateTycoonSave(makeTycoonSave(b, 1)).ok).toBe(false);
    const c = structuredClone(s);
    c.weeks.push({ ...c.weeks[0] });
    expect(validateTycoonSave(makeTycoonSave(c, 1)).ok).toBe(false);
  });

  it('refuse une sauvegarde v1', () => {
    const v1 = { format: 'idledatalab-tycoon', version: 1, savedAt: 1, world: {} };
    const v = validateTycoonSave(v1);
    expect(v.ok).toBe(false);
  });
});

describe('Tycoon v2 · bande de nuit', () => {
  function toNight(): TycoonState {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    while (s.week < 5) s = clearInbox(ok(freeWeek(s, 'support')));
    expect(s.projects.find((p) => p.id === 'nuit')!.status).toBe('brief');
    return s;
  }

  it('copie distincte + essai de restauration : express tenu', () => {
    let s = toNight();
    s = ok(startProject(s, 'nuit', 'Nuit', 'express'));
    s = ok(confirmPrep(s, 'nuit', 1));
    s = ok(confirmInstall(s, 'nuit', 'copie'));
    s = ok(confirmTest(s, 'nuit', 'restore'));
    s = ok(launchEvent(s, 'nuit'));
    const p = s.projects.find((x) => x.id === 'nuit')!;
    expect(p.outcome!.facts.join(' ')).toMatch(/1 h 30/);
    expect(p.outcome!.verdict).toBe('reussi');
    expect(p.outcome!.note).toBe(10);
    expect(s.refs).toContain('restauration');
  });

  it('réplique : rien ne revient, correction et piste explicite', () => {
    let s = toNight();
    s = ok(startProject(s, 'nuit', 'Nuit', 'jour'));
    s = ok(confirmPrep(s, 'nuit', 1));
    const q = quotePlan(s, 'nuit', 'replique');
    expect(q.items.find((i) => i.kind === 'host')!.reuse).not.toBeNull();
    s = ok(confirmInstall(s, 'nuit', 'replique'));
    s = ok(confirmTest(s, 'nuit', 'load'));
    s = ok(launchEvent(s, 'nuit'));
    const p = s.projects.find((x) => x.id === 'nuit')!;
    expect(p.outcome!.verdict).toBe('correction');
    expect(p.outcome!.hint).toMatch(/réplique inutilisable/);
  });
});

describe('Tycoon v2 · catalogue et saison', () => {
  it('cohortes : associations à 90 €, organisateurs exigent continuité + référence', () => {
    let s = clearInbox(playDocks({ quote: 'continuity', cap: 1, plan: 'secours', test: 'failover' }));
    s = ok(createOffer(s, { name: 'Direct simple', fromProject: 'docks', tier: 'standard', price: 9_000 }));
    s = ok(createOffer(s, { name: 'Direct secouru', fromProject: 'docks', tier: 'continuity', price: 15_000 }));
    s = clearInbox(ok(freeWeek(s, 'sales')));
    const subs = s.subscribers.filter((x) => x.status === 'active');
    expect(subs.some((x) => x.price === 9_000)).toBe(true);
    expect(subs.some((x) => x.price === 15_000)).toBe(true);
  });

  it('associations refusent au-delà de 90 €', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    s = ok(createOffer(s, { name: 'Cher', fromProject: 'docks', tier: 'standard', price: 9_100 }));
    s = clearInbox(ok(freeWeek(s, 'sales')));
    expect(s.subscribers).toHaveLength(0);
    expect(s.prospects.filter((p) => p.reason === 'prix').length).toBeGreaterThan(0);
  });

  it('recherche : un projet de même famille prépare sans consommer de semaine', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    s = clearInbox(ok(freeWeek(s, 'research')));
    expect(s.research).toBe('done');
    while (s.week < 8) s = clearInbox(ok(freeWeek(s, 'support')));
    s = ok(startProject(s, 'inscriptions', 'Rentrée', 'complet'));
    const w = s.week;
    s = ok(confirmPrep(s, 'inscriptions', 2));
    expect(s.week).toBe(w);
  });

  it('demande de support sans réponse : une semaine de grâce puis départ', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    s = ok(createOffer(s, { name: 'Direct', fromProject: 'docks', tier: 'standard', price: 8_000 }));
    s = ok(hireRecruit(s));
    s = ok(setRecruitPost(s, 'sales'));
    for (let i = 0; i < 9; i++) s = clearInbox(ok(freeWeek(s, 'sales')));
    const gone = s.subscribers.filter((x) => x.status === 'gone');
    expect(gone.length).toBeGreaterThan(0);
    expect(gone[0].goneReason).toMatch(/sans réponse/);
  });

  it('semaine libre : prévient qu’un brief va expirer', () => {
    const s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    expect(s.week).toBe(5);
    expect(briefsLostByFreeWeek(s).map((p) => p.id)).toEqual(['nuit']);
    const n = clearInbox(ok(freeWeek(s, 'support')));
    expect(n.projects.find((p) => p.id === 'nuit')!.status).toBe('expired');
    expect(briefsLostByFreeWeek(createTycoon()).map((p) => p.id)).toEqual(['docks']);
  });

  it('semaine libre : la recherche peut sauver un brief de même famille', () => {
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    s = ok(declineProject(s, 'nuit'));
    while (s.week < 9) s = clearInbox(ok(freeWeek(s, 'support')));
    expect(s.research).toBe('available');
    expect(briefsLostByFreeWeek(s, 'support').map((p) => p.id)).toEqual(['inscriptions']);
    expect(briefsLostByFreeWeek(s, 'research')).toEqual([]);
    s = clearInbox(ok(freeWeek(s, 'research')));
    expect(s.projects.find((p) => p.id === 'inscriptions')!.status).toBe('brief');
  });

  it('recrue après le premier bilan, 120 €/semaine', () => {
    expect(hireRecruit(createTycoon()).ok).toBe(false);
    let s = clearInbox(playDocks({ quote: 'standard', cap: 3, plan: 'compact', test: 'load' }));
    s = ok(hireRecruit(s));
    s = clearInbox(ok(freeWeek(s, 'support')));
    expect(s.ledger.find((e) => e.id === 'w4:recrue')).toBeUndefined();
    expect(s.ledger.find((e) => e.id === `w${s.week - 1}:recrue`)!.amount).toBe(-WEEKLY.recruit);
  });

  for (const strat of ['continuity', 'standard'] as const) {
    it(`saison complète de 12 semaines (${strat})`, () => {
      let s = clearInbox(
        playDocks(strat === 'continuity' ? { quote: 'continuity', cap: 1, plan: 'secours', test: 'failover' } : { quote: 'standard', cap: 3, plan: 'compact', test: 'load' }),
      );
      s = ok(createOffer(s, { name: 'Direct', fromProject: 'docks', tier: 'standard', price: 8_000 }));
      s = ok(hireRecruit(s));
      s = ok(startProject(s, 'nuit', 'Nuit', 'jour'));
      s = ok(confirmPrep(s, 'nuit', 1));
      s = clearInbox(ok(confirmInstall(s, 'nuit', 'copie')));
      s = clearInbox(ok(confirmTest(s, 'nuit', 'restore')));
      s = clearInbox(ok(launchEvent(s, 'nuit')));
      s = ok(startProject(s, 'inscriptions', 'Rentrée', 'partiel'));
      s = clearInbox(ok(confirmPrep(s, 'inscriptions', 1)));
      s = clearInbox(ok(confirmInstall(s, 'inscriptions', 'compact')));
      s = clearInbox(ok(confirmTest(s, 'inscriptions', 'load')));
      s = ok(launchEvent(s, 'inscriptions'));
      expect(s.week).toBe(13);
      expect(s.seasonReported).toBe(true);
      expect(s.inbox.some((i) => i.kind === 'season')).toBe(true);
      const r = seasonReport(s);
      expect(r.goals.custom).toBe(true);
      expect(r.goals.subscriber).toBe(true);
      expect(r.cash).toBeGreaterThan(0);
      expect(validateTycoonSave(makeTycoonSave(s, 1)).ok).toBe(true);
      expect(new Set(s.weeks.map((w) => w.week)).size).toBe(12);
    });
  }
});
