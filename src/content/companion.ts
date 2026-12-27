/**
 * Produit qui profite d'un autre (lot 63) : les écouteurs sans fil se vendent mieux à qui a déjà un smartphone de la marque.
 * Valeurs de jeu, réglées au simulateur : docs/superpowers/specs/2026-12-27-lot63-ecouteurs-design.md.
 */
import { WEEKS_PER_YEAR, type ArchId } from './hardware';

export const COMPANION = {
  arch: 'earbuds' as ArchId,
  with: 'mobile' as ArchId,
  /** Ventes en plus, au maximum. */
  max: 0.3,
  /** Unités vendues qui donnent la moitié du bonus. */
  half: 1_000_000,
  /** Semaines de ventes qui comptent (3 ans). */
  weeks: 3 * WEEKS_PER_YEAR,
};
