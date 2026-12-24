import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { store } from '../state';
import { FONT, makeButton } from '../ui/button';

export interface GameOverData {
  score: number;
  distance: number;
  golds: number;
  seconds: number;
}

/** Tela de fim de partida, por cima da cena do jogo. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData): void {
    const record = store.recordScore(data.score, data.distance);
    const player = store.currentPlayer();

    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e1a3d, 0.55);
    const cx = GAME_W / 2;
    const top = GAME_H / 2 - 250;
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.96);
    panel.fillRoundedRect(cx - 200, top, 400, 530, 28);

    const muted = { fontFamily: FONT, fontSize: '18px', color: '#55607a' };
    this.add.text(cx, top + 48, 'Secou!', { fontFamily: FONT, fontSize: '36px', color: '#1d3b8f', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(cx, top + 88, `A gota durou ${data.seconds} s`, muted).setOrigin(0.5);

    const scoreText = this.add
      .text(cx, top + 160, '0', { fontFamily: FONT, fontSize: '62px', color: '#2b8fd6', fontStyle: 'bold' })
      .setOrigin(0.5);
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: data.score,
      duration: Math.min(1200, 300 + data.score / 10),
      ease: 'Cubic.Out',
      onUpdate: () => scoreText.setText(String(Math.round(counter.v))),
    });
    this.add.text(cx, top + 205, 'pontos', muted).setOrigin(0.5);
    this.add
      .text(cx, top + 245, `${data.distance} m · ${data.golds} gotas douradas`, { fontFamily: FONT, fontSize: '19px', color: '#1d3b8f', fontStyle: 'bold' })
      .setOrigin(0.5);

    const who = player ? `${player.name}, ` : '';
    const bestLabel = record.isPersonalRecord ? 'Novo recorde pessoal!' : `${who}seu recorde: ${record.personalBest}`;
    const bestText = this.add
      .text(cx, top + 292, bestLabel, { fontFamily: FONT, fontSize: '21px', color: record.isPersonalRecord ? '#d23b3b' : '#1d3b8f', fontStyle: 'bold' })
      .setOrigin(0.5);
    if (record.isPersonalRecord) this.tweens.add({ targets: bestText, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
    this.add.text(cx, top + 322, `mais longe: ${record.bestDistance} m`, { ...muted, fontSize: '16px' }).setOrigin(0.5);
    if (record.rankPosition !== null) {
      this.add.text(cx, top + 350, `${record.rankPosition}º lugar no ranking`, { ...muted, fontSize: '16px' }).setOrigin(0.5);
    }

    makeButton(this, cx, top + 420, 'Jogar de novo', () => this.playAgain());
    makeButton(this, cx, top + 490, 'Menu', () => this.toMenu(), { color: 0xe6ebf3, textColor: '#1d3b8f', height: 50, fontSize: 20 });
    this.input.keyboard?.once('keydown-SPACE', () => this.playAgain());
    this.input.keyboard?.once('keydown-ENTER', () => this.playAgain());
    this.input.keyboard?.once('keydown-ESC', () => this.toMenu());
  }

  private playAgain(): void {
    this.scene.start('game');
  }

  private toMenu(): void {
    this.scene.stop('game');
    this.scene.start('menu');
  }
}
