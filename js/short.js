// ============================================================
// short.js — 한 줄 요약 설명 (기본으로 보이는 글)
//  긴 설명(desc·udesc·pdesc·tiers.desc)은 '자세히 보기'를 누르면 보임
// ============================================================
const SHORT = {
  // ----- 혈교: 흡혈 (대가는 카드에 붉은 줄로 따로) -----
  blood_vein_needle: '흡혈 10%', blood_oath: '스킬 피해 +40% · 해방 피해 +30%', blood_fangs: '공격력 +25%',
  blood_madness_band: '잃은 HP만큼 공속·혈기 증가', blood_brazier: '처치 시 HP 6% 회복', blood_moon_cloak: '이동 +20% · 치명 +15% · 치명 흡혈 2배',
  blood_vein_contract: '레벨업 카드 +1장', blood_chalice: '흡혈 15% · 혈기 최대 +20%', blood_wolfgod_heart: '흡혈 세트 +2 · 죽음 대신 8초 불사',
  // ----- 혈교: 사교 -----
  cult_madness_pelt: '의식 게이지 30% 빠르게', cult_fang_necklace: '변신 중 공속 +20%', cult_bloody_mask: '변신 시 포효 · 흡수당 HP 회복',
  cult_beast_claw: '변신 중 평타 출혈', cult_moon_tattoo: '변신 지속 +3초', cult_frenzy_chain: '변신 중 처치 시 지속 +1초',
  cult_torn_vestment: '변신 끝 폭발 · 토한 소환물 강화', cult_wolfgod_tooth: '변신 기술 쿨 2배 빠르게', cult_crescent_staff: '사교 세트 +2 · 변신 형태 한 단계 위',
  cult_zealot_horn: '광신도 소환', cult_splitjaw_leash: '갈라진 늑대 2마리 소환', cult_cocoon_seed: '주기적 고치 → 괴생명체 부화',
  cult_chain_hook: '사슬꾼 소환 · 끌어와 묶기', cult_eye_priest_eye: '눈알 사제 소환 · 소환물 치유·강화', cult_twinhead_chain: '쌍두 변이체 소환 · 3연타',
  cult_statue_fragment: '석상 소환 · 적 도발', cult_horror_altar: '괴생명체 소환 · 촉수 묶기', cult_bell: '사교 세트 +2 · 주기적 소환물 광폭',
  cult_flesh_crown: '사교 세트 +2 · 소환물이 엉긴 짐승으로',
  // ----- 결속 -----
  bond_ember_knot: '적중 시 화상 +1', bond_lava_wick: '처치 자리에 작은 용암', bond_frost_core: '피격 시 공격자 한기 2',
  bond_wraith_coffin: '한기 최대 적 처치 시 얼음 해골', bond_storm_cell: '스킬 적중 시 확률로 작은 연쇄', bond_bolt_trail: '회피 후 스킬에 연쇄 번개',
  bond_flame_temper: '무구 공격에 화상 2', bond_lord_armory: '무구 공격에 한기 2', bond_frost_hammer: '강격 후 방어 +10',
  bond_thunder_anvil: '강격 시 과부하 -2초', bond_steam_heart: '화기·냉기 동조 · 증기 폭발', bond_spark_flint: '화기·뇌기 동조 · 연쇄에 화상',
  bond_volt_lich: '뇌기·냉기 동조 · 소환물 과부하',
  // ----- 장신구: 불꽃 칼날 -----
  flame_sheath: '평타 3번째마다 불꽃 베기', flame_edge: '공격 시 화기 추가 피해', heat_charm: '모든 화기 피해 강화',
  scorch_grip: '화상 적에게 치명 +12% · 치명 시 화상', ember_spray: '화상 전이 · 처치 시 화상 옮김', blaze_will: '주변 화상 적 수만큼 공속·이속',
  ash_mail: '화상 피해로 보호막', heated_blade: '같은 적 연타 시 화기 피해 누적', hell_brand: '스킬 적중 시 화기 저항 감소', sun_sword: '불꽃 칼날 +2 · 5회 공격마다 태양검',
  // ----- 장신구: 점화·폭발 -----
  ignite_stone: '점화 가능 · 적중 시 화상', flame_band: '스킬 적중 시 화상 2중첩', coal_heart: '주변 화상 적 1명당 방어 +8',
  powder_pouch: '점화 조건 완화 · 범위 증가', chain_fuse: '점화 시 주변에 화상 전이', pyre_neck: '처치 시 화상 전이',
  overheat_core: '화상 최대 중첩·피해 증가', flame_cycle: '점화 시 쿨타임 감소·HP 회복', crimson_chain: '점화 +2 · 점화 시 연쇄 점화',
  // ----- 장신구: 용암 장판 -----
  lava_boots: '회피 경로에 용암 생성', magma_gaunt: '스킬 대상 위치에 용암 생성', lava_flask: '주기적 용암 투척 · 용암 지속 증가',
  boiling_blood: '용암 위 적 둔화·받는 피해 증가', lava_core: '용암 위 방어·피해 증가 · 화기 파동', crater: '처치 시 그 자리에 용암',
  magma_armor: '용암 위에서 HP 재생', lava_wave: '용암 소멸 시 폭발 피해', volcano: '용암 +2 · 용암 겹침·발밑 용암 시 화산',
  phoenix_feather: '모든 화염 세트 +1 · 사망 시 1회 부활',
  // ----- 장신구: 절대영도 -----
  frost_ring: '적중 시 한기 · 한기 적에게 냉기 추가타', ice_crystal: '모든 냉기 피해 강화', chill_charm: '주기적 주변 한기 · 오라 범위 증가',
  freeze_stone: '깨짐 가능 · 적중 시 한기', icicle_pouch: '스킬 사용 시 고드름 3발', frost_mist: '한기 많은 적 주변에 한기 전이',
  ice_mail: '피격 시 공격자 한기 · 한기 적 근처 방어 +30', winter_king_ring: '깨짐 연쇄', absolute_zero: '절대영도 +2 · 받은 피해 저장 후 폭발',
  // ----- 장신구: 서리 군주 -----
  frost_tomb: '주기적 얼음 해골 · 망자 HP 증가', cold_crystal: '망자 공격에 한기 · 피해 증가', dead_chain: '망자 공격력 +30%',
  cold_soul: '한기 적 처치 시 확률로 망자', ice_banner: '망자 최대 수 +1', soul_harvest: '망자 처치 시 망자·내 HP 회복',
  frost_grip: '스킬 사용 시 쓰러진 적을 망자로', winter_scepter: '망자 공속·이속 증가 · 주변 한기', frost_crown: '서리 군주 +2 · 망자 +2 · 서리 기사',
  // ----- 장신구: 빙정 갑주 -----
  frost_gem: '주기적 결정 생성 · 반사 치명', quick_freeze: '회피 시 결정 생성 · 재생 빠르게', thick_ice: '피격 후 공격 시 냉기 반격',
  cold_breath: '반사 피해 +20%', crystal_absorb: '결정이 깨지면 다음 공격 냉기 추가', sharp_crystal: '반사 피해가 주변에도',
  firm_frost: '결정 2개 이상 시 반사 강화·한기', eternal_winter: '결정 가득 시 반사 1.5배 · 생성 시 한기', ice_prison: '빙정 갑주 +2 · 결정이 모두 깨지면 얼음 감옥',
  frost_horn: '모든 냉기 세트 +1 · [F] 맵 전체 한파',
  // ----- 장신구: 뇌기 -----
  volt_ring: '스킬 적중 시 뇌기 추가 피해', thunder_crystal: '모든 뇌기 피해 강화', capacitor: '과부하 가능 · 과부하 자주', insul_glove: '과부하 밖 스킬 뇌기 추가타 · 과부하 연장',
  hv_coil: '과부하 중 치명 시 낙뢰', short_circuit: '과부하 중 스킬 시 주변 스파크', static_cloak: '피격 시 과부하 앞당김 + 반격', rampage_circuit: '과부하 낙뢰가 연쇄 번개로', thunder_heart: '과부하 +2 · 스킬 쿨 확률 초기화',
  copper_neck: '스킬 첫 적중 작은 연쇄', conductor_ring: '스킬 3번마다 큰 연쇄', thunder_charm: '모든 뇌기 피해 강화', lightning_rod: '보스 뇌기 피해 증가 · 보스 우선',
  fork_bolt: '연쇄가 두 갈래로', residual_current: '연쇄 맞은 적 지속 피해', discharge_band: '연쇄 번개 한 번 더', storm_core: '연쇄 처치 시 새 연쇄', thunder_chain: '연쇄 번개 +2 · 튈수록 강해지는 연쇄',
  bolt_boots: '번개 돌진 가능 · 거리 증가', gale_feather: '돌진 경로에 번개 흔적', static_shoes: '회피 끝에 뇌기 방전', wind_cloak: '돌진 후 방어 +30',
  bolt_afterimage: '돌진 시작 자리 잔상 폭발', counter_bolt: '돌진 직후 평타 강화', sprint_instinct: '이동 중 공속 · 이동하면 평타 강화', thunder_breach: '돌진 거리 증가 · 기절', bolt_step: '질풍 +2 · 돌진에 맞은 적 연속 낙뢰',
  thunder_drum: '모든 뇌기 세트 +1 · [G] 폭풍',
  // ----- 장신구: 기예 · 무구 -----
  arms_sword: '7초마다 대상 주변을 크게 베고 출혈', arms_spear: '8초마다 관통 찌르기 · 깊은 상처', arms_axe: '9초마다 크게 회전 베기 · 둔화', arms_hammer: '10초마다 내려찍기 · 기절',
  strike_wrist: '강격 충격 피해 +20%', strike_gong: '강격 기절 +0.3초 · 기절 적 강격 피해 +25%', strike_wedge: '강격 시 앞으로 땅 갈라짐', strike_crusher: '강격 맞은 적 방어 -30',
  strike_boots: '강격 후 2초 방어 +30', strike_heart: '강격 처치 시 게이지 +5', strike_master: '강격 세트 +2 · 30% 대강격',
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
  blade:  ['적중 시 화상', '화기 속성 +10', '화기 속성 +10 · 화상 지속 증가', '화상 피해 증가 · 화상 +1'],
  ignite: ['점화 활성화 · 화상', '점화 피해 +10%', '점화 피해 +10% · 화상 적 취약', '자동 점화 · 연쇄 점화'],
  lava:   ['주기적 발밑 용암', '용암 지속 +1초', '용암 크기 +15%', '화산 분출 · 큰 용암 · 화상 2중첩'],
  zero:    ['한기 오라 · 깨짐', '냉기 속성 +10', '깨짐 피해 · 냉기 속성 +10', '대붕괴 · 오라 강화 · 서리 균열'],
  lord:    ['망자 소환 · 최대 2', '망자 최대 3', '망자 HP·공격력 +25%', '망자 폭발 · 보스 망자'],
  over:    ['자동 과부하 · 스킬 낙뢰', '뇌기 속성 +10', '과부하 연장 · 뇌기 속성 +10', '모든 공격 뇌기화 · 번개 메아리'],
  chain:   ['스킬 연쇄 번개', '연쇄 피해 +10%', '튀는 횟수 +1 · 연쇄 피해 +10%', '끝 폭발 · 같은 적에게 다시 튐'],
  gale:    ['번개 돌진', '회피 쿨 -15%', '돌진 피해 · 이속 증가', '착지 폭발 · 회피 충전 +1'],
  strike:  ['강격 활성화 · 충격 1000% + 기절', '강격 피해 +25%', '강격 피해 +25% · 기절 +0.2초', '대지 진동 · 보스 경직'],
  arms:    ['공명 (다른 무구 쿨 -1.5초)', '공격마다 방어 +8 (최대 3중첩)'],
  crystal: ['얼음 결정 2개 · 반사', '반사 피해 +10%', '결정 최대 3 · 반사 +10%', '깨질 때 파편 · 반사 확산'],
  vamp:    ['흡혈 8% · 혈기 저장 (대가: 회복 -30%)', '혈기 해방 (대가: 받는 피해 +5%)', '해방 후 공속·흡혈 강화 (대가: HP 감소)', '피의 광란 · 세트 대가 해제'],
  cult:    ['변신 · 소환물 흡수 · 길', '광전사 형태 · 길 효과', '대사제 형태 · 길 효과', '교주 형태 · 길 효과'],
};
// 지금 레벨 값을 보여 주는 짧은 설명 (강격 게이지 추가량)
const SHORT_FN = {
  arms_sword: p => `7초마다 크게 베기 ATK ${armsPct(p, 'sword', 3.0)}% · 출혈 초당 ${armsPct(p, 'sword', 0.25)}%`,
  arms_spear: p => `8초마다 관통 찌르기 ATK ${armsPct(p, 'spear', 3.8)}% · 깊은 상처 +${armsPct(p, 'spear', 0.15)}%`,
  arms_axe: p => `9초마다 회전 베기 ATK ${armsPct(p, 'axe', 2.8)}% · 둔화`,
  arms_hammer: p => `10초마다 내려찍기 ATK ${armsPct(p, 'hammer', 4.5)}% · 기절 1초`,
  strike_weight: p => `스킬 적중 시 게이지 +${strikeGainOf(p, 'strikeWeight', STRIKE.weight, 'strike_weight')}`,
  strike_band: p => `피격 시 게이지 +${strikeGainOf(p, 'strikeBand', STRIKE.band, 'strike_band')}`,
};
function shortOf(id, fallback) { return (SHORT_FN[id] && typeof G !== 'undefined' && G.player ? SHORT_FN[id](G.player) : SHORT[id]) || fallback || ''; }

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
