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

const CALM_KEY = 'idledatalab-reduce-motion';
let reduce: boolean | undefined;

/** Partager le choix entre les deux scènes et l’onglet Partie. */
export function useMotionPreference() {
  const [calm, setCalm] = useState(() => {
    try { return reduce ?? storage()?.getItem(CALM_KEY) === '1'; }
    catch { return false; }
  });
  useEffect(() => {
    const sync = () => setCalm(!!reduce);
    window.addEventListener(CALM_KEY, sync);
    return () => window.removeEventListener(CALM_KEY, sync);
  }, []);
  return {
    calm,
    change: (value: boolean) => {
      reduce = value;
      try { storage()?.setItem(CALM_KEY, value ? '1' : '0'); } catch { /* préférence de session */ }
      window.dispatchEvent(new Event(CALM_KEY));
    },
  };
}
