/**
 * Carte à l'échelle (lots 20, 57 et 58) : bâtiment relié par des galeries, rue, parking, cour, port, aéroport,
 * et ce que la caméra et les ombres doivent couvrir. Pur et testé ; `Outside.tsx` et `Scene3D.tsx` dessinent le résultat.
 */
import type { LocationId } from '../../../content/hardware';
import { MEGAPROJECTS } from '../../../content/career';
import { companyDef, seeded, type GameState } from '../../../game/engine';
import type { Equipment } from './equipment';
import type { FlowBox, Layout } from './sceneModel';
import type { MapPart, TransportPart } from './parts/modelNames';
import { PX } from './iso3d';

/** Cases par mètre : une porte du jeu, 1,86 case, mesure 2,04 m. */
export const CASE = 0.91;
/** Tailles réelles, en cases (sources dans la spec du lot 58). */
export const REAL = {
  voiture: { long: 3.4, wide: 1.5 },
  place: { long: 4.6, wide: 2.1 },
  semi: { long: 15, wide: 2.3 },
  conteneur: { long: 5.5, wide: 2.2 },
  peniche: { long: 35, wide: 4.6 },
  avion: { long: 24.8, wide: 24.7 },
} as const;

export type RoomKind = 'bureau-etudes' | 'labo-rd' | 'centre-design' | 'musee' | 'boutiques' | 'bureaux' | 'cafeteria' | 'siege';
/** Hauteur des murs d'une pièce, en pixels du modèle. */
const WALL = 135;
export const ROOMS: Record<RoomKind, { label: string; w: number; d: number; h: number }> = {
  'bureau-etudes': { label: 'bureau d’études', w: 6, d: 5, h: WALL },
  'labo-rd': { label: 'laboratoire R&D', w: 6, d: 5, h: WALL },
  'centre-design': { label: 'centre de design', w: 6, d: 5, h: WALL },
  musee: { label: 'musée de l’informatique', w: 8, d: 5, h: WALL },
  boutiques: { label: 'boutique', w: 5.4, d: 4, h: WALL },
  bureaux: { label: 'salle de réunion', w: 6, d: 5, h: WALL },
  cafeteria: { label: 'cafétéria', w: 6, d: 5, h: WALL },
  siege: { label: 'siège', w: 6, d: 5, h: WALL },
};

/** Galeries : leur bord extérieur à gauche et derrière les bureaux, et leur bord contre un mur (0,28 case, corniche comprise). */
const HALLWAY = -4.4;
const EDGE = 0.28;
/** Rangée des pièces à gauche, derrière les bureaux, et devant la halle : une pièce s'ouvre à droite et devant. */
const LEFT = HALLWAY - 6;
const BEHIND = HALLWAY - 5;
const FRONT = 3.4;
/** Place fixe de chaque pièce. */
const PLACES: Record<LocationId, Partial<Record<RoomKind, [number, number]>>> = {
  garage: {},
  atelier: { 'labo-rd': [LEFT, 2], 'bureau-etudes': [LEFT, -4.8], 'centre-design': [0, BEHIND] },
  usine: { 'labo-rd': [LEFT, 4], 'bureau-etudes': [LEFT, -2.8], 'centre-design': [-3.6, BEHIND], siege: [3.7, BEHIND], boutiques: [16.7, FRONT], musee: [24.7, FRONT] },
  campus: {
    'labo-rd': [LEFT, 6], 'bureau-etudes': [LEFT, -0.8], 'centre-design': [LEFT, BEHIND],
    bureaux: [-3.6, BEHIND], cafeteria: [3.7, BEHIND], siege: [11, BEHIND], boutiques: [19.7, FRONT], musee: [27.7, FRONT],
  },
};

export interface SceneRoom extends FlowBox {
  kind: RoomKind;
  label: string;
  h: number;
}
/** Grand chantier (lot 39) : bâtiment qui monte avec l'avancement, fini à 1. */
export interface SceneSite extends FlowBox {
  kind: string;
  label: string;
  /** Hauteur du bâtiment fini. */
  h: number;
  progress: number;
  status: 'building' | 'paused' | 'done';
}
export interface SceneCar extends FlowBox {
  color: string;
}
export interface SceneFlag {
  company: string;
  label: string;
  x: number;
  y: number;
}
/** Semi-remorque, port et aéroport : un modèle à sa place, posé au sol ou sur un autre (`z`, en cases). */
export interface SceneVehicle extends FlowBox {
  part: TransportPart;
  /** Hauteur, en pixels du modèle. */
  h: number;
  z?: number;
  color?: string;
}
/** Arbre, lampadaire, banc ou plante, à sa place. */
export interface SceneDecor {
  part: MapPart;
  x: number;
  y: number;
}
export type FloorKind = 'herbe' | 'trottoir' | 'route' | 'parking' | 'cour' | 'tarmac' | 'quai' | 'eau' | 'reflet';
/** Sol plat d'une seule couleur. */
export interface SceneFloor extends FlowBox {
  kind: FloorKind;
}
/** Drapeau d'une filiale : largeur en cases, hauteurs en pixels du modèle. */
export const FLAG = { w: 0.72, h: 40, mast: 130 };
export interface SceneOutside {
  /** Rectangle qui contient toute la carte. */
  ground: FlowBox;
  floors: SceneFloor[];
  /** Marquages au sol : lignes de parking, axe des rues, aire de l'avion. */
  marks: SceneMark[];
  /** Couloirs qui relient les bureaux, les pièces et la halle. */
  galleries: FlowBox[];
  /** Parking : le fondateur puis un par poste occupé. */
  cars: SceneCar[];
  /** Un mât par filiale. */
  flags: SceneFlag[];
  /** Pièces ouvertes : investissements, réunion et cafétéria du campus. */
  rooms: SceneRoom[];
  /** Grands chantiers, en construction ou finis (lot 39). */
  sites: SceneSite[];
  /** Routes d'export ouvertes (lots 24 et 58). */
  vehicles: SceneVehicle[];
  decor: SceneDecor[];
  /** Cadrages : le site autour du bâtiment, et toute la carte. */
  frames: Frames;
}
export interface SceneMark extends FlowBox {
  color: string;
}

// ------------------------------------------------------------------ Cadrage

/** Direction de la caméra : vue isométrique du coin avant (+x, +y). */
export const CAMERA = { x: 1, up: 0.82, y: 1 };
/** Une case de haut monte autant à l'écran que ce recul au sol, en x + y. */
export const LIFT = (CAMERA.x ** 2 + CAMERA.y ** 2) / CAMERA.up;
const lift = (h: number) => h * PX * LIFT;

/** Bornes de l'image dans les axes de l'écran : `left` et `right` en x − y, `back` et `front` en x + y. */
export interface Frame {
  left: number;
  right: number;
  back: number;
  front: number;
}
export type CameraView = 'all' | 'map' | 'office' | 'factory';
export type Frames = Record<'all' | 'map', Frame>;

export function frameScene(layout: Layout, frames: Frames, focus: CameraView): Frame {
  const { factory, flow } = layout;
  if (factory && flow && focus === 'factory') {
    const { x, y, d, h } = factory;
    const end = x + flow.truck.x + flow.truck.w + 0.3;
    return { left: x - y - d - 1, right: end - y, back: x + y - 1 - lift(h), front: end + y + d + 1 };
  }
  if (factory && focus === 'office') {
    return { left: -layout.d - 1, right: layout.w + 1, back: -1.5 - lift(layout.h), front: layout.w + layout.d + 1 };
  }
  return frames[focus === 'map' ? 'map' : 'all'];
}

type Solid = FlowBox & { h?: number };
/** Plus petit cadre qui contient ces volumes, avec une marge en cases. */
function around(boxes: Solid[], margin = 1): Frame {
  return {
    left: Math.min(...boxes.map((b) => b.x - b.y - b.d)) - margin,
    right: Math.max(...boxes.map((b) => b.x + b.w - b.y)) + margin,
    back: Math.min(...boxes.map((b) => b.x + b.y - lift(b.h ?? 0))) - margin,
    front: Math.max(...boxes.map((b) => b.x + b.w + b.y + b.d)) + margin,
  };
}

/** Boutons de vue, à l'usine et au campus. « Carte » apparaît quand le port ou l'aéroport sort de la vue d'ensemble. */
export function viewsOf({ location, routes }: Pick<GameState, 'location' | 'routes'>): [CameraView, string][] {
  if (location !== 'usine' && location !== 'campus') return [];
  const far = routes.includes('bateau') || routes.includes('avion');
  return [['all', 'Ensemble'], ...(far ? ([['map', 'Carte']] as [CameraView, string][]) : []), ['office', 'Bureaux'], ['factory', 'Usine']];
}

/** Clé stable du cadrage : la caméra ne se recadre que si ces bornes changent (pas à chaque semaine). */
export function viewKey(f: Frame): string {
  return [f.left, f.right, f.back, f.front].join(',');
}

/** Zoom permis : un peu plus large que la vue choisie, et jusqu'à 7 cases dans le petit côté de l'écran. */
export function zoomRange(base: number, width: number, height: number) {
  return { min: base * 0.8, max: Math.max(base * 1.6, Math.min(width, height) / 7) };
}

/** Ce qu'il faut ajouter au point visé (x, y au sol) pour le ramener sur le terrain. */
export function stayOnMap({ x, y, w, d }: FlowBox, px: number, py: number): [number, number] {
  return [Math.min(Math.max(px, x), x + w) - px, Math.min(Math.max(py, y), y + d) - py];
}

/** Cadre des ombres : le sol de la vue choisie, avec une image plus fine pour une grande vue. */
export function shadowFrame({ left, right, back, front }: Frame) {
  const across = (left + right) / 2;
  const depth = (back + front) / 2;
  // x − y et x + y sont √2 fois plus longs que les distances au sol.
  const span = Math.hypot(right - left, front - back) / 2 / Math.SQRT2;
  return { x: (depth + across) / 2, y: (depth - across) / 2, span, map: span > 20 ? 4096 : 2048 };
}

// ------------------------------------------------------------------ Contenu

/** Emprise des grands chantiers (lot 39) : une case fixe par chantier, sur deux rangées derrière les pièces. */
const SITES: Record<string, { w: number; d: number; h: number }> = {
  fonderie: { w: 3.2, d: 2.8, h: 150 },
  fondation: { w: 3.2, d: 2.8, h: 100 },
  datacenter: { w: 3.8, d: 2.4, h: 110 },
  'labo-ia': { w: 2.8, d: 2.8, h: 190 },
  'campus-monumental': { w: 4, d: 4, h: 120 },
  satellites: { w: 3.2, d: 3.2, h: 240 },
};
const SITE_SLOT = 4.2;
/** La grue dépasse le bâtiment fini. */
const CRANE = 60;

function sitesOf(world: GameState): SceneSite[] {
  const sites = MEGAPROJECTS.flatMap((def, i): SceneSite[] => {
    const m = world.megaprojects.find((x) => x.id === def.id);
    const box = SITES[def.id];
    if (!m || !box) return [];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * SITE_SLOT + (SITE_SLOT - 0.2 - box.w) / 2;
    const y = -12.4 - (row + 1) * SITE_SLOT + (SITE_SLOT - 0.2 - box.d) / 2;
    return [{ kind: def.id, label: def.label, x, y, w: box.w, d: box.d, h: box.h, progress: Math.min(1, m.paid / def.cost), status: m.status }];
  });
  // De l'arrière vers l'avant.
  return sites.sort((a, b) => a.x + a.y - (b.x + b.y));
}

/** Rectangle donné par ses bords. */
const span = (x0: number, y0: number, x1: number, y1: number): FlowBox => ({ x: x0, y: y0, w: x1 - x0, d: y1 - y0 });
const hits = (a: FlowBox, b: FlowBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

/**
 * Couloirs, d'après les pièces présentes : derrière les bureaux jusqu'à la halle, à gauche et à droite,
 * puis devant la halle pour la boutique et le musée.
 */
function galleriesOf({ w, d, factory: F }: Layout, rooms: SceneRoom[]): FlowBox[] {
  const side = rooms.filter((r) => r.x === LEFT);
  const behind = rooms.filter((r) => r.y === BEHIND && r.x !== LEFT);
  const front = rooms.filter((r) => r.y === FRONT && r.x > w);
  const high = side.filter((r) => r.y < -1.5);
  const low = side.filter((r) => r.y + r.d > 1);
  const list: FlowBox[] = [];
  if (F || behind.length || high.length) {
    const from = side.length ? HALLWAY : Math.min(0, ...behind.map((r) => r.x));
    list.push(span(from, HALLWAY, F ? F.x - EDGE : Math.max(2, ...behind.map((r) => r.x + r.w)), -EDGE));
  }
  if (low.length) list.push(span(HALLWAY, -EDGE, -EDGE, Math.max(...low.map((r) => r.y + r.d))));
  // Une pièce au coin arrière gauche ne touche les couloirs que par un angle : un passage la dessert.
  if (side.some((r) => r.y === BEHIND)) list.push(span(LEFT, HALLWAY, HALLWAY, -1.1));
  if (F) list.push(span(w, -EDGE, F.x - EDGE, d));
  if (F && front.length) list.push(span(F.x - EDGE, 0, Math.max(...front.map((r) => r.x + r.w)), FRONT - EDGE));
  return list;
}

const CAR_COLORS = ['#c8443a', '#2f6fb3', '#f2c230', '#3aa676', '#e9e4d8', '#2b2a33', '#7a5bd1', '#e07b39'];
const PAINT = '#f5f1e8';
const YELLOW = '#f2c230';

/** Profondeurs de la rue, depuis le bord avant des bureaux. */
const STREET = { walk: 2, road: 6.6, far: 12.1, verge: 13.7, end: 17 };
/** Bord de la zone du port le plus proche des bureaux : quai, puis canal. */
const PORT = { quay: -13, water: -22, end: -34 };
/** Cour et aéroport, depuis le coin arrière gauche de la halle. */
const YARD = { short: 30.4, long: 38.4 };
const APRON = { x: 5.4, y: -35, w: 33, d: 32 };
const LANE = 5.5;
/** Places de parking, et abscisse de la première. */
const PARKING: Record<LocationId, { x: number; bays: number }> = {
  garage: { x: 3.4, bays: 1 },
  atelier: { x: -0.5, bays: 6 },
  usine: { x: -3, bays: 14 },
  campus: { x: -8, bays: 22 },
};

/** Lignes discontinues au milieu d'une voie. */
function dashes(r: FlowBox): SceneMark[] {
  const along = r.w > r.d;
  const n = Math.floor((along ? r.w : r.d) / 3);
  return Array.from({ length: n }, (_, i) =>
    along ? { x: r.x + 0.8 + i * 3, y: r.y + r.d / 2 - 0.06, w: 1.4, d: 0.12, color: PAINT } : { x: r.x + r.w / 2 - 0.06, y: r.y + 0.8 + i * 3, w: 0.12, d: 1.4, color: PAINT },
  );
}

function container(x: number, y: number, z: number, color: string, turned = false): SceneVehicle {
  const { long, wide } = REAL.conteneur;
  return { part: turned ? 'conteneur-long' : 'conteneur', x, y, w: turned ? wide : long, d: turned ? long : wide, h: 144, color, ...(z ? { z } : {}) };
}

/** Conteneurs optimisés : une deuxième couche sur la péniche. */
function portOf(y: number, more: boolean): SceneVehicle[] {
  const box = (x: number, dy: number, z: number, color: string, turned = false) => container(x, y + dy, z, color, turned);
  return [
    { part: 'peniche', x: -27.2, y, w: REAL.peniche.wide, d: REAL.peniche.long, h: 145 },
    box(-26, 4, 0.92, '#c8443a', true), box(-26, 10, 0.92, '#2f6fb3', true), box(-26, 16, 0.92, '#3aa676', true),
    ...(more ? [box(-26, 4, 3.32, '#f2c230', true), box(-26, 10, 3.32, '#e07b39', true)] : []),
    box(-20.5, 2, 0, '#c8443a'), box(-20.5, 2, 2.4, '#3aa676'), box(-20.5, 4.6, 0, '#2f6fb3'),
    box(-20.5, 7.2, 0, '#e07b39'), box(-20.5, 7.2, 2.4, '#f2c230'), box(-20.5, 9.8, 0, '#3aa676'),
    { part: 'portique', x: -21, y: y + 16, w: 5, d: 5, h: 490 },
  ];
}

export function outsideOf(world: GameState, layout: Layout, owned: readonly Equipment[]): SceneOutside {
  const stacked = owned.includes('conteneurs');
  const { w, d, h, factory: F, flow } = layout;
  const places = PLACES[world.location];
  const rooms = (Object.keys(ROOMS) as RoomKind[]).flatMap((kind): SceneRoom[] => {
    const at = places[kind];
    const here = kind === 'bureaux' || kind === 'cafeteria' || world.investments.includes(kind);
    return at && here ? [{ kind, ...ROOMS[kind], x: at[0], y: at[1] }] : [];
  });
  const sites = sitesOf(world);
  const galleries = galleriesOf(layout, rooms);
  const route = (id: string) => !!F && world.routes.includes(id);
  const [road, ship, air] = [route('camion'), route('bateau'), route('avion')];

  // Bords du site. Le port est à sa gauche, l'aéroport derrière à droite.
  const park = PARKING[world.location];
  const parkEnd = park.x + park.bays * REAL.place.wide;
  const west = ship ? PORT.quay : Math.min(-5, park.x - 2, ...rooms.map((r) => r.x - 2.6));
  const yard = F ? F.x + (road ? YARD.long : YARD.short) : 0;
  const lane = F && air ? F.x + YARD.long : null;
  const east = lane === null ? Math.max(w + 5, parkEnd + 2, yard) : lane + LANE;
  const north = Math.min(-5, ...(F ? [F.y - 3] : []), ...rooms.map((r) => r.y - 2.6), ...sites.map((s) => s.y - 1.4));
  const south = d + STREET.end;

  const curb = F ? F.x + F.w : east; // la cour des camions coupe le trottoir et le parking
  const floors: SceneFloor[] = [
    { kind: 'herbe', ...span(ship ? PORT.water : west, north, east, south) },
    { kind: 'route', ...span(west, d + STREET.road, east, d + STREET.far) },
    { kind: 'trottoir', ...span(west, d + STREET.far, east, d + STREET.verge) },
    { kind: 'parking', ...span(park.x, d + STREET.walk, parkEnd, d + STREET.road) },
    { kind: 'trottoir', ...span(west, d, curb, d + STREET.walk) },
  ];
  const street = floors[1];
  const marks: SceneMark[] = [
    ...dashes(street),
    ...Array.from({ length: park.bays + 1 }, (_, i) => ({ x: park.x + i * REAL.place.wide - 0.04, y: d + STREET.walk + 0.1, w: 0.08, d: REAL.place.long - 0.2, color: PAINT })),
  ];
  const vehicles: SceneVehicle[] = [];
  if (F) floors.push({ kind: 'cour', ...span(F.x + F.w, F.y, yard, d + STREET.road) });
  if (F) for (let i = 0; i < (road ? 4 : 2); i++) marks.push({ x: F.x + F.w + 0.6, y: F.y + 1.7 + i * 3.45, w: road ? 16 : 8, d: 0.1, color: PAINT });
  if (F && road) vehicles.push({ part: 'semi', x: F.x + F.w + 0.8, y: F.y + 9, w: REAL.semi.long, d: REAL.semi.wide, h: 216 });
  if (F && stacked) {
    // Au bout de la cour : ni la halle, ni le camion, ni le musée ne sont cachés, et la sortie reste libre.
    const [x, y] = [F.x + F.w + 2, F.y + 17.2];
    vehicles.push(container(x, y, 0, '#2f6fb3', true), container(x + 2.5, y, 0, '#c8443a', true), container(x, y, 2.4, '#f2c230', true), container(x + 2.5, y, 2.4, '#3aa676', true));
  }
  if (ship) {
    floors.push({ kind: 'quai', ...span(PORT.water, north, PORT.quay, south) }, { kind: 'eau', ...span(PORT.end, north, PORT.water, south) });
    for (let i = 0; i < 22; i++) floors.push({ kind: 'reflet', x: PORT.end + 0.8 + ((i * 3.7) % 9.4), y: north + 1.2 + (i * (south - north - 2)) / 22, w: 0.9 + (i % 3) * 0.4, d: 0.1 });
    marks.push({ x: PORT.water, y: north, w: 0.35, d: south - north, color: YELLOW });
    vehicles.push(...portOf(-12, stacked));
  }
  if (F && lane !== null) {
    const apron: FlowBox = { x: F.x + APRON.x, y: F.y + APRON.y, w: APRON.w, d: APRON.d };
    const access: SceneFloor = { kind: 'route', ...span(lane, apron.y, lane + LANE, d + STREET.road) };
    floors.push({ kind: 'herbe', ...span(apron.x - 3, apron.y - 3, lane + LANE + 2, F.y + 1) }, { kind: 'tarmac', ...apron }, access);
    marks.push(...dashes(access), ...Array.from({ length: 10 }, (_, i) => ({ x: apron.x + 2 + i * 3, y: apron.y + apron.d / 2 - 0.1, w: 1.6, d: 0.2, color: YELLOW })));
    vehicles.push({ part: 'avion', x: apron.x + 4, y: apron.y + 3.6, w: REAL.avion.long, d: REAL.avion.wide, h: 420 });
    for (const [dx, dy] of [[1.6, 30], [31, 30], [1.6, 1.5], [31, 1.5]]) vehicles.push({ part: 'mat', x: apron.x + dx, y: apron.y + dy, w: 0.4, d: 0.4, h: 440 });
  }

  const drivers = ['Fondateur', ...world.staff.map((e) => e.name)].slice(0, layout.seats.length + 1);
  const cars: SceneCar[] = drivers.map((name, i) => ({
    x: park.x + 0.3 + i * REAL.place.wide, y: d + STREET.walk + 0.6, w: REAL.voiture.wide, d: REAL.voiture.long,
    color: CAR_COLORS[Math.floor(seeded(`car:${name}`) * CAR_COLORS.length)],
  }));
  const flags: SceneFlag[] = world.subsidiaries.map((s, i) => ({ company: s.company, label: companyDef(s.company).label, x: 0.4 + i * 0.85, y: d + 0.3 }));

  // « Ensemble » : le bâtiment, sa place de camion, le parking et le bord de la rue. Rien n'y dépend de la semaine.
  const near: Solid[] = [
    { x: -2, y: -1.4, w: w + 2, d: d + 1.4, h },
    { x: 0, y: d, w, d: STREET.road + (F ? LANE / 2 : 0.4) },
    { x: park.x, y: d, w: (layout.seats.length + 1) * REAL.place.wide, d: STREET.road },
    ...rooms,
    ...galleries,
    ...sites.map((s) => ({ ...s, h: s.h + CRANE })),
    ...(F && flow ? [F, { ...flow.truck, x: F.x + flow.truck.x, y: F.y + flow.truck.y, h: 204 }] : []),
    ...vehicles.filter((v) => v.part === 'semi'),
  ];
  const all = around(near);
  const frames: Frames = { all, map: vehicles.length ? around([...near, ...vehicles]) : all };

  const edge = (of: (f: FlowBox) => number, pick: (...n: number[]) => number) => pick(...floors.map(of));
  const ground = span(edge((f) => f.x, Math.min), edge((f) => f.y, Math.min), edge((f) => f.x + f.w, Math.max), edge((f) => f.y + f.d, Math.max));
  const outside = { ground, floors, marks, galleries, cars, flags, rooms, sites, vehicles, frames };
  return { ...outside, decor: decorOf(layout, outside) };
}

/** Place au sol d'un élément du décor, avec sa marge. */
const footprint = ({ part, x, y }: SceneDecor, margin: number): FlowBox =>
  part === 'banc' ? { x: x - margin, y: y - margin, w: 1.3 + 2 * margin, d: 0.45 + 2 * margin } : { x: x - 0.4 - margin, y: y - 0.4 - margin, w: 0.8 + 2 * margin, d: 0.8 + 2 * margin };

function decorOf(layout: Layout, o: Omit<SceneOutside, 'decor'>): SceneDecor[] {
  const { w, d, factory: F } = layout;
  const [lawn] = o.floors;
  const every = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.floor((to - from) / step) + 1) }, (_, i) => from + i * step);
  // Dehors : une rangée d'arbres de l'autre côté de la rue, des lampadaires sur le trottoir d'en face, quelques arbres autour.
  const outdoors: SceneDecor[] = [
    ...every(lawn.x + 2, lawn.x + lawn.w - 1.2, 5.6).map((x, i) => ({ part: 'arbre' as const, x, y: d + STREET.end - 1.5 + (i % 2) * 0.4 })),
    ...every(lawn.x + 4.8, lawn.x + lawn.w - 1, 8.4).map((x) => ({ part: 'lampadaire' as const, x, y: d + STREET.far + 0.8 })),
    ...[
      [-12, d - 1.2], [-3, d + 4.2], [-6, d - 1.4], [w + 2.6, 1.4], [w + 3.4, d - 2], [-3.4, 0.8], [-3.2, -3.8], [3, -4], [w + 1.8, -3.6],
      ...(F ? [[F.x + 1.6, d - 1.4], [F.x + 7.4, d - 1.2], [F.x + 12.6, d - 1.4], [F.x + 18, d - 1.2], [F.x + 3, F.y - 1.8], [F.x + 9, F.y - 2], [F.x - 3, F.y - 1.4], [F.x + 15, F.y - 1.8]] : []),
      ...[-11.6, -6.4, -1].map((x) => [x, lawn.y + 1.6]),
    ].map(([x, y]) => ({ part: 'arbre' as const, x, y })),
  ];
  const buildings = [{ x: -0.3, y: -0.3, w: w + 0.3, d: d + 0.3 }, ...(F ? [F] : []), ...o.rooms, ...o.sites].map((b) => ({ x: b.x - 0.3, y: b.y - 0.3, w: b.w + 0.3, d: b.d + 0.3 }));
  const ways = o.floors.filter((f) => f.kind !== 'herbe' && f.kind !== 'trottoir');
  const taken = [...buildings, ...ways];
  const walks = o.floors.filter((f) => f.kind === 'trottoir');
  const kept: SceneDecor[] = [];
  const add = (p: SceneDecor, blocked: FlowBox[], margin: number) => {
    const b = footprint(p, margin);
    const grown = b.x >= lawn.x && b.y >= lawn.y && b.x + b.w <= lawn.x + lawn.w && b.y + b.d <= lawn.y + lawn.d;
    if (grown && ![...blocked, ...kept.map((k) => footprint(k, 0))].some((t) => hits(b, t))) kept.push(p);
  };
  for (const p of outdoors) add(p, p.part === 'arbre' ? [...taken, ...o.galleries, ...walks] : taken, 0.3);
  // Dans les couloirs : un banc et des plantes contre les bords, pour laisser le passage.
  for (const g of o.galleries) {
    const wide = g.w > g.d;
    const n = Math.max(1, Math.floor((wide ? g.w : g.d) / 7));
    for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) / n) * (wide ? g.w : g.d);
      if (wide) {
        add({ part: 'banc', x: g.x + at - 0.65, y: g.y + g.d - 0.7 }, taken, 0);
        add({ part: 'plante', x: g.x + at + 1.5, y: g.y + g.d - 0.5 }, taken, 0);
      } else {
        add({ part: 'plante', x: g.x + 0.5, y: g.y + at }, taken, 0);
        add({ part: 'banc', x: g.x + 1.4, y: g.y + at }, taken, 0);
      }
    }
  }
  return kept;
}
