/** Rendu continu de la scène 3D seulement quand quelque chose bouge (sinon une image par changement d'état). */
export function shouldAnimate(o: { working: boolean; running: boolean; lively: boolean; calm: boolean; bubbles: number }): boolean {
  if (o.working) return true;
  if (!o.running) return false;
  // Les bulles (dont celles des chercheurs, sans produit en cours) ont besoin d'images successives pour monter.
  return o.bubbles > 0 || (o.lively && !o.calm);
}
