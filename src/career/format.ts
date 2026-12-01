/** Formats d'affichage du mode Carrière (nombres compacts en français). */
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 2 });
const eur2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const int = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function money(x: number): string {
  const v = Math.max(0, x);
  if (v < 1000) return `${eur2.format(Math.floor(v * 100) / 100)} €`;
  if (v < 1e6) return `${int.format(Math.floor(v))} €`;
  return `${compact.format(v)} €`;
}

export function rate(x: number): string {
  if (x < 10) return `${eur1.format(x)} €/s`;
  if (x < 1e6) return `${int.format(x)} €/s`;
  return `${compact.format(x)} €/s`;
}

export function count(x: number): string {
  return x < 1e6 ? int.format(x) : compact.format(x);
}

export function watts(x: number): string {
  if (x < 1000) return `${int.format(x)} W`;
  if (x < 1e6) return `${eur1.format(x / 1000)} kW`;
  return `${eur1.format(x / 1e6)} MW`;
}

export function bandwidth(mbps: number): string {
  if (mbps < 1000) return `${int.format(mbps)} Mbit/s`;
  if (mbps < 1e6) return `${eur1.format(mbps / 1000)} Gbit/s`;
  return `${eur1.format(mbps / 1e6)} Tbit/s`;
}

export function percent(fraction: number): string {
  return `${int.format(Math.round(fraction * 100))} %`;
}

export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${h} h`;
}
