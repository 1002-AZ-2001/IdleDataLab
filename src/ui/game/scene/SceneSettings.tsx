/** Case « Scène en 3D » du panneau Partie (lot 15). */
import { useSceneChoice } from './useSceneChoice';

export function SceneSettings() {
  const c = useSceneChoice();
  return (
    <div>
      <label className="check">
        <input type="checkbox" checked={c.mode === '3d' && c.webgl && !c.lost} disabled={!c.webgl || c.lost} onChange={(e) => c.setMode(e.target.checked ? '3d' : '2d')} /> Scène en 3D
      </label>
      <p className="muted small">
        {!c.webgl
          ? 'Ton système n’affiche pas la 3D : scène en 2D.'
          : c.lost
            ? 'La 3D s’est arrêtée : scène en 2D jusqu’au prochain lancement.'
            : 'Décoché : la scène du bureau reste en 2D, plus légère.'}
      </p>
    </div>
  );
}
