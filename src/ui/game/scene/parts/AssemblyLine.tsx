/** Chaîne de montage de l'usine : tapis, cartons qui avancent et bras robotisés. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { C } from '../sceneModel';
import { PX } from '../iso3d';
import { Block } from './Block';

export function AssemblyLine({ x0, x1, working, robots = false }: { x0: number; x1: number; working: boolean; robots?: boolean }) {
  const len = x1 - x0 - 0.6;
  const boxes = useRef<Group>(null);
  const armsRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!working) return;
    const t = clock.getElapsedTime();
    boxes.current?.children.forEach((c, i) => {
      c.position.x = x0 + 0.1 + (((t / 6 + i / 3) % 1) * len);
    });
    armsRef.current?.children.forEach((c, i) => {
      c.rotation.z = Math.sin(t * 2 + i) * 0.35;
    });
  });
  return (
    <group>
      <Block x={x0} y={0.3} w={x1 - x0} d={0.8} h={24} color="#4a505c" />
      <Block x={x0} y={0.3} z={24} w={x1 - x0} d={0.8} h={0.5} color="#3a3d42" />
      <group ref={boxes}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[x0 + 0.1 + (i / 3) * len, (24 + 7) * PX, 0.7]} castShadow>
            <boxGeometry args={[0.5, 14 * PX, 0.5]} />
            <meshStandardMaterial color={C.carton} flatShading />
          </mesh>
        ))}
      </group>
      <group ref={armsRef}>
        {(robots ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.66]).map((f) => {
          const x = x0 + (x1 - x0) * f;
          return (
            <group key={f} position={[x, 74 * PX, 0.2]}>
              <mesh position={[0, -37 * PX, 0]} castShadow>
                <boxGeometry args={[0.3, 74 * PX, 0.2]} />
                <meshStandardMaterial color="#f2c230" flatShading />
              </mesh>
              <mesh position={[0.25, -0.15, 0.35]} rotation-x={0.6} castShadow>
                <boxGeometry args={[0.1, 0.1, 0.7]} />
                <meshStandardMaterial color="#e0b020" flatShading />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
