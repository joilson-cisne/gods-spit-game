import { describe, expect, it } from 'vitest';
import { SHEET_AVES, SHEET_MUNDO, SPRITE_SLOTS, THEMES, THEME_IDS, castUrl } from '../src/theme';

// arquivos que existem em public/ (o Vite lista sem precisar do fs do Node)
const FILES = Object.keys(import.meta.glob('../public/themes/*/*.webp')).map((f) => f.replace('../public/', ''));

describe('temas', () => {
  it('cada tema tem as quatro poses básicas em arquivo', () => {
    for (const id of THEME_IDS) {
      for (const p of ['neutro', 'maroto', 'rindo', 'cuspir'] as const) {
        expect(THEMES[id].poses).toContain(p);
        expect(FILES).toContain(castUrl(id, p));
      }
    }
  });
  it('cada imagem de obstáculo listada no tema existe', () => {
    for (const id of THEME_IDS) for (const n of THEMES[id].sprites) expect(FILES).toContain(`themes/${id}/${n}.webp`);
  });
  it('as folhas 3x3 têm 9 encaixes conhecidos', () => {
    for (const sheet of [SHEET_AVES, SHEET_MUNDO]) {
      expect(sheet).toHaveLength(9);
      for (const n of sheet) expect(SPRITE_SLOTS[n]).toBeDefined();
    }
  });
  it('a boca e as cabeças ficam dentro da imagem', () => {
    for (const id of THEME_IDS) {
      const c = THEMES[id].cast;
      for (const [x, y] of [c.mouth, c.godHead, c.palHead]) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(c.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(c.h);
      }
    }
  });
});
