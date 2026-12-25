import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import {
  acceptContract, buyCampaign, chooseHardware, chooseStyle, contractOffers, createGame,
  discountProduct, eur, hire, hypeBoost, HYPE_WEEKS, incomeSources, linesFor, lineReputation, milestoneProgress, partsShown, phaseForecast,
  prefillHardware, prefillStyle, priceDemand, productExpenses, productNameError, productReport,
  readAllNews, releaseProduct, releaseUnitCost, researchPerWeek, retireProduct, startProduct, tick,
  unitCostOf, weekLedger, type GameState, type Product, type Result,
} from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { sceneOf } from '../src/ui/game/scene/sceneModel';
import { ProductCards } from '../src/ui/game/office/ProductCards';

function ok(r: Result) {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

function advance(s: GameState, weeks: number) {
  for (let i = 0; i < weeks; i++) s = ok(tick(s));
  return s;
}

function review(campaign = false) {
  let s = ok(startProduct(createGame(), 'calc', 'bureau', 'Atlas'));
  if (campaign) s = ok(buyCampaign(s, s.products[0].id, 'presse'));
  s = advance(s, 2);
  const p = s.products[0];
  const { parts, tune } = prefillHardware(s, p);
  s = advance(ok(chooseHardware(s, p.id, parts, tune)), 3);
  s = advance(ok(chooseStyle(s, p.id, prefillStyle(s, s.products[0]))), 2);
  return s;
}

function released(campaign = false) {
  const s = review(campaign);
  return ok(releaseProduct(s, s.products[0].id, 'juste'));
}

it('affiche la partie rechargée après un retrait avant la première vente', () => {
  let s = released();
  s = ok(retireProduct(s, s.products[0].id));
  const result = validateSave(makeSave(s, 1));
  if (!result.ok) throw new Error(result.error);
  const world = result.save.world;
  expect(world.products[0].history).toHaveLength(0);
  const cards = renderToStaticMarkup(createElement(ProductCards, { world, onOpen: () => {} }));
  expect(cards).toContain('Atlas');
  expect(cards).toContain('0 vendus');
});

it('garde une configuration gratuite accessible pour un OS sans trésorerie', () => {
  const initial: GameState = {
    ...createGame(), startYear: 1982, archs: ['calc', 'os'], fans: 326580,
    researched: ['arch:os', 'part:k3', 'part:k4'], cash: 46000000,
  };
  const s = advance(ok(startProduct(initial, 'os', 'bureau', 'Nord')), 2);
  expect(s.cash).toBe(0);
  const free = [0, 1, 2].map(i => partsShown(s, 'os', i).find(c => c.cost === 0)?.id);
  expect(free).toEqual(['k1', 'd1', 'u1']);
  const next = ok(chooseHardware(s, s.products[0].id, free.map(String), ['normal', 'normal', 'normal']));
  expect(next.products[0].status).toBe('prototype');
  expect(next.cash).toBe(0);
});

it.each(['units', 'revenue', 'cost', 'rivals'] as const)('contrôle le champ %s des ventes après migration', field => {
  const s = advance(released(), 1);
  expect(validateSave(makeSave(s, 1)).ok).toBe(true);
  for (const bad of [undefined, -1, 0.5, '4', Infinity]) {
    const save = structuredClone(makeSave(s, 1));
    Object.assign(save.world.products[0].history[0], { [field]: bad });
    expect(validateSave(save).ok).toBe(false);
  }
});

it('rapproche les recettes et les coûts du grand livre même après une remise', () => {
  let s = advance(released(), 2);
  s = advance(ok(discountProduct(s, s.products[0].id)), 1);
  expect(validateSave(makeSave(s, 1)).ok).toBe(true);
  for (const field of ['units', 'cost', 'revenue'] as const) {
    const save = structuredClone(makeSave(s, 1));
    save.world.products[0].history[0][field]++;
    expect(validateSave(save).ok).toBe(false);
  }
  const missing = structuredClone(s);
  missing.products[0].history.shift();
  expect(validateSave(makeSave(missing, 1)).ok).toBe(false);
  const mismatch = structuredClone(s);
  mismatch.ledger = mismatch.ledger.map(e => e.id.endsWith(':vente') ? { ...e, amount: e.amount + 1 } : e);
  mismatch.cash += 3;
  expect(validateSave(makeSave(mismatch, 1)).ok).toBe(false);
});

it('déduit la campagne et le développement du bénéfice dans les deux vues', () => {
  const s = advance(released(true), 1);
  const p = s.products[0];
  const net = s.ledger.filter(e => e.id.startsWith(p.id + ':')).reduce((a, e) => a + e.amount, 0);
  expect(productReport(p, productExpenses(s))).toMatchObject({ dev: 350_000 * 100, net });
  const cards = renderToStaticMarkup(createElement(ProductCards, { world: s, onOpen: () => {} }));
  expect(cards).toContain('bénéfice ' + eur(net));
  expect(weekLedger(s, 2)).toEqual(weekLedger(s).slice(-2));
  expect(incomeSources(s).products).toBe(p.history[0].revenue);
  expect(sceneOf(s).shipment).toBe(true);
  expect(sceneOf(advance(s, 1)).shipment).toBe(false);
});

function hardware(s: GameState, p: Product) {
  const { parts, tune } = prefillHardware(s, p);
  return ok(chooseHardware(s, p.id, parts, tune));
}

it('partage les points des ingénieurs entre les deux décisions simultanées', () => {
  let s = ok(hire({ ...createGame(), location: 'usine', cash: 1e10 }, 0));
  for (const name of ['Atlas', 'Nova']) s = ok(startProduct(s, 'calc', 'bureau', name));
  s = advance(s, 2);
  const [a, b] = s.products;
  const forecast = phaseForecast(s, hardware(s, a).products[0], 1);
  s = hardware(s, b);
  expect(phaseForecast(s, s.products[1], 1)).toEqual(forecast);
  s = advance(hardware(s, a), 3);
  for (const p of s.products) {
    expect({ tech: p.tech - a.tech, design: p.design - a.design }).toEqual(forecast);
  }
});

it('annonce le coût de fabrication remisé et la demande au seuil de 8', () => {
  const s: GameState = { ...review(), location: 'usine', researched: ['up:chaine'] };
  const p = s.products[0];
  const cost = releaseUnitCost(s, p);
  expect(cost).toBe(unitCostOf(p, .8 * .9));
  expect(cost).toBeLessThan(unitCostOf(p));
  expect(ok(releaseProduct(s, p.id, 'juste')).products[0].unitCost).toBe(cost);
  expect(priceDemand({ ...p, score: 7.9 }, 'premium')).toBe(.6);
  expect(priceDemand({ ...p, score: 8 }, 'premium')).toBe(.8);
});

it('annonce dès la signature les points de recherche du contrat', () => {
  const s = createGame();
  const active = ok(acceptContract(s, contractOffers(s)[0].id));
  const forecast = researchPerWeek(active);
  expect(forecast).toEqual({ dev: 0, contracts: 2, staff: 0 });
  expect(ok(tick(active)).rp - active.rp).toBe(forecast.contracts);
});

it('applique la décroissance de la hype pendant neuf semaines', () => {
  expect(HYPE_WEEKS).toBe(9);
  expect(hypeBoost({ hype: 50 }, 6)).toBeCloseTo(1 + 1 / 3);
  expect(hypeBoost({ hype: 50 }, 8)).toBeCloseTo(1 + 1 / 9);
  expect(hypeBoost({ hype: 50 }, 9)).toBe(1);
});

it('ignore la casse des noms de produit et de gamme', () => {
  const s = released();
  s.products[0].line = 'Collection';
  expect(productNameError(s, ' ATLAS ')).toContain('produit');
  expect(productNameError(s, 'collection')).toContain('gamme');
  expect(productNameError(s, 'Atlas II', 'Collection')).toBeNull();
});

it('corrige le capital du journal sans modifier l’original à la lecture', () => {
  const s = createGame();
  expect(s.journal[0].text).toContain(eur(s.cash));
  const original = '1970 : tu ouvres ton atelier dans un garage avec 15 000 €. Premier objectif : concevoir une calculatrice.';
  s.journal[0].text = original;
  const v = validateSave(makeSave(s, 1));
  if (!v.ok) throw new Error(v.error);
  expect(v.save.world.journal[0].text).toContain(eur(s.cash));
  expect(s.journal[0].text).toBe(original);
});

it('regroupe les actualités sans supprimer les décisions à prendre', () => {
  const s = review();
  s.inbox.push({ id: 'news', kind: 'rival', title: 'Rival', lines: [], ref: null });
  const result = ok(readAllNews(s));
  expect(result.inbox.some(i => i.kind === 'review')).toBe(true);
  expect(result.inbox.some(i => i.kind === 'rival')).toBe(false);
});

it('montre le troisième prototype même si le premier attend ses composants', () => {
  let s: GameState = { ...createGame(), location: 'campus', cash: 1e11 };
  for (const name of ['Lumière', 'Vortex', 'Horizon']) s = ok(startProduct(s, 'calc', 'bureau', name));
  s = advance(s, 2);
  const [a, b, c] = s.products;
  s = hardware(hardware(s, b), c);
  expect(sceneOf(s).protos.map(p => p.id)).toEqual([b.id, c.id]);
  const m = sceneOf(hardware(s, a));
  expect(m.protos.map(p => p.id)).toEqual([a.id, b.id, c.id]);
  for (const p of s.products) expect(m.labels.bench).toContain(p.name);
});

it('garde la partie précédente intacte lors d’un scandale après retrait', () => {
  const sold = advance(released(true), 2);
  const s = ok(retireProduct(sold, sold.products[0].id));
  const product = s.products[0];
  product.flaw = 'ignored';
  product.flawWeek = s.week;
  const before = structuredClone(s);
  const next = ok(tick(s));
  expect(next.products[0].flaw).toBe('scandal');
  expect(s).toEqual(before);
  for (const key of ['parts', 'style', 'campaigns', 'tune', 'history', 'reviews', 'dev'] as const) {
    expect(next.products[0][key]).not.toBe(product[key]);
  }
  for (const key of ['dev', 'history', 'reviews'] as const) {
    expect(next.products[0][key][0]).not.toBe(product[key][0]);
  }
});

it('calcule les réputations par gamme et compte uniquement les sorties pour les jalons', () => {
  const s = released();
  const first = s.products[0];
  first.score = 6;
  s.products.push(
    { ...first, id: 'B', name: 'Atlas II', line: 'ATLAS', score: 9, releaseWeek: 10 },
    { ...first, id: 'C', name: 'Atlas III', line: 'atlas', score: null, status: 'conception', releaseWeek: null },
    { ...first, id: 'D', name: 'Nova', line: 'Nova', score: 8 },
  );
  expect(linesFor(s, 'calc')).toEqual([
    { line: 'Atlas', arch: 'calc', reputation: 7.8, count: 3 },
    { line: 'Nova', arch: 'calc', reputation: 8, count: 1 },
  ]);
  expect(linesFor(s, 'pc')).toEqual([]);
  expect(lineReputation(s, 'atlas', 'B')).toBe(6);
  expect(milestoneProgress(s, 'gamme-3').value).toBe(2);
  expect(milestoneProgress(s, 'gamme-rep-8').value).toBe(80);
});
