/** Signes de commande et d'état : tracés de 1,75 dans la couleur du texte voisin (24 × 24). */
export const LINES = {
  forward: 'M5 5l7 7-7 7 M13 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 3l9.5 17h-19z M12 10v4.5 M12 17.5h.01',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  play: 'M7 4.5l12 7.5-12 7.5z',
  pause: 'M7 4.5h3.5v15H7z M13.5 4.5H17v15h-3.5z',
  pencil: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
} as const;
