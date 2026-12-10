/* ============================================================================
   《아지왕국 원정대》 lobby.js (따뜻한 동화 목재 & 크림 양피지 UI 개편본)
   - 상단 재화 자동 축약(99.9만 / 100만)으로 모바일 겹침 영구 해결
   - 전체 폰트·버튼 확대 + 크림 양피지·오크 목재 카드 + 말랑한 3D 젤리 버튼
   - 로비 메인 하단 여백 해소 (원정 수집 현황 & 빠른 이동 카드 추가)
   - 상점(shop.js) · 사운드(sound.js) · 3파츠 악세사리 · 아지 옷장 · 앨범 100% 연동
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const TEST_COIN = 999999;
  const TEST_GEM = 999999;
  const TEST_STAMP = 500;

  function playSfx(name, opts) {
    if (AJI.Sound && typeof AJI.Sound.play === 'function') {
      AJI.Sound.play(name, opts);
    }
  }

  // 모바일 상단 바 겹침 방지를 위한 한글 단위 축약 포맷터 (예: 999,999 → 99.9만 / 1,000,294 → 100만)
  function formatShortNum(val) {
    const n = Math.floor(Number(val) || 0);
    if (n >= 100000000) {
      const v = Math.floor(n / 10000000) / 10;
      return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}억`;
    }
    if (n >= 1000000) {
      return `${Math.floor(n / 10000).toLocaleString()}만`;
    }
    if (n >= 10000) {
      const v = Math.floor(n / 1000) / 10;
      return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}만`;
    }
    return n.toLocaleString();
  }

  /* ==========================================================================
     1. 동화 목재 & 크림 양피지 로비 전용 CSS 자동 주입
     ========================================================================== */
  function injectLobbyFontAndCSS() {
    if (!document.getElementById('aji-rounded-font')) {
      const link = document.createElement('link');
      link.id = 'aji-rounded-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@500;700;900&display=swap';
      document.head.appendChild(link);
    }

    const old = document.getElementById('aji-lobby-extra-css');
    if (old) old.remove();

    const style = document.createElement('style');
    style.id = 'aji-lobby-extra-css';
    style.textContent = `
      body, button, select, input {
        font-family: 'Jua', 'Noto Sans KR', 'Malgun Gothic', sans-serif !important;
        letter-spacing: 0.2px;
      }

      /* 상단 로비 바: 축약 재화 + 큼직한 버튼 겹침 0% */
      #lobby-top-bar { padding: 0 8px !important; gap: 5px !important; }
      .lobby-brand { font-size: 13.5px !important; white-space: nowrap !important; flex-shrink: 0 !important; }
      .lobby-currencies { gap: 4px !important; min-width: 0 !important; flex-shrink: 1 !important; }
      .lobby-currencies .hud-pill { font-size: 11px !important; padding: 2px 7px !important; }
      #btn-lobby-sound {
        background: linear-gradient(180deg, #b57a49 0%, #7d4c24 100%);
        color: #fff4b8; border: 2px solid #f0ca96;
        font-size: 13px !important; height: 28px !important; padding: 0 7px !important; flex-shrink: 0 !important;
      }
      #btn-lobby-sound.muted { opacity: 0.62; color: #e2cbb4; }
      #btn-lobby-img {
        font-size: 11px !important; height: 28px !important; padding: 0 7px !important; flex-shrink: 0 !important;
      }

      /* 아지 대장 히어로 카드 (따뜻한 오크 목재 + 황금 크림 액자) */
      .lobby-hero-box {
        display: flex; align-items: center; gap: 12px;
        background: linear-gradient(145deg, #8b542b 0%, #693c1e 60%, #522d15 100%);
        border: 2.5px solid #f2c46d; border-radius: 18px; padding: 12px;
        box-shadow: 0 4px 0 rgba(78, 41, 18, 0.45), 0 8px 18px rgba(74, 40, 16, 0.22), inset 0 2px 0 rgba(255, 244, 210, 0.3);
      }
      .lobby-aji-frame {
        width: 90px; height: 90px; border-radius: 16px;
        background: radial-gradient(circle at 50% 45%, #fff9ea 0%, #ebd09c 100%);
        border: 3px solid #ffd85c;
        box-shadow: inset 0 2px 6px rgba(138, 82, 34, 0.32), 0 3px 8px rgba(42, 18, 6, 0.4);
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0;
      }
      .lobby-aji-frame canvas { width: 96%; height: 96%; object-fit: contain; display: block; }

      /* 편성 대표 동물 액자 (크림 방석 프레임) */
      .team-sel-thumb {
        width: 88px; height: 88px; border-radius: 14px;
        background: radial-gradient(circle at 50% 48%, #fff9eb 0%, #e8ca94 100%);
        border: 3px solid #ffd85c;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0; position: relative;
        box-shadow: inset 0 2px 6px rgba(138, 82, 34, 0.28), 0 3px 8px rgba(42, 18, 6, 0.35);
      }
      .team-sel-thumb.locked { border-style: dashed; border-color: #c8ad8d; opacity: 0.78; }
      .team-sel-thumb canvas {
        width: 96% !important; height: 96% !important;
        max-width: 100% !important; max-height: 100% !important;
        object-fit: contain !important; display: block;
      }
      .team-sel-tier-tag {
        position: absolute; bottom: 2px; right: 3px; font-size: 10px;
        background: rgba(66, 34, 15, 0.9); color: #ffe47a; padding: 1px 5px; border-radius: 6px;
        pointer-events: none;
      }

      /* 편성 내부 서브탭 (목재 레일 + 꿀빛 활성 버튼) */
      .sub-tab-row {
        display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
        background: linear-gradient(180deg, #5c351c 0%, #462613 100%);
        padding: 5px; border-radius: 14px;
        border: 2px solid #dfa960;
        box-shadow: inset 0 2px 5px rgba(24, 10, 2, 0.45);
      }
      .sub-tab-btn {
        height: 38px; border-radius: 10px; border: 2px solid transparent;
        background: transparent; color: #f0d7b8; font-size: 13.5px;
        cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;
        position: relative;
      }
      .sub-tab-btn.active {
        background: linear-gradient(180deg, #ffda47 0%, #e59312 100%);
        border-color: #fff7c2; color: #451e03;
        box-shadow: 0 2.5px 0 #8a4305;
      }
      .promo-dot {
        display: inline-block; width: 8px; height: 8px; border-radius: 50%;
        background: #f43f5e; box-shadow: 0 0 6px #fb7185;
      }

      /* 3파츠 악세사리 장착 무대 (포근한 크림-목재 스튜디오) */
      .acc-stage-wrap {
        background: linear-gradient(180deg, #7d4c2c 0%, #59331c 100%);
        border: 2.5px solid #ecc07a;
        border-radius: 16px; padding: 12px 10px;
        display: flex; flex-direction: column; align-items: center; gap: 10px;
        box-shadow: 0 4px 0 rgba(78, 41, 18, 0.4);
      }
      .acc-diagram { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 9px; }
      .acc-mid-row { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; }
      .acc-center-frame {
        width: 120px; height: 120px; border-radius: 18px;
        background: radial-gradient(circle at 50% 45%, #fffaf0 0%, #ecd09c 100%);
        border: 3px solid #ffd85c;
        box-shadow: 0 0 18px rgba(255, 216, 92, 0.35), inset 0 2px 8px rgba(138, 82, 34, 0.3);
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; position: relative; flex-shrink: 0;
      }
      .acc-center-frame canvas {
        width: 98% !important; height: 98% !important;
        object-fit: contain !important; display: block;
      }
      .acc-center-name {
        position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%);
        background: rgba(66, 34, 15, 0.9); color: #fff4b8; font-size: 10.5px;
        padding: 1px 8px; border-radius: 99px; white-space: nowrap;
      }

      .acc-part-slot {
        width: 84px; height: 84px; border-radius: 14px;
        background: linear-gradient(180deg, #fff8e8 0%, #edd4a6 100%);
        border: 2.5px dashed #c48c4c;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 2px; cursor: pointer; position: relative; padding: 4px; text-align: center;
        transition: transform 0.12s, box-shadow 0.15s, border-color 0.15s; flex-shrink: 0;
        color: #4a2711;
      }
      .acc-part-slot:active { transform: scale(0.95); }
      .acc-part-slot.selected-part {
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.45), 0 0 12px rgba(56, 189, 248, 0.7);
        border-color: #0284c7 !important; border-style: solid !important;
      }
      .acc-part-slot.equipped { border-style: solid; }
      .acc-part-slot.rarity-common { border-color: #22c55e; background: linear-gradient(180deg, #f0fdf4, #bbf7d0); }
      .acc-part-slot.rarity-rare { border-color: #0ea5e9; background: linear-gradient(180deg, #f0f9ff, #bae6fd); }
      .acc-part-slot.rarity-epic { border-color: #a855f7; background: linear-gradient(180deg, #faf5ff, #e9d5ff); }
      .acc-part-slot.rarity-legendary {
        border-color: #f59e0b;
        background: linear-gradient(145deg, #fefce8 0%, #fde047 100%);
        box-shadow: 0 0 12px rgba(250, 204, 21, 0.55);
      }
      .acc-slot-icon { font-size: 26px; line-height: 1; }
      .acc-slot-img-wrap {
        width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .acc-slot-img-wrap canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .acc-slot-label { font-size: 10px; color: #4a2711; line-height: 1.1; white-space: nowrap; }
      .acc-slot-lv {
        position: absolute; bottom: 2px; right: 3px; font-size: 9.5px;
        background: rgba(66, 34, 15, 0.92); color: #ffe47a; padding: 0 4px; border-radius: 5px;
      }
      .acc-slot-promo-badge {
        position: absolute; top: -6px; right: -5px;
        background: linear-gradient(180deg, #ffe066, #d97706);
        color: #421f04; font-size: 9.5px; padding: 1px 5px; border-radius: 99px;
        border: 1.5px solid #fffbeb; box-shadow: 0 2px 5px rgba(0, 0, 0, 0.45); z-index: 3;
      }

      /* 보유 코스튬/악세사리 인벤토리 카드 (밝은 크림 양피지 카드!) */
      .cos-inv-list { display: flex; flex-direction: column; gap: 7px; }
      .cos-inv-card {
        background: linear-gradient(180deg, #fffaf0 0%, #f5e2bf 100%);
        border: 2px solid #d49f59;
        border-radius: 13px; padding: 8px 9px;
        display: flex; align-items: center; gap: 9px;
        color: #42200a;
        box-shadow: 0 2.5px 0 rgba(92, 52, 24, 0.35);
      }
      .cos-inv-card.rarity-common { border-color: #22c55e; }
      .cos-inv-card.rarity-rare { border-color: #0ea5e9; }
      .cos-inv-card.rarity-epic { border-color: #a855f7; background: linear-gradient(180deg, #fcf5ff 0%, #efe0ff 100%); }
      .cos-inv-card.rarity-legendary {
        border-color: #f59e0b;
        background: linear-gradient(135deg, #fffdf0 0%, #fef08a 100%);
      }
      .cos-inv-card.is-equipped { box-shadow: 0 0 0 2px #f59e0b, 0 3px 10px rgba(245, 158, 11, 0.35); }
      .cos-inv-icon {
        width: 52px; height: 52px; border-radius: 11px;
        background: radial-gradient(circle at 50% 45%, #ffffff, #ecd3a7);
        border: 2px solid #d8a662;
        display: flex; align-items: center; justify-content: center;
        font-size: 26px; flex-shrink: 0; overflow: hidden; padding: 2px;
      }
      .cos-inv-icon canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .cos-inv-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .cos-exp-track {
        width: 100%; height: 7px; background: rgba(74, 42, 20, 0.22);
        border-radius: 99px; overflow: hidden; border: 1px solid rgba(138, 82, 34, 0.35);
      }
      .cos-exp-fill { height: 100%; background: linear-gradient(90deg, #38bdf8, #22c55e); }
      .cos-exp-fill.max { background: linear-gradient(90deg, #f59e0b, #fde047); }
      .cos-inv-actions { display: flex; flex-direction: column; gap: 4px; flex-shrink: 0; align-items: flex-end; }
      .promo-btn {
        border-radius: 8px; border: 1.5px solid #fff5b8;
        background: linear-gradient(180deg, #ffd447, #d97706);
        color: #421f04; padding: 5px 8px; font-size: 11px; cursor: pointer;
        box-shadow: 0 2px 0 #8a4305; white-space: nowrap;
      }
      .promo-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }

      .set-summary-box {
        background: #fff7e6;
        border: 2px solid #dfa960;
        border-radius: 12px; padding: 8px 10px; font-size: 11.5px;
        color: #4a2711;
        display: flex; flex-direction: column; gap: 5px;
      }
      .set-tier-pills { display: flex; gap: 4px; flex-wrap: wrap; }
      .set-tier-pill {
        font-size: 10px; padding: 2px 7px; border-radius: 99px;
        background: #ecd7b2; color: #7a5230;
        border: 1px solid #d1ae77;
      }
      .set-tier-pill.on { background: #dcfce7; color: #166534; border-color: #4ade80; }

      /* 챕터 & 스테이지 선택 버튼 (크고 탱글한 크림-카라멜 버튼) */
      .ch-nav-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ch-arrow-btn {
        width: 38px; height: 38px; border-radius: 12px;
        border: 2px solid #fff0b8;
        background: linear-gradient(180deg, #b87b48 0%, #855027 100%);
        color: #fff8de; font-size: 16px; cursor: pointer;
        box-shadow: 0 3px 0 #4d2911;
      }
      .ch-arrow-btn:active:not(:disabled) { transform: translateY(2px); }
      .ch-arrow-btn:disabled { opacity: 0.38; cursor: not-allowed; }

      .stage-pill-btn {
        position: relative;
        background: linear-gradient(180deg, #fff8e8 0%, #edd4a6 100%);
        border: 2px solid #c9914e; border-radius: 12px;
        padding: 9px 4px; color: #4a2711; font-size: 13.5px; cursor: pointer;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        box-shadow: 0 3px 0 #8a5628;
        transition: transform 0.1s;
      }
      .stage-pill-btn:active { transform: translateY(2px); }
      .stage-pill-btn.boss {
        border-color: #fb7185;
        background: linear-gradient(180deg, #fff1f2 0%, #fecdd3 100%);
        color: #881337;
        box-shadow: 0 3px 0 #be123c;
      }
      .stage-pill-btn.selected {
        border-color: #fffbeb;
        background: linear-gradient(180deg, #ffe266 0%, #f59e0b 100%);
        box-shadow: 0 3px 0 #9a4a08, 0 0 12px rgba(255, 212, 59, 0.72);
        color: #421d04;
      }
      .stage-pill-btn.cleared::after { content: '✅'; position: absolute; top: 3px; right: 4px; font-size: 10px; }

      .stage-info-parchment {
        font-size: 12px; color: #4a2711;
        background: #fff8e8;
        border: 2px solid #dfad68;
        border-radius: 12px; padding: 9px 10px; line-height: 1.5;
      }

      /* 출전 7마리 미니 방석 슬롯 */
      .deck-strip { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; }
      .deck-mini-slot {
        aspect-ratio: 1 / 1;
        background: radial-gradient(circle at 50% 42%, #fffaf0 0%, #ecd2a2 100%);
        border: 2px solid #c88f4a; border-radius: 10px;
        display: flex; align-items: center; justify-content: center;
        position: relative; cursor: pointer; overflow: hidden;
        box-shadow: inset 0 2px 4px rgba(138, 82, 34, 0.25);
      }
      .deck-mini-slot.active {
        border-color: #0ea5e9;
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.5), 0 0 10px rgba(56, 189, 248, 0.7);
      }
      .deck-mini-slot canvas { width: 96%; height: 96%; object-fit: contain; display: block; }
      .deck-mini-lv {
        position: absolute; bottom: 1px; right: 2px; font-size: 9.5px;
        background: rgba(66, 34, 15, 0.9); color: #ffe47a; padding: 0 3px; border-radius: 4px;
      }
      .deck-mini-acc {
        position: absolute; top: 1px; left: 2px; font-size: 8.5px;
        background: #0284c7; color: #fff; padding: 0 3px; border-radius: 4px;
      }

      /* 로비 메인 하단 빠른 이동 & 수집 현황 카드 (빈 공간 해소!) */
      .quick-summary-grid {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px;
      }
      .quick-tile-btn {
        background: linear-gradient(180deg, #fff9ec 0%, #efd7aa 100%);
        border: 2px solid #d49d56; border-radius: 13px;
        padding: 10px 6px; color: #4a2711;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        cursor: pointer; text-align: center;
        box-shadow: 0 3px 0 #8a5628;
        transition: transform 0.1s;
      }
      .quick-tile-btn:active { transform: translateY(2px); }
      .quick-tile-ico { font-size: 22px; line-height: 1; }
      .quick-tile-title { font-size: 12px; color: #4a2711; }
      .quick-tile-sub { font-size: 10px; color: #8c5527; }

      /* 로스터 도감 카드 */
      .roster-card {
        background: linear-gradient(180deg, #fffaf0 0%, #f2ddb8 100%);
        border: 2px solid #cfa062;
        border-radius: 13px; padding: 7px 4px;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        cursor: pointer; position: relative; text-align: center;
        color: #4a2711;
        box-shadow: 0 2.5px 0 rgba(92, 52, 24, 0.35);
      }
      .roster-card.in-deck {
        border-color: #f59e0b;
        background: linear-gradient(180deg, #fffef2 0%, #fde68a 100%);
      }
      .roster-card.selected {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.5), 0 3px 10px rgba(2, 132, 199, 0.35);
      }
      .roster-card.locked { opacity: 0.55; filter: grayscale(0.7); }
      .roster-thumb { width: 58px; height: 58px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      .roster-thumb canvas { width: 100%; height: 100%; object-fit: contain; display: block; }

      .tag-chip {
        display: inline-block; font-size: 10px; padding: 1.5px 7px; border-radius: 99px;
        background: rgba(255, 246, 224, 0.2); color: #fff6df;
        border: 1px solid rgba(255, 240, 200, 0.35);
      }
      .tag-chip.gold {
        background: linear-gradient(180deg, #ffe46b, #f59e0b);
        color: #451e03; border: 1px solid #fffbeb;
      }

      .team-stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .team-stat-cell {
        background: #fff8e8; border: 1.5px solid #dba862;
        border-radius: 10px; padding: 6px 4px; text-align: center; font-size: 11px; color: #4a2711;
      }
      .team-evo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .team-evo-box {
        background: #fff8e8; border: 2px solid #d49e58;
        border-radius: 10px; padding: 6px 4px; text-align: center; font-size: 11px; color: #4a2711;
        cursor: pointer; transition: transform 0.1s, border-color 0.12s, background 0.12s;
        box-shadow: 0 2px 0 rgba(120, 68, 28, 0.35);
      }
      .team-evo-box.active-preview {
        border-color: #f59e0b; background: linear-gradient(180deg, #fffbeb 0%, #fde68a 100%);
        box-shadow: 0 2px 0 #b45309, 0 0 8px rgba(250, 204, 21, 0.5);
      }
      .team-skill-box {
        background: #fff8e8; border-left: 4px solid #0ea5e9;
        border-radius: 10px; padding: 8px 10px; font-size: 12px; color: #4a2711; line-height: 1.45;
      }

      /* 말랑한 3D 액션 버튼 */
      .mini-action-btn {
        border-radius: 9px; border: 1.5px solid #fff2bd;
        background: linear-gradient(180deg, #f59e0b, #c26a0a);
        color: #fff; padding: 6px 10px; font-size: 11.5px; cursor: pointer; white-space: nowrap;
        box-shadow: 0 2.5px 0 #7c3a04;
        text-shadow: 0 1px 1.5px rgba(0, 0, 0, 0.5);
      }
      .mini-action-btn:active:not(:disabled) { transform: translateY(1.5px) scale(0.97); }
      .mini-action-btn.blue {
        border-color: #bae6fd; background: linear-gradient(180deg, #38bdf8, #0284c7);
        box-shadow: 0 2.5px 0 #075985;
      }
      .mini-action-btn.green {
        border-color: #bbf7d0; background: linear-gradient(180deg, #4ade80, #16a34a);
        box-shadow: 0 2.5px 0 #166534;
      }
      .mini-action-btn.red {
        border-color: #fecaca; background: linear-gradient(180deg, #ff7676, #dc2626);
        box-shadow: 0 2.5px 0 #991b1b;
      }
      .mini-action-btn.purple {
        border-color: #e9d5ff; background: linear-gradient(180deg, #c084fc, #7e22ce);
        box-shadow: 0 2.5px 0 #581c87;
      }
      .mini-action-btn:disabled { opacity: 0.45; cursor: not-allowed; filter: grayscale(0.5); }

      /* 아지 강화 행 */
      .aji-up-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        background: #fff8e8; border: 1.5px solid #dba862;
        padding: 9px 10px; border-radius: 12px; color: #4a2711;
      }

      /* 강아지 앨범 카드 */
      .album-card {
        background: linear-gradient(180deg, #fffaf0 0%, #efd8af 100%);
        border: 2px solid #d49e58;
        border-radius: 12px; padding: 6px;
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        cursor: pointer; text-align: center;
        box-shadow: 0 2.5px 0 rgba(92, 52, 24, 0.35);
      }
      .album-card.locked { opacity: 0.65; }
      .album-thumb {
        width: 100%; aspect-ratio: 1 / 1; border-radius: 8px; background: #e3c694;
        display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 24px;
      }
      .album-thumb img { width: 100%; height: 100%; object-fit: cover; }

      #lobby-toast {
        position: absolute; top: 60px; left: 50%; transform: translateX(-50%) translateY(-10px);
        background: linear-gradient(180deg, #6b3d1e, #4a2812);
        border: 2px solid #ffe066; color: #fff6d6;
        padding: 8px 16px; border-radius: 999px; font-size: 13px; z-index: 95;
        opacity: 0; pointer-events: none; white-space: nowrap;
        box-shadow: 0 6px 20px rgba(34, 14, 4, 0.65);
        transition: opacity 0.2s, transform 0.22s;
      }
      #lobby-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. 공용 헬퍼 (토스트, 아지 미리보기, 테스트 재화, 22파츠 세트 요약)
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

  function formatGrantSubText(grantRes, rarity) {
    if (AJI.Shop && typeof AJI.Shop.formatGrantSubText === 'function') {
      return AJI.Shop.formatGrantSubText(grantRes, rarity);
    }
    const entry = grantRes.entry;
    if (grantRes.isNew) return '신규 획득! (Lv.1)';
    if (grantRes.levelsGained > 0) return `🎉 자동 Lv.${entry.level} UP!`;
    return `Lv.${entry.level}`;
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
        <div style="font-size:11px; color:#5c3518;">
          ${sum.activeSets.length
            ? `<strong style="color:#15803d;">발동 중:</strong> ${sum.activeSets.join(' / ')}`
            : (topProg ? `현재 착용: ${topProg} (동일 테마 4파츠부터 발동)` : '착용한 코스튬이 없습니다 (아지 1 + 출전 7×3 = 22파츠)')}
        </div>
        <div class="set-tier-pills">${tierPills}</div>
      </div>
    `;
  }

  /* ==========================================================================
     3. LOBBY 메인 컨트롤러
     ========================================================================== */
  const Lobby = {
    currentTab: 'stage',
    teamSubTab: 'info',      // 'info' | 'accessory'
    selectedDeckSlot: 0,
    selectedRosterId: 'bear',
    selectedPart: 'head',    // 'head' | 'face' | 'back'
    previewTier: 1,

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
      this.updateCurrencies();
      const box = document.getElementById('lobby-content');
      if (!box) return;
      box.innerHTML = '';

      if (this.currentTab === 'stage') this.renderStageTab(box);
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

    /* ------------------------------------------------------------------------
       TAB 1: ⚔️ 전투 (아지 대장 카드 + 챕터/스테이지 + 출전 7마리 + 빠른 이동 현황)
       ------------------------------------------------------------------------ */
    renderStageTab(box) {
      const d = AJI.Save.data;
      const ch = d.selectedChapter || 1;
      const st = d.selectedStage || 1;
      const chInfo = AJI.CHAPTERS[ch - 1];
      const stCfg = AJI.getStageConfig(ch, st);
      const outB = AJI.getOutgameBonuses();
      const cosSum = AJI.Costume.getEquippedSetSummary();
      const ownedAnimalCnt = Object.keys(d.ownedAnimals || {}).length;
      const albumCnt = Object.keys(d.unlockedAlbums || {}).length;
      const treasureCnt = Object.keys(d.ownedTreasures || {}).length;

      // 1) 아지 대장 히어로 카드
      const hero = document.createElement('div');
      hero.className = 'lobby-hero-box';
      const ajiFrame = document.createElement('div');
      ajiFrame.className = 'lobby-aji-frame';
      const ajiCv = createAjiPreviewCanvas(96);
      if (ajiCv) ajiFrame.appendChild(ajiCv);

      const eqAji = d.equippedAjiCostume;
      let cosLabel = '기본 왕실 망토';
      if (eqAji && eqAji.theme && eqAji.rarity) {
        const tInfo = AJI.Costume.getTheme(eqAji.theme);
        const rMeta = AJI.Costume.getRarityMeta(eqAji.rarity);
        const entry = d.ownedAjiCostumes[AJI.Costume.makeAjiKey(eqAji.theme, eqAji.rarity)];
        cosLabel = `${rMeta.icon}${rMeta.label} ${tInfo.name} Lv.${entry ? entry.level : 1}`;
      }

      const heroInfo = document.createElement('div');
      heroInfo.style.cssText = 'flex:1; min-width:0; display:flex; flex-direction:column; gap:4px;';
      heroInfo.innerHTML = `
        <div style="font-size:16px; color:#fff2a6; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span>👑 아지 대장 원정대</span>
          <span class="tag-chip gold">테스트</span>
        </div>
        <div style="font-size:12.5px; color:#fff7e6;">코스튬: <strong style="color:#93e5ff;">${cosLabel}</strong></div>
        <div style="font-size:12px; color:#ffefd2;">
          ⚔️ 공 +${Math.round(outB.allDmgPct * 100)}% · ⚡ 속 +${Math.round(outB.allSpdPct * 100)}% · ❤️ ${100 + outB.ajiMaxHpBonus}
        </div>
        <div style="font-size:11.5px; color:#bbf7d0;">
          👗 22파츠 장착 ${cosSum.totalEquipped}/22 ${cosSum.activeSets.length ? `· ${cosSum.activeSets[0]}` : ''}
        </div>
      `;
      hero.appendChild(ajiFrame);
      hero.appendChild(heroInfo);
      box.appendChild(hero);

      // 2) 챕터 & 스테이지 선택 카드
      const card = document.createElement('div');
      card.className = 'lobby-card';
      card.innerHTML = `
        <div class="ch-nav-row">
          <button class="ch-arrow-btn" id="btn-ch-prev" ${ch <= 1 ? 'disabled' : ''}>◀</button>
          <div style="text-align:center;">
            <div style="font-size:17px; color:#fff2a6;">Ch.${ch} ${chInfo.title}</div>
            <div style="font-size:12px; color:#fecdd3; margin-top:1px;">👹 보스: ${chInfo.bossName}</div>
          </div>
          <button class="ch-arrow-btn" id="btn-ch-next" ${ch >= 10 ? 'disabled' : ''}>▶</button>
        </div>
        <div class="lobby-grid-4" id="stage-grid-box"></div>
        <div class="stage-info-parchment">
          <div style="font-size:13px;">
            <strong>📍 ${stCfg.stageCode} 스테이지</strong>
            ${stCfg.isBoss
              ? `<span style="color:#be123c;"> (👹 중앙 보스 · 📸 앨범 #${stCfg.albumPhotoNum})</span>`
              : '<span style="color:#7c4a1d;"> (일반 30웨이브)</span>'}
          </div>
          <div style="margin-top:2px; color:#6b3e1b;">
            🔒 잠금 ${stCfg.lockedIndices.length}칸 · 💰 시작 ${stCfg.startGold + outB.startGoldBonus}G · 보상 🪙${stCfg.clearAjiCoin}
          </div>
        </div>
        <button class="lobby-btn-big" id="btn-start-expedition">🚀 ${stCfg.stageCode} 원정 출격하기!</button>
      `;
      box.appendChild(card);

      const gridBox = card.querySelector('#stage-grid-box');
      for (let s = 1; s <= 8; s++) {
        const isBoss = s === 4 || s === 8;
        const code = `${ch}-${s}`;
        const btn = document.createElement('button');
        btn.className = 'stage-pill-btn'
          + (isBoss ? ' boss' : '')
          + (s === st ? ' selected' : '')
          + (d.clearedStages[code] ? ' cleared' : '');
        btn.innerHTML = `
          <span>${code}</span>
          <span style="font-size:10px; opacity:0.86;">${s === 8 ? '최종보스' : (s === 4 ? '중간보스' : '일반')}</span>
        `;
        btn.onclick = () => {
          playSfx('click');
          d.selectedStage = s;
          AJI.Save.save();
          this.renderTab();
        };
        gridBox.appendChild(btn);
      }

      card.querySelector('#btn-ch-prev').onclick = () => {
        if (d.selectedChapter > 1) {
          playSfx('click');
          d.selectedChapter--; d.selectedStage = 1;
          AJI.Save.save(); this.renderTab();
        }
      };
      card.querySelector('#btn-ch-next').onclick = () => {
        if (d.selectedChapter < 10) {
          playSfx('click');
          d.selectedChapter++; d.selectedStage = 1;
          AJI.Save.save(); this.renderTab();
        }
      };
      card.querySelector('#btn-start-expedition').onclick = () => {
        this.launchStage(d.selectedChapter, d.selectedStage);
      };

      // 3) 현재 출전 원정대 7마리 카드
      const deckCard = document.createElement('div');
      deckCard.className = 'lobby-card';
      deckCard.innerHTML = `
        <div class="lobby-card-title">
          <span>🐾 현재 출전 원정대 (7마리)</span>
          <button class="mini-action-btn blue" id="btn-go-team">편성 · 악세사리</button>
        </div>
        <div class="deck-strip" id="stage-deck-preview"></div>
      `;
      const strip = deckCard.querySelector('#stage-deck-preview');
      d.deck.forEach(aid => {
        const slot = document.createElement('div');
        slot.className = 'deck-mini-slot';
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 64, true));
        const lv = d.ownedAnimals[aid]?.level || 1;
        const eqCnt = ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(aid, p)).length;
        if (eqCnt > 0) {
          const accTag = document.createElement('span');
          accTag.className = 'deck-mini-acc';
          accTag.textContent = `${eqCnt}/3`;
          slot.appendChild(accTag);
        }
        const tag = document.createElement('span');
        tag.className = 'deck-mini-lv';
        tag.textContent = `Lv.${lv}`;
        slot.appendChild(tag);
        slot.onclick = () => { playSfx('click'); this.open('team'); };
        strip.appendChild(slot);
      });
      deckCard.querySelector('#btn-go-team').onclick = () => { playSfx('click'); this.open('team'); };
      box.appendChild(deckCard);

      // 4) 원정대 수집 현황 & 빠른 이동 (하단 빈 공간 해소!)
      const quickCard = document.createElement('div');
      quickCard.className = 'lobby-card';
      quickCard.innerHTML = `
        <div class="lobby-card-title">
          <span>🏡 아지왕국 바로가기</span>
          <span class="tag-chip">동료 ${ownedAnimalCnt}/15 · 유물 ${treasureCnt}/${AJI.TREASURES.length}</span>
        </div>
        <div class="quick-summary-grid">
          <button class="quick-tile-btn" id="btn-quick-aji">
            <span class="quick-tile-ico">👑</span>
            <span class="quick-tile-title">아지 강화</span>
            <span class="quick-tile-sub">HP Lv.${d.ajiHpLv || 1}</span>
          </button>
          <button class="quick-tile-btn" id="btn-quick-shop">
            <span class="quick-tile-ico">🎁</span>
            <span class="quick-tile-title">동료·장비 뽑기</span>
            <span class="quick-tile-sub">🎟️ 스탬프 ${d.stamp || 0}</span>
          </button>
          <button class="quick-tile-btn" id="btn-quick-album">
            <span class="quick-tile-ico">📸</span>
            <span class="quick-tile-title">강아지 앨범</span>
            <span class="quick-tile-sub">${albumCnt} / 20장 수집</span>
          </button>
        </div>
      `;
      quickCard.querySelector('#btn-quick-aji').onclick = () => { playSfx('click'); this.open('aji'); };
      quickCard.querySelector('#btn-quick-shop').onclick = () => { playSfx('click'); this.open('shop'); };
      quickCard.querySelector('#btn-quick-album').onclick = () => { playSfx('click'); this.open('album'); };
      box.appendChild(quickCard);
    },

    /* ------------------------------------------------------------------------
       TAB 2: 🐾 편성 ([📋 정보 & 편성] + [👗 악세사리])
       ------------------------------------------------------------------------ */
    renderTeamTab(box) {
      const d = AJI.Save.data;

      const deckCard = document.createElement('div');
      deckCard.className = 'lobby-card';
      deckCard.innerHTML = `
        <div class="lobby-card-title">
          <span>🐾 출전팀 7마리 (동물 선택)</span>
          <span class="tag-chip gold">${this.selectedDeckSlot + 1}번 칸 선택중</span>
        </div>
        <div class="deck-strip" id="team-deck-slots"></div>
      `;
      const slotsEl = deckCard.querySelector('#team-deck-slots');
      d.deck.forEach((aid, idx) => {
        const slot = document.createElement('div');
        slot.className = 'deck-mini-slot' + (idx === this.selectedDeckSlot ? ' active' : '');
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 64, true));
        const lv = d.ownedAnimals[aid]?.level || 1;
        const eqCnt = ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(aid, p)).length;
        if (eqCnt > 0) {
          const accTag = document.createElement('span');
          accTag.className = 'deck-mini-acc';
          accTag.textContent = `${eqCnt}/3`;
          slot.appendChild(accTag);
        }
        const tag = document.createElement('span');
        tag.className = 'deck-mini-lv';
        tag.textContent = `Lv.${lv}`;
        slot.appendChild(tag);
        slot.onclick = () => {
          playSfx('click');
          this.selectedDeckSlot = idx;
          if (this.selectedRosterId !== aid) this.previewTier = 1;
          this.selectedRosterId = aid;
          this.renderTab();
        };
        slotsEl.appendChild(slot);
      });
      box.appendChild(deckCard);

      const anyPromo = AJI.Costume.canAnyAnimalPartPromote(this.selectedRosterId);
      const subBar = document.createElement('div');
      subBar.className = 'sub-tab-row';
      subBar.innerHTML = `
        <button class="sub-tab-btn${this.teamSubTab === 'info' ? ' active' : ''}" id="subtab-info">📋 정보 &amp; 편성</button>
        <button class="sub-tab-btn${this.teamSubTab === 'accessory' ? ' active' : ''}" id="subtab-acc">
          👗 악세사리 ${anyPromo ? '<span class="promo-dot" title="상위 승급 가능!"></span>' : ''}
        </button>
      `;
      subBar.querySelector('#subtab-info').onclick = () => { playSfx('click'); this.teamSubTab = 'info'; this.renderTab(); };
      subBar.querySelector('#subtab-acc').onclick = () => { playSfx('click'); this.teamSubTab = 'accessory'; this.renderTab(); };
      box.appendChild(subBar);

      if (this.teamSubTab === 'accessory') {
        this.renderAnimalAccessorySubTab(box);
      } else {
        this.renderAnimalInfoSubTab(box);
      }
    },

    renderAnimalInfoSubTab(box) {
      const d = AJI.Save.data;
      const aid = this.selectedRosterId;
      const def = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
      const own = d.ownedAnimals[aid];
      const inDeckIdx = d.deck.indexOf(aid);
      const cardLv = own ? own.level : 1;
      const cardBonus = (cardLv - 1) * 2;
      const elemClass = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
      const rngStr = def.range[0] === def.range[2] ? `${def.range[0]}칸` : `${def.range[0]}~${def.range[2]}칸`;
      const pTier = this.previewTier || 1;

      const detailCard = document.createElement('div');
      detailCard.className = 'lobby-card';

      const evoHtml = `
        <div class="team-stat-grid">
          <div class="team-stat-cell">
            <div style="color:#8c5527; font-size:10px;">공격 속도</div>
            <div style="color:#0369a1; font-size:13px;">⚡ ${def.spd.toFixed(1)}/초</div>
          </div>
          <div class="team-stat-cell">
            <div style="color:#8c5527; font-size:10px;">공격 사거리</div>
            <div style="color:#15803d; font-size:13px;">🎯 ${rngStr}</div>
          </div>
          <div class="team-stat-cell">
            <div style="color:#8c5527; font-size:10px;">카드 보너스</div>
            <div style="color:#b45309; font-size:13px;">+${cardBonus} 공</div>
          </div>
        </div>
        <div class="team-evo-grid">
          ${[0, 1, 2].map(idx => {
            const dmgVal = def.dmg[idx] > 0 ? `${def.dmg[idx] + cardBonus}` : '오라/지원';
            const activeCls = pTier === idx + 1 ? ' active-preview' : '';
            return `
              <div class="team-evo-box${activeCls}" data-tier="${idx + 1}" title="탭하여 ${idx + 1}단계 외형 미리보기">
                <div style="font-size:10px; color:#8c5527;">${idx + 1}단 (${idx === 0 ? 'Lv.1~4' : (idx === 1 ? 'Lv.5~7' : 'Lv.8~10')})</div>
                <div style="color:#4a2711; font-size:12px; margin:2px 0;">${def.names[idx]}</div>
                <div style="font-size:10.5px; color:#b45309;">⚔️ ${dmgVal}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="team-skill-box">
          <strong style="color:#0369a1;">✨ 고유 스킬:</strong> ${def.desc}
        </div>
      `;

      if (own) {
        const needCards = AJI.getAnimalCardLevelUpNeed(own.level);
        const coinCost = AJI.getAnimalCardLevelUpCost(own.level);
        const canUp = own.cards >= needCards && d.ajiCoin >= coinCost;

        const equippedSummary = AJI.COSTUME_PARTS.map(p => {
          const eq = AJI.Costume.getEquippedAnimalPart(aid, p.id);
          return eq
            ? `${p.icon}${eq.rarityIcon}${eq.themeName}(Lv.${eq.level})`
            : `${p.icon}없음`;
        }).join(' · ');

        detailCard.innerHTML = `
          <div style="display:flex; gap:11px; align-items:center;">
            <div id="team-sel-thumb" class="team-sel-thumb">
              <span class="team-sel-tier-tag">${pTier}단</span>
            </div>
            <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span style="font-size:17px; color:#fff2a6;">${def.names[pTier - 1]}</span>
                <span style="font-size:12.5px; color:#93e5ff;">카드 Lv.${own.level}</span>
                <span class="elem-badge ${elemClass}" style="font-size:10px;">${def.elementKo}</span>
              </div>
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <button class="mini-action-btn green" id="btn-card-up" ${canUp ? '' : 'disabled'}>
                  ⬆️ 레벨업 (${own.cards}/${needCards}장 · 🪙${coinCost})
                </button>
                ${inDeckIdx < 0
                  ? `<button class="mini-action-btn blue" id="btn-put-deck">✅ ${this.selectedDeckSlot + 1}번 편성</button>`
                  : `<span class="tag-chip gold">출전중 (${inDeckIdx + 1}번)</span>`}
              </div>
            </div>
          </div>
          ${evoHtml}
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; background:#fff8e8; border:1.5px solid #dba862; border-radius:11px; padding:7px 9px; color:#4a2711;">
            <div style="font-size:11px; line-height:1.35;">
              <strong style="color:#9a4a08;">👗 착용 파츠:</strong> ${equippedSummary}
            </div>
            <button class="mini-action-btn purple" id="btn-open-acc-quick">악세사리 ▸</button>
          </div>
          ${buildSetSummaryHTML()}
        `;

        const thumbEl = detailCard.querySelector('#team-sel-thumb');
        thumbEl.insertBefore(AJI.Sprites.createSymbolCanvas(aid, pTier, 92, true), thumbEl.firstChild);

        detailCard.querySelector('#btn-card-up').onclick = () => {
          if (own.cards < needCards || d.ajiCoin < coinCost) return;
          own.cards -= needCards;
          d.ajiCoin -= coinCost;
          own.level++;
          AJI.Save.save();
          playSfx('upgrade');
          showToast(`⬆️ ${def.name} 카드 Lv.${own.level} 달성!`);
          this.renderTab();
        };

        const putBtn = detailCard.querySelector('#btn-put-deck');
        if (putBtn) {
          putBtn.onclick = () => {
            d.deck[this.selectedDeckSlot] = aid;
            AJI.Save.save();
            playSfx('click');
            showToast(`✅ ${def.name}을(를) ${this.selectedDeckSlot + 1}번 칸에 편성했습니다.`);
            this.renderTab();
          };
        }

        detailCard.querySelector('#btn-open-acc-quick').onclick = () => {
          playSfx('click');
          this.teamSubTab = 'accessory';
          this.renderTab();
        };
      } else {
        detailCard.innerHTML = `
          <div style="display:flex; gap:11px; align-items:center;">
            <div id="team-sel-thumb" class="team-sel-thumb locked">
              <span class="team-sel-tier-tag">${pTier}단</span>
            </div>
            <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span style="font-size:16px; color:#f3dcc0;">🔒 ${def.names[pTier - 1]} (미보유)</span>
                <span class="elem-badge ${elemClass}" style="font-size:10px;">${def.elementKo}</span>
              </div>
              <button class="mini-action-btn" id="btn-go-shop-animal" style="align-self:flex-start;">🎁 상점 동물 뽑기로 해금</button>
            </div>
          </div>
          ${evoHtml}
        `;
        const thumbEl = detailCard.querySelector('#team-sel-thumb');
        thumbEl.insertBefore(AJI.Sprites.createSymbolCanvas(aid, pTier, 92, false), thumbEl.firstChild);
        detailCard.querySelector('#btn-go-shop-animal').onclick = () => { playSfx('click'); this.open('shop'); };
      }

      detailCard.querySelectorAll('.team-evo-box').forEach(el => {
        el.addEventListener('click', () => {
          playSfx('click');
          this.previewTier = parseInt(el.dataset.tier, 10) || 1;
          this.renderTab();
        });
      });
      box.appendChild(detailCard);

      const rosterCard = document.createElement('div');
      rosterCard.className = 'lobby-card';
      const ownedCount = Object.keys(d.ownedAnimals).length;
      rosterCard.innerHTML = `
        <div class="lobby-card-title">
          <span>📋 전체 동물 로스터 (${ownedCount}/15 보유)</span>
        </div>
        <div class="lobby-grid-3" id="roster-grid"></div>
      `;
      const rg = rosterCard.querySelector('#roster-grid');
      AJI.ANIMAL_IDS.forEach(id => {
        const aDef = AJI.ANIMALS[id];
        const aOwn = d.ownedAnimals[id];
        const isDeck = d.deck.includes(id);
        const promoReady = aOwn && AJI.Costume.canAnyAnimalPartPromote(id);
        const cardEl = document.createElement('div');
        cardEl.className = 'roster-card'
          + (isDeck ? ' in-deck' : '')
          + (id === this.selectedRosterId ? ' selected' : '')
          + (!aOwn ? ' locked' : '');

        if (promoReady) {
          const badge = document.createElement('span');
          badge.className = 'acc-slot-promo-badge';
          badge.textContent = '⬆️승급';
          cardEl.appendChild(badge);
        }

        const th = document.createElement('div');
        th.className = 'roster-thumb';
        th.appendChild(AJI.Sprites.createSymbolCanvas(id, 1, 64, true));
        cardEl.appendChild(th);

        const eqCnt = aOwn ? ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(id, p)).length : 0;
        const meta = document.createElement('div');
        meta.style.fontSize = '12.5px';
        meta.innerHTML = `
          <div>${aDef.name} ${isDeck ? '<span style="color:#d97706;">★</span>' : ''}</div>
          <div style="font-size:10.5px; color:${aOwn ? '#0369a1' : '#7a5230'};">
            ${aOwn ? `Lv.${aOwn.level} · 👗${eqCnt}/3` : '🔒 미보유'}
          </div>
        `;
        cardEl.appendChild(meta);
        cardEl.onclick = () => {
          playSfx('click');
          if (this.selectedRosterId !== id) this.previewTier = 1;
          this.selectedRosterId = id;
          this.renderTab();
        };
        rg.appendChild(cardEl);
      });
      box.appendChild(rosterCard);
    },

    renderAnimalAccessorySubTab(box) {
      const d = AJI.Save.data;
      const aid = this.selectedRosterId;
      const def = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
      const own = d.ownedAnimals[aid];

      if (!own) {
        const lockCard = document.createElement('div');
        lockCard.className = 'lobby-card';
        lockCard.innerHTML = `
          <div style="text-align:center; padding:20px 10px; display:flex; flex-direction:column; gap:10px; align-items:center;">
            <div style="font-size:15px; color:#fff2a6;">🔒 ${def.name}은(는) 아직 미보유 동물입니다.</div>
            <div style="font-size:12px; color:#ffefd2;">상점에서 동물을 먼저 해금하거나 위 출전팀에서 보유 동물을 선택해 주세요!</div>
            <button class="mini-action-btn" id="btn-acc-go-shop">🎁 상점 이동</button>
          </div>
        `;
        lockCard.querySelector('#btn-acc-go-shop').onclick = () => { playSfx('click'); this.open('shop'); };
        box.appendChild(lockCard);
        return;
      }

      const buildPartSlotEl = (partId) => {
        const pMeta = AJI.Costume.getPart(partId);
        const eq = AJI.Costume.getEquippedAnimalPart(aid, partId);
        const promoReady = AJI.Costume.canPartPromote(aid, partId);
        const isSel = this.selectedPart === partId;

        const el = document.createElement('div');
        el.className = 'acc-part-slot'
          + (isSel ? ' selected-part' : '')
          + (eq ? ` equipped rarity-${eq.rarity}` : '');

        if (promoReady) {
          const b = document.createElement('span');
          b.className = 'acc-slot-promo-badge';
          b.textContent = '⬆️승급';
          el.appendChild(b);
        }

        if (eq) {
          const partCv = AJI.Sprites?.createPartPreviewCanvas
            ? AJI.Sprites.createPartPreviewCanvas(aid, eq.theme, partId, 56)
            : null;
          if (partCv) {
            const imgWrap = document.createElement('div');
            imgWrap.className = 'acc-slot-img-wrap';
            imgWrap.appendChild(partCv);
            el.appendChild(imgWrap);
          } else {
            const ico = document.createElement('div');
            ico.className = 'acc-slot-icon';
            ico.textContent = eq.themeIcon;
            el.appendChild(ico);
          }

          const lbl = document.createElement('div');
          lbl.className = 'acc-slot-label';
          lbl.textContent = `${eq.themeName} ${pMeta.shortName}`;
          el.appendChild(lbl);

          const lvEl = document.createElement('span');
          lvEl.className = 'acc-slot-lv';
          lvEl.textContent = `Lv.${eq.level}`;
          el.appendChild(lvEl);
        } else {
          el.innerHTML += `
            <div class="acc-slot-icon" style="opacity:0.55;">${pMeta.icon}</div>
            <div class="acc-slot-label">${pMeta.name}</div>
            <div style="font-size:9.5px; color:#8c5527;">+ 비어있음</div>
          `;
        }

        el.onclick = () => {
          playSfx('click');
          this.selectedPart = partId;
          this.renderTab();
        };
        return el;
      };

      const stage = document.createElement('div');
      stage.className = 'acc-stage-wrap';

      const diagram = document.createElement('div');
      diagram.className = 'acc-diagram';
      diagram.appendChild(buildPartSlotEl('head'));

      const midRow = document.createElement('div');
      midRow.className = 'acc-mid-row';
      midRow.appendChild(buildPartSlotEl('face'));

      const centerFrame = document.createElement('div');
      centerFrame.className = 'acc-center-frame';
      centerFrame.appendChild(AJI.Sprites.createSymbolCanvas(aid, this.previewTier || 1, 128, true));
      const cName = document.createElement('span');
      cName.className = 'acc-center-name';
      cName.textContent = `${def.name} (Lv.${own.level})`;
      centerFrame.appendChild(cName);
      midRow.appendChild(centerFrame);

      midRow.appendChild(buildPartSlotEl('back'));
      diagram.appendChild(midRow);
      stage.appendChild(diagram);

      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:11.5px; color:#fff2b2; text-align:center;';
      hint.textContent = '위(머리) · 왼쪽(얼굴) · 오른쪽(등) 칸을 눌러 장착/승급하세요!';
      stage.appendChild(hint);
      box.appendChild(stage);

      const curPartMeta = AJI.Costume.getPart(this.selectedPart);
      const ownedList = AJI.Costume.getOwnedAnimalParts(aid, this.selectedPart);
      const curEq = AJI.Costume.getEquippedAnimalPart(aid, this.selectedPart);

      const invCard = document.createElement('div');
      invCard.className = 'lobby-card';
      invCard.innerHTML = `
        <div class="lobby-card-title">
          <span>${curPartMeta.icon} ${def.name} · ${curPartMeta.name} (${ownedList.length}종)</span>
          ${curEq ? '<button class="mini-action-btn red" id="btn-unequip-part">착용 해제</button>' : '<span class="tag-chip">' + curPartMeta.desc + '</span>'}
        </div>
      `;
      const unBtn = invCard.querySelector('#btn-unequip-part');
      if (unBtn) {
        unBtn.onclick = () => {
          playSfx('click');
          AJI.Costume.equipAnimalPart(aid, this.selectedPart, null, null);
          showToast(`${def.name}의 ${curPartMeta.name}을(를) 해제했습니다.`);
          this.renderTab();
        };
      }

      if (ownedList.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center; padding:16px 8px; font-size:12.5px; color:#ffefd2; display:flex; flex-direction:column; gap:8px; align-items:center;';
        empty.innerHTML = `
          <div>아직 보유한 <strong>${def.name} ${curPartMeta.name}</strong>이(가) 없습니다.</div>
          <button class="mini-action-btn" id="btn-acc-empty-shop">🎁 상점 [동물 악세사리 뽑기] 가기</button>
        `;
        empty.querySelector('#btn-acc-empty-shop').onclick = () => { playSfx('click'); this.open('shop'); };
        invCard.appendChild(empty);
      } else {
        const listEl = document.createElement('div');
        listEl.className = 'cos-inv-list';

        ownedList.forEach(item => {
          const isMax = item.level >= 10;
          const pct = isMax ? 100 : Math.min(100, Math.round((item.exp / item.expNeed) * 100));
          const expLabel = isMax
            ? (item.extra > 0 ? `Lv.10 MAX (여분 +${item.extra})` : 'Lv.10 MAX')
            : `Lv.${item.level} (${item.exp}/${item.expNeed})`;

          const row = document.createElement('div');
          row.className = `cos-inv-card rarity-${item.rarity}` + (item.isEquipped ? ' is-equipped' : '');

          const iconWrap = document.createElement('div');
          iconWrap.className = 'cos-inv-icon';
          const partCv = AJI.Sprites?.createPartPreviewCanvas
            ? AJI.Sprites.createPartPreviewCanvas(aid, item.theme, item.part, 58)
            : null;
          if (partCv) iconWrap.appendChild(partCv);
          else iconWrap.textContent = item.themeIcon;

          const bodyDiv = document.createElement('div');
          bodyDiv.className = 'cos-inv-body';
          bodyDiv.innerHTML = `
            <div style="font-size:13px; color:#42200a; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#9a4a08;">${item.themeName} ${curPartMeta.shortName}</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:11.5px; color:#15803d;">
              공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#6b4423;">${expLabel}</span>
            </div>
            <div class="cos-exp-track">
              <div class="cos-exp-fill${isMax ? ' max' : ''}" style="width:${pct}%"></div>
            </div>
          `;

          const actBox = document.createElement('div');
          actBox.className = 'cos-inv-actions';

          const eqBtn = document.createElement('button');
          eqBtn.className = item.isEquipped ? 'mini-action-btn red' : 'mini-action-btn blue';
          eqBtn.textContent = item.isEquipped ? '해제' : '장착';
          eqBtn.onclick = () => {
            playSfx('click');
            if (item.isEquipped) AJI.Costume.equipAnimalPart(aid, item.part, null, null);
            else AJI.Costume.equipAnimalPart(aid, item.part, item.theme, item.rarity);
            this.renderTab();
          };
          actBox.appendChild(eqBtn);

          if (item.canPromote) {
            const nextMeta = AJI.Costume.getRarityMeta(item.nextRarity);
            const pBtn = document.createElement('button');
            pBtn.className = 'promo-btn';
            pBtn.disabled = (d.ajiCoin || 0) < item.promoteCost;
            pBtn.textContent = `⬆️ ${nextMeta.label} 승급 · 🪙${item.promoteCost.toLocaleString()}`;
            pBtn.onclick = () => {
              const res = AJI.Costume.promoteAnimalCostume(aid, item.part, item.theme, item.rarity);
              if (!res.ok) { playSfx('error'); showToast(res.reason); return; }
              this.updateCurrencies();
              if (AJI.GachaPopup?.show) {
                AJI.GachaPopup.show({
                  title: '✨ 상위 등급 확정 승급 성공!',
                  sub: `${item.rarityLabel} Lv.10 → ${nextMeta.label}`,
                  chestIcon: '⬆️',
                  fastIntro: true,
                  introLabel: `${nextMeta.icon} ${nextMeta.label} 등급으로 승급 중...`,
                  results: [{
                    kind: 'animalPart',
                    animalId: aid,
                    themeId: item.theme,
                    partId: item.part,
                    partIcon: curPartMeta.icon,
                    rarity: res.nextRarity,
                    isNew: res.grantRes.isNew,
                    lvUp: res.grantRes.levelsGained > 0,
                    pityHit: true,
                    pityText: '확정 승급!',
                    title: `${def.name} ${item.themeName} ${curPartMeta.shortName}`,
                    sub: formatGrantSubText(res.grantRes, res.nextRarity)
                  }]
                });
              } else {
                playSfx('upgrade');
                this.renderTab();
              }
            };
            actBox.appendChild(pBtn);
          }

          row.appendChild(iconWrap);
          row.appendChild(bodyDiv);
          row.appendChild(actBox);
          listEl.appendChild(row);
        });

        invCard.appendChild(listEl);
      }
      box.appendChild(invCard);

      const setWrap = document.createElement('div');
      setWrap.innerHTML = buildSetSummaryHTML();
      box.appendChild(setWrap.firstElementChild);
    },

    /* ------------------------------------------------------------------------
       TAB 3: 👑 아지 (본체 영구 강화 + 전신 코스튬 옷장)
       ------------------------------------------------------------------------ */
    renderAjiTab(box) {
      const d = AJI.Save.data;
      const outB = AJI.getOutgameBonuses();
      const eq = d.equippedAjiCostume;

      const hero = document.createElement('div');
      hero.className = 'lobby-hero-box';
      const frame = document.createElement('div');
      frame.className = 'lobby-aji-frame';
      frame.style.width = '102px';
      frame.style.height = '102px';
      const ajiCv = createAjiPreviewCanvas(110);
      if (ajiCv) frame.appendChild(ajiCv);

      let eqStr = '👑 기본 왕실 망토';
      if (eq && eq.theme && eq.rarity) {
        const tInfo = AJI.Costume.getTheme(eq.theme);
        const rMeta = AJI.Costume.getRarityMeta(eq.rarity);
        const ent = d.ownedAjiCostumes[AJI.Costume.makeAjiKey(eq.theme, eq.rarity)];
        eqStr = `${rMeta.icon}${rMeta.label} ${tInfo.name} Lv.${ent ? ent.level : 1}`;
      }

      const info = document.createElement('div');
      info.style.cssText = 'flex:1; display:flex; flex-direction:column; gap:5px;';
      info.innerHTML = `
        <div style="font-size:17px; color:#fff2a6;">👑 강아지 대장 아지</div>
        <div style="font-size:12.5px; color:#93e5ff;">착용: ${eqStr}</div>
        <div style="font-size:12px; color:#fff7e6;">
          ❤️ 체력 <strong style="color:#ff9ec2;">${100 + outB.ajiMaxHpBonus}</strong> · 🐾 젤리 <strong style="color:#ffe066;">+${outB.ajiDmgBonus}</strong>
        </div>
        <div style="font-size:12px; color:#bbf7d0;">🔥 버프 효율 <strong>+${Math.round(outB.ajiBuffBonus * 100)}%</strong></div>
      `;
      hero.appendChild(frame);
      hero.appendChild(info);
      box.appendChild(hero);

      const upCard = document.createElement('div');
      upCard.className = 'lobby-card';
      upCard.innerHTML = `<div class="lobby-card-title"><span>⚡ 아지 본체 영구 강화 (아지코인)</span></div>`;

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
            <div style="font-size:13.5px; color:#4a2711;">${sp.label} <strong style="color:#b45309;">Lv.${lv}</strong></div>
            <div style="font-size:11.5px; color:#7c4a1d;">${sp.valStr}</div>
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
          ${eq ? '<button class="mini-action-btn red" id="btn-aji-default">기본 복장</button>' : '<span class="tag-chip gold">세트 1파츠</span>'}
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
        empty.style.cssText = 'text-align:center; padding:16px 8px; font-size:12.5px; color:#ffefd2; display:flex; flex-direction:column; gap:8px; align-items:center;';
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
          const expLabel = isMax
            ? (item.extra > 0 ? `Lv.10 MAX (여분 +${item.extra})` : 'Lv.10 MAX')
            : `Lv.${item.level} (${item.exp}/${item.expNeed})`;

          const row = document.createElement('div');
          row.className = `cos-inv-card rarity-${item.rarity}` + (item.isEquipped ? ' is-equipped' : '');

          const iconWrap = document.createElement('div');
          iconWrap.className = 'cos-inv-icon';
          const prevCv = createAjiPreviewCanvas(58, item.theme);
          if (prevCv) iconWrap.appendChild(prevCv);
          else iconWrap.textContent = item.themeIcon;

          const bodyDiv = document.createElement('div');
          bodyDiv.className = 'cos-inv-body';
          bodyDiv.innerHTML = `
            <div style="font-size:13px; color:#42200a; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#9a4a08;">${item.themeName} 아지</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:11.5px; color:#15803d;">
              전체 공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#6b4423;">${expLabel}</span>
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
            pBtn.textContent = `⬆️ ${nextMeta.label} 승급 · 🪙${item.promoteCost.toLocaleString()}`;
            pBtn.onclick = () => {
              const res = AJI.Costume.promoteAjiCostume(item.theme, item.rarity);
              if (!res.ok) { playSfx('error'); showToast(res.reason); return; }
              this.updateCurrencies();
              if (AJI.GachaPopup?.show) {
                AJI.GachaPopup.show({
                  title: '👑 아지 코스튬 확정 승급!',
                  sub: `${item.rarityLabel} Lv.10 → ${nextMeta.label}`,
                  chestIcon: '👑',
                  fastIntro: true,
                  introLabel: `${nextMeta.icon} ${nextMeta.label} 등급으로 승급 중...`,
                  results: [{
                    kind: 'ajiCostume',
                    themeId: item.theme,
                    themeIcon: item.themeIcon,
                    rarity: res.nextRarity,
                    isNew: res.grantRes.isNew,
                    lvUp: res.grantRes.levelsGained > 0,
                    pityHit: true,
                    pityText: '확정 승급!',
                    title: `${item.themeName} 아지`,
                    sub: formatGrantSubText(res.grantRes, res.nextRarity)
                  }]
                });
              } else {
                playSfx('upgrade');
                this.renderTab();
              }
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

    /* ------------------------------------------------------------------------
       TAB 4: 📸 강아지 앨범 (20장 컬렉션 + 확대 뷰어)
       ------------------------------------------------------------------------ */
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
        <div class="stage-info-parchment" style="font-size:11.5px;">
          각 챕터 <strong>x-4(중간보스)</strong>, <strong>x-8(최종보스)</strong>를 클리어하면 실제 강아지 사진이 해금됩니다!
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
          <div style="font-size:10.5px; color:${unlocked ? '#4a2711' : '#8c5527'}; line-height:1.2;">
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
          onerror="this.outerHTML='<div style=\\'padding:26px; text-align:center; color:#fff2a6; font-size:14px;\\'>🐶 아직 ${photo.file} 파일이 올라가지 않았습니다.<br><span style=\\'font-size:12px; color:#f3dcc0;\\'>images/album/ 폴더에 사진을 넣으면 바로 보입니다!</span></div>'">
        <div style="font-size:13px; color:#fff7e6; margin-top:6px;">Ch.${photo.chapter}-${photo.stage} 보스 클리어 기념 사진</div>
      `;
      modal.classList.add('open');
    },

    /* ========================================================================
       4. 초기화: 이벤트 바인딩 + 로비 우선 시작!
       ======================================================================== */
    init() {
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
          if (this.isVisible()) this.renderTab();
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
