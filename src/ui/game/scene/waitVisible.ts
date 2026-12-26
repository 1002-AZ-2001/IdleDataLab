/** Attend `ms` avec l'onglet visible : un onglet caché ne récupère souvent son contexte 3D qu'au retour. */
export function waitVisible(ms: number, run: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', arm);
  };
  function arm() {
    clearTimeout(timer);
    if (document.hidden) return;
    timer = setTimeout(() => {
      stop();
      run();
    }, ms);
  }
  document.addEventListener('visibilitychange', arm);
  arm();
  return stop;
}
