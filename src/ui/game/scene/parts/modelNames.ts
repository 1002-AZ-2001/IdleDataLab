/** Parties des modèles Blender (lots 53 et 55 à 57). Les noms viennent de `tools/blender/modeles.py`. */
export const STATION_PARTS = [
  'plateau', 'pieds', 'caisson', 'dessin', 'labo', 'soudure', 'dalle-scope',
  'ecran-vert', 'ecran-couleur', 'ecran-plat', 'dalle-vert', 'dalle-couleur', 'dalle-plat',
  'tel-cadran', 'tel-touches', 'tel-smartphone', 'dossier',
  'assise', 'buste', 'bras', 'mains', 'tete', 'coiffure-0', 'coiffure-1', 'coiffure-2',
] as const;
export type StationPart = (typeof STATION_PARTS)[number];

/** Objets communs hors des postes de travail (lots 55 et 67), dans le même fichier. */
export const COMMON_PARTS = ['etabli', 'outils', 'voiture-caisse', 'voiture-details', 'fourgonnette'] as const;

/** Personnages des étages (lot 64) : jambes assises sans chaise, puis une jambe, un bras et une main, posés deux fois. */
export const PEOPLE_PARTS = ['jambes', 'jambe', 'bras-long', 'main'] as const;
export type ModelPart = StationPart | (typeof COMMON_PARTS)[number] | (typeof PEOPLE_PARTS)[number];

/** Machines de l'usine et du campus (lot 56), répétées comme les postes ; les dernières lignes viennent avec les achats (lot 59). */
export const MACHINE_PARTS = [
  'tapis', 'tapis-bout', 'robot-socle', 'robot-bras', 'carton',
  'palettes', 'banc-test', 'voyant', 'emballage', 'quai', 'camion',
  'rayonnage', 'poste-manuel', 'machine-pose', 'cabine', 'rayon-bacs', 'petit-train',
  'portique-lecture', 'cellule', 'robot-mobile', 'borne',
] as const;
export type MachinePart = (typeof MACHINE_PARTS)[number];

/** Contenu d'un fichier de pièce ; celui de l'usine a aussi son bâtiment de production. */
export const ROOM_PARTS = ['piece'] as const;
export const FACTORY_PARTS = ['piece', 'production'] as const;
/** Le campus a en plus son propre établi, plus long. */
export const CAMPUS_PARTS = [...FACTORY_PARTS, 'etabli'] as const;
export type RoomPart = (typeof CAMPUS_PARTS)[number];

/** Bâtiment (lots 57, 60 et 61) : une partie par pièce, l'étage et ses façades, la dalle du passage, puis les objets répétés.
 * Un grand chantier a aussi ses murs seuls ; le décor de chantier et le panneau de pause servent à tous. */
export const MAP_PARTS = ['arbre', 'lampadaire', 'banc', 'plante'] as const;
export type MapPart = (typeof MAP_PARTS)[number];
export const ANNEX_PARTS = [
  'bureau-etudes', 'labo-rd', 'centre-design', 'musee', 'boutiques', 'bureaux', 'cafeteria', 'siege',
  'fonderie', 'datacenter', 'labo-ia', 'satellites', 'fondation', 'campus-monumental',
  'fonderie-murs', 'datacenter-murs', 'labo-ia-murs', 'satellites-murs', 'fondation-murs', 'campus-monumental-murs', 'chantier', 'pause',
  'etage', 'facade', 'facade-bas', 'dalle', ...MAP_PARTS,
] as const;
export type AnnexPart = (typeof ANNEX_PARTS)[number];

/** Semi-remorque, port et aéroport (lot 58) ; `conteneur-long` est le même, tourné dans le sens de la péniche. */
export const TRANSPORT_PARTS = ['semi', 'conteneur', 'conteneur-long', 'peniche', 'portique', 'avion', 'mat'] as const;
export type TransportPart = (typeof TRANSPORT_PARTS)[number];
