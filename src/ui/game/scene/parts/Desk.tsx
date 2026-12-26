/** Postes de travail en 3D. Le fondateur reste dans son propre groupe cliquable. */
import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DynamicDrawUsage, Matrix4, type InstancedMesh } from 'three';
import type { SceneDesk, SceneProps, ScreenEra } from '../sceneModel';
import { ContactShadows, HoverRing } from './Block';
import type { ModelPart } from './modelNames';
import { glow, solid, stationModels } from './models';
import { workstations, type Batch } from './workstations';

interface DeskProps {
  desks: SceneDesk[];
  working: boolean;
  screens: ScreenEra;
  phone?: SceneProps['phone'];
  folder?: boolean;
  hover?: boolean;
}

export const Desks = memo(function Desks({ desks, working, screens, phone = 'touches', folder = false, hover = false }: DeskProps) {
  const batches = useMemo(() => workstations(desks, { screens, working, hover, phone, folder }), [desks, screens, working, hover, phone, folder]);
  const shadows = useMemo(() => desks.map(({ x, y }) => ({ x: x - 0.25, y: y - 0.25, w: 2.1, d: 2.1 })), [desks]);
  return (
    <group>
      <ContactShadows boxes={shadows} />
      {hover && desks.map(({ seat, x, y }) => <HoverRing key={seat} x={x} y={y} w={1.75} d={1.6} />)}
      {batches.map((b) => (
        // Le nombre d'exemplaires est fixé à la création du maillage : la clé le recrée après une embauche.
        <PartBatch key={`${b.part}:${b.spots.length}`} {...b} working={working} />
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

const isHead = (part: ModelPart) => part === 'tete' || part.startsWith('coiffure-');
const isArm = (part: ModelPart) => part === 'bras' || part === 'mains';
/** Centres de rotation, depuis le coin du bureau : épaules (hauteur, y) et cou (x, hauteur). */
const SHOULDERS = [0.78, 0.8] as const;
const NECK = [1.31, 0.95] as const;

/** Une partie du modèle, répétée à toutes ses places. Bras et têtes bougent, chaque siège à son rythme. */
export function PartBatch({ part, spots, working = false }: Batch & { working?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const [step, back] = useMemo(() => [new Matrix4(), new Matrix4()], []);
  const moves = isHead(part) || isArm(part);
  const screen = part.startsWith('dalle-');

  const pose = useCallback((seconds: number | null) => {
    const mesh = ref.current!;
    spots.forEach(({ seat, x, y }, i) => {
      if (seconds === null || !moves) step.makeTranslation(x, 0, y);
      else if (isArm(part)) {
        // Les épaules tournent un peu : une main descend sur le clavier, l'autre remonte.
        const [h, z] = SHOULDERS;
        step.makeRotationX(Math.sin(seconds * 9 + seat * 0.37) * 0.07).setPosition(x, h, y + z).multiply(back.makeTranslation(0, -h, -z));
      } else {
        const [n, h] = NECK;
        step.makeRotationZ(Math.sin((seconds * 6 + seat * 0.37) * 0.25) * 0.05).setPosition(x + n, h, y).multiply(back.makeTranslation(-n, -h, 0));
      }
      mesh.setMatrixAt(i, step);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots, part, moves, step, back]);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    const color = new Color();
    spots.forEach((s, i) => mesh.setColorAt(i, color.set(s.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (moves) mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    pose(null);
    mesh.computeBoundingSphere();
    if (moves && mesh.boundingSphere) mesh.boundingSphere.radius += 0.05; // déplacement maximal
  }, [spots, moves, pose]);

  useFrame(({ clock }) => {
    if (working && moves) pose(clock.elapsedTime);
  });
  return <instancedMesh ref={ref} args={[stationModels.peek()![part], screen ? glow : solid, spots.length]} castShadow={!screen} receiveShadow={!screen} />;
}
