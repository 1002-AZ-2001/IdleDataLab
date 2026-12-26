import { describe, expect, it, vi } from 'vitest';
import { createRecovery } from '../src/ui/game/scene/recovery';

/** Horloge et attente à la main : `pass(ms)` fait avancer le temps et déclenche l'attente échue. */
function setup() {
  let now = 0;
  let timer: { at: number; run(): void } | null = null;
  const onChange = vi.fn();
  const r = createRecovery({
    now: () => now,
    wait: (ms, run) => {
      const mine = { at: now + ms, run };
      timer = mine;
      return () => { if (timer === mine) timer = null; };
    },
    onChange,
  });
  const pass = (ms: number) => {
    now += ms;
    if (timer && timer.at <= now) {
      const t = timer;
      timer = null;
      t.run();
    }
  };
  return { r, pass, onChange, waiting: () => timer !== null };
}

describe('reprise de la 3D', () => {
  it('contexte rendu avant 3 secondes : même scène', () => {
    const { r, pass, waiting } = setup();
    r.lost();
    expect(r.state()).toEqual({ status: 'attente', scene: 0 });
    pass(2_900);
    r.restored();
    expect(r.state()).toEqual({ status: 'ok', scene: 0 });
    expect(waiting()).toBe(false);
  });

  it('contexte pas rendu : nouvelle scène après 3 secondes', () => {
    const { r, pass } = setup();
    r.lost();
    pass(3_000);
    expect(r.state()).toEqual({ status: 'ok', scene: 1 });
  });

  it('deux signaux de perte de suite ne comptent qu’une fois', () => {
    const { r, pass } = setup();
    r.lost();
    r.lost();
    pass(3_000);
    pass(3_000);
    expect(r.state()).toEqual({ status: 'ok', scene: 1 });
  });

  it('après 3 essais ratés en une minute, on s’arrête', () => {
    const { r } = setup();
    for (let i = 1; i <= 3; i++) {
      r.failed();
      expect(r.state()).toEqual({ status: 'ok', scene: i });
    }
    r.failed();
    expect(r.state()).toEqual({ status: 'arret', scene: 3 });
    // Une fois arrêtée, un signal en retard ne relance rien.
    r.lost();
    r.restored();
    expect(r.state().status).toBe('arret');
  });

  it('des pannes espacées ne s’additionnent pas', () => {
    const { r, pass } = setup();
    for (let i = 1; i <= 8; i++) {
      r.failed();
      expect(r.state()).toEqual({ status: 'ok', scene: i });
      pass(30_000);
    }
  });

  it('« Relancer » repart de zéro avec une nouvelle scène', () => {
    const { r } = setup();
    for (let i = 0; i < 4; i++) r.failed();
    r.retry();
    expect(r.state()).toEqual({ status: 'ok', scene: 4 });
    for (let i = 0; i < 3; i++) r.failed();
    expect(r.state()).toEqual({ status: 'ok', scene: 7 });
  });

  it('fermer la scène annule l’attente et garde le même état', () => {
    const { r, pass, onChange, waiting } = setup();
    r.lost();
    onChange.mockClear();
    r.close();
    expect(waiting()).toBe(false);
    pass(10_000);
    expect(r.state().scene).toBe(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('prévient seulement quand quelque chose change', () => {
    const { r, onChange } = setup();
    const first = r.state();
    r.restored();
    expect(onChange).not.toHaveBeenCalled();
    expect(r.state()).toBe(first);
    r.lost();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
