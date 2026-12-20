import { expect, it } from 'vitest';
import { acceptContract, contractOffers, createGame, firstProjectPending, startProduct, tick, type GameState, type Result } from '../src/game/engine';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

it('attend le premier projet avant de faire passer le temps', () => {
  const s = createGame();
  expect(firstProjectPending(s)).toBe(true);
  expect(firstProjectPending(ok(startProduct(s, 'calc', 'bureau', 'Atlas')))).toBe(false);
});

it('compte un contrat accepté comme premier projet, pas une simple offre', () => {
  let s = createGame();
  for (let i = 0; i < 20 && contractOffers(s).length === 0; i++) s = ok(tick(s));
  const offer = contractOffers(s)[0];
  expect(offer).toBeDefined();
  expect(firstProjectPending(s)).toBe(true);
  expect(firstProjectPending(ok(acceptContract(s, offer.id)))).toBe(false);
});
