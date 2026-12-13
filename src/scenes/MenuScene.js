import Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, fitCamera } from '../config.js';
import { makeButton } from '../ui/widgets.js';
import { openSettings } from '../ui/Settings.js';
import { audio } from '../audio/Audio.js';

// 網址加上 ?seed=123 可以重玩同一張隨機地圖（測試與展示用）
function urlSeed() {
  const value = Number(new URLSearchParams(window.location.search).get('seed'));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    fitCamera(this);
    this.fontFamily = FONT;
    audio.attach(this);
    audio.playMusic('bgm_prep');
    this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_bg').setDisplaySize(WIDTH, HEIGHT);
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0a0612, 0x0a0612, 0x0a0612, 0x0a0612, 0.55, 0.55, 0, 0);
    shade.fillRect(0, 0, WIDTH, 330);
    shade.fillGradientStyle(0x0a0612, 0x0a0612, 0x0a0612, 0x0a0612, 0, 0, 0.75, 0.75);
    shade.fillRect(0, 500, WIDTH, HEIGHT - 500);
    this.add.text(WIDTH / 2, 96, '廟口保衛戰', {
      fontFamily: FONT, fontSize: '76px', color: '#ffd166', fontStyle: 'bold', stroke: '#3a1410', strokeThickness: 12,
    }).setOrigin(0.5);
    this.add.text(WIDTH / 2, 168, '年獸帶著百鬼來襲，用符咒卡守住土地公廟！', {
      fontFamily: FONT, fontSize: '21px', color: '#fff4dc', stroke: '#1a0c08', strokeThickness: 5,
    }).setOrigin(0.5);
    makeButton(this, WIDTH / 2, 560, 300, 60, '開始遊戲', () => this.scene.start('Select', { seed: urlSeed() }), { size: 23 });
    makeButton(this, WIDTH / 2, 628, 300, 48, '展示模式（從第 5 波開始）', () => this.scene.start('Battle', { demo: true, seed: urlSeed() }), { size: 16 });
    this.add.text(WIDTH / 2, 684, [
      '香火會隨時間累積，拖曳手牌到戰場出牌；同種守護疊上去可以升級。',
      '用不到的牌丟進金爐換新牌 · 點守護可拆除 · 空白鍵暫停 · F 兩倍速',
    ].join('  ·  '), { fontFamily: FONT, fontSize: '14px', color: '#e8d6b8', align: 'center', stroke: '#1a0c08', strokeThickness: 4 }).setOrigin(0.5, 0);
    let panel = null;
    makeButton(this, WIDTH - 80, 40, 120, 44, '設定', () => {
      if (!panel) panel = openSettings(this, { onClose: () => { panel = null; } });
    }, { size: 17 });
  }
}
