// 隨機路線：從最左欄進入，水平段與垂直段交替，終點在最右欄（土地公廟）。
// 水平段至少 2 格，確保相鄰的垂直段之間永遠隔一欄空地，路線不會黏在一起。
export const PATH_RULES = { minLength: 36, maxLength: 46, minVerticalRuns: 4 };

export function generatePath(rng, cols, rows, rules = PATH_RULES) {
  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const tiles = tryPath(rng, cols, rows);
    if (tiles && isFair(tiles, rules)) return tiles;
  }
  throw new Error('無法產生符合條件的路線');
}

function tryPath(rng, cols, rows) {
  let c = 0;
  let r = rng.int(1, rows - 2);
  const tiles = [{ c, r }];
  while (c < cols - 1) {
    const remaining = cols - 1 - c;
    const h = remaining <= 4 ? remaining : rng.int(2, 4);
    for (let i = 0; i < h; i += 1) { c += 1; tiles.push({ c, r }); }
    if (c >= cols - 1) break;
    if (cols - 1 - c < 2) continue;
    const options = [];
    for (let nr = 0; nr < rows; nr += 1) if (Math.abs(nr - r) >= 2) options.push(nr);
    const nr = rng.pick(options);
    const step = Math.sign(nr - r);
    while (r !== nr) { r += step; tiles.push({ c, r }); }
  }
  return tiles;
}

function isFair(tiles, rules) {
  if (tiles.length < rules.minLength || tiles.length > rules.maxLength) return false;
  return countVerticalRuns(tiles) >= rules.minVerticalRuns;
}

export function countVerticalRuns(tiles) {
  let runs = 0;
  for (let i = 1; i < tiles.length; i += 1) {
    const vertical = tiles[i].c === tiles[i - 1].c;
    const prevVertical = i > 1 && tiles[i - 1].c === tiles[i - 2].c;
    if (vertical && !prevVertical) runs += 1;
  }
  return runs;
}
