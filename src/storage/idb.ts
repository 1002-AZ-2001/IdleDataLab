/**
 * Persistance IndexedDB. La base contient un magasin « saves » avec la clé « current ».
 */
import { validateSave, type SaveFile } from './schema';

export const DB_NAME = 'idledatalab';
export const DB_VERSION = 1;
const STORE = 'saves';
const KEY = 'current';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export function openDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    open.onsuccess = () => {
      const db = open.result;
      // Une autre version du jeu demande une mise à niveau : libérer la base.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('Base de sauvegarde bloquée par un autre onglet.'));
  });
}

export type LoadResult = { kind: 'empty' } | { kind: 'ok'; save: SaveFile } | { kind: 'invalid'; error: string };

export async function loadSave(db: IDBDatabase): Promise<LoadResult> {
  const tx = db.transaction(STORE, 'readonly');
  const raw = await req(tx.objectStore(STORE).get(KEY));
  if (raw === undefined) return { kind: 'empty' };
  const v = validateSave(raw);
  return v.ok ? { kind: 'ok', save: v.save } : { kind: 'invalid', error: v.error };
}

export async function writeSave(db: IDBDatabase, save: SaveFile): Promise<void> {
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(structuredClone(save), KEY);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Lecture brute d'une clé (validation faite par l'appelant). */
export async function readKey(db: IDBDatabase, key: string): Promise<unknown> {
  const tx = db.transaction(STORE, 'readonly');
  return req(tx.objectStore(STORE).get(key));
}

export async function writeKey(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(structuredClone(value), key);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function clearSave(db: IDBDatabase): Promise<void> {
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).delete(KEY);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
