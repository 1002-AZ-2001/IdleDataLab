/** Parties des modèles Blender (lots 53, 55 et 56). Les noms viennent de `tools/blender/modeles.py`. */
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

/** Machines de l'usine et du campus (lot 56), répétées comme les postes. */
export const MACHINE_PARTS = [
  'tapis', 'tapis-bout', 'robot-socle', 'robot-bras', 'carton',
  'palettes', 'banc-test', 'voyant', 'emballage', 'quai', 'camion',
] as const;
export type MachinePart = (typeof MACHINE_PARTS)[number];

/** Contenu d'un fichier de pièce ; celui de l'usine a aussi son bâtiment de production. */
export const ROOM_PARTS = ['piece'] as const;
export const FACTORY_PARTS = ['piece', 'production'] as const;
/** Le campus a en plus son propre établi, plus long. */
export const CAMPUS_PARTS = [...FACTORY_PARTS, 'etabli'] as const;
export type RoomPart = (typeof CAMPUS_PARTS)[number];
