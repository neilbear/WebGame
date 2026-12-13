import { TILE, MAX_LEVEL, MAX_TOWERS, ENERGY, tileCenter } from '../config.js';
import { CARDS } from '../data/cards.js';
import { damageEnemy, isTargetable } from './Enemies.js';
import { audio } from '../audio/Audio.js';

let nextTowerId = 1;

// ---------- 放置規則 ----------
export function checkTowerPlacement(scene, cardId, c, r) {
  const { board } = scene;
  if (board.isPath(c, r)) return { ok: false, reason: '守護只能放在路以外的空地' };
  if (board.isBlocked(c, r)) return { ok: false, reason: '這裡有障礙物' };
  const existing = scene.towers.find((t) => t.c === c && t.r === r);
  if (existing) {
    if (existing.type !== cardId) return { ok: false, reason: '這格已經有別的守護' };
    if (existing.level >= MAX_LEVEL) return { ok: false, reason: '已經是最高等級' };
    return { ok: true, upgrade: existing };
  }
  if (scene.towers.length >= MAX_TOWERS) return { ok: false, reason: `場上最多 ${MAX_TOWERS} 座守護` };
  return { ok: true };
}

export function checkBlockerPlacement(scene, c, r) {
  const idx = scene.board.pathIdx(c, r);
  if (idx < 0) return { ok: false, reason: '石敢當只能放在路上' };
  if (idx === 0 || idx >= scene.board.tiles.length - 1) return { ok: false, reason: '入口與廟前不能放' };
  const existing = scene.blockers.find((b) => b.c === c && b.r === r);
  if (existing) {
    if (existing.level >= MAX_LEVEL) return { ok: false, reason: '已經是最高等級' };
    return { ok: true, upgrade: existing };
  }
  return { ok: true };
}

// ---------- 建立 / 升級 ----------
const TOWER_HEIGHT = 72;

export function placeTower(scene, cardId, c, r) {
  const card = CARDS[cardId];
  const p = tileCenter(c, r);
  const shadow = scene.add.ellipse(0, 22, 46, 14, 0x000000, 0.32);
  const img = scene.add.image(0, 26, `tower_${cardId}`).setOrigin(0.5, 1);
  img.setScale(TOWER_HEIGHT / img.height);
  const pips = scene.add.text(0, 27, '●', {
    fontFamily: scene.fontFamily, fontSize: '10px', color: '#ffd166', stroke: '#2a160a', strokeThickness: 3,
  }).setOrigin(0.5, 0);
  const stunMark = scene.add.text(18, -30, '停', {
    fontFamily: scene.fontFamily, fontSize: '13px', color: '#ffffff', backgroundColor: '#b8322a', padding: { x: 3, y: 1 },
  }).setOrigin(0.5).setVisible(false);
  const sprite = scene.add.container(p.x, p.y, [shadow, img, pips, stunMark]).setDepth(6 + p.y / 1000);
  const tower = {
    id: nextTowerId++, type: cardId, card, spec: card.tower, level: 1, c, r, x: p.x, y: p.y,
    nextAt: scene.simTime + 300, disabledUntil: 0, haste: 0, sprite, img, pips, stunMark, baseScale: img.scaleX,
  };
  scene.towers.push(tower);
  scene.fx.ring(p.x, p.y + 10, 40, card.color, 300);
  scene.tweens.add({ targets: img, scaleY: { from: tower.baseScale * 0.6, to: tower.baseScale }, duration: 260, ease: 'Back.Out' });
  recomputeHaste(scene);
  return tower;
}

export function upgradeTower(scene, tower) {
  tower.level += 1;
  tower.pips.setText('●'.repeat(tower.level));
  tower.baseScale *= 1.08;
  tower.img.setScale(tower.baseScale);
  if (tower.level === MAX_LEVEL) tower.pips.setColor('#fff2a8');
  scene.tweens.add({ targets: tower.img, scaleY: { from: tower.baseScale * 1.2, to: tower.baseScale }, duration: 240, ease: 'Back.Out' });
  scene.fx.floatText(tower.x, tower.y - 50, `Lv${tower.level}`, '#ffe08a', 16);
  audio.play('upgrade');
  recomputeHaste(scene);
}

export function placeBlocker(scene, c, r) {
  const idx = scene.board.pathIdx(c, r);
  const p = tileCenter(c, r);
  const hp = CARDS.stone.blocker.hp[0];
  const shadow = scene.add.ellipse(0, 20, 40, 12, 0x000000, 0.3);
  const img = scene.add.image(0, 24, 'blocker_stone').setOrigin(0.5, 1);
  img.setScale(52 / img.height);
  const bar = scene.add.graphics();
  const sprite = scene.add.container(p.x, p.y, [shadow, img, bar]).setDepth(7 + p.y / 1000);
  const blocker = { c, r, idx, progress: scene.board.progressOfTile(idx), hp, maxHp: hp, level: 1, sprite, bar };
  scene.blockers.push(blocker);
  drawBlockerBar(blocker);
  return blocker;
}

export function upgradeBlocker(scene, blocker) {
  blocker.level += 1;
  const newMax = CARDS.stone.blocker.hp[blocker.level - 1];
  blocker.hp += newMax - blocker.maxHp;
  blocker.maxHp = newMax;
  drawBlockerBar(blocker);
  scene.fx.floatText(blocker.sprite.x, blocker.sprite.y - 40, `Lv${blocker.level}`, '#ffe08a', 16);
}

export function drawBlockerBar(b) {
  b.bar.clear();
  b.bar.fillStyle(0x10131a, 0.85).fillRect(-21, 27, 42, 6);
  b.bar.fillStyle(0xd8d0b8, 1).fillRect(-20, 28, 40 * Math.max(0, b.hp / b.maxHp), 4);
}

// 紅燈籠光環：每座塔取範圍內最強的燈籠加速。
export function recomputeHaste(scene) {
  for (const tower of scene.towers) {
    tower.haste = 0;
    for (const lantern of scene.towers) {
      if (lantern.type !== 'lantern' || lantern === tower) continue;
      if (Math.hypot(lantern.x - tower.x, lantern.y - tower.y) <= lantern.spec.range * TILE + 1) {
        tower.haste = Math.max(tower.haste, lantern.spec.haste[lantern.level - 1]);
      }
    }
  }
}

// ---------- 光環查詢（給妖魔移動用） ----------
export function windSlowAt(scene, x, y, t) {
  let slow = 0;
  for (const tower of scene.towers) {
    if (tower.type !== 'windlion' || t < tower.disabledUntil) continue;
    if (Math.hypot(tower.x - x, tower.y - y) <= tower.spec.range * TILE) slow = Math.max(slow, tower.spec.slow[tower.level - 1]);
  }
  return slow;
}

export function mirrorRevealsAt(scene, x, y) {
  return scene.towers.some((t) => t.type === 'mirror' && Math.hypot(t.x - x, t.y - y) <= t.spec.range * TILE);
}

// ---------- 攻擊 ----------
function findTarget(scene, tower, groundOnly) {
  const range = tower.spec.range * TILE;
  let best = null;
  for (const e of scene.enemies) {
    if (!isTargetable(e) || (groundOnly && e.def.flying)) continue;
    if (Math.hypot(e.x - tower.x, e.y - tower.y) > range + e.def.radius * 0.5) continue;
    if (!best || e.progress > best.progress) best = e;
  }
  return best;
}

export function updateTowers(scene, t) {
  for (const tower of scene.towers) {
    const disabled = t < tower.disabledUntil;
    if (disabled !== tower.wasDisabled) {
      tower.wasDisabled = disabled;
      if (disabled) tower.img.setTint(0x777788);
      else tower.img.clearTint();
    }
    tower.stunMark.setVisible(disabled);
    if (disabled || t < tower.nextAt) continue;
    const lv = tower.level - 1;
    const { spec } = tower;
    const cooldown = (spec.cooldown ?? 1000) / (1 + tower.haste);

    if (tower.type === 'lion') {
      const target = findTarget(scene, tower, true);
      if (!target) continue;
      scene.fx.slash(tower.x, tower.y - 20, target.x, target.y - 10, 0xffe2a8);
      bounce(scene, tower);
      audio.play('lion_bite');
      damageEnemy(scene, target, spec.damage[lv], 'lion');
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'firecracker') {
      const target = findTarget(scene, tower, false);
      if (!target) continue;
      const radius = spec.splash * TILE;
      const { x, y } = target;
      scene.fx.burst(x, y, radius, 0xff5a3c);
      scene.fx.sparks(x, y, 0xffc04a);
      audio.play('firecracker');
      bounce(scene, tower);
      for (const e of [...scene.enemies]) {
        if (!e.dead && Math.hypot(e.x - x, e.y - y) <= radius + e.def.radius * 0.5) damageEnemy(scene, e, spec.damage[lv], 'firecracker');
      }
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'mirror') {
      const target = findTarget(scene, tower, false);
      if (!target) continue;
      const len = spec.range * TILE;
      const dx = target.x - tower.x;
      const dy = target.y - tower.y;
      const d = Math.hypot(dx, dy) || 1;
      const ex = tower.x + (dx / d) * len;
      const ey = tower.y + (dy / d) * len;
      scene.fx.beam(tower.x, tower.y - 30, ex, ey, 0xfff2a8);
      audio.play('mirror_beam');
      bounce(scene, tower);
      for (const e of [...scene.enemies]) {
        if (e.dead) continue;
        if (distToSegment(e.x, e.y, tower.x, tower.y, ex, ey) <= spec.beamWidth / 2 + e.def.radius) damageEnemy(scene, e, spec.damage[lv], 'mirror');
      }
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'windlion') {
      const range = spec.range * TILE;
      const hits = scene.enemies.filter((e) => !e.dead && Math.hypot(e.x - tower.x, e.y - tower.y) <= range);
      if (!hits.length) continue;
      scene.fx.ring(tower.x, tower.y, range, 0xbfe9ff, 380);
      audio.play('wind');
      for (const e of hits) damageEnemy(scene, e, spec.damage[lv], 'wind');
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'incense') {
      if (scene.phase !== 'combat') continue;
      scene.energy = Math.min(ENERGY.max, scene.energy + 1);
      scene.fx.floatText(tower.x, tower.y - 30, '+1 香火', '#ffd166', 14);
      audio.play('coin');
      tower.nextAt = t + spec.period[lv];
    }
  }
}

function bounce(scene, tower) {
  scene.tweens.add({ targets: tower.img, scaleY: { from: tower.baseScale * 0.9, to: tower.baseScale }, duration: 140 });
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
