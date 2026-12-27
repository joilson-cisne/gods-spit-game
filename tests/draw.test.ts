import { describe, expect, it } from 'vitest';
import { blob, pathPoints } from '../src/art/draw';

describe('caminhos da arte', () => {
  it('lê M, L, Q, C e Z, absolutos e relativos', () => {
    const p = pathPoints('M0 0 L10 0 Q10 10 0 10 Z M20 20 l5 0 c0 5 5 5 5 0', 4);
    expect(p).toHaveLength(2);
    expect(p[0][0]).toEqual({ x: 0, y: 0 });
    expect(p[0][1]).toEqual({ x: 10, y: 0 });
    expect(p[0].at(-1)).toEqual({ x: 0, y: 10 });
    expect(p[1][1]).toEqual({ x: 25, y: 20 });
    expect(p[1].at(-1)!.x).toBeCloseTo(30);
  });
  it('bolha irregular fica perto do raio pedido', () => {
    for (const q of blob(0, 0, 20, 10, 7)) {
      expect(Math.abs(q.x)).toBeLessThanOrEqual(20.5);
      expect(Math.abs(q.y)).toBeLessThanOrEqual(10.5);
    }
  });
});
