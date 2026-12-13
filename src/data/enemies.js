// speed：每秒幾格；dps：攻擊石敢當時每秒傷害；leak：衝進廟扣幾點生命。
export const ENEMIES = {
  imp: { name: '小鬼', hp: 50, speed: 1.4, leak: 1, size: 42, radius: 13, color: 0x7fb069, glyph: '鬼', dps: 8 },
  jiangshi: { warn: '殭屍血很厚，衝進廟扣 3：集中火力打牠', tip: '血很厚，跳著前進，衝進廟扣 3。用石獅集中咬，或丟雷符。', name: '殭屍', hp: 160, speed: 0.75, leak: 3, size: 50, radius: 17, color: 0x6c8ea4, glyph: '殭', dps: 14, hop: true },
  fox: {
    warn: '狐妖會隱形：準備八卦鏡或撒鹽', tip: '跑很快還會隱形，隱形時守護打不到。八卦鏡附近或撒鹽後就看得見。', name: '狐妖', hp: 70, speed: 2.1, leak: 1, size: 50, radius: 14, color: 0xe07a3f, glyph: '狐', dps: 8,
    stealth: { every: 5000, duration: 2000 },
  },
  wisp: { warn: '鬼火會飛，石獅咬不到：準備鞭炮、八卦鏡或雷符', tip: '會飛：石獅咬不到，也會飛過石敢當。用鞭炮、八卦鏡或雷符。', name: '鬼火', hp: 55, speed: 1.5, leak: 1, size: 40, radius: 12, color: 0x6fd6ff, glyph: '火', flying: true },
  wangliang: {
    warn: '魍魎倒下會分裂成 2 隻小鬼：準備範圍攻擊', tip: '被打倒會分裂成 2 隻小鬼，準備好鞭炮或火符這類範圍攻擊。', name: '魍魎', hp: 120, speed: 1.0, leak: 1, size: 54, radius: 16, color: 0x9b6fc6, glyph: '魍', dps: 10,
    splitInto: { type: 'imp', count: 2 },
  },
  ghostking: {
    warn: '鬼王會替周圍妖魔加護盾：撒鹽能打破', tip: '精英！會替周圍妖魔加護盾，撒鹽能打破護盾，衝進廟扣 3。', name: '鬼王', hp: 1100, speed: 0.6, leak: 3, size: 72, radius: 22, color: 0x5a3a80, glyph: '王', dps: 20, elite: true,
    shieldAura: { radius: 1.6, amount: 25, every: 5000 },
  },
  nian: {
    name: '年獸', hp: 4200, speed: 0.45, leak: 999, size: 124, radius: 30, color: 0xc0392b, glyph: '年', boss: true,
    roar: { every: 15000, radius: 2.5, disableMs: 3000 },
    knockback: 0.3, knockbackCooldown: 2000,
  },
};
