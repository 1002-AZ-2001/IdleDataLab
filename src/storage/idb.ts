/**
 * Persistance IndexedDB : magasin « saves », la partie est sous la clé « hardware-v1 ».
 */

export const DB_NAME = 'idledatalab';
export const DB_VERSION = 1;
const STORE = 'saves';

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

/** Lecture brute d'une clé (validation faite par l'appelant). */
export async function readKey(db: IDBDatabase, key: string): Promise<unknown> {
  const tx = db.transaction(STORE, 'readonly');
  return req(tx.objectStore(STORE).get(key));
}

export async function writeKey(db: IDBDatabase, key: string, value: unknown, backup?: { key: string; value: unknown }): Promise<void> {
  const tx = db.transaction(STORE, 'readwrite');
  // put prend déjà une copie structurée, synchrone. Les deux écritures sont atomiques.
  const store = tx.objectStore(STORE);
  try {
    if (backup) store.put(backup.value, backup.key);
    store.put(value, key);
  } catch (error) {
    tx.abort();
    throw error;
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

