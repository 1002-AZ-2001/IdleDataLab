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

  const ALL = ['annexes', 'atelier', 'campus', 'garage', 'machines', 'postes', 'usine'];

  it.each([
    ['garage', ['postes', 'garage']],
    ['atelier', ['postes', 'atelier']],
    ['usine', ['postes', 'usine', 'machines']],
    ['campus', ['postes', 'campus', 'machines']],
  ] as const)('%s : attend %j, demande le reste sans l’attendre', async (here, needed) => {
    for (const file of ALL) if (!(needed as readonly string[]).includes(file)) slow.add(file);
    const { prepareScene, roomModels, machineModels } = await load();
    await prepareScene(here, false);
    expect([...asked].sort()).toEqual(ALL);
    expect(roomModels[here].peek()?.piece).toBe(here);
    expect(machineModels.peek() !== null).toBe((needed as readonly string[]).includes('machines'));
  });

  it('les pièces annexes sont attendues seulement si la partie en montre une', async () => {
    slow.add('annexes');
    const { prepareScene } = await load();
    await prepareScene('atelier', false);
    const waiting = prepareScene('atelier', true).then(() => 'prête');
    expect(await Promise.race([waiting, new Promise((ok) => setTimeout(ok, 20, 'attend'))])).toBe('attend');
  });

  it('sans les pièces annexes achetées, la scène s’arrête', async () => {
    broken.add('annexes');
    const { prepareScene } = await load();
    await expect(prepareScene('usine', true)).rejects.toThrow('annexes');
    await prepareScene('usine', false);
  });

  it.each(['usine', 'campus'] as const)('%s : sans les machines, la scène s’arrête au lieu d’afficher un bâtiment vide', async (here) => {
    broken.add('machines');
    const { prepareScene } = await load();
    await expect(prepareScene(here, false)).rejects.toThrow('machines');
    await prepareScene('garage', false);
  });

  it('un échec de la pièce affichée arrête la scène, celui d’une autre non ; il est redemandé ensuite', async () => {
    broken.add('garage');
    const { prepareScene, roomModels } = await load();
    await expect(prepareScene('garage', false)).rejects.toThrow('garage');
    await prepareScene('atelier', false);
    broken.clear();
    await prepareScene('garage', false);
    expect(roomModels.garage.peek()?.piece).toBe('garage');
  });
});
