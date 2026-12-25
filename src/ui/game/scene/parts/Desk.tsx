/** Postes de travail en 3D. Le fondateur reste dans son propre groupe cliquable. */
import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DynamicDrawUsage, Matrix4, type InstancedMesh } from 'three';
import type { SceneDesk, SceneProps, ScreenEra } from '../sceneModel';
import { PX } from '../iso3d';
import { Block, BlockBatch, Footprint } from './Block';
import { workstations } from './workstations';

interface DeskProps {
  desks: SceneDesk[];
  working: boolean;
  screens: ScreenEra;
  phone?: SceneProps['phone'];
  folder?: boolean;
  hover?: boolean;
}

export const Desks = memo(function Desks({ desks, working, screens, phone = 'touches', folder, hover = false }: DeskProps) {
  const parts = useMemo(() => workstations(desks, screens, working, hover), [desks, screens, working, hover]);
  return (
    <group>
      <BlockBatch boxes={parts.furniture} />
      <BlockBatch boxes={parts.displays} emissive={parts.screen} intensity={working ? 0.9 : 0.25} />
      <BlockBatch boxes={parts.scopes} emissive={parts.phosphor} intensity={0.8} />
      <BlockBatch boxes={parts.seats} receiveShadow={false} roughness={1} />
      <People desks={desks} working={working} />
      {desks.map(({ seat, x, y, station, founder }) => (
        <group key={seat}>
          <Footprint x={x} y={y} w={1.75} d={1.6} hover={hover} />
          {station === 'dessin' && (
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
              <Block x={x + 0.3} y={y + 1.1} z={34} w={0.1} d={0.1} h={12} color="#7fb2e5" opacity={0.8} />
              <Block x={x + 0.45} y={y + 1.25} z={34} w={0.1} d={0.1} h={9} color="#3ddc84" opacity={0.8} />
              <Block x={x + 0.3} y={y + 1.35} z={34} w={0.1} d={0.1} h={14} color="#f2c230" opacity={0.8} />
            </>
          )}
          {founder && <Phone x={x + 0.45} y={y + 1.25} kind={phone} />}
          {founder && folder && <Block x={x + 0.42} y={y + 0.05} z={34} w={0.4} d={0.32} h={3} color="#e9c46a" />}
        </group>
      ))}
    </group>
  );
}, (a, b) => {
  // Les objets du modèle sont recréés à chaque semaine. La tenue dépend du
  // nom, le mobilier du poste et de l’époque. Le reste du jeu ne les affecte pas.
  if (a.working !== b.working || a.screens !== b.screens || a.phone !== b.phone || a.folder !== b.folder || a.hover !== b.hover) return false;
  return a.desks.length === b.desks.length && a.desks.every((seat, i) => {
    const next = b.desks[i];
    return seat.name === next.name && seat.seat === next.seat && seat.station === next.station &&
      seat.x === next.x && seat.y === next.y && seat.founder === next.founder;
  });
});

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

/** Trois maillages animés pour le groupe entier. Chaque siège garde ses
 * couleurs et son propre rythme, y compris après un recrutement ou un départ. */
function People({ desks, working }: Pick<DeskProps, 'desks' | 'working'>) {
  const arms = useRef<InstancedMesh>(null);
  const heads = useRef<InstancedMesh>(null);
  const hair = useRef<InstancedMesh>(null);
  const matrix = useMemo(() => new Matrix4(), []);

  const pose = useCallback((seconds: number | null) => {
    const a = arms.current!, h = heads.current!, locks = hair.current!;
    for (let i = 0; i < desks.length; i++) {
      const desk = desks[i];
      const x = desk.x + 1.45, y = desk.y + 0.9;
      const t = seconds === null ? 0 : seconds * 6 + desk.seat * 0.37;
      const lift = 50 * PX + Math.sin(t) * 0.015;
      a.setMatrixAt(2 * i, matrix.makeTranslation(x - 0.15, lift, y + 0.13));
      a.setMatrixAt(2 * i + 1, matrix.makeTranslation(x - 0.15, lift, y - 0.13));
      const angle = Math.sin(t * 0.25) * 0.05;
      matrix.makeRotationZ(angle).setPosition(x + 0.06, 66 * PX, y);
      h.setMatrixAt(i, matrix);
      // Décalage local des cheveux dans le repère incliné de la tête.
      const cos = Math.cos(angle), sin = Math.sin(angle);
      matrix.setPosition(x + 0.06 + 0.03 * cos - 0.07 * sin, 66 * PX + 0.03 * sin + 0.07 * cos, y);
      locks.setMatrixAt(i, matrix);
    }
    a.instanceMatrix.needsUpdate = true;
    h.instanceMatrix.needsUpdate = true;
    locks.instanceMatrix.needsUpdate = true;
  }, [desks, matrix]);

  useLayoutEffect(() => {
    const a = arms.current!, h = heads.current!, locks = hair.current!;
    const color = new Color();
    desks.forEach(({ look }, i) => {
      a.setColorAt(2 * i, color.set(look.shade));
      a.setColorAt(2 * i + 1, color);
      h.setColorAt(i, color.set(look.skin));
      locks.setColorAt(i, color.set(look.hair));
    });
    pose(null);
    for (const mesh of [a, h, locks]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.02; // déplacement maximal des bras
    }
  }, [desks, pose]);

  useFrame(({ clock }) => {
    if (working) pose(clock.elapsedTime);
  });
  return (
    <group>
      <instancedMesh ref={arms} args={[undefined, undefined, desks.length * 2]} castShadow>
        <boxGeometry args={[0.36, 0.09, 0.09]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, desks.length]} castShadow>
        <icosahedronGeometry args={[0.17, 1]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={hair} args={[undefined, undefined, desks.length]} castShadow>
        <icosahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
    </group>
  );
}
