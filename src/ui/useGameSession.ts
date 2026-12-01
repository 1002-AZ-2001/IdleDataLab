/**
 * Session de jeu dans le navigateur : horloge réelle, sauvegarde IndexedDB,
 * onglet rédacteur unique, retour après absence, export et import.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { SCENARIO } from '../content/scenario';
import { advanceTo, createNewGame } from '../game/engine';
import { absenceReport, nextEvent, type AbsenceReport } from '../game/forecast';
import type { CommandResult, GameState } from '../game/types';
import { loadSave, openDb, writeSave } from '../storage/idb';
import { resumeSave, targetGameTime, type Anchor } from '../storage/resume';
import { makeSave, parseImport, serializeSave } from '../storage/schema';
import { electWriter } from '../storage/writerLock';

export type Role = 'loading' | 'writer' | 'reader';

const TICK_MS = 250;
const AUTOSAVE_MS = 10_000;
/** Seuil (minutes de jeu) au-delà duquel on affiche le récit d'absence. */
const ABSENCE_MIN = 10;
const CHANNEL = 'idledatalab';

/** Vitesse de développement : ?vitesse=60 → une seconde réelle vaut une heure de jeu. */
function readSpeed(): number {
  try {
    const v = Number(new URLSearchParams(window.location.search).get('vitesse'));
    return Number.isFinite(v) && v >= 1 && v <= 3600 ? v : 1;
  } catch {
    return 1;
  }
}

export interface Session {
  role: Role;
  world: GameState;
  anchor: Anchor;
  speed: number;
  absence: AbsenceReport | null;
  notice: { kind: 'error' | 'info'; text: string } | null;
  persistence: 'ok' | 'unavailable';
  dispatch(result: CommandResult): boolean;
  startClock(result: CommandResult): void;
  skipToNextEvent(): void;
  newGame(): void;
  exportSave(): void;
  importSave(file: File): Promise<void>;
  dismissAbsence(): void;
  dismissNotice(): void;
}

export function useGameSession(): Session {
  const speed = useRef(readSpeed()).current;
  const msPerMin = SCENARIO.realMsPerGameMinute / speed;

  const [role, setRole] = useState<Role>('loading');
  const [world, setWorld] = useState<GameState>(() => createNewGame());
  const [anchor, setAnchor] = useState<Anchor>(() => ({ real: Date.now(), game: 0 }));
  const [absence, setAbsence] = useState<AbsenceReport | null>(null);
  const [notice, setNotice] = useState<Session['notice']>(null);
  const [persistence, setPersistence] = useState<'ok' | 'unavailable'>('ok');

  // Références à jour pour les callbacks d'événements.
  const worldRef = useRef(world);
  const anchorRef = useRef(anchor);
  const roleRef = useRef<Role>(role);
  const dbRef = useRef<IDBDatabase | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const hiddenSnapshot = useRef<GameState | null>(null);

  const apply = useCallback((w: GameState, a: Anchor) => {
    worldRef.current = w;
    anchorRef.current = a;
    setWorld(w);
    setAnchor(a);
  }, []);

  /** Simule jusqu'à l'instant réel courant. */
  const catchUp = useCallback(() => {
    const w = worldRef.current;
    const target = targetGameTime(w, anchorRef.current, Date.now(), msPerMin);
    if (target > w.time + 1e-6) {
      const next = advanceTo(w, target);
      worldRef.current = next;
      setWorld(next);
    }
  }, [msPerMin]);

  const persist = useCallback(async () => {
    if (roleRef.current !== 'writer' || !dbRef.current) return;
    catchUp();
    try {
      await writeSave(dbRef.current, makeSave(worldRef.current, anchorRef.current));
      channelRef.current?.postMessage({ type: 'saved' });
    } catch {
      setPersistence('unavailable');
    }
  }, [catchUp]);

  /** Charge la sauvegarde et la fait avancer jusqu'à maintenant. */
  const loadAndResume = useCallback(
    async (showAbsence: boolean) => {
      const db = dbRef.current;
      if (!db) return;
      const res = await loadSave(db);
      if (res.kind === 'ok') {
        const before = res.save.world;
        const r = resumeSave(res.save, Date.now(), msPerMin);
        apply(r.world, r.anchor);
        if (showAbsence && r.world.time - before.time >= ABSENCE_MIN) setAbsence(absenceReport(before, r.world));
      } else if (res.kind === 'invalid') {
        setNotice({ kind: 'error', text: `Sauvegarde illisible (${res.error}). Une nouvelle partie a été créée ; exporte-la avant de jouer si besoin.` });
      }
    },
    [apply, msPerMin],
  );

  // Ouverture : base, élection du rédacteur, canal entre onglets.
  useEffect(() => {
    let election: { release(): void } | null = null;
    let disposed = false;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
    channelRef.current = channel;
    channel?.addEventListener('message', (ev: MessageEvent) => {
      if (ev.data?.type === 'saved' && roleRef.current === 'reader') void loadAndResume(false);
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
            await loadAndResume(true);
            roleRef.current = 'writer';
            setRole('writer');
            await persist();
          })();
        },
        () => {
          roleRef.current = 'reader';
          setRole('reader');
          void loadAndResume(false);
        },
      );
    })();

    return () => {
      disposed = true;
      // Sauvegarde au départ (retour à la carrière) : la transaction part avant la fermeture.
      void persist();
      election?.release();
      channel?.close();
      dbRef.current?.close();
    };
  }, [loadAndResume, persist]);

  // Horloge, sauvegarde périodique, visibilité.
  useEffect(() => {
    const tick = window.setInterval(catchUp, TICK_MS);
    const save = window.setInterval(() => void persist(), AUTOSAVE_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSnapshot.current = worldRef.current;
        void persist();
      } else {
        const before = hiddenSnapshot.current;
        hiddenSnapshot.current = null;
        catchUp();
        if (before && worldRef.current.time - before.time >= ABSENCE_MIN) setAbsence(absenceReport(before, worldRef.current));
      }
    };
    const onPageHide = () => void persist();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(save);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [catchUp, persist]);

  const guard = useCallback((): boolean => {
    if (roleRef.current === 'reader') {
      setNotice({ kind: 'info', text: 'Cet onglet est en lecture seule : la partie est ouverte ailleurs.' });
      return false;
    }
    return true;
  }, []);

  const dispatch = useCallback(
    (result: CommandResult): boolean => {
      if (!guard()) return false;
      if (!result.ok) {
        setNotice({ kind: 'error', text: result.error });
        return false;
      }
      worldRef.current = result.state;
      setWorld(result.state);
      setNotice(null);
      void persist();
      return true;
    },
    [guard, persist],
  );

  const startClock = useCallback(
    (result: CommandResult) => {
      if (!guard()) return;
      if (!result.ok) {
        setNotice({ kind: 'error', text: result.error });
        return;
      }
      apply(result.state, { real: Date.now(), game: result.state.time });
      setNotice(null);
      void persist();
    },
    [apply, guard, persist],
  );

  const skipToNextEvent = useCallback(() => {
    if (!guard()) return;
    catchUp();
    const w = worldRef.current;
    const ev = nextEvent(w);
    if (!ev) return;
    const next = advanceTo(w, ev.t);
    // Recaler l'ancrage : le temps avancé manuellement n'est compté qu'une fois.
    apply(next, { real: Date.now(), game: next.time });
    void persist();
  }, [apply, catchUp, guard, persist]);

  const newGame = useCallback(() => {
    if (!guard()) return;
    apply(createNewGame(), { real: Date.now(), game: 0 });
    setAbsence(null);
    setNotice({ kind: 'info', text: 'Nouvelle partie : vendredi 18:00, le garage t’attend.' });
    void persist();
  }, [apply, guard, persist]);

  const exportSave = useCallback(() => {
    catchUp();
    const text = serializeSave(makeSave(worldRef.current, anchorRef.current));
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `idledatalab-sauvegarde-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [catchUp]);

  const importSave = useCallback(
    async (file: File) => {
      if (!guard()) return;
      const parsed = parseImport(await file.text());
      if (!parsed.ok) {
        setNotice({ kind: 'error', text: `Import refusé : ${parsed.error.replace(/\.$/, "")}. Ta partie actuelle est conservée.` });
        return;
      }
      const r = resumeSave(parsed.save, Date.now(), msPerMin);
      apply(r.world, r.anchor);
      setNotice({ kind: 'info', text: 'Sauvegarde importée.' });
      await persist();
    },
    [apply, guard, msPerMin, persist],
  );

  return {
    role,
    world,
    anchor,
    speed,
    absence,
    notice,
    persistence,
    dispatch,
    startClock,
    skipToNextEvent,
    newGame,
    exportSave,
    importSave,
    dismissAbsence: () => setAbsence(null),
    dismissNotice: () => setNotice(null),
  };
}
