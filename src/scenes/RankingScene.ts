import Phaser from 'phaser';
import { theme } from '../theme';
import { GAME_H, GAME_W } from '../config';
import { MODE_KEYS, type ModeKey } from '../logic/storage';
import { MODES } from '../modes';
import { store } from '../state';
import { addSkyBackdrop, addTitle } from '../ui/backdrop';
import { FONT, makeButton } from '../ui/button';

const SHORT: Record<ModeKey, string> = { predio: 'Prédio', mundos: 'Mundos', ceu: 'Céu' };

/** Ranking por modo, pela distância. */
export class RankingScene extends Phaser.Scene {
  constructor() {
    super('ranking');
  }

  create(data: { mode?: ModeKey } = {}): void {
    const mode = data.mode ?? store.settings().lastMode;
    addSkyBackdrop(this);
    addTitle(this, 'Ranking', 70);
    const cx = GAME_W / 2;

    MODE_KEYS.forEach((k, i) => {
      const on = k === mode;
      makeButton(this, cx - 140 + i * 140, 136, SHORT[k], () => this.scene.restart({ mode: k }), {
        color: on ? theme().ui.primary : 0xffffff,
        textColor: on ? theme().ui.primaryText : theme().ui.ink,
        width: 128,
        height: 44,
        fontSize: 18,
      });
    });

    const list = store.ranking(mode);
    const current = store.currentPlayer();
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.95);
    panel.fillRoundedRect(cx - 210, 180, 420, 560, 24);
    this.add.text(cx, 206, MODES[mode].name, { fontFamily: FONT, fontSize: '17px', color: '#55607a', fontStyle: 'bold' }).setOrigin(0.5);

    if (list.length === 0) {
      this.add
        .text(cx, 440, 'Ninguém jogou este modo ainda.\nSeja o primeiro!', { fontFamily: FONT, fontSize: '21px', color: '#55607a', align: 'center' })
        .setOrigin(0.5);
    }

    const medal = ['#e0a400', '#8a93a8', '#b5683b'];
    list.forEach((e, i) => {
      const y = 250 + i * 48;
      const mine = current?.id === e.playerId;
      if (mine) {
        panel.fillStyle(0xfff3c4, 1);
        panel.fillRoundedRect(cx - 198, y - 21, 396, 42, 12);
      }
      const color = theme().ui.ink;
      this.add.text(cx - 180, y, `${i + 1}`, { fontFamily: FONT, fontSize: '22px', color: medal[i] ?? '#55607a', fontStyle: 'bold' }).setOrigin(0, 0.5);
      this.add
        .text(cx - 140, y, e.name.length > 12 ? e.name.slice(0, 11) + '…' : e.name, { fontFamily: FONT, fontSize: '20px', color, fontStyle: mine ? 'bold' : 'normal' })
        .setOrigin(0, 0.5);
      this.add.text(cx + 110, y, `${e.distance} m`, { fontFamily: FONT, fontSize: '20px', color, fontStyle: 'bold' }).setOrigin(1, 0.5);
      const [yy, mm, dd] = e.date.split('-');
      this.add.text(cx + 190, y, `${dd}/${mm}/${yy?.slice(2)}`, { fontFamily: FONT, fontSize: '13px', color: '#8a93a8' }).setOrigin(1, 0.5);
    });

    makeButton(this, cx, GAME_H - 64, 'Voltar', () => this.scene.start('menu'), {
      color: 0xdfeaf5,
      textColor: theme().ui.ink,
      width: 200,
      height: 50,
      fontSize: 20,
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('menu'));
  }
}
