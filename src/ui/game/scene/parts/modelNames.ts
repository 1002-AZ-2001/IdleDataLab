/** Parties des modèles Blender (lots 53 et 55). Les noms viennent de `tools/blender/modeles.py`. */
export const STATION_PARTS = [
  'plateau', 'pieds', 'caisson', 'dessin', 'labo', 'soudure', 'dalle-scope',
  'ecran-vert', 'ecran-couleur', 'ecran-plat', 'dalle-vert', 'dalle-couleur', 'dalle-plat',
  'tel-cadran', 'tel-touches', 'tel-smartphone', 'dossier',
  'assise', 'buste', 'bras', 'mains', 'tete', 'coiffure-0', 'coiffure-1', 'coiffure-2',
] as const;
export type StationPart = (typeof STATION_PARTS)[number];

/** Objets communs hors des postes de travail (lot 55), dans le même fichier. */
export const COMMON_PARTS = ['etabli', 'outils', 'voiture-caisse', 'voiture-details'] as const;
export type ModelPart = StationPart | (typeof COMMON_PARTS)[number];

/** Contenu de chaque fichier de pièce. */
export const ROOM_PARTS = ['piece'] as const;
export type RoomPart = (typeof ROOM_PARTS)[number];
