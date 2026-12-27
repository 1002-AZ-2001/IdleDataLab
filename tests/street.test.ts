import { describe, expect, it } from 'vitest';
import { createGame, type Contract, type GameState, type Product } from '../src/game/engine';
import { LIFT, PROJECT_ROOMS, REAL } from '../src/ui/game/scene/map';
import { walkAt, type Person } from '../src/ui/game/scene/people';
import { castsShadow, crowd } from '../src/ui/game/scene/parts/crowd';
import { sceneOf } from '../src/ui/game/scene/sceneModel';
import { fleetSize, streetOf, streetText, traffic, type Moving, type Street, type VehicleKind } from '../src/ui/game/scene/street';
import { clashes, triangles, type Tri } from './clash';

const PLACES = ['garage', 'atelier'] as const;
const product = (patch: Partial<Product> = {}) => ({ id: 'p', name: 'P', arch: 'watch', style: null, status: 'market', score: 7, releaseWeek: 0, fansGained: 0, history: [], ...patch }) as unknown as Product;
const at = (location: GameState['location'], patch: Partial<GameState> = {}): GameState => ({ ...createGame(), location, ...patch });
const street = (s: GameState) => streetOf(s, sceneOf(s).outside);
const selling = { products: [product()] };
const contract = { contracts: [{ status: 'active' } as Contract] };
const staff = ['Ada', 'Bob', 'Cléo', 'Dan'].map((name, i) => ({ id: `e${i}`, name, role: 'ingenieur', tech: 1, design: 1, salary: 1 })) as unknown as GameState['staff'];
/** Tout le monde est là. */
const busy = (id: (typeof PLACES)[number]) => at(id, { ...selling, ...contract, fans: 1e9, staff: id === 'atelier' ? staff : [] });
const who = ({ outdoors, indoors }: Street) => [...outdoors, ...indoors];

const move = (list: Tri[], x: number, y: number): Tri[] => list.map((t) => t.map(([a, h, b]) => [a + x, h, b + y]));
const parts = (names: string[]) => names.flatMap((n) => triangles('postes.glb', n));
/** Une personne tout au long de son trajet, au moins tous les 0,4 case : plus court qu'elle et un poteau réunis. */
const spots = (p: Person): Person[] => {
  if (!p.walk) return [p];
  const [from, to] = p.walk;
  const n = Math.max(40, Math.ceil((to - from) / 0.4));
  return Array.from({ length: n + 1 }, (_, i) => ({ ...p, x: from + ((to - from) * i) / n }));
};
/** Ce que touche une personne sur son trajet. Seuls les triangles à moins de 3 cases de sa ligne comptent : `clashes` écarte les autres un par un. */
const bumps = (p: Person, world: Tri[]): string[] => {
  const beside = world.filter((t) => t.some(([, , y]) => Math.abs(y - p.y) < 3));
  return spots(p).filter((q) => clashes(q, beside, q.x, q.y).length).map((q) => `${q.id} en ${q.x.toFixed(1)}`);
};
/** Rencontres à moins de 0,6 case, pendant 80 secondes. */
function meetings(list: Person[]): string[] {
  const close: string[] = [];
  for (let t = 0; t < 80; t += 0.25) {
    const now = list.map((p) => ({ id: p.id, x: walkAt(p, t).x, y: p.y }));
    now.forEach((p, i) => close.push(...now.slice(i + 1).filter((q) => Math.hypot(p.x - q.x, p.y - q.y) <= 0.6).map((q) => `${p.id} et ${q.id} à ${t} s`)));
  }
  return close;
}
/** Personnes immobiles devant un visage. */
const hiding = (list: Person[], desks: { x: number; y: number; name: string }[]) => list.filter((p) => !p.walk).flatMap((p) => desks.filter((d) => {
  // Milieu de la personne assise ; la vue est en diagonale, et une personne debout dépasse d'environ 0,7 case.
  const [dx, dy] = [p.x - d.x - 1.28, p.y - d.y - 0.8];
  return dx + dy > 0 && dx + dy < 0.7 * LIFT && Math.abs(dx - dy) <= 0.6;
}).map((d) => `${p.id} devant ${d.name}`));
/** `Shipment` : de x 1,15 à 1,75, jusqu’à 0,9 case devant le seuil. */
const blocking = (list: Person[], d: number) => list.filter((p) => !p.walk && p.y > d - 1.6 && p.y < d + 1.2 && p.x > 0.85 && p.x < 2.05);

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

const SITES = ['usine', 'campus'] as const;
const ROUTES = [[], ['camion'], ['camion', 'bateau', 'avion']];
/** Tout le monde est là : une vente, un contrat, beaucoup de fans, personne au travail sur un produit. */
const crowded = (id: (typeof SITES)[number], routes: string[] = []) => at(id, {
  ...selling, ...contract, fans: 1e9, routes: routes as GameState['routes'],
  staff: Array.from({ length: id === 'usine' ? 8 : 16 }, (_, i) => ({ ...staff[0], id: `e${i}`, name: `Employé ${i}` })),
});
const all = (o: Street) => [...o.outdoors, ...o.indoors, ...o.visitors, ...o.resting];

describe.each(SITES)('%s : qui est là', (id) => {
  it('au calme : six passants, deux près des bureaux et quatre en face, et trois employés en pause', () => {
    const o = street(at(id));
    expect(o.outdoors.map((p) => p.pose)).toEqual(Array(6).fill('marche'));
    const { d } = sceneOf(at(id)).layout;
    expect(o.outdoors.map((p) => p.y < d + 2)).toEqual([true, true, false, false, false, false]);
    expect(o.resting).toHaveLength(3);
    expect(o.visitors).toEqual([]);
    expect(o.indoors).toEqual([]);
    expect(o.van).toBeNull();
  });

  it('un seul employé en pause pendant un développement', () => {
    expect(street(at(id, { products: [product({ status: 'conception' })] })).resting).toHaveLength(1);
  });

  it('deux visiteurs pendant un contrat, face à face', () => {
    const [a, b, ...others] = street(at(id, contract)).visitors;
    expect(others).toEqual([]);
    expect(a.y).toBe(b.y);
    expect([a.x < b.x, a.turn, b.turn]).toEqual([true, Math.PI, 0]);
  });

  it('les curieux suivent la règle du garage, jusqu’à sept', () => {
    const curious = (fans: number) => street(at(id, { ...selling, fans })).outdoors.length - 6;
    expect([0, 49_999, 50_000, 200_000, 1e6, 4_999_999, 5e6, 2e7 - 1, 2e7, 5e7 - 1, 5e7, 1e9].map(curious)).toEqual([1, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
    // Un produit en vente ne fait pas venir la fourgonnette : l'usine a son camion.
    expect(street(at(id, selling)).van).toBeNull();
  });

  it('chacun garde sa place et sa tenue quand d’autres arrivent', () => {
    const known = new Map(all(street(crowded(id))).map((p) => [p.id, p]));
    expect(known.size).toBe(18);
    for (const s of [at(id), at(id, contract), at(id, selling), at(id, { ...selling, week: 9 })]) for (const p of all(street(s))) expect(p).toEqual(known.get(p.id));
    const floors = { ...crowded(id), investments: ['labo-rd'], megaprojects: PROJECT_ROOMS.map((x) => ({ id: x, paid: 1, status: 'done' })) } as GameState;
    const still = (s: GameState) => all(street(s)).filter((p) => !p.walk);
    expect(still(floors)).toEqual(still(crowded(id)));
  });

  it('deux voisins n’ont pas la même tenue', () => {
    const list = all(street(crowded(id)));
    const same = list.flatMap((p, i) => list.slice(i + 1).filter((q) => Math.hypot(p.x - q.x, p.y - q.y) < 2 && p.look.hoodie === q.look.hoodie).map((q) => `${p.id} et ${q.id}`));
    expect(same).toEqual([]);
  });

  it('la description dit qui est là, même quand un étage est ouvert', () => {
    expect(streetText(street(at(id)))).toBe(' Dans la rue : 6 passants. Dans le passage : 3 employés en pause.');
    expect(streetText(street(crowded(id)), false)).toBe(' Dans la rue : 6 passants, 7 curieux. Dans le passage : 2 visiteurs, 3 employés en pause.');
    expect(streetText(street(at(id, { products: [product({ status: 'conception' })] })))).toBe(' Dans la rue : 6 passants. Dans le passage : 1 employé en pause.');
  });
});

describe.each(SITES.flatMap((id) => ROUTES.map((routes) => [id, routes.length, routes] as const)))('%s avec %i route(s) : rien ne se touche', (id, _, routes) => {
  const s = crowded(id, routes);
  const m = sceneOf(s);
  const o = streetOf(s, m.outside);
  const { w, d, factory } = m.layout;
  const world: Tri[] = [
    ...triangles(`${id}.glb`, 'piece'),
    ...move(triangles(`${id}.glb`, 'production'), factory!.x, factory!.y),
    ...m.outside.cars.flatMap((c) => move(parts(['voiture-caisse', 'voiture-details']), c.x, c.y)),
    ...m.outside.decor.flatMap((x) => move(triangles('annexes.glb', x.part), x.x, x.y)),
  ];
  const { floors, galleries: [path] } = m.outside;
  const inside = (f: { x: number; y: number; w: number; d: number }, p: { x: number; y: number }, margin = 0.29) => p.x >= f.x + margin && p.x <= f.x + f.w - margin && p.y >= f.y + margin && p.y <= f.y + f.d - margin;

  it('ni mur, ni voiture, ni arbre, ni lampadaire, ni banc, ni plante', () => {
    expect(all(o).flatMap((p) => bumps(p, world))).toEqual([]);
  });

  it('ni une autre personne, à tout moment', () => {
    expect(meetings(all(o))).toEqual([]);
  });

  it('ni le mât d’une filiale', () => {
    const { flags } = sceneOf({ ...s, subsidiaries: [{ company: 'pomme' }] as unknown as GameState['subsidiaries'] }).outside;
    for (const p of o.outdoors) expect(p.y - 0.2).toBeGreaterThan(flags[0].y + 0.05);
  });

  it('chacun est sur un trottoir ou dans le passage, sur le terrain', () => {
    for (const p of o.outdoors) for (const q of spots(p)) expect(floors.some((f) => f.kind === 'trottoir' && inside(f, q)), p.id).toBe(true);
    for (const p of [...o.visitors, ...o.resting]) expect(inside(path, p), p.id).toBe(true);
  });

  it('les passants restent dans la vue « Ensemble », et marchent un peu', () => {
    const { left, right, front } = m.outside.frames.all;
    for (const p of o.outdoors.filter((x) => x.walk)) {
      for (const q of spots(p)) expect(q.x - q.y >= left && q.x - q.y <= right && q.x + q.y <= front, `${p.id} en ${q.x}`).toBe(true);
      expect(p.walk![1] - p.walk![0]).toBeGreaterThan(4);
    }
  });

  it('personne ne cache le visage d’un membre de l’équipe', () => {
    expect(m.desks).toHaveLength(id === 'usine' ? 9 : 17);
    expect(hiding(all(o), m.desks)).toEqual([]);
  });

  it('aucune personne immobile n’en cache une autre', () => {
    // La vue est en diagonale : sur une même ligne, une personne debout en cache une autre jusqu'à sa taille de recul.
    const still = all(o).filter((p) => !p.walk);
    const behind = still.flatMap((p) => still.filter((q) => q !== p && Math.abs(q.x - q.y - p.x + p.y) < 0.6 && q.x + q.y > p.x + p.y && q.x + q.y - p.x - p.y < 1.72 * LIFT * 0.8).map((q) => `${q.id} devant ${p.id}`));
    expect(behind).toEqual([]);
  });

  it('le mur de la halle ne cache personne', () => {
    // Le regard va vers le coin avant : il monte de 0,82 case par case, et le mur gauche s'arrête à y = 0.
    for (const p of [...o.visitors, ...o.resting]) expect(p.y + (factory!.x - p.x), p.id).toBeGreaterThan(factory!.y + factory!.d);
  });

  it('le colis d’une première vente et la porte des bureaux restent libres', () => {
    expect(blocking(o.outdoors, d)).toEqual([]);
    for (const p of [...o.visitors, ...o.resting]) expect(p.x).toBeGreaterThan(w + 0.9);
  });
});

describe.each(PLACES)('%s : rien ne se touche', (id) => {
  const s = busy(id);
  const m = sceneOf(s);
  const o = streetOf(s, m.outside);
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

  it('ni meuble, ni mur, ni véhicule, ni arbre, ni lampadaire', () => {
    expect(m.desks).toHaveLength(id === 'atelier' ? 5 : 1);
    expect(who(o).flatMap((p) => bumps(p, world))).toEqual([]);
  });

  it('ni une autre personne, à tout moment', () => {
    expect(meetings(who(o))).toEqual([]);
  });

  it('personne ne cache le visage d’un membre de l’équipe', () => {
    expect(hiding(who(o), m.desks)).toEqual([]);
  });

  it('la première voiture qui passe n’a pas la couleur de celle du fondateur', () => {
    expect(traffic(o.road, 5)[0].color).not.toBe(m.outside.cars[0].color);
  });

  it('dehors, chacun reste sur un trottoir ; dedans, dans la pièce', () => {
    for (const p of o.outdoors) for (const q of spots(p)) expect(on('trottoir', q.x, q.y, 0.29), p.id).toBe(true);
    for (const p of o.indoors) expect(p.x > 0.3 && p.x < m.layout.w - 0.3 && p.y > 0.3 && p.y < m.layout.d - 0.2, p.id).toBe(true);
  });

  it('le colis d’une première vente garde son chemin libre', () => {
    expect(blocking(who(o), m.layout.d)).toEqual([]);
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
    const starts: { t: number; east: boolean; color: string }[] = [];
    let before: Moving | undefined;
    expect(traffic(o.road, 0)).toEqual([]);
    expect(fleetSize(o.road)).toBe(1);
    for (let t = 0.05; t < 120; t += 0.05) {
      const [c, ...others] = traffic(o.road, t);
      expect(others).toEqual([]);
      if (c) {
        const { east } = c;
        expect(c.kind).toBe('voiture');
        // La circulation est à droite : vers la droite de l'image, la voie la plus proche du joueur.
        expect(c.y > middle).toBe(east);
        expect(c.y - 0.75 > road.y && c.y + 0.75 < road.y + road.d && Math.abs(c.y - middle) > 0.8).toBe(true);
        expect(c.x - 1.7 * c.scale >= road.x - 1e-9 && c.x + 1.7 * c.scale <= road.x + road.w + 1e-9).toBe(true);
        expect(c.scale > 0 && c.scale <= 1).toBe(true);
        if (before) {
          expect(Math.sign(c.x - before.x)).toBe(east ? 1 : -1);
          expect(Math.abs(c.x - before.x)).toBeCloseTo(0.2, 5);
          expect(c.color).toBe(before.color);
        } else starts.push({ t, east, color: c.color });
      }
      before = c;
    }
    expect(starts).toHaveLength(10);
    starts.slice(1).forEach((s, i) => {
      expect(s.t - starts[i].t).toBeCloseTo(12, 0);
      expect(s.east).toBe(!starts[i].east);
      expect(s.color).not.toBe(starts[i].color);
    });
  });
});

describe.each(SITES)('%s : véhicules', (id) => {
  const road = (patch: Partial<GameState>) => street(at(id, patch)).road;
  /** Sortes des dix premiers véhicules, dans l'ordre. */
  const series = (patch: Partial<GameState>) => {
    const seen = new Map<number, Moving>();
    for (let t = 0; t < 90; t += 0.5) for (const v of traffic(road(patch), t)) seen.set(v.rank, v);
    return Array.from({ length: 10 }, (_, k) => seen.get(k)!);
  };
  const kinds = (patch: Partial<GameState>) => series(patch).map((v) => v.kind[0]).join('');

  it('voitures, camion au logo pendant une vente, semi-remorque si la route par camion est ouverte', () => {
    expect(kinds({})).toBe('vvvvvvvvvv');
    expect(kinds(selling)).toBe('vcvvvvcvvv');
    expect(kinds({ routes: ['camion'] })).toBe('vvvsvvvvsv');
    expect(kinds({ ...selling, routes: ['camion', 'bateau', 'avion'] })).toBe('vcvsvvcvsv');
    // Le bateau seul n'envoie aucun camion.
    expect(kinds({ routes: ['bateau'] })).toBe('vvvvvvvvvv');
  });

  it('un sens puis l’autre, et chaque camion passe dans les deux', () => {
    const list = series({ ...selling, routes: ['camion'] });
    list.forEach((v, k) => expect(v.east).toBe(k % 2 === 1));
    for (const kind of ['camion', 'semi']) expect(new Set(list.filter((v) => v.kind === kind).map((v) => v.east)).size).toBe(2);
    // Deux voitures de suite n'ont jamais la même couleur.
    const cars = list.filter((v) => v.kind === 'voiture');
    cars.slice(1).forEach((v, i) => expect(v.color).not.toBe(cars[i].color));
  });

  it('une vente qui commence ou finit ne change pas un véhicule déjà en route', () => {
    const [calm, busyRoad] = [road({}), road(selling)];
    const departed = new Map<number, VehicleKind>();
    // Le deuxième véhicule part à 11 secondes, comme voiture ; la vente commence à 13.
    expect(traffic(calm, 12, departed).find((v) => v.rank === 1)!.kind).toBe('voiture');
    expect(traffic(busyRoad, 13, departed).find((v) => v.rank === 1)!.kind).toBe('voiture');
    // Le suivant de la série, parti pendant la vente, reste un camion quand elle finit.
    for (let t = 13; t < 52; t += 0.5) traffic(busyRoad, t, departed);
    expect(traffic(calm, 53, departed).find((v) => v.rank === 6)!.kind).toBe('camion');
    // Les véhicules arrivés sont oubliés.
    expect(departed.size).toBeLessThanOrEqual(fleetSize(calm) + 1);
  });

  it.each(ROUTES.map((routes) => [routes.length, routes] as const))('avec %i route(s) : dans sa voie, sur le terrain, sans toucher un autre véhicule ni une personne', (_, routes) => {
    const s = crowded(id, routes);
    const m = sceneOf(s);
    const o = streetOf(s, m.outside);
    const way = m.outside.floors.find((f) => f.kind === 'route')!;
    const middle = way.y + way.d / 2;
    const most = fleetSize(o.road);
    let together = 0;
    const starts = new Map<number, number>();
    for (let t = 0; t < 90; t += 0.1) {
      const list = traffic(o.road, t);
      together = Math.max(together, list.length);
      // Un seul camion et une seule semi-remorque à la fois : la scène n'en dessine qu'un de chaque.
      for (const kind of ['camion', 'semi']) expect(list.filter((v) => v.kind === kind).length).toBeLessThanOrEqual(1);
      // Chaque véhicule garde sa place dans la réserve : jamais deux pour la même.
      expect(new Set(list.map((v) => v.rank % most)).size).toBe(list.length);
      const boxes = list.map((v) => {
        if (!starts.has(v.rank)) starts.set(v.rank, t);
        const { long, wide } = REAL[v.kind];
        const [l, h] = [(long * v.scale) / 2, (wide * v.scale) / 2];
        expect(v.y > middle).toBe(v.east);
        return { x0: v.x - l, x1: v.x + l, y0: v.y - h, y1: v.y + h };
      });
      boxes.forEach((b, i) => {
        expect(b.x0 >= way.x - 1e-9 && b.x1 <= way.x + way.w + 1e-9).toBe(true);
        // Ni sur l'autre voie, ni sur le trottoir ou le parking.
        const v = list[i];
        expect(v.east ? b.y0 > middle && b.y1 < way.y + way.d : b.y0 > way.y && b.y1 < middle).toBe(true);
        for (const c of boxes.slice(i + 1)) expect(b.x0 < c.x1 && c.x0 < b.x1 && b.y0 < c.y1 && c.y0 < b.y1).toBe(false);
      });
    }
    expect(together).toBe(most);
    expect(together >= 2 && together <= 3).toBe(true);
    // Un départ toutes les 8 secondes, le premier après 3 secondes.
    for (const [k, t] of starts) expect(t).toBeCloseTo(3.1 + 8 * k, 0);
    // Personne ne marche sur la route.
    for (const p of o.outdoors) expect(p.y < way.y - 0.29 || p.y > way.y + way.d + 0.29).toBe(true);
  });
});

it('les dimensions des véhicules sont celles des modèles', () => {
  const size = (file: string, names: string[], axis: 0 | 2) => Math.max(...names.flatMap((n) => triangles(file, n)).flat().map((p) => p[axis]));
  // Une voiture est modelée dans le sens de y, les camions dans le sens de x.
  expect(size('postes.glb', ['voiture-caisse', 'voiture-details'], 2)).toBeCloseTo(REAL.voiture.long, 1);
  expect(size('machines.glb', ['camion'], 0)).toBeCloseTo(REAL.camion.long, 1);
  expect(size('machines.glb', ['camion'], 2)).toBeCloseTo(REAL.camion.wide, 1);
  expect(size('transports.glb', ['semi'], 0)).toBeCloseTo(REAL.semi.long, 1);
  expect(size('transports.glb', ['semi'], 2)).toBeLessThan(REAL.semi.wide + 0.05);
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

it('usine et campus les plus remplis, ombres comprises : 32 appels de dessin et 70 000 triangles au plus', () => {
  const tri = (file: string, names: string[]) => names.reduce((n, p) => n + triangles(file, p).length, 0);
  const cost = { voiture: tri('postes.glb', ['voiture-caisse', 'voiture-details']), camion: tri('machines.glb', ['camion']), semi: tri('transports.glb', ['semi']) };
  for (const id of SITES) {
    const o = street(crowded(id, ['camion', 'bateau', 'avion']));
    const passes = (part: Parameters<typeof castsShadow>[0]) => (castsShadow(part) ? 2 : 1);
    const batches = crowd(all(o));
    // Les logos du camion : deux plans sans ombre.
    let [calls, faces] = [0, 0];
    for (let t = 0; t < 90; t += 0.5) {
      const list = traffic(o.road, t);
      calls = Math.max(calls, list.reduce((n, v) => n + (v.kind === 'voiture' ? 4 : v.kind === 'camion' ? 4 : 2), 0));
      faces = Math.max(faces, list.reduce((n, v) => n + 2 * cost[v.kind], 4));
    }
    expect(batches.reduce((n, b) => n + passes(b.part), calls)).toBeLessThanOrEqual(32);
    expect(batches.reduce((n, b) => n + passes(b.part) * b.spots.length * triangles('postes.glb', b.part).length, faces)).toBeLessThanOrEqual(70_000);
  }
});

it('à l’atelier avec des étages, la rue ne change pas', () => {
  const s = at('atelier', { ...selling, investments: ['labo-rd'], megaprojects: PROJECT_ROOMS.map((id) => ({ id, paid: 1, status: 'done' })) as GameState['megaprojects'] });
  const [with_, without] = [street(s), street(at('atelier', selling))];
  expect(with_.outdoors.filter((p) => !p.walk)).toEqual(without.outdoors.filter((p) => !p.walk));
  expect(with_.van).toEqual(without.van);
});
