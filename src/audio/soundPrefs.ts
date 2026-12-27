/** Réglages du son (lot 65), gardés sur l'appareil et hors de la sauvegarde. */
import { useSyncExternalStore } from 'react';

export interface SoundPrefs {
  on: boolean;
  /** Volumes de 0 à 1. */
  effects: number;
  ambience: number;
}

const KEYS = { on: 'idledatalab-sound', effects: 'idledatalab-sound-effects', ambience: 'idledatalab-sound-ambience' };
const listeners = new Set<() => void>();
let prefs: SoundPrefs | null = null;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function volume(key: string, start: number): number {
  const v = read(key);
  const n = v === null || v === '' ? NaN : Number(v);
  return n >= 0 && n <= 100 ? n / 100 : start;
}

export function soundPrefs(): SoundPrefs {
  prefs ??= { on: read(KEYS.on) !== 'off', effects: volume(KEYS.effects, 0.5), ambience: volume(KEYS.ambience, 0.3) };
  return prefs;
}

export function setSoundPrefs(patch: Partial<SoundPrefs>): void {
  prefs = { ...soundPrefs(), ...patch };
  try {
    localStorage.setItem(KEYS.on, prefs.on ? 'on' : 'off');
    localStorage.setItem(KEYS.effects, String(Math.round(prefs.effects * 100)));
    localStorage.setItem(KEYS.ambience, String(Math.round(prefs.ambience * 100)));
  } catch {
    /* stockage local indisponible : le choix vaut pour la session */
  }
  for (const l of listeners) l();
}

/** Relit l'appareil au prochain appel (tests). */
export function forgetSoundPrefs(): void {
  prefs = null;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const useSoundPrefs = (): SoundPrefs => useSyncExternalStore(subscribe, soundPrefs);
