/** Flux de l'usine (lot 19) : réception, banc de test, emballage, quai et camion. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { C, type FlowBox, type SceneFlow } from '../sceneModel';
import { PX } from '../iso3d';
import { Block } from './Block';

function Crate({ x, y, z = 0, s = 0.5, h = 22 }: { x: number; y: number; z?: number; s?: number; h?: number }) {
  return (
    <>
      <Block x={x} y={y} z={z} w={s} d={s} h={h} color={C.carton} />
      <Block x={x + s * 0.45} y={y} z={z + h} w={s * 0.1} d={s} h={0.5} color="#c8a06a" />
    </>
  );
}

function Pallet({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Block x={x} y={y} w={0.85} d={0.6} h={6} color="#b98a52" />
      <Crate x={x + 0.05} y={y + 0.05} z={6} />
      <Crate x={x + 0.45} y={y + 0.12} z={6} s={0.38} h={16} />
      <Crate x={x + 0.1} y={y + 0.08} z={28} s={0.4} h={14} />
    </>
  );
}

function Table({ b, top }: { b: FlowBox; top: string }) {
  return (
    <>
      <Block x={b.x} y={b.y} w={0.08} d={0.08} h={30} color="#5b6270" />
      <Block x={b.x + b.w - 0.08} y={b.y} w={0.08} d={0.08} h={30} color="#5b6270" />
      <Block x={b.x} y={b.y + b.d - 0.08} w={0.08} d={0.08} h={30} color="#5b6270" />
      <Block x={b.x + b.w - 0.08} y={b.y + b.d - 0.08} w={0.08} d={0.08} h={30} color="#5b6270" />
      <Block x={b.x} y={b.y} z={30} w={b.w} d={b.d} h={3} color={top} />
    </>
  );
}

/** Carton qui glisse de la table d'emballage au camion (seulement pendant le rendu continu). */
function Moving({ from, to, run }: { from: [number, number]; to: [number, number]; run: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!run || !ref.current) return;
    const f = (clock.getElapsedTime() / 4) % 1;
    ref.current.position.x = from[0] + (to[0] - from[0]) * f;
    ref.current.position.z = from[1] + (to[1] - from[1]) * f;
  });
  return (
    <mesh ref={ref} position={[from[0], 7 * PX, from[1]]} castShadow>
      <boxGeometry args={[0.32, 14 * PX, 0.32]} />
      <meshStandardMaterial color={C.cartonTop} flatShading />
    </mesh>
  );
}

export function Flow({ f, animate }: { f: SceneFlow; animate: boolean }) {
  const { reception: r, test: t, packing: p, dock: d, truck: k } = f;
  return (
    <group>
      {/* réception : deux palettes de composants */}
      <Pallet x={r.x + 0.05} y={r.y + 0.1} />
      <Pallet x={r.x + 1} y={r.y + 0.6} />
      {/* banc de test : écran et voyant */}
      <Table b={t} top="#3a3d42" />
      <Block x={t.x + 0.15} y={t.y + 0.15} z={33} w={0.4} d={0.08} h={22} color="#2b2a33" />
      <Block x={t.x + 0.18} y={t.y + 0.23} z={36} w={0.34} d={0.01} h={16} color="#9bd0ff" emissive="#9bd0ff" intensity={0.5} />
      <Block x={t.x + 0.8} y={t.y + 0.4} z={33} w={0.14} d={0.14} h={8} color={f.shipping ? '#3ddc84' : '#c8443a'} emissive={f.shipping ? '#3ddc84' : '#c8443a'} intensity={0.8} />
      {/* emballage : cartons prêts */}
      <Table b={p} top={C.woodTop} />
      {Array.from({ length: f.cartons }, (_, i) => (
        <Crate key={i} x={p.x + 0.12 + i * 0.45} y={p.y + 0.22} z={33} s={0.38} h={16} />
      ))}
      {/* quai : marquage au sol et porte roulante relevée */}
      <Block x={d.x} y={d.y} w={d.w} d={d.d} h={0.6} color="#f2c230" />
      <Block x={d.x + 0.1} y={d.y + 0.1} w={d.w - 0.2} d={d.d - 0.2} h={0.7} color="#3a3d42" />
      <Block x={d.x + d.w - 0.1} y={d.y - 0.1} w={0.1} d={0.1} h={120} color="#5b6270" />
      <Block x={d.x + d.w - 0.1} y={d.y + d.d} w={0.1} d={0.1} h={120} color="#5b6270" />
      <Block x={d.x + d.w - 0.1} y={d.y - 0.1} z={110} w={0.12} d={d.d + 0.2} h={14} color="#9aa1a9" />
      {f.shipping && (
        <>
          {/* camion : caisse et cabine */}
          <Block x={k.x} y={k.y + 0.2} z={10} w={k.w * 0.7} d={k.d - 0.4} h={90} color="#f5f1e8" />
          <Block x={k.x + k.w * 0.7} y={k.y + 0.35} z={10} w={k.w * 0.3} d={k.d - 0.7} h={60} color="#2f6fb3" />
          <Block x={k.x + k.w * 0.95} y={k.y + 0.45} z={40} w={0.02} d={k.d - 0.9} h={22} color="#bfe3f2" emissive="#bfe3f2" intensity={0.3} />
          {[0.35, k.w * 0.55, k.w * 0.85].map((dx) => (
            <group key={dx}>
              <Block x={k.x + dx - 0.18} y={k.y + 0.12} w={0.36} d={0.12} h={20} color="#2b2a33" />
              <Block x={k.x + dx - 0.18} y={k.y + k.d - 0.24} w={0.36} d={0.12} h={20} color="#2b2a33" />
            </group>
          ))}
          <Moving from={[p.x + p.w / 2, p.y + p.d + 0.3]} to={[k.x + 0.2, d.y + d.d / 2]} run={animate} />
        </>
      )}
    </group>
  );
}
