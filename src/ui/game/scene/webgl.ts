/**
 * Détection de la 3D (lot 15) : three.js 0.187 n'accepte que WebGL 2 (WebGL 1 retiré depuis r163).
 * Sans contexte WebGL 2, un panneau remplace la scène (lot 52).
 */
let cached: boolean | null = null;

interface Probe {
  getExtension?(name: string): { loseContext(): void } | null;
}

export function webgl2Supported(canvas: { getContext(kind: string): unknown }): boolean {
  try {
    const gl = canvas.getContext('webgl2') as Probe | null;
    // Le contexte d'essai est rendu tout de suite : les navigateurs en limitent le nombre.
    gl?.getExtension?.('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Nouvel essai, sans tenir compte du précédent. */
export function checkWebgl(): boolean {
  cached = typeof document !== 'undefined' && webgl2Supported(document.createElement('canvas'));
  return cached;
}

export function webglAvailable(): boolean {
  return cached ?? checkWebgl();
}
