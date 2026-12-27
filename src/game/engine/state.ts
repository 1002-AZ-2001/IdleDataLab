/** État d'une partie : types, copie avant modification, écritures au grand livre, journal et messages. */
import {
  type Tune,
  type WarrantyYears,
  START_YEAR,
  type ArchId,
  type AudienceId,
  type ComponentDef,
  type LocationId,
  type DiscountPct,
  type PriceId,
  type Role,
} from '../../content/hardware';
import type { Logo } from '../../content/logos';
import type { PlatformFee, PlatformId } from '../../content/platforms';
import type { EventTarget } from '../../content/events';
import type { InkId } from '../../content/ink';
import type { ContractSize, StandId } from '../../content/business';

export type ProductStatus = 'conception' | 'needHardware' | 'prototype' | 'needStyle' | 'finitions' | 'review' | 'market' | 'retired';

export interface Style {
  shape: string;
  finish: string;
  color: string;
  /** Détail (lot 8) ; absent sur les produits plus anciens. */
  detail?: string;
}

export interface Review {
  reviewer: string;
  score: number;
  text: string;
}

export interface SalesWeek {
  week: number;
  units: number;
  revenue: number;
  cost: number;
  /** Ventes des concurrents la même semaine (part de marché). */
  rivals: number;
}

export interface Product {
  id: string;
  name: string;
  arch: ArchId;
  audience: AudienceId;
  status: ProductStatus;
  /** Semaines faites dans la phase en cours. */
  phaseWeek: number;
  parts: string[] | null;
  /** Réglage de chaque emplacement (lot 27). */
  tune: Tune[] | null;
  style: Style | null;
  tech: number;
  design: number;
  /** Points gagnés chaque semaine de développement (bulles de l'animation). */
  dev: { week: number; tech: number; design: number; research?: number }[];
  reviews: Review[];
  score: number | null;
  price: PriceId | null;
  unitPrice: number;
  unitCost: number;
  startWeek: number;
  releaseWeek: number | null;
  /** Fraction de vente reportée d'une semaine sur l'autre (calcul déterministe). */
  acc: number;
  history: SalesWeek[];
  fansGained: number;
  /** Unités achetées par les fans pendant les 4 premières semaines (lot 26). */
  fanUnits: number;
  /** Garantie choisie à la sortie, en années (lot 37). */
  warranty: WarrantyYears;
  /** Prix de l'encre, choisi à la sortie d'une imprimante (lot 68) ; « normal » pour tous les autres produits. */
  ink: InkId;
  /** Attente du public (0 à 100) : campagnes et salons ; augmente les premières ventes. */
  hype: number;
  /** Campagnes déjà achetées pour ce produit. */
  campaigns: string[];
  /** Nom de la gamme (une seule architecture par gamme). */
  line: string;
  /** Effet de la réputation de la gamme sur les ventes, figé à la sortie. */
  lineBonus: number;
  /** Solde en cours (lot 11) : 0, 20 ou 40 %. */
  discount: DiscountPct;
  /** Produit dont celui-ci est le successeur (lot 11). */
  prev: string | null;
  /** Défaut (lot 12) : caché, découvert, rappelé, ignoré ou en scandale. */
  flaw: FlawState;
  /** Semaine de la prochaine étape du défaut (découverte ou scandale), ou `null`. */
  flawWeek: number | null;
}

export type FlawState = 'none' | 'hidden' | 'found' | 'recalled' | 'ignored' | 'scandal';

/** Événement du marché en cours (lot 12) : actif de `start` (inclus) à `end` (exclu). */
export interface MarketEvent {
  id: string;
  kind: 'market' | 'shortage';
  target: EventTarget;
  /** Multiplicateur de marché, ou surcoût (1 = +100 %). */
  value: number;
  start: number;
  end: number;
  title: string;
}

/** Produit sorti (ou annoncé, si `week` est dans le futur) par une entreprise concurrente. */
/** Concurrent racheté (lot 16) : semaine et prix du rachat. */
export interface Subsidiary {
  company: string;
  week: number;
  price: number;
}

export interface RivalRelease {
  id: string;
  company: string;
  arch: ArchId;
  name: string;
  score: number;
  week: number;
}

export type ContractStatus = 'offer' | 'active' | 'done' | 'failed';

/** Commande de développement : des points de Technique et de Design à livrer avant une date. */
export interface Contract {
  id: string;
  client: string;
  size: ContractSize;
  /** Points demandés. */
  tech: number;
  design: number;
  /** Points déjà faits. */
  techDone: number;
  designDone: number;
  weeks: number;
  /** Paiement à la livraison et pénalité si raté (centimes). */
  pay: number;
  penalty: number;
  status: ContractStatus;
  offeredWeek: number;
  startWeek: number | null;
  /** Semaine limite : la livraison doit être faite avant son traitement. */
  dueWeek: number | null;
  dev: { week: number; tech: number; design: number; research: number }[];
}

/** Stand réservé à un salon : payé à la réservation, effet la semaine du salon. */
export interface ShowBooking {
  /** `show:<salon>:<année>`. */
  key: string;
  week: number;
  stand: StandId;
  done: boolean;
}

export interface LedgerEntry {
  readonly id: string;
  readonly week: number;
  readonly amount: number;
  readonly kind: 'dev' | 'vente' | 'fabrication' | 'charges' | 'investissement';
  readonly label: string;
}

export interface BourseState {
  /** Cotée ; false après un rachat complet. */
  listed: boolean;
  /** Part du capital détenue, en %. */
  stake: number;
  /** Cours en centièmes de point (10 000 = 100). */
  price: number;
  /** Chiffre d'affaires sur 48 semaines attendu au prochain changement d'année. */
  target: number;
  /** Levées bloquées après un objectif raté. */
  blocked: boolean;
  /** Année de la dernière levée (entrée comprise). */
  lastRaise: number | null;
  history: { year: number; revenue: number; target: number; met: boolean; price: number }[];
}

export interface InboxItem {
  id: string;
  kind: 'review' | 'report' | 'unlock' | 'show' | 'rival' | 'milestone' | 'line' | 'event' | 'recall' | 'scandal';
  ref: string | null;
  title: string;
  lines: string[];
}

export interface Employee {
  id: string;
  name: string;
  /** Ingénieur (Technique, Design) ou chercheur (Recherche). */
  role: Role;
  /** Points apportés chaque semaine de développement. */
  tech: number;
  design: number;
  /** Points de recherche par semaine = research × RESEARCH.perStat. */
  research: number;
  /** Formations déjà suivies (le coût de la suivante augmente). */
  trained: number;
  /** Salaire hebdomadaire (centimes). */
  salary: number;
  hiredWeek: number;
}

/** Plateforme (lot 44) : fermée tant que `openWeek` est null ; `feeWeek` = dernier changement de commission. */
export interface PlatformState {
  openWeek: number | null;
  fee: PlatformFee;
  feeWeek: number | null;
  /** 0 à 100. */
  catalogue: number;
}

/** Offre d'un studio (lot 46), valable quelques semaines. */
export interface ExclusiveOffer {
  id: string;
  studio: string;
  title: string;
  price: number;
  week: number;
}

/** Exclusivité signée (lot 46). `score` reste null jusqu'à la sortie ; `gain` = marge apportée, hors trésorerie. */
export interface Exclusive {
  id: string;
  platform: PlatformId;
  studio: string;
  title: string;
  price: number;
  signedWeek: number;
  releaseWeek: number;
  endWeek: number;
  score: number | null;
  gain: number;
}

export interface GameState {
  version: number;
  /** Nom de l’entreprise du joueur (lot 8), modifiable à tout moment. */
  companyName: string;
  /** Logo choisi (lot 54) ; `null` : tiré du nom. */
  logo: Logo | null;
  week: number;
  cash: number;
  fans: number;
  products: Product[];
  ledger: LedgerEntry[];
  /** Première semaine encore détaillée au grand livre ; avant, les écritures hebdomadaires sont archivées (lot 34). */
  ledgerCut: number;
  inbox: InboxItem[];
  journal: { week: number; text: string }[];
  /** Semaines déjà traitées (jamais deux fois). */
  weeks: number[];
  /** Meilleur total Technique + Design sorti : l'exigence des testeurs le suit. */
  best: number;
  /** Couples architecture:clientèle déjà essayés (affinité révélée). */
  known: string[];
  /** Architectures débloquées (annoncées une fois). */
  archs: ArchId[];
  nextId: number;
  /** Lieu actuel : garage, atelier puis usine. */
  location: LocationId;
  staff: Employee[];
  /** Embauches faites : renouvelle la liste des candidats. */
  hires: number;
  /** Annonces déjà faites (lieux accessibles). */
  seen: string[];
  /** Points de recherche disponibles. */
  rp: number;
  /** Recherches faites : `part:<id>`, `arch:<id>`, `up:<id>`. */
  researched: string[];
  /** Année du calendrier à la semaine 1 (1970 ; décalée pour les parties d'avant le lot 4). */
  startYear: number;
  /** Offres de contrats, contrat en cours et derniers contrats finis. */
  contracts: Contract[];
  /** Stands réservés aux salons. */
  shows: ShowBooking[];
  /** Sorties concurrentes : annoncées, en vente et dernières passées. */
  rivals: RivalRelease[];
  /** Jalons de carrière atteints (retro : déjà atteints au passage à la 0.16, sans récompense). */
  milestones: { id: string; week: number; retro?: boolean }[];
  /** Investissements de prestige actifs. */
  investments: string[];
  /** Bourse (lot 40) : null tant que l'entreprise n'est jamais entrée en bourse. */
  bourse: BourseState | null;
  /** Plateformes (lot 44) : ouverture, commission et catalogue ; la base de clients se calcule. */
  platforms: Record<PlatformId, PlatformState>;
  /** Exclusivités signées, de la plus ancienne à la plus récente (lot 46). */
  exclusives: Exclusive[];
  /** Offre en attente sur chaque plateforme (lot 46). */
  exclusiveOffers: Record<PlatformId, ExclusiveOffer | null>;
  /** Grands chantiers lancés (lot 36) : montant déjà versé et état. */
  megaprojects: { id: string; paid: number; status: 'building' | 'paused' | 'done' }[];
  /** Nombre d'achats par investissement (ids uniques du grand livre après un arrêt). */
  bought: Record<string, number>;
  /** Événements du marché en cours (lot 12). */
  events: MarketEvent[];
  /** Concurrents rachetés (lot 16). */
  subsidiaries: Subsidiary[];
  /** Routes d'export ouvertes (lot 22). */
  routes: string[];
  /** Dernière année du calendrier déjà tirée (événements historiques et petits aléas). */
  lastEventYear: number;
}

export type Result = { ok: true; state: GameState; message?: string } | { ok: false; error: string };

export const fail = (error: string): Result => ({ ok: false, error });
export const done = (state: GameState, message?: string): Result => ({ ok: true, state, message });
// Les entrées du grand livre sont immuables. Les produits, eux, peuvent encore
// changer après leur retrait (rappel ou scandale). Leurs historiques sont plats,
// on peut donc copier chaque ligne sans resérialiser tout le catalogue.
function cloneProduct(p: Product): Product {
  return {
    ...p,
    parts: p.parts?.slice() ?? null,
    tune: p.tune?.slice() ?? null,
    style: p.style && { ...p.style },
    campaigns: p.campaigns.slice(),
    dev: p.dev.map(row => ({ ...row })),
    history: p.history.map(row => ({ ...row })),
    reviews: p.reviews.map(row => ({ ...row })),
  };
}

export function clone({ ledger, products, ...state }: GameState): GameState {
  return { ...structuredClone(state), ledger: ledger.slice(), products: products.map(cloneProduct) };
}

/** Composants offerts : ceux qui existent déjà au début de la chronologie. */
export function freePart(c: ComponentDef): boolean {
  return c.year <= START_YEAR;
}

export function newId(n: GameState, prefix: string): string {
  return `${prefix}${n.nextId++}`;
}

export function log(n: GameState, text: string): void {
  n.journal.push({ week: n.week, text });
  if (n.journal.length > 200) n.journal.splice(0, n.journal.length - 200);
}

export function post(n: GameState, id: string, amount: number, kind: LedgerEntry['kind'], label: string): void {
  if (n.ledger.some((e) => e.id === id)) return;
  n.ledger.push({ id, week: n.week, amount, kind, label });
  n.cash += amount;
}

export function inbox(n: GameState, kind: InboxItem['kind'], ref: string | null, title: string, lines: string[] = []): void {
  n.inbox.push({ id: newId(n, 'i'), kind, ref, title, lines });
}

export function getP(n: GameState, id: string): Product {
  return n.products.find((p) => p.id === id)!;
}
