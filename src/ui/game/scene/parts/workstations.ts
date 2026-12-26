/** Postes de travail et voitures : quelle partie de modèle va où, et de quelle couleur. Pur, sans three.js. */
import type { SceneCar } from '../map';
import type { SceneDesk, SceneProps, ScreenEra, Station } from '../sceneModel';
import type { ModelPart } from './modelNames';

export interface Spot {
  seat: number;
  x: number;
  y: number;
  color: string;
}
/** Une partie répétée à plusieurs endroits, en un seul appel de dessin. */
export interface Batch {
  part: ModelPart;
  spots: Spot[];
}
export interface StationOptions {
  screens: ScreenEra;
  working: boolean;
  hover: boolean;
  phone: SceneProps['phone'];
  folder: boolean;
}

const WHITE = '#ffffff';
/** Écran en veille : le même dessin, presque éteint. */
const ASLEEP = '#4a525c';
const TINTS: Record<Station, { top: string; legs: string; drawers: string }> = {
  bureau: { top: '#e0a56c', legs: '#96613a', drawers: '#ecdfc6' },
  dessin: { top: '#e0a56c', legs: '#96613a', drawers: '#ecdfc6' },
  labo: { top: '#f6f4ee', legs: '#c6ced6', drawers: '#eef1f4' },
  soudure: { top: '#7a8494', legs: '#4d5563', drawers: '#e06252' },
};
const HOVER_TOP = '#ffd9a0';
/** Milieu de l'écran, depuis le bord du bureau : centré, ou décalé pour laisser la place à l'outil du métier. */
const SCREEN_Y: Record<Station, number | null> = { bureau: 0.8, dessin: 0.48, soudure: 0.48, labo: null };

export function workstations(desks: SceneDesk[], { screens, working, hover, phone, folder }: StationOptions): Batch[] {
  const batches = new Map<ModelPart, Spot[]>();
  const put = (part: ModelPart, { seat, x, y }: SceneDesk, color = WHITE, dy = 0) => {
    const spots = batches.get(part) ?? [];
    spots.push({ seat, x, y: y + dy, color });
    batches.set(part, spots);
  };
  const lit = working ? WHITE : ASLEEP;
  for (const desk of desks) {
    const { station, look, founder } = desk;
    const tint = TINTS[station];
    put('plateau', desk, hover ? HOVER_TOP : tint.top);
    put('pieds', desk, tint.legs);
    put('caisson', desk, tint.drawers);
    if (station !== 'bureau') put(station, desk);
    if (station === 'soudure') put('dalle-scope', desk, lit);
    const screenY = SCREEN_Y[station];
    if (screenY !== null) {
      put(`ecran-${screens}`, desk, WHITE, screenY);
      put(`dalle-${screens}`, desk, lit, screenY);
    }
    if (founder) put(`tel-${phone}`, desk);
    if (founder && folder) put('dossier', desk);
    put('assise', desk);
    put('buste', desk, look.hoodie);
    put('bras', desk, look.shade);
    put('mains', desk, look.skin);
    put('tete', desk, look.skin);
    put(`coiffure-${look.cut}`, desk, look.hair);
  }
  return [...batches].map(([part, spots]) => ({ part, spots }));
}

/** Voitures garées : la carrosserie prend la couleur de chacune. */
export function parked(cars: SceneCar[]): Batch[] {
  const spots = (tint: (c: SceneCar) => string) => cars.map((c, seat) => ({ seat, x: c.x, y: c.y, color: tint(c) }));
  return [
    { part: 'voiture-caisse', spots: spots((c) => c.color) },
    { part: 'voiture-details', spots: spots(() => WHITE) },
  ];
}
