/** Vie devant le garage et l'atelier (lot 67) : passants, client, curieux, livraison et voitures. Un décor calculé à partir de la partie, sans effet sur le jeu. */
import { activeContracts, type GameState } from '../../../game/engine';
import { CAR_COLORS, REAL, type SceneOutside } from './map';
import { person, type Person } from './people';
import { HAIRS, LAYOUT } from './sceneModel';

export interface Street {
  /** Sur les trottoirs. */
  outdoors: Person[];
  /** Dans la pièce : on ne les voit que si elle est ouverte. */
  indoors: Person[];
  /** Coin arrière gauche de la fourgonnette. */
  van: { x: number; y: number } | null;
  road: Road;
}
/** Bouts de la rue, et milieu de chaque voie. */
export interface Road {
  x0: number;
  x1: number;
  /** Voie du côté de l'entreprise, où l'on roule vers la gauche. */
  near: number;
  far: number;
}

const [O, E, N] = [0, Math.PI, -Math.PI / 2];
type Place = [x: number, y: number, turn: number];
/** Le client regarde l'équipe, le livreur les cartons. Les curieux se tiennent devant le seuil, hors du chemin du colis (x de 1,15 à 1,75). */
const PLACES: Record<'garage' | 'atelier', { client: Place; driver: Place; curious: number[] }> = {
  garage: { client: [2.95, 2.5, O], driver: [5.15, 4.9, E], curious: [2.7, 3.5, 5.5, 6.4] },
  atelier: { client: [6.05, 3.4, O], driver: [7.2, 6.5, E], curious: [2.7, 3.5, 5.7, 6.6] },
};
/** Un curieux de plus à chaque palier de fans. */
const FANS = [50_000, 200_000, 1_000_000];
const DELIVERY = { hoodie: '#2f4858', shade: '#253947' };
/** Devant le seuil pour un curieux, plus loin pour un passant ; en face, derrière les lampadaires. */
const WALK = { curious: 0.75, near: 1.55, edge: 0.6, gap: 0.8, far: 0.35 };

export function streetOf(s: GameState, { floors }: Pick<SceneOutside, 'floors'>): Street | null {
  if (s.location !== 'garage' && s.location !== 'atelier') return null;
  const { d } = LAYOUT[s.location];
  const { client, driver, curious } = PLACES[s.location];
  const [road, park] = (['route', 'parking'] as const).map((kind) => floors.find((f) => f.kind === kind)!);
  const [far, near] = floors.filter((f) => f.kind === 'trottoir');
  const someone = (i: number, x: number, y: number, turn: number, pose: Person['pose']): Person => {
    const p = person('rue', i, x, y, turn, pose);
    // Comme les hauts, les cheveux se suivent dans l'ordre : au hasard, la moitié de la rue était rousse.
    return { ...p, look: { ...p.look, hair: HAIRS[i % HAIRS.length] } };
  };
  const still = (i: number, x: number, y: number, turn: number) => someone(i, x, y, turn, 'debout');
  const walker = (i: number, x0: number, x1: number, y: number): Person => ({ ...someone(i, (x0 + x1) / 2, y, i % 2 ? E : O, 'marche'), walk: [x0, x1] });

  const middle = far.x + far.w / 2;
  const outdoors: Person[] = [
    walker(0, near.x + WALK.edge, near.x + near.w - WALK.edge, d + WALK.near),
    // Chacun sa moitié de trottoir : personne ne se croise.
    walker(1, far.x + WALK.edge, middle - WALK.gap / 2, far.y + far.d - WALK.far),
    walker(2, middle + WALK.gap / 2, far.x + far.w - WALK.edge, far.y + far.d - WALK.far),
  ];
  const indoors: Person[] = [];
  if (activeContracts(s).length) indoors.push(still(3, ...client));
  const selling = s.products.some((p) => p.status === 'market');
  if (selling) {
    const n = 1 + FANS.filter((x) => s.fans >= x).length;
    outdoors.push(...curious.slice(0, n).map((x, i) => still(4 + i, x, d + WALK.curious, N)));
    const p = still(8, ...driver);
    indoors.push({ ...p, look: { ...p.look, ...DELIVERY } });
  }
  // La dernière place n'est à personne : l'équipe a les autres.
  const { place, fourgonnette } = REAL;
  const van = selling ? { x: park.x + park.w - (place.wide + fourgonnette.wide) / 2, y: park.y + (place.long - fourgonnette.long) / 2 } : null;
  return { outdoors, indoors, van, road: { x0: road.x, x1: road.x + road.w, near: road.y + road.d / 4, far: road.y + (road.d * 3) / 4 } };
}

/** Une voiture toutes les 12 secondes, à 4 cases par seconde (16 km/h) ; la première après 3 secondes. */
const TRAFFIC = { every: 12, first: 3, speed: 4 };
export interface PassingCar {
  /** Milieu de la voiture. */
  x: number;
  y: number;
  turn: number;
  scale: number;
  color: string;
}
/** Voiture dans la rue après `t` secondes. La rue s'arrête au bord du terrain : elle y grandit et y rapetisse. */
export function passing({ x0, x1, near, far }: Road, t: number): PassingCar | null {
  const k = Math.floor((t - TRAFFIC.first) / TRAFFIC.every);
  const gone = (t - TRAFFIC.first - k * TRAFFIC.every) * TRAFFIC.speed;
  const { long } = REAL.voiture;
  const length = x1 - x0;
  if (k < 0 || gone <= 0 || gone >= length) return null;
  const east = k % 2 === 1;
  return {
    x: east ? x0 + gone : x1 - gone,
    y: east ? far : near,
    turn: east ? Math.PI / 2 : -Math.PI / 2,
    scale: Math.min(1, (gone * 2) / long, ((length - gone) * 2) / long),
    // Les couleurs se suivent : deux voitures de suite n'ont jamais la même. La première est jaune, celle du fondateur est bleue.
    color: CAR_COLORS[(k + 2) % CAR_COLORS.length],
  };
}

/** Phrase de la description de la scène, pour les lecteurs d'écran. `open` : la pièce est visible. */
export function streetText(o: Street | null, open = true): string {
  if (!o) return '';
  const walkers = o.outdoors.filter((p) => p.walk).length;
  const curious = o.outdoors.length - walkers;
  const client = open && o.indoors.length > (o.van ? 1 : 0);
  return ` Dans la rue : ${walkers} passants${curious ? `, ${curious} curieux et la fourgonnette de livraison` : ''}.${client ? ' Un client est dans la pièce.' : ''}`;
}
