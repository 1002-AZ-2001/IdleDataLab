/**
 * Contenu du jeu : concevoir du hardware de 1970 à nos jours, le sortir et le vendre.
 * Montants en centimes d'euro, durées en semaines de jeu. Valeurs fictives : les modifier ici ne touche pas au moteur.
 */

export const GAME_VERSION = 23;
/** Année de départ d'une nouvelle partie. */
export const START_YEAR = 1970;
/** Échelle du jeu (lot 29) : volumes, argent fixe et fans ×100 ; prix et coûts par unité inchangés. */
export const SCALE = 100;

export const START_CASH = 1_500_000 * SCALE;
/** Loyer du garage et salaire du fondateur, chaque semaine. */
export const WEEKLY_COST = 30_000 * SCALE;

export type LocationId = 'garage' | 'atelier' | 'usine' | 'campus';

export interface LocationDef {
  id: LocationId;
  label: string;
  blurb: string;
  /** Prix d'achat du lieu (payé au déménagement). */
  price: number;
  /** Fans requis pour pouvoir déménager. */
  fans: number;
  /** Année à partir de laquelle on peut s'y installer (lot 38). */
  year?: number;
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
  { id: 'atelier', label: 'Atelier', blurb: 'Quatre bureaux pour embaucher une première équipe.', price: 5_000_000 * SCALE, fans: 2_000 * SCALE, rent: 80_000 * SCALE, seats: 4, parallel: 1, fab: 1 },
  {
    id: 'usine',
    label: 'Usine',
    blurb: 'Huit postes, une chaîne de montage (fabrication −20 %), deux produits en parallèle et les grands projets.',
    price: 30_000_000 * SCALE,
    fans: 25_000 * SCALE,
    rent: 300_000 * SCALE,
    seats: 8,
    parallel: 2,
    fab: 0.8,
  },
  {
    id: 'campus',
    label: 'Campus',
    blurb: 'Seize postes, trois produits en parallèle et une fabrication robotisée (−30 %).',
    price: 6_500_000_000 * SCALE,
    fans: 50_000 * SCALE,
    year: 1995,
    rent: 6_000_000 * SCALE,
    seats: 16,
    parallel: 3,
    fab: 0.7,
  },
];

/** Employés : candidats tirés d'une graine, frais de recrutement = quelques semaines de salaire. */
export const STAFF = {
  candidates: 3,
  feeWeeks: 2,
  /** Salaire hebdomadaire par point (Technique + Design) de l'employé. */
  salaryPerPoint: 5_000 * SCALE,
  /** Points d'un candidat : base + par année de jeu, plus un écart tiré de la graine. */
  base: 6,
  perYear: 0.6,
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

export type UpgradeEffect = 'dev' | 'fab' | 'sales' | 'fans' | 'rp' | 'review' | 'routeCost' | 'shipDelay' | 'export' | 'audience' | 'catReview' | 'catSales' | 'catFab' | 'patent' | 'slotTech' | 'slotCost';

export interface UpgradeDef {
  id: string;
  label: string;
  blurb: string;
  cost: number;
  effect: UpgradeEffect;
  /** +0,15 = +15 % (points de dev, ventes, fans) ; −0,1 = −10 % (fabrication). */
  value: number;
  requires?: string;
  /** Année (calendrier) à partir de laquelle la technologie peut être recherchée. */
  year?: number;
  /** Lot 23 : public (études de marché) ou catégorie (technologies, brevets) visé. */
  target?: string;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'communaute', label: 'Communauté', blurb: 'Un forum et des lettres d’information : +25 % de fans à chaque sortie.', cost: 40, effect: 'fans', value: 0.25 },
  { id: 'sav', label: 'Service après-vente', blurb: 'Des clients rassurés achètent plus : ventes +10 %.', cost: 50, effect: 'sales', value: 0.1 },
  { id: 'outils', label: 'Outils de conception', blurb: 'Logiciels de CAO : +15 % de points de développement.', cost: 60, effect: 'dev', value: 0.15 },
  { id: 'chaine', label: 'Chaîne optimisée', blurb: 'Moins de rebuts : fabrication −10 %.', cost: 80, effect: 'fab', value: -0.1 },
  { id: 'simulation', label: 'Simulation numérique', blurb: 'Prototypes virtuels : encore +15 % de points de développement.', cost: 200, effect: 'dev', value: 0.15, requires: 'outils' },
  { id: 'marketing', label: 'Campagnes ciblées', blurb: 'Publicité au bon endroit : ventes +15 %.', cost: 160, effect: 'sales', value: 0.15, requires: 'sav' },
  // Technologies d'entreprise datées (lot 14) : un usage aux points de recherche à chaque époque.
  { id: 'qualite', label: 'Contrôle qualité statistique', blurb: 'Mesurer chaque lot pour corriger les défauts : notes +0,15.', cost: 400, effect: 'review', value: 0.15, year: 1976 },
  { id: 'labo', label: 'Laboratoire de mesure', blurb: 'Oscilloscopes et bancs d’essai : points de recherche +10 %.', cost: 500, effect: 'rp', value: 0.1, year: 1978 },
  { id: 'cms', label: 'Composants montés en surface', blurb: 'Des cartes plus petites, posées par machine : fabrication −5 %.', cost: 700, effect: 'fab', value: -0.05, year: 1981 },
  { id: 'tele', label: 'Publicité télévisée', blurb: 'Tes produits au journal de 20 h : ventes +3 %.', cost: 800, effect: 'sales', value: 0.03, year: 1983 },
  { id: 'jat', label: 'Production juste-à-temps', blurb: 'Moins de stock qui dort à l’usine : fabrication −3 %.', cost: 900, effect: 'fab', value: -0.03, year: 1985 },
  { id: 'puces', label: 'Conception de puces maison', blurb: 'Tu dessines tes puces, un fondeur les grave : développement +10 %.', cost: 1100, effect: 'dev', value: 0.1, year: 1987 },
  { id: 'distrib', label: 'Réseau de distributeurs', blurb: 'Tes produits dans les grandes surfaces : ventes +3 %.', cost: 1300, effect: 'sales', value: 0.03, year: 1990 },
  { id: 'web', label: 'Site web de l’entreprise', blurb: 'Le Web devient libre : tes fans te trouvent en ligne, +10 % à chaque sortie.', cost: 1400, effect: 'fans', value: 0.1, year: 1993 },
  { id: 'enligne', label: 'Vente en ligne', blurb: 'Commander depuis chez soi : ventes +5 %.', cost: 1700, effect: 'sales', value: 0.05, year: 1995 },
  { id: 'forum', label: 'Forum d’entraide en ligne', blurb: 'Tes clients se répondent entre eux : fans +10 % à chaque sortie.', cost: 1800, effect: 'fans', value: 0.1, year: 1998 },
  { id: 'tests', label: 'Tests automatisés', blurb: 'Chaque version vérifiée par des robots de test : notes +0,15.', cost: 2000, effect: 'review', value: 0.15, year: 2000 },
  { id: 'soustraitance', label: 'Usines sous-traitées', blurb: 'Des partenaires fabriquent à grande échelle : fabrication −5 %.', cost: 2300, effect: 'fab', value: -0.05, year: 2003 },
  { id: 'nuage', label: 'Calcul dans le nuage', blurb: 'Des serveurs loués à la demande pour simuler : points de recherche +15 %.', cost: 2500, effect: 'rp', value: 0.15, year: 2006 },
  { id: 'reseaux', label: 'Réseaux sociaux', blurb: 'Chaque sortie partagée des milliers de fois : fans +10 %.', cost: 2600, effect: 'fans', value: 0.1, year: 2007 },
  { id: 'ota', label: 'Mises à jour à distance', blurb: 'Les défauts se corrigent après la vente : notes +0,15.', cost: 2900, effect: 'review', value: 0.15, year: 2010 },
  { id: 'profond', label: 'Apprentissage profond', blurb: 'Des réseaux de neurones optimisent tes circuits : développement +10 %.', cost: 3200, effect: 'dev', value: 0.1, year: 2012 },
  { id: 'impression3d', label: 'Impression 3D des prototypes', blurb: 'Un boîtier d’essai en une nuit : développement +10 %.', cost: 3400, effect: 'dev', value: 0.1, year: 2014 },
  { id: 'ia', label: 'Conception assistée par IA', blurb: 'Une IA propose les meilleurs schémas : développement +15 %.', cost: 3800, effect: 'dev', value: 0.15, year: 2017 },
  { id: 'autonome', label: 'Usine autonome', blurb: 'Des lignes qui tournent jour et nuit sans arrêt : fabrication −5 %.', cost: 4200, effect: 'fab', value: -0.05, year: 2019 },
  { id: 'reparabilite', label: 'Indice de réparabilité', blurb: 'Une note affichée en rayon, et des produits qui se réparent : fans +10 % à chaque sortie.', cost: 4500, effect: 'fans', value: 0.1, year: 2021 },
  { id: 'ia-generative', label: 'IA générative', blurb: 'Un assistant écrit le code et les plans avec tes équipes : développement +10 %.', cost: 5200, effect: 'dev', value: 0.1, year: 2023 },
  // Lot 23 : logistique et export.
  { id: 'entrepots', label: 'Entrepôts régionaux', blurb: 'Des stocks près des clients : entretien des routes d’export −25 %.', cost: 900, effect: 'routeCost', value: -0.25, year: 1978 },
  { id: 'conteneurs', label: 'Conteneurs optimisés', blurb: 'Des bateaux remplis plus vite : l’export par bateau agit 3 semaines plus tôt.', cost: 1200, effect: 'shipDelay', value: -3, year: 1985 },
  { id: 'suivi', label: 'Suivi des colis', blurb: 'Des livraisons fiables : chaque route d’export ouverte vend 3 points de plus.', cost: 1500, effect: 'export', value: 0.03, year: 1995 },
  // Lot 23 : études de marché (révèlent les affinités du public et le servent mieux).
  { id: 'etude-bureau', label: 'Étude de marché : Bureau', blurb: 'Révèle les affinités du public Bureau ; ventes pour ce public +5 %.', cost: 500, effect: 'audience', value: 0.05, year: 1975, target: 'bureau' },
  { id: 'etude-joueurs', label: 'Étude de marché : Joueurs', blurb: 'Révèle les affinités du public Joueurs ; ventes pour ce public +5 %.', cost: 500, effect: 'audience', value: 0.05, year: 1975, target: 'joueurs' },
  { id: 'etude-createurs', label: 'Étude de marché : Créateurs', blurb: 'Révèle les affinités du public Créateurs ; ventes pour ce public +5 %.', cost: 500, effect: 'audience', value: 0.05, year: 1975, target: 'createurs' },
  { id: 'etude-entreprises', label: 'Étude de marché : Entreprises', blurb: 'Révèle les affinités du public Entreprises ; ventes pour ce public +5 %.', cost: 500, effect: 'audience', value: 0.05, year: 1975, target: 'entreprises' },
  // Lot 23 : technologies par catégorie.
  { id: 'ergonomie', label: 'Ergonomie', blurb: 'Des ordinateurs plus agréables à utiliser : notes des Ordinateurs +0,3.', cost: 1000, effect: 'catReview', value: 0.3, year: 1984, target: 'ordinateurs' },
  { id: 'moteur3d', label: 'Moteur 3D', blurb: 'Des mondes en trois dimensions : notes des produits Jeu +0,3.', cost: 1600, effect: 'catReview', value: 0.3, year: 1995, target: 'jeu' },
  { id: 'optique', label: 'Optique numérique', blurb: 'Des capteurs et des sons plus fidèles : notes Image et son +0,3.', cost: 1400, effect: 'catReview', value: 0.3, year: 1998, target: 'image' },
  { id: 'virtualisation', label: 'Virtualisation', blurb: 'Plusieurs systèmes sur une seule machine : ventes Calcul et pro +10 %.', cost: 1500, effect: 'catSales', value: 0.1, year: 1999, target: 'calcul' },
  { id: 'miniaturisation', label: 'Miniaturisation', blurb: 'Des circuits plus petits et moins chers : fabrication Mobile −10 %.', cost: 1800, effect: 'catFab', value: -0.1, year: 2005, target: 'mobile' },
  { id: 'maj-longues', label: 'Sept ans de mises à jour', blurb: 'Des téléphones suivis bien plus longtemps : notes des produits Mobile +0,3.', cost: 5000, effect: 'catReview', value: 0.3, year: 2023, target: 'mobile' },
  // Lot 23 : brevets (redevance par unité vendue par les concurrents de la catégorie, en centimes).
  // Lot 30 : technologies matériel, bonus de Technique (slotTech) ou baisse du coût par unité (slotCost) d'un type de composant.
  { id: 'raid', label: 'Disques en RAID', blurb: 'Plusieurs disques bon marché travaillent ensemble : stockage, Technique +10 %.', cost: 1450, effect: 'slotTech', value: 0.1, year: 1988, target: 'storage' },
  { id: 'cache-integre', label: 'Mémoire cache intégrée', blurb: 'Une mémoire rapide gravée sur la puce : processeur, Technique +10 %.', cost: 1550, effect: 'slotTech', value: 0.1, year: 1989, target: 'cpu' },
  { id: 'mp3', label: 'Compression audio MP3', blurb: 'Le son tient dix fois moins de place : son, Technique +10 %.', cost: 1900, effect: 'slotTech', value: 0.1, year: 1993, target: 'sound' },
  { id: 'acpi', label: 'Gestion d’énergie ACPI', blurb: 'La machine se met en veille d’elle-même : batterie, Technique +15 %.', cost: 2150, effect: 'slotTech', value: 0.15, year: 1996, target: 'battery' },
  { id: 'ddr', label: 'Mémoire DDR', blurb: 'Deux transferts par cycle d’horloge : mémoire, Technique +10 %.', cost: 2500, effect: 'slotTech', value: 0.1, year: 2000, target: 'ram' },
  { id: '80plus', label: 'Alimentations 80 PLUS', blurb: 'Des alimentations au rendement certifié : alimentation, coût par unité −15 %.', cost: 2850, effect: 'slotCost', value: -0.15, year: 2004, target: 'psu' },
  { id: 'multicoeur', label: 'Processeur multicœur', blurb: 'Deux cœurs, puis davantage, sur une même puce : processeur, Technique +15 %.', cost: 2950, effect: 'slotTech', value: 0.15, year: 2005, target: 'cpu' },
  { id: 'calcul-gpu', label: 'Calcul sur GPU', blurb: 'La carte graphique calcule aussi pour le reste : graphique, Technique +15 %.', cost: 3100, effect: 'slotTech', value: 0.15, year: 2007, target: 'gpu' },
  { id: 'verre-renforce', label: 'Verre renforcé', blurb: 'Un verre fin qui résiste aux rayures : écran, Technique +10 %.', cost: 3100, effect: 'slotTech', value: 0.1, year: 2007, target: 'screen' },
  { id: 'transistors-3d', label: 'Transistors 3D', blurb: 'Des transistors en relief, plus denses : processeur, coût par unité −10 %.', cost: 3550, effect: 'slotCost', value: -0.1, year: 2012, target: 'cpu' },
  { id: 'chiplets', label: 'Puces en chiplets', blurb: 'Plusieurs petites puces assemblées au lieu d’une grande : processeur, coût par unité −10 %.', cost: 4000, effect: 'slotCost', value: -0.1, year: 2019, target: 'cpu' },
  { id: 'euv', label: 'Gravure EUV', blurb: 'Une lumière extrême dessine des circuits plus fins : processeur, Technique +10 %.', cost: 4300, effect: 'slotTech', value: 0.1, year: 2019, target: 'cpu' },
  { id: 'brevet-ordinateurs', label: 'Brevets : ordinateurs', blurb: 'Tes inventions sous licence : les concurrents te versent 1 500 € par ordinateur vendu.', cost: 2000, effect: 'patent', value: 150_000, year: 1985, target: 'ordinateurs' },
  { id: 'brevet-jeu', label: 'Brevets : jeu', blurb: 'Tes inventions sous licence : les concurrents te versent 1 500 € par produit Jeu vendu.', cost: 2200, effect: 'patent', value: 150_000, year: 1990, target: 'jeu' },
  { id: 'brevet-mobile', label: 'Brevets : mobile', blurb: 'Tes inventions sous licence : les concurrents te versent 1 500 € par produit Mobile vendu.', cost: 2600, effect: 'patent', value: 150_000, year: 2010, target: 'mobile' },
];

/** Recherche fondamentale (lot 14) : rachetable sans fin, chaque niveau donne développement +1 %. */
export const FUNDAMENTAL = { year: 1980, base: 600, growth: 1.15, step: 0.01 };

/** Une année de jeu : 12 mois de 4 semaines. */
export const WEEKS_PER_MONTH = 4;
export const MONTHS_PER_YEAR = 12;
/** Saison des fêtes (lot 37) : multiplicateur de ventes par mois (1 à 12), ramené à une moyenne de 1 sur l'année. */
export const SEASON: { months: Record<number, number> } = { months: { 1: 0.8, 11: 1.3, 12: 1.6 } };
/** Garantie choisie à la sortie (lot 37) : surcoût par unité, bonus de ventes, part des fans perdus en cas de scandale. */
export type WarrantyYears = 1 | 2 | 3;
export const WARRANTIES: { years: WarrantyYears; cost: number; sales: number; scandal: number }[] = [
  { years: 1, cost: 0, sales: 0, scandal: 1 },
  { years: 2, cost: 0.02, sales: 0.03, scandal: 1 },
  { years: 3, cost: 0.04, sales: 0.06, scandal: 0.5 },
];
/** Garantie légale européenne de 2 ans (directive 1999/44/CE, transposition avant 2002) : plus de garantie d'un an ensuite. */
export const LEGAL_WARRANTY_YEAR = 2002;
export const WEEKS_PER_YEAR = WEEKS_PER_MONTH * MONTHS_PER_YEAR;
/** Grand livre (lot 34) : semaines gardées en détail ; au-delà, les écritures hebdomadaires sont regroupées. */
export const LEDGER = { keep: 2 * WEEKS_PER_YEAR };
/** Durée réelle d'une semaine à la vitesse ×1. */
export const WEEK_MS = 4000;

export type ArchId = 'calc' | 'pc' | 'server' | 'os' | 'console' | 'supercalc' | 'portable' | 'mobile' | 'handheld' | 'camera' | 'player' | 'tablet' | 'watch' | 'vr' | 'earbuds' | 'printer';
export type AudienceId = 'bureau' | 'joueurs' | 'createurs' | 'entreprises';
export type Affinity = 3 | 2 | 1 | 0;

/** Catégories de produits (lot 21). */
export type CategoryId = 'calcul' | 'ordinateurs' | 'jeu' | 'mobile' | 'image';
export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'calcul', label: 'Calcul et pro' },
  { id: 'ordinateurs', label: 'Ordinateurs' },
  { id: 'jeu', label: 'Jeu' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'image', label: 'Image et son' },
];

/** Réglages du marché vivant (lot 21) : départ de la courbe d'un marché neuf, facteur global des ventes. */
export const MARKET = { start: 0.85, boost: 1.2 };

/** Courbe de vie d'un marché (lot 21) : montée sur `rise` ans, plein jusqu'au `peak`, puis baisse de `fall` par an jusqu'au `floor`. */
export interface MarketLife {
  rise: number;
  peak?: number;
  fall: number;
  floor: number;
}

export interface ArchDef {
  id: ArchId;
  category: CategoryId;
  life: MarketLife;
  label: string;
  icon: string;
  blurb: string;
  /** Coût de développement de base, avant l'effet de l'époque (`devCostAt`). */
  devCost: number;
  /** Part du marché total que représente cette famille de produits (affichage et ventes). */
  marketShare: number;
  /** Ventes par semaine au pic, pour une note de 6 et aucun fan. */
  market: number;
  /** Ventes hebdomadaires des concurrents (pour la part de marché). */
  rivals: number;
  /** Affinité avec chaque clientèle : 3 = +++, 0 = à éviter. */
  affinity: Record<AudienceId, Affinity>;
  /** Année (calendrier) où l'architecture apparaît. */
  year: number;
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

/** Le coût de développement monte avec l'époque (lot 47) : inchangé jusqu'en `from`, ×`max` à partir de `to`. */
export const DEV_COST = { from: 1985, to: 2015, max: 25 };

export const ARCHS: ArchDef[] = [
  {
    id: 'calc',
    category: 'calcul',
    life: { rise: 5, peak: 1985, fall: 0.04, floor: 0.3 },
    label: 'Calculatrice',
    icon: 'calc',
    blurb: 'Une calculatrice électronique : le premier marché de masse des puces (vers 1970).',
    devCost: 150_000 * SCALE,
    marketShare: 0.15,
    market: 6 * SCALE,
    rivals: 25 * SCALE,
    affinity: { bureau: 3, joueurs: 0, createurs: 2, entreprises: 2 },
    year: 1970,
    fans: 0,
    research: 0,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'server',
    category: 'calcul',
    life: { rise: 10, fall: 0, floor: 1 },
    label: 'Serveur',
    icon: 'server',
    blurb: 'Un mini-ordinateur puis un serveur : robuste, vendu cher à peu de clients.',
    devCost: 600_000 * SCALE,
    marketShare: 0.2,
    market: 1.6 * SCALE,
    rivals: 10 * SCALE,
    affinity: { bureau: 1, joueurs: 0, createurs: 2, entreprises: 3 },
    year: 1970,
    fans: 400 * SCALE,
    research: 25,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'console',
    category: 'jeu',
    life: { rise: 10, fall: 0, floor: 1 },
    label: 'Console',
    icon: 'console',
    blurb: 'Grand projet : une console de jeu de salon (la première sort en 1972), vendue en masse aux joueurs.',
    devCost: 2_000_000 * SCALE,
    marketShare: 0.25,
    market: 12 * SCALE,
    rivals: 40 * SCALE,
    affinity: { bureau: 1, joueurs: 3, createurs: 1, entreprises: 0 },
    year: 1972,
    fans: 10_000 * SCALE,
    research: 150,
    software: false,
    location: 'usine',
    weeksMult: 1.5,
    unitMult: 1,
  },
  {
    id: 'os',
    category: 'ordinateurs',
    life: { rise: 8, peak: 2011, fall: 0.03, floor: 0.6 },
    label: 'OS',
    icon: 'os',
    blurb: 'Un système d’exploitation (les premiers pour micro-ordinateurs datent de 1974) : peu coûteux à produire, vendu en masse.',
    devCost: 400_000 * SCALE,
    marketShare: 0.2,
    market: 14 * SCALE,
    rivals: 90 * SCALE,
    affinity: { bureau: 3, joueurs: 2, createurs: 2, entreprises: 2 },
    year: 1974,
    fans: 1500 * SCALE,
    research: 50,
    software: true,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'pc',
    category: 'ordinateurs',
    life: { rise: 8, peak: 2011, fall: 0.05, floor: 0.5 },
    label: 'Micro-ordinateur',
    icon: 'desktop',
    blurb: 'Un ordinateur personnel : en kit en 1975, puis le cœur du marché.',
    devCost: 300_000 * SCALE,
    marketShare: 0.45,
    market: 4 * SCALE,
    rivals: 30 * SCALE,
    affinity: { bureau: 3, joueurs: 3, createurs: 2, entreprises: 1 },
    year: 1975,
    fans: 0,
    research: 0,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'supercalc',
    category: 'calcul',
    life: { rise: 10, fall: 0, floor: 1 },
    label: 'Supercalculateur',
    icon: 'rack',
    blurb: 'Grand projet (le premier grand succès date de 1976) : des centaines de processeurs, quelques clients très riches.',
    devCost: 3_000_000 * SCALE,
    marketShare: 0.05,
    market: 0.6 * SCALE,
    rivals: 3 * SCALE,
    affinity: { bureau: 0, joueurs: 0, createurs: 2, entreprises: 3 },
    year: 1976,
    fans: 10_000 * SCALE,
    research: 200,
    software: false,
    location: 'usine',
    weeksMult: 1.5,
    unitMult: 8,
  },
  {
    id: 'portable',
    category: 'ordinateurs',
    life: { rise: 10, peak: 2015, fall: 0.03, floor: 0.6 },
    label: 'Portable',
    icon: 'laptop',
    blurb: 'Un ordinateur transportable (le premier sort en 1981) : prisé des créateurs et des entreprises.',
    devCost: 500_000 * SCALE,
    marketShare: 0.2,
    market: 3 * SCALE,
    rivals: 20 * SCALE,
    affinity: { bureau: 2, joueurs: 1, createurs: 3, entreprises: 3 },
    year: 1981,
    fans: 3000 * SCALE,
    research: 80,
    software: false,
    location: 'garage',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'mobile',
    category: 'mobile',
    life: { rise: 6, peak: 2016, fall: 0.02, floor: 0.8 },
    label: 'Smartphone',
    icon: 'phone',
    blurb: 'Grand projet : un téléphone intelligent (le grand public l’adopte en 2007), vendu en masse à tout le monde.',
    devCost: 2_500_000 * SCALE,
    marketShare: 0.35,
    market: 25 * SCALE,
    rivals: 60 * SCALE,
    affinity: { bureau: 3, joueurs: 3, createurs: 2, entreprises: 1 },
    year: 2007,
    fans: 20_000 * SCALE,
    research: 250,
    software: false,
    location: 'usine',
    weeksMult: 1.2,
    unitMult: 1,
  },
  {
    id: 'handheld',
    category: 'jeu',
    life: { rise: 6, peak: 2005, fall: 0.04, floor: 0.5 },
    label: 'Console portable',
    icon: 'handheld',
    blurb: 'Grand projet : une console de jeu qui tient dans la poche (la première à succès sort en 1989).',
    devCost: 1_200_000 * SCALE,
    marketShare: 0.2,
    market: 10 * SCALE,
    rivals: 30 * SCALE,
    affinity: { bureau: 1, joueurs: 3, createurs: 0, entreprises: 0 },
    year: 1989,
    fans: 8_000 * SCALE,
    research: 120,
    software: false,
    location: 'usine',
    weeksMult: 1.2,
    unitMult: 1,
  },
  {
    id: 'camera',
    category: 'image',
    life: { rise: 8, peak: 2010, fall: 0.15, floor: 0.15 },
    label: 'Appareil photo numérique',
    icon: 'camera',
    blurb: 'Un appareil photo sans pellicule, avec un écran pour voir ses clichés (le grand public l’adopte en 1995).',
    devCost: 400_000 * SCALE,
    marketShare: 0.15,
    market: 6 * SCALE,
    rivals: 15 * SCALE,
    affinity: { bureau: 2, joueurs: 1, createurs: 3, entreprises: 1 },
    year: 1995,
    fans: 5_000 * SCALE,
    research: 90,
    software: false,
    location: 'atelier',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'player',
    category: 'image',
    life: { rise: 5, peak: 2008, fall: 0.15, floor: 0.1 },
    label: 'Baladeur numérique',
    icon: 'player',
    blurb: 'Mille chansons dans la poche (le baladeur numérique décolle en 2001).',
    devCost: 350_000 * SCALE,
    marketShare: 0.2,
    market: 12 * SCALE,
    rivals: 25 * SCALE,
    affinity: { bureau: 3, joueurs: 2, createurs: 2, entreprises: 0 },
    year: 2001,
    fans: 10_000 * SCALE,
    research: 100,
    software: false,
    location: 'atelier',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'tablet',
    category: 'mobile',
    life: { rise: 3, peak: 2014, fall: 0.06, floor: 0.5 },
    label: 'Tablette',
    icon: 'tablet',
    blurb: 'Grand projet : un grand écran tactile, entre le smartphone et le portable (la tablette décolle en 2010).',
    devCost: 1_800_000 * SCALE,
    marketShare: 0.25,
    market: 15 * SCALE,
    rivals: 40 * SCALE,
    affinity: { bureau: 3, joueurs: 2, createurs: 3, entreprises: 2 },
    year: 2010,
    fans: 25_000 * SCALE,
    research: 200,
    software: false,
    location: 'usine',
    weeksMult: 1.2,
    unitMult: 1,
  },
  {
    id: 'watch',
    category: 'mobile',
    life: { rise: 8, fall: 0, floor: 1 },
    label: 'Montre connectée',
    icon: 'watch',
    blurb: 'Une montre qui affiche les messages et compte les pas (les premières à succès sortent en 2013).',
    devCost: 500_000 * SCALE,
    marketShare: 0.15,
    market: 8 * SCALE,
    rivals: 20 * SCALE,
    affinity: { bureau: 2, joueurs: 1, createurs: 1, entreprises: 1 },
    year: 2013,
    fans: 30_000 * SCALE,
    research: 150,
    software: false,
    location: 'atelier',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'vr',
    category: 'jeu',
    life: { rise: 10, fall: 0, floor: 1 },
    label: 'Casque de réalité virtuelle',
    icon: 'vr',
    blurb: 'Très grand projet du campus : un casque qui plonge le joueur dans un monde virtuel (grand public en 2016).',
    devCost: 3_000_000 * SCALE,
    marketShare: 0.1,
    market: 5 * SCALE,
    rivals: 10 * SCALE,
    affinity: { bureau: 0, joueurs: 3, createurs: 2, entreprises: 1 },
    year: 2016,
    fans: 60_000 * SCALE,
    research: 300,
    software: false,
    location: 'campus',
    weeksMult: 1.5,
    unitMult: 1,
  },
  {
    id: 'earbuds',
    category: 'image',
    life: { rise: 5, fall: 0, floor: 1 },
    label: 'Écouteurs sans fil',
    icon: 'earbuds',
    blurb: 'Deux écouteurs sans aucun câble et leur boîtier de charge (le succès arrive fin 2016). Ils se vendent mieux si tu vends aussi des smartphones.',
    devCost: 400_000 * SCALE,
    marketShare: 0.2,
    market: 6 * SCALE,
    rivals: 25 * SCALE,
    affinity: { bureau: 3, joueurs: 2, createurs: 2, entreprises: 1 },
    year: 2016,
    fans: 30_000 * SCALE,
    research: 150,
    software: false,
    location: 'atelier',
    weeksMult: 1,
    unitMult: 1,
  },
  {
    id: 'printer',
    category: 'ordinateurs',
    life: { rise: 8, peak: 2007, fall: 0.025, floor: 0.3 },
    label: 'Imprimante',
    icon: 'printer',
    blurb: 'Une imprimante de bureau. Ses clients rachètent ensuite de l’encre, au prix que tu fixes à la sortie. Elle se vend mieux si tu vends aussi des ordinateurs.',
    devCost: 350_000 * SCALE,
    marketShare: 0.2,
    market: 1.8 * SCALE,
    rivals: 20 * SCALE,
    affinity: { bureau: 3, joueurs: 0, createurs: 2, entreprises: 3 },
    year: 1984,
    fans: 2_000 * SCALE,
    research: 90,
    software: false,
    location: 'atelier',
    weeksMult: 1,
    unitMult: 1,
  },
];

export interface AudienceDef {
  id: AudienceId;
  label: string;
  icon: string;
  /** Part de Technique attendue dans le total Technique + Design (0 à 1). */
  tech: number;
  /** Goûts : forme, finition, couleurs et détail préférés. */
  shape: string;
  finish: string;
  colors: string[];
  detail: string;
}

export const AUDIENCES: AudienceDef[] = [
  { id: 'bureau', label: 'Bureau', icon: 'briefcase', tech: 0.45, shape: 'compact', finish: 'plastique', colors: ['blanc', 'gris'], detail: 'aucun' },
  { id: 'joueurs', label: 'Joueurs', icon: 'bolt', tech: 0.65, shape: 'tour', finish: 'metal', colors: ['noir', 'rouge'], detail: 'bandes' },
  { id: 'createurs', label: 'Créateurs', icon: 'sliders', tech: 0.4, shape: 'compact', finish: 'alu', colors: ['blanc', 'bleu'], detail: 'logo' },
  { id: 'entreprises', label: 'Entreprises', icon: 'building', tech: 0.7, shape: 'rack', finish: 'metal', colors: ['noir', 'gris'], detail: 'aucun' },
];

export interface ComponentDef {
  id: string;
  label: string;
  /** Points de Technique à effort normal. */
  tech: number;
  /** Coût par unité vendue (matériel) ou coût de développement (module logiciel). */
  cost: number;
  /** Année (calendrier) où le composant sort ; ceux de l'année de départ sont offerts. */
  year: number;
}

export interface SlotDef {
  id: string;
  label: string;
  icon: string;
  /** Composants écrits d'avance ; les générations suivantes viennent de `partsOf`. */
  parts: ComponentDef[];
  /** Fabrique de la famille : même formule de coût pour les générations à venir. */
  make(id: string, label: string, year: number, tech: number): ComponentDef;
}

/** Fabrique d'un composant matériel : le coût unitaire monte moins vite que la Technique. */
function hw(base: number, t0: number) {
  return (id: string, label: string, year: number, tech: number): ComponentDef => ({ id, label, tech, year, cost: Math.round((base * (tech / t0) ** 0.55) / 100) * 100 });
}
/** Fabrique d'un module logiciel : payé une fois au développement (le premier est gratuit). */
function sw(base: number, t0: number) {
  return (id: string, label: string, year: number, tech: number, free = false): ComponentDef => ({ id, label, tech, year, cost: free ? 0 : Math.round((base * tech) / t0 / 1000) * 1000 * SCALE });
}
const cpu = hw(11_000, 35);
const ram = hw(5_500, 28);
const mb = hw(7_000, 22);
const ker = sw(50_000, 35);
const drv = sw(40_000, 28);
const gui = sw(30_000, 22);

/**
 * Composants datés selon l'histoire de l'informatique (noms parodiques).
 * Processeurs : 4004 (1971), 8080 (1974), Z80 (1976), 68000 (1979), 386 (1985), Pentium (1993), Athlon (1999),
 * Core 2 (2006), Core i7 (2008), Ryzen (2017), M1 (2020). Mémoire et cartes : capacités et bus typiques de l'époque.
 * Lot 30 : 80286 (1982), 486 à cache intégré (1989), Athlon 64 (2003), Sandy Bridge (2011), Skylake (2015).
 * Lot 62 : composants de 2020 à 2025, dates sourcées dans docs/superpowers/specs/2026-12-27-lot62-apres-2020-design.md.
 */
const CORE_SLOTS: SlotDef[] = [
  {
    id: 'cpu',
    label: 'Processeur',
    icon: 'cpu',
    make: cpu,
    parts: [
      cpu('cpu1', 'Logique TTL câblée', 1970, 20),
      cpu('cpu2', 'Carte logique MSI', 1970, 35),
      cpu('cpu3', 'Intol 4004 (4 bits)', 1971, 45),
      cpu('cpu4', 'Intol 8080 (8 bits)', 1974, 60),
      cpu('cpu5', 'Zylog Z80', 1976, 78),
      cpu('cpu6', 'Motorala 68000 (16 bits)', 1979, 100),
      cpu('cpu6b', 'Intol 80286', 1982, 118),
      cpu('cpu7', 'Intol 80386 (32 bits)', 1985, 135),
      cpu('cpu7b', 'Intol 80486 (cache intégré)', 1989, 158),
      cpu('cpu8', 'Intol Pentiom', 1993, 180),
      cpu('cpu9', 'AMB Athlan', 1999, 235),
      cpu('cpu9b', 'AMB Athlan 64', 2003, 270),
      cpu('cpu10', 'Intol Core 2 Duon', 2006, 300),
      cpu('cpu11', 'Intol Core i7 (Nehalom)', 2008, 360),
      cpu('cpu11b', 'Intol Core (Sandy Bridje)', 2011, 400),
      cpu('cpu11c', 'Intol Core (Skylac)', 2015, 430),
      cpu('cpu12', 'AMB Ryzan', 2017, 450),
      cpu('cpu13', 'Pomme M1', 2020, 540),
      cpu('cpu13b', 'Intol Core hybride', 2021, 575),
      cpu('cpu13c', 'Intol Core Ultro (puce IA)', 2023, 620),
      cpu('cpu13d', 'Pomme M5', 2025, 670),
    ],
  },
  {
    id: 'ram',
    label: 'Mémoire',
    icon: 'ram',
    make: ram,
    parts: [
      ram('ram1', 'Tores magnétiques 4 Ko', 1970, 15),
      ram('ram2', 'Tores magnétiques 16 Ko', 1970, 28),
      ram('ram3', 'Puce Intol 1103 (DRAM)', 1971, 36),
      ram('ram4', '32 Ko', 1977, 48),
      ram('ram5', '64 Ko', 1981, 62),
      ram('ram6', '1 Mo', 1985, 85),
      ram('ram7', '4 Mo', 1990, 110),
      ram('ram7b', '16 Mo', 1993, 128),
      ram('ram8', '32 Mo', 1996, 145),
      ram('ram9', '256 Mo', 2001, 190),
      ram('ram9b', '1 Go', 2004, 218),
      ram('ram10', '2 Go', 2007, 245),
      ram('ram11', '8 Go', 2013, 300),
      ram('ram11b', '16 Go', 2016, 340),
      ram('ram12', '32 Go', 2020, 380),
      ram('ram12b', '32 Go DDR5', 2021, 410),
      ram('ram12c', '64 Go LPCAMM2', 2024, 440),
    ],
  },
  {
    id: 'board',
    label: 'Carte mère',
    icon: 'board',
    make: mb,
    parts: [
      mb('mb1', 'Câblage wrapping', 1970, 12),
      mb('mb2', 'Fond de panier', 1970, 22),
      mb('mb3', 'Bus S-100', 1975, 32),
      mb('mb4', 'Carte 16 bits', 1979, 42),
      mb('mb5', 'Bus ISA', 1984, 55),
      mb('mb6', 'Bus PCI', 1992, 80),
      mb('mb7', 'Chipset intégré', 1999, 105),
      mb('mb8', 'Bus série rapide', 2004, 140),
      mb('mb9', 'Contrôleur mémoire intégré', 2008, 175),
      mb('mb10', 'Carte multi-cœurs', 2017, 230),
      mb('mb11', 'Puce système unifiée', 2020, 280),
      mb('mb11b', 'Bus PCI Express 5', 2021, 310),
      mb('mb11c', 'Chipset à USB4', 2024, 340),
    ],
  },
];

const sto = hw(700, 22);
const gfx = hw(800, 22);
const snd = hw(500, 22);
const pwr = hw(600, 22);
const bat = hw(700, 22);
const scr = hw(800, 22);
const port = hw(500, 22);

/**
 * Familles du lot 8 (noms parodiques). Dates sourcées dans docs/superpowers/specs/2026-12-06-lot8-atelier-design.md :
 * disquette 8" (1971), 5¼ (1976), disque dur 5 Mo (1980), CD-ROM (1985), SSD dans les portables (2007) ;
 * accélérateur 3D (1996), puce T&L (1999) ; synthé 3 voix (1982), carte FM (1987), carte son numérique (1989) ;
 * NiMH (1989), lithium-ion (1991) ; LCD couleur passif (1989), TFT couleur (1991) ; port série (années 1960), USB (1996) ;
 * EGA (1984), VGA (1987), ATX (1995), Ethernet gigabit (1999), USB 3.0 (2008), USB-C (2014). Les autres années sont des repères d'époque.
 */
const EXTRA_SLOTS: SlotDef[] = [
  {
    id: 'storage',
    label: 'Stockage',
    icon: 'storage',
    make: sto,
    parts: [
      sto('st1', 'Bande magnétique', 1970, 26),
      sto('st2', 'Disquette 8 pouces', 1971, 34),
      sto('st3', 'Disquette 5¼', 1976, 48),
      sto('st4', 'Disque dur 5 Mo', 1980, 65),
      sto('st5', 'Lecteur CD-ROM', 1985, 90),
      sto('st6', 'Disque dur 1 Go', 1995, 130),
      sto('st6b', 'Lecteur DVD', 1996, 140),
      sto('st7', 'Disque dur 80 Go', 2002, 180),
      sto('st8', 'SSD 32 Go', 2007, 230),
      sto('st9', 'SSD rapide', 2013, 280),
      sto('st10', 'SSD 1 To', 2020, 400),
      sto('st10b', 'SSD PCI Express 5', 2023, 460),
    ],
  },
  {
    id: 'gpu',
    label: 'Graphique',
    icon: 'gpu',
    make: gfx,
    parts: [
      gfx('g1', 'Sortie texte', 1970, 26),
      gfx('g2', 'Graphismes couleur', 1977, 52),
      gfx('g3', 'Carte EGO', 1984, 72),
      gfx('g3b', 'Carte VGO', 1987, 95),
      gfx('g4', 'Accélérateur 3D Vaudou', 1996, 135),
      gfx('g5', 'Puce GeForge (T&L)', 1999, 165),
      gfx('g6', 'Shaders programmables', 2001, 180),
      gfx('g7', 'GPU de calcul', 2006, 215),
      gfx('g8', 'Tracé de rayons', 2018, 360),
      gfx('g8b', 'Images créées par IA', 2022, 420),
      gfx('g8c', 'Multi-images par IA', 2025, 480),
    ],
  },
  {
    id: 'sound',
    label: 'Son',
    icon: 'speaker',
    make: snd,
    parts: [
      snd('so1', 'Bip haut-parleur', 1970, 26),
      snd('so2', 'Puce SOD 3 voix', 1982, 68),
      snd('so3', 'Carte FM AdLube', 1987, 95),
      snd('so4', 'Sound Blastor', 1989, 100),
      snd('so5', 'Son 16 bits', 1992, 110),
      snd('so6', 'Son 3D', 1998, 150),
      snd('so7', 'Audio HD', 2004, 190),
      snd('so8', 'Audio spatial', 2016, 320),
      snd('so8b', 'Bluetooth LE Audio', 2022, 390),
    ],
  },
  {
    id: 'psu',
    label: 'Alimentation',
    icon: 'power',
    make: pwr,
    parts: [
      pwr('ps1', 'Alimentation linéaire', 1970, 26),
      pwr('ps2', 'Alimentation à découpage', 1977, 52),
      pwr('ps2b', 'Format AT', 1984, 72),
      pwr('ps3', 'Format ATX', 1995, 130),
      pwr('ps4', 'Haut rendement', 2004, 190),
      pwr('ps5', 'Titane', 2012, 270),
      pwr('ps5b', 'Format ATX 3.0', 2022, 400),
    ],
  },
  {
    id: 'battery',
    label: 'Batterie',
    icon: 'battery',
    make: bat,
    parts: [
      bat('b1', 'Piles', 1970, 18),
      bat('b2', 'Accus NiCd', 1970, 28),
      bat('b3', 'Accus NiMH', 1989, 100),
      bat('b4', 'Lithium-ion', 1991, 108),
      bat('b5', 'Lithium-polymère', 1997, 150),
      bat('b6', 'Charge rapide', 2013, 280),
      bat('b6b', 'Charge 120 W', 2020, 370),
      bat('b6c', 'Silicium-carbone', 2023, 430),
    ],
  },
  {
    id: 'screen',
    label: 'Écran',
    icon: 'screen',
    make: scr,
    parts: [
      scr('sc1', 'Afficheur LED', 1970, 26),
      scr('sc2', 'LCD monochrome', 1973, 38),
      scr('sc3', 'LCD couleur passif', 1989, 100),
      scr('sc4', 'TFT couleur', 1991, 108),
      scr('sc5', 'Tactile multipoint', 2007, 230),
      scr('sc6', 'Rétroéclairage LED', 2008, 260),
      scr('sc6b', 'Écran haute densité', 2010, 265),
      scr('sc7', 'OLED', 2010, 270),
      scr('sc8', 'Haute fréquence', 2019, 360),
      scr('sc8b', 'OLED tandem', 2024, 450),
    ],
  },
  {
    id: 'io',
    label: 'Connectique',
    icon: 'port',
    make: port,
    parts: [
      port('io1', 'Port série', 1970, 26),
      port('io2', 'Port parallèle', 1981, 68),
      port('io3', 'SCSI', 1986, 92),
      port('io4', 'USB', 1996, 135),
      port('io4b', 'Wi-Fi', 1999, 160),
      port('io5', 'Ethernet gigabit', 1999, 165),
      port('io6', 'USB 3', 2008, 260),
      port('io6b', 'Thunderbolt', 2011, 275),
      port('io7', 'USB-C', 2014, 290),
      port('io7b', 'USB4', 2021, 375),
      port('io7c', 'Wi-Fi 7', 2024, 450),
    ],
  },
];

export type SlotId = 'cpu' | 'ram' | 'board' | 'storage' | 'gpu' | 'sound' | 'psu' | 'battery' | 'screen' | 'io';

/** Familles de composants matériels, par identifiant. */
export const SLOT_DEFS = Object.fromEntries([...CORE_SLOTS, ...EXTRA_SLOTS].map((x) => [x.id, x])) as Record<SlotId, SlotDef>;

/** Emplacements de chaque architecture matérielle : processeur, mémoire et carte mère toujours en tête. */
export const ARCH_SLOTS: Record<Exclude<ArchId, 'os'>, SlotId[]> = {
  calc: ['cpu', 'ram', 'board', 'screen', 'battery'],
  server: ['cpu', 'ram', 'board', 'storage', 'psu', 'io'],
  console: ['cpu', 'ram', 'board', 'gpu', 'sound', 'storage'],
  pc: ['cpu', 'ram', 'board', 'storage', 'gpu', 'sound'],
  supercalc: ['cpu', 'ram', 'board', 'storage', 'psu'],
  portable: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'],
  mobile: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'],
  handheld: ['cpu', 'ram', 'board', 'screen', 'sound', 'battery'],
  camera: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'],
  player: ['cpu', 'ram', 'board', 'storage', 'sound', 'battery'],
  tablet: ['cpu', 'ram', 'board', 'storage', 'screen', 'battery'],
  watch: ['cpu', 'ram', 'board', 'screen', 'battery', 'io'],
  vr: ['cpu', 'ram', 'board', 'gpu', 'screen', 'sound'],
  earbuds: ['cpu', 'ram', 'board', 'sound', 'battery', 'io'],
  printer: ['cpu', 'ram', 'board', 'psu', 'io'],
};

/** Modules d'un OS : Onix (1971), CP/N (1974), MS-DOZ (1981), Lunix (1991), fenêtres et souris (1984), écran tactile (2007). */
const OS_SLOTS: SlotDef[] = [
  {
    id: 'kernel',
    label: 'Noyau',
    icon: 'kernel',
    make: ker,
    parts: [
      ker('k1', 'Moniteur résident', 1970, 20, true),
      ker('k2', 'Traitement par lots', 1970, 35),
      ker('k3', 'Onix (temps partagé)', 1971, 45),
      ker('k4', 'CP/N', 1974, 60),
      ker('k5', 'MS-DOZ', 1981, 100),
      ker('k6', 'Lunix', 1991, 160),
      ker('k7', 'Multitâche préemptif', 1995, 190),
      ker('k8', 'Multicœur', 2006, 300),
      ker('k9', 'Virtualisé', 2013, 400),
      ker('k10', 'Micro-noyau sûr', 2020, 540),
      ker('k10b', 'Lunix en Rouille', 2022, 620),
    ],
  },
  {
    id: 'drivers',
    label: 'Pilotes',
    icon: 'plug',
    make: drv,
    parts: [
      drv('d1', 'Pilotes câblés', 1970, 15, true),
      drv('d2', 'Pilotes de terminal', 1970, 28),
      drv('d3', 'Disquette', 1977, 48),
      drv('d4', 'Disque dur', 1984, 85),
      drv('d5', 'Réseau local', 1990, 110),
      drv('d6', 'Prêts à l’emploi', 1996, 145),
      drv('d7', 'Sans fil', 2001, 190),
      drv('d8', 'Écran tactile', 2007, 245),
      drv('d9', 'Mises à jour automatiques', 2013, 300),
      drv('d10', 'Avec IA embarquée', 2020, 380),
      drv('d10b', 'Accélérateur IA', 2023, 460),
    ],
  },
  {
    id: 'ui',
    label: 'Interface',
    icon: 'sliders',
    make: gui,
    parts: [
      gui('u1', 'Télétype', 1970, 12, true),
      gui('u2', 'Terminal texte', 1970, 22),
      gui('u3', 'Écran plein texte', 1979, 42),
      gui('u4', 'Fenêtres et souris', 1984, 55),
      gui('u5', 'Fenêtres 95', 1995, 105),
      gui('u6', 'Bureau 3D', 2004, 140),
      gui('u7', 'Tactile multipoint', 2007, 175),
      gui('u8', 'Vocale', 2013, 230),
      gui('u9', 'Réalité mixte', 2020, 280),
      gui('u9b', 'Assistant conversationnel', 2023, 350),
    ],
  },
];

/** Tous les composants écrits d'avance (matériel et modules logiciels), sans les générations. */
export const ALL_PARTS: ComponentDef[] = [...CORE_SLOTS, ...EXTRA_SLOTS, ...OS_SLOTS].flatMap((x) => x.parts);

/** Les trois emplacements historiques (époque des testeurs, anciennes sauvegardes). */
export const CORE_SLOT_DEFS: SlotDef[] = CORE_SLOTS;

/** Familles affichées dans la recherche : matériel puis modules logiciels. */
export const RESEARCH_FAMILIES: SlotDef[] = [...CORE_SLOTS, ...EXTRA_SLOTS, ...OS_SLOTS];

/**
 * Générations sans fin (lot 62) : dès 2029, puis tous les 3 ans, chaque famille reçoit un composant au nom neutre.
 * `step` : hausse fixe de Technique, en part de celle du dernier composant écrit d'avance.
 */
export const GENERATION = { from: 2029, every: 3, step: 0.2 };

const generationYear = (n: number): number => GENERATION.from + (n - 1) * GENERATION.every;

/** Année de la prochaine génération, strictement après `year`. */
export function nextGenerationYear(year: number): number {
  return generationYear(Math.max(1, Math.floor((year - GENERATION.from) / GENERATION.every) + 2));
}

function generation(sl: SlotDef, n: number): ComponentDef {
  const last = sl.parts[sl.parts.length - 1];
  const year = generationYear(n);
  return sl.make(`${sl.id}-g${n}`, `${sl.label} ${year}`, year, last.tech + Math.round(last.tech * GENERATION.step) * n);
}

/** Listes déjà construites : le moteur les relit plusieurs fois par semaine de jeu. */
const built = new Map<SlotDef, ComponentDef[]>();

/** Composants d'une famille : ceux écrits d'avance, puis les générations sorties jusqu'à `year` compris. */
export function partsOf(sl: SlotDef, year: number): ComponentDef[] {
  const count = Math.max(0, Math.floor((year - GENERATION.from) / GENERATION.every) + 1);
  const all = built.get(sl) ?? [...sl.parts];
  built.set(sl, all);
  while (all.length < sl.parts.length + count) all.push(generation(sl, all.length - sl.parts.length + 1));
  return all.slice(0, sl.parts.length + count);
}

/** Composant d'une famille par son identifiant. Une génération (`cpu-g1` : Processeur 2029) doit être sortie à `year`. */
export function partFor(sl: SlotDef, id: string, year = Infinity): ComponentDef | undefined {
  const n = id.startsWith(`${sl.id}-g`) ? id.slice(sl.id.length + 2) : '';
  if (!/^[1-9]\d{0,3}$/.test(n)) return sl.parts.find((c) => c.id === id);
  return generationYear(Number(n)) <= year ? generation(sl, Number(n)) : undefined;
}

export function slotsOf(arch: ArchId): SlotDef[] {
  return arch === 'os' ? OS_SLOTS : ARCH_SLOTS[arch].map((id) => SLOT_DEFS[id]);
}

/** Réglage d'un emplacement (lot 27) : Éco, Normal ou Perf. */
export type Tune = 'eco' | 'normal' | 'perf';
export const TUNES: Tune[] = ['eco', 'normal', 'perf'];

/**
 * Effet d'un réglage : multiplicateurs de Technique et de coût par unité du composant
 * (pour un OS, du coût des modules). `review` : note gagnée (Perf) ou perdue (Éco) par emplacement clé.
 * `maxPerf` : l'équipe ne peut pousser que 2 emplacements par produit.
 */
export const TUNE = { eco: { tech: 0.8, cost: 0.9 }, normal: { tech: 1, cost: 1 }, perf: { tech: 1.15, cost: 1.3 }, review: 0.05, maxPerf: 2 };

/** Emplacements auxquels chaque clientèle tient, par ordre de priorité (lot 27). */
const AUDIENCE_SLOTS: Record<AudienceId, string[]> = {
  bureau: ['board', 'storage', 'ui', 'kernel', 'ram', 'screen', 'battery', 'cpu', 'io'],
  joueurs: ['gpu', 'sound', 'drivers', 'cpu', 'screen', 'ram'],
  createurs: ['screen', 'storage', 'ui', 'gpu', 'cpu', 'ram'],
  entreprises: ['cpu', 'io', 'kernel', 'psu', 'storage', 'ram', 'board'],
};

/** Les 2 emplacements clés d'une architecture pour une clientèle : ses préférences présentes, complétées dans l'ordre de l'architecture. */
export function keySlots(arch: ArchId, audience: AudienceId): string[] {
  const ids = slotsOf(arch).map((x) => x.id);
  const pref = AUDIENCE_SLOTS[audience].filter((id) => ids.includes(id));
  return [...pref, ...ids.filter((id) => !pref.includes(id))].slice(0, 2);
}

export interface StyleOption {
  id: string;
  label: string;
  /** Points de Design. */
  design: number;
  /** Coût ajouté par unité vendue. */
  cost: number;
  /** Année (calendrier) où l'option apparaît ; absente = dès le début. */
  year?: number;
  /** Option d'une ancienne version : reconnue (sauvegardes, calculs) mais plus proposée. */
  hidden?: boolean;
}

export interface StyleDef {
  shapes: StyleOption[];
  finishes: StyleOption[];
  colors: { id: string; label: string; hex: string }[];
  /** Petit détail qui signe le produit (lot 8). */
  details: StyleOption[];
}

const COLORS = [
  { id: 'blanc', label: 'Blanc', hex: '#f4f1ea' },
  { id: 'gris', label: 'Gris', hex: '#9aa1a9' },
  { id: 'noir', label: 'Noir', hex: '#2b2a33' },
  { id: 'rouge', label: 'Rouge', hex: '#c8443a' },
  { id: 'bleu', label: 'Bleu', hex: '#2f6fb3' },
  { id: 'beige', label: 'Beige', hex: '#d9c9a3' },
  { id: 'vert', label: 'Vert', hex: '#3f8a5a' },
  { id: 'orange', label: 'Orange', hex: '#d9822b' },
  { id: 'violet', label: 'Violet', hex: '#6d4bb3' },
  { id: 'jaune', label: 'Jaune', hex: '#e2b93b' },
];

/** Pour un OS : « forme » = thème de l'interface, « finition » = boîte de vente, « détail » = petite touche. */
export function styleOf(arch: ArchId): StyleDef {
  if (arch === 'os')
    return {
      shapes: [
        { id: 'compact', label: 'Épuré', design: 22, cost: 0 },
        { id: 'tour', label: 'Ludique', design: 18, cost: 0 },
        { id: 'rack', label: 'Classique', design: 15, cost: 0 },
        { id: 'verre', label: 'Effets de verre', design: 26, cost: 0, year: 2007 },
        { id: 'plat', label: 'Design plat', design: 30, cost: 0, year: 2012 },
      ],
      finishes: [
        { id: 'plastique', label: 'Boîte carton', design: 10, cost: 300 },
        { id: 'metal', label: 'Coffret', design: 20, cost: 800 },
        { id: 'alu', label: 'Collector', design: 32, cost: 2_000 },
        { id: 'cd', label: 'Boîtier CD', design: 16, cost: 200, year: 1985 },
        { id: 'telechargement', label: 'Téléchargement', design: 24, cost: 0, year: 2005 },
      ],
      colors: COLORS,
      details: [
        { id: 'aucun', label: 'Aucun', design: 0, cost: 0 },
        { id: 'bandes', label: 'Mascotte', design: 6, cost: 100 },
        { id: 'logo', label: 'Son de démarrage', design: 10, cost: 200, year: 1985 },
        { id: 'led', label: 'Animations', design: 16, cost: 300, year: 1995 },
      ],
    };
  const cat = HW_STYLES[arch];
  // Options génériques de la 0.17 absentes du catalogue : gardées cachées pour les produits déjà conçus.
  const keep = (own: StyleOption[], legacy: StyleOption[]) => [...own, ...legacy.filter((o) => !own.some((x) => x.id === o.id)).map((o) => ({ ...o, hidden: true }))];
  return {
    shapes: keep(cat.shapes, LEGACY_HW.shapes),
    finishes: keep(cat.finishes, LEGACY_HW.finishes),
    colors: COLORS,
    details: keep(cat.details, LEGACY_HW.details),
  };
}

const o = (id: string, label: string, design: number, cost: number, year?: number): StyleOption => (year === undefined ? { id, label, design, cost } : { id, label, design, cost, year });

/** Options de base (porteuses des goûts des clientèles) : mêmes valeurs partout, libellé propre à chaque produit. */
const base = {
  tour: (label: string) => o('tour', label, 15, 3_000),
  compact: (label: string) => o('compact', label, 22, 4_500),
  rack: (label: string) => o('rack', label, 18, 6_000),
  plastique: (label = 'Plastique') => o('plastique', label, 10, 0),
  metal: (label = 'Métal') => o('metal', label, 20, 4_000),
  alu: (label = 'Aluminium') => o('alu', label, 32, 11_000),
  aucun: () => o('aucun', 'Aucun', 0, 0),
  bandes: (label = 'Bandes') => o('bandes', label, 6, 500),
  logo: (label = 'Logo gravé') => o('logo', label, 10, 1_500),
};

/** Catalogue générique du matériel en 0.17 (repris pour les anciennes sauvegardes). */
const LEGACY_HW: Pick<StyleDef, 'shapes' | 'finishes' | 'details'> = {
  shapes: [
    base.tour('Tour'),
    base.compact('Compact'),
    base.rack('Rack'),
    o('toutenun', 'Tout-en-un', 20, 5_000, 1977),
    o('mini', 'Mini', 24, 4_000, 1990),
    o('ultrafin', 'Ultra-fin', 30, 9_000, 2008),
  ],
  finishes: [
    base.plastique(),
    base.metal('Métal brossé'),
    base.alu(),
    o('bois', 'Bois', 14, 2_500),
    o('translucide', 'Translucide', 26, 3_000, 1998),
    o('carbone', 'Carbone', 30, 9_000, 2005),
    o('verre', 'Verre', 34, 12_000, 2012),
  ],
  details: [base.aucun(), base.bandes(), base.logo(), o('led', 'Éclairage LED', 16, 3_000, 2010)],
};

/**
 * Esthétique propre à chaque produit matériel (lot 9). Dates d'apparition sourcées dans
 * docs/superpowers/specs/2026-12-06-lot9-vitrine-design.md : HP-35 (1972), Sharp EL-8026 (1976),
 * Casio fx-7000G (1985), IBM PS/2 (1987), Intel NUC (2013), Channel F (1976), Microvision (1979),
 * Atari 2600 (1977), Rumble Pak (1997), Switch (2017), RLX (2001), Cray-1 (1976), Cray-2 (1985),
 * Beowulf (1994), GRiD Compass (1982), Compaq LTE (1989), PowerBook G4 (2003), Eee PC (2007),
 * MacBook Air (2008), Galaxy Note (2011), iPhone 5s (2013), Royole FlexPai (2018).
 */
const HW_STYLES: Record<Exclude<ArchId, 'os'>, Pick<StyleDef, 'shapes' | 'finishes' | 'details'>> = {
  calc: {
    shapes: [base.tour('À imprimante'), base.compact('De poche'), base.rack('De bureau'), o('scientifique', 'Scientifique', 24, 5_000, 1972), o('graphique', 'Graphique', 30, 9_000, 1985)],
    finishes: [base.plastique(), base.metal('Métal brossé'), base.alu(), o('cuir', 'Étui simili-cuir', 14, 2_000), o('translucide', 'Translucide', 26, 3_000, 1998)],
    details: [base.aucun(), base.bandes('Touches colorées'), base.logo(), o('solaire', 'Cellule solaire', 16, 2_500, 1976)],
  },
  pc: {
    shapes: [
      base.tour('Grand boîtier'),
      base.compact('Compact'),
      base.rack('Boîtier horizontal'),
      o('kit', 'En kit', 12, 1_500, 1975),
      o('clavier', 'Clavier intégré', 20, 4_000, 1977),
      o('toutenun', 'Tout-en-un', 20, 5_000, 1977),
      o('tourpc', 'Tour', 24, 5_000, 1987),
      o('mini', 'Mini PC', 24, 4_000, 2013),
    ],
    finishes: LEGACY_HW.finishes,
    details: LEGACY_HW.details,
  },
  console: {
    shapes: [base.tour('Console de salon'), base.compact('Console compacte'), base.rack('Borne d’arcade'), o('cartouche', 'À cartouches', 20, 3_500, 1976), { ...o('poche', 'Portable', 24, 4_000, 1979), hidden: true }, o('hybride', 'Hybride', 32, 8_000, 2017)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('bois', 'Façade bois', 14, 2_500, 1977), o('translucide', 'Translucide', 26, 3_000, 1998)],
    details: [base.aucun(), base.bandes('Bandes colorées'), base.logo(), o('vibrations', 'Vibrations', 16, 2_000, 1997)],
  },
  server: {
    shapes: [base.tour('Tour serveur'), base.compact('Mini-ordinateur'), base.rack('Baie 19 pouces'), o('lames', 'Lames', 30, 9_000, 2001)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('grille', 'Façade grillagée', 16, 2_500)],
    details: [base.aucun(), base.bandes(), base.logo(), o('voyants', 'Voyants d’état', 12, 1_000)],
  },
  supercalc: {
    shapes: [base.tour('Armoire'), base.compact('Banc circulaire'), base.rack('Rangée de baies'), o('bain', 'Bain liquide', 28, 9_000, 1985), o('grappe', 'Grappe de PC', 26, 5_000, 1994)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('panneaux', 'Panneaux colorés', 18, 3_000)],
    details: [base.aucun(), base.bandes(), base.logo(), o('banquette', 'Banquette', 14, 2_000, 1976)],
  },
  portable: {
    shapes: [
      base.tour('Grand écran'),
      base.compact('Transportable'),
      base.rack('Durci'),
      o('clapet', 'À clapet', 20, 4_000, 1982),
      o('notebook', 'Notebook', 24, 5_000, 1989),
      o('netbook', 'Netbook', 18, 2_500, 2007),
      o('ultrafin', 'Ultra-fin', 30, 9_000, 2008),
    ],
    finishes: [base.plastique(), base.metal(), base.alu(), o('translucide', 'Translucide', 26, 3_000, 1998), o('carbone', 'Carbone', 30, 9_000, 2005)],
    details: [base.aucun(), base.bandes(), base.logo(), o('retro', 'Clavier rétroéclairé', 16, 2_500, 2003)],
  },
  mobile: {
    shapes: [base.tour('Grand format'), base.compact('Tactile'), base.rack('Durci'), o('phablette', 'Phablette', 26, 5_000, 2011), o('pliable', 'Pliable', 34, 12_000, 2018)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('verre', 'Dos en verre', 34, 12_000)],
    details: [base.aucun(), base.bandes('Coque colorée'), base.logo(), o('empreinte', 'Lecteur d’empreintes', 16, 2_500, 2013)],
  },
  // Lot 18 : options propres sans date (disponibles dès la sortie du produit).
  handheld: {
    shapes: [base.tour('Grand format'), base.compact('De poche'), base.rack('Durcie'), o('clapet', 'À clapet', 24, 4_000), o('double', 'Double écran', 30, 8_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('translucide', 'Translucide', 26, 3_000, 1998)],
    details: [base.aucun(), base.bandes('Boutons colorés'), base.logo(), o('retro', 'Écran rétroéclairé', 16, 2_500)],
  },
  camera: {
    shapes: [base.tour('Reflex'), base.compact('Compact'), base.rack('Bridge'), o('etanche', 'Étanche', 22, 4_000), o('hybride', 'Hybride', 30, 9_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('cuir', 'Gainage simili-cuir', 18, 2_500)],
    details: [base.aucun(), base.bandes('Liseré coloré'), base.logo(), o('orientable', 'Écran orientable', 16, 3_000)],
  },
  player: {
    shapes: [base.tour('À disque dur'), base.compact('Mini'), base.rack('Brassard'), o('cle', 'Clé', 18, 2_000), o('tactile', 'Tactile', 30, 8_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('laque', 'Laqué', 24, 3_500)],
    details: [base.aucun(), base.bandes('Coque colorée'), base.logo(), o('molette', 'Molette tactile', 18, 3_000)],
  },
  tablet: {
    shapes: [base.tour('Grand écran'), base.compact('Mini'), base.rack('Durcie'), o('clavier', 'Avec clavier', 26, 6_000), o('stylet', 'À stylet', 28, 7_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('verre', 'Dos en verre', 34, 12_000)],
    details: [base.aucun(), base.bandes('Étui coloré'), base.logo(), o('bordures', 'Bordures fines', 16, 3_000)],
  },
  watch: {
    shapes: [base.tour('Cadran rond'), base.compact('Bracelet sport'), base.rack('Baroudeuse'), o('carre', 'Cadran carré', 22, 4_000), o('anneau', 'Bague', 30, 9_000)],
    finishes: [base.plastique('Silicone'), base.metal('Acier'), base.alu(), o('ceramique', 'Céramique', 32, 10_000)],
    details: [base.aucun(), base.bandes('Bracelet coloré'), base.logo(), o('cardio', 'Capteur cardiaque', 18, 3_500)],
  },
  vr: {
    shapes: [base.tour('Casque complet'), base.compact('Léger'), base.rack('Arcade'), o('autonome', 'Autonome', 30, 9_000), o('lunettes', 'Lunettes', 34, 12_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('tissu', 'Tissu', 20, 2_500)],
    details: [base.aucun(), base.bandes('Sangle colorée'), base.logo(), o('cameras', 'Caméras de suivi', 18, 4_000)],
  },
  earbuds: {
    shapes: [base.tour('À tige'), base.compact('Bouton'), base.rack('Contour d’oreille'), o('intra', 'Intra-auriculaires', 28, 6_000), o('ouverts', 'Ouverts', 32, 9_000)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('ceramique', 'Céramique', 34, 12_000)],
    details: [base.aucun(), base.bandes('Étui coloré'), base.logo(), o('induction', 'Boîtier à charge sans fil', 18, 3_500)],
  },
  // Lot 68 : OfficeJet (1994), réservoirs Epson (2010), Wi-Fi intégré HP (2003).
  printer: {
    shapes: [base.tour('De bureau'), base.compact('Compacte'), base.rack('Professionnelle'), o('multifonction', 'Multifonction', 26, 6_000, 1994), o('reservoirs', 'À réservoirs', 30, 8_000, 2010)],
    finishes: [base.plastique(), base.metal(), base.alu(), o('laque', 'Laqué', 24, 3_500)],
    details: [base.aucun(), base.bandes('Capot coloré'), base.logo(), o('wifi', 'Wi-Fi', 16, 2_500, 2003)],
  },
};

/** Phases de développement : conception (après le choix de l'architecture), prototype (après le matériel), finitions (après le style). */
export const PHASES = [
  { id: 'conception', label: 'Conception', weeks: 2 },
  { id: 'prototype', label: 'Prototype', weeks: 3 },
  { id: 'finitions', label: 'Finitions', weeks: 2 },
] as const;

/**
 * Total Technique + Design attendu : un multiple de la Technique des meilleurs composants sortis
 * (processeur + mémoire + carte mère), plus ce qu'apporte une équipe de l'époque ; il suit aussi ton meilleur produit.
 */
export const EXPECTED = {
  perTech: 2.6,
  /** Points qu'une équipe « normale » ajoute aux attentes, par année depuis `teamFrom`, plafonnés. */
  team: 45,
  teamFrom: 1972,
  teamMax: 1500,
  record: 0.95,
};
/** Fans gagnés à une sortie : note² × ce facteur. */
export const FANS_PER_SCORE2 = 3 * SCALE;

/**
 * Fans et ventes (lot 26) : `buy` = part des fans qui achète un produit noté 10 à sa sortie,
 * répartie sur 4 semaines selon `weeks` ; `boost` = pente du bonus de ventes au-delà de 6 000 fans (log10(1 + fans/6000)) ;
 * `perUnit` = fans gagnés par unité hors fans et par point de note au-dessus de 5.
 */
export const FAN = { buy: 0.0015, boost: 0.25, perUnit: 0.15, weeks: [0.4, 0.3, 0.2, 0.1], ref: 6_000 * SCALE };
/** Croissance des concurrents par année écoulée. */
export const RIVALS_GROWTH = 0.03;

export const PRICES = [
  { id: 'bas', label: 'Prix bas', icon: '€', markup: 1.5, demand: 1.35 },
  { id: 'juste', label: 'Prix juste', icon: '€€', markup: 2, demand: 1 },
  { id: 'premium', label: 'Premium', icon: '€€€', markup: 2.8, demand: 0.6 },
] as const;
export type PriceId = (typeof PRICES)[number]['id'];

/** Paliers de soldes (lot 11) : remise en % et multiplicateur de demande. */
export const DISCOUNTS = [
  { pct: 0, demand: 1 },
  { pct: 20, demand: 1.35 },
  { pct: 40, demand: 1.8 },
] as const;
export type DiscountPct = (typeof DISCOUNTS)[number]['pct'];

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
