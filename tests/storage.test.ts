import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createGame, startProduct, tick, type GameState } from '../src/game/engine';
import { makeSave, validateSave } from '../src/game/save';
import { openDb, readKey, writeKey } from '../src/storage/idb';
import { releaseLease, tryLease, type KeyValueStore } from '../src/storage/writerLock';

describe('Onglet rédacteur', () => {
  it('le bail localStorage n’admet qu’un rédacteur à la fois', () => {
    const map = new Map<string, string>();
    const store: KeyValueStore = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
    expect(tryLease(store, 'A', 0)).toBe(true);
    expect(tryLease(store, 'B', 1000)).toBe(false);
    expect(tryLease(store, 'A', 2000)).toBe(true);
    expect(tryLease(store, 'B', 7000)).toBe(false);
    expect(tryLease(store, 'B', 9000)).toBe(true); // bail de A expiré
    releaseLease(store, 'A');
    expect(tryLease(store, 'A', 9500)).toBe(false);
    releaseLease(store, 'B');
    expect(tryLease(store, 'A', 9600)).toBe(true);
  });
});

describe('IndexedDB', () => {
  it('écrit puis relit une partie identique et valide', async () => {
    const db = await openDb();
    const r = startProduct(createGame(), 'calc', 'bureau', 'Atlas');
    if (!r.ok) throw new Error(r.error);
    const t = tick(r.state);
    const world: GameState = t.ok ? t.state : r.state;
    const save = makeSave(world, 42);
    await writeKey(db, 'hardware-v1', save);
    const back = await readKey(db, 'hardware-v1');
    expect(back).toEqual(save);
    expect(validateSave(back).ok).toBe(true);
    db.close();
  });
});

it('annule aussi la copie de secours si la clé principale ne peut pas être écrite', async () => {
  const db = await openDb();
  await writeKey(db, 'main', 1, { key: 'backup', value: 2 });
  await expect(writeKey(db, 'main', () => {}, { key: 'backup', value: 3 })).rejects.toThrow();
  expect(await readKey(db, 'main')).toBe(1);
  expect(await readKey(db, 'backup')).toBe(2);
  db.close();
});
