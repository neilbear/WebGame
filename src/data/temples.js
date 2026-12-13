// 開局可選的三座廟：不同的起始牌組與一個被動效果（rules 會覆寫本局規則）。
export const TEMPLES = {
  tudi: {
    name: '土地公廟', style: '平衡', tint: null,
    passive: '廟生命 25（一般是 20）',
    deck: ['lion', 'lion', 'lion', 'firecracker', 'firecracker', 'fire', 'fire', 'stone'],
    rules: { templeMax: 25 },
  },
  chenghuang: {
    name: '城隍廟', style: '符咒', tint: 0xaab8ff,
    passive: '手牌固定 5 張（一般是 4 張）',
    deck: ['lion', 'lion', 'firecracker', 'fire', 'fire', 'freeze', 'salt', 'joss'],
    rules: { handSize: 5, handMax: 7 },
  },
  mazu: {
    name: '媽祖廟', style: '守護', tint: 0xffb8cc,
    passive: '守護上限 12 座（一般是 10 座）',
    deck: ['lion', 'lion', 'firecracker', 'windlion', 'lantern', 'incense', 'fire', 'stone'],
    rules: { maxTowers: 12 },
  },
};

export const TEMPLE_ORDER = ['tudi', 'chenghuang', 'mazu'];
