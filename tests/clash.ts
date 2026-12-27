/** Collisions entre une personne et les modèles Blender, triangle par triangle (lots 64 et 67). */
import { readFileSync } from 'node:fs';
import type { Person } from '../src/ui/game/scene/people';

export type Tri = [number, number, number][];
/** Centre et demi-taille : x, hauteur, y. */
type Box = [number[], number[]];

/** Triangles d'une partie d'un modèle : [x, hauteur, y], en cases. */
export function triangles(file: string, name: string): Tri[] {
  const data = readFileSync(new URL(`../src/ui/game/scene/models/${file}`, import.meta.url));
  const size = data.readUInt32LE(12);
  const g = JSON.parse(data.toString('utf8', 20, 20 + size));
  const p = g.meshes[g.nodes.find((n: { name: string }) => n.name === name).mesh].primitives[0];
  const [pos, idx] = [g.accessors[p.attributes.POSITION], g.accessors[p.indices]];
  const at = (a: { bufferView: number }) => 28 + size + g.bufferViews[a.bufferView].byteOffset;
  const index = (i: number) => (idx.componentType === 5123 ? data.readUInt16LE(at(idx) + i * 2) : data.readUInt32LE(at(idx) + i * 4));
  const vertex = (i: number) => [0, 1, 2].map((k) => data.readFloatLE(at(pos) + (i * 3 + k) * 4)) as [number, number, number];
  return Array.from({ length: idx.count / 3 }, (_, i) => [0, 1, 2].map((k) => vertex(index(i * 3 + k))));
}

export const box = (x0: number, x1: number, h0: number, h1: number, half: number): Box => [[(x0 + x1) / 2, (h0 + h1) / 2, 0], [(x1 - x0) / 2, (h1 - h0) / 2, half]];

/** Le triangle touche-t-il le pavé ? Théorème des axes séparateurs. */
export function touches(t: Tri, [c, e]: Box): boolean {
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

/** Parties du corps qui touchent un décor ; `x` et `y` : place de la personne dans le repère du décor. */
export function clashes(p: Person, room: Tri[], x: number, y: number): number[] {
  const [cos, sin] = [Math.cos(p.turn), Math.sin(p.turn)];
  // Le meuble est ramené dans le repère de la personne.
  const local = room.filter((t) => t.some(([a, , b]) => Math.hypot(a - x, b - y) < 3)).map((t) => t.map(([a, h, b]) => {
    const [dx, dy] = [a - x, b - y];
    return [(dx * cos - dy * sin) / p.scale, (h - p.lift) / p.scale, (dx * sin + dy * cos) / p.scale] as [number, number, number];
  }));
  return (p.pose === 'assis' ? SEATED : STANDING).flatMap((b, i) => (local.some((t) => touches(t, b)) ? [i] : []));
}
