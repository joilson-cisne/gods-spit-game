import Phaser from 'phaser';
import { theme } from '../theme';
import { GAME_H, GAME_W } from '../config';
import type { ModeKey } from '../logic/storage';
import { MODES } from '../modes';
import { store } from '../state';
import { FONT, makeButton } from '../ui/button';

export interface GameOverData {
  mode: ModeKey;
  distance: number;
  seconds: number;
  cause: string;
}

/** Tela de fim de partida, por cima da cena do jogo. */
export class GameOverScene extends Phaser.Scene {
  private mode: ModeKey = 'predio';

  constructor() {
    super('gameover');
  }

  create(data: GameOverData): void {
    this.mode = data.mode;
    const record = store.recordRun(data.mode, data.distance);
    const player = store.currentPlayer();

    this.add.rectangle(GAME_W / 2, (GAME_H + 150) / 2, GAME_W, GAME_H - 150, theme().ui.panelDim, 0.4);
    const cx = GAME_W / 2;
    const top = GAME_H / 2 - 270;
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.96);
    panel.fillRoundedRect(cx - 200, top, 400, 560, 28);

    const muted = { fontFamily: FONT, fontSize: '18px', color: '#55607a' };
    this.add.text(cx, top + 46, 'Bateu!', { fontFamily: FONT, fontSize: '38px', color: '#d23b3b', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(cx, top + 88, data.cause, muted).setOrigin(0.5);
    this.add.text(cx, top + 114, `${MODES[data.mode].name} · ${data.seconds} s`, { ...muted, fontSize: '15px' }).setOrigin(0.5);

    const distText = this.add
      .text(cx, top + 186, '0 m', { fontFamily: FONT, fontSize: '62px', color: '#2b8fd6', fontStyle: 'bold' })
      .setOrigin(0.5);
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: data.distance,
      duration: Math.min(1200, 300 + data.distance / 4),
      ease: 'Cubic.Out',
      onUpdate: () => distText.setText(`${Math.round(counter.v)} m`),
    });

    const who = player ? `${player.name}, ` : '';
    const bestLabel = record.isPersonalRecord ? 'Novo recorde pessoal!' : `${who}seu recorde: ${record.best} m`;
    const bestText = this.add
      .text(cx, top + 262, bestLabel, { fontFamily: FONT, fontSize: '21px', color: record.isPersonalRecord ? '#d23b3b' : theme().ui.ink, fontStyle: 'bold' })
      .setOrigin(0.5);
    if (record.isPersonalRecord) this.tweens.add({ targets: bestText, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
    if (record.rankPosition !== null) {
      this.add.text(cx, top + 296, `${record.rankPosition}º lugar no ranking deste modo`, { ...muted, fontSize: '16px' }).setOrigin(0.5);
    }

    makeButton(this, cx, top + 370, 'Jogar de novo', () => this.playAgain());
    makeButton(this, cx, top + 440, 'Trocar modo', () => this.go('modes'), { color: 0xe6ebf3, textColor: theme().ui.ink, height: 52, fontSize: 21 });
    makeButton(this, cx, top + 504, 'Menu', () => this.go('menu'), { color: 0xe6ebf3, textColor: theme().ui.ink, height: 48, fontSize: 19, width: 200 });
    this.input.keyboard?.once('keydown-SPACE', () => this.playAgain());
    this.input.keyboard?.once('keydown-ENTER', () => this.playAgain());
    this.input.keyboard?.once('keydown-ESC', () => this.go('menu'));
  }

  private playAgain(): void {
    this.scene.start('game', { mode: this.mode });
  }

  private go(key: string): void {
    this.scene.stop('game');
    this.scene.start(key);
  }
}
