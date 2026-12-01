import { describe, expect, it } from 'vitest';
import { applyDraft, buyDevice, buyLinkUpgrade, canPlace, hasRoomFor, installDevice, signBackup } from '../src/game/commands';
import { createNewGame } from '../src/game/engine';
import { forecast } from '../src/game/forecast';
import type { GameState } from '../src/game/types';
import { ok, setupBase, SLOT_SAT_20, SLOT_SUN_02 } from './helpers';

/** Baie où il ne reste que des unités isolées : U2, U5, U8, U11. */
function fragmentedRack(): GameState {
  const s = createNewGame();
  s.rack = [
    { uid: 'x-12', model: 'switch', startU: 12, on: true },
    { uid: 'x-10', model: 'switch', startU: 10, on: true },
    { uid: 'x-9', model: 'switch', startU: 9, on: true },
    { uid: 'x-7', model: 'switch', startU: 7, on: true },
    { uid: 'x-6', model: 'switch', startU: 6, on: true },
    { uid: 'x-4', model: 'switch', startU: 4, on: true },
    { uid: 'x-3', model: 'switch', startU: 3, on: true },
    { uid: 'x-1', model: 'switch', startU: 1, on: true },
  ];
  return s;
}

describe('Placement dans la baie', () => {
  it('refuse un 2U sans emplacement contigu', () => {
    const s = fragmentedRack();
    expect(hasRoomFor(s, 2)).toBe(false);
    expect(hasRoomFor(s, 1)).toBe(true);
    const before = structuredClone(s);
    const r = installDevice(s, s.inventory[0].uid, 2);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/2 U contiguës/);
    expect(s).toEqual(before);
  });

  it('refuse les chevauchements et le dépassement du haut de la baie', () => {
    const s = createNewGame();
    expect(canPlace(s, 11, 2).ok).toBe(false); // U12 occupée par le switch
    expect(canPlace(s, 12, 2).ok).toBe(false); // dépasse U12
    expect(canPlace(s, 0, 2).ok).toBe(false);
    expect(canPlace(s, 10, 2).ok).toBe(true);
    const placed = ok(installDevice(s, s.inventory[0].uid, 5));
    expect(canPlace(placed, 4, 2).ok).toBe(false);
    expect(canPlace(placed, 6, 2).ok).toBe(false);
    expect(canPlace(placed, 7, 2).ok).toBe(true);
  });
});

describe('Achats et brouillons', () => {
  it('fonds insuffisants : même solde, même inventaire, mêmes contrats', () => {
    const s = createNewGame();
    s.money = 50;
    const before = structuredClone(s);
    expect(buyDevice(s, 'nas').ok).toBe(false);
    expect(buyLinkUpgrade(s).ok).toBe(false);
    expect(s).toEqual(before);
  });

  it('essayer puis annuler une prévision ne change rien', () => {
    const s = setupBase();
    const before = structuredClone(s);
    for (const draft of [{ kind: 'link' as const }, { kind: 'backup' as const, slot: SLOT_SAT_20 }, { kind: 'render' as const }]) {
      const r = applyDraft(s, draft);
      expect(r.ok).toBe(true);
      forecast(r.state);
    }
    forecast(s);
    expect(s).toEqual(before);
  });

  it('la prévision du lien montre immédiatement le gain', () => {
    const base = ok(signBackup(setupBase(), SLOT_SAT_20));
    const without = forecast(base);
    const withLink = forecast(ok(buyLinkUpgrade(base)));
    expect(without.contracts.gaming.tournament.status).toBe('lost');
    expect(withLink.contracts.gaming.tournament.status).toBe('won');
    expect(withLink.stats.saturationMinutes).toBe(0);
  });

  it('le NAS est exigé pour signer la sauvegarde', () => {
    let s = createNewGame();
    s = ok(installDevice(s, s.inventory[0].uid, 1));
    expect(signBackup(s, SLOT_SUN_02).ok).toBe(false);
  });
});
