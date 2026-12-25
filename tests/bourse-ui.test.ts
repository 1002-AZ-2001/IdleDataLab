// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { START_CASH, WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, goPublic, type GameState } from '../src/game/engine';
import { Bourse } from '../src/ui/game/office/Bourse';

afterEach(() => document.body.replaceChildren());

function earning(weeklyEuros: number): GameState {
  const g = createGame();
  const week = (1995 - 1970) * WEEKS_PER_YEAR + 1;
  const ledger = Array.from({ length: WEEKS_PER_YEAR }, (_, i) => ({ id: `t:${i}`, week: week - WEEKS_PER_YEAR + i, amount: weeklyEuros * 100, kind: 'vente' as const, label: 'test' }));
  return { ...g, week, location: 'usine', ledger, cash: START_CASH + ledger.reduce((a, e) => a + e.amount, 0) };
}
function show(world: GameState) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const run = vi.fn();
  flushSync(() => root.render(createElement(Bourse, { world, readOnly: false, onRun: run })));
  const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith(label));
  return { host, root, run, button };
}

it('explique ce qui manque, puis propose d’entrer en bourse', () => {
  const small = show(earning(1_000_000));
  expect(small.host.textContent!.replace(/\s/g, ' ')).toContain('Il faut 500 M€');
  expect(small.button('Entrer en bourse')).toBeUndefined();
  small.root.unmount();
  const big = show(earning(11_000_000));
  const enter = big.button('Entrer en bourse')!;
  flushSync(() => enter.click());
  expect(big.run).toHaveBeenCalledTimes(1);
  big.root.unmount();
});

it('montre la part, le cours, l’objectif et les rachats une fois coté', () => {
  const r = goPublic(earning(11_000_000));
  if (!r.ok) throw new Error(r.error);
  const { host, root, button } = show(r.state);
  expect(host.textContent).toContain('75 %');
  expect(host.textContent).toContain('100 points');
  expect(host.querySelector('[role=progressbar]')).not.toBeNull();
  expect(button('Lever')?.disabled).toBe(true);
  expect(host.textContent).toContain('Prochaine levée en 1997.');
  expect(button('Racheter 10 %')).toBeDefined();
  expect(button('Tout racheter')).toBeDefined();
  root.unmount();
});
