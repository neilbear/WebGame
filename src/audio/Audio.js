import { AUDIO } from '../generated/audio.js';

// 聲音管理：有音檔（public/audio/，清單見 src/generated/audio.js）就播檔案，
// 沒有的音效改用 Web Audio 即時合成的備用聲音；配樂沒有檔案就不播。
const THROTTLE_MS = { lion_bite: 90, enemy_die: 60, firecracker: 110, wind: 400, mirror_beam: 120 };
// 各音效的相對音量：越常出現的越小聲
const SFX_VOLUME = { click: 0.5, card_play: 0.7, place_tower: 0.43, upgrade: 0.45, lion_bite: 0.25, firecracker: 0.41, mirror_beam: 0.66, wind: 0.26, fire_spell: 0.6, freeze_spell: 1.0, thunder_spell: 0.88, salt: 0.34, coin: 0.44, heal: 0.45, draw: 0.65, enemy_die: 0.98, leak: 0.49, wave_start: 0.57, boss_roar: 0.54, victory: 0.47, defeat: 0.44 };
const STORAGE_KEY = 'temple-defense-audio';
const FIRST_MUSIC = 'bgm_prep';
const MUSIC_VOLUME = 0.45;
const DEFAULT_VOLUMES = { master: 1, music: 1, sfx: 1 };

// 音樂淡入淡出用獨立計時器，不綁在場景的動畫系統上：
// 換場景或重玩時場景動畫會被清掉，綁在上面會讓舊曲停不下來，或對已銷毀的曲目設定音量而當掉。
function fade(sound, from, to, ms, onDone) {
  clearInterval(sound.fadeTimer);
  const steps = Math.max(1, Math.round(ms / 50));
  let i = 0;
  const alive = () => sound.manager && !sound.pendingRemove;
  if (alive()) sound.setVolume(from);
  sound.fadeTimer = setInterval(() => {
    i += 1;
    if (!alive()) {
      clearInterval(sound.fadeTimer);
      return;
    }
    sound.setVolume(from + (to - from) * Math.min(1, i / steps));
    if (i >= steps) {
      clearInterval(sound.fadeTimer);
      onDone?.();
    }
  }, 50);
}

class AudioManager {
  constructor() {
    this.scene = null;
    this.muted = false;
    this.lastPlayed = new Map();
    this.musicKey = null;
    this.music = null;
    this.volumes = { ...DEFAULT_VOLUMES };
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
      this.muted = saved.muted === true;
      for (const kind of Object.keys(DEFAULT_VOLUMES)) {
        const v = Number(saved.volumes?.[kind]);
        if (Number.isFinite(v)) this.volumes[kind] = Math.min(1, Math.max(0, v));
      }
    } catch {
      this.muted = false;
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted: this.muted, volumes: this.volumes }));
    } catch {
      // 某些瀏覽器環境無法寫入 localStorage，只影響記住設定
    }
  }

  // 音量設定：kind 為 master（總音量）、music、sfx，值 0–1。
  setVolume(kind, value) {
    this.volumes[kind] = Math.min(1, Math.max(0, value));
    this.save();
    if (this.music && kind !== 'sfx') {
      clearInterval(this.music.fadeTimer);
      this.music.setVolume(this.musicTarget());
    }
  }

  musicTarget() {
    return MUSIC_VOLUME * this.volumes.master * this.volumes.music;
  }

  // Boot 場景只載入音效和第一首配樂（主選單用），其他配樂交給背景載入，遊戲可以更快開好。
  preload(scene) {
    for (const [key, file] of Object.entries(AUDIO.sfx)) scene.load.audio(key, file);
    if (AUDIO.music[FIRST_MUSIC]) scene.load.audio(FIRST_MUSIC, AUDIO.music[FIRST_MUSIC]);
  }

  preloadRestOfMusic(scene) {
    for (const [key, file] of Object.entries(AUDIO.music)) if (key !== FIRST_MUSIC) scene.load.audio(key, file);
    scene.load.on('filecomplete', (key, type) => {
      if (type === 'audio' && key === this.musicKey) this.startMusicIfReady();
    });
  }

  attach(scene) {
    this.scene = scene;
    scene.sound.mute = this.muted;
  }

  get ctx() {
    return this.scene?.sound?.context ?? null;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.scene) this.scene.sound.mute = this.muted;
    this.save();
    return this.muted;
  }

  play(key) {
    if (!this.scene || this.muted) return;
    const now = performance.now();
    const gap = THROTTLE_MS[key] ?? 40;
    if (now - (this.lastPlayed.get(key) ?? -Infinity) < gap) return;
    this.lastPlayed.set(key, now);
    const volume = (SFX_VOLUME[key] ?? 0.7) * this.volumes.master * this.volumes.sfx;
    if (volume < 0.001) return;
    if (AUDIO.sfx[key] && this.scene.cache.audio.exists(key)) {
      this.scene.sound.play(key, { volume });
      return;
    }
    const ctx = this.ctx;
    if (ctx && ctx.state === 'running' && SYNTH[key]) SYNTH[key](ctx, volume * 0.6);
  }

  playMusic(key) {
    if (!this.scene || this.musicKey === key) return;
    this.stopMusic();
    this.musicKey = key;
    this.startMusicIfReady(); // 還沒載完的話，載完時會自動開始
  }

  startMusicIfReady() {
    const key = this.musicKey;
    if (!key || this.music || !this.scene || !AUDIO.music[key] || !this.scene.cache.audio.exists(key)) return;
    this.music = this.scene.sound.add(key, { loop: true, volume: 0 });
    this.music.play();
    fade(this.music, 0, this.musicTarget(), 800);
  }

  stopMusic() {
    if (this.music) {
      const old = this.music;
      fade(old, old.volume, 0, 500, () => {
        old.stop();
        old.destroy();
      });
    }
    this.music = null;
    this.musicKey = null;
  }
}

export const audio = new AudioManager();
if (import.meta.env.DEV) window.__audio = audio;

// ---------- 合成的備用音效 ----------
function env(ctx, gain, attack, decay, start = ctx.currentTime) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  g.connect(ctx.destination);
  return g;
}

function tone(ctx, { type = 'sine', from, to = from, gain = 0.3, attack = 0.005, decay = 0.2, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  osc.connect(env(ctx, gain, attack, decay, t));
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

let noiseBuffer = null;
function noise(ctx, { filter = 'lowpass', freq = 2000, toFreq = freq, q = 0.8, gain = 0.3, attack = 0.005, decay = 0.2, delay = 0 }) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (toFreq !== freq) f.frequency.exponentialRampToValueAtTime(toFreq, t + attack + decay);
  src.connect(f);
  f.connect(env(ctx, gain, attack, decay, t));
  src.start(t);
  src.stop(t + attack + decay + 0.05);
}

const PENTA = [523, 587, 659, 784, 880, 1047];

const SYNTH = {
  click: (c, v) => tone(c, { type: 'triangle', from: 900, to: 600, gain: 0.2 * v, decay: 0.05 }),
  card_play: (c, v) => noise(c, { filter: 'bandpass', freq: 1200, toFreq: 4000, gain: 0.35 * v, attack: 0.02, decay: 0.12 }),
  place_tower: (c, v) => { tone(c, { from: 160, to: 60, gain: 0.6 * v, decay: 0.22 }); noise(c, { freq: 600, gain: 0.25 * v, decay: 0.12 }); },
  upgrade: (c, v) => [0, 2, 4].forEach((n, i) => tone(c, { type: 'triangle', from: PENTA[n] * 2, gain: 0.25 * v, decay: 0.18, delay: i * 0.07 })),
  lion_bite: (c, v) => { tone(c, { type: 'square', from: 220, to: 90, gain: 0.18 * v, decay: 0.08 }); noise(c, { freq: 1500, gain: 0.15 * v, decay: 0.05 }); },
  firecracker: (c, v) => { for (let i = 0; i < 5; i += 1) noise(c, { filter: 'highpass', freq: 1500, gain: 0.35 * v, decay: 0.04, delay: i * 0.045 + Math.random() * 0.02 }); },
  mirror_beam: (c, v) => { tone(c, { from: 1200, to: 2600, gain: 0.22 * v, decay: 0.16 }); tone(c, { type: 'triangle', from: 600, to: 1300, gain: 0.12 * v, decay: 0.16 }); },
  wind: (c, v) => noise(c, { filter: 'bandpass', freq: 400, toFreq: 1400, q: 1.5, gain: 0.3 * v, attack: 0.12, decay: 0.35 }),
  fire_spell: (c, v) => { noise(c, { freq: 300, toFreq: 3000, gain: 0.5 * v, attack: 0.05, decay: 0.45 }); tone(c, { from: 90, to: 50, gain: 0.4 * v, decay: 0.3 }); },
  freeze_spell: (c, v) => [5, 4, 3, 5].forEach((n, i) => tone(c, { from: PENTA[n] * 2, gain: 0.2 * v, decay: 0.25, delay: i * 0.05 })),
  thunder_spell: (c, v) => { noise(c, { freq: 5000, toFreq: 300, gain: 0.6 * v, attack: 0.003, decay: 0.7 }); tone(c, { from: 70, to: 40, gain: 0.5 * v, decay: 0.6 }); },
  salt: (c, v) => { for (let i = 0; i < 6; i += 1) noise(c, { filter: 'highpass', freq: 6000, gain: 0.18 * v, decay: 0.03, delay: i * 0.035 }); },
  coin: (c, v) => { tone(c, { type: 'triangle', from: 1320, gain: 0.25 * v, decay: 0.12 }); tone(c, { type: 'triangle', from: 1760, gain: 0.25 * v, decay: 0.25, delay: 0.08 }); },
  heal: (c, v) => { tone(c, { from: 880, gain: 0.25 * v, decay: 0.9 }); tone(c, { from: 1320, gain: 0.12 * v, decay: 0.7 }); },
  draw: (c, v) => { for (let i = 0; i < 4; i += 1) tone(c, { type: 'triangle', from: 700 + Math.random() * 300, gain: 0.15 * v, decay: 0.04, delay: i * 0.06 }); },
  enemy_die: (c, v) => { noise(c, { filter: 'bandpass', freq: 900, toFreq: 300, gain: 0.3 * v, decay: 0.15 }); tone(c, { from: 500, to: 150, gain: 0.12 * v, decay: 0.15 }); },
  leak: (c, v) => { tone(c, { from: 110, to: 70, gain: 0.6 * v, decay: 0.5 }); tone(c, { type: 'square', from: 220, to: 110, gain: 0.12 * v, decay: 0.25 }); },
  wave_start: (c, v) => { tone(c, { from: 98, gain: 0.5 * v, attack: 0.01, decay: 1.6 }); tone(c, { from: 147, gain: 0.25 * v, decay: 1.3 }); tone(c, { from: 233, gain: 0.15 * v, decay: 1.0 }); noise(c, { freq: 200, gain: 0.4 * v, decay: 0.2 }); },
  boss_roar: (c, v) => { tone(c, { type: 'sawtooth', from: 110, to: 55, gain: 0.35 * v, attack: 0.08, decay: 1.1 }); noise(c, { freq: 500, toFreq: 150, gain: 0.45 * v, attack: 0.08, decay: 1.0 }); },
  victory: (c, v) => [0, 1, 2, 3, 4, 5, 3, 5].forEach((n, i) => tone(c, { type: 'triangle', from: PENTA[n], gain: 0.25 * v, decay: i === 7 ? 0.8 : 0.16, delay: i * 0.11 })),
  defeat: (c, v) => [5, 3, 2, 0].forEach((n, i) => tone(c, { type: 'triangle', from: PENTA[n] / 2, gain: 0.25 * v, decay: i === 3 ? 1.0 : 0.3, delay: i * 0.28 })),
};

export const SFX_KEYS = Object.keys(SYNTH);
