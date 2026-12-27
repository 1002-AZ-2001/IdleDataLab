/**
 * Du monde aux étages (lot 64) : chercheurs, visiteurs, clients et techniciens. Des figurants, sans effet sur la partie :
 * leur nombre dit comment va l'entreprise. Pur et testé ; `parts/crowd.ts` et `parts/People.tsx` les dessinent.
 */
import { activeContracts, devProducts, seeded, waitingDecision, type GameState } from '../../../game/engine';
import { TOWER, type RoomKind, type SceneOutside } from './map';
import { lookOf, type Look } from './sceneModel';

export interface Person {
  /** Pièce et rang dans la pièce : la tenue en dépend, pas la semaine. */
  id: string;
  room: RoomKind | 'passage' | 'rue';
  x: number;
  y: number;
  /** Angle : 0 vers −x, π/2 vers +y. */
  turn: number;
  pose: 'assis' | 'debout' | 'marche';
  look: Look;
  trousers: string;
  /** 1 pour un adulte. */
  scale: number;
  /** Un enfant est assis plus haut que ses jambes : ses pieds ne touchent pas le sol. */
  lift: number;
  /** Décalage des gestes, pour que chacun ait son rythme. */
  beat: number;
  /** Trajet d'un marcheur, en x. */
  walk?: [number, number];
}

/** Ce qui décide du nombre de personnes. */
export interface Activity {
  dev: boolean;
  /** Un produit attend une décision du joueur. */
  decision: boolean;
  contract: boolean;
  selling: boolean;
  fans: number;
  /** Unités vendues par semaine, en moyenne sur 12 semaines : une semaine creuse ne vide pas la boutique. */
  sales: number;
}

const SALES_WEEKS = 12;
export function activityOf(s: GameState): Activity {
  let units = 0;
  for (const p of s.products) {
    for (let i = p.history.length - 1; i >= 0 && p.history[i].week >= s.week - SALES_WEEKS; i--) units += p.history[i].units;
  }
  return {
    dev: devProducts(s).length > 0,
    decision: waitingDecision(s),
    contract: activeContracts(s).length > 0,
    selling: s.products.some((p) => p.status === 'market'),
    fans: s.fans,
    sales: units / SALES_WEEKS,
  };
}

const FANS = [2, 5, 10, 20, 40, 60, 80].map((m) => m * 1_000_000);
const SALES = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000];
const reached = (steps: number[], n: number) => steps.filter((x) => n >= x).length;

/** Personnes dans une pièce finie. */
export function headcount(kind: RoomKind, a: Activity): number {
  switch (kind) {
    case 'labo-rd': return a.dev ? 5 : 2;
    case 'bureau-etudes': return a.dev ? 4 : 2;
    case 'centre-design': return a.dev ? 4 : 1;
    case 'bureaux': return a.decision ? 6 : a.dev ? 3 : 0;
    case 'cafeteria': return a.dev ? 3 : 8;
    case 'musee': return 1 + reached(FANS, a.fans);
    case 'boutiques': return 1 + reached(SALES, a.sales);
    case 'siege': return a.contract ? 4 : 1;
    case 'fonderie': return 3;
    case 'datacenter': return 2;
    case 'labo-ia': return 3;
    case 'satellites': return a.selling ? 7 : 4;
    case 'fondation': return 7;
    case 'campus-monumental': return Math.max(2, 1 + reached(FANS, a.fans));
  }
}

// Directions : vers le fond (N), le joueur (S), la gauche (O) et la droite (E) de la pièce.
const [O, S, E, N] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** Place depuis le coin de la pièce : x, y, direction, et si la personne est assise. */
type Place = [x: number, y: number, turn: number, seated?: true];
/** Places de chaque pièce, dans l'ordre où elles se remplissent. `tests/people.test.ts` vérifie qu'aucune ne touche un meuble. */
const PLACES: Record<RoomKind, Place[]> = {
  'labo-rd': [[2.75, 2.3, O, true], [3, 3.44, S], [4.95, 2.3, O, true], [2.2, 1.12, N], [0.65, 2.3, O]],
  'bureau-etudes': [[2.95, 2.1, O, true], [5.25, 2.1, O, true], [5.62, 3.9, O], [2.95, 3.9, O, true]],
  'centre-design': [[3, 1.6, S], [2.2, 3.5, N, true], [3.8, 3.5, N, true], [0.6, 1.3, O]],
  bureaux: [[1.85, 1.7, S, true], [3.25, 1.7, S, true], [2.55, 3.6, N, true], [3.95, 3.6, N, true], [2.55, 1.7, S, true], [3.95, 1.7, S, true]],
  // Le serveur, la file, puis les tables.
  cafeteria: [[2.2, 0.36, S], [2.4, 1.66, N], [1.94, 3.24, S, true], [3.1, 1.66, N], [2.16, 2.56, O, true], [4.16, 2.88, O, true], [4.96, 2.16, N, true], [3.4, 4.3, N]],
  musee: [[1.4, 2.2, N], [5.7, 2.2, N], [2.2, 3.4, E], [4.2, 2.25, N], [2.9, 3.4, O], [6.6, 3.2, N], [2.8, 2.3, N], [5.6, 3.3, S]],
  // Le vendeur derrière la caisse, puis les clients.
  boutiques: [[4.2, 2.62, S], [1.7, 1.16, S], [4.2, 3.86, N], [3.2, 2.66, N], [3.7, 1.16, S], [1.7, 2.66, N], [2.7, 0.68, N]],
  siege: [[2.4, 1.1, S], [1.95, 3.55, S, true], [3.4, 2.76, N], [4.15, 3.4, E]],
  fonderie: [[1.9, 1.7, N], [5.2, 2.9, S], [2.2, 3.1, O]],
  datacenter: [[2.6, 2.3, N], [4.2, 4.5, E]],
  'labo-ia': [[1.55, 1.15, O, true], [3.15, 3.78, N], [5.8, 3.7, O]],
  satellites: [[1.17, 4, N, true], [3.07, 4, N, true], [1.17, 2.2, N, true], [2.12, 2.2, N, true], [2.12, 4, N, true], [4.02, 4, N, true], [3.07, 2.2, N, true]],
  // Le professeur au tableau, puis les élèves.
  fondation: [[3.2, 0.75, S], ...[2.53, 3.88].flatMap((y) => [1.85, 3.3, 4.75].map((x): Place => [x, y, N, true]))],
  'campus-monumental': [[3, 3.8, N], [8.9, 1.7, O], [5.2, 2.5, E], [7.7, 4.4, N], [12.8, 2.5, O], [1, 2.3, E], [6.2, 4.3, N], [9.3, 4, O]],
};
/** Ouvriers d'un chantier, une fois les murs montés. */
const SITE: Place[] = [[2.6, 2, N], [4.2, 3.4, O]];

/** Hauts de ville, avec leurs manches : huit, comme le plus grand nombre de personnes d'une pièce. */
const TOPS = [
  ['#e85d4a', '#c94a39'], ['#2f8fd0', '#2276ad'], ['#f0ece2', '#d8d2c6'], ['#4f9d69', '#3d8155'],
  ['#e0a63a', '#c08a27'], ['#7a5bd1', '#6247b3'], ['#5b6b80', '#495768'], ['#d45a91', '#b6477a'],
];
const TROUSERS = ['#3c5a86', '#4b5364', '#6b4f3a', '#2f3a4a', '#7a7568'];
const COAT = { hoodie: '#f4f1ea', shade: '#d8d2c6' };
const APRON = { hoodie: '#35566e', shade: '#2a4658' };
/** Tenue de travail : le gilet des ouvriers, la blouse des laboratoires, le tablier de qui sert ou accueille. */
function outfit(room: Person['room'], i: number, site: boolean): Partial<Look> {
  // Une coiffure courte teintée en jaune fait un casque.
  if (site) return { hoodie: '#ee7d22', shade: '#ee7d22', hair: '#ffd23f', cut: 0 };
  if (room === 'labo-rd' || room === 'labo-ia' || room === 'fonderie') return COAT;
  return !i && (room === 'boutiques' || room === 'cafeteria' || room === 'siege') ? APRON : {};
}

export function person(room: Person['room'], i: number, x: number, y: number, turn: number, pose: Person['pose'], site = false): Person {
  const id = `${room}:${i}`;
  // Les hauts se suivent dans l'ordre : deux voisins n'ont jamais le même.
  const [hoodie, shade] = TOPS[(Math.floor(seeded(`top:${room}`) * TOPS.length) + i) % TOPS.length];
  const child = room === 'fondation' && !site && i > 0;
  return {
    id, room, x, y, turn, pose,
    look: { ...lookOf(id), hoodie, shade, ...outfit(room, i, site) },
    trousers: TROUSERS[Math.floor(seeded(`trousers:${id}`) * TROUSERS.length)],
    scale: child ? 0.75 : 1,
    lift: child ? 0.07 : 0,
    beat: seeded(`beat:${id}`) * 60,
  };
}

/** Le passage entre les pièces, sur toute la largeur du bâtiment. */
const LANE = { x0: 0.8, x1: TOWER.w - 0.8, y: 5.4, gap: 0.8 };

/** Les personnes de l'étage ouvert. Le rez-de-chaussée a déjà ses employés. */
export function peopleOf(s: GameState, { tower, rooms }: Pick<SceneOutside, 'tower' | 'rooms'>, level: number): Person[] {
  if (!tower || level === 0) return [];
  const here = rooms.filter((r) => r.level === level);
  const activity = activityOf(s);
  const list = here.flatMap((r) => {
    const site = r.stage !== 'fini';
    if (site && (r.stage === 'terrain' || r.paused)) return [];
    const places = site ? SITE : PLACES[r.kind].slice(0, headcount(r.kind, activity));
    return places.map(([x, y, turn, seated], i) => person(r.kind, i, r.x + x, r.y + y, turn, seated ? 'assis' : 'debout', site));
  });
  // Chacun a son bout de passage : personne ne se croise.
  const n = Math.min(3, Math.max(1, here.filter((r) => r.stage === 'fini').length));
  const part = (LANE.x1 - LANE.x0 + LANE.gap) / n;
  for (let i = 0; i < n; i++) {
    const x = tower.x + LANE.x0 + i * part;
    list.push({ ...person('passage', i, x + part / 2, tower.y + LANE.y, i % 2 ? E : O, 'marche'), walk: [x, x + part - LANE.gap] });
  }
  return list;
}

/** Cases par seconde, durée d'un demi-tour et longueur de deux pas. */
const PACE = { speed: 0.8, turn: 0.7, stride: 1.15 };
/** Où est un marcheur après `t` secondes : aller, demi-tour, retour, demi-tour. `swing` : balancement des jambes, de −1 à 1. */
export function walkAt({ walk, beat, x, turn }: Person, t: number): { x: number; turn: number; swing: number } {
  if (!walk) return { x, turn, swing: 0 };
  const [x0, x1] = walk;
  const leg = (x1 - x0) / PACE.speed;
  const half = leg + PACE.turn;
  const u = (t + beat) % (2 * half);
  const back = u >= half;
  const v = back ? u - half : u;
  const base = back ? Math.PI : 0;
  const end = back ? x1 : x0;
  if (v >= leg) return { x: end, turn: base + (Math.PI * (v - leg)) / PACE.turn, swing: 0 };
  const gone = v * PACE.speed;
  // Le premier et le dernier pas sont plus courts.
  const ease = Math.min(1, gone * 3, (x1 - x0 - gone) * 3);
  return { x: back ? x0 + gone : x1 - gone, turn: base, swing: Math.sin((gone / PACE.stride) * 2 * Math.PI) * ease };
}

/** Phrase de la description de la scène, pour les lecteurs d'écran. */
export function crowdText(n: number): string {
  return n ? ` ${n} personne${n > 1 ? 's' : ''} à cet étage.` : '';
}
