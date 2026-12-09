/**
 * Scène 3D low-poly du bureau (lot 15), chargée en différé : elle dessine le même modèle que la scène 2D.
 * L'affichage ne décide de rien : il montre l'état du moteur.
 */
import { Canvas } from '@react-three/fiber';
import type { GameState } from '../../../game/engine';
import type { Bubble, GarageTarget } from '../Garage';
import { sceneOf } from './sceneModel';

export interface Scene3DProps {
  world: GameState;
  bubbles: Bubble[];
  working: boolean;
  speed: number;
  onOpen(t: GarageTarget): void;
  onLost(): void;
}

export default function Scene3D({ world, onLost }: Scene3DProps) {
  const m = sceneOf(world);
  const L = m.layout;
  const H = L.h / 60;
  return (
    <div className="g-scene3d" role="group" aria-label={m.desc}>
      <Canvas
        orthographic
        dpr={[1, 2]}
        camera={{ position: [L.w / 2 + 10, 10, L.d / 2 + 10], zoom: 40 }}
        onCreated={({ gl, camera }) => {
          camera.lookAt(L.w / 2, 0, L.d / 2);
          gl.domElement.addEventListener('webglcontextlost', onLost);
        }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[6, 12, 8]} intensity={1.2} />
        <mesh rotation-x={-Math.PI / 2} position={[L.w / 2, 0, L.d / 2]}>
          <planeGeometry args={[L.w, L.d]} />
          <meshStandardMaterial color={L.floor} />
        </mesh>
        <mesh position={[L.w / 2, H / 2, 0]}>
          <boxGeometry args={[L.w, H, 0.1]} />
          <meshStandardMaterial color={L.wallR} />
        </mesh>
        <mesh position={[0, H / 2, L.d / 2]}>
          <boxGeometry args={[0.1, H, L.d]} />
          <meshStandardMaterial color={L.wallL} />
        </mesh>
      </Canvas>
    </div>
  );
}
