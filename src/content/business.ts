/**
 * Contenu du lot 5 : contrats de développement, campagnes de marketing et salons.
 * Montants de base en centimes pour 1970 ; le moteur les met à l'échelle de l'époque.
 * Noms parodiques, dates inspirées de la vraie chronologie (CES 1967, COMDEX 1979-2003, E3 1995).
 */
import { SCALE, type LocationId } from './hardware';

export interface ClientDef {
  id: string;
  label: string;
  /** Première année où ce client passe commande. */
  year: number;
  /** Poids de la Technique et du Design dans la demande (moyenne 1). */
  tech: number;
  design: number;
  /** Ce que le client veut, en quelques mots. */
  job: string;
}

export const CLIENTS: ClientDef[] = [
  { id: 'banque', label: 'Banque Natiomale', year: 1970, tech: 1.3, design: 0.7, job: 'un terminal de guichet' },
  { id: 'faculte', label: 'Faculté des Sciences', year: 1970, tech: 1.2, design: 0.8, job: 'un calculateur pour le labo' },
  { id: 'ministere', label: 'Ministère des Postes', year: 1970, tech: 1, design: 1, job: 'un standard téléphonique' },
  { id: 'spatial', label: 'Agence spatiale NASO', year: 1970, tech: 1.5, design: 0.5, job: 'un ordinateur de bord' },
  { id: 'arcade', label: 'Studio Pixelor', year: 1978, tech: 0.7, design: 1.3, job: 'une borne d’arcade' },
  { id: 'auto', label: 'Automobiles Renaul', year: 1980, tech: 1.2, design: 0.8, job: 'un calculateur d’injection' },
  { id: 'telecom', label: 'Téléphonix', year: 1985, tech: 1, design: 1, job: 'un terminal télématique' },
  { id: 'web', label: 'Dot-Kom Start-up', year: 1997, tech: 0.8, design: 1.2, job: 'un serveur web' },
  { id: 'mobile', label: 'Applimobilo', year: 2008, tech: 0.7, design: 1.3, job: 'le prototype d’une appli' },
  { id: 'cloud', label: 'Nuage & Cie', year: 2010, tech: 1.3, design: 0.7, job: 'des baies de stockage' },
];

export type ContractSize = 'petit' | 'moyen' | 'grand';

export interface ContractSizeDef {
  id: ContractSize;
  label: string;
  /** Délai en semaines. */
  weeks: number;
  /** Points demandés (Technique et Design, avant le poids du client) en 1970. */
  points: number;
  /** Paiement de base en 1970 (centimes). */
  pay: number;
  /** Lieu minimum pour pouvoir l'accepter. */
  location: LocationId;
}

export const CONTRACT_SIZES: ContractSizeDef[] = [
  { id: 'petit', label: 'Petit', weeks: 4, points: 22, pay: 400_000 * SCALE, location: 'garage' },
  { id: 'moyen', label: 'Moyen', weeks: 8, points: 50, pay: 1_000_000 * SCALE, location: 'garage' },
  { id: 'grand', label: 'Grand', weeks: 12, points: 120, pay: 3_000_000 * SCALE, location: 'atelier' },
];

export const CONTRACT = {
  /** Offres proposées à chaque renouvellement. */
  offers: 3,
  /** Renouvellement des offres (semaines) : chaque trimestre. */
  every: 12,
  /** Points du fondateur par semaine sur un contrat (Technique et Design), en 1970. */
  founder: 7,
  /** Part du paiement perdue si le contrat est raté ou abandonné. */
  penalty: 0.3,
  /** Points de recherche par semaine de contrat. */
  research: 2,
  /** Fans gagnés à la livraison, par taille. */
  fans: { petit: 5 * SCALE, moyen: 15 * SCALE, grand: 40 * SCALE } as Record<ContractSize, number>,
  /** Contrats finis gardés dans la partie. */
  keep: 20,
};

/** Tournée de présentation (lot 51) : de l'argent contre des fans, à l'atelier, en attendant l'usine. */
export const TOUR = {
  location: 'atelier' as LocationId,
  /** Prix de 1970 ; il suit l'époque comme les stands de salon. */
  cost: 8_000_000 * SCALE,
  /** Fans gagnés : note² × ce facteur. */
  perScore2: 2_000,
  /** Note minimum du produit présenté. */
  minScore: 6,
  /** Semaines entre deux départs. */
  every: 8,
};

/** Argent à court (lot 50) : seuils mesurés avec quatre profils de robots. */
export const DISTRESS = {
  /** Alerte : semaines de charges fixes que la caisse ne couvre plus. */
  warnWeeks: 8,
  /** Semaines du solde moyen qui dit si la partie perd de l'argent. */
  netWeeks: 4,
  /** Redressement : dette en semaines de charges fixes. */
  offerWeeks: 12,
  /** Part des fans perdue au redressement. */
  fans: 0.25,
  /** Caisse de départ : au moins ce nombre de lancements du produit le moins cher. */
  launches: 3,
};

export interface CampaignDef {
  id: string;
  label: string;
  /** Première année disponible. */
  year: number;
  /** Coût de base en 1970 (centimes). */
  cost: number;
  /** Hype ajoutée au produit. */
  hype: number;
  blurb: string;
}

export const CAMPAIGNS: CampaignDef[] = [
  { id: 'presse', label: 'Presse spécialisée', year: 1970, cost: 200_000 * SCALE, hype: 10, blurb: 'Une page dans les revues d’électronique.' },
  { id: 'tele', label: 'Publicité télé', year: 1980, cost: 1_500_000 * SCALE, hype: 25, blurb: 'Trente secondes avant le journal du soir.' },
  { id: 'web', label: 'Bannières web', year: 1995, cost: 600_000 * SCALE, hype: 20, blurb: 'Des bannières sur les portails et les forums.' },
  { id: 'social', label: 'Réseaux sociaux', year: 2007, cost: 900_000 * SCALE, hype: 30, blurb: 'Des influenceurs et une vidéo qui tourne partout.' },
];

export interface ShowDef {
  id: string;
  label: string;
  /** Première et dernière édition (null : toujours là). */
  from: number;
  to: number | null;
  /** Mois du salon (1 à 12). */
  month: number;
  blurb: string;
}

export const SHOWS: ShowDef[] = [
  { id: 'cex', label: 'CEX', from: 1970, to: null, month: 1, blurb: 'Le grand salon de l’électronique grand public.' },
  { id: 'comdix', label: 'COMDIX', from: 1979, to: 2003, month: 11, blurb: 'Le salon de l’informatique professionnelle.' },
  { id: 'e4', label: 'E4', from: 1995, to: 2021, month: 6, blurb: 'Le salon du jeu vidéo et des consoles.' },
];

export type StandId = 'petit' | 'moyen' | 'grand';

export interface StandDef {
  id: StandId;
  label: string;
  /** Lieu minimum pour réserver ce stand. */
  location: LocationId;
  /** Coût de base en 1970 (centimes). */
  cost: number;
  hype: number;
  fans: number;
}

export const STANDS: StandDef[] = [
  { id: 'petit', label: 'Petit stand', location: 'garage', cost: 300_000 * SCALE, hype: 10, fans: 40 * SCALE },
  { id: 'moyen', label: 'Stand moyen', location: 'atelier', cost: 1_500_000 * SCALE, hype: 25, fans: 250 * SCALE },
  { id: 'grand', label: 'Grand stand', location: 'usine', cost: 6_000_000 * SCALE, hype: 45, fans: 1_200 * SCALE },
];

export const HYPE = {
  max: 100,
  /** Semaines de vente qui profitent de la hype (effet décroissant). */
  weeks: 6,
  /** Lot 21 : force de la hype sur les ventes et durée (multiple de `weeks`). */
  power: 2,
  length: 1.5,
  /** Déception : note sous ce seuil avec au moins `letdownHype` de hype. */
  letdownScore: 6,
  letdownHype: 40,
  /** Fans perdus par point de hype en cas de déception. */
  letdownFans: 10 * SCALE,
  /** Semaines d'avance de l'annonce d'un salon. */
  showNotice: 4,
};

/** Routes d'export (lot 22) : mise en place, entretien hebdomadaire, bonus de ventes, délai (semaines de vente). Montants en centimes. */
export interface RouteDef {
  id: 'camion' | 'bateau' | 'avion';
  label: string;
  blurb: string;
  location: 'usine' | 'campus';
  fans: number;
  setup: number;
  weekly: number;
  bonus: number;
  delay: number;
}
export const ROUTES: RouteDef[] = [
  { id: 'camion', label: 'Export par camion', blurb: 'Tes produits partent vers les pays voisins.', location: 'usine', fans: 0, setup: 20_000_000 * SCALE, weekly: 500_000 * SCALE, bonus: 0.1, delay: 0 },
  { id: 'bateau', label: 'Export par bateau', blurb: 'Des conteneurs vers les autres continents : lent, mais de gros volumes.', location: 'usine', fans: 50_000 * SCALE, setup: 200_000_000 * SCALE, weekly: 2_500_000 * SCALE, bonus: 0.15, delay: 6 },
  { id: 'avion', label: 'Fret aérien', blurb: 'Tes produits dans le monde entier dès leur sortie.', location: 'campus', fans: 0, setup: 1_000_000_000 * SCALE, weekly: 6_000_000 * SCALE, bonus: 0.12, delay: 0 },
];
