/** Chargement des modèles Blender (lots 53 et 55), une seule fois par fichier. */
import { MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { LocationId } from '../../../../content/hardware';
import atelierUrl from '../models/atelier.glb?url';
import garageUrl from '../models/garage.glb?url';
import postesUrl from '../models/postes.glb?url';
import { LAYOUT, type RoomId } from '../sceneModel';
import type { ModelPart, RoomPart } from './modelNames';

type Parts<K extends string> = Record<K, BufferGeometry>;

function modelFile<K extends string>(url: string) {
  let ready: Parts<K> | null = null;
  let pending: Promise<Parts<K>> | null = null;
  return {
    /** Déjà chargé, sinon `null`. */
    peek: () => ready,
    load(): Promise<Parts<K>> {
      pending ??= new GLTFLoader().loadAsync(url).then(
        ({ scene }) => (ready = Object.fromEntries(scene.children.map((o) => [o.name, (o as Mesh).geometry])) as Parts<K>),
        (error: unknown) => {
          // Un échec n'est pas gardé : la scène suivante redemande le fichier.
          pending = null;
          throw error;
        },
      );
      return pending;
    },
  };
}

export const stationModels = modelFile<ModelPart>(postesUrl);
export const roomModels: Record<RoomId, ReturnType<typeof modelFile<RoomPart>>> = {
  garage: modelFile(garageUrl),
  atelier: modelFile(atelierUrl),
};

/** À attendre avant d'afficher la scène. Les pièces des autres lieux se chargent en arrière-plan. */
export async function prepareScene(location: LocationId): Promise<void> {
  const here = LAYOUT[location].modeled;
  const rooms = Object.entries(roomModels).map(([id, file]) => {
    const room = file.load();
    if (id === here) return room;
    room.catch(() => {}); // redemandée au déménagement ou à la prochaine partie
    return null;
  });
  await Promise.all([stationModels.load(), ...rooms]);
}

/** Matières communes : les couleurs et les ombres douces sont dans les modèles. */
export const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
/** Dalles d'écran : elles éclairent, la lumière de la pièce ne les change pas. */
export const glow = new MeshBasicMaterial({ vertexColors: true });
