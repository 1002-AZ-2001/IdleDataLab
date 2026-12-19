/** Poste de travail : bureau, écran, clavier et personne assise (fondateur ou employé). */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { C, type SceneDesk, type SceneProps, type ScreenEra } from '../sceneModel';
import { PX } from '../iso3d';
import { Block, Footprint } from './Block';

export function Desk({ desk, working, screens, phone = 'touches', folder, hover }: { desk: SceneDesk; working: boolean; screens: ScreenEra; phone?: SceneProps['phone']; folder: boolean; hover: boolean }) {
  const { x, y, station } = desk;
  const screen = screens === 'vert' ? (working ? '#7dff9a' : '#2c5a36') : working ? '#9bd0ff' : '#3b4a5c';
  const top = hover ? '#e9b47c' : station === 'labo' ? '#f1efe9' : station === 'soudure' ? '#5b6270' : C.woodTop;
  const side = station === 'labo' ? '#c9c5bb' : station === 'soudure' ? '#41464f' : C.woodSide;
  return (
    <group>
      <Footprint x={x} y={y} w={1.75} d={1.6} hover={hover} />
      {/* plateau et pieds */}
      <Block x={x} y={y} w={0.12} d={1.6} h={30} color={side} />
      <Block x={x} y={y} z={30} w={0.95} d={1.6} h={4} color={top} />
      <Block x={x + 0.83} y={y} w={0.12} d={0.12} h={30} color={side} />
      <Block x={x + 0.83} y={y + 1.48} w={0.12} d={0.12} h={30} color={side} />
      {/* écran selon l'époque : cathodique profond, puis dalle fine */}
      {station !== 'labo' &&
        (screens === 'plat' ? (
          <>
            <Block x={x + 0.2} y={y + 0.7} z={34} w={0.1} d={0.2} h={8} color="#2b2a33" />
            <Block x={x + 0.2} y={y + 0.35} z={42} w={0.04} d={0.9} h={30} color="#2b2a33" />
            <Block x={x + 0.24} y={y + 0.39} z={44} w={0.02} d={0.82} h={26} color={screen} emissive={screen} intensity={working ? 0.9 : 0.25} />
          </>
        ) : (
          <>
            <Block x={x + 0.1} y={y + 0.4} z={34} w={0.32} d={0.8} h={30} color={screens === 'vert' ? '#d9d1c0' : '#cfcac0'} />
            <Block x={x + 0.42} y={y + 0.47} z={38} w={0.02} d={0.66} h={22} color={screen} emissive={screen} intensity={working ? 0.9 : 0.25} />
          </>
        ))}
      {station !== 'labo' && <Block x={x + 0.5} y={y + 0.5} z={34} w={0.25} d={0.6} h={2} color="#dfe3e8" />}
      {station === 'soudure' && (
        <>
          {/* oscilloscope et fer à souder */}
          <Block x={x + 0.15} y={y + 1.22} z={34} w={0.35} d={0.32} h={14} color="#3a3d42" />
          <Block x={x + 0.5} y={y + 1.27} z={38} w={0.01} d={0.22} h={7} color="#7dff9a" emissive="#7dff9a" intensity={0.8} />
          <Block x={x + 0.6} y={y + 0.08} z={34} w={0.08} d={0.08} h={10} color="#c8443a" />
          <Block x={x + 0.55} y={y + 0.05} z={44} w={0.25} d={0.04} h={2} color="#9aa1a9" />
        </>
      )}
      {station === 'dessin' && (
        // planche à dessin inclinée, feuille et règle
        <group position={[x + 0.55, 46 * PX, y + 1.15]} rotation-z={0.6}>
          <mesh castShadow>
            <boxGeometry args={[0.04, 0.5, 0.7]} />
            <meshStandardMaterial color="#f7f3ea" flatShading />
          </mesh>
          <mesh position={[0.03, 0.05, 0]}>
            <boxGeometry args={[0.01, 0.06, 0.6]} />
            <meshStandardMaterial color="#2f6fb3" flatShading />
          </mesh>
        </group>
      )}
      {station === 'labo' && (
        <>
          {/* microscope et flacons */}
          <Block x={x + 0.25} y={y + 0.55} z={34} w={0.3} d={0.3} h={4} color="#2b2a33" />
          <Block x={x + 0.35} y={y + 0.62} z={38} w={0.08} d={0.1} h={26} color="#e6e9ee" />
          <Block x={x + 0.3} y={y + 0.6} z={60} w={0.22} d={0.14} h={6} color="#2b2a33" />
          <Block x={x + 0.3} y={y + 1.1} z={34} w={0.1} d={0.1} h={12} color="#7fb2e5" opacity={0.8} />
          <Block x={x + 0.45} y={y + 1.25} z={34} w={0.1} d={0.1} h={9} color="#3ddc84" opacity={0.8} />
          <Block x={x + 0.3} y={y + 1.35} z={34} w={0.1} d={0.1} h={14} color="#f2c230" opacity={0.8} />
        </>
      )}
      {desk.founder && <Phone x={x + 0.45} y={y + 1.25} kind={phone} />}
      {desk.founder && folder && <Block x={x + 0.42} y={y + 0.05} z={34} w={0.4} d={0.32} h={3} color="#e9c46a" />}
      <Person desk={desk} working={working} />
    </group>
  );
}

/** Téléphone du fondateur : à cadran, à touches, puis smartphone posé à plat. */
function Phone({ x, y, kind }: { x: number; y: number; kind: SceneProps['phone'] }) {
  if (kind === 'smartphone') return <Block x={x} y={y} z={34} w={0.12} d={0.22} h={1} color="#2b2a33" />;
  return (
    <>
      <Block x={x} y={y} z={34} w={0.26} d={0.22} h={7} color={kind === 'cadran' ? '#e85d4a' : '#e9e4d8'} />
      <Block x={x - 0.02} y={y + 0.02} z={41} w={0.3} d={0.07} h={4} color={kind === 'cadran' ? '#c94a39' : '#cfc8b8'} />
      {kind === 'cadran' ? <Block x={x + 0.08} y={y + 0.08} z={41} w={0.1} d={0.1} h={1} color="#fdf6e3" /> : <Block x={x + 0.04} y={y + 0.1} z={41} w={0.16} d={0.1} h={1} color="#9aa1a9" />}
    </>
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
