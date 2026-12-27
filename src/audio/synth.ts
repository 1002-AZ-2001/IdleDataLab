/**
 * Sons du jeu (lot 65), calculés une fois puis rejoués : aucun fichier audio.
 * Fonctions pures : le même son donne toujours les mêmes échantillons, et les tests les mesurent.
 */
import type { LocationId } from '../content/hardware';

/** Les notes montent peu : 22 kHz suffisent, et le navigateur adapte à la carte son. */
export const SAMPLE_RATE = 22_050;

/** Du plus important au moins important : un seul son par action ou par semaine. */
export const CUES = ['alerte', 'reussite', 'sortie', 'decision', 'recherche', 'vente'] as const;
export type CueId = (typeof CUES)[number];

const TAU = Math.PI * 2;
/** Fréquence d'une note (69 = la 440 Hz). */
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

interface Note {
  at: number;
  note: number;
  /** Durée ressentie, en secondes. */
  hold: number;
}

const arpeggio = (notes: number[], step: number, hold: number, last = hold): Note[] => notes.map((note, i) => ({ at: i * step, note, hold: i === notes.length - 1 ? last : hold }));
const chord = (notes: number[], at: number, hold: number): Note[] => notes.map((note) => ({ at, note, hold }));

const SCORES: Record<CueId, { peak: number; seconds: number; notes: Note[] }> = {
  // Deux notes qui descendent, répétées une fois : la seule phrase qui tombe.
  alerte: { peak: 0.34, seconds: 2, notes: [...arpeggio([63, 56], 0.28, 0.5), ...arpeggio([63, 56], 0.28, 0.5, 0.7).map((n) => ({ ...n, at: n.at + 0.7 }))] },
  reussite: { peak: 0.34, seconds: 2.5, notes: [...arpeggio([62, 67, 71, 74], 0.13, 0.6), ...chord([67, 71, 79], 0.6, 1)] },
  sortie: { peak: 0.32, seconds: 2.2, notes: arpeggio([55, 59, 62, 67, 71], 0.12, 0.5, 0.9) },
  decision: { peak: 0.28, seconds: 1.4, notes: arpeggio([67, 74], 0.18, 0.4, 0.6) },
  recherche: { peak: 0.26, seconds: 1.6, notes: arpeggio([71, 78, 83], 0.08, 0.35, 0.6) },
  vente: { peak: 0.18, seconds: 1, notes: arpeggio([74, 79], 0.1, 0.25, 0.4) },
};

/** Cloche feutrée : l'attaque est douce et le timbre s'assombrit en s'éteignant. */
function bell(out: Float32Array, rate: number, { at, note, hold }: Note): void {
  const f = hz(note);
  const from = Math.round(at * rate);
  const [rise, fade, dull] = [Math.exp(-60 / rate), Math.exp(-3.2 / hold / rate), Math.exp(-4 / rate)];
  let quiet = 1;
  let level = 1;
  let second = 0.25;
  for (let i = from; i < out.length; i++) {
    const a = (TAU * f * (i - from)) / rate;
    out[i] += (1 - quiet) * level * (Math.sin(a) + second * Math.sin(2 * a));
    quiet *= rise;
    level *= fade;
    second *= dull;
  }
}

function toPeak(out: Float32Array, peak: number): Float32Array {
  let top = 0;
  for (let i = 0; i < out.length; i++) top = Math.max(top, Math.abs(out[i]));
  for (let i = 0; i < out.length; i++) out[i] *= peak / top;
  return out;
}

export function renderCue(id: CueId, rate = SAMPLE_RATE): Float32Array {
  const { peak, seconds, notes } = SCORES[id];
  const out = new Float32Array(Math.round(seconds * rate));
  for (const n of notes) bell(out, rate, n);
  // La fin s'éteint sur un cinquième du son : jamais de coupure nette.
  const tail = Math.round(out.length / 5);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  return toPeak(out, peak);
}

export const AMBIENCE_SECONDS = 16;

/** Accord, souffle de la pièce et petits bruits d'un lieu. */
interface Room {
  chord: number[];
  air: number;
  /** Clarté du souffle : plus c'est haut, moins il est étouffé. */
  bright: number;
  /** Coups d'outil : seconde et note. */
  taps?: [number, number][];
  /** Battements de machine par boucle. */
  beats?: number;
}

const ROOMS: Record<LocationId, Room> = {
  garage: { chord: [43, 55, 59, 62], air: 0.1, bright: 0.02 },
  atelier: { chord: [45, 52, 57, 64], air: 0.12, bright: 0.03, taps: [[2.3, 81], [2.62, 81], [7.1, 78], [11.4, 81], [11.7, 81], [12.05, 78]] },
  usine: { chord: [40, 52, 59, 64], air: 0.24, bright: 0.035, beats: 16 },
  campus: { chord: [50, 57, 66, 73], air: 0.07, bright: 0.05 },
};

/** Bruit régulier d'une exécution à l'autre. */
function noise(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16_807) % 2_147_483_647) / 2_147_483_647) * 2 - 1;
}

/** Boucle de seize secondes : chaque onde y fait un nombre entier de tours, le raccord ne s'entend pas. */
export function renderAmbience(id: LocationId, rate = SAMPLE_RATE): Float32Array {
  const room = ROOMS[id];
  const out = new Float32Array(AMBIENCE_SECONDS * rate);
  const turns = (f: number) => (TAU * Math.round(f * AMBIENCE_SECONDS)) / out.length;
  room.chord.forEach((note, j) => {
    // Chaque note respire à son rythme : une, deux ou trois fois par boucle.
    const [step, breath] = [turns(hz(note)), (TAU * (1 + (j % 3))) / out.length];
    // Rotation d'un pas : bien plus rapide qu'un sinus par échantillon.
    const [c, d, bc, bd] = [Math.cos(step), Math.sin(step), Math.cos(breath), Math.sin(breath)];
    let x = 1;
    let y = 0;
    let bx = Math.cos(j);
    let by = Math.sin(j);
    for (let i = 0; i < out.length; i++) {
      out[i] += 0.1 * y * (0.65 + 0.35 * by);
      const nx = x * c - y * d;
      y = x * d + y * c;
      x = nx;
      const nb = bx * bc - by * bd;
      by = bx * bd + by * bc;
      bx = nb;
    }
  });
  // Souffle : le même bruit passe deux fois dans le filtre, qui finit donc comme il commence.
  const next = noise(room.beats ? 11 : 7);
  const air = new Float32Array(out.length);
  for (let i = 0; i < air.length; i++) air[i] = next();
  // Un battement, relu autant de fois qu'il faut.
  const pulse = new Float32Array(Math.round(out.length / (room.beats ?? AMBIENCE_SECONDS))).fill(1);
  if (room.beats) for (let i = 0; i < pulse.length; i++) pulse[i] = 0.7 + 0.3 * Math.cos((TAU * i) / pulse.length);
  let low = 0;
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < air.length; i++) {
      low += (air[i] - low) * room.bright;
      if (pass) out[i] += low * room.air * 2 * pulse[i % pulse.length];
    }
  for (const [at, note] of room.taps ?? []) {
    const step = TAU * hz(note);
    for (let i = 0; i < rate * 0.4; i++) out[(Math.round(at * rate) + i) % out.length] += 0.05 * (1 - Math.exp((-i / rate) * 400)) * Math.sin((step * i) / rate) * Math.exp((-i / rate) * 22);
  }
  return toPeak(out, 0.2);
}
