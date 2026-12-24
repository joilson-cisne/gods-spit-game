import { describe, expect, it } from 'vitest';
import { computeScore, ringFor } from '../src/logic/scoring';

describe('pontuação', () => {
  it('classifica pela distância em lanes', () => {
    expect(ringFor(0)).toBe('centro');
    expect(ringFor(-1)).toBe('vizinha');
    expect(ringFor(2)).toBe('fora');
  });

  it('lane do alvo triplica, vizinha vale 1,5, fora vale só o tamanho', () => {
    expect(computeScore(1.5, 0).score).toBe(4500);
    expect(computeScore(1.5, 1).score).toBe(2250);
    expect(computeScore(1.5, 2).score).toBe(1500);
  });

  it('gota maior vale mais', () => {
    expect(computeScore(2, 0).score).toBeGreaterThan(computeScore(1, 0).score);
  });
});
