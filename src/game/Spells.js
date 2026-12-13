import { TILE } from '../config.js';
import { CARDS } from '../data/cards.js';
import { damageEnemy, isTargetable } from './Enemies.js';
import { drawOne } from '../logic/deck.js';

export function castSpell(scene, cardId, x, y) {
  const spec = CARDS[cardId].spell;
  const radius = (spec?.radius ?? 0) * TILE;
  const inRadius = () => scene.enemies.filter((e) => !e.dead && Math.hypot(e.x - x, e.y - y) <= radius + e.def.radius * 0.5);

  if (cardId === 'fire') {
    scene.fx.burst(x, y, radius, 0xff8a3d, 420);
    for (const e of inRadius()) damageEnemy(scene, e, spec.damage, 'fire');
  } else if (cardId === 'freeze') {
    scene.fx.ring(x, y, radius, 0x7fd3ff, 600);
    for (const e of inRadius()) e.stunUntil = Math.max(e.stunUntil, scene.simTime + (e.def.boss ? spec.bossStunMs : spec.stunMs));
  } else if (cardId === 'salt') {
    scene.fx.burst(x, y, radius, 0xffffff, 380);
    for (const e of inRadius()) {
      e.shield = 0;
      e.revealedUntil = scene.simTime + spec.revealMs;
      damageEnemy(scene, e, spec.damage, 'salt');
    }
  } else if (cardId === 'thunder') {
    const hit = new Set();
    let from = { x, y };
    let range = radius;
    for (let i = 0; i < spec.chain; i += 1) {
      let best = null;
      let bestD = Infinity;
      for (const e of scene.enemies) {
        if (hit.has(e) || !isTargetable(e)) continue;
        const d = Math.hypot(e.x - from.x, e.y - from.y);
        if (d <= range && d < bestD) { best = e; bestD = d; }
      }
      if (!best) break;
      hit.add(best);
      scene.fx.bolt(from.x, i === 0 ? from.y - 120 : from.y, best.x, best.y);
      from = { x: best.x, y: best.y };
      range = spec.jump * TILE;
      damageEnemy(scene, best, spec.damage, 'thunder');
    }
    if (!hit.size) scene.fx.bolt(x, y - 120, x, y);
  }
}

export function castInstant(scene, cardId) {
  const spec = CARDS[cardId].instant;
  if (spec.energy) {
    scene.energy = Math.min(scene.rules.energyMax, scene.energy + spec.energy);
    scene.fx.toast(`燒金紙：香火 +${spec.energy}`);
  }
  if (spec.heal) {
    scene.templeHp = Math.min(scene.rules.templeMax, scene.templeHp + spec.heal);
    scene.fx.toast(`平安符：${scene.templeName} 恢復 ${spec.heal} 點生命`);
  }
  if (spec.draw) {
    let drawn = 0;
    const count = scene.hasRelic?.('fortune') ? 3 : spec.draw; // 法寶「籤王」
    for (let i = 0; i < count && scene.pile.hand.length < scene.rules.handMax; i += 1) {
      if (drawOne(scene.pile, scene.rng)) drawn += 1;
    }
    scene.fx.toast(drawn ? `求籤：抽了 ${drawn} 張牌` : '求籤：手牌已滿');
  }
}
