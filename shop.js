// [Clean Build] 《아지왕국 원정대》 shop.js
/* ============================================================================
   《아지왕국 원정대》 shop.js (v5 · 신규 보물상자 4종 + 동물 머리장식 1부위 + 대형 2-3-3-2 소환)
   - 신규 가챠 상자 4종 자동 연동 (images/common/):
     box_animal.png(동물 동료) / box_aji.png(아지 코스튬) / box_hat.png(동물 머리장식) / box_treasure.png(애착보물)
   - 배너 왼쪽 아트 & 소환 개봉 인트로 연출 모두 실제 3D 보물상자 PNG로 표시 (미업로드 시 기존 프리뷰 폴백)
   - 코스튬 2안 반영: 동물 악세사리 → [🎩 동물 머리장식(모자)] 1부위 · 8파츠(2/4/6/8세트)
   - 10회 소환 2-3-3-2 초대형 카드 + 1회 단일 쇼케이스 + .gem CSS 충돌 방지 + 재화 축약
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const TEST_COIN = 999999;
  const TEST_GEM = 999999;
  const TEST_STAMP = 500;

  const RARITY_KO = { common: '일반', rare: '희귀', epic: '영웅', legendary: '전설' };
  const RARITY_RANK = { common: 1, rare: 2, epic: 3, legendary: 4 };

  // 동물 동료 뽑기: 카드 묶음 대박 등급 테이블 (테두리 색상 = 획득 카드 장수)
  const ANIMAL_BUNDLE_TIERS = [
    { rarity: 'legendary', prob: 4,  cards: 15, label: '전설 대박' },
    { rarity: 'epic',      prob: 11, cards: 8,  label: '영웅 묶음' },
    { rarity: 'rare',      prob: 30, cards: 4,  label: '희귀 묶음' },
    { rarity: 'common',    prob: 55, cards: 2,  label: '일반 묶음' }
  ];

  function rollAnimalBundleTier() {
    const r = Math.random() * 100;
    let acc = 0;
    for (const t of ANIMAL_BUNDLE_TIERS) {
      acc += t.prob;
      if (r < acc) return t;
    }
    return ANIMAL_BUNDLE_TIERS[ANIMAL_BUNDLE_TIERS.length - 1];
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

  function uiIcon(key, fallbackEmoji, sizePx = 15) {
    if (AJI.Assets && typeof AJI.Assets.iconHtml === 'function') {
      return AJI.Assets.iconHtml(key, fallbackEmoji, sizePx);
    }
    return fallbackEmoji;
  }

  function getBoxImg(boxKey) {
    if (!boxKey || !AJI.Assets || typeof AJI.Assets.getCommon !== 'function') return null;
    return AJI.Assets.getCommon(boxKey) || null;
  }

  function playSfx(name, opts) {
    if (AJI.Sound && typeof AJI.Sound.play === 'function') {
      AJI.Sound.play(name, opts);
    }
  }

  function showToast(msg) {
    if (AJI.Lobby && typeof AJI.Lobby.showToast === 'function') {
      AJI.Lobby.showToast(msg);
      return;
    }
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

  /* ==========================================================================
     1. 대형 상점 배너 & 보물상자 연출 & 풀스크린 2-3-3-2 소환 팝업 전용 CSS
     ========================================================================== */
  function injectShopCSS() {
    const old = document.getElementById('aji-shop-module-css');
    if (old) old.remove();

    const style = document.createElement('style');
    style.id = 'aji-shop-module-css';
    style.textContent = `
      /* 보석 알약 .gem 클래스 충돌 방지 */
      #lobby-top-bar .hud-pill.gem,
      #gacha-popup-modal .gs-pill.gem,
      .hero-detail-cur .gs-pill.gem {
        width: auto !important;
        height: auto !important;
        min-width: fit-content !important;
        border-radius: 99px !important;
        background: rgba(15, 32, 56, 0.92) !important;
        box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.38) !important;
        overflow: visible !important;
      }

      /* 상점 테스트 툴바 */
      .shop-test-strip {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        background: rgba(54, 30, 15, 0.9);
        border: 2px solid rgba(240, 198, 128, 0.62);
        border-radius: 13px; padding: 7px 10px;
      }

      /* 장식형 섹션 리본 헤더 */
      .shop-sec-header {
        position: relative;
        display: flex; align-items: center; justify-content: center;
        margin: 8px 0 4px;
      }
      .shop-sec-ribbon {
        position: relative;
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        min-width: 210px; padding: 6px 26px;
        border-radius: 10px;
        border: 2.5px solid #fde047;
        background: linear-gradient(180deg, #9333ea 0%, #6b21a8 100%);
        color: #ffffff; font-size: 15.5px;
        text-shadow: var(--outline-sm, 0 2px 3px rgba(0, 0, 0, 0.9));
        box-shadow: 0 3.5px 10px rgba(0, 0, 0, 0.45);
      }
      .shop-sec-ribbon::before, .shop-sec-ribbon::after {
        content: ''; position: absolute; top: 50%;
        width: 12px; height: 12px;
        background: linear-gradient(135deg, #fef08a, #d97706);
        border: 1.5px solid #fffbeb;
        transform: translateY(-50%) rotate(45deg);
        box-shadow: 0 0 6px rgba(250, 204, 21, 0.7);
      }
      .shop-sec-ribbon::before { left: -7px; }
      .shop-sec-ribbon::after { right: -7px; }

      .shop-sec-ribbon.theme-animal {
        border-color: #fde047;
        background: linear-gradient(180deg, #16a34a 0%, #166534 100%);
      }
      .shop-sec-ribbon.theme-aji {
        border-color: #fde047;
        background: linear-gradient(180deg, #dc2626 0%, #881337 100%);
      }
      .shop-sec-ribbon.theme-part {
        border-color: #7dd3fc;
        background: linear-gradient(180deg, #0284c7 0%, #075985 100%);
      }
      .shop-sec-ribbon.theme-treasure {
        border-color: #cbd5e1;
        background: linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%);
      }
      .shop-sec-ribbon.theme-treasure::before,
      .shop-sec-ribbon.theme-treasure::after {
        background: linear-gradient(135deg, #e0f2fe, #38bdf8);
      }

      /* 고시인성 대형 보물상자 비주얼 배너 카드 */
      .shop-banner-card {
        position: relative;
        border-radius: 17px;
        border: 3px solid #facc15;
        overflow: hidden;
        min-height: 148px;
        display: flex;
        align-items: stretch;
        box-shadow: 0 6px 18px rgba(42, 18, 6, 0.55), inset 0 0 0 1px rgba(255, 255, 255, 0.25);
        margin-bottom: 4px;
      }
      .shop-banner-card.style-animal {
        border-color: #4ade80;
        background: radial-gradient(circle at 24% 50%, #166534 0%, #143a24 56%, #0b1c14 100%);
      }
      .shop-banner-card.style-aji {
        border-color: #facc15;
        background: radial-gradient(circle at 24% 50%, #991b1b 0%, #4c0d18 56%, #1f080d 100%);
      }
      .shop-banner-card.style-part {
        border-color: #38bdf8;
        background: radial-gradient(circle at 24% 50%, #0e7490 0%, #164e63 56%, #0b1d2c 100%);
      }
      .shop-banner-card.style-treasure {
        border-color: #93c5fd;
        background: radial-gradient(circle at 24% 50%, #1d4ed8 0%, #172554 58%, #0c142c 100%);
      }

      .shop-banner-bg-gear {
        position: absolute; right: -26px; top: -24px;
        width: 118px; height: 118px; opacity: 0.12; pointer-events: none;
        animation: gachaRaysSpin 28s linear infinite;
      }

      .shop-banner-art {
        position: relative;
        width: 42%;
        min-width: 126px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 6px 4px;
        z-index: 2;
        overflow: hidden;
      }
      .shop-banner-art-glow {
        position: absolute; width: 112px; height: 112px; border-radius: 50%;
        background: radial-gradient(circle, rgba(255, 250, 210, 0.38) 0%, transparent 72%);
        pointer-events: none;
      }
      .shop-banner-art canvas, .shop-banner-art img {
        position: relative; z-index: 2;
        max-width: 96%; max-height: 128px;
        object-fit: contain;
        filter: drop-shadow(0 5px 10px rgba(0, 0, 0, 0.72));
      }
      .shop-banner-box-img {
        width: 118px !important;
        height: 118px !important;
        max-width: 98% !important;
        max-height: 130px !important;
        object-fit: contain;
        animation: shopBoxFloat 3.2s ease-in-out infinite;
      }
      @keyframes shopBoxFloat {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-4px) scale(1.03); }
      }

      .shop-art-trio {
        position: relative; width: 100%; height: 122px;
        display: flex; align-items: flex-end; justify-content: center;
      }
      .shop-art-trio .trio-side {
        position: absolute; bottom: 8px; width: 70px; height: 70px;
        opacity: 0.94; object-fit: contain;
        filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.7));
      }
      .shop-art-trio .trio-left { left: -2px; transform: rotate(-6deg); }
      .shop-art-trio .trio-right { right: -2px; transform: rotate(6deg); }
      .shop-art-trio .trio-center {
        position: relative; z-index: 3; width: 98px; height: 98px;
        object-fit: contain;
        filter: drop-shadow(0 5px 10px rgba(0, 0, 0, 0.8));
      }

      .shop-banner-right {
        flex: 1;
        min-width: 0;
        padding: 10px 10px 10px 4px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 7px;
        z-index: 2;
        background: linear-gradient(90deg, transparent 0%, rgba(10, 12, 24, 0.56) 18%, rgba(10, 12, 24, 0.82) 100%);
      }
      .shop-banner-head {
        display: flex; flex-direction: column; align-items: flex-end; text-align: right; gap: 3px;
      }
      .shop-banner-title {
        font-size: 19.5px; color: #ffffff; line-height: 1.15;
        text-shadow: var(--outline-md, 0 2px 5px rgba(0, 0, 0, 0.95));
      }
      .shop-banner-desc {
        font-size: 12px; color: #fde68a; line-height: 1.32;
        text-shadow: 0 1.5px 3px #000;
      }
      .shop-pity-pill {
        display: inline-flex; align-items: center; gap: 4px;
        background: rgba(0, 0, 0, 0.82);
        border: 1.5px solid rgba(250, 204, 21, 0.68);
        border-radius: 99px;
        padding: 2.5px 10px;
        font-size: 11.5px; color: #fef08a;
        margin-top: 2px;
      }

      .shop-btn-pair {
        display: grid; grid-template-columns: 1fr 1fr; gap: 7px;
      }
      .shop-cta-btn {
        border-radius: 12px;
        padding: 8px 4px;
        cursor: pointer;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 2px;
        color: #fff;
        text-shadow: var(--outline-sm, 0 1.5px 2px rgba(0, 0, 0, 0.85));
        transition: transform 0.1s, filter 0.12s;
        box-shadow: 0 3.5px 0 rgba(0, 0, 0, 0.52), inset 0 1.5px 0 rgba(255, 255, 255, 0.48);
      }
      .shop-cta-btn:active:not(:disabled) { transform: translateY(2px) scale(0.97); }
      .shop-cta-btn:disabled { opacity: 0.42; filter: grayscale(0.8); cursor: not-allowed; }
      .shop-cta-btn.btn-one {
        border: 2px solid #bae6fd;
        background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
      }
      .shop-cta-btn.btn-ten {
        border: 2px solid #f5d0fe;
        background: linear-gradient(180deg, #c084fc 0%, #7e22ce 100%);
      }
      .shop-cta-btn.btn-ten-gold {
        border: 2px solid #fef08a;
        background: linear-gradient(180deg, #f59e0b 0%, #b45309 100%);
      }
      .shop-cta-top { font-size: 14.5px; line-height: 1.1; }
      .shop-cta-cost {
        font-size: 12px; color: #fef9c3; line-height: 1.1;
        display: inline-flex; align-items: center; gap: 3px;
      }

      /* =====================================================================
         풀스크린 2-3-3-2 대형 소환 결과 화면
         ===================================================================== */
      #gacha-popup-modal {
        position: absolute; inset: 0; z-index: 85;
        display: none; flex-direction: column;
        background: radial-gradient(circle at 50% 45%, #132c4d 0%, #091529 58%, #040812 100%);
        overflow: hidden;
      }
      #gacha-popup-modal.open { display: flex; animation: gachaScreenIn 0.2s ease-out; }
      @keyframes gachaScreenIn { from { opacity: 0; } to { opacity: 1; } }

      .gs-top-bar {
        position: relative; z-index: 6;
        padding: 10px 10px 4px;
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        flex-shrink: 0;
      }
      .gs-title-wrap { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
      .gs-title { font-size: 16px; color: #fef08a; text-shadow: 0 2px 5px #000; white-space: nowrap; }
      .gs-sub { font-size: 11.5px; color: #bae6fd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .gs-currencies { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
      .gs-pill {
        display: inline-flex; align-items: center; gap: 3.5px;
        background: rgba(0, 0, 0, 0.8);
        border: 1.5px solid rgba(250, 204, 21, 0.65);
        border-radius: 99px;
        padding: 3px 9px;
        font-size: 12.5px; color: #fde68a;
        white-space: nowrap;
      }
      .gs-pill.gem {
        border-color: rgba(56, 189, 248, 0.75);
        color: #7dd3fc;
      }

      .gs-magic-circle {
        position: absolute; top: 47%; left: 50%;
        width: min(94%, 390px); height: auto;
        transform: translate(-50%, -50%);
        pointer-events: none; z-index: 1;
        opacity: 0.36;
        animation: gachaCircleSpin 24s linear infinite;
        filter: drop-shadow(0 0 16px var(--gacha-glow, #38bdf8));
      }
      @keyframes gachaCircleSpin {
        from { transform: translate(-50%, -50%) rotate(0deg); }
        to { transform: translate(-50%, -50%) rotate(360deg); }
      }
      @keyframes gachaRaysSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .gs-stage {
        position: relative; z-index: 4;
        flex: 1; min-height: 0;
        display: flex; flex-direction: column;
        align-items: center; justify-content: center;
        padding: 6px 8px;
        overflow: hidden;
      }

      .gacha-intro-stage {
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 16px; cursor: pointer;
      }
      .gacha-chest-orb {
        position: relative; width: 176px; height: 176px; border-radius: 50%;
        background: radial-gradient(circle at 40% 35%, rgba(255, 255, 255, 0.44), var(--gacha-glow, #facc15) 56%, rgba(15, 23, 42, 0.92) 100%);
        border: 3.5px solid #fffbeb;
        box-shadow: 0 0 42px var(--gacha-glow, #facc15), inset 0 0 22px rgba(255, 255, 255, 0.65);
        display: flex; align-items: center; justify-content: center; font-size: 72px;
        animation: gachaChestShake 0.56s ease-in-out forwards;
        overflow: visible;
      }
      .gacha-chest-orb img {
        width: 146px; height: 146px; object-fit: contain;
        filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.72));
      }
      @keyframes gachaChestShake {
        0%   { transform: scale(0.55) rotate(0deg); opacity: 0.4; }
        25%  { transform: scale(1.06) rotate(-9deg); opacity: 1; }
        50%  { transform: scale(1.10) rotate(10deg); }
        75%  { transform: scale(1.18) rotate(-7deg); filter: brightness(1.45); }
        100% { transform: scale(1.26) rotate(0deg); filter: brightness(1.9); }
      }
      .gacha-intro-label {
        font-size: 17px; color: #fef08a; text-shadow: 0 2px 8px #000; text-align: center;
      }
      .gacha-flash-overlay {
        position: absolute; inset: 0;
        background: radial-gradient(circle at 50% 45%, #ffffff 0%, var(--gacha-glow, #38bdf8) 52%, transparent 85%);
        pointer-events: none; z-index: 20; opacity: 0;
      }
      .gacha-flash-overlay.burst { animation: gachaFlashBurst 0.45s ease-out forwards; }
      @keyframes gachaFlashBurst {
        0% { opacity: 0.95; transform: scale(0.6); }
        35% { opacity: 0.8; transform: scale(1.15); }
        100% { opacity: 0; transform: scale(1.4); }
      }

      /* 동적 초대형 2-3-3-2 레이아웃 */
      .gs-rows-wrap {
        width: 100%;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: var(--gs-row-gap, 10px);
      }
      .gs-card-row {
        display: flex; align-items: flex-start; justify-content: center;
        gap: var(--gs-col-gap, 9px);
        width: 100%;
      }

      .gs-unit-wrap {
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        width: var(--gs-card, 114px);
        opacity: 0; transform: scale(0.25) translateY(16px);
      }
      .gs-unit-wrap.pop-in {
        animation: gachaCardPopIn 0.36s cubic-bezier(0.22, 1.48, 0.36, 1) forwards;
      }
      .gs-unit-wrap.pop-instant { opacity: 1; transform: scale(1) translateY(0); }
      @keyframes gachaCardPopIn {
        0% { opacity: 0; transform: scale(0.22) translateY(18px) rotate(-4deg); filter: brightness(2.2); }
        60% { opacity: 1; transform: scale(1.08) translateY(-3px) rotate(1deg); filter: brightness(1.25); }
        100% { opacity: 1; transform: scale(1) translateY(0) rotate(0deg); filter: brightness(1); }
      }

      .gs-portrait-box {
        position: relative;
        width: var(--gs-card, 114px);
        height: var(--gs-card, 114px);
        border-radius: 15px;
        border: 3px solid #94a3b8;
        background: radial-gradient(circle at 50% 42%, #2c354f 0%, #151a2a 100%);
        overflow: hidden;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.72);
      }
      .gs-unit-wrap.single-mode .gs-portrait-box {
        border-radius: 22px; border-width: 4px;
      }

      .gs-portrait-box.common {
        border-color: #cbd5e1;
        background: radial-gradient(circle at 50% 42%, #334155 0%, #1e293b 100%);
        box-shadow: 0 0 10px rgba(148, 163, 184, 0.38), 0 5px 12px rgba(0, 0, 0, 0.7);
      }
      .gs-portrait-box.rare {
        border-color: #38bdf8;
        background: radial-gradient(circle at 50% 42%, #0c4a6e 0%, #0f172a 100%);
        box-shadow: 0 0 14px rgba(56, 189, 248, 0.68), 0 5px 12px rgba(0, 0, 0, 0.7);
      }
      .gs-portrait-box.epic {
        border-color: #c084fc;
        background: radial-gradient(circle at 50% 42%, #581c87 0%, #1e1033 100%);
        box-shadow: 0 0 18px rgba(192, 132, 252, 0.82), 0 6px 14px rgba(0, 0, 0, 0.75);
      }
      .gs-portrait-box.legendary {
        border-color: #fde047;
        background: radial-gradient(circle at 50% 42%, #854d0e 0%, #2a1706 100%);
        box-shadow: 0 0 22px rgba(250, 204, 21, 0.95), inset 0 0 14px rgba(254, 240, 138, 0.42);
      }
      .gs-portrait-box.epic::after, .gs-portrait-box.legendary::after {
        content: ''; position: absolute; top: -40%; left: -65%; width: 45%; height: 180%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.48), transparent);
        transform: rotate(24deg); animation: gachaCardSheen 2.1s ease-in-out infinite; pointer-events: none;
      }
      @keyframes gachaCardSheen { 0% { left: -65%; } 45% { left: 140%; } 100% { left: 140%; } }

      .gs-portrait-box canvas, .gs-portrait-box img {
        width: 88%; height: 88%; object-fit: contain; display: block;
        margin-bottom: 10px;
      }
      .gs-portrait-emoji { font-size: 52px; margin-bottom: 10px; }
      .gs-unit-wrap.single-mode .gs-portrait-emoji { font-size: 88px; }

      .gs-corner-tr {
        position: absolute; top: 3px; right: 3px; z-index: 4;
        padding: 1.5px 6px; border-radius: 6px;
        font-size: 11.5px; line-height: 1.15;
        background: rgba(15, 23, 42, 0.92);
        color: #fef08a; border: 1.2px solid rgba(250, 204, 21, 0.75);
        text-shadow: 0 1px 2px #000;
      }
      .gs-unit-wrap.single-mode .gs-corner-tr { font-size: 15px; padding: 2px 10px; top: 7px; right: 7px; }
      .gs-corner-tr.qty-epic { background: #7e22ce; border-color: #f5d0fe; color: #fff; }
      .gs-corner-tr.qty-legendary { background: linear-gradient(180deg, #f59e0b, #b45309); border-color: #fef9c3; color: #fff; }

      .gs-corner-tl {
        position: absolute; top: 3px; left: 3px; z-index: 4;
        padding: 1.5px 5.5px; border-radius: 6px;
        font-size: 10.5px; line-height: 1.15;
        background: linear-gradient(180deg, #f43f5e, #be123c);
        color: #fff; border: 1px solid #fecdd3;
      }
      .gs-unit-wrap.single-mode .gs-corner-tl { font-size: 14px; padding: 2px 9px; top: 7px; left: 7px; }
      .gs-corner-tl.lvup { background: linear-gradient(180deg, #10b981, #047857); border-color: #a7f3d0; }
      .gs-corner-tl.pity { background: linear-gradient(180deg, #fde047, #ca8a04); border-color: #fef9c3; color: #291500; }

      .gs-name-plate {
        position: absolute; left: 0; right: 0; bottom: 0; z-index: 3;
        background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.88) 40%, rgba(0, 0, 0, 0.97) 100%);
        padding: 8px 4px 3px;
        text-align: center;
        font-size: 12.5px; color: #ffffff;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        text-shadow: 0 1.5px 2px #000;
      }
      .gs-unit-wrap.single-mode .gs-name-plate { font-size: 18px; padding: 12px 8px 6px; }

      .gs-prog-bar {
        position: relative;
        width: 100%; height: 21px;
        background: rgba(15, 23, 42, 0.94);
        border: 1.5px solid rgba(148, 163, 184, 0.52);
        border-radius: 99px;
        overflow: hidden;
        display: flex; align-items: center; justify-content: center;
      }
      .gs-unit-wrap.single-mode .gs-prog-bar { height: 27px; }
      .gs-prog-fill {
        position: absolute; left: 0; top: 0; bottom: 0;
        background: linear-gradient(90deg, #0ea5e9, #38bdf8);
      }
      .gs-prog-fill.ready { background: linear-gradient(90deg, #16a34a, #4ade80); }
      .gs-prog-fill.max { background: linear-gradient(90deg, #d97706, #fde047); }
      .gs-prog-text {
        position: relative; z-index: 2;
        font-size: 11px; color: #ffffff;
        text-shadow: 0 1px 2px #000;
        white-space: nowrap;
      }
      .gs-unit-wrap.single-mode .gs-prog-text { font-size: 14px; }

      .gacha-spark {
        position: absolute; width: 7px; height: 7px; border-radius: 50%; pointer-events: none; z-index: 8;
        animation: gachaSparkFly 0.48s ease-out forwards;
      }
      @keyframes gachaSparkFly {
        0% { opacity: 1; transform: translate(0, 0) scale(1.2); }
        100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(0.1); }
      }

      .gs-bottom-area {
        position: relative; z-index: 6;
        padding: 4px 12px 14px;
        display: flex; flex-direction: column; align-items: center; gap: 8px;
        flex-shrink: 0;
      }
      .gs-tap-close {
        font-size: 14px; color: #f1f5f9;
        padding: 4px 22px; border-radius: 99px;
        background: rgba(15, 23, 42, 0.68);
        cursor: pointer;
        text-shadow: 0 1px 4px #000;
        animation: gsTapPulse 1.4s ease-in-out infinite;
      }
      @keyframes gsTapPulse { 0%, 100% { opacity: 0.72; } 50% { opacity: 1; } }

      .gs-foot-btns { width: 100%; display: flex; gap: 8px; }
      .gs-gold-btn {
        flex: 1; min-height: 52px;
        border-radius: 13px;
        border: 2px solid #fef08a;
        background: linear-gradient(180deg, #fde047 0%, #eab308 55%, #ca8a04 100%);
        color: #1f1200;
        cursor: pointer;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
        padding: 4px 6px;
        box-shadow: 0 3.5px 0 #713f12, 0 5px 12px rgba(0, 0, 0, 0.5);
        transition: transform 0.1s;
      }
      .gs-gold-btn:active:not(:disabled) { transform: translateY(2px); }
      .gs-gold-btn:disabled { opacity: 0.42; filter: grayscale(0.8); cursor: not-allowed; }
      .gs-gold-btn.blue {
        border-color: #bae6fd;
        background: linear-gradient(180deg, #38bdf8 0%, #0284c7 100%);
        color: #ffffff;
        box-shadow: 0 3.5px 0 #075985, 0 5px 12px rgba(0, 0, 0, 0.5);
      }
      .gs-gold-btn.green {
        border-color: #a7f3d0;
        background: linear-gradient(180deg, #10b981 0%, #047857 100%);
        color: #ffffff;
        box-shadow: 0 3.5px 0 #064e3b, 0 5px 12px rgba(0, 0, 0, 0.5);
      }
      .gs-btn-label { font-size: 14.5px; line-height: 1.1; }
      .gs-btn-cost-pill {
        background: rgba(15, 23, 42, 0.86); color: #fef08a;
        font-size: 11.5px; padding: 1px 11px; border-radius: 99px;
        display: inline-flex; align-items: center; gap: 3px;
      }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. 공용 헬퍼
     ========================================================================== */
  function createAjiPreviewCanvas(px = 120, specificThemeId = null) {
    const dpr = Math.max(window.devicePixelRatio || 1, 2.5);
    const realPx = Math.min(320, Math.max(180, Math.round(px * dpr)));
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
    if (!img && !specificThemeId && AJI.Assets) {
      img = AJI.Assets.getAji();
    }

    if (img && AJI.Sprites?.drawImageFit) {
      const pad = Math.round(realPx * 0.03);
      AJI.Sprites.drawImageFit(g, img, pad, pad, realPx - pad * 2, realPx - pad * 2, true);
      return c;
    }
    if (img) {
      g.drawImage(img, 4, 4, realPx - 8, realPx - 8);
      return c;
    }
    if (!specificThemeId && AJI.Sprites?.drawDefaultAji) {
      g.translate(realPx / 2, realPx * 0.92);
      AJI.Sprites.drawDefaultAji(g, realPx * 0.85);
      return c;
    }
    return null;
  }

  function getRarityColors(rarity) {
    if (rarity === 'legendary') return { glow: '#facc15' };
    if (rarity === 'epic') return { glow: '#c084fc' };
    if (rarity === 'rare') return { glow: '#38bdf8' };
    return { glow: '#94a3b8' };
  }

  function formatGrantSubText(grantRes) {
    const entry = grantRes.entry;
    if (grantRes.isNew) return 'Lv.1 (NEW!)';
    if (grantRes.levelsGained > 0) return `Lv.${entry.level} UP!`;
    if (entry.level >= 10) return 'Lv.10 MAX';
    const need = AJI.Costume.getExpNeed(entry.level);
    return `Lv.${entry.level} (${entry.exp}/${need})`;
  }

  function buildMagicCircleSVG() {
    return `
      <svg class="gs-magic-circle" viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="150" cy="150" r="134" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="10 6"/>
        <circle cx="150" cy="150" r="112" stroke="#7dd3fc" stroke-width="1.8"/>
        <circle cx="150" cy="150" r="82" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/>
        <polygon points="150,24 259,213 41,213" stroke="#7dd3fc" stroke-width="1.6" opacity="0.7"/>
        <polygon points="150,276 41,87 259,87" stroke="#7dd3fc" stroke-width="1.6" opacity="0.7"/>
        <circle cx="150" cy="38" r="16" stroke="#38bdf8" stroke-width="3" stroke-dasharray="5 3"/>
        <circle cx="248" cy="206" r="18" stroke="#38bdf8" stroke-width="3" stroke-dasharray="5 3"/>
        <circle cx="52" cy="206" r="16" stroke="#38bdf8" stroke-width="3" stroke-dasharray="5 3"/>
      </svg>
    `;
  }

  const GEAR_BG_SVG = `
    <svg class="shop-banner-bg-gear" viewBox="0 0 24 24" fill="#ffffff">
      <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.28 7.28 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.49-.42h-3.84a.5.5 0 0 0-.49.42l-.36 2.54c-.59.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.72 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.22.37.3.61.22l2.39-.96c.5.38 1.04.7 1.63.94l.36 2.54c.05.24.25.42.49.42h3.84c.24 0 .44-.18.49-.42l.36-2.54c.59-.24 1.13-.56 1.63-.94l2.39.96c.24.08.49 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>
    </svg>
  `;

  /* ==========================================================================
     3. 풀스크린 대형 2-3-3-2 소환 결과 팝업 (AJI.GachaPopup)
     ========================================================================== */
  const GachaPopup = {
    runId: 0,
    timers: [],
    animating: false,
    cardEls: [],
    currentSpec: null,

    ensureDOM() {
      let modal = document.getElementById('gacha-popup-modal');
      if (modal) return modal;
      const shell = document.getElementById('game-shell') || document.body;
      modal = document.createElement('div');
      modal.id = 'gacha-popup-modal';
      modal.innerHTML = `
        ${buildMagicCircleSVG()}
        <div class="gs-top-bar">
          <div class="gs-title-wrap">
            <span class="gs-title" id="gp-title">🎁 소환 결과</span>
            <span class="gs-sub" id="gp-sub"></span>
          </div>
          <div class="gs-currencies">
            <span class="gs-pill" id="gp-coin-pill"><span id="gp-coin-ico">🪙</span> <span id="gp-coin">0</span></span>
            <span class="gs-pill gem" id="gp-gem-pill"><span id="gp-gem-ico">💎</span> <span id="gp-gem">0</span></span>
          </div>
        </div>
        <div class="gs-stage" id="gp-body"></div>
        <div class="gacha-flash-overlay" id="gp-flash"></div>
        <div class="gs-bottom-area" id="gp-foot"></div>
      `;
      shell.appendChild(modal);
      return modal;
    },

    syncPopupCurrencies() {
      const d = AJI.Save.data;
      const cIco = document.getElementById('gp-coin-ico');
      const gIco = document.getElementById('gp-gem-ico');
      const c = document.getElementById('gp-coin');
      const g = document.getElementById('gp-gem');
      if (cIco) cIco.innerHTML = uiIcon('icon_ajicoin', '🪙', 15);
      if (gIco) gIco.innerHTML = uiIcon('icon_gem', '💎', 15);
      if (c) c.textContent = formatShortNum(d.ajiCoin || 0);
      if (g) g.textContent = formatShortNum(d.gem || 0);
    },

    computeOptimalCardSize(count) {
      const bodyEl = document.getElementById('gp-body');
      const shellEl = document.getElementById('game-shell');
      const bw = Math.max(280, (bodyEl?.clientWidth || shellEl?.clientWidth || 380) - 16);
      const bh = Math.max(360, (bodyEl?.clientHeight || (shellEl?.clientHeight ? shellEl.clientHeight - 168 : 560)) - 10);

      if (count === 1) {
        const px = Math.floor(Math.min(bw * 0.66, bh * 0.56, 240));
        return { cardPx: Math.max(152, px), rowGap: 12, colGap: 10 };
      }

      const rows = count === 10 ? 4 : Math.ceil(count / 3);
      const maxCols = count <= 2 ? count : 3;
      const colGap = bw >= 360 ? 10 : 7;
      const rowGap = bh >= 520 ? 11 : 8;
      const progExtraH = 26;

      const byW = Math.floor((bw - (maxCols - 1) * colGap) / maxCols);
      const byH = Math.floor((bh - (rows - 1) * rowGap) / rows - progExtraH);
      const cardPx = Math.max(76, Math.min(136, Math.min(byW, byH)));
      return { cardPx, rowGap, colGap };
    },

    clearTimers() {
      this.timers.forEach(t => clearTimeout(t));
      this.timers = [];
    },

    schedule(fn, ms) {
      const id = setTimeout(fn, ms);
      this.timers.push(id);
      return id;
    },

    spawnCardSparks(boxEl, rarity) {
      const colors = rarity === 'legendary'
        ? ['#fde047', '#ffffff', '#fb923c']
        : (rarity === 'epic' ? ['#e879f9', '#c084fc', '#ffffff']
          : (rarity === 'rare' ? ['#7dd3fc', '#38bdf8', '#ffffff'] : ['#e2e8f0', '#94a3b8']));
      const count = rarity === 'legendary' ? 10 : (rarity === 'epic' ? 7 : 4);
      for (let i = 0; i < count; i++) {
        const sp = document.createElement('span');
        sp.className = 'gacha-spark';
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 34 + Math.random() * 32;
        sp.style.left = '50%'; sp.style.top = '50%';
        sp.style.background = colors[i % colors.length];
        sp.style.setProperty('--tx', `${Math.round(Math.cos(ang) * dist)}px`);
        sp.style.setProperty('--ty', `${Math.round(Math.sin(ang) * dist)}px`);
        boxEl.appendChild(sp);
        setTimeout(() => sp.remove(), 500);
      }
    },

    makePortraitCardEl(item, isSingle, cardPx, instant = false) {
      const wrap = document.createElement('div');
      wrap.className = 'gs-unit-wrap' + (isSingle ? ' single-mode' : '') + (instant ? ' pop-instant' : '');

      const box = document.createElement('div');
      box.className = `gs-portrait-box ${item.rarity || 'common'}`;
      const renderPx = Math.max(114, Math.round(cardPx));

      if (item.kind === 'animal' && AJI.Sprites?.createSymbolCanvas) {
        box.appendChild(AJI.Sprites.createSymbolCanvas(item.animalId, 1, renderPx, false));
      } else if (item.kind === 'animalPart') {
        const partCanvas = (item.themeId && AJI.Sprites?.createPartPreviewCanvas)
          ? AJI.Sprites.createPartPreviewCanvas(item.animalId, item.themeId, 'head', renderPx)
          : null;
        if (partCanvas) {
          box.appendChild(partCanvas);
        } else if (AJI.Sprites?.createSymbolCanvas) {
          box.appendChild(AJI.Sprites.createSymbolCanvas(item.animalId, 1, renderPx, false));
        } else {
          const em = document.createElement('span');
          em.className = 'gs-portrait-emoji';
          em.textContent = '🎩';
          box.appendChild(em);
        }
      } else if (item.kind === 'ajiCostume') {
        const cosCv = createAjiPreviewCanvas(renderPx, item.themeId);
        if (cosCv) box.appendChild(cosCv);
        else {
          const em = document.createElement('span');
          em.className = 'gs-portrait-emoji';
          em.textContent = item.themeIcon || '👑';
          box.appendChild(em);
        }
      } else if (item.kind === 'treasure') {
        const trImg = item.treasureId && AJI.Assets?.getTreasureImg ? AJI.Assets.getTreasureImg(item.treasureId) : null;
        if (trImg) {
          const im = document.createElement('img');
          im.src = trImg.src;
          box.appendChild(im);
        } else {
          const em = document.createElement('span');
          em.className = 'gs-portrait-emoji';
          em.textContent = item.icon || '🧸';
          box.appendChild(em);
        }
      } else {
        const em = document.createElement('span');
        em.className = 'gs-portrait-emoji';
        em.textContent = '🎁';
        box.appendChild(em);
      }

      if (item.pityHit) {
        const tl = document.createElement('span');
        tl.className = 'gs-corner-tl pity';
        tl.textContent = item.pityText || '천장!';
        box.appendChild(tl);
      } else if (item.isNew) {
        const tl = document.createElement('span');
        tl.className = 'gs-corner-tl';
        tl.textContent = 'NEW';
        box.appendChild(tl);
      } else if (item.lvUp) {
        const tl = document.createElement('span');
        tl.className = 'gs-corner-tl lvup';
        tl.textContent = 'UP!';
        box.appendChild(tl);
      }

      if (item.cornerText) {
        const tr = document.createElement('span');
        tr.className = 'gs-corner-tr'
          + (item.rarity === 'legendary' ? ' qty-legendary' : (item.rarity === 'epic' ? ' qty-epic' : ''));
        tr.textContent = item.cornerText;
        box.appendChild(tr);
      }

      const plate = document.createElement('div');
      plate.className = 'gs-name-plate';
      plate.textContent = item.shortTitle || item.title;
      box.appendChild(plate);
      wrap.appendChild(box);

      const prog = document.createElement('div');
      prog.className = 'gs-prog-bar';
      const pct = typeof item.progPct === 'number' ? Math.max(0, Math.min(100, item.progPct)) : 100;
      const fillCls = item.progState === 'max' ? ' max' : (item.progState === 'ready' ? ' ready' : '');
      prog.innerHTML = `
        <div class="gs-prog-fill${fillCls}" style="width:${pct}%"></div>
        <span class="gs-prog-text">${item.progText || item.sub || ''}</span>
      `;
      wrap.appendChild(prog);

      return { wrap, box };
    },

    buildGridLayout(results, instant = false) {
      const container = document.createElement('div');
      container.className = 'gs-rows-wrap';
      const isSingle = results.length === 1;
      const sz = this.computeOptimalCardSize(results.length);
      container.style.setProperty('--gs-card', `${sz.cardPx}px`);
      container.style.setProperty('--gs-row-gap', `${sz.rowGap}px`);
      container.style.setProperty('--gs-col-gap', `${sz.colGap}px`);

      let rowGroups = [];
      if (results.length === 10) {
        rowGroups = [
          results.slice(0, 2),
          results.slice(2, 5),
          results.slice(5, 8),
          results.slice(8, 10)
        ];
      } else if (results.length <= 3) {
        rowGroups = [results];
      } else {
        for (let i = 0; i < results.length; i += 3) {
          rowGroups.push(results.slice(i, i + 3));
        }
      }

      const entries = [];
      rowGroups.forEach(group => {
        const row = document.createElement('div');
        row.className = 'gs-card-row';
        group.forEach(item => {
          const built = this.makePortraitCardEl(item, isSingle, sz.cardPx, instant);
          row.appendChild(built.wrap);
          entries.push({ el: built.wrap, box: built.box, item });
        });
        container.appendChild(row);
      });

      return { container, entries };
    },

    show(spec) {
      injectShopCSS();
      const modal = this.ensureDOM();
      this.clearTimers();
      const myRun = ++this.runId;
      this.animating = true;
      this.cardEls = [];
      this.currentSpec = spec;

      let maxRarity = 'common';
      spec.results.forEach(item => {
        if ((RARITY_RANK[item.rarity] || 1) > (RARITY_RANK[maxRarity] || 1)) maxRarity = item.rarity;
      });
      const col = getRarityColors(maxRarity);
      modal.className = `open rarity-${maxRarity}`;
      modal.style.setProperty('--gacha-glow', col.glow);

      const titleEl = document.getElementById('gp-title');
      const subEl = document.getElementById('gp-sub');
      const bodyEl = document.getElementById('gp-body');
      const flashEl = document.getElementById('gp-flash');

      if (titleEl) titleEl.textContent = spec.title;
      if (subEl) subEl.textContent = spec.sub || '';
      this.syncPopupCurrencies();

      if (flashEl) {
        flashEl.classList.remove('burst');
        void flashEl.offsetWidth;
      }

      const chestLabel = spec.introLabel || (
        maxRarity === 'legendary'
          ? '✨ 황금빛 전설의 기운이 느껴집니다! ✨'
          : (maxRarity === 'epic' ? '🔮 영롱한 보랏빛 마력이 솟아오릅니다!' : '✨ 무한의 태엽 상자 개봉 중...')
      );

      // 신규 3D 보물상자 PNG가 있으면 상자 이미지를 인트로 오브 중앙에 크게 표시!
      const boxImg = getBoxImg(spec.boxKey);
      const orbInner = boxImg && boxImg.src
        ? `<img src="${boxImg.src}" alt="보물상자" />`
        : (spec.chestIcon || '🎁');

      bodyEl.innerHTML = `
        <div class="gacha-intro-stage" id="gp-intro-tap">
          <div class="gacha-chest-orb">${orbInner}</div>
          <div class="gacha-intro-label">${chestLabel}</div>
          <div style="font-size:12px; color:#94a3b8;">(화면 터치 시 즉시 결과 표시)</div>
        </div>
      `;
      const introTap = document.getElementById('gp-intro-tap');
      if (introTap) introTap.onclick = () => this.skipAll();

      this.renderFooter(true);
      playSfx('gachaCharge');

      this.schedule(() => {
        if (this.runId !== myRun) return;
        this.startCardReveal(myRun, maxRarity);
      }, spec.fastIntro ? 360 : 540);
    },

    startCardReveal(myRun, maxRarity) {
      const bodyEl = document.getElementById('gp-body');
      const flashEl = document.getElementById('gp-flash');
      const spec = this.currentSpec;
      if (!bodyEl || !spec) return;

      if (flashEl) {
        flashEl.classList.remove('burst');
        void flashEl.offsetWidth;
        flashEl.classList.add('burst');
      }
      playSfx('gachaBurst', { high: maxRarity === 'legendary' || maxRarity === 'epic' });

      const built = this.buildGridLayout(spec.results, false);
      this.cardEls = built.entries;
      bodyEl.innerHTML = '';
      bodyEl.appendChild(built.container);

      bodyEl.onclick = (e) => {
        if (e.target.closest('.gs-unit-wrap')) return;
        if (this.animating) this.skipAll();
        else this.close();
      };

      const stepMs = spec.results.length === 1 ? 70 : 95;
      this.cardEls.forEach((entry, idx) => {
        this.schedule(() => {
          if (this.runId !== myRun) return;
          entry.el.classList.add('pop-in');
          this.spawnCardSparks(entry.box, entry.item.rarity);
          playSfx('gachaPop', { rarity: entry.item.rarity, index: idx });

          if (idx === this.cardEls.length - 1) {
            this.schedule(() => {
              if (this.runId !== myRun) return;
              this.animating = false;
              this.renderFooter(false);
            }, 220);
          }
        }, 70 + idx * stepMs);
      });
    },

    skipAll() {
      if (!this.currentSpec) return;
      this.clearTimers();
      this.runId++;

      const spec = this.currentSpec;
      const bodyEl = document.getElementById('gp-body');

      if (this.cardEls.length !== spec.results.length && bodyEl) {
        const built = this.buildGridLayout(spec.results, true);
        this.cardEls = built.entries;
        bodyEl.innerHTML = '';
        bodyEl.appendChild(built.container);
        bodyEl.onclick = (e) => {
          if (e.target.closest('.gs-unit-wrap')) return;
          this.close();
        };
      } else {
        this.cardEls.forEach(entry => {
          entry.el.classList.remove('pop-in');
          entry.el.classList.add('pop-instant');
        });
      }

      playSfx('gachaBurst', { high: false });
      this.animating = false;
      this.renderFooter(false);
    },

    renderFooter(isAnimating) {
      const foot = document.getElementById('gp-foot');
      const spec = this.currentSpec;
      if (!foot || !spec) return;
      foot.innerHTML = '';

      if (isAnimating) {
        const btns = document.createElement('div');
        btns.className = 'gs-foot-btns';
        const skipBtn = document.createElement('button');
        skipBtn.className = 'gs-gold-btn blue';
        skipBtn.innerHTML = `<span class="gs-btn-label">⏩ 스킵 (결과 바로 보기)</span>`;
        skipBtn.onclick = () => this.skipAll();
        btns.appendChild(skipBtn);
        foot.appendChild(btns);
        return;
      }

      const closeTxt = document.createElement('div');
      closeTxt.className = 'gs-tap-close';
      closeTxt.textContent = '터치하여 닫기';
      closeTxt.onclick = () => this.close();
      foot.appendChild(closeTxt);

      const btns = document.createElement('div');
      btns.className = 'gs-foot-btns';
      const gemIco = uiIcon('icon_gem', '💎', 14);

      if (typeof spec.onAgain1 === 'function' && typeof spec.onAgain10 === 'function') {
        const b1 = document.createElement('button');
        b1.className = 'gs-gold-btn';
        b1.disabled = !spec.canAgain1();
        b1.innerHTML = `
          <span class="gs-btn-label">1회 모집</span>
          <span class="gs-btn-cost-pill">${gemIco} ${spec.cost1}</span>
        `;
        b1.onclick = () => spec.onAgain1();
        btns.appendChild(b1);

        const b10 = document.createElement('button');
        b10.className = 'gs-gold-btn';
        b10.disabled = !spec.canAgain10();
        b10.innerHTML = `
          <span class="gs-btn-label">10회 모집</span>
          <span class="gs-btn-cost-pill">${gemIco} ${spec.cost10.toLocaleString()}</span>
        `;
        b10.onclick = () => spec.onAgain10();
        btns.appendChild(b10);
      } else if (typeof spec.onAgain === 'function') {
        const ba = document.createElement('button');
        ba.className = 'gs-gold-btn';
        ba.disabled = !spec.canAgain();
        ba.innerHTML = `<span class="gs-btn-label">${spec.againLabel || '🔁 다시 뽑기'}</span>`;
        ba.onclick = () => spec.onAgain();
        btns.appendChild(ba);
      }

      const okBtn = document.createElement('button');
      okBtn.className = 'gs-gold-btn green';
      okBtn.style.flex = typeof spec.onAgain1 === 'function' ? '0.65' : '1';
      okBtn.innerHTML = `<span class="gs-btn-label">✅ 확인</span>`;
      okBtn.onclick = () => this.close();
      btns.appendChild(okBtn);

      foot.appendChild(btns);
    },

    close() {
      this.clearTimers();
      this.runId++;
      this.animating = false;
      playSfx('click');
      const modal = document.getElementById('gacha-popup-modal');
      if (modal) modal.classList.remove('open');
      if (AJI.Lobby && typeof AJI.Lobby.isVisible === 'function' && AJI.Lobby.isVisible()) {
        AJI.Lobby.renderTab();
      }
    }
  };

  /* ==========================================================================
     4. 상점 컨트롤러 (AJI.Shop — 신규 보물상자 4종 & 머리장식 1부위 반영)
     ========================================================================== */
  const Shop = {
    resetArmedUntil: 0,

    syncLobbyHeader() {
      if (AJI.Lobby && typeof AJI.Lobby.updateCurrencies === 'function') {
        AJI.Lobby.updateCurrencies();
      }
    },

    rerenderShop() {
      if (AJI.Lobby && typeof AJI.Lobby.renderTab === 'function') {
        AJI.Lobby.renderTab();
      }
    },

    pullAnimalGacha(count) {
      const cost = count === 10 ? 900 : 100;
      const d = AJI.Save.data;
      if (d.gem < cost) { playSfx('error'); return; }
      d.gem -= cost;
      d.stamp = (d.stamp || 0) + count;

      const results = [];
      for (let i = 0; i < count; i++) {
        const aid = AJI.ANIMAL_IDS[Math.floor(Math.random() * AJI.ANIMAL_IDS.length)];
        const def = AJI.ANIMALS[aid];
        const bundle = rollAnimalBundleTier();
        const isNew = !d.ownedAnimals[aid];

        if (isNew) {
          d.ownedAnimals[aid] = { level: 1, cards: bundle.cards, parts: { head: null } };
        } else {
          d.ownedAnimals[aid].cards += bundle.cards;
        }

        const oa = d.ownedAnimals[aid];
        const need = AJI.getAnimalCardLevelUpNeed(oa.level);
        const pct = Math.min(100, Math.round((oa.cards / need) * 100));

        results.push({
          kind: 'animal',
          animalId: aid,
          isNew,
          pityHit: false,
          rarity: bundle.rarity,
          title: def.name,
          shortTitle: def.name,
          cornerText: `×${bundle.cards}`,
          sub: `+${bundle.cards}장`,
          progPct: pct,
          progState: oa.cards >= need ? 'ready' : 'normal',
          progText: `🃏 ${oa.cards}/${need}`
        });
      }
      AJI.Save.save();
      this.syncLobbyHeader();

      GachaPopup.show({
        title: `🐾 동물 동료 ${count}회 모집!`,
        sub: '일반×2 · 희귀×4 · 영웅×8 · 전설×15장',
        boxKey: 'box_animal',
        chestIcon: '🐾',
        results,
        cost1: 100,
        cost10: 900,
        canAgain1: () => (AJI.Save.data.gem || 0) >= 100,
        canAgain10: () => (AJI.Save.data.gem || 0) >= 900,
        onAgain1: () => this.pullAnimalGacha(1),
        onAgain10: () => this.pullAnimalGacha(10)
      });
    },

    pullAjiCostumeGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) { playSfx('error'); return; }
      d.gem -= cost;
      d.stamp = (d.stamp || 0) + count;

      const results = [];
      for (let i = 0; i < count; i++) {
        const pityHit = (d.ajiCostumePity || 0) >= 49;
        const rarity = AJI.Costume.rollRarity(d.ajiCostumePity || 0);
        if (rarity === 'legendary') d.ajiCostumePity = 0;
        else d.ajiCostumePity = (d.ajiCostumePity || 0) + 1;

        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAjiCostume(theme.id, rarity, 1);
        const ent = grantRes.entry;
        const need = AJI.Costume.getExpNeed(ent.level);
        const isMax = ent.level >= 10;

        results.push({
          kind: 'ajiCostume',
          themeId: theme.id,
          themeIcon: theme.icon,
          isNew: grantRes.isNew,
          lvUp: grantRes.levelsGained > 0,
          pityHit,
          rarity,
          title: `${theme.name} 아지`,
          shortTitle: `${theme.name}`,
          cornerText: RARITY_KO[rarity],
          sub: formatGrantSubText(grantRes),
          progPct: isMax ? 100 : Math.min(100, Math.round(((ent.exp || 0) / need) * 100)),
          progState: isMax ? 'max' : 'normal',
          progText: isMax ? 'Lv.10 MAX' : `Lv.${ent.level} (${ent.exp}/${need})`
        });
      }
      AJI.Save.save();
      this.syncLobbyHeader();

      GachaPopup.show({
        title: `👑 아지 코스튬 ${count}회 소환!`,
        sub: `전설 천장 ${d.ajiCostumePity}/50 · 8파츠 세트`,
        boxKey: 'box_aji',
        chestIcon: '👑',
        results,
        cost1: 150,
        cost10: 1350,
        canAgain1: () => (AJI.Save.data.gem || 0) >= 150,
        canAgain10: () => (AJI.Save.data.gem || 0) >= 1350,
        onAgain1: () => this.pullAjiCostumeGacha(1),
        onAgain10: () => this.pullAjiCostumeGacha(10)
      });
    },

    // 코스튬 2안 확정: 동물 머리 장식(모자·왕관·머리띠) 전용 뽑기
    pullAnimalPartGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) { playSfx('error'); return; }
      const ownedIds = Object.keys(d.ownedAnimals || {});
      if (ownedIds.length === 0) return;

      d.gem -= cost;
      d.stamp = (d.stamp || 0) + count;

      const results = [];
      for (let i = 0; i < count; i++) {
        const pityHit = (d.animalCostumePity || 0) >= 49;
        const rarity = AJI.Costume.rollRarity(d.animalCostumePity || 0);
        if (rarity === 'legendary') d.animalCostumePity = 0;
        else d.animalCostumePity = (d.animalCostumePity || 0) + 1;

        const aid = ownedIds[Math.floor(Math.random() * ownedIds.length)];
        const aDef = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAnimalCostume(aid, 'head', theme.id, rarity, 1);
        const ent = grantRes.entry;
        const need = AJI.Costume.getExpNeed(ent.level);
        const isMax = ent.level >= 10;

        results.push({
          kind: 'animalPart',
          animalId: aid,
          themeId: theme.id,
          partId: 'head',
          partIcon: '🎩',
          isNew: grantRes.isNew,
          lvUp: grantRes.levelsGained > 0,
          pityHit,
          rarity,
          title: `${aDef.name} ${theme.name} 모자`,
          shortTitle: `${theme.name} 모자`,
          cornerText: aDef.name,
          sub: formatGrantSubText(grantRes),
          progPct: isMax ? 100 : Math.min(100, Math.round(((ent.exp || 0) / need) * 100)),
          progState: isMax ? 'max' : 'normal',
          progText: isMax ? 'Lv.10 MAX' : `Lv.${ent.level} (${ent.exp}/${need})`
        });
      }
      AJI.Save.save();
      this.syncLobbyHeader();

      GachaPopup.show({
        title: `🎩 동물 머리장식 ${count}회 소환!`,
        sub: `전설 천장 ${d.animalCostumePity}/50 · 8파츠(2/4/6/8세트)`,
        boxKey: 'box_hat',
        chestIcon: '🎩',
        results,
        cost1: 150,
        cost10: 1350,
        canAgain1: () => (AJI.Save.data.gem || 0) >= 150,
        canAgain10: () => (AJI.Save.data.gem || 0) >= 1350,
        onAgain1: () => this.pullAnimalPartGacha(1),
        onAgain10: () => this.pullAnimalPartGacha(10)
      });
    },

    pullTreasureGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) { playSfx('error'); return; }
      d.gem -= cost;
      d.stamp = (d.stamp || 0) + count;

      const results = [];
      for (let i = 0; i < count; i++) {
        const pityHit = (d.treasurePity || 0) >= 49;
        const rarity = AJI.Costume.rollRarity(d.treasurePity || 0);
        if (rarity === 'legendary') d.treasurePity = 0;
        else d.treasurePity = (d.treasurePity || 0) + 1;

        const pool = AJI.TREASURES.filter(t => t.rarity === rarity);
        const pick = pool[Math.floor(Math.random() * pool.length)] || AJI.TREASURES[0];
        const isNew = !d.ownedTreasures[pick.id];
        if (isNew) {
          d.ownedTreasures[pick.id] = { level: 1, count: 1 };
        } else {
          d.ownedTreasures[pick.id].count++;
          d.ownedTreasures[pick.id].level++;
        }
        const ent = d.ownedTreasures[pick.id];

        results.push({
          kind: 'treasure',
          treasureId: pick.id,
          icon: pick.icon,
          isNew,
          lvUp: !isNew,
          pityHit,
          rarity: pick.rarity,
          title: pick.name,
          shortTitle: pick.name,
          cornerText: RARITY_KO[pick.rarity],
          sub: `Lv.${ent.level}`,
          progPct: Math.min(100, ent.level * 10),
          progState: ent.level >= 10 ? 'max' : 'ready',
          progText: `Lv.${ent.level} (×${ent.count})`
        });
      }
      AJI.Save.save();
      this.syncLobbyHeader();

      GachaPopup.show({
        title: `🧸 애착보물 ${count}회 탐색!`,
        sub: `전설 천장 ${d.treasurePity}/50`,
        boxKey: 'box_treasure',
        chestIcon: '🎁',
        results,
        cost1: 150,
        cost10: 1350,
        canAgain1: () => (AJI.Save.data.gem || 0) >= 150,
        canAgain10: () => (AJI.Save.data.gem || 0) >= 1350,
        onAgain1: () => this.pullTreasureGacha(1),
        onAgain10: () => this.pullTreasureGacha(10)
      });
    },

    createSectionHeader(title, themeCls) {
      const wrap = document.createElement('div');
      wrap.className = 'shop-sec-header';
      wrap.innerHTML = `<div class="shop-sec-ribbon ${themeCls}">${title}</div>`;
      return wrap;
    },

    createBannerCard(cfg) {
      const gemIco = uiIcon('icon_gem', '💎', 14);
      const card = document.createElement('div');
      card.className = `shop-banner-card ${cfg.styleCls}`;
      card.innerHTML = `
        ${GEAR_BG_SVG}
        <div class="shop-banner-art" id="${cfg.artId}">
          <div class="shop-banner-art-glow"></div>
        </div>
        <div class="shop-banner-right">
          <div class="shop-banner-head">
            <div class="shop-banner-title">${cfg.title}</div>
            <div class="shop-banner-desc">${cfg.desc}</div>
            <span class="shop-pity-pill">${cfg.pill}</span>
          </div>
          <div class="shop-btn-pair">
            <button class="shop-cta-btn btn-one" id="${cfg.id1}" ${cfg.can1 ? '' : 'disabled'}>
              <span class="shop-cta-top">1회 모집</span>
              <span class="shop-cta-cost">${gemIco} ${cfg.cost1.toLocaleString()}</span>
            </button>
            <button class="shop-cta-btn ${cfg.tenCls || 'btn-ten'}" id="${cfg.id10}" ${cfg.can10 ? '' : 'disabled'}>
              <span class="shop-cta-top">10회 모집</span>
              <span class="shop-cta-cost">${gemIco} ${cfg.cost10.toLocaleString()}</span>
            </button>
          </div>
        </div>
      `;
      card.querySelector(`#${cfg.id1}`).onclick = cfg.on1;
      card.querySelector(`#${cfg.id10}`).onclick = cfg.on10;
      return card;
    },

    /**
     * 배너 왼쪽 아트 슬롯에 신규 보물상자 PNG를 우선 장착하고, 미업로드 시 폴백을 그려줍니다.
     */
    mountBoxOrFallback(artContainer, boxKey, fallbackBuilder) {
      const boxImg = getBoxImg(boxKey);
      if (boxImg && boxImg.src) {
        const im = document.createElement('img');
        im.src = boxImg.src;
        im.className = 'shop-banner-box-img';
        im.alt = boxKey;
        artContainer.appendChild(im);
        return;
      }
      if (typeof fallbackBuilder === 'function') fallbackBuilder(artContainer);
    },

    renderShopTab(box) {
      injectShopCSS();
      const d = AJI.Save.data;
      const isResetArmed = Date.now() < this.resetArmedUntil;
      const ownedAnimalCnt = Object.keys(d.ownedAnimals || {}).length;
      const stampIco = uiIcon('icon_stamp', '🎟️', 15);

      // 0) 컴팩트 테스트 툴바
      const testBar = document.createElement('div');
      testBar.className = 'shop-test-strip';
      testBar.innerHTML = `
        <span style="font-size:12.5px; color:#bbf7d0;">🧪 테스트 · ${stampIco} <strong style="color:#fde047;">${d.stamp || 0}</strong></span>
        <div style="display:flex; gap:5px;">
          <button class="mini-action-btn green" id="btn-test-refill" style="padding:5px 8px; font-size:11.5px;">💰+10만</button>
          <button class="mini-action-btn purple" id="btn-test-lv10" style="padding:5px 8px; font-size:11.5px;">🎩모자Lv10</button>
          <button class="mini-action-btn red" id="btn-test-reset" style="padding:5px 8px; font-size:11.5px;">${isResetArmed ? '⚠️확인' : '🔄초기화'}</button>
        </div>
      `;
      testBar.querySelector('#btn-test-refill').onclick = () => {
        d.ajiCoin += 100000; d.gem += 100000; d.stamp = (d.stamp || 0) + 100;
        AJI.Save.save(); playSfx('coin');
        showToast('💰 아지코인 +10만 · 보석 +10만 충전!');
        this.rerenderShop();
      };
      testBar.querySelector('#btn-test-lv10').onclick = () => {
        AJI.Costume.grantAnimalCostume('bear', 'head', 'suit', 'common', 55);
        AJI.Costume.grantAnimalCostume('rabbit', 'head', 'suit', 'rare', 1);
        AJI.Costume.grantAjiCostume('suit', 'common', 55);
        AJI.Save.save(); playSfx('upgrade');
        showToast('🎩 곰·토끼 정장 모자 & 아지 정장(Lv.10!) 지급 완료!');
        this.rerenderShop();
      };
      testBar.querySelector('#btn-test-reset').onclick = () => {
        if (Date.now() < this.resetArmedUntil) {
          this.resetArmedUntil = 0;
          AJI.Save.reset();
          const nd = AJI.Save.data;
          nd.ajiCoin = Math.max(nd.ajiCoin || 0, TEST_COIN);
          nd.gem = Math.max(nd.gem || 0, TEST_GEM);
          nd.stamp = Math.max(nd.stamp || 0, TEST_STAMP);
          nd.testRichGranted = true;
          AJI.Save.save(); playSfx('click');
          showToast('🔄 세이브를 초기화했습니다.');
          this.rerenderShop();
        } else {
          this.resetArmedUntil = Date.now() + 3000;
          playSfx('click');
          this.rerenderShop();
          setTimeout(() => {
            if (Date.now() >= this.resetArmedUntil && AJI.Lobby?.isVisible?.() && AJI.Lobby.currentTab === 'shop') {
              this.rerenderShop();
            }
          }, 3100);
        }
      };
      box.appendChild(testBar);

      // 1) 동물 동료 모집 배너 (box_animal.png)
      box.appendChild(this.createSectionHeader('🐾 동물 동료 모집', 'theme-animal'));
      const bAnimal = this.createBannerCard({
        styleCls: 'style-animal',
        artId: 'banner-art-animal',
        title: '동물 동료 모집',
        desc: '15종 전체 · 카드 대박 등급제(×2~×15장)',
        pill: `🃏 보유 ${ownedAnimalCnt}/15종 · 미보유 즉시 합류`,
        id1: 'btn-gacha-animal-1', id10: 'btn-gacha-animal-10',
        cost1: 100, cost10: 900, tenCls: 'btn-ten-gold',
        can1: d.gem >= 100, can10: d.gem >= 900,
        on1: () => this.pullAnimalGacha(1),
        on10: () => this.pullAnimalGacha(10)
      });
      this.mountBoxOrFallback(bAnimal.querySelector('#banner-art-animal'), 'box_animal', (el) => {
        const trio = document.createElement('div');
        trio.className = 'shop-art-trio';
        if (AJI.Sprites?.createSymbolCanvas) {
          const leftCv = AJI.Sprites.createSymbolCanvas('fox', 1, 80, false); leftCv.className = 'trio-side trio-left';
          const rightCv = AJI.Sprites.createSymbolCanvas('rabbit', 1, 80, false); rightCv.className = 'trio-side trio-right';
          const midCv = AJI.Sprites.createSymbolCanvas('bear', 1, 108, true); midCv.className = 'trio-center';
          trio.appendChild(leftCv); trio.appendChild(rightCv); trio.appendChild(midCv);
        }
        el.appendChild(trio);
      });
      box.appendChild(bAnimal);

      // 2) 아지 전신 코스튬 배너 (box_aji.png)
      box.appendChild(this.createSectionHeader('👑 아지 전신 코스튬', 'theme-aji'));
      const bAji = this.createBannerCard({
        styleCls: 'style-aji',
        artId: 'banner-art-aji',
        title: '아지 전신 코스튬',
        desc: '9종 테마 × 4등급 · Lv.10 확정 승급',
        pill: `👑 전설 천장 ${d.ajiCostumePity || 0}/50`,
        id1: 'btn-gacha-aji-cos-1', id10: 'btn-gacha-aji-cos-10',
        cost1: 150, cost10: 1350, tenCls: 'btn-ten',
        can1: d.gem >= 150, can10: d.gem >= 1350,
        on1: () => this.pullAjiCostumeGacha(1),
        on10: () => this.pullAjiCostumeGacha(10)
      });
      this.mountBoxOrFallback(bAji.querySelector('#banner-art-aji'), 'box_aji', (el) => {
        const ajiCv = createAjiPreviewCanvas(122);
        if (ajiCv) el.appendChild(ajiCv);
      });
      box.appendChild(bAji);

      // 3) 동물 머리장식(모자) 배너 (box_hat.png)
      box.appendChild(this.createSectionHeader('🎩 동물 머리장식', 'theme-part'));
      const bPart = this.createBannerCard({
        styleCls: 'style-part',
        artId: 'banner-art-part',
        title: '동물 머리장식(모자)',
        desc: `보유 ${ownedAnimalCnt}종 한정 · 8파츠(2/4/6/8세트)`,
        pill: `🎩 전설 천장 ${d.animalCostumePity || 0}/50`,
        id1: 'btn-gacha-part-1', id10: 'btn-gacha-part-10',
        cost1: 150, cost10: 1350, tenCls: 'btn-ten',
        can1: d.gem >= 150, can10: d.gem >= 1350,
        on1: () => this.pullAnimalPartGacha(1),
        on10: () => this.pullAnimalPartGacha(10)
      });
      this.mountBoxOrFallback(bPart.querySelector('#banner-art-part'), 'box_hat', (el) => {
        const pHead = AJI.Sprites?.createPartPreviewCanvas ? AJI.Sprites.createPartPreviewCanvas('bear', 'adventurer', 'head', 96) : null;
        if (pHead) el.appendChild(pHead);
        else {
          const em = document.createElement('div');
          em.style.cssText = 'position:relative; z-index:2; font-size:48px; filter:drop-shadow(0 4px 8px #000);';
          em.textContent = '🎩';
          el.appendChild(em);
        }
      });
      box.appendChild(bPart);

      // 4) 애착보물 탐색 배너 (box_treasure.png)
      box.appendChild(this.createSectionHeader('🧸 애착보물 탐색', 'theme-treasure'));
      const bTr = this.createBannerCard({
        styleCls: 'style-treasure',
        artId: 'banner-art-treasure',
        title: '애착보물 탐색',
        desc: '10종 유물 · 보유만 해도 영구 패시브!',
        pill: `✨ 전설 천장 ${d.treasurePity || 0}/50`,
        id1: 'btn-gacha-tr-1', id10: 'btn-gacha-tr-10',
        cost1: 150, cost10: 1350, tenCls: 'btn-ten',
        can1: d.gem >= 150, can10: d.gem >= 1350,
        on1: () => this.pullTreasureGacha(1),
        on10: () => this.pullTreasureGacha(10)
      });
      this.mountBoxOrFallback(bTr.querySelector('#banner-art-treasure'), 'box_treasure', (el) => {
        const trMid = AJI.Assets?.getTreasureImg?.('tr_core') || AJI.Assets?.getTreasureImg?.('tr_leaf');
        if (trMid) {
          const im = document.createElement('img');
          im.src = trMid.src;
          el.appendChild(im);
        } else {
          const em = document.createElement('div');
          em.style.cssText = 'position:relative; z-index:2; font-size:46px; filter:drop-shadow(0 4px 10px #38bdf8);';
          em.textContent = '🧸⚙️';
          el.appendChild(em);
        }
      });
      box.appendChild(bTr);

      // 5) 마일리지 확정 교환소
      const ownedTrs = AJI.TREASURES.filter(t => d.ownedTreasures[t.id]);
      const c5 = document.createElement('div');
      c5.className = 'lobby-card';
      c5.style.marginTop = '6px';
      c5.innerHTML = `
        <div class="lobby-card-title">
          <span>${stampIco} 아지 스탬프 확정 교환소</span>
          <span class="tag-chip gold">보유 ${d.stamp || 0}개</span>
        </div>
        <div class="lobby-grid-3">
          <button class="mini-action-btn blue" id="btn-ex-legend-aji" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 아지 (50)</button>
          <button class="mini-action-btn purple" id="btn-ex-legend-part" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 모자 (50)</button>
          <button class="mini-action-btn green" id="btn-ex-legend-tr" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 보물 (50)</button>
        </div>
        <div style="font-size:12px; color:#ffefd2; line-height:1.45;">
          <strong>보유 애착보물 (${ownedTrs.length}/${AJI.TREASURES.length}):</strong>
          ${ownedTrs.length
            ? ownedTrs.map(t => `${t.icon}${t.name}(Lv.${d.ownedTreasures[t.id].level})`).join(' · ')
            : '위 [애착보물 탐색]에서 영구 유물을 모아보세요!'}
        </div>
      `;

      c5.querySelector('#btn-ex-legend-aji').onclick = () => {
        if ((d.stamp || 0) < 50) return;
        d.stamp -= 50;
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAjiCostume(theme.id, 'legendary', 1);
        const ent = grantRes.entry;
        const need = AJI.Costume.getExpNeed(ent.level);
        AJI.Save.save();
        this.syncLobbyHeader();
        GachaPopup.show({
          title: '🎟️ 전설 아지 코스튬 확정!',
          sub: '스탬프 교환',
          boxKey: 'box_aji',
          chestIcon: '👑',
          results: [{
            kind: 'ajiCostume', themeId: theme.id, themeIcon: theme.icon,
            isNew: grantRes.isNew, lvUp: grantRes.levelsGained > 0,
            pityHit: true, pityText: '확정!', rarity: 'legendary',
            title: `${theme.name} 아지`, shortTitle: `${theme.name} 아지`,
            cornerText: '전설',
            progPct: ent.level >= 10 ? 100 : Math.round(((ent.exp || 0) / need) * 100),
            progState: ent.level >= 10 ? 'max' : 'normal',
            progText: ent.level >= 10 ? 'Lv.10 MAX' : `Lv.${ent.level} (${ent.exp}/${need})`
          }]
        });
      };

      c5.querySelector('#btn-ex-legend-part').onclick = () => {
        if ((d.stamp || 0) < 50) return;
        const ownedIds = Object.keys(d.ownedAnimals || {});
        if (ownedIds.length === 0) return;
        d.stamp -= 50;
        const aid = ownedIds[Math.floor(Math.random() * ownedIds.length)];
        const aDef = AJI.ANIMALS[aid];
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAnimalCostume(aid, 'head', theme.id, 'legendary', 1);
        const ent = grantRes.entry;
        const need = AJI.Costume.getExpNeed(ent.level);
        AJI.Save.save();
        this.syncLobbyHeader();
        GachaPopup.show({
          title: '🎟️ 전설 머리장식 확정!',
          sub: '스탬프 교환',
          boxKey: 'box_hat',
          chestIcon: '🎩',
          results: [{
            kind: 'animalPart', animalId: aid, themeId: theme.id, partId: 'head', partIcon: '🎩',
            isNew: grantRes.isNew, lvUp: grantRes.levelsGained > 0,
            pityHit: true, pityText: '확정!', rarity: 'legendary',
            title: `${aDef.name} ${theme.name} 모자`,
            shortTitle: `${theme.name} 모자`,
            cornerText: aDef.name,
            progPct: ent.level >= 10 ? 100 : Math.round(((ent.exp || 0) / need) * 100),
            progState: ent.level >= 10 ? 'max' : 'normal',
            progText: ent.level >= 10 ? 'Lv.10 MAX' : `Lv.${ent.level} (${ent.exp}/${need})`
          }]
        });
      };

      c5.querySelector('#btn-ex-legend-tr').onclick = () => {
        if ((d.stamp || 0) < 50) return;
        d.stamp -= 50;
        const pool = AJI.TREASURES.filter(t => t.rarity === 'legendary');
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const isNew = !d.ownedTreasures[pick.id];
        if (isNew) d.ownedTreasures[pick.id] = { level: 1, count: 1 };
        else { d.ownedTreasures[pick.id].count++; d.ownedTreasures[pick.id].level++; }
        const ent = d.ownedTreasures[pick.id];
        AJI.Save.save();
        this.syncLobbyHeader();
        GachaPopup.show({
          title: '🎟️ 전설 애착보물 확정!',
          sub: '스탬프 교환',
          boxKey: 'box_treasure',
          chestIcon: '👑',
          results: [{
            kind: 'treasure', treasureId: pick.id, icon: pick.icon,
            isNew, lvUp: !isNew, pityHit: true, pityText: '확정!', rarity: 'legendary',
            title: pick.name, shortTitle: pick.name,
            cornerText: '전설',
            progPct: Math.min(100, ent.level * 10),
            progState: 'max',
            progText: `Lv.${ent.level} (×${ent.count})`
          }]
        });
      };
      box.appendChild(c5);
    },

    formatGrantSubText,
    createAjiPreviewCanvas
  };

  AJI.GachaPopup = GachaPopup;
  AJI.Shop = Shop;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectShopCSS);
  } else {
    injectShopCSS();
  }
})();
// End of shop.js
