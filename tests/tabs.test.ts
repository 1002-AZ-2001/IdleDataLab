// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame } from '../src/game/engine';
import { NewProductDialog } from '../src/ui/game/Dialogs';

afterEach(() => document.body.replaceChildren());

function open() {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(NewProductDialog, { world: { ...createGame(), location: 'usine' as const }, readOnly: false, onStart: vi.fn(), onClose: vi.fn() })));
  host.querySelector('dialog')!.open = true;
  const tabs = () => [...host.querySelectorAll<HTMLButtonElement>('[role=tablist][aria-label="Catégories de produits"] [role=tab]')];
  const selected = () => tabs().find((t) => t.getAttribute('aria-selected') === 'true')!;
  const press = (key: string) => flushSync(() => { (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
  return { root, tabs, selected, press };
}

it('déplace et active l’onglet avec les flèches, Début et Fin', () => {
  const { root, tabs, selected, press } = open();
  const all = tabs();
  expect(all.length).toBeGreaterThan(2);
  const first = selected();
  first.focus();
  const i = all.indexOf(first);
  press('ArrowRight');
  expect(selected()).toBe(all[(i + 1) % all.length]);
  expect(document.activeElement).toBe(selected());
  press('End');
  expect(selected()).toBe(all[all.length - 1]);
  press('ArrowRight');
  expect(selected()).toBe(all[0]);
  press('ArrowLeft');
  expect(selected()).toBe(all[all.length - 1]);
  press('Home');
  expect(selected()).toBe(all[0]);
  expect(document.activeElement).toBe(all[0]);
  root.unmount();
});

it('ne laisse que l’onglet actif dans l’ordre de tabulation', () => {
  const { root, tabs, selected } = open();
  for (const t of tabs()) expect(t.tabIndex).toBe(t === selected() ? 0 : -1);
  root.unmount();
});

it('explique un marché sans ventes au lieu d’une liste vide', async () => {
  const { MarketShares } = await import('../src/ui/game/office/Market');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(MarketShares, { logo: { shape: 'rond', color: 'bleu' }, shares: [] })));
  expect(host.textContent).toContain('Aucune vente connue sur les 12 dernières semaines.');
  expect(host.querySelectorAll('li.g-share').length).toBe(0);
  flushSync(() => root.render(createElement(MarketShares, { logo: { shape: 'rond', color: 'bleu' }, shares: [{ id: 'toi', label: 'Moi', share: 0 }] })));
  expect(host.textContent).toContain('Aucune vente connue');
  flushSync(() => root.render(createElement(MarketShares, { logo: { shape: 'rond', color: 'bleu' }, shares: [{ id: 'toi', label: 'Moi', share: 0.4 }, { id: 'ibn', label: 'IBN', share: 0.6 }] })));
  expect(host.querySelectorAll('li.g-share').length).toBe(2);
  root.unmount();
});
