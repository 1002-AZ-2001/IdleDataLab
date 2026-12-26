/** Pièces et établi modelés avec Blender (lots 53 et 55 à 57). */
import { MeshStandardMaterial, type BufferGeometry } from 'three';
import { Footprint } from './Block';
import { solid, stationModels } from './models';

const lit = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#ffdf72', emissiveIntensity: 0.18 });

export function ModeledRoom({ room }: { room: BufferGeometry }) {
  return <mesh geometry={room} material={solid} castShadow receiveShadow dispose={null} />;
}

/** Établi commun, ou celui du lieu (`own`) quand il a le sien : au campus, il est plus long. */
export function ModeledBench({ own, x, y, width, empty, hover }: { own?: BufferGeometry; x: number; y: number; width: number; empty: boolean; hover: boolean }) {
  const { etabli, outils } = stationModels.peek()!;
  return (
    <group>
      <Footprint x={x} y={y} w={width} d={1.1} hover={hover} />
      <group position={[x, 0, y]}>
        <mesh geometry={own ?? etabli} material={hover ? lit : solid} castShadow receiveShadow dispose={null} />
        {empty && <mesh geometry={outils} material={solid} castShadow receiveShadow dispose={null} />}
      </group>
    </group>
  );
}
