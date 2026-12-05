/**
 * Contenu du jeu : concevoir du hardware (PC, serveur, OS), le sortir et le vendre.
 * Montants en centimes d'euro, durées en semaines de jeu. Valeurs fictives : les modifier ici ne touche pas au moteur.
 */

export const GAME_VERSION = 3;
export const START_CASH = 1_500_000;
/** Loyer du garage et salaire du fondateur, chaque semaine. */
export const WEEKLY_COST = 30_000;

export type LocationId = 'garage' | 'atelier' | 'usine';

export interface LocationDef {
  id: LocationId;
  label: string;
  blurb: string;
  /** Prix d'achat du lieu (payé au déménagement). */
  price: number;
  /** Fans requis pour pouvoir déménager. */
  fans: number;
  /** Loyer et salaire du fondateur, chaque semaine. */
  rent: number;
  /** Places pour les employés (le fondateur en plus). */
  seats: number;
  /** Produits développés en même temps. */
  parallel: number;
  /** Multiplicateur du coût de fabrication du matériel. */
  fab: number;
}

export const LOCATIONS: LocationDef[] = [
  { id: 'garage', label: 'Garage', blurb: 'Le fondateur, seul, un bureau et un établi.', price: 0, fans: 0, rent: WEEKLY_COST, seats: 0, parallel: 1, fab: 1 },
  { id: 'atelier', label: 'Atelier', blurb: 'Quatre bureaux pour embaucher une première équipe.', price: 5_000_000, fans: 1_000, rent: 80_000, seats: 4, parallel: 1, fab: 1 },
  {
    id: 'usine',
    label: 'Usine',
    blurb: 'Huit postes, une chaîne de montage (fabrication −20 %), deux produits en parallèle et les grands projets.',
    price: 30_000_000,
    fans: 10_000,
    rent: 300_000,
    seats: 8,
    parallel: 2,
    fab: 0.8,
  },
];

/** Employés : candidats tirés d'une graine, frais de recrutement = quelques semaines de salaire. */
export const STAFF = {
  candidates: 3,
  feeWeeks: 2,
  /** Salaire hebdomadaire par point (Technique + Design) de l'employé. */
  salaryPerPoint: 5_000,
  /** Points d'un candidat : base + par année de jeu, plus un écart tiré de la graine. */
  base: 6,
  perYear: 2,
  spread: 6,
  /** Effet de la phase sur les points de l'équipe : conception, prototype (technique), finitions (design). */
  focus: [
    { tech: 1, design: 1 },
    { tech: 1.25, design: 0.75 },
    { tech: 0.75, design: 1.25 },
  ],
  /** Rôles proposés au recrutement : ingénieurs (Technique, Design) ou chercheurs (Recherche). */
  roles: ['ingenieur', 'chercheur'] as const,
  /** Formation : +2 points sur une stat ; coût en points de recherche (base + par formation déjà suivie). */
  train: { gain: 2, base: 20, step: 10 },
  names: ['Inès', 'Hugo', 'Léa', 'Malik', 'Chloé', 'Yanis', 'Sarah', 'Noah', 'Camille', 'Adam', 'Jade', 'Lucas', 'Manon', 'Rayan', 'Zoé', 'Théo', 'Nina', 'Samir', 'Lina', 'Tom'],
};
export type Role = (typeof STAFF.roles)[number];

/**
 * Recherche : points gagnés à chaque semaine de développement (selon la phase) et par les chercheurs.
 * Ils débloquent les composants (à partir de l'année 2), les architectures, la formation et les améliorations.
 */
export const RESEARCH = {
  /** Points par produit actif et par semaine : conception, prototype, finitions. */
  dev: [4, 2, 2],
  /** Points par semaine pour chaque point de Recherche d'un chercheur. */
  perStat: 0.5,
  /** Coût d'un composant = sa Technique × ce facteur. */
  partFactor: 0.6,
};

export type UpgradeEffect = 'dev' | 'fab' | 'sales' | 'fans';

export interface UpgradeDef {
  id: string;
  label: string;
  blurb: string;
  cost: number;
  effect: UpgradeEffect;
  /** +0,15 = +15 % (points de dev, ventes, fans) ; −0,1 = −10 % (fabrication). */
  value: number;
  requires?: string;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'communaute', label: 'Communauté', blurb: 'Un forum et des lettres d’information : +25 % de fans à chaque sortie.', cost: 40, effect: 'fans', value: 0.25 },
  { id: 'sav', label: 'Service après-vente', blurb: 'Des clients rassurés achètent plus : ventes +10 %.', cost: 50, effect: 'sales', value: 0.1 },
  { id: 'outils', label: 'Outils de conception', blurb: 'Logiciels de CAO : +15 % de points de développement.', cost: 60, effect: 'dev', value: 0.15 },
  { id: 'chaine', label: 'Chaîne optimisée', blurb: 'Moins de rebuts : fabrication −10 %.', cost: 80, effect: 'fab', value: -0.1 },
  { id: 'simulation', label: 'Simulation numérique', blurb: 'Prototypes virtuels : encore +15 % de points de développement.', cost: 200, effect: 'dev', value: 0.15, requires: 'outils' },
  { id: 'marketing', label: 'Campagnes ciblées', blurb: 'Publicité au bon endroit : ventes +15 %.', cost: 160, effect: 'sales', value: 0.15, requires: 'sav' },
];

/** Une année de jeu : 12 mois de 4 semaines. */
export const WEEKS_PER_MONTH = 4;
export const MONTHS_PER_YEAR = 12;
export const WEEKS_PER_YEAR = WEEKS_PER_MONTH * MONTHS_PER_YEAR;
/** Durée réelle d'une semaine à la vitesse ×1. */
export const WEEK_MS = 4000;

export type ArchId = 'pc' | 'server' | 'os' | 'console' | 'supercalc';
export type AudienceId = 'bureau' | 'joueurs' | 'createurs' | 'entreprises';
export type Affinity = 3 | 2 | 1 | 0;

export interface ArchDef {
  id: ArchId;
  label: string;
  icon: string;
  blurb: string;
  /** Coût de développement payé au lancement. */
  devCost: number;
  /** Part du marché total que représente cette famille de produits (affichage et ventes). */
  marketShare: number;
  /** Ventes par semaine au pic, pour une note de 6 et aucun fan. */
  market: number;
  /** Ventes hebdomadaires des concurrents (pour la part de marché). */
  rivals: number;
  /** Affinité avec chaque clientèle : 3 = +++, 0 = à éviter. */
  affinity: Record<AudienceId, Affinity>;
  /** Fans requis pour pouvoir rechercher l'architecture. */
  fans: number;
  /** Points de recherche pour la débloquer (0 = disponible d'emblée). */
  research: number;
  /** Logiciel : les composants sont des modules, payés au développement et non à l'unité. */
  software: boolean;
  /** Lieu requis (grands projets : usine). */
  location: LocationId;
  /** Durée des phases et points prévus, multipliés (grands projets plus longs). */
  weeksMult: number;
  /** Nombre de jeux de composants par unité (un supercalculateur en contient beaucoup). */
  unitMult: number;
}

export const ARCHS: ArchDef[] = [
  {
    id: 'pc',
    label: 'PC',
    icon: 'cube',
    blurb: 'Un ordinateur de bureau, le cœur du marché.',
    devCost: 300_000,
    marketShare: 0.56,
    market: 4,
    rivals: 30,
    affinity: { bureau: 3, joueurs: 3, createurs: 2, entreprises: 1 },
    fans: 0,
    research: 0,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'server',
    label: 'Serveur',
    icon: 'server',
    blurb: 'Une machine robuste, vendue cher à peu de clients.',
    devCost: 600_000,
    marketShare: 0.24,
    market: 1.6,
    rivals: 10,
    affinity: { bureau: 1, joueurs: 0, createurs: 2, entreprises: 3 },
    fans: 400,
    research: 25,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'os',
    label: 'OS',
    icon: 'globe',
    blurb: 'Un système d’exploitation : peu coûteux à produire, vendu en masse.',
    devCost: 400_000,
    marketShare: 0.2,
    market: 14,
    rivals: 90,
    affinity: { bureau: 3, joueurs: 2, createurs: 2, entreprises: 2 },
    fans: 1500,
    research: 50,
    software: true,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'console',
    label: 'Console',
    icon: 'gpu',
    blurb: 'Grand projet : une console de jeu, vendue en masse aux joueurs.',
    devCost: 2_000_000,
    marketShare: 0.3,
    market: 12,
    rivals: 40,
    affinity: { bureau: 1, joueurs: 3, createurs: 1, entreprises: 0 },
    fans: 10_000,
    research: 150,
    software: false,
    location: 'usine',
    weeksMult: 1.5,
    unitMult: 1,
  },
  {
    id: 'supercalc',
    label: 'Supercalculateur',
    icon: 'rack',
    blurb: 'Grand projet : des centaines de processeurs, quelques clients très riches.',
    devCost: 3_000_000,
    marketShare: 0.05,
    market: 0.6,
    rivals: 3,
    affinity: { bureau: 0, joueurs: 0, createurs: 2, entreprises: 3 },
    fans: 10_000,
    research: 200,
    software: false,
    location: 'usine',
    weeksMult: 1.5,
    unitMult: 8,
  },
];

export interface AudienceDef {
  id: AudienceId;
  label: string;
  icon: string;
  /** Part de Technique attendue dans le total Technique + Design (0 à 1). */
  tech: number;
  /** Goûts : forme, finition et couleurs préférées. */
  shape: string;
  finish: string;
  colors: string[];
}

export const AUDIENCES: AudienceDef[] = [
  { id: 'bureau', label: 'Bureau', icon: 'briefcase', tech: 0.45, shape: 'compact', finish: 'plastique', colors: ['blanc', 'gris'] },
  { id: 'joueurs', label: 'Joueurs', icon: 'bolt', tech: 0.65, shape: 'tour', finish: 'metal', colors: ['noir', 'rouge'] },
  { id: 'createurs', label: 'Créateurs', icon: 'sliders', tech: 0.4, shape: 'compact', finish: 'alu', colors: ['blanc', 'bleu'] },
  { id: 'entreprises', label: 'Entreprises', icon: 'building', tech: 0.7, shape: 'rack', finish: 'metal', colors: ['noir', 'gris'] },
];

export interface ComponentDef {
  id: string;
  label: string;
  /** Points de Technique à effort normal. */
  tech: number;
  /** Coût par unité vendue (matériel) ou coût de développement (module logiciel). */
  cost: number;
  /** Année de jeu où le composant devient disponible. */
  year: number;
}

export interface SlotDef {
  id: string;
  label: string;
  icon: string;
  parts: ComponentDef[];
}

const HW_SLOTS: SlotDef[] = [
  {
    id: 'cpu',
    label: 'Processeur',
    icon: 'gpu',
    parts: [
      { id: 'cpu1', label: 'Mono-cœur 1 GHz', tech: 20, cost: 6_000, year: 1 },
      { id: 'cpu2', label: 'Double cœur 2 GHz', tech: 35, cost: 11_000, year: 1 },
      { id: 'cpu3', label: 'Quatre cœurs 3 GHz', tech: 55, cost: 18_000, year: 2 },
      { id: 'cpu4', label: 'Huit cœurs 4 GHz', tech: 80, cost: 26_000, year: 3 },
      { id: 'cpu5', label: 'Douze cœurs 4,5 GHz', tech: 105, cost: 35_000, year: 4 },
      { id: 'cpu6', label: 'Seize cœurs 5 GHz', tech: 135, cost: 46_000, year: 5 },
      { id: 'cpu7', label: 'Vingt-quatre cœurs', tech: 175, cost: 60_000, year: 6 },
    ],
  },
  {
    id: 'ram',
    label: 'Mémoire',
    icon: 'blade',
    parts: [
      { id: 'ram1', label: '2 Go', tech: 15, cost: 3_000, year: 1 },
      { id: 'ram2', label: '4 Go', tech: 28, cost: 5_500, year: 1 },
      { id: 'ram3', label: '8 Go', tech: 45, cost: 9_000, year: 2 },
      { id: 'ram4', label: '16 Go', tech: 65, cost: 14_000, year: 3 },
      { id: 'ram5', label: '32 Go', tech: 85, cost: 19_000, year: 4 },
      { id: 'ram6', label: '64 Go', tech: 110, cost: 25_000, year: 5 },
      { id: 'ram7', label: '128 Go', tech: 140, cost: 33_000, year: 6 },
    ],
  },
  {
    id: 'board',
    label: 'Carte mère',
    icon: 'plug',
    parts: [
      { id: 'mb1', label: 'Basique', tech: 12, cost: 4_000, year: 1 },
      { id: 'mb2', label: 'Standard', tech: 22, cost: 7_000, year: 1 },
      { id: 'mb3', label: 'Avancée', tech: 36, cost: 11_000, year: 2 },
      { id: 'mb4', label: 'Pro', tech: 52, cost: 16_000, year: 3 },
      { id: 'mb5', label: 'Gaming', tech: 68, cost: 21_000, year: 4 },
      { id: 'mb6', label: 'Station', tech: 88, cost: 28_000, year: 5 },
      { id: 'mb7', label: 'Bi-processeur', tech: 112, cost: 37_000, year: 6 },
    ],
  },
];

const OS_SLOTS: SlotDef[] = [
  {
    id: 'kernel',
    label: 'Noyau',
    icon: 'cube',
    parts: [
      { id: 'k1', label: 'Monotâche', tech: 20, cost: 0, year: 1 },
      { id: 'k2', label: 'Multitâche', tech: 35, cost: 50_000, year: 1 },
      { id: 'k3', label: 'Multicœur', tech: 55, cost: 120_000, year: 2 },
      { id: 'k4', label: 'Temps réel', tech: 80, cost: 250_000, year: 3 },
      { id: 'k5', label: 'Distribué', tech: 105, cost: 400_000, year: 4 },
      { id: 'k6', label: 'Virtualisé', tech: 135, cost: 600_000, year: 5 },
      { id: 'k7', label: 'Micro-noyau sûr', tech: 175, cost: 850_000, year: 6 },
    ],
  },
  {
    id: 'drivers',
    label: 'Pilotes',
    icon: 'plug',
    parts: [
      { id: 'd1', label: 'Essentiels', tech: 15, cost: 0, year: 1 },
      { id: 'd2', label: 'Étendus', tech: 28, cost: 40_000, year: 1 },
      { id: 'd3', label: 'Universels', tech: 45, cost: 100_000, year: 2 },
      { id: 'd4', label: 'Certifiés', tech: 65, cost: 200_000, year: 3 },
      { id: 'd5', label: 'Prêts à l’emploi', tech: 85, cost: 320_000, year: 4 },
      { id: 'd6', label: 'Auto-réparants', tech: 110, cost: 480_000, year: 5 },
      { id: 'd7', label: 'Avec IA embarquée', tech: 140, cost: 700_000, year: 6 },
    ],
  },
  {
    id: 'ui',
    label: 'Interface',
    icon: 'sliders',
    parts: [
      { id: 'u1', label: 'Ligne de commande', tech: 12, cost: 0, year: 1 },
      { id: 'u2', label: 'Fenêtres', tech: 22, cost: 30_000, year: 1 },
      { id: 'u3', label: 'Bureau 3D', tech: 36, cost: 80_000, year: 2 },
      { id: 'u4', label: 'Tactile', tech: 52, cost: 160_000, year: 3 },
      { id: 'u5', label: 'Vocale', tech: 68, cost: 250_000, year: 4 },
      { id: 'u6', label: 'Réalité mixte', tech: 88, cost: 380_000, year: 5 },
      { id: 'u7', label: 'Neuronale', tech: 112, cost: 550_000, year: 6 },
    ],
  },
];

/** Tous les composants (matériel et modules logiciels), pour la recherche. */
export const ALL_PARTS: ComponentDef[] = [...HW_SLOTS, ...OS_SLOTS].flatMap((x) => x.parts);

export function slotsOf(arch: ArchId): SlotDef[] {
  return arch === 'os' ? OS_SLOTS : HW_SLOTS;
}

/** Effort par emplacement (0 à 4 crans, 6 crans au total) : multiplicateur de Technique. */
export const EFFORT = { total: 6, max: 4, mult: [0.6, 0.85, 1, 1.15, 1.3] };

export interface StyleOption {
  id: string;
  label: string;
  /** Points de Design. */
  design: number;
  /** Coût ajouté par unité vendue. */
  cost: number;
}

export interface StyleDef {
  shapes: StyleOption[];
  finishes: StyleOption[];
  colors: { id: string; label: string; hex: string }[];
}

/** Pour un OS : « forme » = thème de l'interface, « finition » = boîte de vente. */
export function styleOf(arch: ArchId): StyleDef {
  const colors = [
    { id: 'blanc', label: 'Blanc', hex: '#f4f1ea' },
    { id: 'gris', label: 'Gris', hex: '#9aa1a9' },
    { id: 'noir', label: 'Noir', hex: '#2b2a33' },
    { id: 'rouge', label: 'Rouge', hex: '#c8443a' },
    { id: 'bleu', label: 'Bleu', hex: '#2f6fb3' },
  ];
  if (arch === 'os')
    return {
      shapes: [
        { id: 'compact', label: 'Épuré', design: 22, cost: 0 },
        { id: 'tour', label: 'Ludique', design: 18, cost: 0 },
        { id: 'rack', label: 'Classique', design: 15, cost: 0 },
      ],
      finishes: [
        { id: 'plastique', label: 'Boîte carton', design: 10, cost: 300 },
        { id: 'metal', label: 'Coffret', design: 20, cost: 800 },
        { id: 'alu', label: 'Collector', design: 32, cost: 2_000 },
      ],
      colors,
    };
  return {
    shapes: [
      { id: 'tour', label: 'Tour', design: 15, cost: 3_000 },
      { id: 'compact', label: 'Compact', design: 22, cost: 4_500 },
      { id: 'rack', label: 'Rack', design: 18, cost: 6_000 },
    ],
    finishes: [
      { id: 'plastique', label: 'Plastique', design: 10, cost: 0 },
      { id: 'metal', label: 'Métal brossé', design: 20, cost: 4_000 },
      { id: 'alu', label: 'Aluminium', design: 32, cost: 11_000 },
    ],
    colors,
  };
}

/** Phases de développement : conception (après le choix de l'architecture), prototype (après le matériel), finitions (après le style). */
export const PHASES = [
  { id: 'conception', label: 'Conception', weeks: 2 },
  { id: 'prototype', label: 'Prototype', weeks: 3 },
  { id: 'finitions', label: 'Finitions', weeks: 2 },
] as const;

/** Total Technique + Design attendu en année 1 ; il monte de 30 % par an et suit ton meilleur produit. */
export const EXPECTED = { base: 220, growth: 1.3, record: 0.95 };

export const PRICES = [
  { id: 'bas', label: 'Prix bas', icon: '€', markup: 1.5, demand: 1.35 },
  { id: 'juste', label: 'Prix juste', icon: '€€', markup: 2, demand: 1 },
  { id: 'premium', label: 'Premium', icon: '€€€', markup: 2.8, demand: 0.6 },
] as const;
export type PriceId = (typeof PRICES)[number]['id'];

/** Prix de vente minimal d'un OS (sinon une boîte carton vaudrait 6 €). */
export const OS_BASE_PRICE = 9_000;

/** Ventes selon l'âge en semaines : pic en semaine 3, retrait après 20 semaines. */
export const SALES_CURVE = [0.45, 0.85, 1, 0.92, 0.82, 0.72, 0.63, 0.55, 0.48, 0.42, 0.36, 0.31, 0.27, 0.23, 0.2, 0.17, 0.14, 0.12, 0.1, 0.08];

export const REVIEWERS = [
  { id: 'octet', name: 'Octet Mag' },
  { id: 'pixel', name: 'PixelHebdo' },
  { id: 'gazette', name: 'La Gazette du Geek' },
  { id: 'techco', name: 'Tech & Co' },
];
