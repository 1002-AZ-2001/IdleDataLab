import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANNEX_PARTS, CAMPUS_PARTS, COMMON_PARTS, FACTORY_PARTS, MACHINE_PARTS, ROOM_PARTS, STATION_PARTS, TRANSPORT_PARTS } from '../src/ui/game/scene/parts/modelNames';
import { posterSpot } from '../src/ui/game/scene/parts/PosterWall';
import { BELT, TABLE } from '../src/ui/game/scene/parts/production';
import { REAL, ROOMS, type RoomKind } from '../src/ui/game/scene/map';
import { createGame } from '../src/game/engine';
import { LAYOUT, benchWidth, sceneOf } from '../src/ui/game/scene/sceneModel';

/** Modèles fabriqués par tools/blender/modeles.py, lus ici sans three.js. */
const DIR = new URL('../src/ui/game/scene/models/', import.meta.url);
interface Gltf {
  extensionsRequired?: string[];
  images?: unknown[];
  nodes: { name: string; mesh: number; translation?: unknown; rotation?: unknown; scale?: unknown }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[]; bufferView: number }[];
  bufferViews: { byteOffset: number }[];
}
function read(file: string): Gltf {
  const data = readFileSync(new URL(file, DIR));
  expect(data.toString('latin1', 0, 4)).toBe('glTF');
  return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))) as Gltf;
}
function part(g: Gltf, name: string) {
  const node = g.nodes.find((n) => n.name === name)!;
  const p = g.meshes[node.mesh].primitives[0];
  return { node, attributes: p.attributes, triangles: g.accessors[p.indices].count / 3, box: g.accessors[p.attributes.POSITION] };
}

/** Positions des sommets : [x, hauteur, y], en cases. */
function points(file: string, name: string): [number, number, number][] {
  const g = read(file);
  const { box } = part(g, name);
  const data = readFileSync(new URL(file, DIR));
  const at = 28 + data.readUInt32LE(12) + g.bufferViews[box.bufferView].byteOffset;
  const f = (i: number) => data.readFloatLE(at + i * 4);
  return Array.from({ length: box.count }, (_, i) => [f(i * 3), f(i * 3 + 1), f(i * 3 + 2)]);
}

describe('modèles 3D', () => {
  it('pèsent 20 Mo au plus, ensemble', () => {
    const files = ['postes.glb', 'atelier.glb', 'garage.glb', 'usine.glb', 'campus.glb', 'machines.glb', 'annexes.glb', 'transports.glb'];
    for (const f of files) expect(existsSync(new URL(f, DIR)), f).toBe(true);
    expect(files.reduce((n, f) => n + statSync(new URL(f, DIR)).size, 0)).toBeLessThanOrEqual(20_000_000);
  });

  it.each([
    ['postes.glb', [...STATION_PARTS, ...COMMON_PARTS]],
    ['atelier.glb', ROOM_PARTS],
    ['garage.glb', ROOM_PARTS],
    ['usine.glb', FACTORY_PARTS],
    ['campus.glb', CAMPUS_PARTS],
    ['machines.glb', MACHINE_PARTS],
    ['annexes.glb', ANNEX_PARTS],
    ['transports.glb', TRANSPORT_PARTS],
  ] as const)('%s : parties attendues, colorées, sans texture ni décodeur', (file, names) => {
    const g = read(file);
    expect(g.nodes.map((n) => n.name).sort()).toEqual([...names].sort());
    // Meshopt et Draco utilisent WebAssembly, que l'application bloque.
    expect(g.extensionsRequired ?? []).toEqual(['KHR_mesh_quantization']);
    expect(g.images ?? []).toEqual([]);
    for (const name of names) {
      const p = part(g, name);
      expect(Object.keys(p.attributes).sort(), name).toEqual(['COLOR_0', 'NORMAL', 'POSITION']);
      // Les parties sont répétées par leur géométrie seule : un déplacement du nœud serait perdu.
      expect([p.node.translation, p.node.rotation, p.node.scale], name).toEqual([undefined, undefined, undefined]);
      expect(p.triangles, name).toBeGreaterThan(0);
    }
  });

  it('le mobilier tient dans la place d’un poste (0,95 × 1,6 case)', () => {
    const g = read('postes.glb');
    for (const name of ['plateau', 'pieds', 'caisson', 'dessin', 'labo', 'soudure', 'tel-cadran', 'tel-touches', 'tel-smartphone', 'dossier']) {
      const { box } = part(g, name);
      expect(box.min![0], name).toBeGreaterThanOrEqual(-0.01);
      expect(box.max![0], name).toBeLessThanOrEqual(0.96);
      expect(box.min![2], name).toBeGreaterThanOrEqual(-0.01);
      expect(box.max![2], name).toBeLessThanOrEqual(1.61);
      expect(box.min![1], name).toBeGreaterThanOrEqual(-0.001);
    }
  });

  it('un personnage et sa chaise : 6 000 triangles au plus ; campus complet : 250 000', () => {
    const g = read('postes.glb');
    const t = (...names: string[]) => names.reduce((n, x) => n + part(g, x).triangles, 0);
    const hair = Math.max(t('coiffure-0'), t('coiffure-1'), t('coiffure-2'));
    const person = t('assise', 'buste', 'bras', 'mains', 'tete') + hair;
    expect(person).toBeLessThanOrEqual(6_000);
    const screen = Math.max(...(['vert', 'couleur', 'plat'] as const).map((e) => t(`ecran-${e}`, `dalle-${e}`)));
    const tool = Math.max(t('dessin') + screen, t('soudure', 'dalle-scope') + screen, t('labo'));
    expect(17 * (person + t('plateau', 'pieds', 'caisson') + tool)).toBeLessThanOrEqual(250_000);
  });

  it('les mains atteignent le clavier à toutes les époques', () => {
    const g = read('postes.glb');
    const hands = part(g, 'mains').box;
    for (const era of ['vert', 'couleur', 'plat']) {
      const screen = part(g, `ecran-${era}`).box;
      expect(hands.min![0], era).toBeLessThan(screen.max![0]);
      expect(hands.min![0], era).toBeGreaterThan(screen.max![0] - 0.25);
    }
    expect(hands.min![1]).toBeGreaterThan(0.567);
  });

  it('l’établi garde la hauteur où se posent les prototypes (34 pixels)', () => {
    for (const [file, id] of [['postes.glb', 'atelier'], ['campus.glb', 'campus']] as const) {
      const { box } = part(read(file), 'etabli');
      expect(box.max![1], file).toBeCloseTo(34 / 60, 2);
      expect(box.max![0], file).toBeCloseTo(benchWidth(LAYOUT[id]), 1);
      expect(box.max![2], file).toBeCloseTo(1.1, 1);
    }
  });

  it('la voiture a la taille d’une vraie, posée au sol, en 2 500 triangles au plus', () => {
    const g = read('postes.glb');
    const parts = [part(g, 'voiture-caisse'), part(g, 'voiture-details')];
    const low = (i: number) => Math.min(...parts.map((p) => p.box.min![i]));
    const high = (i: number) => Math.max(...parts.map((p) => p.box.max![i]));
    for (const [axis, size] of [[0, REAL.voiture.wide], [2, REAL.voiture.long]] as const) {
      expect(low(axis)).toBeCloseTo(0, 1);
      expect(high(axis)).toBeCloseTo(size, 1);
    }
    expect(low(1)).toBeGreaterThanOrEqual(-0.001);
    expect(low(1)).toBeLessThan(0.02);
    // 1,41 m de haut.
    expect(high(1)).toBeCloseTo(1.28, 1);
    expect(parts[0].triangles + parts[1].triangles).toBeLessThanOrEqual(2_500);
  });

  it('semi, conteneur, péniche, portique, avion et mât : à l’échelle, 40 000 triangles au plus ensemble', () => {
    const g = read('transports.glb');
    const { semi, conteneur: c, peniche, avion } = REAL;
    // Largeur en x, profondeur en y, hauteur au plus, en cases.
    for (const [name, w, d, h] of [
      ['semi', semi.long, semi.wide, 3.65], ['conteneur', c.long, c.wide, 2.4], ['conteneur-long', c.wide, c.long, 2.4],
      ['peniche', peniche.wide, peniche.long, 2.5], ['avion', avion.long, avion.wide, 7.05],
    ] as const) {
      const { box } = part(g, name);
      for (const [axis, size] of [[0, w], [2, d]] as const) {
        expect(box.min![axis], name).toBeGreaterThan(-0.06);
        expect(box.min![axis], name).toBeLessThan(0.06);
        expect(box.max![axis], name).toBeGreaterThan(size - 0.08);
        expect(box.max![axis], name).toBeLessThan(size + 0.06);
      }
      expect(box.max![1], name).toBeLessThanOrEqual(h);
      expect(box.max![1], name).toBeGreaterThan(h - 0.3);
    }
    for (const name of ['semi', 'conteneur', 'conteneur-long', 'portique', 'avion', 'mat']) {
      expect(part(g, name).box.min![1], name).toBeGreaterThanOrEqual(-0.001);
      expect(part(g, name).box.min![1], name).toBeLessThan(0.02);
    }
    expect(TRANSPORT_PARTS.reduce((n, name) => n + part(g, name).triangles, 0)).toBeLessThanOrEqual(40_000);
  });

  it('les conteneurs de la péniche sont posés sur elle, et le portique passe au-dessus', () => {
    const g = read('transports.glb');
    const v = sceneOf({ ...createGame(), location: 'campus', routes: ['bateau'] }).outside.vehicles;
    const barge = v.find((x) => x.part === 'peniche')!;
    const stack = v.filter((x) => x.part === 'conteneur-long');
    expect(stack.length).toBeGreaterThan(0);
    for (const c of stack) {
      expect(c.x >= barge.x && c.x + c.w <= barge.x + barge.w && c.y >= barge.y && c.y + c.d <= barge.y + barge.d).toBe(true);
      const deck = points('transports.glb', 'peniche').filter(([x, , y]) => x + barge.x > c.x && x + barge.x < c.x + c.w && y + barge.y > c.y && y + barge.y < c.y + c.d);
      expect(Math.max(...deck.map(([, h]) => h))).toBeCloseTo(c.z!, 1);
      expect(c.z! + 2.4).toBeLessThan(6.7);
    }
    expect(v.find((x) => x.part === 'portique')!.x + part(g, 'portique').box.min![0]).toBeLessThan(barge.x);
  });

  it.each([
    ['garage.glb', 'piece', 7, 6, 45_000],
    ['atelier.glb', 'piece', 9, 7, 45_000],
    ['usine.glb', 'piece', 12, 9, 45_000],
    ['usine.glb', 'production', 20, 13, 30_000],
    ['campus.glb', 'piece', 14, 11, 45_000],
    ['campus.glb', 'production', 20, 13, 30_000],
  ])('%s, %s : %i × %i cases', (file, name, w, d, triangles) => {
    const { box, triangles: n } = part(read(file), name);
    expect(n).toBeLessThanOrEqual(triangles);
    // Murs de 0,25 case et corniche en dehors ; rien ne dépasse devant ni à droite.
    expect(box.min![0]).toBeCloseTo(-0.27, 1);
    expect(box.min![2]).toBeCloseTo(-0.27, 1);
    expect(box.max![0]).toBeCloseTo(w, 1);
    expect(box.max![2]).toBeCloseTo(d, 1);
  });

  it.each(['garage', 'atelier', 'usine', 'campus'] as const)('%s : le décor laisse libres les postes, l’établi et les affiches', (id) => {
    const L = LAYOUT[id];
    const all = points(`${id}.glb`, 'piece');
    const inside = (x: number, y: number, w: number, d: number, low: number, high: number) =>
      all.filter(([a, h, b]) => a > x + 0.01 && a < x + w - 0.01 && b > y + 0.01 && b < y + d - 0.01 && h > low && h < high);
    // Les tapis restent sous les pieds : moins de 0,03 case.
    for (const [x, y] of [[0.25, 1.8], ...L.seats]) expect(inside(x, y, 1.75, 1.6, 0.03, 3), `poste ${x} ${y}`).toEqual([]);
    expect(inside(L.bench[0], L.bench[1], benchWidth(L), 1.1, 0.03, 3), 'établi').toEqual([]);
    for (const i of [0, 1, 2]) {
      const s = posterSpot(i, L.line);
      expect(inside(s.x, 0.05, 1.3, 1, s.z / 60, 3), `affiche ${i}`).toEqual([]);
    }
  });

  it.each(['usine', 'campus'] as const)('%s : la halle laisse libres la chaîne, les tables et le quai', (id) => {
    const f = LAYOUT[id].flow!;
    const all = points(`${id}.glb`, 'production');
    for (const b of [{ x: f.line[0] - 0.2, y: 0.12, w: f.line[1] - f.line[0] + 0.4, d: 1.1 }, f.reception, f.test, f.packing, f.dock]) {
      const inside = all.filter(([x, h, y]) => x > b.x + 0.01 && x < b.x + b.w - 0.01 && y > b.y + 0.12 && y < b.y + b.d - 0.01 && h > 0.03);
      expect(inside, JSON.stringify(b)).toEqual([]);
    }
  });

  it.each(Object.keys(ROOMS) as RoomKind[])('pièce annexe %s : à ses dimensions, en 12 000 triangles au plus', (kind) => {
    const { box, triangles } = part(read('annexes.glb'), kind);
    const { w, d, h } = ROOMS[kind];
    expect(triangles).toBeLessThanOrEqual(12_000);
    expect(box.max![1]).toBeCloseTo(h / 60, 0);
    expect(box.max![1]).toBeLessThanOrEqual(h / 60 + 0.1);
    for (const [axis, size] of [[0, w], [2, d]] as const) {
      expect(box.min![axis]).toBeGreaterThanOrEqual(-0.31);
      expect(box.max![axis]).toBeCloseTo(size, 1);
    }
  });

  it('toutes les annexes : 90 000 triangles au plus ; dalle, arbre, banc, plante et lampadaire à leur taille', () => {
    const g = read('annexes.glb');
    expect(ANNEX_PARTS.reduce((n, name) => n + part(g, name).triangles, 0)).toBeLessThanOrEqual(90_000);
    const box = (name: string) => part(g, name).box;
    // Une dalle d'une case, étirée par le jeu.
    expect([box('dalle').min![0], box('dalle').max![0], box('dalle').max![2]]).toEqual([expect.closeTo(0, 1), expect.closeTo(1, 1), expect.closeTo(1, 1)]);
    expect(box('dalle').max![1]).toBeLessThan(0.03);
    expect(Math.max(box('plante').max![0], -box('plante').min![0])).toBeLessThanOrEqual(0.5);
    expect(Math.max(box('arbre').max![0], -box('arbre').min![0])).toBeLessThanOrEqual(0.9);
    expect([box('banc').max![0], box('banc').max![2]]).toEqual([expect.closeTo(1.3, 1), expect.closeTo(0.42, 1)]);
    for (const name of ['dalle', 'arbre', 'banc', 'plante', 'lampadaire']) expect(box(name).min![1], name).toBeGreaterThanOrEqual(-0.001);
  });

  it('les machines tiennent dans leurs places, à l’usine et au campus', () => {
    const g = read('machines.glb');
    for (const { flow } of [LAYOUT.usine, LAYOUT.campus]) {
      const f = flow!;
      for (const [name, w, d, margin] of [
        ['tapis', 1, 0.8, 0.01], ['palettes', f.reception.w, f.reception.d, 0.01], ['banc-test', f.test.w, f.test.d, 0.01],
        ['emballage', f.packing.w, f.packing.d, 0.01], ['quai', f.dock.w, f.dock.d, 0.2], ['camion', f.truck.w, f.truck.d, 0.05],
      ] as const) {
        const { box } = part(g, name);
        expect(Math.min(box.min![0], box.min![2]), name).toBeGreaterThanOrEqual(-margin);
        expect(box.max![0], name).toBeLessThanOrEqual(w + margin);
        expect(box.max![2], name).toBeLessThanOrEqual(d + margin);
        expect(box.min![1], name).toBeGreaterThanOrEqual(-0.001);
        expect(box.min![1], name).toBeLessThan(0.02);
      }
    }
  });

  it('un carton passe sous la pince des robots, posé sur le tapis', () => {
    const g = read('machines.glb');
    const belt = part(g, 'tapis').box.max![1];
    const claw = Math.min(...points('machines.glb', 'robot-bras').filter(([, , y]) => y > 0.3).map(([, h]) => h));
    expect(belt).toBeCloseTo(BELT, 1);
    expect(BELT + part(g, 'carton').box.max![1]).toBeLessThan(claw);
    // La table d'emballage : son dessus à la bonne hauteur, et rien à la place des cartons prêts.
    const table = points('machines.glb', 'emballage');
    expect(table.some(([, h]) => Math.abs(h - TABLE) < 0.001)).toBe(true);
    expect(table.filter(([, h, y]) => h > TABLE + 0.001 && y < 0.65)).toEqual([]);
  });

  it('toutes les machines, quatre robots et le camion : 17 000 triangles au plus', () => {
    const g = read('machines.glb');
    const t = (name: string, n = 1) => part(g, name).triangles * n;
    const sum = t('tapis', 12) + t('tapis-bout', 2) + t('robot-socle', 4) + t('robot-bras', 4) + t('carton', 7) + t('palettes') + t('banc-test') + t('voyant') + t('emballage') + t('quai') + t('camion');
    expect(sum).toBeLessThanOrEqual(17_000);
  });
});
