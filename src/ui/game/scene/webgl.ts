/**
 * Détection de la 3D (lot 15) : three.js 0.187 n'accepte que WebGL 2 (WebGL 1 retiré depuis r163).
 * Sans contexte WebGL 2, la scène reste en 2D.
 */
let cached: boolean | null = null;

export function webgl2Supported(canvas: { getContext(kind: string): unknown }): boolean {
  try {
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

export function webglAvailable(): boolean {
  if (cached !== null) return cached;
  cached = typeof document !== 'undefined' && webgl2Supported(document.createElement('canvas'));
  return cached;
}
