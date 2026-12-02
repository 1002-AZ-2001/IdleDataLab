import { ENERGY } from '../../content/career';

/** Heure de jeu « 14:05 » pour un instant de carrière (une minute de jeu = une seconde réelle). */
export function gameClock(t: number): string {
  const minutes = Math.floor(t / ENERGY.secondsPerHour * 60 + ENERGY.startHour * 60 + 1e-9);
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Heure de la journée en nombre décimal (ex. 14,08), pour l'éclairage de la scène. */
export function dayHours(t: number): number {
  return (t / ENERGY.secondsPerHour + ENERGY.startHour) % 24;
}
