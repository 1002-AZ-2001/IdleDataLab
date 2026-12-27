/**
 * Session de jeu : clé « hardware-v1 », verrou et canal propres.
 * Chaque semaine écoulée et chaque décision sont enregistrées aussitôt ; la partie reprend à la même semaine.
 * Un seul onglet rédacteur : deux onglets ne peuvent pas faire avancer le temps ni encaisser deux fois.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Logo } from '../../content/logos';
import { calYear, createGame, type GameState, type Result } from '../../game/engine';
import { newAchievements, type EarnedAchievements } from '../../game/achievements';
import { ACHIEVEMENTS } from '../../content/achievements';
import { cueOf } from '../../audio/cues';
import { gameSound } from '../../audio/player';
import { canCheckpoint, makeSave, parseImport, validateSave, type GameSave } from '../../game/save';
import { openDb, readKey, writeKey } from '../../storage/idb';
import { electWriter } from '../../storage/writerLock';

export const GAME_KEY = 'hardware-v1';
export const BACKUP_KEY = GAME_KEY + '-backup';
/** Succès de carrière (lot 41) : gardés hors de la sauvegarde, d'une partie à l'autre. */
export const ACHIEVEMENTS_KEY = 'achievements-v1';
/** Lot 43 : guide de première partie masqué sur cet appareil, hors de la sauvegarde. */
export const GUIDE_KEY = 'guide-v1';
const CHECKPOINT_WEEKS = 4;
const LOCK = 'idledatalab-hardware-writer';
const CHANNEL = 'idledatalab-hardware';

export type Role = 'loading' | 'writer' | 'reader';

export interface GameSession {
  role: Role;
  recovery: { reason: string; raw?: unknown; backup?: GameSave } | null;
  recover(choice: 'backup' | 'new'): Promise<void>;
  world: GameState;
  notice: { kind: 'error' | 'info'; text: string } | null;
  persistence: 'ok' | 'unavailable';
  /** Applique une commande du moteur ; `quiet` n'efface pas le message affiché (semaines qui passent). */
  run(cmd: (s: GameState) => Result, quiet?: boolean): boolean;
  notify(kind: 'error' | 'info', text: string): void;
  dismissNotice(): void;
  newGame(name?: string, logo?: Logo | null): void;
  exportSave(): void;
  importSave(file: File): Promise<void>;
  flush(): Promise<boolean>;
  /** Succès obtenus, toutes parties confondues. */
  achievements: EarnedAchievements;
  /** Guide « Premiers pas » masqué sur cet appareil. */
  guideHidden: boolean;
  setGuideHidden(hidden: boolean): void;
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
  const [recovery, setRecovery] = useState<GameSession['recovery']>(null);
  const [achievements, setAchievements] = useState<EarnedAchievements>({});
  const achievementsRef = useRef<EarnedAchievements>({});
  const [guideHidden, setGuideHiddenState] = useState(false);
  const blocked = useRef(false);
  const checkpoint = useRef<number | null>(null);
  const worldRef = useRef(world);
  const roleRef = useRef<Role>('loading');
  const dbRef = useRef<IDBDatabase | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const setBoth = useCallback((w: GameState) => {
    worldRef.current = w;
    setWorld(w);
  }, []);

  const persist = useCallback(async (beforeReplacement?: GameState): Promise<boolean> => {
    if (blocked.current) return false;
    if (roleRef.current !== 'writer') return roleRef.current === 'reader';
    if (!dbRef.current) return false;
    const save = makeSave(worldRef.current, Date.now());
    try {
      // Un point de reprise vérifié au démarrage, chaque mois et avant un remplacement.
      // Les autres décisions conservent l’écriture immédiate sans cloner toute la partie deux fois.
      const last = checkpoint.current;
      const snapshot = beforeReplacement ? makeSave(beforeReplacement, save.savedAt) : save;
      const due = !!beforeReplacement || last === null || Math.abs(save.world.week - last) >= CHECKPOINT_WEEKS;
      const backup = due && canCheckpoint(snapshot.world) ? { key: BACKUP_KEY, value: snapshot } : undefined;
      await writeKey(dbRef.current, GAME_KEY, save, backup);
      if (backup) checkpoint.current = save.world.week;
      setPersistence('ok');
      channelRef.current?.postMessage({ type: 'saved' });
      return true;
    } catch {
      setPersistence('unavailable');
      return false;
    }
  }, []);

  useEffect(() => {
    let election: { release(): void } | null = null;
    let disposed = false;
    let generation = 0;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
    channelRef.current = channel;

    async function load(next: 'reader' | 'writer') {
      const db = dbRef.current;
      if (!db || disposed) return;
      const ticket = ++generation;
      // Bloquer aussi les commandes en vol pendant un changement de rédacteur.
      roleRef.current = 'loading';
      let raw: unknown;
      let error: string | null = null;
      let state: GameState | null = null;
      try {
        raw = await readKey(db, GAME_KEY);
        if (raw === undefined) {
          // Un premier démarrage n’a aucune des deux clés. Une clé principale
          // disparue isolément ne doit pas faire perdre la copie de secours.
          if (await readKey(db, BACKUP_KEY) === undefined) state = createGame();
          else error = 'La sauvegarde principale est introuvable.';
        } else {
          const v = validateSave(raw);
          if (v.ok) state = v.save.world;
          else error = v.error;
        }
      } catch {
        error = 'Impossible de lire la base locale.';
      }
      let backup: GameSave | undefined;
      if (error) {
        try {
          const v = validateSave(await readKey(db, BACKUP_KEY));
          if (v.ok) backup = v.save;
        } catch { /* La lecture principale reste protégée. */ }
      }
      if (disposed || generation !== ticket) return;
      blocked.current = !!error;
      setRecovery(error ? { reason: error, raw, backup } : null);
      if (state) setBoth(state);
      roleRef.current = next;
      setRole(next);
      if (state && next === 'writer') {
        checkpoint.current = null;
        await persist();
      }
    }

    let reader = false;
    channel?.addEventListener('message', (ev: MessageEvent) => {
      if (ev.data?.type === 'saved' && reader) void load('reader');
    });
    (async () => {
      try {
        const db = await openDb();
        if (disposed) { db.close(); return; }
        dbRef.current = db;
        try {
          const stored = await readKey(db, ACHIEVEMENTS_KEY);
          if (stored && typeof stored === 'object') {
            achievementsRef.current = { ...(stored as EarnedAchievements), ...achievementsRef.current };
            setAchievements(achievementsRef.current);
          }
        } catch {
          /* succès illisibles : on repart de ceux de cette session */
        }
        try {
          const guide = await readKey(db, GUIDE_KEY);
          if (!disposed && guide && typeof guide === 'object' && (guide as { hidden?: unknown }).hidden === true) setGuideHiddenState(true);
        } catch {
          /* réglage illisible : guide affiché */
        }
      } catch {
        if (disposed) return;
        setPersistence('unavailable');
        roleRef.current = 'writer';
        setRole('writer');
        return;
      }
      election = electWriter(
        () => { reader = false; void load('writer'); },
        () => { reader = true; void load('reader'); },
        LOCK,
      );
    })();
    return () => {
      disposed = true;
      roleRef.current = 'loading';
      election?.release();
      channel?.close();
      dbRef.current?.close();
      dbRef.current = null;
    };
  }, [persist, setBoth]);

  const restore = async (world: GameState) => {
    const db = dbRef.current;
    if (!blocked.current || !db || roleRef.current !== 'writer') return;
    try {
      // Ne jamais écraser le dernier secours pendant la récupération.
      await writeKey(db, GAME_KEY, makeSave(world, Date.now()));
      if (roleRef.current !== 'writer') return;
      checkpoint.current = world.week;
      blocked.current = false;
      setBoth(world);
      setRecovery(null);
      setNotice({ kind: 'info', text: recovery?.backup ? 'Partie enregistrée. La copie de secours est conservée.' : 'Partie enregistrée.' });
      channelRef.current?.postMessage({ type: 'saved' });
    } catch {
      setNotice({ kind: 'error', text: 'Écriture impossible. Les données d’origine sont conservées.' });
    }
  };

  const guard = useCallback(() => {
    if (blocked.current) return false;
    if (roleRef.current !== 'writer') {
      setNotice({ kind: 'info', text: 'Cet onglet est en lecture seule : la partie est ouverte ailleurs.' });
      return false;
    }
    return true;
  }, []);

  // Lot 41 : succès gardés hors de la sauvegarde, vérifiés après chaque changement de partie.
  const award = useCallback((w: GameState): boolean => {
    if (roleRef.current !== 'writer') return false;
    const fresh = newAchievements(w, achievementsRef.current);
    if (!fresh.length) return false;
    const now = Date.now();
    const year = calYear(w);
    achievementsRef.current = { ...achievementsRef.current, ...Object.fromEntries(fresh.map((id) => [id, { at: now, year }])) };
    setAchievements(achievementsRef.current);
    setNotice({ kind: 'info', text: `Succès débloqué : ${fresh.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.label ?? id).join(', ')}.` });
    if (dbRef.current) void writeKey(dbRef.current, ACHIEVEMENTS_KEY, achievementsRef.current).catch(() => {});
    return true;
  }, []);

  const run = useCallback(
    (cmd: (s: GameState) => Result, quiet = false): boolean => {
      if (!guard()) return false;
      const before = worldRef.current;
      const r = cmd(before);
      if (!r.ok) {
        setNotice({ kind: 'error', text: r.error });
        return false;
      }
      setBoth(r.state);
      if (r.message) setNotice({ kind: 'info', text: r.message });
      else if (!quiet) setNotice(null);
      void persist();
      const cue = cueOf(before, r.state, award(r.state));
      if (cue) gameSound.play(cue);
      return true;
    },
    [guard, persist, setBoth, award],
  );

  return {
    role,
    recovery,
    recover: async (choice) => {
      if (!recovery) return;
      const world = choice === 'new' ? createGame() : recovery.backup?.world;
      if (world) await restore(world);
    },
    world,
    notice,
    persistence,
    achievements,
    guideHidden,
    setGuideHidden: (hidden: boolean) => {
      setGuideHiddenState(hidden);
      // Un onglet en lecture seule ne change rien sur l'appareil.
      if (roleRef.current === 'writer' && dbRef.current) void writeKey(dbRef.current, GUIDE_KEY, { hidden }).catch(() => {});
    },
    run,
    notify: (kind, text) => setNotice({ kind, text }),
    dismissNotice: () => setNotice(null),
    newGame: (name, logo) => {
      if (!guard()) return;
      const previous = worldRef.current;
      setBoth(createGame(name, logo));
      setNotice({ kind: 'info', text: 'Nouvelle partie : retour au garage, semaine 1.' });
      void persist(previous);
    },
    exportSave: () => recovery
      ? downloadJson(recovery.raw, 'idledatalab-original')
      : downloadJson(makeSave(worldRef.current, Date.now()), 'idledatalab-partie'),
    importSave: async (file: File) => {
      if (roleRef.current !== 'writer') return;
      let text: string;
      try {
        text = await file.text();
      } catch {
        setNotice({ kind: 'error', text: 'Lecture du fichier impossible. Ta partie est conservée.' });
        return;
      }
      if (roleRef.current !== 'writer') return;
      const v = parseImport(text);
      if (!v.ok) {
        setNotice({ kind: 'error', text: `Import refusé. ${v.error}. Ta partie actuelle est conservée.` });
        return;
      }
      if (blocked.current) return restore(v.save.world);
      const previous = worldRef.current;
      setBoth(v.save.world);
      const saved = await persist(previous);
      setNotice(saved ? { kind: 'info', text: 'Partie importée.' } : { kind: 'error', text: 'Partie importée en mémoire uniquement. Exporte-la avant de fermer.' });
      award(v.save.world);
    },
    flush: persist,
  };
}
