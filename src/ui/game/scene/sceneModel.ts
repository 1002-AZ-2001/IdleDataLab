/**
 * Modèle de la scène du bureau (lot 15) : ce qu'il faut dessiner, calculé depuis l'état du jeu.
 * Pur et testé ; la scène 3D (Scene3D.tsx) dessine ce modèle.
 */
import { SCALE, styleOf, type ArchId, type LocationId } from '../../../content/hardware';
import { activeContracts, calYear, devProducts, locationDef, logoOf, seeded, type GameState, type Product } from '../../../game/engine';
import type { Logo } from '../../../content/logos';
import { EQUIPMENT, equipmentOf, flowOf, type Equipment } from './equipment';
import { levelsOf, outsideOf, type SceneOutside } from './map';

/** Couleurs de l'affiche murale par décennie (fond, motif). */
export const DECADE: Record<SceneProps['poster'], [string, string]> = {
  d70: ['#e07b39', '#f2c230'],
  d80: ['#d45a91', '#2f8fd0'],
  d90: ['#4f9d69', '#7a5bd1'],
  d00: ['#c9cdd2', '#2f6fb3'],
  d10: ['#fdf6e3', '#3aa676'],
};

export interface Layout {
  w: number;
  d: number;
  h: number;
  /** Bureaux des employés (coin arrière du bureau). */
  seats: [number, number][];
  bench: [number, number];
  line: boolean;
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

/** Halle de production (lot 58) : 22 × 14 m, la même à l'usine et au campus. */
const HALL = { w: 20, d: 13 };
const PRODUCTION: FlowLayout = {
  line: [2, 14],
  reception: { x: 0.2, y: 0.2, w: 1.6, d: 1.2 },
  test: { x: 14.5, y: 0.2, w: 1.4, d: 0.9 },
  packing: { x: 14.5, y: 1.5, w: 1.4, d: 1 },
  dock: { x: 19.1, y: 2.2, w: 0.9, d: 2 },
  truck: { x: 20.4, y: 2.05, w: 7.3, d: 2.3 },
};

/** Disposition de chaque lieu ; le bureau du fondateur reste sous la fenêtre. */
export const LAYOUT: Record<LocationId, Layout> = {
  garage: { w: 7, d: 6, h: 150, seats: [], bench: [4.3, 2.2], line: false },
  atelier: {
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
  },
  usine: {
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
    flow: PRODUCTION,
    factory: { x: 16.6, y: -13, ...HALL, h: 175 },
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
    flow: PRODUCTION,
    factory: { x: 19.6, y: -13, ...HALL, h: 185 },
  },
};

export interface Look {
  hoodie: string;
  shade: string;
  hair: string;
  skin: string;
  /** Coiffure : courte, longue ou chignon. */
  cut: 0 | 1 | 2;
}
export const FOUNDER: Look = { hoodie: '#f5c518', shade: '#d9a90b', hair: '#4a3020', skin: '#f0c19b', cut: 0 };
const HOODIES = [
  ['#e85d4a', '#c94a39'],
  ['#4f9d69', '#3d8155'],
  ['#7a5bd1', '#6247b3'],
  ['#2f8fd0', '#2276ad'],
  ['#e08a2e', '#c2741f'],
  ['#d45a91', '#b6477a'],
];
export const HAIRS = ['#4a3020', '#1f1a17', '#a0642b', '#d9b26a', '#6b3a2a'];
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
}
export interface SceneFlow extends FlowLayout {
  /** Cartons prêts, selon les ventes de la semaine précédente. */
  cartons: 0 | 1 | 2 | 3;
  /** Des ventes la semaine précédente : le camion est au quai. */
  shipping: boolean;
  /** Achats visibles dans la halle et la cour (lot 59). */
  owned: Equipment[];
}

/** Écrans verts avant 1984, cathodiques couleur jusqu'en 2003, plats dès 2004 (année où ils dépassent les cathodiques). */
export function screenEra(year: number): ScreenEra {
  return year < 1984 ? 'vert' : year < 2004 ? 'couleur' : 'plat';
}

/** Cartons sur la table d'emballage : 0, 1 dès 1 unité, 2 dès 100, 3 dès 1 000. */
export function cartonsFor(units: number): 0 | 1 | 2 | 3 {
  return units >= 1000 * SCALE ? 3 : units >= 100 * SCALE ? 2 : units >= 1 ? 1 : 0;
}

/** Enseigne au-dessus du mur du fond (lot 54). */
export interface SceneSign {
  name: string;
  logo: Logo;
}

export function benchWidth(layout: Layout) {
  return layout === LAYOUT.campus ? 2.4 : 1.6;
}

export function prototypeX(width: number, count: number, index: number) {
  return width / 2 + (index - (count - 1) / 2) * 0.76;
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
  /** Extérieur : terrain, parking, drapeaux des filiales, pièces annexes (lots 20, 57 et 58). */
  outside: SceneOutside;
  /** Bâtiment d'usine séparé (lot 24) : null au garage et à l'atelier. */
  factory: FactoryBox | null;
  sign: SceneSign;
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
  const owned = layout.flow ? equipmentOf(world) : [];
  const outside = outsideOf(world, layout, owned);
  const state = (kind: string) => {
    const r = outside.rooms.find((x) => x.kind === kind)!;
    return r.stage === 'fini' ? r.label : `${r.label} (${r.paused ? 'en pause' : 'en chantier'})`;
  };
  const floors = levelsOf(world).slice(1).map((l, i) => ` Étage ${i + 1}, ${l.label.toLowerCase()} : ${l.rooms.map(state).join(', ')}.`).join('');
  const seen = [...(outside.vehicles.some((v) => v.part === 'peniche') ? ['port'] : []), ...(outside.vehicles.some((v) => v.part === 'avion') ? ['aéroport'] : [])];
  const around = seen.length ? ` Autour : ${seen.join(', ')}.` : '';
  const inside = owned.filter((id) => id !== 'conteneurs').map((id) => EQUIPMENT[id]);
  const hall = `${inside.length ? ` Dans la halle : ${inside.join(', ')}.` : ''}${owned.includes('conteneurs') ? ` Dans la cour : ${EQUIPMENT.conteneurs}.` : ''}`;
  const desc = `${label}. ${devs.length ? devs.map((p) => `« ${p.name} »`).join(' et ') + ' en développement.' : 'Aucun produit en développement.'}${deal ? ' Un contrat en cours sur le bureau.' : ''} ${world.staff.length} employé(s). ${released.length} produit(s) affiché(s) au mur.${hall}${floors}${around}`;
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
  };
  const units = world.products.reduce((t, p) => t + (p.history.find((h) => h.week === world.week - 1)?.units ?? 0), 0);
  const flow: SceneFlow | null = layout.flow ? { ...flowOf(layout.flow, owned), cartons: cartonsFor(units), shipping: units > 0, owned } : null;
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
  const sign: SceneSign = { name: world.companyName, logo: logoOf(world) };
  return { location: world.location, layout, desks, retro: screens === 'vert', screens, props, flow, outside, factory: layout.factory ?? null, sign, folder: !!deal, protos, shipment, posters, promo, desc, labels };
}
