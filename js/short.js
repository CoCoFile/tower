// ============================================================
// short.js — 한 줄 요약 설명 (기본으로 보이는 글)
//  긴 설명(desc·udesc·pdesc·tiers.desc)은 '자세히 보기'를 누르면 보임
// ============================================================
const SHORT = {
  // ----- 장신구: 불꽃 칼날 -----
  flame_sheath: '공격 시 화상 부여', flame_edge: '공격 시 화기 추가 피해', heat_charm: '모든 화기 피해 강화',
  scorch_grip: '화상 적에게 치명 +12%', ember_spray: '공격 시 주변 적에게 화상 전이', blaze_will: '화상 적 다수 시 공속·이속 증가',
  flame_ward: '피격 시 공격자에게 화상', hell_brand: '스킬 적중 시 화기 저항 감소', sun_sword: '5회 공격마다 대상에게 태양검 낙하',
  // ----- 장신구: 점화·폭발 -----
  ignite_stone: '점화 활성화 · 점화 조건 완화', flame_band: '스킬 적중 시 화상 2중첩', coal_heart: '화상 적에게 피해 +15%',
  powder_pouch: '점화 범위·피해 증가', chain_fuse: '점화 시 주변에 화상 전이', pyre_neck: '처치 시 화상 전이',
  overheat_core: '화상·점화 피해 증가', flame_cycle: '점화 시 쿨타임 감소·HP 회복', crimson_chain: '점화 시 연쇄 점화',
  // ----- 장신구: 용암 장판 -----
  lava_boots: '회피 경로에 용암 생성', magma_gaunt: '스킬 대상 위치에 용암 생성', lava_flask: '용암 범위·지속시간 증가',
  boiling_blood: '용암 위 적 둔화·받는 피해 증가', lava_core: '용암 위에서 공격력·방어 증가', crater: '처치 시 그 자리에 용암',
  magma_armor: '용암 위에서 HP 재생', lava_wave: '용암 소멸 시 폭발 피해', volcano: '용암 중첩 시 화산 분출',
  phoenix_feather: '사망 시 1회 부활 + 폭발',
  // ----- 장신구: 절대영도 -----
  frost_ring: '오라 안 적 지속 냉기 피해', ice_crystal: '모든 냉기 피해 강화', chill_charm: '한기 오라 범위 증가',
  freeze_stone: '깨짐 조건 완화', icicle_pouch: '스킬 사용 시 고드름 3발', frost_mist: '한기 많은 적 주변에 한기 전이',
  ice_mail: '피격 시 공격자에게 한기 · 받는 피해 감소', winter_king_ring: '깨짐 피해·빙결 시간 증가', absolute_zero: '깨짐 활성화 · 받은 피해 저장 후 폭발',
  // ----- 장신구: 서리 군주 -----
  frost_tomb: '망자 HP +30%', cold_crystal: '모든 냉기 피해 강화', dead_chain: '망자 공격력 +30%',
  cold_soul: '얼음 해골 소환 간격 감소', ice_banner: '망자 최대 수 +1', soul_harvest: '망자 처치 시 망자·내 HP 회복',
  frost_grip: '스킬 사용 시 쓰러진 적을 망자로', winter_scepter: '망자 공속·이속 증가 · 주변 한기', frost_crown: '망자 +2 · 쓰러진 망자 부활',
  // ----- 장신구: 빙정 갑주 -----
  frost_gem: '얼음 결정 최대 +1', quick_freeze: '얼음 결정 재생 빠르게', thick_ice: '얼음 결정 임시 체력 증가',
  cold_breath: '모든 냉기 피해 강화', crystal_absorb: '결정이 깨질 때 HP 회복', sharp_crystal: '반사 피해가 주변에도',
  firm_frost: '결정 3개 이상 시 방어 증가', eternal_winter: '결정 가득 시 반사 1.5배 · 생성 시 한기', ice_prison: '결정이 모두 깨지면 얼음 감옥',
  frost_horn: '[F] 맵 전체 한파',
  // ----- 장신구: 뇌기 -----
  volt_ring: '스킬 적중 시 뇌기 추가 피해', thunder_crystal: '모든 뇌기 피해 강화', capacitor: '과부하 간격 감소', insul_glove: '과부하 지속 시간 증가',
  hv_coil: '과부하 중 치명 증가', short_circuit: '과부하 중 스킬 시 주변 스파크', static_cloak: '피격 시 과부하 앞당김 + 반격', rampage_circuit: '과부하 낙뢰 강화', thunder_heart: '과부하 중 스킬 쿨 확률 초기화',
  copper_neck: '연쇄 횟수 +1', conductor_ring: '연쇄 거리 증가', thunder_charm: '모든 뇌기 피해 강화', lightning_rod: '연쇄가 보스 우선 · 보스 피해 증가',
  fork_bolt: '연쇄가 두 갈래로', residual_current: '연쇄 맞은 적 지속 피해', discharge_band: '연쇄 번개 한 번 더', storm_core: '연쇄 번개 피해 증가', thunder_chain: '튈수록 강해지는 연쇄 + 낙뢰',
  bolt_boots: '돌진 거리 증가', gale_feather: '회피 쿨타임 감소', static_shoes: '이동 시 회피 쿨 감소', wind_cloak: '돌진 무적 시간 증가',
  bolt_afterimage: '돌진 시작 자리 잔상 폭발', counter_bolt: '돌진 직후 평타 강화', sprint_instinct: '이동 중 공속 증가', thunder_breach: '돌진 거리 증가 · 기절', bolt_step: '돌진에 맞은 적에게 연속 낙뢰',
  thunder_drum: '[G] 폭풍 (공속·이속·쿨 가속)',
  // ----- 보스 장신구 -----
  hob_axe: 'Q 사용 시 충격파 + 기절', hob_skull: '처치 시 공격력 증가', hob_loincloth: '최대 HP 증가 · 받는 피해 감소',
  hob_horn: 'HP 50% 이하 시 함성', shaman_charm: '[T] 10초 동안 HP 지속 회복', fang_necklace: '처치 시 공속·이속 증가',
  shaman_robe: 'HP 50% 이하 시 보호막', skull_staff: '스킬 사용 시 마법탄 5발',
  // ----- 전사 기술 -----
  smash: '도약해 내려찍어 넓게 먹 폭발', spin: '사라져 주변을 먹 획으로 한 번에 벰', rage: 'HP 소모 강타', bloodwhirl: '흡혈 범위 베기',
  bash: '전방 강타 + 기절', shieldthrow: '방패 투척', charge: '돌진 + 넉백', flurry: '4연타',
  gust: '부채꼴 바람 + 적 몰아 모음', petal: '꽃잎 바람이 적을 쫓아가며 벰', snake_dancer_dodge: '빠르게 미끄러져 회피', molt: '허물을 미끼로 두고 빠짐',
  roll: '회피 + 다음 평타 강화', breakthrough: '돌진 + 넉백', fortress: '무적 후 주변 넉백', slashdash: '회피하며 베기',
  mukhyang: '먹 안개 속 적이 받는 피해 증가', block: '받는 피해 70% 감소 · 패링', warcry: '6초간 공격력 증가', counter: '방어 성공 시 자동 반격', duel: '대상 1명에게 주는 피해 증가',
};
// 계열 패시브 한 줄
const SHORT_PASSIVE = { w_basic: '쿨타임 감소', w_berserk: 'HP가 낮을수록 피해 증가', w_shield: '받는 피해 감소', w_glad: '연속 적중 시 피해 증가' };
// 묶음 콤보 단계 이름 (짧게)
const SHORT_TIER = {
  blade:  ['공격 시 화상', '화상 지속 · 화기 속성 +20', '화상 중첩 +1', '화기 범위 베기'],
  ignite: ['화상·점화 활성화', '점화 피해 증가', '자동 점화', '점화 범위 증가·연쇄'],
  lava:   ['주기적 용암 생성', '용암 지속·취약 부여', '용암 범위 증가·화상 2중첩', '주기적 화산 분출'],
  zero:    ['한기 오라 · 냉기 속성 +20', '깨짐', '오라 강화 · 서리 균열', '대붕괴 (깨짐 강화)'],
  lord:    ['망자 소환', '망자 최대 3 · 강화', '망자 최대 4 · 사망 시 폭발', '보스 망자 부활'],
  over:    ['자동 과부하 · 스킬 낙뢰', '낙뢰 강화 · 과부하 자주', '모든 공격 뇌기화 · 피해 증가', '과부하 연장 · 번개 메아리'],
  chain:   ['스킬 연쇄 번개', '연쇄 강화 · 횟수 증가', '연쇄 끝 폭발', '같은 적에게 다시 튐'],
  gale:    ['번개 돌진', '회피 쿨 감소 · 이속 증가', '회피 충전 +1', '돌진 착지 폭발'],
  crystal: ['얼음 결정 2개 · 반사 · 주변 한기로 재생', '결정 최대 4 · 재생 빠르게', '반사 40% · 반사에 한기', '결정 최대 6 · 깨질 때 파편'],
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

// 스킬 아이콘 (assets/skills/<id>.png) — 있는 기술만. 없으면 글자만 보임
const SKILL_ICON = { smash: 1, spin: 1, roll: 1, block: 1, mukhyang: 1, gust: 1, petal: 1, slide: 1, molt: 1 };
function skillIconSrc(id) { return SKILL_ICON[id] ? vurl(`assets/skills/${id}.png`) : ''; }
function skillIconImg(id, cls) { const s = skillIconSrc(id); return s ? `<img class="${cls || 'ski'}" src="${s}" alt="">` : ''; }
