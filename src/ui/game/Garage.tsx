/**
 * Pièce isométrique en SVG (aucun WebGL) : garage, atelier puis usine (chaîne de montage).
 * Fondateur et employés à leur bureau ; chacun fait sortir ses propres bulles.
 * Repère : x vers le bas à droite, y vers le bas à gauche, z vers le haut (en pixels).
 * L'affichage ne décide de rien : il montre l'état du moteur. Les bulles Technique (bleues) et Design (orange)
 * sortent de l'écran chaque semaine de développement.
 */
import type { KeyboardEvent } from 'react';
import { styleOf } from '../../content/hardware';
import { seeded, type GameState, type Product } from '../../game/engine';
import { siteBoxes } from './scene/siteBoxes';
import { C, DECADE, plantSpots, FOUNDER, benchWidth, frameScene, prototypeX, sceneOf, type CameraView, type Layout, type Look, type SceneBuilding, type SceneDesk, type SceneSite, type FactoryBox, type SceneFlow, type SceneOutside, type SceneProps, type SceneVehicle, type ScreenEra } from './scene/sceneModel';
import { P, TH, TW, pts, wallMatrix } from './iso';
import { PreviewArt } from './Preview';
import { faceColors, protoVolumes } from './protoVolumes';

export type GarageTarget = 'desk' | 'bench' | 'wall';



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
function Desk({ desk, working, screens }: { desk: SceneDesk; working: boolean; screens: ScreenEra }) {
  const { x, y, station } = desk;
  const top = station === 'labo' ? ['#f1efe9', '#d8d4ca', '#c9c5bb'] : station === 'soudure' ? ['#5b6270', '#4a505c', '#41464f'] : [C.woodTop, C.wood, C.woodSide];
  const glow = screens === 'vert' ? (working ? '#7dff9a' : '#2f6b3a') : working ? '#ffd23f' : '#8fd3ff';
  return (
    <>
      <ellipse cx={P(x + .85, y + .8)[0]} cy={P(x + .85, y + .8)[1]} rx={43} ry={23} fill="#372717" opacity={0.14} />
      <Box x={x} y={y} w={0.12} d={1.6} h={30} top={top[2]} left={top[2]} right={top[1]} />
      <Box x={x} y={y} w={0.95} d={1.6} h={4} z={30} top={top[0]} left={top[1]} right={top[2]} />
      <Box x={x + 0.83} y={y} w={0.12} d={0.12} h={30} top={top[2]} left={top[2]} right={top[1]} />
      <Box x={x + 0.83} y={y + 1.48} w={0.12} d={0.12} h={30} top={top[2]} left={top[2]} right={top[1]} />
      {station !== 'labo' && (
        <>
          {screens === 'plat' ? (
            <Box x={x + 0.2} y={y + 0.35} w={0.04} d={0.9} h={30} z={42} top="#2b2a33" left="#2b2a33" right="#3a3946" />
          ) : (
            <Box x={x + 0.1} y={y + 0.4} w={0.32} d={0.8} h={30} z={34} top="#e6e1d6" left="#cfcac0" right="#bdb8ad" />
          )}
          <polygon
            className="g-screen"
            points={screens === 'plat' ? pts(P(x + 0.24, y + 0.4, 44), P(x + 0.24, y + 1.2, 44), P(x + 0.24, y + 1.2, 70), P(x + 0.24, y + 0.4, 70)) : pts(P(x + 0.42, y + 0.47, 38), P(x + 0.42, y + 1.13, 38), P(x + 0.42, y + 1.13, 60), P(x + 0.42, y + 0.47, 60))}
            fill={glow}
          />
          <Box x={x + 0.5} y={y + 0.5} w={0.25} d={0.6} h={2} z={34} top="#dfe3e8" left="#c3c8cf" right="#aab0b8" />
        </>
      )}
      {station === 'soudure' && <Box x={x + 0.15} y={y + 1.22} w={0.35} d={0.32} h={14} z={34} top="#3a3d42" left="#2b2a33" right="#7dff9a" />}
      {station === 'dessin' && <Box x={x + 0.5} y={y + 0.8} w={0.4} d={0.7} h={14} z={34} top="#f7f3ea" left="#e3ddd0" right="#2f6fb3" />}
      {station === 'labo' && (
        <>
          <Box x={x + 0.3} y={y + 0.55} w={0.2} d={0.2} h={32} z={34} top="#2b2a33" left="#e6e9ee" right="#c9cdd2" />
          <Box x={x + 0.3} y={y + 1.1} w={0.1} d={0.1} h={12} z={34} top="#a9cdf0" left="#7fb2e5" right="#5f93c4" />
          <Box x={x + 0.45} y={y + 1.3} w={0.1} d={0.1} h={9} z={34} top="#7ae0a6" left="#3ddc84" right="#2fb36b" />
        </>
      )}
    </>
  );
}

/** Téléphone du fondateur selon l'époque. */
function Phone({ x, y, kind }: { x: number; y: number; kind: SceneProps['phone'] }) {
  return kind === 'smartphone' ? (
    <Box x={x} y={y} w={0.12} d={0.22} h={1} z={34} top="#2b2a33" left="#2b2a33" right="#3a3946" />
  ) : (
    <Box x={x} y={y} w={0.26} d={0.22} h={7} z={34} top={kind === 'cadran' ? '#e85d4a' : '#e9e4d8'} left={kind === 'cadran' ? '#c94a39' : '#cfc8b8'} right={kind === 'cadran' ? '#a83c2e' : '#b8b1a2'} />
  );
}

/** Flux de l'usine en blocs simples : réception, banc de test, emballage, quai. */
function FlowBack({ f }: { f: SceneFlow }) {
  const { reception: r, test: t, packing: p, dock: d } = f;
  const crate = { top: C.cartonTop, left: C.carton, right: C.cartonSide };
  return (
    <g aria-hidden="true">
      <Box x={r.x + 0.05} y={r.y + 0.1} w={0.85} d={0.6} h={6} top="#c99a62" left="#b98a52" right="#9c7342" />
      <Box x={r.x + 0.1} y={r.y + 0.15} w={0.5} d={0.5} h={22} z={6} {...crate} />
      <Box x={r.x + 1} y={r.y + 0.6} w={0.85} d={0.6} h={6} top="#c99a62" left="#b98a52" right="#9c7342" />
      <Box x={r.x + 1.05} y={r.y + 0.65} w={0.5} d={0.5} h={28} z={6} {...crate} />
      <Box x={t.x} y={t.y} w={t.w} d={t.d} h={33} top="#3a3d42" left="#4a505c" right="#5b6270" />
      <Box x={t.x + 0.15} y={t.y + 0.15} w={0.4} d={0.08} h={22} z={33} top="#2b2a33" left="#9bd0ff" right="#2b2a33" />
      <Box x={t.x + 0.8} y={t.y + 0.4} w={0.14} d={0.14} h={8} z={33} top={f.shipping ? '#3ddc84' : '#c8443a'} left={f.shipping ? '#2fb36b' : '#a8372e'} right={f.shipping ? '#2fb36b' : '#a8372e'} />
      <Box x={p.x} y={p.y} w={p.w} d={p.d} h={33} top={C.woodTop} left={C.wood} right={C.woodSide} />
      {Array.from({ length: f.cartons }, (_, i) => (
        <Box key={i} x={p.x + 0.12 + i * 0.45} y={p.y + 0.22} w={0.38} d={0.38} h={16} z={33} {...crate} />
      ))}
      <polygon points={pts(P(d.x, d.y), P(d.x + d.w, d.y), P(d.x + d.w, d.y + d.d), P(d.x, d.y + d.d))} fill="#f2c230" />
      <polygon points={pts(P(d.x + 0.1, d.y + 0.1), P(d.x + d.w - 0.1, d.y + 0.1), P(d.x + d.w - 0.1, d.y + d.d - 0.1), P(d.x + 0.1, d.y + d.d - 0.1))} fill="#3a3d42" />
    </g>
  );
}

/** Camion garé dehors et carton qui part (animation CSS, coupée si l'on réduit les animations). */
function Truck({ f }: { f: SceneFlow }) {
  if (!f.shipping) return null;
  const { truck: k, packing: p, dock: d } = f;
  const [x0, y0] = P(p.x + p.w / 2, p.y + p.d + 0.3);
  const [x1, y1] = P(k.x + 0.2, d.y + d.d / 2);
  return (
    <g aria-hidden="true">
      <g className="g-ship" style={{ ['--bx' as string]: `${x1 - x0}px`, ['--by' as string]: `${y1 - y0}px` }}>
        <Box x={p.x + p.w / 2 - 0.16} y={p.y + p.d + 0.14} w={0.32} d={0.32} h={14} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      </g>
      <Box x={k.x} y={k.y + 0.2} w={k.w * 0.7} d={k.d - 0.4} h={90} z={10} top="#fdfaf3" left="#e9e4d8" right="#f5f1e8" />
      <Box x={k.x + k.w * 0.7} y={k.y + 0.35} w={k.w * 0.3} d={k.d - 0.7} h={60} z={10} top="#3f80c3" left="#2f6fb3" right="#245a94" />
      {[0.35, k.w * 0.55, k.w * 0.85].map((dx) => (
        <Box key={dx} x={k.x + dx - 0.18} y={k.y + k.d - 0.24} w={0.36} d={0.12} h={20} top="#2b2a33" left="#2b2a33" right="#3a3946" />
      ))}
    </g>
  );
}

/** Plantes et distributeur d'eau, le long du bord avant. */
function FrontProps({ L, props }: { L: Layout; props: SceneProps }) {
  const spots = plantSpots(L, props.plants + (props.water ? 1 : 0));
  return (
    <g aria-hidden="true">
      {spots.slice(0, props.plants).map(([x, y]) => (
        <g key={x}>
          <Box x={x} y={y} w={0.36} d={0.36} h={16} top="#c99a62" left="#b8864a" right="#9c7342" />
          <circle cx={P(x + 0.18, y + 0.18, 32)[0]} cy={P(x + 0.18, y + 0.18, 32)[1]} r={11} fill="#3aa676" stroke="#2c8a5f" />
        </g>
      ))}
      {props.water && (
        <>
          <Box x={spots[props.plants][0]} y={spots[props.plants][1]} w={0.36} d={0.36} h={52} top="#f5f1e8" left="#e9e4d8" right="#d6d0c2" />
          <Box x={spots[props.plants][0] + 0.05} y={spots[props.plants][1] + 0.05} w={0.26} d={0.26} h={26} z={52} top="#a9cdf0" left="#7fb2e5" right="#5f93c4" />
        </>
      )}
    </g>
  );
}

/** Bâtiment derrière les murs (lot 20), en bloc avec quelques fenêtres. */
/** Grand chantier en 2D (lot 39) : mêmes volumes que la 3D, faces ombrées. */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}
function Site2D({ s }: { s: SceneSite }) {
  return (
    <g aria-hidden="true">
      {siteBoxes(s)
        .sort((a, b) => a.x + a.y + (a.z ?? 0) / 1000 - (b.x + b.y + (b.z ?? 0) / 1000))
        .map((b, i) => (
          <Box key={i} x={b.x} y={b.y} z={b.z} w={b.w} d={b.d} h={b.h} top={shade(b.color, 1.08)} left={b.color} right={shade(b.color, 0.82)} stroke="#00000018" />
        ))}
    </g>
  );
}

function Building2D({ b }: { b: SceneBuilding }) {
  const body = { siege: ['#6a95c2', '#4f7fae', '#3f6a96'], musee: ['#fdf8ec', '#f1ead9', '#e0d6c0'], cafeteria: ['#f2c69a', '#e9b47c', '#c99a62'], 'labo-rd': ['#ffffff', '#f1efe9', '#d8d4ca'], 'centre-design': ['#f2b8c8', '#e8a0b4', '#c9849a'] }[b.kind as string] ?? ['#b2bdcb', '#9aa7b8', '#7e8b9c'];
  const rows = Math.max(1, Math.round(b.h / 70));
  return (
    <g aria-hidden="true">
      <Box x={b.x} y={b.y} w={b.w} d={b.d} h={b.h} top={body[0]} left={body[1]} right={body[2]} />
      {Array.from({ length: rows }, (_, r) => {
        const z = 30 + r * ((b.h - 50) / rows);
        const zh = (b.h - 50) / rows - 12;
        return [0, 1, 2].map((c) => {
          const y0 = b.y + 0.2 + c * ((b.d - 0.4) / 3);
          return <polygon key={`${r}-${c}`} points={pts(P(b.x + b.w, y0, z), P(b.x + b.w, y0 + (b.d - 0.4) / 3 - 0.12, z), P(b.x + b.w, y0 + (b.d - 0.4) / 3 - 0.12, z + zh), P(b.x + b.w, y0, z + zh))} fill="#d6eefa" opacity={0.85} />;
        });
      })}
    </g>
  );
}

/** Devant de la pièce (lot 20) : voitures, drapeaux des filiales, kiosque. */
function Front2D({ o }: { o: SceneOutside }) {
  return (
    <g aria-hidden="true">
      {o.cars.map((c, i) => (
        <g key={i}>
          <Box x={c.x} y={c.y} w={c.w} d={c.d} h={16} z={4} top={c.color} left={c.color} right={c.color} stroke="#00000044" />
          <Box x={c.x + 0.08} y={c.y + 0.35} w={c.w - 0.16} d={c.d - 0.75} h={12} z={20} top="#d6eefa" left="#bfe3f2" right="#a9cfe2" />
        </g>
      ))}
      {o.flags.map((f) => (
        <g key={f.company}>
          <Box x={f.x} y={f.y} w={0.05} d={0.05} h={120} top="#e6e9ee" left="#c9cdd2" right="#aab0b8" />
          <polygon points={pts(P(f.x + 0.05, f.y, 120), P(f.x + 0.55, f.y, 120), P(f.x + 0.55, f.y, 98), P(f.x + 0.05, f.y, 98))} fill={f.color} />
        </g>
      ))}
      {o.kiosk && (
        <g>
          <Box x={o.kiosk.x} y={o.kiosk.y} w={o.kiosk.w} d={o.kiosk.d} h={50} top="#fdfaf3" left="#f5f1e8" right="#e9e4d8" />
          <Box x={o.kiosk.x - 0.1} y={o.kiosk.y - 0.1} w={o.kiosk.w + 0.2} d={o.kiosk.d + 0.5} h={8} z={50} top="#c8443a" left="#fdf6e3" right="#c8443a" />
        </g>
      )}
    </g>
  );
}

/** Usine séparée (lot 24) : sol, murs du fond et flux, dessinés dans le repère local du bâtiment. */
function Factory2D({ F, f, L, robots }: { F: FactoryBox; f: SceneFlow; L: Layout; robots: boolean }) {
  const [ox, oy] = P(F.x, F.y);
  return (
    <g transform={`translate(${ox} ${oy})`} aria-hidden="true">
      <polygon points={pts(P(0, 0), P(F.w, 0), P(F.w, F.d), P(0, F.d))} fill={L.floor} />
      {Array.from({ length: Math.ceil(F.w) - 1 }, (_, i) => (
        <line key={`fx${i}`} x1={P(i + 1, 0)[0]} y1={P(i + 1, 0)[1]} x2={P(i + 1, F.d)[0]} y2={P(i + 1, F.d)[1]} stroke={L.floorLine} strokeWidth={0.7} />
      ))}
      <polygon points={pts(P(0, 0), P(0, F.d), P(0, F.d, F.h), P(0, 0, F.h))} fill={L.wallL} />
      <polygon points={pts(P(0, 0), P(F.w, 0), P(F.w, 0, F.h), P(0, 0, F.h))} fill={L.wallR} />
      <polygon points={pts(P(0, F.d, F.h), P(0, 0, F.h), P(-0.25, -0.25, F.h), P(-0.25, F.d, F.h))} fill={L.wallTop} />
      <polygon points={pts(P(0, 0, F.h), P(F.w, 0, F.h), P(F.w, -0.25, F.h), P(-0.25, -0.25, F.h))} fill={L.wallTop} />
      <polygon points={pts(P(0, 0), P(F.w, 0), P(F.w, 0, 6), P(0, 0, 6))} fill={L.plinthR} />
      <polygon points={pts(P(1.9, 1.6), P(f.line[1] + 0.2, 1.6), P(f.line[1] + 0.2, 1.75), P(1.9, 1.75))} fill="#f2c230" />
      <FlowBack f={f} />
      <AssemblyLine x0={f.line[0]} x1={f.line[1]} robots={robots} />
      <Truck f={f} />
    </g>
  );
}

/** Véhicules des routes d'export (lot 24), en blocs simples. */
function Vehicle2D({ v }: { v: SceneVehicle }) {
  if (v.kind === 'semi')
    return (
      <g aria-hidden="true">
        <Box x={v.x} y={v.y} w={v.w * 0.72} d={v.d} h={70} z={10} top="#3f80c3" left="#2f6fb3" right="#245a94" />
        <Box x={v.x + v.w * 0.75} y={v.y + 0.08} w={v.w * 0.25} d={v.d - 0.16} h={52} z={10} top="#f5f1e8" left="#e9e4d8" right="#d6d0c2" />
      </g>
    );
  if (v.kind === 'containers')
    return (
      <g aria-hidden="true">
        <Box x={v.x} y={v.y} w={v.w} d={v.d / 2 - 0.04} h={32} top="#e0675b" left="#c8443a" right="#a8372e" />
        <Box x={v.x} y={v.y + v.d / 2} w={v.w} d={v.d / 2 - 0.04} h={32} top="#3f80c3" left="#2f6fb3" right="#245a94" />
        <Box x={v.x} y={v.y} w={v.w} d={v.d / 2 - 0.04} h={32} z={34} top="#5cc08f" left="#3aa676" right="#2c8a5f" />
        <Box x={v.x} y={v.y + v.d / 2} w={v.w} d={v.d / 2 - 0.04} h={32} z={34} top="#f0a060" left="#e07b39" right="#c2641f" />
      </g>
    );
  return (
    <g aria-hidden="true">
      <polygon points={pts(P(v.x - 0.2, v.y - 0.2), P(v.x + v.w + 0.2, v.y - 0.2), P(v.x + v.w + 0.2, v.y + v.d + 0.2), P(v.x - 0.2, v.y + v.d + 0.2))} fill="#5b6270" />
      <Box x={v.x} y={v.y + v.d * 0.38} w={v.w} d={v.d * 0.24} h={28} z={14} top="#fdfaf3" left="#f5f1e8" right="#e9e4d8" />
      <Box x={v.x + v.w * 0.35} y={v.y} w={v.w * 0.22} d={v.d} h={5} z={26} top="#f1f3f6" left="#dfe3e8" right="#c9cdd2" />
      <Box x={v.x + v.w * 0.02} y={v.y + v.d * 0.47} w={v.w * 0.12} d={0.06} h={26} z={42} top="#e0675b" left="#c8443a" right="#a8372e" />
    </g>
  );
}

/** Chaîne de montage le long du mur du fond (usine) : tapis, bras et cartons qui avancent. */
function AssemblyLine({ x0, x1, robots = false }: { x0: number; x1: number; robots?: boolean }) {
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
      {(robots ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.66]).map((f) => {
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

export function Garage({ world, bubbles, working, speed, onOpen, focus = 'all' }: { world: GameState; focus?: CameraView; bubbles: Bubble[]; working: boolean; speed: number; onOpen(t: GarageTarget): void }) {
  const m = sceneOf(world);
  const L = m.layout;
  const ROOM = L;
  const released = m.posters.filter((x) => x !== null).map((x) => x!.product);
  const key = (fn: () => void) => (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fn();
    }
  };
  const width = benchWidth(L);
  const deal = m.folder;
  const promo = m.promo;
  const desc = m.desc;
  const [bx, by] = L.bench;
  const door = ROOM.d - 1.3;

  // Postes de travail : fondateur puis employés, dessinés de l'arrière vers l'avant.
  const desks = m.desks;
  const screenOf = (seat: number): [number, number] => {
    const d = desks.find((x) => x.seat === seat)!;
    return P(d.x + 0.25, d.y + 0.8, 66);
  };
  // Cadrage sur la pièce et l'extérieur proche (lot 20), comme la 3D : coins projetés du terrain utile.
  const V = m.view;
  const frame = frameScene(L, V, focus);
  const vb = `${frame.left * TW - 16} ${frame.back * TH - frame.h - 16} ${(frame.right - frame.left) * TW + 32} ${(frame.front - frame.back) * TH + frame.h + 32}`;

  return (
    <svg className={`garage g-loc-${world.location}${working ? ' is-working' : ''}`} viewBox={vb} role="group" aria-label={desc} style={{ ['--g-speed' as string]: String(speed) }}>
      {/* terrain : herbe, goudron devant et à droite, bâtiments derrière les murs (lot 20) */}
      <polygon points={pts(P(V.x0, V.y0), P(V.x1, V.y0), P(V.x1, V.y1), P(V.x0, V.y1))} fill="#9cc47a" />
      <polygon points={pts(P(0, ROOM.d), P(V.x1, ROOM.d), P(V.x1, V.y1), P(0, V.y1))} fill="#6f747c" />
      <polygon points={pts(P(ROOM.w, 0), P(V.x1, 0), P(V.x1, ROOM.d), P(ROOM.w, ROOM.d))} fill="#6f747c" />
      {m.outside.sites.map((x) => (
        <Site2D key={x.kind} s={x} />
      ))}
      {[...m.outside.buildings].sort((a, b) => a.x + a.y - (b.x + b.y)).map((b) => (
        <Building2D key={b.kind} b={b} />
      ))}
      {m.factory && m.flow && <Factory2D F={m.factory} f={m.flow} L={L} robots={m.outside.robots} />}
      {/* sol */}
      <polygon points={pts(P(0, 0), P(ROOM.w, 0), P(ROOM.w, ROOM.d), P(0, ROOM.d))} fill={L.floor} />
      {Array.from({ length: ROOM.w - 1 }, (_, i) => (
        <line key={`fx${i}`} x1={P(i + 1, 0)[0]} y1={P(i + 1, 0)[1]} x2={P(i + 1, ROOM.d)[0]} y2={P(i + 1, ROOM.d)[1]} stroke={L.floorLine} strokeWidth={0.7} />
      ))}
      {Array.from({ length: ROOM.d - 1 }, (_, i) => (
        <line key={`fy${i}`} x1={P(0, i + 1)[0]} y1={P(0, i + 1)[1]} x2={P(ROOM.w, i + 1)[0]} y2={P(ROOM.w, i + 1)[1]} stroke={L.floorLine} strokeWidth={0.7} />
      ))}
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
      <g role="button" tabIndex={0} aria-label={m.labels.wall} className="g-hit" onClick={() => onOpen('wall')} onKeyDown={key(() => onOpen('wall'))}>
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

      {/* affiche de la décennie (mur gauche) */}
      <WallL y0={3.6} y1={4.5} z0={70} z1={130} fill={DECADE[m.props.poster][0]} />
      <WallL y0={3.8} y1={4.3} z0={90} z1={114} fill={DECADE[m.props.poster][1]} />

      {/* étagère du fond (remplacée par la réception à l'usine et au campus) */}
      {(!m.flow || m.factory) && (
        <>
          <Box x={0} y={0.25} w={0.5} d={1.1} h={92} top={C.woodTop} left={C.wood} right={C.woodSide} />
          <Box x={0.05} y={0.4} w={0.4} d={0.35} h={22} z={40} top="#e6bc80" left="#d7a565" right="#b8864a" />
          <Box x={0.05} y={0.85} w={0.4} d={0.35} h={16} z={66} top="#9bc4e2" left="#7fb2e5" right="#5f93c4" />
        </>
      )}


      {/* bureaux : fondateur et employés */}
      {desks.map((d) => (
        <g key={d.seat}>
          {d.seat === 0 ? (
            <g role="button" tabIndex={0} aria-label={m.labels.desk} className="g-hit" onClick={() => onOpen('desk')} onKeyDown={key(() => onOpen('desk'))}>
              <Desk desk={d} working={working} screens={m.screens} />
              <Phone x={d.x + 0.45} y={d.y + 1.25} kind={m.props.phone} />
              {deal && (
                <g className="g-folder">
                  <Box x={d.x + 0.42} y={d.y + 0.05} w={0.4} d={0.32} h={3} z={34} top="#e9c46a" left="#d4a94a" right="#b98f35" />
                  <Box x={d.x + 0.47} y={d.y + 0.09} w={0.3} d={0.24} h={0.6} z={37} top="#fdf6e3" left="#e6dcc6" right="#d8ccb2" />
                </g>
              )}
            </g>
          ) : (
            <g aria-label={d.name}>
              <Desk desk={d} working={working} screens={m.screens} />
            </g>
          )}
          <g transform={`translate(${P(d.x + 1.45, d.y + 0.9)[0]}, ${P(d.x + 1.45, d.y + 0.9)[1]})`}>
            <Founder look={d.look} delay={d.seat * 0.37} />
          </g>
        </g>
      ))}

      {/* établi et prototypes */}
      <g role="button" tabIndex={0} aria-label={m.labels.bench} className="g-hit" onClick={() => onOpen('bench')} onKeyDown={key(() => onOpen('bench'))}>
        <polygon points={pts(P(bx, by), P(bx + width, by), P(bx + width, by + 1.1), P(bx, by + 1.1))} fill="#372717" opacity={.16} />
        <Box x={bx} y={by} w={width} d={1.1} h={4} z={30} top={C.woodTop} left={C.wood} right={C.woodSide} />
        <Box x={bx + 0.05} y={by + 0.95} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={bx + width - 0.15} y={by + 0.95} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        <Box x={bx + width - 0.15} y={by + 0.05} w={0.1} d={0.1} h={30} top={C.woodSide} left={C.woodSide} right={C.wood} />
        {m.protos.length < 2 && <Box x={bx + 0.15} y={by + 0.15} w={0.35} d={0.25} h={6} z={34} top="#9aa1a9" left="#7d848c" right="#656b72" />}
        {m.protos.map((p, i) => (
          <Prototype key={p.id} p={p.product} bx={bx + prototypeX(width, m.protos.length, i)} by={by + 0.55} />
        ))}
      </g>

      {m.shipment && (
        <g key={`parcel-${world.week}`} className="g-shipment" aria-hidden="true">
          <Box x={1.15} y={ROOM.d - 1.5} w={.6} d={.6} h={25} top={C.cartonTop} left={C.carton} right="#996032" />
          <Box x={1.37} y={ROOM.d - 1.5} z={25} w={.16} d={.6} h={1} top="#fff6ce" left="#ebcf95" right="#ebcf95" />
        </g>
      )}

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

      <FrontProps L={L} props={m.props} />
      <Front2D o={m.outside} />
      {m.outside.vehicles.map((v) => (
        <Vehicle2D key={v.kind} v={v} />
      ))}

      {/* cartons à l'avant */}
      <Box x={ROOM.w - 1.4} y={ROOM.d - 1.5} w={0.8} d={0.7} h={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={ROOM.w - 1.25} y={ROOM.d - 1.4} w={0.55} d={0.5} h={20} z={26} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
      <Box x={ROOM.w - 0.55} y={ROOM.d - 1.0} w={0.45} d={0.5} h={18} top={C.cartonTop} left={C.carton} right={C.cartonSide} />
    </svg>
  );
}
