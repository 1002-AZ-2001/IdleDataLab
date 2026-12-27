/**
 * Contenu du lot 6 : entreprises concurrentes datées et gammes de produits.
 * Noms parodiques, dates inspirées de la vraie chronologie (Atari 1972, Microsoft 1975, Apple 1976,
 * Compaq 1982-2002, Famicom 1983, PlayStation 1994).
 */
import { SCALE, type ArchId } from './hardware';

export interface CompanyDef {
  id: string;
  label: string;
  /** Première et dernière année d'activité (null : toujours là). */
  from: number;
  to: number | null;
  /** Architectures jouées, chacune à partir d'une année, avec le nom de ses modèles. */
  archs: { arch: ArchId; from: number; model: string }[];
  /** Note moyenne de ses produits (sur 10, relative aux attentes de l'époque). */
  quality: number;
  /** Semaines moyennes entre deux sorties. */
  every: number;
}

export const COMPANIES: CompanyDef[] = [
  {
    id: 'ibn',
    label: 'IBN',
    from: 1970,
    to: null,
    archs: [
      { arch: 'server', from: 1970, model: 'IBN Système' },
      { arch: 'supercalc', from: 1976, model: 'IBN Colosse' },
      { arch: 'pc', from: 1981, model: 'IBN PC' },
    ],
    quality: 6.5,
    every: 26,
  },
  { id: 'texas', label: 'Texas Instrumentos', from: 1970, to: null, archs: [{ arch: 'calc', from: 1970, model: 'TI-Calc' }], quality: 6, every: 22 },
  {
    id: 'atarix',
    label: 'Atarix',
    from: 1972,
    to: 1996,
    archs: [
      { arch: 'console', from: 1972, model: 'Atarix VCS' },
      { arch: 'pc', from: 1979, model: 'Atarix Micro' },
    ],
    quality: 6,
    every: 30,
  },
  { id: 'microdur', label: 'Microdur', from: 1975, to: null, archs: [{ arch: 'os', from: 1975, model: 'Fenêtres' }], quality: 6.5, every: 40 },
  {
    id: 'pomme',
    label: 'Pomme',
    from: 1976,
    to: null,
    archs: [
      { arch: 'pc', from: 1976, model: 'Pomme' },
      { arch: 'portable', from: 1989, model: 'PommeBook' },
      { arch: 'mobile', from: 2007, model: 'jePhone' },
      { arch: 'player', from: 2001, model: 'jePod' },
      { arch: 'tablet', from: 2010, model: 'jePad' },
      { arch: 'watch', from: 2015, model: 'jeMontre' },
      { arch: 'earbuds', from: 2016, model: 'jePods' },
    ],
    quality: 7.5,
    every: 40,
  },
  { id: 'craie', label: 'Craie Research', from: 1976, to: 1996, archs: [{ arch: 'supercalc', from: 1976, model: 'Craie' }], quality: 7.5, every: 60 },
  {
    id: 'compac',
    label: 'Compac',
    from: 1982,
    to: 2002,
    archs: [
      { arch: 'pc', from: 1982, model: 'Compac Deskpro' },
      { arch: 'portable', from: 1983, model: 'Compac Portable' },
    ],
    quality: 6,
    every: 30,
  },
  {
    id: 'nintendou',
    label: 'Nintendou',
    from: 1983,
    to: null,
    archs: [
      { arch: 'console', from: 1983, model: 'Famicône' },
      { arch: 'handheld', from: 1989, model: 'Jeu Garçon' },
    ],
    quality: 7.5,
    every: 50,
  },
  // Lot 68.
  { id: 'hachepe', label: 'Hache-Pé', from: 1984, to: null, archs: [{ arch: 'printer', from: 1984, model: 'Hache-Pé Jet' }], quality: 7, every: 30 },
  { id: 'epsonne', label: 'Epsonne', from: 1984, to: null, archs: [{ arch: 'printer', from: 1984, model: 'Epsonne Stylo' }], quality: 6.5, every: 30 },
  {
    id: 'sonix',
    label: 'Sonix',
    from: 1994,
    to: null,
    archs: [
      { arch: 'console', from: 1994, model: 'JouStation' },
      { arch: 'camera', from: 1996, model: 'Sonix Clic' },
      { arch: 'earbuds', from: 2017, model: 'Sonix Bulle' },
    ],
    quality: 7.5,
    every: 60,
  },
  {
    id: 'samsong',
    label: 'Samsong',
    from: 2009,
    to: null,
    archs: [
      { arch: 'mobile', from: 2009, model: 'Galaxie' },
      { arch: 'tablet', from: 2011, model: 'Galaxie Tab' },
      { arch: 'earbuds', from: 2019, model: 'Galaxie Boutons' },
    ],
    quality: 7,
    every: 30,
  },
  { id: 'oculeux', label: 'Oculeux', from: 2016, to: null, archs: [{ arch: 'vr', from: 2016, model: 'Oculeux Faille' }], quality: 7.5, every: 60 },
  // Lot 62.
  { id: 'xiaomiam', label: 'Xiaomiam', from: 2018, to: null, archs: [{ arch: 'mobile', from: 2018, model: 'Xiaomiam Mi' }], quality: 6.5, every: 26 },
  {
    id: 'nvidion',
    label: 'Nvidion',
    from: 2020,
    to: null,
    archs: [
      { arch: 'server', from: 2020, model: 'Nvidion DGZ' },
      { arch: 'supercalc', from: 2020, model: 'Nvidion Pod' },
    ],
    quality: 8,
    every: 40,
  },
  { id: 'valvo', label: 'Valvo', from: 2022, to: null, archs: [{ arch: 'handheld', from: 2022, model: 'Valvo Pont' }], quality: 7.5, every: 60 },
];

/**
 * Filiales (lot 16) : un concurrent racheté continue de sortir ses modèles et te reverse une part de ses ventes.
 * Montants en centimes. `margin` : marge par unité vendue ; `payback` : prix = années de revenu ; `fans` : fans gagnés par unité vendue sur un an.
 */
export const SUB = { share: 0.3, min: 2_000_000_000 * SCALE, margin: 6_000_000, payback: 8, fans: 0.02 };

export const RIVAL = {
  /** Semaines d'avance de l'annonce d'une sortie. */
  notice: 4,
  /** Écart de note autour de la qualité de l'entreprise. */
  spread: 1.5,
  /** Poids de la pression d'un produit concurrent sur tes ventes. */
  weight: 0.5,
  /** Multiplicateur minimal de tes ventes : un concurrent ne coupe jamais plus de la moitié. */
  floor: 0.5,
  /** Sorties anciennes gardées pour l'historique. */
  keep: 30,
  /** Note d'un « gros produit » annoncé dans l'inbox. */
  bigScore: 8,
  /** Nouvelles des concurrents gardées (elles ne bloquent jamais le temps). */
  news: 3,
  /** Semaines comptées pour les parts de marché par entreprise. */
  shareWeeks: 12,
};

export const LINE = {
  /** Effet de la réputation sur les ventes, par point au-dessus ou au-dessous de 6. */
  sales: 0.05,
  min: 0.8,
  max: 1.2,
  /** Hype de départ à partir de cette réputation. */
  hypeFrom: 7,
  hypePerPoint: 6,
  hypeMax: 15,
  /** Poids des derniers produits sortis de la gamme, du plus récent au plus ancien. */
  weights: [3, 2, 1],
};

/** Cannibalisation (lot 11) : ventes d'un produit quand un successeur de sa gamme, au moins aussi bien noté, est en vente. */
export const CANNIBAL = 0.6;
