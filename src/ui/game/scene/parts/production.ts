/** Machines de l'usine et du campus (lot 56) : quelle partie de modèle va où. Pur, sans three.js. */
import type { FlowLayout, SceneFlow } from '../sceneModel';
import type { MachinePart } from './modelNames';

/** Hauteurs où se posent les cartons, en cases : dessus du tapis roulant et de la table d'emballage. */
export const BELT = 0.385;
export const TABLE = 0.55;

/** Vitesse des cartons, en cases par seconde. */
const BELT_SPEED = 0.6;

export interface MachineSpot {
  x: number;
  y: number;
  /** Hauteur, en cases. */
  z: number;
  color: string;
  /** Trajet répété : écart parcouru en `seconds`, avec un départ décalé (0 à 1). */
  path?: { dx: number; dy: number; seconds: number; start: number };
}
export interface MachineBatch {
  part: MachinePart;
  spots: MachineSpot[];
}
export interface ProductionState extends Pick<SceneFlow, 'cartons' | 'shipping'> {
  /** Usine automatisée : deux robots de plus. */
  robots: boolean;
}

const WHITE = '#ffffff';
const spot = (x: number, y: number, z = 0, color = WHITE): MachineSpot => ({ x, y, z, color });
const HALF = 0.19; // demi-carton

export function production(f: FlowLayout, { cartons, shipping, robots }: ProductionState): MachineBatch[] {
  const [x0, x1] = f.line;
  const arms = (robots ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.66]).map((k) => spot(x0 + (x1 - x0) * k, 0.16));
  const run = x1 - x0 - 2 * HALF - 0.1;
  const boxes: MachineSpot[] = [
    ...[0, 1, 2].map((i) => ({ ...spot(x0 + HALF + 0.05, 0.7, BELT), path: { dx: run, dy: 0, seconds: run / BELT_SPEED, start: i / 3 } })),
    ...Array.from({ length: cartons }, (_, i) => spot(f.packing.x + 0.27 + i * 0.43, f.packing.y + 0.4, TABLE)),
  ];
  if (shipping) {
    // De la table d'emballage au camion, au sol.
    const from = spot(f.packing.x + f.packing.w / 2, f.packing.y + f.packing.d + 0.3);
    boxes.push({ ...from, path: { dx: f.truck.x + 0.2 - from.x, dy: f.dock.y + f.dock.d / 2 - from.y, seconds: 4, start: 0 } });
  }
  return [
    { part: 'tapis', spots: Array.from({ length: x1 - x0 }, (_, i) => spot(x0 + i, 0.3)) },
    { part: 'tapis-bout', spots: [spot(x0, 0.3), spot(x1, 0.3)] },
    { part: 'robot-socle', spots: arms },
    { part: 'robot-bras', spots: arms },
    { part: 'carton', spots: boxes },
    { part: 'palettes', spots: [spot(f.reception.x, f.reception.y)] },
    { part: 'banc-test', spots: [spot(f.test.x, f.test.y)] },
    { part: 'voyant', spots: [spot(f.test.x, f.test.y, 0, shipping ? '#3ddc84' : '#c8443a')] },
    { part: 'emballage', spots: [spot(f.packing.x, f.packing.y)] },
    { part: 'quai', spots: [spot(f.dock.x, f.dock.y)] },
    ...(shipping ? [{ part: 'camion' as const, spots: [spot(f.truck.x, f.truck.y)] }] : []),
  ];
}

/** Place au sol d'un objet à un moment donné. */
export function spotAt({ x, y, path }: MachineSpot, seconds: number): [number, number] {
  if (!path) return [x, y];
  const k = (seconds / path.seconds + path.start) % 1;
  return [x + path.dx * k, y + path.dy * k];
}
