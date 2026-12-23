/**
 * Exclusivités de studios (lot 46) : un pari équilibré, dont le gain passe par les ventes de la plateforme.
 * Studios et titres inventés. Montants en centimes.
 */
import type { PlatformId } from './platforms';

export interface StudioDef {
  id: string;
  name: string;
  /** Sérieux : la note moyenne monte avec les étoiles, le prix aussi. */
  stars: 1 | 2 | 3 | 4 | 5;
}

export const STUDIOS: readonly StudioDef[] = [
  { id: 'grenier', name: 'Atelier du Grenier', stars: 1 },
  { id: 'pixel-perdu', name: 'Pixel Perdu', stars: 1 },
  { id: 'trois-phares', name: 'Les Trois Phares', stars: 2 },
  { id: 'cafe-noir', name: 'Studio Café Noir', stars: 2 },
  { id: 'etoile-filante', name: 'Studio Étoile Filante', stars: 3 },
  { id: 'lune-rousse', name: 'Lune Rousse', stars: 3 },
  { id: 'grand-large', name: 'Grand Large Interactif', stars: 4 },
  { id: 'verre-bleu', name: 'Verre Bleu', stars: 4 },
  { id: 'septieme-ciel', name: 'Septième Ciel', stars: 5 },
  { id: 'couronne', name: 'Maison Couronne', stars: 5 },
];

export const TITLES: Record<PlatformId, readonly string[]> = {
  jeu: [
    'Course spatiale', 'Le Phare englouti', 'Moissons d’acier', 'La Horde des cimes', 'Tempête sur l’archipel', 'Minuit à la gare',
    'Les Jardiniers du temps', 'Duel au crépuscule', 'Royaume de sel', 'Opération Mistral', 'La Dernière Comète', 'Clans du désert', 'Le Labyrinthe de verre', 'Rallye des volcans',
  ],
  ordinateurs: [
    'Plume & Page', 'Tableur Boussole', 'Atelier Couleurs', 'Grand Livre Pro', 'Studio Partition', 'Architecte 3D',
    'Bibliothèque Universelle', 'Agenda Partagé', 'Montage Express', 'Labo de Chimie', 'Cartes du Monde', 'Gestion Facile', 'Éditeur Nébuleuse', 'Archives Vives',
  ],
  mobile: [
    'Carnet de route', 'Photo Lumière', 'Rythme & Pas', 'Marché du coin', 'Nuit étoilée', 'Petites Recettes',
    'Quiz des copains', 'Météo des plages', 'Tri Malin', 'Bulles de poche', 'Langues en poche', 'Balades sonores', 'Jardin de poche', 'Trajets Malins',
  ],
};

export const EXCLUSIVE = {
  /** Semaines entre deux offres, et durée d'une offre. */
  every: 24,
  offerWeeks: 12,
  /** Semaines entre la signature et la sortie, puis durée de l'exclusivité (2 ans). */
  delay: 24,
  weeks: 96,
  /** Note : mean + perStar × étoiles, à ± spread, le milieu étant plus probable. */
  mean: 4.4,
  perStar: 0.7,
  spread: 3.4,
  /** Ventes en plus : max × (note − 3) / 7, jamais sous floor. */
  max: 0.25,
  floor: 0.025,
  /** Part du gain moyen demandée : les ventes baissent souvent un peu avant la fin des 2 ans (réglé au robot). */
  priceShare: 0.93,
  /** Pas d'offre sous ce prix. */
  minPrice: 100_000_000,
  /** Un titre noté `hit` ou plus rapporte `fans` de fans en plus. */
  hit: 8,
  fans: 0.01,
};
