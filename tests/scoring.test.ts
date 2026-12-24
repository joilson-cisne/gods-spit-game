import { describe, expect, it } from 'vitest';
import { SCORE, ScoreKeeper, multiplierFor } from '../src/logic/scoring';

describe('pontuação', () => {
  it('multiplicador cresce enquanto não bate, até o máximo', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(SCORE.multEverySec)).toBe(2);
    expect(multiplierFor(SCORE.multEverySec * 3 + 1)).toBe(4);
    expect(multiplierFor(9999)).toBe(SCORE.multMax);
  });

  it('distância vale pontos multiplicados', () => {
    const k = new ScoreKeeper();
    k.tick(1, 100);
    expect(k.total).toBe(100);
    k.tick(SCORE.multEverySec, 100); // sem andar, só o tempo
    expect(k.mult).toBe(2);
    k.tick(0, 150);
    expect(k.total).toBe(200);
  });

  it('gota dourada vale pontos × multiplicador', () => {
    const k = new ScoreKeeper();
    k.tick(SCORE.multEverySec * 2, 0);
    expect(k.collectGold()).toBe(SCORE.gold * 3);
    expect(k.golds).toBe(1);
  });

  it('batida zera o multiplicador', () => {
    const k = new ScoreKeeper();
    k.tick(SCORE.multEverySec * 4, 0);
    expect(k.mult).toBe(5);
    k.hit();
    expect(k.mult).toBe(1);
  });
});
