# audio-src

- `pixabay/`：音效用的真實錄音原檔（來源見 `CREDITS.md`）。
- `<名稱>.wav`：由 `python tools/cut_sfx.py` 從原檔剪出來的音效，不要手動改，要改請改 `tools/cut_sfx.py` 的秒數。
- `click.wav`：Kenney 的按鈕聲。
- `bgm_*.mp3`：Suno 生成的配樂。

改完執行 `python tools/process_audio.py`，會自動處理成 `public/audio/`。
