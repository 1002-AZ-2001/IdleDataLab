import { expect, it } from 'vitest';
import { MEGAPROJECTS } from '../src/content/career';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, megaprojectDef, type GameState } from '../src/game/engine';
import { sceneOf } from '../src/ui/game/scene/sceneModel';

const campus = (megaprojects: GameState['megaprojects'], investments: string[] = []): GameState => ({
  ...createGame(),
  week: (2020 - 1970) * WEEKS_PER_YEAR + 1,
  location: 'campus',
  investments,
  megaprojects,
});
const overlap = (a: { x: number; y: number; w: number; d: number }, b: { x: number; y: number; w: number; d: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

it('montre chaque chantier lancé avec son avancement', () => {
  const half = megaprojectDef('fonderie')!.cost / 2;
  const m = sceneOf(campus([
    { id: 'fonderie', paid: half, status: 'building' },
    { id: 'datacenter', paid: 0, status: 'paused' },
    { id: 'fondation', paid: megaprojectDef('fondation')!.cost, status: 'done' },
  ]));
  const sites = m.outside.sites;
  expect(sites.map((s) => s.kind)).toEqual(['fonderie', 'fondation', 'datacenter']);
  expect(sites.find((s) => s.kind === 'fonderie')).toMatchObject({ status: 'building', progress: 0.5 });
  expect(sites.find((s) => s.kind === 'datacenter')).toMatchObject({ status: 'paused', progress: 0 });
  expect(sites.find((s) => s.kind === 'fondation')).toMatchObject({ status: 'done', progress: 1 });
  expect(sceneOf(campus([])).outside.sites).toEqual([]);
});

it('place les six chantiers sans chevauchement, dans le cadrage', () => {
  const all = MEGAPROJECTS.map((d) => ({ id: d.id, paid: d.cost, status: 'done' as const }));
  const m = sceneOf(campus(all, ['bureau-etudes', 'labo-rd', 'centre-design', 'siege', 'musee']));
  const boxes = [...m.outside.sites, ...m.outside.buildings];
  expect(m.outside.sites).toHaveLength(6);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i], boxes[j]), `${i}/${j}`).toBe(false);
  for (const s of m.outside.sites) {
    expect(s.x).toBeGreaterThanOrEqual(m.view.x0);
    expect(s.y).toBeGreaterThanOrEqual(m.view.y0);
    expect(s.x + s.w).toBeLessThanOrEqual(m.view.x1);
    expect(s.h).toBeLessThanOrEqual(m.view.h);
  }
});

it('fait monter le bâtiment avec l’avancement, avec grue et échafaudages', async () => {
  const { siteBoxes, CRANE, PAUSE_SIGN, CONCRETE } = await import('../src/ui/game/scene/siteBoxes');
  const base = { kind: 'fonderie', label: 'Fonderie de puces', x: 1, y: -8, w: 3.2, d: 2.8, h: 150 };
  const top = (boxes: { z?: number; h: number; color: string }[]) => Math.max(...boxes.filter((b) => b.color === CONCRETE).map((b) => (b.z ?? 0) + b.h));
  const quarter = siteBoxes({ ...base, progress: 0.25, status: 'building' });
  const half = siteBoxes({ ...base, progress: 0.5, status: 'building' });
  const done = siteBoxes({ ...base, progress: 1, status: 'done' });
  expect(top(half)).toBeGreaterThan(top(quarter));
  expect(half.some((b) => b.color === CRANE)).toBe(true);
  expect(done.some((b) => b.color === CRANE)).toBe(false);
  expect(half.some((b) => b.color === PAUSE_SIGN)).toBe(false);
  expect(siteBoxes({ ...base, progress: 0.5, status: 'paused' }).some((b) => b.color === PAUSE_SIGN)).toBe(true);
  for (const kind of MEGAPROJECTS.map((d) => d.id)) {
    const boxes = siteBoxes({ ...base, kind, progress: 1, status: 'done' });
    expect(boxes.length, kind).toBeGreaterThan(2);
    for (const b of boxes) {
      expect(b.x, kind).toBeGreaterThanOrEqual(base.x - 1e-9);
      expect(b.x + b.w, kind).toBeLessThanOrEqual(base.x + base.w + 1e-9);
      expect(b.y, kind).toBeGreaterThanOrEqual(base.y - 1e-9);
      expect(b.y + b.d, kind).toBeLessThanOrEqual(base.y + base.d + 1e-9);
      expect((b.z ?? 0) + b.h, kind).toBeLessThanOrEqual(base.h + 60);
    }
  }
});

it('range les chantiers de l’arrière vers l’avant pour le dessin', () => {
  const all = MEGAPROJECTS.map((d) => ({ id: d.id, paid: d.cost, status: 'done' as const }));
  const depth = sceneOf(campus(all)).outside.sites.map((s) => s.x + s.y);
  expect(depth).toEqual([...depth].sort((a, b) => a - b));
});
