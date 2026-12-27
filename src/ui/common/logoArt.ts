/**
 * Dessins des logos (lot 54), en texte SVG de 48 × 48 : le même dessin sert aux menus et aux textures 3D.
 * Les logos des concurrents sont originaux : ni le dessin ni les couleurs d'une vraie marque.
 */
import { LOGO_COLORS, type Logo, type LogoShape } from '../../content/logos';

const card = (color: string) => `<rect width="48" height="48" rx="11" fill="${color}"/>`;
const line = (d: string, color: string, width = 3.5) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const GOLD = '#f5bd3f';
const CREAM = '#fdf3dc';

/** Première lettre ou premier chiffre du nom ; à défaut son premier signe. */
export function initialOf(name: string): string {
  return (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? [...name.trim()][0] ?? '?').toUpperCase();
}
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const letter = (name: string, color: string, size: number) =>
  `<text x="24" y="${24 + size * 0.36}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${size}" fill="${color}">${escape(initialOf(name))}</text>`;

const SHAPES: Record<LogoShape, (color: string, name: string) => string> = {
  hexagone: (c, name) => `<path d="M24 6.5l15.2 8.75v17.5L24 41.5 8.8 32.75v-17.5z" fill="#fff"/>${letter(name, c, 21)}`,
  rond: (c, name) => `<circle cx="24" cy="24" r="16.5" fill="#fff"/>${letter(name, c, 22)}`,
  eclair: () => `<path d="M28 5L11 27h11l-3 16 18-23H26z" fill="${GOLD}"/>`,
  etoile: () => '<path d="M24 5.5l5.5 13 13 5.5-13 5.5-5.5 13-5.5-13-13-5.5 13-5.5z" fill="#fff"/>',
  puce: (c) =>
    `${line('M17 8v32M24 8v32M31 8v32M8 17h32M8 24h32M8 31h32', GOLD, 2.6)}<rect x="12.5" y="12.5" width="23" height="23" rx="4" fill="#fff"/><rect x="19" y="19" width="10" height="10" rx="2" fill="${c}"/>`,
  fusee: (c) =>
    `<path d="M17 25l-7 8 1.5 5 8-4zM31 25l7 8-1.5 5-8-4z" fill="${GOLD}"/><path d="M24 5c6.5 5 9 11 9 17.5 0 5-1.5 9-3 12.5H18c-1.5-3.5-3-7.5-3-12.5C15 16 17.5 10 24 5z" fill="#fff"/><circle cx="24" cy="20" r="4.2" fill="${c}"/><path d="M20 37h8l-4 7z" fill="${GOLD}"/>`,
  onde: () => `${line('M8 18c5.3-8 10.7-8 16 0s10.7 8 16 0', '#fff', 4)}${line('M8 31c5.3-8 10.7-8 16 0s10.7 8 16 0', GOLD, 4)}`,
  montagne: (c) => `<circle cx="35" cy="14" r="4.5" fill="${GOLD}"/><path d="M5 38l14.5-25L34 38z" fill="#fff"/><path d="M24 38l8.5-13.5L43 38z" fill="#fff" stroke="${c}" stroke-width="1.5"/><path d="M19.5 13l4.3 7.4-2.6 2-2-2-2.2 2-1.9-1.8z" fill="${GOLD}"/>`,
};

export function companyLogoSvg(logo: Logo, name: string): string {
  const { hex } = LOGO_COLORS.find((c) => c.id === logo.color)!;
  return card(hex) + SHAPES[logo.shape](hex, name);
}

const RIVALS: Record<string, string> = {
  // Carte perforée.
  ibn: `${card('#6a3560')}<path d="M8 17l5-5h27v24H8z" fill="${CREAM}"/><path d="M15 17v4M20 24v4M25 17v4M30 24v4M35 17v4M15 28v4M25 28v4M35 28v4" stroke="#6a3560" stroke-width="2.6"/>`,
  // Étoile de shérif.
  texas: `${card('#7a4a2a')}<path d="M24 7l4.7 10.5 11.3 1.2-8.4 7.7 2.3 11.3L24 32l-9.9 5.7 2.3-11.3L8 18.7l11.3-1.2z" fill="${GOLD}"/><circle cx="24" cy="23.5" r="4.5" fill="#7a4a2a"/>`,
  // Un « A » posé sur une balle.
  atarix: `${card('#2b2a33')}<path d="M10 38L24 9l14 29h-8l-6-13.5L18 38z" fill="#f2703a"/><circle cx="24" cy="36" r="3.7" fill="${GOLD}"/>`,
  // Fenêtre dans un mur de briques.
  microdur: `${card('#b0542f')}<path d="M0 12h13M35 12h13M0 24h13M35 24h13M0 36h13M35 36h13M6 0v12M40 12v12M7 24v12M41 36v12M24 0v8" stroke="#8c3f20" stroke-width="2"/><path d="M13 40V19a11 11 0 0 1 22 0v21z" fill="${CREAM}"/><path d="M16 37V19.5a8 8 0 0 1 16 0V37z" fill="#5fb3c4"/><path d="M24 11.5V37M16 25h16" stroke="${CREAM}" stroke-width="2.6"/>`,
  // Pomme entière, qui te regarde.
  pomme: `${card('#f0b23a')}<circle cx="18.5" cy="28" r="11" fill="#c4433a"/><circle cx="29.5" cy="28" r="11" fill="#c4433a"/><path d="M24 19c0-5 1.5-8 4.5-10.5" fill="none" stroke="#6b3f22" stroke-width="2.8" stroke-linecap="round"/><path d="M28.5 13c3.5-4.5 8.5-4 11-2-2.5 4-7.5 4.5-11 2z" fill="#2f8f4e"/><circle cx="19.5" cy="27" r="2.3" fill="#fff"/><circle cx="28.5" cy="27" r="2.3" fill="#fff"/><path d="M21 33c2 1.5 4 1.5 6 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  // Trait de craie sur un tableau.
  craie: `${card('#2f5d4a')}${line('M9 34c4-16 9-21 12-13s6 9 14-9', '#fff', 3.6)}<rect x="28" y="32" width="13" height="5.5" rx="2.2" fill="${GOLD}" transform="rotate(-25 34 34)"/>`,
  // Petite valise.
  compac: `${card('#4f7a1f')}${line('M18 16v-4h12v4', CREAM, 3)}<rect x="8" y="16" width="32" height="21" rx="4" fill="${CREAM}"/><path d="M8 25h32" stroke="#4f7a1f" stroke-width="2.4"/><rect x="20.5" y="22" width="7" height="6" rx="1.5" fill="#c9661c"/>`,
  // Croix de manette.
  nintendou: `${card('#7a4fc4')}<path d="M18.5 9h11v9.5H39v11h-9.5V39h-11v-9.5H9v-11h9.5z" fill="#fff"/><circle cx="24" cy="24" r="4" fill="${GOLD}"/>`,
  // Barres de son.
  sonix: `${card('#173a5e')}${line('M9.5 21v6M16.75 15v18M24 9v30M31.25 15v18M38.5 21v6', '#59d0e0', 4)}`,
  // Note de musique.
  samsong: `${card('#a03274')}<ellipse cx="17" cy="34" rx="6.5" ry="5" fill="#fff" transform="rotate(-18 17 34)"/><path d="M20.5 33V9.5c3 6 11 6 12.5 14.5-3-3.5-6-4.5-9-4.5V33z" fill="#fff"/><circle cx="35" cy="34" r="3" fill="${GOLD}"/>`,
  // Casque aux grands yeux.
  oculeux: `${card('#20303a')}<rect x="6.5" y="14" width="35" height="20" rx="9" fill="#e8eef2"/><circle cx="17" cy="24" r="5.5" fill="#2a8f84"/><circle cx="31" cy="24" r="5.5" fill="#2a8f84"/><circle cx="18.7" cy="22.3" r="1.7" fill="#fff"/><circle cx="32.7" cy="22.3" r="1.7" fill="#fff"/>`,
  // Bol de nouilles fumant.
  xiaomiam: `${card('#e2762b')}${line('M18 9c-3 3 3 5 0 8M30 9c-3 3 3 5 0 8', CREAM, 2.8)}<path d="M8 22h32c0 9-6 16-16 16S8 31 8 22z" fill="${CREAM}"/><path d="M12 26c4 3.5 8 3.5 12 0s8-3.5 12 0" fill="none" stroke="#e2762b" stroke-width="2.6"/>`,
  // Baies de serveurs, toutes diodes allumées.
  nvidion: `${card('#1f2a24')}<path d="M9 10h30v8H9zM9 20h30v8H9zM9 30h30v8H9z" fill="#5c7f3a"/><path d="M13 14h12M13 24h12M13 34h12" stroke="#1f2a24" stroke-width="2.6"/><circle cx="33.5" cy="14" r="2" fill="${GOLD}"/><circle cx="33.5" cy="24" r="2" fill="${GOLD}"/><circle cx="33.5" cy="34" r="2" fill="${GOLD}"/>`,
  // Robinet de vapeur.
  valvo: `${card('#3a4a6b')}<path d="M6 24h25a9 9 0 0 1 9 9v6H30v-5H6z" fill="${CREAM}"/><path d="M21 17h6v9h-6z" fill="${CREAM}"/>${line('M12 14h24', '#d9503a', 6)}<circle cx="24" cy="14" r="4" fill="${GOLD}"/>`,
  // Cartouche d'encre et sa goutte.
  hachepe: `${card('#2f4f9a')}<path d="M11 14h20v-4h6v28H11z" fill="${CREAM}"/><path d="M11 14h20v5H11z" fill="${GOLD}"/><path d="M23 22c4 5 5.5 7.2 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2.3 1.5-4.5 5.5-9.5z" fill="#2f4f9a"/>`,
  // Feuille qui sort du rouleau, avec une ligne d'aiguilles.
  epsonne: `${card('#1f6f6a')}<path d="M13 6h22v20H13z" fill="#fff"/>${line('M18 12h12M18 18h8', '#1f6f6a', 2.6)}<rect x="6" y="24" width="36" height="15" rx="5" fill="${CREAM}"/><path d="M12 33h24" stroke="#c9661c" stroke-width="3.4" stroke-dasharray="3.4 3.4"/>`,
};

export const rivalLogoSvg = (company: string): string => RIVALS[company];

/** Image du logo pour la scène 3D : en `data:`, car la règle de sécurité de l'application refuse `blob:`. */
export const logoDataUrl = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 48 48">${svg}</svg>`)}`;
