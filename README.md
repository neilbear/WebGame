# 廟口保衛戰

即時出牌的卡牌塔防：年獸帶著百鬼來襲，用符咒卡守住土地公廟。Phaser 3 + Vite。

## 啟動

需要 Node.js 20.19+ 或 22.12+。在這個資料夾（temple-defense）執行：

```powershell
npm install
npm run dev
```

打開終端機顯示的網址（預設 http://127.0.0.1:5173/）。

- `npm test`：路線產生、牌庫、獎勵、波次的規則測試
- `npm run build`：正式打包到 `dist/`，可以放到任何靜態網站

## 操作

- 把手牌拖到戰場出牌；或按 1–6 選牌，再點位置。右鍵或 Esc 取消。
- 同種守護的卡疊到已建好的塔上可以升級（最高 Lv3）。
- 空白鍵暫停 · F 切換 2 倍速 · M 靜音 · 整備時按 Enter 立即開戰。
- 網址加上 `?seed=123` 可以重玩同一張隨機地圖；加上 `?scale=2` 可以強制用 2 倍解析度繪製。
- 切換到其他視窗時遊戲會自動暫停。

## 檔案

- `DESIGN.md`：已確認的設計（卡牌、妖魔、規則）
- `NANOBANANA_PROMPTS.md`：美術生圖清單與提示詞
- `SUNO_PROMPTS.md`：配樂的 Suno 提示詞
- `CREDITS.md`：素材來源與授權
- `src/config.js`：畫面尺寸、香火、手牌等常數
- `src/data/`：卡牌、妖魔、波次資料（調數值改這裡）
- `src/logic/`：不依賴畫面的規則（隨機路線、牌庫、獎勵）
- `src/game/`：戰場、妖魔、守護、法術、特效
- `src/ui/`：狀態列、手牌、獎勵與結束畫面
- `src/scenes/`：載入、主選單、戰鬥、背景載入配樂
- `art-src/`：Nano Banana 原圖；`public/assets/`：處理後的遊戲素材

## 更新美術

重新生成某張圖後，用同樣檔名覆蓋 `art-src/` 裡的原圖，再執行：

```powershell
pip install pillow numpy opencv-python
python tools/process_art.py
```

程式會去背、切圖、縮放，並更新 `public/assets/` 和 `src/generated/assets.js`。

## 更新聲音

音效是 Pixabay 的真實錄音，原檔在 `audio-src/pixabay/`（來源見 `CREDITS.md`）。要換片段就改 `tools/cut_sfx.py` 的秒數，再執行：

```powershell
python tools/cut_sfx.py            # 從原檔剪出音效到 audio-src/
```

Suno 配樂用 `SUNO_PROMPTS.md` 的檔名（bgm_prep / bgm_battle / bgm_boss）存進 `audio-src/`。放好後執行（需要 ffmpeg）：

```powershell
python tools/process_audio.py
```

程式會剪掉頭尾靜音、統一音量，把配樂做成可無縫循環，輸出到 `public/audio/` 並更新 `src/generated/audio.js`。`audio-src/` 裡的檔案都要留著，每次執行都會依它重建清單。
