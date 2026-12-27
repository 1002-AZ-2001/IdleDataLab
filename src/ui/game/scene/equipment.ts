/** Achats visibles dans la halle de production (lot 59) : ce qu'ils ajoutent, et où. Pur, sans three.js. */
import type { GameState } from '../../../game/engine';
import type { FlowBox, FlowLayout } from './sceneModel';

/** Améliorations et investissement qui se voient à l'usine, dans l'ordre de leur sortie, avec leur nom lu par un lecteur d'écran. */
export const EQUIPMENT = {
  chaine: 'chaîne longue',
  qualite: 'cabine de mesure',
  entrepots: 'grands rayonnages',
  cms: 'machine de pose',
  jat: 'petit train de bacs',
  conteneurs: 'conteneurs',
  suivi: 'portique de lecture',
  tests: 'cellule de test',
  'usine-auto': 'robots de montage',
  autonome: 'robots mobiles',
} as const;
export type Equipment = keyof typeof EQUIPMENT;

/** Achats faits, même avant l'usine : l'élément est là dès l'arrivée. */
export const equipmentOf = ({ researched, investments }: Pick<GameState, 'researched' | 'investments'>): Equipment[] =>
  (Object.keys(EQUIPMENT) as Equipment[]).filter((id) => researched.includes(`up:${id}`) || investments.includes(id));

/** Places dans la halle, en cases ; la plupart viennent s'ajouter aux postes de `FlowLayout`. */
export const PLACE = {
  /** Machine de pose, à cheval sur le tapis. */
  cms: { x: 9.95, y: 0.1, w: 1.25, d: 1.7 },
  cabine: { x: 3.4, y: 3.2, w: 2.6, d: 2 },
  /** Rayon à bacs au fond, petit train devant. */
  jat: { x: 7, y: 3, w: 5.6, d: 1.5 },
  /** Devant l'emballage : plus au fond, le camion la cacherait. */
  cellule: { x: 14, y: 5.2, w: 2.4, d: 1.8 },
  /** Autour du trajet du carton, entre la table d'emballage et le quai. */
  portique: { x: 17.2, y: 2.2, w: 0.7, d: 2 },
  /** Postes de montage à la main, devant la chaîne. */
  manuel: { at: [8.4, 12.2], y: 1.15, w: 1.1, d: 0.7 },
  /** Un rayonnage dès le départ ; les autres avec les entrepôts : le long du mur, puis trois îlots doubles. */
  rayonnage: { w: 0.7, d: 3.4, first: [0, 2.2], more: [[0, 6.2], ...[4, 7.4, 10.8].flatMap((x) => [[x, 7.6], [x + 0.72, 7.6]])] },
  borne: { at: [2.6, 3.8, 5], y: 12.2, w: 0.8, d: 0.5 },
  /** Trajet des robots mobiles, autour des îlots. */
  tour: { x: 3, y: 5.9, w: 10.4, d: 5.75 },
} satisfies Record<string, FlowBox | object>;

/** Robots de montage le long de la chaîne, courte puis longue ; ils laissent sa place à la machine de pose. */
export const ARMS = { short: [8.5, 9.4, 12, 13.2], long: [3.4, 6, 8.6, 12.6] };

/** Disposition selon les achats : sans la chaîne optimisée, seule la moitié droite du tapis est là. */
export function flowOf(flow: FlowLayout, owned: readonly Equipment[]): FlowLayout {
  if (owned.includes('chaine')) return flow;
  const start = (flow.line[0] + flow.line[1]) / 2;
  return { ...flow, line: [start, flow.line[1]], reception: { ...flow.reception, x: start - 0.2 - flow.reception.w } };
}
