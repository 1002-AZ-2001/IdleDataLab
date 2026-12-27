/** Relie le lecteur de sons à la partie affichée et aux gestes du joueur (lot 65). */
import { useEffect } from 'react';
import type { LocationId } from '../../content/hardware';
import { gameSound } from '../../audio/player';
import { useSoundPrefs } from '../../audio/soundPrefs';

export function useGameSound({ room, quiet, hidden, active }: { room: LocationId; quiet: boolean; hidden: boolean; active: boolean }): void {
  const { on, effects, ambience } = useSoundPrefs();
  useEffect(() => gameSound.set({ on, effects, ambience, room, quiet, hidden, active }), [on, effects, ambience, room, quiet, hidden, active]);
  useEffect(() => {
    // Au doigt, seul le relâchement compte comme un geste pour les navigateurs.
    const gestures = ['pointerup', 'keydown'] as const;
    for (const e of gestures) window.addEventListener(e, gameSound.wake, true);
    return () => {
      for (const e of gestures) window.removeEventListener(e, gameSound.wake, true);
      gameSound.set({ active: false });
    };
  }, []);
}
