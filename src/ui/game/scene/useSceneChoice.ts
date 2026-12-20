/**
 * Choix de la scène partagé entre la scène (GameApp) et la case « Scène en 3D » (panneau Partie).
 * La préférence vit en localStorage ; la panne de la 3D (contexte WebGL perdu) dure jusqu'au prochain lancement.
 */
import { useEffect, useState } from 'react';
import type { KeyValue } from '../../../update/update';
import { createScenePref, pickScene, type SceneMode } from './prefs';
import { webglAvailable } from './webgl';

const EVENT = 'idledatalab-scene';
let lost = false;
let pref: ReturnType<typeof createScenePref> | null = null;

function storage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function shared(): ReturnType<typeof createScenePref> {
  return (pref ??= createScenePref(storage()));
}

export interface SceneChoice {
  /** Préférence du joueur. */
  mode: SceneMode;
  setMode(m: SceneMode): void;
  /** WebGL disponible sur ce système. */
  webgl: boolean;
  /** La 3D s'est arrêtée pendant la session (contexte perdu). */
  lost: boolean;
  markLost(): void;
  /** Scène effectivement affichée. */
  scene: SceneMode;
}

export function useSceneChoice(): SceneChoice {
  const [mode, setModeState] = useState<SceneMode>(() => shared().get());
  const [isLost, setLost] = useState(lost);
  const webgl = webglAvailable();
  useEffect(() => {
    const sync = () => {
      setModeState(shared().get());
      setLost(lost);
    };
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return {
    mode,
    setMode: (m) => {
      shared().set(m);
      window.dispatchEvent(new Event(EVENT));
    },
    webgl,
    lost: isLost,
    markLost: () => {
      lost = true;
      window.dispatchEvent(new Event(EVENT));
    },
    scene: pickScene(mode, webgl, isLost),
  };
}

/** Préférences locales partagées entre l’onglet Partie et la scène.
 * En navigation privée, la valeur en mémoire reste valable pour la session. */
const choices = new Map<string, boolean>();

function useSceneFlag(key: string) {
  const [enabled, setEnabled] = useState(() => {
    try { return choices.get(key) ?? storage()?.getItem(key) === '1'; }
    catch { return false; }
  });
  useEffect(() => {
    const sync = () => setEnabled(choices.get(key) ?? false);
    window.addEventListener(key, sync);
    return () => window.removeEventListener(key, sync);
  }, [key]);
  const change = (value: boolean) => {
    choices.set(key, value);
    try { storage()?.setItem(key, value ? '1' : '0'); } catch { /* préférence de session */ }
    window.dispatchEvent(new Event(key));
  };
  return [enabled, change] as const;
}

export function useMotionPreference() {
  const [calm, change] = useSceneFlag('idledatalab-reduce-motion');
  return { calm, change };
}

export function useLightweight3D() {
  return useSceneFlag('idledatalab-lightweight-3d');
}
