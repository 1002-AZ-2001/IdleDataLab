/**
 * Texture d'une affiche du mur (lot 15) : dessin du produit (PreviewArt, déjà rendu par React) et note, en SVG.
 * Rendu en `data:` URL (autorisée par la CSP `img-src 'self' data:`), jamais en `blob:`.
 */

/** Taille de l'affiche en pixels SVG (même rapport que la zone claire du cadre 3D : 1,14 × 1). */
export const POSTER_W = 228;
export const POSTER_H = 200;

/** `art` : contenu SVG du dessin dans le repère 160 × 120 de PreviewArt. */
export function posterSvg(art: string, score: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${POSTER_W}" height="${POSTER_H}" viewBox="0 0 ${POSTER_W} ${POSTER_H}">` +
    `<rect width="${POSTER_W}" height="${POSTER_H}" fill="#fdf6e3"/>` +
    `<g transform="translate(14 8) scale(1.25)">${art}</g>` +
    `<text x="${POSTER_W / 2}" y="${POSTER_H - 16}" font-family="sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="#2b2a33">${score}/10</text>` +
    `</svg>`
  );
}

export function posterDataUrl(art: string, score: number): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(posterSvg(art, score))}`;
}
