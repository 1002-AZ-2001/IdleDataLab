/**
 * Produits qui profitent d'autres produits de l'entreprise : les écouteurs avec les smartphones (lot 63),
 * les imprimantes avec les ordinateurs (lot 68). Valeurs de jeu, réglées au simulateur :
 * docs/superpowers/specs/2026-12-27-lot63-ecouteurs-design.md et 2026-12-27-lot68-imprimantes-design.md.
 */
import { WEEKS_PER_YEAR, type ArchId } from './hardware';

export interface CompanionDef {
  arch: ArchId;
  with: ArchId[];
  /** Unités vendues qui donnent la moitié du bonus. */
  half: number;
  /** Noms affichés : ce que l'entreprise vend déjà, puis ce qui en profite. */
  owned: string;
  gains: string;
}

export const COMPANION = {
  /** Ventes en plus, au maximum. */
  max: 0.3,
  /** Semaines de ventes qui comptent (3 ans). */
  weeks: 3 * WEEKS_PER_YEAR,
};

export const COMPANIONS: CompanionDef[] = [
  { arch: 'earbuds', with: ['mobile'], half: 1_000_000, owned: 'smartphones', gains: 'écouteurs' },
  { arch: 'printer', with: ['pc', 'portable'], half: 100_000, owned: 'ordinateurs', gains: 'imprimantes' },
];
