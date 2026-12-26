/**
 * Carte autour des bureaux (lots 20 et 57) : pièces annexes, parking, drapeaux, chantiers, allées, et ce que
 * la caméra et les ombres doivent couvrir. Pur et testé ; `Outside.tsx` et `Scene3D.tsx` dessinent le résultat.
 */
import type { LocationId } from '../../../content/hardware';
import { MEGAPROJECTS } from '../../../content/career';
import { companyDef, seeded, type GameState } from '../../../game/engine';
import type { FlowBox, Layout } from './sceneModel';
import type { MapPart } from './parts/modelNames';
import { PX } from './iso3d';

export type RoomKind = 'bureau-etudes' | 'labo-rd' | 'centre-design' | 'musee' | 'boutiques' | 'bureaux' | 'cafeteria' | 'siege';
/** Hauteur des murs d'une pièce, en pixels du modèle ; le siège est une tour. */
const WALL = 135;
export const ROOMS: Record<RoomKind, { label: string; w: number; d: number; h: number }> = {
  'bureau-etudes': { label: 'bureau d’études', w: 6, d: 5, h: WALL },
  'labo-rd': { label: 'laboratoire R&D', w: 6, d: 5, h: WALL },
  'centre-design': { label: 'centre de design', w: 6, d: 5, h: WALL },
  musee: { label: 'musée de l’informatique', w: 8, d: 5, h: WALL },
  boutiques: { label: 'boutique', w: 5.4, d: 4, h: WALL },
  bureaux: { label: 'salle de réunion', w: 6, d: 5, h: WALL },
  cafeteria: { label: 'cafétéria', w: 6, d: 5, h: WALL },
  siege: { label: 'siège', w: 4, d: 4, h: 430 },
};

/**
 * Place fixe de chaque pièce, à 3 cases environ des bureaux : un mur cache le sol derrière lui
 * sur 1,2 fois sa hauteur.
 */
const PLACES: Record<LocationId, Partial<Record<RoomKind, [number, number]>>> = {
  garage: {},
  atelier: { 'labo-rd': [-9.3, 1.4], 'bureau-etudes': [-9.3, -5.2], 'centre-design': [-1, -8.8] },
  usine: { 'labo-rd': [-9.3, 3.4], 'bureau-etudes': [-9.3, -3.2], 'centre-design': [-9.3, -9.8], musee: [-1, -8.8], siege: [8.9, -8.6], boutiques: [13.9, 1] },
  campus: {
    'labo-rd': [-9.3, 5.4], 'bureau-etudes': [-9.3, -1.2], 'centre-design': [-9.3, -7.8], siege: [-8.3, -14.6],
    bureaux: [-1, -8.8], cafeteria: [6.2, -8.8], musee: [16, -17.2], boutiques: [15.9, 1],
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
export interface SceneVehicle extends FlowBox {
  kind: 'semi' | 'containers' | 'plane';
}
/** Allée, arbre, lampadaire ou banc, à sa place. */
export interface SceneDecor {
  part: MapPart;
  x: number;
  y: number;
}
/** Drapeau d'une filiale : largeur en cases, hauteurs en pixels du modèle. */
export const FLAG = { w: 0.72, h: 40, mast: 130 };
export interface SceneOutside {
  /** Terrain (herbe) autour des bâtiments. */
  ground: FlowBox;
  /** Parking : le fondateur puis un par employé, dans la limite des places. */
  cars: SceneCar[];
  /** Un mât par filiale. */
  flags: SceneFlag[];
  /** Pièces ouvertes : investissements, réunion et cafétéria du campus. */
  rooms: SceneRoom[];
  /** Grands chantiers, en construction ou finis (lot 39). */
  sites: SceneSite[];
  /** Usine automatisée : bras robotisés en plus sur la chaîne. */
  robots: boolean;
  /** Routes d'export ouvertes (lot 24) : semi-remorque, conteneurs, avion-cargo. */
  vehicles: SceneVehicle[];
  decor: SceneDecor[];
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
export type CameraView = 'all' | 'office' | 'factory';

export function frameScene(layout: Layout, all: Frame, focus: CameraView): Frame {
  const { factory, flow } = layout;
  if (factory && flow && focus === 'factory') {
    const { x, y, d, h } = factory;
    const end = x + flow.truck.x + flow.truck.w + 0.3;
    return { left: x - y - d - 1, right: end - y, back: x + y - 1 - lift(h), front: end + y + d + 1 };
  }
  if (factory && focus === 'office') {
    return { left: -layout.d - 1, right: layout.w + 1, back: -1.5 - lift(layout.h), front: layout.w + layout.d + 1 };
  }
  return all;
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

/** Cadre des ombres : tout le terrain, avec une image plus fine sur une grande carte. */
export function shadowFrame({ x, y, w, d }: FlowBox) {
  const span = Math.hypot(w, d) / 2;
  return { x: x + w / 2, y: y + d / 2, span, map: span > 20 ? 4096 : 2048 };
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
  // À l'usine, la tour du siège cacherait les chantiers posés plus à gauche.
  const left = world.location === 'usine' ? 9 : 0.5;
  const sites = MEGAPROJECTS.flatMap((def, i): SceneSite[] => {
    const m = world.megaprojects.find((x) => x.id === def.id);
    const box = SITES[def.id];
    if (!m || !box) return [];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = left + col * SITE_SLOT + (SITE_SLOT - 0.2 - box.w) / 2;
    const y = -11.6 - (row + 1) * SITE_SLOT + (SITE_SLOT - 0.2 - box.d) / 2;
    return [{ kind: def.id, label: def.label, x, y, w: box.w, d: box.d, h: box.h, progress: Math.min(1, m.paid / def.cost), status: m.status }];
  });
  // De l'arrière vers l'avant.
  return sites.sort((a, b) => a.x + a.y - (b.x + b.y));
}

const CAR_COLORS = ['#c8443a', '#2f6fb3', '#f2c230', '#3aa676', '#e9e4d8', '#2b2a33', '#7a5bd1', '#e07b39'];

/** Dalle d'allée : un carré de 1,6 case. L'allée longe la colonne de gauche. */
const TILE = 1.6;
const PATH_X = -3.1;

function decorOf(layout: Layout, ground: FlowBox, view: Frame, rooms: SceneRoom[], sites: SceneSite[]): SceneDecor[] {
  const { d } = layout;
  const beside = rooms.filter((r) => r.x < 0);
  const decor: SceneDecor[] = [];
  if (beside.length) {
    const start = Math.min(0, ...beside.map((r) => Math.max(r.y, -11)));
    for (let y = start; y < d; y += TILE) decor.push({ part: 'allee', x: PATH_X, y });
  }
  const spots: SceneDecor[] = [
    ...[[-2.2, d + 1.6], [-5, d + 1.9], [-8.4, d + 1.8], [-6.6, -12], [2.4, -12.8], [6, -14.2], [9.6, -12.8], [13.2, -14.8], [-2.2, -13], [14.4, -10.6], [25.6, -10.6], [22.6, -10.4]].map(([x, y]) => ({ part: 'arbre' as const, x, y })),
    { part: 'banc', x: -7.4, y: d + 1.6 },
    { part: 'banc', x: -4.2, y: d + 1.6 },
    ...[[-3.4, d + 0.7], [-1.2, -3], [-3.4, -10.4], [13, -3.2]].map(([x, y]) => ({ part: 'lampadaire' as const, x, y })),
  ];
  const taken = [...rooms, ...sites, ...(layout.factory ? [layout.factory] : []), { x: 0, y: 0, w: layout.w, d }];
  // Un arbre ou un lampadaire garde 0,7 case autour de lui ; un banc en occupe 1,3.
  const free = spots.filter(({ part, x, y }) => {
    const right = x + (part === 'banc' ? 1.3 : 0);
    if (x - 0.7 < ground.x || y - 0.7 < ground.y || right + 0.7 > ground.x + ground.w || y + 0.7 > ground.y + ground.d) return false;
    if (x - y - 1 < view.left || right - y + 1 > view.right || x + y - 1 - lift(130) < view.back || right + y + 1 > view.front) return false;
    return !taken.some((b) => right + 0.7 > b.x && x - 0.7 < b.x + b.w && y + 0.7 > b.y && y - 0.7 < b.y + b.d);
  });
  return [...decor, ...free];
}

export function outsideOf(world: GameState, layout: Layout): { outside: SceneOutside; view: Frame } {
  const { w, d, factory: F, flow } = layout;
  const places = PLACES[world.location];
  const rooms = (Object.keys(ROOMS) as RoomKind[]).flatMap((kind): SceneRoom[] => {
    const at = places[kind];
    const here = kind === 'bureaux' || kind === 'cafeteria' || world.investments.includes(kind);
    return at && here ? [{ kind, ...ROOMS[kind], x: at[0], y: at[1] }] : [];
  });
  const sites = sitesOf(world);
  const VEHICLES = { camion: ['semi', 1, 2.8, 1], bateau: ['containers', 3, 1.6, 1.4], avion: ['plane', 5.4, 3.4, 2.6] } as const;
  const vehicles: SceneVehicle[] = F
    ? (['camion', 'bateau', 'avion'] as const)
        .filter((route) => world.routes.includes(route))
        .map((route) => {
          const [kind, y, vw, vd] = VEHICLES[route];
          return { kind, x: F.x + 7, y: F.y + F.d + y, w: vw, d: vd };
        })
    : [];

  const slots = Math.floor((w + 2 - 0.5 - 0.9) / 1.2) + 1;
  const drivers = ['Fondateur', ...world.staff.map((e) => e.name)].slice(0, slots);
  const cars: SceneCar[] = drivers.map((name, i) => ({ x: 0.5 + i * 1.2, y: d + 0.9, w: 0.9, d: 1.5, color: CAR_COLORS[Math.floor(seeded(`car:${name}`) * CAR_COLORS.length)] }));
  const flags: SceneFlag[] = world.subsidiaries.map((s, i) => ({ company: s.company, label: companyDef(s.company).label, x: 0.4 + i * 0.85, y: d + 0.3 }));

  // Terrain et cadre de départ : bureaux, parking, production et camion. Ils ne dépendent pas de la semaine.
  const x0 = -3.4;
  const y0 = Math.min(-3.4, F ? F.y - 0.4 : 0);
  const x1 = Math.max(w + 3, F && flow ? F.x + flow.truck.x + flow.truck.w + 0.3 : 0);
  const y1 = d + 2.8;
  // Puis chaque élément débloqué les agrandit.
  const extra = [...rooms, ...sites.map((s) => ({ ...s, h: s.h + CRANE })), ...vehicles.map((v) => ({ ...v, h: 90 }))];
  const low = (from: number, of: (b: (typeof extra)[number]) => number) => Math.min(from, ...extra.map(of));
  const high = (from: number, of: (b: (typeof extra)[number]) => number) => Math.max(from, ...extra.map(of));
  const gx = low(x0, (b) => b.x - 1);
  const gy = low(y0, (b) => b.y - 1);
  const ground: FlowBox = { x: gx, y: gy, w: high(x1, (b) => b.x + b.w + 1) - gx, d: high(y1, (b) => b.y + b.d + 1) - gy };
  const view: Frame = {
    left: low(x0 - y1, (b) => b.x - b.y - b.d - 1),
    right: high(x1 - y0, (b) => b.x + b.w - b.y + 1),
    back: low(-3.4 - lift(Math.max(layout.h, F?.h ?? 0)), (b) => b.x + b.y - 1 - lift(b.h)),
    front: high(Math.max(w + 3 + y1, F ? x1 + F.y + F.d + 2 : 0), (b) => b.x + b.w + b.y + b.d + 1),
  };
  const decor = decorOf(layout, ground, view, rooms, sites);
  return { outside: { ground, cars, flags, rooms, sites, robots: world.investments.includes('usine-auto'), vehicles, decor }, view };
}
