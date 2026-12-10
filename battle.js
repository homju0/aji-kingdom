/* ============================================================================
   《아지왕국 원정대》 battle.js
   [7단계 최종 업데이트: 1x/2x 2배속 + AJI.Sound 전투 사운드 + 전투 상성 안 B]
   - 인게임 ⚡ 1x / 2x 배속 전환 (2스텝 정밀 시뮬레이션) + 🔊 사운드 토글
   - 전투 상성 안 B: 단일 방어력 + 마법 50% 기본 관통 + 아지 100% 고정 피해
   - 3파츠 코스튬 실시간 착용 · 보스 도킹 바 · 간소화 인스펙터 & 상세 팝업 유지
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  function playSfx(name, opts) {
    if (AJI.Sound && typeof AJI.Sound.play === 'function') {
      AJI.Sound.play(name, opts);
    }
  }

  const WAVE_DURATION = 18;
  const SKIP_UNLOCK_SEC = 5;
  const RL_REROLL_COST = 20;
  const DRAG_THRESHOLD_PX = 6;

  // 정확한 한글 'ㄹ'자 5구간 경로
  const PATH_NORM = [
    { x: 0.085, y: 0.085 },
    { x: 0.915, y: 0.085 },
    { x: 0.915, y: 0.500 },
    { x: 0.085, y: 0.500 },
    { x: 0.085, y: 0.915 },
    { x: 0.905, y: 0.915 }
  ];

  let uidCounter = 1;

  /* ==========================================================================
     0. 보스 도킹 바 & 간소화 인스펙터 & 타워 상세 팝업 CSS 자동 주입
     ========================================================================== */
  function injectBattleUiCSS() {
    if (document.getElementById('aji-battle-ui-patch-css')) return;
    const style = document.createElement('style');
    style.id = 'aji-battle-ui-patch-css';
    style.textContent = `
      #boss-hud.docked-bar {
        position: static !important;
        top: auto !important;
        left: auto !important;
        transform: none !important;
        width: 100% !important;
        border-radius: 0 !important;
        border: none !important;
        border-bottom: 1.5px solid #f87171 !important;
        background: linear-gradient(180deg, #2d111b 0%, #190a10 100%) !important;
        padding: 3px 8px 4px !important;
        gap: 2px !important;
        flex-shrink: 0 !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5) !important;
        pointer-events: none !important;
        z-index: 19 !important;
      }
      #boss-hud.docked-bar.final-boss {
        border-bottom-color: #facc15 !important;
        background: linear-gradient(180deg, #2b133d 0%, #170a24 100%) !important;
      }
      #boss-hud.docked-bar .boss-hud-top {
        font-size: 10px !important;
        line-height: 1.15 !important;
      }
      #boss-hud.docked-bar .boss-hp-track {
        height: 11px !important;
      }

      .insp-left.clickable {
        cursor: pointer;
        border-radius: 6px;
        padding: 1px 3px 1px 1px;
        transition: background 0.12s;
      }
      .insp-left.clickable:active {
        background: rgba(56, 189, 248, 0.16);
      }
      .insp-detail-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 8.5px;
        padding: 0.5px 4px;
        border-radius: 99px;
        background: rgba(56, 189, 248, 0.22);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.55);
        flex-shrink: 0;
      }
      .insp-compact-stats {
        font-size: 9.5px;
        color: #e2e8f0;
        white-space: nowrap;
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .ud-hero {
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(15, 23, 42, 0.8);
        border: 1.5px solid rgba(250, 204, 21, 0.4);
        border-radius: 12px;
        padding: 9px;
      }
      .ud-thumb {
        width: 78px;
        height: 78px;
        border-radius: 11px;
        background: radial-gradient(circle at 50% 45%, #2b3252, #101422);
        border: 2px solid #facc15;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        overflow: hidden;
      }
      .ud-thumb canvas { width: 98%; height: 98%; object-fit: contain; display: block; }
      .ud-stat-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px;
      }
      .ud-stat-box {
        background: rgba(15, 23, 42, 0.72);
        border: 1px solid rgba(148, 163, 184, 0.28);
        border-radius: 9px;
        padding: 6px 8px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
      }
      .ud-evo-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 5px;
      }
      .ud-evo-item {
        background: rgba(15, 23, 42, 0.65);
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 8px;
        padding: 6px 4px;
        text-align: center;
        font-size: 10px;
        color: #cbd5e1;
      }
      .ud-evo-item.current {
        border-color: #fde047;
        background: rgba(217, 119, 6, 0.26);
        color: #fef08a;
      }
      .ud-desc-box {
        background: rgba(15, 23, 42, 0.78);
        border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 11.5px;
        color: #e2e8f0;
        line-height: 1.45;
      }

      /* 2배속 & 전투 사운드 버튼 스타일 */
      #btn-speed {
        background: linear-gradient(180deg, #334155, #1e293b);
        color: #e2e8f0;
        border: 1px solid #64748b;
      }
      #btn-speed.fast {
        background: linear-gradient(180deg, #f59e0b, #b45309);
        color: #fffbeb;
        border-color: #fde047;
        box-shadow: 0 0 8px rgba(250, 204, 21, 0.55);
      }
      #btn-battle-sound {
        background: linear-gradient(180deg, #334155, #1e293b);
        color: #fef08a;
        border: 1px solid #64748b;
        padding: 2.5px 5.5px;
      }
      #btn-battle-sound.muted {
        opacity: 0.58;
        color: #94a3b8;
      }
    `;
    document.head.appendChild(style);
  }

  function createEmptyRlMods() {
    return {
      spinDiscount: 0,
      allDmgPct: 0,
      allSpdPct: 0,
      allRangeAdd: 0,
      waveGold: 0,
      killBonusCh: 0,
      enemySlowPct: 0,
      ajiGoldCh: 0,
      enemyDefDown: 0,
      ajiDmgAdd: 0,
      ajiDmgMult: 1.0,
      physPenPct: 0,
      magicPenPct: 0,
      sellBonusPct: 0,
      focusBoost: 0,
      extraTarget: 0,
      critChance: 0,
      synergyPct: 0,
      enemyHpDown: 0,
      flexMerge: false,
      bingoLvUp: 0,
      executePct: 0,
      frostWave: false,
      aceBoost: 0,
      focusLevels: {},
      pickedNames: []
    };
  }

  function makeUnit(animalId, level = 1) {
    return {
      uid: uidCounter++,
      animalId,
      level: Math.min(10, Math.max(1, level)),
      cooldown: 0,
      recoil: 0,
      popAnim: 1.0,
      stunTimer: 0,
      frenzyTimer: 0,
      bobOffset: Math.random() * Math.PI * 2
    };
  }

  /* ==========================================================================
     1. BATTLE 핵심 상태 및 DOM 참조
     ========================================================================== */
  const state = {
    chapter: 1,
    stage: 1,
    stageCfg: null,
    deck: [...(AJI.DEFAULT_DECK_7 || ['bear', 'rabbit', 'fox', 'snake', 'cat', 'hedgehog', 'eagle'])],

    gold: 120,
    ajiHp: 100,
    ajiMaxHp: 100,
    ajiShield: 0,
    ajiCooldown: 0,
    ajiRecoil: 0,
    portalPulse: 0,

    buffs: {
      atk: { cost: 30, dur: 8, maxCd: 20, active: 0, cd: 0 },
      spd: { cost: 30, dur: 8, maxCd: 20, active: 0, cd: 0 }
    },

    lockedCells: new Array(30).fill(false),
    unlockCount: 0,

    wave: 1,
    maxWaves: 30,
    waveTimer: WAVE_DURATION,
    waveElapsed: 0,
    frostTimer: 15,
    speedMult: 1, // 1x / 2x 배속 상태

    paused: false,
    modalPaused: false,
    rlOpen: false,
    detailOpen: false,
    gameOver: false,
    victory: false,

    time: 0,
    shakeTime: 0,
    shakeMag: 0,

    grid: new Array(30).fill(null),
    bench: new Array(8).fill(null),

    enemies: [],
    spawnQueue: [],
    projectiles: [],
    hazards: [],
    particles: [],
    floatingTexts: [],
    lightPillars: [],
    shockwaves: [],

    boss: null,
    rlMods: createEmptyRlMods(),
    rlCurrentRarity: 'common',
    rlCurrentChoices: [],

    selected: null
  };

  let canvas = null;
  let ctx = null;
  let mapContainer = null;
  let dragGhost = null;
  let fileInput = null;
  let mapW = 360, mapH = 340, dpr = 1;
  let cellRects = [];
  let pathPoints = [];
  let pathSegments = [];
  let totalPathLen = 1;
  let ajiPos = { x: 0, y: 0 };
  let bossPos = { x: 180, y: 170 };

  const benchSlotEls = [];
  let pendingUploadTarget = null;
  let loopStarted = false;
  let lastTs = 0;

  const dragState = {
    pressing: false,
    active: false,
    activePointerId: null,
    pointerType: 'mouse',
    sourceZone: null,
    sourceIndex: -1,
    lockedTapIndex: -1,
    unit: null,
    startX: 0,
    startY: 0,
    hoverZone: null,
    hoverIndex: -1,
    cachedCanvasRect: null,
    cachedBenchRects: []
  };

  /* ==========================================================================
     2. 레이아웃 & 기하 계산
     ========================================================================== */
  function relocateBossHudToTopDock() {
    const topHud = document.getElementById('top-hud');
    const bossHud = document.getElementById('boss-hud');
    if (topHud && bossHud && bossHud.parentElement !== topHud.parentElement) {
      topHud.insertAdjacentElement('afterend', bossHud);
    }
    if (bossHud) bossHud.classList.add('docked-bar');
  }

  function computeLayout() {
    if (!mapContainer || !canvas) return;
    const rect = mapContainer.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    dpr = Math.min(window.devicePixelRatio || 1, 3);
    mapW = rect.width;
    mapH = rect.height;
    canvas.width = Math.round(mapW * dpr);
    canvas.height = Math.round(mapH * dpr);

    pathPoints = PATH_NORM.map(p => ({ x: p.x * mapW, y: p.y * mapH }));
    pathSegments = [];
    totalPathLen = 0;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const a = pathPoints[i], b = pathPoints[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      pathSegments.push({ a, b, len, startDist: totalPathLen });
      totalPathLen += len;
    }

    ajiPos = { x: pathPoints[pathPoints.length - 1].x, y: pathPoints[pathPoints.length - 1].y };
    bossPos = { x: mapW * 0.50, y: mapH * 0.50 };

    cellRects = [];
    const gw = 0.78 * mapW;
    const cellW = gw / 5;
    const gh = 0.30 * mapH;
    const cellH = gh / 3;

    const upperX0 = 0.085 * mapW;
    const upperY0 = 0.145 * mapH;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const x = upperX0 + c * cellW;
        const y = upperY0 + r * cellH;
        cellRects.push({ x, y, w: cellW, h: cellH, cx: x + cellW / 2, cy: y + cellH / 2 });
      }
    }

    const lowerX0 = 0.135 * mapW;
    const lowerY0 = 0.550 * mapH;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const x = lowerX0 + c * cellW;
        const y = lowerY0 + r * cellH;
        cellRects.push({ x, y, w: cellW, h: cellH, cx: x + cellW / 2, cy: y + cellH / 2 });
      }
    }
  }

  function getPointOnPath(dist) {
    const clamped = Math.max(0, Math.min(totalPathLen, dist));
    for (let i = 0; i < pathSegments.length; i++) {
      const seg = pathSegments[i];
      if (clamped <= seg.startDist + seg.len || i === pathSegments.length - 1) {
        const t = seg.len > 0 ? (clamped - seg.startDist) / seg.len : 0;
        return { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t };
      }
    }
    return pathPoints[0] || { x: 0, y: 0 };
  }

  function getCellUnitSize() {
    return cellRects.length ? Math.min(cellRects[0].w, cellRects[0].h) : 34;
  }

  function getRangeUnitPx() {
    return cellRects.length ? (cellRects[0].w + cellRects[0].h) * 0.5 : 44;
  }

  function getTowerRangePx(animalId, level) {
    const def = AJI.ANIMALS[animalId] || AJI.ANIMALS.bear;
    const tier = AJI.getTier(level);
    const baseRange = def.range[tier - 1] + (state.rlMods.allRangeAdd || 0);
    return baseRange * getRangeUnitPx();
  }

  function getCellUnlockCost() {
    const base = state.stageCfg ? state.stageCfg.baseUnlockCost : 30;
    const step = state.stageCfg ? state.stageCfg.unlockStepCost : 15;
    return base + state.unlockCount * step;
  }

  /* ==========================================================================
     3. 오라 버프 & 최종 전투 스탯 계산
     ========================================================================== */
  function getGridRowCol(idx) {
    const block = idx < 15 ? 0 : 1;
    const local = idx % 15;
    return { block, r: Math.floor(local / 5), c: local % 5 };
  }

  function getAdjacentAuraBonuses(idx) {
    let atkPct = 0;
    let spdPct = 0;
    const me = getGridRowCol(idx);
    const synMult = 1 + (state.rlMods.synergyPct || 0);

    for (let j = 0; j < 30; j++) {
      if (j === idx || !state.grid[j]) continue;
      const other = state.grid[j];
      if (other.animalId !== 'lion' && other.animalId !== 'cheetah') continue;
      const pos = getGridRowCol(j);
      if (pos.block !== me.block) continue;
      if (Math.abs(pos.r - me.r) <= 1 && Math.abs(pos.c - me.c) <= 1) {
        const tier = AJI.getTier(other.level);
        if (other.animalId === 'lion') atkPct += (0.12 + tier * 0.08) * synMult;
        if (other.animalId === 'cheetah') spdPct += (0.12 + tier * 0.08) * synMult;
      }
    }
    return { atkPct, spdPct };
  }

  function getHighestGridUnitUid() {
    let bestUid = -1;
    let bestLv = -1;
    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (u && u.level > bestLv) {
        bestLv = u.level;
        bestUid = u.uid;
      }
    }
    return bestUid;
  }

  function getUnitCombatStats(unit, gridIdx = -1) {
    const def = AJI.ANIMALS[unit.animalId] || AJI.ANIMALS.bear;
    const outBonus = AJI.getOutgameBonuses();
    const mods = state.rlMods;
    const fStep = mods.focusLevels[unit.animalId] || 0;

    let extraDmgPct = mods.allDmgPct;
    let extraSpdPct = outBonus.allSpdPct + mods.allSpdPct;

    if (fStep >= 1) extraDmgPct += 0.15;
    if (fStep >= 2) extraSpdPct += 0.20;
    if (fStep >= 3) {
      extraDmgPct += 0.50;
      extraSpdPct += 0.15;
    }

    if (state.buffs.atk.active > 0) extraDmgPct += (0.40 + outBonus.ajiBuffBonus);
    if (state.buffs.spd.active > 0) extraSpdPct += (0.50 + outBonus.ajiBuffBonus);

    const aura = gridIdx >= 0 ? getAdjacentAuraBonuses(gridIdx) : { atkPct: 0, spdPct: 0 };
    extraDmgPct += aura.atkPct;
    extraSpdPct += aura.spdPct;

    const isAce = Boolean(mods.aceBoost > 0 && gridIdx >= 0 && unit.uid === getHighestGridUnitUid());
    if (isAce) {
      extraDmgPct += mods.aceBoost;
      extraSpdPct += mods.aceBoost;
    }

    if (unit.frenzyTimer > 0) extraSpdPct += 1.5;

    const atk = AJI.calcAttack(unit.animalId, unit.level, extraDmgPct);
    const spd = Math.max(0.2, def.spd * (1 + extraSpdPct));
    const critChance = (mods.critChance || 0) + (unit.animalId === 'wolf' ? 0.25 : 0);
    return { atk, spd, critChance, focusStep: fStep, aura, isAce };
  }

  /* ==========================================================================
     4. VFX, 배너, 웨이브 & 중앙 보스 스폰
     ========================================================================== */
  function showBanner(text, cls = 'tier2', ms = 1900) {
    const banner = document.getElementById('evo-banner');
    if (!banner) return;
    banner.className = `${cls} show`;
    banner.textContent = text;
    clearTimeout(banner._t);
    banner._t = setTimeout(() => banner.classList.remove('show'), ms);
  }

  function addFloatingText(x, y, text, color = '#fde047', size = 12) {
    state.floatingTexts.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95, vy: -26 });
  }

  function spawnParticles(x, y, color, count = 8, speed = 70) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      state.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 2.6, color,
        life: 0.35 + Math.random() * 0.35, maxLife: 0.7
      });
    }
  }

  function initCentralBoss() {
    const cfg = state.stageCfg;
    const hud = document.getElementById('boss-hud');

    if (!cfg || !cfg.isBoss) {
      state.boss = null;
      if (hud) hud.classList.remove('visible', 'final-boss');
      return;
    }

    const isFinal = Boolean(cfg.isFinalBoss);
    state.boss = {
      name: cfg.bossName,
      isFinalBoss: isFinal,
      hp: cfg.bossHp,
      maxHp: cfg.bossHp,
      defense: cfg.bossDef, // 안 B: 단일 방어력
      jumpInterval: cfg.bossJumpInterval || 15,
      jumpTimer: cfg.bossJumpInterval || 15,
      telegraphTimer: 0,
      jumpAnim: 0,
      introTimer: 0.55,
      auraParticleTimer: 0,
      hitFlash: 0,
      stunSec: cfg.bossStunSec || 1.5,
      dead: false
    };

    if (hud) {
      hud.classList.add('visible');
      hud.classList.toggle('final-boss', isFinal);
    }
    updateBossHUD();
  }

  function triggerBossIntroFX() {
    if (!state.boss || state.boss.dead) return;
    const isFinal = state.boss.isFinalBoss;
    state.shakeTime = isFinal ? 0.45 : 0.32;
    state.shakeMag = isFinal ? 7 : 5;
    state.shockwaves.push({
      x: bossPos.x, y: bossPos.y, r: 12, maxR: Math.max(mapW, mapH) * 0.85,
      color: isFinal ? '192, 132, 252' : '239, 68, 68', life: 0.65, maxLife: 0.65
    });
    if (isFinal) {
      state.shockwaves.push({
        x: bossPos.x, y: bossPos.y, r: 6, maxR: Math.max(mapW, mapH) * 0.62,
        color: '250, 204, 21', life: 0.55, maxLife: 0.55
      });
    }
    spawnParticles(bossPos.x, bossPos.y, isFinal ? '#facc15' : '#ef4444', isFinal ? 26 : 18, 125);
    playSfx('bossSlam');
    showBanner(
      isFinal ? `👑 최종보스 각성 강림! [${state.boss.name}]` : `🔥 중간보스 출현! [${state.boss.name}]`,
      isFinal ? 'tier3' : 'warn',
      2400
    );
  }

  function updateBossHUD() {
    const hud = document.getElementById('boss-hud');
    if (!hud) return;
    if (!state.boss || state.boss.dead) {
      hud.classList.remove('visible', 'final-boss');
      return;
    }
    hud.classList.add('visible');
    hud.classList.toggle('final-boss', state.boss.isFinalBoss);

    const nameEl = document.getElementById('boss-name');
    const skillEl = document.getElementById('boss-skill-tag');
    const fillEl = document.getElementById('boss-hp-fill');
    const textEl = document.getElementById('boss-hp-text');

    if (nameEl) {
      nameEl.textContent = state.boss.isFinalBoss
        ? `👑 [최종] ${state.boss.name}`
        : `🔥 [중간] ${state.boss.name}`;
    }
    if (skillEl) {
      skillEl.textContent = state.boss.telegraphTimer > 0
        ? '⚠️ 점프 임박!'
        : `점프 스턴 ${Math.ceil(state.boss.jumpTimer)}s`;
    }
    const pct = Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100));
    if (fillEl) {
      fillEl.style.width = `${pct}%`;
      fillEl.style.background = state.boss.isFinalBoss
        ? 'linear-gradient(90deg, #7e22ce, #c026d3, #facc15)'
        : 'linear-gradient(90deg, #b91c1c, #ef4444, #f97316)';
    }
    if (textEl) textEl.textContent = `${Math.ceil(state.boss.hp).toLocaleString()} / ${state.boss.maxHp.toLocaleString()}`;
  }

  function startWave(waveNum) {
    if (waveNum > state.maxWaves) return;

    if (waveNum > 1) {
      if (state.rlMods.waveGold > 0) {
        state.gold += state.rlMods.waveGold;
        addFloatingText(mapW * 0.5, mapH * 0.18, `이자 +${state.rlMods.waveGold}G`, '#fde047', 12);
      }
      let deerHeal = 0;
      for (let i = 0; i < 30; i++) {
        const u = state.grid[i];
        if (u && u.animalId === 'deer') {
          deerHeal += 4 + AJI.getTier(u.level) * 4;
        }
      }
      if (deerHeal > 0) {
        const missing = state.ajiMaxHp - state.ajiHp;
        const healAmt = Math.min(missing, deerHeal);
        const shieldAmt = Math.max(0, deerHeal - healAmt);
        state.ajiHp += healAmt;
        state.ajiShield = Math.min(50, state.ajiShield + shieldAmt);
        addFloatingText(ajiPos.x - 10, ajiPos.y - 18, `🦌 회복 +${deerHeal}`, '#f472b6', 11);
      }
    }

    state.wave = waveNum;
    state.waveTimer = WAVE_DURATION;
    state.waveElapsed = 0;

    const diffMult = (state.stageCfg ? state.stageCfg.diffMult : 1.0) * (1 - Math.min(0.45, state.rlMods.enemyHpDown));
    const count = 8 + Math.floor(waveNum * 0.85);
    const baseHp = Math.round(32 * Math.pow(1.22, waveNum - 1) * diffMult);
    const baseDef = Math.max(0, Math.floor((waveNum - 1) * 2.4) - (state.rlMods.enemyDefDown || 0));
    const baseSpeed = 38 + Math.min(28, waveNum * 0.9);
    const goldReward = 2 + Math.floor(waveNum / 6);

    for (let i = 0; i < count; i++) {
      let kind = 'normal';
      if (waveNum >= 3 && i % 5 === 4) kind = 'fast';
      else if (waveNum >= 5 && i % 6 === 5) kind = 'tank';

      const hpMult = kind === 'tank' ? 1.85 : (kind === 'fast' ? 0.72 : 1.0);
      const spdMult = kind === 'fast' ? 1.45 : (kind === 'tank' ? 0.78 : 1.0);
      const defBonus = kind === 'tank' ? 10 : 0;

      state.spawnQueue.push({
        delay: i * 0.68,
        kind,
        hp: Math.max(8, Math.round(baseHp * hpMult)),
        maxHp: Math.max(8, Math.round(baseHp * hpMult)),
        defense: baseDef + defBonus, // 안 B: 단일 방어력
        speed: baseSpeed * spdMult,
        gold: goldReward + (kind === 'tank' ? 2 : 0)
      });
    }

    updateHUD();

    if (waveNum > 1 && (waveNum - 1) % 3 === 0) {
      openRoguelikeModal(waveNum - 1);
    }
  }

  function spawnEnemyFromQueue(spec) {
    const start = getPointOnPath(0);
    state.portalPulse = 1.0;
    state.enemies.push({
      id: uidCounter++,
      kind: spec.kind || 'normal',
      dist: 0, x: start.x, y: start.y,
      hp: spec.hp, maxHp: spec.maxHp,
      defense: spec.defense || 0, // 안 B: 단일 방어력
      speed: spec.speed, gold: spec.gold,
      stunTimer: 0, slowTimer: 0, burnTimer: 0, burnDps: 0,
      armorShred: 0, magicAmp: 0,
      hitFlash: 0, wobble: Math.random() * Math.PI * 2
    });
  }

  function damageTarget(target, rawDmg, element, sourceUnit = null, critChance = 0) {
    if (!target) return;

    const isBoss = Boolean(target === state.boss);
    if (isBoss && (target.dead || target.hp <= 0)) return;
    if (!isBoss && target.hp <= 0) return;

    const mods = state.rlMods;
    const isCrit = critChance > 0 && Math.random() < critChance;
    let dmgIn = rawDmg * (isCrit ? (sourceUnit && sourceUnit.animalId === 'wolf' && AJI.getTier(sourceUnit.level) === 3 ? 2.6 : 2.0) : 1.0);

    // ★ 전투 상성 안 B: 단일 방어력 - 거북이 방깎 적용, 마법은 data.js에서 50% 기본 관통
    const def = Math.max(0, (target.defense || 0) - (!isBoss ? (target.armorShred || 0) : 0));
    let pen = 0;
    if (element === 'Magic') {
      pen = mods.magicPenPct || 0;
      if (!isBoss && target.magicAmp > 0) dmgIn *= (1 + target.magicAmp);
    } else if (element === 'Physical') {
      pen = mods.physPenPct || 0;
    }

    const dmg = Math.max(1, AJI.calcActualDamage(dmgIn, def, element, pen));
    target.hp -= dmg;
    target.hitFlash = 0.12;

    if (isCrit) {
      playSfx('crit');
      const tx = isBoss ? bossPos.x + (Math.random() - 0.5) * 34 : target.x;
      const ty = isBoss ? bossPos.y - 34 : target.y - 14;
      addFloatingText(tx, ty, `💥${Math.round(dmg)}`, '#fde047', 11);
    } else {
      playSfx('hit');
    }

    const dmg = Math.max(1, AJI.calcActualDamage(dmgIn, def, element, pen));
    target.hp -= dmg;
    target.hitFlash = 0.12;

    if (isCrit) {
      const tx = isBoss ? bossPos.x + (Math.random() - 0.5) * 34 : target.x;
      const ty = isBoss ? bossPos.y - 34 : target.y - 14;
      addFloatingText(tx, ty, `💥${Math.round(dmg)}`, '#fde047', 11);
    }

    if (!isBoss && mods.executePct > 0 && target.hp > 0 && target.hp / target.maxHp <= mods.executePct) {
      target.hp = 0;
      addFloatingText(target.x, target.y - 16, '☠️ 처형!', '#f87171', 10);
    }

    if (sourceUnit && sourceUnit.animalId === 'cat') {
      const tier = AJI.getTier(sourceUnit.level);
      const gain = tier === 3 ? 4 : (tier === 2 ? 2 : 1);
      state.gold += gain;
      const tx = isBoss ? bossPos.x : target.x;
      const ty = isBoss ? bossPos.y - 26 : target.y - 12;
      addFloatingText(tx, ty, `+${gain}G`, '#fde047', 10);
      playSfx('coin');
      if (tier === 3 && Math.random() < 0.04) {
        AJI.Save.data.ajiCoin += 1;
        AJI.Save.save();
        addFloatingText(tx, ty - 12, '+1 아지코인!', '#7dd3fc', 10);
      }
    }

    if (!sourceUnit && element === 'TrueDamage' && mods.ajiGoldCh > 0 && Math.random() < mods.ajiGoldCh) {
      state.gold += 1;
      addFloatingText(isBoss ? bossPos.x : target.x, (isBoss ? bossPos.y : target.y) - 10, '+1G', '#fde047', 10);
    }

    if (isBoss) {
      if (target.hp <= 0) {
        target.hp = 0;
        target.dead = true;
        state.shakeTime = 0.55;
        state.shakeMag = 9;
        spawnParticles(bossPos.x, bossPos.y, '#fde047', 36, 160);
        spawnParticles(bossPos.x, bossPos.y, target.isFinalBoss ? '#c084fc' : '#ef4444', 28, 130);
        updateBossHUD();
        triggerEndGame(true);
      }
    } else if (target.hp <= 0) {
      let g = target.gold;
      if (mods.killBonusCh > 0 && Math.random() < mods.killBonusCh) g += 1;
      state.gold += g;
      spawnParticles(target.x, target.y, '#94a3b8', 6, 60);
      addFloatingText(target.x, target.y - 6, `+${g}G`, '#fbbf24', 10);

      if (sourceUnit && sourceUnit.animalId === 'hyena' && AJI.getTier(sourceUnit.level) === 3) {
        sourceUnit.frenzyTimer = 3.0;
      }
    }
  }

  /* ==========================================================================
     5. 로그라이크 동일 등급 3택 모달
     ========================================================================== */
  function getEligibleTraitPool(rarity) {
    const commonPool = AJI.RL_COMMON_TRAITS.filter(t => {
      if (t.rarity !== rarity) return false;
      if (t.type === 'freeSlotUp' && AJI.Slot && AJI.Slot.level >= 10) return false;
      if (t.type === 'freeUnlock' && !state.lockedCells.some(Boolean)) return false;
      if (t.type === 'flexMerge' && state.rlMods.flexMerge) return false;
      if (t.type === 'frostWave' && state.rlMods.frostWave) return false;
      return true;
    });

    const focusPool = AJI.buildFocusTraits(state.deck, state.rlMods.focusLevels)
      .filter(t => t.rarity === rarity);

    return [...focusPool, ...commonPool];
  }

  function roll3ChoicesOfRarity(rarity) {
    const pool = getEligibleTraitPool(rarity);
    const focusOnly = pool.filter(t => t.isFocus);
    const generalOnly = pool.filter(t => !t.isFocus);
    const shuffle = arr => [...arr].sort(() => Math.random() - 0.5);

    const picks = [];
    const sFocus = shuffle(focusOnly);
    const sGen = shuffle(generalOnly);

    if (sFocus.length > 0 && Math.random() < 0.72) {
      picks.push(sFocus.shift());
    }
    const combined = shuffle([...sFocus, ...sGen]);
    while (picks.length < 3 && combined.length > 0) {
      const next = combined.shift();
      if (!picks.some(p => p.id === next.id)) picks.push(next);
    }
    return picks;
  }

  function openRoguelikeModal(clearedWave = state.wave) {
    if (state.gameOver || state.victory) return;
    state.rlOpen = true;
    state.modalPaused = true;
    state.paused = true;

    const rarity = AJI.rollRoguelikeRarity(clearedWave);
    state.rlCurrentRarity = rarity;
    state.rlCurrentChoices = roll3ChoicesOfRarity(rarity);

    const waveTag = document.getElementById('rl-wave-tag');
    if (waveTag) waveTag.textContent = `W${clearedWave} 돌파`;

    renderRoguelikeModal();
    const modal = document.getElementById('roguelike-modal');
    if (modal) modal.classList.add('open');
  }

  function renderRoguelikeModal() {
    const rarity = state.rlCurrentRarity;
    const meta = AJI.RL_RARITY_META[rarity] || AJI.RL_RARITY_META.common;

    const badge = document.getElementById('rl-rarity-badge');
    if (badge) {
      badge.className = `rarity-badge ${rarity}`;
      badge.textContent = `${meta.icon} ${meta.label}`;
    }

    const sub = document.getElementById('rl-subtitle');
    if (sub) sub.textContent = `[${meta.label}] 등급 특성 3개 중 1개를 선택하세요! (보유 ${Math.floor(state.gold)}G)`;

    const listEl = document.getElementById('rl-cards');
    if (listEl) {
      listEl.innerHTML = '';
      state.rlCurrentChoices.forEach((tr, idx) => {
        const btn = document.createElement('button');
        btn.className = `rl-choice-card ${tr.rarity}`;
        const tag = tr.isFocus
          ? `<span class="rl-choice-tag">🎯 집중 육성 ${tr.step}단계</span>`
          : `<span class="rl-choice-tag">${meta.label} 일반</span>`;
        btn.innerHTML = `
          <div class="rl-choice-top">
            <span class="rl-choice-name">${tr.name}</span>
            ${tag}
          </div>
          <div class="rl-choice-desc">${tr.desc}</div>
        `;
        btn.addEventListener('click', () => applyRoguelikeChoice(idx));
        listEl.appendChild(btn);
      });
    }

    const ownedEl = document.getElementById('rl-owned-summary');
    if (ownedEl) {
      const recent = state.rlMods.pickedNames.slice(-5);
      ownedEl.textContent = recent.length
        ? `보유 특성(${state.rlMods.pickedNames.length}개): ${recent.join(' · ')}`
        : '아직 획득한 특성이 없습니다. 원하는 빌드 방향을 골라보세요!';
    }

    const rerollBtn = document.getElementById('btn-rl-reroll');
    if (rerollBtn) {
      rerollBtn.textContent = `🎲 동일 등급(${meta.label}) 리롤 (${RL_REROLL_COST}G)`;
      rerollBtn.disabled = state.gold < RL_REROLL_COST;
    }
  }

  function rerollRoguelike() {
    if (!state.rlOpen || state.gold < RL_REROLL_COST) {
      playSfx('error');
      return;
    }
    state.gold -= RL_REROLL_COST;
    playSfx('click');
    state.rlCurrentChoices = roll3ChoicesOfRarity(state.rlCurrentRarity);
    renderRoguelikeModal();
    updateHUD();
  }

  function applyRoguelikeChoice(index) {
    const tr = state.rlCurrentChoices[index];
    if (!tr) return;

    const m = state.rlMods;
    m.pickedNames.push(tr.name);

    switch (tr.type) {
      case 'focusTree':
        m.focusLevels[tr.animalId] = Math.max(m.focusLevels[tr.animalId] || 0, tr.step);
        if (AJI.Slot) AJI.Slot.focusAnimalId = tr.animalId;
        break;
      case 'spinDiscount': m.spinDiscount += tr.val; break;
      case 'ajiMaxHp':
        state.ajiMaxHp += tr.val;
        state.ajiHp = Math.min(state.ajiMaxHp, state.ajiHp + tr.val);
        break;
      case 'allDmgPct': m.allDmgPct += tr.val; break;
      case 'allSpdPct': m.allSpdPct += tr.val; break;
      case 'allRangeAdd': m.allRangeAdd += tr.val; break;
      case 'waveGold': m.waveGold += tr.val; break;
      case 'killBonusCh': m.killBonusCh += tr.val; break;
      case 'enemySlowPct': m.enemySlowPct = Math.min(0.45, m.enemySlowPct + tr.val); break;
      case 'ajiGoldCh': m.ajiGoldCh += tr.val; break;
      case 'enemyDefDown': m.enemyDefDown += tr.val; break;
      case 'ajiDmgAdd': m.ajiDmgAdd += tr.val; break;
      case 'ajiDmgMult': m.ajiDmgMult *= tr.val; break;
      case 'physPenPct': m.physPenPct += tr.val; break;
      case 'magicPenPct': m.magicPenPct += tr.val; break;
      case 'sellBonusPct': m.sellBonusPct += tr.val; break;
      case 'focusBoost': m.focusBoost += tr.val; break;
      case 'extraTarget': m.extraTarget += tr.val; break;
      case 'critChance': m.critChance += tr.val; break;
      case 'synergyPct': m.synergyPct += tr.val; break;
      case 'enemyHpDown': m.enemyHpDown += tr.val; break;
      case 'flexMerge': m.flexMerge = true; break;
      case 'bingoLvUp': m.bingoLvUp += tr.val; break;
      case 'executePct': m.executePct = Math.max(m.executePct, tr.val); break;
      case 'frostWave': m.frostWave = true; state.frostTimer = 5; break;
      case 'aceBoost': m.aceBoost += tr.val; break;
      case 'freeSlotUp':
        if (AJI.Slot) AJI.Slot.upgrade(true);
        break;
      case 'freeUnlock': {
        const lockedIdx = state.lockedCells.findIndex(Boolean);
        if (lockedIdx >= 0) {
          state.lockedCells[lockedIdx] = false;
          const r = cellRects[lockedIdx];
          if (r) {
            spawnParticles(r.cx, r.cy, '#4ade80', 16, 95);
            addFloatingText(r.cx, r.cy, '🔓 무료 해금!', '#4ade80', 13);
          }
        }
        break;
      }
      case 'cloneBench': {
        const cand = state.bench.find(u => u && u.level >= tr.val && u.level <= tr.val2)
          || state.grid.find(u => u && u.level >= tr.val && u.level <= tr.val2);
        if (cand) spawnToBench(cand.animalId, cand.level);
        else spawnToBench(state.deck[Math.floor(Math.random() * state.deck.length)], tr.val);
        break;
      }
      case 'spawnRandom':
        spawnToBench(state.deck[Math.floor(Math.random() * state.deck.length)], tr.val);
        break;
      case 'forceEvo5': {
        const cands = [];
        for (let i = 0; i < 30; i++) if (state.grid[i] && state.grid[i].level < 5) cands.push(i);
        if (cands.length > 0) {
          const pickIdx = cands[Math.floor(Math.random() * cands.length)];
          const u = state.grid[pickIdx];
          u.level = 5;
          u.popAnim = 1.0;
          const r = cellRects[pickIdx];
          if (r) {
            state.lightPillars.push({ x: r.cx, y: r.cy, width: 42, rgb: '56, 189, 248', life: 0.75, maxLife: 0.75 });
            spawnParticles(r.cx, r.cy, '#38bdf8', 22, 115);
          }
        }
        break;
      }
    }

    const modal = document.getElementById('roguelike-modal');
    if (modal) modal.classList.remove('open');
    state.rlOpen = false;
    state.modalPaused = false;
    setPaused(false);
    playSfx(tr.rarity === 'legendary' ? 'jackpot' : 'upgrade');
    renderBench();
    updateInspector();
    updateHUD();
    showBanner(`✨ 특성 획득: [${tr.name}]`, tr.rarity === 'legendary' ? 'tier3' : 'tier2', 1800);
  }

  /* ==========================================================================
     6. 전투 시뮬레이션 루프
     ========================================================================== */
  function activateAjiBuff(type) {
    if (state.paused || state.gameOver || state.victory) return;
    const b = state.buffs[type];
    if (b.cd > 0) return;
    if (state.gold < b.cost) {
      playSfx('error');
      showBanner(`골드 부족! (${b.cost}G 필요)`, 'warn', 1400);
      return;
    }

    state.gold -= b.cost;
    b.active = b.dur;
    b.cd = b.maxCd;
    state.ajiRecoil = 1.0;
    playSfx('buff');
    const pct = Math.round(((isAtk ? 0.40 : 0.50) + outB) * 100);
    state.shockwaves.push({
      x: ajiPos.x, y: ajiPos.y, r: 12, maxR: Math.max(mapW, mapH) * 1.15,
      color: isAtk ? '239, 68, 68' : '56, 189, 248', life: 0.65, maxLife: 0.65
    });
    spawnParticles(ajiPos.x, ajiPos.y, isAtk ? '#f87171' : '#38bdf8', 16, 110);
    addFloatingText(ajiPos.x - 16, ajiPos.y - 18, isAtk ? `⚔️ 공+${pct}%!` : `⚡ 공속+${pct}%!`, isAtk ? '#fca5a5' : '#7dd3fc', 13);
    updateHUD();
  }

  function updateSimulation(dt) {
    state.time += dt;
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.portalPulse > 0) state.portalPulse = Math.max(0, state.portalPulse - dt * 2.8);

    ['atk', 'spd'].forEach(k => {
      if (state.buffs[k].active > 0) state.buffs[k].active = Math.max(0, state.buffs[k].active - dt);
      if (state.buffs[k].cd > 0) state.buffs[k].cd = Math.max(0, state.buffs[k].cd - dt);
    });

    if (state.rlMods.frostWave) {
      state.frostTimer -= dt;
      if (state.frostTimer <= 0) {
        state.frostTimer = 15;
        state.enemies.forEach(e => { e.stunTimer = Math.max(e.stunTimer, 1.5); });
        state.shockwaves.push({
          x: mapW * 0.5, y: mapH * 0.5, r: 10, maxR: Math.max(mapW, mapH) * 0.9,
          color: '125, 211, 252', life: 0.55, maxLife: 0.55
        });
        addFloatingText(mapW * 0.5, mapH * 0.32, '❄️ 한파 주의보! 전체 기절', '#7dd3fc', 13);
      }
    }

    if (state.wave <= state.maxWaves) {
      state.waveElapsed += dt;
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wave < state.maxWaves) {
          startWave(state.wave + 1);
        } else {
          if (state.boss && !state.boss.dead) {
            triggerEndGame(false, '⏱️ 30웨이브 타임오버! 보스를 제한 시간 내에 처치하지 못했습니다.');
            return;
          } else if (state.enemies.length === 0 && state.spawnQueue.length === 0) {
            triggerEndGame(true);
            return;
          }
        }
      }
    }

    if (state.boss && !state.boss.dead) {
      const b = state.boss;
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.introTimer > 0) b.introTimer = Math.max(0, b.introTimer - dt);
      if (b.jumpAnim > 0) b.jumpAnim = Math.max(0, b.jumpAnim - dt * 2.2);

      b.auraParticleTimer -= dt;
      if (b.auraParticleTimer <= 0) {
        b.auraParticleTimer = b.isFinalBoss ? 0.13 : 0.22;
        const spread = b.isFinalBoss ? 44 : 34;
        const px = bossPos.x + (Math.random() - 0.5) * spread * 2;
        const py = bossPos.y + 14 + (Math.random() - 0.5) * 16;
        const pCol = b.isFinalBoss
          ? (Math.random() < 0.5 ? '#facc15' : '#c084fc')
          : (Math.random() < 0.5 ? '#fb923c' : '#ef4444');
        state.particles.push({
          x: px, y: py,
          vx: (Math.random() - 0.5) * 14,
          vy: -(28 + Math.random() * 34),
          r: b.isFinalBoss ? (2.2 + Math.random() * 2.2) : (1.8 + Math.random() * 1.8),
          color: pCol,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9
        });
      }

      if (b.telegraphTimer > 0) {
        b.telegraphTimer -= dt;
        if (b.telegraphTimer <= 0) {
          b.jumpAnim = 1.0;
          b.jumpTimer = b.jumpInterval;
          state.shakeTime = 0.45;
          state.shakeMag = b.isFinalBoss ? 8 : 6.5;
          state.shockwaves.push({
            x: bossPos.x, y: bossPos.y, r: 16, maxR: Math.max(mapW, mapH) * 0.98,
            color: b.isFinalBoss ? '192, 132, 252' : '239, 68, 68', life: 0.58, maxLife: 0.58
          });
          state.shockwaves.push({
            x: bossPos.x, y: bossPos.y, r: 8, maxR: Math.max(mapW, mapH) * 0.65,
            color: b.isFinalBoss ? '250, 204, 21' : '251, 146, 60', life: 0.45, maxLife: 0.45
          });
          spawnParticles(bossPos.x, bossPos.y, b.isFinalBoss ? '#facc15' : '#ef4444', 24, 135);
          playSfx('bossSlam');
          addFloatingText(bossPos.x, bossPos.y - 44, `💥 보스 점프! 전체 타워 ${b.stunSec}s 스턴!`, '#fca5a5', 12);
          for (let i = 0; i < 30; i++) {
            if (state.grid[i]) state.grid[i].stunTimer = Math.max(state.grid[i].stunTimer, b.stunSec);
          }
        }
      } else {
        b.jumpTimer -= dt;
        if (b.jumpTimer <= 0) {
          b.telegraphTimer = 1.15;
          playSfx('bossWarn');
          showBanner('⚠️ 보스 점프 예고! 곧 충격파가 발생합니다!', 'warn', 1100);
        }
      }
      updateBossHUD();
    }

    for (let i = state.spawnQueue.length - 1; i >= 0; i--) {
      state.spawnQueue[i].delay -= dt;
      if (state.spawnQueue[i].delay <= 0) {
        spawnEnemyFromQueue(state.spawnQueue[i]);
        state.spawnQueue.splice(i, 1);
      }
    }

    const auras = [];
    const synMult = 1 + (state.rlMods.synergyPct || 0);
    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u || u.stunTimer > 0) continue;
      if (u.animalId === 'turtle' || u.animalId === 'otter') {
        const r = cellRects[i];
        if (r) {
          auras.push({
            type: u.animalId, x: r.cx, y: r.cy,
            range: getTowerRangePx(u.animalId, u.level),
            tier: AJI.getTier(u.level)
          });
        }
      }
    }

    const globalSlow = state.rlMods.enemySlowPct || 0;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
      if (e.hitFlash > 0) e.hitFlash -= dt;

      e.armorShred = 0;
      e.magicAmp = 0;
      let auraSlow = 0;
      for (const a of auras) {
        if (Math.hypot(e.x - a.x, e.y - a.y) <= a.range) {
          if (a.type === 'turtle') e.armorShred = Math.max(e.armorShred, (8 + a.tier * 6) * synMult);
          if (a.type === 'otter') {
            e.magicAmp = Math.max(e.magicAmp, (0.15 + a.tier * 0.10) * synMult);
            auraSlow = Math.max(auraSlow, 0.22 * synMult);
          }
        }
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        damageTarget(e, e.burnDps * dt, 'Magic');
        if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
      } else {
        const slowMult = Math.max(0.32, (e.slowTimer > 0 ? 0.58 : 1.0) - auraSlow - globalSlow);
        if (e.slowTimer > 0) e.slowTimer -= dt;
        e.dist += e.speed * slowMult * dt;
        const pt = getPointOnPath(e.dist);
        e.x = pt.x; e.y = pt.y;
      }

      if (e.dist >= totalPathLen - 6) {
        let dmgToAji = e.kind === 'tank' ? 8 : 5;
        if (state.ajiShield > 0) {
          const absorbed = Math.min(state.ajiShield, dmgToAji);
          state.ajiShield -= absorbed;
          dmgToAji -= absorbed;
        }
        state.ajiHp = Math.max(0, state.ajiHp - dmgToAji);
        state.shakeTime = 0.18;
        state.shakeMag = 4;
        spawnParticles(ajiPos.x, ajiPos.y, '#ff7eb6', 10, 80);
        addFloatingText(ajiPos.x - 14, ajiPos.y - 14, `-${dmgToAji} ❤️`, '#f87171', 12);
        state.enemies.splice(i, 1);
        if (state.ajiHp <= 0) triggerEndGame(false);
      }
    }

    state.ajiCooldown -= dt;
    if (state.ajiRecoil > 0) state.ajiRecoil = Math.max(0, state.ajiRecoil - dt * 5);
    if (state.ajiCooldown <= 0) {
      let best = null, bestDist = -1;
      const ajiRange = Math.max(mapW, mapH) * 0.68;
      for (const e of state.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - ajiPos.x, e.y - ajiPos.y) <= ajiRange && e.dist > bestDist) {
          bestDist = e.dist; best = e;
        }
      }
      if (!best && state.boss && !state.boss.dead) best = state.boss;

      if (best) {
        const outB = AJI.getOutgameBonuses();
        const ajiDmg = (14 + state.wave * 2 + outB.ajiDmgBonus + state.rlMods.ajiDmgAdd) * (1 + outB.ajiDmgPct) * state.rlMods.ajiDmgMult;
        state.ajiCooldown = 0.85;
        state.ajiRecoil = 1.0;
        playSfx('jelly');
        state.projectiles.push({
          type: 'jelly', x: ajiPos.x, y: ajiPos.y - 12,
          target: best, isBossTarget: best === state.boss,
          speed: 340, dmg: ajiDmg, element: 'TrueDamage', color: '#ff7eb6', critChance: state.rlMods.critChance
        });
      }
    }

    const rangeUnit = getRangeUnitPx();
    const extraT = state.rlMods.extraTarget || 0;

    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u) continue;
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 5);
      if (u.popAnim > 0) u.popAnim = Math.max(0, u.popAnim - dt * 3.2);
      if (u.frenzyTimer > 0) u.frenzyTimer = Math.max(0, u.frenzyTimer - dt);
      if (u.stunTimer > 0) {
        u.stunTimer = Math.max(0, u.stunTimer - dt);
        continue;
      }

      const tier = AJI.getTier(u.level);
      const stats = getUnitCombatStats(u, i);
      if (stats.atk <= 0) continue;

      u.cooldown -= dt;
      if (u.cooldown > 0) continue;

      const rect = cellRects[i];
      if (!rect) continue;
      const rangePx = getTowerRangePx(u.animalId, u.level);

      const inRange = state.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - rect.cx, e.y - rect.cy) <= rangePx);
      const bossHitRadius = state.boss && state.boss.isFinalBoss ? 50 : 44;
      const bossInRange = state.boss && !state.boss.dead && Math.hypot(bossPos.x - rect.cx, bossPos.y - rect.cy) <= rangePx + bossHitRadius;
      if (inRange.length === 0 && !bossInRange) continue;

      if (u.animalId === 'hyena') inRange.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
      else inRange.sort((a, b) => b.dist - a.dist);

      const targets = [...inRange];
      if (bossInRange) {
        if (u.animalId === 'wolf') targets.unshift(state.boss);
        else targets.push(state.boss);
      }

      const dmg = stats.atk;
      u.cooldown = 1 / stats.spd;
      u.recoil = 1.0;

      const pushProj = (type, tgt, speed, pDmg, elem, color, extra = {}) => {
        state.projectiles.push(Object.assign({
          type, x: rect.cx, y: rect.cy,
          target: tgt, isBossTarget: tgt === state.boss,
          speed, dmg: pDmg, element: elem, color,
          sourceUnit: u, critChance: stats.critChance
        }, extra));
      };

      if (u.animalId === 'bear' || u.animalId === 'lion') {
        const stunChance = tier === 3 ? 0.25 : (tier === 2 ? 0.20 : 0.10);
        state.shockwaves.push({
          x: rect.cx, y: rect.cy, r: 8, maxR: rangePx,
          color: tier === 3 ? '253, 224, 71' : '245, 158, 11', life: 0.22, maxLife: 0.22
        });
        spawnParticles(rect.cx, rect.cy, '#fbbf24', 8, 65);
        for (const t of targets) {
          damageTarget(t, dmg, 'Physical', u, stats.critChance);
          if (t !== state.boss && Math.random() < stunChance) t.stunTimer = Math.max(t.stunTimer, 0.8);
        }
      } else if (u.animalId === 'rabbit') {
        const shots = (tier === 3 ? 3 : (tier === 2 ? 2 : 1)) + extraT;
        for (let s = 0; s < shots; s++) {
          pushProj('arrow', targets[s % targets.length], 380, dmg * (shots > 1 ? 0.68 : 1), 'Physical', '#f472b6');
        }
      } else if (u.animalId === 'fox') {
        const maxT = (tier === 3 ? 5 : (tier === 2 ? 3 : 2)) + extraT;
        for (const tgt of targets.slice(0, maxT)) {
          pushProj('fire', tgt, 290, dmg, 'Magic', '#fb923c', { burnDps: dmg * 0.35 });
        }
      } else if (u.animalId === 'snake') {
        const first = targets[0];
        const hx = first === state.boss ? bossPos.x : first.x;
        const hy = first === state.boss ? bossPos.y : first.y;
        state.hazards.push({
          type: 'poison', x: hx, y: hy,
          radius: rangeUnit * (tier === 3 ? 1.55 : 0.95) * (1 + state.rlMods.synergyPct * 0.5),
          life: 2.2, tick: 0, dmg: dmg * 0.55,
          root: tier === 3, sourceUnit: u, critChance: stats.critChance
        });
      } else if (u.animalId === 'cat' || u.animalId === 'wolf' || u.animalId === 'hyena' || u.animalId === 'cheetah') {
        const cnt = 1 + extraT;
        for (let s = 0; s < Math.min(cnt, targets.length); s++) {
          const col = u.animalId === 'cat' ? '#fde047' : (u.animalId === 'wolf' ? '#cbd5e1' : '#f59e0b');
          pushProj(u.animalId === 'cat' ? 'coin' : 'slash', targets[s], 350, dmg, 'Physical', col);
        }
      } else if (u.animalId === 'hedgehog') {
        const first = targets[0];
        const hx = first === state.boss ? bossPos.x : first.x;
        const hy = first === state.boss ? bossPos.y : first.y;
        state.hazards.push({
          type: 'spikes', x: hx, y: hy,
          radius: rangeUnit * 0.92, life: 2.6, tick: 0, dmg: dmg * 0.52,
          explode: tier === 3, explodeDmg: dmg * 1.6, sourceUnit: u, critChance: stats.critChance
        });
      } else if (u.animalId === 'eagle') {
        const maxT = (tier === 3 ? 8 : (tier === 2 ? 4 : 2)) + extraT;
        const picked = [...targets].sort(() => Math.random() - 0.5).slice(0, maxT);
        for (const tgt of picked) {
          pushProj('wind', tgt, 340, dmg, 'Magic', '#7dd3fc', { knockback: 14 });
        }
      } else if (u.animalId === 'monkey' || u.animalId === 'turtle' || u.animalId === 'otter') {
        const elem = u.animalId === 'turtle' ? 'Physical' : 'Magic';
        const col = u.animalId === 'monkey' ? '#f59e0b' : (u.animalId === 'turtle' ? '#2dd4bf' : '#38bdf8');
        pushProj('orb', targets[0], 300, dmg, elem, col, { splashRadius: rangeUnit * 1.15 });
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (!p.target || (p.isBossTarget ? p.target.dead : p.target.hp <= 0)) {
        state.projectiles.splice(i, 1); continue;
      }
      const tx = p.isBossTarget ? bossPos.x : p.target.x;
      const ty = p.isBossTarget ? bossPos.y : p.target.y;
      const dx = tx - p.x, dy = ty - p.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= p.speed * dt + 8) {
        if (p.splashRadius) {
          spawnParticles(tx, ty, p.color, 10, 75);
          state.enemies.forEach(e => {
            if (e.hp > 0 && Math.hypot(e.x - tx, e.y - ty) <= p.splashRadius) {
              damageTarget(e, p.dmg, p.element, p.sourceUnit, p.critChance);
            }
          });
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - tx, bossPos.y - ty) <= p.splashRadius + 42) {
            damageTarget(state.boss, p.dmg, p.element, p.sourceUnit, p.critChance);
          }
        } else {
          damageTarget(p.target, p.dmg, p.element, p.sourceUnit, p.critChance);
        }
        if (!p.isBossTarget) {
          if (p.burnDps) { p.target.burnTimer = 2.5; p.target.burnDps = Math.max(p.target.burnDps, p.burnDps); }
          if (p.knockback) p.target.dist = Math.max(0, p.target.dist - p.knockback);
        }
        spawnParticles(tx, ty, p.color, p.type === 'jelly' ? 8 : 4, 55);
        state.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * p.speed * dt;
        p.y += (dy / dist) * p.speed * dt;
      }
    }

    for (let i = state.hazards.length - 1; i >= 0; i--) {
      const h = state.hazards[i];
      h.life -= dt; h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.5;
        for (const e of state.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= h.radius) {
            damageTarget(e, h.dmg, h.type === 'poison' ? 'Magic' : 'Physical', h.sourceUnit, h.critChance);
            if (h.type === 'spikes') e.slowTimer = Math.max(e.slowTimer, 0.7);
            if (h.root) e.stunTimer = Math.max(e.stunTimer, 0.5);
          }
        }
        if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius + 42) {
          damageTarget(state.boss, h.dmg, h.type === 'poison' ? 'Magic' : 'Physical', h.sourceUnit, h.critChance);
        }
      }
      if (h.life <= 0) {
        if (h.explode) {
          spawnParticles(h.x, h.y, '#818cf8', 14, 95);
          state.enemies.forEach(e => {
            if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= h.radius * 1.4) {
              damageTarget(e, h.explodeDmg, 'Physical', h.sourceUnit, h.critChance);
            }
          });
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius * 1.4 + 42) {
            damageTarget(state.boss, h.explodeDmg, 'Physical', h.sourceUnit, h.critChance);
          }
        }
        state.hazards.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.lightPillars.length - 1; i >= 0; i--) {
      state.lightPillars[i].life -= dt;
      if (state.lightPillars[i].life <= 0) state.lightPillars.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt; ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  /* ==========================================================================
     7. 보스 전용 바닥 마법진 & 각성 번개 이펙트 렌더 헬퍼
     ========================================================================== */
  function drawBossGroundAura(b, bossSize) {
    const isFinal = b.isFinalBoss;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * (isFinal ? 5.2 : 3.6));
    const rx = bossSize * (isFinal ? 0.72 : 0.62);
    const ry = bossSize * (isFinal ? 0.34 : 0.28);

    ctx.save();
    ctx.translate(bossPos.x, bossPos.y + 18);

    const glowR = rx * (1.15 + pulse * 0.14);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, glowR);
    if (isFinal) {
      grad.addColorStop(0, `rgba(250, 204, 21, ${0.42 + pulse * 0.2})`);
      grad.addColorStop(0.5, `rgba(168, 85, 247, ${0.34 + pulse * 0.18})`);
      grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    } else {
      grad.addColorStop(0, `rgba(251, 146, 60, ${0.38 + pulse * 0.18})`);
      grad.addColorStop(0.55, `rgba(220, 38, 38, ${0.28 + pulse * 0.16})`);
      grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    }
    ctx.save();
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(state.time * (isFinal ? 1.15 : 0.7));
    ctx.strokeStyle = isFinal ? 'rgba(250, 204, 21, 0.85)' : 'rgba(248, 113, 113, 0.78)';
    ctx.lineWidth = isFinal ? 3.2 : 2.5;
    ctx.setLineDash(isFinal ? [10, 6] : [8, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const marks = isFinal ? 8 : 4;
    ctx.fillStyle = isFinal ? '#fef08a' : '#fca5a5';
    for (let m = 0; m < marks; m++) {
      const a = (Math.PI * 2 * m) / marks;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rx * 0.88, Math.sin(a) * rx * 0.88, isFinal ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (isFinal) {
      ctx.save();
      ctx.rotate(-state.time * 1.65);
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.6;
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const ang = (Math.PI * 2 * k) / 3 + t * Math.PI;
          const px = Math.cos(ang) * rx * 0.60;
          const py = Math.sin(ang) * rx * 0.60;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawBossForegroundFX(b, bossSize, centerY) {
    const isFinal = b.isFinalBoss;

    if (isFinal) {
      const boltTick = Math.floor(state.time * 12);
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const seed = (boltTick * 17 + i * 31) % 360;
        const ang1 = (seed * Math.PI) / 180;
        const ang2 = ang1 + 0.9 + ((seed % 7) * 0.08);
        const r1 = bossSize * 0.44;
        const r2 = bossSize * 0.48;
        const x1 = bossPos.x + Math.cos(ang1) * r1;
        const y1 = centerY + Math.sin(ang1) * r1 * 0.78;
        const x2 = bossPos.x + Math.cos(ang2) * r2;
        const y2 = centerY + Math.sin(ang2) * r2 * 0.78;
        const mx = (x1 + x2) * 0.5 + Math.cos(seed) * 10;
        const my = (y1 + y2) * 0.5 + Math.sin(seed) * 10;

        ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(216, 180, 254, 0.92)';
        ctx.lineWidth = 2.0;
        ctx.shadowColor = i % 2 === 0 ? '#facc15' : '#a855f7';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    const badgeText = isFinal ? '👑 각성 BOSS' : '🔥 BOSS';
    const badgeY = centerY - bossSize * 0.52;
    ctx.font = '900 10px sans-serif';
    const tw = ctx.measureText(badgeText).width + 12;
    ctx.fillStyle = isFinal ? 'rgba(88, 28, 135, 0.9)' : 'rgba(127, 29, 29, 0.9)';
    ctx.strokeStyle = isFinal ? '#fde047' : '#fca5a5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bossPos.x - tw / 2, badgeY - 12, tw, 15, 99);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFinal ? '#fef08a' : '#fecaca';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, bossPos.x, badgeY - 1);
    ctx.restore();
  }

  /* ==========================================================================
     8. HD 캔버스 렌더링 (★ 전장 30칸 타워에 3파츠 실시간 착용 합성!)
     ========================================================================== */
  function canUnitsMerge(u1, u2) {
    if (!u1 || !u2 || u1.animalId !== u2.animalId) return false;
    if (u1.level >= 10 || u2.level >= 10) return false;
    if (u1.level === u2.level) return true;
    if (state.rlMods.flexMerge && Math.abs(u1.level - u2.level) === 1) return true;
    return false;
  }

  function renderBattleCanvas() {
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (state.shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 2 * state.shakeMag, (Math.random() - 0.5) * 2 * state.shakeMag);
    }

    // 1. 전투 배경
    const bgImg = AJI.Assets.getBg(state.chapter);
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, mapW, mapH);
    } else {
      const cols = (state.stageCfg && state.stageCfg.bgColors) || ['#2d5236', '#1d3626'];
      const bgGrad = ctx.createLinearGradient(0, 0, 0, mapH);
      bgGrad.addColorStop(0, cols[0]);
      bgGrad.addColorStop(1, cols[1]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, mapW, mapH);
    }

    // 2. 'ㄹ'자 돌길
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pathPoints.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = '#785a28';
    ctx.lineWidth = Math.max(15, mapW * 0.052);
    ctx.stroke();
    ctx.strokeStyle = '#c2b299';
    ctx.lineWidth = Math.max(11, mapW * 0.038);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(120, 90, 40, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 3. 좌측 상단 몬스터 입구 포털 아치
    if (pathPoints.length > 0) {
      AJI.Sprites.drawMonsterPortalGate(ctx, pathPoints[0].x, pathPoints[0].y, state.time, state.portalPulse);
    }

    // 4. 30칸 듀얼 그리드 & 잠금 칸
    const selUnit = getSelectedUnit();
    const unlockCost = getCellUnlockCost();
    const tileImg = AJI.Assets.getTile();

    for (let i = 0; i < 30; i++) {
      const r = cellRects[i];
      if (!r) continue;
      const pad = 2;
      const u = state.grid[i];

      if (state.lockedCells[i]) {
        const isDragHover = dragState.active && dragState.hoverZone === 'grid' && dragState.hoverIndex === i;
        ctx.save();
        ctx.fillStyle = isDragHover ? 'rgba(153, 27, 27, 0.78)' : 'rgba(15, 18, 28, 0.84)';
        ctx.strokeStyle = isDragHover ? '#f87171' : '#b45309';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 6);
        ctx.fill(); ctx.stroke();

        ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(r.x + 5, r.y + 5); ctx.lineTo(r.x + r.w - 5, r.y + r.h - 5);
        ctx.moveTo(r.x + r.w - 5, r.y + 5); ctx.lineTo(r.x + 5, r.y + r.h - 5);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.fillText('🔒', r.cx, r.cy - 1);
        ctx.font = '900 8.5px sans-serif';
        ctx.fillStyle = state.gold >= unlockCost ? '#4ade80' : '#fca5a5';
        ctx.fillText(`${unlockCost}G`, r.cx, r.cy + 10);
        ctx.restore();
        continue;
      }

      if (tileImg) {
        const t = tileImg._trim || { sx: 0, sy: 0, sw: tileImg.naturalWidth, sh: tileImg.naturalHeight };
        ctx.drawImage(tileImg, t.sx, t.sy, t.sw, t.sh, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
      } else {
        ctx.fillStyle = 'rgba(26, 36, 52, 0.65)';
        ctx.strokeStyle = 'rgba(245, 214, 138, 0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 6);
        ctx.fill(); ctx.stroke();
      }

      const isSelected = state.selected && state.selected.zone === 'grid' && state.selected.index === i;
      const isMergePartner = selUnit && u && !isSelected && canUnitsMerge(selUnit, u);

      if (isSelected) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
        ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
      } else if (isMergePartner) {
        const pulse = 0.55 + 0.45 * Math.sin(state.time * 8);
        ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`; ctx.lineWidth = 2.6;
        ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
      }

      if (dragState.active && dragState.hoverZone === 'grid' && dragState.hoverIndex === i) {
        const canMerge = u && dragState.unit && canUnitsMerge(dragState.unit, u)
          && !(dragState.sourceZone === 'grid' && dragState.sourceIndex === i);
        ctx.fillStyle = canMerge ? 'rgba(250, 204, 21, 0.36)' : 'rgba(74, 222, 128, 0.28)';
        ctx.fillRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        ctx.strokeStyle = canMerge ? '#fde047' : '#4ade80'; ctx.lineWidth = 2.2;
        ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        if (canMerge) {
          ctx.save();
          ctx.fillStyle = '#fde047'; ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 2.5;
          ctx.strokeText('합성!', r.cx, r.y + 11); ctx.fillText('합성!', r.cx, r.y + 11);
          ctx.restore();
        }
      }
    }

    // 4.5 보스 바닥 마법진
    const bossSize = state.boss && !state.boss.dead
      ? (state.boss.isFinalBoss
          ? Math.max(98, getCellUnitSize() * 2.95)
          : Math.max(88, getCellUnitSize() * 2.65))
      : 0;
    if (state.boss && !state.boss.dead) {
      drawBossGroundAura(state.boss, bossSize);
    }

    // 사거리 원 미리보기
    if (dragState.active && dragState.unit && dragState.hoverZone === 'grid' && dragState.hoverIndex >= 0 && !state.lockedCells[dragState.hoverIndex]) {
      const r = cellRects[dragState.hoverIndex];
      const rangePx = getTowerRangePx(dragState.unit.animalId, dragState.unit.level);
      ctx.save();
      ctx.beginPath(); ctx.arc(r.cx, r.cy, rangePx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.14)'; ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.78)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.stroke();
      ctx.restore();
    } else if (state.selected && state.selected.zone === 'grid' && state.grid[state.selected.index]) {
      const u = state.grid[state.selected.index];
      const r = cellRects[state.selected.index];
      const rangePx = getTowerRangePx(u.animalId, u.level);
      ctx.save();
      ctx.beginPath(); ctx.arc(r.cx, r.cy, rangePx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.13)'; ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.stroke();
      ctx.restore();
    }

    // 5. 장판
    for (const h of state.hazards) {
      ctx.save();
      ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = h.type === 'poison' ? 'rgba(34, 197, 94, 0.28)' : 'rgba(99, 102, 241, 0.28)'; ctx.fill();
      ctx.strokeStyle = h.type === 'poison' ? 'rgba(134, 239, 172, 0.7)' : 'rgba(165, 180, 252, 0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }

    // 6. 그리드 동물 타워 (★ 장착된 3파츠 코스튬 실시간 레이어 합성!)
    const cellW = cellRects.length ? cellRects[0].w : 52;
    const cellH = cellRects.length ? cellRects[0].h : 34;
    const baseUnitBox = Math.min(cellW * 0.88, cellH * 1.18);
    const hasAtkBuff = state.buffs.atk.active > 0;
    const hasSpdBuff = state.buffs.spd.active > 0;

    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u) continue;
      if (dragState.active && dragState.sourceZone === 'grid' && dragState.sourceIndex === i) continue;
      const r = cellRects[i];
      if (!r) continue;

      const tier = AJI.getTier(u.level);
      const tierScale = tier === 3 ? 1.08 : (tier === 2 ? 1.04 : 1.0);
      const drawBox = baseUnitBox * tierScale;
      const bob = u.stunTimer > 0 ? 0 : Math.sin(state.time * (hasSpdBuff ? 8.5 : 5) + u.bobOffset);
      const scaleX = 1 - bob * 0.04 + u.popAnim * 0.24;
      const scaleY = 1 + bob * 0.05 + u.recoil * 0.16 + u.popAnim * 0.24;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.beginPath();
      ctx.ellipse(r.cx, r.y + r.h * 0.90, drawBox * 0.34, drawBox * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (hasAtkBuff || hasSpdBuff) {
        ctx.save();
        const rp = 0.55 + 0.35 * Math.sin(state.time * 10 + i);
        if (hasAtkBuff) {
          ctx.strokeStyle = `rgba(248, 113, 113, ${rp})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(r.cx, r.y + r.h * 0.88, drawBox * 0.38, drawBox * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (hasSpdBuff) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${rp})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(r.cx, r.y + r.h * 0.88, drawBox * 0.46, drawBox * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(r.cx, r.y + r.h * 0.94);
      ctx.scale(scaleX, scaleY);
      if (u.stunTimer > 0) ctx.globalAlpha = 0.65;

      // ★ 등(back) → 동물 본체 → 얼굴(face) → 머리(head) 순서로 실시간 합성!
      if (AJI.Sprites && typeof AJI.Sprites.drawAnimalWithParts === 'function') {
        AJI.Sprites.drawAnimalWithParts(ctx, u.animalId, tier, -drawBox / 2, -drawBox, drawBox, drawBox, true, true);
      } else {
        const img = AJI.Assets.getAnimal(u.animalId, tier);
        if (img) AJI.Sprites.drawImageFit(ctx, img, -drawBox / 2, -drawBox, drawBox, drawBox, true);
        else AJI.Sprites.drawDefaultAnimal(ctx, u.animalId, tier, drawBox * 0.88);
      }
      ctx.restore();

      if (u.stunTimer > 0) {
        ctx.save();
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💫', r.cx, r.y + 6);
        ctx.restore();
      }

      ctx.save();
      const bx = r.x + r.w - 2, by = r.y + r.h - 2;
      ctx.font = 'bold 8.5px sans-serif';
      const label = `Lv.${u.level}`;
      const tw = ctx.measureText(label).width + 5;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
      ctx.beginPath(); ctx.roundRect(bx - tw, by - 10.5, tw, 10.5, 3); ctx.fill();
      ctx.fillStyle = tier === 3 ? '#fde047' : (tier === 2 ? '#7dd3fc' : '#ffffff');
      ctx.textAlign = 'right';
      ctx.fillText(label, bx - 2, by - 2);
      ctx.restore();
    }

    // 7. 중앙 고정 보스 본체 & 전경 이펙트
    if (state.boss && !state.boss.dead) {
      const b = state.boss;
      const isFinal = b.isFinalBoss;

      if (b.telegraphTimer > 0) {
        const prog = 1 - b.telegraphTimer / 1.15;
        ctx.save();
        ctx.beginPath(); ctx.arc(bossPos.x, bossPos.y, 34 + prog * 46, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.20 + prog * 0.28})`; ctx.fill();
        ctx.strokeStyle = isFinal ? '#fde047' : '#ef4444'; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath(); ctx.ellipse(bossPos.x, bossPos.y + 20, bossSize * 0.44, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const introDropY = b.introTimer > 0 ? Math.pow(b.introTimer / 0.55, 2) * 75 : 0;
      const jumpOffsetY = (b.jumpAnim > 0 ? Math.sin(b.jumpAnim * Math.PI) * 44 : Math.sin(state.time * 3.2) * 3.5) + introDropY;
      const breath = 1 + Math.sin(state.time * (isFinal ? 4.8 : 3.4)) * 0.035;
      const bossImg = AJI.Assets.getBoss(state.chapter);
      const baseFootY = bossPos.y + 20 - jumpOffsetY;

      ctx.save();
      ctx.translate(bossPos.x, baseFootY);
      ctx.scale(2 - breath, breath);
      ctx.shadowColor = isFinal ? 'rgba(192, 132, 252, 0.9)' : 'rgba(239, 68, 68, 0.85)';
      ctx.shadowBlur = isFinal ? 18 : 12;

      if (bossImg) {
        if (b.hitFlash > 0) ctx.filter = 'brightness(1.75)';
        AJI.Sprites.drawImageFit(ctx, bossImg, -bossSize / 2, -bossSize * 0.94, bossSize, bossSize, true);
        ctx.filter = 'none';
      } else {
        AJI.Sprites.drawDefaultBoss(ctx, bossSize, state.time, b.hitFlash);
      }
      ctx.restore();

      drawBossForegroundFX(b, bossSize, baseFootY - bossSize * 0.48);
    }

    // 8. 우측 하단 아지 본체
    const ajiSize = Math.max(56, getCellUnitSize() * 1.82);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(ajiPos.x - 2, ajiPos.y + 11, ajiSize * 0.34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    const ajiBob = Math.sin(state.time * 4.5) * 0.04;
    ctx.translate(ajiPos.x - 2, ajiPos.y + 13);
    ctx.scale(1 - ajiBob, 1 + ajiBob + state.ajiRecoil * 0.14);
    const ajiImg = AJI.Assets.getAji();
    if (ajiImg) {
      AJI.Sprites.drawImageFit(ctx, ajiImg, -ajiSize / 2, -ajiSize, ajiSize, ajiSize, true);
    } else {
      AJI.Sprites.drawDefaultAji(ctx, ajiSize * 0.88);
    }
    ctx.restore();

    ctx.save();
    const hpW = 42, hpH = 5;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(ajiPos.x - 2 - hpW / 2, ajiPos.y + 14, hpW, hpH);
    ctx.fillStyle = '#ff7eb6';
    ctx.fillRect(ajiPos.x - 2 - hpW / 2, ajiPos.y + 14, hpW * (state.ajiHp / state.ajiMaxHp), hpH);
    if (state.ajiShield > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ajiPos.x - 2 - hpW / 2, ajiPos.y + 14, hpW * Math.min(1, state.ajiShield / 50), 2);
    }
    ctx.restore();

    // 9. 적군 렌더링
    for (const e of state.enemies) {
      ctx.save();
      const hop = Math.abs(Math.sin(state.time * 8 + e.wobble)) * 3;
      ctx.translate(e.x, e.y - hop);

      const mobImg = AJI.Assets.getCommon(`mob_${e.kind}`) || AJI.Assets.getCommon('mob_normal');
      const sz = e.kind === 'tank' ? 32 : (e.kind === 'fast' ? 24 : 28);
      if (mobImg) {
        if (e.hitFlash > 0) ctx.filter = 'brightness(1.8)';
        AJI.Sprites.drawImageFit(ctx, mobImg, -sz / 2, -sz * 0.78, sz, sz, true);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : (e.stunTimer > 0 ? '#93c5fd' : (e.kind === 'tank' ? '#334155' : (e.kind === 'fast' ? '#7c3aed' : '#475569')));
        ctx.strokeStyle = e.burnTimer > 0 ? '#fb923c' : '#0f172a';
        ctx.lineWidth = 1.8;
        const half = e.kind === 'tank' ? 10 : 8;
        ctx.beginPath(); ctx.roundRect(-half, -half - 1, half * 2, half * 2, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-4, -4, 8, 3);
      }

      const bw = 18;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-bw / 2, -18, bw, 3);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-bw / 2, -18, bw * Math.max(0, e.hp / e.maxHp), 3);
      ctx.restore();
    }

    // 10. 투사체 & VFX
    for (const p of state.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.type === 'jelly') {
        ctx.fillStyle = '#ff7eb6';
        ctx.beginPath(); ctx.arc(0, 1, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-4, -3, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(4, -3, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(0, 0, p.splashRadius ? 5.5 : 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    for (const sw of state.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${sw.color}, ${alpha * 0.85})`;
      ctx.lineWidth = 3.5 * alpha + 1; ctx.stroke();
      ctx.restore();
    }

    for (const lp of state.lightPillars) {
      const alpha = lp.life / lp.maxLife;
      ctx.save();
      const grad = ctx.createLinearGradient(lp.x, 0, lp.x, mapH);
      grad.addColorStop(0, `rgba(${lp.rgb}, 0)`);
      grad.addColorStop(0.5, `rgba(${lp.rgb}, ${alpha * 0.75})`);
      grad.addColorStop(1, `rgba(${lp.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(lp.x - lp.width * alpha / 2, 0, lp.width * alpha, mapH);
      ctx.beginPath(); ctx.arc(lp.x, lp.y, (1 - alpha) * 65 + 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${lp.rgb}, ${alpha})`; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `900 ${ft.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ==========================================================================
     9. 영구 DOM 2x4 대기실, 머지/진화, 간소화 인스펙터 바 & 탭 상세 팝업
     ========================================================================== */
  function getSelectedUnit() {
    if (!state.selected) return null;
    return state.selected.zone === 'grid' ? state.grid[state.selected.index] : state.bench[state.selected.index];
  }

  function performMerge(srcZone, srcIdx, dstZone, dstIdx) {
    const srcArr = srcZone === 'grid' ? state.grid : state.bench;
    const dstArr = dstZone === 'grid' ? state.grid : state.bench;
    const u1 = srcArr[srcIdx];
    const u2 = dstArr[dstIdx];
    if (!canUnitsMerge(u1, u2)) return false;

    const baseLevel = Math.max(u1.level, u2.level);
    const newLevel = Math.min(10, baseLevel + 1);
    const oldTier = AJI.getTier(baseLevel);
    const newTier = AJI.getTier(newLevel);

    srcArr[srcIdx] = null;
    u2.level = newLevel;
    u2.popAnim = 1.0;

    let vx = mapW / 2, vy = mapH * 0.85;
    if (dstZone === 'grid' && cellRects[dstIdx]) {
      vx = cellRects[dstIdx].cx;
      vy = cellRects[dstIdx].cy;
    }

    if (newTier > oldTier) {
      state.lightPillars.push({
        x: vx, y: vy, width: newTier === 3 ? 52 : 38,
        rgb: newTier === 3 ? '253, 224, 71' : '56, 189, 248', life: 0.75, maxLife: 0.75
      });
      state.shakeTime = 0.28;
      state.shakeMag = newTier === 3 ? 6 : 4;
      spawnParticles(vx, vy, newTier === 3 ? '#fde047' : '#38bdf8', 22, 120);
      playSfx(newTier === 3 ? 'evo3' : 'evo2');
      const evoName = AJI.ANIMALS[u2.animalId].names[newTier - 1];
      showBanner(
        newTier === 3 ? `👑 3단계 최종 진화! [${evoName}] 👑` : `✨ 2단계 진화! [${evoName}] ✨`,
        newTier === 3 ? 'tier3' : 'tier2',
        2100
      );
    } else {
      spawnParticles(vx, vy, '#fbbf24', 10, 75);
      playSfx('merge');
      addFloatingText(vx, vy - 12, `Lv.${newLevel} UP!`, '#fde047', 12);
    }

    state.selected = { zone: dstZone, index: dstIdx };
    renderBench();
    updateInspector();
    return true;
  }

  function initBenchDOM() {
    const gridEl = document.getElementById('bench-grid');
    if (!gridEl) return;
    gridEl.innerHTML = '';
    benchSlotEls.length = 0;

    for (let i = 0; i < 8; i++) {
      const slot = document.createElement('div');
      slot.className = 'bench-slot';
      slot.dataset.benchIndex = i;

      const vis = document.createElement('div');
      vis.className = 'bench-unit-visual';

      const badge = document.createElement('span');
      badge.className = 'lv-badge';
      badge.style.display = 'none';

      const mergeTag = document.createElement('span');
      mergeTag.className = 'bench-merge-tag';
      mergeTag.textContent = '합성!';

      slot.appendChild(vis);
      slot.appendChild(badge);
      slot.appendChild(mergeTag);
      slot.addEventListener('pointerdown', (ev) => onSlotPointerDown(ev, 'bench', i));

      gridEl.appendChild(slot);
      benchSlotEls.push({ slot, vis, badge, sig: '' });
    }
  }

  function renderBench() {
    if (benchSlotEls.length !== 8) initBenchDOM();
    const selUnit = getSelectedUnit();
    let count = 0;

    for (let i = 0; i < 8; i++) {
      const u = state.bench[i];
      if (u) count++;
      const entry = benchSlotEls[i];
      if (!entry) continue;
      const { slot, vis, badge } = entry;

      const isSelected = state.selected && state.selected.zone === 'bench' && state.selected.index === i;
      const isMergeHint = Boolean(selUnit && u && !isSelected && canUnitsMerge(selUnit, u));
      const isDragSource = dragState.active && dragState.sourceZone === 'bench' && dragState.sourceIndex === i;

      slot.classList.toggle('selected', isSelected);
      slot.classList.toggle('merge-hint', isMergeHint);
      slot.classList.toggle('drag-source', isDragSource);

      const nextSig = u ? `${u.uid}_${u.level}_${AJI.Assets.version}` : 'empty';
      if (entry.sig !== nextSig) {
        entry.sig = nextSig;
        vis.innerHTML = '';
        if (u) {
          const tier = AJI.getTier(u.level);
          // ★ 대기실 동물도 장착한 3파츠 코스튬을 실시간 착용!
          vis.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 64, true));
          badge.className = 'lv-badge' + (tier === 3 ? ' t3' : (tier === 2 ? ' t2' : ''));
          badge.textContent = `Lv.${u.level}`;
          badge.style.display = 'block';
        } else {
          badge.style.display = 'none';
        }
      }
    }

    const cntEl = document.getElementById('bench-count');
    if (cntEl) cntEl.textContent = `(${count}/8)`;
    if (AJI.Slot && typeof AJI.Slot.updateUI === 'function') AJI.Slot.updateUI();
  }

  function spawnToBench(animalId, level = 1) {
    const emptyIdx = state.bench.findIndex(s => s === null);
    if (emptyIdx < 0) return false;
    state.bench[emptyIdx] = makeUnit(animalId, level);
    renderBench();
    return true;
  }

  function sellSelectedUnit() {
    const u = getSelectedUnit();
    if (!u || !state.selected) return;
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    if (state.selected.zone === 'grid') state.grid[state.selected.index] = null;
    else state.bench[state.selected.index] = null;
    state.gold += sellGold;
    playSfx('coin');
    state.selected = null;
    closeUnitDetailModal();
    renderBench();
    updateInspector();
    updateHUD();
  }

  /* ---- 인게임 타워 상세 정보 팝업 (3파츠 착용 모습 & 착용 파츠 목록 표시) ---- */
  function ensureUnitDetailModalDOM() {
    let modal = document.getElementById('unit-detail-modal');
    if (modal) return modal;
    const shell = document.getElementById('game-shell');
    if (!shell) return null;

    modal = document.createElement('div');
    modal.id = 'unit-detail-modal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-height:78%;">
        <div class="modal-head">
          <h3 id="ud-modal-title">🐾 타워 상세 정보</h3>
          <button class="modal-close-x" id="btn-ud-x">✕</button>
        </div>
        <div class="modal-body" id="ud-modal-body"></div>
        <div class="modal-footer">
          <div class="slot-modal-actions">
            <button class="dev-btn danger" id="btn-ud-sell" style="flex:1; height:38px; font-size:11.5px;">판매</button>
            <button class="dev-btn primary" id="btn-ud-close" style="flex:1.2; height:38px; font-size:11.5px;">닫기 및 재개</button>
          </div>
        </div>
      </div>
    `;
    shell.appendChild(modal);

    modal.querySelector('#btn-ud-x').addEventListener('click', closeUnitDetailModal);
    modal.querySelector('#btn-ud-close').addEventListener('click', closeUnitDetailModal);
    modal.querySelector('#btn-ud-sell').addEventListener('click', sellSelectedUnit);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeUnitDetailModal();
    });
    return modal;
  }

  function openUnitDetailModal() {
    const u = getSelectedUnit();
    if (!u || state.gameOver || state.victory) return;
    const modal = ensureUnitDetailModalDOM();
    if (!modal) return;

    state.detailOpen = true;
    state.modalPaused = true;
    state.paused = true;
    playSfx('click');

    const def = AJI.ANIMALS[u.animalId] || AJI.ANIMALS.bear;
    const tier = AJI.getTier(u.level);
    const gridIdx = state.selected.zone === 'grid' ? state.selected.index : -1;
    const stats = getUnitCombatStats(u, gridIdx);
    const rng = (def.range[tier - 1] + (state.rlMods.allRangeAdd || 0)).toFixed(1);
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    const elemClass = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
    const elemSubHint = def.element === 'Magic'
      ? '방어 50% 관통'
      : (def.element === 'Physical' ? '방깎 시너지' : '지원/버프');
    const cardLv = AJI.Save.data.ownedAnimals[u.animalId]?.level || 1;

    const titleEl = modal.querySelector('#ud-modal-title');
    if (titleEl) titleEl.textContent = `🐾 ${def.names[tier - 1]} (Lv.${u.level})`;

    const sellBtn = modal.querySelector('#btn-ud-sell');
    if (sellBtn) sellBtn.textContent = `💰 판매 (+${sellGold}G)`;

    const activeTags = [];
    if (stats.focusStep > 0) activeTags.push(`🎯 집중 육성 ${stats.focusStep}단`);
    if (stats.aura.atkPct > 0) activeTags.push(`🦁 사자 공+${Math.round(stats.aura.atkPct * 100)}%`);
    if (stats.aura.spdPct > 0) activeTags.push(`🐆 치타 속+${Math.round(stats.aura.spdPct * 100)}%`);
    if (stats.isAce) activeTags.push('👑 일당백(+50%)');
    if (state.buffs.atk.active > 0) activeTags.push('⚔️ 아지 공버프');
    if (state.buffs.spd.active > 0) activeTags.push('⚡ 아지 공속버프');

    // 착용 중인 3파츠 요약
    let accSummary = '';
    if (AJI.Costume && AJI.COSTUME_PARTS) {
      const eqItems = AJI.COSTUME_PARTS.map(p => {
        const eq = AJI.Costume.getEquippedAnimalPart(u.animalId, p.id);
        return eq ? `${p.icon}${eq.rarityIcon}${eq.themeName}(Lv.${eq.level})` : null;
      }).filter(Boolean);
      if (eqItems.length > 0) {
        accSummary = `<div style="margin-top:5px; font-size:10px; color:#86efac;">👗 착용 악세사리: ${eqItems.join(' · ')}</div>`;
      }
    }

    const body = modal.querySelector('#ud-modal-body');
    body.innerHTML = `
      <div class="ud-hero">
        <div class="ud-thumb" id="ud-thumb-slot"></div>
        <div style="flex:1; display:flex; flex-direction:column; gap:3px;">
          <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
            <strong style="font-size:14px; color:#fde047;">${def.names[tier - 1]}</strong>
            <span class="elem-badge ${elemClass}" style="font-size:9.5px;">${def.elementKo} · ${elemSubHint}</span>
          </div>
          <div style="font-size:11px; color:#7dd3fc;">
            인게임 Lv.${u.level} (${tier}단계 진화) · 카드 Lv.${cardLv}
          </div>
          <div style="font-size:10px; color:#94a3b8;">
            ${u.level < 5 ? 'Lv.5 달성 시 2단계 진화!' : (u.level < 8 ? 'Lv.8 달성 시 3단계 최종 진화!' : '최종 진화형 (최대 Lv.10까지 성장)')}
          </div>
        </div>
      </div>

      <div class="ud-stat-grid">
        <div class="ud-stat-box"><span>⚔️ 최종 공격력</span><strong style="color:#fde047;">${stats.atk > 0 ? Math.round(stats.atk) : '오라/지원'}</strong></div>
        <div class="ud-stat-box"><span>⚡ 공격 속도</span><strong style="color:#7dd3fc;">${stats.spd.toFixed(2)}/초</strong></div>
        <div class="ud-stat-box"><span>🎯 공격 사거리</span><strong style="color:#86efac;">${rng} 칸</strong></div>
        <div class="ud-stat-box"><span>💥 치명타 확률</span><strong style="color:#fca5a5;">${Math.round(stats.critChance * 100)}%</strong></div>
      </div>

      <div class="ud-desc-box">
        <div style="font-size:10.5px; color:#7dd3fc; margin-bottom:3px;">✨ 고유 스킬 &amp; 특수 효과</div>
        <div>${def.desc}</div>
        ${accSummary}
        ${activeTags.length ? `<div style="margin-top:5px; font-size:10px; color:#fde68a;">적용 중: ${activeTags.join(' · ')}</div>` : ''}
      </div>

      <div class="ud-evo-grid">
        ${[0, 1, 2].map(idx => `
          <div class="ud-evo-item ${tier === idx + 1 ? 'current' : ''}">
            <div style="font-size:9px; opacity:0.85;">${idx + 1}단 (${idx === 0 ? 'Lv.1~4' : (idx === 1 ? 'Lv.5~7' : 'Lv.8~10')})</div>
            <div style="font-weight:900; margin:2px 0;">${def.names[idx]}</div>
            <div style="font-size:9.5px; color:#93c5fd;">기준뎀 ${def.dmg[idx] > 0 ? def.dmg[idx] : '지원'}</div>
          </div>
        `).join('')}
      </div>
    `;
    const thumbSlot = body.querySelector('#ud-thumb-slot');
    // ★ 상세 팝업에서도 3파츠 착용 모습 크게 출력!
    if (thumbSlot) thumbSlot.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 88, true));

    modal.classList.add('open');
  }

  function closeUnitDetailModal() {
    const modal = document.getElementById('unit-detail-modal');
    if (modal) modal.classList.remove('open');
    if (!state.detailOpen) return;
    state.detailOpen = false;
    state.modalPaused = false;
    if (!state.gameOver && !state.victory && !state.rlOpen) setPaused(false);
  }

  function updateInspector() {
    const bar = document.getElementById('inspector-bar');
    if (!bar) return;
    const u = getSelectedUnit();
    if (!u) {
      bar.innerHTML = `<div class="insp-empty">타워 탭: 간단 정보 · 정보칸 재탭: 상세 · 🔒 탭: 해금</div>`;
      return;
    }

    const def = AJI.ANIMALS[u.animalId] || AJI.ANIMALS.bear;
    const tier = AJI.getTier(u.level);
    const gridIdx = state.selected.zone === 'grid' ? state.selected.index : -1;
    const stats = getUnitCombatStats(u, gridIdx);
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    const lvColor = tier === 3 ? '#fde047' : (tier === 2 ? '#7dd3fc' : '#ffffff');
    const statLine = stats.atk > 0
      ? `<span>⚔️ <strong style="color:#fde68a;">${Math.round(stats.atk)}</strong></span><span>⚡ ${stats.spd.toFixed(1)}</span>`
      : `<span>✨ <strong style="color:#86efac;">오라/회복</strong></span><span>🎯 ${def.range[tier - 1]}칸</span>`;

    bar.innerHTML = `
      <div class="insp-left clickable" id="insp-tap-detail" title="탭하여 상세 정보 팝업 열기">
        <div class="insp-thumb" id="insp-thumb-box"></div>
        <div class="insp-info">
          <div class="insp-title-row">
            <span>${def.names[tier - 1]}</span>
            <span style="color:${lvColor}">Lv.${u.level}</span>
            <span class="insp-detail-chip">상세 ⓘ</span>
          </div>
          <div class="insp-compact-stats">${statLine}</div>
        </div>
      </div>
      <button id="btn-sell">판매 +${sellGold}G</button>
    `;

    const thumbBox = document.getElementById('insp-thumb-box');
    // ★ 인스펙터 썸네일도 3파츠 착용 모습 반영!
    if (thumbBox) thumbBox.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 48, true));

    const detailArea = document.getElementById('insp-tap-detail');
    if (detailArea) detailArea.addEventListener('click', () => openUnitDetailModal());

    const sellBtn = document.getElementById('btn-sell');
    if (sellBtn) {
      sellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sellSelectedUnit();
      });
    }
  }

  /* ==========================================================================
     10. 통합 포인터 상태 머신 (★ 드래그 고스트에도 3파츠 착용 반영!)
     ========================================================================== */
  function cacheHitRects() {
    if (canvas) dragState.cachedCanvasRect = canvas.getBoundingClientRect();
    dragState.cachedBenchRects = benchSlotEls.map(e => e.slot.getBoundingClientRect());
  }

  function hitTestGridCached(clientX, clientY) {
    const rect = dragState.cachedCanvasRect || (canvas && canvas.getBoundingClientRect());
    if (!rect) return -1;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return -1;
    for (let i = 0; i < cellRects.length; i++) {
      const c = cellRects[i];
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i;
    }
    return -1;
  }

  function hitTestBenchCached(clientX, clientY) {
    for (let i = 0; i < dragState.cachedBenchRects.length; i++) {
      const r = dragState.cachedBenchRects[i];
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return i;
    }
    return -1;
  }

  function clearBenchDropClasses() {
    for (let i = 0; i < benchSlotEls.length; i++) {
      benchSlotEls[i].slot.classList.remove('drop-valid', 'drop-merge', 'drag-source');
    }
  }

  function updateGhostPos(clientX, clientY) {
    if (!dragGhost) return;
    const yOffset = dragState.pointerType === 'touch' ? -30 : 0;
    dragGhost.style.transform = `translate3d(${clientX - 33}px, ${clientY - 33 + yOffset}px, 0) scale(1.12)`;
  }

  function resetDragState() {
    dragState.pressing = false;
    dragState.active = false;
    dragState.activePointerId = null;
    dragState.sourceZone = null;
    dragState.sourceIndex = -1;
    dragState.lockedTapIndex = -1;
    dragState.unit = null;
    dragState.hoverZone = null;
    dragState.hoverIndex = -1;
    if (dragGhost) dragGhost.style.display = 'none';
    clearBenchDropClasses();
  }

  function tryUnlockGridCell(idx) {
    if (!state.lockedCells[idx] || state.paused || state.gameOver) return;
    const cost = getCellUnlockCost();
    if (state.gold < cost) {
      playSfx('error');
      showBanner(`잠긴 칸 해금에 ${cost}G가 필요합니다!`, 'warn', 1500);
      return;
    }
    state.gold -= cost;
    state.lockedCells[idx] = false;
    state.unlockCount++;
    playSfx('unlock');
    if (r) {
      spawnParticles(r.cx, r.cy, '#fde047', 16, 105);
      addFloatingText(r.cx, r.cy - 6, '🔓 해금!', '#4ade80', 13);
    }
    state.shakeTime = 0.14;
    state.shakeMag = 3;
    updateHUD();
  }

  function onSlotPointerDown(ev, zone, index) {
    if (state.gameOver || state.victory) return;
    if (dragState.activePointerId !== null) return;
    ev.preventDefault();
    cacheHitRects();

    if (zone === 'grid' && state.lockedCells[index]) {
      dragState.pressing = true;
      dragState.active = false;
      dragState.activePointerId = ev.pointerId;
      dragState.pointerType = ev.pointerType || 'mouse';
      dragState.lockedTapIndex = index;
      dragState.unit = null;
      dragState.startX = ev.clientX;
      dragState.startY = ev.clientY;
      return;
    }

    const unit = zone === 'grid' ? state.grid[index] : state.bench[index];
    if (!unit) {
      state.selected = null;
      renderBench();
      updateInspector();
      return;
    }

    dragState.pressing = true;
    dragState.active = false;
    dragState.activePointerId = ev.pointerId;
    dragState.pointerType = ev.pointerType || 'mouse';
    dragState.sourceZone = zone;
    dragState.sourceIndex = index;
    dragState.lockedTapIndex = -1;
    dragState.unit = unit;
    dragState.startX = ev.clientX;
    dragState.startY = ev.clientY;
    dragState.hoverZone = zone;
    dragState.hoverIndex = index;
  }

  function onPointerMove(ev) {
    if (!dragState.pressing || ev.pointerId !== dragState.activePointerId || !dragState.unit) return;
    const dist = Math.hypot(ev.clientX - dragState.startX, ev.clientY - dragState.startY);
    if (!dragState.active && dist >= DRAG_THRESHOLD_PX) {
      dragState.active = true;
      if (dragGhost) {
        dragGhost.innerHTML = '';
        dragGhost.appendChild(AJI.Sprites.createSymbolCanvas(dragState.unit.animalId, AJI.getTier(dragState.unit.level), 72, true));
        dragGhost.style.display = 'block';
      }
      if (dragState.sourceZone === 'bench' && benchSlotEls[dragState.sourceIndex]) {
        benchSlotEls[dragState.sourceIndex].slot.classList.add('drag-source');
      }
    }

    if (dragState.active) {
      ev.preventDefault();
      updateGhostPos(ev.clientX, ev.clientY);
      for (let i = 0; i < benchSlotEls.length; i++) {
        benchSlotEls[i].slot.classList.remove('drop-valid', 'drop-merge');
      }

      const gIdx = hitTestGridCached(ev.clientX, ev.clientY);
      if (gIdx >= 0) {
        dragState.hoverZone = 'grid';
        dragState.hoverIndex = gIdx;
      } else {
        const bIdx = hitTestBenchCached(ev.clientX, ev.clientY);
        if (bIdx >= 0) {
          dragState.hoverZone = 'bench';
          dragState.hoverIndex = bIdx;
          const targetU = state.bench[bIdx];
          const canMerge = targetU && canUnitsMerge(dragState.unit, targetU)
            && !(dragState.sourceZone === 'bench' && dragState.sourceIndex === bIdx);
          if (benchSlotEls[bIdx]) benchSlotEls[bIdx].slot.classList.add(canMerge ? 'drop-merge' : 'drop-valid');
        } else {
          dragState.hoverZone = null;
          dragState.hoverIndex = -1;
        }
      }
    }
  }

  function finishPointerInteraction(ev, isCancel) {
    if (!dragState.pressing || ev.pointerId !== dragState.activePointerId) return;
    const wasDragging = dragState.active;
    const { sourceZone, sourceIndex, hoverZone, hoverIndex, lockedTapIndex, startX, startY } = dragState;
    const moveDist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
    resetDragState();

    if (isCancel) { renderBench(); return; }
    if (lockedTapIndex >= 0) {
      if (moveDist < DRAG_THRESHOLD_PX) tryUnlockGridCell(lockedTapIndex);
      return;
    }

    if (wasDragging) {
      if (hoverZone && hoverIndex >= 0 && !(hoverZone === sourceZone && hoverIndex === sourceIndex)) {
        if (hoverZone === 'grid' && state.lockedCells[hoverIndex]) {
          showBanner('잠긴 칸에는 배치할 수 없습니다!', 'warn', 1200);
          renderBench();
          return;
        }
        const srcArr = sourceZone === 'grid' ? state.grid : state.bench;
        const dstArr = hoverZone === 'grid' ? state.grid : state.bench;
        const uSrc = srcArr[sourceIndex];
        const uDst = dstArr[hoverIndex];

        if (uSrc && uDst && canUnitsMerge(uSrc, uDst)) {
          performMerge(sourceZone, sourceIndex, hoverZone, hoverIndex);
        } else {
          dstArr[hoverIndex] = uSrc;
          srcArr[sourceIndex] = uDst;
          if (uSrc) uSrc.popAnim = 0.6;
          if (uDst) uDst.popAnim = 0.6;
          state.selected = { zone: hoverZone, index: hoverIndex };
          renderBench();
          updateInspector();
        }
      } else {
        renderBench();
      }
    } else {
      const prev = state.selected;
      const prevU = getSelectedUnit();
      const tappedU = sourceZone === 'grid' ? state.grid[sourceIndex] : state.bench[sourceIndex];
      if (prev && prevU && tappedU && !(prev.zone === sourceZone && prev.index === sourceIndex) && canUnitsMerge(prevU, tappedU)) {
        performMerge(prev.zone, prev.index, sourceZone, sourceIndex);
      } else {
        state.selected = { zone: sourceZone, index: sourceIndex };
        renderBench();
        updateInspector();
      }
    }
  }

  /* ==========================================================================
     11. HUD, 일시정지, 5초 스킵, 승패 정산
     ========================================================================== */
  function updateBuffButtonsUI() {
    ['atk', 'spd'].forEach(k => {
      const b = state.buffs[k];
      const btn = document.getElementById(`btn-buff-${k}`);
      const sub = document.getElementById(`sub-buff-${k}`);
      const fill = document.getElementById(`cd-fill-${k}`);
      if (!btn || !sub || !fill) return;

      if (b.active > 0) {
        btn.classList.add('active-glow'); btn.disabled = true;
  function syncSpeedAndSoundUI() {
    const spdBtn = document.getElementById('btn-speed');
    if (spdBtn) {
      const isFast = (state.speedMult || 1) >= 2;
      spdBtn.textContent = isFast ? '⚡ 2x' : '⚡ 1x';
      spdBtn.classList.toggle('fast', isFast);
    }
    const sndBtn = document.getElementById('btn-battle-sound');
    if (sndBtn && AJI.Sound) {
      const on = AJI.Sound.enabled;
      sndBtn.textContent = on ? '🔊' : '🔇';
      sndBtn.classList.toggle('muted', !on);
    }
  }

  function updateHUD() {
    const stEl = document.getElementById('hud-stage');
    const wEl = document.getElementById('hud-wave');
    const gEl = document.getElementById('hud-gold');
    const hEl = document.getElementById('hud-hp');
    const fill = document.getElementById('wave-progress-fill');
    const skipBtn = document.getElementById('btn-skip');

    if (stEl && state.stageCfg) stEl.textContent = state.stageCfg.stageCode;
    if (wEl) wEl.textContent = `W ${state.wave}/${state.maxWaves}`;
    if (gEl) gEl.textContent = Math.floor(state.gold);
    if (hEl) hEl.textContent = state.ajiShield > 0 ? `${state.ajiHp}+${state.ajiShield}` : `${state.ajiHp}`;
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, (state.waveTimer / WAVE_DURATION) * 100))}%`;

    if (skipBtn) {
      if (state.wave >= state.maxWaves) {
        skipBtn.disabled = true;
        skipBtn.textContent = '최종 웨이브';
      } else if (state.waveElapsed < SKIP_UNLOCK_SEC) {
        skipBtn.disabled = true;
        skipBtn.textContent = `⏩ ${Math.ceil(SKIP_UNLOCK_SEC - state.waveElapsed)}s`;
      } else {
        const bonusGold = Math.max(3, Math.round(state.waveTimer * 1.5));
        skipBtn.disabled = state.paused || state.gameOver;
        skipBtn.textContent = `⏩ +${bonusGold}G`;
      }
    }

    updateBuffButtonsUI();
    syncSpeedAndSoundUI();
    if (AJI.Slot && typeof AJI.Slot.updateUI === 'function') AJI.Slot.updateUI();
  }

  function setPaused(p) {
    state.paused = p;
    const btn = document.getElementById('btn-pause');
    if (btn) {
      btn.classList.toggle('paused', p);
      btn.textContent = p ? '▶ 재개' : '⏸ 일시정지';
    }
    const overlay = document.getElementById('map-overlay');
    if (overlay && !state.gameOver && !state.victory && !state.modalPaused) {
      overlay.classList.toggle('visible', p);
      const t = document.getElementById('overlay-title');
      const d = document.getElementById('overlay-desc');
      const rw = document.getElementById('overlay-rewards');
      const ab = document.getElementById('overlay-action-btn');
      const lb = document.getElementById('overlay-lobby-btn');
      if (t) t.textContent = '일시정지';
      if (d) d.textContent = '전투, 웨이브 타이머, 슬롯이 모두 정지되었습니다.';
      if (rw) rw.textContent = '';
      if (ab) ab.textContent = '게임 계속하기';
      if (lb) lb.style.display = 'inline-block';
    }
    updateHUD();
  }

  function triggerEndGame(isWin, customDesc = '') {
    state.gameOver = !isWin;
    state.victory = isWin;
    state.paused = true;
    playSfx(isWin ? 'victory' : 'defeat');

    const cfg = state.stageCfg;
    let rewardStr = '';
    if (isWin && cfg) {
      AJI.Save.data.ajiCoin += cfg.clearAjiCoin;
      AJI.Save.data.clearedStages[cfg.stageCode] = true;
      rewardStr = `🪙 아지코인 +${cfg.clearAjiCoin}`;
      if (cfg.albumPhotoNum > 0 && !AJI.Save.data.unlockedAlbums[cfg.albumPhotoNum]) {
        AJI.Save.data.unlockedAlbums[cfg.albumPhotoNum] = true;
        rewardStr += ` · 📸 강아지 앨범 #${cfg.albumPhotoNum} 해금!`;
      }
      AJI.Save.save();
    }

    const overlay = document.getElementById('map-overlay');
    if (overlay) overlay.classList.add('visible');
    const t = document.getElementById('overlay-title');
    const d = document.getElementById('overlay-desc');
    const rw = document.getElementById('overlay-rewards');
    const ab = document.getElementById('overlay-action-btn');
    const lb = document.getElementById('overlay-lobby-btn');

    if (t) t.textContent = isWin ? `🎉 ${cfg.stageCode} 원정 승리!` : '💔 원정 실패...';
    if (d) {
      d.textContent = customDesc || (isWin
        ? (cfg.isBoss ? `${cfg.bossName}을(를) 멋지게 물리쳤습니다!` : '30웨이브를 모두 돌파했습니다!')
        : `웨이브 ${state.wave}에서 패배했습니다. 다시 도전해 보세요!`);
    }
    if (rw) rw.textContent = rewardStr;
    if (ab) ab.textContent = '다시 도전하기';
    if (lb) lb.style.display = 'inline-block';
    updateHUD();
  }

  /* ==========================================================================
     12. [🖼️ 이미지] 내 이미지 테스트 모달
     ========================================================================== */
  function createUploadSlotEl(type, key, tier, label, imgObj) {
    const slot = document.createElement('div');
    slot.className = 'upload-slot' + (imgObj ? ' has-img' : '');

    const thumb = document.createElement('div');
    thumb.className = 'upload-thumb';
    if (imgObj) {
      const im = document.createElement('img');
      im.src = imgObj.src;
      thumb.appendChild(im);
    } else if (type === 'animal') {
      thumb.appendChild(AJI.Sprites.createSymbolCanvas(key, tier, 48, false));
    } else {
      const ico = key === 'bg' ? '🌲' : (key === 'tile' ? '🟫' : (key === 'boss' ? '👹' : '🐶'));
      thumb.innerHTML = `<span style="font-size:16px">${ico}</span>`;
    }

    const lbl = document.createElement('div');
    lbl.className = 'upload-label';
    lbl.textContent = label;

    const resetBtn = document.createElement('button');
    resetBtn.className = 'upload-reset';
    resetBtn.textContent = '×';
    resetBtn.onclick = (e) => {
      e.stopPropagation();
      if (type === 'common') AJI.Assets.custom[key] = null;
      else delete AJI.Assets.custom.animals[`${key}_t${tier}`];
      AJI.Assets.notify();
      buildAssetModalUI();
    };

    slot.appendChild(thumb);
    slot.appendChild(lbl);
    slot.appendChild(resetBtn);
    slot.onclick = () => {
      pendingUploadTarget = { type, key, tier };
      if (fileInput) { fileInput.value = ''; fileInput.click(); }
    };
    return slot;
  }

  function buildAssetModalUI() {
    const body = document.getElementById('asset-modal-body');
    if (!body) return;
    body.innerHTML = '';

    const t1 = document.createElement('div');
    t1.className = 'asset-group-title';
    t1.textContent = '공통 에셋 (배경 / 발판 / 아지 본체 / 중앙 보스)';
    body.appendChild(t1);

    const commonGrid = document.createElement('div');
    commonGrid.className = 'common-asset-grid';
    [
      { key: 'bg',   label: '전투 배경', img: AJI.Assets.getBg(state.chapter) },
      { key: 'tile', label: '그리드 발판', img: AJI.Assets.getTile() },
      { key: 'aji',  label: '아지 본체', img: AJI.Assets.getAji() },
      { key: 'boss', label: '중앙 보스', img: AJI.Assets.getBoss(state.chapter) }
    ].forEach(item => {
      commonGrid.appendChild(createUploadSlotEl('common', item.key, 0, item.label, item.img));
    });
    body.appendChild(commonGrid);

    const t2 = document.createElement('div');
    t2.className = 'asset-group-title';
    t2.textContent = '출전 동물 7종 × 진화 1~3단계 (PNG 투명 배경 권장)';
    body.appendChild(t2);

    state.deck.forEach(aid => {
      const def = AJI.ANIMALS[aid];
      if (!def) return;
      const row = document.createElement('div');
      row.className = 'animal-asset-row';
      row.innerHTML = `<div class="animal-asset-name">${def.name} (${def.names.join(' → ')})</div>`;
      const grid = document.createElement('div');
      grid.className = 'tier-upload-grid';
      [1, 2, 3].forEach(tier => {
        grid.appendChild(createUploadSlotEl('animal', aid, tier, `${tier}단 (${def.names[tier - 1]})`, AJI.Assets.getAnimal(aid, tier)));
      });
      row.appendChild(grid);
      body.appendChild(row);
    });

    const sel = document.getElementById('dev-animal-select');
    if (sel) {
      sel.innerHTML = '';
      state.deck.forEach(aid => {
        const opt = document.createElement('option');
        opt.value = aid;
        opt.textContent = AJI.ANIMALS[aid] ? AJI.ANIMALS[aid].name : aid;
        sel.appendChild(opt);
      });
    }
  }

  function openAssetModal() {
    state.modalPaused = true;
    state.paused = true;
    buildAssetModalUI();
    const modal = document.getElementById('asset-modal');
    if (modal) modal.classList.add('open');
  }

  function closeAssetModal() {
    const modal = document.getElementById('asset-modal');
    if (modal) modal.classList.remove('open');
    state.modalPaused = false;
    if (!state.gameOver && !state.victory && !state.rlOpen && !state.detailOpen) setPaused(false);
  }

  function devQuickSpawn(level) {
    const sel = document.getElementById('dev-animal-select');
    const aid = (sel && sel.value) || state.deck[0] || 'bear';
    if (!spawnToBench(aid, level)) {
      const emptyGrid = state.grid.findIndex((s, idx) => s === null && !state.lockedCells[idx]);
      if (emptyGrid >= 0) state.grid[emptyGrid] = makeUnit(aid, level);
    }
    renderBench();
  }

  /* ==========================================================================
     13. 스테이지 시작 / 리셋 / 60FPS 메인 루프
     ========================================================================== */
  function startStage(chapter = 1, stage = 1) {
    state.chapter = chapter;
    state.stage = stage;
    state.stageCfg = AJI.getStageConfig(state.chapter, state.stage);
    state.deck = [...(AJI.Save.data.deck || AJI.DEFAULT_DECK_7)];

    const outBonus = AJI.getOutgameBonuses();
    state.gold = state.stageCfg.startGold + outBonus.startGoldBonus;
    state.ajiMaxHp = 100 + outBonus.ajiMaxHpBonus;
    state.ajiHp = state.ajiMaxHp;
    state.ajiShield = 0;

    state.buffs.atk.active = 0; state.buffs.atk.cd = 0;
    state.buffs.spd.active = 0; state.buffs.spd.cd = 0;

    state.lockedCells.fill(false);
    state.stageCfg.lockedIndices.forEach(idx => {
      if (idx >= 0 && idx < 30) state.lockedCells[idx] = true;
    });
    state.unlockCount = 0;

    state.wave = 1;
    state.maxWaves = state.stageCfg.maxWaves || 30;
    state.frostTimer = 15;
    state.paused = false;
    state.modalPaused = false;
    state.rlOpen = false;
    state.detailOpen = false;
    state.gameOver = false;
    state.victory = false;

    state.grid.fill(null);
    state.bench.fill(null);
    state.enemies = [];
    state.spawnQueue = [];
    state.projectiles = [];
    state.hazards = [];
    state.particles = [];
    state.floatingTexts = [];
    state.lightPillars = [];
    state.shockwaves = [];
    state.rlMods = createEmptyRlMods();
    state.selected = null;
    resetDragState();

    state.grid[2] = makeUnit(state.deck[0] || 'bear', 1);
    state.bench[0] = makeUnit(state.deck[1] || 'rabbit', 1);

    const overlay = document.getElementById('map-overlay');
    if (overlay) overlay.classList.remove('visible');
    const rlModal = document.getElementById('roguelike-modal');
    if (rlModal) rlModal.classList.remove('open');
    const udModal = document.getElementById('unit-detail-modal');
    if (udModal) udModal.classList.remove('open');

    const sb = document.getElementById('screen-battle');
    const sl = document.getElementById('screen-lobby');
    if (sb) sb.classList.add('active');
    if (sl) sl.classList.remove('active');

    initCentralBoss();
    computeLayout();
    triggerBossIntroFX();
    requestAnimationFrame(() => computeLayout());

    if (AJI.Sound && typeof AJI.Sound.playBgm === 'function') {
      AJI.Sound.playBgm(state.stageCfg.isBoss ? 'bgm_boss' : 'bgm_battle');
    }

    initBenchDOM();
    if (AJI.Slot && typeof AJI.Slot.reset === 'function') AJI.Slot.reset();
    startWave(1);
    renderBench();
    updateInspector();
    syncSpeedAndSoundUI();
    setPaused(false);
  }

  function gameLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const battleActive = document.getElementById('screen-battle')?.classList.contains('active');
    if (battleActive) {
      if (!state.paused && !state.gameOver && !state.victory) {
        // 2배속 시 물리·투사체 정밀도 유지를 위해 2스텝 분할 시뮬레이션
        const steps = (state.speedMult || 1) >= 2 ? 2 : 1;
        for (let s = 0; s < steps; s++) {
          updateSimulation(dt);
          if (state.paused || state.gameOver || state.victory) break;
        }
        updateHUD();
      }
      renderBattleCanvas();
    }
    requestAnimationFrame(gameLoop);
  }

  /* ==========================================================================
     14. 초기화 & 이벤트 연결
     ========================================================================== */
  function bindEvents() {
    const bossTestBtn = document.getElementById('btn-boss-test');
    if (bossTestBtn) bossTestBtn.remove();

    canvas.addEventListener('pointerdown', (ev) => {
      if (dragState.activePointerId !== null) return;
      cacheHitRects();
      const idx = hitTestGridCached(ev.clientX, ev.clientY);
      if (idx >= 0) onSlotPointerDown(ev, 'grid', idx);
      else {
        state.selected = null;
        renderBench();
        updateInspector();
      }
    });

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', (ev) => finishPointerInteraction(ev, false));
    window.addEventListener('pointercancel', (ev) => finishPointerInteraction(ev, true));

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    bind('btn-buff-atk', () => activateAjiBuff('atk'));
    bind('btn-buff-spd', () => activateAjiBuff('spd'));
    bind('btn-pause', () => {
      if (state.gameOver || state.victory || state.rlOpen || state.detailOpen) return;
      playSfx('click');
      setPaused(!state.paused);
    });
    bind('btn-speed', () => {
      state.speedMult = (state.speedMult || 1) >= 2 ? 1 : 2;
      playSfx('click');
      syncSpeedAndSoundUI();
      showBanner(state.speedMult >= 2 ? '⚡ 2배속 전투 ON!' : '▶ 1배속 전투', 'tier2', 1100);
    });
    bind('btn-battle-sound', () => {
      if (AJI.Sound) AJI.Sound.toggle();
      syncSpeedAndSoundUI();
    });
    if (AJI.Sound && typeof AJI.Sound.onToggle === 'function') {
      AJI.Sound.onToggle(() => syncSpeedAndSoundUI());
    }
    bind('btn-skip', () => {
      if (state.paused || state.wave >= state.maxWaves || state.waveElapsed < SKIP_UNLOCK_SEC) return;
      const bonusGold = Math.max(3, Math.round(state.waveTimer * 1.5));
      state.gold += bonusGold;
      playSfx('coin');
      addFloatingText(mapW * 0.5, mapH * 0.25, `웨이브 스킵! +${bonusGold}G`, '#4ade80', 14);
      startWave(state.wave + 1);
    });
    bind('btn-to-lobby', () => {
      playSfx('click');
      if (AJI.Lobby && typeof AJI.Lobby.open === 'function') {
        state.paused = true;
        AJI.Lobby.open();
      }
    });
    bind('overlay-action-btn', () => {
      playSfx('click');
      if (state.gameOver || state.victory) startStage(state.chapter, state.stage);
      else setPaused(false);
    });
    bind('overlay-lobby-btn', () => {
      playSfx('click');
      if (AJI.Lobby && typeof AJI.Lobby.open === 'function') {
        state.paused = true;
        AJI.Lobby.open();
      }
    });
    bind('overlay-action-btn', () => {
      if (state.gameOver || state.victory) startStage(state.chapter, state.stage);
      else setPaused(false);
    });
    bind('overlay-lobby-btn', () => {
      if (AJI.Lobby && typeof AJI.Lobby.open === 'function') {
        state.paused = true;
        AJI.Lobby.open();
      }
    });

    bind('btn-rl-reroll', rerollRoguelike);

    bind('btn-custom-img', openAssetModal);
    bind('btn-modal-x', closeAssetModal);
    bind('btn-close-resume', closeAssetModal);
    bind('btn-reset-all-img', () => {
      AJI.Assets.custom.bg = null;
      AJI.Assets.custom.tile = null;
      AJI.Assets.custom.aji = null;
      AJI.Assets.custom.boss = null;
      AJI.Assets.custom.animals = {};
      AJI.Assets.notify();
      buildAssetModalUI();
    });
    bind('dev-spawn-1', () => devQuickSpawn(1));
    bind('dev-spawn-5', () => devQuickSpawn(5));
    bind('dev-spawn-8', () => devQuickSpawn(8));
    bind('dev-add-gold', () => { state.gold += 500; updateHUD(); });
    bind('dev-open-rl', () => {
      closeAssetModal();
      openRoguelikeModal(Math.max(3, state.wave));
    });

    if (fileInput) {
      fileInput.addEventListener('change', (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file || !pendingUploadTarget) return;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const allowTrim = !(pendingUploadTarget.type === 'common' && pendingUploadTarget.key === 'bg');
          AJI.Assets.computeTrim(img, allowTrim);
          if (pendingUploadTarget.type === 'common') AJI.Assets.custom[pendingUploadTarget.key] = img;
          else AJI.Assets.custom.animals[`${pendingUploadTarget.key}_t${pendingUploadTarget.tier}`] = img;
          AJI.Assets.notify();
          buildAssetModalUI();
        };
        img.src = url;
      });
    }

    AJI.Assets.onChange(() => {
      renderBench();
      updateInspector();
    });

    window.addEventListener('resize', () => computeLayout());
  }

  function init() {
    injectBattleUiCSS();
    relocateBossHudToTopDock();

    canvas = document.getElementById('battle-canvas');
    ctx = canvas ? canvas.getContext('2d') : null;
    mapContainer = document.getElementById('map-container');
    dragGhost = document.getElementById('drag-ghost');
    fileInput = document.getElementById('hidden-file-input');

    bindEvents();
    startStage(AJI.Save.data.selectedChapter || 1, AJI.Save.data.selectedStage || 1);

    if (!loopStarted) {
      loopStarted = true;
      requestAnimationFrame(gameLoop);
    }
  }

  AJI.Battle = {
    state,
    init,
    startStage,
    updateHUD,
    renderBench,
    updateInspector,
    spawnToBench,
    showBanner,
    openAssetModal,
    openRoguelikeModal,
    isBenchFull: () => state.bench.every(s => s !== null),
    addBottomFloatText: (msg, color = '#fde047') => addFloatingText(mapW * 0.5, mapH * 0.90, msg, color, 12),
    setModalPause: (isOpen) => {
      state.modalPaused = isOpen;
      if (isOpen) state.paused = true;
      else if (!state.gameOver && !state.victory && !state.rlOpen && !state.detailOpen) setPaused(false);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init());
  } else {
    init();
  }
})();
