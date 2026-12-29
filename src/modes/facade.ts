import type Phaser from 'phaser';
import { LANES, LANE_W } from '../config';
import { facadeColor, gridRowsBetween } from '../logic/city';
import { laneX } from '../logic/lanes';

function darker(color: number, f = 0.78): number {
  const r = ((color >> 16) & 0xff) * f;
  const g = ((color >> 8) & 0xff) * f;
  const b = (color & 0xff) * f;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/**
 * Janela em imagem do tema, quando existe: fica presa à fachada e some com ela.
 * Devolve false para a fachada desenhar a janela no código.
 */
function themedWindow(g: Phaser.GameObjects.Graphics, cx: number, y: number): boolean {
  const scene = g.scene;
  if (!scene.textures.exists('window-closed')) return false;
  const img = scene.add.image(cx, y + 1, 'window-closed').setDepth(g.depth + 0.1);
  const extras = (g.getData('extras') as Phaser.GameObjects.Image[] | undefined) ?? [];
  extras.push(img);
  g.setData('extras', extras);
  if (extras.length === 1) g.once('destroy', () => extras.forEach((o) => o.destroy()));
  return true;
}

/**
 * Fachada de frente entre y0 e y1: uma coluna de prédio por lane, janelas
 * grandes e claras no centro da lane (é nelas que aparecem pessoas).
 */
export function drawFacade(g: Phaser.GameObjects.Graphics, y0: number, y1: number, chunk: number, roofY?: number): void {
  for (let lane = 0; lane < LANES; lane++) {
    const x = lane * LANE_W;
    const color = facadeColor(chunk, lane);
    const dark = darker(color);
    const top = roofY !== undefined ? Math.max(y0, roofY) : y0;
    g.fillStyle(color, 1);
    g.fillRect(x, top, LANE_W, y1 - top);
    if (roofY !== undefined && roofY >= y0 && roofY < y1) {
      g.fillStyle(dark, 1);
      g.fillRect(x, roofY - 10, LANE_W, 12);
      g.fillRect(x + LANE_W * 0.7, roofY - 60, 4, 52);
      g.fillCircle(x + LANE_W * 0.7 + 2, roofY - 62, 5);
    }
    g.fillStyle(0x000000, 0.18);
    g.fillRect(x, top, 3, y1 - top);
    g.fillStyle(0xffffff, 0.28);
    for (let y = Math.ceil((top + 30) / 42) * 42; y < y1 - 24; y += 42) {
      g.fillRect(x + 10, y, 14, 24);
      g.fillRect(x + LANE_W - 24, y, 14, 24);
    }
    const cx = laneX(lane);
    for (const y of gridRowsBetween(top + 80, y1 - 40)) {
      g.fillStyle(dark, 1);
      g.fillRect(x + 6, y + 42, LANE_W - 12, 6); // beiral do andar
      if (themedWindow(g, cx, y)) continue;
      g.fillRect(cx - 30, y - 37, 60, 76);
      g.fillStyle(0xbcd6ee, 1);
      g.fillRect(cx - 26, y - 33, 52, 62);
      g.fillStyle(0xe4f0fa, 1);
      g.fillTriangle(cx - 26, y - 33, cx - 6, y - 33, cx - 26, y - 5);
      g.fillStyle(dark, 1);
      g.fillRect(cx - 1, y - 33, 2, 62);
    }
  }
}
