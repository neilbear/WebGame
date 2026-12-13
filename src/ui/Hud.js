import { WIDTH, MAP_Y } from '../config.js';
import { RELICS } from '../data/relics.js';
import { makeButton, makePanel } from './widgets.js';

const RELIC_X = 412;
const RELIC_GAP = 32;

// 頂部狀態列：廟生命、法寶、波次、妖魔數、守護數、設定、暫停與速度。
export class Hud {
  constructor(scene) {
    this.scene = scene;
    makePanel(scene, 'ui_wood', WIDTH / 2, MAP_Y / 2 - 2, WIDTH + 16, MAP_Y + 8).setDepth(45);
    const style = (size, color = '#f7ecd9') => ({ fontFamily: scene.fontFamily, fontSize: `${size}px`, color, stroke: '#2a160a', strokeThickness: 3 });
    scene.add.text(26, 13, '廟口保衛戰', { ...style(21, '#ffd166'), fontStyle: 'bold' }).setDepth(46);
    this.templeText = scene.add.text(180, 7, '', style(12, '#e8d6b8')).setDepth(46);
    this.hpText = scene.add.text(180, 23, '', style(16)).setDepth(46);
    this.hpBar = scene.add.graphics().setDepth(46);
    this.waveText = scene.add.text(WIDTH / 2, 8, '', { ...style(17), fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(46);
    this.waveSub = scene.add.text(WIDTH / 2, 30, '', style(12, '#e8d6b8')).setOrigin(0.5, 0).setDepth(46);
    this.towerText = scene.add.text(850, 16, '', style(14, '#f7ecd9')).setDepth(46);
    this.settingsButton = makeButton(scene, 1010, 26, 70, 32, '設定', () => scene.openSettings(), { size: 14, depth: 46 });
    this.pauseButton = makeButton(scene, 1100, 26, 92, 32, '暫停 ␣', () => scene.togglePause(), { size: 14, depth: 46 });
    this.speedButton = makeButton(scene, 1206, 26, 92, 32, '1× · F', () => scene.toggleSpeed(), { size: 14, depth: 46 });
    this.relicIcons = [];
    this.relicCount = -1;
    this.tooltip = scene.add.text(0, 0, '', {
      fontFamily: scene.fontFamily, fontSize: '13px', color: '#fff4dc', backgroundColor: '#1f1714ee', padding: { x: 8, y: 5 },
      wordWrap: { width: 260, useAdvancedWrap: true },
    }).setDepth(64).setVisible(false);
  }

  // 已拿到的法寶：圓形徽章，滑過顯示名稱與效果
  rebuildRelics() {
    const s = this.scene;
    for (const icon of this.relicIcons) icon.destroy();
    this.relicIcons = s.relics.map((id, i) => {
      const relic = RELICS[id];
      const x = RELIC_X + i * RELIC_GAP;
      const disc = s.add.circle(0, 0, 13, 0x5a1a0c).setStrokeStyle(2, 0xf2c14e);
      const glyph = s.add.text(0, 0, relic.glyph, {
        fontFamily: s.fontFamily, fontSize: '14px', color: '#ffe3a3', fontStyle: 'bold',
      }).setOrigin(0.5);
      const icon = s.add.container(x, 26, [disc, glyph]).setSize(28, 28).setDepth(46);
      icon.setInteractive();
      icon.on('pointerover', () => {
        this.tooltip.setText(`${relic.name}\n${relic.desc}`).setPosition(Math.max(8, x - 20), MAP_Y + 6).setVisible(true);
      });
      icon.on('pointerout', () => this.tooltip.setVisible(false));
      return icon;
    });
    this.relicCount = s.relics.length;
  }

  update() {
    const s = this.scene;
    const max = s.rules.templeMax;
    this.templeText.setText(s.levelLabel ? `${s.templeName} ${s.levelLabel}` : s.templeName);
    this.hpText.setText(`♥ ${s.templeHp} / ${max}`);
    this.hpBar.clear();
    this.hpBar.fillStyle(0x2a160a, 1).fillRect(268, 30, 120, 8);
    this.hpBar.fillStyle(s.templeHp > max * 0.3 ? 0x8be36b : 0xff5a4a, 1).fillRect(268, 30, 120 * (s.templeHp / max), 8);
    const wave = s.waveDef(s.waveIndex);
    this.waveText.setText(`第 ${s.waveIndex + 1} / ${s.waveCount} 波・${wave?.name ?? ''}`);
    const phaseLabel = { prep: '整備中', combat: `妖魔剩 ${s.remainingEnemies()}`, reward: '選擇獎勵', end: '結束' }[s.phase] ?? '';
    this.waveSub.setText(phaseLabel);
    this.towerText.setText(`守護 ${s.towers.length} / ${s.rules.maxTowers}`);
    this.speedButton.label.setText(`${s.speed}× · F`);
    this.pauseButton.label.setText(s.paused ? '繼續 ␣' : '暫停 ␣');
    if (this.relicCount !== s.relics.length) this.rebuildRelics();
  }
}
