/** Réglages de la scène dans le panneau Partie. */
import { useLightweight3D, useMotionPreference } from './scenePrefs';

export function SceneSettings() {
  const motion = useMotionPreference();
  const [lightweight, setLightweight] = useLightweight3D();
  return (
    <div>
      <label className="check">
        <input type="checkbox" checked={lightweight} onChange={(e) => setLightweight(e.target.checked)} />
        3D allégée
      </label>
      <p className="muted small">Limite la résolution sur les écrans haute densité et coupe les ombres dynamiques. À activer si le jeu rame ou si la 3D s’arrête.</p>
      <label className="check">
        <input type="checkbox" checked={motion.calm} onChange={(e) => motion.change(e.target.checked)} />
        Réduire les animations
      </label>
      <p className="muted small">Le réglage de réduction des animations de ton appareil reste prioritaire.</p>
    </div>
  );
}
