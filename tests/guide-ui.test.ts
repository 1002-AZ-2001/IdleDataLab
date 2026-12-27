// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { GUIDE_STEPS } from '../src/content/guide';
import { createGame, startProduct, type GameState } from '../src/game/engine';
import { GuideCard } from '../src/ui/game/Guide';

afterEach(() => document.body.replaceChildren());

function render(world: GameState, onHide = () => {}) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(GuideCard, { world, onHide })));
  return { host, root };
}

function marketWorld(): GameState {
  const g = createGame();
  const r = startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas');
  if (!r.ok) throw new Error(r.error);
  const s = r.state;
  return {
    ...s,
    products: s.products.map((p) => ({ ...p, status: 'market' as const })),
    contracts: s.contracts.map((c, i) => (i === 0 ? { ...c, status: 'done' as const } : c)),
    researched: ['x'],
  };
}

it('partie neuve : carte 0/8 sur la calculatrice', () => {
  const { host, root } = render(createGame());
  expect(host.querySelector('aside[aria-label="Premiers pas"]')).not.toBeNull();
  expect(host.textContent).toContain('Premiers pas · 0/8');
  expect(host.textContent).toContain('Lance ta calculatrice');
  root.unmount();
});

it('masquer appelle onHide', () => {
  const onHide = vi.fn();
  const { host, root } = render(createGame(), onHide);
  (host.querySelector('[aria-label="Masquer le guide"]') as HTMLButtonElement).click();
  expect(onHide).toHaveBeenCalledTimes(1);
  root.unmount();
});

it('attente de l’atelier : une ligne', () => {
  const { host, root } = render(marketWorld());
  expect(host.textContent).toContain('Prochain cap : l’atelier');
  expect(host.querySelectorAll('li')).toHaveLength(0);
  root.unmount();
});

it('partie finie : rien', () => {
  const { host, root } = render({ ...marketWorld(), location: 'atelier', hires: 1 });
  expect(host.innerHTML).toBe('');
  root.unmount();
});

it('chaque étape a une marque et un style, sans pulse sur un bouton désactivé', () => {
  const dir = join(process.cwd(), 'src/ui/game');
  const tsx = readdirSync(dir).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  const marks = [...tsx.matchAll(/data-guide="([^"]+)"/g)].flatMap((m) => m[1].split(' '));
  const css = readFileSync(join(dir, 'css/guide.css'), 'utf8');
  for (const { id } of GUIDE_STEPS) {
    expect(marks, id).toContain(id);
    expect(css, id).toContain(`[data-guide~="${id}"]:not(:disabled)`);
  }
});

it('mouvement réduit : le pulse passe par une variable coupée par les deux réglages', () => {
  // Les règles du pulse sont plus spécifiques que celles du mouvement réduit :
  // seule une variable héritée les coupe sans course à la spécificité.
  const css = readFileSync(join(process.cwd(), 'src/ui/game/css/guide.css'), 'utf8');
  const lot = css.slice(css.indexOf('Premiers pas (lot 43)'));
  expect(lot).toMatch(/animation: var\(--g-guide-anim, g-guide-pulse [^)]*\);/);
  expect(lot).toMatch(/\.g-root\.is-reduced \{\s*--g-guide-anim: none;\s*\}/);
  expect(lot).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.g-root \{\s*--g-guide-anim: none;\s*\}\s*\}/);
});
