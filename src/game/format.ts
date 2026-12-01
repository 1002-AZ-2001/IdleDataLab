const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Arrondi monétaire au centime (affichage et liquidation uniquement). */
export function roundCents(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

export function formatEur(x: number): string {
  const v = roundCents(x);
  return eur.format(Object.is(v, -0) ? 0 : v);
}

export function formatSignedEur(x: number): string {
  const v = roundCents(x);
  return (v > 0 ? '+' : '') + formatEur(v);
}

export function formatMbps(x: number): string {
  return `${int.format(Math.round(x))} Mbit/s`;
}

export function formatInt(x: number): string {
  return int.format(Math.round(x));
}

export function formatDec(x: number): string {
  return dec1.format(x);
}

export function formatPercent(fraction: number): string {
  return `${dec1.format(Math.floor(fraction * 1000 + 1e-6) / 10)} %`;
}
