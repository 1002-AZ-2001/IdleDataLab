/**
 * Lectures pures des plateformes (lot 44). Types seulement depuis `engine` : pas d'import circulaire.
 * La base de clients vient des ventes déjà enregistrées ; elle n'est pas sauvegardée.
 */
import { WEEKS_PER_YEAR, type ArchId } from '../content/hardware';
import { PLATFORM, PLATFORMS, type PlatformDef, type PlatformFee, type PlatformId } from '../content/platforms';
import type { GameState, PlatformState } from './engine';

export function closedPlatforms(): Record<PlatformId, PlatformState> {
  const closed = (): PlatformState => ({ openWeek: null, fee: PLATFORM.openFee, feeWeek: null, catalogue: 0 });
  return { jeu: closed(), ordinateurs: closed(), mobile: closed() };
}

export function platformDef(id: PlatformId): PlatformDef {
  return PLATFORMS.find((p) => p.id === id)!;
}

/** Clients : unités vendues pendant les 3 ans qui finissent à `week` incluse. */
export function platformBase(s: GameState, id: PlatformId, week = s.week): number {
  const { base } = platformDef(id);
  let units = 0;
  for (const p of s.products) {
    if (!base.includes(p.arch)) continue;
    for (const h of p.history) if (h.week > week - PLATFORM.weeks && h.week <= week) units += h.units;
  }
  return units;
}

/** Catalogue visé (0 à 100) : plus de clients et une commission basse attirent les studios. */
export function catalogueTarget(def: PlatformDef, base: number, fee: PlatformFee): number {
  return (100 * base * PLATFORM.appeal[fee]) / (base + def.half);
}

export function nextCatalogue(catalogue: number, target: number): number {
  const next = catalogue + (target - catalogue) * PLATFORM.speed;
  return Math.min(100, Math.max(0, Math.round(next * 1000) / 1000));
}

export function weeklyCommission(base: number, catalogue: number, fee: PlatformFee): number {
  return Math.round((base * PLATFORM.spend * (catalogue / 100) * (fee / 100)) / WEEKS_PER_YEAR);
}

/** Ventes en plus d'un produit grâce au catalogue de sa plateforme (0 à PLATFORM.sales). */
export function platformSales(s: GameState, arch: ArchId): number {
  const def = PLATFORMS.find((p) => p.boosts.includes(arch));
  if (!def) return 0;
  const p = s.platforms[def.id];
  return p.openWeek === null ? 0 : PLATFORM.sales * (p.catalogue / 100);
}
