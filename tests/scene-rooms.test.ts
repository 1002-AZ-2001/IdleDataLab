import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Chargement des pièces (lot 55) : la pièce du lieu est attendue, les autres arrivent en arrière-plan. */
const asked: string[] = [];
const broken = new Set<string>();
const slow = new Set<string>();
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync(url: string) {
      const file = /(\w+)\.glb/.exec(url)![1];
      asked.push(file);
      if (slow.has(file)) return new Promise(() => {});
      return broken.has(file) ? Promise.reject(new Error(file)) : Promise.resolve({ scene: { children: [{ name: 'piece', geometry: file }] } });
    }
  },
}));

describe('chargement des pièces', () => {
  beforeEach(() => {
    vi.resetModules();
    for (const list of [broken, slow]) list.clear();
    asked.length = 0;
  });
  const load = () => import('../src/ui/game/scene/parts/models');

  it.each([['garage', 'atelier'], ['atelier', 'garage']] as const)('%s : attend sa pièce, demande l’autre sans l’attendre', async (here, other) => {
    slow.add(other);
    const { prepareScene, roomModels } = await load();
    await prepareScene(here);
    expect([...asked].sort()).toEqual(['atelier', 'garage', 'postes']);
    expect(roomModels[here].peek()?.piece).toBe(here);
    expect(roomModels[other].peek()).toBeNull();
  });

  it.each(['usine', 'campus'] as const)('%s : n’attend aucune pièce modelée', async (here) => {
    slow.add('garage').add('atelier');
    const { prepareScene } = await load();
    await prepareScene(here);
    expect([...asked].sort()).toEqual(['atelier', 'garage', 'postes']);
  });

  it('un échec de la pièce affichée arrête la scène, celui d’une autre non ; il est redemandé ensuite', async () => {
    broken.add('garage');
    const { prepareScene, roomModels } = await load();
    await expect(prepareScene('garage')).rejects.toThrow('garage');
    await prepareScene('atelier');
    broken.clear();
    await prepareScene('garage');
    expect(roomModels.garage.peek()?.piece).toBe('garage');
  });
});
