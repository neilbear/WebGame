import { COLS, ROWS, TILE, MAP_X, MAP_Y, WIDTH, RENDER_SCALE, tileCenter } from '../config.js';

const RES = RENDER_SCALE; // 地圖貼圖與畫布同樣以高解析度合成
const GROUND_TILE = 340; // 地面材質每一塊在畫面上的大小（像素）

// 材質本身已是無縫磚（tools/process_art.py 處理過），縮放後直接重複貼即可。
function scaledTile(img, size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.getContext('2d').drawImage(img, 0, 0, size, size);
  return c;
}
const PROPS = ['prop_bamboo', 'prop_bush', 'prop_rocks', 'prop_stone_lantern', 'prop_fence', 'prop_grass', 'prop_jar', 'prop_flag', 'prop_mushrooms'];

// 戰場格子、路線座標與繪製。
export class Board {
  constructor(scene, pathTiles) {
    this.scene = scene;
    this.tiles = pathTiles;
    this.pathIndex = new Map(pathTiles.map((t, i) => [`${t.c},${t.r}`, i]));
    const first = tileCenter(pathTiles[0].c, pathTiles[0].r);
    // 第 0 點在畫面左外側，妖魔從那裡走進來；最後一點 = 土地公廟。
    this.points = [{ x: first.x - TILE, y: first.y }, ...pathTiles.map((t) => tileCenter(t.c, t.r))];
    this.cum = [0];
    for (let i = 1; i < this.points.length; i += 1) {
      const a = this.points[i - 1];
      const b = this.points[i];
      this.cum.push(this.cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.length = this.cum.at(-1);
    this.temple = pathTiles.at(-1);
    this.blocked = new Set(); // 有裝飾物、不能蓋守護的格子
  }

  pathIdx(c, r) {
    return this.pathIndex.get(`${c},${r}`) ?? -1;
  }

  isPath(c, r) {
    return this.pathIdx(c, r) >= 0;
  }

  isBlocked(c, r) {
    return this.blocked.has(`${c},${r}`);
  }

  isTemple(c, r) {
    return c === this.temple.c && r === this.temple.r;
  }

  progressOfTile(index) {
    return this.cum[index + 1];
  }

  pointAt(progress) {
    const d = Math.max(0, Math.min(progress, this.length));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < d) i += 1;
    const a = this.points[i - 1];
    const b = this.points[i];
    const seg = this.cum[i] - this.cum[i - 1];
    const t = seg === 0 ? 0 : (d - this.cum[i - 1]) / seg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  distanceToPath(c, r) {
    let best = Infinity;
    for (const t of this.tiles) best = Math.min(best, Math.max(Math.abs(t.c - c), Math.abs(t.r - r)));
    return best;
  }

  draw() {
    const { scene } = this;
    const w = COLS * TILE;
    const h = ROWS * TILE;
    if (scene.textures.exists('battlefield')) scene.textures.remove('battlefield');
    const tex = scene.textures.createCanvas('battlefield', w * RES, h * RES);
    const ctx = tex.getContext();
    ctx.scale(RES, RES);
    ctx.fillStyle = ctx.createPattern(scaledTile(scene.textures.get('ground_grass').getSourceImage(), GROUND_TILE * RES), 'repeat');
    ctx.save();
    ctx.scale(1 / RES, 1 / RES);
    ctx.fillRect(0, 0, w * RES, h * RES);
    ctx.restore();

    // 路：先畫一圈模糊的深色邊，再用泥土材質描出整條路。
    const pts = this.points.map((p) => ({ x: p.x - MAP_X, y: p.y - MAP_Y }));
    pts[0] = { x: pts[0].x - TILE, y: pts[0].y };
    const strokePath = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.filter = 'blur(5px)';
    ctx.strokeStyle = 'rgba(48, 30, 12, 0.6)';
    ctx.lineWidth = TILE * 0.96;
    strokePath();
    ctx.restore();
    const dirt = ctx.createPattern(scaledTile(scene.textures.get('ground_dirt').getSourceImage(), GROUND_TILE * RES), 'repeat');
    dirt.setTransform(new DOMMatrix().scale(1 / RES));
    ctx.strokeStyle = dirt;
    ctx.lineWidth = TILE * 0.82;
    strokePath();
    // 四周壓暗，讓視線集中在路上
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.62);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(10,6,20,0.35)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    tex.refresh();
    scene.add.image(MAP_X, MAP_Y, 'battlefield').setOrigin(0).setDisplaySize(w, h).setDepth(0);

    this.placeProps();

    // 土地公廟
    const tc = tileCenter(this.temple.c, this.temple.r);
    const tx = Math.min(tc.x - 4, WIDTH - 50);
    scene.add.ellipse(tx, tc.y + 26, 92, 22, 0x000000, 0.3).setDepth(2);
    this.templeSprite = scene.add.image(tx, tc.y + 30, 'temple').setOrigin(0.5, 1).setDepth(5 + tc.y / 1000);
    this.templeSprite.setScale(100 / this.templeSprite.width);
    // 廟在最上排時標籤放到廟下方，避免被狀態列蓋住
    const labelY = tc.y - 70 < MAP_Y + 10 ? tc.y + 40 : tc.y - 70;
    this.templeLabel = scene.add.text(Math.min(tx, WIDTH - 40), labelY, '土地公廟', {
      fontFamily: scene.fontFamily, fontSize: '13px', color: '#ffe3a3', stroke: '#3a1410', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8);
    const start = this.points[1];
    scene.add.text(Math.max(start.x, 46), start.y - 40, '妖魔入口 ▶', {
      fontFamily: scene.fontFamily, fontSize: '13px', color: '#e9dcff', stroke: '#1b1030', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8);
  }

  // 在離路 2 格以上的空地放 6–8 個裝飾物；這些格子不能蓋守護。
  placeProps() {
    const { scene } = this;
    const rng = scene.rng;
    const candidates = [];
    for (let c = 0; c < COLS; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        if (this.isPath(c, r) || this.distanceToPath(c, r) < 2) continue;
        candidates.push({ c, r });
      }
    }
    const count = Math.min(candidates.length, rng.int(6, 8));
    for (let i = 0; i < count; i += 1) {
      const pick = candidates.splice(Math.floor(rng.next() * candidates.length), 1)[0];
      this.blocked.add(`${pick.c},${pick.r}`);
      const p = tileCenter(pick.c, pick.r);
      const key = i === 0 && scene.textures.exists('prop_banyan') ? 'prop_banyan' : rng.pick(PROPS);
      const size = key === 'prop_banyan' ? 92 : 50;
      const img = scene.add.image(p.x, p.y + 22, key).setOrigin(0.5, 1).setDepth(3 + p.y / 1000);
      img.setScale(size / Math.max(img.width, img.height));
    }
  }
}
