/** Véhicules devant le garage et l'atelier (lot 67) : la fourgonnette garée, et une voiture de temps en temps. */
import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { REAL } from '../map';
import { passing, type Road, type Street as StreetModel } from '../street';
import { LogoFace } from './LogoFace';
import { solid, stationModels } from './models';

/** Carrosserie teintée à chaque passage : elle a sa propre matière. */
const paint = solid.clone();
const HALF = [-REAL.voiture.wide / 2, 0, -REAL.voiture.long / 2] as const;

/** `moving` : le mouvement est permis ; `running` : le temps avance. En pause, la voiture s'arrête où elle est. */
export function Street({ van, road, logo, moving, running }: Pick<StreetModel, 'van' | 'road'> & { logo: string; moving: boolean; running: boolean }) {
  return (
    <group>
      {van && <Van x={van.x} y={van.y} logo={logo} />}
      {moving && <Passing road={road} running={running} />}
    </group>
  );
}

const Van = memo(function Van({ x, y, logo }: { x: number; y: number; logo: string }) {
  return (
    <group position={[x, 0, y]}>
      <mesh geometry={stationModels.peek()!.fourgonnette} material={solid} castShadow receiveShadow dispose={null} />
      <LogoFace svg={logo} size={0.62} position={[REAL.fourgonnette.wide - 0.035, 1.3, 1.25]} turned />
    </group>
  );
});

function Passing({ road, running }: { road: Road; running: boolean }) {
  const ref = useRef<Group>(null);
  const clock = useRef(0);
  useFrame((_, delta) => {
    if (!running) return;
    // Un onglet caché ne fait pas sauter la voiture.
    clock.current += Math.min(delta, 0.1);
    const car = passing(road, clock.current);
    const group = ref.current!;
    group.visible = !!car;
    if (!car) return;
    group.position.set(car.x, 0, car.y);
    group.rotation.y = car.turn;
    group.scale.setScalar(car.scale);
    paint.color.set(car.color);
  });
  const parts = stationModels.peek()!;
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={parts['voiture-caisse']} material={paint} position={HALF} castShadow receiveShadow dispose={null} />
      <mesh geometry={parts['voiture-details']} material={solid} position={HALF} castShadow receiveShadow dispose={null} />
    </group>
  );
}
