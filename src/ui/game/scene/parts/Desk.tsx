/** Poste de travail : bureau, écran, clavier et personne assise (fondateur ou employé). */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { C, type SceneDesk } from '../sceneModel';
import { PX } from '../iso3d';
import { Block } from './Block';

export function Desk({ desk, working, retro, folder, hover }: { desk: SceneDesk; working: boolean; retro: boolean; folder: boolean; hover: boolean }) {
  const { x, y } = desk;
  const screen = retro ? (working ? '#7dff9a' : '#2c5a36') : working ? '#9bd0ff' : '#3b4a5c';
  return (
    <group>
      {/* plateau et pieds */}
      <Block x={x} y={y} w={0.12} d={1.6} h={30} color={C.woodSide} />
      <Block x={x} y={y} z={30} w={0.95} d={1.6} h={4} color={hover ? '#e9b47c' : C.woodTop} />
      <Block x={x + 0.83} y={y} w={0.12} d={0.12} h={30} color={C.woodSide} />
      <Block x={x + 0.83} y={y + 1.48} w={0.12} d={0.12} h={30} color={C.woodSide} />
      {/* écran et clavier */}
      <Block x={x + 0.15} y={y + 0.4} z={36} w={0.1} d={0.8} h={30} color="#2b2a33" />
      <Block x={x + 0.25} y={y + 0.45} z={39} w={0.02} d={0.7} h={24} color={screen} emissive={screen} intensity={working ? 0.9 : 0.25} />
      <Block x={x + 0.45} y={y + 0.5} z={34} w={0.25} d={0.6} h={2} color="#dfe3e8" />
      {desk.founder && <Block x={x + 0.5} y={y + 1.3} z={34} w={0.2} d={0.2} h={10} color="#e85d4a" />}
      {desk.founder && folder && <Block x={x + 0.42} y={y + 0.05} z={34} w={0.4} d={0.32} h={3} color="#e9c46a" />}
      <Person desk={desk} working={working} />
    </group>
  );
}

/** Personne assise face à son écran (vers −x), en volumes simples. */
function Person({ desk, working }: { desk: SceneDesk; working: boolean }) {
  const { look } = desk;
  const arms = useRef<Group>(null);
  const head = useRef<Group>(null);
  const phase = desk.seat * 0.37;
  useFrame(({ clock }) => {
    if (!working) return;
    const t = clock.getElapsedTime() * 6 + phase;
    if (arms.current) arms.current.position.y = Math.sin(t) * 0.015;
    if (head.current) head.current.rotation.z = Math.sin(t * 0.25) * 0.05;
  });
  const px = desk.x + 1.45;
  const py = desk.y + 0.9;
  return (
    <group position={[px, 0, py]}>
      {/* chaise */}
      <mesh position={[0.1, 20 * PX, 0]} castShadow>
        <boxGeometry args={[0.4, 0.08, 0.4]} />
        <meshStandardMaterial color="#5b6270" flatShading />
      </mesh>
      <mesh position={[0.3, 36 * PX, 0]} castShadow>
        <boxGeometry args={[0.06, 0.5, 0.36]} />
        <meshStandardMaterial color="#5b6270" flatShading />
      </mesh>
      {/* jambes */}
      <mesh position={[-0.1, 22 * PX, 0]} castShadow>
        <boxGeometry args={[0.36, 0.12, 0.3]} />
        <meshStandardMaterial color={C.jeans} flatShading />
      </mesh>
      <mesh position={[-0.25, 10 * PX, 0]} castShadow>
        <boxGeometry args={[0.1, 0.34, 0.28]} />
        <meshStandardMaterial color={C.jeans} flatShading />
      </mesh>
      {/* buste (sweat) */}
      <mesh position={[0.08, 44 * PX, 0]} castShadow>
        <boxGeometry args={[0.3, 0.5, 0.38]} />
        <meshStandardMaterial color={look.hoodie} flatShading />
      </mesh>
      {/* bras vers le clavier */}
      <group ref={arms}>
        <mesh position={[-0.15, 50 * PX, 0.13]} castShadow>
          <boxGeometry args={[0.36, 0.09, 0.09]} />
          <meshStandardMaterial color={look.shade} flatShading />
        </mesh>
        <mesh position={[-0.15, 50 * PX, -0.13]} castShadow>
          <boxGeometry args={[0.36, 0.09, 0.09]} />
          <meshStandardMaterial color={look.shade} flatShading />
        </mesh>
      </group>
      {/* tête et cheveux */}
      <group ref={head} position={[0.06, 66 * PX, 0]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.17, 1]} />
          <meshStandardMaterial color={look.skin} flatShading />
        </mesh>
        <mesh position={[0.03, 0.07, 0]} castShadow>
          <icosahedronGeometry args={[0.15, 0]} />
          <meshStandardMaterial color={look.hair} flatShading />
        </mesh>
      </group>
    </group>
  );
}
