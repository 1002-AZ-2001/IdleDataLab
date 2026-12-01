import { DAY_NAMES, START_MINUTE_OF_DAY, type DayIndex } from '../content/scenario';

/** Index du jour (0 = vendredi) pour un instant de jeu. */
export function dayIndexOf(t: number): DayIndex {
  const d = Math.floor((t + START_MINUTE_OF_DAY) / 1440);
  return Math.max(0, Math.min(3, d)) as DayIndex;
}

/** Minute depuis minuit pour un instant de jeu. */
export function minuteOfDay(t: number): number {
  const m = (t + START_MINUTE_OF_DAY) % 1440;
  return m < 0 ? m + 1440 : m;
}

export function hourOfDay(t: number): number {
  return Math.floor(minuteOfDay(t) / 60);
}

/** Début (minutes de jeu) du jour donné à minuit. Peut être négatif pour vendredi. */
export function dayStart(day: DayIndex): number {
  return day * 1440 - START_MINUTE_OF_DAY;
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

/** « 20:00 » */
export function formatClock(t: number): string {
  const m = Math.floor(minuteOfDay(t) + 1e-9);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** « 04 h » ou « 04 h 30 » */
export function formatHour(t: number): string {
  const m = Math.floor(minuteOfDay(t) + 1e-9);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm === 0 ? `${pad(h)} h` : `${pad(h)} h ${pad(mm)}`;
}

/** « samedi 20:00 » */
export function formatGameTime(t: number): string {
  return `${DAY_NAMES[dayIndexOf(t)]} ${formatClock(t)}`;
}

/** « Samedi 20:00 » */
export function formatGameTimeCap(t: number): string {
  const s = formatGameTime(t);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Durée en minutes de jeu → « 2 h 05 » / « 45 min ». */
export function formatDuration(min: number): string {
  const total = Math.round(min);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${pad(m)}`;
}
