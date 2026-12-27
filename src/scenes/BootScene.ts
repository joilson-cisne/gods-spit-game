import Phaser from 'phaser';
import { makeArtTextures } from '../art/art';
import { makeTextures } from '../art/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    makeTextures(this);
    makeArtTextures(this);
    this.scene.start('menu');
  }
}
