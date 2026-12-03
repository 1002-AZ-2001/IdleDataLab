import { describe, expect, it } from 'vitest';
import { CONTRACTS, INCIDENTS, TEAM } from '../src/content/career';
import { fire, hire, hireFee, prestige, signContract } from '../src/career/commands';
import {
  advanceCareer,
  availability,
  CAREER_VERSION,
  careerRates,
  createCareer,
  nominalPayroll,
  repairSeconds,
  resumeThreshold,
  salaryOf,
  type CareerState,
} from '../src/career/engine';
import { makeCareerSave, validateCareerSave } from '../src/career/save';

/** Carrière au palier 1 avec quelques serveurs et de l'argent. */
function started(money = 1e6): CareerState {
  const s = createCareer(7);
  s.stage = 1;
  s.machines.micro = 5;
  s.machines.occasion = 2;
  s.infra.network = 3;
  s.infra.power = 3;
  s.infra.cooling = 3;
  s.money = money;
  // Pas de panne ni de pic pendant les tests, sauf mention contraire.
  s.incidents.nextAt = 1e12;
  s.spikes.nextAt = 1e12;
  return s;
}

function ok(r: { ok: boolean; state: CareerState }): CareerState {
  expect(r.ok).toBe(true);
  return r.state;
}

describe('Équipe', () => {
  it('embauche au palier 1, frais et salaires croissants, effectif plafonné', () => {
    const garage = createCareer(1);
    garage.money = 1e9;
    expect(hire(garage, 'operator').ok).toBe(false);

    let s = started();
    const fee = hireFee(s, 'technician');
    expect(fee).toBe(salaryOf('technician', 0) * TEAM.hireFeeSeconds);
    s = ok(hire(s, 'technician'));
    expect(s.money).toBeCloseTo(1e6 - fee, 9);
    s = ok(hire(s, 'technician'));
    expect(nominalPayroll(s)).toBeCloseTo(salaryOf('technician', 0) + salaryOf('technician', 1), 9);
    expect(salaryOf('technician', 1)).toBeGreaterThan(salaryOf('technician', 0));
    expect(s.achievements).toContain('hire-1');

    for (let i = 0; i < 3; i++) s = ok(hire(s, 'technician'));
    const full = hire(s, 'technician');
    expect(full.ok).toBe(false);

    const poor = started(0);
    expect(hire(poor, 'sales').ok).toBe(false);

    s = ok(fire(s, 'technician'));
    expect(s.team.staff.technician).toBe(4);
  });

  it('les salaires sont déduits du solde mais pas des gains cumulés', () => {
    let s = started();
    s = ok(hire(s, 'sales'));
    const r = careerRates(s);
    expect(r.payroll).toBeCloseTo(salaryOf('sales', 0), 9);
    expect(r.cash).toBeCloseTo(r.net - r.payroll, 9);
    const before = { money: s.money, earned: s.allTimeEarned };
    const after = advanceCareer(s, 10);
    expect(after.money - before.money).toBeCloseTo(r.cash * 10, 6);
    expect(after.allTimeEarned - before.earned).toBeCloseTo(r.net * 10, 6);
  });

  it('les opérateurs traitent une requête par seconde chacun', () => {
    let s = started();
    s = ok(hire(s, 'operator'));
    s = ok(hire(s, 'operator'));
    const r = careerRates(s);
    expect(r.operators).toBeCloseTo(2 * TEAM.operatorClicks * r.click, 9);
  });

  it('les techniciens raccourcissent les pannes', () => {
    let s = started();
    const base = repairSeconds(s);
    s = ok(hire(s, 'technician'));
    expect(repairSeconds(s)).toBeCloseTo(base * TEAM.technicianRepair, 9);
  });

  it('à solde nul l’équipe s’arrête, puis reprend quand la trésorerie le permet', () => {
    let s = started(1e6);
    for (let i = 0; i < 3; i++) s = ok(hire(s, 'sales'));
    for (let i = 0; i < 5; i++) s = ok(hire(s, 'technician'));
    const r = careerRates(s);
    expect(r.cash).toBeLessThan(0);
    s.money = 100;
    const zeroAt = 100 / -r.cash;
    const stopped = advanceCareer(s, zeroAt + 1);
    expect(stopped.team.unpaid).toBe(true);
    expect(stopped.money).toBeGreaterThanOrEqual(0);
    expect(careerRates(stopped).payroll).toBe(0);
    expect(stopped.log.some((e) => e.text.includes('salaires suspendus'))).toBe(true);
    // Sans salaires, le solde remonte jusqu'au seuil de reprise.
    const gain = careerRates(stopped).cash;
    const resumeAt = (resumeThreshold(stopped) - stopped.money) / gain;
    const resumed = advanceCareer(stopped, resumeAt + 1);
    const resume = resumed.log.find((e) => e.text.includes('reprend le travail'));
    expect(resume).toBeDefined();
    // Salaires (≈ 127 €/s) bien plus élevés que la production : environ 2 min de travail, puis nouvel arrêt.
    const again = resumed.log.find((e) => e.text.includes('salaires suspendus') && e.t > resume!.t);
    expect(again!.t - resume!.t).toBeGreaterThan(60);
    expect(resumed.money).toBeGreaterThanOrEqual(0);
  });

  it('le solde ne devient jamais négatif, même après 8 h d’absence', () => {
    let s = started(1e6);
    for (let i = 0; i < 3; i++) s = ok(hire(s, 'sales'));
    s.money = 0;
    const later = advanceCareer(s, 8 * 3600);
    expect(later.money).toBeGreaterThanOrEqual(0);
  });
});

describe('Contrats clients', () => {
  function withOffers(): CareerState {
    const s = started();
    return advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
  }

  it('les offres arrivent à partir du palier 1 et se renouvellent', () => {
    const garage = createCareer(3);
    garage.incidents.nextAt = 1e12;
    expect(advanceCareer(garage, 200).contracts.offers).toHaveLength(0);

    const s = withOffers();
    expect(s.contracts.offers).toHaveLength(CONTRACTS.baseOffers);
    const ids = s.contracts.offers.map((o) => o.id);
    const later = advanceCareer(s, CONTRACTS.offerEvery);
    expect(later.contracts.offers.map((o) => o.id)).not.toEqual(ids);
    for (const o of s.contracts.offers) {
      expect(o.mbps).toBeGreaterThan(0);
      expect(o.revenue).toBeGreaterThan(0);
      expect(o.duration).toBeGreaterThanOrEqual(CONTRACTS.duration[0] - 30);
    }
  });

  it('une offre vaut entre 5 et 50 % de la production des machines', () => {
    const s = started();
    s.stage = 2;
    s.machines.server1u = 6;
    s.machines.storage = 2;
    const after = advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
    const production = careerRates(after).production;
    for (const o of after.contracts.offers) {
      expect(o.revenue / production).toBeGreaterThan(0.05);
      expect(o.revenue / production).toBeLessThan(0.5);
    }
  });

  it('un commercial apporte une offre de plus', () => {
    let s = started();
    s = ok(hire(s, 'sales'));
    s = advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
    expect(s.contracts.offers).toHaveLength(CONTRACTS.baseOffers + 1);
  });

  it('un contrat occupe du débit, rapporte son revenu et verse la prime si le SLA est tenu', () => {
    let s = withOffers();
    const offer = s.contracts.offers[0];
    const before = careerRates(s);
    s = ok(signContract(s, offer.id));
    expect(s.contracts.offers.find((o) => o.id === offer.id)).toBeUndefined();
    const r = careerRates(s);
    expect(r.mbps).toBeCloseTo(before.mbps + offer.mbps, 9);
    if (!r.degraded) expect(r.contracts).toBeCloseTo(offer.revenue, 9);
    expect(signContract(s, offer.id).ok).toBe(false);

    // Assez de réseau : aucune dégradation pendant tout le contrat.
    s.infra.network = 12;
    const end = advanceCareer(s, offer.duration + 1);
    expect(end.contracts.active).toHaveLength(0);
    expect(end.contracts.kept).toBe(1);
    expect(end.achievements).toContain('sla-1');
    expect(end.log.some((e) => e.text.includes('SLA tenu'))).toBe(true);
  });

  it('une panne pendant le contrat réduit le paiement et fait manquer le SLA', () => {
    let s = withOffers();
    s.infra.network = 12;
    const offer = s.contracts.offers[0];
    s = ok(signContract(s, offer.id));
    s.incidents.nextAt = s.time + 60;
    const mid = advanceCareer(s, 61);
    expect(mid.incidents.active).not.toBeNull();
    const r = careerRates(mid);
    expect(r.degraded).toBe(true);
    expect(r.contracts).toBeCloseTo(offer.revenue * r.factor * CONTRACTS.degradedPayout, 9);
    expect(availability(mid.contracts.active[0], mid.time)).toBeLessThan(CONTRACTS.slaTarget);
    const end = advanceCareer(mid, offer.duration);
    expect(end.contracts.failed).toBe(1);
    expect(end.contracts.kept).toBe(0);
  });

  it('pas plus de trois contrats en même temps', () => {
    let s = started();
    for (let i = 0; i < 3; i++) s = ok(hire(s, 'sales'));
    s = advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
    const ids = s.contracts.offers.map((o) => o.id);
    for (const id of ids.slice(0, CONTRACTS.maxActive)) s = ok(signContract(s, id));
    expect(signContract(s, ids[CONTRACTS.maxActive]).ok).toBe(false);
  });
});

describe('Déterminisme, levée de fonds et sauvegarde', () => {
  it('avancer d’un coup ou par morceaux donne le même résultat (équipe, contrats, pannes)', () => {
    let s = started(5_000);
    s = ok(hire(s, 'sales'));
    s = ok(hire(s, 'operator'));
    s = ok(hire(s, 'technician'));
    s.incidents.nextAt = s.time + 400;
    s = advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
    s = ok(signContract(s, s.contracts.offers[0].id));
    const once = advanceCareer(s, 3 * 3600);
    let split = s;
    for (let i = 0; i < 360; i++) split = advanceCareer(split, 30);
    expect(split.money).toBeCloseTo(once.money, 3);
    expect(split.allTimeEarned).toBeCloseTo(once.allTimeEarned, 3);
    expect(split.contracts.kept + split.contracts.failed).toBe(once.contracts.kept + once.contracts.failed);
    expect(split.team.unpaid).toBe(once.team.unpaid);
    expect(split.incidents.count).toBe(once.incidents.count);
  });

  it('la levée de fonds remet l’équipe et les contrats à zéro', () => {
    let s = started(2e9);
    s.runEarned = 2e9;
    s.allTimeEarned = 2e9;
    s = ok(hire(s, 'technician'));
    s = advanceCareer(s, s.contracts.nextOffersAt - s.time + 0.5);
    s = ok(signContract(s, s.contracts.offers[0].id));
    const p = ok(prestige(s));
    expect(p.team.staff).toEqual({ technician: 0, operator: 0, sales: 0 });
    expect(p.contracts.active).toHaveLength(0);
    expect(p.contracts.nextOffersAt).toBeGreaterThan(p.time);
  });

  it('une sauvegarde v3 (v0.6.0) reçoit une équipe vide et ses premières offres', () => {
    const s = started();
    const v3 = structuredClone(makeCareerSave(s, 1000)) as unknown as {
      version: number;
      world: Record<string, unknown> & { version: number };
    };
    v3.version = 3;
    v3.world.version = 3;
    delete v3.world.team;
    delete v3.world.contracts;
    const r = validateCareerSave(v3);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.version).toBe(CAREER_VERSION);
      expect(r.save.world.team).toEqual({ staff: { technician: 0, operator: 0, sales: 0 }, unpaid: false, hired: 0 });
      expect(r.save.world.contracts.nextOffersAt).toBe(s.time + 60);
    }
  });

  it('une sauvegarde avec un contrat invalide est refusée', () => {
    const s = started();
    const bad = structuredClone(makeCareerSave(s, 0));
    bad.world.contracts.offers = [{ id: 1, client: '', mbps: 1, revenue: 1, duration: 60 }];
    expect(validateCareerSave(bad).ok).toBe(false);
    const tooMany = structuredClone(makeCareerSave(s, 0));
    tooMany.world.team.staff.sales = 99;
    expect(validateCareerSave(tooMany).ok).toBe(false);
  });

  it('les pannes restent bornées par le technicien d’astreinte', () => {
    expect(INCIDENTS.autoRepairSeconds * TEAM.technicianRepair ** 5).toBeGreaterThan(0);
  });
});
