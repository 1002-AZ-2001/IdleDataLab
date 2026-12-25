/**
 * Première partie guidée (lot 43) : lectures pures de la partie, rien n'est sauvegardé.
 * Une étape cochée le reste : les produits ne sont jamais retirés, les 20 derniers contrats
 * finis sont gardés, et `hires` compte les recrutements même après un départ.
 */
import { GUIDE_STEPS, type GuideId, type GuideStep } from '../content/guide';
import { locationDef, locIndex, moveLock, type GameState, type ProductStatus } from './engine';

const BEFORE_HARDWARE: ProductStatus[] = ['conception', 'needHardware'];
const BEFORE_STYLE: ProductStatus[] = [...BEFORE_HARDWARE, 'prototype', 'needStyle'];

/** Lieu déjà acheté un jour, même perdu depuis dans un redressement (lot 50). */
const bought = (s: GameState, loc: 'atelier' | 'usine') => s.ledger.some((e) => e.id === `move:${loc}`);

export function guideDone(s: GameState): Record<GuideId, boolean> {
  const past = (before: ProductStatus[]) => s.products.some((p) => !before.includes(p.status));
  return {
    produit: s.products.length > 0,
    composants: past(BEFORE_HARDWARE),
    esthetique: past(BEFORE_STYLE),
    sortie: s.products.some((p) => p.status === 'market' || p.status === 'retired'),
    contrat: s.contracts.some((c) => c.status !== 'offer'),
    recherche: s.researched.length > 0,
    atelier: s.location !== 'garage' || bought(s, 'atelier'),
    employe: s.staff.length > 0 || s.hires > 0,
  };
}

export function guideProgress(s: GameState): { done: number; total: number; current: GuideStep | null; waiting: string | null } {
  const done = guideDone(s);
  // À l'usine et au-delà, la partie est avancée : plus rien à montrer, même si une étape a été sautée.
  const advanced = locIndex(s.location) > locIndex('atelier') || bought(s, 'usine');
  const current = advanced ? null : (GUIDE_STEPS.find((x) => !done[x.id]) ?? null);
  const waiting = current?.id === 'atelier' ? moveLock(s, locationDef('atelier')) : null;
  return { done: GUIDE_STEPS.filter((x) => done[x.id]).length, total: GUIDE_STEPS.length, current, waiting };
}

/** Étape dont les boutons pulsent : aucune pendant l'attente de l'atelier. */
export function guidePulse(s: GameState): GuideId | null {
  const g = guideProgress(s);
  return g.current && !g.waiting ? g.current.id : null;
}
