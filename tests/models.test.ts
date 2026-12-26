import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMON_PARTS, ROOM_PARTS, STATION_PARTS } from '../src/ui/game/scene/parts/modelNames';

/** Modèles fabriqués par tools/blender/modeles.py, lus ici sans three.js. */
const DIR = new URL('../src/ui/game/scene/models/', import.meta.url);
interface Gltf {
  extensionsRequired?: string[];
  images?: unknown[];
  nodes: { name: string; mesh: number; translation?: unknown; rotation?: unknown; scale?: unknown }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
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

describe('modèles 3D', () => {
  it('pèsent 3 Mo au plus, ensemble', () => {
    const files = ['postes.glb', 'atelier.glb', 'garage.glb'];
    for (const f of files) expect(existsSync(new URL(f, DIR)), f).toBe(true);
    expect(files.reduce((n, f) => n + statSync(new URL(f, DIR)).size, 0)).toBeLessThanOrEqual(3_000_000);
  });

  it.each([
    ['postes.glb', [...STATION_PARTS, ...COMMON_PARTS]],
    ['atelier.glb', ROOM_PARTS],
    ['garage.glb', ROOM_PARTS],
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
    expect(part(read('postes.glb'), 'etabli').box.max![1]).toBeCloseTo(34 / 60, 2);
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
    ['garage.glb', 7, 6, 45_000],
    ['atelier.glb', 9, 7, 45_000],
  ])('%s : pièce de %i × %i cases', (file, w, d, triangles) => {
    const { box, triangles: n } = part(read(file), 'piece');
    expect(n).toBeLessThanOrEqual(triangles);
    // Murs de 0,25 case et corniche en dehors ; rien ne dépasse devant ni à droite.
    expect(box.min![0]).toBeCloseTo(-0.27, 1);
    expect(box.min![2]).toBeCloseTo(-0.27, 1);
    expect(box.max![0]).toBeCloseTo(w, 1);
    expect(box.max![2]).toBeCloseTo(d, 1);
  });
});
