/** Personnages des étages : quelle partie de modèle va où, de quelle couleur, et comment elle bouge. */
import { Matrix4 } from 'three';
import { walkAt, type Person } from '../people';
import type { ModelPart } from './modelNames';

export interface CrowdSpot {
  person: Person;
  /** Côté d'une jambe ou d'un bras ; 0 pour le reste. */
  side: -1 | 0 | 1;
  color: string;
}
export interface CrowdBatch {
  part: ModelPart;
  spots: CrowdSpot[];
}

export function crowd(people: Person[]): CrowdBatch[] {
  const batches = new Map<ModelPart, CrowdSpot[]>();
  const put = (part: ModelPart, person: Person, color: string, sides: CrowdSpot['side'][] = [0]) => {
    const spots = batches.get(part) ?? [];
    spots.push(...sides.map((side) => ({ person, side, color })));
    batches.set(part, spots);
  };
  for (const p of people) {
    const { look } = p;
    if (p.pose === 'assis') {
      put('jambes', p, p.trousers);
      put('bras', p, look.shade);
      put('mains', p, look.skin);
    } else {
      put('jambe', p, p.trousers, [-1, 1]);
      put('bras-long', p, look.shade, [-1, 1]);
      put('main', p, look.skin, [-1, 1]);
    }
    put('buste', p, look.hoodie);
    put('tete', p, look.skin);
    put(`coiffure-${look.cut}`, p, look.hair);
  }
  return [...batches].map(([part, spots]) => ({ part, spots }));
}

/** Une ombre redessine la partie : seuls le buste et les jambes en ont une, les bras et la tête se perdent dans le reste. */
export const castsShadow = (part: ModelPart) => part === 'buste' || part === 'jambes' || part === 'jambe';

/** Milieu d'une personne assise, dans les modèles des postes. */
const SEAT = [1.28, 0.8] as const;
/** Debout, le haut du corps est celui d'une personne assise, plus haut. */
const RISE = 0.4;
/** Hauteurs des articulations : cou et épaules d'une personne assise, hanche, épaule d'un bras debout. */
const JOINT = { neck: 0.95, shoulders: 0.78, hip: 0.86, shoulder: 1.24 };
/** Écart d'une jambe et d'un bras au milieu du corps. */
const APART = { leg: 0.095, arm: 0.235 };
const AHEAD = 0.03;

const isHead = (part: ModelPart) => part === 'tete' || part.startsWith('coiffure-');

const [turn, tilt, step] = [new Matrix4(), new Matrix4(), new Matrix4()];
/** Place d'une partie après `t` secondes ; `null` sans mouvement. Le résultat sert jusqu'à l'appel suivant. */
export function placePart(part: ModelPart, { person: p, side }: CrowdSpot, t: number | null, out = new Matrix4()): Matrix4 {
  const at = t === null ? { x: p.x, turn: p.turn, swing: 0 } : walkAt(p, t);
  out.makeTranslation(at.x, p.lift, p.y).multiply(turn.makeRotationY(at.turn)).multiply(step.makeScale(p.scale, p.scale, p.scale));
  const beat = t === null ? null : t + p.beat;
  if (part === 'jambe' || part === 'bras-long' || part === 'main') {
    const leg = part === 'jambe';
    const [height, apart] = leg ? [JOINT.hip, APART.leg] : [JOINT.shoulder, APART.arm];
    // Un pas : jambes opposées, et chaque bras suit la jambe de l'autre côté. Sur place, les bras bougent à peine.
    const still = !leg && p.pose === 'debout' && beat !== null ? -0.12 + Math.sin(beat * 1.3 + side) * 0.1 : 0;
    const angle = side * at.swing * (leg ? 0.42 : -0.34) + still;
    out.multiply(step.makeTranslation(AHEAD, height, side * apart)).multiply(tilt.makeRotationZ(angle)).multiply(step.makeTranslation(0, -height, 0));
    return out;
  }
  out.multiply(step.makeTranslation(-SEAT[0], p.pose === 'assis' ? 0 : RISE, -SEAT[1]));
  if (beat === null) return out;
  if (isHead(part)) {
    // La tête tourne, s'arrête, puis revient.
    const look = p.pose === 'marche' ? 0 : Math.max(-1, Math.min(1, Math.sin(beat * 0.5) * 1.8)) * 0.4;
    out.multiply(step.makeTranslation(SEAT[0] + AHEAD, JOINT.neck, SEAT[1])).multiply(tilt.makeRotationY(look)).multiply(step.makeTranslation(-SEAT[0] - AHEAD, -JOINT.neck, -SEAT[1]));
  } else if (part === 'bras' || part === 'mains') {
    out.multiply(step.makeTranslation(0, JOINT.shoulders, SEAT[1])).multiply(tilt.makeRotationX(Math.sin(beat * 5) * 0.05)).multiply(step.makeTranslation(0, -JOINT.shoulders, -SEAT[1]));
  }
  return out;
}
