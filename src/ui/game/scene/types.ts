/** Types partagés entre la scène 3D et l'écran de jeu. */
export type GarageTarget = 'desk' | 'bench' | 'wall';

export interface Bubble {
  key: string;
  /** 0 = fondateur, puis employés dans l'ordre de l'équipe. */
  seat: number;
  kind: 'tech' | 'design' | 'research';
  /** Décalage horizontal (px) et retard (fraction de semaine). */
  dx: number;
  delay: number;
}
