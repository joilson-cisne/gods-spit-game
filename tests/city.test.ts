import { describe, expect, it } from 'vitest';
import { WINDOW_STEP, facadeColor, gridRowAtOrBelow, gridRowsBetween } from '../src/logic/city';

describe('grade de janelas', () => {
  it('fileiras alinhadas na mesma grade', () => {
    expect(gridRowAtOrBelow(1)).toBe(WINDOW_STEP);
    expect(gridRowAtOrBelow(WINDOW_STEP * 3)).toBe(WINDOW_STEP * 3);
    const rows = gridRowsBetween(100, 1000);
    expect(rows[0]).toBe(WINDOW_STEP);
    expect(rows.every((y) => y % WINDOW_STEP === 0)).toBe(true);
  });

  it('a mesma lane e o mesmo pedaço sempre têm a mesma cor', () => {
    expect(facadeColor(4, 1)).toBe(facadeColor(4, 1));
  });
});
