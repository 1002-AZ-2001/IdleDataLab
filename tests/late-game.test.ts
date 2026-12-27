import { describe, expect, it } from 'vitest';
import { HISTORIC_EVENTS } from '../src/content/events';
import { ALL_PARTS, GAME_VERSION, GENERATION, RESEARCH_FAMILIES, START_YEAR, UPGRADES, WEEKS_PER_YEAR, partFor, partsOf, slotsOf, type SlotDef } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import {
  RESEARCH_IDS,
  chooseHardware,
  createGame,
  drawEvents,
  eraTech,
  nextPartYear,
  partCost,
  partsAvailable,
  partsShown,
  partsToResearch,
  research,
  researchItems,
  startProduct,
  tick,
  type GameState,
  type Result,
} from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { rivalLogoSvg } from '../src/ui/common/logoArt';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const family = (id: string): SlotDef => RESEARCH_FAMILIES.find((sl) => sl.id === id)!;
/** Première semaine de l'année `y`, événements de l'année déjà tirés. */
const at = (y: number, patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: (y - START_YEAR) * WEEKS_PER_YEAR + 1, lastEventYear: y, rp: 1_000_000, ...patch });
/** Tous les composants écrits d'avance, déjà recherchés. */
const FIXED = RESEARCH_IDS.filter((id) => id.startsWith('part:'));

describe('lot 62 : contenu de 2018 à 2026', () => {
  it('vingt composants, à leur année et avec leur Technique', () => {
    const want: Record<string, [string, number, number][]> = {
      cpu: [['Intol Core hybride', 2021, 575], ['Intol Core Ultro (puce IA)', 2023, 620], ['Pomme M5', 2025, 670]],
      ram: [['32 Go DDR5', 2021, 410], ['64 Go LPCAMM2', 2024, 440]],
      board: [['Bus PCI Express 5', 2021, 310], ['Chipset à USB4', 2024, 340]],
      storage: [['SSD PCI Express 5', 2023, 460]],
      gpu: [['Images créées par IA', 2022, 420], ['Multi-images par IA', 2025, 480]],
      sound: [['Bluetooth LE Audio', 2022, 390]],
      psu: [['Format ATX 3.0', 2022, 400]],
      battery: [['Charge 120 W', 2020, 370], ['Silicium-carbone', 2023, 430]],
      screen: [['OLED tandem', 2024, 450]],
      io: [['USB4', 2021, 375], ['Wi-Fi 7', 2024, 450]],
      kernel: [['Lunix en Rouille', 2022, 620]],
      drivers: [['Accélérateur IA', 2023, 460]],
      ui: [['Assistant conversationnel', 2023, 350]],
    };
    expect(Object.values(want).flat()).toHaveLength(20);
    for (const [slot, parts] of Object.entries(want)) expect(family(slot).parts.slice(-parts.length).map((c) => [c.label, c.year, c.tech]), slot).toEqual(parts);
  });

  it('les nouveaux identifiants n’entrent pas dans la migration des vieilles parties', () => {
    for (const c of ALL_PARTS.filter((x) => x.year > 2020 || x.label === 'Charge 120 W')) expect(c.id).toMatch(/\d[a-z]$/);
  });

  it('cinq recherches', () => {
    const of = (id: string) => UPGRADES.find((u) => u.id === id);
    expect(of('chiplets')).toMatchObject({ year: 2019, cost: 4000, effect: 'slotCost', value: -0.1, target: 'cpu' });
    expect(of('euv')).toMatchObject({ year: 2019, cost: 4300, effect: 'slotTech', value: 0.1, target: 'cpu' });
    expect(of('reparabilite')).toMatchObject({ year: 2021, cost: 4500, effect: 'fans', value: 0.1 });
    expect(of('maj-longues')).toMatchObject({ year: 2023, cost: 5000, effect: 'catReview', value: 0.3, target: 'mobile' });
    expect(of('ia-generative')).toMatchObject({ year: 2023, cost: 5200, effect: 'dev', value: 0.1 });
  });

  it('cinq événements historiques ; une prévision reste une prévision', () => {
    expect(HISTORIC_EVENTS.slice(-5).map((e) => [e.year, e.kind, e.target, e.value, e.weeks])).toEqual([
      [2020, 'market', 'portable', 1.25, 48],
      [2021, 'shortage', 'cpu', 0.6, 48],
      [2022, 'market', 'pc', 0.8, 48],
      [2023, 'market', 'server', 1.4, 96],
      [2026, 'shortage', 'ram', 1, 72],
    ]);
    for (const y of [2021, 2026]) expect(HISTORIC_EVENTS.find((e) => e.year === y)!.fact).toContain('prévoit');
    expect(drawEvents(2021)[0].lines[0]).toBe('Processeur : +60 % pendant 48 semaines.');
  });

  it('trois concurrents, chacun avec son logo', () => {
    const of = (id: string) => COMPANIES.find((c) => c.id === id);
    expect(of('xiaomiam')).toMatchObject({ label: 'Xiaomiam', from: 2018, to: null, quality: 6.5, archs: [{ arch: 'mobile', from: 2018 }] });
    expect(of('nvidion')).toMatchObject({ label: 'Nvidion', from: 2020, to: null, quality: 8, archs: [{ arch: 'server', from: 2020 }, { arch: 'supercalc', from: 2020 }] });
    expect(of('valvo')).toMatchObject({ label: 'Valvo', from: 2022, to: null, quality: 7.5, archs: [{ arch: 'handheld', from: 2022 }] });
    for (const id of ['xiaomiam', 'nvidion', 'valvo']) expect(rivalLogoSvg(id)).toMatch(/^<rect width="48" height="48"/);
  });
});

describe('lot 62 : générations sans fin', () => {
  const last = (sl: SlotDef) => sl.parts[sl.parts.length - 1];

  it('rien avant 2029, puis une par famille tous les trois ans', () => {
    for (const sl of RESEARCH_FAMILIES) {
      expect(partsOf(sl, 2028), sl.id).toEqual(sl.parts);
      const count = (y: number) => partsOf(sl, y).length - sl.parts.length;
      expect([2029, 2031, 2032, 2100].map(count), sl.id).toEqual([1, 1, 2, 24]);
    }
    expect(partsOf(family('cpu'), 2032).slice(-2)).toMatchObject([
      { id: 'cpu-g1', label: 'Processeur 2029', year: 2029 },
      { id: 'cpu-g2', label: 'Processeur 2032', year: 2032 },
    ]);
  });

  it('hausse fixe, Technique et coût toujours en hausse', () => {
    for (const sl of RESEARCH_FAMILIES) {
      const gain = Math.round(last(sl).tech * GENERATION.step);
      const all = partsOf(sl, 2100);
      all.slice(sl.parts.length).forEach((c, i) => expect(c.tech, c.id).toBe(last(sl).tech + gain * (i + 1)));
      for (let i = sl.parts.length; i < all.length; i++) expect(all[i].cost, all[i].id).toBeGreaterThan(all[i - 1].cost);
    }
  });

  it('les attentes suivent les générations', () => {
    expect(eraTech(2028)).toBe(eraTech(2026));
    expect(eraTech(2029)).toBeGreaterThan(eraTech(2028));
    expect(eraTech(2101)).toBeGreaterThan(eraTech(2098));
  });

  it('retrouve une génération par son identifiant, refuse un identifiant falsifié', () => {
    const cpu = family('cpu');
    expect(partFor(cpu, 'cpu13')?.label).toBe('Pomme M1');
    expect(partFor(cpu, 'cpu-g2')).toEqual(partsOf(cpu, 2032).at(-1));
    for (const id of ['cpu-g0', 'cpu-g01', 'cpu-g', 'cpu-g-1', 'cpu-g1.5', 'cpu-g1e3', 'ram-g1', 'zzz-g1']) expect(partFor(cpu, id), id).toBeUndefined();
  });

  it('prochaine sortie : toujours connue', () => {
    expect([1970, 2024, 2025, 2028, 2029, 2031, 2032, 2100].map((y) => nextPartYear(at(y)))).toEqual([1971, 2025, 2029, 2029, 2032, 2032, 2035, 2101]);
  });

  it('la recherche montre au plus une génération à venir, et les débloque dans l’ordre', () => {
    const gens = (y: number) => researchItems(at(y, { researched: FIXED })).filter((x) => x.id.startsWith('part:cpu-g')).map((x) => [x.id, x.state, x.lock]);
    expect(gens(2010)).toEqual([]);
    expect(gens(2028)).toEqual([['part:cpu-g1', 'locked', 'Sort en 2029.']]);
    expect(gens(2032)).toEqual([
      ['part:cpu-g1', 'ready', null],
      ['part:cpu-g2', 'locked', 'Il faut d’abord : Processeur 2029.'],
      ['part:cpu-g3', 'locked', 'Sort en 2035.'],
    ]);
    const s = at(2032, { researched: FIXED });
    expect(research(s, 'part:cpu-g2').ok).toBe(false);
    expect(ok(research(ok(research(s, 'part:cpu-g1')), 'part:cpu-g2')).researched).toContain('part:cpu-g2');
  });

  it('la fenêtre Composants montre la prochaine génération, puis la propose', () => {
    const ids = (s: GameState) => partsShown(s, 'pc', 0).map((c) => c.id);
    expect(ids(at(2027, { researched: FIXED }))).toEqual(['cpu13b', 'cpu13c', 'cpu13d', 'cpu-g1']);
    const s = at(2029, { researched: FIXED });
    expect(partsToResearch(s, 'pc', 0).map((c) => c.id)).toEqual(['cpu-g1']);
    const n = ok(research(s, 'part:cpu-g1'));
    expect(partsAvailable(n, 'pc', 0).at(-1)!.id).toBe('cpu-g1');
    expect(ids(n)).toEqual(['cpu13c', 'cpu13d', 'cpu-g1', 'cpu-g2']);
  });

  it('la nouvelle année annonce les générations sorties', () => {
    const eve = at(2029, { researched: FIXED, lastEventYear: 2028 });
    const n = ok(tick({ ...eve, week: eve.week - 1 }));
    const news = n.inbox.find((i) => i.title.startsWith('2029 : nouveaux composants'))!;
    expect(news.lines).toHaveLength(RESEARCH_FAMILIES.length + 1);
    expect(news.lines[0]).toBe(`Processeur : Processeur 2029 (${partCost(partFor(family('cpu'), 'cpu-g1')!)} pts)`);
  });

  const withProduct = (y: number): GameState => {
    let s = at(y, { researched: FIXED, archs: ['pc'] });
    s = { ...s, cash: s.cash + 1e13, ledger: [...s.ledger, { id: 'riche', week: 1, amount: 1e13, kind: 'vente', label: 'test' }] };
    s = ok(research(s, 'part:cpu-g1'));
    s = ok(startProduct(s, 'pc', 'bureau', 'Futur'));
    s = { ...s, products: s.products.map((p) => ({ ...p, status: 'needHardware' as const })) };
    const parts = slotsOf('pc').map((sl, i) => (i ? sl.parts[0].id : 'cpu-g1'));
    return ok(chooseHardware(s, s.products[0].id, parts, parts.map(() => 'normal' as const)));
  };

  it('un produit fabriqué avec une génération se recharge', () => {
    const s = withProduct(2030);
    expect(s.version).toBe(GAME_VERSION);
    const v = validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
    if (!v.ok) throw new Error(v.error);
    expect(v.save.world.products[0].parts![0]).toBe('cpu-g1');
    expect(v.save.world.researched).toContain('part:cpu-g1');
  });

  it('une sauvegarde avec une génération pas encore sortie, ou inventée, est refusée', () => {
    const open = (w: GameState) => validateSave(makeSave(w, 1)).ok;
    const base = at(2030, { researched: FIXED });
    expect(open({ ...base, researched: [...FIXED, 'part:cpu-g1'] })).toBe(true);
    for (const id of ['cpu-g2', 'cpu-g0', 'cpu-g01', 'cpu-g999', 'zzz-g1']) expect(open({ ...base, researched: [...FIXED, `part:${id}`] }), id).toBe(false);
    const s = withProduct(2030);
    expect(open(s)).toBe(true);
    for (const id of ['cpu-g2', 'cpu-g0', 'cpu-g01', 'ram-g1']) expect(open({ ...s, products: s.products.map((p) => ({ ...p, parts: [id, ...p.parts!.slice(1)] })) }), id).toBe(false);
  });

  it('une partie déjà en 2040 retrouve tout de suite de quoi rechercher', () => {
    const before = FIXED.filter((id) => ALL_PARTS.some((c) => `part:${c.id}` === id && c.year <= 2020 && c.id !== 'b6b'));
    const s = at(2040, { researched: before });
    expect(validateSave(makeSave(s, 1)).ok).toBe(true);
    expect(researchItems(s).filter((x) => x.kind === 'part' && x.state === 'ready')).toHaveLength(RESEARCH_FAMILIES.length);
  });
});
