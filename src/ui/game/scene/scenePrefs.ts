/** Préférences d'affichage de la scène, gardées sur l'appareil. */
import { useEffect, useState } from 'react';
import type { KeyValue } from '../../../update/update';

function storage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Avant le lot 52, on pouvait choisir une scène 2D : ce choix n'existe plus. */
export function forgetOldChoice(): void {
  try {
    window.localStorage.removeItem('idledatalab-scene');
  } catch {
    /* stockage local indisponible : rien à oublier */
  }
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
