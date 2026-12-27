/**
 * Encre des imprimantes (lot 68) : le prix se choisit à la sortie, une fois pour toutes.
 * Valeurs de jeu, réglées au simulateur : docs/superpowers/specs/2026-12-27-lot68-imprimantes-design.md.
 */
import { WEEKS_PER_YEAR, type ArchId } from './hardware';

export type InkId = 'doux' | 'normal' | 'cher';

export interface InkDef {
  id: InkId;
  label: string;
  /** Prix de l'encre, par rapport au prix normal. */
  price: number;
  /** Ventes d'imprimantes en plus ou en moins. */
  sales: number;
  /** Part des clients qui passe chaque année à l'encre d'une autre marque. */
  leave: number;
}

const INK_YEARS = 4;

export const INK = {
  arch: 'printer' as ArchId,
  /** Durée pendant laquelle une imprimante vendue rachète de l'encre. */
  years: INK_YEARS,
  weeks: INK_YEARS * WEEKS_PER_YEAR,
  /** Marge d'encre au prix normal, en part du coût de fabrication et par an. */
  margin: 0.4,
};

export const INKS: InkDef[] = [
  { id: 'doux', label: 'Bon marché', price: 0.55, sales: 0.15, leave: 0.1 },
  { id: 'normal', label: 'Normal', price: 1, sales: 0, leave: 0.2 },
  { id: 'cher', label: 'Cher', price: 2, sales: -0.2, leave: 0.35 },
];
