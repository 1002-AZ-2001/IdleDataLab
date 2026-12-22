import { expect, it } from 'vitest';
import { LOCATIONS } from '../src/content/hardware';
import { GUIDE_STEPS } from '../src/content/guide';
import { createGame, startProduct, type GameState, type ProductStatus, type Result } from '../src/game/engine';
import { guideDone, guidePulse, guideProgress } from '../src/game/guide';

function ok(r: Result): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** Partie neuve avec un vrai produit, au statut voulu. */
function withProduct(status: ProductStatus): GameState {
  const g = createGame();
  const s = ok(startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas'));
  return { ...s, products: s.products.map((p) => ({ ...p, status })) };
}

function withContract(s: GameState, status: 'active' | 'done'): GameState {
  return { ...s, contracts: s.contracts.map((c, i) => (i === 0 ? { ...c, status } : c)) };
}

const atelier = LOCATIONS.find((l) => l.id === 'atelier')!;

it('liste 8 étapes dans l’ordre du guide', () => {
  expect(GUIDE_STEPS.map((x) => x.id)).toEqual(['produit', 'composants', 'esthetique', 'sortie', 'contrat', 'recherche', 'atelier', 'employe']);
});

it('partie neuve : 0/8, étape produit, pulse produit', () => {
  const s = createGame();
  const g = guideProgress(s);
  expect(g).toMatchObject({ done: 0, total: 8, waiting: null });
  expect(g.current?.id).toBe('produit');
  expect(guidePulse(s)).toBe('produit');
});

it('suit le produit étape par étape', () => {
  expect(guideProgress(withProduct('needHardware')).current?.id).toBe('composants');
  expect(guideProgress(withProduct('needStyle')).current?.id).toBe('esthetique');
  expect(guideProgress(withProduct('finitions')).current?.id).toBe('sortie');
  expect(guideProgress(withProduct('market')).current?.id).toBe('contrat');
  expect(guideProgress(withProduct('retired')).current?.id).toBe('contrat');
});

it('ordre libre : un contrat accepté avant le produit est coché', () => {
  const s = withContract(createGame(), 'active');
  expect(guideDone(s).contrat).toBe(true);
  const g = guideProgress(s);
  expect(g.current?.id).toBe('produit');
  expect(g.done).toBe(1);
});

it('attend l’atelier sans pulse', () => {
  const s = { ...withContract(withProduct('market'), 'done'), researched: ['x'] };
  const g = guideProgress(s);
  expect(g.current?.id).toBe('atelier');
  expect(g.waiting).toMatch(/fans|€/);
  expect(guidePulse(s)).toBeNull();
});

it('atelier ouvert : pulse atelier', () => {
  const base = { ...withContract(withProduct('market'), 'done'), researched: ['x'] };
  const s = { ...base, cash: atelier.price + 1, fans: atelier.fans + 1 };
  expect(guideProgress(s).waiting).toBeNull();
  expect(guidePulse(s)).toBe('atelier');
});

it('partie finie : rien à montrer', () => {
  const s: GameState = { ...withContract(withProduct('market'), 'done'), researched: ['x'], location: 'atelier', hires: 1, staff: [] };
  const g = guideProgress(s);
  expect(g.current).toBeNull();
  expect(g.done).toBe(8);
  expect(guidePulse(s)).toBeNull();
});

it('partie avancée : plus de guide à l’usine, même sans contrat signé', () => {
  const s: GameState = { ...withProduct('market'), location: 'usine' };
  expect(guideDone(s).contrat).toBe(false);
  expect(guideProgress(s).current).toBeNull();
  expect(guidePulse(s)).toBeNull();
  expect(guideProgress({ ...s, location: 'atelier' }).current?.id).toBe('contrat');
});
