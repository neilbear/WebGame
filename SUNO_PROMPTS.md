# 《廟口保衛戰》Suno 配樂清單

生成後把檔案存進 `temple-defense/audio-src/`，**檔名用下表的「存檔名稱」**，副檔名是 mp3 或 wav 都可以。剪輯、統一音量、做成可循環都由 Claude 處理（`tools/process_audio.py`）。

只需要用 Suno 做 3 首配樂；音效已經做好了（見文末）。免費方案也能生成歌曲，課堂作業屬於非商業用途。

---

## A. 配樂 3 首（Suno 一般歌曲模式）

設定：Create → Custom，打開 **Instrumental**（純音樂），歌詞欄留空，把下面的英文貼進 **Style of Music**。每次會產生兩首，挑比較好聽的那首。

| 存檔名稱 | 用途 | Style of Music |
|---|---|---|
| `bgm_prep.mp3` | 主選單、每波開戰前的整備 | `instrumental, traditional Chinese folk, guzheng, erhu, dizi flute, soft temple bells, calm night, mysterious but warm, festive lantern atmosphere, 85 bpm, video game background music, steady and loopable, no vocals` |
| `bgm_battle.mp3` | 一般戰鬥（第 1–7 波） | `instrumental, energetic Chinese festival battle music, Chinese drums, suona, erhu, pipa, gongs and cymbals, playful but tense, adventurous, 130 bpm, video game combat music, steady and loopable, no vocals` |
| `bgm_boss.mp3` | 第 8 波年獸戰 | `instrumental, epic boss battle, heavy Chinese war drums, lion dance drums and cymbals, suona lead, low brass, dramatic choir pads, intense, 145 bpm, video game boss music, steady and loopable, no vocals` |

小提醒：選曲風平穩、沒有明顯開頭與結尾的版本，循環起來比較自然。

---

## 音效：已完成，不需要用 Suno

音效（21 個）已經做好放進遊戲了：按鈕聲用 Kenney 的 CC0 素材，其他由 `tools/synth_sfx.py` 用程式合成，來源見 `CREDITS.md`。

如果之後覺得某個音效不好聽，可以從任何免費音效網站下載 CC0 授權的檔案，用同樣檔名（例如 `boss_roar.mp3`）放進 `audio-src/`，再執行 `python tools/process_audio.py`。記得刪掉同名的 `.wav`，不然兩個檔案會互相覆蓋。音效名稱和用途對照見 `src/audio/Audio.js` 開頭。
