/**
 * Contenu éditable du mode Tycoon (saison pilote, handoff v2 : garage, fondateur seul, projets courts).
 * Montants en centimes d'euro, durées en semaines de jeu. Valeurs de départ fictives : les modifier ici
 * ne touche pas au moteur.
 */

export const TYCOON_VERSION = 2;
export const SEASON_WEEKS = 12;
export const START_CASH = 800_000;
/** Jetons d'effort à répartir entre Capacité et Fiabilité à la préparation. */
export const TOKENS = 3;
/** Vérifications de finition au maximum (le compteur Fiabilité va de 1 à 1 + ce nombre). */
export const MAX_CHECKS = 3;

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
  { id: 'A1', circuit: 'A', label: 'Baie du circuit A', units: 8, rackAtStart: true },
  { id: 'B1', circuit: 'B', label: 'Emplacement du circuit B', units: 8, rackAtStart: false },
];

/** Baie équipée sur l'emplacement B. */
export const RACK_PRICE = 90_000;

export type EquipKind = 'host' | 'nas' | 'copy';

export interface EquipDef {
  kind: EquipKind;
  name: string;
  short: string;
  /** Hauteur occupée dans la baie. */
  u: number;
  price: number;
  /** Capacité réservable. */
  capacity: number;
  unit: string;
  unitOne: string;
  blurb: string;
}

export const EQUIPMENT: Record<EquipKind, EquipDef> = {
  host: {
    kind: 'host',
    name: 'Hôte 2U',
    short: 'Hôte',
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
    short: 'NAS',
    u: 2,
    price: 70_000,
    capacity: 4,
    unit: 'volumes',
    unitOne: 'volume',
    blurb: 'Stocke les fichiers de travail. Ce n’est pas une sauvegarde.',
  },
  copy: {
    kind: 'copy',
    name: 'Cible de copie 1U',
    short: 'Copie',
    u: 1,
    price: 45_000,
    capacity: 4,
    unit: 'copies',
    unitOne: 'copie',
    blurb: 'Garde une copie séparée, hors d’atteinte d’un effacement sur le volume de travail.',
  },
};

/** Coûts hebdomadaires. Local et rémunération du fondateur : 350 €/semaine. */
export const WEEKLY = {
  base: 35_000,
  recruit: 12_000,
  powerPerMachine: 1_200,
  supportPerSubscriber: 1_000,
};

export const RECRUIT = { name: 'Malik', title: 'Technicien' };

/** Support et renouvellement des abonnements. */
export const SUBSCRIPTION = {
  firstTerm: 6,
  renewTerm: 4,
  /** Une demande de support naît toutes les 4 semaines servies. */
  ticketAfter: 4,
  /** Demandes traitées par une personne affectée au support pendant une semaine. */
  ticketsPerWeek: 3,
};

export type Family = 'event' | 'backup';

export const FAMILY_LABEL: Record<Family, string> = {
  event: 'Hébergement événementiel',
  backup: 'Sauvegarde gérée',
};

export type Tier = 'standard' | 'continuity';

export const TIER_LABEL: Record<Tier, string> = {
  standard: 'Standard : un hôte',
  continuity: 'Continuité : un hôte sur chaque circuit',
};

export type Reference = 'continuite' | 'restauration';

export const REFERENCE_LABEL: Record<Reference, string> = {
  continuite: 'Continuité validée en recette',
  restauration: 'Restauration validée en recette',
};

export type PromiseId = 'serve' | 'cutA' | 'peakFull' | 'peakPartial' | 'host' | 'restore24' | 'restore2';

export const PROMISE_LABEL: Record<PromiseId, string> = {
  serve: 'Servir les quatre unités du direct',
  cutA: 'Tenir le direct si le circuit A tombe',
  peakFull: 'Tenir le pic de cinq unités',
  peakPartial: 'Tenir trois unités, le reste en file d’attente',
  host: 'Héberger la session (deux volumes)',
  restore24: 'Restaurer la session en moins de 24 h',
  restore2: 'Restaurer la session en moins de 2 h',
};

/** Promesses du service de base (4 points de la note). */
export const BASE_PROMISES: PromiseId[] = ['serve', 'peakFull', 'peakPartial', 'host'];

export interface QuoteDef {
  id: string;
  name: string;
  total: number;
  promises: PromiseId[];
  /** Charge à servir (unités de calcul ou volumes). */
  load: number;
  summary: string;
  /** Montant total si seule une partie des promesses tient. */
  fallback?: { promises: PromiseId[]; total: number };
}

export type Role = 'principal' | 'secours' | 'renfort' | 'volume' | 'copie' | 'replique';
export type PlanId = 'compact' | 'secours' | 'etendu' | 'replique' | 'copie';

export interface PlanNeed {
  kind: EquipKind;
  slot: SlotId;
  role: Role;
}

export interface PlanDef {
  id: PlanId;
  name: string;
  blurb: string;
  needs: PlanNeed[];
}

export type TestId = 'load' | 'failover' | 'restore';

export interface TestDef {
  id: TestId;
  name: string;
  blurb: string;
}

export type ProjectModel = 'continuity' | 'peak' | 'restore';

export interface ProjectDef {
  id: string;
  title: string;
  family: Family;
  model: ProjectModel;
  client: string;
  org: string;
  segment: string;
  briefWeek: number;
  eventWeek: number;
  eventLabel: string;
  depositRate: number;
  brief: string;
  priority: string;
  /** Charge préparée sans jeton Capacité. */
  baseCapacity: number;
  capacityUnit: string;
  quotes: QuoteDef[];
  plans: PlanDef[];
  tests: TestDef[];
  correctionWeeks: number;
}

export const PROJECTS: ProjectDef[] = [
  {
    id: 'docks',
    title: 'Le direct des Docks',
    family: 'event',
    model: 'continuity',
    client: 'Camille Roussel',
    org: 'Salle des Docks, Rouen',
    segment: 'Salle de concert',
    briefWeek: 1,
    eventWeek: 4,
    eventLabel: 'Lancer le concert',
    depositRate: 0.4,
    brief: 'Camille veut diffuser en direct le concert de fin de saison : quatre unités de calcul pendant la soirée. La salle a subi une coupure de courant l’an dernier.',
    priority: 'Priorité de Camille : que le public en ligne ne voie rien d’une panne.',
    baseCapacity: 3,
    capacityUnit: 'unités',
    quotes: [
      { id: 'standard', name: 'Standard', total: 300_000, promises: ['serve'], load: 4, summary: 'Quatre unités servies. Une coupure du circuit A n’est pas couverte.' },
      {
        id: 'continuity',
        name: 'Continuité',
        total: 430_000,
        promises: ['serve', 'cutA'],
        load: 4,
        summary: 'Le direct doit survivre à la perte du circuit A. Les 1 300 € d’écart dépendent de cette promesse.',
        fallback: { promises: ['serve'], total: 300_000 },
      },
    ],
    plans: [
      { id: 'compact', name: 'Compact', blurb: 'Un hôte sur A. Économique, mais tout tombe avec A.', needs: [{ kind: 'host', slot: 'A1', role: 'principal' }] },
      {
        id: 'secours',
        name: 'Avec secours',
        blurb: 'Un hôte sur A et un hôte sur B, reprise préparée. Équipe B si besoin.',
        needs: [
          { kind: 'host', slot: 'A1', role: 'principal' },
          { kind: 'host', slot: 'B1', role: 'secours' },
        ],
      },
    ],
    tests: [
      { id: 'load', name: 'Tester la charge', blurb: 'Prépare une unité de plus, dans la limite des machines, et vérifie la tenue du pic.' },
      { id: 'failover', name: 'Tester la reprise', blurb: 'Coupe A pour de faux : valide la bascule si un hôte sur B peut reprendre. Ajoute une vérification de finition.' },
    ],
    correctionWeeks: 2,
  },
  {
    id: 'nuit',
    title: 'Bande de nuit',
    family: 'backup',
    model: 'restore',
    client: 'Yanis Morel',
    org: 'Studio Bande de nuit',
    segment: 'Studio de son',
    briefWeek: 5,
    eventWeek: 8,
    eventLabel: 'Lancer la recette',
    depositRate: 0.4,
    brief: 'Yanis enregistre un album la nuit. Sa session occupe deux volumes. La recette efface le volume de travail puis chronomètre la restauration.',
    priority: 'Priorité de Yanis : ne jamais perdre une prise.',
    baseCapacity: 1,
    capacityUnit: 'volumes',
    quotes: [
      { id: 'jour', name: 'Restauration sous 24 h', total: 180_000, promises: ['host', 'restore24'], load: 2, summary: 'Session hébergée, copie restaurée dans la journée.' },
      {
        id: 'express',
        name: 'Restauration sous 2 h',
        total: 260_000,
        promises: ['host', 'restore2'],
        load: 2,
        summary: 'La séance reprend dans la nuit : il faut une procédure éprouvée et une finition complète.',
        fallback: { promises: ['host', 'restore24'], total: 180_000 },
      },
    ],
    plans: [
      {
        id: 'replique',
        name: 'Réplique',
        blurb: 'Un NAS et une réplique sur un hôte. Réutilise un hôte existant.',
        needs: [
          { kind: 'nas', slot: 'A1', role: 'volume' },
          { kind: 'host', slot: 'A1', role: 'replique' },
        ],
      },
      {
        id: 'copie',
        name: 'Copie distincte',
        blurb: 'Un NAS et une cible de copie séparée.',
        needs: [
          { kind: 'nas', slot: 'A1', role: 'volume' },
          { kind: 'copy', slot: 'A1', role: 'copie' },
        ],
      },
    ],
    tests: [
      { id: 'load', name: 'Tester la charge', blurb: 'Prépare un volume de plus et vérifie que la session tient.' },
      { id: 'restore', name: 'Tester la restauration', blurb: 'Efface un fichier pour de faux et le restaure. Ajoute une vérification de finition si ça marche.' },
    ],
    correctionWeeks: 2,
  },
  {
    id: 'inscriptions',
    title: 'Ouverture des inscriptions',
    family: 'event',
    model: 'peak',
    client: 'Nadia Benali',
    org: 'Club d’aviron de la Seine',
    segment: 'Association',
    briefWeek: 8,
    eventWeek: 12,
    eventLabel: 'Ouvrir les inscriptions',
    depositRate: 0.4,
    brief: 'Le club ouvre ses inscriptions de rentrée : un pic de cinq unités pendant une semaine. Son budget est plafonné à 1 500 €.',
    priority: 'Priorité de Nadia : rester dans le budget.',
    baseCapacity: 3,
    capacityUnit: 'unités',
    quotes: [
      { id: 'complet', name: 'Pic complet', total: 140_000, promises: ['peakFull'], load: 5, summary: 'Cinq unités réservées pour la semaine du pic.' },
      { id: 'partiel', name: 'Pic partiel', total: 90_000, promises: ['peakPartial'], load: 3, summary: 'Trois unités ; les autres inscrits patientent en file d’attente.' },
    ],
    plans: [
      { id: 'compact', name: 'Compact', blurb: 'Un hôte sur A, partagé avec tes abonnés.', needs: [{ kind: 'host', slot: 'A1', role: 'principal' }] },
      {
        id: 'etendu',
        name: 'Étendu',
        blurb: 'Le pic se répartit sur un hôte de A et un hôte de B.',
        needs: [
          { kind: 'host', slot: 'A1', role: 'principal' },
          { kind: 'host', slot: 'B1', role: 'renfort' },
        ],
      },
    ],
    tests: [
      { id: 'load', name: 'Tester la charge', blurb: 'Prépare une unité de plus et vérifie la tenue du pic.' },
      { id: 'failover', name: 'Tester la reprise', blurb: 'Vérifie que le site tient si une machine décroche. Ajoute une vérification de finition.' },
    ],
    correctionWeeks: 2,
  },
];

export type CohortId = 'assos' | 'orgas' | 'studios';

export interface CohortDef {
  id: CohortId;
  family: Family;
  label: string;
  maxPrice: number;
  needsTier: Tier | null;
  needsRef: Reference | null;
  prospects: string[];
}

/** Cohortes de démonstration : les prospects restent disponibles toute la saison. */
export const COHORTS: CohortDef[] = [
  { id: 'assos', family: 'event', label: 'Associations', maxPrice: 9_000, needsTier: null, needsRef: null, prospects: ['Chorale du Vieux-Marché', 'Festival des Berges', 'Radio Seine Ouest'] },
  { id: 'orgas', family: 'event', label: 'Organisateurs', maxPrice: 15_000, needsTier: 'continuity', needsRef: 'continuite', prospects: ['Nuits du Hangar', 'Production Grand Large'] },
  { id: 'studios', family: 'backup', label: 'Studios et photographes', maxPrice: 7_000, needsTier: null, needsRef: 'restauration', prospects: ['Atelier Lumière', 'Studio Méridienne', 'Collectif Négatif'] },
];
