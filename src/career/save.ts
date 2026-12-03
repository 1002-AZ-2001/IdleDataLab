/**
 * Sauvegarde du mode Carrière : format versionné, validation, reprise hors ligne plafonnée.
 */
import { CAREER, CONTRACTS, INCIDENTS, INFRA, LEGACY_MISSION_IDS, MACHINES, STAGES, STATS, TEAM, UPGRADES } from '../content/career';
import { ACHIEVEMENTS, advanceCareer, CAREER_VERSION, type CareerState } from './engine';

export const CAREER_FORMAT = 'idledatalab-career';

export interface CareerSave {
  format: typeof CAREER_FORMAT;
  version: number;
  /** Instant réel (ms epoch) auquel l'état a été sauvegardé. */
  savedAt: number;
  world: CareerState;
}

export function makeCareerSave(world: CareerState, savedAt: number): CareerSave {
  return { format: CAREER_FORMAT, version: CAREER_VERSION, savedAt, world };
}

class E extends Error {}
type O = Record<string, unknown>;
const obj = (x: unknown, p: string): O => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new E(`${p} doit être un objet`);
  return x as O;
};
const num = (x: unknown, p: string, min = 0): number => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min) throw new E(`${p} invalide`);
  return x;
};
const int = (x: unknown, p: string, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  const n = num(x, p, min);
  if (!Number.isInteger(n) || n > max) throw new E(`${p} doit être un entier`);
  return n;
};
const strList = (x: unknown, p: string, allowed: Set<string>): string[] => {
  if (!Array.isArray(x)) throw new E(`${p} doit être une liste`);
  for (const v of x) if (typeof v !== 'string' || !allowed.has(v)) throw new E(`${p} contient une valeur inconnue`);
  if (new Set(x).size !== x.length) throw new E(`${p} contient des doublons`);
  return x as string[];
};

/**
 * Migrations successives, appliquées sur une copie avant validation.
 * v1 → v2 : ajout des pannes. La première panne arrive 15 min après la reprise.
 * v2 → v3 : énergie et statistiques. Facture appliquée dès la reprise, historique vide.
 * v3 → v4 : équipe et contrats. Aucun employé, premières offres 1 min après la reprise.
 */
function migrate(raw: O): void {
  if (typeof raw.world !== 'object' || raw.world === null) return;
  const w = raw.world as O;
  const t = typeof w.time === 'number' ? w.time : 0;
  if (raw.version === 1) {
    w.incidents = { nextAt: t + 900, active: null, count: 0, repairedByHand: 0 };
    w.version = 2;
    raw.version = 2;
  }
  // v2 → v3 : énergie (solaire, batteries, facture) et statistiques.
  if (raw.version === 2) {
    if (typeof w.infra === 'object' && w.infra !== null) Object.assign(w.infra as O, { solar: 0, battery: 0 });
    w.energy = { battery: 0, billPaid: 0, saved: 0 };
    w.stats = { samples: [], nextSampleAt: Math.ceil(t / STATS.sampleEvery) * STATS.sampleEvery };
    w.version = 3;
    raw.version = 3;
  }
  // v3 → v4 : équipe et contrats clients.
  if (raw.version === 3) {
    w.team = { staff: { technician: 0, operator: 0, sales: 0 }, unpaid: false, hired: 0 };
    w.contracts = { offers: [], active: [], nextOffersAt: t + 60, kept: 0, failed: 0, nextId: 1 };
    w.version = 4;
    raw.version = 4;
  }
}

const offer = (x: unknown, p: string): O => {
  const o = obj(x, p);
  int(o.id, `${p}.id`, 1);
  if (typeof o.client !== 'string' || o.client.length === 0 || o.client.length > 80) throw new E(`${p}.client invalide`);
  num(o.mbps, `${p}.mbps`);
  num(o.revenue, `${p}.revenue`);
  num(o.duration, `${p}.duration`, 1);
  return o;
};

export type CareerValidation = { ok: true; save: CareerSave } | { ok: false; error: string };

export function validateCareerSave(input: unknown): CareerValidation {
  try {
    const raw = structuredClone(obj(input, 'sauvegarde'));
    if (raw.format !== CAREER_FORMAT) throw new E("Ce fichier n'est pas une sauvegarde de carrière IdleDataLab.");
    migrate(raw);
    if (raw.version !== CAREER_VERSION) {
      throw new E(typeof raw.version === 'number' && raw.version > CAREER_VERSION ? 'Sauvegarde créée par une version plus récente du jeu.' : 'Version de sauvegarde inconnue.');
    }
    num(raw.savedAt, 'savedAt');
    const w = obj(raw.world, 'world');
    int(w.version, 'world.version', CAREER_VERSION, CAREER_VERSION);
    num(w.time, 'time');
    num(w.money, 'money');
    num(w.runEarned, 'runEarned');
    num(w.allTimeEarned, 'allTimeEarned');
    int(w.clicks, 'clicks');
    num(w.clickEarned, 'clickEarned');
    int(w.stage, 'stage', 0, STAGES.length - 1);
    const m = obj(w.machines, 'machines');
    for (const d of MACHINES) int(m[d.id], `machines.${d.id}`, 0, 1e7);
    if (Object.keys(m).length !== MACHINES.length) throw new E('machines contient une entrée inconnue');
    const inf = obj(w.infra, 'infra');
    for (const k of Object.keys(INFRA)) int(inf[k], `infra.${k}`, 0, 1000);
    if (Object.keys(inf).length !== Object.keys(INFRA).length) throw new E('infra contient une entrée inconnue');
    strList(w.upgrades, 'upgrades', new Set(UPGRADES.map((u) => u.id)));
    strList(w.achievements, 'achievements', new Set(ACHIEVEMENTS.map((a) => a.id)));
    int(w.investors, 'investors');
    int(w.prestiges, 'prestiges');
    const mb = obj(w.missionBest, 'missionBest');
    for (const [k, v] of Object.entries(mb)) {
      if (!(LEGACY_MISSION_IDS as readonly string[]).includes(k)) throw new E('missionBest contient une mission inconnue');
      int(v, `missionBest.${k}`, 0, 3);
    }
    const sp = obj(w.spikes, 'spikes');
    int(sp.rng, 'spikes.rng', 0, 0xffffffff);
    num(sp.nextAt, 'spikes.nextAt');
    if (sp.active !== null) {
      const a = obj(sp.active, 'spikes.active');
      num(a.spawnedAt, 'spikes.active.spawnedAt');
      num(a.expiresAt, 'spikes.active.expiresAt');
    }
    int(sp.clicked, 'spikes.clicked');
    int(sp.missed, 'spikes.missed');
    num(sp.rushUntil, 'spikes.rushUntil');
    const inc = obj(w.incidents, 'incidents');
    num(inc.nextAt, 'incidents.nextAt');
    if (inc.active !== null) {
      const a = obj(inc.active, 'incidents.active');
      if (typeof a.kind !== 'string' || !(a.kind in INCIDENTS.kinds)) throw new E('incidents.active.kind inconnu');
      num(a.startedAt, 'incidents.active.startedAt');
      num(a.repairAt, 'incidents.active.repairAt');
      int(a.clicksLeft, 'incidents.active.clicksLeft', 1, INCIDENTS.repairClicks);
    }
    int(inc.count, 'incidents.count');
    int(inc.repairedByHand, 'incidents.repairedByHand');
    const en = obj(w.energy, 'energy');
    num(en.battery, 'energy.battery');
    num(en.billPaid, 'energy.billPaid');
    // Négatif tant que la charge en heures creuses n'est pas encore rentabilisée en pointe.
    num(en.saved, 'energy.saved', -Infinity);
    const tm = obj(w.team, 'team');
    const staff = obj(tm.staff, 'team.staff');
    for (const r of TEAM.roles) int(staff[r.id], `team.staff.${r.id}`, 0, r.max);
    if (Object.keys(staff).length !== TEAM.roles.length) throw new E('team.staff contient un rôle inconnu');
    if (typeof tm.unpaid !== 'boolean') throw new E('team.unpaid invalide');
    int(tm.hired, 'team.hired');
    const ct = obj(w.contracts, 'contracts');
    if (!Array.isArray(ct.offers) || ct.offers.length > CONTRACTS.baseOffers + 10) throw new E('contracts.offers invalide');
    ct.offers.forEach((o, i) => offer(o, `contracts.offers[${i}]`));
    if (!Array.isArray(ct.active) || ct.active.length > CONTRACTS.maxActive) throw new E('contracts.active invalide');
    ct.active.forEach((x, i) => {
      const c = offer(x, `contracts.active[${i}]`);
      num(c.startedAt, `contracts.active[${i}].startedAt`);
      num(c.endsAt, `contracts.active[${i}].endsAt`);
      num(c.degraded, `contracts.active[${i}].degraded`);
    });
    num(ct.nextOffersAt, 'contracts.nextOffersAt');
    int(ct.kept, 'contracts.kept');
    int(ct.failed, 'contracts.failed');
    int(ct.nextId, 'contracts.nextId', 1);
    const st = obj(w.stats, 'stats');
    num(st.nextSampleAt, 'stats.nextSampleAt');
    if (!Array.isArray(st.samples) || st.samples.length > STATS.keep) throw new E('stats.samples invalide');
    for (const sample of st.samples) {
      if (!Array.isArray(sample) || sample.length !== 5 || !sample.every((x) => typeof x === 'number' && Number.isFinite(x))) {
        throw new E('stats.samples contient une valeur invalide');
      }
    }
    if (!Array.isArray(w.log)) throw new E('log doit être une liste');
    for (const e of w.log) {
      const o = obj(e, 'log[]');
      int(o.id, 'log.id', 1);
      num(o.t, 'log.t');
      if (typeof o.text !== 'string') throw new E('log.text doit être une chaîne');
    }
    int(w.nextLogId, 'nextLogId', 1);
    return { ok: true, save: structuredClone(raw) as unknown as CareerSave };
  } catch (e) {
    if (e instanceof E) return { ok: false, error: e.message };
    throw e;
  }
}

export function parseCareerImport(text: string): CareerValidation {
  try {
    return validateCareerSave(JSON.parse(text));
  } catch {
    return { ok: false, error: "Le fichier n'est pas du JSON valide." };
  }
}

/** Secondes d'absence à simuler : jamais négatives, plafonnées à 8 h. */
export function offlineSeconds(savedAt: number, now: number): number {
  return Math.min(CAREER.offlineCapSeconds, Math.max(0, (now - savedAt) / 1000));
}

export function resumeCareer(save: CareerSave, now: number): { world: CareerState; elapsed: number; capped: boolean } {
  const raw = Math.max(0, (now - save.savedAt) / 1000);
  const elapsed = offlineSeconds(save.savedAt, now);
  return { world: advanceCareer(save.world, elapsed), elapsed, capped: raw > elapsed };
}
