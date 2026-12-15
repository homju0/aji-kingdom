// [Clean Build] 《아지왕국 원정대》 slot.js
/* ============================================================================
   《아지왕국 원정대》 slot.js (v5 · 얼굴 초상화 릴 + 레버 스핀 비용 배지 + 2배속/사운드)
   - 릴 심볼에 1단계 동물 얼굴 초상화(AJI.Sprites.createPortraitCanvas) 자동 표시
   - 중복 스핀 버튼 제거 대응: 상태줄 + 루비 레버 하단 비용 배지로 스핀 금액 직관적 표시
   - 3x3 빠칭고 드럼 릴 순차 정지(1->2->3열) + 1~10단계 기믹 전체 + 세로 1줄 고정(HOLD)
   - AJI.Sound 연동 + 2배속 전투 가속 + 캐비닛/빙고선 SVG 자동 호환 보정
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  // 8개 빙고 라인 (인덱스 6, 7은 Lv.5 대각선 보너스 대상)
  const PAYLINES = [
    { cells: [[0, 0], [1, 0], [2, 0]], isDiag: false }, // 가로 상
    { cells: [[0, 1], [1, 1], [2, 1]], isDiag: false }, // 가로 중
    { cells: [[0, 2], [1, 2], [2, 2]], isDiag: false }, // 가로 하
    { cells: [[0, 0], [0, 1], [0, 2]], isDiag: false }, // 세로 1열
    { cells: [[1, 0], [1, 1], [1, 2]], isDiag: false }, // 세로 2열
    { cells: [[2, 0], [2, 1], [2, 2]], isDiag: false }, // 세로 3열
    { cells: [[0, 0], [1, 1], [2, 2]], isDiag: true  }, // 대각선 ↘
    { cells: [[0, 2], [1, 1], [2, 0]], isDiag: true  }  // 대각선 ↗
  ];

  // 단독 테스트용 폴백 상태
  const fallbackState = {
    gold: 300,
    benchCount: 0
  };

  /* ==========================================================================
     1. 공용 사운드 및 battle.js / data.js 연결 브리지
     ========================================================================== */
  function playSfx(name, opts) {
    if (AJI.Sound && typeof AJI.Sound.play === 'function') {
      AJI.Sound.play(name, opts);
    }
  }

  function hasBattle() {
    return Boolean(AJI.Battle && AJI.Battle.state);
  }

  function getCabinetEl() {
    return document.getElementById('treasure-cabinet') || document.getElementById('slot-cabinet');
  }

  function getSpeedScale() {
    if (hasBattle() && (AJI.Battle.state.speedMult || 1) >= 2) {
      return 0.68;
    }
    return 1.0;
  }

  function getDeck() {
    if (hasBattle() && Array.isArray(AJI.Battle.state.deck)) {
      return AJI.Battle.state.deck;
    }
    if (AJI.Save && AJI.Save.data && Array.isArray(AJI.Save.data.deck)) {
      return AJI.Save.data.deck;
    }
    return AJI.DEFAULT_DECK_7 || ['bear', 'rabbit', 'fox', 'snake', 'cat', 'hedgehog', 'eagle'];
  }

  function getGold() {
    if (hasBattle()) return AJI.Battle.state.gold;
    return fallbackState.gold;
  }

  function syncFallbackHud() {
    if (hasBattle()) return;
    const hudGold = document.getElementById('hud-gold');
    if (hudGold) hudGold.textContent = Math.floor(fallbackState.gold);
    const cntEl = document.getElementById('bench-count');
    if (cntEl) cntEl.textContent = `(${fallbackState.benchCount}/8)`;
  }

  function addGold(delta) {
    if (hasBattle()) {
      AJI.Battle.state.gold = Math.max(0, AJI.Battle.state.gold + delta);
      if (typeof AJI.Battle.updateHUD === 'function') AJI.Battle.updateHUD();
    } else {
      fallbackState.gold = Math.max(0, fallbackState.gold + delta);
      syncFallbackHud();
    }
  }

  function isBattleBlocked() {
    if (!hasBattle()) return false;
    const s = AJI.Battle.state;
    return Boolean(s.paused || s.gameOver || s.victory);
  }

  function isBenchFull() {
    if (AJI.Battle && typeof AJI.Battle.isBenchFull === 'function') {
      return AJI.Battle.isBenchFull();
    }
    return fallbackState.benchCount >= 8;
  }

  function summonAnimalToBench(animalId, level) {
    if (AJI.Battle && typeof AJI.Battle.spawnToBench === 'function') {
      return AJI.Battle.spawnToBench(animalId, level);
    }
    if (fallbackState.benchCount < 8) {
      fallbackState.benchCount++;
      syncFallbackHud();
      return true;
    }
    return false;
  }

  function getRlMods() {
    if (hasBattle() && AJI.Battle.state.rlMods) {
      return AJI.Battle.state.rlMods;
    }
    return {
      spinDiscount: 0,
      focusLevels: {},
      focusBoost: 0,
      bingoLvUp: 0
    };
  }

  function notifyBanner(msg, cls = 'tier3', ms = 2000) {
    if (AJI.Battle && typeof AJI.Battle.showBanner === 'function') {
      AJI.Battle.showBanner(msg, cls, ms);
      return;
    }
    const banner = document.getElementById('evo-banner');
    if (!banner) return;
    banner.className = `${cls} show`;
    banner.textContent = msg;
    clearTimeout(banner._slotTimer);
    banner._slotTimer = setTimeout(() => banner.classList.remove('show'), ms);
  }

  function notifyFloat(msg, color = '#fde047') {
    if (AJI.Battle && typeof AJI.Battle.addBottomFloatText === 'function') {
      AJI.Battle.addBottomFloatText(msg, color);
    }
  }

  // 얼굴 초상화 데이터 URL 캐시 (스핀 시 54개 캔버스 재생성 지연 방지 -> 60FPS 유지)
  const portraitUrlCache = { version: -1, urls: {} };

  function getCachedPortraitUrl(symId) {
    const ver = (AJI.Assets && typeof AJI.Assets.version === 'number') ? AJI.Assets.version : 0;
    if (portraitUrlCache.version !== ver) {
      portraitUrlCache.version = ver;
      portraitUrlCache.urls = {};
    }
    if (portraitUrlCache.urls[symId]) {
      return portraitUrlCache.urls[symId];
    }
    if (!AJI.Sprites) return null;
    const cv = typeof AJI.Sprites.createPortraitCanvas === 'function'
      ? AJI.Sprites.createPortraitCanvas(symId, 1, 64)
      : (typeof AJI.Sprites.createSymbolCanvas === 'function'
          ? AJI.Sprites.createSymbolCanvas(symId, 1, 64, false)
          : null);
    if (!cv) return null;
    try {
      const url = cv.toDataURL('image/png');
      portraitUrlCache.urls[symId] = url;
      return url;
    } catch (e) {
      return null;
    }
  }

  function createReelSymbolVisual(symId) {
    const url = getCachedPortraitUrl(symId);
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = symId;
      img.draggable = false;
      return img;
    }
    if (!AJI.Sprites) return null;
    if (typeof AJI.Sprites.createPortraitCanvas === 'function') {
      return AJI.Sprites.createPortraitCanvas(symId, 1, 64);
    }
    if (typeof AJI.Sprites.createSymbolCanvas === 'function') {
      return AJI.Sprites.createSymbolCanvas(symId, 1, 64, false);
    }
    return null;
  }

  function ensureLeverCostBadge() {
    const assembly = document.getElementById('lever-assembly');
    if (!assembly) return null;
    let badge = document.getElementById('lever-cost-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'lever-cost-badge';
      badge.style.cssText = [
        'position:absolute',
        'left:50%',
        'bottom:2px',
        'transform:translateX(-50%)',
        'z-index:7',
        'background:rgba(24,11,4,0.94)',
        'border:1.5px solid #fde047',
        'border-radius:99px',
        'padding:1px 4px',
        'font-size:10px',
        'font-weight:700',
        'line-height:1.15',
        'color:#ffe46b',
        'white-space:nowrap',
        'pointer-events:none',
        'text-shadow:0 1px 2px #000',
        'box-shadow:0 2px 4px rgba(0,0,0,0.5)'
      ].join(';');
      assembly.appendChild(badge);
    }
    return badge;
  }

  /* ==========================================================================
     2. 슬롯머신 핵심 상태 & 확률/비용 계산
     ========================================================================== */
  const Slot = {
    level: 1,
    fever: 0,             // 0 ~ 100 (Lv.4 해금)
    heldCol: -1,          // -1 또는 0, 1, 2
    holdCooldown: false,  // true면 일반 스핀 1회 진행 전까지 고정 잠금
    focusAnimalId: 'bear',
    spinning: false,
    spinToken: 0,
    reelGrid: [
      ['bear', 'rabbit', 'fox'],
      ['snake', 'cat', 'hedgehog'],
      ['eagle', 'bear', 'rabbit']
    ],
    leverAnimId: null,

    getBaseSpinCost() {
      const cfg = AJI.SLOT_CONFIG || { baseSpinCost: 10 };
      const discount = getRlMods().spinDiscount || 0;
      return Math.max(1, cfg.baseSpinCost - discount);
    },

    getHoldExtraCost() {
      const cfg = AJI.SLOT_CONFIG || { holdExtraCost: 20 };
      return cfg.holdExtraCost;
    },

    getCurrentSpinCost() {
      return this.getBaseSpinCost() + (this.heldCol >= 0 ? this.getHoldExtraCost() : 0);
    },

    getTierSpec(lv = this.level) {
      const tiers = AJI.SLOT_TIERS || [];
      return tiers[Math.max(0, Math.min(tiers.length - 1, lv - 1))] || {
        lv: 1, nextCost: 50, minLv: 1, maxLv: 1, gimmick: '기본 3x3 8라인 빙고'
      };
    },

    reset() {
      const deck = getDeck();
      this.spinToken++;
      this.level = 1;
      this.fever = 0;
      this.heldCol = -1;
      this.holdCooldown = false;
      this.focusAnimalId = deck[0] || 'bear';
      this.spinning = false;

      const cab = getCabinetEl();
      if (cab) cab.classList.remove('spinning');
      const col2 = document.getElementById('reel-col-2');
      if (col2) col2.classList.remove('suspense');

      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          this.reelGrid[c][r] = deck[(c * 3 + r) % deck.length];
        }
      }
      const svg = document.getElementById('bingo-svg');
      if (svg) svg.innerHTML = '';

      ensureLeverCostBadge();
      syncFallbackHud();
      this.renderStaticReels();
      this.renderLeverAt(0);
      this.updateUI();
    },

    /* ========================================================================
       3. 정면 수직 당김 루비 레버 애니메이션 (하단 비용 배지 안 가리도록 최적화)
       ======================================================================== */
    renderLeverAt(t) {
      const assembly = document.getElementById('lever-assembly');
      const shaft = document.getElementById('lever-shaft');
      const knob = document.getElementById('lever-knob');
      if (!assembly || !shaft || !knob) return;

      const h = assembly.clientHeight || 150;
      const pivotY = h * 0.46;
      const topY = h * 0.14;
      const botY = h * 0.74;
      const knobY = topY + (botY - topY) * t;

      const midDepth = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
      const scale = 1 + midDepth * 0.14;

      knob.style.top = `${knobY}px`;
      knob.style.transform = `scale(${scale.toFixed(3)})`;

      const rodTop = Math.min(pivotY, knobY);
      const rodHeight = Math.abs(knobY - pivotY);
      shaft.style.top = `${rodTop}px`;
      shaft.style.height = `${rodHeight}px`;
    },

    animateLeverPull() {
      if (this.leverAnimId) cancelAnimationFrame(this.leverAnimId);
      const startTs = performance.now();
      const spd = getSpeedScale();
      const pullDownMs = Math.round(150 * spd);
      const holdMs = Math.round(110 * spd);
      const springUpMs = Math.round(250 * spd);

      const step = (now) => {
        const elapsed = now - startTs;
        if (elapsed < pullDownMs) {
          const p = elapsed / pullDownMs;
          this.renderLeverAt(1 - Math.pow(1 - p, 2));
          this.leverAnimId = requestAnimationFrame(step);
        } else if (elapsed < pullDownMs + holdMs) {
          this.renderLeverAt(1);
          this.leverAnimId = requestAnimationFrame(step);
        } else if (elapsed < pullDownMs + holdMs + springUpMs) {
          const p = (elapsed - pullDownMs - holdMs) / springUpMs;
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const easeOutBack = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
          this.renderLeverAt(Math.max(-0.06, 1 - easeOutBack));
          this.leverAnimId = requestAnimationFrame(step);
        } else {
          this.renderLeverAt(0);
          this.leverAnimId = null;
        }
      };
      this.leverAnimId = requestAnimationFrame(step);
    },

    /* ========================================================================
       4. 릴 렌더링 (1단계 얼굴 초상화) & UI 동기화
       ======================================================================== */
    renderStaticReels() {
      const winEl = document.getElementById('reel-window');
      if (!winEl) return;

      for (let c = 0; c < 3; c++) {
        const colEl = document.getElementById(`reel-col-${c}`);
        const strip = document.getElementById(`reel-strip-${c}`);
        if (!colEl || !strip) continue;

        const colH = colEl.clientHeight || Math.max(54, (winEl.clientHeight || 82) - 8);
        const cellH = colH / 3;

        colEl.classList.toggle('golden-reel', c === 1 && this.level >= 9);
        colEl.classList.toggle('held', this.heldCol === c);

        strip.style.transition = 'none';
        strip.style.transform = 'translate3d(0, 0px, 0)';
        strip.innerHTML = '';

        for (let r = 0; r < 3; r++) {
          const cell = document.createElement('div');
          cell.className = 'reel-cell';
          cell.style.height = `${cellH}px`;
          const vis = createReelSymbolVisual(this.reelGrid[c][r]);
          if (vis) cell.appendChild(vis);
          strip.appendChild(cell);
        }
      }
    },

    updateUI(customMsg = null, cls = '') {
      const st = document.getElementById('slot-status');
      const spinBtn = document.getElementById('btn-spin-main');
      const upgBtn = document.getElementById('btn-slot-upgrade');
      const lvBadge = document.getElementById('slot-lv-badge');
      const feverWrap = document.getElementById('fever-wrap');
      const feverFill = document.getElementById('fever-fill');
      const feverText = document.getElementById('fever-text');
      const leverEl = document.getElementById('lever-assembly');
      const leverBadge = ensureLeverCostBadge();
      if (!st || !upgBtn) return;

      const blocked = isBattleBlocked();
      const gold = getGold();
      const benchFull = isBenchFull();
      const deck = getDeck();
      if (!deck.includes(this.focusAnimalId)) {
        this.focusAnimalId = deck[0] || 'bear';
      }

      if (lvBadge) lvBadge.textContent = `Lv.${this.level}`;

      // 피버 게이지 (Lv.4 해금)
      const feverReady = this.level >= 4 && this.fever >= 100;
      if (feverWrap && feverFill && feverText) {
        if (this.level < 4) {
          feverWrap.className = 'fever-wrap locked';
          feverFill.style.width = '0%';
          feverText.textContent = '🔥 Lv.4';
        } else {
          feverWrap.className = 'fever-wrap' + (feverReady ? ' ready' : '');
          feverFill.style.width = `${Math.min(100, this.fever)}%`;
          feverText.textContent = feverReady ? '🔥 확정빙고!' : `🔥 ${this.fever}%`;
        }
      }

      const col1 = document.getElementById('reel-col-1');
      if (col1) col1.classList.toggle('golden-reel', this.level >= 9);

      // 세로 1줄 고정(HOLD) 버튼 3개 상태
      for (let c = 0; c < 3; c++) {
        const hBtn = document.getElementById(`btn-hold-${c}`);
        const colEl = document.getElementById(`reel-col-${c}`);
        if (!hBtn) continue;

        const isHeld = this.heldCol === c;
        hBtn.classList.toggle('active', isHeld);
        if (colEl) colEl.classList.toggle('held', isHeld);
        hBtn.disabled = this.spinning || this.holdCooldown || blocked;

        if (this.holdCooldown) {
          hBtn.textContent = '일반1회후';
        } else {
          hBtn.textContent = isHeld ? `🔒 ${c + 1}열 고정중` : `🔓 ${c + 1}열 고정`;
        }
      }

      const spinCost = this.getCurrentSpinCost();
      const canSpin = !this.spinning && !benchFull && gold >= spinCost && !blocked;
      const spec = this.getTierSpec();
      const lvRange = spec.minLv === spec.maxLv ? `Lv.${spec.minLv}` : `Lv.${spec.minLv}~${spec.maxLv}`;

      // 상태 안내 바
      if (customMsg) {
        st.textContent = customMsg;
        st.className = cls;
      } else if (benchFull) {
        st.textContent = hasBattle()
          ? '🚫 대기실 가득 참 (8/8)!'
          : '대기실 가득 참! (우측 대기실 클릭 시 비우기)';
        st.className = 'warn';
      } else if (gold < spinCost) {
        st.textContent = `💰 골드 부족 · 스핀 ${spinCost}G 필요`;
        st.className = 'warn';
      } else if (feverReady) {
        st.textContent = `🔥 확정빙고! 레버 당기기 (${spinCost}G · ${lvRange})`;
        st.className = 'win';
      } else if (this.holdCooldown) {
        st.textContent = `🎰 레버 스핀 ${spinCost}G (일반 1회 후 재고정)`;
        st.className = '';
      } else {
        st.textContent = this.heldCol >= 0
          ? `🔒 ${this.heldCol + 1}열 고정 · 스핀 ${spinCost}G (${lvRange})`
          : `🎰 레버 스핀 ${spinCost}G · 소환 ${lvRange}`;
        st.className = '';
      }

      // 레버 하단 비용 배지 및 활성/비활성 시인성 표시
      if (leverBadge) {
        if (benchFull) {
          leverBadge.textContent = '풀!';
          leverBadge.style.borderColor = '#f87171';
          leverBadge.style.color = '#fca5a5';
        } else {
          leverBadge.textContent = `${spinCost}G`;
          leverBadge.style.borderColor = gold >= spinCost ? '#fde047' : '#f87171';
          leverBadge.style.color = gold >= spinCost ? '#ffe46b' : '#fca5a5';
        }
      }
      if (leverEl) {
        leverEl.style.opacity = (canSpin || this.spinning) ? '1' : '0.62';
      }

      // 숨김 호환용 스핀 버튼 동기화
      if (spinBtn) {
        spinBtn.textContent = benchFull ? '🚫 대기실 풀' : `🎰 스핀 ${spinCost}G`;
        spinBtn.disabled = !canSpin;
      }

      // 슬롯 강화 버튼 (풀폭 확대)
      if (this.level >= 10) {
        upgBtn.textContent = '👑 슬롯 MAX Lv.10';
        upgBtn.disabled = true;
      } else {
        const cost = spec.nextCost;
        upgBtn.textContent = `⚙️ 슬롯 강화 Lv.${this.level}→${this.level + 1} · ${cost}G`;
        upgBtn.disabled = gold < cost || blocked;
      }
    },

    toggleHold(col) {
      if (this.spinning || this.holdCooldown || isBattleBlocked()) {
        playSfx('error');
        return;
      }
      this.heldCol = (this.heldCol === col) ? -1 : col;
      playSfx('click');
      this.updateUI();
    },

    upgrade(isFree = false) {
      if (this.level >= 10) return false;
      if (!isFree && isBattleBlocked()) return false;

      const spec = this.getTierSpec();
      const cost = spec.nextCost;
      if (!isFree && getGold() < cost) {
        playSfx('error');
        return false;
      }

      if (!isFree) addGold(-cost);
      this.level++;

      const cab = getCabinetEl();
      if (cab) {
        cab.classList.remove('upgrade-flash');
        void cab.offsetWidth;
        cab.classList.add('upgrade-flash');
      }

      playSfx('upgrade');
      const newSpec = this.getTierSpec();
      this.renderStaticReels();
      this.updateUI(`✨ 슬롯 Lv.${this.level} 강화!`, 'win');
      notifyBanner(`⚙️ 슬롯 Lv.${this.level}: ${newSpec.gimmick}`, 'tier3', 2200);

      const modal = document.getElementById('slot-info-modal');
      if (modal && modal.classList.contains('open')) {
        this.renderInfoModal();
      }
      return true;
    },

    /* ========================================================================
       5. 심볼 가중치 추첨 & 8라인 빙고 판정
       ======================================================================== */
    pickWeightedAnimal(col) {
      const deck = getDeck();
      const mods = getRlMods();
      const focusLevels = mods.focusLevels || {};
      const focusBoost = mods.focusBoost || 0;

      const weights = deck.map(aid => {
        let w = 1.0;
        const fStep = focusLevels[aid] || 0;
        if (fStep >= 1) w += 0.25;
        if (fStep >= 2) w += 0.20;
        if (fStep >= 3) w += 0.20;
        if (aid === this.focusAnimalId) {
          w += focusBoost;
          if (this.level >= 9 && col === 1) w += 1.65;
        }
        return Math.max(0.1, w);
      });

      const total = weights.reduce((a, b) => a + b, 0);
      let roll = Math.random() * total;
      for (let i = 0; i < deck.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return deck[i];
      }
      return deck[0];
    },

    pickRandomSymbol(col) {
      if (this.level >= 6 && Math.random() < 0.075) return 'joker';
      if (this.level >= 3 && Math.random() < 0.105) return 'coin';
      return this.pickWeightedAnimal(col);
    },

    evalLineMatch(a, b, c) {
      if (a === 'coin' || b === 'coin' || c === 'coin') return null;
      const nonJokers = [a, b, c].filter(s => s !== 'joker');
      if (nonJokers.length === 0) return this.focusAnimalId;
      const target = nonJokers[0];
      if (nonJokers.every(s => s === target)) return target;
      return null;
    },

    generateSpinResult(heldCol, isFeverGuaranteed) {
      const res = [[], [], []];
      for (let c = 0; c < 3; c++) {
        if (c === heldCol) {
          res[c] = [...this.reelGrid[c]];
        } else {
          for (let r = 0; r < 3; r++) {
            res[c][r] = this.pickRandomSymbol(c);
          }
        }
      }

      if (isFeverGuaranteed) {
        const candidateLines = heldCol >= 0
          ? [PAYLINES[0], PAYLINES[1], PAYLINES[2], PAYLINES[6], PAYLINES[7]]
          : PAYLINES;
        const line = candidateLines[Math.floor(Math.random() * candidateLines.length)];
        let pickAnimal = this.pickWeightedAnimal(1);

        if (heldCol >= 0) {
          const heldCell = line.cells.find(([cc]) => cc === heldCol);
          if (heldCell) {
            const sym = res[heldCell[0]][heldCell[1]];
            if (sym !== 'coin' && sym !== 'joker') pickAnimal = sym;
          }
        }
        line.cells.forEach(([cc, rr]) => {
          if (cc !== heldCol) res[cc][rr] = pickAnimal;
        });
      } else if (heldCol < 0 && Math.random() < 0.48) {
        const pickAnimal = this.pickWeightedAnimal(1);
        const line = PAYLINES[Math.floor(Math.random() * PAYLINES.length)];
        line.cells.forEach(([cc, rr]) => {
          res[cc][rr] = pickAnimal;
        });
      }

      return res;
    },

    hasCol12Match(res) {
      const pairOk = (x, y) => x !== 'coin' && y !== 'coin' && (x === y || x === 'joker' || y === 'joker');
      for (let r = 0; r < 3; r++) {
        if (pairOk(res[0][r], res[1][r])) return true;
      }
      return pairOk(res[0][0], res[1][1]) || pairOk(res[0][2], res[1][1]);
    },

    drawBingoLines(winningEntries) {
      const svg = document.getElementById('bingo-svg');
      if (!svg) return;
      svg.setAttribute('viewBox', '0 0 300 300');
      svg.innerHTML = '';
      const coords = (c, r) => [c * 100 + 50, r * 100 + 50];

      winningEntries.forEach(entry => {
        const line = entry.line.cells;
        const [x1, y1] = coords(line[0][0], line[0][1]);
        const [x2, y2] = coords(line[2][0], line[2][1]);
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        el.setAttribute('x1', x1);
        el.setAttribute('y1', y1);
        el.setAttribute('x2', x2);
        el.setAttribute('y2', y2);
        el.setAttribute('stroke', entry.line.isDiag ? '#38bdf8' : '#fde047');
        el.setAttribute('stroke-width', '8');
        el.setAttribute('stroke-linecap', 'round');
        el.setAttribute('opacity', '0.94');
        svg.appendChild(el);
      });
    },

    /* ========================================================================
       6. 메인 스핀 실행 & 결과 정산
       ======================================================================== */
    spin() {
      const spinCost = this.getCurrentSpinCost();
      if (this.spinning || isBattleBlocked()) return;
      if (isBenchFull()) {
        playSfx('error');
        this.updateUI(
          hasBattle() ? '🚫 대기실 가득 참 (8/8)!' : '대기실 가득 참! (우측 대기실 클릭 시 비우기)',
          'warn'
        );
        return;
      }
      if (getGold() < spinCost) {
        playSfx('error');
        this.updateUI(`💰 골드 부족 (${spinCost}G 필요)!`, 'warn');
        return;
      }

      const myToken = ++this.spinToken;
      const usedHeldCol = this.heldCol;
      const usedFever = this.level >= 4 && this.fever >= 100;

      addGold(-spinCost);
      this.spinning = true;
      if (usedFever) this.fever = 0;

      const svg = document.getElementById('bingo-svg');
      if (svg) svg.innerHTML = '';
      const cab = getCabinetEl();
      if (cab) cab.classList.add('spinning');

      playSfx('lever');
      this.updateUI(usedFever ? '🔥 FEVER 확정 빙고 회전 중!' : '무한의 태엽 회전 중...', usedFever ? 'win' : '');
      this.animateLeverPull();

      const nextResult = this.generateSpinResult(usedHeldCol, usedFever);
      const suspense = usedHeldCol !== 2 && this.hasCol12Match(nextResult);
      const winEl = document.getElementById('reel-window');

      const spd = getSpeedScale();
      const stopDelays = [
        Math.round(560 * spd),
        Math.round(940 * spd),
        Math.round((suspense ? 1560 : 1280) * spd)
      ];

      const activeCols = [];

      // 위에서 아래로 자연스럽게 내려와 nextResult[c][0..2]가 정확히 0px 위치에 안착하도록 구성
      for (let c = 0; c < 3; c++) {
        const colEl = document.getElementById(`reel-col-${c}`);
        if (colEl) colEl.classList.remove('suspense');
        if (c === usedHeldCol) continue;

        const strip = document.getElementById(`reel-strip-${c}`);
        if (!strip) continue;

        const colH = (colEl && colEl.clientHeight) || Math.max(54, ((winEl && winEl.clientHeight) || 82) - 8);
        const cellH = colH / 3;
        const fillerCount = 9 + c * 4 + (c === 2 && suspense ? 5 : 0);

        const seq = [
          nextResult[c][0], nextResult[c][1], nextResult[c][2],
          ...Array.from({ length: fillerCount }, () => this.pickRandomSymbol(c)),
          this.reelGrid[c][0], this.reelGrid[c][1], this.reelGrid[c][2]
        ];

        const startY = -(seq.length - 3) * cellH;
        strip.style.transition = 'none';
        strip.style.transform = `translate3d(0, ${startY}px, 0)`;
        strip.innerHTML = '';

        seq.forEach(sym => {
          const cell = document.createElement('div');
          cell.className = 'reel-cell';
          cell.style.height = `${cellH}px`;
          const vis = createReelSymbolVisual(sym);
          if (vis) cell.appendChild(vis);
          strip.appendChild(cell);
        });

        activeCols.push({ c, colEl, strip, delay: stopDelays[c] });
      }

      const finalizeSpin = () => {
        if (this.spinToken !== myToken) return;

        const col2 = document.getElementById('reel-col-2');
        if (col2) col2.classList.remove('suspense');
        if (cab) cab.classList.remove('spinning');

        for (let c = 0; c < 3; c++) {
          this.reelGrid[c] = [...nextResult[c]];
        }

        if (usedHeldCol >= 0) {
          this.heldCol = -1;
          this.holdCooldown = true;
        } else {
          this.holdCooldown = false;
        }

        this.renderStaticReels();

        const wins = [];
        let usedJoker = false;
        PAYLINES.forEach(line => {
          const s0 = this.reelGrid[line.cells[0][0]][line.cells[0][1]];
          const s1 = this.reelGrid[line.cells[1][0]][line.cells[1][1]];
          const s2 = this.reelGrid[line.cells[2][0]][line.cells[2][1]];
          const matchedAnimal = this.evalLineMatch(s0, s1, s2);
          if (matchedAnimal) {
            if (s0 === 'joker' || s1 === 'joker' || s2 === 'joker') usedJoker = true;
            wins.push({ line, animalId: matchedAnimal });
          }
        });

        this.spinning = false;
        const spec = this.getTierSpec();
        const mods = getRlMods();
        const callouts = [];

        if (wins.length > 0) {
          this.drawBingoLines(wins);
          if (usedFever) callouts.push('🔥FEVER');
          if (usedJoker) callouts.push('🃏조커');

          if (this.level >= 7 && wins.length >= 3) {
            addGold(spinCost);
            callouts.push(`💰리베이트+${spinCost}G`);
          }

          const superBonus = (this.level >= 10 && wins.length >= 3) ? (Math.random() < 0.5 ? 2 : 1) : 0;
          if (superBonus > 0) callouts.push(`👑슈퍼잭팟Lv+${superBonus}`);

          let placed = 0;
          let diagTriggered = false;
          let doubleTriggered = false;

          for (const w of wins) {
            let spawnLv = spec.minLv + Math.floor(Math.random() * (spec.maxLv - spec.minLv + 1));
            if (this.level >= 5 && w.line.isDiag) {
              spawnLv = Math.min(10, spawnLv + 1);
              diagTriggered = true;
            }
            if (mods.bingoLvUp) {
              spawnLv = Math.min(10, spawnLv + mods.bingoLvUp);
            }
            if (superBonus > 0) {
              spawnLv = Math.min(10, spawnLv + superBonus);
            }

            const copies = (this.level >= 8 && Math.random() < 0.15) ? 2 : 1;
            if (copies === 2) doubleTriggered = true;

            for (let k = 0; k < copies; k++) {
              if (summonAnimalToBench(w.animalId, spawnLv)) placed++;
            }
          }

          if (diagTriggered) callouts.push('↗️대각선Lv+1');
          if (doubleTriggered) callouts.push('✨더블잭팟x2');

          const isBigJackpot = wins.length >= 3 || usedFever || doubleTriggered || superBonus > 0;
          playSfx(isBigJackpot ? 'jackpot' : 'bingo');

          const extraStr = callouts.length ? ` [${callouts.join(' ')}]` : '';
          this.updateUI(`🎉 ${wins.length}라인! +${placed}마리${extraStr}`, 'win');
          if (callouts.length) notifyFloat(callouts.join(' '), '#fde047');
        } else {
          let coinCount = 0;
          for (let c = 0; c < 3; c++) {
            for (let r = 0; r < 3; r++) {
              if (this.reelGrid[c][r] === 'coin') coinCount++;
            }
          }

          let msg = `아쉽! 다시 당겨보세요 (${this.getCurrentSpinCost()}G)`;
          let gotCoin = false;
          if (this.level >= 3 && coinCount > 0) {
            const refund = coinCount * 4;
            addGold(refund);
            gotCoin = true;
            msg = `🪙 동전 환급 +${refund}G`;
            notifyFloat(msg, '#fde047');
          }
          if (this.level >= 4) {
            const gain = this.level >= 10 ? 50 : 25;
            this.fever = Math.min(100, this.fever + gain);
            if (this.fever >= 100) {
              msg = '🔥 FEVER 100%! 다음 스핀 확정 빙고!';
            }
          }

          if (this.fever >= 100) playSfx('unlock');
          else if (gotCoin) playSfx('coin');
          else playSfx('miss');

          this.updateUI(msg, this.fever >= 100 ? 'win' : '');
        }
      };

      // 초기 startY 프레임이 페인트된 직후(이중 rAF) 감속 애니메이션 시작 & 실제 정지 시점에 결과 판정
      let remaining = activeCols.length;
      if (remaining === 0) {
        finalizeSpin();
        return;
      }

      requestAnimationFrame(() => {
        if (this.spinToken !== myToken) return;
        requestAnimationFrame(() => {
          if (this.spinToken !== myToken) return;

          activeCols.forEach(({ c, colEl, strip, delay }) => {
            let colDone = false;
            const onColStop = () => {
              if (colDone || this.spinToken !== myToken) return;
              colDone = true;
              strip.removeEventListener('transitionend', onEnd);
              playSfx('reelStop', { col: c });
              remaining--;
              if (remaining <= 0) {
                setTimeout(finalizeSpin, 45);
              }
            };
            const onEnd = (e) => {
              if (e.target === strip && e.propertyName === 'transform') onColStop();
            };

            strip.addEventListener('transitionend', onEnd);
            strip.style.transition = `transform ${delay}ms cubic-bezier(0.14, 0.84, 0.26, 1.00)`;
            strip.style.transform = 'translate3d(0, 0px, 0)';

            // 백그라운드 전환 등 transitionend 누락 대비 안전 타이머
            setTimeout(onColStop, delay + 90);

            if (c === 2 && suspense && colEl) {
              setTimeout(() => {
                if (this.spinToken === myToken && !colDone) colEl.classList.add('suspense');
              }, Math.max(80, stopDelays[1] - 40));
            }
          });
        });
      });
    },

    /* ========================================================================
       7. 슬롯머신 1~10단계 정보 & 강화 모달
       ======================================================================== */
    renderInfoModal() {
      const body = document.getElementById('slot-info-body');
      if (!body) return;

      const curSpec = this.getTierSpec();
      const lvRange = curSpec.minLv === curSpec.maxLv ? `Lv.${curSpec.minLv}` : `Lv.${curSpec.minLv}~${curSpec.maxLv}`;
      const deck = getDeck();
      const animals = AJI.ANIMALS || {};

      let animalOpts = '';
      deck.forEach(aid => {
        const name = animals[aid] ? animals[aid].name : aid;
        animalOpts += `<option value="${aid}" ${this.focusAnimalId === aid ? 'selected' : ''}>${name}</option>`;
      });

      const tiers = AJI.SLOT_TIERS || [];
      let rows = '';
      tiers.forEach(t => {
        const isCur = t.lv === this.level;
        const isUnlocked = t.lv < this.level;
        const cls = isCur ? 'current-tier' : (isUnlocked ? 'unlocked-tier' : 'locked-tier');
        const mark = isCur ? '★' : (isUnlocked ? '✓' : '🔒');
        const lvStr = t.minLv === t.maxLv ? `Lv.${t.minLv}` : `Lv.${t.minLv}~${t.maxLv}`;
        const costStr = t.lv === 1 ? '기본' : `${tiers[t.lv - 2].nextCost}G`;
        rows += `<tr class="${cls}">
          <td>${mark} Lv.${t.lv}</td>
          <td>${lvStr}</td>
          <td>${costStr}</td>
          <td>${t.gimmick}</td>
        </tr>`;
      });

      body.innerHTML = `
        <div class="slot-summary-box">
          <div class="slot-summary-row">
            <span>현재 단계: <strong style="color:#fde047;">Lv.${this.level}</strong> (소환 ${lvRange})</span>
            <span>보유: <strong style="color:#ffd95e;">${Math.floor(getGold())}G</strong></span>
          </div>
          <div class="slot-summary-row">
            <span>스핀 비용: <strong>${this.getBaseSpinCost()}G</strong> (고정 +${this.getHoldExtraCost()}G)</span>
            <span>피버: <strong style="color:#fb923c;">${this.level >= 4 ? this.fever + '%' : 'Lv.4 해금'}</strong></span>
          </div>
          <div class="slot-summary-row">
            <span>🌟 황금 릴(Lv.9+) 주력 동물:</span>
            <select id="focus-animal-select" class="dev-select" style="max-width:110px;">${animalOpts}</select>
          </div>
        </div>
        <table class="slot-tier-table">
          <thead><tr><th>단계</th><th>소환</th><th>비용</th><th>해금 기믹</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;

      const focusSel = document.getElementById('focus-animal-select');
      if (focusSel) {
        focusSel.addEventListener('change', (e) => {
          playSfx('click');
          this.focusAnimalId = e.target.value;
        });
      }

      const upgBtn = document.getElementById('btn-modal-upgrade');
      if (upgBtn) {
        if (this.level >= 10) {
          upgBtn.textContent = '👑 MAX Lv.10';
          upgBtn.disabled = true;
        } else {
          const cost = curSpec.nextCost;
          upgBtn.textContent = `⚙️ 강화 Lv.${this.level}→${this.level + 1} (${cost}G)`;
          upgBtn.disabled = getGold() < cost;
        }
      }
    },

    openInfoModal() {
      playSfx('click');
      if (AJI.Battle && typeof AJI.Battle.setModalPause === 'function') {
        AJI.Battle.setModalPause(true);
      }
      this.renderInfoModal();
      const modal = document.getElementById('slot-info-modal');
      if (modal) modal.classList.add('open');
    },

    closeInfoModal() {
      playSfx('click');
      const modal = document.getElementById('slot-info-modal');
      if (modal) modal.classList.remove('open');
      if (AJI.Battle && typeof AJI.Battle.setModalPause === 'function') {
        AJI.Battle.setModalPause(false);
      }
    },

    /* ========================================================================
       8. 이벤트 바인딩 & 초기화
       ======================================================================== */
    init() {
      const lever = document.getElementById('lever-assembly');
      const spinBtn = document.getElementById('btn-spin-main');
      const upgBtn = document.getElementById('btn-slot-upgrade');
      const infoBtn = document.getElementById('btn-slot-info');
      const infoCloseX = document.getElementById('btn-slot-info-x');
      const infoCloseBtn = document.getElementById('btn-slot-info-close');
      const modalUpgBtn = document.getElementById('btn-modal-upgrade');
      const benchSection = document.getElementById('bench-section');

      if (lever) lever.addEventListener('click', () => this.spin());
      if (spinBtn) spinBtn.addEventListener('click', () => this.spin());
      if (upgBtn) upgBtn.addEventListener('click', () => this.upgrade(false));
      if (infoBtn) infoBtn.addEventListener('click', () => this.openInfoModal());
      if (infoCloseX) infoCloseX.addEventListener('click', () => this.closeInfoModal());
      if (infoCloseBtn) infoCloseBtn.addEventListener('click', () => this.closeInfoModal());

      if (modalUpgBtn) {
        modalUpgBtn.addEventListener('click', () => {
          const prevPaused = hasBattle() ? AJI.Battle.state.paused : false;
          if (hasBattle()) AJI.Battle.state.paused = false;
          this.upgrade(false);
          if (hasBattle()) AJI.Battle.state.paused = prevPaused;
          this.renderInfoModal();
        });
      }

      for (let c = 0; c < 3; c++) {
        const hBtn = document.getElementById(`btn-hold-${c}`);
        if (hBtn) {
          hBtn.addEventListener('click', () => this.toggleHold(c));
        }
      }

      if (benchSection) {
        benchSection.addEventListener('click', () => {
          if (!hasBattle() && fallbackState.benchCount > 0) {
            fallbackState.benchCount = 0;
            syncFallbackHud();
            this.updateUI('테스트 대기실 비움! 계속 스핀해 보세요', '');
          }
        });
      }

      if (AJI.Assets && typeof AJI.Assets.onChange === 'function') {
        AJI.Assets.onChange(() => {
          if (!this.spinning) this.renderStaticReels();
        });
      }

      window.addEventListener('resize', () => {
        if (!this.spinning) this.renderStaticReels();
        this.renderLeverAt(0);
      });

      this.reset();
      requestAnimationFrame(() => {
        this.renderStaticReels();
        this.renderLeverAt(0);
      });
    }
  };

  AJI.Slot = Slot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Slot.init());
  } else {
    Slot.init();
  }
})();
// End of slot.js
