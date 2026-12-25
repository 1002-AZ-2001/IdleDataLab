// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCountdown } from '../src/ui/updates';
import { AUTO_RESTART_SECONDS } from '../src/update/update';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Affiche le compte à rebours et note chaque valeur rendue. */
function open() {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const seen: (number | null)[] = [];
  function Probe({ active, onDone }: { active: boolean; onDone(): void }) {
    const c = useCountdown(active, onDone);
    seen.push(c.left);
    return createElement('button', { onClick: c.cancel }, String(c.left));
  }
  const draw = (active: boolean, onDone: () => void) => act(() => root.render(createElement(StrictMode, null, createElement(Probe, { active, onDone }))));
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds; i++) act(() => void vi.advanceTimersByTime(1000));
  };
  return { draw, wait, seen, text: () => host.textContent, cancel: () => act(() => host.querySelector('button')!.click()), end: () => act(() => root.unmount()) };
}

it('descend d’une seconde par seconde, puis agit une seule fois avec la dernière action reçue', () => {
  const v = open();
  const first = vi.fn();
  const last = vi.fn();
  v.draw(true, first);
  expect(v.text()).toBe(String(AUTO_RESTART_SECONDS));
  v.wait(1);
  expect(v.text()).toBe(String(AUTO_RESTART_SECONDS - 1));
  v.draw(true, last);
  v.wait(AUTO_RESTART_SECONDS + 3);
  expect(first).not.toHaveBeenCalled();
  expect(last).toHaveBeenCalledTimes(1);
  v.end();
});

it('« Plus tard » arrête tout', () => {
  const v = open();
  const done = vi.fn();
  v.draw(true, done);
  v.wait(2);
  v.cancel();
  expect(v.text()).toBe('null');
  v.wait(AUTO_RESTART_SECONDS + 1);
  expect(done).not.toHaveBeenCalled();
  v.end();
});

it('repart du début après un arrêt, sans montrer l’ancienne valeur', () => {
  const v = open();
  v.draw(true, () => {});
  v.wait(3);
  v.draw(false, () => {});
  expect(v.text()).toBe('null');
  v.seen.length = 0;
  v.draw(true, () => {});
  expect(v.text()).toBe(String(AUTO_RESTART_SECONDS));
  expect(v.seen).not.toContain(AUTO_RESTART_SECONDS - 3);
  v.end();
});
