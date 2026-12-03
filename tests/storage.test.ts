import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { advanceCareer, createCareer } from '../src/career/engine';
import { makeCareerSave, validateCareerSave } from '../src/career/save';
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
  it('écrit puis relit une carrière identique et valide', async () => {
    const db = await openDb();
    const save = makeCareerSave(advanceCareer(createCareer(3), 300), 42);
    await writeKey(db, 'career', save);
    const back = await readKey(db, 'career');
    expect(back).toEqual(save);
    expect(validateCareerSave(back).ok).toBe(true);
    db.close();
  });
});
