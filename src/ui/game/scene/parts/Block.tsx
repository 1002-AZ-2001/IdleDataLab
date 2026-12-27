/** Pavés low-poly. La palette du jeu est finie. Un même cube et les mêmes
 * matériaux peuvent servir à tous les objets sans recréer de tampons WebGL. */
import { useLayoutEffect, useRef } from 'react';
import { BoxGeometry, Color, DataTexture, Matrix4, MeshStandardMaterial, PlaneGeometry, type InstancedMesh } from 'three';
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

/** Ombre douce au sol : opaque au centre, transparente au bord. */
function softShadow(): DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const u = Math.abs((i % n) / (n - 1) - 0.5) * 2;
    const v = Math.abs(Math.floor(i / n) / (n - 1) - 0.5) * 2;
    const edge = Math.max(0, 1 - Math.hypot(Math.max(0, u - 0.3), Math.max(0, v - 0.3)) / 0.7);
    data.set([255, 255, 255, 255 * edge * edge * (3 - 2 * edge)], i * 4);
  }
  const texture = new DataTexture(data, n, n);
  texture.needsUpdate = true;
  return texture;
}
const shadowMap = softShadow();
const ground = new PlaneGeometry().rotateX(-Math.PI / 2);

export function ContactShadows({ boxes }: { boxes: Pick<Box, 'x' | 'y' | 'w' | 'd'>[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    boxes.forEach(({ x, y, w, d }, i) => mesh.setMatrixAt(i, matrix.makeScale(w, 1, d).setPosition(x + w / 2, 0.009, y + d / 2)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  if (!boxes.length) return null;
  return (
    <instancedMesh key={boxes.length} ref={ref} args={[ground, undefined, boxes.length]}>
      <meshBasicMaterial color="#34291b" map={shadowMap} transparent opacity={0.3} depthWrite={false} />
    </instancedMesh>
  );
}

/** Sols plats, chacun à sa hauteur `z` en cases, en un seul appel de dessin. */
export function FlatBatch({ boxes }: { boxes: (Pick<Box, 'x' | 'y' | 'w' | 'd' | 'color'> & { z: number })[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const matrix = new Matrix4();
    const shade = new Color();
    boxes.forEach(({ x, y, z, w, d, color }, i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, 1, d).setPosition(x + w / 2, z, y + d / 2));
      mesh.setColorAt(i, shade.set(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh key={boxes.length} ref={ref} args={[ground, undefined, boxes.length]} receiveShadow>
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
}

export function HoverRing({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  return (
    <mesh position={[x + w / 2, 0.019, y + d / 2]} rotation-x={-Math.PI / 2} scale={[w * 0.68, d * 0.68, 1]}>
      <ringGeometry args={[0.93, 1, 24]} />
      <meshBasicMaterial color="#ffdf72" />
    </mesh>
  );
}

export function Footprint({ x, y, w, d, hover }: { x: number; y: number; w: number; d: number; hover: boolean }) {
  return (
    <>
      <mesh position={[x + w / 2, 0.009, y + d / 2]} rotation-x={-Math.PI / 2} scale={[w * 0.68, d * 0.68, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#34291b" transparent opacity={0.15} depthWrite={false} />
      </mesh>
      {hover && <HoverRing x={x} y={y} w={w} d={d} />}
    </>
  );
}
