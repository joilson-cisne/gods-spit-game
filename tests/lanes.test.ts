import { describe, expect, it } from 'vitest';
import { GAME_W, LANES } from '../src/config';
import { LaneMover, laneAt, laneX, switchDuration } from '../src/logic/lanes';

const run = (m: LaneMover, secs: number, size = 1) => {
  for (let t = 0; t < secs; t += 1 / 60) m.update(1 / 60, size);
};

describe('lanes', () => {
  it('lanes dividem a tela por igual e o número é configurável', () => {
    expect(laneX(0, 3)).toBe(GAME_W / 6);
    expect(laneX(2, 3)).toBe((GAME_W * 5) / 6);
    expect(laneX(4, 5)).toBe((GAME_W * 9) / 10);
    expect(laneAt(laneX(1))).toBe(1);
    expect(LANES).toBeGreaterThanOrEqual(3);
  });

  it('um toque move exatamente uma lane, rápido', () => {
    const m = new LaneMover(1, 3);
    m.press(1, 1);
    run(m, 0.3);
    expect(m.lane).toBe(2);
    expect(m.x).toBeCloseTo(laneX(2, 3));
    expect(switchDuration(1)).toBeLessThan(0.15);
  });

  it('não passa da borda', () => {
    const m = new LaneMover(0, 3);
    m.press(-1, 1);
    run(m, 0.3);
    expect(m.lane).toBe(0);
  });

  it('guarda um toque feito durante a troca', () => {
    const m = new LaneMover(0, 3);
    m.press(1, 1);
    m.update(0.03, 1);
    m.press(1, 1);
    run(m, 0.5);
    expect(m.lane).toBe(2);
  });

  it('gota maior troca de lane mais devagar', () => {
    expect(switchDuration(2.5)).toBeGreaterThan(switchDuration(0.5));
  });

  it('em velocidade alta a troca fica mais curta, com limite', () => {
    expect(switchDuration(1, 900)).toBeLessThan(switchDuration(1, 300));
    expect(switchDuration(1, 99999)).toBeCloseTo(switchDuration(1, 0) * 0.55);
  });
});
