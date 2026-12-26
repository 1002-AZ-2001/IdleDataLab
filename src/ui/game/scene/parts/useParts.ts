import { useEffect, useState } from 'react';
import type { BufferGeometry } from 'three';
import type { ModelFile } from './models';

/** Contenu d'un fichier de modèles, ou `null` tant qu'il charge. Un échec arrête la scène, qui se relance (lot 52). */
export function useParts<K extends string>(file: ModelFile<K> | null): Record<K, BufferGeometry> | null {
  const [, setLoads] = useState(0);
  const [error, setError] = useState<unknown>(null);
  // `peek` à chaque rendu : le chargement en arrière-plan a pu finir depuis l'ouverture.
  const parts = file?.peek() ?? null;
  const missing = parts ? null : file;
  useEffect(() => {
    if (!missing) return;
    let open = true;
    missing.load().then(
      () => open && setLoads((n) => n + 1),
      (e: unknown) => open && setError(e ?? new Error('modèle absent')),
    );
    return () => {
      open = false;
    };
  }, [missing]);
  if (error) throw error;
  return parts;
}
