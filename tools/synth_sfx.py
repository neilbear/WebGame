"""用程式合成《廟口保衛戰》的音效，輸出到 audio-src/synth/<名稱>.wav。

遊戲現在用的是真實錄音（見 tools/cut_sfx.py）；這支程式只留作備用，
要改回合成音，把 audio-src/synth/ 裡想用的檔案複製到 audio-src/ 再執行 process_audio.py。

用法（在 temple-defense 資料夾）：
    python tools/synth_sfx.py            # 產生全部
    python tools/synth_sfx.py coin heal  # 只產生指定的幾個
需要：pip install numpy scipy

全部由程式從零合成，沒有取樣，沒有授權問題。
"""
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'audio-src' / 'synth'
rng = np.random.default_rng(20261213)

# 中國五聲音階（D 宮）
D_PENTA = [293.66, 329.63, 369.99, 440.00, 493.88]


def penta(step, base_octave=0):
    octave, degree = divmod(step, 5)
    return D_PENTA[degree] * 2 ** (octave + base_octave)


# ---------- 基本工具 ----------
def tt(d):
    return np.arange(int(SR * d)) / SR


def noise(d):
    return rng.standard_normal(int(SR * d))


def filt(x, kind, f, order=2):
    sos = butter(order, f, btype=kind, fs=SR, output='sos')
    return sosfilt(sos, x)


def env(d, attack=0.002, tau=0.1, hold=0.0):
    t = tt(d)
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    decay = np.where(t < attack + hold, 1.0, np.exp(-(t - attack - hold) / tau))
    return a * decay


def sweep(d, f0, f1, shape='exp'):
    t = tt(d)
    f = f0 * (f1 / f0) ** (t / d) if shape == 'exp' else f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def svf_band(x, fc, damping=0.6):
    """可隨時間改變中心頻率的帶通濾波（state variable filter）。"""
    fc = np.broadcast_to(fc, x.shape)
    f = 2 * np.sin(np.pi * np.minimum(fc, SR / 6) / SR)
    low = band = 0.0
    out = np.empty_like(x)
    for i in range(len(x)):
        high = x[i] - low - damping * band
        band += f[i] * high
        low += f[i] * band
        out[i] = band
    return out


def modal(d, base, ratios, taus, amps, glide=1.0, glide_time=0.5):
    """多個泛音各自衰減：鐘、鑼、金屬碰撞。glide < 1 表示音高往下彎（大鑼）。"""
    t = tt(d)
    bend = 1 + (glide - 1) * np.clip(t / glide_time, 0, 1)
    out = np.zeros_like(t)
    for r, tau, a in zip(ratios, taus, amps):
        phase = 2 * np.pi * np.cumsum(base * r * bend) / SR + rng.uniform(0, 2 * np.pi)
        out += a * np.sin(phase) * np.exp(-t / tau)
    return out


def pluck(freq, d=1.2, brightness=0.6, decay=0.996):
    """Karplus–Strong 撥弦，聽起來像古箏／琵琶。"""
    n = int(SR / freq)
    burst = rng.uniform(-1, 1, n)
    burst = brightness * burst + (1 - brightness) * filt(burst, 'lowpass', 2000)
    x = np.zeros(int(SR * d))
    x[:n] = burst
    a = np.zeros(n + 2)
    a[0] = 1
    a[n] -= 0.5 * decay
    a[n + 1] -= 0.5 * decay
    y = lfilter([1.0], a, x)
    return y * env(d, 0.001, d / 2.5)


def place(out, x, at, gain=1.0):
    i = int(at * SR)
    if i >= len(out):
        return out
    j = min(len(out), i + len(x))
    out[i:j] += gain * x[: j - i]
    return out


def reverb(x, decay=0.6, mix=0.2, tone=5000):
    ir = noise(decay) * np.exp(-tt(decay) / (decay / 6.9))
    ir = filt(ir, 'lowpass', tone)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    wet = fftconvolve(x, ir)
    dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
    return dry + mix * wet


def grains(d, count, times, make):
    out = np.zeros(int(SR * d))
    for when in times(count):
        place(out, make(), when)
    return out


def finish(x, fade=0.03):
    x = x - np.mean(x)
    n = int(SR * fade)
    if len(x) > n:
        x[-n:] *= np.linspace(1, 0, n)
    peak = np.max(np.abs(x)) + 1e-9
    return x / peak * 0.89


def save(name, x, stereo=None):
    OUT.mkdir(parents=True, exist_ok=True)
    if stereo is not None:
        data = np.stack([finish(x), finish(stereo)], axis=1)
        channels = 2
    else:
        data = finish(x)[:, None]
        channels = 1
    pcm = (np.clip(data, -1, 1) * 32767).astype('<i2')
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ---------- 各個音效 ----------
def card_play():
    d = 0.22
    fc = np.linspace(1500, 5200, int(SR * d))
    swish = svf_band(noise(d), fc, 0.8) * env(d, 0.03, 0.06)
    flick = np.zeros(int(SR * d))
    place(flick, filt(noise(0.01), 'highpass', 3000) * env(0.01, 0.0005, 0.002), 0.11, 0.5)
    return reverb(swish + flick, 0.25, 0.1)


def place_tower():
    d = 0.5
    thump = sweep(d, 170, 80) * env(d, 0.003, 0.12)
    hit = filt(noise(d), 'bandpass', [350, 1400]) * env(d, 0.001, 0.035) * 1.3
    gravel = grains(d, 14, lambda n: np.sort(rng.uniform(0.03, 0.25, n)),
                    lambda: filt(noise(0.006), 'highpass', 2500) * env(0.006, 0.0005, 0.0015) * rng.uniform(0.1, 0.3))
    return reverb(thump + 0.6 * hit + gravel, 0.3, 0.12, 3000)


def upgrade():
    d = 1.2
    out = np.zeros(int(SR * d))
    for i, step in enumerate([5, 6, 7, 8, 9, 10]):
        place(out, pluck(penta(step), 0.9, 0.7), i * 0.045, 0.6)
    shimmer = np.sin(2 * np.pi * penta(12) * tt(d)) * env(d, 0.05, 0.25) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt(d)))
    return reverb(out + 0.15 * shimmer, 0.8, 0.25)


def lion_bite():
    d = 0.26
    t = tt(d)
    saw = 2 * ((95 * t) % 1) - 1
    growl = filt(saw * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t)), 'lowpass', 900) * env(d, 0.01, 0.07)
    snap = np.zeros(int(SR * d))
    place(snap, filt(noise(0.03), 'bandpass', [1800, 6500]) * env(0.03, 0.0005, 0.007), 0.07, 1.2)
    return reverb(0.8 * growl + snap, 0.2, 0.08)


def firecracker():
    d = 0.75
    out = np.zeros(int(SR * d))
    times = np.sort(rng.uniform(0, 0.45, 9))
    for k, when in enumerate(times):
        pop = filt(noise(0.05), 'bandpass', [rng.uniform(1200, 2200), rng.uniform(6000, 9000)])
        pop *= env(0.05, 0.0003, rng.uniform(0.004, 0.008)) * rng.uniform(0.6, 1.0)
        body = np.sin(2 * np.pi * rng.uniform(150, 260) * tt(0.05)) * env(0.05, 0.0005, 0.01) * 0.35
        place(out, pop + body, when)
    sizzle = filt(noise(d), 'highpass', 5000) * env(d, 0.01, 0.25) * 0.06
    return reverb(out + sizzle, 0.5, 0.25, 6000)


def mirror_beam():
    d = 0.4
    tone = sum(sweep(d, 800 * k, 2100 * k) for k in (1.0, 1.007, 0.993)) / 3
    tone += 0.3 * sweep(d, 1600, 4200)
    shine = filt(noise(d), 'highpass', 6000) * env(d, 0.005, 0.07) * 0.25
    return reverb(tone * env(d, 0.01, 0.12) + shine, 0.4, 0.2)


def wind():
    d = 1.0
    n = int(SR * d)
    fc = np.interp(np.arange(n), [0, n * 0.4, n], [350, 950, 450])
    gust = svf_band(noise(d), fc, 0.35)
    shape = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 1.5
    rumble = filt(noise(d), 'lowpass', 500) * 0.4
    return (gust + rumble) * shape


def fire_spell():
    d = 1.1
    n = int(SR * 0.4)
    whoosh = np.zeros(int(SR * d))
    place(whoosh, svf_band(noise(0.4), np.linspace(250, 2400, n), 0.7) * env(0.4, 0.06, 0.15), 0)
    rumble = filt(noise(d), 'lowpass', 180) * env(d, 0.02, 0.35) * 1.4
    crackle = grains(d, 28, lambda c: 0.1 + 0.8 * rng.power(0.6, c),
                     lambda: filt(noise(0.004), 'highpass', 2000) * env(0.004, 0.0003, 0.001) * rng.uniform(0.2, 0.6))
    return reverb(whoosh + rumble + crackle, 0.4, 0.15)


def freeze_spell():
    d = 1.0
    pings = grains(d, 32, lambda c: 0.5 * rng.power(1.6, c),
                   lambda: np.sin(2 * np.pi * rng.uniform(2500, 7000) * tt(0.12)) * env(0.12, 0.001, rng.uniform(0.02, 0.07)) * rng.uniform(0.15, 0.35))
    chime = np.zeros(int(SR * d))
    place(chime, modal(0.9, 1320, [1, 2.32, 4.25, 6.63], [0.6, 0.4, 0.25, 0.15], [0.5, 0.3, 0.2, 0.1]), 0.05)
    crunch = filt(noise(d), 'bandpass', [3000, 8000]) * env(d, 0.002, 0.05) * 0.5
    return reverb(pings + chime + crunch, 0.7, 0.3, 8000)


def thunder_spell():
    d = 2.4
    crack = filt(noise(d), 'highpass', 1000) * env(d, 0.0005, 0.025)
    crackle = grains(d, 10, lambda c: rng.uniform(0.01, 0.18, c),
                     lambda: filt(noise(0.02), 'highpass', 1500) * env(0.02, 0.0005, 0.006) * rng.uniform(0.3, 0.7))
    brown = np.cumsum(noise(d))
    brown = filt(brown - brown.mean(), 'highpass', 25)
    brown /= np.max(np.abs(brown)) + 1e-9
    wobble = filt(np.abs(noise(d)), 'lowpass', 6)
    wobble /= np.max(wobble) + 1e-9
    rumble = filt(brown, 'lowpass', 320) * env(d, 0.06, 0.65) * (0.5 + wobble) * 1.6
    return reverb(crack + crackle + rumble, 1.2, 0.3, 4000)


def salt():
    d = 0.7
    sprinkle = grains(d, 70, lambda c: 0.45 * rng.power(0.7, c),
                      lambda: filt(noise(0.003), 'highpass', 4000) * env(0.003, 0.0002, 0.0008) * rng.uniform(0.1, 0.4))
    shimmer = (np.sin(2 * np.pi * 3520 * tt(d)) + 0.6 * np.sin(2 * np.pi * 5274 * tt(d))) * env(d, 0.05, 0.25) * 0.06
    return reverb(sprinkle + shimmer, 0.4, 0.15, 9000)


def coin():
    d = 0.7
    out = np.zeros(int(SR * d))
    for when in (0.0, 0.07, 0.16):
        s = rng.uniform(0.95, 1.05)
        place(out, modal(0.4, 2100 * s, [1, 1.6, 2.24, 2.93], [0.18, 0.12, 0.08, 0.05], [1, 0.6, 0.4, 0.25]), when, rng.uniform(0.6, 1))
    embers = grains(d, 8, lambda c: rng.uniform(0.2, 0.55, c),
                    lambda: filt(noise(0.004), 'highpass', 2500) * env(0.004, 0.0003, 0.001) * 0.25)
    return reverb(out + embers, 0.3, 0.15)


def heal():
    d = 2.2
    bell = modal(d, 620, [1, 1.003, 2.71, 5.15, 8.4], [1.6, 1.6, 0.9, 0.5, 0.3], [1, 0.5, 0.45, 0.25, 0.12])
    strike = filt(noise(0.02), 'lowpass', 3000) * env(0.02, 0.0005, 0.004)
    return reverb(place(bell, strike, 0, 0.4), 1.0, 0.25)


def draw():
    d = 0.65
    def clack():
        f = rng.uniform(800, 1300)
        body = (np.sin(2 * np.pi * f * tt(0.08)) + 0.5 * np.sin(2 * np.pi * 2.4 * f * tt(0.08))) * env(0.08, 0.0005, 0.02)
        tick = filt(noise(0.08), 'bandpass', [1500, 4000]) * env(0.08, 0.0003, 0.005)
        return (0.6 * body + tick) * rng.uniform(0.4, 1.0)
    return reverb(grains(d, 10, lambda c: np.sort(rng.uniform(0, 0.45, c)), clack), 0.3, 0.15)


def enemy_die():
    d = 0.45
    t = tt(d)
    puff = filt(noise(d), 'lowpass', 1200) * env(d, 0.01, 0.07) * 0.7
    f = 900 * (240 / 900) ** (t / 0.3) * (1 + 0.04 * np.sin(2 * np.pi * 18 * t))
    whee = np.sin(2 * np.pi * np.cumsum(np.maximum(f, 200)) / SR) * env(d, 0.005, 0.11) * 0.4
    return reverb(puff + whee, 0.3, 0.12)


def leak():
    d = 1.8
    drum = sweep(d, 140, 75) * env(d, 0.002, 0.22) + filt(noise(d), 'bandpass', [300, 1200]) * env(d, 0.001, 0.04) * 0.6
    gong = modal(d, 233, [1, 1.47, 2.09, 2.56, 3.2, 4.4], [1.2, 0.8, 0.6, 0.4, 0.3, 0.2], [0.7, 0.55, 0.4, 0.3, 0.2, 0.12], glide=0.96)
    return reverb(drum + 0.8 * gong, 0.8, 0.2)


def wave_start():
    d = 3.2
    ratios = np.sort(np.concatenate([[1], rng.uniform(1.3, 9, 11)]))
    taus = np.linspace(2.0, 0.4, len(ratios))
    amps = 1 / (1 + np.arange(len(ratios)) * 0.5)
    gong = modal(d, 110, ratios, taus, amps, glide=0.96, glide_time=0.8)
    crash = filt(noise(d), 'bandpass', [300, 6000]) * env(d, 0.002, 0.35) * 0.5
    out = gong + crash
    for when, gain in ((0.45, 1.0), (0.75, 0.8), (1.05, 1.0)):
        hit = sweep(0.5, 95, 50) * env(0.5, 0.002, 0.16) + filt(noise(0.5), 'lowpass', 600) * env(0.5, 0.001, 0.03) * 0.5
        place(out, hit, when, gain * 1.4)
    return reverb(out, 1.5, 0.3)


def boss_roar():
    d = 2.1
    t = tt(d)
    f0 = np.interp(t, [0, 0.4, 1.3, d], [95, 135, 115, 80])
    f0 = f0 * (1 + 0.04 * np.sin(2 * np.pi * 7 * t)) * (1 + 0.03 * filt(noise(d), 'lowpass', 30))
    phase = np.cumsum(f0) / SR
    saw = 2 * (phase % 1) - 1
    source = saw * (0.6 + 0.4 * np.sin(2 * np.pi * 26 * t)) + 0.5 * filt(noise(d), 'lowpass', 1500)
    vowel = sum(g * filt(source, 'bandpass', [f / 1.25, f * 1.25]) for f, g in ((650, 1.0), (1100, 0.8), (2500, 0.4)))
    shape = np.clip(t / 0.15, 0, 1) * np.clip((d - t) / 0.8, 0, 1)
    sub = np.sin(2 * np.pi * np.cumsum(f0 / 2) / SR) * 0.35
    roar = np.tanh(2.2 * (vowel + sub) * shape)
    return reverb(roar, 1.2, 0.25, 3500)


def victory():
    d = 4.8
    left = np.zeros(int(SR * d))
    right = np.zeros(int(SR * d))
    for i, step in enumerate(range(5, 17)):
        p = pluck(penta(step), 1.2, 0.65)
        pan = 0.3 + 0.4 * (i / 11)
        place(left, p, i * 0.06, 1 - pan)
        place(right, p, i * 0.06, pan)
    for step in (10, 13, 15):
        p = pluck(penta(step), 2.5, 0.6)
        place(left, p, 0.85, 0.7)
        place(right, p, 0.86, 0.7)
    gong = modal(3.0, 262, [1, 1.52, 2.31, 3.1], [1.5, 0.9, 0.6, 0.4], [0.6, 0.4, 0.25, 0.15])
    place(left, gong, 0.85, 0.6)
    place(right, gong, 0.85, 0.6)
    fc = firecracker()
    for when in (1.2, 1.9):
        place(left, fc, when, 0.25)
        place(right, fc, when + 0.05, 0.25)
    return reverb(left, 1.0, 0.2), reverb(right, 1.0, 0.2)


def defeat():
    d = 4.5
    t = tt(d)
    notes = [(0.0, 440.0), (0.7, 392.0), (1.4, 329.63), (2.2, 293.66)]
    f = np.full_like(t, notes[0][1])
    for (start, freq), (nxt, _) in zip(notes, notes[1:] + [(d, 0)]):
        mask = (t >= start) & (t < nxt)
        f[mask] = freq
    f = filt(f, 'lowpass', 12)  # 音與音之間滑音，像二胡換把
    depth = 0.006 + 0.012 * np.clip((t % 0.7) / 0.7, 0, 1)
    f = f * (1 + depth * np.sin(2 * np.pi * 5.5 * t))
    phase = np.cumsum(f) / SR
    saw = 2 * (phase % 1) - 1
    erhu = filt(saw, 'lowpass', 2200) * np.clip(t / 0.2, 0, 1) * np.clip((d - t) / 1.6, 0, 1)
    gong = modal(d, 98, [1, 1.45, 2.1], [1.8, 1.0, 0.6], [0.5, 0.3, 0.2], glide=0.97)
    mix = erhu * 0.8 + gong * 0.6
    return reverb(mix, 1.2, 0.35), reverb(mix * 0.95, 1.2, 0.33)


SOUNDS = {
    'card_play': card_play, 'place_tower': place_tower, 'upgrade': upgrade, 'lion_bite': lion_bite,
    'firecracker': firecracker, 'mirror_beam': mirror_beam, 'wind': wind, 'fire_spell': fire_spell,
    'freeze_spell': freeze_spell, 'thunder_spell': thunder_spell, 'salt': salt, 'coin': coin, 'heal': heal,
    'draw': draw, 'enemy_die': enemy_die, 'leak': leak, 'wave_start': wave_start, 'boss_roar': boss_roar,
    'victory': victory, 'defeat': defeat,
}


def main():
    names = sys.argv[1:] or list(SOUNDS)
    for name in names:
        result = SOUNDS[name]()
        if isinstance(result, tuple):
            save(name, result[0], result[1])
        else:
            save(name, result)
        print(f'{name}.wav')


if __name__ == '__main__':
    main()
