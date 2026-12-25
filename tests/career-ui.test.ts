// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { INVESTMENTS, MILESTONES } from '../src/content/career';
import { createGame, nextMilestone, type GameState, type Product } from '../src/game/engine';
import { Career } from '../src/ui/game/office/Career';
import type { GameSession } from '../src/ui/game/useGameSession';

afterEach(() => document.body.replaceChildren());

function show(world: GameState) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const run = vi.fn(() => true);
  const draw = (w: GameState) => flushSync(() => root.render(createElement(Career, { session: { world: w, role: 'writer', run, achievements: {} } as unknown as GameSession, readOnly: false })));
  draw(world);
  const item = (label: string) => [...host.querySelectorAll('li')].find((li) => li.textContent!.includes(label))!;
  const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text);
  const folds = () => [...host.querySelectorAll('details')].map((d) => d.querySelector('summary')!.textContent!);
  return { host, root, run, draw, item, button, folds };
}
/** Vrai si l'élément est caché dans un pli fermé. */
const hidden = (e: Element) => e.closest('details:not([open])') !== null;
const rich = (): GameState => ({ ...createGame(), week: 48 * 41 + 1, location: 'campus', fans: 30_000_000, cash: 500_000_000_000 });
const scored = (audience: Product['audience'], i: number) => ({ id: `p${i}`, name: `P${i}`, line: `P${i}`, arch: 'calc', audience, status: 'ended', score: 8, releaseWeek: 10, history: [], campaigns: [] }) as unknown as Product;

it('garde le prochain jalon visible et range les autres dans deux plis', () => {
  const first = MILESTONES.slice(0, 4).map((m) => ({ id: m.id, week: 5 }));
  const world = { ...createGame(), milestones: first };
  const { host, folds, root } = show(world);
  const next = host.querySelector('.g-goal-next')!;
  expect(hidden(next)).toBe(false);
  expect(next.textContent).toContain(nextMilestone(world)!.def.label);
  expect(folds()).toContain(`${MILESTONES.length - 5} autres à atteindre`);
  expect(folds()).toContain('4 atteints');
  expect(host.querySelectorAll('.g-goal-todo li')).toHaveLength(MILESTONES.length - 5);
  expect([...host.querySelectorAll('.g-chip.is-done')].every(hidden)).toBe(true);
  root.unmount();
});

it('n’affiche pas de pli vide quand aucun jalon n’est atteint', () => {
  const { folds, root } = show(createGame());
  expect(folds().some((t) => /atteints?$/.test(t))).toBe(false);
  root.unmount();
});

it('montre trois investissements possibles, puis tous, et range les actifs', () => {
  const active = INVESTMENTS[0];
  const { host, item, button, folds, root } = show({ ...rich(), investments: [active.id] });
  const buys = () => [...host.querySelectorAll('button')].filter((b) => b.textContent === 'Investir').length;
  expect(buys()).toBe(3);
  expect(folds()).toContain('1 actif');
  expect(hidden(item(active.label))).toBe(true);
  expect(item(active.label).querySelector('button')!.textContent).toBe('Arrêter');
  flushSync(() => button(`Voir les ${INVESTMENTS.length - 1} investissements`)!.click());
  expect(buys()).toBe(INVESTMENTS.length - 1);
  expect(host.textContent).toContain('Entretien total');
  root.unmount();
});

it('annonce les investissements à venir dans une partie neuve', () => {
  const { host, folds, root } = show(createGame());
  expect(folds()).toContain(`${INVESTMENTS.length} à venir`);
  expect(host.textContent).toContain('Rien à acheter pour l’instant');
  root.unmount();
});

it('replie le défi une fois réussi, pas avant', () => {
  const s = createGame();
  const before = show(s);
  const title = (h: Element) => [...h.querySelectorAll('h3')].find((x) => x.textContent!.includes('Nouveaux publics'))!;
  expect(title(before.host).closest('details')).toBeNull();
  before.root.unmount();
  const done = show({ ...s, products: [scored('bureau', 1), scored('joueurs', 2), scored('createurs', 3)] });
  const fold = title(done.host).closest('details')!;
  expect(fold.open).toBe(false);
  expect(fold.querySelector('summary')!.textContent).toContain('Réussi');
  done.root.unmount();
});

it('replie les succès et le récapitulatif, et garde un pli ouvert après une action', () => {
  const { host, folds, draw, root } = show(createGame());
  expect(folds().some((t) => t.startsWith('Succès') && t.includes('0 sur 12'))).toBe(true);
  expect(folds()).toContain('Récapitulatif de la partie');
  const fold = [...host.querySelectorAll('details')].find((d) => d.textContent!.startsWith('Succès'))!;
  expect(fold.open).toBe(false);
  fold.open = true;
  draw({ ...createGame(), week: 9 });
  expect(fold.isConnected && fold.open).toBe(true);
  root.unmount();
});
