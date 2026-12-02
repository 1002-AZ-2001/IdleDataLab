/**
 * Effets sonores synthétisés avec la Web Audio API : aucun fichier audio à charger.
 * Le contexte audio n'est créé qu'après une action du joueur (règle d'autoplay des navigateurs).
 */
const KEY = 'idledatalab-sound';

let ctx: AudioContext | null = null;
let enabled = readPref();

function readPref(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function soundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* préférence non conservée */
  }
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = 'square', volume = 0.05): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const sfx = {
  click(): void {
    tone(660 + Math.random() * 120, 0, 0.05, 'square', 0.03);
  },
  buy(): void {
    tone(523, 0, 0.07, 'triangle', 0.06);
    tone(784, 0.06, 0.09, 'triangle', 0.06);
  },
  sell(): void {
    tone(784, 0, 0.07, 'triangle', 0.05);
    tone(523, 0.06, 0.09, 'triangle', 0.05);
  },
  spike(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.05, 0.08, 'square', 0.04));
  },
  alarm(): void {
    for (let i = 0; i < 3; i++) {
      tone(220, i * 0.22, 0.12, 'sawtooth', 0.05);
      tone(180, i * 0.22 + 0.11, 0.1, 'sawtooth', 0.05);
    }
  },
  repaired(): void {
    tone(440, 0, 0.08, 'triangle', 0.06);
    tone(880, 0.07, 0.14, 'triangle', 0.06);
  },
  stage(): void {
    [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.05));
  },
};
