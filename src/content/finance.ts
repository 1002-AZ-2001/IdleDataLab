/**
 * Introduction en bourse (lot 40) : valeurs de départ, réglées au robot.
 * Montants en centimes ; cours en centièmes de point (10 000 = 100 points).
 */
import { SCALE } from './hardware';

export const BOURSE = {
  /** Année d'ouverture (lot 42), repère : Apple entre en bourse le 12 décembre 1980. */
  year: 1980,
  /** Chiffre d'affaires minimum sur 48 semaines pour entrer en bourse. */
  minRevenue: 500_000_000 * SCALE,
  /** Capitalisation = multiple × chiffre d'affaires × cours / 100. */
  multiple: 3,
  /** Part du capital vendue à l'entrée, puis à chaque levée (en %). */
  ipoShare: 25,
  raiseShare: 10,
  /** Années entre deux levées. */
  raiseEvery: 2,
  /** Part minimale détenue (en %). */
  minStake: 51,
  /** Croissance annuelle attendue par les actionnaires. */
  growth: 0.1,
  /** Objectif atteint : cours × (1 + gain × (croissance − attendu)), borné. */
  gain: 2,
  maxRise: 1.6,
  /** Objectif raté : cours × missPrice, fans × (1 − missFans). */
  missPrice: 0.8,
  missFans: 0.05,
  /** Prime payée sur le cours pour racheter ses actions. */
  buybackPremium: 0.2,
  startPrice: 10_000,
};
