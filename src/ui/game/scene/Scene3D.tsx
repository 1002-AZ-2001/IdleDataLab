/**
 * Scène 3D low-poly du bureau (lot 15), chargée en différé : elle dessine le modèle de `sceneModel.ts`.
 * L'affichage ne décide de rien : il montre l'état du moteur.
 * Caméra orthographique isométrique : rotation ±45°, zoom ×0,8 à ×1,6, pas de déplacement (lot 28 : plus de bouton « Recentrer »).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GameState } from '../../../game/engine';
import { companyLogoSvg } from '../../common/logoArt';
import { PreviewArt } from '../Preview';
import { shouldAnimate } from './animate';
import { PX, toWorld } from './iso3d';
import type { Bubble, GarageTarget } from './types';
import { Outside } from './parts/Outside';
import { Props } from './parts/Props';
import { Machines } from './parts/Machines';
import { Bench } from './parts/Bench';
import { Desks } from './parts/Desk';
import { Bubbles, Coin, Confetti, Megaphone, Shipment } from './parts/Effects';
import { PosterFace } from './parts/PosterFace';
import { Prototype } from './parts/Prototype';
import { PosterWall, posterSpot } from './parts/PosterWall';
import { Room } from './parts/Room';
import { Sign } from './parts/Sign';
import { ModeledBench, ModeledRoom } from './parts/ModeledRoom';
import { roomModels } from './parts/models';
import { useParts } from './parts/useParts';
import { LIGHTS, benchWidth, frameScene, prototypeX, sceneOf, viewKey, type CameraView, type Layout, type ScenePoster, type SceneView } from './sceneModel';

export interface Scene3DProps {
  world: GameState;
  focus: CameraView;
  calm: boolean;
  lightweight: boolean;
  bubbles: Bubble[];
  working: boolean;
  /** Le temps avance (sinon : pause, fenêtre ouverte ou onglet caché). */
  running?: boolean;
  speed: number;
  onOpen(t: GarageTarget): void;
  /** Contexte 3D perdu, puis rendu par le navigateur. Fermer la scène ne compte pas. */
  onLost(): void;
  onRestored(): void;
}

/** Dessin d'une affiche rendu par React dans un SVG caché, puis relu en texte pour la texture 3D. */
function PosterArtSource({ p, onArt }: { p: ScenePoster; onArt(id: string, art: string): void }) {
  const ref = useRef<SVGGElement>(null);
  const key = JSON.stringify(p.style);
  useLayoutEffect(() => {
    if (ref.current) onArt(p.id, ref.current.innerHTML);
  }, [p.id, key, onArt]);
  return p.style ? (
    <g ref={ref}>
      <PreviewArt arch={p.arch} style={p.style} />
    </g>
  ) : null;
}

/** Direction de la caméra : vue isométrique du coin avant (+x, +y). */
const DIR = new Vector3(1, 0.82, 1).normalize();
const BASE_AZIMUTH = Math.atan2(DIR.x, DIR.z);
const POLAR = Math.acos(DIR.y);

function Rig({ L, V, focus, controls }: { focus: CameraView; L: Layout; V: SceneView; controls: RefObject<OrbitControlsImpl | null> }) {
  const { camera, size } = useThree();
  // `V` est recréé à chaque semaine : on ne recadre que si ses bornes changent, sinon la vue choisie par le joueur serait perdue.
  const key = viewKey(V);
  useLayoutEffect(() => {
    const frame = frameScene(L, V, focus);
    const across = (frame.left + frame.right) / 2;
    const depth = (frame.back + frame.front) / 2;
    const center = new Vector3((depth + across) / 2, frame.h * PX * .47, (depth - across) / 2);
    camera.position.copy(center).addScaledVector(DIR, 40);
    const width = (frame.right - frame.left) / Math.SQRT2;
    const height = (frame.front - frame.back) * DIR.y / Math.SQRT2 + frame.h * PX * Math.sin(POLAR);
    const zoom = Math.min(size.width / (width + 1), size.height / (height + 1.2));
    // oxlint-disable-next-line react/immutability -- la caméra de three.js se règle en la modifiant
    camera.zoom = zoom;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    const c = controls.current;
    if (c) {
      // oxlint-disable-next-line react/immutability -- même raison pour les commandes de la caméra
      c.minZoom = zoom * 0.8;
      c.maxZoom = zoom * 1.6;
      c.target.copy(center);
      c.update();
      c.saveState();
    }
    // oxlint-disable-next-line react/exhaustive-deps -- `V` change chaque semaine, `key` résume ses bornes
  }, [L, key, focus, size.width, size.height, camera, controls]);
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
    />
  );
}

/**
 * Surveille le contexte 3D. En se fermant, la scène rend elle-même son contexte : l'écoute s'arrête avant
 * (`useLayoutEffect`), sinon cette fermeture passerait pour une panne.
 */
function ContextWatch({ onLost, onRestored }: { onLost(): void; onRestored(): void }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const back = () => {
      onRestored();
      // three.js a tout remis en place, mais rien ne redessine en rendu à la demande.
      invalidate();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', back);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', back);
    };
  }, [gl, invalidate, onLost, onRestored]);
  return null;
}

export default function Scene3D({ world, bubbles, working, running = working, speed, onOpen, onLost, onRestored, focus, calm, lightweight }: Scene3DProps) {
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  const m = useMemo(() => sceneOf(world), [world]);
  const L = m.layout;
  const light = LIGHTS[world.location];
  const logo = companyLogoSvg(m.sign.logo, m.sign.name);
  const room = useParts(L.modeled ? roomModels[L.modeled] : null);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [hover, setHover] = useState<GarageTarget | null>(null);
  const [arts, setArts] = useState<Record<string, string>>({});
  // Seules les trois affiches visibles ont besoin de conserver leur dessin SVG.
  // Identifiants plutôt que `m.posters`, recréé chaque semaine : les dessins ne sont relus que si une affiche change.
  const shown = m.posters.map((p) => p?.id ?? '').join('|');
  const onArt = useCallback((id: string, art: string) => setArts(previous => {
    if (previous[id] === art) return previous;
    const visible: Record<string, string> = { [id]: art };
    for (const other of shown.split('|')) {
      if (other && other !== id && previous[other]) visible[other] = previous[other];
    }
    return visible;
  }), [shown]);
  const [bx, by] = L.bench;
  const width = benchWidth(L);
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
  const founder = useMemo(() => m.desks.filter(d => d.founder), [m.desks]);
  const employees = useMemo(() => m.desks.filter(d => !d.founder), [m.desks]);
  const screens = new Map(m.desks.map((d) => [d.seat, toWorld(d.x + 0.25, d.y + 0.8, 66)] as const));
  const lively = m.shipment || m.posters.some((p) => p && (p.fresh || p.selling)) || m.promo;
  // Rendu continu seulement quand quelque chose bouge ; sinon une image par changement d'état.
  const animate = !calm && shouldAnimate({ working, running, lively, calm, bubbles: bubbles.length });
  return (
    <div className={`g-scene3d g-loc-${world.location}`} role="group" aria-label={m.desc}>
      <Canvas
        orthographic
        shadows={lightweight ? false : 'percentage'}
        dpr={lightweight ? 1 : [1, 2]}
        frameloop={animate ? 'always' : 'demand'}
        camera={{ position: [20, 20, 20], zoom: 40, near: -100, far: 200 }}
      >
        <color attach="background" args={['#f5efe3']} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={['#fff6e6', '#c9b79c', light.sky]} />
        {/* La clé recrée la lumière au déménagement : three.js ne relit le cadre des ombres qu'à leur création. */}
        <directionalLight
          key={light.span}
          position={[L.w + 6, 14, L.d + 4]}
          intensity={light.sun}
          color={light.sunColor}
          castShadow={!lightweight}
          shadow-mapSize={[light.map, light.map]}
          shadow-normalBias={light.bias}
          shadow-camera-left={-light.span}
          shadow-camera-right={light.span}
          shadow-camera-top={light.span}
          shadow-camera-bottom={-light.span}
        />
        <pointLight position={[0.6, 1.6, 2.5]} intensity={0.6} color="#bfe3f2" distance={6} />
        <ContextWatch onLost={onLost} onRestored={onRestored} />
        <Rig L={L} V={m.view} focus={focus} controls={controls} />
        <Outside L={L} o={m.outside} logo={logo} />
        <Sign L={L} sign={m.sign} />
        {room ? <ModeledRoom room={room.piece} /> : <Room L={L} />}
        {m.factory && m.flow && (
          // Lot 24 : l'usine, bâtiment séparé à droite des bureaux (flux en coordonnées locales).
          <group position={[m.factory.x, 0, m.factory.y]}>
            {room ? <ModeledRoom room={room.production} /> : <Room L={{ ...L, w: m.factory.w, d: m.factory.d, h: m.factory.h, factory: undefined }} />}
            <Machines layout={L.flow!} cartons={m.flow.cartons} shipping={m.flow.shipping} robots={m.outside.robots} logo={logo} working={working} running={animate} />
          </group>
        )}
        <Props L={L} props={m.props} />
        {employees.length > 0 && <Desks desks={employees} working={working} screens={m.screens} />}
        <group {...hit('desk')}>
          <Desks desks={founder} working={working} screens={m.screens} phone={m.props.phone} folder={m.folder} hover={hover === 'desk'} />
        </group>
        <group {...hit('bench')}>
          {L.modeled ? (
            <ModeledBench x={bx} y={by} width={width} empty={m.protos.length < 2} hover={hover === 'bench'} />
          ) : (
            <Bench x={bx} y={by} width={width} empty={m.protos.length < 2} hover={hover === 'bench'} />
          )}
          {m.protos.map((p, i) => (
            <Prototype key={p.id} p={p} bx={bx + prototypeX(width, m.protos.length, i)} by={by + 0.55} />
          ))}
        </group>
        <group {...hit('wall')}>
          <PosterWall posters={m.posters} line={L.line} hover={hover === 'wall'} face={(_, p) => <PosterFace art={arts[p.id]} score={p.score} />} />
        </group>
        {running && !calm && m.shipment && <Shipment key={world.week} depth={L.d} speed={speed} />}
        {m.promo && <Megaphone x={bx + 0.25} y={by + 0.25} calm={calm} />}
        {running && !calm &&
          m.posters.map((p, i) => {
            if (!p) return null;
            const s = posterSpot(i, L.line);
            const top = (s.z + 70) * PX;
            return (
              <group key={`fx-${p.id}`}>
                {p.fresh && <Confetti x={s.x + 0.65} y={top} seed={p.id} />}
                {p.selling && <Coin key={`coin-${world.week}`} x={s.x + 0.65} y={top} speed={speed} />}
              </group>
            );
          })}
        <Bubbles bubbles={bubbles} screens={screens} speed={speed} calm={calm} />
      </Canvas>
      <svg className="g-scene3d-art" width={0} height={0} aria-hidden="true">
        {m.posters.map((p) => (p ? <PosterArtSource key={p.id} p={p} onArt={onArt} /> : null))}
      </svg>
      <div className="g-scene3d-targets">
        {(['desk', 'bench', 'wall'] as const).map((t) => (
          // Invisible à la souris ; au clavier, le bouton actif s'affiche et l'objet s'éclaire dans la scène.
          <button key={t} type="button" className="g-scene3d-target" onClick={() => onOpen(t)} onFocus={() => setHover(t)} onBlur={() => setHover(null)}>
            {m.labels[t]}
          </button>
        ))}
      </div>
    </div>
  );
}
