import { WIDTH, HEIGHT, HAND_Y, MAP_Y } from '../config.js';
import { peekNext } from '../logic/deck.js';
import { createCardFace, makePanel } from './widgets.js';

const CARD_W = 108;
const CARD_W_SMALL = 96; // 手牌 7 張時縮小，避免蓋到金爐
const GAP = 10;
const CARD_Y = HAND_Y + 79;
const PREVIEW_W = 230;
const NEXT_X = 1192;
const BURN_X = 1070;
const BURN_Y = HAND_Y + 74;
const BURN_W = 92;
const BURN_H = 120;

// 底部手牌區：香火、手牌、金爐、下一張預告與牌堆數量；滑過手牌會放大顯示完整說明。
export class Hand {
  constructor(scene) {
    this.scene = scene;
    this.faces = [];
    this.signature = '';
    makePanel(scene, 'ui_wood', WIDTH / 2, HAND_Y + (HEIGHT - HAND_Y) / 2 + 2, WIDTH + 16, HEIGHT - HAND_Y + 8).setDepth(45);
    const style = (size, color = '#f7ecd9') => ({ fontFamily: scene.fontFamily, fontSize: `${size}px`, color, stroke: '#2a160a', strokeThickness: 3 });
    scene.add.image(70, HAND_Y + 58, 'ui_medal').setDisplaySize(78, 78).setDepth(46);
    this.energyText = scene.add.text(70, HAND_Y + 57, '', {
      fontFamily: scene.fontFamily, fontSize: '34px', color: '#5a1a0c', fontStyle: 'bold', stroke: '#fff2c4', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(47);
    scene.add.text(124, HAND_Y + 30, '香火', style(16, '#ffd98a')).setDepth(46);
    this.capText = scene.add.text(124, HAND_Y + 54, '', style(12, '#e8d6b8')).setDepth(46);
    this.energyBar = scene.add.graphics().setDepth(46);
    this.hint = scene.add.text(26, HAND_Y + 126, '拖曳出牌 · 數字鍵選牌 · 右鍵取消 · 點守護可拆除', style(11, '#d9c7a8')).setDepth(46);
    scene.add.text(NEXT_X, HAND_Y + 14, '下一張', style(12, '#ffd98a')).setOrigin(0.5, 0).setDepth(46);
    this.pileText = scene.add.text(NEXT_X, HAND_Y + 132, '', style(11, '#e8d6b8')).setOrigin(0.5, 0).setDepth(46);
    this.nextFace = null;
    this.nextSig = '';
    this.preview = null;
    this.buildBurner(style);
  }

  // ---------- 金爐 ----------
  buildBurner(style) {
    const s = this.scene;
    const g = s.add.graphics();
    // 爐身：紅銅色鼎，三隻腳，金色邊
    g.fillStyle(0x3a1408, 1).fillRect(-30, 30, 8, 14).fillRect(22, 30, 8, 14).fillRect(-4, 32, 8, 12);
    g.fillStyle(0x8a2c14, 1).fillRoundedRect(-38, -2, 76, 40, { tl: 4, tr: 4, bl: 18, br: 18 });
    g.lineStyle(3, 0xf2c14e, 1).strokeRoundedRect(-38, -2, 76, 40, { tl: 4, tr: 4, bl: 18, br: 18 });
    g.fillStyle(0xf2c14e, 1).fillRect(-44, -8, 88, 8);
    g.fillStyle(0x5a1a0c, 1).fillRect(-40, -6, 80, 4);
    g.fillStyle(0xf2c14e, 1).fillCircle(-46, 6, 5).fillCircle(46, 6, 5);
    const label = s.add.text(0, 17, '金爐', { ...style(15, '#ffe3a3'), fontStyle: 'bold' }).setOrigin(0.5);
    // 火焰：三團疊起來的橢圓，緩慢晃動
    const flame = s.add.container(0, -10, [
      s.add.ellipse(0, -14, 40, 40, 0xe0452f, 0.9),
      s.add.ellipse(0, -10, 26, 30, 0xffa03c, 0.95),
      s.add.ellipse(0, -6, 14, 18, 0xffe08a, 1),
    ]);
    s.tweens.add({ targets: flame, scaleY: 1.15, scaleX: 0.92, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.burnCover = s.add.text(0, -24, '', { ...style(22, '#ffffff'), fontStyle: 'bold' }).setOrigin(0.5);
    const caption = s.add.text(0, 50, '丟進來換新牌', style(11, '#d9c7a8')).setOrigin(0.5);
    this.burnHighlight = s.add.rectangle(0, 4, BURN_W, BURN_H, 0xffd166, 0.18).setStrokeStyle(2, 0xffd166, 0.9).setVisible(false);
    this.burner = s.add.container(BURN_X, BURN_Y, [this.burnHighlight, flame, g, label, this.burnCover, caption]).setDepth(46);
    this.flame = flame;
    this.burner.setSize(BURN_W, BURN_H).setInteractive({ useHandCursor: true });
    this.burner.on('pointerup', () => {
      // 拖曳放開由場景處理；這裡只處理「先選牌再點金爐」
      if (s.drag) return;
      if (s.selectedUid) s.burnCard(s.selectedUid);
      else s.fx.toast('先選一張牌（點一下或按數字鍵），再點金爐就能燒掉換新牌');
    });
  }

  isOverBurner(x, y) {
    return Math.abs(x - BURN_X) <= BURN_W / 2 && Math.abs(y - (BURN_Y + 4)) <= BURN_H / 2;
  }

  burnFx(refilled) {
    const s = this.scene;
    s.fx.burst(BURN_X, BURN_Y - 24, 40, 0xffa03c, 380);
    s.fx.floatText(BURN_X, BURN_Y - 56, refilled ? '燒掉，換一張' : '燒掉了', '#ffd166', 15);
  }

  updateBurner() {
    const s = this.scene;
    const left = s.burnLeftMs();
    this.burnCover.setText(left > 0 ? String(Math.ceil(left / 1000)) : '');
    this.flame.setAlpha(left > 0 ? 0.35 : 1);
    const ap = s.input.activePointer;
    const dragging = s.drag?.moved;
    this.burnHighlight.setVisible(Boolean((dragging || s.selectedUid) && left <= 0));
    this.burnHighlight.setFillStyle(0xffd166, dragging && this.isOverBurner(ap.worldX, ap.worldY) ? 0.4 : 0.15);
  }

  update() {
    const s = this.scene;
    const hand = s.pile?.hand ?? [];
    const sig = hand.map((c) => c.uid + (c.plus ? '+' : '')).join(',') + `|${s.relics.length}`;
    if (sig !== this.signature) this.rebuild(hand, sig);

    this.energyText.setText(String(Math.floor(s.energy)));
    const { energyMax, regenMs } = s.rules;
    this.capText.setText(`上限 ${energyMax}`);
    this.energyBar.clear();
    const segW = energyMax > 10 ? 12 : 15;
    for (let i = 0; i < energyMax; i += 1) {
      const x = 26 + i * (segW + 2);
      const filled = i < Math.floor(s.energy);
      const partial = i === Math.floor(s.energy) && s.phase === 'combat' ? s.energyAcc / regenMs : 0;
      this.energyBar.fillStyle(0x2a160a, 0.9).fillRect(x, HAND_Y + 104, segW, 12);
      if (filled) this.energyBar.fillStyle(0xffb347, 1).fillRect(x, HAND_Y + 104, segW, 12);
      else if (partial > 0) this.energyBar.fillStyle(0x9a6a32, 1).fillRect(x, HAND_Y + 104, segW * partial, 12);
    }

    for (const face of this.faces) {
      const affordable = s.costOf(face.card) <= s.energy;
      const selected = s.selectedUid === face.card.uid || s.drag?.uid === face.card.uid;
      face.setAlpha(affordable ? 1 : 0.5);
      face.y = face.homeY - (selected ? 16 : 0);
      face.setVisible(!(s.drag?.moved && s.drag.uid === face.card.uid));
    }
    if (s.drag?.moved) this.hidePreview();

    const next = s.pile ? peekNext(s.pile) : null;
    const nextSig = next ? next.uid + (next.plus ? '+' : '') : '';
    if (nextSig !== this.nextSig) {
      this.nextSig = nextSig;
      this.nextFace?.destroy();
      this.nextFace = next ? createCardFace(s, next, { w: 72 }).setPosition(NEXT_X, HAND_Y + 82).setDepth(46).setAlpha(0.9) : null;
    }
    if (s.pile) this.pileText.setText(`牌庫 ${s.pile.draw.length}・棄 ${s.pile.discard.length}`);
    this.updateBurner();
  }

  rebuild(hand, sig) {
    this.signature = sig;
    this.hidePreview();
    for (const f of this.faces) f.destroy();
    this.faces = [];
    const w = hand.length > 6 ? CARD_W_SMALL : CARD_W;
    const total = hand.length * w + (hand.length - 1) * GAP;
    // 手牌置中，但右緣不能超過金爐
    const startX = Math.min(WIDTH / 2 - total / 2, BURN_X - BURN_W / 2 - 14 - total) + w / 2;
    hand.forEach((card, i) => {
      const face = createCardFace(this.scene, card, { w, hotkey: String(i + 1) });
      face.card = card;
      face.homeY = CARD_Y;
      const x = startX + i * (w + GAP);
      face.setPosition(x, CARD_Y).setDepth(47);
      face.setInteractive({ useHandCursor: true });
      face.on('pointerdown', (pointer) => this.scene.beginCardPress(card.uid, pointer));
      face.on('pointerover', () => { if (!this.scene.drag?.moved) this.showPreview(card, x); });
      face.on('pointerout', () => this.hidePreview());
      this.faces.push(face);
    });
  }

  showPreview(card, x) {
    this.hidePreview();
    const face = createCardFace(this.scene, card, { w: PREVIEW_W });
    const px = Math.max(PREVIEW_W / 2 + 10, Math.min(WIDTH - PREVIEW_W / 2 - 10, x));
    const py = Math.max(MAP_Y + face.cardH / 2 + 6, HAND_Y - face.cardH / 2 - 6);
    this.preview = face.setPosition(px, py).setDepth(62);
  }

  hidePreview() {
    this.preview?.destroy();
    this.preview = null;
  }
}
