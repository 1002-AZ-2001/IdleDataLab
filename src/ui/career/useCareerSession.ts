/**
 * Session du mode Carrière : temps réel (1 s = 1 s), sauvegarde IndexedDB sous la clé « career »,
 * onglet rédacteur unique, retour après absence plafonné à 8 h, export et import.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CAREER } from '../../content/career';
import type { CareerResult } from '../../career/commands';
import { ACHIEVEMENTS, advanceCareer, createCareer, type CareerState } from '../../career/engine';
import { makeCareerSave, parseCareerImport, resumeCareer, validateCareerSave } from '../../career/save';
import { openDb, readKey, writeKey } from '../../storage/idb';
import { electWriter } from '../../storage/writerLock';

export type Role = 'loading' | 'writer' | 'reader';

const KEY = 'career';
const LOCK = 'idledatalab-career-writer';
const CHANNEL = 'idledatalab-career';
const TICK_MS = 200;
const AUTOSAVE_MS = 5_000;
/** Au-delà de cette absence (s), on affiche le récit de retour. */
const ABSENCE_REPORT_S = 60;

export interface CareerAbsence {
  seconds: number;
  capped: boolean;
  earned: number;
  achievements: string[];
  spikesMissed: number;
  incidents: number;
}

export interface CareerSession {
  role: Role;
  world: CareerState;
  absence: CareerAbsence | null;
  notice: { kind: 'error' | 'info'; text: string } | null;
  persistence: 'ok' | 'unavailable';
  dispatch(result: CareerResult): boolean;
  /** Applique une commande sur l'état le plus récent. */
  run(cmd: (s: CareerState) => CareerResult): boolean;
  notify(kind: 'error' | 'info', text: string): void;
  newCareer(): void;
  exportSave(): void;
  importSave(file: File): Promise<void>;
  dismissAbsence(): void;
  dismissNotice(): void;
  /**
   * Sauvegarde immédiate avant un rechargement. Renvoie false si la carrière n'a pas pu être
   * enregistrée (stockage indisponible ou plein) : il ne faut alors pas recharger.
   */
  flush(): Promise<boolean>;
}

function absenceOf(before: CareerState, after: CareerState, seconds: number, capped: boolean): CareerAbsence {
  const names = new Map(ACHIEVEMENTS.map((a) => [a.id, a.name]));
  return {
    seconds,
    capped,
    earned: after.allTimeEarned - before.allTimeEarned,
    achievements: after.achievements.filter((a) => !before.achievements.includes(a)).map((a) => names.get(a) ?? a),
    spikesMissed: after.spikes.missed - before.spikes.missed,
    incidents: after.incidents.count - before.incidents.count,
  };
}

export function useCareerSession(): CareerSession {
  const [role, setRole] = useState<Role>('loading');
  const [world, setWorld] = useState<CareerState>(() => createCareer((Date.now() >>> 0) ^ 0x5eed));
  const [absence, setAbsence] = useState<CareerAbsence | null>(null);
  const [notice, setNotice] = useState<CareerSession['notice']>(null);
  const [persistence, setPersistence] = useState<'ok' | 'unavailable'>('ok');

  const worldRef = useRef(world);
  /** Instant réel correspondant à worldRef.current.time. */
  const syncedAt = useRef(Date.now());
  const roleRef = useRef<Role>('loading');
  const dbRef = useRef<IDBDatabase | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const hiddenAt = useRef<{ world: CareerState; at: number } | null>(null);

  const setBoth = useCallback((w: CareerState) => {
    worldRef.current = w;
    setWorld(w);
  }, []);

  const catchUp = useCallback(() => {
    const now = Date.now();
    const raw = Math.max(0, (now - syncedAt.current) / 1000);
    syncedAt.current = now;
    if (raw <= 0) return;
    const dt = Math.min(raw, CAREER.offlineCapSeconds);
    setBoth(advanceCareer(worldRef.current, dt));
  }, [setBoth]);

  const persist = useCallback(async () => {
    if (roleRef.current !== 'writer' || !dbRef.current) return;
    catchUp();
    try {
      await writeKey(dbRef.current, KEY, makeCareerSave(worldRef.current, syncedAt.current));
      channelRef.current?.postMessage({ type: 'saved' });
    } catch {
      setPersistence('unavailable');
    }
  }, [catchUp]);

  const load = useCallback(
    async (report: boolean) => {
      const db = dbRef.current;
      if (!db) return;
      const raw = await readKey(db, KEY);
      if (raw === undefined) return;
      const v = validateCareerSave(raw);
      if (!v.ok) {
        setNotice({ kind: 'error', text: `Sauvegarde de carrière illisible (${v.error}). Une nouvelle carrière a démarré.` });
        return;
      }
      const now = Date.now();
      const r = resumeCareer(v.save, now);
      syncedAt.current = now;
      setBoth(r.world);
      if (report && r.elapsed >= ABSENCE_REPORT_S) setAbsence(absenceOf(v.save.world, r.world, r.elapsed, r.capped));
    },
    [setBoth],
  );

  useEffect(() => {
    let election: { release(): void } | null = null;
    let disposed = false;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
    channelRef.current = channel;
    channel?.addEventListener('message', (ev: MessageEvent) => {
      if (ev.data?.type === 'saved' && roleRef.current === 'reader') void load(false);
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
            await load(true);
            roleRef.current = 'writer';
            setRole('writer');
            await persist();
          })();
        },
        () => {
          roleRef.current = 'reader';
          setRole('reader');
          void load(false);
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

  useEffect(() => {
    const tick = window.setInterval(catchUp, TICK_MS);
    const save = window.setInterval(() => void persist(), AUTOSAVE_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        catchUp();
        hiddenAt.current = { world: worldRef.current, at: Date.now() };
        void persist();
      } else {
        const h = hiddenAt.current;
        hiddenAt.current = null;
        const raw = h ? (Date.now() - h.at) / 1000 : 0;
        catchUp();
        if (h && raw >= ABSENCE_REPORT_S) {
          setAbsence(absenceOf(h.world, worldRef.current, Math.min(raw, CAREER.offlineCapSeconds), raw > CAREER.offlineCapSeconds));
        }
      }
    };
    const onHide = () => void persist();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(save);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
  }, [catchUp, persist]);

  const guard = useCallback(() => {
    if (roleRef.current === 'reader') {
      setNotice({ kind: 'info', text: 'Cet onglet est en lecture seule : la carrière est ouverte ailleurs.' });
      return false;
    }
    return true;
  }, []);

  const dispatch = useCallback(
    (result: CareerResult): boolean => {
      if (!guard()) return false;
      if (!result.ok) {
        setNotice({ kind: 'error', text: result.error });
        return false;
      }
      setBoth(result.state);
      if (result.message) setNotice({ kind: 'info', text: result.message });
      void persist();
      return true;
    },
    [guard, persist, setBoth],
  );

  const flush = useCallback(async (): Promise<boolean> => {
    // Onglet en lecture seule : l'autre onglet garde la partie, rien à perdre ici.
    if (roleRef.current === 'reader') return true;
    if (!dbRef.current) return false;
    catchUp();
    try {
      await writeKey(dbRef.current, KEY, makeCareerSave(worldRef.current, syncedAt.current));
      channelRef.current?.postMessage({ type: 'saved' });
      return true;
    } catch {
      setPersistence('unavailable');
      return false;
    }
  }, [catchUp]);

  const run = useCallback((cmd: (s: CareerState) => CareerResult) => dispatch(cmd(worldRef.current)), [dispatch]);

  return {
    role,
    world,
    absence,
    notice,
    persistence,
    dispatch,
    run,
    notify: (kind, text) => setNotice({ kind, text }),
    newCareer: () => {
      if (!guard()) return;
      syncedAt.current = Date.now();
      setBoth(createCareer((Date.now() >>> 0) ^ 0x5eed));
      setNotice({ kind: 'info', text: 'Nouvelle carrière : retour au garage.' });
      void persist();
    },
    exportSave: () => {
      catchUp();
      const text = JSON.stringify(makeCareerSave(worldRef.current, syncedAt.current), null, 2);
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `idledatalab-carriere-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    importSave: async (file: File) => {
      if (!guard()) return;
      const v = parseCareerImport(await file.text());
      if (!v.ok) {
        setNotice({ kind: 'error', text: `Import refusé : ${v.error.replace(/\.$/, '')}. Ta carrière actuelle est conservée.` });
        return;
      }
      const now = Date.now();
      const r = resumeCareer(v.save, now);
      syncedAt.current = now;
      setBoth(r.world);
      setNotice({ kind: 'info', text: 'Carrière importée.' });
      await persist();
    },
    dismissAbsence: () => setAbsence(null),
    dismissNotice: () => setNotice(null),
    flush,
  };
}
