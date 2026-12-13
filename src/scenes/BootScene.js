import Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, fitCamera } from '../config.js';
import { ASSETS } from '../generated/assets.js';
import { audio } from '../audio/Audio.js';

// 載入所有素材並顯示進度條。
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    fitCamera(this);
    const bar = this.add.graphics();
    this.add.text(WIDTH / 2, HEIGHT / 2 - 40, '廟口保衛戰', { fontFamily: FONT, fontSize: '36px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(0.5);
    this.load.on('progress', (p) => {
      bar.clear();
      bar.fillStyle(0x3a2d25, 1).fillRect(WIDTH / 2 - 200, HEIGHT / 2 + 10, 400, 14);
      bar.fillStyle(0xf2c14e, 1).fillRect(WIDTH / 2 - 200, HEIGHT / 2 + 10, 400 * p, 14);
    });
    for (const [key, info] of Object.entries(ASSETS.images)) this.load.image(key, info.file);
    audio.preload(this);
  }

  create() {
    this.scene.launch('MusicLoader');
    this.scene.start('Menu');
  }
}
