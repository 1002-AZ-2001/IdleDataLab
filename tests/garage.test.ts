import { describe, expect, it } from 'vitest';
import { styleOf, type ArchId } from '../src/content/hardware';
import { workstations } from '../src/ui/game/scene/parts/workstations';
import { FOUNDER, lookOf, type SceneDesk } from '../src/ui/game/scene/sceneModel';
import { P, wallMatrix } from '../src/ui/game/iso';
import { PROTO_LIMIT, faceColors, protoVolumes } from '../src/ui/game/protoVolumes';

const HW: ArchId[] = ['calc', 'pc', 'console', 'server', 'supercalc', 'portable', 'mobile', 'handheld', 'camera', 'player', 'tablet', 'watch', 'vr'];

describe('lot 10 : prototype en volumes', () => {
  it('chaque forme visible a une recette qui tient sur l’établi', () => {
    for (const a of HW)
      for (const s of styleOf(a).shapes.filter((o) => !o.hidden)) {
        const v = protoVolumes(a, s.id);
        expect(v.length, `${a}/${s.id}`).toBeGreaterThan(0);
        for (const b of v) {
          expect(Math.abs(b.x) <= PROTO_LIMIT.x + 1e-9 && Math.abs(b.x + b.w) <= PROTO_LIMIT.x + 1e-9, `${a}/${s.id} x`).toBe(true);
          expect(Math.abs(b.y) <= PROTO_LIMIT.y + 1e-9 && Math.abs(b.y + b.d) <= PROTO_LIMIT.y + 1e-9, `${a}/${s.id} y`).toBe(true);
          expect(b.z >= 0 && b.z + b.h <= PROTO_LIMIT.h, `${a}/${s.id} z`).toBe(true);
          expect(b.w > 0 && b.d > 0 && b.h > 0).toBe(true);
        }
      }
  });
  it('deux formes d’une même architecture donnent des volumes différents', () => {
    for (const a of HW) {
      const sigs = styleOf(a).shapes.filter((o) => !o.hidden).map((s) => JSON.stringify(protoVolumes(a, s.id)));
      expect(new Set(sigs).size, a).toBe(sigs.length);
    }
  });
  it('forme cachée ou inconnue : boîtier générique, un seul volume', () => {
    expect(protoVolumes('calc', 'ultrafin')).toHaveLength(1);
    expect(protoVolumes('pc', 'inexistante')).toHaveLength(1);
    expect(protoVolumes('os', 'tour')).toEqual([{ x: -0.25, y: -0.06, z: 0, w: 0.5, d: 0.12, h: 30, tone: 'body' }]);
  });
  it('teintes : écran fixe, translucide transparent, métal plus clair que plastique', () => {
    expect(faceColors('#c8443a', 'plastique', 'screen').top).toBe('#1d2430');
    expect(faceColors('#c8443a', 'translucide', 'body').opacity).toBeLessThan(1);
    expect(faceColors('#c8443a', 'plastique', 'body').opacity).toBe(1);
    expect(faceColors('#808080', 'alu', 'body').top).not.toBe(faceColors('#808080', 'plastique', 'body').top);
  });
});

describe('lot 10 : affiches', () => {
  it('wallMatrix projette le dessin sur le mur droit', () => {
    const m = wallMatrix(0.7, 1.1, 136, 27).match(/matrix\(([^)]+)\)/)![1].split(/[ ,]+/).map(Number);
    const at = (u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
    for (const [u, v, x, z] of [[0, 0, 0.7, 136], [160, 0, 1.8, 136], [0, 120, 0.7, 109]] as const)
      at(u, v).forEach((n, i) => expect(n).toBeCloseTo(P(x, 0, z)[i], 6));
  });
});

describe('rendu groupé des postes 3D', () => {
  const team: SceneDesk[] = (['bureau', 'labo', 'soudure', 'dessin'] as const).map((station, seat) => ({
    station, seat, x: seat * 2, y: 1, founder: !seat, name: String(seat), look: seat ? lookOf(String(seat)) : FOUNDER,
  }));

  it.each(['vert', 'couleur', 'plat'] as const)('conserve les écrans, instruments et tenues en mode %s', era => {
    const parts = workstations(team, era, true, false);
    expect(parts.displays).toHaveLength(3);
    expect(parts.scopes).toHaveLength(1);
    expect(parts.displays.every(d => d.color === (era === 'vert' ? '#7dff9a' : '#9bd0ff'))).toBe(true);
    expect(parts.displays.some(d => d.x >= 2 && d.x < 4)).toBe(false); // le laboratoire a un microscope
    expect(parts.seats).toHaveLength(team.length * 5);
    for (const desk of team) {
      expect(parts.seats.some(b => b.x >= desk.x && b.x < desk.x + 2 && b.color === desk.look.hoodie)).toBe(true);
    }
    for (const box of [...parts.furniture, ...parts.displays, ...parts.scopes, ...parts.seats]) {
      expect(Math.min(box.w, box.d, box.h)).toBeGreaterThan(0);
    }
  });

  it('garde le survol du fondateur indépendant des autres postes', () => {
    const rest = workstations(team.slice(1), 'plat', false, false);
    const hover = workstations([team[0]], 'plat', false, true);
    expect(rest.furniture.some(b => b.color === '#e9b47c')).toBe(false);
    expect(hover.furniture.some(b => b.color === '#e9b47c')).toBe(true);
    expect(hover.displays[0].color).toBe('#3b4a5c');
    expect(hover.scopes).toEqual([]);
  });
});
