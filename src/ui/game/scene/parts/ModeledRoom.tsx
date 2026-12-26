/** Garage et atelier modelés avec Blender (lots 53 et 55) : pièce et établi. */
import { useEffect, useState } from 'react';
import { MeshStandardMaterial, type BufferGeometry } from 'three';
import type { RoomId } from '../sceneModel';
import { Footprint } from './Block';
import { roomModels, solid, stationModels } from './models';

/** Pièce demandée, ou `null` tant qu'elle charge. Un échec arrête la scène, qui se relance (lot 52). */
export function useRoom(id: RoomId | undefined): BufferGeometry | null {
  const [, setLoads] = useState(0);
  const [error, setError] = useState<unknown>(null);
  // `peek` à chaque rendu : le chargement en arrière-plan a pu finir depuis l'ouverture.
  const room = id ? roomModels[id].peek() : null;
  const missing = id && !room ? id : null;
  useEffect(() => {
    if (!missing) return;
    let open = true;
    roomModels[missing].load().then(
      () => open && setLoads((n) => n + 1),
      (e: unknown) => open && setError(e ?? new Error(missing)),
    );
    return () => {
      open = false;
    };
  }, [missing]);
  if (error) throw error;
  return room?.piece ?? null;
}

const lit = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#ffdf72', emissiveIntensity: 0.18 });

export function ModeledRoom({ room }: { room: BufferGeometry }) {
  return <mesh geometry={room} material={solid} castShadow receiveShadow dispose={null} />;
}

/** L'établi modelé mesure 1,6 case de large, comme `benchWidth` au garage et à l'atelier. */
export function ModeledBench({ x, y, width, empty, hover }: { x: number; y: number; width: number; empty: boolean; hover: boolean }) {
  const { etabli, outils } = stationModels.peek()!;
  return (
    <group>
      <Footprint x={x} y={y} w={width} d={1.1} hover={hover} />
      <group position={[x, 0, y]}>
        <mesh geometry={etabli} material={hover ? lit : solid} castShadow receiveShadow dispose={null} />
        {empty && <mesh geometry={outils} material={solid} castShadow receiveShadow dispose={null} />}
      </group>
    </group>
  );
}
