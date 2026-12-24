import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { store } from '../state';
import { addSkyBackdrop, addTitle } from '../ui/backdrop';
import { FONT, makeButton } from '../ui/button';

export class RankingScene extends Phaser.Scene {
  constructor() {
    super('ranking');
  }

  create(): void {
    addSkyBackdrop(this);
    addTitle(this, 'Ranking');
    const cx = GAME_W / 2;
    const list = store.ranking();
    const current = store.currentPlayer();

    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.95);
    panel.fillRoundedRect(cx - 210, 140, 420, 560, 24);

    if (list.length === 0) {
      this.add
        .text(cx, 400, 'Ninguém pontuou ainda.\nSeja o primeiro!', { fontFamily: FONT, fontSize: '22px', color: '#55607a', align: 'center' })
        .setOrigin(0.5);
    }

    const medal = ['#e0a400', '#8a93a8', '#b5683b'];
    list.forEach((e, i) => {
      const y = 180 + i * 52;
      const mine = current?.id === e.playerId;
      if (mine) {
        panel.fillStyle(0xfff3c4, 1);
        panel.fillRoundedRect(cx - 198, y - 22, 396, 44, 12);
      }
      const color = '#1d3b8f';
      this.add.text(cx - 180, y, `${i + 1}`, { fontFamily: FONT, fontSize: '22px', color: medal[i] ?? '#55607a', fontStyle: 'bold' }).setOrigin(0, 0.5);
      this.add.text(cx - 140, y, e.name.length > 11 ? e.name.slice(0, 10) + '…' : e.name, { fontFamily: FONT, fontSize: '20px', color, fontStyle: mine ? 'bold' : 'normal' }).setOrigin(0, 0.5);
      this.add.text(cx + 95, y - 1, String(e.score), { fontFamily: FONT, fontSize: '20px', color, fontStyle: 'bold' }).setOrigin(1, 0.5);
      this.add.text(cx + 190, y - 8, `${e.distance} m`, { fontFamily: FONT, fontSize: '15px', color: '#55607a' }).setOrigin(1, 0.5);
      const [yy, mm, dd] = e.date.split('-');
      this.add.text(cx + 190, y + 10, `${dd}/${mm}/${yy?.slice(2)}`, { fontFamily: FONT, fontSize: '12px', color: '#8a93a8' }).setOrigin(1, 0.5);
    });

    makeButton(this, cx, GAME_H - 96, 'Voltar', () => this.scene.start('menu'), {
      color: 0xdfeaf5,
      textColor: '#1d3b8f',
      width: 200,
      height: 50,
      fontSize: 20,
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('menu'));
  }
}
