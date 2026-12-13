// 14 張符咒卡。range / radius 以格為單位，時間以毫秒計。陣列數值依塔等級 Lv1–Lv3。
export const CARDS = {
  lion: {
    name: '石獅', cost: 3, kind: 'tower', color: 0xd9a441, glyph: '獅',
    short: '單體咬擊', desc: '單體咬擊，傷害穩定。咬不到會飛的妖魔。',
    tower: { range: 2.2, damage: [12, 19, 29], cooldown: 900, groundOnly: true },
  },
  firecracker: {
    name: '鞭炮串', cost: 4, kind: 'tower', color: 0xe0452f, glyph: '炮',
    short: '範圍爆炸', desc: '範圍爆炸。年獸受雙倍傷害並被嚇退。',
    tower: { range: 2.5, damage: [12, 18, 26], cooldown: 1400, splash: 0.9 },
  },
  mirror: {
    name: '八卦鏡', cost: 5, kind: 'tower', color: 0xe8d27a, glyph: '鏡',
    short: '貫穿光束', desc: '光束貫穿一整排，並照出範圍內隱形的狐妖。',
    tower: { range: 3.5, damage: [20, 30, 44], cooldown: 1800, beamWidth: 22 },
  },
  windlion: {
    name: '風獅爺', cost: 4, kind: 'tower', color: 0x8fc7d9, glyph: '風',
    short: '範圍減速', desc: '吹風使範圍內妖魔減速，並造成少量傷害。',
    tower: { range: 2.0, slow: [0.4, 0.5, 0.6], damage: [4, 6, 9], cooldown: 1000 },
  },
  lantern: {
    name: '紅燈籠', cost: 3, kind: 'tower', color: 0xff6b4a, glyph: '燈',
    short: '周圍加速', desc: '周圍的塔攻速提高 30%。',
    tower: { range: 1.6, haste: [0.3, 0.45, 0.6] },
  },
  incense: {
    name: '香爐', cost: 2, kind: 'tower', color: 0xb58b5a, glyph: '香',
    short: '產生香火', desc: '不攻擊，每 8 秒產生 1 香火。',
    tower: { period: [8000, 6000, 4500] },
  },
  stone: {
    name: '石敢當', cost: 2, kind: 'blocker', color: 0x9aa3a8, glyph: '石',
    short: '擋住妖魔', desc: '放在路上，擋住地面妖魔直到被打碎。',
    blocker: { hp: [120, 200, 300] },
  },
  fire: {
    name: '火符', cost: 3, kind: 'spell', color: 0xff8a3d, glyph: '火',
    short: '範圍火焰', desc: '指定範圍造成 40 火焰傷害。',
    spell: { radius: 1.2, damage: 40 },
  },
  freeze: {
    name: '定身符', cost: 4, kind: 'spell', color: 0x7fd3ff, glyph: '定',
    short: '範圍定身', desc: '範圍內妖魔定住 2.5 秒（年獸 1 秒）。',
    spell: { radius: 1.5, stunMs: 2500, bossStunMs: 1000 },
  },
  thunder: {
    name: '雷符', cost: 5, kind: 'spell', color: 0xc6a8ff, glyph: '雷',
    short: '連鎖閃電', desc: '閃電連鎖 5 個目標，各造成 35 傷害。',
    spell: { radius: 1.5, chain: 5, jump: 2.2, damage: 35 },
  },
  salt: {
    name: '撒鹽', cost: 2, kind: 'spell', color: 0xf2f2f2, glyph: '鹽',
    short: '現形・破盾', desc: '小範圍 15 傷害，並解除隱形與護盾。',
    spell: { radius: 1.2, damage: 15, revealMs: 4000 },
  },
  joss: {
    name: '燒金紙', cost: 1, kind: 'instant', color: 0xe6b422, glyph: '金',
    short: '香火 +3', desc: '立即獲得 3 香火。',
    instant: { energy: 3 },
  },
  peace: {
    name: '平安符', cost: 5, kind: 'instant', color: 0xf28fb0, glyph: '安',
    short: '廟 +5 生命', desc: '土地公廟恢復 5 點生命。',
    instant: { heal: 5 },
  },
  divine: {
    name: '求籤', cost: 0, kind: 'instant', color: 0xa8d672, glyph: '籤',
    short: '抽 2 張牌', desc: '抽 2 張牌。',
    instant: { draw: 2 },
  },
};

export const KIND_LABEL = { tower: '守護', blocker: '路障', spell: '法術', instant: '即時' };

export const STARTER_DECK = ['lion', 'lion', 'lion', 'firecracker', 'firecracker', 'fire', 'fire', 'stone'];

// 展示模式：從第 5 波開始時額外放入的卡。
export const DEMO_EXTRA = ['mirror', 'windlion', 'thunder', 'salt', 'incense', 'lantern'];

export function cardCost(card) {
  const base = CARDS[card.id].cost;
  return Math.max(0, base - (card.plus ? 1 : 0));
}
