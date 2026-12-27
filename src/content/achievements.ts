/** Succès de carrière (lot 41) : exploits sans récompense, gardés d'une partie à l'autre. */
import { ARCHS } from './hardware';

export interface AchievementDef {
  id: string;
  label: string;
  blurb: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'prodige', label: 'Prodige', blurb: 'Sortir un produit noté 10/10 avant 1980.' },
  { id: 'sans-tache', label: 'Sans tache', blurb: 'Atteindre 1990 sans aucun scandale.' },
  { id: 'milliardaire', label: 'Milliardaire précoce', blurb: 'Avoir 1 Md€ en caisse avant 1990.' },
  { id: 'campus-2000', label: 'Campus avant l’an 2000', blurb: 'S’installer au campus avant 2000.' },
  { id: 'best-seller', label: 'Best-seller', blurb: 'Vendre 10 millions d’unités d’un même produit.' },
  { id: 'touche-a-tout', label: 'Touche-à-tout absolu', blurb: `Sortir un produit sur chacune des ${ARCHS.length} architectures.` },
  { id: 'saga', label: 'Saga', blurb: 'Sortir 10 produits dans une même gamme.' },
  { id: 'equipe', label: 'Équipe au complet', blurb: 'Compter 16 employés.' },
  { id: 'marches', label: 'Chouchou des marchés', blurb: 'Atteindre 5 objectifs de bourse d’affilée.' },
  { id: 'independance', label: 'Indépendance', blurb: 'Quitter la bourse en rachetant toutes ses actions.' },
  { id: 'conquerant', label: 'Conquérant', blurb: 'Racheter tous les concurrents.' },
  { id: 'impossible', label: 'Bâtisseur de l’impossible', blurb: 'Finir les 6 grands chantiers avant 2020.' },
];
