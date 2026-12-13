import Phaser from 'phaser';
import {
  COLS, ROWS, TILE, FONT, ENERGY, HAND_SIZE, HAND_MAX, HAND_Y, TEMPLE_HP, MAX_TOWERS, PREP_MS, COLORS,
  BURN_COOLDOWN_MS, EMPOWER_MS, tileCenter, pointToTile, inMap, fitCamera, WIDTH, MAP_Y,
} from '../config.js';
import { CARDS, DEMO_EXTRA, cardCost } from '../data/cards.js';
import { WAVES, buildSpawnSchedule, waveHpScale, waveFor } from '../data/waves.js';
import { TEMPLES } from '../data/temples.js';
import { difficultyRules } from '../data/difficulty.js';
import { RELICS, RELIC_WAVES, rollRelics } from '../data/relics.js';
import { saveRecord } from '../logic/records.js';
import { createRng } from '../logic/rng.js';
import { generatePath } from '../logic/pathgen.js';
import { makeCard, startWavePile, playFromHand, fillHand } from '../logic/deck.js';
import { rollRewards, applyReward } from '../logic/rewards.js';
import { Board } from '../game/Board.js';
import { Fx } from '../game/Fx.js';
import { spawnEnemy, updateEnemies } from '../game/Enemies.js';
import {
  checkTowerPlacement, checkBlockerPlacement, placeTower, upgradeTower, placeBlocker, upgradeBlocker,
  drawBlockerBar, updateTowers, updateTowerVisuals, empowerTower, repairBlocker, demolishTower, rangeOf, isEmpowered, doubleBlockers,
} from '../game/Towers.js';
import { castSpell, castInstant } from '../game/Spells.js';
import { Hud } from '../ui/Hud.js';
import { Hand } from '../ui/Hand.js';
import { Overlays } from '../ui/Overlays.js';
import { audio } from '../audio/Audio.js';
import { openSettings } from '../ui/Settings.js';

// 出牌時的聲音：塔與路障用落地聲，法術與即時卡各有自己的聲音。
const CARD_SOUNDS = { fire: 'fire_spell', freeze: 'freeze_spell', thunder: 'thunder_spell', salt: 'salt', joss: 'coin', peace: 'heal', divine: 'draw' };
function playCardSound(id, kind) {
  audio.play('card_play');
  if (kind === 'tower' || kind === 'blocker') audio.play('place_tower');
  else if (CARD_SOUNDS[id]) audio.play(CARD_SOUNDS[id]);
}

const REWARD_ERRORS = { 'deck-too-small': '牌庫至少要留 5 張', 'not-upgradable': '這張卡不能再升級' };

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  init(data) {
    this.demo = Boolean(data?.demo);
    this.seed = data?.seed ?? Math.floor(Math.random() * 1e9);
    // 展示模式固定土地公廟、★1
    this.templeId = !this.demo && TEMPLES[data?.temple] ? data.temple : 'tudi';
    this.level = this.demo ? 1 : Math.min(5, Math.max(1, Number(data?.level) || 1));
  }

  create() {
    this.fontFamily = FONT;
    fitCamera(this);
    audio.attach(this);
    this.rng = createRng(this.seed);
    this.board = new Board(this, generatePath(this.rng, COLS, ROWS));
    this.board.draw();
    this.enemies = [];
    this.towers = [];
    this.blockers = [];
    this.simTime = 0;
    this.speed = 1;
    this.paused = false;
    // 本局規則：廟、難度與法寶都透過這裡調整數值
    this.rules = {
      templeMax: TEMPLE_HP, handSize: HAND_SIZE, handMax: HAND_MAX, maxTowers: MAX_TOWERS,
      energyMax: ENERGY.max, regenMs: ENERGY.regenMs, burnCooldown: BURN_COOLDOWN_MS, empowerMs: EMPOWER_MS,
      hpMul: 1, bossHpMul: 1, roarEvery: null, everyMul: 1, extraElite: false,
    };
    const temple = TEMPLES[this.templeId];
    Object.assign(this.rules, temple.rules, difficultyRules(this.level));
    this.templeName = temple.name;
    this.levelLabel = `★${this.level}`;
    this.waveCount = WAVES.length;
    this.relics = [];
    this.burnReadyAt = 0;
    this.settings = null;
    this.energy = ENERGY.start;
    this.energyAcc = 0;
    this.templeHp = this.rules.templeMax;
    this.phase = 'prep';
    this.stats = { kills: 0, cardsPlayed: 0, startedAt: this.time.now };
    this.master = temple.deck.map((id) => makeCard(id));
    if (this.demo) for (const id of DEMO_EXTRA) this.master.push(makeCard(id));
    if (temple.tint) this.board.templeSprite.setTint(temple.tint);
    this.board.templeLabel?.setText(temple.name);
    this.waveIndex = this.demo ? 4 : 0;
    this.firstPrep = true;
    this.schedule = [];
    this.spawnCursor = 0;
    this.selectedUid = null;
    this.drag = null;
    this.ghost = null;

    this.fx = new Fx(this);
    this.hud = new Hud(this);
    this.hand = new Hand(this);
    this.overlays = new Overlays(this);
    this.preview = this.add.graphics().setDepth(30);
    this.hoverText = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '13px', color: '#fff4dc', backgroundColor: '#1f1714dd', padding: { x: 6, y: 3 },
    }).setDepth(41).setVisible(false);

    this.seenEnemies = new Set(['imp', 'nian']); // 小鬼由教學介紹、年獸有自己的登場橫幅
    this.tutorial = this.demo ? null : { step: 'place' };
    this.setupInput();
    this.onBlur = () => {
      if ((this.phase === 'prep' || this.phase === 'combat') && !this.paused) this.togglePause();
    };
    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    this.events.once('shutdown', () => this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur));
    // 展示模式從第 5 波開始，先送 2 個法寶（等於第 2、4 波已經選過）
    if (this.demo) for (const id of rollRelics(this.rng, this.relics, 2)) this.gainRelic(id, { quiet: true });
    this.startPrep();
    if (import.meta.env.DEV) { window.__td = this; window.__CARDS = CARDS; }
  }

  // ---------- 流程 ----------
  startPrep() {
    this.phase = 'prep';
    this.prepEndsAt = this.simTime + PREP_MS;
    this.energy = this.demo && this.firstPrep ? this.rules.energyMax : ENERGY.start;
    this.firstPrep = false;
    this.energyAcc = 0;
    this.pile = startWavePile(this.master, this.rng, this.rules.handSize);
    this.selectedUid = null;
    this.overlays.showPrep(this.waveIndex);
    audio.playMusic('bgm_prep');
    if (this.tutorial?.step === 'place') this.time.delayedCall(400, () => this.showPlaceHint());
  }

  // ---------- 第一波新手教學 ----------
  showPlaceHint() {
    if (this.tutorial?.step !== 'place' || this.phase !== 'prep') return;
    // 找覆蓋最多路線、可以蓋的空地
    let best = null;
    for (let c = 1; c < COLS - 1; c += 1) {
      for (let r = 0; r < ROWS; r += 1) {
        if (!checkTowerPlacement(this, 'lion', c, r).ok) continue;
        const p = tileCenter(c, r);
        const cover = this.board.tiles.filter((t) => {
          const q = tileCenter(t.c, t.r);
          return Math.hypot(p.x - q.x, p.y - q.y) <= 2.2 * TILE;
        }).length;
        if (!best || cover > best.cover) best = { c, r, cover, p };
      }
    }
    if (!best) return;
    this.overlays.showHint('把手牌的「石獅」拖到這塊空地\n路旁的守護會自動攻擊妖魔', best.p.x, best.p.y);
  }

  advanceTutorial(event) {
    if (!this.tutorial) return;
    if (this.tutorial.step === 'place' && event === 'placed') {
      this.tutorial.step = 'start';
      this.overlays.showHint('放好了！香火會隨時間回復\n準備好就按「立即開戰」', WIDTH / 2 + 130, MAP_Y + 170, { ring: false });
    } else if (event === 'combat' && (this.tutorial.step === 'start' || this.tutorial.step === 'place')) {
      this.overlays.hideHint();
      this.tutorial.step = 'spell';
    } else if (this.tutorial.step === 'spell' && event === 'crowd') {
      this.tutorial = null;
      this.overlays.showHint('妖魔擠成一團了！\n把「火符」丟到牠們身上', this.enemies[0]?.x ?? WIDTH / 2, MAP_Y + 120, { ring: false });
      this.time.delayedCall(4500, () => this.overlays.hideHint());
    }
  }

  onEnemySpawned(type) {
    if (this.seenEnemies.has(type)) return;
    this.seenEnemies.add(type);
    this.overlays.introduceEnemy(type);
  }

  startCombat() {
    if (this.phase !== 'prep') return;
    this.overlays.hidePrep();
    this.phase = 'combat';
    const wave = this.waveDef(this.waveIndex);
    this.schedule = buildSpawnSchedule(wave);
    this.spawnCursor = 0;
    this.waveStartAt = this.simTime;
    if (this.hasRelic('prosper')) this.energy = Math.min(this.rules.energyMax, this.energy + 2);
    this.overlays.banner(`第 ${this.waveIndex + 1} 波`, wave.name, wave.boss ? '#ff8a7a' : '#ffe3a3');
    this.advanceTutorial('combat');
    audio.play('wave_start');
    audio.playMusic(wave.boss ? 'bgm_boss' : 'bgm_battle');
  }

  onWaveCleared() {
    this.phase = 'reward';
    this.cancelSelection();
    this.overlays.hideTowerMenu();
    const options = rollRewards(this.rng, this.master);
    if (import.meta.env.DEV) this.debugRewards = { options, pick: (i, uid) => this.applyRewardChoice(options[i], uid) };
    const show = () => this.overlays.showRewards(options, (opt) => {
      if (opt.type === 'add') {
        applyReward(this.master, opt);
        this.fx.toast(`「${CARDS[opt.cardId].name}」加入牌庫`);
        this.afterCardReward();
        return;
      }
      this.overlays.showDeckPicker(this.master, opt.type, (uid) => {
        const result = applyReward(this.master, opt, uid);
        if (!result.ok) return this.fx.toast(REWARD_ERRORS[result.reason] ?? '無法選擇');
        return this.afterCardReward();
      }, show);
    });
    show();
  }

  applyRewardChoice(opt, uid) {
    const result = applyReward(this.master, opt, uid);
    if (result.ok) this.afterCardReward();
    return result.ok;
  }

  // 選完卡牌獎勵後：第 2、4、6 波還要選法寶
  afterCardReward() {
    if (this.debugRewards) this.debugRewards = null;
    const options = RELIC_WAVES.includes(this.waveIndex) ? rollRelics(this.rng, this.relics) : [];
    if (!options.length) {
      this.nextWave();
      return;
    }
    const pick = (id) => {
      this.debugRelics = null;
      this.gainRelic(id);
      this.nextWave();
    };
    if (import.meta.env.DEV) this.debugRelics = { options, pick: (i) => pick(options[i]) };
    this.overlays.showRelics(options, pick);
  }

  gainRelic(id, { quiet = false } = {}) {
    if (!RELICS[id] || this.hasRelic(id)) return;
    this.relics.push(id);
    const { rules } = this;
    if (id === 'prosper') rules.energyMax += 3;
    if (id === 'goldbody') {
      rules.templeMax += 5;
      this.templeHp = Math.min(rules.templeMax, this.templeHp + 5);
    }
    if (id === 'ward') doubleBlockers(this);
    if (id === 'furnace') {
      rules.burnCooldown = 1000;
      this.burnReadyAt = Math.min(this.burnReadyAt, this.simTime + 1000);
    }
    if (id === 'divine') rules.empowerMs = 25000;
    if (!quiet) this.fx.toast(`得到法寶「${RELICS[id].name}」`);
  }

  waveDef(index) {
    return waveFor(index, this.rules);
  }

  nextWave() {
    this.overlays.closeModal();
    this.waveIndex += 1;
    this.startPrep();
  }

  endGame(win, reason) {
    if (this.phase === 'end') return;
    this.phase = 'end';
    this.cancelSelection();
    this.overlays.hideTowerMenu();
    const secs = Math.round((this.time.now - this.stats.startedAt) / 1000);
    const newRecord = win && !this.demo && saveRecord(this.templeId, this.level);
    const lines = [
      reason,
      `${this.templeName} ${this.levelLabel} · 抵達第 ${this.waveIndex + 1} 波 · 擊倒 ${this.stats.kills} 隻妖魔 · 出牌 ${this.stats.cardsPlayed} 張`,
      `法寶：${this.relics.length ? this.relics.map((id) => RELICS[id].name).join('、') : '無'}`,
      `用時 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒${this.demo ? '（展示模式）' : ''}`,
    ];
    if (newRecord) lines.push(`新紀錄！${this.templeName}最高 ${this.levelLabel}`);
    audio.stopMusic();
    audio.play(win ? 'victory' : 'defeat');
    const again = { demo: this.demo, temple: this.templeId, level: this.level };
    this.overlays.showEnd(win, lines, () => this.scene.restart(again), () => this.scene.start('Menu'));
  }

  currentHpScale() {
    return waveHpScale(this.waveIndex) * this.rules.hpMul;
  }

  remainingEnemies() {
    return this.enemies.length + Math.max(0, this.schedule.length - this.spawnCursor);
  }

  // ---------- 每幀 ----------
  update(time, delta) {
    const real = Math.min(delta, 50);
    if (!this.paused && (this.phase === 'prep' || this.phase === 'combat')) {
      const dt = real * this.speed;
      this.simTime += dt;
      if (this.phase === 'prep') {
        const left = this.prepEndsAt - this.simTime;
        this.overlays.updatePrep(left);
        if (left <= 0) this.startCombat();
      } else {
        const steps = import.meta.env.DEV ? Math.max(1, this.turbo ?? 1) : 1;
        for (let i = 0; i < steps && this.phase === 'combat'; i += 1) {
          if (i > 0) this.simTime += dt;
          this.tickCombat(dt);
        }
      }
    }
    updateTowerVisuals(this, this.simTime);
    this.hud.update();
    this.hand.update();
    this.updatePreview();
  }

  tickCombat(dt) {
    const { energyMax, regenMs } = this.rules;
    if (this.energy < energyMax) {
      this.energyAcc += dt;
      while (this.energyAcc >= regenMs && this.energy < energyMax) {
        this.energyAcc -= regenMs;
        this.energy += 1;
      }
    } else {
      this.energyAcc = 0;
    }
    const elapsed = this.simTime - this.waveStartAt;
    while (this.spawnCursor < this.schedule.length && elapsed >= this.schedule[this.spawnCursor].at) {
      spawnEnemy(this, this.schedule[this.spawnCursor].type, 0, this.currentHpScale());
      this.spawnCursor += 1;
    }
    updateEnemies(this, dt, this.simTime);
    if (this.phase !== 'combat') return;
    if (this.tutorial?.step === 'spell' && this.enemies.length >= 4 && this.pile.hand.some((c) => c.id === 'fire')) {
      this.advanceTutorial('crowd');
    }
    updateTowers(this, this.simTime);
    if (this.phase === 'combat' && this.spawnCursor >= this.schedule.length && this.enemies.length === 0) this.onWaveCleared();
  }

  // ---------- 妖魔事件 ----------
  onLeak(enemy) {
    const temple = tileCenter(this.board.temple.c, this.board.temple.r);
    if (enemy.def.boss) {
      this.templeHp = 0;
      this.endGame(false, `年獸闖進了${this.templeName}！`);
      return;
    }
    this.templeHp = Math.max(0, this.templeHp - enemy.def.leak);
    audio.play('leak');
    this.cameras.main.shake(120, 0.004);
    this.fx.floatText(temple.x, temple.y - 30, `-${enemy.def.leak}`, '#ff6b5a', 20);
    if (this.templeHp <= 0) this.endGame(false, `${this.templeName}被妖魔攻破了。`);
  }

  onBossSpawned() {
    this.overlays.banner('年獸來了！', '鞭炮能嚇退牠，絕不能讓牠走到廟！', '#ff8a7a');
    audio.play('boss_roar');
    this.cameras.main.shake(500, 0.006);
  }

  onBossRoar(boss, roar) {
    const radius = roar.radius * TILE;
    let hit = 0;
    for (const tower of this.towers) {
      if (Math.hypot(tower.x - boss.x, tower.y - boss.y) <= radius) {
        tower.disabledUntil = this.simTime + roar.disableMs;
        hit += 1;
      }
    }
    this.fx.ring(boss.x, boss.y, radius, 0xff5a4a, 700);
    audio.play('boss_roar');
    this.cameras.main.shake(300, 0.008);
    this.fx.toast(hit ? `年獸怒吼！附近 ${hit} 座守護停擺 ${roar.disableMs / 1000} 秒` : '年獸怒吼！');
  }

  onBossDefeated() {
    this.overlays.banner('年獸被趕跑了！', '', '#ffe3a3');
    this.time.delayedCall(900, () => this.endGame(true, '你用符咒和鞭炮趕跑了年獸。'));
    this.phase = 'victory-pending';
  }

  damageBlockerVisual(blocker) {
    drawBlockerBar(blocker);
  }

  destroyBlocker(blocker, smashed) {
    if (blocker.destroyed) return;
    blocker.destroyed = true;
    this.blockers = this.blockers.filter((b) => b !== blocker);
    this.fx.puff(blocker.sprite.x, blocker.sprite.y, 0x9aa3a8, 20);
    if (smashed) this.fx.floatText(blocker.sprite.x, blocker.sprite.y - 30, '碎！', '#ffffff', 18);
    blocker.sprite.destroy();
  }

  // ---------- 出牌 ----------
  canPlayCards() {
    return (this.phase === 'prep' || this.phase === 'combat') && !this.paused;
  }

  handCard(uid) {
    return this.pile?.hand.find((c) => c.uid === uid) ?? null;
  }

  hasRelic(id) {
    return this.relics.includes(id);
  }

  // 實際費用：卡牌升級 -1，法寶「符咒精通」讓法術再 -1（最低 1）。
  costOf(card) {
    let cost = cardCost(card);
    if (this.hasRelic('talisman') && CARDS[card.id].kind === 'spell' && cost > 1) cost -= 1;
    return cost;
  }

  tryPlay(uid, x, y) {
    if (!this.canPlayCards()) return false;
    const card = this.handCard(uid);
    if (!card) return false;
    const def = CARDS[card.id];
    const cost = this.costOf(card);
    if (cost > this.energy) {
      this.fx.toast(`香火不足：需要 ${cost}`);
      return false;
    }
    let apply;
    if (def.kind === 'instant') {
      apply = () => castInstant(this, card.id);
    } else {
      if (!inMap(x, y)) return false;
      if (def.kind === 'spell') {
        apply = () => castSpell(this, card.id, x, y);
      } else {
        const tile = pointToTile(x, y);
        const check = def.kind === 'tower' ? checkTowerPlacement(this, card.id, tile.c, tile.r) : checkBlockerPlacement(this, tile.c, tile.r);
        if (!check.ok) {
          this.fx.toast(check.reason);
          return false;
        }
        if (def.kind === 'tower') {
          if (check.empower) apply = () => empowerTower(this, check.empower);
          else if (check.upgrade) apply = () => upgradeTower(this, check.upgrade, cost);
          else apply = () => placeTower(this, card.id, tile.c, tile.r, cost);
        } else if (check.repair) apply = () => repairBlocker(this, check.repair);
        else apply = () => (check.upgrade ? upgradeBlocker(this, check.upgrade) : placeBlocker(this, tile.c, tile.r));
      }
    }
    this.energy -= cost;
    playFromHand(this.pile, uid);
    apply();
    if (def.kind === 'tower') this.advanceTutorial('placed');
    playCardSound(card.id, def.kind);
    fillHand(this.pile, this.rng, this.rules.handSize);
    this.selectedUid = null;
    this.stats.cardsPlayed += 1;
    return true;
  }

  // 金爐：把用不到的牌燒掉換一張新牌，有冷卻時間。
  burnLeftMs() {
    return Math.max(0, this.burnReadyAt - this.simTime);
  }

  burnCard(uid) {
    if (!this.canPlayCards()) return false;
    const card = this.handCard(uid);
    if (!card) return false;
    const left = this.burnLeftMs();
    if (left > 0) {
      this.fx.toast(`金爐還在燒，${Math.ceil(left / 1000)} 秒後才能再燒`);
      return false;
    }
    playFromHand(this.pile, uid);
    const before = this.pile.hand.length;
    fillHand(this.pile, this.rng, this.rules.handSize);
    this.burnReadyAt = this.simTime + this.rules.burnCooldown;
    if (this.hasRelic('furnace')) this.energy = Math.min(this.rules.energyMax, this.energy + 1); // 法寶「金爐旺火」
    this.selectedUid = null;
    this.stats.burned = (this.stats.burned ?? 0) + 1;
    audio.play('card_play');
    this.hand.burnFx(this.pile.hand.length > before);
    return true;
  }

  demolish(tower) {
    if (!this.canPlayCards() || tower.removed) return;
    demolishTower(this, tower);
    this.overlays.hideTowerMenu();
  }

  towerAt(c, r) {
    return this.towers.find((t) => t.c === c && t.r === r) ?? null;
  }

  openSettings() {
    if (this.settings) return;
    const pausedBySettings = (this.phase === 'prep' || this.phase === 'combat') && !this.paused;
    if (pausedBySettings) this.togglePause();
    this.cancelSelection();
    this.settings = openSettings(this, {
      onClose: () => {
        this.settings = null;
        if (pausedBySettings && this.paused) this.togglePause();
      },
    });
  }

  beginCardPress(uid, pointer) {
    if (!this.canPlayCards()) return;
    this.overlays.hideTowerMenu();
    this.drag = { uid, x0: pointer.worldX, y0: pointer.worldY, moved: false };
  }

  cancelSelection() {
    this.selectedUid = null;
    this.drag = null;
    this.ghost?.destroy();
    this.ghost = null;
  }

  setupInput() {
    this.input.mouse?.disableContextMenu();
    // 滑鼠座標一律用世界座標（鏡頭有放大）
    this.input.on('pointermove', (ptr) => {
      const p = { x: ptr.worldX, y: ptr.worldY };
      if (this.drag && !this.drag.moved && Math.hypot(p.x - this.drag.x0, p.y - this.drag.y0) > 10) {
        this.drag.moved = true;
        this.selectedUid = null;
        const card = this.handCard(this.drag.uid);
        const def = card && CARDS[card.id];
        if (def) this.ghost = this.makeGhost(card.id, def).setPosition(p.x, p.y);
      }
      if (this.ghost) this.ghost.setPosition(p.x, p.y - (this.ghost.lift ?? 30));
    });
    this.input.on('pointerup', (ptr) => {
      const p = { x: ptr.worldX, y: ptr.worldY };
      if (ptr.rightButtonReleased()) {
        this.cancelSelection();
        return;
      }
      if (this.drag) {
        const { uid, moved } = this.drag;
        this.drag = null;
        this.ghost?.destroy();
        this.ghost = null;
        if (moved) {
          if (p.y < HAND_Y) this.tryPlay(uid, p.x, p.y);
          else if (this.hand.isOverBurner(p.x, p.y)) this.burnCard(uid);
          return;
        }
        const card = this.handCard(uid);
        if (!card) return;
        if (CARDS[card.id].kind === 'instant') this.tryPlay(uid, p.x, p.y);
        else this.selectedUid = this.selectedUid === uid ? null : uid;
        return;
      }
      if (this.selectedUid && inMap(p.x, p.y)) {
        this.tryPlay(this.selectedUid, p.x, p.y);
        return;
      }
      // 沒有選牌時點守護：打開拆除選單
      if (!this.selectedUid && inMap(p.x, p.y) && this.canPlayCards()) {
        const tile = pointToTile(p.x, p.y);
        const tower = tile && this.towerAt(tile.c, tile.r);
        if (tower) this.overlays.showTowerMenu(tower);
        else this.overlays.hideTowerMenu();
      }
    });
    this.input.keyboard.on('keydown', (ev) => {
      if (this.settings) return; // 設定面板開著時，只處理面板自己的按鍵
      if (ev.code === 'Space') {
        ev.preventDefault();
        this.togglePause();
      } else if (ev.key === 'f' || ev.key === 'F') {
        this.toggleSpeed();
      } else if (ev.key === 'Enter') {
        if (this.phase === 'prep' && !this.paused) this.startCombat();
      } else if (ev.key === 'm' || ev.key === 'M') {
        this.toggleMute();
      } else if (ev.key === 'Escape') {
        this.cancelSelection();
        this.overlays.hideTowerMenu();
      } else if (/^[1-7]$/.test(ev.key) && this.canPlayCards()) {
        const card = this.pile?.hand[Number(ev.key) - 1];
        if (!card) return;
        if (CARDS[card.id].kind === 'instant') this.tryPlay(card.uid, 0, 0);
        else this.selectedUid = this.selectedUid === card.uid ? null : card.uid;
      }
    });
  }

  makeGhost(id, def) {
    let ghost;
    if (def.kind === 'tower' || def.kind === 'blocker') {
      const img = this.add.image(0, 0, def.kind === 'tower' ? `tower_${id}` : 'blocker_stone').setOrigin(0.5, 1).setAlpha(0.85);
      img.setScale(66 / img.height);
      ghost = this.add.container(0, 0, [img]);
      ghost.lift = -26;
    } else {
      const frame = this.add.rectangle(0, 0, 70, 50, 0x3a1c0c).setStrokeStyle(3, 0xf2c14e);
      const art = this.add.image(0, 0, `art_${id}`).setDisplaySize(64, 44);
      ghost = this.add.container(0, 0, [frame, art]).setAlpha(0.9);
      ghost.lift = 40;
    }
    return ghost.setDepth(48);
  }

  togglePause() {
    if (this.phase !== 'prep' && this.phase !== 'combat') return;
    this.paused = !this.paused;
    if (this.paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    this.time.paused = this.paused;
    this.overlays.setPaused(this.paused);
  }

  toggleMute() {
    const muted = audio.toggleMute();
    this.fx.toast(muted ? '已靜音（M 鍵切換）' : '聲音已開啟');
  }

  toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : 1;
    this.tweens.timeScale = this.speed;
    this.time.timeScale = this.speed;
    this.fx.toast(`速度 ${this.speed}×`);
  }

  // ---------- 放置預覽與滑鼠提示 ----------
  updatePreview() {
    const g = this.preview;
    g.clear();
    this.hoverText.setVisible(false);
    const ap = this.input.activePointer;
    const p = { x: ap.worldX, y: ap.worldY };
    const uid = this.drag?.moved ? this.drag.uid : this.selectedUid;
    const card = uid ? this.handCard(uid) : null;
    if (card && this.canPlayCards()) {
      if (!inMap(p.x, p.y)) return;
      const def = CARDS[card.id];
      const affordable = this.costOf(card) <= this.energy;
      if (def.kind === 'spell') {
        g.fillStyle(def.color, 0.18).fillCircle(p.x, p.y, def.spell.radius * TILE);
        g.lineStyle(2, affordable ? def.color : COLORS.bad, 0.9).strokeCircle(p.x, p.y, def.spell.radius * TILE);
        return;
      }
      if (def.kind === 'tower' || def.kind === 'blocker') {
        const checkAt = (c, r) => (def.kind === 'tower' ? checkTowerPlacement(this, card.id, c, r) : checkBlockerPlacement(this, c, r));
        g.fillStyle(0xfff2c4, 0.13);
        for (let c = 0; c < COLS; c += 1) {
          for (let r = 0; r < ROWS; r += 1) {
            if (!checkAt(c, r).ok) continue;
            const q = tileCenter(c, r);
            g.fillRect(q.x - TILE / 2 + 3, q.y - TILE / 2 + 3, TILE - 6, TILE - 6);
          }
        }
        const tile = pointToTile(p.x, p.y);
        const check = checkAt(tile.c, tile.r);
        const ok = check.ok && affordable;
        const c = tileCenter(tile.c, tile.r);
        g.fillStyle(ok ? COLORS.ok : COLORS.bad, 0.3).fillRect(c.x - TILE / 2, c.y - TILE / 2, TILE, TILE);
        g.lineStyle(2, ok ? COLORS.ok : COLORS.bad, 0.9).strokeRect(c.x - TILE / 2, c.y - TILE / 2, TILE, TILE);
        const range = def.tower?.range && rangeOf(this, def.tower);
        if (range) g.lineStyle(2, 0xffffff, 0.5).strokeCircle(c.x, c.y, range * TILE);
        if (check.upgrade) {
          this.hoverText.setText(`升級到 Lv${check.upgrade.level + 1}`).setPosition(c.x + 34, c.y - 30).setVisible(true);
        } else if (check.empower) {
          this.hoverText.setText(`發動神威：${this.rules.empowerMs / 1000} 秒內效果加倍`).setPosition(c.x + 34, c.y - 30).setVisible(true);
        } else if (check.repair) {
          this.hoverText.setText('神威：石敢當修回全滿').setPosition(c.x + 34, c.y - 30).setVisible(true);
        } else if (!check.ok) {
          this.hoverText.setText(check.reason).setPosition(c.x + 34, c.y - 30).setVisible(true);
        }
      }
      return;
    }
    if (!inMap(p.x, p.y) || this.phase === 'reward' || this.phase === 'end') return;
    const tile = pointToTile(p.x, p.y);
    const tower = this.towers.find((t) => t.c === tile.c && t.r === tile.r);
    if (tower) {
      if (tower.spec.range) g.lineStyle(2, 0xffffff, 0.45).strokeCircle(tower.x, tower.y, rangeOf(this, tower.spec) * TILE);
      const extra = [];
      if (tower.haste) extra.push(`攻速 +${Math.round(tower.haste * 100)}%`);
      if (isEmpowered(this, tower)) extra.push(`神威 ${Math.ceil((tower.empoweredUntil - this.simTime) / 1000)} 秒`);
      else if (tower.level >= 3) extra.push('再疊同卡可發動神威');
      if (!this.overlays.towerMenu) extra.push('點一下可拆除');
      this.hoverText.setText(`${tower.card.name} Lv${tower.level}　${extra.join('　')}`)
        .setPosition(Math.min(tower.x + 34, WIDTH - this.hoverText.width - 8), tower.y - 30).setVisible(true);
    }
  }
}
