import { describe, expect, it } from 'vitest';
import { TARGET_RADIUS, computeScore, precision, ringFor } from '../src/logic/scoring';

describe('pontuação', () => {
  it('precisão vai de 1 no centro a 0 na borda', () => {
    expect(precision(0)).toBe(1);
    expect(precision(TARGET_RADIUS)).toBe(0);
    expect(precision(TARGET_RADIUS * 3)).toBe(0);
    expect(precision(-TARGET_RADIUS / 2)).toBeCloseTo(0.5);
  });

  it('classifica o anel', () => {
    expect(ringFor(0)).toBe('centro');
    expect(ringFor(TARGET_RADIUS * 0.4)).toBe('meio');
    expect(ringFor(TARGET_RADIUS * 0.9)).toBe('borda');
    expect(ringFor(TARGET_RADIUS * 1.5)).toBe('fora');
  });

  it('centro triplica, fora do alvo vale só o tamanho', () => {
    expect(computeScore(1.5, 0).score).toBe(4500);
    expect(computeScore(1.5, 500).score).toBe(1500);
    expect(computeScore(1, TARGET_RADIUS / 2).multiplier).toBe(2);
  });

  it('gota maior vale mais com a mesma precisão', () => {
    expect(computeScore(2, 10).score).toBeGreaterThan(computeScore(1, 10).score);
  });
});
