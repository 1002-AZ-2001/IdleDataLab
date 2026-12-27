import { beforeEach, describe, expect, it } from 'vitest';
import { createPlayer, gainOf, type Player } from '../src/audio/player';
import { renderAmbience, renderCue, CUES, type CueId } from '../src/audio/synth';
import { LOCATIONS } from '../src/content/hardware';

/** Faux contexte audio : note ce qui est joué et la valeur visée par chaque volume. */
class Param {
  /** Un volume neuf vaut 1 : sans mise à zéro, le premier fondu partirait du maximum. */
  start = 1;
  /** Valeur une fois les fondus finis. */
  target = 1;
  fades: { to: number; at: number; tau: number }[] = [];
  set value(v: number) { this.start = this.target = v; }
  cancelScheduledValues() {}
  setTargetAtTime(to: number, at: number, tau: number) { this.target = to; this.fades.push({ to, at, tau }); }
}
class FakeNode {
  gain = new Param();
  to: unknown = null;
  buffer: { length: number } | null = null;
  loop = false;
  started = false;
  stopAt: number | null = null;
  connect(x: unknown) { this.to = x; return x; }
  disconnect() {}
  start() { this.started = true; }
  onended: (() => void) | null = null;
  stop(at = 0) { this.stopAt = at; }
}
class FakeContext {
  state = 'suspended';
  currentTime = 0;
  destination = 'sortie';
  sources: FakeNode[] = [];
  gains: FakeNode[] = [];
  createGain() { const n = new FakeNode(); this.gains.push(n); return n; }
  createBufferSource() { const n = new FakeNode(); this.sources.push(n); return n; }
  createBuffer(_: number, length: number) { return { length, copyToChannel() {} }; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}

let made: FakeContext[];
let timers: (() => void)[];
let clock: number;
let player: Player;
const flush = () => { while (timers.length) timers.shift()!(); };
const ctx = () => made[0];
const cues = () => ctx().sources.filter((s) => !s.loop);
const loops = () => ctx().sources.filter((s) => s.loop);
/** Volume final d'une source, en suivant ses branchements jusqu'à la sortie. */
const level = (s: FakeNode) => { let v = 1; for (let n = s.to; n instanceof FakeNode; n = n.to) v *= n.gain.target; return v; };
const play = (id: CueId) => { player.play(id); flush(); };

beforeEach(() => {
  made = [];
  timers = [];
  clock = 0;
  player = createPlayer({
    makeContext: () => { const c = new FakeContext(); made.push(c); return c as unknown as AudioContext; },
    later: (fn) => { timers.push(fn); return () => { timers = timers.filter((t) => t !== fn); }; },
    now: () => clock,
  });
  player.set({ on: true, effects: 0.5, ambience: 0.3, room: 'garage', active: true });
});

describe('lecture des sons (lot 65)', () => {
  it('aucun contexte audio avant le premier geste du joueur', () => {
    play('sortie');
    expect(made).toHaveLength(0);
    player.wake();
    flush();
    expect(made).toHaveLength(1);
    expect(ctx().state).toBe('running');
    expect(cues()).toHaveLength(0);
    player.wake();
    expect(made).toHaveLength(1);
  });

  it('tout part du silence : aucun pic au démarrage ni au changement de lieu', () => {
    player.wake();
    flush();
    player.set({ room: 'atelier' });
    flush();
    expect(ctx().gains.length).toBeGreaterThanOrEqual(5);
    for (const g of ctx().gains) expect(g.gain.start).toBe(0);
  });

  it('un second geste relance un contexte encore suspendu par le navigateur', () => {
    player.wake();
    ctx().state = 'suspended';
    player.wake();
    expect(ctx().state).toBe('running');
  });

  it('joue un son au volume des sons, et une ambiance en boucle au volume de l’ambiance', () => {
    player.wake();
    flush();
    play('sortie');
    expect(cues()).toHaveLength(1);
    expect(cues()[0].started).toBe(true);
    expect(level(cues()[0])).toBeCloseTo(gainOf(0.5));
    expect(loops()).toHaveLength(1);
    expect(level(loops()[0])).toBeCloseTo(gainOf(0.3));
    player.set({ effects: 1, ambience: 0.6 });
    expect(level(cues()[0])).toBeCloseTo(1);
    expect(level(loops()[0])).toBeCloseTo(gainOf(0.6));
  });

  it('muet dès le départ : rien n’est créé ni calculé', () => {
    player.set({ on: false });
    player.wake();
    play('sortie');
    expect(made).toHaveLength(0);
    player.set({ on: true });
    flush();
    expect(made).toHaveLength(1);
  });

  it('couper le son : fondu, puis contexte suspendu ; le remettre annule la suspension', () => {
    player.wake();
    flush();
    player.set({ on: false });
    expect(level(loops()[0])).toBe(0);
    expect(ctx().state).toBe('running');
    player.set({ on: true });
    flush();
    expect(ctx().state).toBe('running');
    player.set({ on: false });
    flush();
    expect(ctx().state).toBe('suspended');
    play('sortie');
    expect(cues()).toHaveLength(0);
  });

  it.each([['muet', { on: false }, { on: true }], ['onglet caché', { hidden: true }, { hidden: false }]] as const)('%s pendant un son : il ne reprend pas au retour, l’ambiance oui', (_, off, back) => {
    player.wake();
    flush();
    play('sortie');
    play('recherche');
    cues()[0].onended?.();
    player.set(off);
    expect(cues()[1].stopAt).toBeNull();
    flush();
    // Le premier était déjà fini : seul celui qui jouait encore est arrêté.
    expect(cues().map((c) => c.stopAt)).toEqual([null, 0]);
    expect(loops()[0].stopAt).toBeNull();
    player.set(back);
    flush();
    expect(ctx().state).toBe('running');
    expect(loops()).toHaveLength(1);
  });

  it.each([['onglet caché', { hidden: true }], ['onglet en lecture seule', { active: false }]] as const)('%s : silence', (_, patch) => {
    player.wake();
    flush();
    player.set(patch);
    flush();
    play('sortie');
    expect(cues()).toHaveLength(0);
    expect(ctx().state).toBe('suspended');
  });

  it('temps arrêté : ambiance deux fois moins forte, sons inchangés', () => {
    player.wake();
    flush();
    play('sortie');
    player.set({ quiet: true });
    expect(level(loops()[0])).toBeCloseTo(gainOf(0.3) / 2);
    expect(level(cues()[0])).toBeCloseTo(gainOf(0.5));
    player.set({ quiet: false });
    expect(level(loops()[0])).toBeCloseTo(gainOf(0.3));
  });

  it('déménagement : l’ancienne ambiance s’éteint en 2 secondes, la nouvelle monte', () => {
    player.wake();
    flush();
    ctx().currentTime = 10;
    player.set({ room: 'atelier' });
    flush();
    expect(loops()).toHaveLength(2);
    const [old, fresh] = loops();
    expect((old.to as FakeNode).gain.fades.at(-1)).toEqual({ to: 0, at: 10, tau: 0.4 });
    expect(old.stopAt).toBe(12);
    expect((fresh.to as FakeNode).gain.fades.at(-1)).toEqual({ to: 1, at: 10, tau: 0.4 });
    // Même lieu : la boucle continue, sans recommencer.
    player.set({ room: 'atelier' });
    flush();
    expect(loops()).toHaveLength(2);
  });

  it('ambiance à zéro : aucune boucle, jusqu’à ce qu’on la remonte', () => {
    player.set({ ambience: 0 });
    player.wake();
    flush();
    expect(loops()).toHaveLength(0);
    player.set({ ambience: 0.2 });
    flush();
    expect(loops()).toHaveLength(1);
  });

  it('ventes espacées de 12 secondes ; l’essai de volume passe toujours', () => {
    player.wake();
    flush();
    play('vente');
    clock = 5_000;
    play('vente');
    expect(cues()).toHaveLength(1);
    player.preview();
    expect(cues()).toHaveLength(2);
    clock = 12_000;
    play('vente');
    expect(cues()).toHaveLength(3);
  });

  it('audio absent ou en panne : le jeu reste muet, sans erreur', () => {
    for (const makeContext of [() => null, () => { throw new Error('pas de carte son'); }]) {
      let tries = 0;
      const p = createPlayer({ makeContext: () => { tries++; return makeContext(); }, later: () => () => {}, now: () => 0 });
      p.set({ on: true, effects: 1, ambience: 1, room: 'usine', active: true });
      p.wake();
      p.wake();
      p.play('sortie');
      p.preview();
      expect(tries).toBe(1);
    }
  });

  it('jamais de saturation : deux sons et une ambiance au maximum restent sous 1', () => {
    const peak = (b: Float32Array) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const cue = Math.max(...CUES.map((id) => peak(renderCue(id))));
    const room = Math.max(...LOCATIONS.map((l) => peak(renderAmbience(l.id))));
    expect(gainOf(1)).toBe(1);
    expect(2 * cue + room).toBeLessThan(1);
  });
});
