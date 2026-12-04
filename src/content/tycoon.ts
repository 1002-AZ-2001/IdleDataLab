/**
 * Contenu éditable du mode Tycoon (saison pilote). Montants en centimes d'euro, durées en semaines de jeu.
 * Les valeurs sont des réglages de départ fictifs : les modifier ici ne touche pas au moteur.
 */

export const TYCOON_VERSION = 1;
export const SEASON_WEEKS = 12;
export const START_CASH = 800_000;

export type Circuit = 'A' | 'B';
export type SlotId = 'A1' | 'B1';

export interface SlotDef {
  id: SlotId;
  circuit: Circuit;
  label: string;
  /** Hauteur de la baie, en U. */
  units: number;
  /** Baie déjà posée au départ. */
  rackAtStart: boolean;
}

export const SLOTS: SlotDef[] = [
  { id: 'A1', circuit: 'A', label: 'Emplacement A', units: 8, rackAtStart: true },
  { id: 'B1', circuit: 'B', label: 'Emplacement B', units: 8, rackAtStart: false },
];

/** Baie équipée sur l'emplacement B. */
export const RACK_PRICE = 90_000;

export type EquipKind = 'host' | 'nas' | 'copy';

export interface EquipDef {
  kind: EquipKind;
  name: string;
  /** Hauteur occupée dans la baie. */
  u: number;
  price: number;
  /** Capacité réservable. */
  capacity: number;
  /** Nom de l'unité de capacité (pluriel). */
  unit: string;
  unitOne: string;
  blurb: string;
}

export const EQUIPMENT: Record<EquipKind, EquipDef> = {
  host: {
    kind: 'host',
    name: 'Hôte 2U',
    u: 2,
    price: 120_000,
    capacity: 6,
    unit: 'unités de calcul',
    unitOne: 'unité de calcul',
    blurb: 'Fait tourner les services : directs, sites, répliques.',
  },
  nas: {
    kind: 'nas',
    name: 'NAS 2U',
    u: 2,
    price: 70_000,
    capacity: 4,
    unit: 'volumes de travail',
    unitOne: 'volume de travail',
    blurb: 'Stocke les fichiers de travail des clients. Ce n’est pas une sauvegarde.',
  },
  copy: {
    kind: 'copy',
    name: 'Cible de copie 1U',
    u: 1,
    price: 45_000,
    capacity: 4,
    unit: 'copies',
    unitOne: 'copie',
    blurb: 'Garde une copie séparée, hors d’atteinte d’un effacement sur le volume de travail.',
  },
};

/** Coûts hebdomadaires. Charges fixes combinées : 350 €/semaine. */
export const WEEKLY = {
  salaries: 26_000,
  rent: 9_000,
  /** Consommation électrique par machine en service. */
  powerPerMachine: 1_200,
  /** Outillage et licences de support par abonné actif. */
  supportPerSubscriber: 1_000,
};

export type Skill = 'design' | 'integration' | 'sales' | 'install' | 'test' | 'support';

export const SKILL_LABEL: Record<Skill, string> = {
  design: 'Conception',
  integration: 'Intégration',
  sales: 'Vente',
  install: 'Installation',
  test: 'Essais',
  support: 'Support',
};

export interface StaffDef {
  id: string;
  name: string;
  title: string;
  skills: Skill[];
}

export const STAFF: StaffDef[] = [
  { id: 'ines', name: 'Inès', title: 'Fondatrice', skills: ['design', 'integration', 'sales'] },
  { id: 'malik', name: 'Malik', title: 'Technicien', skills: ['install', 'test', 'support'] },
];

/** Support et renouvellement des abonnements. */
export const SUBSCRIPTION = {
  /** Durée du premier engagement (semaines servies). */
  firstTerm: 6,
  /** Durée d'un renouvellement. */
  renewTerm: 4,
  /** Une demande de support naît après ce nombre de semaines servies. */
  ticketAfter: 4,
  /** Demandes traitées par un technicien affecté au support pendant une semaine. */
  ticketsPerWeek: 3,
};

export type Family = 'event' | 'backup';

export const FAMILY_LABEL: Record<Family, string> = {
  event: 'Hébergement événementiel',
  backup: 'Sauvegarde gérée',
};

export type Tier = 'standard' | 'continuity';

export const TIER_LABEL: Record<Tier, string> = {
  standard: 'Standard (un hôte)',
  continuity: 'Continuité (un hôte sur chaque circuit)',
};

export type Reference = 'continuite' | 'restauration';

export const REFERENCE_LABEL: Record<Reference, string> = {
  continuite: 'Continuité validée en recette',
  restauration: 'Restauration validée en recette',
};

export type PromiseId = 'serve' | 'cutA' | 'restore24' | 'restore2' | 'peakFull' | 'peakPartial';

export const PROMISE_LABEL: Record<PromiseId, string> = {
  serve: 'Servir les quatre unités du direct',
  cutA: 'Tenir le direct si le circuit A tombe',
  restore24: 'Restaurer la session en moins de 24 h',
  restore2: 'Restaurer la session en moins de 2 h',
  peakFull: 'Tenir le pic de cinq unités',
  peakPartial: 'Tenir trois unités, le reste en file d’attente',
};

export interface QuoteDef {
  id: string;
  name: string;
  total: number;
  promises: PromiseId[];
  /** Unités de calcul à réserver sur l'hôte principal (événementiel). */
  load: number;
  summary: string;
  /** Promesses suffisantes pour verser ce montant si le reste échoue. */
  fallback?: { promises: PromiseId[]; total: number };
}

export type TaskStep = 'design' | 'integrate' | 'failover' | 'copy' | 'drill';

export interface ProjectTaskDef {
  step: TaskStep;
  skill: Skill;
  label: string;
  weeks: number;
  /** Seulement pour ces devis. */
  quotes?: string[];
  optional?: boolean;
  hint?: string;
}

export interface ProjectDef {
  id: string;
  title: string;
  family: Family;
  client: string;
  org: string;
  segment: string;
  /** Semaine où le brief arrive. */
  briefWeek: number;
  /** Semaine de la recette (fin de semaine). */
  eventWeek: number;
  depositRate: number;
  brief: string;
  quotes: QuoteDef[];
  tasks: ProjectTaskDef[];
  /** Semaines accordées pour une correction après un échec. */
  correctionWeeks: number;
}

export const PROJECTS: ProjectDef[] = [
  {
    id: 'docks',
    title: 'Le direct des Docks',
    family: 'event',
    client: 'Camille Roussel',
    org: 'Salle des Docks, Rouen',
    segment: 'Salle de concert',
    briefWeek: 1,
    eventWeek: 4,
    depositRate: 0.4,
    brief:
      'Camille programme le concert de fin de saison. Elle veut le diffuser en direct : quatre unités de calcul pendant la soirée. La salle a déjà subi une coupure de courant l’an dernier.',
    quotes: [
      {
        id: 'standard',
        name: 'Standard',
        total: 300_000,
        promises: ['serve'],
        load: 4,
        summary: 'Un hôte sert le direct. Si son circuit tombe, le direct s’arrête.',
      },
      {
        id: 'continuity',
        name: 'Continuité',
        total: 430_000,
        promises: ['serve', 'cutA'],
        load: 4,
        summary: 'Un second hôte sur l’autre circuit reprend le direct si A tombe. Les 1 300 € d’écart dépendent de cet essai.',
        fallback: { promises: ['serve'], total: 300_000 },
      },
    ],
    tasks: [
      { step: 'design', skill: 'design', label: 'Concevoir le plan du direct', weeks: 1 },
      { step: 'integrate', skill: 'integration', label: 'Intégrer le service du direct', weeks: 1 },
      {
        step: 'failover',
        skill: 'integration',
        label: 'Configurer la bascule vers l’hôte de secours',
        weeks: 1,
        quotes: ['continuity'],
        hint: 'Sans bascule configurée, l’hôte de secours reste inactif quand A tombe.',
      },
    ],
    correctionWeeks: 2,
  },
  {
    id: 'nuit',
    title: 'Bande de nuit',
    family: 'backup',
    client: 'Yanis Morel',
    org: 'Studio Bande de nuit',
    segment: 'Studio de son',
    briefWeek: 4,
    eventWeek: 8,
    depositRate: 0.4,
    brief:
      'Yanis enregistre un album la nuit. Il veut garder sa session sur ton NAS et pouvoir la restaurer si un fichier disparaît. La recette efface le volume de travail puis chronomètre la restauration.',
    quotes: [
      {
        id: 'jour',
        name: 'Restauration sous 24 h',
        total: 180_000,
        promises: ['restore24'],
        load: 0,
        summary: 'Une copie distincte, restaurée dans la journée.',
      },
      {
        id: 'express',
        name: 'Restauration sous 2 h',
        total: 260_000,
        promises: ['restore2'],
        load: 0,
        summary: 'La séance reprend dans la nuit. Il faut une procédure répétée à l’avance.',
        fallback: { promises: ['restore24'], total: 180_000 },
      },
    ],
    tasks: [
      { step: 'design', skill: 'design', label: 'Concevoir la protection de la session', weeks: 1 },
      { step: 'copy', skill: 'integration', label: 'Configurer la protection choisie', weeks: 1 },
      {
        step: 'drill',
        skill: 'test',
        label: 'Répéter la restauration',
        weeks: 1,
        optional: true,
        hint: 'Procédure documentée : la restauration passe de 3 h à 1 h 30.',
      },
    ],
    correctionWeeks: 2,
  },
  {
    id: 'inscriptions',
    title: 'Ouverture des inscriptions',
    family: 'event',
    client: 'Nadia Benali',
    org: 'Club d’aviron de la Seine',
    segment: 'Association',
    briefWeek: 6,
    eventWeek: 10,
    depositRate: 0.4,
    brief:
      'Le club ouvre ses inscriptions de rentrée : un pic de cinq unités de calcul pendant une semaine. Son budget est plafonné à 1 500 €. Tu peux tout tenir ou ne promettre qu’une partie.',
    quotes: [
      {
        id: 'complet',
        name: 'Pic complet',
        total: 140_000,
        promises: ['peakFull'],
        load: 5,
        summary: 'Cinq unités réservées pour la semaine du pic.',
      },
      {
        id: 'partiel',
        name: 'Pic partiel',
        total: 90_000,
        promises: ['peakPartial'],
        load: 3,
        summary: 'Trois unités, les autres inscrits patientent dans une file d’attente.',
      },
    ],
    tasks: [
      { step: 'design', skill: 'design', label: 'Concevoir le plan du pic', weeks: 1 },
      { step: 'integrate', skill: 'integration', label: 'Intégrer le site d’inscription', weeks: 1 },
    ],
    correctionWeeks: 2,
  },
];

export type CohortId = 'assos' | 'orgas' | 'studios';

export interface CohortDef {
  id: CohortId;
  family: Family;
  label: string;
  /** Prix maximal accepté par semaine. */
  maxPrice: number;
  needsTier: Tier | null;
  needsRef: Reference | null;
  prospects: string[];
}

/** Cohortes de démonstration : les prospects restent disponibles toute la saison. */
export const COHORTS: CohortDef[] = [
  {
    id: 'assos',
    family: 'event',
    label: 'Associations',
    maxPrice: 9_000,
    needsTier: null,
    needsRef: null,
    prospects: ['Chorale du Vieux-Marché', 'Festival des Berges', 'Radio Seine Ouest'],
  },
  {
    id: 'orgas',
    family: 'event',
    label: 'Organisateurs',
    maxPrice: 15_000,
    needsTier: 'continuity',
    needsRef: 'continuite',
    prospects: ['Nuits du Hangar', 'Production Grand Large'],
  },
  {
    id: 'studios',
    family: 'backup',
    label: 'Studios et photographes',
    maxPrice: 7_000,
    needsTier: null,
    needsRef: 'restauration',
    prospects: ['Atelier Lumière', 'Studio Méridienne', 'Collectif Négatif'],
  },
];
