import type Phaser from 'phaser';
import { theme } from '../theme';
import { setInk, blob, fillPath, glow, ink, inkEllipse, pathPoints, strokePath, type Pt } from './draw';

/**
 * Segunda leva de arte, com traço: contorno escuro, sombra e brilho.
 * Substitui as texturas simples de mesmo nome e cria as variações de obstáculos.
 */
let LINE = 0x2b2230;

function gen(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, key: string, w: number, h: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  g.generateTexture(key, w, h);
  g.clear();
}

/** Variações de cada obstáculo: o jogo sorteia uma textura da lista. */
export const VARIANTS = {
  passaroCeu: ['gaivota', 'tucano', 'arara', 'pardal'],
  passaroPredio: ['pombo', 'pardal', 'periquito'],
  passaroCidade: ['pombo', 'pardal', 'periquito', 'gaivota'],
  morcego: ['morcego', 'morcegoMarrom'],
  aviao: ['plane', 'teco'],
  pedra: ['pedra0', 'pedra1', 'pedra2', 'arenito', 'fossil', 'osso'],
  estalactite: ['estalactite', 'estalactiteGelo', 'cristal'],
  lava: ['lava', 'obsidiana'],
  ar: ['ar', 'vaso', 'parabolica'],
  balao: ['balao', 'balaoAzul', 'balaoVerde', 'pipa'],
  pessoa: ['person0', 'person1', 'person2'],
} as const;

/** Nome que aparece na tela quando a gota bate numa textura específica. */
export const TEXTURE_CAUSE: Record<string, string> = {
  gaivota: 'Bateu numa gaivota!',
  tucano: 'Bateu num tucano!',
  arara: 'Bateu numa arara!',
  pardal: 'Bateu num pardal!',
  pombo: 'Bateu num pombo!',
  periquito: 'Bateu num periquito!',
  teco: 'Bateu num teco-teco!',
  arenito: 'Bateu numa pedra!',
  fossil: 'Bateu num fóssil!',
  osso: 'Bateu num osso enterrado!',
  estalactiteGelo: 'Bateu numa estalactite!',
  cristal: 'Bateu num cristal!',
  obsidiana: 'Bateu numa obsidiana!',
  vaso: 'Bateu num vaso de planta!',
  parabolica: 'Bateu numa antena!',
  pipa: 'Enroscou numa pipa!',
};

export function makeArtTextures(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const T = theme();
  LINE = T.line;
  setInk(T.line, T.lineK);
  const D = T.drop;

  // ---------- gota ----------
  const dropPath = 'M32 4 C40 18 60 28 60 46 C60 62 47 72 32 72 C17 72 4 62 4 46 C4 28 24 18 32 4 Z';
  // borda branca por fora: a gota azul não some nas janelas azuis nem no céu
  strokePath(g, dropPath, D.lineW + 6, 0xffffff, 0.95, true);
  fillPath(g, dropPath, D.fill);
  glow(g, 36, 54, 26, 20, D.shade, 0.55, 7); // sombra embaixo
  glow(g, 25, 38, 20, 24, D.light, 0.7, 7); // luz em cima
  strokePath(g, dropPath, D.lineW, D.line, 1, true);
  strokePath(g, 'M50 52 Q48 64 36 68', 2.5, D.shine, 0.85);
  g.fillStyle(0xffffff, 0.92);
  g.fillEllipse(21, 40, 9, 17);
  g.fillCircle(27, 26, 3);
  g.fillStyle(0xffffff, 0.55);
  g.fillCircle(44, 60, 3);
  gen(scene, g, 'drop', 64, 76);

  // gotinha que se solta
  const small = 'M7 1 C9 5 13 8 13 11 C13 15 10 17 7 17 C4 17 1 15 1 11 C1 8 5 5 7 1 Z';
  fillPath(g, small, 0x48aef0);
  strokePath(g, small, 1.5, 0x123f6b, 1, true);
  g.fillStyle(0xffffff, 0.9);
  g.fillEllipse(5, 10, 3, 5);
  gen(scene, g, 'droplet', 14, 18);

  // respingo que gruda na tela no fim
  const cx = 220;
  const cy = 200;
  g.fillStyle(0x3aa6ea, 0.92);
  g.fillPoints(blob(cx, cy, 150, 135, 3, 16, 0.3), true);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.2;
    const d = 150 + (i % 4) * 28;
    const r = 10 + ((i * 7) % 5) * 5;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.9;
    g.fillCircle(x, y, r);
    g.fillTriangle(cx + Math.cos(a - 0.08) * 120, cy + Math.sin(a - 0.08) * 108, cx + Math.cos(a + 0.08) * 120, cy + Math.sin(a + 0.08) * 108, x, y);
  }
  glow(g, cx + 30, cy + 40, 120, 100, 0x0f4f94, 0.4, 8);
  glow(g, cx - 50, cy - 50, 80, 60, 0xc8f2ff, 0.55, 8);
  g.fillStyle(0xffffff, 0.8);
  g.fillEllipse(cx - 70, cy - 60, 40, 22);
  g.fillCircle(cx - 30, cy - 85, 9);
  g.fillCircle(cx + 90, cy + 70, 6);
  gen(scene, g, 'splat', 440, 420);

  // ---------- nuvem ----------
  const puffs: [number, number, number][] = [
    [44, 58, 28],
    [80, 42, 36],
    [118, 50, 30],
    [140, 64, 22],
    [28, 70, 18],
  ];
  g.fillStyle(0xaec4dc, 1);
  for (const [x, y, r] of puffs) g.fillCircle(x, y, r + 3);
  g.fillRoundedRect(14, 56, 144, 31, 15);
  g.fillStyle(0xe2ecf7, 1);
  for (const [x, y, r] of puffs) g.fillCircle(x, y, r);
  g.fillRoundedRect(17, 58, 138, 26, 13);
  g.fillStyle(0xffffff, 1);
  for (const [x, y, r] of puffs) g.fillCircle(x - 3, y - 4, r * 0.82);
  gen(scene, g, 'cloud', 170, 92);

  // ---------- aviões ----------
  ink(g, 'M14 4 L30 22 L8 22 Z', 0x9aa7b5, LINE, 2.5);
  ink(g, 'M6 20 Q4 30 10 38 L104 38 Q120 34 118 28 Q114 20 100 19 Z', 0xf1f4f8, LINE, 2.5);
  fillPath(g, 'M8 28 L112 28 L111 32 L9 32 Z', 0xd64545);
  ink(g, 'M50 32 L84 32 L62 52 L52 52 Z', 0x8593a3, LINE, 2.5);
  g.fillStyle(0x3a6ea5, 1);
  for (let i = 0; i < 6; i++) g.fillRoundedRect(38 + i * 10, 22, 5, 5, 2);
  ink(g, 'M102 21 Q112 22 115 28 L102 28 Z', 0x2f5f95, LINE, 2);
  g.fillStyle(0xffffff, 0.7);
  g.fillRect(14, 23, 80, 2);
  gen(scene, g, 'plane', 120, 54);

  for (const [key, blade] of [
    ['teco', 0],
    ['teco1', 1],
  ] as const) {
    ink(g, 'M10 10 L24 26 L6 26 Z', 0xd64545, LINE, 2.5);
    ink(g, 'M6 24 Q4 34 14 38 L76 38 Q86 36 86 30 Q84 22 72 22 L18 22 Z', 0xffcf33, LINE, 2.5);
    ink(g, 'M34 30 L66 30 L60 50 L40 50 Z', 0xe8a91c, LINE, 2.5);
    ink(g, 'M48 22 Q54 10 64 14 L66 22 Z', 0x9fd3f5, LINE, 2);
    inkEllipse(g, 88, 30, 6, 10, 0x666666, LINE, 2);
    g.fillStyle(0x444444, 0.75);
    if (blade === 0) g.fillRoundedRect(90, 10, 5, 40, 2);
    else g.fillEllipse(92, 30, 6, 44);
    gen(scene, g, key, 100, 56);
  }

  // ---------- pássaros (contorno branco por fora para aparecer em qualquer fundo) ----------
  type BirdLook = { body: number; belly: number; wing: number; tip?: number; beak: number; beakLen: number; eye?: number; neck?: number; crest?: number; band?: number };
  const birds: Record<string, BirdLook> = {
    pardal: { body: 0xc9874a, belly: 0xf1d9b5, wing: 0x8b5a2b, beak: 0xf2b23b, beakLen: 9 },
    gaivota: { body: 0xffffff, belly: 0xffffff, wing: 0xb8c2cc, tip: 0x2b2b2b, beak: 0xffc83b, beakLen: 11 },
    tucano: { body: 0x222428, belly: 0xfff3c4, wing: 0x2c2f36, beak: 0xff8a1e, beakLen: 20 },
    pombo: { body: 0x8e95a3, belly: 0xa9b0bc, wing: 0x6f7684, beak: 0x6b5d50, beakLen: 7, eye: 0xff8a1e, neck: 0x4fa37e },
    arara: { body: 0xe0322b, belly: 0xe0322b, wing: 0x2b6fd6, band: 0xffd23b, beak: 0xf2f2f2, beakLen: 12 },
    periquito: { body: 0x5cc94a, belly: 0xb8f06a, wing: 0x2e8b3a, beak: 0xff9a3b, beakLen: 8, crest: 0xfff06a },
  };
  for (const [name, b] of Object.entries(birds)) {
    for (const frame of [0, 1]) {
      const wing = frame === 0 ? 'M18 22 Q14 4 30 0 Q32 12 30 22 Z' : 'M18 22 Q14 40 32 42 Q32 30 30 22 Z';
      const tail = 'M10 22 L0 16 L2 26 L0 32 L12 28 Z';
      const body = 'M8 24 Q10 14 26 14 Q38 14 42 22 Q40 32 26 33 Q12 33 8 24 Z';
      const beakPath = `M48 18 L${48 + b.beakLen} 21 L48 25 Z`;
      // halo branco
      for (const p of [tail, body, wing, beakPath]) strokePath(g, p, 7, 0xffffff, 1, true);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(42, 18, 12);
      ink(g, tail, b.wing, LINE, 2);
      ink(g, body, b.body, LINE, 2);
      fillPath(g, 'M14 26 Q24 33 38 27 Q32 32 24 32 Q16 31 14 26 Z', b.belly);
      if (b.neck) {
        g.fillStyle(b.neck, 1);
        g.fillEllipse(38, 22, 10, 8);
      }
      inkEllipse(g, 42, 18, 16, 15, b.body, LINE, 2);
      if (b.belly !== b.body) {
        g.fillStyle(b.belly, 1);
        g.fillEllipse(45, 22, 8, 6);
      }
      if (b.crest) ink(g, 'M38 10 Q40 2 46 4 Q42 6 42 11 Z', b.crest, LINE, 1.5);
      ink(g, beakPath, b.beak, LINE, 2);
      if (name === 'tucano') fillPath(g, `M${44 + b.beakLen} 19.5 L${48 + b.beakLen} 21 L${44 + b.beakLen} 22.5 Z`, 0x222222);
      ink(g, wing, b.wing, LINE, 2);
      if (b.tip) fillPath(g, frame === 0 ? 'M22 4 Q26 0 30 0 Q30 6 28 8 Z' : 'M24 38 Q28 42 32 42 Q31 36 29 35 Z', b.tip);
      if (b.band) fillPath(g, frame === 0 ? 'M19 18 Q20 12 30 12 L30 16 Q22 16 19 18 Z' : 'M19 26 Q20 32 30 32 L30 28 Q22 28 19 26 Z', b.band);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(44, 16, 3.5);
      g.fillStyle(b.eye ?? 0x1b1b1b, 1);
      g.fillCircle(45, 16, 2.2);
      g.fillStyle(0x111111, 1);
      g.fillCircle(45.3, 16, 1.1);
      gen(scene, g, `${name}${frame}`, 72, 46);
    }
  }

  // ---------- morcegos ----------
  for (const [name, color, dark] of [
    ['morcego', 0x6a4c93, 0x3f2a5c],
    ['morcegoMarrom', 0x7a5236, 0x4a2f1b],
  ] as const) {
    for (const frame of [0, 1]) {
      const wings = frame === 0 ? 'M30 20 Q20 2 2 6 Q8 12 6 18 Q14 16 16 22 Q22 18 30 22 Q38 18 44 22 Q46 16 54 18 Q52 12 58 6 Q40 2 30 20 Z' : 'M30 20 Q20 34 2 30 Q8 26 6 22 Q14 24 16 18 Q22 22 30 18 Q38 22 44 18 Q46 24 54 22 Q52 26 58 30 Q40 34 30 20 Z';
      strokePath(g, wings, 6, 0xffffff, 1, true);
      ink(g, wings, color, LINE, 2);
      inkEllipse(g, 30, 22, 14, 16, dark, LINE, 2);
      fillPath(g, 'M24 14 L26 8 L29 14 Z M31 14 L34 8 L36 14 Z', dark);
      g.fillStyle(0xffe14d, 1);
      g.fillCircle(27, 20, 2);
      g.fillCircle(33, 20, 2);
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(28, 26, 29, 29, 30, 26);
      g.fillTriangle(30, 26, 31, 29, 32, 26);
      gen(scene, g, `${name}${frame}`, 60, 40);
    }
  }
  // nomes antigos usados pelo jogo
  copyTexture(scene, 'morcego0', 'bat0');
  copyTexture(scene, 'morcego1', 'bat1');

  // ---------- pedras e coisas enterradas ----------
  const rock = (key: string, seed: number, base: number, dark: number, light: number, extra?: (cx: number, cy: number) => void) => {
    const cx = 34;
    const cy = 30;
    const outer = blob(cx, cy, 30, 26, seed, 9, 0.25);
    g.fillStyle(0xf2e6d0, 1);
    g.fillPoints(outer.map((p) => ({ x: cx + (p.x - cx) * 1.1, y: cy + (p.y - cy) * 1.1 })), true);
    g.fillStyle(base, 1);
    g.fillPoints(outer, true);
    glow(g, cx + 6, cy + 8, 22, 16, dark, 0.6, 6);
    glow(g, cx - 9, cy - 9, 14, 10, light, 0.8, 6);
    g.lineStyle(2.5, LINE, 1);
    g.strokePoints(outer, true);
    extra?.(cx, cy);
    gen(scene, g, key, 68, 60);
  };
  rock('pedra0', 11, 0x7d828a, 0x40444a, 0xc9ced5, (x, y) => {
    strokePath(g, `M${x + 4} ${y - 4} L${x + 12} ${y + 6} L${x + 9} ${y + 15}`, 2, LINE, 0.8);
  });
  rock('pedra1', 47, 0x8a8f96, 0x4c5056, 0xd6dade, (x, y) => {
    g.fillStyle(0x5f636a, 1);
    for (const [dx, dy, r] of [[-10, 12, 3], [14, -8, 2.5], [6, 10, 2]]) g.fillCircle(x + dx, y + dy, r);
  });
  rock('pedra2', 83, 0x6f747c, 0x3a3d42, 0xb9bec6, (x, y) => {
    g.fillStyle(0x6f8f3e, 1);
    g.fillEllipse(x - 6, y - 20, 22, 7);
    strokePath(g, `M${x - 14} ${y + 8} L${x - 4} ${y + 12}`, 2, LINE, 0.8);
  });
  rock('arenito', 21, 0xd69a5c, 0x8a5a2b, 0xf6d7a8, (x, y) => {
    g.lineStyle(2, 0x9a6634, 0.8);
    for (const dy of [-10, -2, 6, 14]) g.lineBetween(x - 22, y + dy, x + 22, y + dy + 2);
  });
  rock('fossil', 33, 0xb8ad98, 0x6e6452, 0xe8e0cf, (x, y) => {
    g.lineStyle(2.5, 0x5c513f, 1);
    g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.2) {
      const r = 1 + a * 1.25;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (a === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
  });
  // osso enterrado (formato de osso de desenho)
  ink(g, 'M14 22 Q6 14 12 8 Q18 4 22 12 L46 12 Q50 4 56 8 Q62 14 54 22 Q62 30 56 36 Q50 40 46 32 L22 32 Q18 40 12 36 Q6 30 14 22 Z', 0xf3e7cc, LINE, 2.5);
  glow(g, 34, 26, 20, 5, 0xc8b48a, 0.6, 4);
  gen(scene, g, 'osso', 68, 44);
  // cristal (caverna)
  const prism = (x: number, y: number, w: number, h: number, c: number, light: number) => {
    ink(g, `M${x} ${y} L${x + w / 2} ${y - h} L${x + w} ${y} L${x + w} ${y + 8} L${x} ${y + 8} Z`, c, LINE, 2);
    fillPath(g, `M${x + 2} ${y} L${x + w / 2} ${y - h + 4} L${x + w / 2} ${y + 6} L${x + 2} ${y + 6} Z`, light);
  };
  prism(6, 54, 16, 34, 0x8a4fd6, 0xc79cff);
  prism(36, 54, 16, 30, 0x8a4fd6, 0xc79cff);
  prism(20, 52, 20, 48, 0xa56bf0, 0xe0c8ff);
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(28, 18, 2.5);
  gen(scene, g, 'cristal', 60, 64);
  // estalactite de gelo
  ink(g, 'M2 0 L50 0 L36 30 L30 76 L22 30 Z', 0xbfe7ff, LINE, 2.5);
  fillPath(g, 'M10 2 L22 2 L24 40 Z', 0xffffff);
  gen(scene, g, 'estalactiteGelo', 52, 78);
  // estalactite de pedra, com traço
  ink(g, 'M2 0 L50 0 L40 24 L26 76 L14 26 Z', 0x7d7396, LINE, 2.5);
  fillPath(g, 'M10 2 L22 2 L24 44 Z', 0xa79dc0);
  gen(scene, g, 'estalactite', 52, 78);
  // obsidiana (magma)
  ink(g, 'M8 40 L18 8 L40 2 L58 20 L54 46 L30 54 Z', 0x1d1a24, LINE, 2.5);
  fillPath(g, 'M18 10 L40 4 L30 24 Z', 0x4a4458);
  strokePath(g, 'M24 44 L32 30 L46 26 M32 30 L30 18', 2.5, 0xff6a1a, 1);
  gen(scene, g, 'obsidiana', 64, 58);
  // bolha de lava
  glow(g, 30, 30, 30, 30, 0xff9a1a, 0.6, 6);
  inkEllipse(g, 30, 30, 46, 46, 0xff7a1a, 0x7a1a08, 2.5);
  glow(g, 34, 36, 18, 16, 0xc8300c, 0.7, 5);
  glow(g, 24, 22, 12, 10, 0xffe08a, 0.9, 5);
  g.fillStyle(0xfff3c4, 1);
  g.fillCircle(22, 20, 3);
  gen(scene, g, 'lava', 60, 60);

  // ---------- prédio ----------
  ink(g, 'M2 4 Q2 0 6 0 L58 0 Q62 0 62 4 L62 38 Q62 42 58 42 L6 42 Q2 42 2 38 Z', 0xe9edf2, LINE, 2.5);
  g.fillStyle(0x6c7888, 1);
  for (let i = 0; i < 5; i++) g.fillRect(8, 8 + i * 6, 28, 3);
  inkEllipse(g, 49, 21, 18, 18, 0x4a5464, LINE, 2);
  g.fillStyle(0xb9c3d0, 1);
  g.fillCircle(49, 21, 3);
  g.fillStyle(0x87929f, 1);
  g.fillRect(4, 44, 6, 6);
  g.fillRect(54, 44, 6, 6);
  gen(scene, g, 'ar', 64, 50);
  // vaso de planta no parapeito
  ink(g, 'M14 34 L50 34 L46 58 L18 58 Z', 0xc46a3c, LINE, 2.5);
  fillPath(g, 'M14 34 L50 34 L50 40 L14 40 Z', 0xa4552c);
  ink(g, 'M32 34 Q28 18 18 16 Q24 26 30 34 Z M32 34 Q36 16 48 14 Q40 26 34 34 Z', 0x4f9d3a, LINE, 2);
  for (const [x, y, c] of [[20, 12, 0xff5a6e], [32, 8, 0xffd23b], [46, 12, 0xff5a6e]] as const) {
    g.fillStyle(LINE, 1);
    g.fillCircle(x, y, 7.5);
    g.fillStyle(c, 1);
    g.fillCircle(x, y, 6);
    g.fillStyle(0xfff3c4, 1);
    g.fillCircle(x, y, 2.5);
  }
  gen(scene, g, 'vaso', 64, 62);
  // antena parabólica: prato inclinado com o braço e o suporte
  const dish = (rx: number, ry: number, ang: number, cx0: number, cy0: number) => {
    const pts: Pt[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      pts.push({ x: cx0 + x * Math.cos(ang) - y * Math.sin(ang), y: cy0 + x * Math.sin(ang) + y * Math.cos(ang) });
    }
    return pts;
  };
  ink(g, 'M24 40 L18 58 L40 58 L32 40 Z', 0x8593a3, LINE, 2);
  ink(g, [dish(24, 12, -0.6, 28, 26)], 0xdfe4ea, LINE, 2.5);
  fillPath(g, [dish(17, 7, -0.6, 28, 26)], 0xb7c0cb);
  strokePath(g, 'M28 26 L46 10', 3, LINE, 1);
  inkEllipse(g, 47, 9, 7, 7, 0x8593a3, LINE, 2);
  gen(scene, g, 'parabolica', 60, 62);

  // ---------- céu: balões e pipa ----------
  for (const [key, c1, c2] of [
    ['balao', 0xe8553a, 0xffd23b],
    ['balaoAzul', 0x3a7be8, 0xffffff],
    ['balaoVerde', 0x3ab86a, 0xff9a3b],
  ] as const) {
    const env = 'M32 2 Q62 4 60 32 Q58 50 40 60 L24 60 Q6 50 4 32 Q2 4 32 2 Z';
    ink(g, env, c1, LINE, 2.5);
    fillPath(g, 'M32 2 Q44 4 44 32 Q44 50 36 60 L28 60 Q20 50 20 32 Q20 4 32 2 Z', c2);
    strokePath(g, 'M32 2 Q44 4 44 32 Q44 50 36 60 M32 2 Q20 4 20 32 Q20 50 28 60', 2, LINE, 0.7);
    glow(g, 20, 20, 10, 14, 0xffffff, 0.5, 4);
    strokePath(g, 'M24 60 L26 68 M40 60 L38 68', 2, LINE, 1);
    ink(g, 'M24 68 L40 68 L38 80 L26 80 Z', 0x8a5a2b, LINE, 2);
    gen(scene, g, key, 64, 84);
  }
  ink(g, 'M30 2 L56 30 L30 58 L4 30 Z', 0xff5a6e, LINE, 2.5);
  fillPath(g, 'M30 2 L30 58 L4 30 Z', 0xffd23b);
  strokePath(g, 'M30 2 L30 58 M4 30 L56 30', 2, LINE, 0.8);
  strokePath(g, 'M30 58 Q24 66 32 72 Q40 78 30 84', 2, LINE, 1);
  for (const [x, y] of [[27, 66], [35, 76]]) {
    g.fillStyle(0x3a7be8, 1);
    g.fillTriangle(x - 5, y - 3, x + 5, y + 3, x - 5, y + 3);
  }
  gen(scene, g, 'pipa', 60, 88);

  // ---------- pessoas na janela ----------
  const people: [number, number, number, boolean][] = [
    [0x3b5ba5, 0xf1c27d, 0x4a2f1b, false],
    [0xd65a5a, 0x8d5524, 0x1b1b1b, true],
    [0x3ab86a, 0xffdbac, 0xd9a03b, false],
  ];
  people.forEach(([shirt, skin, hair, bun], i) => {
    ink(g, 'M6 56 L6 38 Q6 30 16 30 L36 30 Q46 30 46 38 L46 56 Z', shirt, LINE, 2.5);
    ink(g, 'M0 46 L52 46 L52 53 L0 53 Z', skin, LINE, 2);
    inkEllipse(g, 26, 20, 24, 24, skin, LINE, 2.5);
    fillPath(g, 'M13 18 Q14 6 26 6 Q38 6 39 18 Q32 12 26 13 Q18 12 13 18 Z', hair);
    if (bun) {
      g.fillStyle(hair, 1);
      g.fillCircle(26, 4, 6);
    }
    g.fillStyle(0x222222, 1);
    g.fillCircle(21, 20, 2);
    g.fillCircle(31, 20, 2);
    inkEllipse(g, 26, 27, 7, 5, 0xb5523b, LINE, 1.5); // boca aberta de susto
    gen(scene, g, `person${i}`, 52, 58);
  });

  g.destroy();
}

/** Cria uma cópia de uma textura com outro nome. */
function copyTexture(scene: Phaser.Scene, from: string, to: string): void {
  const src = scene.textures.get(from).getSourceImage() as HTMLCanvasElement;
  if (scene.textures.exists(to)) scene.textures.remove(to);
  const c = scene.textures.createCanvas(to, src.width, src.height);
  c?.getContext().drawImage(src, 0, 0);
  c?.refresh();
}

export type { Pt };
export { pathPoints };
