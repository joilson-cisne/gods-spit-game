import { describe, expect, it } from 'vitest';
import { mouthAt, parseSyllable, planSpeech } from '../src/audio/voice';

const fixed = () => 0.5;

describe('fala inventada', () => {
  it('separa consoante, vogal e vogal longa', () => {
    expect(parseSyllable('ba')).toEqual({ consonant: 'plosiva', vowel: 'a', long: false });
    expect(parseSyllable('Hmm')).toEqual({ consonant: 'sopro', vowel: 'u', long: false });
    expect(parseSyllable('ôô')).toEqual({ consonant: null, vowel: 'o', long: true });
    expect(parseSyllable('nhé').vowel).toBe('e');
  });

  it('cria uma sílaba por pedaço e o tempo sempre anda para frente', () => {
    const p = planSpeech('comparsa', 'ki-ki ta-ra-lá?', fixed);
    expect(p.syllables).toHaveLength(5);
    for (let i = 1; i < p.syllables.length; i++) expect(p.syllables[i].t).toBeGreaterThan(p.syllables[i - 1].t);
    expect(p.duration).toBeGreaterThan(0.4);
  });

  it('pergunta sobe no fim e frase com ponto desce', () => {
    const q = planSpeech('deus', 'ra-bu?', fixed).syllables.at(-1)!;
    expect(q.f1).toBeGreaterThan(q.f0);
    const s = planSpeech('deus', 'ra-bu.', fixed).syllables.at(-1)!;
    expect(s.f1).toBeLessThan(s.f0);
  });

  it('Deus fala mais grave e mais devagar que o comparsa', () => {
    const d = planSpeech('deus', 'ba-ba-ba', fixed);
    const c = planSpeech('comparsa', 'ba-ba-ba', fixed);
    expect(d.syllables[0].f0).toBeLessThan(c.syllables[0].f0);
    expect(d.duration).toBeGreaterThan(c.duration);
  });

  it('a boca abre durante a sílaba e fecha entre palavras', () => {
    const p = planSpeech('deus', 'ba … ba', fixed);
    const s = p.syllables[0];
    expect(mouthAt(p, s.t + s.d / 2).open).toBeGreaterThan(0.5);
    expect(mouthAt(p, s.t + s.d + 0.2).open).toBe(0);
    expect(mouthAt(p, 0.001).open).toBeLessThan(0.2); // plosiva começa fechada
  });

  it('risada desce de altura sílaba a sílaba', () => {
    const p = planSpeech('deus', 'ha-ha-ha-ha', fixed, { laugh: true });
    expect(p.syllables[3].f0).toBeLessThan(p.syllables[0].f0);
  });
});
