import Phaser from 'phaser';

/**
 * Toda a arte do jogo é desenhada aqui, com formas do Phaser, e vira textura.
 * Nenhuma imagem de fora.
 */
export const DROP_TEX_R = 32;

export function makeTextures(scene: Phaser.Scene): void {
  const g = scene.add.graphics();

  // Gota: círculo com a ponta para cima (o rastro da queda).
  g.clear();
  g.fillStyle(0x2b8fd6, 1);
  g.fillCircle(32, 44, 32);
  g.fillTriangle(32, 0, 6, 30, 58, 30);
  g.fillStyle(0x5ec8ff, 1);
  g.fillCircle(32, 44, 28);
  g.fillTriangle(32, 6, 10, 32, 54, 32);
  g.fillStyle(0xffffff, 0.85);
  g.fillEllipse(22, 38, 10, 16);
  g.fillStyle(0xffffff, 0.5);
  g.fillCircle(42, 58, 4);
  g.generateTexture('drop', 64, 76);

  // Nuvem.
  g.clear();
  g.fillStyle(0xdfeaf5, 1);
  g.fillCircle(46, 58, 30);
  g.fillCircle(84, 46, 38);
  g.fillCircle(124, 58, 30);
  g.fillRoundedRect(20, 56, 130, 30, 15);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(46, 54, 26);
  g.fillCircle(84, 42, 34);
  g.fillCircle(124, 54, 26);
  g.fillRoundedRect(24, 52, 122, 28, 14);
  g.generateTexture('cloud', 170, 92);

  // Avião virado para a direita.
  g.clear();
  g.fillStyle(0x9aa7b5, 1);
  g.fillTriangle(10, 2, 28, 22, 4, 22); // leme
  g.fillStyle(0xe8edf2, 1);
  g.fillRoundedRect(4, 18, 112, 22, 11); // fuselagem
  g.fillStyle(0xd64545, 1);
  g.fillRect(8, 26, 100, 4); // faixa
  g.fillStyle(0x7c8a99, 1);
  g.fillTriangle(48, 30, 80, 30, 58, 52); // asa
  g.fillStyle(0x3a6ea5, 1);
  for (let i = 0; i < 6; i++) g.fillCircle(40 + i * 10, 23, 2.5);
  g.fillStyle(0x3a6ea5, 1);
  g.fillTriangle(104, 20, 116, 29, 104, 29); // cabine
  g.generateTexture('plane', 120, 54);

  // Pássaro colorido com contorno claro, em dois quadros (asas para cima e para baixo).
  for (const [key, up] of [
    ['bird0', true],
    ['bird1', false],
  ] as const) {
    g.clear();
    // contorno claro
    g.fillStyle(0xffffff, 1);
    if (up) g.fillTriangle(10, 20, 28, 20, 15, 0);
    else g.fillTriangle(10, 18, 28, 18, 17, 38);
    g.fillEllipse(22, 21, 34, 18);
    g.fillCircle(37, 16, 10);
    g.fillTriangle(42, 12, 54, 17, 42, 22);
    // corpo
    g.fillStyle(0xe8553a, 1);
    if (up) g.fillTriangle(13, 19, 26, 19, 16, 4);
    else g.fillTriangle(13, 19, 26, 19, 18, 34);
    g.fillEllipse(22, 21, 28, 13);
    g.fillCircle(37, 16, 7);
    g.fillStyle(0xf2b23b, 1);
    g.fillTriangle(43, 14, 51, 17, 43, 20);
    g.fillStyle(0x222222, 1);
    g.fillCircle(38, 15, 2);
    g.generateTexture(key, 56, 40);
  }

  // Gota dourada (pontos).
  g.clear();
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(16, 22, 15);
  g.fillTriangle(16, 0, 3, 16, 29, 16);
  g.fillStyle(0xe0a000, 1);
  g.fillCircle(16, 22, 12);
  g.fillTriangle(16, 4, 6, 18, 26, 18);
  g.fillStyle(0xffd84d, 1);
  g.fillCircle(16, 22, 9);
  g.fillStyle(0xffffff, 0.85);
  g.fillEllipse(12, 19, 5, 8);
  g.generateTexture('gold', 32, 38);

  // Deus acima das nuvens: duas caras (bochechas cheias e cuspindo).
  for (const [key, spitting] of [
    ['god', false],
    ['godSpit', true],
  ] as const) {
    g.clear();
    // auréola
    g.lineStyle(8, 0xffd23b, 1);
    g.strokeEllipse(150, 26, 150, 34);
    // cabelo
    g.fillStyle(0xf4f4f8, 1);
    g.fillCircle(150, 120, 98);
    // rosto
    g.fillStyle(0xf6c99b, 1);
    g.fillEllipse(150, 132, 140, 150);
    // bochechas
    g.fillStyle(0xf2a07b, 1);
    const puff = spitting ? 20 : 26;
    g.fillCircle(96, 160, puff);
    g.fillCircle(204, 160, puff);
    // barba
    g.fillStyle(0xf4f4f8, 1);
    g.fillEllipse(150, 214, 190, 110);
    g.fillCircle(92, 190, 34);
    g.fillCircle(208, 190, 34);
    // sobrancelhas
    g.fillStyle(0xd8d8e2, 1);
    g.fillRoundedRect(98, 92, 40, 12, 6);
    g.fillRoundedRect(162, 92, 40, 12, 6);
    // olhos
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(118, 120, 26, 20);
    g.fillEllipse(182, 120, 26, 20);
    g.fillStyle(0x3a6ea5, 1);
    g.fillCircle(118, spitting ? 116 : 122, 7);
    g.fillCircle(182, spitting ? 116 : 122, 7);
    // nariz
    g.fillStyle(0xeab084, 1);
    g.fillEllipse(150, 148, 22, 28);
    // bigode
    g.fillStyle(0xe6e6ee, 1);
    g.fillEllipse(128, 172, 44, 16);
    g.fillEllipse(172, 172, 44, 16);
    // boca
    g.fillStyle(0x7a2e2e, 1);
    if (spitting) g.fillEllipse(150, 184, 22, 22);
    else g.fillEllipse(150, 184, 26, 6);
    g.generateTexture(key, 300, 270);
  }

  // Janela acesa (aviso de que alguém vai aparecer).
  g.clear();
  g.fillStyle(0x5a4630, 1);
  g.fillRect(0, 0, 56, 70);
  g.fillStyle(0xffe27a, 1);
  g.fillRect(4, 4, 48, 62);
  g.fillStyle(0xfff4c2, 1);
  g.fillRect(14, 8, 28, 30);
  g.fillStyle(0xd65a5a, 1);
  g.fillTriangle(4, 4, 18, 4, 4, 52); // cortina
  g.fillTriangle(52, 4, 38, 4, 52, 52);
  g.fillStyle(0x5a4630, 1);
  g.fillRect(0, 62, 56, 8); // parapeito
  g.generateTexture('window-lit', 56, 70);

  // Pessoa de frente, debruçada no parapeito.
  g.clear();
  g.fillStyle(0x3b5ba5, 1);
  g.fillRoundedRect(6, 30, 40, 26, 8); // tronco
  g.fillStyle(0xf1c27d, 1);
  g.fillCircle(26, 20, 13); // cabeça
  g.fillRect(0, 44, 52, 7); // braços no parapeito
  g.fillStyle(0x4a2f1b, 1);
  g.fillEllipse(26, 9, 28, 12); // cabelo
  g.fillStyle(0x222222, 1);
  g.fillCircle(21, 19, 2);
  g.fillCircle(31, 19, 2);
  g.fillStyle(0xb5523b, 1);
  g.fillEllipse(26, 27, 8, 4); // boca aberta
  g.generateTexture('person-window', 52, 56);

  // Comparsa de Deus: um anjinho careca, de bochecha rosada e sorriso de quem apronta.
  for (const [key, open] of [
    ['comparsa', false],
    ['comparsaFala', true],
  ] as const) {
    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(22, 70, 44, 30); // asa esquerda
    g.fillEllipse(118, 70, 44, 30); // asa direita
    g.fillStyle(0xe6eefa, 1);
    g.fillEllipse(22, 74, 30, 16);
    g.fillEllipse(118, 74, 30, 16);
    g.lineStyle(5, 0xffd23b, 1);
    g.strokeEllipse(70, 12, 60, 14); // auréola torta
    g.fillStyle(0xf8d2a8, 1);
    g.fillCircle(70, 66, 44); // cabeça
    g.fillStyle(0xf09c8a, 1);
    g.fillCircle(44, 82, 10);
    g.fillCircle(96, 82, 10);
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(56, 60, 18, 20);
    g.fillEllipse(86, 60, 18, 20);
    g.fillStyle(0x2b2b2b, 1);
    g.fillCircle(59, 62, 5);
    g.fillCircle(89, 62, 5);
    g.fillStyle(0x7a4a2a, 1);
    g.fillRoundedRect(46, 42, 20, 5, 2); // sobrancelhas marotas
    g.fillRoundedRect(78, 40, 20, 5, 2);
    g.fillStyle(0x7a2e2e, 1);
    if (open) g.fillEllipse(70, 92, 26, 18);
    else g.fillEllipse(70, 90, 30, 8);
    g.fillStyle(0xffffff, 1);
    if (!open) g.fillRect(62, 87, 16, 3);
    g.fillStyle(0xf8d2a8, 1);
    g.fillCircle(30, 118, 10); // mãozinha apontando
    g.fillRect(14, 116, 16, 6);
    g.generateTexture(key, 140, 132);
  }

  // Morcego (caverna), colorido com contorno claro.
  for (const [key, up] of [
    ['bat0', true],
    ['bat1', false],
  ] as const) {
    g.clear();
    g.fillStyle(0xffffff, 1);
    if (up) {
      g.fillTriangle(2, 4, 28, 22, 22, 30);
      g.fillTriangle(58, 4, 32, 22, 38, 30);
    } else {
      g.fillTriangle(2, 36, 28, 16, 22, 26);
      g.fillTriangle(58, 36, 32, 16, 38, 26);
    }
    g.fillCircle(30, 22, 11);
    g.fillStyle(0x9b59d0, 1);
    if (up) {
      g.fillTriangle(6, 8, 28, 22, 23, 27);
      g.fillTriangle(54, 8, 32, 22, 37, 27);
    } else {
      g.fillTriangle(6, 32, 28, 18, 23, 24);
      g.fillTriangle(54, 32, 32, 18, 37, 24);
    }
    g.fillCircle(30, 22, 8);
    g.fillStyle(0xffe14d, 1);
    g.fillCircle(27, 20, 2);
    g.fillCircle(33, 20, 2);
    g.generateTexture(key, 60, 40);
  }

  // Ar-condicionado preso na fachada (prédio).
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(0, 0, 64, 42, 6);
  g.fillStyle(0x8b97a8, 1);
  g.fillRoundedRect(3, 3, 58, 36, 5);
  g.fillStyle(0x5c6878, 1);
  for (let i = 0; i < 5; i++) g.fillRect(8, 8 + i * 6, 30, 3);
  g.fillStyle(0x3d4756, 1);
  g.fillCircle(49, 21, 10);
  g.fillStyle(0xb9c3d0, 1);
  g.fillCircle(49, 21, 3);
  g.generateTexture('ar', 64, 42);

  // Pedras (debaixo da terra): três formatos irregulares, com facetas, rachaduras e pedrinhas.
  const rockPoly = (seed: number, cx: number, cy: number, rx: number, ry: number, scale = 1, dx = 0, dy = 0) => {
    let st = seed;
    const rnd = () => {
      st = (st * 9301 + 49297) % 233280;
      return st / 233280;
    };
    const n = 9;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.35;
      const k = 0.78 + rnd() * 0.22;
      pts.push({ x: cx + dx + Math.cos(a) * rx * k * scale, y: cy + dy + Math.sin(a) * ry * k * scale });
    }
    return pts;
  };
  [11, 47, 83].forEach((seed, v) => {
    g.clear();
    const cx = 34;
    const cy = 30;
    const rx = v === 1 ? 31 : 29;
    const ry = v === 2 ? 24 : 26;
    g.fillStyle(0xf2e6d0, 1); // contorno claro para destacar na terra
    g.fillPoints(rockPoly(seed, cx, cy, rx + 3, ry + 3), true);
    g.fillStyle(0x4c4f55, 1); // sombra
    g.fillPoints(rockPoly(seed, cx, cy, rx, ry), true);
    g.fillStyle(0x7d828a, 1); // corpo
    g.fillPoints(rockPoly(seed, cx, cy, rx, ry, 0.9, -2, -3), true);
    g.fillStyle(0xa3a9b2, 1); // faceta iluminada
    g.fillPoints(rockPoly(seed + 5, cx, cy, rx, ry, 0.52, -8, -9), true);
    g.fillStyle(0xc9ced5, 1);
    g.fillPoints(rockPoly(seed + 9, cx, cy, rx, ry, 0.2, -12, -13), true);
    g.lineStyle(2, 0x3a3d42, 0.9); // rachaduras
    g.lineBetween(cx + 4, cy - 4, cx + 12, cy + 6);
    g.lineBetween(cx + 12, cy + 6, cx + 9, cy + 15);
    if (v !== 1) g.lineBetween(cx - 14, cy + 8, cx - 5, cy + 12);
    g.fillStyle(0x5f636a, 1); // pedrinhas incrustadas
    g.fillCircle(cx - 10, cy + 14, 3);
    g.fillCircle(cx + 16, cy - 8, 2.5);
    if (v === 2) {
      g.fillStyle(0x6f8f3e, 1); // um pouco de musgo
      g.fillEllipse(cx - 6, cy - ry + 6, 18, 6);
    }
    g.generateTexture(`pedra${v}`, 68, 60);
  });

  // Estalactite (caverna).
  g.clear();
  g.fillStyle(0xe8e0ff, 1);
  g.fillTriangle(2, 0, 50, 0, 26, 76);
  g.fillStyle(0x7d7396, 1);
  g.fillTriangle(6, 0, 46, 0, 26, 68);
  g.fillStyle(0x9b91b4, 1);
  g.fillTriangle(10, 0, 24, 0, 22, 44);
  g.generateTexture('estalactite', 52, 78);

  // Bolha de lava (magma).
  g.clear();
  g.fillStyle(0xffe9a8, 1);
  g.fillCircle(30, 30, 28);
  g.fillStyle(0xff7a1a, 1);
  g.fillCircle(30, 30, 25);
  g.fillStyle(0xffc23a, 1);
  g.fillCircle(24, 24, 12);
  g.fillStyle(0xd23b10, 1);
  g.fillCircle(38, 38, 7);
  g.generateTexture('lava', 60, 60);

  // Balão de ar quente (céu sem fim).
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(32, 30, 30);
  g.fillStyle(0xe8553a, 1);
  g.fillCircle(32, 30, 27);
  g.fillStyle(0xffd23b, 1);
  g.fillRect(24, 4, 16, 52);
  g.fillStyle(0x6b4a2b, 1);
  g.fillRect(22, 64, 20, 14);
  g.lineStyle(2, 0x6b4a2b, 1);
  g.lineBetween(14, 50, 23, 64);
  g.lineBetween(50, 50, 41, 64);
  g.generateTexture('balao', 64, 80);

  // Ícones dos modos (menu e balão do preâmbulo).
  g.clear();
  g.fillStyle(0xc9b79c, 1);
  g.fillRect(14, 6, 36, 58);
  g.fillStyle(0x8a7a62, 1);
  g.fillRect(12, 2, 40, 6);
  g.fillStyle(0xbcd6ee, 1);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) g.fillRect(18 + c * 11, 12 + r * 10, 7, 7);
  g.generateTexture('icon-predio', 64, 66);

  g.clear();
  const layers = [0x4a9be8, 0x9aa6b5, 0x7a5230, 0x3a3450, 0xd2451e];
  layers.forEach((c, i) => {
    g.fillStyle(c, 1);
    g.fillRect(8, 4 + i * 12, 48, 12);
  });
  g.lineStyle(3, 0xffffff, 1);
  g.strokeRect(8, 4, 48, 60);
  g.generateTexture('icon-mundos', 64, 68);

  g.clear();
  g.fillStyle(0xffd23b, 1);
  g.fillCircle(22, 24, 16);
  g.fillStyle(0xfff1b0, 1);
  g.fillCircle(46, 40, 12);
  g.fillStyle(0x0d1433, 1);
  g.fillCircle(52, 35, 10);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(14, 52, 2);
  g.fillCircle(30, 58, 1.5);
  g.generateTexture('icon-ceu', 64, 66);

  // Partícula de água.
  g.clear();
  g.fillStyle(0xbfe9ff, 1);
  g.fillCircle(6, 6, 6);
  g.generateTexture('splash', 12, 12);

  g.destroy();
}
