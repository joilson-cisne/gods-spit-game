import { describe, expect, it } from 'vitest';
import { GAME_W, WORLD_H } from '../src/config';
import { corridorAt, generateCity, roofCrossed } from '../src/logic/city';
import { TARGET_RADIUS } from '../src/logic/scoring';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('cidade', () => {
  it('a rua continua larga o bastante e o alvo fica dentro dela', () => {
    for (let s = 1; s < 50; s++) {
      const city = generateCity(seeded(s));
      const { left, right } = corridorAt(city.buildings, WORLD_H);
      expect(right - left).toBeGreaterThanOrEqual(160);
      expect(city.targetX).toBeGreaterThan(left);
      expect(city.targetX).toBeLessThan(right);
      expect(Math.min(city.targetX - left, right - city.targetX)).toBeGreaterThan(TARGET_RADIUS * 0.6);
    }
  });

  it('no céu não há paredes', () => {
    const city = generateCity(seeded(7));
    expect(corridorAt(city.buildings, 0)).toEqual({ left: 0, right: GAME_W });
  });

  it('detecta a gota caindo em cima de um telhado', () => {
    const city = generateCity(seeded(3));
    const b = city.buildings[0];
    expect(roofCrossed(city.buildings, b.x + b.w / 2, b.roofY - 5, b.roofY + 5)).toBe(b);
    expect(roofCrossed(city.buildings, b.x + b.w / 2, b.roofY + 5, b.roofY + 10)).toBeUndefined();
  });
});
