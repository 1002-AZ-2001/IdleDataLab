import { describe, expect, it } from 'vitest';
import { INVESTMENTS, MEGAPROJECTS } from '../src/content/career';
import { LOCATIONS, UPGRADES, type LocationId } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { createGame, type GameState } from '../src/game/engine';
import { CASE, LIFT, REAL, frameScene, shadowFrame, stayOnMap, viewKey, viewsOf, zoomRange } from '../src/ui/game/scene/map';
import { EQUIPMENT, PLACE } from '../src/ui/game/scene/equipment';
import { sceneOf } from '../src/ui/game/scene/sceneModel';

type Box = { x: number; y: number; w: number; d: number; h?: number };
const hit = (a: Box, b: Box) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.d - 1e-9 && b.y < a.y + a.d - 1e-9;
const at = (location: LocationId, patch: Partial<GameState> = {}): GameState => ({ ...createGame(), location, ...patch });
const order = LOCATIONS.map((l) => l.id);
const open = (location: LocationId) => (d: { location: LocationId }) => order.indexOf(d.location) <= order.indexOf(location);
/** Partie avec tout ce que le lieu permet : investissements, chantiers, routes, filiales, employés. */
const full = (location: LocationId) => {
  const worker = { id: 'e', name: 'Nom', role: 'ingenieur', tech: 1, design: 1 };
  return at(location, {
    investments: INVESTMENTS.filter(open(location)).map((d) => d.id),
    megaprojects: MEGAPROJECTS.filter(open(location)).map((d) => ({ id: d.id, paid: d.cost, status: 'done' })),
    routes: ['camion', 'bateau', 'avion'],
    researched: UPGRADES.map((u) => `up:${u.id}`),
    subsidiaries: COMPANIES.map((c) => ({ company: c.id, week: 1, price: 1 })),
    staff: Array.from({ length: 16 }, (_, i) => ({ ...worker, id: `e${i}`, name: `Nom${i}` })),
  } as unknown as Partial<GameState>);
};
const kinds = (s: GameState) => sceneOf(s).outside.rooms.map((r) => r.kind).sort();

/** Deux boîtes voisines : leurs bords se touchent (épaisseur d'un mur comprise) sur au moins une case. */
const touch = (a: Box, b: Box) => {
  const along = (p: number, q: number, u: number, v: number) => Math.min(q, v) - Math.max(p, u);
  const x = along(a.x, a.x + a.w, b.x, b.x + b.w);
  const y = along(a.y, a.y + a.d, b.y, b.y + b.d);
  return (x >= 1 && y >= -0.3) || (y >= 1 && x >= -0.3);
};
const metres = (n: number) => n * CASE;
/** Investissements d'un lieu qui ouvrent une pièce, puis toutes leurs combinaisons. */
const subsets = (id: LocationId) => {
  const own = INVESTMENTS.filter(open(id)).filter((d) => d.id !== 'usine-auto').map((d) => d.id);
  return Array.from({ length: 2 ** own.length }, (_, k) => own.filter((_, i) => k & (1 << i)));
};

describe('échelle 1:1 (lot 58)', () => {
  it('véhicules et places : leurs vraies tailles, à 5 % près', () => {
    // Longueur et largeur réelles, en mètres : sources dans la spec du lot 58.
    const real = { voiture: [3.71, 1.61], place: [5, 2.3], semi: [16.5, 2.55], conteneur: [6.06, 2.44], peniche: [38.5, 5.05], avion: [27.17, 27.05] } as const;
    for (const [name, [long, wide]] of Object.entries(real)) {
      const box = REAL[name as keyof typeof real];
      expect(Math.abs(box.long / metres(long) - 1), name).toBeLessThan(0.05);
      expect(Math.abs(box.wide / metres(wide) - 1), name).toBeLessThan(0.05);
    }
    expect(1.86 / CASE).toBeCloseTo(2.04, 1);
  });

  it('usine et campus : la même halle de 20 × 13 cases, derrière à droite des bureaux', () => {
    for (const id of ['usine', 'campus'] as const) {
      const { layout, factory } = sceneOf(at(id));
      expect([factory!.w, factory!.d], id).toEqual([20, 13]);
      expect(hit(factory!, { x: 0, y: 0, w: layout.w, d: layout.d }), id).toBe(false);
      const { line, reception, test, packing, dock } = layout.flow!;
      for (const b of [{ x: line[0], y: 0.3, w: line[1] - line[0], d: 0.8 }, reception, test, packing, dock]) expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= 20 && b.y + b.d <= 13, id).toBe(true);
      expect(layout.flow!.truck.x).toBeGreaterThanOrEqual(20);
    }
  });

  it.each(['atelier', 'usine', 'campus'] as const)('%s : chaque pièce s’ouvre sur les couloirs, quels que soient les achats', (id) => {
    for (const investments of subsets(id)) {
      const m = sceneOf(at(id, { investments }));
      const { rooms, galleries } = m.outside;
      const name = `${id} ${investments.join()}`;
      if (id === 'atelier' && !rooms.length) {
        expect(galleries, name).toEqual([]);
        continue;
      }
      // Partis des bureaux, les couloirs se rejoignent tous.
      const reached = new Set<Box>();
      const queue: Box[] = [{ x: 0, y: 0, w: m.layout.w, d: m.layout.d }];
      while (queue.length) {
        const from = queue.pop()!;
        for (const g of galleries) if (!reached.has(g) && touch(from, g)) queue.push((reached.add(g), g));
      }
      expect(reached.size, name).toBe(galleries.length);
      for (const r of rooms) expect(galleries.some((g) => touch(g, r)), `${name} : ${r.kind}`).toBe(true);
      if (m.factory) expect(galleries.some((g) => touch(g, m.factory!)), `${name} : halle`).toBe(true);
      galleries.forEach((g, i) => galleries.slice(i + 1).forEach((b) => expect(hit(g, b), name).toBe(false)));
    }
  });

  it('port et aéroport apparaissent avec leur route, à l’usine et au campus', () => {
    const seen = (routes: string[], id: LocationId = 'campus') => {
      const o = sceneOf(at(id, { routes } as Partial<GameState>)).outside;
      return { parts: [...new Set(o.vehicles.map((v) => v.part))].sort(), floors: ['eau', 'quai', 'tarmac'].filter((k) => o.floors.some((f) => f.kind === k)) };
    };
    expect(seen([])).toEqual({ parts: [], floors: [] });
    expect(seen(['camion'])).toEqual({ parts: ['semi'], floors: [] });
    expect(seen(['bateau'])).toEqual({ parts: ['conteneur', 'conteneur-long', 'peniche', 'portique'], floors: ['eau', 'quai'] });
    expect(seen(['avion'])).toEqual({ parts: ['avion', 'mat'], floors: ['tarmac'] });
    expect(seen(['camion', 'bateau', 'avion'], 'atelier')).toEqual({ parts: [], floors: [] });
  });

  it('« Ensemble » reste sur le bâtiment, « Carte » montre tout', () => {
    const size = (f: { left: number; right: number; back: number; front: number }) => (f.right - f.left) * (f.front - f.back);
    for (const id of ['usine', 'campus'] as const) {
      const m = sceneOf(full(id));
      const [all, map] = (['all', 'map'] as const).map((v) => frameScene(m.layout, m.outside.frames, v));
      expect(size(map), id).toBeGreaterThan(size(all) * 1.5);
      expect(map.left <= all.left && map.right >= all.right && map.back <= all.back && map.front >= all.front, id).toBe(true);
      // Ouvrir le port ou l'aéroport ne change pas la vue du bâtiment.
      const without = sceneOf({ ...full(id), routes: ['camion'] } as GameState);
      expect(viewKey(without.outside.frames.all), id).toBe(viewKey(m.outside.frames.all));
    }
  });

  it('achats de l’usine : aucun véhicule ne les cache, les conteneurs laissent voir les pièces, rien ne masque la machine de pose', () => {
    // Un point au sol est caché quand le regard vers la caméra (1 ; 0,82 ; 1) entre dans la boîte sous son sommet.
    const hides = (t: Box, x: number, y: number) => {
      const enter = Math.max(t.x - x, t.y - y, 0);
      return enter < Math.min(t.x + t.w - x, t.y + t.d - y) && enter * 0.82 < t.h! / 60;
    };
    const grid = (b: Box) => [0, 0.25, 0.5, 0.75, 1].flatMap((i) => [0, 0.25, 0.5, 0.75, 1].map((j) => [b.x + b.w * i, b.y + b.d * j]));
    for (const id of ['usine', 'campus'] as const) {
      const m = sceneOf(full(id));
      const F = m.factory!;
      const inHall = (b: Box): Box => ({ ...b, x: b.x + F.x, y: b.y + F.y });
      const vehicles: Box[] = [...m.outside.vehicles.map((v) => ({ ...v, h: v.h + (v.z ?? 0) * 60 })), inHall({ ...m.flow!.truck, h: 3.4 * 60 })];
      const { cms, cabine, jat, cellule, portique, borne } = PLACE;
      for (const [name, b] of Object.entries({ cms, cabine, jat, cellule, portique, borne: { x: 2.6, y: borne.y, w: 3.2, d: borne.d } }))
        for (const [x, y] of grid(inHall(b))) for (const v of vehicles) expect(hides(v, x, y), `${id} ${name}`).toBe(false);
      const boxes = vehicles.filter((_, i) => m.outside.vehicles[i]?.part === 'conteneur-long');
      for (const r of m.outside.rooms) for (const [x, y] of grid(r)) for (const v of boxes) expect(hides(v, x, y), `${id} ${r.kind}`).toBe(false);
      // Devant de la machine de pose, à mi-hauteur : la cabine est la plus haute, le rayon à bacs vient ensuite.
      for (const [b, h] of [[cabine, 1.6], [jat, 1.35], [cellule, 1.5]] as const)
        for (const x of [cms.x, cms.x + cms.w / 2, cms.x + cms.w]) expect(hides({ ...b, h: (h - 0.4) * 60 }, x, cms.y + cms.d), id).toBe(false);
    }
  });

  it('une place par voiture, et toute l’équipe a la sienne', () => {
    for (const [id, n] of [['garage', 1], ['atelier', 5], ['usine', 9], ['campus', 17]] as const) {
      const { cars } = sceneOf(full(id)).outside;
      expect(cars, id).toHaveLength(n);
      for (const c of cars) expect([c.w, c.d], id).toEqual([REAL.voiture.wide, REAL.voiture.long]);
    }
  });

  it('un camion ne cache ni la chaîne ni la table d’emballage', () => {
    for (const id of ['usine', 'campus'] as const) {
      const m = sceneOf(full(id));
      const F = m.factory!;
      const f = m.layout.flow!;
      const semi = m.outside.vehicles.find((v) => v.part === 'semi')!;
      const trucks = [semi, { ...f.truck, x: f.truck.x + F.x, y: f.truck.y + F.y, h: 3.4 * 60 }];
      for (const b of [{ x: f.line[0], y: 0.3, w: f.line[1] - f.line[0], d: 0.8 }, f.packing, f.test])
        for (const t of trucks)
          for (const px of [b.x, b.x + b.w]) for (const py of [b.y, b.y + b.d]) {
            // Du point au sol vers la caméra : au-dessus du camion quand le regard le croise ?
            const [x, y] = [px + F.x, py + F.y];
            const enter = Math.max(t.x - x, t.y - y, 0);
            const leave = Math.min(t.x + t.w - x, t.y + t.d - y);
            expect(enter < leave && enter * 0.82 < t.h / 60, id).toBe(false);
          }
    }
  });
});

describe('grande carte (lot 57)', () => {
  it('une pièce par déblocage, réunion et cafétéria au campus', () => {
    for (const id of ['garage', 'atelier', 'usine'] as const) expect(kinds(at(id)), id).toEqual([]);
    expect(kinds(at('campus'))).toEqual(['bureaux', 'cafeteria']);
    for (const id of ['atelier', 'usine', 'campus'] as const)
      for (const d of INVESTMENTS.filter(open(id))) {
        const got = kinds(at(id, { investments: [d.id] })).filter((k) => k !== 'bureaux' && k !== 'cafeteria');
        // L'usine automatisée ajoute des robots, pas une pièce.
        expect(got, `${id} ${d.id}`).toEqual(d.id === 'usine-auto' ? [] : [d.id]);
      }
  });

  it('la description pour lecteur d’écran cite les pièces', () => {
    expect(sceneOf(at('atelier')).desc).not.toContain('Autour');
    expect(sceneOf(at('usine', { investments: ['musee', 'siege'] })).desc).toContain('Autour : musée de l’informatique, siège.');
    expect(sceneOf(at('campus', { routes: ['bateau', 'avion'] } as Partial<GameState>)).desc).toContain('Autour : salle de réunion, cafétéria, port, aéroport.');
  });

  it('achats de l’usine (lot 59) : lus dans la partie, cités dans la description, gardés d’avance', () => {
    expect(Object.keys(EQUIPMENT).sort()).toEqual([...UPGRADES.map((u) => u.id), ...INVESTMENTS.map((d) => d.id)].filter((id) => id in EQUIPMENT).sort());
    const bought = { researched: ['up:cms', 'up:chaine', 'up:web', 'part:x'], investments: ['usine-auto', 'musee'] } as Partial<GameState>;
    const m = sceneOf(at('usine', bought));
    expect(m.flow!.owned).toEqual(['chaine', 'cms', 'usine-auto']);
    expect(m.flow!.line).toEqual([2, 14]);
    expect(m.desc).toContain('Dans la halle : chaîne longue, machine de pose, robots de montage.');
    expect(sceneOf(at('usine', { researched: ['up:conteneurs'] })).desc).toMatch(/au mur\. Dans la cour : conteneurs\.$/);
    expect(sceneOf(at('usine')).flow!.line).toEqual([8, 14]);
    expect(sceneOf(at('usine')).desc).not.toContain('Dans la halle');
    // Achetés à l'atelier : rien à montrer, puis tout est là dès l'arrivée.
    expect(sceneOf(at('atelier', bought)).flow).toBeNull();
    expect(sceneOf(at('atelier', bought)).desc).not.toContain('Dans la halle');
  });

  it('conteneurs optimisés : deux piles dans la cour, la péniche mieux remplie, les camions passent', () => {
    for (const id of ['usine', 'campus'] as const) for (const routes of [[], ['camion'], ['bateau']]) {
      const o = (researched: string[]) => sceneOf(at(id, { researched, routes } as Partial<GameState>));
      const [before, m] = [o([]), o(['up:conteneurs'])];
      const F = m.factory!;
      const boxes = m.outside.vehicles.filter((v) => v.part === 'conteneur-long' && v.x > F.x);
      expect(boxes.map((b) => b.z ?? 0), id).toEqual([0, 0, 2.4, 2.4]);
      const yard = m.outside.floors.find((f) => f.kind === 'cour')!;
      for (const b of boxes) expect(b.x >= yard.x && b.y >= F.y + F.d && b.x + b.w <= yard.x + yard.w && b.y + b.d <= yard.y + yard.d, id).toBe(true);
      // Un camion fait 2,3 cases de large : la sortie en garde plus de 3,5.
      expect(yard.x + yard.w - Math.max(...boxes.map((b) => b.x + b.w)), id).toBeGreaterThan(3.5);
      const barge = (s: typeof m) => s.outside.vehicles.filter((v) => v.part === 'conteneur-long' && v.x < 0).length;
      expect(barge(m) - barge(before), id).toBe(routes.includes('bateau') ? 2 : 0);
      expect(viewsOf(at(id, { routes } as Partial<GameState>))).toEqual(viewsOf(at(id, { routes, researched: ['up:conteneurs'] } as Partial<GameState>)));
    }
    expect(sceneOf(at('atelier', { researched: ['up:conteneurs'] })).outside.vehicles).toEqual([]);
    // Les autres achats ne recadrent pas la vue.
    const key = (researched: string[]) => viewKey(sceneOf(at('usine', { researched })).outside.frames.all);
    expect(key(UPGRADES.filter((u) => u.id !== 'conteneurs').map((u) => `up:${u.id}`))).toBe(key([]));
  });

  it('une pièce garde sa place quand une autre arrive', () => {
    for (const id of ['atelier', 'usine', 'campus'] as const) {
      const all = sceneOf(full(id)).outside.rooms;
      for (const r of all) {
        const alone = sceneOf(at(id, { investments: [r.kind] })).outside.rooms.find((x) => x.kind === r.kind)!;
        expect([alone.x, alone.y], `${id} ${r.kind}`).toEqual([r.x, r.y]);
      }
    }
  });

  it.each(['atelier', 'usine', 'campus'] as const)('%s, tout débloqué : rien ne se touche, tout est sur le terrain et dans le cadre', (id) => {
    const m = sceneOf(full(id));
    const o = m.outside;
    const wall = (b: Box): Box => ({ x: b.x - 0.27, y: b.y - 0.27, w: b.w + 0.27, d: b.d + 0.27, h: b.h });
    const list: [string, Box][] = [
      ['bureaux', wall({ x: 0, y: 0, w: m.layout.w, d: m.layout.d, h: m.layout.h })],
      ...o.rooms.map((r): [string, Box] => [r.kind, wall(r)]),
      ...o.sites.map((s): [string, Box] => [s.kind, { ...s, h: s.h + 60 }]),
      ...o.vehicles.filter((v) => !v.z && v.part !== 'portique').map((v, i): [string, Box] => [`${v.part} ${i}`, v]),
      ...o.cars.map((c, i): [string, Box] => [`voiture ${i}`, c]),
      ...o.flags.map((f): [string, Box] => [f.company, { x: f.x, y: f.y, w: 0.1, d: 0.1 }]),
    ];
    if (m.factory && m.flow) {
      list.push(['production', wall(m.factory)]);
      list.push(['camion', { ...m.flow.truck, x: m.flow.truck.x + m.factory.x, y: m.flow.truck.y + m.factory.y, h: 3.4 * 60 }]);
    }
    const decor = o.decor.map((p, i): [string, Box] => [`${p.part} ${i}`, p.part === 'banc' ? { ...p, w: 1.3, d: 0.45 } : { x: p.x - 0.4, y: p.y - 0.4, w: 0.8, d: 0.8 }]);
    const g = o.ground;
    const inside = (b: Box, z: Box) => b.x >= z.x - 1e-9 && b.y >= z.y - 1e-9 && b.x + b.w <= z.x + z.w + 1e-9 && b.y + b.d <= z.y + z.d + 1e-9;
    const f = frameScene(m.layout, o.frames, 'map');
    [...list, ...decor].forEach(([a, box], i, every) => {
      every.slice(i + 1).forEach(([b, other]) => expect(hit(box, other), `${a} / ${b}`).toBe(false));
      expect(inside(box, g), `${a} sur la carte`).toBe(true);
      expect(o.floors.some((z) => z.kind === 'herbe' && inside(box, z)) || /peniche/.test(a), `${a} sur un terrain`).toBe(true);
    });
    for (const [a, { x, y, w, d, h = 0 }] of list)
      expect(x - y - d >= f.left && x + w - y <= f.right && x + w + y + d <= f.front && x + y - (h / 60) * LIFT >= f.back, `${a} dans le cadre`).toBe(true);
    // Un couloir ne passe sous aucun mur ; une voie ne passe sous aucune pièce ni aucun arbre.
    const solid = list.filter(([a]) => o.rooms.some((r) => r.kind === a) || a === 'bureaux' || a === 'production' || o.sites.some((x) => x.kind === a));
    for (const [a, box] of solid) for (const c of o.galleries) expect(hit(c, box), `couloir / ${a}`).toBe(false);
    const roads = o.floors.filter((z) => ['route', 'parking', 'cour', 'tarmac', 'eau', 'quai'].includes(z.kind));
    for (const [a, box] of [...solid, ...decor]) for (const z of roads) expect(hit(z, box), `${z.kind} / ${a}`).toBe(false);
  });

  it('une pièce achetée agrandit la carte et recadre la vue', () => {
    const key = (s: GameState) => viewKey(sceneOf(s).outside.frames.all);
    expect(key(at('atelier', { investments: ['labo-rd'] }))).not.toBe(key(at('atelier')));
    // D'une semaine à l'autre, rien ne bouge : le zoom choisi par le joueur est gardé.
    expect(key(at('campus', { week: 9 }))).toBe(key(at('campus', { week: 10 })));
  });

  it('les ombres couvrent la vue choisie, et restent plus fines sur le bâtiment que sur la carte', () => {
    for (const id of order) {
      const m = sceneOf(full(id));
      const span = (['all', 'map', 'office', 'factory'] as const).map((view) => {
        const f = frameScene(m.layout, m.outside.frames, view);
        const s = shadowFrame(f);
        // Les coins de l'image, ramenés au sol.
        for (const u of [f.left, f.right]) for (const v of [f.back, f.front]) expect(Math.hypot((v + u) / 2 - s.x, (v - u) / 2 - s.y), `${id} ${view}`).toBeLessThanOrEqual(s.span + 1e-9);
        expect(s.map).toBe(s.span > 20 ? 4096 : 2048);
        return s.span;
      });
      if (m.factory) expect(span[0], id).toBeLessThan(span[1]);
    }
  });

  it('boutons de vue : « Carte » dès qu’un port ou un aéroport est ouvert', () => {
    const labels = (id: LocationId, routes: string[] = []) => viewsOf(at(id, { routes } as Partial<GameState>)).map(([, label]) => label);
    expect(labels('garage')).toEqual([]);
    expect(labels('atelier')).toEqual([]);
    for (const id of ['usine', 'campus'] as const) {
      expect(labels(id)).toEqual(['Ensemble', 'Bureaux', 'Usine']);
      expect(labels(id, ['camion'])).toEqual(['Ensemble', 'Bureaux', 'Usine']);
      expect(labels(id, ['bateau'])).toEqual(['Ensemble', 'Carte', 'Bureaux', 'Usine']);
      expect(labels(id, ['avion'])).toEqual(['Ensemble', 'Carte', 'Bureaux', 'Usine']);
    }
  });

  it('la vue ne quitte pas la carte : on corrige seulement ce qui dépasse', () => {
    const g = { x: -10, y: -8, w: 30, d: 20 };
    expect(stayOnMap(g, 0, 0)).toEqual([0, 0]);
    expect(stayOnMap(g, -14, 5)).toEqual([4, 0]);
    expect(stayOnMap(g, 25, -9)).toEqual([-5, 1]);
    // Le centre de chaque vue proposée est sur la carte : les boutons ne sont jamais corrigés.
    for (const id of order)
      for (const s of [at(id), full(id)])
        for (const focus of ['all', 'map', 'office', 'factory'] as const) {
          const m = sceneOf(s);
          const f = frameScene(m.layout, m.outside.frames, focus);
          const [across, depth] = [(f.left + f.right) / 2, (f.back + f.front) / 2];
          expect(stayOnMap(m.outside.ground, (depth + across) / 2, (depth - across) / 2), `${id} ${focus}`).toEqual([0, 0]);
        }
  });

  it('zoom : on s’approche assez pour qu’une pièce remplisse l’écran', () => {
    // Campus complet, ordinateur puis téléphone : environ 7 cases dans le petit côté.
    expect(zoomRange(25, 1280, 800)).toEqual({ min: 20, max: 800 / 7 });
    expect(zoomRange(8, 375, 700)).toEqual({ min: 6.4, max: 375 / 7 });
    // Un petit lieu garde au moins son zoom d'avant.
    expect(zoomRange(90, 1280, 600).max).toBe(144);
  });
});
