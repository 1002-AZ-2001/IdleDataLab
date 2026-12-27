/**
 * Scène 3D low-poly du bureau (lot 15), chargée en différé : elle dessine le modèle de `sceneModel.ts`.
 * L'affichage ne décide de rien : il montre l'état du moteur.
 * Caméra orthographique isométrique : rotation ±45°, zoom vers le pointeur, déplacement au clic droit ou à deux doigts,
 * sans quitter la carte (lot 57). Les boutons de vue remettent tout en place.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Object3D, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { GameState } from '../../../game/engine';
import { companyLogoSvg } from '../../common/logoArt';
import { PreviewArt } from '../Preview';
import { shouldAnimate } from './animate';
import { PX, toWorld } from './iso3d';
import type { Bubble, GarageTarget } from './types';
import { crowdText, peopleOf } from './people';
import { streetOf, streetText } from './street';
import { Outside } from './parts/Outside';
import { People } from './parts/People';
import { Street } from './parts/Street';
import { DecadePoster } from './parts/DecadePoster';
import { Machines } from './parts/Machines';
import { Desks } from './parts/Desk';
import { Bubbles, Coin, Confetti, Megaphone, Shipment } from './parts/Effects';
import { PosterFace } from './parts/PosterFace';
import { Prototype } from './parts/Prototype';
import { PosterWall, posterSpot } from './parts/PosterWall';
import { Sign } from './parts/Sign';
import { ModeledBench, ModeledRoom } from './parts/ModeledRoom';
import { roomModels } from './parts/models';
import { useParts } from './parts/useParts';
import { LevelNav } from './LevelNav';
import { CAMERA, LEVEL_H, WALL, frameScene, levelName, levelsOf, shadowFrame, stayOnMap, viewKey, zoomRange, type CameraView, type Frames } from './map';
import { benchWidth, prototypeX, sceneOf, type FlowBox, type Layout, type ScenePoster } from './sceneModel';

export interface Scene3DProps {
  world: GameState;
  focus: CameraView;
  /** Change à chaque appui sur un bouton de vue : le cadrage est refait, même si la vue est la même. */
  shot: number;
  /** Étage ouvert du bâtiment : 0 pour les bureaux (lot 60). */
  level: number;
  onLevel(level: number): void;
  calm: boolean;
  lightweight: boolean;
  bubbles: Bubble[];
  working: boolean;
  /** Le temps avance (sinon : pause, fenêtre ouverte ou onglet caché). */
  running?: boolean;
  /** La rue vit : comme `running`, et aussi en attendant le premier projet. */
  streetAlive?: boolean;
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

const DIR = new Vector3(CAMERA.x, CAMERA.up, CAMERA.y).normalize();
const BASE_AZIMUTH = Math.atan2(DIR.x, DIR.z);
const POLAR = Math.acos(DIR.y);
/** Hauteur de la cible de la caméra, en cases : la moitié d'un mur. */
const EYE = 1.5;
/** Direction du soleil, et distance qui le garde au-delà de la plus grande carte. */
const SUN = new Vector3(18, 14, 13).normalize();
const SUN_FAR = 90;

function Rig({ L, V, ground, focus, level, shot, controls }: { focus: CameraView; level: number; shot: number; L: Layout; V: Frames; ground: FlowBox; controls: RefObject<OrbitControlsImpl | null> }) {
  const { camera, size } = useThree();
  // `V` est recréé à chaque semaine : on ne recadre que si ses bornes changent, sinon la vue choisie par le joueur serait perdue.
  const frame = frameScene(L, V, focus, level);
  const key = viewKey(frame);
  useLayoutEffect(() => {
    const across = (frame.left + frame.right) / 2;
    const depth = (frame.back + frame.front) / 2;
    // Même point de l'image, pris au-dessus du sol : la vue tourne autour des bâtiments, pas du sol derrière eux.
    const center = new Vector3((depth + across) / 2, 0, (depth - across) / 2).addScaledVector(DIR, EYE / DIR.y);
    camera.position.copy(center).addScaledVector(DIR, 40);
    const width = (frame.right - frame.left) / Math.SQRT2;
    const height = (frame.front - frame.back) * DIR.y / Math.SQRT2;
    const zoom = Math.min(size.width / (width + 1), size.height / (height + 1.2));
    const range = zoomRange(zoom, size.width, size.height);
    // oxlint-disable-next-line react/immutability -- la caméra de three.js se règle en la modifiant
    camera.zoom = zoom;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    const c = controls.current;
    if (c) {
      // oxlint-disable-next-line react/immutability -- même raison pour les commandes de la caméra
      c.minZoom = range.min;
      c.maxZoom = range.max;
      c.target.copy(center);
      c.update();
      c.saveState();
    }
    // oxlint-disable-next-line react/exhaustive-deps -- `frame` change chaque semaine, `key` résume ses bornes
  }, [L, key, focus, shot, size.width, size.height, camera, controls]);
  const stay = () => {
    const c = controls.current;
    if (!c) return;
    // Point du sol au milieu de l'image, en suivant le regard. La cible est reposée dessus à chaque fois :
    // un déplacement la fait monter ou descendre, et trop loin du sol la caméra couperait les murs.
    const { target } = c;
    const sight = camera.position.clone().sub(target);
    const spot = target.clone().addScaledVector(sight, -target.y / sight.y);
    const [dx, dz] = stayOnMap(ground, spot.x, spot.z);
    target.set(spot.x + dx, 0, spot.z + dz).addScaledVector(sight, EYE / sight.y);
    camera.position.copy(target).add(sight);
  };
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      zoomToCursor
      onChange={stay}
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

export default function Scene3D({ world, bubbles, working, running = working, streetAlive = running, speed, onOpen, onLost, onRestored, focus, shot, level, onLevel, calm, lightweight }: Scene3DProps) {
  const m = useMemo(() => sceneOf(world), [world]);
  const L = m.layout;
  const levels = useMemo(() => levelsOf({ location: world.location, investments: world.investments, megaprojects: world.megaprojects }), [world.location, world.investments, world.megaprojects]);
  const tower = m.outside.tower;
  // Un seul niveau se dessine en entier : aux étages, les bureaux sont derrière leur façade.
  const inOffice = level === 0 || !tower;
  useEffect(() => () => { document.body.style.cursor = ''; }, [inOffice]);
  const { left, right, back, front } = frameScene(L, m.outside.frames, focus, level);
  const shade = useMemo(() => shadowFrame({ left, right, back, front }), [left, right, back, front]);
  const aim = useMemo(() => new Object3D(), []);
  const logo = companyLogoSvg(m.sign.logo, m.sign.name);
  const room = useParts(roomModels[world.location]);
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
    onClick: (e: { stopPropagation(): void; delta: number }) => {
      e.stopPropagation();
      // La vue a tourné ou glissé entre l'appui et le relâchement : ce n'est pas un clic.
      if (e.delta > 5) return;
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
  const people = useMemo(() => peopleOf(world, m.outside, level), [world, m.outside, level]);
  const street = useMemo(() => streetOf(world, m.outside), [world, m.outside]);
  // La pièce est cachée quand un étage est ouvert : ses visiteurs aussi.
  const passers = useMemo(() => (street ? [...street.outdoors, ...(inOffice ? street.indoors : [])] : []), [street, inOffice]);
  // « 3D allégée » : les personnes sont là, immobiles.
  const strolling = !calm && !lightweight;
  const lively = m.shipment || m.posters.some((p) => p && (p.fresh || p.selling)) || m.promo;
  // Rendu continu seulement quand quelque chose bouge ; sinon une image par changement d'état.
  const animate = !calm && shouldAnimate({ working, running: running || streetAlive, lively, calm, bubbles: bubbles.length, office: inOffice, hall: !!m.flow, people: strolling && people.length + passers.length > 0 });
  return (
    <div className={`g-scene3d g-loc-${world.location}`} role="group" aria-label={`${m.desc}${streetText(street, inOffice)}${tower ? ` Étage ouvert : ${levelName(levels, level)}.${crowdText(people.length)}` : ''}`}>
      <Canvas
        orthographic
        shadows={lightweight ? false : 'percentage'}
        dpr={lightweight ? 1 : [1, 2]}
        frameloop={animate ? 'always' : 'demand'}
        camera={{ position: [20, 20, 20], zoom: 40, near: -100, far: 200 }}
      >
        <color attach="background" args={['#f5efe3']} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={['#fff6e6', '#c9b79c', 0.8]} />
        {/* La clé recrée la lumière quand la vue change : three.js ne relit le cadre des ombres qu'à leur création. */}
        <primitive object={aim} position={[shade.x, 0, shade.y]} />
        <directionalLight
          key={`${shade.x},${shade.y},${shade.span}`}
          target={aim}
          position={[shade.x + SUN.x * SUN_FAR, SUN.y * SUN_FAR, shade.y + SUN.z * SUN_FAR]}
          intensity={2}
          color="#fff1d6"
          castShadow={!lightweight}
          shadow-mapSize={[shade.map, shade.map]}
          shadow-normalBias={0.03}
          shadow-camera-left={-shade.span}
          shadow-camera-right={shade.span}
          shadow-camera-top={shade.span}
          shadow-camera-bottom={-shade.span}
          shadow-camera-far={SUN_FAR * 2}
        />
        <ContextWatch onLost={onLost} onRestored={onRestored} />
        <Rig L={L} V={m.outside.frames} ground={m.outside.ground} focus={focus} level={level} shot={shot} controls={controls} />
        <Outside o={m.outside} levels={levels} level={level} logo={logo} />
        {people.length > 0 && (
          <group position={[0, level * LEVEL_H * PX + 0.012, 0]}>
            <People people={people} moving={strolling} running={running} />
          </group>
        )}
        {street && (
          <>
            <Street van={street.van} road={street.road} logo={logo} moving={strolling} running={streetAlive} />
            <People people={passers} moving={strolling} running={streetAlive} />
          </>
        )}
        <Sign L={L} sign={m.sign} on={inOffice ? undefined : { x: tower.x + tower.w / 2, y: tower.y, h: level * LEVEL_H + WALL, w: tower.w }} />
        {m.factory && m.flow && (
          // Lot 24 : l'usine, bâtiment séparé à droite des bureaux (flux en coordonnées locales).
          <group position={[m.factory.x, 0, m.factory.y]}>
            {room && <ModeledRoom room={room.production} />}
            <Machines flow={m.flow} logo={logo} working={working} running={animate} />
          </group>
        )}
        {inOffice && (
          <>
            <pointLight position={[0.6, 1.6, 2.5]} intensity={0.6} color="#bfe3f2" distance={6} />
            {room && <ModeledRoom room={room.piece} />}
            <DecadePoster poster={m.props.poster} />
            {employees.length > 0 && <Desks desks={employees} working={working} screens={m.screens} />}
            <group {...hit('desk')}>
              <Desks desks={founder} working={working} screens={m.screens} phone={m.props.phone} folder={m.folder} hover={hover === 'desk'} />
            </group>
            <group {...hit('bench')}>
              <ModeledBench own={room?.etabli} x={bx} y={by} width={width} empty={m.protos.length < 2} hover={hover === 'bench'} />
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
          </>
        )}
      </Canvas>
      <svg className="g-scene3d-art" width={0} height={0} aria-hidden="true">
        {m.posters.map((p) => (p ? <PosterArtSource key={p.id} p={p} onArt={onArt} /> : null))}
      </svg>
      <LevelNav levels={levels} level={level} onLevel={onLevel} />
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
