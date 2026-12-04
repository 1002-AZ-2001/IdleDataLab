/**
 * Moteur pur du mode Tycoon : une saison de semaines jouées au tour par tour.
 * Aucune horloge réelle ni progression hors ligne : seul « Avancer d'une semaine » fait passer le temps.
 * Montants en centimes. Chaque mouvement de caisse passe par une écriture identifiée et unique (pas de double paiement).
 */
import {
  COHORTS,
  EQUIPMENT,
  PROJECTS,
  PROMISE_LABEL,
  RACK_PRICE,
  SEASON_WEEKS,
  SLOTS,
  STAFF,
  START_CASH,
  SUBSCRIPTION,
  TYCOON_VERSION,
  WEEKLY,
  type Circuit,
  type CohortId,
  type EquipKind,
  type Family,
  type ProjectDef,
  type PromiseId,
  type QuoteDef,
  type Reference,
  type Skill,
  type SlotId,
  type TaskStep,
  type Tier,
} from '../content/tycoon';

// ------------------------------------------------------------------ État

export interface Equipment {
  id: string;
  kind: EquipKind;
  label: string;
  slot: SlotId;
  status: 'ordered' | 'online';
  /** Déplacement programmé vers un autre emplacement. */
  moveTo: SlotId | null;
}

export type Owner = { kind: 'project'; id: string } | { kind: 'sub'; id: string };

export interface Reservation {
  id: string;
  equipId: string;
  units: number;
  owner: Owner;
}

export type TaskRef =
  | { type: 'project'; projectId: string; step: TaskStep }
  | { type: 'install'; slot: SlotId; equipIds: string[]; rack: boolean }
  | { type: 'move'; equipId: string; to: SlotId }
  | { type: 'offer'; offerId: string };

export interface Task {
  id: string;
  skill: Skill;
  label: string;
  weeksLeft: number;
  ref: TaskRef;
}

export type Post = { type: 'task'; taskId: string } | { type: 'sales' } | { type: 'support' } | null;

export interface StaffState {
  id: string;
  post: Post;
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
  paid: number;
  verdict: 'reussi' | 'partiel' | 'correction' | 'rattrape' | 'echec';
  rating: number;
  voices: Voice[];
}

export type ProjectStatus = 'upcoming' | 'brief' | 'signed' | 'correction' | 'delivered' | 'failed' | 'declined' | 'expired';

export interface Project {
  id: string;
  status: ProjectStatus;
  quoteId: string | null;
  signedWeek: number | null;
  done: TaskStep[];
  outcome: Outcome | null;
  correctionWeek: number | null;
  /** Modèle réutilisé à la signature. */
  usedTemplate: string | null;
}

export interface Proof {
  projectId: string;
  kind: 'cutA' | 'restore';
  ok: boolean;
  detail: string;
  planKey: string;
  week: number;
}

export interface Offer {
  id: string;
  name: string;
  family: Family;
  tier: Tier;
  price: number;
  status: 'design' | 'published';
  templateId: string | null;
  createdWeek: number;
  publishedWeek: number | null;
  reported: boolean;
}

export type RefusalReason = 'prix' | 'niveau' | 'reference' | 'capacite';

export interface Prospect {
  id: string;
  cohort: CohortId;
  name: string;
  status: 'open' | 'signed';
  reason: RefusalReason | null;
  /** Dernière semaine où ce prospect a étudié les offres. */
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
  ticketsDone: number;
  status: 'active' | 'gone';
  goneReason: string | null;
  lostWeeks: number;
}

export interface Template {
  id: string;
  name: string;
  family: Family;
  tier: Tier;
  fromProject: string;
  recipe: string[];
}

export type LedgerKind = 'acompte' | 'solde' | 'abonnement' | 'achat' | 'salaires' | 'local' | 'conso' | 'support';

export interface LedgerEntry {
  id: string;
  week: number;
  amount: number;
  kind: LedgerKind;
  label: string;
}

export interface InboxItem {
  id: string;
  kind: 'brief' | 'debrief' | 'reception' | 'season';
  ref: string | null;
  title: string;
}

export interface JournalEntry {
  week: number;
  text: string;
}

export interface TycoonState {
  version: number;
  week: number;
  cash: number;
  rackB: 'none' | 'ordered' | 'online';
  staff: StaffState[];
  equipment: Equipment[];
  reservations: Reservation[];
  tasks: Task[];
  projects: Project[];
  offers: Offer[];
  prospects: Prospect[];
  subscribers: Subscriber[];
  templates: Template[];
  proofs: Proof[];
  refs: Reference[];
  ledger: LedgerEntry[];
  inbox: InboxItem[];
  /** Réceptions d'offres (trois voix) gardées pour le portefeuille. */
  receptions: Record<string, Voice[]>;
  journal: JournalEntry[];
  nextId: number;
  seasonReported: boolean;
}

export type Result = { ok: true; state: TycoonState; message?: string } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const done = (state: TycoonState, message?: string): Result => ({ ok: true, state, message });

// ------------------------------------------------------------------ Outils

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** 123456 centimes → « 1 234,56 € » (espace insécable avant l'unité). */
export function eur(cents: number): string {
  const v = cents / 100;
  const s = Number.isInteger(v) ? new Intl.NumberFormat('fr-FR').format(v) : nf.format(v);
  return `${s} €`;
}

export function projectDef(id: string): ProjectDef {
  const d = PROJECTS.find((p) => p.id === id);
  if (!d) throw new Error(`Projet inconnu : ${id}`);
  return d;
}

export function quoteOf(p: Project): QuoteDef | null {
  if (!p.quoteId) return null;
  return projectDef(p.id).quotes.find((q) => q.id === p.quoteId) ?? null;
}

export function slotDef(id: SlotId) {
  return SLOTS.find((s) => s.id === id)!;
}

export function circuitOf(e: Equipment): Circuit {
  return slotDef(e.slot).circuit;
}

export function staffName(id: string): string {
  return STAFF.find((s) => s.id === id)?.name ?? id;
}

function id(n: TycoonState, prefix: string): string {
  return `${prefix}${n.nextId++}`;
}

function log(n: TycoonState, text: string): void {
  n.journal.push({ week: n.week, text });
  if (n.journal.length > 200) n.journal.splice(0, n.journal.length - 200);
}

/** Écriture comptable unique : une seconde écriture avec le même identifiant est ignorée. */
function post(n: TycoonState, entryId: string, amount: number, kind: LedgerKind, label: string): boolean {
  if (n.ledger.some((e) => e.id === entryId)) return false;
  n.ledger.push({ id: entryId, week: n.week, amount, kind, label });
  n.cash += amount;
  return true;
}

function inbox(n: TycoonState, kind: InboxItem['kind'], ref: string | null, title: string): void {
  n.inbox.push({ id: id(n, 'i'), kind, ref, title });
}

const clone = (s: TycoonState): TycoonState => structuredClone(s);

// ------------------------------------------------------------------ Création

export function createTycoon(): TycoonState {
  const n: TycoonState = {
    version: TYCOON_VERSION,
    week: 1,
    cash: START_CASH,
    rackB: 'none',
    staff: STAFF.map((s) => ({ id: s.id, post: null })),
    equipment: [],
    reservations: [],
    tasks: [],
    projects: PROJECTS.map((p) => ({
      id: p.id,
      status: 'upcoming',
      quoteId: null,
      signedWeek: null,
      done: [],
      outcome: null,
      correctionWeek: null,
      usedTemplate: null,
    })),
    offers: [],
    prospects: [],
    subscribers: [],
    templates: [],
    proofs: [],
    refs: [],
    ledger: [],
    inbox: [],
    receptions: {},
    journal: [],
    nextId: 1,
    seasonReported: false,
  };
  for (const c of COHORTS) for (const name of c.prospects) n.prospects.push({ id: id(n, 'pr'), cohort: c.id, name, status: 'open', reason: null, seen: 0 });
  log(n, 'Tu ouvres ton hébergement : une baie de 8U sur le circuit A, un emplacement libre sur B, Inès et Malik.');
  openBriefs(n);
  return n;
}

function openBriefs(n: TycoonState): void {
  for (const p of n.projects) {
    const d = projectDef(p.id);
    if (p.status === 'upcoming' && n.week >= d.briefWeek) {
      p.status = 'brief';
      inbox(n, 'brief', p.id, `Nouveau brief : ${d.title}`);
      log(n, `${d.client} (${d.org}) t’envoie un brief : « ${d.title} ».`);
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

export function rackReady(s: TycoonState, slot: SlotId): 'online' | 'ordered' | 'none' {
  if (slotDef(slot).rackAtStart) return 'online';
  return s.rackB;
}

/** U occupés dans une baie, y compris les machines commandées et celles qui doivent y arriver. */
export function usedU(s: TycoonState, slot: SlotId): number {
  return s.equipment.filter((e) => e.slot === slot || e.moveTo === slot).reduce((a, e) => a + EQUIPMENT[e.kind].u, 0);
}

export function projectReservations(s: TycoonState, pid: string): Reservation[] {
  return s.reservations.filter((r) => r.owner.kind === 'project' && r.owner.id === pid);
}

export function subscriberReservations(s: TycoonState, sid: string): Reservation[] {
  return s.reservations.filter((r) => r.owner.kind === 'sub' && r.owner.id === sid);
}

/** Services portés par une machine (pour annoncer l'effet d'une coupure ou d'un déplacement). */
export function servicesOn(s: TycoonState, eid: string): string[] {
  const out: string[] = [];
  for (const r of s.reservations.filter((x) => x.equipId === eid)) {
    if (r.owner.kind === 'project') out.push(projectDef(r.owner.id).title);
    else {
      const sub = s.subscribers.find((x) => x.id === r.owner.id);
      if (sub) out.push(sub.name);
    }
  }
  return out;
}

/** Signature du plan d'un projet : toute modification de placement, de circuit ou de configuration l'invalide. */
export function planKey(s: TycoonState, pid: string): string {
  const p = s.projects.find((x) => x.id === pid);
  const parts = projectReservations(s, pid)
    .map((r) => {
      const e = equipmentById(s, r.equipId);
      return `${r.equipId}@${e?.slot}/${e?.status}:${r.units}`;
    })
    .sort();
  return [...parts, ...(p?.done ?? []).slice().sort()].join('|');
}

export function validProof(s: TycoonState, pid: string): Proof | null {
  const key = planKey(s, pid);
  const list = s.proofs.filter((p) => p.projectId === pid);
  const last = list[list.length - 1];
  return last && last.planKey === key ? last : null;
}

export function lastProof(s: TycoonState, pid: string): Proof | null {
  const list = s.proofs.filter((p) => p.projectId === pid);
  return list[list.length - 1] ?? null;
}

export function deposit(def: ProjectDef, q: QuoteDef): number {
  return Math.round(q.total * def.depositRate);
}

export function requiredSteps(p: Project): TaskStep[] {
  const d = projectDef(p.id);
  return d.tasks.filter((t) => !t.optional && (!t.quotes || (p.quoteId && t.quotes.includes(p.quoteId)))).map((t) => t.step);
}

export function staffOn(s: TycoonState, taskId: string): string | null {
  return s.staff.find((x) => x.post?.type === 'task' && x.post.taskId === taskId)?.id ?? null;
}

export function weeklyCosts(s: TycoonState): { salaries: number; rent: number; power: number; support: number; total: number } {
  const power = s.equipment.filter((e) => e.status === 'online').length * WEEKLY.powerPerMachine;
  const support = s.subscribers.filter((x) => x.status === 'active').length * WEEKLY.supportPerSubscriber;
  return { salaries: WEEKLY.salaries, rent: WEEKLY.rent, power, support, total: WEEKLY.salaries + WEEKLY.rent + power + support };
}

export function weeklyRevenue(s: TycoonState): number {
  return s.subscribers.filter((x) => x.status === 'active').reduce((a, x) => a + x.price, 0);
}

export interface Deadline {
  week: number;
  label: string;
}

/** Échéances à venir, de la plus proche à la plus lointaine. */
export function deadlines(s: TycoonState): Deadline[] {
  const out: Deadline[] = [];
  for (const p of s.projects) {
    const d = projectDef(p.id);
    if (p.status === 'signed') out.push({ week: d.eventWeek, label: `Recette : ${d.title}` });
    if (p.status === 'brief') out.push({ week: d.eventWeek, label: `Date du client : ${d.title}` });
    if (p.status === 'correction' && p.correctionWeek) out.push({ week: p.correctionWeek, label: `Correction : ${d.title}` });
  }
  for (const x of s.subscribers) {
    if (x.status !== 'active') continue;
    const renewAt = s.week + (x.term - x.served) - 1;
    out.push({ week: renewAt, label: `Renouvellement : ${x.name}` });
  }
  if (!s.seasonReported) out.push({ week: SEASON_WEEKS, label: 'Fin de la saison pilote' });
  return out.filter((d) => d.week >= s.week).sort((a, b) => a.week - b.week);
}

/** Libellé du bouton d'avance : annonce l'événement de fin de semaine. */
export function advanceLabel(s: TycoonState): string {
  const now = deadlines(s).filter((d) => d.week === s.week);
  const ev = now.find((d) => d.label.startsWith('Recette') || d.label.startsWith('Correction')) ?? now[0];
  return ev ? `Avancer d’une semaine · ${ev.label.charAt(0).toLowerCase()}${ev.label.slice(1)}` : 'Avancer d’une semaine';
}

export type Phase = 'brief' | 'devis' | 'plan' | 'essais' | 'lancement';

export function projectPhase(s: TycoonState, p: Project): Phase {
  if (p.status === 'brief') return 'brief';
  if (p.status === 'upcoming') return 'brief';
  if (p.outcome) return 'lancement';
  if (!p.quoteId) return 'devis';
  const steps = requiredSteps(p);
  if (!steps.every((st) => p.done.includes(st)) || projectReservations(s, p.id).length === 0) return 'plan';
  return 'essais';
}

// ------------------------------------------------------------------ Simulation (pure)

export interface EventSim {
  load: number;
  normal: number;
  cut: number | null;
  facts: string[];
  cutFacts: string[];
}

function hasPromise(def: ProjectDef, pr: PromiseId): boolean {
  return def.quotes.some((q) => q.promises.includes(pr));
}

/** Direct ou pic : service normal, puis coupure du circuit A si un devis la prévoit. */
export function simulateEvent(s: TycoonState, pid: string, quote?: QuoteDef): EventSim {
  const p = s.projects.find((x) => x.id === pid)!;
  const def = projectDef(pid);
  const q = quote ?? quoteOf(p) ?? def.quotes[0];
  const load = q.load;
  const res = projectReservations(s, pid)
    .map((r) => ({ r, e: equipmentById(s, r.equipId)! }))
    .filter((x) => x.e && x.e.kind === 'host' && x.e.status === 'online');
  const facts: string[] = [];
  const cutFacts: string[] = [];
  const integrated = p.done.includes('integrate');
  const active: typeof res = [];
  let acc = 0;
  for (const x of res) {
    if (acc >= load) break;
    active.push(x);
    acc += x.r.units;
  }
  const normal = integrated ? Math.min(load, acc) : 0;
  if (!integrated) facts.push('Le service n’est pas intégré : rien n’est servi.');
  else if (res.length === 0) facts.push('Aucun hôte en service ne porte de réservation pour ce projet.');
  else facts.push(`Service normal : ${normal}/${load} unités servies par ${active.map((x) => `${x.e.label} (circuit ${circuitOf(x.e)})`).join(' et ')}.`);

  let cut: number | null = null;
  if (hasPromise(def, 'cutA')) {
    const failover = p.done.includes('failover');
    const survivors = res.filter((x) => circuitOf(x.e) !== 'A');
    const pool = failover ? survivors : survivors.filter((x) => active.includes(x));
    cut = integrated ? Math.min(load, pool.reduce((a, x) => a + x.r.units, 0)) : 0;
    const down = res.filter((x) => circuitOf(x.e) === 'A').map((x) => x.e.label);
    if (down.length) cutFacts.push(`Coupure du circuit A : ${down.join(' et ')} ${down.length > 1 ? 'perdent l’alimentation ensemble' : 'perd l’alimentation'}.`);
    else cutFacts.push('Coupure du circuit A : aucun hôte du projet n’y est branché.');
    if (cut >= load && down.length) {
      const taker = pool.map((x) => x.e.label).join(' et ');
      cutFacts.push(`${taker} sur B ${pool.length > 1 ? 'ont' : 'a'} repris les ${load} unités. Le service a tenu.`);
    } else if (cut >= load) cutFacts.push('Le service a tenu.');
    else if (survivors.length && !failover) cutFacts.push(`L’hôte de secours sur B est resté inactif : la bascule n’est pas configurée. ${cut}/${load} unités servies.`);
    else if (survivors.length) cutFacts.push(`Les hôtes sur B n’ont que ${cut}/${load} unités réservées pour ce projet.`);
    else cutFacts.push(`Plus aucune capacité : ${cut}/${load} unités servies pendant la coupure.`);
  }
  return { load, normal, cut, facts, cutFacts };
}

export interface RestoreSim {
  protection: 'copy' | 'replica' | 'none';
  hours: number | null;
  facts: string[];
}

/** Sauvegarde : efface le volume de travail puis chronomètre la restauration. */
export function simulateRestore(s: TycoonState, pid: string): RestoreSim {
  const p = s.projects.find((x) => x.id === pid)!;
  const res = projectReservations(s, pid)
    .map((r) => equipmentById(s, r.equipId)!)
    .filter((e) => e && e.status === 'online');
  const nas = res.find((e) => e.kind === 'nas');
  const copy = res.find((e) => e.kind === 'copy');
  const replica = res.find((e) => e.kind === 'host');
  const configured = p.done.includes('copy');
  const facts: string[] = [];
  if (!nas) return { protection: 'none', hours: null, facts: ['Aucun volume de travail réservé sur un NAS en service : la session n’est pas hébergée.'] };
  facts.push(`Essai : le volume de travail sur ${nas.label} est effacé.`);
  const protection: RestoreSim['protection'] = copy ? 'copy' : replica ? 'replica' : 'none';
  if (protection === 'none') {
    facts.push('Aucune copie distincte : rien à restaurer.');
    return { protection, hours: null, facts };
  }
  if (!configured) {
    facts.push('La protection n’est pas configurée : aucune donnée n’a été copiée.');
    return { protection, hours: null, facts };
  }
  if (protection === 'replica') {
    facts.push(`L’effacement a été répliqué sur ${replica!.label} : la réplique est vide aussi. Une réplique protège d’une panne, pas d’une suppression.`);
    return { protection, hours: null, facts };
  }
  const hours = p.done.includes('drill') ? 1.5 : 3;
  facts.push(`La copie sur ${copy!.label} est intacte. Restauration lisible en ${hours === 1.5 ? '1 h 30' : '3 h'}${p.done.includes('drill') ? ' grâce à la procédure répétée' : ''}.`);
  return { protection, hours, facts };
}

function judge(s: TycoonState, p: Project, q: QuoteDef): { results: PromiseResult[]; facts: string[] } {
  const def = projectDef(p.id);
  const results: PromiseResult[] = [];
  const facts: string[] = [];
  if (def.family === 'event') {
    const sim = simulateEvent(s, p.id, q);
    facts.push(...sim.facts, ...sim.cutFacts);
    for (const pr of q.promises) results.push({ promise: pr, ok: pr === 'cutA' ? (sim.cut ?? 0) >= sim.load : sim.normal >= q.load });
  } else {
    const sim = simulateRestore(s, p.id);
    facts.push(...sim.facts);
    for (const pr of q.promises) results.push({ promise: pr, ok: sim.hours !== null && sim.hours <= (pr === 'restore2' ? 2 : 24) });
  }
  return { results, facts };
}

// ------------------------------------------------------------------ Commandes

export function signQuote(s: TycoonState, pid: string, quoteId: string): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'brief') return fail('Ce brief n’attend pas de devis.');
  const def = projectDef(pid);
  const q = def.quotes.find((x) => x.id === quoteId);
  if (!q) return fail('Devis inconnu.');
  const n = clone(s);
  const p = n.projects.find((x) => x.id === pid)!;
  p.status = 'signed';
  p.quoteId = q.id;
  p.signedWeek = n.week;
  const dep = deposit(def, q);
  post(n, `${pid}:acompte`, dep, 'acompte', `Acompte ${Math.round(def.depositRate * 100)} % · ${def.title}`);
  const tpl = n.templates.find((t) => t.family === def.family);
  for (const t of def.tasks) {
    if (t.quotes && !t.quotes.includes(q.id)) continue;
    if (t.step === 'design' && tpl) {
      p.done.push('design');
      p.usedTemplate = tpl.name;
      continue;
    }
    n.tasks.push({ id: id(n, 't'), skill: t.skill, label: t.label, weeksLeft: t.weeks, ref: { type: 'project', projectId: pid, step: t.step } });
  }
  n.inbox = n.inbox.filter((i) => !(i.kind === 'brief' && i.ref === pid));
  log(n, `Devis « ${q.name} » signé avec ${def.client} : ${eur(q.total)}, acompte de ${eur(dep)} encaissé.`);
  const extra = tpl ? ` Modèle « ${tpl.name} » réutilisé : la conception est déjà documentée.` : '';
  return done(n, `Devis signé. Acompte de ${eur(dep)} encaissé.${extra}`);
}

export function declineProject(s: TycoonState, pid: string): Result {
  const p0 = s.projects.find((x) => x.id === pid);
  if (!p0 || p0.status !== 'brief') return fail('Ce brief n’est plus ouvert.');
  const n = clone(s);
  const p = n.projects.find((x) => x.id === pid)!;
  p.status = 'declined';
  n.inbox = n.inbox.filter((i) => !(i.kind === 'brief' && i.ref === pid));
  log(n, `Brief « ${projectDef(pid).title} » décliné.`);
  return done(n, 'Brief décliné.');
}

export function buyRack(s: TycoonState): Result {
  if (s.rackB !== 'none') return fail('La baie B est déjà commandée.');
  if (s.cash < RACK_PRICE) return fail(`Il manque ${eur(RACK_PRICE - s.cash)} pour la baie B.`);
  const n = clone(s);
  n.rackB = 'ordered';
  post(n, id(n, 'achat-'), -RACK_PRICE, 'achat', 'Baie équipée sur B');
  n.tasks.push({ id: id(n, 't'), skill: 'install', label: 'Installer la baie B', weeksLeft: 1, ref: { type: 'install', slot: 'B1', equipIds: [], rack: true } });
  log(n, 'Baie B commandée. Malik peut l’installer en une semaine.');
  return done(n, 'Baie B commandée : une tâche d’installation attend Malik.');
}

export function canPlace(s: TycoonState, kind: EquipKind, slot: SlotId): string | null {
  if (rackReady(s, slot) === 'none') return 'Il faut d’abord une baie sur cet emplacement.';
  if (usedU(s, slot) + EQUIPMENT[kind].u > slotDef(slot).units) return `Plus assez de place dans la baie ${slotDef(slot).circuit} (${slotDef(slot).units - usedU(s, slot)}U libres).`;
  return null;
}

export function buyEquipment(s: TycoonState, kind: EquipKind, slot: SlotId): Result {
  const def = EQUIPMENT[kind];
  const why = canPlace(s, kind, slot);
  if (why) return fail(why);
  if (s.cash < def.price) return fail(`Il manque ${eur(def.price - s.cash)} pour ${def.name}.`);
  const n = clone(s);
  const count = n.equipment.filter((e) => e.kind === kind).length + 1;
  const short = kind === 'host' ? 'Hôte' : kind === 'nas' ? 'NAS' : 'Copie';
  const eq: Equipment = { id: id(n, 'e'), kind, label: `${short} ${count}`, slot, status: 'ordered', moveTo: null };
  n.equipment.push(eq);
  post(n, id(n, 'achat-'), -def.price, 'achat', `${def.name} · circuit ${slotDef(slot).circuit}`);
  // Baie et première machine : une seule tâche de chantier.
  const rackTask = n.tasks.find((t) => t.ref.type === 'install' && t.ref.slot === slot && t.ref.rack && t.ref.equipIds.length === 0);
  if (rackTask && rackTask.ref.type === 'install') {
    rackTask.ref.equipIds.push(eq.id);
    rackTask.label = `Installer la baie B et ${eq.label}`;
  } else {
    n.tasks.push({ id: id(n, 't'), skill: 'install', label: `Installer ${eq.label} sur ${slotDef(slot).circuit}`, weeksLeft: 1, ref: { type: 'install', slot, equipIds: [eq.id], rack: false } });
  }
  log(n, `${def.name} commandé (${eq.label}) pour le circuit ${slotDef(slot).circuit}.`);
  return done(n, `${eq.label} commandé : affecte Malik à son installation.`);
}

export function moveEquipment(s: TycoonState, eid: string, to: SlotId): Result {
  const e0 = equipmentById(s, eid);
  if (!e0) return fail('Machine inconnue.');
  if (e0.status !== 'online') return fail('Seule une machine installée peut être déplacée.');
  if (e0.moveTo) return fail('Un déplacement est déjà prévu.');
  if (e0.slot === to) return fail('La machine est déjà sur ce circuit.');
  const why = canPlace(s, e0.kind, to);
  if (why) return fail(why);
  const n = clone(s);
  const e = equipmentById(n, eid)!;
  e.moveTo = to;
  n.tasks.push({ id: id(n, 't'), skill: 'install', label: `Déplacer ${e.label} vers ${slotDef(to).circuit}`, weeksLeft: 1, ref: { type: 'move', equipId: eid, to } });
  const affected = servicesOn(n, eid);
  log(n, `Déplacement de ${e.label} vers le circuit ${slotDef(to).circuit} programmé.`);
  return done(
    n,
    affected.length
      ? `Déplacement programmé. Fenêtre de maintenance : ${affected.join(', ')} ne ${affected.length > 1 ? 'seront' : 'sera'} pas servi${affected.length > 1 ? 's' : ''} la semaine du déplacement.`
      : 'Déplacement programmé : affecte Malik à la tâche.',
  );
}

export function cancelMove(s: TycoonState, eid: string): Result {
  const t0 = s.tasks.find((t) => t.ref.type === 'move' && t.ref.equipId === eid);
  if (!t0) return fail('Aucun déplacement prévu.');
  const n = clone(s);
  n.tasks = n.tasks.filter((t) => t.id !== t0.id);
  for (const st of n.staff) if (st.post?.type === 'task' && st.post.taskId === t0.id) st.post = null;
  equipmentById(n, eid)!.moveTo = null;
  return done(n, 'Déplacement annulé.');
}

/** Prérequis d'une tâche : baie posée, conception faite, protection configurée. */
export function blockedBy(s: TycoonState, t: Task): string | null {
  const ref = t.ref;
  if ((ref.type === 'install' && !ref.rack) || ref.type === 'move') {
    const slot = ref.type === 'install' ? ref.slot : ref.to;
    if (rackReady(s, slot) !== 'online') return 'Installe d’abord la baie B.';
  }
  if (ref.type === 'project') {
    const p = s.projects.find((x) => x.id === ref.projectId);
    if (!p) return 'Projet inconnu.';
    if (ref.step !== 'design' && !p.done.includes('design')) return 'La conception doit être terminée avant.';
    if (ref.step === 'failover' && !p.done.includes('integrate')) return 'Intègre d’abord le service.';
    if (ref.step === 'drill' && !p.done.includes('copy')) return 'Configure d’abord la protection.';
  }
  return null;
}

export function assign(s: TycoonState, staffId: string, p: Post): Result {
  const def = STAFF.find((x) => x.id === staffId);
  if (!def) return fail('Personne inconnue.');
  if (p?.type === 'sales' && !def.skills.includes('sales')) return fail(`${def.name} ne fait pas de vente.`);
  if (p?.type === 'support' && !def.skills.includes('support')) return fail(`${def.name} ne traite pas le support.`);
  if (p?.type === 'task') {
    const t = s.tasks.find((x) => x.id === p.taskId);
    if (!t) return fail('Tâche inconnue.');
    if (!def.skills.includes(t.skill)) return fail(`${def.name} ne sait pas faire cette tâche.`);
    const other = staffOn(s, t.id);
    if (other && other !== staffId) return fail(`${staffName(other)} est déjà sur cette tâche.`);
    const why = blockedBy(s, t);
    if (why) return fail(why);
  }
  const n = clone(s);
  n.staff.find((x) => x.id === staffId)!.post = p;
  return done(n);
}

export function reserve(s: TycoonState, pid: string, eid: string, units: number): Result {
  const p = s.projects.find((x) => x.id === pid);
  if (!p || (p.status !== 'signed' && p.status !== 'correction')) return fail('Ce projet n’accepte pas de réservation.');
  const e = equipmentById(s, eid);
  if (!e) return fail('Machine inconnue.');
  const def = projectDef(pid);
  if (def.family === 'event' && e.kind !== 'host') return fail('Un direct ou un pic tourne sur des hôtes.');
  const max = def.family === 'event' ? (quoteOf(p)?.load ?? 0) : 1;
  if (!Number.isInteger(units) || units < 0 || units > max) return fail(`Réserve entre 0 et ${max} sur cette machine.`);
  const mine = projectReservations(s, pid).find((r) => r.equipId === eid);
  const free = freeUnits(s, e) + (mine?.units ?? 0);
  if (units > free) return fail(`${e.label} n’a que ${free} ${free > 1 ? EQUIPMENT[e.kind].unit : EQUIPMENT[e.kind].unitOne} libre${free > 1 ? 's' : ''}.`);
  const n = clone(s);
  n.reservations = n.reservations.filter((r) => !(r.owner.kind === 'project' && r.owner.id === pid && r.equipId === eid));
  if (units > 0) n.reservations.push({ id: id(n, 'r'), equipId: eid, units, owner: { kind: 'project', id: pid } });
  return done(n);
}

/** Essai volontaire : simulation isolée. Ne fait pas avancer le calendrier et n'encaisse rien. */
export function runTest(s: TycoonState, pid: string): Result {
  const p = s.projects.find((x) => x.id === pid);
  if (!p || (p.status !== 'signed' && p.status !== 'correction')) return fail('Rien à tester sur ce projet.');
  const def = projectDef(pid);
  const n = clone(s);
  const key = planKey(s, pid);
  if (def.family === 'event') {
    const sim = simulateEvent(s, pid);
    const ok = (sim.cut ?? sim.normal) >= sim.load && sim.normal >= sim.load;
    const detail = [...sim.facts, ...sim.cutFacts].join(' ');
    n.proofs.push({ projectId: pid, kind: 'cutA', ok, detail, planKey: key, week: s.week });
    return done(n, ok ? 'Essai réussi : le plan tient.' : 'Essai échoué : lis le compte rendu.');
  }
  const sim = simulateRestore(s, pid);
  const q = quoteOf(p)!;
  const limit = q.promises.includes('restore2') ? 2 : 24;
  const ok = sim.hours !== null && sim.hours <= limit;
  const detail = `${sim.facts.join(' ')} Délai promis : ${limit} h.`;
  n.proofs.push({ projectId: pid, kind: 'restore', ok, detail, planKey: key, week: s.week });
  return done(n, ok ? 'Essai réussi : la session est restaurable dans le délai promis.' : 'Essai échoué : lis le compte rendu.');
}

export function saveTemplate(s: TycoonState, pid: string, rawName: string): Result {
  const p = s.projects.find((x) => x.id === pid);
  const name = rawName.trim();
  if (!p || !p.outcome || (p.status !== 'delivered' && p.status !== 'failed')) return fail('Seul un projet livré devient un modèle.');
  if (!name || name.length > 40) return fail('Donne un nom de 1 à 40 caractères.');
  if (s.templates.some((t) => t.name.toLowerCase() === name.toLowerCase())) return fail('Ce nom de modèle existe déjà.');
  if (s.templates.some((t) => t.fromProject === pid)) return fail('Ce projet a déjà son modèle.');
  const def = projectDef(pid);
  const n = clone(s);
  const res = projectReservations(s, pid);
  const outcome = p.outcome;
  const tier: Tier = def.id === 'docks' && outcome.results.some((r) => r.promise === 'cutA' && r.ok) ? 'continuity' : 'standard';
  const recipe = [
    ...def.tasks.filter((t) => p.done.includes(t.step)).map((t) => `${t.label} (${t.weeks} sem.)`),
    ...(outcome.facts.length ? [`Machines au lancement : ${res.length || 'libérées après la recette'}`] : []),
  ];
  n.templates.push({ id: id(n, 'm'), name, family: def.family, tier, fromProject: pid, recipe });
  log(n, `Architecture enregistrée comme modèle : « ${name} ».`);
  return done(n, `Modèle « ${name} » enregistré. Il ne crée aucun serveur : il évite de refaire la conception.`);
}

export function createOffer(s: TycoonState, o: { name: string; family: Family; tier: Tier; price: number; templateId: string | null }): Result {
  const name = o.name.trim();
  if (!name || name.length > 40) return fail('Donne à ton offre un nom de 1 à 40 caractères.');
  if (s.offers.some((x) => x.name.toLowerCase() === name.toLowerCase())) return fail('Une offre porte déjà ce nom.');
  if (!Number.isInteger(o.price) || o.price < 100 || o.price > 100_000) return fail('Fixe un tarif entre 1 € et 1 000 € par semaine.');
  const tpl = o.templateId ? s.templates.find((t) => t.id === o.templateId) : null;
  if (o.templateId && !tpl) return fail('Modèle inconnu.');
  if (tpl && tpl.family !== o.family) return fail('Ce modèle ne correspond pas à cette famille d’offres.');
  const tier: Tier = o.family === 'backup' ? 'standard' : o.tier;
  const n = clone(s);
  const offer: Offer = {
    id: id(n, 'o'),
    name,
    family: o.family,
    tier,
    price: o.price,
    status: tpl ? 'published' : 'design',
    templateId: tpl?.id ?? null,
    createdWeek: n.week,
    publishedWeek: tpl ? n.week : null,
    reported: false,
  };
  n.offers.push(offer);
  if (!tpl) {
    n.tasks.push({ id: id(n, 't'), skill: 'design', label: `Concevoir l’offre « ${name} »`, weeksLeft: 1, ref: { type: 'offer', offerId: offer.id } });
    log(n, `Offre « ${name} » en conception (${eur(o.price)}/semaine).`);
    return done(n, 'Offre créée : Inès doit d’abord la concevoir (1 semaine).');
  }
  log(n, `Offre « ${name} » publiée à ${eur(o.price)}/semaine, à partir du modèle « ${tpl.name} ».`);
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
  const item = s.inbox.find((i) => i.id === iid)!;
  if (item.kind === 'brief') return fail('Signe un devis ou décline ce brief.');
  const n = clone(s);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  return done(n);
}

// ------------------------------------------------------------------ Avancer d'une semaine

function freeOn(n: TycoonState, e: Equipment): number {
  return freeUnits(n, e);
}

/** Réserve la capacité d'un abonné. Renvoie false si le site ne peut pas la servir. */
function reserveSub(n: TycoonState, family: Family, tier: Tier, owner: Owner): boolean {
  const online = n.equipment.filter((e) => e.status === 'online' && !e.moveTo);
  const pick = (kind: EquipKind, circuit?: Circuit) =>
    online.filter((e) => e.kind === kind && (!circuit || circuitOf(e) === circuit) && freeOn(n, e) >= 1).sort((a, b) => freeOn(n, b) - freeOn(n, a))[0];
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
  for (const e of picks) n.reservations.push({ id: id(n, 'r'), equipId: e.id, units: 1, owner });
  return true;
}

function releaseOwner(n: TycoonState, owner: Owner): void {
  n.reservations = n.reservations.filter((r) => !(r.owner.kind === owner.kind && r.owner.id === owner.id));
}

function completeTask(n: TycoonState, t: Task, maintenance: Set<string>): void {
  const ref = t.ref;
  if (ref.type === 'install') {
    if (ref.rack) n.rackB = 'online';
    for (const eid of ref.equipIds) {
      const e = equipmentById(n, eid);
      if (e) e.status = 'online';
    }
    log(n, `Chantier terminé : ${t.label.replace(/^Installer /, '')}.`);
  } else if (ref.type === 'move') {
    const e = equipmentById(n, ref.equipId);
    if (e) {
      e.slot = ref.to;
      e.moveTo = null;
      maintenance.add(e.id);
      log(n, `${e.label} déplacé sur le circuit ${slotDef(ref.to).circuit}.`);
    }
  } else if (ref.type === 'project') {
    const p = n.projects.find((x) => x.id === ref.projectId);
    if (p && !p.done.includes(ref.step)) p.done.push(ref.step);
    log(n, `${t.label} : fait.`);
  } else if (ref.type === 'offer') {
    const o = n.offers.find((x) => x.id === ref.offerId);
    if (o) {
      o.status = 'published';
      o.publishedWeek = n.week;
      log(n, `Offre « ${o.name} » publiée.`);
    }
  }
}

function rate(verdict: Outcome['verdict'], sideFail: boolean): number {
  if (verdict === 'reussi') return sideFail ? 4 : 5;
  if (verdict === 'partiel') return 3;
  if (verdict === 'rattrape' || verdict === 'correction') return 2;
  return 1;
}

function clientVoice(def: ProjectDef, verdict: Outcome['verdict'], sideFail: boolean): string {
  const name = def.client.split(' ')[0];
  if (def.id === 'docks') {
    if (verdict === 'reussi' && sideFail) return `${name} : « Le direct a tourné, mais la coupure nous a fait perdre l’image quelques minutes. On n’avait pas pris la continuité, je comprends. »`;
    if (verdict === 'reussi') return `${name} : « Le courant a sauté et le public n’a rien vu. Je vous recommande sans hésiter. »`;
    if (verdict === 'partiel') return `${name} : « Le direct a tenu jusqu’à la coupure. La continuité payée n’était pas là : je ne verse que le standard. »`;
  }
  if (def.id === 'nuit') {
    if (verdict === 'reussi') return `${name} : « On a effacé la session pour l’essai et tout est revenu à temps. Je dors mieux. »`;
    if (verdict === 'partiel') return `${name} : « Restaurée, oui, mais pas dans le délai express. Je paie la formule 24 h. »`;
  }
  if (def.id === 'inscriptions' && verdict === 'reussi') return `${name} : « Les inscriptions ont tenu le choc, et dans notre budget. »`;
  if (verdict === 'correction') return `${name} : « Ce qui était promis n’a pas marché. J’attends une correction avant de payer le solde. »`;
  if (verdict === 'rattrape') return `${name} : « Corrigé, mais en retard. Je paie, sans plus. »`;
  if (verdict === 'echec') return `${name} : « Pas de correction dans les temps. Je ne verse pas le solde. »`;
  return `${name} : « Merci, c’est en place. »`;
}

function evaluateProject(n: TycoonState, p: Project, correction: boolean): void {
  const def = projectDef(p.id);
  const q = quoteOf(p)!;
  const dep = deposit(def, q);
  const { results, facts } = judge(n, p, q);
  const allOk = results.every((r) => r.ok);
  const fb = q.fallback;
  const fbOk = fb ? results.filter((r) => fb.promises.includes(r.promise)).every((r) => r.ok) : false;
  let verdict: Outcome['verdict'];
  let paid = 0;
  if (correction) {
    const base = fb ? fbOk : allOk;
    verdict = base ? 'rattrape' : 'echec';
    if (base) paid = (fb ? fb.total : q.total) - dep;
  } else if (allOk) {
    verdict = 'reussi';
    paid = q.total - dep;
  } else if (fb && fbOk) {
    verdict = 'partiel';
    paid = fb.total - dep;
  } else verdict = 'correction';

  if (paid > 0) post(n, `${p.id}:solde`, paid, 'solde', `Solde · ${def.title}`);
  // Coupure visible même au devis standard : elle n'était pas promise mais le client l'a vécue.
  const sim = def.family === 'event' ? simulateEvent(n, p.id, q) : null;
  const sideFail = !!sim && sim.cut !== null && sim.cut < sim.load && !q.promises.includes('cutA');
  if (verdict === 'reussi' || verdict === 'partiel' || verdict === 'rattrape') {
    if (q.promises.includes('cutA') && results.some((r) => r.promise === 'cutA' && r.ok) && !n.refs.includes('continuite')) n.refs.push('continuite');
    if (def.family === 'backup' && results.some((r) => r.ok) && !n.refs.includes('restauration')) n.refs.push('restauration');
  }
  const machines = projectReservations(n, p.id).length;
  const voices: Voice[] = [
    { who: def.client, text: clientVoice(def, verdict, sideFail) },
    {
      who: 'Malik, technicien',
      text:
        machines > 1
          ? `« ${machines} machines mobilisées pour ce projet. Chacune consomme ${eur(WEEKLY.powerPerMachine)} par semaine : il faudra les remplir avec des abonnés. »`
          : `« Une seule machine mobilisée : c’est économique, mais tout repose sur elle. »`,
    },
    {
      who: 'Abonnés',
      text: n.offers.some((o) => o.status === 'published')
        ? `${n.subscribers.filter((x) => x.status === 'active').length} abonné(s) actif(s) au catalogue.`
        : 'Pas encore d’abonnés : enregistre ce plan comme modèle pour en faire une offre.',
    },
  ];
  const outcome: Outcome = { week: n.week, results, facts, paid, verdict, rating: rate(verdict, sideFail), voices };
  p.outcome = outcome;
  if (verdict === 'correction') {
    p.status = 'correction';
    p.correctionWeek = n.week + def.correctionWeeks;
    log(n, `Recette « ${def.title} » manquée. Correction possible jusqu’à la semaine ${p.correctionWeek}, solde en attente.`);
  } else {
    p.status = verdict === 'echec' ? 'failed' : 'delivered';
    p.correctionWeek = null;
    releaseOwner(n, { kind: 'project', id: p.id });
    const left = new Set(n.tasks.filter((t) => t.ref.type === 'project' && t.ref.projectId === p.id).map((t) => t.id));
    n.tasks = n.tasks.filter((t) => !left.has(t.id));
    for (const st of n.staff) if (st.post?.type === 'task' && left.has(st.post.taskId)) st.post = null;
    log(n, `Recette « ${def.title} » : ${verdict === 'reussi' ? 'réussie' : verdict === 'partiel' ? 'partielle' : verdict === 'rattrape' ? 'rattrapée' : 'échouée'}${paid ? `, ${eur(paid)} encaissés` : ''}.`);
  }
  inbox(n, 'debrief', p.id, `Bilan : ${def.title}`);
}

function offerFor(n: TycoonState, cohort: (typeof COHORTS)[number]): { offer: Offer | null; reason: RefusalReason | null } {
  const offers = n.offers.filter((o) => o.status === 'published' && o.family === cohort.family);
  if (!offers.length) return { offer: null, reason: null };
  let reason: RefusalReason = 'prix';
  const ok: Offer[] = [];
  for (const o of offers) {
    if (cohort.needsTier && o.tier !== cohort.needsTier) {
      reason = 'niveau';
      continue;
    }
    if (cohort.needsRef && !n.refs.includes(cohort.needsRef)) {
      reason = 'reference';
      continue;
    }
    if (o.price > cohort.maxPrice) {
      reason = 'prix';
      continue;
    }
    ok.push(o);
  }
  ok.sort((a, b) => a.price - b.price);
  return ok.length ? { offer: ok[0], reason: null } : { offer: null, reason };
}

function sell(n: TycoonState, salesBoost: boolean): void {
  for (const c of COHORTS) {
    const open = n.prospects.filter((x) => x.cohort === c.id && x.status === 'open').sort((a, b) => a.seen - b.seen);
    const look = salesBoost ? open : open.slice(0, 1);
    for (const pr of look) {
      const { offer, reason } = offerFor(n, c);
      if (!offer && !reason) break; // aucune offre de cette famille
      pr.seen = n.week;
      if (!offer) {
        pr.reason = reason;
        continue;
      }
      const subId = id(n, 's');
      if (!reserveSub(n, offer.family, offer.tier, { kind: 'sub', id: subId })) {
        pr.reason = 'capacite';
        continue;
      }
      pr.status = 'signed';
      pr.reason = null;
      n.subscribers.push({
        id: subId,
        prospectId: pr.id,
        offerId: offer.id,
        name: pr.name,
        price: offer.price,
        startWeek: n.week + 1,
        served: 0,
        term: SUBSCRIPTION.firstTerm,
        ticket: 'none',
        ticketsDone: 0,
        status: 'active',
        goneReason: null,
        lostWeeks: 0,
      });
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
  const st = offerStats(n, o.id);
  const cohortLabel = (id: CohortId) => COHORTS.find((c) => c.id === id)!.label.toLowerCase();
  const reasons: string[] = [];
  const famCohorts = COHORTS.filter((c) => c.family === o.family);
  for (const c of famCohorts) {
    const open = n.prospects.filter((p) => p.cohort === c.id && p.status === 'open');
    const price = open.filter((p) => p.reason === 'prix').length;
    const ref = open.filter((p) => p.reason === 'reference').length;
    const tier = open.filter((p) => p.reason === 'niveau').length;
    if (price) reasons.push(`${price} ${cohortLabel(c.id)} ont refusé ton tarif (leur plafond : ${eur(c.maxPrice)}/semaine).`);
    if (tier) reasons.push(`${tier} ${cohortLabel(c.id)} veulent un niveau continuité.`);
    if (ref) reasons.push(`${ref} ${cohortLabel(c.id)} attendent une référence : ${c.needsRef === 'continuite' ? 'une continuité validée en recette' : 'une restauration validée en recette'}.`);
  }
  if (st.waiting) reasons.push(`${st.waiting} commande${st.waiting > 1 ? 's attendent' : ' attend'} une machine disponible.`);
  const signed = n.subscribers.filter((x) => x.offerId === o.id);
  return [
    {
      who: 'Abonnés',
      text: signed.length
        ? `${signed.length} client${signed.length > 1 ? 's' : ''} signé${signed.length > 1 ? 's' : ''} à ${eur(o.price)}/semaine. ${reasons.join(' ')}`.trim()
        : reasons.join(' ') || 'Personne n’a encore étudié l’offre.',
    },
    {
      who: 'Malik, technicien',
      text: `« Chaque abonné demandera du support au bout de ${SUBSCRIPTION.ticketAfter} semaines. Je traite ${SUBSCRIPTION.ticketsPerWeek} demandes par semaine si tu me mets au support. »`,
    },
    {
      who: 'Inès, fondatrice',
      text: 'Sans moi à la vente, un seul prospect par segment étudie nos offres chaque semaine.',
    },
  ];
}

/** Bilans, réceptions et fin de saison interrompent l'avance ; un brief reste ouvert jusqu'à la date du client. */
export function blockingItem(s: TycoonState): InboxItem | null {
  return s.inbox.find((i) => i.kind !== 'brief') ?? null;
}

export function advanceWeek(s: TycoonState): Result {
  const waiting = blockingItem(s);
  if (waiting) return fail(`Lis d’abord : ${waiting.title}.`);
  const n = clone(s);
  const maintenance = new Set<string>();
  let salesBoost = false;
  let supportCapacity = 0;

  // 1. Travail de l'équipe : une personne, un poste.
  for (const st of n.staff) {
    const p = st.post;
    if (!p) continue;
    if (p.type === 'sales') salesBoost = true;
    else if (p.type === 'support') supportCapacity += SUBSCRIPTION.ticketsPerWeek;
    else {
      const t = n.tasks.find((x) => x.id === p.taskId);
      if (!t) {
        st.post = null;
        continue;
      }
      t.weeksLeft -= 1;
      if (t.weeksLeft <= 0) {
        n.tasks = n.tasks.filter((x) => x.id !== t.id);
        st.post = null;
        completeTask(n, t, maintenance);
      }
    }
  }

  // 2. Support : jusqu'à 3 demandes par technicien affecté.
  for (const x of n.subscribers.filter((y) => y.status === 'active' && y.ticket === 'open')) {
    if (supportCapacity <= 0) break;
    x.ticket = 'none';
    x.ticketsDone += 1;
    supportCapacity -= 1;
    log(n, `Demande de ${x.name} traitée.`);
  }

  // 3. Recettes de fin de semaine et corrections.
  for (const p of n.projects) {
    const def = projectDef(p.id);
    if (p.status === 'signed' && def.eventWeek === n.week) evaluateProject(n, p, false);
    else if (p.status === 'correction' && p.correctionWeek === n.week) evaluateProject(n, p, true);
    else if (p.status === 'brief' && n.week >= def.eventWeek) {
      p.status = 'expired';
      n.inbox = n.inbox.filter((i) => !(i.kind === 'brief' && i.ref === p.id));
      log(n, `Brief « ${def.title} » expiré : la date du client est passée.`);
    }
  }

  // 4. Facturation des abonnés réellement servis.
  for (const x of n.subscribers.filter((y) => y.status === 'active' && y.startWeek <= n.week)) {
    const res = subscriberReservations(n, x.id);
    const served = res.length > 0 && res.every((r) => equipmentById(n, r.equipId)?.status === 'online' && !maintenance.has(r.equipId));
    if (!served) {
      x.lostWeeks += 1;
      log(n, `${x.name} n’a pas été servi cette semaine (maintenance) : pas de facture.`);
      continue;
    }
    x.served += 1;
    post(n, `sub:${x.id}:w${n.week}`, x.price, 'abonnement', `Abonnement · ${x.name}`);
    if (x.served >= x.term) {
      if (x.ticket === 'open') {
        x.status = 'gone';
        x.goneReason = 'Sa demande de support est restée sans réponse.';
        releaseOwner(n, { kind: 'sub', id: x.id });
        log(n, `${x.name} ne renouvelle pas : sa demande de support est restée sans réponse.`);
        continue;
      }
      x.term += SUBSCRIPTION.renewTerm;
      log(n, `${x.name} renouvelle pour ${SUBSCRIPTION.renewTerm} semaines.`);
    }
    if (x.served % SUBSCRIPTION.ticketAfter === 0 && x.ticket === 'none') {
      x.ticket = 'open';
      log(n, `${x.name} ouvre une demande de support.`);
    }
  }

  // 5. Ventes du catalogue.
  sell(n, salesBoost);
  for (const o of n.offers) {
    if (o.status === 'published' && !o.reported) {
      o.reported = true;
      n.receptions[o.id] = reception(n, o);
      inbox(n, 'reception', o.id, `Réception de l’offre « ${o.name} »`);
    } else if (o.status === 'published') n.receptions[o.id] = reception(n, o);
  }

  // 6. Charges de la semaine, détaillées.
  const c = weeklyCosts(n);
  post(n, `w${n.week}:salaires`, -c.salaries, 'salaires', 'Salaires');
  post(n, `w${n.week}:local`, -c.rent, 'local', 'Local');
  if (c.power) post(n, `w${n.week}:conso`, -c.power, 'conso', 'Consommation électrique');
  if (c.support) post(n, `w${n.week}:support`, -c.support, 'support', 'Outillage de support');

  // 7. Semaine suivante.
  n.week += 1;
  openBriefs(n);
  if (n.week > SEASON_WEEKS && !n.seasonReported) {
    n.seasonReported = true;
    inbox(n, 'season', null, 'Fin de la saison pilote');
    log(n, 'Fin de la saison pilote. Tu peux continuer à exploiter ton site.');
  }
  return done(n);
}

// ------------------------------------------------------------------ Bilan de saison

export interface SeasonReport {
  cash: number;
  catalogueRevenue: number;
  catalogueCost: number;
  bestReview: { project: string; text: string; rating: number } | null;
  missed: string | null;
  goals: { custom: boolean; subscriber: boolean; positive: boolean };
  refused: { price: number; tier: number; ref: number; waiting: number };
}

export function seasonReport(s: TycoonState): SeasonReport {
  const catalogueRevenue = s.ledger.filter((e) => e.kind === 'abonnement').reduce((a, e) => a + e.amount, 0);
  const catalogueCost = -s.ledger.filter((e) => e.kind === 'support').reduce((a, e) => a + e.amount, 0);
  let best: SeasonReport['bestReview'] = null;
  let missed: string | null = null;
  for (const p of s.projects) {
    if (!p.outcome) continue;
    const def = projectDef(p.id);
    if (!best || p.outcome.rating > best.rating) best = { project: def.title, text: p.outcome.voices[0].text, rating: p.outcome.rating };
    const miss = p.outcome.results.find((r) => !r.ok);
    if (miss && !missed) missed = `${def.title} : ${PROMISE_TEXT(miss.promise)}`;
  }
  const open = s.prospects.filter((p) => p.status === 'open');
  return {
    cash: s.cash,
    catalogueRevenue,
    catalogueCost,
    bestReview: best,
    missed,
    goals: {
      custom: s.projects.some((p) => p.status === 'delivered'),
      subscriber: s.subscribers.some((x) => x.status === 'active'),
      positive: s.cash > 0,
    },
    refused: {
      price: open.filter((p) => p.reason === 'prix').length,
      tier: open.filter((p) => p.reason === 'niveau').length,
      ref: open.filter((p) => p.reason === 'reference').length,
      waiting: open.filter((p) => p.reason === 'capacite').length,
    },
  };
}

function PROMISE_TEXT(p: PromiseId): string {
  return PROMISE_LABEL[p].charAt(0).toLowerCase() + PROMISE_LABEL[p].slice(1);
}
