// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { buyInvestment, createGame, fixedCosts, hire, openRoute, startProduct, type GameState, type Result } from '../src/game/engine';
import { BankruptDialog, CashBanner, CashDialog, useCashOffer } from '../src/ui/game/CashAlert';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => document.body.replaceChildren());

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
/** Usine de 1990 avec équipe, entretien et logistique, puis la caisse voulue. */
function world(cash: number): GameState {
  let s: GameState = { ...createGame(), week: 20 * WEEKS_PER_YEAR + 1, location: 'usine', fans: 9_000_000, cash: 1e14 };
  s = ok(buyInvestment(ok(openRoute(ok(hire(s, 0)), 'camion')), 'bureau-etudes'));
  // Un projet en cours : la partie n'est pas en faillite.
  s = ok(startProduct(s, 'calc', 'bureau', 'Abaque'));
  return { ...s, fans: 9_000_000, cash, contracts: [], ledger: [{ id: 'x', week: s.week - 1, amount: -100, kind: 'charges', label: 'x' }] };
}
const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
function show(node: ReactNode) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const render = (x: ReactNode) => flushSync(() => root.render(x));
  render(node);
  const text = () => clean(document.body.textContent);
  const button = (label: string) => [...document.querySelectorAll('button')].find((b) => clean(b.textContent).startsWith(label));
  const click = (label: string) => flushSync(() => button(label)!.click());
  return { render, text, button, click, end: () => root.unmount() };
}
const dialog = (s: GameState, over = {}) => {
  const on = { onTab: vi.fn(), onRestructure: vi.fn(), onClose: vi.fn() };
  return { ...show(createElement(CashDialog, { world: s, readOnly: false, ...on, ...over })), ...on };
};

it('le bandeau dit combien il reste, ou combien on doit', () => {
  const onOpen = vi.fn();
  const base = fixedCosts(world(0));
  const v = show(createElement(CashBanner, { world: world(5 * base + 1), onOpen }));
  expect(v.text()).toContain('Argent à court : la caisse couvre 5 semaines de charges.');
  v.click('Voir quoi faire');
  expect(onOpen).toHaveBeenCalledTimes(1);
  v.render(createElement(CashBanner, { world: world(base + 1), onOpen }));
  expect(v.text()).toContain('couvre 1 semaine de charges.');
  v.render(createElement(CashBanner, { world: world(100), onOpen }));
  expect(v.text()).toContain('couvre moins d’une semaine de charges.');
  v.render(createElement(CashBanner, { world: world(-120_000_000), onOpen }));
  expect(v.text()).toContain('En dette de 1,2 M€.');
  v.render(createElement(CashBanner, { world: world(1e13), onOpen }));
  expect(v.text()).toBe('');
  v.end();
});

it('la fenêtre détaille les charges et chaque conseil mène au bon onglet', () => {
  const s = world(-100);
  const v = dialog(s);
  for (const x of ['Loyer', 'Salaires', 'Entretien', 'Logistique', 'Total par semaine']) expect(v.text()).toContain(x);
  v.click('Voir l’équipe');
  v.click('Voir les investissements');
  v.click('Voir les routes');
  expect(v.onTab.mock.calls).toEqual([['entreprise'], ['carriere'], ['entreprise']]);
  expect(v.button('Voir les contrats')).toBeUndefined();
  v.end();
  const g = createGame();
  const w = dialog({ ...g, cash: -100, contracts: g.contracts.slice(0, 1).map((c) => ({ ...c, tech: 1, design: 1 })) });
  w.click('Voir les contrats');
  expect(w.onTab).toHaveBeenCalledWith('contrats');
  expect(w.text()).not.toContain('Salaires');
  w.end();
});

it('annonce le seuil du redressement, sans le proposer trop tôt', () => {
  const v = dialog(world(-100));
  expect(v.text()).toContain('Redressement');
  expect(v.text()).toContain('Possible à partir de');
  expect(v.button('Demander un redressement')).toBeUndefined();
  v.end();
});

it('le redressement demande une confirmation après la liste complète', () => {
  const s = world(-1e12);
  const v = dialog(s);
  v.click('Demander un redressement');
  expect(v.onRestructure).not.toHaveBeenCalled();
  for (const x of ['Tu perds', 'retour au garage', '1 employé', '1 investissement', '1 route', '2 250 000 fans', 'Tu gardes', 'recherche']) expect(v.text()).toContain(x);
  v.click('Retour');
  expect(v.button('Demander un redressement')).toBeDefined();
  v.click('Demander un redressement');
  v.click('Effacer la dette');
  expect(v.onRestructure).toHaveBeenCalledTimes(1);
  v.end();
});

it('ne permet rien en lecture seule', () => {
  const v = dialog(world(-1e12), { readOnly: true });
  expect(v.button('Demander un redressement')!.disabled).toBe(true);
  v.end();
});

it('la faillite propose le redressement en premier', () => {
  const on = { onRestart: vi.fn(), onExport: vi.fn(), onRestructure: vi.fn() };
  const s = { ...createGame(), cash: -500, contracts: [] };
  const v = show(createElement(BankruptDialog, { world: s, readOnly: false, ...on }));
  const labels = [...document.querySelectorAll('button')].map((b) => clean(b.textContent)).filter(Boolean);
  expect(labels.indexOf('Demander un redressement')).toBeLessThan(labels.indexOf('Recommencer au garage'));
  expect(v.text()).toContain('Tu gardes');
  v.click('Demander un redressement');
  expect(on.onRestructure).toHaveBeenCalledTimes(1);
  v.click('Recommencer au garage');
  expect(on.onRestart).toHaveBeenCalledTimes(1);
  v.end();
});

it('la fenêtre s’ouvre seule une fois par passage du seuil, quand rien d’autre n’est ouvert', () => {
  const open = vi.fn();
  function Probe({ offer, free }: { offer: boolean; free: boolean }) {
    useCashOffer(offer, free, open);
    return null;
  }
  const v = show(null);
  const step = (offer: boolean, free: boolean) => {
    v.render(createElement(Probe, { offer, free }));
    return open.mock.calls.length;
  };
  expect(step(false, true)).toBe(0);
  expect(step(true, false)).toBe(0);
  expect(step(true, true)).toBe(1);
  expect(step(true, false)).toBe(1);
  expect(step(true, true)).toBe(1);
  expect(step(false, true)).toBe(1);
  expect(step(true, true)).toBe(2);
  v.end();
});
