/** Phases d'un projet et décisions attendues. */
import { PHASES } from '../../content/hardware';
import type { Product, GameState } from './state';
import { archDef, devProducts } from './lookup';

/** Semaines d'une phase pour ce produit (grands projets plus longs). */
export function phaseWeeks(p: Product, phase: number): number {
  return Math.round(PHASES[phase].weeks * archDef(p.arch).weeksMult);
}

export function phaseIndex(p: Product): number {
  return p.status === 'conception' || p.status === 'needHardware' ? 0 : p.status === 'prototype' || p.status === 'needStyle' ? 1 : 2;
}

/** Une décision attend le joueur : le temps s'arrête, comme aux étapes de développement. */
/** Aucun produit ni contrat lancé : le temps attend le premier projet (lot 35). */
export function firstProjectPending(s: GameState): boolean {
  return s.products.length === 0 && s.contracts.every((c) => c.status === 'offer');
}

export function waitingDecision(s: GameState): boolean {
  return devProducts(s).some((p) => p.status === 'needHardware' || p.status === 'needStyle' || p.status === 'review');
}
