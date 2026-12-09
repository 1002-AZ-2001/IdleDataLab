/**
 * Scène 3D low-poly du bureau (lot 15), chargée en différé : elle dessine le même modèle que la scène 2D.
 * L'affichage ne décide de rien : il montre l'état du moteur.
 * Caméra orthographique isométrique : rotation ±45°, zoom ×0,8 à ×1,6, pas de déplacement, bouton « Recentrer ».
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GameState } from '../../../game/engine';
import { Icon } from '../../common/Icon';
import type { Bubble, GarageTarget } from '../Garage';
import { PX } from './iso3d';
import { AssemblyLine } from './parts/AssemblyLine';
import { Bench } from './parts/Bench';
import { Desk } from './parts/Desk';
import { PosterWall } from './parts/PosterWall';
import { Room } from './parts/Room';
import { sceneOf, type Layout } from './sceneModel';

export interface Scene3DProps {
  world: GameState;
  bubbles: Bubble[];
  working: boolean;
  speed: number;
  onOpen(t: GarageTarget): void;
  onLost(): void;
}

/** Direction de la caméra : vue isométrique du coin avant (+x, +y), comme la 2D. */
const DIR = new Vector3(1, 0.82, 1).normalize();
const BASE_AZIMUTH = Math.atan2(DIR.x, DIR.z);
const POLAR = Math.acos(DIR.y);

function Rig({ L, controls }: { L: Layout; controls: RefObject<OrbitControlsImpl | null> }) {
  const { camera, size } = useThree();
  const [base, setBase] = useState(40);
  useLayoutEffect(() => {
    const center = new Vector3(L.w / 2, L.h * PX * 0.35, L.d / 2);
    camera.position.copy(center).addScaledVector(DIR, 40);
    const zoom = Math.min(size.width / ((L.w + L.d) * 0.82), size.height / ((L.w + L.d) * 0.47 + L.h * PX * 0.9));
    camera.zoom = zoom;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    setBase(zoom);
    const c = controls.current;
    if (c) {
      c.target.copy(center);
      c.update();
      c.saveState();
    }
  }, [L, size.width, size.height, camera, controls]);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      // Pas d'inertie : avec le rendu à la demande, l'élan non consommé ferait tourner la vue au clic suivant.
      enableDamping={false}
      minPolarAngle={POLAR}
      maxPolarAngle={POLAR}
      minAzimuthAngle={BASE_AZIMUTH - Math.PI / 4}
      maxAzimuthAngle={BASE_AZIMUTH + Math.PI / 4}
      minZoom={base * 0.8}
      maxZoom={base * 1.6}
    />
  );
}

export default function Scene3D({ world, working, onOpen, onLost }: Scene3DProps) {
  const m = sceneOf(world);
  const L = m.layout;
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [hover, setHover] = useState<GarageTarget | null>(null);
  const [bx, by] = L.bench;
  const hit = (t: GarageTarget) => ({
    onClick: (e: { stopPropagation(): void }) => {
      e.stopPropagation();
      onOpen(t);
    },
    onPointerOver: (e: { stopPropagation(): void }) => {
      e.stopPropagation();
      setHover(t);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      setHover(null);
      document.body.style.cursor = '';
    },
  });
  const founder = m.desks.find((d) => d.founder)!;
  return (
    <div className={`g-scene3d g-loc-${world.location}`} role="group" aria-label={m.desc}>
      <Canvas
        orthographic
        shadows
        dpr={[1, 2]}
        frameloop={working ? 'always' : 'demand'}
        camera={{ position: [20, 20, 20], zoom: 40, near: -100, far: 200 }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost)}
      >
        <color attach="background" args={['#f5efe3']} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={['#fff6e6', '#c9b79c', 0.45]} />
        <directionalLight position={[L.w + 6, 14, L.d + 4]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} />
        <pointLight position={[0.6, 1.6, 2.5]} intensity={0.6} color="#bfe3f2" distance={6} />
        <Rig L={L} controls={controls} />
        <Room L={L} />
        {L.line && <AssemblyLine w={L.w} working={working} />}
        {m.desks.map((d) =>
          d.founder ? null : <Desk key={d.seat} desk={d} working={working} retro={m.retro} folder={false} hover={false} />,
        )}
        <group {...hit('desk')}>
          <Desk desk={founder} working={working} retro={m.retro} folder={m.folder} hover={hover === 'desk'} />
        </group>
        <group {...hit('bench')}>
          <Bench x={bx} y={by} empty={m.protos.length < 2} hover={hover === 'bench'} />
        </group>
        <group {...hit('wall')}>
          <PosterWall posters={m.posters} line={L.line} hover={hover === 'wall'} />
        </group>
      </Canvas>
      <div className="g-scene3d-targets">
        <button type="button" className="sr-only" aria-label={m.labels.desk} onClick={() => onOpen('desk')} />
        <button type="button" className="sr-only" aria-label={m.labels.bench} onClick={() => onOpen('bench')} />
        <button type="button" className="sr-only" aria-label={m.labels.wall} onClick={() => onOpen('wall')} />
      </div>
      <button type="button" className="g-scene3d-reset" title="Recentrer la vue" aria-label="Recentrer la vue" onClick={() => controls.current?.reset()}>
        <Icon name="home" size={18} />
      </button>
    </div>
  );
}
