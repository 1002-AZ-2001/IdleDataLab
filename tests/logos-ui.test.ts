// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { autoLogo, type Logo } from '../src/content/logos';
import { createGame, type GameState, type Result, type RivalRelease } from '../src/game/engine';
import { companyLogoSvg, rivalLogoSvg } from '../src/ui/common/logoArt';
import { CompanyNameDialog } from '../src/ui/game/Dialogs';
import { Game } from '../src/ui/game/office/Game';
import { Market } from '../src/ui/game/office/Market';
import type { GameSession } from '../src/ui/game/useGameSession';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => document.body.replaceChildren());

const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
function show(node: ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(node));
  const button = (label: string) => [...document.querySelectorAll('button')].find((b) => clean(b.textContent) === label || b.getAttribute('aria-label') === label);
  const click = (label: string) => flushSync(() => button(label)!.click());
  return { host, root, button, click };
}
/** Le navigateur réécrit le SVG (`<rect/>` → `<rect></rect>`) : on compare après la même réécriture. */
const drawn = (svg: string) => Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), { innerHTML: svg }).innerHTML;
const logos = (el: Element) => [...el.querySelectorAll('.g-logo')].map((x) => x.innerHTML);

function dialog(logo: Logo | null) {
  const on = { onConfirm: vi.fn(), onClose: vi.fn() };
  const v = show(createElement(CompanyNameDialog, { title: 'Nom et logo de l’entreprise', initial: 'Atlas', initialLogo: logo, confirmLabel: 'Enregistrer', ...on }));
  const preview = () => logos(document.querySelector('.g-logo-preview')!)[0];
  const pressed = () => [...document.querySelectorAll('.g-logo-pick [aria-pressed="true"]')].map((b) => b.getAttribute('aria-label') ?? clean(b.textContent));
  return { ...v, ...on, preview, pressed };
}
const type = (value: string) => {
  const input = document.querySelector('input')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  flushSync(() => input.dispatchEvent(new Event('input', { bubbles: true })));
};

it('sans choix, l’aperçu suit le nom tapé et rien n’est imposé', () => {
  const v = dialog(null);
  expect(v.pressed()).toEqual(['Automatique']);
  expect(v.preview()).toBe(drawn(companyLogoSvg(autoLogo('Atlas'), 'Atlas')));
  type('Boréal');
  expect(v.preview()).toBe(drawn(companyLogoSvg(autoLogo('Boréal'), 'Boréal')));
  v.click('Enregistrer');
  expect(v.onConfirm).toHaveBeenCalledWith('Boréal', null);
});

it('forme et couleur se choisissent, puis « Automatique » les oublie', () => {
  const v = dialog(null);
  v.click('Fusée');
  expect(v.pressed()).toHaveLength(2);
  v.click('Rouge');
  expect(v.pressed()).toEqual(['Fusée', 'Rouge']);
  expect(v.preview()).toBe(drawn(companyLogoSvg({ shape: 'fusee', color: 'rouge' }, 'Atlas')));
  v.click('Enregistrer');
  expect(v.onConfirm).toHaveBeenLastCalledWith('Atlas', { shape: 'fusee', color: 'rouge' });
  v.click('Automatique');
  v.click('Enregistrer');
  expect(v.onConfirm).toHaveBeenLastCalledWith('Atlas', null);
});

it('chaque choix est un bouton nommé, et « Annuler » ne change rien', () => {
  const v = dialog({ shape: 'onde', color: 'vert' });
  expect(v.pressed()).toEqual(['Onde', 'Vert']);
  const picks = [...document.querySelectorAll<HTMLButtonElement>('.g-logo-pick button')];
  expect(picks).toHaveLength(17);
  expect(picks.every((b) => b.type === 'button' && b.tabIndex === 0 && !!(b.getAttribute('aria-label') ?? b.textContent))).toBe(true);
  v.click('Puce');
  v.click('Annuler');
  expect(v.onClose).toHaveBeenCalledTimes(1);
  expect(v.onConfirm).not.toHaveBeenCalled();
});

const sessionOf = (world: GameState) => {
  const run = vi.fn((_cmd: (s: GameState) => Result) => true);
  const newGame = vi.fn();
  return { run, newGame, session: { world, role: 'writer', run, newGame, exportSave: vi.fn(), importSave: vi.fn() } as unknown as GameSession };
};

it('onglet Partie : change le logo, et une nouvelle partie part avec le logo choisi', () => {
  const s = sessionOf(createGame('Atlas', { shape: 'onde', color: 'vert' }));
  const updates = { supported: false, state: { kind: 'idle' }, auto: false, prefs: {}, check: vi.fn() };
  const v = show(createElement(Game, { session: s.session, updates: updates as never, readOnly: false }));
  expect(logos(v.host)[0]).toBe(drawn(companyLogoSvg({ shape: 'onde', color: 'vert' }, 'Atlas')));
  v.click('Changer le nom ou le logo');
  v.click('Éclair');
  v.click('Enregistrer');
  const r = s.run.mock.calls[0][0](s.session.world);
  expect(r.ok && r.state.logo).toEqual({ shape: 'eclair', color: 'vert' });
  v.click('Recommencer');
  v.click('Étoile');
  flushSync(() => document.querySelector<HTMLButtonElement>('dialog [type="submit"]')!.click());
  expect(s.newGame).toHaveBeenCalledWith('Atlas', { shape: 'etoile', color: 'vert' });
});

it('marché : un logo devant chaque marque, le mien compris', () => {
  const rival = (id: string, company: string, week: number): RivalRelease => ({ id, company, arch: 'calc', name: `Modèle ${id}`, week, score: 7 });
  const w: GameState = { ...createGame('Atlas', { shape: 'fusee', color: 'rouge' }), week: 200, rivals: [rival('r1', 'texas', 190), rival('r2', 'ibn', 203), rival('r3', 'atarix', 190)], subsidiaries: [{ company: 'atarix', week: 150, price: 1 }] };
  const v = show(createElement(Market, { session: sessionOf(w).session, readOnly: false }));
  const row = (text: string) => [...v.host.querySelectorAll('li')].filter((li) => clean(li.textContent).includes(text) && li.querySelector('.g-logo'));
  const texas = drawn(rivalLogoSvg('texas'));
  expect(logos(v.host.querySelector('.g-share.is-me')!)).toEqual([drawn(companyLogoSvg({ shape: 'fusee', color: 'rouge' }, 'Atlas'))]);
  expect(row('Texas Instrumentos').length).toBeGreaterThanOrEqual(3);
  for (const li of row('Texas Instrumentos')) expect(logos(li)).toEqual([texas]);
  expect(logos(row('Modèle r2')[0])).toEqual([drawn(rivalLogoSvg('ibn'))]);
});
