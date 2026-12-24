import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { RING_LABEL, type ScoreResult } from '../logic/scoring';
import { store } from '../state';
import { FONT, makeButton } from '../ui/button';

export interface GameOverData {
  landed: boolean;
  result: ScoreResult | null;
}

/** Tela de fim de partida, por cima da cena do jogo. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('gameover');
  }

  create(data: GameOverData): void {
    const score = data.result?.score ?? 0;
    const record = store.recordScore(score);
    const isRecord = record.isPersonalRecord;
    const best = record.personalBest;
    const player = store.currentPlayer();

    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e1a3d, 0.55);
    const cx = GAME_W / 2;
    const top = GAME_H / 2 - 230;
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.96);
    panel.fillRoundedRect(cx - 200, top, 400, 500, 28);

    const title = data.landed ? RING_LABEL[data.result!.ring] : 'Secou!';
    const subtitle = data.landed ? 'A gota chegou ao chão' : 'A gota evaporou antes do chão';
    this.add.text(cx, top + 50, title, { fontFamily: FONT, fontSize: '34px', color: '#1d3b8f', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(cx, top + 92, subtitle, { fontFamily: FONT, fontSize: '18px', color: '#55607a' }).setOrigin(0.5);

    const scoreText = this.add
      .text(cx, top + 165, '0', { fontFamily: FONT, fontSize: '64px', color: '#2b8fd6', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.tweens.addCounter({
      from: 0,
      to: score,
      duration: Math.min(1200, 300 + score / 5),
      ease: 'Cubic.Out',
      onUpdate: (t) => scoreText.setText(String(Math.round(t.getValue() ?? 0))),
    });
    this.add.text(cx, top + 210, 'pontos', { fontFamily: FONT, fontSize: '18px', color: '#55607a' }).setOrigin(0.5);

    if (data.result) {
      this.add
        .text(cx, top + 245, `tamanho ${data.result.sizePoints} × precisão ${data.result.multiplier}`, {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#8a93a8',
        })
        .setOrigin(0.5);
    }

    const who = player ? `${player.name}, ` : '';
    const bestLabel = isRecord ? 'Novo recorde pessoal!' : `${who}seu recorde: ${best}`;
    const bestText = this.add
      .text(cx, top + 285, bestLabel, { fontFamily: FONT, fontSize: '22px', color: isRecord ? '#d23b3b' : '#1d3b8f', fontStyle: 'bold' })
      .setOrigin(0.5);
    if (isRecord) this.tweens.add({ targets: bestText, scale: 1.12, duration: 400, yoyo: true, repeat: -1 });

    if (record.rankPosition !== null) {
      this.add
        .text(cx, top + 318, `${record.rankPosition}º lugar no ranking`, { fontFamily: FONT, fontSize: '18px', color: '#55607a' })
        .setOrigin(0.5);
    }

    makeButton(this, cx, top + 385, 'Jogar de novo', () => this.playAgain());
    makeButton(this, cx, top + 455, 'Menu', () => this.toMenu(), { color: 0xe6ebf3, textColor: '#1d3b8f', height: 50, fontSize: 20 });
    this.input.keyboard?.once('keydown-ESC', () => this.toMenu());
    this.input.keyboard?.once('keydown-SPACE', () => this.playAgain());
    this.input.keyboard?.once('keydown-ENTER', () => this.playAgain());
  }

  private playAgain(): void {
    this.scene.start('game');
  }

  private toMenu(): void {
    this.scene.stop('game');
    this.scene.start('menu');
  }
}
