import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createGame, type Contract, type GameState, type Product } from '../src/game/engine';
import { PROJECT_ROOMS, ROOMS, TOWER, type RoomKind } from '../src/ui/game/scene/map';
import { activityOf, crowdText, headcount, peopleOf, walkAt, type Activity, type Person } from '../src/ui/game/scene/people';
import { castsShadow, crowd, placePart } from '../src/ui/game/scene/parts/crowd';
import { sceneOf } from '../src/ui/game/scene/sceneModel';

/** Campus où tout est acheté et construit. */
const full = (patch: Partial<GameState> = {}): GameState => ({
  ...createGame(),
  location: 'campus',
  investments: ['labo-rd', 'bureau-etudes', 'centre-design', 'musee', 'siege', 'boutiques'],
  megaprojects: PROJECT_ROOMS.map((id) => ({ id, paid: 1, status: 'done' })) as GameState['megaprojects'],
  ...patch,
});
const product = (patch: Partial<Product>) => ({ id: 'p', name: 'P', arch: 'watch', style: null, status: 'market', score: 7, releaseWeek: 0, fansGained: 0, history: [], ...patch }) as unknown as Product;
const people = (w: GameState, level: number) => peopleOf(w, sceneOf(w).outside, level);
const inRoom = (w: GameState, kind: RoomKind) => {
  const o = sceneOf(w).outside;
  const r = o.rooms.find((x) => x.kind === kind)!;
  return peopleOf(w, o, r.level).filter((p) => p.room === kind);
};

const quiet: Activity = { dev: false, decision: false, contract: false, selling: false, fans: 0, sales: 0 };
const busy: Activity = { dev: true, decision: true, contract: true, selling: true, fans: 1e9, sales: 1e9 };

describe('qui est là', () => {
  it.each([
    ['labo-rd', 2, 5], ['bureau-etudes', 2, 4], ['centre-design', 1, 4], ['bureaux', 0, 6], ['cafeteria', 8, 3], ['musee', 1, 8], ['boutiques', 1, 7], ['siege', 1, 4],
    ['fonderie', 3, 3], ['datacenter', 2, 2], ['labo-ia', 3, 3], ['satellites', 4, 7], ['fondation', 7, 7], ['campus-monumental', 2, 8],
  ] as const)('%s : %i au calme, %i en pleine activité', (kind, low, high) => {
    expect([headcount(kind, quiet), headcount(kind, busy)]).toEqual([low, high]);
  });

  it('la salle de réunion a 3 personnes en développement, 6 si un produit attend une décision', () => {
    expect(headcount('bureaux', { ...quiet, dev: true })).toBe(3);
    expect(headcount('bureaux', { ...quiet, dev: true, decision: true })).toBe(6);
  });

  it('musée et campus monumental : une personne de plus à chaque palier de fans, atteint juste', () => {
    [2, 5, 10, 20, 40, 60, 80].forEach((m, i) => {
      expect(headcount('musee', { ...quiet, fans: m * 1e6 - 1 }), `${m} M`).toBe(i + 1);
      expect(headcount('musee', { ...quiet, fans: m * 1e6 }), `${m} M`).toBe(i + 2);
      expect(headcount('campus-monumental', { ...quiet, fans: m * 1e6 }), `${m} M`).toBe(Math.max(2, i + 2));
    });
  });

  it('boutique : un client de plus à chaque palier de ventes', () => {
    [1_000, 5_000, 10_000, 25_000, 50_000, 100_000].forEach((n, i) => {
      expect(headcount('boutiques', { ...quiet, sales: n - 1 })).toBe(i + 1);
      expect(headcount('boutiques', { ...quiet, sales: n })).toBe(i + 2);
    });
  });

  it('activité lue dans la partie : ventes moyennes des 12 dernières semaines, tous produits', () => {
    const sold = (week: number, units: number) => ({ week, units, revenue: 0, cost: 0 }) as Product['history'][number];
    const w = full({ week: 100, fans: 7, products: [product({ history: [sold(87, 9e9), sold(88, 1200), sold(99, 1200)] }), product({ id: 'q', status: 'retired', history: [sold(95, 1200)] })] });
    expect(activityOf(w)).toEqual({ dev: false, decision: false, contract: false, selling: true, fans: 7, sales: 300 });
    expect(activityOf(full({ products: [product({ status: 'prototype' })] }))).toMatchObject({ dev: true, decision: false, selling: false });
    expect(activityOf(full({ products: [product({ status: 'review' })] }))).toMatchObject({ dev: true, decision: true });
    expect(activityOf(full({ contracts: [{ status: 'offer' } as Contract] })).contract).toBe(false);
    expect(activityOf(full({ contracts: [{ status: 'active' } as Contract] })).contract).toBe(true);
  });

  it('une pièce non achetée est vide ; un chantier a 2 ouvriers dès les murs, aucun s’il est en pause', () => {
    const site = (paid: number, status: string) => inRoom(full({ megaprojects: [{ id: 'fonderie', paid, status }] as GameState['megaprojects'] }), 'fonderie');
    expect(site(0, 'active')).toHaveLength(0);
    const workers = site(1e15, 'active');
    expect(workers).toHaveLength(2);
    expect(new Set(workers.map((p) => p.look.hair)).size).toBe(1);
    expect(site(1e15, 'paused')).toHaveLength(0);
    expect(site(1e15, 'done')).toHaveLength(3);
    const alone = full({ investments: ['musee'], location: 'usine', megaprojects: [] });
    expect([...new Set(people(alone, 1).map((p) => p.room))].sort()).toEqual(['musee', 'passage']);
  });

  it('un à trois marcheurs, selon les pièces finies ; personne aux bureaux du bas ni au garage', () => {
    const walkers = (w: GameState) => people(w, 1).filter((p) => p.pose === 'marche').length;
    const usine = (investments: GameState['investments'], megaprojects: GameState['megaprojects'] = []) => full({ location: 'usine', investments, megaprojects });
    expect(walkers(usine([], [{ id: 'fonderie', paid: 0, status: 'active' }] as unknown as GameState['megaprojects']))).toBe(1);
    expect(walkers(usine(['musee']))).toBe(1);
    expect(walkers(usine(['musee', 'siege']))).toBe(2);
    expect(walkers(usine(['musee', 'siege', 'boutiques']))).toBe(3);
    expect(walkers(full())).toBe(3);
    expect(people(full(), 0)).toEqual([]);
    expect(peopleOf(createGame(), sceneOf(createGame()).outside, 0)).toEqual([]);
  });

  it('l’étage le plus rempli a 30 personnes', () => {
    const w = full({ fans: 1e9, contracts: [{ status: 'active' } as Contract], products: [product({ history: [{ week: 0, units: 1e9 } as Product['history'][number]] })], week: 1 });
    expect(people(w, 2)).toHaveLength(30);
    for (const l of [1, 3, 4]) expect(people(w, l).length).toBeLessThanOrEqual(30);
  });

  it('d’une semaine à l’autre, chacun garde sa place et sa tenue ; les nouveaux s’ajoutent', () => {
    const few = inRoom(full({ week: 10, fans: 5e6 }), 'musee');
    const more = inRoom(full({ week: 500, fans: 80e6 }), 'musee');
    expect(more.length).toBeGreaterThan(few.length);
    expect(more.slice(0, few.length)).toEqual(few);
  });

  it('deux voisins n’ont pas la même tenue, hors tenue de travail', () => {
    const w = full({ fans: 1e9, products: [product({ history: [{ week: 0, units: 1e9 } as Product['history'][number]] })], week: 1 });
    for (const kind of ['musee', 'campus-monumental', 'boutiques', 'cafeteria', 'satellites', 'bureau-etudes'] as const) {
      const worn = inRoom(w, kind).map((p) => p.look.hoodie);
      expect(new Set(worn).size, kind).toBe(worn.length);
    }
    const walkers = people(w, 1).filter((p) => p.pose === 'marche').map((p) => p.look.hoodie);
    expect(new Set(walkers).size).toBe(3);
  });

  it('la description de la scène donne leur nombre', () => {
    expect([0, 1, 30].map(crowdText)).toEqual(['', ' 1 personne à cet étage.', ' 30 personnes à cet étage.']);
  });

  it('ne change pas la partie', () => {
    const w = full({ fans: 1e8 });
    const before = JSON.stringify(w);
    people(w, 2);
    expect(JSON.stringify(w)).toBe(before);
  });
});

describe('les places', () => {
  type Tri = [number, number, number][];
  const data = readFileSync(new URL('../src/ui/game/scene/models/annexes.glb', import.meta.url));
  const size = data.readUInt32LE(12);
  const g = JSON.parse(data.toString('utf8', 20, 20 + size));
  const tris = (name: string): Tri[] => {
    const p = g.meshes[g.nodes.find((n: { name: string }) => n.name === name).mesh].primitives[0];
    const [pos, idx] = [g.accessors[p.attributes.POSITION], g.accessors[p.indices]];
    const at = (a: { bufferView: number }) => 28 + size + g.bufferViews[a.bufferView].byteOffset;
    const index = (i: number) => (idx.componentType === 5123 ? data.readUInt16LE(at(idx) + i * 2) : data.readUInt32LE(at(idx) + i * 4));
    const vertex = (i: number) => [0, 1, 2].map((k) => data.readFloatLE(at(pos) + (i * 3 + k) * 4)) as [number, number, number];
    return Array.from({ length: idx.count / 3 }, (_, i) => [0, 1, 2].map((k) => vertex(index(i * 3 + k))));
  };
  /** Centre et demi-taille : x, hauteur, y. */
  type Box = [number[], number[]];
  const box = (x0: number, x1: number, h0: number, h1: number, half: number): Box => [[(x0 + x1) / 2, (h0 + h1) / 2, 0], [(x1 - x0) / 2, (h1 - h0) / 2, half]];
  /** Le triangle touche-t-il le pavé ? Théorème des axes séparateurs. */
  function touches(t: Tri, [c, e]: Box): boolean {
    const v = t.map((p) => p.map((x, k) => x - c[k]));
    for (let k = 0; k < 3; k++) if (Math.min(v[0][k], v[1][k], v[2][k]) > e[k] || Math.max(v[0][k], v[1][k], v[2][k]) < -e[k]) return false;
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const edges = [0, 1, 2].map((i) => v[(i + 1) % 3].map((x, k) => x - v[i][k]));
    const axes = [cross(edges[0], edges[1]), ...edges.flatMap((a) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((b) => cross(a, b)))];
    return axes.every((a) => {
      const on = v.map((p) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2]);
      const r = e[0] * Math.abs(a[0]) + e[1] * Math.abs(a[1]) + e[2] * Math.abs(a[2]);
      return Math.min(...on) <= r && Math.max(...on) >= -r;
    });
  }
  // Personne tournée vers -x : debout, bras compris ; assise : tibias, cuisses, buste et tête, mains.
  // Le siège reste dessous ; le dos dans le dossier, les cuisses sous la table et le bout des pieds sous le meuble ont 7 centièmes de case de jeu : cela ne se voit pas.
  const STANDING = [box(-0.18, 0.2, 0.05, 1.72, 0.29)];
  const SEATED = [box(-0.38, -0.25, 0.05, 0.4, 0.15), box(-0.33, 0, 0.44, 0.49, 0.16), box(-0.16, 0.15, 0.58, 1.3, 0.2), box(-0.52, -0.16, 0.6, 0.7, 0.18)];
  const clashes = (p: Person, room: Tri[], x: number, y: number) => {
    const [cos, sin] = [Math.cos(p.turn), Math.sin(p.turn)];
    // Le meuble est ramené dans le repère de la personne.
    const local = room.filter((t) => t.some(([a, , b]) => Math.hypot(a - x, b - y) < 3)).map((t) => t.map(([a, h, b]) => {
      const [dx, dy] = [a - x, b - y];
      return [(dx * cos - dy * sin) / p.scale, (h - p.lift) / p.scale, (dx * sin + dy * cos) / p.scale] as [number, number, number];
    }));
    return (p.pose === 'assis' ? SEATED : STANDING).flatMap((b, i) => (local.some((t) => touches(t, b)) ? [i] : []));
  };
  const crowded = full({ fans: 1e9, contracts: [{ status: 'active' } as Contract], products: [product({ history: [{ week: 0, units: 1e9 } as Product['history'][number]] })], week: 1 });
  const working = { ...crowded, products: [...crowded.products, product({ id: 'd', status: 'review' })] };

  it.each(Object.keys(ROOMS) as RoomKind[])('%s : personne dans un meuble ni dans un mur', (kind) => {
    const o = sceneOf(crowded).outside;
    const r = o.rooms.find((x) => x.kind === kind)!;
    const room = tris(kind);
    const lists = [crowded, working].map((w) => inRoom(w, kind));
    // Les deux parties remplissent toutes les places de la pièce.
    expect(Math.max(...lists.map((l) => l.length))).toBe(Math.max(headcount(kind, quiet), headcount(kind, busy)));
    for (const list of lists) {
      for (const p of list) expect(clashes(p, room, p.x - r.x, p.y - r.y), p.id).toEqual([]);
    }
  });

  it.each(PROJECT_ROOMS)('%s en travaux : les ouvriers ne touchent pas l’échafaudage', (kind) => {
    const w = full({ megaprojects: [{ id: kind, paid: 1e15, status: 'active' }] as unknown as GameState['megaprojects'] });
    const r = sceneOf(w).outside.rooms.find((x) => x.kind === kind)!;
    const list = inRoom(w, kind);
    expect(list).toHaveLength(2);
    for (const p of list) expect(clashes(p, tris(`${kind}-murs`), p.x - r.x, p.y - r.y), p.id).toEqual([]);
  });

  it('chacun a sa place, dans le bâtiment et hors du passage', () => {
    for (const w of [crowded, working]) for (const level of [1, 2, 3, 4]) {
      const t = sceneOf(w).outside.tower!;
      const still = people(w, level).filter((p) => p.pose !== 'marche');
      still.forEach((p, i) => {
        const [x, y] = [p.x - t.x, p.y - t.y];
        expect(x > 0.29 && x < TOWER.w - 0.29 && y > 0.29 && y < TOWER.d - 0.29, p.id).toBe(true);
        // Le passage : de 5 à 5,8, où l'on marche de 5,1 à 5,7.
        expect(y < 5.1 - 0.29 + 0.1 || y > 5.7 + 0.29 - 0.1, p.id).toBe(true);
        for (const q of still.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y), `${p.id} et ${q.id}`).toBeGreaterThan(0.55);
      });
    }
  });

  it('les marcheurs restent dans le passage, face à leur marche, sans se croiser ni toucher un meuble', () => {
    for (const level of [1, 2, 3, 4]) {
      const o = sceneOf(crowded).outside;
      const t = o.tower!;
      const walkers = peopleOf(crowded, o, level).filter((p) => p.pose === 'marche');
      const furniture = [{ name: 'etage', x: 0, y: 0 }, ...o.rooms.filter((r) => r.level === level).map((r) => ({ name: r.kind as string, x: r.x - t.x, y: r.y - t.y }))]
        .flatMap(({ name, x, y }) => tris(name).map((tri): Tri => tri.map(([a, h, b]) => [a + x, h, b + y])));
      for (let s = 0; s < 40; s += 0.25) {
        const at = walkers.map((p) => walkAt(p, s));
        at.forEach((a, i) => {
          const next = walkAt(walkers[i], s + 0.01);
          expect(Math.abs(next.x - a.x)).toBeLessThan(0.02);
          expect(a.x - t.x > 0.5 && a.x - t.x < TOWER.w - 0.5).toBe(true);
          // Tourné vers -x quand il va vers -x, et l'inverse.
          if (Math.abs(next.x - a.x) > 0.005) expect(Math.sign(Math.cos(a.turn))).toBe(-Math.sign(next.x - a.x));
          for (const b of at.slice(i + 1)) expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.6);
        });
      }
      const lane = box(0.5, TOWER.w - 0.5, 0.05, 1.72, 0.29);
      lane[0][2] = walkers[0].y - t.y;
      expect(furniture.filter((tri) => touches(tri, lane))).toEqual([]);
    }
  });
});

describe('le dessin', () => {
  const some = people(full({ products: [product({ status: 'prototype' })] }), 1);

  it('chaque personne a un corps complet, en 11 parties au plus par étage', () => {
    const batches = crowd(some);
    expect(batches.length).toBeLessThanOrEqual(11);
    const count = (part: string) => batches.find((b) => b.part === part)?.spots.length ?? 0;
    const seated = some.filter((p) => p.pose === 'assis').length;
    expect(seated).toBeGreaterThan(0);
    for (const part of ['buste', 'tete']) expect(count(part)).toBe(some.length);
    expect(count('coiffure-0') + count('coiffure-1') + count('coiffure-2')).toBe(some.length);
    for (const part of ['jambes', 'bras', 'mains']) expect(count(part)).toBe(seated);
    for (const part of ['jambe', 'bras-long', 'main']) expect(count(part)).toBe(2 * (some.length - seated));
  });

  it('étage le plus rempli, ombres comprises : 20 appels de dessin et 90 000 triangles au plus', () => {
    const w = full({ fans: 1e9, contracts: [{ status: 'active' } as Contract], products: [product({ history: [{ week: 0, units: 1e9 } as Product['history'][number]] })], week: 1 });
    const file = readFileSync(new URL('../src/ui/game/scene/models/postes.glb', import.meta.url));
    const g = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    const triangles = (part: string) => g.accessors[g.meshes[g.nodes.find((n: { name: string }) => n.name === part).mesh].primitives[0].indices].count / 3;
    const batches = crowd(people(w, 2));
    const passes = (part: (typeof batches)[number]['part']) => (castsShadow(part) ? 2 : 1);
    expect(batches.reduce((n, b) => n + passes(b.part), 0)).toBeLessThanOrEqual(20);
    expect(batches.reduce((n, b) => n + passes(b.part) * b.spots.length * triangles(b.part), 0)).toBeLessThanOrEqual(90_000);
  });

  const spot = (patch: Partial<Person>) => ({ person: { ...some[0], x: 3, y: 4, turn: 0, scale: 1, lift: 0, ...patch }, side: 1 as const, color: '#ffffff' });
  /** Où va un point du modèle : [x, hauteur, y]. */
  const at = (part: Parameters<typeof placePart>[0], s: ReturnType<typeof spot>, t: number | null, p: [number, number, number]) => new Vector3(...p).applyMatrix4(placePart(part, s, t)).toArray().map((n) => +n.toFixed(3));

  it('le visage suit la direction ; debout, le haut du corps monte', () => {
    // Le nez, à 0,2 case devant le centre de la tête.
    const nose: [number, number, number] = [1.08, 1.12, 0.8];
    expect(at('tete', spot({ pose: 'assis' }), null, nose)).toEqual([2.8, 1.12, 4]);
    expect(at('tete', spot({ pose: 'assis', turn: Math.PI / 2 }), null, nose)).toEqual([3, 1.12, 4.2]);
    expect(at('tete', spot({ pose: 'assis', turn: Math.PI }), null, nose)).toEqual([3.2, 1.12, 4]);
    expect(at('tete', spot({ pose: 'debout' }), null, nose)).toEqual([2.8, 1.52, 4]);
    expect(at('tete', spot({ pose: 'assis', scale: 0.75, lift: 0.07 }), null, nose)).toEqual([2.85, 0.91, 4]);
  });

  it('en marche, les jambes se balancent à l’opposé l’une de l’autre, et les bras à l’opposé des jambes', () => {
    const w = some.find((p) => p.pose === 'marche')!;
    const foot = (side: 1 | -1, part: 'jambe' | 'bras-long', t: number) => {
      const { x, turn } = walkAt(w, t);
      return (new Vector3(0, 0, 0).applyMatrix4(placePart(part, { person: w, side, color: '#ffffff' }, t)).x - x) * Math.sign(Math.cos(turn)) - 0.03;
    };
    let widest = 0;
    for (let t = 1; t < 3; t += 0.05) {
      const [left, right, arm] = [foot(-1, 'jambe', t), foot(1, 'jambe', t), foot(1, 'bras-long', t)];
      expect(left).toBeCloseTo(-right, 5);
      if (Math.abs(right) > 0.02) expect(Math.sign(arm)).toBe(-Math.sign(right));
      widest = Math.max(widest, Math.abs(right));
    }
    expect(widest).toBeGreaterThan(0.2);
  });

  it('sans mouvement, tout le monde est immobile et droit', () => {
    const w = some.find((p) => p.pose === 'marche')!;
    const place = (part: 'jambe', side: 1 | -1) => placePart(part, { person: w, side, color: '#ffffff' }, null).elements;
    expect(place('jambe', 1)[12]).toBeCloseTo(place('jambe', -1)[12], 5);
  });
});
