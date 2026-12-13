import { TILE } from '../config.js';
import { ENEMIES } from '../data/enemies.js';
import { windSlowAt, mirrorRevealsAt } from './Towers.js';
import { audio } from '../audio/Audio.js';

let nextEnemyId = 1;

export function spawnEnemy(scene, type, progress = 0, hpScale = 1) {
  const def = ENEMIES[type];
  const hp = Math.round(def.hp * (def.boss ? 1 : hpScale));
  const pos = scene.board.pointAt(progress);
  const shadow = scene.add.ellipse(0, 4, def.radius * 2.2, def.radius * 0.7, 0x000000, def.flying ? 0.18 : 0.3);
  const body = scene.add.image(0, 8, `enemy_${type}`).setOrigin(0.5, 1);
  body.setScale(def.size / Math.max(body.width, body.height));
  const shieldRing = scene.add.ellipse(0, -def.size * 0.35, def.size * 0.9, def.size * 0.95).setStrokeStyle(3, 0x8fd3ff, 0.9).setVisible(false);
  const bar = scene.add.graphics();
  const sprite = scene.add.container(pos.x, pos.y, [shadow, shieldRing, body, bar]).setDepth(def.boss ? 12 : 10);
  if (def.flying) sprite.setDepth(13);
  const t = scene.simTime;
  const enemy = {
    id: nextEnemyId++, type, def, hp, maxHp: hp, progress, x: pos.x, y: pos.y,
    stunUntil: 0, shield: 0, revealedUntil: 0, invisible: false, revealed: false, dead: false,
    spawnedAt: t, stealthOffset: Math.floor(scene.rng.next() * 3000),
    nextAuraAt: t + 2000, nextRoarAt: t + (def.roar?.every ?? 0), knockReadyAt: 0,
    sprite, body, bar, shieldRing, baseScale: body.scaleX,
  };
  drawBar(enemy);
  scene.enemies.push(enemy);
  scene.onEnemySpawned?.(type);
  if (def.boss) scene.onBossSpawned(enemy);
  return enemy;
}

function drawBar(e) {
  const w = e.def.boss ? 64 : e.def.elite ? 44 : 28;
  const y = -e.def.size - 2;
  e.bar.clear();
  e.bar.fillStyle(0x10131a, 0.85).fillRect(-w / 2 - 1, y - 1, w + 2, 6);
  e.bar.fillStyle(e.def.boss ? 0xff4d3d : 0x8be36b, 1).fillRect(-w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4);
}

export function isTargetable(e) {
  return !e.dead && (!e.invisible || e.revealed);
}

export function updateEnemies(scene, dt, t) {
  const pxPerMs = TILE / 1000;
  const blockers = scene.blockers.length > 1 ? [...scene.blockers].sort((a, b) => a.progress - b.progress) : scene.blockers;
  for (const e of scene.enemies) {
    if (e.dead) continue;
    const { def } = e;

    // 隱形（狐妖）：八卦鏡範圍內或撒過鹽就看得見。
    if (def.stealth) {
      const cycle = (t - e.spawnedAt + e.stealthOffset) % def.stealth.every;
      e.invisible = t - e.spawnedAt > 1200 && cycle < def.stealth.duration;
      e.revealed = t < e.revealedUntil || mirrorRevealsAt(scene, e.x, e.y);
      e.sprite.setAlpha(e.invisible && !e.revealed ? 0.22 : e.invisible ? 0.6 : 1);
    }

    const stunned = t < e.stunUntil;
    const slow = windSlowAt(scene, e.x, e.y, t);
    let move = stunned ? 0 : def.speed * pxPerMs * (1 - slow) * dt;

    // 石敢當：地面妖魔停在前面攻擊它；年獸直接撞碎。
    if (!def.flying && move > 0) {
      const blocker = blockers.find((b) => !b.destroyed && b.progress > e.progress - 2);
      if (blocker) {
        const stopAt = blocker.progress - TILE * 0.42;
        if (e.progress + move >= stopAt) {
          if (def.boss) {
            scene.destroyBlocker(blocker, true);
          } else {
            e.progress = Math.max(e.progress, stopAt);
            move = 0;
            blocker.hp -= (def.dps ?? 8) * dt / 1000;
            scene.damageBlockerVisual(blocker);
            if (blocker.hp <= 0) scene.destroyBlocker(blocker, false);
          }
        }
      }
    }
    e.progress += move;

    if (e.progress >= scene.board.length) {
      e.dead = true;
      e.sprite.destroy();
      scene.onLeak(e);
      continue;
    }

    const p = scene.board.pointAt(e.progress);
    e.x = p.x;
    e.y = p.y;
    const phase = (t - e.spawnedAt) / 170;
    const hop = def.hop && !stunned ? -Math.abs(Math.sin(phase)) * 9 : 0;
    const float = def.flying ? Math.sin(phase * 0.6) * 4 - 10 : 0;
    e.sprite.setPosition(p.x, p.y + hop + float);
    if (!stunned && !def.hop && !def.flying) e.body.setScale(e.baseScale * (1 + Math.sin(phase * 1.3) * 0.03), e.baseScale * (1 - Math.sin(phase * 1.3) * 0.03));
    if (stunned !== e.wasStunned && !e.flashing) {
      e.wasStunned = stunned;
      if (stunned) e.body.setTint(0x9fd8ff);
      else e.body.clearTint();
    }
    e.shieldRing.setVisible(e.shield > 0);

    // 鬼王：定期替周圍妖魔加上護盾。
    if (def.shieldAura && t >= e.nextAuraAt) {
      e.nextAuraAt = t + def.shieldAura.every;
      const radius = def.shieldAura.radius * TILE;
      for (const other of scene.enemies) {
        if (other === e || other.dead || Math.hypot(other.x - e.x, other.y - e.y) > radius) continue;
        other.shield = Math.max(other.shield, def.shieldAura.amount);
      }
      scene.fx.ring(e.x, e.y, radius, 0x8fd3ff, 500);
    }

    // 年獸：定期怒吼，讓附近的塔停擺。
    if (def.roar && t >= e.nextRoarAt) {
      e.nextRoarAt = t + def.roar.every;
      scene.onBossRoar(e, def.roar);
    }
  }
  scene.enemies = scene.enemies.filter((e) => !e.dead);
}

export function damageEnemy(scene, e, amount, source) {
  if (e.dead) return;
  let dmg = amount;
  if (e.def.boss && source === 'firecracker') {
    dmg *= 2;
    if (scene.simTime >= e.knockReadyAt) {
      e.knockReadyAt = scene.simTime + e.def.knockbackCooldown;
      e.progress = Math.max(0, e.progress - e.def.knockback * TILE);
      scene.fx.floatText(e.x, e.y - 40, '嚇！', '#ffd166', 18);
    }
  }
  if (e.shield > 0) {
    const absorbed = Math.min(e.shield, dmg);
    e.shield -= absorbed;
    dmg -= absorbed;
  }
  if (dmg <= 0) return;
  e.hp -= dmg;
  if (!e.flashing) {
    e.flashing = true;
    e.body.setTintFill(0xffffff);
    scene.time.delayedCall(60, () => {
      e.flashing = false;
      if (e.dead) return;
      if (scene.simTime < e.stunUntil) e.body.setTint(0x9fd8ff);
      else e.body.clearTint();
    });
  }
  drawBar(e);
  if (e.hp <= 0) killEnemy(scene, e);
}

function killEnemy(scene, e) {
  e.dead = true;
  scene.fx.puff(e.x, e.y, e.def.color, e.def.radius);
  audio.play('enemy_die');
  e.sprite.destroy();
  scene.stats.kills += 1;
  if (e.def.splitInto) {
    for (let i = 0; i < e.def.splitInto.count; i += 1) {
      spawnEnemy(scene, e.def.splitInto.type, Math.max(0, e.progress - i * 14), scene.currentHpScale());
    }
  }
  if (e.def.boss) scene.onBossDefeated(e);
}
