import Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, fitCamera } from '../config.js';
import { CARDS } from '../data/cards.js';
import { TEMPLES, TEMPLE_ORDER } from '../data/temples.js';
import { LEVELS, MAX_LEVEL_STARS } from '../data/difficulty.js';
import { loadRecords, loadChoice, saveChoice } from '../logic/records.js';
import { makeButton } from '../ui/widgets.js';
import { audio } from '../audio/Audio.js';

const PANEL_W = 360;
const PANEL_H = 384;
const PANEL_TOP = 92;

function deckSummary(deck) {
  const counts = new Map();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, n]) => (n > 1 ? `${CARDS[id].name}×${n}` : CARDS[id].name)).join('、');
}

// 開局前選廟與年獸等級。
export class SelectScene extends Phaser.Scene {
  constructor() {
    super('Select');
  }

  init(data) {
    this.seed = data?.seed;
  }

  create() {
    fitCamera(this);
    this.fontFamily = FONT;
    audio.attach(this);
    audio.playMusic('bgm_prep');
    const choice = loadChoice();
    this.templeId = TEMPLES[choice.temple] ? choice.temple : 'tudi';
    this.level = Math.min(MAX_LEVEL_STARS, Math.max(1, Number(choice.level) || 1));
    this.records = loadRecords();

    this.add.image(WIDTH / 2, HEIGHT / 2, 'menu_bg').setDisplaySize(WIDTH, HEIGHT);
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.68);
    this.add.text(WIDTH / 2, 50, '選擇要守護的廟', this.style(34, '#ffd166', { fontStyle: 'bold', stroke: '#3a1410', strokeThickness: 7 })).setOrigin(0.5);

    this.panels = TEMPLE_ORDER.map((id, i) => this.buildPanel(id, WIDTH / 2 + (i - 1) * (PANEL_W + 44)));
    this.buildLevelRow();
    makeButton(this, WIDTH / 2 - 140, 664, 200, 50, '返回', () => this.scene.start('Menu'), { size: 18 });
    makeButton(this, WIDTH / 2 + 140, 664, 200, 50, '出發（Enter）', () => this.start(), { size: 18 });

    this.input.keyboard.on('keydown', (ev) => {
      const index = TEMPLE_ORDER.indexOf(this.templeId);
      if (ev.key === 'ArrowLeft') this.selectTemple(TEMPLE_ORDER[(index + 2) % 3]);
      else if (ev.key === 'ArrowRight') this.selectTemple(TEMPLE_ORDER[(index + 1) % 3]);
      else if (/^[1-5]$/.test(ev.key)) this.selectLevel(Number(ev.key));
      else if (ev.key === 'Enter') this.start();
      else if (ev.key === 'Escape') this.scene.start('Menu');
    });
    this.refresh();
  }

  style(size, color = '#f7ecd9', extra = {}) {
    return { fontFamily: FONT, fontSize: `${size}px`, color, ...extra };
  }

  buildPanel(id, x) {
    const temple = TEMPLES[id];
    const top = PANEL_TOP;
    const frame = this.add.graphics();
    const img = this.add.image(x, top + 138, 'temple').setOrigin(0.5, 1);
    img.setScale(118 / img.height);
    if (temple.tint) img.setTint(temple.tint);
    this.add.text(x, top + 160, temple.name, this.style(26, '#fff1d6', { fontStyle: 'bold' })).setOrigin(0.5, 0);
    this.add.text(x, top + 198, `${temple.style}型`, this.style(14, '#3a1c0c', { fontStyle: 'bold', backgroundColor: '#f2c14e', padding: { x: 10, y: 3 } })).setOrigin(0.5, 0);
    this.add.text(x, top + 234, temple.passive, this.style(16, '#9be36b', { fontStyle: 'bold', wordWrap: { width: PANEL_W - 40, useAdvancedWrap: true }, align: 'center' })).setOrigin(0.5, 0);
    this.add.text(x, top + 266, '起始牌組', this.style(13, '#b9a98f')).setOrigin(0.5, 0);
    this.add.text(x, top + 286, deckSummary(temple.deck), this.style(14, '#e8d6b8', { wordWrap: { width: PANEL_W - 40, useAdvancedWrap: true }, align: 'center', lineSpacing: 3 })).setOrigin(0.5, 0);
    const best = this.records[id] ?? 0;
    this.add.text(x, top + PANEL_H - 32, best ? `最高紀錄 ★${best}` : '還沒打通過', this.style(15, best ? '#ffd166' : '#8a7a66', { fontStyle: 'bold' })).setOrigin(0.5, 0);
    const hit = this.add.rectangle(x, top + PANEL_H / 2, PANEL_W, PANEL_H, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.selectTemple(id));
    hit.on('pointerdown', () => { if (this.templeId === id && this.lastClick && this.time.now - this.lastClick < 350) this.start(); this.lastClick = this.time.now; });
    return { id, x, frame, img };
  }

  buildLevelRow() {
    this.add.text(WIDTH / 2, 500, '年獸等級（越高越難，效果會累加）', this.style(16, '#ffd98a', { fontStyle: 'bold' })).setOrigin(0.5);
    this.levelButtons = LEVELS.map(({ level }) => {
      const x = WIDTH / 2 + (level - 3) * 84;
      const bg = this.add.rectangle(x, 540, 72, 40, 0x2a1a12).setStrokeStyle(2, 0x8a6a42);
      const label = this.add.text(x, 540, `★${level}`, this.style(18, '#e8d6b8', { fontStyle: 'bold' })).setOrigin(0.5);
      bg.setInteractive({ useHandCursor: true }).on('pointerup', () => { audio.play('click'); this.selectLevel(level); });
      return { level, bg, label };
    });
    this.levelDesc = this.add.text(WIDTH / 2, 572, '', this.style(15, '#f7ecd9', { align: 'center', wordWrap: { width: 900, useAdvancedWrap: true } })).setOrigin(0.5, 0);
  }

  selectTemple(id) {
    if (this.templeId !== id) audio.play('click');
    this.templeId = id;
    this.refresh();
  }

  selectLevel(level) {
    this.level = level;
    this.refresh();
  }

  refresh() {
    for (const panel of this.panels) {
      const on = panel.id === this.templeId;
      const left = panel.x - PANEL_W / 2;
      panel.frame.clear();
      panel.frame.fillStyle(on ? 0x3a2214 : 0x22150e, 0.95).fillRoundedRect(left, PANEL_TOP, PANEL_W, PANEL_H, 16);
      panel.frame.lineStyle(on ? 4 : 2, on ? 0xffd166 : 0x6a4a2a, 1).strokeRoundedRect(left, PANEL_TOP, PANEL_W, PANEL_H, 16);
      panel.img.setAlpha(on ? 1 : 0.75);
    }
    for (const b of this.levelButtons) {
      const on = b.level === this.level;
      b.bg.setFillStyle(on ? 0xb8322a : 0x2a1a12).setStrokeStyle(2, on ? 0xffd166 : 0x8a6a42);
      b.label.setColor(on ? '#fff4dc' : '#e8d6b8');
    }
    const extra = LEVELS.slice(1, this.level).map((l) => l.desc);
    this.levelDesc.setText(extra.length ? extra.join('、') : '基準難度，適合第一次玩');
  }

  start() {
    saveChoice({ temple: this.templeId, level: this.level });
    this.scene.start('Battle', { demo: false, temple: this.templeId, level: this.level, seed: this.seed });
  }
}
