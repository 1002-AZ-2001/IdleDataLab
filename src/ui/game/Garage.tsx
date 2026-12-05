/**
 * Garage isométrique en SVG (aucun WebGL) : murs bleu-vert, sol abricot, bureau, établi et fondateur.
 * Repère : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels).
 * L'affichage ne décide de rien : il montre l'état du moteur. Les bulles Technique (bleues) et Design (orange)
 * sortent de l'écran chaque semaine de développement.
 */
import type { KeyboardEvent } from 'react';
import { styleOf } from '../../content/hardware';
import { devProduct, type GameState } from '../../game/engine';

export type GarageTarget = 'desk' | 'bench' | 'wall';

const TW = 32;
const TH = 16;
function P(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}
const pts = (...ps: [number, number][]) => ps.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');

const ROOM = { w: 7, d: 6, h: 150 };

/** Boîte isométrique : dessus, face gauche (+y) et face droite (+x). */
function Box({ x, y, z = 0, w, d, h, top, left, right, stroke = '#00000022' }: { x: number; y: number; z?: number; w: number; d: number; h: number; top: string; left: string; right: string; stroke?: string }) {
  return (
    <g stroke={stroke} strokeWidth={0.8} strokeLinejoin="round">
      <polygon points={pts(P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={left} />
      <polygon points={pts(P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h))} fill={right} />
      <polygon points={pts(P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={top} />
    </g>
  );
}

/** Rectangle plaqué sur le mur du fond droit (plan y = 0). */
function WallR({ x0, x1, z0, z1, fill, stroke, dash }: { x0: number; x1: number; z0: number; z1: number; fill: string; stroke?: string; dash?: boolean }) {
  return <polygon points={pts(P(x0, 0, z0), P(x1, 0, z0), P(x1, 0, z1), P(x0, 0, z1))} fill={fill} stroke={stroke} strokeDasharray={dash ? '4 3' : undefined} />;
}

/** Rectangle plaqué sur le mur du fond gauche (plan x = 0). */
function WallL({ y0, y1, z0, z1, fill, stroke }: { y0: number; y1: number; z0: number; z1: number; fill: string; stroke?: string }) {
  return <polygon points={pts(P(0, y0, z0), P(0, y1, z0), P(0, y1, z1), P(0, y0, z1))} fill={fill} stroke={stroke} />;
}

const C = {
  floor: '#f4b98a',
  floorLine: '#e9a777',
  wallL: '#5f9ea0',
  wallR: '#4f8b8e',
  wallTop: '#3f7275',
  wood: '#c98a52',
  woodSide: '#a96f3d',
  woodTop: '#dca06a',
  carton: '#d7a565',
  cartonSide: '#b8864a',
  cartonTop: '#e6bc80',
  hoodie: '#f5c518',
  hoodieShade: '#d9a90b',
  jeans: '#35507a',
  skin: '#f0c19b',
  hair: '#4a3020',
};

/** Fondateur assis à son bureau, sweat jaune. Origine aux pieds. */
function Founder() {
  return (
    <g>
      <ellipse cx={0} cy={1} rx={13} ry={4.5} fill="#00000022" />
      <rect x={-4} y={-22} width={22} height={5} rx={2} fill="#5b6270" />
      <rect x={14} y={-46} width={5} height={28} rx={2} fill="#5b6270" />
      <rect x={4} y={-17} width={3} height={17} fill="#3d434d" />
      <rect x={-14} y={-24} width={20} height={8} rx={3} fill={C.jeans} />
      <rect x={-15} y={-18} width={7} height={18} rx={3} fill={C.jeans} />
      <rect x={-18} y={-3} width={10} height={4} rx={2} fill="#262a33" />
      <g transform="translate(2,-18)">
        <rect x={-11} y={-30} width={22} height={32} rx={8} fill={C.hoodie} />
        <path d="M-6 -29 Q0 -22 6 -29" stroke={C.hoodieShade} strokeWidth={2} fill="none" />
        <rect className="g-typing" x={-22} y={-24} width={18} height={7} rx={3.5} fill={C.hoodieShade} />
        <circle className="g-typing" cx={-23} cy={-20.5} r={3.5} fill={C.skin} />
        <circle cx={0} cy={-39} r={10} fill={C.skin} />
        <path d="M-10 -40 Q-9 -52 1 -51 Q11 -51 10 -40 Q6 -46 -1 -45 Q-7 -45 -10 -40Z" fill={C.hair} />
        <circle cx={-4} cy={-38} r={1.3} fill="#2b2a33" />
        <path d="M-6 -33 Q-3 -31 -1 -33" stroke="#9b5b3a" strokeWidth={1.2} fill="none" />
      </g>
    </g>
  );
}

/** Prototype posé sur l'établi : boîtier aux couleurs choisies, ou carton tant que le style n'est pas fixé. */
function Prototype({ world }: { world: GameState }) {
  const p = devProduct(world);
  if (!p || p.status === 'conception' || p.status === 'needHardware') return null;
  const st = styleOf(p.arch);
  const color = p.style ? st.colors.find((c) => c.id === p.style!.color)?.hex ?? '#9aa1a9' : '#c9c2b6';
  const shape = p.style?.shape ?? 'tour';
  const [w, d, h] = p.arch === 'os' ? [0.5, 0.12, 30] : shape === 'rack' ? [0.9, 0.55, 14] : shape === 'compact' ? [0.45, 0.45, 22] : [0.4, 0.7, 40];
  return (
    <g className="g-proto">
      <Box x={4.9 - w / 2 + 0.3} y={2.75 - d / 2} z={34} w={w} d={d} h={h} top={color} left={color} right={color} stroke="#00000055" />
      {!p.style && <text x={P(5.2, 2.75, 34 + h + 10)[0]} y={P(5.2, 2.75, 34 + h + 10)[1]} fontSize={8} textAnchor="middle" fill="#5b4632">prototype</text>}
    </g>
  );
}

export interface Bubble {
  key: string;
  kind: 'tech' | 'design';
  /** Décalage horizontal (px) et retard (fraction de semaine). */
  dx: number;
  delay: number;
}

export function Garage({ world, bubbles, working, speed, onOpen }: { world: GameState; bubbles: Bubble[]; working: boolean; speed: number; onOpen(t: GarageTarget): void }) {
  const released = world.products.filter((p) => p.status === 'market' || p.status === 'retired').slice(-3);
  const key = (fn: () => void) => (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fn();
    }
  };
  const screen = P(0.5, 2.6, 66);
  const dev = devProduct(world);
  const desc = `Garage. ${dev ? `« ${dev.name} » en développement.` : 'Aucun produit en développement.'} ${released.length} produit(s) affiché(s) au mur.`;

  return (
    <svg className={`garage${working ? ' is-working' : ''}`} viewBox="-222 -190 470 420" role="group" aria-label={desc} style={{ ['--g-speed' as string]: String(speed) }}>
      {/* sol */}
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, ROOM.d), P(0, ROOM.d))} fill={C.floor} />
      {Array.from({ length: ROOM.w - 1 }, (_, i) => (
        <line key={`fx${i}`} x1={P(i + 1, 0)[0]} y1={P(i + 1, 0)[1]} x2={P(i + 1, ROOM.d)[0]} y2={P(i + 1, ROOM.d)[1]} stroke={C.floorLine} strokeWidth={0.7} />
      ))}
      {Array.from({ length: ROOM.d - 1 }, (_, i) => (
        <line key={`fy${i}`} x1={P(0, i + 1)[0]} y1={P(0, i + 1)[1]} x2={P(ROOM.w, i + 1)[0]} y2={P(ROOM.w, i + 1)[1]} stroke={C.floorLine} strokeWidth={0.7} />
      ))}
      {/* murs */}
      <polygon points={pts(P(0, 0), P(0, ROOM.d), P(0, ROOM.d, ROOM.h), P(0, 0, ROOM.h))} fill={C.wallL} />
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, 0, ROOM.h), P(0, 0, ROOM.h))} fill={C.wallR} />
      <polygon points={pts(P(0, ROOM.d, ROOM.h), P(0, 0, ROOM.h), P(-0.25, -0.25, ROOM.h), P(-0.25, ROOM.d, ROOM.h))} fill={C.wallTop} />
      <polygon points={pts(P(0, 0, ROOM.h), P(ROOM.w, 0, ROOM.h), P(ROOM.w, -0.25, ROOM.h), P(-0.25, -0.25, ROOM.h))} fill={C.wallTop} />
      <polygon points={pts(P(0, 0), P(0, ROOM.d), P(0, ROOM.d, 6), P(0, 0, 6))} fill="#4c8487" />
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, 0, 6), P(0, 0, 6))} fill="#3f7679" />

      {/* fenêtre (mur gauche) */}
      <WallL y0={1.6} y1={3.4} z0={58} z1={118} fill="#fdf6e3" stroke="#2f5d60" />
      <WallL y0={1.7} y1={3.3} z0={63} z1={113} fill="#bfe3f2" />
      <line x1={P(0, 2.5, 63)[0]} y1={P(0, 2.5, 63)[1]} x2={P(0, 2.5, 113)[0]} y2={P(0, 2.5, 113)[1]} stroke="#fdf6e3" strokeWidth={2} />
      <line x1={P(0, 1.7, 88)[0]} y1={P(0, 1.7, 88)[1]} x2={P(0, 3.3, 88)[0]} y2={P(0, 3.3, 88)[1]} stroke="#fdf6e3" strokeWidth={2} />
      {/* porte */}
      <WallL y0={4.5} y1={5.5} z0={0} z1={104} fill="#e7d3b4" stroke="#8c6b43" />
      <circle cx={P(0, 4.65, 50)[0]} cy={P(0, 4.65, 50)[1]} r={2.2} fill="#8c6b43" />

      {/* affiches des produits sortis (mur droit) */}
      <g role="button" tabIndex={0} aria-label={`Mur des produits : ${released.length} produit(s). Ouvrir les statistiques.`} className="g-hit" onClick={() => onOpen('wall')} onKeyDown={key(() => onOpen('wall'))}>
        {[0, 1, 2].map((i) => {
          const p = released[i];
          const x0 = 0.6 + i * 0.85;
          return p ? (
            <g key={i}>
              <WallR x0={x0} x1={x0 + 0.68} z0={72} z1={126} fill={['#b0412d', '#2f5e9e', '#5f45a3'][i]} stroke="#fdf6e3" />
              <WallR x0={x0 + 0.08} x1={x0 + 0.6} z0={82} z1={112} fill="#fdf6e3" />
              <text x={P(x0 + 0.34, 0, 97)[0]} y={P(x0 + 0.34, 0, 97)[1] + 3} fontSize={6} textAnchor="middle" fill="#2b2a33">
                {p.score}/10
              </text>
            </g>
          ) : (
            <WallR key={i} x0={x0} x1={x0 + 0.68} z0={72} z1={126} fill="none" stroke="#ffffff55" dash />
          );
        })}
      </g>

      {/* étagère du fond */}
      <Box x={0} y={0.25} w={0.5} d={1.1} h={92} top={C.woodTop} left={C.wood} right={C.woodSide} />
      <Box x={0.05} y={0.4} w={0.4} d={0.35} h={22} z={40} top="#e6bc80" left="#d7a565" right="#b8864a" />
      <Box x={0.05} y={0.85} w={0.4} d={0.35} h={16} z={66} top="#9bc4e2" left="#7fb2e5" right="#5f93c4" />

      {/* établi et prototype */}
      <g role="button" tabIndex={0} aria-label={dev ? `Établi : prototype de « ${dev.name} ».` : 'Établi vide.'} className="g-hit" onClick={() => onOpen('bench')} onKeyDown={key(() => onOpen('bench'))}>
        <Box x={4.3} y={2.2} w={1.6} d={1.1} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
        <Box x={4.35} y={3.15} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={5.75} y={3.15} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={5.75} y={2.25} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={4.45} y={2.35} w={0.35} d={0.25} h={6} z={34} top="#9aa1a9" left="#7d848c" right="#656b72" />
        <Prototype world={world} />
      </g>

      {/* bureau du fondateur, sous la fenêtre */}
      <g role="button" tabIndex={0} aria-label="Bureau : statistiques, journal et partie" className="g-hit" onClick={() => onOpen('desk')} onKeyDown={key(() => onOpen('desk'))}>
        <Box x={0.25} y={1.8} w={0.12} d={1.6} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={0.25} y={1.8} w={0.95} d={1.6} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
        <Box x={1.08} y={1.8} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={1.08} y={3.28} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={0.4} y={2.2} w={0.1} d={0.8} h={30} z={36} top="#2b2a33" left="#2b2a33" right="#3a3946" />
        <polygon className="g-screen" points={pts(P(0.5, 2.25, 39), P(0.5, 2.95, 39), P(0.5, 2.95, 63), P(0.5, 2.25, 63))} fill={working ? '#ffd23f' : '#8fd3ff'} />
        <Box x={0.7} y={2.3} w={0.25} d={0.6} h={2} z={34} top="#dfe3e8" left="#c3c8cf" right="#aab0b8" />
        <Box x={0.75} y={3.1} w={0.2} d={0.2} h={10} z={34} top="#e85d4a" left="#c94a39" right="#a83c2e" />
      </g>

      <g transform={`translate(${P(1.7, 2.7)[0]}, ${P(1.7, 2.7)[1]})`}>
        <Founder />
      </g>

      {/* bulles de développement */}
      <g aria-hidden="true" transform={`translate(${screen[0]}, ${screen[1]})`}>
        {bubbles.map((b) => (
          <g key={b.key} className={`g-bubble g-bubble-${b.kind}`} style={{ ['--dx' as string]: `${b.dx}px`, animationDelay: `calc(${b.delay} * var(--g-week))` }}>
            <circle r={7} />
            <text y={3} textAnchor="middle" fontSize={8}>
              {b.kind === 'tech' ? 'T' : 'D'}
            </text>
          </g>
        ))}
      </g>

      {/* cartons à l'avant */}
      <Box x={5.6} y={4.5} w={0.8} d={0.7} h={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={5.75} y={4.6} w={0.55} d={0.5} h={20} z={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={6.45} y={5.0} w={0.45} d={0.5} h={18} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
    </svg>
  );
}
