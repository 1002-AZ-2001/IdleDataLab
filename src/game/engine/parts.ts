/** Composants disponibles, coûts de lancement et de fabrication, prix de vente. */
import {
  ALL_PARTS,
  DEV_COST,
  TUNE,
  type Tune,
  OS_BASE_PRICE,
  PRICES,
  UPGRADES,
  slotsOf,
  partFor,
  partsOf,
  nextGenerationYear,
  styleOf,
  type ArchDef,
  type ArchId,
  type AudienceId,
  type ComponentDef,
  type PriceId,
} from '../../content/hardware';
import { type Product, type GameState, freePart } from './state';
import { num, calYear } from './format';
import { archDef, locIndex, needLocation } from './lookup';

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
