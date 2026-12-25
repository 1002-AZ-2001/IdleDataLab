// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { createGame } from '../src/game/engine';
import { AchievementsGrid, CareerSummaryCard } from '../src/ui/game/office/Career';

afterEach(() => document.body.replaceChildren());

it('montre les succès obtenus avec leur année et les autres avec leur condition', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(AchievementsGrid, { earned: { 'sans-tache': { at: Date.UTC(2026, 11, 21), year: 1990 } } })));
  const items = [...host.querySelectorAll('li')];
  expect(items).toHaveLength(12);
  const got = items.find((li) => li.textContent?.includes('Sans tache'))!;
  expect(got.className).toContain('is-done');
  expect(got.textContent).toContain('1990');
  const locked = items.find((li) => li.textContent?.includes('Prodige'))!;
  expect(locked.className).not.toContain('is-done');
  expect(locked.textContent).toContain('avant 1980');
  expect(host.textContent).toContain('1 sur 12');
  root.unmount();
});

it('résume la partie', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(CareerSummaryCard, { world: createGame() })));
  expect(host.textContent).toContain('Récapitulatif');
  expect(host.textContent).toContain('Aucun produit sorti');
  root.unmount();
});
