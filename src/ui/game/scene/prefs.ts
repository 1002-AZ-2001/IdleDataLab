/** Préférence d'affichage de la scène du bureau (lot 15) : 3D par défaut, 2D en secours. */
import type { KeyValue } from '../../../update/update';

export type SceneMode = '3d' | '2d';

const KEY = 'idledatalab-scene';

export function sceneMode(store: KeyValue | null): SceneMode {
  try {
    return store?.getItem(KEY) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

export function setSceneMode(store: KeyValue | null, m: SceneMode): void {
  try {
    store?.setItem(KEY, m);
  } catch {
    /* préférence non conservée */
  }
}

/**
 * Préférence partagée : la valeur choisie vaut pour la session même si le stockage local refuse l'écriture
 * (navigation privée, quota) ; l'enregistrement n'est qu'un bonus.
 */
export function createScenePref(store: KeyValue | null): { get(): SceneMode; set(m: SceneMode): void } {
  let current = sceneMode(store);
  return {
    get: () => current,
    set: (m) => {
      current = m;
      setSceneMode(store, m);
    },
  };
}

/** Scène affichée : 3D seulement si elle est voulue, possible et pas tombée en panne pendant la session. */
export function pickScene(mode: SceneMode, webgl: boolean, lost: boolean): SceneMode {
  return mode === '3d' && webgl && !lost ? '3d' : '2d';
}
