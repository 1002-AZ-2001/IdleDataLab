import { describe, expect, it } from 'vitest';
import { INVESTMENTS, MEGAPROJECTS } from '../src/content/career';
import { LOCATIONS, type LocationId } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { createGame, type GameState } from '../src/game/engine';
import { LIFT, frameScene, shadowFrame, stayOnMap, viewKey, zoomRange } from '../src/ui/game/scene/map';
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
    subsidiaries: COMPANIES.map((c) => ({ company: c.id, week: 1, price: 1 })),
    staff: Array.from({ length: 16 }, (_, i) => ({ ...worker, id: `e${i}`, name: `Nom${i}` })),
  } as unknown as Partial<GameState>);
};
const kinds = (s: GameState) => sceneOf(s).outside.rooms.map((r) => r.kind).sort();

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
    expect(sceneOf(at('usine', { investments: ['usine-auto'] })).outside.robots).toBe(true);
  });

  it('la description pour lecteur d’écran cite les pièces', () => {
    expect(sceneOf(at('atelier')).desc).not.toContain('Autour');
    expect(sceneOf(at('usine', { investments: ['musee', 'siege'] })).desc).toContain('Autour : musée de l’informatique, siège.');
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
      ...o.vehicles.map((v): [string, Box] => [v.kind, v]),
      ...o.cars.map((c, i): [string, Box] => [`voiture ${i}`, c]),
      ...o.flags.map((f): [string, Box] => [f.company, { x: f.x, y: f.y, w: 0.1, d: 0.1 }]),
      ...o.decor.filter((p) => p.part !== 'allee').map((p, i): [string, Box] => [`${p.part} ${i}`, p.part === 'banc' ? { ...p, w: 1.3, d: 0.45 } : { x: p.x - 0.3, y: p.y - 0.3, w: 0.6, d: 0.6 }]),
    ];
    if (m.factory && m.flow) {
      list.push(['production', wall(m.factory)]);
      list.push(['camion', { ...m.flow.truck, x: m.flow.truck.x + m.factory.x, y: m.flow.truck.y + m.factory.y }]);
    }
    const g = o.ground;
    const f = frameScene(m.layout, m.view, 'all');
    list.forEach(([a, box], i) => {
      list.slice(i + 1).forEach(([b, other]) => expect(hit(box, other), `${a} / ${b}`).toBe(false));
      expect(box.x >= g.x && box.y >= g.y && box.x + box.w <= g.x + g.w && box.y + box.d <= g.y + g.d, `${a} sur le terrain`).toBe(true);
      const { x, y, w, d, h = 0 } = box;
      expect(x - y - d >= f.left && x + w - y <= f.right && x + w + y + d <= f.front && x + y - (h / 60) * LIFT >= f.back, `${a} dans le cadre`).toBe(true);
    });
    // Une allée longe les pièces sans passer sous un mur.
    const tiles = o.decor.filter((p) => p.part === 'allee').map((p) => ({ x: p.x, y: p.y, w: 1.6, d: 1.6 }));
    expect(tiles.length).toBeGreaterThan(3);
    for (const t of tiles) for (const [a, box] of list) if (!/arbre|banc|lampadaire/.test(a)) expect(hit(t, box), `allée / ${a}`).toBe(false);
  });

  it('une pièce achetée agrandit la carte ; sans annexe, le cadre reste celui d’avant', () => {
    const old = { garage: [-12.2, 13.4], atelier: [-13.2, 15.4], usine: [-15.2, 31.6] } as const;
    for (const id of ['garage', 'atelier', 'usine'] as const) {
      const f = frameScene(sceneOf(at(id)).layout, sceneOf(at(id)).view, 'all');
      expect([f.left, f.right], id).toEqual([expect.closeTo(old[id][0]), expect.closeTo(old[id][1])]);
    }
    expect(viewKey(sceneOf(at('atelier', { investments: ['labo-rd'] })).view)).not.toBe(viewKey(sceneOf(at('atelier')).view));
  });

  it('les ombres couvrent tout le terrain, plus finement sur une grande carte', () => {
    for (const id of order) {
      const { ground: g } = sceneOf(full(id)).outside;
      const s = shadowFrame(g);
      for (const x of [g.x, g.x + g.w]) for (const y of [g.y, g.y + g.d]) expect(Math.hypot(x - s.x, y - s.y), id).toBeLessThanOrEqual(s.span + 1e-9);
      expect(s.map).toBe(s.span > 20 ? 4096 : 2048);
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
        for (const focus of ['all', 'office', 'factory'] as const) {
          const m = sceneOf(s);
          const f = frameScene(m.layout, m.view, focus);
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
