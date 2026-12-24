import { describe, expect, it } from 'vitest';
import { CYCLE_H } from '../src/config';
import { bandPos, blockedCount, cycleOf, difficultyAt, distanceMeters, rowInterval, rowKind, speedAt, zoneAt } from '../src/logic/difficulty';

describe('runner infinito', () => {
  it('a velocidade sobe sem parar e sem teto', () => {
    let prev = speedAt(0);
    for (let t = 10; t <= 600; t += 10) {
      const v = speedAt(t);
      expect(v).toBeGreaterThan(prev);
      prev = v;
    }
    expect(speedAt(600)).toBeGreaterThan(speedAt(120) * 1.5);
  });

  it('começa tranquilo e aperta depois de uns minutos', () => {
    expect(speedAt(0)).toBeLessThan(250);
    expect(speedAt(120)).toBeGreaterThan(600);
    expect(speedAt(180)).toBeGreaterThan(800);
  });

  it('as faixas se repetem em ciclo', () => {
    expect(zoneAt(10)).toBe('alto');
    expect(zoneAt(CYCLE_H * 0.5)).toBe('meio');
    expect(zoneAt(CYCLE_H * 0.9)).toBe('cidade');
    expect(zoneAt(CYCLE_H + 10)).toBe('alto');
    expect(zoneAt(CYCLE_H * 3.9)).toBe('cidade');
    expect(cycleOf(CYCLE_H * 2.5)).toBe(2);
    expect(bandPos(CYCLE_H * 2.5)).toBeCloseTo(0.5);
  });

  it('fileiras ficam mais próximas e mais cheias com a dificuldade', () => {
    expect(rowInterval(1)).toBeLessThan(rowInterval(0));
    expect(difficultyAt(0)).toBe(0);
    expect(difficultyAt(999)).toBe(1);
    const avg = (d: number) => {
      let s = 0;
      for (let i = 0; i < 100; i++) s += blockedCount(d, 3, i / 100);
      return s / 100;
    };
    expect(avg(1)).toBeGreaterThan(avg(0));
    expect(blockedCount(1, 3, 0.99)).toBeLessThan(3);
  });

  it('cada faixa tem seus obstáculos', () => {
    expect(rowKind('alto', 0)).toBe('aviao');
    expect(rowKind('meio', 0)).toBe('passaro');
    expect(rowKind('cidade', 0)).toBe('pessoa');
  });

  it('distância em metros', () => {
    expect(distanceMeters(0)).toBe(0);
    expect(distanceMeters(-50)).toBe(0);
    expect(distanceMeters(10000)).toBe(1000);
  });
});
