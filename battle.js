/* ============================================================================
   《아지왕국 원정대》 battle.js
   (4회차 - 'ㄹ' 전장, 30칸 그리드/해금, 8칸 대기실, 자유 드래그/탭-투-머지,
    15종 동물 전투, 아지 버프 2종, 3단계 로그라이크 3택 & 중앙 보스전, 내 이미지 모달)
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const WAVE_DURATION = 18;
  const SKIP_UNLOCK_SEC = 5;
  const RL_REROLL_COST = 20;
  const DRAG_THRESHOLD_PX = 6;

  // 정확한 한글 'ㄹ'자 5구간 경로 (좌상 포털 → 우상 → 우중 → 좌중 → 좌하 → 우하 아지)
  const PATH_NORM = [
    { x: 0.085, y: 0.085 },
    { x: 0.915, y: 0.085 },
    { x: 0.915, y: 0.500 },
    { x: 0.085, y: 0.500 },
    { x: 0.085, y: 0.915 },
    { x: 0.905, y: 0.915 }
  ];

  let uidCounter = 1;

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
      focusLevels: {}, // { bear: 0~3, ... }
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
    bossTestMode: false,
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

    paused: false,
    modalPaused: false,
    rlOpen: false,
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

    boss: null, // 중앙 고정 보스 객체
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

  // 드래그 & 탭-투-머지 통합 포인터 상태 머신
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
     2. 레이아웃 & 기하 계산 (밀착 듀얼 5x3 그리드 + 보정 사거리)
     ========================================================================== */
  function computeLayout() {
    if (!mapContainer || !canvas) return;
    const rect = mapContainer.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    // 위/아래 5x3 그리드를 'ㄹ' 길에 밀착 배치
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

    // 집중 육성 트리 효과 (1단: 공+15%, 2단: 공속+20%, 3단: 피해+45%~70%)
    if (fStep >= 1) extraDmgPct += 0.15;
    if (fStep >= 2) extraSpdPct += 0.20;
    if (fStep >= 3) {
      extraDmgPct += 0.50;
      extraSpdPct += 0.15;
    }

    // 아지 액티브 버프 (로비 영구 강화 반영)
    if (state.buffs.atk.active > 0) extraDmgPct += (0.40 + outBonus.ajiBuffBonus);
    if (state.buffs.spd.active > 0) extraSpdPct += (0.50 + outBonus.ajiBuffBonus);

    // 인접 사자/치타 오라
    if (gridIdx >= 0) {
      const aura = getAdjacentAuraBonuses(gridIdx);
      extraDmgPct += aura.atkPct;
      extraSpdPct += aura.spdPct;
    }

    // 전설 특성 '일당백' (필드 최고 레벨 1마리 공속/피해 +50%)
    if (mods.aceBoost > 0 && gridIdx >= 0 && unit.uid === getHighestGridUnitUid()) {
      extraDmgPct += mods.aceBoost;
      extraSpdPct += mods.aceBoost;
    }

    // 하이에나 3단 처치 광란 버프
    if (unit.frenzyTimer > 0) extraSpdPct += 1.5;

    const atk = AJI.calcAttack(unit.animalId, unit.level, extraDmgPct);
    const spd = Math.max(0.2, def.spd * (1 + extraSpdPct));
    const critChance = (mods.critChance || 0) + (unit.animalId === 'wolf' ? 0.25 : 0);
    return { atk, spd, critChance, focusStep: fStep };
  }

  /* ==========================================================================
     4. VFX, 배너, 웨이브 & 보스 스폰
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
    if (!cfg || !cfg.isBoss) {
      state.boss = null;
      const hud = document.getElementById('boss-hud');
      if (hud) hud.classList.remove('visible');
      return;
    }

    state.boss = {
      name: cfg.bossName,
      hp: cfg.bossHp,
      maxHp: cfg.bossHp,
      physDef: cfg.bossDef,
      magicDef: cfg.bossDef,
      jumpInterval: cfg.bossJumpInterval || 15,
      jumpTimer: cfg.bossJumpInterval || 15,
      telegraphTimer: 0, // 1.1초 점프 예고
      jumpAnim: 0,
      hitFlash: 0,
      stunSec: cfg.bossStunSec || 1.5,
      dead: false
    };

    const hud = document.getElementById('boss-hud');
    if (hud) hud.classList.add('visible');
    updateBossHUD();
  }

  function updateBossHUD() {
    const hud = document.getElementById('boss-hud');
    if (!hud) return;
    if (!state.boss || state.boss.dead) {
      hud.classList.remove('visible');
      return;
    }
    hud.classList.add('visible');
    const nameEl = document.getElementById('boss-name');
    const skillEl = document.getElementById('boss-skill-tag');
    const fillEl = document.getElementById('boss-hp-fill');
    const textEl = document.getElementById('boss-hp-text');

    if (nameEl) nameEl.textContent = `👹 ${state.boss.name}`;
    if (skillEl) {
      skillEl.textContent = state.boss.telegraphTimer > 0
        ? '⚠️ 점프 임박!'
        : `점프 스턴 ${Math.ceil(state.boss.jumpTimer)}s`;
    }
    const pct = Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100));
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (textEl) textEl.textContent = `${Math.ceil(state.boss.hp).toLocaleString()} / ${state.boss.maxHp.toLocaleString()}`;
  }

  function startWave(waveNum, fromSkip = false) {
    if (waveNum > state.maxWaves) return;

    // 이전 웨이브 종료 보상 (웨이브 이자 + 사슴 회복)
    if (waveNum > 1) {
      if (state.rlMods.waveGold > 0) {
        state.gold += state.rlMods.waveGold;
        addFloatingText(mapW * 0.5, mapH * 0.18, `이자 +${state.rlMods.waveGold}G`, '#fde047', 12);
      }
      // 사슴 타워: 웨이브 시작 시 아지 HP 회복 + 초과분 보호막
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
        physDef: baseDef + defBonus,
        magicDef: baseDef + (kind === 'tank' ? 4 : 0),
        speed: baseSpeed * spdMult,
        gold: goldReward + (kind === 'tank' ? 2 : 0)
      });
    }

    updateHUD();

    // 매 3웨이브 돌파 시점 (W4, W7, W10 ... W28) 동일 등급 로그라이크 3택 팝업!
    if (waveNum > 1 && (waveNum - 1) % 3 === 0 && !fromSkip) {
      openRoguelikeModal(waveNum - 1);
    } else if (waveNum > 1 && (waveNum - 1) % 3 === 0 && fromSkip) {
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
      physDef: spec.physDef, magicDef: spec.magicDef,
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

    let def = 0;
    let pen = 0;
    if (element === 'Magic') {
      def = target.magicDef || 0;
      pen = mods.magicPenPct || 0;
      if (!isBoss && target.magicAmp > 0) dmgIn *= (1 + target.magicAmp);
    } else if (element === 'Physical') {
      def = Math.max(0, (target.physDef || 0) - (!isBoss ? (target.armorShred || 0) : 0));
      pen = mods.physPenPct || 0;
    }

    const dmg = Math.max(1, AJI.calcActualDamage(dmgIn, def, element, pen));
    target.hp -= dmg;
    target.hitFlash = 0.12;

    if (isCrit) {
      const tx = isBoss ? bossPos.x + (Math.random() - 0.5) * 30 : target.x;
      const ty = isBoss ? bossPos.y - 28 : target.y - 14;
      addFloatingText(tx, ty, `💥${Math.round(dmg)}`, '#fde047', 11);
    }

    // 전설 특성 '처형인': 체력 10% 이하 일반 몬스터 즉사
    if (!isBoss && mods.executePct > 0 && target.hp > 0 && target.hp / target.maxHp <= mods.executePct) {
      target.hp = 0;
      addFloatingText(target.x, target.y - 16, '☠️ 처형!', '#f87171', 10);
    }

    // 고양이 타격 시 골드 (+3단 낮은 확률 아지코인)
    if (sourceUnit && sourceUnit.animalId === 'cat') {
      const tier = AJI.getTier(sourceUnit.level);
      const gain = tier === 3 ? 4 : (tier === 2 ? 2 : 1);
      state.gold += gain;
      const tx = isBoss ? bossPos.x : target.x;
      const ty = isBoss ? bossPos.y - 20 : target.y - 12;
      addFloatingText(tx, ty, `+${gain}G`, '#fde047', 10);
      if (tier === 3 && Math.random() < 0.04) {
        AJI.Save.data.ajiCoin += 1;
        AJI.Save.save();
        addFloatingText(tx, ty - 12, '+1 아지코인!', '#7dd3fc', 10);
      }
    }

    // 아지 본체 '소매치기 젤리' 특성
    if (!sourceUnit && element === 'TrueDamage' && mods.ajiGoldCh > 0 && Math.random() < mods.ajiGoldCh) {
      state.gold += 1;
      addFloatingText(isBoss ? bossPos.x : target.x, (isBoss ? bossPos.y : target.y) - 10, '+1G', '#fde047', 10);
    }

    if (isBoss) {
      if (target.hp <= 0) {
        target.hp = 0;
        target.dead = true;
        state.shakeTime = 0.5;
        state.shakeMag = 8;
        spawnParticles(bossPos.x, bossPos.y, '#fde047', 32, 150);
        spawnParticles(bossPos.x, bossPos.y, '#ef4444', 24, 120);
        updateBossHUD();
        triggerEndGame(true);
      }
    } else if (target.hp <= 0) {
      let g = target.gold;
      if (mods.killBonusCh > 0 && Math.random() < mods.killBonusCh) g += 1;
      state.gold += g;
      spawnParticles(target.x, target.y, '#94a3b8', 6, 60);
      addFloatingText(target.x, target.y - 6, `+${g}G`, '#fbbf24', 10);

      // 하이에나 3단 처치 시 공속 폭증
      if (sourceUnit && sourceUnit.animalId === 'hyena' && AJI.getTier(sourceUnit.level) === 3) {
        sourceUnit.frenzyTimer = 3.0;
      }
    }
  }

  /* ==========================================================================
     5. 3단계: 로그라이크 동일 등급 3택 모달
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
    // 집중 육성 특성이 있으면 최소 1개는 높은 확률로 노출되게 섞기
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
    if (!state.rlOpen || state.gold < RL_REROLL_COST) return;
    state.gold -= RL_REROLL_COST;
    // 동일 등급(state.rlCurrentRarity)을 유지한 채 재추첨!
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
      case 'focusTree': {
        m.focusLevels[tr.animalId] = Math.max(m.focusLevels[tr.animalId] || 0, tr.step);
        if (AJI.Slot) AJI.Slot.focusAnimalId = tr.animalId;
        break;
      }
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
        if (cand) {
          spawnToBench(cand.animalId, cand.level);
        } else {
          const aid = state.deck[Math.floor(Math.random() * state.deck.length)];
          spawnToBench(aid, tr.val);
        }
        break;
      }
      case 'spawnRandom': {
        const aid = state.deck[Math.floor(Math.random() * state.deck.length)];
        spawnToBench(aid, tr.val);
        break;
      }
      case 'forceEvo5': {
        const cands = [];
        for (let i = 0; i < 30; i++) {
          if (state.grid[i] && state.grid[i].level < 5) cands.push(i);
        }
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
    renderBench();
    updateInspector();
    updateHUD();
    showBanner(`✨ 특성 획득: [${tr.name}]`, tr.rarity === 'legendary' ? 'tier3' : 'tier2', 1800);
  }

  /* ==========================================================================
     6. 전투 시뮬레이션 루프 (적 이동, 보스 점프 스턴, 아지, 15종 타워)
     ========================================================================== */
  function activateAjiBuff(type) {
    if (state.paused || state.gameOver || state.victory) return;
    const b = state.buffs[type];
    if (b.cd > 0) return;
    if (state.gold < b.cost) {
      showBanner(`골드 부족! (${b.cost}G 필요)`, 'warn', 1400);
      return;
    }

    state.gold -= b.cost;
    b.active = b.dur;
    b.cd = b.maxCd;
    state.ajiRecoil = 1.0;

    const isAtk = type === 'atk';
    const outB = AJI.getOutgameBonuses().ajiBuffBonus;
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

    // 전설 특성 '한파 주의보': 15초마다 전체 일반 몬스터 1.5초 기절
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

    // 웨이브 타이머 & 승리/타임오버 판정
    if (state.wave <= state.maxWaves) {
      state.waveElapsed += dt;
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wave < state.maxWaves) {
          startWave(state.wave + 1, false);
        } else {
          // 30웨이브 종료 시점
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

    // 중앙 고정 보스 패턴 (주기적 점프 → 착지 충격파 → 전체 타워 1.5초 스턴)
    if (state.boss && !state.boss.dead) {
      const b = state.boss;
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.jumpAnim > 0) b.jumpAnim = Math.max(0, b.jumpAnim - dt * 2.2);

      if (b.telegraphTimer > 0) {
        b.telegraphTimer -= dt;
        if (b.telegraphTimer <= 0) {
          // 점프 착지! 전체 타워 스턴
          b.jumpAnim = 1.0;
          b.jumpTimer = b.jumpInterval;
          state.shakeTime = 0.42;
          state.shakeMag = 7;
          state.shockwaves.push({
            x: bossPos.x, y: bossPos.y, r: 14, maxR: Math.max(mapW, mapH) * 0.95,
            color: '239, 68, 68', life: 0.55, maxLife: 0.55
          });
          spawnParticles(bossPos.x, bossPos.y, '#ef4444', 20, 120);
          addFloatingText(bossPos.x, bossPos.y - 34, `💥 보스 점프! 전체 타워 ${b.stunSec}s 스턴!`, '#fca5a5', 12);
          for (let i = 0; i < 30; i++) {
            if (state.grid[i]) state.grid[i].stunTimer = Math.max(state.grid[i].stunTimer, b.stunSec);
          }
        }
      } else {
        b.jumpTimer -= dt;
        if (b.jumpTimer <= 0) {
          b.telegraphTimer = 1.15;
          showBanner('⚠️ 보스 점프 예고! 곧 충격파가 발생합니다!', 'warn', 1100);
        }
      }
      updateBossHUD();
    }

    // 스폰 큐
    for (let i = state.spawnQueue.length - 1; i >= 0; i--) {
      state.spawnQueue[i].delay -= dt;
      if (state.spawnQueue[i].delay <= 0) {
        spawnEnemyFromQueue(state.spawnQueue[i]);
        state.spawnQueue.splice(i, 1);
      }
    }

    // 거북이(방깎) / 수달(마법증폭+슬로우) 오라 사전 계산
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

    // 적 이동 및 상태이상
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

    // 아지 본체 자동 공격 (마법 젤리 발바닥 - 방어력 무시 고정 피해)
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
        state.projectiles.push({
          type: 'jelly', x: ajiPos.x, y: ajiPos.y - 8,
          target: best, isBossTarget: best === state.boss,
          speed: 340, dmg: ajiDmg, element: 'TrueDamage', color: '#ff7eb6', critChance: state.rlMods.critChance
        });
      }
    }

    // 30칸 타워 전투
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
      if (stats.atk <= 0) continue; // 사슴 및 1~2단 순수 오라(거북/수달/사자/치타)는 공격 스킵

      u.cooldown -= dt;
      if (u.cooldown > 0) continue;

      const rect = cellRects[i];
      if (!rect) continue;
      const rangePx = getTowerRangePx(u.animalId, u.level);

      const inRange = state.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - rect.cx, e.y - rect.cy) <= rangePx);
      // 중앙 보스가 사거리(+보스 반지름 34px) 안에 있으면 타겟 목록에 포함!
      const bossInRange = state.boss && !state.boss.dead && Math.hypot(bossPos.x - rect.cx, bossPos.y - rect.cy) <= rangePx + 36;
      if (inRange.length === 0 && !bossInRange) continue;

      // 동물별 타겟 우선순위 정렬
      if (u.animalId === 'hyena') {
        inRange.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
      } else {
        inRange.sort((a, b) => b.dist - a.dist);
      }

      const targets = [...inRange];
      if (bossInRange) {
        if (u.animalId === 'wolf') targets.unshift(state.boss); // 늑대는 보스 최우선!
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
          const tgt = targets[s % targets.length];
          pushProj('arrow', tgt, 380, dmg * (shots > 1 ? 0.68 : 1), 'Physical', '#f472b6');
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

    // 투사체 업데이트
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
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - tx, bossPos.y - ty) <= p.splashRadius + 32) {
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

    // 장판 업데이트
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
        if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius + 32) {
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
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius * 1.4 + 32) {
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
     7. 캔버스 렌더링 (배경, 'ㄹ' 길, 포털, 30칸 그리드, 타워, 중앙 보스, 아지, VFX)
     ========================================================================== */
  function canUnitsMerge(u1, u2) {
    if (!u1 || !u2 || u1.animalId !== u2.animalId) return false;
    if (u1.level >= 10 || u2.level >= 10) return false;
    if (u1.level === u2.level) return true;
    // 전설 특성 '체급 압축': 레벨 ±1 차이도 강제 머지 가능
    if (state.rlMods.flexMerge && Math.abs(u1.level - u2.level) === 1) return true;
    return false;
  }

  function renderBattleCanvas() {
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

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
        ctx.drawImage(tileImg, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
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

    // 사거리 원 미리보기 (드래그 중 초록색 / 선택 중 하늘색)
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

    // 6. 그리드 타워 + 버프 오라 + 스턴 표시
    const unitSize = getCellUnitSize() * 0.90;
    const hasAtkBuff = state.buffs.atk.active > 0;
    const hasSpdBuff = state.buffs.spd.active > 0;

    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u) continue;
      if (dragState.active && dragState.sourceZone === 'grid' && dragState.sourceIndex === i) continue;
      const r = cellRects[i];
      if (!r) continue;

      const tier = AJI.getTier(u.level);
      const bob = u.stunTimer > 0 ? 0 : Math.sin(state.time * (hasSpdBuff ? 8.5 : 5) + u.bobOffset);
      const scaleX = 1 - bob * 0.04 + u.popAnim * 0.24;
      const scaleY = 1 + bob * 0.05 + u.recoil * 0.16 + u.popAnim * 0.24;
      const img = AJI.Assets.getAnimal(u.animalId, tier);

      if (hasAtkBuff || hasSpdBuff) {
        ctx.save();
        const rp = 0.55 + 0.35 * Math.sin(state.time * 10 + i);
        if (hasAtkBuff) {
          ctx.strokeStyle = `rgba(248, 113, 113, ${rp})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(r.cx, r.y + r.h * 0.82, unitSize * 0.45, unitSize * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (hasSpdBuff) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${rp})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(r.cx, r.y + r.h * 0.82, unitSize * 0.54, unitSize * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(r.cx, r.y + r.h * 0.88);
      ctx.scale(scaleX, scaleY);
      if (u.stunTimer > 0) ctx.globalAlpha = 0.65;
      if (img) ctx.drawImage(img, -unitSize / 2, -unitSize, unitSize, unitSize);
      else AJI.Sprites.drawDefaultAnimal(ctx, u.animalId, tier, unitSize);
      ctx.restore();

      if (u.stunTimer > 0) {
        ctx.save();
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💫', r.cx, r.y + 11);
        ctx.restore();
      }

      // 레벨 배지
      ctx.save();
      const bx = r.x + r.w - 3, by = r.y + r.h - 3;
      ctx.font = 'bold 8.5px sans-serif';
      const label = `Lv.${u.level}`;
      const tw = ctx.measureText(label).width + 5;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.beginPath(); ctx.roundRect(bx - tw, by - 10.5, tw, 10.5, 3); ctx.fill();
      ctx.fillStyle = tier === 3 ? '#fde047' : (tier === 2 ? '#7dd3fc' : '#ffffff');
      ctx.textAlign = 'right';
      ctx.fillText(label, bx - 2, by - 2);
      ctx.restore();
    }

    // 7. 3단계 중앙 고정 보스 렌더링 (위/아래 그리드 정중앙)
    if (state.boss && !state.boss.dead) {
      const b = state.boss;
      const bossSize = Math.max(58, unitSize * 1.85);

      // 점프 예고 붉은 경고 원
      if (b.telegraphTimer > 0) {
        const prog = 1 - b.telegraphTimer / 1.15;
        ctx.save();
        ctx.beginPath(); ctx.arc(bossPos.x, bossPos.y, 26 + prog * 34, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + prog * 0.25})`; ctx.fill();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      }

      // 보스 발밑 그림자
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath(); ctx.ellipse(bossPos.x, bossPos.y + 16, bossSize * 0.42, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const jumpOffsetY = b.jumpAnim > 0 ? Math.sin(b.jumpAnim * Math.PI) * 38 : Math.sin(state.time * 3.2) * 3;
      const bossImg = AJI.Assets.getBoss(state.chapter);

      ctx.save();
      ctx.translate(bossPos.x, bossPos.y + 14 - jumpOffsetY);
      if (bossImg) {
        if (b.hitFlash > 0) ctx.filter = 'brightness(1.75)';
        ctx.drawImage(bossImg, -bossSize / 2, -bossSize * 0.92, bossSize, bossSize);
        ctx.filter = 'none';
      } else {
        AJI.Sprites.drawDefaultBoss(ctx, bossSize, state.time, b.hitFlash);
      }
      ctx.restore();
    }

    // 8. 우측 하단 아지 본체
    ctx.save();
    const ajiBob = Math.sin(state.time * 4.5) * 0.04;
    ctx.translate(ajiPos.x, ajiPos.y + 8);
    ctx.scale(1 - ajiBob, 1 + ajiBob + state.ajiRecoil * 0.14);
    const ajiSize = Math.max(38, unitSize * 1.16);
    const ajiImg = AJI.Assets.getAji();
    if (ajiImg) ctx.drawImage(ajiImg, -ajiSize / 2, -ajiSize, ajiSize, ajiSize);
    else AJI.Sprites.drawDefaultAji(ctx, ajiSize);
    ctx.restore();

    // 아지 HP + 보호막 바
    ctx.save();
    const hpW = 36, hpH = 5;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(ajiPos.x - hpW / 2, ajiPos.y + 10, hpW, hpH);
    ctx.fillStyle = '#ff7eb6';
    ctx.fillRect(ajiPos.x - hpW / 2, ajiPos.y + 10, hpW * (state.ajiHp / state.ajiMaxHp), hpH);
    if (state.ajiShield > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ajiPos.x - hpW / 2, ajiPos.y + 10, hpW * Math.min(1, state.ajiShield / 50), 2);
    }
    ctx.restore();

    // 9. 적군 렌더링 (폴더 쫄몹 PNG 있으면 자동 사용, 없으면 도형 폴백)
    for (const e of state.enemies) {
      ctx.save();
      const hop = Math.abs(Math.sin(state.time * 8 + e.wobble)) * 3;
      ctx.translate(e.x, e.y - hop);

      const mobImg = AJI.Assets.getCommon(`mob_${e.kind}`) || AJI.Assets.getCommon('mob_normal');
      const sz = e.kind === 'tank' ? 26 : (e.kind === 'fast' ? 20 : 22);
      if (mobImg) {
        if (e.hitFlash > 0) ctx.filter = 'brightness(1.8)';
        ctx.drawImage(mobImg, -sz / 2, -sz * 0.72, sz, sz);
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
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-bw / 2, -16, bw, 3);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-bw / 2, -16, bw * Math.max(0, e.hp / e.maxHp), 3);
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
     8. 영구 DOM 2x4 대기실, 머지/진화 & 슬림 인스펙터 바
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
      const evoName = AJI.ANIMALS[u2.animalId].names[newTier - 1];
      showBanner(
        newTier === 3 ? `👑 3단계 최종 진화! [${evoName}] 👑` : `✨ 2단계 진화! [${evoName}] ✨`,
        newTier === 3 ? 'tier3' : 'tier2',
        2100
      );
    } else {
      spawnParticles(vx, vy, '#fbbf24', 10, 75);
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
          vis.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 44));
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

  function updateInspector() {
    const bar = document.getElementById('inspector-bar');
    if (!bar) return;
    const u = getSelectedUnit();
    if (!u) {
      bar.innerHTML = `<div class="insp-empty">타워·대기실 탭: 정보/머지 | 잠긴 칸(🔒) 탭: 골드 해금</div>`;
      return;
    }

    const def = AJI.ANIMALS[u.animalId] || AJI.ANIMALS.bear;
    const tier = AJI.getTier(u.level);
    const gridIdx = state.selected.zone === 'grid' ? state.selected.index : -1;
    const stats = getUnitCombatStats(u, gridIdx);
    const rng = (def.range[tier - 1] + (state.rlMods.allRangeAdd || 0)).toFixed(1);
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    const elemClass = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
    const focusTag = stats.focusStep > 0 ? ` <span style="color:#4ade80;">★집중${stats.focusStep}</span>` : '';

    bar.innerHTML = `
      <div class="insp-left">
        <div class="insp-thumb" id="insp-thumb-box"></div>
        <div class="insp-info">
          <div class="insp-title-row">
            <span>${def.names[tier - 1]}</span>
            <span style="color:#fde047">Lv.${u.level}(${tier}단)</span>
            <span class="elem-badge ${elemClass}">${def.elementKo}</span>${focusTag}
          </div>
          <div class="insp-stats">공 ${Math.round(stats.atk)} · 속 ${stats.spd.toFixed(1)} · 사 ${rng} | ${def.desc}</div>
        </div>
      </div>
      <button id="btn-sell">판매 +${sellGold}G</button>
    `;
    const thumbBox = document.getElementById('insp-thumb-box');
    if (thumbBox) thumbBox.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 30));
    const sellBtn = document.getElementById('btn-sell');
    if (sellBtn) {
      sellBtn.onclick = () => {
        if (!state.selected) return;
        if (state.selected.zone === 'grid') state.grid[state.selected.index] = null;
        else state.bench[state.selected.index] = null;
        state.gold += sellGold;
        state.selected = null;
        renderBench();
        updateInspector();
        updateHUD();
      };
    }
  }

  /* ==========================================================================
     9. 통합 포인터 상태 머신 (모바일 터치 & PC 드래그/탭-투-머지 100% 부드럽게)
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
    const yOffset = dragState.pointerType === 'touch' ? -28 : 0;
    dragGhost.style.transform = `translate3d(${clientX - 28}px, ${clientY - 28 + yOffset}px, 0) scale(1.12)`;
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
      showBanner(`잠긴 칸 해금에 ${cost}G가 필요합니다!`, 'warn', 1500);
      return;
    }
    state.gold -= cost;
    state.lockedCells[idx] = false;
    state.unlockCount++;

    const r = cellRects[idx];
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
        dragGhost.appendChild(AJI.Sprites.createSymbolCanvas(dragState.unit.animalId, AJI.getTier(dragState.unit.level), 56));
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
     10. HUD, 일시정지, 5초 스킵, 승패 정산 (아지코인 & 앨범 저장)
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
        sub.textContent = `발동 ${Math.ceil(b.active)}s`;
        fill.style.height = `${(b.cd / b.maxCd) * 100}%`;
      } else if (b.cd > 0) {
        btn.classList.remove('active-glow'); btn.disabled = true;
        sub.textContent = `쿨 ${Math.ceil(b.cd)}s`;
        fill.style.height = `${(b.cd / b.maxCd) * 100}%`;
      } else {
        btn.classList.remove('active-glow');
        btn.disabled = state.paused || state.gameOver || state.gold < b.cost;
        sub.textContent = `${b.cost}G`;
        fill.style.height = '0%';
      }
    });
  }

  function updateHUD() {
    const stEl = document.getElementById('hud-stage');
    const wEl = document.getElementById('hud-wave');
    const gEl = document.getElementById('hud-gold');
    const hEl = document.getElementById('hud-hp');
    const fill = document.getElementById('wave-progress-fill');
    const skipBtn = document.getElementById('btn-skip');
    const bossBtn = document.getElementById('btn-boss-test');

    if (stEl && state.stageCfg) stEl.textContent = state.stageCfg.stageCode;
    if (wEl) wEl.textContent = `W ${state.wave}/${state.maxWaves}`;
    if (gEl) gEl.textContent = Math.floor(state.gold);
    if (hEl) hEl.textContent = state.ajiShield > 0 ? `${state.ajiHp}+${state.ajiShield}` : `${state.ajiHp}`;
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, (state.waveTimer / WAVE_DURATION) * 100))}%`;
    if (bossBtn) bossBtn.classList.toggle('active', Boolean(state.boss && !state.boss.dead));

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
     11. [🖼️ 이미지] 내 이미지 테스트 모달 (배경/발판/아지/보스 + 출전 7종)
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
      thumb.appendChild(AJI.Sprites.createSymbolCanvas(key, tier, 38));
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
    if (!state.gameOver && !state.victory && !state.rlOpen) setPaused(false);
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
     12. 스테이지 시작 / 리셋 / 60FPS 메인 루프
     ========================================================================== */
  function startStage(chapter = 1, stage = 1, forceBoss = false) {
    state.chapter = chapter;
    state.stage = forceBoss ? 4 : stage;
    state.stageCfg = AJI.getStageConfig(state.chapter, state.stage);
    state.bossTestMode = state.stageCfg.isBoss;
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

    // 시작 동물 2마리 배치 (길 바로 앞 2번 칸 곰/첫 동물 + 대기실 두 번째 동물)
    state.grid[2] = makeUnit(state.deck[0] || 'bear', 1);
    state.bench[0] = makeUnit(state.deck[1] || 'rabbit', 1);

    const overlay = document.getElementById('map-overlay');
    if (overlay) overlay.classList.remove('visible');
    const rlModal = document.getElementById('roguelike-modal');
    if (rlModal) rlModal.classList.remove('open');

    // 화면 전환 보장
    const sb = document.getElementById('screen-battle');
    const sl = document.getElementById('screen-lobby');
    if (sb) sb.classList.add('active');
    if (sl) sl.classList.remove('active');

    computeLayout();
    initBenchDOM();
    initCentralBoss();
    if (AJI.Slot && typeof AJI.Slot.reset === 'function') AJI.Slot.reset();
    startWave(1, false);
    renderBench();
    updateInspector();
    setPaused(false);
  }

  function gameLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const battleActive = document.getElementById('screen-battle')?.classList.contains('active');
    if (battleActive) {
      if (!state.paused && !state.gameOver && !state.victory) {
        updateSimulation(dt);
        updateHUD();
      }
      renderBattleCanvas();
    }
    requestAnimationFrame(gameLoop);
  }

  /* ==========================================================================
     13. 초기화 & 이벤트 연결
     ========================================================================== */
  function bindEvents() {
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
      if (state.gameOver || state.victory || state.rlOpen) return;
      setPaused(!state.paused);
    });
    bind('btn-skip', () => {
      if (state.paused || state.wave >= state.maxWaves || state.waveElapsed < SKIP_UNLOCK_SEC) return;
      const bonusGold = Math.max(3, Math.round(state.waveTimer * 1.5));
      state.gold += bonusGold;
      addFloatingText(mapW * 0.5, mapH * 0.25, `웨이브 스킵! +${bonusGold}G`, '#4ade80', 14);
      startWave(state.wave + 1, true);
    });
    bind('btn-boss-test', () => {
      const nextBoss = !(state.stageCfg && state.stageCfg.isBoss);
      startStage(state.chapter, nextBoss ? 4 : 1, nextBoss);
      showBanner(nextBoss ? '👹 중앙 보스 타임어택 모드 시작!' : '⚔️ 일반 스테이지(1-1)로 전환!', 'tier3', 1800);
    });
    bind('btn-to-lobby', () => {
      if (AJI.Lobby && typeof AJI.Lobby.open === 'function') {
        state.paused = true;
        AJI.Lobby.open();
      } else {
        showBanner('🏠 로비(lobby.js)는 5회차에 연결됩니다!', 'tier2', 1800);
      }
    });
    bind('overlay-action-btn', () => {
      if (state.gameOver || state.victory) startStage(state.chapter, state.stage, false);
      else setPaused(false);
    });
    bind('overlay-lobby-btn', () => {
      if (AJI.Lobby && typeof AJI.Lobby.open === 'function') {
        state.paused = true;
        AJI.Lobby.open();
      } else {
        showBanner('🏠 로비(lobby.js)는 5회차에 연결됩니다!', 'tier2', 1800);
      }
    });

    // 로그라이크 리롤
    bind('btn-rl-reroll', rerollRoguelike);

    // 내 이미지 테스트 모달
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
    canvas = document.getElementById('battle-canvas');
    ctx = canvas ? canvas.getContext('2d') : null;
    mapContainer = document.getElementById('map-container');
    dragGhost = document.getElementById('drag-ghost');
    fileInput = document.getElementById('hidden-file-input');

    bindEvents();
    startStage(AJI.Save.data.selectedChapter || 1, AJI.Save.data.selectedStage || 1, false);

    if (!loopStarted) {
      loopStarted = true;
      requestAnimationFrame(gameLoop);
    }
  }

  /* ==========================================================================
     14. 외부 모듈(slot.js / lobby.js) 연동 API 공개
     ========================================================================== */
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
      if (isOpen) {
        state.paused = true;
      } else if (!state.gameOver && !state.victory && !state.rlOpen) {
        setPaused(false);
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init());
  } else {
    init();
  }
})();