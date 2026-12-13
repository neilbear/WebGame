// 每組：type、count、every（間隔毫秒）、start（該波開始後幾毫秒開始出）。
export const WAVES = [
  { name: '小鬼出沒', groups: [{ type: 'imp', count: 14, every: 900 }] },
  {
    name: '殭屍跳來了',
    groups: [{ type: 'imp', count: 16, every: 750 }, { type: 'jiangshi', count: 5, every: 2600, start: 3500 }],
  },
  {
    name: '狐妖現身',
    groups: [
      { type: 'imp', count: 16, every: 700 },
      { type: 'fox', count: 10, every: 1500, start: 3000 },
      { type: 'jiangshi', count: 3, every: 4000, start: 7000 },
    ],
  },
  {
    name: '鬼王降臨', elite: true,
    groups: [
      { type: 'imp', count: 20, every: 700 },
      { type: 'jiangshi', count: 5, every: 3000, start: 4500 },
      { type: 'ghostking', count: 1, start: 9000 },
    ],
  },
  {
    name: '鬼火飄飄',
    groups: [
      { type: 'wisp', count: 12, every: 1200 },
      { type: 'imp', count: 14, every: 800, start: 2000 },
      { type: 'fox', count: 6, every: 2400, start: 5000 },
    ],
  },
  {
    name: '魍魎分身',
    groups: [
      { type: 'wangliang', count: 5, every: 2800 },
      { type: 'jiangshi', count: 4, every: 3500, start: 3000 },
      { type: 'wisp', count: 5, every: 2400, start: 6000 },
    ],
  },
  {
    name: '百鬼夜行',
    groups: [
      { type: 'imp', count: 16, every: 700 },
      { type: 'fox', count: 8, every: 1800, start: 3000 },
      { type: 'jiangshi', count: 5, every: 3000, start: 5000 },
      { type: 'wisp', count: 6, every: 2200, start: 7000 },
      { type: 'wangliang', count: 4, every: 3500, start: 9000 },
      { type: 'ghostking', count: 1, start: 14000 },
    ],
  },
  {
    name: '年獸來了！', boss: true,
    groups: [
      { type: 'imp', count: 12, every: 1200 },
      { type: 'jiangshi', count: 4, every: 4500, start: 4000 },
      { type: 'nian', count: 1, start: 6000 },
      { type: 'fox', count: 6, every: 3000, start: 8000 },
      { type: 'wisp', count: 6, every: 3000, start: 10000 },
    ],
  },
];

// 一般妖魔血量逐波提高；Boss 不套用。
export function waveHpScale(waveIndex) {
  return 1 + 0.26 * waveIndex;
}

// 套用難度：出怪間隔縮短、第 4 波多一隻鬼王。
export function waveFor(index, rules = {}) {
  const wave = WAVES[index];
  if (!wave) return wave;
  const everyMul = rules.everyMul ?? 1;
  const groups = wave.groups.map((g) => ({ ...g, every: g.every ? Math.round(g.every * everyMul) : g.every }));
  if (rules.extraElite && index === 3) groups.push({ type: 'ghostking', count: 1, start: 16000 });
  return { ...wave, groups };
}

// 攤平成依時間排序的出怪清單。
export function buildSpawnSchedule(wave) {
  const list = [];
  for (const g of wave.groups) {
    for (let i = 0; i < g.count; i += 1) list.push({ at: (g.start ?? 0) + i * (g.every ?? 0), type: g.type });
  }
  return list.sort((a, b) => a.at - b.at);
}
