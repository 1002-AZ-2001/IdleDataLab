// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WEEKS_PER_MONTH, WEEKS_PER_YEAR, type ArchId } from '../src/content/hardware';
import { chooseHardware, chooseStyle, createGame, eur, inkCostOf, prefillHardware, prefillStyle, startProduct, tick, type GameState, type Result } from '../src/game/engine';
import { inkPerUnit } from '../src/game/ink';
import { ReleaseDialog } from '../src/ui/game/Dialogs';

afterEach(() => document.body.replaceChildren());
const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

function ready(year: number, month: number, arch: ArchId = 'calc', patch: Partial<GameState> = {}): GameState {
  let s: GameState = { ...createGame(), ...patch, week: (year - 1970) * WEEKS_PER_YEAR + (month - 1) * WEEKS_PER_MONTH + 1 };
  s = ok(startProduct(s, arch, 'bureau', 'Atlas'));
  const pid = s.products[s.products.length - 1].id;
  const last = () => s.products[s.products.length - 1];
  for (let i = 0; i < 200 && last().status !== 'review'; i++) {
    const p = last();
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
  expect(onRelease).toHaveBeenCalledWith('juste', 3, 'normal');
  expect(host.textContent).toMatch(/Saison/);
  root.unmount();
});

it('écouteurs : la fenêtre dit ce que tes smartphones apportent (lot 63)', () => {
  const show = (arch: ArchId, phones: number) => {
    let world = ready(2020, 1, arch, { archs: ['calc', 'mobile', 'earbuds'], cash: 1e12, location: 'usine' });
    const product = world.products[0];
    if (phones) world = { ...world, products: [product, { ...product, id: 'tel', arch: 'mobile', status: 'market', history: [{ week: world.week - 1, units: phones }] }] as GameState['products'] };
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    flushSync(() => root.render(createElement(ReleaseDialog, { product, world, readOnly: false, onClose: vi.fn(), onRelease: vi.fn() })));
    const text = host.textContent ?? '';
    root.unmount();
    return text;
  };
  expect(show('earbuds', 1_000_000)).toContain('Tes smartphones des 3 dernières années : ventes +15 %.');
  expect(show('earbuds', 0)).toContain('Vends aussi des smartphones : jusqu’à +30 % de ventes pour tes écouteurs.');
  expect(show('mobile', 0)).not.toMatch(/Tes smartphones des|Vends aussi des smartphones/);
});

it('imprimante : le prix de l’encre se choisit ici, avec ses effets (lot 68)', () => {
  const world = ready(1990, 1, 'printer', { archs: ['calc', 'printer'], cash: 1e12, location: 'usine' });
  const onRelease = vi.fn();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(ReleaseDialog, { product: world.products[0], world, readOnly: false, onClose: vi.fn(), onRelease })));
  const legends = [...host.querySelectorAll('legend')].map((l) => l.textContent);
  expect(legends).toEqual(['Prix de vente', 'Prix de l’encre', 'Garantie']);
  const group = (name: string) => [...[...host.querySelectorAll('legend')].find((l) => l.textContent === name)!.parentElement!.querySelectorAll('button')];
  const text = (b: Element) => (b.textContent ?? '').replace(/\s+/g, ' ');
  const cost = inkCostOf(world.products[0]);
  const inks = group('Prix de l’encre');
  expect(inks.map((b) => b.getAttribute('aria-pressed') ?? b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
  expect(inks.map(text)).toEqual([
    expect.stringMatching(/^Bon marché.*Ventes \+15 % · 10 % de clients perdus par an/),
    expect.stringMatching(/^Normal.*20 % de clients perdus par an/),
    expect.stringMatching(/^Cher.*Ventes −20 % · 35 % de clients perdus par an/),
  ]);
  for (const [i, id] of (['doux', 'normal', 'cher'] as const).entries()) expect(text(inks[i])).toContain(eur(inkPerUnit(cost, id)).replace(/\s+/g, ' '));
  const before = group('Prix de vente').map(text);
  flushSync(() => inks[2].click());
  expect(group('Prix de vente').map(text)).not.toEqual(before);
  host.querySelector('dialog')!.open = true;
  host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  expect(onRelease).toHaveBeenCalledWith('juste', expect.any(Number), 'cher');
  root.unmount();
});

it('imprimante : la fenêtre dit ce que tes ordinateurs apportent (lot 68)', () => {
  const show = (arch: ArchId, computers: number) => {
    let world = ready(1990, 1, arch, { archs: ['calc', 'pc', 'portable', 'printer'], cash: 1e12, location: 'usine' });
    const product = world.products[0];
    if (computers) world = { ...world, products: [product, { ...product, id: 'pc', arch: 'pc', status: 'market', history: [{ week: world.week - 1, units: computers }] }] as GameState['products'] };
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    flushSync(() => root.render(createElement(ReleaseDialog, { product, world, readOnly: false, onClose: vi.fn(), onRelease: vi.fn() })));
    const text = host.textContent ?? '';
    root.unmount();
    return text;
  };
  expect(show('printer', 100_000)).toContain('Tes ordinateurs des 3 dernières années : ventes +15 %.');
  expect(show('printer', 0)).toContain('Vends aussi des ordinateurs : jusqu’à +30 % de ventes pour tes imprimantes.');
  expect(show('pc', 0)).not.toMatch(/Tes ordinateurs des|Vends aussi des ordinateurs|Prix de l’encre/);
});
