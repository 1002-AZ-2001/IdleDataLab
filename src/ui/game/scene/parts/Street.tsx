/** Véhicules devant l'entreprise (lots 67 et 70) : la fourgonnette garée, puis les voitures et les camions qui passent. */
import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { REAL } from '../map';
import { fleetSize, traffic, type Moving, type Road, type Street as StreetModel, type VehicleKind } from '../street';
import { LogoFace } from './LogoFace';
import { machineModels, solid, stationModels, transportModels } from './models';
import { useParts } from './useParts';

/** Carrosseries teintées à chaque passage : chacune a sa propre matière. Trois véhicules au plus se suivent dans la rue. */
const PAINTS = [solid.clone(), solid.clone(), solid.clone()];
/** Coin d'un modèle, pour que le véhicule tourne autour de son milieu. Une voiture est modelée vers le joueur, un camion vers la droite. */
const CAR = [-REAL.voiture.wide / 2, 0, -REAL.voiture.long / 2] as const;
const TRUCK = [-REAL.camion.long / 2, 0, -REAL.camion.wide / 2] as const;
const SEMI = [-REAL.semi.long / 2, 0, -REAL.semi.wide / 2] as const;

/** `moving` : le mouvement est permis ; `running` : le temps avance. En pause, chaque véhicule s'arrête où il est. */
export function Street({ van, road, logo, moving, running }: Pick<StreetModel, 'van' | 'road'> & { logo: string; moving: boolean; running: boolean }) {
  return (
    <group>
      {van && <Van x={van.x} y={van.y} logo={logo} />}
      {moving && <Traffic road={road} logo={logo} running={running} />}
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

function place(group: Group | null | undefined, v: Moving | undefined) {
  if (!group) return;
  group.visible = !!v;
  if (!v) return;
  group.position.set(v.x, 0, v.y);
  const turn = v.kind === 'voiture' ? Math.PI / 2 : 0;
  group.rotation.y = v.east ? turn : turn - Math.PI;
  group.scale.setScalar(v.scale);
}

/** Autant de voitures que la rue en contient ; un camion et une semi-remorque, jamais deux à la fois. */
function Traffic({ road, logo, running }: { road: Road; logo: string; running: boolean }) {
  // Seuls l'usine et le campus ont des camions.
  const heavy = road.series.length > 1;
  const trucks = useParts(heavy ? machineModels : null);
  const semis = useParts(heavy ? transportModels : null, road.series.includes('semi'));
  const paints = PAINTS.slice(0, fleetSize(road));
  const cars = useRef<(Group | null)[]>([]);
  const truck = useRef<Group>(null);
  const semi = useRef<Group>(null);
  const clock = useRef(0);
  const departed = useRef(new Map<number, VehicleKind>());
  useFrame((_, delta) => {
    if (!running) return;
    // Un onglet caché ne fait pas sauter les véhicules.
    clock.current += Math.min(delta, 0.1);
    const list = traffic(road, clock.current, departed.current);
    paints.forEach((paint, i) => {
      const car = list.find((v) => v.kind === 'voiture' && v.rank % paints.length === i);
      if (car) paint.color.set(car.color);
      place(cars.current[i], car);
    });
    place(truck.current, list.find((v) => v.kind === 'camion'));
    place(semi.current, list.find((v) => v.kind === 'semi'));
  });
  const parts = stationModels.peek()!;
  return (
    <group>
      {paints.map((paint, i) => (
        <group key={i} ref={(g) => { cars.current[i] = g; }} visible={false}>
          <mesh geometry={parts['voiture-caisse']} material={paint} position={CAR} castShadow receiveShadow dispose={null} />
          <mesh geometry={parts['voiture-details']} material={solid} position={CAR} castShadow receiveShadow dispose={null} />
        </group>
      ))}
      {trucks && (
        <group ref={truck} visible={false}>
          <mesh geometry={trucks.camion} material={solid} position={TRUCK} castShadow receiveShadow dispose={null} />
          {/* Le logo est sur les deux flancs : on voit l'un ou l'autre selon le sens. */}
          <LogoFace svg={logo} size={1.5} position={[-1.1, 2.05, REAL.camion.wide / 2 + 0.005]} />
          <group rotation-y={Math.PI}>
            <LogoFace svg={logo} size={1.5} position={[1.1, 2.05, REAL.camion.wide / 2 + 0.005]} />
          </group>
        </group>
      )}
      {semis && (
        <group ref={semi} visible={false}>
          <mesh geometry={semis.semi} material={solid} position={SEMI} castShadow receiveShadow dispose={null} />
        </group>
      )}
    </group>
  );
}
