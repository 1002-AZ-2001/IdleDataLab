/**
 * Événements du marché (lot 12) : grands événements historiques à leur vraie date,
 * petits aléas tirés chaque année, défauts de produits.
 *
 * Les chiffres réels sont adoucis pour le jeu. Sources des faits : voir
 * docs/superpowers/specs/2026-12-06-lot12-evenements-design.md.
 */
import type { ArchId, SlotId } from './hardware';

/** `market` : multiplie la taille du marché ; `shortage` : surcoût d'une famille de composants ; `news` : nouvelle seule. */
export type EventKind = 'market' | 'shortage' | 'news';
export type EventTarget = ArchId | SlotId | 'all';

export interface HistoricEvent {
  id: string;
  year: number;
  kind: EventKind;
  target: EventTarget;
  /** Multiplicateur de marché, ou surcoût (1 = +100 %). */
  value: number;
  weeks: number;
  title: string;
  /** Le fait réel, en une phrase, sans nom de marque. */
  fact: string;
}

export const HISTORIC_EVENTS: HistoricEvent[] = [
  {
    id: 'h1977',
    year: 1977,
    kind: 'market',
    target: 'pc',
    value: 1.25,
    weeks: 48,
    title: 'La micro-informatique décolle',
    fact: 'En 1977, trois micro-ordinateurs grand public sortent la même année.',
  },
  {
    id: 'h1983',
    year: 1983,
    kind: 'market',
    target: 'console',
    value: 0.5,
    weeks: 96,
    title: 'Krach du jeu vidéo',
    fact: 'Aux États-Unis, les recettes du jeu vidéo passent de 3,2 milliards de dollars en 1983 à environ 100 millions en 1985.',
  },
  {
    id: 'h1988',
    year: 1988,
    kind: 'shortage',
    target: 'ram',
    value: 1,
    weeks: 48,
    title: 'Pénurie de mémoire',
    fact: 'En 1988, le prix d’une puce mémoire 256K passe de 2,95 $ à 12,45 $.',
  },
  {
    id: 'h1994',
    year: 1994,
    kind: 'news',
    target: 'all',
    value: 0,
    weeks: 0,
    title: 'Un processeur rappelé',
    fact: 'En 1994, un fondeur rappelle tout un processeur à cause d’un bug de division : 475 millions de dollars de charge.',
  },
  {
    id: 'h2001',
    year: 2001,
    kind: 'market',
    target: 'all',
    value: 0.9,
    weeks: 48,
    title: 'La bulle Internet éclate',
    fact: 'En 2001, les ventes mondiales de micro-ordinateurs baissent pour la première fois (−4,6 %).',
  },
  {
    id: 'h2009',
    year: 2009,
    kind: 'market',
    target: 'all',
    value: 0.9,
    weeks: 48,
    title: 'Crise financière',
    fact: 'Début 2009, les ventes de micro-ordinateurs reculent de 6 à 7 % sur un an.',
  },
  {
    id: 'h2011',
    year: 2011,
    kind: 'shortage',
    target: 'storage',
    value: 1,
    weeks: 24,
    title: 'Inondations en Thaïlande',
    fact: 'En 2011, des inondations touchent 40 à 45 % de la production mondiale de disques durs ; les prix montent de 73 à 150 %.',
  },
];

/** Tirage annuel des petits événements (les années sans événement historique). */
export const EVENT_DRAW = {
  chance: 0.6,
  boom: { share: 0.5, value: 1.2, weeks: 24 },
  slump: { share: 0.2, value: 0.85, weeks: 24 },
  shortage: { share: 0.3, value: 0.4, minWeeks: 12, maxWeeks: 24 },
} as const;

/** Bornes du cumul : marché jamais sous ×0,4, surcoût d'une famille jamais au-dessus de +150 %. */
export const EVENT_LIMITS = { marketFloor: 0.4, shortageCap: 1.5 } as const;

/** Défauts de produits : risque selon la note, découverte, rappel ou scandale. */
export const FLAW = {
  chance: [
    { below: 5, p: 0.1 },
    { below: 8, p: 0.05 },
    { below: Infinity, p: 0.02 },
  ],
  /** Découverte entre 4 et 10 semaines après la sortie. */
  found: [4, 10],
  /** Part du coût de fabrication des unités vendues payée pour un rappel. */
  recallShare: 0.5,
  scandalChance: 0.5,
  /** Scandale révélé 4 à 8 semaines après le choix « Ignorer ». */
  scandalDelay: [4, 8],
  scandalFans: 0.15,
  scandalSales: 0.5,
} as const;

/** Noms des petits événements, choisis par le tirage. */
export const EVENT_NAMES = {
  boom: ['Engouement du public', 'Effet de mode', 'Les magazines s’enflamment', 'Rentrée record', 'Fêtes de fin d’année exceptionnelles'],
  slump: ['Le public attend la suite', 'Ralentissement des achats', 'Les magasins ont trop de stock', 'Crédit plus cher'],
  shortage: ['Grève chez un fondeur', 'Incendie dans une usine', 'Retards au port', 'Demande mondiale en hausse'],
} as const;
