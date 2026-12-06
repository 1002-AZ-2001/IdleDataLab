/** Projection isométrique de la pièce : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels). */
export const TW = 32;
export const TH = 16;

export function P(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}

export const pts = (...ps: [number, number][]) => ps.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
