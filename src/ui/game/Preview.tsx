/**
 * Aperçu dessiné du produit dans la fenêtre Esthétique (lot 9) : un dessin par forme et par
 * architecture, la finition posée sur chaque élément du boîtier, puis le détail par-dessus.
 */
import type { ReactNode } from 'react';
import { styleOf, type ArchId } from '../../content/hardware';
import type { Style } from '../../game/engine';

type Box = { x: number; y: number; w: number; h: number; rx?: number };
type Drawing = {
  /** Éléments du boîtier : couleur et finition choisies. */
  bodies: Box[];
  /** Écrans, touches, câbles… dessinés par-dessus le boîtier. */
  deco?: ReactNode;
  /** Éléments dessinés sous le boîtier (pieds, socle). */
  under?: ReactNode;
  /** Élément principal, où se posent les détails (par défaut le premier). */
  main?: Box;
  /** Zone du clavier, éclairée par le détail « Clavier rétroéclairé ». */
  kbd?: Box;
};

const SCREEN = '#1d2430';
const INK = '#00000055';
const SOFT = '#00000030';

const screen = (x: number, y: number, w: number, h: number, rx = 2, glow?: string) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx={rx} fill={SCREEN} />
    {glow && <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} rx={Math.max(0, rx - 1)} fill={glow} opacity={0.22} />}
    <path d={`M${x + 2} ${y + h - 2} L${x + w * 0.45} ${y + 2}`} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={3} />
  </>
);

function keys(x: number, y: number, cols: number, rows: number, kw: number, kh: number, gap: number, fill = SOFT, accentRow?: string) {
  const out: ReactNode[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out.push(<rect key={`${r}-${c}`} x={x + c * (kw + gap)} y={y + r * (kh + gap)} width={kw} height={kh} rx={Math.min(1.5, kw / 4)} fill={r === 0 && accentRow ? accentRow : fill} />);
  return out;
}

const led = (cx: number, cy: number, fill = '#3ddc84', r = 1.6) => <circle cx={cx} cy={cy} r={r} fill={fill} />;
const leds = (x: number, y: number, n: number, gap: number, fill = '#ff5a4a') => Array.from({ length: n }, (_, i) => <circle key={i} cx={x + i * gap} cy={y} r={1.4} fill={fill} />);
const slots = (x: number, y: number, w: number, n: number, gap: number) => Array.from({ length: n }, (_, i) => <rect key={i} x={x} y={y + i * gap} width={w} height={3} rx={1.5} fill={SOFT} />);

/** Boîtier générique (options cachées des anciennes versions). */
function generic(shape: string): Drawing {
  const sizes: Record<string, [number, number]> = { tour: [56, 100], compact: [70, 64], rack: [124, 34], toutenun: [104, 74], mini: [52, 40], ultrafin: [120, 18] };
  const [w, h] = sizes[shape] ?? sizes.tour;
  const b = { x: 80 - w / 2, y: 112 - h, w, h, rx: shape === 'compact' || shape === 'mini' ? 10 : 4 };
  return { bodies: [b], deco: <>{led(b.x + w - 10, b.y + h / 2)}</> };
}

function calc(shape: string): Drawing {
  switch (shape) {
    case 'tour': // À imprimante
      return {
        bodies: [{ x: 26, y: 54, w: 108, h: 56, rx: 6 }],
        under: (
          <>
            <rect x={54} y={24} width={52} height={34} fill="#fffaf1" stroke={INK} />
            {[30, 36, 42, 48].map((y) => (
              <path key={y} d={`M60 ${y}h${y % 12 === 0 ? 30 : 38}`} stroke="#655c50" strokeOpacity={0.5} />
            ))}
          </>
        ),
        deco: (
          <>
            <rect x={48} y={52} width={64} height={6} rx={2} fill="#00000040" />
            {screen(36, 62, 46, 10, 1, '#7be08a')}
            {keys(36, 78, 7, 3, 9, 7, 3)}
            {keys(112, 62, 1, 4, 12, 9, 3, '#c8443a')}
          </>
        ),
      };
    case 'compact': // De poche
      return {
        bodies: [{ x: 56, y: 18, w: 48, h: 92, rx: 8 }],
        deco: (
          <>
            {screen(62, 26, 36, 15, 2, '#ff5a4a')}
            {keys(63, 50, 4, 5, 6.5, 8, 2.5)}
          </>
        ),
      };
    case 'rack': // De bureau
      return {
        bodies: [{ x: 22, y: 40, w: 116, h: 70, rx: 7 }],
        deco: (
          <>
            {screen(32, 48, 96, 16, 2, '#7be08a')}
            {keys(32, 72, 9, 3, 8.5, 8, 2.4)}
          </>
        ),
      };
    case 'scientifique':
      return {
        bodies: [{ x: 54, y: 10, w: 52, h: 100, rx: 6 }],
        deco: (
          <>
            {screen(60, 17, 40, 14, 2, '#ff5a4a')}
            {keys(60, 36, 5, 2, 6, 4, 2.2, '#d9822b')}
            {keys(60, 50, 5, 7, 6, 5.5, 2.2)}
          </>
        ),
      };
    case 'graphique':
      return {
        bodies: [{ x: 52, y: 4, w: 56, h: 108, rx: 10 }],
        deco: (
          <>
            {screen(58, 12, 44, 32, 2)}
            <path d="M60 28 q 5 -12 10 0 t 10 0 t 10 0 t 10 0" fill="none" stroke="#7be08a" strokeWidth={1.4} />
            <path d="M60 28h40 M80 14v28" stroke="#7be08a" strokeOpacity={0.35} />
            {keys(59, 50, 5, 2, 7, 4, 2.2, '#2f6fb3')}
            {keys(59, 63, 5, 6, 7, 5.5, 2.4)}
          </>
        ),
      };
    default:
      return generic(shape);
  }
}

function pc(shape: string): Drawing {
  const monitor = (x: number, y: number, w: number, h: number) => (
    <>
      <rect x={x} y={y} width={w} height={h} rx={5} fill="#e9e3d6" stroke={INK} />
      {screen(x + 5, y + 5, w - 10, h - 12, 2, '#7be08a')}
    </>
  );
  switch (shape) {
    case 'tour': // Grand boîtier
      return {
        bodies: [{ x: 46, y: 16, w: 68, h: 96, rx: 4 }],
        deco: (
          <>
            {slots(54, 26, 52, 3, 9)}
            <circle cx={80} cy={92} r={5} fill="none" stroke={INK} strokeWidth={2} />
            {led(80, 92)}
          </>
        ),
      };
    case 'compact':
      return {
        bodies: [{ x: 45, y: 48, w: 70, h: 64, rx: 10 }],
        deco: (
          <>
            <rect x={68} y={58} width={24} height={4} rx={2} fill={SOFT} />
            <circle cx={80} cy={98} r={5} fill="none" stroke={INK} strokeWidth={2} />
            {led(80, 98)}
          </>
        ),
      };
    case 'rack': // Boîtier horizontal
      return {
        bodies: [{ x: 18, y: 78, w: 124, h: 32, rx: 4 }],
        under: monitor(46, 24, 68, 52),
        deco: (
          <>
            {slots(28, 88, 40, 2, 8)}
            {led(130, 94)}
          </>
        ),
      };
    case 'kit': // En kit
      return {
        bodies: [{ x: 18, y: 58, w: 124, h: 52, rx: 3 }],
        deco: (
          <>
            <rect x={24} y={64} width={112} height={18} rx={2} fill="#2b2a33" opacity={0.85} />
            {leds(30, 70, 16, 6.6)}
            {Array.from({ length: 16 }, (_, i) => (
              <rect key={i} x={28.6 + i * 6.6} y={88} width={2.8} height={8} rx={1} fill="#e9e3d6" stroke={INK} strokeWidth={0.6} />
            ))}
          </>
        ),
      };
    case 'clavier': // Clavier intégré
      return {
        bodies: [{ x: 16, y: 80, w: 128, h: 30, rx: 5 }],
        under: monitor(40, 22, 80, 56),
        deco: <>{keys(24, 85, 14, 3, 6.5, 5.5, 1.8)}</>,
      };
    case 'toutenun':
      return {
        bodies: [{ x: 34, y: 18, w: 92, h: 94, rx: 8 }],
        deco: (
          <>
            {screen(46, 26, 68, 48, 3, '#7be08a')}
            {keys(42, 82, 11, 3, 5.5, 5, 1.8)}
          </>
        ),
      };
    case 'tourpc': // Tour
      return {
        bodies: [{ x: 58, y: 8, w: 44, h: 104, rx: 3 }],
        deco: (
          <>
            {slots(64, 16, 32, 3, 8)}
            <rect x={64} y={44} width={20} height={4} rx={2} fill={SOFT} />
            {led(94, 100)}
            <circle cx={80} cy={100} r={4} fill="none" stroke={INK} strokeWidth={1.6} />
          </>
        ),
      };
    case 'mini': // Mini PC
      return {
        bodies: [{ x: 60, y: 86, w: 40, h: 24, rx: 6 }],
        under: monitor(30, 14, 100, 64),
        deco: <>{led(92, 98)}</>,
      };
    default:
      return generic(shape);
  }
}

function console_(shape: string): Drawing {
  const pad = (x: number, y: number) => (
    <>
      <path d={`M${x + 12} ${y + 4} q 10 -14 22 -18`} fill="none" stroke="#2b2a33" strokeWidth={1.4} />
      <rect x={x} y={y} width={24} height={14} rx={6} fill="#2b2a33" />
      <path d={`M${x + 5} ${y + 7}h6 M${x + 8} ${y + 4}v6`} stroke="#e9e3d6" strokeWidth={1.6} />
      {led(x + 17, y + 6, '#c8443a', 1.8)}
      {led(x + 20, y + 9, '#2f6fb3', 1.8)}
    </>
  );
  switch (shape) {
    case 'tour': // Console de salon
      return {
        bodies: [{ x: 20, y: 70, w: 100, h: 40, rx: 8 }],
        deco: (
          <>
            <circle cx={44} cy={90} r={7} fill="#2b2a33" />
            <circle cx={96} cy={90} r={7} fill="#2b2a33" />
            <rect x={60} y={86} width={20} height={4} rx={2} fill={SOFT} />
            {pad(124, 94)}
          </>
        ),
      };
    case 'compact': // Console compacte
      return {
        bodies: [{ x: 50, y: 70, w: 72, h: 40, rx: 12 }],
        deco: (
          <>
            <rect x={66} y={78} width={40} height={5} rx={2.5} fill={SOFT} />
            {led(110, 100)}
            {pad(14, 96)}
          </>
        ),
      };
    case 'rack': // Borne d'arcade
      return {
        bodies: [{ x: 52, y: 4, w: 56, h: 108, rx: 3 }],
        deco: (
          <>
            <rect x={56} y={8} width={48} height={10} rx={2} fill="#ffd23f" opacity={0.9} />
            {screen(58, 22, 44, 34, 2, '#5ee0ff')}
            <rect x={54} y={62} width={52} height={14} rx={2} fill="#2b2a33" />
            <path d="M64 69v-6" stroke="#e9e3d6" strokeWidth={1.6} />
            {led(64, 62, '#c8443a', 2.4)}
            {led(84, 69, '#c8443a', 2.4)}
            {led(92, 69, '#ffd23f', 2.4)}
            {led(100, 69, '#2f6fb3', 2.4)}
            <rect x={72} y={88} width={16} height={6} rx={1} fill={SOFT} />
          </>
        ),
      };
    case 'cartouche': // À cartouches
      return {
        bodies: [{ x: 22, y: 74, w: 108, h: 36, rx: 6 }],
        under: (
          <>
            <rect x={60} y={56} width={32} height={22} rx={2} fill="#2b2a33" />
            <rect x={65} y={60} width={22} height={10} rx={1} fill="#ffd23f" />
          </>
        ),
        deco: (
          <>
            <rect x={56} y={74} width={40} height={4} fill="#00000050" />
            {slots(30, 86, 18, 3, 6)}
            {pad(128, 96)}
          </>
        ),
      };
    case 'poche': // Portable
      return {
        bodies: [{ x: 56, y: 12, w: 48, h: 98, rx: 8 }],
        deco: (
          <>
            <rect x={61} y={18} width={38} height={40} rx={3} fill="#2b2a33" opacity={0.85} />
            {screen(66, 23, 28, 30, 1, '#7be08a')}
            <path d="M66 78h12 M72 72v12" stroke="#2b2a33" strokeWidth={4} strokeLinecap="round" />
            {led(92, 74, '#c8443a', 3.4)}
            {led(86, 82, '#c8443a', 3.4)}
            {slots(76, 96, 10, 1, 0)}
          </>
        ),
      };
    case 'hybride':
      return {
        bodies: [
          { x: 22, y: 44, w: 18, h: 52, rx: 8 },
          { x: 120, y: 44, w: 18, h: 52, rx: 8 },
        ],
        main: { x: 22, y: 44, w: 116, h: 52, rx: 8 },
        under: <rect x={40} y={44} width={80} height={52} rx={2} fill="#2b2a33" />,
        deco: (
          <>
            {screen(43, 47, 74, 46, 2, '#5ee0ff')}
            <circle cx={31} cy={58} r={4} fill="#2b2a33" />
            <path d="M27 78h8 M31 74v8" stroke="#2b2a33" strokeWidth={2.4} />
            {led(129, 56, '#2b2a33', 2)}
            {led(133, 60, '#2b2a33', 2)}
            <circle cx={129} cy={80} r={4} fill="#2b2a33" />
          </>
        ),
      };
    default:
      return generic(shape);
  }
}

function server(shape: string): Drawing {
  switch (shape) {
    case 'tour': // Tour serveur
      return {
        bodies: [{ x: 52, y: 10, w: 56, h: 102, rx: 4 }],
        deco: (
          <>
            {[0, 1].map((c) => [0, 1, 2, 3].map((r) => <rect key={`${c}${r}`} x={58 + c * 23} y={18 + r * 13} width={21} height={10} rx={1.5} fill={SOFT} />))}
            {[0, 1].map((c) => [0, 1, 2, 3].map((r) => <circle key={`l${c}${r}`} cx={75 + c * 23} cy={23 + r * 13} r={1.2} fill="#3ddc84" />))}
            {led(80, 100)}
          </>
        ),
      };
    case 'compact': // Mini-ordinateur
      return {
        bodies: [{ x: 22, y: 34, w: 116, h: 52, rx: 4 }],
        under: <path d="M32 86v24 M128 86v24 M28 110h8 M124 110h8" stroke="#2b2a33" strokeWidth={3} />,
        deco: (
          <>
            <rect x={28} y={40} width={104} height={22} rx={2} fill="#2b2a33" opacity={0.85} />
            {leds(34, 46, 12, 8.2, '#ffd23f')}
            {leds(34, 55, 12, 8.2, '#ff5a4a')}
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={31.8 + i * 8.2} y={68} width={4.4} height={10} rx={1} fill={i % 3 === 0 ? '#d9822b' : '#e9e3d6'} stroke={INK} strokeWidth={0.6} />
            ))}
          </>
        ),
      };
    case 'rack': // Baie 19 pouces
      return {
        bodies: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 50, y: 10 + i * 16, w: 60, h: 13, rx: 1.5 })),
        main: { x: 46, y: 4, w: 68, h: 108, rx: 2 },
        under: <rect x={46} y={4} width={68} height={108} rx={2} fill="#2b2a33" />,
        deco: (
          <>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g key={i}>
                <rect x={56} y={15 + i * 16} width={26} height={3} rx={1.5} fill={SOFT} />
                {led(100, 16.5 + i * 16)}
                {led(105, 16.5 + i * 16, '#ffd23f')}
              </g>
            ))}
          </>
        ),
      };
    case 'lames':
      return {
        bodies: Array.from({ length: 8 }, (_, i) => ({ x: 38 + i * 10.6, y: 34, w: 9, h: 72, rx: 1.5 })),
        main: { x: 32, y: 28, w: 96, h: 84, rx: 3 },
        under: <rect x={32} y={28} width={96} height={84} rx={3} fill="#2b2a33" />,
        deco: (
          <>
            {Array.from({ length: 8 }, (_, i) => (
              <g key={i}>
                <rect x={40 + i * 10.6} y={40} width={5} height={14} rx={1} fill={SOFT} />
                {led(42.5 + i * 10.6, 98)}
              </g>
            ))}
          </>
        ),
      };
    default:
      return generic(shape);
  }
}

function supercalc(shape: string): Drawing {
  switch (shape) {
    case 'tour': // Armoire
      return {
        bodies: [0, 1, 2].map((i) => ({ x: 22 + i * 40, y: 14, w: 36, h: 98, rx: 3 })),
        main: { x: 22, y: 14, w: 116, h: 98, rx: 3 },
        deco: (
          <>
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <path d={`M${40 + i * 40} 20v86`} stroke={SOFT} />
                <rect x={26 + i * 40} y={20} width={10} height={3} rx={1.5} fill={SOFT} />
                {led(52 + i * 40, 22)}
              </g>
            ))}
          </>
        ),
      };
    case 'compact': // Banc circulaire
      return {
        bodies: [{ x: 36, y: 16, w: 88, h: 74, rx: 8 }],
        under: <ellipse cx={80} cy={92} rx={58} ry={18} fill="#9b5b3a" stroke={INK} />,
        deco: (
          <>
            {Array.from({ length: 7 }, (_, i) => (
              <path key={i} d={`M${46 + i * 11.3} 20v66`} stroke="#00000033" strokeWidth={1.5} />
            ))}
            <ellipse cx={80} cy={92} rx={58} ry={18} fill="none" stroke="#ffffff" strokeOpacity={0.25} />
            <path d="M28 96 q 52 22 104 0" fill="none" stroke="#00000040" strokeWidth={2} />
          </>
        ),
      };
    case 'rack': // Rangée de baies
      return {
        bodies: [0, 1, 2, 3, 4].map((i) => {
          const h = 96 - i * 10;
          const w = 26 - i * 2.5;
          return { x: 14 + i * (30 - i * 1.2), y: 112 - h, w, h, rx: 2 };
        }),
        deco: (
          <>
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>{led(14 + i * (30 - i * 1.2) + (26 - i * 2.5) / 2, 112 - (96 - i * 10) + 6)}</g>
            ))}
          </>
        ),
      };
    case 'bain': // Bain liquide
      return {
        bodies: [{ x: 30, y: 24, w: 80, h: 88, rx: 6 }],
        under: <rect x={116} y={50} width={24} height={62} rx={4} fill="#9aa1a9" stroke={INK} />,
        deco: (
          <>
            <rect x={40} y={34} width={60} height={60} rx={4} fill="#5ec8ff" opacity={0.55} />
            {[
              [52, 80],
              [62, 64],
              [76, 72],
              [86, 52],
              [70, 46],
            ].map(([cx, cy]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={2.2} fill="none" stroke="#ffffff" strokeOpacity={0.8} />
            ))}
            {[0, 1, 2].map((i) => (
              <rect key={i} x={46 + i * 18} y={40} width={10} height={48} rx={1} fill="#2b2a33" opacity={0.35} />
            ))}
            <path d="M110 70h6 M110 90h6" stroke="#2b2a33" strokeWidth={3} />
          </>
        ),
      };
    case 'grappe': // Grappe de PC
      return {
        bodies: [0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => ({ x: 34 + c * 32, y: 14 + r * 24, w: 28, h: 18, rx: 2 }))),
        main: { x: 30, y: 10, w: 100, h: 102, rx: 2 },
        under: <path d="M30 8v104 M130 8v104 M30 34h100 M30 58h100 M30 82h100 M30 106h100" stroke="#2b2a33" strokeWidth={2} />,
        deco: (
          <>
            {[0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => <g key={`${r}${c}`}>{led(34 + c * 32 + 23, 14 + r * 24 + 9)}</g>))}
            <path d="M136 20 q 8 40 0 80" fill="none" stroke="#2f6fb3" strokeWidth={1.6} />
          </>
        ),
      };
    default:
      return generic(shape);
  }
}

function laptop(lid: Box, base: Box, bezel: number, glow = '#7be08a'): Pick<Drawing, 'deco' | 'kbd'> & { bodies: Box[] } {
  return {
    bodies: [lid, base],
    kbd: base,
    deco: (
      <>
        {screen(lid.x + bezel, lid.y + bezel, lid.w - 2 * bezel, lid.h - 2 * bezel, 2, glow)}
        {base.h >= 10 && keys(base.x + 8, base.y + 3, Math.floor((base.w - 16) / 7), Math.max(1, Math.floor((base.h - 6) / 5)), 5, 3, 2)}
      </>
    ),
  };
}

function portable(shape: string): Drawing {
  switch (shape) {
    case 'tour': // Grand écran
      return { ...laptop({ x: 24, y: 8, w: 112, h: 74, rx: 4 }, { x: 14, y: 84, w: 132, h: 18, rx: 3 }, 6) };
    case 'compact': // Transportable
      return {
        bodies: [{ x: 22, y: 36, w: 116, h: 74, rx: 5 }],
        kbd: { x: 26, y: 79, w: 108, h: 23 },
        under: <path d="M66 36 v-10 h28 v10" fill="none" stroke="#2b2a33" strokeWidth={4} />,
        deco: (
          <>
            {screen(30, 46, 34, 26, 2, '#7be08a')}
            <rect x={72} y={50} width={58} height={6} rx={2} fill={SOFT} />
            <rect x={72} y={64} width={58} height={6} rx={2} fill={SOFT} />
            {keys(30, 82, 14, 3, 5.6, 4.4, 1.8)}
          </>
        ),
      };
    case 'rack': {
      // Durci
      const d = laptop({ x: 32, y: 20, w: 96, h: 60, rx: 6 }, { x: 26, y: 82, w: 108, h: 24, rx: 5 }, 9);
      return {
        ...d,
        deco: (
          <>
            {d.deco}
            {[
              [32, 20],
              [128, 20],
              [26, 106],
              [134, 106],
            ].map(([cx, cy]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={6} fill="#2b2a33" />
            ))}
            <path d="M66 106 v6 h28 v-6" fill="none" stroke="#2b2a33" strokeWidth={3} />
          </>
        ),
      };
    }
    case 'clapet':
      return laptop({ x: 34, y: 26, w: 92, h: 56, rx: 3 }, { x: 28, y: 84, w: 104, h: 20, rx: 3 }, 7, '#ff8a3d');
    case 'notebook':
      return laptop({ x: 36, y: 24, w: 88, h: 60, rx: 4 }, { x: 28, y: 86, w: 104, h: 16, rx: 3 }, 6);
    case 'netbook':
      return laptop({ x: 50, y: 40, w: 60, h: 44, rx: 4 }, { x: 44, y: 86, w: 72, h: 14, rx: 3 }, 5, '#5ee0ff');
    case 'ultrafin':
      return {
        bodies: [
          { x: 28, y: 14, w: 104, h: 70, rx: 4 },
          { x: 18, y: 86, w: 124, h: 6, rx: 3 },
        ],
        kbd: { x: 18, y: 86, w: 124, h: 6 },
        deco: <>{screen(31, 17, 98, 64, 2, '#5ee0ff')}</>,
      };
    default:
      return generic(shape);
  }
}

function mobile(shape: string): Drawing {
  const phone = (b: Box, bezel: number, glow = '#5ee0ff', home = false): Drawing => ({
    bodies: [b],
    deco: (
      <>
        {screen(b.x + bezel, b.y + bezel * (home ? 2.2 : 1), b.w - 2 * bezel, b.h - bezel * (home ? 4.4 : 2), 3, glow)}
        {home && <circle cx={b.x + b.w / 2} cy={b.y + b.h - bezel * 1.1} r={bezel * 0.6} fill="none" stroke={INK} strokeWidth={1.2} />}
        <rect x={b.x + b.w / 2 - 5} y={b.y + 2.4} width={10} height={1.6} rx={0.8} fill={SOFT} />
      </>
    ),
  });
  switch (shape) {
    case 'tour': // Grand format
      return phone({ x: 50, y: 6, w: 60, h: 106, rx: 10 }, 3);
    case 'compact': // Tactile
      return phone({ x: 58, y: 12, w: 44, h: 96, rx: 9 }, 4, '#5ee0ff', true);
    case 'rack': {
      // Durci
      const d = phone({ x: 54, y: 10, w: 52, h: 100, rx: 8 }, 7);
      return {
        ...d,
        deco: (
          <>
            {d.deco}
            {[
              [57, 13],
              [103, 13],
              [57, 107],
              [103, 107],
            ].map(([cx, cy]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={1.6} fill="#2b2a33" />
            ))}
          </>
        ),
      };
    }
    case 'phablette': {
      const d = phone({ x: 46, y: 4, w: 62, h: 108, rx: 8 }, 3.5);
      return { ...d, under: <rect x={112} y={18} width={4} height={84} rx={2} fill="#2b2a33" /> };
    }
    case 'pliable':
      return {
        bodies: [{ x: 30, y: 12, w: 100, h: 96, rx: 8 }],
        deco: (
          <>
            {screen(34, 16, 92, 88, 4, '#5ee0ff')}
            <path d="M80 14v92" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.4} />
          </>
        ),
      };
    default:
      return generic(shape);
  }
}

function drawingOf(arch: ArchId, shape: string): Drawing {
  switch (arch) {
    case 'calc':
      return calc(shape);
    case 'pc':
      return pc(shape);
    case 'console':
      return console_(shape);
    case 'server':
      return server(shape);
    case 'supercalc':
      return supercalc(shape);
    case 'portable':
      return portable(shape);
    case 'mobile':
      return mobile(shape);
    default:
      return generic(shape);
  }
}

/** Élément du boîtier avec sa couleur et sa finition. */
function Body({ b, hex, finish, gid }: { b: Box; hex: string; finish: string; gid: string }) {
  const rx = b.rx ?? 3;
  const clear = finish === 'translucide';
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={rx} fill={hex} fillOpacity={clear ? 0.55 : 1} stroke={INK} />
      {clear && b.w > 16 && b.h > 16 && <rect x={b.x + 6} y={b.y + 6} width={b.w - 12} height={b.h - 12} rx={2} fill="#2b7a4b" opacity={0.35} />}
      {finish === 'panneaux' && <rect x={b.x + b.w / 2} y={b.y} width={b.w / 2} height={b.h} rx={rx} fill="#ffffff" opacity={0.28} />}
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={rx} fill={`url(#${gid})`} />
      {finish === 'carbone' && <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={rx} fill={`url(#${gid}-weave)`} />}
      {finish === 'grille' && <rect x={b.x + 3} y={b.y + 3} width={b.w - 6} height={b.h - 6} rx={Math.max(0, rx - 2)} fill={`url(#${gid}-mesh)`} />}
      {finish === 'metal' &&
        Array.from({ length: Math.floor(b.h / 6) }, (_, i) => <line key={i} x1={b.x + 2} x2={b.x + b.w - 2} y1={b.y + 4 + i * 6} y2={b.y + 4 + i * 6} stroke="#ffffff" strokeOpacity={0.12} />)}
      {finish === 'bois' &&
        Array.from({ length: Math.max(1, Math.floor(b.h / 9)) }, (_, i) => (
          <path key={i} d={`M${b.x + 3} ${b.y + 5 + i * 9} q ${b.w / 4} 3 ${b.w / 2} 0 t ${b.w / 2 - 6} 0`} fill="none" stroke="#5a3a1a" strokeOpacity={0.3} />
        ))}
      {finish === 'cuir' && b.w > 8 && b.h > 8 && (
        <rect x={b.x + 2.5} y={b.y + 2.5} width={b.w - 5} height={b.h - 5} rx={Math.max(0, rx - 1.5)} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeDasharray="2 1.6" />
      )}
    </g>
  );
}

function Gradient({ id, finish }: { id: string; finish: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      {finish === 'alu' || finish === 'verre' ? (
        <>
          <stop offset="0" stopColor="#ffffff" stopOpacity={finish === 'verre' ? 0.75 : 0.55} />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity={0.05} />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity={finish === 'verre' ? 0.5 : 0.35} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.15} />
        </>
      ) : finish === 'metal' || finish === 'carbone' ? (
        <>
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.25} />
          <stop offset="1" stopColor="#000000" stopOpacity={finish === 'carbone' ? 0.45 : 0.2} />
        </>
      ) : finish === 'cuir' ? (
        <>
          <stop offset="0" stopColor="#000000" stopOpacity={0.05} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.3} />
        </>
      ) : (
        <>
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.08} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0.08} />
        </>
      )}
    </linearGradient>
  );
}

/** Détail posé sur l'élément principal. */
function Detail({ arch, detail, m, kbd }: { arch: ArchId; detail: string; m: Box; kbd?: Box }) {
  switch (detail) {
    case 'bandes':
      if (arch === 'mobile') return <rect x={m.x - 2} y={m.y - 2} width={m.w + 4} height={m.h + 4} rx={(m.rx ?? 3) + 2} fill="none" stroke="#d9822b" strokeWidth={3} />;
      if (arch === 'calc') return <rect x={m.x + m.w - 12} y={m.y + m.h - 14} width={8} height={8} rx={1.5} fill="#d9822b" />;
      return (
        <>
          <rect x={m.x + 4} y={m.y + 3} width={3} height={m.h - 6} fill="#ffffff" opacity={0.75} />
          <rect x={m.x + 9} y={m.y + 3} width={3} height={m.h - 6} fill="#ffffff" opacity={0.75} />
        </>
      );
    case 'logo':
      return <circle cx={m.x + m.w - 8} cy={m.y + 8} r={3.5} fill="none" stroke="#00000066" strokeWidth={1.5} />;
    case 'led':
      return (
        <>
          <rect x={m.x + 4} y={m.y + m.h - 3} width={m.w - 8} height={3} rx={1.5} fill="#5ee0ff" opacity={0.35} />
          <rect x={m.x + 6} y={m.y + m.h - 3} width={m.w - 12} height={1.6} rx={0.8} fill="#a8f2ff" />
        </>
      );
    case 'solaire':
      return (
        <g>
          <rect x={m.x + m.w / 2 - 14} y={m.y + 3} width={28} height={6} rx={1} fill="#3a2f4a" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${m.x + m.w / 2 - 14 + 7 * (i + 1)} ${m.y + 3}v6`} stroke="#8a7fb0" strokeWidth={0.6} />
          ))}
        </g>
      );
    case 'vibrations':
      return <path d={`M${m.x + m.w + 3} ${m.y + 6} q 4 6 0 12 M${m.x + m.w + 7} ${m.y + 3} q 6 9 0 18`} fill="none" stroke="#c8443a" strokeWidth={1.4} />;
    case 'voyants':
      return <>{leds(m.x + 8, m.y + m.h - 6, Math.min(8, Math.floor((m.w - 12) / 6)), 6, '#3ddc84')}</>;
    case 'banquette':
      return <rect x={m.x - 4} y={m.y + m.h - 8} width={m.w + 8} height={10} rx={5} fill="#d9822b" stroke={INK} />;
    case 'retro': {
      // Sur le clavier ; à défaut, sur le bas de l'élément principal.
      const k = kbd ?? (m.h > 24 ? { x: m.x, y: m.y + m.h - 18, w: m.w, h: 18 } : m);
      const pad = k.h >= 10 ? 2 : 1;
      return <rect x={k.x + 6} y={k.y + pad} width={k.w - 12} height={k.h - 2 * pad} rx={2} fill="#a8f2ff" opacity={0.45} />;
    }
    case 'empreinte':
      return (
        <g fill="none" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={0.9}>
          <circle cx={m.x + m.w / 2} cy={m.y + m.h - 12} r={5} />
          <circle cx={m.x + m.w / 2} cy={m.y + m.h - 12} r={3} />
          <circle cx={m.x + m.w / 2} cy={m.y + m.h - 12} r={1.2} />
        </g>
      );
    default:
      return null;
  }
}

/** Boîte de l'OS, en groupe SVG dans le repère 160 × 120. */
function OsArt({ style }: { style: Style }) {
  const st = styleOf('os');
  const hex = st.colors.find((c) => c.id === style.color)?.hex ?? '#9aa1a9';
  const detail = style.detail ?? 'aucun';
  const radius = style.shape === 'compact' ? 10 : style.shape === 'tour' ? 18 : style.shape === 'plat' ? 0 : 2;
  return (
    <g>
      <rect x={20} y={16} width={120} height={80} rx={6} fill="#2b2a33" />
      <rect x={26} y={22} width={108} height={64} rx={2} fill={hex} />
      <rect x={34} y={30} width={50} height={34} rx={radius / 3} fill="#fffaf1" opacity={style.shape === 'verre' ? 0.6 : 0.92} />
      <rect x={34} y={30} width={50} height={7} rx={radius / 3} fill="#2b2a33" opacity={style.shape === 'plat' ? 0.1 : 0.25} />
      {style.shape === 'verre' && <rect x={60} y={44} width={50} height={30} rx={4} fill="#ffffff" opacity={0.45} stroke="#ffffff" strokeOpacity={0.8} />}
      {style.shape === 'tour' && <circle cx={110} cy={52} r={12} fill="#ffd23f" />}
      {detail === 'bandes' && <circle cx={118} cy={36} r={7} fill="#ffd23f" stroke="#2b2a33" strokeWidth={1.5} />}
      {detail === 'logo' && <path d="M112 34v8 M116 31v14 M120 34v8" stroke="#fffaf1" strokeWidth={2} strokeLinecap="round" />}
      {detail === 'led' && <path d="M30 82h100" stroke="#5ee0ff" strokeWidth={3} strokeLinecap="round" />}
      <rect x={26} y={78} width={108} height={8} fill="#2b2a33" opacity={0.35} />
      <rect x={70} y={96} width={20} height={8} fill="#2b2a33" />
      <rect x={56} y={104} width={48} height={4} rx={2} fill="#2b2a33" />
      <text x={80} y={117} textAnchor="middle" fontSize={7} fill="#655c50">
        {st.finishes.find((f) => f.id === style.finish)?.label}
      </text>
    </g>
  );
}

/** Dessin du produit (fenêtre Esthétique, affiches du mur) : groupe SVG dans le repère 160 × 120. */
export function PreviewArt({ arch, style }: { arch: ArchId; style: Style }) {
  if (arch === 'os') return <OsArt style={style} />;
  const st = styleOf(arch);
  const detail = style.detail ?? 'aucun';
  const hex = st.colors.find((c) => c.id === style.color)?.hex ?? '#9aa1a9';
  const finish = style.finish;
  const gid = `g-fin-${arch}-${finish}`;
  const d = drawingOf(arch, style.shape);
  const m = d.main ?? d.bodies[0];
  const left = Math.min(...d.bodies.map((b) => b.x), m.x);
  const right = Math.max(...d.bodies.map((b) => b.x + b.w), m.x + m.w);
  return (
    <g>
      <defs>
        <Gradient id={gid} finish={finish} />
        <pattern id={`${gid}-weave`} width={6} height={6} patternUnits="userSpaceOnUse">
          <path d="M0 0h3v3H0z M3 3h3v3H3z" fill="#000000" opacity={0.22} />
        </pattern>
        <pattern id={`${gid}-mesh`} width={4} height={4} patternUnits="userSpaceOnUse">
          <circle cx={2} cy={2} r={0.9} fill="#000000" opacity={0.35} />
        </pattern>
      </defs>
      <ellipse cx={(left + right) / 2} cy={114} rx={(right - left) / 2 + 8} ry={4} fill="#00000018" />
      {d.under}
      {d.bodies.map((b, i) => (
        <Body key={i} b={b} hex={hex} finish={finish} gid={gid} />
      ))}
      {d.deco}
      <Detail arch={arch} detail={detail} m={m} kbd={d.kbd} />
    </g>
  );
}

export function Preview({ arch, style }: { arch: ArchId; style: Style }) {
  const st = styleOf(arch);
  const name = (list: { id: string; label: string }[], id: string | undefined) => list.find((x) => x.id === id)?.label;
  const detail = style.detail ?? 'aucun';
  const detailLabel = detail !== 'aucun' ? `, ${name(st.details, detail)?.toLowerCase()}` : '';
  const label = `Aperçu : ${name(st.shapes, style.shape)}, ${name(st.colors, style.color)?.toLowerCase()}, ${name(st.finishes, style.finish)?.toLowerCase()}${detailLabel}.`;
  return (
    <svg className="g-preview" viewBox="0 0 160 120" role="img" aria-label={label}>
      <PreviewArt arch={arch} style={style} />
    </svg>
  );
}
