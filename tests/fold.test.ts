// @vitest-environment jsdom
import { createElement, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { Fold, ShortList } from '../src/ui/game/Fold';

afterEach(() => document.body.replaceChildren());

function mount(el: ReactElement) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const draw = (e: ReactElement) => flushSync(() => root.render(e));
  draw(el);
  return { host, draw, end: () => root.unmount() };
}
const fold = (open: boolean, n = 0) => createElement(Fold, { title: 'Formation', open, children: `contenu ${n}` });
const items = (n: number) => createElement(ShortList<number>, { items: Array.from({ length: n }, (_, i) => i + 1), more: 'gammes', render: (x: number) => createElement('li', { key: x }, `ligne ${x}`) });

it('garde l’état choisi quand le parent se redessine', () => {
  const v = mount(fold(false));
  const d = v.host.querySelector('details')!;
  expect(d.open).toBe(false);
  expect(d.querySelector('summary')!.textContent).toBe('Formation');
  d.open = true;
  v.draw(fold(false, 1));
  expect(d.open).toBe(true);
  d.open = false;
  v.draw(fold(true, 2));
  expect(d.open).toBe(false);
  expect(d.textContent).toContain('contenu 2');
  v.end();
});

it('limite à 5, montre tout, puis réduit', () => {
  const v = mount(items(12));
  const button = v.host.querySelector('button')!;
  expect(v.host.querySelectorAll('li')).toHaveLength(5);
  expect(button.textContent).toBe('Voir les 12 gammes');
  expect(button.getAttribute('aria-expanded')).toBe('false');
  flushSync(() => button.click());
  expect(v.host.querySelectorAll('li')).toHaveLength(12);
  expect(v.host.querySelector('button')).toBe(button);
  expect(button.textContent).toBe('Réduire');
  expect(button.getAttribute('aria-expanded')).toBe('true');
  flushSync(() => button.click());
  expect(v.host.querySelectorAll('li')).toHaveLength(5);
  v.end();
});

it('n’a pas de bouton pour 5 lignes ou moins', () => {
  const v = mount(items(5));
  expect(v.host.querySelectorAll('li')).toHaveLength(5);
  expect(v.host.querySelector('button')).toBeNull();
  v.end();
});
