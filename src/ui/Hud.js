import { WIDTH, MAP_Y, TEMPLE_HP, MAX_TOWERS } from '../config.js';
import { WAVES } from '../data/waves.js';
import { makeButton, makePanel } from './widgets.js';
import { audio } from '../audio/Audio.js';

// 頂部狀態列：廟生命、波次、妖魔數、守護數、暫停與速度。
export class Hud {
  constructor(scene) {
    this.scene = scene;
    makePanel(scene, 'ui_wood', WIDTH / 2, MAP_Y / 2 - 2, WIDTH + 16, MAP_Y + 8).setDepth(45);
    const style = (size, color = '#f7ecd9') => ({ fontFamily: scene.fontFamily, fontSize: `${size}px`, color, stroke: '#2a160a', strokeThickness: 3 });
    scene.add.text(26, 13, '廟口保衛戰', { ...style(21, '#ffd166'), fontStyle: 'bold' }).setDepth(46);
    scene.add.text(180, 7, '土地公廟', style(12, '#e8d6b8')).setDepth(46);
    this.hpText = scene.add.text(180, 23, '', style(16)).setDepth(46);
    this.hpBar = scene.add.graphics().setDepth(46);
    this.waveText = scene.add.text(WIDTH / 2, 8, '', { ...style(17), fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(46);
    this.waveSub = scene.add.text(WIDTH / 2, 30, '', style(12, '#e8d6b8')).setOrigin(0.5, 0).setDepth(46);
    this.towerText = scene.add.text(850, 16, '', style(14, '#f7ecd9')).setDepth(46);
    this.muteButton = makeButton(scene, 1010, 26, 70, 32, '♪ M', () => scene.toggleMute(), { size: 14, depth: 46 });
    this.pauseButton = makeButton(scene, 1100, 26, 92, 32, '暫停 ␣', () => scene.togglePause(), { size: 14, depth: 46 });
    this.speedButton = makeButton(scene, 1206, 26, 92, 32, '1× · F', () => scene.toggleSpeed(), { size: 14, depth: 46 });
  }

  update() {
    const s = this.scene;
    this.hpText.setText(`♥ ${s.templeHp} / ${TEMPLE_HP}`);
    this.hpBar.clear();
    this.hpBar.fillStyle(0x2a160a, 1).fillRect(268, 30, 120, 8);
    this.hpBar.fillStyle(s.templeHp > 6 ? 0x8be36b : 0xff5a4a, 1).fillRect(268, 30, 120 * (s.templeHp / TEMPLE_HP), 8);
    const wave = WAVES[s.waveIndex];
    this.waveText.setText(`第 ${s.waveIndex + 1} / ${WAVES.length} 波・${wave?.name ?? ''}`);
    const phaseLabel = { prep: '整備中', combat: `妖魔剩 ${s.remainingEnemies()}`, reward: '選擇獎勵', end: '結束' }[s.phase] ?? '';
    this.waveSub.setText(phaseLabel);
    this.towerText.setText(`守護 ${s.towers.length} / ${MAX_TOWERS}`);
    this.speedButton.label.setText(`${s.speed}× · F`);
    this.pauseButton.label.setText(s.paused ? '繼續 ␣' : '暫停 ␣');
    this.muteButton.label.setText(audio.muted ? '靜音 M' : '♪ M');
  }
}
