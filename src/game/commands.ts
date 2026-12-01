/**
 * Commandes du joueur. Chaque commande est pure : elle renvoie un nouvel état
 * en cas de succès et laisse l'état d'origine intact en cas de refus.
 */
import { CATALOG, CONTRACTS, SCENARIO, type DeviceModelId } from '../content/scenario';
import { cloneState, hasInstalled, log, processInstant } from './engine';
import { formatEur } from './format';
import { formatGameTime, formatHour } from './time';
import type { CommandResult, GameState } from './types';

function fail(state: GameState, error: string): CommandResult {
  return { ok: false, error, state };
}

function closed(state: GameState): CommandResult | null {
  return state.finished ? fail(state, 'Le scénario est terminé. Lance une nouvelle partie pour rejouer.') : null;
}

// ---------------------------------------------------------------------------
// Baie
// ---------------------------------------------------------------------------

/** Renvoie l'appareil qui occupe l'unité u, s'il existe. */
export function deviceAtU(state: GameState, u: number) {
  return state.rack.find((d) => u >= d.startU && u < d.startU + CATALOG[d.model].heightU) ?? null;
}

export type Placement = { ok: true } | { ok: false; reason: string };

/** Vérifie qu'un appareil de heightU unités peut occuper startU … startU + heightU − 1. */
export function canPlace(state: GameState, startU: number, heightU: number): Placement {
  const top = startU + heightU - 1;
  if (!Number.isInteger(startU) || startU < 1) return { ok: false, reason: 'Emplacement invalide.' };
  if (top > SCENARIO.rackUnits) {
    return { ok: false, reason: `Il faut ${heightU} U contiguës : U${startU} à U${top} dépasse le haut de la baie (U${SCENARIO.rackUnits}).` };
  }
  for (let u = startU; u <= top; u++) {
    const d = deviceAtU(state, u);
    if (d) return { ok: false, reason: `Il faut ${heightU} U contiguës à partir de U${startU} : U${u} est occupée par ${CATALOG[d.model].name}.` };
  }
  return { ok: true };
}

/** Indique si au moins un emplacement contigu existe pour cette hauteur. */
export function hasRoomFor(state: GameState, heightU: number): boolean {
  for (let u = 1; u <= SCENARIO.rackUnits; u++) if (canPlace(state, u, heightU).ok) return true;
  return false;
}

export function installDevice(state: GameState, inventoryUid: string, startU: number): CommandResult {
  const c = closed(state);
  if (c) return c;
  const item = state.inventory.find((i) => i.uid === inventoryUid);
  if (!item) return fail(state, "Cet appareil n'est pas dans l'inventaire.");
  const model = CATALOG[item.model];
  const p = canPlace(state, startU, model.heightU);
  if (!p.ok) return fail(state, p.reason);
  const s = cloneState(state);
  s.inventory = s.inventory.filter((i) => i.uid !== inventoryUid);
  s.rack.push({ uid: item.uid, model: item.model, startU, on: true });
  s.rack.sort((a, b) => b.startU - a.startU);
  const span = model.heightU > 1 ? `U${startU}–U${startU + model.heightU - 1}` : `U${startU}`;
  log(s, 'install', null, `${model.name} installé en ${span} (${model.watts} W).`);
  return { ok: true, state: s };
}

// ---------------------------------------------------------------------------
// Achats
// ---------------------------------------------------------------------------

export function buyDevice(state: GameState, modelId: DeviceModelId): CommandResult {
  const c = closed(state);
  if (c) return c;
  const model = CATALOG[modelId];
  if (model.cost === null) return fail(state, `${model.name} n'est pas en vente.`);
  if (state.money < model.cost) {
    return fail(state, `Fonds insuffisants : ${model.name} coûte ${formatEur(model.cost)}, solde ${formatEur(state.money)}.`);
  }
  const s = cloneState(state);
  s.money -= model.cost;
  s.ledger.purchases += model.cost;
  s.inventory.push({ uid: `dev-${s.nextUid++}`, model: modelId });
  log(s, 'purchase', null, `Achat : ${model.name} pour ${formatEur(model.cost)}.`, -model.cost);
  return { ok: true, state: s };
}

export function buyLinkUpgrade(state: GameState): CommandResult {
  const c = closed(state);
  if (c) return c;
  const up = SCENARIO.linkUpgrade;
  if (state.linkUpgraded) return fail(state, 'La liaison est déjà passée à 2 500 Mbit/s.');
  if (state.money < up.cost) {
    return fail(state, `Fonds insuffisants : la mise à niveau coûte ${formatEur(up.cost)}, solde ${formatEur(state.money)}.`);
  }
  const s = cloneState(state);
  s.money -= up.cost;
  s.ledger.upgrades += up.cost;
  s.linkMbps = up.mbps;
  s.linkUpgraded = true;
  log(s, 'upgrade', null, `Liaison opérateur passée à ${up.mbps.toLocaleString('fr-FR')} Mbit/s pour ${formatEur(up.cost)}.`, -up.cost);
  return { ok: true, state: s };
}

// ---------------------------------------------------------------------------
// Contrats
// ---------------------------------------------------------------------------

export function signGaming(state: GameState): CommandResult {
  const c = closed(state);
  if (c) return c;
  const g = state.contracts.gaming;
  if (g.status !== 'offered') return fail(state, 'Le contrat gaming est déjà signé.');
  if (!hasInstalled(state, CONTRACTS.gaming.requires)) {
    return fail(state, "Installe d'abord le serveur : la communauté a besoin de 4 unités de calcul et 12 Go de RAM.");
  }
  const s = cloneState(state);
  s.contracts.gaming.status = 'active';
  s.contracts.gaming.signedAt = s.time;
  log(s, 'sign', 'gaming', `Contrat signé avec la ${CONTRACTS.gaming.client.toLowerCase()} : 2 € par heure servie, prime de 80 € pour le tournoi.`);
  processInstant(s);
  return { ok: true, state: s };
}

/** Créneaux encore possibles pour la sauvegarde. */
export function availableSlots(state: GameState): number[] {
  return CONTRACTS.backup.slots.filter((t) => t >= state.time);
}

export function signBackup(state: GameState, slot: number): CommandResult {
  const c = closed(state);
  if (c) return c;
  const b = state.contracts.backup;
  if (b.status !== 'offered') return fail(state, "L'offre de sauvegarde n'est plus disponible.");
  if (!hasInstalled(state, CONTRACTS.backup.requires)) {
    return fail(state, 'Installe un NAS dans la baie : il faut 378 Go de stockage réservé pour signer.');
  }
  if (!CONTRACTS.backup.slots.includes(slot)) return fail(state, 'Créneau inconnu.');
  if (slot < state.time) return fail(state, `Le créneau de ${formatGameTime(slot)} est déjà passé.`);
  const s = cloneState(state);
  s.contracts.backup.status = 'active';
  s.contracts.backup.signedAt = s.time;
  s.contracts.backup.slotStart = slot;
  log(s, 'sign', 'backup', `Contrat signé avec le ${CONTRACTS.backup.client.toLowerCase()} : départ ${formatGameTime(slot)}, livraison avant dimanche 07 h.`);
  processInstant(s);
  return { ok: true, state: s };
}

export function changeBackupSlot(state: GameState, slot: number): CommandResult {
  const c = closed(state);
  if (c) return c;
  const b = state.contracts.backup;
  if (b.status !== 'active') return fail(state, "La sauvegarde n'est pas en attente.");
  if (b.startedAt !== null) return fail(state, 'Le transfert a déjà commencé : le créneau ne peut plus changer.');
  if (!CONTRACTS.backup.slots.includes(slot)) return fail(state, 'Créneau inconnu.');
  if (slot < state.time) return fail(state, `Le créneau de ${formatGameTime(slot)} est déjà passé.`);
  if (slot === b.slotStart) return fail(state, 'Ce créneau est déjà choisi.');
  const s = cloneState(state);
  s.contracts.backup.slotStart = slot;
  log(s, 'slot', 'backup', `Sauvegarde replanifiée : départ ${formatGameTime(slot)} (${formatHour(slot)}).`);
  processInstant(s);
  return { ok: true, state: s };
}

export function signRender(state: GameState): CommandResult {
  const c = closed(state);
  if (c) return c;
  const r = state.contracts.render;
  if (r.status !== 'offered') return fail(state, "L'offre de rendu n'est plus disponible.");
  if (!hasInstalled(state, CONTRACTS.render.requires)) return fail(state, 'Installe le serveur pour accepter un rendu.');
  const s = cloneState(state);
  s.contracts.render.status = 'active';
  s.contracts.render.signedAt = s.time;
  log(s, 'sign', 'render', `Contrat signé avec le ${CONTRACTS.render.client.toLowerCase()} : 16 unités-heures avant dimanche 18 h.`);
  processInstant(s);
  return { ok: true, state: s };
}

export function canStartClock(state: GameState): Placement {
  if (state.started) return { ok: false, reason: "L'horloge tourne déjà." };
  if (!hasInstalled(state, 'server')) return { ok: false, reason: 'Installe le serveur dans la baie.' };
  if (state.contracts.gaming.status !== 'active') return { ok: false, reason: 'Signe le contrat de la communauté gaming.' };
  return { ok: true };
}

export function startClock(state: GameState): CommandResult {
  const ok = canStartClock(state);
  if (!ok.ok) return fail(state, ok.reason);
  const s = cloneState(state);
  s.started = true;
  log(s, 'clock', null, "L'horloge démarre : vendredi 18:00, une seconde réelle vaut une minute de jeu.");
  processInstant(s);
  return { ok: true, state: s };
}

// ---------------------------------------------------------------------------
// Brouillons : « Essayer sur mon planning »
// ---------------------------------------------------------------------------

export type Draft =
  | { kind: 'gaming' }
  | { kind: 'backup'; slot: number }
  | { kind: 'backupSlot'; slot: number }
  | { kind: 'render' }
  | { kind: 'link' };

/** Applique un brouillon sur une copie. L'état d'origine n'est jamais modifié. */
export function applyDraft(state: GameState, draft: Draft): CommandResult {
  switch (draft.kind) {
    case 'gaming':
      return signGaming(state);
    case 'backup':
      return signBackup(state, draft.slot);
    case 'backupSlot':
      return changeBackupSlot(state, draft.slot);
    case 'render':
      return signRender(state);
    case 'link':
      return buyLinkUpgrade(state);
  }
}
