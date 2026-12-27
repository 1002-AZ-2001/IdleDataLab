import { describe, expect, it } from 'vitest';
import { createGame, type Contract, type GameState, type Product } from '../src/game/engine';
import { LIFT, PROJECT_ROOMS, REAL } from '../src/ui/game/scene/map';
import { walkAt, type Person } from '../src/ui/game/scene/people';
import { castsShadow, crowd } from '../src/ui/game/scene/parts/crowd';
import { sceneOf } from '../src/ui/game/scene/sceneModel';
import { passing, streetOf, streetText, type Street } from '../src/ui/game/scene/street';
import { clashes, triangles, type Tri } from './clash';

const PLACES = ['garage', 'atelier'] as const;
const product = (patch: Partial<Product> = {}) => ({ id: 'p', name: 'P', arch: 'watch', style: null, status: 'market', score: 7, releaseWeek: 0, fansGained: 0, history: [], ...patch }) as unknown as Product;
const at = (location: GameState['location'], patch: Partial<GameState> = {}): GameState => ({ ...createGame(), location, ...patch });
const street = (s: GameState) => streetOf(s, sceneOf(s).outside)!;
const selling = { products: [product()] };
const contract = { contracts: [{ status: 'active' } as Contract] };
const staff = ['Ada', 'Bob', 'Cléo', 'Dan'].map((name, i) => ({ id: `e${i}`, name, role: 'ingenieur', tech: 1, design: 1, salary: 1 })) as unknown as GameState['staff'];
/** Tout le monde est là. */
const busy = (id: (typeof PLACES)[number]) => at(id, { ...selling, ...contract, fans: 1e9, staff: id === 'atelier' ? staff : [] });
const who = ({ outdoors, indoors }: Street) => [...outdoors, ...indoors];

describe.each(PLACES)('%s : qui est là', (id) => {
  it('au calme : trois passants, sans client, curieux ni livraison', () => {
    const o = street(at(id));
    expect(o.outdoors.map((p) => p.pose)).toEqual(['marche', 'marche', 'marche']);
    expect(o.indoors).toEqual([]);
    expect(o.van).toBeNull();
  });

  it('un client pendant un contrat, dans la pièce', () => {
    const o = street(at(id, contract));
    expect(o.indoors).toHaveLength(1);
    expect(o.outdoors).toHaveLength(3);
  });

  it('un produit en vente : la fourgonnette, le livreur, et un curieux de plus à chaque palier de fans', () => {
    const curious = (fans: number) => street(at(id, { ...selling, fans })).outdoors.length - 3;
    expect([0, 49_999, 50_000, 199_999, 200_000, 999_999, 1_000_000, 1e9].map(curious)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    const o = street(at(id, selling));
    expect(o.van).not.toBeNull();
    expect(o.indoors).toHaveLength(1);
    // Un produit en développement ou retiré ne se livre pas.
    for (const status of ['prototype', 'retired'] as const) expect(street(at(id, { products: [product({ status: status as Product['status'] })] })).van).toBeNull();
  });

  it('chacun garde sa place et sa tenue quand d’autres arrivent', () => {
    const all = new Map(who(street(busy(id))).map((p) => [p.id, p]));
    expect(all.size).toBe(9);
    for (const s of [at(id), at(id, contract), at(id, selling), at(id, { ...selling, week: 9 })]) for (const p of who(street(s))) expect(p).toEqual(all.get(p.id));
  });

  it('deux personnes n’ont pas la même tenue', () => {
    const tops = who(street(busy(id))).map((p) => p.look.hoodie);
    expect(new Set(tops).size).toBe(tops.length);
    // Les curieux sont côte à côte : pas les mêmes cheveux non plus.
    const hair = street(busy(id)).outdoors.filter((p) => !p.walk).map((p) => p.look.hair);
    expect(new Set(hair).size).toBe(4);
  });

  it('la description dit qui est là', () => {
    expect(streetText(street(at(id)))).toBe(' Dans la rue : 3 passants.');
    expect(streetText(street(at(id, contract)))).toBe(' Dans la rue : 3 passants. Un client est dans la pièce.');
    expect(streetText(street(at(id, selling)))).toBe(' Dans la rue : 3 passants, 1 curieux et la fourgonnette de livraison.');
    expect(streetText(street(busy(id)))).toBe(' Dans la rue : 3 passants, 4 curieux et la fourgonnette de livraison. Un client est dans la pièce.');
    // Un étage ouvert cache la pièce.
    expect(streetText(street(at(id, contract)), false)).toBe(' Dans la rue : 3 passants.');
  });

  it('ne change pas la partie', () => {
    const s = busy(id);
    const before = JSON.stringify(s);
    street(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

it('usine et campus : rien ne change', () => {
  for (const id of ['usine', 'campus'] as const) expect(streetOf(at(id, { ...selling, ...contract }), sceneOf(at(id)).outside)).toBeNull();
  expect(streetText(null)).toBe('');
});

describe.each(PLACES)('%s : rien ne se touche', (id) => {
  const s = busy(id);
  const m = sceneOf(s);
  const o = streetOf(s, m.outside)!;
  const move = (list: Tri[], x: number, y: number): Tri[] => list.map((t) => t.map(([a, h, b]) => [a + x, h, b + y]));
  const parts = (names: string[]) => names.flatMap((n) => triangles('postes.glb', n));
  const desk = parts(['plateau', 'pieds', 'caisson', 'dessin', 'labo', 'soudure', 'assise', 'buste', 'bras', 'mains', 'tete', 'coiffure-1']);
  const [bx, by] = m.layout.bench;
  const world: Tri[] = [
    ...triangles(`${id}.glb`, 'piece'),
    ...m.desks.flatMap((d) => move(desk, d.x, d.y)),
    ...move(parts(['etabli', 'outils']), bx, by),
    ...m.outside.cars.flatMap((c) => move(parts(['voiture-caisse', 'voiture-details']), c.x, c.y)),
    ...move(parts(['fourgonnette']), o.van!.x, o.van!.y),
    ...m.outside.decor.flatMap((d) => (d.part === 'arbre' || d.part === 'lampadaire' ? move(triangles('annexes.glb', d.part), d.x, d.y) : [])),
  ];
  const { floors } = m.outside;
  const on = (kind: string, x: number, y: number, margin = 0) => floors.some((f) => f.kind === kind && x >= f.x + margin && x <= f.x + f.w - margin && y >= f.y + margin && y <= f.y + f.d - margin);
  const spots = (p: Person): Person[] => (p.walk ? Array.from({ length: 41 }, (_, i) => ({ ...p, x: p.walk![0] + ((p.walk![1] - p.walk![0]) * i) / 40 })) : [p]);

  it('ni meuble, ni mur, ni véhicule, ni arbre, ni lampadaire', () => {
    expect(m.desks).toHaveLength(id === 'atelier' ? 5 : 1);
    for (const p of who(o)) for (const q of spots(p)) expect(clashes(q, world, q.x, q.y), `${p.id} en ${q.x.toFixed(1)}`).toEqual([]);
  });

  it('ni une autre personne, à tout moment', () => {
    const close: string[] = [];
    for (let t = 0; t < 80; t += 0.25) {
      const now = who(o).map((p) => ({ id: p.id, x: walkAt(p, t).x, y: p.y }));
      now.forEach((p, i) => close.push(...now.slice(i + 1).filter((q) => Math.hypot(p.x - q.x, p.y - q.y) <= 0.6).map((q) => `${p.id} et ${q.id} à ${t} s`)));
    }
    expect(close).toEqual([]);
  });

  it('personne ne cache le visage d’un membre de l’équipe', () => {
    const hidden = who(o).filter((p) => !p.walk).flatMap((p) => m.desks.filter((d) => {
      // Milieu de la personne assise ; la vue est en diagonale, et une personne debout dépasse d'environ 0,7 case.
      const [dx, dy] = [p.x - d.x - 1.28, p.y - d.y - 0.8];
      return dx + dy > 0 && dx + dy < 0.7 * LIFT && Math.abs(dx - dy) <= 0.6;
    }).map((d) => `${p.id} devant ${d.name}`));
    expect(hidden).toEqual([]);
  });

  it('la première voiture qui passe n’a pas la couleur de celle du fondateur', () => {
    expect(passing(o.road, 5)!.color).not.toBe(m.outside.cars[0].color);
  });

  it('dehors, chacun reste sur un trottoir ; dedans, dans la pièce', () => {
    for (const p of o.outdoors) for (const q of spots(p)) expect(on('trottoir', q.x, q.y, 0.29), p.id).toBe(true);
    for (const p of o.indoors) expect(p.x > 0.3 && p.x < m.layout.w - 0.3 && p.y > 0.3 && p.y < m.layout.d - 0.2, p.id).toBe(true);
  });

  it('le colis d’une première vente garde son chemin libre', () => {
    // `Shipment` : de x 1,15 à 1,75, jusqu’à 0,9 case devant le seuil.
    const blocking = who(o).filter((p) => !p.walk && p.y > m.layout.d - 1.6 && p.y < m.layout.d + 1.2 && p.x > 0.85 && p.x < 2.05);
    expect(blocking).toEqual([]);
  });

  it('la fourgonnette tient dans une place de parking libre', () => {
    const [vx, vy, { wide, long }] = [o.van!.x, o.van!.y, REAL.fourgonnette];
    const park = floors.find((f) => f.kind === 'parking')!;
    const bay = Math.floor((vx - park.x) / REAL.place.wide);
    expect(vx - park.x - bay * REAL.place.wide).toBeGreaterThan(0.1);
    expect(vx + wide).toBeLessThan(park.x + (bay + 1) * REAL.place.wide - 0.1);
    expect(vy >= park.y && vy + long <= park.y + park.d).toBe(true);
    expect(bay).toBeGreaterThanOrEqual(m.outside.cars.length);
  });

  it('une voiture toutes les 12 secondes, un sens puis l’autre, dans sa voie et sur le terrain', () => {
    const road = floors.find((f) => f.kind === 'route')!;
    const middle = road.y + road.d / 2;
    const starts: { t: number; turn: number; color: string }[] = [];
    let before = passing(o.road, 0);
    expect(before).toBeNull();
    for (let t = 0.05; t < 120; t += 0.05) {
      const c = passing(o.road, t);
      if (c) {
        const east = c.turn > 0;
        // La circulation est à droite : vers la droite de l'image, la voie la plus proche du joueur.
        expect(c.y > middle).toBe(east);
        expect(c.y - 0.75 > road.y && c.y + 0.75 < road.y + road.d && Math.abs(c.y - middle) > 0.8).toBe(true);
        expect(c.x - 1.7 * c.scale >= road.x - 1e-9 && c.x + 1.7 * c.scale <= road.x + road.w + 1e-9).toBe(true);
        expect(c.scale > 0 && c.scale <= 1).toBe(true);
        if (before) {
          expect(Math.sign(c.x - before.x)).toBe(east ? 1 : -1);
          expect(Math.abs(c.x - before.x)).toBeCloseTo(0.2, 5);
          expect(c.color).toBe(before.color);
        } else starts.push({ t, turn: c.turn, color: c.color });
      }
      before = c;
    }
    expect(starts).toHaveLength(10);
    starts.slice(1).forEach((s, i) => {
      expect(s.t - starts[i].t).toBeCloseTo(12, 0);
      expect(s.turn).toBe(-starts[i].turn);
      expect(s.color).not.toBe(starts[i].color);
    });
  });
});

it('scène la plus remplie, ombres comprises : 24 appels de dessin et 45 000 triangles au plus', () => {
  const count = (part: string) => triangles('postes.glb', part).length;
  for (const id of PLACES) {
    const batches = crowd(who(street(busy(id))));
    // La fourgonnette et la voiture ont une ombre ; le logo, non.
    const vehicles = ['fourgonnette', 'voiture-caisse', 'voiture-details'];
    const passes = (part: (typeof batches)[number]['part']) => (castsShadow(part) ? 2 : 1);
    expect(batches.reduce((n, b) => n + passes(b.part), vehicles.length * 2 + 1)).toBeLessThanOrEqual(24);
    expect(batches.reduce((n, b) => n + passes(b.part) * b.spots.length * count(b.part), vehicles.reduce((n, v) => n + 2 * count(v), 2))).toBeLessThanOrEqual(45_000);
  }
});

it('à l’atelier avec des étages, la rue ne change pas', () => {
  const s = at('atelier', { ...selling, investments: ['labo-rd'], megaprojects: PROJECT_ROOMS.map((id) => ({ id, paid: 1, status: 'done' })) as GameState['megaprojects'] });
  const [with_, without] = [street(s), street(at('atelier', selling))];
  expect(with_.outdoors.filter((p) => !p.walk)).toEqual(without.outdoors.filter((p) => !p.walk));
  expect(with_.van).toEqual(without.van);
});
