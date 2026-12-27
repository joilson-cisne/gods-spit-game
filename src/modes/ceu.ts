import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { lerp } from '../logic/difficulty';
import { blendAt, cyclePos, nightAt, phaseAt } from '../logic/daycycle';
import type { Decor, ModeDef } from './types';

function mix(a: number, b: number, t: number): number {
  const c = Phaser.Display.Color;
  const o = c.Interpolate.ColorWithColor(c.ValueToColor(a), c.ValueToColor(b), 100, Math.round(Math.max(0, Math.min(1, t)) * 100));
  return c.GetColor(o.r, o.g, o.b);
}

/** Sol, lua e estrelas presos à tela; aparecem e somem conforme a hora do dia. */
class SkyDecor implements Decor {
  private stars: Phaser.GameObjects.Graphics;
  private sun: Phaser.GameObjects.Arc;
  private moon: Phaser.GameObjects.Container;
  private pts: { x: number; y: number; r: number }[];

  constructor(scene: Phaser.Scene) {
    this.pts = Array.from({ length: 70 }, () => ({
      x: Math.random() * GAME_W,
      y: Math.random() * GAME_H,
      r: Math.random() < 0.15 ? 2 : 1.2,
    }));
    this.stars = scene.add.graphics().setScrollFactor(0).setDepth(1);
    this.sun = scene.add.circle(GAME_W - 64, 110, 40, 0xffd23b).setScrollFactor(0).setDepth(1.5);
    const moonDisc = scene.add.circle(0, 0, 34, 0xfff1b0);
    const bite = scene.add.circle(14, -8, 30, 0x0d1433);
    this.moon = scene.add.container(GAME_W - 64, 110, [moonDisc, bite]).setScrollFactor(0).setDepth(1.5);
  }

  update(meters: number): void {
    const night = nightAt(meters);
    const { from, to, t } = blendAt(meters);
    const sky = mix(from.color, to.color, t);
    (this.moon.list[1] as Phaser.GameObjects.Arc).setFillStyle(sky);
    this.stars.clear();
    this.stars.fillStyle(0xffffff, Math.max(0, night - 0.2) * 0.9);
    const drift = (meters * 0.6) % GAME_H;
    for (const p of this.pts) this.stars.fillCircle(p.x, (p.y - drift + GAME_H) % GAME_H, p.r);
    const phase = phaseAt(meters).name;
    // o sol desce no pôr do sol e some na noite
    const sunAlpha = phase === 'Noite' ? 0 : 1 - night;
    const sunY = phase === 'Pôr do sol' ? lerp(110, 420, (cyclePos(meters) - 1100) / 600) : 110;
    this.sun.setAlpha(Math.max(0, sunAlpha)).setY(sunY).setFillStyle(phase === 'Pôr do sol' ? 0xff9a3b : 0xffd23b);
    this.moon.setAlpha(Math.max(0, night - 0.3) / 0.7);
  }
}

export const ceu: ModeDef = {
  id: 'ceu',
  name: 'Céu sem fim',
  tagline: 'O mesmo céu passando por dia, pôr do sol e noite.',
  icon: 'icon-ceu',
  regionAt: (m) => phaseAt(m).name,
  skyColor: (m) => {
    const { from, to, t } = blendAt(m);
    return mix(from.color, to.color, t);
  },
  rowKind: (m, r) => (m < 150 || r < 0.3 ? 'balao' : r < 0.68 ? 'passaro' : 'aviao'),
  cloudChance: (m) => lerp(0.32, 0.2, m / 3000),
  windowsAt: () => false,
  drawChunk() {
    /* céu aberto: só a cor e os enfeites */
  },
  createDecor: (scene) => new SkyDecor(scene),
};
