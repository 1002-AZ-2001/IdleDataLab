/**
 * Reprise de la scène 3D (lot 52), sans React ni three.js.
 * Contexte 3D perdu : on attend qu'il revienne, sinon on recrée la scène. Trop d'essais ratés de suite : arrêt.
 */
export interface RecoveryState {
  /** `attente` : contexte perdu, la scène reste en place. `arret` : seul « Relancer » repart. */
  status: 'ok' | 'attente' | 'arret';
  /** Numéro de la scène : il change quand il faut la recréer. */
  scene: number;
}

/** Temps laissé au navigateur pour rendre le contexte. */
export const RESTORE_MS = 3_000;
/** Essais permis par minute. */
export const MAX_TRIES = 3;
const WINDOW_MS = 60_000;

export interface Recovery {
  state(): RecoveryState;
  lost(): void;
  restored(): void;
  /** La scène n'a pas pu s'afficher : erreur de rendu, contexte impossible à créer. */
  failed(): void;
  retry(): void;
  close(): void;
}

export function createRecovery({ now, wait, onChange }: { now(): number; wait(ms: number, run: () => void): () => void; onChange(): void }): Recovery {
  let state: RecoveryState = { status: 'ok', scene: 0 };
  let tries: number[] = [];
  let cancel: (() => void) | null = null;
  const stopWaiting = () => {
    cancel?.();
    cancel = null;
  };
  const set = (next: RecoveryState) => {
    state = next;
    onChange();
  };
  const failed = () => {
    stopWaiting();
    if (state.status === 'arret') return;
    tries = tries.filter((t) => now() - t < WINDOW_MS);
    if (tries.length >= MAX_TRIES) return set({ ...state, status: 'arret' });
    tries.push(now());
    set({ status: 'ok', scene: state.scene + 1 });
  };
  return {
    state: () => state,
    lost: () => {
      if (state.status !== 'ok') return;
      set({ ...state, status: 'attente' });
      cancel = wait(RESTORE_MS, failed);
    },
    restored: () => {
      if (state.status !== 'attente') return;
      stopWaiting();
      set({ ...state, status: 'ok' });
    },
    failed,
    retry: () => {
      stopWaiting();
      tries = [];
      set({ status: 'ok', scene: state.scene + 1 });
    },
    close: stopWaiting,
  };
}
