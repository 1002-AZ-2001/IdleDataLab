/**
 * Mise à jour en un clic de l'application de bureau (commandes Rust de src-tauri/src/update.rs).
 *
 * Le paquet (AppImage, .deb, Arch, installeur Windows ou archive macOS) est téléchargé depuis la
 * release GitHub, sa signature vérifiée, puis installé. Le joueur redémarre ensuite le jeu, après la
 * sauvegarde de la partie. Sous Windows, l'installation elle-même a lieu à ce redémarrage.
 */

export type InstallKind = 'appimage' | 'deb' | 'arch' | 'windows' | 'macos';

const KINDS: readonly InstallKind[] = ['appimage', 'deb', 'arch', 'windows', 'macos'];

export interface DesktopSupport {
  kind: InstallKind | null;
  /** Vrai si l'installation en un clic est possible pour cette installation. */
  available: boolean;
}

export type InstallProgress =
  | { event: 'download'; data: { downloaded: number; total: number | null } }
  | { event: 'verified' }
  | { event: 'installing' };

export type InstallState =
  | { step: 'idle' }
  | { step: 'download'; percent: number | null }
  | { step: 'installing' }
  | { step: 'done'; version: string }
  | { step: 'error'; message: string };

/** Nouvel état de l'installation après un message de progression. Pure. */
export function applyProgress(state: InstallState, p: InstallProgress): InstallState {
  if (state.step === 'done' || state.step === 'error') return state;
  switch (p.event) {
    case 'download': {
      const { downloaded, total } = p.data;
      const percent = total && total > 0 ? Math.min(100, Math.floor((downloaded / total) * 100)) : null;
      return { step: 'download', percent };
    }
    case 'verified':
      return { step: 'download', percent: 100 };
    case 'installing':
      return { step: 'installing' };
  }
}

/** Texte court de l'étape en cours, pour la bannière. */
export function describeInstall(state: InstallState, kind: InstallKind | null): string {
  switch (state.step) {
    case 'idle':
      return '';
    case 'download':
      return state.percent === null ? 'Téléchargement…' : `Téléchargement : ${state.percent} %`;
    case 'installing':
      return kind === 'deb' || kind === 'arch'
        ? 'Installation : saisis ton mot de passe administrateur dans la fenêtre du système.'
        : 'Installation…';
    case 'done':
      return kind === 'windows'
        ? `Version ${state.version} prête. Redémarre le jeu pour l'installer.`
        : `Version ${state.version} installée. Redémarre le jeu pour l'utiliser.`;
    case 'error':
      return state.message;
  }
}

function asSupport(v: unknown): DesktopSupport {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const kind = KINDS.find((k) => k === o.kind) ?? null;
  return { kind, available: kind !== null && o.available === true };
}

/** Ce que permet l'installation en cours. Toujours « indisponible » hors application ou en cas d'erreur. */
export async function desktopSupport(): Promise<DesktopSupport> {
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return asSupport(await invoke('update_support'));
  } catch {
    return { kind: null, available: false };
  }
}

/** Télécharge, vérifie et installe. Renvoie la version installée ; lève une Error au message lisible. */
export async function installDesktopUpdate(onProgress: (p: InstallProgress) => void): Promise<string> {
  const { invoke, Channel } = await import('@tauri-apps/api/core');
  const channel = new Channel<InstallProgress>();
  channel.onmessage = onProgress;
  try {
    return await invoke<string>('install_update', { onProgress: channel });
  } catch (e) {
    throw new Error(typeof e === 'string' ? e : 'Mise à jour impossible : télécharge la nouvelle version depuis GitHub.');
  }
}

/** Redémarre le jeu (et, sous Windows, lance l'installeur en attente). Lève une Error lisible si c'est impossible. */
export async function restartDesktopApp(): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');
  try {
    await invoke('restart_app');
  } catch (e) {
    throw new Error(typeof e === 'string' ? e : 'Redémarrage impossible : ferme puis rouvre le jeu.');
  }
}
