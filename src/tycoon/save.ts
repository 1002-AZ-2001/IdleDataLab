/**
 * Sauvegarde du mode Tycoon : format et version vérifiés avant toute écriture.
 * Aucune reprise hors ligne : la partie reprend exactement à la semaine et à la décision enregistrées.
 */
import { COHORTS, EQUIPMENT, PROJECTS, SLOTS, STAFF, START_CASH, TYCOON_VERSION } from '../content/tycoon';
import { reservedUnits, usedU, type TycoonState } from './engine';

export const TYCOON_FORMAT = 'idledatalab-tycoon';

export interface TycoonSave {
  format: typeof TYCOON_FORMAT;
  version: number;
  savedAt: number;
  world: TycoonState;
}

export function makeTycoonSave(world: TycoonState, savedAt: number): TycoonSave {
  return { format: TYCOON_FORMAT, version: TYCOON_VERSION, savedAt, world };
}

class E extends Error {}
type O = Record<string, unknown>;

const obj = (x: unknown, p: string): O => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new E(`${p} doit être un objet`);
  return x as O;
};
const list = (x: unknown, p: string): unknown[] => {
  if (!Array.isArray(x)) throw new E(`${p} doit être une liste`);
  return x;
};
const int = (x: unknown, p: string, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER): number => {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < min || x > max) throw new E(`${p} invalide`);
  return x;
};
const str = (x: unknown, p: string, max = 200): string => {
  if (typeof x !== 'string' || x.length > max) throw new E(`${p} invalide`);
  return x;
};
const oneOf = <T extends string>(x: unknown, p: string, allowed: readonly T[]): T => {
  if (typeof x !== 'string' || !allowed.includes(x as T)) throw new E(`${p} inconnu`);
  return x as T;
};
const unique = (ids: string[], p: string) => {
  if (new Set(ids).size !== ids.length) throw new E(`${p} contient des doublons`);
};

const SLOT_IDS = SLOTS.map((s) => s.id);
const KINDS = Object.keys(EQUIPMENT) as (keyof typeof EQUIPMENT)[];

function checkWorld(raw: unknown): TycoonState {
  const w = obj(raw, 'La partie');
  if (w.version !== TYCOON_VERSION) throw new E('version de partie inconnue');
  int(w.week, 'La semaine', 1, 10_000);
  int(w.cash, 'La trésorerie');
  int(w.nextId, 'Le compteur', 1);
  oneOf(w.rackB, 'La baie B', ['none', 'ordered', 'online'] as const);
  if (typeof w.seasonReported !== 'boolean') throw new E('Le bilan de saison invalide');

  const staff = list(w.staff, 'L’équipe');
  if (staff.length !== STAFF.length) throw new E('L’équipe ne correspond pas');
  staff.forEach((x, i) => {
    const s = obj(x, 'Une personne');
    if (s.id !== STAFF[i].id) throw new E('L’équipe ne correspond pas');
    if (s.post !== null) oneOf(obj(s.post, 'Un poste').type, 'Un poste', ['task', 'sales', 'support'] as const);
  });

  const equipment = list(w.equipment, 'Le matériel').map((x) => {
    const e = obj(x, 'Une machine');
    str(e.id, 'Une machine', 40);
    str(e.label, 'Une machine', 40);
    oneOf(e.kind, 'Le type de machine', KINDS);
    oneOf(e.slot, 'L’emplacement', SLOT_IDS);
    oneOf(e.status, 'L’état d’une machine', ['ordered', 'online'] as const);
    if (e.moveTo !== null) oneOf(e.moveTo, 'L’emplacement', SLOT_IDS);
    return e;
  });
  unique(
    equipment.map((e) => e.id as string),
    'Le matériel',
  );

  const reservations = list(w.reservations, 'Les réservations').map((x) => {
    const r = obj(x, 'Une réservation');
    str(r.id, 'Une réservation', 40);
    if (!equipment.some((e) => e.id === r.equipId)) throw new E('Une réservation vise une machine absente');
    int(r.units, 'Une réservation', 1, 100);
    const o = obj(r.owner, 'Une réservation');
    oneOf(o.kind, 'Une réservation', ['project', 'sub'] as const);
    str(o.id, 'Une réservation', 40);
    return r;
  });
  unique(
    reservations.map((r) => r.id as string),
    'Les réservations',
  );

  const projects = list(w.projects, 'Les projets');
  if (projects.length !== PROJECTS.length) throw new E('Les projets ne correspondent pas');
  projects.forEach((x, i) => {
    const p = obj(x, 'Un projet');
    if (p.id !== PROJECTS[i].id) throw new E('Les projets ne correspondent pas');
    oneOf(p.status, 'L’état d’un projet', ['upcoming', 'brief', 'signed', 'correction', 'delivered', 'failed', 'declined', 'expired'] as const);
    if (p.quoteId !== null && !PROJECTS[i].quotes.some((q) => q.id === p.quoteId)) throw new E('Un devis est inconnu');
    list(p.done, 'Les étapes');
  });

  for (const k of ['tasks', 'offers', 'prospects', 'subscribers', 'templates', 'proofs', 'ledger', 'inbox', 'journal'] as const) list(w[k], `La liste ${k}`);
  obj(w.receptions, 'Les réceptions');
  list(w.refs, 'Les références').forEach((r) => oneOf(r, 'Une référence', ['continuite', 'restauration'] as const));
  (w.prospects as unknown[]).forEach((x) => oneOf(obj(x, 'Un prospect').cohort, 'Un segment', COHORTS.map((c) => c.id)));

  // Écritures uniques et trésorerie cohérente : impossible d'encaisser deux fois le même solde.
  const ledger = (w.ledger as unknown[]).map((x) => {
    const e = obj(x, 'Une écriture');
    str(e.id, 'Une écriture', 80);
    int(e.amount, 'Une écriture');
    return e;
  });
  unique(
    ledger.map((e) => e.id as string),
    'Le grand livre',
  );
  const sum = ledger.reduce((a, e) => a + (e.amount as number), START_CASH);
  if (sum !== w.cash) throw new E('La trésorerie ne correspond pas au grand livre');

  const world = w as unknown as TycoonState;
  // Capacités : aucune machine au-delà de sa capacité ni de la hauteur de sa baie.
  for (const e of world.equipment) {
    if (reservedUnits(world, e.id) > EQUIPMENT[e.kind].capacity) throw new E(`${e.label} dépasse sa capacité`);
  }
  for (const s of SLOTS) if (usedU(world, s.id) > s.units) throw new E(`La baie ${s.circuit} déborde`);
  return world;
}

export type Validation = { ok: true; save: TycoonSave } | { ok: false; error: string };

export function validateTycoonSave(raw: unknown): Validation {
  try {
    const o = obj(raw, 'Le fichier');
    if (o.format !== TYCOON_FORMAT) throw new E('ce n’est pas une partie Tycoon');
    if (o.version !== TYCOON_VERSION) throw new E(`version ${String(o.version)} non prise en charge`);
    int(o.savedAt, 'La date', 0);
    const world = checkWorld(o.world);
    return { ok: true, save: { format: TYCOON_FORMAT, version: TYCOON_VERSION, savedAt: o.savedAt as number, world: structuredClone(world) } };
  } catch (e) {
    if (e instanceof E) return { ok: false, error: e.message };
    return { ok: false, error: 'fichier illisible' };
  }
}

export function parseTycoonImport(text: string): Validation {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'le fichier n’est pas du JSON' };
  }
  return validateTycoonSave(raw);
}
