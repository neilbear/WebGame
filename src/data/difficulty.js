// 年獸等級 ★1–★5：每升一級多一個不利條件，效果會累加。
export const LEVELS = [
  { level: 1, desc: '基準難度' },
  { level: 2, desc: '一般妖魔血量 +20%' },
  { level: 3, desc: '香火回復變慢（每 1.55 秒回 1）' },
  { level: 4, desc: '第 4 波多一隻鬼王，出怪間隔縮短 20%' },
  { level: 5, desc: '年獸血量 +80%，怒吼間隔 15 → 8 秒' },
];
export const MAX_LEVEL_STARS = LEVELS.length;

// 回傳要覆寫的本局規則
export function difficultyRules(level) {
  const rules = {
    hpMul: level >= 2 ? 1.2 : 1,
    everyMul: level >= 4 ? 0.8 : 1,
    extraElite: level >= 4,
    bossHpMul: level >= 5 ? 1.8 : 1,
    roarEvery: level >= 5 ? 8000 : null,
  };
  if (level >= 3) rules.regenMs = 1550;
  return rules;
}
