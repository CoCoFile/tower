// ============================================================
// accessory.js — 장신구(레벨업 보상) + 속성 콤보
//  p.accs = [장신구 id...]  같은 속성 2/4/6개에서 단계별 효과
// ============================================================

const ACC_BY_ID = {};
for (const a of ACCESSORIES.concat(BOSS_ITEMS)) ACC_BY_ID[a.id] = a;
// 장신구 아이콘 (assets/items/<id>.png, 원본 art/items/fire/)
const ACC_ICON_IDS = ['flame_sheath', 'flame_edge', 'heat_charm', 'scorch_grip', 'ember_spray', 'blaze_will', 'ash_mail', 'heated_blade', 'hell_brand', 'sun_sword',
  'ignite_stone', 'flame_band', 'coal_heart', 'powder_pouch', 'chain_fuse', 'pyre_neck', 'overheat_core', 'flame_cycle', 'crimson_chain',
  'lava_boots', 'magma_gaunt', 'lava_flask', 'boiling_blood', 'lava_core', 'crater', 'magma_armor', 'lava_wave', 'volcano', 'phoenix_feather',
  // 냉기 (원본 art/items/ice/)
  'frost_ring', 'ice_crystal', 'chill_charm', 'freeze_stone', 'icicle_pouch', 'frost_mist', 'ice_mail', 'winter_king_ring', 'absolute_zero',
  'frost_tomb', 'cold_crystal', 'dead_chain', 'cold_soul', 'ice_banner', 'soul_harvest', 'frost_grip', 'winter_scepter', 'frost_crown',
  'frost_gem', 'quick_freeze', 'thick_ice', 'cold_breath', 'crystal_absorb', 'sharp_crystal', 'firm_frost', 'eternal_winter', 'ice_prison', 'frost_horn',
  // 뇌기 (원본 art/items/volt/)
  'volt_ring', 'thunder_crystal', 'capacitor', 'insul_glove', 'hv_coil', 'short_circuit', 'static_cloak', 'rampage_circuit', 'thunder_heart',
  'copper_neck', 'conductor_ring', 'thunder_charm', 'lightning_rod', 'fork_bolt', 'residual_current', 'discharge_band', 'storm_core', 'thunder_chain',
  'bolt_boots', 'gale_feather', 'static_shoes', 'wind_cloak', 'bolt_afterimage', 'counter_bolt', 'sprint_instinct', 'thunder_breach', 'bolt_step', 'thunder_drum',
  // 기예 · 무구 (원본 art/items/arms/sheet.png 3×3, 자르기 tools/arms_icons.py)
  'arms_sword', 'arms_spear', 'arms_axe', 'arms_hammer',   // 12-17 개편 3: 방패·숫돌·표식·열쇠·백병의 주인 삭제 (아이콘 파일은 남겨 둠)
  // 기예 · 강격 (원본 art/items/strike/sheet.png 3×3, 자르기 tools/strike_icons.py)
  'strike_wrist', 'strike_weight', 'strike_band', 'strike_gong', 'strike_wedge', 'strike_crusher', 'strike_boots', 'strike_heart', 'strike_master',
  // 결속 (원본 art/items/bond/, 128×128 도트)
  'bond_ember_knot', 'bond_lava_wick', 'bond_frost_core', 'bond_wraith_coffin', 'bond_storm_cell', 'bond_bolt_trail', 'bond_flame_temper', 'bond_lord_armory',
  'bond_frost_hammer', 'bond_thunder_anvil', 'bond_steam_heart', 'bond_spark_flint', 'bond_volt_lich',
  // 혈교 · 흡혈 (원본 art/items/blood/) · 사교 (원본 art/items/cult/)
  'blood_vein_needle', 'blood_oath', 'blood_fangs', 'blood_madness_band', 'blood_brazier', 'blood_moon_cloak', 'blood_vein_contract', 'blood_chalice', 'blood_wolfgod_heart', 'cult_madness_pelt', 'cult_fang_necklace', 'cult_bloody_mask', 'cult_beast_claw', 'cult_moon_tattoo', 'cult_frenzy_chain', 'cult_torn_vestment', 'cult_wolfgod_tooth', 'cult_crescent_staff', 'cult_zealot_horn', 'cult_splitjaw_leash', 'cult_cocoon_seed', 'cult_chain_hook', 'cult_eye_priest_eye', 'cult_twinhead_chain', 'cult_statue_fragment', 'cult_horror_altar', 'cult_bell', 'cult_flesh_crown'];
// 그림이 아직 없는 새 장신구는 비슷한 그림을 임시로 (assets/items/<id>.png가 생기면 이 줄에서 빼면 됨)
const ACC_TEMP_ICON = { ash_mail: 'assets/items/flame_ward.png', heated_blade: 'assets/items/flame_edge.png' };
for (const id of ACC_ICON_IDS) if (ACC_BY_ID[id] && !ACC_BY_ID[id].icon) ACC_BY_ID[id].icon = ACC_TEMP_ICON[id] || `assets/items/${id}.png`;
// 2026-12-16 장신구 개편: 없어진 장신구 → 이어받는 장신구 (저장된 숙련·도감·시작 숙련 장신구). 남은 id는 아래 accOk로 무시
const ACC_RENAMED = { flame_ward: 'ash_mail' };
function accOk(id) { return !!ACC_BY_ID[id]; }
// 고유 효과를 가진 보스 장신구 (없으면 null)
function uniqueItem(p, key) {
  for (const id of p.accs || []) if (ACC_BY_ID[id].unique === key) return ACC_BY_ID[id];
  return null;
}

// 장신구 레벨 = 같은 장신구를 몇 번 골랐나 (p.accs에 같은 id가 그 수만큼, 최대 ACC_MAX_LV)
//  고유 효과 위력 fxLv = 1 + 0.25×(레벨-1) → Lv1 ×1 · Lv5 ×2 (가진 게 없으면 0) / 기본 능력치는 레벨마다 +50%
//  세트 개수·장신구 칸은 종류로만 셈 (레벨은 안 셈)
const ACC_MAX_LV = 5, ACC_FX_STEP = 0.25, ACC_STAT_STEP = 0.5;
// 레어도별 최대 레벨 (2026-12-08): 일반 5 · 레어 4 · 영웅 3 · 시그니처 2 — 최대 레벨이면 고유 효과 ×2, 능력치 ×3 (낮은 최대 레벨일수록 한 번에 많이 오름)
const ACC_MAX_BY_RARITY = { common: 5, rare: 4, epic: 3, sig: 2 };
function accMaxLv(a) { return a.boss ? 1 : (ACC_MAX_BY_RARITY[a.rarity] || ACC_MAX_LV); }
function accFxStep(a) { const m = accMaxLv(a); return m > 1 ? 1 / (m - 1) : 0; }
function accStatStep(a) { const m = accMaxLv(a); return m > 1 ? 2 / (m - 1) : 0; }
function fxLvl(p, fx) {
  let n = 0;
  for (const id of p.accs || []) if (accOk(id) && ACC_BY_ID[id].fx === fx) n++;
  return n;
}
const FX_ACC = {}; for (const a of ACCESSORIES) if (a.fx && (!FX_ACC[a.fx] || ACTIVE_ELEMENTS.includes(a.el))) FX_ACC[a.fx] = a;
function fxLv(p, fx) { const n = fxLvl(p, fx); return n ? (1 + (FX_ACC[fx] ? accFxStep(FX_ACC[fx]) : ACC_FX_STEP) * (n - 1)) * mastMul(p, FX_ACC[fx]) : 0; }
// 장신구 숙련 (2026-12-09 개편): 고유 효과에 곱연산 +15%/단계 (판 시작 때 p.mast에 복사)
function mastPct(n) { return Math.max(0, (n || 0) - 1) * MASTERY_FX; }   // 숙련 1단계는 0%
function mastMul(p, a) { return a && p && p.mast && p.mast[a.id] ? 1 + mastPct(p.mast[a.id]) : 1; }
function lvPow(n, a) { return n ? 1 + (a ? accFxStep(a) : ACC_FX_STEP) * (n - 1) : 0; }
function hasFx(p, fx) { return fxLvl(p, fx) > 0; }
function rndN(n) { const f = Math.floor(n); return f + (Math.random() < n - f ? 1 : 0); }   // 소수 중첩은 확률로 반올림
// 개수 효과 (2026-12-16 사용자: 확률 반올림) — base × fxLv(레벨·숙련 배율)가 소수면 그 확률로 +1
//  fxN: 그때그때 굴림 (고드름 수·연쇄 횟수처럼 한 번 쓰고 끝나는 것)
//  fxCap: 최대치처럼 계속 보는 값 → 배율이 바뀔 때만 한 번 굴려 기억 (매 프레임 바뀌지 않게)
function fxN(p, fx, base) { const v = (base || 1) * fxLv(p, fx); return v ? rndN(v) : 0; }
function fxCap(p, fx, base) {
  const v = (base || 1) * fxLv(p, fx); if (!v) return 0;
  const c = (p.capRoll || (p.capRoll = {}))[fx];
  if (c && c.v === v) return c.n;
  const n = rndN(v); p.capRoll[fx] = { v, n }; return n;
}
// 망자 HP 보너스 예외: 레벨·숙련 배율을 그대로 안 쓰고, 최대 레벨 + 최대 숙련(×2.9)에서 1.5배가 되게 완만하게
function softLv(v) { return v ? 1 + (v - 1) * 0.5 / 1.9 : 0; }
function accLv(p, id) { return (p.accs || []).filter(x => x === id).length; }

// 콤보 묶음: 화염·냉기는 세트(line)별, 다른 속성은 속성별
function groupOf(a) { return a.line || a.el; }
function setLine(g) { return ALL_LINES[g] || null; }   // 화염·냉기·뇌기·기예 세트 전부 (config.js SET_GROUPS)
function comboDef(g) { return setLine(g) || ELEMENTS[g]; }
// '모든 ○○ 세트 +1' 장신구 (불사조 깃털 = 화염, 혹한의 뿔피리 = 냉기) → 그 속성 세트 목록
//  결속 장신구(a.lines)도 같은 방식: 그 두 세트 목록 (세트 셈·카드 그림·교체 비교가 그대로 동작)
function allLines(a) { return a.allFire ? FIRE_LINES : a.allIce ? ICE_LINES : a.allVolt ? VOLT_LINES : a.lines ? bondLines(a) : null; }
function bondLines(a) { if (!a._lines) { a._lines = {}; for (const g of a.lines) a._lines[g] = ALL_LINES[g]; } return a._lines; }
// 이 장신구가 세트 g의 개수에 들어가나
function countsFor(a, g) { const L = allLines(a); return groupOf(a) === g || (!!L && !!L[g]); }
// 이 장신구가 바꾸는 세트들
function groupsOf(a) { const L = allLines(a); return L ? Object.keys(L) : [groupOf(a)]; }
// 세트 개수에 더하는 수: 자기 세트 시그니처 2, 같은 세트 1, '모든 ○○ 세트 +1' 공용 1 (2026-12-16 시그 +2)
function setWeight(a, g) { if (!a) return 0; if (groupOf(a) === g) return a.sig ? 2 : 1; const L = allLines(a); return L && L[g] ? 1 : 0; }
// 종류만 셈 (레벨은 안 셈). 결속은 세트마다 먼저 얻은 BOND.maxPerSet(2)개까지만 셈 (3개째부터 그 세트엔 안 셈, 효과는 작동)
function comboCount(p, g) {
  let n = 0, b = 0;
  for (const id of new Set(p.accs || [])) {
    if (!accOk(id)) continue;
    const a = ACC_BY_ID[id], w = setWeight(a, g); if (!w) continue;
    if (a.bond) { if (b < BOND.maxPerSet) { b++; n += w; } } else n += w;
  }
  return n;
}
function bondCountIn(p, g) { let b = 0; for (const id of new Set(p.accs || [])) if (accOk(id) && ACC_BY_ID[id].bond && ACC_BY_ID[id].lines.includes(g)) b++; return Math.min(b, BOND.maxPerSet); }   // "결속 1/2"
function normalCount(p, g) { return [...new Set(p.accs || [])].filter(id => accOk(id) && !ACC_BY_ID[id].bond).reduce((n, id) => n + setWeight(ACC_BY_ID[id], g), 0); }   // 결속 빼고 (결속 카드 등장 조건)
function comboTier(p, g) { const n = comboCount(p, g); return comboDef(g).tiers.filter(t => n >= t.n).length; }

function elemCount(p, el) {
  let n = 0;
  for (const id of p.accs || []) if (ACC_BY_ID[id].el === el) n++;
  return n;
}
// 속성 콤보 단계 (0~3)
function elemTier(p, el) {
  const n = elemCount(p, el);
  return ELEMENTS[el].tiers.filter(t => n >= t.n).length;
}

function accStatText(a) {
  return Object.entries(a.stat).map(([k, v]) => ACC_STAT_TEXT[k](v)).join(', ');
}

// 장신구 획득: 기본 능력치 + 콤보 단계가 막 열렸으면 알림
function addAccessory(p, id) {
  const a = ACC_BY_ID[id], gs = groupsOf(a).filter(g => comboDef(g) && comboDef(g).tiers), before = gs.map(g => comboTier(p, g));
  if (p === G.player) Codex.getItem(id);
  const lvBefore = accLv(p, id);
  p.accs = (p.accs || []).concat(id);
  addAccStat(p, a.stat, lvBefore ? accStatStep(a) : 1);       // 레벨업이면 기본 능력치 (최대 레벨에 ×3)
  if (!lvBefore) masteryBonus(p, id);
  if (lvBefore) {
    addText(p, `${a.name} Lv${lvBefore + 1}`, (RARITY[a.rarity] || RARITY.common).color || '#ffd23f', true, -50);
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.5, color: '#ffd23f', r: 1.2 });
  }
  gs.forEach((g, i) => {
  const after = comboTier(p, g), E = comboDef(g);
  if (after > before[i]) {
    if (a.el === 'nature' && after === 1) { const add = Math.round(p.maxHp * 0.12); p.maxHp += add; p.hp += add; }
    addText(p, `${E.name} 세트 효과 ${after}단계`, E.color, true, -50);
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.7, color: E.color, r: 1.6 });
    spawnParticles(p.x, p.y, { n: 18, color: E.color, speed: 2.5, up: 3, life: 0.7 });
  }
  });
  codexAccProgress(p);                                         // 업적: 최대 레벨·세트 8개
}

// ---------------- 칸 제한 (영구 강화) ----------------
// 레벨업 장신구는 장신구 칸(p.accSlots), 보스 드랍은 장비 칸(META.EQUIP_SLOTS) — 따로 셈
function isEquip(id) { return !!ACC_BY_ID[id].boss; }
// 이름 옆 레벨 표시: 세트처럼 칸으로 — 최대 레벨만큼 칸, 지금 레벨 채움, 고르는 중이면 오를 칸이 반짝 (보스 장비는 표시 안 함)
function accLvPips(n, M, up) {
  let s = '';
  for (let k = 1; k <= M; k++) s += `<i class="${k <= n ? 'on' : up && k === n + 1 ? 'new' : ''}"></i>`;
  return s;
}
function accLvUp(p, a, choosing) {
  if (a.boss) return '';
  const n = accLv(p, a.id), M = accMaxLv(a);
  if (choosing === false) return ` <span class="lvpips" title="Lv${n}/${M}">${accLvPips(n, M, false)}${n ? `<b>Lv${n}</b>` : ""}</span>`;
  if (!n) return ` <span class="lvpips">${accLvPips(0, M, true)}<b class="new">NEW</b></span>`;
  return ` <span class="lvpips">${accLvPips(n, M, true)}<b>Lv${n} → ${n + 1}${n + 1 >= M ? ' 최대' : ''}</b></span>`;
}
function accLvLine(p, a) {
  const n = accLv(p, a.id), M = accMaxLv(a), k = x => `×${lvPow(x, a).toFixed(2).replace(/\.?0+$/, '')}`, s = x => `+${Math.round(accStatStep(a) * (x - 1) * 100)}%`;
  const ms = p && p.mast && mastPct(p.mast[a.id]) ? ` · 숙련 +${Math.round(mastPct(p.mast[a.id]) * 100)}%` : '';
  return n ? `Lv${n}/${M} · 효과 ${k(n)} · 능력치 ${s(n)}${ms}` : `Lv0/${M}`;
}
function accList(p) { return [...new Set(p.accs || [])].filter(id => !isEquip(id)); }   // 종류 (레벨은 accLv)
function equipList(p) { return [...new Set(p.accs || [])].filter(isEquip); }
function slotsOf(p, equip) { return equip ? (p.equipSlots || META.EQUIP_SLOTS) : (p.accSlots || 99); }
function slotsFull(p, equip) { return (equip ? equipList(p) : accList(p)).length >= slotsOf(p, equip); }
function addAccStat(p, s, k) {
  if (s.atk) p.atk += s.atk * k;
  if (s.def) p.def += s.def * k;
  if (s.hp) { p.maxHp += s.hp * k; if (k > 0) p.hp += s.hp * k; else p.hp = Math.max(1, Math.min(p.hp, p.maxHp)); }
  if (s.crit) p.crit += s.crit * k;
  if (s.atkSpd) p.atkSpd = k > 0 ? p.atkSpd * (1 + s.atkSpd * k) : p.atkSpd / (1 - s.atkSpd * k);
  if (s.spd) p.spd = k > 0 ? p.spd * (1 + s.spd * k) : p.spd / (1 - s.spd * k);
  for (const key of ['skillDmg', 'cdRed', 'lifesteal', 'regen', 'fireAtk', 'iceAtk', 'voltAtk']) if (s[key]) p[key] = (p[key] || 0) + s[key] * k;
}
// 장신구·장비 버리기: 레벨째 통째로, 기본 능력치 되돌림 (고유 효과는 보유 여부로 판정하므로 자동으로 꺼짐)
function removeAccessory(p, id) {
  const n = accLv(p, id);
  if (!n) return;
  p.accs = p.accs.filter(x => x !== id);
  const s = ACC_BY_ID[id].stat;
  for (let i = 0; i < n; i++) addAccStat(p, s, -(i ? accStatStep(ACC_BY_ID[id]) : 1));
}
// 자동 교체: 가진 것 중 가장 덜 중요한 것 (null = 새 것을 버림)
function accValue(p, id, extra) {
  const a = ACC_BY_ID[id];
  const rk = { common: 0, rare: 1.5, epic: 3, sig: 5 }[a.rarity] || 0;
  return (isEquip(id) ? 0 : Math.max(...groupsOf(a).map(g => comboCount(p, g))) * 2 + (extra || 0) + (accLv(p, id) - 1) * 1.5) + rk;
}
function autoSwapOut(p, newId) {
  if (!isEquip(newId) && autoSets().length) {             // 노리는 세트가 정해져 있으면 버릴 순서대로
    const list = accList(p); if (!list.length) return null;
    const A = ACC_BY_ID[newId], cand = list.slice().sort((x, y) => cmpKey(discardKey(p, x), discardKey(p, y)))[0], C = ACC_BY_ID[cand], k = discardKey(p, cand);
    if (accNeeded(A)) {
      if (!k[0] || !k[1] || !k[2]) return cand;                             // 필요 없는 것 · 빼도 단계 안 떨어지는 것 · 8개 넘친 것
      return accPrio(C) > accPrio(A) ? cand : null;                         // 더 낮은 순위 세트 것과만 바꿈
    }
    return !k[0] && (RARITY_RANK[A.rarity] || 0) > (RARITY_RANK[C.rarity] || 0) ? cand : null;   // 필요 없는 새 것은 더 낮은 레어도의 필요 없는 것과만
  }
  const list = isEquip(newId) ? equipList(p) : accList(p);
  let worst = null, ws = 1e9;
  for (const id of list) { const v = accValue(p, id, -2); if (v < ws) { ws = v; worst = id; } }   // 자기 자신은 묶음 수에서 빼고
  return worst && accValue(p, newId) > ws ? worst : null;
}

// 레벨업 선택지 3개: 켜진 속성(ACTIVE_ELEMENTS)만. 가진 장신구도 다시 나옴(→ 강화), 최대 레벨이면 제외
//  가장 많이 모은 속성 하나는 우선 끼워 줌 (콤보 노리기 쉽게). 희귀·시그니처는 잘 안 나옴
function rollAccChoices(p) {
  const owned = p.accs || [];
  const rare = Story.on('gold');   // 시그니처·공용(불사조·뿔피리·북)은 20층 고블린 킹을 쓰러뜨린 다음 판부터
  const blood = Story.on('bloodcult');   // 혈교(흡혈·사교)는 50층 피의 대사제를 쓰러뜨린 다음 판부터
  const pool = ACCESSORIES.filter(a => ACTIVE_ELEMENTS.includes(a.el) && (a.el !== 'blood' || blood) && owned.filter(x => x === a.id).length < accMaxLv(a)
    && (rare || !(a.rarity === 'sig' || a.allFire || a.allIce || a.allVolt))).concat(bondPool(p));   // 결속: 55층 해금 후 + 두 세트 중 하나가 일반 장신구 2개 이상
  const w = a => (RARITY[a.rarity] || RARITY.common).weight * (a.rarity && a.rarity !== 'common' ? 1 + (p.luck || 0) : 1) * (a.cross ? BOND.cross.weight : 1);   // 행운 강화 · 교차 결속 절반
  const pick = list => {
    let r = Math.random() * list.reduce((s, a) => s + w(a), 0);
    for (const a of list) { r -= w(a); if (r <= 0) return a; }
    return list[list.length - 1];
  };
  const out = [];
  const groups = [...new Set(pool.map(groupOf))].filter(g => g !== 'bond');
  const counts = groups.map(g => [g, comboCount(p, g)]).filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]);
  const tgt = G.accAuto ? autoSets().find(g => comboCount(p, g) < 8) : null;   // 오토 설정이 있으면 우선순위 높은 세트(8개 전)를 몰아줌
  if ((tgt || counts.length) && Math.random() < (p.focus || 0)) {   // 세트 집중 (소모품 집중의 부적 1~3개, 20/40/60%)
    // 2026-12-17: 등급을 먼저 굴림 — 풀 전체에서 등급 가중치(행운 포함)로 한 장 뽑아 그 등급을 정하고,
    //  주력 세트 안에서 그 등급 장신구만 골라 뽑음. 그 등급이 없으면 집중 실패 → 그 칸은 아래 일반 카드로
    const rar = pick(pool).rarity || 'common';
    const fav = pool.filter(a => groupsOf(a).includes(tgt || counts[0][0]) && (a.rarity || 'common') === rar);   // 결속은 두 세트 모두의 카드
    if (fav.length) out.push(pick(fav));
  }
  while (out.length < (p.cardN || 3) + vampCards(p)) {   // 핏줄 계약서 +1
    const left = pool.filter(a => !out.includes(a));
    if (!left.length) break;
    out.push(pick(left));
  }
  return out.sort(() => Math.random() - 0.5);
}
// 결속 카드 후보: 해금(Story 'bond') + 두 세트 중 하나라도 일반 장신구로 BOND.needSet개 이상 + 교차 결속은 하나만
function bondPool(p) {
  if (typeof Story === 'undefined' || !Story.on('bond')) return [];
  const owned = p.accs || [], crossOwned = owned.some(id => accOk(id) && ACC_BY_ID[id].cross);
  return ACCESSORIES.filter(a => a.bond && owned.filter(x => x === a.id).length < accMaxLv(a)
    && a.lines.some(g => normalCount(p, g) >= BOND.needSet)
    && !(a.cross && crossOwned && !owned.includes(a.id)));
}
// ---------------- 오토 장신구 설정 (2026-12-08): 노릴 세트 최대 3개 + 우선순위 ----------------
// localStorage tower.autoSets = ['blade','ignite','lava'] (앞일수록 우선). 비어 있으면 예전 방식
const AUTO_SETS_MAX = 3;
function autoSets() { try { const a = JSON.parse(localStorage.getItem('tower.autoSets') || '[]'); return Array.isArray(a) ? a.filter(g => setLine(g)).slice(0, AUTO_SETS_MAX) : []; } catch (e) { return []; } }
function setAutoSets(a) { try { localStorage.setItem('tower.autoSets', JSON.stringify(a.slice(0, AUTO_SETS_MAX))); } catch (e) {} }
function setPrio(g) { return autoSets().indexOf(g); }                                  // 0 = 1순위, -1 = 안 노림
function accPrio(a) { const ps = groupsOf(a).map(setPrio).filter(i => i >= 0); return ps.length ? Math.min(...ps) : -1; }   // 이 장신구가 들어가는 노리는 세트 중 가장 높은 순위
function accNeeded(a) { return accPrio(a) >= 0; }
const RARITY_RANK = { common: 0, rare: 1, epic: 2, sig: 3 };
// 고르기: 노리는 세트 카드 → (없으면) 다시 뽑기 → (그것도 없으면) 레어도 높은 것. 반환 'reroll' / 'skip' / 장신구
function autoNoBlood() { try { return localStorage.getItem('tower.autoNoBlood') === '1'; } catch (e) { return false; } }   // 오토: 혈교 장신구 고르지 않기
function autoPickAcc(p, choices) {
  if (autoNoBlood()) { const ok = choices.filter(a => a.el !== 'blood'); if (!ok.length) return (p.rerolls || 0) > 0 ? 'reroll' : 'skip'; choices = ok; }
  if (!autoSets().length) return autoPickOld(p, choices);
  const full = slotsFull(p), canTake = a => accLv(p, a.id) > 0 || !full || autoSwapOut(p, a.id) !== null;
  const want = choices.filter(a => accNeeded(a) && canTake(a));
  if (want.length) {
    let best = null, bs = -1e9;
    for (const a of want) {
      const own = accLv(p, a.id), pr = accPrio(a), rk = RARITY_RANK[a.rarity] || 0;
      const n = Math.max(...groupsOf(a).filter(g => setPrio(g) >= 0).map(g => comboCount(p, g)));
      const next = (comboDef(groupOf(a)).tiers || []).find(t => t.n > n);
      let sc = (AUTO_SETS_MAX - pr) * 10 + rk * 1.5;
      if (!own) sc += (n < 8 ? 6 : 0) + (next && next.n - n <= Math.max(1, ...groupsOf(a).map(g => setWeight(a, g))) ? 4 : 0);   // 세트 개수가 늘어나는 새 장신구 먼저 (시그니처는 +2)
      else sc += 2 - own * 0.3;                                              // 레벨업은 그다음
      sc += Math.random() * 0.5;
      if (sc > bs) { bs = sc; best = a; }
    }
    return best;
  }
  if ((p.rerolls || 0) > 0) return 'reroll';
  const ok = choices.filter(canTake);
  if (!ok.length) return 'skip';
  return ok.slice().sort((a, b) => (RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0) || Math.random() - 0.5)[0];
}
// 버릴 순서: 필요 없는 것 > 빼도 세트 단계가 안 떨어지는 것 > 세트 8개 넘친 것 > 우선순위 낮은 세트 > 레어도 낮은 것 (> 레벨 낮은 것)
function discardKey(p, id) {
  const a = ACC_BY_ID[id], need = accNeeded(a) ? 1 : 0;
  const gs = groupsOf(a).filter(g => setPrio(g) >= 0);
  const drops = gs.some(g => { const n = comboCount(p, g), w = setWeight(a, g); return (comboDef(g).tiers || []).some(t => n >= t.n && n - w < t.n); }) ? 1 : 0;
  const over = gs.length && gs.every(g => comboCount(p, g) > 8) ? 0 : 1;
  const pr = need ? AUTO_SETS_MAX - accPrio(a) : 0;
  return [need, drops, over, pr, RARITY_RANK[a.rarity] || 0, accLv(p, id)];
}
function cmpKey(x, y) { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
function autoPickOld(p, choices) {
  let best = choices[0], bs = -1;
  for (const a of choices) {
    const g = groupsOf(a).map(g => [g, comboCount(p, g)]).sort((x, y) => y[1] - x[1])[0][0];
    const n = comboCount(p, g), next = (comboDef(g).tiers || []).find(t => t.n > n);
    const rk = { common: 0, rare: 1.5, epic: 3, sig: 5 }[a.rarity] || 0;
    const own = accLv(p, a.id);
    const s = own ? n + rk + 2 - own * 0.5 + Math.random() * 3 : n * 2 + (next && next.n - n === 1 ? 3 : 0) + rk + Math.random() * 3;
    if (s > bs) { bs = s; best = a; }
  }
  return best;
}

// ---------------- 전투 훅 ----------------
function accDmgMul(p, tgt) {
  let m = accTotemAtk(p);
  const sk = p.skullT > 0 && uniqueItem(p, 'skull');
  if (sk) m *= 1 + sk.skull.per * (p.skullStacks || 0);                   // 족장의 해골
  if (p.hornT > 0) m *= 1 + uniqueItem(p, 'horn').horn.atk;               // 홉고블린의 뿔 함성
  if (elemTier(p, 'earth') >= 1) m *= 1.1;
  const st = tgt && tgt.burnStacks > 0 ? tgt.burnStacks : 0;
  if (st >= 3 && comboTier(p, 'ignite') >= 3) m *= 1.05;                    // 점화 6세트: 화상 3중첩 이상인 적 받는 피해 +5%
  if (tgt && hasFx(p, 'lavaSlow') && onLava(tgt)) m *= 1 + 0.1 * fxLv(p, 'lavaSlow');                // 끓는 피
  if (hasFx(p, 'lavaStand') && onLava(p)) m *= 1 + 0.2 * fxLv(p, 'lavaStand');   // 용암 심장석
  m *= voltDmgMul(p, tgt);
  m *= vampDmgMul(p) * cultDmgMul(p);                                      // 굶주린 송곳니 · 사교 변신 (흡수·화신)
  if (tgt && comboTier(p, 'zero') >= 4 && ((tgt.chill || 0) >= chillMax(p) || tgt.frozenT > 0)) m *= 1.2;   // 절대영도 8세트: 서리 균열
  return m;
}
function accTakenMul(p, src) {
  const r = p.robeT > 0 && uniqueItem(p, 'robe');
  const lc = uniqueItem(p, 'loincloth');
  return (lc ? 1 - lc.loincloth.reduce : 1) * (elemTier(p, 'frost') >= 1 ? 0.9 : 1) * (r ? 1 - r.robe.reduce : 1) * vampTakenMul(p) * cultTakenMul(p);   // 흡혈 대가 · 송곳니 · 변신   // 장신구의 % 감소는 2026-12-16부터 방어로 (condDef)
}
// 토템 근처 공격력 (부적)
function accTotemAtk(p) {
  for (const t of G.allies) if (!t.dead && t.kind === 'heal_totem' && !(t.spawnT > 0) && dist(t, p) <= t.cfg.radius) return 1 + (t.cfg.atkUp || 0);
  return 1;
}
function accAtkSpdMul(p) {
  const f = p.fangT > 0 && uniqueItem(p, 'fang');
  return (elemTier(p, 'thunder') >= 1 ? 1.12 : 1) * (f ? 1 + f.fang.atkSpd : 1) * (1 + 0.06 * blazeN(p) * fxLv(p, 'blazeBuff')) * voltAtkSpdMul(p) * vampAtkSpdMul(p) * cultAtkSpdMul(p);
}
function accLifesteal(p) { return (p.lifesteal || 0) + (elemTier(p, 'nature') >= 3 ? 0.05 : 0); }

// 평타 적중 (근접·원거리 공통)
function accOnBasicHit(p, t) {
  if (!p.accs || !p.accs.length || t.dead) return;
  voltOnBasicHit(p, t);
  armsOnBasicHit(p, t);                                                    // 무구: 쿨 -0.3초 · 백병의 주인
  strikeOnBasicHit(p, t);                                                  // 강격: 게이지 +1 / 가득 찼으면 이 평타가 강격
  const sh = fxLv(p, 'sheath');
  if (sh && (p.sheathN = (p.sheathN || 0) + 1) % 3 === 0 && !t.dead) {    // 불꽃 검집: 평타 3번째마다 불꽃 베기 (대상 + 그 앞 1칸)
    const d = norm(t.x - p.x, t.y - p.y);
    addEffect({ type: 'arc', x: t.x, y: t.y, max: 0.25, color: 'rgba(255,140,50,0.85)', r: 1.2, ang: Math.atan2((d.x + d.y) / 2, d.x - d.y) });   // 화면 방향으로 초승달
    spawnParticles(t.x, t.y, { n: 8, color: ['#ff7a3d', '#ffd23f'], speed: 2, up: 1.5 });
    for (const e of G.enemies) if (!e.dead && (e === t || dist(e, t) <= 1.0)) { applyHit(p, e, 0.4 * sh, { fx: true, fire: true }); if (!e.dead) addBurn(p, e, 2 * sh); }
  }
  if (elemTier(p, 'earth') >= 2 && Math.random() < 0.15) {
    t.stunT = Math.max(t.stunT, 0.7 * (t.data.boss ? CFG.BOSS_STUN_MUL : 1)); t.windupT = 0;
    addText(t, '기절', ELEMENTS.earth.color, false, -30);
    spawnParticles(t.x, t.y, { n: 6, color: ['#c9a25a', '#8a6a3a'], speed: 1.5, up: 2 });
  }
  if (elemTier(p, 'frost') >= 2) {
    t.slowT = 2; t.slowMul = 0.7;
    spawnParticles(t.x, t.y, { n: 4, color: ['#8fd8ff', '#fff'], speed: 1, up: 1.5 });
  }
  if (elemTier(p, 'thunder') >= 2 && Math.random() < 0.25) {
    let cur = t; const hit = new Set([t]);
    for (let i = 0; i < 2; i++) {
      let nx = null, nd = 3;
      for (const e of G.enemies) if (!e.dead && !hit.has(e) && dist(e, cur) < nd) { nd = dist(e, cur); nx = e; }
      if (!nx) break;
      addEffect({ type: 'bolt', x: cur.x, y: cur.y, x2: nx.x, y2: nx.y, max: 0.2, color: ELEMENTS.thunder.color, r: 0 });
      applyHit(p, nx, 0.5); hit.add(nx); cur = nx;
    }
  }
}

// 스킬 사용
function accOnSkill(p, t, slot) {
  if (!p.accs || !p.accs.length) return;
  const axe = slot === 0 && uniqueItem(p, 'axe');
  if (axe) G.delayed.push({ t: 0.2, fn: () => {                           // 족장의 도끼: Q마다 충격파
    const A = axe.axe;
    addEffect({ type: 'crack', x: p.x, y: p.y, max: 0.7, color: 'rgba(30,20,10,0.9)', lines: makeCrack(9, A.r) });
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: '#e0c080', r: A.r });
    spawnParticles(p.x, p.y, { n: 18, color: ['#6a5436', '#8a7050', '#3a2a18'], speed: 3, up: 4, size: 4 });
    G.shake = Math.max(G.shake || 0, 0.2);
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= A.r) applyHit(p, e, A.mult, { fx: true, stun: A.stun });
  } });
  const mg = fxLv(p, 'magmaSkill');
  if (mg) {                                                                // 마그마 건틀릿: 대상 자리에 큰 용암
    const at = t && !t.dead ? t : p, ax = at.x, ay = at.y;
    G.delayed.push({ t: 0.2, fn: () => addLava(ax, ay, 0.8 + 0.3 * (mg - 1), 3 + (mg - 1)) });
  }
  const staff = uniqueItem(p, 'staff');
  if (staff) {                                                           // 해골 지팡이: 초록 마법탄
    const near = G.enemies.filter(e => !e.dead && dist(e, p) <= staff.staff.range).sort((a, b) => dist(a, p) - dist(b, p));
    for (let i = 0; i < staff.staff.n && near.length; i++) {
      const t = near[i % near.length];
      G.delayed.push({ t: 0.08 * i, fn: () => { if (!t.dead) fireProjectile(p, { target: t, speed: 10, mult: staff.staff.mult, kind: 'bolt', color: '#7dff6a', size: 6 }); } });
    }
  }
  iceOnSkill(p, t); voltOnSkill(p, t); bondOnSkill(p); vampOnSkill(p);   // 흡혈: 피의 서약 대가 · 혈기 해방 준비
  if (elemTier(p, 'thunder') >= 3) {
    const list = G.enemies.filter(e => !e.dead).sort(() => Math.random() - 0.5).slice(0, 3);
    list.forEach((e, i) => G.delayed.push({ t: 0.1 + i * 0.08, fn: () => {
      if (e.dead) return;
      addEffect({ type: 'bolt', x: e.x - 1.5, y: e.y - 1.5, x2: e.x, y2: e.y, max: 0.25, color: ELEMENTS.thunder.color, r: 0 });
      spawnParticles(e.x, e.y, { n: 8, color: ['#ffe14d', '#fff'], speed: 2.5, up: 2 });
      applyHit(p, e, 1.2);
    } }));
  }
}

// 적중 (평타·스킬 공통, 장신구 자체 피해는 제외) — 직업 상관없이 쓰는 화염 효과
function accOnHit(p, t, baseMult, crit) {
  if (!p.accs || !p.accs.length || t.dead) return;
  if (hasFx(p, 'heatBlade')) {                                             // 달아오른 칼날: 같은 적 연타 중첩 (다른 적이면 초기화)
    if (p.heatTgt === t) { if ((p.heatN || 0) < 6) { p.heatN++; addText(t, `열기 ×${p.heatN}`, '#ffb03d', false, -52); } }
    else { p.heatTgt = t; p.heatN = 1; }
  }
  if (crit && t.burnStacks > 0 && hasFx(p, 'scorchCrit')) addBurn(p, t, 2 * fxLv(p, 'scorchCrit'));   // 그을린 손잡이: 화상 적 치명 시 화상 2
  p.recentHits = (p.recentHits || []).filter(h => G.time - h.t <= 1 && h.e !== t).concat({ e: t, t: G.time });   // 태양검 대상 고르기용
  if (hasFx(p, 'edge') && !t.dead && !(G.time < (p.edgeNext || 0))) {   // 화염 날: 0.3초마다
    p.edgeNext = G.time + 0.3;
    applyHit(p, t, 0.25 * fxLv(p, 'edge'), { fx: true, fire: true });
    addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.2, color: '#ff9a3d', r: 0.5 });
  }
  if (t.dead) return;
  // 점화: 점화석 또는 점화 2세트. 조건 3중첩 (화약 주머니 -1). 점화 먼저 → 다시 쌓기
  const canIg = hasFx(p, 'ignite') || comboTier(p, 'ignite') >= 1;
  if (canIg && t.burnStacks >= igniteMin(p)) igniteTarget(p, t);
  // 화상 걸기: 칼날 2세트 1 · 칼날 8세트 +1 · 점화 2세트 1 · 점화석 1 (×레벨·숙련, 소수는 확률)
  const bt = comboTier(p, 'blade');
  const n = (bt >= 1 ? 1 : 0) + (bt >= 4 ? 1 : 0) + (comboTier(p, 'ignite') >= 1 ? 1 : 0) + fxLv(p, 'ignite');
  if (n) addBurn(p, t, n);
  if (hasFx(p, 'emberSplash') && Math.random() < 0.3 * fxLv(p, 'emberSplash')) {                   // 불씨 흩뿌리개
    const o = G.enemies.filter(e => !e.dead && e !== t && dist(e, t) <= 2);
    if (o.length) { const e = o[Math.floor(Math.random() * o.length)]; addBurn(p, e, 2); addEffect({ type: 'bolt', x: t.x, y: t.y, x2: e.x, y2: e.y, max: 0.2, color: '#ffb03d', r: 0 }); }
  }
  iceOnHit(p, t); voltOnHit(p, t);
  bondOnHit(p, t);                                                         // 결속: 불티 매듭 · 증기 심장
  cultOnHit(p, t);                                                         // 사교: 의식 게이지 +1
}
// 공격 행동 (평타 한 번, 스킬 한 번) — 태양검 카운트
function accOnAction(p) {
  const sl = fxLv(p, 'sunSword');
  if (!sl) return;
  p.sunCount = (p.sunCount || 0) + 1;
  if (p.sunCount >= 5) { p.sunCount = 0; sunSwordSlash(p, sl); }   // 5번째, 레벨은 위력·범위
}
// 회피기 사용 (용암 장화: 순간이동은 출발·도착 지점)
function accOnDodge(p, fromX, fromY, teleport) {
  const lv = fxLv(p, 'lavaTrail');
  if (!lv || !teleport) return;
  addLava(fromX, fromY, 0.6, 2.5 + (lv - 1), 'trail'); addLava(p.x, p.y, 0.6, 2.5 + (lv - 1), 'trail');
}
// 스킬로 맞힌 적 (스킬 사용 후 1초 안의 스킬 피해)
function accOnSkillHit(p, t) {
  voltOnSkillHit(p, t);
  armsOnSkillHit(p);                                                       // 무구: 스킬 한 번에 쿨 -1초
  strikeOnSkillHit(p, t);                                                  // 강격: 게이지 +2 / 가득 찼으면 이 스킬에 맞은 적 전부 강격
  vampOnSkillHit(p, t);                                                    // 흡혈: 혈기 해방
  bondOnSkillHit(p, t);                                                    // 결속: 폭풍 축전기 · 번개 발자국 · 뇌화 부싯돌 · 번개 망령관
  if (hasFx(p, 'flameSkill') && !t.dead) addBurn(p, t, 2 * fxLv(p, 'flameSkill'));
  if (hasFx(p, 'brand') && !t.dead) {                                      // 업화의 낙인
    if (!(t.brandT > 0)) addText(t, '낙인', '#ff4a2a', false, -36);
    t.brandT = 5 * fxLv(p, 'brand');
  }
}

function accOnKill(p, victim, src) {
  iceOnKill(p, victim, src); voltOnKill(p, victim); bondOnKill(p, victim); vampOnKill(p, victim); cultOnKill(p, victim, src);
  const sk = uniqueItem(p, 'skull');
  if (sk && !p.dead) { p.skullStacks = Math.min(sk.skull.max, (p.skullT > 0 ? p.skullStacks || 0 : 0) + 1); p.skullT = sk.skull.dur; }
  const sp = fxLv(p, 'spread');
  if (victim && victim.burnStacks > 0 && sp) {                             // 장작 목걸이: 불이 옮겨 붙음 (50/75/100%, 2/2.5/3칸)
    const n = Math.max(2, Math.floor(victim.burnStacks * Math.min(1, 0.25 + 0.25 * sp)));
    for (const e of G.enemies) if (!e.dead && e !== victim && dist(e, victim) <= 1.5 + 0.5 * sp) {
      addBurn(p, e, n);
      addEffect({ type: 'bolt', x: victim.x, y: victim.y, x2: e.x, y2: e.y, max: 0.25, color: '#ff7a3d', r: 0 });
    }
  }
  if (victim && victim.burnStacks > 0 && hasFx(p, 'killPool')) addLava(victim.x, victim.y, 0.8, 3 * fxLv(p, 'killPool'));   // 분화구
  if (victim && victim.burnStacks > 0 && hasFx(p, 'emberSplash')) {        // 불씨 흩뿌리개: 화상 적 처치 시 주변 1명에게 화상 2 (확정)
    const o = G.enemies.filter(e => !e.dead && e !== victim && dist(e, victim) <= 2);
    if (o.length) { const e = o[Math.floor(Math.random() * o.length)]; addBurn(p, e, 2 * fxLv(p, 'emberSplash')); addEffect({ type: 'bolt', x: victim.x, y: victim.y, x2: e.x, y2: e.y, max: 0.2, color: '#ffb03d', r: 0 }); }
  }
  if (victim && victim.burnStacks > 0 && hasFx(p, 'ashMail')) ashGain(p, p.maxHp * 0.03 * fxLv(p, 'ashMail'));   // 재의 갑주
  const f = uniqueItem(p, 'fang');
  if (f && !p.dead) { if (!(p.fangT > 0)) addText(p, '사냥 본능!', '#e8d8b0', false, -44); p.fangT = f.fang.dur; }
  if (elemTier(p, 'nature') >= 3 && !p.dead) {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.06 * healMul(p, 'other'));
    spawnParticles(p.x, p.y, { n: 6, color: '#7ad67a', speed: 1, up: 2.5, grav: 2 });
  }
}

// 조건부 방어 (2026-12-16 개편: 장신구의 '받는 피해 -N%' → '방어 +N'). 조건이 맞는 동안만 p.def에 더하고 끝나면 뺌
function condDef(p) {
  let d = 0;
  const cl = fxLv(p, 'coal');                                              // 숯불 심장: 주변 2칸 화상 적 1명당 +8 (최대 5명)
  if (cl) { let n = 0; for (const e of G.enemies) if (!e.dead && e.burnStacks > 0 && dist(e, p) <= 2) n++; d += 8 * cl * Math.min(5, n); }
  if (hasFx(p, 'lavaStand') && onLava(p)) d += 25 * fxLv(p, 'lavaStand');   // 용암 심장석: 용암 위
  if (hasFx(p, 'iceMail') && G.enemies.some(e => !e.dead && e.chill > 0 && dist(e, p) <= 3)) d += 30 * fxLv(p, 'iceMail');   // 서리 흉갑: 주변 3칸에 한기 적
  if (p.cloakDefT > 0) d += 30 * fxLv(p, 'windCloak');                     // 바람 망토: 번개 돌진 후 1초
  if (p.prisonT > 0) d += CRYSTAL.prisonDef;                               // 얼음 감옥 (방어 +100)
  d += armsGuardDef(p);                                                     // 무구 4세트: 공격마다 방어 +8 (최대 3중첩)
  if (p.strikeDefT > 0) d += STRIKE.boots.def * fxLv(p, 'strikeBoots');    // 버팀 장화: 강격 뒤 2초
  d += bondDef(p);                                                          // 서리 망치추: 강격 뒤 3초 방어 +10
  return Math.round(d);
}
function updateCondDef(p, dt) {
  if (p.cloakDefT > 0) p.cloakDefT -= dt;
  if (p.strikeDefT > 0) p.strikeDefT -= dt;
  const want = p.dead ? 0 : condDef(p);
  if ((p.condDef || 0) !== want) { p.def += want - (p.condDef || 0); p.condDef = want; }
}

// 매 프레임: 재생, 땅기둥, 얼음 폭발
function updateAccessory(p, dt) {
  updateBond(p, dt);                                                       // 결속 (bond.js)
  updateVamp(p, dt); updateCult(p, dt);                                    // 혈교: 흡혈 (vamp.js) · 사교 (cultset.js)
  if (p.skillWin > 0) p.skillWin -= dt;
  updateCondDef(p, dt);
  updateFirePatches(p, dt);
  updateIce(p, dt); updateVolt(p, dt); updateArms(p, dt); updateStrike(p, dt);
  if (!p.accs || !p.accs.length || p.dead) return;
  if (hasFx(p, 'lavaHeal') && onLava(p)) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.015 * fxLv(p, 'lavaHeal') * dt * healMul(p, 'other'));   // 마그마 갑옷
  // 용암 장화: 회피 중 지나간 자리에 불길
  if (p.dodgeT > 0 && hasFx(p, 'lavaTrail')) {
    p.lavaDropT = (p.lavaDropT || 0) - dt;
    if (p.lavaDropT <= 0) { p.lavaDropT = 0.08; addLava(p.x, p.y, 0.45, 2.5 + (fxLv(p, 'lavaTrail') - 1), 'trail'); }
  }
  // 용암 2세트: 5초마다 발밑에 용암 (8세트 1.4칸). 화산의 핵은 발밑 용암이 생길 때도 분출
  if (comboTier(p, 'lava') >= 1 && G.enemies.some(e => !e.dead)) {
    p.lavaComboT = (p.lavaComboT === undefined ? 2 : p.lavaComboT) - dt;
    if (p.lavaComboT <= 0) { p.lavaComboT = 5; addLava(p.x, p.y, comboTier(p, 'lava') >= 4 ? 1.4 : 1.0, 3); tryVolcanoAt(p, p.x, p.y); }
  }
  const fl = fxLv(p, 'lavaBig');
  if (fl && G.enemies.some(e => !e.dead && !e.data.totem)) {              // 용암 플라스크: 8초마다 가장 가까운 적 자리에 용암 투척
    p.flaskT = (p.flaskT === undefined ? 3 : p.flaskT) - dt;
    if (p.flaskT <= 0) {
      const t = G.enemies.filter(e => !e.dead && !e.data.totem).sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (t) { p.flaskT = 8; const x = t.x, y = t.y; addEffect({ type: 'lavabomb', x, y, x0: p.x, y0: p.y, max: 0.45, r: 0.8 }); G.delayed.push({ t: 0.45, fn: () => addLava(x, y, 0.8, 3) }); }
    }
  }
  if (hasFx(p, 'lavaStand')) {                                             // 용암 심장석: 용암에 들어설 때 화기 파동 (3초마다)
    const on = onLava(p);
    if (on && !p.wasOnLava && !(G.time < (p.lavaWaveNext || 0))) {
      p.lavaWaveNext = G.time + 3;
      addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: '#ff7a3d', r: 1.5 });
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= 1.5) applyHit(p, e, 0.5 * fxLv(p, 'lavaStand'), { fx: true, fire: true });
    }
    p.wasOnLava = on;
  }
  if (p.ashHp > 0 && G.time - (p.ashAt || 0) > 5) p.ashHp = Math.max(0, p.ashHp - p.maxHp * 0.03 * dt);   // 재의 갑주: 5초 뒤 초당 3%씩 줄어듦
  // 용암 묶음 8개: 10초마다 내 자리에서 작은 화산
  if (comboTier(p, 'lava') >= 4 && G.enemies.some(e => !e.dead)) {
    p.miniVolT = (p.miniVolT === undefined ? 10 : p.miniVolT) - dt;
    if (p.miniVolT <= 0) { p.miniVolT = 10; erupt(p, p.x, p.y, 4); }
  }
  // 점화 8세트: 5초마다 화상이 가장 많은 적 자동 점화
  if (comboTier(p, 'ignite') >= 4) {
    p.autoIgniteT = (p.autoIgniteT === undefined ? 5 : p.autoIgniteT) - dt;
    if (p.autoIgniteT <= 0) {
      let best = null;
      for (const e of G.enemies) if (!e.dead && e.burnStacks >= 2 && (!best || e.burnStacks > best.burnStacks)) best = e;
      if (best) { igniteTarget(p, best); p.autoIgniteT = 5; } else p.autoIgniteT = 0.5;
    }
  }
  if (p.fangT > 0) p.fangT -= dt;
  if (p.skullT > 0) { p.skullT -= dt; if (p.skullT <= 0) p.skullStacks = 0; }
  if (p.hornT > 0) p.hornT -= dt;
  const horn = uniqueItem(p, 'horn');
  if (horn && !p.hornUsed && p.hp / p.maxHp < horn.horn.at) {           // 홉고블린의 뿔: 위기 때 전투 함성
    const H = horn.horn; p.hornUsed = true; p.hornT = H.dur;
    addText(p, '전투 함성!', '#ff5a3a', true, -56);
    G.shake = Math.max(G.shake || 0, 0.3);
    for (const k of [0, 0.15]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.5, color: '#ff5a3a', r: H.r }) });
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= H.r) { e.stunT = Math.max(e.stunT, H.stun * (e.data.boss ? CFG.BOSS_STUN_MUL : 1)); e.windupT = 0; }
  }
  if (p.activeCd > 0) p.activeCd -= dt;
  if (p.charmT > 0) {                                                   // 토템의 가호: 1초마다 회복
    p.charmT -= dt; p.charmTick = (p.charmTick || 0) - dt;
    const ch = uniqueItem(p, 'charm');
    if (!ch || p.dead) p.charmT = 0;
    else if (p.charmTick <= 0) {
      p.charmTick = ch.heal.tick;
      if (p.hp < p.maxHp) {
        const amt = Math.max(1, Math.round(p.maxHp * ch.heal.pct));
        p.hp = Math.min(p.maxHp, p.hp + amt);
        addText(p, '+' + amt, '#6dff8a', false, -10);
      }
      spawnParticles(p.x, p.y, { n: 5, color: ['#6dff8a', '#c8ffd0'], speed: 0.6, up: 2.5, grav: 0, life: 0.7 });
    }
  }
  const robe = uniqueItem(p, 'robe');
  if (robe) {
    if (p.robeT > 0) p.robeT -= dt;
    if (p.robeCd > 0) p.robeCd -= dt;
    else if (p.hp / p.maxHp < robe.robe.at) {
      p.robeT = robe.robe.dur; p.robeCd = robe.robe.cd;
      addText(p, '샤먼의 보호막!', '#6dff8a', true, -50);
      spawnParticles(p.x, p.y, { n: 16, color: ['#6dff8a', '#3a6a3a'], speed: 2, up: 2 });
    }
  }
  const regen = (p.regen || 0) + (elemTier(p, 'nature') >= 2 ? 0.01 : 0);
  if (regen) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * regen * dt * healMul(p, 'regen'));   // 흡혈 2세트·광기의 띠·변신: 회복 깎임
  if (elemTier(p, 'earth') >= 3) {
    p.pillarT = (p.pillarT || 0) - dt;
    const alive = G.enemies.filter(e => !e.dead);
    if (p.pillarT <= 0 && alive.length) {
      p.pillarT = 7;
      for (let i = 0; i < 3; i++) {
        const e = alive[Math.floor(Math.random() * alive.length)];
        const x = clamp(e.x + rand(-0.6, 0.6), 0.5, CFG.MAP_W - 0.5), y = clamp(e.y + rand(-0.6, 0.6), 0.5, CFG.MAP_H - 0.5);
        addEffect({ type: 'pillar', x, y, max: 0.7, color: ELEMENTS.earth.color, r: 1.1 });
        G.delayed.push({ t: 0.7, fn: () => {
          addEffect({ type: 'crack', x, y, max: 0.6, color: 'rgba(40,25,10,0.9)', lines: makeCrack(6, 1.1) });
          spawnParticles(x, y, { n: 14, color: ['#c9a25a', '#8a6a3a', '#5a4428'], speed: 2.5, up: 4, size: 4 });
          G.shake = Math.max(G.shake || 0, 0.1);
          for (const e2 of G.enemies) if (!e2.dead && dist(e2, { x, y }) <= 1.1) applyHit(p, e2, 1.2, { stun: 0.5 });
        } });
      }
    }
  }
  if (elemTier(p, 'frost') >= 3) {
    p.frostT = (p.frostT || 8) - dt;
    if (p.frostT <= 0 && G.enemies.some(e => !e.dead && dist(e, p) <= 2.2)) {
      p.frostT = 8;
      addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.45, color: ELEMENTS.frost.color, r: 2.2 });
      spawnParticles(p.x, p.y, { n: 20, color: ['#8fd8ff', '#fff', '#5ab0e0'], speed: 3.5, up: 2 });
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= 2.2) applyHit(p, e, 0.8, { stun: 1 });
    }
  }
}

// ---------------- 액티브(T): 토템 부적 ----------------
function activeItem(p) { for (const id of p.accs || []) if (ACC_BY_ID[id].active) return ACC_BY_ID[id]; return null; }
function useActive(p) {
  const it = activeItem(p);
  if (!it || (p.activeCd || 0) > 0 || p.stunT > 0 || p.dead) return false;
  p.activeCd = it.cd;
  if (it.unique === 'charm') {
    p.charmT = it.heal.dur; p.charmTick = 0;                          // 토템의 가호: 플레이어 지속 회복
    addText(p, '토템의 가호', '#6dff8a', true, -50);
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.5, color: '#6dff8a', r: 1.4 });
    spawnParticles(p.x, p.y, { n: 16, color: ['#6dff8a', '#c8ffd0', '#3a6a3a'], speed: 2, up: 3 });
    setMotion(p, 'charge', 0.25);
  }
  return true;
}
function summonAllyTotem(p, cfg) {
  const d = ENEMIES.heal_totem;
  const t = { id: UID++, kind: 'heal_totem', team: 'ally', data: d, x: p.x - p.face * 0.9, y: p.y + p.face * 0.9,
    face: 1, hp: cfg.dur, maxHp: cfg.dur, spawnT: d.spawnDur, healT: cfg.tick, cfg, hitFlash: 0, invulnT: 0, stunT: 0 };
  clampToMap(t);
  G.allies.push(t);
  addText(p, '토템 부족이여!', '#6dff8a', true, -50);
  spawnParticles(t.x, t.y, { n: 14, color: ['#5a4428', '#3a2a18', '#6dff8a'], speed: 2, up: 3 });
}
// 아군 고블린: 지속시간 동안 가까운 적을 쫓아가 때림 (적은 플레이어만 노림)
function summonAllyGoblin(p, cfg, i) {
  const a = (i / cfg.n) * Math.PI * 2 + Math.PI / 4;
  const g = { id: UID++, kind: 'goblin', team: 'ally', ally: 'goblin', data: Object.assign({}, ENEMIES.goblin, { size: 0.9 }),
    x: p.x + Math.cos(a) * 1.2, y: p.y + Math.sin(a) * 1.2, face: 1, hp: cfg.dur, maxHp: cfg.dur, cfg,
    atk: p.atk * cfg.atkMul, def: 0, crit: 0.05, spd: cfg.spd, range: cfg.range, atkSpd: cfg.atkSpd,
    atkCd: 0.4, hitFlash: 0, invulnT: 0, stunT: 0, swingT: 0, spawnT: 0 };
  clampToMap(g);
  G.allies.push(g);
  addEffect({ type: 'puff', x: g.x, y: g.y, max: 0.5, color: '#6dff8a', r: 0.8 });
}
function updateAllyGoblin(g, dt) {
  g.atkCd -= dt; g.swingT -= dt; if (g.atkAnimT > 0) g.atkAnimT -= dt;
  let t = null, td = 1e9;
  for (const e of G.enemies) if (!e.dead && dist(e, g) < td) { td = dist(e, g); t = e; }
  if (!t) { const p = G.player; if (dist(g, p) > 1.5) moveToward(g, p.x, p.y, dt, 1.2); return; }
  if (td > g.range) { moveToward(g, t.x, t.y, dt, g.range * 0.9); return; }
  g.face = faceFrom(t.x - g.x, t.y - g.y);
  if (g.atkCd <= 0) {
    g.atkCd = 1 / g.atkSpd; g.swingT = 0.18; startAttackAnim(g);
    G.delayed.push({ t: 0.15, fn: () => { if (!t.dead && !g.dead) { applyHit(g, t, 1); addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.18, color: '#9fff8a', r: 0.5 }); } } });
  }
}
function updateAllies(dt) {
  const p = G.player;
  for (const t of G.allies) {
    if (t.dead) continue;
    t.hitFlash -= dt;
    if (t.spawnT > 0) { t.spawnT -= dt; continue; }
    t.hp -= dt;                                       // 머리 위 막대 = 남은 시간
    if (t.hp <= 0) {
      t.dead = true;
      if (t.kind === 'heal_totem') addEffect({ type: 'sheet', x: t.x, y: t.y, max: SPRITE_ANIMS.heal_totem.break.dur, kind: 'heal_totem', anim: 'break', face: 1 });
      else addEffect({ type: 'puff', x: t.x, y: t.y, max: 0.5, color: '#6dff8a', r: 0.8 });
      continue;
    }
    if (t.ally === 'goblin') { updateAllyGoblin(t, dt); continue; }
    t.healT -= dt;
    if (t.healT <= 0) {
      t.healT = t.cfg.tick;
      if (!p.dead && dist(p, t) <= t.cfg.radius && p.hp < p.maxHp) {
        const amt = Math.max(1, Math.round(p.maxHp * t.cfg.pct));
        p.hp = Math.min(p.maxHp, p.hp + amt);
        addText(p, '+' + amt, '#6dff8a', false, -10);
        spawnParticles(t.x, t.y, { n: 3, color: ['#6dff8a', '#c8ffd0'], speed: 0.5, up: 2, grav: 0, life: 0.6, toward: p });
      }
      addEffect({ type: 'ring', x: t.x, y: t.y, max: 0.5, color: 'rgba(109,255,138,0.5)', r: t.cfg.radius });
    }
  }
  G.allies = G.allies.filter(t => !t.dead);
}

// ---------------- 보스 드랍 ----------------
function dropBossItem(e) {
  if (!e.data.drop || !Story.on('equip')) return;   // 보스 장비는 15층 보스를 넘은 다음 판부터
  const p = G.player, pool = e.data.drop;   // 같은 장비도 또 나옴 (보관함에 따로 한 칸)
  if (!pool.length) return;
  // 확률 드랍: weight = 그 장비가 나올 확률(%). 0~100 한 번 굴려 어느 칸에도 안 걸리면 드랍 없음 
  let r = Math.random() * 100 / (p.dropMul || 1), id = null;   // 보물의 축복: 확률 2배
  for (const k of pool) { r -= ACC_BY_ID[k].weight; if (r < 0) { id = k; break; } }
  if (!id) return;
  G.drops.push({ x: e.x, y: e.y, id, t: 0 });
  spawnParticles(e.x, e.y, { n: 20, color: ['#ffe14d', '#fff', '#6dff8a'], speed: 3, up: 4 });
}
// 떨어진 뒤 잠깐 통통 튀다가 플레이어에게 날아와 자동 획득 (오토 모드도 놓치지 않게)
function updateDrops(dt) {
  const p = G.player;
  for (const d of G.drops) {
    d.t += dt;
    if (d.t > 1.2 && !p.dead) {
      const n = norm(p.x - d.x, p.y - d.y), sp = Math.min(n.l, 9 * dt);
      d.x += n.x * sp; d.y += n.y * sp;
      if (n.l < 0.3) { d.got = true; pickBossItem(p, d.id); }
    }
  }
  G.drops = G.drops.filter(d => !d.got);
}
function pickBossItem(p, id) {
  HUD.openLoot(Gear.make(id));                 // 보관 · 장착 · 폐기
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.8, color: '#ffe14d', r: 1.8 });
}

// ============================================================
// 화상 (화염 장신구 공통): 스택당 초당 ATK 5% (방어 적용). 쌓을 때마다 지속시간 갱신
// ============================================================
function addBurn(p, t, n) {
  if (!t || t.dead) return;
  const max = BURN.max + fxCap(p, 'overheat', 5) + (t.brandT > 0 ? 5 : 0);   // 과열 코어 10 → 15 (×레벨·숙련)
  t.burnStacks = Math.min(max, (t.burnStacks || 0) + rndN(n));
  t.burnT = comboTier(p, 'blade') >= 3 ? BURN.dur6 : BURN.dur;            // 칼날 6세트: 5초
  t.burnSrc = p;
  if (!(t.burnTick > 0)) t.burnTick = BURN.tick;
  spawnParticles(t.x, t.y, { n: 2 + n, color: ['#ff7a3d', '#ffd23f'], speed: 0.8, up: 2.5, grav: 2 });
}
function updateBurn(e, dt) {
  if (e.brandT > 0) e.brandT -= dt;
  if (!(e.burnStacks > 0)) return false;
  e.burnT -= dt; e.burnTick -= dt;
  if (Math.random() < dt * (2 + e.burnStacks)) spawnParticles(e.x + rand(-0.2, 0.2), e.y + rand(-0.2, 0.2), { n: 1, color: ['#ff7a3d', '#ffd23f', '#c0392b'], speed: 0.3, up: 2.2, grav: -1, life: 0.5, z: 0.4 });
  if (e.burnTick <= 0) {
    e.burnTick = BURN.tick;
    const p = e.burnSrc || G.player;
    const dps = p.accs && comboTier(p, 'blade') >= 4 ? BURN.dps8 : BURN.dps;   // 칼날 8세트: 중첩당 6%
    const d = Math.max(1, Math.round(p.atk * dps * BURN.tick * e.burnStacks * fireMul(p) * heatMul(p, e) * (e.brandT > 0 ? 1.3 : 1) * (1 + 0.25 * fxLv(p, 'overheat')) * CFG.DEF_K / (CFG.DEF_K + e.def)));
    e.hp -= d; addText(e, String(d), DMG_COLOR.fire, false, -6);
    if (p.accs && hasFx(p, 'ashMail')) ashGain(p, d * 0.1 * fxLv(p, 'ashMail'));   // 재의 갑주: 화상 피해의 10% 보호막
    if (e.hp <= 0) { e.hp = 0; onDeath(e, p); return true; }
  }
  if (e.burnT <= 0) e.burnStacks = 0;
  return false;
}
// 화염 피해 배율 (열기 부적)
// 화염 속성: 1당 모든 화염 피해 +1% (장신구 stat.fireAtk + 불꽃 칼날 4개 +20)
function fireAtkRaw(p) { const t = comboTier(p, 'blade'); return (p.fireAtk || 0) + (t >= 2 ? 10 : 0) + (t >= 3 ? 10 : 0); }   // 칼날 4·6세트 +10씩
function fireAtk(p) { return bondSyncAtk(p, 'fire', fireAtkRaw(p)); }   // 교차 결속: 속성 동조 (bond.js)
function fireMul(p) { return 1 + fireAtk(p) / 100; }
// 달아오른 칼날: 그 적에게 주는 화기 피해 +5%/중첩 (최대 6)
function heatMul(p, t) { return p && t && p.heatTgt === t && p.heatN > 0 && hasFx(p, 'heatBlade') ? 1 + 0.05 * p.heatN * fxLv(p, 'heatBlade') : 1; }
// 재의 갑주 보호막 (최대 HP 15%까지)
function ashGain(p, v) { if (!(v > 0) || p.dead) return; p.ashHp = Math.min(p.maxHp * 0.15, (p.ashHp || 0) + v); p.ashAt = G.time; }
function ashAbsorb(p, dmg) { const take = Math.min(dmg, p.ashHp); p.ashHp -= take; if (p.ashHp < 0.5) p.ashHp = 0; if (take >= 1) addText(p, '-' + Math.round(take), '#ffb07a', false, -14); return dmg - take; }
// 점화 조건: 3중첩 (화약 주머니 -1, 레벨·숙련은 확률로 더 내려감, 최소 1)
function igniteMin(p) { return Math.max(1, BURN.igniteMin - fxCap(p, 'powder', 1)); }
// (예비) 화염 피해 직접 주기
function dealFire(p, t, amount) {
  if (!t || t.dead) return;
  const d = Math.max(1, Math.round(amount * fireMul(p) * playerDmgMul(p, t)));
  t.hp -= d; t.hitFlash = 0.08;
  addText(t, String(d), DMG_COLOR.fire, false, -8);
  if (t.hp <= 0) { t.hp = 0; onDeath(t, p); }
}

// 점화: 쌓인 스택을 모두 터뜨려 주변 폭발 (스택당 ATK 30%)
//  홍염 연쇄: 폭발에 맞은 적이 차례로 다시 터짐 (최대 3번, 매번 70%, 그 적의 스택도 더해짐)
function igniteTarget(p, t, depth, power, chained) {
  depth = depth || 0;
  const own = t.burnStacks || 0;
  const st = (power || 0) + own;
  if (!st) return;
  if (igniteBlocked(t)) return;                                            // 점화 공통 쿨 1.5초 (같은 적, 자동·연쇄 포함) — 화상은 그대로 남음
  igniteMark(t);
  t.burnStacks = 0;
  chained = chained || new Set();
  chained.add(t);
  const IR = BURN.igniteR + 0.6 * fxLv(p, 'powder');
  if (!depth && hasFx(p, 'recycle') && !(G.time < (p.recycleNext || 0))) {   // 불꽃 순환 (1초에 한 번)
    p.recycleNext = G.time + 1;
    const rk = fxLv(p, 'recycle');
    for (const sk of p.skills) sk.cd = Math.max(0, sk.cd - 1 * rk);
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.01 * rk * healMul(p, 'other'));
  }
  const it = comboTier(p, 'ignite');
  const x = t.x, y = t.y, mult = (1 + (it >= 2 ? 0.1 : 0) + (it >= 3 ? 0.1 : 0)) * BURN.igniteMult * st * Math.pow(fxLv(p, 'chain') ? 0.85 : 0.65, depth);   // 점화 4·6세트 +10%씩
  addText(t, depth ? `연쇄! ×${depth + 1}` : `점화! ×${st}`, depth ? '#ff5a3d' : '#ffb03d', true, -44);
  blastFx(x, y, IR, st, depth);
  const hit = [];
  for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= IR) { applyHit(p, e, mult * bondWickMul(p, e), { fx: true, fire: true, knockback: e === t ? 0 : 0.5 }); hit.push(e); }   // 용암 심지: 용암 위 +20%
  bondOnIgnite(p, t, x, y);                                                // 결속: 용암 심지 용암 · 불티 매듭 불꽃 검 (피해 계산 뒤)
  if (hasFx(p, 'fuse')) for (const e of hit) if (!e.dead && e !== t) addBurn(p, e, 3 * fxLv(p, 'fuse'));   // 연쇄 신관
  // 연쇄 횟수: 홍염 연쇄 2 + 배율(Lv1 = 3회, 소수는 확률) + 점화 8세트 1회 — 한 번 점화에 한 번만 굴림
  if (chained.maxD === undefined) { const ch = fxLv(p, 'chain'); chained.maxD = (ch ? rndN(2 + ch) : 0) + (comboTier(p, 'ignite') >= 4 ? 1 : 0); }
  if (depth < chained.maxD) {
    const next = hit.filter(e => !e.dead && !chained.has(e));
    next.forEach((e, i) => {
      chained.add(e);
      addEffect({ type: 'bolt', x, y, x2: e.x, y2: e.y, max: 0.18, color: '#ff4a2a', r: 0 });
      G.delayed.push({ t: 0.16 + i * 0.05, fn: () => { if (!e.dead) igniteTarget(p, e, depth + 1, st, chained); } });
    });
  }
}

// 점화 폭발 연출: 스택이 많을수록 크고 세게
function blastFx(x, y, R, st, depth, sun) {   // sun: 태양검 (노란 태양색)
  SFX.play('boom', Math.min(1, 0.6 + (st || 0) * 0.05));
  const pw = Math.min(1, st / 10);                                         // 0~1
  addEffect({ type: 'fireblast', x, y, max: 0.55 + 0.25 * pw, r: R, power: pw, seed: Math.random() * 6, sun: !!sun });
  G.decals.push({ x, y, r: R * 0.75, t: 2.5, max: 2.5 });               // 그을린 자국
  spawnParticles(x, y, { n: 14 + st * 2, color: sun ? ['#ffffff', '#fff3a0', '#ffe14d', '#ffd23f'] : ['#fff6c0', '#ffd23f', '#ff7a3d', '#ff4a2a'], speed: 4 + 3 * pw, up: 4 + 3 * pw, size: 3, life: 0.6 });   // 불티
  spawnParticles(x, y, { n: 6 + st, color: ['#2a201a', '#4a3a2a', '#1a1410'], speed: 3 + 2 * pw, up: 5 + 2 * pw, size: 4, life: 0.9 });               // 파편
  spawnParticles(x, y, { n: 6, color: ['#5a5048', '#3a342e'], speed: 0.8, up: 1.5, grav: -1.5, size: 6, life: 1.1, z: 0.6 });                     // 연기
  G.shake = Math.max(G.shake || 0, Math.min(0.35, 0.12 + st * 0.018) * (depth ? 0.7 : 1));
  if (!depth) hitStop(st >= 10 ? 0.09 : st >= 5 ? 0.05 : 0.025);
}

// ③ 용암 장판
function addLava(x, y, r, dur, src) {
  const p = G.player;
  const lb = p ? fxLv(p, 'lavaBig') : 0;
  if (lb) dur += 1 * lb;                                                   // 용암 플라스크: 모든 용암 지속 +1초
  if (p && comboTier(p, 'lava') >= 2) dur += 1;                           // 용암 4세트: 지속 +1초
  if (p && comboTier(p, 'lava') >= 3) r *= 1.15;                          // 용암 6세트: 크기 +15%
  G.firePatches.push({ x, y, r, t: dur, max: dur, src: src || 'lava', seed: Math.random() * 10 });
  spawnParticles(x, y, { n: 6, color: ['#e0442a', '#ff7a3d', '#ffd23f'], speed: 1.2, up: 1.5 });
}
function onLava(u) { return G.firePatches.some(f => dist(u, f) <= f.r); }

// 태양검: 머리 위에 큰 불꽃 검이 생겼다가 주위를 한 바퀴 벰
function sunSwordSlash(p, lv, power, at) {                                // at: 대상 지정 (불티 매듭)
  lv = lv || 1; power = power || 1;
  const t = at && !at.dead ? at : sunSwordTarget(p);
  if (!t) return;
  const R = 1.5 + 0.2 * (lv - 1), big = power >= 1;
  const fx = { type: 'sunsword', x: t.x, y: t.y, follow: t, max: 1.25, hitK: 0.3, big };
  addEffect(fx);
  addText(t, big ? '태양검!' : '불꽃 검', '#ffd23f', true, -78);
  G.delayed.push({ t: 0.375, fn: () => {                // 칼이 꽂히는 순간
    const x = t.dead ? fx.x : t.x, y = t.dead ? fx.y : t.y;
    fx.follow = null; fx.x = x; fx.y = y;                 // 꽂힌 자리에 남음
    blastFx(x, y, R, big ? 8 : 4, 0, true);              // 점화처럼 폭발 — 노란 태양색 (소리·흔들림·히트스톱 포함)
    spawnParticles(x, y, { n: big ? 26 : 14, color: ['#ffffff', '#fff3a0', '#ffd23f'], speed: 4, up: 3, size: 4 });
    const m = (1.7 + 0.4 * (lv - 1)) * power;
    for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= R) {
      applyHit(p, e, e === t ? m : m * 0.7, { fx: true, fire: true });
      if (!e.dead) addBurn(p, e, 2);
    }
  } });
}
// 태양검 대상: ① 지금 때리는 적 ② 없으면 최근에 때린 적들의 가운데에 가장 가까운 적 ③ 가까운 적
function sunSwordTarget(p) {
  const alive = e => e && !e.dead && !e.data.totem;
  if (alive(p.target) && dist(p, p.target) <= 4) return p.target;
  const rec = (p.recentHits || []).filter(h => G.time - h.t <= 1 && alive(h.e)).map(h => h.e);
  if (rec.length) {
    const cx = rec.reduce((s, e) => s + e.x, 0) / rec.length, cy = rec.reduce((s, e) => s + e.y, 0) / rec.length;
    return rec.slice().sort((a, b) => dist(a, { x: cx, y: cy }) - dist(b, { x: cx, y: cy }))[0];
  }
  return G.enemies.filter(e => alive(e) && dist(e, p) <= 4).sort((a, b) => dist(a, p) - dist(b, p))[0] || null;
}

// 화산의 핵: 용암이 4겹 이상 모인 곳에서 분출 → 용암탄 6발
function tryVolcano(p) {
  if (!hasFx(p, 'volcano') || (p.volcanoCd || 0) > 0) return;
  for (const f of G.firePatches) {
    if (f.src === 'bomb') continue;
    const n = G.firePatches.filter(o => o.src !== 'bomb' && dist(o, f) <= 1.2).length;
    if (n >= 2) { volcanoAt(p, f.x, f.y); return; }
  }
}
// 내 발밑에 용암이 생길 때 (용암 2세트 발밑 용암) — 쿨타임 공유
function tryVolcanoAt(p, x, y) { if (hasFx(p, 'volcano') && !((p.volcanoCd || 0) > 0)) volcanoAt(p, x, y); }
function volcanoAt(p, x, y) { const vl = fxLv(p, 'volcano'); p.volcanoCd = Math.max(2, 6 - 1.5 * (vl - 1)); erupt(p, x, y, rndN(8 + 3 * (vl - 1))); }
function erupt(p, x, y, nb) {
  addEffect({ type: 'volcano', x, y, max: 1.0, r: 0.9 });
  addText({ x, y }, '화산 분출!', '#ff5a2a', true, -50);
  G.shake = Math.max(G.shake || 0, 0.25);
  spawnParticles(x, y, { n: 30, color: ['#e0442a', '#ff7a3d', '#ffd23f', '#3a2a18'], speed: 2.5, up: 7, size: 4, life: 0.9 });
  for (let i = 0; i < (nb || 6); i++) {
    const a = Math.random() * Math.PI * 2, r = rand(1.0, 3.2);
    const tx = clamp(x + Math.cos(a) * r, 0.5, CFG.MAP_W - 0.5), ty = clamp(y + Math.sin(a) * r, 0.5, CFG.MAP_H - 0.5);
    const delay = 0.25 + i * 0.07;
    G.delayed.push({ t: delay, fn: () => addEffect({ type: 'lavabomb', x: tx, y: ty, x0: x, y0: y, max: 0.6, r: 0.9 }) });
    G.delayed.push({ t: delay + 0.6, fn: () => {
      blastFx(tx, ty, 0.9, 3, 1);
      for (const e of G.enemies) if (!e.dead && dist(e, { x: tx, y: ty }) <= 0.9) applyHit(p, e, 1.2, { fx: true, fire: true });
      addLava(tx, ty, 0.55, 2, 'bomb');
    } });
  }
}

// 용암 장화 불길
function updateFirePatches(p, dt) {
  if (!G.firePatches || !G.firePatches.length) return;
  for (const f of G.firePatches) {
    f.t -= dt;
    const area = 4 + f.r * 10;                                                 // 지글지글: 불티 + 아지랑이 연기 + 가끔 튀는 방울
    if (Math.random() < dt * area) spawnParticles(f.x + rand(-f.r, f.r) * 0.7, f.y + rand(-f.r, f.r) * 0.7, { n: 1, color: ['#ff7a3d', '#ffd23f', '#fff1a0'], speed: 0.25, up: 2.2, grav: -1.2, life: 0.55, z: 0.05, size: 2 });
    if (Math.random() < dt * area * 0.35) spawnParticles(f.x + rand(-f.r, f.r) * 0.5, f.y + rand(-f.r, f.r) * 0.5, { n: 1, color: ['#a89488', '#c0aca0'], speed: 0.15, up: 0.8, grav: -0.8, life: 0.8, z: 0.5, size: 3 });
    if (Math.random() < dt * 1.5) spawnParticles(f.x + rand(-f.r, f.r) * 0.6, f.y + rand(-f.r, f.r) * 0.6, { n: 3, color: ['#ff9a3d', '#ffd23f'], speed: 1.2, up: 3, life: 0.4, z: 0.05, size: 2 });
    for (const e of G.enemies) if (!e.dead && dist(e, f) < f.r + 0.15) {
      if (!(G.time < (e.lavaNext || 0))) { e.lavaNext = G.time + 0.5; addBurn(p, e, comboTier(p, 'lava') >= 4 ? 2 : 1); }   // 적마다 0.5초에 1스택 (용암 8세트 2)
      if (hasFx(p, 'lavaSlow')) { e.slowT = Math.max(e.slowT || 0, 0.25); e.slowMul = Math.max(0.3, 1 - 0.35 * fxLv(p, 'lavaSlow')); }   // 끓는 피
    }
  }
  if (hasFx(p, 'lavaPop')) for (const f of G.firePatches) if (f.t <= 0) {     // 용암 파도: 사라질 때 터짐
    const R2 = f.r + 0.3;
    addEffect({ type: 'explosion', x: f.x, y: f.y, max: 0.3, color: '#e0442a', r: R2 });
    for (const e of G.enemies) if (!e.dead && dist(e, f) <= R2 && !(G.time < (e.popNext || 0))) { e.popNext = G.time + 0.3; applyHit(p, e, 0.6 * fxLv(p, 'lavaPop'), { fx: true, fire: true }); }
  }
  G.firePatches = G.firePatches.filter(f => f.t > 0);
  if (p.volcanoCd > 0) p.volcanoCd -= dt;
  tryVolcano(p);
}
// 불사조 깃털: 한 판에 한 번 부활
function tryPhoenix(p) {
  if (!hasFx(p, 'phoenix') || (p.phoenixUsed || 0) >= 1) return false;      // 한 판에 한 번 (레벨은 부활 HP 40→80%)
  p.phoenixUsed = (p.phoenixUsed || 0) + 1;
  p.hp = Math.round(p.maxHp * 0.4 * fxLv(p, 'phoenix')); p.dead = false; p.invulnT = Math.max(p.invulnT, 1.5);
  addText(p, '불사조 부활!', '#ffb03d', true, -56);
  HUD.banner('불사조 부활!', '불사조 깃털이 타올랐다');
  blastFx(p.x, p.y, 3, 12, 0);
  spawnParticles(p.x, p.y, { n: 30, color: ['#ff7a3d', '#ffd23f', '#fff'], speed: 5, up: 7, size: 4, life: 0.9 });
  for (const e of G.enemies) if (!e.dead && dist(e, p) <= 3) { applyHit(p, e, 2.0, { fx: true, fire: true }); addBurn(p, e, 5); }
  return true;
}

// 타오르는 의지: 주변 3칸 화상 적 수 (최대 5, 보스는 3명으로 셈) — 1명당 공속 +6% · 이속 +2%
function blazeN(p) {
  if (!hasFx(p, 'blazeBuff')) return 0;
  let n = 0;
  for (const e of G.enemies) if (!e.dead && e.burnStacks > 0 && dist(e, p) <= 3) n += e.data.boss ? 3 : 1;
  return Math.min(5, n);
}
function blazeOn(p) { return blazeN(p) > 0; }
function blazeSpdMul(p) { return 1 + 0.02 * blazeN(p) * fxLv(p, 'blazeBuff'); }
// 맞았을 때 (화염 방패)
function accOnHurt(p, src) {
  if (!src || src.dead || src.team !== 'enemy') return;
  voltOnHurt(p, src);
  strikeOnHurt(p);                                                         // 분노의 띠: 피격 시 강격 게이지
  if (hasFx(p, 'iceMail') && dist(src, p) <= 7 && !(G.time < (p.mailNext || 0))) { p.mailNext = G.time + 0.5; addChill(p, src, 3 * fxLv(p, 'iceMail')); }   // 서리 흉갑
  iceOnHurt(p, src);
  bondOnHurt(p, src);                                                      // 서리 핵
}
