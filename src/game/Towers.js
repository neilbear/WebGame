import { TILE, MAX_LEVEL, tileCenter } from '../config.js';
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
    if (existing.level < MAX_LEVEL) return { ok: true, upgrade: existing };
    // Lv3 再疊同一張卡：發動神威
    if (isEmpowered(scene, existing)) return { ok: false, reason: '神威發動中，結束後才能再疊' };
    return { ok: true, empower: existing };
  }
  const max = scene.rules.maxTowers;
  if (scene.towers.length >= max) return { ok: false, reason: `場上最多 ${max} 座守護，可以點守護拆除` };
  return { ok: true };
}

export function checkBlockerPlacement(scene, c, r) {
  const idx = scene.board.pathIdx(c, r);
  if (idx < 0) return { ok: false, reason: '石敢當只能放在路上' };
  if (idx === 0 || idx >= scene.board.tiles.length - 1) return { ok: false, reason: '入口與廟前不能放' };
  const existing = scene.blockers.find((b) => b.c === c && b.r === r);
  if (existing) {
    if (existing.level < MAX_LEVEL) return { ok: true, upgrade: existing };
    // Lv3 再疊：神威，直接修回全滿
    if (existing.hp >= existing.maxHp) return { ok: false, reason: '石敢當完好無損，不用修' };
    return { ok: true, repair: existing };
  }
  return { ok: true };
}

// ---------- 射程與神威 ----------
export function rangeOf(scene, spec) {
  return (spec.range ?? 0) + (scene.hasRelic?.('farsight') ? 0.5 : 0);
}

export function isEmpowered(scene, tower) {
  return scene.simTime < (tower.empoweredUntil ?? 0);
}

// ---------- 建立 / 升級 ----------
const TOWER_HEIGHT = 72;

export function placeTower(scene, cardId, c, r, cost = 0) {
  const card = CARDS[cardId];
  const p = tileCenter(c, r);
  const glow = scene.add.ellipse(0, 2, 72, 92, 0xffd84a, 0.62).setStrokeStyle(4, 0xfff6c0, 1).setVisible(false);
  const shadow = scene.add.ellipse(0, 22, 46, 14, 0x000000, 0.32);
  const img = scene.add.image(0, 26, `tower_${cardId}`).setOrigin(0.5, 1);
  img.setScale(TOWER_HEIGHT / img.height);
  const pips = scene.add.text(0, 27, '●', {
    fontFamily: scene.fontFamily, fontSize: '10px', color: '#ffd166', stroke: '#2a160a', strokeThickness: 3,
  }).setOrigin(0.5, 0);
  const stunMark = scene.add.text(18, -30, '停', {
    fontFamily: scene.fontFamily, fontSize: '13px', color: '#ffffff', backgroundColor: '#b8322a', padding: { x: 3, y: 1 },
  }).setOrigin(0.5).setVisible(false);
  const sprite = scene.add.container(p.x, p.y, [glow, shadow, img, pips, stunMark]).setDepth(6 + p.y / 1000);
  const tower = {
    id: nextTowerId++, type: cardId, card, spec: card.tower, level: 1, c, r, x: p.x, y: p.y, spent: cost,
    nextAt: scene.simTime + 300, disabledUntil: 0, empoweredUntil: 0, haste: 0, sprite, img, glow, pips, stunMark, baseScale: img.scaleX,
  };
  scene.towers.push(tower);
  scene.fx.ring(p.x, p.y + 10, 40, card.color, 300);
  scene.tweens.add({ targets: img, scaleY: { from: tower.baseScale * 0.6, to: tower.baseScale }, duration: 260, ease: 'Back.Out' });
  recomputeHaste(scene);
  return tower;
}

export function upgradeTower(scene, tower, cost = 0) {
  tower.level += 1;
  tower.spent += cost;
  tower.pips.setText('●'.repeat(tower.level));
  tower.baseScale *= 1.08;
  tower.img.setScale(tower.baseScale);
  if (tower.level === MAX_LEVEL) tower.pips.setColor('#fff2a8');
  scene.tweens.add({ targets: tower.img, scaleY: { from: tower.baseScale * 1.2, to: tower.baseScale }, duration: 240, ease: 'Back.Out' });
  scene.fx.floatText(tower.x, tower.y - 50, `Lv${tower.level}`, '#ffe08a', 16);
  audio.play('upgrade');
  recomputeHaste(scene);
}

// 神威：Lv3 守護再疊同一張卡，一段時間內效果加倍（攻速、燈籠光環、香爐產量）。
export function empowerTower(scene, tower) {
  const ms = scene.rules.empowerMs;
  tower.empoweredUntil = scene.simTime + ms;
  scene.fx.ring(tower.x, tower.y, 52, 0xffd166, 500);
  scene.fx.floatText(tower.x, tower.y - 56, `神威！${ms / 1000} 秒`, '#ffe08a', 17);
  audio.play('upgrade');
}

export function demolishTower(scene, tower) {
  const refund = Math.floor(tower.spent / 2);
  scene.energy = Math.min(scene.rules.energyMax, scene.energy + refund);
  scene.towers = scene.towers.filter((t) => t !== tower);
  scene.fx.puff(tower.x, tower.y, 0x9aa3a8, 22);
  scene.fx.floatText(tower.x, tower.y - 40, refund ? `+${refund} 香火` : '拆除', '#ffd166', 16);
  audio.play('place_tower');
  scene.tweens.killTweensOf(tower.img);
  tower.sprite.destroy();
  tower.removed = true;
  recomputeHaste(scene);
  return refund;
}

export function refundOf(tower) {
  return Math.floor(tower.spent / 2);
}

function blockerHp(scene, level) {
  return CARDS.stone.blocker.hp[level - 1] * (scene.hasRelic?.('ward') ? 2 : 1);
}

export function placeBlocker(scene, c, r) {
  const idx = scene.board.pathIdx(c, r);
  const p = tileCenter(c, r);
  const hp = blockerHp(scene, 1);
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
  const newMax = blockerHp(scene, blocker.level);
  blocker.hp += newMax - blocker.maxHp;
  blocker.maxHp = newMax;
  drawBlockerBar(blocker);
  scene.fx.floatText(blocker.sprite.x, blocker.sprite.y - 40, `Lv${blocker.level}`, '#ffe08a', 16);
}

export function repairBlocker(scene, blocker) {
  blocker.hp = blocker.maxHp;
  drawBlockerBar(blocker);
  scene.fx.ring(blocker.sprite.x, blocker.sprite.y, 40, 0xffd166, 400);
  scene.fx.floatText(blocker.sprite.x, blocker.sprite.y - 40, '修好了', '#ffe08a', 16);
  audio.play('upgrade');
}

// 拿到「鎮煞」法寶時，場上的石敢當生命也加倍。
export function doubleBlockers(scene) {
  for (const b of scene.blockers) {
    b.hp *= 2;
    b.maxHp *= 2;
    drawBlockerBar(b);
  }
}

export function drawBlockerBar(b) {
  b.bar.clear();
  b.bar.fillStyle(0x10131a, 0.85).fillRect(-21, 27, 42, 6);
  b.bar.fillStyle(0xd8d0b8, 1).fillRect(-20, 28, 40 * Math.max(0, b.hp / b.maxHp), 4);
}

// 紅燈籠光環：每座塔取範圍內最強的燈籠加速；神威中的燈籠光環加倍。
export function recomputeHaste(scene) {
  for (const tower of scene.towers) {
    tower.haste = 0;
    for (const lantern of scene.towers) {
      if (lantern.type !== 'lantern' || lantern === tower) continue;
      if (Math.hypot(lantern.x - tower.x, lantern.y - tower.y) <= rangeOf(scene, lantern.spec) * TILE + 1) {
        const haste = lantern.spec.haste[lantern.level - 1] * (isEmpowered(scene, lantern) ? 2 : 1);
        tower.haste = Math.max(tower.haste, haste);
      }
    }
  }
}

// ---------- 光環查詢（給妖魔移動用） ----------
export function windSlowAt(scene, x, y, t) {
  let slow = 0;
  for (const tower of scene.towers) {
    if (tower.type !== 'windlion' || t < tower.disabledUntil) continue;
    if (Math.hypot(tower.x - x, tower.y - y) <= rangeOf(scene, tower.spec) * TILE) slow = Math.max(slow, tower.spec.slow[tower.level - 1]);
  }
  return slow;
}

export function mirrorRevealsAt(scene, x, y) {
  return scene.towers.some((t) => t.type === 'mirror' && Math.hypot(t.x - x, t.y - y) <= rangeOf(scene, t.spec) * TILE);
}

// ---------- 攻擊 ----------
function findTarget(scene, tower, groundOnly) {
  const range = rangeOf(scene, tower.spec) * TILE;
  let best = null;
  for (const e of scene.enemies) {
    if (!isTargetable(e) || (groundOnly && e.def.flying)) continue;
    if (Math.hypot(e.x - tower.x, e.y - tower.y) > range + e.def.radius * 0.5) continue;
    if (!best || e.progress > best.progress) best = e;
  }
  return best;
}

// 外觀（停擺變灰、神威發金光）：整備與戰鬥都要更新，所以和攻擊分開。
export function updateTowerVisuals(scene, t) {
  for (const tower of scene.towers) {
    const disabled = t < tower.disabledUntil;
    const empowered = t < tower.empoweredUntil;
    const tint = disabled ? 'disabled' : empowered ? 'empowered' : 'none';
    if (tint !== tower.tintState) {
      tower.tintState = tint;
      if (tint === 'disabled') tower.img.setTint(0x777788);
      else if (tint === 'empowered') tower.img.setTint(0xffd98a);
      else tower.img.clearTint();
      tower.glow.setVisible(empowered);
    }
    if (empowered) {
      const k = Math.sin(t / 140);
      tower.glow.setAlpha(0.8 + 0.2 * k).setScale(1 + 0.06 * k);
    }
    tower.stunMark.setVisible(disabled);
  }
}

export function updateTowers(scene, t) {
  recomputeHaste(scene); // 燈籠的神威會隨時間開關，每幀重算（最多十幾座塔，很便宜）
  for (const tower of scene.towers) {
    const disabled = t < tower.disabledUntil;
    const empowered = t < tower.empoweredUntil;
    if (disabled || t < tower.nextAt) continue;
    const lv = tower.level - 1;
    const { spec } = tower;
    const power = empowered ? 2 : 1;
    const cooldown = (spec.cooldown ?? 1000) / (1 + tower.haste) / power;

    if (tower.type === 'lion') {
      const target = findTarget(scene, tower, true);
      if (!target) continue;
      scene.fx.slash(tower.x, tower.y - 20, target.x, target.y - 10, 0xffe2a8);
      bounce(scene, tower);
      audio.play('lion_bite');
      const paired = scene.hasRelic?.('lionpair') && scene.towers.some((o) => o !== tower && o.type === 'lion' && Math.abs(o.c - tower.c) + Math.abs(o.r - tower.r) === 1);
      damageEnemy(scene, target, spec.damage[lv] * (paired ? 1.4 : 1), 'lion');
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
      const len = rangeOf(scene, spec) * TILE;
      const dmg = spec.damage[lv] * (scene.hasRelic?.('mirror') ? 1.5 : 1);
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
        if (distToSegment(e.x, e.y, tower.x, tower.y, ex, ey) <= spec.beamWidth / 2 + e.def.radius) damageEnemy(scene, e, dmg, 'mirror');
      }
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'windlion') {
      const range = rangeOf(scene, spec) * TILE;
      const hits = scene.enemies.filter((e) => !e.dead && Math.hypot(e.x - tower.x, e.y - tower.y) <= range);
      if (!hits.length) continue;
      scene.fx.ring(tower.x, tower.y, range, 0xbfe9ff, 380);
      audio.play('wind');
      for (const e of hits) damageEnemy(scene, e, spec.damage[lv], 'wind');
      tower.nextAt = t + cooldown;
    } else if (tower.type === 'incense') {
      if (scene.phase !== 'combat') continue;
      scene.energy = Math.min(scene.rules.energyMax, scene.energy + 1);
      scene.fx.floatText(tower.x, tower.y - 30, '+1 香火', '#ffd166', 14);
      audio.play('coin');
      tower.nextAt = t + spec.period[lv] / power;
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
