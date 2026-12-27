/** Création d'un produit : lancement, composants, style, points et note des testeurs. */
import {
  ARCHS,
  AUDIENCES,
  TUNE,
  TUNES,
  keySlots,
  type Tune,
  EXPECTED,
  REVIEWERS,
  STAFF,
  START_YEAR,
  slotsOf,
  partsOf,
  styleOf,
  type ArchId,
  type AudienceId,
  type ComponentDef,
  type StyleDef,
} from '../../content/hardware';
import { type Style, type Product, type GameState, type Result, fail, done, clone, newId, log, post, inbox, getP } from './state';
import { eur, calYear, eraTech, seeded } from './format';
import { archDef, audienceDef, devProducts, staffPoints, eraOf } from './lookup';
import { bonus, bonusFor, slotTechOf } from './bonus';
import { researchItems } from './research';
import { phaseWeeks } from './phases';
import { launchCost, archLock, partsAvailable, nextPartYear, partById, modulesCost } from './parts';
import { activeContracts, projectLock } from './contracts';
import { lineReputation, lineEffect } from './rivals';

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
export function weekPoints(tot: { tech: number; design: number }, weeks: number, week: number, team: { tech: number; design: number }, phase: number, projects: number, devMult: number): { tech: number; design: number } {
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

/** Commentaire du premier testeur sur les emplacements clés réglés en Perf ou en Éco (lot 27). */
function tuneComment(p: Product, tr: number): string {
  const slots = slotsOf(p.arch);
  const names = keySlots(p.arch, p.audience)
    .filter((id) => p.tune?.[slots.findIndex((x) => x.id === id)] === (tr > 0 ? 'perf' : 'eco'))
    .map((id) => slots.find((x) => x.id === id)!.label.toLowerCase());
  const who = audienceDef(p.audience).label;
  return tr > 0 ? `${names.join(' et ')} poussé au maximum : les ${who} vont apprécier.` : `${names.join(' et ')} au rabais : les ${who} le remarqueront.`;
}

export function review(n: GameState, p: Product): void {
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
