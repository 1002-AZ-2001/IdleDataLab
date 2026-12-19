/** Effets animés de la scène 3D : bulles de développement, confettis, pièce de vente, mégaphone. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, Sprite } from 'three';
import { WEEK_MS } from '../../../../content/hardware';
import type { Bubble } from '../../Garage';
import { Block } from './Block';
import { PX } from '../iso3d';
import { badgeTexture } from './labelTexture';

const BUBBLE = { tech: ['T', '#2f7fd0'], design: ['D', '#e08a2e'], research: ['R', '#7a4fc4'] } as const;

/** Une bulle monte au-dessus de l'écran pendant une semaine de jeu, puis s'efface. */
function BubbleSprite({ b, at, speed, calm }: { b: Bubble; at: [number, number, number]; speed: number; calm: boolean }) {
  const ref = useRef<Sprite>(null);
  const start = useRef<number | null>(null);
  const week = WEEK_MS / 1000 / Math.max(0.25, speed);
  useFrame(({ clock }) => {
    const s = ref.current;
    if (!s) return;
    if (start.current === null) start.current = clock.getElapsedTime();
    const t = (clock.getElapsedTime() - start.current) / week - b.delay;
    if (calm) {
      s.visible = t >= 0 && t < 1;
      return;
    }
    s.visible = t >= 0 && t < 1;
    if (!s.visible) return;
    s.position.set(at[0] + b.dx / 60, at[1] + 0.2 + t * 0.9, at[2]);
    s.material.opacity = t < 0.15 ? t / 0.15 : 1 - Math.max(0, t - 0.7) / 0.3;
  });
  const [letter, fill] = BUBBLE[b.kind];
  return (
    <sprite ref={ref} position={[at[0], at[1] + 0.4, at[2]]} scale={[0.28, 0.28, 0.28]} visible={false}>
      <spriteMaterial map={badgeTexture(letter, fill)} transparent depthWrite={false} />
    </sprite>
  );
}

export function Bubbles({ bubbles, screens, speed, calm }: { bubbles: Bubble[]; screens: Map<number, [number, number, number]>; speed: number; calm: boolean }) {
  return (
    <group>
      {bubbles.map((b) => {
        const at = screens.get(b.seat);
        return at ? <BubbleSprite key={b.key} b={b} at={at} speed={speed} calm={calm} /> : null;
      })}
    </group>
  );
}

const CONFETTI = ['#e85d4a', '#f2c230', '#2f6fb3', '#3aa676', '#7a4fc4', '#e07b39'];

/** Confettis qui tombent devant une affiche (semaine de sortie). */
export function Confetti({ x, y, seed }: { x: number; y: number; seed: string }) {
  const ref = useRef<Group>(null);
  const r = (i: number, k: number) => {
    let h = 2166136261;
    for (const ch of `${seed}:${i}:${k}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 1000) / 1000;
  };
  useFrame(({ clock }) => {
    ref.current?.children.forEach((c, i) => {
      const t = (clock.getElapsedTime() * 0.4 + r(i, 0)) % 1;
      c.position.set(x + (r(i, 1) - 0.5) * 1.4, y + 0.6 - t * 1.6, 0.25 + r(i, 2) * 0.4);
      c.rotation.set(t * 6 + i, t * 4, 0);
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 18 }, (_, i) => (
        <mesh key={i}>
          <boxGeometry args={[0.06, 0.06, 0.01]} />
          <meshBasicMaterial color={CONFETTI[i % CONFETTI.length]} />
        </mesh>
      ))}
    </group>
  );
}

/** Pièce « € » qui monte d'une affiche pendant une semaine de ventes. */
export function Coin({ x, y, speed }: { x: number; y: number; speed: number }) {
  const ref = useRef<Mesh>(null);
  const week = WEEK_MS / 1000 / Math.max(0.25, speed);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = (clock.getElapsedTime() / week) % 1;
    m.position.set(x, y + t * 0.6, 0.3);
    m.rotation.y = t * Math.PI * 4;
    const mat = m.material as { opacity: number };
    mat.opacity = 1 - t;
  });
  return (
    <mesh ref={ref} rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[0.12, 0.12, 0.03, 16]} />
      <meshStandardMaterial color="#f2c230" emissive="#c99a12" emissiveIntensity={0.4} transparent />
    </mesh>
  );
}

/** Mégaphone sur l'établi pendant une campagne ou un salon. */
export function Megaphone({ x, y, calm }: { x: number; y: number; calm: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!calm && ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 5) * 0.12;
  });
  return (
    <group ref={ref} position={[x, 40 * PX, y]}>
      <mesh rotation-z={-Math.PI / 2} castShadow>
        <coneGeometry args={[0.14, 0.32, 10, 1, true]} />
        <meshStandardMaterial color="#e85d4a" side={2} flatShading />
      </mesh>
      <mesh position={[-0.2, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 0.08, 0.08]} />
        <meshStandardMaterial color="#2b2a33" />
      </mesh>
    </group>
  );
}

/** Premier colis du produit, porté vers la sortie une seule fois. */
export function Shipment({ depth, speed }: { depth: number; speed: number }) {
  const parcel = useRef<Group>(null);
  const elapsed = useRef(0);
  useFrame((_, dt) => {
    if (!parcel.current) return;
    elapsed.current += Math.min(dt, .1);
    const t = Math.min(1, elapsed.current * speed * 1000 / WEEK_MS);
    parcel.current.visible = t < .95;
    parcel.current.position.set(1.15, .16 * Math.sin(Math.PI * t), depth - 1.5 + t * 1.8);
  });
  return (
    <group ref={parcel} position={[1.15, 0, depth - 1.5]}>
      <Block x={0} y={0} w={.6} d={.6} h={25} color="#c98e4c" />
      <Block x={.22} y={0} z={25} w={.16} d={.6} h={1} color="#fff6ce" />
    </group>
  );
}
