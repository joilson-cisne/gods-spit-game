import { describe, expect, it } from 'vitest';
import { LANES, WORLD_H } from '../src/config';
import { WINDOW_STEP, generateCity, gridRowAtOrBelow, hasWindow, windowRows } from '../src/logic/city';
import { laneX } from '../src/logic/lanes';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('cidade', () => {
  it('um prédio por lane, com janelas centralizadas na lane', () => {
    const city = generateCity(seeded(5));
    expect(city.buildings).toHaveLength(LANES);
    for (const b of city.buildings) {
      expect(b.x + b.w / 2).toBeCloseTo(laneX(b.lane));
      const rows = windowRows(b);
      expect(rows.length).toBeGreaterThan(10);
      expect(rows[0]).toBeGreaterThan(b.roofY);
      expect(rows[rows.length - 1]).toBeLessThan(WORLD_H);
      expect(rows[1] - rows[0]).toBe(WINDOW_STEP);
    }
  });

  it('alvo é uma lane válida', () => {
    for (let s = 1; s < 30; s++) {
      const t = generateCity(seeded(s)).targetLane;
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(LANES);
    }
  });

  it('janelas de prédios diferentes ficam alinhadas na mesma grade', () => {
    const city = generateCity(seeded(9));
    const a = windowRows(city.buildings[0]);
    const b = windowRows(city.buildings[1]);
    const common = a.filter((y) => b.includes(y));
    expect(common.length).toBeGreaterThan(10);
    const y = gridRowAtOrBelow(a[3] - 30);
    expect(y).toBe(a[3]);
    expect(hasWindow(city, 0, a[3])).toBe(true);
    expect(hasWindow(city, 0, a[3] + 10)).toBe(false);
    expect(hasWindow(city, 0, 100)).toBe(false);
  });
});
