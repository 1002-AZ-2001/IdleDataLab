/** Extérieur (lots 20 et 57) : terrain, parking, drapeaux des filiales, pièces annexes, chantiers, allées et arbres. */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Matrix4, type BufferGeometry, type InstancedMesh } from 'three';
import { PX } from '../iso3d';
import { FLAG, type SceneDecor, type SceneOutside, type SceneRoom, type SceneSite, type SceneVehicle } from '../map';
import type { Layout } from '../sceneModel';
import { rivalLogoSvg } from '../../../common/logoArt';
import { Block, BlockBatch } from './Block';
import { PartBatch } from './Desk';
import { LogoFace } from './LogoFace';
import { ModeledRoom } from './ModeledRoom';
import { MAP_PARTS } from './modelNames';
import { annexModels, solid } from './models';
import { useParts } from './useParts';
import { parked } from './workstations';
import { GLOWING, siteBoxes } from '../siteBoxes';

const GLASS = '#bfe3f2';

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

/** Pièce ouverte, ou tour du siège avec le logo du joueur en haut des deux faces visibles. */
function Annex({ r, shape, logo }: { r: SceneRoom; shape: BufferGeometry; logo: string }) {
  const top = r.h * PX - 1.3;
  return (
    <group position={[r.x, 0, r.y]}>
      <ModeledRoom room={shape} />
      {r.kind === 'siege' && (
        <>
          <LogoFace svg={logo} size={1.7} position={[r.w / 2, top, r.d - 0.14]} />
          <LogoFace svg={logo} size={1.7} position={[r.w - 0.14, top, r.d / 2]} turned />
        </>
      )}
    </group>
  );
}

/** Allées, arbres, lampadaires ou bancs : une forme répétée, en un seul appel de dessin. */
function Decor({ shape, spots }: { shape: BufferGeometry; spots: SceneDecor[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const matrix = new Matrix4();
    spots.forEach(({ x, y }, i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, y)));
    mesh.instanceMatrix.needsUpdate = true;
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

/** Véhicules des routes d'export (lot 24) : semi-remorque, pile de conteneurs, avion-cargo. */
function Vehicle({ v }: { v: SceneVehicle }) {
  if (v.kind === 'semi') {
    return (
      <group>
        <Block x={v.x} y={v.y} z={10} w={v.w * 0.72} d={v.d} h={70} color="#2f6fb3" />
        <Block x={v.x + v.w * 0.75} y={v.y + 0.08} z={10} w={v.w * 0.25} d={v.d - 0.16} h={52} color="#e9e4d8" />
        <Block x={v.x + v.w * 0.97} y={v.y + 0.18} z={32} w={0.02} d={v.d - 0.36} h={18} color={GLASS} emissive={GLASS} intensity={0.3} />
        {[0.3, 1.2, v.w * 0.85].map((dx) => (
          <Block key={dx} x={v.x + dx - 0.15} y={v.y - 0.04} w={0.3} d={v.d + 0.08} h={14} color="#2b2a33" />
        ))}
      </group>
    );
  }
  if (v.kind === 'containers') {
    const colors = ['#c8443a', '#2f6fb3', '#3aa676', '#e07b39'];
    return (
      <group>
        {[0, 1].map((r) =>
          [0, 1].map((c) => <Block key={`${r}-${c}`} x={v.x} y={v.y + c * (v.d / 2)} z={r * 34} w={v.w} d={v.d / 2 - 0.04} h={32} color={colors[r * 2 + c]} />),
        )}
      </group>
    );
  }
  // Avion-cargo sur son tarmac.
  return (
    <group>
      <Block x={v.x - 0.2} y={v.y - 0.2} w={v.w + 0.4} d={v.d + 0.4} h={0.8} color="#5b6270" />
      <Block x={v.x} y={v.y + v.d * 0.38} z={14} w={v.w} d={v.d * 0.24} h={28} color="#f5f1e8" />
      <Block x={v.x + v.w * 0.35} y={v.y} z={26} w={v.w * 0.22} d={v.d} h={5} color="#dfe3e8" />
      <Block x={v.x + v.w * 0.02} y={v.y + v.d * 0.3} z={30} w={v.w * 0.12} d={v.d * 0.4} h={4} color="#dfe3e8" />
      <Block x={v.x + v.w * 0.02} y={v.y + v.d * 0.47} z={42} w={v.w * 0.12} d={0.06} h={26} color="#c8443a" />
      <Block x={v.x + v.w * 0.9} y={v.y + v.d * 0.42} z={30} w={0.04} d={v.d * 0.16} h={8} color={GLASS} emissive={GLASS} intensity={0.3} />
    </group>
  );
}

export function Outside({ L, o, logo }: { L: Layout; o: SceneOutside; logo: string }) {
  const g = o.ground;
  const cars = useMemo(() => parked(o.cars), [o.cars]);
  // Sans pièce achetée, il ne manquerait que des arbres.
  const annexes = useParts(annexModels, o.rooms.length > 0);
  const decor = useMemo(() => MAP_PARTS.map((part) => [part, o.decor.filter((p) => p.part === part)] as const).filter(([, spots]) => spots.length), [o.decor]);
  return (
    <group>
      {/* herbe sous tout le terrain, goudron devant et à droite */}
      <mesh rotation-x={-Math.PI / 2} position={[g.x + g.w / 2, -0.01, g.y + g.d / 2]} receiveShadow>
        <planeGeometry args={[g.w, g.d]} />
        <meshStandardMaterial color="#9cc47a" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(0 + g.x + g.w) / 2, -0.005, L.d + (g.y + g.d - L.d) / 2]} receiveShadow>
        <planeGeometry args={[g.x + g.w, g.y + g.d - L.d]} />
        <meshStandardMaterial color="#6f747c" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[L.w + (g.x + g.w - L.w) / 2, -0.005, L.d / 2 + 0.1]} receiveShadow>
        {/* chevauche un peu le goudron de devant : sans cela, un trait d'herbe apparaît au joint */}
        <planeGeometry args={[g.x + g.w - L.w, L.d + 0.2]} />
        <meshStandardMaterial color="#6f747c" roughness={1} />
      </mesh>
      {/* places de parking et voitures */}
      {o.cars.map((c, i) => (
        <group key={i}>
          <mesh rotation-x={-Math.PI / 2} position={[c.x - 0.15, 0.002, c.y + c.d / 2]}>
            <planeGeometry args={[0.04, c.d + 0.2]} />
            <meshBasicMaterial color="#f5f1e8" />
          </mesh>
        </group>
      ))}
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
      {annexes && decor.map(([part, spots]) => <Decor key={`${part}:${spots.length}`} shape={annexes[part]} spots={spots} />)}
      {o.sites.map((x) => (
        <Site key={x.kind} s={x} />
      ))}
      {o.vehicles.map((v) => (
        <Vehicle key={v.kind} v={v} />
      ))}
    </group>
  );
}
