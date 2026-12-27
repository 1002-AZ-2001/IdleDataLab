/** Figurants de l'étage ouvert (lot 64) et de la rue (lot 67). Un appel de dessin par partie de modèle. */
import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DynamicDrawUsage, Matrix4, type InstancedMesh } from 'three';
import type { Person } from '../people';
import { castsShadow, crowd, placePart, type CrowdBatch } from './crowd';
import { solid, stationModels } from './models';

/** `moving` : le mouvement est permis ; `running` : le temps avance. En pause, chacun s'arrête où il est. */
export const People = memo(function People({ people, moving, running }: { people: Person[]; moving: boolean; running: boolean }) {
  const batches = useMemo(() => crowd(people), [people]);
  const clock = useRef(0);
  // Une seule horloge, avancée avant les parties : un onglet caché ne fait sauter personne.
  useFrame((_, delta) => {
    if (moving && running) clock.current += Math.min(delta, 0.1);
  }, -1);
  return batches.map((b) => <Crowd key={`${b.part}:${b.spots.length}`} {...b} clock={clock} moving={moving} running={running} />);
});

function Crowd({ part, spots, clock, moving, running }: CrowdBatch & { clock: { current: number }; moving: boolean; running: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const step = useMemo(() => new Matrix4(), []);
  const pose = useCallback(() => {
    const mesh = ref.current!;
    const t = moving ? clock.current : null;
    spots.forEach((s, i) => mesh.setMatrixAt(i, placePart(part, s, t, step)));
    mesh.instanceMatrix.needsUpdate = true;
  }, [part, spots, clock, moving, step]);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const color = new Color();
    spots.forEach((s, i) => mesh.setColorAt(i, color.set(s.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    pose();
  }, [spots, pose]);
  useFrame(() => {
    if (moving && running) pose();
  });
  // Les marcheurs traversent l'étage : leur volume change à chaque image, on ne le calcule pas.
  return <instancedMesh ref={ref} args={[stationModels.peek()![part], solid, spots.length]} castShadow={castsShadow(part)} receiveShadow frustumCulled={false} />;
}
