"""把 art-src/ 的 Nano Banana 原圖處理成遊戲素材（public/assets/）。

用法（在 temple-defense 資料夾）：
    python tools/process_art.py
需要：pip install pillow numpy opencv-python

重新生成某張圖後重跑即可。輸出：
- public/assets/*.png / *.jpg：去背、裁切、縮放後的素材
- src/generated/assets.js：素材清單與卡牌框版面（程式自動產生，不要手改）
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art-src'
OUT = ROOT / 'public' / 'assets'
GEN = ROOT / 'src' / 'generated'
MAGENTA = np.array([255.0, 0.0, 255.0])

manifest = {'images': {}, 'cardFrame': None, 'nineSlice': {}}


def load(name):
    path = SRC / name
    if not path.exists():
        print(f'缺少 {name}，略過')
        return None
    return np.array(Image.open(path).convert('RGB'))


def key_magenta(rgb, t0=70.0, t1=205.0):
    """洋紅去背：越接近洋紅越透明，半透明處去除洋紅色偏。"""
    f = rgb.astype(np.float32)
    magentaness = np.minimum(f[..., 0], f[..., 2]) - f[..., 1]
    alpha = 1.0 - np.clip((magentaness - t0) / (t1 - t0), 0.0, 1.0)
    a = alpha[..., None]
    fg = (f - (1.0 - a) * MAGENTA) / np.maximum(a, 1e-3)
    fg = np.clip(fg, 0, 255)
    alpha[alpha < 0.04] = 0.0
    out = np.dstack([fg, alpha * 255.0]).astype(np.uint8)
    out[alpha == 0] = 0
    return out


def trim(rgba, pad=4, thresh=20):
    ys, xs = np.where(rgba[..., 3] > thresh)
    if not len(xs):
        return rgba
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, rgba.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, rgba.shape[1])
    return rgba[y0:y1, x0:x1]


def fit(img, max_w, max_h):
    h, w = img.shape[:2]
    s = min(max_w / w, max_h / h, 1.0)
    if s >= 1.0:
        return img
    return cv2.resize(img, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)


def save_png(key, rgba):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(OUT / f'{key}.png')
    manifest['images'][key] = {'file': f'assets/{key}.png', 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0])}


def save_jpg(key, rgb, quality=86):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb, 'RGB').save(OUT / f'{key}.jpg', quality=quality)
    manifest['images'][key] = {'file': f'assets/{key}.jpg', 'w': int(rgb.shape[1]), 'h': int(rgb.shape[0])}


def grid_sprites(name, cols, rows, entries):
    """entries：依格子順序 (key, max_w, max_h)；key 為 None 的格子略過。"""
    rgb = load(name)
    if rgb is None:
        return
    rgba = key_magenta(rgb)
    h, w = rgba.shape[:2]
    for i, entry in enumerate(entries):
        if entry is None:
            continue
        key, max_w, max_h = entry
        c, r = i % cols, i // cols
        cell = rgba[r * h // rows:(r + 1) * h // rows, c * w // cols:(c + 1) * w // cols].copy()
        keep_main_subject(cell)
        save_png(key, fit(trim(cell), max_w, max_h))


def keep_main_subject(cell):
    mask = (cell[..., 3] > 20).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.dilate(mask, np.ones((7, 7), np.uint8)))
    if n <= 2:
        return
    main = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    mx, my, mw, mh = stats[main][:4]
    margin = 0.06 * max(cell.shape[:2])
    for i in range(1, n):
        if i == main:
            continue
        x, y, cw, ch = stats[i][:4]
        near = x < mx + mw + margin and x + cw > mx - margin and y < my + mh + margin and y + ch > my - margin
        if not near:
            cell[labels == i] = 0


def detect_cells(rgb, expect_cols, expect_rows):
    """卡圖格子：找出顏色幾乎不變的深色分隔線。"""
    gray = rgb.mean(axis=2)

    def segments(std, means, expect):
        gutter = (std < 7) & (means < 80)
        segs, start = [], None
        for i, g in enumerate(gutter):
            if not g and start is None:
                start = i
            if g and start is not None:
                segs.append((start, i))
                start = None
        if start is not None:
            segs.append((start, len(gutter)))
        segs = [s for s in segs if s[1] - s[0] > len(gutter) / (expect * 3)]
        if len(segs) != expect:
            n = len(gutter)
            m = int(n * 0.012)
            segs = [(i * n // expect + m, (i + 1) * n // expect - m) for i in range(expect)]
        return segs

    cols = segments(gray.std(axis=0), gray.mean(axis=0), expect_cols)
    rows = segments(gray.std(axis=1), gray.mean(axis=1), expect_rows)
    return cols, rows


def card_arts(name, keys, aspect):
    rgb = load(name)
    if rgb is None:
        return
    cols, rows = detect_cells(rgb, 4, 2)
    i = 0
    for (y0, y1) in rows:
        for (x0, x1) in cols:
            key = keys[i]
            i += 1
            if key is None:
                continue
            m = 6  # 去掉格子邊緣的描邊
            cell = rgb[y0 + m:y1 - m, x0 + m:x1 - m]
            ch, cw = cell.shape[:2]
            if cw / ch > aspect:
                nw = int(ch * aspect)
                cell = cell[:, (cw - nw) // 2:(cw - nw) // 2 + nw]
            else:
                nh = int(cw / aspect)
                cell = cell[(ch - nh) // 2:(ch - nh) // 2 + nh]
            save_jpg(key, fit(cell, 360, 360), 88)


def cover(rgb, tw, th):
    h, w = rgb.shape[:2]
    s = max(tw / w, th / h)
    img = cv2.resize(rgb, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    y = (img.shape[0] - th) // 2
    x = (img.shape[1] - tw) // 2
    return img[y:y + th, x:x + tw]


def square_tile(rgb, size):
    """取中央正方形並做成可無縫重複的磚：邊緣換成位移半張後的內容（左右、上下自然相接），
    中央保留原圖，兩者之間平滑交叉淡化。"""
    h, w = rgb.shape[:2]
    side = min(h, w) - 20
    y, x = (h - side) // 2, (w - side) // 2
    tile = cv2.resize(rgb[y:y + side, x:x + side], (size, size), interpolation=cv2.INTER_AREA).astype(np.float32)
    shifted = np.roll(tile, (size // 2, size // 2), axis=(0, 1))
    ramp = np.clip(np.minimum(np.arange(size), size - 1 - np.arange(size)) / (size * 0.28), 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)  # smoothstep
    mask = np.minimum.outer(ramp, ramp)[..., None]
    return np.clip(mask * tile + (1 - mask) * shifted, 0, 255).astype(np.uint8)


def ground():
    rgb = load('07_ground.png')
    if rgb is None:
        return
    h, w = rgb.shape[:2]
    means = rgb.mean(axis=2).mean(axis=0)
    lo, hi = int(w * 0.4), int(w * 0.6)
    split = lo + int(np.argmin(means[lo:hi]))
    grass = rgb[:, :split - 10]
    dirt = rgb[:, split + 10:]
    # 取中央正方形，存成可重複貼的磚（遊戲裡以鏡像 2×2 拼接，接縫不會斷）
    save_jpg('ground_grass', square_tile(grass, 720), 86)
    save_jpg('ground_dirt', square_tile(dirt, 720), 86)


def ui_kit():
    rgb = load('09_ui_kit.png')
    if rgb is None:
        return
    rgba = key_magenta(rgb)
    mask = (rgba[..., 3] > 128).astype(np.uint8)
    mask = cv2.dilate(mask, np.ones((9, 9), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    comps = [stats[i] for i in range(1, n) if stats[i][cv2.CC_STAT_AREA] > 4000]
    pieces = []
    for x, y, cw, ch, area in comps:
        crop = rgba[y:y + ch, x:x + cw]
        pieces.append({'x': x, 'y': y, 'w': cw, 'h': ch, 'img': trim(crop, pad=2)})
    frame = max(pieces, key=lambda p: p['h'])
    others = [p for p in pieces if p is not frame]
    medal = min(others, key=lambda p: abs(p['w'] / p['h'] - 1.0) + (0 if p['w'] < 400 else 5))
    bars = sorted([p for p in others if p is not medal], key=lambda p: p['y'])
    if len(bars) < 3:
        sys.exit('介面素材切割失敗：找不到 3 條橫條')
    wood, b1, b2 = bars[0], bars[1], bars[2]

    def redness(p):
        img = p['img']
        a = img[..., 3] > 200
        return float(img[..., 0][a].mean() - img[..., 2][a].mean())

    red, grey = (b1, b2) if redness(b1) > redness(b2) else (b2, b1)

    frame_img = fit(frame['img'], 420, 600)
    save_png('card_frame', frame_img)
    manifest['cardFrame'] = frame_layout(frame_img)
    save_png('ui_wood', fit(wood['img'], 1000, 200))
    save_png('ui_button', fit(red['img'], 600, 200))
    save_png('ui_button_off', fit(grey['img'], 600, 200))
    save_png('ui_medal', fit(medal['img'], 160, 160))
    for key in ('ui_wood', 'ui_button', 'ui_button_off'):
        img = manifest['images'][key]
        manifest['nineSlice'][key] = {'l': round(img['h'] * 0.42), 'r': round(img['h'] * 0.42), 't': round(img['h'] * 0.3), 'b': round(img['h'] * 0.3)}


def light_runs(values, min_len=8, thresh=170):
    runs, start = [], None
    for i, v in enumerate(values):
        if v > thresh and start is None:
            start = i
        if v <= thresh and start is not None:
            if i - start > min_len:
                runs.append((start, i))
            start = None
    return runs


def frame_layout(img):
    """沿卡框中線找兩塊米色羊皮紙：上面是插圖窗，下面是文字框；中間的金色橫條放卡名。"""
    h, w = img.shape[:2]
    f = img[..., :3].astype(np.int16).min(axis=2)
    vertical = light_runs(f[:, w // 2])
    if len(vertical) >= 2:
        (ay0, ay1), (ty0, ty1) = vertical[0], vertical[-1]
    else:
        ay0, ay1, ty0, ty1 = int(h * 0.17), int(h * 0.52), int(h * 0.64), int(h * 0.90)

    def x_extent(y, fallback):
        runs = light_runs(f[y, :])
        if not runs:
            return fallback
        x0, x1 = max(runs, key=lambda r: r[1] - r[0])
        return x0, x1

    ax0, ax1 = x_extent((ay0 + ay1) // 2, (int(w * 0.16), int(w * 0.82)))
    tx0, tx1 = x_extent((ty0 + ty1) // 2, (int(w * 0.18), int(w * 0.80)))
    return {
        'w': w, 'h': h,
        'art': {'x': ax0 / w, 'y': ay0 / h, 'w': (ax1 - ax0) / w, 'h': (ay1 - ay0) / h},
        'text': {'x': tx0 / w, 'y': ty0 / h, 'w': (tx1 - tx0) / w, 'h': (ty1 - ty0) / h},
        'bannerY': (ay1 + (ty0 - ay1) * 0.38) / h,
        # 左上金幣（依目前卡框量測；換卡框圖時請重新確認）
        'coin': {'x': 0.136, 'y': 0.102, 'r': 0.115},
    }


def main():
    rgb = load('01_key_art.png')
    if rgb is not None:
        save_jpg('menu_bg', cover(rgb, 1920, 1080), 85)

    grid_sprites('02_towers.png', 4, 2, [
        ('tower_lion', 140, 150), ('tower_firecracker', 140, 150), ('tower_mirror', 140, 150), ('tower_windlion', 140, 150),
        ('tower_lantern', 140, 150), ('tower_incense', 140, 150), ('blocker_stone', 120, 140), ('temple', 220, 220),
    ])
    grid_sprites('03_enemies.png', 3, 2, [
        ('enemy_imp', 110, 100), ('enemy_jiangshi', 120, 120), ('enemy_fox', 150, 110),
        ('enemy_wisp', 100, 92), ('enemy_wangliang', 130, 124), ('enemy_ghostking', 160, 156),
    ])
    grid_sprites('04_nian.png', 1, 1, [('enemy_nian', 300, 300)])
    grid_sprites('08_props.png', 4, 3, [
        ('prop_bamboo', 120, 130), ('prop_bush', 120, 110), ('prop_rocks', 120, 110), None,
        ('prop_stone_lantern', 100, 130), ('prop_fence', 130, 100), ('prop_banyan', 200, 200), ('prop_grass', 110, 110),
        ('prop_jar', 100, 110), ('prop_flag', 100, 130), ('prop_mushrooms', 110, 100), None,
    ])
    ui_kit()
    layout = manifest['cardFrame']
    aspect = (layout['art']['w'] * layout['w']) / (layout['art']['h'] * layout['h']) if layout else 1.4
    card_arts('05_cards_guardians.png', ['art_lion', 'art_firecracker', 'art_mirror', 'art_windlion',
                                         'art_lantern', 'art_incense', 'art_stone', 'card_back'], aspect)
    card_arts('06_cards_spells.png', ['art_fire', 'art_freeze', 'art_thunder', 'art_salt',
                                      'art_joss', 'art_peace', 'art_divine', 'art_fireworks'], aspect)
    ground()

    GEN.mkdir(parents=True, exist_ok=True)
    body = json.dumps(manifest, ensure_ascii=False, indent=2)
    (GEN / 'assets.js').write_text(
        '// 由 tools/process_art.py 自動產生，請勿手動修改。\n'
        f'export const ASSETS = {body};\n',
        encoding='utf-8',
    )
    print(f'完成：{len(manifest["images"])} 張素材 → {OUT}')


if __name__ == '__main__':
    main()
