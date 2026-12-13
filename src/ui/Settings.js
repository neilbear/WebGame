import { WIDTH, HEIGHT } from '../config.js';
import { makeButton } from './widgets.js';
import { audio } from '../audio/Audio.js';

const ROWS = [
  { kind: 'master', label: '總音量' },
  { kind: 'music', label: '音樂' },
  { kind: 'sfx', label: '音效' },
];
const TRACK_W = 250;
const PANEL_W = 480;
const PANEL_H = 330;

// 設定面板：三條音量滑桿與靜音開關，設定會記在瀏覽器。
// 回傳 { close }；關閉時呼叫 onClose。
export function openSettings(scene, { onClose, depth = 90 } = {}) {
  const items = [];
  const cx = WIDTH / 2;
  const top = HEIGHT / 2 - PANEL_H / 2;
  const style = (size, color = '#f7ecd9', extra = {}) => ({ fontFamily: scene.fontFamily, fontSize: `${size}px`, color, ...extra });

  items.push(scene.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x0b0806, 0.6).setInteractive());
  const bg = scene.add.graphics();
  bg.fillStyle(0x2a1a12, 0.97).fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 14);
  bg.lineStyle(2, 0xc89a5a, 1).strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 14);
  items.push(bg);
  items.push(scene.add.text(cx, top + 22, '設定', style(24, '#ffd166', { fontStyle: 'bold' })).setOrigin(0.5, 0));

  const sliders = [];
  const trackX = cx - TRACK_W / 2 + 20;
  ROWS.forEach((row, i) => {
    const y = top + 92 + i * 56;
    items.push(scene.add.text(cx - PANEL_W / 2 + 32, y, row.label, style(17)).setOrigin(0, 0.5));
    const track = scene.add.graphics();
    const knob = scene.add.circle(0, y, 11, 0xffd166).setStrokeStyle(3, 0x5a1a0c);
    const value = scene.add.text(trackX + TRACK_W + 22, y, '', style(15, '#e8d6b8')).setOrigin(0, 0.5);
    const hit = scene.add.rectangle(trackX + TRACK_W / 2, y, TRACK_W + 24, 34, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    const slider = { kind: row.kind, y, track, knob, value, hit };
    hit.on('pointerdown', (ptr) => {
      dragging = slider;
      setFromPointer(slider, ptr);
    });
    sliders.push(slider);
    items.push(track, hit, knob, value);
  });

  const muteButton = makeButton(scene, cx - 90, top + PANEL_H - 44, 150, 40, '', () => {
    audio.toggleMute();
    refresh();
  }, { size: 15, depth: 0 });
  const closeButton = makeButton(scene, cx + 90, top + PANEL_H - 44, 150, 40, '關閉（Esc）', () => close(), { size: 15, depth: 0 });
  items.push(muteButton, closeButton);

  const container = scene.add.container(0, 0, items).setDepth(depth);
  let dragging = null;
  let closed = false;

  function draw(slider) {
    const v = audio.volumes[slider.kind];
    slider.track.clear();
    slider.track.fillStyle(0x140c08, 1).fillRoundedRect(trackX, slider.y - 5, TRACK_W, 10, 5);
    slider.track.fillStyle(0xe0452f, 1).fillRoundedRect(trackX, slider.y - 5, Math.max(10, TRACK_W * v), 10, 5);
    slider.knob.setPosition(trackX + TRACK_W * v, slider.y);
    slider.value.setText(`${Math.round(v * 100)}%`);
  }

  function refresh() {
    for (const slider of sliders) draw(slider);
    muteButton.label.setText(audio.muted ? '取消靜音（M）' : '靜音（M）');
  }

  function setFromPointer(slider, ptr) {
    const raw = (ptr.worldX - trackX) / TRACK_W;
    const v = Math.round(Math.min(1, Math.max(0, raw)) * 20) / 20; // 每格 5%
    audio.setVolume(slider.kind, v);
    draw(slider);
  }

  const onMove = (ptr) => { if (dragging) setFromPointer(dragging, ptr); };
  const onUp = () => {
    if (dragging && dragging.kind !== 'music') audio.play('coin'); // 放開時試聽音效
    dragging = null;
  };
  const onKey = (ev) => { if (ev.key === 'Escape') close(); };
  scene.input.on('pointermove', onMove);
  scene.input.on('pointerup', onUp);
  scene.input.keyboard?.on('keydown', onKey);

  function close() {
    if (closed) return;
    closed = true;
    scene.input.off('pointermove', onMove);
    scene.input.off('pointerup', onUp);
    scene.input.keyboard?.off('keydown', onKey);
    container.destroy();
    onClose?.();
  }

  scene.events.once('shutdown', () => { if (!closed) close(); });
  refresh();
  return { close, container };
}
