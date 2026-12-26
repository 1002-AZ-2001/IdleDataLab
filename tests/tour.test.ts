import { describe, expect, it } from 'vitest';
import { TOUR } from '../src/content/business';
import { MILESTONES } from '../src/content/career';
import { START_CASH, WEEKS_PER_YEAR, type LocationId } from '../src/content/hardware';
import { archiveLedger, createGame, devCostOf, fanMilestones, milestoneReached, money, restructure, startProduct, startTour, tick, tourLock, tourOffer, type GameState, type Product, type Result } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
const valid = (s: GameState) => validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
/** Produits en vente notés, à l'atelier de 1974 ; la caisse reste égale au grand livre. */
function world(scores: number[], changes: Partial<GameState> = {}, location: LocationId = 'atelier'): GameState {
  let g: GameState = { ...createGame(), week: 4 * WEEKS_PER_YEAR + 1, location, fans: 1_000_000 };
  const products: Product[] = [];
  scores.forEach((score, i) => {
    g = ok(startProduct({ ...g, products: [] }, 'calc', 'bureau', `Produit ${i}`));
    products.push({ ...g.products[0], status: 'market', score, releaseWeek: g.week });
  });
  const gift = 10_000_000_000 - g.cash;
  const w: GameState = { ...g, products, cash: g.cash + gift, ledger: [...g.ledger, { id: 'cadeau', week: 1, amount: gift, kind: 'vente', label: 'test' }], ...changes };
  // Jalons déjà atteints : sinon la première action du test les gagne tous.
  return { ...w, milestones: MILESTONES.filter((m) => milestoneReached(w, m.id)).map((m) => ({ id: m.id, week: w.week })) };
}
const withCash = (s: GameState, cash: number): GameState => ({ ...s, cash, ledger: [...s.ledger, { id: `ajuste:${s.ledger.length}`, week: s.week, amount: cash - s.cash, kind: 'charges', label: 'test' }] });

describe('tournée de présentation', () => {
  it('envoie le produit en vente le mieux noté, au prix de l’époque', () => {
    const s = world([6.5, 8, 7]);
    expect(tourOffer(s)).toMatchObject({ product: { name: 'Produit 1' }, cost: money(s, TOUR.cost), fans: 128_000 });
    expect(tourLock(s)).toBeNull();
    const r = ok(startTour(s));
    expect(r.fans).toBe(s.fans + 128_000);
    expect(r.cash).toBe(s.cash - money(s, TOUR.cost));
    expect(r.cash).toBe(sum(r));
    expect(r.ledger.at(-1)).toMatchObject({ id: `tournee:${s.products[1].id}`, week: s.week, label: 'Tournée · Produit 1' });
    expect(r.journal.at(-1)!.text).toContain('Produit 1');
    // Dépense de l'entreprise, pas du développement du produit.
    expect(devCostOf(r, r.products[1])).toBe(devCostOf(s, s.products[1]));
  });

  it('une seule fois par produit, 8 semaines entre deux départs', () => {
    const s = ok(startTour(world([6.5, 8])));
    expect(tourOffer(s)!.product.name).toBe('Produit 0');
    expect(tourLock({ ...s, week: s.week + TOUR.every - 1 })).toBe('Prochain départ dans 1 semaine.');
    expect(tourLock(s)).toBe('Prochain départ dans 8 semaines.');
    expect(startTour(s).ok).toBe(false);
    const next = ok(startTour({ ...s, week: s.week + TOUR.every }));
    expect(tourOffer(next)).toBeNull();
    expect(tourLock({ ...next, week: next.week + 50 })).toMatch(/déjà tourné/);
  });

  it('refuse sans produit noté 6, sans argent, sans besoin de fans ou ailleurs qu’à l’atelier', () => {
    expect(tourLock(world([5.9]))).toMatch(/noté au moins 6/);
    expect(tourLock(world([6]))).toBeNull();
    const dev = world([8]);
    expect(tourOffer({ ...dev, products: dev.products.map((p) => ({ ...p, status: 'retired' as const })) })).toBeNull();
    const s = world([8]);
    const cost = money(s, TOUR.cost);
    expect(tourLock(withCash(s, cost))).toBeNull();
    expect(tourLock(withCash(s, cost - 100))).toBe('Il manque 1 €.');
    expect(startTour(withCash(s, cost - 100)).ok).toBe(false);
    expect(startTour({ ...s, fans: 2_500_000 }).ok).toBe(false);
    for (const loc of ['garage', 'usine', 'campus'] as const) expect(startTour({ ...s, location: loc }).ok).toBe(false);
  });

  it('la partie reste valide, après l’archivage et un redressement aussi', () => {
    // Une vraie partie : une sauvegarde contrôle aussi le contenu des produits.
    let s = ok(startTour(world([8])));
    const entry = s.ledger.at(-1)!;
    s = { ...s, products: [] };
    expect(valid(s)).toMatchObject({ ok: true });
    const old: GameState = { ...s, week: s.week + 10 * WEEKS_PER_YEAR };
    archiveLedger(old);
    expect(old.ledger).toContainEqual(entry);
    expect(valid(old)).toMatchObject({ ok: true });
    const r = ok(restructure(withCash(s, -1e12)));
    expect(r.ledger).toContainEqual(entry);
    expect(valid(ok(tick(r)))).toMatchObject({ ok: true });
  });
});

describe('jalons proches qui rapportent des fans', () => {
  it('met le premier investissement en tête quand la caisse peut presque le payer', () => {
    const s = world([7]);
    expect(fanMilestones(withCash(s, 4_900_000_000))[0].def.id).toBe('invest-1');
    expect(fanMilestones(withCash(s, 100_000)).map((x) => x.def.id)).not.toContain('invest-1');
  });

  it('donne trois jalons au plus, les premiers du plus avancé au moins avancé', () => {
    const list = fanMilestones(world([6.5, 7, 7]));
    expect(list).toHaveLength(3);
    const share = list.filter((x) => x.def.id !== 'invest-1' && x.def.id !== 'gamme-5').map((x) => x.value / x.target);
    expect(share.every((x, i) => i === 0 || share[i - 1] >= x)).toBe(true);
    for (const x of list) {
      expect(x.def.reward.fans).toBeGreaterThan(0);
      expect(x.value).toBeLessThan(x.target);
    }
  });

  it('garde une ligne pour la gamme de 5 produits, même quand aucune gamme n’a deux produits', () => {
    const s = world([6.5, 7, 7]);
    const list = fanMilestones(s);
    expect(list.at(-1)).toMatchObject({ def: { id: 'gamme-5' }, value: 1, target: 5 });
    const done = fanMilestones({ ...s, milestones: [...s.milestones, { id: 'gamme-5', week: 1 }] });
    expect(done).toHaveLength(3);
    expect(done.map((x) => x.def.id)).not.toContain('gamme-5');
  });

  it('écarte les jalons atteints ou impossibles dans ce lieu', () => {
    const all = (s: GameState) => {
      const out: string[] = [];
      let g = s;
      for (let x = fanMilestones(g); x.length; x = fanMilestones(g)) {
        out.push(...x.map((m) => m.def.id));
        g = { ...g, milestones: [...g.milestones, ...x.map((m) => ({ id: m.def.id, week: g.week }))] };
      }
      return out;
    };
    const atelier = all(world([7]));
    expect(atelier).toContain('gamme-5');
    for (const id of ['atelier', 'usine', 'equipe-8', 'invest-tous', 'chantier-1', 'cash-100k']) expect(atelier).not.toContain(id);
    // Le bureau d'études s'achète dès l'atelier, pas au garage.
    expect(atelier).toContain('invest-1');
    expect(all(world([7], {}, 'garage'))).not.toContain('invest-1');
    expect(all(world([7], {}, 'usine'))).toContain('equipe-8');
    expect(atelier.length).toBeLessThan(MILESTONES.length);
  });
});
