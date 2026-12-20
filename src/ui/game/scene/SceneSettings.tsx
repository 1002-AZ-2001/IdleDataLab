/** Case « Scène en 3D » du panneau Partie (lot 15). */
import { useLightweight3D, useMotionPreference, useSceneChoice } from './useSceneChoice';

export function SceneSettings() {
  const c = useSceneChoice();
  const motion = useMotionPreference();
  const [lightweight, setLightweight] = useLightweight3D();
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
      {c.scene === '3d' && <>
        <label className="check">
          <input type="checkbox" checked={lightweight} onChange={e => setLightweight(e.target.checked)} />
          3D allégée
        </label>
        <p className="muted small">Limite la résolution sur les écrans haute densité et coupe les ombres dynamiques. Les animations et les ombres au sol des bureaux restent visibles.</p>
      </>}
      <label className="check">
        <input type="checkbox" checked={motion.calm} onChange={e => motion.change(e.target.checked)} />
        Réduire les animations en 2D et en 3D
      </label>
      <p className="muted small">Le réglage de réduction des animations de ton appareil reste prioritaire.</p>
    </div>
  );
}
