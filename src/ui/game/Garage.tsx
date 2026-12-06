/**
 * Pièce isométrique en SVG (aucun WebGL) : garage, atelier puis usine (chaîne de montage).
 * Fondateur et employés à leur bureau ; chacun fait sortir ses propres bulles.
 * Repère : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels).
 * L'affichage ne décide de rien : il montre l'état du moteur. Les bulles Technique (bleues) et Design (orange)
 * sortent de l'écran chaque semaine de développement.
 */
import type { KeyboardEvent } from 'react';
import { styleOf, type LocationId } from '../../content/hardware';
import { activeContracts, calYear, devProducts, locationDef, seeded, type GameState, type Product } from '../../game/engine';
import { P, TH, TW, pts, wallMatrix } from './iso';
import { PreviewArt } from './Preview';
import { faceColors, protoVolumes } from './protoVolumes';

export type GarageTarget = 'desk' | 'bench' | 'wall';


interface Layout {
  w: number;
  d: number;
  h: number;
  /** Bureaux des employés (coin arrière du bureau). */
  seats: [number, number][];
  bench: [number, number];
  line: boolean;
  floor: string;
  floorLine: string;
  wallL: string;
  wallR: string;
  wallTop: string;
  plinthL: string;
  plinthR: string;
}

/** Disposition de chaque lieu ; le bureau du fondateur reste sous la fenêtre. */
const LAYOUT: Record<LocationId, Layout> = {
  garage: { w: 7, d: 6, h: 150, seats: [], bench: [4.3, 2.2], line: false, floor: '#f4b98a', floorLine: '#e9a777', wallL: '#5f9ea0', wallR: '#4f8b8e', wallTop: '#3f7275', plinthL: '#4c8487', plinthR: '#3f7679' },
  atelier: {
    w: 9,
    d: 7,
    h: 160,
    seats: [
      [2.6, 1.8],
      [0.25, 4.3],
      [2.6, 4.3],
      [4.95, 4.3],
    ],
    bench: [6.6, 1.6],
    line: false,
    floor: '#e7c99c',
    floorLine: '#d6b583',
    wallL: '#7d8fb8',
    wallR: '#6c7ea6',
    wallTop: '#55658a',
    plinthL: '#66779e',
    plinthR: '#5a6a90',
  },
  usine: {
    w: 12,
    d: 9,
    h: 175,
    seats: [
      [2.6, 2.2],
      [4.95, 2.2],
      [7.3, 2.2],
      [9.65, 2.2],
      [0.25, 4.9],
      [2.6, 4.9],
      [4.95, 4.9],
      [7.3, 4.9],
    ],
    bench: [9.6, 5.4],
    line: true,
    floor: '#cfd2c9',
    floorLine: '#bcc0b6',
    wallL: '#8d979c',
    wallR: '#7c868b',
    wallTop: '#636c71',
    plinthL: '#f2c230',
    plinthR: '#e0b020',
  },
};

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

interface Look {
  hoodie: string;
  shade: string;
  hair: string;
  skin: string;
}
const FOUNDER: Look = { hoodie: C.hoodie, shade: C.hoodieShade, hair: C.hair, skin: C.skin };
const HOODIES = [
  ['#e85d4a', '#c94a39'],
  ['#4f9d69', '#3d8155'],
  ['#7a5bd1', '#6247b3'],
  ['#2f8fd0', '#2276ad'],
  ['#e08a2e', '#c2741f'],
  ['#d45a91', '#b6477a'],
];
const HAIRS = ['#4a3020', '#1f1a17', '#a0642b', '#d9b26a', '#6b3a2a'];
const SKINS = ['#f0c19b', '#d9a07a', '#a8714f', '#7a4e34', '#f5d0b0'];
function lookOf(name: string): Look {
  const r = (k: string) => seeded(`look:${name}:${k}`);
  const h = HOODIES[Math.floor(r('h') * HOODIES.length)];
  return { hoodie: h[0], shade: h[1], hair: HAIRS[Math.floor(r('c') * HAIRS.length)], skin: SKINS[Math.floor(r('s') * SKINS.length)] };
}

/** Personne assise à son bureau (fondateur : sweat jaune). Origine aux pieds. */
function Founder({ look = FOUNDER, delay = 0 }: { look?: Look; delay?: number }) {
  const { hoodie, shade, hair, skin } = look;
  return (
    <g style={{ ['--g-delay' as string]: `${-delay}s` }}>
      <ellipse cx={0} cy={1} rx={13} ry={4.5} fill="#00000022" />
      <rect x={-4} y={-22} width={22} height={5} rx={2} fill="#5b6270" />
      <rect x={14} y={-46} width={5} height={28} rx={2} fill="#5b6270" />
      <rect x={4} y={-17} width={3} height={17} fill="#3d434d" />
      <rect x={-14} y={-24} width={20} height={8} rx={3} fill={C.jeans} />
      <rect x={-15} y={-18} width={7} height={18} rx={3} fill={C.jeans} />
      <rect x={-18} y={-3} width={10} height={4} rx={2} fill="#262a33" />
      <g transform="translate(2,-18)">
        <rect x={-11} y={-30} width={22} height={32} rx={8} fill={hoodie} />
        <path d="M-6 -29 Q0 -22 6 -29" stroke={shade} strokeWidth={2} fill="none" />
        <rect className="g-typing" x={-22} y={-24} width={18} height={7} rx={3.5} fill={shade} />
        <circle className="g-typing" cx={-23} cy={-20.5} r={3.5} fill={skin} />
        <g className="g-head">
          <circle cx={0} cy={-39} r={10} fill={skin} />
          <path d="M-10 -40 Q-9 -52 1 -51 Q11 -51 10 -40 Q6 -46 -1 -45 Q-7 -45 -10 -40Z" fill={hair} />
          <circle className="g-eye" cx={-4} cy={-38} r={1.3} fill="#2b2a33" />
          <path d="M-6 -33 Q-3 -31 -1 -33" stroke="#9b5b3a" strokeWidth={1.2} fill="none" />
        </g>
      </g>
    </g>
  );
}

/** Libellé du prototype : nom et forme choisie (lot 10). */
function protoLabel(p: Product): string {
  const shape = p.style && styleOf(p.arch).shapes.find((o) => o.id === p.style!.shape)?.label;
  return shape ? `prototype de « ${p.name} », ${shape.toLowerCase()}` : `prototype de « ${p.name} »`;
}

/** Prototype posé sur l'établi : volumes du produit aux couleurs choisies, ou en carton tant que le style n'est pas fixé. */
function Prototype({ p, bx, by }: { p: Product; bx: number; by: number }) {
  if (p.status === 'conception' || p.status === 'needHardware') return null;
  const st = styleOf(p.arch);
  const hex = p.style ? st.colors.find((c) => c.id === p.style!.color)?.hex ?? '#9aa1a9' : '#c9c2b6';
  const finish = p.style?.finish ?? 'plastique';
  const vols = protoVolumes(p.arch, p.style?.shape ?? 'compact');
  const top = Math.max(...vols.map((v) => v.z + v.h));
  return (
    <g className="g-proto" key={`${p.id}:${p.style ? 'style' : 'proto'}`}>
      {vols.map((v, i) => {
        const f = faceColors(hex, finish, v.tone);
        return (
          <g key={i} opacity={f.opacity < 1 ? f.opacity : undefined}>
            <Box x={bx + v.x} y={by + v.y} z={34 + v.z} w={v.w} d={v.d} h={v.h} top={f.top} left={f.left} right={f.right} stroke="#00000055" />
          </g>
        );
      })}
      {!p.style && <text x={P(bx, by, 34 + top + 10)[0]} y={P(bx, by, 34 + top + 10)[1]} fontSize={8} textAnchor="middle" fill="#5b4632">prototype</text>}
    </g>
  );
}

const CONFETTI = ['#e85d4a', '#f2c230', '#2f6fb3', '#3aa676', '#7a4fc4', '#e07b39'];

/** Sortie d'un produit : confettis au-dessus de son affiche et fans gagnés. */
function Confetti({ x, y, seed, fans }: { x: number; y: number; seed: string; fans: number }) {
  return (
    <g transform={`translate(${x}, ${y})`} aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + seeded(`${seed}:a${i}`) * 0.4;
        const r = 26 + seeded(`${seed}:r${i}`) * 26;
        return (
          <rect
            key={i}
            className="g-confetti"
            x={-1.5}
            y={-3}
            width={3}
            height={6}
            rx={1}
            fill={CONFETTI[i % CONFETTI.length]}
            style={{ ['--cx' as string]: `${Math.cos(a) * r}px`, ['--cy' as string]: `${Math.sin(a) * r * 0.7 - 18}px`, ['--rot' as string]: `${Math.round(seeded(`${seed}:t${i}`) * 540 - 270)}deg` }}
          />
        );
      })}
      {fans > 0 && (
        <text className="g-fans" y={-8} textAnchor="middle" fontSize={9}>
          +{fans.toLocaleString('fr-FR')} fans
        </text>
      )}
    </g>
  );
}

/** Bureau avec écran ; (x, y) = coin arrière gauche. La personne s'assoit devant. */
function Desk({ x, y, working, retro }: { x: number; y: number; working: boolean; retro: boolean }) {
  return (
    <>
      <Box x={x} y={y} w={0.12} d={1.6} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
      <Box x={x} y={y} w={0.95} d={1.6} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
      <Box x={x + 0.83} y={y} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
      <Box x={x + 0.83} y={y + 1.48} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
      <Box x={x + 0.15} y={y + 0.4} w={0.1} d={0.8} h={30} z={36} top="#2b2a33" left="#2b2a33" right="#3a3946" />
      <polygon className="g-screen" points={pts(P(x + 0.25, y + 0.45, 39), P(x + 0.25, y + 1.15, 39), P(x + 0.25, y + 1.15, 63), P(x + 0.25, y + 0.45, 63))} fill={retro ? (working ? '#7dff9a' : '#2f6b3a') : working ? '#ffd23f' : '#8fd3ff'} />
      <Box x={x + 0.45} y={y + 0.5} w={0.25} d={0.6} h={2} z={34} top="#dfe3e8" left="#c3c8cf" right="#aab0b8" />
    </>
  );
}

/** Chaîne de montage le long du mur du fond (usine) : tapis, bras et cartons qui avancent. */
function AssemblyLine({ w }: { w: number }) {
  const x0 = 2.4;
  const x1 = w - 0.4;
  const [dx, dy] = [P(x1 - x0 - 0.6, 0)[0] - P(0, 0)[0], P(x1 - x0 - 0.6, 0)[1] - P(0, 0)[1]];
  return (
    <g>
      <Box x={x0} y={0.3} w={x1 - x0} d={0.8} h={24} top="#3a3d42" left="#5b6270" right="#4a505c" />
      {Array.from({ length: Math.floor(x1 - x0) }, (_, i) => (
        <line key={i} x1={P(x0 + i + 0.5, 0.3, 24)[0]} y1={P(x0 + i + 0.5, 0.3, 24)[1]} x2={P(x0 + i + 0.5, 1.1, 24)[0]} y2={P(x0 + i + 0.5, 1.1, 24)[1]} stroke="#55595f" strokeWidth={1} />
      ))}
      <g className="g-belt" style={{ ['--bx' as string]: `${dx}px`, ['--by' as string]: `${dy}px` }}>
        {[0, 1, 2].map((i) => (
          <g key={i} className="g-belt-box" style={{ animationDelay: `${-i * 2}s` }}>
            <Box x={x0 + 0.1} y={0.45} z={24} w={0.5} d={0.5} h={14} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
          </g>
        ))}
      </g>
      {[0.33, 0.66].map((f) => {
        const x = x0 + (x1 - x0) * f;
        const [ax, ay] = P(x, 0.7, 70);
        const [bx, by] = P(x + 0.3, 0.7, 42);
        return (
          <g key={f}>
            <Box x={x - 0.15} y={0.1} w={0.3} d={0.2} h={74} top="#f2c230" left="#e0b020" right="#c99a12" />
            <line className="g-arm" x1={ax} y1={ay} x2={bx} y2={by} stroke="#f2c230" strokeWidth={5} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
}

export interface Bubble {
  key: string;
  /** 0 = fondateur, puis employés dans l'ordre de l'équipe. */
  seat: number;
  kind: 'tech' | 'design' | 'research';
  /** Décalage horizontal (px) et retard (fraction de semaine). */
  dx: number;
  delay: number;
}

export function Garage({ world, bubbles, working, speed, onOpen }: { world: GameState; bubbles: Bubble[]; working: boolean; speed: number; onOpen(t: GarageTarget): void }) {
  const L = LAYOUT[world.location];
  const ROOM = L;
  const released = world.products.filter((p) => p.status === 'market' || p.status === 'retired').slice(-3);
  const key = (fn: () => void) => (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fn();
    }
  };
  const devs = devProducts(world);
  const deal = activeContracts(world)[0];
  // Campagne ou stand payé la semaine écoulée ou celle-ci.
  const promo = world.ledger.some((e) => e.week >= world.week - 1 && (e.id.includes(':pub:') || e.id.endsWith(':stand')));
  const label = locationDef(world.location).label;
  const desc = `${label}. ${devs.length ? devs.map((p) => `« ${p.name} »`).join(' et ') + ' en développement.' : 'Aucun produit en développement.'}${deal ? ' Un contrat en cours sur le bureau.' : ''} ${world.staff.length} employé(s). ${released.length} produit(s) affiché(s) au mur.`;
  const [bx, by] = L.bench;
  const door = ROOM.d - 1.3;

  // Postes de travail : fondateur puis employés, dessinés de l'arrière vers l'avant.
  const desks = [
    { seat: 0, x: 0.25, y: 1.8, look: FOUNDER, name: 'Fondateur' },
    ...world.staff.slice(0, L.seats.length).map((e, i) => ({ seat: i + 1, x: L.seats[i][0], y: L.seats[i][1], look: e.role === 'chercheur' ? { ...lookOf(e.name), hoodie: '#f4f1ea', shade: '#d8d2c6' } : lookOf(e.name), name: e.role === 'chercheur' ? `${e.name}, chercheur` : e.name })),
  ].sort((a, b) => a.x + a.y - (b.x + b.y));
  const screenOf = (seat: number): [number, number] => {
    const d = desks.find((x) => x.seat === seat)!;
    return P(d.x + 0.25, d.y + 0.8, 66);
  };
  // Écrans à phosphore vert avant les interfaces graphiques (1984).
  const retro = calYear(world) < 1984;
  const vb = `${-ROOM.d * TW - 20} ${-ROOM.h - 40} ${(ROOM.w + ROOM.d) * TW + 40} ${(ROOM.w + ROOM.d) * TH + ROOM.h + 60}`;

  return (
    <svg className={`garage g-loc-${world.location}${working ? ' is-working' : ''}`} viewBox={vb} role="group" aria-label={desc} style={{ ['--g-speed' as string]: String(speed) }}>
      {/* sol */}
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, ROOM.d), P(0, ROOM.d))} fill={L.floor} />
      {Array.from({ length: ROOM.w - 1 }, (_, i) => (
        <line key={`fx${i}`} x1={P(i + 1, 0)[0]} y1={P(i + 1, 0)[1]} x2={P(i + 1, ROOM.d)[0]} y2={P(i + 1, ROOM.d)[1]} stroke={L.floorLine} strokeWidth={0.7} />
      ))}
      {Array.from({ length: ROOM.d - 1 }, (_, i) => (
        <line key={`fy${i}`} x1={P(0, i + 1)[0]} y1={P(0, i + 1)[1]} x2={P(ROOM.w, i + 1)[0]} y2={P(ROOM.w, i + 1)[1]} stroke={L.floorLine} strokeWidth={0.7} />
      ))}
      {L.line && <polygon points={pts(P(1.9, 1.6), P(ROOM.w - 0.2, 1.6), P(ROOM.w - 0.2, 1.75), P(1.9, 1.75))} fill="#f2c230" />}
      {/* murs */}
      <polygon points={pts(P(0, 0), P(0, ROOM.d), P(0, ROOM.d, ROOM.h), P(0, 0, ROOM.h))} fill={L.wallL} />
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, 0, ROOM.h), P(0, 0, ROOM.h))} fill={L.wallR} />
      <polygon points={pts(P(0, ROOM.d, ROOM.h), P(0, 0, ROOM.h), P(-0.25, -0.25, ROOM.h), P(-0.25, ROOM.d, ROOM.h))} fill={L.wallTop} />
      <polygon points={pts(P(0, 0, ROOM.h), P(ROOM.w, 0, ROOM.h), P(ROOM.w, -0.25, ROOM.h), P(-0.25, -0.25, ROOM.h))} fill={L.wallTop} />
      <polygon points={pts(P(0, 0), P(0, ROOM.d), P(0, ROOM.d, 6), P(0, 0, 6))} fill={L.plinthL} />
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, 0, 6), P(0, 0, 6))} fill={L.plinthR} />

      {/* fenêtre (mur gauche) */}
      <WallL y0={1.6} y1={3.4} z0={58} z1={118} fill="#fdf6e3" stroke="#2f5d60" />
      <WallL y0={1.7} y1={3.3} z0={63} z1={113} fill="#bfe3f2" />
      <line x1={P(0, 2.5, 63)[0]} y1={P(0, 2.5, 63)[1]} x2={P(0, 2.5, 113)[0]} y2={P(0, 2.5, 113)[1]} stroke="#fdf6e3" strokeWidth={2} />
      <line x1={P(0, 1.7, 88)[0]} y1={P(0, 1.7, 88)[1]} x2={P(0, 3.3, 88)[0]} y2={P(0, 3.3, 88)[1]} stroke="#fdf6e3" strokeWidth={2} />
      {/* porte */}
      <WallL y0={door} y1={door + 1} z0={0} z1={104} fill="#e7d3b4" stroke="#8c6b43" />
      <circle cx={P(0, door + 0.15, 50)[0]} cy={P(0, door + 0.15, 50)[1]} r={2.2} fill="#8c6b43" />

      {/* affiches des produits sortis (mur droit) */}
      <g role="button" tabIndex={0} aria-label={`Mur des produits : ${released.length ? released.map((p) => `« ${p.name} »`).join(', ') : 'aucun produit'}. Ouvrir les statistiques.`} className="g-hit" onClick={() => onOpen('wall')} onKeyDown={key(() => onOpen('wall'))}>
        {[0, 1, 2].map((i) => {
          const p = released[i];
          const x0 = (L.line ? 2.6 : 0.6) + i * 1.45;
          const z0 = L.line ? 92 : 72;
          const [cx, cy] = P(x0 + 0.65, 0, z0 + 70);
          const fresh = p && p.releaseWeek !== null && world.week - p.releaseWeek <= 1;
          const sold = p?.history.find((h) => h.week === world.week - 1)?.units ?? 0;
          return p ? (
            <g key={p.id}>
              <g className={fresh ? 'g-poster is-new' : 'g-poster'}>
                <WallR x0={x0} x1={x0 + 1.3} z0={z0} z1={z0 + 70} fill={['#b0412d', '#2f5e9e', '#5f45a3'][i]} stroke="#fdf6e3" />
                <WallR x0={x0 + 0.08} x1={x0 + 1.22} z0={z0 + 6} z1={z0 + 66} fill="#fdf6e3" />
                {p.style && (
                  <g transform={wallMatrix(x0 + 0.1, 1.1, z0 + 64, 27)}>
                    <PreviewArt arch={p.arch} style={p.style} />
                  </g>
                )}
                <text x={P(x0 + 0.65, 0, z0 + 18)[0]} y={P(x0 + 0.65, 0, z0 + 18)[1] + 3} fontSize={7} textAnchor="middle" fill="#2b2a33">
                  {p.score}/10
                </text>
              </g>
              {fresh && <Confetti x={cx} y={cy} seed={p.id} fans={p.fansGained} />}
              {sold > 0 && p.status === 'market' && (
                <g key={`coin-${world.week}`} className="g-coin" transform={`translate(${cx}, ${cy})`} aria-hidden="true">
                  <circle r={5} />
                  <text y={2.5} textAnchor="middle" fontSize={7}>
                    €
                  </text>
                </g>
              )}
            </g>
          ) : (
            <WallR key={i} x0={x0} x1={x0 + 1.3} z0={z0} z1={z0 + 70} fill="none" stroke="#ffffff55" dash />
          );
        })}
      </g>

      {/* étagère du fond */}
      <Box x={0} y={0.25} w={0.5} d={1.1} h={92} top={C.woodTop} left={C.wood} right={C.woodSide} />
      <Box x={0.05} y={0.4} w={0.4} d={0.35} h={22} z={40} top="#e6bc80" left="#d7a565" right="#b8864a" />
      <Box x={0.05} y={0.85} w={0.4} d={0.35} h={16} z={66} top="#9bc4e2" left="#7fb2e5" right="#5f93c4" />

      {L.line && <AssemblyLine w={ROOM.w} />}

      {/* bureaux : fondateur et employés */}
      {desks.map((d) => (
        <g key={d.seat}>
          {d.seat === 0 ? (
            <g role="button" tabIndex={0} aria-label="Bureau : statistiques, journal et partie" className="g-hit" onClick={() => onOpen('desk')} onKeyDown={key(() => onOpen('desk'))}>
              <Desk x={d.x} y={d.y} working={working} retro={retro} />
              <Box x={d.x + 0.5} y={d.y + 1.3} w={0.2} d={0.2} h={10} z={34} top="#e85d4a" left="#c94a39" right="#a83c2e" />
              {deal && (
                <g className="g-folder">
                  <Box x={d.x + 0.42} y={d.y + 0.05} w={0.4} d={0.32} h={3} z={34} top="#e9c46a" left="#d4a94a" right="#b98f35" />
                  <Box x={d.x + 0.47} y={d.y + 0.09} w={0.3} d={0.24} h={0.6} z={37} top="#fdf6e3" left="#e6dcc6" right="#d8ccb2" />
                </g>
              )}
            </g>
          ) : (
            <g aria-label={d.name}>
              <Desk x={d.x} y={d.y} working={working} retro={retro} />
            </g>
          )}
          <g transform={`translate(${P(d.x + 1.45, d.y + 0.9)[0]}, ${P(d.x + 1.45, d.y + 0.9)[1]})`}>
            <Founder look={d.look} delay={d.seat * 0.37} />
          </g>
        </g>
      ))}

      {/* établi et prototypes */}
      <g role="button" tabIndex={0} aria-label={devs.length ? `Établi : ${devs.slice(0, 2).map(protoLabel).join(', ')}.` : 'Établi vide.'} className="g-hit" onClick={() => onOpen('bench')} onKeyDown={key(() => onOpen('bench'))}>
        <Box x={bx} y={by} w={1.6} d={1.1} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
        <Box x={bx + 0.05} y={by + 0.95} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={bx + 1.45} y={by + 0.95} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={bx + 1.45} y={by + 0.05} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        {devs.length < 2 && <Box x={bx + 0.15} y={by + 0.15} w={0.35} d={0.25} h={6} z={34} top="#9aa1a9" left="#7d848c" right="#656b72" />}
        {devs.slice(0, 2).map((p, i) => (
          <Prototype key={p.id} p={p} bx={bx + (devs.length > 1 ? 0.45 + i * 0.7 : 0.9)} by={by + 0.55} />
        ))}
      </g>

      {/* mégaphone : campagne ou stand payé cette semaine */}
      {promo && (
        <g key={`mega-${world.week}`} className="g-mega" transform={`translate(${P(bx + 0.25, by + 0.25, 40)[0]}, ${P(bx + 0.25, by + 0.25, 40)[1]})`} aria-hidden="true">
          <polygon points="-6,-3 6,-9 6,9 -6,3" fill="#e85d4a" stroke="#a83c2e" strokeWidth={1} />
          <rect x={-10} y={-3} width={4} height={6} rx={1} fill="#2b2a33" />
          <path className="g-mega-wave" d="M10,-6 Q14,0 10,6 M14,-10 Q20,0 14,10" fill="none" stroke="#e85d4a" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      )}

      {/* bulles de développement, au-dessus de l'écran de chacun */}
      <g aria-hidden="true">
        {bubbles.map((b) => {
          if (!desks.some((d) => d.seat === b.seat)) return null;
          const [sx, sy] = screenOf(b.seat);
          return (
            <g key={b.key} transform={`translate(${sx}, ${sy})`}>
              <g className={`g-bubble g-bubble-${b.kind}`} style={{ ['--dx' as string]: `${b.dx}px`, animationDelay: `calc(${b.delay} * var(--g-week))` }}>
                <circle r={7} />
                <text y={3} textAnchor="middle" fontSize={8}>
                  {b.kind === 'tech' ? 'T' : b.kind === 'design' ? 'D' : 'R'}
                </text>
              </g>
            </g>
          );
        })}
      </g>

      {/* cartons à l'avant */}
      <Box x={ROOM.w - 1.4} y={ROOM.d - 1.5} w={0.8} d={0.7} h={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={ROOM.w - 1.25} y={ROOM.d - 1.4} w={0.55} d={0.5} h={20} z={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={ROOM.w - 0.55} y={ROOM.d - 1.0} w={0.45} d={0.5} h={18} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
    </svg>
  );
}
