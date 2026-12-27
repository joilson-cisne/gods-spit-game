import { describe, expect, it } from 'vitest';
import { blockedCount, difficultyAt, distanceMeters, rowInterval, speedAt } from '../src/logic/difficulty';

describe('velocidade e dificuldade', () => {
  it('a velocidade sobe sem parar e sem teto', () => {
    let prev = speedAt(0);
    for (let t = 10; t <= 600; t += 10) {
      const v = speedAt(t);
      expect(v).toBeGreaterThan(prev);
      prev = v;
    }
  });

  it('começa tranquilo e aperta em uns 2 minutos', () => {
    expect(speedAt(0)).toBeLessThan(260);
    expect(speedAt(120)).toBeGreaterThan(650);
  });

  it('fileiras ficam mais próximas e mais cheias, nunca fecham todas as lanes', () => {
    expect(rowInterval(1)).toBeLessThan(rowInterval(0));
    expect(difficultyAt(0)).toBe(0);
    expect(difficultyAt(999)).toBe(1);
    expect(blockedCount(1, 3, 0.99)).toBeLessThan(3);
    expect(blockedCount(0, 3, 0)).toBeGreaterThanOrEqual(1);
  });

  it('distância em metros', () => {
    expect(distanceMeters(-50)).toBe(0);
    expect(distanceMeters(10000)).toBe(1000);
  });
});
