import { describe, expect, it } from 'vitest';
import { DROP, absorb, applyHit, evaporate, isDry, radiusFor } from '../src/logic/drop';

describe('tamanho da gota', () => {
  it('encolhe ao bater e não fica negativa', () => {
    expect(applyHit(1)).toBeCloseTo(1 - DROP.hitDamage);
    expect(applyHit(0.1)).toBe(0);
    expect(isDry(applyHit(0.1))).toBe(true);
  });

  it('cresce dentro da nuvem até o máximo e gasta a água da nuvem', () => {
    const r = absorb(1, 0.5, 0.1);
    expect(r.size).toBeCloseTo(1 + DROP.cloudGainPerSec * 0.1);
    expect(r.water).toBeCloseTo(0.5 - DROP.cloudGainPerSec * 0.1);
    const cheia = absorb(DROP.maxSize - 0.01, 1, 1);
    expect(cheia.size).toBeCloseTo(DROP.maxSize);
    expect(cheia.water).toBeCloseTo(0.99);
    const seca = absorb(1, 0, 1);
    expect(seca.size).toBe(1);
  });

  it('evapora devagar, e mais rápido quanto maior a velocidade', () => {
    expect(evaporate(1, 10)).toBeCloseTo(1 - DROP.evaporationPerSec * 10);
    expect(evaporate(1, 10, 3)).toBeLessThan(evaporate(1, 10, 1));
  });

  it('gota maior tem raio maior', () => {
    expect(radiusFor(2)).toBeGreaterThan(radiusFor(1));
    expect(radiusFor(99)).toBe(radiusFor(DROP.maxSize));
  });
});
