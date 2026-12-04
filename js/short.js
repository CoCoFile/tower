// ============================================================
// short.js — 한 줄 요약 설명 (기본으로 보이는 글)
//  긴 설명(desc·udesc·pdesc·tiers.desc)은 '자세히 보기'를 누르면 보임
// ============================================================
const SHORT = {
  // ----- 장신구: 불꽃 칼날 -----
  flame_sheath: '때리면 화상', flame_edge: '때리면 화염 추가타', heat_charm: '화염 피해 +30%',
  scorch_grip: '화상 적에게 치명 +12%', ember_spray: '불씨가 옆 적에게 튐', blaze_will: '화상 적 많으면 빨라짐',
  flame_ward: '맞으면 공격자에게 화상', hell_brand: '스킬 맞은 적 화염 약화', sun_sword: '5번째 공격마다 불꽃 검 회전',
  // ----- 장신구: 점화·폭발 -----
  ignite_stone: '점화 가능, 더 쉽고 세게', flame_band: '스킬 맞히면 화상 2', coal_heart: '화상 적에게 피해 +15%',
  powder_pouch: '폭발 범위·피해 ↑', chain_fuse: '폭발이 화상을 옮김', pyre_neck: '죽으면 화상이 번짐',
  overheat_core: '화상·점화 피해 ↑', flame_cycle: '점화마다 쿨 감소·회복', crimson_chain: '폭발이 연쇄 점화',
  // ----- 장신구: 용암 장판 -----
  lava_boots: '구른 자리에 용암', magma_gaunt: '스킬 대상 자리에 용암', lava_flask: '용암 크고 오래',
  boiling_blood: '용암 위 적 느려짐·약화', lava_core: '용암 위에서 강해짐', crater: '죽은 자리에 용암',
  magma_armor: '용암 위에서 회복', lava_wave: '용암이 꺼질 때 터짐', volcano: '용암 겹치면 화산 분출',
  phoenix_feather: '한 번 부활 + 폭발',
  // ----- 보스 장신구 -----
  hob_axe: 'Q마다 도끼 충격파', hob_skull: '처치마다 공격력 ↑', hob_loincloth: 'HP ↑ · 받는 피해 ↓',
  hob_horn: '위기 때 함성 (기절·공격 ↑)', shaman_charm: '[T] 토템 + 고블린 소환', fang_necklace: '처치하면 빨라짐',
  shaman_robe: '위기 때 보호막', skull_staff: '스킬 쓸 때 마법탄 3발',
  // ----- 전사 기술 -----
  smash: '내려찍기 + 기절', spin: '주변 회전베기', rage: 'HP 깎아 강한 일격', bloodwhirl: '흡혈 회전베기',
  bash: '앞쪽 기절 강타', shieldthrow: '튕기는 방패', charge: '돌진 + 밀치기', flurry: '4연속 베기',
  roll: '구르기 + 반격 평타', breakthrough: '밀치며 돌파', fortress: '무적 후 밀쳐냄', slashdash: '베면서 빠지기',
  block: '피해 70% ↓, 타이밍 맞추면 완벽 막기', warcry: '6초 공격 ↑', counter: '막으면 자동 반격', duel: '1명 집중 (주는 피해 ↑)',
};
// 계열 패시브 한 줄
const SHORT_PASSIVE = { w_basic: '쿨타임 ↓', w_berserk: 'HP 낮을수록 강함', w_shield: '받는 피해 ↓', w_glad: '연속 적중 시 강해짐' };
// 묶음 콤보 단계 이름 (짧게)
const SHORT_TIER = {
  blade:  ['화상 걸기', '화상 길게·화염 ↑', '화상 +1', '불꽃 검 회전'],
  ignite: ['화상·점화', '점화 피해 ↑', '자동 점화', '폭발 커짐·연쇄'],
  lava:   ['발밑 용암', '용암 길게·약화', '용암 커짐·화상 2', '작은 화산'],
};
function shortOf(id, fallback) { return SHORT[id] || fallback || ''; }

// '자세히 보기' 상태 (모든 창 공통, 기억함)
const Detail = {
  on: localStorage.getItem('tower.detail') === '1',
  set(v) {
    this.on = v; try { localStorage.setItem('tower.detail', v ? '1' : '0'); } catch (e) {}
    document.body.classList.toggle('detail', v);
    document.querySelectorAll('.detail-btn').forEach(b => b.textContent = v ? '간단히 ▴' : '자세히 보기 ▾');
    document.querySelectorAll('.overlay:not(.hidden)').forEach(el => { if (typeof fitOverlay === 'function') fitOverlay(el); });
  },
  btn() { return `<button class="detail-btn">${this.on ? '간단히 ▴' : '자세히 보기 ▾'}</button>`; },
};
document.addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('detail-btn')) { e.stopPropagation(); Detail.set(!Detail.on); } }, true);

// 스킬 아이콘 (assets/icon_skill_<id>.png) — 있는 기술만. 없으면 글자만 보임
const SKILL_ICON = { smash: 1, spin: 1, roll: 1, block: 1 };
function skillIconSrc(id) { return SKILL_ICON[id] ? `assets/icon_skill_${id}.png` : ''; }
function skillIconImg(id, cls) { const s = skillIconSrc(id); return s ? `<img class="${cls || 'ski'}" src="${s}" alt="">` : ''; }
