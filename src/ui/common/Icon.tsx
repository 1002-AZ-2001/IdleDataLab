/**
 * Icônes de l'interface (24 × 24) : dessins en couleur (`iconArt`) et signes de commande au trait (`iconLines`).
 * Décoratives : le texte voisin ou l'aria-label du bouton porte le sens.
 */
import type { CSSProperties } from 'react';
import { ICON_ART } from './iconArt';
import { LINES } from './iconLines';

export type IconName = keyof typeof ICON_ART | keyof typeof LINES;

/** Teinte d'une famille (jeton CSS --fam-<id>) pour une pastille `.g-fam` ou un élément teinté. */
export const famStyle = (id: string) => ({ ['--fam' as string]: `var(--fam-${id})` }) as CSSProperties;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const box = { className: className ? `icon ${className}` : 'icon', width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false };
  if (name in ICON_ART) return <svg {...box}>{ICON_ART[name as keyof typeof ICON_ART].art}</svg>;
  return (
    <svg {...box} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={LINES[name as keyof typeof LINES]} />
    </svg>
  );
}
