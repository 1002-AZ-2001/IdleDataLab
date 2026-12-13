/** Pièce : sol, deux murs, fenêtre, porte, étagère et cartons (mêmes places que la scène 2D). */
import type { Layout } from '../sceneModel';
import { C } from '../sceneModel';
import { PX } from '../iso3d';
import { Block } from './Block';

export function Room({ L }: { L: Layout }) {
  // Dans le bâtiment d'usine, la réception des composants prend la place de l'étagère ; les bureaux la gardent (lot 24).
  const shelf = !L.flow || !!L.factory;
  const H = L.h;
  const door = L.d - 1.3;
  return (
    <group>
      {/* sol et lattes */}
      <mesh rotation-x={-Math.PI / 2} position={[L.w / 2, 0, L.d / 2]} receiveShadow>
        <planeGeometry args={[L.w, L.d]} />
        <meshStandardMaterial color={L.floor} roughness={0.95} />
      </mesh>
      {Array.from({ length: L.w - 1 }, (_, i) => (
        <mesh key={`fx${i}`} position={[i + 1, 0.002, L.d / 2]}>
          <boxGeometry args={[0.02, 0.002, L.d]} />
          <meshBasicMaterial color={L.floorLine} />
        </mesh>
      ))}
      {/* murs (fond droit y = 0, fond gauche x = 0), arêtes et plinthes */}
      <Block x={-0.25} y={-0.25} w={L.w + 0.25} d={0.25} h={H} color={L.wallR} />
      <Block x={-0.25} y={0} w={0.25} d={L.d} h={H} color={L.wallL} />
      <Block x={-0.25} y={-0.25} z={H} w={L.w + 0.25} d={0.25} h={4} color={L.wallTop} />
      <Block x={-0.25} y={0} z={H} w={0.25} d={L.d} h={4} color={L.wallTop} />
      <Block x={0} y={0} w={L.w} d={0.04} h={6} color={L.plinthR} />
      <Block x={0} y={0} w={0.04} d={L.d} h={6} color={L.plinthL} />
      {/* fenêtre (mur gauche) */}
      <Block x={0} y={1.6} z={58} w={0.05} d={1.8} h={60} color="#fdf6e3" />
      <Block x={0.03} y={1.7} z={63} w={0.03} d={1.6} h={50} color="#bfe3f2" emissive="#bfe3f2" intensity={0.35} />
      <Block x={0.05} y={2.48} z={63} w={0.02} d={0.04} h={50} color="#fdf6e3" />
      <Block x={0.05} y={1.7} z={87} w={0.02} d={1.6} h={2} color="#fdf6e3" />
      {/* porte */}
      <Block x={0} y={door} w={0.05} d={1} h={104} color="#e7d3b4" />
      <mesh position={[0.08, 50 * PX, door + 0.15]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshStandardMaterial color="#8c6b43" />
      </mesh>
      {/* étagère du fond */}
      {shelf && (
        <>
          <Block x={0} y={0.25} w={0.5} d={1.1} h={92} color={C.wood} />
          <Block x={0.05} y={0.4} z={40} w={0.4} d={0.35} h={22} color="#e6bc80" />
          <Block x={0.05} y={0.85} z={66} w={0.4} d={0.35} h={16} color="#7fb2e5" />
        </>
      )}
      {/* cartons à l'avant */}
      <Block x={L.w - 1.4} y={L.d - 1.5} w={0.8} d={0.7} h={26} color={C.carton} />
      <Block x={L.w - 1.25} y={L.d - 1.4} z={26} w={0.55} d={0.5} h={20} color={C.cartonTop} />
      <Block x={L.w - 0.55} y={L.d - 1.0} w={0.45} d={0.5} h={18} color={C.carton} />
    </group>
  );
}
