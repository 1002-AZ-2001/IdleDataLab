/**
 * Plateformes (lot 44) : d'autres studios vendent sur tes appareils, tu touches une commission.
 * Valeurs réglées au robot (10 parties, trésorerie 2020 entre 10 et 40 Md€). Montants en centimes.
 */
import type { ArchId } from './hardware';

export type PlatformId = 'jeu' | 'ordinateurs' | 'mobile';
export type PlatformFee = 10 | 20 | 30;
export const FEES: readonly PlatformFee[] = [10, 20, 30];

export interface PlatformDef {
  id: PlatformId;
  label: string;
  /** Année d'ouverture au plus tôt. */
  year: number;
  /** Produits dont les ventes forment la base de clients. */
  base: readonly ArchId[];
  /** Produits que le catalogue aide à vendre. */
  boosts: readonly ArchId[];
  /** Base de clients qui donne la moitié du catalogue. */
  half: number;
  /** Condition affichée tant que la plateforme est fermée. */
  need: string;
  /** Produits aidés, tels qu'affichés. */
  helps: string;
}

/**
 * Repères : 30 % versés à Nintendo par Hudson et Namco en 1984 ; App Store ouvert le 10 juillet 2008.
 * Simplification assumée : Ordinateurs ouvre dès 1984, alors que le Mac App Store date de 2011.
 */
export const PLATFORMS: readonly PlatformDef[] = [
  {
    id: 'jeu', label: 'Jeu', year: 1984, base: ['console', 'handheld', 'vr'], boosts: ['console', 'handheld', 'vr'], half: 1_000_000,
    need: 'dès 1984, avec une première console (de salon, portable ou VR)', helps: 'consoles et casques',
  },
  {
    id: 'ordinateurs', label: 'Ordinateurs', year: 1984, base: ['os'], boosts: ['os', 'pc', 'portable'], half: 150_000,
    need: 'dès 1984, avec un premier OS', helps: 'OS et ordinateurs',
  },
  {
    id: 'mobile', label: 'Mobile', year: 2008, base: ['mobile', 'tablet', 'watch'], boosts: ['mobile', 'tablet', 'watch'], half: 4_000_000,
    need: 'dès 2008, avec un premier smartphone, une tablette ou une montre', helps: 'smartphones, tablettes et montres',
  },
];

export const PLATFORM = {
  /** Semaines de ventes qui comptent comme clients (3 ans). */
  weeks: 144,
  /** Achats d'un client par an quand le catalogue est complet (valeur de jeu). */
  spend: 20_000,
  /** Part du chemin vers le catalogue visé, chaque semaine. */
  speed: 1 / 48,
  /** Ventes en plus quand le catalogue est complet. */
  sales: 0.08,
  /** Semaines entre deux changements de commission. */
  every: 48,
  openFee: 20 as PlatformFee,
  /** Attrait pour les studios selon la commission. */
  appeal: { 10: 1, 20: 0.8, 30: 0.5 } as Record<PlatformFee, number>,
};
