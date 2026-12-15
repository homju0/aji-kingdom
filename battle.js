// [Clean Build] 《아지왕국 원정대》 battle.js
/* ============================================================================
   《아지왕국 원정대》 battle.js (v5 · A안 스포트라이트 진화 + 5종 몹 방향반전 + 대기실 초상화)
   - 타워·몬스터·아지 발밑 컬러 링 및 진한 그림자 전면 제거 (깨끗한 전장 가시성)
   - 5종 몬스터('ㄹ'자 진행 방향 자동 좌우 반전 + 뒤뚱뒤뚱 기울기 걷기 모션 + 개성)
   - 진화 연출 A안: 전투 흐름 유지 + 제자리 스포트라이트 암전 + 회전 마법진 +
     포켓몬식 백색 실루엣 교차 점멸 변신 + 이중 빛기둥·별가루 폭발
   - 대기실 8칸: 1단계 얼굴 초상화 + 진화 테두리(tier-2/3), 드래그 시 진화 전신 타워 변신
   - 상단 3버튼(⏸·⚡배속·⏩스킵) & 일시정지 팝업(🏠로비·🔊소리·🖼️이미지) 완벽 연동
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const playSfx = (name, opts) => AJI.Sound?.play?.(name, opts);
  const getLockedTileImg = () => AJI.Assets?.custom?.tile_locked || AJI.Assets?.getCommon?.('tile_locked') || null;
  const getCarriageImg = () => AJI.Assets?.custom?.aji_carriage || AJI.Assets?.getCommon?.('aji_carriage') || null;
  const getJellyProjImg = () => AJI.Assets?.custom?.proj_jelly || AJI.Assets?.getCommon?.('proj_jelly') || null;

  function getMobSpecSafe(kind) {
    if (AJI.getMobTypeSpec) return AJI.getMobTypeSpec(kind);
    return {
      id: kind || 'goblin', name: '태엽 고블린', imgKey: 'mob_goblin', fallbackKey: 'mob_normal',
      hpMult: 1, spdMult: 1, defAdd: 0, ccResist: 0, sizeMult: 1, goldBonus: 0, color: '#4ade80'
    };
  }

  function getMobImgSafe(kind) {
    if (AJI.Assets?.getMob) return AJI.Assets.getMob(kind);
    const spec = getMobSpecSafe(kind);
    return AJI.Assets?.getCommon?.(spec.imgKey) || AJI.Assets?.getCommon?.(spec.fallbackKey) || null;
  }

  const WAVE_DURATION = 18;
  const SKIP_UNLOCK_SEC = 5;
  const RL_REROLL_COST = 20;
  const DRAG_THRESHOLD_PX = 6;

  // 몹 원본 이미지가 기본적으로 바라보는 가로 방향 (mouse는 원본이 왼쪽을 향함)
  const MOB_NATIVE_FACING = {
    goblin: 1,
    mouse: -1,
    knight: -1,
    imp: 1,
    golem: 1
  };

  // 정확한 한글 'ㄹ'자 5구간 경로
  const PATH_NORM = [
    { x: 0.085, y: 0.080 },
    { x: 0.915, y: 0.080 },
    { x: 0.915, y: 0.500 },
    { x: 0.085, y: 0.500 },
    { x: 0.085, y: 0.910 },
    { x: 0.905, y: 0.910 }
  ];

  let uidCounter = 1;

  // 백색 실루엣 진화 연출용 오프스크린 캔버스
  const silCanvas = document.createElement('canvas');
  const silCtx = silCanvas.getContext('2d');

  /* ==========================================================================
     0. 보스 도킹 바 · 슬림 인스펙터 · 타워 상세 팝업 보조 CSS 주입
     ========================================================================== */
  function injectBattleUiCSS() {
    const old = document.getElementById('aji-battle-ui-patch-css');
    if (old) old.remove();
    const style = document.createElement('style');
    style.id = 'aji-battle-ui-patch-css';
    style.textContent = `
      #boss-hud.docked-bar{position:static!important;top:auto!important;left:auto!important;transform:none!important;width:100%!important;border-radius:0!important;border:none!important;border-bottom:2.5px solid #f87171!important;background:linear-gradient(180deg,#5c1e24 0%,#3b1216 100%)!important;padding:4px 10px 5px!important;gap:3px!important;flex-shrink:0!important;box-shadow:0 2px 8px rgba(0,0,0,0.45)!important;pointer-events:none!important;z-index:19!important;}
      #boss-hud.docked-bar.final-boss{border-bottom-color:#facc15!important;background:linear-gradient(180deg,#521f68 0%,#321042 100%)!important;}
      #boss-hud.docked-bar .boss-hud-top{font-size:12px!important;line-height:1.15!important;}
      #boss-hud.docked-bar .boss-hp-track{height:15px!important;}
      .insp-left.clickable{cursor:pointer;border-radius:8px;padding:1px 4px 1px 1px;transition:background 0.12s;}
      .insp-left.clickable:active{background:rgba(255,224,102,0.18);}
      .insp-detail-chip{display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;padding:1px 6.5px;border-radius:99px;background:rgba(14,165,233,0.32);color:#bae6fd;border:1.2px solid rgba(125,211,252,0.78);flex-shrink:0;}
      .insp-compact-stats{font-size:13px;color:#ffefd2;white-space:nowrap;display:flex;align-items:center;gap:9px;}
      .ud-hero{display:flex;align-items:center;gap:10px;background:rgba(42,22,10,0.78);border:2px solid rgba(250,204,21,0.6);border-radius:14px;padding:11px;}
      .ud-thumb{width:86px;height:86px;border-radius:12px;background:radial-gradient(circle at 50% 45%,#fff9eb,#e8ca94);border:2.5px solid #ffd85c;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;}
      .ud-thumb canvas{width:98%;height:98%;object-fit:contain;display:block;}
      .ud-stat-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:7px;}
      .ud-stat-box{background:#fff8e8;border:1.5px solid #dba862;border-radius:10px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#3b1d0b;}
      .ud-evo-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}
      .ud-evo-item{background:rgba(42,22,10,0.62);border:1.5px solid rgba(240,190,96,0.4);border-radius:10px;padding:7px 4px;text-align:center;font-size:11.5px;color:#f3dcc0;}
      .ud-evo-item.current{border-color:#fde047;background:rgba(217,119,6,0.4);color:#fff5b8;}
      .ud-desc-box{background:#fff8e8;border:1.5px solid #dba862;border-left:4px solid #0ea5e9;border-radius:10px;padding:10px 12px;font-size:13px;color:#3b1d0b;line-height:1.48;}
    `;
    document.head.appendChild(style);
  }

  function createEmptyRlMods() {
    return {
      spinDiscount: 0, allDmgPct: 0, allSpdPct: 0, allRangeAdd: 0, waveGold: 0,
      killBonusCh: 0, enemySlowPct: 0, ajiGoldCh: 0, enemyDefDown: 0, ajiDmgAdd: 0,
      ajiDmgMult: 1.0, physPenPct: 0, magicPenPct: 0, sellBonusPct: 0, focusBoost: 0,
      extraTarget: 0, critChance: 0, synergyPct: 0, enemyHpDown: 0, flexMerge: false,
      bingoLvUp: 0, executePct: 0, frostWave: false, aceBoost: 0, focusLevels: {}, pickedNames: []
    };
  }

  function makeUnit(animalId, level = 1) {
    return {
      uid: uidCounter++, animalId, level: Math.min(10, Math.max(1, level)),
      cooldown: 0, recoil: 0, lungeX: 0, lungeY: 0, popAnim: 1.0,
      stunTimer: 0, frenzyTimer: 0, bobOffset: Math.random() * Math.PI * 2
    };
  }

  /* ==========================================================================
     1. BATTLE 핵심 상태 및 DOM 참조
     ========================================================================== */
  const state = {
    chapter: 1, stage: 1, stageCfg: null,
    deck: [...(AJI.DEFAULT_DECK_7 || ['bear', 'rabbit', 'fox', 'snake', 'cat', 'hedgehog', 'eagle'])],
    gold: 120, ajiHp: 100, ajiMaxHp: 100, ajiShield: 0, ajiCooldown: 0, ajiRecoil: 0, portalPulse: 0,
    buffs: {
      atk: { cost: 30, dur: 8, maxCd: 20, active: 0, cd: 0 },
      spd: { cost: 30, dur: 8, maxCd: 20, active: 0, cd: 0 }
    },
    lockedCells: new Array(30).fill(false), unlockCount: 0,
    wave: 1, maxWaves: 30, waveTimer: WAVE_DURATION, waveElapsed: 0, frostTimer: 15, speedMult: 1,
    paused: false, modalPaused: false, rlOpen: false, detailOpen: false, gameOver: false, victory: false,
    time: 0, shakeTime: 0, shakeMag: 0, hitstopTimer: 0,
    grid: new Array(30).fill(null), bench: new Array(8).fill(null),
    enemies: [], spawnQueue: [], projectiles: [], hazards: [],
    particles: [], hitEffects: [], floatingTexts: [], lightPillars: [], shockwaves: [],
    evoAnims: [], // A안 제자리 스포트라이트 진화 연출 큐
    boss: null, rlMods: createEmptyRlMods(), rlCurrentRarity: 'common', rlCurrentChoices: [],
    selected: null
  };

  let canvas = null, ctx = null, mapContainer = null, dragGhost = null, fileInput = null;
  let mapW = 360, mapH = 420, dpr = 1;
  let cellRects = [], pathPoints = [], pathSegments = [], totalPathLen = 1;
  let ajiPos = { x: 0, y: 0 }, bossPos = { x: 180, y: 210 };
  const benchSlotEls = [];
  let pendingUploadTarget = null, loopStarted = false, lastTs = 0;

  const dragState = {
    pressing: false, active: false, activePointerId: null, pointerType: 'mouse',
    sourceZone: null, sourceIndex: -1, lockedTapIndex: -1, unit: null,
    startX: 0, startY: 0, hoverZone: null, hoverIndex: -1,
    cachedCanvasRect: null, cachedBenchRects: []
  };

  /* ==========================================================================
     2. 레이아웃 · 경로 방향 계산 · 황금 마차 접지 좌표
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
    mapW = rect.width; mapH = rect.height;
    canvas.width = Math.round(mapW * dpr); canvas.height = Math.round(mapH * dpr);

    pathPoints = PATH_NORM.map(p => ({ x: p.x * mapW, y: p.y * mapH }));
    pathSegments = []; totalPathLen = 0;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const a = pathPoints[i], b = pathPoints[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      pathSegments.push({ a, b, len, startDist: totalPathLen, dx: b.x - a.x, dy: b.y - a.y });
      totalPathLen += len;
    }

    ajiPos = { x: pathPoints[pathPoints.length - 1].x, y: pathPoints[pathPoints.length - 1].y };
    bossPos = { x: mapW * 0.50, y: mapH * 0.50 };

    cellRects = [];
    const cellW = (0.78 * mapW) / 5;
    const cellH = (0.305 * mapH) / 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const x = 0.085 * mapW + c * cellW, y = 0.142 * mapH + r * cellH;
        cellRects.push({ x, y, w: cellW, h: cellH, cx: x + cellW / 2, cy: y + cellH / 2 });
      }
    }
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const x = 0.135 * mapW + c * cellW, y = 0.548 * mapH + r * cellH;
        cellRects.push({ x, y, w: cellW, h: cellH, cx: x + cellW / 2, cy: y + cellH / 2 });
      }
    }
  }

  // 경로 좌표와 함께 현재 이동 방향(dirX, dirY)까지 반환
  function getPointOnPath(dist) {
    const clamped = Math.max(0, Math.min(totalPathLen, dist));
    for (let i = 0; i < pathSegments.length; i++) {
      const seg = pathSegments[i];
      if (clamped <= seg.startDist + seg.len || i === pathSegments.length - 1) {
        const t = seg.len > 0 ? (clamped - seg.startDist) / seg.len : 0;
        return {
          x: seg.a.x + seg.dx * t,
          y: seg.a.y + seg.dy * t,
          dirX: seg.dx,
          dirY: seg.dy
        };
      }
    }
    return { x: pathPoints[0]?.x || 0, y: pathPoints[0]?.y || 0, dirX: 1, dirY: 0 };
  }

  const getCellUnitSize = () => (cellRects.length ? Math.min(cellRects[0].w, cellRects[0].h) : 40);
  const getRangeUnitPx = () => (cellRects.length ? (cellRects[0].w + cellRects[0].h) * 0.5 : 50);
  const getTowerRangePx = (aid, lv) => ((AJI.ANIMALS[aid] || AJI.ANIMALS.bear).range[AJI.getTier(lv) - 1] + (state.rlMods.allRangeAdd || 0)) * getRangeUnitPx();
  const getCellUnlockCost = () => (state.stageCfg ? state.stageCfg.baseUnlockCost : 30) + state.unlockCount * (state.stageCfg ? state.stageCfg.unlockStepCost : 15);

  function getAjiAndCarriageLayout() {
    const unitSz = getCellUnitSize();
    const roadHalfW = Math.max(17, mapW * 0.058) * 0.5;
    const roadGroundY = Math.min(mapH - 12, ajiPos.y + roadHalfW * 0.96);
    const ajiSize = Math.max(60, unitSz * 1.72);
    const hasCarriage = Boolean(getCarriageImg());

    if (!hasCarriage) {
      return {
        hasCarriage: false, ajiSize, ajiX: ajiPos.x - 4, ajiFootY: roadGroundY,
        carriageSize: 0, carriageX: ajiPos.x, carriageFootY: roadGroundY,
        hpBarX: ajiPos.x - 4, hpBarY: Math.min(mapH - 7, roadGroundY + 3)
      };
    }

    const carriageSize = Math.max(72, unitSz * 2.04);
    const carriageX = Math.min(mapW - carriageSize * 0.46 - 2, ajiPos.x + 6);
    const carriageFootY = roadGroundY;
    const ajiX = Math.max(mapW * 0.58, carriageX - carriageSize * 0.44);
    const ajiFootY = roadGroundY + 1;
    return {
      hasCarriage: true, ajiSize, ajiX, ajiFootY, carriageSize, carriageX, carriageFootY,
      hpBarX: (ajiX + carriageX) * 0.5, hpBarY: Math.min(mapH - 7, roadGroundY + 3)
    };
  }

  /* ==========================================================================
     3. 오라 버프 & 최종 전투 스탯 계산
     ========================================================================== */
  function getGridRowCol(idx) {
    const local = idx % 15;
    return { block: idx < 15 ? 0 : 1, r: Math.floor(local / 5), c: local % 5 };
  }

  function getAdjacentAuraBonuses(idx) {
    let atkPct = 0, spdPct = 0;
    const me = getGridRowCol(idx), synMult = 1 + (state.rlMods.synergyPct || 0);
    for (let j = 0; j < 30; j++) {
      if (j === idx || !state.grid[j]) continue;
      const o = state.grid[j];
      if (o.animalId !== 'lion' && o.animalId !== 'cheetah') continue;
      const pos = getGridRowCol(j);
      if (pos.block === me.block && Math.abs(pos.r - me.r) <= 1 && Math.abs(pos.c - me.c) <= 1) {
        const t = AJI.getTier(o.level);
        if (o.animalId === 'lion') atkPct += (0.12 + t * 0.08) * synMult;
        if (o.animalId === 'cheetah') spdPct += (0.12 + t * 0.08) * synMult;
      }
    }
    return { atkPct, spdPct };
  }

  function getHighestGridUnitUid() {
    let bestUid = -1, bestLv = -1;
    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (u && u.level > bestLv) { bestLv = u.level; bestUid = u.uid; }
    }
    return bestUid;
  }

  function getUnitCombatStats(unit, gridIdx = -1) {
    const def = AJI.ANIMALS[unit.animalId] || AJI.ANIMALS.bear;
    const outBonus = AJI.getOutgameBonuses();
    const mods = state.rlMods;
    const fStep = mods.focusLevels[unit.animalId] || 0;
    let extraDmgPct = mods.allDmgPct, extraSpdPct = outBonus.allSpdPct + mods.allSpdPct;

    if (fStep >= 1) extraDmgPct += 0.15;
    if (fStep >= 2) extraSpdPct += 0.20;
    if (fStep >= 3) { extraDmgPct += 0.50; extraSpdPct += 0.15; }
    if (state.buffs.atk.active > 0) extraDmgPct += (0.40 + outBonus.ajiBuffBonus);
    if (state.buffs.spd.active > 0) extraSpdPct += (0.50 + outBonus.ajiBuffBonus);

    const aura = gridIdx >= 0 ? getAdjacentAuraBonuses(gridIdx) : { atkPct: 0, spdPct: 0 };
    extraDmgPct += aura.atkPct; extraSpdPct += aura.spdPct;

    const isAce = Boolean(mods.aceBoost > 0 && gridIdx >= 0 && unit.uid === getHighestGridUnitUid());
    if (isAce) { extraDmgPct += mods.aceBoost; extraSpdPct += mods.aceBoost; }
    if (unit.frenzyTimer > 0) extraSpdPct += 1.5;

    return {
      atk: AJI.calcAttack(unit.animalId, unit.level, extraDmgPct),
      spd: Math.max(0.2, def.spd * (1 + extraSpdPct)),
      critChance: (mods.critChance || 0) + (unit.animalId === 'wolf' ? 0.25 : 0),
      focusStep: fStep, aura, isAce
    };
  }

  /* ==========================================================================
     4. VFX · A안 스포트라이트 진화 연출 · 5종 몬스터 스폰 · 데미지
     ========================================================================== */
  function showBanner(text, cls = 'tier2', ms = 1900) {
    const banner = document.getElementById('evo-banner');
    if (!banner) return;
    banner.className = `${cls} show`; banner.textContent = text;
    clearTimeout(banner._t);
    banner._t = setTimeout(() => banner.classList.remove('show'), ms);
  }

  function addFloatingText(x, y, text, color = '#fde047', size = 13, style = 'normal') {
    if (state.floatingTexts.length > 34) state.floatingTexts.shift();
    const isBouncy = style === 'crit' || style === 'dmg' || style === 'true';
    const maxLife = style === 'dmg' ? 0.58 : (style === 'crit' ? 0.85 : 0.92);
    state.floatingTexts.push({
      x, y, text, color, size, style, life: maxLife, maxLife,
      vx: isBouncy ? (Math.random() - 0.5) * 36 : 0,
      vy: style === 'crit' ? -68 : (isBouncy ? -52 : -26),
      gravity: isBouncy ? 145 : 0
    });
  }

  function triggerMicroShake(mag = 2.0, dur = 0.08) {
    if (state.shakeMag < mag || state.shakeTime < dur * 0.5) {
      state.shakeMag = Math.max(state.shakeMag, mag);
      state.shakeTime = Math.max(state.shakeTime, dur);
    }
  }

  function spawnParticles(x, y, color, count = 8, speed = 70, opts = null) {
    if (state.particles.length > 240) state.particles.splice(0, Math.min(45, state.particles.length - 195));
    const shape = opts?.shape || 'circle', gravity = opts?.gravity || 0, sizeMult = opts?.sizeMult || 1.0;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = (0.35 + Math.random() * 0.85) * speed, life = 0.32 + Math.random() * 0.36;
      state.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - (gravity > 0 ? 22 : 0),
        r: (2.2 + Math.random() * 2.6) * sizeMult, color, shape, gravity,
        rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 14, life, maxLife: life
      });
    }
  }

  function spawnHitEffect(type, x, y, color, scale = 1.0, angle = 0) {
    if (state.hitEffects.length > 48) state.hitEffects.shift();
    const life = type === 'crack' ? 0.30 : (type === 'slash' ? 0.19 : (type === 'ring' ? 0.21 : 0.14));
    state.hitEffects.push({ type, x, y, color, scale, angle, life, maxLife: life });
  }

  function spawnDeathDebris(x, y, kind = 'goblin') {
    const isBoss = kind === 'boss', isHeavy = kind === 'golem' || kind === 'knight' || kind === 'tank';
    spawnParticles(x, y, '#fbbf24', isBoss ? 14 : (isHeavy ? 6 : 3), isBoss ? 145 : 88, { shape: 'gear', gravity: 185, sizeMult: isBoss ? 1.5 : 1.05 });
    spawnParticles(x, y, kind === 'imp' ? '#c084fc' : '#fef08a', isBoss ? 16 : 5, isBoss ? 135 : 80, { shape: 'spark', sizeMult: isBoss ? 1.3 : 1.0 });
    spawnParticles(x, y, '#cbd5e1', isBoss ? 12 : 4, isBoss ? 95 : 52, { shape: 'circle', sizeMult: isBoss ? 1.4 : 1.0 });
    spawnHitEffect('ring', x, y, isBoss ? '#facc15' : (kind === 'golem' ? '#f97316' : '#fde68a'), isBoss ? 2.4 : (isHeavy ? 1.35 : 0.9));
  }

  // A안 제자리 스포트라이트 진화 연출 시작
  function startSpotlightEvoAnim(zone, index, animalId, fromTier, toTier) {
    let vx = mapW * 0.5, vy = mapH * 0.5;
    if (zone === 'grid' && cellRects[index]) {
      vx = cellRects[index].cx;
      vy = cellRects[index].cy;
    } else if (zone === 'bench') {
      vx = mapW * 0.5;
      vy = mapH * 0.80;
    }
    state.evoAnims.push({
      zone, index, x: vx, y: vy, animalId, fromTier, toTier,
      elapsed: 0, dur: 1.02, morphEnd: 0.60, pulseCount: 0, burstDone: false,
      orbs: Array.from({ length: 14 }, (_, k) => ({
        ang: (Math.PI * 2 * k) / 14 + Math.random() * 0.25,
        r: 58 + Math.random() * 34,
        size: 3.5 + Math.random() * 3.0
      }))
    });
  }

  function drawFourPointStar(g, x, y, r, color, alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.translate(x, y);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4, rad = i % 2 === 0 ? r : r * 0.32;
      if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath(); g.fill(); g.restore();
  }

  // 동물 스프라이트를 순백색 발광 실루엣으로 변환해 그리기 (포켓몬식 변신 점멸)
  function drawAnimalWhiteSilhouette(targetCtx, animalId, tier, cx, footY, drawBox, scaleX, scaleY, glowColor) {
    const box = Math.max(96, Math.ceil(drawBox * 1.55));
    if (silCanvas.width !== box || silCanvas.height !== box) {
      silCanvas.width = box; silCanvas.height = box;
    }
    silCtx.clearRect(0, 0, box, box);
    silCtx.save();
    silCtx.translate(box * 0.5, box * 0.90);
    if (AJI.Sprites?.drawAnimalWithParts) {
      AJI.Sprites.drawAnimalWithParts(silCtx, animalId, tier, -drawBox / 2, -drawBox, drawBox, drawBox, true, true);
    } else {
      AJI.Sprites?.drawDefaultAnimal?.(silCtx, animalId, tier, drawBox * 0.88);
    }
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = '#ffffff';
    silCtx.fillRect(-box, -box, box * 2, box * 2);
    silCtx.restore();

    targetCtx.save();
    targetCtx.translate(cx, footY);
    targetCtx.scale(scaleX, scaleY);
    targetCtx.shadowColor = glowColor;
    targetCtx.shadowBlur = 20;
    targetCtx.drawImage(silCanvas, -box * 0.5, -box * 0.90);
    targetCtx.restore();
  }

  function getHitSfxName(sourceUnit, element) {
    if (!sourceUnit) return element === 'TrueDamage' ? 'hitMagic' : 'hit';
    const aid = sourceUnit.animalId;
    if (aid === 'bear' || aid === 'lion' || aid === 'monkey' || aid === 'turtle') return 'hitHeavy';
    if (aid === 'wolf' || aid === 'hyena' || aid === 'cheetah' || aid === 'rabbit') return 'hitSharp';
    if (aid === 'fox' || aid === 'snake' || aid === 'eagle' || aid === 'otter') return 'hitMagic';
    return 'hit';
  }

  function initCentralBoss() {
    const cfg = state.stageCfg, hud = document.getElementById('boss-hud');
    if (!cfg || !cfg.isBoss) { state.boss = null; hud?.classList.remove('visible', 'final-boss'); return; }
    const isFinal = Boolean(cfg.isFinalBoss);
    state.boss = {
      name: cfg.bossName, isFinalBoss: isFinal, hp: cfg.bossHp, maxHp: cfg.bossHp, defense: cfg.bossDef,
      jumpInterval: cfg.bossJumpInterval || 15, jumpTimer: cfg.bossJumpInterval || 15,
      telegraphTimer: 0, jumpAnim: 0, introTimer: 0.55, auraParticleTimer: 0,
      hitFlash: 0, hitSquash: 0, stunSec: cfg.bossStunSec || 1.5, dead: false
    };
    if (hud) { hud.classList.add('visible'); hud.classList.toggle('final-boss', isFinal); }
    updateBossHUD();
  }

  function triggerBossIntroFX(silent = false) {
    if (!state.boss || state.boss.dead) return;
    const isFinal = state.boss.isFinalBoss;
    state.shakeTime = isFinal ? 0.45 : 0.32; state.shakeMag = isFinal ? 7 : 5;
    state.shockwaves.push({ x: bossPos.x, y: bossPos.y, r: 12, maxR: Math.max(mapW, mapH) * 0.85, color: isFinal ? '192, 132, 252' : '239, 68, 68', life: 0.65, maxLife: 0.65 });
    if (isFinal) state.shockwaves.push({ x: bossPos.x, y: bossPos.y, r: 6, maxR: Math.max(mapW, mapH) * 0.62, color: '250, 204, 21', life: 0.55, maxLife: 0.55 });
    spawnParticles(bossPos.x, bossPos.y, isFinal ? '#facc15' : '#ef4444', isFinal ? 26 : 18, 125);
    if (!silent) playSfx('bossSlam');
    showBanner(isFinal ? `👑 최종보스 각성 강림! [${state.boss.name}]` : `🔥 중간보스 출현! [${state.boss.name}]`, isFinal ? 'tier3' : 'warn', 2400);
  }

  function updateBossHUD() {
    const hud = document.getElementById('boss-hud');
    if (!hud) return;
    if (!state.boss || state.boss.dead) { hud.classList.remove('visible', 'final-boss'); return; }
    hud.classList.add('visible'); hud.classList.toggle('final-boss', state.boss.isFinalBoss);
    const nameEl = document.getElementById('boss-name'), skillEl = document.getElementById('boss-skill-tag');
    const fillEl = document.getElementById('boss-hp-fill'), textEl = document.getElementById('boss-hp-text');
    if (nameEl) nameEl.textContent = state.boss.isFinalBoss ? `👑 [최종] ${state.boss.name}` : `🔥 [중간] ${state.boss.name}`;
    if (skillEl) skillEl.textContent = state.boss.telegraphTimer > 0 ? '⚠️ 점프 임박!' : `점프 스턴 ${Math.ceil(state.boss.jumpTimer)}s`;
    if (fillEl) {
      fillEl.style.width = `${Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100))}%`;
      fillEl.style.background = state.boss.isFinalBoss ? 'linear-gradient(90deg,#7e22ce,#c026d3,#facc15)' : 'linear-gradient(90deg,#b91c1c,#ef4444,#f97316)';
    }
    if (textEl) textEl.textContent = `${Math.ceil(state.boss.hp).toLocaleString()} / ${state.boss.maxHp.toLocaleString()}`;
  }

  function startWave(waveNum) {
    if (waveNum > state.maxWaves) return;
    if (waveNum > 1) {
      if (state.rlMods.waveGold > 0) {
        state.gold += state.rlMods.waveGold;
        addFloatingText(mapW * 0.5, mapH * 0.18, `이자 +${state.rlMods.waveGold}G`, '#fde047', 13);
      }
      let deerHeal = 0;
      for (let i = 0; i < 30; i++) if (state.grid[i]?.animalId === 'deer') deerHeal += 4 + AJI.getTier(state.grid[i].level) * 4;
      if (deerHeal > 0) {
        const healAmt = Math.min(state.ajiMaxHp - state.ajiHp, deerHeal);
        state.ajiHp += healAmt; state.ajiShield = Math.min(50, state.ajiShield + Math.max(0, deerHeal - healAmt));
        const lay = getAjiAndCarriageLayout();
        addFloatingText(lay.ajiX - 8, lay.ajiFootY - 32, `🦌 회복 +${deerHeal}`, '#f472b6', 12);
      }
    }

    state.wave = waveNum; state.waveTimer = WAVE_DURATION; state.waveElapsed = 0;
    const diffMult = (state.stageCfg ? state.stageCfg.diffMult : 1.0) * (1 - Math.min(0.45, state.rlMods.enemyHpDown));
    const count = 8 + Math.floor(waveNum * 0.85);
    const baseHp = Math.round(32 * Math.pow(1.22, waveNum - 1) * diffMult);
    const baseDef = Math.max(0, Math.floor((waveNum - 1) * 2.4) - (state.rlMods.enemyDefDown || 0));
    const baseSpeed = 38 + Math.min(28, waveNum * 0.9);
    const goldReward = 2 + Math.floor(waveNum / 6);

    for (let i = 0; i < count; i++) {
      const kind = typeof AJI.pickWaveMobType === 'function'
        ? AJI.pickWaveMobType(waveNum, i)
        : (waveNum >= 5 && i % 6 === 5 ? 'golem' : (waveNum >= 3 && i % 5 === 4 ? 'mouse' : 'goblin'));
      const spec = getMobSpecSafe(kind);
      const hpVal = Math.max(8, Math.round(baseHp * (spec.hpMult || 1.0)));
      state.spawnQueue.push({
        delay: i * 0.68, kind: spec.id, hp: hpVal, maxHp: hpVal,
        defense: Math.max(0, baseDef + (spec.defAdd || 0)),
        speed: baseSpeed * (spec.spdMult || 1.0),
        gold: goldReward + (spec.goldBonus || 0)
      });
    }

    if (waveNum % 5 === 0) showBanner(`🔥 W${waveNum} 정예 [용광로 거인] 출현!`, 'warn', 1800);
    updateHUD();
    if (waveNum > 1 && (waveNum - 1) % 3 === 0) openRoguelikeModal(waveNum - 1);
  }

  function spawnEnemyFromQueue(spec) {
    const start = getPointOnPath(0), mobDef = getMobSpecSafe(spec.kind);
    state.portalPulse = 1.0;
    state.enemies.push({
      id: uidCounter++, kind: mobDef.id, dist: 0, x: start.x, y: start.y,
      facingDir: 1, // +1: 오른쪽 이동, -1: 왼쪽 이동
      hp: spec.hp, maxHp: spec.maxHp, defense: spec.defense || 0, speed: spec.speed, gold: spec.gold,
      ccResist: mobDef.ccResist || 0, isFloating: Boolean(mobDef.isFloating),
      overheated: false, fxTimer: 0, stunTimer: 0, slowTimer: 0, burnTimer: 0, burnDps: 0,
      armorShred: 0, magicAmp: 0, hitFlash: 0, hitSquash: 0, wobble: Math.random() * Math.PI * 2
    });
  }

  function applyEnemyStun(enemy, sec) {
    if (!enemy || enemy === state.boss) return;
    const eff = sec * (1 - (enemy.ccResist || 0));
    if (eff > 0.08) enemy.stunTimer = Math.max(enemy.stunTimer, eff);
  }

  function applyEnemyKnockback(enemy, distPx) {
    if (!enemy || enemy === state.boss) return;
    const eff = distPx * (1 - (enemy.ccResist || 0));
    if (eff > 1) enemy.dist = Math.max(0, enemy.dist - eff);
  }

  function damageTarget(target, rawDmg, element, sourceUnit = null, critChance = 0, hitOpts = null) {
    if (!target) return;
    const isBoss = Boolean(target === state.boss);
    if ((isBoss && (target.dead || target.hp <= 0)) || (!isBoss && target.hp <= 0)) return;

    const isDot = Boolean(hitOpts?.isDot);
    const tier = sourceUnit ? AJI.getTier(sourceUnit.level) : 1;
    const mods = state.rlMods;
    const isCrit = !isDot && critChance > 0 && Math.random() < critChance;
    let dmgIn = rawDmg * (isCrit ? (sourceUnit?.animalId === 'wolf' && tier === 3 ? 2.6 : 2.0) : 1.0);

    const def = Math.max(0, (target.defense || 0) - (!isBoss ? (target.armorShred || 0) : 0));
    let pen = 0;
    if (element === 'Magic') { pen = mods.magicPenPct || 0; if (!isBoss && target.magicAmp > 0) dmgIn *= (1 + target.magicAmp); }
    else if (element === 'Physical') pen = mods.physPenPct || 0;

    const dmg = Math.max(1, AJI.calcActualDamage(dmgIn, def, element, pen));
    target.hp -= dmg;
    target.hitFlash = isDot ? Math.max(target.hitFlash || 0, 0.06) : 0.13;
    if (!isDot) target.hitSquash = Math.max(target.hitSquash || 0, isBoss ? 0.55 : 1.0);

    if (!isBoss && target.kind === 'golem' && !target.overheated && target.hp > 0) {
      const mDef = getMobSpecSafe('golem');
      if (target.hp / target.maxHp <= (mDef.overheatHpPct || 0.30)) {
        target.overheated = true;
        spawnParticles(target.x, target.y - 8, '#f97316', 10, 75, { shape: 'spark' });
        addFloatingText(target.x, target.y - 24, '🔥 화로 과열!', '#fb923c', 12, 'crit');
      }
    }

    const tx = isBoss ? bossPos.x + (Math.random() - 0.5) * 34 : target.x;
    const ty = isBoss ? bossPos.y - 24 : target.y - 10;

    if (isCrit) {
      playSfx('crit', { tier }); spawnHitEffect('star', tx, ty + 4, '#fde047', 1.15 + tier * 0.2);
      if (tier >= 2) triggerMicroShake(tier === 3 ? 2.8 : 1.7, 0.08);
      addFloatingText(tx, ty - 8, `💥${Math.round(dmg)}`, '#fde047', tier === 3 ? 14.5 : 12.5, 'crit');
    } else if (!isDot) {
      playSfx(getHitSfxName(sourceUnit, element), { tier });
      if (state.floatingTexts.length < 22) {
        const numCol = element === 'TrueDamage' ? '#ff9ec9' : (element === 'Magic' ? '#c4b5fd' : '#f8fafc');
        addFloatingText(tx + (Math.random() - 0.5) * 12, ty - 4, `${element === 'TrueDamage' ? '✦' : ''}${Math.round(dmg)}`, numCol, tier === 3 ? 11.5 : (tier === 2 ? 10.5 : 9.5), element === 'TrueDamage' ? 'true' : 'dmg');
      }
    }

    if (!isBoss && mods.executePct > 0 && target.hp > 0 && target.hp / target.maxHp <= mods.executePct) {
      target.hp = 0; spawnHitEffect('slash', target.x, target.y, '#f87171', 1.35, -0.6);
      addFloatingText(target.x, target.y - 18, '☠️ 처형!', '#f87171', 11.5, 'crit');
    }

    if (sourceUnit?.animalId === 'cat' && !isDot) {
      const gain = tier === 3 ? 4 : (tier === 2 ? 2 : 1);
      state.gold += gain;
      const gx = isBoss ? bossPos.x : target.x, gy = isBoss ? bossPos.y - 26 : target.y - 14;
      addFloatingText(gx, gy, `+${gain}G`, '#fde047', 11); playSfx('coin');
      if (tier === 3 && Math.random() < 0.04) { AJI.Save.data.ajiCoin += 1; AJI.Save.save(); addFloatingText(gx, gy - 12, '+1 아지코인!', '#7dd3fc', 11); }
    }

    if (!sourceUnit && element === 'TrueDamage' && mods.ajiGoldCh > 0 && Math.random() < mods.ajiGoldCh) {
      state.gold += 1;
      addFloatingText(isBoss ? bossPos.x : target.x, (isBoss ? bossPos.y : target.y) - 10, '+1G', '#fde047', 11);
    }

    if (isBoss) {
      if (target.hp <= 0) {
        target.hp = 0; target.dead = true;
        state.hitstopTimer = 0.09; state.shakeTime = 0.55; state.shakeMag = 9;
        spawnDeathDebris(bossPos.x, bossPos.y, 'boss');
        spawnParticles(bossPos.x, bossPos.y, target.isFinalBoss ? '#c084fc' : '#ef4444', 28, 130);
        updateBossHUD(); triggerEndGame(true);
      }
    } else if (target.hp <= 0) {
      const g = target.gold + (mods.killBonusCh > 0 && Math.random() < mods.killBonusCh ? 1 : 0);
      state.gold += g; playSfx('killPop'); spawnDeathDebris(target.x, target.y, target.kind);
      addFloatingText(target.x, target.y - 8, `+${g}G`, '#fbbf24', 11);
      if (sourceUnit?.animalId === 'hyena' && tier === 3) sourceUnit.frenzyTimer = 3.0;
    }
  }

  /* ==========================================================================
     5. 로그라이크 3택 모달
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
    return [...AJI.buildFocusTraits(state.deck, state.rlMods.focusLevels).filter(t => t.rarity === rarity), ...commonPool];
  }

  function roll3ChoicesOfRarity(rarity) {
    const pool = getEligibleTraitPool(rarity), shuffle = arr => [...arr].sort(() => Math.random() - 0.5);
    const sFocus = shuffle(pool.filter(t => t.isFocus)), sGen = shuffle(pool.filter(t => !t.isFocus)), picks = [];
    if (sFocus.length > 0 && Math.random() < 0.72) picks.push(sFocus.shift());
    const combined = shuffle([...sFocus, ...sGen]);
    while (picks.length < 3 && combined.length > 0) {
      const next = combined.shift();
      if (!picks.some(p => p.id === next.id)) picks.push(next);
    }
    return picks;
  }

  function openRoguelikeModal(clearedWave = state.wave) {
    if (state.gameOver || state.victory) return;
    state.rlOpen = true; state.modalPaused = true; state.paused = true;
    state.rlCurrentRarity = AJI.rollRoguelikeRarity(clearedWave);
    state.rlCurrentChoices = roll3ChoicesOfRarity(state.rlCurrentRarity);
    const wt = document.getElementById('rl-wave-tag');
    if (wt) wt.textContent = `W${clearedWave} 돌파`;
    renderRoguelikeModal();
    document.getElementById('roguelike-modal')?.classList.add('open');
  }

  function renderRoguelikeModal() {
    const rarity = state.rlCurrentRarity, meta = AJI.RL_RARITY_META[rarity] || AJI.RL_RARITY_META.common;
    const badge = document.getElementById('rl-rarity-badge');
    if (badge) { badge.className = `rarity-badge ${rarity}`; badge.textContent = `${meta.icon} ${meta.label}`; }
    const sub = document.getElementById('rl-subtitle');
    if (sub) sub.textContent = `[${meta.label}] 등급 특성 3개 중 1개를 선택하세요! (보유 ${Math.floor(state.gold)}G)`;

    const listEl = document.getElementById('rl-cards');
    if (listEl) {
      listEl.innerHTML = '';
      state.rlCurrentChoices.forEach((tr, idx) => {
        const btn = document.createElement('button');
        btn.className = `rl-choice-card ${tr.rarity}`;
        const tag = tr.isFocus ? `<span class="rl-choice-tag">🎯 집중 육성 ${tr.step}단계</span>` : `<span class="rl-choice-tag">${meta.label} 일반</span>`;
        btn.innerHTML = `<div class="rl-choice-top"><span class="rl-choice-name">${tr.name}</span>${tag}</div><div class="rl-choice-desc">${tr.desc}</div>`;
        btn.addEventListener('click', () => applyRoguelikeChoice(idx));
        listEl.appendChild(btn);
      });
    }
    const ownedEl = document.getElementById('rl-owned-summary');
    if (ownedEl) {
      const recent = state.rlMods.pickedNames.slice(-5);
      ownedEl.textContent = recent.length ? `보유 특성(${state.rlMods.pickedNames.length}개): ${recent.join(' · ')}` : '아직 획득한 특성이 없습니다.';
    }
    const rerollBtn = document.getElementById('btn-rl-reroll');
    if (rerollBtn) { rerollBtn.textContent = `🎲 동일 등급(${meta.label}) 리롤 (${RL_REROLL_COST}G)`; rerollBtn.disabled = state.gold < RL_REROLL_COST; }
  }

  function rerollRoguelike() {
    if (!state.rlOpen || state.gold < RL_REROLL_COST) { playSfx('error'); return; }
    state.gold -= RL_REROLL_COST; playSfx('click');
    state.rlCurrentChoices = roll3ChoicesOfRarity(state.rlCurrentRarity);
    renderRoguelikeModal(); updateHUD();
  }

  function applyRoguelikeChoice(index) {
    const tr = state.rlCurrentChoices[index];
    if (!tr) return;
    const m = state.rlMods; m.pickedNames.push(tr.name);
    switch (tr.type) {
      case 'focusTree': m.focusLevels[tr.animalId] = Math.max(m.focusLevels[tr.animalId] || 0, tr.step); if (AJI.Slot) AJI.Slot.focusAnimalId = tr.animalId; break;
      case 'spinDiscount': m.spinDiscount += tr.val; break;
      case 'ajiMaxHp': state.ajiMaxHp += tr.val; state.ajiHp = Math.min(state.ajiMaxHp, state.ajiHp + tr.val); break;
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
      case 'freeSlotUp': AJI.Slot?.upgrade?.(true); break;
      case 'freeUnlock': {
        const li = state.lockedCells.findIndex(Boolean);
        if (li >= 0) { state.lockedCells[li] = false; const r = cellRects[li]; if (r) { spawnParticles(r.cx, r.cy, '#4ade80', 16, 95); addFloatingText(r.cx, r.cy, '🔓 무료 해금!', '#4ade80', 14); } }
        break;
      }
      case 'cloneBench': {
        const cand = state.bench.find(u => u && u.level >= tr.val && u.level <= tr.val2) || state.grid.find(u => u && u.level >= tr.val && u.level <= tr.val2);
        spawnToBench(cand ? cand.animalId : state.deck[Math.floor(Math.random() * state.deck.length)], cand ? cand.level : tr.val);
        break;
      }
      case 'spawnRandom': spawnToBench(state.deck[Math.floor(Math.random() * state.deck.length)], tr.val); break;
      case 'forceEvo5': {
        const cands = []; for (let i = 0; i < 30; i++) if (state.grid[i] && state.grid[i].level < 5) cands.push(i);
        if (cands.length) {
          const pi = cands[Math.floor(Math.random() * cands.length)];
          const u = state.grid[pi], oldT = AJI.getTier(u.level);
          u.level = 5; u.popAnim = 1.0;
          startSpotlightEvoAnim('grid', pi, u.animalId, oldT, 2);
        }
        break;
      }
    }
    document.getElementById('roguelike-modal')?.classList.remove('open');
    state.rlOpen = false; state.modalPaused = false; setPaused(false);
    playSfx(tr.rarity === 'legendary' ? 'jackpot' : 'upgrade');
    renderBench(); updateInspector(); updateHUD();
    showBanner(`✨ 특성 획득: [${tr.name}]`, tr.rarity === 'legendary' ? 'tier3' : 'tier2', 1800);
  }

  /* ==========================================================================
     6. 전투 시뮬레이션 루프
     ========================================================================== */
  function activateAjiBuff(type) {
    if (state.paused || state.gameOver || state.victory) return;
    const b = state.buffs[type];
    if (b.cd > 0) return;
    if (state.gold < b.cost) { playSfx('error'); showBanner(`골드 부족! (${b.cost}G 필요)`, 'warn', 1400); return; }
    state.gold -= b.cost; b.active = b.dur; b.cd = b.maxCd; state.ajiRecoil = 1.0; playSfx('buff');
    const lay = getAjiAndCarriageLayout(), isAtk = type === 'atk', pct = Math.round(((isAtk ? 0.40 : 0.50) + AJI.getOutgameBonuses().ajiBuffBonus) * 100);
    state.shockwaves.push({ x: lay.ajiX, y: lay.ajiFootY - 18, r: 12, maxR: Math.max(mapW, mapH) * 1.15, color: isAtk ? '239, 68, 68' : '56, 189, 248', life: 0.65, maxLife: 0.65 });
    spawnParticles(lay.ajiX, lay.ajiFootY - 18, isAtk ? '#f87171' : '#38bdf8', 16, 110);
    addFloatingText(lay.ajiX - 10, lay.ajiFootY - 36, isAtk ? `⚔️ 공+${pct}%!` : `⚡ 공속+${pct}%!`, isAtk ? '#fca5a5' : '#7dd3fc', 14);
    updateHUD();
  }

  function updateSimulation(dt) {
    state.time += dt;
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.portalPulse > 0) state.portalPulse = Math.max(0, state.portalPulse - dt * 2.8);

    // A안 제자리 스포트라이트 진화 연출 업데이트
    for (let i = state.evoAnims.length - 1; i >= 0; i--) {
      const ev = state.evoAnims[i];
      ev.elapsed += dt;
      const isT3 = ev.toTier === 3;
      if (ev.elapsed < ev.morphEnd) {
        const pRatio = ev.elapsed / ev.morphEnd;
        const targetPulses = Math.floor(Math.pow(pRatio, 1.5) * 6);
        while (ev.pulseCount < targetPulses) {
          playSfx('reelStop', { col: ev.pulseCount % 3 });
          ev.pulseCount++;
        }
      } else if (!ev.burstDone) {
        ev.burstDone = true;
        playSfx(isT3 ? 'evo3' : 'evo2');
        state.shakeTime = isT3 ? 0.34 : 0.24;
        state.shakeMag = isT3 ? 6.5 : 4.2;
        if (isT3) state.hitstopTimer = 0.05;

        const rgb = isT3 ? '250, 204, 21' : '56, 189, 248';
        state.lightPillars.push({ x: ev.x, y: ev.y, width: isT3 ? 64 : 48, rgb, life: 0.60, maxLife: 0.60 });
        state.lightPillars.push({ x: ev.x, y: ev.y, width: isT3 ? 28 : 20, rgb: '255, 255, 255', life: 0.44, maxLife: 0.44 });
        state.shockwaves.push({ x: ev.x, y: ev.y, r: 8, maxR: isT3 ? 130 : 100, color: rgb, life: 0.46, maxLife: 0.46 });
        state.shockwaves.push({ x: ev.x, y: ev.y, r: 4, maxR: isT3 ? 85 : 64, color: '255, 255, 255', life: 0.34, maxLife: 0.34 });
        spawnParticles(ev.x, ev.y - 10, isT3 ? '#fde047' : '#38bdf8', isT3 ? 28 : 20, 130, { shape: 'star', sizeMult: 1.35 });
        spawnParticles(ev.x, ev.y - 10, '#ffffff', 10, 105, { shape: 'spark', sizeMult: 1.15 });

        const evoName = (AJI.ANIMALS[ev.animalId]?.names?.[ev.toTier - 1]) || '진화!';
        showBanner(isT3 ? `👑 3단 최종 진화! [${evoName}] 👑` : `✨ 2단 진화! [${evoName}] ✨`, isT3 ? 'tier3' : 'tier2', 2200);
      }
      if (ev.elapsed >= ev.dur) state.evoAnims.splice(i, 1);
    }

    ['atk', 'spd'].forEach(k => {
      if (state.buffs[k].active > 0) state.buffs[k].active = Math.max(0, state.buffs[k].active - dt);
      if (state.buffs[k].cd > 0) state.buffs[k].cd = Math.max(0, state.buffs[k].cd - dt);
    });

    if (state.rlMods.frostWave) {
      state.frostTimer -= dt;
      if (state.frostTimer <= 0) {
        state.frostTimer = 15;
        state.enemies.forEach(e => applyEnemyStun(e, 1.5));
        state.shockwaves.push({ x: mapW * 0.5, y: mapH * 0.5, r: 10, maxR: Math.max(mapW, mapH) * 0.9, color: '125, 211, 252', life: 0.55, maxLife: 0.55 });
        addFloatingText(mapW * 0.5, mapH * 0.32, '❄️ 한파 주의보! 전체 기절', '#7dd3fc', 14);
      }
    }

    if (state.wave <= state.maxWaves) {
      state.waveElapsed += dt; state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wave < state.maxWaves) startWave(state.wave + 1);
        else if (state.boss && !state.boss.dead) { triggerEndGame(false, '⏱️ 30웨이브 타임오버! 보스를 제한 시간 내에 처치하지 못했습니다.'); return; }
        else if (state.enemies.length === 0 && state.spawnQueue.length === 0) { triggerEndGame(true); return; }
      }
    }

    if (state.boss && !state.boss.dead) {
      const b = state.boss;
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.hitSquash > 0) b.hitSquash = Math.max(0, b.hitSquash - dt * 6);
      if (b.introTimer > 0) b.introTimer = Math.max(0, b.introTimer - dt);
      if (b.jumpAnim > 0) b.jumpAnim = Math.max(0, b.jumpAnim - dt * 2.2);

      b.auraParticleTimer -= dt;
      if (b.auraParticleTimer <= 0) {
        b.auraParticleTimer = b.isFinalBoss ? 0.13 : 0.22;
        const spread = b.isFinalBoss ? 44 : 34;
        state.particles.push({
          x: bossPos.x + (Math.random() - 0.5) * spread * 2, y: bossPos.y + 14 + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 14, vy: -(28 + Math.random() * 34),
          r: b.isFinalBoss ? (2.2 + Math.random() * 2.2) : (1.8 + Math.random() * 1.8),
          color: b.isFinalBoss ? (Math.random() < 0.5 ? '#facc15' : '#c084fc') : (Math.random() < 0.5 ? '#fb923c' : '#ef4444'),
          life: 0.55 + Math.random() * 0.35, maxLife: 0.9
        });
      }

      if (b.telegraphTimer > 0) {
        b.telegraphTimer -= dt;
        if (b.telegraphTimer <= 0) {
          b.jumpAnim = 1.0; b.jumpTimer = b.jumpInterval;
          state.shakeTime = 0.45; state.shakeMag = b.isFinalBoss ? 8 : 6.5;
          state.shockwaves.push({ x: bossPos.x, y: bossPos.y, r: 16, maxR: Math.max(mapW, mapH) * 0.98, color: b.isFinalBoss ? '192, 132, 252' : '239, 68, 68', life: 0.58, maxLife: 0.58 });
          state.shockwaves.push({ x: bossPos.x, y: bossPos.y, r: 8, maxR: Math.max(mapW, mapH) * 0.65, color: b.isFinalBoss ? '250, 204, 21' : '251, 146, 60', life: 0.45, maxLife: 0.45 });
          spawnParticles(bossPos.x, bossPos.y, b.isFinalBoss ? '#facc15' : '#ef4444', 24, 135);
          playSfx('bossSlam');
          addFloatingText(bossPos.x, bossPos.y - 44, `💥 보스 점프! 전체 타워 ${b.stunSec}s 스턴!`, '#fca5a5', 13);
          for (let i = 0; i < 30; i++) if (state.grid[i]) state.grid[i].stunTimer = Math.max(state.grid[i].stunTimer, b.stunSec);
        }
      } else {
        b.jumpTimer -= dt;
        if (b.jumpTimer <= 0) { b.telegraphTimer = 1.15; playSfx('bossWarn'); showBanner('⚠️ 보스 점프 예고! 곧 충격파가 발생합니다!', 'warn', 1100); }
      }
      updateBossHUD();
    }

    for (let i = state.spawnQueue.length - 1; i >= 0; i--) {
      state.spawnQueue[i].delay -= dt;
      if (state.spawnQueue[i].delay <= 0) { spawnEnemyFromQueue(state.spawnQueue[i]); state.spawnQueue.splice(i, 1); }
    }

    const auras = [], synMult = 1 + (state.rlMods.synergyPct || 0);
    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u || u.stunTimer > 0) continue;
      if (u.animalId === 'turtle' || u.animalId === 'otter') {
        const r = cellRects[i];
        if (r) auras.push({ type: u.animalId, x: r.cx, y: r.cy, range: getTowerRangePx(u.animalId, u.level), tier: AJI.getTier(u.level) });
      }
    }

    const globalSlow = state.rlMods.enemySlowPct || 0;
    const lay = getAjiAndCarriageLayout();
    const reachCutDist = lay.hasCarriage ? Math.max(8, ajiPos.x - lay.ajiX + 10) : 8;

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.hitSquash > 0) e.hitSquash = Math.max(0, e.hitSquash - dt * 7);

      e.fxTimer -= dt;
      if (e.fxTimer <= 0) {
        if (e.kind === 'mouse') { e.fxTimer = 0.24; spawnParticles(e.x, e.y - 8, 'rgba(241, 245, 249, 0.85)', 1, 18, { sizeMult: 0.75 }); }
        else if (e.kind === 'golem' && e.overheated) { e.fxTimer = 0.14; spawnParticles(e.x, e.y - 12, '#fb923c', 1, 32, { shape: 'spark', sizeMult: 0.85 }); }
        else e.fxTimer = 0.5;
      }

      e.armorShred = 0; e.magicAmp = 0;
      let auraSlow = 0;
      for (const a of auras) {
        if (Math.hypot(e.x - a.x, e.y - a.y) <= a.range) {
          if (a.type === 'turtle') e.armorShred = Math.max(e.armorShred, (8 + a.tier * 6) * synMult);
          if (a.type === 'otter') { e.magicAmp = Math.max(e.magicAmp, (0.15 + a.tier * 0.10) * synMult); auraSlow = Math.max(auraSlow, 0.22 * synMult); }
        }
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        damageTarget(e, e.burnDps * dt, 'Magic', null, 0, { isDot: true });
        if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
      }

      if (e.stunTimer > 0) e.stunTimer -= dt;
      else {
        const slowMult = Math.max(0.32, (e.slowTimer > 0 ? 0.58 : 1.0) - auraSlow - globalSlow);
        if (e.slowTimer > 0) e.slowTimer -= dt;
        const heatMult = e.overheated ? (getMobSpecSafe('golem').overheatSpdMult || 1.45) : 1.0;
        e.dist += e.speed * slowMult * heatMult * dt;
        const pt = getPointOnPath(e.dist);
        e.x = pt.x; e.y = pt.y;
        // 가로 이동 시 진행 방향 업데이트 (세로 구간에서는 직전 가로 방향 유지)
        if (Math.abs(pt.dirX) > 2) e.facingDir = pt.dirX > 0 ? 1 : -1;
      }

      if (e.dist >= totalPathLen - reachCutDist) {
        let dmgToAji = e.kind === 'golem' ? 12 : (e.kind === 'knight' ? 7 : 5);
        if (state.ajiShield > 0) { const ab = Math.min(state.ajiShield, dmgToAji); state.ajiShield -= ab; dmgToAji -= ab; }
        state.ajiHp = Math.max(0, state.ajiHp - dmgToAji);
        state.shakeTime = 0.18; state.shakeMag = 4;
        spawnParticles(lay.ajiX, lay.ajiFootY - 16, '#ff7eb6', 10, 80);
        addFloatingText(lay.ajiX - 8, lay.ajiFootY - 32, `-${dmgToAji} ❤️`, '#f87171', 13);
        state.enemies.splice(i, 1);
        if (state.ajiHp <= 0) triggerEndGame(false);
      }
    }

    state.ajiCooldown -= dt;
    if (state.ajiRecoil > 0) state.ajiRecoil = Math.max(0, state.ajiRecoil - dt * 5);
    if (state.ajiCooldown <= 0) {
      let best = null, bestDist = -1;
      const ajiRange = Math.max(mapW, mapH) * 0.68;
      for (const e of state.enemies) if (e.hp > 0 && Math.hypot(e.x - lay.ajiX, e.y - lay.ajiFootY) <= ajiRange && e.dist > bestDist) { bestDist = e.dist; best = e; }
      if (!best && state.boss && !state.boss.dead) best = state.boss;
      if (best) {
        const outB = AJI.getOutgameBonuses();
        const ajiDmg = (14 + state.wave * 2 + outB.ajiDmgBonus + state.rlMods.ajiDmgAdd) * (1 + outB.ajiDmgPct) * state.rlMods.ajiDmgMult;
        state.ajiCooldown = 0.85; state.ajiRecoil = 1.0; playSfx('jelly');
        const sx = lay.ajiX, sy = lay.ajiFootY - lay.ajiSize * 0.45;
        const btx = best === state.boss ? bossPos.x : best.x, bty = best === state.boss ? bossPos.y : best.y;
        state.projectiles.push({
          type: 'jelly', x: sx, y: sy, prevX: sx, prevY: sy, angle: Math.atan2(bty - sy, btx - sx), tier: 2, spin: 0,
          target: best, isBossTarget: best === state.boss, speed: 350, dmg: ajiDmg, element: 'TrueDamage', color: '#ff7eb6', critChance: state.rlMods.critChance
        });
      }
    }

    const rangeUnit = getRangeUnitPx(), extraT = state.rlMods.extraTarget || 0;
    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u) continue;
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 5);
      if (u.lungeX || u.lungeY) {
        const d = Math.max(0, 1 - dt * 11); u.lungeX *= d; u.lungeY *= d;
        if (Math.abs(u.lungeX) < 0.08) u.lungeX = 0; if (Math.abs(u.lungeY) < 0.08) u.lungeY = 0;
      }
      if (u.popAnim > 0) u.popAnim = Math.max(0, u.popAnim - dt * 3.2);
      if (u.frenzyTimer > 0) u.frenzyTimer = Math.max(0, u.frenzyTimer - dt);
      if (u.stunTimer > 0) { u.stunTimer = Math.max(0, u.stunTimer - dt); continue; }

      const tier = AJI.getTier(u.level), stats = getUnitCombatStats(u, i);
      if (stats.atk <= 0) continue;
      u.cooldown -= dt;
      if (u.cooldown > 0) continue;

      const rect = cellRects[i];
      if (!rect) continue;
      const rangePx = getTowerRangePx(u.animalId, u.level);
      const inRange = state.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - rect.cx, e.y - rect.cy) <= rangePx);
      const bossInRange = state.boss && !state.boss.dead && Math.hypot(bossPos.x - rect.cx, bossPos.y - rect.cy) <= rangePx + (state.boss.isFinalBoss ? 50 : 44);
      if (inRange.length === 0 && !bossInRange) continue;

      if (u.animalId === 'hyena') inRange.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
      else inRange.sort((a, b) => b.dist - a.dist);

      const targets = [...inRange];
      if (bossInRange) { if (u.animalId === 'wolf') targets.unshift(state.boss); else targets.push(state.boss); }

      const dmg = stats.atk;
      u.cooldown = 1 / stats.spd; u.recoil = 1.0;

      const leadT = targets[0], ltx = leadT === state.boss ? bossPos.x : leadT.x, lty = leadT === state.boss ? bossPos.y : leadT.y;
      const lDist = Math.max(1, Math.hypot(ltx - rect.cx, lty - rect.cy)), lungeDist = tier === 3 ? 6.5 : (tier === 2 ? 5.0 : 3.8);
      u.lungeX = ((ltx - rect.cx) / lDist) * lungeDist; u.lungeY = ((lty - rect.cy) / lDist) * lungeDist;

      const pushProj = (type, tgt, speed, pDmg, elem, color, extra = {}) => {
        const ptx = tgt === state.boss ? bossPos.x : tgt.x, pty = tgt === state.boss ? bossPos.y : tgt.y;
        state.projectiles.push(Object.assign({
          type, x: rect.cx, y: rect.cy, prevX: rect.cx, prevY: rect.cy, angle: Math.atan2(pty - rect.cy, ptx - rect.cx),
          tier, spin: 0, target: tgt, isBossTarget: tgt === state.boss, speed, dmg: pDmg, element: elem, color, sourceUnit: u, critChance: stats.critChance
        }, extra));
      };

      if (u.animalId === 'bear' || u.animalId === 'lion') {
        const stunCh = tier === 3 ? 0.25 : (tier === 2 ? 0.20 : 0.10);
        state.shockwaves.push({ x: rect.cx, y: rect.cy, r: 8, maxR: rangePx, color: tier === 3 ? '253, 224, 71' : '245, 158, 11', life: 0.24, maxLife: 0.24 });
        if (tier >= 2) state.shockwaves.push({ x: rect.cx, y: rect.cy, r: 4, maxR: rangePx * 0.65, color: '255, 255, 255', life: 0.18, maxLife: 0.18 });
        spawnHitEffect('crack', rect.cx, rect.cy + 4, tier === 3 ? '#fde047' : '#f59e0b', 0.85 + tier * 0.22);
        spawnParticles(rect.cx, rect.cy, '#fbbf24', 6 + tier * 3, 65 + tier * 15, { shape: 'spark' });
        triggerMicroShake(tier === 3 ? 3.2 : (tier === 2 ? 1.8 : 1.0), 0.08);
        for (const t of targets) {
          damageTarget(t, dmg, 'Physical', u, stats.critChance);
          spawnHitEffect('star', t === state.boss ? bossPos.x : t.x, t === state.boss ? bossPos.y : t.y, '#fde047', 0.8 + tier * 0.16);
          if (t !== state.boss && Math.random() < stunCh) applyEnemyStun(t, 0.8);
        }
      } else if (u.animalId === 'rabbit') {
        const shots = (tier === 3 ? 3 : (tier === 2 ? 2 : 1)) + extraT;
        for (let s = 0; s < shots; s++) pushProj('arrow', targets[s % targets.length], 410, dmg * (shots > 1 ? 0.68 : 1), 'Physical', '#f472b6');
      } else if (u.animalId === 'fox') {
        for (const tgt of targets.slice(0, (tier === 3 ? 5 : (tier === 2 ? 3 : 2)) + extraT)) pushProj('fire', tgt, 305, dmg, 'Magic', '#fb923c', { burnDps: dmg * 0.35 });
      } else if (u.animalId === 'snake') {
        const f = targets[0], hx = f === state.boss ? bossPos.x : f.x, hy = f === state.boss ? bossPos.y : f.y;
        playSfx('hitMagic', { tier }); spawnHitEffect('ring', hx, hy, '#4ade80', 0.9 + tier * 0.2);
        state.hazards.push({ type: 'poison', x: hx, y: hy, radius: rangeUnit * (tier === 3 ? 1.55 : 0.95) * (1 + state.rlMods.synergyPct * 0.5), life: 2.2, tick: 0, dmg: dmg * 0.55, root: tier === 3, sourceUnit: u, critChance: stats.critChance });
      } else if (u.animalId === 'cat' || u.animalId === 'wolf' || u.animalId === 'hyena' || u.animalId === 'cheetah') {
        const col = u.animalId === 'cat' ? '#fde047' : (u.animalId === 'wolf' ? '#e2e8f0' : '#f59e0b');
        for (let s = 0; s < Math.min(1 + extraT, targets.length); s++) pushProj(u.animalId === 'cat' ? 'coin' : 'slash', targets[s], 385, dmg, 'Physical', col);
      } else if (u.animalId === 'hedgehog') {
        const f = targets[0], hx = f === state.boss ? bossPos.x : f.x, hy = f === state.boss ? bossPos.y : f.y;
        playSfx('hitSharp', { tier }); spawnHitEffect('ring', hx, hy, '#818cf8', 0.85 + tier * 0.18);
        state.hazards.push({ type: 'spikes', x: hx, y: hy, radius: rangeUnit * 0.92, life: 2.6, tick: 0, dmg: dmg * 0.52, explode: tier === 3, explodeDmg: dmg * 1.6, sourceUnit: u, critChance: stats.critChance });
      } else if (u.animalId === 'eagle') {
        for (const tgt of [...targets].sort(() => Math.random() - 0.5).slice(0, (tier === 3 ? 8 : (tier === 2 ? 4 : 2)) + extraT)) pushProj('wind', tgt, 360, dmg, 'Magic', '#7dd3fc', { knockback: 14 });
      } else if (u.animalId === 'monkey' || u.animalId === 'turtle' || u.animalId === 'otter') {
        pushProj('orb', targets[0], 310, dmg, u.animalId === 'turtle' ? 'Physical' : 'Magic', u.animalId === 'monkey' ? '#f59e0b' : (u.animalId === 'turtle' ? '#2dd4bf' : '#38bdf8'), { splashRadius: rangeUnit * 1.15 });
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (!p.target || (p.isBossTarget ? p.target.dead : p.target.hp <= 0)) { state.projectiles.splice(i, 1); continue; }
      const tx = p.isBossTarget ? bossPos.x : p.target.x, ty = p.isBossTarget ? bossPos.y : p.target.y;
      const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy);
      p.angle = Math.atan2(dy, dx); p.spin = (p.spin || 0) + dt * 16;

      if (dist <= p.speed * dt + 8) {
        const pTier = p.tier || 1;
        if (p.splashRadius) {
          const rgb = p.color === '#f59e0b' ? '245, 158, 11' : (p.color === '#2dd4bf' ? '45, 212, 191' : '56, 189, 248');
          state.shockwaves.push({ x: tx, y: ty, r: 6, maxR: p.splashRadius, color: rgb, life: 0.24, maxLife: 0.24 });
          spawnHitEffect('ring', tx, ty, p.color, 1.05 + pTier * 0.22); spawnHitEffect('star', tx, ty, '#ffffff', 0.9 + pTier * 0.16);
          spawnParticles(tx, ty, p.color, 10 + pTier * 2, 85, { shape: 'spark' }); playSfx('hazardBurst');
          if (pTier >= 2) triggerMicroShake(pTier === 3 ? 2.6 : 1.5, 0.08);
          state.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - tx, e.y - ty) <= p.splashRadius) damageTarget(e, p.dmg, p.element, p.sourceUnit, p.critChance); });
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - tx, bossPos.y - ty) <= p.splashRadius + 42) damageTarget(state.boss, p.dmg, p.element, p.sourceUnit, p.critChance);
        } else {
          damageTarget(p.target, p.dmg, p.element, p.sourceUnit, p.critChance);
          if (p.type === 'slash') { spawnHitEffect('slash', tx, ty, p.color, 0.9 + pTier * 0.24, p.angle + 0.55); if (pTier >= 3) { spawnHitEffect('slash', tx, ty, '#fde047', 1.15, p.angle - 0.55); triggerMicroShake(1.6, 0.06); } }
          else if (p.type === 'fire') { spawnHitEffect('ring', tx, ty, '#fb923c', 0.8 + pTier * 0.2); spawnHitEffect('star', tx, ty, '#fef08a', 0.75 + pTier * 0.15); }
          else if (p.type === 'jelly') { spawnHitEffect('ring', tx, ty, '#ff7eb6', 0.95); spawnHitEffect('star', tx, ty, '#ffffff', 0.85); }
          else spawnHitEffect('star', tx, ty, p.color, 0.75 + pTier * 0.16, p.angle);
        }
        if (!p.isBossTarget) {
          if (p.burnDps) { p.target.burnTimer = 2.5; p.target.burnDps = Math.max(p.target.burnDps, p.burnDps); }
          if (p.knockback) applyEnemyKnockback(p.target, p.knockback);
        }
        spawnParticles(tx, ty, p.color, p.type === 'jelly' ? 8 : (3 + pTier), 60, { shape: p.type === 'arrow' || p.type === 'slash' ? 'spark' : 'circle' });
        state.projectiles.splice(i, 1);
      } else {
        p.prevX = p.x; p.prevY = p.y; p.x += (dx / dist) * p.speed * dt; p.y += (dy / dist) * p.speed * dt;
        if (p.type === 'fire' && Math.random() < 0.35) spawnParticles(p.x, p.y, '#fde047', 1, 20, { sizeMult: 0.65 });
      }
    }

    for (let i = state.hazards.length - 1; i >= 0; i--) {
      const h = state.hazards[i];
      h.life -= dt; h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.5;
        for (const e of state.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= h.radius) {
            damageTarget(e, h.dmg, h.type === 'poison' ? 'Magic' : 'Physical', h.sourceUnit, h.critChance, { isDot: true });
            if (h.type === 'spikes') e.slowTimer = Math.max(e.slowTimer, 0.7);
            if (h.root) applyEnemyStun(e, 0.5);
          }
        }
        if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius + 42) {
          damageTarget(state.boss, h.dmg, h.type === 'poison' ? 'Magic' : 'Physical', h.sourceUnit, h.critChance, { isDot: true });
        }
      }
      if (h.life <= 0) {
        if (h.explode) {
          playSfx('hazardBurst'); triggerMicroShake(2.8, 0.1);
          state.shockwaves.push({ x: h.x, y: h.y, r: 8, maxR: h.radius * 1.45, color: '129, 140, 248', life: 0.28, maxLife: 0.28 });
          spawnHitEffect('ring', h.x, h.y, '#a5b4fc', 1.45); spawnParticles(h.x, h.y, '#818cf8', 16, 105, { shape: 'spark' });
          state.enemies.forEach(e => { if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= h.radius * 1.4) damageTarget(e, h.explodeDmg, 'Physical', h.sourceUnit, h.critChance); });
          if (state.boss && !state.boss.dead && Math.hypot(bossPos.x - h.x, bossPos.y - h.y) <= h.radius * 1.4 + 42) damageTarget(state.boss, h.explodeDmg, 'Physical', h.sourceUnit, h.critChance);
        }
        state.hazards.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.vrot) pt.rot += pt.vrot * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.hitEffects.length - 1; i >= 0; i--) { state.hitEffects[i].life -= dt; if (state.hitEffects[i].life <= 0) state.hitEffects.splice(i, 1); }
    for (let i = state.lightPillars.length - 1; i >= 0; i--) { state.lightPillars[i].life -= dt; if (state.lightPillars[i].life <= 0) state.lightPillars.splice(i, 1); }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) { const sw = state.shockwaves[i]; sw.life -= dt; sw.r = sw.maxR * (1 - sw.life / sw.maxLife); if (sw.life <= 0) state.shockwaves.splice(i, 1); }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      if (ft.gravity) ft.vy += ft.gravity * dt;
      ft.x += (ft.vx || 0) * dt; ft.y += ft.vy * dt; ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  /* ==========================================================================
     7. 보스 오라 & HD 전장 캔버스 렌더링 (바닥 링 제거 · 몹 좌우 반전 · A안 진화)
     ========================================================================== */
  function drawBossGroundAura(b, bossSize) {
    const isFinal = b.isFinalBoss, pulse = 0.5 + 0.5 * Math.sin(state.time * (isFinal ? 5.2 : 3.6));
    const rx = bossSize * (isFinal ? 0.72 : 0.62), ry = bossSize * (isFinal ? 0.34 : 0.28);
    ctx.save(); ctx.translate(bossPos.x, bossPos.y + 18);
    const glowR = rx * (1.15 + pulse * 0.14), grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, glowR);
    if (isFinal) { grad.addColorStop(0, `rgba(250,204,21,${0.42 + pulse * 0.2})`); grad.addColorStop(0.5, `rgba(168,85,247,${0.34 + pulse * 0.18})`); grad.addColorStop(1, 'rgba(88,28,135,0)'); }
    else { grad.addColorStop(0, `rgba(251,146,60,${0.38 + pulse * 0.18})`); grad.addColorStop(0.55, `rgba(220,38,38,${0.28 + pulse * 0.16})`); grad.addColorStop(1, 'rgba(127,29,29,0)'); }
    ctx.save(); ctx.scale(1, ry / rx); ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.rotate(state.time * (isFinal ? 1.15 : 0.7));
    ctx.strokeStyle = isFinal ? 'rgba(250,204,21,0.85)' : 'rgba(248,113,113,0.78)'; ctx.lineWidth = isFinal ? 3.2 : 2.5;
    ctx.setLineDash(isFinal ? [10, 6] : [8, 7]); ctx.beginPath(); ctx.arc(0, 0, rx * 0.88, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore(); ctx.restore(); ctx.restore();
  }

  function drawBossForegroundFX(b, bossSize, centerY) {
    const isFinal = b.isFinalBoss;
    if (isFinal) {
      const boltTick = Math.floor(state.time * 12);
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const seed = (boltTick * 17 + i * 31) % 360, ang1 = (seed * Math.PI) / 180, ang2 = ang1 + 0.9 + ((seed % 7) * 0.08);
        const x1 = bossPos.x + Math.cos(ang1) * bossSize * 0.44, y1 = centerY + Math.sin(ang1) * bossSize * 0.34;
        const x2 = bossPos.x + Math.cos(ang2) * bossSize * 0.48, y2 = centerY + Math.sin(ang2) * bossSize * 0.37;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(254,240,138,0.92)' : 'rgba(216,180,254,0.92)'; ctx.lineWidth = 2.0;
        ctx.shadowColor = i % 2 === 0 ? '#facc15' : '#a855f7'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo((x1 + x2) * 0.5 + Math.cos(seed) * 10, (y1 + y2) * 0.5 + Math.sin(seed) * 10); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    const badgeText = isFinal ? '👑 각성 BOSS' : '🔥 BOSS', badgeY = centerY - bossSize * 0.52;
    ctx.font = '900 11px sans-serif'; const tw = ctx.measureText(badgeText).width + 14;
    ctx.fillStyle = isFinal ? 'rgba(88,28,135,0.92)' : 'rgba(127,29,29,0.92)'; ctx.strokeStyle = isFinal ? '#fde047' : '#fca5a5'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(bossPos.x - tw / 2, badgeY - 13, tw, 17, 99); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isFinal ? '#fef08a' : '#fecaca'; ctx.textAlign = 'center'; ctx.fillText(badgeText, bossPos.x, badgeY - 1);
    ctx.restore();
  }

  function drawMagicCircle(x, y, radius, colorHex, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.strokeStyle = colorHex; ctx.lineWidth = 2.6; ctx.setLineDash([9, 5]);
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = colorHex;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath(); ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function canUnitsMerge(u1, u2) {
    if (!u1 || !u2 || u1.animalId !== u2.animalId || u1.level >= 10 || u2.level >= 10) return false;
    return u1.level === u2.level || (state.rlMods.flexMerge && Math.abs(u1.level - u2.level) === 1);
  }

  function renderBattleCanvas() {
    if (!ctx) return;
    ctx.save(); ctx.scale(dpr, dpr); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (state.shakeTime > 0) ctx.translate((Math.random() - 0.5) * 2 * state.shakeMag, (Math.random() - 0.5) * 2 * state.shakeMag);

    const bgImg = AJI.Assets.getBg(state.chapter);
    if (bgImg) ctx.drawImage(bgImg, 0, 0, mapW, mapH);
    else {
      const cols = state.stageCfg?.bgColors || ['#2d5236', '#1d3626'], bgGrad = ctx.createLinearGradient(0, 0, 0, mapH);
      bgGrad.addColorStop(0, cols[0]); bgGrad.addColorStop(1, cols[1]); ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, mapW, mapH);
    }

    // 'ㄹ'자 돌길
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); pathPoints.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = '#6b4c1f'; ctx.lineWidth = Math.max(17, mapW * 0.058); ctx.stroke();
    ctx.strokeStyle = '#cbbba2'; ctx.lineWidth = Math.max(13, mapW * 0.044); ctx.stroke();
    ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(107,76,31,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();

    if (pathPoints.length > 0 && AJI.Sprites?.drawMonsterPortalGate) AJI.Sprites.drawMonsterPortalGate(ctx, pathPoints[0].x, pathPoints[0].y, state.time, state.portalPulse);

    // 30칸 듀얼 그리드 & 잠금 칸
    const selUnit = getSelectedUnit(), unlockCost = getCellUnlockCost(), tileImg = AJI.Assets.getTile(), lockedTileImg = getLockedTileImg();
    for (let i = 0; i < 30; i++) {
      const r = cellRects[i]; if (!r) continue;
      const pad = 2, u = state.grid[i];
      if (state.lockedCells[i]) {
        const isDragHover = dragState.active && dragState.hoverZone === 'grid' && dragState.hoverIndex === i;
        ctx.save();
        if (lockedTileImg) {
          const lt = lockedTileImg._trim || { sx: 0, sy: 0, sw: lockedTileImg.naturalWidth, sh: lockedTileImg.naturalHeight };
          ctx.drawImage(lockedTileImg, lt.sx, lt.sy, lt.sw, lt.sh, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
          if (isDragHover) { ctx.fillStyle = 'rgba(220,38,38,0.42)'; ctx.beginPath(); ctx.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 6); ctx.fill(); ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2; ctx.stroke(); }
          const costLabel = `${unlockCost}G`; ctx.font = '900 10.5px sans-serif';
          const cw = ctx.measureText(costLabel).width + 12, pillY = r.y + r.h - 15;
          ctx.fillStyle = 'rgba(20,10,4,0.92)'; ctx.strokeStyle = state.gold >= unlockCost ? '#4ade80' : '#f87171'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.roundRect(r.cx - cw / 2, pillY, cw, 13.5, 99); ctx.fill(); ctx.stroke();
          ctx.fillStyle = state.gold >= unlockCost ? '#86efac' : '#fca5a5'; ctx.textAlign = 'center'; ctx.fillText(costLabel, r.cx, pillY + 10.5);
        } else {
          ctx.fillStyle = isDragHover ? 'rgba(153,27,27,0.8)' : 'rgba(18,16,22,0.88)'; ctx.strokeStyle = isDragHover ? '#f87171' : '#d97706'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 6); ctx.fill(); ctx.stroke();
          ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.fillText('🔒', r.cx, r.cy - 1);
          ctx.font = '900 10px sans-serif'; ctx.fillStyle = state.gold >= unlockCost ? '#4ade80' : '#fca5a5'; ctx.fillText(`${unlockCost}G`, r.cx, r.cy + 11);
        }
        ctx.restore(); continue;
      }

      if (tileImg) {
        const t = tileImg._trim || { sx: 0, sy: 0, sw: tileImg.naturalWidth, sh: tileImg.naturalHeight };
        ctx.drawImage(tileImg, t.sx, t.sy, t.sw, t.sh, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
      } else {
        ctx.fillStyle = 'rgba(26,36,52,0.72)'; ctx.strokeStyle = 'rgba(245,214,138,0.45)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 6); ctx.fill(); ctx.stroke();
      }

      const isSelected = state.selected && state.selected.zone === 'grid' && state.selected.index === i;
      const isMergePartner = selUnit && u && !isSelected && canUnitsMerge(selUnit, u);
      if (isSelected) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6; ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2); }
      else if (isMergePartner) { ctx.strokeStyle = `rgba(253,224,71,${0.55 + 0.45 * Math.sin(state.time * 8)})`; ctx.lineWidth = 2.8; ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2); }

      if (dragState.active && dragState.hoverZone === 'grid' && dragState.hoverIndex === i) {
        const canMerge = u && dragState.unit && canUnitsMerge(dragState.unit, u) && !(dragState.sourceZone === 'grid' && dragState.sourceIndex === i);
        ctx.fillStyle = canMerge ? 'rgba(250,204,21,0.36)' : 'rgba(74,222,128,0.28)'; ctx.fillRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        ctx.strokeStyle = canMerge ? '#fde047' : '#4ade80'; ctx.lineWidth = 2.4; ctx.strokeRect(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
        if (canMerge) { ctx.save(); ctx.fillStyle = '#fde047'; ctx.font = '900 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 2.8; ctx.strokeText('합성!', r.cx, r.y + 12); ctx.fillText('합성!', r.cx, r.y + 12); ctx.restore(); }
      }
    }

    const bossSize = state.boss && !state.boss.dead ? (state.boss.isFinalBoss ? Math.max(102, getCellUnitSize() * 2.95) : Math.max(92, getCellUnitSize() * 2.65)) : 0;
    if (state.boss && !state.boss.dead) drawBossGroundAura(state.boss, bossSize);

    if (dragState.active && dragState.unit && dragState.hoverZone === 'grid' && dragState.hoverIndex >= 0 && !state.lockedCells[dragState.hoverIndex]) {
      const r = cellRects[dragState.hoverIndex];
      ctx.save(); ctx.beginPath(); ctx.arc(r.cx, r.cy, getTowerRangePx(dragState.unit.animalId, dragState.unit.level), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74,222,128,0.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(74,222,128,0.82)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.restore();
    } else if (state.selected && state.selected.zone === 'grid' && state.grid[state.selected.index]) {
      const u = state.grid[state.selected.index], r = cellRects[state.selected.index];
      ctx.save(); ctx.beginPath(); ctx.arc(r.cx, r.cy, getTowerRangePx(u.animalId, u.level), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56,189,248,0.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(56,189,248,0.78)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.restore();
    }

    for (const h of state.hazards) {
      ctx.save(); ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = h.type === 'poison' ? 'rgba(34,197,94,0.28)' : 'rgba(99,102,241,0.28)'; ctx.fill();
      ctx.strokeStyle = h.type === 'poison' ? 'rgba(134,239,172,0.75)' : 'rgba(165,180,252,0.75)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
    }

    // 30칸 동물 타워 (바닥 링 & 그림자 완전 제거! 진화 중인 칸은 아래 A안 레이어에서 렌더)
    const cellW = cellRects.length ? cellRects[0].w : 56, cellH = cellRects.length ? cellRects[0].h : 42;
    const baseUnitBox = Math.min(cellW * 0.96, cellH * 1.24);
    const hasSpdBuff = state.buffs.spd.active > 0;

    for (let i = 0; i < 30; i++) {
      const u = state.grid[i];
      if (!u || (dragState.active && dragState.sourceZone === 'grid' && dragState.sourceIndex === i)) continue;
      if (state.evoAnims.some(ev => ev.zone === 'grid' && ev.index === i && ev.elapsed < ev.morphEnd)) continue;
      const r = cellRects[i]; if (!r) continue;
      const tier = AJI.getTier(u.level), drawBox = baseUnitBox * (tier === 3 ? 1.10 : (tier === 2 ? 1.05 : 1.0));
      const bob = u.stunTimer > 0 ? 0 : Math.sin(state.time * (hasSpdBuff ? 8.5 : 5) + u.bobOffset);
      const footY = r.y + r.h * 0.94;

      ctx.save();
      ctx.translate(r.cx + (u.lungeX || 0), footY + (u.lungeY || 0));
      if (u.lungeX) ctx.rotate(u.lungeX * 0.016);
      ctx.scale(1 - bob * 0.04 + u.popAnim * 0.24, 1 + bob * 0.05 + u.recoil * 0.16 + u.popAnim * 0.24);
      if (u.stunTimer > 0) ctx.globalAlpha = 0.65;
      if (AJI.Sprites?.drawAnimalWithParts) AJI.Sprites.drawAnimalWithParts(ctx, u.animalId, tier, -drawBox / 2, -drawBox, drawBox, drawBox, true, true);
      else {
        const img = AJI.Assets.getAnimal(u.animalId, tier);
        if (img && AJI.Sprites?.drawImageFit) AJI.Sprites.drawImageFit(ctx, img, -drawBox / 2, -drawBox, drawBox, drawBox, true);
        else AJI.Sprites?.drawDefaultAnimal?.(ctx, u.animalId, tier, drawBox * 0.88);
      }
      ctx.restore();

      if (u.stunTimer > 0) { ctx.save(); ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💫', r.cx, r.y + 8); ctx.restore(); }

      // 깔끔한 고시인성 Lv 배지
      ctx.save();
      const bx = r.x + r.w - 1.5, by = r.y + r.h - 1.5, label = `Lv.${u.level}`;
      ctx.font = '900 10.5px sans-serif'; const tw = ctx.measureText(label).width + 7;
      ctx.fillStyle = 'rgba(20,10,4,0.92)'; ctx.strokeStyle = tier === 3 ? '#facc15' : (tier === 2 ? '#38bdf8' : 'rgba(255,232,178,0.75)'); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx - tw, by - 13, tw, 13, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = tier === 3 ? '#fde047' : (tier === 2 ? '#7dd3fc' : '#ffffff'); ctx.textAlign = 'right'; ctx.fillText(label, bx - 3, by - 2.5);
      ctx.restore();
    }

    // 중앙 보스 본체
    if (state.boss && !state.boss.dead) {
      const b = state.boss, isFinal = b.isFinalBoss;
      if (b.telegraphTimer > 0) {
        const prog = 1 - b.telegraphTimer / 1.15;
        ctx.save(); ctx.beginPath(); ctx.arc(bossPos.x, bossPos.y, 34 + prog * 46, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(239,68,68,${0.20 + prog * 0.28})`; ctx.fill(); ctx.strokeStyle = isFinal ? '#fde047' : '#ef4444'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      }
      const introDropY = b.introTimer > 0 ? Math.pow(b.introTimer / 0.55, 2) * 75 : 0;
      const jumpOffsetY = (b.jumpAnim > 0 ? Math.sin(b.jumpAnim * Math.PI) * 44 : Math.sin(state.time * 3.2) * 3.5) + introDropY;
      const breath = 1 + Math.sin(state.time * (isFinal ? 4.8 : 3.4)) * 0.035, bSq = b.hitSquash || 0;
      const bossImg = AJI.Assets.getBoss(state.chapter), baseFootY = bossPos.y + 20 - jumpOffsetY;
      ctx.save();
      ctx.translate(bossPos.x + (bSq > 0 ? (Math.random() - 0.5) * 4 * bSq : 0), baseFootY);
      ctx.scale((2 - breath) * (1 + bSq * 0.14), breath * (1 - bSq * 0.10));
      ctx.shadowColor = isFinal ? 'rgba(192,132,252,0.9)' : 'rgba(239,68,68,0.85)'; ctx.shadowBlur = isFinal ? 18 : 12;
      if (bossImg && AJI.Sprites?.drawImageFit) { if (b.hitFlash > 0) ctx.filter = 'brightness(1.75)'; AJI.Sprites.drawImageFit(ctx, bossImg, -bossSize / 2, -bossSize * 0.94, bossSize, bossSize, true); ctx.filter = 'none'; }
      else AJI.Sprites?.drawDefaultBoss?.(ctx, bossSize, state.time, b.hitFlash);
      ctx.restore();
      drawBossForegroundFX(b, bossSize, baseFootY - bossSize * 0.48);
    }

    // 우측 하단 황금 마차(돌길 바닥 접지) + 아지 본체 (바닥 링·그림자 제거!) + HP 바
    const lay = getAjiAndCarriageLayout(), carriageImg = getCarriageImg();
    if (lay.hasCarriage && carriageImg) {
      ctx.save(); ctx.translate(lay.carriageX, lay.carriageFootY);
      if (AJI.Sprites?.drawImageFit) AJI.Sprites.drawImageFit(ctx, carriageImg, -lay.carriageSize / 2, -lay.carriageSize, lay.carriageSize, lay.carriageSize, true);
      else ctx.drawImage(carriageImg, -lay.carriageSize / 2, -lay.carriageSize, lay.carriageSize, lay.carriageSize);
      ctx.restore();
    }

    ctx.save();
    const ajiBob = Math.sin(state.time * 4.5) * 0.04, ajiImg = AJI.Assets.getAji();
    ctx.translate(lay.ajiX, lay.ajiFootY); ctx.scale(1 - ajiBob, 1 + ajiBob + state.ajiRecoil * 0.14);
    if (ajiImg && AJI.Sprites?.drawImageFit) AJI.Sprites.drawImageFit(ctx, ajiImg, -lay.ajiSize / 2, -lay.ajiSize, lay.ajiSize, lay.ajiSize, true);
    else AJI.Sprites?.drawDefaultAji?.(ctx, lay.ajiSize * 0.88);
    ctx.restore();

    ctx.save();
    const hpW = lay.hasCarriage ? 64 : 48, hpH = 6.5;
    ctx.fillStyle = 'rgba(18,8,3,0.92)'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(lay.hpBarX - hpW / 2, lay.hpBarY, hpW, hpH, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b9d'; ctx.beginPath(); ctx.roundRect(lay.hpBarX - hpW / 2 + 0.8, lay.hpBarY + 0.8, (hpW - 1.6) * Math.max(0, state.ajiHp / state.ajiMaxHp), hpH - 1.6, 2.5); ctx.fill();
    if (state.ajiShield > 0) { ctx.fillStyle = '#38bdf8'; ctx.fillRect(lay.hpBarX - hpW / 2 + 0.8, lay.hpBarY + 0.8, (hpW - 1.6) * Math.min(1, state.ajiShield / 50), 2.2); }
    ctx.restore();

    // 신규 5종 몬스터 렌더링 (바닥 링·그림자 제거 + 진행 방향 좌우 반전 + 뒤뚱뒤뚱 기울기!)
    const mobBaseSz = Math.max(35, getCellUnitSize() * 0.96);
    for (const e of state.enemies) {
      const mDef = getMobSpecSafe(e.kind), sz = mobBaseSz * (mDef.sizeMult || 1.0), isGolem = e.kind === 'golem';
      const walkFreq = e.kind === 'mouse' ? 12 : (isGolem ? 6.5 : 8.5);
      const floatOff = e.isFloating ? (5.5 + Math.sin(state.time * 5.2 + e.wobble) * 3.5) : 0;
      const hop = e.isFloating ? 0 : Math.abs(Math.sin(state.time * walkFreq + e.wobble)) * (e.kind === 'mouse' ? 2.2 : 3.5);
      // 걷는 리듬에 맞춘 뒤뚱뒤뚱 좌우 기울기 + 진행 방향 미세 틸트
      const waddleRot = (e.stunTimer > 0) ? 0 : (Math.sin(state.time * walkFreq + e.wobble) * (e.kind === 'mouse' ? 0.06 : 0.11) + (e.facingDir || 1) * 0.05);
      const sq = e.hitSquash || 0, jx = sq > 0 ? (Math.random() - 0.5) * 3.5 * sq : 0;
      const nativeFace = MOB_NATIVE_FACING[e.kind] || 1;
      const flipX = (e.facingDir || 1) * nativeFace;

      ctx.save();
      ctx.translate(e.x + jx, e.y + 4 - hop - floatOff);

      ctx.save();
      ctx.rotate(waddleRot);
      ctx.scale(flipX * (sq > 0 ? 1 + sq * 0.28 : 1), sq > 0 ? 1 - sq * 0.22 : 1);
      if (e.overheated) { ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10; }
      const mobImg = getMobImgSafe(e.kind);
      if (mobImg && AJI.Sprites?.drawImageFit) {
        if (e.hitFlash > 0) ctx.filter = 'brightness(1.85)';
        AJI.Sprites.drawImageFit(ctx, mobImg, -sz / 2, -sz, sz, sz, true);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : (e.stunTimer > 0 ? '#93c5fd' : (mDef.color || '#475569'));
        ctx.strokeStyle = e.burnTimer > 0 ? '#fb923c' : '#0f172a'; ctx.lineWidth = 2;
        const half = sz * 0.34; ctx.beginPath(); ctx.roundRect(-half, -half * 2, half * 2, half * 2, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-5, -half * 1.4, 10, 3.5);
      }
      ctx.restore();

      // 고대비 체력바
      const bw = isGolem ? 34 : 24, bh = isGolem ? 5.2 : 4.2, barY = -sz - 4;
      ctx.fillStyle = 'rgba(14,6,2,0.92)'; ctx.fillRect(-bw / 2 - 1, barY - 1, bw + 2, bh + 2);
      ctx.fillStyle = isGolem ? (e.overheated ? '#f97316' : '#facc15') : '#ef4444'; ctx.fillRect(-bw / 2, barY, bw * Math.max(0, e.hp / e.maxHp), bh);
      if (e.stunTimer > 0) { ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💫', 0, barY - 3); }
      else if (e.overheated) { ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔥', 0, barY - 3); }
      ctx.restore();
    }

    // 투사체 / 타격 이펙트 / 충격파 / 빛기둥 / 파티클 / 탄성 숫자
    const jellyProjImg = getJellyProjImg();
    for (const p of state.projectiles) {
      const pTier = p.tier || 1, tScale = pTier === 3 ? 1.38 : (pTier === 2 ? 1.18 : 1.0), ang = p.angle || 0;
      if (p.prevX !== undefined) {
        ctx.save(); ctx.strokeStyle = p.color; ctx.globalAlpha = 0.44;
        ctx.lineWidth = (p.type === 'arrow' ? 2.4 : (p.type === 'orb' ? 5.8 : 3.4)) * tScale; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(ang) * 14 * tScale, p.y - Math.sin(ang) * 14 * tScale); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.restore();
      }
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.type === 'jelly') {
        ctx.shadowColor = '#ff7eb6'; ctx.shadowBlur = 8;
        if (jellyProjImg && AJI.Sprites?.drawImageFit) { ctx.rotate(ang + Math.PI * 0.5); AJI.Sprites.drawImageFit(ctx, jellyProjImg, -12, -12, 24, 24, false); }
        else { ctx.fillStyle = '#ff7eb6'; ctx.beginPath(); ctx.arc(0, 1, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(-4.2, -3.2, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(0, -5.2, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(4.2, -3.2, 2.4, 0, Math.PI * 2); ctx.fill(); }
      } else if (p.type === 'arrow') {
        ctx.rotate(ang); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4 * tScale; ctx.beginPath(); ctx.moveTo(-8 * tScale, 0); ctx.lineTo(6 * tScale, 0); ctx.stroke();
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(9 * tScale, 0); ctx.lineTo(2 * tScale, -3.8 * tScale); ctx.lineTo(2 * tScale, 3.8 * tScale); ctx.closePath(); ctx.fill();
      } else if (p.type === 'fire') {
        ctx.rotate(ang); ctx.shadowColor = '#f97316'; ctx.shadowBlur = 9 * tScale; ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(7 * tScale, 0); ctx.quadraticCurveTo(0, -5.5 * tScale, -9 * tScale, 0); ctx.quadraticCurveTo(0, 5.5 * tScale, 7 * tScale, 0); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(1.5 * tScale, 0, 2.6 * tScale, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'slash') {
        ctx.rotate(ang); ctx.strokeStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 7; ctx.lineWidth = 2.8 * tScale; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-3 * tScale, 0, 8.5 * tScale, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4 * tScale; ctx.beginPath(); ctx.arc(-2 * tScale, 0, 7.6 * tScale, -0.65, 0.65); ctx.stroke();
      } else if (p.type === 'wind') {
        ctx.rotate(p.spin || 0); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.6 * tScale; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 6.8 * tScale, 0, Math.PI * 1.15); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5 * tScale; ctx.beginPath(); ctx.arc(0, 0, 4.4 * tScale, Math.PI, Math.PI * 2.1); ctx.stroke();
      } else if (p.type === 'coin') {
        ctx.scale(Math.max(0.28, Math.abs(Math.cos(p.spin || 0))), 1); ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 5.5 * tScale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.type === 'orb') {
        ctx.shadowColor = p.color; ctx.shadowBlur = 10 * tScale; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, 6 * tScale, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 2.5 * tScale, 0, Math.PI * 2); ctx.fill();
      } else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, 4.2 * tScale, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    for (const fx of state.hitEffects) {
      const a = Math.max(0, fx.life / fx.maxLife), prog = 1 - a;
      ctx.save(); ctx.translate(fx.x, fx.y); ctx.globalAlpha = a;
      if (fx.type === 'star') {
        const r = (9 + prog * 7) * fx.scale; ctx.rotate(fx.angle || 0); ctx.strokeStyle = fx.color; ctx.lineWidth = 2.4 * a; ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke(); }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 3.8 * fx.scale * a, 0, Math.PI * 2); ctx.fill();
      } else if (fx.type === 'slash') {
        ctx.rotate(fx.angle || -0.5); const len = 18 * fx.scale * (0.7 + prog * 0.5);
        ctx.strokeStyle = fx.color; ctx.shadowColor = fx.color; ctx.shadowBlur = 8; ctx.lineWidth = 4.2 * a; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-len, -4 * fx.scale); ctx.quadraticCurveTo(0, 6 * fx.scale, len, -4 * fx.scale); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8 * a; ctx.stroke();
      } else if (fx.type === 'ring') { ctx.strokeStyle = fx.color; ctx.lineWidth = 3.0 * a; ctx.beginPath(); ctx.arc(0, 0, (6 + prog * 20) * fx.scale, 0, Math.PI * 2); ctx.stroke(); }
      else if (fx.type === 'crack') {
        ctx.strokeStyle = fx.color; ctx.lineWidth = 2.2 * a; const cr = 18 * fx.scale;
        for (let k = 0; k < 6; k++) { const ca = (Math.PI * 2 * k) / 6 + 0.2; ctx.beginPath(); ctx.moveTo(Math.cos(ca) * 4, Math.sin(ca) * 3); ctx.lineTo(Math.cos(ca + 0.12) * cr * 0.6, Math.sin(ca + 0.12) * cr * 0.45); ctx.lineTo(Math.cos(ca) * cr, Math.sin(ca) * cr * 0.7); ctx.stroke(); }
      }
      ctx.restore();
    }

    // === A안 제자리 스포트라이트 진화 연출 레이어 (최상단 강조!) ===
    for (const ev of state.evoAnims) {
      const isT3 = ev.toTier === 3;
      const colHex = isT3 ? '#facc15' : '#38bdf8';
      const dimAlpha = ev.elapsed < ev.morphEnd
        ? Math.min(0.54, (ev.elapsed / 0.14) * 0.54)
        : Math.max(0, 0.54 * (1 - (ev.elapsed - ev.morphEnd) / (ev.dur - ev.morphEnd)));

      // 진화 칸만 환하게 비추는 스포트라이트 암전
      ctx.save();
      const spot = ctx.createRadialGradient(ev.x, ev.y, 16, ev.x, ev.y, 125);
      spot.addColorStop(0, 'rgba(0,0,0,0)');
      spot.addColorStop(1, `rgba(12,6,2,${dimAlpha})`);
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, mapW, mapH);
      ctx.restore();

      const drawBox = baseUnitBox * (isT3 ? 1.14 : 1.08);
      const footY = (ev.zone === 'grid' && cellRects[ev.index]) ? (cellRects[ev.index].y + cellRects[ev.index].h * 0.94) : (ev.y + drawBox * 0.45);

      if (ev.elapsed < ev.morphEnd) {
        const p = ev.elapsed / ev.morphEnd;
        // 회전 마법진 + 수렴하는 별빛 오브
        drawMagicCircle(ev.x, footY - 4, 20 + p * 30, colHex, state.time * 6.0);
        for (const o of ev.orbs) {
          const cr = o.r * (1 - p);
          drawFourPointStar(ctx, ev.x + Math.cos(o.ang + p * 3.5) * cr, ev.y + Math.sin(o.ang + p * 3.5) * cr, o.size, colHex, 0.92);
        }
        // 포켓몬식 백색 실루엣 가속 교차 점멸
        const blinkFreq = 6 + p * 22;
        const showNew = Math.sin(ev.elapsed * blinkFreq * Math.PI) > 0;
        const pulse = 1.04 + Math.sin(ev.elapsed * 26) * 0.14;
        drawAnimalWhiteSilhouette(ctx, ev.animalId, showNew ? ev.toTier : ev.fromTier, ev.x, footY, drawBox, pulse, pulse, colHex);
      } else {
        // 폭발 후 진화 배지 팝업
        const bp = (ev.elapsed - ev.morphEnd) / (ev.dur - ev.morphEnd);
        const evoName = (AJI.ANIMALS[ev.animalId]?.names?.[ev.toTier - 1]) || '';
        const badgeTxt = isT3 ? `👑 3단 진화! ${evoName}` : `✨ 2단 진화! ${evoName}`;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, bp - 0.65) / 0.35);
        ctx.font = '700 13.5px Jua, sans-serif';
        const tw = ctx.measureText(badgeTxt).width + 20;
        const by = ev.y - drawBox * 0.62 - bp * 16;
        ctx.fillStyle = isT3 ? '#d97706' : '#0284c7';
        ctx.strokeStyle = '#261207'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(ev.x - tw / 2, by - 13, tw, 26, 99); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(badgeTxt, ev.x, by + 1);
        ctx.restore();
      }
    }

    for (const sw of state.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.save(); ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.strokeStyle = `rgba(${sw.color},${a * 0.85})`; ctx.lineWidth = 3.5 * a + 1; ctx.stroke(); ctx.restore();
    }

    for (const lp of state.lightPillars) {
      const a = lp.life / lp.maxLife;
      ctx.save();
      const grad = ctx.createLinearGradient(lp.x, 0, lp.x, mapH);
      grad.addColorStop(0, `rgba(${lp.rgb},0)`); grad.addColorStop(0.5, `rgba(${lp.rgb},${a * 0.85})`); grad.addColorStop(1, `rgba(${lp.rgb},0)`);
      ctx.fillStyle = grad; ctx.fillRect(lp.x - lp.width * a / 2, 0, lp.width * a, mapH);
      ctx.restore();
    }

    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.shape === 'star') { drawFourPointStar(ctx, pt.x, pt.y, pt.r * 1.4, pt.color, a); continue; }
      ctx.save(); ctx.globalAlpha = a; ctx.translate(pt.x, pt.y);
      if (pt.shape === 'gear') {
        ctx.rotate(pt.rot || 0); ctx.fillStyle = pt.color; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 0.8;
        const gr = pt.r * 1.15;
        for (let t = 0; t < 4; t++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-gr * 0.28, -gr * 1.2, gr * 0.56, gr * 2.4); }
        ctx.beginPath(); ctx.arc(0, 0, gr * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, 0, gr * 0.32, 0, Math.PI * 2); ctx.fill();
      } else if (pt.shape === 'spark') {
        ctx.rotate(Math.atan2(pt.vy, pt.vx)); ctx.strokeStyle = pt.color; ctx.lineWidth = Math.max(1.4, pt.r * 0.7); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-pt.r * 2.1, 0); ctx.lineTo(pt.r * 1.4, 0); ctx.stroke();
      } else { ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(0, 0, pt.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    for (const ft of state.floatingTexts) {
      const a = Math.max(0, ft.life / ft.maxLife), er = 1 - a;
      const pop = ft.style === 'crit' ? (er < 0.18 ? 0.65 + (er / 0.18) * 0.72 : Math.max(1.0, 1.37 - (er - 0.18) * 0.7)) : (ft.style === 'dmg' || ft.style === 'true' ? (er < 0.16 ? 0.7 + (er / 0.16) * 0.45 : 1.0) : 1.0);
      ctx.save(); ctx.globalAlpha = ft.style === 'dmg' ? Math.min(0.92, a * 1.3) : Math.min(1, a * 1.35);
      ctx.translate(ft.x, ft.y); ctx.scale(pop, pop); ctx.font = `900 ${ft.size}px sans-serif`; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineWidth = ft.style === 'crit' ? 3.8 : 3.0;
      ctx.strokeText(ft.text, 0, 0); ctx.fillStyle = ft.color; ctx.fillText(ft.text, 0, 0); ctx.restore();
    }

    ctx.restore();
  }

  /* ==========================================================================
     8. 대기실(얼굴 초상화 + 진화 테두리) · 머지/A안 진화 · 인스펙터
     ========================================================================== */
  const getSelectedUnit = () => (!state.selected ? null : (state.selected.zone === 'grid' ? state.grid[state.selected.index] : state.bench[state.selected.index]));

  function performMerge(srcZone, srcIdx, dstZone, dstIdx) {
    const srcArr = srcZone === 'grid' ? state.grid : state.bench, dstArr = dstZone === 'grid' ? state.grid : state.bench;
    const u1 = srcArr[srcIdx], u2 = dstArr[dstIdx];
    if (!canUnitsMerge(u1, u2)) return false;

    const baseLv = Math.max(u1.level, u2.level), newLv = Math.min(10, baseLv + 1);
    const oldTier = AJI.getTier(baseLv), newTier = AJI.getTier(newLv);
    srcArr[srcIdx] = null; u2.level = newLv; u2.popAnim = 1.0;

    let vx = mapW / 2, vy = mapH * 0.82;
    if (dstZone === 'grid' && cellRects[dstIdx]) { vx = cellRects[dstIdx].cx; vy = cellRects[dstIdx].cy; }

    if (newTier > oldTier) {
      // ★ A안 제자리 스포트라이트 진화 연출 발동!
      startSpotlightEvoAnim(dstZone, dstIdx, u2.animalId, oldTier, newTier);
    } else {
      spawnParticles(vx, vy, '#fbbf24', 10, 75); playSfx('merge'); addFloatingText(vx, vy - 12, `Lv.${newLv} UP!`, '#fde047', 13);
    }

    state.selected = { zone: dstZone, index: dstIdx };
    renderBench(); updateInspector();
    return true;
  }

  function initBenchDOM() {
    const gridEl = document.getElementById('bench-grid');
    if (!gridEl) return;
    gridEl.innerHTML = ''; benchSlotEls.length = 0;
    for (let i = 0; i < 8; i++) {
      const slot = document.createElement('div'); slot.className = 'bench-slot'; slot.dataset.benchIndex = i;
      const vis = document.createElement('div'); vis.className = 'bench-unit-visual';
      const badge = document.createElement('span'); badge.className = 'lv-badge'; badge.style.display = 'none';
      const mergeTag = document.createElement('span'); mergeTag.className = 'bench-merge-tag'; mergeTag.textContent = '합성!';
      slot.appendChild(vis); slot.appendChild(badge); slot.appendChild(mergeTag);
      slot.addEventListener('pointerdown', (ev) => onSlotPointerDown(ev, 'bench', i));
      gridEl.appendChild(slot);
      benchSlotEls.push({ slot, vis, badge, sig: '' });
    }
  }

  // 대기실은 1단계 얼굴 초상화 + 진화 단계별 테두리(tier-2/3), 드래그 시 단계별 전신 타워로 변신!
  function renderBench() {
    if (benchSlotEls.length !== 8) initBenchDOM();
    const selUnit = getSelectedUnit();
    let count = 0;
    for (let i = 0; i < 8; i++) {
      const u = state.bench[i]; if (u) count++;
      const entry = benchSlotEls[i]; if (!entry) continue;
      const { slot, vis, badge } = entry;
      const tier = u ? AJI.getTier(u.level) : 0;
      const isSel = state.selected && state.selected.zone === 'bench' && state.selected.index === i;

      slot.classList.toggle('tier-2', tier === 2);
      slot.classList.toggle('tier-3', tier === 3);
      slot.classList.toggle('selected', isSel);
      slot.classList.toggle('merge-hint', Boolean(selUnit && u && !isSel && canUnitsMerge(selUnit, u)));
      slot.classList.toggle('drag-source', dragState.active && dragState.sourceZone === 'bench' && dragState.sourceIndex === i);

      const nextSig = u ? `${u.uid}_${u.level}_${AJI.Assets.version}` : 'empty';
      if (entry.sig !== nextSig) {
        entry.sig = nextSig; vis.innerHTML = '';
        if (u) {
          if (AJI.Sprites?.createPortraitCanvas) vis.appendChild(AJI.Sprites.createPortraitCanvas(u.animalId, 1, 56));
          else if (AJI.Sprites?.createSymbolCanvas) vis.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 56, false));
          badge.className = 'lv-badge' + (tier === 3 ? ' t3' : (tier === 2 ? ' t2' : ''));
          badge.textContent = `Lv.${u.level}`; badge.style.display = 'block';
        } else badge.style.display = 'none';
      }
    }
    const cntEl = document.getElementById('bench-count');
    if (cntEl) cntEl.textContent = `(${count}/8)`;
    AJI.Slot?.updateUI?.();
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
    state.gold += sellGold; playSfx('coin'); state.selected = null;
    closeUnitDetailModal(); renderBench(); updateInspector(); updateHUD();
  }

  function ensureUnitDetailModalDOM() {
    let modal = document.getElementById('unit-detail-modal');
    if (modal) return modal;
    const shell = document.getElementById('game-shell');
    if (!shell) return null;
    modal = document.createElement('div');
    modal.id = 'unit-detail-modal'; modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-height:80%;">
        <div class="modal-head"><h3 id="ud-modal-title">🐾 타워 상세 정보</h3><button class="modal-close-x" id="btn-ud-x">✕</button></div>
        <div class="modal-body" id="ud-modal-body"></div>
        <div class="modal-footer"><div class="slot-modal-actions">
          <button class="dev-btn danger" id="btn-ud-sell" style="flex:1;height:44px;font-size:14px;">판매</button>
          <button class="dev-btn primary" id="btn-ud-close" style="flex:1.2;height:44px;font-size:14px;">닫기 및 재개</button>
        </div></div>
      </div>`;
    shell.appendChild(modal);
    modal.querySelector('#btn-ud-x').addEventListener('click', closeUnitDetailModal);
    modal.querySelector('#btn-ud-close').addEventListener('click', closeUnitDetailModal);
    modal.querySelector('#btn-ud-sell').addEventListener('click', sellSelectedUnit);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeUnitDetailModal(); });
    return modal;
  }

  function openUnitDetailModal() {
    const u = getSelectedUnit();
    if (!u || state.gameOver || state.victory) return;
    const modal = ensureUnitDetailModalDOM();
    if (!modal) return;
    state.detailOpen = true; state.modalPaused = true; state.paused = true; playSfx('click');

    const def = AJI.ANIMALS[u.animalId] || AJI.ANIMALS.bear, tier = AJI.getTier(u.level);
    const stats = getUnitCombatStats(u, state.selected.zone === 'grid' ? state.selected.index : -1);
    const rng = (def.range[tier - 1] + (state.rlMods.allRangeAdd || 0)).toFixed(1);
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    const elemClass = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
    const elemSubHint = def.element === 'Magic' ? '방어 50% 관통' : (def.element === 'Physical' ? '방깎 시너지' : '지원/버프');
    const cardLv = AJI.Save.data.ownedAnimals[u.animalId]?.level || 1;

    modal.querySelector('#ud-modal-title').textContent = `🐾 ${def.names[tier - 1]} (Lv.${u.level})`;
    modal.querySelector('#btn-ud-sell').textContent = `💰 판매 (+${sellGold}G)`;

    const activeTags = [];
    if (stats.focusStep > 0) activeTags.push(`🎯 집중 육성 ${stats.focusStep}단`);
    if (stats.aura.atkPct > 0) activeTags.push(`🦁 사자 공+${Math.round(stats.aura.atkPct * 100)}%`);
    if (stats.aura.spdPct > 0) activeTags.push(`🐆 치타 속+${Math.round(stats.aura.spdPct * 100)}%`);
    if (stats.isAce) activeTags.push('👑 일당백(+50%)');
    if (state.buffs.atk.active > 0) activeTags.push('⚔️ 아지 공버프');
    if (state.buffs.spd.active > 0) activeTags.push('⚡ 아지 공속버프');

    let accSummary = '';
    const eqHat = AJI.Costume?.getEquippedAnimalPart?.(u.animalId, 'head');
    if (eqHat) accSummary = `<div style="margin-top:6px;font-size:12px;color:#15803d;">🎩 착용 머리장식: ${eqHat.rarityIcon}${eqHat.themeName} 모자 (Lv.${eqHat.level})</div>`;

    const body = modal.querySelector('#ud-modal-body');
    body.innerHTML = `
      <div class="ud-hero"><div class="ud-thumb" id="ud-thumb-slot"></div>
        <div style="flex:1;display:flex;flex-direction:column;gap:5px;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;"><strong style="font-size:17.5px;color:#fff2a6;">${def.names[tier - 1]}</strong><span class="elem-badge ${elemClass}">${def.elementKo} · ${elemSubHint}</span></div>
          <div style="font-size:13px;color:#93e5ff;">인게임 Lv.${u.level} (${tier}단계 진화) · 카드 Lv.${cardLv}</div>
          <div style="font-size:12px;color:#f3dcc0;">${u.level < 5 ? 'Lv.5 달성 시 2단계 진화!' : (u.level < 8 ? 'Lv.8 달성 시 3단계 최종 진화!' : '최종 진화형 (최대 Lv.10까지 성장)')}</div>
        </div>
      </div>
      <div class="ud-stat-grid">
        <div class="ud-stat-box"><span>⚔️ 최종 공격력</span><strong style="color:#b45309;">${stats.atk > 0 ? Math.round(stats.atk) : '오라/지원'}</strong></div>
        <div class="ud-stat-box"><span>⚡ 공격 속도</span><strong style="color:#0369a1;">${stats.spd.toFixed(2)}/초</strong></div>
        <div class="ud-stat-box"><span>🎯 공격 사거리</span><strong style="color:#15803d;">${rng} 칸</strong></div>
        <div class="ud-stat-box"><span>💥 치명타 확률</span><strong style="color:#be123c;">${Math.round(stats.critChance * 100)}%</strong></div>
      </div>
      <div class="ud-desc-box"><div style="font-size:12px;color:#0369a1;margin-bottom:3px;">✨ 고유 스킬 &amp; 특수 효과</div><div>${def.desc}</div>${accSummary}${activeTags.length ? `<div style="margin-top:6px;font-size:12px;color:#9a4a08;">적용 중: ${activeTags.join(' · ')}</div>` : ''}</div>
      <div class="ud-evo-grid">${[0, 1, 2].map(idx => `<div class="ud-evo-item ${tier === idx + 1 ? 'current' : ''}"><div style="font-size:10.5px;opacity:0.88;">${idx + 1}단 (${idx === 0 ? 'Lv.1~4' : (idx === 1 ? 'Lv.5~7' : 'Lv.8~10')})</div><div style="margin:2px 0;font-size:12.5px;">${def.names[idx]}</div><div style="font-size:11px;color:#ffe066;">기준뎀 ${def.dmg[idx] > 0 ? def.dmg[idx] : '지원'}</div></div>`).join('')}</div>`;
    const thumbSlot = body.querySelector('#ud-thumb-slot');
    if (thumbSlot && AJI.Sprites?.createSymbolCanvas) thumbSlot.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 88, true));
    modal.classList.add('open');
  }

  function closeUnitDetailModal() {
    document.getElementById('unit-detail-modal')?.classList.remove('open');
    if (!state.detailOpen) return;
    state.detailOpen = false; state.modalPaused = false;
    if (!state.gameOver && !state.victory && !state.rlOpen) setPaused(false);
  }

  function updateInspector() {
    const bar = document.getElementById('inspector-bar');
    if (!bar) return;
    const u = getSelectedUnit();
    if (!u) { bar.innerHTML = `<div class="insp-empty">👆 타워 탭: 정보·판매 · 🔒 탭: 칸 해금</div>`; return; }

    const def = AJI.ANIMALS[u.animalId] || AJI.ANIMALS.bear, tier = AJI.getTier(u.level);
    const stats = getUnitCombatStats(u, state.selected.zone === 'grid' ? state.selected.index : -1);
    const sellGold = Math.round(Math.max(5, u.level * 5) * (1 + (state.rlMods.sellBonusPct || 0)));
    const lvColor = tier === 3 ? '#ffe066' : (tier === 2 ? '#93e5ff' : '#fffaf0');
    const statLine = stats.atk > 0
      ? `<span>⚔️ <strong style="color:#ffe066;">${Math.round(stats.atk)}</strong></span><span>⚡ ${stats.spd.toFixed(1)}</span>`
      : `<span>✨ <strong style="color:#86efac;">오라/회복</strong></span><span>🎯 ${def.range[tier - 1]}칸</span>`;

    bar.innerHTML = `
      <div class="insp-left clickable" id="insp-tap-detail">
        <div class="insp-thumb" id="insp-thumb-box"></div>
        <div class="insp-info">
          <div class="insp-title-row"><span>${def.names[tier - 1]}</span><span style="color:${lvColor}">Lv.${u.level}</span><span class="insp-detail-chip">상세</span></div>
          <div class="insp-compact-stats">${statLine}</div>
        </div>
      </div>
      <button id="btn-sell">💰 +${sellGold}G</button>`;
    const tb = document.getElementById('insp-thumb-box');
    if (tb && AJI.Sprites?.createSymbolCanvas) tb.appendChild(AJI.Sprites.createSymbolCanvas(u.animalId, tier, 48, true));
    document.getElementById('insp-tap-detail')?.addEventListener('click', () => openUnitDetailModal());
    document.getElementById('btn-sell')?.addEventListener('click', (e) => { e.stopPropagation(); sellSelectedUnit(); });
  }

  /* ==========================================================================
     9. 포인터 드래그/탭 상태 머신 (드래그 시 진화 단계 전신 타워 고스트!)
     ========================================================================== */
  function cacheHitRects() {
    if (canvas) dragState.cachedCanvasRect = canvas.getBoundingClientRect();
    dragState.cachedBenchRects = benchSlotEls.map(e => e.slot.getBoundingClientRect());
  }

  function hitTestGridCached(clientX, clientY) {
    const rect = dragState.cachedCanvasRect || canvas?.getBoundingClientRect();
    if (!rect) return -1;
    const x = clientX - rect.left, y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return -1;
    for (let i = 0; i < cellRects.length; i++) { const c = cellRects[i]; if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i; }
    return -1;
  }

  function hitTestBenchCached(clientX, clientY) {
    for (let i = 0; i < dragState.cachedBenchRects.length; i++) {
      const r = dragState.cachedBenchRects[i];
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return i;
    }
    return -1;
  }

  function clearBenchDropClasses() { for (let i = 0; i < benchSlotEls.length; i++) benchSlotEls[i].slot.classList.remove('drop-valid', 'drop-merge', 'drag-source'); }

  function updateGhostPos(clientX, clientY) {
    if (!dragGhost) return;
    dragGhost.style.transform = `translate3d(${clientX - 36}px, ${clientY - 36 + (dragState.pointerType === 'touch' ? -30 : 0)}px, 0) scale(1.12)`;
  }

  function resetDragState() {
    dragState.pressing = false; dragState.active = false; dragState.activePointerId = null;
    dragState.sourceZone = null; dragState.sourceIndex = -1; dragState.lockedTapIndex = -1;
    dragState.unit = null; dragState.hoverZone = null; dragState.hoverIndex = -1;
    if (dragGhost) dragGhost.style.display = 'none';
    clearBenchDropClasses();
  }

  function tryUnlockGridCell(idx) {
    if (!state.lockedCells[idx] || state.paused || state.gameOver) return;
    const cost = getCellUnlockCost();
    if (state.gold < cost) { playSfx('error'); showBanner(`잠긴 칸 해금에 ${cost}G가 필요합니다!`, 'warn', 1500); return; }
    state.gold -= cost; state.lockedCells[idx] = false; state.unlockCount++; playSfx('unlock');
    const r = cellRects[idx];
    if (r) { spawnParticles(r.cx, r.cy, '#fde047', 16, 105); addFloatingText(r.cx, r.cy - 6, '🔓 해금!', '#4ade80', 14); }
    state.shakeTime = 0.14; state.shakeMag = 3; updateHUD();
  }

  function onSlotPointerDown(ev, zone, index) {
    if (state.gameOver || state.victory || dragState.activePointerId !== null) return;
    ev.preventDefault(); cacheHitRects();
    if (zone === 'grid' && state.lockedCells[index]) {
      dragState.pressing = true; dragState.active = false; dragState.activePointerId = ev.pointerId;
      dragState.pointerType = ev.pointerType || 'mouse'; dragState.lockedTapIndex = index;
      dragState.unit = null; dragState.startX = ev.clientX; dragState.startY = ev.clientY; return;
    }
    const unit = zone === 'grid' ? state.grid[index] : state.bench[index];
    if (!unit) { state.selected = null; renderBench(); updateInspector(); return; }
    dragState.pressing = true; dragState.active = false; dragState.activePointerId = ev.pointerId;
    dragState.pointerType = ev.pointerType || 'mouse'; dragState.sourceZone = zone; dragState.sourceIndex = index;
    dragState.lockedTapIndex = -1; dragState.unit = unit; dragState.startX = ev.clientX; dragState.startY = ev.clientY;
    dragState.hoverZone = zone; dragState.hoverIndex = index;
  }

  function onPointerMove(ev) {
    if (!dragState.pressing || ev.pointerId !== dragState.activePointerId || !dragState.unit) return;
    if (!dragState.active && Math.hypot(ev.clientX - dragState.startX, ev.clientY - dragState.startY) >= DRAG_THRESHOLD_PX) {
      dragState.active = true;
      if (dragGhost) {
        dragGhost.innerHTML = '';
        // 드래그 시작 즉시 현재 진화 단계에 맞는 전신 타워(착용 모자 포함)로 변신!
        if (AJI.Sprites?.createSymbolCanvas) {
          dragGhost.appendChild(AJI.Sprites.createSymbolCanvas(dragState.unit.animalId, AJI.getTier(dragState.unit.level), 76, true));
        }
        dragGhost.style.display = 'block';
      }
      if (dragState.sourceZone === 'bench') benchSlotEls[dragState.sourceIndex]?.slot.classList.add('drag-source');
    }
    if (dragState.active) {
      ev.preventDefault(); updateGhostPos(ev.clientX, ev.clientY);
      for (let i = 0; i < benchSlotEls.length; i++) benchSlotEls[i].slot.classList.remove('drop-valid', 'drop-merge');
      const gIdx = hitTestGridCached(ev.clientX, ev.clientY);
      if (gIdx >= 0) { dragState.hoverZone = 'grid'; dragState.hoverIndex = gIdx; }
      else {
        const bIdx = hitTestBenchCached(ev.clientX, ev.clientY);
        if (bIdx >= 0) {
          dragState.hoverZone = 'bench'; dragState.hoverIndex = bIdx;
          const canMerge = state.bench[bIdx] && canUnitsMerge(dragState.unit, state.bench[bIdx]) && !(dragState.sourceZone === 'bench' && dragState.sourceIndex === bIdx);
          benchSlotEls[bIdx]?.slot.classList.add(canMerge ? 'drop-merge' : 'drop-valid');
        } else { dragState.hoverZone = null; dragState.hoverIndex = -1; }
      }
    }
  }

  function finishPointerInteraction(ev, isCancel) {
    if (!dragState.pressing || ev.pointerId !== dragState.activePointerId) return;
    const wasDragging = dragState.active, { sourceZone, sourceIndex, hoverZone, hoverIndex, lockedTapIndex, startX, startY } = dragState;
    const moveDist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
    resetDragState();
    if (isCancel) { renderBench(); return; }
    if (lockedTapIndex >= 0) { if (moveDist < DRAG_THRESHOLD_PX) tryUnlockGridCell(lockedTapIndex); return; }

    if (wasDragging) {
      if (hoverZone && hoverIndex >= 0 && !(hoverZone === sourceZone && hoverIndex === sourceIndex)) {
        if (hoverZone === 'grid' && state.lockedCells[hoverIndex]) { playSfx('error'); showBanner('잠긴 칸에는 배치할 수 없습니다!', 'warn', 1200); renderBench(); return; }
        const srcArr = sourceZone === 'grid' ? state.grid : state.bench, dstArr = hoverZone === 'grid' ? state.grid : state.bench;
        const uSrc = srcArr[sourceIndex], uDst = dstArr[hoverIndex];
        if (uSrc && uDst && canUnitsMerge(uSrc, uDst)) performMerge(sourceZone, sourceIndex, hoverZone, hoverIndex);
        else { dstArr[hoverIndex] = uSrc; srcArr[sourceIndex] = uDst; if (uSrc) uSrc.popAnim = 0.6; if (uDst) uDst.popAnim = 0.6; playSfx('click'); state.selected = { zone: hoverZone, index: hoverIndex }; renderBench(); updateInspector(); }
      } else renderBench();
    } else {
      const prev = state.selected, prevU = getSelectedUnit(), tappedU = sourceZone === 'grid' ? state.grid[sourceIndex] : state.bench[sourceIndex];
      if (prev && prevU && tappedU && !(prev.zone === sourceZone && prev.index === sourceIndex) && canUnitsMerge(prevU, tappedU)) performMerge(prev.zone, prev.index, sourceZone, sourceIndex);
      else { playSfx('click'); state.selected = { zone: sourceZone, index: sourceIndex }; renderBench(); updateInspector(); }
    }
  }

  /* ==========================================================================
     10. HUD · 상단 3버튼 · 일시정지 팝업 · 승패 · 이미지 테스트 모달
     ========================================================================== */
  function updateBuffButtonsUI() {
    ['atk', 'spd'].forEach(k => {
      const b = state.buffs[k], btn = document.getElementById(`btn-buff-${k}`), sub = document.getElementById(`sub-buff-${k}`), fill = document.getElementById(`cd-fill-${k}`);
      if (!btn || !sub || !fill) return;
      if (b.active > 0) { btn.classList.add('active-glow'); btn.disabled = true; sub.textContent = `${Math.ceil(b.active)}s`; fill.style.height = `${(b.cd / b.maxCd) * 100}%`; }
      else if (b.cd > 0) { btn.classList.remove('active-glow'); btn.disabled = true; sub.textContent = `${Math.ceil(b.cd)}s`; fill.style.height = `${(b.cd / b.maxCd) * 100}%`; }
      else { btn.classList.remove('active-glow'); btn.disabled = state.paused || state.gameOver || state.gold < b.cost; sub.textContent = `${b.cost}G`; fill.style.height = '0%'; }
    });
  }

  function syncSpeedAndSoundUI() {
    const spdBtn = document.getElementById('btn-speed');
    if (spdBtn) { const fast = (state.speedMult || 1) >= 2; spdBtn.textContent = fast ? '⚡ 2x' : '⚡ 1x'; spdBtn.classList.toggle('fast', fast); }
    const sndBtn = document.getElementById('btn-battle-sound');
    if (sndBtn && AJI.Sound) {
      const on = AJI.Sound.enabled;
      sndBtn.textContent = on ? '🔊 소리 ON' : '🔇 소리 OFF';
      sndBtn.classList.toggle('muted', !on);
    }
  }

  function updateHUD() {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    if (state.stageCfg) setT('hud-stage', state.stageCfg.stageCode);
    setT('hud-wave', `W ${state.wave}/${state.maxWaves}`);
    setT('hud-gold', Math.floor(state.gold));
    setT('hud-hp', state.ajiShield > 0 ? `${state.ajiHp}+${state.ajiShield}` : `${state.ajiHp}`);
    const fill = document.getElementById('wave-progress-fill');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, (state.waveTimer / WAVE_DURATION) * 100))}%`;

    const skipBtn = document.getElementById('btn-skip');
    if (skipBtn) {
      if (state.wave >= state.maxWaves) { skipBtn.disabled = true; skipBtn.textContent = '최종'; }
      else if (state.waveElapsed < SKIP_UNLOCK_SEC) { skipBtn.disabled = true; skipBtn.textContent = `⏩ ${Math.ceil(SKIP_UNLOCK_SEC - state.waveElapsed)}s`; }
      else { skipBtn.disabled = state.paused || state.gameOver; skipBtn.textContent = `⏩ +${Math.max(3, Math.round(state.waveTimer * 1.5))}G`; }
    }
    updateBuffButtonsUI(); syncSpeedAndSoundUI(); AJI.Slot?.updateUI?.();
  }

  function setPaused(p) {
    state.paused = p;
    const btn = document.getElementById('btn-pause');
    if (btn) { btn.classList.toggle('paused', p); btn.textContent = p ? '▶' : '⏸'; }
    const overlay = document.getElementById('map-overlay');
    if (overlay && !state.gameOver && !state.victory && !state.modalPaused) {
      overlay.classList.toggle('visible', p);
      const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setT('overlay-title', '일시정지'); setT('overlay-desc', '전투, 웨이브 타이머, 슬롯이 모두 정지되었습니다.');
      setT('overlay-rewards', ''); setT('overlay-action-btn', '▶ 게임 계속하기');
      const lb = document.getElementById('overlay-lobby-btn'); if (lb) lb.style.display = 'inline-block';
    }
    updateHUD();
  }

  function triggerEndGame(isWin, customDesc = '') {
    state.gameOver = !isWin; state.victory = isWin; state.paused = true; playSfx(isWin ? 'victory' : 'defeat');
    const cfg = state.stageCfg;
    let rewardStr = '';
    if (isWin && cfg) {
      AJI.Save.data.ajiCoin += cfg.clearAjiCoin; AJI.Save.data.clearedStages[cfg.stageCode] = true;
      rewardStr = `🪙 아지코인 +${cfg.clearAjiCoin}`;
      if (cfg.albumPhotoNum > 0 && !AJI.Save.data.unlockedAlbums[cfg.albumPhotoNum]) {
        AJI.Save.data.unlockedAlbums[cfg.albumPhotoNum] = true;
        rewardStr += ` · 📸 강아지 앨범 #${cfg.albumPhotoNum} 해금!`;
      }
      AJI.Save.save();
    }
    document.getElementById('map-overlay')?.classList.add('visible');
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('overlay-title', isWin ? `🎉 ${cfg.stageCode} 원정 승리!` : '💔 원정 실패...');
    setT('overlay-desc', customDesc || (isWin ? (cfg.isBoss ? `${cfg.bossName}을(를) 멋지게 물리쳤습니다!` : '30웨이브를 모두 돌파했습니다!') : `웨이브 ${state.wave}에서 패배했습니다. 다시 도전해 보세요!`));
    setT('overlay-rewards', rewardStr); setT('overlay-action-btn', '🔄 다시 도전하기');
    const lb = document.getElementById('overlay-lobby-btn'); if (lb) lb.style.display = 'inline-block';
    updateHUD();
  }

  function createUploadSlotEl(type, key, tier, label, imgObj) {
    const slot = document.createElement('div'); slot.className = 'upload-slot' + (imgObj ? ' has-img' : '');
    const thumb = document.createElement('div'); thumb.className = 'upload-thumb';
    if (imgObj) { const im = document.createElement('img'); im.src = imgObj.src; thumb.appendChild(im); }
    else if (type === 'animal' && AJI.Sprites?.createSymbolCanvas) thumb.appendChild(AJI.Sprites.createSymbolCanvas(key, tier, 48, false));
    else {
      const ico = { bg: '🌲', tile: '🟫', tile_locked: '🔒', aji: '🐶', aji_carriage: '🛒', proj_jelly: '🐾', boss: '👹', mob_goblin: '🟢', mob_mouse: '⚡', mob_knight: '🛡️', mob_imp: '🔮', mob_golem: '🔥' };
      thumb.innerHTML = `<span style="font-size:20px">${ico[key] || '🖼️'}</span>`;
    }
    const lbl = document.createElement('div'); lbl.className = 'upload-label'; lbl.textContent = label;
    const resetBtn = document.createElement('button'); resetBtn.className = 'upload-reset'; resetBtn.textContent = '×';
    resetBtn.onclick = (e) => { e.stopPropagation(); if (type === 'common') AJI.Assets.custom[key] = null; else delete AJI.Assets.custom.animals[`${key}_t${tier}`]; AJI.Assets.notify(); buildAssetModalUI(); };
    slot.appendChild(thumb); slot.appendChild(lbl); slot.appendChild(resetBtn);
    slot.onclick = () => { pendingUploadTarget = { type, key, tier }; if (fileInput) { fileInput.value = ''; fileInput.click(); } };
    return slot;
  }

  function buildAssetModalUI() {
    const body = document.getElementById('asset-modal-body');
    if (!body) return;
    body.innerHTML = '';
    const t1 = document.createElement('div'); t1.className = 'asset-group-title'; t1.textContent = '공통 에셋 & 신규 5종 몬스터 (images/common/)'; body.appendChild(t1);
    const commonGrid = document.createElement('div'); commonGrid.className = 'common-asset-grid';
    [
      { key: 'bg', label: '전투 배경', img: AJI.Assets.getBg(state.chapter) },
      { key: 'tile', label: '그리드 발판', img: AJI.Assets.getTile() },
      { key: 'tile_locked', label: '잠긴 발판', img: getLockedTileImg() },
      { key: 'aji', label: '아지 본체', img: AJI.Assets.getAji() },
      { key: 'aji_carriage', label: '마법 마차', img: getCarriageImg() },
      { key: 'proj_jelly', label: '젤리 발바닥', img: getJellyProjImg() },
      { key: 'boss', label: '중앙 보스', img: AJI.Assets.getBoss(state.chapter) },
      { key: 'mob_goblin', label: '태엽 고블린', img: getMobImgSafe('goblin') },
      { key: 'mob_mouse', label: '증기 폭주쥐', img: getMobImgSafe('mouse') },
      { key: 'mob_knight', label: '톱니 방패병', img: getMobImgSafe('knight') },
      { key: 'mob_imp', label: '룬 부유악동', img: getMobImgSafe('imp') },
      { key: 'mob_golem', label: '용광로 거인', img: getMobImgSafe('golem') }
    ].forEach(it => commonGrid.appendChild(createUploadSlotEl('common', it.key, 0, it.label, it.img)));
    body.appendChild(commonGrid);

    const t2 = document.createElement('div'); t2.className = 'asset-group-title'; t2.textContent = '출전 동물 7종 × 진화 1~3단계'; body.appendChild(t2);
    state.deck.forEach(aid => {
      const def = AJI.ANIMALS[aid]; if (!def) return;
      const row = document.createElement('div'); row.className = 'animal-asset-row'; row.innerHTML = `<div class="animal-asset-name">${def.name} (${def.names.join(' → ')})</div>`;
      const grid = document.createElement('div'); grid.className = 'tier-upload-grid';
      [1, 2, 3].forEach(tier => grid.appendChild(createUploadSlotEl('animal', aid, tier, `${tier}단 (${def.names[tier - 1]})`, AJI.Assets.getAnimal(aid, tier))));
      row.appendChild(grid); body.appendChild(row);
    });

    const sel = document.getElementById('dev-animal-select');
    if (sel) { sel.innerHTML = ''; state.deck.forEach(aid => { const opt = document.createElement('option'); opt.value = aid; opt.textContent = AJI.ANIMALS[aid]?.name || aid; sel.appendChild(opt); }); }
  }

  function openAssetModal() {
    state.modalPaused = true; state.paused = true;
    document.getElementById('map-overlay')?.classList.remove('visible');
    buildAssetModalUI(); document.getElementById('asset-modal')?.classList.add('open');
  }

  function closeAssetModal() {
    document.getElementById('asset-modal')?.classList.remove('open');
    state.modalPaused = false;
    if (!state.gameOver && !state.victory && !state.rlOpen && !state.detailOpen) setPaused(false);
  }

  function devQuickSpawn(level) {
    const sel = document.getElementById('dev-animal-select'), aid = sel?.value || state.deck[0] || 'bear';
    if (!spawnToBench(aid, level)) {
      const eg = state.grid.findIndex((s, idx) => s === null && !state.lockedCells[idx]);
      if (eg >= 0) state.grid[eg] = makeUnit(aid, level);
    }
    renderBench();
  }

  /* ==========================================================================
     11. 스테이지 시작 · 60FPS 메인 루프 · 이벤트 연결
     ========================================================================== */
  function startStage(chapter = 1, stage = 1, silent = false) {
    state.chapter = chapter; state.stage = stage; state.stageCfg = AJI.getStageConfig(chapter, stage);
    state.deck = [...(AJI.Save.data.deck || AJI.DEFAULT_DECK_7)];
    const outBonus = AJI.getOutgameBonuses();
    state.gold = state.stageCfg.startGold + outBonus.startGoldBonus;
    state.ajiMaxHp = 100 + outBonus.ajiMaxHpBonus; state.ajiHp = state.ajiMaxHp; state.ajiShield = 0;
    state.buffs.atk.active = 0; state.buffs.atk.cd = 0; state.buffs.spd.active = 0; state.buffs.spd.cd = 0;
    state.lockedCells.fill(false); state.stageCfg.lockedIndices.forEach(idx => { if (idx >= 0 && idx < 30) state.lockedCells[idx] = true; });
    state.unlockCount = 0; state.wave = 1; state.maxWaves = state.stageCfg.maxWaves || 30; state.frostTimer = 15;
    state.paused = false; state.modalPaused = false; state.rlOpen = false; state.detailOpen = false; state.gameOver = false; state.victory = false;
    state.grid.fill(null); state.bench.fill(null);
    state.enemies = []; state.spawnQueue = []; state.projectiles = []; state.hazards = [];
    state.particles = []; state.hitEffects = []; state.floatingTexts = []; state.lightPillars = []; state.shockwaves = [];
    state.evoAnims = [];
    state.hitstopTimer = 0; state.rlMods = createEmptyRlMods(); state.selected = null;
    resetDragState();

    state.grid[2] = makeUnit(state.deck[0] || 'bear', 1);
    state.bench[0] = makeUnit(state.deck[1] || 'rabbit', 1);

    ['map-overlay', 'roguelike-modal', 'unit-detail-modal'].forEach(id => document.getElementById(id)?.classList.remove('visible', 'open'));
    document.getElementById('screen-battle')?.classList.add('active');
    document.getElementById('screen-lobby')?.classList.remove('active');

    initCentralBoss(); computeLayout(); triggerBossIntroFX(silent);
    requestAnimationFrame(() => computeLayout());
    if (!silent) AJI.Sound?.playBgm?.(state.stageCfg.isBoss ? 'bgm_boss' : 'bgm_battle');

    initBenchDOM(); AJI.Slot?.reset?.(); AJI.Assets?.applyDomIcons?.();
    startWave(1); renderBench(); updateInspector(); syncSpeedAndSoundUI(); setPaused(false);
  }

  function gameLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (document.getElementById('screen-battle')?.classList.contains('active')) {
      if (!state.paused && !state.gameOver && !state.victory) {
        if (state.hitstopTimer > 0) state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
        else {
          const steps = (state.speedMult || 1) >= 2 ? 2 : 1;
          for (let s = 0; s < steps; s++) { updateSimulation(dt); if (state.paused || state.gameOver || state.victory) break; }
          updateHUD();
        }
      }
      renderBattleCanvas();
    }
    requestAnimationFrame(gameLoop);
  }

  function bindEvents() {
    document.getElementById('btn-boss-test')?.remove();
    canvas.addEventListener('pointerdown', (ev) => {
      if (dragState.activePointerId !== null) return;
      cacheHitRects();
      const idx = hitTestGridCached(ev.clientX, ev.clientY);
      if (idx >= 0) onSlotPointerDown(ev, 'grid', idx);
      else { state.selected = null; renderBench(); updateInspector(); }
    });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', (ev) => finishPointerInteraction(ev, false));
    window.addEventListener('pointercancel', (ev) => finishPointerInteraction(ev, true));

    const bind = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
    bind('btn-buff-atk', () => activateAjiBuff('atk'));
    bind('btn-buff-spd', () => activateAjiBuff('spd'));
    bind('btn-pause', () => { if (!state.gameOver && !state.victory && !state.rlOpen && !state.detailOpen) { playSfx('click'); setPaused(!state.paused); } });
    bind('btn-speed', () => { state.speedMult = (state.speedMult || 1) >= 2 ? 1 : 2; playSfx('click'); syncSpeedAndSoundUI(); showBanner(state.speedMult >= 2 ? '⚡ 2배속 전투 ON!' : '▶ 1배속 전투', 'tier2', 1100); });
    bind('btn-battle-sound', () => { AJI.Sound?.toggle?.(); syncSpeedAndSoundUI(); });
    AJI.Sound?.onToggle?.(() => syncSpeedAndSoundUI());
    bind('btn-skip', () => {
      if (state.paused || state.wave >= state.maxWaves || state.waveElapsed < SKIP_UNLOCK_SEC) return;
      const bonus = Math.max(3, Math.round(state.waveTimer * 1.5));
      state.gold += bonus; playSfx('coin'); addFloatingText(mapW * 0.5, mapH * 0.25, `웨이브 스킵! +${bonus}G`, '#4ade80', 15); startWave(state.wave + 1);
    });
    bind('btn-to-lobby', () => { playSfx('click'); state.paused = true; AJI.Lobby?.open?.(); });
    bind('overlay-action-btn', () => { playSfx('click'); if (state.gameOver || state.victory) startStage(state.chapter, state.stage, false); else setPaused(false); });
    bind('overlay-lobby-btn', () => { playSfx('click'); state.paused = true; AJI.Lobby?.open?.(); });
    bind('btn-rl-reroll', rerollRoguelike);
    bind('btn-custom-img', openAssetModal);
    bind('btn-modal-x', closeAssetModal);
    bind('btn-close-resume', closeAssetModal);
    bind('btn-reset-all-img', () => {
      ['bg', 'tile', 'tile_locked', 'aji', 'aji_carriage', 'proj_jelly', 'boss', 'mob_goblin', 'mob_mouse', 'mob_knight', 'mob_imp', 'mob_golem'].forEach(k => { AJI.Assets.custom[k] = null; });
      AJI.Assets.custom.animals = {}; AJI.Assets.notify(); buildAssetModalUI();
    });
    bind('dev-spawn-1', () => devQuickSpawn(1));
    bind('dev-spawn-5', () => devQuickSpawn(5));
    bind('dev-spawn-8', () => devQuickSpawn(8));
    bind('dev-add-gold', () => { state.gold += 500; updateHUD(); });
    bind('dev-open-rl', () => { closeAssetModal(); openRoguelikeModal(Math.max(3, state.wave)); });

    fileInput?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file || !pendingUploadTarget) return;
      const img = new Image();
      img.onload = () => {
        AJI.Assets.computeTrim(img, !(pendingUploadTarget.type === 'common' && pendingUploadTarget.key === 'bg'));
        if (pendingUploadTarget.type === 'common') AJI.Assets.custom[pendingUploadTarget.key] = img;
        else AJI.Assets.custom.animals[`${pendingUploadTarget.key}_t${pendingUploadTarget.tier}`] = img;
        AJI.Assets.notify(); buildAssetModalUI();
      };
      img.src = URL.createObjectURL(file);
    });

    AJI.Assets.onChange(() => { renderBench(); updateInspector(); });
    window.addEventListener('resize', () => computeLayout());
  }

  function init() {
    injectBattleUiCSS(); relocateBossHudToTopDock();
    canvas = document.getElementById('battle-canvas'); ctx = canvas ? canvas.getContext('2d') : null;
    mapContainer = document.getElementById('map-container'); dragGhost = document.getElementById('drag-ghost'); fileInput = document.getElementById('hidden-file-input');
    bindEvents();
    startStage(AJI.Save.data.selectedChapter || 1, AJI.Save.data.selectedStage || 1, true);
    if (!loopStarted) { loopStarted = true; requestAnimationFrame(gameLoop); }
  }

  AJI.Battle = {
    state, init, startStage, updateHUD, renderBench, updateInspector, spawnToBench,
    showBanner, openAssetModal, openRoguelikeModal,
    isBenchFull: () => state.bench.every(s => s !== null),
    addBottomFloatText: (msg, color = '#fde047') => addFloatingText(mapW * 0.5, mapH * 0.90, msg, color, 13),
    setModalPause: (isOpen) => {
      state.modalPaused = isOpen;
      if (isOpen) state.paused = true;
      else if (!state.gameOver && !state.victory && !state.rlOpen && !state.detailOpen) setPaused(false);
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
// End of battle.js
