// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, startProduct } from '../src/game/engine';
import { NewProductDialog, StyleDialog } from '../src/ui/game/Dialogs';

function openDialog() {
  const result = startProduct(createGame(), 'calc', 'bureau', 'Atlas');
  if (!result.ok) throw new Error(result.error);
  const world = { ...result.state, location: 'usine' as const };
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const onStart = vi.fn();
  flushSync(() => root.render(createElement(NewProductDialog, { world, readOnly: false, onStart, onClose: vi.fn() })));
  // jsdom n’implémente pas showModal. Ouvrir la boîte pour permettre le focus.
  host.querySelector('dialog')!.open = true;
  const click = (selector: string) => flushSync(() => host.querySelector<HTMLButtonElement>(selector)!.click());
  click('.g-auds button');
  return { host, onStart, click, root };
}

afterEach(() => document.body.replaceChildren());

it('interdit un lancement masqué depuis une catégorie vide, même au clavier', () => {
  const { host, onStart, click, root } = openDialog();
  const submit = host.querySelector<HTMLButtonElement>('button[type=submit]')!;
  expect(submit.disabled).toBe(false);
  click('#gcat-mobile');
  expect(submit.disabled).toBe(true);
  expect(host.querySelector('#g-product-name')).toBeNull();
  host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  expect(onStart).not.toHaveBeenCalled();
  root.unmount();
});

it('relie le doublon au champ, y remet le focus et autorise une correction', () => {
  const { host, onStart, click, root } = openDialog();
  const input = host.querySelector<HTMLInputElement>('#g-product-name')!;
  const fill = (text: string) => flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  fill('atlas');
  click('button[type=submit]');
  expect(onStart).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(input);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toContain('déjà');
  fill('Atlas II');
  click('button[type=submit]');
  expect(onStart).toHaveBeenCalledWith('calc', 'bureau', 'Atlas II', undefined, undefined);
  root.unmount();
});

it('affiche et exige le coût de l’année, et prévient tant qu’il monte', () => {
  const show = (year: number, euros: number) => {
    const g = createGame();
    const world = { ...g, week: (year - 1970) * 48 + 1, cash: euros * 100, archs: [...g.archs, 'pc' as const], products: [] };
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    flushSync(() => root.render(createElement(NewProductDialog, { world, readOnly: false, onStart: vi.fn(), onClose: vi.fn(), preset: { arch: 'pc' as const, audience: 'bureau' as const, name: 'Atlas', line: 'Atlas', prev: 'p0', prevName: 'Vieux' } })));
    const text = host.textContent!.replace(/\s/g, ' ');
    const submit = host.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const chip = [...host.querySelectorAll('.g-arch')].find((b) => b.textContent!.includes('Micro-ordinateur'))!.textContent!.replace(/\s/g, ' ');
    root.unmount();
    return { text, chip, can: !submit.disabled, summary: submit.textContent!.replace(/\s/g, ' ') };
  };
  const late = show(2015, 7_000_000);
  expect(late.chip).toContain('7,5 M€');
  expect(late.summary).toContain('7,5 M€');
  expect(late.can).toBe(false);
  expect(late.text).toContain('Il manque 500 000 €');
  expect(show(2015, 8_000_000).can).toBe(true);
  expect(show(2000, 8_000_000).text).toContain('coûte plus cher chaque année, jusqu’en 2015');
  expect(show(2016, 8_000_000).text).not.toContain('plus cher chaque année');
  expect(show(1975, 8_000_000).text).not.toContain('plus cher chaque année');
});

it('esthétique : le prix d’une option peut passer à la ligne au lieu de dépasser (lot 63)', () => {
  const started = startProduct(createGame(), 'calc', 'bureau', 'Atlas');
  if (!started.ok) throw new Error(started.error);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(createElement(StyleDialog, { world: started.state, product: started.state.products[0], readOnly: false, onClose: vi.fn(), onConfirm: vi.fn() })));
  const groups = [...host.querySelectorAll('.g-opt')].map((b) => b.querySelectorAll<HTMLElement>('.nowrap')).filter((g) => g.length === 2);
  expect(groups.length).toBeGreaterThan(0);
  // La coupure n'est permise que par une espace placée entre les deux groupes insécables.
  for (const [first] of groups.map((g) => [...g])) expect(first.nextSibling?.nodeType === Node.TEXT_NODE && first.nextSibling.textContent).toBe(' ');
  root.unmount();
});
