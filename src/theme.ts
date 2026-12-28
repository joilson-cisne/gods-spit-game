/**
 * Temas visuais. Cada tema troca os personagens (imagens geradas no Grok), o traço
 * dos obstáculos, a gota, a interface e um leve ajuste de cor do mundo.
 *
 * Para encaixar novas imagens de um tema, coloque os arquivos em public/themes/<tema>/
 * e liste-os em `poses` (personagens) ou `sprites` (obstáculos, por nome de textura).
 */
export type ThemeId = 'desenho' | 'anime';
export const THEME_IDS: ThemeId[] = ['desenho', 'anime'];

/** Poses dos personagens. As quatro primeiras existem em todo tema; as outras entram quando chegarem. */
export type Pose = 'neutro' | 'maroto' | 'rindo' | 'cuspir' | 'cochicho' | 'falando' | 'cuspindo' | 'comemorando';

export interface CastLayout {
  /** Tamanho da imagem dos personagens em pixels, com escala 1. */
  w: number;
  h: number;
  /** Boca de Deus, de onde sai a gota (pixels na imagem). */
  mouth: [number, number];
  /** Cabeça de Deus e do anjinho, para os balões de fala. */
  godHead: [number, number];
  palHead: [number, number];
  /** Escala no preâmbulo, para caber na tela de 480 de largura. */
  scale: number;
}

export interface Theme {
  id: ThemeId;
  name: string;
  /** Contorno dos desenhos feitos no código. */
  line: number;
  /** Espessura do traço (1 = normal). */
  lineK: number;
  drop: { fill: number; shade: number; light: number; line: number; shine: number; lineW: number };
  splat: { fill: number; light: number };
  ui: {
    primary: number;
    primaryText: string;
    /** Cor de texto escuro e contornos da interface. */
    ink: string;
    inkNum: number;
    panelDim: number;
    skyHigh: number;
    skyMid: number;
  };
  /** Ajuste de cor do mundo (só no WebGL). */
  grade?: { saturate: number; brightness: number };
  poses: Pose[];
  /** Imagens de obstáculos que este tema já tem (nomes de SPRITE_SLOTS). */
  sprites: string[];
  cast: CastLayout;
}

export const THEMES: Record<ThemeId, Theme> = {
  desenho: {
    id: 'desenho',
    name: 'Desenho animado',
    line: 0x2b2230,
    lineK: 1,
    drop: { fill: 0x2a8fd8, shade: 0x0f4f94, light: 0xa8e8ff, line: 0x123f6b, shine: 0xc8f2ff, lineW: 3 },
    splat: { fill: 0x3aa6ea, light: 0xc8f2ff },
    ui: { primary: 0xffd23b, primaryText: '#3a2a00', ink: '#1d3b8f', inkNum: 0x1d3b8f, panelDim: 0x0e1a3d, skyHigh: 0x1d3b8f, skyMid: 0x4a90e2 },
    poses: ['neutro', 'maroto', 'rindo', 'cuspir'],
    sprites: [],
    cast: { w: 440, h: 405, mouth: [205, 160], godHead: [200, 40], palHead: [335, 190], scale: 1 },
  },
  anime: {
    id: 'anime',
    name: 'Anime',
    line: 0x3c3a6e,
    lineK: 0.7,
    drop: { fill: 0x5fb4f2, shade: 0x2f6fc0, light: 0xe2f6ff, line: 0x2f4f9a, shine: 0xffffff, lineW: 2 },
    splat: { fill: 0x7cc6f6, light: 0xffffff },
    ui: { primary: 0xffb7d0, primaryText: '#5a2346', ink: '#4b3f8f', inkNum: 0x4b3f8f, panelDim: 0x2a2450, skyHigh: 0x6a7fdc, skyMid: 0xa9c4ff },
    grade: { saturate: -0.12, brightness: 1.05 },
    poses: ['neutro', 'maroto', 'rindo', 'cuspir'],
    sprites: [],
    cast: { w: 440, h: 376, mouth: [168, 140], godHead: [150, 20], palHead: [300, 150], scale: 0.88 },
  },
};

let current: ThemeId = 'desenho';

export function theme(): Theme {
  return THEMES[current];
}

export function setThemeId(id: ThemeId): void {
  if (THEMES[id]) current = id;
}

export const castKey = (t: ThemeId, p: Pose): string => `cast:${t}:${p}`;
export const castUrl = (t: ThemeId, p: Pose): string => `themes/${t}/cast-${p}.webp`;
export const spriteKey = (t: ThemeId, name: string): string => `sprite:${t}:${name}`;

/**
 * Onde entra cada imagem das folhas 3x3 do Grok: o arquivo public/themes/<tema>/<nome>.webp
 * substitui as texturas listadas (no mesmo tamanho). `cause` muda a frase da batida.
 * A ordem é a das folhas pedidas, da esquerda para a direita e de cima para baixo.
 */
export const SPRITE_SLOTS: Record<string, { keys: string[]; cause?: string }> = {
  // folha 1: aves e céu
  'pombo-cima': { keys: ['pombo0'] },
  'pombo-baixo': { keys: ['pombo1'] },
  gaivota: { keys: ['gaivota0', 'gaivota1'] },
  tucano: { keys: ['tucano0', 'tucano1'] },
  corvo: { keys: ['pardal0', 'pardal1'], cause: 'Bateu num corvo!' },
  aviao: { keys: ['plane'] },
  'aviao-helice': { keys: ['teco', 'teco1'] },
  balao: { keys: ['balao'] },
  nuvem: { keys: ['cloud'] },
  // folha 2: prédio e mundos
  ar: { keys: ['ar'] },
  vaso: { keys: ['vaso'] },
  senhora: { keys: ['person0'], cause: 'Bateu na senhora da janela!' },
  bigode: { keys: ['person1'], cause: 'Bateu no moço de bigode!' },
  'janela-fechada': { keys: [] },
  'pedra-musgo': { keys: ['pedra0'] },
  estalactite: { keys: ['estalactite'] },
  cristais: { keys: ['cristal'] },
  'pedra-lava': { keys: ['lava'] },
};
export const SHEET_AVES = ['pombo-cima', 'pombo-baixo', 'gaivota', 'tucano', 'corvo', 'aviao', 'aviao-helice', 'balao', 'nuvem'];
export const SHEET_MUNDO = ['ar', 'vaso', 'senhora', 'bigode', 'janela-fechada', 'pedra-musgo', 'estalactite', 'cristais', 'pedra-lava'];

/** Frase da batida trocada pelo tema atual, se houver. */
export function themeCause(tex: string): string | undefined {
  for (const slot of theme().sprites) {
    const s = SPRITE_SLOTS[slot];
    if (s?.cause && s.keys.includes(tex)) return s.cause;
  }
  return undefined;
}
