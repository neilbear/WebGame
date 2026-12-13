import Phaser from 'phaser';
import { CARDS, KIND_LABEL, cardCost } from '../data/cards.js';
import { ASSETS } from '../generated/assets.js';
import { audio } from '../audio/Audio.js';

// 九宮格面板：先用較大尺寸建立再縮小，讓邊框花紋保持比例。
export function makePanel(scene, key, x, y, w, h, { origin = 0.5 } = {}) {
  const s = ASSETS.nineSlice[key];
  const scale = Math.min(0.6, h / (s.t + s.b + 8), w / (s.l + s.r + 8));
  const panel = scene.add.nineslice(x, y, key, undefined, w / scale, h / scale, s.l, s.r, s.t, s.b);
  return panel.setScale(scale).setOrigin(origin);
}

export function makeButton(scene, x, y, w, h, label, onClick, { size = 16, depth = 50 } = {}) {
  const bg = makePanel(scene, 'ui_button', 0, 0, w, h);
  const text = scene.add.text(0, -1, label, {
    fontFamily: scene.fontFamily, fontSize: `${size}px`, color: '#fff4dc', fontStyle: 'bold', stroke: '#5a1a0c', strokeThickness: 3,
  }).setOrigin(0.5);
  const button = scene.add.container(x, y, [bg, text]).setSize(w, h).setDepth(depth);
  button.setInteractive({ useHandCursor: true });
  button.on('pointerover', () => bg.setTint(0xffe6c8));
  button.on('pointerout', () => bg.clearTint());
  button.on('pointerup', (pointer, lx, ly, event) => { event?.stopPropagation?.(); audio.play('click'); onClick(); });
  button.label = text;
  return button;
}

// 卡牌正面：卡框 + 插圖 + 名牌 + 左上金幣費用 + 文字框。
// 寬度 170 以上顯示完整說明，較小的卡（手牌）只顯示短說明。
export function createCardFace(scene, card, { w = 110, hotkey = null } = {}) {
  const def = CARDS[card.id];
  const L = ASSETS.cardFrame;
  const h = Math.round((w * L.h) / L.w);
  const left = -w / 2;
  const top = -h / 2;
  const items = [];
  // 插圖稍微內縮，保留卡框內緣的描邊
  const inset = w * 0.012;
  const ax = left + L.art.x * w + inset;
  const ay = top + L.art.y * h + inset;
  const aw = L.art.w * w - inset * 2;
  const ah = L.art.h * h - inset * 2;
  items.push(scene.add.image(0, 0, 'card_frame').setDisplaySize(w, h));
  items.push(scene.add.image(ax + aw / 2, ay + ah / 2, `art_${card.id}`).setDisplaySize(aw, ah));

  const full = w >= 170;
  items.push(scene.add.text(0, top + L.bannerY * h + h * 0.012, def.name + (card.plus ? '+' : ''), {
    fontFamily: scene.fontFamily, fontSize: `${Math.round(w * 0.112)}px`, color: card.plus ? '#1d5a12' : '#3a1c0c', fontStyle: 'bold',
  }).setOrigin(0.5));
  items.push(scene.add.text(ax + aw - 3, ay + ah - 3, KIND_LABEL[def.kind], {
    fontFamily: scene.fontFamily, fontSize: `${Math.max(9, Math.round(w * 0.075))}px`, color: '#fff4dc', backgroundColor: '#5a1a0ccc', padding: { x: 3, y: 1 },
  }).setOrigin(1, 1));
  const tx = left + L.text.x * w;
  const ty = top + L.text.y * h;
  const tw = L.text.w * w;
  const th = L.text.h * h;
  if (w >= 90) items.push(scene.add.text(tx + tw / 2, ty + th / 2, full ? def.desc : def.short, {
    fontFamily: scene.fontFamily,
    fontSize: `${full ? Math.round(w * 0.072) : Math.max(11, Math.round(w * 0.105))}px`,
    color: '#3a2a1a', align: 'center', fontStyle: full ? 'normal' : 'bold',
    wordWrap: { width: tw - 4, useAdvancedWrap: true }, lineSpacing: 2,
  }).setOrigin(0.5));
  const cost = scene.costOf ? scene.costOf(card) : cardCost(card);
  items.push(scene.add.text(left + L.coin.x * w, top + L.coin.y * h, String(cost), {
    fontFamily: scene.fontFamily, fontSize: `${Math.round(w * 0.17)}px`, color: card.plus ? '#1d5a12' : '#4a2200', fontStyle: 'bold',
    stroke: '#fff2c4', strokeThickness: 3,
  }).setOrigin(0.5));
  if (hotkey) {
    items.push(scene.add.text(w / 2 - 4, h / 2 - 3, hotkey, {
      fontFamily: scene.fontFamily, fontSize: '11px', color: '#ffe3a3', stroke: '#3a1c0c', strokeThickness: 3,
    }).setOrigin(1, 1));
  }
  const face = scene.add.container(0, 0, items).setSize(w, h);
  face.cardH = h;
  return face;
}

export function cardHeight(w) {
  return Math.round((w * ASSETS.cardFrame.h) / ASSETS.cardFrame.w);
}

export const Color = Phaser.Display.Color;
