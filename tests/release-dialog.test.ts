// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WEEKS_PER_MONTH, WEEKS_PER_YEAR } from '../src/content/hardware';
import { chooseHardware, chooseStyle, createGame, prefillHardware, prefillStyle, startProduct, tick, type GameState, type Result } from '../src/game/engine';
import { ReleaseDialog } from '../src/ui/game/Dialogs';

afterEach(() => document.body.replaceChildren());
const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

function ready(year: number, month: number): GameState {
  let s: GameState = { ...createGame(), week: (year - 1970) * WEEKS_PER_YEAR + (month - 1) * WEEKS_PER_MONTH + 1 };
  s = ok(startProduct(s, 'calc', 'bureau', 'Atlas'));
  const pid = s.products[0].id;
  for (let i = 0; i < 200 && s.products[0].status !== 'review'; i++) {
    const p = s.products[0];
    if (p.status === 'needHardware') {
      const h = prefillHardware(s, p);
      s = ok(chooseHardware(s, pid, h.parts, h.tune));
    } else if (p.status === 'needStyle') s = ok(chooseStyle(s, pid, prefillStyle(s, p)));
    else s = ok(tick(s));
  }
  return s;
}

it('propose les garanties de l’époque et transmet le choix', () => {
  const world = ready(2005, 1);
  const onRelease = vi.fn();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(ReleaseDialog, { product: world.products[0], world, readOnly: false, onClose: vi.fn(), onRelease })));
  const legend = [...host.querySelectorAll('legend')].find((l) => l.textContent === 'Garantie')!;
  const options = [...legend.parentElement!.querySelectorAll('button')].map((b) => b.textContent ?? '');
  expect(options.some((t) => t.startsWith('1 an'))).toBe(false);
  expect(options.some((t) => t.startsWith('2 ans'))).toBe(true);
  const three = [...legend.parentElement!.querySelectorAll('button')].find((b) => b.textContent?.startsWith('3 ans'))!;
  flushSync(() => three.click());
  host.querySelector('dialog')!.open = true;
  host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  expect(onRelease).toHaveBeenCalledWith('juste', 3);
  expect(host.textContent).toMatch(/Saison/);
  root.unmount();
});
