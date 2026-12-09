/**
 * Repère de la scène 3D (lot 15), aligné sur celui de la 2D :
 * x du modèle → X de three, y du modèle → Z de three, hauteur en pixels 2D → Y (1 case = 60 px).
 */
export const PX = 1 / 60;

export function toWorld(x: number, y: number, z = 0): [number, number, number] {
  return [x, z * PX, y];
}
