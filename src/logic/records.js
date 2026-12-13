// 記在瀏覽器的資料：各廟打通過的最高年獸等級，以及上次選的廟與等級。
const RECORD_KEY = 'temple-defense-records';
const CHOICE_KEY = 'temple-defense-choice';

function read(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 無法寫入時只是記不住，不影響遊戲
  }
}

export function loadRecords() {
  return read(RECORD_KEY, {});
}

// 回傳是否刷新紀錄
export function saveRecord(templeId, level) {
  const records = loadRecords();
  if ((records[templeId] ?? 0) >= level) return false;
  records[templeId] = level;
  write(RECORD_KEY, records);
  return true;
}

export function loadChoice() {
  return read(CHOICE_KEY, { temple: 'tudi', level: 1 });
}

export function saveChoice(choice) {
  write(CHOICE_KEY, choice);
}
