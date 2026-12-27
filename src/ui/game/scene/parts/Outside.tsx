/** Extérieur (lots 20, 57, 58, 60 et 61) : sols, rue, passage, voitures, drapeaux, étages et leurs chantiers, port et aéroport. */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Matrix4, type BufferGeometry, type InstancedMesh } from 'three';
import { PX } from '../iso3d';
import { FLAG, LEVEL_H, WALL, type FloorKind, type SceneLevel, type SceneOutside, type SceneRoom } from '../map';
import type { FlowBox } from '../sceneModel';
import { rivalLogoSvg } from '../../../common/logoArt';
import { Block, BlockBatch, FlatBatch } from './Block';
import { PartBatch } from './Desk';
import { LogoFace } from './LogoFace';
import { ModeledRoom } from './ModeledRoom';
import { MAP_PARTS, TRANSPORT_PARTS, type AnnexPart } from './modelNames';
import { annexModels, solid, transportModels } from './models';
import { useParts } from './useParts';
import { parked } from './workstations';

/** Couleur et hauteur de chaque sol, en cases. L'eau est plus bas que le quai. */
const FLOORS: Record<FloorKind, [string, number]> = {
  herbe: ['#9cc47a', -0.012],
  trottoir: ['#d9d3c6', -0.004],
  route: ['#6b717a', -0.004],
  parking: ['#747a83', -0.004],
  cour: ['#787e86', -0.004],
  tarmac: ['#7f858f', -0.004],
  quai: ['#b9b4a8', -0.004],
  eau: ['#5aa9c9', -0.3],
  reflet: ['#8fcbe0', -0.29],
};
const PAVING = ['#e9e2d3', '#dfd6c4', '#efe9dc'];

/**
 * Pièce d'un étage, ou chantier : sol de béton et grue, puis murs et échafaudage, puis la pièce meublée.
 * Le logo du joueur est au mur du siège, au-dessus du comptoir, et au sol du campus monumental, sur son médaillon.
 */
function Annex({ r, parts, logo }: { r: SceneRoom; parts: Record<AnnexPart, BufferGeometry>; logo: string }) {
  const built = r.stage === 'fini';
  return (
    <group position={[r.x, FLOOR, r.y]}>
      {r.stage === 'terrain' ? (
        <>
          <Block x={0} y={0} w={r.w} d={r.d} h={0.6} color="#b5b2aa" />
          {/* Le grand hall a deux grues, une par moitié. */}
          {(r.w > 8 ? [0.4, 7.6] : [0]).map((x) => (
            <group key={x} position={[x, 0.6 * PX, 0]}>
              <ModeledRoom room={parts.chantier} />
            </group>
          ))}
        </>
      ) : (
        <ModeledRoom room={parts[built ? r.kind : (`${r.kind}-murs` as AnnexPart)]} />
      )}
      {r.paused && (
        <group position={[r.w / 2, 0.6 * PX, r.d - 0.5]}>
          <ModeledRoom room={parts.pause} />
        </group>
      )}
      {r.kind === 'siege' && <LogoFace svg={logo} size={1.05} position={[r.w / 2, 1.52, 0.08]} />}
      {r.kind === 'campus-monumental' && built && <LogoFace svg={logo} size={1.7} position={[10.9, 0.03, 2.5]} flat />}
    </group>
  );
}

/** Sol d'une pièce, juste au-dessus de celui de l'étage. */
const FLOOR = 0.012;

/** Étage ouvert (lot 60) et façades des niveaux du dessous, avec la couleur de chacun. Les niveaux du dessus sont cachés. */
function Tower({ tower: t, levels, level, rooms, parts, logo }: { tower: FlowBox; levels: SceneLevel[]; level: number; rooms: SceneRoom[]; parts: Record<AnnexPart, BufferGeometry>; logo: string }) {
  const { facades, bands } = useMemo(() => {
    const at = (k: number) => ({ x: t.x, y: t.y, z: k * LEVEL_H * PX });
    const [right, front, top] = [t.x + t.w, t.y + t.d, level * LEVEL_H + WALL + 1];
    return {
      facades: Array.from({ length: level - 1 }, (_, i) => at(i + 1)),
      bands: [
        ...levels.slice(0, level).flatMap(({ color }, k) => [
          { x: t.x, y: front, z: k * LEVEL_H + 8, w: t.w + 0.03, d: 0.03, h: 14, color },
          { x: right, y: t.y, z: k * LEVEL_H + 8, w: 0.03, d: t.d, h: 14, color },
        ]),
        { x: t.x - 0.28, y: t.y - 0.28, z: top, w: t.w + 0.3, d: 0.3, h: 4, color: levels[level].color },
        { x: t.x - 0.28, y: t.y + 0.02, z: top, w: 0.3, d: t.d, h: 4, color: levels[level].color },
      ],
    };
  }, [t.x, t.y, t.w, t.d, levels, level]);
  return (
    <group>
      <group position={[t.x, 0, t.y]}>
        <ModeledRoom room={parts['facade-bas']} />
      </group>
      {facades.length > 0 && <Repeated key={facades.length} shape={parts.facade} spots={facades} />}
      <BlockBatch key={`bandes:${bands.length}`} boxes={bands} />
      <group position={[0, level * LEVEL_H * PX, 0]}>
        <group position={[t.x, 0, t.y]}>
          <ModeledRoom room={parts.etage} />
        </group>
        {rooms.map((r) => r.level === level && <Annex key={r.kind} r={r} parts={parts} logo={logo} />)}
      </group>
    </group>
  );
}

interface Placed {
  x: number;
  y: number;
  z?: number;
  /** Étirement au sol : 1 par défaut. */
  w?: number;
  d?: number;
  color?: string;
}

/** Une forme répétée (dalle, arbre, conteneur…), en un seul appel de dessin. */
function Repeated({ shape, spots }: { shape: BufferGeometry; spots: Placed[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const matrix = new Matrix4();
    const shade = new Color();
    spots.forEach(({ x, y, z = 0, w = 1, d = 1, color = '#ffffff' }, i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, 1, d).setPosition(x, z, y));
      mesh.setColorAt(i, shade.set(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [spots]);
  // Forme et matière servent ailleurs : seules les places sont libérées.
  useEffect(() => {
    const mesh = ref.current!;
    return () => {
      mesh.dispose();
    };
  }, []);
  return <instancedMesh ref={ref} args={[shape, solid, spots.length]} castShadow receiveShadow dispose={null} />;
}

/** Dalles d'environ 1,5 case qui remplissent un passage. */
function paving({ x, y, w, d }: FlowBox): Placed[] {
  const [n, m] = [Math.max(1, Math.round(w / 1.5)), Math.max(1, Math.round(d / 1.5))];
  return Array.from({ length: n * m }, (_, k) => {
    const [i, j] = [k % n, Math.floor(k / n)];
    return { x: x + (i * w) / n, y: y + (j * d) / m, w: w / n, d: d / m, color: PAVING[(i * 2 + j) % 3] };
  });
}

export function Outside({ o, levels, level, logo }: { o: SceneOutside; levels: SceneLevel[]; level: number; logo: string }) {
  const cars = useMemo(() => parked(o.cars), [o.cars]);
  // Sans étage, passage ni véhicule, il ne manquerait que des arbres.
  const annexes = useParts(annexModels, !!o.tower || o.galleries.length > 0);
  const transports = useParts(transportModels, o.vehicles.length > 0);
  const flat = useMemo(() => [
    ...o.floors.map(({ kind, ...f }) => ({ ...f, color: FLOORS[kind][0], z: FLOORS[kind][1] })),
    ...o.marks.map((m) => ({ ...m, z: 0.002 })),
    // Sous les dalles du passage : sans ce fond, l'herbe verdit leurs joints.
    ...o.galleries.map((g) => ({ ...g, color: '#c9bfac', z: 0 })),
  ], [o.floors, o.marks, o.galleries]);
  const tiles = useMemo(() => o.galleries.flatMap(paving), [o.galleries]);
  const decor = useMemo(() => MAP_PARTS.map((part) => [part, o.decor.filter((p) => p.part === part)] as const).filter(([, spots]) => spots.length), [o.decor]);
  const traffic = useMemo(() => TRANSPORT_PARTS.map((part) => [part, o.vehicles.filter((v) => v.part === part).map(({ x, y, z, color }) => ({ x, y, z, color }))] as const).filter(([, spots]) => spots.length), [o.vehicles]);
  return (
    <group>
      <FlatBatch boxes={flat} />
      {cars.map((b) => (
        <PartBatch key={`${b.part}:${b.spots.length}`} {...b} />
      ))}
      {/* drapeaux des filiales */}
      <BlockBatch boxes={o.flags.flatMap((f) => [
        { x: f.x, y: f.y, w: 0.05, d: 0.05, h: FLAG.mast, color: '#c9cdd2' },
        { x: f.x + 0.05, y: f.y + 0.015, z: FLAG.mast - FLAG.h - 4, w: FLAG.w - 0.05, d: 0.02, h: FLAG.h, color: '#fdf6e3' },
      ])} />
      {o.flags.map((f) => (
        <LogoFace key={f.company} svg={rivalLogoSvg(f.company)} size={0.54} position={[f.x + 0.05 + (FLAG.w - 0.05) / 2, (FLAG.mast - 4 - FLAG.h / 2) * PX, f.y + 0.045]} />
      ))}
      {annexes && o.tower && level > 0 && <Tower tower={o.tower} levels={levels} level={level} rooms={o.rooms} parts={annexes} logo={logo} />}
      {annexes && tiles.length > 0 && <Repeated key={`dalle:${tiles.length}`} shape={annexes.dalle} spots={tiles} />}
      {annexes && decor.map(([part, spots]) => <Repeated key={`${part}:${spots.length}`} shape={annexes[part]} spots={spots} />)}
      {transports && traffic.map(([part, spots]) => <Repeated key={`${part}:${spots.length}`} shape={transports[part]} spots={spots} />)}
    </group>
  );
}
