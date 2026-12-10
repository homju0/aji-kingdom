/* ============================================================================
   《아지왕국 원정대》 sound.js (1단계 신규 모듈 - 공용 SFX/BGM 사운드 엔진)
   - 별도 오디오 파일 없이도 즉시 작동하는 경량 Web Audio 합성 효과음 내장
   - 추후 sounds/{이름}.mp3 파일을 올려두면 코드 수정 없이 자동으로 커스텀 사운드로 교체!
     예) sounds/bingo.mp3, sounds/merge.mp3, sounds/evo3.mp3, sounds/bgm_battle.mp3
   - 2배속 전투에서도 귀가 피로하지 않도록 타격음 쿨타임(쓰로틀) 자동 제어
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});
  const MUTE_KEY = 'aji_sound_enabled_v1';

  const SFX_NAMES = [
    'click', 'coin', 'unlock', 'upgrade', 'error',
    'lever', 'reelStop', 'bingo', 'jackpot', 'miss',
    'merge', 'evo2', 'evo3',
    'hit', 'crit', 'jelly', 'buff', 'bossWarn', 'bossSlam',
    'victory', 'defeat',
    'gachaCharge', 'gachaBurst', 'gachaPop'
  ];

  const BGM_NAMES = ['bgm_lobby', 'bgm_battle', 'bgm_boss'];

  // 짧은 간격으로 수십 번 호출되는 전투음 과부하 방지 (ms)
  const THROTTLE_MS = {
    hit: 65,
    crit: 85,
    jelly: 110,
    coin: 90,
    click: 40
  };

  const Sound = {
    ctx: null,
    enabled: true,
    masterVol: 0.72,
    customBuffers: {},   // { name: AudioBuffer }
    customBgmUrls: {},   // { bgm_lobby: 'sounds/bgm_lobby.mp3' }
    bgmAudio: null,
    currentBgmKey: '',
    lastPlayed: {},
    unlocked: false,
    listeners: [],

    loadPref() {
      try {
        const v = localStorage.getItem(MUTE_KEY);
        if (v !== null) this.enabled = (v === '1');
      } catch (e) {}
    },

    savePref() {
      try {
        localStorage.setItem(MUTE_KEY, this.enabled ? '1' : '0');
      } catch (e) {}
    },

    onToggle(fn) {
      if (typeof fn === 'function') this.listeners.push(fn);
    },

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      this.savePref();
      if (!this.enabled) {
        this.pauseBgm();
      } else if (this.currentBgmKey) {
        this.playBgm(this.currentBgmKey);
      }
      this.listeners.forEach(fn => { try { fn(this.enabled); } catch (e) {} });
      if (this.enabled) this.play('click');
    },

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    },

    getCtx() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch (e) {
        return null;
      }
    },

    unlockOnce() {
      if (this.unlocked) return;
      this.unlocked = true;
      this.getCtx();
      this.probeCustomFiles();
    },

    // sounds/ 폴더에 사용자가 직접 올린 MP3가 있으면 자동 감지해 등록 (없어도 콘솔 오류 최소화)
    probeCustomFiles() {
      if (location.protocol === 'file:') return;
      SFX_NAMES.forEach(name => {
        const url = `sounds/${name}.mp3`;
        fetch(url, { method: 'HEAD' }).then(res => {
          if (!res.ok) return null;
          return fetch(url).then(r => r.arrayBuffer());
        }).then(buf => {
          if (!buf) return;
          const ac = this.getCtx();
          if (!ac) return;
          ac.decodeAudioData(buf, decoded => {
            this.customBuffers[name] = decoded;
          }, () => {});
        }).catch(() => {});
      });

      BGM_NAMES.forEach(name => {
        const url = `sounds/${name}.mp3`;
        fetch(url, { method: 'HEAD' }).then(res => {
          if (res.ok) this.customBgmUrls[name] = url;
        }).catch(() => {});
      });
    },

    playBgm(key) {
      this.currentBgmKey = key;
      if (!this.enabled) return;
      const url = this.customBgmUrls[key];
      if (!url) return;
      try {
        if (this.bgmAudio && this.bgmAudio.dataset.key === key) {
          if (this.bgmAudio.paused) this.bgmAudio.play().catch(() => {});
          return;
        }
        this.stopBgm(false);
        const audio = new Audio(url);
        audio.loop = true;
        audio.volume = 0.35 * this.masterVol;
        audio.dataset.key = key;
        audio.play().catch(() => {});
        this.bgmAudio = audio;
      } catch (e) {}
    },

    pauseBgm() {
      if (this.bgmAudio) {
        try { this.bgmAudio.pause(); } catch (e) {}
      }
    },

    stopBgm(clearKey = true) {
      if (this.bgmAudio) {
        try {
          this.bgmAudio.pause();
          this.bgmAudio.currentTime = 0;
        } catch (e) {}
        this.bgmAudio = null;
      }
      if (clearKey) this.currentBgmKey = '';
    },

    /* ========================================================================
       저수준 신디사이저 헬퍼 (부드러운 음색)
       ======================================================================== */
    tone(freqStart, freqEnd, dur, type = 'sine', vol = 0.1, delay = 0) {
      const ac = this.getCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
        if (freqEnd && freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
        }
        const peak = Math.max(0.002, vol * this.masterVol);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.015, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    },

    chord(freqs, dur, type = 'triangle', vol = 0.08, stagger = 0.045) {
      freqs.forEach((f, idx) => {
        this.tone(f, f, dur, type, vol, idx * stagger);
      });
    },

    /* ========================================================================
       메인 효과음 재생 API: AJI.Sound.play('bingo', { ... })
       ======================================================================== */
    play(name, opts = {}) {
      if (!this.enabled) return;

      const minGap = THROTTLE_MS[name] || 0;
      if (minGap > 0) {
        const nowMs = performance.now();
        if (nowMs - (this.lastPlayed[name] || 0) < minGap) return;
        this.lastPlayed[name] = nowMs;
      }

      const ac = this.getCtx();
      if (!ac) return;

      // 1순위: 사용자가 sounds/{name}.mp3로 직접 올려둔 커스텀 사운드
      if (this.customBuffers[name]) {
        try {
          const src = ac.createBufferSource();
          const gain = ac.createGain();
          src.buffer = this.customBuffers[name];
          gain.gain.value = (opts.vol || 0.75) * this.masterVol;
          src.connect(gain);
          gain.connect(ac.destination);
          src.start(0);
          return;
        } catch (e) {}
      }

      // 2순위: 기본 내장 Web Audio 효과음
      switch (name) {
        case 'click':
          this.tone(540, 680, 0.055, 'sine', 0.07);
          break;
        case 'error':
          this.tone(240, 170, 0.14, 'sawtooth', 0.06);
          break;
        case 'coin':
          this.tone(980, 1320, 0.09, 'sine', 0.065);
          this.tone(1320, 1560, 0.09, 'triangle', 0.05, 0.04);
          break;
        case 'unlock':
          this.chord([523.25, 659.25, 783.99, 1046.5], 0.18, 'triangle', 0.09, 0.04);
          break;
        case 'upgrade':
          this.chord([440, 554.37, 659.25, 880], 0.22, 'triangle', 0.09, 0.045);
          break;

        // 슬롯머신
        case 'lever':
          this.tone(320, 140, 0.12, 'triangle', 0.10);
          this.tone(180, 420, 0.14, 'sine', 0.08, 0.11);
          break;
        case 'reelStop': {
          const col = opts.col || 0;
          const base = 300 + col * 75;
          this.tone(base, base * 0.7, 0.075, 'triangle', 0.11);
          break;
        }
        case 'bingo':
          this.chord([523.25, 659.25, 783.99, 1046.5], 0.24, 'sine', 0.10, 0.055);
          break;
        case 'jackpot':
          this.chord([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.30, 'triangle', 0.10, 0.05);
          break;
        case 'miss':
          this.tone(280, 210, 0.12, 'sine', 0.06);
          break;

        // 머지 & 진화
        case 'merge':
          this.tone(420, 860, 0.12, 'sine', 0.11);
          this.tone(660, 990, 0.11, 'triangle', 0.07, 0.05);
          break;
        case 'evo2':
          this.chord([523.25, 659.25, 783.99, 1046.5], 0.32, 'sine', 0.11, 0.065);
          break;
        case 'evo3':
          this.chord([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.42, 'triangle', 0.12, 0.06);
          break;

        // 전투
        case 'hit':
          this.tone(210 + Math.random() * 60, 110, 0.055, 'triangle', 0.045);
          break;
        case 'crit':
          this.tone(620, 960, 0.08, 'triangle', 0.075);
          this.tone(260, 120, 0.07, 'sawtooth', 0.045);
          break;
        case 'jelly':
          this.tone(520, 780, 0.07, 'sine', 0.055);
          break;
        case 'buff':
          this.tone(360, 760, 0.22, 'sine', 0.10);
          this.chord([587.33, 880, 1174.66], 0.26, 'triangle', 0.08, 0.05);
          break;
        case 'bossWarn':
          this.tone(440, 620, 0.18, 'sawtooth', 0.07);
          this.tone(440, 620, 0.18, 'sawtooth', 0.07, 0.24);
          break;
        case 'bossSlam':
          this.tone(140, 48, 0.34, 'sawtooth', 0.14);
          this.tone(95, 42, 0.38, 'triangle', 0.13, 0.03);
          break;
        case 'victory':
          this.chord([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.38, 'triangle', 0.11, 0.08);
          break;
        case 'defeat':
          this.chord([392, 349.23, 311.13, 261.63], 0.32, 'sine', 0.09, 0.12);
          break;

        // 상점 뽑기 (기존 GachaSFX 통합)
        case 'gachaCharge':
          this.tone(190, 520, 0.44, 'triangle', 0.09);
          break;
        case 'gachaBurst': {
          const high = Boolean(opts.high);
          this.chord(
            high ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25],
            0.30,
            high ? 'sine' : 'triangle',
            0.095,
            0.045
          );
          break;
        }
        case 'gachaPop': {
          const rankMap = { common: 1, rare: 2, epic: 3, legendary: 4 };
          const rank = rankMap[opts.rarity] || 1;
          const idx = opts.index || 0;
          const baseFreq = 460 + (idx % 5) * 48 + rank * 55;
          this.tone(baseFreq * 0.72, baseFreq * 1.38, 0.15, 'sine', 0.11);
          if (opts.rarity === 'epic' || opts.rarity === 'legendary') {
            this.tone(opts.rarity === 'legendary' ? 1318.5 : 987.77, 1318.5, 0.32, 'triangle', 0.085, 0.04);
          }
          break;
        }
      }
    },

    init() {
      this.loadPref();
      const unlockHandler = () => {
        this.unlockOnce();
        window.removeEventListener('pointerdown', unlockHandler);
        window.removeEventListener('keydown', unlockHandler);
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  };

  AJI.Sound = Sound;
  Sound.init();
})();
