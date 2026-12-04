import { describe, expect, it } from 'vitest';
import {
  ack,
  advanceWeek,
  assign,
  buyEquipment,
  buyRack,
  createOffer,
  createTycoon,
  declineProject,
  freeUnits,
  moveEquipment,
  offerStats,
  planKey,
  reserve,
  runTest,
  saveTemplate,
  seasonReport,
  signQuote,
  simulateEvent,
  simulateRestore,
  validProof,
  type Result,
  type TycoonState,
} from '../src/tycoon/engine';
import { makeTycoonSave, parseTycoonImport, validateTycoonSave } from '../src/tycoon/save';

function ok(r: Result): TycoonState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function task(s: TycoonState, match: string): string {
  const t = s.tasks.find((x) => x.label.includes(match));
  if (!t) throw new Error(`Tâche introuvable : ${match} (${s.tasks.map((x) => x.label).join(' / ')})`);
  return t.id;
}

function host(s: TycoonState, label: string): string {
  return s.equipment.find((e) => e.label === label)!.id;
}

/** Avance d'une semaine après avoir confirmé les bilans et réceptions. */
function next(s: TycoonState): TycoonState {
  let n = s;
  for (const i of n.inbox.filter((x) => x.kind !== 'brief')) n = ok(ack(n, i.id));
  return ok(advanceWeek(n));
}

/** Concert au devis continuité : baie B + un hôte, un hôte sur A, bascule configurée. */
function continuityConcert(): TycoonState {
  let s = createTycoon();
  s = ok(signQuote(s, 'docks', 'continuity'));
  s = ok(buyRack(s));
  s = ok(buyEquipment(s, 'host', 'B1'));
  s = ok(buyEquipment(s, 'host', 'A1'));
  s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Concevoir le plan du direct') }));
  s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'baie B et Hôte 1') }));
  s = next(s); // S2
  s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Intégrer le service') }));
  s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'Installer Hôte 2') }));
  s = next(s); // S3
  s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'bascule') }));
  // Le premier hôte réservé porte le direct (A) ; le second est en secours (B).
  s = ok(reserve(s, 'docks', host(s, 'Hôte 2'), 4));
  s = ok(reserve(s, 'docks', host(s, 'Hôte 1'), 4));
  s = next(s); // S4
  return s;
}

describe('Tycoon : concert et devis', () => {
  it('démarre avec 8 000 €, une baie sur A, deux salariés et le brief du concert', () => {
    const s = createTycoon();
    expect(s.cash).toBe(800_000);
    expect(s.week).toBe(1);
    expect(s.rackB).toBe('none');
    expect(s.staff).toHaveLength(2);
    expect(s.inbox.map((i) => i.ref)).toEqual(['docks']);
    // Un brief n'interrompt pas l'avance : il expire à la date du client.
    let n = s;
    for (let i = 0; i < 4; i++) n = ok(advanceWeek(n));
    expect(n.projects[0].status).toBe('expired');
  });

  it('calcul de contrôle continuité : 8 000 → 9 720 → 6 420, puis solde de 2 580 €', () => {
    let s = createTycoon();
    s = ok(signQuote(s, 'docks', 'continuity'));
    expect(s.cash).toBe(972_000);
    s = ok(buyRack(s));
    s = ok(buyEquipment(s, 'host', 'B1'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    expect(s.cash).toBe(642_000);
    // La baie et le premier hôte de B forment une seule tâche de chantier.
    expect(s.tasks.filter((t) => t.ref.type === 'install')).toHaveLength(2);

    const c = continuityConcert();
    const before = c.cash;
    const after = ok(advanceWeek(c));
    const solde = after.ledger.find((e) => e.id === 'docks:solde')!;
    expect(solde.amount).toBe(258_000);
    expect(after.projects[0].outcome!.verdict).toBe('reussi');
    expect(after.refs).toContain('continuite');
    // Tout le reste de la variation vient des charges de la semaine.
    const charges = after.ledger.filter((e) => e.week === 4 && e.amount < 0).reduce((a, e) => a + e.amount, 0);
    expect(after.cash).toBe(before + 258_000 + charges);
  });

  it('devis standard seul : le solde dû après l’acompte est de 1 280 € si la continuité échoue', () => {
    let s = continuityConcert();
    // Sans bascule : on retire la réservation de l'hôte sur B.
    s = ok(reserve(s, 'docks', host(s, 'Hôte 1'), 0));
    const after = ok(advanceWeek(s));
    expect(after.ledger.find((e) => e.id === 'docks:solde')!.amount).toBe(128_000);
    expect(after.projects[0].outcome!.verdict).toBe('partiel');
    expect(after.refs).not.toContain('continuite');
  });

  it('deux hôtes sur A : couper A laisse zéro ; A + B avec bascule : le direct continue sur B', () => {
    let s = createTycoon();
    s = ok(signQuote(s, 'docks', 'continuity'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    for (const t of s.tasks.filter((x) => x.ref.type === 'install')) t.weeksLeft = 0;
    s.equipment.forEach((e) => (e.status = 'online'));
    s.projects[0].done.push('design', 'integrate', 'failover');
    s = ok(reserve(s, 'docks', host(s, 'Hôte 1'), 4));
    s = ok(reserve(s, 'docks', host(s, 'Hôte 2'), 4));
    const both = simulateEvent(s, 'docks');
    expect(both.normal).toBe(4);
    expect(both.cut).toBe(0);

    const c = continuityConcert();
    const ab = simulateEvent(c, 'docks');
    expect(ab.cut).toBe(4);
    expect(ab.cutFacts.join(' ')).toContain('Hôte 1 sur B a repris les 4 unités');
  });

  it('sans bascule configurée, l’hôte de secours reste inactif', () => {
    const c = continuityConcert();
    c.projects[0].done = c.projects[0].done.filter((x) => x !== 'failover');
    const sim = simulateEvent(c, 'docks');
    expect(sim.normal).toBe(4);
    expect(sim.cut).toBe(0);
  });
});

describe('Tycoon : essais isolés et preuves', () => {
  it('un essai ne fait pas avancer le calendrier, n’encaisse rien et porte la version du plan', () => {
    const s = continuityConcert();
    const t = ok(runTest(s, 'docks'));
    expect(t.week).toBe(s.week);
    expect(t.cash).toBe(s.cash);
    expect(t.ledger).toEqual(s.ledger);
    expect(t.proofs).toHaveLength(1);
    expect(t.proofs[0].ok).toBe(true);
    expect(t.proofs[0].planKey).toBe(planKey(s, 'docks'));
    expect(validProof(t, 'docks')).not.toBeNull();
  });

  it('modifier le circuit d’une machine invalide la preuve', () => {
    let s = ok(runTest(continuityConcert(), 'docks'));
    s = ok(moveEquipment(s, host(s, 'Hôte 2'), 'B1'));
    s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'Déplacer') }));
    s = next(s);
    expect(s.equipment.find((e) => e.label === 'Hôte 2')!.slot).toBe('B1');
    expect(validProof(s, 'docks')).toBeNull();
  });
});

describe('Tycoon : sauvegarde, reprise et double paiement', () => {
  it('signer, recharger puis livrer réussit le calcul de contrôle ; recharger ne paie pas deux fois', () => {
    const c = continuityConcert();
    const json = JSON.stringify(makeTycoonSave(c, 1_000));
    const loaded = parseTycoonImport(json);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    // Huit heures réelles plus tard : rien ne bouge, la partie reprend juste avant le concert.
    expect(loaded.save.world.week).toBe(4);
    expect(loaded.save.world).toEqual(c);
    const after = ok(advanceWeek(loaded.save.world));
    expect(after.ledger.filter((e) => e.id === 'docks:solde')).toHaveLength(1);
    // Recharger l'état après le concert et rejouer l'évaluation n'ajoute aucun solde.
    const again = validateTycoonSave(JSON.parse(JSON.stringify(makeTycoonSave(after, 2_000))));
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.save.world.cash).toBe(after.cash);
    expect(advanceWeek(after).ok).toBe(false); // le bilan attend d'être lu
  });

  it('refuse un import d’un autre mode, d’une autre version ou avec une trésorerie trafiquée', () => {
    const save = makeTycoonSave(createTycoon(), 1);
    expect(validateTycoonSave({ ...save, format: 'idledatalab-career' }).ok).toBe(false);
    expect(validateTycoonSave({ ...save, version: 99 }).ok).toBe(false);
    const forged = structuredClone(save);
    forged.world.cash += 100_000;
    const r = validateTycoonSave(forged);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('grand livre');
    const dup = structuredClone(save);
    dup.world.ledger.push({ id: 'x', week: 1, amount: 1, kind: 'solde', label: 'x' }, { id: 'x', week: 1, amount: 1, kind: 'solde', label: 'x' });
    dup.world.cash += 2;
    expect(validateTycoonSave(dup).ok).toBe(false);
  });
});

describe('Tycoon : capacité et équipe', () => {
  it('un hôte ne dépasse pas sa capacité ; une baie ne dépasse pas 8U', () => {
    let s = continuityConcert();
    const h = host(s, 'Hôte 2');
    expect(freeUnits(s, s.equipment.find((e) => e.id === h)!)).toBe(2);
    expect(reserve(s, 'docks', h, 7).ok).toBe(false);
    s = ok(buyEquipment(s, 'host', 'A1'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    s = ok(buyEquipment(s, 'host', 'A1')); // 4 × 2U = 8U
    const full = buyEquipment(s, 'copy', 'A1');
    expect(full.ok).toBe(false);
    if (!full.ok) expect(full.error).toContain('Plus assez de place');
  });

  it('une même personne ne tient qu’un poste ; une tâche n’a qu’une personne', () => {
    let s = createTycoon();
    s = ok(signQuote(s, 'docks', 'standard'));
    const design = task(s, 'Concevoir');
    s = ok(assign(s, 'ines', { type: 'task', taskId: design }));
    expect(assign(s, 'malik', { type: 'task', taskId: design }).ok).toBe(false); // compétence et tâche déjà prise
    s = ok(assign(s, 'ines', { type: 'sales' }));
    expect(s.staff[0].post).toEqual({ type: 'sales' });
    expect(assign(s, 'ines', { type: 'task', taskId: task(s, 'Intégrer') }).ok).toBe(false); // conception d'abord
  });
});

describe('Tycoon : studio de son', () => {
  function studio(protection: 'copy' | 'replica'): TycoonState {
    let s = ok(advanceWeek(continuityConcert())); // S5, concert livré
    s = ok(signQuote(s, 'nuit', 'express'));
    s = ok(buyEquipment(s, 'nas', 'A1'));
    if (protection === 'copy') s = ok(buyEquipment(s, 'copy', 'A1'));
    s.equipment.forEach((e) => (e.status = 'online'));
    s.projects[1].done.push('design', 'copy');
    s = ok(reserve(s, 'nuit', host(s, 'NAS 1'), 1));
    s = ok(reserve(s, 'nuit', protection === 'copy' ? host(s, 'Copie 1') : host(s, 'Hôte 1'), 1));
    return s;
  }

  it('distingue une copie restaurable d’un second hôte répliqué', () => {
    const copy = simulateRestore(studio('copy'), 'nuit');
    expect(copy.protection).toBe('copy');
    expect(copy.hours).toBe(3);
    const rep = simulateRestore(studio('replica'), 'nuit');
    expect(rep.protection).toBe('replica');
    expect(rep.hours).toBeNull();
    expect(rep.facts.join(' ')).toContain('pas d’une suppression');
  });

  it('le compte rendu affiche la mesure et le délai promis ; la répétition passe à 1 h 30', () => {
    let s = studio('copy');
    s = ok(runTest(s, 'nuit'));
    expect(s.proofs.at(-1)!.ok).toBe(false); // 3 h > 2 h promis
    expect(s.proofs.at(-1)!.detail).toContain('3 h');
    expect(s.proofs.at(-1)!.detail).toContain('Délai promis : 2 h');
    s.projects[1].done.push('drill');
    s = ok(runTest(s, 'nuit'));
    expect(s.proofs.at(-1)!.ok).toBe(true);
    expect(s.proofs.at(-1)!.detail).toContain('1 h 30');
  });
});

describe('Tycoon : catalogue', () => {
  function afterConcert(): TycoonState {
    let s = ok(advanceWeek(continuityConcert())); // S5
    for (const i of s.inbox.filter((x) => x.kind !== 'brief')) s = ok(ack(s, i.id));
    s = ok(declineProject(s, 'nuit'));
    s = ok(saveTemplate(s, 'docks', 'Direct secouru'));
    return s;
  }

  it('à 90 € : jusqu’à trois associations ; à 150 € continuité : elles refusent, deux organisateurs signent', () => {
    let a = afterConcert();
    a = ok(createOffer(a, { name: 'Direct asso', family: 'event', tier: 'standard', price: 9_000, templateId: a.templates[0].id }));
    a = ok(assign(a, 'ines', { type: 'sales' }));
    a = ok(advanceWeek(a));
    const sa = offerStats(a, a.offers[0].id);
    expect(sa.active).toBe(3);
    expect(sa.refusedTier).toBe(2); // organisateurs : niveau continuité exigé

    let b = afterConcert();
    b = ok(createOffer(b, { name: 'Direct secouru', family: 'event', tier: 'continuity', price: 15_000, templateId: b.templates[0].id }));
    b = ok(assign(b, 'ines', { type: 'sales' }));
    b = ok(advanceWeek(b));
    const sb = offerStats(b, b.offers[0].id);
    expect(sb.active).toBe(2);
    expect(sb.refusedPrice).toBe(3);
    const reception = b.receptions[b.offers[0].id].map((v) => v.text).join(' ');
    expect(reception).toContain('3 associations ont refusé ton tarif');
  });

  it('refuse proprement un abonnement qui dépasserait la capacité', () => {
    let s = afterConcert();
    // Remplir les deux hôtes.
    for (const e of s.equipment) s.reservations.push({ id: `fill-${e.id}`, equipId: e.id, units: 6, owner: { kind: 'project', id: 'inscriptions' } });
    s = ok(createOffer(s, { name: 'Direct asso', family: 'event', tier: 'standard', price: 9_000, templateId: s.templates[0].id }));
    s = ok(assign(s, 'ines', { type: 'sales' }));
    s = ok(advanceWeek(s));
    const st = offerStats(s, s.offers[0].id);
    expect(st.active).toBe(0);
    expect(st.waiting).toBe(3);
    expect(seasonReport(s).refused.waiting).toBe(3);
  });

  it('une demande de support non traitée fait partir l’abonné et libère sa réservation', () => {
    let s = afterConcert();
    s = ok(createOffer(s, { name: 'Direct asso', family: 'event', tier: 'standard', price: 9_000, templateId: s.templates[0].id }));
    s = ok(assign(s, 'ines', { type: 'sales' }));
    for (let i = 0; i < 7; i++) s = next(s);
    const gone = s.subscribers.filter((x) => x.status === 'gone');
    expect(gone).toHaveLength(3);
    expect(s.reservations.filter((r) => r.owner.kind === 'sub')).toHaveLength(0);
  });
});

describe('Tycoon : deux saisons complètes', () => {
  function finish(s: TycoonState): TycoonState {
    let n = s;
    while (n.week <= 12) {
      for (const b of n.inbox.filter((i) => i.kind === 'brief')) n = ok(declineProject(n, b.ref!));
      n = next(n);
    }
    return n;
  }

  it('parcours continuité : spécialiste, offre chère, studio de son', () => {
    let s = ok(advanceWeek(continuityConcert())); // S5
    for (const i of s.inbox.filter((x) => x.kind !== 'brief')) s = ok(ack(s, i.id));
    s = ok(signQuote(s, 'nuit', 'jour'));
    s = ok(buyEquipment(s, 'nas', 'A1'));
    s = ok(buyEquipment(s, 'copy', 'A1'));
    s = ok(saveTemplate(s, 'docks', 'Direct secouru'));
    s = ok(createOffer(s, { name: 'Direct secouru', family: 'event', tier: 'continuity', price: 15_000, templateId: s.templates[0].id }));
    s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Concevoir la protection') }));
    s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'Installer NAS 1') }));
    s = next(s); // S6
    s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Configurer la protection') }));
    s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'Installer Copie 1') }));
    s = ok(reserve(s, 'nuit', host(s, 'NAS 1'), 1));
    s = ok(reserve(s, 'nuit', host(s, 'Copie 1'), 1));
    s = ok(declineProject(s, 'inscriptions'));
    s = next(s); // S7
    s = ok(assign(s, 'ines', { type: 'sales' }));
    s = ok(assign(s, 'malik', { type: 'support' }));
    s = finish(s);
    const r = seasonReport(s);
    expect(s.projects.find((p) => p.id === 'nuit')!.outcome!.verdict).toBe('reussi');
    expect(r.goals).toEqual({ custom: true, subscriber: true, positive: true });
    expect(s.subscribers.filter((x) => x.status === 'active')).toHaveLength(2);
    expect(r.catalogueRevenue).toBeGreaterThan(0);
    expect(s.inbox.some((i) => i.kind === 'season')).toBe(true);
    // Consigné pour le bilan de vérification.
    console.info(`[continuité] semaine ${s.week - 1} · caisse ${s.cash / 100} € · catalogue ${r.catalogueRevenue / 100} € · avis ${r.bestReview?.rating}/5`);
  });

  it('parcours standard : économe, reste sur A, offre bon marché', () => {
    let s = createTycoon();
    s = ok(signQuote(s, 'docks', 'standard'));
    s = ok(buyEquipment(s, 'host', 'A1'));
    s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Concevoir') }));
    s = ok(assign(s, 'malik', { type: 'task', taskId: task(s, 'Installer Hôte 1') }));
    s = next(s);
    s = ok(assign(s, 'ines', { type: 'task', taskId: task(s, 'Intégrer') }));
    s = ok(reserve(s, 'docks', host(s, 'Hôte 1'), 4));
    s = next(s);
    s = next(s);
    s = ok(declineProject(s, 'nuit'));
    s = ok(assign(s, 'ines', { type: 'sales' }));
    s = next(s); // concert, S5
    const docks = s.projects[0].outcome!;
    expect(docks.verdict).toBe('reussi');
    expect(docks.rating).toBe(4); // la coupure, non promise, reste visible
    expect(docks.facts.join(' ')).toContain('Coupure du circuit A');
    for (const i of s.inbox.filter((x) => x.kind !== 'brief')) s = ok(ack(s, i.id));
    s = ok(saveTemplate(s, 'docks', 'Direct simple'));
    s = ok(createOffer(s, { name: 'Direct asso', family: 'event', tier: 'standard', price: 9_000, templateId: s.templates[0].id }));
    s = next(s);
    s = ok(assign(s, 'malik', { type: 'support' }));
    s = finish(s);
    const r = seasonReport(s);
    expect(r.goals).toEqual({ custom: true, subscriber: true, positive: true });
    expect(s.subscribers.filter((x) => x.status === 'active')).toHaveLength(3);
    console.info(`[standard] semaine ${s.week - 1} · caisse ${s.cash / 100} € · catalogue ${r.catalogueRevenue / 100} € · avis ${r.bestReview?.rating}/5`);
  });
});
