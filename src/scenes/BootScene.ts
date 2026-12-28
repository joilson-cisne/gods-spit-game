import Phaser from 'phaser';
import { buildThemeTextures, preloadThemeImages } from '../art/themeTextures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    preloadThemeImages(this);
  }

  create(): void {
    buildThemeTextures(this);
    this.scene.start('menu');
  }
}
