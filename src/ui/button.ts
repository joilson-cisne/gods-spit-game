import Phaser from 'phaser';
import { theme } from '../theme';
import { sound } from '../audio/sound';

export interface ButtonOptions {
  width?: number;
  height?: number;
  color?: number;
  textColor?: string;
  fontSize?: number;
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Botão arredondado que responde a toque e clique. */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): Phaser.GameObjects.Container {
  const w = opts.width ?? 280;
  const h = opts.height ?? 58;
  const color = opts.color ?? theme().ui.primary;
  const bg = scene.add.graphics();
  const draw = (pressed: boolean) => {
    bg.clear();
    bg.fillStyle(0x000000, 0.25);
    bg.fillRoundedRect(-w / 2, -h / 2 + (pressed ? 2 : 5), w, h, h / 2);
    bg.fillStyle(color, 1);
    bg.fillRoundedRect(-w / 2, -h / 2 + (pressed ? 2 : 0), w, h, h / 2);
  };
  draw(false);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: `${opts.fontSize ?? 24}px`,
      color: opts.textColor ?? theme().ui.primaryText,
      fontStyle: 'bold',
    })
    .setOrigin(0.5);
  const c = scene.add.container(x, y, [bg, text]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => {
    draw(true);
    text.y = 2;
  });
  c.on('pointerout', () => {
    draw(false);
    text.y = 0;
  });
  c.on('pointerup', () => {
    draw(false);
    text.y = 0;
    sound.click();
    onClick();
  });
  c.setData('label', text);
  return c;
}

export function setButtonLabel(button: Phaser.GameObjects.Container, label: string): void {
  (button.getData('label') as Phaser.GameObjects.Text).setText(label);
}
