// 法寶：整局有效的被動效果。各系統用 scene.hasRelic(id) 判斷是否生效；
// 拿到當下就要改的數值（上限、冷卻等）寫在 BattleScene.gainRelic。
export const RELICS = {
  chain: { name: '鞭炮連環', glyph: '炮', desc: '被鞭炮串炸死的妖魔會在原地再爆一次（一半傷害）。' },
  lionpair: { name: '石獅成對', glyph: '獅', desc: '石獅上下左右相鄰還有石獅時，傷害 +40%。' },
  prosper: { name: '香火鼎盛', glyph: '香', desc: '香火上限 +3，每波開戰時多 2 香火。' },
  talisman: { name: '符咒精通', glyph: '符', desc: '法術卡香火 -1（最低 1）。' },
  farsight: { name: '千里眼', glyph: '眼', desc: '所有守護的射程 +0.5 格。' },
  goldbody: { name: '金身', glyph: '身', desc: '廟生命上限 +5，並立刻回復 5。' },
  ward: { name: '鎮煞', glyph: '煞', desc: '石敢當生命加倍；攻擊它的妖魔每秒受 10 傷害。' },
  windfire: { name: '風火相生', glyph: '風', desc: '被風獅爺減速的妖魔，受到火符與鞭炮的傷害 +50%。' },
  mirror: { name: '明鏡高懸', glyph: '鏡', desc: '八卦鏡傷害 +50%。' },
  fortune: { name: '籤王', glyph: '籤', desc: '求籤改為抽 3 張。' },
  furnace: { name: '金爐旺火', glyph: '爐', desc: '金爐冷卻縮短為 1 秒，每燒一張牌香火 +1。' },
  divine: { name: '神威顯赫', glyph: '威', desc: '神威持續時間從 15 秒變成 25 秒。' },
};

// 擊退這幾波後可以選法寶（waveIndex 從 0 起算：第 2、4、6 波）
export const RELIC_WAVES = [1, 3, 5];

// 從還沒拿到的法寶裡隨機挑 n 個
export function rollRelics(rng, owned, n = 3) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  const picks = [];
  while (picks.length < n && pool.length) picks.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  return picks;
}
