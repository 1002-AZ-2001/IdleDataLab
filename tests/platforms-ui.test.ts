// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, startProduct, type GameState, type Result } from '../src/game/engine';
import { Platforms } from '../src/ui/game/Platforms';

afterEach(() => document.body.replaceChildren());

/** Partie de 1990 : 1 M de consoles vendues, plateforme Jeu ouverte à 20 %. */
function gaming(feeWeek: number | null = null): GameState {
  const g = createGame();
  const r = startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas');
  if (!r.ok) throw new Error(r.error);
  const week = (1990 - 1970) * WEEKS_PER_YEAR + 1;
  const console_ = { ...r.state.products[0], arch: 'console' as const, status: 'retired' as const, releaseWeek: week - 10, history: [{ week: week - 10, units: 1_000_000, revenue: 0, cost: 0, rivals: 0 }] };
  return { ...g, week, products: [console_], platforms: { ...g.platforms, jeu: { openWeek: week - 90, fee: 20, feeWeek, catalogue: 30 } } };
}
function show(world: GameState, readOnly = false) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const run = vi.fn<(cmd: (w: GameState) => Result) => void>();
  flushSync(() => root.render(createElement(Platforms, { world, readOnly, onRun: run })));
  const text = host.textContent!.replace(/\s/g, ' ');
  return { root, run, text, buttons: [...host.querySelectorAll('button')] };
}

it('plateforme fermée : sa condition, sans bouton', () => {
  const v = show(createGame());
  expect(v.text).toContain('Mobile');
  expect(v.text).toContain('dès 2008');
  expect(v.buttons).toHaveLength(0);
  v.root.unmount();
});

it('plateforme ouverte : clients, catalogue, ventes et commission en cours', () => {
  const v = show(gaming());
  expect(v.text).toMatch(/Clients sur 3 ans ?1 M/);
  expect(v.text).toMatch(/Catalogue.*30\/100/);
  expect(v.text).toContain('monte vers 40');
  expect(v.text).toMatch(/\+2,4 %/);
  expect(v.buttons).toHaveLength(3);
  expect(v.buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)).toEqual([expect.stringContaining('20 %')]);
  v.root.unmount();
});

it('chaque choix annonce son effet, et un clic change la commission', () => {
  const s = gaming();
  const v = show(s);
  const label = (i: number) => v.buttons[i].textContent!.replace(/\s/g, ' ');
  expect(label(0)).toMatch(/10 %.*catalogue 50.*6 M€ d’abord.*10 M€ ensuite/);
  // 30 % rapporte plus tout de suite, puis moins : le joueur doit voir les deux.
  expect(label(2)).toMatch(/30 %.*catalogue 25.*18 M€ d’abord.*15 M€ ensuite/);
  flushSync(() => v.buttons[0].click());
  expect(v.run).toHaveBeenCalledTimes(1);
  const r = v.run.mock.calls[0][0](s);
  expect(r.ok && r.state.platforms.jeu.fee).toBe(10);
  v.root.unmount();
});

it('bloquée moins d’un an après un changement, et en lecture seule', () => {
  const s = gaming();
  const recent = show(gaming(s.week - 5));
  expect(recent.buttons.every((b) => b.disabled)).toBe(true);
  expect(recent.text).toContain('Prochain changement possible');
  recent.root.unmount();
  const reader = show(s, true);
  expect(reader.buttons.every((b) => b.disabled)).toBe(true);
  reader.root.unmount();
});

it('seule plateforme : ouverte ; plusieurs : fermées, avec l’essentiel dans le titre', () => {
  const s = gaming();
  const one = show(s);
  const folds = () => [...document.querySelectorAll<HTMLDetailsElement>('details')];
  expect(folds().map((d) => d.open)).toEqual([true]);
  one.root.unmount();
  document.body.replaceChildren();
  const two = show({ ...s, platforms: { ...s.platforms, mobile: { openWeek: s.week - 1, fee: 10, feeWeek: null, catalogue: 0 } } });
  expect(folds().map((d) => d.open)).toEqual([false, false]);
  expect(folds()[0].querySelector('summary')!.textContent!.replace(/\s+/g, ' ')).toMatch(/Jeu.*20 %.*catalogue 30 ↗.*12 M€\/an/);
  two.root.unmount();
});

it('changer la commission garde le pli ouvert', () => {
  const s = gaming();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  let world: GameState = { ...s, platforms: { ...s.platforms, mobile: { openWeek: s.week - 1, fee: 20, feeWeek: null, catalogue: 0 } } };
  const draw = () => flushSync(() => root.render(createElement(Platforms, { world, readOnly: false, onRun: (cmd) => { const r = cmd(world); if (r.ok) { world = r.state; draw(); } } })));
  draw();
  const fold = host.querySelector('details')!;
  fold.open = true;
  flushSync(() => fold.querySelector('button')!.click());
  expect(world.platforms.jeu.fee).toBe(10);
  expect(fold.open).toBe(true);
  expect(host.contains(fold)).toBe(true);
  root.unmount();
});
