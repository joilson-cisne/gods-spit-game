import { describe, expect, it } from 'vitest';
import { WORLD_H } from '../src/config';
import { altitudeMeters, fallSpeed, obstacleInterval, obstacleKind, zoneAt } from '../src/logic/difficulty';

describe('dificuldade', () => {
  it('obstáculos ficam mais frequentes ao longo da queda', () => {
    expect(obstacleInterval(1)).toBeLessThan(obstacleInterval(0.5));
    expect(obstacleInterval(0.5)).toBeLessThan(obstacleInterval(0));
  });

  it('faixas de altitude na ordem certa', () => {
    expect(zoneAt(0)).toBe('alto');
    expect(zoneAt(0.5)).toBe('meio');
    expect(zoneAt(0.9)).toBe('cidade');
    expect(obstacleKind(0.1, 0)).toBe('aviao');
    expect(obstacleKind(0.5, 0)).toBe('passaro');
    expect(obstacleKind(0.9, 0)).toBe('pessoa');
  });

  it('a queda dura entre 1 e 2 minutos', () => {
    let y = 0;
    let t = 0;
    const dt = 1 / 60;
    while (y < WORLD_H) {
      y += fallSpeed(y / WORLD_H) * dt;
      t += dt;
    }
    expect(t).toBeGreaterThan(60);
    expect(t).toBeLessThan(120);
  });

  it('altitude vai do máximo a zero', () => {
    expect(altitudeMeters(0)).toBe(3000);
    expect(altitudeMeters(WORLD_H)).toBe(0);
  });
});
