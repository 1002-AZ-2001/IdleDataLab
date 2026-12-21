/**
 * Grands chantiers (lot 39) : volumes en pavés, partagés par la 3D et le plan 2D.
 * En construction, la structure monte avec l'avancement, entourée d'échafaudages et d'une grue ;
 * fini, chaque chantier a sa silhouette. Tout tient dans l'emprise du chantier.
 */
import type { SceneSite } from './sceneModel';

export type SiteBox = { x: number; y: number; z?: number; w: number; d: number; h: number; color: string };

export const CRANE = '#f2c230';
export const PAUSE_SIGN = '#c8443a';
const SCAFFOLD = '#c9a25b';
export const CONCRETE = '#b8b2a6';
const SLAB = '#9b968c';
const GLASS = '#bfe3f2';
const GREEN = '#7fae6a';

/** Couleurs lumineuses (fenêtres, cœur du laboratoire d'IA) : la 3D les fait briller. */
export const GLOWING = new Set([GLASS, '#a58cf0']);

type Base = Pick<SceneSite, 'kind' | 'x' | 'y' | 'w' | 'd' | 'h' | 'progress' | 'status'>;

function finished(s: Base): SiteBox[] {
  const { x, y, w, d, h } = s;
  switch (s.kind) {
    case 'fonderie':
      return [
        { x, y, w, d, h: h - 40, color: '#f4f3ee' },
        { x: x + 0.3, y: y + 0.3, z: h - 40, w: w - 0.6, d: d - 0.6, h: 10, color: '#d6d3cb' },
        { x: x + 0.4, y: y + 0.4, z: h - 30, w: 0.35, d: 0.35, h: 30, color: '#9aa1a9' },
        { x: x + 1.0, y: y + 0.4, z: h - 30, w: 0.35, d: 0.35, h: 30, color: '#9aa1a9' },
        { x: x + 0.2, y: y + d - 0.02, z: 30, w: w - 0.4, d: 0.02, h: 20, color: GLASS },
      ];
    case 'fondation':
      return [
        { x, y, w: w * 0.55, d, h, color: '#e8d7b6' },
        { x: x + w * 0.55, y, w: w * 0.45, d, h: 2, color: GREEN },
        { x: x + w * 0.7, y: y + 0.6, w: 0.1, d: 0.1, h: 30, color: '#7a5a3a' },
        { x: x + w * 0.62, y: y + 0.45, z: 30, w: 0.4, d: 0.4, h: 30, color: '#4f8a3f' },
        { x: x + w * 0.82, y: y + d - 1, w: 0.1, d: 0.1, h: 30, color: '#7a5a3a' },
        { x: x + w * 0.74, y: y + d - 1.15, z: 30, w: 0.4, d: 0.4, h: 30, color: '#4f8a3f' },
        { x: x + 0.2, y: y + d - 0.02, z: 20, w: w * 0.55 - 0.4, d: 0.02, h: h - 40, color: GLASS },
      ];
    case 'datacenter':
      return [
        { x, y, w, d, h: h - 20, color: '#8c96a3' },
        ...[0, 1, 2, 3].map((i) => ({ x: x + 0.3 + i * ((w - 0.6) / 4), y: y + 0.4, z: h - 20, w: (w - 0.6) / 4 - 0.15, d: d - 0.8, h: 20, color: '#4a515c' })),
        { x: x + 0.2, y: y + d - 0.02, z: 15, w: w - 0.4, d: 0.02, h: 8, color: '#52d17a' },
      ];
    case 'labo-ia':
      return [
        { x, y, w, d, h: 8, color: '#d8d4ca' },
        { x: x + 0.1, y: y + 0.1, z: 8, w: w - 0.2, d: d - 0.2, h: h - 18, color: GLASS },
        { x: x + w / 2 - 0.45, y: y + d / 2 - 0.45, z: 30, w: 0.9, d: 0.9, h: h - 70, color: '#a58cf0' },
        { x, y, z: h - 10, w, d, h: 10, color: '#2b2a33' },
      ];
    case 'campus-monumental':
      return [
        { x, y, w, d, h: 2, color: GREEN },
        { x, y, w, d: 0.8, h, color: '#e9e4d8' },
        { x, y: y + d - 0.8, w, d: 0.8, h, color: '#e9e4d8' },
        { x, y: y + 0.8, w: 0.8, d: d - 1.6, h, color: '#e9e4d8' },
        { x: x + w - 0.8, y: y + 0.8, w: 0.8, d: d - 1.6, h, color: '#e9e4d8' },
        { x: x + 0.1, y: y + d - 0.02, z: 20, w: w - 0.2, d: 0.02, h: h - 40, color: GLASS },
        { x: x + w / 2 - 0.2, y: y + d / 2 - 0.2, w: 0.1, d: 0.1, h: 40, color: '#7a5a3a' },
        { x: x + w / 2 - 0.45, y: y + d / 2 - 0.45, z: 40, w: 0.6, d: 0.6, h: 40, color: '#4f8a3f' },
      ];
    case 'satellites':
    default:
      return [
        { x, y, w, d, h: 30, color: '#d8d4ca' },
        { x: x + 0.5, y: y + 0.5, z: 30, w: 0.2, d: 0.2, h: 60, color: '#9aa1a9' },
        { x: x + 0.1, y: y + 0.1, z: 90, w: 1.0, d: 1.0, h: 8, color: '#f4f3ee' },
        { x: x + w - 1.2, y: y + d - 1.2, z: 30, w: 0.2, d: 0.2, h: 50, color: '#9aa1a9' },
        { x: x + w - 1.6, y: y + d - 1.6, z: 80, w: 1.0, d: 1.0, h: 8, color: '#f4f3ee' },
        { x: x + w - 0.5, y: y + 0.3, z: 30, w: 0.12, d: 0.12, h: h - 30, color: '#c8443a' },
      ];
  }
}

function underConstruction(s: Base): SiteBox[] {
  const { x, y, w, d, h } = s;
  const top = Math.max(8, Math.round(h * s.progress));
  const boxes: SiteBox[] = [
    { x, y, w, d, h: 4, color: SLAB },
    { x: x + 0.3, y: y + 0.3, z: 4, w: w - 0.6, d: d - 0.6, h: top - 4, color: CONCRETE },
  ];
  // Échafaudages : poteaux aux coins et au milieu des faces visibles, lisses tous les 30.
  const poles = [
    [x + 0.15, y + 0.15], [x + w - 0.21, y + 0.15], [x + 0.15, y + d - 0.21], [x + w - 0.21, y + d - 0.21], [x + w / 2, y + d - 0.21], [x + w - 0.21, y + d / 2],
  ];
  for (const [px, py] of poles) boxes.push({ x: px, y: py, z: 4, w: 0.06, d: 0.06, h: top + 6, color: SCAFFOLD });
  for (let z = 30; z < top; z += 30) {
    boxes.push({ x: x + 0.15, y: y + d - 0.21, z, w: w - 0.3, d: 0.06, h: 2, color: SCAFFOLD });
    boxes.push({ x: x + w - 0.21, y: y + 0.15, z, w: 0.06, d: d - 0.3, h: 2, color: SCAFFOLD });
  }
  // Grue : mât au coin arrière gauche, flèche au-dessus du chantier.
  const mast = h + 30;
  boxes.push({ x: x + 0.05, y: y + 0.05, z: 4, w: 0.14, d: 0.14, h: mast - 4, color: CRANE });
  boxes.push({ x: x + 0.05, y: y + 0.05, z: mast, w: w - 0.1, d: 0.12, h: 4, color: CRANE });
  boxes.push({ x: x + w * 0.6, y: y + 0.08, z: Math.max(top + 10, mast - 40), w: 0.03, d: 0.03, h: Math.min(40, mast - top - 10), color: '#2b2a33' });
  if (s.status === 'paused') boxes.push({ x: x + w / 2 - 0.4, y: y + d - 0.12, z: 10, w: 0.8, d: 0.08, h: 24, color: PAUSE_SIGN });
  return boxes;
}

export function siteBoxes(s: Base): SiteBox[] {
  return s.status === 'done' ? finished(s) : underConstruction(s);
}
