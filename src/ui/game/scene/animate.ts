/**
 * Rendu continu de la scène 3D seulement quand quelque chose de visible bouge (sinon une image par changement d'état).
 * `office` : les bureaux sont visibles (rez-de-chaussée) ; `hall` : il y a une halle, visible à tous les étages ;
 * `people` : du monde bouge à l'étage ouvert (lot 64) ou dans la rue (lot 67).
 */
export function shouldAnimate(o: { working: boolean; running: boolean; lively: boolean; calm: boolean; bubbles: number; office: boolean; hall: boolean; people: boolean }): boolean {
  if (o.people && o.running && !o.calm) return true;
  if (!o.office && !o.hall) return false;
  if (o.working) return true;
  if (!o.running) return false;
  // Les bulles (dont celles des chercheurs, sans produit en cours) ont besoin d'images successives pour monter.
  return (o.office && o.bubbles > 0) || (o.lively && !o.calm);
}
