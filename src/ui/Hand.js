import { WIDTH, HEIGHT, HAND_Y, ENERGY, MAP_Y } from '../config.js';
import { cardCost } from '../data/cards.js';
import { peekNext } from '../logic/deck.js';
import { createCardFace, makePanel } from './widgets.js';

const CARD_W = 108;
const GAP = 10;
const CARD_Y = HAND_Y + 79;
const PREVIEW_W = 230;

// 底部手牌區：香火、手牌、下一張預告與牌堆數量；滑過手牌會放大顯示完整說明。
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
    scene.add.text(124, HAND_Y + 54, `上限 ${ENERGY.max}`, style(12, '#e8d6b8')).setDepth(46);
    this.energyBar = scene.add.graphics().setDepth(46);
    this.hint = scene.add.text(26, HAND_Y + 126, '拖曳卡牌出牌 · 1–6 選牌 · 右鍵取消', style(11, '#d9c7a8')).setDepth(46);
    scene.add.text(1150, HAND_Y + 14, '下一張', style(12, '#ffd98a')).setOrigin(0.5, 0).setDepth(46);
    this.pileText = scene.add.text(1150, HAND_Y + 132, '', style(12, '#e8d6b8')).setOrigin(0.5, 0).setDepth(46);
    this.nextFace = null;
    this.nextSig = '';
    this.preview = null;
  }

  update() {
    const s = this.scene;
    const hand = s.pile?.hand ?? [];
    const sig = hand.map((c) => c.uid + (c.plus ? '+' : '')).join(',');
    if (sig !== this.signature) this.rebuild(hand, sig);

    this.energyText.setText(String(Math.floor(s.energy)));
    this.energyBar.clear();
    const segW = 15;
    for (let i = 0; i < ENERGY.max; i += 1) {
      const x = 26 + i * (segW + 2);
      const filled = i < Math.floor(s.energy);
      const partial = i === Math.floor(s.energy) && s.phase === 'combat' ? s.energyAcc / ENERGY.regenMs : 0;
      this.energyBar.fillStyle(0x2a160a, 0.9).fillRect(x, HAND_Y + 104, segW, 12);
      if (filled) this.energyBar.fillStyle(0xffb347, 1).fillRect(x, HAND_Y + 104, segW, 12);
      else if (partial > 0) this.energyBar.fillStyle(0x9a6a32, 1).fillRect(x, HAND_Y + 104, segW * partial, 12);
    }

    for (const face of this.faces) {
      const affordable = cardCost(face.card) <= s.energy;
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
      this.nextFace = next ? createCardFace(s, next, { w: 72 }).setPosition(1150, HAND_Y + 82).setDepth(46).setAlpha(0.9) : null;
    }
    if (s.pile) this.pileText.setText(`牌庫 ${s.pile.draw.length} · 棄牌 ${s.pile.discard.length}`);
  }

  rebuild(hand, sig) {
    this.signature = sig;
    this.hidePreview();
    for (const f of this.faces) f.destroy();
    this.faces = [];
    const total = hand.length * CARD_W + (hand.length - 1) * GAP;
    const startX = WIDTH / 2 - total / 2 + CARD_W / 2;
    hand.forEach((card, i) => {
      const face = createCardFace(this.scene, card, { w: CARD_W, hotkey: String(i + 1) });
      face.card = card;
      face.homeY = CARD_Y;
      const x = startX + i * (CARD_W + GAP);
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
