import { describe, expect, it } from 'vitest';
import { GAME_VERSION } from '../src/content/hardware';
import { LOGO_COLORS, LOGO_SHAPES, autoLogo, type Logo } from '../src/content/logos';
import { COMPANIES } from '../src/content/rivals';
import { createGame, logoOf, setIdentity, type GameState, type Result } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { companyLogoSvg, initialOf, rivalLogoSvg } from '../src/ui/common/logoArt';
import { contrast } from './contrast';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const FUSEE: Logo = { shape: 'fusee', color: 'rouge' };
const load = (patch: Record<string, unknown>, version = GAME_VERSION) =>
  validateSave(JSON.parse(JSON.stringify({ ...makeSave({ ...createGame('Zénith'), ...patch, version } as GameState, 1), version })));

describe('logos (lot 54)', () => {
  it('8 formes et 8 couleurs ; le blanc se détache de chaque couleur', () => {
    expect(LOGO_SHAPES).toHaveLength(8);
    expect(LOGO_COLORS).toHaveLength(8);
    for (const c of LOGO_COLORS) expect(contrast(c.hex, '#ffffff'), c.id).toBeGreaterThanOrEqual(3);
  });

  it('logo automatique : stable pour un nom, avec l’initiale, et varié d’un nom à l’autre', () => {
    expect(autoLogo('Zénith')).toEqual(autoLogo('Zénith'));
    const all = ['Atlas', 'Boréal', 'Cobalt', 'Delta', 'Écho', 'Fjord', 'Galet', 'Hélios', 'Iris', 'Jade'].map(autoLogo);
    expect(all.every((l) => l.shape === 'hexagone' || l.shape === 'rond')).toBe(true);
    expect(new Set(all.map((l) => `${l.shape}:${l.color}`)).size).toBeGreaterThan(4);
  });

  it('initiale : accent, chiffre, ponctuation, emoji', () => {
    expect(['écho', '3D Lab', '« Atlas »', '🚀', '&'].map(initialOf)).toEqual(['É', '3', 'A', '🚀', '&']);
    expect(companyLogoSvg({ shape: 'rond', color: 'rouge' }, '<&')).toContain('&lt;');
  });

  it('chaque forme a son dessin et chaque couleur se voit', () => {
    const drawn = LOGO_SHAPES.map((s) => companyLogoSvg({ shape: s.id, color: 'bleu' }, 'Atlas'));
    expect(new Set(drawn).size).toBe(8);
    for (const c of LOGO_COLORS) expect(companyLogoSvg({ shape: 'etoile', color: c.id }, 'Atlas')).toContain(c.hex);
  });

  it('un logo différent par concurrent', () => {
    expect(new Set(COMPANIES.map((c) => rivalLogoSvg(c.id))).size).toBe(COMPANIES.length);
    for (const c of COMPANIES) expect(rivalLogoSvg(c.id)).toMatch(/^<rect width="48" height="48"/);
  });
});

describe('nom et logo de l’entreprise', () => {
  const s = createGame('Zénith');

  it('sans choix, le logo suit le nom', () => {
    expect(s.logo).toBeNull();
    expect(logoOf(s)).toEqual(autoLogo('Zénith'));
    expect(logoOf(ok(setIdentity(s, 'Atlas', null)))).toEqual(autoLogo('Atlas'));
    expect(createGame('Atlas', FUSEE).logo).toEqual(FUSEE);
  });

  it('le journal n’annonce que ce qui change, et c’est gratuit', () => {
    const last = (n: GameState) => n.journal.at(-1)!.text;
    const both = ok(setIdentity(s, 'Atlas', FUSEE));
    expect(both).toMatchObject({ companyName: 'Atlas', logo: FUSEE, cash: s.cash });
    expect(last(both)).toBe('L’entreprise s’appelle désormais Atlas, avec un nouveau logo.');
    expect(last(ok(setIdentity(s, 'Atlas', null)))).toBe('L’entreprise s’appelle désormais Atlas.');
    expect(last(ok(setIdentity(s, 'Zénith', FUSEE)))).toBe('Zénith a un nouveau logo.');
    expect(ok(setIdentity(s, ' Zénith ', null)).journal).toEqual(s.journal);
    expect(s.logo).toBeNull();
  });

  it('refuse une forme ou une couleur inconnue', () => {
    expect(setIdentity(s, 'Zénith', { shape: 'licorne', color: 'rouge' } as unknown as Logo).ok).toBe(false);
    expect(setIdentity(s, 'Zénith', { shape: 'fusee', color: 'fluo' } as unknown as Logo).ok).toBe(false);
  });

  it('sauvegarde : logo gardé, ancienne partie en automatique, valeur inconnue refusée', () => {
    const kept = load({ logo: FUSEE });
    expect(kept.ok && kept.save.world.logo).toEqual(FUSEE);
    const old = load({ logo: undefined }, 21);
    expect(old.ok && old.save.world).toMatchObject({ version: GAME_VERSION, logo: null, companyName: 'Zénith' });
    for (const logo of [undefined, 'rond', {}, { shape: 'licorne', color: 'rouge' }, { shape: 'fusee', color: 'fluo' }]) expect(load({ logo }).ok, JSON.stringify(logo)).toBe(false);
  });
});
