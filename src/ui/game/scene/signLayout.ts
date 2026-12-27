import type { Layout } from './sceneModel';

/** Hauteur en pixels du modèle ; logo, marge et taille du texte en cases. */
export const SIGN = { h: 42, logo: 0.54, pad: 0.1, font: 0.4 };

/** Agrandissement de l'enseigne dans les grands lieux, vus de plus loin, et largeur permise avant agrandissement. */
export function signRoom(L: Layout): { scale: number; max: number } {
  return L.line ? { scale: 1.6, max: (L.w - 4) / 1.6 } : { scale: 1, max: L.w - 1 };
}

/** Largeur du panneau et taille du texte ; `text` : largeur du nom pour une taille de 1. */
export function signLayout(text: number, max: number): { w: number; font: number } {
  const fixed = SIGN.logo + SIGN.pad * 4;
  const font = Math.min(SIGN.font, (max - fixed) / text);
  return { w: Math.min(max, fixed + text * font), font };
}
