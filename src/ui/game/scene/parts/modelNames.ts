/** Parties des modèles Blender (lot 53). Les noms viennent de `tools/blender/modeles.py`. */
export const STATION_PARTS = [
  'plateau', 'pieds', 'caisson', 'dessin', 'labo', 'soudure', 'dalle-scope',
  'ecran-vert', 'ecran-couleur', 'ecran-plat', 'dalle-vert', 'dalle-couleur', 'dalle-plat',
  'tel-cadran', 'tel-touches', 'tel-smartphone', 'dossier',
  'assise', 'buste', 'bras', 'mains', 'tete', 'coiffure-0', 'coiffure-1', 'coiffure-2',
] as const;
export type StationPart = (typeof STATION_PARTS)[number];

export const ATELIER_PARTS = ['piece', 'etabli', 'outils'] as const;
export type AtelierPart = (typeof ATELIER_PARTS)[number];
