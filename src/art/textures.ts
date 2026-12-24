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

  // Partícula de água.
  g.clear();
  g.fillStyle(0xbfe9ff, 1);
  g.fillCircle(6, 6, 6);
  g.generateTexture('splash', 12, 12);

  g.destroy();
}
