import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANNEX_PARTS, CAMPUS_PARTS, COMMON_PARTS, FACTORY_PARTS, MACHINE_PARTS, ROOM_PARTS, STATION_PARTS } from '../src/ui/game/scene/parts/modelNames';
import { posterSpot } from '../src/ui/game/scene/parts/PosterWall';
import { BELT, TABLE } from '../src/ui/game/scene/parts/production';
import { ROOMS, type RoomKind } from '../src/ui/game/scene/map';
import { LAYOUT, benchWidth } from '../src/ui/game/scene/sceneModel';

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
    const files = ['postes.glb', 'atelier.glb', 'garage.glb', 'usine.glb', 'campus.glb', 'machines.glb', 'annexes.glb'];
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

  it('la voiture tient dans sa place (0,9 × 1,5 case), posée au sol, en 2 500 triangles au plus', () => {
    const g = read('postes.glb');
    const parts = [part(g, 'voiture-caisse'), part(g, 'voiture-details')];
    const low = (i: number) => Math.min(...parts.map((p) => p.box.min![i]));
    const high = (i: number) => Math.max(...parts.map((p) => p.box.max![i]));
    expect(low(0)).toBeGreaterThanOrEqual(-0.05);
    expect(high(0)).toBeLessThanOrEqual(0.95);
    expect(low(2)).toBeGreaterThanOrEqual(-0.01);
    expect(high(2)).toBeLessThanOrEqual(1.51);
    expect(low(1)).toBeGreaterThanOrEqual(-0.001);
    expect(low(1)).toBeLessThan(0.02);
    expect(parts[0].triangles + parts[1].triangles).toBeLessThanOrEqual(2_500);
  });

  it.each([
    ['garage.glb', 'piece', 7, 6, 45_000],
    ['atelier.glb', 'piece', 9, 7, 45_000],
    ['usine.glb', 'piece', 12, 9, 45_000],
    ['usine.glb', 'production', 8, 6, 20_000],
    ['campus.glb', 'piece', 14, 11, 45_000],
    ['campus.glb', 'production', 9, 7, 20_000],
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

  it('toutes les annexes : 80 000 triangles au plus ; allée, arbre, banc et lampadaire à leur taille', () => {
    const g = read('annexes.glb');
    expect(ANNEX_PARTS.reduce((n, name) => n + part(g, name).triangles, 0)).toBeLessThanOrEqual(80_000);
    const box = (name: string) => part(g, name).box;
    expect(box('allee').max![0]).toBeLessThanOrEqual(1.6);
    expect(box('allee').max![1]).toBeLessThan(0.03);
    expect(Math.max(box('arbre').max![0], -box('arbre').min![0])).toBeLessThanOrEqual(0.9);
    expect([box('banc').max![0], box('banc').max![2]]).toEqual([expect.closeTo(1.3, 1), expect.closeTo(0.42, 1)]);
    for (const name of ['allee', 'arbre', 'banc', 'lampadaire']) expect(box(name).min![1], name).toBeGreaterThanOrEqual(-0.001);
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

  it('toutes les machines, quatre robots et le camion : 15 000 triangles au plus', () => {
    const g = read('machines.glb');
    const t = (name: string, n = 1) => part(g, name).triangles * n;
    const sum = t('tapis', 5) + t('tapis-bout', 2) + t('robot-socle', 4) + t('robot-bras', 4) + t('carton', 7) + t('palettes') + t('banc-test') + t('voyant') + t('emballage') + t('quai') + t('camion');
    expect(sum).toBeLessThanOrEqual(15_000);
  });
});
