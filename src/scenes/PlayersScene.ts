import Phaser from 'phaser';
import { theme } from '../theme';
import { GAME_H, GAME_W } from '../config';
import { store } from '../state';
import { addSkyBackdrop, addTitle } from '../ui/backdrop';
import { MODE_KEYS } from '../logic/storage';
import { FONT, makeButton } from '../ui/button';
import { askName } from '../ui/nameInput';

const MAX_SHOWN = 7;

export class PlayersScene extends Phaser.Scene {
  private thenPlay = false;
  private busy = false;

  constructor() {
    super('players');
  }

  create(data: { thenPlay?: boolean } = {}): void {
    this.thenPlay = !!data.thenPlay;
    this.busy = false;
    addSkyBackdrop(this);
    addTitle(this, 'Jogadores');
    const cx = GAME_W / 2;

    const current = store.currentPlayer();
    const players = [...store.players()].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_SHOWN);

    if (players.length === 0) {
      this.add
        .text(cx, 230, 'Crie um jogador para guardar\nseu recorde e entrar no ranking.', {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5);
    }

    players.forEach((p, i) => {
      const isCurrent = current?.id === p.id;
      makeButton(this, cx, 170 + i * 66, `${isCurrent ? '✓ ' : ''}${p.name}  ·  ${Math.max(...MODE_KEYS.map((m) => store.bestFor(p.id, m)))} m`, () => this.choose(p.id), {
        color: isCurrent ? theme().ui.primary : 0xffffff,
        textColor: isCurrent ? theme().ui.primaryText : theme().ui.ink,
        width: 340,
        height: 54,
        fontSize: 21,
      });
    });

    makeButton(this, cx, GAME_H - 170, '+ Novo jogador', () => this.promptNewPlayer(), { width: 300 });
    makeButton(this, cx, GAME_H - 96, 'Voltar', () => this.scene.start('menu'), {
      color: 0xdfeaf5,
      textColor: theme().ui.ink,
      width: 200,
      height: 50,
      fontSize: 20,
    });
    this.add
      .text(cx, GAME_H - 40, 'Os jogadores ficam só neste navegador.', { fontFamily: FONT, fontSize: '14px', color: '#dfeaf5' })
      .setOrigin(0.5);

    if (players.length === 0 && this.thenPlay) this.time.delayedCall(250, () => this.promptNewPlayer());
  }

  private choose(id: string): void {
    store.selectPlayer(id);
    this.scene.start(this.thenPlay ? 'modes' : 'menu');
  }

  private async promptNewPlayer(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const name = await askName('Novo jogador');
    this.busy = false;
    if (name == null) return;
    const p = store.addPlayer(name);
    if (!p) return;
    this.scene.start(this.thenPlay ? 'modes' : 'menu');
  }
}
