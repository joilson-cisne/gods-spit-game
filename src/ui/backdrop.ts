import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { theme } from '../theme';

/** Céu com nuvens passando, para as telas de menu. */
export function addSkyBackdrop(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const t = theme().ui;
  scene.cameras.main.setBackgroundColor(t.skyHigh);
  g.fillGradientStyle(t.skyHigh, t.skyHigh, t.skyMid, t.skyMid, 1);
  g.fillRect(0, 0, GAME_W, GAME_H);
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    img: scene.add
      .image(Phaser.Math.Between(0, GAME_W), 120 + i * 130, 'cloud')
      .setScale(Phaser.Math.FloatBetween(0.5, 1))
      .setAlpha(0.3),
    speed: Phaser.Math.Between(12, 30),
  }));
  const drift = (_t: number, delta: number) => {
    for (const c of clouds) {
      c.img.x += (c.speed * delta) / 1000;
      if (c.img.x > GAME_W + 120) c.img.x = -120;
    }
  };
  scene.events.on('update', drift);
  scene.events.once('shutdown', () => scene.events.off('update', drift));
}

export function addTitle(scene: Phaser.Scene, text: string, y = 90): Phaser.GameObjects.Text {
  return scene.add
    .text(GAME_W / 2, y, text, {
      fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      fontSize: '38px',
      color: '#ffffff',
      fontStyle: 'bold',
    })
    .setOrigin(0.5)
    .setShadow(0, 4, '#00000066', 6);
}
