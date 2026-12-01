/**
 * Un seul onglet rédacteur. Les autres onglets affichent la partie en lecture seule
 * et prennent automatiquement le relais quand le rédacteur se ferme.
 *
 * Web Locks API si disponible (contexte sécurisé : HTTPS ou localhost),
 * sinon bail renouvelé dans localStorage.
 */
const LOCK_NAME = 'idledatalab-writer';
const LEASE_KEY = 'idledatalab-writer-lease';
const LEASE_MS = 6000;
const HEARTBEAT_MS = 2000;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Lease {
  id: string;
  until: number;
}

function readLease(store: KeyValueStore): Lease | null {
  try {
    const raw = store.getItem(LEASE_KEY);
    if (!raw) return null;
    const l = JSON.parse(raw) as Lease;
    return typeof l.id === 'string' && typeof l.until === 'number' ? l : null;
  } catch {
    return null;
  }
}

/** Tente de prendre ou de renouveler le bail. Pur hors du stockage passé en paramètre. */
export function tryLease(store: KeyValueStore, id: string, now: number): boolean {
  const current = readLease(store);
  if (current && current.id !== id && current.until > now) return false;
  store.setItem(LEASE_KEY, JSON.stringify({ id, until: now + LEASE_MS }));
  // Relire pour départager deux onglets qui écrivent presque en même temps.
  return readLease(store)?.id === id;
}

export function releaseLease(store: KeyValueStore, id: string): void {
  if (readLease(store)?.id === id) store.removeItem(LEASE_KEY);
}

export interface WriterElection {
  release(): void;
}

/**
 * Lance l'élection. onWriter est appelé quand cet onglet devient rédacteur
 * (immédiatement ou plus tard), onReader quand un autre onglet l'est déjà.
 */
export function electWriter(onWriter: () => void, onReader: () => void): WriterElection {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (locks) {
    let release: () => void = () => {};
    const hold = new Promise<void>((r) => (release = r));
    let cancelled = false;
    const holdLock = () => {
      if (cancelled) return Promise.resolve();
      onWriter();
      return hold;
    };
    locks
      .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (lock) return holdLock();
        onReader();
        // Attendre que le rédacteur actuel se ferme.
        void locks.request(LOCK_NAME, holdLock);
        return undefined;
      })
      .catch(() => onWriter());
    return {
      release: () => {
        cancelled = true;
        release();
      },
    };
  }

  // Repli sans Web Locks (HTTP hors localhost).
  let store: KeyValueStore | null = null;
  try {
    store = window.localStorage;
  } catch {
    store = null;
  }
  if (!store) {
    onWriter();
    return { release: () => {} };
  }
  const s = store;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let role: 'writer' | 'reader' | null = null;
  const tick = () => {
    const got = tryLease(s, id, Date.now());
    if (got && role !== 'writer') {
      role = 'writer';
      onWriter();
    } else if (!got && role !== 'reader') {
      role = 'reader';
      onReader();
    }
  };
  tick();
  const timer = window.setInterval(tick, HEARTBEAT_MS);
  const release = () => {
    window.clearInterval(timer);
    releaseLease(s, id);
  };
  window.addEventListener('pagehide', release);
  return { release };
}
