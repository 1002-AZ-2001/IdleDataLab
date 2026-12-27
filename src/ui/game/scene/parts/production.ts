/** Machines de l'usine et du campus (lots 56 et 59) : quelle partie de modèle va où. Pur, sans three.js. */
import { ARMS, PLACE } from '../equipment';
import type { FlowBox, SceneFlow } from '../sceneModel';
import type { MachinePart } from './modelNames';

/** Hauteurs où se posent les cartons, en cases : dessus du tapis roulant et de la table d'emballage. */
export const BELT = 0.385;
export const TABLE = 0.55;

/** Vitesse des cartons, en cases par seconde. */
const BELT_SPEED = 0.6;
/** Robots mobiles : vitesse, et durée d'un quart de tour sur place. */
const ROBOT_SPEED = 0.9;
const TURN = 1;

export interface MachineSpot {
  x: number;
  y: number;
  /** Hauteur, en cases. */
  z: number;
  color: string;
  /** Trajet répété : écart parcouru en `seconds`, avec un départ décalé (0 à 1). */
  path?: { dx: number; dy: number; seconds: number; start: number };
  /** Tour d'un rectangle en `seconds`, avec un départ décalé (0 à 1). */
  loop?: { box: FlowBox; seconds: number; start: number };
}
export interface MachineBatch {
  part: MachinePart;
  spots: MachineSpot[];
}

const WHITE = '#ffffff';
const spot = (x: number, y: number, z = 0, color = WHITE): MachineSpot => ({ x, y, z, color });
const HALF = 0.19; // demi-carton

export function production(f: SceneFlow): MachineBatch[] {
  const { cartons, shipping, owned } = f;
  const has = (id: (typeof owned)[number]) => owned.includes(id);
  const [x0, x1] = f.line;
  const { cms, cabine, jat, cellule, portique, manuel, rayonnage, borne, tour } = PLACE;
  const arms = [
    ...(has('usine-auto') ? ARMS[has('chaine') ? 'long' : 'short'].map((x) => spot(x, 0.16)) : []),
    ...(has('tests') ? [spot(cellule.x + 1.2, cellule.y + 0.45)] : []),
  ];
  const racks = [rayonnage.first, ...(has('entrepots') ? rayonnage.more : [])];
  const lap = (2 * (tour.w + tour.d)) / ROBOT_SPEED + 4 * TURN;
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
  const batches: MachineBatch[] = [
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
    { part: 'camion', spots: shipping ? [spot(f.truck.x, f.truck.y)] : [] },
    { part: 'rayonnage', spots: racks.map(([x, y]) => spot(x, y)) },
    { part: 'poste-manuel', spots: has('usine-auto') ? [] : manuel.at.map((x) => spot(x, manuel.y)) },
    { part: 'machine-pose', spots: has('cms') ? [spot(cms.x, cms.y)] : [] },
    { part: 'cabine', spots: has('qualite') ? [spot(cabine.x, cabine.y)] : [] },
    { part: 'rayon-bacs', spots: has('jat') ? [spot(jat.x, jat.y)] : [] },
    { part: 'petit-train', spots: has('jat') ? [spot(jat.x, jat.y + 0.9)] : [] },
    { part: 'portique-lecture', spots: has('suivi') ? [spot(portique.x, portique.y)] : [] },
    { part: 'cellule', spots: has('tests') ? [spot(cellule.x, cellule.y)] : [] },
    { part: 'robot-mobile', spots: has('autonome') ? [0, 1, 2].map((i) => ({ ...spot(tour.x, tour.y), loop: { box: tour, seconds: lap, start: i / 3 } })) : [] },
    { part: 'borne', spots: has('autonome') ? borne.at.map((x) => spot(x, borne.y)) : [] },
  ];
  return batches.filter((b) => b.spots.length > 0);
}

/** Avancée sur un tour : côté en cours (0 à 3), part parcourue de ce côté, puis part du quart de tour au coin. */
function lapAt({ box, seconds, start }: NonNullable<MachineSpot['loop']>, now: number): [side: number, along: number, turned: number] {
  let t = ((now / seconds + start) % 1) * seconds;
  for (let side = 0; ; side++) {
    const run = (side % 2 ? box.d : box.w) / ROBOT_SPEED;
    if (side === 3 || t < run + TURN) return [side, Math.min(1, t / run), Math.min(1, Math.max(0, (t - run) / TURN))];
    t -= run + TURN;
  }
}

/** Place au sol d'un objet à un moment donné. */
export function spotAt({ x, y, path, loop }: MachineSpot, seconds: number): [number, number] {
  if (loop) {
    const { box } = loop;
    const [side, k] = lapAt(loop, seconds);
    return [
      [box.x + box.w * k, box.y],
      [box.x + box.w, box.y + box.d * k],
      [box.x + box.w * (1 - k), box.y + box.d],
      [box.x, box.y + box.d * (1 - k)],
    ][side] as [number, number];
  }
  if (!path) return [x, y];
  const k = (seconds / path.seconds + path.start) % 1;
  return [x + path.dx * k, y + path.dy * k];
}

/** Orientation d'un objet qui fait le tour, en radians autour de la verticale. */
export function turnAt({ loop }: MachineSpot, seconds: number): number {
  if (!loop) return 0;
  const [side, , turned] = lapAt(loop, seconds);
  return -(side + turned) * (Math.PI / 2);
}
