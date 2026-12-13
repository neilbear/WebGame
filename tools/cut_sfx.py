"""從 audio-src/pixabay/ 的真實錄音剪出遊戲音效，輸出 audio-src/<名稱>.wav（之後由 process_audio.py 處理）。

用法（在 temple-defense 資料夾）：
    python tools/cut_sfx.py
    python tools/process_audio.py
需要：ffmpeg 在 PATH 上。

每個音效由一或多層錄音組成：(檔名, 從第幾秒開始, 取幾秒, 音量 dB, 延後幾秒)。
想換聲音，就改下面 CUTS 的秒數或檔案；來源與授權見 CREDITS.md。
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'audio-src' / 'pixabay'
OUT = ROOT / 'audio-src'

# key: (層列表, 總長秒數, 結尾淡出秒數, 是否雙聲道)
CUTS = {
    # 鞭炮串塔：一小串連續爆竹聲
    'firecracker': ([('firecracker-106974', 0.08, 0.75, 0, 0)], 0.75, 0.12, False),
    # 石獅攻擊：獅子低吼
    'lion_bite': ([('lion-snarl-growl-354324', 4.02, 0.5, 0, 0)], 0.5, 0.15, False),
    # 鬼怪消散：一陣煙
    'enemy_die': ([('poof-80161', 0.48, 0.5, 0, 0)], 0.5, 0.2, False),
    # 出牌：紙張翻動
    'card_play': ([('paper-flipping-351981', 0.6, 0.45, 0, 0)], 0.45, 0.12, False),
    # 放置塔：石頭落地
    'place_tower': ([('heavy-boulder-thud-515257', 0.29, 0.8, 0, 0)], 0.8, 0.3, False),
    # 開戰：大銅鑼
    'wave_start': ([('asian-gong-102397', 0.0, 4.4, 0, 0)], 4.4, 2.0, False),
    # 鬼怪闖進廟：木頭碎裂＋低沉鑼聲
    'leak': ([('wood-crate-destory-2-97263', 0.08, 1.3, 0, 0),
              ('low-gong-hit-641766', 0.0, 2.4, -9, 0)], 2.4, 1.0, False),
    # 年獸：巨獸咆哮
    'boss_roar': ([('epic-dragon-roar-364481', 0.05, 3.2, 0, 0)], 3.2, 0.6, False),
    # 八卦鏡：玻璃鏡面「叮」
    'mirror_beam': ([('glass-ting-89283', 0.0, 0.9, 0, 0)], 0.9, 0.45, False),
    # 風獅爺：一陣強風
    'wind': ([('gust-of-wind-511325', 0.0, 1.15, 0, 0)], 1.15, 0.3, False),
    # 火符：火焰轟起
    'fire_spell': ([('big-fire-blast-whoosh-561961', 0.1, 1.5, 0, 0)], 1.5, 0.5, False),
    # 定身符：水結成冰的碎裂聲
    'freeze_spell': ([('ice-freezing-445024', 0.72, 1.6, 0, 0)], 1.6, 0.3, False),
    # 雷符：落雷炸裂＋雷聲滾動
    'thunder_spell': ([('lightning-strike-386161', 0.12, 1.0, 0, 0),
                       ('dry-thunder-443132', 0.3, 3.2, 3, 0.15)], 3.35, 1.0, False),
    # 撒鹽：一把米粒灑落
    'salt': ([('rice-falling-into-a-rice-bowl-67617', 7.76, 1.1, 0, 0)], 1.1, 0.4, False),
    # 燒金紙／香爐：銅板落下
    'coin': ([('coin-drop-229314', 0.09, 0.75, 0, 0)], 0.75, 0.25, False),
    # 平安符：編鐘
    'heal': ([('bianzhong-bell-sound-effect-526859', 0.70, 3.1, 0, 0)], 3.1, 1.2, False),
    # 求籤：搖籤筒
    'draw': ([('pencils-shake-throw-33800', 7.45, 1.55, 0, 0)], 1.55, 0.3, False),
    # 升級：法鈴（開光加持）
    'upgrade': ([('handbell-81953', 0.08, 1.2, 0, 0)], 1.2, 0.4, False),
    # 勝利：新年喜慶樂句，底下墊一串鞭炮
    'victory': ([('chinese-new-year-logo-483677', 0.05, 5.2, 0, 0),
                 ('firecrackers-178799', 0.5, 4.7, -15, 0.5)], 5.2, 1.2, True),
    # 失敗：低沉鑼聲接一段哀傷的竹笛
    'defeat': ([('low-gong-hit-641766', 0.0, 3.6, -6, 0),
                ('bamboo-flute-577614', 0.03, 3.4, 0, 0.25)], 3.7, 0.9, True),
}


def cut(key, layers, length, fade, stereo):
    args = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error']
    chains = []
    for i, (name, start, dur, gain, delay) in enumerate(layers):
        args += ['-ss', str(start), '-t', str(dur), '-i', str(SRC / f'{name}.mp3')]
        chains.append(f'[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume={gain}dB,'
                      f'afade=t=in:st=0:d=0.005,adelay={int(delay * 1000)}:all=1[l{i}]')
    mix = ''.join(f'[l{i}]' for i in range(len(layers)))
    graph = ';'.join(chains) + (f';{mix}amix=inputs={len(layers)}:normalize=0:duration=longest,'
                                f'atrim=0:{length},afade=t=out:st={length - fade}:d={fade}[out]')
    args += ['-filter_complex', graph, '-map', '[out]', '-ac', '2' if stereo else '1', '-ar', '44100',
             str(OUT / f'{key}.wav')]
    subprocess.run(args, check=True)


def main():
    for key, (layers, length, fade, stereo) in CUTS.items():
        cut(key, layers, length, fade, stereo)
        print(f'{key}.wav ← ' + ' + '.join(layer[0] for layer in layers))
    print(f'完成：{len(CUTS)} 個音效')


if __name__ == '__main__':
    main()
