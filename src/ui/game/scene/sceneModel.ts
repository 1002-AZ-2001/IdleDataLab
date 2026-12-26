/**
 * Modèle de la scène du bureau (lot 15) : ce qu'il faut dessiner, calculé depuis l'état du jeu.
 * Pur et testé ; la scène 3D (Scene3D.tsx) dessine ce modèle.
 */
import { SCALE, styleOf, type ArchId, type LocationId } from '../../../content/hardware';
import { activeContracts, calYear, companyDef, devProducts, locationDef, logoOf, seeded, type GameState, type Product } from '../../../game/engine';
import type { Logo } from '../../../content/logos';
import { MEGAPROJECTS } from '../../../content/career';

/** Couleurs de l'affiche murale par décennie (fond, motif). */
export const DECADE: Record<SceneProps['poster'], [string, string]> = {
  d70: ['#e07b39', '#f2c230'],
  d80: ['#d45a91', '#2f8fd0'],
  d90: ['#4f9d69', '#7a5bd1'],
  d00: ['#c9cdd2', '#2f6fb3'],
  d10: ['#fdf6e3', '#3aa676'],
};

/** Places des plantes : le long du bord avant, à gauche (loin du quai et de l'établi). */
export function plantSpots(L: Layout, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => [1.2 + i * 0.8, L.d - 0.55]);
}

/** Lieux dont la pièce est un modèle. */
export type RoomId = Extract<LocationId, 'garage' | 'atelier' | 'usine'>;

export interface Layout {
  w: number;
  d: number;
  h: number;
  /** Bureaux des employés (coin arrière du bureau). */
  seats: [number, number][];
  bench: [number, number];
  /** Pièce modelée avec Blender (lots 53 et 55) ; sinon, murs et meubles en pavés. */
  modeled?: RoomId;
  line: boolean;
  floor: string;
  floorLine: string;
  wallL: string;
  wallR: string;
  wallTop: string;
  plinthL: string;
  plinthR: string;
  /** Flux de fabrication (lot 19) : usine et campus, en coordonnées locales au bâtiment d'usine (lot 24). */
  flow?: FlowLayout;
  /** Bâtiment d'usine séparé des bureaux (lot 24), en coordonnées du monde. */
  factory?: FactoryBox;
}

export interface FactoryBox {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}

/** Boîte au sol, en cases. */
export interface FlowBox {
  x: number;
  y: number;
  w: number;
  d: number;
}
export interface FlowLayout {
  /** Début et fin de la chaîne d'assemblage (x), le long du mur du fond. */
  line: [number, number];
  reception: FlowBox;
  test: FlowBox;
  packing: FlowBox;
  dock: FlowBox;
  /** Camion garé dehors, contre le quai. */
  truck: FlowBox;
}

/** Disposition de chaque lieu ; le bureau du fondateur reste sous la fenêtre. */
export const LAYOUT: Record<LocationId, Layout> = {
  garage: { modeled: 'garage', w: 7, d: 6, h: 150, seats: [], bench: [4.3, 2.2], line: false, floor: '#f4b98a', floorLine: '#e9a777', wallL: '#5f9ea0', wallR: '#4f8b8e', wallTop: '#3f7275', plinthL: '#4c8487', plinthR: '#3f7679' },
  atelier: {
    modeled: 'atelier',
    w: 9,
    d: 7,
    h: 160,
    seats: [
      [2.6, 1.8],
      [0.25, 4.3],
      [2.6, 4.3],
      [4.95, 4.3],
    ],
    bench: [6.6, 1.6],
    line: false,
    floor: '#e7c99c',
    floorLine: '#d6b583',
    wallL: '#7d8fb8',
    wallR: '#6c7ea6',
    wallTop: '#55658a',
    plinthL: '#66779e',
    plinthR: '#5a6a90',
  },
  usine: {
    modeled: 'usine',
    w: 12,
    d: 9,
    h: 175,
    seats: [
      [2.6, 2.2],
      [4.95, 2.2],
      [7.3, 2.2],
      [9.65, 2.2],
      [0.25, 4.9],
      [2.6, 4.9],
      [4.95, 4.9],
      [7.3, 4.9],
    ],
    bench: [9.6, 5.4],
    line: true,
    flow: {
      line: [2, 6],
      reception: { x: 0.2, y: 0.2, w: 1.6, d: 1.2 },
      test: { x: 6.3, y: 0.2, w: 1.4, d: 0.9 },
      packing: { x: 6.3, y: 1.5, w: 1.4, d: 1 },
      dock: { x: 7.1, y: 2.8, w: 0.9, d: 2 },
      truck: { x: 8.3, y: 2.6, w: 2.2, d: 2.4 },
    },
    factory: { x: 13.2, y: -7.2, w: 8, d: 6, h: 175 },
    floor: '#cfd2c9',
    floorLine: '#bcc0b6',
    wallL: '#8d979c',
    wallR: '#7c868b',
    wallTop: '#636c71',
    plinthL: '#f2c230',
    plinthR: '#e0b020',
  },
  campus: {
    w: 14,
    d: 11,
    h: 185,
    // 16 postes : une rangée de 4 contre la chaîne, puis deux rangées de 6.
    seats: [
      [2.6, 2.2],
      [4.95, 2.2],
      [7.3, 2.2],
      [9.65, 2.2],
      [0.25, 4.9],
      [2.6, 4.9],
      [4.95, 4.9],
      [7.3, 4.9],
      [9.65, 4.9],
      [11.6, 4.9],
      [0.25, 7.6],
      [2.6, 7.6],
      [4.95, 7.6],
      [7.3, 7.6],
      [9.65, 7.6],
      [11.6, 7.6],
    ],
    bench: [9.1, 9.5],
    line: true,
    flow: {
      line: [2, 7],
      reception: { x: 0.2, y: 0.2, w: 1.6, d: 1.2 },
      test: { x: 7.3, y: 0.2, w: 1.4, d: 0.9 },
      packing: { x: 7.3, y: 1.5, w: 1.4, d: 1 },
      dock: { x: 8.1, y: 2.8, w: 0.9, d: 2 },
      truck: { x: 9.3, y: 2.6, w: 2.2, d: 2.4 },
    },
    factory: { x: 15.2, y: -8.2, w: 9, d: 7, h: 185 },
    floor: '#dfe3e6',
    floorLine: '#cdd2d6',
    wallL: '#6f8fa8',
    wallR: '#5f7e96',
    wallTop: '#4b677d',
    plinthL: '#2f8fd0',
    plinthR: '#2276ad',
  },
};

/** Lumière de chaque lieu : ciel, soleil, puis ombres (demi-largeur couverte, finesse, décalage contre les rayures). */
const PLAIN = { sky: 0.45, sun: 1.15, sunColor: '#ffffff', span: 24, map: 1024, bias: 0 };
const WARM = { sky: 0.8, sun: 2, sunColor: '#fff1d6', map: 2048, bias: 0.03 };
export const LIGHTS: Record<LocationId, typeof PLAIN> = {
  garage: { ...WARM, span: 11 },
  atelier: { ...WARM, span: 12 },
  usine: { ...WARM, span: 18 },
  campus: PLAIN,
};

/** Palette commune des meubles et du fondateur. */
export const C = {
  floor: '#f4b98a',
  floorLine: '#e9a777',
  wallL: '#5f9ea0',
  wallR: '#4f8b8e',
  wallTop: '#3f7275',
  wood: '#c98a52',
  woodSide: '#a96f3d',
  woodTop: '#dca06a',
  carton: '#d7a565',
  cartonSide: '#b8864a',
  cartonTop: '#e6bc80',
  hoodie: '#f5c518',
  hoodieShade: '#d9a90b',
  jeans: '#35507a',
  skin: '#f0c19b',
  hair: '#4a3020',
};

export interface Look {
  hoodie: string;
  shade: string;
  hair: string;
  skin: string;
  /** Coiffure : courte, longue ou chignon. */
  cut: 0 | 1 | 2;
}
export const FOUNDER: Look = { hoodie: C.hoodie, shade: C.hoodieShade, hair: C.hair, skin: C.skin, cut: 0 };
const HOODIES = [
  ['#e85d4a', '#c94a39'],
  ['#4f9d69', '#3d8155'],
  ['#7a5bd1', '#6247b3'],
  ['#2f8fd0', '#2276ad'],
  ['#e08a2e', '#c2741f'],
  ['#d45a91', '#b6477a'],
];
const HAIRS = ['#4a3020', '#1f1a17', '#a0642b', '#d9b26a', '#6b3a2a'];
const SKINS = ['#f0c19b', '#d9a07a', '#a8714f', '#7a4e34', '#f5d0b0'];
export function lookOf(name: string): Look {
  const r = (k: string) => seeded(`look:${name}:${k}`);
  const h = HOODIES[Math.floor(r('h') * HOODIES.length)];
  return { hoodie: h[0], shade: h[1], hair: HAIRS[Math.floor(r('c') * HAIRS.length)], skin: SKINS[Math.floor(r('s') * SKINS.length)], cut: Math.floor(r('cut') * 3) as Look['cut'] };
}

/** Poste de travail selon le métier (lot 19). */
export type Station = 'bureau' | 'soudure' | 'dessin' | 'labo';
/** Écrans : phosphore vert, cathodique couleur, puis écran plat. */
export type ScreenEra = 'vert' | 'couleur' | 'plat';
export interface SceneProps {
  phone: 'cadran' | 'touches' | 'smartphone';
  poster: 'd70' | 'd80' | 'd90' | 'd00' | 'd10';
  plants: number;
  water: boolean;
}
export interface SceneFlow extends FlowLayout {
  /** Cartons prêts, selon les ventes de la semaine précédente. */
  cartons: 0 | 1 | 2 | 3;
  /** Des ventes la semaine précédente : le camion est au quai. */
  shipping: boolean;
}

/** Écrans verts avant 1984, cathodiques couleur jusqu'en 2003, plats dès 2004 (année où ils dépassent les cathodiques). */
export function screenEra(year: number): ScreenEra {
  return year < 1984 ? 'vert' : year < 2004 ? 'couleur' : 'plat';
}

/** Cartons sur la table d'emballage : 0, 1 dès 1 unité, 2 dès 100, 3 dès 1 000. */
export function cartonsFor(units: number): 0 | 1 | 2 | 3 {
  return units >= 1000 * SCALE ? 3 : units >= 100 * SCALE ? 2 : units >= 1 ? 1 : 0;
}

// ------------------------------------------------------------------ Extérieur (lot 20)

export type BuildingKind = 'bureau-etudes' | 'labo-rd' | 'centre-design' | 'siege' | 'musee' | 'bureaux' | 'cafeteria';
export interface SceneBuilding extends FlowBox {
  kind: BuildingKind;
  h: number;
  label: string;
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
/** Drapeau d'une filiale : largeur en cases, hauteurs en pixels du modèle. */
export const FLAG = { w: 0.72, h: 40, mast: 130 };
/** Enseigne au-dessus du mur du fond (lot 54). */
export interface SceneSign {
  name: string;
  logo: Logo;
}
export interface SceneOutside {
  /** Terrain (herbe) autour de la pièce. */
  ground: FlowBox;
  /** Parking : le fondateur puis un par employé, dans la limite des places. */
  cars: SceneCar[];
  /** Un mât par filiale. */
  flags: SceneFlag[];
  /** Bâtiments derrière les murs : investissements et annexes du campus. */
  buildings: SceneBuilding[];
  /** Grands chantiers, en construction ou finis (lot 39). */
  sites: SceneSite[];
  /** Kiosque du réseau de boutiques. */
  kiosk: FlowBox | null;
  /** Usine automatisée : bras robotisés en plus sur la chaîne. */
  robots: boolean;
  /** Routes d'export ouvertes (lot 24) : semi-remorque, conteneurs, avion-cargo devant l'usine. */
  vehicles: SceneVehicle[];
}
export interface SceneVehicle extends FlowBox {
  kind: 'semi' | 'containers' | 'plane';
}
export interface SceneView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  h: number;
}

export type CameraView = 'all' | 'office' | 'factory';

/** Bornes dans les axes de projection isométrique. Les coins vides du terrain
 * entre les deux bâtiments n’ont pas à dicter la hauteur du cadrage. */
export function frameScene(layout: Layout, view: SceneView, focus: CameraView) {
  const factory = layout.factory;
  if (factory && focus === 'factory') {
    const { x, y, d, h } = factory;
    return { left: x - y - d - 1, right: view.x1 - y, back: x + y - 1, front: view.x1 + y + d + 1, h };
  }
  if (factory && focus === 'office') {
    return { left: -layout.d - 1, right: layout.w + 1, back: -1.5, front: layout.w + layout.d + 1, h: layout.h };
  }
  return {
    left: view.x0 - view.y1, right: view.x1 - view.y0,
    back: -3.4, front: Math.max(layout.w + 3 + view.y1, factory ? view.x1 + factory.y + factory.d + 2 : 0),
    h: view.h,
  };
}

export function benchWidth(layout: Layout) {
  return layout === LAYOUT.campus ? 2.4 : 1.6;
}

export function prototypeX(width: number, count: number, index: number) {
  return width / 2 + (index - (count - 1) / 2) * 0.76;
}

/** Clé stable du cadrage : la caméra ne se recadre que si ces bornes changent (pas à chaque semaine). */
export function viewKey(v: SceneView): string {
  return [v.x0, v.y0, v.x1, v.y1, v.h].join(',');
}

const BUILDINGS: Record<BuildingKind, { label: string; w: number; d: number; h: number; side: 'left' | 'right' }> = {
  'bureau-etudes': { label: 'Bureau d’études', w: 2.5, d: 2.5, h: 200, side: 'left' },
  'labo-rd': { label: 'Laboratoire R&D', w: 2.5, d: 2.5, h: 200, side: 'left' },
  'centre-design': { label: 'Centre de design', w: 2.5, d: 2.5, h: 200, side: 'left' },
  siege: { label: 'Siège', w: 2, d: 2, h: 340, side: 'right' },
  musee: { label: 'Musée de l’informatique', w: 2.5, d: 2.5, h: 170, side: 'right' },
  bureaux: { label: 'Bureaux du campus', w: 2.5, d: 2.5, h: 220, side: 'right' },
  cafeteria: { label: 'Cafétéria', w: 2.5, d: 2.5, h: 130, side: 'right' },
};
/** Emprise des grands chantiers (lot 39) : une case fixe par chantier, sur deux rangées derrière les annexes. */
const SITES: Record<string, { w: number; d: number; h: number }> = {
  fonderie: { w: 3.2, d: 2.8, h: 150 },
  fondation: { w: 3.2, d: 2.8, h: 100 },
  datacenter: { w: 3.8, d: 2.4, h: 110 },
  'labo-ia': { w: 2.8, d: 2.8, h: 190 },
  'campus-monumental': { w: 4, d: 4, h: 120 },
  satellites: { w: 3.2, d: 3.2, h: 240 },
};
const SITE_SLOT = 4.2;

function sitesOf(world: GameState): SceneSite[] {
  const sites = MEGAPROJECTS.flatMap((def, i): SceneSite[] => {
    const m = world.megaprojects.find((x) => x.id === def.id);
    const box = SITES[def.id];
    if (!m || !box) return [];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * SITE_SLOT + (SITE_SLOT - 0.2 - box.w) / 2;
    const y = -3.6 - (row + 1) * SITE_SLOT + (SITE_SLOT - 0.2 - box.d) / 2;
    return [{ kind: def.id, label: def.label, x, y, w: box.w, d: box.d, h: box.h, progress: Math.min(1, m.paid / def.cost), status: m.status }];
  });
  // De l'arrière vers l'avant.
  return sites.sort((a, b) => a.x + a.y - (b.x + b.y));
}

const CAR_COLORS = ['#c8443a', '#2f6fb3', '#f2c230', '#3aa676', '#e9e4d8', '#2b2a33', '#7a5bd1', '#e07b39'];

function outsideOf(world: GameState, layout: Layout, flow: SceneFlow | null): { outside: SceneOutside; view: SceneView } {
  const { w, d } = layout;
  const F = layout.factory;
  // Lot 24 : véhicules des routes d'export devant l'usine.
  const vehicles: SceneVehicle[] = F
    ? [
        ...(world.routes.includes('camion') ? [{ kind: 'semi' as const, x: F.x + 2.3, y: F.y + F.d + 0.7, w: 2.8, d: 1 }] : []),
        ...(world.routes.includes('bateau') ? [{ kind: 'containers' as const, x: F.x + 5.5, y: F.y + F.d + 0.6, w: 1.6, d: 1.4 }] : []),
        ...(world.routes.includes('avion') ? [{ kind: 'plane' as const, x: F.x + 1, y: F.y + F.d + 2.4, w: 3.4, d: 2.6 }] : []),
      ]
    : [];
  const x1 = Math.max(w + 3, F && flow ? F.x + flow.truck.x + flow.truck.w + 0.3 : 0, F ? F.x + F.w + 0.3 : 0, ...vehicles.map((v) => v.x + v.w + 0.3));
  const view0 = { x0: -3.4, y0: Math.min(-3.4, F ? F.y - 0.4 : 0), x1, y1: Math.max(d + 2.8, ...vehicles.map((v) => v.y + v.d + 0.3)) };
  const ground: FlowBox = { x: view0.x0, y: view0.y0, w: view0.x1 - view0.x0, d: view0.y1 - view0.y0 };
  const places = Math.floor((w + 2 - 0.5 - 0.9) / 1.2) + 1;
  const drivers = ['Fondateur', ...world.staff.map((e) => e.name)].slice(0, places);
  const cars: SceneCar[] = drivers.map((name, i) => ({ x: 0.5 + i * 1.2, y: d + 0.9, w: 0.9, d: 1.5, color: CAR_COLORS[Math.floor(seeded(`car:${name}`) * CAR_COLORS.length)] }));
  const flags: SceneFlag[] = world.subsidiaries.map((s, i) => ({
    company: s.company,
    label: companyDef(s.company).label,
    x: 0.4 + i * 0.85,
    y: d + 0.3,
  }));
  const kinds: BuildingKind[] = (['bureau-etudes', 'labo-rd', 'centre-design', 'siege', 'musee'] as const).filter((k) => world.investments.includes(k));
  if (world.location === 'campus') kinds.push('bureaux', 'cafeteria');
  let left = 0;
  let right = 0;
  const buildings: SceneBuilding[] = kinds.map((kind) => {
    const b = BUILDINGS[kind];
    if (b.side === 'left') {
      const y = 0.5 + 2.9 * left++;
      return { kind, label: b.label, h: b.h, x: -0.6 - b.w, y, w: b.w, d: b.d };
    }
    const x = 0.5 + 2.9 * right++;
    return { kind, label: b.label, h: b.h, x, y: -0.6 - b.d, w: b.w, d: b.d };
  });
  const kiosk = world.investments.includes('boutiques') ? (F ? { x: F.x + 0.3, y: F.y + F.d + 0.6, w: 1.6, d: 1.2 } : { x: w + 0.6, y: d - 2, w: 1.6, d: 1.2 }) : null;
  const sites = sitesOf(world);
  const h = Math.max(layout.h, ...buildings.map((b) => b.h), ...sites.map((b) => b.h + 60));
  const hh = Math.max(h, F?.h ?? 0);
  const y0 = Math.min(view0.y0, ...sites.map((b) => b.y - 0.4));
  const ground2: FlowBox = { ...ground, y: y0, d: view0.y1 - y0 };
  return { outside: { ground: ground2, cars, flags, buildings, sites, kiosk, robots: world.investments.includes('usine-auto'), vehicles }, view: { ...view0, y0, h: hh } };
}

const STATION_NAME: Record<Exclude<Station, 'bureau'>, string> = { soudure: 'poste électronique', dessin: 'table à dessin', labo: 'labo' };

export interface SceneDesk {
  seat: number;
  station: Station;
  x: number;
  y: number;
  look: Look;
  name: string;
  founder: boolean;
}

export interface SceneProto {
  id: string;
  arch: ArchId;
  hex: string;
  finish: string;
  shape: string;
  /** Faux si le produit n'a pas encore d'esthétique (simple prototype). */
  styled: boolean;
  product: Product;
}

export interface ScenePoster {
  id: string;
  name: string;
  arch: ArchId;
  style: Product['style'];
  score: number;
  /** Sorti la semaine en cours ou la précédente : confettis. */
  fresh: boolean;
  /** Ventes la semaine précédente : pièce « € ». */
  selling: boolean;
  fans: number;
  product: Product;
}

export interface SceneModel {
  location: LocationId;
  layout: Layout;
  /** Fondateur (seat 0) puis employés, triés de l'arrière vers l'avant. */
  desks: SceneDesk[];
  /** Écrans à phosphore vert avant les interfaces graphiques (1984). */
  retro: boolean;
  screens: ScreenEra;
  props: SceneProps;
  /** Usine et campus : de la réception au quai. */
  flow: SceneFlow | null;
  /** Extérieur : terrain, parking, drapeaux des filiales, bâtiments (lot 20). */
  outside: SceneOutside;
  /** Bâtiment d'usine séparé (lot 24) : null au garage et à l'atelier. */
  factory: FactoryBox | null;
  sign: SceneSign;
  /** Bornes de cadrage (pièce et extérieur). */
  view: SceneView;
  /** Un contrat est en cours : dossier sur le bureau du fondateur. */
  folder: boolean;
  /** Au plus 2 prototypes sur l'établi. */
  protos: SceneProto[];
  shipment: boolean;
  /** Toujours 3 cases : les 3 derniers produits sortis. */
  posters: (ScenePoster | null)[];
  /** Campagne ou stand payé la semaine en cours ou la précédente. */
  promo: boolean;
  /** Description pour lecteur d'écran. */
  desc: string;
  /** Libellés des trois cibles cliquables (bureau, établi, mur des produits). */
  labels: { desk: string; bench: string; wall: string };
}

/** « prototype de « Nom », forme » : libellé d'un produit sur l'établi. */
export function protoLabel(p: Product): string {
  const shape = p.style && styleOf(p.arch).shapes.find((o) => o.id === p.style!.shape)?.label;
  return shape ? `prototype de « ${p.name} », ${shape.toLowerCase()}` : `prototype de « ${p.name} »`;
}

export function sceneOf(world: GameState): SceneModel {
  const layout = LAYOUT[world.location];
  const released = world.products.filter((p) => p.status === 'market' || p.status === 'retired').slice(-3);
  const devs = devProducts(world);
  const deal = activeContracts(world)[0];
  const promo = world.ledger.some((e) => e.week >= world.week - 1 && (e.id.includes(':pub:') || e.id.endsWith(':stand')));
  const label = locationDef(world.location).label;
  const desc = `${label}. ${devs.length ? devs.map((p) => `« ${p.name} »`).join(' et ') + ' en développement.' : 'Aucun produit en développement.'}${deal ? ' Un contrat en cours sur le bureau.' : ''} ${world.staff.length} employé(s). ${released.length} produit(s) affiché(s) au mur.`;
  const desks: SceneDesk[] = [
    { seat: 0, station: 'bureau' as Station, x: 0.25, y: 1.8, look: FOUNDER, name: 'Fondateur', founder: true },
    ...world.staff.slice(0, layout.seats.length).map((e, i) => {
      const station: Station = e.role === 'chercheur' ? 'labo' : e.tech >= e.design ? 'soudure' : 'dessin';
      return {
        seat: i + 1,
        station,
        x: layout.seats[i][0],
        y: layout.seats[i][1],
        look: e.role === 'chercheur' ? { ...lookOf(e.name), hoodie: '#f4f1ea', shade: '#d8d2c6' } : lookOf(e.name),
        name: `${e.role === 'chercheur' ? `${e.name}, chercheur` : e.name}, ${STATION_NAME[station]}`,
        founder: false,
      };
    }),
  ].sort((a, b) => a.x + a.y - (b.x + b.y));
  const year = calYear(world);
  const screens = screenEra(year);
  const props: SceneProps = {
    phone: year < 1980 ? 'cadran' : year < 2010 ? 'touches' : 'smartphone',
    poster: year < 1980 ? 'd70' : year < 1990 ? 'd80' : year < 2000 ? 'd90' : year < 2010 ? 'd00' : 'd10',
    plants: ({ garage: 0, atelier: 1, usine: 2, campus: 3 } as const)[world.location],
    water: world.location === 'usine' || world.location === 'campus',
  };
  const units = world.products.reduce((t, p) => t + (p.history.find((h) => h.week === world.week - 1)?.units ?? 0), 0);
  const flow: SceneFlow | null = layout.flow ? { ...layout.flow, cartons: cartonsFor(units), shipping: units > 0 } : null;
  const shipment = units > 0 && world.products.some(p => p.history.find(h => h.units > 0)?.week === world.week - 1);
  const protos: SceneProto[] = devs
    .filter((p) => p.status !== 'conception' && p.status !== 'needHardware')
    .map((p) => {
      const st = styleOf(p.arch);
      return {
        id: p.id,
        arch: p.arch,
        hex: p.style ? st.colors.find((c) => c.id === p.style!.color)?.hex ?? '#9aa1a9' : '#c9c2b6',
        finish: p.style?.finish ?? 'plastique',
        shape: p.style?.shape ?? 'compact',
        styled: !!p.style,
        product: p,
      };
    });
  const posters: (ScenePoster | null)[] = [0, 1, 2].map((i) => {
    const p = released[i];
    if (!p) return null;
    return {
      id: p.id,
      name: p.name,
      arch: p.arch,
      style: p.style,
      score: p.score ?? 0,
      fresh: p.releaseWeek !== null && world.week - p.releaseWeek <= 1,
      selling: p.status === 'market' && (p.history.find((h) => h.week === world.week - 1)?.units ?? 0) > 0,
      fans: p.fansGained,
      product: p,
    };
  });
  const labels = {
    desk: 'Bureau : statistiques, journal et partie',
    bench: protos.length ? `Établi : ${protos.map(p => protoLabel(p.product)).join(', ')}.` : 'Établi vide.',
    wall: `Mur des produits : ${released.length ? released.map((p) => `« ${p.name} »`).join(', ') : 'aucun produit'}. Ouvrir les statistiques.`,
  };
  const { outside, view } = outsideOf(world, layout, flow);
  const sign: SceneSign = { name: world.companyName, logo: logoOf(world) };
  return { location: world.location, layout, desks, retro: screens === 'vert', screens, props, flow, outside, view, factory: layout.factory ?? null, sign, folder: !!deal, protos, shipment, posters, promo, desc, labels };
}
