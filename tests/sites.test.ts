import { expect, it } from 'vitest';
import { MEGAPROJECTS } from '../src/content/career';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, megaprojectDef, type GameState } from '../src/game/engine';
import { levelsOf, viewKey } from '../src/ui/game/scene/map';
import { sceneOf } from '../src/ui/game/scene/sceneModel';

type Site = GameState['megaprojects'][number];
const at = (megaprojects: Site[], location: GameState['location'] = 'campus'): GameState => ({
  ...createGame(),
  week: (2020 - 1970) * WEEKS_PER_YEAR + 1,
  location,
  megaprojects,
});
/** Chantier payé à `share` de son prix. */
const site = (id: string, share: number, status: Site['status'] = 'building'): Site => ({ id, paid: Math.round(megaprojectDef(id)!.cost * share), status });
const room = (s: Site) => sceneOf(at([s])).outside.rooms.find((r) => r.kind === s.id)!;

it('un grand chantier est une pièce qui passe du sol nu aux murs, puis aux meubles', () => {
  for (const { id } of MEGAPROJECTS) {
    for (const [share, stage] of [[0, 'terrain'], [0.33, 'terrain'], [0.34, 'murs'], [0.99, 'murs']] as const) expect(room(site(id, share)), `${id} ${share}`).toMatchObject({ stage, paused: false });
    expect(room(site(id, 1, 'done')), id).toMatchObject({ stage: 'fini', paused: false });
  }
  const { id, cost } = MEGAPROJECTS[0];
  expect(room({ id, paid: cost / 3, status: 'building' }).stage).toBe('murs');
  // Les pièces achetées sont finies d'emblée.
  expect(sceneOf({ ...at([]), investments: ['musee'] }).outside.rooms.every((r) => r.stage === 'fini' && !r.paused)).toBe(true);
});

it('en pause : la même étape, avec un panneau', () => {
  expect(room(site('datacenter', 0.1, 'paused'))).toMatchObject({ stage: 'terrain', paused: true });
  expect(room(site('datacenter', 0.6, 'paused'))).toMatchObject({ stage: 'murs', paused: true });
});

it('la description dit ce qui est en chantier ou en pause', () => {
  const { desc } = sceneOf(at([site('fonderie', 0.2), site('datacenter', 0.5, 'paused'), site('fondation', 1, 'done')]));
  expect(desc).toContain('technologie : fonderie de puces (en chantier), centre de données (en pause).');
  expect(desc).toMatch(/prestige : fondation\./);
});

it('avec n’importe quels chantiers, chaque pièce tient dans son étage sans toucher les autres', () => {
  for (const location of ['usine', 'campus'] as const)
    for (let k = 0; k < 2 ** MEGAPROJECTS.length; k++) {
      const s = at(MEGAPROJECTS.filter((_, i) => k & (1 << i)).map((d) => site(d.id, 0)), location);
      const { rooms, tower: t } = sceneOf(s).outside;
      const levels = levelsOf(s);
      expect(rooms.length).toBe(s.megaprojects.length + (location === 'campus' ? 2 : 0));
      for (const r of rooms) {
        expect(levels[r.level].rooms).toContain(r.kind);
        expect(r.x >= t!.x && r.y >= t!.y && r.x + r.w <= t!.x + t!.w && r.y + r.d <= t!.y + t!.d, r.kind).toBe(true);
        // Cloisons comprises : 0,2 case derrière et à gauche.
        for (const o of rooms) if (o !== r && o.level === r.level) expect(r.x - 0.2 < o.x + o.w && o.x - 0.2 < r.x + r.w && r.y - 0.2 < o.y + o.d && o.y - 0.2 < r.y + r.d, `${r.kind} / ${o.kind}`).toBe(false);
      }
    }
});

it('un versement ne recadre pas la vue et ne bouge aucune pièce', () => {
  const of = (share: number) => sceneOf(at([site('fonderie', share), site('campus-monumental', share)])).outside;
  const [a, b] = [of(0.4), of(0.45)];
  expect(viewKey(b.frames.all)).toBe(viewKey(a.frames.all));
  expect(b.frames).toEqual(a.frames);
  expect(b.rooms).toEqual(a.rooms);
  expect(b.decor).toEqual(a.decor);
});
