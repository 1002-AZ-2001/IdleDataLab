/** Événements du marché (lot 12) : tirage, effets et pénuries. */
import { ARCHS, TUNE, type Tune, START_YEAR, slotsOf, SLOT_DEFS, type SlotId, type ArchId } from '../../content/hardware';
import { EVENT_DRAW, EVENT_LIMITS, EVENT_NAMES, HISTORIC_EVENTS, type EventKind, type EventTarget } from '../../content/events';
import { type Product, type MarketEvent, type GameState, log, inbox } from './state';
import { calYear, seeded } from './format';
import { archDef } from './lookup';
import { megaprojectDef, megaprojectsDone } from './bonus';
import { partById } from './parts';

/** Tire les sorties concurrentes d'une semaine (une fois par semaine et par entreprise). */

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
export function updateEvents(n: GameState): void {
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
