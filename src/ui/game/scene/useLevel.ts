import { useState } from 'react';
import { levelsOf, type LevelId, type LevelWorld } from './map';

/**
 * Étage ouvert du bâtiment (lot 60), jamais enregistré : le rez-de-chaussée au départ et après un déménagement,
 * l'étage d'une pièce qui vient d'être achetée ou d'un grand chantier lancé, sinon celui que choisit le joueur. Il est gardé par son nom :
 * un étage qui se glisse dessous ne change pas celui qui est ouvert.
 */
export function useLevel(world: LevelWorld): [number, (level: number) => void] {
  const levels = levelsOf(world);
  const rooms = levels.flatMap((l) => l.rooms);
  const [state, setState] = useState<{ id: LevelId; location: string; rooms: string[] }>({ id: 'equipe', location: world.location, rooms });
  let { id } = state;
  if (state.location !== world.location || state.rooms.join() !== rooms.join()) {
    const added = rooms.filter((r) => !state.rooms.includes(r));
    // Une seule pièce en plus au même endroit : un achat ou un lancement. Le reste est un déménagement ou une autre partie.
    const bought = state.location === world.location && added.length === 1 && rooms.length === state.rooms.length + 1;
    id = bought ? levels.find((l) => l.rooms.includes(added[0]))!.id : 'equipe';
    setState({ id, location: world.location, rooms });
  }
  return [Math.max(0, levels.findIndex((l) => l.id === id)), (level) => setState((s) => ({ ...s, id: levels[level].id }))];
}
