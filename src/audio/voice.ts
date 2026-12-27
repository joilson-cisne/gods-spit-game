/**
 * Fala inventada (sem idioma), no estilo das vozes de Animal Crossing e
 * Banjo-Kazooie: um texto de sílabas sem sentido vira um roteiro de sílabas com
 * vogal, consoante, altura e duração. O mesmo roteiro toca o som e mexe a boca,
 * então a boca e a voz ficam sincronizadas.
 *
 * Regras (da pesquisa):
 * - cada personagem tem uma altura base fixa (voz grave de Deus, aguda do comparsa);
 * - a altura desliza um pouco a cada palavra (entonação), com vibrato leve;
 * - pontuação muda a melodia: "?" sobe no fim, "!" sobe e fica mais forte,
 *   "." desce, "..." e "," fazem pausa;
 * - a vogal de cada sílaba define o formato da boca e o timbre (formantes).
 */
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';
export type Consonant = 'plosiva' | 'nasal' | 'fricativa' | 'sopro' | 'liquida' | null;

export interface Syllable {
  /** Início, em segundos, desde o começo da fala. */
  t: number;
  /** Duração em segundos. */
  d: number;
  vowel: Vowel;
  consonant: Consonant;
  /** Frequência base no início e no fim da sílaba (Hz). */
  f0: number;
  f1: number;
  /** Volume relativo (1 = normal). */
  amp: number;
  /** Quanto a boca abre (0 a 1) e se fica redonda (o, u). */
  open: number;
  round: boolean;
}

export interface SpeechPlan {
  voice: VoiceId;
  syllables: Syllable[];
  duration: number;
  laugh: boolean;
}

export type VoiceId = 'deus' | 'comparsa';

export interface VoiceProfile {
  /** Altura base (Hz). */
  base: number;
  /** Duração típica de uma sílaba (s). */
  syllable: number;
  /** Multiplica os formantes: cabeça menor, formantes mais altos. */
  formantScale: number;
  /** Variação de altura entre palavras, em semitons. */
  spread: number;
}

export const VOICES: Record<VoiceId, VoiceProfile> = {
  deus: { base: 96, syllable: 0.16, formantScale: 0.9, spread: 3 },
  comparsa: { base: 255, syllable: 0.105, formantScale: 1.22, spread: 5 },
};

/** Formantes (Hz) de cada vogal: F1, F2, F3. */
export const FORMANTS: Record<Vowel, [number, number, number]> = {
  a: [800, 1200, 2500],
  e: [450, 1900, 2600],
  i: [300, 2300, 3000],
  o: [470, 850, 2800],
  u: [330, 700, 2500],
};

const MOUTH: Record<Vowel, { open: number; round: boolean }> = {
  a: { open: 1, round: false },
  e: { open: 0.65, round: false },
  i: { open: 0.4, round: false },
  o: { open: 0.8, round: true },
  u: { open: 0.45, round: true },
};

const ACCENTS: Record<string, string> = { á: 'a', à: 'a', â: 'a', ã: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', õ: 'o', ú: 'u' };

function semis(f: number, s: number): number {
  return f * Math.pow(2, s / 12);
}

function classify(cons: string): Consonant {
  if (!cons) return null;
  const c = cons[0];
  if ('pbtdkgcq'.includes(c)) return 'plosiva';
  if ('mn'.includes(c)) return 'nasal';
  if ('sfvzxj'.includes(c) || cons.startsWith('ch')) return 'fricativa';
  if (c === 'h') return 'sopro';
  if ('lr'.includes(c)) return 'liquida';
  return null;
}

/** Separa uma sílaba escrita em consoante inicial, vogal e se é longa (vogal repetida). */
export function parseSyllable(raw: string): { consonant: Consonant; vowel: Vowel; long: boolean } {
  const s = [...raw.toLowerCase()].map((ch) => ACCENTS[ch] ?? ch).join('');
  const m = s.match(/^([^aeiou]*)([aeiou])(\2*)/);
  if (!m) return { consonant: classify(s), vowel: 'u', long: false };
  return { consonant: classify(m[1]), vowel: m[2] as Vowel, long: m[3].length > 0 };
}

/**
 * Transforma uma fala como "Psst! ô-ê, ki-ki ta-ra-lá?" em sílabas com tempo,
 * altura e formato de boca. rnd permite testes repetíveis.
 */
export function planSpeech(voice: VoiceId, text: string, rnd: () => number = Math.random, opts: { laugh?: boolean } = {}): SpeechPlan {
  const v = VOICES[voice];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const out: Syllable[] = [];
  let t = 0;
  let wordPitch = 0;
  words.forEach((word, wi) => {
    const punct = (word.match(/[?!.,…]+$/) ?? [''])[0];
    const body = word.slice(0, word.length - punct.length);
    const parts = body.split('-').filter(Boolean);
    // entonação: cada palavra pula para uma nova altura, com uma leve descida ao longo da frase
    wordPitch = (rnd() - 0.4) * v.spread - wi * 0.25;
    if (opts.laugh) wordPitch = 2 - wi * 0.3;
    parts.forEach((p, si) => {
      const { consonant, vowel, long } = parseSyllable(p);
      const last = si === parts.length - 1;
      let d = v.syllable * (0.85 + rnd() * 0.3) * (long ? 1.9 : 1);
      if (last && punct) d *= 1.35;
      let startSemi = wordPitch + (rnd() - 0.5) * 1.2;
      let endSemi = startSemi - 0.5;
      let amp = 1;
      if (opts.laugh) {
        startSemi = wordPitch + 4 - si * 1.6;
        endSemi = startSemi - 2;
        d = v.syllable * 0.85;
      }
      if (last && punct.includes('?')) endSemi = startSemi + 6;
      if (last && punct.includes('!')) {
        startSemi += 3;
        endSemi = startSemi - 1;
        amp = 1.25;
      }
      if (last && (punct.includes('.') || punct.includes('…')) && !punct.includes('?')) endSemi = startSemi - 4;
      const mouth = MOUTH[vowel];
      out.push({
        t,
        d,
        vowel,
        consonant,
        f0: semis(v.base, startSemi),
        f1: semis(v.base, endSemi),
        amp,
        open: mouth.open,
        round: mouth.round,
      });
      t += d + (opts.laugh ? v.syllable * 0.12 : 0.012);
    });
    // pausas entre palavras e na pontuação
    if (punct.includes('…') || punct.includes('...')) t += 0.38;
    else if (punct.includes(',')) t += 0.16;
    else if (punct) t += 0.1;
    else t += v.syllable * 0.35;
  });
  const lastSyl = out[out.length - 1];
  return { voice, syllables: out, duration: lastSyl ? lastSyl.t + lastSyl.d : 0, laugh: !!opts.laugh };
}

/** Quanto a boca está aberta no instante t (segundos desde o começo da fala). */
export function mouthAt(plan: SpeechPlan, t: number): { open: number; round: boolean } {
  for (const s of plan.syllables) {
    if (t < s.t) break;
    if (t <= s.t + s.d) {
      const k = (t - s.t) / s.d;
      // consoante no começo: nasal e plosiva começam de boca fechada
      const closedStart = s.consonant === 'nasal' || s.consonant === 'plosiva' ? 0.22 : 0.08;
      const env = k < closedStart ? k / closedStart : k > 0.8 ? (1 - k) / 0.2 : 1;
      return { open: s.open * Math.max(0, Math.min(1, env)) * Math.min(1.2, s.amp), round: s.round };
    }
  }
  return { open: 0, round: false };
}
