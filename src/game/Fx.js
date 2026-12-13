import { WIDTH, MAP_Y } from '../config.js';

// 簡單的色塊特效；之後換成正式素材與 pixelfx 時只需改這裡。
export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.toastText = scene.add.text(WIDTH / 2, MAP_Y + 14, '', {
      fontFamily: scene.fontFamily, fontSize: '16px', color: '#fff4dc', backgroundColor: '#2b1d16cc', padding: { x: 12, y: 6 },
    }).setOrigin(0.5, 0).setDepth(60).setVisible(false);
  }

  ring(x, y, radius, color, duration = 400) {
    const g = this.scene.add.circle(x, y, radius).setStrokeStyle(3, color, 0.9).setDepth(20);
    this.scene.tweens.add({ targets: g, alpha: 0, scale: 1.08, duration, onComplete: () => g.destroy() });
  }

  burst(x, y, radius, color, duration = 300) {
    const g = this.scene.add.circle(x, y, radius, color, 0.45).setDepth(20).setScale(0.3);
    this.scene.tweens.add({ targets: g, scale: 1, alpha: 0, duration, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
  }

  slash(x1, y1, x2, y2, color) {
    const g = this.scene.add.line(0, 0, x1, y1, x2, y2, color, 0.9).setOrigin(0).setLineWidth(3).setDepth(19);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 140, onComplete: () => g.destroy() });
  }

  beam(x1, y1, x2, y2, color) {
    const g = this.scene.add.graphics().setDepth(19);
    g.lineStyle(10, color, 0.35).lineBetween(x1, y1, x2, y2);
    g.lineStyle(3, 0xffffff, 0.95).lineBetween(x1, y1, x2, y2);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  bolt(x1, y1, x2, y2) {
    const g = this.scene.add.graphics().setDepth(21);
    const steps = 6;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      pts.push({ x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 18, y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 18 });
    }
    pts.push({ x: x2, y: y2 });
    g.lineStyle(6, 0xc6a8ff, 0.4).strokePoints(pts);
    g.lineStyle(2, 0xffffff, 1).strokePoints(pts);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  sparks(x, y, color) {
    for (let i = 0; i < 8; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const d = 18 + Math.random() * 22;
      const dot = this.scene.add.rectangle(x, y, 4, 4, color).setDepth(21).setAngle(Math.random() * 90);
      this.scene.tweens.add({ targets: dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - 8, alpha: 0, duration: 260 + Math.random() * 160, onComplete: () => dot.destroy() });
    }
  }

  puff(x, y, color, radius) {
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI * 2 * i) / 6;
      const dot = this.scene.add.circle(x, y, Math.max(3, radius * 0.3), color).setDepth(18);
      this.scene.tweens.add({
        targets: dot, x: x + Math.cos(a) * radius * 1.6, y: y + Math.sin(a) * radius * 1.6, alpha: 0, duration: 320, onComplete: () => dot.destroy(),
      });
    }
  }

  floatText(x, y, text, color = '#ffffff', size = 14) {
    const t = this.scene.add.text(x, y, text, {
      fontFamily: this.scene.fontFamily, fontSize: `${size}px`, color, stroke: '#1a1210', strokeThickness: 4, fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(40);
    this.scene.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  toast(text) {
    // 整備面板開著時，提示改到面板下方，避免蓋住標題
    const overlays = this.scene.overlays;
    this.toastText.setY(overlays?.prep ? overlays.prepBottom + 8 : MAP_Y + 14);
    this.toastText.setText(text).setVisible(true).setAlpha(1);
    this.scene.tweens.killTweensOf(this.toastText);
    this.scene.tweens.add({ targets: this.toastText, alpha: 0, delay: 1600, duration: 400, onComplete: () => this.toastText.setVisible(false) });
  }
}
