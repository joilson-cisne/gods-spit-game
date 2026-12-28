import Phaser from 'phaser';
import { sound } from './audio/sound';
import { GAME_H, GAME_W } from './config';
import { store } from './state';
import { setThemeId } from './theme';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { ModeSelectScene } from './scenes/ModeSelectScene';
import { PlayersScene } from './scenes/PlayersScene';
import { RankingScene } from './scenes/RankingScene';

setThemeId(store.settings().theme);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#1d3b8f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 },
  render: { antialias: true },
  scene: [BootScene, MenuScene, PlayersScene, RankingScene, ModeSelectScene, GameScene, GameOverScene],
});

sound.setEnabled(store.settings().sound);
game.events.on('sound-changed', () => sound.setEnabled(store.settings().sound));

window.addEventListener('contextmenu', (e) => e.preventDefault());
