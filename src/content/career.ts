/**
 * Contenu du lot 7 : jalons de carrière et investissements de prestige.
 * Montants en centimes, comme le reste du jeu.
 */
import { SCALE, type LocationId, type UpgradeEffect } from './hardware';

export type MilestoneGroup = 'produits' | 'argent' | 'fans' | 'marche' | 'entreprise' | 'gammes' | 'investissements' | 'heritage';

export interface MilestoneDef {
  id: string;
  label: string;
  blurb: string;
  group: MilestoneGroup;
  /** Valeur à atteindre (même unité que la progression calculée par le moteur). */
  target: number;
  reward: { cash?: number; fans?: number };
}

export const MILESTONE_GROUPS: { id: MilestoneGroup; label: string }[] = [
  { id: 'produits', label: 'Produits' },
  { id: 'argent', label: 'Argent' },
  { id: 'fans', label: 'Fans' },
  { id: 'marche', label: 'Marché' },
  { id: 'entreprise', label: 'Entreprise' },
  { id: 'gammes', label: 'Gammes' },
  { id: 'investissements', label: 'Investissements' },
  { id: 'heritage', label: 'Héritage' },
];

const m = (id: string, group: MilestoneGroup, label: string, blurb: string, target: number, reward: MilestoneDef['reward']): MilestoneDef => ({ id, group, label, blurb, target, reward });

export const MILESTONES: MilestoneDef[] = [
  m('premier-produit', 'produits', 'Premier produit', 'Sortir un premier produit.', 1, { fans: 100 * SCALE }),
  m('produits-10', 'produits', 'Dix produits', 'Sortir 10 produits.', 10, { fans: 1_000 * SCALE }),
  m('produits-50', 'produits', 'Cinquante produits', 'Sortir 50 produits.', 50, { fans: 10_000 * SCALE }),
  m('note-8', 'produits', 'Très bien noté', 'Sortir un produit noté au moins 8.', 8, { fans: 500 * SCALE }),
  m('note-9', 'produits', 'Excellent', 'Sortir un produit noté au moins 9.', 9, { fans: 2_000 * SCALE }),
  m('note-10', 'produits', 'Trois chefs-d’œuvre', 'Sortir 3 produits notés 10.', 3, { fans: 10_000 * SCALE }),
  m('cash-100k', 'argent', '10 M€ en caisse', 'Avoir 10 M€ en caisse.', 10_000_000 * SCALE, { fans: 300 * SCALE }),
  m('cash-1m', 'argent', '100 M€ en caisse', 'Avoir 100 M€ en caisse.', 100_000_000 * SCALE, { fans: 2_000 * SCALE }),
  m('cash-10m', 'argent', 'Milliardaire', 'Avoir 1 Md€ en caisse.', 1_000_000_000 * SCALE, { fans: 10_000 * SCALE }),
  m('cash-100m', 'argent', '10 Md€ en caisse', 'Avoir 10 Md€ en caisse.', 10_000_000_000 * SCALE, { fans: 50_000 * SCALE }),
  m('fans-10k', 'fans', '1 million de fans', 'Réunir 1 000 000 de fans.', 10_000 * SCALE, { cash: 1_000_000 * SCALE }),
  m('fans-100k', 'fans', '10 millions de fans', 'Réunir 10 000 000 de fans.', 100_000 * SCALE, { cash: 20_000_000 * SCALE }),
  m('fans-1m', 'fans', '100 millions de fans', 'Réunir 100 000 000 de fans.', 1_000_000 * SCALE, { cash: 200_000_000 * SCALE }),
  m('part-25', 'marche', 'Acteur qui compte', 'Prendre 25 % d’une architecture sur 12 semaines.', 25, { fans: 1_000 * SCALE }),
  m('part-75', 'marche', 'Leader incontesté', 'Prendre 75 % d’une architecture sur 12 semaines.', 75, { cash: 50_000_000 * SCALE }),
  m('archs-5', 'marche', 'Touche-à-tout', 'Sortir des produits sur 5 architectures.', 5, { fans: 5_000 * SCALE }),
  m('atelier', 'entreprise', 'L’atelier', 'Quitter le garage pour l’atelier.', 1, { fans: 500 * SCALE }),
  m('usine', 'entreprise', 'L’usine', 'S’installer à l’usine.', 2, { fans: 5_000 * SCALE }),
  m('equipe-8', 'entreprise', 'Équipe complète', 'Avoir 8 employés.', 8, { fans: 2_000 * SCALE }),
  m('recherches-25', 'entreprise', 'Laboratoire', 'Faire 25 recherches.', 25, { fans: 2_000 * SCALE }),
  m('contrats-10', 'entreprise', 'Sous-traitant', 'Livrer 10 contrats.', 10, { cash: 1_000_000 * SCALE }),
  m('stands-5', 'entreprise', 'Habitué des salons', 'Réserver 5 stands.', 5, { fans: 2_000 * SCALE }),
  m('gamme-3', 'gammes', 'Une famille', 'Sortir 3 produits dans une même gamme.', 3, { fans: 1_000 * SCALE }),
  m('gamme-5', 'gammes', 'Une dynastie', 'Sortir 5 produits dans une même gamme.', 5, { fans: 5_000 * SCALE }),
  m('gamme-rep-8', 'gammes', 'Gamme culte', 'Avoir une gamme de réputation 8 ou plus.', 80, { fans: 5_000 * SCALE }),
  m('invest-1', 'investissements', 'Premier investissement', 'Faire un investissement de prestige.', 1, { fans: 5_000 * SCALE }),
  m('invest-tous', 'investissements', 'Empire', 'Avoir tous les investissements actifs en même temps.', 7, { fans: 50_000 * SCALE }),
  m('chantier-1', 'heritage', 'Bâtisseur', 'Terminer un grand chantier.', 1, { fans: 20_000 * SCALE }),
  m('chantiers-3', 'heritage', 'Visionnaire', 'Terminer 3 grands chantiers.', 3, { fans: 50_000 * SCALE }),
  m('chantiers-6', 'heritage', 'Héritage', 'Terminer les 6 grands chantiers.', 6, { fans: 200_000 * SCALE }),
];

export interface InvestmentDef {
  id: string;
  label: string;
  blurb: string;
  price: number;
  /** Entretien hebdomadaire (≈ 0,1 % du prix). */
  upkeep: number;
  effect: UpgradeEffect;
  value: number;
  location: LocationId;
  year?: number;
  fans?: number;
}

export const INVESTMENTS: InvestmentDef[] = [
  { id: 'bureau-etudes', label: 'Bureau d’études', blurb: 'Des ingénieurs dédiés aux prototypes : +15 % de points de développement.', price: 50_000_000 * SCALE, upkeep: 50_000 * SCALE, effect: 'dev', value: 0.15, location: 'atelier' },
  { id: 'labo-rd', label: 'Laboratoire R&D', blurb: 'Une équipe de chercheurs : +25 % de points de recherche.', price: 80_000_000 * SCALE, upkeep: 80_000 * SCALE, effect: 'rp', value: 0.25, location: 'atelier' },
  { id: 'centre-design', label: 'Centre de design', blurb: 'Des designers reconnus : +0,2 point sur chaque test.', price: 60_000_000 * SCALE, upkeep: 60_000 * SCALE, effect: 'review', value: 0.2, location: 'atelier' },
  { id: 'boutiques', label: 'Réseau de boutiques', blurb: 'Tes produits en vitrine dans les grandes villes : ventes +15 %.', price: 150_000_000 * SCALE, upkeep: 150_000 * SCALE, effect: 'sales', value: 0.15, location: 'usine' },
  { id: 'usine-auto', label: 'Usine automatisée', blurb: 'Robots de montage : fabrication −15 %.', price: 250_000_000 * SCALE, upkeep: 250_000 * SCALE, effect: 'fab', value: -0.15, location: 'usine' },
  { id: 'siege', label: 'Siège emblématique', blurb: 'Une tour à ton nom : +20 % de fans à chaque sortie.', price: 300_000_000 * SCALE, upkeep: 300_000 * SCALE, effect: 'fans', value: 0.2, location: 'usine', fans: 100_000 * SCALE },
  { id: 'musee', label: 'Musée de l’informatique', blurb: 'Ton histoire exposée au public : +30 % de fans à chaque sortie.', price: 600_000_000 * SCALE, upkeep: 600_000 * SCALE, effect: 'fans', value: 0.3, location: 'usine', year: 1990 },
];

/** Grand chantier (lot 36) : payé chaque semaine pendant `weeks` semaines, effet à la fin. */
export interface MegaprojectDef {
  id: string;
  label: string;
  blurb: string;
  /** Coût total en centimes. */
  cost: number;
  weeks: number;
  year: number;
  location: LocationId;
  /** Effets permanents une fois terminé (jamais `sales`). */
  effects?: { effect: UpgradeEffect; value: number }[];
  /** Fans gagnés à la fin du chantier. */
  fans?: number;
  /** Fans gagnés à chaque nouvelle année, une fois le chantier terminé. */
  yearlyFans?: number;
  /** Plus de pénurie de composants une fois terminé. */
  noShortage?: boolean;
}

/** Au plus 2 chantiers en cours (en construction ou en pause). */
export const MEGAPROJECT_SLOTS = 2;

export const MEGAPROJECTS: MegaprojectDef[] = [
  { id: 'fonderie', label: 'Fonderie de puces', blurb: 'Tes propres puces : plus de pénurie de composants et fabrication −10 %. (Une usine moderne coûte des dizaines de milliards.)', cost: 4_000_000_000 * SCALE, weeks: 144, year: 1990, location: 'usine', effects: [{ effect: 'fab', value: -0.1 }], noShortage: true },
  { id: 'fondation', label: 'Fondation', blurb: 'Bourses, écoles et ateliers : +1 million de fans à chaque nouvelle année.', cost: 3_000_000_000 * SCALE, weeks: 96, year: 2000, location: 'usine', yearlyFans: 10_000 * SCALE },
  { id: 'datacenter', label: 'Centre de données', blurb: 'Des milliers de serveurs pour tes simulations : recherche +30 %.', cost: 6_000_000_000 * SCALE, weeks: 96, year: 2006, location: 'usine', effects: [{ effect: 'rp', value: 0.3 }] },
  { id: 'labo-ia', label: 'Laboratoire d’IA', blurb: 'Des modèles qui conçoivent avec tes ingénieurs : développement +25 %.', cost: 8_000_000_000 * SCALE, weeks: 96, year: 2012, location: 'campus', effects: [{ effect: 'dev', value: 0.25 }] },
  { id: 'campus-monumental', label: 'Campus monumental', blurb: 'Un siège que le monde entier visite : fans à chaque sortie +50 % et +0,2 sur chaque test.', cost: 10_000_000_000 * SCALE, weeks: 144, year: 2015, location: 'campus', effects: [{ effect: 'fans', value: 0.5 }, { effect: 'review', value: 0.2 }] },
  { id: 'satellites', label: 'Constellation de satellites', blurb: 'Ton nom dans le ciel : +5 millions de fans à la fin.', cost: 15_000_000_000 * SCALE, weeks: 144, year: 2019, location: 'campus', fans: 50_000 * SCALE },
];

export const CAREER = {
  /** Nouvelles de jalon gardées (elles ne bloquent jamais le temps). */
  news: 3,
};
