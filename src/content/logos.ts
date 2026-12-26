/** Logo de l'entreprise du joueur (lot 54) : une forme et une couleur au choix, ou un logo tiré du nom. */
export const LOGO_SHAPES = [
  { id: 'hexagone', label: 'Hexagone' },
  { id: 'rond', label: 'Rond' },
  { id: 'eclair', label: 'Éclair' },
  { id: 'etoile', label: 'Étoile' },
  { id: 'puce', label: 'Puce' },
  { id: 'fusee', label: 'Fusée' },
  { id: 'onde', label: 'Onde' },
  { id: 'montagne', label: 'Montagne' },
] as const;

export const LOGO_COLORS = [
  { id: 'canard', label: 'Bleu canard', hex: '#2a7478' },
  { id: 'bleu', label: 'Bleu', hex: '#2f6fb3' },
  { id: 'violet', label: 'Violet', hex: '#7a4fc4' },
  { id: 'rouge', label: 'Rouge', hex: '#c4433a' },
  { id: 'orange', label: 'Orange', hex: '#c9661c' },
  { id: 'vert', label: 'Vert', hex: '#2f8f4e' },
  { id: 'ardoise', label: 'Ardoise', hex: '#46617f' },
  { id: 'noir', label: 'Noir', hex: '#2b2a33' },
] as const;

export type LogoShape = (typeof LOGO_SHAPES)[number]['id'];
export type LogoColor = (typeof LOGO_COLORS)[number]['id'];
export interface Logo {
  shape: LogoShape;
  color: LogoColor;
}

export const isLogo = (l: Logo) => LOGO_SHAPES.some((s) => s.id === l.shape) && LOGO_COLORS.some((c) => c.id === l.color);

/** Logo proposé d'office : l'initiale, avec un cadre et une couleur toujours identiques pour un même nom. */
export function autoLogo(name: string): Logo {
  const n = [...name].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7);
  return { shape: LOGO_SHAPES[n % 2].id, color: LOGO_COLORS[(n >>> 1) % LOGO_COLORS.length].id };
}
