import { C, type SceneDesk, type ScreenEra } from '../sceneModel';
import { PX } from '../iso3d';
import type { Box } from './Block';

/** Les postes partagent quatre lots opaques. Le verre transparent est trié à part. */
export function workstations(desks: SceneDesk[], screens: ScreenEra, working: boolean, hover: boolean) {
  const furniture: Box[] = [];
  const displays: Box[] = [];
  const scopes: Box[] = [];
  const seats: Box[] = [];
  const screen = screens === 'vert' ? (working ? '#7dff9a' : '#2c5a36') : working ? '#9bd0ff' : '#3b4a5c';
  const phosphor = '#7dff9a';

  for (const { x, y, station, look } of desks) {
    const top = hover ? '#e9b47c' : station === 'labo' ? '#f1efe9' : station === 'soudure' ? '#5b6270' : C.woodTop;
    const side = station === 'labo' ? '#c9c5bb' : station === 'soudure' ? '#41464f' : C.woodSide;
    furniture.push(
      { x, y, w: 0.12, d: 1.6, h: 30, color: side },
      { x, y, z: 30, w: 0.95, d: 1.6, h: 4, color: top },
      { x: x + 0.83, y, w: 0.12, d: 0.12, h: 30, color: side },
      { x: x + 0.83, y: y + 1.48, w: 0.12, d: 0.12, h: 30, color: side },
    );
    if (station === 'labo') {
      furniture.push(
        { x: x + 0.25, y: y + 0.55, z: 34, w: 0.3, d: 0.3, h: 4, color: '#2b2a33' },
        { x: x + 0.35, y: y + 0.62, z: 38, w: 0.08, d: 0.1, h: 26, color: '#e6e9ee' },
        { x: x + 0.3, y: y + 0.6, z: 60, w: 0.22, d: 0.14, h: 6, color: '#2b2a33' },
      );
    } else {
      furniture.push({ x: x + 0.5, y: y + 0.5, z: 34, w: 0.25, d: 0.6, h: 2, color: '#dfe3e8' });
      if (screens === 'plat') {
        furniture.push(
          { x: x + 0.2, y: y + 0.7, z: 34, w: 0.1, d: 0.2, h: 8, color: '#2b2a33' },
          { x: x + 0.2, y: y + 0.35, z: 42, w: 0.04, d: 0.9, h: 30, color: '#2b2a33' },
        );
        displays.push({ x: x + 0.24, y: y + 0.39, z: 44, w: 0.02, d: 0.82, h: 26, color: screen });
      } else {
        furniture.push({ x: x + 0.1, y: y + 0.4, z: 34, w: 0.32, d: 0.8, h: 30, color: screens === 'vert' ? '#d9d1c0' : '#cfcac0' });
        displays.push({ x: x + 0.42, y: y + 0.47, z: 38, w: 0.02, d: 0.66, h: 22, color: screen });
      }
      if (station === 'soudure') {
        furniture.push(
          { x: x + 0.15, y: y + 1.22, z: 34, w: 0.35, d: 0.32, h: 14, color: '#3a3d42' },
          { x: x + 0.6, y: y + 0.08, z: 34, w: 0.08, d: 0.08, h: 10, color: '#c8443a' },
          { x: x + 0.55, y: y + 0.05, z: 44, w: 0.25, d: 0.04, h: 2, color: '#9aa1a9' },
        );
        scopes.push({ x: x + 0.5, y: y + 1.27, z: 38, w: 0.01, d: 0.22, h: 7, color: phosphor });
      }
    }

    // Chaise, jambes et buste. Les centres des volumes sont exprimés par
    // rapport au personnage, les hauteurs du modèle en pixels.
    const seat = (dx: number, z: number, w: number, h: number, d: number, color: string) => {
      seats.push({ x: x + 1.45 + dx - w / 2, y: y + 0.9 - d / 2, z: z - h / (2 * PX), w, h: h / PX, d, color });
    };
    seat(0.1, 20, 0.4, 0.08, 0.4, '#5b6270');
    seat(0.3, 36, 0.06, 0.5, 0.36, '#5b6270');
    seat(-0.1, 22, 0.36, 0.12, 0.3, C.jeans);
    seat(-0.25, 10, 0.1, 0.34, 0.28, C.jeans);
    seat(0.08, 44, 0.3, 0.5, 0.38, look.hoodie);
  }
  return { furniture, displays, scopes, seats, screen, phosphor };
}
