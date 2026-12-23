import { describe, expect, it } from 'vitest';
import { ARCHS, FAN, FUNDAMENTAL, GAME_VERSION, SCALE, TUNE, PHASES, SALES_CURVE, START_CASH, UPGRADES, WEEKLY_COST, WEEKS_PER_YEAR, slotsOf } from '../src/content/hardware';
import {
  ack,
  eur,
  cannibalizedBy,
  discountProduct,
  retireProduct,
  salePrice,
  prefillHardware,
  prefillStyle,
  successorName,
  baseScore,
  chooseHardware,
  chooseStyle,
  createGame,
  dateLabel,
  devProduct,
  drawEvents,
  recallSpent,
  releaseUnitCost,
  flawChance,
  ignoreFlaw,
  recallCost,
  recallProduct,
  seeded,
  marketMult,
  partById,
  shortageFactor,
  shortageOf,
  nextAction,
  partsAvailable,
  productTotals,
  releaseProduct,
  startProduct,
  tick,
  waitingDecision,
  weekLedger,
  type GameState,
  type Result,
  researchItems,
  openRoute,
  closeRoute,
  routeLock,
  routesUpkeep,
  exportBoost,
  bonusFor,
  affinityKnown,
  patentIncome,
  marketCurve,
  marketShareAt,
  marketTrend,
  audienceSize,
  hypeBoost,
  research,
  bonus,
  fundamentalCost,
  fundamentalLevel,
  hire,
  moveTo,
  nextLocation,
  locationDef,
  locIndex,
  archLock,
  investmentLock,
  acquire,
  acquireLock,
  acquirePrice,
  subsidiaryIncome,
  isSubsidiary,
  rivalPressure,
  companyShares,
  targetPoints,
  phaseForecast,
  expectedTotal,
  archDef,
  audienceDef,
  phaseWeeks,
} from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import type { Tune } from '../src/content/hardware';
import { HISTORIC_EVENTS } from '../src/content/events';
import { INVESTMENTS } from '../src/content/career';
import { COMPANIES, SUB } from '../src/content/rivals';
import { cartonsFor, LAYOUT, sceneOf, screenEra, viewKey } from '../src/ui/game/scene/sceneModel';
import { createScenePref, pickScene, sceneMode, setSceneMode } from '../src/ui/game/scene/prefs';
import { shouldAnimate } from '../src/ui/game/scene/animate';
import { webgl2Supported, webglAvailable } from '../src/ui/game/scene/webgl';
import { posterDataUrl } from '../src/ui/game/scene/posterTexture';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PreviewArt } from '../src/ui/game/Preview';

function ok(r: Result): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function ticks(s: GameState, k: number): GameState {
  let n = s;
  for (let i = 0; i < k; i++) n = ok(tick(n));
  return n;
}

function clear(s: GameState): GameState {
  let n = s;
  for (const i of n.inbox.filter((x) => x.kind !== 'review')) n = ok(ack(n, i.id));
  return n;
}

/** Partie neuve avec le micro-ordinateur déjà disponible (il apparaît en 1975 dans une vraie partie). */
function newGame(): GameState {
  const g = createGame();
  return { ...g, archs: [...g.archs, 'pc'] };
}

const eurFmt = (c: number) => eur(c);
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);

/** Un PC complet : conception, matériel, prototype, style, finitions. */
/**
 * Lot 29 : ramène une partie à l'échelle d'avant (÷ SCALE), pour simuler une sauvegarde v14 ou plus ancienne.
 * Inverse exact de la migration 14 → 15 (les valeurs des parties de test sont des multiples de SCALE).
 */
function oldScale<T>(world: T): T {
  const w = JSON.parse(JSON.stringify(world)) as Record<string, any>;
  const d = (v: unknown) => (typeof v === 'number' ? v / SCALE : v);
  w.cash = d(w.cash);
  w.fans = d(w.fans);
  for (const e of w.ledger ?? []) e.amount = d(e.amount);
  for (const p of w.products ?? []) {
    p.fansGained = d(p.fansGained);
    if ('fanUnits' in p) p.fanUnits = d(p.fanUnits);
    for (const h of p.history ?? []) for (const k of ['units', 'revenue', 'cost', 'rivals']) h[k] = d(h[k]);
  }
  for (const e of w.staff ?? []) e.salary = d(e.salary);
  for (const c of w.contracts ?? []) { c.pay = d(c.pay); c.penalty = d(c.penalty); }
  for (const x of w.subsidiaries ?? []) x.price = d(x.price);
  return w as T;
}

/** Réglage Normal sur `n` emplacements (lot 27). */
const N = (n: number): Tune[] => Array.from({ length: n }, (): Tune => 'normal');

function buildPc(s: GameState, name: string, parts = ['cpu2', 'ram2', 'mb2'], tune: Tune[] = [], style = { shape: 'tour', finish: 'metal', color: 'noir' }, audience: 'joueurs' | 'bureau' | 'entreprises' = 'joueurs'): GameState {
  let n = ok(startProduct(s, 'pc', audience, name));
  const id = devProduct(n)!.id;
  n = ticks(n, PHASES[0].weeks);
  // Lot 8 : le micro-ordinateur a 6 emplacements ; on complète avec les composants de 1970 réglés en Normal.
  const slots = slotsOf('pc');
  const full = slots.map((sl, i) => parts[i] ?? sl.parts[0].id);
  const eff = slots.map((_, i): Tune => tune[i] ?? 'normal');
  n = ok(chooseHardware(n, id, full, eff));
  n = ticks(n, PHASES[1].weeks);
  n = ok(chooseStyle(n, id, style));
  n = ticks(n, PHASES[2].weeks);
  return n;
}

describe('calendrier et charges', () => {
  it('une semaine coûte le loyer et n’est traitée qu’une fois', () => {
    const s = newGame();
    expect(dateLabel(1)).toBe('1970 · M1 · S1');
    expect(dateLabel(WEEKS_PER_YEAR + 1)).toBe('1971 · M1 · S1');
    const a = ok(tick(s));
    expect(a.week).toBe(2);
    expect(a.cash).toBe(START_CASH - WEEKLY_COST);
    expect(tick({ ...a, week: 1 }).ok).toBe(false);
  });
});

describe('développement', () => {
  it('suit les étapes : architecture → conception → matériel → prototype → style → finitions → testeurs', () => {
    let s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    const id = devProduct(s)!.id;
    expect(s.products[0].status).toBe('conception');
    expect(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)).ok).toBe(false);
    s = ticks(s, PHASES[0].weeks);
    expect(s.products[0].status).toBe('needHardware');
    expect(waitingDecision(s)).toBe(true);
    expect(nextAction(s).kind).toBe('hardware');
    expect(chooseHardware(s, id, ['cpu3', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)).ok).toBe(false); // pas encore sorti
    expect(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], ['perf', 'perf', 'turbo', 'eco', 'eco', 'eco'] as unknown as Tune[]).ok).toBe(false); // réglage inconnu
    s = ok(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)));
    s = ticks(s, PHASES[1].weeks);
    expect(nextAction(s).kind).toBe('style');
    s = ok(chooseStyle(s, id, { shape: 'tour', finish: 'metal', color: 'noir' }));
    s = ticks(s, PHASES[2].weeks);
    const p = s.products[0];
    expect(p.status).toBe('review');
    expect(p.reviews).toHaveLength(4);
    expect(p.dev).toHaveLength(PHASES.reduce((a, x) => a + x.weeks, 0));
    expect(p.tech).toBe(p.dev.reduce((a, d) => a + d.tech, 0));
    expect(nextAction(s).kind).toBe('release');
    expect(sum(s)).toBe(s.cash);
  });

  it('un seul produit à la fois, et un nom unique', () => {
    const s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    expect(startProduct(s, 'pc', 'bureau', 'Autre').ok).toBe(false);
    expect(startProduct(newGame(), 'server', 'entreprises', 'Srv').ok).toBe(false); // pas assez de fans
  });

  it('la note récompense le bon équilibre, le bon style et la bonne clientèle', () => {
    const good = buildPc(newGame(), 'Atlas');
    const bad = buildPc(newGame(), 'Brick', ['cpu1', 'ram1', 'mb1'], [], { shape: 'rack', finish: 'plastique', color: 'blanc' }, 'entreprises');
    expect(good.products[0].score!).toBeGreaterThan(bad.products[0].score!);
    expect(good.products[0].score!).toBeGreaterThanOrEqual(6);
    expect(baseScore(good, good.products[0]).score).toBeLessThanOrEqual(10);
  });

  it('les testeurs donnent toujours les mêmes notes pour la même partie', () => {
    const a = buildPc(newGame(), 'Atlas');
    const b = buildPc(newGame(), 'Atlas');
    expect(a.products[0].reviews.map((r) => r.score)).toEqual(b.products[0].reviews.map((r) => r.score));
  });
});

describe('sortie et ventes', () => {
  it('les ventes montent puis baissent, et le produit sort du catalogue avec un rapport', () => {
    let s = buildPc(newGame(), 'Atlas');
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    expect(s.fans).toBeGreaterThan(0);
    for (let i = 0; i < SALES_CURVE.length + 1; i++) s = clear(ok(tick(s)));
    const p = s.products[0];
    expect(p.status).toBe('retired');
    expect(p.history).toHaveLength(SALES_CURVE.length);
    const u = p.history.map((h) => h.units);
    const peak = u.indexOf(Math.max(...u));
    expect(peak).toBeGreaterThan(0);
    expect(u[u.length - 1]).toBeLessThan(u[peak]);
    const t = productTotals(p);
    expect(t.units).toBeGreaterThan(15);
    expect(t.profit).toBe(t.units * (p.unitPrice - p.unitCost));
    expect(t.share).toBeGreaterThan(0);
    expect(new Set(s.ledger.map((e) => e.id)).size).toBe(s.ledger.length);
    expect(sum(s)).toBe(s.cash);
    expect(weekLedger(s).at(-1)!.cash).toBe(s.cash);
  });

  it('un premier PC rentable laisse plus d’argent qu’au départ', () => {
    let s = buildPc(newGame(), 'Atlas');
    s = ok(releaseProduct(s, s.products[0].id, 'juste'));
    for (let i = 0; i < SALES_CURVE.length; i++) s = clear(ok(tick(s)));
    expect(s.cash).toBeGreaterThan(START_CASH);
  });

  it('les fans rendent le serveur recherchable ; une nouvelle année apporte des composants à rechercher', async () => {
    const { research } = await import('../src/game/engine');
    let s = newGame();
    s = { ...s, fans: 450 * SCALE };
    s = ok(tick(s));
    expect(s.archs).not.toContain('server');
    expect(s.inbox.filter((i) => i.ref === 'arch:server')).toHaveLength(1);
    expect(research(s, 'arch:server').ok).toBe(false); // pas assez de points
    s = ok(research({ ...s, rp: 30 }, 'arch:server'));
    expect(s.archs).toContain('server');
    expect(s.rp).toBe(5);
    let y = newGame();
    y = ticks(y, WEEKS_PER_YEAR);
    expect(partsAvailable(y, 'pc', 0).map((c) => c.id)).not.toContain('cpu3');
    expect(y.inbox.some((i) => i.title.includes('1971 : nouveaux composants'))).toBe(true);
    expect(research(y, 'part:cpu4').ok).toBe(false); // sort en 1974
    y = ok(research({ ...y, rp: 100 }, 'part:cpu3'));
    expect(partsAvailable(y, 'pc', 0).map((c) => c.id)).toContain('cpu3');
  });

  it('un OS paie ses modules au développement et coûte peu à produire', () => {
    let s = { ...newGame(), fans: 2000 * SCALE, archs: ['pc', 'server', 'os'] as GameState['archs'] };
    s = ok(startProduct(s, 'os', 'bureau', 'Fenêtre'));
    const id = devProduct(s)!.id;
    s = ticks(s, PHASES[0].weeks);
    const before = s.cash;
    s = ok(chooseHardware(s, id, ['k2', 'd2', 'u2'], N(3)));
    expect(s.cash).toBe(before - 120_000 * SCALE);
    s = ticks(s, PHASES[1].weeks);
    s = ok(chooseStyle(s, id, { shape: 'compact', finish: 'plastique', color: 'blanc' }));
    s = ticks(s, PHASES[2].weeks);
    s = ok(releaseProduct(s, id, 'juste'));
    expect(s.products[0].unitCost).toBe(300);
    expect(s.products[0].unitPrice).toBe(9_000);
  });
});

describe('sauvegarde', () => {
  it('relit une partie avec un produit en vente', () => {
    let s = buildPc(newGame(), 'Atlas');
    s = ticks(ok(releaseProduct(s, s.products[0].id, 'juste')), 3);
    const v = validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
    expect(v.ok).toBe(true);
  });

  it('refuse une vente comptée deux fois ou une trésorerie truquée', () => {
    let s = buildPc(newGame(), 'Atlas');
    s = ticks(ok(releaseProduct(s, s.products[0].id, 'juste')), 3);
    const a = JSON.parse(JSON.stringify(makeSave(s, 1)));
    a.world.ledger.push({ ...a.world.ledger.at(-1) });
    expect(validateSave(a).ok).toBe(false);
    const b = JSON.parse(JSON.stringify(makeSave(s, 1)));
    b.world.cash += 100;
    expect(validateSave(b).ok).toBe(false);
  });

  it('refuse les anciennes sauvegardes (autre format)', () => {
    expect(validateSave({ format: 'idledatalab-tycoon', version: 3, savedAt: 1, world: {} }).ok).toBe(false);
  });
});

describe('faillite', () => {
  it('survient sans produit, sans contrat possible et sans de quoi lancer un produit', async () => {
    const { bankrupt } = await import('../src/game/engine');
    const s = newGame();
    expect(bankrupt(s)).toBe(false);
    expect(bankrupt({ ...s, cash: 1000, contracts: [] })).toBe(true);
    const dev = ok(startProduct(s, 'pc', 'joueurs', 'Atlas'));
    expect(bankrupt({ ...dev, cash: -5000 })).toBe(false);
  });
});

describe('revue de code', () => {
  it('refuse un message ou une ligne de journal mal formés', () => {
    const s = buildPc(newGame(), 'Atlas');
    const a = JSON.parse(JSON.stringify(makeSave(s, 1)));
    a.world.inbox = [null];
    expect(validateSave(a).ok).toBe(false);
    const b = JSON.parse(JSON.stringify(makeSave(s, 1)));
    b.world.journal = [{ week: 1 }];
    expect(validateSave(b).ok).toBe(false);
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(s, 1)))).ok).toBe(true);
  });

  it('accepte des composants gratuits même avec une trésorerie négative', () => {
    let s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    s = ticks({ ...s, cash: s.cash - 2_000_000 * SCALE, ledger: [...s.ledger, { id: 'x', week: 1, amount: -2_000_000 * SCALE, kind: 'charges', label: 'test' }] }, PHASES[0].weeks);
    expect(s.cash).toBeLessThan(0);
    expect(chooseHardware(s, s.products[0].id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)).ok).toBe(true);
  });

  it('compte les concurrents une seule fois par architecture', async () => {
    const { marketShare } = await import('../src/game/engine');
    const p = buildPc(newGame(), 'Atlas').products[0];
    const h = (w: number) => ({ week: w, units: 4, revenue: 0, cost: 0, rivals: 30 });
    const s = { ...newGame(), week: 6, products: [{ ...p, id: 'a', history: [h(5)] }, { ...p, id: 'b', history: [h(5)] }] };
    expect(marketShare(s)).toBeCloseTo(8 / 38);
  });
});

describe('lot 2 : lieux, équipe, usine', () => {
  // Lot 29 : les montants et fans des tests sont écrits à l'ancienne échelle, multipliés ici par SCALE.
  const rich = (s: GameState, cash0: number, fans0: number): GameState => {
    const cash = cash0 * SCALE;
    return { ...s, fans: fans0 * SCALE, cash: s.cash + cash, ledger: [...s.ledger, { id: `cadeau${s.ledger.length}`, week: 1, amount: cash, kind: 'vente' as const, label: 'test' }] };
  };

  it('le déménagement demande argent et fans, et s’annonce une seule fois', async () => {
    const { moveTo } = await import('../src/game/engine');
    const s = newGame();
    expect(moveTo(s, 'atelier').ok).toBe(false);
    expect(moveTo(rich(s, 5_000_000, 0), 'atelier').ok).toBe(false); // fans manquants
    expect(moveTo(s, 'usine').ok).toBe(false); // pas le lieu suivant
    let r = ok(tick(rich(s, 5_000_000, 2_000)));
    expect(r.inbox.filter((i) => i.ref === 'loc:atelier')).toHaveLength(1);
    r = ok(tick(r));
    expect(r.inbox.filter((i) => i.ref === 'loc:atelier')).toHaveLength(1);
    const before = r.cash;
    r = ok(moveTo(r, 'atelier'));
    expect(r.location).toBe('atelier');
    expect(r.cash).toBe(before - 5_000_000 * SCALE);
    expect(sum(r)).toBe(r.cash);
  });

  it('recrute au plus 4 personnes à l’atelier ; les salaires sont payés chaque semaine', async () => {
    const { moveTo, hire, fire, candidates } = await import('../src/game/engine');
    let s = newGame();
    expect(hire(s, 0).ok).toBe(false); // garage : aucune place
    s = ok(moveTo(rich(s, 20_000_000, 2_000), 'atelier'));
    const c = candidates(s);
    expect(c).toHaveLength(3);
    expect(candidates(s)).toEqual(c); // même graine, mêmes candidats
    for (let i = 0; i < 4; i++) s = ok(hire(s, 0));
    expect(s.staff).toHaveLength(4);
    expect(hire(s, 0).ok).toBe(false);
    const pay = s.staff.reduce((a, e) => a + e.salary, 0);
    const a = ok(tick(s));
    expect(s.cash - a.cash).toBe(80_000 * SCALE + pay);
    s = ok(fire(a, a.staff[0].id));
    expect(s.staff).toHaveLength(3);
    expect(sum(s)).toBe(s.cash);
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(s, 1)))).ok).toBe(true);
  });

  it('l’équipe ajoute ses points à chaque semaine de développement', async () => {
    const { moveTo, hire } = await import('../src/game/engine');
    let s = ok(moveTo(rich(newGame(), 20_000_000, 2_000), 'atelier'));
    const solo = ok(tick(ok(startProduct(s, 'pc', 'joueurs', 'Solo')))).products[0];
    s = ok(hire(s, 0));
    const team = ok(tick(ok(startProduct(s, 'pc', 'joueurs', 'Team')))).products[0];
    expect(team.tech + team.design).toBeGreaterThan(solo.tech + solo.design);
  });

  it('l’usine permet deux produits, les grands projets et fabrique moins cher', async () => {
    const { moveTo, devProducts } = await import('../src/game/engine');
    let s = ok(moveTo(rich({ ...newGame(), startYear: 1980 }, 5_000_000, 2_000), 'atelier'));
    expect(startProduct(rich(s, 0, 25_000), 'console', 'joueurs', 'Box').ok).toBe(false); // usine requise
    s = ok(moveTo(rich(s, 32_000_000, 25_000), 'usine'));
    s = ok(tick(s));
    expect(s.archs).not.toContain('console');
    s = ok((await import('../src/game/engine')).research({ ...s, rp: 150 }, 'arch:console'));
    expect(s.archs).toContain('console');
    s = ok(startProduct(s, 'console', 'joueurs', 'Box'));
    s = ok(startProduct(s, 'pc', 'joueurs', 'Atlas'));
    expect(devProducts(s)).toHaveLength(2);
    expect(startProduct(s, 'pc', 'bureau', 'Trois').ok).toBe(false);
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(s, 1)))).ok).toBe(true);
    // Console : conception 1,5× plus longue.
    s = ticks(s, PHASES[0].weeks);
    expect(s.products.find((p) => p.name === 'Atlas')!.status).toBe('needHardware');
    expect(s.products.find((p) => p.name === 'Box')!.status).toBe('conception');
    // Fabrication −20 % à l'usine.
    const pc = buildPc(newGame(), 'Ref');
    const atFactory = ok(releaseProduct({ ...pc, location: 'usine' }, pc.products[0].id, 'juste')).products[0];
    const atGarage = ok(releaseProduct(pc, pc.products[0].id, 'juste')).products[0];
    expect(atFactory.unitCost).toBe(Math.round((atGarage.unitCost * 0.8) / 100) * 100);
    expect(atFactory.unitPrice).toBe(atGarage.unitPrice);
  });

  it('relit une sauvegarde du lot 1 (version 1)', () => {
    const s = buildPc(newGame(), 'Atlas');
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 1;
    old.world.version = 1;
    for (const k of ['location', 'staff', 'hires', 'seen']) delete old.world[k];
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.save.world.location).toBe('garage');
  });
});

describe('revue de code (lot 2)', () => {
  it('deux produits finis la même semaine sont notés face aux mêmes attentes', async () => {
    const { moveTo, devProducts, hire } = await import('../src/game/engine');
    const gift = (s: GameState, cash: number, fans: number): GameState => ({ ...s, fans: s.fans + fans * SCALE, cash: s.cash + cash * SCALE, ledger: [...s.ledger, { id: `g${s.ledger.length}`, week: s.week, amount: cash * SCALE, kind: 'vente' as const, label: 'test' }] });
    let s = ok(moveTo(gift(newGame(), 5_000_000, 2_000), 'atelier'));
    s = ok(moveTo(gift(s, 32_000_000, 25_000), 'usine'));
    for (let i = 0; i < 8; i++) s = ok(hire(s, 0));
    s = ok(startProduct(s, 'pc', 'joueurs', 'A'));
    s = ok(startProduct(s, 'pc', 'joueurs', 'B'));
    const ids = devProducts(s).map((p) => p.id);
    s = ticks(s, PHASES[0].weeks);
    for (const id of ids) s = ok(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)));
    s = ticks(s, PHASES[1].weeks);
    for (const id of ids) s = ok(chooseStyle(s, id, { shape: 'tour', finish: 'metal', color: 'noir' }));
    s = ticks(s, PHASES[2].weeks - 1);
    const a = ok(tick(s));
    const b = ok(tick({ ...s, products: [...s.products].reverse() }));
    for (const id of ids) {
      const pa = a.products.find((p) => p.id === id)!;
      const pb = b.products.find((p) => p.id === id)!;
      expect(pa.status).toBe('review');
      expect(pa.reviews).toEqual(pb.reviews);
    }
    expect(a.best).toBe(b.best);
  });
});

describe('lot 3 : recherche', () => {
  const gift = (s: GameState, cash: number, fans: number): GameState => ({ ...s, fans: s.fans + fans * SCALE, cash: s.cash + cash * SCALE, ledger: [...s.ledger, { id: `g${s.ledger.length}`, week: s.week, amount: cash * SCALE, kind: 'vente' as const, label: 'test' }] });

  it('le développement rapporte des points, plus en conception', () => {
    let s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    s = ok(tick(s));
    expect(s.rp).toBe(4);
    const built = buildPc(newGame(), 'Atlas');
    expect(built.rp).toBe(2 * 4 + 3 * 2 + 2 * 2);
    expect(built.products[0].dev.every((d) => (d.research ?? 0) > 0)).toBe(true);
  });

  it('un chercheur produit des points chaque semaine, même sans produit', async () => {
    const { moveTo, hire, candidates } = await import('../src/game/engine');
    let s = ok(moveTo(gift(newGame(), 6_000_000, 2_000), 'atelier'));
    const c = candidates(s, 'chercheur')[0];
    expect(c.role).toBe('chercheur');
    expect(c.tech + c.design).toBe(0);
    expect(c.research).toBeGreaterThan(0);
    s = ok(hire(s, 0, 'chercheur'));
    const a = ok(tick(s));
    expect(a.rp - s.rp).toBe(Math.round(c.research * 0.5));
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(a, 1)))).ok).toBe(true);
  });

  it('la formation coûte des points, augmente la stat et le salaire', async () => {
    const { moveTo, hire, train } = await import('../src/game/engine');
    let s = ok(moveTo(gift(newGame(), 6_000_000, 2_000), 'atelier'));
    s = ok(hire(s, 0));
    const e = s.staff[0];
    expect(train(s, e.id, 'tech').ok).toBe(false); // pas de points
    expect(train({ ...s, rp: 100 }, e.id, 'research').ok).toBe(false); // ingénieur
    let t = ok(train({ ...s, rp: 100 }, e.id, 'tech'));
    expect(t.staff[0].tech).toBe(e.tech + 2);
    expect(t.staff[0].salary).toBe(e.salary + 10_000 * SCALE);
    expect(t.rp).toBe(80);
    t = ok(train(t, e.id, 'design'));
    expect(t.rp).toBe(50); // 20 puis 30
  });

  it('les améliorations agissent : fabrication, fans, points de développement', async () => {
    const { research, fabOf } = await import('../src/game/engine');
    const base = buildPc(newGame(), 'Ref');
    const up = ok(research(ok(research(ok(research({ ...base, rp: 500 }, 'up:chaine')), 'up:communaute')), 'up:outils'));
    expect(fabOf(up)).toBeCloseTo(0.9);
    const a = ok(releaseProduct(base, base.products[0].id, 'juste'));
    const b = ok(releaseProduct(up, up.products[0].id, 'juste'));
    expect(b.products[0].unitCost).toBe(Math.round((a.products[0].unitCost * 0.9) / 100) * 100);
    expect(b.fans).toBeGreaterThan(a.fans);
    expect(research({ ...base, rp: 500 }, 'up:simulation').ok).toBe(false); // après « Outils »
    const p1 = ok(tick(ok(startProduct(newGame(), 'pc', 'joueurs', 'X')))).products[0];
    const g = ok(research({ ...newGame(), rp: 60 }, 'up:outils'));
    const p2 = ok(tick(ok(startProduct(g, 'pc', 'joueurs', 'X')))).products[0];
    expect(p2.tech).toBeGreaterThan(p1.tech);
  });

  it('relit une sauvegarde 0.11 (version 2) en gardant composants et architectures', () => {
    let s = newGame();
    s = { ...s, week: WEEKS_PER_YEAR * 2 + 1, archs: ['pc', 'server'] };
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 2;
    old.world.version = 2;
    delete old.world.rp;
    delete old.world.researched;
    old.world.staff = [];
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.researched).toEqual(expect.arrayContaining(['arch:server', 'part:cpu3', 'part:cpu4', 'part:k4']));
    expect(v.save.world.researched).not.toContain('part:cpu5');
    expect(partsAvailable(v.save.world, 'pc', 0).map((c) => c.id)).toContain('cpu4');
  });

  it('refuse une recherche inconnue ou des points négatifs', () => {
    const s = newGame();
    const a = JSON.parse(JSON.stringify(makeSave(s, 1)));
    a.world.researched = ['up:inconnu'];
    expect(validateSave(a).ok).toBe(false);
    const b = JSON.parse(JSON.stringify(makeSave(s, 1)));
    b.world.rp = -1;
    expect(validateSave(b).ok).toBe(false);
  });
});

describe('lot 4 : chronologie depuis 1970', () => {
  it('commence en 1970 avec la calculatrice ; le micro-ordinateur arrive en 1975', async () => {
    const { calYear, archLock } = await import('../src/game/engine');
    const { ARCHS } = await import('../src/content/hardware');
    let s = createGame();
    expect(calYear(s)).toBe(1970);
    expect(s.archs).toEqual(['calc']);
    expect(archLock(s, ARCHS.find((a) => a.id === 'pc')!)).toBe('Apparaît en 1975.');
    expect(startProduct(s, 'pc', 'bureau', 'Micro').ok).toBe(false);
    s = ticks(s, WEEKS_PER_YEAR * 5);
    expect(calYear(s)).toBe(1975);
    expect(s.archs).toContain('pc');
    expect(s.inbox.some((i) => i.ref === 'pc')).toBe(true);
  });

  it('une architecture se recherche seulement à partir de son année', async () => {
    const { researchItems, research } = await import('../src/game/engine');
    const s = { ...createGame(), fans: 5000 * SCALE, rp: 500 };
    expect(researchItems(s).find((x) => x.id === 'arch:portable')!.lock).toBe('Apparaît en 1981.');
    expect(research(s, 'arch:portable').ok).toBe(false);
    const later = { ...s, startYear: 1981 };
    expect(research(later, 'arch:portable').ok).toBe(true);
  });

  it('les attentes suivent les meilleurs composants sortis', async () => {
    const { expectedTotal, eraTech } = await import('../src/game/engine');
    expect(eraTech(1970)).toBe(35 + 28 + 22);
    expect(eraTech(1974)).toBe(60 + 36 + 22);
    const a = expectedTotal(createGame());
    const b = expectedTotal({ ...createGame(), startYear: 1974 });
    expect(a).toBeCloseTo(2.6 * 85);
    expect(b).toBeGreaterThan(a);
  });

  it('un grand projet est jugé à sa taille et ne relève pas le record des produits normaux', () => {
    const pc = buildPc(newGame(), 'Ref').products[0];
    const big = { ...pc, arch: 'console' as const, tech: Math.round(pc.tech * 1.5), design: Math.round(pc.design * 1.5) };
    const s = { ...newGame(), best: 400 };
    expect(baseScore(s, big).parts.quality).toBeCloseTo(baseScore(s, pc).parts.quality, 2);
  });

  it('le style et la conception valent plus à une époque plus avancée', async () => {
    const { eraOf, phasePoints } = await import('../src/game/engine');
    const g = buildPc(newGame(), 'Ref');
    const p = g.products[0];
    expect(eraOf(g, p)).toBe(1);
    const later = { ...g, startYear: 1990 };
    expect(eraOf(later, p)).toBeGreaterThan(3);
    expect(phasePoints(p, 2, eraOf(later, p)).design).toBeGreaterThan(phasePoints(p, 2).design * 3);
  });

  it('les candidats ont des stats entières à toute époque', async () => {
    const { candidates } = await import('../src/game/engine');
    for (const week of [1, WEEKS_PER_YEAR * 3 + 1, WEEKS_PER_YEAR * 17 + 1]) {
      for (const role of ['ingenieur', 'chercheur'] as const) {
        for (const c of candidates({ ...newGame(), week }, role)) {
          expect([c.tech, c.design, c.research, c.salary].every(Number.isInteger)).toBe(true);
        }
      }
    }
  });

  it('relit une sauvegarde 0.12 (version 3) sans perdre ses composants', () => {
    let s = newGame();
    s = { ...s, week: WEEKS_PER_YEAR * 5 + 1, researched: ['part:cpu3', 'part:cpu7'] };
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 3;
    old.world.version = 3;
    delete old.world.startYear;
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    // An 6 avec l'Intol 80386 (1985) : le calendrier démarre en 1980 pour qu'il soit sorti.
    expect(v.save.world.startYear).toBe(1980);
    expect(partsAvailable(v.save.world, 'pc', 0).map((c) => c.id)).toContain('cpu7');
    const fresh = JSON.parse(JSON.stringify({ ...makeSave({ ...newGame(), week: 3 }, 1), world: oldScale({ ...newGame(), week: 3 }) }));
    fresh.version = 3;
    fresh.world.version = 3;
    delete fresh.world.startYear;
    const f = validateSave(fresh);
    expect(f.ok && f.save.world.startYear).toBe(1970);
  });
});

describe('lot 5 : contrats, marketing et salons', () => {
  /** Offre retouchée pour un test : taille, demande et paiement fixés. */
  function withOffer(s: GameState, tech: number, design: number, weeks = 4): { s: GameState; id: string } {
    const c = s.contracts.find((x) => x.status === 'offer')!;
    const contracts = s.contracts.map((x) => (x.id === c.id ? { ...x, size: 'petit' as const, tech, design, weeks, pay: 400_000 * SCALE, penalty: 120_000 * SCALE } : x));
    return { s: { ...s, contracts }, id: c.id };
  }

  it('relit une sauvegarde 0.13 (version 4) avec un produit en cours', () => {
    let s = newGame();
    s = ok(startProduct(s, 'calc', 'bureau', 'Abaque'));
    s = ticks(s, PHASES[0].weeks);
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 4;
    old.world.version = 4;
    delete old.world.contracts;
    delete old.world.shows;
    for (const p of old.world.products) {
      delete p.hype;
      delete p.campaigns;
    }
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.contracts).toEqual([]);
    expect(v.save.world.shows).toEqual([]);
    expect(v.save.world.products[0]).toMatchObject({ status: 'needHardware', hype: 0, campaigns: [] });
  });

  it('refuse une hype hors bornes', () => {
    let s = ok(startProduct(newGame(), 'calc', 'bureau', 'Abaque'));
    s = { ...s, products: s.products.map((p) => ({ ...p, hype: 150 })) };
    expect(validateSave(makeSave(s, 1)).ok).toBe(false);
  });

  it('propose 3 offres datées dès 1970, sans grand contrat au garage', async () => {
    const { contractOffers, clientDef } = await import('../src/game/engine');
    const offers = contractOffers(createGame());
    expect(offers).toHaveLength(3);
    expect(offers.every((c) => clientDef(c.client).year <= 1970)).toBe(true);
    expect(offers.some((c) => c.size === 'grand')).toBe(false);
    expect(new Set(offers.map((c) => c.client)).size).toBe(3);
  });

  it('un contrat occupe le garage, et inversement', async () => {
    const { acceptContract, contractOffers } = await import('../src/game/engine');
    const g = newGame();
    const a = ok(acceptContract(g, contractOffers(g)[0].id));
    const r = startProduct(a, 'calc', 'bureau', 'Abaque');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('Un projet est déjà en cours.');
    const b = ok(startProduct(g, 'calc', 'bureau', 'Abaque'));
    expect(acceptContract(b, contractOffers(b)[0].id).ok).toBe(false);
    expect(nextAction(a).kind).toBe('contract');
  });

  it('un petit contrat se livre et paie', async () => {
    const { acceptContract } = await import('../src/game/engine');
    const { s, id } = withOffer(newGame(), 20, 20);
    let n = ok(acceptContract(s, id));
    n = ticks(n, 3);
    const c = n.contracts.find((x) => x.id === id)!;
    expect(c.status).toBe('done');
    expect(n.ledger.find((e) => e.id === `${id}:paie`)?.amount).toBe(400_000 * SCALE);
    expect(n.fans).toBe(5 * SCALE);
    expect(n.rp).toBeGreaterThan(0);
    expect(sum(n)).toBe(n.cash);
  });

  it('livré la semaine de l’échéance n’est pas raté', async () => {
    const { acceptContract } = await import('../src/game/engine');
    const { s, id } = withOffer(newGame(), 28, 28);
    const n = ticks(ok(acceptContract(s, id)), 4);
    expect(n.contracts.find((x) => x.id === id)!.status).toBe('done');
  });

  it('un contrat raté ou abandonné coûte la pénalité', async () => {
    const { acceptContract, abandonContract } = await import('../src/game/engine');
    const { s, id } = withOffer(newGame(), 29, 28);
    const n = ticks(ok(acceptContract(s, id)), 4);
    expect(n.contracts.find((x) => x.id === id)!.status).toBe('failed');
    expect(n.ledger.find((e) => e.id === `${id}:penalite`)?.amount).toBe(-120_000 * SCALE);
    expect(ticks(n, 1).ledger.filter((e) => e.id === `${id}:penalite`)).toHaveLength(1);
    const a = ok(abandonContract(ok(acceptContract(s, id)), id));
    expect(a.contracts.find((x) => x.id === id)!.status).toBe('failed');
    expect(a.cash).toBe(s.cash - 120_000 * SCALE);
    expect(abandonContract(a, id).ok).toBe(false);
  });

  it('estime la durée d’un contrat avec l’équipe du moment', async () => {
    const { contractWeeks } = await import('../src/game/engine');
    const { s, id } = withOffer(newGame(), 28, 29);
    // 7 points par semaine pour le fondateur seul.
    expect(contractWeeks(s, s.contracts.find((c) => c.id === id)!)).toBe(5);
  });

  it('les offres changent chaque trimestre', async () => {
    const { contractOffers } = await import('../src/game/engine');
    const g = newGame();
    const later = ticks(g, 12);
    expect(contractOffers(later)).toHaveLength(3);
    expect(contractOffers(later).every((c) => c.offeredWeek === 13)).toBe(true);
    expect(contractOffers(later).map((c) => c.id)).not.toEqual(contractOffers(g).map((c) => c.id));
  });

  it('presse dès 1970, télé à partir de 1980 ; une campagne par produit', async () => {
    const { campaignsFor, buyCampaign } = await import('../src/game/engine');
    const s = ok(startProduct(newGame(), 'calc', 'bureau', 'Abaque'));
    const p = devProduct(s)!;
    const c = campaignsFor(s, p);
    expect(c.find((x) => x.def.id === 'presse')!.lock).toBeNull();
    expect(c.find((x) => x.def.id === 'tele')!.lock).toBe('Apparaît en 1980.');
    const n = ok(buyCampaign(s, p.id, 'presse'));
    expect(devProduct(n)!.hype).toBe(10);
    expect(n.cash).toBe(s.cash - c[0].cost);
    expect(buyCampaign(n, p.id, 'presse').ok).toBe(false);
    expect(buyCampaign({ ...s, cash: 0 }, p.id, 'presse').ok).toBe(false);
  });

  it('la campagne compte dans le coût du produit ; plus de campagne une fois noté', async () => {
    const { buyCampaign, devCostOf } = await import('../src/game/engine');
    const s = ok(startProduct(newGame(), 'calc', 'bureau', 'Abaque'));
    const p = devProduct(s)!;
    const n = ok(buyCampaign(s, p.id, 'presse'));
    expect(devCostOf(n, devProduct(n)!)).toBe(devCostOf(s, p) + (s.cash - n.cash));
    const reviewed = buildPc(newGame(), 'Atlas');
    const q = devProduct(reviewed)!;
    expect(q.status).toBe('review');
    const r = buyCampaign(reviewed, q.id, 'presse');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toBe('Trop tard : le produit est déjà noté.');
  });

  it('pas de faillite tant qu’un contrat peut être accepté', async () => {
    const { bankrupt, contractOffers } = await import('../src/game/engine');
    const g = { ...newGame(), cash: 100_000 };
    expect(contractOffers(g).length).toBeGreaterThan(0);
    expect(bankrupt(g)).toBe(false);
    expect(bankrupt({ ...g, contracts: [] })).toBe(true);
  });

  it('la hype augmente les premières ventes seulement', async () => {
    const { hypeBoost } = await import('../src/game/engine');
    const base = buildPc(newGame(), 'Atlas');
    const id = devProduct(base)!.id;
    const hyped = { ...base, products: base.products.map((p) => (p.id === id ? { ...p, hype: 50 } : p)) };
    const units = (s: GameState) => {
      const n = ticks(ok(releaseProduct(s, id, 'juste')), 6);
      return n.products.find((p) => p.id === id)!.history.reduce((a, h) => a + h.units, 0);
    };
    expect(units(hyped)).toBeGreaterThan(units(base));
    const p = devProduct(hyped)!;
    // Lot 21 : la hype compte deux fois plus (HYPE.power) et dure 1,5 fois plus longtemps.
    expect(hypeBoost(p, 0)).toBe(2);
    expect(hypeBoost(p, 9)).toBe(1);
  });

  it('un mauvais produit très attendu fait perdre des fans', () => {
    const base = buildPc(newGame(), 'Atlas');
    const id = devProduct(base)!.id;
    const s = { ...base, fans: 1000 * SCALE, milestones: [{ id: 'premier-produit', week: 1 }], products: base.products.map((p) => (p.id === id ? { ...p, hype: 50, score: 4 } : p)) };
    const r = releaseProduct(s, id, 'juste');
    expect(r.ok && r.message).toContain('Déception');
    // +48 fans à la sortie (note 4), −500 de déception (×SCALE depuis le lot 29).
    expect(ok(r).fans).toBe(548 * SCALE);
    const fine = { ...s, products: s.products.map((p) => (p.id === id ? { ...p, score: 7 } : p)) };
    expect(ok(releaseProduct(fine, id, 'juste')).fans).toBe((1000 + 147) * SCALE);
  });

  it('les salons suivent leurs dates', async () => {
    const { showWeek } = await import('../src/game/engine');
    const g = newGame();
    expect(showWeek(g, 'cex', 1971)).toBe(WEEKS_PER_YEAR + 1);
    expect(showWeek(g, 'comdix', 1978)).toBeNull();
    expect(showWeek(g, 'comdix', 1979)).not.toBeNull();
    expect(showWeek(g, 'comdix', 2004)).toBeNull();
    expect(showWeek(g, 'e4', 1994)).toBeNull();
  });

  it('CEX est annoncé 4 semaines avant ; l’ignorer ne coûte rien', () => {
    let s = { ...newGame(), week: 40 };
    s = ticks(s, 5);
    const item = s.inbox.find((i) => i.kind === 'show');
    expect(item?.ref).toBe('show:cex:1971');
    const cash = s.cash;
    s = ok(ack(s, item!.id));
    expect(s.cash).toBe(cash);
    s = ticks(s, 3);
    expect(s.inbox.some((i) => i.kind === 'show')).toBe(false);
    expect(s.ledger.some((e) => e.id.startsWith('show:'))).toBe(false);
  });

  it('le grand stand demande l’usine ; un stand donne hype et fans la semaine du salon', async () => {
    const { standsFor, bookShow } = await import('../src/game/engine');
    let s = ticks({ ...newGame(), week: 40 }, 5);
    expect(standsFor(s).find((x) => x.def.id === 'grand')!.lock).toBe('Il faut l’usine.');
    const item = s.inbox.find((i) => i.kind === 'show')!;
    expect(bookShow(s, item.id, 'moyen').ok).toBe(false);
    s = ok(bookShow(s, item.id, 'petit'));
    expect(bookShow(s, item.id, 'petit').ok).toBe(false);
    s = ok(startProduct(s, 'calc', 'bureau', 'Abaque'));
    const fans = s.fans;
    s = ticks(s, WEEKS_PER_YEAR + 2 - s.week);
    expect(s.fans).toBe(fans + 40 * SCALE);
    expect(devProduct(s)!.hype).toBe(10);
    expect(s.shows[0].done).toBe(true);
    expect(validateSave(makeSave(s, 1)).ok).toBe(true);
  });
});

describe('lot 6 : concurrents et gammes', () => {
  it('relit une sauvegarde 0.14 (version 5) avec un produit en vente et un contrat', async () => {
    const { acceptContract, contractOffers } = await import('../src/game/engine');
    const base = buildPc(newGame(), 'Atlas');
    let s = ok(releaseProduct(base, devProduct(base)!.id, 'juste'));
    s = ok(acceptContract(s, contractOffers(s)[0].id));
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 5;
    old.world.version = 5;
    delete old.world.rivals;
    for (const p of old.world.products) {
      delete p.line;
      delete p.lineBonus;
    }
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.rivals).toEqual([]);
    expect(v.save.world.products[0]).toMatchObject({ name: 'Atlas', status: 'market', line: 'Atlas', lineBonus: 1 });
    expect(v.save.world.contracts).toEqual(s.contracts);
  });

  it('refuse une gamme sur deux architectures', () => {
    const b = buildPc(newGame(), 'Atlas');
    const a = ok(startProduct(ok(releaseProduct(b, devProduct(b)!.id, 'juste')), 'calc', 'bureau', 'Abaque'));
    expect(validateSave(makeSave(a, 1)).ok).toBe(true);
    const mixed = { ...a, products: a.products.map((p) => (p.arch === 'calc' ? { ...p, line: 'ATLAS' } : p)) };
    expect(validateSave(makeSave(mixed, 1)).ok).toBe(false);
  });

  it('refuse une sortie concurrente inconnue ou mal notée', () => {
    const g = newGame();
    const r = { id: 'r1', company: 'ibn', arch: 'server' as const, name: 'IBN Système', score: 6, week: 3 };
    expect(validateSave(makeSave({ ...g, rivals: [r] }, 1)).ok).toBe(true);
    expect(validateSave(makeSave({ ...g, rivals: [{ ...r, company: 'zzz' }] }, 1)).ok).toBe(false);
    expect(validateSave(makeSave({ ...g, rivals: [{ ...r, score: 11 }] }, 1)).ok).toBe(false);
  });

  const rv = (o: Partial<GameState['rivals'][number]> = {}) => ({ id: 'rx', company: 'pomme', arch: 'pc' as const, name: 'Pomme 1', score: 6, week: 1, ...o });

  it('annonce des sorties concurrentes dès le début', async () => {
    const { companyDef } = await import('../src/game/engine');
    const g = createGame();
    expect(g.rivals.length).toBeGreaterThan(0);
    for (const r of g.rivals) {
      expect(r.week).toBeLessThanOrEqual(4);
      expect(companyDef(r.company).from).toBeLessThanOrEqual(1970);
    }
  });

  it('une sortie annoncée ne pèse pas avant sa semaine', async () => {
    const { rivalPressure } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const s = { ...b, rivals: [rv({ week: b.week + 3, score: 9 })] };
    expect(rivalPressure(s, devProduct(s)!, s.week)).toBe(1);
    expect(rivalPressure(s, devProduct(s)!, s.week + 3)).toBeLessThan(1);
  });

  it('un rival mieux noté prend plus de ventes', async () => {
    const { rivalPressure } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const p = { ...devProduct(b)!, score: 6 };
    const strong = rivalPressure({ ...b, rivals: [rv({ week: b.week, score: 9 })] }, p, b.week + 2);
    const weak = rivalPressure({ ...b, rivals: [rv({ week: b.week, score: 5 })] }, p, b.week + 2);
    expect(strong).toBeLessThan(weak);
    expect(weak).toBeLessThan(1);
  });

  it('la perte face aux concurrents est plafonnée à la moitié', async () => {
    const { rivalPressure } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const rivals = [1, 2, 3, 4, 5].map((i) => rv({ id: `r${i}`, week: b.week, score: 10 }));
    expect(rivalPressure({ ...b, rivals }, { ...devProduct(b)!, score: 1 }, b.week + 2)).toBe(0.5);
  });

  it('les parts des entreprises somment à 1', async () => {
    const { companyShares } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const s = ticks(ok(releaseProduct(b, devProduct(b)!.id, 'juste')), 30);
    const shares = companyShares(s);
    expect(shares.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 3);
    expect(shares.some((x) => x.id === 'toi' && x.share > 0)).toBe(true);
    expect(validateSave(makeSave(s, 1)).ok).toBe(true);
    expect(s.rivals.every((r) => r.week > s.week - 20 || s.rivals.filter((x) => x.week <= s.week - 20).length <= 30)).toBe(true);
  });

  it('un gros produit concurrent est annoncé une seule fois dans l’inbox', () => {
    const g = newGame();
    const s = ticks({ ...g, rivals: [rv({ id: 'big', company: 'ibn', arch: 'server', name: 'IBN Système 9', score: 8.5, week: g.week + 1 })] }, 3);
    expect(s.inbox.filter((i) => i.kind === 'rival' && i.ref === 'rival:big')).toHaveLength(1);
  });

  it('les nouvelles des concurrents ne bloquent jamais le temps', async () => {
    const { rivalNews } = await import('../src/game/engine');
    const g = newGame();
    const big = [1, 2, 3, 4, 5].map((i) => rv({ id: `big${i}`, company: 'ibn', arch: 'server', name: `IBN Système ${i}`, score: 9, week: g.week + i }));
    const s = ticks({ ...g, rivals: big }, 6);
    expect(rivalNews(s)).toHaveLength(3);
    expect(rivalNews(s)[0].ref).toBe('rival:big5');
    expect(nextAction(s).kind).toBe('new');
    expect(waitingDecision(s)).toBe(false);
  });

  it('une nouvelle gamme refuse un nom déjà pris', () => {
    const b = buildPc(newGame(), 'Atlas');
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const r = startProduct(s, 'pc', 'joueurs', 'atlas');
    expect(r.ok).toBe(false);
  });

  it('une gamme d’une autre architecture est refusée', () => {
    const b = buildPc(newGame(), 'Atlas');
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const r = startProduct(s, 'calc', 'bureau', 'Abaque', 'Atlas');
    expect(!r.ok && r.error).toBe('Cette gamme est sur une autre architecture.');
    expect(startProduct(s, 'pc', 'joueurs', 'Atlas 2', 'Zorg').ok).toBe(false);
    expect(ok(startProduct(s, 'pc', 'joueurs', 'Atlas 2', 'atlas')).products.at(-1)!.line).toBe('Atlas');
  });

  it('la réputation pondère les derniers produits et l’effet est borné', async () => {
    const { lineReputation, lineEffect, nextLineName } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const base = devProduct(b)!;
    const mk = (id: string, score: number, week: number) => ({ ...base, id, name: id, line: 'Atlas', status: 'retired' as const, score, releaseWeek: week, price: 'juste' as const });
    const s = { ...b, products: [mk('a', 3, 10), mk('b', 6, 20), mk('c', 9, 30)] };
    expect(lineReputation(s, 'atlas')).toBe(7);
    expect(lineEffect(8)).toEqual({ sales: 1.1, hype: 12 });
    expect(lineEffect(3)).toEqual({ sales: 0.85, hype: 0 });
    expect(lineEffect(1)).toEqual({ sales: 0.8, hype: 0 });
    expect(lineEffect(10)).toEqual({ sales: 1.2, hype: 15 });
    expect(lineEffect(null)).toEqual({ sales: 1, hype: 0 });
    expect(nextLineName(s, 'Atlas')).toBe('Atlas 4');
  });

  it('le bonus de gamme est figé à la sortie et donne de la hype au suivant', () => {
    const b = buildPc(newGame(), 'Atlas');
    const pid = devProduct(b)!.id;
    const first = ok(releaseProduct({ ...b, products: b.products.map((p) => (p.id === pid ? { ...p, score: 8 } : p)) }, pid, 'juste'));
    expect(first.products[0].lineBonus).toBe(1);
    const second = ok(startProduct(first, 'pc', 'joueurs', 'Atlas 2', 'Atlas'));
    const p2 = second.products.at(-1)!;
    expect(p2.hype).toBe(12);
    const done = ok(releaseProduct({ ...second, products: second.products.map((p) => (p.id === p2.id ? { ...p, status: 'review' as const, score: 7, parts: first.products[0].parts, tune: first.products[0].tune, style: first.products[0].style } : p)) }, p2.id, 'juste'));
    expect(done.products.at(-1)!.lineBonus).toBe(1.1);
  });
});


describe('lot 7 : carrière', () => {
  it('contenu : jalons et investissements cohérents', async () => {
    const { MILESTONES, MILESTONE_GROUPS, INVESTMENTS } = await import('../src/content/career');
    expect(new Set(MILESTONES.map((m) => m.id)).size).toBe(MILESTONES.length);
    expect(new Set(INVESTMENTS.map((i) => i.id)).size).toBe(INVESTMENTS.length);
    expect(MILESTONES.length).toBeGreaterThanOrEqual(20);
    expect(MILESTONES.length).toBeLessThanOrEqual(30);
    expect(INVESTMENTS.length).toBe(7);
    for (const i of INVESTMENTS) expect(Math.abs(i.upkeep - i.price / 1000)).toBeLessThanOrEqual(i.price / 10000);
    for (const g of MILESTONE_GROUPS) expect(MILESTONES.some((m) => m.group === g.id)).toBe(true);
  });

  it('une nouvelle partie a une carrière vide', () => {
    const g = createGame();
    expect(g.version).toBe(GAME_VERSION);
    expect(g.milestones).toEqual([]);
    expect(g.investments).toEqual([]);
    expect(g.bought).toEqual({});
  });

  it('relit une sauvegarde 0.15 (version 6) : jalons déjà atteints marqués, sans récompense', () => {
    const b = buildPc(newGame(), 'Atlas');
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 6;
    old.world.version = 6;
    delete old.world.milestones;
    delete old.world.investments;
    delete old.world.bought;
    old.world.inbox = old.world.inbox.filter((i: { kind: string }) => i.kind !== 'milestone');
    old.world.ledger = old.world.ledger.filter((e: { id: string }) => !e.id.startsWith('ms:'));
    old.world.cash = old.world.ledger.reduce((a: number, e: { amount: number }) => a + e.amount, START_CASH / SCALE); // échelle d'avant le lot 29
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const w = v.save.world;
    expect(w.version).toBe(GAME_VERSION);
    expect(w.investments).toEqual([]);
    expect(w.milestones).toContainEqual({ id: 'premier-produit', week: w.week, retro: true });
    expect(w.ledger.some((e) => e.id.startsWith('ms:'))).toBe(false);
    expect(w.inbox.some((i) => i.kind === 'milestone')).toBe(false);
  });

  it('refuse une carrière invalide', () => {
    const g = createGame();
    expect(validateSave(makeSave({ ...g, milestones: [{ id: 'premier-produit', week: 1 }] }, 1)).ok).toBe(true);
    expect(validateSave(makeSave({ ...g, milestones: [{ id: 'zzz', week: 1 }] }, 1)).ok).toBe(false);
    expect(validateSave(makeSave({ ...g, milestones: [{ id: 'premier-produit', week: 1 }, { id: 'premier-produit', week: 2 }] }, 1)).ok).toBe(false);
    expect(validateSave(makeSave({ ...g, investments: ['zzz'] }, 1)).ok).toBe(false);
    expect(validateSave(makeSave({ ...g, bought: { 'labo-rd': -1 } }, 1)).ok).toBe(false);
  });
  it('premier produit : jalon, récompense et nouvelle non bloquante', async () => {
    const { milestoneNews } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const fans = b.fans;
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    expect(s.milestones).toContainEqual({ id: 'premier-produit', week: s.week });
    expect(s.fans).toBeGreaterThanOrEqual(fans + 100);
    expect(milestoneNews(s).length).toBeGreaterThan(0);
    const a = nextAction(s);
    expect(a.kind === 'inbox' && a.item.kind === 'milestone').toBe(false);
    expect(waitingDecision(s)).toBe(waitingDecision({ ...s, inbox: s.inbox.filter((i) => i.kind !== 'milestone') }));
  });

  it('un jalon ne se gagne qu’une fois', () => {
    const b = buildPc(newGame(), 'Atlas');
    const s = ticks(ok(releaseProduct(b, devProduct(b)!.id, 'juste')), 5);
    expect(s.milestones.filter((m) => m.id === 'premier-produit')).toHaveLength(1);
  });

  it('plusieurs jalons la même semaine : récompenses uniques, 3 nouvelles au plus', async () => {
    const { milestoneNews } = await import('../src/game/engine');
    const g = createGame();
    const gift = { id: 'test:don', week: 1, amount: 200_000_000 * SCALE, kind: 'vente' as const, label: 'Don' };
    const s = ok(tick({ ...g, ledger: [...g.ledger, gift], cash: g.cash + gift.amount, fans: 20_000 * SCALE }));
    const ids = s.milestones.map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining(['cash-100k', 'cash-1m', 'fans-10k']));
    expect(s.ledger.filter((e) => e.id === 'ms:fans-10k')).toHaveLength(1);
    expect(milestoneNews(s).length).toBeLessThanOrEqual(3);
    expect(validateSave(makeSave(s, 1)).ok).toBe(true);
    const t = ok(tick(s));
    expect(t.ledger.filter((e) => e.id === 'ms:fans-10k')).toHaveLength(1);
  });

  it('progression et prochain jalon', async () => {
    const { milestoneProgress, nextMilestone } = await import('../src/game/engine');
    expect(milestoneProgress(newGame(), 'cash-1m')).toEqual({ value: START_CASH, target: 100_000_000 * SCALE });
    expect(nextMilestone(newGame())).not.toBeNull();
  });
  const rich = (g: GameState, amount0: number): GameState => {
    const amount = amount0 * SCALE; // lot 29 : montants des tests à l'ancienne échelle
    const gift = { id: `test:don:${amount}`, week: g.week, amount, kind: 'vente' as const, label: 'Don' };
    return { ...g, ledger: [...g.ledger, gift], cash: g.cash + amount };
  };

  it('investir : prix payé, bonus actif, jalon immédiat', async () => {
    const { buyInvestment, bonus } = await import('../src/game/engine');
    const s = rich({ ...createGame(), location: 'atelier' }, 400_000_000);
    const n = ok(buyInvestment(s, 'bureau-etudes'));
    const def = (await import('../src/content/career')).INVESTMENTS.find((i) => i.id === 'bureau-etudes')!;
    expect(n.cash).toBe(s.cash - def.price);
    expect(n.ledger.find((e) => e.id === 'inv:bureau-etudes')).toMatchObject({ amount: -def.price, kind: 'investissement' });
    expect(n.investments).toEqual(['bureau-etudes']);
    expect(bonus(n, 'dev')).toBeCloseTo(bonus(s, 'dev') + def.value);
    expect(n.milestones.map((m) => m.id)).toContain('invest-1');
    expect(validateSave(makeSave(n, 1)).ok).toBe(true);
  });

  it('investir : refus clairs', async () => {
    const { buyInvestment } = await import('../src/game/engine');
    const g = rich(createGame(), 400_000_000);
    const err = (r: Result) => (r.ok ? '' : r.error);
    expect(err(buyInvestment(g, 'bureau-etudes'))).toBe('Il faut l’atelier.');
    expect(err(buyInvestment(g, 'zzz'))).toBe('Investissement inconnu.');
    const a = { ...g, location: 'atelier' as const };
    expect(err(buyInvestment(ok(buyInvestment(a, 'bureau-etudes')), 'bureau-etudes'))).toBe('Déjà acquis.');
    expect(err(buyInvestment({ ...createGame(), location: 'atelier' }, 'bureau-etudes'))).toBe('Pas assez d’argent.');
    expect(err(buyInvestment({ ...a, location: 'usine' }, 'musee'))).toBe('Apparaît en 1990.');
  });

  it('entretien chaque semaine, rien sans investissement', async () => {
    const { buyInvestment, weeklyUpkeep } = await import('../src/game/engine');
    const g = rich({ ...createGame(), location: 'atelier' }, 400_000_000);
    expect(ok(tick(g)).ledger.some((e) => e.id.endsWith(':entretien'))).toBe(false);
    const s = ok(buyInvestment(g, 'labo-rd'));
    const up = (await import('../src/content/career')).INVESTMENTS.find((i) => i.id === 'labo-rd')!.upkeep;
    expect(weeklyUpkeep(s)).toBe(up);
    const t = ok(tick(s));
    expect(t.ledger.find((e) => e.id === `w${s.week}:entretien`)?.amount).toBe(-up);
  });

  it('l’entretien est prélevé même sans argent', async () => {
    const { buyInvestment } = await import('../src/game/engine');
    const g = createGame();
    const price = (await import('../src/content/career')).INVESTMENTS.find((i) => i.id === 'bureau-etudes')!.price;
    const s = ok(buyInvestment(rich({ ...g, location: 'atelier' }, (price - g.cash) / SCALE + 1), 'bureau-etudes'));
    const t = ticks(s, 30);
    expect(t.cash).toBeLessThan(0);
    expect(validateSave(makeSave(t, 1)).ok).toBe(true);
  });

  it('arrêter puis racheter : pas de remboursement, ids uniques', async () => {
    const { buyInvestment, stopInvestment, bonus } = await import('../src/game/engine');
    const s = ok(buyInvestment(rich({ ...createGame(), location: 'atelier' }, 400_000_000), 'bureau-etudes'));
    const off = ok(stopInvestment(s, 'bureau-etudes'));
    expect(off.investments).toEqual([]);
    expect(off.cash).toBe(s.cash);
    expect(bonus(off, 'dev')).toBe(0);
    expect(stopInvestment(off, 'bureau-etudes').ok).toBe(false);
    const again = ok(buyInvestment(off, 'bureau-etudes'));
    expect(again.ledger.some((e) => e.id === 'inv:bureau-etudes:2')).toBe(true);
    expect(again.bought['bureau-etudes']).toBe(2);
    expect(validateSave(makeSave(again, 1)).ok).toBe(true);
  });

  it('effets recherche et notes', async () => {
    const { researchPerWeek } = await import('../src/game/engine');
    const { INVESTMENTS } = await import('../src/content/career');
    const s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    const base = researchPerWeek(s).dev;
    expect(base).toBeGreaterThan(0);
    expect(researchPerWeek({ ...s, investments: ['labo-rd'] }).dev).toBe(Math.round(base * 1.25));
    const def = INVESTMENTS.find((i) => i.id === 'centre-design')!;
    const keep = def.value;
    def.value = 1;
    try {
      const plain = buildPc(newGame(), 'Atlas');
      const boosted = buildPc({ ...newGame(), investments: ['centre-design'] }, 'Atlas');
      const total = (g: GameState) => devProduct(g)!.reviews.reduce((a, r) => a + r.score, 0);
      expect(total(boosted)).toBeGreaterThan(total(plain));
    } finally {
      def.value = keep;
    }
  });
  it('part de marché : les ventes concurrentes comptent sur toute la fenêtre', async () => {
    const { archShares } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const s = ok(tick(ok(releaseProduct(b, devProduct(b)!.id, 'juste'))));
    const h = s.products[0].history;
    expect(h).toHaveLength(1);
    const oneWeek = h[0].units / (h[0].units + h[0].rivals);
    expect(archShares(s).get('pc')!).toBeLessThan(oneWeek);
  });

  it('acheter ou arrêter l’usine automatisée change le coût des produits en vente', async () => {
    const { buyInvestment, stopInvestment } = await import('../src/game/engine');
    const b = buildPc(rich({ ...newGame(), location: 'usine' }, 900_000_000), 'Atlas');
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const c0 = s.products[0].unitCost;
    const on = ok(buyInvestment(s, 'usine-auto'));
    expect(on.products[0].unitCost).toBe(Math.round(c0 * 0.85));
    const off = ok(stopInvestment(on, 'usine-auto'));
    expect(Math.abs(off.products[0].unitCost - c0)).toBeLessThanOrEqual(1);
    expect(validateSave(makeSave(off, 1)).ok).toBe(true);
  });
});




describe('lot 8 : atelier', () => {
  it('emplacements par architecture : les trois historiques restent en tête', async () => {
    const { slotsOf } = await import('../src/content/hardware');
    const ids = (a: Parameters<typeof slotsOf>[0]) => slotsOf(a).map((x) => x.id);
    expect(ids('calc')).toEqual(['cpu', 'ram', 'board', 'screen', 'battery']);
    expect(ids('server')).toEqual(['cpu', 'ram', 'board', 'storage', 'psu', 'io']);
    expect(ids('console')).toEqual(['cpu', 'ram', 'board', 'gpu', 'sound', 'storage']);
    expect(ids('pc')).toEqual(['cpu', 'ram', 'board', 'storage', 'gpu', 'sound']);
    expect(ids('supercalc')).toEqual(['cpu', 'ram', 'board', 'storage', 'psu']);
    expect(ids('portable')).toEqual(['cpu', 'ram', 'board', 'storage', 'screen', 'battery']);
    expect(ids('mobile')).toEqual(['cpu', 'ram', 'board', 'storage', 'screen', 'battery']);
    expect(ids('os')).toEqual(['kernel', 'drivers', 'ui']);
  });

  it('familles : un composant offert en 1970, années croissantes, identifiants uniques', async () => {
    const { SLOT_DEFS, ALL_PARTS, START_YEAR } = await import('../src/content/hardware');
    expect(Object.keys(SLOT_DEFS).sort()).toEqual(['battery', 'board', 'cpu', 'gpu', 'io', 'psu', 'ram', 'screen', 'sound', 'storage']);
    for (const sl of Object.values(SLOT_DEFS)) {
      expect(sl.parts[0].year).toBe(START_YEAR);
      for (let i = 1; i < sl.parts.length; i++) expect(sl.parts[i].year).toBeGreaterThanOrEqual(sl.parts[i - 1].year);
      expect(sl.parts.length).toBeGreaterThanOrEqual(5);
    }
    expect(new Set(ALL_PARTS.map((c) => c.id)).size).toBe(ALL_PARTS.length);
  });

  it('esthétique : 10 couleurs, axe Détail, chaque public a un détail préféré', async () => {
    const { styleOf, AUDIENCES, START_YEAR } = await import('../src/content/hardware');
    for (const a of ['pc', 'os'] as const) {
      const st = styleOf(a);
      expect(st.colors.length).toBe(10);
      expect(st.details.length).toBeGreaterThanOrEqual(4);
      expect(st.shapes.length).toBeGreaterThan(3);
      expect(st.finishes.length).toBeGreaterThan(3);
      expect(st.details.some((d) => (d.year ?? START_YEAR) <= START_YEAR)).toBe(true);
      for (const au of AUDIENCES) expect(st.details.some((d) => d.id === au.detail)).toBe(true);
    }
  });

  it('nom d’entreprise : par défaut ou choisi à la création', () => {
    expect(createGame().version).toBe(GAME_VERSION);
    expect(createGame().companyName).toBe('Mon entreprise');
    expect(createGame('Atari').companyName).toBe('Atari');
  });

  /** Sauvegarde 0.16 (version 7) : un portable à 3 pièces, sans nom d'entreprise. */
  function v7Save() {
    const b = buildPc(newGame(), 'Atlas', ['cpu2', 'ram2', 'mb2'], []);
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 7;
    old.world.version = 7;
    delete old.world.companyName;
    const p = old.world.products[0];
    p.arch = 'portable';
    p.parts = p.parts.slice(0, 3);
    p.effort = [2, 2, 2];
    delete p.style.detail;
    return old;
  }

  it('relit une sauvegarde 0.16 (version 7) : nom par défaut, produit à 3 pièces gardé', () => {
    const v = validateSave(v7Save());
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.companyName).toBe('Mon entreprise');
    expect(v.save.world.products[0].parts).toEqual(['cpu2', 'ram2', 'mb2']);
  });

  it('refuse un nom vide ou trop long, un détail inconnu, un nombre de pièces faux', () => {
    const base = () => {
      const o = v7Save();
      o.version = 8;
      o.world.version = 8;
      o.world.companyName = 'Atari';
      return o;
    };
    expect(validateSave(base()).ok).toBe(true);
    for (const name of ['', '   ', 'x'.repeat(31), 'a\nb']) {
      const o = base();
      o.world.companyName = name;
      expect(validateSave(o).ok).toBe(false);
    }
    const d = base();
    d.world.products[0].style.detail = 'paillettes';
    expect(validateSave(d).ok).toBe(false);
    const p4 = base();
    p4.world.products[0].parts = ['cpu2', 'ram2', 'mb2', 'st1'];
    p4.world.products[0].effort = [2, 2, 2, 2];
    expect(validateSave(p4).ok).toBe(false);
  });

  const PORTABLE = ['cpu2', 'ram2', 'mb2', 'st1', 'sc1', 'b2'];

  function portableAtHardware(): { s: GameState; id: string } {
    const g = newGame();
    let s = ok(startProduct({ ...g, archs: [...g.archs, 'portable'] }, 'portable', 'bureau', 'Nomade'));
    const id = devProduct(s)!.id;
    s = ticks(s, PHASES[0].weeks);
    return { s, id };
  }

  it('un portable demande 6 composants et un réglage chacun', () => {
    const { s, id } = portableAtHardware();
    expect(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2'], N(3)).ok).toBe(false);
    const r = chooseHardware(s, id, PORTABLE, [...N(5), 'max'] as unknown as Tune[]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('Batterie : réglage inconnu.');
    expect(chooseHardware(s, id, PORTABLE, N(6)).ok).toBe(true);
  });

  it('Technique ramenée à 3 emplacements ; un ancien produit à 3 pièces garde la sienne', async () => {
    const { phasePoints } = await import('../src/game/engine');
    const { s, id } = portableAtHardware();
    const p = s.products.find((x) => x.id === id)!;
    const three = phasePoints({ ...p, parts: ['cpu2', 'ram2', 'mb2'], tune: N(3) }, 1).tech;
    expect(three).toBe(35 + 28 + 22);
    const six = phasePoints({ ...p, parts: PORTABLE, tune: N(6) }, 1).tech;
    expect(six).toBe(Math.round(((35 + 28 + 22 + 26 + 26 + 28) * 3) / 6));
  });

  /** Partie en 1977 avec beaucoup de points de recherche. */
  function in1977(): GameState {
    return { ...newGame(), week: 7 * WEEKS_PER_YEAR + 1, rp: 10_000 };
  }

  it('arbre : un composant demande le précédent de sa famille', async () => {
    const { research, researchItems } = await import('../src/game/engine');
    const s = in1977();
    const it3 = researchItems(s).find((x) => x.id === 'part:st3')!;
    expect(it3.slot).toBe('storage');
    expect(it3.requires).toBe('part:st2');
    expect(it3.state).toBe('locked');
    const r = research(s, 'part:st3');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('Il faut d’abord : Disquette 8 pouces.');
    const a = ok(research(s, 'part:st2'));
    expect(researchItems(a).find((x) => x.id === 'part:st2')!.requires).toBeUndefined();
    expect(ok(research(a, 'part:st3')).researched).toContain('part:st3');
  });

  it('arbre : une recherche déjà faite reste acquise même sans son prédécesseur', async () => {
    const { researchItems } = await import('../src/game/engine');
    const s = { ...in1977(), researched: ['part:st3'] };
    expect(researchItems(s).find((x) => x.id === 'part:st3')!.state).toBe('done');
    expect(partsAvailable(s, 'pc', 3).map((c) => c.id)).toContain('st3');
  });

  it('esthétique : options datées, détail connu, accord sur 4 axes', async () => {
    const { styleOptions } = await import('../src/game/engine');
    const s0 = newGame();
    expect(styleOptions(s0, 'pc').shapes.map((x) => x.id)).not.toContain('mini');
    expect(styleOptions(s0, 'pc').details.map((x) => x.id)).not.toContain('led');
    expect(styleOptions({ ...s0, week: 44 * WEEKS_PER_YEAR + 1 }, 'pc').shapes.map((x) => x.id)).toContain('mini');
    let s = ok(startProduct(s0, 'pc', 'joueurs', 'Atlas'));
    const id = devProduct(s)!.id;
    s = ticks(s, PHASES[0].weeks);
    s = ok(chooseHardware(s, id, ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'], N(6)));
    s = ticks(s, PHASES[1].weeks);
    expect(chooseStyle(s, id, { shape: 'mini', finish: 'metal', color: 'noir', detail: 'aucun' }).ok).toBe(false);
    expect(chooseStyle(s, id, { shape: 'tour', finish: 'metal', color: 'noir', detail: 'paillettes' }).ok).toBe(false);
    const a = ok(chooseStyle(s, id, { shape: 'tour', finish: 'metal', color: 'noir', detail: 'bandes' }));
    const p = a.products.find((x) => x.id === id)!;
    expect(p.style).toEqual({ shape: 'tour', finish: 'metal', color: 'noir', detail: 'bandes' });
    expect(baseScore(a, p).parts.style).toBeCloseTo(1, 6);
    expect(baseScore(a, { ...p, style: { shape: 'tour', finish: 'metal', color: 'noir' } }).parts.style).toBeCloseTo(1, 6);
    expect(baseScore(a, { ...p, style: { ...p.style!, detail: 'aucun' } }).parts.style).toBeCloseTo(0.85 + 0.15 * 0.75, 6);
  });

  it('renommer l’entreprise : gratuit, 1 à 30 caractères, une seule ligne', async () => {
    const { renameCompany, companyShares } = await import('../src/game/engine');
    const b = buildPc(newGame(), 'Atlas');
    const s = ticks(ok(releaseProduct(b, devProduct(b)!.id, 'juste')), 3);
    const a = ok(renameCompany(s, '  Atari  '));
    expect(a.companyName).toBe('Atari');
    expect(a.cash).toBe(s.cash);
    expect(companyShares(a).find((x) => x.id === 'toi')!.label).toBe('Atari');
    for (const bad of ['', '   ', 'x'.repeat(31), 'a\nb']) {
      const r = renameCompany(s, bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe('Le nom doit faire 1 à 30 caractères.');
    }
  });

  it('le journal de sortie porte le nom de l’entreprise', () => {
    const b = buildPc({ ...newGame(), companyName: 'Atari' }, 'Atlas');
    const s = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    expect(s.journal.some((j) => j.text.startsWith('Atari sort « Atlas »'))).toBe(true);
  });
});

describe('lot 9 : vitrine', () => {
  const HW = ['calc', 'server', 'console', 'pc', 'supercalc', 'portable', 'mobile', 'handheld', 'camera', 'player', 'tablet', 'watch', 'vr'] as const;
  const BASE = {
    shapes: { tour: [15, 3_000], compact: [22, 4_500], rack: [18, 6_000] },
    finishes: { plastique: [10, 0], metal: [20, 4_000], alu: [32, 11_000] },
    details: { aucun: [0, 0], bandes: [6, 500], logo: [10, 1_500] },
  } as const;

  it('chaque produit matériel garde les options de base, sans date et aux valeurs 0.17', async () => {
    const { styleOf } = await import('../src/content/hardware');
    for (const a of HW) {
      const st = styleOf(a);
      for (const axis of ['shapes', 'finishes', 'details'] as const)
        for (const [id, [design, cost]] of Object.entries(BASE[axis])) {
          const o = st[axis].find((x) => x.id === id);
          expect(o, `${a} ${axis} ${id}`).toBeDefined();
          expect(o!.year).toBeUndefined();
          expect(o!.hidden).toBeFalsy();
          expect([o!.design, o!.cost]).toEqual([design, cost]);
        }
    }
  });

  it('catalogues propres : libellés, dates et Design des options propres', async () => {
    const { styleOf } = await import('../src/content/hardware');
    const lab = (a: (typeof HW)[number], id: string) => styleOf(a).shapes.find((x) => x.id === id)?.label;
    expect(lab('calc', 'compact')).toBe('De poche');
    expect(lab('calc', 'tour')).toBe('À imprimante');
    expect(lab('console', 'rack')).toBe('Borne d’arcade');
    expect(lab('server', 'rack')).toBe('Baie 19 pouces');
    expect(lab('mobile', 'compact')).toBe('Tactile');
    const year = (a: (typeof HW)[number], label: string) =>
      [...styleOf(a).shapes, ...styleOf(a).finishes, ...styleOf(a).details].find((x) => x.label === label && !x.hidden)?.year;
    expect(year('calc', 'Scientifique')).toBe(1972);
    expect(year('calc', 'Graphique')).toBe(1985);
    expect(year('calc', 'Cellule solaire')).toBe(1976);
    expect(year('pc', 'Tour')).toBe(1987);
    expect(year('pc', 'Mini PC')).toBe(2013);
    expect(year('console', 'À cartouches')).toBe(1976);
    expect(year('console', 'Hybride')).toBe(2017);
    expect(year('server', 'Lames')).toBe(2001);
    expect(year('supercalc', 'Grappe de PC')).toBe(1994);
    expect(year('portable', 'Notebook')).toBe(1989);
    expect(year('mobile', 'Pliable')).toBe(2018);
    expect(year('mobile', 'Lecteur d’empreintes')).toBe(2013);
    for (const a of HW) {
      const st = styleOf(a);
      expect(st.shapes.filter((x) => !x.hidden).length).toBeGreaterThanOrEqual(4);
      const base = new Set(['tour', 'compact', 'rack', 'plastique', 'metal', 'alu', 'aucun', 'bandes', 'logo']);
      for (const o of [...st.shapes, ...st.finishes, ...st.details].filter((x) => !x.hidden && !base.has(x.id))) {
        expect(o.design, `${a} ${o.id}`).toBeGreaterThanOrEqual(12);
        expect(o.design, `${a} ${o.id}`).toBeLessThanOrEqual(34);
      }
      for (const axis of ['shapes', 'finishes', 'details'] as const) expect(new Set(st[axis].map((x) => x.id)).size).toBe(st[axis].length);
    }
  });

  it('options 0.17 absentes : cachées, reconnues par la sauvegarde, refusées au choix', async () => {
    const { styleOf } = await import('../src/content/hardware');
    const { styleOptions } = await import('../src/game/engine');
    const old = styleOf('calc').shapes.find((x) => x.id === 'ultrafin');
    expect(old?.hidden).toBe(true);
    expect(old?.design).toBe(30);
    const late = { ...newGame(), week: 40 * WEEKS_PER_YEAR + 1 };
    expect(styleOptions(late, 'calc').shapes.map((x) => x.id)).not.toContain('ultrafin');
    expect(styleOptions(newGame(), 'calc').shapes.map((x) => x.id)).toEqual(expect.arrayContaining(['tour', 'compact', 'rack']));
    // En 2010, une calculatrice coûte plus que le capital de départ (lot 47).
    const apport = { id: 'test:apport', week: 1, amount: 1_000_000_000, kind: 'vente' as const, label: 'test' };
    let s = ok(startProduct({ ...late, ledger: [...late.ledger, apport], cash: late.cash + apport.amount }, 'calc', 'bureau', 'Calc'));
    const id = devProduct(s)!.id;
    s = ticks(s, PHASES[0].weeks);
    const parts = slotsOf('calc').map((sl) => sl.parts[0].id);
    s = ok(chooseHardware(s, id, parts, parts.map((): Tune => 'normal')));
    s = ticks(s, PHASES[1].weeks);
    expect(chooseStyle(s, id, { shape: 'ultrafin', finish: 'plastique', color: 'blanc', detail: 'aucun' }).ok).toBe(false);
    const a = ok(chooseStyle(s, id, { shape: 'compact', finish: 'plastique', color: 'blanc', detail: 'aucun' }));
    const legacy = { ...a, products: a.products.map((p) => (p.id === id ? { ...p, style: { ...p.style!, shape: 'ultrafin' } } : p)) };
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(legacy, 1)))).ok).toBe(true);
  });
});

/** Un PC sorti au prix juste (lots 11 et 12). */
const released = (name = 'Atlas') => {
  const b = buildPc(newGame(), name);
  return ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
};

describe('lot 11 : générations', () => {

  it('nouvelle partie en version 9 ; un produit neuf n’est ni soldé ni successeur', () => {
    const n = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    expect(n.version).toBe(GAME_VERSION);
    expect(n.products[0].discount).toBe(0);
    expect(n.products[0].prev).toBeNull();
  });

  it('relit une sauvegarde 0.19 (version 8) : discount 0, prev null, chiffres inchangés', () => {
    const w = released();
    const old = JSON.parse(JSON.stringify(oldScale(w))) as Record<string, unknown>;
    old.version = 8;
    old.products = (old.products as Record<string, unknown>[]).map(({ discount: _d, prev: _p, ...rest }) => rest);
    const v = validateSave({ ...makeSave(w, 1), version: 8, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.products[0]).toMatchObject({ discount: 0, prev: null, unitPrice: w.products[0].unitPrice });
    expect(v.save.world.cash).toBe(w.cash);
  });

  it('refuse un solde hors paliers ou un prédécesseur inconnu', () => {
    const w = released();
    const check = (patch: object) => validateSave(JSON.parse(JSON.stringify(makeSave({ ...w, products: w.products.map((p) => ({ ...p, ...patch })) }, 1))));
    expect(check({ discount: 30 }).ok).toBe(false);
    expect(check({ prev: 'p999' }).ok).toBe(false);
    expect(check({ discount: 40 }).ok).toBe(true);
  });
  it('nom du successeur : romain, nombre, sans numéro, déjà pris', () => {
    const s = { ...newGame(), products: [{ name: 'CALC II' }] } as unknown as GameState;
    expect(successorName(s, 'CALC I')).toBe('CALC III');
    expect(successorName(s, 'CALC XIX')).toBe('CALC XX');
    expect(successorName(s, 'CALC XX')).toBe('CALC XXI');
    expect(successorName(s, 'Box 2')).toBe('Box 3');
    expect(successorName(s, 'Dream')).toBe('Dream II');
    const huge = { ...newGame(), products: [{ name: 'Box 9007199254740992' }] } as unknown as GameState;
    expect(successorName(huge, 'Box 9007199254740992')).toBe('Box 9007199254740993');
    expect(successorName(s, 'Box 99999999999999999999999999')).toBe('Box 100000000000000000000000000');
    expect(successorName(s, 'calc ii')).toBe('calc III');
    const long = successorName(s, 'A'.repeat(32));
    expect(long.length).toBeLessThanOrEqual(32);
    expect(long.endsWith(' II')).toBe(true);
  });

  it('successeur : même gamme, lien prev ; refusé hors gamme ou sur un produit non sorti', () => {
    const w = released();
    const a = w.products[0];
    const n = ok(startProduct(w, 'pc', 'joueurs', 'Atlas II', 'Atlas', a.id));
    expect(n.products.at(-1)).toMatchObject({ prev: a.id, line: 'Atlas', status: 'conception' });
    const r = startProduct(w, 'pc', 'joueurs', 'X', undefined, a.id);
    expect(!r.ok && r.error).toBe('Un successeur reste dans la gamme de son prédécesseur.');
    expect(startProduct(w, 'pc', 'joueurs', 'X', 'Atlas', 'p999').ok).toBe(false);
    const dev = ok(startProduct(newGame(), 'pc', 'joueurs', 'Proto'));
    expect(startProduct(dev, 'pc', 'joueurs', 'Proto II', 'Proto', dev.products[0].id).ok).toBe(false);
  });

  it('préremplissage : choix du prédécesseur gardés, options invalides remplacées', () => {
    const w = released();
    const a = w.products[0];
    let n = ok(startProduct(w, 'pc', 'joueurs', 'Atlas II', 'Atlas', a.id));
    const sid = n.products.at(-1)!.id;
    n = ticks(n, PHASES[0].weeks);
    const succ = () => n.products.find((p) => p.id === sid)!;
    expect(prefillHardware(n, succ())).toEqual({ parts: a.parts, tune: a.tune });
    // Prédécesseur hérité : pièce inconnue en tête et réglage à 3 emplacements.
    const odd = { ...n, products: n.products.map((p) => (p.id === a.id ? { ...p, parts: ['zzz', ...p.parts!.slice(1)], tune: N(3) } : p)) };
    const fresh = prefillHardware(odd, odd.products.find((p) => p.id === sid)!);
    const plain = prefillHardware(n, { ...succ(), prev: null });
    expect(fresh.parts[0]).toBe(plain.parts[0]);
    expect(fresh.parts.slice(1)).toEqual(a.parts!.slice(1));
    expect(fresh.tune).toEqual(N(slotsOf('pc').length));
    const hw = prefillHardware(n, succ());
    n = ok(chooseHardware(n, sid, hw.parts, hw.tune));
    n = ticks(n, PHASES[1].weeks);
    expect(prefillStyle(n, succ())).toMatchObject(a.style!);
    const gone = { ...n, products: n.products.map((p) => (p.id === a.id ? { ...p, style: { ...p.style!, shape: 'zzz' } } : p)) };
    const st = prefillStyle(gone, gone.products.find((p) => p.id === sid)!);
    expect(st.shape).toBe(prefillStyle(n, { ...succ(), prev: null }).shape);
    expect(st.finish).toBe(a.style!.finish);
    expect(st.color).toBe(a.style!.color);
    expect(chooseStyle(n, sid, prefillStyle(n, succ())).ok).toBe(true);
  });
  /** Ventes brutes (unités + report) de « Atlas » sur la semaine suivante. */
  const gain = (w: GameState, id = w.products[0].id) => {
    const n = ok(tick(w));
    const q = n.products.find((p) => p.id === id)!;
    return (q.history.at(-1)?.units ?? 0) + q.acc - w.products.find((p) => p.id === id)!.acc;
  };

  it('soldes : 0 → 20 → 40 puis refus ; refusé hors vente', () => {
    const w = released();
    const id = w.products[0].id;
    const a = ok(discountProduct(w, id));
    expect(a.products[0].discount).toBe(20);
    const b = ok(discountProduct(a, id));
    expect(b.products[0].discount).toBe(40);
    expect(discountProduct(b, id).ok).toBe(false);
    const dev = ok(startProduct(newGame(), 'pc', 'joueurs', 'Proto'));
    expect(discountProduct(dev, dev.products[0].id).ok).toBe(false);
    expect(discountProduct(ok(retireProduct(w, id)), id).ok).toBe(false);
  });

  it('soldes : prix réduit, coût inchangé, demande ×1,35 puis ×1,8', () => {
    const w = released();
    const id = w.products[0].id;
    const w20 = ok(discountProduct(w, id));
    const w40 = ok(discountProduct(w20, id));
    expect(gain(w20) / gain(w)).toBeCloseTo(1.35, 2);
    expect(gain(w40) / gain(w)).toBeCloseTo(1.8, 2);
    const p = w20.products[0];
    expect(salePrice(p)).toBe(Math.round((p.unitPrice * 80) / 100));
    const h = ticks(w20, 3).products[0].history.filter((x) => x.units > 0);
    expect(h.length).toBeGreaterThan(0);
    for (const x of h) {
      expect(x.revenue).toBe(x.units * salePrice(p));
      expect(x.cost).toBe(x.units * p.unitCost);
    }
  });

  it('retrait : statut retired, un rapport, plus de ventes', () => {
    const w = released();
    const id = w.products[0].id;
    const r = ok(retireProduct(w, id));
    expect(r.products[0].status).toBe('retired');
    expect(r.inbox.filter((i) => i.kind === 'report' && i.ref === id)).toHaveLength(1);
    const later = ticks(r, 3);
    expect(later.products[0].history).toHaveLength(r.products[0].history.length);
    expect(retireProduct(r, id).ok).toBe(false);
    const dev = ok(startProduct(newGame(), 'pc', 'joueurs', 'Proto'));
    expect(retireProduct(dev, dev.products[0].id).ok).toBe(false);
  });

  it('cannibalisation : même gamme, note au moins égale, déjà sorti, effet unique', () => {
    const w0 = released();
    const a0 = { ...w0.products[0], releaseWeek: w0.week - 1, score: 7 };
    const w = { ...w0, products: [a0] };
    const b = { ...a0, id: 'pB', name: 'Atlas II', history: [], acc: 0, releaseWeek: w.week, prev: a0.id };
    const withB = (...bs: object[]) => ({ ...w, products: [a0, ...bs.map((x, i) => ({ ...b, id: `pB${i}`, name: `Atlas ${i + 2}`, ...x }))] }) as GameState;
    expect(cannibalizedBy(withB({}), a0)?.id).toBe('pB0');
    expect(gain(withB({})) / gain(w)).toBeCloseTo(0.6, 2);
    expect(gain(withB({}, {})) / gain(w)).toBeCloseTo(0.6, 2);
    expect(cannibalizedBy(withB({ score: 6.9 }), a0)).toBeNull();
    expect(cannibalizedBy(withB({ line: 'Autre' }), a0)).toBeNull();
    expect(cannibalizedBy(withB({ releaseWeek: w.week + 2 }), a0)).toBeNull();
    expect(cannibalizedBy(withB({ status: 'retired' }), a0)).toBeNull();
    expect(cannibalizedBy(withB({ releaseWeek: a0.releaseWeek - 1 }), a0)).toBeNull();
  });

  it('sortie d’un successeur : nouvelle pour chaque ancien modèle touché', () => {
    const w = released();
    const a = w.products[0];
    const n = ok(startProduct(w, 'pc', 'joueurs', 'Atlas II', 'Atlas', a.id));
    const bid = n.products.at(-1)!.id;
    const later = { ...n, week: n.week + 1, products: n.products.map((p) => (p.id === bid ? { ...p, status: 'review' as const, score: a.score, parts: a.parts, tune: a.tune, style: a.style } : p)) };
    const r = ok(releaseProduct(later, bid, 'juste'));
    const note = r.inbox.filter((i) => i.kind === 'line' && i.ref === a.id);
    expect(note).toHaveLength(1);
    expect(r.inbox.some((i) => i.kind === 'report' && i.ref === a.id)).toBe(false);
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(r, 1)))).ok).toBe(true);
    expect(note[0].title).toContain('Atlas');
    expect(note[0].lines.join(' ')).toContain('Atlas II');
    const weaker = { ...later, products: later.products.map((p) => (p.id === bid ? { ...p, score: (a.score ?? 5) - 1 } : p)) };
    expect(ok(releaseProduct(weaker, bid, 'juste')).inbox.some((i) => i.ref === a.id)).toBe(false);
  });
});

describe('lot 12 : événements du marché', () => {
  it('nouvelle partie en version 10, sans événement ; un produit neuf n’a pas de défaut', () => {
    const n = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    expect(n.version).toBe(GAME_VERSION);
    expect(n.events).toEqual([]);
    expect(n.lastEventYear).toBe(n.startYear - 1);
    expect(n.products[0]).toMatchObject({ flaw: 'none', flawWeek: null });
  });

  it('relit une sauvegarde 0.20 (version 9) : aucun événement, année marquée tirée, chiffres inchangés', () => {
    const w = released();
    const at = { ...w, week: (1988 - 1970) * WEEKS_PER_YEAR + 10 };
    const old = JSON.parse(JSON.stringify(oldScale(at))) as Record<string, unknown>;
    old.version = 9;
    delete old.events;
    delete old.lastEventYear;
    old.products = (old.products as Record<string, unknown>[]).map(({ flaw: _f, flawWeek: _w, ...rest }) => rest);
    const v = validateSave({ ...makeSave(at, 1), version: 9, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world).toMatchObject({ version: GAME_VERSION, events: [], subsidiaries: [], routes: [], lastEventYear: 1988, cash: w.cash });
    expect(v.save.world.products[0]).toMatchObject({ flaw: 'none', flawWeek: null, unitCost: w.products[0].unitCost });
  });

  it('refuse un événement de cible inconnue ou un défaut invalide', () => {
    const w = released();
    const bad1 = { ...w, events: [{ id: 'x', kind: 'market', target: 'grille-pain', value: 0.5, start: 1, end: 10, title: 'x' }] } as unknown as GameState;
    expect(validateSave(makeSave(bad1, 1)).ok).toBe(false);
    const bad2 = { ...w, products: w.products.map((p) => ({ ...p, flaw: 'cassé' })) } as unknown as GameState;
    expect(validateSave(makeSave(bad2, 1)).ok).toBe(false);
    const good = { ...w, events: [{ id: 'x', kind: 'shortage', target: 'ram', value: 1, start: 1, end: 10, title: 'x' }] } as GameState;
    expect(validateSave(makeSave(good, 1)).ok).toBe(true);
  });

  it('calendrier historique : 7 événements, années et valeurs de la spec', () => {
    expect(HISTORIC_EVENTS.map((e) => [e.year, e.kind, e.target, e.value, e.weeks])).toEqual([
      [1977, 'market', 'pc', 1.25, 48],
      [1983, 'market', 'console', 0.5, 96],
      [1988, 'shortage', 'ram', 1, 48],
      [1994, 'news', 'all', 0, 0],
      [2001, 'market', 'all', 0.9, 48],
      [2009, 'market', 'all', 0.9, 48],
      [2011, 'shortage', 'storage', 1, 24],
    ]);
  });

  const atYear = (s: GameState, y: number): GameState => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR, lastEventYear: y - 1 });
  const ev = (kind: 'market' | 'shortage', target: string, value: number, i = 0) => ({ id: `${kind}${target}${value}${i}`, kind, target, value, start: 0, end: 99_999, title: 't' });

  it('événement historique : démarre à son année, nouvelle en bandeau, s’arrête après sa durée', () => {
    const n = ok(tick(atYear(newGame(), 1983)));
    const e = n.events.find((x) => x.target === 'console')!;
    expect(e).toMatchObject({ kind: 'market', value: 0.5, start: n.week });
    expect(e.end - e.start).toBe(96);
    expect(n.lastEventYear).toBe(1983);
    expect(n.inbox.some((i) => i.kind === 'event')).toBe(true);
    expect(nextAction(n).kind).not.toBe('inbox');
    const later = ok(tick({ ...n, week: e.end - 1, weeks: [] }));
    expect(later.events.some((x) => x.id === e.id)).toBe(false);
  });

  it('tirage stable, aucun petit événement l’année d’un historique ni la première année', () => {
    expect(drawEvents(1990)).toEqual(drawEvents(1990));
    expect(drawEvents(1988)).toHaveLength(1);
    expect(drawEvents(1988)[0]).toMatchObject({ kind: 'shortage', target: 'ram', value: 1 });
    expect(drawEvents(1970, 1970)).toEqual([]);
    const many = Array.from({ length: 30 }, (_, i) => drawEvents(1972 + i)).flat().filter((e) => !e.id.startsWith('h'));
    expect(many.length).toBeGreaterThan(5);
    for (const e of many) expect(['market', 'shortage']).toContain(e.kind);
  });

  it('cumul : marché jamais sous ×0,4, surcoût jamais au-dessus de +150 %', () => {
    const s = { ...newGame(), week: 5, events: [ev('market', 'console', 0.5), ev('market', 'all', 0.5), ev('shortage', 'ram', 1), ev('shortage', 'ram', 1, 1)] } as GameState;
    expect(marketMult(s, 'console')).toBe(0.4);
    expect(marketMult(s, 'pc')).toBe(0.5);
    expect(shortageOf(s, 'ram')).toBe(1.5);
    expect(shortageOf(s, 'cpu')).toBe(0);
  });

  it('pénurie : coût des unités d’un produit déjà en vente, selon la part de la famille ; OS non touché', () => {
    const w = released();
    const p = w.products[0];
    const ramIdx = slotsOf(p.arch).findIndex((x) => x.id === 'ram');
    const costs = p.parts!.map((id, i) => partById(p.arch, i, id)!.cost);
    const share = costs[ramIdx] / costs.reduce((a, b) => a + b, 0);
    const s = { ...w, events: [ev('shortage', 'ram', 1)] } as GameState;
    expect(shortageFactor(s, p)).toBeCloseTo(1 + share, 6);
    const n = ticks(s, 3);
    const h = n.products[0].history.at(-1)!;
    expect(h.units).toBeGreaterThan(0);
    expect(h.cost).toBe(h.units * Math.round(p.unitCost * (1 + share)));
    expect(shortageFactor(s, { ...p, arch: 'os', parts: null })).toBe(1);
  });

  it('krach : l’architecture ciblée vend environ moitié moins, les autres pas', () => {
    const w = { ...released(), fans: 6000 * SCALE };
    const crash = (target: string) => ({ ...w, events: [ev('market', target, 0.5)] }) as GameState;
    const units = (s: GameState) => productTotals(ticks(s, 10).products[0]).units;
    const base = units(w);
    expect(base).toBeGreaterThan(20);
    expect(units(crash('pc')) / base).toBeGreaterThan(0.4);
    expect(units(crash('pc')) / base).toBeLessThan(0.6);
    expect(units(crash('console'))).toBe(base);
  });

  /** Produit en vente avec un défaut caché, découvert à la semaine en cours. */
  const withFlaw = (score = 6): GameState => {
    const w = released();
    return { ...w, products: w.products.map((p) => ({ ...p, score, flaw: 'hidden' as const, flawWeek: w.week })) };
  };
  const findId = (pred: (id: string) => boolean): string => {
    for (let i = 1; i < 10_000; i++) if (pred(`p${i}`)) return `p${i}`;
    throw new Error('aucun id');
  };
  /** Renomme l'unique produit (et ses messages) pour choisir son tirage. */
  const renamed = (s: GameState, id: string): GameState => {
    const old = s.products[0].id;
    return { ...s, products: s.products.map((p) => ({ ...p, id })), inbox: s.inbox.map((i) => (i.ref === old ? { ...i, ref: id } : i)) };
  };
  const found = (score = 6) => ok(tick(withFlaw(score)));

  it('probabilité de défaut selon la note', () => {
    expect([flawChance(4.9), flawChance(5), flawChance(7.9), flawChance(8)]).toEqual([0.1, 0.05, 0.05, 0.02]);
  });

  it('défaut découvert : fenêtre de rappel bloquante, ack refusé', () => {
    const n = found();
    expect(n.products[0]).toMatchObject({ flaw: 'found', flawWeek: null });
    const item = n.inbox.find((i) => i.kind === 'recall')!;
    expect(item.ref).toBe(n.products[0].id);
    expect(nextAction(n)).toMatchObject({ kind: 'inbox', item: { id: item.id } });
    expect(ack(n, item.id)).toEqual({ ok: false, error: 'Choisis : rappeler ou ignorer.' });
  });

  it('rappel : coût = unités × coût unitaire × 0,5, journal, produit toujours en vente', () => {
    const n = found();
    const p = n.products[0];
    const cost = Math.round(productTotals(p).units * p.unitCost * 0.5);
    expect(cost).toBeGreaterThan(0);
    expect(recallCost(p)).toBe(cost);
    const r = ok(recallProduct(n, p.id));
    expect(r.cash).toBe(n.cash - cost);
    expect(sum(r)).toBe(r.cash);
    expect(r.products[0]).toMatchObject({ flaw: 'recalled', status: 'market' });
    expect(r.inbox.some((i) => i.kind === 'recall')).toBe(false);
    expect(r.journal.at(-1)!.text).toContain('Rappel');
    expect(recallProduct(r, p.id)).toEqual({ ok: false, error: 'Aucun défaut à traiter sur ce produit.' });
  });

  it('rappel refusé faute d’argent ; ignorer reste possible', () => {
    const n = found();
    const poor = { ...n, cash: 0 };
    expect(recallProduct(poor, n.products[0].id)).toEqual({ ok: false, error: 'Pas assez d’argent pour rappeler.' });
    expect(ignoreFlaw(poor, n.products[0].id).ok).toBe(true);
  });

  it('ignorer avec scandale : révélé 4 à 8 semaines après, fans −15 %, ventes ×0,5', () => {
    const sid = findId((id) => seeded(`scandal:${id}`) < 0.5);
    const n = ok(ignoreFlaw(renamed(found(5), sid), sid));
    const p = n.products[0];
    expect(p.flaw).toBe('ignored');
    expect(n.inbox.some((i) => i.kind === 'recall')).toBe(false);
    const delay = p.flawWeek! - n.week;
    expect(delay).toBeGreaterThanOrEqual(4);
    expect(delay).toBeLessThanOrEqual(8);
    const before = ticks(n, delay);
    expect(before.products[0].flaw).toBe('ignored');
    const after = ok(tick(before));
    expect(after.products[0]).toMatchObject({ flaw: 'scandal', flawWeek: null });
    expect(after.fans).toBe(before.fans - Math.round(before.fans * 0.15));
    expect(after.inbox.some((i) => i.kind === 'scandal' && i.ref === sid)).toBe(true);
    const units = (s: GameState) => productTotals(ticks(s, 5).products[0]).units - productTotals(s.products[0]).units;
    const calm = { ...after, products: after.products.map((q) => ({ ...q, flaw: 'recalled' as const })) };
    const ratio = units(after) / units(calm);
    expect(ratio).toBeGreaterThan(0.35);
    expect(ratio).toBeLessThan(0.65);
  });

  it('scandale après retrait : les fans baissent quand même, sans erreur', () => {
    const sid = findId((id) => seeded(`scandal:${id}`) < 0.5);
    const n = ok(ignoreFlaw(renamed(found(5), sid), sid));
    const r = ok(retireProduct(n, sid));
    const delay = r.products[0].flawWeek! - r.week;
    const before = ticks(r, delay);
    const after = ok(tick(before));
    expect(after.products[0]).toMatchObject({ status: 'retired', flaw: 'scandal' });
    expect(after.fans).toBe(before.fans - Math.round(before.fans * 0.15));
  });

  it('ignorer sans scandale : rien ne se passe ensuite', () => {
    const nid = findId((id) => seeded(`scandal:${id}`) >= 0.5);
    const n = ok(ignoreFlaw(renamed(found(5), nid), nid));
    expect(n.products[0]).toMatchObject({ flaw: 'ignored', flawWeek: null });
    const later = ticks(n, 20);
    expect(later.products[0].flaw).toBe('ignored');
    expect(later.inbox.some((i) => i.kind === 'scandal')).toBe(false);
  });

  it('défaut d’un produit retiré avant la découverte : aucune fenêtre', () => {
    const w = withFlaw();
    const r = ok(retireProduct(w, w.products[0].id));
    const n = ok(tick({ ...r, inbox: [] }));
    expect(n.products[0]).toMatchObject({ flaw: 'hidden', flawWeek: null });
    expect(n.inbox.some((i) => i.kind === 'recall')).toBe(false);
  });

  it('à la sortie : tirage du défaut stable, découverte entre 4 et 10 semaines', () => {
    const b = buildPc(newGame(), 'Atlas');
    const score = devProduct(b)!.score!;
    const bad = findId((id) => seeded(`flaw:${id}`) < flawChance(score));
    const good = findId((id) => seeded(`flaw:${id}`) >= flawChance(score));
    const r1 = ok(releaseProduct(renamed(b, bad), bad, 'juste'));
    const p1 = r1.products[0];
    expect(p1.flaw).toBe('hidden');
    expect(p1.flawWeek! - p1.releaseWeek!).toBeGreaterThanOrEqual(4);
    expect(p1.flawWeek! - p1.releaseWeek!).toBeLessThanOrEqual(10);
    expect(ok(releaseProduct(renamed(b, bad), bad, 'juste')).products[0].flawWeek).toBe(p1.flawWeek);
    expect(ok(releaseProduct(renamed(b, good), good, 'juste')).products[0]).toMatchObject({ flaw: 'none', flawWeek: null });
  });

  it('année d’avant le premier produit ou composant (sauvegarde importée) : aucun petit événement, pas d’erreur', () => {
    for (let y = 1901; y < 1970; y++) expect(() => drawEvents(y, 1900)).not.toThrow();
    expect(Array.from({ length: 69 }, (_, i) => drawEvents(1901 + i, 1900)).flat()).toEqual([]);
  });

  it('rappel compté dans le bénéfice du produit (fiche et rapport de fin de vie)', () => {
    const n = found();
    const p = n.products[0];
    const r = ok(recallProduct(n, p.id));
    expect(recallSpent(r, r.products[0])).toBe(recallCost(p));
    const end = ok(retireProduct(r, p.id));
    const t = productTotals(end.products[0]);
    const report = end.inbox.find((i) => i.kind === 'report' && i.ref === p.id)!;
    const dev = r.ledger.filter((e) => e.kind === 'dev' && e.id.startsWith(`${p.id}:`)).reduce((a, e) => a - e.amount, 0);
    const want = t.profit - dev - recallCost(p);
    expect(report.lines.join(' ')).toContain(`Bénéfice : ${want < 0 ? '-' : ''}`);
    expect(report.lines.find((l) => l.startsWith('Bénéfice'))).toBe(`Bénéfice : ${eurFmt(want)}`);
  });

  it('une partie qui dépasse 2100 se recharge (année des événements au-delà de l’année de départ max)', () => {
    const w = released();
    const s = { ...w, week: (2101 - 1970) * WEEKS_PER_YEAR, lastEventYear: 2100, weeks: [] };
    const n = ok(tick(s));
    expect(n.lastEventYear).toBe(2101);
    expect(validateSave(makeSave(n, 1)).ok).toBe(true);
  });

  it('coût unitaire de la fenêtre de sortie : pénurie comprise', () => {
    const b = buildPc(newGame(), 'Atlas');
    const p = devProduct(b)!;
    const base = releaseUnitCost(b, p);
    const s = { ...b, events: [ev('shortage', 'ram', 1)] } as GameState;
    expect(releaseUnitCost(s, p)).toBe(Math.round(base * shortageFactor(s, p)));
    expect(releaseUnitCost(s, p)).toBeGreaterThan(base);
    expect(ok(releaseProduct(b, p.id, 'juste')).products[0].unitCost).toBe(base);
  });
});


describe('lot 14 : technologies', () => {
  const inYear = (s: GameState, y: number): GameState => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR + 1, lastEventYear: y });

  it('19 technologies datées, sans marque, avec des effets connus', () => {
    // Lot 23 et lot 30 : les nouvelles recherches (logistique, études, catégories, brevets, matériel) ont leurs propres effets ; on garde ici les 19 du lot 14.
    const LOT23 = ['routeCost', 'shipDelay', 'export', 'audience', 'catReview', 'catSales', 'catFab', 'patent', 'slotTech', 'slotCost'];
    const dated = UPGRADES.filter((u) => u.year && !LOT23.includes(u.effect));
    expect(dated).toHaveLength(19);
    expect(dated.map((u) => u.year)).toEqual(dated.map((u) => u.year).sort((a, b) => a! - b!));
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
    for (const u of dated) expect(['dev', 'fab', 'sales', 'fans', 'rp', 'review']).toContain(u.effect);
  });

  it('une technologie est verrouillée avant son année', () => {
    const vpc = UPGRADES.find((u) => u.label === 'Vente en ligne')!;
    const before = inYear(newGame(), 1994);
    const item = researchItems(before).find((x) => x.id === `up:${vpc.id}`)!;
    expect(item.state).toBe('locked');
    expect(item.lock).toBe('Disponible en 1995.');
    expect(research({ ...before, rp: 99_999 }, `up:${vpc.id}`).ok).toBe(false);
    const after = ok(research({ ...inYear(newGame(), 1995), rp: 99_999 }, `up:${vpc.id}`));
    expect(bonus(after, 'sales')).toBeCloseTo(vpc.value);
    expect(vpc.value).toBeGreaterThan(0);
  });

  it('recherche fondamentale : coût croissant, bonus cumulé', () => {
    expect(fundamentalCost(1)).toBe(600);
    expect(fundamentalCost(2)).toBe(690);
    expect(fundamentalCost(10)).toBe(Math.round((600 * 1.15 ** 9) / 10) * 10);
    let s = { ...inYear(newGame(), 1980), rp: 10_000 };
    expect(researchItems(s).find((x) => x.id === 'fond:1')!.state).toBe('ready');
    s = ok(research(s, 'fond:1'));
    s = ok(research(s, 'fond:2'));
    expect(fundamentalLevel(s)).toBe(2);
    expect(s.rp).toBe(10_000 - 600 - 690);
    expect(bonus(s, 'dev')).toBeCloseTo(2 * FUNDAMENTAL.step);
    expect(researchItems(s).find((x) => x.id.startsWith('fond:'))!.id).toBe('fond:3');
  });

  it('sauvegarde : niveaux de recherche fondamentale consécutifs', () => {
    const s = newGame();
    const withR = (r: string[]) => {
      const a = JSON.parse(JSON.stringify(makeSave(s, 1)));
      a.world.researched = r;
      return validateSave(a);
    };
    expect(withR(['fond:1', 'fond:2', 'up:web']).ok).toBe(true);
    expect(withR(['fond:0']).ok).toBe(false);
    expect(withR(['fond:2']).ok).toBe(false);
    expect(withR(['fond:1', 'fond:1']).ok).toBe(false);
    expect(withR(['fond:abc']).ok).toBe(false);
    expect(withR([]).ok).toBe(true);
  });

  it('recherche fondamentale verrouillée avant 1980 et sans double achat', () => {
    const early = { ...inYear(newGame(), 1975), rp: 10_000 };
    const it0 = researchItems(early).find((x) => x.id === 'fond:1')!;
    expect(it0.state).toBe('locked');
    expect(it0.lock).toBe('Disponible en 1980.');
    expect(research(early, 'fond:1').ok).toBe(false);
    const s = ok(research({ ...inYear(newGame(), 1980), rp: 10_000 }, 'fond:1'));
    expect(research(s, 'fond:1').ok).toBe(false);
    expect(s.rp).toBe(10_000 - 600);
  });
});

describe('lot 15 : modèle de scène', () => {
  const inYear = (s: GameState, y: number): GameState => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR + 1, lastEventYear: y });
  const staffed = (loc: GameState['location'], n: number): GameState => {
    const s = ok(hire({ ...newGame(), location: 'atelier' }, 0));
    const e = s.staff[0];
    return { ...s, location: loc, staff: Array.from({ length: n }, (_, i) => ({ ...e, id: `e${i}`, name: `Nom${i}` })) };
  };

  it('un bureau par employé dans la limite des places, fondateur en premier', () => {
    expect(sceneOf(newGame()).desks.map((d) => d.seat)).toEqual([0]);
    const m = sceneOf(staffed('atelier', 6));
    expect(m.desks).toHaveLength(5);
    expect(m.desks.filter((d) => d.founder).map((d) => d.seat)).toEqual([0]);
    expect(sceneOf(staffed('usine', 6)).desks).toHaveLength(7);
  });

  it('chaîne de montage seulement à l’usine', () => {
    expect(sceneOf(newGame()).layout.line).toBe(false);
    expect(sceneOf(staffed('usine', 1)).layout.line).toBe(true);
  });

  it('écran rétro avant 1984', () => {
    expect(sceneOf(inYear(newGame(), 1983)).retro).toBe(true);
    expect(sceneOf(inYear(newGame(), 1984)).retro).toBe(false);
  });

  it('trois cases d’affiches, confettis la semaine de la sortie, pièce les semaines de vente', () => {
    expect(sceneOf(newGame()).posters).toEqual([null, null, null]);
    const r = released();
    const m = sceneOf(r);
    expect(m.posters[0]!.id).toBe(r.products[0].id);
    expect(m.posters[0]!.fresh).toBe(true);
    expect(m.posters[1]).toBeNull();
    const later = clear(ticks(r, 3));
    expect(sceneOf(later).posters[0]!.fresh).toBe(false);
    expect(sceneOf(later).posters[0]!.selling).toBe(true);
  });

  it('prototypes limités à 2, sans produit en conception', () => {
    expect(sceneOf(ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'))).protos).toEqual([]);
    const b = buildPc(newGame(), 'Atlas');
    expect(sceneOf(b).protos.map((p) => p.id)).toEqual([devProduct(b)!.id]);
  });

  it('mégaphone la semaine d’une campagne', () => {
    const s = newGame();
    expect(sceneOf(s).promo).toBe(false);
    const withPub = { ...s, ledger: [...s.ledger, { ...s.ledger[0], id: 'p1:pub:1', week: s.week, amount: -1, kind: 'marketing', label: 'Pub' }] } as GameState;
    expect(sceneOf(withPub).promo).toBe(true);
  });

  it('libellés des cibles identiques à la scène 2D', () => {
    const g = sceneOf(newGame());
    expect(g.labels).toEqual({ desk: 'Bureau : statistiques, journal et partie', bench: 'Établi vide.', wall: 'Mur des produits : aucun produit. Ouvrir les statistiques.' });
    const b = buildPc(newGame(), 'Atlas');
    expect(sceneOf(b).labels.bench).toBe('Établi : prototype de « Atlas », grand boîtier.');
    expect(sceneOf(released()).labels.wall).toBe('Mur des produits : « Atlas ». Ouvrir les statistiques.');
  });

  it('description identique au texte de la scène 2D', () => {
    expect(sceneOf(newGame()).desc).toBe('Garage. Aucun produit en développement. 0 employé(s). 0 produit(s) affiché(s) au mur.');
    const b = buildPc(newGame(), 'Atlas');
    expect(sceneOf(b).desc).toBe('Garage. « Atlas » en développement. 0 employé(s). 0 produit(s) affiché(s) au mur.');
  });
});

describe('lot 15 : choix de la scène', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };

  it('préférence de scène : 3D par défaut, mémorisée, robuste', () => {
    const store = mem();
    expect(sceneMode(store)).toBe('3d');
    setSceneMode(store, '2d');
    expect(sceneMode(store)).toBe('2d');
    expect(sceneMode({ getItem: () => { throw new Error('x'); }, setItem: () => {} })).toBe('3d');
    expect(sceneMode(null)).toBe('3d');
  });

  it('repli 2D sans WebGL ou après perte du contexte', () => {
    expect(pickScene('3d', true, false)).toBe('3d');
    expect(pickScene('3d', false, false)).toBe('2d');
    expect(pickScene('3d', true, true)).toBe('2d');
    expect(pickScene('2d', true, false)).toBe('2d');
  });

  it('sans WebGL (jsdom), webglAvailable rend false sans lever', () => {
    expect(webglAvailable()).toBe(false);
  });
});

describe('lot 15 : affiches 3D', () => {
  it('affiche : data URL SVG sans blob, avec le dessin et la note', () => {
    const art = renderToStaticMarkup(createElement(PreviewArt, { arch: 'pc', style: { shape: 'tour', finish: 'metal', color: 'noir' } }));
    const u = posterDataUrl(art, 8);
    expect(u.startsWith('data:image/svg+xml')).toBe(true);
    expect(u).not.toContain('blob:');
    const svg = decodeURIComponent(u.slice(u.indexOf(',') + 1));
    expect(svg).toContain('8/10');
    expect(svg).toContain('<svg');
    expect(svg).toContain(art);
  });
});

describe('lot 15 : corrections après relecture', () => {
  it('3D seulement si WebGL 2 existe (three.js ne gère plus WebGL 1)', () => {
    const canvas = (ok2: boolean, ok1: boolean) => ({ getContext: (k: string) => (k === 'webgl2' ? (ok2 ? {} : null) : k === 'webgl' ? (ok1 ? {} : null) : null) });
    expect(webgl2Supported(canvas(true, true))).toBe(true);
    expect(webgl2Supported(canvas(false, true))).toBe(false);
    expect(webgl2Supported({ getContext: () => { throw new Error('x'); } })).toBe(false);
  });

  it('la scène s’anime pendant les bulles des chercheurs, même sans produit', () => {
    const base = { working: false, running: true, lively: false, calm: false, bubbles: 0 };
    expect(shouldAnimate(base)).toBe(false);
    expect(shouldAnimate({ ...base, bubbles: 2 })).toBe(true);
    expect(shouldAnimate({ ...base, bubbles: 2, running: false })).toBe(false);
    expect(shouldAnimate({ ...base, lively: true })).toBe(true);
    expect(shouldAnimate({ ...base, lively: true, calm: true })).toBe(false);
    expect(shouldAnimate({ ...base, working: true, running: false })).toBe(true);
  });

  it('le choix 2D/3D s’applique même si le stockage local échoue', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const pref = createScenePref(broken);
    expect(pref.get()).toBe('3d');
    pref.set('2d');
    expect(pref.get()).toBe('2d');
    expect(createScenePref(null).get()).toBe('3d');
  });
});

describe('lot 16 : campus', () => {
  const gift = (s: GameState, amount: number): GameState => ({ ...s, cash: s.cash + amount * SCALE, ledger: [...s.ledger, { id: 'test:capital', week: s.week, amount: amount * SCALE, kind: 'vente', label: 'Capital de test' }] });
  const usineRich = (): GameState => {
    // Lot 38 : le campus ouvre en 1995.
    let s = gift({ ...newGame(), week: (1995 - 1970) * WEEKS_PER_YEAR + 1, fans: 1_000_000 * SCALE }, 10_000_000_000);
    s = ok(moveTo(s, 'atelier'));
    return ok(moveTo(s, 'usine'));
  };
  const withStaff = (s: GameState, n: number): GameState => {
    const h = ok(hire(s, 0));
    const e = h.staff[0];
    return { ...h, staff: Array.from({ length: n }, (_, i) => ({ ...e, id: `e${i}`, name: `Nom${i}` })) };
  };

  it('le Campus suit l’usine et demande ses conditions', () => {
    const s = usineRich();
    expect(nextLocation(s)!.id).toBe('campus');
    expect(ok(moveTo(s, 'campus')).location).toBe('campus');
    expect(locationDef('campus')).toMatchObject({ seats: 16, parallel: 3, fab: 0.7 });
    expect(moveTo({ ...s, fans: 0 }, 'campus').ok).toBe(false);
  });

  it('le Campus compte comme « au moins l’usine »', () => {
    const c = ok(moveTo(usineRich(), 'campus'));
    expect(locIndex('campus')).toBeGreaterThan(locIndex('usine'));
    const big = ARCHS.find((a) => a.location === 'usine')!;
    expect(archLock({ ...c, archs: c.archs.filter((x) => x !== big.id) }, big) ?? '').not.toMatch(/Il faut l’usine/);
    const inv = INVESTMENTS.find((i) => i.location === 'usine')!;
    expect(investmentLock(c, inv) ?? '').not.toMatch(/Il faut l’usine/);
  });

  it('16 bureaux au Campus', () => {
    const c = withStaff(ok(moveTo(usineRich(), 'campus')), 16);
    expect(sceneOf(c).desks).toHaveLength(17);
    expect(sceneOf(c).layout.line).toBe(true);
  });
});

describe('lot 16 : filiales', () => {
  const gift = (s: GameState, amount: number): GameState => ({ ...s, cash: s.cash + amount * SCALE, ledger: [...s.ledger, { id: `test:capital:${s.week}`, week: s.week, amount: amount * SCALE, kind: 'vente', label: 'Capital de test' }] });
  const usineIn = (year: number): GameState => {
    let s = gift({ ...newGame(), fans: 1_000_000 * SCALE }, 50_000_000_000);
    s = ok(moveTo(s, 'atelier'));
    s = ok(moveTo(s, 'usine'));
    return { ...s, week: (year - s.startYear) * WEEKS_PER_YEAR + 1, lastEventYear: year, rivals: [], inbox: [] };
  };
  // Un an de sorties concurrentes tirées par le moteur.
  const lived = (year: number) => clear(ticks(usineIn(year), WEEKS_PER_YEAR));

  it('prix de rachat : au moins 20 M€', () => {
    const s = lived(1990);
    expect(acquirePrice(s, 'ibn')).toBeGreaterThanOrEqual(SUB.min);
    expect(SUB.min).toBe(2_000_000_000 * SCALE);
  });

  it('rachat : débit, filiale, fans ; pas deux fois ; pas sans argent ; pas avant l’usine', () => {
    const s = lived(1990);
    const price = acquirePrice(s, 'ibn');
    const a = ok(acquire(s, 'ibn'));
    expect(a.cash).toBe(s.cash - price);
    expect(a.subsidiaries).toEqual([{ company: 'ibn', week: s.week, price }]);
    expect(a.fans).toBeGreaterThanOrEqual(s.fans);
    expect(a.ledger.find((e) => e.id === 'acq:ibn')!.amount).toBe(-price);
    expect(acquireLock(a, 'ibn')).toBe('Déjà ta filiale.');
    expect(acquire(a, 'ibn').ok).toBe(false);
    expect(acquireLock({ ...s, cash: 1 }, 'ibn')).toMatch(/^Il manque/);
    expect(acquireLock({ ...s, location: 'atelier' }, 'ibn')).toBe('Il faut l’usine.');
    expect(acquireLock(s, 'samsong')).toBe('Cette entreprise n’existe plus.'); // pas encore créée en 1990
  });

  it('une filiale rapporte chaque semaine son revenu calculé', () => {
    let s = ok(acquire(lived(1990), 'ibn'));
    s = clear(ticks(s, 40));
    const entries = s.ledger.filter((e) => e.id.startsWith('filiales:'));
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      expect(e.amount).toBeGreaterThan(0);
      expect(e.amount).toBe(subsidiaryIncome(s, 'ibn', e.week));
    }
    expect(s.cash).toBe(START_CASH + s.ledger.reduce((t, e) => t + e.amount, 0));
  });

  it('une filiale ne fait plus concurrence', () => {
    const r = released();
    const p = r.products[0];
    const rival = { id: 'rv:pomme:x', company: 'pomme', arch: p.arch, name: 'Pomme X', score: 9, week: r.week - 1 };
    const s = { ...r, rivals: [rival] };
    expect(rivalPressure(s, p, r.week)).toBeLessThan(1);
    expect(isSubsidiary({ ...s, subsidiaries: [{ company: 'pomme', week: r.week - 5, price: 1 }] }, 'pomme', r.week - 1)).toBe(true);
    expect(rivalPressure({ ...s, subsidiaries: [{ company: 'pomme', week: r.week - 5, price: 1 }] }, p, r.week)).toBe(1);
    // racheté après la sortie : cette sortie reste concurrente
    expect(rivalPressure({ ...s, subsidiaries: [{ company: 'pomme', week: r.week, price: 1 }] }, p, r.week)).toBeLessThan(1);
  });

  it('une filiale fermée ne rapporte plus', () => {
    const s = lived(1996);
    const a = { ...s, subsidiaries: [{ company: 'atarix', week: s.week - 10, price: 1 }] };
    const w1997 = (1997 - s.startYear) * WEEKS_PER_YEAR + 5;
    const rel = { id: 'rv:atarix:y', company: 'atarix', arch: 'console' as const, name: 'Atarix Z', score: 7, week: w1997 - 2 };
    expect(subsidiaryIncome({ ...a, rivals: [rel] }, 'atarix', w1997)).toBe(0);
  });

  it('parts de marché : les filiales comptent pour toi', () => {
    const s = lived(1990);
    const before = companyShares(s).find((x) => x.id === 'ibn')?.share ?? 0;
    expect(before).toBeGreaterThan(0);
    const a = { ...s, subsidiaries: [{ company: 'ibn', week: 1, price: 1 }] };
    expect(companyShares(a).find((x) => x.id === 'ibn')).toBeUndefined();
  });

  it('sauvegarde : v10 → v11 avec subsidiaries vide, validation des filiales', () => {
    const s = newGame();
    expect(s.version).toBe(GAME_VERSION);
    const old = JSON.parse(JSON.stringify({ ...makeSave(s, 1), world: oldScale(s) }));
    old.version = 10;
    old.world.version = 10;
    delete old.world.subsidiaries;
    const v = validateSave(old);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.save.world.subsidiaries).toEqual([]);
    const withSubs = (subs: unknown) => {
      const a = JSON.parse(JSON.stringify(makeSave({ ...s, week: 100 }, 1)));
      a.world.subsidiaries = subs;
      return validateSave(a).ok;
    };
    expect(withSubs([{ company: 'ibn', week: 50, price: 2_000_000_000 }])).toBe(true);
    expect(withSubs([{ company: 'inconnue', week: 50, price: 1 }])).toBe(false);
    expect(withSubs([{ company: 'ibn', week: 50, price: 1 }, { company: 'ibn', week: 60, price: 1 }])).toBe(false);
    expect(withSubs([{ company: 'ibn', week: 500, price: 1 }])).toBe(false);
    expect(withSubs([{ company: 'ibn', week: 50, price: -1 }])).toBe(false);
  });
});

describe('lot 17 : jauges', () => {
  const gift = (s: GameState, cash: number, fans: number): GameState => ({ ...s, fans: s.fans + fans * SCALE, cash: s.cash + cash * SCALE, ledger: [...s.ledger, { id: `j${s.ledger.length}`, week: s.week, amount: cash * SCALE, kind: 'vente' as const, label: 'test' }] });
  /** Atelier, 2 employés, un PC lancé, conception finie : prêt pour le choix des composants. */
  const ready = (): { s: GameState; id: string } => {
    let s = ok(moveTo(gift(newGame(), 20_000_000, 2_000), 'atelier'));
    s = ok(hire(s, 0));
    s = ok(hire(s, 0));
    s = ok(startProduct(s, 'pc', 'joueurs', 'Jauge'));
    const id = devProduct(s)!.id;
    s = ticks(s, phaseWeeks(devProduct(s)!, 0));
    return { s, id };
  };
  const pick = (s: GameState, id: string) => prefillHardware(s, s.products.find((p) => p.id === id)!);

  it('le visé suit la formule de la note', () => {
    const s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Visé'));
    const t = targetPoints(s, devProduct(s)!);
    const total = expectedTotal(s) * archDef('pc').weeksMult;
    expect(Math.abs(t.tech + t.design - total)).toBeLessThanOrEqual(1);
    expect(t.tech / (t.tech + t.design)).toBeCloseTo(audienceDef('joueurs').tech, 2);
  });

  it('la prévision égale les points ajoutés par la phase', () => {
    const r = ready();
    const h = pick(r.s, r.id);
    const draft = { ...r.s.products.find((p) => p.id === r.id)!, parts: h.parts, tune: h.tune };
    const early = phaseForecast(r.s, draft, 1);
    const s = ok(chooseHardware(r.s, r.id, h.parts, h.tune));
    const before = s.products.find((p) => p.id === r.id)!;
    const f = phaseForecast(s, before, 1);
    expect(early).toEqual(f); // avant le choix (produit en attente), la prévision compte déjà ce produit
    const w = phaseWeeks(before, 1);
    const after = ticks(s, w).products.find((p) => p.id === r.id)!;
    expect(Math.abs(after.tech - before.tech - f.tech)).toBeLessThanOrEqual(w);
    expect(Math.abs(after.design - before.design - f.design)).toBeLessThanOrEqual(w);
    expect(f.tech).toBeGreaterThan(phaseForecast({ ...s, staff: [] }, before, 1).tech);
  });

  it('la prévision partage l’équipe entre les projets actifs', () => {
    const r = ready();
    const h = pick(r.s, r.id);
    const s = ok(chooseHardware(r.s, r.id, h.parts, h.tune));
    const p = s.products.find((x) => x.id === r.id)!;
    const solo = phaseForecast(s, p, 1);
    const alone = phaseForecast({ ...s, staff: [] }, p, 1);
    const two = { ...s, location: 'usine' as const };
    const both = ok(startProduct(two, 'calc', 'bureau', 'Second'));
    const shared = phaseForecast(both, p, 1);
    const w = phaseWeeks(p, 1);
    expect(Math.abs((solo.tech - alone.tech) - 2 * (shared.tech - alone.tech))).toBeLessThanOrEqual(2 * w);
    expect(shared.tech).toBeLessThan(solo.tech);
  });

  it('la prévision tient sans réglage (produit d’avant le lot 8) et en conception', () => {
    const s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Ancien'));
    const p = { ...devProduct(s)!, tune: undefined } as unknown as Parameters<typeof phaseForecast>[1];
    for (const ph of [0, 1, 2]) {
      const f = phaseForecast(s, p, ph);
      expect(Number.isFinite(f.tech) && f.tech >= 0).toBe(true);
      expect(Number.isFinite(f.design) && f.design >= 0).toBe(true);
    }
  });
});

describe('lot 18 : nouveaux produits', () => {
  const NEW = {
    handheld: { year: 1989, location: 'usine', slots: ['cpu', 'ram', 'board', 'screen', 'sound', 'battery'] },
    camera: { year: 1995, location: 'atelier', slots: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'] },
    player: { year: 2001, location: 'atelier', slots: ['cpu', 'ram', 'board', 'storage', 'sound', 'battery'] },
    tablet: { year: 2010, location: 'usine', slots: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'] },
    watch: { year: 2013, location: 'atelier', slots: ['cpu', 'ram', 'board', 'screen', 'battery', 'io'] },
    vr: { year: 2016, location: 'campus', slots: ['cpu', 'ram', 'board', 'gpu', 'screen', 'sound'] },
  } as const;
  type NewId = keyof typeof NEW;
  const IDS = Object.keys(NEW) as NewId[];
  /** Partie à une année et un lieu donnés, riche en fans et en points de recherche. */
  const at = (year: number, location: GameState['location'], fans = 1_000_000 * SCALE): GameState => ({ ...createGame(), startYear: year, lastEventYear: year - 1, location, fans, rp: 100_000 });

  it('chaque nouveau produit apparaît à son année, avec son lieu', () => {
    for (const id of IDS) {
      const a = archDef(id as never);
      expect(a.year, id).toBe(NEW[id].year);
      expect(a.location, id).toBe(NEW[id].location);
      expect(archLock(at(a.year - 1, 'campus'), a), id).toBe(`Apparaît en ${a.year}.`);
    }
  });

  it('le casque VR demande le campus', () => {
    const s = at(2016, 'usine');
    expect(archLock(s, archDef('vr' as never))).toBe('Il faut le campus.');
    expect(researchItems(s).find((x) => x.id === 'arch:vr')?.state).toBe('locked');
    expect(research(s, 'arch:vr').ok).toBe(false);
  });

  it('les emplacements des nouveaux produits sont valides', () => {
    for (const id of IDS) expect(slotsOf(id as never).map((x) => x.id), id).toEqual([...NEW[id].slots]);
  });

  it('chaque nouveau produit se développe de bout en bout', () => {
    for (const id of IDS) {
      let s = at(NEW[id].year, 'campus');
      s = { ...s, cash: s.cash + 50_000_000 * SCALE, ledger: [...s.ledger, { id: `don:${id}`, week: 1, amount: 50_000_000 * SCALE, kind: 'vente' as const, label: 'test' }] };
      if (!s.archs.includes(id as never)) s = ok(research(s, `arch:${id}`));
      s = ok(startProduct(s, id as never, 'joueurs', `Test ${id}`));
      const pid = devProduct(s)!.id;
      s = ticks(s, phaseWeeks(devProduct(s)!, 0));
      const h = prefillHardware(s, s.products.find((p) => p.id === pid)!);
      s = ok(chooseHardware(s, pid, h.parts, h.tune));
      s = ticks(s, phaseWeeks(s.products.find((p) => p.id === pid)!, 1));
      s = ok(chooseStyle(s, pid, prefillStyle(s, s.products.find((p) => p.id === pid)!)));
      s = ticks(s, phaseWeeks(s.products.find((p) => p.id === pid)!, 2));
      expect(s.products.find((p) => p.id === pid)!.status, id).toBe('review');
    }
  });

  it('une partie 0.26 au campus en 2020 débloque les nouveaux produits', () => {
    const old = at(2020, 'campus');
    const v = validateSave(JSON.parse(JSON.stringify(makeSave(old, 1))));
    expect(v.ok).toBe(true);
    const s = ok(tick((v as { save: { world: GameState } }).save.world));
    for (const id of IDS) {
      const item = researchItems(s).find((x) => x.id === `arch:${id}`);
      expect(s.archs.includes(id as never) || item?.state === 'ready', id).toBe(true);
    }
  });
});

describe('lot 18 : concurrents', () => {
  const has = (id: string, arch: string, from: number, model?: string) => {
    const c = COMPANIES.find((x) => x.id === id)!;
    const a = c.archs.find((x) => x.arch === arch);
    expect(a, `${id}/${arch}`).toBeDefined();
    expect(a!.from, `${id}/${arch}`).toBe(from);
    if (model) expect(a!.model).toBe(model);
  };

  it('les concurrents ont leurs modèles des nouveaux produits', () => {
    has('nintendou', 'handheld', 1989, 'Jeu Garçon');
    has('sonix', 'camera', 1996);
    has('pomme', 'player', 2001, 'jePod');
    has('pomme', 'tablet', 2010, 'jePad');
    has('pomme', 'watch', 2015, 'jeMontre');
    has('samsong', 'tablet', 2011);
    const o = COMPANIES.find((x) => x.id === 'oculeux')!;
    expect(o.label).toBe('Oculeux');
    expect(o.from).toBe(2016);
    has('oculeux', 'vr', 2016);
  });

  it('aucune sortie concurrente avant la date, puis une console portable de Nintendou', () => {
    let s: GameState = { ...createGame(), startYear: 1988, lastEventYear: 1987 };
    const seen = new Map<string, GameState['rivals'][number]>();
    for (let y = 0; y < 6; y++) {
      s = ticks(s, 48);
      for (const r of s.rivals) seen.set(r.id, r);
    }
    const hh = [...seen.values()].filter((r) => r.arch === 'handheld');
    for (const r of seen.values()) {
      const def = COMPANIES.find((c) => c.id === r.company)!.archs.find((x) => x.arch === r.arch)!;
      expect(1988 + Math.floor((r.week - 1) / 48), `${r.company}/${r.arch}`).toBeGreaterThanOrEqual(def.from);
    }
    expect(hh.some((r) => r.company === 'nintendou')).toBe(true);
  });
});

describe('lot 19 : scène intérieure', () => {
  const inYear = (s: GameState, y: number): GameState => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR + 1, lastEventYear: y });
  const base = (loc: GameState['location']): GameState => {
    const s = ok(hire({ ...newGame(), location: 'atelier' }, 0));
    return { ...s, location: loc };
  };
  const withStaff = (loc: GameState['location'], people: { role: 'ingenieur' | 'chercheur'; tech: number; design: number }[]): GameState => {
    const s = base(loc);
    const e = s.staff[0];
    return { ...s, staff: people.map((p, i) => ({ ...e, ...p, id: `e${i}`, name: `Nom${i}` })) };
  };

  it('poste selon le métier', () => {
    const m = sceneOf(withStaff('usine', [
      { role: 'ingenieur', tech: 5, design: 3 },
      { role: 'ingenieur', tech: 4, design: 4 },
      { role: 'ingenieur', tech: 2, design: 6 },
      { role: 'chercheur', tech: 0, design: 0 },
    ]));
    const by = (n: string) => m.desks.find((d) => d.name.startsWith(n))!;
    expect(m.desks.find((d) => d.founder)!.station).toBe('bureau');
    expect(by('Nom0').station).toBe('soudure');
    expect(by('Nom1').station).toBe('soudure');
    expect(by('Nom2').station).toBe('dessin');
    expect(by('Nom3').station).toBe('labo');
    expect(by('Nom0').name).toContain('poste électronique');
    expect(by('Nom2').name).toContain('table à dessin');
    expect(by('Nom3').name).toContain('labo');
  });

  it('pas de poste fantôme au-delà des places', () => {
    const m = sceneOf(withStaff('atelier', Array.from({ length: 9 }, () => ({ role: 'ingenieur' as const, tech: 3, design: 3 }))));
    expect(m.desks).toHaveLength(LAYOUT.atelier.seats.length + 1);
  });

  it('époque des écrans', () => {
    expect([1983, 1984, 2003, 2004].map(screenEra)).toEqual(['vert', 'couleur', 'couleur', 'plat']);
    for (const y of [1980, 1990, 2010]) {
      const m = sceneOf(inYear(newGame(), y));
      expect(m.retro, String(y)).toBe(m.screens === 'vert');
    }
  });

  it('accessoires par décennie et par lieu', () => {
    const at = (y: number) => sceneOf(inYear(newGame(), y)).props;
    expect([at(1975).phone, at(1975).poster]).toEqual(['cadran', 'd70']);
    expect([at(1985).phone, at(1985).poster]).toEqual(['touches', 'd80']);
    expect([at(2015).phone, at(2015).poster]).toEqual(['smartphone', 'd10']);
    expect((['garage', 'atelier', 'usine', 'campus'] as const).map((l) => sceneOf(base(l)).props.plants)).toEqual([0, 1, 2, 3]);
    expect((['garage', 'atelier', 'usine', 'campus'] as const).map((l) => sceneOf(base(l)).props.water)).toEqual([false, false, true, true]);
  });

  it('flux seulement à l’usine et au campus', () => {
    expect(sceneOf(base('garage')).flow).toBeNull();
    expect(sceneOf(base('atelier')).flow).toBeNull();
    expect(sceneOf(base('usine')).flow).not.toBeNull();
    expect(sceneOf(base('campus')).flow).not.toBeNull();
  });

  it('cartons et camion selon les ventes', () => {
    expect([0, 1, 99 * SCALE, 100 * SCALE, 999 * SCALE, 1000 * SCALE].map(cartonsFor)).toEqual([0, 1, 1, 2, 2, 3]); // lot 29 : seuils ×SCALE
    const s = buildPc(base('usine'), 'Flux');
    const p = s.products[s.products.length - 1];
    const sold: GameState = { ...s, products: s.products.map((x) => (x.id === p.id ? { ...x, status: 'market' as const, history: [{ week: s.week - 1, units: 150 * SCALE, revenue: 0, cost: 0, rivals: 1 }] } : x)) };
    expect(sceneOf(sold).flow!.cartons).toBe(2);
    expect(sceneOf(sold).flow!.shipping).toBe(true);
    const none: GameState = { ...sold, products: sold.products.map((x) => ({ ...x, history: [] })) };
    expect(sceneOf(none).flow!.cartons).toBe(0);
    expect(sceneOf(none).flow!.shipping).toBe(false);
  });

  it('les postes du flux tiennent dans le bâtiment d’usine sans chevaucher (lot 24 : repère local)', () => {
    type B = { x: number; y: number; w: number; d: number };
    const hit = (a: B, b: B) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.d - 1e-9 && b.y < a.y + a.d - 1e-9;
    for (const loc of ['usine', 'campus'] as const) {
      const m = sceneOf(base(loc));
      const F = m.factory!;
      const f = m.flow!;
      const boxes = [f.reception, f.test, f.packing, f.dock];
      const line: B = { x: f.line[0], y: 0.3, w: f.line[1] - f.line[0], d: 0.8 };
      for (const [i, b] of boxes.entries()) {
        expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= F.w && b.y + b.d <= F.d, `${loc} station ${i} dans l’usine`).toBe(true);
        expect(hit(b, line), `${loc} station ${i} chevauche la chaîne`).toBe(false);
        for (const [j, c] of boxes.entries()) if (j !== i) expect(hit(b, c), `${loc} stations ${i}/${j}`).toBe(false);
      }
      expect(f.line[0] >= 0 && f.line[1] <= F.w, `${loc} chaîne dans l’usine`).toBe(true);
      expect(f.truck.x >= F.w || f.truck.y >= F.d, `${loc} camion dehors`).toBe(true);
    }
  });
});

describe('lot 20 : extérieur', () => {
  type B = { x: number; y: number; w: number; d: number };
  const hit = (a: B, b: B) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.d - 1e-9 && b.y < a.y + a.d - 1e-9;
  const at = (loc: GameState['location'], n = 0, extra: Partial<GameState> = {}): GameState => {
    const s = ok(hire({ ...newGame(), location: 'atelier' }, 0));
    const e = s.staff[0];
    return { ...s, location: loc, staff: Array.from({ length: n }, (_, i) => ({ ...e, id: `e${i}`, name: `Nom${i}` })), ...extra };
  };

  it('une voiture pour le fondateur, puis une par employé', () => {
    expect(sceneOf(at('garage')).outside.cars).toHaveLength(1);
    expect(sceneOf(at('atelier', 3)).outside.cars).toHaveLength(4);
  });

  it('seize employés : les voitures restent sur le terrain', () => {
    const m = sceneOf(at('campus', 16));
    const g = m.outside.ground;
    expect(m.outside.cars.length).toBeLessThanOrEqual(17);
    for (const c of m.outside.cars) expect(c.x >= g.x && c.y >= g.y && c.x + c.w <= g.x + g.w && c.y + c.d <= g.y + g.d).toBe(true);
  });

  it('un drapeau par filiale, même fermée', () => {
    const s = at('usine', 0, { subsidiaries: [{ company: 'ibn', week: 1, price: 1 }, { company: 'atarix', week: 2, price: 1 }] });
    const f = sceneOf(s).outside.flags;
    expect(f.map((x) => x.company)).toEqual(['ibn', 'atarix']);
    expect(f[1].label).toBe('Atarix');
  });

  it('bâtiments seulement pour les investissements actifs, annexes au campus', () => {
    const none = sceneOf(at('usine'));
    expect(none.outside.buildings).toHaveLength(0);
    expect(none.outside.kiosk).toBeNull();
    expect(none.outside.robots).toBe(false);
    const inv = sceneOf(at('usine', 0, { investments: ['siege', 'musee', 'labo-rd', 'boutiques', 'usine-auto'] }));
    expect(inv.outside.buildings.map((b) => b.kind).sort()).toEqual(['labo-rd', 'musee', 'siege']);
    expect(inv.outside.kiosk).not.toBeNull();
    expect(inv.outside.robots).toBe(true);
    expect(sceneOf(at('campus')).outside.buildings.map((b) => b.kind).sort()).toEqual(['bureaux', 'cafeteria']);
  });

  it('bâtiments derrière les murs, objets de devant hors de la pièce et du camion', () => {
    const all = ['bureau-etudes', 'labo-rd', 'centre-design', 'siege', 'musee', 'boutiques', 'usine-auto'];
    for (const loc of ['atelier', 'usine', 'campus'] as const) {
      const m = sceneOf(at(loc, 16, { investments: all, subsidiaries: [{ company: 'ibn', week: 1, price: 1 }] }));
      const L = m.layout;
      const room: B = { x: 0, y: 0, w: L.w, d: L.d };
      const bs = m.outside.buildings;
      for (const b of bs) expect(b.x + b.w <= -0.5 || b.y + b.d <= -0.5, `${loc} ${b.kind} derrière`).toBe(true);
      for (const [i, b] of bs.entries()) for (const [j, c] of bs.entries()) if (i < j) expect(hit(b, c), `${loc} ${b.kind}/${c.kind}`).toBe(false);
      const front: B[] = [...m.outside.cars, ...(m.outside.kiosk ? [m.outside.kiosk] : []), ...m.outside.flags.map((f) => ({ x: f.x, y: f.y, w: 0.1, d: 0.1 }))];
      for (const o of front) {
        expect(hit(o, room), `${loc} devant ${JSON.stringify(o)} hors de la pièce`).toBe(false);
        if (m.flow && m.factory) {
          const truck = { ...m.flow.truck, x: m.flow.truck.x + m.factory.x, y: m.flow.truck.y + m.factory.y };
          expect(hit(o, truck), `${loc} ${JSON.stringify(o)} hors du camion`).toBe(false);
          expect(hit(o, m.factory), `${loc} ${JSON.stringify(o)} hors de l’usine`).toBe(false);
        }
      }
      for (const [i, a] of front.entries()) for (const [j, b] of front.entries()) if (i < j) expect(hit(a, b), `${loc} devant ${i}/${j}`).toBe(false);
    }
  });

  it('le cadrage contient la pièce, le devant et le camion', () => {
    const m = sceneOf(at('usine', 4));
    const v = m.view;
    expect(v.x0 <= 0 && v.y0 <= 0 && v.x1 >= m.layout.w && v.y1 >= m.layout.d).toBe(true);
    for (const c of m.outside.cars) expect(c.y + c.d <= v.y1 && c.x + c.w <= v.x1).toBe(true);
    expect(m.factory!.x + m.flow!.truck.x + m.flow!.truck.w <= v.x1).toBe(true);
    expect(m.factory!.x + m.factory!.w <= v.x1).toBe(true);
    expect(v.h).toBeGreaterThanOrEqual(m.layout.h);
  });
});

describe('correctif : caméra stable', () => {
  it('le cadrage ne change pas d’une semaine à l’autre (la caméra ne se recentre pas)', () => {
    let s = ok(hire({ ...newGame(), location: 'atelier' }, 0));
    const a = viewKey(sceneOf(s).view);
    s = ticks(s, 3);
    expect(viewKey(sceneOf(s).view)).toBe(a);
  });
});

describe('lot 21 : marché vivant', () => {
  const atYear = (y: number): GameState => ({ ...createGame(), startYear: y, lastEventYear: y - 1 });

  it('chaque architecture a une catégorie connue', async () => {
    const { CATEGORIES } = await import('../src/content/hardware');
    const ids = CATEGORIES.map((c) => c.id);
    for (const a of ARCHS) expect(ids, a.id).toContain(a.category);
    const by = (c: string) => ARCHS.filter((a) => a.category === c).map((a) => a.id).sort();
    expect(by('jeu')).toEqual(['console', 'handheld', 'vr']);
    expect(by('mobile')).toEqual(['mobile', 'tablet', 'watch']);
    expect(by('image')).toEqual(['camera', 'player']);
  });

  it('courbe de vie : 0,85 à l’apparition (1 si déjà là en 1970), 1 au plein, plancher ensuite', () => {
    for (const a of ARCHS) {
      const start = a.year <= 1970 ? 1 : 0.85;
      expect(marketCurve(a.id, a.year), a.id).toBeCloseTo(start, 5);
      expect(marketCurve(a.id, a.year - 3), a.id).toBeCloseTo(start, 5);
      expect(marketCurve(a.id, a.year + a.life.rise), a.id).toBeCloseTo(1, 5);
      expect(marketCurve(a.id, 2200), a.id).toBeCloseTo(a.life.peak ? a.life.floor : 1, 5);
    }
  });

  it('pics réels : le marché est plus grand au pic que 4 ans avant ou après', () => {
    for (const [id, peak] of [['pc', 2011], ['mobile', 2016], ['camera', 2010], ['player', 2008], ['tablet', 2014]] as const) {
      expect(archDef(id).life.peak, id).toBe(peak);
      expect(marketCurve(id, peak), id).toBeGreaterThan(marketCurve(id, peak + 4));
      expect(marketCurve(id, peak)).toBeGreaterThanOrEqual(marketCurve(id, peak - 4));
    }
  });

  it('les parts de l’année font 100 % et sont nulles avant l’apparition', () => {
    for (const y of [1970, 1990, 2015]) {
      const s = atYear(y);
      const sum = ARCHS.reduce((t, a) => t + marketShareAt(s, a.id), 0);
      expect(sum, String(y)).toBeCloseTo(1, 5);
    }
    expect(marketShareAt(atYear(1990), 'vr')).toBe(0);
    expect(marketTrend(atYear(2014), 'camera')).toBe('down');
    expect(marketTrend(atYear(2012), 'mobile')).toBe('up');
  });

  it('taille du public selon l’affinité', () => {
    const a = archDef('calc');
    expect(audienceSize('calc', 'bureau')).toBe([0.4, 0.6, 0.8, 1][a.affinity.bureau]);
    expect(audienceSize('calc', 'joueurs')).toBe(0.4);
  });

  it('la hype compte deux fois plus et dure plus longtemps', () => {
    const p = { hype: 50 } as Parameters<typeof hypeBoost>[0];
    expect(hypeBoost(p, 0)).toBeCloseTo(2, 5);
    expect(hypeBoost(p, 6)).toBeGreaterThan(1);
  });
});

describe('correctif lot 21 : la courbe du marché suit l’année du calendrier', () => {
  it('un micro-ordinateur vend deux fois moins en 2030 qu’en 2011 (pic), à état égal', () => {
    let s = buildPc(newGame(), 'Atlas');
    const id = devProduct(s)!.id;
    s = ok(releaseProduct(s, id, 'juste'));
    s = { ...s, fans: 1_000_000 * SCALE, rivals: [], events: [] };
    const sold = (year: number) => {
      const w = { ...s, startYear: year - dateOfYear(s.week) + 1, lastEventYear: 3000 };
      const n = ticks(w, 8);
      const q = n.products.find((p) => p.id === id)!;
      return q.history.reduce((t, h) => t + h.units, 0) - q.fanUnits; // lot 26 : les fans fidèles ne suivent pas la courbe du marché
    };
    const peak = sold(2011);
    const late = sold(2030);
    expect(peak).toBeGreaterThan(40);
    expect(late / peak).toBeCloseTo(marketCurve('pc', 2030) / marketCurve('pc', 2011), 1);
  });
});
function dateOfYear(week: number): number {
  return Math.floor((week - 1) / WEEKS_PER_YEAR) + 1;
}

describe('lot 22 : logistique', () => {
  const money = (s: GameState, amount: number): GameState => ({ ...s, cash: s.cash + amount, ledger: [...s.ledger, { id: `test:log:${s.ledger.length}`, week: s.week, amount, kind: 'vente' as const, label: 'test' }] });
  const at = (loc: GameState['location'], fans = 100_000 * SCALE, cash = 5_000_000_000 * SCALE): GameState => money({ ...newGame(), location: loc, fans }, cash);

  it('conditions : usine pour le camion, fans pour le bateau, campus pour l’avion', () => {
    expect(routeLock(at('atelier'), 'camion')).toBe('Il faut l’usine.');
    expect(routeLock(at('usine'), 'camion')).toBeNull();
    expect(routeLock(at('usine', 10_000 * SCALE), 'bateau')).toBe(`Il faut ${(50_000 * SCALE).toLocaleString('fr-FR')} fans.`);
    expect(routeLock(at('usine'), 'avion')).toBe('Il faut le campus.');
    expect(routeLock(at('campus'), 'avion')).toBeNull();
    expect(openRoute(at('usine', 100_000, 0), 'camion').ok).toBe(false);
  });

  it('ouvrir : paie la mise en place, écriture unique, puis refuse une 2e fois', () => {
    const s0 = at('usine');
    const s = ok(openRoute(s0, 'camion'));
    expect(s.routes).toEqual(['camion']);
    expect(s.cash).toBe(s0.cash - 20_000_000 * SCALE);
    expect(s.ledger.filter((e) => e.id.startsWith('route:camion')).length).toBe(1);
    expect(sum(s)).toBe(s.cash);
    expect(openRoute(s, 'camion').ok).toBe(false);
  });

  it('entretien chaque semaine et fermeture sans remboursement', () => {
    let s = ok(openRoute(at('usine'), 'camion'));
    expect(routesUpkeep(s)).toBe(500_000 * SCALE);
    const t = ok(tick(s));
    expect(t.ledger.some((e) => e.id === `w${s.week}:logistique` && e.amount === -500_000 * SCALE)).toBe(true);
    s = ok(closeRoute(t, 'camion'));
    expect(s.routes).toEqual([]);
    expect(routesUpkeep(s)).toBe(0);
    const again = ok(openRoute(s, 'camion'));
    expect(again.ledger.filter((e) => e.id.startsWith('route:camion')).length).toBe(2);
    expect(sum(again)).toBe(again.cash);
  });

  it('bonus selon l’âge : le bateau à partir de la 6e semaine', () => {
    let s = ok(openRoute(at('usine'), 'camion'));
    s = ok(openRoute(s, 'bateau'));
    expect(exportBoost(s, 0)).toBeCloseTo(1.1, 5);
    // L'âge 0 est la 1re semaine de vente : le bateau agit à partir de la 6e semaine (âge 5), pas avant.
    expect(exportBoost(s, 4)).toBeCloseTo(1.1, 5);
    expect(exportBoost(s, 5)).toBeCloseTo(1.25, 5);
    expect(exportBoost(s, 6)).toBeCloseTo(1.25, 5);
    expect(exportBoost(at('usine'), 10)).toBe(1);
  });

  it('une route fait vendre plus', () => {
    let s = buildPc(money({ ...newGame(), location: 'usine', fans: 100_000 * SCALE }, 500_000_000 * SCALE), 'Atlas');
    const id = devProduct(s)!.id;
    s = ok(releaseProduct(s, id, 'juste'));
    const units = (w: GameState) => ticks(w, 8).products.find((p) => p.id === id)!.history.reduce((t, h) => t + h.units, 0);
    expect(units(ok(openRoute(s, 'camion')))).toBeGreaterThan(units(s));
  });

  it('sauvegarde : migration 11 → 12 et validation des routes', () => {
    const s = ok(openRoute(at('usine'), 'camion'));
    const v = validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
    expect(v.ok).toBe(true);
    const old = JSON.parse(JSON.stringify({ ...makeSave(at('usine'), 1), world: oldScale(at('usine')) }));
    old.version = 11;
    old.world.version = 11;
    delete old.world.routes;
    const m = validateSave(old) as { ok: boolean; save: { world: GameState } };
    expect(m.ok).toBe(true);
    expect(m.save.world.routes).toEqual([]);
    const bad = JSON.parse(JSON.stringify(makeSave(s, 1)));
    bad.world.routes = ['camion', 'camion'];
    expect(validateSave(bad).ok).toBe(false);
    bad.world.routes = ['teleport'];
    expect(validateSave(bad).ok).toBe(false);
  });
});

describe('lot 23 : recherches', () => {
  const money = (s: GameState, amount: number): GameState => ({ ...s, cash: s.cash + amount, ledger: [...s.ledger, { id: `test:r23:${s.ledger.length}`, week: s.week, amount, kind: 'vente' as const, label: 'test' }] });
  const learn = (s: GameState, ...ids: string[]): GameState => ({ ...s, researched: [...s.researched, ...ids.map((i) => `up:${i}`)] });
  const usine = (): GameState => money({ ...newGame(), location: 'usine', fans: 100_000 * SCALE, startYear: 2012, lastEventYear: 2011 }, 5_000_000_000 * SCALE);

  it('bonus ignore les améliorations ciblées ; bonusFor les additionne par cible', () => {
    const s = learn(newGame(), 'moteur3d', 'ergonomie', 'etude-joueurs');
    expect(bonus(s, 'review')).toBe(0);
    expect(bonusFor(s, 'catReview', 'jeu')).toBeCloseTo(0.3, 5);
    expect(bonusFor(s, 'catReview', 'mobile')).toBe(0);
    expect(bonusFor(s, 'audience', 'joueurs')).toBeCloseTo(0.05, 5);
  });

  it('logistique : entretien −25 %, délai du bateau −3 semaines (jamais négatif), +3 points par route', () => {
    let s = ok(openRoute(usine(), 'camion'));
    s = ok(openRoute(s, 'bateau'));
    const base = routesUpkeep(s);
    expect(routesUpkeep(learn(s, 'entrepots'))).toBe(Math.round(base * 0.75));
    expect(exportBoost(s, 3)).toBeCloseTo(1.1, 5);
    expect(exportBoost(learn(s, 'conteneurs'), 3)).toBeCloseTo(1.25, 5);
    expect(exportBoost(learn(s, 'suivi'), 0)).toBeCloseTo(1 + 0.1 + 0.03, 5);
    expect(exportBoost(learn(s, 'suivi'), 10)).toBeCloseTo(1 + 0.1 + 0.15 + 0.06, 5);
    expect(exportBoost(learn(usine(), 'suivi'), 10)).toBe(1);
  });

  it('une étude de marché révèle les affinités de son public', () => {
    const s = newGame();
    expect(affinityKnown(s, 'pc', 'joueurs')).toBe(false);
    expect(affinityKnown(learn(s, 'etude-joueurs'), 'pc', 'joueurs')).toBe(true);
    expect(affinityKnown(learn(s, 'etude-joueurs'), 'pc', 'bureau')).toBe(false);
  });

  it('technologie de catégorie : +0,3 à la note des produits de la catégorie seulement', () => {
    const plain = buildPc(newGame(), 'Atlas');
    const tech = buildPc(learn(newGame(), 'ergonomie'), 'Atlas');
    const sc = (s: GameState) => s.products.find((p) => p.name === 'Atlas')!.score!;
    expect(sc(tech)).toBeGreaterThanOrEqual(sc(plain));
    const other = buildPc(learn(newGame(), 'moteur3d'), 'Atlas');
    expect(sc(other)).toBe(sc(plain));
  });

  it('brevets : redevance sur les ventes des concurrents de la catégorie, filiales exclues', () => {
    const s = { ...learn(usine(), 'brevet-ordinateurs'), week: 60 };
    const week = s.week;
    const rivals = [{ id: 'rv:test', company: 'ibn', arch: 'pc' as const, name: 'Test', score: 7, week: week - 2 }];
    const w = { ...s, rivals };
    const inc = patentIncome(w, week);
    expect(inc).toBeGreaterThan(0);
    expect(patentIncome({ ...w, subsidiaries: [{ company: 'ibn', week: 1, price: 1 }] }, week)).toBe(0);
    expect(patentIncome({ ...s, rivals }, week)).toBe(inc);
    expect(patentIncome({ ...usine(), week: 60, rivals }, week)).toBe(0);
    const t = ok(tick(w));
    expect(t.ledger.some((e) => e.id === `brevets:${week}`)).toBe(true);
  });
});

describe('lot 24 : usine séparée et véhicules', () => {
  type B = { x: number; y: number; w: number; d: number };
  const hit = (a: B, b: B) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.d - 1e-9 && b.y < a.y + a.d - 1e-9;
  const at = (loc: GameState['location'], n = 0, extra: Partial<GameState> = {}): GameState => {
    const s = ok(hire({ ...newGame(), location: 'atelier' }, 0));
    const e = s.staff[0];
    return { ...s, location: loc, staff: Array.from({ length: n }, (_, i) => ({ ...e, id: `e${i}`, name: `Nom${i}` })), ...extra };
  };

  it('pas d’usine séparée au garage ni à l’atelier', () => {
    expect(sceneOf(at('garage')).factory).toBeNull();
    expect(sceneOf(at('atelier')).factory).toBeNull();
  });

  it('à l’usine et au campus, l’usine est un bâtiment à part, derrière à droite des bureaux', () => {
    // Derrière à droite des bureaux : elle ne cache jamais leur intérieur.
    expect(sceneOf(at('usine')).factory).toEqual({ x: 13.2, y: -7.2, w: 8, d: 6, h: 175 });
    expect(sceneOf(at('campus')).factory).toEqual({ x: 15.2, y: -8.2, w: 9, d: 7, h: 185 });
    for (const loc of ['usine', 'campus'] as const) {
      const m = sceneOf(at(loc));
      expect(hit(m.factory!, { x: 0, y: 0, w: m.layout.w, d: m.layout.d }), loc).toBe(false);
      for (const b of m.outside.buildings) expect(hit(b, m.factory!), `${loc} ${b.kind}`).toBe(false);
    }
  });

  it('véhicules selon les routes ouvertes, sans chevaucher', () => {
    expect(sceneOf(at('usine')).outside.vehicles).toEqual([]);
    for (const loc of ['usine', 'campus'] as const) {
      const m = sceneOf(at(loc, 16, { routes: ['camion', 'bateau', 'avion'], investments: ['boutiques'] }));
      const v = m.outside.vehicles;
      expect(v.map((x) => x.kind)).toEqual(['semi', 'containers', 'plane']);
      const F = m.factory!;
      const truck = { ...m.flow!.truck, x: m.flow!.truck.x + F.x, y: m.flow!.truck.y + F.y };
      const others: B[] = [F, truck, { x: 0, y: 0, w: m.layout.w, d: m.layout.d }, ...m.outside.cars, ...(m.outside.kiosk ? [m.outside.kiosk] : [])];
      for (const a of v) {
        for (const o of others) expect(hit(a, o), `${loc} ${a.kind} chevauche ${JSON.stringify(o)}`).toBe(false);
        expect(a.x + a.w <= m.view.x1 && a.y + a.d <= m.view.y1, `${loc} ${a.kind} dans le cadre`).toBe(true);
        expect(m.factory!.y >= m.view.y0, `${loc} usine dans le cadre`).toBe(true);
      }
      for (const [i, a] of v.entries()) for (const [j, b] of v.entries()) if (i < j) expect(hit(a, b)).toBe(false);
    }
  });
});

describe('lot 25 : nouveau produit', () => {
  // Lot 29 : les montants et fans des tests sont écrits à l'ancienne échelle, multipliés ici par SCALE.
  const rich = (s: GameState, cash0: number, fans0: number): GameState => {
    const cash = cash0 * SCALE;
    return { ...s, fans: fans0 * SCALE, cash: s.cash + cash, ledger: [...s.ledger, { id: `cadeau${s.ledger.length}`, week: 1, amount: cash, kind: 'vente' as const, label: 'test' }] };
  };
  it('forme Portable de la console : cachée, reconnue, refusée, pas préremplie', async () => {
    const { styleOf } = await import('../src/content/hardware');
    const { moveTo, research, styleOptions } = await import('../src/game/engine');
    const poche = styleOf('console').shapes.find((x) => x.id === 'poche');
    expect(poche?.hidden).toBe(true);
    expect(poche?.label).toBe('Portable');
    const late = { ...newGame(), week: 25 * WEEKS_PER_YEAR + 1 };
    expect(styleOptions(late, 'console').shapes.map((x) => x.id)).not.toContain('poche');
    let s = ok(moveTo(rich({ ...newGame(), startYear: 1980 }, 5_000_000, 2_000), 'atelier'));
    s = ok(moveTo(rich(s, 32_000_000, 25_000), 'usine'));
    s = ok(research({ ...s, rp: 150 }, 'arch:console'));
    s = ok(startProduct(s, 'console', 'joueurs', 'Box'));
    const id = devProduct(s)!.id;
    while (devProduct(s)!.status !== 'needHardware') s = ok(tick(s));
    const parts = slotsOf('console').map((_, i) => partsAvailable(s, 'console', i)[0].id);
    s = ok(chooseHardware(s, id, parts, parts.map((): Tune => 'normal')));
    while (devProduct(s)!.status !== 'needStyle') s = ok(tick(s));
    expect(chooseStyle(s, id, { shape: 'poche', finish: 'plastique', color: 'blanc', detail: 'aucun' }).ok).toBe(false);
    const a = ok(chooseStyle(s, id, { shape: 'tour', finish: 'plastique', color: 'blanc', detail: 'aucun' }));
    const legacy = { ...a, products: a.products.map((p) => (p.id === id ? { ...p, style: { ...p.style!, shape: 'poche' } } : p)) };
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(legacy, 1)))).ok).toBe(true);
    const succ = { ...legacy.products.find((p) => p.id === id)!, id: 'succ', prev: id, style: null };
    expect(prefillStyle(legacy, succ).shape).not.toBe('poche');
  });

  it('groupes par catégorie et ligne Bientôt', async () => {
    const { archGroups, lockReason, soonLine } = await import('../src/ui/game/archPicker');
    const g = archGroups(newGame());
    expect(g.map((x) => x.id)).toEqual(['calcul', 'ordinateurs', 'jeu', 'mobile', 'image']);
    const mobile = g.find((x) => x.id === 'mobile')!;
    expect(mobile.open).toEqual([]);
    expect(soonLine(mobile)).toBe('Bientôt : Smartphone (2007), Tablette (2010), Montre connectée (2013).');
    expect(g.flatMap((x) => [...x.open.map((d) => d.id), ...x.locked.map((l) => l.def.id)]).sort()).toEqual(ARCHS.map((a) => a.id).sort());
    expect(lockReason('Apparaît en 2016.')).toBe('2016');
    expect(lockReason('Il faut le campus.')).toBe('il faut le campus');
    expect(lockReason('Il faut 50 000 fans.')).toBe('il faut 50 000 fans');
    expect(soonLine({ ...mobile, locked: [] })).toBe('');
    const s = { ...newGame(), archs: [...newGame().archs, 'vr' as const] };
    expect(archGroups(s).find((x) => x.id === 'jeu')!.open.map((d) => d.id)).toContain('vr');
  });
});

describe('lot 26 : fans et ventes', () => {
  it('nouvelle partie à jour, produit neuf à 0 unité fan', () => {
    expect(createGame().version).toBe(GAME_VERSION);
    const n = ok(startProduct(newGame(), 'calc', 'bureau', 'Calc'));
    expect(devProduct(n)!.fanUnits).toBe(0);
  });

  it('sauvegarde v12 migrée : fanUnits à 0', () => {
    const w = released();
    const old = JSON.parse(JSON.stringify(oldScale(w))) as Record<string, unknown>;
    old.version = 12;
    old.products = (old.products as Record<string, unknown>[]).map(({ fanUnits: _f, ...rest }) => rest);
    const v = validateSave({ ...makeSave(w, 1), version: 12, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.products[0].fanUnits).toBe(0);
    expect(tick(v.save.world).ok).toBe(true);
  });

  it('fanUnits négatif refusé', () => {
    const w = released();
    const bad = { ...w, products: w.products.map((p) => ({ ...p, fanUnits: -1 })) };
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(bad, 1)))).ok).toBe(false);
  });

  it('acheteurs fidèles : 4 premières semaines, proportionnels aux fans', async () => {
    const { fanBuyers } = await import('../src/game/engine');
    const w = released();
    const q = { ...w.products[0], score: 8 };
    expect(fanBuyers({ ...w, fans: 0 }, q, 0)).toBe(0);
    expect(fanBuyers({ ...w, fans: 100_000 }, q, 4)).toBe(0);
    const a = fanBuyers({ ...w, fans: 100_000 }, q, 0);
    expect(a).toBeGreaterThan(0);
    expect(fanBuyers({ ...w, fans: 200_000 }, q, 0)).toBeGreaterThanOrEqual(2 * a - 1);
    expect(fanBuyers({ ...w, fans: 100_000 }, { ...q, discount: 20 }, 0)).toBeGreaterThan(a);
    expect(fanBuyers({ ...w, fans: 100_000 }, q, 3)).toBeLessThan(a);
  });

  it('bonus des fans sans plafond', async () => {
    const { fanBoost } = await import('../src/game/engine');
    expect(fanBoost(0)).toBe(1);
    expect(fanBoost(100_000)).toBeGreaterThan(fanBoost(10_000));
    expect(fanBoost(10_000)).toBeGreaterThan(fanBoost(6_000));
    expect(fanBoost(1_000_000)).toBeGreaterThan(3);
  });

  it('doubler les fans augmente les ventes du lancement d’au moins 20 %', () => {
    const b = buildPc(newGame(), 'Atlas');
    const id = devProduct(b)!.id;
    const launch = (fans: number) => {
      let s = ok(releaseProduct({ ...b, fans }, id, 'juste'));
      s = { ...s, fans, products: s.products.map((p) => (p.id === id ? { ...p, score: 8 } : p)) };
      s = ticks(s, 4);
      return s.products.find((p) => p.id === id)!.history.slice(0, 4).reduce((t, h) => t + h.units, 0);
    };
    expect(launch(100_000 * SCALE)).toBeGreaterThanOrEqual(1.2 * launch(50_000 * SCALE));
  });

  it('les acheteurs fans ne créent pas de fans', () => {
    const b = buildPc(newGame(), 'Atlas');
    const id = devProduct(b)!.id;
    let s = ok(releaseProduct({ ...b, fans: 100_000 * SCALE }, id, 'juste'));
    s = { ...s, products: s.products.map((p) => (p.id === id ? { ...p, score: 9 } : p)) };
    const before = s.products.find((p) => p.id === id)!.fansGained;
    s = ticks(s, 4);
    const p = s.products.find((x) => x.id === id)!;
    const units = p.history.reduce((t, h) => t + h.units, 0);
    expect(p.fanUnits).toBeGreaterThan(0);
    expect(p.fanUnits).toBeLessThanOrEqual(units);
    expect(p.fansGained - before).toBeLessThanOrEqual(Math.round((units - p.fanUnits) * 4 * FAN.perUnit) + 4);
  });

  it('bilan : dont X achetées par tes fans', () => {
    const b = buildPc(newGame(), 'Atlas');
    const id = devProduct(b)!.id;
    let s = ok(releaseProduct({ ...b, fans: 100_000 * SCALE }, id, 'juste'));
    s = { ...s, fans: 100_000 * SCALE, products: s.products.map((p) => (p.id === id ? { ...p, score: 8 } : p)) };
    s = ticks(s, SALES_CURVE.length + 1);
    const p = s.products.find((x) => x.id === id)!;
    const report = s.inbox.find((i) => i.kind === 'report' && i.ref === id)!;
    expect(p.fanUnits).toBeGreaterThan(0);
    expect(report.lines[0]).toMatch(new RegExp(`dont ${p.fanUnits.toLocaleString('fr-FR').replace(/\s/g, '\\s')} achetées par tes fans$`));
  });
});


describe('lot 27 : réglage des composants', () => {
  it('emplacements clés : 2 par clientèle', async () => {
    const { keySlots } = await import('../src/content/hardware');
    expect(keySlots('pc', 'joueurs')).toEqual(['gpu', 'sound']);
    expect(keySlots('server', 'entreprises')).toEqual(['cpu', 'io']);
    const os = keySlots('os', 'createurs');
    expect(os).toHaveLength(2);
    expect(os).toContain('ui');
    for (const a of ARCHS) for (const au of ['bureau', 'joueurs', 'createurs', 'entreprises'] as const) {
      const k = keySlots(a.id, au);
      expect(k, `${a.id}/${au}`).toHaveLength(2);
      expect(new Set(k).size).toBe(2);
      for (const id of k) expect(slotsOf(a.id).some((sl) => sl.id === id)).toBe(true);
    }
  });

  it('sauvegarde v13 migrée vers les réglages', () => {
    const w = released();
    const old = JSON.parse(JSON.stringify(oldScale(w))) as Record<string, unknown>;
    old.version = 13;
    old.products = (old.products as Record<string, unknown>[]).map(({ tune: _t, ...rest }) => ({ ...rest, effort: [3, 1, 2, 2, 0, 4] }));
    const v = validateSave({ ...makeSave(w, 1), version: 13, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(GAME_VERSION);
    expect(v.save.world.products[0].tune).toEqual(['perf', 'eco', 'normal', 'normal', 'eco', 'perf']);
    expect('effort' in v.save.world.products[0]).toBe(false);
    const dev = ok(startProduct(newGame(), 'calc', 'bureau', 'Calc'));
    const o2 = JSON.parse(JSON.stringify(oldScale(dev))) as Record<string, unknown>;
    o2.version = 13;
    o2.products = (o2.products as Record<string, unknown>[]).map(({ tune: _t, ...rest }) => ({ ...rest, effort: null }));
    const v2 = validateSave({ ...makeSave(dev, 1), version: 13, world: o2 });
    expect(v2.ok && v2.save.world.products[0].tune).toBe(null);
  });

  it('réglage inconnu refusé', () => {
    const w = released();
    const bad = { ...w, products: w.products.map((p) => ({ ...p, tune: ['turbo', 'normal', 'normal'] })) } as unknown as GameState;
    expect(validateSave(JSON.parse(JSON.stringify(makeSave(bad, 1)))).ok).toBe(false);
  });

  it('Perf : plus de Technique, coût par unité plus haut ; Éco l’inverse', async () => {
    const { phasePoints, unitCostOf } = await import('../src/game/engine');
    const p = released().products[0];
    const parts = ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'];
    const at = (tune: Tune[]) => ({ tech: phasePoints({ ...p, parts, tune }, 1).tech, cost: unitCostOf({ ...p, parts, tune }) });
    const normal = at(N(6));
    const perf = at(['perf', ...N(5)]);
    const eco = at(['eco', ...N(5)]);
    expect(perf.tech).toBeGreaterThan(normal.tech);
    expect(perf.cost).toBeGreaterThan(normal.cost);
    expect(eco.tech).toBeLessThan(normal.tech);
    expect(eco.cost).toBeLessThan(normal.cost);
  });

  it('tout Normal : mêmes points et même coût que sans réglage (ancien effort de 2 crans)', async () => {
    const { phasePoints, unitCostOf } = await import('../src/game/engine');
    const p = released().products[0];
    const legacy = { ...p, tune: null };
    expect(phasePoints({ ...p, tune: N(6) }, 1)).toEqual(phasePoints(legacy, 1));
    expect(unitCostOf({ ...p, tune: N(6) })).toBe(unitCostOf(legacy));
  });

  it('note : Perf sur les clés +TUNE.review chacune, Éco −TUNE.review, ailleurs rien', async () => {
    const { tuneReview } = await import('../src/game/engine');
    const p = { ...released().products[0], audience: 'joueurs' as const }; // clés : graphique (4) et son (5)
    expect(tuneReview({ ...p, tune: N(6) })).toBe(0);
    expect(tuneReview({ ...p, tune: [...N(4), 'perf', 'perf'] })).toBeCloseTo(2 * TUNE.review);
    expect(tuneReview({ ...p, tune: [...N(4), 'eco', 'normal'] })).toBeCloseTo(-TUNE.review);
    expect(tuneReview({ ...p, tune: ['perf', 'perf', 'perf', 'perf', 'normal', 'normal'] })).toBe(0);
  });

  it('les testeurs commentent les clés poussées en Perf', () => {
    const b = buildPc(newGame(), 'Atlas', ['cpu2', 'ram2', 'mb2'], [...N(4), 'perf', 'perf']);
    expect(b.products[0].reviews[0].text).toMatch(/graphique et son poussé au maximum : les Joueurs vont apprécier\.$/);
    const c = buildPc(newGame(), 'Brique', ['cpu2', 'ram2', 'mb2'], [...N(4), 'eco', 'normal']);
    expect(c.products[0].reviews[0].text).toMatch(/graphique au rabais : les Joueurs le remarqueront\.$/);
  });

  it('OS : le réglage change le coût des modules', async () => {
    const { modulesCost } = await import('../src/game/engine');
    const parts = ['k2', 'd2', 'u2'];
    const normal = modulesCost('os', parts, N(3));
    expect(normal).toBe(modulesCost('os', parts));
    expect(modulesCost('os', parts, ['perf', 'perf', 'perf'])).toBeGreaterThan(normal);
    expect(modulesCost('os', parts, ['eco', 'eco', 'eco'])).toBeLessThan(normal);
  });

  it('successeur : réglage repris s’il est valable, sinon tout Normal', () => {
    let n = buildPc(newGame(), 'Atlas', ['cpu2', 'ram2', 'mb2'], ['perf', ...N(5)]);
    const a = n.products[0];
    n = ok(releaseProduct(n, a.id, 'juste'));
    n = ok(startProduct(n, 'pc', 'joueurs', 'Atlas II', a.line, a.id));
    const succ = devProduct(n)!;
    expect(prefillHardware(n, succ).tune).toEqual(['perf', ...N(5)]);
    const odd = { ...n, products: n.products.map((p) => (p.id === a.id ? { ...p, tune: N(3) } : p)) };
    expect(prefillHardware(odd, succ).tune).toEqual(N(6));
  });

  it('le prix de vente ne suit pas le réglage : Perf réduit la marge, Éco l’augmente', async () => {
    const { unitPriceOf, unitCostOf } = await import('../src/game/engine');
    const p = released().products[0];
    const normal = { ...p, tune: N(6) };
    const perf = { ...p, tune: ['perf', 'perf', 'perf', 'perf', 'perf', 'perf'] as Tune[] };
    const eco = { ...p, tune: ['eco', 'eco', 'eco', 'eco', 'eco', 'eco'] as Tune[] };
    expect(unitPriceOf(perf, 'juste')).toBe(unitPriceOf(normal, 'juste'));
    expect(unitPriceOf(eco, 'juste')).toBe(unitPriceOf(normal, 'juste'));
    expect(unitPriceOf(perf, 'juste') - unitCostOf(perf)).toBeLessThan(unitPriceOf(normal, 'juste') - unitCostOf(normal));
  });

  it('Perf sur 2 emplacements au plus', () => {
    const b = released();
    let s = ok(startProduct(b, 'pc', 'joueurs', 'Atlas Bis'));
    const id = devProduct(s)!.id;
    s = ticks(s, PHASES[0].weeks);
    const parts = ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'];
    const r = chooseHardware(s, id, parts, ['perf', 'perf', 'perf', 'normal', 'normal', 'normal']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(`Perf sur ${TUNE.maxPerf} emplacements au plus.`);
    expect(chooseHardware(s, id, parts, ['perf', 'perf', 'eco', 'eco', 'eco', 'eco']).ok).toBe(true);
  });

  it('pénurie : la part de chaque famille suit le coût réglé', async () => {
    const { shortageFactor, partById } = await import('../src/game/engine');
    const w = released();
    const s = { ...w, week: 5, events: [{ id: 'x', kind: 'shortage', target: 'ram', value: 1, start: 1, end: 100, title: 'x' }] } as GameState;
    const parts = ['cpu2', 'ram2', 'mb2', 'st1', 'g1', 'so1'];
    const tune: Tune[] = ['normal', 'eco', 'normal', 'normal', 'normal', 'normal'];
    const costs = parts.map((id, i) => (partById('pc', i, id)?.cost ?? 0) * TUNE[tune[i]].cost);
    const total = costs.reduce((a, c) => a + c, 0);
    expect(shortageFactor(s, { arch: 'pc', parts, tune })).toBeCloseTo(1 + costs[1] / total, 10);
  });

  it('composants visibles : la prochaine sortie reste en aperçu, les recherches en attente d’une autre sont masquées', async () => {
    const { partsShown } = await import('../src/game/engine');
    const s = newGame(); // 1970 : cpu3 sort en 1971
    const ids = partsShown(s, 'pc', 0).map((c) => c.id);
    expect(ids).toContain('cpu3');
    const y = { ...s, week: 5 * WEEKS_PER_YEAR + 1 }; // 1975 : cpu3 à rechercher, cpu4 (1974) attend cpu3
    const later = partsShown(y, 'pc', 0).map((c) => c.id);
    expect(later).toContain('cpu3');
    expect(later).not.toContain('cpu4');
  });

  it('écran : Perf désactivé ailleurs quand 2 emplacements sont déjà en Perf', async () => {
    const { perfBlocked } = await import('../src/game/engine');
    const tune: Tune[] = ['perf', 'perf', 'normal', 'normal', 'normal', 'normal'];
    expect(perfBlocked(tune, 2)).toBe(true);
    expect(perfBlocked(tune, 0)).toBe(false);
    expect(perfBlocked(['perf', ...N(5)], 3)).toBe(false);
  });
});


describe('lot 28 : Carrière lisible', () => {
  it('chiffres courts', async () => {
    const { shortNum, shortEur, num } = await import('../src/game/engine');
    const sp = ' ';
    expect(shortNum(143_529)).toBe(num(143_529));
    expect(shortNum(999_999)).toBe(num(999_999));
    expect(shortNum(1_000_000)).toBe(`1${sp}M`);
    expect(shortNum(1_850_000)).toBe(`1,85${sp}M`);
    expect(shortNum(2_500_000_000)).toBe(`2,5${sp}Md`);
    expect(shortEur(185_402_140)).toBe(`1,85${sp}M€`);
    expect(shortEur(100_000_000)).toBe(`1${sp}M€`);
    expect(shortEur(99_999_900)).toBe(`${num(999_999)}${sp}€`);
    expect(shortEur(-150_000_000)).toBe(`−1,5${sp}M€`);
  });
});

describe('lot 29 : échelle ×100', () => {
  it('départ, loyer, lieux, bonus des fans et jalons à l’échelle', async () => {
    const H = await import('../src/content/hardware');
    const { fanBoost } = await import('../src/game/engine');
    const { MILESTONES } = await import('../src/content/career');
    expect(H.SCALE).toBe(100);
    expect(H.START_CASH).toBe(150_000_000);
    expect(H.WEEKLY_COST).toBe(3_000_000);
    expect(H.LOCATIONS.find((l) => l.id === 'campus')).toMatchObject({ price: 650_000_000_000, fans: 5_000_000, year: 1995, rent: 600_000_000 });
    expect(H.ARCHS.find((a) => a.id === 'pc')).toMatchObject({ market: 400 });
    expect(fanBoost(600_000)).toBeCloseTo(3 + FAN.boost * Math.log10(2), 10);
    expect(MILESTONES.find((m) => m.id === 'fans-1m')).toMatchObject({ label: '100 millions de fans', target: 100_000_000 });
    expect(MILESTONES.find((m) => m.id === 'cash-100m')).toMatchObject({ label: '10 Md€ en caisse', target: 1_000_000_000_000 });
  });

  it('sauvegarde v14 mise à l’échelle', () => {
    let w = released();
    w = ticks(w, 3);
    w = { ...w, subsidiaries: [{ company: 'ibn', week: 1, price: 2_000_000_000 * SCALE }] };
    const old = oldScale(w) as unknown as Record<string, unknown>;
    old.version = 14;
    const v = validateSave({ ...makeSave(w, 1), version: 14, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const n = v.save.world;
    expect(n.version).toBe(GAME_VERSION);
    expect(n.cash).toBe(w.cash);
    expect(n.fans).toBe(w.fans);
    expect(n.ledger.map((e) => e.amount)).toEqual(w.ledger.map((e) => e.amount));
    expect(n.products[0].history).toEqual(w.products[0].history);
    expect(n.products[0].fansGained).toBe(w.products[0].fansGained);
    expect(n.contracts.map((c) => c.pay)).toEqual(w.contracts.map((c) => c.pay));
    expect(n.subsidiaries[0].price).toBe(2_000_000_000 * SCALE);
    expect(n.cash).toBe(START_CASH + n.ledger.reduce((a, e) => a + e.amount, 0));
  });

  it('le Siège demande toujours 10 millions de fans (seuil à l’échelle)', async () => {
    const { INVESTMENTS } = await import('../src/content/career');
    const { investmentLock } = await import('../src/game/engine');
    const siege = INVESTMENTS.find((i) => i.id === 'siege')!;
    expect(siege.fans).toBe(100_000 * SCALE);
    const s = { ...newGame(), location: 'usine' as const, cash: siege.price * 2 };
    expect(investmentLock({ ...s, fans: 100_000 * SCALE - 1 }, siege)).not.toBeNull();
    expect(investmentLock({ ...s, fans: 100_000 * SCALE }, siege)).toBeNull();
  });
});


describe('lot 30 : recherche matériel', () => {
  it('12 composants intermédiaires datés, chaîne de recherche respectée', async () => {
    const { SLOT_DEFS } = await import('../src/content/hardware');
    const { researchItems } = await import('../src/game/engine');
    const want: Record<string, [string, number]> = {
      cpu6b: ['cpu', 1982], cpu7b: ['cpu', 1989], cpu9b: ['cpu', 2003], cpu11b: ['cpu', 2011], cpu11c: ['cpu', 2015],
      ram7b: ['ram', 1993], ram9b: ['ram', 2004], ram11b: ['ram', 2016], st6b: ['storage', 1996], io4b: ['io', 1999], io6b: ['io', 2011], sc6b: ['screen', 2010],
    };
    for (const [id, [slot, year]] of Object.entries(want)) {
      const c = SLOT_DEFS[slot as keyof typeof SLOT_DEFS].parts.find((x) => x.id === id);
      expect(c, id).toBeDefined();
      expect(c!.year, id).toBe(year);
    }
    for (const sl of Object.values(SLOT_DEFS))
      for (let i = 1; i < sl.parts.length; i++) {
        expect(sl.parts[i].year, `${sl.id} ${sl.parts[i].id}`).toBeGreaterThanOrEqual(sl.parts[i - 1].year);
        expect(sl.parts[i].tech, `${sl.id} ${sl.parts[i].id}`).toBeGreaterThan(sl.parts[i - 1].tech);
      }
    const y = { ...newGame(), week: 15 * WEEKS_PER_YEAR + 1, researched: [...newGame().researched, 'part:cpu3', 'part:cpu4', 'part:cpu5', 'part:cpu6'] };
    expect(researchItems(y).find((x) => x.id === 'part:cpu7')!.lock).toBe('Il faut d’abord : Intol 80286.');
    const done = { ...y, researched: [...y.researched, 'part:cpu7'] };
    expect(partsAvailable(done, 'pc', 0).map((c) => c.id)).toContain('cpu7');
  });

  it('10 technologies matériel datées', () => {
    const want: Record<string, [number, string, string, number]> = {
      'cache-integre': [1989, 'slotTech', 'cpu', 0.1],
      raid: [1988, 'slotTech', 'storage', 0.1],
      mp3: [1993, 'slotTech', 'sound', 0.1],
      acpi: [1996, 'slotTech', 'battery', 0.15],
      ddr: [2000, 'slotTech', 'ram', 0.1],
      '80plus': [2004, 'slotCost', 'psu', -0.15],
      multicoeur: [2005, 'slotTech', 'cpu', 0.15],
      'calcul-gpu': [2007, 'slotTech', 'gpu', 0.15],
      'verre-renforce': [2007, 'slotTech', 'screen', 0.1],
      'transistors-3d': [2012, 'slotCost', 'cpu', -0.1],
    };
    for (const [id, [year, effect, target, value]] of Object.entries(want)) expect(UPGRADES.find((u) => u.id === id), id).toMatchObject({ year, effect, target, value });
  });

  it('bonus de Technique d’un emplacement : seul l’emplacement visé monte', async () => {
    const { phasePoints, phaseForecast } = await import('../src/game/engine');
    const p = { ...released().products[0], tune: N(6) };
    const base = phasePoints(p, 1).tech;
    expect(phasePoints(p, 1, 1, (id) => (id === 'cpu' ? 0.1 : 0)).tech).toBeGreaterThan(base);
    expect(phasePoints(p, 1, 1, (id) => (id === 'battery' ? 0.5 : 0)).tech).toBe(base); // un micro-ordinateur n'a pas de batterie
    const s = { ...newGame(), week: 20 * WEEKS_PER_YEAR + 1 };
    const sp = { ...p, status: 'prototype' as const };
    const withUp = { ...s, researched: [...s.researched, 'up:cache-integre'] };
    expect(phaseForecast(withUp, sp, 1).tech).toBeGreaterThan(phaseForecast(s, sp, 1).tech);
  });

  it('baisse de coût d’un emplacement, prix inchangé', async () => {
    const { unitCostOf, unitPriceOf, releaseProduct: rel } = await import('../src/game/engine');
    const p = { ...released().products[0], tune: N(6) };
    expect(unitCostOf(p, 1, (id) => (id === 'cpu' ? -0.1 : 0))).toBeLessThan(unitCostOf(p));
    const b = buildPc(newGame(), 'Atlas');
    const id = devProduct(b)!.id;
    const plain = ok(rel(b, id, 'juste')).products[0];
    const cut = ok(rel({ ...b, researched: [...b.researched, 'up:transistors-3d'] }, id, 'juste')).products[0];
    expect(cut.unitCost).toBeLessThan(plain.unitCost);
    expect(cut.unitPrice).toBe(plain.unitPrice);
    expect(unitPriceOf(p, 'juste')).toBe(unitPriceOf({ ...p }, 'juste'));
  });

  it('une baisse de coût recherchée profite aussi aux produits déjà en vente (historique inchangé)', async () => {
    const { research: doResearch } = await import('../src/game/engine');
    let s = released();
    s = ticks(s, 2);
    const id = s.products[0].id;
    const before = s.products[0].unitCost;
    const history = JSON.parse(JSON.stringify(s.products[0].history));
    s = { ...s, week: (2012 - s.startYear) * WEEKS_PER_YEAR + 1, rp: 10_000 };
    const r = ok(doResearch(s, 'up:transistors-3d'));
    const p = r.products.find((x) => x.id === id)!;
    expect(p.unitCost).toBeLessThan(before);
    expect(p.history).toEqual(history);
  });
});

