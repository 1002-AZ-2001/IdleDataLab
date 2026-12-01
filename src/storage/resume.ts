/**
 * Reprise après absence : temps réel écoulé → simulation bornée à lundi 07:00.
 */
import { SCENARIO } from '../content/scenario';
import { advanceTo } from '../game/engine';
import type { GameState } from '../game/types';
import type { SaveFile } from './schema';

export interface Anchor {
  real: number;
  game: number;
}

/** Instant de jeu visé à l'instant réel nowMs. Une durée réelle négative vaut zéro. */
export function targetGameTime(world: GameState, anchor: Anchor, nowMs: number, msPerGameMinute: number = SCENARIO.realMsPerGameMinute): number {
  if (!world.started || world.finished) return world.time;
  const elapsed = Math.max(0, nowMs - anchor.real);
  const t = anchor.game + elapsed / msPerGameMinute;
  return Math.min(SCENARIO.durationMin, Math.max(world.time, t));
}

export interface Resumed {
  world: GameState;
  anchor: Anchor;
}

/** Avance l'état sauvegardé jusqu'à l'instant réel nowMs, puis recale l'ancrage. */
export function resumeSave(save: SaveFile, nowMs: number, msPerGameMinute: number = SCENARIO.realMsPerGameMinute): Resumed {
  const target = targetGameTime(save.world, save.anchor, nowMs, msPerGameMinute);
  const world = advanceTo(save.world, target);
  return { world, anchor: { real: nowMs, game: world.time } };
}
