import Phaser from 'phaser';
import { theme } from '../theme';
import { GAME_H, GAME_W } from '../config';
import type { ModeKey } from '../logic/storage';
import { MODE_LIST } from '../modes';
import { store } from '../state';
import { addSkyBackdrop, addTitle } from '../ui/backdrop';
import { FONT, makeButton } from '../ui/button';

/** Escolha do modo: três fundos diferentes, a mesma queda. */
export class ModeSelectScene extends Phaser.Scene {
  constructor() {
    super('modes');
  }

  create(): void {
    addSkyBackdrop(this);
    addTitle(this, 'Escolha o modo');
    const cx = GAME_W / 2;
    const player = store.currentPlayer();
    const last = store.settings().lastMode;

    MODE_LIST.forEach((m, i) => {
      const y = 200 + i * 172;
      const card = this.add.graphics();
      const selected = m.id === last;
      card.fillStyle(0x000000, 0.22);
      card.fillRoundedRect(cx - 210, y - 70 + 5, 420, 148, 24);
      card.fillStyle(selected ? 0xfff3c4 : 0xffffff, 0.97);
      card.fillRoundedRect(cx - 210, y - 70, 420, 148, 24);
      this.add.image(cx - 150, y + 4, m.icon).setScale(1.3);
      this.add.text(cx - 90, y - 44, m.name, { fontFamily: FONT, fontSize: '23px', color: theme().ui.ink, fontStyle: 'bold' });
      this.add.text(cx - 90, y - 12, m.tagline, { fontFamily: FONT, fontSize: '15px', color: '#55607a', wordWrap: { width: 290 } });
      const best = player ? store.bestFor(player.id, m.id) : 0;
      this.add.text(cx - 90, y + 40, best > 0 ? `Seu recorde: ${best} m` : 'Ainda sem recorde', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#b07a00',
        fontStyle: 'bold',
      });
      const hit = this.add.zone(cx, y + 4, 420, 148).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.start(m.id));
    });

    makeButton(this, cx, GAME_H - 80, 'Voltar', () => this.scene.start('menu'), {
      color: 0xdfeaf5,
      textColor: theme().ui.ink,
      width: 200,
      height: 50,
      fontSize: 20,
    });
    this.input.keyboard?.on('keydown-ONE', () => this.start('predio'));
    this.input.keyboard?.on('keydown-TWO', () => this.start('mundos'));
    this.input.keyboard?.on('keydown-THREE', () => this.start('ceu'));
    this.input.keyboard?.once('keydown-ENTER', () => this.start(last));
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('menu'));
  }

  private start(mode: ModeKey): void {
    store.setLastMode(mode);
    this.scene.start('game', { mode });
  }
}
