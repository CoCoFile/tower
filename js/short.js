// ============================================================
// short.js — 한 줄 요약 설명 (기본으로 보이는 글)
//  긴 설명(desc·udesc·pdesc·tiers.desc)은 '자세히 보기'를 누르면 보임
// ============================================================
const SHORT = {
  // ----- 장신구: 불꽃 칼날 -----
  flame_sheath: '공격 시 화상 부여', flame_edge: '공격 시 화염 추가 피해', heat_charm: '화염 피해 +30%',
  scorch_grip: '화상 적에게 치명 +12%', ember_spray: '공격 시 주변 적에게 화상 전이', blaze_will: '화상 적 다수 시 공속·이속 증가',
  flame_ward: '피격 시 공격자에게 화상', hell_brand: '스킬 적중 시 화염 취약 부여', sun_sword: '5회 공격마다 화염 범위 베기',
  // ----- 장신구: 점화·폭발 -----
  ignite_stone: '점화 활성화 · 점화 조건 완화', flame_band: '스킬 적중 시 화상 2중첩', coal_heart: '화상 적에게 피해 +15%',
  powder_pouch: '점화 범위·피해 증가', chain_fuse: '점화 시 주변에 화상 전이', pyre_neck: '처치 시 화상 전이',
  overheat_core: '화상·점화 피해 증가', flame_cycle: '점화 시 쿨타임 감소·HP 회복', crimson_chain: '점화 시 연쇄 점화',
  // ----- 장신구: 용암 장판 -----
  lava_boots: '회피 경로에 용암 생성', magma_gaunt: '스킬 대상 위치에 용암 생성', lava_flask: '용암 범위·지속시간 증가',
  boiling_blood: '용암 위 적 둔화·받는 피해 증가', lava_core: '용암 위에서 공격력·방어 증가', crater: '처치 시 그 자리에 용암',
  magma_armor: '용암 위에서 HP 재생', lava_wave: '용암 소멸 시 폭발 피해', volcano: '용암 중첩 시 화산 분출',
  phoenix_feather: '모든 화염 세트 +1 · 사망 시 1회 부활',
  // ----- 보스 장신구 -----
  hob_axe: 'Q 사용 시 충격파 + 기절', hob_skull: '처치 시 공격력 증가 (중첩)', hob_loincloth: '최대 HP 증가 · 받는 피해 감소',
  hob_horn: 'HP 50% 이하 시 함성 (기절·공격력 증가)', shaman_charm: '[T] 치유 토템 + 고블린 소환', fang_necklace: '처치 시 공속·이속 증가',
  shaman_robe: 'HP 40% 이하 시 보호막', skull_staff: '스킬 사용 시 마법탄 3발',
  // ----- 전사 기술 -----
  smash: '내려찍기 + 기절', spin: '주변 범위 베기', rage: 'HP 소모 강타', bloodwhirl: '흡혈 범위 베기',
  bash: '전방 강타 + 기절', shieldthrow: '방패 투척 (연쇄)', charge: '돌진 + 넉백', flurry: '4연타',
  roll: '회피 + 다음 평타 강화', breakthrough: '돌진 + 넉백', fortress: '무적 후 주변 넉백', slashdash: '회피하며 베기',
  block: '받는 피해 70% 감소 · 패링', warcry: '6초간 공격력 증가', counter: '방어 성공 시 자동 반격', duel: '대상 1명에게 주는 피해 증가',
};
// 계열 패시브 한 줄
const SHORT_PASSIVE = { w_basic: '쿨타임 감소', w_berserk: 'HP가 낮을수록 피해 증가', w_shield: '받는 피해 감소', w_glad: '연속 적중 시 피해 증가' };
// 묶음 콤보 단계 이름 (짧게)
const SHORT_TIER = {
  blade:  ['공격 시 화상', '화상 지속·화염 피해 증가', '화상 중첩 +1', '화염 범위 베기'],
  ignite: ['화상·점화 활성화', '점화 피해 증가', '자동 점화', '점화 범위 증가·연쇄'],
  lava:   ['주기적 용암 생성', '용암 지속·취약 부여', '용암 범위 증가·화상 2중첩', '주기적 화산 분출'],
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
