"""把 audio-src/ 的音檔（cut_sfx.py 剪好的音效、Suno 配樂）處理成遊戲用的檔案（public/audio/）。

用法（在 temple-defense 資料夾）：
    python tools/process_audio.py
需要：ffmpeg 在 PATH 上。

檔名決定用途（不分副檔名，mp3 / wav / m4a 都可以）：
- bgm_*.xxx       → 配樂：去頭尾靜音、統一響度、最長 150 秒、尾端淡入開頭做成無縫循環
- victory / defeat → 勝敗短樂句：去頭尾靜音、最長 8 秒、淡出
- 其他            → 音效：去頭尾靜音、最長 3 秒、淡出、轉單聲道
輸出 public/audio/<key>.mp3，並更新 src/generated/audio.js。
遊戲用到的音效名稱見 tools/cut_sfx.py；沒有對應檔案的音效會用程式合成的備用聲音。
只處理 audio-src/ 這一層，子資料夾（pixabay/、synth/）不會被讀到。
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'audio-src'
OUT = ROOT / 'public' / 'audio'
GEN = ROOT / 'src' / 'generated' / 'audio.js'
EXTS = {'.mp3', '.wav', '.m4a', '.ogg', '.flac'}
STINGS = {'victory', 'defeat'}  # 勝敗樂句：保留較長、雙聲道
# 尾音較長的音效（鑼、雷、鐘、怒吼）保留比 3 秒長
LONG_SFX = {'wave_start': 4.5, 'thunder_spell': 3.5, 'boss_roar': 3.3, 'heal': 3.2, 'leak': 2.6}
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse'


def run(args):
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *args], check=True)


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)],
                         capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def process_music(src, dst, tmp):
    # 去頭尾靜音、統一響度、最長 150 秒
    run(['-i', str(src), '-af', f'{TRIM},loudnorm=I=-18:TP=-1.5:LRA=11', '-t', '150', '-ar', '44100', '-ac', '2', str(tmp)])
    total = duration(tmp)
    fade = min(2.0, total / 10)
    body = total - fade
    head, tail = tmp.with_name(tmp.stem + '_head.wav'), tmp.with_name(tmp.stem + '_tail.wav')
    # 無縫循環：把最後 fade 秒（淡出）疊到開頭（淡入），再切掉尾巴
    run(['-i', str(tmp), '-t', f'{body}', '-af', f'afade=t=in:st=0:d={fade}', str(head)])
    run(['-ss', f'{body}', '-i', str(tmp), '-af', f'afade=t=out:st=0:d={fade}', str(tail)])
    run(['-i', str(head), '-i', str(tail), '-filter_complex', '[0][1]amix=inputs=2:duration=first:normalize=0[out]',
         '-map', '[out]', '-b:a', '128k', str(dst)])
    head.unlink(missing_ok=True)
    tail.unlink(missing_ok=True)


def peak_db(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(path), '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True)
    for line in out.stderr.splitlines():
        if 'max_volume' in line:
            return float(line.split(':')[1].split('dB')[0])
    return 0.0


def process_short(src, dst, max_len, mono):
    # 短音效用峰值統一到 -1 dB（響度演算法對極短的聲音不準），各音效的相對音量由遊戲端控制
    gain = -1.0 - peak_db(src)
    run(['-i', str(src), '-af', f'{TRIM},volume={gain}dB,afade=t=out:st={max(0.0, max_len - 0.15)}:d=0.15',
         '-t', str(max_len), '-ar', '44100', '-ac', '1' if mono else '2', '-b:a', '128k', str(dst)])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {'sfx': {}, 'music': {}}
    files = sorted(p for p in SRC.glob('*') if p.suffix.lower() in EXTS) if SRC.exists() else []
    for src in files:
        key = src.stem.lower()
        dst = OUT / f'{key}.mp3'
        try:
            if key.startswith('bgm_'):
                process_music(src, dst, OUT / f'_{key}_tmp.wav')
                (OUT / f'_{key}_tmp.wav').unlink(missing_ok=True)
                duration(dst)  # 確認輸出有效才列入清單
                manifest['music'][key] = f'audio/{key}.mp3'
            else:
                sting = key in STINGS or key.startswith('sting_')
                process_short(src, dst, 8.0 if sting else LONG_SFX.get(key, 3.0), mono=not sting)
                duration(dst)
                manifest['sfx'][key] = f'audio/{key}.mp3'
            print(f'{src.name} → {dst.name}（{duration(dst):.1f} 秒）')
        except subprocess.CalledProcessError as error:
            print(f'{src.name} 處理失敗：{error}')
    GEN.write_text(
        '// 由 tools/process_audio.py 自動產生，請勿手動修改。\n'
        '// 尚未放入 Suno 音檔時兩個清單都是空的，遊戲會使用合成的備用音效。\n'
        f'export const AUDIO = {json.dumps(manifest, ensure_ascii=False, indent=2)};\n',
        encoding='utf-8',
    )
    print(f'完成：{len(manifest["sfx"])} 個音效、{len(manifest["music"])} 首配樂')


if __name__ == '__main__':
    main()
