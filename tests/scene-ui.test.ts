// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createGame } from '../src/game/engine';
import { ScenePanel } from '../src/ui/game/scene/ScenePanel';
import { SceneSettings } from '../src/ui/game/scene/SceneSettings';
import { SceneView } from '../src/ui/game/scene/SceneView';
import { useParts } from '../src/ui/game/scene/parts/useParts';
import { SceneBoundary } from '../src/ui/game/scene/SceneBoundary';
import { waitVisible } from '../src/ui/game/scene/waitVisible';

// jsdom ne dessine pas : comme un système sans WebGL, le canvas ne donne aucun contexte.
beforeEach(() => void vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  vi.useRealTimers();
});
const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
function show(node: ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(node));
  const button = (label: string) => [...document.querySelectorAll('button')].find((b) => clean(b.textContent).startsWith(label));
  return { button, text: () => clean(document.body.textContent), end: () => flushSync(() => root.unmount()) };
}
const world = createGame();
const panel = (kind: 'chargement' | 'arret' | 'sans') => {
  const on = { onOpen: vi.fn(), onRetry: vi.fn() };
  return { ...show(createElement(ScenePanel, { world, kind, ...on })), ...on };
};

it('3D arrêtée : explique, conseille la 3D allégée et propose de relancer', () => {
  const v = panel('arret');
  expect(document.querySelector('h2')!.textContent).toBe('La 3D s’est arrêtée');
  expect(v.text()).toContain('Ta partie continue normalement.');
  expect(v.text()).toContain('3D allégée');
  flushSync(() => v.button('Relancer la 3D')!.click());
  expect(v.onRetry).toHaveBeenCalledTimes(1);
  v.end();
});

it('sans WebGL : autre titre, pas de conseil sur la 3D allégée', () => {
  const v = panel('sans');
  expect(document.querySelector('h2')!.textContent).toBe('Ton système n’affiche pas la 3D');
  expect(v.text()).not.toContain('3D allégée');
  expect(v.button('Relancer la 3D')).toBeDefined();
  v.end();
});

it('le bureau, l’établi et le mur restent accessibles, même pendant le chargement', () => {
  for (const kind of ['chargement', 'arret', 'sans'] as const) {
    const v = panel(kind);
    for (const [label, target] of [['Bureau', 'desk'], ['Établi', 'bench'], ['Mur des produits', 'wall']] as const) {
      flushSync(() => v.button(label)!.click());
      expect(v.onOpen).toHaveBeenLastCalledWith(target);
    }
    v.end();
  }
  const v = panel('chargement');
  expect(v.text()).toContain('Chargement de la 3D…');
  expect(v.button('Relancer')).toBeUndefined();
  v.end();
});

it('la scène oublie l’ancien choix « 2D » et prévient si WebGL manque', () => {
  const box = new Map([['idledatalab-scene', '2d'], ['autre', 'x']]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, x: string) => void box.set(k, x), removeItem: (k: string) => void box.delete(k) });
  const v = show(createElement(SceneView, { world, focus: 'all', shot: 0, level: 0, onLevel: vi.fn(), calm: true, lightweight: false, bubbles: [], working: false, running: false, speed: 1, onOpen: vi.fn() }));
  expect(v.text()).toContain('Ton système n’affiche pas la 3D');
  expect([...box.keys()]).toEqual(['autre']);
  flushSync(() => v.button('Relancer la 3D')!.click());
  expect(v.text()).toContain('Ton système n’affiche pas la 3D');
  v.end();
  vi.unstubAllGlobals();
});

it('Partie : « 3D allégée » et « Réduire les animations », plus aucune 2D', () => {
  const v = show(createElement(SceneSettings));
  const labels = [...document.querySelectorAll('label')].map((l) => clean(l.textContent));
  expect(labels).toEqual(['3D allégée', 'Réduire les animations']);
  expect(v.text()).not.toContain('2D');
  v.end();
});

it('l’attente du contexte ne court que si l’onglet est visible', () => {
  vi.useFakeTimers();
  let hidden = true;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  const flip = (h: boolean) => {
    hidden = h;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const run = vi.fn();
  waitVisible(3_000, run);
  vi.advanceTimersByTime(60_000);
  expect(run).not.toHaveBeenCalled();
  flip(false);
  vi.advanceTimersByTime(2_000);
  flip(true);
  vi.advanceTimersByTime(60_000);
  expect(run).not.toHaveBeenCalled();
  flip(false);
  vi.advanceTimersByTime(3_000);
  expect(run).toHaveBeenCalledTimes(1);
  flip(true);
  flip(false);
  vi.advanceTimersByTime(60_000);
  expect(run).toHaveBeenCalledTimes(1);
  const other = vi.fn();
  waitVisible(3_000, other)();
  vi.advanceTimersByTime(60_000);
  expect(other).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

it('modèle absent : la scène s’arrête seulement si la partie en a besoin, et le redemande quand elle en a besoin', async () => {
  const load = vi.fn(() => Promise.reject(new Error('annexes')));
  const onError = vi.fn();
  function Trees({ needed }: { needed: boolean }) {
    return createElement('p', null, useParts({ peek: () => null, load }, needed) ? 'arbres' : 'sans arbres');
  }
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const draw = (needed: boolean) => flushSync(() => root.render(createElement(SceneBoundary, { onError }, createElement(Trees, { needed }))));
  const settle = () => new Promise((done) => setTimeout(done, 20));
  draw(false);
  await settle();
  expect(host.textContent).toBe('sans arbres');
  expect(onError).not.toHaveBeenCalled();
  draw(true);
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  expect(onError).toHaveBeenCalledTimes(1);
  flushSync(() => root.unmount());
  vi.restoreAllMocks();
});
