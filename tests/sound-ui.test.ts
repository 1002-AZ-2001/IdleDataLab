// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gameSound } from '../src/audio/player';
import { forgetSoundPrefs, soundPrefs } from '../src/audio/soundPrefs';
import { MuteButton, SoundSettings } from '../src/ui/game/SoundSettings';

let box: Map<string, string>;
beforeEach(() => {
  box = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, x: string) => void box.set(k, x), removeItem: (k: string) => void box.delete(k) });
  forgetSoundPrefs();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});
function show(node: ReactNode) {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  flushSync(() => root.render(node));
  return () => flushSync(() => root.unmount());
}
const button = () => document.querySelector('button')!;
const slider = (label: string) => [...document.querySelectorAll('label')].find((l) => l.textContent!.includes(label))!.querySelector('input')!;
const slide = (el: HTMLInputElement, v: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
  flushSync(() => el.dispatchEvent(new Event('input', { bubbles: true })));
};

it('au départ : son activé, sons à 50 %, ambiance à 30 %', () => {
  expect(soundPrefs()).toEqual({ on: true, effects: 0.5, ambience: 0.3 });
});

it('bouton muet : change de nom, garde le choix sur l’appareil et suit l’onglet Partie', () => {
  const end = show([createElement(MuteButton, { key: 'a' }), createElement(SoundSettings, { key: 'b' })]);
  expect(button().getAttribute('aria-label')).toBe('Couper le son');
  flushSync(() => button().click());
  expect(button().getAttribute('aria-label')).toBe('Remettre le son');
  const check = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  expect(check.checked).toBe(false);
  expect(slider('Ambiance').disabled).toBe(true);
  forgetSoundPrefs();
  expect(soundPrefs().on).toBe(false);
  flushSync(() => check.click());
  expect(button().getAttribute('aria-label')).toBe('Couper le son');
  end();
});

it('curseurs : valeur affichée, gardée, et un seul son d’essai après le réglage des sons', () => {
  vi.useFakeTimers();
  const preview = vi.spyOn(gameSound, 'preview').mockImplementation(() => {});
  const end = show(createElement(SoundSettings));
  slide(slider('Sons'), '70');
  slide(slider('Sons'), '80');
  vi.advanceTimersByTime(1_000);
  expect(preview).toHaveBeenCalledTimes(1);
  slide(slider('Ambiance'), '0');
  vi.advanceTimersByTime(1_000);
  expect(preview).toHaveBeenCalledTimes(1);
  expect(document.body.textContent).toContain('80 %');
  forgetSoundPrefs();
  expect(soundPrefs()).toEqual({ on: true, effects: 0.8, ambience: 0 });
  end();
});

it('valeurs abîmées ou stockage refusé : réglages de départ, et le choix vaut pour la session', () => {
  box.set('idledatalab-sound-effects', 'abc').set('idledatalab-sound-ambience', '900');
  forgetSoundPrefs();
  expect(soundPrefs()).toEqual({ on: true, effects: 0.5, ambience: 0.3 });
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('refusé'); }, setItem: () => { throw new Error('refusé'); } });
  forgetSoundPrefs();
  const end = show(createElement(MuteButton));
  flushSync(() => button().click());
  expect(soundPrefs().on).toBe(false);
  end();
});
