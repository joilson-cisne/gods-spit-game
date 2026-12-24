import { describe, expect, it } from 'vitest';
import { WORLD_H } from '../src/config';
import { PHYS, knock, stepFall } from '../src/logic/physics';

describe('física da queda', () => {
  it('acelera até a velocidade máxima', () => {
    let v = PHYS.startSpeed;
    for (let i = 0; i < 60 * 120; i++) v = stepFall(v, 1 / 60);
    expect(v).toBe(PHYS.terminal);
    expect(stepFall(PHYS.startSpeed, 1)).toBeGreaterThan(PHYS.startSpeed);
  });

  it('nuvem freia, mas não abaixo do mínimo', () => {
    expect(stepFall(400, 0.1, true)).toBeLessThan(stepFall(400, 0.1, false));
    expect(stepFall(PHYS.minSpeed, 1, true)).toBe(PHYS.minSpeed);
  });

  it('batida dá um tranco', () => {
    expect(knock(500)).toBeLessThan(500);
    expect(knock(PHYS.minSpeed)).toBe(PHYS.minSpeed);
  });

  it('a queda sem nuvens dura entre 50 s e 2 min', () => {
    let y = 0;
    let v = PHYS.startSpeed;
    let t = 0;
    while (y < WORLD_H) {
      v = stepFall(v, 1 / 60);
      y += v / 60;
      t += 1 / 60;
    }
    expect(t).toBeGreaterThan(50);
    expect(t).toBeLessThan(120);
  });
});
