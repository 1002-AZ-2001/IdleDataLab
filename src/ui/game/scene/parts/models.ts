/** Chargement des modèles Blender (lot 53), une seule fois par fichier. */
import { MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { LocationId } from '../../../../content/hardware';
import atelierUrl from '../models/atelier.glb?url';
import postesUrl from '../models/postes.glb?url';
import type { AtelierPart, StationPart } from './modelNames';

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

export const stationModels = modelFile<StationPart>(postesUrl);
export const atelierModels = modelFile<AtelierPart>(atelierUrl);

/** À attendre avant d'afficher la scène. L'atelier se charge en arrière-plan s'il n'est pas encore utile. */
export async function prepareScene(location: LocationId): Promise<void> {
  const atelier = atelierModels.load();
  if (location !== 'atelier') atelier.catch(() => {}); // redemandé au déménagement
  await Promise.all([stationModels.load(), location === 'atelier' ? atelier : null]);
}

/** Matières communes : les couleurs et les ombres douces sont dans les modèles. */
export const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
/** Dalles d'écran : elles éclairent, la lumière de la pièce ne les change pas. */
export const glow = new MeshBasicMaterial({ vertexColors: true });
