import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { ImageDuo, makeCast } from '../art/cast';
import { setThemeId, theme, THEME_IDS } from '../theme';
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

    const T = theme();
    const cast = makeCast(this, cx, 222, { x: GAME_W + 100, y: 0 });
    const god = cast.god;
    if (cast.duo) {
      const s = T.cast.scale * 0.62;
      const at = ImageDuo.placeTop(cx, 58, s);
      god.container.setScale(s).setPosition(at.x, at.y);
    } else god.container.setScale(0.58);
    god.setExpression('maroto');
    const tick = (_t: number, d: number) => god.update(Math.min(d / 1000, 0.05));
    this.events.on('update', tick);
    this.events.once('shutdown', () => this.events.off('update', tick));
    this.tweens.add({ targets: god.container, y: god.container.y - 8, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    for (let i = 0; i < 4; i++) this.add.image(cx - 180 + i * 120, 300 + (i % 2) * 8, 'cloud').setScale(0.9);

    const title = this.add
      .text(cx, 380, 'GODS SPIT', { fontFamily: FONT, fontSize: '56px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setShadow(0, 5, '#0e1a3d', 0);
    title.setStroke(T.ui.ink, 8);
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

    const sec = { color: 0xffffff, textColor: T.ui.ink, height: 52 };
    makeButton(this, cx, 512, 'Jogar', () => this.play(), { fontSize: 28, height: 62 });
    makeButton(this, cx, 584, 'Ranking', () => this.scene.start('ranking'), sec);
    makeButton(this, cx, 646, 'Trocar jogador', () => this.scene.start('players'), sec);
    makeButton(this, cx, 708, `Tema: ${T.name}`, () => this.nextTheme(), { ...sec, width: 330, fontSize: 21 });
    const soundLabel = () => (store.settings().sound ? 'Som: ligado' : 'Som: desligado');
    const sound = makeButton(
      this,
      cx,
      770,
      soundLabel(),
      () => {
        store.setSound(!store.settings().sound);
        setButtonLabel(sound, soundLabel());
        this.game.events.emit('sound-changed');
      },
      sec,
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

  /** Troca o tema do jogo inteiro e guarda a escolha no aparelho. */
  private nextTheme(): void {
    const ids = THEME_IDS;
    const next = ids[(ids.indexOf(theme().id) + 1) % ids.length];
    setThemeId(next);
    store.setTheme(next);
    // a cena de abertura desenha tudo de novo no estilo do tema e volta ao menu
    this.scene.start('boot');
  }

  private play(): void {
    if (!store.currentPlayer()) {
      this.scene.start('players', { thenPlay: true });
      return;
    }
    this.scene.start('modes');
  }
}
