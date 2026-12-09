/**
 * Choix de la scène partagé entre la scène (GameApp) et la case « Scène en 3D » (panneau Partie).
 * La préférence vit en localStorage ; la panne de la 3D (contexte WebGL perdu) dure jusqu'au prochain lancement.
 */
import { useEffect, useState } from 'react';
import type { KeyValue } from '../../../update/update';
import { pickScene, sceneMode, setSceneMode, type SceneMode } from './prefs';
import { webglAvailable } from './webgl';

const EVENT = 'idledatalab-scene';
let lost = false;

function storage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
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
  const [mode, setModeState] = useState<SceneMode>(() => sceneMode(storage()));
  const [isLost, setLost] = useState(lost);
  const webgl = webglAvailable();
  useEffect(() => {
    const sync = () => {
      setModeState(sceneMode(storage()));
      setLost(lost);
    };
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return {
    mode,
    setMode: (m) => {
      setSceneMode(storage(), m);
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
