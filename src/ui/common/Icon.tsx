/**
 * Icônes de l'interface : tracés SVG dessinés pour IdleDataLab (24 × 24, trait de 1,75).
 * Décoratives : le texte voisin ou l'aria-label du bouton porte le sens.
 */
import type { CSSProperties } from 'react';

const PATHS = {
  // Indicateurs
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  network: 'M10 3h4v4h-4z M3 17h4v4H3z M17 17h4v4h-4z M12 7v4 M5 17v-3h14v3',
  snow: 'M12 3v18 M4.2 7.5l15.6 9 M19.8 7.5l-15.6 9 M9.5 4.5L12 6l2.5-1.5 M9.5 19.5L12 18l2.5 1.5',
  building: 'M4 21V7l8-4 8 4v14 M9 21v-5h6v5 M3 21h18 M9 9h.01 M15 9h.01 M9 12.5h.01 M15 12.5h.01',
  // Onglets
  server: 'M4 4h16v7H4z M4 13h16v7H4z M7.5 7.5h.01 M7.5 16.5h.01 M11 7.5h6 M11 16.5h6',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  plug: 'M9 2v5 M15 2v5 M6 7h12v4a6 6 0 0 1-12 0z M12 17v5',
  users: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.6a3.5 3.5 0 0 1 0 6.8 M21.5 20a6.5 6.5 0 0 0-4-6',
  briefcase: 'M3 7h18v13H3z M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2 M3 13h18',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8 21h8 M10 17h4v4h-4z',
  chart: 'M4 4v16h16 M8 16v-4 M12 16V8 M16 16v-6',
  sliders: 'M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M16 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M10 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  // Matériel et infrastructure
  box: 'M6 9h12v10H6z M6 9l2-3h8l2 3 M9 13h.01 M12 13h3',
  disk: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  gpu: 'M2.5 6h19v11h-19z M8.5 14.75a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5z M16.5 14.75a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5z M5 17v3 M9 17v3 M2.5 6V4',
  blade: 'M3 3h18v18H3z M7.5 3v18 M12 3v18 M16.5 3v18',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9 M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9',
  rack: 'M5 2h14v20H5z M9 6h6 M9 10h6 M9 14h6 M9 18h6',
  battery: 'M3 7h15.5v10H3z M21.5 10.5v3 M6.5 10v4 M10 10v4 M13.5 10v4',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  // En-tête et commandes
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  sound: 'M4 9v6h4l5 4V5L8 9z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9v6h4l5 4V5L8 9z M17 9l5 6 M22 9l-5 6',
  flag: 'M5 21V4 M5 4h11l-2 4 2 4H5',
  chevronUp: 'M6 15l6-6 6 6',
  chevronDown: 'M6 9l6 6 6-6',
  // Mode Tycoon
  home: 'M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-6h4v6',
  calendar: 'M4 5h16v15H4z M4 10h16 M8 3v4 M16 3v4',
  forward: 'M5 5l7 7-7 7 M13 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 3l9.5 17h-19z M12 10v4.5 M12 17.5h.01',
  folder: 'M3 6h6l2 2.5h10V19H3z',
  list: 'M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 8.5h.01',
  test: 'M9 3h6 M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3 M7.5 15h9',
  play: 'M7 4.5l12 7.5-12 7.5z',
  pause: 'M7 4.5h3.5v15H7z M13.5 4.5H17v15h-3.5z',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  // Composants (lot 8)
  cpu: 'M7 7h10v10H7z M10 10h4v4h-4z M9.5 3v4 M14.5 3v4 M9.5 17v4 M14.5 17v4 M3 9.5h4 M3 14.5h4 M17 9.5h4 M17 14.5h4',
  ram: 'M2.5 8h19v7.5h-19z M6 10.5h2.5v2.5H6z M10.75 10.5h2.5v2.5h-2.5z M15.5 10.5H18v2.5h-2.5z M5 15.5V18 M9 15.5V18 M15 15.5V18 M19 15.5V18',
  board: 'M3.5 3.5h17v17h-17z M7 7h5.5v5.5H7z M15.5 7h2 M15.5 10.5h2 M7 16.5h10.5 M3.5 12H6 M18 14h2.5',
  storage: 'M4 4h16v16H4z M4 15h16 M7.5 17.5h.01 M11 17.5h5 M12 12a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5z M12 8.75h.01',
  speaker: 'M6 3h12v18H6z M12 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M12 7h.01',
  power: 'M12 3v8 M7.2 6.4a7.5 7.5 0 1 0 9.6 0',
  screen: 'M3 4h18v12.5H3z M8.5 20.5h7 M12 16.5v4',
  port: 'M12 3v13 M9.5 5.5L12 3l2.5 2.5 M12 13l-4-2.5V8 M12 10.5l4-2V6.5 M6.75 6.5h2.5V8h-2.5z M14.75 5h2.5v1.5h-2.5z M12 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1 M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  pencil: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.8 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z M7.5 11.5h.01 M9.5 7.5h.01 M14.5 7.5h.01',
  // Architectures (lot 4)
  megaphone: 'M3 10h4l10-5v14L7 14H3z M7 14l1.5 6h3L10 15 M20 10v4',
  calc: 'M6 3h12v18H6z M8.5 5.5h7v3h-7z M9 12h.01 M12 12h.01 M15 12h.01 M9 15h.01 M12 15h.01 M15 15h.01 M9 18h.01 M12 18h.01 M15 18h.01',
  laptop: 'M5 5h14v10H5z M2.5 19h19l-2-4h-15z',
  phone: 'M7.5 2.5h9v19h-9z M11 18.5h2',
  // Lot 18
  handheld: 'M6 2.5h12v19H6z M8.5 5h7v6h-7z M9.5 15h3 M11 13.5v3 M15.5 14.5h.01 M14.5 16.5h.01',
  camera: 'M3 7h4l2-2.5h6L17 7h4v12H3z M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  player: 'M7 2.5h10v19H7z M9 5h6v5H9z M12 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  tablet: 'M4 3h16v18H4z M11 18.5h2',
  watch: 'M8.5 2.5h7l.5 4 M8.5 21.5h7l.5-4 M6.5 6.5h11v11h-11z M12 9.5V12l1.5 1.5',
  vr: 'M3 8h18v8h-6l-1.5-2h-3L9 16H3z M3 11H1.5 M21 11h1.5',
} as const;

export type IconName = keyof typeof PATHS;

/** Teinte d'une famille (jeton CSS --fam-<id>) pour une pastille `.g-fam` ou un élément teinté. */
export const famStyle = (id: string) => ({ ['--fam' as string]: `var(--fam-${id})` }) as CSSProperties;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
