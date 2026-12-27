import { describe, expect, it } from 'vitest';
import { LOCATIONS } from '../src/content/hardware';
import { AMBIENCE_SECONDS, CUES, renderAmbience, renderCue } from '../src/audio/synth';

const RATE = 22_050;
const peak = (b: Float32Array) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (b: Float32Array) => Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length);
/** Plus grand saut entre deux échantillons voisins : un claquement s'entend quand il dépasse celui du son lui-même. */
const jump = (b: Float32Array) => b.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - b[i - 1])) : m), 0);
/** Force d'une fréquence dans un son (algorithme de Goertzel). */
const strength = (b: Float32Array, hz: number) => {
  const c = 2 * Math.cos((2 * Math.PI * hz) / RATE);
  let [x, y] = [0, 0];
  for (const v of b) [x, y] = [v + c * x - y, x];
  return Math.sqrt(Math.max(0, x * x + y * y - c * x * y)) / b.length;
};

describe('Sons courts (lot 65)', () => {
  it.each(CUES)('%s : court, sans claquement et sans saturation', (id) => {
    const b = renderCue(id, RATE);
    expect(b.length / RATE).toBeLessThanOrEqual(2.5);
    expect(b.length / RATE).toBeGreaterThan(0.3);
    expect(b.every(Number.isFinite)).toBe(true);
    expect(Math.abs(b[0])).toBeLessThan(0.001);
    expect(Math.abs(b[b.length - 1])).toBeLessThan(0.001);
    // Deux sons et une ambiance ensemble restent sous 1.
    expect(peak(b)).toBeLessThan(0.4);
    expect(peak(b)).toBeGreaterThan(0.15);
  });

  it('six sons différents, toujours identiques à eux-mêmes', () => {
    const all = CUES.map((id) => renderCue(id, RATE));
    expect(CUES).toEqual(['alerte', 'reussite', 'sortie', 'decision', 'recherche', 'vente']);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(a.length === b.length && a.every((v, k) => v === b[k])).toBe(false)));
    expect(renderCue('vente', RATE)).toEqual(all[5]);
  });

  it('la vente, la plus fréquente, est la plus discrète ; l’alerte descend, la sortie monte', () => {
    const level = (id: (typeof CUES)[number]) => peak(renderCue(id, RATE));
    for (const id of CUES) if (id !== 'vente') expect(level('vente'), id).toBeLessThan(level(id));
    const halves = (id: (typeof CUES)[number]) => {
      const b = renderCue(id, RATE);
      const cut = Math.round(0.28 * RATE);
      return [b.slice(0, cut), b.slice(cut, cut * 2)];
    };
    const pitch = (b: Float32Array) => {
      let [best, at] = [0, 0];
      for (let n = 45; n <= 90; n++) {
        const s = strength(b, 440 * 2 ** ((n - 69) / 12));
        if (s > best) [best, at] = [s, n];
      }
      return at;
    };
    const [a1, a2] = halves('alerte').map(pitch);
    const [s1, s2] = halves('sortie').map(pitch);
    expect(a2).toBeLessThan(a1);
    expect(s2).toBeGreaterThan(s1);
  });
});

describe('Ambiances (lot 65)', () => {
  const rooms = LOCATIONS.map((l) => l.id);

  it.each(rooms)('%s : boucle de 16 s sans raccord, discrète', (id) => {
    const b = renderAmbience(id, RATE);
    expect(b.length).toBe(AMBIENCE_SECONDS * RATE);
    expect(AMBIENCE_SECONDS).toBe(16);
    expect(b.every(Number.isFinite)).toBe(true);
    // Le passage de la fin au début ne saute pas plus que l'intérieur de la boucle.
    expect(Math.abs(b[0] - b[b.length - 1])).toBeLessThanOrEqual(jump(b));
    expect(peak(b)).toBeLessThan(0.201);
    expect(rms(b)).toBeGreaterThan(0.015);
    // Même niveau au raccord qu'ailleurs : pas de trou ni de bosse à chaque tour.
    const s = RATE / 2;
    const seam = rms(Float32Array.from([...b.slice(-s), ...b.slice(0, s)]));
    expect(seam / rms(b)).toBeGreaterThan(0.6);
    expect(seam / rms(b)).toBeLessThan(1.5);
  });

  it('chaque lieu a la sienne', () => {
    const all = rooms.map((id) => renderAmbience(id, RATE));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(rms(a.map((v, k) => v - b[k]))).toBeGreaterThan(0.01)));
  });
});
