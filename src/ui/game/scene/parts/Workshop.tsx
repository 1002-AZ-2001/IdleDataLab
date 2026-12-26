/** Atelier modelé avec Blender (lot 53) : pièce et établi. */
import { useEffect, useState } from 'react';
import { MeshStandardMaterial } from 'three';
import { Footprint } from './Block';
import { atelierModels, solid } from './models';

/** Modèles de l'atelier, ou `null` tant qu'ils chargent. Un échec arrête la scène, qui se relance (lot 52). */
export function useWorkshop(wanted: boolean) {
  const [loaded, setLoaded] = useState(atelierModels.peek);
  const [error, setError] = useState<unknown>(null);
  // `peek` : le chargement en arrière-plan a pu finir depuis l'ouverture.
  const parts = loaded ?? atelierModels.peek();
  const missing = wanted && !parts;
  useEffect(() => {
    if (!missing) return;
    let open = true;
    atelierModels.load().then(
      (p) => open && setLoaded(p),
      (e: unknown) => open && setError(e ?? new Error('atelier')),
    );
    return () => {
      open = false;
    };
  }, [missing]);
  if (error) throw error;
  return wanted ? parts : null;
}
type Workshop = NonNullable<ReturnType<typeof useWorkshop>>;

const lit = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#ffdf72', emissiveIntensity: 0.18 });

export function WorkshopRoom({ parts }: { parts: Workshop }) {
  return <mesh geometry={parts.piece} material={solid} castShadow receiveShadow dispose={null} />;
}

export function WorkshopBench({ parts, x, y, width, empty, hover }: { parts: Workshop; x: number; y: number; width: number; empty: boolean; hover: boolean }) {
  return (
    <group>
      <Footprint x={x} y={y} w={width} d={1.1} hover={hover} />
      <group position={[x, 0, y]}>
        <mesh geometry={parts.etabli} material={hover ? lit : solid} castShadow receiveShadow dispose={null} />
        {empty && <mesh geometry={parts.outils} material={solid} castShadow receiveShadow dispose={null} />}
      </group>
    </group>
  );
}
