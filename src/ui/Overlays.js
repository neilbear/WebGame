import { WIDTH, HEIGHT, MAP_Y, MAP_BOTTOM } from '../config.js';
import { CARDS } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { refundOf, isEmpowered } from '../game/Towers.js';
import { makeButton, createCardFace } from './widgets.js';

const MID_Y = (MAP_Y + MAP_BOTTOM) / 2;

export class Overlays {
  constructor(scene) {
    this.scene = scene;
    this.prep = null;
    this.modal = null;
    this.pauseLayer = null;
    this.towerMenu = null;
  }

  style(size, color = '#f7ecd9', extra = {}) {
    return { fontFamily: this.scene.fontFamily, fontSize: `${size}px`, color, ...extra };
  }

  // ---------- 整備面板 ----------
  showPrep(waveIndex) {
    this.hidePrep();
    const s = this.scene;
    const wave = s.waveDef(waveIndex);
    const counts = new Map();
    for (const g of wave.groups) counts.set(g.type, (counts.get(g.type) ?? 0) + g.count);
    const lineup = [...counts].map(([type, n]) => `${ENEMIES[type].name}×${n}`).join('、');
    // 這一局還沒見過的妖魔，開戰前先提醒剋制方法
    const warnings = [...counts.keys()].filter((type) => ENEMIES[type].warn && !s.seenEnemies?.has(type)).map((type) => `⚠ ${ENEMIES[type].warn}`);
    const h = 116 + warnings.length * 22;
    const top = -58;
    const bg = s.add.graphics();
    bg.fillStyle(0x1f1714, 0.92).fillRoundedRect(-260, top, 520, h, 12);
    bg.lineStyle(2, wave.boss ? 0xff5a4a : 0xc89a5a, 1).strokeRoundedRect(-260, top, 520, h, 12);
    const title = s.add.text(0, top + 14, `第 ${waveIndex + 1} 波・${wave.name}`, this.style(22, wave.boss ? '#ff8a7a' : '#ffe3a3', { fontStyle: 'bold' })).setOrigin(0.5, 0);
    const sub = s.add.text(0, top + 46, `出現：${lineup}`, this.style(13, '#d9c7a8', { wordWrap: { width: 480, useAdvancedWrap: true }, align: 'center' })).setOrigin(0.5, 0);
    const warn = s.add.text(0, top + 68, warnings.join('\n'), this.style(14, '#ffb35c', { fontStyle: 'bold', align: 'center', lineSpacing: 4 })).setOrigin(0.5, 0);
    const rowY = top + h - 28;
    this.prepCountdown = s.add.text(-150, rowY, '', this.style(14, '#b9a98f')).setOrigin(0.5);
    const button = makeButton(s, 130, rowY, 210, 40, '立即開戰（Enter）', () => s.startCombat(), { size: 15 });
    this.prep = s.add.container(WIDTH / 2, MAP_Y + 78, [bg, title, sub, warn, this.prepCountdown, button]).setDepth(55);
    this.prepBottom = MAP_Y + 78 + top + h;
  }

  updatePrep(msLeft) {
    if (this.prepCountdown) this.prepCountdown.setText(`整備中，${Math.ceil(msLeft / 1000)} 秒後開戰`);
  }

  hidePrep() {
    this.prep?.destroy();
    this.prep = null;
    this.prepCountdown = null;
  }

  // ---------- 點守護：拆除選單 ----------
  showTowerMenu(tower) {
    this.hideTowerMenu();
    const s = this.scene;
    const refund = refundOf(tower);
    const w = 200;
    const h = 86;
    const x = Math.max(w / 2 + 6, Math.min(WIDTH - w / 2 - 6, tower.x));
    const above = tower.y - 70 - h / 2 > MAP_Y + 4;
    const y = above ? tower.y - 64 - h / 2 : tower.y + 44 + h / 2;
    const bg = s.add.graphics();
    bg.fillStyle(0x1f1714, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    bg.lineStyle(2, 0xc89a5a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    const status = isEmpowered(s, tower) ? '　神威中' : tower.level >= 3 ? '　可發動神威' : '';
    const title = s.add.text(0, -h / 2 + 10, `${tower.card.name} Lv${tower.level}${status}`, this.style(14, '#ffe3a3', { fontStyle: 'bold' })).setOrigin(0.5, 0);
    const button = makeButton(s, 0, 14, 170, 36, `拆除（退 ${refund} 香火）`, () => s.demolish(tower), { size: 14, depth: 0 });
    this.towerMenu = s.add.container(x, y, [bg, title, button]).setDepth(54);
    this.towerMenu.tower = tower;
  }

  hideTowerMenu() {
    this.towerMenu?.destroy();
    this.towerMenu = null;
  }

  // ---------- 新手提示：指向某一格的脈動光圈＋說明泡泡 ----------
  showHint(text, x, y, { ring = true } = {}) {
    this.hideHint();
    const s = this.scene;
    const items = [];
    if (ring) {
      const tile = s.add.rectangle(x, y, 60, 60, 0xffd166, 0.28).setStrokeStyle(3, 0xffd166, 0.9);
      s.tweens.add({ targets: tile, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
      items.push(tile);
      const pulse = s.add.circle(x, y, 30).setStrokeStyle(4, 0xffd166, 1);
      s.tweens.add({ targets: pulse, scale: 1.35, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 });
      items.push(pulse);
    }
    const label = s.add.text(0, 0, text, this.style(15, '#3a1c0c', { fontStyle: 'bold', align: 'center', wordWrap: { width: 260, useAdvancedWrap: true } })).setOrigin(0.5);
    const w = label.width + 28;
    const h = label.height + 18;
    const by = y - (ring ? 70 : 0);
    const bx = Math.max(w / 2 + 8, Math.min(WIDTH - w / 2 - 8, x));
    const bubble = s.add.graphics();
    bubble.fillStyle(0xfff2c4, 0.97).fillRoundedRect(bx - w / 2, by - h / 2, w, h, 10);
    bubble.lineStyle(3, 0xb8322a, 1).strokeRoundedRect(bx - w / 2, by - h / 2, w, h, 10);
    if (ring) bubble.fillStyle(0xfff2c4, 0.97).fillTriangle(x - 10, by + h / 2 - 1, x + 10, by + h / 2 - 1, x, by + h / 2 + 14);
    label.setPosition(bx, by);
    items.push(bubble, label);
    this.hint = s.add.container(0, 0, items).setDepth(57);
    s.tweens.add({ targets: [bubble, label], y: '-=4', duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  hideHint() {
    if (this.hint) {
      this.scene.tweens.killTweensOf(this.hint.list);
      this.hint.destroy();
    }
    this.hint = null;
  }

  // ---------- 新妖魔登場介紹 ----------
  introduceEnemy(type) {
    const s = this.scene;
    const def = ENEMIES[type];
    const x = WIDTH / 2;
    const y = MAP_Y + 64;
    const bg = s.add.graphics();
    bg.fillStyle(0x1f1714, 0.92).fillRoundedRect(-250, -36, 500, 72, 12);
    bg.lineStyle(2, def.elite ? 0xff8a7a : 0xc89a5a, 1).strokeRoundedRect(-250, -36, 500, 72, 12);
    const icon = s.add.image(-212, 22, `enemy_${type}`).setOrigin(0.5, 1);
    icon.setScale(56 / Math.max(icon.width, icon.height));
    const title = s.add.text(-176, -26, `新妖魔：${def.name}`, this.style(16, def.elite ? '#ff9a8a' : '#ffd166', { fontStyle: 'bold' }));
    const tip = s.add.text(-176, -2, def.tip ?? '', this.style(13, '#f7ecd9', { wordWrap: { width: 410, useAdvancedWrap: true } }));
    const panel = s.add.container(x, y - 20, [bg, icon, title, tip]).setDepth(56).setAlpha(0);
    s.tweens.add({ targets: panel, y, alpha: 1, duration: 250, ease: 'Back.Out' });
    s.tweens.add({ targets: panel, alpha: 0, delay: 5200, duration: 400, onComplete: () => panel.destroy() });
  }

  // ---------- 大標題 ----------
  banner(title, sub = '', color = '#ffe3a3') {
    const s = this.scene;
    const t = s.add.text(WIDTH / 2, MID_Y - 20, title, this.style(40, color, { fontStyle: 'bold', stroke: '#1a1210', strokeThickness: 8 })).setOrigin(0.5).setDepth(58);
    const st = s.add.text(WIDTH / 2, MID_Y + 26, sub, this.style(16, '#f7ecd9', { stroke: '#1a1210', strokeThickness: 5 })).setOrigin(0.5).setDepth(58);
    for (const obj of [t, st]) {
      obj.setAlpha(0);
      s.tweens.add({ targets: obj, alpha: 1, duration: 200, yoyo: true, hold: 1300, onComplete: () => obj.destroy() });
    }
  }

  // ---------- 獎勵 ----------
  showRewards(options, onPick) {
    this.closeModal();
    const s = this.scene;
    const items = [s.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.75).setInteractive()];
    items.push(s.add.text(WIDTH / 2, 92, `第 ${s.waveIndex + 1} 波擊退！`, this.style(32, '#ffd166', { fontStyle: 'bold', stroke: '#3a1410', strokeThickness: 6 })).setOrigin(0.5));
    items.push(s.add.text(WIDTH / 2, 132, '選一項獎勵，效果持續到本局結束', this.style(15, '#e8d6b8')).setOrigin(0.5));
    options.forEach((opt, i) => {
      const x = WIDTH / 2 + (i - 1) * 270;
      const frame = s.add.graphics();
      frame.fillStyle(0x2a1a12, 0.95).fillRoundedRect(x - 122, 160, 244, 400, 14);
      frame.lineStyle(2, 0xc89a5a, 1).strokeRoundedRect(x - 122, 160, 244, 400, 14);
      items.push(frame);
      if (opt.type === 'add') {
        items.push(s.add.text(x, 180, '加入牌庫', this.style(15, '#9be36b', { fontStyle: 'bold' })).setOrigin(0.5));
        items.push(createCardFace(s, { id: opt.cardId, plus: false }, { w: 186 }).setPosition(x, 330));
      } else {
        const upgrade = opt.type === 'upgrade';
        items.push(s.add.text(x, 180, upgrade ? '強化' : '精簡', this.style(15, upgrade ? '#9be36b' : '#ff9a8a', { fontStyle: 'bold' })).setOrigin(0.5));
        items.push(s.add.image(x, 290, 'ui_medal').setDisplaySize(120, 120));
        items.push(s.add.text(x, 288, upgrade ? '＋' : '－', this.style(64, upgrade ? '#1d5a12' : '#8a1a0c', { fontStyle: 'bold' })).setOrigin(0.5));
        items.push(s.add.text(x, 384, upgrade ? '升級一張卡' : '刪除一張卡', this.style(21, '#fff1d6', { fontStyle: 'bold' })).setOrigin(0.5));
        items.push(s.add.text(x, 414, upgrade ? '選一張卡，費用永久 -1' : '牌庫更精簡，更常抽到好牌', this.style(14, '#e8d6b8', { wordWrap: { width: 200, useAdvancedWrap: true }, align: 'center' })).setOrigin(0.5, 0));
      }
      items.push(makeButton(s, x, 522, 160, 40, '選這個', () => onPick(opt), { size: 16, depth: 0 }));
    });
    this.modal = s.add.container(0, 0, items).setDepth(70);
  }

  // ---------- 法寶三選一 ----------
  showRelics(options, onPick) {
    this.closeModal();
    const s = this.scene;
    const items = [s.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.78).setInteractive()];
    items.push(s.add.text(WIDTH / 2, 110, '廟裡供奉了新的法寶', this.style(30, '#ffd166', { fontStyle: 'bold', stroke: '#3a1410', strokeThickness: 6 })).setOrigin(0.5));
    items.push(s.add.text(WIDTH / 2, 150, '選一個帶在身上，效果持續到本局結束', this.style(15, '#e8d6b8')).setOrigin(0.5));
    options.forEach((id, i) => {
      const relic = RELICS[id];
      const x = WIDTH / 2 + (i - (options.length - 1) / 2) * 290;
      const frame = s.add.graphics();
      frame.fillStyle(0x2a1a12, 0.95).fillRoundedRect(x - 128, 190, 256, 320, 14);
      frame.lineStyle(2, 0xf2c14e, 1).strokeRoundedRect(x - 128, 190, 256, 320, 14);
      items.push(frame);
      items.push(s.add.image(x, 270, 'ui_medal').setDisplaySize(112, 112));
      items.push(s.add.text(x, 268, relic.glyph, this.style(50, '#5a1a0c', { fontStyle: 'bold' })).setOrigin(0.5));
      items.push(s.add.text(x, 348, relic.name, this.style(22, '#fff1d6', { fontStyle: 'bold' })).setOrigin(0.5));
      items.push(s.add.text(x, 378, relic.desc, this.style(15, '#e8d6b8', { wordWrap: { width: 216, useAdvancedWrap: true }, align: 'center', lineSpacing: 3 })).setOrigin(0.5, 0));
      items.push(makeButton(s, x, 476, 160, 40, '帶這個', () => onPick(id), { size: 16, depth: 0 }));
    });
    if (s.relics.length) {
      const owned = s.relics.map((id) => RELICS[id].name).join('、');
      items.push(s.add.text(WIDTH / 2, 560, `已有法寶：${owned}`, this.style(14, '#b9a98f')).setOrigin(0.5));
    }
    this.modal = s.add.container(0, 0, items).setDepth(70);
  }

  showDeckPicker(master, mode, onPick, onCancel) {
    this.closeModal();
    const s = this.scene;
    const items = [s.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.8).setInteractive()];
    items.push(s.add.text(WIDTH / 2, 70, mode === 'upgrade' ? '選一張卡升級（費用 -1）' : '選一張卡從牌庫刪除', this.style(24, '#ffe3a3', { fontStyle: 'bold' })).setOrigin(0.5));
    const perRow = 9;
    const w = 104;
    const h = Math.round((w * 558) / 420);
    master.forEach((card, i) => {
      const x = WIDTH / 2 + ((i % perRow) - (perRow - 1) / 2) * (w + 14);
      const y = 120 + h / 2 + Math.floor(i / perRow) * (h + 14);
      const allowed = mode === 'remove' || (!card.plus && CARDS[card.id].cost > 0);
      const face = createCardFace(s, card, { w, h }).setPosition(x, y).setAlpha(allowed ? 1 : 0.3);
      if (allowed) {
        face.setInteractive({ useHandCursor: true });
        face.on('pointerup', () => onPick(card.uid));
        face.on('pointerover', () => face.setScale(1.06));
        face.on('pointerout', () => face.setScale(1));
      }
      items.push(face);
    });
    items.push(makeButton(s, WIDTH / 2, HEIGHT - 50, 160, 40, '返回', onCancel, { size: 15, depth: 0 }));
    this.modal = s.add.container(0, 0, items).setDepth(70);
  }

  showEnd(win, lines, onRestart, onMenu) {
    this.closeModal();
    this.hidePrep();
    this.hideHint();
    const s = this.scene;
    const items = [s.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.78).setInteractive()];
    if (win) {
      // 勝利：以煙火卡圖當背景，慢慢放大
      const fireworks = s.add.image(WIDTH / 2, HEIGHT / 2, 'art_fireworks').setAlpha(0.5);
      fireworks.setScale(Math.max(WIDTH / fireworks.width, HEIGHT / fireworks.height));
      s.tweens.add({ targets: fireworks, scale: fireworks.scale * 1.08, duration: 6000 });
      items.push(fireworks, s.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.35));
    }
    items.push(s.add.text(WIDTH / 2, 220, win ? '廟口守住了！' : '土地公廟失守了…', this.style(46, win ? '#ffe3a3' : '#ff8a7a', { fontStyle: 'bold' })).setOrigin(0.5));
    items.push(s.add.text(WIDTH / 2, 300, lines.join('\n'), this.style(17, '#f7ecd9', { align: 'center', lineSpacing: 8 })).setOrigin(0.5, 0));
    items.push(makeButton(s, WIDTH / 2 - 110, 470, 190, 46, '再玩一次', onRestart, { size: 17, depth: 0 }));
    items.push(makeButton(s, WIDTH / 2 + 110, 470, 190, 46, '回主選單', onMenu, { size: 17, depth: 0 }));
    this.modal = s.add.container(0, 0, items).setDepth(80);
  }

  closeModal() {
    this.modal?.destroy();
    this.modal = null;
  }

  setPaused(paused) {
    if (paused && !this.pauseLayer) {
      const s = this.scene;
      const dim = s.add.rectangle(WIDTH / 2, MID_Y, WIDTH, MAP_BOTTOM - MAP_Y, 0x0b0806, 0.55);
      const t = s.add.text(WIDTH / 2, MID_Y - 30, '暫停中\n按空白鍵繼續', this.style(30, '#ffe3a3', { align: 'center', fontStyle: 'bold' })).setOrigin(0.5);
      const settings = makeButton(s, WIDTH / 2, MID_Y + 54, 150, 40, '設定', () => s.openSettings(), { size: 16, depth: 0 });
      this.pauseLayer = s.add.container(0, 0, [dim, t, settings]).setDepth(65);
    } else if (!paused && this.pauseLayer) {
      this.pauseLayer.destroy();
      this.pauseLayer = null;
    }
  }
}
