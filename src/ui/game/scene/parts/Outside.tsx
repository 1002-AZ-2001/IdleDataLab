/** Extérieur (lots 20, 57 et 58) : sols, rue, couloirs, voitures, drapeaux, pièces annexes, chantiers, port et aéroport. */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Matrix4, type BufferGeometry, type InstancedMesh } from 'three';
import { PX } from '../iso3d';
import { FLAG, type FloorKind, type SceneOutside, type SceneRoom, type SceneSite } from '../map';
import type { FlowBox } from '../sceneModel';
import { rivalLogoSvg } from '../../../common/logoArt';
import { Block, BlockBatch, FlatBatch } from './Block';
import { PartBatch } from './Desk';
import { LogoFace } from './LogoFace';
import { ModeledRoom } from './ModeledRoom';
import { MAP_PARTS, TRANSPORT_PARTS } from './modelNames';
import { annexModels, solid, transportModels } from './models';
import { useParts } from './useParts';
import { parked } from './workstations';
import { GLOWING, siteBoxes } from '../siteBoxes';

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

/** Grand chantier (lot 39) : structure qui monte, puis bâtiment fini. */
function Site({ s }: { s: SceneSite }) {
  const boxes = siteBoxes(s);
  return (
    <group>
      <BlockBatch boxes={boxes.filter((b) => !GLOWING.has(b.color))} />
      {boxes.filter((b) => GLOWING.has(b.color)).map((b, i) => (
        <Block key={i} {...b} emissive={b.color} intensity={0.3} />
      ))}
    </group>
  );
}

/** Pièce ouverte ; le hall du siège porte le logo du joueur au mur, au-dessus du comptoir. */
function Annex({ r, shape, logo }: { r: SceneRoom; shape: BufferGeometry; logo: string }) {
  return (
    <group position={[r.x, 0, r.y]}>
      <ModeledRoom room={shape} />
      {r.kind === 'siege' && <LogoFace svg={logo} size={1.05} position={[r.w / 2, 1.52, 0.08]} />}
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

/** Dalles d'environ 1,5 case qui remplissent un couloir. */
function paving({ x, y, w, d }: FlowBox): Placed[] {
  const [n, m] = [Math.max(1, Math.round(w / 1.5)), Math.max(1, Math.round(d / 1.5))];
  return Array.from({ length: n * m }, (_, k) => {
    const [i, j] = [k % n, Math.floor(k / n)];
    return { x: x + (i * w) / n, y: y + (j * d) / m, w: w / n, d: d / m, color: PAVING[(i * 2 + j) % 3] };
  });
}

export function Outside({ o, logo }: { o: SceneOutside; logo: string }) {
  const cars = useMemo(() => parked(o.cars), [o.cars]);
  // Sans couloir ni véhicule, il ne manquerait que des arbres.
  const annexes = useParts(annexModels, o.galleries.length > 0);
  const transports = useParts(transportModels, o.vehicles.length > 0);
  const flat = useMemo(() => [
    ...o.floors.map(({ kind, ...f }) => ({ ...f, color: FLOORS[kind][0], z: FLOORS[kind][1] })),
    ...o.marks.map((m) => ({ ...m, z: 0.002 })),
    // Sous les dalles des couloirs : sans ce fond, l'herbe verdit leurs joints.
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
      {annexes && o.rooms.map((r) => <Annex key={r.kind} r={r} shape={annexes[r.kind]} logo={logo} />)}
      {annexes && tiles.length > 0 && <Repeated key={`dalle:${tiles.length}`} shape={annexes.dalle} spots={tiles} />}
      {annexes && decor.map(([part, spots]) => <Repeated key={`${part}:${spots.length}`} shape={annexes[part]} spots={spots} />)}
      {transports && traffic.map(([part, spots]) => <Repeated key={`${part}:${spots.length}`} shape={transports[part]} spots={spots} />)}
      {o.sites.map((x) => (
        <Site key={x.kind} s={x} />
      ))}
    </group>
  );
}
