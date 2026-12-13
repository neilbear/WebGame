// 畫面與戰場的固定尺寸。邏輯解析度 1280×720，畫布等比縮放。
// 實際以 RENDER_SCALE 倍解析度繪製（鏡頭放大），再由瀏覽器縮到視窗大小，文字與圖片才不會糊。
// 依螢幕實際像素挑 1、1.5 或 2 倍：剛好對齊螢幕最清楚，也不浪費效能。網址加 ?scale=2 可強制指定。
// 遊戲邏輯座標仍是 1280×720。
function pickRenderScale() {
  if (typeof window === 'undefined') return 1;
  const forced = Number(new URLSearchParams(window.location.search).get('scale'));
  if (forced >= 1 && forced <= 3) return forced;
  const shown = Math.min(window.innerWidth / 1280, window.innerHeight / 720) * (window.devicePixelRatio || 1);
  return Math.min(2, Math.max(1, Math.ceil(shown * 2 - 0.05) / 2));
}
export const RENDER_SCALE = pickRenderScale();

export const WIDTH = 1280;
export const HEIGHT = 720;

export const TILE = 64;
export const COLS = 20;
export const ROWS = 8;
export const MAP_X = 0;
export const MAP_Y = 52; // 頂部狀態列高度
export const MAP_BOTTOM = MAP_Y + ROWS * TILE; // 564
export const HAND_Y = MAP_BOTTOM; // 底部手牌區 564–720

export const FONT = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif';

export const ENERGY = { max: 10, start: 5, regenMs: 1300 };
export const HAND_SIZE = 4;
export const HAND_MAX = 6;
export const MAX_TOWERS = 10;
export const MAX_LEVEL = 3;
export const TEMPLE_HP = 20;
export const PREP_MS = 12000; // 每波開戰前的整備倒數
export const BURN_COOLDOWN_MS = 4000; // 金爐燒牌冷卻
export const EMPOWER_MS = 15000; // 神威持續時間

export const COLORS = {
  bg: 0x161b26,
  grassA: 0x3f6b3a,
  grassB: 0x467541,
  path: 0xc9a878,
  pathEdge: 0x8a6d48,
  temple: 0xb8322a,
  templeRoof: 0x6e1d18,
  gold: 0xf2c14e,
  panel: 0x231c1a,
  panelEdge: 0x7a4a2a,
  ok: 0x6fdc8c,
  bad: 0xe25c5c,
  text: '#f7ecd9',
  textDim: '#b9a98f',
};

export function fitCamera(scene) {
  scene.cameras.main.setZoom(RENDER_SCALE).centerOn(WIDTH / 2, HEIGHT / 2);
}

export function tileCenter(c, r) {
  return { x: MAP_X + c * TILE + TILE / 2, y: MAP_Y + r * TILE + TILE / 2 };
}

export function pointToTile(x, y) {
  const c = Math.floor((x - MAP_X) / TILE);
  const r = Math.floor((y - MAP_Y) / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
  return { c, r };
}

export function inMap(x, y) {
  return x >= MAP_X && x < MAP_X + COLS * TILE && y >= MAP_Y && y < MAP_BOTTOM;
}
