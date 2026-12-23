// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, startProduct, type Exclusive, type GameState, type Result } from '../src/game/engine';
import { Platforms } from '../src/ui/game/Platforms';

afterEach(() => document.body.replaceChildren());

const EUR = 100;
const W = (1990 - 1970) * WEEKS_PER_YEAR + 1;
/** 1990 : plateforme Jeu ouverte, 300 M€ de marge l'année passée, 1 Md€ en caisse. */
function gaming(changes: Partial<GameState> = {}): GameState {
  const g = createGame();
  const r = startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas');
  if (!r.ok) throw new Error(r.error);
  const sold = { ...r.state.products[0], arch: 'console' as const, status: 'retired' as const, releaseWeek: W - 10, history: [{ week: W - 10, units: 100_000, revenue: 600_000_000 * EUR, cost: 300_000_000 * EUR, rivals: 0 }] };
  return { ...g, week: W, cash: 1_000_000_000 * EUR, products: [sold], platforms: { ...g.platforms, jeu: { openWeek: W - 90, fee: 20, feeWeek: null, catalogue: 30 } }, ...changes };
}
const offer = { id: 'x5', studio: 'grand-large', title: 'Course spatiale', price: 95_000_000 * EUR, week: W - 3 };
const withOffer = (changes: Partial<GameState> = {}) => gaming({ exclusiveOffers: { jeu: offer, ordinateurs: null, mobile: null }, ...changes });
const deal = (changes: Partial<Exclusive> = {}): Exclusive => ({ id: 'x1', platform: 'jeu', studio: 'grand-large', title: 'Royaume de sel', price: 95_000_000 * EUR, signedWeek: W - 60, releaseWeek: W - 36, endWeek: W + 60, score: 8.5, gain: 48_000_000 * EUR, ...changes });
function show(world: GameState, readOnly = false) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const run = vi.fn<(cmd: (w: GameState) => Result) => void>();
  flushSync(() => root.render(createElement(Platforms, { world, readOnly, onRun: run })));
  const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
  const button = (label: string) => [...host.querySelectorAll('button')].find((b) => clean(b.textContent).startsWith(label));
  return { host, run, button, clean, text: clean(host.textContent), title: clean(host.querySelector('summary')?.textContent), end: () => root.unmount() };
}

it('présente une offre et envoie la bonne commande', () => {
  const s = withOffer();
  const v = show(s);
  expect(v.text).toContain('Course spatiale');
  expect(v.text).toContain('Grand Large Interactif');
  expect(v.text).toContain('4 étoiles sur 5');
  expect(v.text).toContain('encore 9 semaines');
  expect(v.text).toMatch(/rapporterait \d+ à \d+ M€/);
  // L'offre, limitée dans le temps, passe avant le réglage de la commission.
  expect(v.text.indexOf('Course spatiale')).toBeLessThan(v.text.indexOf('Clients sur 3 ans'));
  flushSync(() => v.button('Signer · 95 M€')!.click());
  flushSync(() => v.button('Laisser passer')!.click());
  expect(v.run).toHaveBeenCalledTimes(2);
  const signed = v.run.mock.calls[0][0](s);
  expect(signed.ok && signed.state.exclusives[0].title).toBe('Course spatiale');
  const passed = v.run.mock.calls[1][0](s);
  expect(passed.ok && passed.state.exclusiveOffers.jeu).toBeNull();
  v.end();
});

it('signale l’offre dans le titre, même replié', () => {
  const s = withOffer();
  const v = show({ ...s, platforms: { ...s.platforms, mobile: { openWeek: W - 1, fee: 20, feeWeek: null, catalogue: 0 } } });
  expect(v.host.querySelector('details')!.open).toBe(false);
  expect(v.title).toMatch(/offre/i);
  v.end();
  const none = show(gaming());
  expect(none.title).not.toMatch(/offre/i);
  none.end();
});

it('bloque la signature sans argent ou en lecture seule', () => {
  const poor = show(withOffer({ cash: 90_000_000 * EUR }));
  expect(poor.button('Signer')!.disabled).toBe(true);
  expect(poor.button('Laisser passer')!.disabled).toBe(false);
  expect(poor.text).toContain('Il manque 5 000 000 €');
  poor.end();
  const reader = show(withOffer(), true);
  expect(reader.button('Signer')!.disabled).toBe(true);
  expect(reader.button('Laisser passer')!.disabled).toBe(true);
  reader.end();
});

it('montre une exclusivité signée sans sa note, puis en cours avec son bilan', () => {
  const wait = show(gaming({ exclusives: [deal({ signedWeek: W - 4, releaseWeek: W + 20, endWeek: W + 116, score: null, gain: 0 })] }));
  expect(wait.text).toMatch(/Royaume de sel.*sort en 1990/);
  expect(wait.host.querySelector('.g-exclu')!.textContent).not.toContain('/10');
  wait.end();
  const live = show(gaming({ exclusives: [deal()] }));
  expect(live.text).toContain('8,5/10');
  expect(live.text).toContain('+19,6 %');
  expect(live.text).toContain('1991');
  expect(live.text).toMatch(/A rapporté 48 M€ sur 95 M€/);
  live.end();
});

it('garde les anciennes dans un pli, avec gain ou perte en clair', () => {
  const past = { signedWeek: W - 300, releaseWeek: W - 276, endWeek: W - 180 };
  const v = show(gaming({ exclusives: [deal({ ...past, gain: 130_000_000 * EUR }), deal({ id: 'x2', title: 'Clans du désert', score: 4, ...past, gain: 20_000_000 * EUR })] }));
  const fold = [...v.host.querySelectorAll('details')].find((d) => v.clean(d.querySelector('summary')?.textContent).startsWith('Tes exclusivités'))!;
  expect(fold.open).toBe(false);
  expect(v.clean(fold.textContent)).toMatch(/Clans du désert.*4\/10.*perdu 75 M€/);
  expect(v.clean(fold.textContent)).toMatch(/Royaume de sel.*8,5\/10.*gagné 35 M€/);
  v.end();
});

it('n’ajoute rien sans offre ni exclusivité', () => {
  const v = show(gaming());
  expect(v.host.querySelector('.g-exclu')).toBeNull();
  expect(v.text).not.toMatch(/exclusivité/i);
  v.end();
});
