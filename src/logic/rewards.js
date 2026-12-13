import { CARDS } from '../data/cards.js';
import { makeCard } from './deck.js';

// 波次獎勵三選一：兩張新卡 + 一個「升級（費用 -1）」或「刪除」。
export function rollRewards(rng, master) {
  const pool = Object.keys(CARDS);
  const first = rng.pick(pool);
  const second = rng.pick(pool.filter((id) => id !== first));
  const upgradable = master.filter((card) => !card.plus && CARDS[card.id].cost > 0);
  const third = upgradable.length && (master.length <= 8 || rng.next() < 0.5)
    ? { type: 'upgrade' }
    : { type: 'remove' };
  return [{ type: 'add', cardId: first }, { type: 'add', cardId: second }, third];
}

export function applyReward(master, reward, targetUid = null) {
  if (reward.type === 'add') {
    master.push(makeCard(reward.cardId));
    return { ok: true };
  }
  const card = master.find((entry) => entry.uid === targetUid);
  if (!card) return { ok: false, reason: 'card-not-found' };
  if (reward.type === 'upgrade') {
    if (card.plus || CARDS[card.id].cost === 0) return { ok: false, reason: 'not-upgradable' };
    card.plus = true;
    return { ok: true };
  }
  if (reward.type === 'remove') {
    if (master.length <= 5) return { ok: false, reason: 'deck-too-small' };
    master.splice(master.indexOf(card), 1);
    return { ok: true };
  }
  return { ok: false, reason: 'unknown-reward' };
}
