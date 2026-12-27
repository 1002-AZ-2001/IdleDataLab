/** Vie devant l'entreprise (lots 67 et 70) : passants, curieux, visiteurs, livraison et véhicules. Un décor calculé à partir de la partie, sans effet sur le jeu. */
import type { LocationId } from '../../../content/hardware';
import { activeContracts, devProducts, type GameState } from '../../../game/engine';
import { CAR_COLORS, REAL, type SceneFloor, type SceneOutside } from './map';
import { person, type Person } from './people';
import { HAIRS, LAYOUT } from './sceneModel';

export interface Street {
  /** Sur les trottoirs. */
  outdoors: Person[];
  /** Dans la pièce : on ne les voit que si elle est ouverte. */
  indoors: Person[];
  /** Dans le passage dallé de l'usine et du campus : visiteurs, puis employés en pause. */
  visitors: Person[];
  resting: Person[];
  /** Coin arrière gauche de la fourgonnette. */
  van: { x: number; y: number } | null;
  road: Road;
}
export type VehicleKind = 'voiture' | 'camion' | 'semi';
/** Bouts de la rue, milieu de chaque voie, et ce qui y passe. */
export interface Road {
  x0: number;
  x1: number;
  /** Voie du côté de l'entreprise, où l'on roule vers la gauche. */
  near: number;
  far: number;
  /** Secondes entre deux départs. */
  every: number;
  /** Sortes de véhicules, dans l'ordre ; la série recommence. */
  series: VehicleKind[];
}

const [O, S, E, N] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
type Place = [x: number, y: number, turn: number];
/** Curieux devant le seuil, hors du chemin du colis (x de 1,15 à 1,75), dans l'ordre où ils arrivent. */
const CURIOUS: Record<LocationId, number[]> = {
  garage: [2.7, 3.5, 5.5, 6.4],
  atelier: [2.7, 3.5, 5.7, 6.6],
  usine: [2.7, 3.5, 5.7, 6.6, 8.4, 9.3, 10.9],
  campus: [2.7, 3.5, 5.7, 6.6, 8.4, 9.3, 11.6],
};
/** Au garage et à l'atelier, le client regarde l'équipe et le livreur les cartons. */
const PLACES: Record<'garage' | 'atelier', { client: Place; driver: Place }> = {
  garage: { client: [2.95, 2.5, O], driver: [5.15, 4.9, E] },
  atelier: { client: [6.05, 3.4, O], driver: [7.2, 6.5, E] },
};
/** À l'usine et au campus, dans le passage dallé, depuis le coin avant droit des bureaux : les visiteurs côté rue, la pause près du banc. */
const PASSAGE: { visitors: Place[]; resting: Place[] } = {
  visitors: [[3.05, -0.6, E], [3.9, -0.6, O]],
  resting: [[1.95, -3, S], [1.2, -2.85, E], [2.95, -2.7, O]],
};
/** Un curieux de plus à chaque palier de fans. */
const FANS = [50_000, 200_000, 1_000_000, 5_000_000, 20_000_000, 50_000_000];
const DELIVERY = { hoodie: '#2f4858', shade: '#253947' };
/** Devant le seuil pour un curieux, plus loin pour un passant ; en face, derrière les lampadaires (`far`) ou devant (`front`). */
const WALK = { curious: 0.75, near: 1.55, edge: 0.6, gap: 0.8, far: 0.35, front: 0.32 };

const someone = (i: number, x: number, y: number, turn: number, pose: Person['pose']): Person => {
  const p = person('rue', i, x, y, turn, pose);
  // Comme les hauts, les cheveux se suivent dans l'ordre : au hasard, la moitié de la rue était rousse.
  return { ...p, look: { ...p.look, hair: HAIRS[i % HAIRS.length] } };
};
const still = (i: number, [x, y, turn]: Place) => someone(i, x, y, turn, 'debout');
/** `n` passants à la même profondeur, chacun sa part du trottoir : personne ne se croise. */
const walkers = (first: number, n: number, x0: number, x1: number, y: number): Person[] => {
  const part = (x1 - x0 + WALK.gap) / n;
  return Array.from({ length: n }, (_, k) => {
    const [i, from] = [first + k, x0 + k * part];
    const to = from + part - WALK.gap;
    return { ...someone(i, (from + to) / 2, y, i % 2 ? E : O, 'marche'), walk: [from, to] };
  });
};

export function streetOf(s: GameState, { floors, frames }: Pick<SceneOutside, 'floors' | 'frames'>): Street {
  const { w, d } = LAYOUT[s.location];
  const [road, park] = (['route', 'parking'] as const).map((kind) => floors.find((f) => f.kind === kind)!);
  const [far, near] = floors.filter((f) => f.kind === 'trottoir');
  const selling = s.products.some((p) => p.status === 'market');
  const contract = activeContracts(s).length > 0;
  const curious = (first: number) => (selling ? CURIOUS[s.location].slice(0, 1 + FANS.filter((x) => s.fans >= x).length).map((x, i) => still(first + i, [x, d + WALK.curious, N])) : []);
  const way = { x0: road.x, x1: road.x + road.w, near: road.y + road.d / 4, far: road.y + (road.d * 3) / 4 };
  const [behind, before] = [far.y + far.d - WALK.far, far.y + WALK.front];

  if (s.location === 'garage' || s.location === 'atelier') {
    const { client, driver } = PLACES[s.location];
    const indoors = contract ? [still(3, client)] : [];
    if (selling) {
      const p = still(8, driver);
      indoors.push({ ...p, look: { ...p.look, ...DELIVERY } });
    }
    // La dernière place n'est à personne : l'équipe a les autres.
    const { place, fourgonnette } = REAL;
    return {
      outdoors: [
        ...walkers(0, 1, near.x + WALK.edge, near.x + near.w - WALK.edge, d + WALK.near),
        ...walkers(1, 2, far.x + WALK.edge, far.x + far.w - WALK.edge, behind),
        ...curious(4),
      ],
      indoors,
      visitors: [],
      resting: [],
      van: selling ? { x: park.x + park.w - (place.wide + fourgonnette.wide) / 2, y: park.y + (place.long - fourgonnette.long) / 2 } : null,
      road: { ...way, every: 12, series: ['voiture'] },
    };
  }

  // La rue est bien plus longue : les passants marchent là où la vue « Ensemble » les montre.
  const { left, right, front } = frames.all;
  const seen = (f: SceneFloor, y: number): [number, number] => [Math.max(f.x + WALK.edge, left + y), Math.min(f.x + f.w - WALK.edge, right + y, front - y)];
  const at = ([x, y, turn]: Place): Place => [w + x, d + y, turn];
  return {
    outdoors: [
      ...walkers(0, 2, ...seen(near, d + WALK.near), d + WALK.near),
      // Deux de chaque côté des lampadaires.
      ...walkers(2, 2, ...seen(far, behind), behind),
      ...walkers(4, 2, ...seen(far, before), before),
      ...curious(6),
    ],
    indoors: [],
    visitors: contract ? PASSAGE.visitors.map((p, i) => still(13 + i, at(p))) : [],
    resting: PASSAGE.resting.slice(0, devProducts(s).length ? 1 : 3).map((p, i) => still(15 + i, at(p))),
    van: null,
    // Cinq véhicules, un nombre impair : d'une série à l'autre, chaque camion change de sens.
    road: { ...way, every: 8, series: ['voiture', selling ? 'camion' : 'voiture', 'voiture', s.routes.includes('camion') ? 'semi' : 'voiture', 'voiture'] },
  };
}

/** Tous à 4 cases par seconde (16 km/h) : aucun ne rattrape l'autre. Le premier part après 3 secondes. */
const TRAFFIC = { first: 3, speed: 4 };
export interface Moving {
  /** Rang depuis le début : 0 pour le premier véhicule. */
  rank: number;
  kind: VehicleKind;
  /** Milieu du véhicule. */
  x: number;
  y: number;
  /** Vers la droite, sur la voie la plus proche du joueur ; sinon vers la gauche. */
  east: boolean;
  scale: number;
  /** Carrosserie d'une voiture. */
  color: string;
}
/**
 * Véhicules dans la rue après `t` secondes. La rue s'arrête au bord du terrain : ils y grandissent et y rapetissent.
 * `departed` retient la sorte de ceux qui roulent, d'un appel à l'autre : une vente qui commence ne change pas une voiture en camion.
 */
export function traffic({ x0, x1, near, far, every, series }: Road, t: number, departed = new Map<number, VehicleKind>()): Moving[] {
  const length = x1 - x0;
  const list: Moving[] = [];
  const since = t - TRAFFIC.first;
  for (let rank = Math.max(0, Math.floor((since - length / TRAFFIC.speed) / every)); rank * every < since; rank++) {
    const gone = (since - rank * every) * TRAFFIC.speed;
    if (gone >= length) {
      departed.delete(rank);
      continue;
    }
    const kind = departed.get(rank) ?? series[rank % series.length];
    departed.set(rank, kind);
    const { long } = REAL[kind];
    const east = rank % 2 === 1;
    list.push({
      rank,
      kind,
      x: east ? x0 + gone : x1 - gone,
      y: east ? far : near,
      east,
      scale: Math.min(1, (gone * 2) / long, ((length - gone) * 2) / long),
      // Les couleurs se suivent : deux voitures de suite n'ont jamais la même. La première est jaune, celle du fondateur est bleue.
      color: CAR_COLORS[(rank + 2) % CAR_COLORS.length],
    });
  }
  return list;
}
/** Véhicules présents en même temps, au plus. */
export const fleetSize = ({ x0, x1, every }: Road) => Math.ceil((x1 - x0) / TRAFFIC.speed / every);

/** Phrase de la description de la scène, pour les lecteurs d'écran. `open` : la pièce est visible. */
export function streetText({ outdoors, indoors, visitors, resting, van }: Street, open = true): string {
  const passers = outdoors.filter((p) => p.walk).length;
  const curious = outdoors.length - passers;
  const people = [`${passers} passants`, ...(curious ? [`${curious} curieux`] : [])];
  const street = van ? `${people.join(', ')} et la fourgonnette de livraison` : people.join(', ');
  const client = open && indoors.length > (van ? 1 : 0);
  const passage = [...(visitors.length ? [`${visitors.length} visiteurs`] : []), ...(resting.length ? [`${resting.length} employé${resting.length > 1 ? 's' : ''} en pause`] : [])];
  return ` Dans la rue : ${street}.${client ? ' Un client est dans la pièce.' : ''}${passage.length ? ` Dans le passage : ${passage.join(', ')}.` : ''}`;
}
