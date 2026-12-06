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
  EFFORT,
  EXPECTED,
  FANS_PER_SCORE2,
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
  WEEKS_PER_MONTH,
  WEEKS_PER_YEAR,
  slotsOf,
  styleOf,
  type ArchDef,
  type ArchId,
  type AudienceDef,
  type AudienceId,
  type ComponentDef,
  type LocationDef,
  type LocationId,
  type PriceId,
  type Role,
  type UpgradeEffect,
} from '../content/hardware';

// ------------------------------------------------------------------ État

export type ProductStatus = 'conception' | 'needHardware' | 'prototype' | 'needStyle' | 'finitions' | 'review' | 'market' | 'retired';

export interface Style {
  shape: string;
  finish: string;
  color: string;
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
  effort: number[] | null;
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
}

export interface LedgerEntry {
  id: string;
  week: number;
  amount: number;
  kind: 'dev' | 'vente' | 'fabrication' | 'charges';
  label: string;
}

export interface InboxItem {
  id: string;
  kind: 'review' | 'report' | 'unlock';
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

export interface GameState {
  version: number;
  week: number;
  cash: number;
  fans: number;
  products: Product[];
  ledger: LedgerEntry[];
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
}

export type Result = { ok: true; state: GameState; message?: string } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const done = (state: GameState, message?: string): Result => ({ ok: true, state, message });
const clone = (s: GameState): GameState => structuredClone(s);

// ------------------------------------------------------------------ Outils

const nfInt = new Intl.NumberFormat('fr-FR');
const nfDec = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function eur(cents: number): string {
  const v = cents / 100;
  return `${Number.isInteger(v) ? nfInt.format(v) : nfDec.format(v)} €`;
}

export function num(n: number): string {
  return nfInt.format(n);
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
  return slotsOf('pc').reduce((a, sl) => a + Math.max(...sl.parts.filter((c) => c.year <= year).map((c) => c.tech)), 0);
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

function inbox(n: GameState, kind: InboxItem['kind'], ref: string | null, title: string, lines: string[] = []): void {
  n.inbox.push({ id: newId(n, 'i'), kind, ref, title, lines });
}

function getP(n: GameState, id: string): Product {
  return n.products.find((p) => p.id === id)!;
}

// ------------------------------------------------------------------ Création

export function createGame(): GameState {
  const n: GameState = {
    version: GAME_VERSION,
    week: 1,
    cash: START_CASH,
    fans: 0,
    products: [],
    ledger: [],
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
  };
  log(n, `${START_YEAR} : tu ouvres ton atelier dans un garage avec 15 000 €. Premier objectif : concevoir une calculatrice.`);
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
export function nextLocation(s: GameState): LocationDef | null {
  const i = LOCATIONS.findIndex((l) => l.id === s.location);
  return LOCATIONS[i + 1] ?? null;
}

/** Ce qui manque pour déménager (null si possible). */
export function moveLock(s: GameState, loc: LocationDef): string | null {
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
  return UPGRADES.filter((u) => u.effect === effect && s.researched.includes(`up:${u.id}`)).reduce((a, u) => a + u.value, 0);
}

/** Multiplicateur de fabrication : lieu (usine) et améliorations. */
export function fabOf(s: GameState): number {
  return locationDef(s.location).fab * (1 + bonus(s, 'fab'));
}

/** Points de recherche attendus cette semaine : développement en cours et chercheurs. */
export function researchPerWeek(s: GameState): { dev: number; staff: number } {
  const dev = devProducts(s)
    .filter((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions')
    .reduce((a, p) => a + RESEARCH.dev[phaseIndex(p)], 0);
  return { dev, staff: Math.round(s.staff.reduce((a, e) => a + e.research, 0) * RESEARCH.perStat) };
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
}

export function partCost(c: ComponentDef): number {
  return Math.round(c.tech * RESEARCH.partFactor);
}

/** Toutes les recherches, avec leur état pour cette partie. */
export function researchItems(s: GameState): ResearchItem[] {
  const year = calYear(s);
  const order = LOCATIONS.map((l) => l.id);
  const items: ResearchItem[] = [];
  for (const a of ARCHS.filter((x) => x.research > 0)) {
    const lock =
      year < a.year
        ? `Apparaît en ${a.year}.`
        : order.indexOf(s.location) < order.indexOf(a.location)
          ? `Il faut l’${locationDef(a.location).label.toLowerCase()}.`
          : s.fans < a.fans
            ? `Il faut ${num(a.fans)} fans.`
            : null;
    const doneA = s.archs.includes(a.id);
    items.push({ id: `arch:${a.id}`, kind: 'arch', label: a.label, blurb: a.blurb, group: '', cost: a.research, state: doneA ? 'done' : lock ? 'locked' : 'ready', lock: doneA ? null : lock });
  }
  for (const sl of [...slotsOf('pc'), ...slotsOf('os')]) {
    for (const c of sl.parts.filter((x) => !freePart(x))) {
      const id = `part:${c.id}`;
      const doneP = s.researched.includes(id);
      const lock = c.year > year ? `Sort en ${c.year}.` : null;
      items.push({ id, kind: 'part', label: c.label, blurb: `${sl.label} · ${c.year} · Technique ${c.tech}`, group: sl.label, cost: partCost(c), state: doneP ? 'done' : lock ? 'locked' : 'ready', lock: doneP ? null : lock, year: c.year });
    }
  }
  for (const u of UPGRADES) {
    const id = `up:${u.id}`;
    const doneU = s.researched.includes(id);
    const req = u.requires ? UPGRADES.find((x) => x.id === u.requires)! : null;
    const lock = req && !s.researched.includes(`up:${req.id}`) ? `Après « ${req.label} ».` : null;
    items.push({ id, kind: 'upgrade', label: u.label, blurb: u.blurb, group: '', cost: u.cost, state: doneU ? 'done' : lock ? 'locked' : 'ready', lock: doneU ? null : lock });
  }
  return items;
}

/** Identifiants de recherche connus (validation des sauvegardes). */
export const RESEARCH_IDS: string[] = [
  ...ARCHS.filter((a) => a.research > 0).map((a) => `arch:${a.id}`),
  ...ALL_PARTS.filter((c) => !freePart(c)).map((c) => `part:${c.id}`),
  ...UPGRADES.map((u) => `up:${u.id}`),
];

export function research(s: GameState, id: string): Result {
  const it = researchItems(s).find((x) => x.id === id);
  if (!it) return fail('Recherche inconnue.');
  if (it.state === 'done') return fail('Déjà recherché.');
  if (it.lock) return fail(it.lock);
  if (s.rp < it.cost) return fail(`Il manque ${num(it.cost - s.rp)} points de recherche.`);
  const n = clone(s);
  n.rp -= it.cost;
  n.researched.push(id);
  if (it.kind === 'arch') {
    const aid = id.slice(5) as ArchId;
    if (!n.archs.includes(aid)) n.archs.push(aid);
  }
  log(n, `Recherche terminée : ${it.label}.`);
  return done(n, `Recherche terminée : ${it.label}.`);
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
export function waitingDecision(s: GameState): boolean {
  return devProducts(s).some((p) => p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review');
}

export function archLock(s: GameState, a: ArchDef): string | null {
  if (s.archs.includes(a.id)) return null;
  if (calYear(s) < a.year) return `Apparaît en ${a.year}.`;
  if (a.location !== 'garage' && s.location !== a.location) return `Il faut l’${locationDef(a.location).label.toLowerCase()}.`;
  if (s.fans < a.fans) return `Il faut ${num(a.fans)} fans.`;
  return `À rechercher : ${num(a.research)} points.`;
}

/** Composants utilisables : sortis cette année ou avant, et recherchés (sauf ceux de 1970). */
export function partsAvailable(s: GameState, arch: ArchId, slot: number): ComponentDef[] {
  const year = calYear(s);
  return slotsOf(arch)[slot].parts.filter((c) => c.year <= year && (freePart(c) || s.researched.includes(`part:${c.id}`)));
}

/** Prochaine année où sortent de nouveaux composants (null : plus rien de prévu). */
export function nextPartYear(s: GameState): number | null {
  const year = calYear(s);
  const ys = ALL_PARTS.map((c) => c.year).filter((y) => y > year);
  return ys.length ? Math.min(...ys) : null;
}

/** Composants sortis mais pas encore recherchés, pour un emplacement. */
export function partsToResearch(s: GameState, arch: ArchId, slot: number): ComponentDef[] {
  const year = calYear(s);
  return slotsOf(arch)[slot].parts.filter((c) => !freePart(c) && c.year <= year && !s.researched.includes(`part:${c.id}`));
}

export function partById(arch: ArchId, slot: number, id: string): ComponentDef | undefined {
  return slotsOf(arch)[slot].parts.find((c) => c.id === id);
}

/** Affinité affichée : connue après une première sortie sur ce couple, sinon « ? ». */
export function affinityKnown(s: GameState, arch: ArchId, audience: AudienceId): boolean {
  return s.known.includes(`${arch}:${audience}`);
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
export function phasePoints(p: Product, phase: number, era = 1): { tech: number; design: number } {
  const k = archDef(p.arch).weeksMult;
  const scale = (v: { tech: number; design: number }) => ({ tech: Math.round(v.tech * k), design: Math.round(v.design * k) });
  if (phase === 0) return scale({ tech: 12 * era, design: 12 * era });
  if (phase === 1) {
    const tech = (p.parts ?? []).reduce((a, id, i) => a + (partById(p.arch, i, id)?.tech ?? 0) * EFFORT.mult[p.effort?.[i] ?? 2], 0);
    return scale({ tech: Math.round(tech), design: 6 * era });
  }
  const st = styleOf(p.arch);
  const aud = audienceDef(p.audience);
  const shape = st.shapes.find((x) => x.id === p.style?.shape)?.design ?? 0;
  const finish = st.finishes.find((x) => x.id === p.style?.finish)?.design ?? 0;
  const color = p.style && aud.colors.includes(p.style.color) ? 8 : 2;
  return scale({ tech: 6 * era, design: (shape + finish + color) * era });
}

/** Multiplicateur d'époque d'un produit : le style et la conception valent plus quand la technique progresse. */
export function eraOf(s: GameState, p: Product): number {
  return eraTech(s.startYear + dateOf(p.startWeek).year - 1) / eraTech(START_YEAR);
}

/** Coût de fabrication d'une unité ; `fab` = remise de la chaîne de montage (usine). */
export function unitCostOf(p: Product, fab = 1): number {
  const st = styleOf(p.arch);
  const a = archDef(p.arch);
  const finish = st.finishes.find((x) => x.id === p.style?.finish)?.cost ?? 0;
  if (a.software) return finish;
  const shape = st.shapes.find((x) => x.id === p.style?.shape)?.cost ?? 0;
  const parts = (p.parts ?? []).reduce((a2, id, i) => a2 + (partById(p.arch, i, id)?.cost ?? 0), 0) * a.unitMult;
  return Math.round(((parts + shape + finish) * fab) / 100) * 100;
}

/** Prix de vente : calculé sur le coût sans remise, la remise de l'usine reste en marge. */
export function unitPriceOf(p: Product, price: PriceId): number {
  const m = PRICES.find((x) => x.id === price)!.markup;
  const raw = archDef(p.arch).software ? (OS_BASE_PRICE * m) / 2 : unitCostOf(p) * m;
  return Math.round(raw / 100) * 100;
}

/** Coût des modules logiciels choisis (payés au développement). */
export function modulesCost(arch: ArchId, parts: string[]): number {
  if (!archDef(arch).software) return 0;
  return parts.reduce((a, id, i) => a + (partById(arch, i, id)?.cost ?? 0), 0);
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
  const m = p.style ? Number(p.style.shape === aud.shape) + Number(p.style.finish === aud.finish) + Number(aud.colors.includes(p.style.color)) : 0;
  const style = 0.85 + 0.05 * m;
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

export function startProduct(s: GameState, arch: ArchId, audience: AudienceId, rawName: string): Result {
  const par = locationDef(s.location).parallel;
  if (devProducts(s).length >= par) return fail(par > 1 ? `Déjà ${par} produits en développement.` : 'Un produit est déjà en développement.');
  const a = ARCHS.find((x) => x.id === arch);
  if (!a) return fail('Architecture inconnue.');
  const lock = archLock(s, a);
  if (lock) return fail(lock);
  if (!AUDIENCES.some((x) => x.id === audience)) return fail('Clientèle inconnue.');
  const name = rawName.trim();
  if (!name || name.length > 32) return fail('Donne au produit un nom de 1 à 32 caractères.');
  if (s.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail('Un produit porte déjà ce nom.');
  if (s.cash < a.devCost) return fail(`Il manque ${eur(a.devCost - s.cash)}.`);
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
    effort: null,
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
  });
  post(n, `${id}:dev`, -a.devCost, 'dev', `Développement · ${name}`);
  log(n, `Tu lances « ${name} » (${a.label}, ${audienceDef(audience).label.toLowerCase()}).`);
  return done(n);
}

export function chooseHardware(s: GameState, pid: string, parts: string[], effort: number[]): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'needHardware') return fail('Ce produit n’attend pas son matériel.');
  const slots = slotsOf(p0.arch);
  if (parts.length !== slots.length || effort.length !== slots.length) return fail('Choisis un composant par emplacement.');
  for (let i = 0; i < slots.length; i++) {
    if (!partsAvailable(s, p0.arch, i).some((c) => c.id === parts[i])) return fail(`${slots[i].label} : composant indisponible.`);
    if (!Number.isInteger(effort[i]) || effort[i] < 0 || effort[i] > EFFORT.max) return fail(`Effort de 0 à ${EFFORT.max} par emplacement.`);
  }
  if (effort.reduce((a, v) => a + v, 0) !== EFFORT.total) return fail(`Répartis exactement ${EFFORT.total} crans d’effort.`);
  const extra = modulesCost(p0.arch, parts);
  if (extra > 0 && s.cash < extra) return fail(`Il manque ${eur(extra - s.cash)} pour ces modules.`);
  const n = clone(s);
  const p = getP(n, pid);
  p.parts = [...parts];
  p.effort = [...effort];
  p.status = 'prototype';
  p.phaseWeek = 0;
  if (extra) post(n, `${pid}:modules`, -extra, 'dev', `Modules · ${p.name}`);
  return done(n);
}

export function chooseStyle(s: GameState, pid: string, style: Style): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'needStyle') return fail('Ce produit n’attend pas son style.');
  const st = styleOf(p0.arch);
  if (!st.shapes.some((x) => x.id === style.shape) || !st.finishes.some((x) => x.id === style.finish) || !st.colors.some((x) => x.id === style.color)) return fail('Style inconnu.');
  const n = clone(s);
  const p = getP(n, pid);
  p.style = { shape: style.shape, finish: style.finish, color: style.color };
  p.status = 'finitions';
  p.phaseWeek = 0;
  return done(n);
}

export function releaseProduct(s: GameState, pid: string, price: PriceId): Result {
  const p0 = s.products.find((p) => p.id === pid);
  if (!p0 || p0.status !== 'review') return fail('Ce produit n’est pas prêt.');
  if (!PRICES.some((x) => x.id === price)) return fail('Prix inconnu.');
  const n = clone(s);
  const p = getP(n, pid);
  p.status = 'market';
  p.price = price;
  p.unitCost = unitCostOf(p, fabOf(n));
  p.unitPrice = unitPriceOf(p, price);
  p.releaseWeek = n.week;
  const gain = Math.round((p.score ?? 1) ** 2 * FANS_PER_SCORE2 * (1 + bonus(n, 'fans')));
  p.fansGained += gain;
  n.fans += gain;
  const k = `${p.arch}:${p.audience}`;
  if (!n.known.includes(k)) n.known.push(k);
  n.inbox = n.inbox.filter((i) => !(i.kind === 'review' && i.ref === pid));
  log(n, `« ${p.name} » sort à ${eur(p.unitPrice)} : +${num(gain)} fans.`);
  unlockArchs(n);
  return done(n, `« ${p.name} » est en vente.`);
}

export function ack(s: GameState, iid: string): Result {
  const item = s.inbox.find((i) => i.id === iid);
  if (!item) return fail('Rien à confirmer.');
  if (item.kind === 'review') return fail('Choisis d’abord le prix de sortie.');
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
  post(n, `move:${loc}`, -next.price, 'dev', `Achat · ${next.label}`);
  log(n, `Déménagement : bienvenue dans ton ${next.label.toLowerCase()} !`);
  unlockArchs(n);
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

/** Fait passer une semaine : développement, ventes, fans, charges. */
export function tick(s: GameState): Result {
  if (s.weeks.includes(s.week)) return fail('Semaine déjà traitée.');
  const n = clone(s);
  n.weeks.push(n.week);
  if (n.weeks.length > 400) n.weeks.splice(0, n.weeks.length - 400);
  const yearBefore = dateOf(n.week).year;

  // Développement : une semaine de travail dans la phase en cours ; l'équipe se partage entre les produits actifs.
  const active = devProducts(n).filter((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions');
  const team = staffPoints(n);
  const devMult = 1 + bonus(n, 'dev');
  // Les chercheurs travaillent chaque semaine, même sans produit en cours.
  n.rp += researchPerWeek(n).staff;
  // Les produits finis la même semaine sont notés face aux mêmes attentes ; le record est mis à jour après.
  const finished: Product[] = [];
  for (const p of active) {
    const ph = phaseIndex(p);
    const tot = phasePoints(p, ph, eraOf(n, p));
    const weeks = phaseWeeks(p, ph);
    const last = p.phaseWeek === weeks - 1;
    const share = (v: number) => (last ? v - Math.floor(v / weeks) * (weeks - 1) : Math.floor(v / weeks));
    const f = STAFF.focus[ph];
    const t = Math.round((share(tot.tech) + (team.tech * f.tech) / active.length) * devMult);
    const d = Math.round((share(tot.design) + (team.design * f.design) / active.length) * devMult);
    const r = RESEARCH.dev[ph];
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
  // Record ramené à la taille d'un projet normal : un grand projet ne pénalise pas le produit suivant.
  for (const p of finished) n.best = Math.max(n.best, Math.round((p.tech + p.design) / archDef(p.arch).weeksMult));

  // Ventes.
  const year = dateOf(n.week).year;
  for (const q of n.products.filter((x) => x.status === 'market' && x.releaseWeek !== null && x.releaseWeek <= n.week)) {
    if (q.history.some((h) => h.week === n.week)) continue;
    const a = archDef(q.arch);
    const age = n.week - q.releaseWeek!;
    const pr = PRICES.find((x) => x.id === q.price)!;
    const demand = pr.id === 'premium' && (q.score ?? 0) >= 8 ? 0.8 : pr.demand;
    const fanBoost = (1 + Math.min(2, n.fans / 3000)) * (1 + bonus(n, 'sales'));
    q.acc += a.market * ((q.score ?? 1) / 6) ** 2 * demand * fanBoost * (SALES_CURVE[age] ?? 0);
    const units = Math.floor(q.acc + 1e-9);
    q.acc -= units;
    const revenue = units * q.unitPrice;
    const cost = units * q.unitCost;
    const r = Math.round(a.rivals * (1 + RIVALS_GROWTH * (year - 1)));
    if (units) {
      post(n, `${q.id}:w${n.week}:vente`, revenue, 'vente', `Ventes · ${q.name} (${units})`);
      if (cost) post(n, `${q.id}:w${n.week}:fab`, -cost, 'fabrication', `Fabrication · ${q.name}`);
    }
    q.history.push({ week: n.week, units, revenue, cost, rivals: r });
    const f = Math.round(units * Math.max(0, (q.score ?? 0) - 5) * 0.5);
    q.fansGained += f;
    n.fans += f;
    if (age + 1 >= SALES_CURVE.length) {
      q.status = 'retired';
      const t = productTotals(q);
      log(n, `« ${q.name} » quitte le catalogue : ${num(t.units)} vendus.`);
      inbox(n, 'report', q.id, `${q.name} : terminé !`, [
        `${num(t.units)} unités vendues`,
        `Bénéfice : ${eur(t.profit - devCostOf(n, q))}`,
        `+${num(q.fansGained)} fans`,
      ]);
    }
  }
  const costs = weeklyCosts(n);
  post(n, `w${n.week}:charges`, -costs.rent, 'charges', `Loyer · ${locationDef(n.location).label}`);
  if (costs.salaries) post(n, `w${n.week}:salaires`, -costs.salaries, 'charges', `Salaires · ${n.staff.length} employé(s)`);
  n.week += 1;
  unlockArchs(n);
  if (dateOf(n.week).year > yearBefore) {
    const y = calYear(n);
    const fresh = [...slotsOf('pc'), ...slotsOf('os')].flatMap((sl) => sl.parts.filter((c) => c.year === y).map((c) => `${sl.label} : ${c.label} (${num(partCost(c))} pts)`));
    log(n, `${y}.${fresh.length ? ` Nouveaux composants à rechercher : ${fresh.length}.` : ''}`);
    if (fresh.length) inbox(n, 'unlock', null, `${y} : nouveaux composants à rechercher`, [...fresh, 'Débloque-les depuis l’onglet Recherche du bureau.']);
  }
  return done(n);
}

function review(n: GameState, p: Product): void {
  const { score, parts } = baseScore(n, p);
  p.reviews = REVIEWERS.map((r) => {
    const off = Math.round((seeded(`${p.id}:${r.id}`) * 2 - 1) * 1.2);
    const v = Math.max(1, Math.min(10, Math.round(score) + off));
    return { reviewer: r.name, score: v, text: reviewText(v, p, parts) };
  });
  p.score = Math.round((p.reviews.reduce((a, r) => a + r.score, 0) / p.reviews.length) * 10) / 10;
  p.status = 'review';
  log(n, `« ${p.name} » est terminé : ${p.reviews.map((r) => r.score).join(' · ')}.`);
  inbox(n, 'review', p.id, `${p.name} est prêt !`);
}

// ------------------------------------------------------------------ Statistiques

export function devCostOf(s: GameState, p: Product): number {
  return -s.ledger.filter((e) => e.kind === 'dev' && (e.id === `${p.id}:dev` || e.id === `${p.id}:modules`)).reduce((a, e) => a + e.amount, 0);
}

export function productTotals(p: Product): { units: number; revenue: number; cost: number; profit: number; share: number } {
  const units = p.history.reduce((a, h) => a + h.units, 0);
  const revenue = p.history.reduce((a, h) => a + h.revenue, 0);
  const cost = p.history.reduce((a, h) => a + h.cost, 0);
  const rivals = p.history.reduce((a, h) => a + h.rivals, 0);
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
export function weekLedger(s: GameState): { week: number; income: number; spend: number; cash: number }[] {
  const out: { week: number; income: number; spend: number; cash: number }[] = [];
  let cash = START_CASH;
  const byWeek = new Map<number, LedgerEntry[]>();
  for (const e of s.ledger) byWeek.set(e.week, [...(byWeek.get(e.week) ?? []), e]);
  for (let w = 1; w < s.week; w++) {
    const es = byWeek.get(w) ?? [];
    const income = es.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
    const spend = es.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0);
    cash += income - spend;
    out.push({ week: w, income, spend, cash });
  }
  return out;
}

/** Résultat net de la dernière semaine écoulée. */
export function lastWeekNet(s: GameState): number {
  return s.ledger.filter((e) => e.week === s.week - 1).reduce((a, e) => a + e.amount, 0);
}

/** Ce que propose le bouton principal. */
export type NextAction = { kind: 'inbox'; item: InboxItem } | { kind: 'hardware' | 'style' | 'release'; product: Product } | { kind: 'dev'; product: Product } | { kind: 'new' };

export function nextAction(s: GameState): NextAction {
  const ps = devProducts(s);
  const rel = ps.find((p) => p.status === 'review');
  if (rel) return { kind: 'release', product: rel };
  const item = s.inbox.find((i) => i.kind !== 'review');
  if (item) return { kind: 'inbox', item };
  const hw = ps.find((p) => p.status === 'needHardware');
  if (hw) return { kind: 'hardware', product: hw };
  const st = ps.find((p) => p.status === 'needStyle');
  if (st) return { kind: 'style', product: st };
  if (ps.length >= locationDef(s.location).parallel) return { kind: 'dev', product: ps[0] };
  return { kind: 'new' };
}

/** Faillite : rien en vente ni en développement, et plus de quoi lancer le moins cher des produits. */
export function bankrupt(s: GameState): boolean {
  if (devProduct(s) || s.products.some((p) => p.status === 'market')) return false;
  const cheapest = Math.min(...ARCHS.filter((a) => s.archs.includes(a.id)).map((a) => a.devCost));
  return s.cash < cheapest;
}
