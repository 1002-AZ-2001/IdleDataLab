/** Son (lot 65) : bouton muet de la barre du bas et réglages de l'onglet Partie. */
import { useEffect, useRef } from 'react';
import { gameSound } from '../../audio/player';
import { setSoundPrefs, useSoundPrefs } from '../../audio/soundPrefs';
import { Icon } from '../common/Icon';

export function MuteButton() {
  const { on } = useSoundPrefs();
  return (
    <button type="button" className="g-pill g-pill-icon" aria-label={on ? 'Couper le son' : 'Remettre le son'} onClick={() => setSoundPrefs({ on: !on })}>
      <Icon name={on ? 'sound' : 'mute'} size={16} />
    </button>
  );
}

function Volume({ label, value, disabled, onChange }: { label: string; value: number; disabled: boolean; onChange(v: number): void }) {
  const percent = Math.round(value * 100);
  return (
    <label className="g-volume">
      <span>{label}</span>
      <input type="range" min={0} max={100} step={5} value={percent} disabled={disabled} aria-valuetext={`${percent} %`} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <span className="muted">{percent} %</span>
    </label>
  );
}

export function SoundSettings() {
  const { on, effects, ambience } = useSoundPrefs();
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <div>
      <label className="check">
        <input type="checkbox" checked={on} onChange={(e) => setSoundPrefs({ on: e.target.checked })} />
        Activer le son
      </label>
      <Volume
        label="Sons courts"
        value={effects}
        disabled={!on}
        onChange={(v) => {
          setSoundPrefs({ effects: v });
          // Un seul essai, une fois le curseur posé.
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => gameSound.preview(), 200);
        }}
      />
      <Volume label="Ambiance" value={ambience} disabled={!on} onChange={(v) => setSoundPrefs({ ambience: v })} />
      <p className="muted small">Tout ce qui s’entend est aussi écrit à l’écran.</p>
    </div>
  );
}
