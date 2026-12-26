import { describe, expect, it } from 'vitest';
import { EXCLUSIVE, STUDIOS, TITLES } from '../src/content/exclusives';
import { GAME_VERSION, START_CASH, WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import { PLATFORMS, type PlatformId } from '../src/content/platforms';
import { createGame, passExclusive, seeded, signExclusive, signLock, startProduct, tick, type Exclusive, type ExclusiveOffer, type GameState, type Product, type Result } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { averageBoost, boostRange, currentExclusive, exclusivePrice, exclusiveSales, exclusiveScore, scoreBoost, yearlyMargin } from '../src/game/exclusives';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;
const EUR = 100;
const MODEL: Product = (() => {
  const g = createGame();
  return ok(startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas')).products[0];
})();
/** Produit retiré, avec la marge donnée (en euros) par semaine. */
function sold(arch: ArchId, margins: Record<number, number>, id = `p-${arch}`): Product {
  const list = Object.keys(margins).map(Number).sort((a, b) => a - b);
  return {
    ...MODEL, id, arch, name: id, line: id, status: 'retired', score: 7, price: 'juste', releaseWeek: list[0] ?? 1,
    history: list.map((week) => ({ week, units: 1000, revenue: margins[week] * 2 * EUR, cost: margins[week] * EUR, rivals: 0 })),
  };
}
const world = (year: number, products: Product[]): GameState => ({ ...createGame(), week: weekOf(year), products });
const deal = (signedWeek: number, changes: Partial<Exclusive> = {}): Exclusive => ({
  id: 'x1', platform: 'jeu', studio: STUDIOS[0].id, title: TITLES.jeu[0], price: 80_000_000 * EUR, signedWeek,
  releaseWeek: signedWeek + EXCLUSIVE.delay, endWeek: signedWeek + EXCLUSIVE.delay + EXCLUSIVE.weeks, score: 6.5, gain: 0, ...changes,
});

describe('règles des exclusivités', () => {
  it('a deux studios par nombre d’étoiles, et des noms uniques', () => {
    for (const stars of [1, 2, 3, 4, 5]) expect(STUDIOS.filter((x) => x.stars === stars)).toHaveLength(2);
    expect(new Set(STUDIOS.map((x) => x.id)).size).toBe(STUDIOS.length);
    expect(new Set(STUDIOS.map((x) => x.name)).size).toBe(STUDIOS.length);
    const titles = PLATFORMS.flatMap((p) => TITLES[p.id]);
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of PLATFORMS) expect(TITLES[p.id].length).toBeGreaterThanOrEqual(12);
  });

  it('tire la même note pour un même titre, autour de la moyenne du studio', () => {
    expect(exclusiveScore('x7', 3, seeded)).toBe(exclusiveScore('x7', 3, seeded));
    for (const stars of [1, 2, 3, 4, 5]) {
      const notes = Array.from({ length: 4000 }, (_, i) => exclusiveScore(`x${i}`, stars, seeded));
      expect(notes.every((n) => n >= 1 && n <= 10 && Number.isInteger(n * 2))).toBe(true);
      expect(Math.abs(notes.reduce((a, n) => a + n, 0) / notes.length - (EXCLUSIVE.mean + EXCLUSIVE.perStar * stars))).toBeLessThan(0.15);
    }
  });

  it('aide les ventes selon la note', () => {
    expect(scoreBoost(2)).toBe(EXCLUSIVE.floor);
    expect(scoreBoost(3)).toBe(EXCLUSIVE.floor);
    expect(scoreBoost(6.5)).toBeCloseTo(EXCLUSIVE.max / 2);
    expect(scoreBoost(10)).toBeCloseTo(EXCLUSIVE.max);
  });

  it('calcule l’aide moyenne et la fourchette d’un studio sans hasard', () => {
    let previous = 0;
    for (const stars of [1, 2, 3, 4, 5]) {
      const drawn = Array.from({ length: 4000 }, (_, i) => scoreBoost(exclusiveScore(`y${i}`, stars, seeded)));
      const mean = averageBoost(stars);
      expect(Math.abs(mean - drawn.reduce((a, b) => a + b, 0) / drawn.length)).toBeLessThan(0.005);
      expect(mean).toBeGreaterThan(previous);
      previous = mean;
      const { low, high } = boostRange(stars);
      expect(low).toBeLessThan(mean);
      expect(high).toBeGreaterThan(mean);
    }
  });

  it('retient la meilleure base entre la dernière année et la moyenne sur 3 ans', () => {
    const w = weekOf(1990);
    const busy = world(1990, [sold('console', { [w - 10]: 30_000_000 }), sold('camera', { [w - 10]: 90_000_000 })]);
    expect(yearlyMargin(busy, 'jeu')).toBe(30_000_000 * EUR);
    const idle = world(1990, [sold('console', { [w - 100]: 30_000_000 })]);
    expect(yearlyMargin(idle, 'jeu')).toBe(10_000_000 * EUR);
    expect(yearlyMargin(world(1990, []), 'jeu')).toBe(0);
    // Les achats des fans (ici 40 % des unités) ne profitent pas de l'exclusivité : hors du prix et de la fourchette.
    const fans = world(1990, [{ ...sold('console', { [w - 10]: 30_000_000 }), fanUnits: 400 }]);
    expect(yearlyMargin(fans, 'jeu')).toBe(18_000_000 * EUR);
  });

  it('retire les achats des fans des semaines où ils ont eu lieu, à leur marge', () => {
    const w = weekOf(1990) - 20;
    // 4 semaines à 1 000 € de marge par unité, puis 8 semaines soldées à 100 €. Les fans : 2 000 unités, au lancement.
    const history = Array.from({ length: 12 }, (_, i) => ({ week: w + i, units: 1000, revenue: (i < 4 ? 2000 : 1100) * 1000 * EUR, cost: 1000 * 1000 * EUR, rivals: 0 }));
    const p: Product = { ...sold('console', {}), releaseWeek: w, history, fanUnits: 2000 };
    // Reste : (4 000 − 2 000) × 1 000 € + 8 000 × 100 € = 2,8 M€.
    expect(yearlyMargin(world(1990, [p]), 'jeu')).toBe(2_800_000 * EUR);
  });

  it('fixe un prix à la taille de la plateforme', () => {
    const price = exclusivePrice(318_000_000 * EUR, 3) / EUR;
    expect(price).toBeGreaterThan(70_000_000);
    expect(price).toBeLessThan(83_000_000);
    expect(Number(price.toPrecision(2))).toBe(price);
    expect(exclusivePrice(318_000_000 * EUR, 5)).toBeGreaterThan(exclusivePrice(318_000_000 * EUR, 1));
  });

  it('n’aide que les produits de la plateforme, et seulement pendant l’exclusivité', () => {
    const x = deal(1000);
    const at = (week: number, arch: ArchId = 'console') => exclusiveSales({ ...world(1990, []), week, exclusives: [x] }, arch);
    expect(at(x.releaseWeek - 1)).toBe(0);
    expect(at(x.releaseWeek)).toBeCloseTo(0.125);
    expect(at(x.endWeek - 1)).toBeCloseTo(0.125);
    expect(at(x.endWeek)).toBe(0);
    expect(at(x.releaseWeek, 'pc')).toBe(0);
    const s = { ...world(1990, []), exclusives: [x] };
    const cur = (week: number, id: PlatformId = 'jeu') => currentExclusive({ ...s, week }, id)?.id ?? null;
    expect([cur(1000), cur(x.endWeek - 1), cur(x.endWeek), cur(1000, 'mobile')]).toEqual(['x1', 'x1', null, null]);
  });
});

describe('exclusivités, semaine après semaine', () => {
  const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
  const ticks = (s: GameState, n: number) => {
    for (let i = 0; i < n; i++) s = ok(tick(s));
    return s;
  };
  /** 1990 : plateforme Jeu ouverte depuis 23 semaines, avec une bonne année de ventes. */
  const gaming = (margin = 300_000_000): GameState => {
    const s = world(1990, [sold('console', { [weekOf(1990) - 5]: margin })]);
    return { ...s, platforms: { ...s.platforms, jeu: { openWeek: s.week - 23, fee: 20, feeWeek: null, catalogue: 0 } } };
  };
  const offered = (s: GameState, changes: Partial<ExclusiveOffer> = {}): GameState => ({
    ...s, exclusiveOffers: { ...s.exclusiveOffers, jeu: { id: 'x900', studio: 'etoile-filante', title: 'Course spatiale', price: 80_000_000 * EUR, week: s.week, ...changes } },
  });
  /** Trésorerie choisie, avec un grand livre qui tombe juste. */
  const rich = (s: GameState, euros: number): GameState => {
    const ledger = [...s.ledger, { id: 'test:apport', week: 1, amount: euros * EUR - sum(s), kind: 'vente' as const, label: 'test' }];
    return { ...s, ledger, cash: euros * EUR };
  };

  it('propose une offre toutes les 24 semaines, qui expire après 12', () => {
    let s = gaming();
    expect(s.exclusiveOffers.jeu).toBeNull();
    s = ticks(s, 1);
    const o = s.exclusiveOffers.jeu!;
    expect(o).toMatchObject({ week: s.week });
    expect(o.price).toBeGreaterThan(30_000_000 * EUR);
    expect(TITLES.jeu).toContain(o.title);
    expect(s.exclusiveOffers.mobile).toBeNull();
    expect(s.inbox.filter((i) => i.kind === 'event' && i.title.startsWith('Offre'))).toHaveLength(1);
    s = ticks(s, 11);
    expect(s.exclusiveOffers.jeu?.id).toBe(o.id);
    s = ticks(s, 1);
    expect(s.exclusiveOffers.jeu).toBeNull();
    expect(s.journal.some((j) => j.text.includes(o.title) && j.text.includes('concurrent'))).toBe(true);
    s = ticks(s, 12);
    expect(s.exclusiveOffers.jeu).not.toBeNull();
    expect(s.exclusiveOffers.jeu!.id).not.toBe(o.id);
  });

  it('n’en propose pas sans ventes, plateforme fermée, ou exclusivité déjà signée', () => {
    expect(ticks(gaming(100_000), 1).exclusiveOffers.jeu).toBeNull();
    const closed = gaming();
    expect(ticks({ ...closed, platforms: createGame().platforms }, 1).exclusiveOffers.jeu).toBeNull();
    const busy = gaming();
    expect(ticks({ ...busy, exclusives: [deal(busy.week - 2, { score: null })] }, 1).exclusiveOffers.jeu).toBeNull();
  });

  it('signe une seule fois et paie le prix', () => {
    const s = offered(rich(gaming(), 200_000_000));
    const n = ok(signExclusive(s, 'jeu', 'x900'));
    expect(n.cash).toBe(120_000_000 * EUR);
    expect(n.cash).toBe(sum(n));
    expect(n.ledger.filter((e) => e.id === 'exclu:x900')).toEqual([expect.objectContaining({ amount: -80_000_000 * EUR, kind: 'investissement' })]);
    expect(n.exclusiveOffers.jeu).toBeNull();
    expect(n.exclusives).toEqual([expect.objectContaining({ id: 'x900', platform: 'jeu', signedWeek: s.week, releaseWeek: s.week + 24, endWeek: s.week + 120, score: null, gain: 0 })]);
    expect(signExclusive(n, 'jeu', 'x900').ok).toBe(false);
    // Une exclusivité en cours bloque toute nouvelle signature.
    const again = signExclusive(offered(n, { id: 'x901' }), 'jeu', 'x901');
    expect(again.ok).toBe(false);
    expect(s.exclusives).toHaveLength(0);
  });

  it('refuse sans assez d’argent, ou une offre périmée', () => {
    const poor = offered(rich(gaming(), 79_000_000));
    expect(signLock(poor, 'jeu')?.replace(/\s/g, ' ')).toContain('Il manque 1 000 000 €');
    expect(signExclusive(poor, 'jeu', 'x900').ok).toBe(false);
    const s = offered(rich(gaming(), 200_000_000));
    expect(signLock(s, 'jeu')).toBeNull();
    const stale = signExclusive(s, 'jeu', 'x899');
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error).toMatch(/plus disponible/);
    expect(signExclusive(s, 'mobile', 'x900').ok).toBe(false);
  });

  it('laisse passer une offre sans rien payer', () => {
    const s = offered(rich(gaming(), 200_000_000));
    const n = ok(passExclusive(s, 'jeu', 'x900'));
    expect(n.exclusiveOffers.jeu).toBeNull();
    expect(n.cash).toBe(s.cash);
    expect(n.exclusives).toHaveLength(0);
    const told = { ...s, inbox: [{ id: 'i1', kind: 'event' as const, ref: 'exclu:jeu', title: 'Offre', lines: [] }] };
    expect(ok(passExclusive(told, 'jeu', 'x900')).inbox).toHaveLength(0);
    expect(ok(signExclusive(told, 'jeu', 'x900')).inbox).toHaveLength(0);
    expect(passExclusive(n, 'jeu', 'x900').ok).toBe(false);
  });

  it('révèle la note à la sortie, avec des fans pour un titre noté 8 ou plus', () => {
    const find = (good: boolean) => Array.from({ length: 500 }, (_, i) => `x${i + 2000}`).find((id) => exclusiveScore(id, 5, seeded) >= EXCLUSIVE.hit === good)!;
    for (const good of [true, false]) {
      const id = find(good);
      const base = gaming();
      let s: GameState = { ...base, fans: 1_000_000, exclusives: [deal(base.week, { id, studio: 'couronne', score: null })] };
      s = ticks(s, 23);
      expect(s.exclusives[0].score).toBeNull();
      const before = s.fans;
      s = ticks(s, 1);
      expect(s.exclusives[0].score).toBe(exclusiveScore(id, 5, seeded));
      expect(s.fans - before).toBe(good ? Math.round(before * EXCLUSIVE.fans) : 0);
    }
  });

  it('augmente les ventes sans toucher aux fans, compte la marge, puis s’arrête avec un bilan', () => {
    const w = weekOf(1990);
    const live: Product = { ...sold('console', {}), status: 'market', releaseWeek: w, unitPrice: 200_000, unitCost: 100_000 };
    const start: GameState = { ...world(1990, [live]), fans: 1_000_000 };
    const x = deal(w - 30, { score: 10, releaseWeek: w - 6, endWeek: w + 90 });
    const plain = ticks(start, 20), boosted = ticks({ ...start, exclusives: [x] }, 20);
    const margin = (s: GameState) => s.products[0].history.reduce((a, h) => a + h.revenue - h.cost, 0);
    const extra = margin(boosted) - margin(plain);
    expect(extra).toBeGreaterThan(0);
    // Première semaine : mêmes achats des fans. Ensuite, plus de ventes attirent plus de fans.
    expect(ticks({ ...start, exclusives: [x] }, 1).products[0].fanUnits).toBe(ticks(start, 1).products[0].fanUnits);
    expect(Math.abs(boosted.exclusives[0].gain - extra) / extra).toBeLessThan(0.02);
    const end = ticks({ ...start, exclusives: [deal(w - 119, { score: 6.5, gain: 5_000_000 * EUR })] }, 1);
    expect(end.exclusives[0].endWeek).toBe(end.week);
    const news = end.inbox.find((i) => i.title.startsWith('Fin de l’exclusivité'))!;
    expect(news.kind).toBe('event');
    expect(news.lines.join(' ').replace(/\s/g, ' ')).toMatch(/5 M€|5 0\d\d \d{3} €|5,\d+ M€/);
  });

  it('reste à zéro sans produit en vente', () => {
    const s0 = world(1990, []);
    const s = ticks({ ...s0, exclusives: [deal(s0.week - 24, { score: 9 })] }, 97);
    expect(s.exclusives[0].gain).toBe(0);
    expect(s.week).toBeGreaterThan(s.exclusives[0].endWeek);
    expect(JSON.stringify(s)).not.toContain('null,"gain":null');
  });

  it('ne garde qu’une actualité d’exclusivité par plateforme', () => {
    const s = ticks(gaming(3_000_000_000), 140);
    expect(s.inbox.filter((i) => i.ref === 'exclu:jeu').length).toBeLessThanOrEqual(1);
  });

  it('récompense le bon moment : signer avant un nouvel appareil rapporte plus', () => {
    const w = weekOf(1990);
    const launch = (release: number): Product => ({ ...sold('console', {}), status: 'market', releaseWeek: release, unitPrice: 200_000, unitCost: 100_000 });
    const s0 = world(1990, []);
    // Même titre, signé en w : appareil sorti en même temps que lui, ou déjà en fin de courbe à sa sortie.
    const gain = (release: number) => ticks({ ...s0, products: [launch(release)], exclusives: [deal(w, { studio: 'etoile-filante', score: null })] }, 60).exclusives[0].gain;
    expect(gain(w + EXCLUSIVE.delay)).toBeGreaterThan(1.25 * gain(w + 10));
  });
});

describe('sauvegarde des exclusivités (v21)', () => {
  const load = (w: unknown, version = GAME_VERSION) => validateSave(JSON.parse(JSON.stringify({ ...makeSave(w as GameState, 1), version })));
  const W = 1000;
  const x = (id: string, signedWeek: number, changes: Partial<Exclusive> = {}) => deal(signedWeek, { id, ...changes });
  /** Partie avec les paiements correspondants au grand livre. */
  const game = (exclusives: Exclusive[], changes: Partial<GameState> = {}): GameState => {
    const g = createGame();
    const paid = exclusives.map((e) => ({ id: `exclu:${e.id}`, week: e.signedWeek, amount: -e.price, kind: 'investissement' as const, label: e.title }));
    const ledger = [{ id: 'test:apport', week: 1, amount: 1_000_000_000 * EUR, kind: 'vente' as const, label: 'test' }, ...paid];
    return { ...g, week: W, nextId: 50, ledger, cash: START_CASH + ledger.reduce((a, e) => a + e.amount, 0), exclusives, ...changes };
  };
  const good = () => game([x('x1', 100, { gain: 90_000_000 * EUR }), x('x2', W - 50, { score: 8.5 }), x('x3', W - 3, { platform: 'mobile', score: null })], {
    exclusiveOffers: { jeu: null, ordinateurs: { id: 'x4', studio: 'couronne', title: 'Plume & Page', price: 2_000_000 * EUR, week: W - 2 }, mobile: null },
  });

  it('migre une partie v20 sans exclusivité ni offre', () => {
    const { exclusives: _a, exclusiveOffers: _b, ...old } = createGame();
    const v = load({ ...old, version: 20 }, 20);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.save.world).toMatchObject({ version: GAME_VERSION, exclusives: [], exclusiveOffers: { jeu: null, ordinateurs: null, mobile: null } });
  });

  it('garde offres et exclusivités à l’identique', () => {
    const s = good();
    const v = load(s);
    expect(v.ok ? '' : v.error).toBe('');
    if (v.ok) {
      expect(v.save.world.exclusives).toEqual(s.exclusives);
      expect(v.save.world.exclusiveOffers).toEqual(s.exclusiveOffers);
    }
  });

  it('refuse des exclusivités incohérentes', () => {
    const bad = (exclusives: Exclusive[], changes: Partial<GameState> = {}) => load(game(exclusives, changes)).ok;
    expect(bad([x('x1', 100)])).toBe(true);
    expect(bad([x('x1', 100, { studio: 'inconnu' })])).toBe(false);
    expect(bad([x('x1', 100, { platform: 'tele' as PlatformId })])).toBe(false);
    expect(bad([x('x1', 100, { releaseWeek: 100 })])).toBe(false);
    expect(bad([x('x1', 100, { endWeek: 124 })])).toBe(false);
    expect(bad([x('x1', W + 1, { score: null })])).toBe(false);
    expect(bad([x('x1', W - 3, { score: 9 })])).toBe(false);
    expect(bad([x('x1', 100, { score: null })])).toBe(false);
    expect(bad([x('x1', 100, { score: 7.3 })])).toBe(false);
    // Un produit bradé sous son coût donne un bilan négatif : accepté.
    expect(bad([x('x1', 100, { gain: -500 })])).toBe(true);
    expect(bad([x('x1', 100, { gain: 1.5 })])).toBe(false);
    expect(bad([x('x1', W - 60), x('x2', W - 50)])).toBe(false);
    expect(bad([x('x1', 100), x('x1', 300)])).toBe(false);
    const s = good();
    expect(load({ ...s, exclusives: s.exclusives.map((e) => (e.id === 'x2' ? { ...e, price: e.price + 100 } : e)) }).ok).toBe(false);
    expect(load({ ...s, exclusives: s.exclusives.slice(1) }).ok).toBe(false);
    expect(load({ ...s, exclusiveOffers: { jeu: null, mobile: null } }).ok).toBe(false);
    expect(load({ ...s, exclusiveOffers: { ...s.exclusiveOffers, ordinateurs: { ...s.exclusiveOffers.ordinateurs!, price: 0 } } }).ok).toBe(false);
    expect(load({ ...s, exclusiveOffers: { ...s.exclusiveOffers, ordinateurs: { ...s.exclusiveOffers.ordinateurs!, week: W + 5 } } }).ok).toBe(false);
  });
});
