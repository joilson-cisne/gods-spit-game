import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { CharacterFace } from '../art/face';
import { store } from '../state';
import { addSkyBackdrop } from '../ui/backdrop';
import { FONT, makeButton, setButtonLabel } from '../ui/button';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    addSkyBackdrop(this);
    const cx = GAME_W / 2;

    const god = new CharacterFace(this, 'deus', cx, 222);
    god.container.setScale(0.58);
    god.setExpression('maroto');
    const tick = (_t: number, d: number) => god.update(Math.min(d / 1000, 0.05));
    this.events.on('update', tick);
    this.events.once('shutdown', () => this.events.off('update', tick));
    this.tweens.add({ targets: god.container, y: 214, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.add.image(cx - 110, 300, 'cloud').setScale(0.9);
    this.add.image(cx + 110, 306, 'cloud').setScale(0.9);

    const title = this.add
      .text(cx, 380, 'GODS SPIT', { fontFamily: FONT, fontSize: '56px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setShadow(0, 5, '#0e1a3d', 0);
    title.setStroke('#1d3b8f', 8);
    const drop = this.add.image(cx + 172, 352, 'drop').setScale(0.42);
    this.tweens.add({ targets: drop, y: 372, duration: 700, yoyo: true, repeat: -1, ease: 'Quad.In' });

    const player = store.currentPlayer();
    this.add
      .text(cx, 438, player ? `Jogador: ${player.name}` : 'Nenhum jogador escolhido', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#00000066', 3);

    makeButton(this, cx, 520, 'Jogar', () => this.play(), { fontSize: 28, height: 66 });
    makeButton(this, cx, 600, 'Ranking', () => this.scene.start('ranking'), { color: 0xffffff, textColor: '#1d3b8f' });
    makeButton(this, cx, 672, 'Trocar jogador', () => this.scene.start('players'), { color: 0xffffff, textColor: '#1d3b8f' });
    const soundLabel = () => (store.settings().sound ? 'Som: ligado' : 'Som: desligado');
    const sound = makeButton(
      this,
      cx,
      744,
      soundLabel(),
      () => {
        store.setSound(!store.settings().sound);
        setButtonLabel(sound, soundLabel());
        this.game.events.emit('sound-changed');
      },
      { color: 0xffffff, textColor: '#1d3b8f' },
    );

    this.add
      .text(cx, GAME_H - 26, 'Toque na esquerda ou na direita. Bateu, acabou.', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#dfeaf5',
      })
      .setOrigin(0.5);

    this.input.keyboard?.once('keydown-ENTER', () => this.play());
    this.input.keyboard?.once('keydown-SPACE', () => this.play());
  }

  private play(): void {
    if (!store.currentPlayer()) {
      this.scene.start('players', { thenPlay: true });
      return;
    }
    this.scene.start('modes');
  }
}
