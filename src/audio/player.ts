/**
 * Lecture des sons (lot 65) avec la Web Audio API.
 * Le contexte audio naît au premier geste du joueur : avant, les navigateurs le suspendent.
 * Muet, rien n'est créé ni calculé. Sans audio, le jeu reste silencieux.
 */
import type { LocationId } from '../content/hardware';
import { saleGate } from './cues';
import { renderAmbience, renderCue, SAMPLE_RATE, type CueId } from './synth';

export interface PlayerState {
  on: boolean;
  /** Volumes de 0 à 1. */
  effects: number;
  ambience: number;
  room: LocationId | null;
  /** Temps arrêté : l'ambiance baisse de moitié. */
  quiet: boolean;
  hidden: boolean;
  /** Faux dans un onglet en lecture seule : un seul onglet joue. */
  active: boolean;
}

export interface Player {
  /** À appeler à chaque geste du joueur. */
  wake(): void;
  set(patch: Partial<PlayerState>): void;
  play(id: CueId): void;
  /** Son d'essai du réglage de volume. */
  preview(): void;
}

interface Deps {
  makeContext(): AudioContext | null;
  /** Appelle `fn` après `ms` ; renvoie de quoi annuler. */
  later(fn: () => void, ms: number): () => void;
  now(): number;
}

/** L'oreille entend mal les petites différences de niveau : la courbe adoucit le bas du curseur. */
export const gainOf = (volume: number) => volume ** 1.5;

const FADE = { move: 2, change: 0.3, mute: 0.15 };

export function createPlayer({ makeContext, later, now }: Deps): Player {
  const state: PlayerState = { on: false, effects: 0, ambience: 0, room: null, quiet: false, hidden: false, active: false };
  const gate = saleGate();
  const buffers = new Map<string, AudioBuffer>();
  /** Sons courts en cours de lecture. */
  const playing = new Set<AudioBufferSourceNode>();
  let awake = false;
  let failed = false;
  let audio: { ctx: AudioContext; master: GainNode; effects: GainNode; ambience: GainNode } | null = null;
  let loop: { room: LocationId; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let cancelSuspend: (() => void) | null = null;
  let cancelLoop: (() => void) | null = null;

  const audible = () => state.on && state.active && !state.hidden;

  function open() {
    if (audio || failed) return audio;
    try {
      const ctx = makeContext();
      if (ctx) {
        const node = (to: AudioNode) => {
          const g = ctx.createGain();
          g.gain.value = 0;
          g.connect(to);
          return g;
        };
        const master = node(ctx.destination);
        audio = { ctx, master, effects: node(master), ambience: node(master) };
      }
    } catch {
      /* pas de carte son : le jeu reste muet */
    }
    failed = !audio;
    return audio;
  }

  /** Rejoint un volume en douceur depuis le niveau en cours, sans avoir à le relire. */
  function fade(g: GainNode, to: number, seconds: number) {
    const t = audio!.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    // Après cinq fois la constante de temps, il reste moins de 1 % du chemin.
    g.gain.setTargetAtTime(to, t, seconds / 5);
  }

  function bufferOf(key: string, render: () => Float32Array): AudioBuffer {
    let b = buffers.get(key);
    if (!b) {
      const data = render() as Float32Array<ArrayBuffer>;
      b = audio!.ctx.createBuffer(1, data.length, SAMPLE_RATE);
      b.copyToChannel(data, 0);
      buffers.set(key, b);
    }
    return b;
  }

  /** L'ambiance du lieu, calculée hors du geste du joueur pour ne pas le retarder. */
  function syncLoop() {
    cancelLoop = null;
    const { room } = state;
    if (!audio || !audible() || !room || state.ambience === 0 || loop?.room === room) return;
    const { ctx } = audio;
    const source = ctx.createBufferSource();
    source.buffer = bufferOf(room, () => renderAmbience(room));
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(audio.ambience);
    source.start();
    fade(gain, 1, FADE.move);
    if (loop) {
      fade(loop.gain, 0, FADE.move);
      loop.source.stop(ctx.currentTime + FADE.move);
    }
    loop = { room, source, gain };
  }

  function apply() {
    if (!audible()) {
      if (!audio || cancelSuspend) return;
      const { ctx, master } = audio;
      fade(master, 0, FADE.mute);
      cancelSuspend = later(() => {
        cancelSuspend = null;
        // Suspendre ne fait que figer un son : sans l'arrêter, sa fin s'entendrait au retour.
        for (const s of playing) s.stop();
        playing.clear();
        void ctx.suspend().catch(() => {});
      }, FADE.mute * 1000 + 50);
      return;
    }
    if (!awake || !open() || !audio) return;
    cancelSuspend?.();
    cancelSuspend = null;
    if (audio.ctx.state !== 'running') void audio.ctx.resume().catch(() => {});
    fade(audio.master, 1, FADE.mute);
    fade(audio.effects, gainOf(state.effects), FADE.change);
    fade(audio.ambience, gainOf(state.ambience) * (state.quiet ? 0.5 : 1), FADE.change);
    cancelLoop ??= later(syncLoop, 0);
  }

  function start(id: CueId) {
    if (!audio || !audible() || state.effects === 0) return;
    const source = audio.ctx.createBufferSource();
    source.buffer = bufferOf(id, () => renderCue(id));
    source.connect(audio.effects);
    source.onended = () => playing.delete(source);
    playing.add(source);
    source.start();
  }

  return {
    wake() {
      if (awake && audio?.ctx.state === 'running') return;
      awake = true;
      if (audible()) apply();
    },
    set(patch) {
      const changed = (Object.keys(patch) as (keyof PlayerState)[]).some((k) => patch[k] !== state[k]);
      Object.assign(state, patch);
      if (changed) apply();
    },
    play(id) {
      if (audio && audible() && gate(id, now())) start(id);
    },
    preview: () => start('decision'),
  };
}

/** Le lecteur du jeu. */
export const gameSound = createPlayer({
  makeContext: () => (typeof AudioContext === 'undefined' ? null : new AudioContext()),
  later: (fn, ms) => {
    const t = setTimeout(fn, ms);
    return () => clearTimeout(t);
  },
  now: () => performance.now(),
});
