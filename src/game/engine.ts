/**
 * Moteur pur : concevoir du hardware (architecture, matériel, style), le sortir, le vendre semaine après semaine.
 * Le temps avance par `tick` (une semaine) ; l'interface l'appelle à intervalle régulier et s'arrête aux décisions.
 * Fermer le jeu met la partie en pause : rien n'avance hors ligne.
 * Montants en centimes. Chaque mouvement de caisse est une écriture unique ; chaque semaine n'est traitée qu'une fois.
 * Le « hasard » (bulles, écarts entre testeurs) est tiré d'une graine fixe : recharger ne change jamais un résultat.
 */
import {
  ALL_PARTS,
  ARCHS,
  AUDIENCES,
  DEV_COST,
  TUNE,
  TUNES,
  keySlots,
  type Tune,
  EXPECTED,
  FANS_PER_SCORE2,
  FAN,
  LEDGER,
  LEGAL_WARRANTY_YEAR,
  SEASON,
  WARRANTIES,
  type WarrantyYears,
  GAME_VERSION,
  LOCATIONS,
  MONTHS_PER_YEAR,
  OS_BASE_PRICE,
  PHASES,
  PRICES,
  RESEARCH,
  REVIEWERS,
  SALES_CURVE,
  RIVALS_GROWTH,
  STAFF,
  START_CASH,
  START_YEAR,
  UPGRADES,
  FUNDAMENTAL,
  WEEKS_PER_MONTH,
  WEEKS_PER_YEAR,
  slotsOf,
  partFor,
  partsOf,
  nextGenerationYear,
  CORE_SLOT_DEFS,
  SLOT_DEFS,
  type SlotId,
  RESEARCH_FAMILIES,
  styleOf,
  type ArchDef,
  type ArchId,
  type AudienceDef,
  type AudienceId,
  type ComponentDef,
  type StyleDef,
  type LocationDef,
  type LocationId,
  DISCOUNTS,
  type DiscountPct,
  type PriceId,
  type Role,
  type UpgradeEffect,
  MARKET,
} from '../content/hardware';
import { autoLogo, isLogo, type Logo } from '../content/logos';
import { BOURSE } from '../content/finance';
import { FEES, PLATFORM, PLATFORMS, type PlatformFee, type PlatformId } from '../content/platforms';
import { CAREER, INVESTMENTS, MEGAPROJECT_SLOTS, MEGAPROJECTS, MILESTONES, type InvestmentDef, type MegaprojectDef, type MilestoneDef } from '../content/career';
import { CANNIBAL, COMPANIES, LINE, RIVAL, SUB } from '../content/rivals';
import { EVENT_DRAW, EVENT_LIMITS, EVENT_NAMES, FLAW, HISTORIC_EVENTS, type EventKind, type EventTarget } from '../content/events';
import { EXCLUSIVE, STUDIOS, TITLES } from '../content/exclusives';
import { currentExclusive, exclusivePrice, exclusiveSales, exclusiveScore, noOffers, scoreBoost, studioDef, yearlyMargin } from './exclusives';
import { companionSales } from './companion';
import { INK, INKS, type InkId } from '../content/ink';
import { inkDef, inkTotal, inkWeek } from './ink';
import { catalogueTarget, closedPlatforms, nextCatalogue, platformBase, platformDef, platformSales, weeklyCommission } from './platforms';
import { CAMPAIGNS, CLIENTS, CONTRACT, CONTRACT_SIZES, DISTRESS, HYPE, ROUTES, SHOWS, STANDS, TOUR, type CampaignDef, type ContractSize, type StandDef, type StandId } from '../content/business';

// ------------------------------------------------------------------ État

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

const fail = (error: string): Result => ({ ok: false, error });
const done = (state: GameState, message?: string): Result => ({ ok: true, state, message });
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

function clone({ ledger, products, ...state }: GameState): GameState {
  return { ...structuredClone(state), ledger: ledger.slice(), products: products.map(cloneProduct) };
}

// ------------------------------------------------------------------ Outils

const nfInt = new Intl.NumberFormat('fr-FR');
const nfDec = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function eur(cents: number): string {
  const v = cents / 100;
  return `${Number.isInteger(v) ? nfInt.format(v) : nfDec.format(v)} €`;
}

/** Montant de l'en-tête : jamais de centimes, forme courte à partir de 10 M€ (lot 34). */
export function hudEur(cents: number): string {
  if (Math.abs(cents) >= 1_000_000_000) return shortEur(cents);
  return eur(Math.sign(cents) * Math.round(Math.abs(cents) / 100) * 100);
}

export function num(n: number): string {
  return nfInt.format(n);
}

const nfShort = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** Nombre court (lot 28) : tel quel sous le million, puis « 1,85 M » et « 2,5 Md ». */
export function shortNum(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a < 1_000_000) return sign + nfInt.format(Math.round(a));
  if (a < 1_000_000_000) return `${sign}${nfShort.format(a / 1_000_000)}\u00a0M`;
  return `${sign}${nfShort.format(a / 1_000_000_000)}\u00a0Md`;
}

/** Montant court en euros, sans centimes (lot 28) : « 999 999 € », « 1,85 M€ ». */
export function shortEur(cents: number): string {
  const s = shortNum(Math.round(cents / 100));
  return /M|Md$/.test(s) ? `${s}€` : `${s}\u00a0€`;
}

/** Semaine absolue (1, 2, …) → année, mois et semaine du mois. */
export function dateOf(week: number): { year: number; month: number; week: number } {
  const w = week - 1;
  return { year: Math.floor(w / WEEKS_PER_YEAR) + 1, month: (Math.floor(w / WEEKS_PER_MONTH) % MONTHS_PER_YEAR) + 1, week: (w % WEEKS_PER_MONTH) + 1 };
}

export function dateLabel(week: number, startYear = START_YEAR): string {
  const d = dateOf(week);
  return `${startYear + d.year - 1} · M${d.month} · S${d.week}`;
}

/** Année du calendrier (1970, 1971…) de la partie. */
export function calYear(s: GameState): number {
  return s.startYear + dateOf(s.week).year - 1;
}

/** Technique des meilleurs composants sortis cette année-là (processeur + mémoire + carte mère). */
export function eraTech(year: number): number {
  return CORE_SLOT_DEFS.reduce((a, sl) => a + Math.max(...partsOf(sl, year).filter((c) => c.year <= year).map((c) => c.tech)), 0);
}

/** Composants offerts : ceux qui existent déjà au début de la chronologie. */
function freePart(c: ComponentDef): boolean {
  return c.year <= START_YEAR;
}

/** Nombre pseudo-aléatoire stable dans [0, 1) pour une graine texte. */
export function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function archDef(id: ArchId): ArchDef {
  return ARCHS.find((a) => a.id === id)!;
}

export function audienceDef(id: AudienceId): AudienceDef {
  return AUDIENCES.find((a) => a.id === id)!;
}

function newId(n: GameState, prefix: string): string {
  return `${prefix}${n.nextId++}`;
}

function log(n: GameState, text: string): void {
  n.journal.push({ week: n.week, text });
  if (n.journal.length > 200) n.journal.splice(0, n.journal.length - 200);
}

function post(n: GameState, id: string, amount: number, kind: LedgerEntry['kind'], label: string): void {
  if (n.ledger.some((e) => e.id === id)) return;
  n.ledger.push({ id, week: n.week, amount, kind, label });
  n.cash += amount;
}

const WEEKLY_ENTRY = /^(?:(.+):w(\d+):(vente|fab)|w(\d+):(charges|salaires|entretien|logistique|chantier-[a-z-]+)|(filiales|brevets|plateformes|encre):(\d+))$/;
const ARCHIVE_LABEL: Record<string, string> = {
  charges: 'Loyers',
  salaires: 'Salaires',
  entretien: 'Entretien',
  logistique: 'Logistique',
  filiales: 'Filiales',
  brevets: 'Brevets',
  plateformes: 'Commissions',
  encre: 'Encre',
};

/** Identifiant d'archive d'une écriture hebdomadaire antérieure à `cut`, ou null si elle reste détaillée. */
function archiveKey(e: LedgerEntry, cut: number): string | null {
  const m = WEEKLY_ENTRY.exec(e.id);
  if (!m) return null;
  const week = Number(m[2] ?? m[4] ?? m[7]);
  if (week >= cut) return null;
  return m[1] !== undefined ? `${m[1]}:archive:${m[3]}` : `archive:${m[5] ?? m[6]}`;
}

/**
 * Regroupe les écritures hebdomadaires de plus de LEDGER.keep semaines (lot 34) :
 * une archive par produit (ventes, fabrication) et par type de charge ou de recette.
 * La trésorerie et les statistiques récentes ne changent pas. Mute `n` (déjà cloné).
 */
export function archiveLedger(n: GameState): void {
  const cut = n.week - LEDGER.keep;
  if (cut <= n.ledgerCut) return;
  const totals = new Map<string, { amount: number; kind: LedgerEntry['kind'] }>();
  const rest: LedgerEntry[] = [];
  for (const e of n.ledger) {
    const key = e.id.includes(':archive:') || e.id.startsWith('archive:') ? e.id : archiveKey(e, cut);
    if (key === null) {
      rest.push(e);
      continue;
    }
    const t = totals.get(key) ?? { amount: 0, kind: e.kind };
    t.amount += e.amount;
    totals.set(key, t);
  }
  const names = new Map(n.products.map((p) => [p.id, p.name]));
  const archives: LedgerEntry[] = [];
  for (const [id, t] of totals) {
    if (t.amount === 0) continue;
    const [owner, , what] = id.split(':');
    const type = id.slice(8);
    const label = owner === 'archive' ? `${ARCHIVE_LABEL[type] ?? `Chantier · ${megaprojectDef(type.replace(/^chantier-/, ''))?.label ?? type}`} (archives)` : `${what === 'vente' ? 'Ventes' : 'Fabrication'} · ${names.get(owner) ?? owner} (archives)`;
    archives.push({ id, week: cut - 1, amount: t.amount, kind: t.kind, label });
  }
  n.ledger = [...archives, ...rest];
  n.ledgerCut = cut;
}

function inbox(n: GameState, kind: InboxItem['kind'], ref: string | null, title: string, lines: string[] = []): void {
  n.inbox.push({ id: newId(n, 'i'), kind, ref, title, lines });
}

function getP(n: GameState, id: string): Product {
  return n.products.find((p) => p.id === id)!;
}

// ------------------------------------------------------------------ Création

export const OPENING_MESSAGE = `En ${START_YEAR}, tu ouvres ton atelier dans un garage avec ${eur(START_CASH)}. Ton premier objectif est de concevoir une calculatrice.`;

export function createGame(name = 'Mon entreprise', logo: Logo | null = null): GameState {
  const n: GameState = {
    version: GAME_VERSION,
    companyName: name,
    logo,
    week: 1,
    cash: START_CASH,
    fans: 0,
    products: [],
    ledger: [],
    ledgerCut: 1,
    inbox: [],
    journal: [],
    weeks: [],
    best: 0,
    known: [],
    archs: ARCHS.filter((a) => a.research === 0 && a.fans === 0 && a.location === 'garage' && a.year <= START_YEAR).map((a) => a.id),
    nextId: 1,
    location: 'garage',
    staff: [],
    hires: 0,
    seen: [],
    rp: 0,
    researched: [],
    startYear: START_YEAR,
    contracts: [],
    shows: [],
    rivals: [],
    milestones: [],
    investments: [],
    megaprojects: [],
    bourse: null,
    platforms: closedPlatforms(),
    exclusives: [],
    exclusiveOffers: noOffers(),
    bought: {},
    events: [],
    subsidiaries: [],
    routes: [],
    lastEventYear: START_YEAR - 1,
  };
  refreshOffers(n);
  for (let w = 1; w <= RIVAL.notice; w++) drawRivals(n, w);
  log(n, OPENING_MESSAGE);
  return n;
}

// ------------------------------------------------------------------ Lectures

const DEV: ProductStatus[] = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'];

/** Premier produit en cours de développement. */
export function devProduct(s: GameState): Product | null {
  return s.products.find((p) => DEV.includes(p.status)) ?? null;
}

/** Produits en cours de développement (deux possibles à l'usine). */
export function devProducts(s: GameState): Product[] {
  return s.products.filter((p) => DEV.includes(p.status));
}

export function locationDef(id: LocationId): LocationDef {
  return LOCATIONS.find((l) => l.id === id)!;
}

/** Lieu suivant (null à l'usine). */
/** Rang d'un lieu (garage 0, atelier 1, usine 2, campus 3) : « au moins l'usine » vaut aussi pour le campus. */
export function locIndex(id: LocationId): number {
  return LOCATIONS.findIndex((l) => l.id === id);
}

/** « Il faut l’usine. », « Il faut le campus. » : article élidé devant une voyelle. */
export function needLocation(id: LocationId): string {
  const l = locationDef(id).label.toLowerCase();
  return /^[aeiouyhéè]/.test(l) ? `Il faut l’${l}.` : `Il faut le ${l}.`;
}

export function nextLocation(s: GameState): LocationDef | null {
  const i = LOCATIONS.findIndex((l) => l.id === s.location);
  return LOCATIONS[i + 1] ?? null;
}

/** Ce qui manque pour déménager (null si possible). */
export function moveLock(s: GameState, loc: LocationDef): string | null {
  if (loc.year && calYear(s) < loc.year) return `Disponible en ${loc.year}.`;
  const miss: string[] = [];
  if (s.fans < loc.fans) miss.push(`${num(loc.fans - s.fans)} fans`);
  if (s.cash < loc.price) miss.push(eur(loc.price - s.cash));
  return miss.length ? `Il manque ${miss.join(' et ')}.` : null;
}

/** Charges de la semaine : loyer du lieu et salaires. */
export function weeklyCosts(s: GameState): { rent: number; salaries: number } {
  return { rent: locationDef(s.location).rent, salaries: s.staff.reduce((a, e) => a + e.salary, 0) };
}

/** Points d'équipe par semaine (avant l'effet de la phase), partagés entre les produits en cours. */
export function staffPoints(s: GameState): { tech: number; design: number } {
  return { tech: s.staff.reduce((a, e) => a + e.tech, 0), design: s.staff.reduce((a, e) => a + e.design, 0) };
}

/** Candidats du moment : tirés d'une graine (semaine, embauches) ; recharger ne les change pas. */
export type Candidate = Omit<Employee, 'id' | 'hiredWeek' | 'trained'>;

/** Candidats du moment pour un rôle : tirés d'une graine (semaine, embauches) ; recharger ne les change pas. */
export function candidates(s: GameState, role: Role = 'ingenieur'): Candidate[] {
  const year = dateOf(s.week).year;
  const used = new Set(s.staff.map((e) => e.name));
  const pool = STAFF.names.filter((x) => !used.has(x));
  const tag = role === 'ingenieur' ? '' : `${role}:`;
  return Array.from({ length: STAFF.candidates }, (_, i) => {
    const r = (k: string) => seeded(`cand:${tag}${s.week}:${s.hires}:${i}:${k}`);
    const total = Math.round(STAFF.base + STAFF.perYear * (year - 1)) + Math.floor(r('t') * (STAFF.spread + 1));
    const salary = Math.round((total * STAFF.salaryPerPoint * (0.85 + 0.3 * r('p'))) / 100) * 100;
    const name = pool.length ? pool[Math.floor(r('n') * pool.length)] : `Recrue ${s.hires + i + 1}`;
    if (role === 'chercheur') return { name, role, tech: 0, design: 0, research: total, salary };
    const share = 0.2 + 0.6 * r('s');
    const tech = Math.round(total * share);
    return { name, role, tech, design: total - tech, research: 0, salary };
  });
}

// ------------------------------------------------------------------ Recherche

/** Somme des effets des améliorations recherchées (0,15 = +15 %). */
export function bonus(s: GameState, effect: UpgradeEffect): number {
  const fond = effect === 'dev' ? FUNDAMENTAL.step * fundamentalLevel(s) : 0;
  const up = fond + UPGRADES.filter((u) => u.effect === effect && !u.target && s.researched.includes(`up:${u.id}`)).reduce((a, u) => a + u.value, 0);
  const inv = INVESTMENTS.filter((i) => i.effect === effect && s.investments.includes(i.id)).reduce((a, i) => a + i.value, 0);
  return up + inv + megaprojectBonus(s, effect);
}

// ------------------------------------------------------------------ Grands chantiers (lot 36)

export function megaprojectDef(id: string): MegaprojectDef | undefined {
  return MEGAPROJECTS.find((d) => d.id === id);
}

/** Chantiers terminés. */
export function megaprojectsDone(s: GameState): string[] {
  return s.megaprojects.filter((m) => m.status === 'done').map((m) => m.id);
}

function megaprojectBonus(s: GameState, effect: UpgradeEffect): number {
  let v = 0;
  for (const id of megaprojectsDone(s)) for (const e of megaprojectDef(id)?.effects ?? []) if (e.effect === effect) v += e.value;
  return v;
}

/** Versement de la semaine : coût / durée arrondi au-dessus ; le dernier solde le reste. */
export function megaprojectInstallment(def: MegaprojectDef, paid: number): number {
  return Math.min(Math.ceil(def.cost / def.weeks), def.cost - paid);
}

export function megaprojectLock(s: GameState, def: MegaprojectDef): string | null {
  if (s.megaprojects.some((m) => m.id === def.id)) return 'Déjà lancé.';
  if (calYear(s) < def.year) return `Disponible en ${def.year}.`;
  if (locIndex(s.location) < locIndex(def.location)) return needLocation(def.location);
  if (s.megaprojects.filter((m) => m.status !== 'done').length >= MEGAPROJECT_SLOTS) return `Déjà ${MEGAPROJECT_SLOTS} chantiers en cours.`;
  return null;
}

export function startMegaproject(s: GameState, id: string): Result {
  const def = megaprojectDef(id);
  if (!def) return fail('Chantier inconnu.');
  const lock = megaprojectLock(s, def);
  if (lock) return fail(lock);
  const n = clone(s);
  n.megaprojects.push({ id, paid: 0, status: 'building' });
  log(n, `Chantier lancé : ${def.label} (${shortEur(def.cost)} sur ${def.weeks} semaines).`);
  return done(n, `${def.label} : chantier lancé. ${shortEur(megaprojectInstallment(def, 0))} par semaine.`);
}

export function pauseMegaproject(s: GameState, id: string): Result {
  const i = s.megaprojects.findIndex((m) => m.id === id && m.status === 'building');
  if (i < 0) return fail('Ce chantier n’est pas en construction.');
  const n = clone(s);
  n.megaprojects[i] = { ...n.megaprojects[i], status: 'paused' };
  return done(n);
}

export function resumeMegaproject(s: GameState, id: string): Result {
  const i = s.megaprojects.findIndex((m) => m.id === id && m.status === 'paused');
  if (i < 0) return fail('Ce chantier n’est pas en pause.');
  const n = clone(s);
  n.megaprojects[i] = { ...n.megaprojects[i], status: 'building' };
  return done(n);
}

// ------------------------------------------------------------------ Bourse (lot 40)

/** Chiffre d'affaires des 48 dernières semaines : toutes les recettes du grand livre. */
export function revenue12(s: GameState): number {
  return s.ledger.filter((e) => e.kind === 'vente' && e.week >= s.week - WEEKS_PER_YEAR && e.week < s.week).reduce((a, e) => a + e.amount, 0);
}

/** Capitalisation au cours donné (centièmes de point). */
export function capitalisation(s: GameState, price: number): number {
  return Math.round((BOURSE.multiple * revenue12(s) * price) / BOURSE.startPrice);
}

export function ipoLock(s: GameState): string | null {
  if (s.bourse) return s.bourse.listed ? 'Déjà en bourse.' : 'Tu as déjà quitté la bourse.';
  if (calYear(s) < BOURSE.year) return `Disponible en ${BOURSE.year}.`;
  if (locIndex(s.location) < locIndex('usine')) return needLocation('usine');
  const r = revenue12(s);
  if (r < BOURSE.minRevenue) return `Il faut ${shortEur(BOURSE.minRevenue)} de chiffre d’affaires sur 12 mois (${shortEur(r)} aujourd’hui).`;
  return null;
}

export function goPublic(s: GameState): Result {
  const lock = ipoLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const raised = Math.round((capitalisation(n, BOURSE.startPrice) * BOURSE.ipoShare) / 100);
  post(n, 'bourse:entree', raised, 'investissement', 'Entrée en bourse');
  n.bourse = { listed: true, stake: 100 - BOURSE.ipoShare, price: BOURSE.startPrice, target: Math.round(revenue12(n) * (1 + BOURSE.growth)), blocked: false, lastRaise: calYear(n), history: [] };
  log(n, `Entrée en bourse : ${BOURSE.ipoShare} % du capital vendus pour ${shortEur(raised)}.`);
  return done(n, `Entrée en bourse : ${shortEur(raised)} levés. Objectif des actionnaires : ${shortEur(n.bourse.target)} de chiffre d’affaires sur l’année.`);
}

export function raiseLock(s: GameState): string | null {
  const b = s.bourse;
  if (!b?.listed) return 'Il faut être en bourse.';
  if (b.blocked) return 'Les actionnaires attendent un objectif atteint.';
  if (b.stake - BOURSE.raiseShare < BOURSE.minStake) return `Tu dois garder au moins ${BOURSE.minStake} % du capital.`;
  if (b.lastRaise !== null && calYear(s) - b.lastRaise < BOURSE.raiseEvery) return `Prochaine levée en ${b.lastRaise + BOURSE.raiseEvery}.`;
  return null;
}

export function raiseCapital(s: GameState): Result {
  const lock = raiseLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const b = n.bourse!;
  const raised = Math.round((capitalisation(n, b.price) * BOURSE.raiseShare) / 100);
  post(n, `bourse:levee:${calYear(n)}`, raised, 'investissement', 'Levée de fonds');
  n.bourse = { ...b, stake: b.stake - BOURSE.raiseShare, lastRaise: calYear(n) };
  log(n, `Levée de fonds : ${BOURSE.raiseShare} % du capital pour ${shortEur(raised)}.`);
  return done(n, `Levée de fonds : ${shortEur(raised)}.`);
}

/** Prix d'un rachat de `pct` % du capital : cours du moment + prime. */
export function buyBackCost(s: GameState, pct: number): number {
  return s.bourse ? Math.round(((capitalisation(s, s.bourse.price) * pct) / 100) * (1 + BOURSE.buybackPremium)) : 0;
}

export function buyBack(s: GameState, pct: number): Result {
  const b = s.bourse;
  if (!b?.listed) return fail('Il faut être en bourse.');
  if (!Number.isInteger(pct) || pct <= 0 || b.stake + pct > 100) return fail('Part à racheter invalide.');
  const cost = buyBackCost(s, pct);
  if (s.cash < cost) return fail(`Il manque ${shortEur(cost - s.cash)}.`);
  const n = clone(s);
  // Identifiant unique : deux rachats dans la même semaine (avec une levée entre eux) restent deux écritures.
  post(n, newId(n, `bourse:rachat:${n.week}:`), -cost, 'investissement', 'Rachat d’actions');
  const stake = b.stake + pct;
  n.bourse = { ...b, stake, listed: stake < 100 };
  log(n, stake < 100 ? `Rachat de ${pct} % du capital pour ${shortEur(cost)}.` : `Rachat complet pour ${shortEur(cost)} : l’entreprise quitte la bourse.`);
  return done(n, stake < 100 ? `Rachat de ${pct} % du capital.` : 'L’entreprise quitte la bourse : plus d’objectifs à tenir.');
}

/** Bilan annuel face aux actionnaires (pression douce : jamais de fin de partie). */
function reviewBourse(n: GameState): void {
  const b = n.bourse;
  if (!b?.listed) return;
  const revenue = revenue12(n);
  const met = revenue >= b.target;
  const base = b.target / (1 + BOURSE.growth);
  const growth = base > 0 ? revenue / base - 1 : 0;
  const factor = met ? Math.min(BOURSE.maxRise, Math.max(1, 1 + BOURSE.gain * (growth - BOURSE.growth))) : BOURSE.missPrice;
  const price = Math.max(1, Math.round(b.price * factor));
  const year = calYear(n) - 1;
  let lost = 0;
  if (!met) {
    lost = Math.round(n.fans * BOURSE.missFans);
    n.fans -= lost;
  }
  n.bourse = { ...b, price, blocked: !met, target: Math.round(revenue * (1 + BOURSE.growth)), history: [...b.history, { year, revenue, target: b.target, met, price }] };
  inbox(n, 'event', 'bourse', met ? `Bourse : objectif ${year} atteint` : `Bourse : objectif ${year} raté`, [
    `Chiffre d’affaires : ${shortEur(revenue)} pour un objectif de ${shortEur(b.target)}.`,
    met ? `Le cours monte à ${(price / 100).toLocaleString('fr-FR')} points.` : `Le cours baisse à ${(price / 100).toLocaleString('fr-FR')} points, −${num(lost)} fans, levées bloquées jusqu’au prochain objectif atteint.`,
  ]);
}

/** Raison qui empêche de changer la commission d'une plateforme, ou null. */
export function platformFeeLock(s: GameState, id: PlatformId): string | null {
  const p = s.platforms[id];
  if (p.openWeek === null) return `La plateforme ${platformDef(id).label} est fermée : elle ouvre ${platformDef(id).need}.`;
  if (p.feeWeek !== null && s.week < p.feeWeek + PLATFORM.every) return `Prochain changement possible : ${dateLabel(p.feeWeek + PLATFORM.every, s.startYear)}.`;
  return null;
}

export function setPlatformFee(s: GameState, id: PlatformId, fee: PlatformFee): Result {
  const lock = platformFeeLock(s, id);
  if (lock) return fail(lock);
  if (!FEES.includes(fee)) return fail('Commission inconnue.');
  if (s.platforms[id].fee === fee) return fail(`La commission est déjà à ${fee} %.`);
  const n = clone(s);
  n.platforms[id] = { ...n.platforms[id], fee, feeWeek: n.week };
  log(n, `Plateforme ${platformDef(id).label} : commission à ${fee} %.`);
  return done(n, `Commission de la plateforme ${platformDef(id).label} : ${fee} %.`);
}

/** Semaine des plateformes : ouverture, commission sur le catalogue du début de semaine, puis catalogue suivant. */
function advancePlatforms(n: GameState): void {
  const year = calYear(n);
  let total = 0;
  for (const def of PLATFORMS) {
    const p = n.platforms[def.id];
    if (p.openWeek === null) {
      if (year < def.year || !n.products.some((x) => def.base.includes(x.arch) && (x.status === 'market' || x.status === 'retired'))) continue;
      p.openWeek = n.week;
      const title = `Plateforme ${def.label} ouverte`;
      inbox(n, 'event', `plateforme:${def.id}`, title, [`D’autres studios vendent sur tes appareils : tu touches ${p.fee} % de commission.`, 'Règle la commission dans l’onglet Marché.']);
      log(n, `${title} : commission à ${p.fee} %.`);
    }
    const base = platformBase(n, def.id);
    total += weeklyCommission(base, p.catalogue, p.fee);
    p.catalogue = nextCatalogue(p.catalogue, catalogueTarget(def, base, p.fee));
  }
  if (total > 0) post(n, `plateformes:${n.week}`, total, 'vente', 'Commissions');
}

/** Raison qui empêche de signer l'offre en attente d'une plateforme, ou null. */
export function signLock(s: GameState, id: PlatformId): string | null {
  const offer = s.exclusiveOffers[id];
  if (!offer) return 'Cette offre n’est plus disponible.';
  const current = currentExclusive(s, id);
  if (current) return `« ${current.title} » est déjà ton exclusivité sur cette plateforme.`;
  if (s.cash < offer.price) return `Il manque ${eur(offer.price - s.cash)}.`;
  return null;
}

/** Signe l'offre `offerId` : un clic sur une offre remplacée entre-temps ne paie rien. */
export function signExclusive(s: GameState, id: PlatformId, offerId: string): Result {
  const offer = s.exclusiveOffers[id];
  if (offer?.id !== offerId) return fail('Cette offre n’est plus disponible.');
  const lock = signLock(s, id);
  if (lock) return fail(lock);
  const n = clone(s);
  const releaseWeek = n.week + EXCLUSIVE.delay;
  n.exclusives.push({ id: offer.id, platform: id, studio: offer.studio, title: offer.title, price: offer.price, signedWeek: n.week, releaseWeek, endWeek: releaseWeek + EXCLUSIVE.weeks, score: null, gain: 0 });
  n.exclusiveOffers[id] = null;
  dropExclusiveNews(n, id);
  post(n, `exclu:${offer.id}`, -offer.price, 'investissement', `Exclusivité · ${offer.title}`);
  log(n, `Exclusivité signée : « ${offer.title} » (${studioDef(offer.studio).name}), sortie ${dateLabel(releaseWeek, n.startYear)}.`);
  return done(n, `« ${offer.title} » sera ton exclusivité. Sortie : ${dateLabel(releaseWeek, n.startYear)}.`);
}

export function passExclusive(s: GameState, id: PlatformId, offerId: string): Result {
  const offer = s.exclusiveOffers[id];
  if (offer?.id !== offerId) return fail('Cette offre n’est plus disponible.');
  const n = clone(s);
  n.exclusiveOffers[id] = null;
  dropExclusiveNews(n, id);
  log(n, `« ${offer.title} » part chez un concurrent.`);
  return done(n, `Tu laisses passer « ${offer.title} ».`);
}

/** Une seule actualité d'exclusivité par plateforme : la dernière remplace la précédente. */
function exclusiveNews(n: GameState, id: PlatformId, title: string, lines: string[]): void {
  dropExclusiveNews(n, id);
  inbox(n, 'event', `exclu:${id}`, title, lines);
}

function dropExclusiveNews(n: GameState, id: PlatformId): void {
  n.inbox = n.inbox.filter((i) => i.ref !== `exclu:${id}`);
}

/** Début de semaine des exclusivités : sorties, fins, offres expirées, puis nouvelles offres. */
function advanceExclusives(n: GameState): void {
  for (const x of n.exclusives) {
    if (x.score === null && n.week >= x.releaseWeek) {
      const studio = studioDef(x.studio);
      x.score = exclusiveScore(x.id, studio.stars, seeded);
      const fans = x.score >= EXCLUSIVE.hit ? Math.round(n.fans * EXCLUSIVE.fans) : 0;
      n.fans += fans;
      const note = x.score.toLocaleString('fr-FR');
      const lines = [`Ventes de tes ${platformDef(x.platform).helps} : +${(100 * scoreBoost(x.score)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % jusqu’en ${dateLabel(x.endWeek, n.startYear)}.`];
      if (fans) lines.push(`+${num(fans)} fans.`);
      exclusiveNews(n, x.platform, `« ${x.title} » est noté ${note}/10`, lines);
      log(n, `« ${x.title} », ton exclusivité, sort avec la note de ${note}/10.`);
    } else if (x.endWeek === n.week) {
      const text = `Elle a rapporté ${shortEur(x.gain)} pour ${shortEur(x.price)} payés.`;
      exclusiveNews(n, x.platform, `Fin de l’exclusivité « ${x.title} »`, [text]);
      log(n, `Fin de l’exclusivité « ${x.title} ». ${text}`);
    }
  }
  for (const def of PLATFORMS) {
    const offer = n.exclusiveOffers[def.id];
    if (offer && n.week >= offer.week + EXCLUSIVE.offerWeeks) {
      n.exclusiveOffers[def.id] = null;
      dropExclusiveNews(n, def.id);
      log(n, `« ${offer.title} » part chez un concurrent.`);
    }
    const { openWeek } = n.platforms[def.id];
    if (openWeek === null || n.week <= openWeek || (n.week - openWeek) % EXCLUSIVE.every !== 0) continue;
    if (n.exclusiveOffers[def.id] || currentExclusive(n, def.id)) continue;
    const seed = `offre:${def.id}:${n.week}:${n.nextId}`;
    const studio = STUDIOS[Math.floor(seeded(seed) * STUDIOS.length)];
    const price = exclusivePrice(yearlyMargin(n, def.id), studio.stars);
    if (price < EXCLUSIVE.minPrice) continue;
    const used = new Set(n.exclusives.map((x) => x.title));
    const fresh = TITLES[def.id].filter((t) => !used.has(t));
    const titles = fresh.length ? fresh : TITLES[def.id];
    const title = titles[Math.floor(seeded(`${seed}:titre`) * titles.length)];
    n.exclusiveOffers[def.id] = { id: newId(n, 'x'), studio: studio.id, title, price, week: n.week };
    exclusiveNews(n, def.id, `Offre d’exclusivité : « ${title} »`, [`${studio.name} (${studio.stars}/5) demande ${shortEur(price)} pour ta plateforme ${def.label}.`, `Réponds dans l’onglet Marché avant ${EXCLUSIVE.offerWeeks} semaines.`]);
  }
}

/** Versements de la semaine ; sans trésorerie suffisante, le chantier passe en pause (jamais de dette). */
function payMegaprojects(n: GameState): void {
  const fab = fabOf(n);
  n.megaprojects = n.megaprojects.map((m) => {
    const def = megaprojectDef(m.id);
    if (!def || m.status !== 'building') return m;
    const amount = megaprojectInstallment(def, m.paid);
    if (n.cash < amount) {
      inbox(n, 'event', `chantier:${def.id}`, `${def.label} : chantier en pause`, [`Il manque ${shortEur(amount - n.cash)} pour le versement de la semaine.`, 'Reprends-le depuis l’onglet Carrière du bureau.']);
      return { ...m, status: 'paused' };
    }
    post(n, `w${n.week}:chantier-${def.id}`, -amount, 'investissement', `Chantier · ${def.label}`);
    const paid = m.paid + amount;
    if (paid < def.cost) return { ...m, paid };
    if (def.fans) n.fans += def.fans;
    log(n, `Chantier terminé : ${def.label}.`);
    inbox(n, 'event', `chantier:${def.id}`, `${def.label} : chantier terminé`, [def.blurb]);
    return { ...m, paid, status: 'done' };
  });
  // Une fonderie terminée baisse aussi le coût des produits déjà en vente.
  rescaleFab(n, fab);
}

/** Somme des améliorations recherchées qui visent un public ou une catégorie (lot 23). */
export function bonusFor(s: GameState, effect: UpgradeEffect, target: string): number {
  return UPGRADES.filter((u) => u.effect === effect && u.target === target && s.researched.includes(`up:${u.id}`)).reduce((a, u) => a + u.value, 0);
}

/** Bonus de Technique par type de composant (lot 30). */
export function slotTechOf(s: GameState): (slot: string) => number {
  return (slot) => bonusFor(s, 'slotTech', slot);
}

/** Baisse du coût par unité par type de composant (lot 30, valeur négative). */
export function slotCostOf(s: GameState): (slot: string) => number {
  return (slot) => bonusFor(s, 'slotCost', slot);
}

/** Multiplicateur de fabrication : lieu (usine) et améliorations. */
export function fabOf(s: GameState): number {
  return locationDef(s.location).fab * (1 + bonus(s, 'fab'));
}

/** Points de recherche attendus cette semaine : développement en cours, contrats et chercheurs. */
export function researchPerWeek(s: GameState): { dev: number; staff: number; contracts: number } {
  const dev = devProducts(s)
    .filter((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions')
    .reduce((a, p) => a + Math.round(RESEARCH.dev[phaseIndex(p)] * (1 + bonus(s, 'rp'))), 0);
  const staff = Math.round(s.staff.reduce((a, e) => a + e.research, 0) * RESEARCH.perStat * (1 + bonus(s, 'rp')));
  return { dev, contracts: activeContracts(s).length * CONTRACT.research, staff };
}

export type ResearchKind = 'arch' | 'part' | 'upgrade';

export interface ResearchItem {
  id: string;
  kind: ResearchKind;
  label: string;
  blurb: string;
  /** Emplacement du composant (Processeur, Noyau…) ; vide sinon. */
  group: string;
  cost: number;
  state: 'done' | 'ready' | 'locked';
  lock: string | null;
  /** Année de sortie (composants). */
  year?: number;
  /** Famille du composant (cpu, storage…) pour l'arbre. */
  slot?: string;
  /** Recherche à faire avant (composant précédent de la famille). */
  requires?: string;
}

export function partCost(c: ComponentDef): number {
  return Math.round(c.tech * RESEARCH.partFactor);
}

/** Toutes les recherches, avec leur état pour cette partie. */
export function researchItems(s: GameState): ResearchItem[] {
  const year = calYear(s);
  const next = nextPartYear(s);
  const order = LOCATIONS.map((l) => l.id);
  const items: ResearchItem[] = [];
  for (const a of ARCHS.filter((x) => x.research > 0)) {
    const lock =
      year < a.year
        ? `Apparaît en ${a.year}.`
        : order.indexOf(s.location) < order.indexOf(a.location)
          ? needLocation(a.location)
          : s.fans < a.fans
            ? `Il faut ${num(a.fans)} fans.`
            : null;
    const doneA = s.archs.includes(a.id);
    items.push({ id: `arch:${a.id}`, kind: 'arch', label: a.label, blurb: a.blurb, group: '', cost: a.research, state: doneA ? 'done' : lock ? 'locked' : 'ready', lock: doneA ? null : lock });
  }
  for (const sl of RESEARCH_FAMILIES) {
    let prev: ComponentDef | null = null;
    // Générations sorties et la prochaine, jamais la suite sans fin (lot 62).
    for (const c of partsOf(sl, next).filter((x) => !freePart(x))) {
      const id = `part:${c.id}`;
      const doneP = s.researched.includes(id);
      const req = prev ? `part:${prev.id}` : undefined;
      const lock = c.year > year ? `Sort en ${c.year}.` : req && !s.researched.includes(req) ? `Il faut d’abord : ${prev!.label}.` : null;
      items.push({ id, kind: 'part', label: c.label, blurb: `${sl.label} · ${c.year} · Technique ${c.tech}`, group: sl.label, slot: sl.id, requires: req, cost: partCost(c), state: doneP ? 'done' : lock ? 'locked' : 'ready', lock: doneP ? null : lock, year: c.year });
      prev = c;
    }
  }
  // Améliorations sans date d'abord, puis technologies datées par année.
  for (const u of [...UPGRADES].sort((a, b) => (a.year ?? 0) - (b.year ?? 0))) {
    const id = `up:${u.id}`;
    const doneU = s.researched.includes(id);
    const req = u.requires ? UPGRADES.find((x) => x.id === u.requires)! : null;
    const lock = u.year && year < u.year ? `Disponible en ${u.year}.` : req && !s.researched.includes(`up:${req.id}`) ? `Après « ${req.label} ».` : null;
    const blurb = u.year ? `${u.year} · ${u.blurb}` : u.blurb;
    items.push({ id, kind: 'upgrade', label: u.label, blurb, group: '', cost: u.cost, state: doneU ? 'done' : lock ? 'locked' : 'ready', lock: doneU ? null : lock, year: u.year });
  }
  const level = fundamentalLevel(s);
  const fondLock = year < FUNDAMENTAL.year ? `Disponible en ${FUNDAMENTAL.year}.` : null;
  items.push({
    id: `fond:${level + 1}`,
    kind: 'upgrade',
    label: `Recherche fondamentale (niveau ${level + 1})`,
    blurb: `Sans fin : chaque niveau donne développement +${Math.round(FUNDAMENTAL.step * 100)} %. Acquis : +${Math.round(FUNDAMENTAL.step * 100 * level)} %.`,
    group: '',
    cost: fundamentalCost(level + 1),
    state: fondLock ? 'locked' : 'ready',
    lock: fondLock,
  });
  return items;
}

/** Niveau de recherche fondamentale atteint : nombre d'entrées `fond:N` recherchées. */
export function fundamentalLevel(s: GameState): number {
  return s.researched.filter((x) => x.startsWith('fond:')).length;
}

/** Coût du niveau `level` (1, 2, …) de la recherche fondamentale. */
export function fundamentalCost(level: number): number {
  return Math.round((FUNDAMENTAL.base * FUNDAMENTAL.growth ** (level - 1)) / 10) * 10;
}

/** Identifiants de recherche écrits d'avance ; les générations dépendent de l'année (voir `knownResearch`). */
export const RESEARCH_IDS: string[] = [
  ...ARCHS.filter((a) => a.research > 0).map((a) => `arch:${a.id}`),
  ...ALL_PARTS.filter((c) => !freePart(c)).map((c) => `part:${c.id}`),
  ...UPGRADES.map((u) => `up:${u.id}`),
];

/** Recherche connue à cette année-là : écrite d'avance, ou génération déjà sortie (validation des sauvegardes). */
export function knownResearch(id: string, year: number): boolean {
  if (RESEARCH_IDS.includes(id)) return true;
  if (!id.startsWith('part:')) return false;
  const c = RESEARCH_FAMILIES.map((sl) => partFor(sl, id.slice(5), year)).find(Boolean);
  return !!c && !freePart(c);
}

export function research(s: GameState, id: string): Result {
  const it = researchItems(s).find((x) => x.id === id);
  if (!it) return fail('Recherche inconnue.');
  if (it.state === 'done') return fail('Déjà recherché.');
  if (it.lock) return fail(it.lock);
  if (s.rp < it.cost) return fail(`Il manque ${num(it.cost - s.rp)} points de recherche.`);
  const n = clone(s);
  n.rp -= it.cost;
  // Lot 30 : une baisse de coût par type de composant s'applique aussi aux produits déjà en vente (l'historique ne bouge pas).
  const cutsCost = UPGRADES.find((u) => `up:${u.id}` === id)?.effect === 'slotCost';
  const before = new Map(cutsCost ? n.products.filter((p) => p.status === 'market').map((p) => [p.id, unitCostOf(p, 1, slotCostOf(n))]) : []);
  n.researched.push(id);
  for (const p of n.products) {
    const from = before.get(p.id);
    if (from) p.unitCost = Math.round((p.unitCost * unitCostOf(p, 1, slotCostOf(n))) / from);
  }
  if (it.kind === 'arch') {
    const aid = id.slice(5) as ArchId;
    if (!n.archs.includes(aid)) n.archs.push(aid);
  }
  log(n, `Recherche terminée : ${it.label}.`);
  checkMilestones(n);
  return done(n, `Recherche terminée : ${it.label}.`);
}

/** Logo affiché : celui choisi, sinon celui tiré du nom. */
export const logoOf = (s: Pick<GameState, 'logo' | 'companyName'>): Logo => s.logo ?? autoLogo(s.companyName);

/** Nom et logo de l'entreprise : gratuits, à tout moment. `logo` nul : tiré du nom. */
export function setIdentity(s: GameState, name: string, logo: Logo | null): Result {
  const v = name.trim();
  if (!v || v.length > 30 || /[\r\n]/.test(v)) return fail('Le nom doit faire 1 à 30 caractères.');
  if (logo && !isLogo(logo)) return fail('Ce logo n’existe pas.');
  const n = clone(s);
  n.companyName = v;
  n.logo = logo && { shape: logo.shape, color: logo.color };
  const renamed = v !== s.companyName;
  const redrawn = s.logo?.shape !== logo?.shape || s.logo?.color !== logo?.color;
  if (!renamed && !redrawn) return done(n);
  // Revenir au logo automatique en changeant de nom n'annonce que le nom.
  const text = !renamed ? `${v} a un nouveau logo.` : `L’entreprise s’appelle désormais ${v}${redrawn && logo ? ', avec un nouveau logo' : ''}.`;
  log(n, text);
  return done(n, text);
}

export type TrainStat = 'tech' | 'design' | 'research';

export function trainCost(e: Employee): number {
  return STAFF.train.base + STAFF.train.step * e.trained;
}

/** Formation : +2 sur une stat, payée en points de recherche ; le salaire suit. */
export function train(s: GameState, eid: string, stat: TrainStat): Result {
  const e0 = s.staff.find((x) => x.id === eid);
  if (!e0) return fail('Employé inconnu.');
  if ((e0.role === 'chercheur') !== (stat === 'research')) return fail(e0.role === 'chercheur' ? 'Un chercheur se forme en Recherche.' : 'Un ingénieur se forme en Technique ou en Design.');
  const cost = trainCost(e0);
  if (s.rp < cost) return fail(`Il manque ${num(cost - s.rp)} points de recherche.`);
  const n = clone(s);
  const e = n.staff.find((x) => x.id === eid)!;
  e[stat] += STAFF.train.gain;
  e.trained += 1;
  e.salary += STAFF.train.gain * STAFF.salaryPerPoint;
  n.rp -= cost;
  const name = stat === 'tech' ? 'Technique' : stat === 'design' ? 'Design' : 'Recherche';
  log(n, `${e.name} suit une formation : ${name} +${STAFF.train.gain}.`);
  return done(n, `${e.name} : ${name} +${STAFF.train.gain}.`);
}

/** Semaines d'une phase pour ce produit (grands projets plus longs). */
export function phaseWeeks(p: Product, phase: number): number {
  return Math.round(PHASES[phase].weeks * archDef(p.arch).weeksMult);
}

export function phaseIndex(p: Product): number {
  return p.status === 'conception' || p.status === 'needHardware' ? 0 : p.status === 'prototype' || p.status === 'needStyle' ? 1 : 2;
}

/** Une décision attend le joueur : le temps s'arrête, comme aux étapes de développement. */
/** Aucun produit ni contrat lancé : le temps attend le premier projet (lot 35). */
export function firstProjectPending(s: GameState): boolean {
  return s.products.length === 0 && s.contracts.every((c) => c.status === 'offer');
}

export function waitingDecision(s: GameState): boolean {
  return devProducts(s).some((p) => p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review');
}

/** Coût de développement une année donnée, à deux chiffres significatifs (lot 47). */
export function devCostAt(arch: ArchDef, year: number): number {
  const t = Math.min(1, Math.max(0, (year - DEV_COST.from) / (DEV_COST.to - DEV_COST.from)));
  return Number(((arch.devCost * DEV_COST.max ** t) / 100).toPrecision(2)) * 100;
}

/** Coût pour lancer un produit cette année. */
export function launchCost(s: GameState, id: ArchId): number {
  return devCostAt(archDef(id), calYear(s));
}

export function archLock(s: GameState, a: ArchDef): string | null {
  if (s.archs.includes(a.id)) return null;
  if (calYear(s) < a.year) return `Apparaît en ${a.year}.`;
  if (locIndex(s.location) < locIndex(a.location)) return needLocation(a.location);
  if (s.fans < a.fans) return `Il faut ${num(a.fans)} fans.`;
  return `À rechercher : ${num(a.research)} points.`;
}

/** Composants utilisables : sortis cette année ou avant, et recherchés (sauf ceux de 1970). */
export function partsAvailable(s: GameState, arch: ArchId, slot: number): ComponentDef[] {
  const year = calYear(s);
  return partsOf(slotsOf(arch)[slot], year).filter((c) => c.year <= year && (freePart(c) || s.researched.includes(`part:${c.id}`)));
}

/** Prochaine année où sortent de nouveaux composants : ceux écrits d'avance, puis les générations. */
export function nextPartYear(s: GameState): number {
  const year = calYear(s);
  const ys = ALL_PARTS.map((c) => c.year).filter((y) => y > year);
  return ys.length ? Math.min(...ys) : nextGenerationYear(year);
}

/** Composants sortis mais pas encore recherchés, pour un emplacement. */
export function partsToResearch(s: GameState, arch: ArchId, slot: number): ComponentDef[] {
  const year = calYear(s);
  return partsOf(slotsOf(arch)[slot], year).filter((c) => !freePart(c) && c.year <= year && !s.researched.includes(`part:${c.id}`));
}

export function partById(arch: ArchId, slot: number, id: string): ComponentDef | undefined {
  return partFor(slotsOf(arch)[slot], id);
}

/** Affinité affichée : connue après une première sortie sur ce couple, sinon « ? ». */
export function affinityKnown(s: GameState, arch: ArchId, audience: AudienceId): boolean {
  // Lot 23 : une étude de marché révèle les affinités de son public pour tous les produits.
  return s.known.includes(`${arch}:${audience}`) || UPGRADES.some((u) => u.effect === 'audience' && u.target === audience && s.researched.includes(`up:${u.id}`));
}

/**
 * Total attendu par les testeurs pour un projet de taille normale : suit les meilleurs composants sortis,
 * ajoute ce qu'apporte une équipe de l'époque et suit ton meilleur produit (ramené à la taille normale).
 */
export function expectedTotal(s: GameState): number {
  const y = calYear(s);
  const team = Math.min(EXPECTED.teamMax, EXPECTED.team * Math.max(0, y - EXPECTED.teamFrom));
  return Math.max(EXPECTED.perTech * eraTech(y) + team, EXPECTED.record * s.best);
}

/** Points d'une phase selon les choix faits (Technique, Design). */
/** Points prévus par les choix du produit pour une phase (hors équipe), répartis sur ses semaines. */
export function phasePoints(p: Product, phase: number, era = 1, slotTech: (slot: string) => number = () => 0): { tech: number; design: number } {
  const k = archDef(p.arch).weeksMult;
  const scale = (v: { tech: number; design: number }) => ({ tech: Math.round(v.tech * k), design: Math.round(v.design * k) });
  if (phase === 0) return scale({ tech: 12 * era, design: 12 * era });
  if (phase === 1) {
    const parts = p.parts ?? [];
    const ids = slotsOf(p.arch).map((x) => x.id);
    const raw = parts.reduce((a, id, i) => a + (partById(p.arch, i, id)?.tech ?? 0) * TUNE[p.tune?.[i] ?? 'normal'].tech * (1 + slotTech(ids[i] ?? '')), 0);
    // Lot 8 : plus d'emplacements ne donnent pas plus de points, la Technique est ramenée à 3 emplacements.
    const tech = parts.length ? (raw * 3) / parts.length : 0;
    return scale({ tech: Math.round(tech), design: 6 * era });
  }
  const st = styleOf(p.arch);
  const aud = audienceDef(p.audience);
  const shape = st.shapes.find((x) => x.id === p.style?.shape)?.design ?? 0;
  const finish = st.finishes.find((x) => x.id === p.style?.finish)?.design ?? 0;
  const color = p.style && aud.colors.includes(p.style.color) ? 8 : 2;
  const detail = st.details.find((x) => x.id === p.style?.detail)?.design ?? 0;
  return scale({ tech: 6 * era, design: (shape + finish + color + detail) * era });
}

/** Multiplicateur d'époque d'un produit : le style et la conception valent plus quand la technique progresse. */
export function eraOf(s: GameState, p: Product): number {
  return eraTech(s.startYear + dateOf(p.startWeek).year - 1) / eraTech(START_YEAR);
}

/** Coût de fabrication d'une unité ; `fab` = remise de la chaîne de montage (usine). */
export function unitCostOf(p: Product, fab = 1, slotCost: (slot: string) => number = () => 0): number {
  const st = styleOf(p.arch);
  const a = archDef(p.arch);
  const finish = (st.finishes.find((x) => x.id === p.style?.finish)?.cost ?? 0) + (st.details.find((x) => x.id === p.style?.detail)?.cost ?? 0);
  if (a.software) return finish;
  const shape = st.shapes.find((x) => x.id === p.style?.shape)?.cost ?? 0;
  const ids = slotsOf(p.arch).map((x) => x.id);
  const parts = (p.parts ?? []).reduce((a2, id, i) => a2 + (partById(p.arch, i, id)?.cost ?? 0) * TUNE[p.tune?.[i] ?? 'normal'].cost * (1 + slotCost(ids[i] ?? '')), 0) * a.unitMult;
  return Math.round(((parts + shape + finish) * fab) / 100) * 100;
}

/** Coût qui fixe le prix de l'encre : au réglage Normal et sans remise d'usine, comme le prix de vente (lot 68). */
export function inkCostOf(p: Product): number {
  return unitCostOf({ ...p, tune: null });
}

/** Prix de vente : calculé sur le coût sans remise, la remise de l'usine reste en marge. */
export function unitPriceOf(p: Product, price: PriceId): number {
  const m = PRICES.find((x) => x.id === price)!.markup;
  // Lot 27 : le prix suit le coût en réglage Normal ; Perf et Éco changent la marge, pas le prix.
  const raw = archDef(p.arch).software ? (OS_BASE_PRICE * m) / 2 : unitCostOf({ ...p, tune: null }) * m;
  return Math.round(raw / 100) * 100;
}

/** Coût des modules logiciels choisis (payés au développement). */
export function modulesCost(arch: ArchId, parts: string[], tune?: Tune[]): number {
  if (!archDef(arch).software) return 0;
  return Math.round(parts.reduce((a, id, i) => a + (partById(arch, i, id)?.cost ?? 0) * TUNE[tune?.[i] ?? 'normal'].cost, 0) / 100) * 100;
}

/** Vrai si Perf ne peut plus être choisi sur l'emplacement `i` : la limite est déjà atteinte ailleurs (lot 27). */
export function perfBlocked(tune: Tune[], i: number): boolean {
  return tune[i] !== 'perf' && tune.filter((x) => x === 'perf').length >= TUNE.maxPerf;
}

/**
 * Composants montrés dans la fenêtre Composants : les 3 meilleurs disponibles, ceux qu'on peut rechercher
 * tout de suite et ceux de la prochaine sortie ; ceux qui attendent une autre recherche sont masqués (lot 27).
 */
export function partsShown(s: GameState, arch: ArchId, slot: number): ComponentDef[] {
  const year = calYear(s);
  const next = nextPartYear(s);
  const all = partsAvailable(s, arch, slot);
  const best = new Set(all.slice(-3).map((c) => c.id));
  // La décision bloque le temps. Garder les modules gratuits accessibles même sans trésorerie.
  if (archDef(arch).software) for (const c of all) if (c.cost === 0) best.add(c.id);
  const waiting = new Set(researchItems(s).filter((x) => x.state === 'locked' && x.lock?.startsWith('Il faut d’abord')).map((x) => x.id));
  const usable = new Set(all.map((c) => c.id));
  return partsOf(slotsOf(arch)[slot], next).filter((c) => best.has(c.id) || (!usable.has(c.id) && !waiting.has(`part:${c.id}`) && (c.year <= year || c.year === next)));
}

/** Note gagnée ou perdue par le réglage des emplacements clés de la clientèle (lot 27). */
export function tuneReview(p: Product): number {
  const ids = slotsOf(p.arch).map((x) => x.id);
  return keySlots(p.arch, p.audience).reduce((a, id) => {
    const t = p.tune?.[ids.indexOf(id)];
    return a + (t === 'perf' ? TUNE.review : t === 'eco' ? -TUNE.review : 0);
  }, 0);
}

/** Points d'une semaine de phase : part des choix (la dernière semaine prend le reste) plus part de l'équipe. */
function weekPoints(tot: { tech: number; design: number }, weeks: number, week: number, team: { tech: number; design: number }, phase: number, projects: number, devMult: number): { tech: number; design: number } {
  const last = week === weeks - 1;
  const share = (v: number) => (last ? v - Math.floor(v / weeks) * (weeks - 1) : Math.floor(v / weeks));
  const f = STAFF.focus[phase];
  return {
    tech: Math.round((share(tot.tech) + (team.tech * f.tech) / projects) * devMult),
    design: Math.round((share(tot.design) + (team.design * f.design) / projects) * devMult),
  };
}

/** Points que la phase ajoutera au produit si l'équipe et les projets en cours ne changent pas (lot 17). */
export function phaseForecast(s: GameState, p: Product, phase: number): { tech: number; design: number } {
  // Le temps reste suspendu jusqu’au dernier choix simultané. Les produits
  // déjà notés, eux, seront mis en vente avant la reprise de l’horloge.
  const active = devProducts(s).filter((x) => x.status !== 'review');
  const projects = active.length + activeContracts(s).length + (active.some((x) => x.id === p.id) ? 0 : 1);
  const tot = phasePoints(p, phase, eraOf(s, p), slotTechOf(s));
  const weeks = phaseWeeks(p, phase);
  const team = staffPoints(s);
  const devMult = 1 + bonus(s, 'dev');
  const out = { tech: 0, design: 0 };
  for (let w = 0; w < weeks; w++) {
    const x = weekPoints(tot, weeks, w, team, phase, projects, devMult);
    out.tech += x.tech;
    out.design += x.design;
  }
  return out;
}

/** Points visés par les testeurs pour ce produit : le total attendu, réparti comme le public l'aime (formule de la note). */
export function targetPoints(s: GameState, p: Product): { tech: number; design: number } {
  const total = expectedTotal(s) * archDef(p.arch).weeksMult;
  const share = audienceDef(p.audience).tech;
  return { tech: Math.round(total * share), design: Math.round(total * (1 - share)) };
}

// ------------------------------------------------------------------ Note

const AFF = [0.55, 0.75, 0.9, 1];

/** Note de base (avant l'écart propre à chaque testeur), sur 10 avec une décimale. */
export function baseScore(s: GameState, p: Product): { score: number; parts: { quality: number; balance: number; style: number; fit: number } } {
  const total = p.tech + p.design;
  const quality = Math.min(1.25, total / (expectedTotal(s) * archDef(p.arch).weeksMult));
  const aud = audienceDef(p.audience);
  const ratio = total ? p.tech / total : 0.5;
  const balance = Math.max(0.5, 1 - 1.6 * Math.abs(ratio - aud.tech));
  const m = p.style ? Number(p.style.shape === aud.shape) + Number(p.style.finish === aud.finish) + Number(aud.colors.includes(p.style.color)) + Number(p.style.detail === aud.detail) : 0;
  // Un produit d'avant le lot 8 (sans détail) est jugé sur 3 axes.
  const axes = p.style?.detail === undefined ? 3 : 4;
  const style = 0.85 + (0.15 * m) / axes;
  const fit = AFF[archDef(p.arch).affinity[p.audience]];
  const score = Math.max(1, Math.min(10, Math.round(100 * quality * balance * style * fit) / 10));
  return { score, parts: { quality, balance, style, fit } };
}

function reviewText(score: number, p: Product, parts: { quality: number; balance: number; style: number; fit: number }): string {
  const aud = audienceDef(p.audience).label.toLowerCase();
  if (parts.fit < 0.8) return `Un ${archDef(p.arch).label} pour les ${aud} ? Drôle d’idée.`;
  if (parts.balance < 0.8) return p.tech / (p.tech + p.design) > audienceDef(p.audience).tech ? 'Puissant, mais austère.' : 'Joli, mais un peu juste sous le capot.';
  if (score >= 9) return 'Un chef-d’œuvre. On en redemande.';
  if (score >= 7) return 'Solide et bien pensé.';
  if (parts.style < 0.95) return `Le style ne parle pas aux ${aud}.`;
  if (score >= 5) return 'Correct, sans plus.';
  return 'Dépassé avant même sa sortie.';
}

// ------------------------------------------------------------------ Commandes

export function productNameError(s: GameState, rawName: string, line?: string): string | null {
  const name = rawName.trim().toLowerCase();
  if (!name || rawName.trim().length > 32) return 'Donne au produit un nom de 1 à 32 caractères.';
  if (s.products.some(p => p.name.toLowerCase() === name)) return 'Un produit porte déjà ce nom.';
  if (!line && s.products.some(p => p.line.toLowerCase() === name)) return 'Une gamme porte déjà ce nom.';
  return null;
}

export function startProduct(s: GameState, arch: ArchId, audience: AudienceId, rawName: string, line?: string, prev?: string): Result {
  const busy = projectLock(s);
  if (busy) return fail(busy);
  if (prev !== undefined) {
    const before = s.products.find((p) => p.id === prev);
    if (!before || (before.status !== 'market' && before.status !== 'retired')) return fail('Ce produit n’est pas encore sorti.');
    if (before.arch !== arch || line === undefined || line.trim().toLowerCase() !== before.line.toLowerCase()) return fail('Un successeur reste dans la gamme de son prédécesseur.');
  }
  const a = ARCHS.find((x) => x.id === arch);
  if (!a) return fail('Architecture inconnue.');
  const lock = archLock(s, a);
  if (lock) return fail(lock);
  if (!AUDIENCES.some((x) => x.id === audience)) return fail('Clientèle inconnue.');
  const name = rawName.trim();
  const error = productNameError(s, name, line);
  if (error) return fail(error);
  let lineName = name;
  if (line !== undefined) {
    const ex = s.products.find((p) => p.line.toLowerCase() === line.trim().toLowerCase());
    if (!ex) return fail('Gamme inconnue.');
    if (ex.arch !== arch) return fail('Cette gamme est sur une autre architecture.');
    lineName = ex.line;
  }
  const lineHype = lineEffect(lineReputation(s, lineName)).hype;
  const devCost = launchCost(s, a.id);
  if (s.cash < devCost) return fail(`Il manque ${eur(devCost - s.cash)}.`);
  const n = clone(s);
  const id = newId(n, 'p');
  n.products.push({
    id,
    name,
    arch,
    audience,
    status: 'conception',
    phaseWeek: 0,
    parts: null,
    tune: null,
    style: null,
    tech: 0,
    design: 0,
    dev: [],
    reviews: [],
    score: null,
    price: null,
    unitPrice: 0,
    unitCost: 0,
    startWeek: n.week,
    releaseWeek: null,
    acc: 0,
    history: [],
    fansGained: 0,
    fanUnits: 0,
    warranty: 1,
    ink: 'normal',
    hype: lineHype,
    campaigns: [],
    line: lineName,
    lineBonus: 1,
    discount: 0,
    prev: prev ?? null,
    flaw: 'none',
    flawWeek: null,
  });
  post(n, `${id}:dev`, -devCost, 'dev', `Développement · ${name}`);
  log(n, `Tu lances « ${name} » (${a.label}, ${audienceDef(audience).label.toLowerCase()}).`);
  return done(n);
}

export function chooseHardware(s: GameState, pid: string, parts: string[], tune: Tune[]): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'needHardware') return fail('Ce produit n’attend pas son matériel.');
  const slots = slotsOf(p0.arch);
  if (parts.length !== slots.length || tune.length !== slots.length) return fail('Choisis un composant par emplacement.');
  for (let i = 0; i < slots.length; i++) {
    if (!partsAvailable(s, p0.arch, i).some((c) => c.id === parts[i])) return fail(`${slots[i].label} : composant indisponible.`);
    if (!TUNES.includes(tune[i])) return fail(`${slots[i].label} : réglage inconnu.`);
  }
  if (tune.filter((x) => x === 'perf').length > TUNE.maxPerf) return fail(`Perf sur ${TUNE.maxPerf} emplacements au plus.`);
  const extra = modulesCost(p0.arch, parts, tune);
  if (extra > 0 && s.cash < extra) return fail(`Il manque ${eur(extra - s.cash)} pour ces modules.`);
  const n = clone(s);
  const p = getP(n, pid);
  p.parts = [...parts];
  p.tune = [...tune];
  p.status = 'prototype';
  p.phaseWeek = 0;
  if (extra) post(n, `${pid}:modules`, -extra, 'dev', `Modules · ${p.name}`);
  return done(n);
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX'];

/** Nom numéroté d'un successeur (lot 11) : « CALC I » → « CALC II », « Box 2 » → « Box 3 », « Dream » → « Dream II ». */
export function successorName(s: GameState, name: string): string {
  const taken = (x: string) => s.products.some((p) => p.name.toLowerCase() === x.toLowerCase());
  const m = /^(.*\S)\s+(\S+)$/.exec(name.trim());
  let base = name.trim();
  // Entiers exacts : un suffixe au-delà de Number.MAX_SAFE_INTEGER ne doit pas bloquer la boucle.
  let k = 1n;
  const arabic = !!m && /^\d+$/.test(m[2]);
  if (m && arabic) {
    base = m[1];
    k = BigInt(m[2]);
  } else if (m && ROMAN.includes(m[2].toUpperCase())) {
    base = m[1];
    k = BigInt(ROMAN.indexOf(m[2].toUpperCase()) + 1);
  }
  for (let i = k + 1n; ; i++) {
    const suffix = arabic || i > BigInt(ROMAN.length) ? String(i) : ROMAN[Number(i) - 1];
    const cand = `${base.slice(0, Math.max(0, 31 - suffix.length)).trimEnd()} ${suffix}`.trim();
    if (!taken(cand)) return cand;
  }
}

/** Matériel proposé à l'ouverture de la fenêtre : celui du prédécesseur s'il est encore valable, sinon le choix par défaut. */
export function prefillHardware(s: GameState, p: Product): { parts: string[]; tune: Tune[] } {
  const slots = slotsOf(p.arch);
  const before = p.prev ? s.products.find((x) => x.id === p.prev) : undefined;
  const parts = slots.map((_, i) => {
    const avail = partsAvailable(s, p.arch, i);
    const old = before?.parts?.[i];
    return old && avail.some((c) => c.id === old) ? old : avail.at(-1)!.id;
  });
  const keep = before?.tune && before.tune.length === slots.length && before.tune.every((x) => TUNES.includes(x)) && before.tune.filter((x) => x === 'perf').length <= TUNE.maxPerf;
  return { parts, tune: keep ? [...before.tune!] : slots.map((): Tune => 'normal') };
}

/** Esthétique proposée à l'ouverture de la fenêtre : celle du prédécesseur, axe par axe, si elle est encore proposée. */
export function prefillStyle(s: GameState, p: Product): Style {
  const st = styleOptions(s, p.arch);
  const old = p.prev ? s.products.find((x) => x.id === p.prev)?.style : undefined;
  const pick = (list: { id: string }[], id: string | undefined) => (id && list.some((x) => x.id === id) ? id : list[0].id);
  return { shape: pick(st.shapes, old?.shape), finish: pick(st.finishes, old?.finish), color: pick(st.colors, old?.color), detail: pick(st.details, old?.detail) };
}

/** Options d'esthétique déjà apparues cette année-là. */
export function styleOptions(s: GameState, arch: ArchId): StyleDef {
  const y = calYear(s);
  const st = styleOf(arch);
  const ok = (o: { year?: number; hidden?: boolean }) => !o.hidden && (o.year ?? START_YEAR) <= y;
  return { shapes: st.shapes.filter(ok), finishes: st.finishes.filter(ok), colors: st.colors, details: st.details.filter(ok) };
}

export function chooseStyle(s: GameState, pid: string, style: Style): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'needStyle') return fail('Ce produit n’attend pas son style.');
  const st = styleOptions(s, p0.arch);
  if (!st.shapes.some((x) => x.id === style.shape) || !st.finishes.some((x) => x.id === style.finish) || !st.colors.some((x) => x.id === style.color)) return fail('Style inconnu.');
  if (style.detail !== undefined && !st.details.some((x) => x.id === style.detail)) return fail('Style inconnu.');
  const n = clone(s);
  const p = getP(n, pid);
  p.style = { shape: style.shape, finish: style.finish, color: style.color, ...(style.detail !== undefined ? { detail: style.detail } : {}) };
  p.status = 'finitions';
  p.phaseWeek = 0;
  return done(n);
}

export function releaseProduct(s: GameState, pid: string, price: PriceId, warranty: WarrantyYears = defaultWarranty(s), ink: InkId = 'normal'): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'review') return fail('Ce produit n’est pas prêt.');
  if (!PRICES.some((x) => x.id === price)) return fail('Prix inconnu.');
  if (!warrantyOptions(s).includes(warranty)) return fail('Garantie indisponible.');
  if (!INKS.some((x) => x.id === ink)) return fail('Prix de l’encre inconnu.');
  if (ink !== 'normal' && p0.arch !== INK.arch) return fail('Ce produit n’utilise pas d’encre.');
  const n = clone(s);
  const p = getP(n, pid);
  p.status = 'market';
  p.price = price;
  p.warranty = warranty;
  p.ink = ink;
  p.unitCost = Math.round(manufacturingCost(n, p) * (1 + warrantyDef(warranty).cost));
  p.unitPrice = unitPriceOf(p, price);
  p.releaseWeek = n.week;
  if (seeded(`flaw:${p.id}`) < flawChance(p.score ?? 1)) {
    p.flaw = 'hidden';
    p.flawWeek = n.week + FLAW.found[0] + Math.floor(seeded(`flaw:${p.id}:w`) * (FLAW.found[1] - FLAW.found[0] + 1));
  }
  const gain = Math.round((p.score ?? 1) ** 2 * FANS_PER_SCORE2 * (1 + bonus(n, 'fans')));
  p.fansGained += gain;
  n.fans += gain;
  const k = `${p.arch}:${p.audience}`;
  if (!n.known.includes(k)) n.known.push(k);
  n.inbox = n.inbox.filter((i) => !(i.kind === 'review' && i.ref === pid));
  log(n, `${n.companyName} sort « ${p.name} » à ${eur(p.unitPrice)} : +${num(gain)} fans.`);
  let msg = `« ${p.name} » est en vente.`;
  const rep = lineReputation(n, p.line, p.id);
  p.lineBonus = lineEffect(rep).sales;
  if (rep !== null) {
    const pct = Math.round((p.lineBonus - 1) * 100);
    msg += ` Gamme ${p.line} : réputation ${rep.toLocaleString('fr-FR')}, ventes ${pct >= 0 ? '+' : '−'}${Math.abs(pct)} %.`;
  }
  if ((p.score ?? 0) < HYPE.letdownScore && p.hype >= HYPE.letdownHype) {
    const lost = Math.min(n.fans, p.hype * HYPE.letdownFans);
    n.fans -= lost;
    log(n, `Déception : « ${p.name} » était très attendu, ${num(lost)} fans s’en vont.`);
    msg += ` Déception : le public l’attendait mieux, −${num(lost)} fans.`;
  }
  for (const a of n.products.filter((x) => x.status === 'market' && x.id !== p.id && cannibalizedBy(n, x)?.id === p.id)) {
    inbox(n, 'line', a.id, `${a.name} vend moins`, [`Depuis la sortie de « ${p.name} ».`, 'Tu peux le solder ou le retirer.']);
  }
  unlockArchs(n);
  checkMilestones(n);
  return done(n, msg);
}

/** Prix de vente effectif, solde compris (centimes). */
export function salePrice(p: Pick<Product, 'unitPrice' | 'discount'>): number {
  return Math.round((p.unitPrice * (100 - p.discount)) / 100);
}

/** Successeur de la même gamme, en vente et au moins aussi bien noté, qui fait baisser les ventes de `p` (lot 11). */
export function cannibalizedBy(s: GameState, p: Product): Product | null {
  if (p.releaseWeek === null) return null;
  const line = p.line.toLowerCase();
  return (
    s.products.find(
      (b) => b.id !== p.id && b.status === 'market' && b.line.toLowerCase() === line && b.releaseWeek !== null && b.releaseWeek > p.releaseWeek! && b.releaseWeek <= s.week && (b.score ?? 0) >= (p.score ?? 0),
    ) ?? null
  );
}

/** Solde un produit en vente : 0 → 20 %, puis 20 → 40 %. */
export function discountProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'market') return fail('Ce produit n’est pas en vente.');
  const next = DISCOUNTS.find((d) => d.pct > p0.discount);
  if (!next) return fail('Ce produit est déjà soldé au maximum.');
  const n = clone(s);
  const p = getP(n, pid);
  p.discount = next.pct;
  log(n, `« ${p.name} » soldé à −${next.pct} %.`);
  return done(n);
}

/** Retire un produit du catalogue avant la fin de sa courbe de ventes. */
export function retireProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'market') return fail('Ce produit n’est pas en vente.');
  const n = clone(s);
  const p = getP(n, pid);
  log(n, `« ${p.name} » retiré du catalogue.`);
  retire(n, p);
  return done(n);
}

// ------------------------------------------------------------------ Défauts et rappels (lot 12)

/** Risque qu'un produit cache un défaut, selon sa note. */
export function flawChance(score: number): number {
  return FLAW.chance.find((c) => score < c.below)!.p;
}

/** Somme payée pour rappeler ce produit (0 s'il n'a pas été rappelé). */
export function recallSpent(s: GameState, p: Product): number {
  return productExpenses(s).get(p.id)?.recall ?? 0;
}

/** Facteur de saison de la semaine (lot 37) : fêtes en fin d'année, moyenne 1 sur l'année. */
export function seasonFactor(week: number): number {
  let sum = 0;
  for (let m = 1; m <= MONTHS_PER_YEAR; m++) sum += SEASON.months[m] ?? 1;
  return (SEASON.months[dateOf(week).month] ?? 1) / (sum / MONTHS_PER_YEAR);
}

export function warrantyDef(years: number) {
  return WARRANTIES.find((w) => w.years === years) ?? WARRANTIES[0];
}

/** Garanties proposées à la sortie : plus d'un an dès la garantie légale européenne. */
export function warrantyOptions(s: GameState): WarrantyYears[] {
  return WARRANTIES.map((w) => w.years).filter((y) => y > 1 || calYear(s) < LEGAL_WARRANTY_YEAR);
}

export function defaultWarranty(s: GameState): WarrantyYears {
  return warrantyOptions(s)[0];
}

/** Coût de fabrication par unité au lieu actuel, avant garantie et pénuries. */
export function manufacturingCostOf(s: GameState, p: Product): number {
  return manufacturingCost(s, p);
}

function manufacturingCost(s: GameState, p: Product): number {
  return unitCostOf(p, fabOf(s) * (1 + bonusFor(s, 'catFab', archDef(p.arch).category)), slotCostOf(s));
}

/** Coût unitaire affiché à la sortie : coût de base du lieu, pénuries en cours comprises. */
export function releaseUnitCost(s: GameState, p: Product): number {
  return Math.round(manufacturingCost(s, p) * shortageFactor(s, p));
}

/** Coût d'un rappel : la moitié du coût de fabrication des unités déjà vendues. */
export function recallCost(p: Product): number {
  return Math.round(productTotals(p).units * p.unitCost * FLAW.recallShare);
}

/** Rappelle un produit au défaut découvert : coût payé tout de suite, fans gardés, ventes continuées. */
export function recallProduct(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.flaw !== 'found') return fail('Aucun défaut à traiter sur ce produit.');
  const cost = recallCost(p0);
  if (s.cash < cost) return fail('Pas assez d’argent pour rappeler.');
  const n = clone(s);
  const p = getP(n, pid);
  if (cost) post(n, `${pid}:rappel`, -cost, 'charges', `Rappel · ${p.name}`);
  p.flaw = 'recalled';
  n.inbox = n.inbox.filter((i) => !(i.kind === 'recall' && i.ref === pid));
  log(n, `Rappel de « ${p.name} » : ${eur(cost)}.`);
  return done(n, `« ${p.name} » est rappelé.`);
}

/** Ignore le défaut : rien à payer, mais un scandale peut éclater quelques semaines plus tard. */
export function ignoreFlaw(s: GameState, pid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.flaw !== 'found') return fail('Aucun défaut à traiter sur ce produit.');
  const n = clone(s);
  const p = getP(n, pid);
  p.flaw = 'ignored';
  const [a, b] = FLAW.scandalDelay;
  p.flawWeek = seeded(`scandal:${pid}`) < FLAW.scandalChance ? n.week + a + Math.floor(seeded(`scandal:${pid}:w`) * (b - a + 1)) : null;
  n.inbox = n.inbox.filter((i) => !(i.kind === 'recall' && i.ref === pid));
  log(n, `Défaut de « ${p.name} » ignoré.`);
  return done(n, `Défaut de « ${p.name} » ignoré.`);
}

/** Étapes datées des défauts : découverte (si le produit est en vente) ou scandale. */
function advanceFlaws(n: GameState): void {
  for (const p of n.products) {
    if (p.flawWeek === null || p.flawWeek > n.week) continue;
    p.flawWeek = null;
    if (p.flaw === 'hidden' && p.status === 'market') {
      p.flaw = 'found';
      inbox(n, 'recall', p.id, `Défaut sur « ${p.name} »`, [
        `Des clients signalent un défaut sur « ${p.name} ».`,
        `Rappeler coûte ${eur(recallCost(p))} et garde la confiance du public.`,
        'Ignorer ne coûte rien, mais un scandale peut éclater.',
      ]);
      log(n, `Défaut découvert sur « ${p.name} ».`);
    } else if (p.flaw === 'ignored') {
      p.flaw = 'scandal';
      const lost = Math.round(n.fans * FLAW.scandalFans * warrantyDef(p.warranty).scandal);
      n.fans -= lost;
      inbox(n, 'scandal', p.id, `Scandale : « ${p.name} »`, [
        `La presse révèle le défaut caché de « ${p.name} ».`,
        `−${num(lost)} fans.`,
        ...(p.status === 'market' ? [`Ses ventes baissent de ${Math.round((1 - FLAW.scandalSales) * 100)} %.`] : []),
      ]);
      log(n, `Scandale : « ${p.name} », −${num(lost)} fans.`);
    }
  }
}

export function isNews(item: InboxItem): boolean {
  return item.kind === 'rival' || item.kind === 'milestone' || item.kind === 'event';
}

/** Seules les actualités passives peuvent être lues en bloc. */
export function readAllNews(s: GameState): Result {
  const n = clone(s);
  n.inbox = n.inbox.filter(item => !isNews(item));
  return done(n);
}

export function ack(s: GameState, iid: string): Result {
  const item = s.inbox.find((i) => i.id === iid);
  if (!item) return fail('Rien à confirmer.');
  if (item.kind === 'review') return fail('Choisis d’abord le prix de sortie.');
  if (item.kind === 'recall') return fail('Choisis : rappeler ou ignorer.');
  const n = clone(s);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  return done(n);
}

/** Annonce (une fois) chaque architecture devenue recherchable ; celles sans coût se débloquent seules. */
function unlockArchs(n: GameState): void {
  const order = LOCATIONS.map((l) => l.id);
  for (const a of ARCHS) {
    if (n.archs.includes(a.id) || calYear(n) < a.year || n.fans < a.fans || order.indexOf(n.location) < order.indexOf(a.location)) continue;
    if (a.research === 0) {
      n.archs.push(a.id);
      log(n, `Nouvelle architecture : ${a.label}.`);
      inbox(n, 'unlock', a.id, `Nouvelle architecture : ${a.label}`, [a.blurb]);
    } else if (!n.seen.includes(`arch:${a.id}`)) {
      n.seen.push(`arch:${a.id}`);
      log(n, `${a.label} peut être recherché (${num(a.research)} points).`);
      inbox(n, 'unlock', `arch:${a.id}`, `${a.label} à rechercher`, [a.blurb, `Coût : ${num(a.research)} points de recherche.`, 'Recherche-le depuis l’onglet Recherche du bureau.']);
    }
  }
  // Annonce (une fois) qu'un nouveau lieu est à portée.
  const next = nextLocation(n);
  if (next && !moveLock(n, next) && !n.seen.includes(`loc:${next.id}`)) {
    n.seen.push(`loc:${next.id}`);
    log(n, `Tu peux t’installer dans un ${next.label.toLowerCase()}.`);
    inbox(n, 'unlock', `loc:${next.id}`, `${next.label} disponible`, [
      next.blurb,
      `Prix : ${eur(next.price)} · loyer ${eur(next.rent)}/semaine.`,
      'Déménage depuis le bouton Entreprise, en haut.',
    ]);
  }
}

// ------------------------------------------------------------------ Entreprise

export function moveTo(s: GameState, loc: LocationId): Result {
  const next = nextLocation(s);
  if (!next || next.id !== loc) return fail('Ce lieu n’est pas le suivant.');
  const lock = moveLock(s, next);
  if (lock) return fail(lock);
  const n = clone(s);
  n.location = loc;
  // Après un redressement (lot 50), le même lieu peut être racheté : identifiant unique, sinon l'achat serait gratuit.
  const k = n.ledger.filter((e) => e.id === `move:${loc}` || e.id.startsWith(`move:${loc}:`)).length + 1;
  post(n, k === 1 ? `move:${loc}` : `move:${loc}:${k}`, -next.price, 'dev', `Achat · ${next.label}`);
  log(n, `Déménagement : bienvenue dans ton ${next.label.toLowerCase()} !`);
  unlockArchs(n);
  checkMilestones(n);
  return done(n, `Bienvenue dans ton ${next.label.toLowerCase()} : ${next.seats} postes pour ton équipe.`);
}

export function hire(s: GameState, index: number, role: Role = 'ingenieur'): Result {
  const loc = locationDef(s.location);
  if (s.staff.length >= loc.seats) return fail(loc.seats ? `Plus de place : ${loc.seats} postes au maximum.` : 'Pas de place au garage : déménage dans un atelier.');
  const c = candidates(s, role)[index];
  if (!c) return fail('Candidat inconnu.');
  const fee = c.salary * STAFF.feeWeeks;
  if (s.cash < fee) return fail(`Il manque ${eur(fee - s.cash)} pour les frais de recrutement.`);
  const n = clone(s);
  const id = newId(n, 'e');
  n.staff.push({ id, name: c.name, role: c.role, tech: c.tech, design: c.design, research: c.research, trained: 0, salary: c.salary, hiredWeek: n.week });
  n.hires += 1;
  post(n, `${id}:recrutement`, -fee, 'charges', `Recrutement · ${c.name}`);
  log(n, c.role === 'chercheur' ? `${c.name} rejoint l’équipe comme chercheur (Recherche ${c.research}).` : `${c.name} rejoint l’équipe (Technique ${c.tech}, Design ${c.design}).`);
  checkMilestones(n);
  return done(n, `${c.name} rejoint l’équipe.`);
}

export function fire(s: GameState, eid: string): Result {
  const e = s.staff.find((x) => x.id === eid);
  if (!e) return fail('Employé inconnu.');
  const n = clone(s);
  n.staff = n.staff.filter((x) => x.id !== eid);
  log(n, `${e.name} quitte l’équipe.`);
  return done(n, `${e.name} quitte l’équipe.`);
}

// ------------------------------------------------------------------ Semaine

/** Demande liée au prix et à la remise : le premium bien noté se vend mieux, une remise de 20 ou 40 % fait acheter plus. */
export function priceDemand(q: Product, price = q.price): number {
  const pr = PRICES.find((x) => x.id === price)!;
  const demand = pr.id === 'premium' && (q.score ?? 0) >= 8 ? 0.8 : pr.demand;
  return demand * (DISCOUNTS.find((d) => d.pct === q.discount)?.demand ?? 1) * (1 + inkDef(q.ink).sales);
}

/** Bonus de ventes des fans (lot 26) : ×3 à FAN.ref fans (600 000 depuis le lot 29), puis une pente douce sans plafond. */
export function fanBoost(fans: number): number {
  const f = Math.max(0, fans);
  return 1 + 2 * Math.min(1, f / FAN.ref) + FAN.boost * Math.log10(1 + f / FAN.ref);
}

/** Unités achetées par les fans pendant les 4 premières semaines d'un produit (lot 26). */
export function fanBuyers(s: GameState, q: Product, age: number): number {
  const w = FAN.weeks[age];
  if (!w || s.fans <= 0 || q.price === null) return 0;
  const scandal = q.flaw === 'scandal' ? FLAW.scandalSales : 1;
  return Math.round(s.fans * FAN.buy * ((q.score ?? 0) / 10) ** 2 * audienceSize(q.arch, q.audience) * priceDemand(q) * scandal * w);
}

/** Fait passer une semaine : développement, ventes, fans, charges. */
export function tick(s: GameState): Result {
  if (s.weeks.includes(s.week)) return fail('Semaine déjà traitée.');
  const n = clone(s);
  n.weeks.push(n.week);
  if (n.weeks.length > 400) n.weeks.splice(0, n.weeks.length - 400);
  const yearBefore = dateOf(n.week).year;

  // Développement : une semaine de travail dans la phase en cours ; l'équipe se partage entre les produits actifs.
  const active = devProducts(n).filter((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions');
  const deals = activeContracts(n);
  const projects = active.length + deals.length;
  const team = staffPoints(n);
  const devMult = 1 + bonus(n, 'dev');
  // Les chercheurs travaillent chaque semaine, même sans produit en cours.
  n.rp += researchPerWeek(n).staff;
  // Les produits finis la même semaine sont notés face aux mêmes attentes ; le record est mis à jour après.
  const finished: Product[] = [];
  for (const p of active) {
    const ph = phaseIndex(p);
    const weeks = phaseWeeks(p, ph);
    const { tech: t, design: d } = weekPoints(phasePoints(p, ph, eraOf(n, p), slotTechOf(n)), weeks, p.phaseWeek, team, ph, projects, devMult);
    const r = Math.round(RESEARCH.dev[ph] * (1 + bonus(n, 'rp')));
    p.tech += t;
    p.design += d;
    n.rp += r;
    p.dev.push({ week: n.week, tech: t, design: d, research: r });
    p.phaseWeek += 1;
    if (p.phaseWeek >= weeks) {
      p.phaseWeek = 0;
      if (p.status === 'conception') p.status = 'needHardware';
      else if (p.status === 'prototype') p.status = 'needStyle';
      else finished.push(p);
    }
  }
  for (const p of finished) review(n, p);
  workContracts(n, deals, projects, team, devMult);
  holdShows(n);
  // Record ramené à la taille d'un projet normal : un grand projet ne pénalise pas le produit suivant.
  for (const p of finished) n.best = Math.max(n.best, Math.round((p.tech + p.design) / archDef(p.arch).weeksMult));

  // Ventes.
  const year = dateOf(n.week).year;
  for (const q of n.products.filter((x) => x.status === 'market' && x.releaseWeek !== null && x.releaseWeek <= n.week)) {
    if (q.history.some((h) => h.week === n.week)) continue;
    const a = archDef(q.arch);
    const age = n.week - q.releaseWeek!;
    const boost = fanBoost(n.fans) * (1 + bonus(n, 'sales'));
    const demand = priceDemand(q);
    const cannibal = cannibalizedBy(n, q) ? CANNIBAL : 1;
    const exclu = exclusiveSales(n, q.arch);
    const platform = 1 + platformSales(n, q.arch) + exclu;
    q.acc += a.market * MARKET.boost * marketCurve(q.arch, calYear(n)) * audienceSize(q.arch, q.audience) * marketMult(n, q.arch) * ((q.score ?? 1) / 6) ** 2 * demand * cannibal * boost * (SALES_CURVE[age] ?? 0) * hypeBoost(q, age) * exportBoost(n, age) * (1 + bonusFor(n, 'audience', q.audience) + bonusFor(n, 'catSales', a.category)) * rivalPressure(n, q, n.week) * q.lineBonus * (q.flaw === 'scandal' ? FLAW.scandalSales : 1) * seasonFactor(n.week) * (1 + warrantyDef(q.warranty).sales) * platform * (1 + companionSales(n, q.arch));
    const base = Math.floor(q.acc + 1e-9);
    q.acc = Math.max(0, q.acc - base);
    const fan = fanBuyers(n, q, age);
    const units = base + fan;
    q.fanUnits += fan;
    const revenue = units * salePrice(q);
    const unitCost = Math.round(q.unitCost * shortageFactor(n, q));
    const cost = units * unitCost;
    if (exclu > 0) {
      // Part des ventes due au titre exclusif : pour le bilan, hors trésorerie.
      const deal = currentExclusive(n, PLATFORMS.find((d) => d.boosts.includes(q.arch))!.id)!;
      deal.gain += Math.round((base * exclu * (salePrice(q) - unitCost)) / platform);
    }
    const r = anonRivals(a, year) + n.rivals.filter((x) => x.arch === q.arch).reduce((t, x) => t + rivalUnits(x, n.week), 0);
    if (units) {
      post(n, `${q.id}:w${n.week}:vente`, revenue, 'vente', `Ventes · ${q.name} (${units})`);
      if (cost) post(n, `${q.id}:w${n.week}:fab`, -cost, 'fabrication', `Fabrication · ${q.name}`);
    }
    q.history.push({ week: n.week, units, revenue, cost, rivals: r });
    const f = Math.round(base * Math.max(0, (q.score ?? 0) - 5) * FAN.perUnit);
    q.fansGained += f;
    n.fans += f;
    if (age + 1 >= SALES_CURVE.length) retire(n, q);
  }
  const ink = n.products.reduce((t, p) => (p.arch === INK.arch ? t + inkWeek(p, inkCostOf(p), n.week) : t), 0);
  if (ink > 0) post(n, `encre:${n.week}`, ink, 'vente', 'Encre');
  advanceFlaws(n);
  const subs = n.subsidiaries.reduce((t, x) => t + subsidiaryIncome(n, x.company, n.week), 0);
  if (subs > 0) post(n, `filiales:${n.week}`, subs, 'vente', 'Filiales');
  const royalties = patentIncome(n, n.week);
  if (royalties > 0) post(n, `brevets:${n.week}`, royalties, 'vente', 'Brevets');
  advancePlatforms(n);
  const costs = weeklyCosts(n);
  post(n, `w${n.week}:charges`, -costs.rent, 'charges', `Loyer · ${locationDef(n.location).label}`);
  if (costs.salaries) post(n, `w${n.week}:salaires`, -costs.salaries, 'charges', `Salaires · ${n.staff.length} employé(s)`);
  const upkeep = weeklyUpkeep(n);
  if (upkeep) post(n, `w${n.week}:entretien`, -upkeep, 'charges', `Entretien · ${n.investments.length} investissement(s)`);
  const logistics = routesUpkeep(n);
  if (logistics) post(n, `w${n.week}:logistique`, -logistics, 'charges', `Logistique · ${n.routes.length} route(s)`);
  payMegaprojects(n);
  checkMilestones(n);
  n.week += 1;
  if ((n.week - 1) % CONTRACT.every === 0) refreshOffers(n);
  drawRivals(n, n.week + RIVAL.notice);
  releaseRivals(n);
  advanceExclusives(n);
  updateEvents(n);
  announceShows(n);
  unlockArchs(n);
  if (dateOf(n.week).year > yearBefore) {
    archiveLedger(n);
    reviewBourse(n);
    for (const id of megaprojectsDone(n)) n.fans += megaprojectDef(id)?.yearlyFans ?? 0;
    const y = calYear(n);
    const fresh = RESEARCH_FAMILIES.flatMap((sl) => partsOf(sl, y).filter((c) => c.year === y).map((c) => `${sl.label} : ${c.label} (${num(partCost(c))} pts)`));
    log(n, `${y}.${fresh.length ? ` Nouveaux composants à rechercher : ${fresh.length}.` : ''}`);
    if (fresh.length) inbox(n, 'unlock', null, `${y} : nouveaux composants à rechercher`, [...fresh, 'Débloque-les depuis l’onglet Recherche du bureau.']);
  }
  return done(n);
}

/** Fin de vie d'un produit (fin de la courbe de ventes ou retrait manuel) : statut, journal et rapport. */
function retire(n: GameState, q: Product): void {
  q.status = 'retired';
  const t = productReport(q, productExpenses(n));
  log(n, `« ${q.name} » quitte le catalogue : ${num(t.units)} vendus.`);
  inbox(n, 'report', q.id, `${q.name} : terminé !`, [`${num(t.units)} unités vendues${q.fanUnits ? `, dont ${num(q.fanUnits)} achetées par tes fans` : ''}`, `Bénéfice : ${eur(t.net)}`, `+${num(q.fansGained)} fans`, ...(q.arch === INK.arch && t.units ? [`Son encre se vend encore pendant ${INK.weeks / WEEKS_PER_YEAR} ans.`] : [])]);
}

/** Commentaire du premier testeur sur les emplacements clés réglés en Perf ou en Éco (lot 27). */
function tuneComment(p: Product, tr: number): string {
  const slots = slotsOf(p.arch);
  const names = keySlots(p.arch, p.audience)
    .filter((id) => p.tune?.[slots.findIndex((x) => x.id === id)] === (tr > 0 ? 'perf' : 'eco'))
    .map((id) => slots.find((x) => x.id === id)!.label.toLowerCase());
  const who = audienceDef(p.audience).label;
  return tr > 0 ? `${names.join(' et ')} poussé au maximum : les ${who} vont apprécier.` : `${names.join(' et ')} au rabais : les ${who} le remarqueront.`;
}

function review(n: GameState, p: Product): void {
  const { score, parts } = baseScore(n, p);
  p.reviews = REVIEWERS.map((r) => {
    const off = Math.round((seeded(`${p.id}:${r.id}`) * 2 - 1) * 1.2);
    const v = Math.max(1, Math.min(10, Math.round(score + bonus(n, 'review') + bonusFor(n, 'catReview', archDef(p.arch).category) + tuneReview(p)) + off));
    return { reviewer: r.name, score: v, text: reviewText(v, p, parts) };
  });
  const tr = tuneReview(p);
  if (tr !== 0 && p.reviews.length) p.reviews[0].text += ` ${tuneComment(p, tr)}`;
  p.score = Math.round((p.reviews.reduce((a, r) => a + r.score, 0) / p.reviews.length) * 10) / 10;
  p.status = 'review';
  log(n, `« ${p.name} » est terminé : ${p.reviews.map((r) => r.score).join(' · ')}.`);
  inbox(n, 'review', p.id, `${p.name} est prêt !`);
}

// ------------------------------------------------------------------ Contrats, marketing, salons (lot 5)

/** Multiplicateur d'époque du moment (1 en 1970). */
function eraNow(s: GameState): number {
  return eraTech(calYear(s)) / eraTech(START_YEAR);
}

/** Montant de base (1970) mis à l'échelle de l'époque, arrondi à l'euro. */
export function money(s: GameState, base: number): number {
  return Math.round((base * eraNow(s) ** 0.6) / 100) * 100;
}

export function contractOffers(s: GameState): Contract[] {
  return s.contracts.filter((c) => c.status === 'offer');
}

export function activeContracts(s: GameState): Contract[] {
  return s.contracts.filter((c) => c.status === 'active');
}

/** Projets en cours : produits en développement et contrats acceptés. */
export function projectCount(s: GameState): number {
  return devProducts(s).length + activeContracts(s).length;
}

/** Raison pour laquelle aucun nouveau projet ne peut démarrer (null : c'est possible). */
export function projectLock(s: GameState): string | null {
  const par = locationDef(s.location).parallel;
  if (projectCount(s) < par) return null;
  return par > 1 ? `Déjà ${par} projets en cours.` : 'Un projet est déjà en cours.';
}

export function clientDef(id: string) {
  return CLIENTS.find((c) => c.id === id)!;
}

const locAtLeast = (s: GameState, loc: LocationId) => locIndex(s.location) >= locIndex(loc);

/** Nouvelles offres : remplacent les anciennes, tirées d'une graine (semaine). */
function refreshOffers(n: GameState): void {
  n.contracts = n.contracts.filter((c) => c.status !== 'offer');
  const year = calYear(n);
  const clients = CLIENTS.filter((c) => c.year <= year);
  const sizes = CONTRACT_SIZES.filter((z) => locAtLeast(n, z.location));
  const era = eraNow(n);
  const first = Math.floor(seeded(`offer:${n.week}`) * clients.length);
  for (let i = 0; i < Math.min(CONTRACT.offers, clients.length); i++) {
    const cl = clients[(first + i * 3) % clients.length];
    const z = sizes[Math.floor(seeded(`offer:${n.week}:${i}`) * sizes.length)];
    const pay = money(n, z.pay);
    n.contracts.push({
      id: newId(n, 'c'),
      client: cl.id,
      size: z.id,
      tech: Math.round(z.points * cl.tech * era),
      design: Math.round(z.points * cl.design * era),
      techDone: 0,
      designDone: 0,
      weeks: z.weeks,
      pay,
      penalty: Math.round((pay * CONTRACT.penalty) / 100) * 100,
      status: 'offer',
      offeredWeek: n.week,
      startWeek: null,
      dueWeek: null,
      dev: [],
    });
  }
}

/** Semaines nécessaires pour livrer ce contrat avec l'équipe actuelle (partagée avec les autres projets). */
export function contractWeeks(s: GameState, c: Contract): number {
  const team = staffPoints(s);
  const share = Math.max(1, projectCount(s) + (c.status === 'offer' ? 1 : 0));
  const mult = 1 + bonus(s, 'dev');
  const era = eraNow(s);
  const t = Math.max(1, Math.round((CONTRACT.founder * era + team.tech / share) * mult));
  const d = Math.max(1, Math.round((CONTRACT.founder * era + team.design / share) * mult));
  return Math.max(Math.ceil(Math.max(0, c.tech - c.techDone) / t), Math.ceil(Math.max(0, c.design - c.designDone) / d));
}

/** Raison pour laquelle une offre ne peut pas être acceptée (null : c'est possible). */
export function contractLock(s: GameState, c: Contract): string | null {
  if (c.status !== 'offer') return 'Cette offre n’est plus disponible.';
  const z = CONTRACT_SIZES.find((x) => x.id === c.size)!;
  if (!locAtLeast(s, z.location)) return needLocation(z.location);
  return projectLock(s);
}

export function acceptContract(s: GameState, cid: string): Result {
  const c0 = s.contracts.find((c) => c.id === cid);
  if (!c0) return fail('Contrat inconnu.');
  const lock = contractLock(s, c0);
  if (lock) return fail(lock);
  const n = clone(s);
  const c = n.contracts.find((x) => x.id === cid)!;
  c.status = 'active';
  c.startWeek = n.week;
  c.dueWeek = n.week + c.weeks;
  const cl = clientDef(c.client);
  log(n, `Contrat signé avec ${cl.label} : ${cl.job}, en ${c.weeks} semaines.`);
  checkMilestones(n);
  return done(n, `Contrat signé : ${cl.job} pour ${cl.label}.`);
}

export function abandonContract(s: GameState, cid: string): Result {
  const c0 = s.contracts.find((c) => c.id === cid);
  if (!c0 || c0.status !== 'active') return fail('Ce contrat n’est pas en cours.');
  const n = clone(s);
  failContract(n, n.contracts.find((x) => x.id === cid)!, 'abandonné');
  return done(n, `Contrat abandonné : pénalité de ${eur(c0.penalty)}.`);
}

function failContract(n: GameState, c: Contract, why: string): void {
  const cl = clientDef(c.client);
  c.status = 'failed';
  post(n, `${c.id}:penalite`, -c.penalty, 'charges', `Pénalité · ${cl.label}`);
  log(n, `Contrat ${why} (${cl.label}) : pénalité de ${eur(c.penalty)}.`);
  inbox(n, 'report', c.id, `Contrat ${why}`, [`${cl.label} : ${cl.job}.`, `Pénalité : ${eur(c.penalty)}.`]);
  trimContracts(n);
}

function trimContracts(n: GameState): void {
  const ended = n.contracts.filter((c) => c.status === 'done' || c.status === 'failed');
  const drop = new Set(ended.slice(0, Math.max(0, ended.length - CONTRACT.keep)).map((c) => c.id));
  if (drop.size) n.contracts = n.contracts.filter((c) => !drop.has(c.id));
}

/** Une semaine de travail sur chaque contrat : le fondateur et sa part de l'équipe. */
function workContracts(n: GameState, deals: Contract[], projects: number, team: { tech: number; design: number }, devMult: number): void {
  const era = eraNow(n);
  for (const c of deals) {
    const t = Math.round((CONTRACT.founder * era + team.tech / projects) * devMult);
    const d = Math.round((CONTRACT.founder * era + team.design / projects) * devMult);
    c.techDone += t;
    c.designDone += d;
    n.rp += CONTRACT.research;
    c.dev.push({ week: n.week, tech: t, design: d, research: CONTRACT.research });
    if (c.dev.length > 20) c.dev.splice(0, c.dev.length - 20);
    const cl = clientDef(c.client);
    if (c.techDone >= c.tech && c.designDone >= c.design) {
      c.status = 'done';
      const fans = CONTRACT.fans[c.size];
      post(n, `${c.id}:paie`, c.pay, 'vente', `Contrat · ${cl.label}`);
      n.fans += fans;
      log(n, `Contrat livré à ${cl.label} : ${eur(c.pay)}, +${num(fans)} fans.`);
      inbox(n, 'report', c.id, 'Contrat livré', [`${cl.label} : ${cl.job}.`, `Paiement : ${eur(c.pay)}`, `+${num(fans)} fans`]);
      trimContracts(n);
    } else if (n.week + 1 >= (c.dueWeek ?? 0)) {
      failContract(n, c, 'raté');
    }
  }
}

// ------------------------------------------------------------------ Marché vivant (lot 21)

/** Valeur de la courbe à l'apparition : 1 pour un marché déjà là en 1970, 0,7 sinon. */
export function marketStart(id: ArchId): number {
  return archDef(id).year <= START_YEAR ? 1 : MARKET.start;
}

/** Taille du marché d'une architecture une année donnée (0,7 à l'apparition, 1 au plein, puis déclin éventuel). */
export function marketCurve(id: ArchId, year: number): number {
  const a = archDef(id);
  const { rise, peak, fall, floor } = a.life;
  // Les marchés déjà là au début de la partie (1970) sont pleins ; les nouveaux démarrent à 70 %.
  const start = marketStart(id);
  if (year <= a.year) return start;
  if (year < a.year + rise) return start + ((1 - start) * (year - a.year)) / rise;
  if (peak === undefined || year <= peak) return 1;
  return Math.max(floor, 1 - fall * (year - peak));
}

/** Part de l'année : poids de l'architecture parmi celles déjà apparues (0 avant son apparition). */
export function marketShareAt(s: GameState, id: ArchId): number {
  const y = calYear(s);
  const w = (x: ArchDef) => (x.year <= y ? x.marketShare * marketCurve(x.id, y) : 0);
  const total = ARCHS.reduce((t, x) => t + w(x), 0);
  return total > 0 ? w(archDef(id)) / total : 0;
}

/** Tendance du marché sur 2 ans. */
export function marketTrend(s: GameState, id: ArchId): 'up' | 'down' | 'flat' {
  const y = calYear(s);
  const d = marketCurve(id, y + 2) - marketCurve(id, y);
  return d > 0.01 ? 'up' : d < -0.01 ? 'down' : 'flat';
}

/** Taille du public visé : selon l'affinité du produit avec ce public (0 = très petit, 3 = grand). */
export function audienceSize(id: ArchId, audience: AudienceId): number {
  return [0.4, 0.6, 0.8, 1][archDef(id).affinity[audience]];
}

export const HYPE_WEEKS = HYPE.weeks * HYPE.length;

/** Effet de la hype sur une semaine de ventes. L’âge commence à zéro. */
export function hypeBoost(p: Pick<Product, 'hype'>, age: number): number {
  const span = HYPE_WEEKS;
  if (age >= span) return 1;
  return 1 + (p.hype / 100) * HYPE.power * (1 - age / span);
}

function campaignLock(s: GameState, p: Product, def: CampaignDef, cost: number): string | null {
  if (!DEV.includes(p.status)) return 'Seulement pendant le développement.';
  if (p.status === 'review') return 'Trop tard : le produit est déjà noté.';
  if (calYear(s) < def.year) return `Apparaît en ${def.year}.`;
  if (p.campaigns.includes(def.id)) return 'Déjà faite pour ce produit.';
  if (p.hype >= HYPE.max) return 'La hype est déjà au maximum.';
  if (s.cash < cost) return `Il manque ${eur(cost - s.cash)}.`;
  return null;
}

export function campaignsFor(s: GameState, p: Product): { def: CampaignDef; cost: number; lock: string | null }[] {
  return CAMPAIGNS.map((def) => {
    const cost = money(s, def.cost);
    return { def, cost, lock: campaignLock(s, p, def, cost) };
  });
}

export function buyCampaign(s: GameState, pid: string, cid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  const def = CAMPAIGNS.find((c) => c.id === cid);
  if (!p0 || !def) return fail('Campagne inconnue.');
  const cost = money(s, def.cost);
  const lock = campaignLock(s, p0, def, cost);
  if (lock) return fail(lock);
  const n = clone(s);
  const p = getP(n, pid);
  p.campaigns.push(def.id);
  p.hype = Math.min(HYPE.max, p.hype + def.hype);
  post(n, `${pid}:pub:${def.id}`, -cost, 'dev', `${def.label} · ${p.name}`);
  log(n, `${def.label} pour « ${p.name} » : hype ${p.hype}.`);
  return done(n, `${def.label} lancée : hype ${p.hype}/100.`);
}

/** Semaine de jeu du salon cette année-là (null : pas d'édition, ou avant le début de la partie). */
export function showWeek(s: GameState, showId: string, year: number): number | null {
  const sh = SHOWS.find((x) => x.id === showId);
  if (!sh || year < sh.from || (sh.to !== null && year > sh.to)) return null;
  const w = (year - s.startYear) * WEEKS_PER_YEAR + (sh.month - 1) * WEEKS_PER_MONTH + 1;
  return w >= 1 ? w : null;
}

/** Annonce les salons qui ont lieu dans `HYPE.showNotice` semaines (une fois chacun). */
function announceShows(n: GameState): void {
  const target = n.week + HYPE.showNotice;
  const year = n.startYear + dateOf(target).year - 1;
  for (const sh of SHOWS) {
    if (showWeek(n, sh.id, year) !== target) continue;
    const key = `show:${sh.id}:${year}`;
    if (n.seen.includes(key)) continue;
    n.seen.push(key);
    inbox(n, 'show', key, `Salon ${sh.label} ${year}`, [
      sh.blurb,
      `Il ouvre dans ${HYPE.showNotice} semaines (${dateLabel(target, n.startYear)}).`,
      'Un stand fait monter la hype de tes produits en cours et t’apporte des fans.',
    ]);
  }
}

/** Salon et semaine d'une clé `show:<salon>:<année>`. */
export function showOf(s: GameState, key: string): { label: string; week: number } | null {
  const [, id, y] = key.split(':');
  const sh = SHOWS.find((x) => x.id === id);
  const week = sh ? showWeek(s, sh.id, Number(y)) : null;
  return sh && week !== null ? { label: `${sh.label} ${y}`, week } : null;
}

function standLock(s: GameState, def: StandDef, cost: number): string | null {
  if (!locAtLeast(s, def.location)) return needLocation(def.location);
  if (s.cash < cost) return `Il manque ${eur(cost - s.cash)}.`;
  return null;
}

export function standsFor(s: GameState): { def: StandDef; cost: number; lock: string | null }[] {
  return STANDS.map((def) => {
    const cost = money(s, def.cost);
    return { def, cost, lock: standLock(s, def, cost) };
  });
}

/** Réserve un stand pour le salon annoncé par ce message ; l'effet a lieu la semaine du salon. */
export function bookShow(s: GameState, iid: string, standId: StandId): Result {
  const item = s.inbox.find((i) => i.id === iid && i.kind === 'show');
  const def = STANDS.find((x) => x.id === standId);
  if (!item || !item.ref || !def) return fail('Salon inconnu.');
  const sh = showOf(s, item.ref);
  if (!sh || sh.week <= s.week) return fail('Ce salon est passé.');
  if (s.shows.some((b) => b.key === item.ref)) return fail('Un stand est déjà réservé.');
  const cost = money(s, def.cost);
  const lock = standLock(s, def, cost);
  if (lock) return fail(lock);
  const n = clone(s);
  post(n, `${item.ref}:stand`, -cost, 'dev', `${def.label} · ${sh.label}`);
  n.shows.push({ key: item.ref, week: sh.week, stand: def.id, done: false });
  if (n.shows.length > 30) n.shows.splice(0, n.shows.length - 30);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  log(n, `${def.label} réservé au salon ${sh.label}.`);
  checkMilestones(n);
  return done(n, `${def.label} réservé : rendez-vous au salon ${sh.label}.`);
}

/** Tournées déjà parties (lot 51) : le grand livre suffit, rien d'autre n'est sauvegardé. */
const tours = (s: GameState) => s.ledger.filter((e) => e.id.startsWith('tournee:'));

/** Prochaine tournée : le produit en vente le mieux noté qui n'est pas encore parti. */
export function tourOffer(s: GameState): { product: Product; cost: number; fans: number } | null {
  const gone = new Set(tours(s).map((e) => e.id));
  const product = s.products
    .filter((p) => p.status === 'market' && (p.score ?? 0) >= TOUR.minScore && !gone.has(`tournee:${p.id}`))
    .reduce<Product | null>((best, p) => (!best || p.score! > best.score! ? p : best), null);
  return product && { product, cost: money(s, TOUR.cost), fans: Math.round(product.score! ** 2 * TOUR.perScore2) };
}

/** Pourquoi aucune tournée ne peut partir (null : possible). */
export function tourLock(s: GameState): string | null {
  const next = nextLocation(s);
  if (s.location !== TOUR.location || !next) return `Les tournées partent de l’${locationDef(TOUR.location).label.toLowerCase()}.`;
  if (s.fans >= next.fans) return 'Tu as déjà assez de fans pour l’usine.';
  const wait = Math.max(0, ...tours(s).map((e) => e.week + TOUR.every - s.week));
  if (wait) return `Prochain départ dans ${wait} semaine${wait > 1 ? 's' : ''}.`;
  const offer = tourOffer(s);
  if (!offer) {
    const good = s.products.some((p) => p.status === 'market' && (p.score ?? 0) >= TOUR.minScore);
    return good ? 'Tes produits en vente ont déjà tourné : sors-en un nouveau.' : `Il faut un produit en vente noté au moins ${TOUR.minScore}.`;
  }
  return s.cash < offer.cost ? `Il manque ${eur(offer.cost - s.cash)}.` : null;
}

export function startTour(s: GameState): Result {
  const lock = tourLock(s);
  const offer = tourOffer(s);
  if (lock || !offer) return fail(lock ?? 'Aucun produit à présenter.');
  const n = clone(s);
  const { product, cost, fans } = offer;
  post(n, `tournee:${product.id}`, -cost, 'dev', `Tournée · ${product.name}`);
  n.fans += fans;
  log(n, `« ${product.name} » part en tournée : +${num(fans)} fans.`);
  checkMilestones(n);
  return done(n, `« ${product.name} » en tournée : +${num(fans)} fans.`);
}

/** Les salons de la semaine : hype pour les produits en cours, fans pour l'entreprise. */
function holdShows(n: GameState): void {
  for (const b of n.shows.filter((x) => x.week === n.week && !x.done)) {
    const def = STANDS.find((x) => x.id === b.stand)!;
    const sh = showOf(n, b.key);
    const dev = devProducts(n);
    for (const p of dev) p.hype = Math.min(HYPE.max, p.hype + def.hype);
    n.fans += def.fans;
    b.done = true;
    log(n, `Salon ${sh?.label ?? ''} : +${num(def.fans)} fans${dev.length ? `, hype +${def.hype} pour ${dev.map((p) => `« ${p.name} »`).join(' et ')}` : ''}.`);
  }
}

// ------------------------------------------------------------------ Concurrents et gammes (lot 6)

/** Année du calendrier d'une semaine de la partie. */
function yearOfWeek(s: GameState, week: number): number {
  return s.startYear + dateOf(week).year - 1;
}

/** Ventes hebdomadaires des fabricants sans nom (fond du marché) pour une architecture. */
function anonRivals(a: ArchDef, gameYear: number): number {
  return Math.round(a.rivals * (1 + RIVALS_GROWTH * (gameYear - 1)));
}

// ------------------------------------------------------------------ Filiales (lot 16)

/** L'entreprise est en activité cette année-là. */
function companyActive(id: string, year: number): boolean {
  const co = COMPANIES.find((c) => c.id === id);
  return !!co && co.from <= year && (co.to === null || year <= co.to);
}

/** Rachetée à cette semaine ou avant : ses sorties de cette semaine ne te font plus concurrence. */
export function isSubsidiary(s: GameState, company: string, week: number): boolean {
  return s.subsidiaries.some((x) => x.company === company && x.week <= week);
}

/** Part des ventes d'une entreprise reversée pour une semaine (0 si elle a fermé). */
export function subsidiaryIncome(s: GameState, company: string, week: number): number {
  if (!companyActive(company, yearOfWeek(s, week))) return 0;
  const units = s.rivals.filter((r) => r.company === company).reduce((t, r) => t + rivalUnits(r, week), 0);
  return Math.round(units * SUB.margin * SUB.share);
}

/** Unités vendues par une entreprise sur les 48 dernières semaines. */
function yearUnits(s: GameState, company: string): number {
  let u = 0;
  for (let w = Math.max(1, s.week - WEEKS_PER_YEAR); w < s.week; w++) u += s.rivals.filter((r) => r.company === company).reduce((t, r) => t + rivalUnits(r, w), 0);
  return u;
}

/** Prix de rachat : au moins SUB.min, sinon quelques années du revenu que l'entreprise aurait reversé sur un an. */
export function acquirePrice(s: GameState, company: string): number {
  let year = 0;
  for (let w = Math.max(1, s.week - WEEKS_PER_YEAR); w < s.week; w++) year += subsidiaryIncome(s, company, w);
  return Math.max(SUB.min, Math.round(year * SUB.payback));
}

/** Pourquoi le rachat est impossible (null : possible). */
export function acquireLock(s: GameState, company: string): string | null {
  if (locIndex(s.location) < locIndex('usine')) return 'Il faut l’usine.';
  if (s.subsidiaries.some((x) => x.company === company)) return 'Déjà ta filiale.';
  if (!companyActive(company, calYear(s))) return 'Cette entreprise n’existe plus.';
  const price = acquirePrice(s, company);
  if (s.cash < price) return `Il manque ${eur(price - s.cash)}.`;
  return null;
}

export function acquire(s: GameState, company: string): Result {
  const lock = acquireLock(s, company);
  if (lock) return fail(lock);
  const price = acquirePrice(s, company);
  const label = companyDef(company).label;
  const n = clone(s);
  post(n, `acq:${company}`, -price, 'charges', `Rachat · ${label}`);
  const fans = Math.round(SUB.fans * yearUnits(s, company));
  n.fans += fans;
  n.subsidiaries.push({ company, week: n.week, price });
  log(n, `Rachat de ${label} pour ${eur(price)} : c’est maintenant ta filiale.`);
  return done(n, `${label} est ta filiale${fans ? ` (+${num(fans)} fans)` : ''}.`);
}

export function companyDef(id: string) {
  return COMPANIES.find((c) => c.id === id)!;
}

/** Tire les sorties concurrentes d'une semaine (une fois par semaine et par entreprise). */
// ------------------------------------------------------------------ Événements du marché (lot 12)

/** Événement qui démarre une année donnée (historique ou tiré), avant d'être daté. */
export interface EventDraft {
  id: string;
  kind: EventKind;
  target: EventTarget;
  value: number;
  weeks: number;
  title: string;
  lines: string[];
}

const pick = <T,>(xs: readonly T[], r: number): T => xs[Math.min(xs.length - 1, Math.floor(r * xs.length))];

function targetLabel(t: EventTarget): string {
  if (t === 'all') return 'Tous les marchés';
  return ARCHS.find((a) => a.id === t)?.label ?? SLOT_DEFS[t as SlotId]?.label ?? t;
}

function effectText(kind: EventKind, target: EventTarget, value: number): string {
  if (kind === 'shortage') return `${targetLabel(target)} : +${Math.round(value * 100)} %`;
  const pct = Math.round((value - 1) * 100);
  return `${targetLabel(target)} : ventes ${pct >= 0 ? '+' : '−'}${Math.abs(pct)} %`;
}

/** Effet lisible d'un événement en cours : « Consoles : ventes −50 % », « Mémoire : +100 % ». */
export function eventEffect(e: MarketEvent): string {
  return effectText(e.kind, e.target, e.value);
}

/** Événements qui démarrent l'année `year` : l'historique de l'année, sinon 0 ou 1 petit aléa (pur, déterministe). */
export function drawEvents(year: number, startYear = START_YEAR): EventDraft[] {
  const h = HISTORIC_EVENTS.find((e) => e.year === year);
  if (h) {
    const lines = h.kind === 'news' ? [h.fact] : [`${effectText(h.kind, h.target, h.value)} pendant ${h.weeks} semaines.`, h.fact];
    return [{ id: h.id, kind: h.kind, target: h.target, value: h.value, weeks: h.weeks, title: h.title, lines }];
  }
  if (year <= startYear || seeded(`event:${year}`) >= EVENT_DRAW.chance) return [];
  const t = seeded(`event:${year}:type`);
  const r = seeded(`event:${year}:target`);
  const nameR = seeded(`event:${year}:name`);
  if (t < EVENT_DRAW.boom.share + EVENT_DRAW.slump.share) {
    const boom = t < EVENT_DRAW.boom.share;
    const d = boom ? EVENT_DRAW.boom : EVENT_DRAW.slump;
    const archs = ARCHS.filter((a) => a.year <= year);
    // Partie importée qui commence avant le premier produit : rien à toucher.
    if (!archs.length) return [];
    const arch = pick(archs, r);
    const lines = [`${effectText('market', arch.id, d.value)} pendant ${d.weeks} semaines.`];
    return [{ id: `e${year}`, kind: 'market', target: arch.id, value: d.value, weeks: d.weeks, title: `${pick(boom ? EVENT_NAMES.boom : EVENT_NAMES.slump, nameR)} (${arch.label})`, lines }];
  }
  const d = EVENT_DRAW.shortage;
  const fams = Object.values(SLOT_DEFS).filter((sl) => sl.parts.some((c) => c.year <= year));
  if (!fams.length) return [];
  const fam = pick(fams, r);
  const weeks = d.minWeeks + Math.floor(seeded(`event:${year}:weeks`) * (d.maxWeeks - d.minWeeks + 1));
  const target = fam.id as SlotId;
  const lines = [`${effectText('shortage', target, d.value)} pendant ${weeks} semaines.`];
  return [{ id: `e${year}`, kind: 'shortage', target, value: d.value, weeks, title: `${pick(EVENT_NAMES.shortage, nameR)} (${fam.label})`, lines }];
}

/** Événements actifs à la semaine en cours. */
export function activeEvents(s: GameState): MarketEvent[] {
  return s.events.filter((e) => e.start <= s.week && s.week < e.end);
}

/** Multiplicateur de la taille du marché d'une architecture (krachs et booms cumulés, plancher 0,4). */
export function marketMult(s: GameState, arch: ArchId): number {
  const m = activeEvents(s)
    .filter((e) => e.kind === 'market' && (e.target === 'all' || e.target === arch))
    .reduce((a, e) => a * e.value, 1);
  return Math.max(EVENT_LIMITS.marketFloor, m);
}

/** Surcoût d'une famille de composants (pénuries cumulées, plafond +150 %). */
export function shortageOf(s: GameState, slot: SlotId): number {
  const v = activeEvents(s)
    .filter((e) => e.kind === 'shortage' && e.target === slot)
    .reduce((a, e) => a + e.value, 0);
  return Math.min(EVENT_LIMITS.shortageCap, v);
}

/** Facteur du coût de fabrication : 1 + Σ surcoût × part de la famille dans le coût des composants (1 pour un OS). */
export function shortageFactor(s: GameState, p: Pick<Product, 'arch' | 'parts'> & { tune?: Tune[] | null }): number {
  if (archDef(p.arch).software || !p.parts) return 1;
  if (megaprojectsDone(s).some((id) => megaprojectDef(id)?.noShortage)) return 1;
  const slots = slotsOf(p.arch);
  // Lot 27 : la part de chaque famille suit le coût réglé (Éco moins cher, Perf plus cher).
  const costs = p.parts.map((id, i) => (partById(p.arch, i, id)?.cost ?? 0) * TUNE[p.tune?.[i] ?? 'normal'].cost);
  const total = costs.reduce((a, c) => a + c, 0);
  if (!total) return 1;
  return 1 + costs.reduce((a, c, i) => a + (slots[i] ? shortageOf(s, slots[i].id as SlotId) * (c / total) : 0), 0);
}

/** Début d'année : fin des événements échus, puis tirage de l'année (une seule fois). */
function updateEvents(n: GameState): void {
  n.events = n.events.filter((e) => e.end > n.week);
  const y = calYear(n);
  if (y <= n.lastEventYear) return;
  n.lastEventYear = y;
  for (const d of drawEvents(y, n.startYear)) {
    if (d.kind !== 'news') n.events.push({ id: d.id, kind: d.kind, target: d.target, value: d.value, start: n.week, end: n.week + d.weeks, title: d.title });
    const old = n.inbox.filter((i) => i.kind === 'event');
    if (old.length >= 5) n.inbox = n.inbox.filter((i) => i !== old[0]);
    inbox(n, 'event', d.id, d.title, d.lines);
    log(n, `${d.title} : ${d.lines[0]}`);
  }
}

function drawRivals(n: GameState, week: number): void {
  const year = yearOfWeek(n, week);
  for (const co of COMPANIES) {
    if (year < co.from || (co.to !== null && year > co.to)) continue;
    const id = `rv:${co.id}:${week}`;
    if (n.rivals.some((r) => r.id === id) || seeded(`rival:${co.id}:${week}`) >= 1 / co.every) continue;
    const archs = co.archs.filter((a) => a.from <= year && archDef(a.arch).year <= year);
    if (!archs.length) continue;
    const a = archs[Math.floor(seeded(`${id}:a`) * archs.length)];
    const raw = co.quality + (2 * seeded(`${id}:s`) - 1) * RIVAL.spread;
    const score = Math.round(Math.max(1, Math.min(10, raw)) * 10) / 10;
    let name = `${a.model} ${year - Math.max(a.from, archDef(a.arch).year) + 1}`;
    for (const extra of ['Plus', 'Pro', 'Max']) {
      if (!n.rivals.some((r) => r.name === name)) break;
      name = `${name.replace(/ (Plus|Pro)$/, '')} ${extra}`;
    }
    n.rivals.push({ id, company: co.id, arch: a.arch, name, score, week });
  }
  n.rivals.sort((x, y) => x.week - y.week || x.id.localeCompare(y.id));
}

/** Sorties de la semaine : message pour les gros produits et ceux qui te concernent ; ménage des anciennes. */
function releaseRivals(n: GameState): void {
  for (const r of n.rivals.filter((x) => x.week === n.week)) {
    const mine = n.products.some((p) => p.arch === r.arch && (DEV.includes(p.status) || p.status === 'market'));
    if (r.score < RIVAL.bigScore && !mine) continue;
    const co = companyDef(r.company);
    const a = archDef(r.arch);
    log(n, `${co.label} sort ${r.name} (${a.label}) : ${r.score.toLocaleString('fr-FR')}/10.`);
    // Nouvelle non bloquante : on n'en garde que les plus récentes.
    const old = n.inbox.filter((i) => i.kind === 'rival');
    if (old.length >= RIVAL.news) n.inbox = n.inbox.filter((i) => i !== old[0]);
    inbox(n, 'rival', `rival:${r.id}`, `${co.label} sort ${r.name}`, [
      `${a.label} · note ${r.score.toLocaleString('fr-FR')}/10`,
      mine ? 'Il prendra des ventes à tes produits sur cette architecture, surtout s’il est mieux noté.' : 'Un gros produit : le marché de cette architecture sera plus disputé.',
    ]);
  }
  const live = (r: RivalRelease) => r.week > n.week - SALES_CURVE.length;
  const past = n.rivals
    .filter((r) => !live(r))
    .sort((x, y) => y.week - x.week)
    .slice(0, RIVAL.keep);
  n.rivals = n.rivals.filter((r) => live(r) || past.includes(r));
}

/** Multiplicateur de tes ventes face aux produits concurrents en vente sur la même architecture (0,5 à 1). */
export function rivalPressure(s: GameState, p: Product, week: number): number {
  let sum = 0;
  for (const r of s.rivals) {
    const k = week - r.week;
    if (r.arch !== p.arch || k < 0 || k >= SALES_CURVE.length || isSubsidiary(s, r.company, r.week)) continue;
    sum += SALES_CURVE[k] * (r.score / Math.max(1, p.score ?? 1)) ** 2 * RIVAL.weight;
  }
  return Math.max(RIVAL.floor, 1 / (1 + sum));
}

/** Unités vendues par un produit concurrent une semaine donnée. */
export function rivalUnits(r: RivalRelease, week: number): number {
  const k = week - r.week;
  if (k < 0 || k >= SALES_CURVE.length) return 0;
  return Math.round(archDef(r.arch).market * (r.score / 6) ** 2 * SALES_CURVE[k]);
}

/** Nouvelles des concurrents (non bloquantes), la plus récente d'abord. */
export function rivalNews(s: GameState): InboxItem[] {
  return s.inbox.filter((i) => i.kind === 'rival').reverse();
}

/** Sorties annoncées (pas encore parues), les plus proches d'abord. */
export function announcedRivals(s: GameState): RivalRelease[] {
  return s.rivals.filter((r) => r.week > s.week).sort((x, y) => x.week - y.week);
}

/** Sorties parues, les plus récentes d'abord. */
export function releasedRivals(s: GameState): RivalRelease[] {
  return s.rivals.filter((r) => r.week <= s.week).sort((x, y) => y.week - x.week);
}

/** Parts entre les marques connues (toi et les entreprises), toutes architectures, sur les dernières semaines. */
export function companyShares(s: GameState): { id: string; label: string; share: number }[] {
  const units = new Map<string, number>();
  const add = (k: string, v: number) => units.set(k, (units.get(k) ?? 0) + v);
  for (let w = Math.max(1, s.week - RIVAL.shareWeeks); w < s.week; w++) {
    for (const p of s.products) add('toi', p.history.find((h) => h.week === w)?.units ?? 0);
    for (const r of s.rivals) add(isSubsidiary(s, r.company, r.week) ? 'toi' : r.company, rivalUnits(r, w));
  }
  const total = [...units.values()].reduce((a, v) => a + v, 0);
  const label = (id: string) => (id === 'toi' ? s.companyName : companyDef(id).label);
  return [...units.entries()]
    .filter(([id, v]) => v > 0 || id === 'toi')
    .map(([id, v]) => ({ id, label: label(id), share: total ? v / total : 0 }))
    .sort((x, y) => y.share - x.share);
}

/** Réputation d'une gamme : moyenne pondérée (3, 2, 1) des derniers produits sortis ; null si aucun. */
export function lineReputation(s: GameState, line: string, exclude?: string): number | null {
  const k = line.toLowerCase();
  return reputationOf(s.products.filter(p => p.id !== exclude && p.line.toLowerCase() === k));
}

function reputationOf(products: Product[]): number | null {
  const sold = products
    .filter(p => (p.status === 'market' || p.status === 'retired') && p.score !== null)
    .sort((x, y) => (y.releaseWeek ?? 0) - (x.releaseWeek ?? 0))
    .slice(0, LINE.weights.length);
  if (!sold.length) return null;
  const w = LINE.weights.slice(0, sold.length);
  return Math.round((sold.reduce((a, p, i) => a + p.score! * w[i], 0) / w.reduce((a, v) => a + v, 0)) * 10) / 10;
}

/** Effet d'une réputation : multiplicateur de ventes et hype de départ. */
export function lineEffect(rep: number | null): { sales: number; hype: number } {
  if (rep === null) return { sales: 1, hype: 0 };
  const sales = Math.round(Math.max(LINE.min, Math.min(LINE.max, 1 + (rep - 6) * LINE.sales)) * 100) / 100;
  const hype = rep >= LINE.hypeFrom ? Math.min(LINE.hypeMax, Math.round((rep - 6) * LINE.hypePerPoint)) : 0;
  return { sales, hype };
}

/** Gammes d'une architecture, avec leur réputation et leur nombre de produits. */
export function linesFor(s: GameState, arch?: ArchId): { line: string; arch: ArchId; reputation: number | null; count: number }[] {
  return [...groupLines(s.products, arch).values()].map(group => ({
    line: group[0].line,
    arch: group[0].arch,
    reputation: reputationOf(group),
    count: group.length,
  }));
}

/** Un seul parcours du catalogue, même avec une gamme différente par produit. */
function groupLines(products: Product[], arch?: ArchId): Map<string, Product[]> {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    if (arch && p.arch !== arch) continue;
    const key = p.line.toLowerCase();
    const group = groups.get(key);
    if (group) group.push(p);
    else groups.set(key, [p]);
  }
  return groups;
}

/** Nom proposé pour le produit suivant d'une gamme : « Atlas 2 », « Atlas 3 »… */
export function nextLineName(s: GameState, line: string): string {
  const taken = (x: string) => s.products.some((p) => p.name.toLowerCase() === x.toLowerCase());
  let k = s.products.filter((p) => p.line.toLowerCase() === line.toLowerCase()).length + 1;
  while (taken(`${line} ${k}`)) k += 1;
  return `${line} ${k}`;
}

// ------------------------------------------------------------------ Carrière (lot 7)

const released = (s: GameState) => s.products.filter((p) => p.status === 'market' || p.status === 'retired');

/** Part de chaque architecture où tu as vendu, sur les dernières semaines (tes unités / toutes les unités). */
export function archShares(s: GameState): Map<ArchId, number> {
  const from = Math.max(1, s.week - RIVAL.shareWeeks);
  const mine = new Map<ArchId, number>();
  for (const p of s.products) {
    // L’historique est chronologique, y compris après un import.
    for (let i = p.history.length - 1; i >= 0; i--) {
      const h = p.history[i];
      if (h.week < from) break;
      if (h.week < s.week) mine.set(p.arch, (mine.get(p.arch) ?? 0) + h.units);
    }
  }
  const out = new Map<ArchId, number>();
  for (const [arch, units] of mine) {
    // Ventes concurrentes de chaque semaine de la fenêtre, même celles où tu ne vendais pas encore (même formule que tick).
    const a = archDef(arch);
    let rivals = 0;
    for (let w = from; w < s.week; w++) rivals += anonRivals(a, dateOf(w).year) + s.rivals.filter((r) => r.arch === arch).reduce((t, r) => t + rivalUnits(r, w), 0);
    out.set(arch, units + rivals ? units / (units + rivals) : 0);
  }
  return out;
}

function milestoneValue(s: GameState, id: string): number {
  // Beaucoup de jalons ne dépendent que d’un compteur de l’entreprise.
  switch (id) {
    case 'premier-produit':
    case 'produits-10':
    case 'produits-50':
      return released(s).length;
    case 'note-8':
    case 'note-9':
      return Math.max(0, ...released(s).map((p) => p.score ?? 0));
    case 'note-10':
      return released(s).filter((p) => (p.score ?? 0) >= 10).length;
    case 'cash-100k':
    case 'cash-1m':
    case 'cash-10m':
    case 'cash-100m':
      return s.cash;
    case 'fans-10k':
    case 'fans-100k':
    case 'fans-1m':
      return s.fans;
    case 'part-25':
    case 'part-75':
      return Math.floor(Math.max(0, ...archShares(s).values()) * 100);
    case 'archs-5':
      return new Set(released(s).map((p) => p.arch)).size;
    case 'atelier':
    case 'usine':
      return locIndex(s.location);
    case 'equipe-8':
      return s.staff.length;
    case 'recherches-25':
      return s.researched.length;
    case 'contrats-10':
      return s.ledger.filter((e) => e.id.endsWith(':paie')).length;
    case 'stands-5':
      return s.ledger.filter((e) => e.id.endsWith(':stand')).length;
    case 'gamme-3':
    case 'gamme-5':
      return Math.max(0, ...[...groupLines(released(s)).values()].map(group => group.length));
    case 'gamme-rep-8':
      return Math.round(Math.max(0, ...[...groupLines(released(s)).values()].map(group => reputationOf(group) ?? 0)) * 10);
    case 'invest-1':
    case 'invest-tous':
      return s.investments.length;
    case 'chantier-1':
    case 'chantiers-3':
    case 'chantiers-6':
      return megaprojectsDone(s).length;
    default:
      return 0;
  }
}

export function milestoneDef(id: string): MilestoneDef {
  return MILESTONES.find((m) => m.id === id)!;
}

/** Progression d'un jalon : valeur actuelle et valeur à atteindre. */
export function milestoneProgress(s: GameState, id: string): { value: number; target: number } {
  return { value: milestoneValue(s, id), target: milestoneDef(id).target };
}

export function milestoneReached(s: GameState, id: string): boolean {
  const p = milestoneProgress(s, id);
  return p.value >= p.target;
}

/** Texte d'une récompense : « +2 000 fans », « +20 000 € ». */
export function rewardText(m: MilestoneDef): string {
  return [m.reward.cash ? `+${eur(m.reward.cash)}` : '', m.reward.fans ? `+${num(m.reward.fans)} fans` : ''].filter(Boolean).join(' · ');
}

/** Jalons atteints : date, récompense unique, journal et nouvelle non bloquante. */
function checkMilestones(n: GameState): void {
  for (const m of MILESTONES) {
    if (n.milestones.some((x) => x.id === m.id) || !milestoneReached(n, m.id)) continue;
    n.milestones.push({ id: m.id, week: n.week });
    if (m.reward.cash) post(n, `ms:${m.id}`, m.reward.cash, 'vente', `Jalon · ${m.label}`);
    if (m.reward.fans) n.fans += m.reward.fans;
    log(n, `Jalon atteint : ${m.label}${rewardText(m) ? ` (${rewardText(m)})` : ''}.`);
    const old = n.inbox.filter((i) => i.kind === 'milestone');
    if (old.length >= CAREER.news) n.inbox = n.inbox.filter((i) => i !== old[0]);
    inbox(n, 'milestone', `ms:${m.id}`, `Jalon atteint : ${m.label}`, rewardText(m) ? [rewardText(m)] : []);
  }
}

/** Jalons déjà vrais au chargement d'une partie d'avant la 0.16 : marqués, sans récompense. */
export function retroMilestones(s: GameState): GameState['milestones'] {
  return MILESTONES.filter((m) => milestoneReached(s, m.id)).map((m) => ({ id: m.id, week: s.week, retro: true }));
}

export function investmentDef(id: string): InvestmentDef | undefined {
  return INVESTMENTS.find((i) => i.id === id);
}

/** Pourquoi un investissement n'est pas encore possible (null : possible, hors argent). */
export function investmentLock(s: GameState, def: InvestmentDef): string | null {
  if (locIndex(s.location) < locIndex(def.location)) return needLocation(def.location);
  if (def.year && calYear(s) < def.year) return `Apparaît en ${def.year}.`;
  if (def.fans && s.fans < def.fans) return `Il faut ${num(def.fans)} fans.`;
  return null;
}

/** Entretien hebdomadaire des investissements actifs. */
// ------------------------------------------------------------------ Logistique et export (lot 22)

/** Pourquoi une route d'export ne peut pas s'ouvrir (null : possible, hors argent). */
export function routeLock(s: GameState, id: string): string | null {
  const r = ROUTES.find((x) => x.id === id);
  if (!r) return 'Route inconnue.';
  if (locIndex(s.location) < locIndex(r.location)) return needLocation(r.location);
  if (s.fans < r.fans) return `Il faut ${num(r.fans)} fans.`;
  return null;
}

export function openRoute(s: GameState, id: string): Result {
  const r = ROUTES.find((x) => x.id === id);
  if (!r) return fail('Route inconnue.');
  if (s.routes.includes(id)) return fail('Route déjà ouverte.');
  const lock = routeLock(s, id);
  if (lock) return fail(lock);
  if (s.cash < r.setup) return fail(`Il manque ${eur(r.setup - s.cash)}.`);
  const n = clone(s);
  // Rang de cette ouverture (une route fermée puis rouverte repaie sa mise en place) : écriture unique.
  const k = n.ledger.filter((e) => e.id.startsWith(`route:${id}:`)).length + 1;
  post(n, `route:${id}:${k}`, -r.setup, 'investissement', `Logistique · ${r.label}`);
  n.routes.push(id);
  log(n, `${r.label} : ouverte (${eur(r.setup)}, ${eur(r.weekly)} par semaine).`);
  return done(n, `Route ouverte · ${r.label} : ventes +${Math.round(r.bonus * 100)} %.`);
}

export function closeRoute(s: GameState, id: string): Result {
  const r = ROUTES.find((x) => x.id === id);
  if (!r || !s.routes.includes(id)) return fail('Route non ouverte.');
  const n = clone(s);
  n.routes = n.routes.filter((x) => x !== id);
  log(n, `${r.label} : fermée.`);
  return done(n, `Route fermée · ${r.label}.`);
}

/** Entretien hebdomadaire des routes ouvertes. */
export function routesUpkeep(s: GameState): number {
  const base = ROUTES.filter((r) => s.routes.includes(r.id)).reduce((t, r) => t + r.weekly, 0);
  return Math.round(base * Math.max(0, 1 + bonus(s, 'routeCost')));
}

/** Bonus de ventes des routes ouvertes pour un produit en vente depuis `age` semaines (le bateau arrive plus tard). */
export function exportBoost(s: GameState, age: number): number {
  const shift = bonus(s, 'shipDelay');
  const extra = bonus(s, 'export');
  // `delay` est la semaine de vente (1re = âge 0) à partir de laquelle la route agit : bateau dès la 6e semaine, soit l'âge 5.
  const from = (r: (typeof ROUTES)[number]) => (r.delay ? Math.max(0, r.delay + shift - 1) : 0);
  return 1 + ROUTES.filter((r) => s.routes.includes(r.id) && age >= from(r)).reduce((t, r) => t + r.bonus + extra, 0);
}

/** Redevances des brevets pour une semaine : unités vendues par les concurrents (hors filiales) × redevance de la catégorie. */
export function patentIncome(s: GameState, week: number): number {
  const patents = UPGRADES.filter((u) => u.effect === 'patent' && s.researched.includes(`up:${u.id}`));
  if (!patents.length) return 0;
  let total = 0;
  for (const r of s.rivals) {
    if (isSubsidiary(s, r.company, r.week)) continue;
    const cat = archDef(r.arch).category;
    const fee = patents.filter((u) => u.target === cat).reduce((t, u) => t + u.value, 0);
    if (fee) total += rivalUnits(r, week) * fee;
  }
  return Math.round(total);
}

export function weeklyUpkeep(s: GameState): number {
  return INVESTMENTS.filter((i) => s.investments.includes(i.id)).reduce((a, i) => a + i.upkeep, 0);
}

export function buyInvestment(s: GameState, id: string): Result {
  const def = investmentDef(id);
  if (!def) return fail('Investissement inconnu.');
  if (s.investments.includes(id)) return fail('Déjà acquis.');
  const lock = investmentLock(s, def);
  if (lock) return fail(lock);
  if (s.cash < def.price) return fail('Pas assez d’argent.');
  const n = clone(s);
  const k = (n.bought[id] ?? 0) + 1;
  n.bought[id] = k;
  post(n, k === 1 ? `inv:${id}` : `inv:${id}:${k}`, -def.price, 'investissement', `Investissement · ${def.label}`);
  const fab = fabOf(n);
  n.investments.push(id);
  rescaleFab(n, fab);
  log(n, `Investissement : ${def.label} (${eur(def.price)}, entretien ${eur(def.upkeep)} par semaine).`);
  checkMilestones(n);
  return done(n, `${def.label} : c’est fait. Entretien : ${eur(def.upkeep)} par semaine.`);
}

/** Un investissement de fabrication change aussi le coût des produits déjà en vente (l'historique ne bouge pas). */
function rescaleFab(n: GameState, before: number): void {
  const after = fabOf(n);
  if (after === before) return;
  for (const p of n.products) if (p.status === 'market') p.unitCost = Math.round((p.unitCost * after) / before);
}

/** Arrête un investissement : plus d'entretien ni de bonus, le prix n'est pas remboursé. */
export function stopInvestment(s: GameState, id: string): Result {
  const def = investmentDef(id);
  if (!def || !s.investments.includes(id)) return fail('Investissement inactif.');
  const n = clone(s);
  const fab = fabOf(n);
  n.investments = n.investments.filter((x) => x !== id);
  rescaleFab(n, fab);
  log(n, `Investissement arrêté : ${def.label}.`);
  return done(n, `${def.label} arrêté.`);
}

/** Nouvelles de jalon (non bloquantes), la plus récente d'abord. */
export function milestoneNews(s: GameState): InboxItem[] {
  return s.inbox.filter((i) => i.kind === 'milestone').reverse();
}

/** Le jalon non atteint le plus avancé. */
export function nextMilestone(s: GameState): { def: MilestoneDef; value: number; target: number } | null {
  let best: { def: MilestoneDef; value: number; target: number } | null = null;
  for (const def of MILESTONES) {
    if (s.milestones.some((x) => x.id === def.id)) continue;
    const p = milestoneProgress(s, def.id);
    if (p.value >= p.target) continue;
    if (!best || p.value / p.target > best.value / best.target) best = { def, ...p };
  }
  return best;
}

/** Jalon atteignable sans changer de lieu. */
function milestoneOpen(s: GameState, id: string): boolean {
  const invest = INVESTMENTS.filter((d) => !investmentLock(s, d)).length;
  switch (id) {
    case 'atelier':
    case 'usine':
      return false;
    case 'equipe-8':
      return locationDef(s.location).seats >= milestoneDef(id).target;
    case 'invest-1':
    case 'invest-tous':
      return invest >= milestoneDef(id).target;
    case 'chantier-1':
    case 'chantiers-3':
    case 'chantiers-6':
      return MEGAPROJECTS.filter((d) => calYear(s) >= d.year && locIndex(s.location) >= locIndex(d.location)).length >= milestoneDef(id).target;
    default:
      return true;
  }
}

/** Jalons proches qui rapportent des fans (lot 51) : trois au plus, le plus avancé d'abord, une ligne gardée pour les gammes. */
export function fanMilestones(s: GameState): { def: MilestoneDef; value: number; target: number }[] {
  // Le premier investissement avance avec la caisse, pas avec un compteur qui reste à 0.
  const cheapest = Math.min(...INVESTMENTS.filter((d) => !investmentLock(s, d)).map((d) => d.price));
  const share = (x: { def: MilestoneDef; value: number; target: number }) => (x.def.id === 'invest-1' ? Math.min(1, s.cash / cheapest) : x.value / x.target);
  const all = MILESTONES.filter((def) => def.reward.fans && !s.milestones.some((x) => x.id === def.id) && milestoneOpen(s, def.id))
    .map((def) => ({ def, ...milestoneProgress(s, def.id) }))
    .filter((x) => x.value < x.target)
    .sort((a, b) => share(b) - share(a));
  // Une gamme à peine commencée resterait en bas de la liste, alors qu'elle change le plus l'attente.
  const top = all.slice(0, 3);
  const line = all.find((x) => x.def.id === 'gamme-5');
  return line && !top.includes(line) ? [...top.slice(0, 2), line] : top;
}

// ------------------------------------------------------------------ Statistiques

type Expenses = { dev: number; recall: number; /** Encre déjà vendue (lot 68) : une recette, comptée à part des ventes. */ ink: number };

/** Un passage sur le grand livre pour tout le catalogue, y compris les campagnes et l'encre. */
export function productExpenses(s: GameState): Map<string, Expenses> {
  const byProduct = new Map<string, Expenses>();
  for (const e of s.ledger) {
    if (e.kind !== 'dev' && e.kind !== 'charges') continue;
    const match = /^([^:]+):(dev|modules|pub:.+|rappel)$/.exec(e.id);
    if (!match) continue;
    const [, id, kind] = match;
    const costs = byProduct.get(id) ?? { dev: 0, recall: 0, ink: 0 };
    if (kind === 'rappel') costs.recall -= e.amount;
    else costs.dev -= e.amount;
    byProduct.set(id, costs);
  }
  for (const p of s.products) {
    const ink = p.arch === INK.arch ? inkTotal(p, inkCostOf(p), s.week) : 0;
    if (ink) byProduct.set(p.id, { ...(byProduct.get(p.id) ?? { dev: 0, recall: 0 }), ink });
  }
  return byProduct;
}

export function productReport(p: Product, expenses: Map<string, Expenses>) {
  const { dev, recall, ink } = expenses.get(p.id) ?? { dev: 0, recall: 0, ink: 0 };
  const totals = productTotals(p);
  return { ...totals, dev, recall, ink, net: totals.profit + ink - dev - recall };
}

export function incomeSources(s: GameState, weeks = WEEKS_PER_YEAR) {
  const result = { products: 0, patents: 0, contracts: 0, subsidiaries: 0, milestones: 0, platforms: 0, ink: 0 };
  for (const e of s.ledger) {
    if (e.kind !== 'vente' || e.week < s.week - weeks || e.week >= s.week) continue;
    if (e.id.startsWith('brevets:')) result.patents += e.amount;
    else if (e.id.startsWith('plateformes:')) result.platforms += e.amount;
    else if (e.id.startsWith('encre:')) result.ink += e.amount;
    else if (e.id.startsWith('filiales:')) result.subsidiaries += e.amount;
    else if (e.id.startsWith('ms:')) result.milestones += e.amount;
    else if (e.id.endsWith(':paie')) result.contracts += e.amount;
    else result.products += e.amount;
  }
  return result;
}

export function devCostOf(s: GameState, p: Product): number {
  return productExpenses(s).get(p.id)?.dev ?? 0;
}

export function productTotals(p: Product): { units: number; revenue: number; cost: number; profit: number; share: number } {
  let units = 0, revenue = 0, cost = 0, rivals = 0;
  for (const h of p.history) {
    units += h.units;
    revenue += h.revenue;
    cost += h.cost;
    rivals += h.rivals;
  }
  return { units, revenue, cost, profit: revenue - cost, share: units + rivals ? units / (units + rivals) : 0 };
}

/** Part de marché de la dernière semaine écoulée, tous produits confondus. */
export function marketShare(s: GameState): number {
  let ours = 0;
  // Les concurrents sont propres à chaque architecture : comptés une fois, même avec plusieurs produits en vente.
  const rivals = new Map<ArchId, number>();
  for (const p of s.products) {
    const h = p.history.find((x) => x.week === s.week - 1);
    if (!h) continue;
    ours += h.units;
    rivals.set(p.arch, h.rivals);
  }
  const all = ours + [...rivals.values()].reduce((a, v) => a + v, 0);
  return all ? ours / all : 0;
}

/** Entrées, sorties et trésorerie de chaque semaine écoulée, d'après le grand livre. */
export function weekLedger(s: GameState, limit = s.week): { week: number; income: number; spend: number; cash: number }[] {
  const start = Math.max(1, s.week - limit);
  const out = Array.from({ length: s.week - start }, (_, i) => ({ week: start + i, income: 0, spend: 0, cash: 0 }));
  let cash = START_CASH;
  for (const e of s.ledger) {
    if (e.week < start) cash += e.amount;
    else if (e.week < s.week) {
      const row = out[e.week - start];
      if (e.amount > 0) row.income += e.amount;
      else row.spend -= e.amount;
    }
  }
  for (const row of out) {
    cash += row.income - row.spend;
    row.cash = cash;
  }
  return out;
}

/** Résultat net de la dernière semaine écoulée. */
export function lastWeekNet(s: GameState): number {
  return s.ledger.filter((e) => e.week === s.week - 1).reduce((a, e) => a + e.amount, 0);
}

/** Ce que propose le bouton principal. */
export type NextAction =
  | { kind: 'inbox'; item: InboxItem }
  | { kind: 'hardware' | 'style' | 'release'; product: Product }
  | { kind: 'dev'; product: Product }
  | { kind: 'contract'; contract: Contract }
  | { kind: 'new' };

export function nextAction(s: GameState): NextAction {
  const ps = devProducts(s);
  const rel = ps.find((p) => p.status === 'review');
  if (rel) return { kind: 'release', product: rel };
  const item = s.inbox.find((i) => i.kind !== 'review' && !isNews(i));
  if (item) return { kind: 'inbox', item };
  const hw = ps.find((p) => p.status === 'needHardware');
  if (hw) return { kind: 'hardware', product: hw };
  const st = ps.find((p) => p.status === 'needStyle');
  if (st) return { kind: 'style', product: st };
  if (projectCount(s) >= locationDef(s.location).parallel) return ps[0] ? { kind: 'dev', product: ps[0] } : { kind: 'contract', contract: activeContracts(s)[0] };
  return { kind: 'new' };
}

/** Charges fixes d'une semaine : loyer, salaires, entretien et logistique. */
export function fixedCosts(s: GameState): number {
  const c = weeklyCosts(s);
  return c.rent + c.salaries + weeklyUpkeep(s) + routesUpkeep(s);
}

/** Lancement le moins cher parmi les produits débloqués. */
const cheapestLaunch = (s: GameState) => Math.min(...ARCHS.filter((a) => s.archs.includes(a.id)).map((a) => launchCost(s, a.id)));

/** Raison pour laquelle le redressement (lot 50) n'est pas possible. */
export function restructureLock(s: GameState): string | null {
  if (bankrupt(s)) return null;
  const limit = DISTRESS.offerWeeks * fixedCosts(s);
  return s.cash < 0 && -s.cash >= limit ? null : `Possible à partir de ${shortEur(limit)} de dette.`;
}

/** Caisse après un redressement : de quoi relancer quelques produits. */
export const restructureCash = (s: GameState) => Math.max(START_CASH, DISTRESS.launches * cheapestLaunch(s));

/** Projet gardé par un redressement : le plus avancé. */
export function restructureKeeps(s: GameState): Product | null {
  const order: ProductStatus[] = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'];
  return devProducts(s).reduce<Product | null>((best, p) => {
    const d = best ? order.indexOf(p.status) - order.indexOf(best.status) || p.phaseWeek - best.phaseWeek : 1;
    return d > 0 ? p : best;
  }, null);
}

/** Redressement (lot 50) : dette effacée contre un retour au garage ; ce qui coûte chaque semaine s'arrête. */
export function restructure(s: GameState): Result {
  const lock = restructureLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const kept = restructureKeeps(s)?.id;
  const gone = new Set(devProducts(s).filter((p) => p.id !== kept).map((p) => p.id));
  n.products = n.products.filter((p) => !gone.has(p.id));
  n.inbox = n.inbox.filter((i) => i.ref === null || !gone.has(i.ref));
  n.contracts = n.contracts.filter((c) => c.status !== 'active');
  n.megaprojects = n.megaprojects.map((m) => (m.status === 'building' ? { ...m, status: 'paused' } : m));
  // Avant de quitter le lieu : seule la remise des investissements part, comme dans `stopInvestment`.
  const fab = fabOf(n);
  n.investments = [];
  rescaleFab(n, fab);
  n.location = 'garage';
  n.staff = [];
  n.routes = [];
  n.fans = Math.round(n.fans * (1 - DISTRESS.fans));
  const k = n.ledger.filter((e) => e.id.startsWith('redressement:')).length + 1;
  post(n, `redressement:${k}`, restructureCash(s) - s.cash, 'investissement', 'Redressement · dette effacée');
  log(n, `Redressement : retour au garage, dette effacée. ${num(s.fans - n.fans)} fans sont partis.`);
  return done(n, `Dette effacée. Tu repars du garage avec ${shortEur(n.cash)}.`);
}

/** Faillite : rien en vente ni en développement, aucun contrat possible, et plus de quoi lancer le moins cher des produits. */
export function bankrupt(s: GameState): boolean {
  if (devProduct(s) || activeContracts(s).length || s.products.some((p) => p.status === 'market')) return false;
  if (contractOffers(s).some((c) => !contractLock(s, c))) return false;
  return s.cash < cheapestLaunch(s);
}
