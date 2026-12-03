/**
 * Formats d'affichage du mode Carrière (nombres compacts en français).
 * Espace insécable (\u00a0) entre le nombre et l'unité : « 12 € » ne se coupe jamais en fin de ligne.
 */
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 2 });
const eur2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const int = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function money(x: number): string {
  const v = Math.max(0, x);
  if (v < 1000) return `${eur2.format(Math.floor(v * 100) / 100)}\u00a0€`;
  if (v < 1e6) return `${int.format(Math.floor(v))}\u00a0€`;
  return `${compact.format(v)}\u00a0€`;
}

export function rate(x: number): string {
  if (x < 10) return `${eur1.format(x)}\u00a0€/s`;
  if (x < 1e6) return `${int.format(x)}\u00a0€/s`;
  return `${compact.format(x)}\u00a0€/s`;
}

export function count(x: number): string {
  return x < 1e6 ? int.format(x) : compact.format(x);
}

export function watts(x: number): string {
  if (x < 1000) return `${int.format(x)}\u00a0W`;
  if (x < 1e6) return `${eur1.format(x / 1000)}\u00a0kW`;
  return `${eur1.format(x / 1e6)}\u00a0MW`;
}

export function bandwidth(mbps: number): string {
  if (mbps < 1000) return `${int.format(mbps)}\u00a0Mbit/s`;
  if (mbps < 1e6) return `${eur1.format(mbps / 1000)}\u00a0Gbit/s`;
  return `${eur1.format(mbps / 1e6)}\u00a0Tbit/s`;
}

export function percent(fraction: number): string {
  return `${int.format(Math.round(fraction * 100))}\u00a0%`;
}

export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s}\u00a0s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}\u00a0min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}` : `${h}\u00a0h`;
}

/** Accord en nombre à la française : 0 et 1 au singulier (« 1 baie », « 2 baies »). */
export function plural(n: number, one: string, many: string): string {
  return `${count(n)}\u00a0${Math.abs(n) < 2 ? one : many}`;
}
