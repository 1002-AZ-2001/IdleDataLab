/**
 * Format de sauvegarde versionné, validation et migration.
 * Aucune dépendance au navigateur : utilisable dans les tests.
 */
import { CATALOG, SCENARIO, type DeviceModelId } from '../content/scenario';
import { STATE_VERSION, type GameState } from '../game/types';

export const SAVE_FORMAT = 'idledatalab-save';
export const SAVE_VERSION = 1;

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  /** Instant simulé au moment de la sauvegarde (minutes de jeu). */
  simTime: number;
  /** Ancrage réel : à l'instant réel `real` (ms epoch), le jeu valait `game` minutes. */
  anchor: { real: number; game: number };
  world: GameState;
}

export function makeSave(world: GameState, anchor: { real: number; game: number }): SaveFile {
  return { format: SAVE_FORMAT, version: SAVE_VERSION, simTime: world.time, anchor: { ...anchor }, world };
}

export function serializeSave(save: SaveFile): string {
  return JSON.stringify(save, null, 2);
}

export type ValidationResult = { ok: true; save: SaveFile } | { ok: false; error: string };

type Obj = Record<string, unknown>;

class SchemaError extends Error {}

function isObj(x: unknown): x is Obj {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function obj(x: unknown, path: string): Obj {
  if (!isObj(x)) throw new SchemaError(`${path} doit être un objet`);
  return x;
}
function num(x: unknown, path: string, min = -Infinity, max = Infinity): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new SchemaError(`${path} doit être un nombre fini`);
  if (x < min || x > max) throw new SchemaError(`${path} hors limites (${x})`);
  return x;
}
function numOrNull(x: unknown, path: string, min = -Infinity, max = Infinity): number | null {
  return x === null ? null : num(x, path, min, max);
}
function bool(x: unknown, path: string): boolean {
  if (typeof x !== 'boolean') throw new SchemaError(`${path} doit être un booléen`);
  return x;
}
function str(x: unknown, path: string): string {
  if (typeof x !== 'string') throw new SchemaError(`${path} doit être une chaîne`);
  return x;
}
function oneOf<T extends string>(x: unknown, values: readonly T[], path: string): T {
  if (typeof x !== 'string' || !values.includes(x as T)) throw new SchemaError(`${path} invalide`);
  return x as T;
}
function arr(x: unknown, path: string): unknown[] {
  if (!Array.isArray(x)) throw new SchemaError(`${path} doit être une liste`);
  return x;
}

const MODELS = Object.keys(CATALOG) as DeviceModelId[];
const OFFER = ['offered', 'active', 'delivered', 'failed', 'expired'] as const;
const END = SCENARIO.durationMin;

function validateWorld(w: unknown): void {
  const s = obj(w, 'world');
  num(s.version, 'world.version', STATE_VERSION, STATE_VERSION);
  if (str(s.scenarioId, 'world.scenarioId') !== SCENARIO.id) throw new SchemaError('Scénario inconnu');
  num(s.time, 'world.time', 0, END);
  bool(s.started, 'world.started');
  bool(s.finished, 'world.finished');
  num(s.money, 'world.money');
  num(s.linkMbps, 'world.linkMbps', 0);
  bool(s.linkUpgraded, 'world.linkUpgraded');
  num(s.nextUid, 'world.nextUid', 1);
  num(s.nextJournalId, 'world.nextJournalId', 1);

  const occupied = new Set<number>();
  const uids = new Set<string>();
  arr(s.rack, 'world.rack').forEach((d, i) => {
    const o = obj(d, `world.rack[${i}]`);
    const uid = str(o.uid, `world.rack[${i}].uid`);
    const model = oneOf(o.model, MODELS, `world.rack[${i}].model`);
    const startU = num(o.startU, `world.rack[${i}].startU`, 1, SCENARIO.rackUnits);
    bool(o.on, `world.rack[${i}].on`);
    if (uids.has(uid)) throw new SchemaError(`Identifiant d'appareil dupliqué : ${uid}`);
    uids.add(uid);
    const h = CATALOG[model].heightU;
    if (!Number.isInteger(startU) || startU + h - 1 > SCENARIO.rackUnits) throw new SchemaError(`Appareil hors baie : ${uid}`);
    for (let u = startU; u < startU + h; u++) {
      if (occupied.has(u)) throw new SchemaError(`Chevauchement en U${u}`);
      occupied.add(u);
    }
  });
  arr(s.inventory, 'world.inventory').forEach((d, i) => {
    const o = obj(d, `world.inventory[${i}]`);
    const uid = str(o.uid, `world.inventory[${i}].uid`);
    oneOf(o.model, MODELS, `world.inventory[${i}].model`);
    if (uids.has(uid)) throw new SchemaError(`Identifiant d'appareil dupliqué : ${uid}`);
    uids.add(uid);
  });

  const c = obj(s.contracts, 'world.contracts');
  const g = obj(c.gaming, 'gaming');
  oneOf(g.status, ['offered', 'active', 'ended'] as const, 'gaming.status');
  numOrNull(g.signedAt, 'gaming.signedAt', 0, END);
  num(g.revenue, 'gaming.revenue', 0);
  num(g.servedMinutes, 'gaming.servedMinutes', 0);
  num(g.demandMinutes, 'gaming.demandMinutes', 0);
  const t = obj(g.tournament, 'gaming.tournament');
  oneOf(t.status, ['pending', 'running', 'won', 'lost'] as const, 'tournament.status');
  num(t.worstFraction, 'tournament.worstFraction', 0, 1);
  num(t.shortfallMinutes, 'tournament.shortfallMinutes', 0);

  const b = obj(c.backup, 'backup');
  oneOf(b.status, OFFER, 'backup.status');
  numOrNull(b.signedAt, 'backup.signedAt', 0, END);
  numOrNull(b.slotStart, 'backup.slotStart', 0, END);
  numOrNull(b.startedAt, 'backup.startedAt', 0, END);
  num(b.remainingMbit, 'backup.remainingMbit', 0);
  numOrNull(b.deliveredAt, 'backup.deliveredAt', 0, END);
  num(b.throttledMinutes, 'backup.throttledMinutes', 0);

  const r = obj(c.render, 'render');
  oneOf(r.status, OFFER, 'render.status');
  numOrNull(r.signedAt, 'render.signedAt', 0, END);
  num(r.remainingUnitMin, 'render.remainingUnitMin', 0);
  numOrNull(r.deliveredAt, 'render.deliveredAt', 0, END);
  bool(r.paused, 'render.paused');
  num(r.pausedMinutes, 'render.pausedMinutes', 0);

  const l = obj(s.ledger, 'world.ledger');
  const rev = obj(l.revenue, 'ledger.revenue');
  for (const k of ['gaming', 'tournamentBonus', 'backup', 'render']) num(rev[k], `ledger.revenue.${k}`, 0);
  for (const k of ['purchases', 'upgrades', 'energy', 'energyKWh']) num(l[k], `ledger.${k}`, 0);

  const st = obj(s.stats, 'world.stats');
  num(st.saturationMinutes, 'stats.saturationMinutes', 0);
  num(st.saturationEpisodes, 'stats.saturationEpisodes', 0);
  num(st.peakDemandMbps, 'stats.peakDemandMbps', 0);
  numOrNull(st.peakAt, 'stats.peakAt', 0, END);

  const f = obj(s.flags, 'world.flags');
  bool(f.saturated, 'flags.saturated');
  numOrNull(f.saturationStartedAt, 'flags.saturationStartedAt', 0, END);
  bool(f.dataReadyLogged, 'flags.dataReadyLogged');

  arr(s.journal, 'world.journal').forEach((e, i) => {
    const o = obj(e, `journal[${i}]`);
    num(o.id, `journal[${i}].id`, 1);
    num(o.t, `journal[${i}].t`, 0, END);
    str(o.kind, `journal[${i}].kind`);
    if (o.client !== null) oneOf(o.client, ['gaming', 'backup', 'render'] as const, `journal[${i}].client`);
    str(o.text, `journal[${i}].text`);
    if (o.amount !== undefined) num(o.amount, `journal[${i}].amount`);
  });
  arr(s.history, 'world.history').forEach((h, i) => {
    const o = obj(h, `history[${i}]`);
    for (const k of ['from', 'to', 'capMbps', 'gamingDemand', 'backupDemand', 'gamingServed', 'backupServed', 'cpuCap', 'cpuGamingDemand', 'cpuGaming', 'cpuRender', 'watts']) {
      num(o[k], `history[${i}].${k}`);
    }
  });
}

/** Migre une sauvegarde plus ancienne vers SAVE_VERSION. Point d'extension pour les versions futures. */
function migrate(raw: Obj): Obj {
  const v = raw.version;
  if (v === SAVE_VERSION) return raw;
  throw new SchemaError(
    typeof v === 'number' && v > SAVE_VERSION
      ? `Sauvegarde créée par une version plus récente du jeu (v${v}).`
      : `Version de sauvegarde inconnue (${String(v)}).`,
  );
}

export function validateSave(input: unknown): ValidationResult {
  try {
    const raw = obj(input, 'sauvegarde');
    if (raw.format !== SAVE_FORMAT) throw new SchemaError("Ce fichier n'est pas une sauvegarde IdleDataLab.");
    const m = migrate(raw);
    num(m.simTime, 'simTime', 0, END);
    const a = obj(m.anchor, 'anchor');
    num(a.real, 'anchor.real', 0);
    num(a.game, 'anchor.game');
    validateWorld(m.world);
    const world = m.world as unknown as GameState;
    if (world.time !== m.simTime) throw new SchemaError("simTime ne correspond pas à l'état du monde");
    return { ok: true, save: structuredClone(m) as unknown as SaveFile };
  } catch (e) {
    if (e instanceof SchemaError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Analyse un fichier importé. Ne modifie rien : l'appelant remplace la partie seulement si ok. */
export function parseImport(text: string): ValidationResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Le fichier n'est pas du JSON valide." };
  }
  return validateSave(data);
}
