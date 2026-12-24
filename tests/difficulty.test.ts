import { describe, expect, it } from 'vitest';
import { WORLD_H } from '../src/config';
import { altitudeMeters, blockedCount, rowInterval, rowKind, zoneAt } from '../src/logic/difficulty';

describe('dificuldade', () => {
  it('fileiras ficam mais próximas e mais cheias ao longo da queda', () => {
    expect(rowInterval(1)).toBeLessThan(rowInterval(0));
    const avg = (p: number) => {
      let s = 0;
      for (let i = 0; i < 100; i++) s += blockedCount(p, 3, i / 100);
      return s / 100;
    };
    expect(avg(1)).toBeGreaterThan(avg(0));
    expect(blockedCount(1, 3, 0.99)).toBeLessThan(3);
  });

  it('faixas de altitude na ordem certa', () => {
    expect(zoneAt(0)).toBe('alto');
    expect(zoneAt(0.5)).toBe('meio');
    expect(zoneAt(0.9)).toBe('cidade');
    expect(rowKind(0.1, 0)).toBe('aviao');
    expect(rowKind(0.5, 0)).toBe('passaro');
    expect(rowKind(0.9, 0)).toBe('pessoa');
  });

  it('altitude vai do máximo a zero', () => {
    expect(altitudeMeters(0)).toBe(3000);
    expect(altitudeMeters(WORLD_H)).toBe(0);
  });
});
