import { expect, it } from 'vitest';
import { LOCATIONS, WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, locationDef, moveLock, type GameState } from '../src/game/engine';

const campus = () => LOCATIONS.find((l) => l.id === 'campus')!;
const at = (year: number): GameState => ({ ...createGame(), week: (year - 1970) * WEEKS_PER_YEAR + 1, location: 'usine', cash: campus().price, fans: campus().fans });

it('ouvre le campus en 1995, avec le prix et un seuil de fans bas', () => {
  expect(campus().year).toBe(1995);
  expect(campus().fans).toBeLessThanOrEqual(5_000_000);
  expect(moveLock(at(1994), campus())).toMatch(/1995/);
  expect(moveLock(at(1995), campus())).toBeNull();
  expect(moveLock({ ...at(1995), cash: 0 }, campus())).toMatch(/Il manque/);
  expect(locationDef('usine').year).toBeUndefined();
});
