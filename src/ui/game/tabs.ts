import type { KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';

/**
 * Clavier d'une liste d'onglets (motif « Tabs » de l'APG du W3C, activation automatique) :
 * ←/→ passent à l'onglet voisin en boucle, Début/Fin au premier/dernier, puis le focus suit.
 */
export function tabKeys<T extends string>(e: KeyboardEvent, ids: readonly T[], current: T, select: (id: T) => void, domId: (id: T) => string): void {
  if (!ids.length) return;
  const i = Math.max(0, ids.indexOf(current));
  const next =
    e.key === 'ArrowRight' ? ids[(i + 1) % ids.length]
    : e.key === 'ArrowLeft' ? ids[(i - 1 + ids.length) % ids.length]
    : e.key === 'Home' ? ids[0]
    : e.key === 'End' ? ids[ids.length - 1]
    : null;
  if (next === null) return;
  e.preventDefault();
  // Rendu immédiat : le focus suit le nouvel onglet dans le même geste.
  flushSync(() => select(next));
  document.getElementById(domId(next))?.focus();
}
