/**
 * Moteur pur du mode Tycoon (handoff v2) : le fondateur seul dans un garage, des projets en trois phases.
 * Chaque phase confirmée consomme une semaine ; le résultat est calculé à la confirmation, l'animation
 * ne fait que le rejouer. Aucune horloge réelle : fermer le jeu suspend le calendrier.
 * Montants en centimes. Chaque mouvement de caisse est une écriture unique (pas de double paiement).
 */
import {
  BASE_PROMISES,
  COHORTS,
  EQUIPMENT,
  MAX_CHECKS,
  PROJECTS,
  PROMISE_LABEL,
  RACK_PRICE,
  RECRUIT,
  SEASON_WEEKS,
  SLOTS,
  START_CASH,
  SUBSCRIPTION,
  TOKENS,
  TYCOON_VERSION,
  WEEKLY,
  type Circuit,
  type CohortId,
  type EquipKind,
  type Family,
  type PlanDef,
  type PlanId,
  type ProjectDef,
  type PromiseId,
  type QuoteDef,
  type Reference,
  type Role,
  type SlotId,
  type TestId,
  type Tier,
} from '../content/tycoon';
import { LAB, PRICES, SEGMENTS, SERVER_CURVE, STAGES, churnRate, hostingCurve, type PriceId, type ProductKind, type SegmentDef, type SegmentId } from '../content/lab';

// ------------------------------------------------------------------ État

export interface Equipment {
  id: string;
  kind: EquipKind;
  label: string;
  slot: SlotId;
}

export type Owner = { kind: 'project'; id: string } | { kind: 'sub'; id: string };

export interface Reservation {
  id: string;
  equipId: string;
  units: number;
  owner: Owner;
}

export interface PromiseResult {
  promise: PromiseId;
  ok: boolean;
}

export interface Voice {
  who: string;
  text: string;
}

export interface Outcome {
  week: number;
  results: PromiseResult[];
  facts: string[];
  verdict: 'reussi' | 'partiel' | 'correction' | 'rattrape' | 'echec';
  /** Note sur 10 : 4 service de base, 3 promesse tenue, 0 à 3 finition. */
  note: number;
  comment: string;
  hint: string;
  /** Acompte + solde versés, moins le matériel acheté pour le projet. */
  net: number;
  paid: number;
  voices: Voice[];
}

export type ProjectStatus = 'upcoming' | 'brief' | 'active' | 'correction' | 'delivered' | 'failed' | 'declined' | 'expired';
export type Phase = 'prep' | 'install' | 'test' | 'ready' | 'done';

export interface TestResult {
  test: TestId;
  ok: boolean;
  detail: string;
  planKey: string;
  week: number;
}

export interface Project {
  id: string;
  status: ProjectStatus;
  /** Nom donné par le joueur. */
  name: string;
  quoteId: string | null;
  signedWeek: number | null;
  phase: Phase;
  capTokens: number | null;
  /** Charge préparée (jetons Capacité, essai de charge, correction). */
  prepared: number;
  /** Vérifications de finition validées (0 à 3). */
  checks: number;
  plan: PlanId | null;
  /** Machines du plan, dans l'ordre des besoins. */
  equipIds: string[];
  test: TestResult | null;
  /** Matériel acheté pour ce projet. */
  spent: number;
  modelUsed: boolean;
  outcome: Outcome | null;
  correctionWeek: number | null;
}

export interface Offer {
  id: string;
  name: string;
  family: Family;
  tier: Tier;
  price: number;
  fromProject: string;
  publishedWeek: number;
  reported: boolean;
}

export type RefusalReason = 'prix' | 'niveau' | 'reference' | 'capacite';

export interface Prospect {
  id: string;
  cohort: CohortId;
  name: string;
  status: 'open' | 'signed';
  reason: RefusalReason | null;
  seen: number;
}

export interface Subscriber {
  id: string;
  prospectId: string;
  offerId: string;
  name: string;
  price: number;
  startWeek: number;
  served: number;
  term: number;
  ticket: 'none' | 'open';
  /** Semaine de grâce accordée avant départ. */
  grace: boolean;
  status: 'active' | 'gone';
  goneReason: string | null;
}

export type LedgerKind =
  | 'acompte'
  | 'solde'
  | 'abonnement'
  | 'achat'
  | 'charges'
  | 'recrue'
  | 'conso'
  | 'support'
  | 'labo'
  | 'vente'
  | 'fabrication'
  | 'hebergement'
  | 'exploitation';

export interface LedgerEntry {
  id: string;
  week: number;
  amount: number;
  kind: LedgerKind;
  label: string;
}

export interface InboxItem {
  id: string;
  kind: 'debrief' | 'reception' | 'season';
  ref: string | null;
  title: string;
}

export interface JournalEntry {
  week: number;
  text: string;
}

export type Activity = 'support' | 'research' | 'sales' | 'correction';

/** Une semaine de commercialisation d'un produit du labo. */
export interface ProductWeek {
  week: number;
  /** Machines vendues (serveur) ou nouveaux abonnés (hébergement). */
  units: number;
  /** Abonnés actifs en fin de semaine (hébergement), 0 pour un serveur. */
  subs: number;
  /** Demande perdue faute de machines (hébergement). */
  missed: number;
  revenue: number;
  cost: number;
}

export type ProductStatus = 'dev' | 'ready' | 'market' | 'retired';

export interface Product {
  id: string;
  kind: ProductKind;
  segment: SegmentId;
  name: string;
  status: ProductStatus;
  /** Phases validées (0 à 3). */
  stage: number;
  /** Points posés à chaque phase validée. */
  points: [number, number, number][];
  note: number | null;
  /** Retours du marché, un par phase. */
  hints: string[];
  price: PriceId | null;
  startWeek: number;
  releaseWeek: number | null;
  /** Fractions de ventes et de départs reportées d'une semaine sur l'autre (calcul déterministe). */
  acc: number;
  churnAcc: number;
  subs: number;
  history: ProductWeek[];
}

export interface TycoonState {
  version: number;
  week: number;
  cash: number;
  rackB: boolean;
  recruit: { hired: boolean; post: 'support' | 'sales' };
  research: 'locked' | 'available' | 'done';
  equipment: Equipment[];
  reservations: Reservation[];
  projects: Project[];
  offers: Offer[];
  prospects: Prospect[];
  subscribers: Subscriber[];
  receptions: Record<string, Voice[]>;
  refs: Reference[];
  ledger: LedgerEntry[];
  inbox: InboxItem[];
  journal: JournalEntry[];
  /** Ce qu'a fait le fondateur chaque semaine écoulée (une entrée par semaine, jamais deux). */
  weeks: { week: number; activity: string }[];
  nextId: number;
  seasonReported: boolean;
  /** Produits du labo, dans l'ordre de création. */
  products: Product[];
  /** Axes dont l'attente du marché est connue, par segment (révélés par les retours). */
  known: Partial<Record<SegmentId, string[]>>;
}

export type Result = { ok: true; state: TycoonState; message?: string } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const done = (state: TycoonState, message?: string): Result => ({ ok: true, state, message });

// ------------------------------------------------------------------ Outils

const nfInt = new Intl.NumberFormat('fr-FR');
const nfDec = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 centimes → « 1 234,56 € » (espace insécable avant l'unité). */
export function eur(cents: number): string {
  const v = cents / 100;
  return `${Number.isInteger(v) ? nfInt.format(v) : nfDec.format(v)} €`;
}

export function projectDef(id: string): ProjectDef {
  const d = PROJECTS.find((p) => p.id === id);
  if (!d) throw new Error(`Projet inconnu : ${id}`);
  return d;
}

export function quoteOf(p: Project): QuoteDef | null {
  return p.quoteId ? (projectDef(p.id).quotes.find((q) => q.id === p.quoteId) ?? null) : null;
}

export function planDef(p: Project): PlanDef | null {
  return p.plan ? (projectDef(p.id).plans.find((x) => x.id === p.plan) ?? null) : null;
}

export function slotDef(id: SlotId) {
  return SLOTS.find((s) => s.id === id)!;
}

export function circuitOf(e: Equipment): Circuit {
  return slotDef(e.slot).circuit;
}

function newId(n: TycoonState, prefix: string): string {
  return `${prefix}${n.nextId++}`;
}

function log(n: TycoonState, text: string): void {
  n.journal.push({ week: n.week, text });
  if (n.journal.length > 200) n.journal.splice(0, n.journal.length - 200);
}

function post(n: TycoonState, entryId: string, amount: number, kind: LedgerKind, label: string): boolean {
  if (n.ledger.some((e) => e.id === entryId)) return false;
  n.ledger.push({ id: entryId, week: n.week, amount, kind, label });
  n.cash += amount;
  return true;
}

function inbox(n: TycoonState, kind: InboxItem['kind'], ref: string | null, title: string): void {
  n.inbox.push({ id: newId(n, 'i'), kind, ref, title });
}

const clone = (s: TycoonState): TycoonState => structuredClone(s);

function getP(n: TycoonState, pid: string): Project {
  return n.projects.find((x) => x.id === pid)!;
}

// ------------------------------------------------------------------ Création

export function createTycoon(): TycoonState {
  const n: TycoonState = {
    version: TYCOON_VERSION,
    week: 1,
    cash: START_CASH,
    rackB: false,
    recruit: { hired: false, post: 'support' },
    research: 'locked',
    equipment: [],
    reservations: [],
    projects: PROJECTS.map((d) => ({
      id: d.id,
      status: 'upcoming',
      name: d.title,
      quoteId: null,
      signedWeek: null,
      phase: 'prep',
      capTokens: null,
      prepared: 0,
      checks: 0,
      plan: null,
      equipIds: [],
      test: null,
      spent: 0,
      modelUsed: false,
      outcome: null,
      correctionWeek: null,
    })),
    offers: [],
    prospects: [],
    subscribers: [],
    receptions: {},
    refs: [],
    ledger: [],
    inbox: [],
    journal: [],
    weeks: [],
    nextId: 1,
    seasonReported: false,
    products: [],
    known: {},
  };
  for (const c of COHORTS) for (const name of c.prospects) n.prospects.push({ id: newId(n, 'pr'), cohort: c.id, name, status: 'open', reason: null, seen: 0 });
  log(n, 'Tu ouvres ton hébergement dans un garage : une baie de 8U sur le circuit A, un emplacement libre sur B.');
  openBriefs(n);
  return n;
}

function phasesNeeded(s: TycoonState, def: ProjectDef): number {
  return modelApplies(s, def) ? 2 : 3;
}

function openBriefs(n: TycoonState): void {
  for (const p of n.projects) {
    const d = projectDef(p.id);
    if (p.status === 'upcoming' && n.week >= d.briefWeek) {
      p.status = 'brief';
      log(n, `${d.client} (${d.org}) t’envoie une demande : « ${d.title} ».`);
    }
    if (p.status === 'brief' && n.week + phasesNeeded(n, d) > d.eventWeek) {
      p.status = 'expired';
      log(n, `La demande « ${d.title} » a expiré : plus assez de semaines avant la date du client.`);
    }
  }
}

// ------------------------------------------------------------------ Sélecteurs

export function equipmentById(s: TycoonState, eid: string): Equipment | undefined {
  return s.equipment.find((e) => e.id === eid);
}

export function reservedUnits(s: TycoonState, eid: string): number {
  return s.reservations.filter((r) => r.equipId === eid).reduce((a, r) => a + r.units, 0);
}

export function freeUnits(s: TycoonState, e: Equipment): number {
  return EQUIPMENT[e.kind].capacity - reservedUnits(s, e.id);
}

export function usedU(s: TycoonState, slot: SlotId): number {
  return s.equipment.filter((e) => e.slot === slot).reduce((a, e) => a + EQUIPMENT[e.kind].u, 0);
}

export function rackReady(s: TycoonState, slot: SlotId): boolean {
  return slotDef(slot).rackAtStart || s.rackB;
}

export function projectReservations(s: TycoonState, pid: string): Reservation[] {
  return s.reservations.filter((r) => r.owner.kind === 'project' && r.owner.id === pid);
}

function resOn(s: TycoonState, pid: string, eid: string | undefined): number {
  if (!eid) return 0;
  return projectReservations(s, pid)
    .filter((r) => r.equipId === eid)
    .reduce((a, r) => a + r.units, 0);
}

export function subscriberReservations(s: TycoonState, sid: string): Reservation[] {
  return s.reservations.filter((r) => r.owner.kind === 'sub' && r.owner.id === sid);
}

export function servicesOn(s: TycoonState, eid: string): string[] {
  const out: string[] = [];
  for (const r of s.reservations.filter((x) => x.equipId === eid)) {
    if (r.owner.kind === 'project') out.push(getP(s, r.owner.id).name);
    else {
      const sub = s.subscribers.find((x) => x.id === r.owner.id);
      if (sub) out.push(sub.name);
    }
  }
  return out;
}

export function activeProject(s: TycoonState): Project | null {
  return s.projects.find((p) => p.status === 'active') ?? null;
}

export function openBrief(s: TycoonState): Project | null {
  return s.projects.find((p) => p.status === 'brief') ?? null;
}

export function modelApplies(s: TycoonState, def: ProjectDef): boolean {
  return s.research === 'done' && s.projects.some((p) => p.status === 'delivered' && projectDef(p.id).family === def.family);
}

export function roleOf(p: Project, index: number): Role | null {
  return planDef(p)?.needs[index]?.role ?? null;
}

/** Signature du plan : machines, emplacements, réservations. Tout changement invalide un essai. */
export function planKey(s: TycoonState, pid: string): string {
  const p = getP(s, pid);
  const parts = p.equipIds.map((eid) => {
    const e = equipmentById(s, eid);
    return `${eid}@${e?.slot}:${resOn(s, pid, eid)}`;
  });
  return `${p.plan}|${parts.join('|')}`;
}

export function testValid(s: TycoonState, pid: string): boolean {
  const p = getP(s, pid);
  return !!p.test && p.test.ok && p.test.planKey === planKey(s, pid);
}

/** Capacité physique disponible pour ce projet (compteur Capacité). */
export function physicalCapacity(s: TycoonState, pid: string): number {
  const p = getP(s, pid);
  const def = projectDef(pid);
  const avail = (eid: string | undefined) => {
    const e = eid ? equipmentById(s, eid) : undefined;
    return e ? freeUnits(s, e) + resOn(s, pid, e.id) : 0;
  };
  if (!p.plan) {
    // Avant l'installation : ce que la meilleure machine existante offrirait.
    const kind: EquipKind = def.family === 'backup' ? 'nas' : 'host';
    return Math.max(0, ...s.equipment.filter((e) => e.kind === kind && circuitOf(e) === 'A').map((e) => freeUnits(s, e)));
  }
  if (def.model === 'continuity') {
    const a = avail(p.equipIds[0]);
    return p.equipIds[1] ? Math.min(a, avail(p.equipIds[1])) : a;
  }
  if (def.model === 'peak') return p.equipIds.reduce((acc, eid) => acc + avail(eid), 0);
  return avail(p.equipIds[0]);
}

/** Compteur Fiabilité : 1 + vérifications de finition. */
export function reliability(p: Project): number {
  return 1 + p.checks;
}

export function effectiveCapacity(s: TycoonState, pid: string): number {
  const p = getP(s, pid);
  return Math.min(p.prepared, physicalCapacity(s, pid));
}

export function deposit(def: ProjectDef, q: QuoteDef): number {
  return Math.round(q.total * def.depositRate);
}

export function weeklyCosts(s: TycoonState) {
  const base = WEEKLY.base;
  const recruit = s.recruit.hired ? WEEKLY.recruit : 0;
  const power = s.equipment.length * WEEKLY.powerPerMachine;
  const support = s.subscribers.filter((x) => x.status === 'active').length * WEEKLY.supportPerSubscriber;
  return { base, recruit, power, support, total: base + recruit + power + support };
}

export function weeklyRevenue(s: TycoonState): number {
  return s.subscribers.filter((x) => x.status === 'active').reduce((a, x) => a + x.price, 0);
}

export function openTickets(s: TycoonState): number {
  return s.subscribers.filter((x) => x.status === 'active' && x.ticket === 'open').length;
}

/** Ce que le bouton du bas propose. */
export type NextAction =
  | { kind: 'bilan'; item: InboxItem }
  | { kind: 'event'; project: Project }
  | { kind: 'phase'; project: Project }
  | { kind: 'lab'; product: Product }
  | { kind: 'brief'; project: Project }
  | { kind: 'free' };

export function nextAction(s: TycoonState): NextAction {
  const item = s.inbox[0];
  if (item) return { kind: 'bilan', item };
  const p = activeProject(s);
  if (p && projectDef(p.id).eventWeek === s.week) return { kind: 'event', project: p };
  if (p && (p.phase === 'prep' || p.phase === 'install' || p.phase === 'test')) return { kind: 'phase', project: p };
  const lab = labProduct(s);
  if (lab) return { kind: 'lab', product: lab };
  const b = openBrief(s);
  if (b && !p) return { kind: 'brief', project: b };
  return { kind: 'free' };
}

// ------------------------------------------------------------------ Plans

export interface PlanQuote {
  items: { role: Role; kind: EquipKind; slot: SlotId; reuse: string | null }[];
  rack: boolean;
  price: number;
  error: string | null;
}

/** Ce que coûte un plan, en tenant compte du matériel déjà présent. */
export function quotePlan(s: TycoonState, pid: string, planId: PlanId): PlanQuote {
  const def = projectDef(pid);
  const plan = def.plans.find((x) => x.id === planId)!;
  const p = getP(s, pid);
  const load = quoteOf(p)?.load ?? def.quotes[0].load;
  const used = new Set<string>();
  const uAdd: Record<SlotId, number> = { A1: 0, B1: 0 };
  const items: PlanQuote['items'] = [];
  let price = 0;
  let rack = false;
  for (const need of plan.needs) {
    const want = need.role === 'principal' || need.role === 'secours' ? (def.model === 'continuity' ? load : 1) : need.role === 'volume' ? load : 1;
    const reuse = s.equipment
      .filter((e) => e.kind === need.kind && e.slot === need.slot && !used.has(e.id) && freeUnits(s, e) + resOn(s, pid, e.id) >= want)
      .sort((a, b) => freeUnits(s, b) - freeUnits(s, a))[0];
    if (reuse) {
      used.add(reuse.id);
      items.push({ ...need, reuse: reuse.id });
      continue;
    }
    if (!rackReady(s, need.slot) && !rack) {
      rack = true;
      price += RACK_PRICE;
    }
    uAdd[need.slot] += EQUIPMENT[need.kind].u;
    price += EQUIPMENT[need.kind].price;
    items.push({ ...need, reuse: null });
  }
  let error: string | null = null;
  for (const slot of ['A1', 'B1'] as SlotId[]) {
    if (uAdd[slot] && usedU(s, slot) + uAdd[slot] > slotDef(slot).units) error = `Plus assez de place dans la baie ${slotDef(slot).circuit}.`;
  }
  if (!error && price > s.cash) error = `Il manque ${eur(price - s.cash)}.`;
  return { items, rack, price, error };
}

function shortLabel(n: TycoonState, kind: EquipKind): string {
  return `${EQUIPMENT[kind].short} ${n.equipment.filter((e) => e.kind === kind).length + 1}`;
}

function addEquipment(n: TycoonState, kind: EquipKind, slot: SlotId): Equipment {
  const e: Equipment = { id: newId(n, 'e'), kind, label: shortLabel(n, kind), slot };
  n.equipment.push(e);
  return e;
}

/** Réserve la charge préparée sur les machines du plan (dans la limite physique). */
function reservePlan(n: TycoonState, p: Project): void {
  const def = projectDef(p.id);
  const q = quoteOf(p)!;
  n.reservations = n.reservations.filter((r) => !(r.owner.kind === 'project' && r.owner.id === p.id));
  const put = (eid: string, units: number) => {
    if (units > 0) n.reservations.push({ id: newId(n, 'r'), equipId: eid, units, owner: { kind: 'project', id: p.id } });
  };
  const free = (eid: string) => freeUnits(n, equipmentById(n, eid)!);
  if (def.model === 'continuity') {
    for (const eid of p.equipIds) put(eid, Math.min(p.prepared, free(eid)));
  } else if (def.model === 'peak') {
    let left = Math.min(p.prepared, q.load + 1);
    for (const eid of p.equipIds) {
      const u = Math.min(left, free(eid));
      put(eid, u);
      left -= u;
    }
  } else {
    const [nas, prot] = p.equipIds;
    if (nas) put(nas, Math.min(p.prepared, free(nas)));
    if (prot) put(prot, Math.min(1, free(prot)));
  }
}

// ------------------------------------------------------------------ Mesures (pures)

export interface Measure {
  normal: number;
  cut: number | null;
  hours: number | null;
  protection: 'copy' | 'replica' | 'none' | null;
  facts: string[];
}

export function measure(s: TycoonState, pid: string): Measure {
  const p = getP(s, pid);
  const def = projectDef(pid);
  const q = quoteOf(p) ?? def.quotes[0];
  const load = q.load;
  const eqs = p.equipIds.map((eid) => equipmentById(s, eid)).filter((e): e is Equipment => !!e);
  const facts: string[] = [];
  if (!eqs.length) return { normal: 0, cut: def.model === 'continuity' ? 0 : null, hours: null, protection: def.model === 'restore' ? 'none' : null, facts: ['Rien n’a été installé pour ce projet.'] };

  if (def.model === 'restore') {
    const nas = eqs.find((e) => e.kind === 'nas');
    const vols = resOn(s, pid, nas?.id);
    const normal = Math.min(load, vols);
    facts.push(`Session : ${vols}/${load} volumes préparés sur ${nas?.label ?? 'aucun NAS'}.`);
    const copy = eqs.find((e) => e.kind === 'copy');
    const rep = eqs.find((e) => e.kind === 'host');
    const protection = copy ? 'copy' : rep ? 'replica' : 'none';
    let hours: number | null = null;
    facts.push(`Essai : le volume de travail sur ${nas?.label} est effacé.`);
    if (protection === 'replica') facts.push(`L’effacement s’est répliqué sur ${rep!.label} : la réplique est vide aussi. Une réplique protège d’une panne, pas d’une suppression.`);
    else if (protection === 'copy') {
      const drilled = p.test?.test === 'restore' && testValid(s, pid);
      hours = !drilled ? 8 : p.checks >= MAX_CHECKS ? 1.5 : 3;
      facts.push(`La copie sur ${copy!.label} est intacte. Restauration lisible en ${hours === 1.5 ? '1 h 30' : `${hours} h`}${drilled ? '' : ' : la procédure n’avait jamais été répétée'}.`);
    } else facts.push('Aucune copie distincte : rien à restaurer.');
    return { normal, cut: null, hours, protection, facts };
  }

  if (def.model === 'peak') {
    const total = eqs.reduce((a, e) => a + resOn(s, pid, e.id), 0);
    const normal = Math.min(load, total);
    facts.push(`Pic : ${normal}/${load} unités servies sur ${eqs.map((e) => `${e.label} (${circuitOf(e)})`).join(' et ')}.`);
    return { normal, cut: null, hours: null, protection: null, facts };
  }

  // Direct : service normal sur l'hôte principal, puis coupure du circuit A.
  const [main, standby] = eqs;
  const onMain = resOn(s, pid, main.id);
  const normal = Math.min(load, onMain);
  facts.push(`Service normal : ${normal}/${load} unités servies par ${main.label} (circuit ${circuitOf(main)}).`);
  const bascule = !!standby && p.test?.test === 'failover' && testValid(s, pid);
  let cut = circuitOf(main) !== 'A' ? normal : 0;
  const down = eqs.filter((e) => circuitOf(e) === 'A').map((e) => e.label);
  facts.push(down.length ? `Coupure du circuit A : ${down.join(' et ')} ${down.length > 1 ? 'perdent l’alimentation ensemble' : 'perd l’alimentation'}.` : 'Coupure du circuit A : aucune machine du projet n’y est branchée.');
  if (standby && circuitOf(standby) !== 'A') {
    if (bascule) {
      cut = Math.min(load, resOn(s, pid, standby.id));
      facts.push(cut >= load ? `${standby.label} sur B a repris les ${load} unités. Le direct a tenu.` : `${standby.label} sur B n’a repris que ${cut}/${load} unités.`);
    } else facts.push(`${standby.label} sur B est resté inactif : la bascule n’avait jamais été testée.`);
  } else if (cut === 0) facts.push(`Plus aucune capacité : le direct s’arrête pendant la coupure.`);
  return { normal, cut, hours: null, protection: null, facts };
}

function judge(s: TycoonState, pid: string): { results: PromiseResult[]; facts: string[]; m: Measure } {
  const p = getP(s, pid);
  const q = quoteOf(p)!;
  const m = measure(s, pid);
  const results = q.promises.map((pr) => {
    let ok: boolean;
    if (pr === 'cutA') ok = (m.cut ?? 0) >= q.load;
    else if (pr === 'restore24') ok = m.hours !== null && m.hours <= 24;
    else if (pr === 'restore2') ok = m.hours !== null && m.hours <= 2;
    else ok = m.normal >= q.load;
    return { promise: pr, ok };
  });
  return { results, facts: m.facts, m };
}

/** Simulation isolée : aperçu de la recette sans rien modifier (ni semaine, ni caisse). */
export function simulate(s: TycoonState, pid: string) {
  const p = getP(s, pid);
  if (!p.quoteId) return null;
  return judge(s, pid);
}

// ------------------------------------------------------------------ Commandes : projet

export function startProject(s: TycoonState, pid: string, rawName: string, quoteId: string): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'brief') return fail('Cette demande n’est plus ouverte.');
  if (activeProject(s)) return fail('Tu as déjà un projet en cours : termine-le d’abord.');
  if (labProduct(s)) return fail('Un produit est en cours au labo : termine-le d’abord.');
  const def = projectDef(pid);
  const q = def.quotes.find((x) => x.id === quoteId);
  if (!q) return fail('Devis inconnu.');
  const name = rawName.trim();
  if (!name || name.length > 40) return fail('Donne au projet un nom de 1 à 40 caractères.');
  if (s.week + phasesNeeded(s, def) > def.eventWeek) return fail('Trop tard : il n’y a plus assez de semaines avant la date du client.');
  const n = clone(s);
  const p = getP(n, pid);
  p.status = 'active';
  p.name = name;
  p.quoteId = q.id;
  p.signedWeek = n.week;
  p.phase = 'prep';
  p.modelUsed = modelApplies(n, def);
  const dep = deposit(def, q);
  post(n, `${pid}:acompte`, dep, 'acompte', `Acompte · ${name}`);
  log(n, `Devis « ${q.name} » signé avec ${def.client} pour « ${name} » : ${eur(q.total)}, acompte de ${eur(dep)}.`);
  return done(n, `Acompte de ${eur(dep)} encaissé.`);
}

export function declineProject(s: TycoonState, pid: string): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'brief') return fail('Cette demande n’est plus ouverte.');
  const n = clone(s);
  getP(n, pid).status = 'declined';
  log(n, `Demande « ${projectDef(pid).title} » déclinée.`);
  return done(n, 'Demande déclinée.');
}

/** Préparation : répartir les jetons. Consomme une semaine, sauf plan déjà documenté (modèle). */
export function confirmPrep(s: TycoonState, pid: string, capTokens: number): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'active' || p0.phase !== 'prep') return fail('Ce projet n’est pas en préparation.');
  if (!Number.isInteger(capTokens) || capTokens < 0 || capTokens > TOKENS) return fail(`Répartis ${TOKENS} jetons.`);
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  const def = projectDef(pid);
  if (def.eventWeek <= s.week) return fail('C’est le jour du rendez-vous.');
  const n = clone(s);
  const p = getP(n, pid);
  p.capTokens = capTokens;
  p.prepared = def.baseCapacity + capTokens;
  p.checks = Math.min(MAX_CHECKS, TOKENS - capTokens);
  p.phase = 'install';
  log(n, `Préparation de « ${p.name} » : ${capTokens} jeton${capTokens > 1 ? 's' : ''} Capacité, ${TOKENS - capTokens} Fiabilité.`);
  if (p.modelUsed) return done(n, 'Plan déjà documenté : la préparation ne prend pas de semaine.');
  endWeek(n, 'project');
  return done(n);
}

/** Installation : un plan, ses achats groupés, un chantier d'une semaine. */
export function confirmInstall(s: TycoonState, pid: string, planId: PlanId): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'active' || p0.phase !== 'install') return fail('Ce projet n’attend pas d’installation.');
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  const def = projectDef(pid);
  if (def.eventWeek <= s.week) return fail('C’est le jour du rendez-vous.');
  if (!def.plans.some((x) => x.id === planId)) return fail('Plan inconnu.');
  const pq = quotePlan(s, pid, planId);
  if (pq.error) return fail(pq.error);
  const n = clone(s);
  const p = getP(n, pid);
  if (pq.rack) {
    n.rackB = true;
    post(n, newId(n, 'achat-'), -RACK_PRICE, 'achat', 'Baie équipée sur B');
  }
  p.equipIds = pq.items.map((it) => {
    if (it.reuse) return it.reuse;
    const e = addEquipment(n, it.kind, it.slot);
    post(n, newId(n, 'achat-'), -EQUIPMENT[it.kind].price, 'achat', `${EQUIPMENT[it.kind].name} · circuit ${slotDef(it.slot).circuit}`);
    return e.id;
  });
  p.spent += pq.price;
  p.plan = planId;
  reservePlan(n, p);
  p.phase = 'test';
  log(n, `Plan « ${def.plans.find((x) => x.id === planId)!.name} » installé pour « ${p.name} »${pq.price ? ` (${eur(pq.price)})` : ' avec le matériel existant'}.`);
  endWeek(n, 'project');
  return done(n);
}

/** Essai pur : ne touche ni au calendrier ni à la caisse. */
export function runTest(s: TycoonState, pid: string, test: TestId): { state: TycoonState; result: TestResult } {
  const n = clone(s);
  const p = getP(n, pid);
  const def = projectDef(pid);
  const q = quoteOf(p)!;
  let ok = false;
  let detail = '';
  if (test === 'load') {
    p.prepared += 1;
    reservePlan(n, p);
    const eff = effectiveCapacity(n, pid);
    ok = eff >= q.load;
    detail = `Charge : ${p.prepared} préparées, ${physicalCapacity(n, pid)} possibles sur les machines. ${ok ? `Le pic de ${q.load} tient.` : `Il manque ${q.load - eff} pour tenir ${q.load}.`}`;
  } else if (test === 'failover') {
    const eqs = p.equipIds.map((eid) => equipmentById(n, eid)!);
    const other = eqs.filter((e) => circuitOf(e) === 'B');
    if (!other.length) detail = 'Reprise impossible : aucune machine du plan n’est sur le circuit B.';
    else if (def.model === 'continuity') {
      const onB = resOn(n, pid, other[0].id);
      ok = onB >= q.load;
      detail = ok ? `Bascule validée : ${other[0].label} reprend les ${q.load} unités si A tombe.` : `${other[0].label} n’a que ${onB}/${q.load} unités préparées.`;
    } else {
      ok = true;
      detail = `Reprise validée : ${other.map((e) => e.label).join(', ')} tient une partie du pic si une machine décroche.`;
    }
  } else {
    const m = measure(n, pid);
    ok = m.protection === 'copy';
    detail = ok
      ? 'Un fichier effacé revient depuis la copie distincte. Procédure documentée.'
      : m.protection === 'replica'
        ? 'Le fichier effacé a aussi disparu de la réplique : cette protection ne restaure rien.'
        : 'Aucune copie à restaurer.';
  }
  if (ok && test !== 'load') p.checks = Math.min(MAX_CHECKS, p.checks + 1);
  const result: TestResult = { test, ok, detail, planKey: '', week: n.week };
  p.test = result;
  result.planKey = planKey(n, pid);
  return { state: n, result };
}

/** Essais : une semaine, un essai au choix. */
export function confirmTest(s: TycoonState, pid: string, test: TestId): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'active' || p0.phase !== 'test') return fail('Ce projet n’attend pas d’essai.');
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  const def = projectDef(pid);
  if (def.eventWeek <= s.week) return fail('C’est le jour du rendez-vous.');
  if (!def.tests.some((t) => t.id === test)) return fail('Essai inconnu.');
  const { state: n, result } = runTest(s, pid, test);
  const p = getP(n, pid);
  p.phase = 'ready';
  log(n, `${def.tests.find((t) => t.id === test)!.name} : ${result.detail}`);
  endWeek(n, 'project');
  return done(n, result.detail);
}

function note(results: PromiseResult[], checks: number): number {
  const base = results.filter((r) => BASE_PROMISES.includes(r.promise)).every((r) => r.ok);
  const all = results.every((r) => r.ok);
  return (base ? 4 : 0) + (all ? 3 : 0) + checks;
}

function hintFor(s: TycoonState, p: Project, results: PromiseResult[], m: Measure): string {
  const def = projectDef(p.id);
  const q = quoteOf(p)!;
  const failed = results.filter((r) => !r.ok).map((r) => r.promise);
  const phys = physicalCapacity(s, p.id);
  if (failed.some((x) => BASE_PROMISES.includes(x))) {
    if (p.prepared < q.load) return `Il manquait ${q.load - p.prepared} unité${q.load - p.prepared > 1 ? 's' : ''} préparée${q.load - p.prepared > 1 ? 's' : ''} : un jeton Capacité de plus ou l’essai de charge aurait suffi.`;
    if (phys < q.load) return `Les machines étaient trop pleines (${phys} unités libres pour ${q.load}) : ajoute un hôte ou libère de la place avant le prochain pic.`;
    return 'Rien n’était en place le jour J : termine les trois phases avant le rendez-vous.';
  }
  if (failed.includes('cutA')) {
    if (p.plan === 'compact') return 'Un hôte sur le circuit B aurait gardé le direct pendant la coupure de A.';
    return 'La bascule n’avait jamais été testée : un essai de reprise l’aurait validée.';
  }
  if (failed.includes('restore24') || failed.includes('restore2')) {
    if (m.protection === 'replica') return 'Un essai de restauration aurait révélé cette réplique inutilisable : il faut une copie distincte.';
    if (m.protection === 'copy') return 'La copie existe mais la procédure n’était pas assez éprouvée : teste la restauration et vise une finition complète.';
    return 'Sans copie distincte, rien ne revient après un effacement.';
  }
  if (p.checks <= 1) return `Finition faible (${reliability(p)}/4) : un jeton Fiabilité ou un essai de reprise rassurerait le client.`;
  if (def.family === 'event' && q.promises.includes('cutA')) return 'Ce plan secouru est une référence : publie-le pour les organisateurs exigeants.';
  return 'Ce plan est prêt à devenir une offre : publie-le pour d’autres clients.';
}

function comment(def: ProjectDef, verdict: Outcome['verdict'], sideCut: boolean, lowFinish: boolean): string {
  const who = def.client.split(' ')[0];
  if (verdict === 'reussi' && def.id === 'docks' && sideCut) return `${who} : « Le direct a tourné, mais la coupure de A nous a fait perdre l’image quelques minutes. On n’avait pas pris la continuité, je comprends. »`;
  if (verdict === 'reussi' && def.id === 'docks' && !lowFinish) return `${who} : « Le courant a sauté et le public n’a rien vu. Tout était vérifié, je vous recommande. »`;
  if (verdict === 'reussi' && def.id === 'docks') return `${who} : « Le direct a tenu, mais j’ai senti l’équipe un peu juste sur les vérifications. »`;
  if (verdict === 'reussi' && def.id === 'nuit') return `${who} : « On a effacé la session pour l’essai et tout est revenu à temps. »`;
  if (verdict === 'reussi') return `${who} : « Les inscriptions ont tenu le choc, et dans notre budget. »`;
  if (verdict === 'partiel' && def.id === 'docks') return `${who} : « Le direct a tenu jusqu’à la coupure. La continuité payée n’était pas là : je ne verse que le standard. »`;
  if (verdict === 'partiel') return `${who} : « Restaurée, mais pas dans le délai express. Je paie la formule 24 h. »`;
  if (verdict === 'correction') return `${who} : « Ce qui était promis n’a pas marché. J’attends une correction avant de payer le solde. »`;
  if (verdict === 'rattrape') return `${who} : « Corrigé, mais en retard. Je paie, sans plus. »`;
  return `${who} : « Pas de correction dans les temps. Je ne verse pas le solde. »`;
}

function evaluate(n: TycoonState, p: Project, correction: boolean): void {
  const def = projectDef(p.id);
  const q = quoteOf(p)!;
  const dep = deposit(def, q);
  const { results, facts, m } = judge(n, p.id);
  const allOk = results.every((r) => r.ok);
  const fb = q.fallback;
  const fbOk = fb ? results.filter((r) => fb.promises.includes(r.promise)).every((r) => r.ok) : false;
  let verdict: Outcome['verdict'];
  let paid = 0;
  if (correction) {
    verdict = allOk || (fb && fbOk) ? 'rattrape' : 'echec';
    if (allOk) paid = q.total - dep;
    else if (fb && fbOk) paid = fb.total - dep;
  } else if (allOk) {
    verdict = 'reussi';
    paid = q.total - dep;
  } else if (fb && fbOk) {
    verdict = 'partiel';
    paid = fb.total - dep;
  } else verdict = 'correction';
  if (paid > 0) post(n, `${p.id}:solde`, paid, 'solde', `Solde · ${p.name}`);
  const sideCut = def.model === 'continuity' && (m.cut ?? 0) < q.load && !q.promises.includes('cutA');
  if (verdict !== 'correction' && verdict !== 'echec') {
    if (results.some((r) => r.promise === 'cutA' && r.ok) && !n.refs.includes('continuite')) n.refs.push('continuite');
    if (results.some((r) => (r.promise === 'restore24' || r.promise === 'restore2') && r.ok) && !n.refs.includes('restauration')) n.refs.push('restauration');
  }
  const received = (n.ledger.find((e) => e.id === `${p.id}:acompte`)?.amount ?? 0) + (n.ledger.find((e) => e.id === `${p.id}:solde`)?.amount ?? 0);
  const machines = p.equipIds.length;
  const voices: Voice[] = [
    { who: def.client, text: comment(def, verdict, sideCut, p.checks <= 1) },
    {
      who: 'Le technicien en toi',
      text:
        machines > 1
          ? `« ${machines} machines tournent pour ce projet, ${eur(WEEKLY.powerPerMachine)} de consommation chacune par semaine : remplis-les avec des abonnés. »`
          : '« Une seule machine : économique, mais tout repose sur elle. »',
    },
    {
      who: 'Abonnés',
      text: n.offers.length ? `${n.subscribers.filter((x) => x.status === 'active').length} abonné(s) actif(s) au catalogue.` : 'Pas encore d’abonnés : ce plan peut devenir une offre.',
    },
  ];
  const outcome: Outcome = {
    week: n.week,
    results,
    facts,
    verdict,
    note: note(results, p.checks),
    comment: voices[0].text,
    hint: hintFor(n, p, results, m),
    net: received - p.spent,
    paid,
    voices,
  };
  p.outcome = outcome;
  if (verdict === 'correction') {
    p.status = 'correction';
    p.correctionWeek = n.week + def.correctionWeeks;
    log(n, `Rendez-vous « ${p.name} » manqué. Correction possible jusqu’à la semaine ${p.correctionWeek}, solde en attente.`);
  } else {
    p.status = verdict === 'echec' ? 'failed' : 'delivered';
    p.phase = 'done';
    p.correctionWeek = null;
    n.reservations = n.reservations.filter((r) => !(r.owner.kind === 'project' && r.owner.id === p.id));
    if (n.research === 'locked' && p.status === 'delivered') n.research = 'available';
    log(n, `« ${p.name} » : note ${outcome.note}/10${paid ? `, ${eur(paid)} encaissés` : ''}.`);
  }
  inbox(n, 'debrief', p.id, `Bilan : ${p.name}`);
}

/** Le jour du rendez-vous : le moteur joue la recette et consomme la semaine. */
export function launchEvent(s: TycoonState, pid: string): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'active') return fail('Aucun rendez-vous pour ce projet.');
  const def = projectDef(pid);
  if (s.week !== def.eventWeek) return fail(`Le rendez-vous est en semaine ${def.eventWeek}.`);
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  const n = clone(s);
  const p = getP(n, pid);
  evaluate(n, p, false);
  endWeek(n, 'project');
  return done(n);
}

// ------------------------------------------------------------------ Semaine libre et gestion

/** Briefs ouverts qui expireraient si la semaine libre choisie passait sans que le projet démarre. */
export function briefsLostByFreeWeek(s: TycoonState, activity?: Activity, weeks = 1): Project[] {
  // La recherche aboutit avant le contrôle d'expiration : elle peut ramener un projet à deux phases.
  const after = activity === 'research' && s.research === 'available' ? { ...s, research: 'done' as const } : s;
  return s.projects.filter((p) => p.status === 'brief' && s.week + weeks + phasesNeeded(after, projectDef(p.id)) > projectDef(p.id).eventWeek);
}

export function freeWeekOptions(s: TycoonState): { id: Activity; label: string; detail: string; disabled: string | null; ref?: string }[] {
  const tickets = openTickets(s);
  const corr = s.projects.find((p) => p.status === 'correction');
  const out: ReturnType<typeof freeWeekOptions> = [
    {
      id: 'support',
      label: 'Support',
      detail: tickets ? `Traiter jusqu’à ${SUBSCRIPTION.ticketsPerWeek} des ${tickets} demandes ouvertes.` : 'Aucune demande ouverte : tu entretiens les machines.',
      disabled: null,
    },
    {
      id: 'sales',
      label: 'Prospection',
      detail: s.offers.length ? 'Tous les prospects étudient tes offres cette semaine.' : 'Publie d’abord une offre pour avoir quelque chose à vendre.',
      disabled: s.offers.length ? null : 'Aucune offre publiée.',
    },
    {
      id: 'research',
      label: 'Recherche : modèle de déploiement',
      detail:
        s.research === 'done'
          ? 'Déjà acquise.'
          : s.research === 'available'
            ? 'Une semaine pour documenter ton plan : la préparation d’un projet du même type ne prendra plus de semaine.'
            : 'Se débloque après un premier projet livré.',
      disabled: s.research === 'available' ? null : s.research === 'done' ? 'Déjà acquise.' : 'Livre d’abord un projet.',
    },
  ];
  if (corr) out.unshift({ id: 'correction', label: `Corriger « ${corr.name} »`, detail: 'Une semaine pour renforcer la préparation (+2) et rejouer la recette.', disabled: null, ref: corr.id });
  return out;
}

export function freeWeek(s: TycoonState, activity: Activity): Result {
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  const p = activeProject(s);
  if (p && projectDef(p.id).eventWeek === s.week) return fail('C’est le jour du rendez-vous : lance-le.');
  const opt = freeWeekOptions(s).find((o) => o.id === activity);
  if (!opt) return fail('Activité inconnue.');
  if (opt.disabled) return fail(opt.disabled);
  const n = clone(s);
  if (activity === 'correction') {
    const c = getP(n, opt.ref!);
    c.prepared += 2;
    reservePlan(n, c);
    evaluate(n, c, true);
  }
  if (activity === 'research') {
    n.research = 'done';
    log(n, 'Recherche terminée : « Modèle de déploiement ». Tes plans livrés sont documentés.');
    inbox(n, 'reception', null, 'Recherche terminée : modèle de déploiement');
  }
  endWeek(n, activity);
  return done(n);
}

export function hireRecruit(s: TycoonState): Result {
  if (s.recruit.hired) return fail(`${RECRUIT.name} fait déjà partie de l’équipe.`);
  if (!s.projects.some((p) => p.outcome)) return fail('Une recrue se libère après ton premier bilan.');
  const n = clone(s);
  n.recruit.hired = true;
  log(n, `${RECRUIT.name} rejoint le garage (${eur(WEEKLY.recruit)}/semaine). Il prend le support.`);
  return done(n, `${RECRUIT.name} s’installe au second bureau.`);
}

export function setRecruitPost(s: TycoonState, post: 'support' | 'sales'): Result {
  if (!s.recruit.hired) return fail('Pas encore de recrue.');
  const n = clone(s);
  n.recruit.post = post;
  return done(n);
}

/** Achat hors projet (capacité pour le catalogue) : installé tout de suite. */
export function buyEquipment(s: TycoonState, kind: EquipKind, slot: SlotId): Result {
  const d = EQUIPMENT[kind];
  if (!rackReady(s, slot)) {
    if (s.cash < d.price + RACK_PRICE) return fail(`Il manque ${eur(d.price + RACK_PRICE - s.cash)} (baie B comprise).`);
  } else if (s.cash < d.price) return fail(`Il manque ${eur(d.price - s.cash)}.`);
  if (usedU(s, slot) + d.u > slotDef(slot).units) return fail(`Plus assez de place dans la baie ${slotDef(slot).circuit}.`);
  const n = clone(s);
  if (!n.rackB && slot === 'B1') {
    n.rackB = true;
    post(n, newId(n, 'achat-'), -RACK_PRICE, 'achat', 'Baie équipée sur B');
  }
  const e = addEquipment(n, kind, slot);
  post(n, newId(n, 'achat-'), -d.price, 'achat', `${d.name} · circuit ${slotDef(slot).circuit}`);
  log(n, `${e.label} installé sur le circuit ${slotDef(slot).circuit}.`);
  return done(n, `${e.label} installé.`);
}

/** Déplacer une machine change son circuit : les essais du plan concerné deviennent périmés. */
export function moveEquipment(s: TycoonState, eid: string, to: SlotId): Result {
  const e0 = equipmentById(s, eid);
  if (!e0) return fail('Machine inconnue.');
  if (e0.slot === to) return fail('Elle y est déjà.');
  if (!rackReady(s, to)) return fail('Pas de baie sur ce circuit.');
  if (usedU(s, to) + EQUIPMENT[e0.kind].u > slotDef(to).units) return fail('Plus assez de place.');
  const n = clone(s);
  equipmentById(n, eid)!.slot = to;
  log(n, `${e0.label} déplacé sur le circuit ${slotDef(to).circuit}.`);
  return done(n, `${e0.label} est maintenant sur ${slotDef(to).circuit}. Les essais qui le concernent sont à refaire.`);
}

export function createOffer(s: TycoonState, o: { name: string; fromProject: string; tier: Tier; price: number }): Result {
  const name = o.name.trim();
  if (!name || name.length > 40) return fail('Donne à ton offre un nom de 1 à 40 caractères.');
  if (s.offers.some((x) => x.name.toLowerCase() === name.toLowerCase())) return fail('Une offre porte déjà ce nom.');
  if (!Number.isInteger(o.price) || o.price < 100 || o.price > 100_000) return fail('Fixe un tarif entre 1 € et 1 000 € par semaine.');
  const p = s.projects.find((x) => x.id === o.fromProject);
  if (!p || p.status !== 'delivered') return fail('Une offre part d’un projet livré.');
  const family = projectDef(p.id).family;
  const n = clone(s);
  const offer: Offer = { id: newId(n, 'o'), name, family, tier: family === 'backup' ? 'standard' : o.tier, price: o.price, fromProject: p.id, publishedWeek: n.week, reported: false };
  n.offers.push(offer);
  log(n, `Offre « ${name} » publiée à ${eur(o.price)}/semaine, à partir de « ${p.name} ».`);
  return done(n, `Offre « ${name} » publiée. Les prospects l’étudient à la fin de la semaine.`);
}

export function setOfferPrice(s: TycoonState, oid: string, price: number): Result {
  if (!Number.isInteger(price) || price < 100 || price > 100_000) return fail('Fixe un tarif entre 1 € et 1 000 € par semaine.');
  const o = s.offers.find((x) => x.id === oid);
  if (!o) return fail('Offre inconnue.');
  const n = clone(s);
  n.offers.find((x) => x.id === oid)!.price = price;
  log(n, `Tarif de « ${o.name} » : ${eur(price)}/semaine (les abonnés gardent leur prix).`);
  return done(n, 'Tarif mis à jour pour les prochains clients.');
}

export function ack(s: TycoonState, iid: string): Result {
  if (!s.inbox.some((i) => i.id === iid)) return fail('Rien à confirmer.');
  const n = clone(s);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  return done(n);
}

// ------------------------------------------------------------------ Fin de semaine

function reserveSub(n: TycoonState, family: Family, tier: Tier, owner: Owner): boolean {
  const pick = (kind: EquipKind, circuit?: Circuit) =>
    n.equipment.filter((e) => e.kind === kind && (!circuit || circuitOf(e) === circuit) && freeUnits(n, e) >= 1).sort((a, b) => freeUnits(n, b) - freeUnits(n, a))[0];
  let picks: Equipment[];
  if (family === 'backup') {
    const nas = pick('nas');
    const copy = pick('copy');
    if (!nas || !copy) return false;
    picks = [nas, copy];
  } else if (tier === 'continuity') {
    const a = pick('host', 'A');
    const b = pick('host', 'B');
    if (!a || !b) return false;
    picks = [a, b];
  } else {
    const h = pick('host');
    if (!h) return false;
    picks = [h];
  }
  for (const e of picks) n.reservations.push({ id: newId(n, 'r'), equipId: e.id, units: 1, owner });
  return true;
}

function offerFor(n: TycoonState, cohort: (typeof COHORTS)[number]): { offer: Offer | null; reason: RefusalReason | null } {
  const offers = n.offers.filter((o) => o.family === cohort.family);
  if (!offers.length) return { offer: null, reason: null };
  let reason: RefusalReason = 'prix';
  const ok: Offer[] = [];
  for (const o of offers) {
    if (cohort.needsTier && o.tier !== cohort.needsTier) reason = 'niveau';
    else if (cohort.needsRef && !n.refs.includes(cohort.needsRef)) reason = 'reference';
    else if (o.price > cohort.maxPrice) reason = 'prix';
    else ok.push(o);
  }
  ok.sort((a, b) => a.price - b.price);
  return ok.length ? { offer: ok[0], reason: null } : { offer: null, reason };
}

function sell(n: TycoonState, boost: boolean): void {
  for (const c of COHORTS) {
    const open = n.prospects.filter((x) => x.cohort === c.id && x.status === 'open').sort((a, b) => a.seen - b.seen);
    for (const pr of boost ? open : open.slice(0, 1)) {
      const { offer, reason } = offerFor(n, c);
      if (!offer && !reason) break;
      pr.seen = n.week;
      if (!offer) {
        pr.reason = reason;
        continue;
      }
      const subId = newId(n, 's');
      if (!reserveSub(n, offer.family, offer.tier, { kind: 'sub', id: subId })) {
        pr.reason = 'capacite';
        continue;
      }
      pr.status = 'signed';
      pr.reason = null;
      n.subscribers.push({ id: subId, prospectId: pr.id, offerId: offer.id, name: pr.name, price: offer.price, startWeek: n.week + 1, served: 0, term: SUBSCRIPTION.firstTerm, ticket: 'none', grace: false, status: 'active', goneReason: null });
      log(n, `${pr.name} s’abonne à « ${offer.name} » (${eur(offer.price)}/semaine).`);
    }
  }
}

export function offerStats(s: TycoonState, oid: string) {
  const o = s.offers.find((x) => x.id === oid)!;
  const subs = s.subscribers.filter((x) => x.offerId === oid);
  const cohorts = COHORTS.filter((c) => c.family === o.family).map((c) => c.id);
  const prospects = s.prospects.filter((p) => cohorts.includes(p.cohort) && p.status === 'open');
  const revenue = s.ledger.filter((e) => e.kind === 'abonnement' && subs.some((x) => e.id.startsWith(`sub:${x.id}:`))).reduce((a, e) => a + e.amount, 0);
  return {
    active: subs.filter((x) => x.status === 'active').length,
    gone: subs.filter((x) => x.status === 'gone').length,
    revenue,
    refusedPrice: prospects.filter((p) => p.reason === 'prix').length,
    refusedTier: prospects.filter((p) => p.reason === 'niveau').length,
    refusedRef: prospects.filter((p) => p.reason === 'reference').length,
    waiting: prospects.filter((p) => p.reason === 'capacite').length,
  };
}

function reception(n: TycoonState, o: Offer): Voice[] {
  const reasons: string[] = [];
  for (const c of COHORTS.filter((x) => x.family === o.family)) {
    const open = n.prospects.filter((p) => p.cohort === c.id && p.status === 'open');
    const label = c.label.toLowerCase();
    const price = open.filter((p) => p.reason === 'prix').length;
    const tier = open.filter((p) => p.reason === 'niveau').length;
    const ref = open.filter((p) => p.reason === 'reference').length;
    if (price) reasons.push(`${price} ${label} ont refusé ton tarif (leur plafond : ${eur(c.maxPrice)}/semaine).`);
    if (tier) reasons.push(`${tier} ${label} veulent le niveau continuité.`);
    if (ref) reasons.push(`${ref} ${label} attendent une référence : ${c.needsRef === 'continuite' ? 'une continuité validée en recette' : 'une restauration validée en recette'}.`);
  }
  const waiting = offerStats(n, o.id).waiting;
  if (waiting) reasons.push(`${waiting} commande${waiting > 1 ? 's attendent' : ' attend'} une machine disponible.`);
  const signed = n.subscribers.filter((x) => x.offerId === o.id).length;
  return [
    { who: 'Abonnés', text: `${signed ? `${signed} client${signed > 1 ? 's' : ''} à ${eur(o.price)}/semaine. ` : ''}${reasons.join(' ') || (signed ? '' : 'Personne n’a encore étudié l’offre.')}`.trim() },
    { who: 'Le technicien en toi', text: `« Chaque abonné demandera du support toutes les ${SUBSCRIPTION.ticketAfter} semaines. Une semaine de support en règle ${SUBSCRIPTION.ticketsPerWeek}. »` },
    { who: 'Le vendeur en toi', text: n.recruit.hired && n.recruit.post === 'sales' ? `${RECRUIT.name} prospecte : tous les segments étudient tes offres chaque semaine.` : 'Sans prospection, un seul prospect par segment étudie tes offres chaque semaine.' },
  ];
}

function endWeek(n: TycoonState, activity: 'project' | 'lab' | Activity): void {
  // Une semaine n'est comptée qu'une fois, quelle que soit la vitesse ou la reprise.
  if (n.weeks.some((w) => w.week === n.week)) return;
  n.weeks.push({ week: n.week, activity });
  let support = activity === 'support' ? SUBSCRIPTION.ticketsPerWeek : 0;
  let boost = activity === 'sales';
  if (n.recruit.hired) {
    if (n.recruit.post === 'support') support += SUBSCRIPTION.ticketsPerWeek;
    else boost = true;
  }
  for (const x of n.subscribers.filter((y) => y.status === 'active' && y.ticket === 'open')) {
    if (support <= 0) break;
    x.ticket = 'none';
    x.grace = false;
    support -= 1;
    log(n, `Demande de ${x.name} traitée.`);
  }
  // Abonnements servis.
  for (const x of n.subscribers.filter((y) => y.status === 'active' && y.startWeek <= n.week)) {
    if (subscriberReservations(n, x.id).length === 0) continue;
    x.served += 1;
    post(n, `sub:${x.id}:w${n.week}`, x.price, 'abonnement', `Abonnement · ${x.name}`);
    if (x.served >= x.term) {
      if (x.ticket === 'open' && x.grace) {
        x.status = 'gone';
        x.goneReason = 'Sa demande de support est restée sans réponse.';
        n.reservations = n.reservations.filter((r) => !(r.owner.kind === 'sub' && r.owner.id === x.id));
        log(n, `${x.name} part : sa demande de support est restée sans réponse.`);
        continue;
      }
      if (x.ticket === 'open') {
        x.grace = true;
        x.term += 1;
        log(n, `${x.name} accorde une dernière semaine pour traiter sa demande avant de partir.`);
      } else {
        x.term += SUBSCRIPTION.renewTerm;
        log(n, `${x.name} renouvelle pour ${SUBSCRIPTION.renewTerm} semaines.`);
      }
    }
    if (x.served % SUBSCRIPTION.ticketAfter === 0 && x.ticket === 'none' && x.status === 'active') {
      x.ticket = 'open';
      log(n, `${x.name} ouvre une demande de support.`);
    }
  }
  sell(n, boost);
  for (const o of n.offers) {
    n.receptions[o.id] = reception(n, o);
    if (!o.reported) {
      o.reported = true;
      inbox(n, 'reception', o.id, `Réception de l’offre « ${o.name} »`);
    }
  }
  labWeek(n);
  const c = weeklyCosts(n);
  post(n, `w${n.week}:charges`, -c.base, 'charges', 'Local et fondateur');
  if (c.recruit) post(n, `w${n.week}:recrue`, -c.recruit, 'recrue', `Salaire de ${RECRUIT.name}`);
  if (c.power) post(n, `w${n.week}:conso`, -c.power, 'conso', 'Consommation électrique');
  if (c.support) post(n, `w${n.week}:support`, -c.support, 'support', 'Outillage de support');
  // Corrections arrivées à échéance.
  for (const p of n.projects.filter((x) => x.status === 'correction' && x.correctionWeek !== null && x.correctionWeek <= n.week)) {
    p.status = 'failed';
    p.phase = 'done';
    if (p.outcome) p.outcome.verdict = 'echec';
    n.reservations = n.reservations.filter((r) => !(r.owner.kind === 'project' && r.owner.id === p.id));
    log(n, `Pas de correction pour « ${p.name} » : le solde est perdu.`);
  }
  n.week += 1;
  openBriefs(n);
  if (n.week > SEASON_WEEKS && !n.seasonReported) {
    n.seasonReported = true;
    inbox(n, 'season', null, 'Fin de la saison pilote');
    log(n, 'Fin de la saison pilote. Tu peux continuer à exploiter ton garage.');
  }
}

// ------------------------------------------------------------------ Bilan de saison

export interface SeasonReport {
  cash: number;
  catalogueRevenue: number;
  catalogueCost: number;
  best: { project: string; text: string; note: number } | null;
  missed: string | null;
  goals: { custom: boolean; subscriber: boolean; positive: boolean };
  refused: { price: number; tier: number; ref: number; waiting: number };
}

export function seasonReport(s: TycoonState): SeasonReport {
  const catalogueRevenue = s.ledger.filter((e) => e.kind === 'abonnement').reduce((a, e) => a + e.amount, 0);
  const catalogueCost = s.ledger.filter((e) => e.kind === 'support').reduce((a, e) => a - e.amount, 0);
  let best: SeasonReport['best'] = null;
  let missed: string | null = null;
  for (const p of s.projects) {
    if (!p.outcome) continue;
    if (!best || p.outcome.note > best.note) best = { project: p.name, text: p.outcome.comment, note: p.outcome.note };
    const miss = p.outcome.results.find((r) => !r.ok);
    if (miss && !missed) missed = `${p.name} : ${PROMISE_LABEL[miss.promise].charAt(0).toLowerCase()}${PROMISE_LABEL[miss.promise].slice(1)}`;
  }
  const open = s.prospects.filter((p) => p.status === 'open');
  return {
    cash: s.cash,
    catalogueRevenue,
    catalogueCost,
    best,
    missed,
    goals: { custom: s.projects.some((p) => p.status === 'delivered'), subscriber: s.subscribers.some((x) => x.status === 'active'), positive: s.cash > 0 },
    refused: {
      price: open.filter((p) => p.reason === 'prix').length,
      tier: open.filter((p) => p.reason === 'niveau').length,
      ref: open.filter((p) => p.reason === 'reference').length,
      waiting: open.filter((p) => p.reason === 'capacite').length,
    },
  };
}

// ------------------------------------------------------------------ Labo : concevoir, publier, vendre

export function segmentDef(id: SegmentId): SegmentDef {
  const d = SEGMENTS.find((x) => x.id === id);
  if (!d) throw new Error(`Segment inconnu : ${id}`);
  return d;
}

/** Produit en développement ou prêt à publier (un seul à la fois : le fondateur est seul). */
export function labProduct(s: TycoonState): Product | null {
  return s.products.find((p) => p.status === 'dev' || p.status === 'ready') ?? null;
}

export function productById(s: TycoonState, id: string): Product | undefined {
  return s.products.find((p) => p.id === id);
}

const released = (s: TycoonState) => s.products.filter((p) => p.status === 'market' || p.status === 'retired');

/** Pourquoi un segment est verrouillé, ou null s'il est ouvert. */
export function segmentLock(s: TycoonState, d: SegmentDef): string | null {
  const u = d.unlock;
  const what = (k: ProductKind) => (k === 'server' ? 'un serveur' : 'une offre d’hébergement');
  if (u.kind === 'start') return null;
  if (u.kind === 'released') return released(s).some((p) => p.kind === u.of) ? null : `Publie d’abord ${what(u.of)}.`;
  return released(s).some((p) => p.kind === u.of && (p.note ?? 0) >= u.min) ? null : `Publie ${what(u.of)} noté ${u.min}/10 ou plus.`;
}

export function kindLock(s: TycoonState, kind: ProductKind): string | null {
  const locks = SEGMENTS.filter((d) => d.kind === kind).map((d) => segmentLock(s, d));
  return locks.some((l) => l === null) ? null : locks[0];
}

/** Pourquoi le labo ne peut pas démarrer de produit maintenant, ou null. */
export function labBusy(s: TycoonState): string | null {
  if (labProduct(s)) return 'Un produit est déjà en cours au labo.';
  if (activeProject(s)) return 'Termine d’abord le projet client en cours.';
  if (s.inbox.some((i) => i.kind === 'debrief')) return 'Lis d’abord le bilan en attente.';
  return null;
}

/** Notoriété : chaque produit noté 7 ou plus attire davantage de clients pour les suivants. */
export function fame(s: TycoonState): number {
  const hits = released(s).filter((p) => (p.note ?? 0) >= 7).length;
  return Math.min(LAB.fameMax, 1 + LAB.famePerHit * hits);
}

/** Abonnés que les machines du garage peuvent héberger, au total. */
export function hostingCapacity(s: TycoonState): number {
  return s.equipment.length * LAB.subsPerMachine;
}

export function hostedSubs(s: TycoonState): number {
  return s.products.reduce((a, p) => a + (p.kind === 'hosting' ? p.subs : 0), 0);
}

export function startProduct(s: TycoonState, kind: ProductKind, segment: SegmentId, rawName: string): Result {
  const busy = labBusy(s);
  if (busy) return fail(busy);
  const d = SEGMENTS.find((x) => x.id === segment);
  if (!d || d.kind !== kind) return fail('Segment inconnu.');
  const lock = segmentLock(s, d);
  if (lock) return fail(lock);
  const name = rawName.trim();
  if (!name || name.length > 40) return fail('Donne au produit un nom de 1 à 40 caractères.');
  if (s.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail('Un produit porte déjà ce nom.');
  const n = clone(s);
  n.products.push({
    id: newId(n, 'pd'),
    kind,
    segment,
    name,
    status: 'dev',
    stage: 0,
    points: [],
    note: null,
    hints: [],
    price: null,
    startWeek: n.week,
    releaseWeek: null,
    acc: 0,
    churnAcc: 0,
    subs: 0,
    history: [],
  });
  log(n, `Labo : tu lances « ${name} » (${d.label}).`);
  return done(n, `« ${name} » entre en ${STAGES[kind][0].label.toLowerCase()}.`);
}

/** Écart entre la répartition posée et l'attente du marché, pour une phase (0 = parfait). */
function gap(points: number[], ideal: number[]): number {
  return points.reduce((a, v, i) => a + Math.abs(v - ideal[i]), 0);
}

/** Note sur 10 : 6 points d'accord par phase moins l'écart, sur 18. */
export function productNote(d: SegmentDef, points: [number, number, number][]): number {
  const m = points.reduce((a, p, i) => a + Math.max(0, LAB.points - gap(p, d.ideal[i])), 0);
  return Math.max(1, Math.round((10 * m) / (LAB.points * STAGES[d.kind].length)));
}

function hintOf(d: SegmentDef, stage: number, p: number[]): { text: string; axis: string } | null {
  const axes = STAGES[d.kind][stage].axes;
  let best = -1;
  let diff = 0;
  p.forEach((v, i) => {
    const x = d.ideal[stage][i] - v;
    if (Math.abs(x) > Math.abs(diff)) {
      diff = x;
      best = i;
    }
  });
  if (best < 0) return null;
  const a = axes[best];
  return { text: `${STAGES[d.kind][stage].label} : les clients auraient voulu ${diff > 0 ? 'plus' : 'moins'} de ${a.label.toLowerCase()}.`, axis: a.id };
}

/** Valide une phase du labo : coûte une semaine de développement. */
export function confirmStage(s: TycoonState, pid: string, points: number[]): Result {
  const p0 = productById(s, pid);
  if (!p0 || p0.status !== 'dev') return fail('Ce produit n’est pas en développement.');
  if (s.inbox.some((i) => i.kind === 'debrief')) return fail('Lis d’abord le bilan en attente.');
  if (points.length !== 3 || points.some((v) => !Number.isInteger(v) || v < 0 || v > LAB.maxAxis)) return fail(`Chaque axe reçoit de 0 à ${LAB.maxAxis} points.`);
  if (points.reduce((a, v) => a + v, 0) !== LAB.points) return fail(`Répartis exactement ${LAB.points} points.`);
  const cost = LAB.stageCost[p0.kind];
  if (s.cash < cost) return fail(`Il manque ${eur(cost - s.cash)} pour cette semaine de développement.`);
  const n = clone(s);
  const p = productById(n, pid)!;
  const d = segmentDef(p.segment);
  const stage = STAGES[p.kind][p.stage];
  p.points.push(points as [number, number, number]);
  post(n, `${p.id}:dev${p.stage}`, -cost, 'labo', `Labo · ${p.name} · ${stage.label}`);
  log(n, `Labo : phase « ${stage.label} » de « ${p.name} » terminée.`);
  p.stage += 1;
  if (p.stage >= STAGES[p.kind].length) {
    p.status = 'ready';
    p.note = productNote(d, p.points);
    p.hints = [];
    p.points.forEach((pts, i) => {
      const h = hintOf(d, i, pts);
      if (!h) return;
      p.hints.push(h.text);
      const k = n.known[p.segment] ?? [];
      if (!k.includes(h.axis)) k.push(h.axis);
      n.known[p.segment] = k;
    });
    log(n, `Labo : « ${p.name} » est prêt. Note du prototype : ${p.note}/10.`);
  }
  endWeek(n, 'lab');
  return done(n);
}

/** Publie le produit prêt : les ventes commencent à la fin de cette semaine. Ne consomme pas de semaine. */
export function releaseProduct(s: TycoonState, pid: string, price: PriceId): Result {
  const p0 = productById(s, pid);
  if (!p0 || p0.status !== 'ready') return fail('Ce produit n’est pas prêt.');
  if (!PRICES.some((x) => x.id === price)) return fail('Prix inconnu.');
  const n = clone(s);
  const p = productById(n, pid)!;
  p.status = 'market';
  p.price = price;
  p.releaseWeek = n.week;
  const d = segmentDef(p.segment);
  log(n, `« ${p.name} » est publié (${PRICES.find((x) => x.id === price)!.label.toLowerCase()} : ${eur(unitPrice(d, price))}${p.kind === 'hosting' ? ' par abonné et par semaine' : ' la machine'}).`);
  return done(n, `« ${p.name} » est en vente.`);
}

export function unitPrice(d: SegmentDef, price: PriceId): number {
  // Arrondi à l'euro : un prix affiché sans centimes.
  return Math.round((d.price * PRICES.find((x) => x.id === price)!.factor) / 100) * 100;
}

/** Demande attendue d'une semaine, avant arrondi. */
function demand(s: TycoonState, p: Product, age: number): number {
  const d = segmentDef(p.segment);
  const q = ((p.note ?? 1) / 7) ** 2;
  const curve = p.kind === 'server' ? (SERVER_CURVE[age] ?? 0) : hostingCurve(age);
  return d.market * curve * q * PRICES.find((x) => x.id === p.price)!.demand * fame(s);
}

/** Fin de semaine du labo : ventes, abonnés, départs. Écritures uniques par produit et par semaine. */
function labWeek(n: TycoonState): void {
  for (const p of n.products.filter((x) => x.status === 'market' && x.releaseWeek !== null && x.releaseWeek <= n.week)) {
    if (p.history.some((h) => h.week === n.week)) continue;
    const d = segmentDef(p.segment);
    const age = n.week - p.releaseWeek!;
    const price = unitPrice(d, p.price!);
    p.acc += demand(n, p, age);
    let units = Math.floor(p.acc + 1e-9);
    p.acc -= units;
    let missed = 0;
    let revenue: number;
    let cost: number;
    if (p.kind === 'server') {
      revenue = units * price;
      cost = units * d.cost;
      if (units) {
        post(n, `${p.id}:w${n.week}:vente`, revenue, 'vente', `Ventes · ${p.name} (${units})`);
        post(n, `${p.id}:w${n.week}:fab`, -cost, 'fabrication', `Fabrication · ${p.name} (${units})`);
      }
    } else {
      p.churnAcc += p.subs * churnRate(p.note ?? 1);
      const gone = Math.min(p.subs, Math.floor(p.churnAcc + 1e-9));
      p.churnAcc -= gone;
      p.subs -= gone;
      const room = Math.max(0, hostingCapacity(n) - hostedSubs(n));
      if (units > room) {
        missed = units - room;
        units = room;
      }
      p.subs += units;
      revenue = p.subs * price;
      cost = p.subs * d.cost;
      if (p.subs) {
        post(n, `${p.id}:w${n.week}:abos`, revenue, 'hebergement', `Hébergement · ${p.name} (${p.subs} abonnés)`);
        post(n, `${p.id}:w${n.week}:exploit`, -cost, 'exploitation', `Exploitation · ${p.name}`);
      }
      if (missed) log(n, `« ${p.name} » : ${missed} client${missed > 1 ? 's' : ''} refusé${missed > 1 ? 's' : ''} faute de machines.`);
    }
    p.history.push({ week: n.week, units, subs: p.kind === 'hosting' ? p.subs : 0, missed, revenue, cost });
    if (p.kind === 'server' && age + 1 >= SERVER_CURVE.length) {
      p.status = 'retired';
      log(n, `« ${p.name} » quitte le catalogue après ${SERVER_CURVE.length} semaines : ${productTotals(p).units} machines vendues.`);
    }
  }
}

export function productTotals(p: Product): { units: number; revenue: number; cost: number; profit: number; best: number } {
  const units = p.history.reduce((a, h) => a + h.units, 0);
  const revenue = p.history.reduce((a, h) => a + h.revenue, 0);
  const cost = p.history.reduce((a, h) => a + h.cost, 0);
  const best = p.history.reduce((a, h) => Math.max(a, p.kind === 'hosting' ? h.subs : h.units), 0);
  return { units, revenue, cost, profit: revenue - cost, best };
}

/** Bilan d'une semaine passée, d'après le grand livre : entrées, sorties, trésorerie de fin. */
export function weekLedger(s: TycoonState): { week: number; income: number; spend: number; cash: number }[] {
  const out: { week: number; income: number; spend: number; cash: number }[] = [];
  let cash = START_CASH;
  for (let w = 1; w < s.week; w++) {
    const es = s.ledger.filter((e) => e.week === w);
    const income = es.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
    const spend = es.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0);
    cash += income - spend;
    out.push({ week: w, income, spend, cash });
  }
  return out;
}

/** Résultat net des produits la semaine dernière (pour l'estimation hebdomadaire). */
export function productsLastWeek(s: TycoonState): number {
  return s.products.reduce((a, p) => {
    const h = p.history.find((x) => x.week === s.week - 1);
    return a + (h ? h.revenue - h.cost : 0);
  }, 0);
}
