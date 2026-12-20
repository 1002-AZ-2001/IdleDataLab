import { expect, it } from 'vitest';
import { eur, hudEur, shortEur } from '../src/game/engine';

it('affiche la trésorerie sans centimes, abrégée au-delà de 10 M€', () => {
  expect(hudEur(105_000_000)).toBe(eur(105_000_000));
  expect(hudEur(123_456)).toBe(eur(123_500));
  expect(hudEur(-123_456)).toBe(eur(-123_500));
  expect(hudEur(999_999_999)).toBe(eur(1_000_000_000));
  expect(hudEur(1_000_000_000)).toBe(shortEur(1_000_000_000));
  expect(hudEur(1_680_257_891_746)).toBe(shortEur(1_680_257_891_746));
  expect(hudEur(-2_000_000_000)).toBe(shortEur(-2_000_000_000));
  expect(hudEur(1_680_257_891_746)).not.toContain(',46');
});
