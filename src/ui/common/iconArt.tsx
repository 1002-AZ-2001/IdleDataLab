/**
 * Icônes en couleur (lot 54) : petits dessins de 24 × 24 faits pour IdleDataLab.
 * Peu de détails, formes pleines : elles doivent rester lisibles à 14 px.
 * `main` : couleur de la forme principale, à 3:1 au moins du fond des panneaux (testé).
 */
import type { ReactNode } from 'react';

const C = {
  ink: '#2b2a33',
  slate: '#46617f',
  steel: '#c4ccd6',
  teal: '#2a7478',
  mint: '#8fd0c8',
  blue: '#2f6fb3',
  sky: '#a9d4f0',
  green: '#2f8f4e',
  leaf: '#8fd3a0',
  red: '#d0493f',
  brick: '#a8332b',
  orange: '#c9661c',
  peach: '#f5b98a',
  violet: '#7a4fc4',
  lilac: '#cdb8f0',
  amber: '#a86f0c',
  gold: '#f5bd3f',
  brown: '#8a5230',
  wood: '#d9a066',
  cream: '#fdf3dc',
  white: '#ffffff',
} as const;

interface Art {
  main: string;
  art: ReactNode;
}
const R = (x: number, y: number, w: number, h: number, fill: string, rx = 0) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} />;
const O = (cx: number, cy: number, r: number, fill: string) => <circle cx={cx} cy={cy} r={r} fill={fill} />;
const P = (d: string, fill: string) => <path d={d} fill={fill} />;
/** Trait arrondi. */
const S = (d: string, stroke: string, width = 1.8) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;

export const ICON_ART = {
  // Onglets et en-tête
  chart: { main: C.green, art: <>{R(3, 12, 5, 9, C.teal, 1.4)}{R(9.5, 7, 5, 14, C.green, 1.4)}{R(16, 3, 5, 18, C.gold, 1.4)}</> },
  building: { main: C.teal, art: <>{R(4.5, 6, 15, 15.5, C.teal, 1.2)}{P('M2.5 7.5L12 2l9.5 5.5z', C.red)}{R(7, 9.5, 3.2, 3.2, C.gold, 0.6)}{R(13.8, 9.5, 3.2, 3.2, C.gold, 0.6)}{R(9.6, 15, 4.8, 6.5, C.cream, 0.8)}</> },
  briefcase: { main: C.brown, art: <>{S('M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2', C.ink)}{R(2.5, 6.8, 19, 13.5, C.brown, 2.2)}{R(2.5, 11.6, 19, 2, C.wood)}{R(10, 10.6, 4, 4.2, C.gold, 1)}</> },
  trophy: { main: C.amber, art: <>{S('M6.5 5H3.5c0 3.8 1.5 5.7 4.3 6.2M17.5 5h3c0 3.8-1.5 5.7-4.3 6.2', C.amber)}{P('M6 2.5h12v6.7a6 6 0 0 1-12 0z', C.amber)}{P('M7.7 4.2h8.6v5a4.3 4.3 0 0 1-8.6 0z', C.gold)}{R(11, 14.5, 2, 4, C.amber)}{R(7, 17.8, 10, 4, C.brown, 1)}</> },
  star: { main: C.amber, art: <>{P('M12 1.5l3.2 6.6 7.3 1-5.3 5.1 1.3 7.2L12 18l-6.5 3.4 1.3-7.2L1.5 9.1l7.3-1z', C.amber)}{P('M12 5.3l2.1 4.3 4.7.7-3.4 3.3.8 4.6-4.2-2.2-4.2 2.2.8-4.6-3.4-3.3 4.7-.7z', C.gold)}</> },
  test: { main: C.violet, art: <>{P('M9 3v6.3L3.9 18.6A2 2 0 0 0 5.7 21.5h12.6a2 2 0 0 0 1.8-2.9L15 9.3V3z', C.lilac)}{P('M6.9 13.5h10.2l3 5.1a2 2 0 0 1-1.8 2.9H5.7a2 2 0 0 1-1.8-2.9z', C.violet)}{R(7.5, 1.8, 9, 2.6, C.slate, 1.3)}{O(10, 17.6, 1.3, C.white)}{O(14, 16, 0.9, C.white)}</> },
  list: { main: C.blue, art: <>{R(4, 2.5, 16, 19, C.blue, 2)}{R(6, 4.5, 12, 15, C.white, 0.8)}{R(8, 7, 8, 1.8, C.red, 0.9)}{R(8, 11, 8, 1.8, C.steel, 0.9)}{R(8, 15, 5.5, 1.8, C.steel, 0.9)}</> },
  folder: { main: C.amber, art: <>{P('M2.5 6a2 2 0 0 1 2-2h4.8l2.2 2.5h8a2 2 0 0 1 2 2V18H2.5z', C.amber)}{R(4.5, 7.8, 15, 7, C.white, 0.8)}{R(2, 10, 20, 10.5, C.gold, 2)}{R(2, 17.8, 20, 2.7, C.amber, 1.3)}</> },
  users: { main: C.orange, art: <>{P('M11 21.5c0-4.6 2-7.5 5.7-7.5s5.8 2.9 5.8 7.5z', C.blue)}{O(16.7, 8.7, 3.4, C.wood)}{P('M1.5 21.5c0-5 2.6-8 6.9-8s6.9 3 6.9 8z', C.orange)}{O(8.4, 7.6, 4.2, C.peach)}{P('M4.2 7.6a4.2 4.2 0 0 1 8.4 0c-2 .2-3.7-.5-4.9-1.9-.7 1.1-1.9 1.8-3.5 1.9z', C.brown)}</> },

  // Types de produit
  calc: { main: C.violet, art: <>{R(4, 1.8, 16, 20.4, C.violet, 2.8)}{R(6.5, 4.3, 11, 4.6, C.leaf, 1)}{O(8.2, 12.6, 1.4, C.white)}{O(12, 12.6, 1.4, C.white)}{O(15.8, 12.6, 1.4, C.gold)}{O(8.2, 17.4, 1.4, C.white)}{O(12, 17.4, 1.4, C.white)}{O(15.8, 17.4, 1.4, C.gold)}</> },
  server: { main: C.slate, art: <>{R(2.5, 3, 19, 8.3, C.slate, 1.8)}{R(2.5, 12.7, 19, 8.3, C.slate, 1.8)}{O(6.4, 7.1, 1.4, C.leaf)}{O(6.4, 16.8, 1.4, C.gold)}{R(10.5, 6.2, 8, 1.9, C.sky, 0.9)}{R(10.5, 15.9, 8, 1.9, C.sky, 0.9)}</> },
  console: { main: C.red, art: <>{P('M7 6h10a5.5 5.5 0 0 1 5.3 4.3l1 5.2a3 3 0 0 1-5.3 2.5L15.5 15h-7L6 18a3 3 0 0 1-5.3-2.5l1-5.2A5.5 5.5 0 0 1 7 6z', C.red)}{S('M7.3 8.7v4M5.3 10.7h4', C.white)}{O(15.6, 12.1, 1.3, C.gold)}{O(18, 9.4, 1.3, C.sky)}</> },
  os: { main: C.blue, art: <>{R(2, 3.5, 20, 17, C.blue, 2.2)}{R(3.8, 8, 16.4, 10.7, C.cream, 0.8)}{O(5.4, 5.8, 1, C.red)}{O(8.4, 5.8, 1, C.gold)}{R(5.8, 10, 5, 6.7, C.leaf, 0.7)}{R(12.4, 10, 5.8, 2.6, C.sky, 0.7)}{R(12.4, 14.1, 5.8, 2.6, C.peach, 0.7)}</> },
  desktop: { main: C.teal, art: <>{R(4, 2.5, 16, 12, C.teal, 2)}{R(6, 4.5, 12, 8, C.leaf, 0.8)}{R(9.5, 14.5, 5, 2, C.ink)}{R(2, 16.3, 20, 5.2, C.slate, 1.3)}{R(4, 18, 10.5, 1.8, C.steel, 0.9)}{O(18.6, 18.9, 1.1, C.gold)}</> },
  rack: { main: C.ink, art: <>{R(4, 1.8, 16, 20.4, C.ink, 1.8)}{R(6, 4, 12, 3, C.sky, 0.7)}{R(6, 8.4, 12, 3, C.red, 0.7)}{R(6, 12.8, 12, 3, C.sky, 0.7)}{R(6, 17.2, 12, 3, C.gold, 0.7)}</> },
  laptop: { main: C.slate, art: <>{R(3.8, 4, 16.4, 12.3, C.slate, 1.8)}{R(5.6, 5.8, 12.8, 8.7, C.sky, 0.6)}{P('M6.5 14.5l5.5-8.7h3.7l-5.5 8.7z', C.white)}{P('M1.2 16.3h21.6l-1 2.6a1.8 1.8 0 0 1-1.7 1.1H3.9a1.8 1.8 0 0 1-1.7-1.1z', C.slate)}{R(9.5, 16.3, 5, 1.3, C.steel, 0.6)}</> },
  phone: { main: C.ink, art: <>{R(6, 1.5, 12, 21, C.ink, 2.6)}{R(7.6, 4, 8.8, 14.5, C.sky, 0.6)}{R(8.8, 5.4, 2.8, 2.8, C.red, 0.7)}{R(12.6, 5.4, 2.8, 2.8, C.gold, 0.7)}{R(8.8, 9.4, 2.8, 2.8, C.green, 0.7)}{R(12.6, 9.4, 2.8, 2.8, C.violet, 0.7)}{O(12, 20.5, 0.9, C.steel)}</> },
  handheld: { main: C.violet, art: <>{R(5, 1.5, 14, 21, C.violet, 2.5)}{R(7, 3.8, 10, 7.7, C.leaf, 0.8)}{S('M9 14.2v4M7 16.2h4', C.white)}{O(15.8, 14.8, 1.3, C.gold)}{O(13.8, 18, 1.3, C.gold)}</> },
  camera: { main: C.ink, art: <>{P('M7.3 6l1.5-2.4h6.4L16.7 6z', C.slate)}{R(2, 5.8, 20, 14.2, C.ink, 2.4)}{R(2, 9, 20, 2, C.red)}{O(12, 13, 5, C.steel)}{O(12, 13, 3.5, C.blue)}{O(10.9, 11.9, 1.1, C.white)}{R(17.4, 7, 2.6, 1.5, C.gold, 0.7)}</> },
  player: { main: C.orange, art: <>{R(5.5, 1.5, 13, 21, C.orange, 2.5)}{R(7.5, 3.7, 9, 6.3, C.cream, 0.8)}{S('M9.5 7.5l1.5-1.5 1.7 1.5 1.8-1.7', C.ink, 1.3)}{O(12, 16, 4, C.white)}{O(12, 16, 1.5, C.orange)}</> },
  tablet: { main: C.slate, art: <>{R(2, 4, 20, 16, C.slate, 2.2)}{R(3.8, 5.8, 14.6, 12.4, C.cream, 0.6)}{P('M3.8 18.2l5-6.2 3.4 3.9 2.2-2.4 4 4.7z', C.green)}{O(14.6, 9, 1.7, C.gold)}{O(20.2, 12, 0.9, C.steel)}</> },
  watch: { main: C.ink, art: <>{P('M8 1.5h8l1 5.5H7zM8 22.5h8l1-5.5H7z', C.red)}{R(5, 5.3, 14, 13.4, C.ink, 3)}{R(6.8, 7.1, 10.4, 9.8, C.sky, 1.5)}{S('M12 9.3V12.3l2.2 1.4', C.ink, 1.6)}</> },
  vr: { main: C.ink, art: <>{S('M4 9.5C5.5 5.3 8.5 3.8 12 3.8s6.5 1.5 8 5.7', C.steel, 2)}{P('M4 8.5h16A2.5 2.5 0 0 1 22.5 11v5.5A2.5 2.5 0 0 1 20 19h-3.6a2 2 0 0 1-1.7-1l-1-1.8a2 2 0 0 0-3.4 0L9.3 18a2 2 0 0 1-1.7 1H4a2.5 2.5 0 0 1-2.5-2.5V11A2.5 2.5 0 0 1 4 8.5z', C.ink)}{O(7.4, 13, 2.3, C.mint)}{O(16.6, 13, 2.3, C.mint)}</> },
  // Boîtier ouvert et deux écouteurs.
  earbuds: { main: C.teal, art: <>{R(4.5, 1.5, 15, 6.5, C.teal, 3)}{R(6.8, 9, 2.4, 6, C.ink, 1.2)}{R(14.8, 9, 2.4, 6, C.ink, 1.2)}{O(8, 9, 2.8, C.ink)}{O(16, 9, 2.8, C.ink)}{R(3, 13, 18, 9.5, C.teal, 4)}{O(12, 17.7, 1.3, C.gold)}</> },
  // Une feuille entre, une feuille sort.
  printer: { main: C.slate, art: <>{R(6, 1.5, 12, 9, C.sky)}{S('M8.5 4.5h7M8.5 7h4.5', C.slate, 1.3)}{R(2, 8.5, 20, 9.5, C.slate, 2.2)}{O(18.3, 11.6, 1.2, C.leaf)}{R(5.5, 14, 13, 8.5, C.sky, 0.8)}{S('M8.5 17h7M8.5 19.6h4.5', C.slate, 1.3)}</> },

  // Composants
  cpu: { main: C.blue, art: <>{S('M8 1.8v20.4M12 1.8v20.4M16 1.8v20.4M1.8 8h20.4M1.8 12h20.4M1.8 16h20.4', C.gold, 1.7)}{R(4.2, 4.2, 15.6, 15.6, C.blue, 2.4)}{R(8, 8, 8, 8, C.sky, 1.3)}</> },
  ram: { main: C.green, art: <>{R(1.5, 6.5, 21, 9.5, C.green, 1.4)}{R(4, 8.8, 4, 4.6, C.ink, 0.6)}{R(10, 8.8, 4, 4.6, C.ink, 0.6)}{R(16, 8.8, 4, 4.6, C.ink, 0.6)}{S('M4.5 17.8v1M8.2 17.8v1M15.8 17.8v1M19.5 17.8v1M12 17.8v1', C.gold, 1.9)}</> },
  board: { main: C.teal, art: <>{R(2.5, 2.5, 19, 19, C.teal, 2)}{R(6, 6, 6.5, 6.5, C.steel, 0.8)}{R(15, 5.5, 1.8, 8, C.gold, 0.6)}{R(18, 5.5, 1.8, 8, C.gold, 0.6)}{R(5.8, 16, 9, 2.3, C.ink, 0.6)}{O(18, 17.2, 1.7, C.red)}</> },
  storage: { main: C.slate, art: <>{R(3.5, 2, 17, 20, C.slate, 2)}{O(12, 10, 6, C.steel)}{O(12, 10, 1.9, C.slate)}{S('M17.5 18.5L13 11.5', C.gold, 2)}{O(6.8, 18.9, 1.1, C.leaf)}</> },
  gpu: { main: C.red, art: <>{R(1.2, 4, 2, 17, C.steel, 0.8)}{R(3.2, 5.5, 19.5, 11.5, C.red, 1.8)}{O(9, 11.2, 3.9, C.ink)}{O(17.6, 11.2, 3.9, C.ink)}{S('M9 8.9v4.6M6.7 11.2h4.6M17.6 8.9v4.6M15.3 11.2h4.6', C.steel, 1.4)}{R(6, 17, 10, 2.4, C.gold, 0.5)}</> },
  speaker: { main: C.ink, art: <>{R(5, 1.8, 14, 20.4, C.ink, 2.2)}{O(12, 7, 2.3, C.steel)}{O(12, 15.2, 5, C.steel)}{O(12, 15.2, 2.7, C.violet)}</> },
  power: { main: C.orange, art: <>{R(2.5, 5, 19, 15, C.orange, 2)}{O(9.2, 12.5, 5, C.ink)}{P('M10.7 8.2l-4.2 5.2h2.7l-1.3 3.6 4.3-5.3H9.5z', C.gold)}{R(16.2, 8, 3.2, 2.2, C.cream, 0.6)}{R(16.2, 12, 3.2, 2.2, C.cream, 0.6)}</> },
  battery: { main: C.green, art: <>{R(20.8, 9, 2, 6, C.ink, 0.9)}{R(1.5, 5.8, 19.5, 12.4, C.ink, 2.4)}{R(3.4, 7.7, 15.7, 8.6, C.cream, 1)}{R(4.6, 8.9, 3.7, 6.2, C.green, 0.7)}{R(9.4, 8.9, 3.7, 6.2, C.green, 0.7)}{R(14.2, 8.9, 3.7, 6.2, C.leaf, 0.7)}</> },
  screen: { main: C.ink, art: <>{R(1.5, 3, 21, 14, C.ink, 1.8)}{R(3.3, 4.8, 17.4, 10.4, C.sky, 0.6)}{P('M3.3 15.2l5.2-5.7 3.7 3.5 3-2.7 5.5 4.9z', C.blue)}{R(10.3, 17, 3.4, 2.6, C.slate)}{R(6.5, 19.3, 11, 2.2, C.slate, 1.1)}</> },
  port: { main: C.slate, art: <>{S('M12 13v4.5a3 3 0 0 0 3 3h5.5', C.slate, 2.2)}{R(6, 6.5, 12, 8.5, C.slate, 1.8)}{R(7.7, 1.8, 8.6, 5, C.steel, 0.8)}{R(9.4, 3.3, 1.7, 1.9, C.ink)}{R(12.9, 3.3, 1.7, 1.9, C.ink)}{R(9.8, 9.4, 4.4, 2.6, C.gold, 0.8)}</> },
  kernel: { main: C.violet, art: <>{P('M10.2 1.5h3.6l.6 3 2.1.9 2.6-1.7 2.5 2.5-1.7 2.6.9 2.1 3 .6v3.6l-3 .6-.9 2.1 1.7 2.6-2.5 2.5-2.6-1.7-2.1.9-.6 3h-3.6l-.6-3-2.1-.9-2.6 1.7-2.5-2.5 1.7-2.6-.9-2.1-3-.6v-3.6l3-.6.9-2.1L2.4 6.2l2.5-2.5 2.6 1.7 2.1-.9z', C.violet)}{O(12, 12.9, 4.6, C.lilac)}{O(12, 12.9, 2.1, C.violet)}</> },
  plug: { main: C.teal, art: <>{R(7.2, 1.5, 2.6, 6.5, C.steel, 1)}{R(14.2, 1.5, 2.6, 6.5, C.steel, 1)}{P('M4.8 7h14.4v4.3a7.2 7.2 0 0 1-14.4 0z', C.teal)}{S('M12 18.5V22', C.ink, 2.4)}{P('M12.8 8.3l-3.8 4.6h2.6l-.9 3.3 3.9-4.8H12z', C.gold)}</> },
  sliders: { main: C.blue, art: <>{S('M3 5.5h18M3 12h18M3 18.5h18', C.slate, 2)}{O(15.5, 5.5, 3, C.red)}{O(8, 12, 3, C.blue)}{O(17, 18.5, 3, C.green)}</> },

  // Recherche, statistiques et divers
  cube: { main: C.blue, art: <>{P('M12 1.8l9 5-9 5-9-5z', C.sky)}{P('M3 6.8l9 5v10.4l-9-5z', C.blue)}{P('M21 6.8l-9 5v10.4l9-5z', C.slate)}</> },
  wrench: { main: C.slate, art: <>{P('M20.7 6.2l-3.3 3.2-2.9-.6-.6-2.9L17.2 2.7A5.8 5.8 0 0 0 9.7 10L2.6 17.1a2.8 2.8 0 0 0 0 3.9l.4.4a2.8 2.8 0 0 0 3.9 0L14 14.3a5.8 5.8 0 0 0 6.7-8.1z', C.slate)}{O(5, 19, 1.3, C.gold)}</> },
  box: { main: C.brown, art: <>{P('M12 2l9.5 4.5v11L12 22l-9.5-4.5v-11z', C.brown)}{P('M12 2l9.5 4.5L12 11 2.5 6.5z', C.wood)}{P('M6.5 4.6L16 9.1v4l2-1V8.2L8.5 3.7z', C.cream)}</> },
  flag: { main: C.red, art: <>{R(3.5, 1.8, 2.4, 20.4, C.brown, 1.2)}{P('M5.9 3.3h14.6l-3.2 5 3.2 5H5.9z', C.red)}{P('M10.9 5.3l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z', C.gold)}</> },
  heart: { main: C.red, art: <>{P('M12 21.5S2 15.7 2 8.9A5.6 5.6 0 0 1 12 5.5a5.6 5.6 0 0 1 10 3.4c0 6.8-10 12.6-10 12.6z', C.red)}{O(7.4, 8.4, 1.7, C.peach)}</> },
  bolt: { main: C.amber, art: <>{P('M14.5 1.2L3.5 14h7l-2 8.8L20.5 9.5h-7.2z', C.amber)}{P('M12.8 5.5L7.2 12.2h5.7l-1.1 5 4.8-6h-5.3z', C.gold)}</> },
  megaphone: { main: C.red, art: <>{P('M5.5 15h4l1.3 6.5H7.3z', C.slate)}{R(1.5, 8.5, 8.5, 7.5, C.slate, 2)}{P('M9 8.5l8.5-5v17.5L9 16z', C.red)}{R(16.8, 2.5, 2.8, 19.5, C.brick, 1.4)}{S('M21.8 10.3v4', C.gold, 1.9)}</> },
} satisfies Record<string, Art>;
