/* ============================================================================
   《아지왕국 원정대》 lobby.js
   [2단계: 3파츠 시트 실물 이미지 연동 + 곰 모험가 즉시 체험 + 유물 PNG 표시]
   1) [🐾 편성] → [👗 악세사리] 3파츠 네모칸 & 보유 목록에 실제 3D 파츠 PNG 표시
      (이미지 미준비 테마/동물은 기존 이모지로 안전 폴백)
   2) 상점 뽑기 팝업(뿅뿅뿅)에서 동물 악세사리·유물 실제 3D 이미지 출력
   3) 상점 [🧪 곰모험가+Lv.10] 버튼으로 곰 모험가 3파츠(머리 Lv.10) 즉시 지급 & 체험
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const TEST_COIN = 999999;
  const TEST_GEM = 999999;
  const TEST_STAMP = 500;

  const RARITY_ICON = { common: '🟢', rare: '🔵', epic: '🟣', legendary: '🟡' };
  const RARITY_KO = { common: '일반', rare: '희귀', epic: '영웅', legendary: '전설' };
  const RARITY_RANK = { common: 1, rare: 2, epic: 3, legendary: 4 };

  /* ==========================================================================
     0. 경량 Web Audio 효과음 엔진 ('뿅! 뿅! 짠!' 소환 및 승급 사운드)
     ========================================================================== */
  const GachaSFX = {
    ctx: null,
    getCtx() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (e) {
        return null;
      }
    },
    playCharge() {
      const ac = this.getCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.42);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.48);
      } catch (e) {}
    },
    playBurst(isHighRarity) {
      const ac = this.getCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const notes = isHighRarity ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
        notes.forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = isHighRarity ? 'sine' : 'triangle';
          const t = now + idx * 0.045;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          osc.connect(gain); gain.connect(ac.destination);
          osc.start(t); osc.stop(t + 0.35);
        });
      } catch (e) {}
    },
    playPop(rarity, index) {
      const ac = this.getCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const baseFreq = 460 + (index % 5) * 48 + (RARITY_RANK[rarity] || 1) * 55;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * 0.72, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.075);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.18);

        if (rarity === 'epic' || rarity === 'legendary') {
          const chime = ac.createOscillator();
          const cg = ac.createGain();
          chime.type = 'triangle';
          chime.frequency.setValueAtTime(rarity === 'legendary' ? 1318.5 : 987.77, now + 0.04);
          cg.gain.setValueAtTime(0.001, now + 0.04);
          cg.gain.linearRampToValueAtTime(0.085, now + 0.07);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          chime.connect(cg); cg.connect(ac.destination);
          chime.start(now + 0.04); chime.stop(now + 0.36);
        }
      } catch (e) {}
    }
  };

  /* ==========================================================================
     1. 둥근 한글 폰트(Jua), 로비 UI, 3파츠 악세사리 UI & 가챠 팝업 CSS 주입
     ========================================================================== */
  function injectLobbyFontAndCSS() {
    if (!document.getElementById('aji-rounded-font')) {
      const link = document.createElement('link');
      link.id = 'aji-rounded-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@500;700;900&display=swap';
      document.head.appendChild(link);
    }

    if (document.getElementById('aji-lobby-extra-css')) return;
    const style = document.createElement('style');
    style.id = 'aji-lobby-extra-css';
    style.textContent = `
      body, button, select, input {
        font-family: 'Jua', 'Noto Sans KR', 'Malgun Gothic', sans-serif !important;
        letter-spacing: 0.2px;
      }

      /* 상단 로비 바 겹침 방지 */
      #lobby-top-bar { padding: 0 7px !important; gap: 4px !important; }
      .lobby-brand { font-size: 12px !important; white-space: nowrap !important; flex-shrink: 0 !important; }
      .lobby-currencies { gap: 3px !important; min-width: 0 !important; flex-shrink: 1 !important; }
      .lobby-currencies .hud-pill { font-size: 9.5px !important; padding: 1.5px 4.5px !important; }
      #btn-lobby-img { font-size: 9px !important; padding: 2.5px 5px !important; flex-shrink: 0 !important; }

      .lobby-hero-box {
        display: flex; align-items: center; gap: 10px;
        background: linear-gradient(135deg, rgba(61, 35, 76, 0.92), rgba(24, 28, 48, 0.96));
        border: 1.5px solid rgba(250, 204, 21, 0.55); border-radius: 14px; padding: 10px;
      }
      .lobby-aji-frame {
        width: 82px; height: 82px; border-radius: 14px;
        background: radial-gradient(circle at 50% 45%, #3b2d54, #141726);
        border: 2px solid #facc15;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0;
      }
      .lobby-aji-frame canvas { width: 96%; height: 96%; object-fit: contain; display: block; }

      .team-sel-thumb {
        width: 82px; height: 82px; border-radius: 12px;
        background: radial-gradient(circle at 50% 48%, #252f4d, #0d1220);
        border: 2px solid #facc15;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0; position: relative;
        box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.55);
      }
      .team-sel-thumb.locked { border-style: dashed; border-color: #64748b; }
      .team-sel-thumb canvas {
        width: 96% !important; height: 96% !important;
        max-width: 100% !important; max-height: 100% !important;
        object-fit: contain !important; display: block;
      }
      .team-sel-tier-tag {
        position: absolute; bottom: 2px; right: 3px; font-size: 8.5px;
        background: rgba(0, 0, 0, 0.82); color: #fde047; padding: 0.5px 4px; border-radius: 4px;
        pointer-events: none;
      }

      /* 편성 내부 서브탭 */
      .sub-tab-row {
        display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
        background: rgba(12, 16, 30, 0.8); padding: 4px; border-radius: 11px;
        border: 1.5px solid rgba(230, 184, 76, 0.3);
      }
      .sub-tab-btn {
        height: 34px; border-radius: 8px; border: 1.5px solid transparent;
        background: transparent; color: #94a3b8; font-size: 12px;
        cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;
        position: relative;
      }
      .sub-tab-btn.active {
        background: linear-gradient(180deg, #b45309, #78350f);
        border-color: #fde047; color: #fffbeb;
        box-shadow: 0 2px 8px rgba(245, 158, 11, 0.35);
      }
      .promo-dot {
        display: inline-block; width: 7px; height: 7px; border-radius: 50%;
        background: #f43f5e; box-shadow: 0 0 6px #fb7185;
      }

      /* 3파츠 악세사리 장착 무대 */
      .acc-stage-wrap {
        background: radial-gradient(circle at 50% 52%, rgba(49, 36, 78, 0.92), rgba(14, 18, 34, 0.96));
        border: 1.5px solid rgba(250, 204, 21, 0.45);
        border-radius: 14px; padding: 10px 8px;
        display: flex; flex-direction: column; align-items: center; gap: 8px;
      }
      .acc-diagram { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; }
      .acc-mid-row { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; }
      .acc-center-frame {
        width: 114px; height: 114px; border-radius: 16px;
        background: radial-gradient(circle at 50% 45%, #2d3861, #0d1222);
        border: 2.5px solid #facc15;
        box-shadow: 0 0 18px rgba(250, 204, 21, 0.28), inset 0 0 14px rgba(0, 0, 0, 0.65);
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; position: relative; flex-shrink: 0;
      }
      .acc-center-frame canvas {
        width: 98% !important; height: 98% !important;
        object-fit: contain !important; display: block;
      }
      .acc-center-name {
        position: absolute; bottom: 2px; left: 50%; transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.8); color: #fef08a; font-size: 9px;
        padding: 1px 6px; border-radius: 99px; white-space: nowrap;
      }

      .acc-part-slot {
        width: 78px; height: 78px; border-radius: 12px;
        background: rgba(12, 16, 28, 0.9);
        border: 2px dashed rgba(148, 163, 184, 0.5);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 2px; cursor: pointer; position: relative; padding: 4px; text-align: center;
        transition: transform 0.12s, box-shadow 0.15s, border-color 0.15s; flex-shrink: 0;
      }
      .acc-part-slot:active { transform: scale(0.95); }
      .acc-part-slot.selected-part {
        box-shadow: 0 0 14px rgba(56, 189, 248, 0.85), inset 0 0 10px rgba(56, 189, 248, 0.28);
        border-color: #38bdf8 !important; border-style: solid !important;
      }
      .acc-part-slot.equipped { border-style: solid; }
      .acc-part-slot.rarity-common { border-color: #4ade80; background: rgba(20, 48, 34, 0.72); }
      .acc-part-slot.rarity-rare { border-color: #38bdf8; background: rgba(15, 39, 66, 0.76); }
      .acc-part-slot.rarity-epic { border-color: #c084fc; background: rgba(48, 22, 74, 0.78); }
      .acc-part-slot.rarity-legendary {
        border-color: #facc15;
        background: linear-gradient(145deg, rgba(113, 63, 18, 0.78), rgba(45, 25, 10, 0.9));
        box-shadow: 0 0 12px rgba(250, 204, 21, 0.4);
      }
      .acc-slot-icon { font-size: 24px; line-height: 1; }
      .acc-slot-img-wrap {
        width: 42px; height: 42px; display: flex; align-items: center; justify-content: center;
        overflow: hidden;
      }
      .acc-slot-img-wrap canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .acc-slot-label { font-size: 9px; color: #cbd5e1; line-height: 1.1; white-space: nowrap; }
      .acc-slot-lv {
        position: absolute; bottom: 2px; right: 3px; font-size: 8.5px;
        background: rgba(0, 0, 0, 0.85); color: #fde047; padding: 0 3px; border-radius: 4px;
      }
      .acc-slot-promo-badge {
        position: absolute; top: -5px; right: -5px;
        background: linear-gradient(180deg, #fde047, #d97706);
        color: #291500; font-size: 8.5px; padding: 1px 4px; border-radius: 99px;
        border: 1px solid #fffbeb; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.7); z-index: 3;
      }

      /* 보유 코스튬/악세사리 인벤토리 카드 */
      .cos-inv-list { display: flex; flex-direction: column; gap: 6px; }
      .cos-inv-card {
        background: rgba(15, 20, 36, 0.92);
        border: 1.5px solid rgba(148, 163, 184, 0.35);
        border-radius: 11px; padding: 7px 8px;
        display: flex; align-items: center; gap: 8px;
      }
      .cos-inv-card.rarity-common { border-color: #4ade80; }
      .cos-inv-card.rarity-rare { border-color: #38bdf8; }
      .cos-inv-card.rarity-epic { border-color: #c084fc; background: rgba(38, 22, 58, 0.85); }
      .cos-inv-card.rarity-legendary {
        border-color: #facc15;
        background: linear-gradient(135deg, rgba(84, 52, 14, 0.78), rgba(26, 18, 12, 0.94));
      }
      .cos-inv-card.is-equipped { box-shadow: 0 0 10px rgba(250, 204, 21, 0.45) inset; }
      .cos-inv-icon {
        width: 48px; height: 48px; border-radius: 10px;
        background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.1), rgba(10, 14, 24, 0.92));
        border: 1.5px solid rgba(255, 255, 255, 0.22);
        display: flex; align-items: center; justify-content: center;
        font-size: 24px; flex-shrink: 0; overflow: hidden; padding: 2px;
      }
      .cos-inv-icon canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .cos-inv-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .cos-exp-track {
        width: 100%; height: 6px; background: rgba(0, 0, 0, 0.65);
        border-radius: 99px; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.14);
      }
      .cos-exp-fill { height: 100%; background: linear-gradient(90deg, #38bdf8, #4ade80); }
      .cos-exp-fill.max { background: linear-gradient(90deg, #f59e0b, #fde047); }
      .cos-inv-actions { display: flex; flex-direction: column; gap: 4px; flex-shrink: 0; align-items: flex-end; }
      .promo-btn {
        border-radius: 7px; border: 1.5px solid #fef08a;
        background: linear-gradient(180deg, #eab308, #b45309);
        color: #1f1200; padding: 4px 7px; font-size: 10px; cursor: pointer;
        box-shadow: 0 0 8px rgba(250, 204, 21, 0.55); white-space: nowrap;
      }
      .promo-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }

      .set-summary-box {
        background: rgba(12, 18, 34, 0.85);
        border: 1px solid rgba(74, 222, 128, 0.35);
        border-radius: 10px; padding: 7px 9px; font-size: 10.5px;
        display: flex; flex-direction: column; gap: 4px;
      }
      .set-tier-pills { display: flex; gap: 4px; flex-wrap: wrap; }
      .set-tier-pill {
        font-size: 9px; padding: 1.5px 6px; border-radius: 99px;
        background: rgba(148, 163, 184, 0.16); color: #94a3b8;
        border: 1px solid rgba(148, 163, 184, 0.25);
      }
      .set-tier-pill.on { background: rgba(34, 197, 94, 0.22); color: #86efac; border-color: #4ade80; }

      .ch-nav-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .ch-arrow-btn {
        width: 32px; height: 32px; border-radius: 9px;
        border: 1.5px solid #e6b84c; background: #27223a; color: #fef08a;
        font-size: 14px; cursor: pointer;
      }
      .ch-arrow-btn:disabled { opacity: 0.35; cursor: not-allowed; }
      .stage-pill-btn {
        position: relative; background: rgba(15, 23, 42, 0.85);
        border: 1.5px solid rgba(148, 163, 184, 0.38); border-radius: 10px;
        padding: 7px 4px; color: #e2e8f0; font-size: 11.5px; cursor: pointer;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
      }
      .stage-pill-btn.boss { border-color: rgba(248, 113, 113, 0.65); background: rgba(69, 10, 10, 0.45); }
      .stage-pill-btn.selected {
        border-color: #fde047;
        background: linear-gradient(180deg, rgba(217, 119, 6, 0.48), rgba(146, 64, 14, 0.72));
        box-shadow: 0 0 10px rgba(250, 204, 21, 0.45); color: #fffbeb;
      }
      .stage-pill-btn.cleared::after { content: '✅'; position: absolute; top: 2px; right: 3px; font-size: 9px; }
      .deck-strip { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
      .deck-mini-slot {
        aspect-ratio: 1 / 1; background: #101422;
        border: 1.5px solid rgba(230, 184, 76, 0.4); border-radius: 8px;
        display: flex; align-items: center; justify-content: center;
        position: relative; cursor: pointer; overflow: hidden;
      }
      .deck-mini-slot.active { border-color: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.75); }
      .deck-mini-slot canvas { width: 96%; height: 96%; object-fit: contain; display: block; }
      .deck-mini-lv {
        position: absolute; bottom: 1px; right: 2px; font-size: 8.5px;
        background: rgba(0, 0, 0, 0.82); color: #fde047; padding: 0 2px; border-radius: 3px;
      }
      .deck-mini-acc {
        position: absolute; top: 1px; left: 2px; font-size: 8px;
        background: rgba(30, 41, 59, 0.9); color: #7dd3fc; padding: 0 2px; border-radius: 3px;
      }
      .roster-card {
        background: rgba(15, 20, 34, 0.88); border: 1.5px solid rgba(148, 163, 184, 0.3);
        border-radius: 10px; padding: 6px 4px;
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        cursor: pointer; position: relative; text-align: center;
      }
      .roster-card.in-deck { border-color: #facc15; background: rgba(120, 53, 15, 0.28); }
      .roster-card.selected { border-color: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.65); }
      .roster-card.locked { opacity: 0.48; filter: grayscale(0.8); }
      .roster-thumb { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      .roster-thumb canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
      .tag-chip {
        display: inline-block; font-size: 9px; padding: 1px 5px; border-radius: 99px;
        background: rgba(255, 255, 255, 0.12); color: #e2e8f0;
      }
      .tag-chip.gold { background: rgba(250, 204, 21, 0.22); color: #fde047; border: 1px solid rgba(250, 204, 21, 0.5); }
      .team-stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
      .team-stat-cell {
        background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 8px; padding: 5px 4px; text-align: center; font-size: 10px;
      }
      .team-evo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
      .team-evo-box {
        background: rgba(15, 23, 42, 0.72); border: 1.5px solid rgba(230, 184, 76, 0.28);
        border-radius: 8px; padding: 5px 4px; text-align: center; font-size: 10px;
        cursor: pointer; transition: border-color 0.12s, background 0.12s;
      }
      .team-evo-box.active-preview {
        border-color: #fde047; background: rgba(217, 119, 6, 0.28);
        box-shadow: 0 0 8px rgba(250, 204, 21, 0.35);
      }
      .team-skill-box {
        background: rgba(15, 23, 42, 0.8); border-left: 3px solid #38bdf8;
        border-radius: 7px; padding: 6px 8px; font-size: 11px; color: #e2e8f0; line-height: 1.4;
      }
      .mini-action-btn {
        border-radius: 7px; border: 1px solid #fde68a;
        background: linear-gradient(180deg, #b45309, #78350f);
        color: #fffbeb; padding: 5px 8px; font-size: 10.5px; cursor: pointer; white-space: nowrap;
      }
      .mini-action-btn.blue { border-color: #7dd3fc; background: linear-gradient(180deg, #0284c7, #0c4a6e); }
      .mini-action-btn.green { border-color: #6ee7b7; background: linear-gradient(180deg, #059669, #065f46); }
      .mini-action-btn.red { border-color: #fca5a5; background: linear-gradient(180deg, #b91c1c, #7f1d1d); }
      .mini-action-btn.purple { border-color: #d8b4fe; background: linear-gradient(180deg, #7e22ce, #4c1d95); }
      .mini-action-btn:disabled { opacity: 0.42; cursor: not-allowed; }
      .gacha-btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .gacha-btn {
        height: 38px; border-radius: 9px; border: 1.5px solid #7dd3fc;
        background: linear-gradient(180deg, #0284c7, #0369a1);
        color: #fff; font-size: 11.5px; cursor: pointer; transition: transform 0.1s;
      }
      .gacha-btn:active:not(:disabled) { transform: scale(0.96); }
      .gacha-btn.ten {
        border-color: #fde047; background: linear-gradient(180deg, #d97706, #92400e); color: #fffbeb;
      }
      .gacha-btn:disabled { opacity: 0.45; cursor: not-allowed; }
      .test-bar {
        display: flex; gap: 6px; flex-wrap: wrap; align-items: center; justify-content: space-between;
        background: rgba(16, 185, 129, 0.14); border: 1.5px solid rgba(52, 211, 153, 0.55);
        border-radius: 10px; padding: 8px;
      }
      .album-card {
        background: #101524; border: 1.5px solid rgba(230, 184, 76, 0.35);
        border-radius: 10px; padding: 5px;
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        cursor: pointer; text-align: center;
      }
      .album-card.locked { opacity: 0.55; }
      .album-thumb {
        width: 100%; aspect-ratio: 1 / 1; border-radius: 7px; background: #1e2438;
        display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 22px;
      }
      .album-thumb img { width: 100%; height: 100%; object-fit: cover; }

      #lobby-toast {
        position: absolute; top: 54px; left: 50%; transform: translateX(-50%) translateY(-10px);
        background: rgba(15, 23, 42, 0.94); border: 1.5px solid #fde047; color: #fef08a;
        padding: 6px 14px; border-radius: 999px; font-size: 11.5px; z-index: 95;
        opacity: 0; pointer-events: none; white-space: nowrap;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.7);
        transition: opacity 0.2s, transform 0.22s;
      }
      #lobby-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

      /* ★ 상점 뽑기 전용 소환 팝업 & 뿅뿅뿅 애니메이션 CSS */
      #gacha-popup-modal {
        position: absolute; inset: 0; z-index: 80;
        display: none; flex-direction: column; align-items: center; justify-content: center;
        padding: 12px 10px;
        background: radial-gradient(circle at 50% 42%, rgba(36, 22, 62, 0.95), rgba(7, 9, 18, 0.97));
        backdrop-filter: blur(4px); overflow: hidden;
      }
      #gacha-popup-modal.open { display: flex; animation: gachaBackdropIn 0.2s ease-out; }
      @keyframes gachaBackdropIn { from { opacity: 0; } to { opacity: 1; } }

      .gacha-rays {
        position: absolute; width: 520px; height: 520px; top: 50%; left: 50%;
        transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none; opacity: 0.22;
        background: repeating-conic-gradient(from 0deg, var(--gacha-glow, #38bdf8) 0deg 12deg, transparent 12deg 28deg);
        animation: gachaRaysSpin 16s linear infinite; z-index: 1;
      }
      #gacha-popup-modal.rarity-legendary .gacha-rays { opacity: 0.34; }
      #gacha-popup-modal.rarity-epic .gacha-rays { opacity: 0.28; }
      @keyframes gachaRaysSpin {
        from { transform: translate(-50%, -50%) rotate(0deg); }
        to { transform: translate(-50%, -50%) rotate(360deg); }
      }

      .gacha-stage-card {
        position: relative; z-index: 3; width: 100%; max-height: 92%;
        background: linear-gradient(180deg, rgba(28, 32, 54, 0.96) 0%, rgba(14, 17, 30, 0.98) 100%);
        border: 2.5px solid var(--gacha-glow, #facc15); border-radius: 18px;
        box-shadow: 0 0 28px rgba(0, 0, 0, 0.85), 0 0 22px var(--gacha-shadow, rgba(250, 204, 21, 0.38));
        display: flex; flex-direction: column; overflow: hidden;
      }
      .gacha-stage-head {
        padding: 9px 12px;
        background: linear-gradient(180deg, rgba(52, 34, 72, 0.95), rgba(26, 21, 44, 0.95));
        border-bottom: 1.5px solid rgba(250, 204, 21, 0.35);
        display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-shrink: 0;
      }
      .gacha-stage-title { font-size: 13.5px; color: #fef08a; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8); }
      .gacha-stage-sub { font-size: 10px; color: #93c5fd; white-space: nowrap; }
      .gacha-stage-body {
        position: relative; flex: 1; min-height: 240px; overflow-y: auto;
        -webkit-overflow-scrolling: touch; padding: 12px 10px;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
      }
      .gacha-intro-stage {
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 12px; padding: 28px 10px; cursor: pointer;
      }
      .gacha-chest-orb {
        position: relative; width: 124px; height: 124px; border-radius: 50%;
        background: radial-gradient(circle at 40% 35%, rgba(255, 255, 255, 0.35), var(--gacha-glow, #facc15) 55%, rgba(15, 23, 42, 0.9) 100%);
        border: 3px solid #fffbeb;
        box-shadow: 0 0 32px var(--gacha-glow, #facc15), inset 0 0 18px rgba(255, 255, 255, 0.6);
        display: flex; align-items: center; justify-content: center; font-size: 56px;
        animation: gachaChestShake 0.62s ease-in-out forwards;
      }
      .gacha-chest-orb::after {
        content: ''; position: absolute; inset: -12px; border-radius: 50%;
        border: 2.5px dashed rgba(254, 240, 138, 0.85);
        animation: gachaRingSpin 1.2s linear infinite;
      }
      @keyframes gachaChestShake {
        0%   { transform: scale(0.55) rotate(0deg); opacity: 0.4; }
        22%  { transform: scale(1.06) rotate(-10deg); opacity: 1; }
        42%  { transform: scale(1.02) rotate(11deg); }
        60%  { transform: scale(1.12) rotate(-12deg); }
        78%  { transform: scale(1.18) rotate(8deg); filter: brightness(1.45); }
        92%  { transform: scale(1.32) rotate(0deg); filter: brightness(2.1); }
        100% { transform: scale(0.95) rotate(0deg); filter: brightness(1.8); }
      }
      @keyframes gachaRingSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .gacha-intro-label {
        font-size: 13px; color: #fef08a; text-shadow: 0 2px 6px #000;
        animation: gachaPulseText 0.5s infinite alternate;
      }
      @keyframes gachaPulseText { from { opacity: 0.7; transform: scale(0.98); } to { opacity: 1; transform: scale(1.04); } }
      .gacha-flash-overlay {
        position: absolute; inset: 0;
        background: radial-gradient(circle at 50% 45%, #ffffff 0%, var(--gacha-glow, #fde047) 48%, transparent 82%);
        pointer-events: none; z-index: 15; opacity: 0;
      }
      .gacha-flash-overlay.burst { animation: gachaFlashBurst 0.48s ease-out forwards; }
      @keyframes gachaFlashBurst {
        0% { opacity: 0.95; transform: scale(0.55); }
        35% { opacity: 0.85; transform: scale(1.18); }
        100% { opacity: 0; transform: scale(1.45); }
      }

      .gacha-cards-grid { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
      .gacha-cards-grid.single-pull { grid-template-columns: 1fr; max-width: 210px; margin: 0 auto; }
      .gacha-pop-card {
        position: relative;
        background: linear-gradient(180deg, #1f2742 0%, #121728 100%);
        border: 2px solid #64748b; border-radius: 12px; padding: 7px 6px;
        display: flex; align-items: center; gap: 7px; overflow: hidden;
        opacity: 0; transform: scale(0.25) translateY(18px); pointer-events: none;
      }
      .gacha-cards-grid.single-pull .gacha-pop-card {
        flex-direction: column; padding: 16px 12px; gap: 8px; text-align: center;
      }
      .gacha-pop-card.pop-in { pointer-events: auto; animation: gachaCardPopIn 0.42s cubic-bezier(0.22, 1.48, 0.36, 1) forwards; }
      .gacha-pop-card.pop-instant { opacity: 1; transform: scale(1) translateY(0); pointer-events: auto; }
      @keyframes gachaCardPopIn {
        0% { opacity: 0; transform: scale(0.22) translateY(20px) rotate(-5deg); filter: brightness(2.2); }
        58% { opacity: 1; transform: scale(1.09) translateY(-4px) rotate(1.5deg); filter: brightness(1.3); }
        82% { opacity: 1; transform: scale(0.97) translateY(1px) rotate(0deg); filter: brightness(1.05); }
        100% { opacity: 1; transform: scale(1) translateY(0) rotate(0deg); filter: brightness(1); }
      }
      .gacha-pop-card.common { border-color: #4ade80; box-shadow: 0 3px 10px rgba(74, 222, 128, 0.18); }
      .gacha-pop-card.rare {
        border-color: #38bdf8; background: linear-gradient(180deg, #182b47 0%, #10192c 100%);
        box-shadow: 0 3px 12px rgba(56, 189, 248, 0.28);
      }
      .gacha-pop-card.epic {
        border-color: #c084fc; background: linear-gradient(180deg, #321d4d 0%, #171229 100%);
        box-shadow: 0 0 14px rgba(192, 132, 252, 0.42);
      }
      .gacha-pop-card.legendary {
        border-color: #fde047;
        background: linear-gradient(145deg, #57370d 0%, #2a1909 55%, #3d240b 100%);
        box-shadow: 0 0 18px rgba(250, 204, 21, 0.65), inset 0 0 12px rgba(254, 240, 138, 0.28);
      }
      .gacha-pop-card.epic::after, .gacha-pop-card.legendary::after {
        content: ''; position: absolute; top: -40%; left: -60%; width: 45%; height: 180%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
        transform: rotate(24deg); animation: gachaCardSheen 2.2s ease-in-out infinite; pointer-events: none;
      }
      @keyframes gachaCardSheen { 0% { left: -65%; } 45% { left: 135%; } 100% { left: 135%; } }

      .gacha-card-thumb {
        width: 48px; height: 48px; border-radius: 9px; position: relative;
        background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.14), rgba(10, 14, 26, 0.92));
        border: 1.5px solid rgba(255, 255, 255, 0.25);
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; flex-shrink: 0; font-size: 26px; padding: 2px;
      }
      .gacha-cards-grid.single-pull .gacha-card-thumb { width: 108px; height: 108px; border-radius: 16px; font-size: 54px; }
      .gacha-card-thumb canvas, .gacha-card-thumb img { width: 96%; height: 96%; object-fit: contain; display: block; }
      .gacha-thumb-mini-badge {
        position: absolute; bottom: 1px; right: 1px; font-size: 11px;
        background: rgba(0, 0, 0, 0.84); color: #fef08a; border-radius: 5px; padding: 0 3px; line-height: 1.15;
      }
      .gacha-card-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      .gacha-card-title { font-size: 10.5px; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .gacha-cards-grid.single-pull .gacha-card-title { font-size: 14.5px; white-space: normal; }
      .gacha-card-sub { font-size: 9px; color: #fde68a; line-height: 1.25; }
      .gacha-cards-grid.single-pull .gacha-card-sub { font-size: 11.5px; }

      .gacha-badge-pill {
        position: absolute; top: 3px; right: 4px; font-size: 8px; padding: 1px 4.5px; border-radius: 99px;
        background: linear-gradient(180deg, #f43f5e, #be123c); color: #fff;
        border: 1px solid #fecdd3; box-shadow: 0 1px 5px rgba(244, 63, 94, 0.7); z-index: 4;
      }
      .gacha-badge-pill.pity { background: linear-gradient(180deg, #fde047, #ca8a04); color: #291500; border-color: #fef9c3; }
      .gacha-badge-pill.lvup { background: linear-gradient(180deg, #10b981, #047857); color: #fff; border-color: #a7f3d0; }

      .gacha-spark {
        position: absolute; width: 6px; height: 6px; border-radius: 50%; pointer-events: none; z-index: 6;
        animation: gachaSparkFly 0.5s ease-out forwards;
      }
      @keyframes gachaSparkFly {
        0% { opacity: 1; transform: translate(0, 0) scale(1.2); }
        100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(0.1); }
      }

      .gacha-stage-foot {
        padding: 9px 10px; background: rgba(20, 24, 42, 0.96);
        border-top: 1px solid rgba(250, 204, 21, 0.3); display: flex; gap: 6px; flex-shrink: 0;
      }
      .gacha-foot-btn {
        flex: 1; height: 40px; border-radius: 10px; font-size: 12px; cursor: pointer;
        border: 1.5px solid #94a3b8; background: linear-gradient(180deg, #475569, #334155); color: #fff;
        transition: transform 0.1s;
      }
      .gacha-foot-btn:active:not(:disabled) { transform: scale(0.96); }
      .gacha-foot-btn.again { border-color: #fde047; background: linear-gradient(180deg, #d97706, #92400e); color: #fffbeb; }
      .gacha-foot-btn.confirm { border-color: #6ee7b7; background: linear-gradient(180deg, #10b981, #047857); color: #fff; }
      .gacha-foot-btn.skip { border-color: #7dd3fc; background: linear-gradient(180deg, #0284c7, #0c4a6e); color: #fff; }
      .gacha-foot-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. 헬퍼 함수 (HD 아지 미리보기, 토스트, 테스트 재화)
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

  function getRarityColors(rarity) {
    if (rarity === 'legendary') return { glow: '#facc15', shadow: 'rgba(250, 204, 21, 0.58)' };
    if (rarity === 'epic') return { glow: '#c084fc', shadow: 'rgba(192, 132, 252, 0.5)' };
    if (rarity === 'rare') return { glow: '#38bdf8', shadow: 'rgba(56, 189, 248, 0.45)' };
    return { glow: '#4ade80', shadow: 'rgba(74, 222, 128, 0.35)' };
  }

  function formatGrantSubText(grantRes, rarity) {
    const entry = grantRes.entry;
    if (grantRes.isNew) return `신규 획득! (Lv.1 · 공+${(AJI.Costume.getAtkBonus(rarity, 1) * 100).toFixed(1)}%)`;
    if (grantRes.levelsGained > 0) return `🎉 자동 Lv.${entry.level} UP!`;
    if (entry.level >= 10) return `Lv.10 MAX (여분 +${entry.extra})`;
    const need = AJI.Costume.getExpNeed(entry.level);
    return `Lv.${entry.level} (${entry.exp}/${need})`;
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
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="color:#fde047;">✨ 22파츠 세트 효과 (장착 ${sum.totalEquipped}/22)</span>
          <span style="color:#86efac;">합계 공+${Math.round((sum.totalPartsAtkPct + sum.setDmgPct) * 100)}% · 속+${Math.round(sum.setSpdPct * 100)}%</span>
        </div>
        <div style="font-size:10px; color:#cbd5e1;">
          ${sum.activeSets.length
            ? `<strong style="color:#4ade80;">발동 중:</strong> ${sum.activeSets.join(' / ')}`
            : (topProg ? `현재 착용: ${topProg} (동일 테마 4파츠부터 발동)` : '착용한 코스튬이 없습니다 (아지 1 + 출전 7×3 = 22파츠)')}
        </div>
        <div class="set-tier-pills">${tierPills}</div>
      </div>
    `;
  }

  /* ==========================================================================
     3. 상점 뽑기 & 승급 축하 전용 팝업 (★ 3D 파츠·유물 실물 이미지 자동 표시!)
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
        <div class="gacha-rays"></div>
        <div class="gacha-stage-card">
          <div class="gacha-stage-head">
            <span class="gacha-stage-title" id="gp-title">🎁 소환 결과</span>
            <span class="gacha-stage-sub" id="gp-sub"></span>
          </div>
          <div class="gacha-stage-body" id="gp-body"></div>
          <div class="gacha-flash-overlay" id="gp-flash"></div>
          <div class="gacha-stage-foot" id="gp-foot"></div>
        </div>
      `;
      shell.appendChild(modal);
      return modal;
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

    spawnCardSparks(cardEl, rarity) {
      const colors = rarity === 'legendary'
        ? ['#fde047', '#ffffff', '#fb923c']
        : (rarity === 'epic' ? ['#e879f9', '#c084fc', '#ffffff']
          : (rarity === 'rare' ? ['#7dd3fc', '#38bdf8', '#ffffff'] : ['#86efac', '#4ade80']));
      const count = rarity === 'legendary' ? 10 : (rarity === 'epic' ? 8 : 5);
      for (let i = 0; i < count; i++) {
        const sp = document.createElement('span');
        sp.className = 'gacha-spark';
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 26 + Math.random() * 28;
        sp.style.left = '50%'; sp.style.top = '50%';
        sp.style.background = colors[i % colors.length];
        sp.style.setProperty('--tx', `${Math.round(Math.cos(ang) * dist)}px`);
        sp.style.setProperty('--ty', `${Math.round(Math.sin(ang) * dist)}px`);
        cardEl.appendChild(sp);
        setTimeout(() => sp.remove(), 540);
      }
    },

    buildCardThumb(item, isSingle) {
      const thumb = document.createElement('div');
      thumb.className = 'gacha-card-thumb';
      const px = isSingle ? 110 : 58;

      if (item.kind === 'animal' && AJI.Sprites?.createSymbolCanvas) {
        thumb.appendChild(AJI.Sprites.createSymbolCanvas(item.animalId, 1, px, false));
      } else if (item.kind === 'animalPart') {
        // ★ 실제 3D 파츠 시트/PNG가 있으면 파츠 실물 이미지를 바로 표시!
        const partCanvas = (item.themeId && item.partId && AJI.Sprites?.createPartPreviewCanvas)
          ? AJI.Sprites.createPartPreviewCanvas(item.animalId, item.themeId, item.partId, px)
          : null;

        if (partCanvas) {
          thumb.appendChild(partCanvas);
          const aDef = AJI.ANIMALS[item.animalId];
          if (aDef) {
            const mini = document.createElement('span');
            mini.className = 'gacha-thumb-mini-badge';
            mini.textContent = aDef.name;
            thumb.appendChild(mini);
          }
        } else if (AJI.Sprites?.createSymbolCanvas) {
          thumb.appendChild(AJI.Sprites.createSymbolCanvas(item.animalId, 1, px, false));
          const mini = document.createElement('span');
          mini.className = 'gacha-thumb-mini-badge';
          mini.textContent = item.partIcon || '👗';
          thumb.appendChild(mini);
        }
      } else if (item.kind === 'ajiCostume') {
        const cosCanvas = createAjiPreviewCanvas(px, item.themeId);
        if (cosCanvas) thumb.appendChild(cosCanvas);
        else thumb.textContent = item.themeIcon || '👑';
      } else if (item.kind === 'treasure') {
        // ★ 유물 PNG(images/treasures/tr_*.png)가 있으면 실제 3D 유물 그림 표시!
        const trImg = item.treasureId && AJI.Assets?.getTreasureImg ? AJI.Assets.getTreasureImg(item.treasureId) : null;
        if (trImg) {
          const im = document.createElement('img');
          im.src = trImg.src;
          thumb.appendChild(im);
        } else {
          thumb.textContent = item.icon || '🧸';
        }
      } else {
        thumb.textContent = '🎁';
      }
      return thumb;
    },

    makeCardEl(item, isSingle, instant = false) {
      const card = document.createElement('div');
      card.className = `gacha-pop-card ${item.rarity}` + (instant ? ' pop-instant' : '');

      if (item.pityHit) {
        const b = document.createElement('span');
        b.className = 'gacha-badge-pill pity';
        b.textContent = item.pityText || '👑 천장!';
        card.appendChild(b);
      } else if (item.isNew) {
        const b = document.createElement('span');
        b.className = 'gacha-badge-pill';
        b.textContent = 'NEW!';
        card.appendChild(b);
      } else if (item.lvUp) {
        const b = document.createElement('span');
        b.className = 'gacha-badge-pill lvup';
        b.textContent = 'Lv UP!';
        card.appendChild(b);
      }

      card.appendChild(this.buildCardThumb(item, isSingle));

      const info = document.createElement('div');
      info.className = 'gacha-card-info';
      info.innerHTML = `
        <div class="gacha-card-title">${RARITY_ICON[item.rarity] || ''} ${item.title}</div>
        <div class="gacha-card-sub">${item.sub}</div>
        ${isSingle ? `<div style="font-size:10px; color:#93c5fd; margin-top:2px;">등급: ${RARITY_KO[item.rarity] || ''}</div>` : ''}
      `;
      card.appendChild(info);
      return card;
    },

    show(spec) {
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
      modal.style.setProperty('--gacha-shadow', col.shadow);

      const titleEl = document.getElementById('gp-title');
      const subEl = document.getElementById('gp-sub');
      const bodyEl = document.getElementById('gp-body');
      const flashEl = document.getElementById('gp-flash');

      if (titleEl) titleEl.textContent = spec.title;
      if (subEl) subEl.textContent = spec.sub || '';
      if (flashEl) {
        flashEl.classList.remove('burst');
        void flashEl.offsetWidth;
      }

      const chestLabel = spec.introLabel || (
        maxRarity === 'legendary'
          ? '✨ 황금빛 전설의 기운이 느껴집니다! ✨'
          : (maxRarity === 'epic' ? '🔮 영롱한 보랏빛 마력이 솟아오릅니다!' : '✨ 마법의 태엽 상자를 여는 중...')
      );

      bodyEl.innerHTML = `
        <div class="gacha-intro-stage" id="gp-intro-tap">
          <div class="gacha-chest-orb">${spec.chestIcon || '🎁'}</div>
          <div class="gacha-intro-label">${chestLabel}</div>
          <div style="font-size:10px; color:#94a3b8;">(화면을 탭하면 바로 결과가 열립니다)</div>
        </div>
      `;
      const introTap = document.getElementById('gp-intro-tap');
      if (introTap) introTap.onclick = () => this.skipAll();

      this.renderFooter(true);
      GachaSFX.playCharge();

      this.schedule(() => {
        if (this.runId !== myRun) return;
        this.startCardReveal(myRun, maxRarity);
      }, spec.fastIntro ? 420 : 600);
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
      GachaSFX.playBurst(maxRarity === 'legendary' || maxRarity === 'epic');

      const isSingle = spec.results.length === 1;
      const grid = document.createElement('div');
      grid.className = 'gacha-cards-grid' + (isSingle ? ' single-pull' : '');

      this.cardEls = [];
      spec.results.forEach(item => {
        const card = this.makeCardEl(item, isSingle, false);
        grid.appendChild(card);
        this.cardEls.push({ el: card, item });
      });

      bodyEl.innerHTML = '';
      bodyEl.appendChild(grid);

      const stepMs = isSingle ? 80 : 130;
      this.cardEls.forEach((entry, idx) => {
        this.schedule(() => {
          if (this.runId !== myRun) return;
          entry.el.classList.add('pop-in');
          this.spawnCardSparks(entry.el, entry.item.rarity);
          GachaSFX.playPop(entry.item.rarity, idx);

          if (idx === this.cardEls.length - 1) {
            this.schedule(() => {
              if (this.runId !== myRun) return;
              this.animating = false;
              this.renderFooter(false);
            }, 250);
          }
        }, 85 + idx * stepMs);
      });
    },

    skipAll() {
      if (!this.currentSpec) return;
      this.clearTimers();
      this.runId++;

      const spec = this.currentSpec;
      const bodyEl = document.getElementById('gp-body');
      const isSingle = spec.results.length === 1;

      if (this.cardEls.length !== spec.results.length && bodyEl) {
        const grid = document.createElement('div');
        grid.className = 'gacha-cards-grid' + (isSingle ? ' single-pull' : '');
        this.cardEls = [];
        spec.results.forEach(item => {
          const card = this.makeCardEl(item, isSingle, true);
          grid.appendChild(card);
          this.cardEls.push({ el: card, item });
        });
        bodyEl.innerHTML = '';
        bodyEl.appendChild(grid);
      } else {
        this.cardEls.forEach(entry => {
          entry.el.classList.remove('pop-in');
          entry.el.classList.add('pop-instant');
        });
      }

      GachaSFX.playBurst(false);
      this.animating = false;
      this.renderFooter(false);
    },

    renderFooter(isAnimating) {
      const foot = document.getElementById('gp-foot');
      const spec = this.currentSpec;
      if (!foot || !spec) return;
      foot.innerHTML = '';

      if (isAnimating) {
        const skipBtn = document.createElement('button');
        skipBtn.className = 'gacha-foot-btn skip';
        skipBtn.textContent = '⏩ 스킵 (결과 바로 보기)';
        skipBtn.onclick = () => this.skipAll();
        foot.appendChild(skipBtn);
        return;
      }

      if (typeof spec.onAgain === 'function') {
        const againBtn = document.createElement('button');
        againBtn.className = 'gacha-foot-btn again';
        againBtn.textContent = spec.againLabel || '🔁 다시 뽑기';
        againBtn.disabled = !spec.canAgain();
        againBtn.onclick = () => spec.onAgain();
        foot.appendChild(againBtn);
      }

      const closeBtn = document.createElement('button');
      closeBtn.className = 'gacha-foot-btn confirm';
      closeBtn.textContent = '✅ 확인';
      closeBtn.onclick = () => this.close();
      foot.appendChild(closeBtn);
    },

    close() {
      this.clearTimers();
      this.runId++;
      this.animating = false;
      const modal = document.getElementById('gacha-popup-modal');
      if (modal) modal.classList.remove('open');
      if (AJI.Lobby && AJI.Lobby.isVisible()) AJI.Lobby.renderTab();
    }
  };

  /* ==========================================================================
     4. LOBBY 메인 컨트롤러
     ========================================================================== */
  const Lobby = {
    currentTab: 'stage',
    teamSubTab: 'info',      // 'info' | 'accessory'
    selectedDeckSlot: 0,
    selectedRosterId: 'bear',
    selectedPart: 'head',    // 'head' | 'face' | 'back'
    previewTier: 1,
    resetArmedUntil: 0,

    isVisible() {
      const sl = document.getElementById('screen-lobby');
      return Boolean(sl && sl.classList.contains('active'));
    },

    updateCurrencies() {
      const d = AJI.Save.data;
      const coinEl = document.getElementById('lobby-aji-coin');
      const gemEl = document.getElementById('lobby-gem');
      if (coinEl) coinEl.textContent = Math.floor(d.ajiCoin || 0).toLocaleString();
      if (gemEl) gemEl.textContent = Math.floor(d.gem || 0).toLocaleString();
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

      document.querySelectorAll('.lobby-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === this.currentTab);
      });

      this.updateCurrencies();
      this.renderTab();
    },

    launchStage(chapter, stage) {
      if (!AJI.Battle || typeof AJI.Battle.startStage !== 'function') return;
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
      else if (this.currentTab === 'shop') this.renderShopTab(box);
    },

    /* ------------------------------------------------------------------------
       TAB 1: ⚔️ 전투
       ------------------------------------------------------------------------ */
    renderStageTab(box) {
      const d = AJI.Save.data;
      const ch = d.selectedChapter || 1;
      const st = d.selectedStage || 1;
      const chInfo = AJI.CHAPTERS[ch - 1];
      const stCfg = AJI.getStageConfig(ch, st);
      const outB = AJI.getOutgameBonuses();
      const cosSum = AJI.Costume.getEquippedSetSummary();

      const hero = document.createElement('div');
      hero.className = 'lobby-hero-box';
      const ajiFrame = document.createElement('div');
      ajiFrame.className = 'lobby-aji-frame';
      const ajiCv = createAjiPreviewCanvas(84);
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
      heroInfo.style.cssText = 'flex:1; display:flex; flex-direction:column; gap:3px;';
      heroInfo.innerHTML = `
        <div style="font-size:14px; color:#fde047;">👑 아지 대장 원정대 <span class="tag-chip gold">테스트계정</span></div>
        <div style="font-size:11px; color:#e2e8f0;">아지 코스튬: <strong style="color:#7dd3fc;">${cosLabel}</strong></div>
        <div style="font-size:10.5px; color:#cbd5e1;">
          영구 보너스: 공 +${Math.round(outB.allDmgPct * 100)}% · 속 +${Math.round(outB.allSpdPct * 100)}% · HP ${100 + outB.ajiMaxHpBonus}
        </div>
        <div style="font-size:10px; color:#86efac;">
          👗 22파츠 장착: ${cosSum.totalEquipped}/22 ${cosSum.activeSets.length ? `· ${cosSum.activeSets[0]}` : ''}
        </div>
      `;
      hero.appendChild(ajiFrame);
      hero.appendChild(heroInfo);
      box.appendChild(hero);

      const card = document.createElement('div');
      card.className = 'lobby-card';
      card.innerHTML = `
        <div class="ch-nav-row">
          <button class="ch-arrow-btn" id="btn-ch-prev" ${ch <= 1 ? 'disabled' : ''}>◀</button>
          <div style="text-align:center;">
            <div style="font-size:14.5px; color:#fde047;">Ch.${ch} ${chInfo.title}</div>
            <div style="font-size:10.5px; color:#fca5a5;">보스: ${chInfo.bossName}</div>
          </div>
          <button class="ch-arrow-btn" id="btn-ch-next" ${ch >= 10 ? 'disabled' : ''}>▶</button>
        </div>
        <div class="lobby-grid-4" id="stage-grid-box"></div>
        <div style="font-size:11px; color:#dbeafe; background:rgba(15,23,42,0.72); border-radius:8px; padding:7px 8px; line-height:1.45;">
          <strong>선택 스테이지: ${stCfg.stageCode}</strong>
          ${stCfg.isBoss
            ? `<span style="color:#fca5a5;"> (👹 중앙 보스 타임어택 + 📸 앨범 #${stCfg.albumPhotoNum})</span>`
            : ' (일반 30웨이브)'}<br>
          초기 잠금: ${stCfg.lockedIndices.length}칸 · 시작 골드: ${stCfg.startGold + outB.startGoldBonus}G · 보상: 🪙${stCfg.clearAjiCoin}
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
          <span style="font-size:9px; color:${isBoss ? '#fca5a5' : '#94a3b8'};">${s === 8 ? '최종보스' : (s === 4 ? '중간보스' : '일반')}</span>
        `;
        btn.onclick = () => {
          d.selectedStage = s;
          AJI.Save.save();
          this.renderTab();
        };
        gridBox.appendChild(btn);
      }

      card.querySelector('#btn-ch-prev').onclick = () => {
        if (d.selectedChapter > 1) {
          d.selectedChapter--; d.selectedStage = 1;
          AJI.Save.save(); this.renderTab();
        }
      };
      card.querySelector('#btn-ch-next').onclick = () => {
        if (d.selectedChapter < 10) {
          d.selectedChapter++; d.selectedStage = 1;
          AJI.Save.save(); this.renderTab();
        }
      };
      card.querySelector('#btn-start-expedition').onclick = () => {
        this.launchStage(d.selectedChapter, d.selectedStage);
      };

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
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 56, true));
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
        slot.onclick = () => this.open('team');
        strip.appendChild(slot);
      });
      deckCard.querySelector('#btn-go-team').onclick = () => this.open('team');
      box.appendChild(deckCard);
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
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 56, true));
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
      subBar.querySelector('#subtab-info').onclick = () => { this.teamSubTab = 'info'; this.renderTab(); };
      subBar.querySelector('#subtab-acc').onclick = () => { this.teamSubTab = 'accessory'; this.renderTab(); };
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
            <div style="color:#94a3b8; font-size:9px;">공격 속도</div>
            <div style="color:#7dd3fc; font-size:11.5px;">⚡ ${def.spd.toFixed(1)}/초</div>
          </div>
          <div class="team-stat-cell">
            <div style="color:#94a3b8; font-size:9px;">공격 사거리</div>
            <div style="color:#86efac; font-size:11.5px;">🎯 ${rngStr}</div>
          </div>
          <div class="team-stat-cell">
            <div style="color:#94a3b8; font-size:9px;">카드 보너스</div>
            <div style="color:#fde047; font-size:11.5px;">+${cardBonus} 공</div>
          </div>
        </div>
        <div class="team-evo-grid">
          ${[0, 1, 2].map(idx => {
            const dmgVal = def.dmg[idx] > 0 ? `${def.dmg[idx] + cardBonus}` : '오라/지원';
            const activeCls = pTier === idx + 1 ? ' active-preview' : '';
            return `
              <div class="team-evo-box${activeCls}" data-tier="${idx + 1}" title="탭하여 ${idx + 1}단계 외형 미리보기">
                <div style="font-size:9px; color:#94a3b8;">${idx + 1}단 (${idx === 0 ? 'Lv.1~4' : (idx === 1 ? 'Lv.5~7' : 'Lv.8~10')})</div>
                <div style="color:#fde68a; margin:1px 0;">${def.names[idx]}</div>
                <div style="font-size:9.5px; color:#cbd5e1;">⚔️ ${dmgVal}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="team-skill-box">
          <strong style="color:#7dd3fc;">✨ 고유 스킬:</strong> ${def.desc}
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
            : `${p.icon}비어있음`;
        }).join(' · ');

        detailCard.innerHTML = `
          <div style="display:flex; gap:10px; align-items:center;">
            <div id="team-sel-thumb" class="team-sel-thumb">
              <span class="team-sel-tier-tag">${pTier}단</span>
            </div>
            <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-size:15px; color:#fde047;">${def.names[pTier - 1]}</span>
                <span style="font-size:11.5px; color:#7dd3fc;">카드 Lv.${own.level}</span>
                <span class="elem-badge ${elemClass}" style="font-size:9px;">${def.elementKo}</span>
              </div>
              <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                <button class="mini-action-btn green" id="btn-card-up" ${canUp ? '' : 'disabled'}>
                  ⬆️ 레벨업 (${own.cards}/${needCards}장 · 🪙${coinCost})
                </button>
                ${inDeckIdx < 0
                  ? `<button class="mini-action-btn blue" id="btn-put-deck">✅ ${this.selectedDeckSlot + 1}번 칸 편성</button>`
                  : `<span class="tag-chip gold">출전중 (${inDeckIdx + 1}번)</span>`}
              </div>
            </div>
          </div>
          ${evoHtml}
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; background:rgba(15,23,42,0.75); border-radius:8px; padding:6px 8px;">
            <div style="font-size:10px; color:#cbd5e1; line-height:1.35;">
              <strong style="color:#fde68a;">👗 착용 파츠:</strong> ${equippedSummary}
            </div>
            <button class="mini-action-btn purple" id="btn-open-acc-quick">악세사리 ▸</button>
          </div>
          ${buildSetSummaryHTML()}
        `;

        const thumbEl = detailCard.querySelector('#team-sel-thumb');
        thumbEl.insertBefore(AJI.Sprites.createSymbolCanvas(aid, pTier, 88, true), thumbEl.firstChild);

        detailCard.querySelector('#btn-card-up').onclick = () => {
          if (own.cards < needCards || d.ajiCoin < coinCost) return;
          own.cards -= needCards;
          d.ajiCoin -= coinCost;
          own.level++;
          AJI.Save.save();
          showToast(`⬆️ ${def.name} 카드 Lv.${own.level} 달성!`);
          this.renderTab();
        };

        const putBtn = detailCard.querySelector('#btn-put-deck');
        if (putBtn) {
          putBtn.onclick = () => {
            d.deck[this.selectedDeckSlot] = aid;
            AJI.Save.save();
            showToast(`✅ ${def.name}을(를) ${this.selectedDeckSlot + 1}번 칸에 편성했습니다.`);
            this.renderTab();
          };
        }

        detailCard.querySelector('#btn-open-acc-quick').onclick = () => {
          this.teamSubTab = 'accessory';
          this.renderTab();
        };
      } else {
        detailCard.innerHTML = `
          <div style="display:flex; gap:10px; align-items:center;">
            <div id="team-sel-thumb" class="team-sel-thumb locked">
              <span class="team-sel-tier-tag">${pTier}단</span>
            </div>
            <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-size:14.5px; color:#cbd5e1;">🔒 ${def.names[pTier - 1]} (미보유)</span>
                <span class="elem-badge ${elemClass}" style="font-size:9px;">${def.elementKo}</span>
              </div>
              <button class="mini-action-btn" id="btn-go-shop-animal" style="align-self:flex-start;">🎁 상점 동물 뽑기로 해금</button>
            </div>
          </div>
          ${evoHtml}
        `;
        const thumbEl = detailCard.querySelector('#team-sel-thumb');
        thumbEl.insertBefore(AJI.Sprites.createSymbolCanvas(aid, pTier, 88, false), thumbEl.firstChild);
        detailCard.querySelector('#btn-go-shop-animal').onclick = () => this.open('shop');
      }

      detailCard.querySelectorAll('.team-evo-box').forEach(el => {
        el.addEventListener('click', () => {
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
        th.appendChild(AJI.Sprites.createSymbolCanvas(id, 1, 56, true));
        cardEl.appendChild(th);

        const eqCnt = aOwn ? ['head', 'face', 'back'].filter(p => AJI.Costume.getEquippedAnimalPart(id, p)).length : 0;
        const meta = document.createElement('div');
        meta.style.fontSize = '11px';
        meta.innerHTML = `
          <div>${aDef.name} ${isDeck ? '<span style="color:#fde047;">★</span>' : ''}</div>
          <div style="font-size:9.5px; color:${aOwn ? '#7dd3fc' : '#94a3b8'};">
            ${aOwn ? `Lv.${aOwn.level} · 👗${eqCnt}/3` : '🔒 미보유'}
          </div>
        `;
        cardEl.appendChild(meta);
        cardEl.onclick = () => {
          if (this.selectedRosterId !== id) this.previewTier = 1;
          this.selectedRosterId = id;
          this.renderTab();
        };
        rg.appendChild(cardEl);
      });
      box.appendChild(rosterCard);
    },

    /* ---- 편성 서브탭 B: [👗 악세사리] 3파츠 실물 이미지 슬롯 & 목록 ---- */
    renderAnimalAccessorySubTab(box) {
      const d = AJI.Save.data;
      const aid = this.selectedRosterId;
      const def = AJI.ANIMALS[aid] || AJI.ANIMALS.bear;
      const own = d.ownedAnimals[aid];

      if (!own) {
        const lockCard = document.createElement('div');
        lockCard.className = 'lobby-card';
        lockCard.innerHTML = `
          <div style="text-align:center; padding:18px 8px; display:flex; flex-direction:column; gap:8px; align-items:center;">
            <div style="font-size:14px; color:#cbd5e1;">🔒 ${def.name}은(는) 아직 미보유 동물입니다.</div>
            <div style="font-size:11px; color:#94a3b8;">상점에서 동물을 먼저 해금하거나 위 출전팀에서 보유 동물을 선택해 주세요!</div>
            <button class="mini-action-btn" id="btn-acc-go-shop">🎁 상점 이동</button>
          </div>
        `;
        lockCard.querySelector('#btn-acc-go-shop').onclick = () => this.open('shop');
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
          // ★ 실제 3D 파츠 그림이 있으면 슬롯 안에 바로 표시!
          const partCv = AJI.Sprites?.createPartPreviewCanvas
            ? AJI.Sprites.createPartPreviewCanvas(aid, eq.theme, partId, 52)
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
          lbl.style.color = '#fef08a';
          lbl.textContent = `${eq.themeName} ${pMeta.shortName}`;
          el.appendChild(lbl);

          const lvEl = document.createElement('span');
          lvEl.className = 'acc-slot-lv';
          lvEl.textContent = `Lv.${eq.level}`;
          el.appendChild(lvEl);
        } else {
          el.innerHTML += `
            <div class="acc-slot-icon" style="opacity:0.45;">${pMeta.icon}</div>
            <div class="acc-slot-label">${pMeta.name}</div>
            <div style="font-size:8.5px; color:#64748b;">+ 비어있음</div>
          `;
        }

        el.onclick = () => {
          this.selectedPart = partId;
          this.renderTab();
        };
        return el;
      };

      // 1) 중앙 동물 + 위(머리) / 좌(얼굴) / 우(등) 3파츠 다이어그램 카드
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
      // ★ 장착한 3파츠가 실시간으로 씌워진 동물 모습 표시!
      centerFrame.appendChild(AJI.Sprites.createSymbolCanvas(aid, this.previewTier || 1, 120, true));
      const cName = document.createElement('span');
      cName.className = 'acc-center-name';
      cName.textContent = `${def.name} (Lv.${own.level})`;
      centerFrame.appendChild(cName);
      midRow.appendChild(centerFrame);

      midRow.appendChild(buildPartSlotEl('back'));
      diagram.appendChild(midRow);
      stage.appendChild(diagram);

      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:10px; color:#93c5fd; text-align:center;';
      hint.textContent = '위(머리) · 왼쪽(얼굴) · 오른쪽(등) 칸을 눌러 부위별 악세사리를 장착/승급하세요!';
      stage.appendChild(hint);
      box.appendChild(stage);

      // 2) 선택된 부위의 보유 악세사리 목록
      const curPartMeta = AJI.Costume.getPart(this.selectedPart);
      const ownedList = AJI.Costume.getOwnedAnimalParts(aid, this.selectedPart);
      const curEq = AJI.Costume.getEquippedAnimalPart(aid, this.selectedPart);

      const invCard = document.createElement('div');
      invCard.className = 'lobby-card';
      invCard.innerHTML = `
        <div class="lobby-card-title">
          <span>${curPartMeta.icon} ${def.name} · ${curPartMeta.name} (${ownedList.length}종 보유)</span>
          ${curEq ? '<button class="mini-action-btn red" id="btn-unequip-part">착용 해제</button>' : '<span class="tag-chip">' + curPartMeta.desc + '</span>'}
        </div>
      `;
      const unBtn = invCard.querySelector('#btn-unequip-part');
      if (unBtn) {
        unBtn.onclick = () => {
          AJI.Costume.equipAnimalPart(aid, this.selectedPart, null, null);
          showToast(`${def.name}의 ${curPartMeta.name}을(를) 해제했습니다.`);
          this.renderTab();
        };
      }

      if (ownedList.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center; padding:14px 6px; font-size:11px; color:#94a3b8; display:flex; flex-direction:column; gap:7px; align-items:center;';
        empty.innerHTML = `
          <div>아직 보유한 <strong>${def.name} ${curPartMeta.name}</strong>이(가) 없습니다.</div>
          <button class="mini-action-btn" id="btn-acc-empty-shop">🎁 상점 [동물 악세사리 뽑기] 가기</button>
        `;
        empty.querySelector('#btn-acc-empty-shop').onclick = () => this.open('shop');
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
            ? AJI.Sprites.createPartPreviewCanvas(aid, item.theme, item.part, 54)
            : null;
          if (partCv) iconWrap.appendChild(partCv);
          else iconWrap.textContent = item.themeIcon;

          const bodyDiv = document.createElement('div');
          bodyDiv.className = 'cos-inv-body';
          bodyDiv.innerHTML = `
            <div style="font-size:11.5px; color:#fff; display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#fde047;">${item.themeName} ${curPartMeta.shortName}</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:10px; color:#86efac;">
              공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#cbd5e1;">${expLabel}</span>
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
              if (!res.ok) { showToast(res.reason); return; }
              this.updateCurrencies();
              GachaPopup.show({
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
       TAB 3: 👑 아지
       ------------------------------------------------------------------------ */
    renderAjiTab(box) {
      const d = AJI.Save.data;
      const outB = AJI.getOutgameBonuses();
      const eq = d.equippedAjiCostume;

      const hero = document.createElement('div');
      hero.className = 'lobby-hero-box';
      const frame = document.createElement('div');
      frame.className = 'lobby-aji-frame';
      frame.style.width = '96px';
      frame.style.height = '96px';
      const ajiCv = createAjiPreviewCanvas(104);
      if (ajiCv) frame.appendChild(ajiCv);

      let eqStr = '👑 기본 왕실 망토';
      if (eq && eq.theme && eq.rarity) {
        const tInfo = AJI.Costume.getTheme(eq.theme);
        const rMeta = AJI.Costume.getRarityMeta(eq.rarity);
        const ent = d.ownedAjiCostumes[AJI.Costume.makeAjiKey(eq.theme, eq.rarity)];
        eqStr = `${rMeta.icon}${rMeta.label} ${tInfo.name} Lv.${ent ? ent.level : 1}`;
      }

      const info = document.createElement('div');
      info.style.cssText = 'flex:1; display:flex; flex-direction:column; gap:3.5px;';
      info.innerHTML = `
        <div style="font-size:15px; color:#fde047;">👑 강아지 대장 아지</div>
        <div style="font-size:11px; color:#7dd3fc;">착용: ${eqStr}</div>
        <div style="font-size:10.5px; color:#e2e8f0;">체력 <strong style="color:#ff85a2;">${100 + outB.ajiMaxHpBonus}</strong> · 젤리 <strong style="color:#fde047;">+${outB.ajiDmgBonus}</strong> · 버프 <strong style="color:#86efac;">+${Math.round(outB.ajiBuffBonus * 100)}%</strong></div>
      `;
      hero.appendChild(frame);
      hero.appendChild(info);
      box.appendChild(hero);

      const upCard = document.createElement('div');
      upCard.className = 'lobby-card';
      upCard.innerHTML = `<div class="lobby-card-title"><span>⚡ 아지 본체 영구 강화 (아지코인 사용)</span></div>`;

      [
        { key: 'ajiHpLv',   label: '❤️ 최대 체력',      valStr: `+${(d.ajiHpLv - 1) * 15} → +${d.ajiHpLv * 15}` },
        { key: 'ajiDmgLv',  label: '🐾 젤리 고정 피해', valStr: `+${(d.ajiDmgLv - 1) * 4} → +${d.ajiDmgLv * 4}` },
        { key: 'ajiBuffLv', label: '🔥 버프 효율',      valStr: `+${(d.ajiBuffLv - 1) * 5}% → +${d.ajiBuffLv * 5}%` }
      ].forEach(sp => {
        const lv = d[sp.key] || 1;
        const cost = lv * 100;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:6px; background:rgba(15,23,42,0.72); padding:7px 8px; border-radius:9px;';
        row.innerHTML = `
          <div>
            <div style="font-size:12px; color:#fff;">${sp.label} <span style="color:#fde047;">Lv.${lv}</span></div>
            <div style="font-size:10px; color:#94a3b8;">${sp.valStr}</div>
          </div>
          <button class="mini-action-btn green" ${d.ajiCoin >= cost ? '' : 'disabled'}>강화 🪙${cost}</button>
        `;
        row.querySelector('button').onclick = () => {
          if (d.ajiCoin < cost) return;
          d.ajiCoin -= cost;
          d[sp.key] = lv + 1;
          AJI.Save.save();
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
          <span>👗 아지 전신 코스튬 옷장 (${ownedAjiList.length}종 보유)</span>
          ${eq ? '<button class="mini-action-btn red" id="btn-aji-default">기본 복장</button>' : '<span class="tag-chip gold">세트 1파츠 카운트</span>'}
        </div>
        ${buildSetSummaryHTML()}
      `;
      const defBtn = cosCard.querySelector('#btn-aji-default');
      if (defBtn) {
        defBtn.onclick = () => {
          AJI.Costume.equipAjiCostume(null, null);
          this.renderTab();
        };
      }

      if (ownedAjiList.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align:center; padding:14px 6px; font-size:11px; color:#94a3b8; display:flex; flex-direction:column; gap:7px; align-items:center;';
        empty.innerHTML = `
          <div>아직 보유한 아지 전용 코스튬이 없습니다.</div>
          <button class="mini-action-btn" id="btn-aji-go-shop">🎁 상점 [아지 코스튬 뽑기] 가기</button>
        `;
        empty.querySelector('#btn-aji-go-shop').onclick = () => this.open('shop');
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
          const prevCv = createAjiPreviewCanvas(54, item.theme);
          if (prevCv) iconWrap.appendChild(prevCv);
          else iconWrap.textContent = item.themeIcon;

          const bodyDiv = document.createElement('div');
          bodyDiv.className = 'cos-inv-body';
          bodyDiv.innerHTML = `
            <div style="font-size:11.5px; color:#fff; display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
              <span>${item.rarityIcon}${item.rarityLabel}</span>
              <strong style="color:#fde047;">${item.themeName} 아지</strong>
              ${item.isEquipped ? '<span class="tag-chip gold">착용중</span>' : ''}
            </div>
            <div style="font-size:10px; color:#86efac;">
              전체 공격력 +${(item.atkPct * 100).toFixed(1)}% · <span style="color:#cbd5e1;">${expLabel}</span>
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
              if (!res.ok) { showToast(res.reason); return; }
              this.updateCurrencies();
              GachaPopup.show({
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
       TAB 4: 📸 강아지 앨범
       ------------------------------------------------------------------------ */
    renderAlbumTab(box) {
      const d = AJI.Save.data;
      const unlockedCnt = Object.keys(d.unlockedAlbums || {}).length;

      const card = document.createElement('div');
      card.className = 'lobby-card';
      card.innerHTML = `
        <div class="lobby-card-title">
          <span>📸 아지 추억 앨범 (${unlockedCnt}/20장 수집)</span>
          <button class="mini-action-btn blue" id="btn-test-unlock-album">🧪 테스트 1장 해금</button>
        </div>
        <div style="font-size:10.5px; color:#cbd5e1;">
          각 챕터 x-4(중간보스), x-8(최종보스) 클리어 시 실제 강아지 사진이 해금됩니다!
        </div>
        <div class="lobby-grid-4" id="album-grid"></div>
      `;

      card.querySelector('#btn-test-unlock-album').onclick = () => {
        const locked = AJI.ALBUM_PHOTOS.find(p => !d.unlockedAlbums[p.num]);
        if (locked) {
          d.unlockedAlbums[locked.num] = true;
          AJI.Save.save();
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
          <div style="font-size:9px; color:${unlocked ? '#fde68a' : '#94a3b8'}; line-height:1.2;">
            #${photo.num} ${photo.chapter}-${photo.stage}
          </div>
        `;
        item.onclick = () => { if (unlocked) this.openAlbumViewer(photo); };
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
          style="max-width:100%; max-height:360px; border-radius:12px; border:2px solid #facc15; object-fit:contain;"
          onerror="this.outerHTML='<div style=\\'padding:26px; text-align:center; color:#fde68a;\\'>🐶 아직 ${photo.file} 파일이 올라가지 않았습니다.<br><span style=\\'font-size:11px; color:#94a3b8;\\'>images/album/ 폴더에 사진을 넣으면 바로 보입니다!</span></div>'">
        <div style="font-size:12px; color:#e2e8f0; margin-top:6px;">Ch.${photo.chapter}-${photo.stage} 보스 클리어 기념 사진</div>
      `;
      modal.classList.add('open');
    },

    /* ------------------------------------------------------------------------
       TAB 5: 🎁 상점 (4종 뽑기 + 곰 모험가 3파츠 즉시 체험 버튼)
       ------------------------------------------------------------------------ */
    pullAnimalGacha(count) {
      const cost = count === 10 ? 900 : 100;
      const d = AJI.Save.data;
      if (d.gem < cost) return;
      d.gem -= cost;
      d.stamp = (d.stamp || 0) + count;

      const results = [];
      for (let i = 0; i < count; i++) {
        const aid = AJI.ANIMAL_IDS[Math.floor(Math.random() * AJI.ANIMAL_IDS.length)];
        const def = AJI.ANIMALS[aid];
        const isNew = !d.ownedAnimals[aid];
        const cardsGain = isNew ? 1 : (2 + Math.floor(Math.random() * 4));
        if (isNew) {
          d.ownedAnimals[aid] = { level: 1, cards: 1, parts: { head: null, face: null, back: null } };
        } else {
          d.ownedAnimals[aid].cards += cardsGain;
        }

        results.push({
          kind: 'animal',
          animalId: aid,
          isNew,
          pityHit: false,
          rarity: isNew ? 'epic' : (cardsGain >= 5 ? 'legendary' : (cardsGain >= 4 ? 'rare' : 'common')),
          title: def.name,
          sub: isNew ? '동료 합류! (Lv.1)' : `카드 +${cardsGain}장 (총 ${d.ownedAnimals[aid].cards}장)`
        });
      }
      AJI.Save.save();
      this.updateCurrencies();

      GachaPopup.show({
        title: `🐾 동물 동료 ${count}회 소환!`,
        sub: `🎟️ 스탬프 +${count}`,
        chestIcon: '🐾',
        results,
        againLabel: `🔁 ${count}회 더 뽑기 (💎${cost})`,
        canAgain: () => (AJI.Save.data.gem || 0) >= cost,
        onAgain: () => this.pullAnimalGacha(count)
      });
    },

    pullAjiCostumeGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) return;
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

        results.push({
          kind: 'ajiCostume',
          themeId: theme.id,
          themeIcon: theme.icon,
          isNew: grantRes.isNew,
          lvUp: grantRes.levelsGained > 0,
          pityHit,
          rarity,
          title: `${theme.name} 아지`,
          sub: formatGrantSubText(grantRes, rarity)
        });
      }
      AJI.Save.save();
      this.updateCurrencies();

      GachaPopup.show({
        title: `👑 아지 코스튬 ${count}회 소환!`,
        sub: `천장 ${d.ajiCostumePity}/50`,
        chestIcon: '👑',
        results,
        againLabel: `🔁 ${count}회 더 뽑기 (💎${cost.toLocaleString()})`,
        canAgain: () => (AJI.Save.data.gem || 0) >= cost,
        onAgain: () => this.pullAjiCostumeGacha(count)
      });
    },

    pullAnimalPartGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) return;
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
        const part = AJI.COSTUME_PARTS[Math.floor(Math.random() * AJI.COSTUME_PARTS.length)];
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAnimalCostume(aid, part.id, theme.id, rarity, 1);

        results.push({
          kind: 'animalPart',
          animalId: aid,
          themeId: theme.id,
          partId: part.id,
          partIcon: part.icon,
          isNew: grantRes.isNew,
          lvUp: grantRes.levelsGained > 0,
          pityHit,
          rarity,
          title: `${aDef.name} ${theme.name} ${part.shortName}`,
          sub: formatGrantSubText(grantRes, rarity)
        });
      }
      AJI.Save.save();
      this.updateCurrencies();

      GachaPopup.show({
        title: `👗 동물 악세사리 ${count}회 소환!`,
        sub: `천장 ${d.animalCostumePity}/50`,
        chestIcon: '🎩',
        results,
        againLabel: `🔁 ${count}회 더 뽑기 (💎${cost.toLocaleString()})`,
        canAgain: () => (AJI.Save.data.gem || 0) >= cost,
        onAgain: () => this.pullAnimalPartGacha(count)
      });
    },

    pullTreasureGacha(count) {
      const cost = count === 10 ? 1350 : 150;
      const d = AJI.Save.data;
      if (d.gem < cost) return;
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

        results.push({
          kind: 'treasure',
          treasureId: pick.id,
          icon: pick.icon,
          isNew,
          lvUp: !isNew,
          pityHit,
          rarity: pick.rarity,
          title: pick.name,
          sub: isNew ? '전체 영구 패시브!' : `중복 강화 Lv.${d.ownedTreasures[pick.id].level}!`
        });
      }
      AJI.Save.save();
      this.updateCurrencies();

      GachaPopup.show({
        title: `🧸 애착보물 ${count}회 소환!`,
        sub: `천장 ${d.treasurePity}/50`,
        chestIcon: '🎁',
        results,
        againLabel: `🔁 ${count}회 더 뽑기 (💎${cost.toLocaleString()})`,
        canAgain: () => (AJI.Save.data.gem || 0) >= cost,
        onAgain: () => this.pullTreasureGacha(count)
      });
    },

    renderShopTab(box) {
      const d = AJI.Save.data;
      const isResetArmed = Date.now() < this.resetArmedUntil;
      const ownedAnimalCnt = Object.keys(d.ownedAnimals || {}).length;

      // 테스트 계정 전용 툴바 (곰 모험가 3파츠 실물 착용 + Lv.10 승급 즉시 체험!)
      const testBar = document.createElement('div');
      testBar.className = 'test-bar';
      testBar.innerHTML = `
        <div style="font-size:11px; color:#a7f3d0;">
          🧪 테스트 모드 · 🎟️ 스탬프 <strong style="color:#fde047;">${d.stamp || 0}</strong>
        </div>
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <button class="mini-action-btn green" id="btn-test-refill">💰+10만</button>
          <button class="mini-action-btn purple" id="btn-test-lv10">🐻모험가3파츠+승급</button>
          <button class="mini-action-btn red" id="btn-test-reset">${isResetArmed ? '⚠️한번더!' : '🔄초기화'}</button>
        </div>
      `;
      testBar.querySelector('#btn-test-refill').onclick = () => {
        d.ajiCoin += 100000; d.gem += 100000; d.stamp = (d.stamp || 0) + 100;
        AJI.Save.save();
        showToast('💰 아지코인 +10만 · 보석 +10만 충전!');
        this.renderTab();
      };
      testBar.querySelector('#btn-test-lv10').onclick = () => {
        // 곰 모험가 3파츠(머리 Lv.10 + 얼굴 희귀 + 등 영웅) & 아지 한복 Lv.10 지급!
        AJI.Costume.grantAnimalCostume('bear', 'head', 'adventurer', 'common', 55);
        AJI.Costume.grantAnimalCostume('bear', 'face', 'adventurer', 'rare', 1);
        AJI.Costume.grantAnimalCostume('bear', 'back', 'adventurer', 'epic', 1);
        AJI.Costume.grantAjiCostume('hanbok', 'common', 55);
        AJI.Save.save();
        showToast('🐻 곰 모험가 3파츠(머리 Lv.10!) 지급! [편성→악세사리]에서 착용해 보세요!');
        this.renderTab();
      };
      testBar.querySelector('#btn-test-reset').onclick = () => {
        if (Date.now() < this.resetArmedUntil) {
          this.resetArmedUntil = 0;
          AJI.Save.reset();
          ensureTestAccountCurrencies();
          showToast('🔄 세이브를 초기화했습니다.');
          this.renderTab();
        } else {
          this.resetArmedUntil = Date.now() + 3000;
          this.renderTab();
          setTimeout(() => {
            if (Date.now() >= this.resetArmedUntil && this.isVisible() && this.currentTab === 'shop') this.renderTab();
          }, 3100);
        }
      };
      box.appendChild(testBar);

      const c1 = document.createElement('div');
      c1.className = 'lobby-card';
      c1.innerHTML = `
        <div class="lobby-card-title">
          <span>🐾 동물 동료 뽑기 (15종 전체)</span>
          <span class="tag-chip">미보유 즉시 해금</span>
        </div>
        <div style="font-size:10.5px; color:#cbd5e1;">미보유 동물 첫 획득 시 Lv.1 합류 · 중복 카드는 계단식 레벨업에 사용!</div>
        <div class="gacha-btn-row">
          <button class="gacha-btn" id="btn-gacha-animal-1" ${d.gem >= 100 ? '' : 'disabled'}>1회 뽑기 · 💎100</button>
          <button class="gacha-btn ten" id="btn-gacha-animal-10" ${d.gem >= 900 ? '' : 'disabled'}>10회 뽑기 · 💎900</button>
        </div>
      `;
      c1.querySelector('#btn-gacha-animal-1').onclick = () => this.pullAnimalGacha(1);
      c1.querySelector('#btn-gacha-animal-10').onclick = () => this.pullAnimalGacha(10);
      box.appendChild(c1);

      const c2 = document.createElement('div');
      c2.className = 'lobby-card';
      c2.innerHTML = `
        <div class="lobby-card-title">
          <span>👑 아지 코스튬 뽑기 (9테마 · 전신)</span>
          <span class="tag-chip gold">전설 천장 ${d.ajiCostumePity || 0}/50</span>
        </div>
        <div style="font-size:10.5px; color:#cbd5e1;">🟢일반 50% · 🔵희귀 32% · 🟣영웅 14% · 🟡전설 4% | 중복 자동 Lv.1~10 · Lv.10 상위 승급!</div>
        <div class="gacha-btn-row">
          <button class="gacha-btn" id="btn-gacha-aji-cos-1" ${d.gem >= 150 ? '' : 'disabled'}>1회 뽑기 · 💎150</button>
          <button class="gacha-btn ten" id="btn-gacha-aji-cos-10" ${d.gem >= 1350 ? '' : 'disabled'}>10회 뽑기 · 💎1,350</button>
        </div>
      `;
      c2.querySelector('#btn-gacha-aji-cos-1').onclick = () => this.pullAjiCostumeGacha(1);
      c2.querySelector('#btn-gacha-aji-cos-10').onclick = () => this.pullAjiCostumeGacha(10);
      box.appendChild(c2);

      const c3 = document.createElement('div');
      c3.className = 'lobby-card';
      c3.innerHTML = `
        <div class="lobby-card-title">
          <span>👗 동물 악세사리 뽑기 (보유 ${ownedAnimalCnt}종 한정)</span>
          <span class="tag-chip gold">전설 천장 ${d.animalCostumePity || 0}/50</span>
        </div>
        <div style="font-size:10.5px; color:#cbd5e1;">보유 동물의 머리🎩·얼굴🕶️·등🪽 3파츠 × 9테마 × 4등급 · 4/8/12/16 세트 효과!</div>
        <div class="gacha-btn-row">
          <button class="gacha-btn" id="btn-gacha-part-1" ${d.gem >= 150 ? '' : 'disabled'}>1회 뽑기 · 💎150</button>
          <button class="gacha-btn ten" id="btn-gacha-part-10" ${d.gem >= 1350 ? '' : 'disabled'}>10회 뽑기 · 💎1,350</button>
        </div>
      `;
      c3.querySelector('#btn-gacha-part-1').onclick = () => this.pullAnimalPartGacha(1);
      c3.querySelector('#btn-gacha-part-10').onclick = () => this.pullAnimalPartGacha(10);
      box.appendChild(c3);

      const c4 = document.createElement('div');
      c4.className = 'lobby-card';
      c4.innerHTML = `
        <div class="lobby-card-title">
          <span>🧸 애착보물 뽑기 (전체 영구 패시브)</span>
          <span class="tag-chip gold">전설 천장 ${d.treasurePity || 0}/50</span>
        </div>
        <div style="font-size:10.5px; color:#cbd5e1;">보유만 해도 전체 공격력·공속·시작골드·아지 체력 영구 상승!</div>
        <div class="gacha-btn-row">
          <button class="gacha-btn" id="btn-gacha-tr-1" ${d.gem >= 150 ? '' : 'disabled'}>1회 뽑기 · 💎150</button>
          <button class="gacha-btn ten" id="btn-gacha-tr-10" ${d.gem >= 1350 ? '' : 'disabled'}>10회 뽑기 · 💎1,350</button>
        </div>
      `;
      c4.querySelector('#btn-gacha-tr-1').onclick = () => this.pullTreasureGacha(1);
      c4.querySelector('#btn-gacha-tr-10').onclick = () => this.pullTreasureGacha(10);
      box.appendChild(c4);

      const ownedTrs = AJI.TREASURES.filter(t => d.ownedTreasures[t.id]);
      const c5 = document.createElement('div');
      c5.className = 'lobby-card';
      c5.innerHTML = `
        <div class="lobby-card-title">
          <span>🎟️ 아지 스탬프 확정 교환소 (보유: ${d.stamp || 0}개)</span>
        </div>
        <div class="lobby-grid-3">
          <button class="mini-action-btn blue" id="btn-ex-legend-aji" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 아지 (🎟️50)</button>
          <button class="mini-action-btn purple" id="btn-ex-legend-part" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 파츠 (🎟️50)</button>
          <button class="mini-action-btn green" id="btn-ex-legend-tr" ${(d.stamp || 0) >= 50 ? '' : 'disabled'}>🟡 전설 보물 (🎟️50)</button>
        </div>
        <div style="font-size:10px; color:#cbd5e1; margin-top:4px; line-height:1.4;">
          <strong>보유 애착보물 (${ownedTrs.length}/${AJI.TREASURES.length}):</strong>
          ${ownedTrs.length
            ? ownedTrs.map(t => `${t.icon}${t.name}(Lv.${d.ownedTreasures[t.id].level})`).join(' · ')
            : '아직 없음 — 애착보물 뽑기로 패시브를 모아보세요!'}
        </div>
      `;

      c5.querySelector('#btn-ex-legend-aji').onclick = () => {
        if ((d.stamp || 0) < 50) return;
        d.stamp -= 50;
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAjiCostume(theme.id, 'legendary', 1);
        AJI.Save.save();
        this.updateCurrencies();
        GachaPopup.show({
          title: '🎟️ 전설 아지 코스튬 확정!',
          sub: '스탬프 교환',
          chestIcon: '👑',
          results: [{
            kind: 'ajiCostume', themeId: theme.id, themeIcon: theme.icon,
            isNew: grantRes.isNew, lvUp: grantRes.levelsGained > 0,
            pityHit: true, pityText: '확정 교환!', rarity: 'legendary',
            title: `${theme.name} 아지`,
            sub: formatGrantSubText(grantRes, 'legendary')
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
        const part = AJI.COSTUME_PARTS[Math.floor(Math.random() * AJI.COSTUME_PARTS.length)];
        const theme = AJI.COSTUME_THEMES[Math.floor(Math.random() * AJI.COSTUME_THEMES.length)];
        const grantRes = AJI.Costume.grantAnimalCostume(aid, part.id, theme.id, 'legendary', 1);
        AJI.Save.save();
        this.updateCurrencies();
        GachaPopup.show({
          title: '🎟️ 전설 동물 악세사리 확정!',
          sub: '스탬프 교환',
          chestIcon: '🎩',
          results: [{
            kind: 'animalPart', animalId: aid, themeId: theme.id, partId: part.id, partIcon: part.icon,
            isNew: grantRes.isNew, lvUp: grantRes.levelsGained > 0,
            pityHit: true, pityText: '확정 교환!', rarity: 'legendary',
            title: `${aDef.name} ${theme.name} ${part.shortName}`,
            sub: formatGrantSubText(grantRes, 'legendary')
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
        AJI.Save.save();
        this.updateCurrencies();
        GachaPopup.show({
          title: '🎟️ 전설 애착보물 확정!',
          sub: '스탬프 교환',
          chestIcon: '👑',
          results: [{
            kind: 'treasure', treasureId: pick.id, icon: pick.icon,
            isNew, lvUp: !isNew, pityHit: true, pityText: '확정 교환!', rarity: 'legendary',
            title: pick.name,
            sub: `전설 확정 Lv.${d.ownedTreasures[pick.id].level} 획득!`
          }]
        });
      };
      box.appendChild(c5);
    },

    /* ========================================================================
       5. 초기화: 로비 우선 시작!
       ======================================================================== */
    init() {
      injectLobbyFontAndCSS();
      ensureTestAccountCurrencies();

      document.querySelectorAll('.lobby-tab').forEach(btn => {
        btn.addEventListener('click', () => this.open(btn.dataset.tab));
      });

      const imgBtn = document.getElementById('btn-lobby-img');
      if (imgBtn) {
        imgBtn.addEventListener('click', () => {
          if (AJI.Battle && typeof AJI.Battle.openAssetModal === 'function') {
            AJI.Battle.openAssetModal();
          }
        });
      }

      const closeAlbum = () => {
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
