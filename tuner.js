// [Clean Build] 《아지왕국 원정대》 tuner.js
/* ============================================================================
   《아지왕국 원정대》 tuner.js (v5 · 머리 장식(head) 전용 실시간 좌표 미세조정 스튜디오)
   - 코스튬 2안 확정 반영: 머리 장식(모자·왕관·머리띠) 1부위 전용 UI로 단순화
   - 미보유 동물/모자 포함 9종 테마 즉시 미리보기 (data.js v5 합성 여백·공식 100% 동일)
   - 3모드 지원: [🐾 동물 기준] / [🎨 테마 공통] / [⭐ 이 조합만 예외]
   - 슬라이더 + (−/+) 0.005 정밀 버튼 + 좌우 반전(flipH) + 자동 임시저장 + 전체 JSON 1클릭 복사
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});
  const LEGACY_DRAFT_KEY = 'aji_coord_tuner_draft_v1';
  const COORD_DRAFT_KEY = 'aji_coord_tuner_head_draft_v2';

  // 확정 저장된 곰(bear) 정장 모자 기준 좌표
  const CONFIRMED_ANIMAL_SEEDS = {
    bear: {
      head: { x: 0.075, y: -0.455, scale: 0.34, rot: 2, flipH: false }
    }
  };

  /**
   * 숫자를 지정한 소수점 자릿수로 안전하게 반올림합니다.
   */
  function roundNum(v, digits = 3) {
    const m = Math.pow(10, digits);
    return Math.round((Number(v) || 0) * m) / m;
  }

  /**
   * 클립보드 복사 (모바일/데스크톱 환경 모두 호환되는 안전 폴백 포함)
   */
  function copyTextSafe(text, okMsg, notifyFn) {
    const notify = typeof notifyFn === 'function' ? notifyFn : () => {};
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        notify(ok ? okMsg : '복사에 실패했습니다. 다시 눌러주세요.');
      } catch (e) {
        notify('복사에 실패했습니다.');
      }
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        () => notify(okMsg),
        () => fallbackCopy()
      );
    } else {
      fallbackCopy();
    }
  }

  /**
   * 머리 장식 좌표 기본 객체 복제 헬퍼
   */
  function getDefaultHeadTransform() {
    const def = AJI.PART_TRANSFORMS?.default?.head || { x: 0.01, y: -0.435, scale: 0.40, rot: 0, flipH: false };
    return {
      x: Number(def.x) || 0,
      y: Number(def.y) || -0.435,
      scale: Number(def.scale) || 0.40,
      rot: Number(def.rot) || 0,
      flipH: Boolean(def.flipH)
    };
  }

  const Tuner = {
    initialized: false,
    origAnimals: null,
    origThemes: null,
    origExact: null,
    modifiedAnimals: {},
    modifiedThemes: {},

    /**
     * 쇼케이스 좌우 이동 버튼(.hs-nav-arrow) 및 튜너 전용 스타일 주입
     */
    injectCSS() {
      if (document.getElementById('aji-tuner-css')) return;
      const style = document.createElement('style');
      style.id = 'aji-tuner-css';
      style.textContent = `
        .hs-nav-arrow {
          position: absolute; top: 52%; transform: translateY(-50%); z-index: 7;
          width: 36px; height: 48px; border-radius: 12px; border: 2.5px solid #2b1407;
          background: rgba(54, 28, 12, 0.86); color: #ffe46b; font-size: 19px;
          cursor: pointer; box-shadow: 0 3px 0 #2b1407; text-shadow: var(--outline-sm);
          display: flex; align-items: center; justify-content: center;
        }
        .hs-nav-arrow:active { transform: translateY(-50%) scale(0.93); }
        .hs-nav-arrow.prev { left: 8px; }
        .hs-nav-arrow.next { right: 8px; }

        .tuner-theme-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
        .tuner-theme-chip {
          border-radius: 9px; border: 2px solid #cfa05d;
          background: linear-gradient(180deg, #fffdf5 0%, #f2ddb8 100%);
          color: #3b1d0b; padding: 5px 2px; font-size: 11.5px; cursor: pointer;
          text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          box-shadow: 0 2px 0 rgba(74, 38, 16, 0.3);
        }
        .tuner-theme-chip.active {
          border-color: #2b1407; background: linear-gradient(180deg, #ffe266 0%, #f59e0b 100%);
          color: #ffffff; text-shadow: var(--outline-sm); box-shadow: 0 2px 0 #2b1407;
        }

        .tuner-mode-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .tuner-mode-btn {
          border-radius: 10px; border: 2px solid #cfa05d; background: #fff9ec;
          color: #5c3518; padding: 7px 3px; font-size: 12.5px; cursor: pointer; text-align: center;
        }
        .tuner-mode-btn.active {
          border-color: #2b1407; background: linear-gradient(180deg, #4cc9f0, #0284c7);
          color: #ffffff; text-shadow: var(--outline-sm); box-shadow: 0 2.5px 0 #2b1407;
        }
        .tuner-mode-btn.active.mode-theme { background: linear-gradient(180deg, #c084fc, #7e22ce); }
        .tuner-mode-btn.active.mode-exact { background: linear-gradient(180deg, #fb7185, #be123c); }

        .tuner-box {
          background: #fffdf5; border: 2px solid #cfa05d; border-radius: 13px;
          padding: 10px 11px; display: flex; flex-direction: column; gap: 8px;
        }
        .tuner-hint {
          font-size: 12px; color: #7c4a1d; background: #fef3c7;
          border: 1.5px solid #f59e0b; border-radius: 9px; padding: 6px 9px; line-height: 1.38;
        }
        .tuner-row { display: flex; align-items: center; gap: 5px; font-size: 13px; color: #3b1d0b; }
        .tuner-row label { width: 58px; flex-shrink: 0; font-size: 12.5px; }
        .tuner-row input[type="range"] { flex: 1; accent-color: #d97706; min-width: 60px; }
        .tuner-row .tn-val { width: 46px; text-align: right; color: #b45309; font-size: 12px; flex-shrink: 0; }
        .tn-step-btn {
          width: 26px; height: 26px; border-radius: 7px; border: 1.5px solid #2b1407;
          background: linear-gradient(180deg, #fff2cc, #e5b36d); color: #3b1d0b;
          font-size: 15px; line-height: 1; cursor: pointer; flex-shrink: 0;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .tn-step-btn:active { transform: scale(0.92); }
        .tuner-status-bar {
          display: flex; justify-content: space-between; align-items: center; gap: 6px;
          font-size: 11.5px; color: #5c3518; padding: 2px 2px 0; flex-wrap: wrap;
        }
      `;
      document.head.appendChild(style);
    },

    /**
     * 원본 좌표 백업 + 확정 시드 + 로컬 드래프트 복원 (구버전 v1 head 좌표도 자동 이관)
     */
    init() {
      this.injectCSS();
      if (this.initialized) return;
      this.initialized = true;

      if (!AJI.PART_TRANSFORMS) AJI.PART_TRANSFORMS = { default: { head: getDefaultHeadTransform() } };
      if (!AJI.PART_THEME_MODIFIERS) AJI.PART_THEME_MODIFIERS = {};
      if (!AJI.PART_TRANSFORMS_BY_THEME) AJI.PART_TRANSFORMS_BY_THEME = {};

      this.origAnimals = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS));
      this.origThemes = JSON.parse(JSON.stringify(AJI.PART_THEME_MODIFIERS));
      this.origExact = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS_BY_THEME));

      // 1) 확정 시드 적용 (곰 정장 모자)
      Object.entries(CONFIRMED_ANIMAL_SEEDS).forEach(([aid, parts]) => {
        if (parts?.head) {
          AJI.PART_TRANSFORMS[aid] = { head: JSON.parse(JSON.stringify(parts.head)) };
          this.modifiedAnimals[aid] = true;
        }
      });

      // 2) 로컬 스토리지 드래프트 복원 (v2 우선, 없으면 구버전 v1에서 head만 안전 추출)
      try {
        const raw = localStorage.getItem(COORD_DRAFT_KEY) || localStorage.getItem(LEGACY_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);

        if (parsed && parsed.animals) {
          Object.entries(parsed.animals).forEach(([aid, parts]) => {
            if (parts && parts.head) {
              AJI.PART_TRANSFORMS[aid] = { head: Object.assign(getDefaultHeadTransform(), parts.head) };
              this.modifiedAnimals[aid] = true;
            }
          });
        }
        if (parsed && parsed.themes) {
          Object.entries(parsed.themes).forEach(([tid, parts]) => {
            if (parts && parts.head) {
              if (!AJI.PART_THEME_MODIFIERS[tid]) AJI.PART_THEME_MODIFIERS[tid] = {};
              AJI.PART_THEME_MODIFIERS[tid].head = Object.assign(
                { dx: 0, dy: 0, scaleMult: 1.0, drot: 0 },
                parts.head
              );
              this.modifiedThemes[tid] = true;
            }
          });
        }
        if (parsed && parsed.exact) {
          Object.entries(parsed.exact).forEach(([key, parts]) => {
            if (parts && parts.head) {
              AJI.PART_TRANSFORMS_BY_THEME[key] = {
                head: Object.assign(getDefaultHeadTransform(), parts.head)
              };
            }
          });
        }
      } catch (e) {}
    },

    markAnimal(aid) {
      this.modifiedAnimals[aid] = true;
      this.save();
    },

    markTheme(tid) {
      this.modifiedThemes[tid] = true;
      this.save();
    },

    save() {
      try {
        localStorage.setItem(COORD_DRAFT_KEY, JSON.stringify(this.buildExportObject()));
      } catch (e) {}
    },

    /**
     * 머리 장식(head)만 깔끔하게 정리된 내보내기 JSON 객체 생성
     */
    buildExportObject() {
      const animals = {};
      Object.keys(this.modifiedAnimals).forEach(aid => {
        if (AJI.PART_TRANSFORMS[aid]?.head) {
          animals[aid] = { head: AJI.PART_TRANSFORMS[aid].head };
        }
      });

      const themes = {};
      Object.keys(this.modifiedThemes).forEach(tid => {
        if (AJI.PART_THEME_MODIFIERS[tid]?.head) {
          themes[tid] = { head: AJI.PART_THEME_MODIFIERS[tid].head };
        }
      });

      const exact = {};
      Object.entries(AJI.PART_TRANSFORMS_BY_THEME || {}).forEach(([k, v]) => {
        if (v && v.head) exact[k] = { head: v.head };
      });

      return { animals, themes, exact };
    },

    getCounts() {
      const aCnt = Object.keys(this.modifiedAnimals).length;
      const tCnt = Object.keys(this.modifiedThemes).length;
      const eCnt = Object.values(AJI.PART_TRANSFORMS_BY_THEME || {})
        .reduce((acc, obj) => acc + (obj && obj.head ? 1 : 0), 0);
      return { aCnt, tCnt, eCnt };
    },

    resetAnimalHead(aid) {
      const orig = this.origAnimals?.[aid]?.head || this.origAnimals?.default?.head || getDefaultHeadTransform();
      AJI.PART_TRANSFORMS[aid] = { head: JSON.parse(JSON.stringify(orig)) };
      this.save();
    },

    resetThemeHead(tid) {
      const orig = this.origThemes?.[tid]?.head || { dx: 0, dy: 0, scaleMult: 1.0, drot: 0 };
      if (!AJI.PART_THEME_MODIFIERS[tid]) AJI.PART_THEME_MODIFIERS[tid] = {};
      AJI.PART_THEME_MODIFIERS[tid].head = JSON.parse(JSON.stringify(orig));
      this.save();
    },

    clearExactHead(aid, tid) {
      const key = `${aid}_${tid}`;
      if (AJI.PART_TRANSFORMS_BY_THEME?.[key]) {
        delete AJI.PART_TRANSFORMS_BY_THEME[key];
        this.save();
      }
    },

    /**
     * 미보유 테마도 data.js v5와 100% 동일한 여백·합성 공식으로 머리 장식 실시간 미리보기
     */
    createPreviewCanvas(animalId, tier = 1, px = 212, previewTheme = 'suit') {
      if (!previewTheme || previewTheme === 'equipped') {
        const own = Boolean(AJI.Save.data.ownedAnimals[animalId]);
        return AJI.Sprites.createSymbolCanvas(animalId, tier, px, own);
      }

      const dpr = Math.max(window.devicePixelRatio || 1, 2.5);
      const realPx = Math.min(300, Math.max(160, Math.round(px * dpr)));
      const c = document.createElement('canvas');
      c.width = realPx;
      c.height = realPx;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';

      // data.js v5 createSymbolCanvas(hasHead=true)와 100% 동일한 여백 비율
      const padX = Math.round(realPx * 0.03);
      const padTop = Math.round(realPx * 0.11);
      const padBot = Math.round(realPx * 0.025);
      const dx = padX;
      const dy = padTop;
      const boxW = realPx - padX * 2;
      const boxH = realPx - padTop - padBot;

      const img = AJI.Assets.getAnimal(animalId, tier);
      let box;
      if (img && (img.naturalWidth || img.width)) {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const t = img._trim || { sx: 0, sy: 0, sw: natW, sh: natH };
        const scale = Math.min(boxW / t.sw, boxH / t.sh);
        const dw = t.sw * scale;
        const dh = t.sh * scale;
        const ox = dx + (boxW - dw) * 0.5;
        const oy = dy + boxH - dh;
        box = { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
        AJI.Sprites.drawImageFit(g, img, dx, dy, boxW, boxH, true);
      } else {
        const dw = boxW * 0.85;
        const dh = boxH * 0.85;
        const ox = dx + (boxW - dw) * 0.5;
        const oy = dy + boxH - dh;
        box = { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
        g.save();
        g.translate(box.cx, dy + boxH);
        AJI.Sprites.drawDefaultAnimal(g, animalId, tier, Math.min(boxW, boxH) * 0.88);
        g.restore();
      }

      // 머리 장식(head) 1부위만 상단 레이어에 합성
      const pc = AJI.Assets.getAnimalPartImg(animalId, previewTheme, 'head');
      if (pc && pc.width && pc.height) {
        const tr = AJI.getPartTransform(animalId, 'head', previewTheme);
        const targetSize = Math.max(box.dw, box.dh) * tr.scale;
        const sc = Math.min(targetSize / pc.width, targetSize / pc.height);
        const pw = pc.width * sc;
        const ph = pc.height * sc;
        const pxPos = box.cx + tr.x * box.dw;
        const pyPos = box.cy + tr.y * box.dh;

        g.save();
        g.translate(pxPos, pyPos);
        if (tr.rot) g.rotate((tr.rot * Math.PI) / 180);
        if (tr.flipH) g.scale(-1, 1);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(pc, -pw / 2, -ph / 2, pw, ph);
        g.restore();
      }

      return c;
    },

    /**
     * 풀스크린 쇼케이스 하단에 머리 장식(head) 전용 조절 패널 렌더링
     */
    renderPanel(body, aid, lobby) {
      this.init();
      if (!AJI.PART_TRANSFORMS[aid] || !AJI.PART_TRANSFORMS[aid].head) {
        AJI.PART_TRANSFORMS[aid] = { head: getDefaultHeadTransform() };
      }

      const mode = lobby.tunerMode || 'animal';
      const animalName = AJI.ANIMALS[aid]?.name || aid;
      const notify = (m) => lobby.showToast && lobby.showToast(m);
      const sfx = (n) => AJI.Sound && AJI.Sound.play && AJI.Sound.play(n);

      let activeTheme = lobby.tunerTheme || 'suit';
      if (activeTheme === 'equipped') {
        const eq = AJI.Costume.getEquippedAnimalPart(aid, 'head');
        activeTheme = eq?.theme || 'suit';
      }
      const themeInfo = AJI.Costume.getTheme(activeTheme);

      // 1) 9종 테마 즉시 미리보기 칩 (+ 착용중)
      const themeGrid = document.createElement('div');
      themeGrid.className = 'tuner-theme-grid';
      const themeChoices = [
        ...AJI.COSTUME_THEMES.map(t => ({ id: t.id, label: `${t.icon}${t.name}` })),
        { id: 'equipped', label: '👕착용중' }
      ];
      themeChoices.forEach(tc => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tuner-theme-chip' + (lobby.tunerTheme === tc.id ? ' active' : '');
        btn.textContent = tc.label;
        btn.onclick = () => {
          sfx('click');
          lobby.tunerTheme = tc.id;
          if (tc.id !== 'equipped' && AJI.Assets?.loadCommonCostumeSheet) {
            AJI.Assets.loadCommonCostumeSheet(tc.id);
          }
          lobby.renderHeroDetail();
        };
        themeGrid.appendChild(btn);
      });
      body.appendChild(themeGrid);

      // 2) 조절 대상 3모드 (부위 탭 없이 바로 모드 선택!)
      const modeRow = document.createElement('div');
      modeRow.className = 'tuner-mode-row';
      [
        { id: 'animal', cls: 'mode-animal', label: '🐾 동물 기준' },
        { id: 'theme',  cls: 'mode-theme',  label: '🎨 테마 공통' },
        { id: 'exact',  cls: 'mode-exact',  label: '⭐ 이 조합만' }
      ].forEach(m => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `tuner-mode-btn ${m.cls}` + (mode === m.id ? ' active' : '');
        b.textContent = m.label;
        b.onclick = () => {
          sfx('click');
          lobby.tunerMode = m.id;
          if (m.id !== 'animal' && lobby.tunerTheme === 'equipped') {
            lobby.tunerTheme = activeTheme;
          }
          lobby.renderHeroDetail();
        };
        modeRow.appendChild(b);
      });
      body.appendChild(modeRow);

      // 3) 모드별 타겟 객체 & 슬라이더 설정
      let targetObj, sliderSpecs, hintText, onMutate, supportsFlip = false;
      if (mode === 'animal') {
        targetObj = AJI.PART_TRANSFORMS[aid].head;
        if (typeof targetObj.rot !== 'number') targetObj.rot = 0;
        supportsFlip = true;
        hintText = `🎩 [${animalName} 정수리 기준점] 🤵정장 모자로 15마리 정수리만 한 번 맞추면 모든 모자가 자동 정렬됩니다!`;
        sliderSpecs = [
          { id: 'x', label: '좌우 (X)', key: 'x',     min: -0.45, max: 0.45, step: 0.005, fmt: v => v.toFixed(3),        digits: 3 },
          { id: 'y', label: '상하 (Y)', key: 'y',     min: -0.75, max: 0.30, step: 0.005, fmt: v => v.toFixed(3),        digits: 3 },
          { id: 's', label: '크기',     key: 'scale', min:  0.18, max: 1.20, step: 0.01,  fmt: v => v.toFixed(2),        digits: 2 },
          { id: 'r', label: '기울기',   key: 'rot',   min: -45,   max: 45,   step: 1,     fmt: v => `${Math.round(v)}°`, digits: 0 }
        ];
        onMutate = () => this.markAnimal(aid);
      } else if (mode === 'theme') {
        if (!AJI.PART_THEME_MODIFIERS[activeTheme]) AJI.PART_THEME_MODIFIERS[activeTheme] = {};
        if (!AJI.PART_THEME_MODIFIERS[activeTheme].head) {
          AJI.PART_THEME_MODIFIERS[activeTheme].head = { dx: 0, dy: 0, scaleMult: 1.0, drot: 0 };
        }
        targetObj = AJI.PART_THEME_MODIFIERS[activeTheme].head;
        if (typeof targetObj.dx !== 'number') targetObj.dx = 0;
        if (typeof targetObj.dy !== 'number') targetObj.dy = 0;
        if (typeof targetObj.scaleMult !== 'number') targetObj.scaleMult = 1.0;
        if (typeof targetObj.drot !== 'number') targetObj.drot = 0;
        hintText = `🎨 [${themeInfo.icon}${themeInfo.name} 모자 공통 보정] 곰 1마리에서 맞추면 나머지 14마리에 자동 반영됩니다!`;
        sliderSpecs = [
          { id: 'x', label: '좌우 보정', key: 'dx',        min: -0.35, max: 0.35, step: 0.005, fmt: v => v.toFixed(3),         digits: 3 },
          { id: 'y', label: '상하 보정', key: 'dy',        min: -0.35, max: 0.35, step: 0.005, fmt: v => v.toFixed(3),         digits: 3 },
          { id: 's', label: '크기 배율', key: 'scaleMult', min:  0.50, max: 1.80, step: 0.01,  fmt: v => `×${v.toFixed(2)}`,   digits: 2 },
          { id: 'r', label: '각도 보정', key: 'drot',      min: -45,   max: 45,   step: 1,     fmt: v => `${Math.round(v)}°`,  digits: 0 }
        ];
        onMutate = () => this.markTheme(activeTheme);
      } else {
        const exKey = `${aid}_${activeTheme}`;
        const hasEx = Boolean(AJI.PART_TRANSFORMS_BY_THEME?.[exKey]?.head);
        const curEff = AJI.getPartTransform(aid, 'head', activeTheme);
        targetObj = hasEx
          ? AJI.PART_TRANSFORMS_BY_THEME[exKey].head
          : {
              x: roundNum(curEff.x, 3),
              y: roundNum(curEff.y, 3),
              scale: roundNum(curEff.scale, 2),
              rot: Math.round(curEff.rot || 0),
              flipH: Boolean(curEff.flipH)
            };
        supportsFlip = true;
        hintText = `⭐ [${animalName} + ${themeInfo.icon}${themeInfo.name} 모자] 이 조합만 단독 예외 지정 (${hasEx ? '예외 적용중' : '움직이면 예외 생성'})`;
        sliderSpecs = [
          { id: 'x', label: '좌우 (X)', key: 'x',     min: -0.45, max: 0.45, step: 0.005, fmt: v => v.toFixed(3),        digits: 3 },
          { id: 'y', label: '상하 (Y)', key: 'y',     min: -0.75, max: 0.30, step: 0.005, fmt: v => v.toFixed(3),        digits: 3 },
          { id: 's', label: '크기',     key: 'scale', min:  0.18, max: 1.20, step: 0.01,  fmt: v => v.toFixed(2),        digits: 2 },
          { id: 'r', label: '기울기',   key: 'rot',   min: -45,   max: 45,   step: 1,     fmt: v => `${Math.round(v)}°`, digits: 0 }
        ];
        onMutate = () => {
          if (!AJI.PART_TRANSFORMS_BY_THEME[exKey]) AJI.PART_TRANSFORMS_BY_THEME[exKey] = {};
          AJI.PART_TRANSFORMS_BY_THEME[exKey].head = targetObj;
          this.save();
        };
      }

      const cnts = this.getCounts();
      const box = document.createElement('div');
      box.className = 'tuner-box';
      box.innerHTML = `
        <div class="tuner-hint">${hintText}</div>
        ${sliderSpecs.map(sp => `
          <div class="tuner-row">
            <label>${sp.label}</label>
            <button type="button" class="tn-step-btn" data-k="${sp.id}" data-dir="-1">−</button>
            <input id="tn-${sp.id}" type="range" min="${sp.min}" max="${sp.max}" step="${sp.step}" value="${targetObj[sp.key]}">
            <button type="button" class="tn-step-btn" data-k="${sp.id}" data-dir="1">+</button>
            <span class="tn-val" id="tn-v-${sp.id}">${sp.fmt(targetObj[sp.key])}</span>
          </div>
        `).join('')}
        <div class="tuner-status-bar">
          <span>💾 자동 저장: 동물 ${cnts.aCnt}/15 · 테마 ${cnts.tCnt}/9 · 예외 ${cnts.eCnt}건</span>
          <div style="display:flex; gap:5px;">
            ${supportsFlip ? `<button type="button" class="mini-action-btn ${targetObj.flipH ? 'purple' : ''}" id="tn-flip" style="padding:3px 8px; font-size:11.5px;">↔ 반전${targetObj.flipH ? 'ON' : ''}</button>` : ''}
            <button type="button" class="mini-action-btn red" id="tn-reset-part" style="padding:3px 8px; font-size:11.5px;">
              ${mode === 'exact' ? '예외 해제' : '↺ 초기화'}
            </button>
          </div>
        </div>
        <div style="display:flex; gap:6px; margin-top:2px;">
          <button type="button" class="mini-action-btn green" id="tn-copy-all" style="flex:1.5;">📋 전체 모자 좌표 복사</button>
          <button type="button" class="mini-action-btn blue" id="tn-copy-cur" style="flex:0.85;">📄 현재만</button>
          <button type="button" class="mini-action-btn" id="tn-done" style="padding:6px 10px;">닫기</button>
        </div>
      `;

      const applyVal = (sp, newVal) => {
        const clamped = Math.max(sp.min, Math.min(sp.max, roundNum(newVal, sp.digits)));
        targetObj[sp.key] = clamped;
        const inp = box.querySelector(`#tn-${sp.id}`);
        const valEl = box.querySelector(`#tn-v-${sp.id}`);
        if (inp) inp.value = clamped;
        if (valEl) valEl.textContent = sp.fmt(clamped);
        onMutate();
        lobby.refreshHeroGiantCanvas();
      };

      sliderSpecs.forEach(sp => {
        const inp = box.querySelector(`#tn-${sp.id}`);
        inp.addEventListener('input', () => applyVal(sp, parseFloat(inp.value)));
      });

      box.querySelectorAll('.tn-step-btn').forEach(btn => {
        btn.onclick = () => {
          const sp = sliderSpecs.find(s => s.id === btn.dataset.k);
          if (!sp) return;
          const dir = parseInt(btn.dataset.dir, 10) || 1;
          applyVal(sp, (Number(targetObj[sp.key]) || 0) + sp.step * dir);
        };
      });

      const flipBtn = box.querySelector('#tn-flip');
      if (flipBtn) {
        flipBtn.onclick = () => {
          sfx('click');
          targetObj.flipH = !targetObj.flipH;
          onMutate();
          lobby.renderHeroDetail();
        };
      }

      box.querySelector('#tn-reset-part').onclick = () => {
        sfx('click');
        if (mode === 'animal') {
          this.resetAnimalHead(aid);
          notify(`↺ ${animalName} 모자 기준점을 기본값으로 복원했습니다.`);
        } else if (mode === 'theme') {
          this.resetThemeHead(activeTheme);
          notify(`↺ ${themeInfo.name} 모자 공통 보정을 초기화했습니다.`);
        } else {
          this.clearExactHead(aid, activeTheme);
          notify(`↺ ${animalName}+${themeInfo.name} 예외를 해제했습니다.`);
        }
        lobby.renderHeroDetail();
      };

      box.querySelector('#tn-copy-all').onclick = () => {
        const payload = this.buildExportObject();
        const c = this.getCounts();
        copyTextSafe(
          JSON.stringify(payload, null, 2),
          `📋 전체 모자 좌표 복사 완료! (동물 ${c.aCnt} · 테마 ${c.tCnt} · 예외 ${c.eCnt})`,
          notify
        );
      };

      box.querySelector('#tn-copy-cur').onclick = () => {
        let out = {};
        if (mode === 'animal') {
          out = { animals: { [aid]: { head: AJI.PART_TRANSFORMS[aid].head } } };
        } else if (mode === 'theme') {
          out = { themes: { [activeTheme]: { head: AJI.PART_THEME_MODIFIERS[activeTheme].head } } };
        } else {
          const exKey = `${aid}_${activeTheme}`;
          out = { exact: { [exKey]: { head: AJI.PART_TRANSFORMS_BY_THEME[exKey]?.head || targetObj } } };
        }
        copyTextSafe(JSON.stringify(out, null, 2), '📄 현재 모자 좌표 JSON 복사 완료!', notify);
      };

      box.querySelector('#tn-done').onclick = () => {
        sfx('click');
        lobby.tunerOpen = false;
        lobby.renderHeroDetail();
      };

      body.appendChild(box);
    }
  };

  AJI.Tuner = Tuner;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Tuner.init());
  } else {
    Tuner.init();
  }
})();
// End of tuner.js
