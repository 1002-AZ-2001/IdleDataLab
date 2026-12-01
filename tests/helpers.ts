import { at, CONTRACTS, SATURDAY, SUNDAY } from '../src/content/scenario';
import type { CommandResult, GameState } from '../src/game/types';
import { createNewGame } from '../src/game/engine';
import { buyDevice, buyLinkUpgrade, installDevice, signBackup, signGaming, startClock } from '../src/game/commands';

export function ok(r: CommandResult): GameState {
  if (!r.ok) throw new Error(`Commande refusée : ${r.error}`);
  return r.state;
}

export const SLOT_SAT_20 = at(SATURDAY, 20);
export const SLOT_SUN_02 = at(SUNDAY, 2);
export const SLOT_SUN_05 = at(SUNDAY, 5);

/** Partie neuve : serveur installé en U1–U2, gaming signé, NAS acheté et installé en U3–U4. */
export function setupBase(): GameState {
  let s = createNewGame();
  s = ok(installDevice(s, s.inventory[0].uid, 1));
  s = ok(signGaming(s));
  s = ok(buyDevice(s, 'nas'));
  s = ok(installDevice(s, s.inventory[0].uid, 3));
  return s;
}

/** Stratégie planning : sauvegarde dimanche 02 h. */
export function nightStrategy(): GameState {
  let s = setupBase();
  s = ok(signBackup(s, SLOT_SUN_02));
  return ok(startClock(s));
}

/** Stratégie investissement : lien 2 500 et sauvegarde samedi 20 h. */
export function upgradeStrategy(): GameState {
  let s = setupBase();
  s = ok(buyLinkUpgrade(s));
  s = ok(signBackup(s, SLOT_SAT_20));
  return ok(startClock(s));
}

/** Petite liaison et sauvegarde samedi 20 h. */
export function saturatedStrategy(): GameState {
  let s = setupBase();
  s = ok(signBackup(s, SLOT_SAT_20));
  return ok(startClock(s));
}

export { CONTRACTS };
