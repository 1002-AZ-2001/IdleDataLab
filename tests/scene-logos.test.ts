import { describe, expect, it } from 'vitest';
import { LOCATIONS, type LocationId } from '../src/content/hardware';
import { COMPANIES } from '../src/content/rivals';
import { createGame, logoOf, type GameState } from '../src/game/engine';
import { logoDataUrl } from '../src/ui/common/logoArt';
import { PX } from '../src/ui/game/scene/iso3d';
import { posterSpot } from '../src/ui/game/scene/parts/PosterWall';
import { SIGN, signLayout, signRoom } from '../src/ui/game/scene/signLayout';
import { FLAG, frameScene } from '../src/ui/game/scene/map';
import { LAYOUT, sceneOf } from '../src/ui/game/scene/sceneModel';

const at = (location: LocationId, patch: Partial<GameState> = {}): GameState => ({ ...createGame('Zénith'), location, ...patch });
const places = LOCATIONS.map((l) => l.id);
// Caméra isométrique : hauteur à l'écran d'un point, selon sa hauteur et sa profondeur x + y.
const DY = 0.82 / Math.hypot(1, 0.82, 1);
const up = (depth: number, z: number) => z * PX * Math.sqrt(1 - DY * DY) - (depth * DY) / Math.SQRT2;

describe('logos dans la scène 3D (lot 54)', () => {
  it('l’enseigne porte le nom et le logo du joueur', () => {
    const w = at('garage');
    expect(sceneOf(w).sign).toEqual({ name: 'Zénith', logo: logoOf(w) });
    expect(sceneOf({ ...w, logo: { shape: 'fusee', color: 'rouge' } }).sign.logo).toEqual({ shape: 'fusee', color: 'rouge' });
  });

  it.each(places)('%s : l’enseigne tient dans le cadre, au-dessus des affiches', (id) => {
    const L = LAYOUT[id];
    const { scale, max } = signRoom(L);
    expect(scale).toBe(id === 'usine' || id === 'campus' ? 1.6 : 1);
    const left = L.w / 2 - (signLayout(99, max).w * scale) / 2;
    expect(left).toBeGreaterThanOrEqual(0.5 - 1e-9);
    for (const i of [0, 1, 2]) expect(posterSpot(i, L.line).z + 70).toBeLessThan(L.h);
    for (const focus of ['all', 'office'] as const) {
      const f = frameScene(L, sceneOf(at(id)).outside.frames, focus);
      expect(up(left, L.h + 4 + SIGN.h * scale), focus).toBeLessThanOrEqual(up(f.back, 0));
    }
  });

  it('un nom court garde sa taille, un nom long rétrécit pour tenir', () => {
    const short = signLayout(2, 6);
    const long = signLayout(17, 6);
    expect(short).toMatchObject({ font: SIGN.font });
    expect(short.w).toBeLessThan(3);
    expect(long.w).toBe(6);
    expect(long.font).toBeLessThan(SIGN.font);
    expect(long.font * 17).toBeCloseTo(6 - (short.w - 2 * SIGN.font));
  });

  it('un drapeau par filiale, sans chevauchement, devant les bureaux', () => {
    const subsidiaries = COMPANIES.map((c) => ({ company: c.id, week: 1, price: 1 }));
    const { flags } = sceneOf(at('usine', { subsidiaries })).outside;
    expect(flags.map((f) => f.company)).toEqual(COMPANIES.map((c) => c.id));
    for (let i = 1; i < flags.length; i++) expect(flags[i].x - flags[i - 1].x).toBeGreaterThan(FLAG.w + 0.05);
    expect(flags.at(-1)!.x + FLAG.w).toBeLessThan(LAYOUT.usine.w);
  });

  it('texture en `data:`, avec une taille : la règle de sécurité refuse `blob:`', () => {
    const url = logoDataUrl('<rect width="48" height="48"/>');
    expect(url).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(url)).toContain('width="256" height="256" viewBox="0 0 48 48"');
  });
});
