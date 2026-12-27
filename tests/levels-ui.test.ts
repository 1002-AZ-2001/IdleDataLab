// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, type GameState } from '../src/game/engine';
import { LevelNav } from '../src/ui/game/scene/LevelNav';
import { useLevel } from '../src/ui/game/scene/useLevel';
import { levelsOf } from '../src/ui/game/scene/map';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterEach(() => document.body.replaceChildren());
const at = (location: GameState['location'], investments: string[] = []): GameState => ({ ...createGame(), location, investments });

/** Les flèches branchées sur l'état de l'interface, comme dans le jeu. */
function Probe({ world }: { world: GameState }) {
  const [level, open] = useLevel(world);
  return createElement(LevelNav, { levels: levelsOf(world), level, onLevel: open });
}
function start(world: GameState) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const show = (w: GameState) => act(() => root.render(createElement(Probe, { world: w })));
  show(world);
  const [up, down] = [0, 1].map((i) => () => host.querySelectorAll('button')[i]);
  const press = (b: () => HTMLButtonElement) => act(() => b().click());
  return { host, show, up, down, press, name: () => host.querySelector('[role="status"]')?.textContent, end: () => flushSync(() => root.unmount()) };
}

it('aucune flèche sans étage', () => {
  for (const id of ['garage', 'atelier', 'usine'] as const) {
    const v = start(at(id));
    expect(v.host.innerHTML, id).toBe('');
    v.end();
  }
});

it('les flèches montent et descendent, avec un nom et des bornes', () => {
  const v = start(at('campus'));
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  expect(v.up().getAttribute('aria-label')).toBe('Monter : Étage 1 · Recherche');
  expect(v.down().getAttribute('aria-disabled')).toBe('true');
  v.press(v.down);
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  v.press(v.up);
  expect(v.name()).toBe('Étage 1 · Recherche');
  v.press(v.up);
  expect(v.name()).toBe('Étage 2 · Public');
  expect(v.up().getAttribute('aria-disabled')).toBe('true');
  v.press(v.up);
  expect(v.name()).toBe('Étage 2 · Public');
  expect(v.down().getAttribute('aria-label')).toBe('Descendre : Étage 1 · Recherche');
  v.end();
});

it('acheter une pièce ouvre son étage, et un étage glissé dessous ne change pas celui qui est ouvert', () => {
  const v = start(at('usine'));
  v.show(at('usine', ['usine-auto']));
  expect(v.host.innerHTML).toBe('');
  v.show(at('usine', ['usine-auto', 'musee']));
  expect(v.name()).toBe('Étage 1 · Public');
  v.press(v.down);
  v.press(v.up);
  v.show({ ...at('usine', ['usine-auto', 'musee']), week: 9 });
  expect(v.name()).toBe('Étage 1 · Public');
  v.show(at('usine', ['usine-auto', 'musee', 'labo-rd']));
  expect(v.name()).toBe('Étage 1 · Recherche');
  v.press(v.up);
  expect(v.name()).toBe('Étage 2 · Public');
  v.end();
});

it('ouverture d’une partie et déménagement : rez-de-chaussée ; un étage disparu aussi', () => {
  const v = start(at('atelier', ['labo-rd']));
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  v.press(v.up);
  v.show(at('usine', ['labo-rd']));
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  v.press(v.up);
  expect(v.name()).toBe('Étage 1 · Recherche');
  // Autre partie au même lieu, avec d'autres étages.
  v.show(at('usine', ['musee', 'siege']));
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  // Un déménagement qui ajoute deux pièces n'ouvre pas leur étage.
  v.show(at('campus', ['musee', 'siege']));
  expect(v.name()).toBe('Rez-de-chaussée · Bureaux');
  v.end();
});
