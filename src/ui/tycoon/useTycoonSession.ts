/**
 * Session du mode Tycoon : clé « tycoon-v1 », verrou et canal distincts de l'ancienne carrière.
 * Pas d'horloge : chaque décision est enregistrée aussitôt, la partie reprend à la même semaine et au même choix.
 * Un seul onglet rédacteur : deux onglets ne peuvent pas encaisser deux fois le même solde.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createTycoon, type Result, type TycoonState } from '../../tycoon/engine';
import { makeTycoonSave, parseTycoonImport, validateTycoonSave } from '../../tycoon/save';
import { openDb, readKey, writeKey } from '../../storage/idb';
import { electWriter } from '../../storage/writerLock';

export const TYCOON_KEY = 'tycoon-v1';
const LOCK = 'idledatalab-tycoon-writer';
const CHANNEL = 'idledatalab-tycoon';

export type Role = 'loading' | 'writer' | 'reader';

export interface TycoonSession {
  role: Role;
  world: TycoonState;
  notice: { kind: 'error' | 'info'; text: string } | null;
  persistence: 'ok' | 'unavailable';
  run(cmd: (s: TycoonState) => Result): boolean;
  notify(kind: 'error' | 'info', text: string): void;
  dismissNotice(): void;
  newCompany(): void;
  exportSave(): void;
  importSave(file: File): Promise<void>;
  flush(): Promise<boolean>;
}

export function downloadJson(data: unknown, name: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useTycoonSession(): TycoonSession {
  const [role, setRole] = useState<Role>('loading');
  const [world, setWorld] = useState<TycoonState>(createTycoon);
  const [notice, setNotice] = useState<TycoonSession['notice']>(null);
  const [persistence, setPersistence] = useState<'ok' | 'unavailable'>('ok');
  const worldRef = useRef(world);
  const roleRef = useRef<Role>('loading');
  const dbRef = useRef<IDBDatabase | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const setBoth = useCallback((w: TycoonState) => {
    worldRef.current = w;
    setWorld(w);
  }, []);

  const persist = useCallback(async (): Promise<boolean> => {
    if (roleRef.current !== 'writer') return roleRef.current === 'reader';
    if (!dbRef.current) return false;
    try {
      await writeKey(dbRef.current, TYCOON_KEY, makeTycoonSave(worldRef.current, Date.now()));
      channelRef.current?.postMessage({ type: 'saved' });
      return true;
    } catch {
      setPersistence('unavailable');
      return false;
    }
  }, []);

  const load = useCallback(async () => {
    const db = dbRef.current;
    if (!db) return;
    const raw = await readKey(db, TYCOON_KEY);
    if (raw === undefined) return;
    const v = validateTycoonSave(raw);
    if (!v.ok) {
      setNotice({ kind: 'error', text: `Sauvegarde de l’entreprise illisible (${v.error}). Une nouvelle entreprise a démarré.` });
      return;
    }
    setBoth(v.save.world);
  }, [setBoth]);

  useEffect(() => {
    let election: { release(): void } | null = null;
    let disposed = false;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
    channelRef.current = channel;
    channel?.addEventListener('message', (ev: MessageEvent) => {
      if (ev.data?.type === 'saved' && roleRef.current === 'reader') void load();
    });
    (async () => {
      try {
        dbRef.current = await openDb();
      } catch {
        setPersistence('unavailable');
      }
      if (disposed) return;
      if (!dbRef.current) {
        roleRef.current = 'writer';
        setRole('writer');
        return;
      }
      election = electWriter(
        () => {
          void (async () => {
            await load();
            roleRef.current = 'writer';
            setRole('writer');
            await persist();
          })();
        },
        () => {
          roleRef.current = 'reader';
          setRole('reader');
          void load();
        },
        LOCK,
      );
    })();
    return () => {
      disposed = true;
      election?.release();
      channel?.close();
      dbRef.current?.close();
    };
  }, [load, persist]);

  const guard = useCallback(() => {
    if (roleRef.current !== 'writer') {
      setNotice({ kind: 'info', text: 'Cet onglet est en lecture seule : l’entreprise est ouverte ailleurs.' });
      return false;
    }
    return true;
  }, []);

  const run = useCallback(
    (cmd: (s: TycoonState) => Result): boolean => {
      if (!guard()) return false;
      const r = cmd(worldRef.current);
      if (!r.ok) {
        setNotice({ kind: 'error', text: r.error });
        return false;
      }
      setBoth(r.state);
      setNotice(r.message ? { kind: 'info', text: r.message } : null);
      void persist();
      return true;
    },
    [guard, persist, setBoth],
  );

  return {
    role,
    world,
    notice,
    persistence,
    run,
    notify: (kind, text) => setNotice({ kind, text }),
    dismissNotice: () => setNotice(null),
    newCompany: () => {
      if (!guard()) return;
      setBoth(createTycoon());
      setNotice({ kind: 'info', text: 'Nouvelle entreprise : retour à la semaine 1.' });
      void persist();
    },
    exportSave: () => downloadJson(makeTycoonSave(worldRef.current, Date.now()), 'idledatalab-entreprise'),
    importSave: async (file: File) => {
      if (!guard()) return;
      const v = parseTycoonImport(await file.text());
      if (!v.ok) {
        setNotice({ kind: 'error', text: `Import refusé : ${v.error}. Ton entreprise actuelle est conservée.` });
        return;
      }
      setBoth(v.save.world);
      setNotice({ kind: 'info', text: 'Entreprise importée.' });
      await persist();
    },
    flush: persist,
  };
}
