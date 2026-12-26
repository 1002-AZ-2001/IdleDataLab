// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { WEEKS_PER_YEAR, type LocationId } from '../src/content/hardware';
import { createGame, shortEur, startProduct, tourOffer, type GameState, type Product, type Result } from '../src/game/engine';
import { NextPlace } from '../src/ui/game/office/NextPlace';
import type { GameSession } from '../src/ui/game/useGameSession';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => document.body.replaceChildren());

function world(location: LocationId, changes: Partial<GameState> = {}): GameState {
  const r = startProduct({ ...createGame(), week: 4 * WEEKS_PER_YEAR + 1, location, fans: 1_000_000 }, 'calc', 'bureau', 'Atlas');
  if (!r.ok) throw new Error(r.error);
  const p: Product = { ...r.state.products[0], status: 'market', score: 8, releaseWeek: r.state.week };
  return { ...r.state, products: [p], cash: 10_000_000_000, ...changes };
}
const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
function show(s: GameState, readOnly = false) {
  const run = vi.fn((_cmd: (w: GameState) => Result) => undefined);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(NextPlace, { session: { world: s, run } as unknown as GameSession, readOnly })));
  const button = (label: string) => [...document.querySelectorAll('button')].find((b) => clean(b.textContent).startsWith(label));
  return { run, button, text: () => clean(document.body.textContent), end: () => flushSync(() => root.unmount()) };
}

it('le bouton dit quel produit part, son prix et les fans gagnés', () => {
  const s = world('atelier');
  const v = show(s);
  const b = v.button('Envoyer « Atlas » en tournée')!;
  expect(clean(b.textContent)).toBe(clean(`Envoyer « Atlas » en tournée · ${shortEur(tourOffer(s)!.cost)} · +128 000 fans`));
  expect(b.disabled).toBe(false);
  flushSync(() => b.click());
  const r = v.run.mock.calls[0][0](s);
  expect(r.ok && r.state.ledger.some((e) => e.id === `tournee:${s.products[0].id}`)).toBe(true);
  v.end();
});

it('la raison du refus est écrite à côté du bouton grisé', () => {
  const poor = show(world('atelier', { cash: 100 }));
  expect(poor.button('Envoyer « Atlas »')!.disabled).toBe(true);
  // Le départ de l'usine et la tournée donnent chacun leur raison.
  expect(poor.text().match(/Il manque/g)).toHaveLength(2);
  poor.end();
  const none = show(world('atelier', { products: [] }));
  expect(none.button('Envoyer')).toBeUndefined();
  expect(none.text()).toContain('Il faut un produit en vente noté au moins 6.');
  none.end();
  const ro = show(world('atelier'), true);
  expect(ro.button('Envoyer « Atlas »')!.disabled).toBe(true);
  ro.end();
});

it('montre les jalons proches qui rapportent des fans, tant qu’il en manque', () => {
  const v = show(world('atelier'));
  expect(v.text()).toContain('Jalons proches qui rapportent des fans');
  expect(document.querySelectorAll('.g-near li')).toHaveLength(3);
  expect(clean(document.querySelector('.g-near li')!.textContent)).toMatch(/\+[\d ]+ fans/);
  v.end();
  const full = show(world('atelier', { fans: 9_000_000 }));
  expect(full.text()).not.toContain('Jalons proches');
  expect(full.text()).not.toContain('tournée');
  expect(full.button('Déménager')!.dataset.guide).toBe('atelier');
  full.end();
});

it('écrit l’avancement dans l’unité du jalon', () => {
  const v = show(world('atelier', { cash: 9_000_000_000 }));
  const row = [...document.querySelectorAll('.g-near li')].map((x) => clean(x.textContent)).find((x) => x.startsWith('100 M€ en caisse'));
  expect(row).toContain('90 M€ / 100 M€');
  v.end();
});

it('pas de tournée ailleurs qu’à l’atelier, pas de carte au campus', () => {
  for (const loc of ['garage', 'usine'] as const) {
    const v = show(world(loc, { fans: 0 }));
    expect(v.text()).not.toContain('tournée');
    expect(v.text()).toContain('Jalons proches');
    v.end();
  }
  const c = show(world('campus'));
  expect(c.text()).toBe('');
  c.end();
});

it('la confirmation nomme le lieu sans faute', () => {
  const title = (loc: LocationId) => {
    const v = show(world(loc, { fans: 9_000_000, week: 30 * WEEKS_PER_YEAR, cash: 1e14 }));
    flushSync(() => v.button('Déménager pour')!.click());
    const t = clean(document.querySelector('dialog h2')!.textContent);
    v.end();
    return t;
  };
  expect(title('garage')).toBe('Déménager à l’atelier ?');
  expect(title('atelier')).toBe('Déménager à l’usine ?');
  expect(title('usine')).toBe('Déménager au campus ?');
});
