// [Clean Build] 《아지왕국 원정대》 data.js
/* ============================================================================
   《아지왕국 원정대》 data.js (5종 몬스터 개성 시스템 + 가시성 아이콘 보강)
- 15종 동물 + 전투 상성 안 B (단일 방어력 + 마법 방어 50% 기본 관통)
- 신규 5종 몬스터(태엽 고블린·증기 폭주쥐·톱니 방패병·룬 부유악동·용광로 거인) 데이터 & 자동 로더
- 공용 9장 마스터 시트(images/costumes/{테마ID}_sheet.png) 자동 3등분 + 고립 티끌 제거
- [동물 15종 기준점] × [테마 9종 형태 자동 보정] 2단계 코스튬 핏 엔진
- 유물 10종 + 아지 전신 코스튬 9종 + 로컬 세이브
   ============================================================================ */
(() => {
  'use strict';

  // [런타임 진단] 오류 발생 시 화면 상단에 정확한 파일명·줄번호 표시 (정상 시 숨김)
  if (!window.__ajiErrBound) {
    window.__ajiErrBound = true;
    window.addEventListener('error', (ev) => {
      if (!ev || !ev.message) return;
      try {
        let box = document.getElementById('aji-err-box');
        if (!box && document.body) {
          box = document.createElement('div');
          box.id = 'aji-err-box';
          box.style.cssText = 'position:fixed;top:6px;left:6px;right:6px;z-index:99999;background:rgba(153,27,27,0.96);color:#fff;padding:10px 12px;border-radius:10px;border:2px solid #fde047;font:12px/1.4 monospace;word-break:break-all;';
          document.body.appendChild(box);
        }
        if (box) {
          const fname = (ev.filename || '').split('/').pop();
          box.textContent = `[오류 감지] ${fname}:${ev.lineno} - ${ev.message}`;
        }
      } catch (e) {}
    });
  }

  const AJI = (window.AJI = window.AJI || {});

  // 0. 슬롯·대기실·드래그 고스트 및 고시인성 UI 아이콘용 경량 CSS 자동 주입
  function injectCrispSizeCSS() {
    if (document.getElementById('aji-crisp-size-css')) return;
    const style = document.createElement('style');
    style.id = 'aji-crisp-size-css';
    style.textContent = `
      .reel-cell { padding: 0 !important; }
      .reel-cell canvas, .reel-cell img {
        width: 98% !important;
        height: 98% !important;
        object-fit: contain !important;
      }
      .bench-unit-visual {
        width: 95% !important;
        height: 95% !important;
      }
      .bench-unit-visual canvas, .bench-unit-visual img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
      }
      .insp-thumb { width: 42px !important; height: 42px !important; }
      #drag-ghost { width: 70px !important; height: 70px !important; }
      .aji-ui-ico {
        display: inline-block;
        width: 17px;
        height: 17px;
        object-fit: contain;
        vertical-align: -3px;
        flex-shrink: 0;
        filter: drop-shadow(0 1.5px 2px rgba(0, 0, 0, 0.55));
      }
      .buff-btn.has-art-icon {
        gap: 1px;
        padding: 2px 3px !important;
      }
      .buff-btn .aji-buff-art {
        position: relative;
        z-index: 2;
        width: 26px;
        height: 26px;
        object-fit: contain;
        filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectCrispSizeCSS);
  } else {
    injectCrispSizeCSS();
  }

  // 1. 15종 동물 마스터 데이터
  AJI.ANIMALS = {
    bear: {
      id: 'bear', name: '곰', role: 'TankOrMelee', element: 'Physical', elementKo: '물리',
      names: ['아기곰', '해머곰', '크래쉬곰'],
      spd: 1.0, range: [1.5, 1.5, 2.2], dmg: [10, 100, 300],
      color: '#a16207', accent: '#fde047',
      tutorialDefault: true, tutorialReward: false,
      desc: '근접 광역 피해 + 기절(10/20/25%)'
    },
    rabbit: {
      id: 'rabbit', name: '토끼', role: 'RangedDps', element: 'Physical', elementKo: '물리',
      names: ['바니아처', '크로스바니', '발칸바니'],
      spd: 2.0, range: [4.0, 4.0, 4.0], dmg: [4, 30, 90],
      color: '#f472b6', accent: '#fbcfe8',
      tutorialDefault: true, tutorialReward: false,
      desc: '단일 초고속 원거리 (2단 2연사 / 3단 3연사)'
    },
    fox: {
      id: 'fox', name: '여우', role: 'RangedDps', element: 'Magic', elementKo: '마법',
      names: ['불꼬미호', '플레임미호', '볼케닉미호'],
      spd: 1.0, range: [3.0, 3.0, 3.0], dmg: [7, 50, 150],
      color: '#ea580c', accent: '#fdba74',
      tutorialDefault: true, tutorialReward: false,
      desc: '화염 다수 타격 + 화상 지속 피해'
    },
    snake: {
      id: 'snake', name: '뱀', role: 'RangedDps', element: 'Magic', elementKo: '마법',
      names: ['코브링', '바이퍼', '바실리스크'],
      spd: 1.0, range: [1.8, 1.8, 2.1], dmg: [4, 25, 80],
      color: '#16a34a', accent: '#86efac',
      tutorialDefault: true, tutorialReward: false,
      desc: '독 안개 범위 지속 피해 (3단 범위 2배+속박)'
    },
    cat: {
      id: 'cat', name: '고양이', role: 'AuraOrSupport', element: 'Utility', elementKo: '유틸',
      names: ['코인캣', '럭키캣', '잭팟캣'],
      spd: 1.3, range: [2.5, 2.5, 2.5], dmg: [5, 40, 110],
      color: '#eab308', accent: '#fef08a',
      tutorialDefault: true, tutorialReward: false,
      desc: '타격 시 골드 획득 (+1/+2/+4G, 3단 아지코인 확률)'
    },
    hedgehog: {
      id: 'hedgehog', name: '고슴도치', role: 'TankOrMelee', element: 'Physical', elementKo: '물리',
      names: ['도치릿', '가시도치', '버스트도치'],
      spd: 1.2, range: [2.1, 2.1, 2.3], dmg: [5, 35, 120],
      color: '#6366f1', accent: '#c7d2fe',
      tutorialDefault: false, tutorialReward: true,
      desc: '가시 장판 지속 피해 + 둔화 (3단 소멸 폭발)'
    },
    eagle: {
      id: 'eagle', name: '독수리', role: 'RangedDps', element: 'Magic', elementKo: '마법',
      names: ['깃수리', '윈드수리', '스톰수리'],
      spd: 1.1, range: [3.5, 3.5, 3.5], dmg: [8, 45, 140],
      color: '#0284c7', accent: '#7dd3fc',
      tutorialDefault: false, tutorialReward: true,
      desc: '바람 마법 무작위 다수(2/4/8명) + 넉백'
    },
    turtle: {
      id: 'turtle', name: '거북이', role: 'AuraOrSupport', element: 'Physical', elementKo: '물리',
      names: ['토티', '철갑북이', '캐논북이'],
      spd: 1.0, range: [3.8, 3.8, 4.0], dmg: [0, 0, 200],
      color: '#0f766e', accent: '#99f6e4',
      tutorialDefault: false, tutorialReward: false,
      desc: '주변 적 방어력 감소(방깎) 오라 (3단 포탄 공격 추가)'
    },
    wolf: {
      id: 'wolf', name: '늑대', role: 'RangedDps', element: 'Physical', elementKo: '물리',
      names: ['울피', '블레이드울프', '펜리르'],
      spd: 1.5, range: [2.5, 2.5, 2.7], dmg: [12, 120, 400],
      color: '#475569', accent: '#cbd5e1',
      tutorialDefault: false, tutorialReward: false,
      desc: '보스/특수몹 우선 치명타 (3단 치명 피해 증폭)'
    },
    hyena: {
      id: 'hyena', name: '하이에나', role: 'TankOrMelee', element: 'Physical', elementKo: '물리',
      names: ['하이니', '블러드에나', '프렌지에나'],
      spd: 1.4, range: [2.1, 2.1, 2.3], dmg: [10, 90, 280],
      color: '#92400e', accent: '#fcd34d',
      tutorialDefault: false, tutorialReward: false,
      desc: '체력 낮은 적 우선 타격 (3단 처치 시 공속 폭발)'
    },
    otter: {
      id: 'otter', name: '수달', role: 'AuraOrSupport', element: 'Magic', elementKo: '마법',
      names: ['버블수달', '웨이브수달', '해일수달'],
      spd: 1.0, range: [3.8, 3.8, 4.0], dmg: [0, 0, 180],
      color: '#0369a1', accent: '#bae6fd',
      tutorialDefault: false, tutorialReward: false,
      desc: '마법 피해 증폭 + 둔화 오라 (3단 물대포 추가)'
    },
    monkey: {
      id: 'monkey', name: '원숭이', role: 'RangedDps', element: 'Magic', elementKo: '마법',
      names: ['부적몽', '기공몽', '제천대성몽'],
      spd: 0.6, range: [3.0, 3.0, 3.2], dmg: [15, 150, 450],
      color: '#b45309', accent: '#fde68a',
      tutorialDefault: false, tutorialReward: false,
      desc: '강력한 도술 마법 광역 폭발 피해'
    },
    lion: {
      id: 'lion', name: '사자', role: 'AuraOrSupport', element: 'Utility', elementKo: '유틸',
      names: ['레오', '로드사자', '킹라이온'],
      spd: 0.8, range: [3.8, 3.8, 4.0], dmg: [0, 0, 220],
      color: '#d97706', accent: '#fef08a',
      tutorialDefault: false, tutorialReward: false,
      desc: '인접 8칸 공격력 버프 오라 (3단 포효 충격파)'
    },
    cheetah: {
      id: 'cheetah', name: '치타', role: 'AuraOrSupport', element: 'Utility', elementKo: '유틸',
      names: ['치코', '질풍치타', '팬텀치타'],
      spd: 1.8, range: [3.8, 3.8, 4.0], dmg: [0, 0, 180],
      color: '#ca8a04', accent: '#fef9c3',
      tutorialDefault: false, tutorialReward: false,
      desc: '인접 8칸 공격속도 버프 오라 (3단 잔상 베기)'
    },
    deer: {
      id: 'deer', name: '사슴', role: 'AuraOrSupport', element: 'Utility', elementKo: '유틸',
      names: ['꽃사슴', '정령사슴', '수호사슴'],
      spd: 0.5, range: [2.0, 2.0, 2.5], dmg: [0, 0, 0],
      color: '#db2777', accent: '#fbcfe8',
      tutorialDefault: false, tutorialReward: false,
      desc: '웨이브 시작 시 아지 HP 회복 (초과분 보호막)'
    }
  };

  AJI.ANIMAL_IDS = Object.keys(AJI.ANIMALS);
  AJI.DEFAULT_DECK_7 = ['bear', 'rabbit', 'fox', 'snake', 'cat', 'hedgehog', 'eagle'];

  AJI.getAnimalCardLevelUpNeed = function (level) {
    return Math.max(1, level || 1) * 5;
  };
  AJI.getAnimalCardLevelUpCost = function (level) {
    return Math.max(1, level || 1) * 120;
  };

  // 1-A. 신규 5종 몬스터 마스터 데이터 (images/common/mob_*.png 연결)
  AJI.MOB_TYPES = {
    goblin: {
      id: 'goblin',
      name: '태엽 고블린',
      role: '기본형',
      imgKey: 'mob_goblin',
      fallbackKey: 'mob_normal',
      hpMult: 1.0,
      spdMult: 1.0,
      defAdd: 0,
      ccResist: 0,
      sizeMult: 1.0,
      goldBonus: 0,
      color: '#4ade80',
      ringColor: 'rgba(239, 68, 68, 0.78)',
      desc: '표준 속도와 체력의 기본 태엽 정비공'
    },
    mouse: {
      id: 'mouse',
      name: '증기 폭주쥐',
      role: '쾌속형',
      imgKey: 'mob_mouse',
      fallbackKey: 'mob_fast',
      hpMult: 0.68,
      spdMult: 1.72,
      defAdd: -2,
      ccResist: 0,
      sizeMult: 0.96,
      goldBonus: 0,
      color: '#fbbf24',
      ringColor: 'rgba(245, 158, 11, 0.88)',
      desc: '외발바퀴로 빠르게 돌진하는 쾌속형 (둔화/독장판 유효)'
    },
    knight: {
      id: 'knight',
      name: '톱니 방패병',
      role: '중장갑형',
      imgKey: 'mob_knight',
      fallbackKey: 'mob_tank',
      hpMult: 1.48,
      spdMult: 0.86,
      defAdd: 18,
      ccResist: 0.15,
      sizeMult: 1.06,
      goldBonus: 1,
      color: '#94a3b8',
      ringColor: 'rgba(56, 189, 248, 0.88)',
      desc: '높은 방어력의 철갑 기사 (마법 관통·거북이 방깎 유효)'
    },
    imp: {
      id: 'imp',
      name: '룬 부유악동',
      role: '변칙형',
      imgKey: 'mob_imp',
      fallbackKey: 'mob_normal',
      hpMult: 1.15,
      spdMult: 1.18,
      defAdd: 6,
      ccResist: 0.50,
      isFloating: true,
      sizeMult: 1.02,
      goldBonus: 1,
      color: '#c084fc',
      ringColor: 'rgba(192, 132, 252, 0.90)',
      desc: '공중 부유로 기절·넉백 저항 50% 보유'
    },
    golem: {
      id: 'golem',
      name: '용광로 거인',
      role: '거대 정예',
      imgKey: 'mob_golem',
      fallbackKey: 'mob_tank',
      hpMult: 3.15,
      spdMult: 0.65,
      defAdd: 14,
      ccResist: 0.35,
      overheatHpPct: 0.30,
      overheatSpdMult: 1.45,
      sizeMult: 1.32,
      goldBonus: 3,
      color: '#f97316',
      ringColor: 'rgba(249, 115, 22, 0.95)',
      desc: '거대 체력의 정예 거인 (HP 30% 이하 시 화로 과열 가속)'
    }
  };

  AJI.MOB_TYPE_ORDER = ['goblin', 'mouse', 'knight', 'imp', 'golem'];

  AJI.getMobTypeSpec = function (typeId) {
    if (!typeId) return AJI.MOB_TYPES.goblin;
    if (typeId === 'normal') return AJI.MOB_TYPES.goblin;
    if (typeId === 'fast') return AJI.MOB_TYPES.mouse;
    if (typeId === 'tank') return AJI.MOB_TYPES.golem;
    return AJI.MOB_TYPES[typeId] || AJI.MOB_TYPES.goblin;
  };

  AJI.pickWaveMobType = function (wave, spawnIndex = 0) {
    const w = Math.max(1, wave || 1);
    if (w % 5 === 0 && spawnIndex === 0) return 'golem';
    if (w >= 12 && spawnIndex % 7 === 6) return 'golem';

    const pool = ['goblin', 'goblin'];
    if (w >= 2) pool.push('mouse');
    if (w >= 4) pool.push('knight');
    if (w >= 7) pool.push('imp');
    if (w >= 10) pool.push('mouse', 'knight', 'imp');
    return pool[spawnIndex % pool.length];
  };

  // 1-B. 2단계 코스튬 핏 엔진: [동물별 15개 기준점] × [테마별 9개 형태 보정]
  AJI.PART_TRANSFORMS = {
    default: {
      head: { x:  0.010, y: -0.435, scale: 0.42, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.185, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    bear: {
      head: { x:  0.095, y: -0.455, scale: 0.43, rot:  2, flipH: false },
      face: { x:  0.060, y: -0.200, scale: 0.47, rot:  1, flipH: false },
      back: { x:  0.055, y:  0.050, scale: 1.08, rot:  0, flipH: false }
    },
    rabbit: {
      head: { x:  0.025, y: -0.375, scale: 0.37, rot: -2, flipH: false },
      face: { x:  0.025, y: -0.130, scale: 0.44, rot:  0, flipH: false },
      back: { x:  0.020, y:  0.120, scale: 1.02, rot:  0, flipH: false }
    },
    fox: {
      head: { x: -0.035, y: -0.415, scale: 0.41, rot:  0, flipH: false },
      face: { x: -0.045, y: -0.155, scale: 0.47, rot:  0, flipH: false },
      back: { x: -0.045, y:  0.080, scale: 1.06, rot:  0, flipH: false }
    },
    snake: {
      head: { x:  0.025, y: -0.415, scale: 0.44, rot:  0, flipH: false },
      face: { x:  0.025, y: -0.175, scale: 0.49, rot:  0, flipH: false },
      back: { x:  0.020, y:  0.075, scale: 1.12, rot:  0, flipH: false }
    },
    cat: {
      head: { x:  0.025, y: -0.435, scale: 0.41, rot:  0, flipH: false },
      face: { x:  0.025, y: -0.185, scale: 0.47, rot:  0, flipH: false },
      back: { x:  0.020, y:  0.080, scale: 1.06, rot:  0, flipH: false }
    },
    hedgehog: {
      head: { x: -0.015, y: -0.435, scale: 0.43, rot:  0, flipH: false },
      face: { x: -0.020, y: -0.175, scale: 0.47, rot:  0, flipH: false },
      back: { x:  0.010, y:  0.055, scale: 1.12, rot:  0, flipH: false }
    },
    eagle: {
      head: { x:  0.035, y: -0.440, scale: 0.43, rot:  0, flipH: false },
      face: { x:  0.030, y: -0.180, scale: 0.45, rot:  0, flipH: false },
      back: { x:  0.025, y:  0.055, scale: 1.10, rot:  0, flipH: false }
    },
    turtle: {
      head: { x:  0.010, y: -0.425, scale: 0.41, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.180, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.060, scale: 1.12, rot:  0, flipH: false }
    },
    wolf: {
      head: { x:  0.010, y: -0.430, scale: 0.42, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.180, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    hyena: {
      head: { x:  0.010, y: -0.430, scale: 0.42, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.180, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    otter: {
      head: { x:  0.010, y: -0.435, scale: 0.42, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.185, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    monkey: {
      head: { x:  0.010, y: -0.440, scale: 0.43, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.185, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    lion: {
      head: { x:  0.010, y: -0.445, scale: 0.44, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.185, scale: 0.47, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.060, scale: 1.12, rot:  0, flipH: false }
    },
    cheetah: {
      head: { x:  0.010, y: -0.430, scale: 0.42, rot:  0, flipH: false },
      face: { x:  0.010, y: -0.180, scale: 0.46, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.070, scale: 1.06, rot:  0, flipH: false }
    },
    deer: {
      head: { x:  0.000, y: -0.375, scale: 0.37, rot:  0, flipH: false },
      face: { x:  0.000, y: -0.145, scale: 0.45, rot:  0, flipH: false },
      back: { x:  0.000, y:  0.085, scale: 1.06, rot:  0, flipH: false }
    }
  };

  AJI.PART_THEME_MODIFIERS = {
    adventurer: {
      head: { dx: 0.000, dy:  0.010, scaleMult: 1.06 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.04 },
      back: { dx: 0.010, dy:  0.010, scaleMult: 1.04 }
    },
    pierrot: {
      head: { dx: 0.000, dy:  0.010, scaleMult: 1.08 },
      face: { dx: 0.000, dy:  0.040, scaleMult: 1.06 },
      back: { dx: 0.000, dy:  0.015, scaleMult: 1.08 }
    },
    suit: {
      head: { dx: 0.000, dy:  0.005, scaleMult: 1.04 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.04 },
      back: { dx: 0.000, dy:  0.030, scaleMult: 1.06 }
    },
    uniform: {
      head: { dx: 0.000, dy:  0.015, scaleMult: 1.04 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.04 },
      back: { dx: 0.010, dy:  0.015, scaleMult: 1.04 }
    },
    noble: {
      head: { dx: 0.000, dy:  0.000, scaleMult: 1.08 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.10 },
      back: { dx: 0.000, dy:  0.030, scaleMult: 1.08 }
    },
    christmas: {
      head: { dx: 0.000, dy:  0.010, scaleMult: 1.06 },
      face: { dx: 0.000, dy:  0.012, scaleMult: 1.05 },
      back: { dx: 0.000, dy:  0.020, scaleMult: 1.06 }
    },
    hanbok: {
      head: { dx: 0.000, dy:  0.055, scaleMult: 1.14 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.04 },
      back: { dx: 0.000, dy:  0.020, scaleMult: 1.08 }
    },
    angel: {
      head: { dx: 0.000, dy: -0.020, scaleMult: 1.10 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.08 },
      back: { dx: 0.000, dy: -0.045, scaleMult: 1.14 }
    },
    devil: {
      head: { dx: 0.000, dy:  0.042, scaleMult: 1.14 },
      face: { dx: 0.000, dy:  0.000, scaleMult: 1.08 },
      back: { dx: 0.000, dy: -0.035, scaleMult: 1.14 }
    }
  };

  AJI.PART_TRANSFORMS_BY_THEME = {};
  AJI.CUSTOM_ANIMAL_SHEETS = [];

  AJI.getPartTransform = function (animalId, part, theme = '') {
    const base = AJI.PART_TRANSFORMS.default[part] || { x: 0, y: 0, scale: 0.45, rot: 0, flipH: false };
    const byAnimal = AJI.PART_TRANSFORMS[animalId]?.[part];
    const merged = Object.assign({}, base, byAnimal || {});

    const themeMod = theme ? AJI.PART_THEME_MODIFIERS[theme]?.[part] : null;
    if (themeMod) {
      merged.x += themeMod.dx || 0;
      merged.y += themeMod.dy || 0;
      merged.scale *= (themeMod.scaleMult || 1.0);
      merged.rot += themeMod.drot || 0;
    }

    const byExact = theme ? AJI.PART_TRANSFORMS_BY_THEME[`${animalId}_${theme}`]?.[part] : null;
    return byExact ? Object.assign(merged, byExact) : merged;
  };

  // 2. 슬롯머신 1~10단계 설정
  AJI.SLOT_CONFIG = {
    baseSpinCost: 10,
    holdExtraCost: 20
  };

  AJI.SLOT_TIERS = [
    { lv: 1,  nextCost: 50,  minLv: 1, maxLv: 1, gimmick: '기본 3×3 8라인 빙고' },
    { lv: 2,  nextCost: 90,  minLv: 1, maxLv: 2, gimmick: '소환 레벨 상향 (Lv.1~2)' },
    { lv: 3,  nextCost: 140, minLv: 2, maxLv: 3, gimmick: '동전(🪙) 심볼: 꽝 시 동전×4G 환급' },
    { lv: 4,  nextCost: 200, minLv: 2, maxLv: 3, gimmick: '피버 게이지: 꽝 +25%, 100% 시 1줄 확정 빙고' },
    { lv: 5,  nextCost: 280, minLv: 3, maxLv: 4, gimmick: '대각선 보너스: 대각선 빙고 시 동물 Lv+1' },
    { lv: 6,  nextCost: 380, minLv: 4, maxLv: 4, gimmick: '조커(🃏) 심볼: 모든 동물과 연결되는 만능 칸' },
    { lv: 7,  nextCost: 500, minLv: 4, maxLv: 5, gimmick: '스핀 리베이트: 3라인+ 빙고 시 스핀비 100% 환급' },
    { lv: 8,  nextCost: 650, minLv: 5, maxLv: 5, gimmick: '더블 잭팟: 빙고 시 15% 확률로 2마리 소환' },
    { lv: 9,  nextCost: 850, minLv: 5, maxLv: 6, gimmick: '황금 릴: 2열 황금화 + 주력 동물 등장률 대폭 상승' },
    { lv: 10, nextCost: 0,   minLv: 5, maxLv: 7, gimmick: '슈퍼 잭팟: 피버 2배(+50%) + 3라인+ 고레벨(+1~2)' }
  ];

  // 3. 10개 챕터 × 8스테이지 & 보스 데이터
  AJI.CHAPTERS = [
    { ch: 1,  title: '아지왕국 외곽 숲',   bossName: '톱니바퀴 나무꾼 로봇',    bossHp: 18000,   album: ['숲속 산책', '첫 모험'],          bgColor: ['#2d5236', '#1d3626'] },
    { ch: 2,  title: '태엽 항구 & 바다',   bossName: '증기 잠수함 문어 선장',    bossHp: 35000,   album: ['바닷가 물놀이', '모래사장'],      bgColor: ['#1e4e68', '#133145'] },
    { ch: 3,  title: '황금 모래 사막',     bossName: '모래시계 스핑크스 골렘',   bossHp: 62000,   album: ['선글라스 아지', '사막 휴식'],     bgColor: ['#8c6d3f', '#5c4422'] },
    { ch: 4,  title: '증기 기관 광산',     bossName: '드릴 거대 두더지 머신',    bossHp: 105000,  album: ['반짝이는 눈망울', '보물 상자'],   bgColor: ['#4a3728', '#2b1f17'] },
    { ch: 5,  title: '만년설 빙하 마을',   bossName: '제설기 빙하 매머드 로봇',  bossHp: 170000,  album: ['겨울 패딩', '눈밭 산책'],         bgColor: ['#4b6b84', '#2a4257'] },
    { ch: 6,  title: '달콤한 과자 공방',   bossName: '오븐 증기 진저브레드 거인', bossHp: 260000,  album: ['간식 먹방', '생일 케이크'],       bgColor: ['#7c4d5b', '#4d2d39'] },
    { ch: 7,  title: '용암 대장간 협곡',   bossName: '용광로 화염 드래곤 메카',  bossHp: 400000,  album: ['늠름한 카리스마', '용감한 포즈'], bgColor: ['#542822', '#2e1411'] },
    { ch: 8,  title: '유령 태엽 저택',     bossName: '태엽 호박 마차 유령 백작', bossHp: 600000,  album: ['장난꾸러기', '숨바꼭질'],         bgColor: ['#3b2c54', '#211833'] },
    { ch: 9,  title: '은하수 별빛 우주',   bossName: '블랙홀 태엽 UFO 함선',     bossHp: 900000,  album: ['우주 비행사', '밤하늘'],          bgColor: ['#1d2247', '#0f132b'] },
    { ch: 10, title: '천공의 유토피아',    bossName: '천재 박사 & 최종 합체 로봇', bossHp: 1400000, album: ['왕관 쓴 아지 대장', '대가족 엔딩'], bgColor: ['#6e634f', '#3d372c'] }
  ];

  AJI.getStageConfig = function (chapter, stage) {
    const chData = AJI.CHAPTERS[Math.max(0, Math.min(9, chapter - 1))];
    const isBoss = stage === 4 || stage === 8;
    const isFinalBoss = stage === 8;

    let lockedIndices = [];
    if (chapter === 1) lockedIndices = [11, 13, 16, 18];
    else if (chapter <= 3) lockedIndices = [10, 11, 13, 14, 16, 18];
    else lockedIndices = [5, 9, 11, 13, 16, 18, 20, 24];

    const diffMult = Math.pow(1.38, chapter - 1) * (1 + (stage - 1) * 0.14);
    const bossHp = Math.round(chData.bossHp * (isFinalBoss ? 1.55 : 1.0));
    const albumIdx = isBoss ? ((chapter - 1) * 2 + (isFinalBoss ? 2 : 1)) : 0;

    return {
      chapter,
      stage,
      stageCode: `${chapter}-${stage}`,
      chapterTitle: chData.title,
      bgColors: chData.bgColor,
      isBoss,
      isFinalBoss,
      bossName: isFinalBoss ? `각성 ${chData.bossName}` : chData.bossName,
      bossHp,
      bossDef: Math.round(8 + (chapter - 1) * 6 + (isFinalBoss ? 8 : 0)),
      bossJumpInterval: 15,
      bossStunSec: 1.5,
      lockedIndices,
      baseUnlockCost: 30 + (chapter - 1) * 5,
      unlockStepCost: 15,
      startGold: 120 + (chapter - 1) * 15,
      maxWaves: 30,
      diffMult,
      clearAjiCoin: 80 + chapter * 35 + stage * 12 + (isBoss ? 100 : 0),
      albumPhotoNum: albumIdx
    };
  };

  // 4. 로그라이크 특성 마스터 리스트 (43종 일반 + 집중 육성 트리)
  AJI.RL_RARITY_META = {
    common:    { label: '하급', color: '#4ade80', icon: '🟢' },
    rare:      { label: '중급', color: '#38bdf8', icon: '🔵' },
    epic:      { label: '상급', color: '#c084fc', icon: '🟣' },
    legendary: { label: '전설', color: '#facc15', icon: '🟡' }
  };

  AJI.rollRoguelikeRarity = function (wave) {
    let probs;
    if (wave <= 9) probs = { common: 45, rare: 35, epic: 15, legendary: 5 };
    else if (wave <= 19) probs = { common: 30, rare: 40, epic: 20, legendary: 10 };
    else probs = { common: 15, rare: 30, epic: 30, legendary: 25 };

    const roll = Math.random() * 100;
    let acc = 0;
    for (const k of ['common', 'rare', 'epic', 'legendary']) {
      acc += probs[k];
      if (roll <= acc) return k;
    }
    return 'common';
  };

  AJI.RL_COMMON_TRAITS = [
    { id: 'c01', rarity: 'common', name: '짠돌이',          desc: '슬롯 스핀 비용 1G 감소',                      type: 'spinDiscount', val: 1 },
    { id: 'c02', rarity: 'common', name: '체력 단련',       desc: '아지 본체 최대 체력 +30 & 즉시 회복',         type: 'ajiMaxHp',     val: 30 },
    { id: 'c03', rarity: 'common', name: '공격력 강화 I',   desc: '모든 타워 최종 피해량 +3%',                   type: 'allDmgPct',    val: 0.03 },
    { id: 'c04', rarity: 'common', name: '공격 속도 I',     desc: '모든 타워 공격속도 +5%',                      type: 'allSpdPct',    val: 0.05 },
    { id: 'c05', rarity: 'common', name: '기본 이자',       desc: '매 웨이브 종료 시 5G 확정 지급',              type: 'waveGold',     val: 5 },
    { id: 'c06', rarity: 'common', name: '행운의 동전',     desc: '몬스터 처치 시 5% 확률로 1G 추가 획득',       type: 'killBonusCh',  val: 0.05 },
    { id: 'c07', rarity: 'common', name: '끈적한 바닥',     desc: '적 전체 이동속도 3% 감소',                    type: 'enemySlowPct', val: 0.03 },
    { id: 'c08', rarity: 'common', name: '망원경 I',        desc: '모든 타워 공격 사거리 +0.5칸',                type: 'allRangeAdd',  val: 0.5 },
    { id: 'c09', rarity: 'common', name: '소매치기 젤리',   desc: '아지 본체 타격 시 2% 확률로 1G 획득',         type: 'ajiGoldCh',    val: 0.02 },
    { id: 'c10', rarity: 'common', name: '약점 노출',       desc: '적 전체 방어력 1 감소',                       type: 'enemyDefDown', val: 1 },
    { id: 'c11', rarity: 'common', name: '동물 복제기 I',   desc: '대기실의 Lv.1~2 동물 1마리 즉시 복제',        type: 'cloneBench',   val: 1, val2: 2 },

    { id: 'r01', rarity: 'rare',   name: '단골 할인',       desc: '슬롯 스핀 비용 2G 감소',                      type: 'spinDiscount', val: 2 },
    { id: 'r02', rarity: 'rare',   name: '소액 주주',       desc: '매 웨이브 종료 시 15G 확정 지급',             type: 'waveGold',     val: 15 },
    { id: 'r03', rarity: 'rare',   name: '공격력 강화 II',  desc: '모든 타워 최종 피해량 +7%',                   type: 'allDmgPct',    val: 0.07 },
    { id: 'r04', rarity: 'rare',   name: '광속 연사 I',     desc: '모든 타워 공격속도 +10%',                     type: 'allSpdPct',    val: 0.10 },
    { id: 'r05', rarity: 'rare',   name: '망원경 II',       desc: '모든 타워 공격 사거리 +1.0칸',                type: 'allRangeAdd',  val: 1.0 },
    { id: 'r06', rarity: 'rare',   name: '영토 확장',       desc: '잠겨있는 배치 그리드 1칸 무료 영구 개방',     type: 'freeUnlock',   val: 1 },
    { id: 'r07', rarity: 'rare',   name: '마법 젤리',       desc: '아지 본체 젤리 발바닥 고정 피해 +20',         type: 'ajiDmgAdd',    val: 20 },
    { id: 'r08', rarity: 'rare',   name: '관통탄',          desc: '물리 공격 시 적 방어력 10% 무시',             type: 'physPenPct',   val: 0.10 },
    { id: 'r09', rarity: 'rare',   name: '마력 관통',       desc: '마법 공격 시 적 방어력 10% 추가 무시(기본50%+)', type: 'magicPenPct',  val: 0.10 },
    { id: 'r10', rarity: 'rare',   name: '밀렵꾼',          desc: '동물 타워 판매 시 획득 골드 +50%',            type: 'sellBonusPct', val: 0.50 },
    { id: 'r11', rarity: 'rare',   name: '동물 복제기 II',  desc: '대기실의 Lv.3~4 동물 1마리 즉시 복제',        type: 'cloneBench',   val: 3, val2: 4 },

    { id: 'e01', rarity: 'epic',   name: '무료 업글',       desc: '슬롯머신 1단계 즉시 무료 업그레이드',         type: 'freeSlotUp',   val: 1 },
    { id: 'e02', rarity: 'epic',   name: '황금 릴 각인',    desc: '현재 주력 동물 슬롯 등장 가중치 +35%',        type: 'focusBoost',   val: 0.35 },
    { id: 'e03', rarity: 'epic',   name: '대주주',          desc: '매 웨이브 종료 시 30G 확정 지급',             type: 'waveGold',     val: 30 },
    { id: 'e04', rarity: 'epic',   name: '저격수',          desc: '모든 타워 사거리 +1.5칸',                     type: 'allRangeAdd',  val: 1.5 },
    { id: 'e05', rarity: 'epic',   name: '공격력 강화 III', desc: '모든 타워 최종 피해량 +15%',                  type: 'allDmgPct',    val: 0.15 },
    { id: 'e06', rarity: 'epic',   name: '연발 사격',       desc: '단일 공격 타워가 적 1마리 추가 동시 타격',    type: 'extraTarget',  val: 1 },
    { id: 'e07', rarity: 'epic',   name: '치명상',          desc: '모든 공격에 치명타 확률 +15% (2배 피해)',     type: 'critChance',   val: 0.15 },
    { id: 'e08', rarity: 'epic',   name: '시너지 폭발',     desc: '오라·장판·디버프 효율 +30%',                  type: 'synergyPct',   val: 0.30 },
    { id: 'e09', rarity: 'epic',   name: '고급 지원병',     desc: '대기실에 Lv.4 무작위 출전 동물 1마리 즉시 합류', type: 'spawnRandom', val: 4 },
    { id: 'e10', rarity: 'epic',   name: '동물 복제기 III', desc: '대기실의 Lv.5~6 동물 1마리 즉시 복제',        type: 'cloneBench',   val: 5, val2: 6 },
    { id: 'e11', rarity: 'epic',   name: '허약 체질',       desc: '앞으로 등장하는 적 체력 12% 약화',            type: 'enemyHpDown',  val: 0.12 },

    { id: 'l01', rarity: 'legendary', name: '체급 압축',       desc: '레벨이 ±1 차이 나더라도 강제 머지 가능!',     type: 'flexMerge',    val: 1 },
    { id: 'l02', rarity: 'legendary', name: '잭팟 축복',       desc: '빙고 성공 시 무조건 +1레벨 동물 소환',        type: 'bingoLvUp',    val: 1 },
    { id: 'l03', rarity: 'legendary', name: '처형인',          desc: '체력 10% 이하 일반 몬스터 즉사 (보스 제외)',  type: 'executePct',   val: 0.10 },
    { id: 'l04', rarity: 'legendary', name: '황금 거위',       desc: '매 웨이브 종료 시 60G 확정 지급',             type: 'waveGold',     val: 60 },
    { id: 'l05', rarity: 'legendary', name: '수호견 분노',     desc: '아지 본체 마법 젤리 고정 피해 3배 증가!',     type: 'ajiDmgMult',   val: 3.0 },
    { id: 'l06', rarity: 'legendary', name: '강제 각성',       desc: '필드 Lv.1~4 동물 중 1마리 즉시 Lv.5 진화!',   type: 'forceEvo5',    val: 5 },
    { id: 'l07', rarity: 'legendary', name: '동물 복제기 IV',  desc: '대기실의 Lv.7 동물 1마리 즉시 복제',          type: 'cloneBench',   val: 7, val2: 7 },
    { id: 'l08', rarity: 'legendary', name: '전설 지원병',     desc: '대기실에 Lv.7 무작위 출전 동물 1마리 즉시 합류', type: 'spawnRandom', val: 7 },
    { id: 'l09', rarity: 'legendary', name: '한파 주의보',     desc: '매 15초마다 필드의 모든 일반 몬스터 1.5초 기절', type: 'frostWave',  val: 1.5 },
    { id: 'l10', rarity: 'legendary', name: '일당백',          desc: '필드 최고 레벨 동물 1마리 공속·피해량 +50%',  type: 'aceBoost',     val: 0.50 }
  ];

  AJI.buildFocusTraits = function (deckIds, focusLevels) {
    const out = [];
    (deckIds || AJI.DEFAULT_DECK_7).forEach(aid => {
      const def = AJI.ANIMALS[aid];
      if (!def) return;
      const curStep = (focusLevels && focusLevels[aid]) || 0;
      if (curStep === 0) {
        out.push({
          id: `focus_${aid}_1`, rarity: 'common', isFocus: true, animalId: aid, step: 1,
          name: `${def.name} 집중 훈련`,
          desc: `${def.name} 공격력 +15% & 슬롯 등장 확률 +25% (중급 각성 해금)`,
          type: 'focusTree', val: 1
        });
      } else if (curStep === 1) {
        out.push({
          id: `focus_${aid}_2`, rarity: 'rare', isFocus: true, animalId: aid, step: 2,
          name: `${def.name} 각성`,
          desc: `${def.name} 공속 +20%, 스킬 효율 +30%, 슬롯 확률 추가 +20%`,
          type: 'focusTree', val: 2
        });
      } else if (curStep === 2) {
        out.push({
          id: `focus_${aid}_3e`, rarity: 'epic', isFocus: true, animalId: aid, step: 3,
          name: `${def.name} 마스터`,
          desc: `${def.name} 최종 피해량 +45% + 궁극 특화 강화!`,
          type: 'focusTree', val: 3
        });
        out.push({
          id: `focus_${aid}_3l`, rarity: 'legendary', isFocus: true, animalId: aid, step: 3,
          name: `${def.name} 그랜드 마스터`,
          desc: `${def.name} 최종 피해량 +70% + 공속 +25% + 궁극 각성!`,
          type: 'focusTree', val: 3
        });
      }
    });
    return out;
  };

  // 5. 9종 테마 × 3파츠 × 4등급 코스튬 & 4/8/12/16 세트 & 애착보물 10종
  AJI.COSTUME_THEMES = [
    { id: 'adventurer', name: '모험가',     icon: '🧭', color: '#d97706', rarity: 'common',    atkPct: 0.05 },
    { id: 'pierrot',    name: '삐에로',     icon: '🤡', color: '#ec4899', rarity: 'common',    atkPct: 0.05 },
    { id: 'suit',       name: '정장',       icon: '🤵', color: '#64748b', rarity: 'rare',      atkPct: 0.08 },
    { id: 'uniform',    name: '교복',       icon: '🎓', color: '#3b82f6', rarity: 'rare',      atkPct: 0.08 },
    { id: 'noble',      name: '귀족',       icon: '👑', color: '#a855f7', rarity: 'epic',      atkPct: 0.12 },
    { id: 'christmas',  name: '크리스마스', icon: '🎄', color: '#16a34a', rarity: 'epic',      atkPct: 0.12 },
    { id: 'hanbok',     name: '한복',       icon: '👘', color: '#e11d48', rarity: 'epic',      atkPct: 0.12 },
    { id: 'angel',      name: '천사',       icon: '👼', color: '#38bdf8', rarity: 'legendary', atkPct: 0.18 },
    { id: 'devil',      name: '악마',       icon: '😈', color: '#dc2626', rarity: 'legendary', atkPct: 0.18 }
  ];

  const EYEWEAR_LENS_THEMES = new Set(['adventurer', 'suit', 'uniform', 'hanbok', 'devil']);

  AJI.COSTUME_PARTS = [
    { id: 'head', name: '머리 장식', shortName: '머리', icon: '🎩', desc: '모자·왕관·머리띠' },
    { id: 'face', name: '얼굴 장식', shortName: '얼굴', icon: '🕶️', desc: '안경·고글·가면' },
    { id: 'back', name: '등 장식',   shortName: '등',   icon: '🪽', desc: '망토·날개·배낭' }
  ];

  AJI.COSTUME_RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

  AJI.COSTUME_RARITY_META = {
    common:    { id: 'common',    label: '일반', icon: '🟢', color: '#4ade80', rank: 1, dropPct: 50, baseAtk: 0.02, stepAtk: 0.005, nextRarity: 'rare',      promoteCost: 500  },
    rare:      { id: 'rare',      label: '희귀', icon: '🔵', color: '#38bdf8', rank: 2, dropPct: 32, baseAtk: 0.05, stepAtk: 0.010, nextRarity: 'epic',      promoteCost: 2000 },
    epic:      { id: 'epic',      label: '영웅', icon: '🟣', color: '#c084fc', rank: 3, dropPct: 14, baseAtk: 0.10, stepAtk: 0.015, nextRarity: 'legendary', promoteCost: 8000 },
    legendary: { id: 'legendary', label: '전설', icon: '🟡', color: '#facc15', rank: 4, dropPct: 4,  baseAtk: 0.18, stepAtk: 0.025, nextRarity: null,        promoteCost: 0    }
  };

  AJI.COSTUME_SET_TIERS = [
    { count: 4,  label: '4세트',  stat: 'allDmgPct', val: 0.10, desc: '전체 공격력 +10%' },
    { count: 8,  label: '8세트',  stat: 'allSpdPct', val: 0.12, desc: '전체 공격속도 +12%' },
    { count: 12, label: '12세트', stat: 'allDmgPct', val: 0.25, desc: '전체 최종 피해 +25%' },
    { count: 16, label: '16세트', stat: 'allDmgPct', val: 0.50, desc: '전체 최종 피해 +50%' }
  ];

  AJI.TREASURES = [
    { id: 'tr_leaf',        name: '바스락 단풍 낙엽',   rarity: 'common',    icon: '🍁', stat: 'allDmgPct', base: 0.04, step: 0.02,  desc: '산책길 최애 낙엽: 모든 동물 공격력 증가' },
    { id: 'tr_bone',        name: '황금 뼈다귀 간식',   rarity: 'common',    icon: '🦴', stat: 'startGold', base: 10,   step: 5,     desc: '스테이지 시작 골드 증가' },
    { id: 'tr_ball',        name: '삑삑이 고무공',      rarity: 'common',    icon: '🎾', stat: 'allSpdPct', base: 0.04, step: 0.015, desc: '모든 동물 공격속도 증가' },
    { id: 'tr_rope_blue',   name: '파랑·하양 밧줄 터그', rarity: 'rare',     icon: '🪢', stat: 'allDmgPct', base: 0.06, step: 0.025, desc: '아지가 좋아하는 파란 밧줄: 모든 동물 공격력 증가' },
    { id: 'tr_rope_purple', name: '보라·하양 밧줄 터그', rarity: 'rare',     icon: '🪢', stat: 'allSpdPct', base: 0.06, step: 0.025, desc: '아지가 좋아하는 보라 밧줄: 모든 동물 공격속도 증가' },
    { id: 'tr_leash',       name: '태엽 산책 하네스',   rarity: 'rare',      icon: '🦮', stat: 'ajiMaxHp',  base: 15,   step: 8,     desc: '아지 본체 최대 체력 증가' },
    { id: 'tr_doll',        name: '불가사리 애착 인형', rarity: 'epic',      icon: '⭐', stat: 'ajiDmgPct', base: 0.15, step: 0.05,  desc: '단골 이모가 선물한 애착 인형: 아지 마법 젤리 피해 증가' },
    { id: 'tr_pillow',      name: '왕실 벨벳 방석',     rarity: 'epic',      icon: '🛏️', stat: 'allDmgPct', base: 0.09, step: 0.03,  desc: '모든 동물 공격력 대폭 증가' },
    { id: 'tr_brush',       name: '황금빛 털 브러시',   rarity: 'legendary', icon: '🪮', stat: 'allSpdPct', base: 0.12, step: 0.04,  desc: '모든 동물 공격속도 대폭 증가' },
    { id: 'tr_core',        name: '미니 무한의 태엽',   rarity: 'legendary', icon: '⚙️', stat: 'allDmgPct', base: 0.15, step: 0.05,  desc: '전설의 태엽: 모든 동물 공격력 극대화' }
  ];

  AJI.ALBUM_PHOTOS = [];
  AJI.CHAPTERS.forEach(c => {
    const idx1 = (c.ch - 1) * 2 + 1;
    const idx2 = (c.ch - 1) * 2 + 2;
    const pad = n => String(n).padStart(2, '0');
    AJI.ALBUM_PHOTOS.push({
      num: idx1, chapter: c.ch, stage: 4,
      title: `Ch.${c.ch} ${c.album[0]}`,
      file: `images/album/album_${pad(idx1)}.jpg`
    });
    AJI.ALBUM_PHOTOS.push({
      num: idx2, chapter: c.ch, stage: 8,
      title: `Ch.${c.ch} ${c.album[1]}`,
      file: `images/album/album_${pad(idx2)}.jpg`
    });
  });

  // 6. 로컬 세이브 시스템
  const SAVE_KEY = 'aji_kingdom_expedition_save_v1';

  function createEmptyParts() {
    return { head: null, face: null, back: null };
  }

  function createDefaultSave() {
    const ownedAnimals = {};
    AJI.DEFAULT_DECK_7.forEach(id => {
      ownedAnimals[id] = { level: 1, cards: 1, parts: createEmptyParts() };
    });
    return {
      ajiCoin: 300,
      gem: 500,
      stamp: 0,
      ajiHpLv: 1,
      ajiDmgLv: 1,
      ajiBuffLv: 1,
      equippedAjiCostume: null,
      selectedChapter: 1,
      selectedStage: 1,
      clearedStages: {},
      deck: [...AJI.DEFAULT_DECK_7],
      ownedAnimals,
      ownedAjiCostumes: {},
      ownedAnimalCostumes: {},
      ownedCostumes: {},
      ownedTreasures: {},
      unlockedAlbums: {},
      ajiCostumePity: 0,
      animalCostumePity: 0,
      treasurePity: 0
    };
  }

  function migrateSaveData(data) {
    const d = Object.assign(createDefaultSave(), data || {});
    if (!Array.isArray(d.deck) || d.deck.length !== 7) d.deck = [...AJI.DEFAULT_DECK_7];
    if (!d.ownedAjiCostumes || typeof d.ownedAjiCostumes !== 'object') d.ownedAjiCostumes = {};
    if (!d.ownedAnimalCostumes || typeof d.ownedAnimalCostumes !== 'object') d.ownedAnimalCostumes = {};
    if (!d.ownedCostumes || typeof d.ownedCostumes !== 'object') d.ownedCostumes = {};
    if (typeof d.ajiCostumePity !== 'number') d.ajiCostumePity = typeof d.costumePity === 'number' ? d.costumePity : 0;
    if (typeof d.animalCostumePity !== 'number') d.animalCostumePity = 0;

    if (Object.keys(d.ownedCostumes).length > 0 && Object.keys(d.ownedAjiCostumes).length === 0) {
      const legacyRarityMap = {
        adventurer: 'common', pierrot: 'common',
        suit: 'rare', uniform: 'rare',
        noble: 'epic', christmas: 'epic', hanbok: 'epic',
        angel: 'legendary', devil: 'legendary'
      };
      Object.entries(d.ownedCostumes).forEach(([themeId, oldEntry]) => {
        const rar = legacyRarityMap[themeId] || 'common';
        const key = `${themeId}_${rar}`;
        const lv = Math.min(10, Math.max(1, (oldEntry && oldEntry.level) || 1));
        d.ownedAjiCostumes[key] = { level: lv, exp: 0, extra: 0 };
      });
      if (typeof d.equippedAjiCostume === 'string' && d.equippedAjiCostume) {
        const rar = legacyRarityMap[d.equippedAjiCostume] || 'common';
        d.equippedAjiCostume = { theme: d.equippedAjiCostume, rarity: rar };
      }
    }

    if (typeof d.equippedAjiCostume === 'string') {
      if (!d.equippedAjiCostume) {
        d.equippedAjiCostume = null;
      } else {
        const matchedKey = Object.keys(d.ownedAjiCostumes).find(k => k.startsWith(`${d.equippedAjiCostume}_`));
        d.equippedAjiCostume = matchedKey
          ? { theme: d.equippedAjiCostume, rarity: matchedKey.split('_').pop() }
          : null;
      }
    } else if (d.equippedAjiCostume && (!d.equippedAjiCostume.theme || !d.equippedAjiCostume.rarity)) {
      d.equippedAjiCostume = null;
    }

    if (!d.ownedAnimals || typeof d.ownedAnimals !== 'object') d.ownedAnimals = {};
    AJI.DEFAULT_DECK_7.forEach(aid => {
      if (!d.ownedAnimals[aid]) d.ownedAnimals[aid] = { level: 1, cards: 1, parts: createEmptyParts() };
    });
    Object.keys(d.ownedAnimals).forEach(aid => {
      const entry = d.ownedAnimals[aid];
      if (!entry.parts || typeof entry.parts !== 'object') {
        entry.parts = createEmptyParts();
      } else {
        ['head', 'face', 'back'].forEach(p => {
          if (entry.parts[p] === undefined) entry.parts[p] = null;
        });
      }
    });

    if (d.ownedTreasures && d.ownedTreasures.tr_rope) {
      if (!d.ownedTreasures.tr_rope_blue) {
        d.ownedTreasures.tr_rope_blue = d.ownedTreasures.tr_rope;
      }
      delete d.ownedTreasures.tr_rope;
    }

    return d;
  }

  AJI.Save = {
    data: createDefaultSave(),
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        this.data = migrateSaveData(raw ? JSON.parse(raw) : createDefaultSave());
      } catch (e) {
        this.data = createDefaultSave();
      }
      return this.data;
    },
    save() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {}
    },
    reset() {
      this.data = createDefaultSave();
      this.save();
    }
  };
  AJI.Save.load();

  // 7. 코스튬 성장 · 확정 상위 승급 · 장착 · 22파츠 세트 계산 엔진
  AJI.Costume = {
    makeAjiKey(theme, rarity) { return `${theme}_${rarity}`; },
    makeAnimalKey(animalId, part, theme, rarity) { return `${animalId}_${part}_${theme}_${rarity}`; },

    parseAjiKey(key) {
      const idx = key.lastIndexOf('_');
      if (idx < 0) return null;
      return { theme: key.slice(0, idx), rarity: key.slice(idx + 1) };
    },

    parseAnimalKey(key) {
      const parts = key.split('_');
      if (parts.length < 4) return null;
      return { animalId: parts[0], part: parts[1], theme: parts[2], rarity: parts[3] };
    },

    getTheme(themeId) {
      return AJI.COSTUME_THEMES.find(t => t.id === themeId) || AJI.COSTUME_THEMES[0];
    },
    getPart(partId) {
      return AJI.COSTUME_PARTS.find(p => p.id === partId) || AJI.COSTUME_PARTS[0];
    },
    getRarityMeta(rarity) {
      return AJI.COSTUME_RARITY_META[rarity] || AJI.COSTUME_RARITY_META.common;
    },
    getExpNeed(level) {
      if (level >= 10) return 0;
      return Math.max(2, level + 1);
    },
    getAtkBonus(rarity, level) {
      const meta = this.getRarityMeta(rarity);
      const lv = Math.min(10, Math.max(1, level || 1));
      return Math.round((meta.baseAtk + (lv - 1) * meta.stepAtk) * 10000) / 10000;
    },
    rollRarity(pityCount) {
      if ((pityCount || 0) >= 49) return 'legendary';
      const r = Math.random() * 100;
      if (r < 4) return 'legendary';
      if (r < 18) return 'epic';
      if (r < 50) return 'rare';
      return 'common';
    },

    applyCopies(entry, copies) {
      let levelsGained = 0;
      let extraGained = 0;
      for (let i = 0; i < copies; i++) {
        if (entry.level >= 10) {
          entry.extra = (entry.extra || 0) + 1;
          extraGained++;
        } else {
          entry.exp = (entry.exp || 0) + 1;
          const need = this.getExpNeed(entry.level);
          if (entry.exp >= need) {
            entry.exp -= need;
            entry.level++;
            levelsGained++;
          }
        }
      }
      return { levelsGained, extraGained };
    },

    grantToStore(store, key, amount = 1) {
      const isNew = !store[key];
      let levelsGained = 0;
      let extraGained = 0;

      if (isNew) {
        store[key] = { level: 1, exp: 0, extra: 0 };
        if (amount > 1) {
          const res = this.applyCopies(store[key], amount - 1);
          levelsGained = res.levelsGained;
          extraGained = res.extraGained;
        }
      } else {
        const res = this.applyCopies(store[key], amount);
        levelsGained = res.levelsGained;
        extraGained = res.extraGained;
      }

      return { isNew, levelsGained, extraGained, entry: store[key] };
    },

    grantAjiCostume(theme, rarity, amount = 1) {
      return this.grantToStore(AJI.Save.data.ownedAjiCostumes, this.makeAjiKey(theme, rarity), amount);
    },

    grantAnimalCostume(animalId, part, theme, rarity, amount = 1) {
      if (AJI.Assets?.getAnimalPartImg) AJI.Assets.getAnimalPartImg(animalId, theme, part);
      return this.grantToStore(AJI.Save.data.ownedAnimalCostumes, this.makeAnimalKey(animalId, part, theme, rarity), amount);
    },

    equipAjiCostume(theme, rarity) {
      const d = AJI.Save.data;
      if (!theme || !rarity) {
        d.equippedAjiCostume = null;
        AJI.Save.save();
        return true;
      }
      if (!d.ownedAjiCostumes[this.makeAjiKey(theme, rarity)]) return false;
      d.equippedAjiCostume = { theme, rarity };
      AJI.Save.save();
      return true;
    },

    equipAnimalPart(animalId, part, theme, rarity) {
      const d = AJI.Save.data;
      const oa = d.ownedAnimals[animalId];
      if (!oa) return false;
      if (!oa.parts) oa.parts = createEmptyParts();

      if (!theme || !rarity) {
        oa.parts[part] = null;
        AJI.Save.save();
        if (AJI.Assets?.notify) AJI.Assets.notify();
        return true;
      }
      if (!d.ownedAnimalCostumes[this.makeAnimalKey(animalId, part, theme, rarity)]) return false;
      oa.parts[part] = { theme, rarity };
      AJI.Save.save();
      if (AJI.Assets?.getAnimalPartImg) AJI.Assets.getAnimalPartImg(animalId, theme, part);
      if (AJI.Assets?.notify) AJI.Assets.notify();
      return true;
    },

    hasAnyEquippedPart(animalId) {
      const parts = AJI.Save.data.ownedAnimals?.[animalId]?.parts;
      if (!parts) return false;
      return Boolean(parts.head?.theme || parts.face?.theme || parts.back?.theme);
    },

    getEquippedAnimalPart(animalId, part) {
      const d = AJI.Save.data;
      const eq = d.ownedAnimals?.[animalId]?.parts?.[part] || null;
      if (!eq || !eq.theme || !eq.rarity) return null;
      const key = this.makeAnimalKey(animalId, part, eq.theme, eq.rarity);
      const entry = d.ownedAnimalCostumes[key];
      if (!entry) return null;
      const meta = this.getRarityMeta(eq.rarity);
      const themeInfo = this.getTheme(eq.theme);
      return {
        key, animalId, part,
        theme: eq.theme, themeName: themeInfo.name, themeIcon: themeInfo.icon,
        rarity: eq.rarity, rarityLabel: meta.label, rarityIcon: meta.icon,
        level: entry.level, exp: entry.exp || 0, extra: entry.extra || 0,
        expNeed: this.getExpNeed(entry.level),
        atkPct: this.getAtkBonus(eq.rarity, entry.level)
      };
    },

    getOwnedAnimalParts(animalId, part) {
      const d = AJI.Save.data;
      const prefix = `${animalId}_${part}_`;
      const eq = d.ownedAnimals[animalId]?.parts?.[part] || null;
      const list = [];

      Object.entries(d.ownedAnimalCostumes || {}).forEach(([key, entry]) => {
        if (!key.startsWith(prefix) || !entry) return;
        const parsed = this.parseAnimalKey(key);
        if (!parsed) return;
        const meta = this.getRarityMeta(parsed.rarity);
        const themeInfo = this.getTheme(parsed.theme);
        const isEquipped = Boolean(eq && eq.theme === parsed.theme && eq.rarity === parsed.rarity);
        list.push({
          key, animalId: parsed.animalId, part: parsed.part,
          theme: parsed.theme, themeName: themeInfo.name, themeIcon: themeInfo.icon,
          rarity: parsed.rarity, rarityRank: meta.rank, rarityLabel: meta.label, rarityIcon: meta.icon,
          level: entry.level, exp: entry.exp || 0, extra: entry.extra || 0,
          expNeed: this.getExpNeed(entry.level),
          atkPct: this.getAtkBonus(parsed.rarity, entry.level),
          isEquipped,
          canPromote: Boolean(entry.level >= 10 && meta.nextRarity),
          nextRarity: meta.nextRarity,
          promoteCost: meta.promoteCost
        });
      });

      list.sort((a, b) => {
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        if (b.level !== a.level) return b.level - a.level;
        return a.theme.localeCompare(b.theme);
      });
      return list;
    },

    getOwnedAjiList() {
      const d = AJI.Save.data;
      const eq = d.equippedAjiCostume;
      const list = [];

      Object.entries(d.ownedAjiCostumes || {}).forEach(([key, entry]) => {
        if (!entry) return;
        const parsed = this.parseAjiKey(key);
        if (!parsed) return;
        const meta = this.getRarityMeta(parsed.rarity);
        const themeInfo = this.getTheme(parsed.theme);
        const isEquipped = Boolean(eq && eq.theme === parsed.theme && eq.rarity === parsed.rarity);
        list.push({
          key, theme: parsed.theme, themeName: themeInfo.name, themeIcon: themeInfo.icon,
          rarity: parsed.rarity, rarityRank: meta.rank, rarityLabel: meta.label, rarityIcon: meta.icon,
          level: entry.level, exp: entry.exp || 0, extra: entry.extra || 0,
          expNeed: this.getExpNeed(entry.level),
          atkPct: this.getAtkBonus(parsed.rarity, entry.level),
          isEquipped,
          canPromote: Boolean(entry.level >= 10 && meta.nextRarity),
          nextRarity: meta.nextRarity,
          promoteCost: meta.promoteCost
        });
      });

      list.sort((a, b) => {
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        if (b.level !== a.level) return b.level - a.level;
        return a.theme.localeCompare(b.theme);
      });
      return list;
    },

    canPartPromote(animalId, part) {
      return this.getOwnedAnimalParts(animalId, part).some(item => item.canPromote);
    },
    canAnyAnimalPartPromote(animalId) {
      return ['head', 'face', 'back'].some(p => this.canPartPromote(animalId, p));
    },

    getEquippedAjiInfo() {
      const d = AJI.Save.data;
      const eq = d.equippedAjiCostume;
      if (!eq || !eq.theme || !eq.rarity) return null;
      const key = this.makeAjiKey(eq.theme, eq.rarity);
      const entry = d.ownedAjiCostumes[key];
      const themeInfo = this.getTheme(eq.theme);
      const rMeta = this.getRarityMeta(eq.rarity);
      const level = entry ? entry.level : 1;
      return {
        theme: eq.theme,
        themeName: themeInfo.name,
        themeIcon: themeInfo.icon,
        rarity: eq.rarity,
        rarityLabel: rMeta.label,
        rarityIcon: rMeta.icon,
        rarityColor: rMeta.color,
        level,
        atkPct: this.getAtkBonus(eq.rarity, level)
      };
    },

    promoteAjiCostume(theme, rarity) {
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
    },

    promoteAnimalCostume(animalId, part, theme, rarity) {
      const d = AJI.Save.data;
      const meta = this.getRarityMeta(rarity);
      if (!meta.nextRarity) return { ok: false, reason: '이미 최고 등급(전설)입니다.' };
      if ((d.ajiCoin || 0) < meta.promoteCost) {
        return { ok: false, reason: `아지코인이 부족합니다 (🪙${meta.promoteCost.toLocaleString()} 필요).` };
      }

      const oldKey = this.makeAnimalKey(animalId, part, theme, rarity);
      const item = d.ownedAnimalCostumes[oldKey];
      if (!item || item.level < 10) return { ok: false, reason: 'Lv.10 달성 후 상위 승급이 가능합니다.' };

      d.ajiCoin -= meta.promoteCost;
      const leftover = item.extra || 0;
      if (leftover > 0) {
        d.ownedAnimalCostumes[oldKey] = { level: 1, exp: 0, extra: 0 };
        if (leftover > 1) this.applyCopies(d.ownedAnimalCostumes[oldKey], leftover - 1);
      } else {
        delete d.ownedAnimalCostumes[oldKey];
      }

      const nextRarity = meta.nextRarity;
      const grantRes = this.grantAnimalCostume(animalId, part, theme, nextRarity, 1);

      const oa = d.ownedAnimals[animalId];
      const eq = oa && oa.parts ? oa.parts[part] : null;
      if (eq && eq.theme === theme && eq.rarity === rarity) {
        oa.parts[part] = { theme, rarity: nextRarity };
      }

      AJI.Save.save();
      if (AJI.Assets?.notify) AJI.Assets.notify();
      return { ok: true, nextRarity, grantRes };
    },

    getEquippedSetSummary() {
      const d = AJI.Save.data;
      const themeCounts = {};
      let totalEquipped = 0;
      let totalPartsAtkPct = 0;

      if (d.equippedAjiCostume && d.equippedAjiCostume.theme && d.equippedAjiCostume.rarity) {
        const entry = d.ownedAjiCostumes[this.makeAjiKey(d.equippedAjiCostume.theme, d.equippedAjiCostume.rarity)];
        if (entry) {
          totalEquipped++;
          themeCounts[d.equippedAjiCostume.theme] = (themeCounts[d.equippedAjiCostume.theme] || 0) + 1;
          totalPartsAtkPct += this.getAtkBonus(d.equippedAjiCostume.rarity, entry.level);
        }
      }

      (d.deck || []).forEach(aid => {
        const oa = d.ownedAnimals[aid];
        if (!oa || !oa.parts) return;
        ['head', 'face', 'back'].forEach(part => {
          const eq = oa.parts[part];
          if (!eq || !eq.theme || !eq.rarity) return;
          const entry = d.ownedAnimalCostumes[this.makeAnimalKey(aid, part, eq.theme, eq.rarity)];
          if (entry) {
            totalEquipped++;
            themeCounts[eq.theme] = (themeCounts[eq.theme] || 0) + 1;
            totalPartsAtkPct += this.getAtkBonus(eq.rarity, entry.level) * 0.5;
          }
        });
      });

      let setDmgPct = 0;
      let setSpdPct = 0;
      const activeSets = [];
      const themeProgress = [];

      Object.entries(themeCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([themeId, cnt]) => {
          const tInfo = this.getTheme(themeId);
          let highestTier = 0;
          AJI.COSTUME_SET_TIERS.forEach(tier => {
            if (cnt >= tier.count) {
              highestTier = tier.count;
              if (tier.stat === 'allDmgPct') setDmgPct += tier.val;
              else if (tier.stat === 'allSpdPct') setSpdPct += tier.val;
            }
          });
          themeProgress.push({ themeId, name: tInfo.name, icon: tInfo.icon, count: cnt, highestTier });
          if (highestTier > 0) activeSets.push(`${tInfo.icon}${tInfo.name} ${highestTier}세트(${cnt}/22)`);
        });

      return {
        totalEquipped, maxParts: 22, themeCounts, themeProgress, activeSets,
        totalPartsAtkPct, setDmgPct, setSpdPct
      };
    }
  };

  // 8. 아웃게임 영구 보너스 & 전투 공식 계산기 (안 B: 단일 방어력 + 비대칭 물리/마법)
  AJI.getTier = function (level) {
    if (level >= 8) return 3;
    if (level >= 5) return 2;
    return 1;
  };

  AJI.getTierMult = function (tier) {
    return tier === 3 ? 2.2 : (tier === 2 ? 1.5 : 1.0);
  };

  AJI.getOutgameBonuses = function () {
    const d = AJI.Save.data;
    let allDmgPct = 0, allSpdPct = 0, startGoldBonus = 0;
    let ajiMaxHpBonus = (d.ajiHpLv - 1) * 15;
    let ajiDmgBonus = (d.ajiDmgLv - 1) * 4;
    let ajiBuffBonus = (d.ajiBuffLv - 1) * 0.05;
    let ajiDmgPct = 0;

    AJI.TREASURES.forEach(tr => {
      const own = d.ownedTreasures[tr.id];
      if (!own) return;
      const val = tr.base + (own.level - 1) * tr.step;
      if (tr.stat === 'allDmgPct') allDmgPct += val;
      else if (tr.stat === 'allSpdPct') allSpdPct += val;
      else if (tr.stat === 'startGold') startGoldBonus += val;
      else if (tr.stat === 'ajiMaxHp') ajiMaxHpBonus += val;
      else if (tr.stat === 'ajiDmgPct') ajiDmgPct += val;
    });

    const cosSum = AJI.Costume.getEquippedSetSummary();
    allDmgPct += cosSum.totalPartsAtkPct + cosSum.setDmgPct;
    allSpdPct += cosSum.setSpdPct;

    return {
      allDmgPct, allSpdPct, startGoldBonus,
      ajiMaxHpBonus, ajiDmgBonus, ajiBuffBonus, ajiDmgPct
    };
  };

  AJI.calcAttack = function (animalId, level, extraPct = 0) {
    const def = AJI.ANIMALS[animalId];
    if (!def) return 10;
    const tier = AJI.getTier(level);
    const base = def.dmg[tier - 1];
    if (base <= 0) return 0;
    const owned = AJI.Save.data.ownedAnimals[animalId];
    const cardBonus = owned ? (owned.level - 1) * 2 : 0;
    const outBonus = AJI.getOutgameBonuses().allDmgPct;
    return (base + cardBonus) * (1 + (level - 1) * 0.25) * AJI.getTierMult(tier) * (1 + outBonus + extraPct);
  };

  AJI.COMBAT_RULES = {
    mode: 'singleDef_asymmetric',
    magicBasePenPct: 0.50,
    maxTotalPenPct: 0.90,
    defenseConst: 100
  };

  AJI.calcActualDamage = function (baseDmg, defense, element, penPct = 0) {
    if (element === 'TrueDamage') return baseDmg;
    const rules = AJI.COMBAT_RULES;
    const innatePen = element === 'Magic' ? rules.magicBasePenPct : 0;
    const totalPen = Math.min(rules.maxTotalPenPct, innatePen + Math.max(0, penPct || 0));
    const effDef = Math.max(0, (defense || 0) * (1 - totalPen));
    return baseDmg * (rules.defenseConst / (rules.defenseConst + effDef));
  };

  // 9. 자동 이미지 로더 + 미세 티끌 제거 크롭 + 공용 9장 시트 자동 3분할 엔진
  function findCleanAlphaBounds(data, w, h, alphaThresh = 22, eraseNoise = false) {
    const totalPx = w * h;
    const labels = new Int32Array(totalPx);
    const queue = new Int32Array(totalPx);
    const comps = [];
    let labelId = 0;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x;
        if (labels[idx] !== 0 || data[idx * 4 + 3] <= alphaThresh) continue;

        labelId++;
        let head = 0;
        let tail = 0;
        queue[tail++] = idx;
        labels[idx] = labelId;

        let minX = x, maxX = x, minY = y, maxY = y, area = 0;

        while (head < tail) {
          const cur = queue[head++];
          area++;
          const cy = Math.floor(cur / w);
          const cx = cur - cy * w;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const y0 = cy > 0 ? cy - 1 : 0;
          const y1 = cy < h - 1 ? cy + 1 : h - 1;
          const x0 = cx > 0 ? cx - 1 : 0;
          const x1 = cx < w - 1 ? cx + 1 : w - 1;

          for (let ny = y0; ny <= y1; ny++) {
            const nRow = ny * w;
            for (let nx = x0; nx <= x1; nx++) {
              const nIdx = nRow + nx;
              if (labels[nIdx] === 0 && data[nIdx * 4 + 3] > alphaThresh) {
                labels[nIdx] = labelId;
                queue[tail++] = nIdx;
              }
            }
          }
        }

        comps.push({ id: labelId, area, minX, minY, maxX, maxY });
      }
    }

    if (comps.length === 0) return null;

    let maxArea = 0;
    for (let i = 0; i < comps.length; i++) {
      if (comps[i].area > maxArea) maxArea = comps[i].area;
    }

    const majorThreshold = Math.min(maxArea, Math.max(4, maxArea * 0.045));
    let mMinX = w, mMinY = h, mMaxX = -1, mMaxY = -1;
    const keepSet = new Uint8Array(labelId + 1);

    for (let i = 0; i < comps.length; i++) {
      const c = comps[i];
      if (c.area >= majorThreshold) {
        keepSet[c.id] = 1;
        if (c.minX < mMinX) mMinX = c.minX;
        if (c.maxX > mMaxX) mMaxX = c.maxX;
        if (c.minY < mMinY) mMinY = c.minY;
        if (c.maxY > mMaxY) mMaxY = c.maxY;
      }
    }

    const majorSpan = Math.max(16, mMaxX - mMinX + 1, mMaxY - mMinY + 1);
    const nearMargin = Math.max(4, Math.round(majorSpan * 0.06));
    let minX = mMinX, minY = mMinY, maxX = mMaxX, maxY = mMaxY;

    for (let i = 0; i < comps.length; i++) {
      const c = comps[i];
      if (keepSet[c.id]) continue;
      const isNearBody =
        c.minX >= mMinX - nearMargin &&
        c.maxX <= mMaxX + nearMargin &&
        c.minY >= mMinY - nearMargin &&
        c.maxY <= mMaxY + nearMargin;
      if (isNearBody && c.area >= 4) {
        keepSet[c.id] = 1;
        if (c.minX < minX) minX = c.minX;
        if (c.maxX > maxX) maxX = c.maxX;
        if (c.minY < minY) minY = c.minY;
        if (c.maxY > maxY) maxY = c.maxY;
      }
    }

    if (eraseNoise) {
      for (let i = 0; i < totalPx; i++) {
        const lid = labels[i];
        if (lid !== 0 && !keepSet[lid]) {
          data[i * 4 + 3] = 0;
        }
      }
    }

    if (maxX < minX || maxY < minY) return null;
    return { minX, minY, maxX, maxY };
  }

  function trimCanvasAlphaSafe(srcCanvas) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    try {
      const g = srcCanvas.getContext('2d', { willReadFrequently: true });
      const imgData = g.getImageData(0, 0, w, h);
      const bounds = findCleanAlphaBounds(imgData.data, w, h, 22, true);
      if (!bounds) return srcCanvas;

      g.putImageData(imgData, 0, 0);
      const pad = 3;
      const sx = Math.max(0, bounds.minX - pad);
      const sy = Math.max(0, bounds.minY - pad);
      const sw = Math.min(w - sx, bounds.maxX - bounds.minX + 1 + pad * 2);
      const sh = Math.min(h - sy, bounds.maxY - bounds.minY + 1 + pad * 2);
      if (sw <= 0 || sh <= 0) return srcCanvas;

      const out = document.createElement('canvas');
      out.width = sw;
      out.height = sh;
      out.getContext('2d').drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      return out;
    } catch (e) {
      return srcCanvas;
    }
  }

  function applyGlassLensTranslucencySafe(partCanvas) {
    try {
      const w = partCanvas.width;
      const h = partCanvas.height;
      const g = partCanvas.getContext('2d', { willReadFrequently: true });
      const imgData = g.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 40) continue;
        const r = d[i], gr = d[i + 1], b = d[i + 2];
        const minC = Math.min(r, gr, b);
        const maxC = Math.max(r, gr, b);
        if (minC >= 224 && (maxC - minC) <= 20) {
          d[i] = 225;
          d[i + 1] = 242;
          d[i + 2] = 255;
          d[i + 3] = 48;
        }
      }
      g.putImageData(imgData, 0, 0);
    } catch (e) {}
  }

  AJI.Assets = {
    version: 0,
    folder: { bg: {}, boss: {}, ajiCostumes: {}, animals: {}, common: {}, commonParts: {}, parts: {}, treasures: {} },
    sheetTried: {},
    partTried: {},
    custom: {
      bg: null,
      tile: null,
      tile_locked: null,
      aji: null,
      aji_carriage: null,
      proj_jelly: null,
      boss: null,
      animals: {}
    },
    listeners: [],

    onChange(fn) { this.listeners.push(fn); },
    notify() {
      this.version++;
      if (typeof this.applyDomIcons === 'function') this.applyDomIcons();
      this.listeners.forEach(fn => { try { fn(); } catch (e) {} });
    },

    computeTrim(img, allowTrim = true) {
      if (!allowTrim || !img || !img.naturalWidth || !img.naturalHeight) return;
      try {
        const maxScan = 256;
        const ratio = Math.min(1, maxScan / Math.max(img.naturalWidth, img.naturalHeight));
        const sw = Math.max(1, Math.round(img.naturalWidth * ratio));
        const sh = Math.max(1, Math.round(img.naturalHeight * ratio));
        const c = document.createElement('canvas');
        c.width = sw;
        c.height = sh;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, sw, sh);
        const data = g.getImageData(0, 0, sw, sh).data;

        const bounds = findCleanAlphaBounds(data, sw, sh, 20, false);
        if (bounds) {
          const inv = 1 / ratio;
          const padX = Math.round((bounds.maxX - bounds.minX + 1) * inv * 0.02);
          const padY = Math.round((bounds.maxY - bounds.minY + 1) * inv * 0.02);
          const sx = Math.max(0, Math.floor(bounds.minX * inv) - padX);
          const sy = Math.max(0, Math.floor(bounds.minY * inv) - padY);
          const ex = Math.min(img.naturalWidth, Math.ceil((bounds.maxX + 1) * inv) + padX);
          const ey = Math.min(img.naturalHeight, Math.ceil((bounds.maxY + 1) * inv) + padY);
          const tw = ex - sx;
          const th = ey - sy;
          if (tw > 8 && th > 8) {
            img._trim = { sx, sy, sw: tw, sh: th };
          }
        }
      } catch (e) {}
    },

    tryLoadAny(urls, onOk, allowTrim = true) {
      let idx = 0;
      const attempt = () => {
        if (idx >= urls.length) return;
        const img = new Image();
        img.onload = () => {
          this.computeTrim(img, allowTrim);
          onOk(img);
          this.notify();
        };
        img.onerror = () => { idx++; attempt(); };
        img.src = urls[idx];
      };
      attempt();
    },

    sliceThreePartSheet(sheetImg, targetMap, keyPrefix, theme) {
      const w = sheetImg.naturalWidth;
      const h = sheetImg.naturalHeight;
      if (!w || !h) return;

      const sliceW = Math.floor(w / 3);
      const partOrder = ['head', 'face', 'back'];

      partOrder.forEach((p, idx) => {
        const sx = idx * sliceW;
        const sw = idx === 2 ? (w - sx) : sliceW;
        const c = document.createElement('canvas');
        c.width = sw;
        c.height = h;
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(sheetImg, sx, 0, sw, h, 0, 0, sw, h);

        if (p === 'face' && EYEWEAR_LENS_THEMES.has(theme)) {
          applyGlassLensTranslucencySafe(c);
        }

        const trimmed = trimCanvasAlphaSafe(c);
        targetMap[`${keyPrefix}_${p}`] = trimmed;
      });
      this.notify();
    },

    loadCommonCostumeSheet(theme) {
      const key = `common_${theme}`;
      if (this.sheetTried[key]) return;
      this.sheetTried[key] = true;

      const sheetImg = new Image();
      sheetImg.onload = () => {
        this.sliceThreePartSheet(sheetImg, this.folder.commonParts, theme, theme);
      };
      sheetImg.onerror = () => {
        ['head', 'face', 'back'].forEach(p => {
          const pk = `${theme}_${p}`;
          if (this.partTried[pk]) return;
          this.partTried[pk] = true;
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            if (p === 'face' && EYEWEAR_LENS_THEMES.has(theme)) {
              applyGlassLensTranslucencySafe(c);
            }
            this.folder.commonParts[pk] = trimCanvasAlphaSafe(c);
            this.notify();
          };
          img.src = `images/costumes/${theme}_${p}.png`;
        });
      };
      sheetImg.src = `images/costumes/${theme}_sheet.png`;
    },

    loadOverrideAnimalSheet(animalId, theme) {
      const overrideKey = `${animalId}_${theme}`;
      if (!AJI.CUSTOM_ANIMAL_SHEETS.includes(overrideKey)) return;
      if (this.sheetTried[overrideKey]) return;
      this.sheetTried[overrideKey] = true;

      const sheetImg = new Image();
      sheetImg.onload = () => {
        this.sliceThreePartSheet(sheetImg, this.folder.parts, overrideKey, theme);
      };
      sheetImg.src = `images/costumes/${overrideKey}_sheet.png`;
    },

    getAnimalPartImg(animalId, theme, part) {
      if (!theme || !part) return null;
      if (animalId) {
        const overridePartKey = `${animalId}_${theme}_${part}`;
        if (this.folder.parts[overridePartKey]) return this.folder.parts[overridePartKey];
        this.loadOverrideAnimalSheet(animalId, theme);
      }
      const commonPartKey = `${theme}_${part}`;
      if (this.folder.commonParts[commonPartKey]) return this.folder.commonParts[commonPartKey];
      this.loadCommonCostumeSheet(theme);
      return null;
    },

    getTreasureImg(treasureId) {
      return this.folder.treasures[treasureId] || null;
    },

    getMob(typeId) {
      const spec = AJI.getMobTypeSpec(typeId);
      return this.custom[spec.imgKey]
        || this.folder.common[spec.imgKey]
        || this.custom[spec.fallbackKey]
        || this.folder.common[spec.fallbackKey]
        || null;
    },

    preloadAll() {
      this.tryLoadAny(['images/common/tile.png', 'images/tile.png'], img => { this.folder.common.tile = img; }, true);
      this.tryLoadAny(['images/common/tile_locked.png', 'images/tile_locked.png'], img => { this.folder.common.tile_locked = img; }, true);
      this.tryLoadAny(['images/common/aji.png', 'images/aji.png'], img => { this.folder.common.aji = img; }, true);
      this.tryLoadAny(['images/common/aji_carriage.png', 'images/common/carriage.png', 'images/aji_carriage.png'], img => { this.folder.common.aji_carriage = img; }, true);
      this.tryLoadAny(['images/common/proj_jelly.png', 'images/proj_jelly.png'], img => { this.folder.common.proj_jelly = img; }, true);

      // 신규 5종 몬스터 PNG 자동 로드 + 구버전 키(mob_normal/fast/tank) 자동 호환 연결
      this.tryLoadAny(['images/common/mob_goblin.png', 'images/common/mob_normal.png', 'images/mob_goblin.png'], img => {
        this.folder.common.mob_goblin = img;
        if (!this.folder.common.mob_normal) this.folder.common.mob_normal = img;
      }, true);
      this.tryLoadAny(['images/common/mob_mouse.png', 'images/common/mob_fast.png', 'images/mob_mouse.png'], img => {
        this.folder.common.mob_mouse = img;
        if (!this.folder.common.mob_fast) this.folder.common.mob_fast = img;
      }, true);
      this.tryLoadAny(['images/common/mob_knight.png', 'images/mob_knight.png'], img => {
        this.folder.common.mob_knight = img;
      }, true);
      this.tryLoadAny(['images/common/mob_imp.png', 'images/mob_imp.png'], img => {
        this.folder.common.mob_imp = img;
      }, true);
      this.tryLoadAny(['images/common/mob_golem.png', 'images/common/mob_tank.png', 'images/mob_golem.png'], img => {
        this.folder.common.mob_golem = img;
        if (!this.folder.common.mob_tank) this.folder.common.mob_tank = img;
      }, true);

      this.tryLoadAny(['images/common/sym_coin.png', 'images/sym_coin.png'], img => { this.folder.common.sym_coin = img; }, true);
      this.tryLoadAny(['images/common/sym_joker.png', 'images/sym_joker.png'], img => { this.folder.common.sym_joker = img; }, true);

      this.tryLoadAny(['images/common/icon_gold.png', 'images/ui/icon_gold.png'], img => { this.folder.common.icon_gold = img; }, true);
      this.tryLoadAny(['images/common/icon_ajicoin.png', 'images/ui/icon_ajicoin.png'], img => { this.folder.common.icon_ajicoin = img; }, true);
      this.tryLoadAny(['images/common/icon_gem.png', 'images/ui/icon_gem.png'], img => { this.folder.common.icon_gem = img; }, true);
      this.tryLoadAny(['images/common/icon_stamp.png', 'images/ui/icon_stamp.png'], img => { this.folder.common.icon_stamp = img; }, true);
      this.tryLoadAny(['images/common/btn_buff_atk.png', 'images/ui/btn_buff_atk.png'], img => { this.folder.common.btn_buff_atk = img; }, true);
      this.tryLoadAny(['images/common/btn_buff_spd.png', 'images/ui/btn_buff_spd.png'], img => { this.folder.common.btn_buff_spd = img; }, true);

      AJI.COSTUME_THEMES.forEach(t => {
        this.tryLoadAny([
          `images/common/aji_${t.id}.png`,
          `images/costumes/aji_${t.id}.png`,
          `images/aji_${t.id}.png`
        ], img => { this.folder.ajiCostumes[t.id] = img; }, true);

        this.loadCommonCostumeSheet(t.id);
      });

      AJI.TREASURES.forEach(tr => {
        this.tryLoadAny([
          `images/treasures/${tr.id}.png`,
          `images/common/${tr.id}.png`
        ], img => { this.folder.treasures[tr.id] = img; }, true);
      });

      for (let ch = 1; ch <= 10; ch++) {
        const p = String(ch).padStart(2, '0');
        this.tryLoadAny([`images/common/bg_ch${p}.png`, `images/bg_ch${p}.png`], img => { this.folder.bg[ch] = img; }, false);
        this.tryLoadAny([`images/common/boss_ch${p}.png`, `images/boss_ch${p}.png`], img => { this.folder.boss[ch] = img; }, true);
      }

      AJI.ANIMAL_IDS.forEach(aid => {
        [1, 2, 3].forEach(tier => {
          this.tryLoadAny([
            `images/animals/${aid}_t${tier}.png`,
            `images/${aid}_t${tier}.png`
          ], img => { this.folder.animals[`${aid}_t${tier}`] = img; }, true);
        });
      });

      AJI.CUSTOM_ANIMAL_SHEETS.forEach(ov => {
        const idx = ov.indexOf('_');
        if (idx > 0) this.loadOverrideAnimalSheet(ov.slice(0, idx), ov.slice(idx + 1));
      });
    },

    getBg(chapter = 1) { return this.custom.bg || this.folder.bg[chapter] || null; },
    getTile() { return this.custom.tile || this.folder.common.tile || null; },
    getBoss(chapter = 1) { return this.custom.boss || this.folder.boss[chapter] || null; },
    getAji() {
      if (this.custom.aji) return this.custom.aji;
      const eq = AJI.Save.data.equippedAjiCostume;
      const themeId = typeof eq === 'string' ? eq : (eq && eq.theme ? eq.theme : '');
      if (themeId && this.folder.ajiCostumes[themeId]) return this.folder.ajiCostumes[themeId];
      return this.folder.common.aji || null;
    },
    getAnimal(aid, tier) {
      const k = `${aid}_t${tier}`;
      return this.custom.animals[k] || this.folder.animals[k] || null;
    },
    getCommon(key) { return this.custom[key] || this.folder.common[key] || null; },

    iconHtml(key, fallbackEmoji, sizePx = 17) {
      const img = this.getCommon(key);
      if (img && img.src) {
        return `<img class="aji-ui-ico" src="${img.src}" style="width:${sizePx}px;height:${sizePx}px;" alt="">`;
      }
      return fallbackEmoji;
    },

    applyDomIcons() {
      if (typeof document === 'undefined') return;

      const swapPillEmoji = (selector, key, emojiChar, sizePx = 17) => {
        const pill = document.querySelector(selector);
        const img = this.getCommon(key);
        if (!pill || !img || !img.src) return;
        let iconEl = pill.querySelector(`img[data-aji-ico="${key}"]`);
        if (!iconEl) {
          for (const node of Array.from(pill.childNodes)) {
            if (node.nodeType === 3 && node.nodeValue.includes(emojiChar)) {
              node.nodeValue = node.nodeValue.replace(emojiChar, '').trimStart();
            }
          }
          iconEl = document.createElement('img');
          iconEl.className = 'aji-ui-ico';
          iconEl.dataset.ajiIco = key;
          iconEl.style.width = `${sizePx}px`;
          iconEl.style.height = `${sizePx}px`;
          iconEl.alt = '';
          pill.insertBefore(iconEl, pill.firstChild);
        }
        if (iconEl.src !== img.src) iconEl.src = img.src;
      };

      swapPillEmoji('#top-hud .hud-pill.gold', 'icon_gold', '💰', 17);
      swapPillEmoji('#lobby-top-bar .hud-pill.gold', 'icon_ajicoin', '🪙', 17);
      swapPillEmoji('#lobby-top-bar .hud-pill.gem', 'icon_gem', '💎', 17);

      const applyBuffArt = (btnId, key, shortLabel) => {
        const btn = document.getElementById(btnId);
        const img = this.getCommon(key);
        if (!btn || !img || !img.src) return;
        btn.classList.add('has-art-icon');
        let art = btn.querySelector(`img[data-aji-ico="${key}"]`);
        if (!art) {
          art = document.createElement('img');
          art.className = 'aji-buff-art';
          art.dataset.ajiIco = key;
          art.alt = shortLabel;
          const lbl = btn.querySelector('.buff-label');
          if (lbl) {
            lbl.textContent = shortLabel;
            btn.insertBefore(art, lbl);
          } else {
            btn.appendChild(art);
          }
        }
        if (art.src !== img.src) art.src = img.src;
      };

      applyBuffArt('btn-buff-atk', 'btn_buff_atk', '공버프');
      applyBuffArt('btn-buff-spd', 'btn_buff_spd', '공속버프');
    }
  };

  // 10. 공유 스프라이트 & 3파츠 실시간 레이어 합성 렌더러 (AJI.Sprites)
  AJI.Sprites = {
    drawImageFit(ctx, img, dx, dy, boxW, boxH, alignBottom = false) {
      if (!img) return null;
      const natW = img.naturalWidth || img.width || 0;
      const natH = img.naturalHeight || img.height || 0;
      if (!natW || !natH) return null;
      const t = img._trim || { sx: 0, sy: 0, sw: natW, sh: natH };
      const scale = Math.min(boxW / t.sw, boxH / t.sh);
      const dw = t.sw * scale;
      const dh = t.sh * scale;
      const ox = dx + (boxW - dw) * 0.5;
      const oy = alignBottom ? (dy + boxH - dh) : (dy + (boxH - dh) * 0.5);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, t.sx, t.sy, t.sw, t.sh, ox, oy, dw, dh);
      return { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
    },

    drawEquippedPartLayer(ctx, animalId, partId, box) {
      if (!AJI.Costume || !AJI.Assets || !box) return;
      const eq = AJI.Costume.getEquippedAnimalPart(animalId, partId);
      if (!eq || !eq.theme) return;
      const pc = AJI.Assets.getAnimalPartImg(animalId, eq.theme, partId);
      if (!pc || !pc.width || !pc.height) return;

      const tr = AJI.getPartTransform(animalId, partId, eq.theme);
      const targetSize = Math.max(box.dw, box.dh) * tr.scale;
      const sc = Math.min(targetSize / pc.width, targetSize / pc.height);
      const pw = pc.width * sc;
      const ph = pc.height * sc;
      const px = box.cx + tr.x * box.dw;
      const py = box.cy + tr.y * box.dh;

      ctx.save();
      ctx.translate(px, py);
      if (tr.rot) ctx.rotate((tr.rot * Math.PI) / 180);
      if (tr.flipH) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(pc, -pw / 2, -ph / 2, pw, ph);
      ctx.restore();
    },

    drawAnimalWithParts(ctx, animalId, tier, dx, dy, boxW, boxH, alignBottom = true, includeParts = true) {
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
        const oy = alignBottom ? (dy + boxH - dh) : (dy + (boxH - dh) * 0.5);
        box = { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
      } else {
        const dw = boxW * 0.85;
        const dh = boxH * 0.85;
        const ox = dx + (boxW - dw) * 0.5;
        const oy = alignBottom ? (dy + boxH - dh) : (dy + (boxH - dh) * 0.5);
        box = { ox, oy, dw, dh, cx: ox + dw * 0.5, cy: oy + dh * 0.5 };
      }

      if (includeParts) {
        this.drawEquippedPartLayer(ctx, animalId, 'back', box);
      }

      if (img) {
        this.drawImageFit(ctx, img, dx, dy, boxW, boxH, alignBottom);
      } else {
        ctx.save();
        ctx.translate(box.cx, alignBottom ? (dy + boxH) : (box.oy + box.dh * 0.96));
        this.drawDefaultAnimal(ctx, animalId, tier, Math.min(boxW, boxH) * 0.88);
        ctx.restore();
      }

      if (includeParts) {
        this.drawEquippedPartLayer(ctx, animalId, 'face', box);
        this.drawEquippedPartLayer(ctx, animalId, 'head', box);
      }
      return box;
    },

    createPartPreviewCanvas(animalId, theme, part, px = 64) {
      const pc = AJI.Assets && AJI.Assets.getAnimalPartImg
        ? AJI.Assets.getAnimalPartImg(animalId, theme, part)
        : null;
      if (!pc || !pc.width || !pc.height) return null;

      const dpr = Math.max(window.devicePixelRatio || 1, 2.5);
      const realPx = Math.min(256, Math.max(128, Math.round(px * dpr)));
      const c = document.createElement('canvas');
      c.width = realPx;
      c.height = realPx;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';

      const pad = Math.round(realPx * 0.025);
      const avail = realPx - pad * 2;
      const sc = Math.min(avail / pc.width, avail / pc.height);
      const dw = pc.width * sc;
      const dh = pc.height * sc;
      g.drawImage(pc, (realPx - dw) * 0.5, (realPx - dh) * 0.5, dw, dh);
      return c;
    },

    drawSpecialSymbol(ctx, symId, size) {
      const folderImg = symId === 'coin' ? AJI.Assets.getCommon('sym_coin') : AJI.Assets.getCommon('sym_joker');
      if (folderImg) {
        const pad = Math.round(size * 0.03);
        this.drawImageFit(ctx, folderImg, pad, pad, size - pad * 2, size - pad * 2, false);
        return;
      }
      const r = size * 0.42;
      ctx.save();
      ctx.translate(size / 2, size / 2);
      if (symId === 'coin') {
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        grad.addColorStop(0, '#fef08a'); grad.addColorStop(0.55, '#eab308'); grad.addColorStop(1, '#a16207');
        ctx.fillStyle = grad; ctx.strokeStyle = '#713f12'; ctx.lineWidth = Math.max(2, size * 0.04);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#713f12'; ctx.font = `900 ${Math.round(size * 0.42)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('G', 0, 1);
      } else {
        const grad = ctx.createLinearGradient(-r, -r, r, r);
        grad.addColorStop(0, '#c084fc'); grad.addColorStop(0.5, '#f472b6'); grad.addColorStop(1, '#facc15');
        ctx.fillStyle = grad; ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = Math.max(2, size * 0.04);
        ctx.beginPath(); ctx.roundRect(-r * 0.85, -r * 0.92, r * 1.7, r * 1.84, size * 0.12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e1b4b'; ctx.font = `900 ${Math.round(size * 0.44)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', 0, -size * 0.04);
        ctx.font = `900 ${Math.round(size * 0.18)}px sans-serif`; ctx.fillText('JOKER', 0, r * 0.58);
      }
      ctx.restore();
    },

    drawDefaultAnimal(ctx, id, tier, size) {
      const def = AJI.ANIMALS[id] || AJI.ANIMALS.bear;
      const r = size * 0.42;
      ctx.save();

      if (tier === 2) {
        ctx.beginPath(); ctx.arc(0, -r * 0.85, r * 1.18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)'; ctx.fill();
      } else if (tier === 3) {
        ctx.beginPath(); ctx.arc(0, -r * 0.85, r * 1.25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)'; ctx.fill();
      }

      ctx.translate(0, -r * 0.85);
      ctx.fillStyle = def.color;
      ctx.strokeStyle = '#1e1b24';
      ctx.lineWidth = Math.max(1.4, size * 0.045);

      if (id === 'bear' || id === 'lion' || id === 'otter' || id === 'monkey') {
        ctx.beginPath(); ctx.arc(-r * 0.65, -r * 0.62, r * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(r * 0.65, -r * 0.62, r * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (id === 'rabbit') {
        ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.95, r * 0.22, r * 0.55, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(r * 0.36, -r * 0.95, r * 0.22, r * 0.55, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (id === 'fox' || id === 'cat' || id === 'wolf' || id === 'hyena' || id === 'cheetah') {
        ctx.beginPath(); ctx.moveTo(-r * 0.78, -r * 0.2); ctx.lineTo(-r * 0.52, -r * 1.02); ctx.lineTo(-r * 0.05, -r * 0.62); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.78, -r * 0.2); ctx.lineTo(r * 0.52, -r * 1.02); ctx.lineTo(r * 0.05, -r * 0.62); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (id === 'hedgehog') {
        for (let i = -3; i <= 3; i++) {
          const ang = -Math.PI / 2 + i * 0.38;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang - 0.18) * r * 0.7, Math.sin(ang - 0.18) * r * 0.7);
          ctx.lineTo(Math.cos(ang) * r * 1.28, Math.sin(ang) * r * 1.28);
          ctx.lineTo(Math.cos(ang + 0.18) * r * 0.7, Math.sin(ang + 0.18) * r * 0.7);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (id === 'eagle') {
        ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(-r * 1.32, -r * 0.35); ctx.lineTo(-r * 0.85, r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 1.32, -r * 0.35); ctx.lineTo(r * 0.85, r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (id === 'deer') {
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = Math.max(2, size * 0.06);
        ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.6); ctx.lineTo(-r * 0.6, -r * 1.25); ctx.moveTo(r * 0.35, -r * 0.6); ctx.lineTo(r * 0.6, -r * 1.25); ctx.stroke();
        ctx.strokeStyle = '#1e1b24'; ctx.lineWidth = Math.max(1.4, size * 0.045);
      } else if (id === 'snake') {
        ctx.beginPath();
        ctx.arc(0, r * 0.35, r * 0.92, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.lineWidth = r * 0.42; ctx.strokeStyle = '#15803d'; ctx.stroke();
        ctx.lineWidth = Math.max(1.4, size * 0.045); ctx.strokeStyle = '#1e1b24';
      }

      ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fillStyle = def.color; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, r * 0.24, r * 0.46, r * 0.34, 0, 0, Math.PI * 2); ctx.fillStyle = def.accent; ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.16, r * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.26, -r * 0.16, r * 0.05, 0, Math.PI * 2); ctx.fill();

      if (id === 'eagle') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(-r * 0.16, 0); ctx.lineTo(r * 0.16, 0); ctx.lineTo(0, r * 0.28); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = '#1e1b24';
        ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.12, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (tier === 2) {
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(-r * 0.55, -r * 0.72, r * 1.1, r * 0.22); ctx.strokeRect(-r * 0.55, -r * 0.72, r * 1.1, r * 0.22);
      } else if (tier === 3) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -r * 0.65); ctx.lineTo(-r * 0.55, -r * 1.15); ctx.lineTo(-r * 0.15, -r * 0.85);
        ctx.lineTo(0, -r * 1.25); ctx.lineTo(r * 0.15, -r * 0.85); ctx.lineTo(r * 0.55, -r * 1.15); ctx.lineTo(r * 0.45, -r * 0.65);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    },

    drawDefaultAji(ctx, size) {
      const r = size * 0.45;
      ctx.save();
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-r * 1.05, -r * 0.5, r * 2.1, r * 0.8, 6); ctx.fill(); ctx.stroke();
      ctx.translate(0, -r * 0.55);
      ctx.fillStyle = '#18181b'; ctx.strokeStyle = '#52525b'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-r * 0.65, -r * 0.2); ctx.lineTo(-r * 0.45, -r * 0.95); ctx.lineTo(-r * 0.08, -r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.65, -r * 0.2); ctx.lineTo(r * 0.45, -r * 0.95); ctx.lineTo(r * 0.08, -r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.1, r * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.1, r * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7eb6'; ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.14, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.6); ctx.lineTo(-r * 0.35, -r * 0.95); ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(r * 0.35, -r * 0.95); ctx.lineTo(r * 0.3, -r * 0.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    },

    drawDefaultBoss(ctx, size, time, hitFlash) {
      const r = size * 0.46;
      ctx.save();
      ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#7f1d1d';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-r * 0.95, -r * 1.1, r * 1.9, r * 1.65, 10);
      ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(0, -r * 0.1);
      ctx.rotate(time * 2.5);
      ctx.fillStyle = '#f59e0b';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillRect(-3, -r * 0.42, 6, r * 0.84);
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-r * 0.55, -r * 0.78, r * 0.36, r * 0.18);
      ctx.fillRect(r * 0.19, -r * 0.78, r * 0.36, r * 0.18);
      ctx.restore();
    },

    drawMonsterPortalGate(ctx, x, y, time, pulse) {
      ctx.save();
      ctx.translate(x, y);
      const glowR = 22 + Math.sin(time * 4) * 2 + pulse * 10;
      const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, glowR);
      aura.addColorStop(0, `rgba(192, 38, 211, ${0.65 + pulse * 0.3})`);
      aura.addColorStop(0.6, `rgba(126, 34, 206, ${0.35 + pulse * 0.2})`);
      aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#292524'; ctx.strokeStyle = '#d49e38'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 2, 16, Math.PI, 0, false); ctx.lineTo(16, 13); ctx.lineTo(-16, 13); ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.save();
      ctx.beginPath(); ctx.arc(0, 2, 11.5, Math.PI, 0, false); ctx.lineTo(11.5, 11); ctx.lineTo(-11.5, 11); ctx.closePath();
      ctx.clip();
      const vg = ctx.createRadialGradient(0, 4, 1, 0, 4, 13);
      vg.addColorStop(0, '#f43f5e'); vg.addColorStop(0.5, '#7e22ce'); vg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = vg; ctx.fillRect(-14, -14, 28, 28);
      ctx.translate(0, 4); ctx.rotate(-time * 3.2);
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath(); ctx.arc(3, 0, 5.5, 0, Math.PI * 1.15); ctx.stroke();
      }
      ctx.restore();

      const drawGear = (gx, gy, dir) => {
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(time * 2.2 * dir);
        ctx.fillStyle = '#eab308'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1;
        for (let t = 0; t < 6; t++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-1.5, -5.5, 3, 11); }
        ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      drawGear(-14, -6, 1); drawGear(14, -6, -1);
      ctx.restore();
    },

    createSymbolCanvas(symId, tier = 1, px = 52, includeParts = false) {
      const dpr = Math.max(window.devicePixelRatio || 1, 2.5);
      const realPx = Math.min(256, Math.max(144, Math.round(px * dpr)));
      const c = document.createElement('canvas');
      c.width = realPx;
      c.height = realPx;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';

      if (symId === 'coin' || symId === 'joker') {
        this.drawSpecialSymbol(g, symId, realPx);
      } else {
        const parts = includeParts ? AJI.Save.data.ownedAnimals?.[symId]?.parts : null;
        const hasHead = Boolean(parts && parts.head && parts.head.theme);
        const hasBack = Boolean(parts && parts.back && parts.back.theme);
        const padX = hasBack ? Math.round(realPx * 0.085) : Math.round(realPx * 0.03);
        const padTop = hasHead ? Math.round(realPx * 0.105) : Math.round(realPx * 0.03);
        const padBot = Math.round(realPx * 0.025);
        this.drawAnimalWithParts(
          g, symId, tier,
          padX, padTop,
          realPx - padX * 2, realPx - padTop - padBot,
          true, includeParts
        );
      }
      return c;
    }
  };

  AJI.Assets.preloadAll();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => AJI.Assets.applyDomIcons());
  } else {
    AJI.Assets.applyDomIcons();
  }
})();
// End of data.js
