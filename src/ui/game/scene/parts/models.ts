/** Chargement des modèles Blender (lots 53 et 55 à 58), une seule fois par fichier. */
import { MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { LocationId } from '../../../../content/hardware';
import annexesUrl from '../models/annexes.glb?url';
import atelierUrl from '../models/atelier.glb?url';
import campusUrl from '../models/campus.glb?url';
import garageUrl from '../models/garage.glb?url';
import machinesUrl from '../models/machines.glb?url';
import postesUrl from '../models/postes.glb?url';
import transportsUrl from '../models/transports.glb?url';
import usineUrl from '../models/usine.glb?url';
import { LAYOUT } from '../sceneModel';
import type { AnnexPart, MachinePart, ModelPart, RoomPart, TransportPart } from './modelNames';

type Parts<K extends string> = Record<K, BufferGeometry>;
export interface ModelFile<K extends string> {
  /** Déjà chargé, sinon `null`. */
  peek(): Parts<K> | null;
  load(): Promise<Parts<K>>;
}

function modelFile<K extends string>(url: string): ModelFile<K> {
  let ready: Parts<K> | null = null;
  let pending: Promise<Parts<K>> | null = null;
  return {
    peek: () => ready,
    load() {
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
/** Machines de l'usine et du campus. */
export const machineModels = modelFile<MachinePart>(machinesUrl);
/** Étage, pièces et façades du bâtiment, dalle du passage, arbres et bancs. */
export const annexModels = modelFile<AnnexPart>(annexesUrl);
/** Semi-remorque, port et aéroport. */
export const transportModels = modelFile<TransportPart>(transportsUrl);
export const roomModels: Record<LocationId, ModelFile<RoomPart>> = {
  garage: modelFile(garageUrl),
  atelier: modelFile(atelierUrl),
  usine: modelFile(usineUrl),
  campus: modelFile(campusUrl),
};

/** À attendre avant d'afficher la scène. Ce que la partie ne montre pas encore se charge en arrière-plan. */
export async function prepareScene(location: LocationId, shown: { annexes?: boolean; transports?: boolean } = {}): Promise<void> {
  const needed: Promise<unknown>[] = [stationModels.load()];
  const want = (file: ModelFile<string>, here: boolean) => {
    const loading = file.load();
    if (here) needed.push(loading);
    else loading.catch(() => {}); // redemandé au déménagement ou à la prochaine partie
  };
  for (const [id, file] of Object.entries(roomModels)) want(file, id === location);
  want(machineModels, !!LAYOUT[location].flow);
  want(annexModels, !!shown.annexes);
  want(transportModels, !!shown.transports);
  await Promise.all(needed);
}

/** Matières communes : les couleurs et les ombres douces sont dans les modèles. */
export const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
/** Dalles d'écran : elles éclairent, la lumière de la pièce ne les change pas. */
export const glow = new MeshBasicMaterial({ vertexColors: true });
