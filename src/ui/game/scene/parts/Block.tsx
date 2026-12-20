/** Pavés low-poly. La palette du jeu est finie. Un même cube et les mêmes
 * matériaux peuvent servir à tous les objets sans recréer de tampons WebGL. */
import { useLayoutEffect, useRef } from 'react';
import { BoxGeometry, Color, Matrix4, MeshStandardMaterial, type InstancedMesh } from 'three';
import { PX } from '../iso3d';

export type Box = { x: number; y: number; z?: number; w: number; d: number; h: number; color: string };
const cube = new BoxGeometry();
const palette = new Map<string, MeshStandardMaterial>();

export function Block({ x, y, z = 0, w, d, h, color, emissive = '#000000', intensity = 0, opacity = 1 }: Box & { emissive?: string; intensity?: number; opacity?: number }) {
  const key = [color, emissive, intensity, opacity].join('|');
  let material = palette.get(key);
  if (!material) {
    material = new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, emissive, emissiveIntensity: intensity, transparent: opacity < 1, opacity });
    palette.set(key, material);
  }
  return <mesh position={[x + w / 2, (z + h / 2) * PX, y + d / 2]} scale={[w, Math.max(.001, h * PX), d]}
    geometry={cube} material={material} castShadow receiveShadow dispose={null} />;
}

/** Un seul appel de dessin pour un ensemble de pièces opaques et statiques. */
export function BlockBatch({ boxes, emissive, intensity = 0, receiveShadow = true, roughness = 0.85 }: {
  boxes: Box[];
  emissive?: string;
  intensity?: number;
  receiveShadow?: boolean;
  roughness?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const shade = new Color();
    boxes.forEach(({ x, y, z = 0, w, d, h, color }, i) => {
      matrix.makeScale(w, h * PX, d).setPosition(x + w / 2, (z + h / 2) * PX, y + d / 2);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, shade.set(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  if (!boxes.length) return null;
  return (
    <instancedMesh ref={ref} args={[cube, undefined, boxes.length]} castShadow receiveShadow={receiveShadow}>
      <meshStandardMaterial flatShading roughness={roughness} emissive={emissive} emissiveIntensity={intensity} />
    </instancedMesh>
  );
}

export function Footprint({ x, y, w, d, hover }: { x: number; y: number; w: number; d: number; hover: boolean }) {
  return (
    <group position={[x + w / 2, .009, y + d / 2]} rotation-x={-Math.PI / 2} scale={[w * .68, d * .68, 1]}>
      <mesh>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#34291b" transparent opacity={.15} depthWrite={false} />
      </mesh>
      {hover && <mesh>
        <ringGeometry args={[.93, 1, 24]} />
        <meshBasicMaterial color="#ffdf72" />
      </mesh>}
    </group>
  );
}
