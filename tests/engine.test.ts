import { describe, expect, it } from 'vitest';
import { at, SATURDAY, SCENARIO, SUNDAY } from '../src/content/scenario';
import {
  advanceTo,
  computeRates,
  createNewGame,
  objectives,
  profit,
} from '../src/game/engine';
import { roundCents } from '../src/game/format';
import { forecast } from '../src/game/forecast';
import { buyDevice, installDevice, signBackup, signGaming, signRender, startClock } from '../src/game/commands';
import {
  nightStrategy,
  ok,
  saturatedStrategy,
  setupBase,
  SLOT_SAT_20,
  SLOT_SUN_05,
  upgradeStrategy,
} from './helpers';

const END = SCENARIO.durationMin;
const SAT_20 = at(SATURDAY, 20);
const SAT_22 = at(SATURDAY, 22);

function segmentAt(s: ReturnType<typeof advanceTo>, t: number) {
  const seg = s.history.find((h) => h.from <= t && t < h.to);
  if (!seg) throw new Error(`Aucun segment à ${t}`);
  return seg;
}

describe('Temps du scénario', () => {
  it('dure 61 h de vendredi 18:00 à lundi 07:00', () => {
    expect(END).toBe(61 * 60);
    expect(at(SATURDAY, 20)).toBe(26 * 60);
    expect(at(SUNDAY, 7)).toBe(37 * 60);
  });
});

describe('Prévision du samedi, sauvegarde à 20 h, lien à 1 000', () => {
  const end = forecast(saturatedStrategy());

  it('pic demandé de 1 140 Mbit/s, dépassement de 140 à 20 h, servi plafonné à 1 000', () => {
    const seg = segmentAt(end, SAT_20);
    const demand = seg.gamingDemand + seg.backupDemand;
    expect(demand).toBe(1140);
    expect(demand - seg.capMbps).toBe(140);
    expect(seg.gamingServed + seg.backupServed).toBeCloseTo(1000, 9);
    expect(end.stats.peakDemandMbps).toBe(1140);
    expect(end.stats.peakAt).toBe(SAT_20);
  });

  it('la saturation est journalisée à 20 h avec la valeur du dépassement', () => {
    const sat = end.journal.find((e) => e.kind === 'saturation-start');
    expect(sat?.t).toBe(SAT_20);
    expect(sat?.text).toContain('1 140 Mbit/s');
    expect(sat?.text).toMatch(/Dépassement de 140/);
  });

  it('le bilan signale la saturation et la perte de la prime', () => {
    expect(end.contracts.gaming.tournament.status).toBe('lost');
    expect(end.stats.saturationMinutes).toBeGreaterThan(0);
    const objs = objectives(end);
    expect(objs.find((o) => o.id === 'tournament')?.met).toBe(false);
    expect(end.journal.some((e) => e.kind === 'tournament-lost')).toBe(true);
    // La sauvegarde continue après son créneau nominal et finit quand même avant l'échéance.
    expect(end.contracts.backup.status).toBe('delivered');
    expect(end.contracts.backup.deliveredAt!).toBeGreaterThan(SAT_22);
  });
});

describe('Stratégie planning : départ dimanche 02 h', () => {
  const end = advanceTo(nightStrategy(), END);

  it('sauvegarde finie à 04 h, pic gaming samedi 720, marge 280, prime acquise', () => {
    expect(end.contracts.backup.deliveredAt).toBe(at(SUNDAY, 4));
    const seg = segmentAt(end, SAT_20);
    expect(seg.gamingDemand).toBe(720);
    expect(seg.capMbps - seg.gamingDemand - seg.backupDemand).toBe(280);
    expect(end.contracts.gaming.tournament.status).toBe('won');
    expect(end.stats.saturationMinutes).toBe(0);
  });

  it('énergie 2,24 € et bénéfice 249,76 €', () => {
    expect(roundCents(end.ledger.energy)).toBe(2.24);
    expect(roundCents(profit(end))).toBe(249.76);
    expect(objectives(end).every((o) => o.met)).toBe(true);
  });
});

describe('Stratégie investissement : lien 2 500, départ samedi 20 h', () => {
  const start = upgradeStrategy();
  const end = advanceTo(start, END);

  it('demande de 1 140 intégralement servie à 20 h, livraison 22 h, prime acquise', () => {
    const seg = segmentAt(end, SAT_20);
    expect(seg.gamingDemand + seg.backupDemand).toBe(1140);
    expect(seg.gamingServed + seg.backupServed).toBe(1140);
    expect(end.contracts.backup.deliveredAt).toBe(SAT_22);
    expect(end.contracts.gaming.tournament.status).toBe('won');
  });

  it('achat de 100 € débité une seule fois et bénéfice 149,76 €', () => {
    expect(start.ledger.upgrades).toBe(100);
    expect(end.ledger.upgrades).toBe(100);
    expect(end.journal.filter((e) => e.kind === 'upgrade')).toHaveLength(1);
    expect(roundCents(profit(end))).toBe(149.76);
    expect(objectives(end).every((o) => o.met)).toBe(true);
  });
});

describe('Échéance exacte : départ dimanche 05 h', () => {
  it('livraison comptée à 07 h et paiement de 110 € une seule fois', () => {
    let s = setupBase();
    s = ok(signBackup(s, SLOT_SUN_05));
    s = ok(startClock(s));
    const end = advanceTo(s, END);
    expect(end.contracts.backup.status).toBe('delivered');
    expect(end.contracts.backup.deliveredAt).toBe(at(SUNDAY, 7));
    expect(end.ledger.revenue.backup).toBe(110);
    expect(end.journal.filter((e) => e.kind === 'backup-delivered')).toHaveLength(1);
    expect(end.journal.some((e) => e.kind === 'backup-failed')).toBe(false);
  });

  it('livraison comptée même en avançant exactement jusqu’à 07 h en plusieurs fois', () => {
    let s = setupBase();
    s = ok(signBackup(s, SLOT_SUN_05));
    s = ok(startClock(s));
    for (const t of [at(SUNDAY, 5), at(SUNDAY, 6, 59.9999), at(SUNDAY, 7), at(SUNDAY, 7), END]) s = advanceTo(s, t);
    expect(s.contracts.backup.deliveredAt).toBe(at(SUNDAY, 7));
    expect(s.ledger.revenue.backup).toBe(110);
  });
});

describe('Rendu pendant le tournoi', () => {
  it('aucun travail CPU pendant le tournoi, reprise exacte du reste à 22 h', () => {
    let s = nightStrategy();
    // Accepter le rendu samedi 18 h : 2 h à 4 unités avant le tournoi = 8 unités-heures.
    s = advanceTo(s, at(SATURDAY, 18));
    s = ok(signRender(s));
    s = advanceTo(s, SAT_20);
    expect(s.contracts.render.remainingUnitMin).toBeCloseTo(8 * 60, 9);
    s = advanceTo(s, SAT_22);
    // Gaming sur les 8 unités : aucun travail.
    expect(s.contracts.render.remainingUnitMin).toBeCloseTo(8 * 60, 9);
    const seg = segmentAt(s, at(SATURDAY, 21));
    expect(seg.cpuGaming).toBe(8);
    expect(seg.cpuRender).toBe(0);
    expect(s.journal.some((e) => e.kind === 'render-paused' && e.t === SAT_20)).toBe(true);
    const end = advanceTo(s, END);
    expect(end.journal.some((e) => e.kind === 'render-resumed' && e.t === SAT_22)).toBe(true);
    // Reprise du travail restant : 8 unités-heures à 4 unités = 2 h → minuit.
    expect(end.contracts.render.deliveredAt).toBe(at(SUNDAY, 0));
    expect(end.ledger.revenue.render).toBe(40);
  });

  it('à 4 unités libres, 16 unités-heures prennent 4 h', () => {
    let s = nightStrategy();
    s = ok(signRender(s));
    const end = advanceTo(s, END);
    expect(end.contracts.render.deliveredAt).toBe(4 * 60);
  });
});

describe('Règles de répartition', () => {
  it('le réseau applique le même facteur à toutes les demandes', () => {
    let s = advanceTo(saturatedStrategy(), SAT_20 + 30);
    const r = computeRates(s);
    expect(r.netFactor).toBeCloseTo(1000 / 1140, 12);
    expect(r.gamingServed / r.gamingDemand).toBeCloseTo(r.backupServed / r.backupDemand, 12);
    s = advanceTo(s, SAT_22);
    expect(s.contracts.gaming.tournament.status).toBe('lost');
  });

  it('demande nulle : rien n’est servi', () => {
    let s = createNewGame();
    s = ok(installDevice(s, s.inventory[0].uid, 1));
    const r = computeRates(s);
    expect(r.totalDemand).toBe(0);
    expect(r.netFactor).toBe(0);
  });
});

describe('Parcours complet depuis une partie neuve', () => {
  it('chacune des deux stratégies atteint les trois objectifs', () => {
    for (const make of [nightStrategy, upgradeStrategy]) {
      const end = advanceTo(make(), END);
      expect(end.finished).toBe(true);
      expect(end.time).toBe(END);
      expect(objectives(end).map((o) => o.met)).toEqual([true, true, true]);
    }
  });

  it('une partie terminée n’avance plus et refuse les commandes', () => {
    const end = advanceTo(nightStrategy(), END);
    const again = advanceTo(end, END + 1000);
    expect(again).toEqual(end);
    expect(buyDevice(end, 'nas').ok).toBe(false);
  });

  it('le gaming ne peut pas être signé sans serveur', () => {
    const r = signGaming(createNewGame());
    expect(r.ok).toBe(false);
  });

  it('la sauvegarde à 20 h reste possible si on signe avant', () => {
    const s = ok(signBackup(setupBase(), SLOT_SAT_20));
    expect(s.contracts.backup.slotStart).toBe(SLOT_SAT_20);
  });
});
