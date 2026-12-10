/* ============================================================================
   《아지왕국 원정대》 shop.js (3단계 신규 모듈 - 상점 · 4종 가챠 · 뿅뿅뿅 소환 팝업)
   - 기존 lobby.js에서 상점/소환 팝업 영역을 완전 분리해 코드 유지보수성 강화
   - 1단계 sound.js(AJI.Sound)와 연동하여 상자 개봉·뿅뿅뿅·전설 효과음 재생
   - 3파츠 시트(createPartPreviewCanvas), 아지 전신 코스튬, 유물(treasures/*.png) 실물 표시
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
     1. 상점 & 뿅뿅뿅 소환 팝업 전용 CSS 자동 주입
     ========================================================================== */
  function injectShopCSS() {
    if (document.getElementById('aji-shop-module-css')) return;
    const style = document.createElement('style');
    style.id = 'aji-shop-module-css';
    style.textContent = `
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
        position: absolute; bottom: 1px; right: 1px; font-size: 10px;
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
     2. 공용 헬퍼 (아지 코스튬 미리보기, 등급 색상, 획득 문구 포맷)
     ========================================================================== */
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

  /* ==========================================================================
     3. 상점 뽑기 & 승급 축하 전용 팝업 (AJI.GachaPopup)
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
      playSfx('gachaCharge');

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
      playSfx('gachaBurst', { high: maxRarity === 'legendary' || maxRarity === 'epic' });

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
          playSfx('gachaPop', { rarity: entry.item.rarity, index: idx });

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
      playSfx('click');
      const modal = document.getElementById('gacha-popup-modal');
      if (modal) modal.classList.remove('open');
      if (AJI.Lobby && typeof AJI.Lobby.isVisible === 'function' && AJI.Lobby.isVisible()) {
        AJI.Lobby.renderTab();
      }
    }
  };

  /* ==========================================================================
     4. 상점 컨트롤러 (AJI.Shop — 4종 가챠, 테스트 툴바, 마일리지 교환소)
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
      this.syncLobbyHeader();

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
      this.syncLobbyHeader();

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
      this.syncLobbyHeader();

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
      this.syncLobbyHeader();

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
      injectShopCSS();
      const d = AJI.Save.data;
      const isResetArmed = Date.now() < this.resetArmedUntil;
      const ownedAnimalCnt = Object.keys(d.ownedAnimals || {}).length;

      // 1) 테스트 계정 전용 툴바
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
        playSfx('coin');
        showToast('💰 아지코인 +10만 · 보석 +10만 충전!');
        this.rerenderShop();
      };
      testBar.querySelector('#btn-test-lv10').onclick = () => {
        AJI.Costume.grantAnimalCostume('bear', 'head', 'adventurer', 'common', 55);
        AJI.Costume.grantAnimalCostume('bear', 'face', 'adventurer', 'rare', 1);
        AJI.Costume.grantAnimalCostume('bear', 'back', 'adventurer', 'epic', 1);
        AJI.Costume.grantAjiCostume('hanbok', 'common', 55);
        AJI.Save.save();
        playSfx('upgrade');
        showToast('🐻 곰 모험가 3파츠(머리 Lv.10!) 지급! [편성→악세사리]에서 착용해 보세요!');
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
          AJI.Save.save();
          playSfx('click');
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

      // 2) 동물 동료 뽑기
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

      // 3) 아지 코스튬 뽑기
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

      // 4) 동물 악세사리 뽑기 (보유 동물 한정)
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

      // 5) 애착보물 뽑기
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

      // 6) 아지 스탬프 확정 교환소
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
        this.syncLobbyHeader();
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
        this.syncLobbyHeader();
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
        this.syncLobbyHeader();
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
