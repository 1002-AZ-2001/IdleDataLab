// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, startProduct } from '../src/game/engine';
import { NewProductDialog } from '../src/ui/game/Dialogs';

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
