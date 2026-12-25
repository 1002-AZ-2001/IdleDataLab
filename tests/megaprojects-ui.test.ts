// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, startMegaproject, type GameState } from '../src/game/engine';
import { Megaprojects } from '../src/ui/game/office/Career';

afterEach(() => document.body.replaceChildren());

const at = (year: number): GameState => ({ ...createGame(), week: (year - 1970) * WEEKS_PER_YEAR + 1, location: 'usine' });

function show(world: GameState, run = vi.fn()) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Megaprojects, { world, readOnly: false, onRun: run })));
  const card = (label: string) => [...host.querySelectorAll('li')].find((li) => li.textContent?.includes(label))!;
  return { host, root, card, run };
}

it('propose les chantiers disponibles et explique les autres', () => {
  const { card, root } = show(at(1995));
  expect(card('Fonderie de puces').querySelector('button')?.textContent).toBe('Lancer le chantier');
  expect(card('Fondation').textContent).toContain('Disponible en 2000.');
  expect(card('Fondation').querySelector('button')).toBeNull();
  root.unmount();
});

it('montre l’avancement et la pause d’un chantier en cours', () => {
  const r = startMegaproject(at(1995), 'fonderie');
  if (!r.ok) throw new Error(r.error);
  const run = vi.fn();
  const { card, root } = show(r.state, run);
  const c = card('Fonderie de puces');
  expect(c.querySelector('[role=progressbar]')).not.toBeNull();
  const pause = c.querySelector('button')!;
  expect(pause.textContent).toBe('Mettre en pause');
  flushSync(() => pause.click());
  expect(run).toHaveBeenCalledTimes(1);
  root.unmount();
});

it('range les chantiers terminés et à venir dans un pli, jamais une pause', () => {
  const world: GameState = { ...at(1995), megaprojects: [{ id: 'fonderie', paid: 5, status: 'paused' }] };
  const done: GameState = { ...at(1995), megaprojects: [{ id: 'fonderie', paid: 5, status: 'done' }] };
  const folded = (e: Element) => e.closest('details:not([open])') !== null;
  const a = show(world);
  expect(folded(a.card('Fonderie de puces'))).toBe(false);
  expect(a.card('Fonderie de puces').textContent).toContain('en pause');
  expect(folded(a.card('Fondation'))).toBe(true);
  a.root.unmount();
  const b = show(done);
  expect(folded(b.card('Fonderie de puces'))).toBe(true);
  expect(b.host.querySelector('summary')!.textContent).toMatch(/^1 terminé, \d+ à venir$/);
  b.root.unmount();
});
