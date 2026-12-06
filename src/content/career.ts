/**
 * Contenu du lot 7 : jalons de carrière et investissements de prestige.
 * Montants en centimes, comme le reste du jeu.
 */
import type { LocationId, UpgradeEffect } from './hardware';

export type MilestoneGroup = 'produits' | 'argent' | 'fans' | 'marche' | 'entreprise' | 'gammes' | 'investissements';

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
];

const m = (id: string, group: MilestoneGroup, label: string, blurb: string, target: number, reward: MilestoneDef['reward']): MilestoneDef => ({ id, group, label, blurb, target, reward });

export const MILESTONES: MilestoneDef[] = [
  m('premier-produit', 'produits', 'Premier produit', 'Sortir un premier produit.', 1, { fans: 100 }),
  m('produits-10', 'produits', 'Dix produits', 'Sortir 10 produits.', 10, { fans: 1_000 }),
  m('produits-50', 'produits', 'Cinquante produits', 'Sortir 50 produits.', 50, { fans: 10_000 }),
  m('note-8', 'produits', 'Très bien noté', 'Sortir un produit noté au moins 8.', 8, { fans: 500 }),
  m('note-9', 'produits', 'Excellent', 'Sortir un produit noté au moins 9.', 9, { fans: 2_000 }),
  m('note-10', 'produits', 'Chef-d’œuvre', 'Sortir un produit noté 10.', 10, { fans: 10_000 }),
  m('cash-100k', 'argent', '100 000 € en caisse', 'Avoir 100 000 € en caisse.', 10_000_000, { fans: 300 }),
  m('cash-1m', 'argent', 'Millionnaire', 'Avoir 1 M€ en caisse.', 100_000_000, { fans: 2_000 }),
  m('cash-10m', 'argent', '10 M€ en caisse', 'Avoir 10 M€ en caisse.', 1_000_000_000, { fans: 10_000 }),
  m('cash-100m', 'argent', '100 M€ en caisse', 'Avoir 100 M€ en caisse.', 10_000_000_000, { fans: 50_000 }),
  m('fans-10k', 'fans', '10 000 fans', 'Réunir 10 000 fans.', 10_000, { cash: 2_000_000 }),
  m('fans-100k', 'fans', '100 000 fans', 'Réunir 100 000 fans.', 100_000, { cash: 20_000_000 }),
  m('fans-1m', 'fans', 'Un million de fans', 'Réunir 1 000 000 de fans.', 1_000_000, { cash: 200_000_000 }),
  m('part-25', 'marche', 'Acteur qui compte', 'Prendre 25 % d’une architecture sur 12 semaines.', 25, { cash: 5_000_000 }),
  m('part-50', 'marche', 'Leader du marché', 'Prendre 50 % d’une architecture sur 12 semaines.', 50, { cash: 50_000_000 }),
  m('archs-5', 'marche', 'Touche-à-tout', 'Sortir des produits sur 5 architectures.', 5, { fans: 5_000 }),
  m('atelier', 'entreprise', 'L’atelier', 'Quitter le garage pour l’atelier.', 1, { fans: 500 }),
  m('usine', 'entreprise', 'L’usine', 'S’installer à l’usine.', 2, { fans: 5_000 }),
  m('equipe-8', 'entreprise', 'Équipe complète', 'Avoir 8 employés.', 8, { fans: 2_000 }),
  m('recherches-25', 'entreprise', 'Laboratoire', 'Faire 25 recherches.', 25, { fans: 2_000 }),
  m('contrats-10', 'entreprise', 'Sous-traitant', 'Livrer 10 contrats.', 10, { cash: 1_000_000 }),
  m('stands-5', 'entreprise', 'Habitué des salons', 'Réserver 5 stands.', 5, { fans: 2_000 }),
  m('gamme-3', 'gammes', 'Une famille', 'Sortir 3 produits dans une même gamme.', 3, { fans: 1_000 }),
  m('gamme-5', 'gammes', 'Une dynastie', 'Sortir 5 produits dans une même gamme.', 5, { fans: 5_000 }),
  m('gamme-rep-8', 'gammes', 'Gamme culte', 'Avoir une gamme de réputation 8 ou plus.', 80, { fans: 5_000 }),
  m('invest-1', 'investissements', 'Premier investissement', 'Faire un investissement de prestige.', 1, { fans: 5_000 }),
  m('invest-tous', 'investissements', 'Empire', 'Avoir tous les investissements actifs en même temps.', 7, { fans: 50_000 }),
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
  { id: 'bureau-etudes', label: 'Bureau d’études', blurb: 'Des ingénieurs dédiés aux prototypes : +10 % de points de développement.', price: 150_000_000, upkeep: 150_000, effect: 'dev', value: 0.1, location: 'atelier' },
  { id: 'labo-rd', label: 'Laboratoire R&D', blurb: 'Une équipe de chercheurs : +25 % de points de recherche.', price: 300_000_000, upkeep: 300_000, effect: 'rp', value: 0.25, location: 'atelier' },
  { id: 'centre-design', label: 'Centre de design', blurb: 'Des designers reconnus : +0,2 point sur chaque test.', price: 200_000_000, upkeep: 200_000, effect: 'review', value: 0.2, location: 'atelier' },
  { id: 'boutiques', label: 'Réseau de boutiques', blurb: 'Tes produits en vitrine dans les grandes villes : ventes +10 %.', price: 500_000_000, upkeep: 500_000, effect: 'sales', value: 0.1, location: 'usine' },
  { id: 'usine-auto', label: 'Usine automatisée', blurb: 'Robots de montage : fabrication −10 %.', price: 800_000_000, upkeep: 800_000, effect: 'fab', value: -0.1, location: 'usine' },
  { id: 'siege', label: 'Siège emblématique', blurb: 'Une tour à ton nom : +20 % de fans à chaque sortie.', price: 1_000_000_000, upkeep: 1_000_000, effect: 'fans', value: 0.2, location: 'usine', fans: 100_000 },
  { id: 'musee', label: 'Musée de l’informatique', blurb: 'Ton histoire exposée au public : +30 % de fans à chaque sortie.', price: 2_000_000_000, upkeep: 2_000_000, effect: 'fans', value: 0.3, location: 'usine', year: 1990 },
];

export const CAREER = {
  /** Nouvelles de jalon gardées (elles ne bloquent jamais le temps). */
  news: 3,
};
