import Phaser from 'phaser';
import { WIDTH, HEIGHT, RENDER_SCALE } from './config.js';
import { BootScene } from './scenes/BootScene.js';

// 所有文字預設以 RENDER_SCALE 倍解析度產生，配合高解析度畫布保持清晰。
const factory = Phaser.GameObjects.GameObjectFactory.prototype;
const addText = factory.text;
factory.text = function text(x, y, content, style = {}) {
  return addText.call(this, x, y, content, { resolution: RENDER_SCALE, ...style });
};
import { MenuScene } from './scenes/MenuScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { MusicLoaderScene } from './scenes/MusicLoaderScene.js';
import { SelectScene } from './scenes/SelectScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH * RENDER_SCALE,
  height: HEIGHT * RENDER_SCALE,
  backgroundColor: '#161b26',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, MenuScene, SelectScene, BattleScene, MusicLoaderScene],
});
if (import.meta.env.DEV) window.__game = game;
