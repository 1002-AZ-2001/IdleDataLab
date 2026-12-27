/** Recherche : points gagnés, éléments à débloquer et déblocage. */
import {
  ALL_PARTS,
  ARCHS,
  LOCATIONS,
  RESEARCH,
  UPGRADES,
  FUNDAMENTAL,
  partFor,
  partsOf,
  RESEARCH_FAMILIES,
  type ArchId,
  type ComponentDef,
} from '../../content/hardware';
import { CONTRACT } from '../../content/business';
import { type GameState, type Result, fail, done, clone, freePart, log } from './state';
import { num, calYear } from './format';
import { devProducts, needLocation } from './lookup';
import { bonus, slotCostOf, fundamentalLevel, fundamentalCost } from './bonus';
import { phaseIndex } from './phases';
import { nextPartYear, unitCostOf } from './parts';
import { activeContracts } from './contracts';
import { checkMilestones } from './career';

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
