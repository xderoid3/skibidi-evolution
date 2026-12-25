/* global THREE */
/* ============================================================
   SKIBIDI EVOLUTION · 监控人进化战争
   前端：Three.js 程序化 3D 模型 + 第三人称战斗 + 服务器存档
   ============================================================ */
(() => {
  'use strict';

  /* ==================== 常量 ==================== */
  // 监控人进化线：小监控人 → 中型 → 大型 → 蜘蛛监控人 → 反寄生战车 → 二选一分支（泰坦监控人1.0 / 原型机1号）
  const CAMERAMAN_STAGES = [
    { name: '小监控人', short: '小型', scale: 0.72, hp: 100, dmg: 10, speed: 4.4, xpNext: 180, radius: 0.42 },
    { name: '中型监控人', short: '中型', scale: 0.95, hp: 180, dmg: 18, speed: 4.7, xpNext: 560, radius: 0.54 },
    { name: '大型监控人', short: '大型', scale: 1.25, hp: 320, dmg: 30, speed: 5.0, xpNext: 1400, radius: 0.68 },
    { name: '蜘蛛监控人', short: '蜘蛛', scale: 1.52, hp: 560, dmg: 48, speed: 5.7, xpNext: 2600, radius: 0.95 },
    { name: '反寄生战车', short: '战车', scale: 1.08, hp: 760, dmg: 38, speed: 5.5, xpNext: 3600, radius: 1.02 }
  ];
  // 音响人进化线：小型音响人 → 中型音响人 → 大型音响人（终点）
  const SPEAKERMAN_STAGES = [
    { name: '小型音响人', short: '小音响', scale: 0.74, hp: 110, dmg: 11, speed: 4.5, xpNext: 180, radius: 0.44 },
    { name: '中型音响人', short: '中音响', scale: 0.98, hp: 200, dmg: 20, speed: 4.8, xpNext: 600, radius: 0.56 },
    { name: '大型音响人', short: '大音响', scale: 1.32, hp: 360, dmg: 34, speed: 5.0, xpNext: null, radius: 0.74 }
  ];
  // 旧版独立反寄生战车存档兼容：数值与监控人 Stage 4 对齐
  const CHARIOT_STAGES = [
    { name: '反寄生战车', short: '战车', scale: 1.08, hp: 760, dmg: 38, speed: 5.5, xpNext: null, radius: 1.02 }
  ];
  // 泰坦监控人1.0：监控人反寄生战车之后的 Stage 5 分支（二选一），双形态（持盾 / 空手），身高 4m
  // 泰坦监控人1.0全胜：泰坦1.0 的强化形态（身高 4.7m），新增可调高度飞行 + 手炮远程
  const TITAN10_STAGES = [
    { name: '泰坦监控人1.0', short: '泰坦1.0', scale: 1.0, hp: 1800, dmg: 72, speed: 5.6, xpNext: 5200, radius: 1.18 },
    { name: '泰坦监控人1.0全胜', short: '全胜', scale: 1.16, hp: 2800, dmg: 98, speed: 6.0, xpNext: 7200, radius: 1.34 },
    // 泰坦监控人3.0「王者归来」：右臂重力枪 + 左臂改进型轨道炮 + 双肩机炮 + 背部特斯拉线圈（身高 5.4m）
    { name: '泰坦监控人3.0 王者归来', short: '王者归来', scale: 1.34, hp: 4200, dmg: 135, speed: 6.2, xpNext: null, radius: 1.52 }
  ];
  // 帝国阵营：普通马桶人（唯一兵种，无进化）
  const TOILET_STAGES = [
    { name: '普通马桶人', short: '马桶', scale: 1.0, hp: 320, dmg: 30, speed: 5.2, xpNext: null, radius: 0.62 }
  ];
  // 原型机1号：监控人反寄生战车之后的 Stage 5 分支（二选一），弱于泰坦监控人1.0，身高 3.2m
  const PROTOTYPE1_STAGES = [
    { name: '原型机1号', short: '原型机', scale: 0.8, hp: 900, dmg: 36, speed: 5.3, xpNext: null, radius: 0.88 }
  ];
  // 泰坦线：仅为预告，不在当前可玩进化链里
  const TITAN_PREVIEW = [
    { name: '泰坦监控人3.0 初代', tag: '预告' },
    { name: '泰坦电视2.5', tag: '预告' },
    { name: '泰坦监控2.5「无力以赴」· 超战损', tag: '预告' }
  ];
  function normalizeRole(role) {
    if (role === 'speakerman' || role === 'chariot' || role === 'titan10' || role === 'proto1' || role === 'toilet') return role;
    return 'cameraman';
  }
  function roleStages(role) {
    if (role === 'speakerman') return SPEAKERMAN_STAGES;
    if (role === 'chariot') return CHARIOT_STAGES;
    if (role === 'titan10') return TITAN10_STAGES;
    if (role === 'proto1') return PROTOTYPE1_STAGES;
    if (role === 'toilet') return TOILET_STAGES;
    return CAMERAMAN_STAGES;
  }
  function maxStageOf(role) { return roleStages(role).length - 1; }
  function currentRoleHint() {
    try {
      if (S && S.game && S.game.role) return S.game.role;
      if (S && S.save && S.save.role) return S.save.role;
      if (S && S.mode === 'local') return 'cameraman';
    } catch (e) { /* ignore */ }
    return 'cameraman';
  }
  function stageData(stage, role) {
    const rr = (role === 'speakerman' || role === 'cameraman' || role === 'tvman' || role === 'chariot' || role === 'titan10' || role === 'proto1' || role === 'toilet') ? role : currentRoleHint();
    const arr = roleStages(rr);
    return arr[clamp(Number(stage) || 0, 0, arr.length - 1)];
  }
  function stageName(stage, role) { return stageData(stage, role).name; }
  const LOCAL_KEY = 'sk_local_save_v1';
  const QUALITY = {
    high: { label: '高画质', pr: 2, shadow: true, shadowSize: 1024, particles: 1, fogFar: 88, starCount: 600 },
    balanced: { label: '均衡', pr: 1.5, shadow: true, shadowSize: 512, particles: 0.6, fogFar: 74, starCount: 380 },
    low: { label: '省电', pr: 1, shadow: false, shadowSize: 256, particles: 0.3, fogFar: 60, starCount: 180 }
  };
  const ROLE_NAMES = { cameraman: '监控人', tvman: '电视人', speakerman: '音响人', chariot: '反寄生战车', titan10: '泰坦监控人1.0', proto1: '原型机1号', toilet: '马桶人' };
  function roleHudName(role, stage) {
    if (role === 'titan10') {
      const st = Number(stage) || 0;
      if (st >= 2) return '泰坦监控人3.0';
      if (st >= 1) return '泰坦监控人1.0全胜';
    }
    return ROLE_NAMES[role] || '监控人';
  }
  const CANNON_CD = 3.6;
  const FLY_MIN_H = 2.6;
  const FLY_MAX_H = 12.0;
  const FACTION_NAMES = { alliance: '联盟', empire: '帝国' };
  const SKILL_CD = 9;
  const AUTO_SAVE = 15;
  const ARENA = 40;
  const TIPS = [
    'WASD 移动 · 拖动鼠标转视角 · J / 空格 出拳',
    '按 K 释放闪光爆爆，范围眩晕所有马桶人',
    '监控人线：小监控人 → 中型 → 大型 → 蜘蛛 → 反寄生战车 → 二选一（泰坦1.0 / 原型机1号）',
    '音响人线：小型 → 中型 → 大型（终点）',
    '反寄生战车满 3600 能量后可二选一进化：泰坦监控人1.0 或 原型机1号',
    '分支 · 泰坦监控人1.0：F 切换持盾/空手形态，空手形态 K 核心喷射、L 飞扑',
    '泰坦监控人1.0全胜：H 手炮远程轰炸，U 起飞/降落，↑↓ 调飞行高度',
    '分支 · 原型机1号：L 飞行（固定高度、期间禁攻击），K 核心喷射 3 秒',
    '按 V 随时切换第一人称 / 第三人称视角',
    '中型马桶人只在中等/大型阶段刷新，击杀 +100 能量',
    '右上角 🎵 开关《双王》BGM，🔊 是音效总开关'
  ];

  /* ==================== 小工具 ==================== */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function lerpAngle(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * t;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function nowText() {
    return new Date().toLocaleTimeString('zh-CN', { hour12: false });
  }

  function toast(msg, kind = '') {
    const root = $('#toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 320);
    }, 2600);
  }

  /* ==================== 全局状态 ==================== */
  const S = {
    token: localStorage.getItem('sk_token') || '',
    account: null,
    save: null,
    screen: 'boot',
    saving: false,
    authMode: 'login',
    pendingRole: 'cameraman',
    banned: false,
    kicked: false,
    game: null,
    healthBusy: false,
    mode: 'online',            // online | local
    serverOnline: false,
    local: null,
    localName: '本地监控员',
    quality: localStorage.getItem('sk_quality') || ((('ontouchstart' in window) || navigator.maxTouchPoints > 0) ? 'balanced' : 'high')
  };
  if (!QUALITY[S.quality]) S.quality = 'high';

  function readLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function writeLocal(save) {
    try {
      save.updatedAt = Date.now();
      localStorage.setItem(LOCAL_KEY, JSON.stringify(save));
      S.local = save;
      return true;
    } catch (e) { return false; }
  }
  function clearLocal() {
    try { localStorage.removeItem(LOCAL_KEY); } catch (e) { /* ignore */ }
    S.local = null;
  }

  /* ==================== 音效 ==================== */
  const AudioFX = {
    ctx: null,
    muted: localStorage.getItem('sk_mute') === '1',
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(freq, dur, type = 'sine', vol = 0.04, slideTo = null) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    noise(dur = 0.08, vol = 0.03) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    },
    punch() { this.tone(150, 0.09, 'square', 0.05, 70); this.noise(0.05, 0.02); },
    hit() { this.noise(0.1, 0.045); this.tone(220, 0.06, 'triangle', 0.02, 120); },
    hurt() { this.tone(90, 0.25, 'sawtooth', 0.05, 45); },
    die() { this.tone(140, 0.6, 'sawtooth', 0.05, 35); },
    skill() { this.tone(900, 0.3, 'sawtooth', 0.035, 180); this.noise(0.25, 0.04); },
    evolve() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.05), i * 100)); },
    spawn() { this.tone(70, 0.4, 'sine', 0.03, 35); },
    ui() { this.tone(720, 0.05, 'square', 0.018); }
  };

  /* ==================== 背景音乐《双王》 ==================== */
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  const Music = {
    ctx: null, master: null, dry: null, delay: null, delaySend: null, noiseBuf: null,
    timer: null, step: 0, nextT: 0, playing: false, bpm: 138, totalSteps: 64,
    enabled: localStorage.getItem('sk_music') !== '0',
    title: '双王',
    init() {
      const ctx = AudioFX.ctx;
      if (!ctx || this.ctx === ctx) return;
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -15; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.16;
      this.master.connect(comp); comp.connect(ctx.destination);
      this.dry = ctx.createGain(); this.dry.gain.value = 1; this.dry.connect(this.master);
      this.delay = ctx.createDelay(0.8);
      this.delay.delayTime.value = 0.27;
      const fb = ctx.createGain(); fb.gain.value = 0.3;
      this.delaySend = ctx.createGain(); this.delaySend.gain.value = 0.42;
      this.delaySend.connect(this.delay); this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(this.master);
      const len = Math.floor(ctx.sampleRate * 1.2);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const dat = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) dat[i] = Math.random() * 2 - 1;
    },
    start() {
      if (!this.enabled) { updateMusicBtn(); return; }
      AudioFX.ensure();
      this.init();
      if (!this.ctx) return;
      if (this.playing) { updateMusicBtn(); return; }
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume();
      this.playing = true; this.step = 0; this.nextT = ctx.currentTime + 0.12;
      const t = ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
      this.master.gain.linearRampToValueAtTime(0.3, t + 0.5);
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 50);
      this.tick();
      updateMusicBtn();
    },
    stop() {
      this.playing = false;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      if (this.ctx && this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(0.0001, t, 0.08);
      }
      updateMusicBtn();
    },
    toggle() {
      this.enabled = !this.enabled;
      try { localStorage.setItem('sk_music', this.enabled ? '1' : '0'); } catch (e) { /* ignore */ }
      if (this.enabled) this.start(); else this.stop();
      return this.enabled;
    },
    tick() {
      if (!this.playing || !this.ctx) return;
      const ctx = this.ctx;
      while (this.nextT < ctx.currentTime + 0.15) {
        if (!AudioFX.muted) this.schedule(this.step, this.nextT);
        this.nextT += 60 / this.bpm / 4;
        this.step = (this.step + 1) % this.totalSteps;
      }
    },
    env(g, t, a, d, peak) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    },
    kick(t) {
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(165, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
      this.env(g, t, 0.004, 0.22, 0.75);
      o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + 0.3);
    },
    snare(t) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.8;
      const g = ctx.createGain(); this.env(g, t, 0.003, 0.15, 0.3);
      src.connect(bp); bp.connect(g); g.connect(this.dry); src.start(t); src.stop(t + 0.2);
      const o = ctx.createOscillator(), g2 = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(195, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
      this.env(g2, t, 0.003, 0.09, 0.18);
      o.connect(g2); g2.connect(this.dry); o.start(t); o.stop(t + 0.15);
    },
    hat(t, open) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7200;
      const g = ctx.createGain(); this.env(g, t, 0.002, open ? 0.13 : 0.035, open ? 0.1 : 0.07);
      src.connect(hp); hp.connect(g); g.connect(this.dry); src.start(t); src.stop(t + (open ? 0.2 : 0.08));
    },
    cowbell(t, f) {
      const ctx = this.ctx, g = ctx.createGain();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.1;
      this.env(g, t, 0.003, 0.11, 0.11);
      [1, 1.48].forEach((m) => {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f * m;
        o.connect(bp); o.start(t); o.stop(t + 0.16);
      });
      bp.connect(g); g.connect(this.dry); g.connect(this.delaySend);
    },
    bass(t, f, dur) {
      const ctx = this.ctx;
      const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(820, t); lp.frequency.exponentialRampToValueAtTime(240, t + dur);
      const g = ctx.createGain(); this.env(g, t, 0.008, dur, 0.18);
      saw.connect(lp); lp.connect(g); g.connect(this.dry); saw.start(t); saw.stop(t + dur + 0.05);
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = f;
      const gs = ctx.createGain(); this.env(gs, t, 0.008, dur, 0.26);
      sub.connect(gs); gs.connect(this.dry); sub.start(t); sub.stop(t + dur + 0.05);
    },
    pad(t, freqs, dur) {
      const ctx = this.ctx;
      freqs.forEach((f) => {
        [-7, 7].forEach((det) => {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 640;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.02, t + 0.28);
          g.gain.setValueAtTime(0.02, t + Math.max(0.3, dur - 0.3));
          g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
          o.connect(lp); lp.connect(g); g.connect(this.dry);
          o.start(t); o.stop(t + dur + 0.4);
        });
      });
    },
    lead(t, f, dur, type, vol) {
      const ctx = this.ctx;
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 1.005;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
      const g = ctx.createGain(); this.env(g, t, 0.012, dur, vol);
      o.connect(lp); o2.connect(lp); lp.connect(g);
      g.connect(this.dry); g.connect(this.delaySend);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
    },
    boom(t) {
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.8);
      this.env(g, t, 0.01, 0.85, 0.42);
      o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + 1.0);
    },
    riser(t) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(320, t); bp.frequency.exponentialRampToValueAtTime(4200, t + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1, t + 1.35); g.gain.linearRampToValueAtTime(0.0001, t + 1.5);
      src.connect(bp); bp.connect(g); g.connect(this.dry); src.start(t); src.stop(t + 1.55);
    },
    schedule(step, t) {
      const bar = Math.floor(step / 16), s = step % 16;
      // 鼓组：四拍底鼓 + 切分，2/4 拍军鼓，8/16 分踩镲
      if (s === 0 || s === 4 || s === 8 || s === 12 || (bar % 2 === 1 && s === 10)) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
      if (s % 2 === 0) this.hat(t, s % 4 === 2); else if (bar >= 2) this.hat(t, false);
      // Phonk 牛铃记忆点
      const CB = { 0: 76, 3: 79, 6: 76, 8: 72, 11: 74, 14: 71 };
      if (CB[s] !== undefined) this.cowbell(t, mtof(CB[s]));
      // 滚动 808 低音：A 小调 Am - F - C - G
      const roots = [33, 29, 36, 31];
      if ([0, 2, 3, 6, 8, 10, 11, 14].includes(s)) this.bass(t, mtof(roots[bar] + ((s === 6 || s === 14) ? 12 : 0)), 0.15);
      // 和声铺底 + 循环起点重音 / 末尾上升
      if (s === 0) {
        const chords = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
        this.pad(t, chords[bar].map(mtof), 1.68);
      }
      if (bar === 0 && s === 0) this.boom(t);
      if (bar === 3 && s === 8) this.riser(t);
      // 主旋律：前两小节监控蓝王，后两小节音响金王，双王对飙
      const BLUE = [
        [[0, 69, 2], [2, 76, 2], [4, 74, 2], [6, 72, 2], [8, 76, 2], [10, 79, 2], [12, 76, 2], [14, 74, 2]],
        [[0, 72, 2], [2, 76, 2], [4, 72, 2], [6, 69, 2], [8, 67, 2], [10, 69, 2], [12, 64, 4]]
      ];
      const GOLD = [
        [[0, 81, 2], [2, 76, 2], [4, 79, 2], [6, 84, 2], [8, 83, 2], [10, 79, 2], [12, 76, 2], [14, 79, 2]],
        [[0, 84, 2], [2, 81, 2], [4, 79, 2], [6, 76, 2], [8, 74, 2], [10, 76, 2], [12, 72, 4]]
      ];
      const riff = bar < 2 ? BLUE[bar] : GOLD[bar - 2];
      const hit = riff.find((n) => n[0] === s);
      if (hit) {
        const stepDur = 60 / this.bpm / 4;
        this.lead(t, mtof(hit[1]), hit[2] * stepDur * 0.9, bar < 2 ? 'sawtooth' : 'square', bar < 2 ? 0.075 : 0.062);
      }
    }
  };

  function updateMusicBtn() {
    const b = $('#btn-music');
    if (b) {
      b.textContent = Music.enabled ? '🎵' : '🔕';
      b.classList.toggle('music-off', !Music.enabled);
      b.title = Music.enabled ? '背景音乐《双王》开/关' : '背景音乐已关';
    }
    const pill = $('#bgm-pill');
    if (pill) pill.classList.toggle('playing', !!(Music.enabled && Music.playing));
  }

  function updateSoundBtn() {
    const b = $('#btn-sound');
    if (b) b.textContent = AudioFX.muted ? '🔇' : '🔊';
  }

  /* ==================== 网络 ==================== */
  // 静态托管（如 GitHub Pages）版本：API 地址可由 /config.js 注入，或启动时从 api.json 动态读取（避免 CDN 缓存陈旧地址）
  let API_BASE = (typeof window.SK_API_BASE === 'string' ? window.SK_API_BASE : '').replace(/\/+$/, '');
  async function resolveApiBase() {
    try {
      const r = await fetch('api.json?_=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && typeof j.base === 'string') API_BASE = j.base.replace(/\/+$/, '');
      }
    } catch (e) { /* 同源部署没有 api.json，忽略 */ }
  }

  const Net = {
    async request(path, opts = {}) {
      const { method = 'GET', body = null, timeout = 9000, auth = true, adminKey = null } = opts;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      try {
        const headers = {};
        if (body) headers['Content-Type'] = 'application/json';
        if (auth && S.token) headers.Authorization = `Bearer ${S.token}`;
        if (adminKey) headers['X-Admin-Key'] = adminKey;
        const res = await fetch(API_BASE + path, {
          method,
          headers,
          body: body ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
          cache: 'no-store'
        });
        let data = {};
        try { data = await res.json(); } catch (e) {
          const staticPage = !API_BASE && /github\.io$/i.test(location.hostname);
          data = { ok: false, code: 'BAD_RESPONSE', message: staticPage ? '在线版还没连接存档服务器（静态页没有后端），要等公网服务器部署后才能校验' : `服务器返回异常（HTTP ${res.status}）` };
        }
        if (data && data.code === 'BANNED') {
          try { showBanScreen(data); } catch (e) { /* ignore */ }
        } else if (data && data.code === 'KICKED') {
          try { showKickScreen(data); } catch (e) { /* ignore */ }
        }
        return { status: res.status, ...data };
      } finally {
        clearTimeout(timer);
      }
    },
    async health(timeout = 4500) {
      try {
        const r = await this.request('/api/health', { auth: false, timeout });
        return r.ok === true;
      } catch (e) {
        return false;
      }
    },
    register(name, pass) { return this.request('/api/register', { method: 'POST', body: { name, pass }, auth: false }); },
    login(name, pass) { return this.request('/api/login', { method: 'POST', body: { name, pass }, auth: false }); },
    getSave() { return this.request('/api/save'); },
    save(save) { return this.request('/api/save', { method: 'POST', body: { save } }); },
    leaderboard() { return this.request('/api/leaderboard'); },
    sync(body) { return this.request('/api/sync', { method: 'POST', body, timeout: 5000 }); },
    chatSend(text) { return this.request('/api/chat', { method: 'POST', body: { text } }); },
    matchQueue(mode) { return this.request('/api/match/queue', { method: 'POST', body: { mode } }); },
    matchCancel() { return this.request('/api/match/cancel', { method: 'POST', body: {} }); },
    pvpHit(targetId, dmg, kind) { return this.request('/api/pvp/hit', { method: 'POST', body: { targetId, dmg, kind: kind || 'melee' }, timeout: 4000 }); },
    adminCheck(key) { return this.request('/api/admin/check', { auth: false, adminKey: key }); },
    adminPlayers(key) { return this.request('/api/admin/players', { auth: false, adminKey: key }); },
    adminTraffic(key) { return this.request('/api/admin/traffic', { auth: false, adminKey: key }); },
    adminBan(key, name, reason, days) { return this.request('/api/admin/ban', { method: 'POST', auth: false, adminKey: key, body: { name, reason, days } }); },
    adminUnban(key, name) { return this.request('/api/admin/unban', { method: 'POST', auth: false, adminKey: key, body: { name } }); },
    adminKick(key, name, reason) { return this.request('/api/admin/kick', { method: 'POST', auth: false, adminKey: key, body: { name, reason } }); }
  };

  /* ==================== 3D 共享几何 / 材质 ==================== */
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(0.5, 12, 10),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    cylTaper: new THREE.CylinderGeometry(0.4, 0.5, 1, 14),
    bowl: new THREE.CylinderGeometry(0.5, 0.32, 1, 16),
    torus: new THREE.TorusGeometry(0.5, 0.06, 8, 28),
    ringLens: new THREE.TorusGeometry(0.5, 0.09, 8, 24),
    ring: new THREE.RingGeometry(0.94, 1, 48),
    circle: new THREE.CircleGeometry(1, 28),
    plane: new THREE.PlaneGeometry(1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 10),
    tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 6)
  };

  const M = {
    suit: new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.72, metalness: 0.18 }),
    suitDark: new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.8, metalness: 0.2 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0xd9e3ec, roughness: 0.55 }),
    tie: new THREE.MeshStandardMaterial({ color: 0x9c1b28, roughness: 0.5 }),
    skin: new THREE.MeshStandardMaterial({ color: 0x99a2ac, roughness: 0.75 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: 0.25, metalness: 0.05 }),
    ceramic2: new THREE.MeshStandardMaterial({ color: 0xc9d3dd, roughness: 0.35 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x59626f, roughness: 0.35, metalness: 0.75 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x2b313b, roughness: 0.45, metalness: 0.65 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x08222e, emissive: 0x3fd8ff, emissiveIntensity: 1.5, roughness: 0.18 }),
    lensRed: new THREE.MeshStandardMaterial({ color: 0x2a0508, emissive: 0xff2f45, emissiveIntensity: 1.5, roughness: 0.2 }),
    redLight: new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2a3c, emissiveIntensity: 2 }),
    glowCyan: new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.9 }),
    toiletSkin: new THREE.MeshStandardMaterial({ color: 0xd7a98c, roughness: 0.8 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.9 }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.5 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x3a1416, roughness: 0.8 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.4 }),
    water: new THREE.MeshStandardMaterial({ color: 0x5fd0ff, emissive: 0x1c6f9e, emissiveIntensity: 0.8, transparent: true, opacity: 0.8, roughness: 0.1 }),
    blob: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }),
    titanArmor: new THREE.MeshStandardMaterial({ color: 0x3c4756, roughness: 0.4, metalness: 0.78 }),
    titanDark: new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5, metalness: 0.8 }),
    titanWhite: new THREE.MeshStandardMaterial({ color: 0xbfccd9, roughness: 0.32, metalness: 0.82 }),
    titanGold: new THREE.MeshStandardMaterial({ color: 0xd9a94f, roughness: 0.34, metalness: 0.9 }),
    coreCyan: new THREE.MeshStandardMaterial({ color: 0x0a3540, emissive: 0x4fe3ff, emissiveIntensity: 2.2, roughness: 0.2 }),
    coreRed: new THREE.MeshStandardMaterial({ color: 0x3a080c, emissive: 0xff3b4f, emissiveIntensity: 1.5, roughness: 0.2 }),
    coreViolet: new THREE.MeshStandardMaterial({ color: 0x1c0f3a, emissive: 0xa970ff, emissiveIntensity: 2.0, roughness: 0.2 }),
    scorch: new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.96, metalness: 0.08 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85, metalness: 0.2 }),
    cableRed: new THREE.MeshStandardMaterial({ color: 0x8c1f27, roughness: 0.8, metalness: 0.2 }),
    tape: new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.85, metalness: 0.05 }),
    tvBody: new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.55, metalness: 0.4 }),
    tvBezel: new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.65, metalness: 0.35 }),
    tvKnob: new THREE.MeshStandardMaterial({ color: 0xc9d2db, roughness: 0.3, metalness: 0.85 })
  };

  function addBox(parent, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(GEO.box, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addSphere(parent, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(GEO.sphere, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function addCyl(parent, radius, height, x, y, z, mat, rotX = 0, taper = false) {
    const m = new THREE.Mesh(taper ? GEO.cylTaper : GEO.cyl, mat);
    m.scale.set(radius * 2, height, radius * 2);
    m.position.set(x, y, z);
    m.rotation.x = rotX;
    parent.add(m);
    return m;
  }

  /* ==================== 监控人 3D 模型 ==================== */
  function createCameraman(stage = 0, opts = {}) {
    const g = new THREE.Group();
    const refs = {};
    const s = CAMERAMAN_STAGES[stage] ? CAMERAMAN_STAGES[stage].scale : 0.72;
    const lensMat = opts.hostile || stage >= 2 ? M.lensRed : M.lens;

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.92, 0);
      addBox(leg, 0.15, 0.42, 0.17, 0, -0.21, 0, M.suit);
      addBox(leg, 0.125, 0.4, 0.15, 0, -0.61, 0.01, M.suitDark);
      addBox(leg, 0.16, 0.1, 0.3, 0, -0.84, 0.07, M.suitDark);
      if (stage >= 2) addBox(leg, 0.165, 0.14, 0.17, 0, -0.31, 0.02, M.darkMetal);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.105, 'legL');
    buildLeg(0.105, 'legR');

    addBox(g, 0.34, 0.2, 0.24, 0, 0.98, 0, M.suit);
    addBox(g, 0.37, 0.06, 0.26, 0, 1.08, 0, M.suitDark);
    addBox(g, 0.06, 0.05, 0.02, 0, 1.08, 0.135, M.metal);

    addBox(g, 0.42, 0.48, 0.25, 0, 1.33, 0, M.suit);
    addBox(g, 0.19, 0.4, 0.02, 0, 1.33, 0.128, M.shirt);
    const lapelL = addBox(g, 0.1, 0.28, 0.02, -0.115, 1.39, 0.14, M.suitDark);
    lapelL.rotation.z = 0.16;
    const lapelR = addBox(g, 0.1, 0.28, 0.02, 0.115, 1.39, 0.14, M.suitDark);
    lapelR.rotation.z = -0.16;
    addBox(g, 0.07, 0.05, 0.025, 0, 1.51, 0.145, M.tie);
    addBox(g, 0.075, 0.28, 0.02, 0, 1.35, 0.145, M.tie);
    const collarL = addBox(g, 0.09, 0.16, 0.02, -0.06, 1.52, 0.135, M.shirt);
    collarL.rotation.z = 0.45;
    const collarR = addBox(g, 0.09, 0.16, 0.02, 0.06, 1.52, 0.135, M.shirt);
    collarR.rotation.z = -0.45;

    function buildArm(x, key) {
      const arm = new THREE.Group();
      arm.position.set(x, 1.49, 0);
      addBox(arm, 0.115, 0.33, 0.13, 0, -0.16, 0, M.suit);
      addBox(arm, 0.1, 0.3, 0.11, 0, -0.46, 0.01, M.suitDark);
      addBox(arm, 0.088, 0.13, 0.1, 0, -0.655, 0.01, M.skin);
      if (stage >= 2) addBox(arm, 0.135, 0.16, 0.14, 0, -0.52, 0.01, M.darkMetal);
      g.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.29, 'armL');
    buildArm(0.29, 'armR');

    if (stage >= 1) {
      const padL = addBox(g, 0.2, 0.09, 0.24, -0.3, 1.55, 0, M.darkMetal);
      padL.rotation.z = -0.18;
      const padR = addBox(g, 0.2, 0.09, 0.24, 0.3, 1.55, 0, M.darkMetal);
      padR.rotation.z = 0.18;
    }

    if (stage >= 1) {
      addBox(g, 0.3, 0.34, 0.16, 0, 1.34, -0.22, M.darkMetal);
      addCyl(g, 0.012, 0.42, 0.11, 1.66, -0.24, M.metal);
      addBox(g, 0.03, 0.03, 0.03, 0.11, 1.88, -0.24, M.redLight);
    }

    if (stage >= 2) {
      addBox(g, 0.5, 0.32, 0.3, 0, 1.36, -0.005, M.darkMetal);
      addBox(g, 0.3, 0.035, 0.02, 0, 1.45, 0.155, M.glowCyan);
      addBox(g, 0.36, 0.06, 0.26, 0, 1.2, 0.01, M.metal);
    }

    addCyl(g, 0.062, 0.1, 0, 1.585, 0, M.skin);

    const head = new THREE.Group();
    head.position.set(0, 1.66, 0);
    if (stage >= 2) head.scale.setScalar(1.12);
    g.add(head);
    refs.head = head;

    addBox(head, 0.32, 0.26, 0.4, 0, 0.1, 0.02, M.darkMetal);
    addBox(head, 0.34, 0.05, 0.42, 0, 0.245, 0.02, M.metal);
    addCyl(head, 0.115, 0.16, 0, 0.09, 0.26, M.metal, Math.PI / 2);
    addCyl(head, 0.088, 0.02, 0, 0.09, 0.35, lensMat, Math.PI / 2);
    const lensRing = new THREE.Mesh(GEO.ringLens, M.metal);
    lensRing.position.set(0, 0.09, 0.352);
    lensRing.scale.set(0.23, 0.23, 0.23);
    head.add(lensRing);
    addBox(head, 0.05, 0.03, 0.02, -0.1, 0.19, 0.225, M.suitDark);
    addBox(head, 0.05, 0.03, 0.02, 0.1, 0.19, 0.225, M.suitDark);
    addBox(head, 0.035, 0.02, 0.02, -0.115, 0.245, 0.2, M.redLight);
    addBox(head, 0.03, 0.12, 0.12, -0.17, 0.09, 0.02, M.metal);
    addBox(head, 0.03, 0.12, 0.12, 0.17, 0.09, 0.02, M.metal);

    if (stage >= 2) {
      addCyl(head, 0.012, 0.3, 0.12, 0.38, -0.05, M.metal);
      addBox(head, 0.03, 0.03, 0.03, 0.12, 0.54, -0.05, M.redLight);
    }

    g.scale.setScalar(s);
    g.userData.refs = refs;
    return g;
  }

  /* ==================== 音响人 3D 模型（小型 / 中型 / 大型） ==================== */
  function addSpeakerUnit(parent, radius, depth, x, y, z, matBody, matRing, glow) {
    // 朝 +z 的圆形喇叭：外圈 + 纸盆 + 防尘帽
    const body = addCyl(parent, radius, depth, x, y, z, matBody, Math.PI / 2);
    const ring = new THREE.Mesh(GEO.ringLens, matRing);
    ring.position.set(x, y, z + depth / 2 + 0.004);
    ring.scale.set(radius * 2.02, radius * 2.02, radius * 2.02 * 0.5);
    parent.add(ring);
    addCyl(parent, radius * 0.62, 0.02, x, y, z + depth / 2 + 0.006, matBody, Math.PI / 2);
    if (glow) addSphere(parent, radius * 0.34, radius * 0.34, radius * 0.14, x, y, z + depth / 2 + 0.018, glow);
    return body;
  }

  function createSpeakerman(stage = 0) {
    const g = new THREE.Group();
    const refs = { cones: [] };
    const accent = stage >= 2 ? M.redLight : M.glowCyan;
    const spkMat = new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.5, metalness: 0.55 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x0d1015, roughness: 0.7, metalness: 0.3 });

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.92, 0);
      addBox(leg, 0.155, 0.42, 0.175, 0, -0.21, 0, M.suit);
      addBox(leg, 0.13, 0.4, 0.15, 0, -0.61, 0.01, M.suitDark);
      addBox(leg, 0.165, 0.1, 0.31, 0, -0.84, 0.07, M.suitDark);
      if (stage >= 1) addBox(leg, 0.17, 0.13, 0.18, 0, -0.31, 0.02, M.darkMetal);
      if (stage >= 2) addBox(leg, 0.175, 0.06, 0.19, 0, -0.5, 0.02, M.redLight);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.105, 'legL');
    buildLeg(0.105, 'legR');

    addBox(g, 0.34, 0.2, 0.24, 0, 0.98, 0, M.suit);
    addBox(g, 0.37, 0.06, 0.26, 0, 1.08, 0, M.suitDark);
    addBox(g, 0.06, 0.05, 0.02, 0, 1.08, 0.135, M.metal);

    addBox(g, 0.42, 0.48, 0.25, 0, 1.33, 0, M.suit);
    addBox(g, 0.19, 0.4, 0.02, 0, 1.33, 0.128, M.shirt);
    const lapelL = addBox(g, 0.1, 0.28, 0.02, -0.115, 1.39, 0.14, M.suitDark);
    lapelL.rotation.z = 0.16;
    const lapelR = addBox(g, 0.1, 0.28, 0.02, 0.115, 1.39, 0.14, M.suitDark);
    lapelR.rotation.z = -0.16;
    addBox(g, 0.07, 0.05, 0.025, 0, 1.51, 0.145, M.tie);
    addBox(g, 0.075, 0.28, 0.02, 0, 1.35, 0.145, M.tie);

    function buildArm(x, key) {
      const arm = new THREE.Group();
      arm.position.set(x, 1.49, 0);
      addBox(arm, 0.115, 0.33, 0.13, 0, -0.16, 0, M.suit);
      addBox(arm, 0.1, 0.3, 0.11, 0, -0.46, 0.01, M.suitDark);
      addBox(arm, 0.088, 0.13, 0.1, 0, -0.655, 0.01, M.skin);
      if (stage >= 2) addBox(arm, 0.14, 0.17, 0.145, 0, -0.52, 0.01, M.darkMetal);
      g.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.29, 'armL');
    buildArm(0.29, 'armR');

    // 肩部扬声器（中型起）
    if (stage >= 1) {
      const sL = new THREE.Group();
      sL.position.set(-0.31, 1.62, 0.02);
      sL.rotation.y = -0.25;
      addBox(sL, 0.2, 0.2, 0.22, 0, 0, 0, spkMat);
      addSpeakerUnit(sL, 0.085, 0.06, 0, 0, 0.12, coneMat, M.metal, stage >= 2 ? accent : null);
      g.add(sL);
      const sR = sL.clone();
      sR.position.x = 0.31;
      sR.rotation.y = 0.25;
      g.add(sR);
      refs.cones.push(sL, sR);
    }
    if (stage >= 2) {
      // 重装胸甲 + 功放背包
      addBox(g, 0.5, 0.34, 0.3, 0, 1.36, -0.005, M.darkMetal);
      addBox(g, 0.3, 0.035, 0.02, 0, 1.45, 0.155, M.redLight);
      addBox(g, 0.42, 0.4, 0.2, 0, 1.36, -0.24, spkMat);
      addSpeakerUnit(g, 0.1, 0.05, -0.1, 1.44, -0.35, coneMat, M.metal, accent).rotation.y = Math.PI;
      addSpeakerUnit(g, 0.1, 0.05, 0.1, 1.44, -0.35, coneMat, M.metal, accent).rotation.y = Math.PI;
      addCyl(g, 0.012, 0.42, 0.17, 1.72, -0.25, M.metal);
      addBox(g, 0.035, 0.035, 0.035, 0.17, 1.94, -0.25, M.redLight);
    }

    addCyl(g, 0.062, 0.1, 0, 1.585, 0, M.skin);

    // 音响头
    const head = new THREE.Group();
    head.position.set(0, 1.68, 0);
    if (stage >= 2) head.scale.setScalar(1.1);
    g.add(head);
    refs.head = head;
    addBox(head, 0.44, 0.36, 0.3, 0, 0.12, 0.0, spkMat);
    addBox(head, 0.47, 0.045, 0.33, 0, 0.31, 0.0, M.metal);
    addBox(head, 0.47, 0.045, 0.33, 0, -0.07, 0.0, M.darkMetal);
    // 主低音单元 + 双高音
    addSpeakerUnit(head, 0.118, 0.05, 0, 0.07, 0.165, coneMat, M.metal, accent);
    addSpeakerUnit(head, 0.05, 0.04, -0.14, 0.24, 0.15, coneMat, M.metal, null);
    addSpeakerUnit(head, 0.05, 0.04, 0.14, 0.24, 0.15, coneMat, M.metal, null);
    // 两侧木质/金属小把手
    addBox(head, 0.03, 0.14, 0.12, -0.235, 0.12, 0.0, M.darkMetal);
    addBox(head, 0.03, 0.14, 0.12, 0.235, 0.12, 0.0, M.darkMetal);
    // 顶部提手 / 天线
    addBox(head, 0.2, 0.03, 0.04, 0, 0.35, 0.0, M.metal);
    if (stage >= 1) {
      addCyl(head, 0.011, 0.26, -0.12, 0.46, -0.04, M.metal);
      addBox(head, 0.03, 0.03, 0.03, -0.12, 0.6, -0.04, M.redLight);
    }
    if (stage >= 2) {
      addCyl(head, 0.011, 0.3, 0.12, 0.48, -0.04, M.metal);
      addBox(head, 0.03, 0.03, 0.03, 0.12, 0.64, -0.04, M.redLight);
    }
    // 音浪环（肉眼可见的声波圈）
    const wave = new THREE.Mesh(GEO.ringLens, new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.0 }));
    wave.position.set(0, 0.07, 0.24);
    wave.scale.set(0.34, 0.34, 0.12);
    head.add(wave);
    refs.wave = wave;

    g.scale.setScalar((stage === 0 ? 0.74 : stage === 1 ? 0.98 : 1.32));
    g.userData.refs = refs;
    g.userData.kind = 'speakerman';
    return g;
  }

  /* ==================== 蜘蛛监控人 3D 模型（四条机械蛛腿 + 巨型蓝色主镜头） ==================== */
  function createSpiderCameraman() {
    const g = new THREE.Group();
    const refs = { spiderLegs: [] };
    const armor = new THREE.MeshStandardMaterial({ color: 0x232a35, roughness: 0.42, metalness: 0.75 });
    const armorDark = new THREE.MeshStandardMaterial({ color: 0x141921, roughness: 0.5, metalness: 0.8 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x445066, roughness: 0.35, metalness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0a2c3d, emissive: 0x35c9ff, emissiveIntensity: 2.4, roughness: 0.15 });
    refs.eyeMat = eyeMat;

    // 中枢躯干（悬空蜘蛛身体）
    const body = new THREE.Group();
    body.position.y = 1.28;
    g.add(body);
    refs.body = body;

    // 躯干核心
    addBox(body, 0.52, 0.34, 0.56, 0, 0.0, -0.08, armor);
    addBox(body, 0.6, 0.08, 0.62, 0, 0.19, -0.08, armorDark);
    addBox(body, 0.44, 0.2, 0.24, 0, -0.02, -0.44, armorDark);
    addBox(body, 0.16, 0.05, 0.02, -0.2, 0.08, 0.205, M.glowCyan);
    addBox(body, 0.16, 0.05, 0.02, 0.2, 0.08, 0.205, M.glowCyan);

    // 巨型相机头（正面大镜头）
    const head = new THREE.Group();
    head.position.set(0, 0.12, 0.3);
    body.add(head);
    refs.head = head;
    addBox(head, 0.76, 0.56, 0.36, 0, 0.0, 0, armor);
    addBox(head, 0.82, 0.06, 0.4, 0, 0.3, 0, armorDark);
    addBox(head, 0.82, 0.06, 0.4, 0, -0.3, 0, armorDark);
    addBox(head, 0.1, 0.44, 0.36, -0.42, 0.0, 0, armorDark);
    addBox(head, 0.1, 0.44, 0.36, 0.42, 0.0, 0, armorDark);
    // 镜头筒 + 发光主镜 + 金属环
    addCyl(head, 0.24, 0.12, 0, 0.0, 0.2, armorDark, Math.PI / 2);
    const lensGlow = addCyl(head, 0.175, 0.03, 0, 0.0, 0.275, eyeMat, Math.PI / 2);
    refs.eyeMesh = lensGlow;
    addCyl(head, 0.115, 0.02, 0, 0.0, 0.292, new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x9ff4ff, emissiveIntensity: 2.6, roughness: 0.1 }), Math.PI / 2);
    const ringA = new THREE.Mesh(GEO.ringLens, edge);
    ringA.position.set(0, 0, 0.262);
    ringA.scale.set(0.52, 0.52, 0.2);
    head.add(ringA);
    // 四角蓝色小灯
    [[-0.34, 0.22], [0.34, 0.22], [-0.34, -0.22], [0.34, -0.22]].forEach(([lx, ly]) => {
      addSphere(head, 0.07, 0.07, 0.05, lx, ly, 0.19, M.glowCyan);
    });
    // 顶部信号炮 / 天线
    const top = new THREE.Group();
    top.position.set(0.1, 0.36, -0.06);
    top.rotation.x = -0.35;
    top.rotation.z = -0.15;
    addCyl(top, 0.055, 0.44, 0, 0.2, 0, armorDark, Math.PI / 2);
    addCyl(top, 0.04, 0.08, 0, 0.42, 0, edge, Math.PI / 2);
    addBox(top, 0.1, 0.07, 0.16, 0, 0.06, 0.06, armor);
    head.add(top);
    refs.topCannon = top;
    // 下颌尖刺
    addCone(body, 0.09, 0.46, 0, -0.36, 0.2, armorDark, Math.PI);
    addBox(body, 0.3, 0.12, 0.2, 0, -0.25, -0.1, armorDark);

    // 四条机械蛛腿：每条腿 = 根部(旋转y) → 大腿(上扬) → 膝节 → 小腿(下扎到地面) → 尖足
    const legDefs = [
      { sx: -1, sz: 0.2, ang: Math.PI / 2 + 0.62, kneeUp: 0.62, len1: 0.95, len2: 1.45 },
      { sx: 1, sz: 0.2, ang: Math.PI / 2 - 0.62, kneeUp: 0.62, len1: 0.95, len2: 1.45 },
      { sx: -1, sz: -0.32, ang: Math.PI / 2 + 1.28, kneeUp: 0.5, len1: 1.0, len2: 1.5 },
      { sx: 1, sz: -0.32, ang: Math.PI / 2 - 1.28, kneeUp: 0.5, len1: 1.0, len2: 1.5 }
    ];
    legDefs.forEach((d, i) => {
      const root = new THREE.Group();
      root.position.set(d.sx * 0.3, 1.3, d.sz - 0.05);
      root.rotation.y = d.ang;
      g.add(root);

      // 髋关节球
      addSphere(root, 0.2, 0.2, 0.2, 0, 0, 0, armorDark);
      // 大腿：从髋部沿 +x 斜向上
      const thigh = new THREE.Group();
      thigh.rotation.z = d.kneeUp;
      root.add(thigh);
      addBox(thigh, d.len1, 0.15, 0.17, d.len1 / 2, 0, 0, armor);
      addBox(thigh, d.len1 * 0.45, 0.19, 0.2, d.len1 * 0.3, 0.02, 0, armorDark);
      addBox(thigh, 0.1, 0.07, 0.18, d.len1 * 0.72, 0.07, 0, M.glowCyan);
      // 膝关节
      addSphere(thigh, 0.21, 0.21, 0.21, d.len1, 0, 0, armorDark);
      // 小腿：从膝部朝下外扎地
      const shin = new THREE.Group();
      shin.position.set(d.len1, 0, 0);
      shin.rotation.z = -d.kneeUp - 1.18;
      thigh.add(shin);
      addBox(shin, d.len2, 0.12, 0.14, d.len2 / 2, 0, 0, armor);
      addBox(shin, d.len2 * 0.5, 0.16, 0.17, d.len2 * 0.42, 0, 0, armorDark);
      addBox(shin, 0.08, 0.05, 0.15, d.len2 * 0.68, 0.06, 0, M.glowCyan);
      // 尖足
      const foot = addCone(shin, 0.075, 0.3, d.len2 + 0.12, 0, 0, armorDark, 0, -Math.PI / 2);
      refs.spiderLegs.push({ root, thigh, shin, baseAng: d.ang, kneeUp: d.kneeUp, phase: i * Math.PI * 0.5, foot });
    });

    g.scale.setScalar(1.52);
    g.userData.refs = refs;
    g.userData.kind = 'spiderCameraman';
    return g;
  }

  /* ==================== 马桶人 3D 模型 ==================== */
  function createToilet() {
    const g = new THREE.Group();
    const refs = {};

    addCyl(g, 0.22, 0.34, 0, 0.17, 0, M.ceramic, 0, true);
    const bowl = new THREE.Mesh(GEO.bowl, M.ceramic);
    bowl.scale.set(0.68, 0.42, 0.68);
    bowl.position.set(0, 0.52, 0);
    g.add(bowl);

    const rim = new THREE.Mesh(GEO.torus, M.ceramic2);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(0.68, 0.68, 0.68);
    rim.position.set(0, 0.735, 0);
    g.add(rim);

    const water = new THREE.Mesh(GEO.circle, M.water);
    water.rotation.x = -Math.PI / 2;
    water.scale.set(0.26, 0.26, 1);
    water.position.set(0, 0.73, 0);
    g.add(water);

    addBox(g, 0.48, 0.4, 0.2, 0, 0.93, -0.28, M.ceramic);
    addBox(g, 0.52, 0.05, 0.24, 0, 1.15, -0.28, M.ceramic2);
    addCyl(g, 0.03, 0.04, 0.15, 1.18, -0.28, M.metal);

    addCyl(g, 0.075, 0.34, 0, 0.88, 0, M.toiletSkin);

    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.02);
    g.add(head);
    refs.head = head;

    addSphere(head, 0.36, 0.44, 0.38, 0, 0.16, 0.02, M.toiletSkin);
    addSphere(head, 0.07, 0.1, 0.06, -0.19, 0.14, 0, M.toiletSkin);
    addSphere(head, 0.07, 0.1, 0.06, 0.19, 0.14, 0, M.toiletSkin);

    addSphere(head, 0.105, 0.115, 0.06, -0.075, 0.21, 0.185, M.teeth);
    addSphere(head, 0.105, 0.115, 0.06, 0.075, 0.21, 0.185, M.teeth);
    addSphere(head, 0.045, 0.05, 0.03, -0.075, 0.205, 0.235, M.pupil);
    addSphere(head, 0.045, 0.05, 0.03, 0.075, 0.205, 0.235, M.pupil);

    const browL = addBox(head, 0.1, 0.022, 0.02, -0.08, 0.275, 0.2, M.hair);
    browL.rotation.z = -0.18;
    const browR = addBox(head, 0.1, 0.022, 0.02, 0.08, 0.275, 0.2, M.hair);
    browR.rotation.z = 0.18;
    addBox(head, 0.06, 0.09, 0.06, 0, 0.13, 0.215, M.toiletSkin);

    const mouth = new THREE.Group();
    mouth.position.set(0, 0.02, 0.205);
    head.add(mouth);
    refs.mouth = mouth;
    addBox(mouth, 0.2, 0.1, 0.03, 0, 0, 0, M.mouth);
    addBox(mouth, 0.17, 0.032, 0.015, 0, 0.035, 0.012, M.teeth);
    addBox(mouth, 0.14, 0.024, 0.012, 0, -0.032, 0.012, M.teeth);

    addSphere(head, 0.37, 0.2, 0.4, 0, 0.36, -0.02, M.hair);

    g.scale.setScalar(0.84);
    g.userData.refs = refs;
    return g;
  }

  /* ---------- 中型马桶人：重装装甲版（击杀 +100 能量） ---------- */
  function createToiletMedium() {
    const g = createToilet();
    const refs = g.userData.refs || {};
    // 底座与裙甲
    addBox(g, 0.7, 0.1, 0.36, 0, 0.2, 0.0, M.titanDark);
    addBox(g, 0.66, 0.3, 0.07, 0, 0.46, 0.275, M.titanArmor);
    addBox(g, 0.4, 0.06, 0.03, 0, 0.56, 0.315, M.coreRed);
    addBox(g, 0.14, 0.18, 0.05, -0.24, 0.45, 0.29, M.titanWhite);
    addBox(g, 0.14, 0.18, 0.05, 0.24, 0.45, 0.29, M.titanWhite);
    // 水箱重甲 + 侧挂装甲板
    addBox(g, 0.62, 0.14, 0.28, 0, 1.18, -0.28, M.titanArmor);
    addBox(g, 0.09, 0.34, 0.34, -0.285, 0.95, -0.24, M.titanWhite);
    addBox(g, 0.09, 0.34, 0.34, 0.285, 0.95, -0.24, M.titanWhite);
    addBox(g, 0.68, 0.05, 0.36, 0, 1.33, -0.26, M.titanDark);
    // 双排气管（带红色喷口）
    [-0.32, 0.32].forEach((x) => {
      const pipe = addCyl(g, 0.055, 0.44, x, 1.5, -0.36, M.darkMetal);
      pipe.rotation.x = 0.12;
      addCyl(g, 0.075, 0.07, x, 1.74, -0.385, M.redLight, 0.12);
    });
    // 重装头盔 + 红色护目扫描条
    addSphere(g, 0.5, 0.26, 0.56, 0, 1.56, 0.0, M.titanDark);
    addBox(g, 0.42, 0.06, 0.4, 0, 1.62, 0.02, M.titanArmor);
    addBox(g, 0.34, 0.035, 0.04, 0, 1.34, 0.245, M.redLight);
    addBox(g, 0.5, 0.04, 0.04, 0, 1.49, 0.25, M.titanGold);
    // 坦克顶部警示灯
    addBox(g, 0.1, 0.1, 0.1, 0, 1.3, -0.42, M.redLight);
    // 肩侧尖刺
    [-0.48, 0.48].forEach((x) => {
      const sp = addCone(g, 0.09, 0.34, x, 1.02, -0.12, M.titanWhite, 0, x < 0 ? 0.7 : -0.7);
      sp.rotation.x = -0.2;
    });
    g.userData.refs = refs;
    g.userData.kind = 'toiletMedium';
    g.scale.setScalar(1.34);
    return g;
  }

  /* ---------- 大型马桶人：重装巨型版（击杀 +300 能量） ---------- */
  function createToiletLarge() {
    const g = createToilet();
    const refs = g.userData.refs || {};
    // 双层装甲裙甲 + 加宽底座
    addBox(g, 1.0, 0.14, 0.62, 0, 0.16, 0.02, M.titanDark);
    addBox(g, 0.94, 0.12, 0.56, 0, 0.3, 0.02, M.titanArmor);
    addBox(g, 0.92, 0.42, 0.1, 0, 0.5, 0.36, M.titanArmor);
    addBox(g, 0.5, 0.09, 0.05, 0, 0.62, 0.42, M.coreRed);
    addBox(g, 0.2, 0.26, 0.06, -0.32, 0.48, 0.39, M.titanWhite);
    addBox(g, 0.2, 0.26, 0.06, 0.32, 0.48, 0.39, M.titanWhite);
    // 粗壮排污管 + 侧挂液压缸
    addCyl(g, 0.12, 0.44, 0, 0.36, 0, M.darkMetal, 0, true);
    [-0.44, 0.44].forEach((x) => {
      const cyl = addCyl(g, 0.07, 0.5, x, 0.62, -0.12, M.darkMetal);
      cyl.rotation.z = x < 0 ? 0.2 : -0.2;
      addCyl(g, 0.09, 0.08, x, 0.86, -0.12, M.redLight, 0, true);
    });
    // 巨型水箱 + 双层重甲 + 排气塔
    addBox(g, 0.86, 0.56, 0.42, 0, 1.06, -0.36, M.titanDark);
    addBox(g, 0.92, 0.12, 0.46, 0, 1.36, -0.36, M.titanArmor);
    addBox(g, 0.1, 0.5, 0.44, -0.46, 1.08, -0.34, M.titanWhite);
    addBox(g, 0.1, 0.5, 0.44, 0.46, 1.08, -0.34, M.titanWhite);
    addBox(g, 0.98, 0.07, 0.5, 0, 1.47, -0.34, M.titanGold);
    [-0.3, 0.3].forEach((x) => {
      const pipe = addCyl(g, 0.075, 0.62, x, 1.74, -0.46, M.darkMetal);
      pipe.rotation.x = 0.1;
      addCyl(g, 0.1, 0.09, x, 2.05, -0.49, M.redLight, 0.1);
      const flame = new THREE.Mesh(GEO.cone, M.redLight);
      flame.scale.set(0.13, 0.26, 0.13);
      flame.position.set(x, 2.16, -0.49);
      g.add(flame);
    });
    // 头顶重装铁冠 + 尖刺
    addSphere(g, 0.62, 0.34, 0.66, 0, 1.62, 0.0, M.titanDark);
    addBox(g, 0.56, 0.1, 0.5, 0, 1.78, 0.02, M.titanArmor);
    addBox(g, 0.46, 0.06, 0.1, 0, 1.66, 0.3, M.redLight);
    [-0.22, 0, 0.22].forEach((x, i) => {
      const sp = addCone(g, 0.07, 0.3 + (i === 1 ? 0.12 : 0), x, 1.92, -0.06, M.titanWhite);
      sp.rotation.z = x * 0.6;
    });
    // 巨口獠牙（加大咬合）
    addBox(g, 0.5, 0.2, 0.06, 0, 1.46, 0.4, M.mouth);
    [-0.16, -0.05, 0.05, 0.16].forEach((x) => {
      const t = addCone(g, 0.05, 0.16, x, 1.36, 0.41, M.teeth, Math.PI);
      t.rotation.x = Math.PI;
    });
    // 肩甲尖刺
    [-0.62, 0.62].forEach((x) => {
      const p2 = addBox(g, 0.24, 0.2, 0.4, x, 1.2, -0.1, M.titanArmor);
      p2.rotation.z = x < 0 ? 0.18 : -0.18;
      const sp = addCone(g, 0.08, 0.34, x, 1.34, -0.1, M.titanWhite, 0, x < 0 ? 0.5 : -0.5);
      sp.rotation.x = -0.15;
    });
    g.userData.refs = refs;
    g.userData.kind = 'toiletLarge';
    g.scale.setScalar(1.92);
    return g;
  }

  /* ==================== 泰坦级 3D 模型（同人设定） ==================== */
  function addCone(parent, radius, height, x, y, z, mat, rotX = 0, rotZ = 0) {
    const m = new THREE.Mesh(GEO.cone, mat);
    m.scale.set(radius * 2, height, radius * 2);
    m.position.set(x, y, z);
    m.rotation.x = rotX;
    m.rotation.z = rotZ;
    parent.add(m);
    return m;
  }

  function addWire(parent, x1, y1, z1, x2, y2, z2, mat, thick = 0.022) {
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(GEO.box, mat);
    m.scale.set(thick, len, thick);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(b);
    m.rotateX(Math.PI / 2);
    parent.add(m);
    return m;
  }

  /** 泰坦监控人 3.0 初代 */
  function createTitanMonitor() {
    const g = new THREE.Group();
    const refs = { thrusters: [] };

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.34, 0);
      addBox(leg, 0.3, 0.58, 0.34, 0, -0.3, 0, M.titanArmor);
      addBox(leg, 0.34, 0.2, 0.38, 0, -0.6, 0.03, M.titanWhite);
      addBox(leg, 0.25, 0.54, 0.29, 0, -0.9, 0, M.titanDark);
      addBox(leg, 0.04, 0.34, 0.02, 0, -0.9, 0.15, M.coreCyan);
      addBox(leg, 0.34, 0.16, 0.52, 0, -1.24, 0.09, M.titanDark);
      addBox(leg, 0.36, 0.05, 0.54, 0, -1.31, 0.09, M.titanGold);
      addBox(leg, 0.08, 0.32, 0.4, x < 0 ? -0.17 : 0.17, -0.32, 0, M.titanWhite);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.24, 'legL');
    buildLeg(0.24, 'legR');

    addBox(g, 0.66, 0.24, 0.42, 0, 1.38, 0, M.titanDark);
    addBox(g, 0.22, 0.32, 0.06, -0.3, 1.28, 0.2, M.titanWhite).rotation.z = 0.2;
    addBox(g, 0.22, 0.32, 0.06, 0.3, 1.28, 0.2, M.titanWhite).rotation.z = -0.2;
    addBox(g, 0.7, 0.07, 0.46, 0, 1.52, 0, M.titanGold);

    // 躯干
    const torso = new THREE.Group();
    torso.position.set(0, 1.56, 0);
    g.add(torso);
    refs.torso = torso;
    addBox(torso, 0.6, 0.3, 0.42, 0, 0.14, 0, M.titanDark);
    addBox(torso, 0.92, 0.68, 0.56, 0, 0.6, 0, M.titanArmor);
    addBox(torso, 0.34, 0.5, 0.06, -0.27, 0.64, 0.29, M.titanWhite).rotation.y = 0.12;
    addBox(torso, 0.34, 0.5, 0.06, 0.27, 0.64, 0.29, M.titanWhite).rotation.y = -0.12;
    addBox(torso, 0.94, 0.08, 0.58, 0, 0.9, 0, M.titanGold);
    addBox(torso, 0.6, 0.08, 0.58, 0, 0.3, 0, M.titanDark);
    // 反应核心
    const core = new THREE.Mesh(GEO.sphere, M.coreCyan);
    core.scale.set(0.26, 0.26, 0.26);
    core.position.set(0, 0.6, 0.31);
    torso.add(core);
    const coreRing = new THREE.Mesh(GEO.ringLens, M.titanGold);
    coreRing.scale.set(0.52, 0.52, 0.52);
    coreRing.position.set(0, 0.6, 0.31);
    torso.add(coreRing);
    refs.core = core;

    // 背包 + 推进器
    addBox(torso, 0.62, 0.56, 0.26, 0, 0.62, -0.4, M.titanDark);
    addBox(torso, 0.4, 0.2, 0.1, 0, 0.78, -0.55, M.titanWhite);
    [-0.22, 0.22].forEach((tx, i) => {
      const th = addCyl(torso, 0.1, 0.34, tx, 0.3, -0.5, M.titanArmor);
      th.rotation.x = 0.2;
      const jet = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0x69eaff, transparent: true, opacity: 0.75 }));
      jet.scale.set(0.22, 0.5, 0.22);
      jet.position.set(tx, -0.06, -0.54);
      jet.rotation.x = Math.PI + 0.2;
      torso.add(jet);
      refs.thrusters.push(jet);
    });

    // 头
    addCyl(torso, 0.11, 0.12, 0, 0.98, 0, M.titanDark);
    const head = new THREE.Group();
    head.position.set(0, 1.08, 0.02);
    torso.add(head);
    refs.head = head;
    addBox(head, 0.56, 0.42, 0.7, 0, 0.02, 0.02, M.titanArmor);
    addBox(head, 0.6, 0.07, 0.74, 0, 0.24, 0.02, M.titanWhite);
    addBox(head, 0.58, 0.08, 0.72, 0, -0.2, 0.02, M.titanDark);
    addCyl(head, 0.18, 0.24, 0, 0.02, 0.42, M.titanDark, Math.PI / 2);
    addCyl(head, 0.145, 0.03, 0, 0.02, 0.55, M.lens, Math.PI / 2);
    const hr = new THREE.Mesh(GEO.ringLens, M.titanGold);
    hr.scale.set(0.36, 0.36, 0.36);
    hr.position.set(0, 0.02, 0.545);
    head.add(hr);
    addCyl(head, 0.06, 0.12, 0.24, 0.12, 0.36, M.titanDark, Math.PI / 2);
    addCyl(head, 0.042, 0.03, 0.24, 0.12, 0.43, M.lens, Math.PI / 2);
    addCyl(head, 0.06, 0.12, -0.24, 0.12, 0.36, M.titanDark, Math.PI / 2);
    addCyl(head, 0.042, 0.03, -0.24, 0.12, 0.43, M.coreRed, Math.PI / 2);
    addBox(head, 0.22, 0.05, 0.04, 0, -0.12, 0.37, M.coreCyan);
    addBox(head, 0.1, 0.05, 0.05, -0.34, 0.16, 0.1, M.coreRed);
    addCyl(head, 0.014, 0.34, -0.2, 0.44, -0.2, M.titanGold);
    addCyl(head, 0.014, 0.26, 0.2, 0.4, -0.2, M.titanGold);
    addBox(head, 0.14, 0.14, 0.14, -0.2, 0.62, -0.2, M.coreRed);
    addBox(head, 0.12, 0.12, 0.12, 0.2, 0.54, -0.2, M.coreCyan);

    // 手臂 + 肩甲
    function buildArm(x, key, cannon) {
      const arm = new THREE.Group();
      arm.position.set(x, 0.84, 0);
      addBox(arm, 0.26, 0.46, 0.28, 0, -0.24, 0, M.titanArmor);
      addBox(arm, 0.3, 0.16, 0.32, 0, -0.5, 0, M.titanWhite);
      addBox(arm, 0.3, 0.46, 0.32, 0, -0.78, 0, M.titanDark);
      addBox(arm, 0.06, 0.34, 0.03, 0, -0.78, 0.17, M.coreCyan);
      addBox(arm, 0.24, 0.2, 0.26, 0, -1.1, 0.01, M.titanWhite);
      if (cannon) {
        const can = addCyl(arm, 0.1, 0.5, 0, -0.78, 0.34, M.titanDark, Math.PI / 2);
        addCyl(arm, 0.07, 0.06, 0, -0.78, 0.6, M.coreCyan, Math.PI / 2);
        addBox(arm, 0.16, 0.12, 0.2, 0, -0.6, 0.2, M.titanGold);
        refs.cannon = can;
      }
      // 肩甲
      const pad = new THREE.Group();
      pad.position.set(x < 0 ? -0.1 : 0.1, 0.16, 0);
      addBox(pad, 0.44, 0.22, 0.54, 0, 0.02, 0, M.titanWhite);
      addBox(pad, 0.48, 0.2, 0.58, 0, -0.14, 0, M.titanArmor);
      addBox(pad, 0.4, 0.06, 0.5, 0, 0.15, 0, M.titanGold);
      addBox(pad, 0.05, 0.14, 0.3, x < 0 ? -0.2 : 0.2, 0.06, 0, M.coreCyan);
      addCone(pad, 0.06, 0.24, x < 0 ? -0.16 : 0.16, 0.24, -0.12, M.titanGold);
      addCone(pad, 0.05, 0.2, x < 0 ? -0.1 : 0.1, 0.24, 0.14, M.titanGold);
      arm.add(pad);
      g.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.66, 'armL', false);
    buildArm(0.66, 'armR', true);

    g.scale.setScalar(1.82);
    g.userData.refs = refs;
    g.userData.kind = 'titanMonitor';
    return g;
  }

  /** 泰坦电视 2.5 */
  function createTitanTV() {
    const g = new THREE.Group();
    const refs = { thrusters: [] };

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.34, 0);
      addBox(leg, 0.29, 0.58, 0.33, 0, -0.3, 0, M.tvBody);
      addBox(leg, 0.33, 0.18, 0.37, 0, -0.6, 0.03, M.titanWhite);
      addBox(leg, 0.24, 0.54, 0.28, 0, -0.9, 0, M.titanDark);
      addBox(leg, 0.04, 0.32, 0.02, 0, -0.9, 0.145, M.coreViolet);
      addBox(leg, 0.33, 0.16, 0.5, 0, -1.24, 0.08, M.titanDark);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.24, 'legL');
    buildLeg(0.24, 'legR');

    addBox(g, 0.64, 0.24, 0.42, 0, 1.38, 0, M.titanDark);
    addBox(g, 0.68, 0.07, 0.46, 0, 1.52, 0, M.titanGold);

    const torso = new THREE.Group();
    torso.position.set(0, 1.56, 0);
    g.add(torso);
    refs.torso = torso;
    addBox(torso, 0.58, 0.3, 0.42, 0, 0.14, 0, M.titanDark);
    addBox(torso, 0.88, 0.66, 0.54, 0, 0.6, 0, M.tvBody);
    addBox(torso, 0.3, 0.44, 0.06, -0.26, 0.64, 0.28, M.titanWhite).rotation.y = 0.12;
    addBox(torso, 0.3, 0.44, 0.06, 0.26, 0.64, 0.28, M.titanWhite).rotation.y = -0.12;
    addBox(torso, 0.9, 0.07, 0.56, 0, 0.9, 0, M.titanGold);
    addBox(torso, 0.56, 0.16, 0.06, 0, 0.6, 0.28, M.coreViolet);
    addBox(torso, 0.36, 0.26, 0.06, 0, 0.32, 0.22, M.tvBezel);

    // 背板
    addBox(torso, 0.6, 0.54, 0.24, 0, 0.62, -0.38, M.titanDark);
    [-0.2, 0.2].forEach((tx) => {
      const th = addCyl(torso, 0.09, 0.3, tx, 0.3, -0.48, M.tvBody);
      const jet = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0xc08bff, transparent: true, opacity: 0.75 }));
      jet.scale.set(0.2, 0.42, 0.2);
      jet.position.set(tx, -0.04, -0.5);
      jet.rotation.x = Math.PI;
      torso.add(jet);
      refs.thrusters.push(jet);
    });

    // 脖子
    addCyl(torso, 0.12, 0.14, 0, 0.98, 0, M.titanDark);

    // 电视头
    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.02);
    torso.add(head);
    refs.head = head;
    addBox(head, 0.86, 0.68, 0.46, 0, 0.14, 0, M.tvBody);
    addBox(head, 0.92, 0.06, 0.5, 0, 0.5, 0, M.titanWhite);
    addBox(head, 0.9, 0.07, 0.5, 0, -0.22, 0, M.titanDark);
    addBox(head, 0.76, 0.56, 0.04, 0, 0.14, 0.24, M.tvBezel);

    // 动态屏幕纹理
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 116;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const tvMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const screen = new THREE.Mesh(GEO.plane, tvMat);
    screen.scale.set(0.68, 0.48, 1);
    screen.position.set(0, 0.14, 0.265);
    head.add(screen);
    refs.tv = { canvas, ctx, tex, t: 0, mode: 0 };

    // 天线
    const a1 = new THREE.Group();
    a1.position.set(-0.2, 0.52, -0.1);
    a1.rotation.z = 0.42;
    addCyl(a1, 0.016, 0.46, 0, 0.23, 0, M.titanGold);
    addSphere(a1, 0.08, 0.08, 0.08, 0, 0.48, 0, M.coreViolet);
    head.add(a1);
    const a2 = new THREE.Group();
    a2.position.set(0.2, 0.52, -0.1);
    a2.rotation.z = -0.42;
    addCyl(a2, 0.016, 0.46, 0, 0.23, 0, M.titanGold);
    addSphere(a2, 0.08, 0.08, 0.08, 0, 0.48, 0, M.coreViolet);
    head.add(a2);

    // 旋钮 + 侧把手
    addCyl(head, 0.05, 0.05, 0.45, 0.26, 0.14, M.tvKnob, Math.PI / 2);
    addCyl(head, 0.05, 0.05, 0.45, 0.1, 0.14, M.tvKnob, Math.PI / 2);
    addBox(head, 0.06, 0.34, 0.16, -0.46, 0.14, 0, M.titanGold);
    addBox(head, 0.06, 0.34, 0.16, 0.5, 0.14, 0, M.titanGold);

    // 手臂 + 肩部音响
    function buildArm(x, key) {
      const arm = new THREE.Group();
      arm.position.set(x, 0.84, 0);
      addBox(arm, 0.25, 0.46, 0.27, 0, -0.24, 0, M.tvBody);
      addBox(arm, 0.29, 0.15, 0.31, 0, -0.5, 0, M.titanWhite);
      addBox(arm, 0.29, 0.44, 0.31, 0, -0.78, 0, M.titanDark);
      addBox(arm, 0.05, 0.3, 0.03, 0, -0.78, 0.165, M.coreViolet);
      addBox(arm, 0.23, 0.19, 0.25, 0, -1.09, 0.01, M.titanWhite);
      // 肩部音响
      const sp = new THREE.Group();
      sp.position.set(x < 0 ? -0.12 : 0.12, 0.2, 0);
      addBox(sp, 0.42, 0.36, 0.46, 0, 0, -0.02, M.titanDark);
      const cone = addCyl(sp, 0.15, 0.16, 0, 0, -0.26, M.tvBody, Math.PI / 2);
      addCyl(sp, 0.07, 0.05, 0, 0, -0.35, M.coreViolet, Math.PI / 2);
      const ring = new THREE.Mesh(GEO.ringLens, M.titanGold);
      ring.scale.set(0.34, 0.34, 0.34);
      ring.position.set(0, 0, -0.345);
      sp.add(ring);
      arm.add(sp);
      if (key === 'armL') { refs.speakerL = cone; }
      g.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.64, 'armL');
    buildArm(0.64, 'armR');

    g.scale.setScalar(1.78);
    g.userData.refs = refs;
    g.userData.kind = 'titanTV';
    return g;
  }

  /** 泰坦监控 2.5「无力以赴」· 超战损 */
  function createTitanDamaged() {
    const g = new THREE.Group();
    const refs = { thrusters: [], sparks: [] };
    const coreMat = M.coreCyan.clone();
    coreMat.emissive.setHex(0xff5a2a);
    coreMat.emissiveIntensity = 1.4;
    const eyeMat = M.lens.clone();
    eyeMat.emissive.setHex(0xff3344);
    eyeMat.emissiveIntensity = 1.2;
    refs.coreMat = coreMat;
    refs.eyeMat = eyeMat;

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.34, 0);
      addBox(leg, 0.3, 0.58, 0.34, 0, -0.3, 0, M.titanDark);
      addBox(leg, 0.34, 0.2, 0.38, 0, -0.6, 0.03, M.titanArmor);
      addBox(leg, 0.25, 0.54, 0.29, 0, -0.9, 0, M.titanArmor);
      addBox(leg, 0.34, 0.16, 0.52, 0, -1.24, 0.09, M.titanDark);
      if (x < 0) {
        // 左腿装甲碎裂
        addBox(leg, 0.1, 0.3, 0.04, -0.1, -0.86, 0.15, M.cable).rotation.z = 0.35;
        addWire(leg, -0.14, -0.62, 0.16, 0.1, -1.0, 0.14, M.cableRed, 0.025);
      } else {
        addBox(leg, 0.04, 0.3, 0.02, 0, -0.9, 0.15, coreMat);
      }
      addBox(leg, 0.12, 0.2, 0.05, x < 0 ? 0.12 : -0.12, -1.2, 0.2, M.scorch);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.24, 'legL');
    buildLeg(0.24, 'legR');

    addBox(g, 0.66, 0.24, 0.42, 0, 1.38, 0, M.titanDark);
    addBox(g, 0.22, 0.3, 0.06, -0.3, 1.28, 0.2, M.titanArmor).rotation.z = 0.32;
    addBox(g, 0.7, 0.07, 0.46, 0, 1.52, 0, M.titanArmor);

    const torso = new THREE.Group();
    torso.position.set(0, 1.56, 0);
    torso.rotation.x = 0.1;
    g.add(torso);
    refs.torso = torso;
    addBox(torso, 0.6, 0.3, 0.42, 0, 0.14, 0, M.titanDark);
    addBox(torso, 0.92, 0.68, 0.56, 0, 0.6, 0, M.titanArmor);
    // 碎裂胸甲：焦痕 + 翘起的装甲片 + 外露线路
    addBox(torso, 0.34, 0.5, 0.06, -0.27, 0.64, 0.29, M.titanDark).rotation.y = 0.22;
    addBox(torso, 0.3, 0.4, 0.06, 0.28, 0.66, 0.29, M.titanArmor).rotation.z = -0.24;
    addBox(torso, 0.26, 0.16, 0.05, -0.2, 0.78, 0.32, M.scorch);
    addBox(torso, 0.2, 0.2, 0.05, 0.22, 0.44, 0.32, M.scorch);
    addBox(torso, 0.26, 0.1, 0.03, 0.16, 0.52, 0.34, coreMat);
    addWire(torso, -0.3, 0.7, 0.33, -0.16, 0.36, 0.36, M.cableRed, 0.03);
    addWire(torso, -0.24, 0.62, 0.35, 0.02, 0.24, 0.38, M.cable, 0.035);
    addWire(torso, 0.2, 0.4, 0.34, 0.12, 0.08, 0.4, M.cable, 0.03);
    addWire(torso, -0.08, 0.3, 0.36, -0.2, 0.02, 0.42, M.cableRed, 0.025);
    // 胶带补丁
    addBox(torso, 0.36, 0.06, 0.02, -0.08, 0.66, 0.345, M.tape).rotation.z = -0.28;
    addBox(torso, 0.3, 0.05, 0.02, 0.18, 0.56, 0.345, M.tape).rotation.z = 0.34;
    // 核心：忽明忽暗
    addBox(torso, 0.34, 0.34, 0.1, 0, 0.6, 0.28, M.titanDark);
    const core = new THREE.Mesh(GEO.sphere, coreMat);
    core.scale.set(0.24, 0.24, 0.24);
    core.position.set(0, 0.6, 0.34);
    torso.add(core);
    const coreRing = new THREE.Mesh(GEO.ringLens, M.titanArmor);
    coreRing.scale.set(0.5, 0.5, 0.5);
    coreRing.position.set(0, 0.6, 0.34);
    torso.add(coreRing);
    refs.core = core;

    // 背包：半毁，只剩一侧推进器
    addBox(torso, 0.6, 0.52, 0.24, 0, 0.62, -0.4, M.titanDark);
    addBox(torso, 0.28, 0.2, 0.1, 0.12, 0.78, -0.55, M.scorch);
    const th = addCyl(torso, 0.1, 0.32, -0.22, 0.3, -0.5, M.titanArmor);
    th.rotation.x = 0.32;
    const jet = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0xff8a4f, transparent: true, opacity: 0.4 }));
    jet.scale.set(0.16, 0.24, 0.16);
    jet.position.set(-0.22, -0.04, -0.57);
    jet.rotation.x = Math.PI + 0.32;
    torso.add(jet);
    refs.thrusters.push(jet);
    addWire(torso, 0.24, 0.5, -0.52, 0.3, 0.14, -0.56, M.cableRed, 0.03);
    addWire(torso, 0.16, 0.4, -0.52, 0.1, 0.04, -0.6, M.cable, 0.03);

    // 脖子 + 歪斜的头
    addCyl(torso, 0.11, 0.12, 0, 0.98, 0, M.titanDark);
    const head = new THREE.Group();
    head.position.set(0.03, 1.08, 0.02);
    head.rotation.z = -0.13;
    head.rotation.x = 0.08;
    torso.add(head);
    refs.head = head;
    addBox(head, 0.56, 0.42, 0.7, 0, 0.02, 0.02, M.titanArmor);
    addBox(head, 0.6, 0.07, 0.74, 0, 0.24, 0.02, M.titanDark);
    addBox(head, 0.3, 0.1, 0.5, -0.22, 0.3, 0, M.scorch).rotation.z = 0.2;
    addBox(head, 0.58, 0.08, 0.72, 0, -0.2, 0.02, M.titanDark);
    addCyl(head, 0.18, 0.24, 0, 0.02, 0.42, M.titanDark, Math.PI / 2);
    addCyl(head, 0.145, 0.03, 0, 0.02, 0.55, eyeMat, Math.PI / 2);
    const hr = new THREE.Mesh(GEO.ringLens, M.titanArmor);
    hr.scale.set(0.36, 0.36, 0.36);
    hr.position.set(0, 0.02, 0.545);
    head.add(hr);
    // 镜头裂纹
    addBox(head, 0.03, 0.3, 0.02, 0.02, 0.02, 0.565, M.scorch).rotation.z = 0.5;
    addBox(head, 0.03, 0.2, 0.02, -0.04, 0.02, 0.565, M.scorch).rotation.z = -0.9;
    addCyl(head, 0.06, 0.12, 0.24, 0.12, 0.36, M.titanDark, Math.PI / 2);
    addCyl(head, 0.042, 0.03, 0.24, 0.12, 0.43, coreMat, Math.PI / 2);
    // 断掉的副镜头
    addCyl(head, 0.05, 0.06, -0.24, 0.12, 0.38, M.titanDark, Math.PI / 2);
    addWire(head, -0.22, 0.1, 0.4, -0.26, -0.06, 0.46, M.cable, 0.02);
    // 弯掉的天线
    const ant = new THREE.Group();
    ant.position.set(-0.2, 0.26, -0.2);
    ant.rotation.z = 0.85;
    addCyl(ant, 0.014, 0.3, 0, 0.15, 0, M.titanArmor);
    addBox(ant, 0.1, 0.1, 0.1, 0, 0.3, 0, coreMat);
    head.add(ant);
    addCyl(head, 0.014, 0.16, 0.2, 0.34, -0.2, M.titanArmor).rotation.z = -0.2;

    // 手臂：左臂垂落，右臂炮管断裂冒电
    function buildArm(x, key, broken) {
      const arm = new THREE.Group();
      arm.position.set(x, 0.84, 0);
      addBox(arm, 0.26, 0.46, 0.28, 0, -0.24, 0, M.titanDark);
      addBox(arm, 0.3, 0.16, 0.32, 0, -0.5, 0, M.titanArmor);
      addBox(arm, 0.3, 0.46, 0.32, 0, -0.78, 0, M.titanArmor);
      addBox(arm, 0.2, 0.18, 0.24, 0, -1.08, 0.01, M.titanDark);
      if (broken) {
        addBox(arm, 0.22, 0.14, 0.06, 0.02, -0.72, 0.17, M.scorch).rotation.z = 0.3;
        addWire(arm, 0.08, -0.9, 0.18, 0.18, -1.16, 0.2, M.cableRed, 0.03);
        addWire(arm, -0.04, -0.95, 0.18, -0.14, -1.24, 0.16, M.cable, 0.028);
        // 断炮口
        addCyl(arm, 0.1, 0.22, 0, -0.78, 0.3, M.titanDark, Math.PI / 2);
        const spark = new THREE.Object3D();
        spark.position.set(0, -0.78, 0.46);
        arm.add(spark);
        refs.sparks.push(spark);
      }
      if (!broken) {
        // 只剩半块肩甲
        addBox(arm, 0.4, 0.18, 0.5, 0.02, 0.1, 0, M.titanArmor).rotation.z = -0.25;
        addCone(arm, 0.05, 0.18, 0.14, 0.24, -0.1, M.titanArmor);
      } else {
        addBox(arm, 0.42, 0.16, 0.5, 0.04, 0.04, 0, M.titanDark).rotation.z = 0.32;
        addBox(arm, 0.1, 0.1, 0.2, 0.16, 0.18, 0.1, coreMat);
      }
      g.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.66, 'armL', false);
    buildArm(0.66, 'armR', true);
    refs.armL.rotation.z = 0.2;

    // 总体焦黑、疲惫
    g.scale.setScalar(2.0);
    g.userData.refs = refs;
    g.userData.kind = 'titanDamaged';
    return g;
  }

  /* ==================== 反寄生战车 3D 模型（黑色四轮装甲车 + 青蓝发光环激光炮塔） ==================== */
  function createAntiParasiteChariot() {
    const g = new THREE.Group();
    const refs = { chariotWheels: [] };
    const armor = new THREE.MeshStandardMaterial({ color: 0x171d26, roughness: 0.45, metalness: 0.82 });
    const armorDark = new THREE.MeshStandardMaterial({ color: 0x0a0e14, roughness: 0.58, metalness: 0.76 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x354254, roughness: 0.36, metalness: 0.88 });
    const plate = new THREE.MeshStandardMaterial({ color: 0xb9c4d1, roughness: 0.38, metalness: 0.62 });
    const tire = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.92, metalness: 0.12 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x0a2c3d, emissive: 0x35d9ff, emissiveIntensity: 2.5, roughness: 0.18 });
    const bulletTipMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.95 });

    // ---- 车体底盘 ----
    addBox(g, 2.2, 0.46, 3.45, 0, 0.72, 0, armorDark);
    addBox(g, 2.45, 0.62, 3.55, 0, 0.98, 0, armor);
    addBox(g, 1.9, 0.16, 2.9, 0, 1.32, -0.12, armorDark);
    // 侧面白色装甲板 + 青色能量条
    [-1.25, 1.25].forEach((sx) => {
      addBox(g, 0.1, 0.34, 1.25, sx, 1.04, 0.12, plate);
      addBox(g, 0.12, 0.07, 1.9, sx, 0.8, 0, glowMat);
      addBox(g, 0.09, 0.2, 0.28, sx, 1.27, 0.75, plate);
    });
    // 车头斜甲 + 撞角
    const glacis = addBox(g, 2.46, 0.18, 1.15, 0, 1.23, 1.67, armor);
    glacis.rotation.x = 0.38;
    const frontPlate = addBox(g, 1.2, 0.12, 0.62, 0, 1.37, 1.66, plate);
    frontPlate.rotation.x = 0.38;
    addBox(g, 2.55, 0.26, 0.2, 0, 0.62, 1.96, armorDark);
    addBox(g, 0.26, 0.46, 0.26, -1.0, 0.72, 2.02, edge);
    addBox(g, 0.26, 0.46, 0.26, 1.0, 0.72, 2.02, edge);
    // 前大灯（青蓝）
    addBox(g, 0.34, 0.13, 0.08, -0.74, 1.0, 1.84, glowMat);
    addBox(g, 0.34, 0.13, 0.08, 0.74, 1.0, 1.84, glowMat);
    // 车尾引擎舱 + 双排气 + 天线
    addBox(g, 2.05, 0.5, 0.8, 0, 1.3, -1.48, armorDark);
    addBox(g, 1.5, 0.12, 0.62, 0, 1.6, -1.48, edge);
    [-0.68, 0.68].forEach((ex) => {
      addCyl(g, 0.1, 0.46, ex, 1.42, -1.96, edge, Math.PI / 2);
      addCyl(g, 0.068, 0.08, ex, 1.42, -2.2, glowMat, Math.PI / 2);
    });
    addCyl(g, 0.022, 0.78, -1.02, 2.02, -1.5, edge);
    addSphere(g, 0.07, 0.07, 0.07, -1.02, 2.44, -1.5, glowMat);
    addCyl(g, 0.02, 0.42, 1.02, 1.86, -1.5, edge);

    // ---- 四个大轮：轮毂青色发光，随移动滚动 ----
    const wheelPos = [[-1.34, 1.14], [1.34, 1.14], [-1.34, -1.14], [1.34, -1.14]];
    wheelPos.forEach(([wx, wz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.52, wz);
      g.add(pivot);
      const wheel = addCyl(pivot, 0.5, 0.46, 0, 0, 0, tire);
      wheel.rotation.z = Math.PI / 2;
      const hub = addCyl(pivot, 0.27, 0.5, 0, 0, 0, armor);
      hub.rotation.z = Math.PI / 2;
      const hubGlow = addCyl(pivot, 0.17, 0.53, 0, 0, 0, glowMat);
      hubGlow.rotation.z = Math.PI / 2;
      // 胎纹块，滚动时肉眼可见
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2;
        const tread = addBox(pivot, 0.5, 0.11, 0.16, 0, Math.sin(a) * 0.5, Math.cos(a) * 0.5, armorDark);
        tread.rotation.x = -a;
      }
      // 轮眉
      addBox(g, 0.72, 0.1, 1.24, wx > 0 ? 1.3 : -1.3, 1.12, wz, armorDark);
      refs.chariotWheels.push(pivot);
    });

    // ---- 顶部激光炮塔（青蓝发光环 + 主激光炮 + 双联子弹机炮） ----
    const turret = new THREE.Group();
    turret.position.set(0, 1.38, 0.06);
    g.add(turret);
    refs.turret = turret;
    refs.turretBaseZ = 0.06;
    addCyl(turret, 0.72, 0.22, 0, 0.11, 0, armorDark);
    addCyl(turret, 0.58, 0.26, 0, 0.28, -0.05, armor);
    // 青蓝色发光环（反寄生标志）
    const ringA = new THREE.Mesh(GEO.ringLens, ringMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.scale.set(1.36, 1.36, 0.7);
    ringA.position.set(0, 0.36, 0.02);
    turret.add(ringA);
    refs.laserRing = ringA;
    refs.laserRingMat = ringMat;
    const ringB = new THREE.Mesh(GEO.torus, new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.85 }));
    ringB.rotation.x = Math.PI / 2;
    ringB.scale.set(0.98, 0.98, 0.7);
    ringB.position.set(0, 0.37, 0.02);
    turret.add(ringB);
    // 炮塔侧甲
    [-0.5, 0.5].forEach((sx) => {
      addBox(turret, 0.26, 0.42, 1.15, sx, 0.5, 0.2, armor);
      addBox(turret, 0.1, 0.2, 0.72, sx * 1.42, 0.58, 0.22, plate);
    });
    addBox(turret, 0.62, 0.12, 0.86, 0, 0.7, 0.12, plate);
    // 主激光炮管（正面 +z）
    addCyl(turret, 0.17, 1.46, 0, 0.48, 0.56, armorDark, Math.PI / 2);
    addCyl(turret, 0.22, 0.16, 0, 0.48, 1.32, edge, Math.PI / 2);
    const muzzleGlow = addCyl(turret, 0.13, 0.08, 0, 0.48, 1.42, glowMat, Math.PI / 2);
    refs.muzzleGlow = muzzleGlow;
    const barrelRing = new THREE.Mesh(GEO.torus, ringMat);
    barrelRing.position.set(0, 0.48, 0.96);
    barrelRing.scale.set(1.02, 1.02, 0.7);
    turret.add(barrelRing);
    refs.barrelRing = barrelRing;
    // 炮塔顶部传感器镜头
    addBox(turret, 0.26, 0.18, 0.24, 0, 0.84, 0.5, armorDark);
    addCyl(turret, 0.075, 0.06, 0, 0.84, 0.64, glowMat, Math.PI / 2);
    // 双联子弹机炮（普攻）
    [-0.42, 0.42].forEach((bx) => {
      addBox(turret, 0.22, 0.22, 0.72, bx, 0.44, 0.42, armorDark);
      addCyl(turret, 0.07, 0.92, bx, 0.46, 1.02, edge, Math.PI / 2);
      addCyl(turret, 0.048, 0.06, bx, 0.46, 1.49, bulletTipMat, Math.PI / 2);
    });
    addBox(turret, 0.18, 0.08, 0.5, 0, 0.64, -0.52, armorDark);

    g.scale.setScalar(1.02);
    g.userData.refs = refs;
    g.userData.kind = 'chariot';
    return g;
  }

  /* ==================== 角色预览渲染器 ==================== */
  /* ==================== 泰坦监控人1.0 / 原型机1号 模型 ==================== */
  function fitModelHeight(g, target) {
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const h = Math.max(0.001, box.max.y - box.min.y);
    const s = target / h;
    g.scale.multiplyScalar(s);
    g.updateMatrixWorld(true);
    return s;
  }

  function modelCoreHeight(g, core) {
    g.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    if (core) core.getWorldPosition(v);
    return v.y;
  }

  /** 泰坦监控人1.0：黑风衣装甲 + 蓝色能量核心 + 背部喷气背包 + 肩部监控头 + 防暴盾牌（身高 4m） */
  function createTitan10() {
    const g = new THREE.Group();
    const refs = { titan10: true, jetFlames: [] };
    const coat = new THREE.MeshStandardMaterial({ color: 0x12161e, roughness: 0.78, metalness: 0.28 });
    const armor = new THREE.MeshStandardMaterial({ color: 0x2b323e, roughness: 0.42, metalness: 0.78 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x6d7887, roughness: 0.34, metalness: 0.88 });
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.55, metalness: 0.55 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x0b3b48, emissive: 0x4fe3ff, emissiveIntensity: 2.3, roughness: 0.16 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x06202b, emissive: 0x5fe8ff, emissiveIntensity: 2.1, roughness: 0.12 });
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.38, metalness: 0.82 });
    const shieldGlow = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.9 });
    refs.coreMat = coreMat;
    refs.lensMat = lensMat;

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.34, 0);
      addBox(leg, 0.32, 0.58, 0.36, 0, -0.3, 0, armor);
      addBox(leg, 0.36, 0.2, 0.4, 0, -0.6, 0.03, steel);
      addBox(leg, 0.27, 0.54, 0.31, 0, -0.9, 0, coat);
      addBox(leg, 0.05, 0.34, 0.03, 0, -0.9, 0.17, coreMat);
      addBox(leg, 0.37, 0.17, 0.55, 0, -1.23, 0.09, black);
      addBox(leg, 0.39, 0.05, 0.57, 0, -1.31, 0.09, steel);
      addBox(leg, 0.09, 0.32, 0.4, x < 0 ? -0.18 : 0.18, -0.32, 0, steel);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.26, 'legL');
    buildLeg(0.26, 'legR');

    addBox(g, 0.7, 0.25, 0.44, 0, 1.38, 0, black);
    addBox(g, 0.24, 0.32, 0.07, -0.31, 1.28, 0.21, coat).rotation.z = 0.2;
    addBox(g, 0.24, 0.32, 0.07, 0.31, 1.28, 0.21, coat).rotation.z = -0.2;
    addBox(g, 0.74, 0.07, 0.48, 0, 1.52, 0, steel);

    const torso = new THREE.Group();
    torso.position.set(0, 1.56, 0);
    g.add(torso);
    refs.torso = torso;

    // 躯干重甲
    addBox(torso, 0.64, 0.32, 0.44, 0, 0.14, 0, black);
    addBox(torso, 0.96, 0.7, 0.58, 0, 0.6, 0, armor);
    addBox(torso, 0.36, 0.52, 0.065, -0.28, 0.64, 0.3, coat).rotation.y = 0.12;
    addBox(torso, 0.36, 0.52, 0.065, 0.28, 0.64, 0.3, coat).rotation.y = -0.12;
    addBox(torso, 0.98, 0.08, 0.6, 0, 0.92, 0, steel);
    addBox(torso, 0.64, 0.08, 0.6, 0, 0.3, 0, black);
    // 黑色风衣下摆（后摆 + 两侧摆）
    addBox(torso, 0.86, 0.92, 0.1, 0, -0.42, -0.27, coat);
    addBox(torso, 0.22, 0.82, 0.36, -0.47, -0.34, -0.04, coat).rotation.z = -0.08;
    addBox(torso, 0.22, 0.82, 0.36, 0.47, -0.34, -0.04, coat).rotation.z = 0.08;

    // 蓝色能量核心
    const core = new THREE.Mesh(GEO.sphere, coreMat);
    core.scale.set(0.3, 0.3, 0.3);
    core.position.set(0, 0.62, 0.33);
    torso.add(core);
    const coreRing = new THREE.Mesh(GEO.ringLens, steel);
    coreRing.scale.set(0.56, 0.56, 0.56);
    coreRing.position.set(0, 0.62, 0.34);
    torso.add(coreRing);
    const coreRing2 = new THREE.Mesh(GEO.ringLens, coreMat);
    coreRing2.scale.set(0.7, 0.7, 0.35);
    coreRing2.position.set(0, 0.62, 0.32);
    torso.add(coreRing2);
    refs.core = core;

    // 背包 + 喷气推进器
    addBox(torso, 0.68, 0.6, 0.28, 0, 0.64, -0.42, black);
    addBox(torso, 0.44, 0.2, 0.12, 0, 0.82, -0.58, steel);
    [-0.24, 0.24].forEach((tx) => {
      const th = addCyl(torso, 0.11, 0.36, tx, 0.3, -0.54, armor);
      th.rotation.x = 0.2;
      addCyl(torso, 0.085, 0.09, tx, 0.11, -0.57, steel).rotation.x = 0.2;
      const jet = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0x69eaff, transparent: true, opacity: 0.72 }));
      jet.scale.set(0.23, 0.44, 0.23);
      jet.position.set(tx, -0.03, -0.58);
      jet.rotation.x = Math.PI + 0.2;
      torso.add(jet);
      refs.jetFlames.push(jet);
    });

    // 头：大型监控镜头 + 两侧监控头
    addCyl(torso, 0.12, 0.14, 0, 1.0, 0, black);
    const head = new THREE.Group();
    head.position.set(0, 1.1, 0.03);
    torso.add(head);
    refs.head = head;
    addBox(head, 0.62, 0.46, 0.74, 0, 0.02, 0.02, armor);
    addBox(head, 0.66, 0.08, 0.78, 0, 0.27, 0.02, coat);
    addBox(head, 0.64, 0.09, 0.76, 0, -0.22, 0.02, black);
    addCyl(head, 0.2, 0.26, 0, 0.02, 0.44, black, Math.PI / 2);
    addCyl(head, 0.16, 0.035, 0, 0.02, 0.58, lensMat, Math.PI / 2);
    const hr = new THREE.Mesh(GEO.ringLens, steel);
    hr.scale.set(0.42, 0.42, 0.42);
    hr.position.set(0, 0.02, 0.575);
    head.add(hr);
    addBox(head, 0.26, 0.055, 0.04, 0, -0.14, 0.4, coreMat);
    // 肩部监控头副炮
    [-1, 1].forEach((sx) => {
      const cam = new THREE.Group();
      cam.position.set(sx * 0.46, 0.5, -0.02);
      head.add(cam);
      addBox(cam, 0.26, 0.22, 0.36, 0, 0, 0, black);
      addCyl(cam, 0.075, 0.16, 0, 0, 0.18, steel, Math.PI / 2);
      addCyl(cam, 0.055, 0.035, 0, 0, 0.27, lensMat, Math.PI / 2);
    });
    addCyl(head, 0.018, 0.36, -0.22, 0.47, -0.22, steel);
    addCyl(head, 0.018, 0.28, 0.22, 0.42, -0.22, steel);
    addBox(head, 0.14, 0.14, 0.14, -0.22, 0.66, -0.22, lensMat);
    addBox(head, 0.12, 0.12, 0.12, 0.22, 0.58, -0.22, coreMat);

    function buildArm(x, key) {
      const arm = new THREE.Group();
      arm.position.set(x, 0.84, 0);
      addBox(arm, 0.28, 0.48, 0.3, 0, -0.25, 0, armor);
      addBox(arm, 0.32, 0.17, 0.34, 0, -0.52, 0, steel);
      addBox(arm, 0.32, 0.46, 0.34, 0, -0.8, 0, coat);
      addBox(arm, 0.065, 0.36, 0.03, 0, -0.8, 0.185, coreMat);
      addBox(arm, 0.28, 0.22, 0.3, 0, -1.12, 0.01, steel);
      // 肩甲
      const pad = new THREE.Group();
      pad.position.set(x < 0 ? -0.1 : 0.1, 0.17, 0);
      addBox(pad, 0.48, 0.24, 0.58, 0, 0.02, 0, steel);
      addBox(pad, 0.52, 0.2, 0.62, 0, -0.15, 0, armor);
      addBox(pad, 0.44, 0.06, 0.54, 0, 0.17, 0, coreMat);
      addBox(pad, 0.055, 0.16, 0.32, x < 0 ? -0.23 : 0.23, 0.06, 0, shieldGlow);
      arm.add(pad);
      torso.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.68, 'armL');
    buildArm(0.68, 'armR');

    // 左臂防暴盾牌（形态 1 可见；形态 2 隐藏）
    const shield = new THREE.Group();
    shield.position.set(-0.08, -0.68, 0.42);
    refs.armL.add(shield);
    refs.shield = shield;
    const sb = addBox(shield, 1.18, 1.62, 0.14, 0, 0, 0, shieldMat);
    addBox(shield, 1.28, 0.14, 0.2, 0, 0.64, 0.02, steel);
    addBox(shield, 1.28, 0.14, 0.2, 0, -0.64, 0.02, steel);
    addBox(shield, 0.12, 1.3, 0.18, -0.52, 0, 0.02, steel);
    addBox(shield, 0.12, 1.3, 0.18, 0.52, 0, 0.02, steel);
    addBox(shield, 0.86, 0.07, 0.04, 0, 0.42, 0.085, shieldGlow);
    addBox(shield, 0.86, 0.07, 0.04, 0, -0.42, 0.085, shieldGlow);
    addBox(shield, 0.07, 0.78, 0.04, 0, 0, 0.085, shieldGlow);
    const shieldCore = new THREE.Mesh(GEO.ringLens, shieldGlow);
    shieldCore.scale.set(0.5, 0.5, 0.3);
    shieldCore.position.set(0, 0, 0.09);
    shieldCore.rotation.x = Math.PI / 2;
    shield.add(shieldCore);
    sb.castShadow = false;

    fitModelHeight(g, 4.0);
    refs.coreHeight = modelCoreHeight(g, core);
    g.userData.refs = refs;
    g.userData.kind = 'titan10';
    return g;
  }

  /** 泰坦监控人1.0全胜：泰坦1.0 强化形态（身高 4.7m）+ 右臂手炮 + 背部双翼推进器 */
  function createTitan10Victory() {
    const g = createTitan10();
    const refs = g.userData.refs;
    refs.titan10v = true;
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0c14b, roughness: 0.3, metalness: 0.92 });
    const goldGlow = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95 });
    const armorV = new THREE.MeshStandardMaterial({ color: 0x333b49, roughness: 0.38, metalness: 0.82 });
    const steelV = new THREE.MeshStandardMaterial({ color: 0x8d98a8, roughness: 0.3, metalness: 0.9 });
    const darkV = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.55, metalness: 0.55 });

    // 右臂手炮（炮管 + 炮口环 + 供能管）
    const armR = refs.armR;
    if (armR) {
      const cannon = new THREE.Group();
      cannon.position.set(0, -0.95, 0.02);
      armR.add(cannon);
      addBox(cannon, 0.4, 0.46, 0.42, 0, 0.1, 0.02, armorV);
      addBox(cannon, 0.44, 0.1, 0.46, 0, 0.3, 0.02, gold);
      addCyl(cannon, 0.15, 0.86, 0, 0.02, 0.42, steelV, Math.PI / 2);
      addCyl(cannon, 0.19, 0.14, 0, 0.02, 0.78, darkV, Math.PI / 2);
      addCyl(cannon, 0.17, 0.07, 0, 0.02, 0.86, goldGlow, Math.PI / 2);
      addBox(cannon, 0.1, 0.1, 0.5, -0.16, 0.02, 0.2, goldGlow);
      addBox(cannon, 0.1, 0.1, 0.5, 0.16, 0.02, 0.2, goldGlow);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.02, 0.92);
      cannon.add(muzzle);
      refs.cannonMuzzle = muzzle;
      refs.cannonArm = cannon;
    }
    // 左肩加装小型炮塔护甲 + 金色饰条（全胜识别特征）
    if (refs.torso) {
      addBox(refs.torso, 1.02, 0.09, 0.62, 0, 0.99, 0, gold);
      addBox(refs.torso, 0.26, 0.24, 0.26, -0.52, 0.86, 0.1, armorV);
      addBox(refs.torso, 0.2, 0.06, 0.2, -0.52, 0.99, 0.1, goldGlow);
    }
    // 背部双翼推进器
    [-1, 1].forEach((sx) => {
      const wing = new THREE.Group();
      wing.position.set(sx * 0.34, 0.72, -0.5);
      wing.rotation.z = sx * -0.34;
      wing.rotation.y = sx * 0.5;
      refs.torso.add(wing);
      addBox(wing, 0.14, 0.7, 0.9, 0, 0.1, -0.18, armorV);
      addBox(wing, 0.1, 0.16, 0.86, 0, 0.44, -0.18, gold);
      addBox(wing, 0.06, 0.44, 0.06, 0, 0.12, -0.6, goldGlow);
      const nozzle = addCyl(wing, 0.1, 0.3, 0, -0.3, -0.3, steelV);
      nozzle.rotation.x = 0.16;
      const flame = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.8 }));
      flame.scale.set(0.22, 0.5, 0.22);
      flame.position.set(0, -0.52, -0.3);
      flame.rotation.x = Math.PI + 0.16;
      flame.visible = false;
      wing.add(flame);
      refs.jetFlames.push(flame);
    });
    if (refs.head) {
      addBox(refs.head, 0.3, 0.06, 0.06, 0, 0.26, 0.39, goldGlow);
    }

    fitModelHeight(g, 4.7);
    g.updateMatrixWorld(true);
    if (refs.core) refs.coreHeight = modelCoreHeight(g, refs.core);
    refs.jetFlames.forEach((f) => { f.visible = false; });
    g.userData.kind = 'titan10v';
    return g;
  }

  /** 泰坦监控人3.0「王者归来」：全新建制装甲（≠战损）——重力枪 + 改进型轨道炮 + 双肩机炮 + 特斯拉线圈（身高 5.4m） */
  function createTitan10King() {
    const g = createTitan10();            // 干净骨架（可动结构沿用 1.0）
    const refs = g.userData.refs;
    refs.titan10k = true;
    if (refs.shield) { refs.shield.visible = false; refs.hasShield = false; }

    const armor = new THREE.MeshStandardMaterial({ color: 0x55647f, roughness: 0.3, metalness: 0.82 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xa9bacd, roughness: 0.26, metalness: 0.92 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xf3c95c, roughness: 0.25, metalness: 0.98, emissive: 0x2a1c00, emissiveIntensity: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.45, metalness: 0.7 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x6ff0ff, transparent: true, opacity: 0.95 });
    const glowSoft = new THREE.MeshBasicMaterial({ color: 0x35c8ff, transparent: true, opacity: 0.5 });

    const torso = refs.torso;
    const head = refs.head;

    if (torso) {
      // 旧核心外环收起，换全新 3.0 核心护罩
      torso.children.forEach((c) => {
        if (c.isMesh && c.geometry === GEO.ringLens && Math.abs(c.position.y - 0.62) < 0.06) c.visible = false;
      });
      // 3.0 核心护口：小而精，不做大盘面
      addBox(torso, 0.5, 0.4, 0.1, 0, 0.62, 0.3, dark);
      const oring = new THREE.Mesh(GEO.torus, trim);
      oring.rotation.x = Math.PI / 2;
      oring.scale.set(0.075, 0.075, 0.075);
      oring.position.set(0, 0.62, 0.35);
      torso.add(oring);

      // V 形亮钢胸甲
      addBox(torso, 0.3, 0.68, 0.1, -0.27, 0.66, 0.29, steel).rotation.z = 0.28;
      addBox(torso, 0.3, 0.68, 0.1, 0.27, 0.66, 0.29, steel).rotation.z = -0.28;
      addBox(torso, 0.98, 0.1, 0.62, 0, 0.97, 0, trim);
      addBox(torso, 0.14, 0.46, 0.08, 0, 0.62, 0.31, dark);
      // 腰部裙甲三片
      [-0.42, 0, 0.42].forEach((x, i) => {
        const sk = addBox(torso, 0.34, 0.32, 0.12, x, -0.22, i === 1 ? 0.3 : 0.26, armor);
        sk.rotation.x = 0.12;
      });
    }

    // 双肩：宽肩甲 + 三管机炮
    refs.miniMuzzles = [];
    if (torso) {
      [-1, 1].forEach((sx) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(sx * 0.6, 1.0, 0);
        torso.add(shoulder);
        addBox(shoulder, 0.5, 0.3, 0.66, 0, 0, 0, armor);
        addBox(shoulder, 0.54, 0.1, 0.7, 0, 0.18, 0, steel);
        addBox(shoulder, 0.12, 0.26, 0.5, sx * 0.26, -0.14, 0, trim);
        const gun = new THREE.Group();
        gun.position.set(0, -0.06, 0.3);
        shoulder.add(gun);
        addBox(gun, 0.3, 0.24, 0.3, 0, 0, 0.06, dark);
        [-0.09, 0, 0.09].forEach((bx) => addCyl(gun, 0.045, 0.5, bx, 0, 0.46, steel, Math.PI / 2));
        addBox(gun, 0.32, 0.05, 0.06, 0, 0.07, 0.68, glow);
        const mz = new THREE.Object3D();
        mz.position.set(0, 0, 0.73);
        gun.add(mz);
        refs.miniMuzzles.push(mz);
      });

      // 背部特斯拉线圈
      [-1, 1].forEach((sx) => {
        const coil = new THREE.Group();
        coil.position.set(sx * 0.26, 0.52, -0.44);
        torso.add(coil);
        addCyl(coil, 0.07, 0.7, 0, 0.35, 0, steel);
        addCyl(coil, 0.11, 0.1, 0, 0.71, 0, trim);
        [0.1, 0.3, 0.5].forEach((y) => {
          const r = new THREE.Mesh(GEO.torus, glowSoft);
          r.rotation.x = Math.PI / 2;
          r.scale.set(0.075, 0.075, 0.075);
          r.position.set(0, y, 0);
          coil.add(r);
        });
        addBox(coil, 0.24, 0.34, 0.2, 0, -0.1, 0.03, armor);
      });
    }

    // 右臂：重力枪（粗炮筒 + 三道蓝环 + 吸能口）
    if (refs.armR) {
      addBox(refs.armR, 0.4, 0.5, 0.42, 0, -0.86, 0, armor);
      const grav = new THREE.Group();
      grav.position.set(0, -1.22, 0.02);
      refs.armR.add(grav);
      addBox(grav, 0.44, 0.44, 0.44, 0, 0.02, 0.05, armor);
      addBox(grav, 0.48, 0.1, 0.48, 0, 0.26, 0.05, trim);
      addCyl(grav, 0.2, 1.0, 0, 0.02, 0.55, steel, Math.PI / 2);
      addCyl(grav, 0.23, 0.12, 0, 0.02, 0.16, dark, Math.PI / 2);
      addCyl(grav, 0.23, 0.12, 0, 0.02, 0.94, dark, Math.PI / 2);
      [0.24, 0.55, 0.86].forEach((z, i) => {
        const r = new THREE.Mesh(GEO.torus, i === 1 ? glow : glowSoft);
        r.rotation.x = Math.PI / 2;
        r.scale.set(0.16, 0.16, 0.16);
        r.position.set(0, 0.02, z);
        grav.add(r);
      });
      const mouth = new THREE.Mesh(GEO.torus, glow);
      mouth.rotation.x = Math.PI / 2;
      mouth.scale.set(0.13, 0.13, 0.13);
      mouth.position.set(0, 0.02, 1.0);
      grav.add(mouth);
      const mz = new THREE.Object3D();
      mz.position.set(0, 0.02, 1.06);
      grav.add(mz);
      refs.gravMuzzle = mz;
    }

    // 左臂：改进型轨道炮（双导轨 + 能量环）
    if (refs.armL) {
      addBox(refs.armL, 0.4, 0.5, 0.42, 0, -0.86, 0, armor);
      const rail = new THREE.Group();
      rail.position.set(0, -1.22, 0.02);
      refs.armL.add(rail);
      addBox(rail, 0.44, 0.42, 0.46, 0, 0.02, 0.05, armor);
      addBox(rail, 0.48, 0.1, 0.5, 0, 0.24, 0.05, trim);
      [-0.17, 0.17].forEach((x) => {
        addBox(rail, 0.09, 0.14, 1.5, x, 0.02, 0.75, steel);
        addBox(rail, 0.045, 0.05, 1.36, x, 0.02, 0.78, glow);
      });
      addBox(rail, 0.3, 0.1, 1.2, 0, -0.1, 0.7, dark);
      [0.35, 0.75, 1.15].forEach((z, i) => {
        const r = new THREE.Mesh(GEO.torus, i % 2 ? glowSoft : glow);
        r.rotation.x = Math.PI / 2;
        r.scale.set(0.11, 0.11, 0.11);
        r.position.set(0, 0.02, z);
        rail.add(r);
      });
      const rz = new THREE.Object3D();
      rz.position.set(0, 0.02, 1.52);
      rail.add(rz);
      refs.railMuzzle = rz;
    }

    if (refs.core && refs.core.material) {
      refs.core.material.color.setHex(0x06222e);
      refs.core.material.emissive.setHex(0x4fe3ff);
      refs.core.material.emissiveIntensity = 2.4;
      refs.core.scale.set(0.36, 0.36, 0.36);
    }

    if (head) {
      addBox(head, 0.66, 0.07, 0.06, 0, 0.28, 0.38, trim);
      addBox(head, 0.5, 0.05, 0.04, 0, -0.16, 0.42, glow);
    }

    // 护腿装饰条（不重复包裹原有腿型）
    ['legL', 'legR'].forEach((k) => {
      const leg = refs[k];
      if (!leg) return;
      addBox(leg, 0.3, 0.1, 0.34, 0, -0.34, 0, trim);
      addBox(leg, 0.28, 0.08, 0.32, 0, -0.7, 0.02, steel);
    });

    fitModelHeight(g, 5.4);
    g.updateMatrixWorld(true);
    if (refs.core) refs.coreHeight = modelCoreHeight(g, refs.core);
    refs.jetFlames.forEach((f) => { f.visible = false; });
    g.userData.kind = 'titan10k';
    return g;
  }

  /** 帝国玩家：普通马桶人（唯一兵种，无进化） */
  function createToiletPlayer() {
    const g = createToilet();
    g.userData.kind = 'toiletPlayer';
    return g;
  }

  /** 原型机1号：轻量白灰装甲 + 胸口核心 + 喷气飞行背包（身高 3.2m，弱于泰坦监控人1.0） */
  function createProto1() {
    const g = new THREE.Group();
    const refs = { proto1: true, jetFlames: [] };
    const plate = new THREE.MeshStandardMaterial({ color: 0xd4dde6, roughness: 0.34, metalness: 0.52 });
    const gray = new THREE.MeshStandardMaterial({ color: 0x7f8b9b, roughness: 0.45, metalness: 0.68 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x202731, roughness: 0.55, metalness: 0.6 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x0b3b48, emissive: 0x4fe3ff, emissiveIntensity: 2.2, roughness: 0.16 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x06202b, emissive: 0x5fe8ff, emissiveIntensity: 2.0, roughness: 0.12 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.95 });
    refs.coreMat = coreMat;
    refs.lensMat = lensMat;

    function buildLeg(x, key) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.3, 0);
      addBox(leg, 0.26, 0.56, 0.3, 0, -0.3, 0, plate);
      addBox(leg, 0.3, 0.15, 0.34, 0, -0.58, 0.02, gray);
      addBox(leg, 0.23, 0.54, 0.27, 0, -0.88, 0, dark);
      addBox(leg, 0.045, 0.32, 0.025, 0, -0.88, 0.15, coreMat);
      addBox(leg, 0.32, 0.15, 0.46, 0, -1.2, 0.07, dark);
      addBox(leg, 0.34, 0.055, 0.48, 0, -1.28, 0.07, plate);
      g.add(leg);
      refs[key] = leg;
    }
    buildLeg(-0.22, 'legL');
    buildLeg(0.22, 'legR');

    addBox(g, 0.58, 0.22, 0.4, 0, 1.36, 0, dark);
    addBox(g, 0.62, 0.065, 0.44, 0, 1.49, 0, plate);

    const torso = new THREE.Group();
    torso.position.set(0, 1.54, 0);
    g.add(torso);
    refs.torso = torso;
    addBox(torso, 0.52, 0.28, 0.38, 0, 0.13, 0, dark);
    addBox(torso, 0.8, 0.66, 0.52, 0, 0.6, 0, plate);
    addBox(torso, 0.32, 0.46, 0.06, -0.24, 0.64, 0.27, gray).rotation.y = 0.1;
    addBox(torso, 0.32, 0.46, 0.06, 0.24, 0.64, 0.27, gray).rotation.y = -0.1;
    addBox(torso, 0.82, 0.075, 0.54, 0, 0.9, 0, gray);
    addBox(torso, 0.52, 0.075, 0.54, 0, 0.3, 0, dark);

    const core = new THREE.Mesh(GEO.sphere, coreMat);
    core.scale.set(0.25, 0.25, 0.25);
    core.position.set(0, 0.62, 0.3);
    torso.add(core);
    const ring = new THREE.Mesh(GEO.ringLens, gray);
    ring.scale.set(0.46, 0.46, 0.46);
    ring.position.set(0, 0.62, 0.3);
    torso.add(ring);
    refs.core = core;

    // 喷气飞行背包 + 展开翼片
    addBox(torso, 0.58, 0.54, 0.24, 0, 0.64, -0.38, dark);
    addBox(torso, 0.36, 0.18, 0.1, 0, 0.82, -0.52, plate);
    addBox(torso, 0.06, 0.52, 0.42, -0.45, 0.68, -0.38, gray).rotation.z = 0.3;
    addBox(torso, 0.06, 0.52, 0.42, 0.45, 0.68, -0.38, gray).rotation.z = -0.3;
    [-0.2, 0.2].forEach((tx) => {
      addCyl(torso, 0.095, 0.32, tx, 0.3, -0.5, gray).rotation.x = 0.2;
      addCyl(torso, 0.075, 0.08, tx, 0.13, -0.53, coreMat).rotation.x = 0.2;
      const flame = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0x7cecff, transparent: true, opacity: 0.85 }));
      flame.scale.set(0.24, 0.85, 0.24);
      flame.position.set(tx, -0.2, -0.58);
      flame.rotation.x = Math.PI + 0.24;
      flame.visible = false;
      torso.add(flame);
      refs.jetFlames.push(flame);
    });

    // 头：单监控镜头
    addCyl(torso, 0.1, 0.12, 0, 0.96, 0, dark);
    const head = new THREE.Group();
    head.position.set(0, 1.06, 0.02);
    torso.add(head);
    refs.head = head;
    addBox(head, 0.5, 0.4, 0.62, 0, 0.02, 0.02, plate);
    addBox(head, 0.54, 0.065, 0.66, 0, 0.23, 0.02, gray);
    addCyl(head, 0.165, 0.22, 0, 0.02, 0.38, dark, Math.PI / 2);
    addCyl(head, 0.13, 0.03, 0, 0.02, 0.5, lensMat, Math.PI / 2);
    const hr = new THREE.Mesh(GEO.ringLens, gray);
    hr.scale.set(0.34, 0.34, 0.34);
    hr.position.set(0, 0.02, 0.495);
    head.add(hr);
    addBox(head, 0.2, 0.045, 0.035, 0, -0.12, 0.34, glow);
    addCyl(head, 0.014, 0.28, -0.17, 0.38, -0.17, gray);
    addCyl(head, 0.014, 0.22, 0.17, 0.34, -0.17, gray);

    function buildArm(x, key) {
      const arm = new THREE.Group();
      arm.position.set(x, 0.82, 0);
      addBox(arm, 0.24, 0.44, 0.26, 0, -0.23, 0, plate);
      addBox(arm, 0.28, 0.14, 0.3, 0, -0.48, 0, gray);
      addBox(arm, 0.26, 0.44, 0.28, 0, -0.75, 0, dark);
      addBox(arm, 0.055, 0.32, 0.025, 0, -0.75, 0.155, coreMat);
      addBox(arm, 0.25, 0.2, 0.26, 0, -1.04, 0.01, plate);
      const pad = new THREE.Group();
      pad.position.set(x < 0 ? -0.08 : 0.08, 0.16, 0);
      addBox(pad, 0.4, 0.2, 0.48, 0, 0.02, 0, plate);
      addBox(pad, 0.44, 0.16, 0.52, 0, -0.13, 0, gray);
      addBox(pad, 0.05, 0.12, 0.28, x < 0 ? -0.2 : 0.2, 0.07, 0, glow);
      arm.add(pad);
      torso.add(arm);
      refs[key] = arm;
    }
    buildArm(-0.56, 'armL');
    buildArm(0.56, 'armR');

    fitModelHeight(g, 3.2);
    refs.coreHeight = modelCoreHeight(g, core);
    g.userData.refs = refs;
    g.userData.kind = 'proto1';
    return g;
  }

  const Preview = {
    inited: false,
    running: false,
    raf: 0,
    t: 0,
    start() {
      if (!this.init()) return;
      if (this.running) return;
      this.running = true;
      this.resize();
      const loop = () => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(loop);
        this.t += 0.016;
        if (this.group) this.group.rotation.y = this.t * 0.65;
        this.renderer.render(this.scene, this.camera);
      };
      loop();
    },
    stop() {
      this.running = false;
      if (this.raf) cancelAnimationFrame(this.raf);
    },
    resize() {
      if (!this.renderer) return;
      const el = this.canvas.parentElement;
      const w = Math.max(140, el.clientWidth);
      const h = Math.max(180, el.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    },
    init() {
      if (this.inited) return true;
      const canvas = $('#preview-canvas');
      if (!canvas) return false;
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
      this.camera.position.set(0, 1.6, 3.7);
      this.camera.lookAt(0, 1.02, 0);

      this.scene.add(new THREE.HemisphereLight(0xa9d8ff, 0x0a0f18, 1.1));
      const key = new THREE.DirectionalLight(0xd6efff, 1.5);
      key.position.set(2.4, 4, 3);
      this.scene.add(key);
      const rim = new THREE.PointLight(0x4fe3ff, 1.6, 14);
      rim.position.set(-2.4, 2.6, -2.2);
      this.scene.add(rim);
      const red = new THREE.PointLight(0xff4157, 0.8, 12);
      red.position.set(2.6, 1.4, -2.4);
      this.scene.add(red);

      const disc = new THREE.Mesh(GEO.cyl, new THREE.MeshStandardMaterial({ color: 0x0b1622, roughness: 0.4, metalness: 0.6 }));
      disc.scale.set(3.2, 0.12, 3.2);
      disc.position.y = -0.06;
      this.scene.add(disc);

      const ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.scale.set(1.55, 1.55, 1.55);
      ring.position.y = 0.012;
      this.scene.add(ring);
      const ring2 = ring.clone();
      ring2.scale.set(1.05, 1.05, 1.05);
      this.scene.add(ring2);

      this.role = 'cameraman';
      this.group = createCameraman(1);
      this.scene.add(this.group);
      this.inited = true;
      return true;
    },
    setRole(role) {
      if (!this.init()) return;
      const r = normalizeRole(role);
      if (this.role === r && this.group) return;
      this.role = r;
      if (this.group) this.scene.remove(this.group);
      try {
        if (r === 'speakerman') this.group = createSpeakerman(1);
        else if (r === 'titan10') {
          this.group = createTitan10();
          this.group.scale.setScalar(0.36);
          this.group.position.y = 0.28;
        } else if (r === 'proto1') {
          this.group = createProto1();
          this.group.scale.setScalar(0.36);
          this.group.position.y = 0.42;
        } else if (r === 'chariot') {
          this.group = createAntiParasiteChariot();
          this.group.scale.setScalar(0.45);
          this.group.position.y = 0.72;
        } else if (r === 'toilet') {
          this.group = createToiletPlayer();
          this.group.scale.setScalar(1.12);
          this.group.position.y = 0.05;
        } else if (r === 'titan10k') {
          this.group = createTitan10King();
          this.group.scale.setScalar(0.3);
          this.group.position.y = 0.55;
        } else this.group = createCameraman(1);
      } catch (e) {
        this.group = createCameraman(1);
      }
      this.scene.add(this.group);
    }
  };

  /* ==================== 游戏主类 ==================== */
  class Game {
    constructor() {
      this.canvas = $('#game-canvas');
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      if ('toneMapping' in this.renderer) {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
      }
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.quality = S.quality || 'high';
      this.role = normalizeRole(S.save && S.save.role);
      this.fps = 60;
      this._fpsFrames = 0;
      this._fpsTime = 0;
      this.updateFxTimer = 0;
      this.applyQuality(this.quality);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x05080f);
      this.scene.fog = new THREE.Fog(0x05080f, 26, 82);

      this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);
      this.camera.position.set(0, 4.2, 7.5);

      this.clock = new THREE.Clock();
      this.keys = {};
      this.input = { joyX: 0, joyY: 0 };
      this.pointers = new Map();
      this.joy = null;
      this.look = null;

      this.colliders = [];
      this.enemies = [];
      this.effects = [];
      this.particles = [];
      this.pool = { toilet: [], toiletM: [], toiletL: [], cameraman: [] };
      this.poolLimit = 10;

      this.player = {
        pos: new THREE.Vector3(0, 0, 0),
        yaw: Math.PI,
        targetYaw: Math.PI,
        hp: 100,
        maxHp: 100,
        stage: 0,
        branch: null,
        xp: 0,
        kills: 0,
        deaths: 0,
        speed: 4.4,
        dmg: 10,
        radius: 0.42,
        attackCd: 0,
        skillCd: 0,
        skill2Cd: 0,
        skill2CdMax: 9,
        punchT: 0,
        walkT: 0,
        hurtT: 0,
        regenT: 0,
        dead: false,
        form: 1,            // 泰坦监控人1.0：1 持盾形态 / 2 空手形态
        coreT: 0,           // 核心喷射剩余时间（3 秒）
        coreTick: 0,
        coreRange: 0,
        coreDmg: 0,
        coreHeight: 2.4,
        pounce: null,       // 泰坦飞扑状态
        flying: false,      // 原型机1号 / 泰坦1.0全胜 飞行状态
        flyT: 0,
        flyMax: 6,
        flyOffset: 0,
        flyHeight: 3.4,
        flyHold: false,     // 全胜：飞行是持续状态（不自动降落）
        altInput: 0,        // 全胜：高度调节输入 -1/0/1
        cannonCd: 0,        // 全胜：手炮冷却
        arcY: 0,
        groundForm: 1,
        lastBlockToast: 0,
        lastDodgeToast: 0,
        group: null,
        refs: null,
        knock: new THREE.Vector3()
      };

      this.camYaw = 0;
      this.camPitch = 0.3;
      this.camDist = 6.6;
      this.firstPerson = false;
      try { this.firstPerson = localStorage.getItem('sk_view_mode') === 'fp'; } catch (e) { /* ignore */ }
      this.coreFx = null;

      this.wave = 1;
      this.waveTimer = 30;
      this.spawnTimer = 1.2;
      this.time = 0;
      this.sessionTime = 0;
      this.playBase = 0;
      this.saveTimer = AUTO_SAVE;
      this.hudTimer = 0;
      this.tipTimer = 0;
      this.tipIndex = 0;

      this.running = false;
      this.paused = true;
      this.uiPaused = false;
      this.disconnected = false;
      this.evolving = false;
      this.shake = 0;
      this.attackTimer = 0;
      this.loopStarted = false;
      this.boundLoop = this.loop.bind(this);
      this.spawnedOnce = false;

      this.buildWorld();
      this.initMultiplayerScene();
      this.applyQuality(this.quality);
      this.buildPlayerModel(0);
      this.bindInput();

      window.addEventListener('resize', () => {
        this.resize();
        if (Preview.running) Preview.resize();
      });
      this.resize();

      this.updateHUD(true);
    }

    /* ---------- 世界 ---------- */
    buildWorld() {
      const scene = this.scene;

      scene.add(new THREE.HemisphereLight(0x9fc7ff, 0x0a0e16, 0.9));
      const dir = new THREE.DirectionalLight(0xbcd8ff, 1.15);
      dir.position.set(-16, 24, 12);
      dir.castShadow = true;
      dir.shadow.mapSize.set(1024, 1024);
      dir.shadow.camera.left = -22;
      dir.shadow.camera.right = 22;
      dir.shadow.camera.top = 22;
      dir.shadow.camera.bottom = -22;
      dir.shadow.camera.near = 1;
      dir.shadow.camera.far = 80;
      dir.shadow.bias = -0.0008;
      scene.add(dir);
      scene.add(dir.target);
      this.sun = dir;

      const red = new THREE.PointLight(0xff2f45, 0.7, 50);
      red.position.set(-12, 8, -16);
      scene.add(red);
      const cyan = new THREE.PointLight(0x4fe3ff, 0.5, 40);
      cyan.position.set(12, 5, 10);
      scene.add(cyan);

      const groundMat = new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.93, metalness: 0.15 });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const grid = new THREE.GridHelper(140, 70, 0x1c5a6c, 0x102732);
      grid.position.y = 0.012;
      grid.material.transparent = true;
      grid.material.opacity = 0.55;
      scene.add(grid);

      // 基地
      const pad = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.MeshBasicMaterial({ color: 0x0b2b3a, transparent: true, opacity: 0.55 }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.016;
      scene.add(pad);
      const baseRing = new THREE.Mesh(new THREE.RingGeometry(6.4, 7, 64), new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.y = 0.025;
      scene.add(baseRing);
      this.baseRing = baseRing;

      const baseRing2 = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.2, 48), new THREE.MeshBasicMaterial({ color: 0x2b7f95, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      baseRing2.rotation.x = -Math.PI / 2;
      baseRing2.position.y = 0.022;
      scene.add(baseRing2);

      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 4.8, 9, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false })
      );
      cone.position.y = 4.5;
      scene.add(cone);

      const label = makeTextSprite('监控基地 // CAM BASE');
      label.position.set(0, 5.8, 0);
      scene.add(label);

      // 边界
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0x2a7f96, transparent: true, opacity: 0.28 });
      const edges = [
        [0, 0.15, -ARENA, 80, 0.3, 0.25],
        [0, 0.15, ARENA, 80, 0.3, 0.25],
        [-ARENA, 0.15, 0, 0.25, 0.3, 80],
        [ARENA, 0.15, 0, 0.25, 0.3, 80]
      ];
      edges.forEach((e) => {
        const m = new THREE.Mesh(GEO.box, edgeMat);
        m.scale.set(e[3], e[4], e[5]);
        m.position.set(e[0], e[1], e[2]);
        scene.add(m);
      });

      // 星空
      const starPositions = new Float32Array(600 * 3);
      for (let i = 0; i < 600; i++) {
        starPositions[i * 3] = (Math.random() - 0.5) * 220;
        starPositions[i * 3 + 1] = 20 + Math.random() * 70;
        starPositions[i * 3 + 2] = (Math.random() - 0.5) * 220;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        color: 0x9fc4ff, size: 0.55, transparent: true, opacity: 0.7, sizeAttenuation: true, fog: false
      }));
      scene.add(stars);

      // 月亮
      const moon = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xdcecff, fog: false }));
      moon.position.set(-48, 58, -95);
      scene.add(moon);
      const moonGlow = new THREE.Mesh(new THREE.SphereGeometry(8.4, 20, 14), new THREE.MeshBasicMaterial({ color: 0x4e8bb5, transparent: true, opacity: 0.16, fog: false }));
      moonGlow.position.copy(moon.position);
      scene.add(moonGlow);

      // 建筑
      const rng = mulberry32(20261212);
      const buildingMats = [0x0a1220, 0x0c1524, 0x0e1929, 0x091019].map((c) => new THREE.MeshStandardMaterial({
        color: c, roughness: 0.9, metalness: 0.12, emissive: 0x050d16, emissiveIntensity: 0.7
      }));
      const windowMat = new THREE.MeshBasicMaterial({ color: 0x2f8ba3, transparent: true, opacity: 0.5 });
      const redMat = new THREE.MeshBasicMaterial({ color: 0xff3d4f, transparent: true, opacity: 0.8 });

      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + rng() * 0.07;
        const dist = 27 + rng() * 26;
        const w = 3.4 + rng() * 5.6;
        const d = 3.4 + rng() * 5.6;
        const h = 4 + rng() * 17;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        const mat = buildingMats[Math.floor(rng() * buildingMats.length)];
        const b = addBox(scene, w, h, d, x, h / 2 - 0.2, z, mat);
        b.castShadow = false;

        if (rng() > 0.3) {
          const wm = new THREE.Mesh(GEO.box, windowMat);
          const ww = 0.18 + rng() * 0.25;
          wm.scale.set(ww, h * (0.35 + rng() * 0.4), 0.06);
          wm.position.set(x + (rng() > 0.5 ? w / 2 + 0.03 : -w / 2 - 0.03), h * 0.5, z + (rng() - 0.5) * d * 0.5);
          scene.add(wm);
        }
        if (rng() > 0.55) {
          const warm = new THREE.Mesh(GEO.box, windowMat);
          warm.scale.set(w * 0.5, 0.12, 0.08);
          warm.position.set(x, h - 1.2, z + d / 2 + 0.04);
          scene.add(warm);
        }
        if (rng() > 0.6) {
          const rl = new THREE.Mesh(GEO.box, redMat);
          rl.scale.set(0.16, 0.16, 0.16);
          rl.position.set(x, h + 0.35, z);
          scene.add(rl);
        }

        if (Math.abs(x) < 46 && Math.abs(z) < 46) {
          this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
        }
      }

      // 场内掩体
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x1a2838, roughness: 0.7, metalness: 0.35 });
      const crateEdge = new THREE.MeshStandardMaterial({ color: 0x2c4256, roughness: 0.4, metalness: 0.7 });
      for (let i = 0; i < 10; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = 9 + rng() * 15;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        const w = 1.6 + rng() * 1.6;
        const h = 1 + rng() * 1.5;
        const d = 1.6 + rng() * 1.6;
        const c = addBox(scene, w, h, d, x, h / 2, z, crateMat);
        c.castShadow = false;
        const top = addBox(scene, w * 1.04, 0.1, d * 1.04, x, h + 0.03, z, crateEdge);
        top.castShadow = false;
        this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
      }

      // 地面警示标
      const warnMat = new THREE.MeshBasicMaterial({ color: 0x8a1f2b, transparent: true, opacity: 0.35 });
      for (let i = 0; i < 14; i++) {
        const a = rng() * Math.PI * 2;
        const r = 8 + rng() * 24;
        const m = new THREE.Mesh(GEO.box, warnMat);
        m.scale.set(2 + rng() * 3, 0.01, 0.16);
        m.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
        m.rotation.y = rng() * Math.PI;
        scene.add(m);
      }
    }

    /* ---------- 玩家模型 ---------- */
    buildPlayerModel(stage) {
      const p = this.player;
      this.testModel = null;
      const role = this.role || 'cameraman';
      if (p.group) this.scene.remove(p.group);
      const st = clamp(stage, 0, maxStageOf(role));
      let g;
      if (role === 'titan10') g = (st >= 2 ? createTitan10King() : (st >= 1 ? createTitan10Victory() : createTitan10()));
      else if (role === 'proto1') g = createProto1();
      else if (role === 'toilet') g = createToiletPlayer();
      else if (role === 'speakerman') g = createSpeakerman(st);
      else if (role === 'chariot' || st >= 4) g = createAntiParasiteChariot();
      else if (st >= 3) g = createSpiderCameraman();
      else g = createCameraman(st);
      g.position.copy(p.pos);
      g.rotation.y = p.yaw;
      g.visible = !this.firstPerson;
      g.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = false;
        }
      });
      this.scene.add(g);
      p.group = g;
      p.refs = g.userData.refs;
      if (role === 'titan10' || role === 'proto1') {
        p.refs = p.refs || {};
        const tallV = role === 'titan10' && st >= 1;
        p.coreHeight = p.refs.coreHeight || (tallV ? 3.05 : (role === 'titan10' ? 2.6 : 2.05));
        if (role === 'titan10' && p.refs.shield) p.refs.shield.visible = p.refs.hasShield !== false && p.form !== 2;
        if (p.refs.jetFlames) p.refs.jetFlames.forEach((f) => { f.visible = !!(p.flying && (role === 'proto1' || tallV)); });
      }
    }

    /* ---------- 输入 ---------- */
    bindInput() {
      const canvas = this.canvas;

      window.addEventListener('keydown', (e) => {
        if (S.screen !== 'game') return;
        const tg = e.target;
        if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) {
          this.keys[e.code] = false;
          return;
        }
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'KeyF', 'KeyV', 'KeyH', 'KeyU'].includes(e.code)) {
          e.preventDefault();
        }
        this.keys[e.code] = true;
        if (e.repeat) return;
        if (e.code === 'KeyJ' || e.code === 'Space') this.attack();
        if (e.code === 'KeyK') this.useSkill();
        if (e.code === 'KeyL') this.useSkill2();
        if (e.code === 'KeyF') this.toggleForm();
        if (e.code === 'KeyH') this.useSkill3();
        if (e.code === 'KeyU') this.toggleFlight();
        if (e.code === 'KeyV') this.toggleView();
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      canvas.addEventListener('pointerdown', (e) => {
        if (S.screen !== 'game') return;
        AudioFX.ensure();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* 某些浏览器/合成事件不支持捕获 */ }
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const isTouch = e.pointerType === 'touch';
        if (isTouch && e.clientX < window.innerWidth * 0.45) {
          this.joy = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
          const joy = $('#joystick');
          joy.style.left = `${e.clientX}px`;
          joy.style.top = `${e.clientY}px`;
          joy.classList.remove('hidden');
          $('#joy-knob').style.transform = 'translate(0px, 0px)';
        } else {
          this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }
        const vp = this.player;
        if (this.pointers.size >= 2 && vp && vp.flying && this.currentRole() === 'titan10' && vp.stage >= 1) {
          let sum = 0;
          this.pointers.forEach((pt) => { sum += pt.y; });
          this.altGesture = { y: sum / this.pointers.size };
        }
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.joy && this.joy.id === e.pointerId) {
          let dx = e.clientX - this.joy.cx;
          let dy = e.clientY - this.joy.cy;
          const max = 52;
          const len = Math.hypot(dx, dy);
          if (len > max) {
            dx = (dx / len) * max;
            dy = (dy / len) * max;
          }
          $('#joy-knob').style.transform = `translate(${dx}px, ${dy}px)`;
          this.input.joyX = dx / max;
          this.input.joyY = dy / max;
        } else if (this.look && this.look.id === e.pointerId) {
          const pv = this.player;
          if (!this.altGesture && this.pointers.size >= 2 && pv && pv.flying && this.currentRole() === 'titan10' && pv.stage >= 1) {
            let sum0 = 0;
            this.pointers.forEach((pt) => { sum0 += pt.y; });
            this.altGesture = { y: sum0 / this.pointers.size };
          }
          const dx = e.clientX - this.look.x;
          const dy = e.clientY - this.look.y;
          this.look.x = e.clientX;
          this.look.y = e.clientY;
          this.camYaw -= dx * 0.005;
          const p = this.player;
          const flyingVictory = !!(p && p.flying && this.currentRole() === 'titan10' && p.stage >= 1);
          // 双指竖直拖动：飞行中调高度（不抢单指视角）
          if (flyingVictory && this.altGesture && this.pointers.size >= 2) {
            let sum = 0;
            this.pointers.forEach((pt) => { sum += pt.y; });
            const avgY = sum / this.pointers.size;
            p.flyHeight = clamp(p.flyHeight - (avgY - this.altGesture.y) * 0.02, FLY_MIN_H, FLY_MAX_H);
            this.altGesture.y = avgY;
            return;
          }
          // 单指：视角完全自由上下滑动（飞行时俯仰范围放宽，可以抬头看天/低头看地）
          if (this.firstPerson) this.camPitch = clamp(this.camPitch + dy * 0.004, -0.5, 1.15);
          else if (flyingVictory) this.camPitch = clamp(this.camPitch + dy * 0.004, -0.22, 1.15);
          else this.camPitch = clamp(this.camPitch + dy * 0.004, 0.04, 0.9);
        }
      });

      const endPointer = (e) => {
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.altGesture = null;
        if (this.joy && this.joy.id === e.pointerId) {
          this.joy = null;
          this.input.joyX = 0;
          this.input.joyY = 0;
          const joy = $('#joystick');
          joy.classList.add('hidden');
          $('#joy-knob').style.transform = 'translate(0px, 0px)';
        }
        if (this.look && this.look.id === e.pointerId) this.look = null;
      };
      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', endPointer);

      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.camDist = clamp(this.camDist + e.deltaY * 0.0035, 4, 10.5);
      }, { passive: false });

      $('#btn-attack').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.attack();
      });
      $('#btn-skill').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.useSkill();
      });
      const skill2Btn = $('#btn-skill2');
      if (skill2Btn) skill2Btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.useSkill2();
      });
      const formBtn = $('#btn-form');
      if (formBtn) formBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.toggleForm();
      });
      const skill3Btn = $('#btn-skill3');
      if (skill3Btn) skill3Btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.useSkill3();
      });
      const flyBtn = $('#btn-fly');
      if (flyBtn) flyBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AudioFX.ensure();
        this.toggleFlight();
      });
      // 高度调节：按住持续升高 / 降低
      [['#btn-up', 1], ['#btn-down', -1]].forEach(([sel, dir]) => {
        const el = $(sel);
        if (!el) return;
        const start = (e) => {
          e.preventDefault();
          AudioFX.ensure();
          if (this.player) this.player.altInput = dir;
        };
        const stop = (e) => {
          if (e) e.preventDefault();
          if (this.player) this.player.altInput = 0;
        };
        el.addEventListener('pointerdown', start);
        el.addEventListener('pointerup', stop);
        el.addEventListener('pointercancel', stop);
        el.addEventListener('pointerleave', stop);
      });
      const viewBtn = $('#btn-view');
      if (viewBtn) viewBtn.addEventListener('click', (e) => {
        e.preventDefault();
        AudioFX.ui();
        this.toggleView();
      });
      $('#btn-respawn').addEventListener('click', () => this.respawn());

      document.addEventListener('pointerdown', () => AudioFX.ensure(), { once: true });
    }

    /* ---------- 存档应用 ---------- */
    applySave(save) {
      const p = this.player;
      const s = save || {};
      this.playBase = Number(s.playTime) || 0;
      p.kills = Number(s.kills) || 0;
      p.deaths = Number(s.deaths) || 0;
      p.xp = Number(s.xp) || 0;
      this.wave = 1;
      this.role = normalizeRole(s.role);
      p.branch = (this.role === 'titan10' || this.role === 'proto1') ? this.role : null;
      const stage = clamp(Number(s.stage) || 0, 0, maxStageOf(this.role));
      if (p.coreT > 0) this.endCoreChannel();
      p.form = 1;
      p.pounce = null;
      p.flying = false;
      p.flyT = 0;
      p.flyOffset = 0;
      p.arcY = 0;
      p.coreT = 0;
      p.skillCd = 0;
      p.skill2Cd = 0;
      p.cannonCd = 0;
      p.altInput = 0;
      if (!p.flyHeight) p.flyHeight = 6.0;
      p.attackCd = 0;
      p.punchT = 0;
      this.setStage(stage, true);
      p.hp = p.maxHp;
      this.updateStageUI();
      syncRoleUI(this.role, p.stage, p.form);
      this.syncViewUI();
      this.updateHUD(true);
    }

    currentBranch() {
      return null; // 泰坦线已改为预告，当前无分支
    }

    currentRole() {
      return this.role || (S.save && S.save.role) || 'cameraman';
    }

    currentStage() {
      return stageData(this.player.stage, this.currentRole());
    }

    maxStage() {
      return maxStageOf(this.currentRole());
    }

    setStage(stage, rebuild) {
      const p = this.player;
      const st = clamp(stage, 0, this.maxStage());
      const data = stageData(st, this.currentRole());
      p.stage = st;
      p.maxHp = data.hp;
      p.dmg = data.dmg;
      p.speed = data.speed;
      p.radius = data.radius;
      if (rebuild !== false) this.buildPlayerModel(st);
    }

    updateStageUI() {
      const p = this.player;
      const role = this.currentRole();
      const data = this.currentStage();
      const chip = $('#hud-stage');
      if (!chip) return;
      if (role === 'titan10' && p.stage >= 2) chip.textContent = p.flying ? `王者归来 · 飞行 ${p.flyHeight.toFixed(1)}m` : '王者归来 · 双炮形态';
      else if (role === 'titan10' && p.stage >= 1) chip.textContent = p.flying ? `全胜 · 飞行 ${p.flyHeight.toFixed(1)}m` : `全胜 · ${p.form === 2 ? '空手' : '持盾'}形态`;
      else if (role === 'titan10') chip.textContent = `泰坦1.0 · ${p.form === 2 ? '空手形态' : '持盾形态'}`;
      else if (role === 'proto1') chip.textContent = p.flying ? '原型机1号 · 飞行中' : '原型机1号 · 3.2m';
      else chip.textContent = data.name;
    }

    /* ---------- 启动 / 主循环 ---------- */
    start() {
      if (!this.loopStarted) {
        this.loopStarted = true;
        requestAnimationFrame(this.boundLoop);
      }
      this.running = true;
      this.paused = false;
      this.disconnected = false;
      this.clock.getDelta();
      if (!this.spawnedOnce) {
        this.spawnedOnce = true;
        for (let i = 0; i < 3; i++) this.spawnEnemy(true);
      }
      this.updateHUD(true);
    }

    loop() {
      requestAnimationFrame(this.boundLoop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this._fpsFrames += 1;
      this._fpsTime += dt;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTime);
        this._fpsFrames = 0;
        this._fpsTime = 0;
        const el = $('#hud-fps');
        if (el) el.textContent = `${this.fps} FPS`;
      }
      if (this.running && !this.paused && !this.uiPaused && !this.disconnected && !this.player.dead) {
        this.update(dt);
      } else {
        this.updateIdle(dt);
      }
      this.render(dt);
    }

    updateIdle(dt) {
      this.time += dt;
      if (this.baseRing) this.baseRing.rotation.z += dt * 0.08;
      this.updateEffects(dt);
      this.updateParticles(dt);
    }

    update(dt) {
      this.time += dt;
      this.sessionTime += dt;

      this.updatePlayer(dt);
      this.updateTitanVisuals(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateRemotePlayers(dt);
      this.updateSpecialPoint(dt);
      this.updateEffects(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.updateWaves(dt);

      if (this.baseRing) this.baseRing.rotation.z += dt * 0.15;

      this.hudTimer += dt;
      if (this.hudTimer > 0.1) {
        this.hudTimer = 0;
        this.updateHUD();
      }

      this.tipTimer += dt;
      if (this.tipTimer > 12) {
        this.tipTimer = 0;
        this.tipIndex = (this.tipIndex + 1) % TIPS.length;
        const tip = $('#hud-tip');
        if (tip && !document.body.classList.contains('touch')) tip.textContent = TIPS[this.tipIndex];
      }

      this.branchDefer = Math.max(0, (this.branchDefer || 0) - dt);
      this.saveTimer -= dt;
      if (this.saveTimer <= 0) {
        this.saveTimer = AUTO_SAVE;
        saveNow(true);
      }

      if (!this.evolving) this.checkEvolve();
    }

    /* ---------- 玩家 ---------- */
    updatePlayer(dt) {
      const p = this.player;
      const k = this.keys;
      const role = this.currentRole();

      p.attackCd = Math.max(0, p.attackCd - dt);
      p.skillCd = Math.max(0, p.skillCd - dt);
      p.skill2Cd = Math.max(0, p.skill2Cd - dt);
      p.cannonCd = Math.max(0, (p.cannonCd || 0) - dt);
      p.hurtT = Math.max(0, p.hurtT - dt);
      p.regenT += dt;

      if (p.regenT > 6 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 4.5 * dt);
      }

      // 原型机1号：固定高度飞行，不可自由控制高度
      if (role === 'proto1') {
        if (p.flying) {
          p.flyT = Math.max(0, p.flyT - dt);
          if (p.flyT <= 0) this.endFlight();
        }
        const targetFly = p.flying ? p.flyHeight : 0;
        p.flyOffset += (targetFly - p.flyOffset) * (1 - Math.pow(0.0008, dt));
        if (Math.abs(p.flyOffset - targetFly) < 0.003) p.flyOffset = targetFly;
        // 飞行尾焰粒子 + 地面投影，让“在天上飞”更直观
        if (p.flying) {
          p.thrustT = (p.thrustT || 0) - dt;
          if (p.thrustT <= 0) {
            p.thrustT = 0.06;
            const ty = (p.group ? p.group.position.y : p.flyOffset) + 1.35;
            for (let i = 0; i < 2; i++) {
              const mat = new THREE.MeshBasicMaterial({ color: i ? 0x4fe3ff : 0xbff6ff, transparent: true, opacity: 0.95 });
              const m = new THREE.Mesh(GEO.box, mat);
              const sz = 0.07 + Math.random() * 0.08;
              m.scale.set(sz, sz * 1.8, sz);
              m.position.set(p.pos.x + (Math.random() - 0.5) * 0.35, ty + (Math.random() - 0.5) * 0.3, p.pos.z + (Math.random() - 0.5) * 0.35);
              this.scene.add(m);
              this.particles.push({
                mesh: m,
                v: new THREE.Vector3((Math.random() - 0.5) * 0.8, -2.6 - Math.random() * 1.8, (Math.random() - 0.5) * 0.8),
                life: 0.28 + Math.random() * 0.22,
                maxLife: 0.5
              });
            }
          }
        }
        if (!this.flyShadow) {
          const sh = new THREE.Mesh(GEO.circle, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
          sh.rotation.x = -Math.PI / 2;
          sh.visible = false;
          this.scene.add(sh);
          this.flyShadow = sh;
        }
        if (this.flyShadow) {
          const show = p.flyOffset > 0.25 && !p.dead;
          this.flyShadow.visible = show;
          if (show) {
            const sc = 1.05 + p.flyOffset * 0.1;
            this.flyShadow.position.set(p.pos.x, 0.045, p.pos.z);
            this.flyShadow.scale.set(sc, sc, sc);
            this.flyShadow.material.opacity = Math.min(0.34, p.flyOffset * 0.085);
          }
        }
      } else if (role === 'titan10' && p.stage >= 1) {
        // 泰坦监控人1.0全胜：持续飞行，可自由调节高度（↑/↓ 或上升/下降按钮）
        if (p.flying) {
          let alt = 0;
          if (this.keys['ArrowUp']) alt += 1;
          if (this.keys['ArrowDown']) alt -= 1;
          if (p.altInput) alt += p.altInput;
          if (alt) {
            p.flyHeight = clamp(p.flyHeight + alt * 6.2 * dt, FLY_MIN_H, FLY_MAX_H);
            p.flyT = 0;
          }
        }
        const targetFly = p.flying ? p.flyHeight : 0;
        p.flyOffset += (targetFly - p.flyOffset) * (1 - Math.pow(0.0009, dt));
        if (!p.flying && p.flyOffset < 0.02) p.flyOffset = 0;
        if (p.refs && p.refs.jetFlames) p.refs.jetFlames.forEach((f) => { f.visible = !!p.flying; });
        // 尾焰粒子
        if (p.flying) {
          p.thrustT = (p.thrustT || 0) - dt;
          if (p.thrustT <= 0) {
            p.thrustT = 0.055;
            const ty = (p.group ? p.group.position.y : p.flyOffset) + 1.1;
            for (let i = 0; i < 2; i++) {
              const mat = new THREE.MeshBasicMaterial({ color: i ? 0x4fe3ff : 0xffe27a, transparent: true, opacity: 0.95 });
              const m = new THREE.Mesh(GEO.box, mat);
              const sz = 0.09 + Math.random() * 0.1;
              m.scale.set(sz, sz * 2.1, sz);
              m.position.set(p.pos.x + (Math.random() - 0.5) * 0.5, ty + (Math.random() - 0.5) * 0.4, p.pos.z + (Math.random() - 0.5) * 0.5);
              this.scene.add(m);
              this.particles.push({
                mesh: m,
                v: new THREE.Vector3((Math.random() - 0.5) * 0.9, -3.2 - Math.random() * 2.0, (Math.random() - 0.5) * 0.9),
                life: 0.3 + Math.random() * 0.22,
                maxLife: 0.52
              });
            }
          }
        }
        if (!this.flyShadow) {
          const sh = new THREE.Mesh(GEO.circle, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }));
          sh.rotation.x = -Math.PI / 2;
          sh.visible = false;
          this.scene.add(sh);
          this.flyShadow = sh;
        }
        if (this.flyShadow) {
          const show = p.flyOffset > 0.3 && !p.dead;
          this.flyShadow.visible = show;
          if (show) {
            const sc = 1.4 + p.flyOffset * 0.1;
            this.flyShadow.position.set(p.pos.x, 0.045, p.pos.z);
            this.flyShadow.scale.set(sc, sc, sc);
            this.flyShadow.material.opacity = Math.min(0.4, p.flyOffset * 0.075);
          }
        }
      } else {
        p.flying = false;
        p.flyT = 0;
        p.flyOffset = 0;
        if (this.flyShadow) this.flyShadow.visible = false;
      }

      if (this.attackTimer > 0) {
        this.attackTimer -= dt;
        if (this.attackTimer <= 0) this.meleeHit();
      }

      // 核心喷射（3 秒持续伤害 + 蓝色粒子）
      this.updateCoreChannel(dt);

      let pouncing = false;
      const wasMoving = (k.KeyW || k.ArrowUp || k.KeyS || k.ArrowDown || k.KeyA || k.ArrowLeft || k.KeyD || k.ArrowRight ||
        Math.abs(this.input.joyX) > 0.05 || Math.abs(this.input.joyY) > 0.05);

      p.arcY = 0;
      if (p.pounce) {
        pouncing = true;
        const pq = p.pounce;
        pq.t += dt;
        let tx = pq.tx, tz = pq.tz;
        if (pq.target && !pq.target.dying) {
          tx = pq.target.group.position.x;
          tz = pq.target.group.position.z;
        }
        const kk = Math.min(1, pq.t / pq.dur);
        const ease = kk * kk * (3 - 2 * kk);
        p.pos.x = pq.sx + (tx - pq.sx) * ease;
        p.pos.z = pq.sz + (tz - pq.sz) * ease;
        p.targetYaw = Math.atan2(tx - pq.sx, tz - pq.sz);
        p.yaw = p.targetYaw;
        p.arcY = Math.sin(kk * Math.PI) * 2.5;
        p.walkT += dt * 2;
        this.resolveCollisions(p.pos, p.radius);
        if (kk >= 1) {
          p.pounce = null;
          p.arcY = 0;
          this.finishPounce(pq);
        }
      } else {
        let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
        let r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
        f += -this.input.joyY;
        r += this.input.joyX;

        const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
        const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
        const move = forward.multiplyScalar(f).add(right.multiplyScalar(r));
        const moving = move.lengthSq() > 0.0001;

        let speed = p.speed;
        if (k.ShiftLeft || k.ShiftRight) speed *= 1.3;

        if (moving) {
          move.normalize();
          p.pos.addScaledVector(move, speed * dt);
          p.targetYaw = Math.atan2(move.x, move.z);
          p.walkT += dt * (speed / p.speed);
        } else {
          p.walkT += dt * 0.25;
        }

        if (p.knock.lengthSq() > 0.0001) {
          p.pos.addScaledVector(p.knock, dt);
          p.knock.multiplyScalar(Math.pow(0.002, dt));
        }

        this.resolveCollisions(p.pos, p.radius);

        if (this.firstPerson) {
          // 第一人称：角色朝向始终跟随镜头，攻击/核心朝准星方向
          p.targetYaw = this.camYaw + Math.PI;
          p.yaw = p.targetYaw;
        } else {
          p.yaw = lerpAngle(p.yaw, p.targetYaw, 1 - Math.pow(0.0001, dt));
        }
      }

      if (p.group) {
        const isVehicle = p.refs && (p.refs.chariotWheels || p.refs.spiderLegs);
        const flyingVictory = !!(p.flying && role === 'titan10' && p.stage >= 1);
        const bob = isVehicle ? 0 : Math.abs(Math.sin(p.walkT * 9)) * 0.02;
        const hover = flyingVictory ? Math.sin(this.time * 2.2) * 0.1 : 0;
        p.group.position.set(p.pos.x, p.pos.y + bob + p.flyOffset + p.arcY + hover, p.pos.z);
        p.group.rotation.y = p.yaw;
        // 飞行姿态：悬停时轻微前倾，向前飞时前倾加大（像真的在"飞"而不是被扶起来站着）
        const spd = p.speed > 0.1 ? Math.min(1, Math.hypot(this.input.joyX || 0, this.input.joyY || 0) + (wasMoving ? 0.55 : 0)) : 0;
        const leanTarget = flyingVictory ? (0.2 + spd * 0.3) : 0;
        p.groupLean = (p.groupLean || 0) + (leanTarget - (p.groupLean || 0)) * (1 - Math.pow(0.004, dt));
        p.group.rotation.x = p.groupLean;
        p.group.visible = !this.firstPerson;
      }

      const movingNow = wasMoving || !!p.pounce;
      const refs = p.refs;
      if (refs) {
        if (refs.spiderLegs) {
          // 蜘蛛监控人：四条蛛腿交错踏步 + 躯干起伏 + 顶炮摆动
          const amp = movingNow ? 1 : 0.14;
          refs.spiderLegs.forEach((l) => {
            l.root.rotation.y = l.baseAng + Math.sin(p.walkT * 10 + l.phase) * 0.24 * amp;
            l.thigh.rotation.z = l.kneeUp + Math.sin(p.walkT * 10 + l.phase + 1.6) * 0.1 * amp;
          });
          if (refs.body) refs.body.position.y = 1.28 + Math.abs(Math.sin(p.walkT * 10)) * 0.05 * amp;
          if (refs.topCannon && p.punchT <= 0) refs.topCannon.rotation.x = -0.35 + Math.sin(this.time * 2.2) * 0.08;
        } else if (refs.chariotWheels) {
          // 反寄生战车：四轮滚动 + 炮塔后坐力 + 青蓝光环呼吸
          refs.chariotSpin = (refs.chariotSpin || 0) + (movingNow ? dt * 9 : 0);
          refs.chariotWheels.forEach((w) => { w.rotation.x = refs.chariotSpin; });
          if (refs.turret) {
            const rec = p.punchT > 0 ? Math.max(0, p.punchT) / 0.3 : 0;
            refs.turret.position.z = (refs.turretBaseZ || 0) - rec * 0.2;
          }
          if (refs.laserRingMat) refs.laserRingMat.opacity = 0.72 + Math.sin(this.time * 4.5) * 0.2;
          if (refs.laserRing) {
            const rs = 1.36 + Math.sin(this.time * 3.2) * 0.05;
            refs.laserRing.scale.set(rs, rs, 0.7);
          }
        } else if (refs.titan10) {
          // 泰坦监控人1.0：持盾形态左臂举盾，空手形态双臂摆动；全胜飞行时腿部后收呈飞行姿态
          const swing = Math.sin(p.walkT * 7.5) * (movingNow ? 0.42 : 0.04);
          const jetPose = !!(p.flying && p.stage >= 1);
          const tSway = Math.sin(this.time * 1.8) * 0.02;
          if (refs.legL) refs.legL.rotation.x = jetPose ? (-0.02 + tSway) : swing;
          if (refs.legR) refs.legR.rotation.x = jetPose ? (-0.12 - tSway) : -swing;
          if (refs.torso) refs.torso.rotation.x = jetPose ? (0.1 + Math.sin(this.time * 1.6) * 0.012) : 0;
          if (refs.head) refs.head.rotation.x = jetPose ? -(p.groupLean || 0.3) * 0.85 : 0;
          if (refs.armR) refs.armR.rotation.x = jetPose ? (p.punchT > 0 ? refs.armR.rotation.x : -0.3) : (p.punchT <= 0 ? swing * 0.7 : refs.armR.rotation.x);
          if (refs.armR) refs.armR.rotation.z = jetPose ? -0.2 : 0;
          if (refs.armL) {
            if (p.form === 2) {
              refs.armL.rotation.x = p.pounce ? -0.8 : -swing * 0.7;
              refs.armL.rotation.z = 0;
            } else {
              refs.armL.rotation.x = jetPose ? -0.26 : (p.punchT > 0 && p.form === 1 ? refs.armL.rotation.x : -0.3 - swing * 0.08);
              refs.armL.rotation.z = jetPose ? 0.22 : 0.1;
            }
          }
          if (refs.shield) refs.shield.visible = refs.hasShield !== false && p.form !== 2;
          if (refs.coreMat) refs.coreMat.emissiveIntensity = p.coreT > 0 ? 3.4 + Math.sin(this.time * 34) * 0.9 : 1.9 + Math.sin(this.time * 3.2) * 0.35;
          if (refs.jetFlames) {
            refs.jetFlames.forEach((f, i) => {
              const flyingBig = !!p.flying && p.stage >= 1;
              f.visible = flyingBig ? true : (p.coreT <= 0 && p.stage < 1);
              if (flyingBig) {
                // 飞行时收细拉长、往下挪一点，像真实推进器焰流而不是胸前刀片
                const s = 1 + Math.sin(this.time * 26 + i * 1.7) * 0.18;
                if (f.scale) f.scale.set(0.14, 0.46 * s, 0.14);
                f.position.set(f.position.x, -0.62, -0.6);
                if (f.material) f.material.opacity = 0.55;
              } else {
                if (f.scale) f.scale.set(0.23, 0.44 * (0.75 + Math.sin(this.time * 8 + i * 1.7) * 0.16), 0.23);
                f.position.set(f.position.x, -0.03, -0.58);
                if (f.material) f.material.opacity = 0.72;
              }
            });
          }
          if (refs.head) refs.head.rotation.y = Math.sin(this.time * 1.2) * 0.04;
        } else if (refs.proto1) {
          // 原型机1号：飞行时腿部后收、喷口火焰全开
          const swing = Math.sin(p.walkT * 9) * (movingNow ? 0.55 : 0.04);
          if (refs.legL) refs.legL.rotation.x = p.flying ? 0.3 + Math.sin(this.time * 3) * 0.05 : swing;
          if (refs.legR) refs.legR.rotation.x = p.flying ? 0.38 + Math.sin(this.time * 3 + 1) * 0.05 : -swing;
          if (refs.armL) refs.armL.rotation.x = p.flying ? -0.25 : -swing * 0.85;
          if (refs.armR) refs.armR.rotation.x = p.punchT <= 0 ? (p.flying ? -0.25 : swing * 0.85) : refs.armR.rotation.x;
          if (refs.coreMat) refs.coreMat.emissiveIntensity = p.coreT > 0 ? 3.3 + Math.sin(this.time * 34) * 0.85 : 1.8 + Math.sin(this.time * 3) * 0.3;
          if (refs.jetFlames) {
            refs.jetFlames.forEach((f, i) => {
              f.visible = !!p.flying;
              if (p.flying) f.scale.y = 0.9 + Math.sin(this.time * 30 + i * 2.1) * 0.24;
            });
          }
          if (refs.head) refs.head.rotation.y = Math.sin(this.time * 1.5) * 0.05;
        } else {
          const swing = Math.sin(p.walkT * 9) * (movingNow ? 0.6 : 0.05);
          if (refs.legL) refs.legL.rotation.x = swing;
          if (refs.legR) refs.legR.rotation.x = -swing;
          if (refs.armL) refs.armL.rotation.x = -swing * 0.9;
          if (p.punchT <= 0 && refs.armR) refs.armR.rotation.x = swing * 0.9;
          if (refs.head) refs.head.rotation.y = Math.sin(this.time * 1.4) * 0.05;
        }
      }

      if (p.punchT > 0) {
        p.punchT -= dt;
        const t = 1 - Math.max(0, p.punchT) / 0.3;
        if (refs && refs.armR && !(refs.titan10 && p.form === 1)) refs.armR.rotation.x = -Math.sin(t * Math.PI) * 1.9;
        if (refs && refs.titan10 && p.form === 1 && refs.armL) refs.armL.rotation.x = -0.35 - Math.sin(t * Math.PI) * 1.15;
        if (refs && refs.topCannon) refs.topCannon.rotation.x = -0.35 - Math.sin(t * Math.PI) * 0.45;
      }
      // 音响人：出拳时音浪环从主扬声器扩散
      if (refs && refs.wave) {
        const spkPulse = p.punchT > 0 ? (1 - Math.max(0, p.punchT) / 0.3) : 0;
        refs.wave.material.opacity = spkPulse > 0 ? (1 - spkPulse) * 0.85 : 0;
        const ws = 0.34 + spkPulse * 1.0;
        refs.wave.scale.set(ws, ws, 0.12);
      }
    }

    resolveCollisions(pos, radius) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        const cx = clamp(pos.x, c.minX, c.maxX);
        const cz = clamp(pos.z, c.minZ, c.maxZ);
        let dx = pos.x - cx;
        let dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 < 1e-6) {
            const left = pos.x - c.minX;
            const rightD = c.maxX - pos.x;
            const front = pos.z - c.minZ;
            const back = c.maxZ - pos.z;
            const m = Math.min(left, rightD, front, back);
            if (m === left) pos.x = c.minX - radius;
            else if (m === rightD) pos.x = c.maxX + radius;
            else if (m === front) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          } else {
            const d = Math.sqrt(d2);
            const push = (radius - d) / d;
            pos.x += dx * push;
            pos.z += dz * push;
          }
        }
      }
      pos.x = clamp(pos.x, -ARENA + 1, ARENA - 1);
      pos.z = clamp(pos.z, -ARENA + 1, ARENA - 1);
    }

    pointBlocked(x, z, r) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        const cx = clamp(x, c.minX, c.maxX);
        const cz = clamp(z, c.minZ, c.maxZ);
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return true;
      }
      return false;
    }

    /* ---------- 攻击 ---------- */
    attack() {
      const p = this.player;
      if (!this.running || this.paused || this.uiPaused || p.dead) return;
      if (p.attackCd > 0) return;
      const role = this.currentRole();
      if (role === 'titan10' && p.stage >= 2) {
        // 泰坦监控人3.0 王者归来：双肩机炮连射，飞行中照样开火
        if (p.coreT > 0) return;
        p.attackCd = 0.15;
        p.punchT = 0.1;
        this.fireMinigun();
        return;
      }
      if (role === 'toilet') {
        // 帝国 · 普通马桶人：近身撕咬
        p.attackCd = 0.46;
        p.punchT = 0.26;
        this.attackTimer = 0.07;
        const nearB = this.nearestEnemy(3.0);
        if (nearB) {
          p.targetYaw = Math.atan2(nearB.group.position.x - p.pos.x, nearB.group.position.z - p.pos.z);
          p.yaw = p.targetYaw;
        }
        AudioFX.punch();
        return;
      }
      if (role === 'titan10') {
        if (p.flying || p.flyOffset > 1.2) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('飞行中不能用近战：用「手炮」远程轰，或按 U 降落', 'bad');
          }
          return;
        }
        if (p.coreT > 0 || p.pounce) return;
        if (p.form === 1) {
          // 形态 1 持盾：盾牌攻击（正面横扫 + 强击退 + 减伤）
          p.attackCd = 0.62;
          p.punchT = 0.3;
          this.attackTimer = 0.07;
          const near = this.nearestEnemy(6.0);
          if (near) {
            p.targetYaw = Math.atan2(near.group.position.x - p.pos.x, near.group.position.z - p.pos.z);
            p.yaw = p.targetYaw;
          }
          AudioFX.punch();
          return;
        }
        // 形态 2 空手：手臂攻击
        p.attackCd = 0.5;
        p.punchT = 0.3;
        this.attackTimer = 0.07;
        const near = this.nearestEnemy(5.2);
        if (near) {
          p.targetYaw = Math.atan2(near.group.position.x - p.pos.x, near.group.position.z - p.pos.z);
          p.yaw = p.targetYaw;
        }
        AudioFX.punch();
        return;
      }
      if (role === 'proto1') {
        if (p.flying || p.flyOffset > 1.0) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('飞行中无法攻击，等降落再动手', 'bad');
          }
          return;
        }
        if (p.coreT > 0) return;
        p.attackCd = 0.44;
        p.punchT = 0.3;
        this.attackTimer = 0.07;
        const near = this.nearestEnemy(4.2);
        if (near) {
          p.targetYaw = Math.atan2(near.group.position.x - p.pos.x, near.group.position.z - p.pos.z);
          p.yaw = p.targetYaw;
        }
        AudioFX.punch();
        return;
      }
      if (role === 'chariot' || (role === 'cameraman' && p.stage >= 4)) {
        // 反寄生战车（监控人 Stage 4 / 旧版独立角色）：双联机炮连射子弹
        p.attackCd = 0.22;
        p.punchT = 0.18;
        this.fireChariotBullet();
        return;
      }
      if (role === 'cameraman' && p.stage === 3) {
        // 蜘蛛监控人：远程主炮
        p.attackCd = 0.42;
        p.punchT = 0.26;
        if (p.regenT !== undefined) p.regenT = p.regenT;
        this.fireSpiderShot();
        return;
      }
      p.attackCd = 0.44;
      p.punchT = 0.3;
      this.attackTimer = 0.08;
      const near = this.nearestEnemy(4.6);
      if (near) {
        p.targetYaw = Math.atan2(near.group.position.x - p.pos.x, near.group.position.z - p.pos.z);
        p.yaw = p.targetYaw;
      }
      AudioFX.punch();
    }

    meleeHit() {
      const p = this.player;
      const role = this.currentRole();
      let range = 2.25 + p.stage * 0.45;
      let arc = 1.15;
      let stun = 0;
      let extraKnock = 0;
      if (role === 'titan10') {
        const tallV = p.stage >= 1;
        range = (p.form === 1 ? 5.0 : 4.4) + (tallV ? 0.6 : 0);
        arc = p.form === 1 ? 1.35 : 1.1;
        stun = p.form === 1 ? 0.45 : 0.12;
        extraKnock = p.form === 1 ? 4.2 : 1.6;
      } else if (role === 'proto1') {
        range = 3.8;
        arc = 1.15;
        stun = 0.08;
        extraKnock = 1.4;
      }
      let hit = false;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dying) continue;
        const dx = e.group.position.x - p.pos.x;
        const dz = e.group.position.z - p.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > range + e.radius || dist < 0.0001) continue;
        const ang = Math.atan2(dx, dz);
        let diff = Math.abs(((ang - p.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
        if (diff < arc) {
          this.hitEnemy(e, p.dmg, dx / dist, dz / dist);
          if (!e.dying && stun) e.stun = Math.max(e.stun || 0, stun);
          if (!e.dying && extraKnock) {
            e.pushX = (e.pushX || 0) + (dx / dist) * extraKnock;
            e.pushZ = (e.pushZ || 0) + (dz / dist) * extraKnock;
          }
          hit = true;
        }
      }
      this.hitRemoteMelee();
      if (role === 'titan10') {
        const fx = new THREE.Vector3(
          p.pos.x + Math.sin(p.yaw) * (p.form === 1 ? 3.0 : 2.4),
          p.pos.y + 2.2,
          p.pos.z + Math.cos(p.yaw) * (p.form === 1 ? 3.0 : 2.4)
        );
        this.spawnParticles(fx, p.form === 1 ? 0x9ff4ff : 0xffd98a, p.form === 1 ? 10 : 6, 2.8);
      } else if (role === 'proto1') {
        const fx = new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 2.1, p.pos.y + 1.7, p.pos.z + Math.cos(p.yaw) * 2.1);
        this.spawnParticles(fx, 0xbfe9ff, 5, 2.0);
      }
      if (hit) this.shake = Math.max(this.shake, role === 'titan10' ? 0.3 : 0.15);
    }

    useSkill() {
      const p = this.player;
      if (!this.running || this.paused || this.uiPaused || p.dead) return;
      const skillRole = this.currentRole();
      if (skillRole === 'titan10' && p.stage >= 2) {
        if (p.skillCd > 0 || p.coreT > 0) return;
        p.skillCd = SKILL_CD;
        AudioFX.skill();
        this.startCoreChannel(3.0, 8.4, p.dmg * 0.42, 0.12);
        toast('王者归来核心喷射：3 秒正前方蓝色核心火焰', '');
        return;
      }
      if (skillRole === 'toilet') {
        if (p.skillCd > 0) return;
        p.skillCd = 5.5;
        AudioFX.skill();
        const dirX = Math.sin(p.yaw);
        const dirZ = Math.cos(p.yaw);
        const tx = clamp(p.pos.x + dirX * 7, -ARENA + 2, ARENA - 2);
        const tz = clamp(p.pos.z + dirZ * 7, -ARENA + 2, ARENA - 2);
        if (!this.pointBlocked(tx, tz, p.radius)) { p.pos.x = tx; p.pos.z = tz; }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.dying) continue;
          const dx = e.group.position.x - p.pos.x;
          const dz = e.group.position.z - p.pos.z;
          if (Math.hypot(dx, dz) > 3.4 + (e.radius || 0.5)) continue;
          e.stun = Math.max(e.stun || 0, 0.55);
          this.hitEnemy(e, Math.round(p.dmg * 1.15), dx / (Math.hypot(dx, dz) || 1), dz / (Math.hypot(dx, dz) || 1));
        }
        this.ringEffect(p.pos, 0x7ff3ff, 4.2, 0.5);
        this.spawnParticles(new THREE.Vector3(p.pos.x, 0.7, p.pos.z), 0x9ff4ff, 18, 4.2);
        this.shake = Math.max(this.shake, 0.14);
        toast('冲水突进：撞开挡路的东西', '');
        return;
      }
      if (skillRole === 'titan10') {
        if (p.flying || p.flyOffset > 1.2) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('飞行中只能用「手炮」，核心喷射要落地后才能放', 'bad');
          }
          return;
        }
        if (p.form !== 2) {
          if (this.time - (this.lastFormBlockToast || 0) > 1.2) {
            this.lastFormBlockToast = this.time;
            toast('持盾形态用不了核心：按 F 或「切空手」切换形态', 'bad');
          }
          return;
        }
        if (p.skillCd > 0 || p.coreT > 0 || p.pounce) return;
        p.skillCd = SKILL_CD;
        AudioFX.skill();
        this.startCoreChannel(3.0, 7.2, p.dmg * 0.35, 0.12);
        toast('泰坦核心喷射：持续 3 秒正前方伤害 + 蓝色粒子', '');
        return;
      }
      if (skillRole === 'proto1') {
        if (p.flying || p.flyOffset > 1.0) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('飞行中禁止使用其他技能', 'bad');
          }
          return;
        }
        if (p.skillCd > 0 || p.coreT > 0) return;
        p.skillCd = SKILL_CD;
        AudioFX.skill();
        this.startCoreChannel(3.0, 5.6, p.dmg * 0.3, 0.12);
        toast('原型机核心喷射：持续 3 秒正前方伤害 + 蓝色粒子', '');
        return;
      }
      if (p.skillCd > 0) return;
      p.skillCd = SKILL_CD;
      if (skillRole === 'chariot' || (skillRole === 'cameraman' && p.stage >= 4)) {
        AudioFX.skill();
        this.fireChariotLaser();
        return;
      }
      AudioFX.skill();
      const radius = 7.5 + p.stage * 0.9;
      this.ringEffect(p.pos, 0x4fe3ff, radius + 1, 0.85);
      flashScreen();
      this.shake = Math.max(this.shake, 0.24);

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dying) continue;
        const dx = e.group.position.x - p.pos.x;
        const dz = e.group.position.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d <= radius) {
          e.stun = 1.4;
          this.hitEnemy(e, 16 + p.stage * 10, dx / (d || 1), dz / (d || 1));
        }
      }
      this.hitRemoteSkill(radius);
    }

    useSkill2() {
      const p = this.player;
      if (!this.running || this.paused || this.uiPaused || p.dead) return;
      const role = this.currentRole();
      if (role === 'titan10' && p.stage >= 2) {
        if (p.skill2Cd > 0 || p.coreT > 0) return;
        p.skill2Cd = 6.5;
        AudioFX.skill();
        this.fireGravityGun();
        return;
      }
      if (role === 'toilet') {
        if (p.skill2Cd > 0) return;
        p.skill2Cd = 7;
        AudioFX.skill();
        this.ringEffect(p.pos, 0xffc857, 9.5, 0.8);
        let n = 0;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.dying) continue;
          const dx = e.group.position.x - p.pos.x;
          const dz = e.group.position.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 9.5) continue;
          e.stun = Math.max(e.stun || 0, 1.4);
          e.pushX = (e.pushX || 0) + (dx / (d || 1)) * 5.2;
          e.pushZ = (e.pushZ || 0) + (dz / (d || 1)) * 5.2;
          this.hitEnemy(e, Math.round(p.dmg * 0.55), dx / (d || 1), dz / (d || 1));
          n++;
        }
        this.spawnParticles(new THREE.Vector3(p.pos.x, 1.0, p.pos.z), 0xffd98a, 22, 5.4);
        this.shake = Math.max(this.shake, 0.2);
        toast(n ? `马桶嘶吼：震晕 ${n} 个目标` : '马桶嘶吼：附近没东西', '');
        return;
      }
      if (role === 'titan10') {
        if (p.flying || p.flyOffset > 1.2) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('飞行中不能飞扑，先按 U 降落', 'bad');
          }
          return;
        }
        if (p.form !== 2) {
          if (this.time - (this.lastFormBlockToast || 0) > 1.2) {
            this.lastFormBlockToast = this.time;
            toast('持盾形态用不了飞扑：按 F 或「切空手」切换形态', 'bad');
          }
          return;
        }
        if (p.skill2Cd > 0 || p.coreT > 0 || p.pounce) return;
        this.startPounce();
        return;
      }
      if (role === 'proto1') {
        if (p.flying || p.flyOffset > 1.0) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('正在飞行中，落地后才能再次起飞或使用技能', 'bad');
          }
          return;
        }
        if (p.skill2Cd > 0) return;
        if (p.coreT > 0) {
          if (this.time - (this.lastFlyBlockToast || 0) > 1.2) {
            this.lastFlyBlockToast = this.time;
            toast('核心喷射中无法起飞', 'bad');
          }
          return;
        }
        this.startFlight();
      }
    }

    hitEnemy(e, dmg, nx = 0, nz = 0) {
      if (e.dying) return;
      e.hp -= dmg;
      e.pushX = (e.pushX || 0) + nx * 1.8;
      e.pushZ = (e.pushZ || 0) + nz * 1.8;
      this.spawnParticles(
        new THREE.Vector3(e.group.position.x, 0.9, e.group.position.z),
        e.kind === 'toilet' ? 0xff7b8c : 0x9fd8ff,
        7,
        2.6
      );
      AudioFX.hit();
      if (e.hp <= 0) this.killEnemy(e);
    }

    killEnemy(e) {
      if (e.dying) return;
      e.dying = true;
      e.dieT = 0.9;
      const p = this.player;
      p.kills += 1;
      p.hp = Math.min(p.maxHp, p.hp + 3);
      const buffed = Date.now() < this.buffUntil;
      const gain = (e.large ? 300 : (e.medium ? 100 : (14 + this.wave * 2))) * (buffed ? 2 : 1);
      this.addXp(gain);
      if (e.large) {
        this.ringEffect(e.group.position, 0xff2b4d, 12.5, 1.0);
        this.ringEffect(e.group.position, 0xffc857, 7.5, 0.8);
        this.ringEffect(e.group.position, 0xff5646, 4.5, 0.6);
        this.spawnParticles(new THREE.Vector3(e.group.position.x, 1.6, e.group.position.z), 0xffb3bd, 46, 8.5);
        this.spawnParticles(new THREE.Vector3(e.group.position.x, 1.0, e.group.position.z), 0xffd98a, 24, 6.0);
        this.shake = Math.max(this.shake, 0.5);
        flashScreen();
        toast(`击杀大型马桶人 · 能量 +${gain}${buffed ? '（2×加成）' : ''}`, 'good');
      } else if (e.medium) {
        this.ringEffect(e.group.position, 0xffc857, 8.5, 0.8);
        this.ringEffect(e.group.position, 0xff5646, 5.5, 0.6);
        this.spawnParticles(new THREE.Vector3(e.group.position.x, 1.1, e.group.position.z), 0xffd98a, 30, 6);
        this.shake = Math.max(this.shake, 0.25);
        toast(`击杀中型马桶人 · 能量 +${gain}${buffed ? '（2×加成）' : ''}`, 'good');
      } else {
        this.ringEffect(e.group.position, e.kind === 'toilet' ? 0xff4157 : 0x4fe3ff, 4.5, 0.5);
        this.spawnParticles(new THREE.Vector3(e.group.position.x, 0.7, e.group.position.z), 0xffb3bd, 12, 4);
      }
      AudioFX.die();
      this.updateHUD(true);
    }

    addXp(n) {
      const p = this.player;
      p.xp += n;
    }

    checkEvolve() {
      const p = this.player;
      const role = this.currentRole();
      const cur = this.currentStage();
      const need = cur.xpNext;
      if (!need || p.xp < need) return;
      // 监控人反寄生战车（Stage 4）满能量：不自动进化，弹出二选一分支选择
      if (role === 'cameraman' && p.stage === 4) {
        if (this.branchDefer > 0) return;
        if (!this.uiPaused && !this.evolving && !this.branchChoosing) this.openBranchChoice();
        return;
      }
      if (p.stage >= this.maxStage()) return;
      if (!this.uiPaused && !this.evolving) this.evolve();
    }

    openBranchChoice() {
      const p = this.player;
      if (this.currentRole() !== 'cameraman' || p.stage !== 4) return;
      const cur = this.currentStage();
      if (!cur.xpNext || p.xp < cur.xpNext) return;
      this.evolving = true;
      this.uiPaused = true;
      this.branchChoosing = true;
      AudioFX.evolve();
      showModal('modal-branch');
    }

    chooseBranch(branch) {
      const p = this.player;
      if (this.currentRole() !== 'cameraman' || p.stage !== 4) return;
      if (branch !== 'titan10' && branch !== 'proto1') return;
      const cur = this.currentStage();
      p.xp = Math.max(0, p.xp - (cur.xpNext || 0));
      p.branch = branch;
      this.role = branch;
      p.stage = 0;
      p.form = 1;
      p.flying = false;
      p.flyT = 0;
      p.flyOffset = 0;
      if (this.flyShadow) this.flyShadow.visible = false;
      p.pounce = null;
      p.arcY = 0;
      p.coreT = 0;
      p.skillCd = 0;
      p.skill2Cd = 0;
      p.attackCd = 0;
      p.punchT = 0;
      const data = stageData(0, branch);
      p.maxHp = data.hp;
      p.hp = data.hp;
      p.dmg = data.dmg;
      p.speed = data.speed;
      p.radius = data.radius;
      this.buildPlayerModel(0);

      const bm = document.getElementById('modal-branch');
      if (bm) bm.classList.add('hidden');
      this.branchChoosing = false;
      this.evolving = true;
      this.uiPaused = true;

      const isTitan = branch === 'titan10';
      const fxScale = isTitan ? 1.8 : 1.55;
      this.ringEffect(p.pos, isTitan ? 0x4fe3ff : 0xffc857, 12 * fxScale, 1.15);
      this.ringEffect(p.pos, 0x4fe3ff, 8 * fxScale, 0.85);
      this.ringEffect(p.pos, isTitan ? 0xa970ff : 0x7cecff, 5 * fxScale, 0.65);
      this.spawnParticles(new THREE.Vector3(p.pos.x, isTitan ? 2.2 : 1.8, p.pos.z), isTitan ? 0x9ff4ff : 0xffd98a, isTitan ? 46 : 36, isTitan ? 7.2 : 6.2);
      flashScreen();
      AudioFX.evolve();
      this.shake = isTitan ? 0.55 : 0.42;

      const title = $('#evolve-title');
      const desc = $('#evolve-desc');
      const stats = $('#evolve-stats');
      if (title) title.textContent = `进化：${isTitan ? '泰坦监控人1.0' : '原型机1号'}`;
      if (desc) desc.textContent = isTitan
        ? '反寄生战车之后的监控科技主力形态：身高 4m，双形态。F 切换持盾/空手：持盾盾击并减伤 50%；空手普攻手臂，K 核心喷射 3 秒蓝色粒子，L 飞扑敌人。'
        : '反寄生战车之后的扩展实验机：身高 3.2m，弱于泰坦监控人1.0。K 核心喷射 3 秒；L 固定高度飞行 6 秒，期间禁止攻击/技能，可闪避部分攻击。';
      if (stats) {
        stats.innerHTML = `
          <div class="evolve-stat"><b>${data.hp}</b><i>生命上限</i></div>
          <div class="evolve-stat"><b>${data.dmg}</b><i>基础伤害</i></div>
          <div class="evolve-stat"><b>${isTitan ? '4.0m' : '3.2m'}</b><i>身高</i></div>
        `;
      }
      syncRoleUI(branch, p.stage, p.form);
      const hr = $('#hud-role'); if (hr) hr.textContent = ROLE_NAMES[branch] || branch;
      const av = $('#hud-avatar'); if (av) av.textContent = isTitan ? '🛡️' : '🚀';
      this.updateStageUI();
      this.updateHUD(true);
      showModal('modal-evolve');
      saveNow(true);
      toast(isTitan ? '进化成功：泰坦监控人1.0（F 切换持盾/空手）' : '进化成功：原型机1号（K 核心 · L 飞行）', 'good');
    }

    evolve() {
      const p = this.player;
      if (p.stage >= this.maxStage()) return;
      const role = this.currentRole();
      const cur = this.currentStage();
      const nextStage = p.stage + 1;
      const next = stageData(nextStage, role);
      p.xp = Math.max(0, p.xp - (cur.xpNext || 0));
      p.stage = nextStage;
      p.maxHp = next.hp;
      p.hp = next.hp;
      p.dmg = next.dmg;
      p.speed = next.speed;
      p.radius = next.radius;
      if (role === 'titan10' && nextStage === 1) {
        p.flyHeight = 6.0;
        p.flying = false;
        p.flyOffset = 0;
        p.altInput = 0;
      }
      this.buildPlayerModel(p.stage);
      this.evolving = true;
      this.uiPaused = true;
      const isChariot = role === 'cameraman' && p.stage >= 4;
      const isSpider = role === 'cameraman' && p.stage === 3;
      const isBig = p.stage >= 2;
      const fxScale = isSpider ? 1.7 : (isChariot ? 1.65 : (isBig ? 1.25 : 1));
      this.ringEffect(p.pos, role === 'speakerman' ? 0xffc857 : 0x4fe3ff, 12 * fxScale, 1.1);
      this.ringEffect(p.pos, 0xffc857, 8 * fxScale, 0.8);
      this.ringEffect(p.pos, role === 'speakerman' ? 0x4fe3ff : 0xa970ff, 5 * fxScale, 0.6);
      this.spawnParticles(new THREE.Vector3(p.pos.x, isBig ? 1.6 : 1, p.pos.z), role === 'speakerman' ? 0xffd98a : 0x9ff4ff, Math.round(26 * (QUALITY[this.quality] || QUALITY.high).particles * (isSpider ? 1.8 : 1)), 6 + (isSpider ? 3 : 0));
      flashScreen();
      AudioFX.evolve();
      this.shake = isSpider ? 0.45 : 0.3;
      this.updateStageUI();
      this.updateHUD(true);

      const title = $('#evolve-title');
      const desc = $('#evolve-desc');
      const stats = $('#evolve-stats');
      const DESC_CAM = {
        1: '中型监控人：肩甲、背包、天线全部升级。更抗揍，也更疼。',
        2: '大型监控人：重装胸甲、红色主镜头、护腕全部上线。',
        3: '蜘蛛监控人：四条机械蛛腿、巨型蓝色主镜头、顶部信号炮。',
        4: '反寄生战车：双联机炮连射子弹，K 技能释放青蓝贯穿激光。继续攒满 3600 能量，即可在 Stage 5 二选一进化：泰坦监控人1.0 或 原型机1号。'
      };
      const DESC_SPK = {
        1: '中型音响人：肩部双扬声器 + 信号天线，音浪开始成形。',
        2: '大型音响人：四单元主音响头、双肩扬声器与功放背包全部上线——音响人线的终点形态。'
      };
      const DESC_TITAN = {
        1: '泰坦监控人1.0全胜：身高 4.7m，装甲与核心全面超载。新增手炮远程轰击（H，冷却 3.6 秒，落点范围爆炸），以及可调高度的持续飞行（U 起飞/降落，双指上下滑调整高度 2.6–12m）；飞行中可用手炮，近战与核心锁定。',
        2: '泰坦监控人3.0 王者归来（全新机体，不是战损形态）：身高 5.4m，右臂换成重力枪、左臂升级为改进型轨道炮，双肩加装机炮、背部装特斯拉线圈。普攻双肩机炮扫射（飞行中照样开火），K 核心喷射、L 重力枪把前方敌人拽到面前、H 轨道炮贯穿直线、U 起降。'
      };
      const DESC = role === 'speakerman' ? DESC_SPK : (role === 'titan10' ? DESC_TITAN : DESC_CAM);
      if (title) title.textContent = `进化：${next.name}`;
      if (desc) desc.textContent = DESC[p.stage] || '全面升级完成。';
      if (stats) {
        const pct = Math.max(1, Math.round((next.scale / cur.scale - 1) * 100));
        const thirdStat = isChariot
          ? `<div class="evolve-stat"><b>${next.speed}</b><i>移动速度</i></div>`
          : `<div class="evolve-stat"><b>+${pct}%</b><i>体型增幅</i></div>`;
        stats.innerHTML = `
          <div class="evolve-stat"><b>${next.hp}</b><i>生命上限</i></div>
          <div class="evolve-stat"><b>${next.dmg}</b><i>${isChariot ? '子弹伤害' : '近战伤害'}</i></div>
          ${thirdStat}
        `;
      }
      syncRoleUI(role, p.stage);
      const hrEvo = $('#hud-role');
      if (hrEvo) hrEvo.textContent = roleHudName(role, p.stage);
      showModal('modal-evolve');
      saveNow(true);
    }

    /* ---------- 敌人 ---------- */
    spawnEnemy(initial = false) {
      const p = this.player;
      const faction = (S.save && S.save.faction) || 'alliance';
      const kind = faction === 'empire' ? 'cameraman' : 'toilet';
      const pStage = p.stage || 0;

      // 大型马桶人：中型阶段（Stage 1）或第 4 波之后就会登场，击杀 +300 能量
      let isLarge = false;
      if (kind === 'toilet' && (pStage >= 1 || this.wave >= 4) && !initial) {
        let bigAlive = 0;
        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (!en.dying && en.large) bigAlive += 1;
        }
        const bigCap = Math.min(1 + Math.floor(this.wave / 5), 3);
        if (bigAlive < bigCap && Math.random() < (pStage >= 2 ? 0.34 : 0.2)) {
          isLarge = true;
          if (bigAlive === 0) toast('大型马桶人出现了 · 击杀 +300 能量', 'bad');
        }
      }
      // 中型马桶人：只在中型 / 大型（含蜘蛛）阶段刷新
      let isMedium = false;
      if (kind === 'toilet' && pStage >= 1 && !initial && !isLarge) {
        let medAlive = 0;
        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (!en.dying && en.medium) medAlive += 1;
        }
        const medCap = Math.min(2 + Math.floor(this.wave / 3), 5);
        if (medAlive < medCap && Math.random() < 0.42) isMedium = true;
      }

      let x = 0;
      let z = 0;
      for (let attempt = 0; attempt < 16; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 15 + Math.random() * 9;
        x = clamp(p.pos.x + Math.cos(ang) * dist, -ARENA + 3, ARENA - 3);
        z = clamp(p.pos.z + Math.sin(ang) * dist, -ARENA + 3, ARENA - 3);
        if (!this.pointBlocked(x, z, 1.1)) break;
      }

      const bucket = kind + (isLarge ? 'L' : (isMedium ? 'M' : ''));
      const pool = this.pool[bucket] || (this.pool[bucket] = []);
      let group = pool.pop();
      if (!group) {
        if (kind === 'toilet') {
          group = isLarge ? createToiletLarge() : (isMedium ? createToiletMedium() : createToilet());
        } else {
          group = createCameraman(0, { hostile: true });
          group.scale.multiplyScalar(0.62);
        }
        const blob = new THREE.Mesh(GEO.circle, M.blob);
        blob.rotation.x = -Math.PI / 2;
        const bs = isLarge ? 1.8 : (isMedium ? 1.25 : 0.85);
        blob.scale.set(bs, bs, bs);
        blob.position.y = 0.02;
        group.add(blob);
      }
      group.position.set(x, 0, z);
      group.rotation.set(0, Math.random() * Math.PI * 2, 0);
      group.scale.setScalar(kind === 'toilet' ? (isLarge ? 1.92 : (isMedium ? 1.34 : 0.84)) : 0.62);
      group.visible = true;
      const refs = group.userData.refs || {};
      if (refs.head) refs.head.rotation.set(0, 0, 0);
      if (refs.mouth) refs.mouth.scale.set(1, 1, 1);

      this.scene.add(group);
      const baseHp = Math.round(32 + this.wave * 4 + pStage * 18);
      const hp = isLarge
        ? Math.round((baseHp * 10.5) + 320)
        : (isMedium ? Math.round(baseHp * 4.2 + 60) : baseHp);
      const dmg = isLarge
        ? +(13 + this.wave * 1.3 + pStage * 2.8).toFixed(1)
        : (isMedium ? +(9 + this.wave * 0.9 + pStage * 2.2).toFixed(1) : +(6 + this.wave * 0.7 + pStage * 1.7).toFixed(1));
      this.enemies.push({
        group,
        kind,
        bucket,
        medium: isMedium,
        large: isLarge,
        xp: isLarge ? 300 : (isMedium ? 100 : null),
        hp,
        maxHp: hp,
        speed: Math.min((isLarge ? 2.55 : (isMedium ? 2.9 : 3.6)) + pStage * 0.12, isLarge ? 3.4 : 4.4),
        dmg,
        radius: isLarge ? 1.05 : (isMedium ? 0.74 : 0.48),
        attackCd: 1 + Math.random(),
        stun: 0,
        dying: false,
        dieT: 0,
        seed: Math.random() * 10,
        baseY: 0,
        pushX: 0,
        pushZ: 0,
        refs
      });

      this.ringEffect(new THREE.Vector3(x, 0, z), isLarge ? 0xff2b4d : (isMedium ? 0xffa53d : (kind === 'toilet' ? 0x8a2c3a : 0x2b7f95)), isLarge ? 5.2 : (isMedium ? 3.4 : 2.2), isLarge ? 1.0 : (isMedium ? 0.8 : 0.55));
      if (!initial) AudioFX.spawn();
    }

    nearestEnemy(maxDist) {
      let best = null;
      let bestD = maxDist;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dying) continue;
        const d = Math.hypot(e.group.position.x - this.player.pos.x, e.group.position.z - this.player.pos.z);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      return best;
    }

    updateEnemies(dt) {
      const p = this.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const g = e.group;

        if (e.dying) {
          e.dieT -= dt;
          g.rotation.x = Math.min(Math.PI / 2, g.rotation.x + dt * 3.4);
          g.position.y = Math.max(-0.6, g.position.y - dt * 0.7);
          if (e.dieT <= 0) {
            this.scene.remove(g);
            g.rotation.set(0, 0, 0);
            const pool = this.pool[e.bucket || e.kind] || (this.pool[e.bucket || e.kind] = []);
            if (pool.length < this.poolLimit) pool.push(g);
            this.enemies.splice(i, 1);
          }
          continue;
        }

        const bob = Math.abs(Math.sin(this.time * 6 + e.seed)) * 0.06;
        g.position.y = bob;

        if (e.stun > 0) {
          e.stun -= dt;
          g.rotation.z = Math.sin(this.time * 40) * 0.05;
          continue;
        }
        g.rotation.z *= 0.9;

        const dx = p.pos.x - g.position.x;
        const dz = p.pos.z - g.position.z;
        const dist = Math.hypot(dx, dz) || 0.0001;
        const dirX = dx / dist;
        const dirZ = dz / dist;

        e.attackCd -= dt;

        const reach = 1.85 + Math.max(0, (e.radius || 0.48) - 0.48);
        if (dist > reach) {
          let mx = dirX;
          let mz = dirZ;
          for (let j = 0; j < this.enemies.length; j++) {
            const o = this.enemies[j];
            if (o === e || o.dying) continue;
            const ox = g.position.x - o.group.position.x;
            const oz = g.position.z - o.group.position.z;
            const od2 = ox * ox + oz * oz;
            if (od2 > 0.001 && od2 < 1.7) {
              const od = Math.sqrt(od2);
              mx += (ox / od) * (1.3 - od) * 0.6;
              mz += (oz / od) * (1.3 - od) * 0.6;
            }
          }
          const len = Math.hypot(mx, mz) || 1;
          mx /= len;
          mz /= len;
          const step = e.speed * dt;
          g.position.x += (mx + e.pushX) * step;
          g.position.z += (mz + e.pushZ) * step;
        } else if (e.attackCd <= 0 && !p.dead) {
          e.attackCd = 1.5;
          this.damagePlayer(e.dmg, e);
        }

        e.pushX *= Math.pow(0.001, dt);
        e.pushZ *= Math.pow(0.001, dt);
        this.resolveCollisions(g.position, e.radius);

        g.rotation.y = Math.atan2(dirX, dirZ);

        const refs = e.refs;
        if (refs.head) refs.head.rotation.z = Math.sin(this.time * 3 + e.seed) * 0.12;
        if (refs.mouth && dist < 5) refs.mouth.scale.y = 1 + Math.sin(this.time * 9 + e.seed) * 0.18;
        if (refs.legL) {
          const sw = Math.sin(this.time * 8 + e.seed) * 0.5;
          refs.legL.rotation.x = sw;
          if (refs.legR) refs.legR.rotation.x = -sw;
          if (refs.armL) refs.armL.rotation.x = -sw;
          if (refs.armR) refs.armR.rotation.x = sw;
        }
      }
    }

    damagePlayer(dmg, source) {
      const p = this.player;
      if (p.dead || p.hurtT > 0) return;
      const role = this.currentRole();
      // 原型机1号飞行中：闪避地面敌人的近战攻击
      if (source && role === 'proto1' && (p.flying || p.flyOffset > 1.2)) {
        if (this.time - (p.lastDodgeToast || 0) > 1.2) {
          p.lastDodgeToast = this.time;
          toast('飞行闪避：地面攻击够不着你', 'good');
          this.spawnParticles(new THREE.Vector3(p.pos.x, p.pos.y + p.flyOffset + 1.5, p.pos.z), 0x7cecff, 8, 2.4);
        }
        return;
      }
      // 泰坦监控人1.0全胜：飞在空中，地面近战够不着
      if (source && role === 'titan10' && p.stage >= 1 && p.flying && p.flyOffset > 1.6) {
        if (this.time - (p.lastDodgeToast || 0) > 1.4) {
          p.lastDodgeToast = this.time;
          toast('全胜在低空：地面攻击打不到你', 'good');
          this.spawnParticles(new THREE.Vector3(p.pos.x, p.pos.y + p.flyOffset + 1.6, p.pos.z), 0x9ff4ff, 8, 2.4);
        }
        return;
      }
      let finalDmg = dmg;
      // 泰坦监控人1.0 持盾形态：盾牌格挡减伤 50%
      if (role === 'titan10' && p.form === 1) {
        finalDmg = Math.max(1, Math.round(dmg * 0.5));
        if (this.time - (p.lastBlockToast || 0) > 1.6) {
          p.lastBlockToast = this.time;
          toast('盾牌格挡：伤害 -50%', '');
          this.spawnParticles(new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 0.8, p.pos.y + 2.1, p.pos.z + Math.cos(p.yaw) * 0.8), 0x9ff4ff, 10, 3.0);
        }
      }
      p.hurtT = 0.7;
      p.hp -= finalDmg;
      p.regenT = 0;
      this.shake = Math.max(this.shake, 0.32);
      vignetteHit();
      AudioFX.hurt();
      if (source) {
        const dx = p.pos.x - source.group.position.x;
        const dz = p.pos.z - source.group.position.z;
        const d = Math.hypot(dx, dz) || 1;
        p.knock.set((dx / d) * 5, 0, (dz / d) * 5);
      }
      if (p.hp <= 0) {
        p.hp = 0;
        this.die();
      }
      this.updateHUD(true);
    }

    die() {
      const p = this.player;
      if (p.dead) return;
      p.dead = true;
      p.deaths += 1;
      this.endCoreChannel();
      p.flying = false;
      p.flyT = 0;
      p.flyOffset = 0;
      p.pounce = null;
      p.arcY = 0;
      AudioFX.die();
      if (p.group) {
        p.group.rotation.z = -0.9;
      }
      const faction = (S.save && S.save.faction) || 'alliance';
      const title = $('#death-title');
      const desc = $('#death-desc');
      if (title) title.textContent = faction === 'empire' ? '你被小型监控人拆了' : '你被马桶人啃了';
      if (desc) desc.textContent = `本局击杀 ${p.kills} 只，掉 10% 经验返回基地。阶段不会掉。`;
      saveNow(true);
      setTimeout(() => {
        if (!p.dead) return;
        $('#death-overlay').classList.remove('hidden');
      }, 650);
    }

    respawn() {
      const p = this.player;
      this.endCoreChannel();
      p.dead = false;
      p.hp = Math.round(p.maxHp * 0.6);
      p.xp = Math.floor(p.xp * 0.9);
      p.pos.set(0, 0, 0);
      p.knock.set(0, 0, 0);
      p.hurtT = 2;
      p.form = 1;
      p.flying = false;
      p.flyT = 0;
      p.flyOffset = 0;
      p.pounce = null;
      p.arcY = 0;
      p.skillCd = 0;
      p.skill2Cd = 0;
      p.cannonCd = 0;
      p.altInput = 0;
      if (p.group) {
        p.group.rotation.z = 0;
        p.group.position.set(0, 0, 0);
        p.group.visible = !this.firstPerson;
      }
      if (p.refs && p.refs.shield) p.refs.shield.visible = p.refs.hasShield !== false && p.form !== 2;
      if (p.refs && p.refs.jetFlames) p.refs.jetFlames.forEach((f) => { f.visible = false; });
      syncRoleUI(this.currentRole(), p.stage, p.form);
      this.updateStageUI();
      this.camYaw = 0;
      this.camPitch = 0.3;
      $('#death-overlay').classList.add('hidden');
      this.enemies.forEach((e) => {
        const d = Math.hypot(e.group.position.x, e.group.position.z);
        if (d < 12) {
          const a = Math.random() * Math.PI * 2;
          e.group.position.set(Math.cos(a) * 16, 0, Math.sin(a) * 16);
        }
      });
      this.updateHUD(true);
      toast('重新接入战场，监控信号恢复', 'good');
      saveNow(true);
    }

    updateWaves(dt) {
      if (this.inMatch) return;
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.wave += 1;
        this.waveTimer = 30;
        toast(`第 ${this.wave} 波 · 敌方增援抵达`, 'bad');
        AudioFX.spawn();
      }

      this.spawnTimer -= dt;
      const stageBonus = this.player.stage >= 3 ? 4 : (this.player.stage === 2 ? 1 : 0);
      const cap = Math.min(4 + Math.floor(this.wave * 1.4) + stageBonus, 17);
      let alive = 0;
      for (let i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dying) alive++;
      if (this.spawnTimer <= 0 && alive < cap) {
        this.spawnEnemy();
        this.spawnTimer = Math.max(1.2, 3.4 - this.wave * 0.14);
      }
    }

    /* ---------- 相机 ---------- */
    updateCamera(dt) {
      const p = this.player;
      const camRole = this.currentRole();
      const titan = camRole === 'titan10';
      const proto = camRole === 'proto1';
      const chariot = camRole === 'chariot' || (camRole === 'cameraman' && p.stage >= 4);
      const spider = camRole === 'cameraman' && p.stage === 3;

      if (this.firstPerson) {
        // 第一人称：镜头位于角色眼部，朝向由准星/拖动控制；飞行、飞扑高度同步
        const eye = this.eyeHeight();
        const px = p.pos.x;
        const py = p.pos.y + eye + (p.flyOffset || 0) + (p.arcY || 0) * 0.75;
        const pz = p.pos.z;
        this.camera.position.set(px, py, pz);
        if (Math.abs(this.camera.fov - 68) > 0.01) {
          this.camera.fov = 68;
          this.camera.updateProjectionMatrix();
        }
        if (this.shake > 0.001) {
          this.camera.position.x += (Math.random() - 0.5) * this.shake;
          this.camera.position.y += (Math.random() - 0.5) * this.shake;
          this.camera.position.z += (Math.random() - 0.5) * this.shake;
          this.shake *= Math.pow(0.001, dt);
        }
        const pitch = -(this.camPitch - 0.32) * 0.95;
        const cp = Math.cos(pitch);
        const lx = px - Math.sin(this.camYaw) * cp * 12;
        const ly = py + Math.sin(pitch) * 12;
        const lz = pz - Math.cos(this.camYaw) * cp * 12;
        this.camera.lookAt(lx, ly, lz);
      } else {
        if (Math.abs(this.camera.fov - 58) > 0.01) {
          this.camera.fov = 58;
          this.camera.updateProjectionMatrix();
        }
        const tallV = titan && p.stage >= 1;
        const baseY = tallV ? 2.9 : (titan ? 2.35 : (proto ? 1.85 : (chariot ? 1.55 : (spider ? 1.75 : 1.15 + p.stage * 0.18))));
        const targetY = baseY + p.pos.y + (p.flyOffset || 0) + (p.arcY || 0) * 0.8;
        const zoom = tallV ? 1.98 : (titan ? 1.72 : (proto ? 1.48 : (chariot ? 1.35 : (spider ? 1.62 : 1))));
        const dist = this.camDist * zoom;
        const cosP = Math.cos(this.camPitch);
        const offX = Math.sin(this.camYaw) * cosP * dist;
        const offY = Math.sin(this.camPitch) * dist + 0.6;
        const offZ = Math.cos(this.camYaw) * cosP * dist;

        const desired = new THREE.Vector3(p.pos.x + offX, targetY + offY, p.pos.z + offZ);
        if (desired.y < 0.55) desired.y = 0.55;

        const lerp = 1 - Math.pow(0.0008, dt);
        this.camera.position.lerp(desired, lerp);

        if (this.shake > 0.001) {
          this.camera.position.x += (Math.random() - 0.5) * this.shake;
          this.camera.position.y += (Math.random() - 0.5) * this.shake;
          this.camera.position.z += (Math.random() - 0.5) * this.shake;
          this.shake *= Math.pow(0.001, dt);
        }

        this.camera.lookAt(p.pos.x, targetY + 0.1, p.pos.z);
      }

      if (this.sun) {
        this.sun.position.set(p.pos.x - 14, 24, p.pos.z + 12);
        this.sun.target.position.set(p.pos.x, 0, p.pos.z);
        this.sun.target.updateMatrixWorld();
      }
    }

    /* ---------- 特效 ---------- */
    ringEffect(pos, color, radius, dur) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(GEO.ring, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pos.x, 0.07, pos.z);
      mesh.scale.setScalar(0.4);
      this.scene.add(mesh);
      this.effects.push({ mesh, t: 0, dur, radius });
    }

    updateEffects(dt) {
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const fx = this.effects[i];
        fx.t += dt;
        const k = fx.t / fx.dur;
        if (fx.kind === 'beam') {
          const fade = Math.max(0, 1 - k);
          const pulse = 0.75 + 0.55 * Math.sin(k * Math.PI);
          fx.parts.forEach((part) => {
            part.material.opacity = part.userData.baseOpacity * fade;
            const s = part.userData.baseScale * pulse;
            part.scale.x = s;
            part.scale.y = s;
          });
          if (k >= 1) {
            this.scene.remove(fx.mesh);
            fx.parts.forEach((part) => part.material.dispose());
            this.effects.splice(i, 1);
          }
          continue;
        }
        const scale = 0.4 + k * fx.radius;
        fx.mesh.scale.setScalar(scale);
        fx.mesh.material.opacity = Math.max(0, (1 - k) * 0.9);
        if (k >= 1) {
          this.scene.remove(fx.mesh);
          fx.mesh.material.dispose();
          this.effects.splice(i, 1);
        }
      }
    }

    spawnParticles(pos, color, count, power) {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
        const m = new THREE.Mesh(GEO.box, mat);
        m.scale.setScalar(0.05 + Math.random() * 0.07);
        m.position.copy(pos);
        this.scene.add(m);
        const v = new THREE.Vector3(
          (Math.random() - 0.5) * power,
          Math.random() * power * 0.8,
          (Math.random() - 0.5) * power
        );
        this.particles.push({ mesh: m, v, life: 0.45 + Math.random() * 0.45, maxLife: 0.9 });
      }
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.scene.remove(pt.mesh);
          pt.mesh.material.dispose();
          this.particles.splice(i, 1);
          continue;
        }
        if (!pt.smoke) pt.v.y -= 7 * dt;
        pt.mesh.position.addScaledVector(pt.v, dt);
        if (pt.grow) pt.mesh.scale.addScalar(dt * pt.grow);
        else pt.mesh.rotation.x += dt * 4;
        pt.mesh.material.opacity = Math.max(0, (pt.life / pt.maxLife) * (pt.smoke ? 0.5 : 1));
      }
    }

    /* ---------- HUD ---------- */
    updateHUD(force = false) {
      const p = this.player;
      const hpBar = $('#hud-hp');
      const hpText = $('#hud-hp-text');
      const xpBar = $('#hud-xp');
      const xpText = $('#hud-xp-text');

      if (hpBar) hpBar.style.width = `${clamp((p.hp / p.maxHp) * 100, 0, 100)}%`;
      if (hpText) hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

      const curStage = this.currentStage();
      const xpNext = curStage.xpNext;
      if (xpBar) xpBar.style.width = xpNext ? `${clamp((p.xp / xpNext) * 100, 0, 100)}%` : '100%';
      if (xpText) xpText.textContent = xpNext ? ((this.currentRole() === 'cameraman' && p.stage === 4 && p.xp >= xpNext) ? '可进化 · 二选一分支' : `${Math.floor(p.xp)} / ${xpNext} 能量`) : 'MAX 完全体';

      const waveEl = $('#hud-wave');
      const killsEl = $('#hud-kills');
      const timeEl = $('#hud-time');
      if (waveEl) waveEl.textContent = this.wave;
      if (killsEl) killsEl.textContent = p.kills;
      if (timeEl) timeEl.textContent = fmtTime(this.sessionTime + this.playBase);

      const cdEl = $('#skill-cd');
      if (cdEl) {
        const ratio = p.skillCd / SKILL_CD;
        cdEl.style.setProperty('--p', ratio.toFixed(3));
        cdEl.classList.toggle('active', p.skillCd > 0);
      }
      const cd2El = $('#skill2-cd');
      if (cd2El) {
        const max2 = Math.max(1, p.skill2CdMax || 9);
        const ratio2 = clamp(p.skill2Cd / max2, 0, 1);
        cd2El.style.setProperty('--p', ratio2.toFixed(3));
        cd2El.classList.toggle('active', p.skill2Cd > 0);
      }
      const cd3El = $('#skill3-cd');
      if (cd3El) {
        const max3 = Math.max(1, p.cannonCdMax || CANNON_CD);
        const ratio3 = clamp((p.cannonCd || 0) / max3, 0, 1);
        cd3El.style.setProperty('--p', ratio3.toFixed(3));
        cd3El.classList.toggle('active', (p.cannonCd || 0) > 0);
      }
      if (p && this.currentRole() === 'titan10' && p.stage >= 1) this.updateStageUI();


      if (force) this.updateStageUI();
      this.updateMultiplayerUI();
    }

    /* ---------- 渲染 / 尺寸 ---------- */
    render() {
      this.renderer.render(this.scene, this.camera);
    }

    resize() {
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  /* ==================== 泰坦电视 2.5 动态屏幕 ==================== */
  function drawTvScreen(tv) {
    const { ctx, canvas, tex } = tv;
    const w = canvas.width;
    const h = canvas.height;
    tv.mode = (tv.mode + 1) % 5;

    if (tv.mode === 0) {
      // 强干扰雪花
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() * 255;
        d[i] = v * 0.5;
        d[i + 1] = v * 0.9;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    } else if (tv.mode <= 2) {
      // 锁定目标界面
      ctx.fillStyle = '#04121c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4fe3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 22 + tv.mode * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = 'rgba(79,227,255,0.22)';
      const y = (Date.now() / 7) % h;
      ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = '#9ff4ff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TV 2.5', w / 2, h - 14);
    } else if (tv.mode === 3) {
      // 信号告警
      ctx.fillStyle = '#150409';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff4157';
      ctx.fillRect(0, h / 2 - 4, w, 8);
      ctx.fillStyle = '#ffd7db';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SIGNAL LOCKED', w / 2, h / 2 - 20);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('TV-TITAN 2.5', w / 2, h / 2 + 28);
    } else {
      // 彩条 + 扫描线
      ctx.fillStyle = '#050a12';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(79,227,255,0.55)' : 'rgba(169,112,255,0.55)';
        ctx.fillRect(i * (w / 8), 0, w / 16, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let yy = 0; yy < h; yy += 4) ctx.fillRect(0, yy, w, 1.5);
    }
    tex.needsUpdate = true;
  }

  /* ==================== 工具：文字精灵 / 随机 ==================== */
  function makeTextSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = 'bold 46px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(79,227,255,0.9)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#8fefff';
    ctx.fillText(text, 256, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }));
    sprite.scale.set(5.4, 1.35, 1);
    return sprite;
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ==================== DOM 特效 ==================== */
  function flashScreen() {
    const el = $('#flash');
    if (!el) return;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    setTimeout(() => el.classList.remove('on'), 460);
  }

  function vignetteHit() {
    const el = $('#vignette');
    if (!el) return;
    el.classList.add('on');
    setTimeout(() => el.classList.remove('on'), 220);
  }

  /* ==================== 弹窗 ==================== */
  function showModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    if (S.game) S.game.refreshPauseState();
  }

  function hideModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    if (S.game) {
      if (id === 'modal-evolve') S.game.evolving = false;
      if (id === 'modal-branch') {
        S.game.evolving = false;
        S.game.branchChoosing = false;
        S.game.branchDefer = 5.0; // 关掉分支弹窗后稍后再提醒，不卡死
      }
      S.game.refreshPauseState();
    }
  }

  // 画质档
  Game.prototype.applyQuality = function (q) {
    const preset = QUALITY[q] || QUALITY.high;
    this.quality = QUALITY[q] ? q : 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pr));
    this.renderer.shadowMap.enabled = !!preset.shadow;
    if (this.sun) {
      this.sun.castShadow = !!preset.shadow;
      const size = preset.shadowSize;
      if (this.sun.shadow.mapSize.width !== size) {
        this.sun.shadow.mapSize.set(size, size);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    }
    if (this.scene && this.scene.fog) this.scene.fog.far = preset.fogFar;
    const btn = document.getElementById('btn-quality');
    if (btn) btn.textContent = preset.label;
    if (this.canvas && this.camera) this.resize();
  };

  Game.prototype.cycleQuality = function () {
    const order = ['high', 'balanced', 'low'];
    const next = order[(order.indexOf(this.quality) + 1) % order.length];
    S.quality = next;
    try { localStorage.setItem('sk_quality', next); } catch (e) { /* ignore */ }
    this.applyQuality(next);
    AudioFX.ui();
    toast(`画质已切换：${QUALITY[next].label}（${next === 'high' ? '最高清晰度' : next === 'balanced' ? '清晰与帧率平衡' : '优先帧率与省电'}）`, '');
  };

  // 泰坦动态细节：电视干扰屏 / 核心闪烁 / 推进器 / 超战损火花与黑烟

  /* ==================== 联机 / 特殊点 / 管理员扩展 ==================== */
  function lerpAngleG(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * t;
  }

  function makeRemoteLabel(name, faction, role, stage) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 140;
    const c = cv.getContext('2d');
    const ally = (faction || 'alliance') !== 'empire';
    const col = ally ? '#7fe9ff' : '#ffd98a';
    c.font = '900 50px "Noto Sans SC", "PingFang SC", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.75)';
    const nm = String(name || '玩家').slice(0, 12);
    c.strokeText(nm, 256, 48); c.fillStyle = col; c.fillText(nm, 256, 48);
    c.font = '700 26px "Noto Sans SC", "PingFang SC", sans-serif';
    const sub = (ally ? '联盟' : '帝国') + ' · ' + stageName(stage, role);
    c.strokeText(sub, 256, 100); c.fillStyle = 'rgba(230,241,251,0.9)'; c.fillText(sub, 256, 100);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(4.2, 1.15, 1);
    sp.renderOrder = 20;
    return sp;
  }

  function updateMatchPill(g) {
    const pill = $('#match-pill');
    if (!pill) return;
    if (!g || !g.inMatch || !g.match) { pill.classList.add('hidden'); return; }
    const m = g.match;
    const left = Math.max(0, Math.ceil(((m.endsAt || 0) - Date.now()) / 1000));
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    pill.textContent = `${m.mode || '1v1'} · 蓝队 ${m.scoreA || 0} : ${m.scoreB || 0} 红队 · 先 ${m.killsToWin || 3} 杀 · ${mm}:${ss}`;
    pill.classList.remove('hidden');
  }

  Game.prototype.initMultiplayerScene = function () {
    this.remotePlayers = new Map();
    this.remotesGroup = new THREE.Group();
    this.scene.add(this.remotesGroup);
    this.projectiles = [];
    this.pvpEnabled = (function () { try { return localStorage.getItem('sk_pvp') !== '0'; } catch (e) { return true; } })();
    this.match = null;
    this.inMatch = false;
    this.buffUntil = 0;
    this.specialReadyUntil = 0;
    this.specialHits = 0;
    this.testModel = null;
    this.remoteMissT = 0;
    this.buildSpecialTerminal();
  };

  /* 地图左上角特殊点（-X / -Z 角落）：仅小型音响人可激活 */
  Game.prototype.buildSpecialTerminal = function () {
    const sx = -ARENA + 4.4, sz = -ARENA + 4.4;
    // 清掉角落附近碰撞体，保证特殊点可到达
    this.colliders = (this.colliders || []).filter((c) => {
      const cx = Math.max(c.minX, Math.min(sx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(sz, c.maxZ));
      return Math.hypot(sx - cx, sz - cz) > 4.2;
    });
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x181d26, roughness: 0.55, metalness: 0.6 });
    const armor = new THREE.MeshStandardMaterial({ color: 0x39424f, roughness: 0.4, metalness: 0.75 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc857, roughness: 0.35, metalness: 0.8, emissive: 0x5a3a00, emissiveIntensity: 0.6 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x2a7f96, transparent: true, opacity: 0.8 });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x4fe3ff });

    addCyl(g, 1.15, 0.26, 0, 0.13, 0, dark);
    addCyl(g, 0.82, 0.34, 0, 0.42, 0, armor);
    addBox(g, 1.6, 1.7, 0.56, 0, 1.4, 0, dark);
    const screen = addBox(g, 1.24, 0.94, 0.07, 0, 1.52, 0.3, screenMat);
    addBox(g, 1.36, 0.12, 0.26, 0, 2.32, 0.02, gold);
    addBox(g, 0.14, 0.12, 0.12, -0.62, 0.78, 0.3, cyan);
    addBox(g, 0.14, 0.12, 0.12, 0.62, 0.78, 0.3, cyan);
    addCyl(g, 0.05, 0.86, 0.55, 2.7, -0.12, gold);
    addSphere(g, 0.13, 0.55, 3.15, -0.12, new THREE.MeshBasicMaterial({ color: 0xff5a5a }));

    const label = makeTextSprite('旧终端 // OFFLINE');
    label.position.set(0, 3.85, 0);
    label.scale.set(4.4, 1.1, 1);
    g.add(label);

    g.position.set(sx, 0, sz);
    g.rotation.y = Math.PI * 0.25;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    this.scene.add(g);
    this.specialPoint = { group: g, x: sx, z: sz, screenMat };

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.15, 48),
      new THREE.MeshBasicMaterial({ color: 0xff9f43, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sx, 0.04, sz);
    this.scene.add(ring);
    this.specialRing = ring;
  };

  Game.prototype.specialPointInRange = function () {
    const sp = this.specialPoint;
    if (!sp) return false;
    const p = this.player;
    return Math.hypot(p.pos.x - sp.x, p.pos.z - sp.z) <= 3.6;
  };

  /* 只有小型音响人（stage 0）能打特殊点；10 下后 30 秒窗口 */
  Game.prototype.hitSpecialPoint = function () {
    if (!this.specialPointInRange()) return false;
    const p = this.player;
    if (this.role !== 'speakerman' || p.stage !== 0) {
      if (this.time - (this._spWarnT || -9) > 2.5) {
        this._spWarnT = this.time;
        toast('特殊点只响应「小型音响人」的攻击', 'bad');
      }
      return true;
    }
    const sp = this.specialPoint;
    this.specialHits += 1;
    const hits = this.specialHits;
    if (sp.screenMat) sp.screenMat.color.setHex(hits >= 10 ? 0xffc857 : 0xff9f43);
    this.ringEffect(new THREE.Vector3(sp.x, 1.3, sp.z), hits >= 10 ? 0xffc857 : 0xff9f43, 2.6, 0.4);
    this.spawnParticles(new THREE.Vector3(sp.x, 1.6, sp.z), 0xffc857, 9, 3.2);
    flashScreen();
    AudioFX.hit();
    if (hits >= 10) {
      this.specialHits = 0;
      this.specialReadyUntil = this.time + 30;
      toast('特殊点已打满 10 下！30 秒内使用任意技能开启管理员入口', 'good');
    } else {
      toast(`特殊点受击 ${hits} / 10`, '');
    }
    return true;
  };

  /* 30 秒窗口内用技能（或攻击）→ 才显示左上角管理员密码输入框 */
  Game.prototype.tryOpenAdminGate = function () {
    if (!(this.specialReadyUntil > this.time)) return false;
    const p = this.player;
    if (this.role !== 'speakerman' || p.stage !== 0) return false;
    this.specialReadyUntil = 0;
    const sp = this.specialPoint;
    if (sp && sp.screenMat) sp.screenMat.color.setHex(0x4fe3ff);
    this.ringEffect(new THREE.Vector3(sp.x, 1.4, sp.z), 0xffc857, 5, 0.8);
    if (typeof unlockAdminGate === 'function') unlockAdminGate();
    return true;
  };

  Game.prototype.updateSpecialPoint = function (dt) {
    const sp = this.specialPoint;
    if (!sp) return;
    const ready = this.specialReadyUntil > this.time;
    if (sp.screenMat) sp.screenMat.opacity = 0.72 + Math.sin(this.time * (ready ? 12 : 4)) * 0.22;
    if (this.specialRing) {
      this.specialRing.rotation.z += dt * 0.6;
      this.specialRing.material.opacity = ready ? (0.55 + Math.sin(this.time * 10) * 0.3) : 0.45;
      this.specialRing.material.color.setHex(ready ? 0xffc857 : 0xff9f43);
    }
  };

  /* 蜘蛛监控人远程主炮 */
  Game.prototype.fireSpiderShot = function () {
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    let best = null, bestD = 24;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const d = Math.hypot(e.group.position.x - p.pos.x, e.group.position.z - p.pos.z);
      if (d < bestD && d > 0.7) { bestD = d; best = e.group.position; }
    }
    if (best) {
      dir.set(best.x - p.pos.x, 0, best.z - p.pos.z).normalize();
      p.targetYaw = Math.atan2(dir.x, dir.z);
      p.yaw = p.targetYaw;
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0x4fe3ff });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.35 }));
    halo.scale.setScalar(2.3);
    mesh.add(halo);
    mesh.position.set(p.pos.x + dir.x * 1.3, 1.55, p.pos.z + dir.z * 1.3);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, dir, speed: 38, life: 0.95, dmg: Math.max(6, Math.round(p.dmg * 0.95)), remoteTry: new Set() });
    this.ringEffect(new THREE.Vector3(mesh.position.x, 1.55, mesh.position.z), 0x4fe3ff, 2.0, 0.28);
    AudioFX.hit();
  };

  /* 反寄生战车：普攻子弹（双联机炮交替） */
  Game.prototype.fireChariotBullet = function () {
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    let best = null, bestD = 26;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - p.pos.x;
      const dz = e.group.position.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD && d > 0.7) { bestD = d; best = e.group.position; }
    }
    if (best) {
      dir.set(best.x - p.pos.x, 0, best.z - p.pos.z).normalize();
      p.targetYaw = Math.atan2(dir.x, dir.z);
      p.yaw = p.targetYaw;
    }
    this._chariotSide = -(this._chariotSide || 1); // 左右机炮交替
    const side = this._chariotSide;
    const perp = new THREE.Vector3(dir.z, 0, -dir.x);
    const ox = p.pos.x + dir.x * 1.85 + perp.x * side * 0.34;
    const oz = p.pos.z + dir.z * 1.85 + perp.z * side * 0.34;
    const oy = 1.86;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    const mesh = new THREE.Mesh(GEO.box, mat);
    mesh.scale.set(0.11, 0.11, 0.78);
    mesh.position.set(ox, oy, oz);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    const halo = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.4, depthWrite: false }));
    halo.scale.set(1.9, 1.9, 1.15);
    mesh.add(halo);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, dir, speed: 52, life: 1.05, dmg: Math.max(8, Math.round(p.dmg)), kind: 'bullet', remoteTry: new Set() });
    this.spawnParticles(new THREE.Vector3(ox, oy, oz), 0xffe27a, 3, 2.2);
    this.shake = Math.max(this.shake, 0.035);
  };

  /* 反寄生战车技能：青蓝贯穿激光（直线范围伤害 + 眩晕） */
  Game.prototype.fireChariotLaser = function () {
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    let best = null, bestD = 30;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - p.pos.x;
      const dz = e.group.position.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD && d > 0.7) { bestD = d; best = e.group.position; }
    }
    if (best) {
      dir.set(best.x - p.pos.x, 0, best.z - p.pos.z).normalize();
      p.targetYaw = Math.atan2(dir.x, dir.z);
      p.yaw = p.targetYaw;
    }
    const LASER_LEN = 26;
    const originX = p.pos.x + dir.x * 2.15;
    const originZ = p.pos.z + dir.z * 2.15;
    const originY = 1.9;
    const dmg = Math.max(40, Math.round(p.dmg * 3.4));
    // 光束：外层青光 + 中层青蓝 + 白色核心
    const beam = new THREE.Group();
    const mats = [];
    const mkPart = (w, h, len, color, opacity) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(GEO.box, mat);
      m.scale.set(w, h, len);
      m.userData = { baseOpacity: opacity, baseScale: w, baseH: h };
      beam.add(m);
      mats.push(m);
      return m;
    };
    mkPart(0.72, 0.72, LASER_LEN, 0x4fe3ff, 0.24);
    mkPart(0.3, 0.3, LASER_LEN, 0x8ff4ff, 0.6);
    mkPart(0.11, 0.11, LASER_LEN, 0xffffff, 0.95);
    beam.position.set(originX + dir.x * (LASER_LEN / 2), originY, originZ + dir.z * (LASER_LEN / 2));
    beam.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(beam);
    this.effects.push({ kind: 'beam', mesh: beam, parts: mats, t: 0, dur: 0.42 });
    // 贯穿判定：沿射线方向，宽度 1.7
    let hits = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - originX;
      const dz = e.group.position.z - originZ;
      const along = dx * dir.x + dz * dir.z;
      const perp = Math.abs(dx * dir.z - dz * dir.x);
      if (along < -0.6 || along > LASER_LEN || perp > 1.7 + (e.radius || 0.5)) continue;
      e.stun = Math.max(e.stun || 0, 1.6);
      this.hitEnemy(e, dmg, dir.x, dir.z);
      this.spawnParticles(new THREE.Vector3(e.group.position.x, 1.1, e.group.position.z), 0x8ff4ff, 8, 3.2);
      hits += 1;
    }
    this.hitRemoteLaser(originX, originZ, dir, LASER_LEN, dmg);
    this.spawnParticles(new THREE.Vector3(originX, originY, originZ), 0x9ff4ff, 12, 5);
    this.ringEffect(new THREE.Vector3(p.pos.x + dir.x * 2, p.pos.z + dir.z * 2), 0x4fe3ff, 4.2, 0.55);
    flashScreen();
    this.shake = Math.max(this.shake, 0.34);
    AudioFX.hit();
    toast(hits > 0 ? `反寄生激光贯穿 ${hits} 个目标` : '反寄生激光已发射', 'good');
  };

  Game.prototype.updateProjectiles = function (dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.mesh.position.addScaledVector(pr.dir, pr.speed * dt);
      let dead = pr.life <= 0 || Math.abs(pr.mesh.position.x) > ARENA + 4 || Math.abs(pr.mesh.position.z) > ARENA + 4;
      if (!dead && pr.kind === 'bullet' && this.pointBlocked(pr.mesh.position.x, pr.mesh.position.z, 0.12)) {
        this.spawnParticles(pr.mesh.position.clone(), 0xffe27a, 5, 2.4);
        dead = true;
      }
      if (!dead && pr.kind === 'cannon' && (this.pointBlocked(pr.mesh.position.x, pr.mesh.position.z, 0.2) || pr.mesh.position.y < 0.25)) {
        this.cannonBlast(pr.mesh.position.clone(), pr.dmg);
        dead = true;
      }
      let hit = false;
      if (!dead) {
        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (e.dying) continue;
          const d = Math.hypot(e.group.position.x - pr.mesh.position.x, e.group.position.z - pr.mesh.position.z);
          if (d < (e.radius || 0.5) + 0.85) {
            if (pr.kind === 'cannon') {
              this.cannonBlast(pr.mesh.position.clone(), pr.dmg);
            } else {
              this.hitEnemy(e, pr.dmg, pr.dir.x, pr.dir.z);
              this.spawnParticles(new THREE.Vector3(pr.mesh.position.x, 1.3, pr.mesh.position.z), pr.kind === 'bullet' ? 0xffe27a : 0x4fe3ff, pr.kind === 'bullet' ? 6 : 10, 3);
            }
            hit = true;
            break;
          }
        }
      }
      if (!dead && !hit && this.remotePlayers && this.remotePlayers.size) {
        for (const [id, r] of this.remotePlayers) {
          if (pr.remoteTry.has(id)) continue;
          if (!this.remotePvpEligible(r.data)) continue;
          const rtx = r.targetX != null ? r.targetX : r.x;
          const rtz = r.targetZ != null ? r.targetZ : r.z;
          const d = Math.hypot(rtx - pr.mesh.position.x, rtz - pr.mesh.position.z);
          if (d < 1.3) {
            pr.remoteTry.add(id);
            if (typeof MP !== 'undefined') MP.sendPvpHit(id, pr.dmg, pr.kind === 'bullet' ? 'bullet' : (pr.kind === 'cannon' ? 'cannon' : 'spiderShot'));
            this.spawnParticles(new THREE.Vector3(pr.mesh.position.x, 1.3, pr.mesh.position.z), pr.kind === 'bullet' ? 0xffe27a : 0x4fe3ff, 8, 2.5);
          }
        }
      }
      if (!hit && pr.kind === 'cannon' && pr.life <= 0) {
        this.cannonBlast(pr.mesh.position.clone(), pr.dmg);
        hit = true;
      }
      if (dead || hit) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  };

  Game.prototype.remotePvpEligible = function (pl) {
    if (!pl || !this.pvpEnabled || !pl.pvp) return false;
    const myId = S.account && S.account.id;
    if (this.inMatch && this.match) {
      const myTeam = this.match.team || ((this.match.members || []).find((m) => m.id === myId) || {}).team;
      const th = (this.match.members || []).find((m) => m.id === pl.id) || {};
      if (!th.team || th.team === myTeam) return false;
      return true;
    }
    const myFaction = (S.save && S.save.faction) || 'alliance';
    if ((pl.faction || 'alliance') === myFaction && (Number(pl.stage) || 0) < 3) return false;
    return true;
  };

  Game.prototype.hitRemoteMelee = function () {
    if (!this.remotePlayers || !this.remotePlayers.size) return;
    const p = this.player;
    const role = this.currentRole();
    let range = 2.6 + p.stage * 0.5;
    let arc = 1.15;
    if (role === 'titan10') { range = p.form === 1 ? 5.2 : 4.6; arc = p.form === 1 ? 1.35 : 1.1; }
    else if (role === 'proto1') { range = 4.0; }
    for (const [id, r] of this.remotePlayers) {
      if (!this.remotePvpEligible(r.data)) continue;
      const tx = r.targetX != null ? r.targetX : r.x;
      const tz = r.targetZ != null ? r.targetZ : r.z;
      const dx = tx - p.pos.x, dz = tz - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range) continue;
      const toAng = Math.atan2(dx, dz);
      const diff = Math.abs(Math.atan2(Math.sin(toAng - p.yaw), Math.cos(toAng - p.yaw)));
      if (diff > arc) continue;
      if (typeof MP !== 'undefined') MP.sendPvpHit(id, p.dmg, 'melee');
    }
  };

  Game.prototype.hitRemoteSkill = function (radius) {
    if (!this.remotePlayers || !this.remotePlayers.size) return;
    const p = this.player;
    for (const [id, r] of this.remotePlayers) {
      if (!this.remotePvpEligible(r.data)) continue;
      const tx = r.targetX != null ? r.targetX : r.x;
      const tz = r.targetZ != null ? r.targetZ : r.z;
      const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
      if (d > radius) continue;
      if (typeof MP !== 'undefined') MP.sendPvpHit(id, 16 + p.stage * 10, 'skill');
    }
  };

  Game.prototype.hitRemoteLaser = function (originX, originZ, dir, len, dmg) {
    if (!this.remotePlayers || !this.remotePlayers.size) return;
    for (const [id, r] of this.remotePlayers) {
      if (!this.remotePvpEligible(r.data)) continue;
      const tx = r.targetX != null ? r.targetX : r.x;
      const tz = r.targetZ != null ? r.targetZ : r.z;
      const dx = tx - originX, dz = tz - originZ;
      const along = dx * dir.x + dz * dir.z;
      const perp = Math.abs(dx * dir.z - dz * dir.x);
      if (along < -0.6 || along > len || perp > 2.0) continue;
      if (typeof MP !== 'undefined') MP.sendPvpHit(id, dmg, 'laser');
    }
  };

  /* ==================== 泰坦监控人1.0全胜：手炮 / 可调高度飞行 ==================== */
  Game.prototype.isVictoryTitan = function () {
    return this.currentRole() === 'titan10' && (this.player.stage || 0) >= 1;
  };

  Game.prototype.useSkill3 = function () {
    const p = this.player;
    if (!this.running || this.paused || this.uiPaused || p.dead) return;
    if (!this.isVictoryTitan()) return;
    if (p.cannonCd > 0) return;
    if (p.pounce) return;
    if ((p.stage || 0) >= 2) {
      p.cannonCd = 5.0;
      p.cannonCdMax = 5.0;
      this.fireRailgun();
      return;
    }
    p.cannonCd = CANNON_CD;
    p.cannonCdMax = CANNON_CD;
    this.fireHandCannon();
  };

  Game.prototype.fireHandCannon = function () {
    const p = this.player;
    const origin = new THREE.Vector3();
    if (p.refs && p.refs.cannonMuzzle) {
      p.refs.cannonMuzzle.getWorldPosition(origin);
    } else {
      origin.set(p.pos.x + Math.sin(p.yaw) * 1.2, p.pos.y + p.flyOffset + 2.1, p.pos.z + Math.cos(p.yaw) * 1.2);
    }
    // 自动锁定 34 米内最近敌人
    let best = null, bestD = 34;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const d = Math.hypot(e.group.position.x - p.pos.x, e.group.position.z - p.pos.z);
      if (d < bestD && d > 0.8) { bestD = d; best = e.group.position; }
    }
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    if (best) {
      dir.set(best.x - origin.x, 1.15 - origin.y, best.z - origin.z).normalize();
      p.targetYaw = Math.atan2(best.x - p.pos.x, best.z - p.pos.z);
      p.yaw = p.targetYaw;
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    const shell = new THREE.Mesh(GEO.sphere, mat);
    shell.scale.setScalar(0.3);
    const halo = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.45, depthWrite: false }));
    halo.scale.setScalar(2.4);
    shell.add(halo);
    shell.position.copy(origin);
    this.scene.add(shell);
    const dmg = Math.max(60, Math.round(p.dmg * 2.4));
    this.projectiles.push({ mesh: shell, dir, speed: 46, life: 1.25, dmg, kind: 'cannon', remoteTry: new Set() });
    this.spawnParticles(origin.clone(), 0xffe27a, 14, 4.4);
    this.ringEffect(new THREE.Vector3(origin.x, 0.09, origin.z), 0xffc857, 2.6, 0.3);
    // 后坐力
    p.pos.x -= dir.x * 0.22;
    p.pos.z -= dir.z * 0.22;
    this.shake = Math.max(this.shake, 0.3);
    AudioFX.skill();
    toast(best ? '手炮锁定开火！' : '手炮向前方轰击', '');
  };

  Game.prototype.cannonBlast = function (pos, dmg) {
    const radius = 3.0;
    this.ringEffect(new THREE.Vector3(pos.x, 0.1, pos.z), 0xffe27a, radius * 2.1, 0.5);
    this.ringEffect(new THREE.Vector3(pos.x, 0.12, pos.z), 0x9ff4ff, radius * 1.35, 0.4);
    this.spawnParticles(new THREE.Vector3(pos.x, Math.max(1.0, pos.y), pos.z), 0xffe27a, 24, 7.0);
    this.spawnParticles(new THREE.Vector3(pos.x, Math.max(1.0, pos.y), pos.z), 0x9ff4ff, 12, 5.0);
    this.shake = Math.max(this.shake, 0.36);
    AudioFX.hit();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - pos.x;
      const dz = e.group.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > radius + (e.radius || 0.5)) continue;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      this.hitEnemy(e, d <= 1.4 ? dmg : Math.round(dmg * 0.72), nx * 1.1, nz * 1.1);
      if (!e.dying) {
        e.stun = Math.max(e.stun || 0, 0.6);
        e.pushX = (e.pushX || 0) + nx * 2.6;
        e.pushZ = (e.pushZ || 0) + nz * 2.6;
      }
    }
    if (this.remotePlayers && this.remotePlayers.size) {
      for (const [id, r] of this.remotePlayers) {
        if (!this.remotePvpEligible(r.data)) continue;
        const tx = r.targetX != null ? r.targetX : r.x;
        const tz = r.targetZ != null ? r.targetZ : r.z;
        if (Math.hypot(tx - pos.x, tz - pos.z) <= radius + 0.6) {
          if (typeof MP !== 'undefined') MP.sendPvpHit(id, Math.round(dmg * 0.72), 'cannon');
        }
      }
    }
  };

  /* 全胜：起飞 / 降落（高度用 ↑↓ 或上升/下降按钮调整） */
  Game.prototype.toggleFlight = function () {
    const p = this.player;
    if (!this.isVictoryTitan()) return;
    if (!this.running || this.paused || this.uiPaused || p.dead) return;
    if (p.flying) {
      p.flying = false;
      p.altInput = 0;
      p.flyHeight = 0;
      if (p.refs && p.refs.jetFlames) p.refs.jetFlames.forEach((f) => { f.visible = false; });
      this.ringEffect(p.pos, 0x9ff4ff, 3.4, 0.42);
      this.spawnParticles(new THREE.Vector3(p.pos.x, p.flyOffset + 0.6, p.pos.z), 0xbfe9ff, 16, 3.2);
      this.shake = Math.max(this.shake, 0.16);
      syncRoleUI('titan10', p.stage, p.form);
      this.updateStageUI();
      this.updateHUD(true);
      toast('全胜推进器关闭，正在降落', '');
      return;
    }
    if (p.coreT > 0) this.endCoreChannel();
    p.pounce = null;
    p.arcY = 0;
    p.flying = true;
    p.flyT = 0;
    p.flyHeight = Math.max(FLY_MIN_H, p.flyHeight || 6.0);
    p.skill2Cd = Math.max(p.skill2Cd || 0, 0);
    if (p.refs && p.refs.jetFlames) p.refs.jetFlames.forEach((f) => { f.visible = true; });
    this.ringEffect(p.pos, 0xffe27a, 4.6, 0.5);
    this.spawnParticles(new THREE.Vector3(p.pos.x, 0.7, p.pos.z), 0xffe27a, 22, 4.2);
    this.shake = Math.max(this.shake, 0.2);
    syncRoleUI('titan10', p.stage, p.form);
    this.updateStageUI();
    this.updateHUD(true);
    toast(`全胜起飞（${p.flyHeight.toFixed(1)}m）：视角上滑上升 / 下滑下降，H 手炮，U 降落`, 'good');
  };

  /* ==================== 泰坦监控人1.0 / 原型机1号 技能实现 ==================== */
  Game.prototype.eyeHeight = function () {
    const p = this.player;
    const role = this.currentRole();
    if (role === 'titan10') return p.stage >= 1 ? 3.95 : 3.42;
    if (role === 'proto1') return 2.78;
    if (role === 'chariot' || (role === 'cameraman' && p.stage >= 4)) return 1.95;
    if (role === 'cameraman' && p.stage === 3) return 2.15;
    if (role === 'speakerman') return 1.7 + p.stage * 0.3;
    return 1.55 + p.stage * 0.3;
  };

  Game.prototype.toggleView = function () {
    if (S.screen !== 'game') return;
    this.firstPerson = !this.firstPerson;
    try { localStorage.setItem('sk_view_mode', this.firstPerson ? 'fp' : 'tp'); } catch (e) { /* ignore */ }
    if (this.player && this.player.group) this.player.group.visible = !this.firstPerson;
    if (!this.firstPerson) this.camPitch = clamp(this.camPitch, 0.04, 0.9);
    else this.camPitch = clamp(this.camPitch, -0.35, 1.0);
    this.syncViewUI();
    toast(this.firstPerson ? '已切换第一人称视角（按 V 或右上角 🎥 切回）' : '已切换第三人称视角（按 V 或右上角 🎥 切第一人称）', 'good');
  };

  Game.prototype.syncViewUI = function () {
    const btn = $('#btn-view');
    if (btn) {
      btn.textContent = this.firstPerson ? '👁' : '🎥';
      btn.classList.toggle('active', !!this.firstPerson);
      btn.title = this.firstPerson ? '当前：第一人称 · 点击切换第三人称' : '当前：第三人称 · 点击切换第一人称';
    }
    const cross = $('#fp-crosshair');
    if (cross) cross.classList.toggle('hidden', !this.firstPerson);
  };

  /* ==================== 泰坦监控人3.0 王者归来：机炮 / 重力枪 / 轨道炮 ==================== */
  Game.prototype.fireMinigun = function () {
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    let best = null, bestD = 30;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const d = Math.hypot(e.group.position.x - p.pos.x, e.group.position.z - p.pos.z);
      if (d < bestD && d > 0.7) { bestD = d; best = e.group.position; }
    }
    if (best) {
      dir.set(best.x - p.pos.x, 0, best.z - p.pos.z).normalize();
      p.targetYaw = Math.atan2(dir.x, dir.z);
      p.yaw = p.targetYaw;
    }
    const side = -(this._miniSide || 1);
    this._miniSide = side;
    const origin = new THREE.Vector3();
    const muzzles = p.refs && p.refs.miniMuzzles;
    if (muzzles && muzzles.length) muzzles[side > 0 ? 1 : 0].getWorldPosition(origin);
    else origin.set(p.pos.x + dir.x * 1.4, p.pos.y + p.flyOffset + 3.2, p.pos.z + dir.z * 1.4);
    const mesh = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: 0xd8fbff }));
    mesh.scale.set(0.1, 0.1, 0.6);
    mesh.position.copy(origin);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    const halo = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.42, depthWrite: false }));
    halo.scale.set(1.7, 1.7, 1.05);
    mesh.add(halo);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, dir, speed: 64, life: 0.6, dmg: Math.max(16, Math.round(p.dmg * 0.42)), kind: 'bullet', remoteTry: new Set() });
    this.spawnParticles(origin.clone(), 0xffe27a, 2, 2.2);
    this.shake = Math.max(this.shake, 0.02);
  };

  Game.prototype.fireGravityGun = function () {
    const p = this.player;
    const origin = new THREE.Vector3();
    if (p.refs && p.refs.gravMuzzle) p.refs.gravMuzzle.getWorldPosition(origin);
    else origin.set(p.pos.x + Math.sin(p.yaw) * 1.4, p.pos.y + p.flyOffset + 2.5, p.pos.z + Math.cos(p.yaw) * 1.4);
    const range = 22;
    const halfArc = 0.62;
    let pulled = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - p.pos.x;
      const dz = e.group.position.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.5 || d > range) continue;
      const ang = Math.atan2(dx, dz);
      const diff = Math.abs(Math.atan2(Math.sin(ang - p.yaw), Math.cos(ang - p.yaw)));
      if (diff > halfArc) continue;
      const nx = p.pos.x + (dx / d) * 2.5;
      const nz = p.pos.z + (dz / d) * 2.5;
      if (!this.pointBlocked(nx, nz, e.radius || 0.5)) {
        e.group.position.x = nx;
        e.group.position.z = nz;
      }
      e.stun = Math.max(e.stun || 0, 0.7);
      this.spawnParticles(new THREE.Vector3((p.pos.x + nx) / 2, 1.3, (p.pos.z + nz) / 2), 0x6ff0ff, 7, 3.4);
      this.hitEnemy(e, Math.round(p.dmg * 0.85), dx / d, dz / d);
      pulled += 1;
    }
    const orb = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.9 }));
    orb.scale.setScalar(0.95);
    orb.position.copy(origin);
    this.scene.add(orb);
    this.particles.push({ mesh: orb, v: new THREE.Vector3(0, 0.2, 0), life: 0.32, maxLife: 0.32, grow: 1.6 });
    this.ringEffect(new THREE.Vector3(p.pos.x + Math.sin(p.yaw) * 2.4, 0.1, p.pos.z + Math.cos(p.yaw) * 2.4), 0x6ff0ff, 6.5, 0.55);
    this.shake = Math.max(this.shake, 0.12);
    toast(pulled ? `重力枪：把 ${pulled} 个目标拽到面前` : '重力枪：前方没抓到东西', pulled ? 'good' : '');
  };

  Game.prototype.fireRailgun = function () {
    const p = this.player;
    const origin = new THREE.Vector3();
    if (p.refs && p.refs.railMuzzle) p.refs.railMuzzle.getWorldPosition(origin);
    else origin.set(p.pos.x + Math.sin(p.yaw) * 1.5, p.pos.y + p.flyOffset + 2.6, p.pos.z + Math.cos(p.yaw) * 1.5);
    const dir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    const len = 48;
    let hits = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - origin.x;
      const dz = e.group.position.z - origin.z;
      const along = dx * dir.x + dz * dir.z;
      if (along < 0 || along > len) continue;
      const perp = Math.abs(dx * dir.z - dz * dir.x);
      if (perp > 1.6 + (e.radius || 0.5)) continue;
      this.hitEnemy(e, Math.round(p.dmg * 1.7), dir.x, dir.z);
      if (!e.dying) e.stun = Math.max(e.stun || 0, 0.8);
      this.spawnParticles(new THREE.Vector3(e.group.position.x, 1.4, e.group.position.z), 0x9ff4ff, 14, 5.2);
      hits += 1;
    }
    this.hitRemoteLaser(origin.x, origin.z, dir, len, Math.round(p.dmg * 1.2));
    const beam = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: 0xcdf8ff, transparent: true, opacity: 0.9 }));
    beam.scale.set(0.24, 0.24, len);
    beam.position.set(origin.x + dir.x * (len / 2), origin.y, origin.z + dir.z * (len / 2));
    beam.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(beam);
    this.particles.push({ mesh: beam, v: new THREE.Vector3(0, 0, 0), life: 0.24, maxLife: 0.24, grow: 0.001 });
    const core = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xe8feff, transparent: true, opacity: 0.95 }));
    core.scale.setScalar(1.1);
    core.position.copy(origin);
    this.scene.add(core);
    this.particles.push({ mesh: core, v: new THREE.Vector3(0, 0, 0), life: 0.2, maxLife: 0.2, grow: 2.4 });
    this.shake = Math.max(this.shake, 0.34);
    flashScreen();
    AudioFX.skill();
    toast(hits ? `轨道炮贯穿 ${hits} 个目标` : '轨道炮：打了个空', hits ? 'good' : '');
  };

  Game.prototype.toggleForm = function () {
    if (this.isVictoryTitan && this.isVictoryTitan() && this.player && this.player.flying) {
      toast('飞行中不能切换形态，先按 U 降落', 'bad');
      return;
    }
    const p = this.player;
    if (!this.running || this.paused || this.uiPaused || p.dead) return;
    if (this.currentRole() !== 'titan10') return;
    if ((p.stage || 0) >= 2) {
      toast('泰坦监控人3.0 是双持重武器形态，没有形态切换', '');
      return;
    }
    if (p.pounce || p.coreT > 0) {
      toast('动作进行中，无法切换形态', 'bad');
      return;
    }
    p.form = p.form === 1 ? 2 : 1;
    p.attackTimer = 0;
    p.punchT = 0;
    p.attackCd = Math.max(p.attackCd || 0, 0.25);
    if (p.refs && p.refs.shield) p.refs.shield.visible = p.refs.hasShield !== false && p.form !== 2;
    if (p.refs && p.refs.armL) p.refs.armL.rotation.x = p.form === 1 ? -0.3 : 0;
    AudioFX.ui();
    this.ringEffect(p.pos, p.form === 1 ? 0x4fe3ff : 0xffc857, 4.0, 0.45);
    this.spawnParticles(new THREE.Vector3(p.pos.x, 2.2, p.pos.z), p.form === 1 ? 0x9ff4ff : 0xffd98a, 14, 3.4);
    syncRoleUI('titan10', p.stage, p.form);
    this.updateStageUI();
    this.updateHUD(true);
    toast(p.form === 1 ? '已切换：持盾形态 · 盾牌攻击 / 减伤 50%' : '已切换：空手形态 · 手臂普攻 / 核心 / 飞扑', 'good');
  };

  /* ---------- 核心喷射：3 秒正前方持续伤害 + 蓝色粒子 ---------- */
  Game.prototype.startCoreChannel = function (dur, range, tickDmg, tickGap) {
    const p = this.player;
    this.endCoreChannel();
    p.coreT = dur;
    p.coreTick = 0.05;
    p.coreRange = range;
    p.coreDmg = tickDmg;
    p.attackTimer = 0;
    p.punchT = 0;

    const g = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const innerMat = new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const geoOuter = new THREE.CylinderGeometry(1.5, 0.2, range, 18, 1, true);
    geoOuter.translate(0, range / 2, 0);
    geoOuter.rotateX(Math.PI / 2);
    const geoInner = new THREE.CylinderGeometry(0.86, 0.1, range, 14, 1, true);
    geoInner.translate(0, range / 2, 0);
    geoInner.rotateX(Math.PI / 2);
    const outer = new THREE.Mesh(geoOuter, outerMat);
    const inner = new THREE.Mesh(geoInner, innerMat);
    g.add(outer);
    g.add(inner);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.9 });
    const glow = new THREE.Mesh(GEO.sphere, glowMat);
    glow.scale.setScalar(0.9);
    g.add(glow);
    g.position.set(p.pos.x, (p.group ? p.group.position.y : 0) + p.coreHeight, p.pos.z);
    g.rotation.y = p.yaw;
    this.scene.add(g);
    this.coreFx = { group: g, outer, inner, outerMat, innerMat, glowMat, range, tickGap: tickGap || 0.12 };
  };

  Game.prototype.endCoreChannel = function () {
    const p = this.player;
    if (p) { p.coreT = 0; p.coreTick = 0; }
    if (this.coreFx) {
      this.scene.remove(this.coreFx.group);
      this.coreFx.group.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material.dispose) o.material.dispose();
        }
      });
      this.coreFx = null;
    }
  };

  Game.prototype.spawnCoreBurst = function (count, range) {
    const p = this.player;
    const baseY = (p.group ? p.group.position.y : 0) + (p.coreHeight || 2.4);
    const dirX = Math.sin(p.yaw), dirZ = Math.cos(p.yaw);
    const perpX = dirZ, perpZ = -dirX;
    const colors = [0x4fe3ff, 0x9ff4ff, 0x2bb7ff, 0xffffff];
    for (let i = 0; i < count; i++) {
      const t = 0.6 + Math.random() * Math.max(0.5, range - 0.6);
      const halfW = 0.3 + t * 0.23;
      const side = (Math.random() - 0.5) * 2 * halfW;
      const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.95 });
      const m = new THREE.Mesh(GEO.box, mat);
      const sz = 0.06 + Math.random() * 0.13;
      m.scale.set(sz, sz, sz * 1.6);
      m.position.set(
        p.pos.x + dirX * t + perpX * side,
        baseY + (Math.random() - 0.5) * (0.6 + t * 0.25),
        p.pos.z + dirZ * t + perpZ * side
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        v: new THREE.Vector3(
          dirX * (4.5 + Math.random() * 6) + perpX * (Math.random() - 0.5) * 2.6,
          (Math.random() - 0.2) * 2.2,
          dirZ * (4.5 + Math.random() * 6) + perpZ * (Math.random() - 0.5) * 2.6
        ),
        life: 0.26 + Math.random() * 0.3,
        maxLife: 0.56
      });
    }
  };

  Game.prototype.updateCoreChannel = function (dt) {
    const p = this.player;
    if (!p) return;
    if (p.coreT <= 0) {
      if (this.coreFx) this.endCoreChannel();
      return;
    }
    p.coreT -= dt;
    const fx = this.coreFx;
    if (fx) {
      const baseY = (p.group ? p.group.position.y : 0) + (p.coreHeight || 2.4);
      fx.group.position.set(p.pos.x, baseY, p.pos.z);
      fx.group.rotation.y = p.yaw;
      const pulse = 0.82 + Math.sin(this.time * 38) * 0.18;
      fx.outerMat.opacity = 0.24 + pulse * 0.12;
      fx.innerMat.opacity = 0.42 + pulse * 0.16;
      fx.outer.scale.z = 0.96 + Math.sin(this.time * 26) * 0.05;
      fx.inner.scale.z = 0.94 + Math.sin(this.time * 33) * 0.07;
      fx.glowMat.opacity = 0.65 + pulse * 0.3;
    }
    p.coreTick -= dt;
    if (p.coreTick <= 0) {
      p.coreTick = (fx && fx.tickGap) || 0.12;
      const dirX = Math.sin(p.yaw), dirZ = Math.cos(p.yaw);
      const range = p.coreRange || 6;
      let hitAny = false;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dying) continue;
        const dx = e.group.position.x - p.pos.x;
        const dz = e.group.position.z - p.pos.z;
        const along = dx * dirX + dz * dirZ;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (along < 0.2 || along > range + e.radius) continue;
        if (perp > 0.85 + along * 0.27 + e.radius) continue;
        this.hitEnemy(e, p.coreDmg, dirX * 0.25, dirZ * 0.25);
        if (!e.dying) e.stun = Math.max(e.stun || 0, 0.18);
        hitAny = true;
      }
      if (this.remotePlayers && this.remotePlayers.size) {
        for (const [id, r] of this.remotePlayers) {
          if (!this.remotePvpEligible(r.data)) continue;
          const tx = r.targetX != null ? r.targetX : r.x;
          const tz = r.targetZ != null ? r.targetZ : r.z;
          const dx = tx - p.pos.x, dz = tz - p.pos.z;
          const along = dx * dirX + dz * dirZ;
          const perp = Math.abs(dx * dirZ - dz * dirX);
          if (along < 0.2 || along > range + 0.8) continue;
          if (perp > 0.95 + along * 0.27) continue;
          if (typeof MP !== 'undefined') MP.sendPvpHit(id, p.coreDmg, 'core');
        }
      }
      this.spawnCoreBurst(6 + Math.floor(Math.random() * 4), range);
      if (hitAny) {
        this.shake = Math.max(this.shake, 0.11);
        if (Math.random() < 0.4) AudioFX.hit();
      }
    }
    if (p.coreT <= 0) this.endCoreChannel();
  };

  /* ---------- 泰坦飞扑：扑到敌人并造成范围冲击 ---------- */
  Game.prototype.startPounce = function () {
    const p = this.player;
    const target = this.nearestEnemy(16);
    if (!target) {
      toast('附近 16 米内没有可飞扑的敌人', 'bad');
      return;
    }
    p.skill2Cd = 7;
    p.skill2CdMax = 7;
    p.attackTimer = 0;
    p.punchT = 0;
    p.attackCd = Math.max(p.attackCd || 0, 0.45);
    p.targetYaw = Math.atan2(target.group.position.x - p.pos.x, target.group.position.z - p.pos.z);
    p.yaw = p.targetYaw;
    p.pounce = {
      t: 0, dur: 0.34,
      sx: p.pos.x, sz: p.pos.z,
      tx: target.group.position.x, tz: target.group.position.z,
      target
    };
    AudioFX.skill();
    this.shake = Math.max(this.shake, 0.15);
    this.ringEffect(p.pos, 0x4fe3ff, 3.2, 0.35);
    toast('泰坦飞扑！', '');
  };

  Game.prototype.finishPounce = function (pq) {
    const p = this.player;
    const pos = p.pos.clone();
    const radius = 3.9;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const dx = e.group.position.x - pos.x;
      const dz = e.group.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > radius + e.radius) continue;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      this.hitEnemy(e, p.dmg * 2.2, nx * 1.6, nz * 1.6);
      if (!e.dying) {
        e.stun = Math.max(e.stun || 0, 0.9);
        e.pushX = (e.pushX || 0) + nx * 4.5;
        e.pushZ = (e.pushZ || 0) + nz * 4.5;
      }
    }
    if (this.remotePlayers && this.remotePlayers.size) {
      for (const [id, r] of this.remotePlayers) {
        if (!this.remotePvpEligible(r.data)) continue;
        const tx = r.targetX != null ? r.targetX : r.x;
        const tz = r.targetZ != null ? r.targetZ : r.z;
        if (Math.hypot(tx - pos.x, tz - pos.z) <= radius) {
          if (typeof MP !== 'undefined') MP.sendPvpHit(id, p.dmg * 2.0, 'pounce');
        }
      }
    }
    this.ringEffect(pos, 0x4fe3ff, 6.0, 0.55);
    this.ringEffect(pos, 0xffc857, 3.4, 0.4);
    this.spawnParticles(new THREE.Vector3(pos.x, 2.2, pos.z), 0x9ff4ff, 26, 6.2);
    this.spawnParticles(new THREE.Vector3(pos.x, 0.8, pos.z), 0xffd98a, 10, 4.0);
    this.shake = Math.max(this.shake, 0.42);
    AudioFX.hit();
    AudioFX.skill();
  };

  /* ---------- 原型机1号：固定高度飞行（禁攻击/禁技能，闪避部分攻击） ---------- */
  Game.prototype.startFlight = function () {
    const p = this.player;
    if (this.currentRole() !== 'proto1') return;
    p.flying = true;
    p.flyT = 6;
    p.flyMax = 6;
    p.skill2Cd = 10;
    p.skill2CdMax = 10;
    p.attackTimer = 0;
    p.punchT = 0;
    p.attackCd = Math.max(p.attackCd || 0, 0.4);
    if (p.coreT > 0) this.endCoreChannel();
    p.pounce = null;
    AudioFX.skill();
    this.ringEffect(p.pos, 0x4fe3ff, 4.4, 0.55);
    this.spawnParticles(new THREE.Vector3(p.pos.x, 0.6, p.pos.z), 0x7cecff, 20, 3.8);
    this.shake = Math.max(this.shake, 0.16);
    syncRoleUI('proto1', p.stage, p.form);
    this.updateStageUI();
    this.updateHUD(true);
    toast('原型机1号升空：固定高度巡航 6 秒，期间禁止攻击/技能，可闪避地面攻击', 'good');
  };

  Game.prototype.endFlight = function () {
    const p = this.player;
    if (!p.flying) return;
    p.flying = false;
    p.flyT = 0;
    this.ringEffect(p.pos, 0x4fe3ff, 3.0, 0.4);
    this.spawnParticles(new THREE.Vector3(p.pos.x, Math.max(0.6, p.flyOffset), p.pos.z), 0x7cecff, 12, 2.6);
    syncRoleUI('proto1', p.stage, p.form);
    this.updateStageUI();
    this.updateHUD(true);
    toast('原型机降落，武器系统恢复', '');
  };

  Game.prototype.makeRemoteGroup = function (pl) {
    const role = normalizeRole(pl.role);
    const st = Math.max(0, Math.min(maxStageOf(role), Number(pl.stage) || 0));
    let g;
    if (role === 'titan10') g = createTitan10();
    else if (role === 'proto1') g = createProto1();
    else if (role === 'speakerman') g = createSpeakerman(st);
    else if (role === 'chariot' || st >= 4) g = createAntiParasiteChariot();
    else if (st >= 3) g = createSpiderCameraman();
    else g = createCameraman(st);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    const label = makeRemoteLabel(pl.name, pl.faction, role, st);
    let labelY = st === 2 ? 3.0 : 2.35;
    if (role === 'cameraman' && st === 3) labelY = 3.7;
    if (role === 'cameraman' && st >= 4) labelY = 3.3;
    if (role === 'speakerman' && st === 2) labelY = 3.2;
    if (role === 'chariot') labelY = 3.3;
    if (role === 'titan10') labelY = 4.5;
    if (role === 'proto1') labelY = 3.65;
    label.position.y = labelY;
    g.add(label);
    return g;
  };

  Game.prototype.syncRemotePlayers = function (list) {
    const now = this.time;
    const seen = new Set();
    (list || []).forEach((pl) => {
      if (!pl || !pl.id) return;
      seen.add(pl.id);
      const pos = pl.pos || { x: 0, z: 0 };
      const x = Math.max(-ARENA, Math.min(ARENA, Number(pos.x) || 0));
      const z = Math.max(-ARENA, Math.min(ARENA, Number(pos.z) || 0));
      let r = this.remotePlayers.get(pl.id);
      const sig = `${pl.role}|${pl.stage}|${pl.name}|${pl.faction}`;
      if (r && r.sig !== sig) {
        this.remotesGroup.remove(r.group);
        this.remotePlayers.delete(pl.id);
        r = null;
      }
      if (!r) {
        const group = this.makeRemoteGroup(pl);
        group.position.set(x, 0, z);
        group.rotation.y = Number(pl.yaw) || 0;
        this.remotesGroup.add(group);
        r = {
          group, sig, data: pl, x, z, yaw: Number(pl.yaw) || 0,
          targetX: x, targetZ: z, targetYaw: Number(pl.yaw) || 0,
          lastSeen: now, walkT: 0, moving: false
        };
        this.remotePlayers.set(pl.id, r);
      } else {
        r.data = pl;
        r.targetX = x; r.targetZ = z;
        r.targetYaw = Number(pl.yaw) || 0;
        r.lastSeen = now;
      }
    });
    for (const [id, r] of this.remotePlayers) {
      if (!seen.has(id) && now - r.lastSeen > 1.8) {
        this.remotesGroup.remove(r.group);
        this.remotePlayers.delete(id);
      }
    }
  };

  Game.prototype.updateRemotePlayers = function (dt) {
    if (!this.remotePlayers) return;
    this.remotePlayers.forEach((r) => {
      const dx = r.targetX - r.x, dz = r.targetZ - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.06) {
        const k = 1 - Math.pow(0.0004, dt);
        r.x += dx * k; r.z += dz * k;
        r.walkT += dt * 6; r.moving = true;
      } else { r.moving = false; r.walkT += dt * 0.25; }
      r.yaw = lerpAngleG(r.yaw, r.targetYaw, 1 - Math.pow(0.0004, dt));
      r.group.position.set(r.x, Math.abs(Math.sin(r.walkT)) * 0.03, r.z);
      r.group.rotation.y = r.yaw;
      const refs = r.group.userData.refs;
      if (refs) {
        if (refs.spiderLegs) {
          const amp = r.moving ? 1 : 0.12;
          refs.spiderLegs.forEach((l) => {
            l.root.rotation.y = l.baseAng + Math.sin(r.walkT * 2 + l.phase) * 0.18 * amp;
            l.thigh.rotation.z = l.kneeUp + Math.sin(r.walkT * 2 + l.phase + 1.5) * 0.08 * amp;
          });
        } else {
          const sw = Math.sin(r.walkT * 2) * (r.moving ? 0.5 : 0.03);
          if (refs.legL) refs.legL.rotation.x = sw;
          if (refs.legR) refs.legR.rotation.x = -sw;
          if (refs.armL) refs.armL.rotation.x = -sw * 0.85;
          if (refs.armR) refs.armR.rotation.x = sw * 0.85;
        }
        if (refs.head) refs.head.rotation.y = Math.sin(r.walkT * 0.7) * 0.08;
        if (refs.wave) { refs.wave.scale.setScalar(1); if (refs.wave.material) refs.wave.material.opacity = 0.0; }
      }
    });
  };

  /* 处理 /api/sync 返回的整包数据 */
  Game.prototype.applySync = function (res) {
    if (!res || !res.ok) return;
    S.onlineCount = res.online || 0;
    const oc = $('#online-count'); if (oc) oc.textContent = String(S.onlineCount);
    const co = $('#chat-online'); if (co) co.textContent = `在线 ${S.onlineCount}`;
    if (typeof MP !== 'undefined') {
      MP.queue = res.queue || null;
      if (res.chat && res.chat.length) MP.onChat(res.chat);
      MP.updateMatchUI();
    }
    if (res.match) {
      const old = this.match || {};
      this.match = {
        id: res.match.id, mode: res.match.mode, team: res.match.team || old.team,
        killsToWin: res.match.killsToWin, endsAt: res.match.endsAt,
        members: res.match.members || old.members || [],
        scoreA: res.match.scoreA || 0, scoreB: res.match.scoreB || 0
      };
      this.inMatch = true;
    } else if (this.inMatch && !(res.events || []).some((e) => e.type === 'matchStart')) {
      const ending = (res.events || []).some((e) => e.type === 'matchEnd');
      if (!ending) { this.inMatch = false; this.match = null; }
    }
    (res.events || []).forEach((ev) => this.handleServerEvent(ev));
    updateMatchPill(this);
    this.syncRemotePlayers(res.players || []);
  };

  Game.prototype.handleServerEvent = function (ev) {
    if (!ev || !ev.type) return;
    const p = this.player;
    if (ev.type === 'matchStart') {
      this.inMatch = true;
      this.match = {
        id: ev.matchId, mode: ev.mode, team: ev.team, killsToWin: ev.killsToWin,
        endsAt: ev.endsAt, members: ev.members || [], scoreA: 0, scoreB: 0
      };
      // 对局中马桶人暂停刷新：清空当前本地敌人
      this.enemies.forEach((e) => this.scene.remove(e.group));
      this.enemies.length = 0;
      if (ev.spawn) { p.pos.set(ev.spawn.x, 0, ev.spawn.z); p.knock.set(0, 0, 0); }
      p.yaw = p.targetYaw = ev.team === 'A' ? Math.PI : 0;
      this.camYaw = (ev.team === 'A' ? Math.PI : 0) + Math.PI;
      p.hp = p.maxHp; p.dead = false;
      hideModal('modal-match');
      toast(`匹配成功！${ev.mode} · 你是${ev.team === 'A' ? '蓝队' : '红队'} · 先拿 ${ev.killsToWin} 杀获胜`, 'good');
      flashScreen(); AudioFX.evolve();
    } else if (ev.type === 'matchEnd') {
      this.inMatch = false; this.match = null;
      this.enemies.forEach((e) => this.scene.remove(e.group));
      this.enemies.length = 0;
      p.pos.set(0, 0, 0); p.knock.set(0, 0, 0); p.hp = p.maxHp; p.dead = false;
      for (let i = 0; i < 2; i++) this.spawnEnemy(true);
      toast(ev.win ? `对局胜利！比分 ${ev.scoreA} : ${ev.scoreB}` : `对局结束 · 比分 ${ev.scoreA} : ${ev.scoreB}`, ev.win ? 'good' : '');
      flashScreen();
    } else if (ev.type === 'pvpDamage') {
      let dmg = Number(ev.dmg) || 0;
      const pr = this.currentRole();
      // 原型机1号飞行中：有 65% 概率闪避玩家远程/技能伤害
      if (pr === 'proto1' && (p.flying || p.flyOffset > 1.2) && Math.random() < 0.65) {
        toast('飞行闪避了这次远程攻击', 'good');
        this.spawnParticles(new THREE.Vector3(p.pos.x, p.pos.y + p.flyOffset + 1.5, p.pos.z), 0x7cecff, 8, 2.4);
      } else {
        if (pr === 'titan10' && p.form === 1) dmg = Math.max(1, Math.round(dmg * 0.5));
        p.hp = Math.max(0, p.hp - dmg);
        p.hurtT = 0.6; p.regenT = 0;
        vignetteHit(); AudioFX.hurt();
        this.shake = Math.max(this.shake || 0, 0.28);
      }
      this.updateHUD(true);
    } else if (ev.type === 'pvpDied') {
      this.endCoreChannel();
      p.xp = 0;
      p.form = 1;
      p.flying = false; p.flyT = 0; p.flyOffset = 0; p.pounce = null; p.arcY = 0;
      p.hp = p.maxHp; p.dead = false; p.knock.set(0, 0, 0);
      syncRoleUI(this.currentRole(), p.stage, p.form);
      this.updateStageUI();
      if (ev.respawn) p.pos.set(ev.respawn.x, 0, ev.respawn.z);
      this.ringEffect(p.pos.clone(), 0xff4157, 7.5, 0.8);
      flashScreen(); AudioFX.die();
      toast(`你被 ${ev.byName} 击杀，${ev.stolen} 能量被夺走`, 'bad');
      this.updateHUD(true);
    } else if (ev.type === 'pvpKill') {
      p.xp += Number(ev.stolen) || 0;
      this.ringEffect(p.pos.clone(), 0xffc857, 8.5, 0.85);
      toast(`击杀 ${ev.victimName} · 夺取 +${ev.stolen} 能量`, 'good');
      AudioFX.evolve();
      this.updateHUD(true);
    }
  };

  /* 管理员测试新角色：仅本机预览，不存档 */
  Game.prototype.setTestModel = function (kind) {
    const p = this.player;
    if (p.group) this.scene.remove(p.group);
    let g = null;
    if (kind && kind !== 'reset') {
      if (kind === 'titanMonitor') g = createTitanMonitor();
      else if (kind === 'titan10') g = createTitan10();
      else if (kind === 'proto1') g = createProto1();
      else if (kind === 'titanTV') g = createTitanTV();
      else if (kind === 'titanDamaged') g = createTitanDamaged();
      else if (kind === 'spider') g = createSpiderCameraman();
      else if (kind === 'cam2') g = createCameraman(2);
      else if (kind === 'spk2') g = createSpeakerman(2);
      else if (kind === 'chariot') g = createAntiParasiteChariot();
      else if (kind === 'toiletMedium') g = createToiletMedium();
      else if (kind === 'toiletLarge') g = createToiletLarge();
    }
    if (!g) {
      this.testModel = null;
      this.buildPlayerModel(p.stage);
      toast('已恢复你真实的角色模型', 'good');
      return;
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    g.position.copy(p.pos);
    g.rotation.y = p.yaw;
    this.scene.add(g);
    p.group = g;
    p.refs = g.userData.refs || {};
    this.testModel = kind;
    toast(`测试模型：${TEST_ROLE_NAMES[kind] || kind}（仅本机预览，不存档）`, 'good');
  };

  const TEST_ROLE_NAMES = {
    titanMonitor: '泰坦监控人3.0 初代', titan10: '泰坦监控人1.0', proto1: '原型机1号', titanTV: '泰坦电视2.5', titanDamaged: '泰坦监控2.5 超战损',
    spider: '蜘蛛监控人', cam2: '大型监控人', spk2: '大型音响人', chariot: '反寄生战车', toiletMedium: '中型马桶人（敌方模型）', toiletLarge: '大型马桶人（敌方模型）'
  };

  Game.prototype.updateMultiplayerUI = function () {
    const now = Date.now();
    const buff = $('#buff-pill');
    if (buff) {
      if (this.buffUntil > now) {
        const left = Math.ceil((this.buffUntil - now) / 1000);
        buff.textContent = `⚡ 2×能量 ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
        buff.classList.remove('hidden');
      } else buff.classList.add('hidden');
    }
    if (this.inMatch) updateMatchPill(this);
    const pvpBtn = $('#btn-pvp');
    if (pvpBtn) {
      pvpBtn.classList.toggle('pvp-off', !this.pvpEnabled);
      pvpBtn.title = this.pvpEnabled ? '和敌人玩家打架：开启（点击关闭）' : '和敌人玩家打架：关闭（点击开启）';
    }
  };

  Game.prototype.updateTitanVisuals = function (dt) {
    const p = this.player;
    const refs = p.refs;
    if (!refs) return;

    if (refs.eyeMat) {
      refs.eyeMat.emissiveIntensity = 2.1 + Math.sin(this.time * 5.2) * 0.5 + Math.random() * 0.25;
    }

    if (refs.tv) {
      refs.tv.t -= dt;
      if (refs.tv.t <= 0) {
        refs.tv.t = 0.09;
        drawTvScreen(refs.tv);
      }
    }

    if (refs.coreMat) {
      const flick = 0.7 + Math.sin(this.time * 17) * 0.35 + Math.random() * 0.45;
      refs.coreMat.emissiveIntensity = Math.max(0.15, flick * 1.35);
      if (refs.eyeMat) refs.eyeMat.emissiveIntensity = Math.max(0.1, 0.9 + Math.sin(this.time * 23) * 0.5 + Math.random() * 0.5);
    }

    if (refs.thrusters && refs.thrusters.length) {
      refs.thrusters.forEach((j, i) => {
        const base = p.stage >= 4 ? 0.24 : 0.5;
        j.scale.y = base * (0.8 + Math.sin(this.time * 24 + i * 1.7) * 0.22 + Math.random() * 0.14);
      });
    }

    if (p.stage >= 4) {
      this.fxTimer = (this.fxTimer || 0) - dt;
      if (this.fxTimer <= 0 && this.particles.length < 120) {
        this.fxTimer = 0.2;
        const preset = QUALITY[this.quality] || QUALITY.high;
        if (refs.sparks && refs.sparks.length) {
          const sp = new THREE.Vector3();
          refs.sparks[0].getWorldPosition(sp);
          this.spawnParticles(sp, 0xffc46b, Math.max(2, Math.round(5 * preset.particles)), 3.4);
        }
        if (refs.core) {
          const c = new THREE.Vector3();
          refs.core.getWorldPosition(c);
          this.spawnSmoke(c, 1);
        }
      }
    }
  };

  Game.prototype.spawnSmoke = function (pos, count) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x2b2f36, transparent: true, opacity: 0.45, depthWrite: false });
      const m = new THREE.Mesh(GEO.sphere, mat);
      m.scale.setScalar(0.22 + Math.random() * 0.18);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        v: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.2 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6),
        life: 0.8 + Math.random() * 0.5,
        maxLife: 1.3,
        smoke: true,
        grow: 1.1
      });
    }
  };

  // 挂到原型上（避免类被压缩时丢失）
  Game.prototype.refreshPauseState = function () {
    const modalOpen = $$('.modal').some((m) => !m.classList.contains('hidden'));
    this.uiPaused = modalOpen || this.evolving;
  };

  /* ==================== 屏幕切换 ==================== */
  function showScreen(name) {
    $$('.screen').forEach((s) => s.classList.remove('active'));
    const el = document.getElementById(`screen-${name}`);
    if (el) el.classList.add('active');
    S.screen = name;
    if (name !== 'game') {
      Music.stop();
      if (typeof MP !== 'undefined' && MP.stop) MP.stop();
    }
    if (name !== 'role') Preview.stop();
    if (name === 'game' && S.game) setTimeout(() => S.game.resize(), 30);
    window.scrollTo(0, 0);
  }


  /* ==================== 联机轮询 / 聊天 / 匹配 / 管理员控制台 ==================== */
  function escH(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const MP = {
    enabled: false, timer: null, polling: false,
    lastChatId: 0, queue: null, adminKey: '', adminTab: 'players', localAdmin: false,
    chatOpen: false, unread: 0, matchOpen: false,
    hitCd: new Map(), warnAt: 0, trafficTimer: null, pollingChat: false,
    centerCount: 0, centerFirstAt: 0, centerPillTimer: null,
    gateExpireAt: 0, gateTimer: null,

    start() {
      if (S.mode !== 'online' || !S.token) return;
      this.enabled = true;
      this.lastChatId = 0;
      this.unread = 0;
      this.hitCd.clear();
      const ub = $('#chat-unread'); if (ub) { ub.classList.add('hidden'); ub.textContent = '0'; }
      const log = $('#chat-log'); if (log) log.innerHTML = '';
      clearInterval(this.timer);
      this.timer = setInterval(() => this.poll(), 650);
      this.poll();
    },
    stop() {
      this.enabled = false;
      clearInterval(this.timer); this.timer = null;
      clearInterval(this.trafficTimer); this.trafficTimer = null;
      this.queue = null;
    },

    async poll() {
      if (!this.enabled || this.polling || !S.token || S.banned || S.kicked) return;
      const g = S.game;
      if (!g || S.screen !== 'game') return;
      const p = g.player;
      this.polling = true;
      try {
        const res = await Net.sync({
          role: g.currentRole(), stage: p.stage,
          faction: (S.save && S.save.faction) || 'alliance',
          pos: { x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2) },
          yaw: +p.yaw.toFixed(2),
          hp: Math.max(0, Math.ceil(p.hp)), maxHp: p.maxHp,
          energy: Math.max(0, Math.floor(p.xp)),
          pvp: !!g.pvpEnabled,
          mode: g.inMatch ? 'match' : 'solo',
          chatSince: this.lastChatId
        });
        if (res && res.ok) {
          g.applySync(res);
          setSync('ok', `在线 · ${res.online || 1} 人`);
          const dot = $('#sync-dot'); if (dot) dot.className = 'dot';
        } else if (res && res.status === 401) {
          setSync('fail', '登录已过期，请重新登录');
        }
      } catch (e) { /* 网络抖动忽略，下次再试 */ }
      finally { this.polling = false; }
    },

    onChat(list) {
      const log = $('#chat-log');
      (list || []).forEach((m) => {
        if (!m || !m.id) return;
        this.lastChatId = Math.max(this.lastChatId, m.id);
        const ownName = S.account && S.account.name;
        const own = ownName && m.n === ownName;
        if (log) {
          const row = document.createElement('div');
          row.className = 'cmsg' + (own ? ' own' : '');
          const d = new Date(m.ts || Date.now());
          const hh = String(d.getHours()).padStart(2, '0'), mi = String(d.getMinutes()).padStart(2, '0');
          const stageTxt = (ROLE_NAMES[m.r] || '') + (typeof stageName === 'function' ? '' : '');
          row.innerHTML = `<span class="ctag">${hh}:${mi}</span><span class="cn">${escH(m.n)}</span>${escH(m.t)}`;
          row.title = `${m.n} · ${ROLE_NAMES[m.r] || m.r || ''} · ${m.f === 'empire' ? '帝国' : '联盟'}`;
          log.appendChild(row);
          while (log.children.length > 80) log.removeChild(log.firstChild);
          log.scrollTop = log.scrollHeight;
        }
        if (!own && !this.chatOpen) {
          this.unread += 1;
          const ub = $('#chat-unread');
          if (ub) { ub.textContent = String(Math.min(99, this.unread)); ub.classList.remove('hidden'); }
        }
      });
    },

    toggleChat(force) {
      const panel = $('#chat-panel');
      if (!panel) return;
      this.chatOpen = typeof force === 'boolean' ? force : !this.chatOpen;
      panel.classList.toggle('hidden', !this.chatOpen);
      if (this.chatOpen) {
        this.unread = 0;
        const ub = $('#chat-unread'); if (ub) ub.classList.add('hidden');
        const log = $('#chat-log'); if (log) log.scrollTop = log.scrollHeight;
        const inp = $('#chat-input'); if (inp && window.innerWidth > 640) setTimeout(() => inp.focus(), 30);
      } else {
        const inp = $('#chat-input'); if (inp) inp.blur();
      }
    },

    async sendChat(text) {
      const t = String(text || '').trim();
      if (!t) return;
      if (!this.enabled || !S.token) { toast('本地模式未连接服务器，无法发送全服聊天', 'bad'); return; }
      const inp = $('#chat-input');
      try {
        const res = await Net.chatSend(t.slice(0, 90));
        if (res && res.ok) {
          if (res.message) this.onChat([res.message]);
          if (inp) inp.value = '';
        } else if (res && res.code === 'CHAT_FAST') {
          toast('发太快了，歇口气再发', 'bad');
        }
      } catch (e) { toast('发送失败，网络不稳', 'bad'); }
    },

    async sendPvpHit(targetId, dmg, kind) {
      if (!this.enabled || !S.token || !targetId) return;
      const now = Date.now();
      const minGap = kind === 'skill' ? 900 : (kind === 'spiderShot' ? 150 : kind === 'bullet' ? 180 : kind === 'laser' ? 800 : kind === 'core' ? 240 : kind === 'pounce' ? 500 : kind === 'cannon' ? 700 : 330);
      const last = this.hitCd.get(targetId) || 0;
      const key = `${kind}:${targetId}`;
      if (now - (this.hitCd.get(key) || 0) < (kind === 'melee' ? 330 : minGap)) return;
      if (kind === 'melee' && now - last < 200) return;
      this.hitCd.set(key, now);
      this.hitCd.set(targetId, now);
      try {
        const res = await Net.pvpHit(targetId, Math.max(1, Math.round(dmg)), kind);
        if (res && res.ok === false && now - this.warnAt > 2600) {
          if (res.code === 'FRIENDLY_PROTECTED') { this.warnAt = now; toast('不能打自己阵营 3 级以下的玩家', 'bad'); }
          else if (res.code === 'PVP_OFF') { this.warnAt = now; toast('对方关闭了「和敌人打架」，无法造成伤害', 'bad'); }
          else if (res.code === 'FRIENDLY' || res.code === 'MATCH_LOCK') { this.warnAt = now; toast('对局中只能攻击对方队伍', 'bad'); }
        }
      } catch (e) { /* ignore */ }
    },

    async queueJoin(mode) {
      if (!this.enabled || !S.token) { toast('本地模式无法匹配，请用在线模式登录 😂', 'bad'); return; }
      const g = S.game;
      if (!g) return;
      if (g.inMatch) { toast('你正在对局中，先打完这一把', 'bad'); return; }
      try {
        const res = await Net.matchQueue(mode === '2v2' ? '2v2' : '1v1');
        if (res && res.ok) {
          const pos = res.position || res.queue;
          this.queue = pos ? { mode: pos.mode || mode, size: pos.size, need: pos.need } : null;
          this.updateMatchUI();
          toast(pos ? `${mode} 已排队：${pos.size}/${pos.need} 人，等待对手…` : '匹配成功！即将进入对局…', 'good');
        } else {
          toast((res && res.message) || '加入匹配失败', 'bad');
        }
      } catch (e) { toast('匹配请求失败', 'bad'); }
    },

    async queueCancel() {
      this.queue = null;
      if (this.enabled && S.token) { try { await Net.matchCancel(); } catch (e) { /* ignore */ } }
      this.updateMatchUI();
    },

    updateMatchUI() {
      const st = $('#match-status');
      if (st) {
        const q = this.queue;
        st.textContent = q ? `已进入 ${q.mode} 匹配队列：${q.size}/${q.need} 人，等待其他玩家加入…` : '未排队 · 选择一个模式开始匹配';
      }
    },

    useLobby() {
      if (!this.enabled || !S.token) { toast('本地模式没有联机大厅，请用在线模式登录', 'bad'); return; }
      this.matchOpen = true;
      showModal('modal-match');
      this.updateMatchUI();
    },

    useSolo() {
      const g = S.game; if (!g) return;
      if (this.queue) this.queueCancel();
      g.buffUntil = Date.now() + 300000;
      g.updateMultiplayerUI();
      flashScreen();
      AudioFX.evolve();
      toast('单机闯关模式：5 分钟内击杀能量 2×！打马桶人刷起来 😂', 'good');
    },

    /* UI 正中连点：40 秒内点满 100 下 → 出现左上角管理员密码框 */
    handleCenterTap() {
      if (S.screen !== 'game' || !S.game) return false;
      const now = Date.now();
      if (!this.centerFirstAt || now - this.centerFirstAt > 40000) {
        this.centerFirstAt = now;
        this.centerCount = 0;
      }
      this.centerCount += 1;
      const left = Math.max(0, 40 - (now - this.centerFirstAt) / 1000);
      const pill = $('#center-tap-pill');
      if (this.centerCount >= 100) {
        this.centerCount = 0; this.centerFirstAt = 0;
        if (pill) {
          pill.textContent = '✅ 100 / 100 · 管理员入口开启';
          pill.classList.remove('hidden');
          clearTimeout(this.centerPillTimer);
          this.centerPillTimer = setTimeout(() => pill.classList.add('hidden'), 1600);
        }
        if (typeof unlockAdminGate === 'function') unlockAdminGate();
        return true;
      }
      if (pill) {
        pill.innerHTML = `🖱 连点中 ${this.centerCount} / 100 · 剩余 <b>${left.toFixed(1)}</b>s`;
        pill.classList.remove('hidden');
        clearTimeout(this.centerPillTimer);
        this.centerPillTimer = setTimeout(() => pill.classList.add('hidden'), 1600);
      }
      if (this.centerCount % 20 === 0) { try { AudioFX.ui(); } catch (e) { /* ignore */ } }
      return false;
    },

    togglePvp() {
      const g = S.game; if (!g) return;
      g.pvpEnabled = !g.pvpEnabled;
      try { localStorage.setItem('sk_pvp', g.pvpEnabled ? '1' : '0'); } catch (e) { /* ignore */ }
      g.updateMultiplayerUI();
      toast(g.pvpEnabled ? '和敌人玩家打架：已开启 ⚔' : '和敌人玩家打架：已关闭（别人打你也无效）🕊', g.pvpEnabled ? '' : 'good');
    },

    async adminCheck(pass) {
      const key = String(pass || '').trim();
      if (!key) return { ok: false, message: '请输入管理员密码' };
      if (!S.serverOnline) {
        // 本地/离线模式：通过内置哈希校验管理员密码，只开放本机控制台（测试新角色）
        let hex = '';
        try {
          if (window.crypto && crypto.subtle && window.TextEncoder) {
            const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sk-local-admin-v1:' + key));
            hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
          }
        } catch (e) { hex = ''; }
        if (hex && hex === '6b791802043d3c3f76315b2579e4951b76955269061024949d4c34032fbd4c7c') {
          this.adminKey = key;
          this.localAdmin = true;
          try { sessionStorage.setItem('sk_admin_key', key); } catch (e) { /* ignore */ }
          return { ok: true, local: true };
        }
        return { ok: false, message: '密码不对（本地模式只能打开测试角色面板）' };
      }
      this.localAdmin = false;
      const res = await Net.adminCheck(key);
      if (res && res.ok) {
        this.adminKey = key;
        try { sessionStorage.setItem('sk_admin_key', key); } catch (e) { /* ignore */ }
        return { ok: true };
      }
      return { ok: false, message: (res && res.message) || '密码不对，特殊点还没认你 🌚' };
    },

    openAdminConsole() {
      showModal('modal-admin');
      const tabs = $$('.atab');
      tabs.forEach((b) => b.classList.toggle('hidden', !!this.localAdmin && b.dataset.atab !== 'test'));
      if (this.localAdmin) {
        this.switchAdminTab('test');
        this.adminMsg('本地离线管理员：仅「测试新角色」可用；封号/踢人/流量需要连接存档服务器。', false);
        return;
      }
      this.switchAdminTab('players');
      this.adminLoadPlayers();
      this.adminLoadTraffic();
      clearInterval(this.trafficTimer);
      this.trafficTimer = setInterval(() => {
        const m = $('#modal-admin');
        if (!m || m.classList.contains('hidden')) return;
        this.adminLoadTraffic();
      }, 2000);
    },

    closeAdminConsole() {
      clearInterval(this.trafficTimer); this.trafficTimer = null;
      hideModal('modal-admin');
    },

    switchAdminTab(tab) {
      this.adminTab = tab;
      $$('.atab').forEach((b) => b.classList.toggle('active', b.dataset.atab === tab));
      ['players', 'traffic', 'test'].forEach((t) => {
        const el = document.getElementById(`apane-${t}`);
        if (el) el.classList.toggle('hidden', t !== tab);
      });
    },

    adminMsg(txt, bad) {
      const el = $('#adm-msg');
      if (el) { el.textContent = txt || ''; el.style.color = bad ? '#ff8f9c' : '#8ff0b5'; }
    },

    async adminLoadPlayers() {
      if (!this.adminKey) return;
      const list = $('#adm-list');
      try {
        const res = await Net.adminPlayers(this.adminKey);
        if (!res || !res.ok) {
          if (res && res.status === 401) this.lockAdmin('管理员密钥不对或已失效');
          return;
        }
        const rows = res.players || [];
        if (!list) return;
        if (!rows.length) { list.innerHTML = '<div class="empty">还没有玩家</div>'; return; }
        list.innerHTML = rows.map((pl) => {
          const roleTxt = pl.hasSave ? `${ROLE_NAMES[pl.role] || pl.role || ''} · ${stageName(pl.stage || 0, pl.role || 'cameraman')}` : '未选角色';
          const banTxt = pl.banned ? ` · <b style="color:#ff8f9c;">已封禁</b>${pl.ban && pl.ban.permanent ? '(永久)' : ''}` : '';
          return `<div class="adm-row ${pl.banned ? 'banned' : ''}">
            <span class="arname">${escH(pl.name)}</span>
            <span class="armeta">${escH(roleTxt)} · 击杀 ${pl.kills || 0}${banTxt}</span>
            <button data-adm-kick="${escH(pl.name)}">踢出</button>
            ${pl.banned
              ? `<button data-adm-unban="${escH(pl.name)}">解封</button>`
              : `<button class="danger" data-adm-ban="${escH(pl.name)}">封号</button>`}
          </div>`;
        }).join('');
      } catch (e) { /* ignore */ }
    },

    async adminLoadTraffic() {
      if (!this.adminKey) return;
      try {
        let res = await Net.adminTraffic(this.adminKey);
        if (!res || !res.ok) { if (res && res.status === 401) this.lockAdmin('管理员密钥不对或已失效'); return; }
        if (res.traffic) res = res.traffic;
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
        set('tr-online', res.online || 0);
        set('tr-rps', res.rps || 0);
        set('tr-60', res.last60Total || 0);
        set('tr-peak', res.peakPerSec || 0);
        const peak = Math.max(1, res.peakPerSec || 1);
        const bars = $('#traffic-bars');
        if (bars) {
          bars.innerHTML = (res.last60 || []).map((v) => {
            const h = v > 0 ? Math.max(4, Math.round((v / peak) * 62)) : 2;
            return `<i style="height:${h}px;opacity:${v > 0 ? 1 : 0.4};" title="${v} 次/秒"></i>`;
          }).join('');
        }
        const meta = $('#traffic-meta');
        if (meta) {
          const q = res.queue || {};
          const eps = (res.endpoints || []).map((e) => `${e.path} ×${e.count}`).join(' · ');
          meta.innerHTML = `累计请求 ${res.total || 0} · 队列 1v1:${q['1v1'] || 0} / 2v2:${q['2v2'] || 0} · 进行中对局 ${res.activeMatches || 0}<br>热门接口：${escH(eps || '暂无')}`;
        }
      } catch (e) { /* ignore */ }
    },

    lockAdmin(msg) {
      this.adminKey = '';
      try { sessionStorage.removeItem('sk_admin_key'); } catch (e) { /* ignore */ }
      this.closeAdminConsole();
      clearInterval(this.gateTimer); this.gateTimer = null;
      const gate = $('#admin-gate');
      if (gate) gate.classList.add('hidden');
      toast(msg || '管理员密钥已失效', 'bad');
    },

    async adminBan(name, reason, days) {
      const res = await Net.adminBan(this.adminKey, name, reason, days);
      if (res && res.ok) {
        this.adminMsg(`已封禁 ${res.name}：${res.ban && res.ban.permanent ? '永久' : (days + ' 天')}`, false);
        toast(`已封禁 ${res.name}`, 'good');
      } else if (res && res.status === 401) this.lockAdmin();
      else this.adminMsg((res && res.message) || '封禁失败', true);
      this.adminLoadPlayers(); this.adminLoadTraffic();
    },

    async adminUnban(name) {
      const res = await Net.adminUnban(this.adminKey, name);
      if (res && res.ok) { this.adminMsg(`已解封 ${res.name}`, false); toast(`已解封 ${res.name}`, 'good'); }
      else if (res && res.status === 401) this.lockAdmin();
      else this.adminMsg((res && res.message) || '解封失败', true);
      this.adminLoadPlayers(); this.adminLoadTraffic();
    },

    async adminKick(name, reason) {
      const res = await Net.adminKick(this.adminKey, name, reason || '被管理员移出战场');
      if (res && res.ok) {
        this.adminMsg(`已把 ${res.name || name} 踢出战场`, false);
        toast(`已踢出 ${res.name || name}`, 'good');
      } else if (res && res.status === 401) this.lockAdmin();
      else this.adminMsg((res && res.message) || '踢人失败', true);
      this.adminLoadPlayers(); this.adminLoadTraffic();
    }
  };

  /* UI 正中 40 秒内连点 100 下后才调用：显示左上角管理员密码输入框，限时 40 秒 */
  function unlockAdminGate() {
    const gate = $('#admin-gate');
    if (!gate) return;
    gate.classList.remove('hidden');
    const msg = $('#admin-gate-msg');
    if (msg) {
      if (!S.serverOnline) { msg.style.color = '#ffd98a'; msg.textContent = '提示：当前为本地离线模式，管理员密码可打开本地控制台（仅测试新角色）'; }
      else msg.textContent = '';
    }
    const inp = $('#admin-pass-input');
    if (inp) {
      let saved = '';
      try { saved = sessionStorage.getItem('sk_admin_key') || ''; } catch (e) { /* ignore */ }
      inp.value = saved;
      // 第 100 下点击本身就是用户手势：同步聚焦，让手机直接弹输入法（不再只在桌面自动聚焦）
      try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) { /* ignore */ } }
    }
    MP.gateExpireAt = Date.now() + 40000;
    clearInterval(MP.gateTimer);
    const kicker = $('#admin-gate-kicker');
    const tick = () => {
      const left = Math.max(0, Math.ceil((MP.gateExpireAt - Date.now()) / 1000));
      if (kicker) kicker.textContent = `ADMIN ACCESS · 管理员入口 · 剩余 ${left}s`;
      if (left <= 0) {
        clearInterval(MP.gateTimer); MP.gateTimer = null;
        if (!gate.classList.contains('hidden')) {
          gate.classList.add('hidden');
          toast('管理员入口已超时关闭（限 40 秒）', 'bad');
        }
      }
    };
    tick();
    MP.gateTimer = setInterval(tick, 250);
    toast('管理员入口已开启：40 秒内输入管理员密码 🔐', 'good');
    flashScreen();
  }

  function setupMultiplayerUI() {
    try { MP.adminKey = sessionStorage.getItem('sk_admin_key') || ''; } catch (e) { MP.adminKey = ''; }
    const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };

    // UI 正中间连点 100 次（限 40 秒）→ 管理员入口
    const gameCanvas = document.getElementById('game-canvas');
    if (gameCanvas) {
      gameCanvas.addEventListener('pointerdown', (e) => {
        if (S.screen !== 'game' || !S.game) return;
        const dx = e.clientX - window.innerWidth / 2;
        const dy = e.clientY - window.innerHeight / 2;
        if (Math.abs(dx) <= 95 && Math.abs(dy) <= 95) MP.handleCenterTap();
      }, { capture: true });
    }

    on('#btn-mode-lobby', 'click', () => MP.useLobby());
    on('#btn-mode-solo', 'click', () => MP.useSolo());
    on('#btn-pvp', 'click', () => MP.togglePvp());
    on('#btn-chat', 'click', () => MP.toggleChat());
    on('#btn-chat-close', 'click', () => MP.toggleChat(false));
    on('#btn-chat-send', 'click', () => { const inp = $('#chat-input'); if (inp) MP.sendChat(inp.value); });
    on('#chat-input', 'keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); MP.sendChat(e.target.value); }
    });
    on('#btn-mode-solo', 'pointerdown', (e) => e.stopPropagation());

    // 匹配弹窗
    $$('[data-match-mode]').forEach((b) => b.addEventListener('click', () => MP.queueJoin(b.dataset.matchMode)));
    on('#btn-match-cancel', 'click', () => { if (MP.queue) MP.queueCancel(); MP.matchOpen = false; hideModal('modal-match'); });

    // 管理员入口（只在规则触发后可见）
    on('#btn-admin-pass', 'click', async () => {
      const inp = $('#admin-pass-input');
      const msg = $('#admin-gate-msg');
      if (msg) { msg.style.color = '#ffd98a'; msg.textContent = '校验中…'; }
      let r;
      try { r = await MP.adminCheck(inp ? inp.value : ''); } catch (e) { r = { ok: false, message: '网络异常，校验失败' }; }
      if (r.ok) {
        if (msg) msg.textContent = '';
        clearInterval(MP.gateTimer); MP.gateTimer = null;
        const gate = $('#admin-gate'); if (gate) gate.classList.add('hidden');
        MP.openAdminConsole();
        toast('管理员控制台已接入 ⚙', 'good');
      } else if (msg) {
        msg.style.color = '#ff8f9c';
        msg.textContent = r.message || '密码不对';
      }
    });
    on('#admin-pass-input', 'keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); const b = $('#btn-admin-pass'); if (b) b.click(); }
    });

    // 手机 WebView 输入法兜底：在真实点击手势里同步 focus()，确保软键盘弹出
    const armImeInput = (sel) => {
      const inp = $(sel);
      if (!inp || inp.dataset.imeArmed) return;
      inp.dataset.imeArmed = '1';
      const focusNow = () => {
        if (document.activeElement === inp) return;
        try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) { /* ignore */ } }
        try { const n = String(inp.value || '').length; inp.setSelectionRange(n, n); } catch (e) { /* ignore */ }
      };
      ['pointerup', 'touchend', 'click'].forEach((ev) => inp.addEventListener(ev, focusNow, { passive: true }));
    };
    armImeInput('#admin-pass-input');
    armImeInput('#chat-input');

    // 管理员控制台
    on('#btn-admin-close', 'click', () => MP.closeAdminConsole());
    $$('.atab').forEach((b) => b.addEventListener('click', () => MP.switchAdminTab(b.dataset.atab)));
    on('#adm-btn-refresh', 'click', () => { MP.adminLoadPlayers(); MP.adminLoadTraffic(); });
    on('#adm-btn-ban', 'click', () => {
      const name = ($('#adm-name') && $('#adm-name').value || '').trim();
      if (!name) { MP.adminMsg('先填玩家昵称', true); return; }
      const days = Number(($('#adm-days') && $('#adm-days').value) || 7);
      const reason = ($('#adm-reason') && $('#adm-reason').value || '').trim() || '违反游戏规则';
      MP.adminBan(name, reason, days);
    });
    on('#adm-btn-unban', 'click', () => {
      const name = ($('#adm-name') && $('#adm-name').value || '').trim();
      if (!name) { MP.adminMsg('先填玩家昵称', true); return; }
      MP.adminUnban(name);
    });
    on('#adm-btn-kick', 'click', () => {
      const name = ($('#adm-name') && $('#adm-name').value || '').trim();
      if (!name) { MP.adminMsg('先填玩家昵称', true); return; }
      const reason = ($('#adm-reason') && $('#adm-reason').value || '').trim() || '被管理员移出战场';
      MP.adminKick(name, reason);
    });
    on('#adm-list', 'click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      const kickName = btn.getAttribute('data-adm-kick');
      const banName = btn.getAttribute('data-adm-ban');
      const unbanName = btn.getAttribute('data-adm-unban');
      const days = Number(($('#adm-days') && $('#adm-days').value) || 7);
      const reason = ($('#adm-reason') && $('#adm-reason').value || '').trim() || '违反游戏规则';
      if (kickName) MP.adminKick(kickName, reason);
      else if (banName) MP.adminBan(banName, reason, days);
      else if (unbanName) MP.adminUnban(unbanName);
    });

    // 测试新角色
    $$('#test-roles [data-test-role]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.testRole;
      MP.closeAdminConsole();
      if (S.game) S.game.setTestModel(kind === 'reset' ? 'reset' : kind);
    }));

    // 防止 HUD 按钮点击传到 canvas
    ['#admin-gate', '#chat-panel', '#btn-chat', '.mode-bar'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('pointerdown', (e) => e.stopPropagation());
    });
  }

  /* ==================== 同步状态 ==================== */
  function setSync(state, text) {
    const dot = $('#sync-dot');
    const label = $('#sync-text');
    if (dot) {
      dot.className = 'dot';
      if (state === 'saving') dot.classList.add('saving');
      if (state === 'fail') dot.classList.add('fail');
    }
    if (label) label.textContent = text;
  }

  /* ==================== 存档 ==================== */
  function buildSavePayload() {
    const g = S.game;
    if (!g) return null;
    const p = g.player;
    return {
      faction: (S.save && S.save.faction) || 'alliance',
      role: g.currentRole(),
      stage: p.stage,
      branch: p.branch || null,
      xp: Math.floor(p.xp),
      kills: p.kills,
      deaths: p.deaths,
      playTime: Math.floor(g.playBase + g.sessionTime),
      bestWave: Math.max(g.wave, (S.save && S.save.bestWave) || 1),
      hp: Math.ceil(p.hp)
    };
  }

  function saveLocalNow() {
    if (!S.game || !S.save) return;
    const payload = buildSavePayload();
    if (!payload) return;
    const merged = Object.assign({}, S.save, payload, { name: (S.save && S.save.name) || S.localName || '本地监控员' });
    if (writeLocal(merged)) {
      S.save = merged;
      setSync('ok', `本地已保存 ${nowText()}`);
    } else {
      setSync('fail', '本地保存失败');
    }
  }

  async function saveNow(silent = false) {
    if (S.banned) return;
    if (!S.game || !S.save) return;
    if (S.mode === 'local') { saveLocalNow(); return; }
    if (S.saving) return;
    const payload = buildSavePayload();
    if (!payload) return;
    S.saving = true;
    setSync('saving', '同步中…');
    try {
      const res = await Net.save(payload);
      if (res.ok) {
        S.save = res.save;
        setSync('ok', `已同步 ${nowText()}`);
      } else if (res.code === 'BANNED') {
        setSync('fail', '账号已被封禁');
      } else {
        setSync('fail', res.code === 'ROLE_LOCKED' ? '角色锁定校验失败' : '同步失败');
        if (!silent) toast(res.message || '存档同步失败', 'bad');
      }
    } catch (e) {
      setSync('fail', '同步失败');
      if (!silent) toast('网络抖动，存档稍后重试', 'bad');
    } finally {
      S.saving = false;
    }
  }

  /* ==================== 封号处理 ==================== */
  function fmtBanTime(ts) {
    try {
      const d = new Date(ts);
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch (e) { return '—'; }
  }

  function showBanScreen(data) {
    const info = (data && data.ban) || {};
    const who = (S.account && S.account.name) || (data && data.name) || (S.pendingBanName || '');
    S.banned = true;
    S.token = '';
    try { localStorage.removeItem('sk_token'); } catch (e) { /* ignore */ }
    if (S.game) S.game.paused = true;
    Music.stop();
    const ov = $('#ban-overlay');
    if (!ov) return;
    const setT = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    setT('#ban-kicker', 'ACCOUNT BANNED · 封号通知');
    setT('#ban-title', '账号已被封禁');
    setT('#ban-reason-label', '封禁原因');
    setT('#ban-time-label', '解封时间');
    setT('#ban-tip', '封禁期间无法登录在线模式、无法读写云端存档，也不会出现在排行榜中。到期后自动解封；永久封禁需管理员手动解封。');
    setT('#ban-name', who ? `玩家：${who}` : '该账号已被拦截');
    setT('#ban-reason', info.reason || '违反游戏规则');
    setT('#ban-time', info.permanent ? '永久封禁（不可自动解封）' : `封禁至 ${fmtBanTime(info.until)}（到期自动解封）`);
    const snd = $('#btn-ban-back'); if (snd) snd.textContent = '返回启动页';
    ov.classList.remove('hidden');
    $$('.modal').forEach((m) => m.classList.add('hidden'));
    if (typeof MP !== 'undefined' && MP.stop) MP.stop();
  }

  function showKickScreen(data) {
    const reason = (data && (data.reason || data.message)) || '被管理员移出战场';
    const who = (S.account && S.account.name) || (data && data.name) || '';
    S.kicked = true;
    S.token = '';
    try { localStorage.removeItem('sk_token'); } catch (e) { /* ignore */ }
    if (S.game) S.game.paused = true;
    Music.stop();
    if (typeof MP !== 'undefined' && MP.stop) MP.stop();
    const ov = $('#ban-overlay');
    if (!ov) return;
    const setT = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    setT('#ban-kicker', 'KICKED · 移出战场通知');
    setT('#ban-title', '你已被管理员踢出');
    setT('#ban-name', who ? `玩家：${who}` : '你已被移出本局');
    setT('#ban-reason-label', '踢出原因');
    setT('#ban-reason', reason);
    setT('#ban-time-label', '当前状态');
    setT('#ban-time', '已断线 · 未被封号，可重新登录');
    setT('#ban-tip', '你被管理员移出了战场，本局进度已停止同步；这不是封号，重新登录即可继续。');
    const btn = $('#btn-ban-back'); if (btn) btn.textContent = '返回启动页重新登录';
    ov.classList.remove('hidden');
    $$('.modal').forEach((m) => m.classList.add('hidden'));
  }

  /* ==================== 进入游戏 ==================== */
  function syncRoleUI(role, stage, form) {
    const isChariot = role === 'chariot' || (role === 'cameraman' && Number(stage) >= 4);
    const avatarEl = $('#hud-avatar');
    const skillBtn = $('#btn-skill');
    const skill2Btn = $('#btn-skill2');
    const skill3Btn = $('#btn-skill3');
    const flyBtn = $('#btn-fly');
    const altRow = $('#alt-row');
    const hudExtra = $('.hud-extra');
    const formBtn = $('#btn-form');
    const atkBtn = $('#btn-attack');
    const setText = (btn, sel, txt) => { if (!btn) return; const el = btn.querySelector(sel); if (el) el.textContent = txt; };
    const setHidden = (btn, hidden) => { if (btn) btn.classList.toggle('hidden', !!hidden); };
    const setLocked = (btn, locked) => { if (btn) btn.classList.toggle('locked', !!locked); };

    const p = S.game && S.game.player;
    const titanForm = Number(form) || (p && p.form) || 1;
    const stageNum = Number(stage) || 0;
    const flying = !!(p && p.flying && role === 'proto1');
    const victory = !!(p && role === 'titan10' && stageNum >= 1);
    const vFlying = !!(p && p.flying && victory);

    if (hudExtra) hudExtra.classList.toggle('is-victory', victory);
    setHidden(skill2Btn, true);
    setHidden(formBtn, true);
    setHidden(skill3Btn, true);
    setHidden(flyBtn, true);
    setHidden(altRow, true);
    setHidden(skillBtn, false);
    setLocked(skillBtn, false);
    setLocked(skill2Btn, false);
    setLocked(skill3Btn, false);
    setLocked(flyBtn, false);
    setLocked(atkBtn, false);

    if (role === 'titan10' && stageNum >= 2) {
      // 泰坦监控人3.0 王者归来：机炮 + 核心 + 重力枪 + 轨道炮 + 飞行（无形态切换）
      if (avatarEl) avatarEl.textContent = vFlying ? '🛸' : '👑';
      setHidden(skillBtn, false);
      setHidden(skill2Btn, false);
      setHidden(skill3Btn, false);
      setHidden(flyBtn, false);
      setHidden(formBtn, true);
      setText(atkBtn, '.icon', '🎯'); setText(atkBtn, '.label', '机炮');
      setText(skillBtn, '.icon', '🔥'); setText(skillBtn, '.label', '核心');
      setText(skill2Btn, '.icon', '🧲'); setText(skill2Btn, '.label', '重力枪');
      setText(skill3Btn, '.icon', '🚄'); setText(skill3Btn, '.label', '轨道炮');
      setText(flyBtn, '.icon', vFlying ? '🛬' : '🛫');
      setText(flyBtn, '.label', vFlying ? '降落' : '飞行');
      if (vFlying) {
        setHidden(altRow, false);
        setLocked(skillBtn, true);
      }
      return;
    }
    if (role === 'toilet') {
      if (avatarEl) avatarEl.textContent = '🚽';
      setText(atkBtn, '.icon', '🦷'); setText(atkBtn, '.label', '撕咬');
      setText(skillBtn, '.icon', '💨'); setText(skillBtn, '.label', '冲水');
      setHidden(skill2Btn, false);
      setText(skill2Btn, '.icon', '📢'); setText(skill2Btn, '.label', '嘶吼');
      return;
    }
    if (role === 'titan10' && victory) {
      // 泰坦监控人1.0全胜：形态 + 飞扑 + 手炮 + 飞行 / 高度调节
      if (avatarEl) avatarEl.textContent = vFlying ? '🛸' : (titanForm === 1 ? '🛡️' : '🦾');
      setHidden(skillBtn, false);
      setHidden(skill2Btn, false);
      setHidden(formBtn, false);
      setHidden(skill3Btn, false);
      setHidden(flyBtn, false);
      setText(atkBtn, '.icon', titanForm === 1 ? '🛡️' : '👊');
      setText(atkBtn, '.label', titanForm === 1 ? '盾击' : '手臂');
      setText(skillBtn, '.icon', '🔥'); setText(skillBtn, '.label', '核心');
      setText(skill2Btn, '.icon', '🦘'); setText(skill2Btn, '.label', '飞扑');
      setText(skill3Btn, '.icon', '💣'); setText(skill3Btn, '.label', '手炮');
      setText(formBtn, '.icon', titanForm === 1 ? '✊' : '🛡️');
      setText(formBtn, '.label', titanForm === 1 ? '切空手' : '切持盾');
      setText(flyBtn, '.icon', vFlying ? '🛬' : '🛫');
      setText(flyBtn, '.label', vFlying ? '降落' : '飞行');
      if (vFlying) {
        // 飞行中：手炮 + 高度调节 + 降落；近战 / 核心 / 飞扑 / 切形态全部收起
        setHidden(formBtn, true);
        setHidden(skill2Btn, true);
        setHidden(altRow, false);
        setLocked(skillBtn, true);
        setLocked(atkBtn, true);
        setLocked(skill2Btn, true);
      } else {
        setLocked(skillBtn, titanForm === 1);
        setLocked(skill2Btn, titanForm === 1);
      }
    } else if (role === 'titan10') {
      if (avatarEl) avatarEl.textContent = titanForm === 1 ? '🛡️' : '🦾';
      setHidden(skillBtn, false);
      setHidden(skill2Btn, false);
      setHidden(formBtn, false);
      setText(atkBtn, '.icon', titanForm === 1 ? '🛡️' : '👊');
      setText(atkBtn, '.label', titanForm === 1 ? '盾击' : '手臂');
      setText(skillBtn, '.icon', '🔥'); setText(skillBtn, '.label', '核心');
      setText(skill2Btn, '.icon', '🦘'); setText(skill2Btn, '.label', '飞扑');
      setText(formBtn, '.icon', titanForm === 1 ? '✊' : '🛡️');
      setText(formBtn, '.label', titanForm === 1 ? '切空手' : '切持盾');
      // 持盾形态：核心/飞扑锁定，只能盾击
      setLocked(skillBtn, titanForm === 1);
      setLocked(skill2Btn, titanForm === 1);
    } else if (role === 'proto1') {
      if (avatarEl) avatarEl.textContent = '🚀';
      setHidden(skillBtn, false);
      setHidden(skill2Btn, false);
      setText(atkBtn, '.icon', '👊'); setText(atkBtn, '.label', '手臂');
      setText(skillBtn, '.icon', '🔥'); setText(skillBtn, '.label', '核心');
      setText(skill2Btn, '.icon', '✈️'); setText(skill2Btn, '.label', '飞行');
      // 飞行期间：普攻 + 核心 + 其它技能全部锁定
      setLocked(atkBtn, flying);
      setLocked(skillBtn, flying);
      setLocked(skill2Btn, flying);
    } else if (isChariot) {
      if (avatarEl) avatarEl.textContent = '🛡️';
      setText(skillBtn, '.icon', '⚡'); setText(skillBtn, '.label', '激光');
      setText(atkBtn, '.icon', '🔫'); setText(atkBtn, '.label', '子弹');
    } else {
      if (avatarEl) avatarEl.textContent = role === 'speakerman' ? '🔊' : '📹';
      setText(skillBtn, '.icon', '💥'); setText(skillBtn, '.label', '闪光');
      setText(atkBtn, '.icon', '👊'); setText(atkBtn, '.label', '攻击');
    }
  }

  function enterGame() {
    if (!S.save) return;
    if (!S.game) {
      try {
        S.game = new Game();
      } catch (e) {
        console.error(e);
        toast('3D 初始化失败，请换浏览器再试', 'bad');
        return;
      }
    }
    S.game.applySave(S.save);
    S.game.specialHits = 0;
    S.game.specialReadyUntil = 0;
    S.game.inMatch = false;
    S.game.match = null;
    clearInterval(MP.gateTimer); MP.gateTimer = null;
    MP.centerCount = 0; MP.centerFirstAt = 0; MP.gateExpireAt = 0;
    const gateEl = $('#admin-gate'); if (gateEl) gateEl.classList.add('hidden');
    const cpEl = $('#center-tap-pill'); if (cpEl) cpEl.classList.add('hidden');
    MP.chatOpen = false;
    const chatPanel = $('#chat-panel'); if (chatPanel) chatPanel.classList.add('hidden');
    S.kicked = false;
    showScreen('game');
    S.game.start();
    Music.start();
    if (S.mode === 'online') MP.start();
    const name = S.mode === 'local' ? (S.save.name || '本地监控员') : ((S.account && S.account.name) || S.save.name || '监控员');
    $('#hud-name').textContent = name;
    $('#hud-faction').textContent = FACTION_NAMES[S.save.faction] || '联盟';
    const roleKey = S.game.currentRole();
    const p = S.game.player;
    $('#hud-role').textContent = roleHudName(roleKey, p.stage);
    syncRoleUI(roleKey, p.stage, p.form);
    S.game.syncViewUI();
    const full = stageName(p.stage, roleKey);
    S.game.updateStageUI();
    setSync('ok', S.mode === 'local' ? '本地存档已读取' : '存档已读取');
    const tag = S.mode === 'local' ? '本地档案' : '档案';
    toast(`${tag}载入：${full} · 击杀 ${p.kills}`, 'good');
    if (roleKey === 'chariot' || (roleKey === 'cameraman' && p.stage >= 4)) {
      toast(p.stage >= 4 && p.xp >= (stageData(4, 'cameraman').xpNext || 1e9) ? '反寄生战车满能量：点击/继续战斗将弹出分支选择（泰坦1.0 / 原型机1号）' : '反寄生战车已出动：继续攒满 3600 能量，可在 Stage 5 二选一进化', '');
    }
    if (roleKey === 'speakerman' && p.stage === 2) toast('大型音响人已就位，音浪准备开轰', '');
    if (roleKey === 'cameraman' && p.stage === 2) toast('大型监控人已就位，马桶人小心点', '');
    if (roleKey === 'cameraman' && p.stage === 3) toast('蜘蛛监控人出击：四条蛛腿，一个巨型镜头', '');
    if (roleKey === 'titan10' && p.stage >= 1) toast('泰坦监控人1.0全胜：H 手炮远程、U 起飞/降落、↑↓ 调高度', 'good');
    else if (roleKey === 'titan10') toast('监控人分支 · 泰坦监控人1.0：F 切换持盾/空手；空手 K 核心、L 飞扑', 'good');
    if (roleKey === 'proto1') toast('监控人分支 · 原型机1号：K 核心喷射，L 固定高度飞行（飞行中禁攻击）', 'good');
  }

  /* ==================== 启动流程 ==================== */
  function bootLog(msg, pct, status) {
    const log = $('#boot-log');
    const bar = $('#boot-bar-fill');
    const dot = $('#boot-dot');
    if (log) log.textContent = msg;
    if (bar && typeof pct === 'number') bar.style.width = `${pct}%`;
    if (dot && status) {
      dot.className = `dot ${status}`;
    }
  }

  function showModeChooser(titleText) {
    const err = $('#boot-error');
    if (err) err.classList.add('hidden');
    const modes = $('#boot-modes');
    if (modes) modes.classList.remove('hidden');
    const online = $('#btn-mode-online');
    const onlineSub = $('#online-sub');
    if (online) {
      online.classList.toggle('offline', !S.serverOnline);
      online.parentElement && online.parentElement.classList.toggle('offline', !S.serverOnline);
    }
    if (onlineSub) onlineSub.textContent = S.serverOnline ? '连接成功 · 服务器存档与排行榜' : '存档服务器离线 · 当前进不去';
    const local = readLocal();
    S.local = local;
    const localSub = $('#local-sub');
    if (localSub) {
      localSub.textContent = (local && local.role)
        ? `继续本地档案：${local.name || '本地监控员'} · ${stageName(local.stage, local.role)}`
        : '无需服务器 · 存档保存在本机';
    }
    const clearBtn = $('#btn-local-clear');
    if (clearBtn) clearBtn.classList.toggle('hidden', !(local && local.role));
    if (titleText) bootLog(titleText, 100, S.serverOnline ? 'ok' : 'bad');
  }

  async function boot() {
    const modes = $('#boot-modes');
    if (modes) modes.classList.add('hidden');
    bootLog('正在连接存档服务器…', 10, '');
    await resolveApiBase();
    const ok = await Net.health(5000);
    S.serverOnline = ok;
    const serverEl = $('#boot-server');
    if (serverEl) serverEl.textContent = ok ? '在线' : '离线';
    const authTime = $('#auth-server-time');
    if (authTime) authTime.textContent = nowText();

    if (ok) {
      bootLog('存档服务器在线，校验本地凭证…', 55, 'ok');
      if (S.token) {
        try {
          const res = await Net.getSave();
          if (res && res.ok) {
            S.account = res.account;
            S.save = res.save;
            if (S.save && S.save.role) {
              S.mode = 'online';
              bootLog('档案读取成功，正在接入战场…', 100, 'ok');
              setTimeout(() => enterGame(), 260);
              return;
            }
          } else if (res && res.code === 'BANNED') {
            S.account = null;
            S.save = null;
            return;
          } else if (res && (res.code === 'UNAUTHORIZED' || res.status === 401)) {
            localStorage.removeItem('sk_token');
            S.token = '';
            S.account = null;
            S.save = null;
          }
        } catch (e) { /* ignore and fall through */ }
      }
      showModeChooser('服务器在线 · 选择进入方式');
    } else {
      showModeChooser('存档服务器离线 · 可先玩本地模式');
    }
  }

  function enterLocal() {
    S.mode = 'local';
    const existing = readLocal();
    S.local = existing;
    if (existing && existing.role) {
      S.save = existing;
      enterGame();
      return;
    }
    const input = $('#local-name');
    if (input) input.value = '本地监控员';
    showScreen('local');
  }

  function startLocalFresh() {
    const input = $('#local-name');
    let name = (input && input.value || '').trim();
    if (name.length < 2) name = '本地监控员';
    if (name.length > 12) name = name.slice(0, 12);
    S.mode = 'local';
    S.localName = name;
    S.save = null;
    const pname = $('#faction-player');
    if (pname) pname.textContent = name;
    AudioFX.ui();
    showScreen('faction');
  }

  /* ==================== 登录 / 注册 ==================== */
  function renderAuth() {
    const nameEl = $('#faction-player');
    if (nameEl && S.account) nameEl.textContent = S.account.name;
    $('#auth-name').value = '';
    $('#auth-pass').value = '';
    $('#auth-error').textContent = '';
  }

  function setAuthMode(mode) {
    S.authMode = mode;
    $$('#auth-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.authTab === mode));
    const btn = $('#auth-submit');
    if (btn) btn.textContent = mode === 'register' ? '创建档案并接入' : '连接档案';
    $('#auth-pass').setAttribute('autocomplete', mode === 'register' ? 'new-password' : 'current-password');
  }

  async function submitAuth() {
    const name = $('#auth-name').value.trim();
    const pass = $('#auth-pass').value;
    const errEl = $('#auth-error');
    const btn = $('#auth-submit');
    errEl.textContent = '';

    if (name.length < 2) { errEl.textContent = '昵称至少 2 位'; return; }
    if (pass.length < 4) { errEl.textContent = '密码至少 4 位'; return; }

    btn.disabled = true;
    btn.textContent = S.authMode === 'register' ? '创建中…' : '连接中…';
    try {
      const res = S.authMode === 'register' ? await Net.register(name, pass) : await Net.login(name, pass);
      if (!res.ok) {
        errEl.textContent = res.message || '登录失败';
        return;
      }
      S.banned = false;
      const banOv = $('#ban-overlay');
      if (banOv) banOv.classList.add('hidden');
      S.mode = 'online';
      S.token = res.token;
      localStorage.setItem('sk_token', S.token);
      S.account = res.account;
      S.save = res.save;
      AudioFX.ui();
      if (S.save && S.save.role) {
        enterGame();
      } else {
        const pname = $('#faction-player');
        if (pname) pname.textContent = S.account.name;
        showScreen('faction');
      }
    } catch (e) {
      errEl.textContent = '连不上服务器，稍后再试';
    } finally {
      btn.disabled = false;
      btn.textContent = S.authMode === 'register' ? '创建档案并接入' : '连接档案';
    }
  }

  /* ==================== 阵营 / 角色 ==================== */
  function bindScreens() {
    $$('#auth-tabs .tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        setAuthMode(tab.dataset.authTab);
        AudioFX.ui();
      });
    });

    $('#auth-submit').addEventListener('click', submitAuth);
    $('#auth-pass').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitAuth();
    });
    $('#auth-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('#auth-pass').focus();
    });

    $('#boot-retry').addEventListener('click', () => {
      AudioFX.ui();
      boot();
    });

    // 模式选择
    $('#btn-mode-online').addEventListener('click', () => {
      AudioFX.ui();
      if (!S.serverOnline) {
        toast('存档服务器离线，在线模式暂时进不去', 'bad');
        return;
      }
      S.mode = 'online';
      renderAuth();
      setAuthMode('login');
      showScreen('auth');
    });

    $('#btn-mode-local').addEventListener('click', () => {
      AudioFX.ui();
      enterLocal();
    });

    $('#btn-local-clear').addEventListener('click', () => {
      if (!confirm('清除本机上的本地存档？此操作不可恢复（在线存档不受影响）。')) return;
      clearLocal();
      S.local = null;
      S.save = null;
      const localSub = $('#local-sub');
      if (localSub) localSub.textContent = '无需服务器 · 存档保存在本机';
      const clearBtn = $('#btn-local-clear');
      if (clearBtn) clearBtn.classList.add('hidden');
      toast('本地存档已清除，可以重新选阵营了', '');
    });

    $('#btn-local-start').addEventListener('click', startLocalFresh);
    $('#local-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startLocalFresh();
    });
    $('#local-back').addEventListener('click', () => {
      AudioFX.ui();
      showScreen('boot');
      showModeChooser('选择进入方式');
    });

    $('#faction-logout').addEventListener('click', () => {
      if (S.mode === 'local') {
        if (S.game) saveLocalNow();
        toast('已退出本地档案，进度已保存到本机', '');
        setTimeout(() => window.location.reload(), 420);
        return;
      }
      localStorage.removeItem('sk_token');
      S.token = '';
      toast('已退出档案，正在回到登录…', '');
      setTimeout(() => window.location.reload(), 420);
    });

    $$('.faction-card').forEach((card) => {
      card.addEventListener('click', () => {
        const faction = card.dataset.faction;
        AudioFX.ui();
        if (S.save && S.save.role) {
          enterGame();
          return;
        }
        S.pendingFaction = faction === 'empire' ? 'empire' : 'alliance';
        $('#role-player').textContent = S.mode === 'local' ? (S.localName || '本地监控员') : ((S.account && S.account.name) || '监控员');
        const rf = $('#role-faction');
        if (rf) rf.textContent = S.pendingFaction === 'empire' ? '帝国' : '联盟';
        const rl = $('.role-list');
        if (rl) rl.classList.toggle('empire-mode', S.pendingFaction === 'empire');
        showScreen('role');
        Preview.start();
        if (S.pendingFaction === 'empire') {
          Preview.setRole('toilet');
          const pn0 = $('#preview-name'); if (pn0) pn0.textContent = '普通马桶人';
          const pnote0 = $('#preview-note'); if (pnote0) pnote0.textContent = '帝国唯一兵种 · 无进化';
        } else {
          Preview.setRole('cameraman');
          const pn1 = $('#preview-name'); if (pn1) pn1.textContent = '监控人';
          const pnote1 = $('#preview-note'); if (pnote1) pnote1.textContent = '小 → 中型 → 大型 → 蜘蛛 → 反寄生战车 → 泰坦 → 王者归来';
        }
      });
    });

    $$('.role-card').forEach((card) => {
      card.addEventListener('click', () => {
        const role = card.dataset.role;
        if (role !== 'cameraman' && role !== 'speakerman' && role !== 'toilet') {
          toast('电视人后期添加，先别急', 'bad');
          return;
        }
        AudioFX.ui();
        S.pendingRole = role;
        Preview.setRole(role);
        const pn = $('#preview-name');
        const pnote = $('#preview-note');
        const ct = $('#confirm-title');
        const cd = $('#confirm-desc');
        if (role === 'toilet') {
          if (pn) pn.textContent = '普通马桶人';
          if (pnote) pnote.textContent = '帝国唯一兵种 · 无进化';
          if (ct) ct.textContent = '确认选择「普通马桶人」？';
          if (cd) cd.textContent = '角色选择会写进存档，永久锁定，不能串改。帝国阵营目前只有普通马桶人：近身撕咬、K 冲水突进、L 嘶吼震晕。';
        } else if (role === 'speakerman') {
          if (pn) pn.textContent = '音响人';
          if (pnote) pnote.textContent = '小型音响人 → 中型音响人 → 大型音响人';
          if (ct) ct.textContent = '确认选择「音响人」？';
          if (cd) cd.textContent = '角色选择会写进存档，永久锁定，不能串改。音响人进化线：小型 → 中型 → 大型（终点）。';
        } else {
          if (pn) pn.textContent = '监控人';
          if (pnote) pnote.textContent = '小监控人 → 中型 → 大型 → 蜘蛛 → 反寄生战车 → 二选一：泰坦1.0 / 原型机1号';
          if (ct) ct.textContent = '确认选择「监控人」？';
          if (cd) cd.textContent = '角色选择会写进存档，永久锁定，不能串改。监控人进化线：小监控人 → 中型 → 大型 → 蜘蛛监控人 → 反寄生战车 → 满能量后二选一：泰坦监控人1.0（4m · 双形态）或 原型机1号（3.2m · 飞行/核心）。分支选定后不可更改。';
        }
        showModal('modal-confirm');
      });
    });

    const bindBranch = (sel, branch) => {
      const el = $(sel);
      if (el) el.addEventListener('click', () => {
        AudioFX.ui();
        if (S.game) S.game.chooseBranch(branch);
      });
    };
    bindBranch('#btn-branch-titan', 'titan10');
    bindBranch('#btn-branch-proto', 'proto1');

    $('#btn-confirm-role').addEventListener('click', async () => {
      const btn = $('#btn-confirm-role');
      const role = normalizeRole(S.pendingRole);
      const roleName = ROLE_NAMES[role] || '监控人';
      const base = {
        faction: (role === 'toilet' || S.pendingFaction === 'empire') ? 'empire' : 'alliance',
        role,
        stage: 0,
        branch: null,
        xp: 0,
        kills: 0,
        deaths: 0,
        playTime: 0,
        bestWave: 1,
        hp: stageData(0, role).hp
      };

      if (S.mode === 'local') {
        const save = Object.assign({ name: S.localName || '本地监控员', createdAt: Date.now() }, base);
        writeLocal(save);
        S.save = save;
        hideModal('modal-confirm');
        Preview.stop();
        enterGame();
        toast(`角色已锁定：${roleName}（本地存档）。不能串改，这是规矩。`, 'good');
        return;
      }

      btn.disabled = true;
      btn.textContent = '锁定中…';
      try {
        const res = await Net.save(base);
        if (!res.ok) {
          toast(res.message || '角色锁定失败', 'bad');
          return;
        }
        S.save = res.save;
        hideModal('modal-confirm');
        Preview.stop();
        enterGame();
        toast(`角色已锁定：${roleName}。不能串改，这是规矩。`, 'good');
      } catch (e) {
        toast('网络异常，锁定失败', 'bad');
      } finally {
        btn.disabled = false;
        btn.textContent = '锁定并进入战场';
      }
    });

    // 弹窗关闭
    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        hideModal(btn.dataset.close);
        AudioFX.ui();
      });
    });
    $$('.modal').forEach((m) => {
      m.addEventListener('pointerdown', (e) => {
        if (e.target === m) hideModal(m.id);
      });
    });

    // HUD 按钮
    $('#btn-leaderboard').addEventListener('click', openLeaderboard);
    $('#btn-help').addEventListener('click', () => showModal('modal-help'));
    $('#btn-sound').addEventListener('click', () => {
      AudioFX.muted = !AudioFX.muted;
      localStorage.setItem('sk_mute', AudioFX.muted ? '1' : '0');
      updateSoundBtn();
      if (!AudioFX.muted) {
        AudioFX.ui();
        if (S.screen === 'game' && Music.enabled) Music.start();
      }
    });
    $('#btn-music').addEventListener('click', () => {
      const on = Music.toggle();
      if (on) {
        AudioFX.ui();
        if (S.screen === 'game') Music.start();
        toast('♫ 《双王》BGM 已开启', 'good');
      } else {
        toast('♫ 《双王》BGM 已关闭', 'info');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (Music.playing) { Music._resume = true; Music.stop(); }
      } else if (S.screen === 'game' && Music.enabled && !AudioFX.muted) {
        Music._resume = false;
        Music.start();
      }
    });
    $('#btn-quality').addEventListener('click', () => {
      if (S.game) S.game.cycleQuality();
    });
    const banBack = $('#btn-ban-back');
    if (banBack) banBack.addEventListener('click', () => {
      S.banned = false;
      localStorage.removeItem('sk_token');
      location.reload();
    });

    $('#btn-reconnect').addEventListener('click', async () => {
      const btn = $('#btn-reconnect');
      btn.disabled = true;
      btn.textContent = '重连中…';
      const ok = await Net.health(5000);
      btn.disabled = false;
      btn.textContent = '重新连接';
      if (ok) {
        showDisconnect(false);
        toast('服务器恢复，继续进化', 'good');
        if (S.game) saveNow(true);
      } else {
        toast('还是连不上，检查一下网络', 'bad');
      }
    });

    document.addEventListener('selectstart', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (S.screen === 'game') e.preventDefault();
    });
  }

  /* ==================== 排行榜 ==================== */
  async function openLeaderboard() {
    AudioFX.ui();
    showModal('modal-leaderboard');
    const list = $('#rank-list');
    const foot = $('#rank-foot');
    foot.textContent = '';

    if (S.mode === 'local') {
      const save = S.local || readLocal();
      if (!save || !save.role) {
        list.innerHTML = '';
        foot.textContent = '本地模式 · 还没有本地档案';
        return;
      }
      const full = stageName(save.stage, save.role);
      list.innerHTML = `<div class="rank-row me top1">
          <span class="rk">#1</span>
          <span class="nm">📹 ${esc(save.name || '本地监控员')}</span>
          <span class="st">${esc(full)}</span>
          <span class="kl">${Number(save.kills) || 0}</span>
        </div>`;
      foot.textContent = '本地模式 · 仅显示本机档案（不联网，不上传）';
      return;
    }

    list.innerHTML = '<p class="rank-foot">读取服务器排行榜…</p>';
    try {
      const res = await Net.leaderboard();
      if (!res.ok) {
        list.innerHTML = '';
        foot.textContent = res.message || '排行榜读取失败';
        return;
      }
      if (!res.top || !res.top.length) {
        list.innerHTML = '';
        foot.textContent = '还没有人上传档案，你可以当第一个';
        return;
      }
      list.innerHTML = res.top.map((row, i) => {
        const full = stageName(row.stage, row.role);
        const me = S.account && row.name === S.account.name;
        const cls = `rank-row${me ? ' me' : ''}${i === 0 ? ' top1' : i === 1 ? ' top2' : i === 2 ? ' top3' : ''}`;
        const icon = row.faction === 'empire' ? '🚽' : '📹';
        return `<div class="${cls}">
          <span class="rk">#${i + 1}</span>
          <span class="nm">${icon} ${esc(row.name)}</span>
          <span class="st">${esc(full)}</span>
          <span class="kl">${Number(row.kills) || 0}</span>
        </div>`;
      }).join('');
      foot.textContent = `共 ${res.total} 名监控员 · ${res.me ? `你的排名 #${res.me}` : '完成一局后进入榜单'}`;
    } catch (e) {
      list.innerHTML = '';
      foot.textContent = '连不上服务器，排行榜不可用';
    }
  }

  /* ==================== 服务器 watchdog（仅在线模式） ==================== */
  function showDisconnect(on) {
    const el = $('#disconnect-overlay');
    if (!el) return;
    if (on) {
      el.classList.remove('hidden');
      if (S.game) {
        S.game.disconnected = true;
        S.game.refreshPauseState();
      }
      setSync('fail', '连接中断');
    } else {
      el.classList.add('hidden');
      if (S.game) S.game.disconnected = false;
    }
  }

  function startWatchdog() {
    setInterval(async () => {
      if (S.mode !== 'online' || S.screen !== 'game' || !S.game || S.healthBusy) return;
      S.healthBusy = true;
      const ok = await Net.health(4000);
      S.healthBusy = false;
      if (!ok) showDisconnect(true);
    }, 11000);
  }

  /* ==================== 初始化 ==================== */
  function init() {
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      document.body.classList.add('touch');
    }
    updateSoundBtn();
    updateMusicBtn();
    bindScreens();
    startWatchdog();

    const flushSave = () => {
      if (!S.game || !S.save) return;
      if (S.mode === 'local') { saveLocalNow(); return; }
      const payload = buildSavePayload();
      if (!payload) return;
      try {
        fetch(API_BASE + '/api/save', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${S.token}` },
          body: JSON.stringify({ save: payload })
        });
      } catch (e) { /* ignore */ }
    };
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushSave();
    });

    setupMultiplayerUI();
    boot();
  }

  // 调试 / 自动化测试钩子（仅本机单机游戏状态，不涉及密钥）
  window.__SK = {
    S,
    stageName,
    stageData,
    syncRoleUI,
    CANNON_CD,
    FLY_MIN_H,
    FLY_MAX_H,
    models: { createCameraman, createSpeakerman, createSpiderCameraman, createAntiParasiteChariot, createToilet, createToiletMedium, createToiletLarge, createTitan10King, createToiletPlayer },
    music: Music,
    enterGame,
    saveNow,
    enterLocal,
    readLocal,
    clearLocal,
    MP,
    unlockAdminGate: () => unlockAdminGate(),
    openAdminConsole: () => MP.openAdminConsole()
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
