/**
 * Liens entre produits de l'entreprise (lots 63 et 68), lus dans les ventes déjà enregistrées : rien de plus dans la sauvegarde.
 * Types seulement depuis `engine` : pas d'import circulaire.
 */
import { COMPANION, COMPANIONS, type CompanionDef } from '../content/companion';
import type { ArchId } from '../content/hardware';
import type { GameState } from './engine';

export const companionOf = (arch: ArchId): CompanionDef | undefined => COMPANIONS.find((x) => x.arch === arch);

/** Produits liés vendus par l'entreprise pendant les 3 ans qui précèdent cette semaine. */
export function companionBase(s: GameState, arch: ArchId): number {
  const link = companionOf(arch);
  if (!link) return 0;
  let units = 0;
  for (const p of s.products) {
    if (!link.with.includes(p.arch)) continue;
    // Ventes rangées par semaine : on part de la dernière et on s'arrête à trois ans.
    for (let i = p.history.length - 1; i >= 0; i--) {
      const h = p.history[i];
      if (h.week < s.week - COMPANION.weeks) break;
      if (h.week < s.week) units += h.units;
    }
  }
  return units;
}

/** Ventes en plus d'un produit grâce à son compagnon (0 à COMPANION.max). */
export function companionSales(s: GameState, arch: ArchId): number {
  const link = companionOf(arch);
  if (!link) return 0;
  const base = companionBase(s, arch);
  return (COMPANION.max * base) / (base + link.half);
}
