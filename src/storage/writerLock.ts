/**
 * Un seul onglet rédacteur. Les autres onglets affichent la partie en lecture seule
 * et prennent automatiquement le relais quand le rédacteur se ferme.
 *
 * Web Locks API si disponible (contexte sécurisé : HTTPS ou localhost),
 * sinon bail renouvelé dans localStorage.
 */
const DEFAULT_LOCK = 'idledatalab-writer';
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

function readLease(store: KeyValueStore, key = `${DEFAULT_LOCK}-lease`): Lease | null {
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const l = JSON.parse(raw) as Lease;
    return typeof l.id === 'string' && typeof l.until === 'number' ? l : null;
  } catch {
    return null;
  }
}

/** Tente de prendre ou de renouveler le bail. Pur hors du stockage passé en paramètre. */
export function tryLease(store: KeyValueStore, id: string, now: number, key = `${DEFAULT_LOCK}-lease`): boolean {
  const current = readLease(store, key);
  if (current && current.id !== id && current.until > now) return false;
  store.setItem(key, JSON.stringify({ id, until: now + LEASE_MS }));
  // Relire pour départager deux onglets qui écrivent presque en même temps.
  return readLease(store, key)?.id === id;
}

export function releaseLease(store: KeyValueStore, id: string, key = `${DEFAULT_LOCK}-lease`): void {
  if (readLease(store, key)?.id === id) store.removeItem(key);
}

export interface WriterElection {
  release(): void;
}

/**
 * Lance l'élection. onWriter est appelé quand cet onglet devient rédacteur
 * (immédiatement ou plus tard), onReader quand un autre onglet l'est déjà.
 */
export function electWriter(onWriter: () => void, onReader: () => void, lockName: string = DEFAULT_LOCK): WriterElection {
  const leaseKey = `${lockName}-lease`;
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
      .request(lockName, { ifAvailable: true }, (lock) => {
        if (lock) return holdLock();
        onReader();
        // Attendre que le rédacteur actuel se ferme.
        void locks.request(lockName, holdLock);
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
    const got = tryLease(s, id, Date.now(), leaseKey);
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
    releaseLease(s, id, leaseKey);
  };
  window.addEventListener('pagehide', release);
  return { release };
}
