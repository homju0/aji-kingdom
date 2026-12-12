// [Clean Build] 《아지왕국 원정대》 lobby.js
/* ============================================================================
   《아지왕국 원정대》 lobby.js (3단계: 고시인성 풀스크린 로비 + 아지 등급 오라 + 대형 편성)
   - [전투(로비)]: 풀블리드 동화 무대 + 중앙 초대형 스테이지 타이틀 + 8단계 진행 점 + 대형 출격 버튼
   - [아지 무대]: 살아 움직이는 아지 & 마차 + 희귀/영웅/전설 코스튬 전용 반짝임 오라 이펙트
   - [편성]: 4+3 대형 출전 카드 + [팀 편성] 교체 모드 + 3열 보유 동물 / 10종 애착 유물 전환
   - [풀스크린 캐릭터 쇼케이스]: 224px 초대형 캐릭터 + 1~3단 전환 + 정보/레벨업 + 3파츠 악세사리 + 좌표 미세조정
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const TEST_COIN = 999999;
  const TEST_GEM = 999999;
  const TEST_STAMP = 500;

  const AJI_SPEECHES = [
    '멍! 오늘도 출격 준비 완료! 🐾',
    '쓰다듬어줘서 행복해멍! 💕',
    '무한의 태엽은 내가 지킨다멍! ⚙️',
    '단풍 낙엽 밟으러 가자멍! 🍁',
    '밧줄 터그 놀이 한 판 하자멍! 🪢',
    '간식 챙겼지멍? 뼈다귀 최고! 🦴',
    '동료들아, 나만 믿고 따라와멍! 👑'
  ];

  // data.js에 promoteAjiCostume이 누락되어 있어도 안전하게 작동하도록 보강
  function ensureAjiPromoteHelper() {
    if (!AJI.Costume || typeof AJI.Costume.promoteAjiCostume === 'function') return;
    AJI.Costume.promoteAjiCostume = function (theme, rarity) {
      const d = AJI.Save.data;
      const meta = this.getRarityMeta(rarity);
      if (!meta.nextRarity) return { ok: false, reason: '이미 최고 등급(전설)입니다.' };
      if ((d.ajiCoin || 0) < meta.promoteCost) {
        return { ok: false, reason: `아지코인이 부족합니다 (🪙${meta.promoteCost.toLocaleString()} 필요).` };
      }

      const oldKey = this.makeAjiKey(theme, rarity);
      const item = d.ownedAjiCostumes[oldKey];
      if (!item || item.level < 10) return { ok: false, reason: 'Lv.10 달성 후 상위 승급이 가능합니다.' };

      d.ajiCoin -= meta.promoteCost;
      const leftover = item.extra || 0;
      if (leftover > 0) {
        d.ownedAjiCostumes[oldKey] = { level: 1, exp: 0, extra: 0 };
        if (leftover > 1) this.applyCopies(d.ownedAjiCostumes[oldKey], leftover - 1);
      } else {
        delete d.ownedAjiCostumes[oldKey];
      }

      const nextRarity = meta.nextRarity;
      const grantRes = this.grantAjiCostume(theme, nextRarity, 1);

      const eq = d.equippedAjiCostume;
      if (eq && eq.theme === theme && eq.rarity === rarity) {
        d.equippedAjiCostume = { theme, rarity: nextRarity };
      }

      AJI.Save.save();
      if (AJI.Assets?.notify) AJI.Assets.notify();
      return { ok: true, nextRarity, grantRes };
    };
  }

  function playSfx(name, opts) {
    if (AJI.Sound && typeof AJI.Sound.play === 'function') {
      AJI.Sound.play(name, opts);
    }
  }

  function uiIcon(key, fallbackEmoji, sizePx = 14) {
    if (AJI.Assets && typeof AJI.Assets.iconHtml === 'function') {
      return AJI.Assets.iconHtml(key, fallbackEmoji, sizePx);
    }
    return fallbackEmoji;
  }

  function formatShortNum(val) {
    const n = Math.floor(Number(val) || 0);
    if (n >= 100000000) {
      const v = Math.floor(n / 10000000) / 10;
      return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}억`;
    }
    if (n >= 1000000) return `${Math.floor(n / 10000).toLocaleString()}만`;
    if (n >= 10000) {
      const v = Math.floor(n / 1000) / 10;
      return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}만`;
    }
    return n.toLocaleString();
  }

  function copyTextSafe(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('📋 좌표 JSON 복사 완료! 채팅창에 붙여넣어 주세요.');
    } catch (e) {
      showToast('복사에 실패했습니다.');
    }
  }

  /* ==========================================================================
     1. 로비 전용 보강 CSS (style.css 고시인성 시스템과 완벽 동기화)
     ========================================================================== */
  function injectLobbyFontAndCSS() {
    if (!document.getElementById('aji-rounded-font')) {
      const link = document.createElement('link');
      link.id = 'aji-rounded-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@700;900&display=swap';
      document.head.appendChild(link);
    }

    const old = document.getElementById('aji-lobby-extra-css');
    if (old) old.remove();

    const style = document.createElement('style');
    style.id = 'aji-lobby-extra-css';
    style.textContent = `
      body, button, select, input {
        font-family: 'Jua', 'Noto Sans KR', 'Malgun Gothic', sans-serif !important;
        letter-spacing: 0.25px;
      }

      /* 상단 바 버튼 크기 & 보석 알약 가독성 보장 */
      #lobby-top-bar .hud-pill.gem,
      .hs-cur-pill.gem {
        width: auto !important;
        height: auto !important;
        min-width: fit-content !important;
        border-radius: 99px !important;
        background: rgba(14, 34, 62, 0.9) !important;
        overflow: visible !important;
      }
      #btn-lobby-sound {
        background: linear-gradient(180deg, #b57a49 0%, #7d4c24 100%);
        color: #fff4b8; border: 2px solid #2b1407;
        font-size: 14px !important; height: 31px !important; padding: 0 8px !important; flex-shrink: 0 !important;
      }
      #btn-lobby-sound.muted { opacity: 0.62; color: #e2cbb4; }
      #btn-lobby-img {
        font-size: 12px !important; height: 31px !important; padding: 0 8px !important; flex-shrink: 0 !important;
      }

      /* 풀스크린 아지 말풍선 */
      .hub-aji-speech {
        position: absolute;
        left: 50%;
        top: 32%;
        transform: translateX(-50%) scale(0.84);
        background: #fffdf5;
        color: #3b1d0b;
        border: 3px solid #2b1407;
        border-radius: 18px;
        padding: 7px 16px;
        font-size: 14.5px;
        white-space: nowrap;
        box-shadow: 0 4px 0 #2b1407, 0 8px 18px rgba(0, 0, 0, 0.35);
        opacity: 0;
        pointer-events: none;
        z-index: 8;
        transition: opacity 0.2s, transform 0.22s cubic-bezier(0.22, 1.4, 0.36, 1);
      }
      .hub-aji-speech.show {
        opacity: 1;
        transform: translateX(-50%) scale(1);
      }
      .hub-aji-speech::after {
        content: ''; position: absolute; bottom: -10px; left: 50%; transform: translateX(-50%);
        border-width: 10px 8px 0 8px; border-style: solid;
        border-color: #2b1407 transparent transparent transparent;
      }

      /* 아지 코스튬 등급 배지 (풀스크린 하단 요약 바 내부) */
      .hub-rarity-pill {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 9px; border-radius: 99px;
        font-size: 12px; color: #fff;
        border: 1.5px solid rgba(255, 255, 255, 0.65);
        text-shadow: var(--outline-sm);
      }
      .hub-rarity-pill.common    { background: #16a34a; }
      .hub-rarity-pill.rare      { background: #0284c7; }
      .hub-rarity-pill.epic      { background: #7e22ce; box-shadow: 0 0 8px rgba(192, 132, 252, 0.8); }
      .hub-rarity-pill.legendary { background: linear-gradient(180deg, #f59e0b, #b45309); border-color: #fef08a; box-shadow: 0 0 10px rgba(250, 204, 21, 0.9); }

      /* 스테이지 선택 팝업 내부 스타일 */
      .ch-nav-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ch-arrow-btn {
        width: 40px; height: 40px; border-radius: 12px;
        border: 2px solid #2b1407;
        background: linear-gradient(180deg, #c2834e 0%, #8a5328 100%);
        color: #fff; font-size: 17px; cursor: pointer;
        box-shadow: 0 3px 0 #2b1407, inset 0 1.5px 0 rgba(255, 255, 255, 0.4);
        text-shadow: var(--outline-sm);
      }
      .ch-arrow-btn:disabled { opacity: 0.38; cursor: not-allowed; }
      .stage-pill-btn {
        position: relative;
        background: linear-gradient(180deg, #fff9ea 0%, #edd4a6 100%);
        border: 2px solid #2b1407; border-radius: 12px;
        padding: 9px 4px; color: #3b1d0b; font-size: 14.5px; cursor: pointer;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        box-shadow: 0 3px 0 #2b1407;
      }
      .stage-pill-btn.boss {
        border-color: #881337;
        background: linear-gradient(180deg, #fff1f2 0%, #fecdd3 100%);
        color: #881337;
        box-shadow: 0 3px 0 #881337;
      }
      .stage-pill-btn.selected {
        border-color: #2b1407;
        background: linear-gradient(180deg, #ffe266 0%, #f59e0b 100%);
        box-shadow: 0 3px 0 #2b1407, 0 0 12px rgba(255, 212, 59, 0.85);
        color: #ffffff;
        text-shadow: var(--outline-sm);
      }
      .stage-pill-btn.cleared::after { content: '✅'; position: absolute; top: 3px; right: 4px; font-size: 10.5px; }
      .stage-info-parchment {
        font-size: 12.5px; color: #3b1d0b;
        background: #fff9eb; border: 2px solid #d49e58;
        border-radius: 12px; padding: 9px 11px; line-height: 1.5;
      }

      /* =====================================================================
         [TAB 2] 대형 일러스트 편성 화면 (4+3 출전 & 3열 보유)
         ===================================================================== */
      .tm-section-head {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        background: linear-gradient(180deg, #875029 0%, #5c341a 100%);
        border: 2.5px solid #2b1407;
        border-radius: 13px;
        padding: 7px 11px;
        color: #fff6d6;
        font-size: 15.5px;
        text-shadow: var(--outline-sm);
        box-shadow: 0 3px 0 #2b1407, inset 0 1.5px 0 rgba(255, 244, 200, 0.35);
      }
      .tm-edit-banner {
        background: linear-gradient(90deg, #fef08a, #fde047);
        color: #3b1d0b;
        border: 2px solid #2b1407;
        border-radius: 11px;
        padding: 7px 10px;
        font-size: 13px;
        text-align: center;
      }

      .tm-deck-wrap { display: flex; flex-direction: column; gap: 7px; }
      .tm-deck-row-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
      .tm-deck-row-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 76%; margin: 0 auto; }
      .tm-roster-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }

      .hero-card {
        position: relative;
        background: linear-gradient(180deg, #85512d 0%, #593319 100%);
        border: 2.5px solid #2b1407;
        border-radius: 14px;
        padding: 4px 4px 5px;
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        cursor: pointer;
        box-shadow: 0 3.5px 0 #2b1407, inset 0 1.5px 0 rgba(255, 240, 200, 0.35);
        transition: transform 0.1s, box-shadow 0.14s, border-color 0.14s;
      }
      .hero-card:active { transform: translateY(2px) scale(0.97); }
      .hero-card.in-deck {
        background: linear-gradient(180deg, #b86f2c 0%, #7d4518 100%);
      }
      .hero-card.edit-selected {
        border-color: #38bdf8 !important;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.55), 0 0 14px #38bdf8 !important;
        transform: translateY(-2px);
      }
      .hero-card.locked {
        opacity: 0.64;
        filter: grayscale(0.65);
      }

      .hero-card-art {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1.05;
        border-radius: 10px;
        background: radial-gradient(circle at 50% 42%, #fffbf0 0%, #ebd09e 100%);
        border: 1.5px solid #cfa05d;
        overflow: hidden;
        display: flex; align-items: center; justify-content: center;
      }
      .hero-card-art canvas { width: 98%; height: 98%; object-fit: contain; display: block; }
      .hero-card-lv {
        position: absolute; top: 3px; left: 3px; z-index: 3;
        background: rgba(34, 16, 6, 0.92);
        color: #ffe46b;
        border: 1.5px solid rgba(255, 224, 102, 0.72);
        font-size: 11px; padding: 0.5px 5.5px; border-radius: 6px;
        text-shadow: var(--outline-sm);
      }
      .hero-card-tr {
        position: absolute; top: 3px; right: 3px; z-index: 3;
        display: flex; flex-direction: column; align-items: flex-end; gap: 2px;
      }
      .hero-card-acc {
        background: #0284c7; color: #fff;
        font-size: 10px; padding: 0.5px 5px; border-radius: 5px;
        border: 1px solid #bae6fd;
        text-shadow: var(--outline-sm);
      }
      .hero-card-deck-tag {
        background: #f59e0b; color: #ffffff;
        font-size: 10px; padding: 0.5px 5px; border-radius: 5px;
        border: 1px solid #2b1407;
        text-shadow: var(--outline-sm);
      }
      .hero-card-name {
        position: absolute; left: 0; right: 0; bottom: 0; z-index: 3;
        background: linear-gradient(180deg, transparent 0%, rgba(30, 14, 4, 0.88) 42%, rgba(30, 14, 4, 0.97) 100%);
        color: #ffffff;
        text-align: center;
        font-size: 12.5px;
        padding: 7px 2px 2.5px;
        text-shadow: var(--outline-sm);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }

      .hero-card-gauge {
        position: relative;
        width: 100%; height: 17px;
        background: rgba(30, 14, 5, 0.88);
        border: 1.5px solid rgba(240, 196, 122, 0.65);
        border-radius: 99px;
        overflow: hidden;
        display: flex; align-items: center; justify-content: center;
      }
      .hero-card-gauge-fill {
        position: absolute; left: 0; top: 0; bottom: 0;
        background: linear-gradient(90deg, #0ea5e9, #38bdf8);
      }
      .hero-card-gauge-fill.ready {
        background: linear-gradient(90deg, #16a34a, #4ade80);
      }
      .hero-card-gauge-txt {
        position: relative; z-index: 2;
        font-size: 10.5px; color: #ffffff;
        text-shadow: var(--outline-sm);
      }

      /* 편성 하단 [동물 동료 | 애착 유물] 전환 바 */
      .tm-sub-switch {
        display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
        background: linear-gradient(180deg, #5c351c 0%, #422310 100%);
        padding: 5px; border-radius: 14px;
        border: 2.5px solid #2b1407;
        margin-top: 2px;
      }
      .tm-sub-btn {
        height: 44px; border-radius: 10px; border: 2px solid transparent;
        background: transparent; color: #f6dfc2; font-size: 14.5px;
        cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;
        text-shadow: var(--outline-sm);
      }
      .tm-sub-btn.active {
        background: linear-gradient(180deg, #ffde55 0%, #e59312 100%);
        border-color: #2b1407; color: #ffffff;
        box-shadow: 0 2.5px 0 #2b1407, inset 0 1.5px 0 rgba(255, 255, 255, 0.55);
      }

      /* 애착 유물 10종 대형 그리드 카드 */
      .tr-grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .tr-card {
        background: linear-gradient(180deg, #fffbf0 0%, #f3dfb8 100%);
        border: 2.5px solid #cfa05d;
        border-radius: 14px; padding: 9px;
        display: flex; flex-direction: column; align-items: center; gap: 5px;
        text-align: center; color: #3b1d0b;
        box-shadow: 0 3.5px 0 rgba(62, 30, 12, 0.45);
      }
      .tr-card.rarity-common { border-color: #22c55e; }
      .tr-card.rarity-rare { border-color: #0ea5e9; }
      .tr-card.rarity-epic { border-color: #a855f7; background: linear-gradient(180deg, #fcf5ff, #efe0ff); }
      .tr-card.rarity-legendary { border-color: #f59e0b; background: linear-gradient(145deg, #fffdf0, #fde68a); }
      .tr-card.locked { opacity: 0.58; filter: grayscale(0.75); }
      .tr-art {
        width: 82px; height: 82px; border-radius: 12px;
        background: radial-gradient(circle at 50% 45%, #ffffff, #ecd3a4);
        border: 1.5px solid #d4a15e;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; font-size: 40px;
      }
      .tr-art img { width: 92%; height: 92%; object-fit: contain; }

      /* =====================================================================
         [풀스크린 캐릭터 쇼케이스] (224px 초대형 + 좌표 보정)
         ===================================================================== */
      #hero-detail-overlay {
        position: absolute; inset: 0; z-index: 80;
        display: none; flex-direction: column;
        background: linear-gradient(180deg, #6b3d1e 0%, #4b2812 52%, #f5e2bc 52%, #e5c48c 100%);
        overflow: hidden;
      }
      #hero-detail-overlay.open { display: flex; animation: hsFadeIn 0.16s ease-out; }
      @keyframes hsFadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

      .hs-stage {
        position: relative;
        height: 44%;
        min-height: 250px;
        max-height: 365px;
        background: radial-gradient(circle at 50% 54%, #c27834 0%, #7d451c 56%, #42200c 100%);
        border-bottom: 3.5px solid #2b1407;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 8px 10px 6px;
        flex-shrink: 0;
        overflow: hidden;
      }
      .hs-stage-top {
        position: absolute; top: 8px; left: 10px; right: 10px;
        display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;
        z-index: 5; pointer-events: none;
      }
      .hs-title-block { display: flex; flex-direction: column; gap: 4px; }
      .hs-name-line {
        font-size: 22px; color: #ffffff;
        text-shadow: var(--outline-lg);
        display: flex; align-items: center; gap: 6px;
      }
      .hs-badges-line { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }

      .hs-right-block {
        display: flex; flex-direction: column; align-items: flex-end; gap: 4px;
        pointer-events: auto;
      }
      .hs-cur-row { display: flex; gap: 4px; }
      .hs-cur-pill {
        display: inline-flex; align-items: center; gap: 3.5px;
        background: rgba(28, 14, 5, 0.88);
        border: 1.5px solid #f0c264;
        border-radius: 99px;
        padding: 2.5px 9px; font-size: 12px; color: #ffe46b;
        text-shadow: var(--outline-sm);
      }
      .hs-stat-mini {
        background: rgba(28, 14, 5, 0.82);
        border: 1.5px solid rgba(255, 224, 150, 0.55);
        border-radius: 9px;
        padding: 3px 9px; font-size: 12px; color: #ffffff;
        text-shadow: var(--outline-sm);
        display: flex; gap: 8px;
      }

      .hs-giant-canvas-wrap {
        position: relative;
        width: 224px; height: 224px;
        margin-top: 22px;
        display: flex; align-items: center; justify-content: center;
        z-index: 3;
      }
      .hs-giant-glow {
        position: absolute; width: 196px; height: 196px; border-radius: 50%;
        background: radial-gradient(circle, rgba(255, 245, 200, 0.45) 0%, rgba(255, 210, 90, 0.12) 55%, transparent 72%);
        pointer-events: none;
      }
      .hs-giant-canvas-wrap canvas {
        position: relative; z-index: 2;
        width: 224px; height: 224px;
        object-fit: contain; display: block;
        filter: drop-shadow(0 8px 14px rgba(34, 12, 2, 0.55));
      }

      .hs-stage-controls {
        position: absolute; bottom: 8px; left: 10px; right: 10px;
        display: flex; align-items: center; justify-content: space-between;
        z-index: 6;
      }
      .hs-tier-pills { display: flex; gap: 5px; }
      .hs-tier-btn {
        border-radius: 99px; border: 2px solid #2b1407;
        background: rgba(54, 28, 12, 0.9); color: #ffefd2;
        padding: 4px 11px; font-size: 12px; cursor: pointer;
        text-shadow: var(--outline-sm);
        box-shadow: 0 2px 0 #2b1407;
      }
      .hs-tier-btn.active {
        background: linear-gradient(180deg, #ffe266, #e59312);
        color: #ffffff;
      }
      .hs-tuner-toggle {
        border-radius: 99px; border: 2px solid #2b1407;
        background: linear-gradient(180deg, #38bdf8, #0284c7);
        color: #fff; padding: 4px 11px; font-size: 12px; cursor: pointer;
        box-shadow: 0 2.5px 0 #2b1407;
        text-shadow: var(--outline-sm);
      }
      .hs-tuner-toggle.on {
        background: linear-gradient(180deg, #ffe266, #d97706);
        color: #ffffff;
      }

      .hs-lower {
        flex: 1; min-height: 0;
        display: flex; flex-direction: column;
        background: linear-gradient(180deg, #fff8e7 0%, #edd4a6 100%);
        overflow: hidden;
      }
      .hs-tabs {
        display: grid; grid-template-columns: 1fr 1fr;
        background: #5c351c;
        border-bottom: 2.5px solid #2b1407;
        flex-shrink: 0;
      }
      .hs-tab-btn {
        height: 44px; border: none; background: transparent;
        color: #f0d7b8; font-size: 15px; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 5px;
        text-shadow: var(--outline-sm);
      }
      .hs-tab-btn.active {
        background: linear-gradient(180deg, #fff8e8 0%, #f5e2bc 100%);
        color: #3b1d0b;
        text-shadow: none;
        border-top: 4px solid #f59e0b;
      }

      .hs-body {
        flex: 1; min-height: 0;
        overflow-y: auto; -webkit-overflow-scrolling: touch;
        padding: 10px;
        display: flex; flex-direction: column; gap: 9px;
        color: #3b1d0b;
        touch-action: pan-y;
      }

      .hs-part-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
      .hs-part-card {
        position: relative;
        background: linear-gradient(180deg, #ffffff 0%, #f2ddb8 100%);
        border: 2.5px dashed #b07638;
        border-radius: 13px; padding: 6px 4px;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        cursor: pointer; color: #3b1d0b;
      }
      .hs-part-card.equipped { border-style: solid; }
      .hs-part-card.selected {
        border-color: #0284c7 !important; border-style: solid !important;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.38);
      }
      .hs-part-card.rarity-common { border-color: #22c55e; background: linear-gradient(180deg, #f0fdf4, #dcfce7); }
      .hs-part-card.rarity-rare { border-color: #0ea5e9; background: linear-gradient(180deg, #f0f9ff, #dbeafe); }
      .hs-part-card.rarity-epic { border-color: #a855f7; background: linear-gradient(180deg, #faf5ff, #f3e8ff); }
      .hs-part-card.rarity-legendary { border-color: #f59e0b; background: linear-gradient(180deg, #fefce8, #fef08a); }
      .hs-part-thumb { width: 50px; height: 50px; display: flex; align-items: center; justify-content: center; font-size: 28px; }
      .hs-part-thumb canvas { width: 100%; height: 100%; object-fit: contain; }

      .tuner-box {
        background: #fffdf5; border: 2px solid #cfa05d; border-radius: 13px;
        padding: 10px; display: flex; flex-direction: column; gap: 8px;
      }
      .tuner-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #3b1d0b; }
      .tuner-row label { width: 68px; flex-shrink: 0; }
      .tuner-row input[type="range"] { flex: 1; accent-color: #d97706; }
      .tuner-row span { width: 48px; text-align: right; color: #b45309; font-size: 12px; }

      .hs-footer {
        height: 68px;
        background: linear-gradient(180deg, #855029 0%, #553017 100%);
        border-top: 3px solid #2b1407;
        padding: 8px 10px;
        display: flex; align-items: center; gap: 8px;
        flex-shrink: 0;
      }
      .hs-back-btn {
        width: 54px; height: 48px;
        border-radius: 13px; border: 2.5px solid #2b1407;
        background: linear-gradient(180deg, #c2834e, #854e24);
        color: #ffffff; font-size: 23px; cursor: pointer;
        box-shadow: 0 3.5px 0 #2b1407, inset 0 1.5px 0 rgba(255, 255, 255, 0.4);
        text-shadow: var(--outline-sm);
        flex-shrink: 0;
      }
      .hs-back-btn:active { transform: translateY(2px); }
      .hs-main-cta {
        flex: 1; height: 48px;
        border-radius: 13px; border: 2.5px solid #2b1407;
        background: linear-gradient(180deg, #ffde55 0%, #e59312 100%);
        color: #ffffff; font-size: 15px; cursor: pointer;
        text-shadow: var(--outline-sm);
        box-shadow: 0 3.5px 0 #2b1407, inset 0 2px 0 rgba(255, 255, 255, 0.5);
        display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.15;
      }
      .hs-main-cta.blue {
        background: linear-gradient(180deg, #38bdf8, #0284c7);
      }
      .hs-main-cta.green {
        background: linear-gradient(180deg, #4ade80, #16a34a);
      }
      .hs-main-cta:disabled { opacity: 0.48; filter: grayscale(0.6); cursor: not-allowed; }

      /* 아지 탭 / 코스튬 목록 / 앨범 공용 스타일 */
      .lobby-hero-box {
        display: flex; align-items: center; gap: 12px;
        background: linear-gradient(145deg, #8b542b 0%, #693c1e 60%, #522d15 100%);
        border: 2.5px solid #2b1407; border-radius: 18px; padding: 12px;
        box-shadow: 0 4px 0 #2b1407, inset 0 2px 0 rgba(255, 245, 208, 0.3);
      }
      .lobby-aji-frame {
        width: 100px; height: 100px; border-radius: 16px;
        background: radial-gradient(circle at 50% 45%, #fff9ea 0%, #ebd09c 100%);
        border: 3px solid #ffd85c;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0;
        position: relative;
      }
      .lobby-aji-frame.rarity-epic {
        border-color: #c084fc;
        box-shadow: 0 0 14px rgba(192, 132, 252, 0.85);
      }
      .lobby-aji-frame.rarity-legendary {
        border-color: #fde047;
        box-shadow: 0 0 18px rgba(250, 204, 21, 0.95);
      }
      .lobby-aji-frame canvas { width: 96%; height: 96%; object-fit: contain; display: block; }

      .cos-inv-list { display: flex; flex-direction: column; gap: 7px; }
      .cos-inv-card {
        background: linear-gradient(180deg, #fffaf0 0%, #f5e2bf 100%);
        border: 2.5px solid #cfa05d; border-radius: 13px; padding: 8px 10px;
        display: flex; align-items: center; gap: 10px; color: #3b1d0b;
        box-shadow: 0 2.5px 0 rgba(78, 41, 18, 0.35);
      }
      .cos-inv-card.rarity-common { border-color: #22c55e; }
      .cos-inv-card.rarity-rare { border-color: #0ea5e9; }
      .cos-inv-card.rarity-epic { border-color: #a855f7; background: linear-gradient(180deg, #fcf5ff, #efe0ff); }
      .cos-inv-card.rarity-legendary { border-color: #f59e0b; background: linear-gradient(135deg, #fffdf0, #fef08a); }
      .cos-inv-card.is-equipped { box-shadow: 0 0 0 2.5px #f59e0b, 0 3px 10px rgba(245, 158, 11, 0.35); }
      .cos-inv-icon {
        width: 58px; height: 58px; border-radius: 11px;
        background: radial-gradient(circle at 50% 45%, #ffffff, #ecd3a7);
        border: 2px solid #d8a662;
        display: flex; align-items: center; justify-content: center;
        font-size: 28px; flex-shrink: 0; overflow: hidden; padding: 2px;
      }
      .cos-inv-icon canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .cos-inv-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .cos-exp-track {
        width: 100%; height: 8px; background: rgba(74, 42, 20, 0.22);
        border-radius: 99px; overflow: hidden; border: 1px solid rgba(138, 82, 34, 0.35);
      }
      .cos-exp-fill { height: 100%; background: linear-gradient(90deg, #38bdf8, #22c55e); }
      .cos-exp-fill.max { background: linear-gradient(90deg, #f59e0b, #fde047); }
      .cos-inv-actions { display: flex; flex-direction: column; gap: 4px; flex-shrink: 0; align-items: flex-end; }
      .promo-btn {
        border-radius: 9px; border: 2px solid #2b1407;
        background: linear-gradient(180deg, #ffde55, #d97706);
        color: #ffffff; padding: 5px 9px; font-size: 11.5px; cursor: pointer;
        box-shadow: 0 2px 0 #2b1407; white-space: nowrap;
        text-shadow: var(--outline-sm);
      }
      .promo-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }

      .set-summary-box {
        background: #fff8ea; border: 2px solid #d49e58;
        border-radius: 12px; padding: 9px 11px; font-size: 12.5px; color: #3b1d0b;
        display: flex; flex-direction: column; gap: 5px;
      }
      .set-tier-pills { display: flex; gap: 4px; flex-wrap: wrap; }
      .set-tier-pill {
        font-size: 10.5px; padding: 2px 8px; border-radius: 99px;
        background: #ecd7b2; color: #6b4423; border: 1px solid #d1ae77;
      }
      .set-tier-pill.on { background: #dcfce7; color: #166534; border-color: #4ade80; }

      .tag-chip {
        display: inline-block; font-size: 11px; padding: 2px 8px; border-radius: 99px;
        background: rgba(255, 246, 224, 0.24); color: #ffffff;
        border: 1.5px solid rgba(255, 240, 200, 0.48);
        text-shadow: var(--outline-sm);
      }
      .tag-chip.gold {
        background: linear-gradient(180deg, #ffe46b, #f59e0b);
        color: #ffffff; border: 1.5px solid #2b1407;
      }
      .team-evo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .team-evo-box {
        background: #fff8e8; border: 2px solid #cfa05d;
        border-radius: 10px; padding: 7px 4px; text-align: center; font-size: 11.5px; color: #3b1d0b;
        cursor: pointer;
      }
      .team-evo-box.active-preview {
        border-color: #f59e0b; background: linear-gradient(180deg, #fffbeb, #fde68a);
      }
      .team-skill-box {
        background: #fffdf5; border-left: 4px solid #0ea5e9;
        border-radius: 10px; padding: 9px 11px; font-size: 13px; color: #3b1d0b; line-height: 1.45;
      }

      .mini-action-btn {
        border-radius: 10px; border: 2px solid #2b1407;
        background: linear-gradient(180deg, #ffbe26, #d97706);
        color: #fff; padding: 6px 11px; font-size: 12.5px; cursor: pointer; white-space: nowrap;
        box-shadow: 0 2.5px 0 #2b1407, inset 0 1.5px 0 rgba(255, 255, 255, 0.45);
        text-shadow: var(--outline-sm);
      }
      .mini-action-btn:active:not(:disabled) { transform: translateY(1.5px) scale(0.97); }
      .mini-action-btn.blue   { background: linear-gradient(180deg, #4cc9f0, #0284c7); }
      .mini-action-btn.green  { background: linear-gradient(180deg, #4ade80, #16a34a); }
      .mini-action-btn.red    { background: linear-gradient(180deg, #ff7070, #dc2626); }
      .mini-action-btn.purple { background: linear-gradient(180deg, #c084fc, #7e22ce); }
      .mini-action-btn:disabled { opacity: 0.45; cursor: not-allowed; filter: grayscale(0.5); }

      .aji-up-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        background: #fff9eb; border: 2px solid #d49e58;
        padding: 10px 11px; border-radius: 12px; color: #3b1d0b;
      }
      .album-card {
        background: linear-gradient(180deg, #fffaf0 0%, #efd8af 100%);
        border: 2px solid #cfa05d; border-radius: 12px; padding: 6px;
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        cursor: pointer; text-align: center;
      }
      .album-card.locked { opacity: 0.65; }
      .album-thumb {
        width: 100%; aspect-ratio: 1 / 1; border-radius: 8px; background: #e3c694;
        display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 24px;
      }
      .album-thumb img { width: 100%; height: 100%; object-fit: cover; }

      .promo-dot {
        display: inline-block; width: 9px; height: 9px; border-radius: 50%;
        background: #f43f5e; box-shadow: 0 0 6px #fb7185; border: 1px solid #fff;
      }

      #lobby-toast {
        position: absolute; top: 64px; left: 50%; transform: translateX(-50%) translateY(-10px);
        background: linear-gradient(180deg, #6b3d1e, #42220d);
        border: 2.5px solid #ffe066; color: #ffffff;
        padding: 8px 18px; border-radius: 999px; font-size: 13.5px; z-index: 95;
        opacity: 0; pointer-events: none; white-space: nowrap;
        text-shadow: var(--outline-sm);
        box-shadow: 0 6px 20px rgba(34, 14, 4, 0.65);
        transition: opacity 0.2s, transform 0.22s;
      }
      #lobby-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. 공용 헬퍼
     ========================================================================== */
  function showToast(msg) {
    let el = document.getElementById('lobby-toast');
    if (!el) {
      const shell = document.getElementById('game-shell') || document.body;
      el = document.createElement('div');
      el.id = 'lobby-toast';
      shell.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function createAjiPreviewCanvas(px = 100, specificThemeId = null) {
    if (AJI.Shop && typeof AJI.Shop.createAjiPreviewCanvas === 'function') {
      return AJI.Shop.createAjiPreviewCanvas(px, specificThemeId);
    }
    const dpr = Math.max(window.devicePixelRatio || 1, 2.5);
    const realPx = Math.min(300, Math.max(160, Math.round(px * dpr)));
    const c = document.createElement('canvas');
    c.width = realPx;
    c.height = realPx;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';

    let img = null;
    if (specificThemeId && AJI.Assets?.folder?.ajiCostumes) {
      img = AJI.Assets.folder.ajiCostumes[specificThemeId] || null;
    }
    if (!img && !specificThemeId && AJI.Assets) img = AJI.Assets.getAji();

    if (img && AJI.Sprites?.drawImageFit) {
      const pad = Math.round(realPx * 0.03);
      AJI.Sprites.drawImageFit(g, img, pad, pad, realPx - pad * 2, realPx - pad * 2, true);
      return c;
    }
    if (!specificThemeId && AJI.Sprites?.drawDefaultAji) {
      g.translate(realPx / 2, realPx * 0.92);
      AJI.Sprites.drawDefaultAji(g, realPx * 0.85);
      return c;
    }
    return null;
  }

  function ensureTestAccountCurrencies() {
    if (!AJI.Save || !AJI.Save.data) return;
    const d = AJI.Save.data;
    if (!d.testRichGranted) {
      d.ajiCoin = Math.max(d.ajiCoin || 0, TEST_COIN);
      d.gem = Math.max(d.gem || 0, TEST_GEM);
      d.stamp = Math.max(d.stamp || 0, TEST_STAMP);
      d.testRichGranted = true;
      AJI.Save.save();
    }
  }

  function buildSetSummaryHTML() {
    const sum = AJI.Costume.getEquippedSetSummary();
    const topProg = sum.themeProgress.slice(0, 3)
      .map(p => `${p.icon}${p.name} ${p.count}파츠`)
      .join(' · ');

    const maxThemeCnt = sum.themeProgress.length > 0 ? sum.themeProgress[0].count : 0;
    const tierPills = AJI.COSTUME_SET_TIERS.map(t => {
      const on = maxThemeCnt >= t.count;
      return `<span class="set-tier-pill${on ? ' on' : ''}">${t.label} (${t.desc})</span>`;
    }).join('');

    return `
      <div class="set-summary-box">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <strong style="color:#9a4a08;">✨ 22파츠 세트 효과 (${sum.totalEquipped}/22)</strong>
          <strong style="color:#15803d;">공+${Math.round((sum.totalPartsAtkPct + sum.setDmgPct) * 100)}% · 속+${Math.round(sum.setSpdPct * 100)}%</strong>
        </div>
        <div style="font-size:11.5px; color:#5c3518;">
          ${sum.activeSets.length
            ? `<strong style="color:#15803d;">발동 중:</strong> ${sum.activeSets.join(' / ')}`
            : (topProg ? `현재 착용: ${topProg} (동일 테마 4파츠부터 발동)` : '착용한 코스튬이 없습니다 (아지 1 + 출전 7×3 = 22파츠)')}
        </div>
        <div class="set-tier-pills">${tierPills}</div>
      </div>
    `;
  }

  /* ==========================================================================
     3. 풀스크린 살아 움직이는 아지 인터랙티브 무대 + 등급별 반짝임 오라 (60FPS)
     ========================================================================== */
  function drawFourPointStar(g, x, y, r, color, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.translate(x, y);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * i) / 4;
      const rad = i % 2 === 0 ? r : r * 0.34;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  const AjiHubStage = {
    rafId: null,
    canvas: null,
    ctx: null,
    lastTs: 0,
    time: 0,
    xNorm: 0.42,
    targetXNorm: 0.42,
    facing: 1,
    action: 'idle',
    actionTimer: 2.2,
    actionDur: 2.2,
    particles: [],
    ambientPetals: [],
    auraSparks: [],
    speechIdx: 0,

    initAmbient() {
      this.ambientPetals = [];
      for (let i = 0; i < 16; i++) {
        this.ambientPetals.push({
          x: Math.random(),
          y: Math.random(),
          r: 2.5 + Math.random() * 3.5,
          spdY: 0.025 + Math.random() * 0.035,
          phase: Math.random() * Math.PI * 2,
          color: i % 3 === 0 ? '#ffe066' : (i % 3 === 1 ? '#ffb3d9' : '#ffffff')
        });
      }
      this.auraSparks = [];
      for (let i = 0; i < 12; i++) {
        this.auraSparks.push({
          phase: (Math.PI * 2 * i) / 12,
          radius: 0.32 + (i % 3) * 0.12,
          heightOff: Math.random(),
          speed: 0.65 + (i % 4) * 0.22,
          size: 4.5 + (i % 3) * 2.2
        });
      }
    },

    spawnTapParticles(px, py) {
      const icons = ['💕', '🐾', '✨', '⭐'];
      for (let i = 0; i < 7; i++) {
        const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const spd = 54 + Math.random() * 72;
        this.particles.push({
          x: px + (Math.random() - 0.5) * 40,
          y: py - 30 + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          icon: icons[i % icons.length],
          size: 16 + Math.random() * 8,
          life: 1.0,
          maxLife: 1.0
        });
      }
    },

    triggerPetReaction() {
      const reacts = ['hop', 'spin', 'wiggle'];
      const pick = reacts[Math.floor(Math.random() * reacts.length)];
      this.action = pick;
      this.actionDur = pick === 'spin' ? 0.75 : (pick === 'hop' ? 0.92 : 1.05);
      this.actionTimer = this.actionDur;

      playSfx(pick === 'spin' ? 'upgrade' : 'jelly');

      if (this.canvas) {
        const rect = this.canvas.getBoundingClientRect();
        this.spawnTapParticles(rect.width * this.xNorm, rect.height * 0.60);
      }

      const spEl = document.getElementById('hub-aji-speech');
      if (spEl) {
        spEl.textContent = AJI_SPEECHES[this.speechIdx % AJI_SPEECHES.length];
        this.speechIdx++;
        spEl.classList.add('show');
        clearTimeout(spEl._t);
        spEl._t = setTimeout(() => spEl.classList.remove('show'), 2300);
      }
    },

    pickNextAutoAction() {
      const r = Math.random();
      if (r < 0.45) {
        this.action = 'walk';
        this.targetXNorm = 0.24 + Math.random() * 0.40;
        if (Math.abs(this.targetXNorm - this.xNorm) < 0.11) {
          this.targetXNorm = this.xNorm < 0.44 ? 0.60 : 0.26;
        }
        this.facing = this.targetXNorm >= this.xNorm ? 1 : -1;
        this.actionDur = 2.6;
        this.actionTimer = 2.6;
      } else if (r < 0.65) {
        this.action = 'hop';
        this.actionDur = 0.95;
        this.actionTimer = 0.95;
      } else if (r < 0.80) {
        this.action = 'wiggle';
        this.actionDur = 1.1;
        this.actionTimer = 1.1;
      } else {
        this.action = 'idle';
        this.actionDur = 2.4 + Math.random() * 1.4;
        this.actionTimer = this.actionDur;
      }
    },

    start(canvasEl) {
      this.stop();
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
      if (!this.canvas || !this.ctx) return;
      if (this.ambientPetals.length === 0) this.initAmbient();
      this.lastTs = 0;

      const tick = (ts) => {
        if (!this.canvas || !document.body.contains(this.canvas)) {
          this.stop();
          return;
        }
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    },

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    },

    update(dt) {
      this.time += dt;
      this.actionTimer -= dt;

      if (this.action === 'walk') {
        const dx = this.targetXNorm - this.xNorm;
        const step = 0.20 * dt;
        if (Math.abs(dx) <= step) {
          this.xNorm = this.targetXNorm;
          this.action = 'idle';
          this.actionDur = 2.0;
          this.actionTimer = 2.0;
        } else {
          this.xNorm += Math.sign(dx) * step;
          this.facing = dx >= 0 ? 1 : -1;
        }
      } else if (this.actionTimer <= 0) {
        this.pickNextAutoAction();
      }

      for (const p of this.ambientPetals) {
        p.y += p.spdY * dt;
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 42 * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    },

    // 영웅(보라) / 전설(황금) / 희귀(하늘) 코스튬 전용 후광 & 반짝임
    drawAjiRarityBackAura(g, ax, centerY, ajiSz, ajiInfo) {
      if (!ajiInfo || ajiInfo.rarity === 'common') return;
      const rar = ajiInfo.rarity;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.4);

      if (rar === 'legendary') {
        // 찬란한 황금 후광 + 회전 빛줄기
        const glowR = ajiSz * (0.76 + pulse * 0.08);
        const grad = g.createRadialGradient(ax, centerY, ajiSz * 0.12, ax, centerY, glowR);
        grad.addColorStop(0, 'rgba(255, 250, 200, 0.72)');
        grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.42)');
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(ax, centerY, glowR, 0, Math.PI * 2);
        g.fill();

        g.save();
        g.translate(ax, centerY);
        g.rotate(this.time * 0.45);
        for (let i = 0; i < 8; i++) {
          g.rotate(Math.PI / 4);
          g.fillStyle = 'rgba(255, 245, 175, 0.22)';
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(-ajiSz * 0.07, -glowR * 0.95);
          g.lineTo(ajiSz * 0.07, -glowR * 0.95);
          g.closePath();
          g.fill();
        }
        g.restore();
      } else if (rar === 'epic') {
        // 영롱한 보랏빛 후광
        const glowR = ajiSz * (0.68 + pulse * 0.07);
        const grad = g.createRadialGradient(ax, centerY, ajiSz * 0.1, ax, centerY, glowR);
        grad.addColorStop(0, 'rgba(245, 208, 254, 0.62)');
        grad.addColorStop(0.5, 'rgba(168, 85, 247, 0.34)');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(ax, centerY, glowR, 0, Math.PI * 2);
        g.fill();
      } else if (rar === 'rare') {
        const glowR = ajiSz * (0.58 + pulse * 0.05);
        const grad = g.createRadialGradient(ax, centerY, ajiSz * 0.1, ax, centerY, glowR);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(ax, centerY, glowR, 0, Math.PI * 2);
        g.fill();
      }
    },

    drawAjiRarityFrontSparks(g, ax, baseFootY, ajiSz, ajiInfo) {
      if (!ajiInfo || (ajiInfo.rarity !== 'epic' && ajiInfo.rarity !== 'legendary')) return;
      const isLeg = ajiInfo.rarity === 'legendary';
      const count = isLeg ? 10 : 6;

      for (let i = 0; i < count; i++) {
        const sp = this.auraSparks[i];
        const prog = (this.time * sp.speed * 0.45 + sp.heightOff) % 1;
        const ang = sp.phase + this.time * (isLeg ? 1.25 : 0.9);
        const sx = ax + Math.cos(ang) * ajiSz * sp.radius;
        const sy = baseFootY - ajiSz * 0.10 - prog * ajiSz * 0.92;
        const alpha = Math.sin(prog * Math.PI) * (isLeg ? 0.95 : 0.8);
        const col = isLeg
          ? (i % 2 === 0 ? '#fef08a' : '#ffffff')
          : (i % 2 === 0 ? '#e879f9' : '#f5d0fe');
        drawFourPointStar(g, sx, sy, sp.size * (isLeg ? 1.15 : 0.92), col, alpha);
      }
    },

    render() {
      const c = this.canvas;
      const g = this.ctx;
      const rect = c.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = rect.width;
      const h = rect.height;
      const rw = Math.round(w * dpr);
      const rh = Math.round(h * dpr);
      if (c.width !== rw || c.height !== rh) {
        c.width = rw;
        c.height = rh;
      }

      g.save();
      g.scale(dpr, dpr);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';

      // 1) 풀블리드 배경 + 상/하단 고시인성 대비 그라데이션 (글씨 & 아지가 쨍하게 돋보임!)
      const ch = AJI.Save.data.selectedChapter || 1;
      const bgImg = AJI.Assets?.getBg?.(ch);
      if (bgImg) {
        const sc = Math.max(w / (bgImg.naturalWidth || w), h / (bgImg.naturalHeight || h));
        const dw = (bgImg.naturalWidth || w) * sc;
        const dh = (bgImg.naturalHeight || h) * sc;
        g.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      } else {
        const chData = AJI.CHAPTERS[ch - 1];
        const cols = (chData && chData.bgColor) || ['#2d5236', '#1d3626'];
        const bgGrad = g.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, cols[0]);
        bgGrad.addColorStop(1, cols[1]);
        g.fillStyle = bgGrad;
        g.fillRect(0, 0, w, h);
      }

      // 상단(타이틀 뒤) & 하단(출격 버튼 뒤)을 차분하게 눌러주는 동화 비네팅
      const veil = g.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0.00, 'rgba(26, 18, 12, 0.62)');
      veil.addColorStop(0.24, 'rgba(30, 22, 14, 0.24)');
      veil.addColorStop(0.55, 'rgba(255, 248, 220, 0.05)');
      veil.addColorStop(0.78, 'rgba(28, 18, 10, 0.22)');
      veil.addColorStop(1.00, 'rgba(22, 12, 6, 0.72)');
      g.fillStyle = veil;
      g.fillRect(0, 0, w, h);

      // 중앙 아지 스포트라이트 햇살
      const spot = g.createRadialGradient(w * 0.5, h * 0.54, 16, w * 0.5, h * 0.56, w * 0.62);
      spot.addColorStop(0, 'rgba(255, 248, 206, 0.34)');
      spot.addColorStop(1, 'rgba(255, 248, 206, 0)');
      g.fillStyle = spot;
      g.fillRect(0, 0, w, h);

      // 2) 아지 & 마차 지면 무대 받침 (하단 버튼에 가리지 않도록 h * 0.73에 배치)
      const groundY = h * 0.735;
      const stageGrad = g.createRadialGradient(w * 0.5, groundY, 10, w * 0.5, groundY, w * 0.45);
      stageGrad.addColorStop(0, 'rgba(255, 247, 214, 0.44)');
      stageGrad.addColorStop(0.7, 'rgba(255, 236, 178, 0.22)');
      stageGrad.addColorStop(1, 'rgba(255, 236, 178, 0)');
      g.fillStyle = stageGrad;
      g.beginPath();
      g.ellipse(w * 0.5, groundY, w * 0.46, h * 0.085, 0, 0, Math.PI * 2);
      g.fill();

      // 3) 마법 마차 (우측 뒤편)
      const carriageImg = AJI.Assets?.getCommon?.('aji_carriage');
      if (carriageImg) {
        const cSz = Math.min(w * 0.46, h * 0.36);
        const cx = w * 0.76;
        const cy = groundY - 4;
        const cBob = Math.sin(this.time * 2.6) * 2;
        g.fillStyle = 'rgba(24, 10, 2, 0.36)';
        g.beginPath();
        g.ellipse(cx, cy + 2, cSz * 0.40, 11, 0, 0, Math.PI * 2);
        g.fill();
        if (AJI.Sprites?.drawImageFit) {
          AJI.Sprites.drawImageFit(g, carriageImg, cx - cSz / 2, cy - cSz + cBob, cSz, cSz, true);
        }
      }

      // 4) 아지 대장 본체 + 등급별 오라 이펙트!
      const ajiInfo = AJI.Costume?.getEquippedAjiInfo?.() || null;
      const ajiImg = AJI.Assets?.getAji?.();
      const ajiSz = Math.min(w * 0.54, h * 0.42);
      const ax = w * this.xNorm;
      const baseFootY = groundY + 6;

      let hopY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let rot = 0;

      const prog = this.actionDur > 0 ? Math.max(0, Math.min(1, 1 - this.actionTimer / this.actionDur)) : 0;

      if (this.action === 'walk') {
        const s = Math.sin(this.time * 11);
        hopY = Math.abs(s) * 12;
        rot = s * 0.08;
        scaleX = 1 - Math.abs(s) * 0.04;
        scaleY = 1 + Math.abs(s) * 0.05;
      } else if (this.action === 'hop') {
        const jump = Math.abs(Math.sin(prog * Math.PI * 2));
        hopY = jump * 30;
        scaleX = 1 - jump * 0.07;
        scaleY = 1 + jump * 0.09;
      } else if (this.action === 'spin') {
        hopY = Math.sin(prog * Math.PI) * 24;
        scaleX = Math.cos(prog * Math.PI * 2);
        if (Math.abs(scaleX) < 0.12) scaleX = scaleX >= 0 ? 0.12 : -0.12;
        scaleY = 1 + Math.sin(prog * Math.PI) * 0.08;
      } else if (this.action === 'wiggle') {
        rot = Math.sin(prog * Math.PI * 6) * 0.15;
        scaleX = 1 + Math.sin(prog * Math.PI * 6) * 0.05;
        scaleY = 1 - Math.sin(prog * Math.PI * 6) * 0.04;
      } else {
        const br = Math.sin(this.time * 3.8);
        scaleX = 1 - br * 0.032;
        scaleY = 1 + br * 0.038;
        rot = Math.sin(this.time * 1.9) * 0.025;
      }

      // 뒤쪽 오라 후광 (영웅 보라 / 전설 황금 빛줄기)
      this.drawAjiRarityBackAura(g, ax, baseFootY - hopY - ajiSz * 0.48, ajiSz, ajiInfo);

      // 접지 그림자
      const shadowScale = Math.max(0.62, 1 - hopY / 95);
      g.fillStyle = 'rgba(24, 10, 2, 0.42)';
      g.beginPath();
      g.ellipse(ax, baseFootY, ajiSz * 0.30 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
      g.fill();

      // 아지 본체 렌더링
      g.save();
      g.translate(ax, baseFootY - hopY);
      g.rotate(rot);
      g.scale(scaleX * this.facing, scaleY);
      if (ajiImg && AJI.Sprites?.drawImageFit) {
        AJI.Sprites.drawImageFit(g, ajiImg, -ajiSz / 2, -ajiSz, ajiSz, ajiSz, true);
      } else if (AJI.Sprites?.drawDefaultAji) {
        AJI.Sprites.drawDefaultAji(g, ajiSz * 0.85);
      }
      g.restore();

      // 앞쪽 별가루 반짝임 (영웅/전설)
      this.drawAjiRarityFrontSparks(g, ax, baseFootY - hopY, ajiSz, ajiInfo);

      // 5) 은은하게 떠다니는 꽃잎/빛 입자
      for (const p of this.ambientPetals) {
        const px = p.x * w + Math.sin(this.time * 1.8 + p.phase) * 14;
        const py = p.y * h;
        g.save();
        g.globalAlpha = 0.62;
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(px, py, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // 6) 쓰다듬기 하트/발바닥 파티클
      for (const pt of this.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        g.save();
        g.globalAlpha = a;
        g.font = `${Math.round(pt.size)}px sans-serif`;
        g.textAlign = 'center';
        g.fillText(pt.icon, pt.x, pt.y);
        g.restore();
      }

      g.restore();
    }
  };

  /* ==========================================================================
     4. LOBBY 메인 컨트롤러
     ========================================================================== */
  const Lobby = {
    currentTab: 'stage',
    teamListTab: 'animals',   // 'animals' | 'treasures'
    teamEditMode: false,
    selectedDeckSlot: 0,

    detailAnimalId: null,
    detailTab: 'info',        // 'info' | 'accessory'
    detailPart: 'head',       // 'head' | 'face' | 'back'
    detailTier: 1,
    tunerOpen: false,

    stageModalCh: 1,

    showToast,

    isVisible() {
      const sl = document.getElementById('screen-lobby');
      return Boolean(sl && sl.classList.contains('active'));
    },

    updateCurrencies() {
      const d = AJI.Save.data;
      const coinVal = Math.floor(d.ajiCoin || 0);
      const gemVal = Math.floor(d.gem || 0);
      const coinEl = document.getElementById('lobby-aji-coin');
      const gemEl = document.getElementById('lobby-gem');
      if (coinEl) {
        coinEl.textContent = formatShortNum(coinVal);
        coinEl.parentElement.title = `아지코인: ${coinVal.toLocaleString()}`;
      }
      if (gemEl) {
        gemEl.textContent = formatShortNum(gemVal);
        gemEl.parentElement.title = `보석: ${gemVal.toLocaleString()}`;
      }
    },

    syncSoundButton() {
      const btn = document.getElementById('btn-lobby-sound');
      if (!btn || !AJI.Sound) return;
      const on = AJI.Sound.enabled;
      btn.textContent = on ? '🔊' : '🔇';
      btn.classList.toggle('muted', !on);
    },

    open(tabName = null) {
      if (tabName) this.currentTab = tabName;
      this.closeHeroDetail(true);
      this.closeStageSelectModal(true);

      const sb = document.getElementById('screen-battle');
      const sl = document.getElementById('screen-lobby');
      if (sb) sb.classList.remove('active');
      if (sl) sl.classList.add('active');

      const overlay = document.getElementById('map-overlay');
      if (overlay) overlay.classList.remove('visible');

      if (AJI.Battle && AJI.Battle.state) AJI.Battle.state.paused = true;
      if (AJI.Sound && typeof AJI.Sound.playBgm === 'function') {
        AJI.Sound.playBgm('bgm_lobby');
      }

      document.querySelectorAll('.lobby-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === this.currentTab);
      });

      this.syncSoundButton();
      this.updateCurrencies();
      this.renderTab();
    },

    launchStage(chapter, stage) {
      AjiHubStage.stop();
      this.closeHeroDetail(true);
      this.closeStageSelectModal(true);
      if (!AJI.Battle || typeof AJI.Battle.startStage !== 'function') return;
      playSfx('upgrade');
      AJI.Battle.startStage(chapter, stage);
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        if (AJI.Battle.renderBench) AJI.Battle.renderBench();
        setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
      });
    },

    renderTab() {
      AjiHubStage.stop();
      this.updateCurrencies();
      const box = document.getElementById('lobby-content');
      if (!box) return;
      box.innerHTML = '';
      box.classList.toggle('hub-fullbleed', this.currentTab === 'stage');

      if (this.currentTab === 'stage') this.renderStageHubTab(box);
      else if (this.currentTab === 'team') this.renderTeamTab(box);
      else if (this.currentTab === 'aji') this.renderAjiTab(box);
      else if (this.currentTab === 'album') this.renderAlbumTab(box);
      else if (this.currentTab === 'shop') {
        if (AJI.Shop && typeof AJI.Shop.renderShopTab === 'function') {
          AJI.Shop.renderShopTab(box);
        } else {
          box.innerHTML = '<div class="lobby-card">상점 모듈(shop.js)을 불러오는 중입니다...</div>';
        }
      }
    },

    /* ========================================================================
       TAB 1: ⚔️ 풀스크린 고시인성 로비 무대 (중앙 대형 타이틀 + 아지 오라 + 출격 버튼)
       ======================================================================== */
    renderStageHubTab(box) {
      const d = AJI.Save.data;
      const ch = d.selectedChapter || 1;
      const st = d.selectedStage || 1;
      const chInfo = AJI.CHAPTERS[ch - 1];
      const stCfg = AJI.getStageConfig(ch, st);
      const outB = AJI.getOutgameBonuses();
      const ajiInfo = AJI.Costume?.getEquippedAjiInfo?.() || null;

      // 8개 세부 스테이지 진행 점 생성
      let dotsHtml = '';
      for (let s = 1; s <= 8; s++) {
        const code = `${ch}-${s}`;
        const isCur = s === st;
        const isCleared = Boolean(d.clearedStages[code]);
        const isBoss = s === 4 || s === 8;
        const cls = 'hub-stage-dot'
          + (isCur ? ' current' : (isCleared ? ' cleared' : (isBoss ? ' boss' : '')));
        dotsHtml += `<span class="${cls}" title="${code}"></span>`;
      }

      const stageBadgeText = st === 8
        ? `👑 STAGE ${stCfg.stageCode} · 최종보스`
        : (st === 4 ? `👹 STAGE ${stCfg.stageCode} · 중간보스` : `⚔️ STAGE ${stCfg.stageCode} · 일반 30W`);

      const ajiCosBadge = ajiInfo
        ? `<span class="hub-rarity-pill ${ajiInfo.rarity}">${ajiInfo.rarityIcon} ${ajiInfo.rarityLabel} ${ajiInfo.themeName} (+${Math.round(ajiInfo.atkPct * 100)}%)</span>`
        : `<span class="hub-rarity-pill common">👑 기본 왕실 망토</span>`;

      const fullStage = document.createElement('div');
      fullStage.className = 'hub-full-stage';
      fullStage.innerHTML = `
        <canvas id="hub-aji-canvas"></canvas>

        <!-- 중앙 상단 초대형 스테이지 타이틀 (참고 게임 36495 / 36497 스타일) -->
        <div class="hub-hero-header">
          <span class="hub-stage-code-chip${stCfg.isBoss ? ' boss' : ''}">${stageBadgeText}</span>
          <div class="hub-stage-big-title">${ch}. ${chInfo.title}</div>
          <div class="hub-stage-dots-row">${dotsHtml}</div>
          <button type="button" class="hub-stage-change-btn" id="btn-hub-change-stage">
            🗺️ 스테이지 변경 ▾
          </button>
        </div>

        <!-- 쓰다듬기 반응 말풍선 -->
        <div class="hub-aji-speech" id="hub-aji-speech">멍! 오늘도 출격 준비 완료! 🐾</div>

        <!-- 하단 플로팅 요약 칩 + 큼직한 원정 출격하기 버튼 -->
        <div class="hub-bottom-dock" id="hub-bottom-dock">
          <div class="hub-buff-summary-strip">
            ${ajiCosBadge}
            <span>⚔️+${Math.round(outB.allDmgPct * 100)}%</span>
            <span>⚡+${Math.round(outB.allSpdPct * 100)}%</span>
          </div>
          <button type="button" class="lobby-btn-big" id="btn-start-expedition">
            🚀 ${stCfg.stageCode} 원정 출격하기!
          </button>
        </div>
      `;

      // 스테이지 변경 버튼 (전파 차단)
      fullStage.querySelector('#btn-hub-change-stage').addEventListener('click', (e) => {
        e.stopPropagation();
        playSfx('click');
        this.openStageSelectModal();
      });

      // 하단 출격 도크 클릭 시 쓰다듬기 전파 차단
      fullStage.querySelector('#hub-bottom-dock').addEventListener('click', (e) => {
        e.stopPropagation();
      });

      fullStage.querySelector('#btn-start-expedition').addEventListener('click', (e) => {
        e.stopPropagation();
        this.launchStage(d.selectedChapter, d.selectedStage);
      });

      // 무대 배경/아지 터치 시 쓰다듬기 반응!
      fullStage.addEventListener('click', () => AjiHubStage.triggerPetReaction());

      box.appendChild(fullStage);
      const hubCanvas = fullStage.querySelector('#hub-aji-canvas');
      requestAnimationFrame(() => AjiHubStage.start(hubCanvas));
    },

    /* ---- 스테이지 조정 팝업 모달 ---- */
    ensureStageSelectModalDOM() {
      let modal = document.getElementById('stage-select-modal');
      if (modal) return modal;
      const shell = document.getElementById('game-shell') || document.body;
      modal = document.createElement('div');
      modal.id = 'stage-select-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-card" style="max-height:82%;">
          <div class="modal-head">
            <h3>🗺️ 원정 스테이지 선택</h3>
            <button class="modal-close-x" id="btn-st-modal-x">✕</button>
          </div>
          <div class="modal-body" id="st-modal-body"></div>
          <div class="modal-footer">
            <div class="slot-modal-actions">
              <button class="dev-btn primary" id="btn-st-modal-apply" style="flex:1; height:44px; font-size:14px;">✅ 선택 완료</button>
              <button class="dev-btn gold" id="btn-st-modal-go" style="flex:1.25; height:44px; font-size:14px;">🚀 바로 출격!</button>
            </div>
          </div>
        </div>
      `;
      shell.appendChild(modal);
      modal.querySelector('#btn-st-modal-x').onclick = () => this.closeStageSelectModal();
      modal.querySelector('#btn-st-modal-apply').onclick = () => this.closeStageSelectModal();
      modal.querySelector('#btn-st-modal-go').onclick = () => {
        this.launchStage(AJI.Save.data.selectedChapter || 1, AJI.Save.data.selectedStage || 1);
      };
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeStageSelectModal();
      });
      return modal;
    },

    openStageSelectModal() {
      const modal = this.ensureStageSelectModalDOM();
      this.stageModalCh = AJI.Save.data.selectedChapter || 1;
      this.renderStageSelectModal();
      modal.classList.add('open');
    },

    closeStageSelectModal(silent = false) {
      const modal = document.getElementById('stage-select-modal');
      if (modal && modal.classList.contains('open')) {
        if (!silent) playSfx('click');
        modal.classList.remove('open');
        if (!silent && this.currentTab === 'stage') this.renderTab();
      }
    },

    renderStageSelectModal() {
      const body = document.getElementById('st-modal-body');
      if (!body) return;
      const d = AJI.Save.data;
      const ch = this.stageModalCh;
      const chInfo = AJI.CHAPTERS[ch - 1];
      const selCh = d.selectedChapter || 1;
      const selSt = d.selectedStage || 1;
      const stCfg = AJI.getStageConfig(selCh, selSt);
      const outB = AJI.getOutgameBonuses();

      body.innerHTML = `
        <div class="ch-nav-row">
          <button class="ch-arrow-btn" id="st-ch-prev" ${ch <= 1 ? 'disabled' : ''}>◀</button>
          <div style="text-align:center;">
            <div style="font-size:18px; color:#fff2a6; text-shadow:var(--outline-sm);">Ch.${ch} ${chInfo.title}</div>
            <div style="font-size:12.5px; color:#fecdd3; text-shadow:var(--outline-sm);">👹 보스: ${chInfo.bossName}</div>
          </div>
          <button class="ch-arrow-btn" id="st-ch-next" ${ch >= 10 ? 'disabled' : ''}>▶</button>
        </div>
        <div class="lobby-grid-4" id="st-modal-grid"></div>
        <div class="stage-info-parchment">
          <div style="font-size:13.5px;">
            <strong>선택됨: ${stCfg.stageCode}</strong>
            ${stCfg.isBoss ? `<span style="color:#be123c;"> (👹 중앙 보스 · 📸 앨범 #${stCfg.albumPhotoNum})</span>` : ' (일반 30웨이브)'}
          </div>
          <div style="margin-top:3px; color:#5c3518;">
            🔒 잠금 ${stCfg.lockedIndices.length}칸 · 💰 시작 ${stCfg.startGold + outB.startGoldBonus}G · 보상 ${uiIcon('icon_ajicoin', '🪙', 13)} ${stCfg.clearAjiCoin}
          </div>
        </div>
      `;

      const grid = body.querySelector('#st-modal-grid');
      for (let s = 1; s <= 8; s++) {
        const isBoss = s === 4 || s === 8;
        const code = `${ch}-${s}`;
        const isSel = (ch === selCh && s === selSt);
        const btn = document.createElement('button');
        btn.className = 'stage-pill-btn'
          + (isBoss ? ' boss' : '')
          + (isSel ? ' selected' : '')
          + (d.clearedStages[code] ? ' cleared' : '');
        btn.innerHTML = `
          <span>${code}</span>
          <span style="font-size:10.5px; opacity:0.9;">${s === 8 ? '최종보스' : (s === 4 ? '중간보스' : '일반')}</span>
        `;
        btn.onclick = () => {
          playSfx('click');
          d.selectedChapter = ch;
          d.selectedStage = s;
          AJI.Save.save();
          this.renderStageSelectModal();
        };
        grid.appendChild(btn);
      }

      body.querySelector('#st-ch-prev').onclick = () => {
        if (this.stageModalCh > 1) {
          playSfx('click');
          this.stageModalCh--;
          this.renderStageSelectModal();
        }
      };
      body.querySelector('#st-ch-next').onclick = () => {
        if (this.stageModalCh < 10) {
          playSfx('click');
          this.stageModalCh++;
          this.renderStageSelectModal();
        }
      };
    },

    /* ========================================================================
       TAB 2: 🐾 편성 (대형 일러스트 그리드 + 유물 도감 탭)
       ======================================================================== */
    makeHeroCardEl(aid, opts = {}) {
      const d = AJI.Save.data;
      const def = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
      const own = d.ownedAnimals[aid];
      const inDeckIdx = d.deck.indexOf(aid);
      const eqCnt = own ? ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(aid, p)).length : 0;
      const promoReady = own && AJI.Costume.canAnyAnimalPartPromote(aid);

      const card = document.createElement('div');
      card.className = 'hero-card'
        + (inDeckIdx >= 0 && !opts.isDeckCard ? ' in-deck' : '')
        + (opts.isEditSelected ? ' edit-selected' : '')
        + (!own ? ' locked' : '');

      const art = document.createElement('div');
      art.className = 'hero-card-art';
      const renderPx = opts.isDeckCard ? 92 : 112;
      art.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, renderPx, Boolean(own)));

      const lvTag = document.createElement('span');
      lvTag.className = 'hero-card-lv';
      lvTag.textContent = own ? `Lv.${own.level}` : '🔒';
      art.appendChild(lvTag);

      const tr = document.createElement('div');
      tr.className = 'hero-card-tr';
      if (own && eqCnt > 0) {
        const acc = document.createElement('span');
        acc.className = 'hero-card-acc';
        acc.textContent = `${eqCnt}/3`;
        tr.appendChild(acc);
      }
      if (!opts.isDeckCard && inDeckIdx >= 0) {
        const dt = document.createElement('span');
        dt.className = 'hero-card-deck-tag';
        dt.textContent = `출전${inDeckIdx + 1}`;
        tr.appendChild(dt);
      }
      if (promoReady) {
        const pd = document.createElement('span');
        pd.className = 'promo-dot';
        tr.appendChild(pd);
      }
      art.appendChild(tr);

      const nm = document.createElement('div');
      nm.className = 'hero-card-name';
      nm.textContent = def.name;
      art.appendChild(nm);
      card.appendChild(art);

      const gauge = document.createElement('div');
      gauge.className = 'hero-card-gauge';
      if (own) {
        const need = AJI.getAnimalCardLevelUpNeed(own.level);
        const pct = Math.min(100, Math.round((own.cards / need) * 100));
        const ready = own.cards >= need;
        gauge.innerHTML = `
          <div class="hero-card-gauge-fill${ready ? ' ready' : ''}" style="width:${pct}%"></div>
          <span class="hero-card-gauge-txt">${own.cards}/${need}</span>
        `;
      } else {
        gauge.innerHTML = `<span class="hero-card-gauge-txt" style="color:#cbd5e1;">미보유</span>`;
      }
      card.appendChild(gauge);

      card.onclick = opts.onClick;
      return card;
    },

    renderTeamTab(box) {
      const d = AJI.Save.data;

      const head1 = document.createElement('div');
      head1.className = 'tm-section-head';
      head1.innerHTML = `
        <span>⚔️ 출전 원정대 (7마리)</span>
        <button class="mini-action-btn ${this.teamEditMode ? 'green' : 'blue'}" id="btn-toggle-team-edit">
          ${this.teamEditMode ? '✅ 편성 완료' : '🔄 팀 편성'}
        </button>
      `;
      head1.querySelector('#btn-toggle-team-edit').onclick = () => {
        playSfx('click');
        this.teamEditMode = !this.teamEditMode;
        if (this.teamEditMode) this.teamListTab = 'animals';
        this.renderTab();
      };
      box.appendChild(head1);

      if (this.teamEditMode) {
        const hint = document.createElement('div');
        hint.className = 'tm-edit-banner';
        hint.textContent = `🔄 [${this.selectedDeckSlot + 1}번 칸] 선택됨 — 아래 보유 동물을 탭하면 즉시 교체됩니다!`;
        box.appendChild(hint);
      }

      const deckWrap = document.createElement('div');
      deckWrap.className = 'tm-deck-wrap';
      const row4 = document.createElement('div');
      row4.className = 'tm-deck-row-4';
      const row3 = document.createElement('div');
      row3.className = 'tm-deck-row-3';

      d.deck.forEach((aid, idx) => {
        const card = this.makeHeroCardEl(aid, {
          isDeckCard: true,
          isEditSelected: this.teamEditMode && this.selectedDeckSlot === idx,
          onClick: () => {
            playSfx('click');
            if (this.teamEditMode) {
              this.selectedDeckSlot = idx;
              this.renderTab();
            } else {
              this.openHeroDetail(aid);
            }
          }
        });
        if (idx < 4) row4.appendChild(card);
        else row3.appendChild(card);
      });
      deckWrap.appendChild(row4);
      deckWrap.appendChild(row3);
      box.appendChild(deckWrap);

      const ownedAnimalCnt = Object.keys(d.ownedAnimals || {}).length;
      const ownedTrCnt = Object.keys(d.ownedTreasures || {}).length;
      const subBar = document.createElement('div');
      subBar.className = 'tm-sub-switch';
      subBar.innerHTML = `
        <button class="tm-sub-btn${this.teamListTab === 'animals' ? ' active' : ''}" id="tm-tab-animals">🐾 동물 동료 (${ownedAnimalCnt}/15)</button>
        <button class="tm-sub-btn${this.teamListTab === 'treasures' ? ' active' : ''}" id="tm-tab-treasures">🧸 애착 유물 (${ownedTrCnt}/${AJI.TREASURES.length})</button>
      `;
      subBar.querySelector('#tm-tab-animals').onclick = () => {
        playSfx('click'); this.teamListTab = 'animals'; this.renderTab();
      };
      subBar.querySelector('#tm-tab-treasures').onclick = () => {
        playSfx('click'); this.teamListTab = 'treasures'; this.teamEditMode = false; this.renderTab();
      };
      box.appendChild(subBar);

      if (this.teamListTab === 'animals') {
        const head2 = document.createElement('div');
        head2.style.cssText = 'font-size:12.5px; color:#4a2711; padding:0 4px; display:flex; justify-content:space-between;';
        head2.innerHTML = `
          <span>${this.teamEditMode ? '👆 교체할 동물을 탭하세요' : '👆 동물을 탭하면 크게 상세·악세사리 설정'}</span>
          <strong>22파츠 세트 ${AJI.Costume.getEquippedSetSummary().totalEquipped}/22</strong>
        `;
        box.appendChild(head2);

        const grid3 = document.createElement('div');
        grid3.className = 'tm-roster-grid-3';

        const sortedIds = [...AJI.ANIMAL_IDS].sort((a, b) => {
          const oa = d.ownedAnimals[a] ? 1 : 0;
          const ob = d.ownedAnimals[b] ? 1 : 0;
          return ob - oa;
        });

        sortedIds.forEach(aid => {
          const own = d.ownedAnimals[aid];
          const card = this.makeHeroCardEl(aid, {
            isDeckCard: false,
            onClick: () => {
              playSfx('click');
              if (this.teamEditMode) {
                if (!own) {
                  showToast('🔒 미보유 동물은 상점에서 먼저 해금해 주세요!');
                  return;
                }
                const existingIdx = d.deck.indexOf(aid);
                if (existingIdx >= 0) {
                  const tmp = d.deck[this.selectedDeckSlot];
                  d.deck[this.selectedDeckSlot] = aid;
                  d.deck[existingIdx] = tmp;
                } else {
                  d.deck[this.selectedDeckSlot] = aid;
                }
                AJI.Save.save();
                showToast(`✅ ${AJI.ANIMALS[aid].name}을(를) ${this.selectedDeckSlot + 1}번 칸에 편성했습니다!`);
                this.renderTab();
              } else {
                this.openHeroDetail(aid);
              }
            }
          });
          grid3.appendChild(card);
        });
        box.appendChild(grid3);
      } else {
        const trGrid = document.createElement('div');
        trGrid.className = 'tr-grid-2';

        AJI.TREASURES.forEach(tr => {
          const own = d.ownedTreasures[tr.id];
          const rMeta = AJI.Costume.getRarityMeta(tr.rarity);
          const curVal = own ? tr.base + (own.level - 1) * tr.step : tr.base;
          const valStr = (tr.stat === 'startGold' || tr.stat === 'ajiMaxHp')
            ? `+${Math.round(curVal)}`
            : `+${(curVal * 100).toFixed(1)}%`;

          const card = document.createElement('div');
          card.className = `tr-card rarity-${tr.rarity}` + (!own ? ' locked' : '');

          const art = document.createElement('div');
          art.className = 'tr-art';
          const trImg = AJI.Assets?.getTreasureImg?.(tr.id);
          if (trImg) {
            const im = document.createElement('img');
            im.src = trImg.src;
            art.appendChild(im);
          } else {
            art.textContent = tr.icon;
          }
          card.appendChild(art);

          const txt = document.createElement('div');
          txt.style.cssText = 'display:flex; flex-direction:column; gap:2px; width:100%;';
          txt.innerHTML = `
            <div style="font-size:13px; color:#3b1d0b;">${rMeta.icon} ${tr.name}</div>
            <div style="font-size:12px; color:${own ? '#15803d' : '#7a5230'};">
              ${own ? `Lv.${own.level} · 효과 ${valStr}` : `🔒 미보유 (${valStr})`}
            </div>
            <div style="font-size:10.5px; color:#5c3518; line-height:1.3;">${tr.desc}</div>
          `;
          card.appendChild(txt);
          trGrid.appendChild(card);
        });
        box.appendChild(trGrid);
      }
    },

    /* ========================================================================
       풀스크린 캐릭터 쇼케이스 오버레이 (224px 초대형 + 좌표 미세조정)
       ======================================================================== */
    ensureHeroDetailDOM() {
      let ov = document.getElementById('hero-detail-overlay');
      if (ov) return ov;
      const shell = document.getElementById('game-shell') || document.body;
      ov = document.createElement('div');
      ov.id = 'hero-detail-overlay';
      shell.appendChild(ov);
      return ov;
    },

    openHeroDetail(animalId) {
      this.detailAnimalId = animalId;
      this.detailTier = 1;
      this.tunerOpen = false;
      const ov = this.ensureHeroDetailDOM();
      this.renderHeroDetail();
      ov.classList.add('open');
    },

    closeHeroDetail(silent = false) {
      const ov = document.getElementById('hero-detail-overlay');
      if (ov && ov.classList.contains('open')) {
        if (!silent) playSfx('click');
        ov.classList.remove('open');
        this.detailAnimalId = null;
        this.tunerOpen = false;
        if (!silent && this.isVisible()) this.renderTab();
      }
    },

    refreshHeroGiantCanvas() {
      const wrap = document.getElementById('hs-giant-slot');
      if (!wrap || !this.detailAnimalId) return;
      const oldCv = wrap.querySelector('canvas');
      if (oldCv) oldCv.remove();
      const own = Boolean(AJI.Save.data.ownedAnimals[this.detailAnimalId]);
      const cv = AJI.Sprites.createSymbolCanvas(this.detailAnimalId, this.detailTier, 224, own);
      wrap.appendChild(cv);
    },

    renderHeroDetail() {
      const ov = document.getElementById('hero-detail-overlay');
      if (!ov || !this.detailAnimalId) return;

      const d = AJI.Save.data;
      const aid = this.detailAnimalId;
      const def = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
      const own = d.ownedAnimals[aid];
      const tier = this.detailTier;
      const cardLv = own ? own.level : 1;
      const cardBonus = (cardLv - 1) * 2;
      const inDeckIdx = d.deck.indexOf(aid);
      const elemClass = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
      const rngStr = def.range[0] === def.range[2] ? `${def.range[0]}칸` : `${def.range[0]}~${def.range[2]}칸`;
      const eqCnt = own ? ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(aid, p)).length : 0;
      const anyPromo = own && AJI.Costume.canAnyAnimalPartPromote(aid);

      const coinIco = uiIcon('icon_ajicoin', '🪙', 14);
      const gemIco = uiIcon('icon_gem', '💎', 14);
      const curAtk = def.dmg[tier - 1] > 0 ? Math.round(AJI.calcAttack(aid, 1, 0)) : 0;

      ov.innerHTML = `
        <div class="hs-stage">
          <div class="hs-stage-top">
            <div class="hs-title-block">
              <div class="hs-name-line">
                <span>${def.names[tier - 1]}</span>
                ${own ? `<span style="font-size:15px; color:#86efac;">Lv.${own.level}</span>` : '<span style="font-size:14px; color:#fca5a5;">🔒미보유</span>'}
              </div>
              <div class="hs-badges-line">
                <span class="elem-badge ${elemClass}">${def.elementKo}</span>
                <span class="tag-chip">${def.name}</span>
                ${inDeckIdx >= 0 ? `<span class="tag-chip gold">출전 ${inDeckIdx + 1}번</span>` : ''}
              </div>
            </div>

            <div class="hs-right-block">
              <div class="hs-cur-row">
                <span class="hs-cur-pill">${coinIco} ${formatShortNum(d.ajiCoin || 0)}</span>
                <span class="hs-cur-pill gem">${gemIco} ${formatShortNum(d.gem || 0)}</span>
              </div>
              <div class="hs-stat-mini">
                <span>⚔️ ${curAtk > 0 ? curAtk : '지원'}</span>
                <span>⚡ ${def.spd.toFixed(1)}</span>
                <span>🎯 ${rngStr}</span>
              </div>
            </div>
          </div>

          <div class="hs-giant-canvas-wrap" id="hs-giant-slot">
            <div class="hs-giant-glow"></div>
          </div>

          <div class="hs-stage-controls">
            <div class="hs-tier-pills">
              <button class="hs-tier-btn${tier === 1 ? ' active' : ''}" data-t="1">1단</button>
              <button class="hs-tier-btn${tier === 2 ? ' active' : ''}" data-t="2">2단</button>
              <button class="hs-tier-btn${tier === 3 ? ' active' : ''}" data-t="3">3단</button>
            </div>
            ${own ? `<button class="hs-tuner-toggle${this.tunerOpen ? ' on' : ''}" id="btn-hs-tuner">🎯 좌표 미세조정</button>` : ''}
          </div>
        </div>

        <div class="hs-lower">
          <div class="hs-tabs">
            <button class="hs-tab-btn${!this.tunerOpen && this.detailTab === 'info' ? ' active' : ''}" id="hs-tab-info">📋 정보 &amp; 강화</button>
            <button class="hs-tab-btn${!this.tunerOpen && this.detailTab === 'accessory' ? ' active' : ''}" id="hs-tab-acc">
              👗 악세사리 (${eqCnt}/3) ${anyPromo ? '<span class="promo-dot"></span>' : ''}
            </button>
          </div>
          <div class="hs-body" id="hs-body"></div>
        </div>

        <div class="hs-footer" id="hs-footer"></div>
      `;

      this.refreshHeroGiantCanvas();

      ov.querySelectorAll('.hs-tier-btn').forEach(btn => {
        btn.onclick = () => {
          playSfx('click');
          this.detailTier = parseInt(btn.dataset.t, 10) || 1;
          this.renderHeroDetail();
        };
      });

      const tunerBtn = ov.querySelector('#btn-hs-tuner');
      if (tunerBtn) {
        tunerBtn.onclick = () => {
          playSfx('click');
          this.tunerOpen = !this.tunerOpen;
          this.renderHeroDetail();
        };
      }

      ov.querySelector('#hs-tab-info').onclick = () => {
        playSfx('click'); this.tunerOpen = false; this.detailTab = 'info'; this.renderHeroDetail();
      };
      ov.querySelector('#hs-tab-acc').onclick = () => {
        playSfx('click'); this.tunerOpen = false; this.detailTab = 'accessory'; this.renderHeroDetail();
      };

      const body = ov.querySelector('#hs-body');
      if (this.tunerOpen && own) {
        this.renderCoordTunerPanel(body, aid);
      } else if (this.detailTab === 'accessory') {
        this.renderHeroAccessoryPanel(body, aid);
      } else {
        this.renderHeroInfoPanel(body, aid, cardBonus);
      }

      this.renderHeroFooter(ov.querySelector('#hs-footer'), aid);
    },

    renderHeroInfoPanel(body, aid, cardBonus) {
      const def = AJI.ANIMALS[aid];
      const own = AJI.Save.data.ownedAnimals[aid];

      body.innerHTML = `
        <div class="team-skill-box">
          <strong style="color:#0369a1;">✨ 고유 전투 스킬</strong><br>
          ${def.desc}
        </div>
        <div class="team-evo-grid">
          ${[0, 1, 2].map(idx => {
            const dmgVal = def.dmg[idx] > 0 ? `${def.dmg[idx] + cardBonus}` : '오라/지원';
            return `
              <div class="team-evo-box${this.detailTier === idx + 1 ? ' active-preview' : ''}" data-t="${idx + 1}">
                <div style="font-size:10.5px; color:#8c5527;">${idx + 1}단 (${idx === 0 ? 'Lv.1~4' : (idx === 1 ? 'Lv.5~7' : 'Lv.8~10')})</div>
                <div style="font-size:13px; color:#3b1d0b; margin:2px 0;">${def.names[idx]}</div>
                <div style="font-size:11.5px; color:#b45309;">⚔️ ${dmgVal}</div>
              </div>
            `;
          }).join('')}
        </div>
        ${own ? `
          <div style="background:#fffdf5; border:2px solid #d49e58; border-radius:11px; padding:9px 11px; font-size:12.5px; display:flex; justify-content:space-between; align-items:center;">
            <span>🃏 카드 강화 (Lv.${own.level} → Lv.${own.level + 1})</span>
            <strong style="color:#15803d;">기본 공격력 +${cardBonus} → +${cardBonus + 2}</strong>
          </div>
        ` : ''}
        ${buildSetSummaryHTML()}
      `;

      body.querySelectorAll('.team-evo-box').forEach(el => {
        el.onclick = () => {
          playSfx('click');
          this.detailTier = parseInt(el.dataset.t, 10) || 1;
          this.renderHeroDetail();
        };
      });
    },

    renderHeroAccessoryPanel(body, aid) {
      const d = AJI.Save.data;
      const def = AJI.ANIMALS[aid];
      const own = d.ownedAnimals[aid];

      if (!own) {
        body.innerHTML = `
          <div style="text-align:center; padding:24px 10px; font-size:13.5px; color:#6b4423;">
            🔒 ${def.name}을(를) 먼저 해금해야 악세사리를 장착할 수 있습니다!
          </div>
        `;
        return;
      }

      const partRow = document.createElement('div');
      partRow.className = 'hs-part-row';

      AJI.COSTUME_PARTS.forEach(pMeta => {
        const eq = AJI.Costume.getEquippedAnimalPart(aid, pMeta.id);
        const promoReady = AJI.Costume.canPartPromote(aid, pMeta.id);
        const isSel = this.detailPart === pMeta.id;

        const card = document.createElement('div');
        card.className = 'hs-part-card'
          + (isSel ? ' selected' : '')
          + (eq ? ` equipped rarity-${eq.rarity}` : '');

        if (promoReady) {
          const pd = document.createElement('span');
          pd.className = 'promo-dot';
          pd.style.cssText = 'position:absolute; top:5px; right:5px;';
          card.appendChild(pd);
        }

        const thumb = document.createElement('div');
        thumb.className = 'hs-part-thumb';
        if (eq) {
          const pCv = AJI.Sprites?.createPartPreviewCanvas?.(aid, eq.theme, pMeta.id, 68);
          if (pCv) thumb.appendChild(pCv);
          else thumb.textContent = eq.themeIcon;
        } else {
          thumb.style.opacity = '0.45';
          thumb.textContent = pMeta.icon;
        }
        card.appendChild(thumb);

        const lbl = document.createElement('div');
        lbl.style.cssText = 'font-size:11.5px; text-align:center; line-height:1.18;';
        lbl.innerHTML = eq
          ? `<strong>${eq.themeName} ${pMeta.shortName}</strong><br><span style="font-size:10.5px; color:#b45309;">Lv.${eq.level}</span>`
          : `<span>${pMeta.name}</span><br><span style="font-size:10.5px; color:#8c5527;">비어있음</span>`;
        card.appendChild(lbl);

        card.onclick = () => {
          playSfx('click');
          this.detailPart = pMeta.id;
          this.renderHeroDetail();
        };
        partRow.appendChild(card);
      });
      body.appendChild(partRow);

      const curMeta = AJI.Costume.getPart(this.detailPart);
      const ownedList = AJI.Costume.getOwnedAnimalParts(aid, this.detailPart);
      const curEq = AJI.Costume.getEquippedAnimalPart(aid, this.detailPart);

      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex; align-items:center; justify-content:space-between; font-size:13.5px; color:#3b1d0b; padding:2px 2px 0;';
      bar.innerHTML = `
        <strong>${curMeta.icon} ${def.name} · ${curMeta.name} (${ownedList.length}종)</strong>
        ${curEq ? '<button class="mini-action-btn red" id="hs-unequip-btn" style="padding:3px 9px; font-size:11.5px;">해제</button>' : ''}
      `;
      const unBtn = bar.querySelector('#hs-unequip-btn');
      if (unBtn) {
        unBtn.onclick = () => {
          playSfx('click');
          AJI.Costume.equipAnimalPart(aid, this.detailPart, null, null);
          this.renderHeroDetail();
        };
      }
      body.appendChild(bar);

      if (ownedList.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center; padding:18px 8px; background:#fffdf5; border-radius:12px; border:2px dashed #cfa05d; display:flex; flex-direction:column; gap:8px; align-items:center; font-size:13px;';
        empty.innerHTML = `
          <div>보유한 ${def.name} ${curMeta.name}이(가) 없습니다.</div>
          <button class="mini-action-btn" id="hs-go-shop-acc">🎁 상점 [동물 악세사리 뽑기]</button>
        `;
        empty.querySelector('#hs-go-shop-acc').onclick = () => {
          playSfx('click');
          this.closeHeroDetail(true);
          this.open('shop');
        };
        body.appendChild(empty);
      } else {
        const listEl = document.createElement('div');
        listEl.className = 'cos-inv-list';

        ownedList.forEach(item => {
          const isMax = item.level >= 10;
          const pct = isMax ? 100 : Math.min(100, Math.round((item.exp / item.expNeed) * 100));
          const expLabel = isMax ? 'Lv.10 MAX' : `Lv.${item.level} (${item.exp}/${item.expNeed})`;

          const row = document.createElement('div');
          row.className = `cos-inv-card rarity-${item.rarity}` + (item.isEquipped ? ' is-equipped' : '');

          const ico = document.createElement('div');
          ico.className = 'cos-inv-icon';
          const pCv = AJI.Sprites?.createPartPreviewCanvas?.(aid, item.theme, item.part, 64);
          if (pCv) ico.appendChild(pCv);
          else ico.textContent = item.themeIcon;

          const info = document.createElement('div');
          info.className = 'cos-inv-body';
          info.innerHTML = `
            <div style="font-size:13.5px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#9a4a08;">${item.themeName} ${curMeta.shortName}</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:11.5px; color:#15803d;">공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#5c3518;">${expLabel}</span></div>
            <div class="cos-exp-track"><div class="cos-exp-fill${isMax ? ' max' : ''}" style="width:${pct}%"></div></div>
          `;

          const acts = document.createElement('div');
          acts.className = 'cos-inv-actions';

          const eqBtn = document.createElement('button');
          eqBtn.className = item.isEquipped ? 'mini-action-btn red' : 'mini-action-btn blue';
          eqBtn.textContent = item.isEquipped ? '해제' : '장착';
          eqBtn.onclick = () => {
            playSfx('click');
            if (item.isEquipped) AJI.Costume.equipAnimalPart(aid, item.part, null, null);
            else AJI.Costume.equipAnimalPart(aid, item.part, item.theme, item.rarity);
            this.renderHeroDetail();
          };
          acts.appendChild(eqBtn);

          if (item.canPromote) {
            const nextMeta = AJI.Costume.getRarityMeta(item.nextRarity);
            const pBtn = document.createElement('button');
            pBtn.className = 'promo-btn';
            pBtn.disabled = (d.ajiCoin || 0) < item.promoteCost;
            pBtn.textContent = `⬆️ ${nextMeta.label} 승급`;
            pBtn.onclick = () => {
              const res = AJI.Costume.promoteAnimalCostume(aid, item.part, item.theme, item.rarity);
              if (!res.ok) { playSfx('error'); showToast(res.reason); return; }
              playSfx('upgrade');
              showToast(`✨ ${def.name} ${item.themeName} ${curMeta.shortName} → ${nextMeta.label} 승급!`);
              this.renderHeroDetail();
            };
            acts.appendChild(pBtn);
          }

          row.appendChild(ico);
          row.appendChild(info);
          row.appendChild(acts);
          listEl.appendChild(row);
        });
        body.appendChild(listEl);
      }
    },

    renderCoordTunerPanel(body, aid) {
      if (!AJI.PART_TRANSFORMS[aid]) {
        AJI.PART_TRANSFORMS[aid] = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS.default));
      }
      const pId = this.detailPart;
      const tr = AJI.PART_TRANSFORMS[aid][pId];

      const partTabs = document.createElement('div');
      partTabs.className = 'hs-part-row';
      AJI.COSTUME_PARTS.forEach(p => {
        const b = document.createElement('button');
        b.className = 'mini-action-btn ' + (p.id === pId ? 'blue' : '');
        b.style.padding = '8px 4px';
        b.textContent = `${p.icon} ${p.shortName} 조절`;
        b.onclick = () => {
          playSfx('click');
          this.detailPart = p.id;
          this.renderHeroDetail();
        };
        partTabs.appendChild(b);
      });
      body.appendChild(partTabs);

      const box = document.createElement('div');
      box.className = 'tuner-box';
      box.innerHTML = `
        <div style="font-size:13px; color:#9a4a08;">
          🎯 <strong>${AJI.ANIMALS[aid].name} · ${AJI.Costume.getPart(pId).name}</strong> 실시간 위치 조절
        </div>
        <div class="tuner-row">
          <label>좌우 (X)</label>
          <input id="tn-x" type="range" min="-0.40" max="0.40" step="0.005" value="${tr.x}">
          <span id="tn-vx">${tr.x.toFixed(3)}</span>
        </div>
        <div class="tuner-row">
          <label>상하 (Y)</label>
          <input id="tn-y" type="range" min="-0.70" max="0.40" step="0.005" value="${tr.y}">
          <span id="tn-vy">${tr.y.toFixed(3)}</span>
        </div>
        <div class="tuner-row">
          <label>크기</label>
          <input id="tn-s" type="range" min="0.20" max="1.60" step="0.01" value="${tr.scale}">
          <span id="tn-vs">${tr.scale.toFixed(2)}</span>
        </div>
        <div class="tuner-row">
          <label>기울기</label>
          <input id="tn-r" type="range" min="-35" max="35" step="1" value="${tr.rot || 0}">
          <span id="tn-vr">${tr.rot || 0}°</span>
        </div>
        <div style="display:flex; gap:6px; margin-top:4px;">
          <button class="mini-action-btn green" id="tn-copy" style="flex:1;">📋 이 동물 좌표 JSON 복사</button>
          <button class="mini-action-btn red" id="tn-done">닫기</button>
        </div>
      `;

      const bindSlider = (id, key, valId, fmt) => {
        const inp = box.querySelector(id);
        const sp = box.querySelector(valId);
        inp.addEventListener('input', () => {
          tr[key] = parseFloat(inp.value);
          sp.textContent = fmt(tr[key]);
          this.refreshHeroGiantCanvas();
        });
      };
      bindSlider('#tn-x', 'x', '#tn-vx', v => v.toFixed(3));
      bindSlider('#tn-y', 'y', '#tn-vy', v => v.toFixed(3));
      bindSlider('#tn-s', 'scale', '#tn-vs', v => v.toFixed(2));
      bindSlider('#tn-r', 'rot', '#tn-vr', v => `${Math.round(v)}°`);

      box.querySelector('#tn-copy').onclick = () => {
        const out = {};
        out[aid] = AJI.PART_TRANSFORMS[aid];
        copyTextSafe(JSON.stringify(out, null, 2));
      };
      box.querySelector('#tn-done').onclick = () => {
        playSfx('click');
        this.tunerOpen = false;
        this.renderHeroDetail();
      };
      body.appendChild(box);
    },

    renderHeroFooter(foot, aid) {
      const d = AJI.Save.data;
      const own = d.ownedAnimals[aid];
      const inDeckIdx = d.deck.indexOf(aid);

      foot.innerHTML = '';

      const backBtn = document.createElement('button');
      backBtn.className = 'hs-back-btn';
      backBtn.textContent = '⬅';
      backBtn.onclick = () => this.closeHeroDetail();
      foot.appendChild(backBtn);

      if (!own) {
        const goShop = document.createElement('button');
        goShop.className = 'hs-main-cta';
        goShop.innerHTML = `<span>🎁 상점에서 동료 모집하기</span>`;
        goShop.onclick = () => {
          playSfx('click');
          this.closeHeroDetail(true);
          this.open('shop');
        };
        foot.appendChild(goShop);
        return;
      }

      const need = AJI.getAnimalCardLevelUpNeed(own.level);
      const cost = AJI.getAnimalCardLevelUpCost(own.level);
      const canUp = own.cards >= need && (d.ajiCoin || 0) >= cost;

      const upBtn = document.createElement('button');
      upBtn.className = 'hs-main-cta' + (canUp ? ' green' : '');
      upBtn.disabled = !canUp;
      upBtn.innerHTML = `
        <span>⬆️ 레벨업 (Lv.${own.level} → Lv.${own.level + 1})</span>
        <span style="font-size:11.5px; opacity:0.95;">🃏 ${own.cards}/${need} · 🪙 ${cost.toLocaleString()}</span>
      `;
      upBtn.onclick = () => {
        if (!canUp) return;
        own.cards -= need;
        d.ajiCoin -= cost;
        own.level++;
        AJI.Save.save();
        playSfx('upgrade');
        showToast(`⬆️ ${AJI.ANIMALS[aid].name} Lv.${own.level} 달성!`);
        this.updateCurrencies();
        this.renderHeroDetail();
      };
      foot.appendChild(upBtn);

      if (inDeckIdx < 0) {
        const putBtn = document.createElement('button');
        putBtn.className = 'hs-main-cta blue';
        putBtn.style.flex = '0.68';
        putBtn.innerHTML = `<span>✅ 출전 편성</span><span style="font-size:11px;">${this.selectedDeckSlot + 1}번 칸</span>`;
        putBtn.onclick = () => {
          d.deck[this.selectedDeckSlot] = aid;
          AJI.Save.save();
          playSfx('click');
          showToast(`✅ ${AJI.ANIMALS[aid].name} 출전팀 합류!`);
          this.renderHeroDetail();
        };
        foot.appendChild(putBtn);
      }
    },

    /* ========================================================================
       TAB 3: 👑 아지 (본체 영구 강화 + 전신 코스튬 옷장)
       ======================================================================== */
    renderAjiTab(box) {
      const d = AJI.Save.data;
      const outB = AJI.getOutgameBonuses();
      const ajiInfo = AJI.Costume?.getEquippedAjiInfo?.() || null;

      const hero = document.createElement('div');
      hero.className = 'lobby-hero-box';
      const frame = document.createElement('div');
      frame.className = 'lobby-aji-frame' + (ajiInfo ? ` rarity-${ajiInfo.rarity}` : '');
      const ajiCv = createAjiPreviewCanvas(110);
      if (ajiCv) frame.appendChild(ajiCv);

      const eqStr = ajiInfo
        ? `${ajiInfo.rarityIcon}${ajiInfo.rarityLabel} ${ajiInfo.themeName} Lv.${ajiInfo.level} (공+${(ajiInfo.atkPct * 100).toFixed(1)}%)`
        : '👑 기본 왕실 망토';

      const info = document.createElement('div');
      info.style.cssText = 'flex:1; display:flex; flex-direction:column; gap:5px;';
      info.innerHTML = `
        <div style="font-size:18px; color:#fff2a6; text-shadow:var(--outline-sm);">👑 강아지 대장 아지</div>
        <div style="font-size:13px; color:#93e5ff; text-shadow:var(--outline-sm);">착용: ${eqStr}</div>
        <div style="font-size:12.5px; color:#fff7e6; text-shadow:var(--outline-sm);">
          ❤️ 체력 <strong style="color:#ff9ec2;">${100 + outB.ajiMaxHpBonus}</strong> · 🐾 젤리 <strong style="color:#ffe066;">+${outB.ajiDmgBonus}</strong>
        </div>
        <div style="font-size:12.5px; color:#bbf7d0; text-shadow:var(--outline-sm);">🔥 버프 효율 <strong>+${Math.round(outB.ajiBuffBonus * 100)}%</strong></div>
      `;
      hero.appendChild(frame);
      hero.appendChild(info);
      box.appendChild(hero);

      const upCard = document.createElement('div');
      upCard.className = 'lobby-card';
      upCard.innerHTML = `<div class="lobby-card-title"><span>⚡ 아지 본체 영구 강화</span></div>`;

      [
        { key: 'ajiHpLv',   label: '❤️ 최대 체력',      valStr: `+${(d.ajiHpLv - 1) * 15} → +${d.ajiHpLv * 15}` },
        { key: 'ajiDmgLv',  label: '🐾 젤리 고정 피해', valStr: `+${(d.ajiDmgLv - 1) * 4} → +${d.ajiDmgLv * 4}` },
        { key: 'ajiBuffLv', label: '🔥 버프 효율',      valStr: `+${(d.ajiBuffLv - 1) * 5}% → +${d.ajiBuffLv * 5}%` }
      ].forEach(sp => {
        const lv = d[sp.key] || 1;
        const cost = lv * 100;
        const row = document.createElement('div');
        row.className = 'aji-up-row';
        row.innerHTML = `
          <div>
            <div style="font-size:14px; color:#3b1d0b;">${sp.label} <strong style="color:#b45309;">Lv.${lv}</strong></div>
            <div style="font-size:12px; color:#7c4a1d;">${sp.valStr}</div>
          </div>
          <button class="mini-action-btn green" ${d.ajiCoin >= cost ? '' : 'disabled'}>강화 🪙${cost.toLocaleString()}</button>
        `;
        row.querySelector('button').onclick = () => {
          if (d.ajiCoin < cost) return;
          d.ajiCoin -= cost;
          d[sp.key] = lv + 1;
          AJI.Save.save();
          playSfx('upgrade');
          this.renderTab();
        };
        upCard.appendChild(row);
      });
      box.appendChild(upCard);

      const ownedAjiList = AJI.Costume.getOwnedAjiList();
      const cosCard = document.createElement('div');
      cosCard.className = 'lobby-card';
      cosCard.innerHTML = `
        <div class="lobby-card-title">
          <span>👗 아지 전신 코스튬 옷장 (${ownedAjiList.length}종)</span>
          ${ajiInfo ? '<button class="mini-action-btn red" id="btn-aji-default">기본 복장</button>' : '<span class="tag-chip gold">세트 1파츠</span>'}
        </div>
        ${buildSetSummaryHTML()}
      `;
      const defBtn = cosCard.querySelector('#btn-aji-default');
      if (defBtn) {
        defBtn.onclick = () => {
          playSfx('click');
          AJI.Costume.equipAjiCostume(null, null);
          this.renderTab();
        };
      }

      if (ownedAjiList.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center; padding:16px 8px; font-size:13px; color:#ffefd2; display:flex; flex-direction:column; gap:8px; align-items:center;';
        empty.innerHTML = `
          <div>아직 보유한 아지 전용 코스튬이 없습니다.</div>
          <button class="mini-action-btn" id="btn-aji-go-shop">🎁 상점 [아지 코스튬 뽑기] 가기</button>
        `;
        empty.querySelector('#btn-aji-go-shop').onclick = () => { playSfx('click'); this.open('shop'); };
        cosCard.appendChild(empty);
      } else {
        const listEl = document.createElement('div');
        listEl.className = 'cos-inv-list';

        ownedAjiList.forEach(item => {
          const isMax = item.level >= 10;
          const pct = isMax ? 100 : Math.min(100, Math.round((item.exp / item.expNeed) * 100));
          const expLabel = isMax ? 'Lv.10 MAX' : `Lv.${item.level} (${item.exp}/${item.expNeed})`;

          const row = document.createElement('div');
          row.className = `cos-inv-card rarity-${item.rarity}` + (item.isEquipped ? ' is-equipped' : '');

          const iconWrap = document.createElement('div');
          iconWrap.className = 'cos-inv-icon';
          const prevCv = createAjiPreviewCanvas(62, item.theme);
          if (prevCv) iconWrap.appendChild(prevCv);
          else iconWrap.textContent = item.themeIcon;

          const bodyDiv = document.createElement('div');
          bodyDiv.className = 'cos-inv-body';
          bodyDiv.innerHTML = `
            <div style="font-size:13.5px; color:#3b1d0b; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#9a4a08;">${item.themeName} 아지</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:12px; color:#15803d;">
              전체 공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#5c3518;">${expLabel}</span>
            </div>
            <div class="cos-exp-track">
              <div class="cos-exp-fill${isMax ? ' max' : ''}" style="width:${pct}%"></div>
            </div>
          `;

          const actBox = document.createElement('div');
          actBox.className = 'cos-inv-actions';

          const eqBtn = document.createElement('button');
          eqBtn.className = item.isEquipped ? 'mini-action-btn red' : 'mini-action-btn blue';
          eqBtn.textContent = item.isEquipped ? '해제' : '착용';
          eqBtn.onclick = () => {
            playSfx('click');
            if (item.isEquipped) AJI.Costume.equipAjiCostume(null, null);
            else AJI.Costume.equipAjiCostume(item.theme, item.rarity);
            this.renderTab();
          };
          actBox.appendChild(eqBtn);

          if (item.canPromote) {
            const nextMeta = AJI.Costume.getRarityMeta(item.nextRarity);
            const pBtn = document.createElement('button');
            pBtn.className = 'promo-btn';
            pBtn.disabled = (d.ajiCoin || 0) < item.promoteCost;
            pBtn.textContent = `⬆️ ${nextMeta.label} 승급`;
            pBtn.onclick = () => {
              const res = AJI.Costume.promoteAjiCostume(item.theme, item.rarity);
              if (!res.ok) { playSfx('error'); showToast(res.reason); return; }
              this.updateCurrencies();
              playSfx('upgrade');
              showToast(`👑 ${item.themeName} 아지 → ${nextMeta.label} 승급 완료!`);
              this.renderTab();
            };
            actBox.appendChild(pBtn);
          }

          row.appendChild(iconWrap);
          row.appendChild(bodyDiv);
          row.appendChild(actBox);
          listEl.appendChild(row);
        });

        cosCard.appendChild(listEl);
      }
      box.appendChild(cosCard);
    },

    /* ========================================================================
       TAB 4: 📸 강아지 앨범 (20장 컬렉션 + 확대 뷰어)
       ======================================================================== */
    renderAlbumTab(box) {
      const d = AJI.Save.data;
      const unlockedCnt = Object.keys(d.unlockedAlbums || {}).length;

      const card = document.createElement('div');
      card.className = 'lobby-card';
      card.innerHTML = `
        <div class="lobby-card-title">
          <span>📸 아지 추억 앨범 (${unlockedCnt}/20장)</span>
          <button class="mini-action-btn blue" id="btn-test-unlock-album">🧪 테스트 1장 해금</button>
        </div>
        <div class="stage-info-parchment" style="font-size:12px;">
          각 챕터 <strong>x-4(중간보스)</strong>, <strong>x-8(최종보스)</strong> 클리어 시 실제 강아지 사진이 해금됩니다!
        </div>
        <div class="lobby-grid-4" id="album-grid"></div>
      `;

      card.querySelector('#btn-test-unlock-album').onclick = () => {
        const locked = AJI.ALBUM_PHOTOS.find(p => !d.unlockedAlbums[p.num]);
        if (locked) {
          d.unlockedAlbums[locked.num] = true;
          AJI.Save.save();
          playSfx('unlock');
          this.renderTab();
        }
      };

      const ag = card.querySelector('#album-grid');
      AJI.ALBUM_PHOTOS.forEach(photo => {
        const unlocked = Boolean(d.unlockedAlbums[photo.num]);
        const item = document.createElement('div');
        item.className = 'album-card' + (unlocked ? '' : ' locked');
        item.innerHTML = `
          <div class="album-thumb">
            ${unlocked
              ? `<img src="${photo.file}" alt="${photo.title}" onerror="this.style.display='none'; this.parentElement.textContent='🐶'">`
              : '🔒'}
          </div>
          <div style="font-size:11px; color:${unlocked ? '#3b1d0b' : '#8c5527'}; line-height:1.2;">
            #${photo.num} ${photo.chapter}-${photo.stage}
          </div>
        `;
        item.onclick = () => {
          if (unlocked) {
            playSfx('click');
            this.openAlbumViewer(photo);
          }
        };
        ag.appendChild(item);
      });
      box.appendChild(card);
    },

    openAlbumViewer(photo) {
      const modal = document.getElementById('album-viewer-modal');
      const title = document.getElementById('album-viewer-title');
      const body = document.getElementById('album-viewer-body');
      if (!modal || !body) return;
      if (title) title.textContent = `📸 #${photo.num} ${photo.title}`;
      body.innerHTML = `
        <img src="${photo.file}" alt="${photo.title}"
          style="max-width:100%; max-height:360px; border-radius:14px; border:3px solid #ffe066; object-fit:contain;"
          onerror="this.outerHTML='<div style=\\'padding:26px; text-align:center; color:#fff2a6; font-size:14.5px;\\'>🐶 아직 ${photo.file} 파일이 올라가지 않았습니다.<br><span style=\\'font-size:12.5px; color:#f3dcc0;\\'>images/album/ 폴더에 사진을 넣으면 바로 보입니다!</span></div>'">
        <div style="font-size:13.5px; color:#fff7e6; margin-top:6px;">Ch.${photo.chapter}-${photo.stage} 보스 클리어 기념 사진</div>
      `;
      modal.classList.add('open');
    },

    /* ========================================================================
       5. 초기화: 이벤트 바인딩 + 로비 우선 시작!
       ======================================================================== */
    init() {
      ensureAjiPromoteHelper();
      injectLobbyFontAndCSS();
      ensureTestAccountCurrencies();

      document.querySelectorAll('.lobby-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          playSfx('click');
          this.open(btn.dataset.tab);
        });
      });

      const soundBtn = document.getElementById('btn-lobby-sound');
      if (soundBtn) {
        soundBtn.addEventListener('click', () => {
          if (AJI.Sound) AJI.Sound.toggle();
          this.syncSoundButton();
        });
      }
      if (AJI.Sound && typeof AJI.Sound.onToggle === 'function') {
        AJI.Sound.onToggle(() => this.syncSoundButton());
      }

      const imgBtn = document.getElementById('btn-lobby-img');
      if (imgBtn) {
        imgBtn.addEventListener('click', () => {
          playSfx('click');
          if (AJI.Battle && typeof AJI.Battle.openAssetModal === 'function') {
            AJI.Battle.openAssetModal();
          }
        });
      }

      const closeAlbum = () => {
        playSfx('click');
        const modal = document.getElementById('album-viewer-modal');
        if (modal) modal.classList.remove('open');
      };
      const ax = document.getElementById('btn-album-viewer-x');
      const ac = document.getElementById('btn-album-viewer-close');
      if (ax) ax.addEventListener('click', closeAlbum);
      if (ac) ac.addEventListener('click', closeAlbum);

      if (AJI.Assets && typeof AJI.Assets.onChange === 'function') {
        AJI.Assets.onChange(() => {
          if (this.detailAnimalId) {
            this.refreshHeroGiantCanvas();
          } else if (this.isVisible() && this.currentTab !== 'stage') {
            this.renderTab();
          }
        });
      }

      this.open('stage');
    }
  };

  AJI.Lobby = Lobby;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Lobby.init());
  } else {
    Lobby.init();
  }
})();
// End of lobby.js
