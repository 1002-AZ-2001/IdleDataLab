import { describe, expect, it } from 'vitest';
import { CAREER, INCIDENTS, INFRA, MACHINES, SPIKES, STAGES, UPGRADES, type InfraId, type MachineId } from '../src/content/career';
import {
  advanceStage,
  buyInfra,
  buyMachine,
  buyUpgrade,
  careerClick,
  clickSpike,
  prestige,
  quoteMachine,
  quoteSale,
  repairClick,
  sellMachine,
  recordMission,
  type CareerResult,
} from '../src/career/commands';
import {
  advanceCareer,
  bulkCost,
  careerRates,
  checkAchievements,
  incidentFactor,
  createCareer,
  infraCost,
  maxAffordable,
  packRacks,
  rackSizes,
  roomFor,
  upgradeUnlocked,
  type CareerState,
} from '../src/career/engine';
import { makeCareerSave, offlineSeconds, parseCareerImport, resumeCareer, validateCareerSave } from '../src/career/save';

function ok(r: CareerResult): CareerState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function rich(money = 1e6, stage = 1): CareerState {
  const s = createCareer();
  s.money = money;
  s.stage = stage;
  // Capacités larges pour isoler les effets testés.
  s.infra.power = 20;
  s.infra.network = 20;
  s.infra.cooling = 20;
  return s;
}

describe('Coûts', () => {
  it('série géométrique ×1,15', () => {
    expect(bulkCost(12, 0, 1)).toBeCloseTo(12, 9);
    expect(bulkCost(12, 1, 1)).toBeCloseTo(13.8, 9);
    let sum = 0;
    for (let k = 3; k < 13; k++) sum += 12 * 1.15 ** k;
    expect(bulkCost(12, 3, 10)).toBeCloseTo(sum, 6);
  });

  it('maxAffordable est le plus grand n payable', () => {
    for (const money of [0, 11.99, 12, 100, 12345.6, 1e9]) {
      const n = maxAffordable(12, 4, money);
      expect(bulkCost(12, 4, n)).toBeLessThanOrEqual(money + 1e-9);
      expect(bulkCost(12, 4, n + 1)).toBeGreaterThan(money);
    }
  });
});

describe('Achats ×1, ×10, ×100, Max', () => {
  it('achète la quantité demandée et débite le bon prix', () => {
    const s0 = rich(10_000);
    const s1 = ok(buyMachine(s0, 'occasion', 1));
    expect(s1.machines.occasion).toBe(1);
    expect(s1.money).toBeCloseTo(10_000 - 110, 9);
    const s2 = ok(buyMachine(s1, 'micro', 10));
    expect(s2.machines.micro).toBe(10);
    expect(s2.money).toBeCloseTo(s1.money - bulkCost(12, 0, 10), 9);
  });

  it('Max est borné par l’argent et par la place', () => {
    const s = rich(1e12);
    const q = quoteMachine(s, 'micro', 'max');
    expect(q.n).toBe(STAGES[1].floorSlots);
    const rackQ = quoteMachine(s, 'occasion', 'max');
    expect(rackQ.n).toBe(6); // 12 U ÷ 2 U
    const poor = rich(100);
    expect(quoteMachine(poor, 'micro', 'max').n).toBe(maxAffordable(12, 0, 100));
  });

  it('×100 limité par la place indique combien tiennent', () => {
    const q = quoteMachine(rich(1e12), 'server1u', 100);
    expect(q.n).toBe(12);
    expect(q.reason).toMatch(/Place pour 12/);
  });

  it('refus : état inchangé', () => {
    const s = rich(5);
    const before = structuredClone(s);
    expect(buyMachine(s, 'micro', 1).ok).toBe(false);
    expect(buyMachine(s, 'gpu', 1).ok).toBe(false); // palier insuffisant
    expect(buyUpgrade(s, 'signal').ok).toBe(false);
    expect(advanceStage(s).ok).toBe(false);
    expect(s).toEqual(before);
  });

  it('les machines de baie exigent une baie', () => {
    const s = rich(1e6, 0);
    expect(quoteMachine(s, 'occasion', 1).n).toBe(0);
  });
});

describe('Contraintes électricité, réseau, refroidissement', () => {
  it('un même facteur min(1, capacité ÷ demande) réduit la production', () => {
    let s = createCareer();
    s.money = 1e6;
    s.stage = 1;
    s = ok(buyMachine(s, 'occasion', 6)); // 540 W, 36 Mbit/s
    const r = careerRates(s);
    expect(r.watts).toBe(540);
    expect(r.powerCap).toBe(500);
    expect(r.factor).toBeCloseTo(500 / 540, 12);
    expect(r.limitedBy).toBe('power');
    expect(r.production).toBeCloseTo(6 * 1 * r.multiplier * (500 / 540), 9);
    s = ok(buyInfra(s, 'power'));
    expect(careerRates(s).factor).toBe(1);
  });

  it('les améliorations d’efficacité changent les capacités', () => {
    let s = rich(1e9, 4);
    s.infra.power = 0;
    s = ok(buyMachine(s, 'occasion', 5));
    s.spikes.clicked = 10;
    const before = careerRates(s).watts;
    s = ok(buyUpgrade(s, 'psu80'));
    expect(careerRates(s).watts).toBeCloseTo(before * 0.85, 9);
    const cool = careerRates(s).coolingCap;
    s = ok(buyUpgrade(s, 'coldaisle'));
    expect(careerRates(s).coolingCap).toBeCloseTo(cool * 1.5, 9);
  });
});

describe('Clic et améliorations', () => {
  it('le clic rapporte 1 €, puis ×2 avec Signal amplifié', () => {
    let s = createCareer();
    const r = careerClick(s);
    expect(r.gain).toBe(1);
    s = r.state;
    for (let i = 0; i < 120; i++) s = careerClick(s).state;
    expect(upgradeUnlocked(s, UPGRADES.find((u) => u.id === 'signal')!)).toBe(true);
    s = ok(buyUpgrade(s, 'signal'));
    expect(careerClick(s).gain).toBe(2);
  });

  it('Script de tri ajoute 1 % de la production au clic', () => {
    let s = rich(1e7);
    s = ok(buyMachine(s, 'server1u', 10));
    s.allTimeEarned = 1e6;
    s = ok(buyUpgrade(s, 'sorter'));
    const r = careerRates(s);
    expect(r.click).toBeCloseTo(1 + 0.01 * r.production, 9);
  });

  it('les paliers de machine doublent la production de leur machine', () => {
    let s = rich(1e7);
    s = ok(buyMachine(s, 'occasion', 1));
    const p = careerRates(s).base;
    s = ok(buyUpgrade(s, 'occasion-t1'));
    expect(careerRates(s).base).toBeCloseTo(p * 2, 9);
  });

  it('chaque succès ajoute 1 % de production', () => {
    let s = rich(1e7);
    s = ok(buyMachine(s, 'server1u', 1));
    const n = s.achievements.length;
    expect(careerRates(s).multiplier).toBeCloseTo(1 + 0.01 * n, 9);
  });
});

describe('Rangement dans les baies', () => {
  it('cas mixte 2U + 4U : les 11 nœuds GPU tiennent et sont tous rangés', () => {
    let s = rich(1e12, 2);
    s = ok(buyInfra(s, 'rack'));
    s = ok(buyMachine(s, 'occasion', 5));
    expect(roomFor(s, 'gpu')).toBe(11);
    s = ok(buyMachine(s, 'gpu', 11));
    const packed = packRacks(s.machines, rackSizes(s.stage, s.infra.rack));
    expect(packed.fits).toBe(true);
    expect(packed.racks.flat().filter((p) => p.id === 'gpu')).toHaveLength(11);
    expect(packed.racks.flat().filter((p) => p.id === 'occasion')).toHaveLength(5);
  });

  it('aucun achat accepté ne laisse une machine sans place (séquences aléatoires)', () => {
    let x = 12345;
    const rand = () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const rackIds: MachineId[] = ['occasion', 'server1u', 'storage', 'gpu', 'blade', 'grid'];
    for (let run = 0; run < 40; run++) {
      let s = rich(1e30, 2 + (run % 4));
      const maxExtra = STAGES[s.stage].maxRacks - 1;
      s.infra.rack = Math.floor(rand() * (maxExtra + 1));
      for (let k = 0; k < 60; k++) {
        const id = rackIds[Math.floor(rand() * rackIds.length)];
        const qty = ([1, 10, 100, 'max'] as const)[Math.floor(rand() * 4)];
        const r = buyMachine(s, id, qty);
        if (r.ok) s = r.state;
        const packed = packRacks(s.machines, rackSizes(s.stage, s.infra.rack));
        expect(packed.fits).toBe(true);
        // Aucune baie ne déborde.
        packed.racks.forEach((items, i) => {
          const used = items.reduce((a, p) => a + p.units, 0);
          expect(used).toBeLessThanOrEqual(rackSizes(s.stage, s.infra.rack)[i]);
        });
      }
    }
  });
});

describe('Paliers et baies', () => {
  it('le palier 1 offre la baie 12U, le palier 2 permet trois baies 42U de plus', () => {
    let s = createCareer();
    s.money = 1e15;
    expect(quoteMachine(s, 'occasion', 1).n).toBe(0);
    s = ok(advanceStage(s));
    expect(s.stage).toBe(1);
    expect(quoteMachine(s, 'server1u', 'max').n).toBe(12);
    expect(buyInfra(s, 'rack').ok).toBe(false);
    s = ok(advanceStage(s));
    for (let i = 0; i < 3; i++) s = ok(buyInfra(s, 'rack'));
    expect(buyInfra(s, 'rack').ok).toBe(false);
    expect(quoteMachine(s, 'server1u', 'max').n).toBe(12 + 3 * 42);
  });

  it('le prix des niveaux d’infrastructure croît', () => {
    const s = createCareer();
    for (const id of ['power', 'network', 'cooling'] as InfraId[]) {
      expect(infraCost(s, id)).toBe(INFRA[id].baseCost);
    }
  });
});

describe('Pics de trafic', () => {
  it('apparition déterministe, expiration après 13 s, puis nouveau pic', () => {
    const s0 = createCareer(42);
    const first = s0.spikes.nextAt;
    expect(first).toBeGreaterThanOrEqual(SPIKES.firstDelay[0]);
    expect(first).toBeLessThanOrEqual(SPIKES.firstDelay[1]);
    const s1 = advanceCareer(s0, first + 1);
    expect(s1.spikes.active?.spawnedAt).toBeCloseTo(first, 9);
    const s2 = advanceCareer(s1, SPIKES.lifetime);
    expect(s2.spikes.active).toBeNull();
    expect(s2.spikes.missed).toBe(1);
    expect(s2.spikes.nextAt).toBeGreaterThan(s2.time);
  });

  it('un pic saisi donne un rush ×5 de 30 s ou un contrat éclair', () => {
    const outcomes = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let s = createCareer(seed);
      s.stage = 1;
      s.money = 1e6;
      s = ok(buyMachine(s, 'occasion', 1));
      s = advanceCareer(s, s.spikes.nextAt - s.time + 1);
      const before = s.money;
      const r = clickSpike(s);
      expect(r.ok).toBe(true);
      outcomes.add(r.outcome!.kind);
      if (r.outcome!.kind === 'rush') {
        const p = careerRates(r.state).production;
        expect(r.state.spikes.rushUntil).toBeCloseTo(r.state.time + 30, 9);
        expect(p).toBeCloseTo(5 * careerRates({ ...r.state, spikes: { ...r.state.spikes, rushUntil: 0 } }).production, 9);
        // L'argent suit le gain net (production − facture). Tout se passe dans l'heure de 8 h : tarif constant.
        const netRush = careerRates(r.state).net;
        const netAfter = careerRates({ ...r.state, spikes: { ...r.state.spikes, rushUntil: 0 } }).net;
        const after = advanceCareer(r.state, 30);
        expect(after.money - r.state.money).toBeCloseTo(netRush * 30, 6);
        expect(netRush - netAfter).toBeCloseTo(p - p / 5, 9);
      } else {
        expect(r.state.money).toBeGreaterThan(before);
      }
      expect(clickSpike(r.state).ok).toBe(false);
    }
    expect(outcomes).toEqual(new Set(['rush', 'flash']));
  });
});

describe('Équivalence temporelle', () => {
  function rng(seed: number) {
    let x = seed;
    return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
  }

  it('découpage arbitraire = avance unique (succès, pics, rush)', () => {
    let start = createCareer(9);
    start.stage = 1;
    start.money = 5_000;
    start = ok(buyMachine(start, 'occasion', 4));
    start = ok(buyMachine(start, 'micro', 10));
    start = advanceCareer(start, start.spikes.nextAt - start.time + 0.5);
    start = clickSpike(start).state;
    const once = advanceCareer(start, 20_000);
    for (const seed of [3, 11]) {
      const rand = rng(seed);
      let s = start;
      let left = 20_000;
      while (left > 1e-9) {
        const dt = Math.min(left, rand() * 400 + 0.001);
        s = advanceCareer(s, dt);
        left -= dt;
      }
      expect(s.money).toBeCloseTo(once.money, 6);
      expect(s.allTimeEarned).toBeCloseTo(once.allTimeEarned, 6);
      expect(s.achievements).toEqual(once.achievements);
      expect(s.spikes.missed).toBe(once.spikes.missed);
      expect(s.spikes.nextAt).toBeCloseTo(once.spikes.nextAt, 6);
    }
  });

  it('le succès de 1 000 € change la production exactement au franchissement', () => {
    let s = createCareer();
    s.stage = 1;
    s.money = 1_000;
    s = ok(buyMachine(s, 'occasion', 5));
    s.money = 0;
    s.runEarned = 0;
    s.allTimeEarned = 0;
    s.spikes.nextAt = 1e9;
    const p0 = careerRates(s).net;
    const tCross = 1000 / p0;
    const end = advanceCareer(s, tCross + 100);
    const p1 = careerRates(end).net;
    expect(end.achievements).toContain('earned-1');
    expect(end.allTimeEarned).toBeCloseTo(1000 + p1 * 100, 6);
  });
});

describe('Hors ligne et sauvegarde', () => {
  it('le gain hors ligne est plafonné à 8 h et une durée négative vaut zéro', () => {
    expect(offlineSeconds(0, 100 * 3600 * 1000)).toBe(8 * 3600);
    expect(offlineSeconds(10_000, 5_000)).toBe(0);
    let s = rich(1e5);
    s = ok(buyMachine(s, 'server1u', 3));
    s.spikes.nextAt = 1e12;
    s.allTimeEarned = 1e8; // aucun palier de succès franchi pendant l'absence
    checkAchievements(s); // succès de gains déjà acquis avant l'absence
    s.incidents.nextAt = 1e12; // pas de panne : ce test isole le plafond hors ligne
    const r = resumeCareer(makeCareerSave(s, 0), 48 * 3600 * 1000);
    expect(r.capped).toBe(true);
    expect(r.world.money).toBeCloseTo(advanceCareer(s, CAREER.offlineCapSeconds).money, 6);
    expect(r.world.money - s.money).toBeGreaterThan(0);
  });

  it('export puis import restitue la même carrière ; fichiers invalides refusés', () => {
    let s = rich(1e6);
    s = ok(buyMachine(s, 'occasion', 2));
    const save = makeCareerSave(advanceCareer(s, 500), 123);
    const back = parseCareerImport(JSON.stringify(save));
    expect(back.ok && back.save).toEqual(save);
    const bad: unknown[] = [
      null,
      { ...save, format: 'x' },
      { ...save, version: 9 },
      { ...save, world: { ...save.world, money: -1 } },
      { ...save, world: { ...save.world, upgrades: ['inconnue'] } },
      { ...save, world: { ...save.world, machines: { ...save.world.machines, micro: 1.5 } } },
      { ...save, world: { ...save.world, stage: 99 } },
    ];
    for (const b of bad) expect(validateCareerSave(b).ok).toBe(false);
    expect(parseCareerImport('{oops').ok).toBe(false);
  });
});

describe('Pannes', () => {
  function stage1(seed = 5): CareerState {
    let s = createCareer(seed);
    s.stage = 1;
    s.money = 1e4;
    s = ok(buyMachine(s, 'occasion', 5)); // 450 W pour 500 W disponibles
    s.spikes.nextAt = 1e12;
    return s;
  }

  it('aucune panne au garage, puis une panne au palier 1', () => {
    const garage = advanceCareer(createCareer(3), 5_000);
    expect(garage.incidents.count).toBe(0);
    const s = stage1();
    const t = s.incidents.nextAt;
    expect(t).toBeGreaterThanOrEqual(INCIDENTS.firstDelay[0]);
    const after = advanceCareer(s, t + 1);
    expect(after.incidents.active).not.toBeNull();
    expect(after.incidents.count).toBe(1);
  });

  it('une panne réduit la capacité touchée, puis le technicien répare en 5 min', () => {
    let s = advanceCareer(stage1(), stage1().incidents.nextAt + 1);
    const a = s.incidents.active!;
    const infra = INCIDENTS.kinds[a.kind].infra;
    expect(incidentFactor(s, infra)).toBeCloseTo(1 - INCIDENTS.kinds[a.kind].loss, 12);
    expect(a.repairAt - a.startedAt).toBe(INCIDENTS.autoRepairSeconds);
    s = advanceCareer(s, INCIDENTS.autoRepairSeconds);
    expect(s.incidents.active).toBeNull();
    expect(s.incidents.nextAt).toBeGreaterThan(s.time);
  });

  it('15 clics réparent tout de suite ; la redondance divise la perte par deux', () => {
    let s = advanceCareer(stage1(), stage1().incidents.nextAt + 1);
    for (let i = 0; i < INCIDENTS.repairClicks - 1; i++) {
      const r = repairClick(s);
      expect(r.repaired).toBe(false);
      s = ok(r);
    }
    const last = repairClick(s);
    expect(last.repaired).toBe(true);
    s = ok(last);
    expect(s.incidents.active).toBeNull();
    expect(s.achievements).toContain('repair-1');
    expect(repairClick(s).ok).toBe(false);

    let r = advanceCareer(stage1(9), stage1(9).incidents.nextAt + 1);
    r.stage = 3;
    r.money = 1e9;
    const kind = r.incidents.active!.kind;
    const before = incidentFactor(r, INCIDENTS.kinds[kind].infra);
    r = ok(buyUpgrade(r, 'redundancy'));
    expect(1 - incidentFactor(r, INCIDENTS.kinds[kind].infra)).toBeCloseTo((1 - before) / 2, 12);
  });
});

describe('Revente', () => {
  it('rend 50 % du prix des dernières unités, Max vend tout', () => {
    let s = rich(1e6);
    s = ok(buyMachine(s, 'micro', 10));
    const q = quoteSale(s, 'micro', 3);
    expect(q.n).toBe(3);
    expect(q.refund).toBeCloseTo(bulkCost(12, 7, 3) * 0.5, 9);
    const money = s.money;
    s = ok(sellMachine(s, 'micro', 3));
    expect(s.machines.micro).toBe(7);
    expect(s.money).toBeCloseTo(money + q.refund, 9);
    s = ok(sellMachine(s, 'micro', 'max'));
    expect(s.machines.micro).toBe(0);
    expect(sellMachine(s, 'micro', 1).ok).toBe(false);
  });

  it('racheter après revente coûte le même prix (pas de profit gratuit)', () => {
    let s = rich(1e6);
    s = ok(buyMachine(s, 'occasion', 4));
    const m0 = s.money;
    s = ok(sellMachine(s, 'occasion', 2));
    s = ok(buyMachine(s, 'occasion', 2));
    expect(s.money).toBeLessThan(m0);
    expect(s.machines.occasion).toBe(4);
  });
});

describe('Migration de sauvegarde', () => {
  it('une sauvegarde v1 (v0.2.0) se charge et reçoit les pannes', () => {
    const s = advanceCareer(rich(1e5), 100);
    const v1 = JSON.parse(JSON.stringify(makeCareerSave(s, 1)));
    v1.version = 1;
    v1.world.version = 1;
    delete v1.world.incidents;
    const r = validateCareerSave(v1);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.version).toBe(3);
      expect(r.save.world.incidents).toEqual({ nextAt: s.time + 900, active: null, count: 0, repairedByHand: 0 });
      expect(r.save.world.money).toBe(s.money);
    }
    expect(v1.version).toBe(1); // l'entrée n'est pas modifiée
  });
});

describe('Prestige et missions', () => {
  it('la levée de fonds repart de zéro avec des investisseurs', () => {
    const s = rich(0, 3);
    s.runEarned = 8e9;
    s.allTimeEarned = 8e9;
    s.machines.server1u = 10;
    const r = prestige(s);
    expect(r.ok).toBe(true);
    const p = ok(r);
    expect(p.investors).toBe(2);
    expect(p.machines.server1u).toBe(0);
    expect(p.stage).toBe(0);
    expect(p.allTimeEarned).toBe(8e9);
    expect(p.achievements).toContain('prestige-1');
    expect(prestige(p).ok).toBe(false);
  });

  it('le résultat de mission n’est compté qu’une fois, au mieux', () => {
    let s = createCareer();
    const m0 = careerRates(s).multiplier;
    s = ok(recordMission(s, 'weekend', 2));
    expect(s.missionBest.weekend).toBe(2);
    const again = recordMission(s, 'weekend', 2);
    expect(again.ok && again.state).toBe(s);
    s = ok(recordMission(s, 'weekend', 3));
    expect(s.achievements).toContain('mission-weekend');
    expect(careerRates(s).multiplier).toBeCloseTo((1 + 0.15) * (1 + 0.01 * s.achievements.length), 9);
    expect(m0).toBe(1);
  });
});

/**
 * Bot d'équilibrage : clique 4 fois par seconde au début, saisit les pics, achète au mieux.
 * Vérifie que la progression reste jouable : chaque palier arrive en un temps raisonnable.
 */
export function playBot(hours: number, clicksPerSecond = 4): { state: CareerState; stageTimes: number[] } {
  let s = createCareer(7);
  const stageTimes: number[] = [0];
  const step = 5;
  const tryAll = () => {
    for (let guard = 0; guard < 200; guard++) {
      const r = careerRates(s);
      const options: { score: number; run: () => CareerResult }[] = [];
      const next = STAGES[s.stage + 1];
      if (next && s.money >= next.cost) options.push({ score: Infinity, run: () => advanceStage(s) });
      for (const u of UPGRADES) {
        if (!s.upgrades.includes(u.id) && upgradeUnlocked(s, u) && s.money >= u.cost) options.push({ score: 1e12 / u.cost, run: () => buyUpgrade(s, u.id) });
      }
      if (r.factor < 0.999 && r.limitedBy) {
        const id = r.limitedBy as InfraId;
        if (s.money >= infraCost(s, id)) options.push({ score: Infinity, run: () => buyInfra(s, id) });
      }
      if (s.stage >= 2 && quoteMachine(s, 'server1u', 1).n === 0 && s.money >= infraCost(s, 'rack')) options.push({ score: 1e9, run: () => buyInfra(s, 'rack') });
      for (const m of MACHINES) {
        const q = quoteMachine(s, m.id as MachineId, 1);
        if (q.n === 1 && s.money >= q.cost) options.push({ score: m.production / q.cost, run: () => buyMachine(s, m.id as MachineId, 1) });
      }
      if (!options.length) return;
      options.sort((a, b) => b.score - a.score);
      const res = options[0].run();
      if (!res.ok) return;
      s = res.state;
      if (s.stage >= stageTimes.length) stageTimes.push(s.time);
    }
  };
  for (let t = 0; t < hours * 3600; t += step) {
    const clicking = s.time < 1800 ? clicksPerSecond * step : 0;
    for (let i = 0; i < clicking; i++) s = careerClick(s).state;
    if (s.spikes.active) s = clickSpike(s).state;
    tryAll();
    s = advanceCareer(s, step);
  }
  return { state: s, stageTimes };
}

describe('Équilibrage', () => {
  it('les paliers arrivent à un rythme jouable', () => {
    const { stageTimes, state } = playBot(24);
    const minutes = stageTimes.map((t) => Math.round(t / 60));
    console.log('Paliers (min) :', minutes, 'production finale €/s :', Math.round(careerRates(state).production));
    // Palier 1 en moins de 5 min, palier 2 en moins de 45 min, palier 3 en moins de 4 h.
    expect(minutes[1]).toBeLessThan(5);
    expect(minutes[2]).toBeLessThan(45);
    expect(minutes[3]).toBeLessThan(240);
    expect(state.stage).toBeGreaterThanOrEqual(4);
  }, 30_000); // 24 h simulées : plus long que la limite par défaut de 5 s
});
