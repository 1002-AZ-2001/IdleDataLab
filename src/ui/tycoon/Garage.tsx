/**
 * Garage isométrique en SVG (aucun WebGL) : murs bleu-vert, sol abricot, bureau, baies et fondateur.
 * Repère : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels).
 * L'affichage ne décide de rien : il montre l'état du moteur et la séquence en cours.
 */
import type { KeyboardEvent, ReactNode } from 'react';
import { EQUIPMENT, RECRUIT } from '../../content/tycoon';
import { activeProject, type Equipment, type TycoonState } from '../../tycoon/engine';

export type Pose = 'desk' | 'walk' | 'rack';
export type Spot = 'desk' | 'rackA' | 'rackB';
export type GarageTarget = 'desk' | 'rack' | 'portfolio';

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
  rack: '#2a2f38',
  rackSide: '#1d2129',
  rackTop: '#3a414d',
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

const KIND_FILL: Record<string, string> = { host: '#7fb2e5', nas: '#9ad08f', copy: '#e6a36b' };

/** Personnage cartoon : sweat jaune. Origine aux pieds. */
function Founder({ pose, hair = C.hair, hoodie = C.hoodie, shade = C.hoodieShade, facing = 1 }: { pose: Pose; hair?: string; hoodie?: string; shade?: string; facing?: 1 | -1 }) {
  const seated = pose === 'desk';
  return (
    <g transform={`scale(${facing},1)`}>
      <ellipse cx={0} cy={1} rx={13} ry={4.5} fill="#00000022" />
      {seated ? (
        <>
          {/* chaise */}
          <rect x={-4} y={-22} width={22} height={5} rx={2} fill="#5b6270" />
          <rect x={14} y={-46} width={5} height={28} rx={2} fill="#5b6270" />
          <rect x={4} y={-17} width={3} height={17} fill="#3d434d" />
          {/* jambes pliées vers le bureau */}
          <rect x={-14} y={-24} width={20} height={8} rx={3} fill={C.jeans} />
          <rect x={-15} y={-18} width={7} height={18} rx={3} fill={C.jeans} />
          <rect x={-18} y={-3} width={10} height={4} rx={2} fill="#262a33" />
        </>
      ) : (
        <g className={pose === 'walk' ? 'g-legs-walk' : undefined}>
          <rect className="g-leg-a" x={-7} y={-24} width={6} height={24} rx={3} fill={C.jeans} />
          <rect className="g-leg-b" x={1} y={-24} width={6} height={24} rx={3} fill={C.jeans} />
          <rect x={-9} y={-3} width={8} height={4} rx={2} fill="#262a33" />
          <rect x={1} y={-3} width={8} height={4} rx={2} fill="#262a33" />
        </g>
      )}
      <g transform={seated ? 'translate(2,-18)' : 'translate(0,-22)'}>
        <rect x={-11} y={-30} width={22} height={32} rx={8} fill={hoodie} />
        <path d="M-6 -29 Q0 -22 6 -29" stroke={shade} strokeWidth={2} fill="none" />
        <line x1={-2} y1={-25} x2={-3} y2={-17} stroke={shade} strokeWidth={1.4} />
        <line x1={2} y1={-25} x2={3} y2={-17} stroke={shade} strokeWidth={1.4} />
        {/* bras */}
        {pose === 'rack' ? (
          <>
            <rect x={-17} y={-44} width={7} height={22} rx={3.5} fill={hoodie} transform="rotate(18 -13 -22)" />
            <circle cx={-19} cy={-44} r={3.5} fill={C.skin} />
            <rect x={9} y={-28} width={7} height={22} rx={3.5} fill={shade} />
          </>
        ) : seated ? (
          <>
            <rect x={-22} y={-24} width={18} height={7} rx={3.5} fill={shade} />
            <circle cx={-23} cy={-20.5} r={3.5} fill={C.skin} />
          </>
        ) : (
          <>
            <rect className="g-arm-a" x={-16} y={-28} width={7} height={22} rx={3.5} fill={shade} />
            <rect className="g-arm-b" x={9} y={-28} width={7} height={22} rx={3.5} fill={shade} />
          </>
        )}
        {/* tête */}
        <circle cx={0} cy={-39} r={10} fill={C.skin} />
        <path d="M-10 -40 Q-9 -52 1 -51 Q11 -51 10 -40 Q6 -46 -1 -45 Q-7 -45 -10 -40Z" fill={hair} />
        <circle cx={-4} cy={-38} r={1.3} fill="#2b2a33" />
        <path d="M-6 -33 Q-3 -31 -1 -33" stroke="#9b5b3a" strokeWidth={1.2} fill="none" />
      </g>
    </g>
  );
}

const SPOT: Record<Spot, [number, number]> = {
  desk: [1.7, 2.7],
  rackA: [4.1, 1.75],
  rackB: [5.8, 1.75],
};

const RACK_A_X = 3.5;
const RACK_B_X = 5.25;

function Rack({ x, machines, hidden, down, label, onActivate, focusProject }: { x: number; machines: Equipment[]; hidden: Set<string>; down: boolean; label: string; onActivate(): void; focusProject: Set<string> }) {
  let z = 10;
  const strips: ReactNode[] = [];
  for (const e of machines) {
    const u = EQUIPMENT[e.kind].u;
    const h = u * 12 - 2;
    const show = !hidden.has(e.id);
    strips.push(
      <g key={e.id} className={show ? 'g-machine' : 'g-machine is-hidden'} opacity={down ? 0.35 : 1}>
        <polygon points={pts(P(x + 0.08, 1, z), P(x + 0.92, 1, z), P(x + 0.92, 1, z + h), P(x + 0.08, 1, z + h))} fill={KIND_FILL[e.kind]} stroke="#00000044" strokeWidth={0.6} />
        <circle cx={P(x + 0.8, 1, z + h / 2)[0]} cy={P(x + 0.8, 1, z + h / 2)[1]} r={1.8} fill={down ? '#555' : focusProject.has(e.id) ? '#ffd23f' : '#3ddc84'} className={down ? undefined : 'g-led'} />
        <text x={P(x + 0.14, 1, z + h / 2)[0]} y={P(x + 0.14, 1, z + h / 2)[1] + 2.5} fontSize={6.5} fill="#1c2430" transform={`rotate(26.57 ${P(x + 0.14, 1, z + h / 2)[0]} ${P(x + 0.14, 1, z + h / 2)[1]})`}>
          {e.label}
        </text>
      </g>,
    );
    z += u * 12;
  }
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      onActivate();
    }
  };
  return (
    <g role="button" tabIndex={0} aria-label={label} className="g-hit" onClick={onActivate} onKeyDown={onKey}>
      <Box x={x} y={0} w={1} d={1} h={112} top={C.rackTop} left={C.rack} right={C.rackSide} />
      {strips}
    </g>
  );
}

export function Garage({
  world,
  wall,
  pose,
  at,
  hidden,
  cut,
  live,
  speed,
  onOpen,
}: {
  world: TycoonState;
  /** État affiché au mur (affiches, recrue) : celui d'avant la décision pendant une séquence. */
  wall: TycoonState;
  pose: Pose;
  at: Spot;
  hidden: Set<string>;
  cut: boolean;
  live: boolean;
  speed: number;
  onOpen(target: GarageTarget): void;
}) {
  const onA = world.equipment.filter((e) => e.slot === 'A1');
  const onB = world.equipment.filter((e) => e.slot === 'B1');
  const posters = wall.projects.filter((p) => p.status === 'delivered');
  const active = activeProject(world);
  const focus = new Set(active?.equipIds ?? []);
  const [fx, fy] = SPOT[at];
  const [cx, cy] = P(fx, fy);
  const key = (fn: () => void) => (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fn();
    }
  };
  const desc = `Garage : ${onA.length} machine(s) sur le circuit A, ${world.rackB ? `${onB.length} sur le circuit B` : 'emplacement B vide'}.${world.recruit.hired ? ` ${RECRUIT.name} travaille au second bureau.` : ''}`;

  return (
    <svg className={`garage${cut ? ' is-cut' : ''}${live ? ' is-live' : ''}`} viewBox="-222 -190 470 420" role="group" aria-label={desc} style={{ ['--g-speed' as string]: String(speed) }}>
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
      {/* plinthes */}
      <polygon points={pts(P(0, 0), P(0, ROOM.d), P(0, ROOM.d, 6), P(0, 0, 6))} fill="#4c8487" />
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, 0, 6), P(0, 0, 6))} fill="#3f7679" />

      {/* fenêtre (mur gauche) */}
      <WallL y0={1.6} y1={3.4} z0={58} z1={118} fill="#fdf6e3" stroke="#2f5d60" />
      <WallL y0={1.7} y1={3.3} z0={63} z1={113} fill="#bfe3f2" />
      <line x1={P(0, 2.5, 63)[0]} y1={P(0, 2.5, 63)[1]} x2={P(0, 2.5, 113)[0]} y2={P(0, 2.5, 113)[1]} stroke="#fdf6e3" strokeWidth={2} />
      <line x1={P(0, 1.7, 88)[0]} y1={P(0, 1.7, 88)[1]} x2={P(0, 3.3, 88)[0]} y2={P(0, 3.3, 88)[1]} stroke="#fdf6e3" strokeWidth={2} />
      {/* porte (mur gauche, devant) */}
      <WallL y0={4.5} y1={5.5} z0={0} z1={104} fill="#e7d3b4" stroke="#8c6b43" />
      <circle cx={P(0, 4.65, 50)[0]} cy={P(0, 4.65, 50)[1]} r={2.2} fill="#8c6b43" />

      {/* affiches des projets livrés (mur droit) */}
      <g role="button" tabIndex={0} aria-label={`Portfolio : ${posters.length} projet(s) livré(s)`} className="g-hit" onClick={() => onOpen('portfolio')} onKeyDown={key(() => onOpen('portfolio'))}>
        {[0, 1, 2].map((i) => {
          const p = posters[i];
          const x0 = 0.25 + i * 0.8;
          return p ? (
            <g key={i}>
              <WallR x0={x0} x1={x0 + 0.65} z0={72} z1={124} fill={['#b0412d', '#2f5e9e', '#5f45a3'][i]} stroke="#fdf6e3" />
              <WallR x0={x0 + 0.08} x1={x0 + 0.57} z0={82} z1={110} fill="#fdf6e3" />
              <text x={P(x0 + 0.33, 0, 96)[0]} y={P(x0 + 0.33, 0, 96)[1] + 3} fontSize={7} textAnchor="middle" fill="#2b2a33">
                {(p.outcome?.note ?? 0)}/10
              </text>
            </g>
          ) : (
            <WallR key={i} x0={x0} x1={x0 + 0.65} z0={72} z1={124} fill="none" stroke="#ffffff55" dash />
          );
        })}
      </g>

      {/* tableaux électriques, au-dessus de chaque baie */}
      {([
        ['A', RACK_A_X + 0.3, cut ? '#e5484d' : '#3ddc84', '#d9dde3'],
        ['B', RACK_B_X + 0.3, world.rackB ? '#3ddc84' : '#8a949e', world.rackB ? '#d9dde3' : '#c9d3d4'],
      ] as const).map(([name, x0, led, fill]) => (
        <g key={name}>
          <WallR x0={x0} x1={x0 + 0.5} z0={122} z1={146} fill={fill} stroke="#59606b" />
          <circle cx={P(x0 + 0.38, 0, 134)[0]} cy={P(x0 + 0.38, 0, 134)[1]} r={2.4} fill={led} />
          <text x={P(x0 + 0.16, 0, 130)[0]} y={P(x0 + 0.16, 0, 130)[1]} fontSize={8} textAnchor="middle" fill="#2b2a33">
            {name}
          </text>
        </g>
      ))}

      {/* étagère et cartons du fond */}
      <Box x={0} y={0.25} w={0.5} d={1.1} h={92} top={C.woodTop} left={C.wood} right={C.woodSide} />
      <Box x={0.05} y={0.4} w={0.4} d={0.35} h={22} z={40} top="#e6bc80" left="#d7a565" right="#b8864a" />
      <Box x={0.05} y={0.85} w={0.4} d={0.35} h={16} z={66} top="#9bc4e2" left="#7fb2e5" right="#5f93c4" />

      {/* baies */}
      <Rack x={RACK_A_X} machines={onA} hidden={hidden} down={cut} focusProject={focus} label={`Baie A : ${onA.map((e) => e.label).join(', ') || 'vide'}. Ouvrir l’équipe et le matériel.`} onActivate={() => onOpen('rack')} />
      {world.rackB ? (
        <Rack x={RACK_B_X} machines={onB} hidden={hidden} down={false} focusProject={focus} label={`Baie B : ${onB.map((e) => e.label).join(', ') || 'vide'}. Ouvrir l’équipe et le matériel.`} onActivate={() => onOpen('rack')} />
      ) : (
        <g role="button" tabIndex={0} aria-label="Emplacement B vide. Ouvrir l’équipe et le matériel." className="g-hit" onClick={() => onOpen('rack')} onKeyDown={key(() => onOpen('rack'))}>
          <polygon points={pts(P(RACK_B_X, 0), P(RACK_B_X + 1, 0), P(RACK_B_X + 1, 1), P(RACK_B_X, 1))} fill="#ffffff22" stroke="#2b2a33" strokeWidth={1.2} strokeDasharray="5 4" />
          <text x={P(RACK_B_X + 0.5, 0.5)[0]} y={P(RACK_B_X + 0.5, 0.5)[1] + 3} fontSize={8} textAnchor="middle" fill="#5b4632">
            B libre
          </text>
        </g>
      )}

      {/* bureau du fondateur, sous la fenêtre */}
      <g role="button" tabIndex={0} aria-label="Bureau : dossiers, catalogue, journal et partie" className="g-hit" onClick={() => onOpen('desk')} onKeyDown={key(() => onOpen('desk'))}>
        <Box x={0.25} y={1.8} w={0.12} d={1.6} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={0.25} y={1.8} w={0.95} d={1.6} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
        <Box x={1.08} y={1.8} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={1.08} y={3.28} w={0.12} d={0.12} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        {/* écran */}
        <Box x={0.4} y={2.2} w={0.1} d={0.8} h={30} z={36} top="#2b2a33" left="#2b2a33" right="#3a3946" />
        <polygon className="g-screen" points={pts(P(0.5, 2.25, 39), P(0.5, 2.95, 39), P(0.5, 2.95, 63), P(0.5, 2.25, 63))} fill={live ? '#ffd23f' : '#8fd3ff'} />
        <Box x={0.7} y={2.3} w={0.25} d={0.6} h={2} z={34} top="#dfe3e8" left="#c3c8cf" right="#aab0b8" />
        <Box x={0.75} y={3.1} w={0.2} d={0.2} h={10} z={34} top="#e85d4a" left="#c94a39" right="#a83c2e" />
      </g>

      {/* fondateur */}
      <g className="g-founder" style={{ transform: `translate(${cx}px, ${cy}px)` }}>
        <Founder pose={pose} facing={at === 'desk' ? 1 : -1} />
      </g>

      {/* second bureau : la recrue */}
      {wall.recruit.hired && (
        <g>
          <Box x={2.4} y={3.7} w={1.2} d={0.7} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
          <Box x={2.45} y={4.3} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
          <Box x={3.45} y={4.3} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
          <Box x={2.7} y={3.75} w={0.7} d={0.1} h={24} z={34} top="#2b2a33" left="#3a3946" right="#2b2a33" />
          <g transform={`translate(${P(3.05, 4.95)[0]}, ${P(3.05, 4.95)[1]})`}>
            <Founder pose="desk" hair="#1e1b18" hoodie="#5fb38a" shade="#478f6d" facing={-1} />
          </g>
          <text x={P(3.05, 5.4)[0]} y={P(3.05, 5.4)[1] + 10} fontSize={8} textAnchor="middle" fill="#5b4632">
            {RECRUIT.name} · {wall.recruit.post === 'support' ? 'support' : 'prospection'}
          </text>
        </g>
      )}

      {/* cartons à l'avant */}
      <Box x={5.6} y={4.5} w={0.8} d={0.7} h={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={5.75} y={4.6} w={0.55} d={0.5} h={20} z={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={6.45} y={5.0} w={0.45} d={0.5} h={18} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
    </svg>
  );
}
