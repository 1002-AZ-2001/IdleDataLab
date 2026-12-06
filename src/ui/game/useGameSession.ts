/**
 * Session de jeu : clé « hardware-v1 », verrou et canal propres.
 * Chaque semaine écoulée et chaque décision sont enregistrées aussitôt ; la partie reprend à la même semaine.
 * Un seul onglet rédacteur : deux onglets ne peuvent pas faire avancer le temps ni encaisser deux fois.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createGame, type GameState, type Result } from '../../game/engine';
import { makeSave, parseImport, validateSave } from '../../game/save';
import { openDb, readKey, writeKey } from '../../storage/idb';
import { electWriter } from '../../storage/writerLock';

export const GAME_KEY = 'hardware-v1';
const LOCK = 'idledatalab-hardware-writer';
const CHANNEL = 'idledatalab-hardware';

export type Role = 'loading' | 'writer' | 'reader';

export interface GameSession {
  role: Role;
  world: GameState;
  notice: { kind: 'error' | 'info'; text: string } | null;
  persistence: 'ok' | 'unavailable';
  /** Applique une commande du moteur ; `quiet` n'efface pas le message affiché (semaines qui passent). */
  run(cmd: (s: GameState) => Result, quiet?: boolean): boolean;
  notify(kind: 'error' | 'info', text: string): void;
  dismissNotice(): void;
  newGame(name?: string): void;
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

export function useGameSession(): GameSession {
  const [role, setRole] = useState<Role>('loading');
  const [world, setWorld] = useState<GameState>(createGame);
  const [notice, setNotice] = useState<GameSession['notice']>(null);
  const [persistence, setPersistence] = useState<'ok' | 'unavailable'>('ok');
  const worldRef = useRef(world);
  const roleRef = useRef<Role>('loading');
  const dbRef = useRef<IDBDatabase | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const setBoth = useCallback((w: GameState) => {
    worldRef.current = w;
    setWorld(w);
  }, []);

  const persist = useCallback(async (): Promise<boolean> => {
    if (roleRef.current !== 'writer') return roleRef.current === 'reader';
    if (!dbRef.current) return false;
    try {
      await writeKey(dbRef.current, GAME_KEY, makeSave(worldRef.current, Date.now()));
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
    const raw = await readKey(db, GAME_KEY);
    if (raw === undefined) return;
    const v = validateSave(raw);
    if (!v.ok) {
      setNotice({ kind: 'error', text: `Sauvegarde illisible (${v.error}). Une nouvelle partie a démarré.` });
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
      setNotice({ kind: 'info', text: 'Cet onglet est en lecture seule : la partie est ouverte ailleurs.' });
      return false;
    }
    return true;
  }, []);

  const run = useCallback(
    (cmd: (s: GameState) => Result, quiet = false): boolean => {
      if (!guard()) return false;
      const r = cmd(worldRef.current);
      if (!r.ok) {
        setNotice({ kind: 'error', text: r.error });
        return false;
      }
      setBoth(r.state);
      if (r.message) setNotice({ kind: 'info', text: r.message });
      else if (!quiet) setNotice(null);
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
    newGame: (name?: string) => {
      if (!guard()) return;
      setBoth(createGame(name));
      setNotice({ kind: 'info', text: 'Nouvelle partie : retour au garage, semaine 1.' });
      void persist();
    },
    exportSave: () => downloadJson(makeSave(worldRef.current, Date.now()), 'idledatalab-partie'),
    importSave: async (file: File) => {
      if (!guard()) return;
      const v = parseImport(await file.text());
      if (!v.ok) {
        setNotice({ kind: 'error', text: `Import refusé : ${v.error}. Ta partie actuelle est conservée.` });
        return;
      }
      setBoth(v.save.world);
      setNotice({ kind: 'info', text: 'Partie importée.' });
      await persist();
    },
    flush: persist,
  };
}
