/** Bonus de la recherche, des grands chantiers et du fondamental. */
import { UPGRADES, FUNDAMENTAL, type UpgradeEffect } from '../../content/hardware';
import { INVESTMENTS, MEGAPROJECTS, type MegaprojectDef } from '../../content/career';
import type { GameState } from './state';
import { locationDef } from './lookup';

/** Somme des effets des améliorations recherchées (0,15 = +15 %). */
export function bonus(s: GameState, effect: UpgradeEffect): number {
  const fond = effect === 'dev' ? FUNDAMENTAL.step * fundamentalLevel(s) : 0;
  const up = fond + UPGRADES.filter((u) => u.effect === effect && !u.target && s.researched.includes(`up:${u.id}`)).reduce((a, u) => a + u.value, 0);
  const inv = INVESTMENTS.filter((i) => i.effect === effect && s.investments.includes(i.id)).reduce((a, i) => a + i.value, 0);
  return up + inv + megaprojectBonus(s, effect);
}

export function megaprojectDef(id: string): MegaprojectDef | undefined {
  return MEGAPROJECTS.find((d) => d.id === id);
}

/** Chantiers terminés. */
export function megaprojectsDone(s: GameState): string[] {
  return s.megaprojects.filter((m) => m.status === 'done').map((m) => m.id);
}

function megaprojectBonus(s: GameState, effect: UpgradeEffect): number {
  let v = 0;
  for (const id of megaprojectsDone(s)) for (const e of megaprojectDef(id)?.effects ?? []) if (e.effect === effect) v += e.value;
  return v;
}

/** Somme des améliorations recherchées qui visent un public ou une catégorie (lot 23). */
export function bonusFor(s: GameState, effect: UpgradeEffect, target: string): number {
  return UPGRADES.filter((u) => u.effect === effect && u.target === target && s.researched.includes(`up:${u.id}`)).reduce((a, u) => a + u.value, 0);
}

/** Bonus de Technique par type de composant (lot 30). */
export function slotTechOf(s: GameState): (slot: string) => number {
  return (slot) => bonusFor(s, 'slotTech', slot);
}

/** Baisse du coût par unité par type de composant (lot 30, valeur négative). */
export function slotCostOf(s: GameState): (slot: string) => number {
  return (slot) => bonusFor(s, 'slotCost', slot);
}

/** Multiplicateur de fabrication : lieu (usine) et améliorations. */
export function fabOf(s: GameState): number {
  return locationDef(s.location).fab * (1 + bonus(s, 'fab'));
}

/** Niveau de recherche fondamentale atteint : nombre d'entrées `fond:N` recherchées. */
export function fundamentalLevel(s: GameState): number {
  return s.researched.filter((x) => x.startsWith('fond:')).length;
}

/** Coût du niveau `level` (1, 2, …) de la recherche fondamentale. */
export function fundamentalCost(level: number): number {
  return Math.round((FUNDAMENTAL.base * FUNDAMENTAL.growth ** (level - 1)) / 10) * 10;
}
