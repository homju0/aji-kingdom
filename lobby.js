/* ============================================================================
   《아지왕국 원정대》 lobby.js
   (5회차 최종 - 로비 5대 메뉴: 전투/편성/아지/앨범/상점 + 둥근 한글 폰트 자동 적용)
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});

  const RARITY_KO = {
    common:    { label: '일반', color: '#4ade80' },
    rare:      { label: '희귀', color: '#38bdf8' },
    epic:      { label: '영웅', color: '#c084fc' },
    legendary: { label: '전설', color: '#facc15' }
  };

  /* ==========================================================================
     1. 부드러운 둥근 한글 폰트(Jua + Gowun Dodum) 및 로비 전용 CSS 자동 주입
     ========================================================================== */
  function injectFontAndLobbyStyles() {
    if (!document.getElementById('aji-google-fonts')) {
      const link = document.createElement('link');
      link.id = 'aji-google-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Jua&display=swap';
      document.head.appendChild(link);
    }

    if (document.getElementById('aji-lobby-extra-css')) return;
    const style = document.createElement('style');
    style.id = 'aji-lobby-extra-css';
    style.textContent = `
      /* 부드러운 동화·캐주얼 게임 글씨체 적용 */
      body, button, input, select {
        font-family: 'Gowun Dodum', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif !important;
      }
      h1, h2, h3, .lobby-brand, .lobby-card-title, .lobby-btn-big,
      .hud-pill, .hud-btn, .slot-btn, .hold-btn, .buff-label,
      .bench-header, .overlay-btn, #evo-banner, .rl-choice-name,
      .rarity-badge, .stage-chip, .chapter-pill, .gacha-btn {
        font-family: 'Jua', 'Gowun Dodum', sans-serif !important;
        letter-spacing: 0.3px;
      }

      /* 로비 공용 컴포넌트 스타일 */
      .lobby-toast {
        position: absolute;
        top: 56px;
        left: 50%;
        transform: translateX(-50%) translateY(-10px);
        background: linear-gradient(90deg, #b45309, #eab308, #b45309);
        color: #1f1100;
        border: 2px solid #fef08a;
        border-radius: 999px;
        padding: 5px 14px;
        font-family: 'Jua', sans-serif;
        font-size: 12px;
        white-space: nowrap;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.6);
        opacity: 0;
        pointer-events: none;
        z-index: 45;
        transition: opacity 0.2s, transform 0.25s;
      }
      .lobby-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      /* 1) 전투(챕터/스테이지) 탭 */
      .chapter-strip {
        display: flex;
        gap: 4px;
        overflow-x: auto;
        padding-bottom: 4px;
      }
      .chapter-pill {
        flex-shrink: 0;
        padding: 5px 9px;
        border-radius: 99px;
        border: 1.5px solid rgba(230, 184, 76, 0.4);
        background: rgba(15, 23, 42, 0.85);
        color: #cbd5e1;
        font-size: 11px;
        cursor: pointer;
      }
      .chapter-pill.active {
        background: linear-gradient(180deg, #fbbf24, #d97706);
        color: #231400;
        border-color: #fef08a;
      }

      .chapter-banner {
        border-radius: 12px;
        border: 2px solid rgba(253, 224, 71, 0.55);
        padding: 12px;
        position: relative;
        overflow: hidden;
        min-height: 92px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background-size: cover;
        background-position: center;
      }
      .chapter-banner::before {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(10,14,26,0.35), rgba(10,14,26,0.82));
        z-index: 0;
      }
      .chapter-banner > * { position: relative; z-index: 1; }
      .chapter-banner-title { font-family: 'Jua', sans-serif; font-size: 16px; color: #fef08a; }
      .chapter-banner-sub { font-size: 11px; color: #e2e8f0; margin-top: 2px; }

      .stage-chip {
        border-radius: 10px;
        border: 1.5px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 20, 34, 0.88);
        color: #e2e8f0;
        padding: 7px 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        cursor: pointer;
        font-size: 12px;
      }
      .stage-chip small { font-family: 'Gowun Dodum', sans-serif; font-size: 9px; color: #94a3b8; }
      .stage-chip.boss { border-color: rgba(248, 113, 113, 0.65); background: rgba(69, 10, 10, 0.55); }
      .stage-chip.cleared { border-color: rgba(74, 222, 128, 0.7); }
      .stage-chip.active {
        border-color: #fde047;
        background: linear-gradient(180deg, rgba(245, 158, 11, 0.35), rgba(180, 83, 9, 0.45));
        box-shadow: 0 0 10px rgba(250, 204, 21, 0.45);
        color: #fef08a;
      }

      .stage-info-box {
        background: rgba(12, 16, 28, 0.75);
        border: 1px solid rgba(230, 184, 76, 0.28);
        border-radius: 9px;
        padding: 7px 9px;
        font-size: 11px;
        color: #dbeafe;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }

      .mini-deck-row {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 4px;
      }
      .mini-deck-slot {
        aspect-ratio: 1 / 1;
        border-radius: 8px;
        background: rgba(11, 15, 26, 0.85);
        border: 1.5px solid rgba(230, 184, 76, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        overflow: hidden;
        cursor: pointer;
      }
      .mini-deck-slot canvas { width: 88%; height: 88%; object-fit: contain; }
      .mini-deck-slot .mini-lv {
        position: absolute; bottom: 1px; right: 2px;
        font-size: 8px; font-weight: 900; color: #fde047;
        background: rgba(0,0,0,0.75); padding: 0 2px; border-radius: 3px;
      }

      /* 2) 편성 & 코스튬 탭 */
      .set-bonus-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        font-size: 10.5px;
      }
      .set-pill {
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid #64748b;
        border-radius: 99px;
        padding: 2px 8px;
        color: #cbd5e1;
      }
      .set-pill.active {
        background: rgba(250, 204, 21, 0.22);
        border-color: #fde047;
        color: #fef08a;
        font-weight: 800;
      }

      .animal-roster-item {
        background: rgba(14, 18, 32, 0.85);
        border: 1.5px solid rgba(148, 163, 184, 0.26);
        border-radius: 10px;
        padding: 7px;
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .animal-roster-item.in-deck {
        border-color: #4ade80;
        background: rgba(20, 42, 34, 0.55);
      }
      .animal-roster-item.locked {
        opacity: 0.52;
        filter: grayscale(0.7);
      }
      .roster-thumb {
        width: 48px;
        height: 48px;
        border-radius: 9px;
        background: #0d1220;
        border: 1.5px solid rgba(230, 184, 76, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        overflow: hidden;
      }
      .roster-thumb canvas { width: 92%; height: 92%; object-fit: contain; }
      .roster-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .roster-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        font-size: 12px;
        font-weight: 800;
      }
      .roster-desc {
        font-size: 10px;
        color: #94a3b8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .roster-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: wrap;
        margin-top: 2px;
      }

      .mini-btn {
        border-radius: 6px;
        border: 1px solid #64748b;
        background: #334155;
        color: #f8fafc;
        font-size: 10px;
        font-weight: 800;
        padding: 3px 7px;
        cursor: pointer;
        white-space: nowrap;
      }
      .mini-btn.green { background: #047857; border-color: #34d399; }
      .mini-btn.red { background: #991b1b; border-color: #f87171; }
      .mini-btn.gold { background: #b45309; border-color: #fde047; color: #fffbeb; }
      .mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      .costume-select {
        background: #0f172a;
        color: #fde68a;
        border: 1px solid rgba(230, 184, 76, 0.5);
        border-radius: 6px;
        font-size: 10px;
        padding: 2.5px 4px;
        max-width: 112px;
      }

      /* 3) 아지 본체 관리 탭 */
      .aji-hero-stage {
        display: flex;
        align-items: center;
        gap: 12px;
        background: radial-gradient(circle at 30% 40%, rgba(250, 204, 21, 0.16), rgba(15, 20, 34, 0.85));
        border: 1.5px solid rgba(253, 224, 71, 0.45);
        border-radius: 12px;
        padding: 10px;
      }
      .aji-portrait-box {
        width: 92px;
        height: 92px;
        border-radius: 14px;
        background: rgba(10, 14, 24, 0.78);
        border: 2px solid #e6b84c;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
      }
      .aji-portrait-box img, .aji-portrait-box canvas {
        width: 92%;
        height: 92%;
        object-fit: contain;
        animation: idleBob 1.5s ease-in-out infinite;
      }
      .aji-stat-list {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 11.5px;
      }
      .aji-upg-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        background: rgba(12, 16, 28, 0.75);
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 9px;
        padding: 7px 9px;
      }
      .aji-cos-tile {
        background: rgba(14, 18, 32, 0.85);
        border: 1.5px solid rgba(148, 163, 184, 0.3);
        border-radius: 10px;
        padding: 6px 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
        cursor: pointer;
        text-align: center;
      }
      .aji-cos-tile.equipped {
        border-color: #fde047;
        background: rgba(250, 204, 21, 0.2);
        box-shadow: 0 0 10px rgba(250, 204, 21, 0.35);
      }
      .aji-cos-tile.locked { opacity: 0.55; }
      .aji-cos-thumb {
        width: 48px;
        height: 48px;
        border-radius: 8px;
        background: #0b101d;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .aji-cos-thumb img { width: 100%; height: 100%; object-fit: contain; }

      /* 4) 강아지 앨범 20장 탭 */
      .album-card {
        background: #f8fafc;
        color: #1e293b;
        border-radius: 8px;
        padding: 4px 4px 7px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        cursor: pointer;
        box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45);
        transition: transform 0.12s;
      }
      .album-card:active { transform: scale(0.96); }
      .album-card.locked {
        background: #1e293b;
        color: #94a3b8;
        border: 1px dashed #475569;
      }
      .album-photo-box {
        width: 100%;
        aspect-ratio: 1 / 1;
        border-radius: 5px;
        background: #0f172a;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        font-size: 20px;
      }
      .album-photo-box img { width: 100%; height: 100%; object-fit: cover; }
      .album-caption {
        font-size: 9.5px;
        font-weight: 800;
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* 5) 상점 & 가챠 탭 */
      .gacha-box {
        background: rgba(14, 18, 32, 0.85);
        border: 1.5px solid rgba(230, 184, 76, 0.35);
        border-radius: 11px;
        padding: 9px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .gacha-btn-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }
      .gacha-btn {
        border-radius: 9px;
        border: 1.5px solid #7dd3fc;
        background: linear-gradient(180deg, #0284c7, #0c4a6e);
        color: #fff;
        padding: 7px 6px;
        font-size: 11.5px;
        cursor: pointer;
      }
      .gacha-btn.ten {
        border-color: #fde047;
        background: linear-gradient(180deg, #d97706, #92400e);
        color: #fffbeb;
      }
      .gacha-btn:disabled { opacity: 0.45; cursor: not-allowed; }

      .pity-bar-wrap {
        height: 12px;
        background: #0b101d;
        border: 1px solid rgba(250, 204, 21, 0.45);
        border-radius: 99px;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .pity-fill {
        position: absolute; left: 0; top: 0; bottom: 0;
        background: linear-gradient(90deg, #a855f7, #facc15);
      }
      .pity-text {
        position: relative; z-index: 2;
        font-size: 9px; font-weight: 800; color: #fff;
        text-shadow: 0 1px 2px #000;
      }

      .gacha-results-grid {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 4px;
      }
      .gacha-res-chip {
        background: #0f172a;
        border: 1.5px solid #64748b;
        border-radius: 7px;
        padding: 4px 2px;
        text-align: center;
        font-size: 9px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
      }
      .gacha-res-chip.common { border-color: #4ade80; }
      .gacha-res-chip.rare { border-color: #38bdf8; }
      .gacha-res-chip.epic { border-color: #c084fc; box-shadow: 0 0 6px rgba(192,132,252,0.4); }
      .gacha-res-chip.legendary { border-color: #facc15; box-shadow: 0 0 8px rgba(250,204,21,0.65); }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. 로비 상태 & 토스트 알림
     ========================================================================== */
  const Lobby = {
    currentTab: 'stage',
    lastGachaTitle: '',
    lastGachaResults: [],
    albumPreviewAll: false,
    toastEl: null,

    showToast(msg) {
      if (!this.toastEl) {
        this.toastEl = document.createElement('div');
        this.toastEl.className = 'lobby-toast';
        const lobbyScreen = document.getElementById('screen-lobby');
        if (lobbyScreen) lobbyScreen.appendChild(this.toastEl);
      }
      if (!this.toastEl) return;
      this.toastEl.textContent = msg;
      this.toastEl.classList.add('show');
      clearTimeout(this.toastEl._t);
      this.toastEl._t = setTimeout(() => this.toastEl.classList.remove('show'), 1900);
    },

    open(tab = null) {
      if (tab) this.currentTab = tab;
      const sb = document.getElementById('screen-battle');
      const sl = document.getElementById('screen-lobby');
      if (sb) sb.classList.remove('active');
      if (sl) sl.classList.add('active');
      if (AJI.Battle && AJI.Battle.state) {
        AJI.Battle.state.paused = true;
      }
      this.updateTabButtons();
      this.render();
    },

    closeToBattle() {
      const sb = document.getElementById('screen-battle');
      const sl = document.getElementById('screen-lobby');
      if (sl) sl.classList.remove('active');
      if (sb) sb.classList.add('active');
      if (AJI.Battle && AJI.Battle.state) {
        const s = AJI.Battle.state;
        if (!s.gameOver && !s.victory && !s.rlOpen) {
          s.paused = false;
          const ov = document.getElementById('map-overlay');
          if (ov) ov.classList.remove('visible');
          const pBtn = document.getElementById('btn-pause');
          if (pBtn) { pBtn.classList.remove('paused'); pBtn.textContent = '⏸ 일시정지'; }
        }
        AJI.Battle.updateHUD();
      }
    },

    updateTabButtons() {
      document.querySelectorAll('#lobby-nav .lobby-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === this.currentTab);
      });
    },

    renderTopBar() {
      const d = AJI.Save.data;
      const cEl = document.getElementById('lobby-aji-coin');
      const gEl = document.getElementById('lobby-gem');
      if (cEl) cEl.textContent = Math.floor(d.ajiCoin).toLocaleString();
      if (gEl) gEl.textContent = Math.floor(d.gem).toLocaleString();
    },

    render() {
      this.renderTopBar();
      const body = document.getElementById('lobby-content');
      if (!body) return;
      body.innerHTML = '';

      if (this.currentTab === 'stage') this.renderStageTab(body);
      else if (this.currentTab === 'team') this.renderTeamTab(body);
      else if (this.currentTab === 'aji') this.renderAjiTab(body);
      else if (this.currentTab === 'album') this.renderAlbumTab(body);
      else if (this.currentTab === 'shop') this.renderShopTab(body);
    },

    /* ========================================================================
       TAB 1: 전투 (1~10챕터 × 1~8스테이지 선택 & 원정 출발)
       ======================================================================== */
    renderStageTab(body) {
      const d = AJI.Save.data;
      const ch = d.selectedChapter || 1;
      const st = d.selectedStage || 1;
      const chInfo = AJI.CHAPTERS[ch - 1];
      const stCfg = AJI.getStageConfig(ch, st);

      // 1) 챕터 선택 카드
      const chCard = document.createElement('div');
      chCard.className = 'lobby-card';

      const chTitle = document.createElement('div');
      chTitle.className = 'lobby-card-title';
      chTitle.innerHTML = `<span>🗺️ 챕터 선택 (1~10)</span><span style="font-size:10.5px; color:#93c5fd;">Ch.${ch} ${chInfo.title}</span>`;
      chCard.appendChild(chTitle);

      const strip = document.createElement('div');
      strip.className = 'chapter-strip';
      AJI.CHAPTERS.forEach(item => {
        const pill = document.createElement('button');
        pill.className = 'chapter-pill' + (item.ch === ch ? ' active' : '');
        pill.textContent = `Ch.${item.ch}`;
        pill.onclick = () => {
          d.selectedChapter = item.ch;
          AJI.Save.save();
          this.render();
        };
        strip.appendChild(pill);
      });
      chCard.appendChild(strip);

      // 챕터 배너 (내 bg_chXX.png 있으면 배경으로 자동 표시)
      const banner = document.createElement('div');
      banner.className = 'chapter-banner';
      const bgImg = AJI.Assets.getBg(ch);
      if (bgImg) {
        banner.style.backgroundImage = `url("${bgImg.src}")`;
      } else {
        banner.style.background = `linear-gradient(135deg, ${chInfo.bgColor[0]}, ${chInfo.bgColor[1]})`;
      }
      banner.innerHTML = `
        <div>
          <div class="chapter-banner-title">Ch.${ch}. ${chInfo.title}</div>
          <div class="chapter-banner-sub">👹 보스: ${chInfo.bossName} (4·8스테이지)</div>
        </div>
        <div style="font-size:10.5px; color:#fde68a;">📸 앨범 보상: ${chInfo.album.join(' / ')}</div>
      `;
      chCard.appendChild(banner);
      body.appendChild(chCard);

      // 2) 세부 스테이지 1~8 선택 카드
      const stCard = document.createElement('div');
      stCard.className = 'lobby-card';
      stCard.innerHTML = `<div class="lobby-card-title"><span>🚩 세부 스테이지 (1~8)</span><span style="font-size:10px; color:#fca5a5;">4·8: 중앙 보스전</span></div>`;

      const stGrid = document.createElement('div');
      stGrid.className = 'lobby-grid-4';
      for (let s = 1; s <= 8; s++) {
        const code = `${ch}-${s}`;
        const isBoss = s === 4 || s === 8;
        const cleared = Boolean(d.clearedStages[code]);
        const btn = document.createElement('button');
        btn.className = 'stage-chip' + (isBoss ? ' boss' : '') + (cleared ? ' cleared' : '') + (s === st ? ' active' : '');
        const tag = s === 8 ? '👑 최종' : (s === 4 ? '👹 중간' : (cleared ? '✅ 완료' : '일반'));
        btn.innerHTML = `<span>${code}</span><small>${tag}</small>`;
        btn.onclick = () => {
          d.selectedStage = s;
          AJI.Save.save();
          this.render();
        };
        stGrid.appendChild(btn);
      }
      stCard.appendChild(stGrid);

      const infoBox = document.createElement('div');
      infoBox.className = 'stage-info-box';
      infoBox.innerHTML = `
        <div><strong>선택 스테이지:</strong> ${stCfg.stageCode} ${stCfg.isBoss ? `(${stCfg.bossName} 타임어택!)` : '(30웨이브 돌파)'}</div>
        <div>🔒 초기 잠긴 칸: <strong>${stCfg.lockedIndices.length}칸</strong> (해금 ${stCfg.baseUnlockCost}G~) · 💰 시작 골드: <strong>${stCfg.startGold + AJI.getOutgameBonuses().startGoldBonus}G</strong></div>
        <div>🎁 클리어 보상: <strong>🪙 아지코인 +${stCfg.clearAjiCoin}</strong>${stCfg.albumPhotoNum > 0 ? ` · <strong style="color:#fde047;">📸 강아지 앨범 #${stCfg.albumPhotoNum}</strong>` : ''}</div>
      `;
      stCard.appendChild(infoBox);

      // 출전팀 7마리 요약
      const deckWrap = document.createElement('div');
      deckWrap.innerHTML = `<div style="font-size:10.5px; color:#fde68a; font-weight:800; margin-bottom:4px;">🐾 현재 출전팀 (7마리) — 클릭 시 편성 이동</div>`;
      const deckRow = document.createElement('div');
      deckRow.className = 'mini-deck-row';
      d.deck.forEach(aid => {
        const slot = document.createElement('div');
        slot.className = 'mini-deck-slot';
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 38));
        const lv = (d.ownedAnimals[aid] && d.ownedAnimals[aid].level) || 1;
        const badge = document.createElement('span');
        badge.className = 'mini-lv';
        badge.textContent = `Lv.${lv}`;
        slot.appendChild(badge);
        slot.onclick = () => { this.currentTab = 'team'; this.updateTabButtons(); this.render(); };
        deckRow.appendChild(slot);
      });
      deckWrap.appendChild(deckRow);
      stCard.appendChild(deckWrap);

      const startBtn = document.createElement('button');
      startBtn.className = 'lobby-btn-big';
      startBtn.textContent = `⚔️ ${stCfg.stageCode} 원정 출발!`;
      startBtn.onclick = () => {
        if (AJI.Battle && typeof AJI.Battle.startStage === 'function') {
          AJI.Battle.startStage(ch, st, false);
        }
      };
      stCard.appendChild(startBtn);

      const resumeBtn = document.createElement('button');
      resumeBtn.className = 'mini-btn';
      resumeBtn.style.cssText = 'width:100%; padding:7px; font-size:11px;';
      resumeBtn.textContent = '▶ 진행 중이던 전투 화면으로 바로 복귀';
      resumeBtn.onclick = () => this.closeToBattle();
      stCard.appendChild(resumeBtn);

      body.appendChild(stCard);
    },

    /* ========================================================================
       TAB 2: 출전팀 7마리 편성, 카드 레벨업 & 동물별 코스튬 세트 효과
       ======================================================================== */
    getThemeCounts() {
      const d = AJI.Save.data;
      const counts = {};
      if (d.equippedAjiCostume) {
        counts[d.equippedAjiCostume] = (counts[d.equippedAjiCostume] || 0) + 1;
      }
      d.deck.forEach(aid => {
        const oa = d.ownedAnimals[aid];
        if (oa && oa.costume) {
          counts[oa.costume] = (counts[oa.costume] || 0) + 1;
        }
      });
      return counts;
    },

    renderTeamTab(body) {
      const d = AJI.Save.data;

      // 1) 현재 출전 7마리 + 세트 효과 카드
      const topCard = document.createElement('div');
      topCard.className = 'lobby-card';
      topCard.innerHTML = `<div class="lobby-card-title"><span>🐾 출전팀 편성 (${d.deck.length}/7)</span><span style="font-size:10px; color:#93c5fd;">스테이지 중 교체 불가</span></div>`;

      const deckRow = document.createElement('div');
      deckRow.className = 'mini-deck-row';
      d.deck.forEach(aid => {
        const slot = document.createElement('div');
        slot.className = 'mini-deck-slot';
        slot.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 38));
        const lv = (d.ownedAnimals[aid] && d.ownedAnimals[aid].level) || 1;
        const badge = document.createElement('span');
        badge.className = 'mini-lv';
        badge.textContent = `Lv.${lv}`;
        slot.appendChild(badge);
        deckRow.appendChild(slot);
      });
      topCard.appendChild(deckRow);

      // 코스튬 세트 효과 표시
      const counts = this.getThemeCounts();
      const setStrip = document.createElement('div');
      setStrip.className = 'set-bonus-strip';
      const activeKeys = Object.keys(counts);
      if (activeKeys.length === 0) {
        setStrip.innerHTML = `<span class="set-pill">👗 장착된 코스튬 세트 없음 (2/4/6 동일 테마 착용 시 발동)</span>`;
      } else {
        activeKeys.forEach(tid => {
          const theme = AJI.COSTUME_THEMES.find(t => t.id === tid);
          const cnt = counts[tid];
          const pill = document.createElement('span');
          pill.className = 'set-pill' + (cnt >= 2 ? ' active' : '');
          let bonusStr = cnt >= 6 ? '6세트 활성!' : (cnt >= 4 ? '4세트 활성!' : (cnt >= 2 ? '2세트 활성!' : '1/2'));
          pill.textContent = `${theme ? theme.name : tid} (${cnt}명 · ${bonusStr})`;
          setStrip.appendChild(pill);
        });
      }
      topCard.appendChild(setStrip);
      body.appendChild(topCard);

      // 2) 전체 15종 동물 로스터 카드
      const listCard = document.createElement('div');
      listCard.className = 'lobby-card';
      const ownedCount = Object.keys(d.ownedAnimals).length;
      listCard.innerHTML = `<div class="lobby-card-title"><span>📋 전체 동물 도감 (${ownedCount}/15 보유)</span><span style="font-size:10px; color:#fde68a;">중복 카드로 레벨업!</span></div>`;

      const ownedCosIds = Object.keys(d.ownedCostumes);

      AJI.ANIMAL_IDS.forEach(aid => {
        const def = AJI.ANIMALS[aid];
        const oa = d.ownedAnimals[aid];
        const inDeck = d.deck.includes(aid);

        const row = document.createElement('div');
        row.className = 'animal-roster-item' + (inDeck ? ' in-deck' : '') + (!oa ? ' locked' : '');

        const thumb = document.createElement('div');
        thumb.className = 'roster-thumb';
        thumb.appendChild(AJI.Sprites.createSymbolCanvas(aid, 1, 44));
        row.appendChild(thumb);

        const info = document.createElement('div');
        info.className = 'roster-info';

        const elemCls = def.element === 'Magic' ? 'elem-magic' : (def.element === 'Utility' ? 'elem-util' : 'elem-phys');
        const lvText = oa ? `Lv.${oa.level} (카드 ${oa.cards}/${oa.level * 5})` : '🔒 미보유';

        info.innerHTML = `
          <div class="roster-top">
            <span>${def.name} <span class="elem-badge ${elemCls}">${def.elementKo}</span></span>
            <span style="color:#fde047; font-size:10.5px;">${lvText}</span>
          </div>
          <div class="roster-desc">${def.desc}</div>
        `;

        const actions = document.createElement('div');
        actions.className = 'roster-actions';

        if (oa) {
          // 편성/해제 버튼
          const deckBtn = document.createElement('button');
          deckBtn.className = 'mini-btn ' + (inDeck ? 'red' : 'green');
          deckBtn.textContent = inDeck ? '출전 해제' : '출전 편성';
          deckBtn.onclick = () => {
            if (inDeck) {
              if (d.deck.length <= 1) { this.showToast('최소 1마리는 편성해야 합니다!'); return; }
              d.deck = d.deck.filter(x => x !== aid);
            } else {
              if (d.deck.length >= 7) {
                this.showToast('7마리가 가득 찼습니다! 먼저 1마리를 해제해 주세요.');
                return;
              }
              d.deck.push(aid);
            }
            AJI.Save.save();
            this.render();
          };
          actions.appendChild(deckBtn);

          // 카드 레벨업 버튼
          const needCards = oa.level * 5;
          const needCoin = oa.level * 60;
          const canLvUp = oa.cards >= needCards && d.ajiCoin >= needCoin;
          const lvBtn = document.createElement('button');
          lvBtn.className = 'mini-btn gold';
          lvBtn.disabled = !canLvUp;
          lvBtn.textContent = `⬆️ LvUP (${needCoin}🪙)`;
          lvBtn.onclick = () => {
            if (oa.cards < needCards || d.ajiCoin < needCoin) return;
            oa.cards -= needCards;
            d.ajiCoin -= needCoin;
            oa.level++;
            AJI.Save.save();
            this.showToast(`🎉 ${def.name} 카드 Lv.${oa.level} 달성! (기본 공격력 영구 상승)`);
            this.render();
          };
          actions.appendChild(lvBtn);

          // 코스튬 선택 드롭다운
          const sel = document.createElement('select');
          sel.className = 'costume-select';
          sel.innerHTML = `<option value="">👗 코스튬 없음</option>`;
          ownedCosIds.forEach(cid => {
            const theme = AJI.COSTUME_THEMES.find(t => t.id === cid);
            const cLv = d.ownedCostumes[cid].level || 1;
            const opt = document.createElement('option');
            opt.value = cid;
            opt.textContent = `${theme ? theme.name : cid} Lv.${cLv}`;
            if (oa.costume === cid) opt.selected = true;
            sel.appendChild(opt);
          });
          sel.onchange = () => {
            oa.costume = sel.value;
            AJI.Save.save();
            this.showToast(`${def.name} 코스튬 변경 완료!`);
            this.render();
          };
          actions.appendChild(sel);
        } else {
          const lockTxt = document.createElement('span');
          lockTxt.style.cssText = 'font-size:10px; color:#94a3b8;';
          lockTxt.textContent = '🎁 상점 동물 뽑기에서 해금 가능';
          actions.appendChild(lockTxt);
        }

        info.appendChild(actions);
        row.appendChild(info);
        listCard.appendChild(row);
      });

      body.appendChild(listCard);
    },

    /* ========================================================================
       TAB 3: 아지 본체 영구 강화 & 아지 전용 코스튬 옷장
       ======================================================================== */
    renderAjiTab(body) {
      const d = AJI.Save.data;
      const bonus = AJI.getOutgameBonuses();

      // 1) 아지 대형 프리뷰 & 종합 스탯
      const heroCard = document.createElement('div');
      heroCard.className = 'lobby-card';

      const curCosTheme = AJI.COSTUME_THEMES.find(t => t.id === d.equippedAjiCostume);
      heroCard.innerHTML = `<div class="lobby-card-title"><span>👑 대장 아지 본체</span><span style="font-size:10.5px; color:#fde047;">${curCosTheme ? `착용: ${curCosTheme.name}` : '기본 왕관 아지'}</span></div>`;

      const stage = document.createElement('div');
      stage.className = 'aji-hero-stage';

      const portrait = document.createElement('div');
      portrait.className = 'aji-portrait-box';
      const ajiImg = AJI.Assets.getAji();
      if (ajiImg) {
        const im = document.createElement('img');
        im.src = ajiImg.src;
        portrait.appendChild(im);
      } else {
        const c = document.createElement('canvas');
        c.width = 88; c.height = 88;
        const g = c.getContext('2d');
        g.translate(44, 74);
        AJI.Sprites.drawDefaultAji(g, 74);
        portrait.appendChild(c);
      }
      stage.appendChild(portrait);

      const statBox = document.createElement('div');
      statBox.className = 'aji-stat-list';
      statBox.innerHTML = `
        <div>❤️ 최대 체력: <strong style="color:#ff85a2;">${100 + bonus.ajiMaxHpBonus}</strong></div>
        <div>🐾 젤리 고정 피해: <strong style="color:#fde047;">기본 +${bonus.ajiDmgBonus}</strong> ${bonus.ajiDmgPct > 0 ? `(+${Math.round(bonus.ajiDmgPct * 100)}%)` : ''}</div>
        <div>📣 액티브 버프 보너스: <strong style="color:#7dd3fc;">+${Math.round(bonus.ajiBuffBonus * 100)}%</strong></div>
        <div>✨ 전체 영구 공격력: <strong style="color:#4ade80;">+${Math.round(bonus.allDmgPct * 100)}%</strong> · 공속 <strong>+${Math.round(bonus.allSpdPct * 100)}%</strong></div>
      `;
      stage.appendChild(statBox);
      heroCard.appendChild(stage);
      body.appendChild(heroCard);

      // 2) 아지코인 영구 강화 3종
      const upgCard = document.createElement('div');
      upgCard.className = 'lobby-card';
      upgCard.innerHTML = `<div class="lobby-card-title"><span>⚒️ 아지 영구 강화 (아지코인 사용)</span><span style="font-size:10.5px; color:#ffd95e;">보유 ${Math.floor(d.ajiCoin)}🪙</span></div>`;

      const specs = [
        { key: 'ajiHpLv',   label: '❤️ 아지 최대 체력',     desc: '레벨당 아지 본체 HP +15',      cost: 80 + (d.ajiHpLv - 1) * 50 },
        { key: 'ajiDmgLv',  label: '🐾 마법 젤리 고정 피해', desc: '레벨당 방어무시 피해 +4',      cost: 80 + (d.ajiDmgLv - 1) * 50 },
        { key: 'ajiBuffLv', label: '📣 액티브 버프 효율',    desc: '레벨당 공/공속 버프 +5% 추가', cost: 100 + (d.ajiBuffLv - 1) * 60 }
      ];

      specs.forEach(sp => {
        const row = document.createElement('div');
        row.className = 'aji-upg-row';
        row.innerHTML = `
          <div>
            <div style="font-size:12px; font-weight:800;">${sp.label} <span style="color:#fde047;">Lv.${d[sp.key]}</span></div>
            <div style="font-size:10px; color:#94a3b8;">${sp.desc}</div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = 'mini-btn gold';
        btn.style.padding = '5px 10px';
        btn.disabled = d.ajiCoin < sp.cost;
        btn.textContent = `강화 ${sp.cost}🪙`;
        btn.onclick = () => {
          if (d.ajiCoin < sp.cost) return;
          d.ajiCoin -= sp.cost;
          d[sp.key]++;
          AJI.Save.save();
          this.showToast(`✨ ${sp.label} Lv.${d[sp.key]} 강화 완료!`);
          this.render();
        };
        row.appendChild(btn);
        upgCard.appendChild(row);
      });
      body.appendChild(upgCard);

      // 3) 아지 전용 코스튬 옷장 (사용자 aji_테마.png 완성본 자동 인식!)
      const cosCard = document.createElement('div');
      cosCard.className = 'lobby-card';
      cosCard.innerHTML = `<div class="lobby-card-title"><span>👗 아지 전용 코스튬 옷장</span><span style="font-size:10px; color:#93c5fd;">aji_테마.png 자동 표시</span></div>`;

      const cosGrid = document.createElement('div');
      cosGrid.className = 'lobby-grid-3';

      // 기본 아지 슬롯
      const baseTile = document.createElement('div');
      baseTile.className = 'aji-cos-tile' + (!d.equippedAjiCostume ? ' equipped' : '');
      const baseThumb = document.createElement('div');
      baseThumb.className = 'aji-cos-thumb';
      if (AJI.Assets.folder.common.aji) {
        const im = document.createElement('img');
        im.src = AJI.Assets.folder.common.aji.src;
        baseThumb.appendChild(im);
      } else {
        baseThumb.textContent = '🐶';
      }
      baseTile.appendChild(baseThumb);
      baseTile.innerHTML += `<div style="font-size:10.5px; font-weight:800;">기본 아지</div><div style="font-size:9px; color:#4ade80;">${!d.equippedAjiCostume ? '착용중' : '기본 보유'}</div>`;
      baseTile.onclick = () => {
        d.equippedAjiCostume = '';
        AJI.Save.save();
        this.showToast('기본 왕관 아지로 변경했습니다!');
        this.render();
      };
      cosGrid.appendChild(baseTile);

      // 9종 테마 코스튬
      AJI.COSTUME_THEMES.forEach(t => {
        const owned = d.ownedCostumes[t.id];
        const hasPng = Boolean(AJI.Assets.folder.ajiCostumes[t.id]);
        const isEq = d.equippedAjiCostume === t.id;
        // 상점에서 뽑았거나 내 images 폴더에 완성본 PNG가 들어있는 경우 바로 착용 테스트 가능!
        const canEquip = Boolean(owned || hasPng);

        const tile = document.createElement('div');
        tile.className = 'aji-cos-tile' + (isEq ? ' equipped' : '') + (!canEquip ? ' locked' : '');

        const thumb = document.createElement('div');
        thumb.className = 'aji-cos-thumb';
        if (hasPng) {
          const im = document.createElement('img');
          im.src = AJI.Assets.folder.ajiCostumes[t.id].src;
          thumb.appendChild(im);
        } else {
          thumb.innerHTML = `<span style="font-size:18px;">${canEquip ? '👑' : '🔒'}</span>`;
        }
        tile.appendChild(thumb);

        const rColor = (RARITY_KO[t.rarity] && RARITY_KO[t.rarity].color) || '#fff';
        const subText = isEq
          ? '✅ 착용중'
          : (owned ? `Lv.${owned.level} 보유` : (hasPng ? '🖼️ PNG감지(착용가능)' : '상점 뽑기'));

        const nameDiv = document.createElement('div');
        nameDiv.style.cssText = `font-size:10.5px; font-weight:800; color:${rColor};`;
        nameDiv.textContent = t.name;

        const subDiv = document.createElement('div');
        subDiv.style.cssText = 'font-size:8.5px; color:#cbd5e1;';
        subDiv.textContent = subText;

        tile.appendChild(nameDiv);
        tile.appendChild(subDiv);

        tile.onclick = () => {
          if (!canEquip) {
            this.showToast(`상점 코스튬 뽑기에서 [${t.name}]을 먼저 획득해 주세요!`);
            return;
          }
          d.equippedAjiCostume = t.id;
          AJI.Save.save();
          this.showToast(`👑 아지 [${t.name}] 코스튬 착용!`);
          this.render();
        };
        cosGrid.appendChild(tile);
      });

      cosCard.appendChild(cosGrid);
      body.appendChild(cosCard);
    },

    /* ========================================================================
       TAB 4: 강아지 앨범 (실제 반려견 사진 20장 컬렉션)
       ======================================================================== */
    openAlbumViewer(photo) {
      const modal = document.getElementById('album-viewer-modal');
      const titleEl = document.getElementById('album-viewer-title');
      const bodyEl = document.getElementById('album-viewer-body');
      if (!modal || !bodyEl) return;

      if (titleEl) titleEl.textContent = `📸 #${photo.num} ${photo.title}`;
      bodyEl.innerHTML = '';

      const frame = document.createElement('div');
      frame.style.cssText = 'width:100%; max-width:300px; background:#f8fafc; color:#1e293b; border-radius:12px; padding:10px 10px 14px; text-align:center; box-shadow:0 10px 30px rgba(0,0,0,0.65);';

      const img = document.createElement('img');
      img.src = photo.file;
      img.style.cssText = 'width:100%; aspect-ratio:1/1; object-fit:cover; border-radius:8px; background:#0f172a; display:block;';
      img.onerror = () => {
        img.replaceWith(Object.assign(document.createElement('div'), {
          style: 'width:100%; aspect-ratio:1/1; border-radius:8px; background:linear-gradient(135deg,#1e293b,#312e81); color:#fde68a; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:14px;',
          innerHTML: `<div style="font-size:44px;">🐶📸</div><div style="font-size:13px; font-weight:800;">${photo.title}</div><div style="font-size:10.5px; color:#cbd5e1;">GitHub의 <strong>${photo.file}</strong> 위치에 실제 강아지 사진을 넣으면 이곳에 크게 표시됩니다!</div>`
        }));
      };

      const cap = document.createElement('div');
      cap.style.cssText = 'margin-top:8px; font-size:13px; font-weight:900;';
      cap.textContent = `Ch.${photo.chapter}-${photo.stage} 클리어 기념 · ${photo.title}`;

      frame.appendChild(img);
      frame.appendChild(cap);
      bodyEl.appendChild(frame);
      modal.classList.add('open');
    },

    renderAlbumTab(body) {
      const d = AJI.Save.data;
      const unlockedCount = Object.keys(d.unlockedAlbums).filter(k => d.unlockedAlbums[k]).length;

      const card = document.createElement('div');
      card.className = 'lobby-card';

      const header = document.createElement('div');
      header.className = 'lobby-card-title';
      header.innerHTML = `<span>📸 강아지 앨범 (${unlockedCount} / 20)</span>`;

      const prevToggle = document.createElement('button');
      prevToggle.className = 'mini-btn ' + (this.albumPreviewAll ? 'gold' : '');
      prevToggle.textContent = this.albumPreviewAll ? '🔓 미리보기 ON' : '👁️ 테스트 미리보기';
      prevToggle.onclick = () => {
        this.albumPreviewAll = !this.albumPreviewAll;
        this.render();
      };
      header.appendChild(prevToggle);
      card.appendChild(header);

      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:10.5px; color:#cbd5e1;';
      hint.textContent = '각 챕터의 4스테이지(중간보스)와 8스테이지(최종보스)를 클리어하면 실제 강아지 사진이 해금됩니다!';
      card.appendChild(hint);

      const grid = document.createElement('div');
      grid.className = 'lobby-grid-3';

      AJI.ALBUM_PHOTOS.forEach(photo => {
        const unlocked = Boolean(d.unlockedAlbums[photo.num] || this.albumPreviewAll);
        const el = document.createElement('div');
        el.className = 'album-card' + (unlocked ? '' : ' locked');

        const box = document.createElement('div');
        box.className = 'album-photo-box';

        if (unlocked) {
          const im = document.createElement('img');
          im.src = photo.file;
          im.onerror = () => {
            box.innerHTML = `<span style="font-size:22px;">🐶</span>`;
          };
          box.appendChild(im);
        } else {
          box.innerHTML = `<span style="font-size:18px;">🔒</span>`;
        }

        const cap = document.createElement('div');
        cap.className = 'album-caption';
        cap.textContent = unlocked ? `#${photo.num} ${photo.title}` : `${photo.chapter}-${photo.stage} 보스`;

        el.appendChild(box);
        el.appendChild(cap);
        el.onclick = () => {
          if (!unlocked) {
            this.showToast(`Ch.${photo.chapter}-${photo.stage} 보스를 처치하면 해금됩니다!`);
            return;
          }
          this.openAlbumViewer(photo);
        };
        grid.appendChild(el);
      });

      card.appendChild(grid);
      body.appendChild(card);
    },

    /* ========================================================================
       TAB 5: 상점 (3종 가챠 + 50회 천장 + 확정 구매 + 스탬프 교환소)
       ======================================================================== */
    rollRarity4(pityCount) {
      if (pityCount >= 49) return 'legendary'; // 50회 천장 확정!
      const r = Math.random() * 100;
      if (r < 3) return 'legendary';
      if (r < 15) return 'epic';
      if (r < 45) return 'rare';
      return 'common';
    },

    doAnimalGacha(count) {
      const d = AJI.Save.data;
      const cost = count === 10 ? 450 : 50;
      if (d.gem < cost) { this.showToast(`보석이 부족합니다! (${cost}💎 필요)`); return; }

      d.gem -= cost;
      d.stamp += count;
      const results = [];

      for (let i = 0; i < count; i++) {
        const aid = AJI.ANIMAL_IDS[Math.floor(Math.random() * AJI.ANIMAL_IDS.length)];
        const def = AJI.ANIMALS[aid];
        const isNew = !d.ownedAnimals[aid];
        if (isNew) {
          d.ownedAnimals[aid] = { level: 1, cards: 1, costume: '' };
        } else {
          d.ownedAnimals[aid].cards += 1;
        }
        results.push({
          rarity: isNew ? 'epic' : 'common',
          icon: '🐾',
          name: def.name,
          tag: isNew ? 'NEW!' : '+1카드'
        });
      }

      AJI.Save.save();
      this.lastGachaTitle = `🐾 동물 뽑기 ${count}회 결과 (스탬프 +${count})`;
      this.lastGachaResults = results;
      this.render();
    },

    doCostumeGacha(count) {
      const d = AJI.Save.data;
      const cost = count === 10 ? 720 : 80;
      if (d.gem < cost) { this.showToast(`보석이 부족합니다! (${cost}💎 필요)`); return; }

      d.gem -= cost;
      d.stamp += count;
      const results = [];

      for (let i = 0; i < count; i++) {
        const rarity = this.rollRarity4(d.costumePity);
        if (rarity === 'legendary') d.costumePity = 0;
        else d.costumePity++;

        const pool = AJI.COSTUME_THEMES.filter(t => t.rarity === rarity);
        const pick = pool[Math.floor(Math.random() * pool.length)] || AJI.COSTUME_THEMES[0];

        const isNew = !d.ownedCostumes[pick.id];
        if (isNew) {
          d.ownedCostumes[pick.id] = { level: 1, count: 1 };
        } else {
          d.ownedCostumes[pick.id].count++;
          d.ownedCostumes[pick.id].level++;
        }
        results.push({
          rarity: pick.rarity,
          icon: '👗',
          name: pick.name,
          tag: isNew ? 'NEW!' : `Lv.${d.ownedCostumes[pick.id].level}↑`
        });
      }

      AJI.Save.save();
      this.lastGachaTitle = `👗 코스튬 뽑기 ${count}회 결과 (스탬프 +${count})`;
      this.lastGachaResults = results;
      this.render();
    },

    doTreasureGacha(count) {
      const d = AJI.Save.data;
      const cost = count === 10 ? 720 : 80;
      if (d.gem < cost) { this.showToast(`보석이 부족합니다! (${cost}💎 필요)`); return; }

      d.gem -= cost;
      d.stamp += count;
      const results = [];

      for (let i = 0; i < count; i++) {
        const rarity = this.rollRarity4(d.treasurePity);
        if (rarity === 'legendary') d.treasurePity = 0;
        else d.treasurePity++;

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
          rarity: pick.rarity,
          icon: pick.icon,
          name: pick.name.slice(0, 6),
          tag: isNew ? 'NEW!' : `Lv.${d.ownedTreasures[pick.id].level}↑`
        });
      }

      AJI.Save.save();
      this.lastGachaTitle = `🧸 애착보물 뽑기 ${count}회 결과 (스탬프 +${count})`;
      this.lastGachaResults = results;
      this.render();
    },

    renderShopTab(body) {
      const d = AJI.Save.data;

      // 최근 뽑기 결과 카드
      if (this.lastGachaResults.length > 0) {
        const resCard = document.createElement('div');
        resCard.className = 'lobby-card';
        resCard.innerHTML = `<div class="lobby-card-title"><span>🎉 ${this.lastGachaTitle}</span></div>`;
        const grid = document.createElement('div');
        grid.className = 'gacha-results-grid';
        this.lastGachaResults.forEach(r => {
          const chip = document.createElement('div');
          chip.className = `gacha-res-chip ${r.rarity}`;
          chip.innerHTML = `<div style="font-size:15px;">${r.icon}</div><div style="font-weight:800; color:#fff;">${r.name}</div><div style="color:#fde047; font-size:8px;">${r.tag}</div>`;
          grid.appendChild(chip);
        });
        resCard.appendChild(grid);
        body.appendChild(resCard);
      }

      // 1) 3종 가챠 카드
      const gachaCard = document.createElement('div');
      gachaCard.className = 'lobby-card';
      gachaCard.innerHTML = `<div class="lobby-card-title"><span>🎁 스페셜 뽑기</span><span style="font-size:10.5px; color:#fde68a;">🐾 스탬프: ${d.stamp}개</span></div>`;

      // 동물 뽑기
      const b1 = document.createElement('div');
      b1.className = 'gacha-box';
      b1.innerHTML = `<div style="font-size:12px; font-weight:800; color:#93c5fd;">🐾 동물 동료 뽑기 (15종 · 중복 카드 누적 레벨업)</div>`;
      const r1 = document.createElement('div');
      r1.className = 'gacha-btn-row';
      const a1 = document.createElement('button'); a1.className = 'gacha-btn'; a1.textContent = '1회 뽑기 (50💎)'; a1.onclick = () => this.doAnimalGacha(1);
      const a10 = document.createElement('button'); a10.className = 'gacha-btn ten'; a10.textContent = '10회 뽑기 (450💎)'; a10.onclick = () => this.doAnimalGacha(10);
      r1.appendChild(a1); r1.appendChild(a10); b1.appendChild(r1);
      gachaCard.appendChild(b1);

      // 코스튬 뽑기 (50회 천장)
      const b2 = document.createElement('div');
      b2.className = 'gacha-box';
      b2.innerHTML = `
        <div style="font-size:12px; font-weight:800; color:#f472b6;">👗 코스튬 뽑기 (9종 테마 · 중복 자동 레벨업)</div>
        <div class="pity-bar-wrap">
          <div class="pity-fill" style="width:${(d.costumePity / 50) * 100}%"></div>
          <span class="pity-text">전설 확정 천장: ${d.costumePity} / 50회</span>
        </div>
      `;
      const r2 = document.createElement('div');
      r2.className = 'gacha-btn-row';
      const c1 = document.createElement('button'); c1.className = 'gacha-btn'; c1.textContent = '1회 뽑기 (80💎)'; c1.onclick = () => this.doCostumeGacha(1);
      const c10 = document.createElement('button'); c10.className = 'gacha-btn ten'; c10.textContent = '10회 뽑기 (720💎)'; c10.onclick = () => this.doCostumeGacha(10);
      r2.appendChild(c1); r2.appendChild(c10); b2.appendChild(r2);
      gachaCard.appendChild(b2);

      // 애착보물 뽑기 (50회 천장)
      const b3 = document.createElement('div');
      b3.className = 'gacha-box';
      b3.innerHTML = `
        <div style="font-size:12px; font-weight:800; color:#fde047;">🧸 애착보물 뽑기 (8종 전체 패시브 · 중복 레벨업)</div>
        <div class="pity-bar-wrap">
          <div class="pity-fill" style="width:${(d.treasurePity / 50) * 100}%"></div>
          <span class="pity-text">전설 확정 천장: ${d.treasurePity} / 50회</span>
        </div>
      `;
      const r3 = document.createElement('div');
      r3.className = 'gacha-btn-row';
      const t1 = document.createElement('button'); t1.className = 'gacha-btn'; t1.textContent = '1회 뽑기 (80💎)'; t1.onclick = () => this.doTreasureGacha(1);
      const t10 = document.createElement('button'); t10.className = 'gacha-btn ten'; t10.textContent = '10회 뽑기 (720💎)'; t10.onclick = () => this.doTreasureGacha(10);
      r3.appendChild(t1); r3.appendChild(t10); b3.appendChild(r3);
      gachaCard.appendChild(b3);

      body.appendChild(gachaCard);

      // 2) 보유 애착보물 현황 카드
      const trCard = document.createElement('div');
      trCard.className = 'lobby-card';
      const trOwnedCnt = Object.keys(d.ownedTreasures).length;
      trCard.innerHTML = `<div class="lobby-card-title"><span>🧸 보유 애착보물 패시브 (${trOwnedCnt}/${AJI.TREASURES.length})</span></div>`;
      const trGrid = document.createElement('div');
      trGrid.className = 'lobby-grid-2';
      AJI.TREASURES.forEach(tr => {
        const own = d.ownedTreasures[tr.id];
        const cell = document.createElement('div');
        cell.style.cssText = `background:rgba(12,16,28,0.8); border:1px solid ${own ? RARITY_KO[tr.rarity].color : '#334155'}; border-radius:8px; padding:6px; opacity:${own ? 1 : 0.45};`;
        const val = own ? (tr.base + (own.level - 1) * tr.step) : tr.base;
        const valStr = tr.stat.includes('Pct') ? `+${Math.round(val * 100)}%` : `+${val}`;
        cell.innerHTML = `
          <div style="font-size:11px; font-weight:800;">${tr.icon} ${tr.name} ${own ? `<span style="color:#fde047;">Lv.${own.level}</span>` : ''}</div>
          <div style="font-size:9.5px; color:#cbd5e1;">${tr.desc} (${valStr})</div>
        `;
        trGrid.appendChild(cell);
      });
      trCard.appendChild(trGrid);
      body.appendChild(trCard);

      // 3) 보석 확정 구매 & 스탬프 교환소
      const exCard = document.createElement('div');
      exCard.className = 'lobby-card';
      exCard.innerHTML = `<div class="lobby-card-title"><span>💎 확정 픽업 &amp; 🐾 아지 스탬프 교환소</span></div>`;

      const deals = [
        {
          label: '👑 전설 코스튬 [천사] 확정 교환',
          sub: '스탬프 30개 소모',
          can: d.stamp >= 30,
          btnTxt: '30🐾 교환',
          run: () => {
            d.stamp -= 30;
            if (!d.ownedCostumes.angel) d.ownedCostumes.angel = { level: 1, count: 1 };
            else { d.ownedCostumes.angel.level++; d.ownedCostumes.angel.count++; }
            AJI.Save.save();
            this.showToast('👑 전설 코스튬 [천사] 획득 완료!');
            this.render();
          }
        },
        {
          label: '⚙️ 전설 애착보물 [미니 무한의 태엽]',
          sub: '스탬프 30개 소모 · 전체 공격력 극대화',
          can: d.stamp >= 30,
          btnTxt: '30🐾 교환',
          run: () => {
            d.stamp -= 30;
            if (!d.ownedTreasures.tr_core) d.ownedTreasures.tr_core = { level: 1, count: 1 };
            else { d.ownedTreasures.tr_core.level++; d.ownedTreasures.tr_core.count++; }
            AJI.Save.save();
            this.showToast('⚙️ 전설 보물 [미니 무한의 태엽] 획득 완료!');
            this.render();
          }
        },
        {
          label: '🐺 오늘의 픽업 동물 [늑대] 확정 영입',
          sub: '보석 250개 · 보스 특화 치명타 딜러',
          can: d.gem >= 250,
          btnTxt: '250💎 구매',
          run: () => {
            d.gem -= 250;
            if (!d.ownedAnimals.wolf) d.ownedAnimals.wolf = { level: 1, cards: 1, costume: '' };
            else d.ownedAnimals.wolf.cards += 5;
            AJI.Save.save();
            this.showToast('🐺 [늑대] 확정 영입 완료!');
            this.render();
          }
        }
      ];

      deals.forEach(dl => {
        const row = document.createElement('div');
        row.className = 'aji-upg-row';
        row.innerHTML = `<div><div style="font-size:11.5px; font-weight:800;">${dl.label}</div><div style="font-size:9.5px; color:#94a3b8;">${dl.sub}</div></div>`;
        const btn = document.createElement('button');
        btn.className = 'mini-btn gold';
        btn.disabled = !dl.can;
        btn.textContent = dl.btnTxt;
        btn.onclick = dl.run;
        row.appendChild(btn);
        exCard.appendChild(row);
      });
      body.appendChild(exCard);

      // 4) 1인 개발자용 테스트 도구 카드
      const devCard = document.createElement('div');
      devCard.className = 'lobby-card';
      devCard.innerHTML = `<div class="lobby-card-title"><span>🛠️ 개발자 테스트 도구</span><span style="font-size:9.5px; color:#94a3b8;">기능 테스트용</span></div>`;
      const devRow = document.createElement('div');
      devRow.className = 'dev-tools-row';

      const mkDev = (txt, cls, fn) => {
        const b = document.createElement('button');
        b.className = `mini-btn ${cls}`;
        b.textContent = txt;
        b.onclick = fn;
        return b;
      };

      devRow.appendChild(mkDev('+500🪙 코인', 'gold', () => {
        d.ajiCoin += 500; AJI.Save.save(); this.showToast('+500 아지코인 지급!'); this.render();
      }));
      devRow.appendChild(mkDev('+1000💎 보석', 'green', () => {
        d.gem += 1000; AJI.Save.save(); this.showToast('+1,000 보석 지급!'); this.render();
      }));
      devRow.appendChild(mkDev('15종 전체 해금', '', () => {
        AJI.ANIMAL_IDS.forEach(aid => {
          if (!d.ownedAnimals[aid]) d.ownedAnimals[aid] = { level: 1, cards: 5, costume: '' };
          else d.ownedAnimals[aid].cards += 5;
        });
        AJI.Save.save(); this.showToast('🐾 15종 전체 동물 해금 & 카드 +5!'); this.render();
      }));
      devRow.appendChild(mkDev('세이브 초기화', 'red', () => {
        if (!confirm('모든 세이브 데이터를 초기화할까요?')) return;
        AJI.Save.reset();
        this.lastGachaResults = [];
        this.showToast('세이브 데이터가 초기화되었습니다.');
        this.render();
      }));

      devCard.appendChild(devRow);
      body.appendChild(devCard);
    },

    /* ========================================================================
       3. 초기화 & 이벤트 연결
       ======================================================================== */
    init() {
      injectFontAndLobbyStyles();

      document.querySelectorAll('#lobby-nav .lobby-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          this.currentTab = btn.dataset.tab;
          this.updateTabButtons();
          this.render();
        });
      });

      const imgBtn = document.getElementById('btn-lobby-img');
      if (imgBtn) {
        imgBtn.addEventListener('click', () => {
          if (AJI.Battle && typeof AJI.Battle.openAssetModal === 'function') {
            AJI.Battle.openAssetModal();
          }
        });
      }

      const closeViewer = () => {
        const m = document.getElementById('album-viewer-modal');
        if (m) m.classList.remove('open');
      };
      const vx = document.getElementById('btn-album-viewer-x');
      const vc = document.getElementById('btn-album-viewer-close');
      if (vx) vx.addEventListener('click', closeViewer);
      if (vc) vc.addEventListener('click', closeViewer);

      if (AJI.Assets && typeof AJI.Assets.onChange === 'function') {
        AJI.Assets.onChange(() => {
          const sl = document.getElementById('screen-lobby');
          if (sl && sl.classList.contains('active')) this.render();
        });
      }

      this.renderTopBar();
    }
  };

  AJI.Lobby = Lobby;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Lobby.init());
  } else {
    Lobby.init();
  }
})();