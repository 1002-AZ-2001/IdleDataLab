/** Projection isométrique de la pièce : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels). */
export const TW = 32;
export const TH = 16;

export function P(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}

export const pts = (...ps: [number, number][]) => ps.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');

/**
 * Matrice SVG qui pose un dessin 160 × 120 sur le mur droit (plan y = 0) : coin haut gauche en
 * (x0, zTop), largeur w cases, hauteur h pixels.
 */
export function wallMatrix(x0: number, w: number, zTop: number, h: number): string {
  const k = w / 160;
  return `matrix(${TW * k} ${TH * k} 0 ${h / 120} ${TW * x0} ${TH * x0 - zTop})`;
}
