/** Machines de l'usine et du campus (lot 56) : chaîne, robots, banc de test, emballage, quai et camion. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Matrix4, type BufferGeometry, type InstancedMesh } from 'three';
import type { FlowLayout, SceneFlow } from '../sceneModel';
import { LogoFace } from './LogoFace';
import { glow, machineModels, solid } from './models';
import { BELT, production, spotAt, type MachineBatch } from './production';
import { useParts } from './useParts';

interface MachinesProps {
  layout: FlowLayout;
  cartons: SceneFlow['cartons'];
  shipping: boolean;
  robots: boolean;
  /** Dessin SVG du logo de l'entreprise, sur le flanc du camion. */
  logo: string;
  /** La chaîne tourne : l'équipe travaille. */
  working: boolean;
  /** Le temps passe : le carton du quai avance. */
  running: boolean;
}

export function Machines({ layout, cartons, shipping, robots, logo, working, running }: MachinesProps) {
  const models = useParts(machineModels);
  // Temps de la chaîne et du quai, gardés ici : une vente de plus recrée les cartons sans les faire reculer.
  const clocks = useRef<Clocks>({ line: 0, dock: 0 });
  useFrame((_, delta) => {
    if (!running) return;
    const step = Math.min(delta, 0.1); // la première image après une pause ne fait pas sauter les cartons
    if (working) clocks.current.line += step;
    clocks.current.dock += step;
  });
  const batches = useMemo(() => production(layout, { cartons, shipping, robots }), [layout, cartons, shipping, robots]);
  if (!models) return null;
  const { truck } = layout;
  return (
    <group>
      {batches.map((b) => (
        // Le nombre d'exemplaires est fixé à la création du maillage : la clé le recrée quand il change.
        <Machine key={`${b.part}:${b.spots.length}`} {...b} geometry={models[b.part]} clocks={clocks} running={running} />
      ))}
      {shipping && <LogoFace svg={logo} size={0.9} position={[truck.x + truck.w * 0.34, 1.1, truck.y + truck.d - 0.19]} />}
    </group>
  );
}

interface Clocks {
  line: number;
  dock: number;
}

function Machine({ part, spots, geometry, clocks, running }: MachineBatch & { geometry: BufferGeometry; clocks: RefObject<Clocks>; running: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const matrix = useMemo(() => new Matrix4(), []);

  const pose = useCallback(() => {
    const mesh = ref.current!;
    const { line, dock } = clocks.current;
    spots.forEach((s, i) => {
      if (part === 'robot-bras') matrix.makeRotationY(Math.sin(line * 2 + i) * 0.35);
      else matrix.identity();
      const [x, y] = spotAt(s, s.z === BELT ? line : dock);
      mesh.setMatrixAt(i, matrix.setPosition(x, s.z, y));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots, part, matrix, clocks]);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const color = new Color();
    spots.forEach((s, i) => mesh.setColorAt(i, color.set(s.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    pose();
    mesh.computeBoundingSphere();
  }, [spots, pose]);

  // Forme et matière servent ailleurs : seules les places sont libérées quand le nombre d'exemplaires change.
  useEffect(() => {
    const mesh = ref.current!;
    return () => {
      mesh.dispose();
    };
  }, []);

  const moves = part === 'robot-bras' || part === 'carton';
  useFrame(() => {
    if (moves && running) pose();
  });
  const light = part === 'voyant';
  return <instancedMesh ref={ref} args={[geometry, light ? glow : solid, spots.length]} castShadow={!light} receiveShadow={!light} frustumCulled={!moves} dispose={null} />;
}
