import Phaser from 'phaser';
import { audio } from '../audio/Audio.js';

// 在背景載入其餘配樂；不畫任何東西，載完就自己關掉。
export class MusicLoaderScene extends Phaser.Scene {
  constructor() {
    super('MusicLoader');
  }

  preload() {
    audio.preloadRestOfMusic(this);
  }

  create() {
    this.scene.stop();
  }
}
