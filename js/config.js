// 저장 초기화 회차 (2026-12-09 사용자: 모든 플레이어 기록 초기화). 올리면 이 숫자와 다른 기록(기기·계정)은 모두 지움
const SAVE_EPOCH = 2;
(function () {
  try {
    if (localStorage.getItem('tower.epoch') !== String(SAVE_EPOCH)) {
      for (const k of ['tower.meta', 'tower.codex', 'tower.records', 'tower.startFloor']) localStorage.removeItem(k);
      localStorage.setItem('tower.epoch', String(SAVE_EPOCH));
    }
  } catch (e) {}
})();
// ============================================================
// config.js — 모든 밸런스 수치는 여기서만 수정
// ============================================================

const CFG = {
  // 고블린 동굴(6~19층, 알현실 빼고) 기믹: 천장에서 종유석이 떨어짐. 바닥 그림자 원으로 예고, 적도 맞음. 깊어질수록 자주·여러 개·빨리
  // 20층 알현실 기믹: 뒤 구석 보물 더미가 번갈아 들썩이다 금화 폭탄을 뿜음 → 떨어질 자리 금색 원 → 터짐 (킹 빼고 모두 맞음). 2페이즈(킹 HP 50%)면 더 자주·더 많이
  THRONE_COIN: { first: 4, cd: 5.5, cd2: 3.6, n: 2, n2: 3, shake: 0.55, flight: 1.0, gap: 0.18, r: 0.75, mult: 1.2, near: 0.75, enemyPct: 0.2 },
  CAVE_FALL: { cdA: 7, cdB: 3.2, warnA: 1.15, warnB: 0.85, r: 0.65, mult: 1.3, near: 0.65, enemyPct: 0.25, bossPct: 0.06, first: 3 },
  // 오토가 공격을 알아챌 확률 (공격 하나당 한 번) + 알아챈 뒤 반응 시간(초). 구르기는 회피기마다 react 값(전사 구르기 0.55)
  AUTO_AWARE: { block: 0.65, blockProj: 0.55, aoe: 0.7, curse: 0.45, raid: 0.7, dodgeShare: 0.5, delay: 0.15 },
  POOL_SLOW: 0.7,                      // 늪 물웅덩이 안 이동 속도 (리자드맨 빼고)
  MOVE_ATK_SLOW: 1,           // 수동: 움직이며 평타 휘두르는 동안 이동 속도 (2026-12-08 사용자: 감속 없앰)
  AUTO_BASIC_R: 1.0,
  PICK_GUARD: 0.7,            // 레벨업·보스 장비 창이 뜬 직후 이 시간(초) 동안은 눌러도 안 골림          // 수동 조작: 서 있을 때 사거리 + 이 거리 안 적을 자동으로 평타
  // 쿼터뷰 타일 크기 (화면 픽셀)
  TILE_W: 64,
  TILE_H: 32,
  MAP_W: 14,
  MAP_H: 14,

  // 전투 공식
  CRIT_MULT: 1.5,        // 치명타 피해 150%
  DEF_K: 100,            // 피해 = ATK × 배율 × 100 / (100 + DEF)
  DMG_VARIANCE: 0.1,     // ±10% 랜덤

  // 회피(스페이스) 기본값 — 직업별 dodge 항목이 있으면 그 값이 우선
  //  react  : 오토·회피 모드에서 공격을 알아채고 구를 확률
  //  timing : 오토가 구르는 시점(맞기 몇 초 전). 작을수록 늦게 반응
  DODGE: { name: '회피', type: 'evade', cd: 1.2, dur: 0.25, dist: 2.6, iframe: 0.3, react: 0.9, timing: { melee: 0.25, proj: 0.35 } },
  // 막기(우클릭)
  BLOCK: { reduce: 0.7, moveMul: 0.4 },   // 막기 중 피해 70% 감소, 이동속도 40%

  // 성장
  EXP_BASE: 50,          // 다음 레벨 필요 EXP = 50 × Lv^1.5
  LEVELUP_HEAL: 0.3,     // 레벨업 시 최대HP 30% 회복
  FLOOR_HEAL: 0.3,       // 층 이동 시 최대HP 30% 회복
  EXP_MUL: 1,            // (적 수를 60%로 줄였을 때 1.6이었음 — 2026-12-08 원래 적 수로 되돌리며 1)
  FLOOR_SCALE: 0.08, FLOOR_SCALE_LATE: { from: 35, rate: 0.02 },   // 35층 뒤로는 층마다 +2%만 (36~40층이 갑자기 너무 셌음)     // 층마다 적 능력치 ×1.08 (복리, 2026-12-08 — 전엔 1층 기준 +12%씩 더하기라 높은 층에선 거의 안 올랐음)
  ENEMY_HP_MUL: 1.6,     // 난이도: 모든 적 HP·공격력 배율 (2026-12-04 첫 판 5층 샤먼을 아슬아슬하게 깨는 정도로)
  ENEMY_ATK_MUL: 2.2,
  // 초반 완화 (2026-12-09, 강화 없이 시작하므로): [층, HP·방어 배율, 공격 배율] 사이는 직선으로 잇고 마지막 값 유지 (보스 첫 처치마다 받는 저주 상쇄 포인트 기준)
  EARLY_EASE: [[5, 0.5, 0.4], [10, 0.6, 0.5], [15, 0.6, 0.5], [20, 0.5, 0.45], [25, 0.55, 0.49], [30, 0.33, 0.33], [35, 0.26, 0.26], [40, 0.35, 0.35]],   // 2026-12-09 사용자: 고블린 킹 뒤로 세게 → 21층부터 ×1.3 (처음 ×1.6에서 낮춤)
  // 41~59층 구역 기믹: 보름달 (moonfloor.js) — 게이지가 fill초(41층 60 → 59층 45)에 차면 만월: 남은 적 공격·이동 +25%. 달빛 기둥 안 늑대 몹 회복·공격↑, 플레이어가 서 있으면 게이지 느려짐
  MOON_FLOOR: { from: 41, to: 59, fill: [60, 45], warnAt: 0.8, full: { atk: 0.25, spd: 0.25 },
                pillar: { n: [1, 2], at2: 51, r: 1.2, spd: 0.6, heal: 0.03, atk: 0.15, slow: 0.6, fullHeal: 2 } },
  EASE_END: { from: 41, hp: 0.5, atk: 1.0 },   // 2026-12-19: 41층부터는 EARLY_EASE(40층 0.35·0.35를 계속 쓰던 것) 대신 이 값 — 공격 완화 없음, HP·방어 ×0.5. 1~40층은 그대로
  LATE_BOSS: { from: 21, hp: 1.4, atk: 1.2, atkTo: 40 },   // 21층부터 보스만 더 (HP ×1.4 · 공격 ×1.2). 공격 ×1.2는 40층까지만 (41층부터 공격 완화가 빠져서)
  FLOOR_EXP_SCALE: 0.1,  // 층마다 적 EXP +10%
  BOSS_STUN_MUL: 0.5,    // 보스는 기절 시간 절반
};

// ------------------------------------------------------------
// 직업
//  atkSpd = 초당 공격 횟수, range = 타일 단위
//  growth = 레벨업당 증가량
// ------------------------------------------------------------
const CLASSES = {
  warrior: {
    name: '전사', icon: '전', color: '#c0563b',
    hp: 200, atk: 22, def: 20, spd: 3.2, atkSpd: 1.0, range: 1.3, crit: 0.05,
    attackType: 'melee', skill: 'smash', skill2: 'spin',
    skillPool: ['smash', 'spin', 'rage', 'bloodwhirl', 'bash', 'shieldthrow', 'charge', 'flurry'],   // Q·E에 들어갈 수 있는 스킬
    loadout: { dodge: 'roll', support: 'mukhyang' },   // 장착식 회피기·보조기 (ARCHETYPES 참고)
    // 무거운 갑옷: 쿨 길고, 느리고 짧게 구르며, 반응이 늦음
    // 완벽 막기: 공격이 닿기 0.2초 안에 막기를 시작하면 피해 0 + 공격한 근접 적 1초 기절
    perfectBlock: { window: 0.2, stun: 1.0 },
    dodge: { name: '도약', type: 'roll', cd: 3.0, dur: 0.4, dist: 4.5, iframe: 0.25, react: 0.55, timing: { melee: 0.12, proj: 0.18 } },
    growth: { hp: 22, atk: 2.2, def: 2.5 },
    desc: '높은 체력과 방어력. 근접 탱커.',
  },
  archer: {
    name: '궁수', icon: '궁', color: '#4f9a4a',
    hp: 130, atk: 17, def: 8, spd: 3.4, atkSpd: 1.1, range: 6, crit: 0.10,   // 원거리 보정: 20→17
    attackType: 'arrow', projSpeed: 13, skill: 'snipe', skill2: 'multishot',
    skillPool: ['snipe', 'multishot', 'explosive', 'binding'],   // Q·E에 들어갈 수 있는 스킬
    // 거리 보너스: 3칸부터 피해가 늘어 6칸 이상이면 +30%
    distBonus: { from: 3, to: 6, max: 0.3 },
    // 회피 대신 도약: 더 멀리 뛰어오름
    dodge: { name: '도약', type: 'leap', cd: 1.4, dur: 0.35, dist: 4.0, iframe: 0.35 },
    // 막기 대신 덫(우클릭): 마우스 쪽 3칸 안에 설치, 밟은 적 2초 묶임 + ATK 50%
    trap: { cd: 8, max: 2, range: 3, radius: 0.6, root: 2.0, mult: 0.5, armT: 0.3, life: 20 },
    growth: { hp: 14, atk: 2.2, def: 1.2 },
    desc: '긴 사거리. 덫과 도약으로 거리를 벌린다.',
  },
  mage: {
    name: '마법사', icon: '마', color: '#5a6fd1',
    hp: 110, atk: 21, def: 6, spd: 3.1, atkSpd: 0.8, range: 5.5, crit: 0.05,  // 원거리 보정: 24→21
    attackType: 'bolt', projSpeed: 10, skill: 'fireball', skill2: 'icebolt',
    skillPool: ['fireball', 'icebolt', 'chain', 'nova'],   // Q·E에 들어갈 수 있는 스킬
    // MP: 스킬·텔레포트에 사용, 맞으면 매직 실드로 MP가 먼저 깎임
    mp: 120, mpRegen: 5,
    magicShield: { toggle: true, mpPerDmg: 1.5 },  // 막기 대신 우클릭으로 켜고 끔. 켜져 있으면 피해를 MP가 전부 받음 (피해 1당 MP 1.5)
    // 회피 대신 텔레포트: 즉시 순간이동, MP 소모
    dodge: { name: '텔레포트', type: 'teleport', cd: 1.5, dist: 3.5, iframe: 0.15, mpCost: 15 },
    growth: { hp: 12, atk: 2.6, def: 1.0, mp: 10 },
    desc: '강한 마법 + MP 매직 실드. 회피 대신 텔레포트.',
  },
  snake_dancer: {   // 뱀 무희 (봉인된 방에서 구출 뒤 해금): 원거리 부채 바람, 기본 딜은 전사보다 낮지만 회피기가 둘(Space 회피 + 우클릭 탈피)
    name: '뱀 무희', icon: '무', color: '#3fb8a8',
    hp: 150, atk: 17, def: 12, spd: 3.5, atkSpd: 1.05, range: 5.5, crit: 0.08,
    attackType: 'wind', projSpeed: 11, skill: 'gust', skill2: 'petal',
    skillPool: ['gust', 'petal'],
    dodge: { name: '미끄러지기', type: 'evade', cd: 1.6, dur: 0.22, dist: 2.6, iframe: 0.3, react: 0.9, timing: { melee: 0.25, proj: 0.35 } },
    // 탈피(우클릭): 허물을 벗어 두고 뒤로 미끄러짐. 적은 몇 초 동안 허물 쪽을 노림
    molt: { name: '탈피', cd: 9, dist: 2.6, dur: 0.32, iframe: 0.5, decoy: 2.5, burstMult: 0.8, burstR: 1.6 },
    growth: { hp: 15, atk: 2.0, def: 1.4 },
    desc: '부채 바람으로 멀리서 싸운다. 회피와 탈피, 피하는 기술이 둘.',
  },
  rogue: {
    name: '도적', icon: '도', color: '#8a5ab8',
    hp: 140, atk: 16, def: 10, spd: 4.0, atkSpd: 1.5, range: 1.2, crit: 0.20,
    attackType: 'melee', skill: 'ambush', skill2: 'poison',
    skillPool: ['ambush', 'poison', 'fan', 'smoke'],   // Q·E에 들어갈 수 있는 스킬
    // 막기 대신 은신(우클릭): 적이 못 봄, 때리거나 맞으면 풀림. 은신 중 공격은 피해 증가
    stealth: { cd: 8, maxDur: 5, skillMul: 1.5, basicMul: 1.2, moveMul: 0.85 },
    // 등 뒤 공격: 적이 바라보는 반대쪽에서 때리면 치명타 확률 +50%
    backstab: { critBonus: 0.5 },
    // 회피: 짧고 빠르게 2번 연속 (횟수는 1.4초마다 1개씩 충전, 연속 사용 간격 0.18초)
    dodge: { name: '회피', type: 'evade', charges: 2, cd: 1.4, gap: 0.18, dur: 0.18, dist: 2.0, iframe: 0.22 },
    growth: { hp: 15, atk: 2.0, def: 1.5 },
    desc: '빠른 공격·높은 치명타. 막기 대신 은신.',
  },
};

// ------------------------------------------------------------
// 스킬 (배율 = ATK 대비 %, 일반 액션 RPG 기준: 평타 100%, 스킬 180~300%)
// ------------------------------------------------------------
const SKILLS = {
  // ===== 전사 =====
  // 2026-12-10 쥐 전사 리메이크(갓 쓴 선비 검객): id는 그대로 smash·spin, 내용은 먹 기술 (js/inkblade.js)
  smash: {
    id: 'smash', name: '일도양단', mult: 2.2, cd: 8, range: 8, aoe: 2.6, stun: 1.0, stunAoe: 0.4,
    dur: 0.7, flyFrom: 0.2, impactAt: 0.62,   // 도약 시트 8장: 2번째 장부터 날고, 6번째 장(62%)에 내려찍음
    aoeMult: 1.0, knockback: 0,
    desc: '8칸 안 대상에게 도약해 내려찍음: 착지 2.6칸 안 적 전체 ATK 220% (대상 1초·주변 0.4초 기절), 나는 동안 무적',
  },
  spin: {
    id: 'spin', name: '난필', mult: 2.6, cd: 11, range: 3, aoe: 3, self: true,
    stance: 0.4, gone: 0.7, back: 0.3, strokes: 26,   // 자세 → 사라짐(무적) → 획 26개 → 한 번에 터짐 → 다시 나타남
    desc: '발도 자세 뒤 사라져 주변 3칸을 먹 획으로 베고, 한 번에 적 전체 ATK 260% (사라진 동안 무적)',
  },
  charge: {
    id: 'charge', name: '돌진', mult: 1.8, cd: 7, range: 5, knockback: 1.0, pathMult: 0.6, iframe: 0.25,
    desc: '대상에게 돌진해 ATK 180% + 넉백, 지나가는 길의 적 ATK 60%',
  },
  bash: {
    id: 'bash', name: '방패 강타', mult: 1.2, cd: 6, range: 1.8, cone: 60, stun: 0.6, self: true,
    desc: '앞쪽 부채꼴 적 전체에 ATK 120% + 0.6초 기절',
  },
  rage: {
    id: 'rage', name: '분노의 일격', mult: 3.0, cd: 6, range: 1.6, hpCost: 0.08,
    desc: '현재 HP 8% 소모, 대상에게 ATK 300%',
  },
  bloodwhirl: {
    id: 'bloodwhirl', name: '피의 회오리', mult: 1.6, cd: 7, range: 1.8, aoe: 1.8, self: true, lifesteal: 0.2,
    desc: '주변 1.8칸 ATK 160%, 입힌 피해의 20% 회복',
  },
  shieldthrow: {
    id: 'shieldthrow', name: '방패 던지기', mult: 1.0, cd: 7, range: 5, bounces: 2, bounceRange: 2.5, stun: 0.4,
    desc: '방패가 적 3명까지 튕기며 각 ATK 100% + 0.4초 기절',
  },
  flurry: {
    id: 'flurry', name: '연속 베기', mult: 0.6, cd: 6, range: 1.6, hits: 4, interval: 0.1,
    desc: '대상을 4번 연속 베기, 각 ATK 60% (연격이 빠르게 쌓임)',
  },
  // ===== 궁수 =====
  snipe: {
    id: 'snipe', name: '저격', mult: 3.0, cd: 8, range: 9, cast: 0.4, critBonus: 0.5, projSpeed: 26,
    desc: '0.4초 조준 후 ATK 300% 피해, 치명타 확률 +50%',
  },
  multishot: {
    id: 'multishot', name: '멀티샷', mult: 0.8, cd: 6, range: 6, count: 5, spread: 40, projSpeed: 15,
    desc: '부채꼴로 화살 5발, 발당 ATK 80%',
  },
  explosive: {
    id: 'explosive', name: '폭발 화살', mult: 1.6, cd: 7, range: 7, aoe: 1.4, projSpeed: 12,
    desc: '착탄 지점 반경 1.4칸 폭발, ATK 160%',
  },
  binding: {
    id: 'binding', name: '속박 화살', mult: 1.4, cd: 7, range: 7, root: 1.5, projSpeed: 16,
    desc: 'ATK 140% + 1.5초 묶음',
  },
  // ===== 마법사 =====
  fireball: {
    id: 'fireball', name: '파이어볼', mult: 2.4, cd: 6, range: 7, aoe: 1.6, projSpeed: 9, mpCost: 25,
    desc: 'MP 25 · 착탄 지점 반경 1.6칸 적 전체에 ATK 240% 피해',
  },
  icebolt: {
    id: 'icebolt', name: '얼음 화살', mult: 2.0, cd: 5, range: 7, slow: 0.5, slowDur: 2.5, projSpeed: 12, mpCost: 12,
    desc: 'MP 12 · ATK 200% + 2.5초간 50% 둔화',
  },
  chain: {
    id: 'chain', name: '체인 라이트닝', mult: 1.5, cd: 7, range: 6, bounces: 3, bounceRange: 3, decay: 0.8, mpCost: 30,
    desc: 'MP 30 · ATK 150%, 주변 적에게 3번 튕김(튕길 때마다 80%)',
  },
  nova: {
    id: 'nova', name: '마나 폭발', mult: 1.7, cd: 8, range: 2, aoe: 2, knockback: 1.0, self: true, mpCost: 30,
    desc: 'MP 30 · 내 주변 2칸 적 전체에 ATK 170% + 넉백',
  },
  // ===== 도적 =====
  ambush: {
    id: 'ambush', name: '기습', mult: 2.0, cd: 7, range: 5, iframe: 0.3,
    desc: '대상 뒤로 순간이동해 ATK 200% 확정 치명타(실질 300%)',
  },
  poison: {
    id: 'poison', name: '독 단검', mult: 1.0, cd: 6, range: 5, dot: 0.3, dotDur: 4, projSpeed: 16,
    desc: '단검 투척 ATK 100% + 4초간 초당 ATK 30% 독',
  },
  fan: {
    id: 'fan', name: '부채 투척', mult: 0.7, cd: 6, range: 4.5, count: 5, spread: 60, projSpeed: 14,
    desc: '부채꼴로 단검 5개, 개당 ATK 70%',
  },
  smoke: {
    id: 'smoke', name: '연막탄', mult: 1.0, cd: 9, range: 1.8, aoe: 1.8, self: true, stealthDur: 2,
    desc: '주변 1.8칸 적 ATK 100% + 2초 은신(은신 쿨과 별개)',
  },
  // ---------- 뱀 무희 ----------
  gust: {
    id: 'gust', name: '돌풍', mult: 1.4, cd: 7, range: 5, len: 4.6, arc: 75, pull: 2.0, gather: 4.0,
    desc: '부채를 크게 펼쳐 앞쪽 부채꼴 4.6칸에 ATK 140% + 적을 한곳으로 몰아 모음',
  },
  petal: {
    id: 'petal', name: '꽃잎 춤', mult: 0.5, cd: 11, range: 5.5, aoe: 1.5, self: true, dur: 3.6, tick: 0.5, first: 0.5, chaseR: 9, chaseSpd: 5,
    desc: '3.5초 동안 춤추면 꽃잎 바람이 따로 적을 쫓아가며 1.5칸 안을 0.5초마다 ATK 50% (7번) (춤추는 동안 이동·회피 가능, 평타 없음)',
  },
};

// 스킬 레벨: 레벨당 피해 +15%, 쿨 -5% (최대 5레벨)
const SKILL_LV = { dmg: 0.15, cd: 0.05, max: 5 };

// ------------------------------------------------------------
// 회피기 (Space) — 장착식(현재 전사만). 없는 값은 CFG.DODGE 기본값
// ------------------------------------------------------------
const DODGES = {
  roll:         { name: '도약', type: 'roll', cd: 2.0, dur: 0.4, dist: 4.5, iframe: 0.35, react: 0.55, timing: { melee: 0.12, proj: 0.18 },
                  riposte: { window: 1.5, mult: 1.8, cdCut: 1.0 },
                  desc: '4.5칸 도약, 무적 0.35초. 도약 후 1.5초 안 다음 평타 ATK 180% + Q·E 쿨타임 1초 감소' },
  breakthrough: { name: '돌파', type: 'dash', cd: 2.5, dur: 0.3, dist: 3.0, iframe: 0, guard: 0.5, push: 1.2, react: 0.6, timing: { melee: 0.2, proj: 0.25 },
                  desc: '3칸 돌진, 경로의 적 넉백. 무적 대신 받는 피해 50% 감소' },
  fortress:     { name: '철벽', type: 'fortress', cd: 4.0, dur: 0.6, dist: 0, iframe: 0.6, radius: 1.8, push: 1.2, mult: 0.6, react: 0.6, timing: { melee: 0.3, proj: 0.4 },
                  desc: '0.6초 무적 후 주변 1.8칸 넉백 + ATK 60%' },
  slashdash:    { name: '회피 베기', type: 'slash', cd: 2.2, dur: 0.2, dist: 2.6, iframe: 0.25, mult: 0.8, react: 0.6, timing: { melee: 0.2, proj: 0.25 },
                  desc: '2.6칸 회피하며 경로의 적에게 ATK 80%' },
};

// ------------------------------------------------------------
// 보조기 (우클릭) — 장착식(현재 전사만)
//  hold: 누르고 있는 막기 / buff: 눌러서 버프 / mark: 대상 지정
// ------------------------------------------------------------
const SUPPORTS = {
  block:   { name: '막기', type: 'hold', perfect: { window: 0.2, stun: 1.0 },
             desc: '누르는 동안 받는 피해 70% 감소. 피격 0.2초 전 방어 시 완벽 막기(피해 무효 + 기절)' },
  warcry:  { name: '전투 함성', type: 'buff', cd: 14, dur: 6, atk: 0.25, spd: 0.1, lowHpAtk: 0.4,
             desc: '6초간 공격력 +25%, 이동 속도 +10% (HP 50% 이하 시 공격력 +40%)' },
  counter: { name: '반격 막기', type: 'hold', perfect: { window: 0.2, stun: 1.0 }, counter: 1.5, perfectCounter: 3.0,
             desc: '막기 + 근접 공격 방어 시 자동 반격 ATK 150% (완벽 막기 시 300%)' },
  mukhyang: { name: '묵향', type: 'fog', cd: 14, dur: 5, r: 3, dmgUp: 0.25,
             desc: '5초간 몸에서 먹 안개가 피어올라 주변 3칸 적이 받는 피해 +25%' },
  duel:    { name: '결투', type: 'mark', cd: 10, dur: 6, range: 6, dmgUp: 0.3, dmgDown: 0.2,
             desc: '대상 1명 지정: 6초간 그 적에게 주는 피해 +30%, 받는 피해 -20%' },
};

// ------------------------------------------------------------
// 계열 (현재 전사만). 같은 계열 기술을 많이 장착할수록 계열 패시브가 강해짐(1~4개)
// ------------------------------------------------------------
const ARCHETYPES = {
  warrior: [
    { id: 'w_basic', name: '기본전사', color: '#c0563b', q: 'smash', e: 'spin', dodge: 'roll', support: 'mukhyang',
      passive: '균형', pdesc: '계열 기술 1개당 모든 쿨타임 -5%' },
    { id: 'w_berserk', name: '광전사', color: '#d6402f', q: 'rage', e: 'bloodwhirl', dodge: 'breakthrough', support: 'warcry',
      passive: '광기', pdesc: '잃은 HP 비율 × (기술 1개당 15%)만큼 피해 증가' },
    { id: 'w_shield', name: '방패전사', color: '#5a8fc0', q: 'bash', e: 'shieldthrow', dodge: 'fortress', support: 'counter',
      passive: '철옹성', pdesc: '기술 1개당 받는 피해 -5%, 완벽 막기 판정 +0.05초' },
    { id: 'w_glad', name: '검투사', color: '#d6a03a', q: 'charge', e: 'flurry', dodge: 'slashdash', support: 'duel',
      passive: '연격', pdesc: '적중마다 연격 +1(최대 10), 연격당 피해 +(기술 1개당 1%), 3초간 적중 없으면 초기화' },
  ],
};
// 기술 id → 계열
const ABIL_ARCH = {};
for (const [cls, list] of Object.entries(ARCHETYPES)) for (const a of list) for (const k of ['q', 'e', 'dodge', 'support']) ABIL_ARCH[a[k]] = a;

// ------------------------------------------------------------
// 적
//  windup = 공격 예고 시간(이 동안 막기/회피 가능)
// ------------------------------------------------------------
const ENEMIES = {
  frost_knight: {   // 서리 기사 (망자의 서리 왕관이 부르는 아군, 적으로는 안 나옴). 능력치는 ice.js spawnKnight (리자드맨 창병 기준 × MINION.knight)
    name: '서리 기사', icon: '기', color: '#9fdcff', size: 1.15,
    hp: 1, atk: 1, def: 1, spd: 2.6, atkSpd: 0.8, range: 1.4, windup: 0.45, exp: 0, attackType: 'melee',
  },
  goblin: {
    name: '고블린', icon: '고', color: '#6f8f3a', size: 0.8,
    hp: 55, atk: 9, def: 5, spd: 2.2, atkSpd: 0.5, range: 1.1, windup: 0.5,
    exp: 20, attackType: 'melee',
  },
  goblin_archer: {
    name: '고블린 궁수', icon: '궁', color: '#8a8a3a', size: 0.8,
    hp: 40, atk: 8, def: 3, spd: 2.0, atkSpd: 0.45, range: 6, windup: 0.6, keepDist: 3.5,
    exp: 28, attackType: 'arrow', projSpeed: 8,
  },
  // 21~40층 리자드맨 창병 (아직 층에 안 나옴): 창을 겨눴다가 앞으로 돌진하며 찌름 — 지나가는 길의 모두를 맞힘
  lizard_spear: {
    name: '리자드맨 창병', icon: '창', color: '#5a8a4a', size: 0.9,
    hp: 77, atk: 10, def: 12, spd: 2.0, atkSpd: 0.4, range: 2.8, windup: 0.85,
    exp: 32, attackType: 'lunge',
    lunge: { dist: 3.2, dur: 0.25, w: 0.5, mult: 1.3 },   // 겨눈 방향으로 3.2칸을 0.25초에 돌진, 경로 폭 ±0.5칸, ATK 130%
  },
  // 21~40층 리자드맨 독침병 (아직 층에 안 나옴): 대롱으로 독침(맞으면 중독) + 가끔 독 폭탄(떨어진 자리에 독 안개)
  lizard_dart: {
    name: '리자드맨 독침병', icon: '독', color: '#6a8a3a', size: 0.9,
    hp: 56, atk: 10, def: 7, spd: 2.0, atkSpd: 0.45, range: 6, windup: 0.8, keepDist: 4,
    exp: 30, attackType: 'dart', projSpeed: 10,
    poison: { dur: 3, pct: 0.16 },                                  // 중독: 3초 동안 초당 ATK 16% (방어 무시, 0.5초마다, 새로 맞으면 갱신)
    bomb: { first: 4, cd: 8, windup: 0.9, flight: 0.9, r: 1.3, mult: 0.8, cloud: 3.5, cloudR: 1.3 },   // 독 폭탄: 플레이어 자리로 던짐 → 터지며 ATK 80% + 3.5초 독 안개(안에 있으면 계속 중독)
  },
  goblin_shaman: {
    name: '고블린 샤먼', icon: '샤', color: '#7a3a8f', size: 1.5, boss: true,
    hp: 450, atk: 15, def: 12, spd: 1.6, atkSpd: 0.5, range: 6.5, windup: 0.8, keepDist: 4,
    exp: 200, attackType: 'bolt', projSpeed: 6,
    drop: ['shaman_charm', 'fang_necklace', 'shaman_robe', 'skull_staff'],   // 쓰러지면 확률로 이 중 최대 1개 (weight = 그 장비가 나올 %, 합 10%, 가진 건 안 나옴)
    totemCd: 10, totemFirst: 4,              // 치유의 토템: 4초 뒤 첫 설치, 이후 부서지면 10초 뒤 다시 (동시에 1개만)
    summon: [{ at: 0.6, type: 'goblin', n: 2 }, { at: 0.3, type: 'goblin', n: 2 }],
  },
  // 10층 보스: 홉고블린 족장 — 내려찍기(앞쪽 원) / 휘두르기(가까우면 넓은 부채꼴) / 전투 함성(주변 고블린 강화)
  hobgoblin: {
    name: '홉고블린 족장', icon: '홉', color: '#5a7a3a', size: 1.6, boss: true,
    hp: 700, atk: 24, def: 18, spd: 2.1, atkSpd: 0.55, range: 1.9, windup: 0.9,
    exp: 300, attackType: 'melee',
    attacks: {
      slam:  { windup: 0.9, dist: 1.3, r: 1.3, mult: 1.4 },              // 앞쪽 1.3칸 지점에 반경 1.3칸 원
      sweep: { windup: 0.7, r: 2.4, arc: 200, mult: 1.0, kb: 1.2 },      // 내 주변 2.4칸, 앞쪽 200도
      quake: { windup: 1.6, dist: 1.0, r: 2.0, mult: 1.6, cd: 12, first: 8,   // 기 모아 내려찍기 → 맵 흔들림 + 맵 곳곳에 낙석
               rocks: 14, rockR: 0.7, rockMult: 0.9, rockWarn: 0.9, rockSpread: 1.4 },
    },
    warcry: { cd: 14, first: 6, dur: 6, atk: 0.3, spd: 0.2, radius: 6, anim: 1.5 },
    summon: [{ at: 0.5, type: 'goblin', n: 2 }, { at: 0.5, type: 'goblin_archer', n: 1 }],
    drop: ['hob_axe', 'hob_skull', 'hob_loincloth', 'hob_horn'],
  },
  // 25층 보스: 리자드맨 암살자 — 쌍검 회전 베기 · 돌진 베기 · 물속 잠수 후 발밑에서 튀어나오기 (ai.js updateDive)
  lizard_assassin_boss: {
    name: '리자드맨 암살자', icon: '암', color: '#3a5a4a', size: 1.5, boss: true,
    hp: 875, atk: 18, def: 22, spd: 3.8, atkSpd: 1.1, range: 1.8, windup: 0.25,
    exp: 500, attackType: 'melee',
    attacks: { spin: { windup: 0.25, dist: 0, r: 2.0, arc: 360, mult: 1.2, kb: 0.8 } },   // 쌍검 회전 베기: 내 주변 원
    assassin: {
      dash: { first: 0.8, cd: 3.2, cd2: 2.2, windup: 0.3, min: 2.2, max: 6, dist: 5, dur: 0.2, w: 0.6, mult: 1.5 },   // 돌진 베기: 긴 띠 예고 → 실제로 5칸 달리며 경로 모두 타격
      dive: { first: 5, cd: 11, cd2: 7, down: 0.9, under: 1.6, under2: 1.0, chase: 6.5, warn: 0.5, up: 0.9, hitAt: 0.34, r: 2.5, mult: 1.7, kb: 1.4 },   // 잠수 → 물결이 쫓아옴 → 발밑 원 → 튀어나오며 베기
    },
    stealth: { first: 9, cd: 13, cd2: 9, fade: 0.6, hide: 1.3, appear: 0.3, spd: 2.0, windup: 0.3, r: 2.2, mult: 1.8, kb: 1.0, min: 0 },   // 은신: 연기로 사라짐 → 눈빛만 보이며 다가옴 → 등 뒤에서 나타나 베기
    summon: [{ at: 0.5, type: 'lizard_spear', n: 2 }, { at: 0.5, type: 'lizard_dart', n: 1 }],
    summonText: '늪의 형제들이여!',
  },
  // 30층 보스: 리자드맨 사냥꾼 — 활 평타 · 멀어지면 기 모아 쏘기 · 붙으면 확률로 뒤로 도약 · 공중 폭격(플레이어 주변 장판에 화살비) (ai.js hunterPick)
  lizard_hunter_boss: {
    name: '리자드맨 사냥꾼', icon: '사', color: '#3a5a3a', size: 1.5, boss: true,
    hp: 980, atk: 14, def: 22, spd: 3.0, atkSpd: 0.6, range: 7, windup: 0.55, keepDist: 4.5, projSpeed: 11,
    exp: 650, attackType: 'arrow',
    hunter: {
      leap:  { near: 2.4, chance: 0.6, cd: 3.5, recheck: 0.8, dur: 0.6, dist: 4.5 },                     // 붙으면 60% 확률로 뒤로 도약
      snipe: { first: 2, cd: 6.5, cd2: 4.5, min: 5, windup: 1.0, speed: 22, mult: 1.8, w: 0.45, len: 15 },  // 5칸 이상 멀면 기 모아 쏘기 (긴 띠 예고, 후반 방향 고정)
      rain:  { first: 5, cd: 9, cd2: 6.5, windup: 0.7, warn: 0.9, dur: 1.4, r: 2.2, tick: 0.25, mult: 0.32, n: 1, n2: 2 },   // 공중 폭격: 하늘로 쏜 뒤 플레이어 자리에 원 → 화살비
    },
    summon: [{ at: 0.5, type: 'lizard_assassin', n: 2 }, { at: 0.5, type: 'lizard_dart', n: 1 }],
    summonText: '사냥을 시작하지!',
  },
  // 31층~ 일반 몹: 리자드맨 드루이드 — 멀리서 덩굴 가시(발밑 원 → 가시 + 묶임) · 다친 동료 치유 (ai.js druidPick)
  lizard_druid: {
    name: '리자드맨 드루이드', icon: '드', color: '#4a7a3a', size: 1.0,
    hp: 60, atk: 10, def: 7, spd: 2.2, atkSpd: 0.55, range: 6, windup: 0.6, keepDist: 4,
    exp: 50, attackType: 'vine',
    vine: { warn: 0.8, r: 0.9, mult: 0.9, root: 0.6 },                                   // 덩굴 가시: 노린 자리에 원 → 가시가 솟음, 맞으면 묶임
    heal: { first: 4, cd: 8, windup: 0.8, r: 4.5, pct: 0.12, below: 0.85 },             // 치유: 4.5칸 안 다친 동료(보스 포함) HP 12%
  },
  // 35층 보스: 리자드맨 대드루이드 — 영혼 구슬(부채꼴) · 가시 덩굴밭(발밑 원 차례로 → 묶임) · 달빛 폭발(붙으면 큰 원 → 넉백) (ai.js druidBossPick)
  lizard_hunter: {   // 36층~ 일반 몹: 활 (원본 art/units/lizard_hunter/ 6장 시트, 처리 /home/claude/hero/proc.py)
    name: '리자드맨 사냥꾼', icon: '사', color: '#6a9a4a', size: 0.9,
    hp: 52, atk: 5, def: 7, spd: 2.4, atkSpd: 0.45, range: 6.5, windup: 0.6, keepDist: 4,
    exp: 50, attackType: 'arrow', projSpeed: 10,
  },
  // 40층 보스: 리자드맨 용사 (hero.js) — 평타·가드 반격·방패 돌진·흰 검기·축복, 동료가 살아 있으면 불굴, 동료가 다 쓰러지면 광폭화(검은 불길)
  lizard_hero: {
    name: '리자드맨 용사', icon: '용', color: '#b8a070', size: 1.6, boss: true,
    hp: 1300, atk: 16, def: 26, spd: 2.7, atkSpd: 1, range: 1.8, windup: 0.5, exp: 1200, attackType: 'melee',
    attacks: { sweep: { windup: 0.5, r: 2.3, arc: 200 } },          // 평타 예고 그림용 (부채꼴)
    lunge: { dist: 5, w: 0.6, mult: 1.5 },                          // 방패 돌진 예고 띠용
    hero: {
      slash:  { windup: 0.5, dur: 1.0, cd: 1.4, r: 2.3, arc: 200, mult: 1.2 },
      rush:   { first: 4, cd: 7, windup: 0.6, dist: 5, speed: 18, w: 0.6, mult: 1.5 },
      guard:  { first: 7, cd: 13, dur: 2.2, reduce: 0, counterWind: 0.3 },   // 가드 중 받는 피해 0, 끝나면 곧바로 방패 돌진
      ult:    { first: 6, cd: 10, windup: 0.9, dur: 1.6, speed: 10, range: 14, w: 0.75, mult: 2.0, spread: 0.45 },
      buff:   { first: 9, cd: 16, dur: 1.8, peak: 0.9, heal: 0.12, atk: 0.25, bzAtk: 0.6, time: 8, below: 0.85 },   // 광폭화 뒤(검은 맹세)는 공격력 +60%
      berserk:{ anim: 3.8, roarAt: 0.9, climax: 2.7, walk: 1.0, cdMul: 0.7, spd: 1.25 },   // 광폭화 연출: 무대 가운데로 천천히 걸어감(초당 walk칸) → anim초 동안 변신 (roarAt 괴성, climax 폭발)
      oath:   { at: 0.4, cine: 2.6, eclipseAt: 0.4, roarAt: 1.3, igniteAt: 2.0, slashR: 1.35, wave: { mult: 0.8, speed: 9, range: 7, size: 10, w: 0.55 } },   // 광폭화 2페이즈 '맹세의 낙인': HP 40% 이하 → 일식(화면 어둡게 + 검은 태양) + 흑염 대검(평타 범위 ×1.35 + 휘두를 때마다 작은 검은 검기)
      fire:   { w: 0.9, dur: 5, burn: 3, pct: 0.12 },               // 검은 불길: 띠 폭·지속, 밟으면 3초 검은 화상(초당 ATK 12%, 방어 무시)
    },
  },
  lizard_druid_boss: {
    name: '리자드맨 대드루이드', icon: '대', color: '#d8d0c0', size: 1.5, boss: true,
    hp: 1050, atk: 18, def: 22, spd: 2.6, atkSpd: 0.75, range: 7, windup: 0.5, keepDist: 4.5, projSpeed: 7,
    exp: 750, attackType: 'orb',
    druid: {
      orb:    { n: 3, n2: 5, spread: 0.32, speed: 7, mult: 0.9 },                                                   // 평타: 영혼 구슬 부채꼴
      thorns: { first: 3, cd: 7, cd2: 5, windup: 0.7, marks: 4, marks2: 6, gap: 0.3, warn: 0.8, r: 1.0, mult: 1.2, root: 0.9 },   // 가시 덩굴밭: 플레이어 자리에 차례로
      nova:   { near: 3, first: 4, cd: 8, cd2: 6, windup: 1.0, r: 3.2, mult: 1.7, kb: 1.6 },                          // 달빛 폭발: 붙어 있으면 큰 원 → 넉백
    },
    summon: [{ at: 0.5, type: 'lizard_druid', n: 2 }, { at: 0.5, type: 'lizard_spear', n: 2 }],
    summonText: '숲이여, 깨어나라!',
  },
  // 26층~ 일반 몹: 리자드맨 암살자 — 쌍낫 베기 + 은신 (연기로 사라졌다가 등 뒤에서 나타나 기습)
  lizard_assassin: {
    name: '리자드맨 암살자', icon: '암', color: '#4a6a3a', size: 1.0,
    hp: 70, atk: 11, def: 9, spd: 3.0, atkSpd: 0.9, range: 1.3, windup: 0.45,
    exp: 45, attackType: 'melee',
    stealth: { first: 3, cd: 9, fade: 0.6, hide: 1.6, appear: 0.3, spd: 1.8, windup: 0.35, r: 1.5, mult: 1.6, kb: 0.5, min: 0 },
  },
  // 41~44층: 늑대인간 광신도 (cult.js) — 단검 찌르기만 하는 몹. 쓰러질 때가 되면 죽지 않고 무조건 번제 의식(무적, sacDur초) → 그 자리에서 괴생명체가 기어 나옴
  wolf_cultist: {
    name: '늑대인간 광신도', icon: '신', color: '#8a1a1a', size: 0.95,
    hp: 80, atk: 10, def: 8, spd: 2.4, atkSpd: 0.7, range: 1.3, windup: 0.45,
    exp: 30, attackType: 'melee',
    cultist: { sacDur: 1.2, into: 'wolf_horror' },
  },
  // 광신도가 번제로 부르는 괴생명체 (cult.js) — 하나하나 중간 보스급. 층마다 광신도 수 = 괴생명체 수(3~6)
  //  r·w·len은 바닥 예고 크기, 실제 판정은 hit(0.9)배. 초 단위
  wolf_horror: {
    name: '괴생명체', icon: '괴', color: '#5a1a3a', size: 1.7, spawnDur: 1.0,   // 2026-12-17 더 크게 (그림 키 assets.js SPRITE_H 150)
    hp: 650, atk: 18, def: 18, spd: 2.5, atkSpd: 0.8, range: 1.7, windup: 0.55,   // 2026-12-17 상향 (HP 420→650, 공격 15→18, 방어 14→18, 이속 2.3→2.5)
    exp: 220, attackType: 'melee',
    horror: {
      hit: 0.9,
      claw:  { cd: 1.5, windup: 0.55, rec: 0.4, r: 2.0, arc: 110, mult: 1.0 },                     // 평타: 촉수팔 할퀴기 (앞 부채꼴)
      bite:  { first: 3, cd: 6, windup: 0.6, rec: 0.45, r: 1.6, arc: 70, mult: 1.6, heal: 0.05 },   // 물기: 좁고 세게, 맞히면 최대 HP 5% 회복
      lunge: { first: 3, cd: 7, min: 2.4, max: 6.5, windup: 0.7, dist: 4.5, speed: 11, w: 0.6, rec: 0.35, mult: 1.3 },   // 달려들며 베기: 띠 예고 → 돌진 (막히면 멈춤)
      stab:  { first: 2, cd: 5, min: 1.6, max: 4.2, windup: 0.6, rec: 0.35, len: 4.2, w: 0.4, mult: 1.2 },          // 촉수 찌르기: 직선
      bind:  { first: 5, cd: 12, gap: 8, min: 2, max: 5.5, windup: 0.8, len: 5.5, speed: 18, w: 0.45, mult: 0.5, dur: 2.4, lock: 1.0 },   // 촉수 묶기: 맞으면 dur초 못 움직임, 처음 lock초는 구르기도 못 함 (그 뒤 구르면 풀림). gap = 괴생명체 전체에서 묶기 사이 최소 간격
      // 포위 (cult.js horrorSlots): 플레이어가 보는 앞쪽 open도는 비우고 옆·뒤 원호에 고르게 섬(자리 사이 최소 minStep rad), 보는 방향은 초당 turn rad까지만 따라감, sway = 좌우 흔들림 속도
      //  서로 gap칸 거리, 한 번에 tok마리만 파고들어 근접(tokDur초) → 때리면 backDur초 동안 backSpd배로 뒤로 빠짐
      ring:  { rushR: 2.9, tentR: 3.9, open: 80, minStep: 0.9, turn: 1.6, sway: 0.7, gap: 2.2, tok: 2, tokDur: 3, backDur: 0.45, backSpd: 1.8 },
      // 역할 (번갈아 배정): 기술 쿨 배율. 돌격형 = 가까이서 달려들기·물기, 촉수형 = 멀리서 찌르기·묶기
      roles: { rush: { lunge: 0.7, bite: 0.75, stab: 1.4, bind: 1.6 }, tent: { lunge: 1.6, bite: 1.4, stab: 0.7, bind: 0.7 } },
      boom:  { call: 2, callR: 9, chase: 4, spdMul: 1.7, near: 1.5, windup: 1.15, r: 2.0, mult: 3.5, pctHp: 0.75, low: 0.2 },   // 2026-12-17: 안 피하면 죽는 수준 — 플레이어는 최소 최대 HP 75% (막기·보호막으로 줄일 수 있음), 망자 등은 공격 3.5배    // 자폭: 묶이면 가까운 call마리가 chase초 동안 달려와 붙으면 부풀어 터짐. HP low 이하면 붙었을 때 스스로
    },
  },
  // 41층~ 쌍두 변이체 (twin.js): 앞뒤에 머리 달린 주력 근접. 괴생명체(650·18·18)보다 조금 약하게. r·arc = 바닥 경고 크기, 실제 판정 hit(0.9)배
  wolf_twinhead: {
    name: '쌍두 변이체', icon: '쌍', color: '#6a1a1a', size: 1.6,
    hp: 500, atk: 16, def: 16, spd: 2.4, atkSpd: 0.8, range: 2, windup: 0.5,
    exp: 160, attackType: 'melee',
    twin: {
      hit: 0.9, turn: 120,                                                                       // 몸 회전 초당 120°
      combo: { cd: 2.5, reach: 2, front: 150, wind: 0.5, r: 2, arc: 120, mult: 0.8, r3: 2.4, arc3: 90, mult3: 1.4, kb: 0.8, gap3: 0.15, rec: 0.3 },   // 곡도 3연타
      bite:  { cd: 4, r: 2.2, arc: 120, wind: 0.5, mult: 1.3, camp: 3 },                        // 등 뒤 120°·2.2칸, 등 뒤에 3초 붙으면 쿨 무시
      roar:  { see: 7, dur: 1.0, r: 2, push: 0.6, buff: 6, atkSpd: 0.3, spd: 0.2 },             // 첫 발견(7칸)·HP 50% 처음, 2칸 0.6칸 밀어냄, 6초 공속 +30%·이속 +20%
    },
  },
  // 41층~ 살점 사슬꾼 (tentacler.js): 견제 몹. 4칸 거리 유지, 촉수로 끌어와 짧게 묶음. 혼자서는 약함
  wolf_tentacler: {
    name: '살점 사슬꾼', icon: '사', color: '#7a1a2a', size: 1.5,
    hp: 380, atk: 14, def: 12, spd: 2.2, atkSpd: 0.8, range: 2.2, windup: 0.5,
    exp: 130, attackType: 'melee',
    tentacler: {
      hit: 0.9, keep: 4,                                                                         // 약 4칸 거리 유지
      pull: { first: 3, cd: 9, min: 2.5, max: 5.5, wind: 0.8, len: 5.5, w: 0.45, speed: 18, mult: 0.6, drag: 0.3, front: 1.2, bind: 0.8, missStop: 1 },   // 끌어당기기 (시야 필요, 방향 고정)
      whip: { cd: 2.5, r: 2.2, arc: 140, wind: 0.5, mult: 1.1, kb: 0.5 },                         // 휘두르기
      shareGap: 2, safe: 0.4,                                                                    // 안전장치: 묶기 공유(하나 끝나면 2초 뒤) · 끌려온 직후 0.4초 다른 적 공격 무효
      coop: true, coopR: 3, coopCd: 0.5,                                                         // 협동: 명중 시 3칸 안 쌍두 변이체 연타 쿨을 0.5초로 (끄려면 coop: false)
    },
  },
  // 41층~ 눈알 사제 (eyepriest.js): 원거리·지원 몹. 약 5칸 뒤(아군 뒤 선호)에서 눈알 포자 + 주변 아군 강화 의식
  wolf_eyepriest: {
    name: '눈알 사제', icon: '눈', color: '#6a1a22', size: 1.6,
    hp: 320, atk: 13, def: 10, spd: 1.9, atkSpd: 0.8, range: 7, windup: 0.6,
    exp: 140, attackType: 'ranged',
    eyepriest: {
      keep: 5, flee: 3, fleeMul: 0.8, behind: 2.2,                                               // 약 5칸 유지 · 3칸 안이면 ×0.8 속도로 물러남 · 아군 뒤 2.2칸
      spore: { range: 7, cd: 3, wind: 0.6, speed: 6, mult: 0.9, hitR: 0.55, blind: 2 },          // 눈알 포자: 초당 6칸 직선, ATK 90% + 붉은 시야 2초 (쳐 내면 터짐)
      ritual: { first: 4, cd: 10, breakCd: 5, cast: 1.2, lower: 0.3, r: 5, breakHp: 0.15, dur: 6, atkSpd: 0.3, spd: 0.15, regen: 0.01 },   // 버프 의식: 5칸 안 아군 6초 공속 +30%·이속 +15%·초당 최대 HP 1% (중첩 없음, 갱신만)
    },
  },
  // 41~60층 떼 사냥 몹: 갈라진 늑대 (splitjaw.js). 같은 층의 갈라진 늑대끼리 한 무리 — 원을 그리며 돌다가 동시에 덮침. 한 마리는 약함
  wolf_splitjaw: {
    name: '갈라진 늑대', icon: '갈', color: '#3a3438', size: 1.6,
    hp: 180, atk: 12, def: 8, spd: 3.6, atkSpd: 1, range: 1.2, windup: 0.3,
    exp: 70, attackType: 'melee',
    splitjaw: {
      hit: 0.9, body: 0.35,                                                                     // 판정 = 예고 × 0.9 + 몸 반폭(가로로 긴 몸)
      circle: { r: 3.5, angSpd: 0.55, flip: [4, 6], backNear: 1.2, back: 1.5 },                 // 반지름 3.5칸 원(초당 0.55 rad), 4~6초마다 방향 바꿈, 플레이어가 1.2칸 더 다가오면 1.5칸 바깥으로
      pounce: { first: 3, cd: 6, wind: 0.7, stagger: 0.15, len: 4.5, w: 0.5, dash: 0.25, mult: 1.0, kb: 0.5, land: 0.5, maxLines: 3, startR: 7 },   // 동시 덮치기 (우두머리 쿨)
      bite: { r: 1.2, wind: 0.3, mult: 0.6, cd: 1.5 },                                          // 근접 물기
      solo: { first: 1.5, cd: 3, wind: 0.6 },                                                   // 혼자 남으면: 쫓아가며 3초마다 혼자 덮치기
    },
  },
  // 41~60층 탱커 몹: 먹힌 석상 (statue.js). 앞은 돌(방어 45), 등 뒤 120°가 약점(방어 무시 ×1.5). 아주 느리고 초당 70°만 돎. 예고 긴 미늘창 내려찍기 → 박힘(반격 틈)
  wolf_statue: {
    name: '먹힌 석상', icon: '석', color: '#6a645c', size: 1.9,
    hp: 900, atk: 20, def: 45, spd: 1.4, atkSpd: 1, range: 3.2, windup: 1.3,
    exp: 260, attackType: 'melee',
    statue: {
      hit: 0.9, turn: 70, ccMul: 0.5,                                                            // 판정 = 예고 × 0.9 · 초당 70° 회전 · 기절·빙결 시간 ×0.5 (밀림 면역)
      weakArc: 120, weakMul: 1.5,                                                                // 등 뒤 120°: 방어 무시 + 피해 ×1.5
      slam: { first: 2, cd: 4.5, range: 3.2, faceArc: 40, wind: 1.3, down: 0.06, len: 3.5, w: 1.4, tipAt: 3.2, tipR: 1.3, mult: 1.5, tipMult: 2.0, kb: 0.6, stuck: 1.2, rec: 0.4 },   // 미늘창 내려찍기: 플레이어가 앞 ±40° 안일 때만 시작
      shake: { win: 2, hits: 4, cd: 6, wind: 0.5, r: 1.8, mult: 0.4, kb: 1.5 },                 // 등 털기: 2초 안 약점 4번 → 0.5초 원 예고 → ATK 40% + 1.5칸 밀쳐냄
      guard: { r: 6, ahead: 1.5 },                                                               // 6칸 안 원거리·지원 아군과 플레이어 사이(아군에서 1.5칸)에 섬
      deathHold: 1, deathFade: 0.5,
    },
  },
  // 41~60층 설치형 몹: 살점 고치 (cocoon.js). 움직이지도 공격하지도 않음. 14초(+0~3초) 뒤 괴생명체 부화, 그 전에 깨면 막음
  wolf_cocoon: {
    name: '살점 고치', icon: '고', color: '#8a2a2a', size: 1.1, fixed: true,
    hp: 300, atk: 0, def: 20, spd: 0, atkSpd: 0, range: 0, windup: 0, exp: 40, attackType: 'none',
    cocoon: {
      hatch: 14, jitter: 3, warn: 3, into: 'wolf_horror',                  // 층 시작(생성) 14초 + 0~3초 뒤 부화 → 괴생명체. 3초 전부터 경고
      pulse: 1.2, pulseFast: 0.4, pulseAmp: [0.01, 0.03],                  // 맥박 주기(대기 1.2초 / 부화 직전 0.4초), 크기 1~3%
      shell: 2,                                                             // 빈 껍질·납작한 덩어리가 남는 시간
      fromPlayer: 4, apart: 3,                                              // 배치: 플레이어 시작 자리에서 4칸 이상, 서로 3칸 이상
    },
  },
  // 눈알 포자 투사체 (eyepriest.js가 만드는 HP 1 유닛. 쳐 내면 터짐. 도감·보상 없음)
  wolf_eyespore: {
    name: '눈알 포자', icon: '·', color: '#e8d0c0', size: 0.4, spore: true, hidden: true,
    hp: 1, atk: 0, def: 0, spd: 0, atkSpd: 1, range: 0, windup: 0, exp: 0, attackType: 'melee',
  },
  // 45층 보스: 늑대인간 광전사 (wolf.js) — 1페이즈 불꽃 베기·사슬 채찍(끌어당김) → HP 50% 포효·광폭화 → 2페이즈 돌진 할퀴기·도약 내려찍기(용암 균열)·사슬 회전
  //  수치는 전부 아래 wolf 안에서 조정. r·w는 바닥 예고 크기, 실제 판정은 hit(0.9)배로 조금 작게. 초 단위. 2페이즈는 cdMul·windMul로 빨라짐
  wolf_berserker_boss: {
    name: '늑대인간 광전사', icon: '광', color: '#3a2a2a', size: 1.7, boss: true,
    hp: 1500, atk: 18, def: 24, spd: 2.3, atkSpd: 1, range: 2.2, windup: 0.75, exp: 1400, attackType: 'melee',
    wolf: {
      hit: 0.9,                                                                                   // 판정 = 예고 크기 × 0.9 (억울한 피격 방지)
      runAt: 4.5, runMul: 1.9,                                                                    // 4.5칸보다 멀면 네 발로 질주 (이속 ×1.9)
      slash:  { cd: 1.7, windup: 0.75, act: 0.3, rec: 0.45, r: 2.7, arc: 120, mult: 1.3 },        // 불꽃 베기: 앞 120° 부채꼴 2.7칸 (attack 0~5 준비 · 6~9 판정 · 10~14 회복)
      whip:   { first: 3, cd: 6, min: 3.2, max: 7.5, warn: 0.6, len: 7.5, speed: 24, back: 0.3, w: 0.45, mult: 0.8, pull: 1.5, stun: 0.45, combo: 0.6, comboWind: 0.5 },   // 사슬 채찍: 경고선 0.6초 → 사슬이 뻗음, 맞으면 보스 앞 1.5칸으로 끌려옴 + 0.45초 경직, 60% 확률로 곧장 불꽃 베기
      roar:   { at: 0.5, dur: 1.5, r: 3.5, kb: 1.8, spd: 1.3, atkSpd: 1.3, cdMul: 0.7, windMul: 0.85 },   // HP 50%: 포효 1.5초(무적, 3.5칸 안 밀쳐냄) → 광폭화 (이속 ×1.3, 쿨 ×0.7, 예고 ×0.85)
      rush:   { first: 2, cd: 8, min: 2.5, max: 8, warn: 0.65, dist: 6.5, speed: 17, w: 0.75, mult: 1.6, boomR: 1.6, boomMult: 1.0, vuln: 1.0, vulnMul: 1.3 },   // 돌진 할퀴기 (2페이즈): 웅크림 + 띠 예고 → 6.5칸 돌진(경로 판정) → 끝에서 폭발 원 → 1초 빈틈(받는 피해 ×1.3)
      leap:   { first: 5, cd: 9, min: 2, max: 9, crouch: 0.35, air: 0.75, swing: 0.08, rec: 0.6, r: 2.0, mult: 1.7, height: 70, lavaR: 1.4, lavaDur: 4, lavaTick: 0.5, lavaMult: 0.22 },   // 도약 내려찍기 (2페이즈): 플레이어 자리에 원 예고 → 착지 원 판정 → 용암 균열 4초(0.5초마다 ATK 22%)
      spin:   { first: 7, cd: 11, near: 2.2, windup: 0.5, dur: 1.5, r: 2.4, tick: 0.3, mult: 0.35 },   // 사슬 회전 (2페이즈): 붙어 있으면 머리 위로 사슬을 돌려 2.4칸 원 지속 피해 1.5초
    },
  },
  // 50층 보스: 피의 대사제 (bloodp.js) — 광신도를 삼켜 힘을 얻는 늑대 여사제. 1페이즈 낫 휘두르기·피의 웅덩이·제물 흡수·광신도 호출 → HP 50% 2페이즈(커지고 붉어짐) + 피의 비
  //  수치는 전부 아래 bloodp 안. r는 바닥 예고 크기, 실제 판정은 hit(0.9)배. 초 단위. 2페이즈는 cdMul·windMul
  wolf_blood_priestess: {
    name: '피의 대사제', icon: '피', color: '#6a0a14', size: 1.9, boss: true,
    hp: 1900, atk: 19, def: 24, spd: 2.0, atkSpd: 1, range: 2.6, windup: 0.6, exp: 1700, attackType: 'melee',
    bloodp: {
      hit: 0.9,
      sweep:  { cd: 2.2, range: 2.6, wind: 0.6, r: 2.8, arc: 160, mult: 1.3, kb: 0.6, act: 0.25, rec: 0.45 },            // 낫 휘두르기: 앞 160° 부채꼴 2.8칸 (sweep 0~2 예고 · 3~5 휘두름 · 6~9 복귀)
      pool:   { first: 4, cd: 8, wind: 0.7, n: 4, gap: 0.3, r: 1.1, spread: [1.0, 1.9], delay: 0.8, chain: 0.5, mult: 1.1, slow: 0.3, slowMul: 0.6, dur: 4, tick: 0.5, dps: 0.15 },   // 피의 웅덩이: 붉은 원 4개(0.3초 간격) → 바닥 찍기 0.8초 뒤부터 차례로 가시 → 웅덩이 4초(초당 ATK 15%)
      absorb: { first: 8, cd: 14, near: 6, wind: 1.0, pullTo: 1.3, eat: 0.5, heal: 0.08, heal2: 0.05, atk: 0.2, stack: 2, dur: 10, fail: 1.2 },   // 제물 흡수: 낙인 1.0초 → 삼킴, 최대 HP 8%(2페이즈 5%) 회복 + 10초 공격력 +20%(최대 2중첩). 그 사이 광신도를 잡으면 실패·1.2초 경직
      call:   { every: 12, n: 2, max: 3 },                                                                                  // 광신도 호출 (1페이즈): 광신도가 0마리면 12초마다 가장자리에서 2마리 (동시 최대 3)
      phase2: { at: 0.5, dur: 2.0, r: 3, kb: 1.6, cdMul: 0.75, windMul: 0.9, scale: 1.15 },                               // HP 50%: 무적 2초 전환, 3칸 밀어냄 → 쿨 ×0.75, 예고 ×0.9, 몸 1.15배
      rain:   { first: 3, cd: 10, dur: 5, every: 0.35, per: 2, r: 0.9, delay: 0.8, mult: 0.7, near: 3, max: 12 },          // 피의 비 (2페이즈): 5초 동안 0.35초마다 원 2개(절반은 플레이어 3칸 안) → 0.8초 뒤 핏방울 ATK 70%. 그동안 제자리에서 낫 휘두르기만
      deathHold: 2,                                                                                                          // 사망: 시트 재생 뒤 2초 남았다가 사라짐
    },
  },
  // 55층 보스: 엉겨 붙은 짐승 (tangled.js) — 돌진형. 물어뜯기 2연타·팔 휘두르기·사방 물기·돌진(벽에 박히면 쓰러짐 = 피해 ×2) → HP 50% 찢어지기(갈라진 늑대 2마리) → 2페이즈 돌진 2연속
  //  수치는 전부 아래 tangled 안. r·len·w는 바닥 예고 크기, 실제 판정은 hit(0.9)배. 초 단위
  wolf_tangled_boss: {
    name: '엉겨 붙은 짐승', icon: '엉', color: '#3a2a2a', size: 2.6, boss: true,
    hp: 2300, atk: 21, def: 26, spd: 2.2, atkSpd: 1, range: 3, windup: 0.5, exp: 2000, attackType: 'melee',
    tangled: {
      hit: 0.9, turn: 150, ccMul: 1 / 3,                                                         // 초당 150° 회전(예고 중엔 안 돎) · 기절·빙결 1/3 · 밀림 면역
      bite:   { cd: 2.2, r: 3.0, arc: 60, wind: 0.5, mult: 1.0, gap: 0.35, wind2: 0.25, mult2: 1.2, rec: 0.4 },          // 물어뜯기: 앞 60° 3칸, 1타 100% → 0.35초 뒤 2타 120% (2타 예고 0.25초)
      sweep:  { first: 3, cd: 5, r: 3.2, arc: 150, sideArc: 220, wind: 0.6, mult: 1.3, kb: 1.2, rec: 0.45 },             // 팔 휘두르기: 앞 150° 3.2칸, 1.2칸 밀어냄 (앞이나 옆 ±110° 안일 때)
      thrash: { cd: 6, near: 2.5, frontArc: 120, stay: 2, r: 2.8, wind: 0.7, mult: 1.1, rec: 0.5 },                    // 사방 물기: 옆·뒤(앞 120° 밖) 2.5칸 안에 2초 머물면 → 몸 둘레 2.8칸
      charge: { first: 5, cd: 9, prefer: 4, wind: 1.0, w: 1.6, speed: 14, mult: 1.5, side: 2, margin: 0.9, bodyR: 1.2, down: 2.5, rise: 0.5, crashShake: 0.3 },   // 돌진: 4칸보다 멀 때, 맵 가장자리(벽)까지 직선, 박히면 쓰러짐 2.5초(피해 ×2) → 일어남 0.5초
      phase2: { at: 0.5, roar: 1.0, rip: 1.2, r: 3, kb: 1.5, dropOff: 1.4, rejoin: 10, rejoinRun: 0.8, heal: 0.08, defCut: 0.3, cdMul: 0.8, windMul: 0.9, spdMul: 1.2, reel: 0.6, wind2: 0.7 },   // HP 50% 찢어지기(무적 2.2초) → 갈라진 늑대 2, 10초 뒤 재흡수(HP 8%씩), 둘 다 잡으면 방어 -30%. 2페이즈 돌진: 첫 충돌 0.6초 비틀 → 두 번째 예고 0.7초
      deathHold: 2, deathFade: 0.6, weakMul: 2,
    },
  },
  // 60층 달의 제단 (cultlead.js · crawler.js · rescue.js DogRescue) — 교주 → 자결 연출 → 땅을 기는 늑대 → 박수무당 개 구출
  //  수치는 각 보스의 cultlead / crawler 안, 무대는 MOON_ALTAR. r·len·w는 바닥 예고 크기, 실제 판정은 hit(0.9)배. 초 단위
  wolf_cult_leader_boss: {
    name: '교주', icon: '교', color: '#5a1a22', size: 1.8, boss: true,
    hp: 2400, atk: 22, def: 24, spd: 1.8, atkSpd: 1, range: 2.5, windup: 0.6, exp: 0, attackType: 'melee',   // 경험치는 최종 처치 때 한 번에 (땅을 기는 늑대)
    cultlead: {
      hit: 0.9, ccMul: 0.5, keep: [4, 6],                                                          // 밀림 면역, 기절·빙결 절반, 4~6칸 거리 유지 (떠서 이동)
      shade: { near: 3, stay: 3, fade: 0.5, gap: 0.4, appear: 0.3, dist: [6, 8], cd: 8 },           // 달그림자 이동: 3칸 안에 3초 → 0.5초 사라짐 → 0.4초 뒤 6~8칸 떨어진 곳에 나타남
      call: { every: 12, n: 2, max: 3 },                                                           // 광신도: 0마리면 12초마다 가장자리에서 2마리 (동시 최대 3)
      swing: { trig: 2.5, cd: 3, wind: 0.6, r: 2.8, arc: 140, mult: 1.2, kb: 1.5, rec: 0.4 },      // 지팡이 쳐내기
      chain: { first: 3, cd: 7, wind: 0.5, n: 3, n2: 5, gap: 0.3, r: 1.0, delay: 0.8, mult: 0.9, bind: 0.6 },   // 사슬 주술: 원 3개(2페이즈 5개) 0.3초 간격 → 0.8초 뒤 사슬 (공용 묶임 규칙)
      brand: { first: 5, cd: 10, cast: 0.6, dur: 3, r: 1.8, mult: 1.5 },                          // 달빛 낙인: 3초 뒤 그 자리 폭발 (근처 광신도도 맞음)
      drain: { first: 10, cd: 18, dur: 3, goMax: 2.5, goSpd: 2.2, breakPct: 0.06, stagger: 2, staggerMul: 1.3, heal: 0.08, atk: 0.2, atkDur: 10 },   // 힘 흡수: 제단 앞으로 → 3초, 그 사이 최대 HP 6% 깎으면 끊김(휘청 2초, 피해 ×1.3), 못 끊으면 HP 8% + 10초 공격력 +20%
      phase2: { at: 0.5, inv: 2, drainDur: 1.5, cdMul: 0.8, windMul: 1 },                          // HP 50%: 무적 2초 → 강제 흡수 1.5초(못 끊음), 쿨 ×0.8
      moon: { fill: 25, full: 5, atk: 0.3, spd: 0.2 },                                             // 보름달 게이지: 25초에 가득 → 만월 5초 교주·광신도 공격력 +30%·이속 +20%
      pillar: { first: 6, cd: 12, n: 3, r: 0.9, spacing: 2.2, lead: 1.0, dur: 6, tick: 0.5, mult: 0.25, cultHeal: 0.05 },   // 달빛 기둥 3개: 경로 1초 미리 보이고 6초에 걸쳐 가로지름, 0.5초마다 ATK 25%, 광신도 초당 5% 회복
      sermon: { first: 4, cd: 9, cast: 0.8, rings: 3, gap: 0.6, speed: 5, maxR: 7, w: 0.5, mult: 0.8 },   // 피의 설교: 붉은 고리 3개
      suicide: { kneel: 1.0, stab: 1.0, fall: 0.4, flow: 1.2, chainGap: 0.25, dark: 1.0, corpse: 4 },   // 자결 연출 (약 6초)
    },
  },
  wolf_crawler_boss: {
    name: '땅을 기는 늑대', icon: '무', color: '#2a1a14', size: 3.2, boss: true,
    hp: 3600, atk: 25, def: 28, spd: 2.6, atkSpd: 1, range: 3.5, windup: 0.6, exp: 3000, attackType: 'melee',
    crawler: {
      hit: 0.9, ccMul: 1 / 3, turn: 120, bodyR: 1.4, step: 0.5, intro: 1.4, spawnOff: 1.6,           // 밀림 면역, 기절·빙결 1/3, 초당 120° 회전, 기어가는 박자 0.5초
      slash: { trig: 3.5, cd: 2.5, wind: 0.6, r: 3.6, arc: 150, mult: 1.2, gap: 0.3, mult2: 1.4, rec: 0.4 },   // 신칼 베기 2연타 (40% 팔이 떨어지면 2타 없음)
      bite: { cd: 5, wind: 0.5, dashWind: 0.25, len: 4.5, w: 1.2, mult: 1.6, bleed: 3, tick: 0.5, bleedPct: 0.1, rec: 0.45 },   // 물어뜯기: 직선 + 출혈 3초(0.5초마다 ATK 10%)
      bell: { first: 4, cd: 9, wind: 0.6, rings: 3, rings2: 2, gap: 0.5, speed: 6, maxR: 8, w: 0.5, mult: 0.6, stun: 0.5 },   // 방울 울림: 소리 고리 3개(80%에 2개), 맞으면 0.5초 경직
      throw: { cd: 8, wind: 0.5, n: 5, n2: 8, armCut: 2, arc: 60, speed: 8, home: 40, range: 9, hitR: 0.45, mult: 0.5, stick: 5, stack: 3, bind: 1, trap: 3 },   // 부적: 3장 쌓이면 1초 묶임, 2페이즈 8장 + 바닥 함정 3초, 60%에 -2장
      dash: { cd: 10, prefer: 5, hops: 3, len: 3, dur: 0.25, pause: 0.15, zig: 35, mult: 1.0 },     // 기어 돌진: 지그재그 3번 → 바로 물어뜯기
      resist: { marks: [0.75, 0.5, 0.25], every: 20, dur: 2.5, dur2: 3.5, vuln: 1.5 },               // 무당의 저항: 받는 피해 ×1.5 (20%에 3.5초)
      arms: { marks: [0.8, 0.6, 0.4, 0.2] },                                                         // 팔이 떨어져 나감 → 80% 방울 3→2 · 60% 부적 -2 · 40% 베기 2타 없음 · 20% 저항 3.5초
      phase2: { at: 0.5, inv: 2.2, cdMul: 0.8, spdMul: 1.2, gutR: 6 },                              // 미친 굿판: 무적 2.2초(포효), 쿨 ×0.8 · 이동 ×1.2, 가운데 굿판 원 r 6
      frenzy: { cd: 10, dur: 2, r: 3.2, tick: 0.4, mult: 0.35, slamWind: 0.4, slamR: 4, slamArc: 180, slamMult: 1.8 },   // 미친 굿: 2초 주변 지속 피해 → 앞 r 4 내려찍기
      gaze: { cd: 9, wind: 1.0, lines: [4, 6], spread: 50, len: 7, w: 0.6, mult: 1.1 },            // 붉은 눈 응시: 선 4~6개 → 핏빛 가시
      rite: { at: 0.3, every: 25, goMax: 3, goSpd: 1.6, hold: 4, safe: 3, safeR: 1.2, apart: 3, reach: 6, mult: 2.5, cap: 0.45, breath: 1.5, breathMul: 1.3 },   // 마지막 굿: 안전한 원 3개 밖 ATK 250%(최대 HP 45% 상한) → 숨 고르기 1.5초(피해 ×1.3)
    },
  },
  // 20층 최종 보스: 고블린 킹 — 왕좌에 앉아 움직이지 않음. 마법·부하로 싸움 (ai.js updateKing)
  goblin_king: {
    name: '고블린 킹', icon: '왕', color: '#c9a23a', size: 2.2, boss: true, fixed: true,
    hp: 1000, atk: 20, def: 20, spd: 0, atkSpd: 0, range: 0, windup: 0,
    exp: 600, attackType: 'none',
    kingAI: {
      curse:   { first: 2.5, cd: 4.5, windup: 0.9, marks: 3, marks2: 5, gap: 0.35, warn: 0.8, r: 1.1, mult: 1.2 },   // 저주 낙인: 플레이어 자리에 차례로 원 → 터짐
      summon:  { first: 9, cd: 18, windup: 1.0, list: [['goblin', 2], ['goblin_archer', 1]] },                   // 왕의 호령: 맵 뒤쪽 가장자리에서 부하 입장
      majesty: { near: 2.8, cd: 6, windup: 1.0, r: 3.0, mult: 1.5, kb: 2.2 },                                    // 왕좌의 위엄: 붙어 있으면 큰 원 → 충격파 + 밀쳐냄
      phase2:  { at: 0.5, guards: 1, guard: 'hob_guard', escort: [['royal_guard', 2], ['royal_shaman', 1]], cdMul: 0.7 },   // HP 50%: 근위대 — 홉고블린 근위대장(살아 있는 동안 킹 무적) + 황금 고블린 2 + 황금 고블린 샤먼 1
    },
  },
  royal_guard: {                             // 황금 고블린: 킹의 근위대 (고블린 그림 + 금색)
    name: '황금 고블린', icon: '금', color: '#d9b04a', size: 0.95,
    hp: 100, atk: 12, def: 12, spd: 2.1, atkSpd: 0.55, range: 1.2, windup: 0.5,
    exp: 40, attackType: 'melee',
  },
  heal_totem: {
    name: '치유의 토템', icon: '토', color: '#3a6a3a', size: 1.2, totem: true,
    hp: 110, atk: 0, def: 8, spd: 0, atkSpd: 0, range: 0, windup: 0,
    exp: 15, attackType: 'none',
    spawnDur: 0.9,                           // 솟아나는 동안은 회복 안 함
    healRadius: 4, healTick: 1, healPct: 0.012, bossHealMul: 0.5,   // 1초마다 4칸 안 아군 최대HP 1.2% (보스는 절반)
  },
};
// 황금 고블린 샤먼: 킹의 근위대 (샤먼 그림 + 금색, 마법탄만 — 토템·소환·드랍 없음)
ENEMIES.royal_shaman = Object.assign({}, ENEMIES.goblin_shaman, {
  name: '황금 고블린 샤먼', icon: '샤', color: '#d9b04a', size: 1.25, boss: false,
  hp: 150, atk: 14, def: 8, exp: 60, drop: null, summon: [], totemCd: 0,
});
// 킹의 근위대장: 홉고블린을 금빛으로 (패턴은 그대로, HP 낮춤, 소환·드랍 없음)
ENEMIES.hob_guard = Object.assign({}, ENEMIES.hobgoblin, {
  name: '홉고블린 근위대장', icon: '대', color: '#d9b04a', hp: 400, exp: 150, summon: [], drop: null,
  warcry: Object.assign({}, ENEMIES.hobgoblin.warcry, { first: 3 }),
});

// ------------------------------------------------------------
// 층 구성
// ------------------------------------------------------------
// 층 테마: 1~5층 고블린 초원 (5층 보스 뒤 동굴 입구) / 6~10층 고블린 동굴 (render.js buildGrassFloor·buildCaveFloor)
const FLOOR_THEME = n => n <= 5 ? 'grass' : n <= 20 ? 'cave' : n <= 40 ? 'swamp' : n <= 60 ? 'temple' : 'stone';   // 41~45층: 늑대 교단의 어둡고 칙칙한 신전 (render_map.js buildTempleFloor), 45층은 신전 안 사슬의 의식장   // 21~40층 리자드맨의 늪지 정원
// 보스 전장 기믹 (arena.js): 층마다 레이드형 1 + 탄막·코스형 1. mult = 보스 공격력 배율, cd·first 초 (HP 50% 아래면 쿨 25% 빨리)
const ARENA_CFG = {
  altar:   { p1: { kind: 'spiral', first: 6, cd: 15, cast: 3.2, arms: 3, every: 0.2, speed: 2.8, spin: 1.5, mult: 0.4, size: 5, color: '#7dff8a', text: '영혼 불꽃 나선!' },
             p2: { kind: 'half', first: 11, cd: 17, warn: 2.3, mult: 1.8, text: '제단의 심판!' } },
  den:     { p1: { kind: 'rings', first: 5, cd: 14, cast: 0.8, n: 3, gap: 0.9, speed: 3.4, w: 0.55, gapW: 1.25, mult: 0.9, text: '대지 충격파!' },
             p2: { kind: 'charge', first: 11, cd: 17, warn: 2.3, mult: 2.0, speed: 15, w: 0.6, stun: 3, text: '돌격 표식!' } },
  warcamp: { p1: { kind: 'lanes', first: 7, cd: 15, warn: 2.0, bw: 1.7, run: 0.8, mult: 1.1, text: '돌격대, 쓸어버려라!' },
             p2: { kind: 'tether', first: 12, cd: 16, warn: 1.3, dur: 3.5, tick: 0.35, w: 0.5, mult: 0.35, text: '영혼 사슬!' } },
  shrine:  { p1: { kind: 'knives', first: 6, cd: 12, waves: 3, n: 14, gap: 0.45, speed: 5, mult: 0.5, text: '표창 일제 투척!' },
             p2: { kind: 'cross', first: 13, cd: 20, warn: 1.5, lines: 5, step: 0.2, w: 1.0, mult: 1.6, text: '그림자 십자 베기!' } },
  hunt:    { p1: { kind: 'cover', first: 9, cd: 17, warn: 2.8, mult: 3.0, text: '사냥 표식 — 숨어라!' },
             p2: { kind: 'fan', first: 4, cd: 11, volleys: 4, n: 9, spread: 1.25, gap: 0.35, speed: 9, mult: 0.45, text: '화살 부채!' } },
  moon:    { p1: { kind: 'safe', first: 12, cd: 20, warn: 3.2, zones: 2, r: 1.15, mult: 2.6, text: '달빛 아래로!' },
             p2: { kind: 'spiral', first: 5, cd: 13, cast: 3.0, arms: 4, every: 0.2, speed: 2.6, spin: 1.3, mult: 0.4, size: 5, color: '#ffb0e0', text: '꽃잎 소용돌이!' } },
  // 45층 사슬의 의식장 (광전사): 불꽃 사슬 회전 / 사슬 감옥(레이드)
  chain: { p1: { kind: 'sweep', first: 6, cd: 14, warn: 1.2, dur: 4, n: 2, w: 0.45, tick: 0.4, mult: 0.7, color: '#ff8a3d', text: '불꽃 사슬!' },
           p2: { kind: 'cage', first: 11, cd: 18, r0: 4, r1: 0.8, dur: 2.5, gapW: 1.3, mult: 2.2, text: '사슬 감옥!' } },
  // 50층 피의 제단 (피의 대사제): 피의 수로 / 피의 홍수(레이드)
  blood: { p1: { kind: 'lanes', first: 5, cd: 13, warn: 1.6, bw: 1.5, run: 0.7, mult: 0.9, slow: 0.3, slowDur: 1.5, stag: 0.5, look: 'blood', text: '피의 수로!' },
           p2: { kind: 'flood', first: 12, cd: 20, spread: 1.5, plates: 3, r: 1.0, sink: 2, dur: 5, tick: 0.5, mult: 0.45, text: '피의 홍수!' } },
  // 55층 짐승의 우리 (엉겨 붙은 짐승): 우리 문 열림 / 철창 낙하(레이드)
  cage:  { p1: { kind: 'lanes', first: 7, cd: 15, warn: 1.8, bw: 1.6, run: 0.8, mult: 1.0, kb: 0.8, look: 'wolves', text: '우리 문이 열린다!' },
           p2: { kind: 'halfcage', first: 12, cd: 20, warn: 2.0, mult: 1.5, trap: 2, lift: 3, off: 2.2, text: '철창이 떨어진다!' } },
};

const FLOORS = [
  { n: 1, spawns: [['goblin', 4]] },
  { n: 2, spawns: [['goblin', 3], ['goblin_archer', 1]] },
  { n: 3, spawns: [['goblin', 3], ['goblin_archer', 2]] },
  { n: 4, spawns: [['goblin', 4], ['goblin_archer', 2]] },
  { n: 5, boss: true, spawns: [['goblin_shaman', 1], ['goblin', 3], ['goblin_archer', 1]] },
  // 6~10층: 고블린 반복 (임시, 나중에 새 테마로 교체). 능력치는 층마다 +12%씩 계속 오름
  { n: 6, spawns: [['goblin', 4], ['goblin_archer', 2]] },
  { n: 7, spawns: [['goblin', 5], ['goblin_archer', 2]] },
  { n: 8, spawns: [['goblin', 5], ['goblin_archer', 3]] },
  { n: 9, spawns: [['goblin', 6], ['goblin_archer', 3]] },
  { n: 10, boss: true, spawns: [['hobgoblin', 1], ['goblin', 4], ['goblin_archer', 2]] },
  // 11~20층: 고블린 동굴 깊은 곳 (임시, 고블린 반복). 15·20층은 보스 3마리
  { n: 11, spawns: [['goblin', 6], ['goblin_archer', 3]] },
  { n: 12, spawns: [['goblin', 6], ['goblin_archer', 4]] },
  { n: 13, spawns: [['goblin', 7], ['goblin_archer', 3]] },
  { n: 14, spawns: [['goblin', 7], ['goblin_archer', 4]] },
  { n: 15, boss: true, spawns: [['hobgoblin', 1], ['goblin_shaman', 2]] },
  { n: 16, spawns: [['goblin', 7], ['goblin_archer', 4]] },
  { n: 17, spawns: [['goblin', 8], ['goblin_archer', 4]] },
  { n: 18, spawns: [['goblin', 8], ['goblin_archer', 5]] },
  { n: 19, spawns: [['goblin', 9], ['goblin_archer', 5]] },
  { n: 20, boss: true, spawns: [['goblin_king', 1], ['goblin', 3], ['goblin_archer', 2]] },   // 고블린 구역 마지막 보스: 고블린 킹
  // 21~25층: 리자드맨의 늪지 정원 (창병·독침병, 25층 보스 리자드맨 암살자)
  { n: 21, spawns: [['lizard_spear', 3], ['lizard_dart', 2]] },
  { n: 22, spawns: [['lizard_spear', 4], ['lizard_dart', 2]] },
  { n: 23, spawns: [['lizard_spear', 4], ['lizard_dart', 3]] },
  { n: 24, spawns: [['lizard_spear', 5], ['lizard_dart', 3]] },
  { n: 25, boss: true, spawns: [['lizard_assassin_boss', 1], ['lizard_spear', 2], ['lizard_dart', 1]] },
  // 26~29층: 맵 전체가 늪 + 리자드맨 암살자(은신)가 창병·독침병과 함께
  { n: 26, spawns: [['lizard_spear', 3], ['lizard_dart', 2], ['lizard_assassin', 1]] },
  { n: 27, spawns: [['lizard_spear', 3], ['lizard_dart', 2], ['lizard_assassin', 2]] },
  { n: 28, spawns: [['lizard_spear', 4], ['lizard_dart', 3], ['lizard_assassin', 2]] },
  { n: 29, spawns: [['lizard_spear', 4], ['lizard_dart', 3], ['lizard_assassin', 3]] },
  { n: 30, boss: true, spawns: [['lizard_hunter_boss', 1], ['lizard_spear', 2], ['lizard_dart', 1]] },   // 30층 보스: 리자드맨 사냥꾼
  // 31~35층: 리자드맨 드루이드(덩굴 가시·치유)가 함께
  { n: 31, spawns: [['lizard_spear', 3], ['lizard_dart', 2], ['lizard_druid', 1]] },
  { n: 32, spawns: [['lizard_spear', 3], ['lizard_assassin', 2], ['lizard_druid', 2]] },
  { n: 33, spawns: [['lizard_spear', 4], ['lizard_dart', 2], ['lizard_assassin', 1], ['lizard_druid', 2]] },
  { n: 34, spawns: [['lizard_spear', 4], ['lizard_dart', 3], ['lizard_assassin', 2], ['lizard_druid', 2]] },
  { n: 35, boss: true, spawns: [['lizard_druid_boss', 1], ['lizard_druid', 1], ['lizard_spear', 2]] },   // 35층 보스: 리자드맨 대드루이드
  // 36~39층: 리자드맨 사냥꾼(일반, 활)이 다른 리자드맨들과 함께
  { n: 36, spawns: [['lizard_spear', 3], ['lizard_dart', 1], ['lizard_hunter', 2]] },
  { n: 37, spawns: [['lizard_spear', 3], ['lizard_assassin', 1], ['lizard_hunter', 2], ['lizard_druid', 1]] },
  { n: 38, spawns: [['lizard_spear', 3], ['lizard_dart', 1], ['lizard_assassin', 2], ['lizard_hunter', 2]] },
  { n: 39, spawns: [['lizard_spear', 3], ['lizard_dart', 2], ['lizard_assassin', 2], ['lizard_hunter', 2], ['lizard_druid', 1]] },
  // 40층 보스: 리자드맨 용사 + 용사 파티(앞 보스 3명, 약하게 — 소환 없음). 잡몹 없음
  { n: 40, boss: true, party: { hp: 0.3, atk: 0.5 }, spawns: [['lizard_hero', 1], ['lizard_assassin_boss', 1], ['lizard_hunter_boss', 1], ['lizard_druid_boss', 1]] },
  // 41~44층: 늑대 교단의 밤숲 — 늑대인간 광신도만 (쓰러지면 번제 → 괴생명체). 잡몹 대신 중간 보스급 괴생명체 3~6마리
  { n: 41, spawns: [['wolf_twinhead', 1], ['wolf_cultist', 2]] },   // 2026-12-17 쌍두 변이체 추가
  { n: 42, spawns: [['wolf_twinhead', 1], ['wolf_cultist', 3]] },
  { n: 43, spawns: [['wolf_twinhead', 2], ['wolf_cultist', 2]] },
  { n: 44, spawns: [['wolf_twinhead', 2], ['wolf_cultist', 3]] },
  { n: 45, boss: true, spawns: [['wolf_berserker_boss', 1]] },   // 45층 보스: 늑대인간 광전사 (wolf.js)
  // 46~49층: 교단 신전 깊은 곳 — 쌍두 변이체·살점 사슬꾼·눈알 사제·광신도 (2026-12-18)
  { n: 46, spawns: [['wolf_twinhead', 1], ['wolf_tentacler', 1], ['wolf_eyepriest', 1], ['wolf_cultist', 1]] },
  { n: 47, spawns: [['wolf_twinhead', 2], ['wolf_tentacler', 1], ['wolf_cultist', 2]] },
  { n: 48, spawns: [['wolf_twinhead', 1], ['wolf_tentacler', 1], ['wolf_eyepriest', 1], ['wolf_cultist', 2]] },
  { n: 49, spawns: [['wolf_twinhead', 2], ['wolf_tentacler', 1], ['wolf_eyepriest', 1], ['wolf_cultist', 2]] },
  { n: 50, boss: true, spawns: [['wolf_blood_priestess', 1], ['wolf_cultist', 2]] },   // 50층 보스: 피의 대사제 (bloodp.js)
  // 51~54층: 짐승 사육장 — 갈라진 늑대 무리 + 살점 고치 + 눈알 사제 (2026-12-19)
  { n: 51, spawns: [['wolf_splitjaw', 3], ['wolf_cocoon', 2], ['wolf_eyepriest', 1]] },
  { n: 52, spawns: [['wolf_splitjaw', 3], ['wolf_cocoon', 2], ['wolf_eyepriest', 1], ['wolf_cultist', 1]] },
  { n: 53, spawns: [['wolf_splitjaw', 3], ['wolf_cocoon', 2], ['wolf_eyepriest', 1], ['wolf_twinhead', 1]] },
  { n: 54, spawns: [['wolf_splitjaw', 3], ['wolf_cocoon', 2], ['wolf_eyepriest', 1], ['wolf_tentacler', 1]] },
  { n: 55, boss: true, spawns: [['wolf_tangled_boss', 1], ['wolf_cultist', 2]] },   // 55층 보스: 엉겨 붙은 짐승 (tangled.js)
  // 56~59층: 교단 본산 — 먹힌 석상이 원거리·지원 몹을 막아 줌 + 갈라진 늑대·살점 고치 섞임 (2026-12-19)
  { n: 56, spawns: [['wolf_statue', 1], ['wolf_eyepriest', 1], ['wolf_tentacler', 1], ['wolf_splitjaw', 2], ['wolf_cultist', 1]] },
  { n: 57, spawns: [['wolf_statue', 1], ['wolf_eyepriest', 1], ['wolf_twinhead', 1], ['wolf_cultist', 2], ['wolf_cocoon', 2]] },
  { n: 58, spawns: [['wolf_statue', 1], ['wolf_tentacler', 1], ['wolf_eyepriest', 1], ['wolf_splitjaw', 2], ['wolf_cocoon', 1]] },
  { n: 59, spawns: [['wolf_statue', 1], ['wolf_eyepriest', 1], ['wolf_tentacler', 1], ['wolf_splitjaw', 2], ['wolf_twinhead', 1], ['wolf_cultist', 1]] },
  { n: 60, boss: true, spawns: [['wolf_cult_leader_boss', 1], ['wolf_cultist', 2]] },   // 60층 달의 제단: 교주 → 자결 → 땅을 기는 늑대(연출에서 생성) → 박수무당 개 구출
];

// 타이틀에 보이는 직업 (전사 먼저 완성 중 — 나머지 직업은 코드만 유지)
const ACTIVE_CLASSES = ['warrior', 'snake_dancer'];   // 뱀 무희는 봉인된 방에서 구한 뒤 열림 (CLASS_LOCK)
const CLASS_LOCK = { snake_dancer: { story: 'snake', text: '40층 위 봉인된 방에서 구출' } };
function classLocked(id) { const L = CLASS_LOCK[id]; if (!L) return false; try { const m = Meta.load(); return !(m.story && m.story[L.story]); } catch (e) { return true; } }
// 출발 전 기술 선택 화면 (false = 끔: 기본 계열 기술만, 직업 카드를 누르면 바로 출발)
const SKILL_SELECT = false;

// ---------------- 영구 강화 (성장형 로그라이크) ----------------
// 판이 끝날 때(사망·중단·클리어) 골드 정산 → 타이틀 '강화'에서 영구 능력치 구매. 기록은 localStorage tower.meta
const META = {
  BASE_SLOTS: 8,                        // 장신구 칸 (레벨업 장신구만 셈)
  EQUIP_SLOTS: 3,                       // 장비 칸 (보스 드랍 = 장비, 장신구와 따로 쌓임)
  REVIVE_HP: 0.5,                       // 부활 강화: HP 50%로 일어남
  GOLD: { kill: 1, killPer: 0.2, boss: 20, floor: 10, clear: 150 },   // 처치 골드는 사냥 중 바로 (1 + 층×0.2, 소환몹 없음)
  // 정산 보너스: 빠른 클리어(일반 30초·보스 60초 안) 층마다 · 무피격 층마다 · 최고 DPS(5초) · 최고 한 방 · 돌파 시간(층당 60초 기준보다 빠른 만큼)
  BONUS: { par: 30, parBoss: 60, fast: 5, noHit: 5, dpsWin: 5, dpsPer: 20, dpsMax: 150, hitPer: 50, hitMax: 50, timePer: 60, timeDiv: 3, timeMax: 200 },   // 처치 1 · 보스 처치 20 · 오른 층마다 10 · 끝 층 돌파 +150
  RETRY: false,                         // 죽으면 그 층 다시 도전 (false = 판 끝)
};
// 2026-12-09 사용자: "모든 강화 없애고 시작" → 옛 영구 강화는 전부 없앰. 아래 목록은 이미 산 단계의 골드를 돌려줄 때만 씀
const LEGACY_UPGRADES = [
  // cat: base = 기본 능력치, special = 특수. per = 단계당, cost(lv) = 다음 단계 값 (lv = 지금 단계)
  { id: 'atk',  cat: 'base', name: '공격력', icon: '⚔', per: 2,    max: 10, cost: lv => 30 + 15 * lv, text: v => `공격 +${v}` },
  { id: 'def',  cat: 'base', name: '방어력', icon: '🛡', per: 2,    max: 10, cost: lv => 30 + 15 * lv, text: v => `방어 +${v}` },
  { id: 'hp',   cat: 'base', name: '최대 HP', icon: '♥', per: 20,   max: 10, cost: lv => 30 + 15 * lv, text: v => `HP +${v}` },
  { id: 'crit', cat: 'base', name: '치명타', icon: '✦', per: 0.01, max: 10, cost: lv => 40 + 20 * lv, text: v => `치명 +${Math.round(v * 100)}%` },
  { id: 'slots', ach: 'floor10', cat: 'special', name: '장신구 칸', icon: '💍', per: 1, max: 12, cost: lv => 100 + 60 * lv, text: v => `장신구 ${META.BASE_SLOTS + v}칸`, base: () => `기본 ${META.BASE_SLOTS}칸` },
  { id: 'dodge', ach: 'boss10', cat: 'special', name: '구르기 충전', icon: '🌀', per: 1, max: 2, cost: lv => [200, 400][lv], text: v => `회피 ${1 + v}회 충전`, base: () => '기본 1회' },
  { id: 'cards', ach: 'floor30', cat: 'special', name: '레벨업 카드', icon: '🃏', per: 1, max: 1, cost: () => 400, text: v => `카드 ${3 + v}장`, base: () => '카드 3장' },
  { id: 'focus', ach: 'set8', cat: 'special', name: '세트 집중', icon: '🎯', per: 0.2, max: 3, cost: lv => 150 + 100 * lv, text: v => `주력 세트 카드 ${Math.round(v * 100)}%`, base: () => '없음' },
  { id: 'luck', ach: 'sig1', cat: 'special', name: '행운', icon: '🍀', per: 0.3, max: 3, cost: lv => 120 + 80 * lv, text: v => `고급 장신구 등장 +${Math.round(v * 100)}%`, base: () => '기본 확률' },
  { id: 'floorHeal', ach: 'runs10', cat: 'special', name: '층 이동 회복', icon: '⛺', per: 0.1, max: 2, cost: lv => [100, 200][lv], text: v => `층 이동 시 HP ${Math.round((CFG.FLOOR_HEAL + v) * 100)}%`, base: () => `기본 ${Math.round(CFG.FLOOR_HEAL * 100)}%` },
  { id: 'exp', ach: 'kills500', cat: 'special', name: '경험치', icon: '📖', per: 0.1, max: 3, cost: lv => 100 + 80 * lv, text: v => `경험치 +${Math.round(v * 100)}%`, base: () => '없음' },
  { id: 'goldUp',   cat: 'special', name: '골드 획득', icon: '💰', per: 0.1, max: 3, cost: lv => 150 + 100 * lv, text: v => `골드 +${Math.round(v * 100)}%`, base: () => '없음' },
  { id: 'block', ach: 'master5', cat: 'special', name: '막기 강화', icon: '🛡', per: 0.05, max: 2, cost: lv => [150, 300][lv], text: v => `막기 피해 감소 ${Math.round((CFG.BLOCK.reduce + v) * 100)}%`, base: () => `기본 ${Math.round(CFG.BLOCK.reduce * 100)}%` },
  { id: 'skillCd', ach: 'boss30', cat: 'special', name: '스킬 쿨', icon: '⏱', per: 0.05, max: 3, cost: lv => 120 + 80 * lv, text: v => `스킬 쿨 -${Math.round(v * 100)}%`, base: () => '없음' },
  { id: 'equip', ach: 'equip3', cat: 'special', name: '장비 칸', icon: '🎒', per: 1, max: 1, cost: () => 500, text: v => `장비 ${META.EQUIP_SLOTS + v}칸`, base: () => `기본 ${META.EQUIP_SLOTS}칸` },
  // 출발 층: 그 보스를 잡고 다음 층에 가 봤어야(최고 층 6·11·16) 살 수 있음. 출발할 때 그 층에 맞는 레벨까지 올라가고 장신구도 그만큼 고름
  { id: 'startFloor', cat: 'special', name: '출발 층', icon: '🗼', per: 1, max: 3, cost: lv => [200, 400, 600][lv], text: v => `${[1, 6, 11, 16][v]}층 출발`, base: () => '1층',
    need: lv => [6, 11, 16][lv] },
];
const META_UPGRADES = [];

// ============================================================
// 업적 (2026-12-09): 이루면 강화 항목·소모품·축복·숙련이 열리고, 받기를 누르면 골드
//  stat: bosses(보스 처치 누적) · kills(처치 누적) · floor(최고 층 − 1 = 돌파한 층) · clears · runs · set8 · sig · equip · master(최대 레벨 찍은 장신구 수)
//  unlock: 'up:<강화 id>' · 'item:<소모품 id>' · 'bless' · 'mastery'
// ============================================================
const ACHIEVEMENTS = [
  { id: 'boss1',    icon: '👑', name: '첫 보스',       desc: '보스 처치 1회',             stat: 'bosses', goal: 1,   gold: 50,  unlock: [] },
  { id: 'floor10',  icon: '🗼', name: '10층 돌파',     desc: '10층 보스를 넘어 11층 도달', stat: 'floor',  goal: 10,  gold: 100, unlock: [] },
  { id: 'runs10',   icon: '🔁', name: '끈기',          desc: '탑에 10번 도전',            stat: 'runs',   goal: 10,  gold: 100, unlock: [] },
  { id: 'boss10',   icon: '⚔', name: '보스 사냥꾼',   desc: '보스 처치 누적 10회',        stat: 'bosses', goal: 10,  gold: 150, unlock: [] },
  { id: 'set8',     icon: '✦', name: '세트 완성',     desc: '한 세트 8개 단계 달성',      stat: 'set8',   goal: 1,   gold: 150, unlock: [] },
  { id: 'sig1',     icon: '🌟', name: '시그니처',      desc: '시그니처 장신구 획득',       stat: 'sig',    goal: 1,   gold: 150, unlock: [] },
  { id: 'master1',  icon: '🔨', name: '장인',          desc: '장신구 하나를 최대 레벨까지', stat: 'master', goal: 1,   gold: 100, unlock: [] },
  { id: 'kills500', icon: '💀', name: '학살자',        desc: '몬스터 처치 누적 500',       stat: 'kills',  goal: 500, gold: 150, unlock: [] },
  { id: 'floor20',  icon: '🏰', name: '20층 돌파',     desc: '고블린 킹을 넘어 21층 도달', stat: 'floor',  goal: 20,  gold: 200, unlock: [] },
  { id: 'equip3',   icon: '🎒', name: '보스 장비 수집', desc: '보스 장비 3종 획득',        stat: 'equip',  goal: 3,   gold: 200, unlock: [] },
  { id: 'master5',  icon: '⚒', name: '숙련가',        desc: '장신구 5종을 최대 레벨까지', stat: 'master', goal: 5,   gold: 200, unlock: [] },
  { id: 'boss30',   icon: '🐉', name: '보스 정복자',   desc: '보스 처치 누적 30회',        stat: 'bosses', goal: 30,  gold: 300, unlock: [] },
  { id: 'floor30',  icon: '🌿', name: '30층 돌파',     desc: '사냥꾼을 넘어 31층 도달',    stat: 'floor',  goal: 30,  gold: 300, unlock: [] },
  { id: 'clear',    icon: '🏆', name: '탑 정복',       desc: '마지막 층 보스 처치',        stat: 'clears', goal: 1,   gold: 500, unlock: [] },
];

// 스토리 해금 (2026-12-09): 보스를 처음 쓰러뜨리면 다음 판부터 열림. 샤먼 첫 처치만 그 판이 끝남(황금의 저주 장면)
// 용사의 기운 (2026-12-19): 40층 리자드맨 용사를 처음 쓰러뜨리면 해금 (STORY_UNLOCKS 'hero'). 판 밖 재화 Meta.d.spirit
//  얻기: 용사를 쓰러뜨릴 때마다 처치 +1 · 그 판 부활 깃털 안 씀 +1 · 전투 시작 fastSec초 안 +1 (한 판 최대 +3)
//  쓰기: 숙련 다음 단계가 '최대 레벨 판 수' 부족으로 잠겼을 때 그 조건만 채움 (골드 비용은 그대로). Meta.d.spiritOpen[id] = 기운으로 연 최고 단계
//  halfLv: 해금 뒤로는 최대 레벨의 절반(올림) 이상을 찍은 판도 숙련 판 수 1판으로 셈
const HERO_SPIRIT = {
  boss: 'lizard_hero', icon: 'assets/items/hero_spirit.png',
  gain: { kill: 1, noRevive: 1, fast: 1 }, fastSec: 120,
  cost: { common: 1, rare: 1, epic: 2, sig: 3 },
  halfLv: true,
};
const STORY_UNLOCKS = [
  { id: 'acc',     boss: 'goblin_shaman',        icon: '💍', name: '장신구 · 저주 상쇄 5',      text: '샤먼이 쥐고 있던 저주 매듭이 풀렸다. 장신구에 깃든 힘을 다룰 수 있다' },
  { id: 'shop',    boss: 'hobgoblin',            icon: '🎒', name: '보급 상점 · 저주 상쇄 10',    text: '족장의 보급품 창고를 차지했다. 출발 전과 보스를 넘을 때 소모품을 살 수 있다' },
  { id: 'equip',   floor: 15,                    icon: '🛡', name: '보스 장비 · 저주 상쇄 15',    text: '전리품을 다루는 법을 익혔다. 쓰러뜨린 보스의 장비를 거둘 수 있다' },
  { id: 'gold',    boss: 'goblin_king',          icon: '👑', name: '시그니처·공용 장신구 · 축복 · 부활 깃털 · 저주 상쇄 20',    text: '왕의 황금 일부가 손에 들어왔다. 시그니처·공용 장신구가 나오고, 축복을 뽑고 부활 깃털을 쓸 수 있다' },
  { id: 'mastery', boss: 'lizard_assassin_boss', icon: '🔨', name: '장신구 숙련 · 저주 상쇄 25',  text: '그림자 무리의 기술을 엿보았다. 다뤄 본 장신구의 효과를 영구히 끌어올릴 수 있다' },
  { id: 'dodge2',  boss: 'lizard_hunter_boss',   icon: '🌀', name: '도약 2회 · 저주 상쇄 30',   text: '사냥꾼의 화살 사이를 빠져나가는 법을 익혔다. 도약을 2번 이어서 쓸 수 있다' },
  { id: 'slots12', boss: 'lizard_druid_boss',    icon: '🐍', name: '장신구 칸 12 · 카드 4장 · 저주 상쇄 35', text: '뱀의 영웅을 풀어 주었다. 되찾은 힘으로 장신구를 더 많이 다룬다' },
  { id: 'hero',    boss: 'lizard_hero',          icon: '⚔', img: 'assets/items/hero_spirit.png', name: '저주 상쇄 40 · 장신구 칸 20 · 장비 칸 4 · 용사의 기운', text: '용사가 실력을 인정했다. 남은 저주를 끊어 낼 힘이 생겼다. 용사의 기운으로 장신구 숙련을 더 쉽게 다룬다' },
  { id: 'bless2',  boss: 'wolf_berserker_boss',  icon: '✨', name: '축복 2개 · 저주 상쇄 45', text: '사슬을 끊은 광전사의 분노를 다루게 되었다. 한 판에 축복을 두 개 고를 수 있다' },
  { id: 'bloodcult', boss: 'wolf_blood_priestess', icon: '🩸', name: '혈교 장신구 · 저주 상쇄 50', text: '대사제의 피의 제단에서 교단의 비술을 엿보았다. 흡혈·사교 장신구가 나온다' },   // 45·60층 해금은 나중에 (번호 맞출 것)
  { id: 'bond',    boss: 'wolf_tangled_boss',    icon: '🪢', name: '결속 장신구 · 저주 상쇄 55', text: '엉긴 살점 속에서 두 힘을 잇는 매듭을 찾았다. 결속 장신구가 나온다' },
  { id: 'altar60', boss: 'wolf_crawler_boss',    icon: '🌙', name: '저주 상쇄 60', text: '달의 제단이 무너지고 교단의 저주가 걷혔다' },   // 박수무당 개 구출(DogRescue)은 따로   // 45·50층 해금은 나중에 (번호 맞출 것)
];

// 소모품 (판마다 사서 씀): 출발 준비 창 · 보스를 잡고 다음 구역으로 갈 때 상점
const CONSUMABLES = [
  { id: 'potion',   icon: '🧪', name: '회복 물약',   desc: '[H] HP 40% 회복',         price: 40,  max: 3, need: ['shop'] },
  { id: 'reroll',   icon: '🔄', name: '다시 뽑기',   desc: '카드 새로 뽑기 3회 · 보스 처치 시 충전', price: 120, max: 1, need: ['shop', 'acc'], startOnly: true },
  { id: 'focus',    icon: '🎯', name: '집중의 부적', desc: '주력 세트 카드 +20%', price: 50,  max: 3, need: ['shop', 'acc'], startOnly: true },   // 세트 집중: 1개 20% · 2개 40% · 3개 60%
  { id: 'revive',   icon: '✚', name: '부활 깃털',   desc: '사망 시 HP 50%로 부활',  price: 200, max: 1, need: ['gold'] },
  { id: 'startAcc', icon: '🎁', name: '시작 장신구', desc: '1층 시작 시 장신구 1개',  price: 80,  max: 1, need: ['gold', 'acc'], startOnly: true },
];

// 축복 뽑기 (출발 준비 창, 한 판에 하나): 뽑을 때마다 골드, 다시 뽑을수록 비쌈
// 보스 장비: 장착 칸(판 밖에서도 유지) · 보관함 8칸, 사용 횟수 = 장착한 채 출발할 때 1씩 (0이면 부서짐)
const GEAR_USES = { epic: 5, sig: 3 };
const GEAR_BOX = 8;
const BLESS_COST = n => 60 + 30 * n;   // 축복 칸마다 따로 셈 (45층 해금 뒤 칸 BLESS_SLOTS2개)
const BLESS_SLOTS2 = 2;
const BLESSINGS = [
  { id: 'fire',  icon: '🔥', name: '화기의 축복',   desc: '화기 속성 +25',     apply: p => { p.fireAtk = (p.fireAtk || 0) + 25; } },
  { id: 'ice',   icon: '❄', name: '냉기의 축복',   desc: '냉기 속성 +25',     apply: p => { p.iceAtk = (p.iceAtk || 0) + 25; } },
  { id: 'volt',  icon: '⚡', name: '뇌기의 축복',   desc: '뇌기 속성 +25',     apply: p => { p.voltAtk = (p.voltAtk || 0) + 25; } },
  { id: 'giant', icon: '♥', name: '거인의 축복',   desc: '최대 HP +15%',      apply: p => { p.maxHp = Math.round(p.maxHp * 1.15); p.hp = p.maxHp; } },
  { id: 'might', icon: '⚔', name: '전사의 축복',   desc: '공격력 +10%',       apply: p => { p.atk *= 1.1; } },
  { id: 'iron',  icon: '🛡', name: '수호의 축복',   desc: '방어력 +15%',       apply: p => { p.def *= 1.15; } },
  { id: 'wind',  icon: '👟', name: '바람의 축복',   desc: '이동 속도 +10%',    apply: p => { p.spd *= 1.1; } },
  { id: 'luck',  icon: '✦', name: '행운의 축복',   desc: '치명타 +6%',        apply: p => { p.crit += 0.06; } },
  { id: 'learn', icon: '📖', name: '배움의 축복',   desc: '경험치 +20%',       apply: p => { p.expUp = (p.expUp || 0) + 0.2; } },
  { id: 'loot',  icon: '💎', name: '보물의 축복',   desc: '보스 장비 드랍 확률 2배', apply: p => { p.dropMul = 2; } },
];

// 장신구 숙련 (골드, 2026-12-09 개편): 한 번이라도 얻어 본 장신구면 가능. 숙련 1~3 = 그 장신구 고유 효과 +15%/+30%/+45% (레벨 배율에 곱연산)
//  + 숙련한 장신구 중 1개를 출발 준비 창에서 골라 Lv1로 들고 시작
const MASTERY_FX = 0.15, MASTERY_MAX = 4;   // 1단계 = 들고 출발(0%), 2~4단계 = +15/30/45% (단계마다 그 장신구 최대 레벨 1번 더 찍어야 열림)
const MASTERY_COST = { common: 100, rare: 600, epic: 2000, sig: 6000 };   // 2026-12-09 사용자: 숙련한 장신구를 들고 시작하므로 등급에 따라 아주 비싸게 (× 단계)

const START_FLOORS = [{ n: 1, lv: 1 }, { n: 6, lv: 6 }, { n: 11, lv: 9 }, { n: 16, lv: 11 }];   // 출발 층과 그때 레벨 (오토 시뮬 평균)

const MODES = [
  { id: 'manual', name: '수동' },
  { id: 'def', name: '오토' },   // 2026-12-08: 오토·방어/회피 → 오토 하나 (막기·구르기는 위협마다 랜덤)
];

// ============================================================
// 장신구 — 레벨업마다 3개 중 1개 선택. 같은 속성을 모으면 콤보 발동
// stat: atk/def/hp(최대HP)/crit/atkSpd(배율)/spd(배율)/skillDmg/cdRed/lifesteal/regen(초당 최대HP 비율)
// ============================================================
const ELEMENTS = {
  earth:  { name: '대지', color: '#c9a25a', icon: '⛰',
    tiers: [ { n: 2, desc: '모든 피해 +10%' },
             { n: 4, desc: '평타에 대지 속성: 15% 확률로 0.7초 기절' },
             { n: 6, desc: '7초마다 적 주변에 땅기둥이 솟았다 폭발 (ATK 120% + 기절)' } ] },
  // 화염: 콤보는 묶음(FIRE_LINES)별. 묶음 없는 공용 화염템(불사조 깃털)만 여기로 → 콤보 없음
  fire:   { name: '화기', color: '#ff7a3d', icon: '🔥', tiers: [], allFire: true },   // 불사조 깃털: 모든 화염 세트 +1
  // 냉기: 세트(ICE_LINES)별. 세트 없는 공용 냉기템(혹한의 뿔피리)만 여기로 → 모든 냉기 세트 +1
  ice:    { name: '냉기', color: '#8fdcff', icon: '❄', tiers: [], allIce: true },
  volt:   { name: '뇌기', color: '#b49cff', icon: '⚡', tiers: [], allVolt: true },   // 뇌신의 북: 모든 뇌기 세트 +1
  craft:  { name: '기예', color: '#a9c4d6', icon: '⚔', tiers: [] },
  bond:   { name: '결속', color: '#d8464a', icon: '🪢', tiers: [] },
  blood:  { name: '혈교', color: '#b01e2e', icon: '🩸', tiers: [] },   // 2026-12-20 흡혈·사교 (vamp.js · cultset.js), 속성치 없음   // 2026-12-20 결속 장신구 (세트 2개, bond.js)   // 2026-12-17 속성이 아닌 분류: 세트(CRAFT_LINES) 무구 (나중에 암살·강격)
  frost:  { name: '냉기(옛)', color: '#8fd8ff', icon: '❄',
    tiers: [ { n: 2, desc: '받는 피해 -10%' },
             { n: 4, desc: '평타에 냉기 속성: 2초간 30% 둔화' },
             { n: 6, desc: '8초마다 주변 2.2칸 얼음 폭발 (ATK 80% + 1초 빙결)' } ] },
  thunder:{ name: '번개', color: '#ffe14d', icon: '⚡',
    tiers: [ { n: 2, desc: '공격 속도 +12%' },
             { n: 4, desc: '평타 25% 확률로 연쇄 번개 (주변 2명, ATK 50%)' },
             { n: 6, desc: '스킬 사용 시 적 3명에게 낙뢰 (ATK 120%)' } ] },
  nature: { name: '자연', color: '#7ad67a', icon: '🌿',
    tiers: [ { n: 2, desc: '최대 HP +12%' },
             { n: 4, desc: '초당 최대 HP 1% 재생' },
             { n: 6, desc: '적 처치 시 HP 6% 회복 + 피해의 5% 흡혈' } ] },
};
const ACCESSORIES = [
  { id: 'rock_ring',    el: 'earth',   name: '바위 반지',     stat: { def: 3 } },
  { id: 'clay_charm',   el: 'earth',   name: '흙 부적',       stat: { hp: 25 } },
  { id: 'stone_band',   el: 'earth',   name: '돌주먹 팔찌',   stat: { atk: 2 } },
  // ---- 화염 (2026-12-16 개편): ① 불꽃 칼날 ② 점화·폭발 ③ 용암 장판 — 장신구 하나로도 작동(원천·입구), 세트는 증폭
  //      세트마다 일반 4 · 레어 3~5 · 영웅 1 + 시그니처 1(자기 세트 +2). 레어도별 등장 가중치는 RARITY
  // ① 불꽃 칼날: 화상을 걸고 화기 피해를 보조
  { id: 'flame_sheath', el: 'fire', line: 'blade', rarity: 'common', name: '불꽃 검집',     stat: { atk: 2 },  fx: 'sheath',
    desc: '평타 3번째마다 불꽃 베기: 대상과 그 앞 1칸 적에게 ATK 40% 화기 + 화상 2중첩' },
  { id: 'flame_edge',   el: 'fire', line: 'blade', rarity: 'common', name: '화염 날',       stat: { crit: 0.04 }, fx: 'edge',
    desc: '적중 시 화기 추가타 ATK 25% (0.3초마다 한 번)' },
  { id: 'heat_charm',   el: 'fire', line: 'blade', rarity: 'common', name: '열기 부적',     stat: { atk: 1, fireAtk: 30 },
    desc: '화기 속성 +30 (화기 속성 1당 모든 화기 피해 +1%: 화상·점화·용암·태양검 포함)' },
  { id: 'scorch_grip',  el: 'fire', line: 'blade', rarity: 'common', name: '그을린 손잡이', stat: { atk: 1 },  fx: 'scorchCrit',
    desc: '화상 상태의 적에게 치명타 확률 +12%, 치명타 시 화상 2중첩' },
  { id: 'ember_spray',  el: 'fire', line: 'blade', rarity: 'rare',   name: '불씨 흩뿌리개', stat: { atk: 2 },  fx: 'emberSplash',
    desc: '적중 시 30% 확률로 주변 2칸 다른 적에게 화상 2중첩 전이. 화상 상태의 적 처치 시 주변 2칸 적 1명에게 화상 2중첩 (확정)' },
  { id: 'blaze_will',   el: 'fire', line: 'blade', rarity: 'rare',   name: '타오르는 의지', stat: { hp: 20 },  fx: 'blazeBuff',
    desc: '주변 3칸 화상 상태의 적 1명당 공격 속도 +6%, 이동 속도 +2% (최대 5명, 보스는 3명으로 셈)' },
  { id: 'ash_mail',     el: 'fire', line: 'blade', rarity: 'rare',   name: '재의 갑주',     stat: { def: 4 },  fx: 'ashMail',
    desc: '내가 준 화상 피해의 10%만큼 보호막 (최대 HP 15%까지), 화상 상태의 적 처치 시 보호막 +최대 HP 3%. 마지막으로 쌓인 뒤 5초가 지나면 초당 최대 HP 3%씩 줄어듦. 보호막은 HP보다 먼저 피해를 받음' },
  { id: 'heated_blade', el: 'fire', line: 'blade', rarity: 'rare',   name: '달아오른 칼날', stat: { atk: 2 },  fx: 'heatBlade',
    desc: '같은 적을 연속으로 때릴 때마다 그 적에게 주는 모든 화기 피해(화상 포함) +5% 중첩, 최대 6중첩. 다른 적을 때리면 초기화' },
  { id: 'hell_brand',   el: 'fire', line: 'blade', rarity: 'epic',   name: '업화의 낙인',   stat: { atk: 3 },  fx: 'brand',
    desc: '스킬 적중 시 대상에게 5초 낙인: 화기 저항 -30 (받는 화기 피해 +30%), 화상 최대 중첩 +5' },
  { id: 'sun_sword',    el: 'fire', line: 'blade', rarity: 'sig',    name: '태양검',        stat: { atk: 3 },  fx: 'sunSword', sig: true,
    desc: '불꽃 칼날 세트 +2. 공격(평타·스킬 사용) 5회마다 지금 공격하는 적의 머리 위에 태양검이 내리꽂힘: 대상 ATK 170% 화기 + 주변 1.5칸 70% + 화상 2중첩' },
  // ② 점화·폭발: 화상을 쌓고 터뜨림
  { id: 'ignite_stone', el: 'fire', line: 'ignite', rarity: 'common', name: '점화석',       stat: { crit: 0.04 }, fx: 'ignite',
    desc: '점화 가능 + 적중 시 화상 1중첩 (점화: 화상 3중첩 이상인 적 공격 시 중첩을 모두 소모해 주변 1.5칸에 중첩당 ATK 40%)' },
  { id: 'flame_band',   el: 'fire', line: 'ignite', rarity: 'common', name: '화염 팔찌',    stat: { skillDmg: 0.08 }, fx: 'flameSkill',
    desc: '스킬 적중 시 화상 2중첩 추가' },
  { id: 'coal_heart',   el: 'fire', line: 'ignite', rarity: 'common', name: '숯불 심장',    stat: { def: 3 },  fx: 'coal',
    desc: '주변 2칸 화상 상태의 적 1명당 방어 +8 (최대 5명 = +40)' },
  { id: 'powder_pouch', el: 'fire', line: 'ignite', rarity: 'common', name: '화약 주머니',  stat: { hp: 20 },  fx: 'powder',
    desc: '점화 조건 -1중첩 (3 → 2), 점화 폭발 범위 +0.6칸' },
  { id: 'chain_fuse',   el: 'fire', line: 'ignite', rarity: 'rare',   name: '연쇄 신관',    stat: { atk: 2 },  fx: 'fuse',
    desc: '점화 폭발에 적중한 적에게 화상 3중첩 전이' },
  { id: 'pyre_neck',    el: 'fire', line: 'ignite', rarity: 'rare',   name: '장작 목걸이',  stat: { hp: 25 },  fx: 'spread',
    desc: '화상 상태의 적 처치 시 남은 중첩의 절반(최소 2)을 주변 2칸 적에게 전이' },
  { id: 'overheat_core', el: 'fire', line: 'ignite', rarity: 'rare',  name: '과열 코어',    stat: { atk: 2 },  fx: 'overheat',
    desc: '화상 최대 중첩 10 → 15, 화상 피해 +25%' },
  { id: 'flame_cycle',  el: 'fire', line: 'ignite', rarity: 'epic',   name: '불꽃 순환',    stat: { cdRed: 0.05 }, fx: 'recycle',
    desc: '점화 시 Q·E 쿨타임 1초 감소 + HP 1% 회복 (1초마다 1회)' },
  { id: 'crimson_chain', el: 'fire', line: 'ignite', rarity: 'sig',   name: '홍염 연쇄',    stat: { atk: 2 },  fx: 'chain', sig: true,
    desc: '점화·폭발 세트 +2. 점화 폭발에 적중한 적도 연쇄 점화 (최대 3회, 매회 85% 위력, 대상의 화상 중첩도 합산). 점화 8세트의 연쇄와 합산' },
  // ③ 용암 장판: 땅을 태움
  { id: 'lava_boots',   el: 'fire', line: 'lava', rarity: 'common', name: '용암 장화',     stat: { spd: 0.06 }, fx: 'lavaTrail',
    desc: '회피(Space) 경로에 2.5초간 용암 (순간이동은 출발·도착 지점). 용암 위 적은 0.5초마다 화상 1중첩' },
  { id: 'magma_gaunt',  el: 'fire', line: 'lava', rarity: 'common', name: '마그마 건틀릿', stat: { def: 3 },  fx: 'magmaSkill',
    desc: '스킬 사용 시 대상 위치에 용암 (반경 0.8칸, 3초)' },
  { id: 'lava_flask',   el: 'fire', line: 'lava', rarity: 'common', name: '용암 플라스크', stat: { atk: 2 },  fx: 'lavaBig',
    desc: '8초마다 가장 가까운 적 위치에 용암 투척 (반경 0.8칸, 3초) + 모든 용암 지속 +1초' },
  { id: 'boiling_blood', el: 'fire', line: 'lava', rarity: 'common', name: '끓는 피',     stat: { hp: 20 },  fx: 'lavaSlow',
    desc: '용암 위의 적은 이동 속도 35% 감소 + 받는 피해 +10%' },
  { id: 'lava_core',    el: 'fire', line: 'lava', rarity: 'rare',   name: '용암 심장석',   stat: { hp: 25 },  fx: 'lavaStand',
    desc: '용암 위에서 방어 +25, 주는 피해 +20%. 용암에 들어설 때 주변 1.5칸 화기 파동 ATK 50% (3초마다)' },
  { id: 'crater',       el: 'fire', line: 'lava', rarity: 'rare',   name: '분화구',        stat: { atk: 2 },  fx: 'killPool',
    desc: '화상 상태의 적 처치 시 그 자리에 용암 (반경 0.8칸, 3초)' },
  { id: 'magma_armor',  el: 'fire', line: 'lava', rarity: 'rare',   name: '마그마 갑옷',   stat: { def: 4 },  fx: 'lavaHeal',
    desc: '용암 위에서 초당 최대 HP 1.5% 재생' },
  { id: 'lava_wave',    el: 'fire', line: 'lava', rarity: 'epic',   name: '용암 파도',     stat: { atk: 3 },  fx: 'lavaPop',
    desc: '용암 소멸 시 폭발: 주변에 ATK 60% 화기 피해 (적마다 0.3초마다 1회)' },
  { id: 'volcano',      el: 'fire', line: 'lava', rarity: 'sig',    name: '화산의 핵',     stat: { hp: 20 },  fx: 'volcano', sig: true,
    desc: '용암 장판 세트 +2. 용암 2개 이상 겹친 지점 또는 내 발밑에 용암이 생길 때 화산 분출: 용암탄 8발 (발당 ATK 120% 화기 + 작은 용암, 쿨타임 6초 공유)' },
  // 화염 공용 (모든 화염 세트 +1)
  { id: 'phoenix_feather', el: 'fire', rarity: 'sig', name: '불사조 깃털', stat: {}, fx: 'phoenix', allFire: true,
    desc: '모든 화염 세트 +1. 사망 시 1회 HP 40%로 부활 + 주변 3칸 화기 폭발 (ATK 200% + 화상 5중첩)' },
  // ---- 냉기 (2026-12-16 개편): ① 절대영도(제압) ② 서리 군주(머릿수) ③ 빙정 갑주(반사). 공통 상태 = 한기 (CHILL)
  // ① 절대영도: 한기를 쌓아 느리게 → 얼리고 → 깨뜨림
  { id: 'frost_ring',   el: 'ice', line: 'zero', rarity: 'common', name: '서리 반지',     stat: { def: 3 }, fx: 'frostEdge',
    desc: '적중 시 한기 1중첩, 한기 상태의 적에게 적중 시 냉기 추가타 ATK 10%' },
  { id: 'ice_crystal',  el: 'ice', line: 'zero', rarity: 'common', name: '얼음 결정',     stat: { atk: 1, iceAtk: 30 },
    desc: '냉기 속성 +30 (냉기 속성 1당 내 냉기 피해 +1%: 깨짐·반사·뿔피리 포함, 망자 피해는 제외)' },
  { id: 'chill_charm',  el: 'ice', line: 'zero', rarity: 'common', name: '한기 부적',     stat: { hp: 20 }, fx: 'chillBasic',
    desc: '2초마다 주변 2칸 적에게 한기 1중첩. 한기 오라가 있으면 오라 범위 +0.5칸' },
  { id: 'freeze_stone', el: 'ice', line: 'zero', rarity: 'common', name: '빙결석',        stat: { crit: 0.04 }, fx: 'freezeStone',
    desc: '깨짐 가능 + 적중 시 한기 1중첩 (깨짐: 한기가 최대로 쌓인 적은 0.5초 빙결 후 깨지며 주변 1.5칸 ATK 60% 냉기 + 한기 3중첩)' },
  { id: 'icicle_pouch', el: 'ice', line: 'zero', rarity: 'rare',   name: '고드름 주머니', stat: { skillDmg: 0.08 }, fx: 'icicle',
    desc: '스킬 사용 시 주변 적에게 고드름 3발 (각 ATK 20% 냉기 + 한기 1중첩)' },
  { id: 'frost_mist',   el: 'ice', line: 'zero', rarity: 'rare',   name: '서리 안개',     stat: { atk: 2 }, fx: 'frostMist',
    desc: '한기 5중첩 이상인 적 주변 2칸의 다른 적에게 1초마다 한기 1중첩 전이' },
  { id: 'ice_mail',     el: 'ice', line: 'zero', rarity: 'rare',   name: '서리 흉갑',     stat: { def: 4 }, fx: 'iceMail',
    desc: '피격 시 공격한 적에게 한기 3중첩 (0.5초마다 한 번). 주변 3칸에 한기 상태의 적이 있으면 방어 +30' },
  { id: 'winter_king_ring', el: 'ice', line: 'zero', rarity: 'epic', name: '겨울 왕의 반지', stat: { atk: 3 }, fx: 'winterRing',
    desc: '깨짐에 맞은 적 중 한기가 최대인 적도 바로 연쇄로 깨짐 (깨짐 한 번에 연쇄 최대 3회)' },
  { id: 'absolute_zero', el: 'ice', line: 'zero', rarity: 'sig',   name: '절대영도',      stat: { atk: 3 }, fx: 'absZero', sig: true,
    desc: '절대영도 세트 +2. 한기가 쌓여 있는 동안 받은 피해의 40%를 저장했다가 깨질 때 추가로 폭발 (저장량 상한 없음), 깨짐 범위 +1칸, 깨짐이 주는 주변 한기 3 → 5중첩' },
  // ② 서리 군주: 망자 (다음 층에도 따라옴). 망자 최대: 기본 1 · 2세트 2 · 4세트 3 (+얼음 군단기·서리 왕관)
  { id: 'frost_tomb',   el: 'ice', line: 'lord', rarity: 'common', name: '서리 묘비',     stat: { hp: 25 }, fx: 'tomb',
    desc: '15초마다 얼음 해골 1기 소환 + 망자 HP +30% (HP 보너스는 레벨·숙련으로 최대 +45%까지 완만하게)' },
  { id: 'cold_crystal', el: 'ice', line: 'lord', rarity: 'common', name: '혼불 결정',     stat: { atk: 2 }, fx: 'coldCrystal',
    desc: '망자 공격이 한기 1중첩 + 망자 피해 +15%' },
  { id: 'dead_chain',   el: 'ice', line: 'lord', rarity: 'common', name: '망자의 사슬',   stat: { atk: 2 }, fx: 'deadChain',
    desc: '망자 공격력 +30%' },
  { id: 'cold_soul',    el: 'ice', line: 'lord', rarity: 'common', name: '차가운 영혼',   stat: { cdRed: 0.05 }, fx: 'coldSoul',
    desc: '한기 상태의 적 처치 시 20% 확률로 망자로 일으킴. 서리 군주 2세트가 있으면 얼음 해골 소환 간격 -5초' },
  { id: 'ice_banner',   el: 'ice', line: 'lord', rarity: 'rare',   name: '얼음 군단기',   stat: { hp: 25 }, fx: 'iceBanner',
    desc: '망자 최대 수 +1' },
  { id: 'soul_harvest', el: 'ice', line: 'lord', rarity: 'rare',   name: '영혼 수확',     stat: { def: 3 }, fx: 'soulHarvest',
    desc: '망자가 적 처치 시 그 망자 HP 20% 회복 + 내 HP 2% 회복' },
  { id: 'frost_grip',   el: 'ice', line: 'lord', rarity: 'rare',   name: '서리 손아귀',   stat: { skillDmg: 0.08 }, fx: 'frostGrip',
    desc: '스킬 사용 시 가까운 쓰러진 적 자리(5칸 안)에서 망자가 바로 일어남 (3초마다 한 번, 망자 칸이 남아 있을 때)' },
  { id: 'winter_scepter', el: 'ice', line: 'lord', rarity: 'epic', name: '겨울 군주의 홀', stat: { atk: 3 }, fx: 'scepter',
    desc: '망자 이동·공격 속도 +30%, 망자 주변 1.5칸 적에게 1초마다 한기 1중첩' },
  { id: 'frost_crown',  el: 'ice', line: 'lord', rarity: 'sig',    name: '망자의 서리 왕관', stat: { hp: 30 }, fx: 'frostCrown', sig: true,
    desc: '서리 군주 세트 +2. 망자 최대 수 +2, 쓰러진 망자가 10초 뒤 다시 일어남 (망자마다 한 번). 20초마다 서리 기사 소환 (보통 망자의 HP·공격력 2배, 최대 1기, 망자 수에 안 셈)' },
  // ③ 빙정 갑주 (방어형 → 반사형): 결정 최대 기본 1 · 2세트 2 · 6세트 3, 1개 = 최대 HP 7%, 재생 5초. 결정이 공격을 막을 때마다 공격한 적에게 ATK 60% 냉기 반사
  { id: 'frost_gem',    el: 'ice', line: 'crystal', rarity: 'common', name: '서리 결정석', stat: { def: 3 }, fx: 'frostGem',
    desc: '10초마다 얼음 결정 1개 생성 + 반사가 치명타로 터질 수 있음 (치명 확률·치명 피해 적용)' },
  { id: 'quick_freeze', el: 'ice', line: 'crystal', rarity: 'common', name: '빠른 결빙',   stat: { spd: 0.06 }, fx: 'quickFreeze',
    desc: '회피 시 얼음 결정 1개 생성 (10초마다) + 결정 재생 간격 -1초 (항상 -1초)' },
  { id: 'thick_ice',    el: 'ice', line: 'crystal', rarity: 'common', name: '두꺼운 얼음', stat: { hp: 25 }, fx: 'thickIce',
    desc: '피격 후 1초 안에 공격하면 그 적에게 ATK 100% 냉기 반격, 그 피격을 결정이 막았다면 2배 (적마다 1초에 1회)' },
  { id: 'cold_breath',  el: 'ice', line: 'crystal', rarity: 'common', name: '차가운 숨결', stat: { atk: 2 }, fx: 'coldBreath',
    desc: '반사 피해 +20%' },
  { id: 'crystal_absorb', el: 'ice', line: 'crystal', rarity: 'rare', name: '결정 흡수',  stat: { hp: 25 }, fx: 'crystAbsorb',
    desc: '얼음 결정이 깨지면 다음 공격 2회에 냉기 ATK 50% 추가' },
  { id: 'sharp_crystal', el: 'ice', line: 'crystal', rarity: 'rare',  name: '날카로운 결정', stat: { atk: 2 }, fx: 'sharpCryst',
    desc: '반사 피해가 공격한 적 주변 1.5칸의 다른 적에게도 절반' },
  { id: 'firm_frost',   el: 'ice', line: 'crystal', rarity: 'rare',   name: '굳건한 서리', stat: { def: 4 }, fx: 'firmFrost',
    desc: '얼음 결정 2개 이상이면 반사에 한기 2중첩 + 반사 피해 +25%' },
  { id: 'eternal_winter', el: 'ice', line: 'crystal', rarity: 'epic', name: '영원한 겨울', stat: { hp: 30 }, fx: 'eternalWinter',
    desc: '얼음 결정이 가득일 때 반사 1.5배, 결정이 생길 때 주변 2칸 적에게 한기 1중첩' },
  { id: 'ice_prison',   el: 'ice', line: 'crystal', rarity: 'sig',    name: '얼음 감옥',   stat: { def: 4 }, fx: 'icePrison', sig: true,
    desc: '빙정 갑주 세트 +2. 얼음 결정이 모두 깨지면 2초 동안 얼음 감옥 (방어 +100, 받은 피해 절반만큼 냉기 반사) → 풀릴 때 주변 3칸 ATK 150% 냉기 + 한기 5중첩 (20초마다 한 번)' },
  // 냉기 공용 (모든 냉기 세트 +1)
  { id: 'frost_horn',   el: 'ice', rarity: 'sig', name: '혹한의 뿔피리', stat: {}, fx: 'frostHorn', allIce: true,
    desc: '모든 냉기 세트 +1. [F] 한파 (쿨 35초, 적 처치마다 쿨 -1초): 맵의 모든 적에게 ATK 150% 냉기 피해 + 한기 5중첩' },
  // ---- 뇌기 (2026-12-16 개편): ① 과부하 ② 연쇄 번개 ③ 질풍. 스킬 사용 기준 (VOLT). 회피 쿨·충전·무적은 질풍 세트에만
  { id: 'volt_ring',       el: 'volt', line: 'over', rarity: 'common', name: '전기 반지',   stat: { crit: 0.04 }, fx: 'voltEdge', desc: '스킬 적중 시 뇌기 추가타 ATK 40% (스킬 한 번에 적마다 1번)' },
  { id: 'thunder_crystal', el: 'volt', line: 'over', rarity: 'common', name: '뇌기 결정',   stat: { atk: 1, voltAtk: 30 }, desc: '뇌기 속성 +30 (뇌기 속성 1당 뇌기 피해 +1%)' },
  { id: 'capacitor',       el: 'volt', line: 'over', rarity: 'common', name: '축전기',      stat: { hp: 20 }, fx: 'capacitor', desc: '과부하 가능: 15초마다 과부하 3초 (세트 없이도 작동, 효과는 과부하 2세트와 같음). 과부하 2세트가 있으면 과부하 간격 -2초' },
  { id: 'insul_glove',     el: 'volt', line: 'over', rarity: 'common', name: '절연 장갑',   stat: { def: 3 }, fx: 'insulGlove', desc: '과부하가 아닐 때 스킬 적중 시 뇌기 ATK 30% (스킬 한 번에 적마다 1번). 과부하 지속 +2초' },
  { id: 'hv_coil',         el: 'volt', line: 'over', rarity: 'rare',   name: '고전압 코일', stat: { atk: 2 }, fx: 'hvCoil', desc: '과부하 중 치명타가 터지면 낙뢰 1발 추가' },
  { id: 'short_circuit',   el: 'volt', line: 'over', rarity: 'rare',   name: '누전',        stat: { atkSpd: 0.06 }, fx: 'shortCircuit', desc: '과부하 중 스킬 사용 시 주변 3칸 적 3명에게 스파크 (ATK 50% 뇌기)' },
  { id: 'static_cloak',    el: 'volt', line: 'over', rarity: 'rare',   name: '정전기 망토', stat: { def: 4 }, fx: 'staticCloak', desc: '피격 시 다음 과부하까지 -0.5초, 공격한 적에게 뇌기 반격 ATK 50% (0.5초마다)' },
  { id: 'rampage_circuit', el: 'volt', line: 'over', rarity: 'epic',   name: '폭주 회로',   stat: { atk: 3 }, fx: 'rampage', desc: '과부하 낙뢰가 맞은 적에서 연쇄 번개를 일으킴 (연쇄 번개 2세트와 같은 규칙)' },
  { id: 'thunder_heart',   el: 'volt', line: 'over', rarity: 'sig',    name: '뇌신의 심장', stat: { atk: 3 }, fx: 'thunderHeart', sig: true, desc: '과부하 세트 +2. 과부하 중 스킬 사용 시 30% 확률로 그 스킬 쿨타임 즉시 초기화' },
  { id: 'copper_neck',     el: 'volt', line: 'chain', rarity: 'common', name: '구리 목걸이', stat: { hp: 20 }, fx: 'copperNeck', desc: '스킬 첫 적중에 작은 연쇄 번개 (ATK 50%, 2번 튐). 연쇄 번개 2세트가 있으면 튀는 횟수 +1' },
  { id: 'conductor_ring',  el: 'volt', line: 'chain', rarity: 'common', name: '도체 반지',   stat: { def: 3 }, fx: 'conductor', desc: '스킬 3번마다 큰 연쇄 번개 (ATK 100%, 4번 튐). 연쇄 번개 2세트가 있으면 튀는 거리 +1칸' },
  { id: 'thunder_charm',   el: 'volt', line: 'chain', rarity: 'common', name: '뇌기 부적',   stat: { atk: 1, voltAtk: 20 }, desc: '뇌기 속성 +20' },
  { id: 'lightning_rod',   el: 'volt', line: 'chain', rarity: 'common', name: '피뢰침',      stat: { atk: 2 }, fx: 'lightningRod', desc: '보스에게 주는 뇌기 피해 +15%, 연쇄 번개가 보스에게 먼저 튐' },
  { id: 'fork_bolt',       el: 'volt', line: 'chain', rarity: 'rare',   name: '분기 번개',   stat: { atk: 2 }, fx: 'forkBolt', desc: '연쇄 번개가 두 갈래로 갈라져 튐 (두 번째 갈래는 절반 위력)' },
  { id: 'residual_current', el: 'volt', line: 'chain', rarity: 'rare',  name: '잔류 전류',   stat: { hp: 25 }, fx: 'residual', desc: '연쇄 번개에 맞은 적은 2초 동안 초당 ATK 10% 피해' },
  { id: 'discharge_band',  el: 'volt', line: 'chain', rarity: 'rare',   name: '방전 팔찌',   stat: { skillDmg: 0.08 }, fx: 'dischargeBand', desc: '연쇄 번개가 0.25초 뒤 한 번 더 발사 (절반 위력)' },
  { id: 'storm_core',      el: 'volt', line: 'chain', rarity: 'epic',   name: '폭풍의 핵',   stat: { atk: 3 }, fx: 'stormCore', desc: '연쇄 번개로 적을 처치하면 그 자리에서 새 연쇄 시작 (절반 위력, 연쇄 한 번에 1회)' },
  { id: 'thunder_chain',   el: 'volt', line: 'chain', rarity: 'sig',    name: '천둥의 사슬', stat: { atk: 3 }, fx: 'thunderChain', sig: true, desc: '연쇄 번개 세트 +2. 연쇄 번개가 튈 때마다 피해 감소 대신 +10%, 마지막 적에게 낙뢰 (ATK 120%)' },
  { id: 'bolt_boots',      el: 'volt', line: 'gale', rarity: 'common', name: '번개 장화',   stat: { spd: 0.08 }, fx: 'boltBoots', desc: '회피가 번개 돌진으로 바뀜 (질풍 세트 없이도) + 돌진 거리 +0.5칸' },
  { id: 'gale_feather',    el: 'volt', line: 'gale', rarity: 'common', name: '질풍 깃',     stat: { hp: 20 }, fx: 'galeFeather', desc: '번개 돌진이 지나간 길에 1.5초간 번개 흔적: 위에 있는 적에게 0.25초마다 ATK 20% 뇌기' },
  { id: 'static_shoes',    el: 'volt', line: 'gale', rarity: 'common', name: '정전기 신발', stat: { def: 3 }, fx: 'staticShoes', desc: '회피가 끝날 때 이동한 칸 1칸당 ATK 15%로 주변 1.5칸 뇌기 방전 (번개 돌진이면 돌진 거리 기준)' },
  { id: 'wind_cloak',      el: 'volt', line: 'gale', rarity: 'common', name: '바람 망토',   stat: { spd: 0.06 }, fx: 'windCloak', desc: '번개 돌진 후 1초간 방어 +30' },
  { id: 'bolt_afterimage', el: 'volt', line: 'gale', rarity: 'rare',   name: '번개 잔상',   stat: { atk: 2 }, fx: 'afterimage', desc: '돌진을 시작한 자리에 잔상이 남아 1초 뒤 폭발 (주변 1.2칸 ATK 80% 뇌기)' },
  { id: 'counter_bolt',    el: 'volt', line: 'gale', rarity: 'rare',   name: '역습의 뇌전', stat: { crit: 0.04 }, fx: 'counterBolt', desc: '돌진 직후 1.5초 안의 첫 평타에 뇌기 추가타 ATK 200%' },
  { id: 'sprint_instinct', el: 'volt', line: 'gale', rarity: 'rare',   name: '질주 본능',   stat: { spd: 0.06 }, fx: 'sprint', desc: '이동 중 공격 속도 +15%, 3칸 이동마다 다음 평타에 뇌기 ATK 40%' },
  { id: 'thunder_breach',  el: 'volt', line: 'gale', rarity: 'epic',   name: '천둥 돌파',   stat: { def: 4 }, fx: 'breach', desc: '번개 돌진 거리 +1.5칸, 돌진에 맞은 적 0.5초 기절 (보스 절반)' },
  { id: 'bolt_step',       el: 'volt', line: 'gale', rarity: 'sig',    name: '번개 걸음',   stat: { spd: 0.06 }, fx: 'boltStep', sig: true, desc: '질풍 세트 +2. 돌진에 맞은 적에게 낙뢰 3연속 (각 ATK 80% 뇌기, 0.15초 간격), 낙뢰에 맞은 적에서 근처 적에게 연쇄 1번' },
  { id: 'thunder_drum',    el: 'volt', rarity: 'sig', name: '뇌신의 북', stat: {}, fx: 'thunderDrum', allVolt: true,
    desc: '모든 뇌기 세트 +1. [G] 폭풍 (쿨 40초): 8초 동안 공격·이동 속도 +30%, 스킬 쿨타임 2배 빠르게, 과부하 유지' },
  // ----- 기예: 무구 (2026-12-17 개편 3, arms.js) — 무기 장신구 1개 = 떠도는 무기 1자루, 스킬급 한 방 + 고유 효과. 전부 영웅. 피해만 레벨·숙련 배율 -----
  { id: 'arms_sword',  el: 'craft', line: 'arms', rarity: 'epic', name: '떠도는 장검', stat: { atk: 3 },     fx: 'armsSword',  desc: '7초마다 5칸 안 가장 가까운 적 주변 무작위 방향에서 나타나, 대상을 중심으로 큰 반원(200°)을 그리며 벰: ATK 300% (물리). 맞은 적 출혈 4초 (초당 ATK 25% 물리, 중첩 없음·지속 갱신)' },
  { id: 'arms_spear',  el: 'craft', line: 'arms', rarity: 'epic', name: '떠도는 창',   stat: { crit: 0.06 }, fx: 'armsSpear',  desc: '8초마다 가장 가까운 적의 한쪽 바깥에서 나타나 관통 찌르기: ATK 380% (물리). 찔린 적 깊은 상처 5초: 내가 그 적을 직접 공격(평타·스킬 본 판정·무구 한 방)할 때마다 ATK 15% 추가 (물리, 적마다 0.3초에 1번)' },
  { id: 'arms_axe',    el: 'craft', line: 'arms', rarity: 'epic', name: '떠도는 도끼', stat: { hp: 30 },     fx: 'armsAxe',    desc: '9초마다 가장 가까운 적 주위를 한 바퀴 반 크게 회전: ATK 280% (물리). 맞은 적 3초 둔화 (이동 속도 -40%, 공격 속도 -30%, 보스 절반)' },
  { id: 'arms_hammer', el: 'craft', line: 'arms', rarity: 'epic', name: '떠도는 망치', stat: { def: 4 },     fx: 'armsHammer', desc: '10초마다 가장 가까운 적 위로 솟았다가 내려찍기: ATK 450% (물리) + 기절 1초 (보스는 0.3초 경직)' },
  // ----- 기예: 강격 (2026-12-17, strike.js) — 게이지 10이면 다음 공격이 강격 (물리 충격 + 기절) -----
  { id: 'strike_wrist',   el: 'craft', line: 'strike', rarity: 'common', name: '강철 손목대',   stat: { atk: 2 },     fx: 'strikeWrist',   desc: '강격 충격 피해 +20%' },
  { id: 'strike_weight',  el: 'craft', line: 'strike', rarity: 'common', name: '무게추',        stat: { hp: 20 },     fx: 'strikeWeight',  desc: '스킬 적중 시 강격 게이지 +1 추가 (스킬 한 번에 1번, 레벨·숙련으로 늘어남: 반올림해 정수)' },
  { id: 'strike_band',    el: 'craft', line: 'strike', rarity: 'common', name: '분노의 띠',     stat: { def: 3 },     fx: 'strikeBand',    desc: '피격 시 강격 게이지 +2 (0.5초마다 1번, 레벨·숙련으로 늘어남: 반올림해 정수)' },
  { id: 'strike_gong',    el: 'craft', line: 'strike', rarity: 'common', name: '뇌진탕 징',     stat: { crit: 0.04 }, fx: 'strikeGong',    desc: '강격 기절 +0.3초, 기절 중인 적에게 주는 강격 피해 +25%' },
  { id: 'strike_wedge',   el: 'craft', line: 'strike', rarity: 'rare',   name: '균열의 쐐기',   stat: { atk: 2 },     fx: 'strikeWedge',   desc: '강격이 터지면 공격 방향 직선 3칸으로 땅이 갈라짐: 지나간 적에게 ATK 80% (물리)' },
  { id: 'strike_crusher', el: 'craft', line: 'strike', rarity: 'rare',   name: '갑옷 파쇄기',   stat: { crit: 0.04 }, fx: 'strikeCrusher', desc: '강격에 맞은 적은 5초간 방어 -30 (중첩 없음, 갱신, 0 아래로는 안 내려감)' },
  { id: 'strike_boots',   el: 'craft', line: 'strike', rarity: 'rare',   name: '버팀 장화',     stat: { def: 4 },     fx: 'strikeBoots',   desc: '강격을 친 뒤 2초간 방어 +30' },
  { id: 'strike_heart',   el: 'craft', line: 'strike', rarity: 'epic',   name: '거인의 맥박',   stat: { atk: 3 },     fx: 'strikeHeart',   desc: '강격으로 적을 처치하면 강격 게이지 +5 즉시 충전 (강격 한 번에 1번)' },
  { id: 'strike_master',  el: 'craft', line: 'strike', rarity: 'sig',    name: '산을 쪼개는 자', stat: { atk: 3 },    fx: 'strikeMaster', sig: true, desc: '강격 세트 +2. 강격이 터질 때 30% 확률로 대강격: 충격 피해 2배 + 맞은 적 주변 1.5칸의 다른 적에게도 충격. 8세트 대지 진동이 있으면 진동 범위도 1.5배' },
  { id: 'glacier_neck', el: 'frost',   name: '빙하 목걸이',   stat: { hp: 25 } },
  { id: 'snow_ear',     el: 'frost',   name: '눈송이 귀걸이', stat: { cdRed: 0.06 } },
  { id: 'spark_ring',   el: 'thunder', name: '전기 반지',     stat: { atkSpd: 0.06 } },
  { id: 'bolt_neck',    el: 'thunder', name: '뇌전 목걸이',   stat: { crit: 0.04 } },
  { id: 'storm_anklet', el: 'thunder', name: '폭풍 발찌',     stat: { spd: 0.06 } },
  { id: 'sprout_ring',  el: 'nature',  name: '새싹 반지',     stat: { hp: 25 } },
  { id: 'moss_charm',   el: 'nature',  name: '이끼 부적',     stat: { regen: 0.004 } },
  { id: 'flower_neck',  el: 'nature',  name: '꽃 목걸이',     stat: { lifesteal: 0.03 } },
  // ----- 혈교 · 흡혈 (2026-12-20, vamp.js): cost = 대가 (붉은 글씨, 배율 없음). 50층 피의 대사제 처치 후 등장 (Story 'bloodcult')
  { id: 'blood_vein_needle',   el: 'blood', line: 'vamp', rarity: 'common', name: '혈관 바늘',    stat: { atk: 1 }, fx: 'vNeedle',   desc: '흡혈 10%', cost: '물약 회복 -50%' },
  { id: 'blood_oath',          el: 'blood', line: 'vamp', rarity: 'common', name: '피의 서약',    stat: { atk: 2 }, fx: 'vOath',     desc: '스킬 피해 +40%, 혈기 해방 피해 +30%', cost: '스킬을 쓸 때마다 최대 HP 4% 깎임 (HP 1 아래로는 안 내려감)' },
  { id: 'blood_fangs',         el: 'blood', line: 'vamp', rarity: 'rare',   name: '굶주린 송곳니', stat: {},        fx: 'vFangs',    desc: '공격력 +25%', cost: '받는 피해 +20%' },
  { id: 'blood_madness_band',  el: 'blood', line: 'vamp', rarity: 'rare',   name: '광기의 띠',    stat: { def: 2 }, fx: 'vMadness',  desc: '잃은 HP 비율만큼 공격 속도 최대 +50% · 혈기 차는 속도 최대 +50%', cost: '흡혈 외 회복 -40%' },
  { id: 'blood_brazier',       el: 'blood', line: 'vamp', rarity: 'rare',   name: '번제의 화로',  stat: { hp: 20 }, fx: 'vBrazier',  desc: '적 처치 시 HP 6% 회복 (이 회복도 혈기로 저장)', cost: '싸우는 중 1초마다 최대 HP 1% 감소 (세트 6단계 대가와 따로)' },
  { id: 'blood_moon_cloak',    el: 'blood', line: 'vamp', rarity: 'epic',   name: '달밤의 망토',  stat: {}, fx: 'vCloak', desc: '이동 +20%, 치명 +15%, 치명타 흡혈 2배', cost: '치명타가 아닌 직접 공격(평타·스킬·강격) 피해 -25%' },
  { id: 'blood_vein_contract', el: 'blood', line: 'vamp', rarity: 'epic',   name: '핏줄 계약서',  stat: { atk: 3 }, fx: 'vContract', desc: '레벨업 카드가 한 장 더 나옴', cost: '최대 HP -25%' },
  { id: 'blood_chalice',       el: 'blood', line: 'vamp', rarity: 'epic',   name: '피의 성배',    stat: {},        fx: 'vChalice',  desc: '흡혈 15%, 혈기 게이지 최대치 +20%', cost: '부활 깃털 사용 불가' },
  { id: 'blood_wolfgod_heart', el: 'blood', line: 'vamp', rarity: 'sig', sig: true, name: '늑대신의 심장', stat: {}, fx: 'vHeart',
    desc: '흡혈 세트 +2. HP가 0이 되는 순간 (쿨 150초) 8초 동안 죽지 않음 + 흡혈 효율 100%·흡혈 +100%. 끝나는 순간 모은 혈기를 전부 해방 (가장 가까운 적). 끝났을 때 HP가 바닥이면 그때 쓰러짐', cost: '최대 HP -15%' },
  // ----- 혈교 · 사교 (cultset.js): tag trans = 변신, summon = 소환. 세트 단계는 사교 전체 개수, 길은 변신·소환 개수 비교
  { id: 'cult_madness_pelt',    el: 'blood', line: 'cult', tag: 'trans', rarity: 'common', name: '광기의 털가죽', stat: { hp: 20 }, fx: 'cPelt',   desc: '의식 게이지가 30% 빨리 참' },
  { id: 'cult_fang_necklace',   el: 'blood', line: 'cult', tag: 'trans', rarity: 'common', name: '송곳니 목걸이', stat: { atk: 1 },  fx: 'cFang',   desc: '변신 중 공격 속도 +20%' },
  { id: 'cult_bloody_mask',     el: 'blood', line: 'cult', tag: 'trans', rarity: 'common', name: '피 묻은 가면',  stat: { def: 2 },  fx: 'cMask',   desc: '변신하는 순간 포효 (주변 2칸 밀어냄) + 흡수한 소환물 하나당 HP 5% 회복' },
  { id: 'cult_beast_claw',      el: 'blood', line: 'cult', tag: 'trans', rarity: 'rare',   name: '짐승의 발톱',   stat: { atk: 2 },  fx: 'cClaw',   desc: '변신 중 평타가 출혈 (3초, 0.5초마다 ATK 8%, 최대 5중첩)' },
  { id: 'cult_moon_tattoo',     el: 'blood', line: 'cult', tag: 'trans', rarity: 'rare',   name: '달빛 문신',     stat: {},          fx: 'cTattoo', desc: '변신 지속 +3초' },
  { id: 'cult_frenzy_chain',    el: 'blood', line: 'cult', tag: 'trans', rarity: 'rare',   name: '광폭의 사슬',   stat: { atk: 1 },  fx: 'cFrenzy', desc: '변신 중 적 처치 시 지속 +1초 (최대 +5초)' },
  { id: 'cult_torn_vestment',   el: 'blood', line: 'cult', tag: 'trans', rarity: 'epic',   name: '찢어진 신복',   stat: { def: 3 },  fx: 'cVest',   desc: '변신이 끝날 때 주변 2.5칸 폭발 (변신 중 준 피해의 20%) + 토해 낸 소환물 처음 3초 피해 +50%' },
  { id: 'cult_wolfgod_tooth',   el: 'blood', line: 'cult', tag: 'trans', rarity: 'epic',   name: '늑대신의 이빨', stat: { atk: 2 },  fx: 'cTooth',  desc: '변신 중 형태 기술(Q·E) 쿨이 2배 빨리 돎' },
  { id: 'cult_crescent_staff',  el: 'blood', line: 'cult', tag: 'trans', rarity: 'sig', sig: true, name: '교주의 반달 지팡이', stat: { atk: 3 }, fx: 'cStaff', desc: '사교 세트 +2 (변신 +1로 셈). 변신 형태가 한 단계 위로 (8단계는 강화 교주: 사슬 주술 원 5개 · 달빛 낙인 3개)' },
  { id: 'cult_zealot_horn',     el: 'blood', line: 'cult', tag: 'summon', rarity: 'common', name: '광신도의 호각',   stat: {}, fx: 'sZealot',  desc: '늑대인간 광신도 1 소환 (HP 25% · 공격 30%, 재소환 8초). 흡수될 때 다음 의식 게이지가 20% 찬 채로 시작' },
  { id: 'cult_splitjaw_leash',  el: 'blood', line: 'cult', tag: 'summon', rarity: 'common', name: '갈라진 늑대 목줄', stat: {}, fx: 'sSplit',   desc: '갈라진 늑대 2 소환 (HP 12% · 공격 20%, 재소환 10초). 6초마다 둘이 동시에 덮침' },
  { id: 'cult_cocoon_seed',     el: 'blood', line: 'cult', tag: 'summon', rarity: 'common', name: '살점 고치 씨앗',   stat: {}, fx: 'sCocoon',  desc: '20초마다 적 근처에 살점 고치 → 8초 뒤 부화, 괴생명체가 10초 싸움 (HP 40% · 공격 50%, 최대 수에 안 셈)' },
  { id: 'cult_chain_hook',      el: 'blood', line: 'cult', tag: 'summon', rarity: 'rare',   name: '사슬꾼의 갈고리', stat: {}, fx: 'sHook',    desc: '살점 사슬꾼 1 소환 (HP 20% · 공격 25%, 재소환 10초). 7초마다 멀리 있는 적을 끌어와 0.6초 묶음 (보스는 묶음만 0.3초)' },
  { id: 'cult_eye_priest_eye',  el: 'blood', line: 'cult', tag: 'summon', rarity: 'rare',   name: '눈알 사제의 눈',   stat: {}, fx: 'sEye',     desc: '눈알 사제 1 소환 (HP 15% · 공격 10%, 재소환 12초). 3초마다 가장 다친 소환물 HP 15% 회복, 주변 소환물 공격 +15%' },
  { id: 'cult_twinhead_chain',  el: 'blood', line: 'cult', tag: 'summon', rarity: 'rare',   name: '쌍두 변이체의 사슬', stat: {}, fx: 'sTwin',  desc: '쌍두 변이체 1 소환 (HP 35% · 공격 40%, 재소환 12초). 곡도 3연타 (3타째 밀어냄)' },
  { id: 'cult_statue_fragment', el: 'blood', line: 'cult', tag: 'summon', rarity: 'epic',   name: '석상의 조각',     stat: {}, fx: 'sStatue',  desc: '먹힌 석상 1 소환 (HP 60% · 공격 30%, 재소환 15초). 주변 3칸 적이 석상을 먼저 노림. 흡수되면 변신 중 받는 피해 -15%' },
  { id: 'cult_horror_altar',    el: 'blood', line: 'cult', tag: 'summon', rarity: 'epic',   name: '괴생명체의 제단', stat: {}, fx: 'sHorror',  desc: '괴생명체 1 소환 (HP 50% · 공격 60%, 재소환 25초). 5초마다 촉수로 묶음 (0.5초). 흡수되면 변신 피해 +10% 추가' },
  { id: 'cult_bell',            el: 'blood', line: 'cult', tag: 'summon', rarity: 'sig', sig: true, name: '교단의 종', stat: {}, fx: 'sBell', desc: '사교 세트 +2 (소환 +1로 셈). 20초마다 종: 모든 소환물 6초 광폭 (공격·이동 +40%) + 그동안 죽은 소환물은 즉시 다시 일어남' },
  { id: 'cult_flesh_crown',     el: 'blood', line: 'cult', tag: 'summon', rarity: 'sig', sig: true, name: '엉긴 살점의 왕관', stat: {}, fx: 'sCrown', desc: '사교 세트 +2 (소환 +1로 셈). 소환물이 3마리 이상이면 25초마다 하나로 엉겨 작은 엉겨 붙은 짐승 (HP = 합, 돌진·물기)이 15초 싸운 뒤 흩어짐 (HP 비율 유지)' },
  // ----- 결속 (2026-12-20, bond.js): 세트 두 개에 +1씩 (세트마다 결속 최대 2개까지 셈). 55층 엉겨 붙은 짐승 처치 후 등장 (STORY_UNLOCKS 'bond')
  //  desc = 기본 효과 (혼자 작동) · link = 연결 효과 (두 세트 모두 2단계 이상). cross = 교차 결속 (속성 동조, 한 번에 하나)
  { id: 'bond_ember_knot',    el: 'bond', lines: ['blade', 'ignite'],  bond: true, rarity: 'epic', name: '불티 매듭',    stat: { fireAtk: 20 }, fx: 'bondEmber',
    desc: '적중 시 화상 +1 추가 (0.5초에 1번)', link: '점화가 터지면 그 적 머리 위로 불꽃 검이 떨어짐 (ATK 100% 화기 + 주변 1.5칸 40% + 화상 2중첩, 4초에 1번). 태양검이 있으면 진짜 태양검' },
  { id: 'bond_lava_wick',     el: 'bond', lines: ['lava', 'ignite'],   bond: true, rarity: 'epic', name: '용암 심지',    stat: { fireAtk: 20 }, fx: 'bondWick',
    desc: '적을 처치하면 그 자리에 작은 용암 (반경 0.8칸, 2초, 0.5초에 1번)', link: '점화 폭발 자리에 용암 (반경 1칸, 3초, 결속 용암 최대 3개) + 용암 위에 있는 적은 점화 피해 +20%' },
  { id: 'bond_frost_core',    el: 'bond', lines: ['zero', 'crystal'],  bond: true, rarity: 'epic', name: '서리 핵',      stat: { iceAtk: 20 },  fx: 'bondCore',
    desc: '맞으면 공격한 적에게 한기 2중첩 (적마다 0.5초에 1번)', link: '깨짐이 일어나면 얼음 결정 1개를 채움 (3초에 1번)' },
  { id: 'bond_wraith_coffin', el: 'bond', lines: ['lord', 'zero'],     bond: true, rarity: 'epic', name: '망령 얼음관',  stat: { iceAtk: 20 },  fx: 'bondCoffin',
    desc: '한기가 최대인 적을 처치하면 그 자리에 얼음 해골이 5초 일어나 싸움 (망자 최대 수에 안 셈, 동시에 2)', link: '망자가 공격할 때마다 한기 2중첩 → 망자도 깨짐을 일으킴' },
  { id: 'bond_storm_cell',    el: 'bond', lines: ['over', 'chain'],    bond: true, rarity: 'epic', name: '폭풍 축전기',  stat: { voltAtk: 20 }, fx: 'bondCell',
    desc: '스킬 적중 시 25% 확률로 작은 연쇄 번개 (ATK 40%, 2번 튐, 스킬 한 번에 1번)', link: '과부하 중 연쇄 번개가 2번 더 튀고, 연쇄가 끝난 자리에 낙뢰 (ATK 60%)' },
  { id: 'bond_bolt_trail',    el: 'bond', lines: ['gale', 'chain'],    bond: true, rarity: 'epic', name: '번개 발자국',  stat: { voltAtk: 20 }, fx: 'bondTrail',
    desc: '회피 후 2초 안에 쓴 다음 스킬이 처음 맞힌 적에게 연쇄 번개 ATK 60% (4번 튐, 튈 때마다 -15%)', link: '번개 돌진에 맞은 첫 적에게서 연쇄 번개가 시작 (연쇄 번개 세트 위력, 돌진 한 번에 1번)' },
  { id: 'bond_flame_temper',  el: 'bond', lines: ['arms', 'blade'],    bond: true, rarity: 'epic', name: '불꽃 담금쇠',  stat: { atk: 2, fireAtk: 10 }, fx: 'bondTemper',
    desc: '무구가 공격할 때마다 맞은 적 화상 2중첩', link: '무구가 화상이 가장 많은 적을 먼저 노림 + 화상 5중첩 이상인 적에게 무구 피해 +20%' },
  { id: 'bond_lord_armory',   el: 'bond', lines: ['arms', 'lord'],     bond: true, rarity: 'epic', name: '군주의 무기고', stat: { atk: 2, iceAtk: 10 }, fx: 'bondArmory',
    desc: '무구 공격에 맞은 적 한기 2중첩', link: '무구가 휘두를 때 가장 가까운 망자 1명도 같은 무구로 함께 휘두름 (피해 50%, 망자의 대상에게)' },
  { id: 'bond_frost_hammer',  el: 'bond', lines: ['strike', 'crystal'], bond: true, rarity: 'epic', name: '서리 망치추', stat: { atk: 2, iceAtk: 10 }, fx: 'bondHammer',
    desc: '강격이 터지면 3초 동안 방어 +10', link: '강격이 터지면 얼음 결정 1개를 채움 (5초에 1번) + 다음 결정 반사 1번 피해 2배' },
  { id: 'bond_thunder_anvil', el: 'bond', lines: ['strike', 'over'],   bond: true, rarity: 'epic', name: '천둥 모루',    stat: { atk: 2, voltAtk: 10 }, fx: 'bondAnvil',
    desc: '강격이 터지면 과부하 대기 -2초 (과부하가 없으면 대신 강격 대상에게 낙뢰 ATK 50%)', link: '과부하 중 강격이 터지면 그 자리에 낙뢰 3번 (0.15초 간격, 각 ATK 60%, 주변 1칸)' },
  { id: 'bond_steam_heart',   el: 'bond', lines: ['ignite', 'zero'],   bond: true, cross: ['fire', 'ice'],  rarity: 'epic', name: '증기 심장',   stat: { atk: 3 }, fx: 'bondSteam',
    desc: '화기·냉기 동조 (낮은 쪽 속성치 = 높은 쪽). 화상과 한기가 둘 다 쌓인 적을 때리면 증기 폭발: 주변 1.8칸 (화상+한기 중첩) × ATK 8% + 2초 받는 피해 +15% (적마다 2초에 1번)' },
  { id: 'bond_spark_flint',   el: 'bond', lines: ['blade', 'chain'],   bond: true, cross: ['fire', 'volt'], rarity: 'epic', name: '뇌화 부싯돌', stat: { atk: 3 }, fx: 'bondFlint',
    desc: '화기·뇌기 동조. 연쇄 번개가 튈 때마다 화상 1중첩, 화상 4중첩 이상인 적에게 튀면 1번 더 튐 (최대 +3). 연쇄 번개 세트가 없으면 스킬 적중 시 20% 확률로 작은 연쇄 (ATK 40%, 2번)' },
  { id: 'bond_volt_lich',     el: 'bond', lines: ['over', 'lord'],     bond: true, cross: ['volt', 'ice'],  rarity: 'epic', name: '번개 망령관', stat: { atk: 3 }, fx: 'bondLich',
    desc: '뇌기·냉기 동조. 과부하 낙뢰가 가장 높은 속성치로 계산. 과부하 중 망자·무구도 과부하: 적을 맞히면 낙뢰 ATK 30% (소환물마다 1초에 1번, 과부하 한 번에 12번). 과부하가 없으면 10초마다 3초 짧은 과부하 (스킬 적중 낙뢰 ATK 40%)' },
];
// 레벨업 장신구로 나오는 속성 (화염·냉기. 다른 속성 켜려면 추가)
const ACTIVE_ELEMENTS = ['fire', 'ice', 'volt', 'craft', 'blood'];   // blood = 혈교 (흡혈·사교, 2026-12-20, 50층 해금 Story 'bloodcult')   // craft = 기예 (속성 아님, 무구 세트)
// 화상 공통 수치
// 레어도: 등장 가중치(낮을수록 드묾)와 표시
const RARITY = {
  common: { name: '일반', color: '#c8c8c8', weight: 1 },
  rare:   { name: '레어', color: '#5aa8ff', weight: 0.45 },
  epic:   { name: '영웅', color: '#c27aff', weight: 0.16 },
  sig:    { name: '★시그니처', color: '#ffd23f', weight: 0.05 },
};
// 세트 = 콤보 단위. 같은 세트 장신구를 2/4/6/8개 모으면 단계 발동 (2026-12-16 개편: 2단계 = 활성화, 4·6 = 작은 수치, 8 = 큰 변화. 시그니처는 자기 세트 +2)
const FIRE_LINES = {
  blade:  { name: '불꽃 칼날', color: '#ffd23f', icon: '🗡',
    tiers: [ { n: 2, desc: '적중 시 화상 1중첩' },
             { n: 4, desc: '화기 속성 +10' },
             { n: 6, desc: '화기 속성 +10, 화상 지속 4초 → 5초' },
             { n: 8, desc: '화상 기본 피해 중첩당 ATK 4% → 6%, 적중 시 화상 +1' } ] },
  ignite: { name: '점화·폭발', color: '#ff7a3d', icon: '💥',
    tiers: [ { n: 2, desc: '점화 활성화 + 적중 시 화상 1중첩 (화상 3중첩 이상인 적 공격 시 점화)' },
             { n: 4, desc: '점화 피해 +10%' },
             { n: 6, desc: '점화 피해 +10%, 화상 3중첩 이상인 적 받는 피해 +5%' },
             { n: 8, desc: '5초마다 화상이 가장 많은 적 자동 점화 + 점화 폭발에 맞은 적 1회 연쇄 점화 (홍염 연쇄가 있으면 +1회)' } ] },
  lava:   { name: '용암 장판', color: '#e0442a', icon: '🌋',
    tiers: [ { n: 2, desc: '5초마다 내 발밑에 용암 (반경 1칸, 3초)' },
             { n: 4, desc: '모든 용암 지속 +1초' },
             { n: 6, desc: '모든 용암 크기 +15%' },
             { n: 8, desc: '10초마다 화산 분출 (용암탄 4발), 발밑 용암 1.4칸, 용암에 닿은 적 화상 2중첩씩' } ] },
};
const ICE_LINES = {
  zero:    { name: '절대영도', color: '#9fe8ff', icon: '❄',
    tiers: [ { n: 2, desc: '한기 오라 (주변 2칸 적에게 1초마다 한기 1중첩, 안 쌓이면 1초에 1씩 빠짐) + 깨짐 활성화 (한기가 최대로 쌓인 적은 0.5초 빙결 후 깨지며 주변 1.5칸 ATK 60% 냉기 + 한기 3중첩)' },
             { n: 4, desc: '냉기 속성 +10' },
             { n: 6, desc: '깨짐 피해 +10%, 냉기 속성 +10' },
             { n: 8, desc: '대붕괴: 깨짐 피해 ×1.2·범위 +1칸 + 오라 +1칸·1초에 2중첩 + 서리 균열 (한기가 최대인 적 받는 피해 +20%)' } ] },
  lord:    { name: '서리 군주', color: '#7ab8ff', icon: '☠',
    tiers: [ { n: 2, desc: '망자 소환: 15초마다 얼음 해골, 한기 5중첩 이상인 적 처치 시 망자로 일어남. 망자 최대 2' },
             { n: 4, desc: '망자 최대 +1 (3)' },
             { n: 6, desc: '망자 HP·공격력 +25%' },
             { n: 8, desc: '망자 사망 시 냉기 폭발 (주변 1.5칸 ATK 80% + 한기 3중첩) + 보스 처치 시 보스 망자 부활' } ] },
  crystal: { name: '빙정 갑주', color: '#bfe6ff', icon: '💎',
    tiers: [ { n: 2, desc: '얼음 결정 최대 2개 (1개 = 최대 HP 7% 임시 체력, 5초마다 재생) + 결정 반사 (결정이 공격을 막을 때마다 공격한 적에게 ATK 60% 냉기, 적마다 0.5초에 1회)' },
             { n: 4, desc: '반사 피해 +10%' },
             { n: 6, desc: '결정 최대 +1 (3개), 반사 피해 +10%' },
             { n: 8, desc: '결정이 깨질 때 얼음 파편 (주변 1.5칸 ATK 80% 냉기) + 반사가 공격한 적 주변 1.5칸까지 퍼짐' } ] },
};
const VOLT_LINES = {
  over:  { name: '과부하', color: '#d6c8ff', icon: '💥',
    tiers: [ { n: 2, desc: '6초마다 저절로 과부하 4초: 과부하 중 스킬에 맞은 적마다 낙뢰 ATK 60% 뇌기 (스킬 한 번에 적마다 1번)' },
             { n: 4, desc: '뇌기 속성 +10' },
             { n: 6, desc: '과부하 지속 +1초, 뇌기 속성 +10' },
             { n: 8, desc: '과부하 중 모든 공격이 뇌기로 바뀌고 피해 +30% + 번개 메아리 (과부하 중 스킬에 맞은 적마다 0.4초 뒤 그 스킬 위력 100% 뇌기)' } ] },
  chain: { name: '연쇄 번개', color: '#b49cff', icon: '⚡',
    tiers: [ { n: 2, desc: '스킬이 처음 맞힌 적에 연쇄 번개 ATK 80% → 주변 2.5칸에 4번 튐 (튈 때마다 -15%, 스킬 한 번에 1번)' },
             { n: 4, desc: '연쇄 피해 +10%' },
             { n: 6, desc: '튀는 횟수 +1, 연쇄 피해 +10%' },
             { n: 8, desc: '연쇄가 끝나는 적 자리에서 번개 폭발 (주변 1.5칸 ATK 80%) + 같은 적에게도 다시 튐 (연쇄 한 번에 같은 적 최대 3번, 적이 하나면 그 적에게 다시)' } ] },
  gale:  { name: '질풍', color: '#9fd8ff', icon: '💨',
    tiers: [ { n: 2, desc: '회피가 번개 돌진으로 바뀜: 앞으로 3칸, 지나간 적 ATK 60% 뇌기' },
             { n: 4, desc: '회피 쿨타임 -15%' },
             { n: 6, desc: '돌진 피해 +15%, 돌진 후 2초 이동 속도 +15%' },
             { n: 8, desc: '돌진 착지 지점 번개 폭발 (주변 1.5칸 ATK 150% + 0.5초 기절) + 회피 충전 +1' } ] },
};
// 기예 세트 (속성 아님): 무구
const CRAFT_LINES = {
  arms: { name: '무구', color: '#a9c4d6', icon: '⚔',
    tiers: [ { n: 2, desc: '공명: 무구 하나가 공격할 때마다 다른 모든 무구의 쿨 -1.5초' },
             { n: 4, desc: '무구가 공격할 때마다 2초간 방어 +8 (최대 3중첩, 지속 갱신)' } ] },
  strike: { name: '강격', color: '#ff8a3d', icon: '🔨',
    tiers: [ { n: 2, desc: '강격 활성화 (장신구 없이도 게이지 사용) + 정식 강격: 충격 ATK 1000% + 기절 0.5초 (장신구만 있으면 약한 강격 ATK 600%) (평타 적중 게이지 +1, 스킬 적중 +2, 10이 되면 다음 공격이 강격). 가장 높은 속성치만큼 그 속성 추가 피해 (화기·냉기·뇌기 속성치 1당 충격 피해의 1%)' },
             { n: 4, desc: '강격 피해 +25%' },
             { n: 6, desc: '강격 피해 +25%, 강격 기절 +0.2초' },
             { n: 8, desc: '대지 진동: 강격이 맞은 적 주변 2칸으로 충격파 (강격 충격 피해의 60%). 보스는 0.3초 경직 (이동·공격 정지, 이미 시작한 예고 공격은 취소 안 함)' } ] },
};
// 강격 (strike.js): 게이지 최대 max (정수). 평타 적중 +basic, 스킬 적중 +skill (스킬 한 번에 1번). 가득 차면 다음 공격이 강격
//  강격 장신구 1개 이상 = 약한 강격(weak), 강격 2세트 = 정식(full, 대체). 충격 = 물리(ATK, 방어 적용, 속성 보너스 없음), 보스 기절 절반
//  레벨·숙련: 피해 %·방어 +는 배율, 무게추·분노의 띠 게이지는 배율 후 반올림, 기절 시간·파쇄 -30·맥박 +5·대강격 30%는 고정
const STRIKE = {
  max: 10, basic: 1, skill: 2, weak: { mult: 6.0, stun: 0.3 }, full: { mult: 10.0, stun: 0.5 }, tierUp: 0.25,   // 2026-12-20 대폭 상향 (4~6초에 한 방, 적 하나 → 한 방을 크게)
  stun6: 0.2,
  quake: { r: 2, mul: 0.6, stag: 0.3 }, wrist: 0.2, weight: 1, band: 2, bandGap: 0.5, gong: { stun: 0.3, mul: 0.25 },
  wedge: { len: 3, w: 0.5, mult: 0.8 }, crush: { def: 30, dur: 5 }, boots: { def: 30, dur: 2 }, heart: 5,
  master: { chance: 0.3, mul: 2, r: 1.5, quakeR: 1.5 }, stop: 0.08, bigStop: 0.15, cracks: 3,
  elemBonus: 1.0,   // 속성 추가 피해: 화기·냉기·뇌기 속성치 중 가장 높은 값 1당 충격 피해(방어 적용 후)의 1% (strike.js strikeElem). 대지 진동엔 없음
};
// 결속 장신구 (2026-12-20, bond.js). 수치 한곳
const BOND = {
  maxPerSet: 2, needSet: 2,                      // 세트당 결속 최대 2개 셈 · 카드 등장 조건 (일반 장신구 2개)
  ember:  { cd: 4, smallMul: 1.0, smallAoe: 0.4, burn: 2 },
  wick:   { killR: 0.8, killDur: 2, igniteR: 1.0, igniteDur: 3, bonus: 0.2, max: 3, gap: 0.5, reIgnite: 1.5 },
  core:   { chill: 2, cd: 3 },
  coffin: { dur: 5, max: 2, chill: 2 },
  cell:   { chance: 0.25, mult: 0.4, jumps: 2, plusJumps: 2, bolt: 0.6 },
  trail:  { window: 2, mult: 0.6, jumps: 4 },
  temper: { burn: 2, need: 5, bonus: 0.2 },
  armory: { chill: 2, mult: 0.5, scale: 0.6 },
  hammer: { def: 10, defDur: 3, cd: 5, reflectMul: 2 },
  anvil:  { overCut: 2, soloBolt: 0.5, bolts: 3, gap: 0.15, mult: 0.6, r: 1 },
  crystalShareCd: 3,                             // 서리 핵 + 서리 망치추 결정 채우기 공용 쿨
  cross:  { atk: 3, weight: 0.5, one: true },    // 교차 결속: 속성 동조, 카드 비중 절반, 한 번에 하나
  steam:  { r: 1.8, per: 0.08, vuln: 0.15, vulnDur: 2, cd: 2 },
  flint:  { burn: 1, need: 4, plus: 1, maxPlus: 3, soloChance: 0.2 },
  lich:   { minionMul: 0.5, perSec: 1, cap: 12, soloEvery: 10, soloDur: 3, soloMult: 0.4 },
};
// 세트 묶음 전부 (분류, 세트 목록). 세트를 나열하는 곳은 이걸 씀
// 혈교 세트 (2026-12-20): 흡혈 (대가형, 혈기 게이지, vamp.js) · 사교 (변신 + 소환, cultset.js). 대가는 레벨·숙련 배율 없음
const BLOOD_LINES = {
  vamp: { name: '흡혈', color: '#d0303e', icon: '🩸',
    tiers: [ { n: 2, desc: '흡혈 8% (효율 = 30% + 잃은 HP 비율만큼, 빈사일수록 100%) + 흡혈량을 혈기로 저장 (최대 HP 60%까지). 대가: 물약·자연 회복 -30%' },
             { n: 4, desc: '혈기 해방: 혈기가 가득 찬 채 스킬을 쓰면 첫 적중에 모은 혈기 × 300% (대상 + 주변 1.5칸), 혈기 0. 대가: 받는 피해 +5%' },
             { n: 6, desc: '혈기 강화: 해방 후 6초 공격 속도 +25%·흡혈 효율 100%. 대가: 싸우는 중 1초마다 최대 HP 1% 감소 (HP 1 아래로는 안 내려감)' },
             { n: 8, desc: '피의 광란: 해방 범위 +1칸, 해방 후 혈기 30% 남음, HP 50% 이하면 공격 속도 +30% + 세트 대가(2·4·6단계) 전부 해제' } ] },
  cult: { name: '사교', color: '#a0303a', icon: '🐺',
    tiers: [ { n: 2, desc: '변신: 의식 게이지(적중 +1·처치 +5·소환물 처치 +3)가 가득 차면 늑대인간 광신도로 10초 변신. 소환물은 변신할 때 흡수(하나당 피해 +10%·지속 +1초) → 끝나면 다시 토해 냄. 길: 화신(변신 지속 +2초) · 교단의 주인(소환물 +1) · 의식의 중심(소환물 처치 게이지 +6)' },
             { n: 4, desc: '형태: 늑대인간 광전사. 화신: 변신 중 피해 +20% · 교단의 주인: 소환물 HP·공격 +25% · 의식의 중심: 변신할 때 소환물 6초 광폭 후 흡수' },
             { n: 6, desc: '형태: 피의 대사제. 화신: 변신 중 받는 피해 -20% + 끝날 때 폭발(2.5칸 ATK 200%) · 교단의 주인: 소환물이 죽을 때 피의 폭발(1.5칸 ATK 120%) · 의식의 중심: 변신 지속 +2초, 소환물 +1' },
             { n: 8, desc: '형태: 교주. 화신: 끝나면 한 번 더 이어서 변신(지속 절반) · 교단의 주인: 소환물 +2, 소환물 공격이 출혈을 쌓음 · 의식의 중심: 변신 동안 소환물이 그 형태 보스의 작은 분신으로' } ] },
};
const SET_GROUPS = [['fire', FIRE_LINES], ['ice', ICE_LINES], ['volt', VOLT_LINES], ['craft', CRAFT_LINES], ['blood', BLOOD_LINES]];
const ALL_LINES = Object.assign({}, FIRE_LINES, ICE_LINES, VOLT_LINES, CRAFT_LINES, BLOOD_LINES);
// 흡혈 (vamp.js). 대가 수치는 배율 없음
const VAMP = {
  base: 0.08, effMin: 0.3,                      // 효율 = effMin + (1-effMin) × 잃은 HP 비율
  gaugeMax: 0.6, decay: 0.1,                     // 혈기 최대 = 최대 HP × 0.6, 적 없을 때 초당 10%
  burst: { mult: 3.0, r: 1.5, r8: 2.5, keep8: 0.3 },
  rage: { dur: 6, atkSpd: 0.25 }, frenzy: { hp: 0.5, atkSpd: 0.3 },
  cost: { heal2: 0.3, dmg4: 0.05, drain6: 0.01 },
  heart: { cd: 150, dur: 8 },
  needle: { ls: 0.10, potion: 0.5 }, oath: { skill: 0.4, burst: 0.3, hp: 0.04 }, fangs: { atk: 0.25, taken: 0.2 },
  madness: { atkSpd: 0.5, gauge: 0.5, heal: 0.4 }, brazier: { heal: 0.06, drain: 0.01 }, cloak: { critLs: 2, nonCrit: 0.25 },
  contract: { hp: 0.25 }, chalice: { ls: 0.15, gauge: 0.2 }, heartCost: 0.15, heartLs: 1.0,
};
// 사교 (cultset.js): 변신 + 소환
const CULT = {
  gauge: 100, gain: { hit: 1, kill: 5, minionKill: 3 }, manual: false, dur: 10,
  absorb: { dmg: 0.10, sec: 1 }, hpPerMinion: 0.04,
  path: { margin: 2,
    avatar: { dur2: 2, dmg4: 0.2, cut6: 0.2, blast6: { r: 2.5, mult: 2.0 }, chainDurMul8: 0.5 },
    lord:   { max2: 1, stat4: 0.25, deathBlast6: { r: 1.5, mult: 1.2 }, max8: 2, bleed8: { dur: 3, tick: 0.5, mult: 0.06, max: 5 } },
    ritual: { killGain2: 6, frenzy4: { dur: 6, buff: 0.4 }, dur6: 2, max6: 1, cloneScale8: 0.7 } },
  forms: { 2: { kind: 'wolf_cultist', scale: 1.4 }, 4: { kind: 'wolf_berserker_boss', scale: 1.4 },
           6: { kind: 'wolf_blood_priestess', scale: 1.4 }, 8: { kind: 'wolf_cult_leader_boss', scale: 1.4 } },
  // 형태 기술 (플레이어 ATK 배율). basic: 평타, q/e: 기술 (cd초, range칸)
  skill: {
    2: { basic: { mult: 1.0, range: 1.3, spd: 1.4 }, q: { name: '3연속 할퀴기', cd: 4, range: 1.8, mult: 0.7, n: 3 }, e: { name: '돌진 할퀴기', cd: 6, range: 4, mult: 1.4 } },
    4: { basic: { mult: 1.1, range: 1.7, arc: 120 }, q: { name: '불꽃 베기', cd: 6, range: 2.7, mult: 2.2, arc: 120 }, e: { name: '사슬 채찍', cd: 8, range: 7, mult: 1.3, w: 0.6 } },
    6: { basic: { mult: 1.1, range: 1.9, arc: 140 }, q: { name: '낫 휘두르기', cd: 6, range: 2.8, mult: 2.4, arc: 160, ls: 0.1 }, e: { name: '피의 웅덩이', cd: 9, range: 5, mult: 1.6, n: 3, r: 1.0, pool: 3, poolMult: 0.25 } },
    8: { basic: { mult: 1.2, range: 1.8 }, q: { name: '사슬 주술', cd: 7, range: 6, mult: 1.6, n: 3, n2: 5, r: 1.0, delay: 0.6, bind: 0.6 }, e: { name: '달빛 낙인', cd: 8, range: 6, mult: 3.0, n: 1, n2: 3, delay: 2, r: 1.8 }, blink: 3 },
  },
  pelt: 0.3, fang: 0.2, mask: { push: 2, heal: 0.05 }, claw: { dur: 3, tick: 0.5, mult: 0.08, max: 5 }, tattoo: 3, frenzyChain: { per: 1, max: 5 },
  vestment: { r: 2.5, pct: 0.2, buff: 0.5, buffDur: 3 }, tooth: 2,
  // 소환물: hp·atk = 플레이어 최대 HP·ATK 비율, n 마리, cd 재소환
  summon: {
    cult_zealot_horn:     { kind: 'wolf_cultist',   n: 1, hp: 0.25, atk: 0.30, cd: 8,  absorbGauge: 0.2 },
    cult_splitjaw_leash:  { kind: 'wolf_splitjaw',  n: 2, hp: 0.12, atk: 0.20, cd: 10, pounce: 6, pounceMult: 1.6 },
    cult_chain_hook:      { kind: 'wolf_tentacler', n: 1, hp: 0.20, atk: 0.25, cd: 10, pull: 7, bind: 0.6, bossBind: 0.3, range: 6 },
    cult_eye_priest_eye:  { kind: 'wolf_eyepriest', n: 1, hp: 0.15, atk: 0.10, cd: 12, heal: 0.15, every: 3, aura: 0.15, auraR: 3 },
    cult_twinhead_chain:  { kind: 'wolf_twinhead',  n: 1, hp: 0.35, atk: 0.40, cd: 12 },
    cult_statue_fragment: { kind: 'wolf_statue',    n: 1, hp: 0.60, atk: 0.30, cd: 15, taunt: 3, absorbCut: 0.15 },
    cult_horror_altar:    { kind: 'wolf_horror',    n: 1, hp: 0.50, atk: 0.60, cd: 25, bind: 0.5, every: 5, absorbDmg: 0.1 },
  },
  cocoon: { every: 20, hatch: 8, life: 10, hp: 0.40, atk: 0.50 },
  bell: { every: 20, dur: 6, buff: 0.4 },
  crown: { need: 3, every: 25, dur: 15, scale: 0.5 },
};
// 무구 (arms.js, 2026-12-17 개편 3): 무기마다 cd초, 5칸(range) 안 가장 가까운 적을 대상 주변 무작위 방향 θ에서 덮침
//  피해는 물리(ATK, 방어 적용, 속성 보너스 없음). 레벨·숙련은 피해(한 방·출혈·깊은 상처)에만, 둔화·기절·경직·지속·쿨은 고정
//  평타 적중 -basicCut초, 스킬 적중 -skillCut초(스킬 한 번에 1번). 공명(2세트) -resonance초, 4세트 guard
const ARMS = {
  range: 5, basicCut: 0.3, skillCut: 1, resonance: 1.5, guard: { def: 8, dur: 2, max: 3 },
  w: {
    // 판정 거리는 12-17 플레이 피드백("너무 붙였다, 범위 넓히자")으로 넓힌 값 (기획서 원안: 검 2 · 창 2→4칸 폭 0.6 · 도끼 2 · 망치 1.5)
    sword:  { fx: 'armsSword',  id: 'arms_sword',  cd: 7,  mult: 3.0, r: 3, arc: 200, bleed: { dps: 0.25, dur: 4 } },                       // 대상 중심 반지름 3칸, θ부터 200°
    spear:  { fx: 'armsSpear',  id: 'arms_spear',  cd: 8,  mult: 3.8, back: 3, len: 6, w: 0.9, wound: { dur: 5, mult: 0.15, gap: 0.3 } },   // θ쪽 3칸 지점에서 대상 지나 직선 6칸, 폭 0.9칸
    axe:    { fx: 'armsAxe',    id: 'arms_axe',    cd: 9,  mult: 2.8, r: 2.8, slow: { dur: 3, move: 0.4, atk: 0.3 } },                     // 대상 중심 반지름 2.8칸
    hammer: { fx: 'armsHammer', id: 'arms_hammer', cd: 10, mult: 4.5, r: 2.2, stun: 1, stag: 0.3 },                                         // 대상 중심 반지름 2.2칸
  },
};
// 과부하: overEvery초마다 저절로 overDur초 (축전기만 있으면 capEvery·capDur), 스킬에 맞은 적마다 낙뢰 overBolt
// 연쇄 번개: 스킬 한 번에 1번 — 처음 맞힌 적 mult → jumps번 튐(decay씩 감소). 4·6세트 +10%씩(tierUp), 6세트 튀는 횟수 +1, 8세트 끝 폭발 endBurst·같은 적 perTarget번
const VOLT = { overEvery: 6, overDur: 4, capEvery: 15, capDur: 3, overBolt: 0.6, overAll: 0.3, heartChance: 0.3, echo: 1.0, chain: { mult: 0.8, tierUp: 0.1, jumps: 4, r: 2.5, decay: 0.15, endBurst: 0.8, perTarget: 3 }, dashDist: 3, dashDur: 0.2, drumCd: 40, drumDur: 8, boltStep: { n: 3, first: 0.15, gap: 0.15, mult: 0.8 } };
// 한기: 중첩당 이동·공격 속도 -7% (보스 절반), 최대 10중첩. 깨짐: 최대 중첩 → 빙결(보스 절반) → 깨지며 주변 냉기 피해 + 한기 전이. 깨진 적은 5초 동안 한기 안 쌓임
const CHILL = { per: 0.07, max: 10, dur: 1.5, bossMul: 0.5, freeze: 0.5, shatterMult: 0.6, shatterR: 1.5, shatterChill: 3, imm: 5, raiseAt: 5, auraR: 2, ringMult: 0.1, bigMul: 1.2, bigImm: 5, bigSide: 0.34, storePct: 0.4 };   // dur: 마지막으로 쌓인 뒤 이만큼 지나면 1초에 1씩 빠짐
// 망자: 원래 적보다 약하게 (일반 50% · 해골 40% · 보스 30%). 2026-12-16: 원래 적의 90% 상한 없앰. 서리 기사 = 보통 망자의 2배 (knight)
const MINION = { ratio: 0.5, skel: 0.4, boss: 0.3, knight: 1.0, def: 0.5, skelCd: 15, skelMax: 2, floorHeal: 0.3, revive: 10, gripCd: 3, knightCd: 20, soulChance: 0.2 };
// 얼음 결정 (2026-12-16 개편): 1개 = 최대 HP 7% 고정, 재생 5초 고정(빠른 결빙 -1초), 결정이 막을 때마다 반사 ATK 60% 냉기 (적마다 reflectCd초에 1회)
const CRYSTAL = { pct: 0.07, regen: 5, reflect: 0.6, reflectCd: 0.5, breakChill: 2, breakR: 1.5, shardMult: 0.8, spreadR: 1.5, prisonDur: 2, prisonCd: 20, prisonDef: 100, prisonReflect: 0.5, gemCd: 10, quickCd: 10 };
const FROST_HORN = { cd: 35, mult: 1.5, chill: 5, killCd: 1 };
// 화상: 중첩당 초당 ATK 4% (칼날 8세트 6%), 4초 (칼날 6세트 5초)
const BURN = { dur: 4, dur6: 5, max: 10, tick: 0.5, dps: 0.04, dps8: 0.06, igniteMin: 3, igniteMult: 0.4, igniteR: 1.5 };

const ACC_STAT_TEXT = {
  atk: v => `공격 +${Math.round(v)}`, fireAtk: v => `화기 속성 +${Math.round(v)}`, iceAtk: v => `냉기 속성 +${Math.round(v)}`, voltAtk: v => `뇌기 속성 +${Math.round(v)}`, def: v => `방어 +${Math.round(v)}`, hp: v => `최대 HP +${Math.round(v)}`, crit: v => `치명 +${Math.round(v * 100)}%`,
  atkSpd: v => `공속 +${Math.round(v * 100)}%`, spd: v => `이동 +${Math.round(v * 100)}%`, skillDmg: v => `스킬 피해 +${Math.round(v * 100)}%`,
  cdRed: v => `쿨타임 -${Math.round(v * 100)}%`, lifesteal: v => `흡혈 ${Math.round(v * 100)}%`, regen: v => `초당 HP ${+(v * 100).toFixed(1)}% 회복`,
};

// ============================================================
// 보스 고유 장신구 — 보스가 떨어뜨림. 속성 개수에도 포함되고, 고유 효과(unique)가 붙음
// ============================================================
const BOSS_ITEMS = [
  // 보스 장비: 보스마다 10% 확률(시그 1% · 영웅 3%씩)로만 나오는 대신 효과가 큼 (2026-12-07 사용자: "10%로 하고 수치를 많이 올리자")
  // 10층 홉고블린 족장 드랍 (대지 속성)
  { id: 'hob_axe', el: 'earth', name: '족장의 도끼', icon: 'assets/items/hob_axe.png', boss: true, weight: 1, rarity: 'sig',
    stat: { atk: 10 }, unique: 'axe', axe: { r: 2.8, mult: 3.0, stun: 1.0 },
    udesc: 'Q를 쓸 때마다 도끼 충격파: 주변 2.8칸 ATK 300% + 1초 기절' },
  { id: 'hob_skull', el: 'earth', name: '족장의 해골', icon: 'assets/items/hob_skull.png', boss: true, weight: 3, rarity: 'epic',
    stat: { atk: 5 }, unique: 'skull', skull: { per: 0.12, max: 6, dur: 6 },
    udesc: '적 처치 시 6초간 공격력 +12% (최대 6중첩)' },
  { id: 'hob_loincloth', el: 'earth', name: '족장의 가죽 요포', icon: 'assets/items/hob_loincloth.png', boss: true, weight: 3, rarity: 'epic',
    stat: { hp: 150 }, unique: 'loincloth', loincloth: { reduce: 0.2 },
    udesc: '최대 HP +150, 받는 피해 -20%' },
  { id: 'hob_horn', el: 'earth', name: '홉고블린의 뿔', icon: 'assets/items/hob_horn.png', boss: true, weight: 3, rarity: 'epic',
    stat: { def: 10 }, unique: 'horn', horn: { at: 0.5, stun: 2, dur: 8, atk: 0.6, r: 4 },
    udesc: 'HP 50% 이하 시 전투 함성 (층마다 1회): 주변 4칸 적 2초 기절 + 8초간 공격력 +60%' },
  { id: 'shaman_charm', el: 'nature', name: '샤먼의 토템 부적', icon: 'assets/items/shaman_charm.png', boss: true, weight: 1, rarity: 'sig',
    stat: { hp: 80 }, unique: 'charm', active: true,
    udesc: '[T] 토템의 가호 (쿨 20초): 10초 동안 1초마다 최대 HP 5% 회복',
    heal: { dur: 10, tick: 1, pct: 0.05 }, cd: 20 },
  { id: 'fang_necklace', el: 'nature', name: '송곳니 목걸이', icon: 'assets/items/fang_necklace.png', boss: true, weight: 3, rarity: 'epic',
    stat: { atk: 5 }, unique: 'fang',
    udesc: '적 처치 시 5초간 공격 속도 +50%, 이동 속도 +20%', fang: { dur: 5, atkSpd: 0.5, spd: 0.2 } },
  { id: 'shaman_robe', el: 'nature', name: '샤먼의 로브', icon: 'assets/items/shaman_robe.png', boss: true, weight: 3, rarity: 'epic',
    stat: { def: 10 }, unique: 'robe',
    udesc: 'HP 50% 이하 시 보호막: 6초간 받는 피해 -70% (쿨 15초)', robe: { at: 0.5, dur: 6, reduce: 0.7, cd: 15 } },
  { id: 'skull_staff', el: 'nature', name: '해골 지팡이', icon: 'assets/items/skull_staff.png', boss: true, weight: 3, rarity: 'epic',
    stat: { skillDmg: 0.15 }, unique: 'staff',
    udesc: 'Q·E 사용 시 초록 마법탄 5발이 주변 적에게 날아감 (각 ATK 90%)', staff: { n: 5, mult: 0.9, range: 6 } },
];

// ---------------- 보스 첫 만남 대사 (2026-12-09, 메이플식 대화 창 · 어깨까지 초상화) ----------------
//  층에 처음 들어갈 때 한 번 (Meta.d.talks). 'me' = 플레이어 직업, 나머지는 적 kind
//  TALK_FACE = 초상화로 자를 부분 [x, y, w, h] (그림 파일 px, 머리~어깨)
const TALK_FACE = {
  warrior:              { src: 'assets/units/warrior/portrait.png', name: '쥐 전사', pixel: true },
  goblin_shaman:        { crop: [95, 2, 141, 129] },
  hobgoblin:            { crop: [29, 1, 154, 140] },
  goblin_king:          { src: 'assets/units/goblin_king/portrait.png' },   // 새 외관(2026-12-16): 원본 art/units/goblin_king/base_new.png 머리~어깨를 잘라 줄임
  lizard_assassin_boss: { crop: [88, 3, 126, 115] },
  lizard_hunter_boss:   { crop: [235, 50, 125, 114] },
  lizard_druid_boss:    { crop: [90, 10, 126, 115] },
  lizard_hero:          { crop: [54, 15, 132, 120] },
  snake_dancer:         { src: 'assets/units/snake_dancer/portrait.png', name: '뱀 무희', pixel: true },
  snake_bound:          { src: 'assets/units/snake_dancer/portrait_bound.png', name: '뱀 무희', pixel: true },   // 사슬에 묶여 있을 때
  dog_shaman:           { src: 'assets/units/dog_shaman/portrait.png', name: '박수무당 개', pixel: true },
  dog_bound:            { src: 'assets/units/dog_shaman/portrait_bound.png', name: '박수무당 개', pixel: true },   // 구출 직후 (사슬)
};
const BOSS_TALKS = {
  5: [
    ['me', '허허… 이 탑 어딘가에 내 벗들이 갇혀 있다 들었소.'],
    ['goblin_shaman', '킁킁, 쥐 냄새. 쥐새끼 나부랭이가 여기까지 기어 왔군.'],
    ['goblin_shaman', '왕께서 맺은 황금의 매듭이다. 네놈 몇 번째지? 첫 번째인가? 아니면 이미 수백 번을 겪은 것인가?'],
    ['me', '…무슨 소리인지 모르겠으나, 벗을 구하러 나선 길이오. 물러설 수 없소.'],
    ['goblin_shaman', '흐흐… 올라가 봐라. 몇 번이고 아래로 굴러떨어지게 될 테니.'],
  ],
  10: [
    ['hobgoblin', '주술사 영감을 쓰러뜨린 게 너냐. 생각보다 작군.'],
    ['hobgoblin', '이 탑은 원래 우리 고블린 것이었다. 크르릉!'],
    ['hobgoblin', '그 분노가 황금이 됐다. 네놈 같은 놈도 예외는 없다.'],
    ['me', '내가 찾는 것은 끌려간 벗들뿐이오. 길을 막는다면 베고 지나가겠소.'],
    ['hobgoblin', '대답은 도끼로 해 주마! 크아아아악!'],
  ],
  15: [
    ['hobgoblin', '밑에서 쥐새끼 한 마리가 올라왔군.'],
    ['goblin_shaman', '북을 울려라! 쥐 한 마리 때문에 탑이 시끄럽군!'],
    ['me', '칼을 뽑기 전에 길을 비키시오.'],
    ['hobgoblin', '이번 전쟁은 재밌겠군! 짓밟아라!'],
  ],
  20: [
    ['goblin_king', '왔구나, 작은 쥐.'],
    ['goblin_king', '네놈들 때문에 내 꼴이 말이 아니구나. 끌끌.'],
    ['me', '이 모든 것이 그대가 꾸민 일이오?'],
    ['goblin_king', '착각 마라. 나는 빼앗긴 탑을 되찾기 위해 노력할 뿐.'],
    ['goblin_king', '황금만이 모든 걸 초월한다!'],
    ['goblin_king', '무릎 꿇어라. 이 왕좌 앞에서!'],
  ],
  25: [
    ['lizard_assassin_boss', '…고블린 왕을 넘었나. 생각보다 질기군.'],
    ['me', '뱀의 영웅이 이 늪에 있다 들었소.'],
    ['lizard_assassin_boss', '알 것 없다. 우리 종족이 살아남으려면 이 길밖에 없다.'],
    ['lizard_assassin_boss', '미안하지만, 여기서 멈춰 줘야겠다.'],
  ],
  30: [
    ['lizard_hunter_boss', '암살자를 쓰러뜨렸다고? 그 녀석, 봐준 모양이군.'],
    ['lizard_hunter_boss', '나는 다르다. 사냥감은 놓치지 않아.'],
    ['me', '그대들도 원해서 하는 일은 아니지 않소.'],
    ['lizard_hunter_boss', '…쓸데없는 소리. 활시위가 먼저 대답할 거다.'],
  ],
  35: [
    ['lizard_druid_boss', '늪이 술렁이는구나. 작은 발소리 하나 때문에.'],
    ['me', '갈 길이 바쁘오. 비켜 주시오, 노인장.'],
    ['lizard_druid_boss', '시끄럽구나, 아이야.'],
    ['lizard_druid_boss', '숲이여, 저 침입자를 침묵시켜라.'],
  ],
  40: [
    ['lizard_hero', '여기까지 올라온 건 네가 처음이다, 작은 영웅이여.'],
    ['lizard_hero', '우리가 하는 일이 옳다고는 생각하지 않는다. 하지만 동족을 지키려면 물러설 수 없다.'],
    ['me', '그렇다면 나 또한 물러설 수 없소. 벗들을 데리러 왔으니.'],
    ['lizard_hero', '좋다. 동료들과 함께, 전력으로 상대하마!'],
  ],
};

// ---------------- 봉인된 방: 뱀의 영웅 (40층 첫 돌파 뒤 딱 한 번, rescue.js) ----------------
const RESCUE = {
  map: 8,                                     // 수정 동굴 배치를 깔고 가운데를 비움
  r: 3.6,                                     // 바닥 마법진 반지름
  freeDur: 1.8,                               // 해방(사슬 끊기) 시트 길이
};
const MOON_ALTAR = {                          // 60층 달의 제단 무대 (cultlead.js)
  altar: [3.0, 3.0],                          // 제단 자리 (화면 위쪽 가운데, 계단 (1.5,1.5) 앞)
  pillarR: 1.35, front: 1.5, circleR: 2.1, slabR: 1.5,   // 제단 기둥 4개 거리, 교주가 흡수하러 서는 자리(제단에서 +x·+y), 핏빛 마법진·돌판 반지름
  dogH: 96,                                   // 묶인 무당 개(bound.png) 화면 높이
  chainEnds: [[0, 107], [0, 200], [255, 107], [255, 200]],   // bound.png(256×248) 사슬 끝 → 제단 기둥으로 이어 그림
  cardDur: 1.8,                               // 이름 카드
  melt: { fall: 0.6, dur: 2, hand: 0.8 },     // 구출: death 0 0.6초 → 2초 녹음 → 빌던 손 0.8초
};
const MOON_TALK_OUT = [                       // 구출 대화 (임시 대사 — 사용자가 나중에 바꿈)
  ['dog_bound', '…방울 소리가… 멈췄군요.'],
  ['dog_bound', '굿을 멈출 수가 없었습니다. 제 손이 제 것이 아니었어요.'],
  ['dog_shaman', '늑대들을 원망하진 마십시오. 저들도 누군가의 주술에 홀린 겁니다.'],
  ['dog_shaman', '주술을 내려 준 자는… 더 위에 있습니다.'],
];
const RESCUE_TALK_IN = [
  ['snake_bound', '…누구야? 거기 누구 있어?'],
  ['me', '구하러 왔소. 조금만 버티시오.'],
  ['snake_bound', '이 마법진이 내 힘을 빨아들이고 있어. 가까이 와서 사슬을 끊어 줘!'],
];
const RESCUE_TALK_OUT = [
  ['snake_dancer', '…풀렸다. 정말 쥐 한 마리가 여기까지 올라왔구나.'],
  ['me', '늦어 미안하오. 남은 벗들도 모두 구할 것이오.'],
  ['snake_dancer', '리자드맨들도 원해서 한 짓은 아니었어. 이 주술을 내려 준 자는… 더 위에 있어.'],
  ['snake_dancer', '이번엔 내가 같이 갈게. 부채 바람으로 길을 열어 줄 테니까.'],
];
