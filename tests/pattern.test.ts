import { describe, expect, it } from 'vitest';
import { rowInterval, speedAt } from '../src/logic/difficulty';
import { switchDuration } from '../src/logic/lanes';
import { makeRow, reachable, switchesAllowed } from '../src/logic/pattern';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('fileiras de obstáculos', () => {
  it('nunca bloqueiam todas as lanes e sempre dá para passar', () => {
    for (const lanes of [3, 4, 5]) {
      const rnd = seeded(lanes * 7);
      let prevFree = Array.from({ length: lanes }, (_, i) => i);
      for (let i = 0; i < 400; i++) {
        const p = i / 400;
        const interval = rowInterval(p);
        const sw = switchDuration(2.5, speedAt(p * 300));
        const row = makeRow(p, lanes, rnd, prevFree, interval, sw);
        expect(row.free.length).toBeGreaterThan(0);
        expect(row.blocked.length).toBeGreaterThan(0);
        expect(row.blocked.length + row.free.length).toBe(lanes);
        expect(reachable(prevFree, row.free, interval, sw)).toBe(true);
        prevFree = row.free;
      }
    }
  });

  it('mesmo bem rápido cabe ao menos uma troca de lane entre fileiras', () => {
    expect(switchesAllowed(rowInterval(1), switchDuration(2.5, speedAt(600)))).toBeGreaterThanOrEqual(1);
  });
});
