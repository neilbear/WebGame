import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/logic/rng.js';
import { generatePath, countVerticalRuns, PATH_RULES } from '../src/logic/pathgen.js';
import { makeCard, startWavePile, playFromHand, fillHand } from '../src/logic/deck.js';
import { rollRewards, applyReward } from '../src/logic/rewards.js';
import { STARTER_DECK } from '../src/data/cards.js';
import { WAVES, buildSpawnSchedule } from '../src/data/waves.js';

const COLS = 20;
const ROWS = 8;

test('隨機路線：連續、不重複、從左到右、長度與彎道公平', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const tiles = generatePath(createRng(seed), COLS, ROWS);
    assert.equal(tiles[0].c, 0);
    assert.equal(tiles.at(-1).c, COLS - 1);
    assert.ok(tiles.length >= PATH_RULES.minLength && tiles.length <= PATH_RULES.maxLength);
    assert.ok(countVerticalRuns(tiles) >= PATH_RULES.minVerticalRuns);
    const seen = new Set();
    for (let i = 0; i < tiles.length; i += 1) {
      const t = tiles[i];
      assert.ok(t.r >= 0 && t.r < ROWS);
      const key = `${t.c},${t.r}`;
      assert.ok(!seen.has(key), `seed ${seed} 重複格 ${key}`);
      seen.add(key);
      if (i > 0) assert.equal(Math.abs(t.c - tiles[i - 1].c) + Math.abs(t.r - tiles[i - 1].r), 1);
    }
    // 非相鄰的路線格不可上下左右相貼（避免看起來黏成一團）
    for (let i = 0; i < tiles.length; i += 1) {
      for (let j = i + 2; j < tiles.length; j += 1) {
        const d = Math.abs(tiles[i].c - tiles[j].c) + Math.abs(tiles[i].r - tiles[j].r);
        assert.ok(d > 1, `seed ${seed} 路線 ${i} 與 ${j} 相貼`);
      }
    }
  }
});

test('同一個種子產生同一條路線', () => {
  assert.deepEqual(generatePath(createRng(42), COLS, ROWS), generatePath(createRng(42), COLS, ROWS));
});

test('牌庫：抽滿手牌、打出進棄牌堆、抽完會洗回棄牌', () => {
  const rng = createRng(7);
  const master = STARTER_DECK.map((id) => makeCard(id));
  const pile = startWavePile(master, rng, 4);
  assert.equal(pile.hand.length, 4);
  assert.equal(pile.draw.length, 4);
  for (let i = 0; i < 20; i += 1) {
    const card = pile.hand[0];
    playFromHand(pile, card.uid);
    fillHand(pile, rng, 4);
    assert.equal(pile.hand.length, 4);
    assert.equal(pile.hand.length + pile.draw.length + pile.discard.length, master.length);
  }
});

test('獎勵：三個選項，升級使費用卡變 +，刪除不讓牌庫少於 5 張', () => {
  const rng = createRng(3);
  const master = STARTER_DECK.map((id) => makeCard(id));
  const options = rollRewards(rng, master);
  assert.equal(options.length, 3);
  assert.notEqual(options[0].cardId, options[1].cardId);
  assert.ok(applyReward(master, { type: 'upgrade' }, master[0].uid).ok);
  assert.equal(master[0].plus, true);
  assert.equal(applyReward(master, { type: 'upgrade' }, master[0].uid).ok, false);
  while (master.length > 5) assert.ok(applyReward(master, { type: 'remove' }, master[0].uid).ok);
  assert.equal(applyReward(master, { type: 'remove' }, master[0].uid).ok, false);
});

test('8 波，第 4 波精英、第 8 波 Boss，出怪表依時間排序', () => {
  assert.equal(WAVES.length, 8);
  assert.ok(WAVES[3].elite);
  assert.ok(WAVES[7].boss);
  for (const wave of WAVES) {
    const schedule = buildSpawnSchedule(wave);
    for (let i = 1; i < schedule.length; i += 1) assert.ok(schedule[i].at >= schedule[i - 1].at);
  }
});
