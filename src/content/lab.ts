/**
 * Contenu du labo : concevoir un serveur ou une offre d'hébergement en trois phases, puis le publier
 * et suivre ses ventes semaine après semaine. Montants en centimes, durées en semaines de jeu.
 * Valeurs de départ fictives : les modifier ici ne touche pas au moteur.
 */

export type ProductKind = 'server' | 'hosting';

export const LAB = {
  /** Points à répartir à chaque phase. */
  points: 6,
  /** Points au maximum sur un axe. */
  maxAxis: 4,
  /** Coût d'une semaine de développement. */
  stageCost: { server: 50_000, hosting: 30_000 } as Record<ProductKind, number>,
  /** Abonnés hébergés par machine du garage. */
  subsPerMachine: 12,
  /** Bonus de notoriété par produit noté 7 ou plus, et plafond. */
  famePerHit: 0.1,
  fameMax: 1.6,
};

export interface AxisDef {
  id: string;
  label: string;
  /** Nom d'icône de l'interface. */
  icon: string;
}

export interface StageDef {
  id: string;
  label: string;
  axes: [AxisDef, AxisDef, AxisDef];
}

export const STAGES: Record<ProductKind, StageDef[]> = {
  server: [
    {
      id: 'conception',
      label: 'Conception',
      axes: [
        { id: 'cpu', label: 'Processeur', icon: 'gpu' },
        { id: 'ram', label: 'Mémoire', icon: 'blade' },
        { id: 'board', label: 'Carte mère', icon: 'plug' },
      ],
    },
    {
      id: 'prototype',
      label: 'Prototype',
      axes: [
        { id: 'storage', label: 'Stockage', icon: 'disk' },
        { id: 'network', label: 'Réseau', icon: 'network' },
        { id: 'cooling', label: 'Refroidissement', icon: 'snow' },
      ],
    },
    {
      id: 'finition',
      label: 'Finition',
      axes: [
        { id: 'tests', label: 'Tests', icon: 'test' },
        { id: 'case', label: 'Boîtier', icon: 'box' },
        { id: 'docs', label: 'Documentation', icon: 'list' },
      ],
    },
  ],
  hosting: [
    {
      id: 'infra',
      label: 'Infrastructure',
      axes: [
        { id: 'uptime', label: 'Disponibilité', icon: 'pulse' },
        { id: 'perf', label: 'Performance', icon: 'bolt' },
        { id: 'security', label: 'Sécurité', icon: 'lock' },
      ],
    },
    {
      id: 'service',
      label: 'Service',
      axes: [
        { id: 'support', label: 'Support', icon: 'users' },
        { id: 'panel', label: 'Interface', icon: 'sliders' },
        { id: 'backups', label: 'Sauvegardes', icon: 'disk' },
      ],
    },
    {
      id: 'launch',
      label: 'Lancement',
      axes: [
        { id: 'marketing', label: 'Marketing', icon: 'flag' },
        { id: 'docs', label: 'Documentation', icon: 'list' },
        { id: 'partners', label: 'Partenaires', icon: 'briefcase' },
      ],
    },
  ],
};

export type SegmentId = 'pme' | 'stockage' | 'calcul' | 'sites' | 'sauvegarde' | 'jeux';

export interface SegmentDef {
  id: SegmentId;
  kind: ProductKind;
  label: string;
  icon: string;
  blurb: string;
  /** Répartition idéale attendue par le marché, par phase (chaque ligne fait LAB.points). */
  ideal: [number, number, number][];
  /** Prix « juste » : par machine vendue (serveur) ou par abonné et par semaine (hébergement). */
  price: number;
  /** Coût : fabrication d'une machine, ou exploitation d'un abonné pendant une semaine. */
  cost: number;
  /** Ventes ou nouveaux abonnés attendus par semaine au pic, pour une note de 7. */
  market: number;
  /** Condition de déblocage, lue par le moteur. */
  unlock: { kind: 'start' } | { kind: 'released'; of: ProductKind } | { kind: 'note'; of: ProductKind; min: number };
}

export const SEGMENTS: SegmentDef[] = [
  {
    id: 'pme',
    kind: 'server',
    label: 'Mini-serveur PME',
    icon: 'server',
    blurb: 'Une petite tour fiable pour les bureaux du coin.',
    ideal: [
      [2, 1, 3],
      [3, 2, 1],
      [1, 3, 2],
    ],
    price: 85_000,
    cost: 60_000,
    market: 3,
    unlock: { kind: 'start' },
  },
  {
    id: 'stockage',
    kind: 'server',
    label: 'Serveur de stockage',
    icon: 'disk',
    blurb: 'Beaucoup de disques, du réseau rapide, peu de calcul.',
    ideal: [
      [1, 2, 3],
      [4, 1, 1],
      [3, 1, 2],
    ],
    price: 160_000,
    cost: 105_000,
    market: 2.5,
    unlock: { kind: 'released', of: 'server' },
  },
  {
    id: 'calcul',
    kind: 'server',
    label: 'Serveur de calcul',
    icon: 'gpu',
    blurb: 'Processeurs et refroidissement poussés pour les labos et studios.',
    ideal: [
      [4, 2, 0],
      [0, 2, 4],
      [3, 1, 2],
    ],
    price: 320_000,
    cost: 210_000,
    market: 2,
    unlock: { kind: 'note', of: 'server', min: 7 },
  },
  {
    id: 'sites',
    kind: 'hosting',
    label: 'Hébergement de sites',
    icon: 'globe',
    blurb: 'Des sites vitrines pour commerces et associations.',
    ideal: [
      [2, 2, 2],
      [2, 3, 1],
      [3, 2, 1],
    ],
    price: 2_500,
    cost: 800,
    market: 3,
    unlock: { kind: 'released', of: 'server' },
  },
  {
    id: 'sauvegarde',
    kind: 'hosting',
    label: 'Sauvegarde en ligne',
    icon: 'lock',
    blurb: 'Des copies chiffrées, restaurables à tout moment.',
    ideal: [
      [2, 0, 4],
      [1, 1, 4],
      [2, 3, 1],
    ],
    price: 3_000,
    cost: 1_000,
    market: 2.5,
    unlock: { kind: 'released', of: 'hosting' },
  },
  {
    id: 'jeux',
    kind: 'hosting',
    label: 'Serveurs de jeu',
    icon: 'bolt',
    blurb: 'Des parties sans latence pour les communautés de joueurs.',
    ideal: [
      [1, 4, 1],
      [2, 3, 1],
      [4, 0, 2],
    ],
    price: 6_000,
    cost: 2_200,
    market: 2,
    unlock: { kind: 'note', of: 'hosting', min: 7 },
  },
];

export type PriceId = 'bas' | 'juste' | 'premium';

export const PRICES: { id: PriceId; label: string; icon: string; factor: number; demand: number }[] = [
  { id: 'bas', label: 'Prix bas', icon: '€', factor: 0.85, demand: 1.35 },
  { id: 'juste', label: 'Prix juste', icon: '€€', factor: 1, demand: 1 },
  { id: 'premium', label: 'Premium', icon: '€€€', factor: 1.3, demand: 0.6 },
];

/** Ventes d'un serveur selon son âge en semaines (pic en semaine 3, retrait après 16 semaines). */
export const SERVER_CURVE = [0.5, 0.9, 1, 0.85, 0.7, 0.58, 0.48, 0.4, 0.33, 0.27, 0.22, 0.18, 0.15, 0.12, 0.1, 0.08];

/** Nouveaux abonnés d'une offre selon son âge : montée en 4 semaines, puis lente décrue jusqu'à un plancher. */
export function hostingCurve(age: number): number {
  const ramp = [0.4, 0.7, 0.9, 1];
  if (age < ramp.length) return ramp[age];
  return Math.max(0.15, 0.93 ** (age - 3));
}

/** Part des abonnés qui partent chaque semaine selon la note. */
export function churnRate(note: number): number {
  return Math.max(0.01, 0.13 - 0.012 * note);
}
