// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, type GameState } from '../src/game/engine';
import { Journal } from '../src/ui/game/office/Journal';
import type { GameSession } from '../src/ui/game/useGameSession';

afterEach(() => document.body.replaceChildren());

function show(world: GameState) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Journal, { session: { world, role: 'writer', run: vi.fn() } as unknown as GameSession })));
  const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text);
  const texts = (sel: string) => [...host.querySelectorAll(sel)].map((e) => e.textContent!);
  return { host, root, button, texts };
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

it('montre les dernières entrées, puis tout, de la plus récente à la plus ancienne', () => {
  const world: GameState = {
    ...createGame(),
    journal: range(80).map((i) => ({ week: i, text: `Fait ${i}.` })),
    ledger: range(30).map((i) => ({ id: `l${i}`, week: i, amount: i * 100, kind: 'vente', label: `Vente ${i}.` })),
    inbox: range(12).map((i) => ({ id: `n${i}`, kind: 'rival', ref: null, title: `Actu ${i}.`, lines: ['Détail'] })),
  };
  const { button, texts, host, root } = show(world);
  const journal = () => texts('.g-journal li');
  expect(journal()).toHaveLength(10);
  expect(journal()[0]).toContain('Fait 80.');
  expect(journal()[9]).toContain('Fait 71.');
  const list = host.querySelector<HTMLOListElement>('ol.g-journal')!;
  expect(list.reversed).toBe(true);
  expect(list.start).toBe(60);
  flushSync(() => button('Voir les 60 entrées')!.click());
  expect(journal()).toHaveLength(60);
  expect(journal()[59]).toContain('Fait 21.');
  expect(texts('.is-dense li')).toHaveLength(6);
  expect(texts('.is-dense li')[0]).toContain('Vente 30.');
  flushSync(() => button('Voir les 16 écritures')!.click());
  expect(texts('.is-dense li')).toHaveLength(16);
  expect(texts('.g-sales-history summary')).toEqual([12, 11, 10, 9, 8].map((i) => `Actu ${i}.`));
  flushSync(() => button('Voir les 12 actualités')!.click());
  expect(texts('.g-sales-history summary')).toHaveLength(12);
  expect(button('Tout marquer comme lu')).toBeDefined();
  root.unmount();
});

it('n’ajoute aucun bouton à une liste courte', () => {
  const { host, root } = show(createGame());
  expect(host.querySelector('.g-more')).toBeNull();
  root.unmount();
});
