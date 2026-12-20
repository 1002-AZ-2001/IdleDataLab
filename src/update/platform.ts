/** Détection de l'application de bureau Tauri et ouverture des liens dans le navigateur du système. */

export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Ouvre une URL externe. Dans l'application de bureau, la fenêtre ne navigue jamais vers l'extérieur :
 * le lien part dans le navigateur par défaut (plugin opener). Sur le web, nouvel onglet.
 */
export async function openExternal(url: string): Promise<void> {
  if (!url.startsWith('https://')) return;
  if (isDesktopApp()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch {
      /* repli ci-dessous */
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
