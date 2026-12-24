import { describe, expect, it } from 'vitest';
import { CYCLE_H, LANES } from '../src/config';
import { WINDOW_STEP, cityStartY, generateCitySegment, gridRowAtOrBelow, hasWindow, windowRows } from '../src/logic/city';
import { zoneAt } from '../src/logic/difficulty';
import { laneX } from '../src/logic/lanes';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('cidade', () => {
  it('cada ciclo tem um trecho de cidade dentro da faixa da cidade', () => {
    for (const c of [0, 1, 5]) {
      const seg = generateCitySegment(c, seeded(c + 1));
      expect(seg.buildings).toHaveLength(LANES);
      expect(zoneAt(seg.startY + 1)).toBe('cidade');
      expect(seg.endY).toBe((c + 1) * CYCLE_H);
      expect(seg.startY).toBe(cityStartY(c));
      for (const b of seg.buildings) {
        expect(b.x + b.w / 2).toBeCloseTo(laneX(b.lane));
        expect(b.roofY).toBeGreaterThanOrEqual(seg.startY);
        const rows = windowRows(b);
        expect(rows.length).toBeGreaterThan(5);
        expect(rows[0]).toBeGreaterThan(b.roofY);
        expect(rows[rows.length - 1]).toBeLessThan(b.bottomY);
      }
    }
  });

  it('janelas de prédios diferentes ficam na mesma grade', () => {
    const seg = generateCitySegment(2, seeded(9));
    const a = windowRows(seg.buildings[0]);
    const b = windowRows(seg.buildings[1]);
    expect(a.filter((y) => b.includes(y)).length).toBeGreaterThan(5);
    expect(a[1] - a[0]).toBe(WINDOW_STEP);
    expect(gridRowAtOrBelow(a[3] - 30)).toBe(a[3]);
    expect(hasWindow(seg, 0, a[3])).toBe(true);
    expect(hasWindow(seg, 0, a[3] + 10)).toBe(false);
    expect(hasWindow(seg, 0, seg.startY - 500)).toBe(false);
  });
});
