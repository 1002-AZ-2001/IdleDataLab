import { describe, expect, it } from 'vitest';
import { ENERGY, STATS } from '../src/content/career';
import { buyInfra, buyMachine, prestige, type CareerResult } from '../src/career/commands';
import { advanceCareer, batteryCapacity, CAREER_VERSION, careerRates, createCareer, hourOf, tariffOf, type CareerState } from '../src/career/engine';
import { makeCareerSave, validateCareerSave } from '../src/career/save';

function ok(r: CareerResult): CareerState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

const H = ENERGY.secondsPerHour;

/** Carrière au palier 3 avec des serveurs, sans pic ni panne pour isoler l'énergie. */
function plant(seed = 1): CareerState {
  let s = createCareer(seed);
  s.money = 1e12;
  s.stage = 3;
  s.infra.power = 12;
  s.infra.network = 12;
  s.infra.cooling = 12;
  s.infra.rack = 6;
  s = ok(buyMachine(s, 'server1u', 100));
  s.spikes.nextAt = 1e12;
  s.incidents.nextAt = 1e12;
  return s;
}

/** Avance jusqu'à l'heure de jeu voulue (prochaine occurrence). */
function goToHour(s: CareerState, hour: number): CareerState {
  const now = hourOf(s.time);
  const hours = (hour - now + 24) % 24 || 24;
  const t = (Math.floor(s.time / H) + hours) * H;
  return advanceCareer(s, t - s.time);
}

describe('Jour et nuit', () => {
  it('la carrière commence à 8 h et une heure dure 60 s', () => {
    expect(hourOf(0)).toBe(8);
    expect(hourOf(59.9)).toBe(8);
    expect(hourOf(60)).toBe(9);
    expect(hourOf(16 * 60)).toBe(0);
    expect(hourOf(24 * 60)).toBe(8);
  });

  it('tarifs : creuses la nuit, pointe de 17 h à 21 h', () => {
    const at = (h: number) => tariffOf(((h - 8 + 24) % 24) * 60);
    expect(at(3)).toBe('off');
    expect(at(12)).toBe('normal');
    expect(at(18)).toBe('peak');
    expect(at(21)).toBe('normal');
    expect(at(23)).toBe('off');
  });
});

describe('Facture', () => {
  it('15 % de la production de base, modulée par le tarif', () => {
    const s = plant();
    const raw = 100 * 8; // 100 serveurs 1U × 8 €/s
    const day = careerRates(goToHour(s, 12));
    expect(day.bill).toBeCloseTo(raw * 0.15 * 1, 9);
    const night = careerRates(goToHour(s, 3));
    expect(night.bill).toBeCloseTo(raw * 0.15 * 0.5, 9);
    const peak = careerRates(goToHour(s, 18));
    expect(peak.bill).toBeCloseTo(raw * 0.15 * 1.6, 9);
    expect(day.net).toBeCloseTo(day.production - day.bill, 9);
  });

  it('le gain net reste positif, même saturé et en pointe', () => {
    let s = plant();
    s.infra.power = 0; // forte saturation électrique
    s = goToHour(s, 18);
    const r = careerRates(s);
    expect(r.factor).toBeLessThan(0.1);
    expect(r.net).toBeGreaterThan(0);
  });
});

describe('Solaire et batteries', () => {
  it('le solaire réduit la facture le jour et rien la nuit', () => {
    let s = plant();
    s = ok(buyInfra(s, 'solar'));
    const noon = careerRates(goToHour(s, 12));
    expect(noon.solarW).toBeGreaterThan(0);
    expect(noon.bill).toBeLessThan(noon.billWithout);
    const night = careerRates(goToHour(s, 2));
    expect(night.solarW).toBe(0);
    expect(night.bill).toBeCloseTo(night.billWithout, 12);
  });

  it('la batterie se charge en heures creuses et se décharge en pointe', () => {
    let s = plant();
    s = ok(buyInfra(s, 'battery'));
    const cap = batteryCapacity(s);
    s = goToHour(s, 22);
    expect(careerRates(s).batteryW).toBeGreaterThan(0);
    s = goToHour(s, 6); // 8 h de charge à 1/4 de la capacité par heure : pleine
    expect(s.energy.battery).toBeCloseTo(cap, 6);
    s = goToHour(s, 17);
    const peak = careerRates(s);
    expect(peak.batteryW).toBeLessThan(0);
    expect(peak.bill).toBeLessThan(peak.billWithout);
    s = goToHour(s, 21);
    expect(s.energy.battery).toBeLessThan(cap);
    expect(s.energy.saved).toBeGreaterThan(0);
  });

  it('découpage arbitraire = avance unique sur deux journées', () => {
    let s = plant(4);
    s = ok(buyInfra(s, 'solar'));
    s = ok(buyInfra(s, 'solar'));
    s = ok(buyInfra(s, 'battery'));
    const span = 2 * 24 * H;
    const once = advanceCareer(s, span);
    let x = 99;
    const rand = () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
    let split = s;
    let left = span;
    while (left > 1e-9) {
      const dt = Math.min(left, rand() * 47 + 0.01);
      split = advanceCareer(split, dt);
      left -= dt;
    }
    // Montants autour de 10¹² € : précision relative.
    const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));
    expect(rel(split.money, once.money)).toBeLessThan(1e-12);
    expect(rel(split.energy.battery, once.energy.battery)).toBeLessThan(1e-9);
    expect(rel(split.energy.billPaid, once.energy.billPaid)).toBeLessThan(1e-9);
    expect(split.stats.samples.length).toBe(once.stats.samples.length);
  });
});

describe('Statistiques', () => {
  it('un échantillon par minute, 24 h au plus', () => {
    const s = plant();
    const ten = advanceCareer(s, 10 * 60 + 1);
    expect(ten.stats.samples.map((x) => x[0])).toEqual(Array.from({ length: 11 }, (_, i) => i * 60));
    const sample = ten.stats.samples[5];
    expect(sample).toHaveLength(5);
    const long = advanceCareer(s, 30 * 3600);
    expect(long.stats.samples).toHaveLength(STATS.keep);
    expect(long.stats.samples[STATS.keep - 1][0]).toBe(30 * 3600);
  });

  it('la levée de fonds garde l’historique', () => {
    let s = advanceCareer(plant(), 600);
    s.runEarned = 2e9;
    s.allTimeEarned = 2e9;
    const p = ok(prestige(s));
    expect(p.stats.samples).toEqual(s.stats.samples);
    expect(p.energy.battery).toBe(0);
  });
});

describe('Migration v2 → v3', () => {
  it('une sauvegarde v0.3.0 reçoit le solaire, les batteries et les statistiques', () => {
    const s = advanceCareer(plant(), 125);
    const v2 = JSON.parse(JSON.stringify(makeCareerSave(s, 1)));
    v2.version = 2;
    v2.world.version = 2;
    delete v2.world.energy;
    delete v2.world.stats;
    delete v2.world.infra.solar;
    delete v2.world.infra.battery;
    const r = validateCareerSave(v2);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.version).toBe(CAREER_VERSION);
      expect(r.save.world.infra.solar).toBe(0);
      expect(r.save.world.energy).toEqual({ battery: 0, billPaid: 0, saved: 0 });
      expect(r.save.world.stats).toEqual({ samples: [], nextSampleAt: 180 });
    }
  });
});

describe('Régressions de la revue (v0.5.0)', () => {
  it('batterie : le plein n’est appliqué que si le segment l’atteint (rush qui coupe avant)', () => {
    let s = plant(7);
    s = ok(buyInfra(s, 'battery')); // 40 000 Wh, 10 000 W
    s = goToHour(s, 22); // heures creuses : charge sur le réseau
    s.energy.battery = 35_000; // plein dans 30 s
    s.spikes.rushUntil = s.time + 10;
    const once = advanceCareer(s, 40);
    const split = advanceCareer(advanceCareer(s, 10), 30);
    expect(split.energy.battery).toBeCloseTo(once.energy.battery, 6);
    expect(split.energy.billPaid).toBeCloseTo(once.energy.billPaid, 6);
    expect(split.money).toBeCloseTo(once.money, 6);
    // 10 s après : 35 000 + 10 000 × 10/60 Wh, pas encore plein.
    expect(advanceCareer(s, 10).energy.battery).toBeCloseTo(35_000 + 10_000 * (10 / 60), 6);
  });

  it('une sauvegarde pendant la charge en heures creuses (économies négatives) reste valide', () => {
    let s = plant(8);
    s = ok(buyInfra(s, 'battery'));
    s = goToHour(s, 22);
    s = advanceCareer(s, 1);
    expect(s.energy.saved).toBeLessThan(0);
    expect(validateCareerSave(JSON.parse(JSON.stringify(makeCareerSave(s, 1)))).ok).toBe(true);
  });

  it('en pointe, un surplus solaire continue de charger la batterie', () => {
    let s = createCareer(9);
    s.money = 1e12;
    s.stage = 3;
    s.infra.power = 12;
    s.infra.network = 12;
    s.infra.cooling = 12;
    s = ok(buyMachine(s, 'server1u', 10)); // 1 500 W
    s.spikes.nextAt = 1e12;
    s.incidents.nextAt = 1e12;
    for (let i = 0; i < 4; i++) s = ok(buyInfra(s, 'solar')); // 24 kW crête
    s = ok(buyInfra(s, 'battery'));
    s = goToHour(s, 17);
    s.energy.battery = 10_000;
    const r = careerRates(s);
    expect(r.solarW).toBeGreaterThan(r.consumedW);
    expect(r.batteryW).toBeGreaterThan(0);
    expect(advanceCareer(s, 30).energy.battery).toBeGreaterThan(10_000);
  });

  it('toute sauvegarde produite pendant deux journées d’énergie est valide', () => {
    let s = plant(10);
    s = ok(buyInfra(s, 'solar'));
    s = ok(buyInfra(s, 'solar'));
    s = ok(buyInfra(s, 'battery'));
    s.incidents.nextAt = s.time + 120;
    for (let i = 0; i < 2 * 24 * 4; i++) {
      s = advanceCareer(s, 15);
      const v = validateCareerSave(JSON.parse(JSON.stringify(makeCareerSave(s, 1))));
      if (!v.ok) throw new Error(`Sauvegarde invalide à t=${s.time} : ${v.error}`);
    }
  });
});
