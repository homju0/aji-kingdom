// [Clean Build] 《아지왕국 원정대》 tuner.js
/* ============================================================================
   《아지왕국 원정대》 tuner.js (전 테마 × 15종 동물 실시간 좌표 미세조정 스튜디오)
   - 미보유 동물/파츠 포함 9종 테마 즉시 미리보기 (data.js 합성 비율 100% 동일)
   - 3모드 지원: [🐾 동물 기준] / [🎨 테마 공통] / [⭐ 이 조합만 예외]
   - 슬라이더 + (−/+) 0.005 정밀 버튼 + 브라우저 자동 임시저장 + 전체 JSON 1클릭 복사
   ============================================================================ */
(() => {
  'use strict';

  const AJI = (window.AJI = window.AJI || {});
  const COORD_DRAFT_KEY = 'aji_coord_tuner_draft_v1';

  // 확정 저장된 곰 정장 기준 좌표 (로컬 드래프트가 없을 때 자동 시드)
  const CONFIRMED_ANIMAL_SEEDS = {
    bear: {
      head: { x: 0.075, y: -0.455, scale: 0.34, rot: 2, flipH: false },
      face: { x: 0.025, y: -0.190, scale: 0.47, rot: 1, flipH: false },
      back: { x: 0.130, y:  0.040, scale: 0.77, rot: -1, flipH: false }
    }
  };

  function roundNum(v, digits = 3) {
    const m = Math.pow(10, digits);
    return Math.round((Number(v) || 0) * m) / m;
  }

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

  const Tuner = {
    initialized: false,
    origAnimals: null,
    origThemes: null,
    origExact: null,
    modifiedAnimals: {},
    modifiedThemes: {},

    injectCSS() {
      if (document.getElementById('aji-tuner-css')) return;
      const style = document.createElement('style');
      style.id = 'aji-tuner-css';
      style.textContent = `
        .hs-nav-arrow {
          position: absolute; top: 52%; transform: translateY(-50%); z-index: 7;
          width: 34px; height: 46px; border-radius: 11px; border: 2px solid #2b1407;
          background: rgba(54, 28, 12, 0.82); color: #ffe46b; font-size: 18px;
          cursor: pointer; box-shadow: 0 3px 0 #2b1407; text-shadow: var(--outline-sm);
          display: flex; align-items: center; justify-content: center;
        }
        .hs-nav-arrow:active { transform: translateY(-50%) scale(0.93); }
        .hs-nav-arrow.prev { left: 8px; }
        .hs-nav-arrow.next { right: 8px; }

        .tuner-theme-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
        .tuner-theme-chip {
          border-radius: 9px; border: 2px solid #cfa05d;
          background: linear-gradient(180deg, #fffdf5 0%, #f2ddb8 100%);
          color: #3b1d0b; padding: 4px 2px; font-size: 11px; cursor: pointer;
          text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          box-shadow: 0 2px 0 rgba(74, 38, 16, 0.3);
        }
        .tuner-theme-chip.active {
          border-color: #2b1407; background: linear-gradient(180deg, #ffe266 0%, #f59e0b 100%);
          color: #ffffff; text-shadow: var(--outline-sm); box-shadow: 0 2px 0 #2b1407;
        }

        .tuner-mode-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
        .tuner-mode-btn {
          border-radius: 10px; border: 2px solid #cfa05d; background: #fff9ec;
          color: #5c3518; padding: 6px 3px; font-size: 11.5px; cursor: pointer; text-align: center;
        }
        .tuner-mode-btn.active {
          border-color: #2b1407; background: linear-gradient(180deg, #4cc9f0, #0284c7);
          color: #ffffff; text-shadow: var(--outline-sm); box-shadow: 0 2.5px 0 #2b1407;
        }
        .tuner-mode-btn.active.mode-theme { background: linear-gradient(180deg, #c084fc, #7e22ce); }
        .tuner-mode-btn.active.mode-exact { background: linear-gradient(180deg, #fb7185, #be123c); }

        .tuner-box {
          background: #fffdf5; border: 2px solid #cfa05d; border-radius: 13px;
          padding: 9px 10px; display: flex; flex-direction: column; gap: 7px;
        }
        .tuner-hint {
          font-size: 11.5px; color: #7c4a1d; background: #fef3c7;
          border: 1.5px solid #f59e0b; border-radius: 8px; padding: 5px 8px; line-height: 1.35;
        }
        .tuner-row { display: flex; align-items: center; gap: 5px; font-size: 12.5px; color: #3b1d0b; }
        .tuner-row label { width: 54px; flex-shrink: 0; font-size: 12px; }
        .tuner-row input[type="range"] { flex: 1; accent-color: #d97706; min-width: 60px; }
        .tuner-row .tn-val { width: 44px; text-align: right; color: #b45309; font-size: 11.5px; flex-shrink: 0; }
        .tn-step-btn {
          width: 24px; height: 24px; border-radius: 7px; border: 1.5px solid #2b1407;
          background: linear-gradient(180deg, #fff2cc, #e5b36d); color: #3b1d0b;
          font-size: 14px; line-height: 1; cursor: pointer; flex-shrink: 0;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .tn-step-btn:active { transform: scale(0.92); }
        .tuner-status-bar {
          display: flex; justify-content: space-between; align-items: center;
          font-size: 11px; color: #5c3518; padding: 0 2px;
        }
      `;
      document.head.appendChild(style);
    },

    init() {
      this.injectCSS();
      if (this.initialized) return;
      this.initialized = true;

      if (!AJI.PART_TRANSFORMS) AJI.PART_TRANSFORMS = { default: {} };
      if (!AJI.PART_THEME_MODIFIERS) AJI.PART_THEME_MODIFIERS = {};
      if (!AJI.PART_TRANSFORMS_BY_THEME) AJI.PART_TRANSFORMS_BY_THEME = {};

      this.origAnimals = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS));
      this.origThemes = JSON.parse(JSON.stringify(AJI.PART_THEME_MODIFIERS));
      this.origExact = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS_BY_THEME));

      // 확정 시드 적용 (곰 정장 기준)
      Object.entries(CONFIRMED_ANIMAL_SEEDS).forEach(([aid, parts]) => {
        AJI.PART_TRANSFORMS[aid] = JSON.parse(JSON.stringify(parts));
        this.modifiedAnimals[aid] = true;
      });

      // 로컬 스토리지에 저장된 작업 중 드래프트 복원
      try {
        const raw = localStorage.getItem(COORD_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.animals) {
          Object.entries(parsed.animals).forEach(([aid, parts]) => {
            AJI.PART_TRANSFORMS[aid] = Object.assign(
              JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS[aid] || AJI.PART_TRANSFORMS.default)),
              parts
            );
            this.modifiedAnimals[aid] = true;
          });
        }
        if (parsed && parsed.themes) {
          Object.entries(parsed.themes).forEach(([tid, parts]) => {
            AJI.PART_THEME_MODIFIERS[tid] = Object.assign(
              JSON.parse(JSON.stringify(AJI.PART_THEME_MODIFIERS[tid] || {})),
              parts
            );
            this.modifiedThemes[tid] = true;
          });
        }
        if (parsed && parsed.exact) {
          Object.entries(parsed.exact).forEach(([key, parts]) => {
            AJI.PART_TRANSFORMS_BY_THEME[key] = Object.assign(
              JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS_BY_THEME[key] || {})),
              parts
            );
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

    buildExportObject() {
      const animals = {};
      Object.keys(this.modifiedAnimals).forEach(aid => {
        if (AJI.PART_TRANSFORMS[aid]) animals[aid] = AJI.PART_TRANSFORMS[aid];
      });

      const themes = {};
      Object.keys(this.modifiedThemes).forEach(tid => {
        if (AJI.PART_THEME_MODIFIERS[tid]) themes[tid] = AJI.PART_THEME_MODIFIERS[tid];
      });

      const exact = {};
      Object.entries(AJI.PART_TRANSFORMS_BY_THEME || {}).forEach(([k, v]) => {
        if (v && Object.keys(v).length > 0) exact[k] = v;
      });

      return { animals, themes, exact };
    },

    getCounts() {
      const aCnt = Object.keys(this.modifiedAnimals).length;
      const tCnt = Object.keys(this.modifiedThemes).length;
      const eCnt = Object.values(AJI.PART_TRANSFORMS_BY_THEME || {})
        .reduce((acc, obj) => acc + (obj ? Object.keys(obj).length : 0), 0);
      return { aCnt, tCnt, eCnt };
    },

    resetAnimalPart(aid, partId) {
      const orig = this.origAnimals?.[aid]?.[partId] || this.origAnimals?.default?.[partId];
      if (!orig) return;
      if (!AJI.PART_TRANSFORMS[aid]) {
        AJI.PART_TRANSFORMS[aid] = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS.default));
      }
      AJI.PART_TRANSFORMS[aid][partId] = JSON.parse(JSON.stringify(orig));
      this.save();
    },

    resetThemePart(tid, partId) {
      const orig = this.origThemes?.[tid]?.[partId] || { dx: 0, dy: 0, scaleMult: 1.0, drot: 0 };
      if (!AJI.PART_THEME_MODIFIERS[tid]) AJI.PART_THEME_MODIFIERS[tid] = {};
      AJI.PART_THEME_MODIFIERS[tid][partId] = JSON.parse(JSON.stringify(orig));
      this.save();
    },

    clearExactPart(aid, tid, partId) {
      const key = `${aid}_${tid}`;
      if (AJI.PART_TRANSFORMS_BY_THEME?.[key]) {
        delete AJI.PART_TRANSFORMS_BY_THEME[key][partId];
        if (Object.keys(AJI.PART_TRANSFORMS_BY_THEME[key]).length === 0) {
          delete AJI.PART_TRANSFORMS_BY_THEME[key];
        }
        this.save();
      }
    },

    // 미보유 테마도 data.js와 100% 동일한 여백·합성 공식으로 실시간 미리보기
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

      const padX = Math.round(realPx * 0.085);
      const padTop = Math.round(realPx * 0.105);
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
      } else {
        const dw = boxW * 0.85;
        const dh = boxH * 0.85;
        const ox = dx + (boxW - dw) * 0.5;
        const oy = dy + boxH - dh;
        box = { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
      }

      const drawPreviewPart = (partId) => {
        const pc = AJI.Assets.getAnimalPartImg(animalId, previewTheme, partId);
        if (!pc || !pc.width || !pc.height) return;
        const tr = AJI.getPartTransform(animalId, partId, previewTheme);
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
      };

      drawPreviewPart('back');
      if (img) {
        AJI.Sprites.drawImageFit(g, img, dx, dy, boxW, boxH, true);
      } else {
        g.save();
        g.translate(box.cx, dy + boxH);
        AJI.Sprites.drawDefaultAnimal(g, animalId, tier, Math.min(boxW, boxH) * 0.88);
        g.restore();
      }
      drawPreviewPart('face');
      drawPreviewPart('head');
      return c;
    },

    renderPanel(body, aid, lobby) {
      this.init();
      if (!AJI.PART_TRANSFORMS[aid]) {
        AJI.PART_TRANSFORMS[aid] = JSON.parse(JSON.stringify(AJI.PART_TRANSFORMS.default));
      }

      const pId = lobby.detailPart || 'head';
      const mode = lobby.tunerMode || 'animal';
      const animalName = AJI.ANIMALS[aid].name;
      const partMeta = AJI.Costume.getPart(pId);
      const notify = (m) => lobby.showToast && lobby.showToast(m);
      const sfx = (n) => AJI.Sound && AJI.Sound.play && AJI.Sound.play(n);

      let activeTheme = lobby.tunerTheme || 'suit';
      if (activeTheme === 'equipped') {
        const eq = AJI.Costume.getEquippedAnimalPart(aid, pId);
        activeTheme = eq?.theme || 'suit';
      }
      const themeInfo = AJI.Costume.getTheme(activeTheme);

      // 1) 9종 테마 미리보기 선택기 (+ 착용중)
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

      // 2) 부위 선택 (머리 / 얼굴 / 등)
      const partTabs = document.createElement('div');
      partTabs.className = 'hs-part-row';
      AJI.COSTUME_PARTS.forEach(p => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mini-action-btn ' + (p.id === pId ? 'blue' : '');
        b.style.padding = '7px 4px';
        b.textContent = `${p.icon} ${p.shortName}`;
        b.onclick = () => {
          sfx('click');
          lobby.detailPart = p.id;
          lobby.renderHeroDetail();
        };
        partTabs.appendChild(b);
      });
      body.appendChild(partTabs);

      // 3) 조절 대상 3모드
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

      let targetObj, sliderSpecs, hintText, onMutate;
      if (mode === 'animal') {
        targetObj = AJI.PART_TRANSFORMS[aid][pId];
        if (typeof targetObj.rot !== 'number') targetObj.rot = 0;
        hintText = `🐾 [${animalName} · ${partMeta.shortName}] 기본 기준점 조절 중 (추천: 🤵정장으로 15마리 기준 잡기 · 위 ◀▶로 다음 동물!)`;
        sliderSpecs = [
          { id: 'x', label: '좌우 (X)', key: 'x', min: -0.45, max: 0.45, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 'y', label: '상하 (Y)', key: 'y', min: -0.75, max: 0.45, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 's', label: '크기',     key: 'scale', min: 0.20, max: 1.70, step: 0.01, fmt: v => v.toFixed(2), digits: 2 },
          { id: 'r', label: '기울기',   key: 'rot', min: -45, max: 45, step: 1, fmt: v => `${Math.round(v)}°`, digits: 0 }
        ];
        onMutate = () => this.markAnimal(aid);
      } else if (mode === 'theme') {
        if (!AJI.PART_THEME_MODIFIERS[activeTheme]) AJI.PART_THEME_MODIFIERS[activeTheme] = {};
        if (!AJI.PART_THEME_MODIFIERS[activeTheme][pId]) {
          AJI.PART_THEME_MODIFIERS[activeTheme][pId] = { dx: 0, dy: 0, scaleMult: 1.0, drot: 0 };
        }
        targetObj = AJI.PART_THEME_MODIFIERS[activeTheme][pId];
        if (typeof targetObj.dx !== 'number') targetObj.dx = 0;
        if (typeof targetObj.dy !== 'number') targetObj.dy = 0;
        if (typeof targetObj.scaleMult !== 'number') targetObj.scaleMult = 1.0;
        if (typeof targetObj.drot !== 'number') targetObj.drot = 0;
        hintText = `🎨 [${themeInfo.icon}${themeInfo.name} · ${partMeta.shortName}] 15마리 공통 보정! (곰에서 맞추면 나머지 14마리 자동 반영)`;
        sliderSpecs = [
          { id: 'x', label: '좌우 보정', key: 'dx', min: -0.35, max: 0.35, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 'y', label: '상하 보정', key: 'dy', min: -0.35, max: 0.35, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 's', label: '크기 배율', key: 'scaleMult', min: 0.50, max: 1.80, step: 0.01, fmt: v => `×${v.toFixed(2)}`, digits: 2 },
          { id: 'r', label: '각도 보정', key: 'drot', min: -45, max: 45, step: 1, fmt: v => `${Math.round(v)}°`, digits: 0 }
        ];
        onMutate = () => this.markTheme(activeTheme);
      } else {
        const exKey = `${aid}_${activeTheme}`;
        const hasEx = Boolean(AJI.PART_TRANSFORMS_BY_THEME?.[exKey]?.[pId]);
        const curEff = AJI.getPartTransform(aid, pId, activeTheme);
        targetObj = hasEx
          ? AJI.PART_TRANSFORMS_BY_THEME[exKey][pId]
          : { x: roundNum(curEff.x, 3), y: roundNum(curEff.y, 3), scale: roundNum(curEff.scale, 2), rot: Math.round(curEff.rot || 0), flipH: Boolean(curEff.flipH) };
        hintText = `⭐ [${animalName} + ${themeInfo.icon}${themeInfo.name} · ${partMeta.shortName}] 이 조합만 단독 예외 지정 (${hasEx ? '예외 적용중' : '움직이면 예외 생성'})`;
        sliderSpecs = [
          { id: 'x', label: '좌우 (X)', key: 'x', min: -0.45, max: 0.45, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 'y', label: '상하 (Y)', key: 'y', min: -0.75, max: 0.45, step: 0.005, fmt: v => v.toFixed(3), digits: 3 },
          { id: 's', label: '크기',     key: 'scale', min: 0.20, max: 1.70, step: 0.01, fmt: v => v.toFixed(2), digits: 2 },
          { id: 'r', label: '기울기',   key: 'rot', min: -45, max: 45, step: 1, fmt: v => `${Math.round(v)}°`, digits: 0 }
        ];
        onMutate = () => {
          if (!AJI.PART_TRANSFORMS_BY_THEME[exKey]) AJI.PART_TRANSFORMS_BY_THEME[exKey] = {};
          AJI.PART_TRANSFORMS_BY_THEME[exKey][pId] = targetObj;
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
          <span>💾 자동 임시저장: 동물 ${cnts.aCnt}/15 · 테마 ${cnts.tCnt}/9 · 예외 ${cnts.eCnt}건</span>
          <button type="button" class="mini-action-btn red" id="tn-reset-part" style="padding:3px 8px; font-size:11px;">
            ${mode === 'exact' ? '예외 해제' : '↺ 초기화'}
          </button>
        </div>
        <div style="display:flex; gap:6px; margin-top:2px;">
          <button type="button" class="mini-action-btn green" id="tn-copy-all" style="flex:1.45;">📋 전체 수정 좌표 복사</button>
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

      box.querySelector('#tn-reset-part').onclick = () => {
        sfx('click');
        if (mode === 'animal') {
          this.resetAnimalPart(aid, pId);
          notify(`↺ ${animalName} ${partMeta.shortName} 기본값 복원`);
        } else if (mode === 'theme') {
          this.resetThemePart(activeTheme, pId);
          notify(`↺ ${themeInfo.name} ${partMeta.shortName} 보정 초기화`);
        } else {
          this.clearExactPart(aid, activeTheme, pId);
          notify(`↺ ${animalName}+${themeInfo.name} 예외 해제`);
        }
        lobby.renderHeroDetail();
      };

      box.querySelector('#tn-copy-all').onclick = () => {
        const payload = this.buildExportObject();
        const c = this.getCounts();
        copyTextSafe(
          JSON.stringify(payload, null, 2),
          `📋 전체 좌표 복사 완료! (동물 ${c.aCnt} · 테마 ${c.tCnt} · 예외 ${c.eCnt})`,
          notify
        );
      };

      box.querySelector('#tn-copy-cur').onclick = () => {
        let out = {};
        if (mode === 'animal') {
          out = { animals: { [aid]: AJI.PART_TRANSFORMS[aid] } };
        } else if (mode === 'theme') {
          out = { themes: { [activeTheme]: AJI.PART_THEME_MODIFIERS[activeTheme] } };
        } else {
          const exKey = `${aid}_${activeTheme}`;
          out = { exact: { [exKey]: AJI.PART_TRANSFORMS_BY_THEME[exKey] || { [pId]: targetObj } } };
        }
        copyTextSafe(JSON.stringify(out, null, 2), '📄 현재 항목 좌표 JSON 복사 완료!', notify);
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
