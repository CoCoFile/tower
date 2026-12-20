// ============================================================
// bond.js — 결속 장신구 13종 (2026-12-20). 수치는 config.js BOND, 장신구는 ACCESSORIES (lines·bond·link)
//  결속 = 세트 태그 2개 (두 세트에 +1씩, 세트마다 결속은 먼저 얻은 2개까지만 셈 — accessory.js comboCount)
//  ① 기본 효과 (혼자 작동) + ② 연결 효과 (두 세트 모두 2단계 이상, bondLink)
//  교차 결속 (cross: 서로 다른 속성) = 속성 동조 (낮은 쪽 속성치 = 높은 쪽, bondSyncAtk) + 한 번에 하나
//  추가타 규칙: 결속이 만드는 피해는 fx 추가타 (적중 시 효과·깊은 상처 안 붙음), 중첩·횟수·쿨은 레벨 배율 없음 (피해·방어만 fxLv)
//  55층 엉겨 붙은 짐승 첫 처치(STORY_UNLOCKS 'bond') 다음 판부터 카드에 나옴 (accessory.js bondPool)
// ============================================================
const BOND_IDS = ACCESSORIES.filter(a => a.bond).map(a => a.id);
function bondAcc(fx) { return FX_ACC[fx]; }
// 연결 효과: 그 결속을 가지고 있고 두 세트 모두 2단계(1단계 효과) 이상
function bondLink(p, fx) { const a = bondAcc(fx); return !!(a && hasFx(p, fx) && a.lines.every(g => comboTier(p, g) >= 1)); }
function bondLinkOn(p, a) { return !!(p && a && a.link && accLv(p, a.id) > 0 && a.lines.every(g => comboTier(p, g) >= 1)); }
// 뇌기 세트가 들어간 결속이 있나 (volt.js voltOn)
function bondVolt(p) { for (const id of p.accs || []) { const a = ACC_BY_ID[id]; if (a && a.bond && a.lines.some(g => VOLT_LINES[g])) return true; } return false; }
// 교차 결속 속성 동조: 끼고 있으면 두 속성 중 낮은 쪽을 높은 쪽 값으로 (표시도 같은 값)
const BOND_RAW = { fire: p => fireAtkRaw(p), ice: p => iceAtkRaw(p), volt: p => voltAtkRaw(p) };
function bondSyncAtk(p, k, v) {
  if (!p || !p.accs) return v;
  for (const id of p.accs) {
    const a = ACC_BY_ID[id];
    if (!a || !a.cross || !a.cross.includes(k)) continue;
    const o = a.cross[0] === k ? a.cross[1] : a.cross[0];
    v = Math.max(v, BOND_RAW[o](p));
  }
  return v;
}
// 가장 높은 속성 배율 (번개 망령관: 과부하 낙뢰)
function bondMaxElemMul(p) { return 1 + Math.max(fireAtk(p), iceAtk(p), voltAtk(p)) / 100; }
function bondLichK(p) { return hasFx(p, 'bondLich') ? bondMaxElemMul(p) / voltMul(p) : 1; }   // 뇌기 배율 대신 최고 배율 (applyHit에서 voltMul이 곱해지므로 나눠 둠)
function bondBolt(p, t, mult, big) {                                       // 낙뢰 한 번 (추가타)
  if (!t || t.dead) return;
  skyBoltFx(t.x, t.y, !!big); SFX.play('zap', 0.6);
  applyHit(p, t, mult, { fx: true, volt: true });
}

// ---------------- 공통 훅 ----------------
// 직접 적중 (accessory.js accOnHit 끝)
function bondOnHit(p, t) {
  if (t.dead) return;
  const T = G.time;
  if (hasFx(p, 'bondEmber') && !(T < (p.emberNext || 0))) { p.emberNext = T + 0.5; addBurn(p, t, 1); }   // 불티 매듭: 화상 +1 (0.5초에 1번)
  if (hasFx(p, 'bondSteam') && t.burnStacks > 0 && t.chill > 0 && !(T < (t.steamNext || 0))) bondSteam(p, t);   // 증기 심장
}
// 스킬 사용 (accOnSkill): 번개 발자국 — 회피 후 2초 안에 쓴 스킬을 표시
function bondOnSkill(p) {
  if (hasFx(p, 'bondTrail') && p.trailUntil > G.time) { p.trailUntil = 0; p.trailCast = p.castId; }
}
// 스킬로 맞힌 적 (accOnSkillHit)
function bondOnSkillHit(p, t) {
  if (!t || t.dead) return;
  const B = BOND;
  if (hasFx(p, 'bondCell') && p.cellCast !== p.castId) {                   // 폭풍 축전기: 25% 작은 연쇄 (스킬 한 번에 1번)
    p.cellCast = p.castId;
    if (Math.random() < B.cell.chance) chainLightning(p, t, fxLv(p, 'bondCell'), { mult: B.cell.mult, jumps: B.cell.jumps, small: true });
  }
  if (hasFx(p, 'bondTrail') && p.trailCast === p.castId && p.trailDone !== p.castId) {   // 번개 발자국: 처음 맞힌 적에서 연쇄
    p.trailDone = p.castId;
    chainLightning(p, t, fxLv(p, 'bondTrail'), { mult: B.trail.mult, jumps: B.trail.jumps });
  }
  if (hasFx(p, 'bondFlint') && comboTier(p, 'chain') < 1 && p.flintCast !== p.castId) {   // 뇌화 부싯돌: 연쇄 세트가 없으면 20% 작은 연쇄
    p.flintCast = p.castId;
    if (Math.random() < B.flint.soloChance) chainLightning(p, t, fxLv(p, 'bondFlint'), { mult: B.cell.mult, jumps: 2, small: true });
  }
  if (hasFx(p, 'bondLich') && !overOn(p) && p.lichOverT > 0 && t.lichCast !== p.castId) {   // 번개 망령관 짧은 과부하: 스킬 적중 낙뢰
    t.lichCast = p.castId;
    const m = B.lich.soloMult * fxLv(p, 'bondLich') * bondLichK(p);
    G.delayed.push({ t: 0.05, fn: () => bondBolt(p, t, m, true) });
  }
}
// 처치 (accOnKill)
function bondOnKill(p, v) {
  if (!v || v.data.totem) return;
  const T = G.time, B = BOND;
  if (hasFx(p, 'bondWick') && !(T < (p.wickKillNext || 0))) { p.wickKillNext = T + B.wick.gap; bondLava(v.x, v.y, B.wick.killR, B.wick.killDur); }   // 용암 심지: 처치 자리 작은 용암
  if (hasFx(p, 'bondCoffin') && ((v.chill || 0) >= chillMax(p) || v.frozenT > 0)) bondCoffinRaise(p, v);   // 망령 얼음관
}
// 피격 (accOnHurt · 결정이 막은 피격도 ice.js crystalAbsorb에서)
function bondOnHurt(p, src) {
  if (!src || src.dead || src.team !== 'enemy' || !hasFx(p, 'bondCore')) return;
  if (G.time < (src.coreNext || 0)) return;
  src.coreNext = G.time + 0.5;
  addChill(p, src, BOND.core.chill);                                       // 서리 핵: 공격한 적 한기 2
}
// 회피 (player.js doDodge · doTeleport)
function bondOnDodge(p) { if (hasFx(p, 'bondTrail')) p.trailUntil = G.time + BOND.trail.window; }
// 조건부 방어 (accessory.js condDef)
function bondDef(p) { return p.bondDefT > 0 ? BOND.hammer.def * fxLv(p, 'bondHammer') : 0; }

// ---------------- 화기 ----------------
// 점화 공통 쿨 (accessory.js igniteTarget 맨 앞): 같은 적은 점화가 터진 뒤 1.5초 동안 다시 점화 안 됨 (자동·연쇄 점화 포함)
function igniteBlocked(t) { return G.time < (t.igCdUntil || 0); }
function igniteMark(t) { t.igCdUntil = G.time + BOND.wick.reIgnite; }
// 용암 심지 연결: 용암 위 적 점화 피해 배율
function bondWickMul(p, e) { return bondLink(p, 'bondWick') && onLava(e) ? 1 + BOND.wick.bonus * fxLv(p, 'bondWick') : 1; }
// 결속 용암: 동시에 최대 3개 (넘으면 오래된 것부터)
function bondLava(x, y, r, dur) {
  addLava(x, y, r, dur, 'bond');
  const list = G.firePatches.filter(f => f.src === 'bond');
  while (list.length > BOND.wick.max) { const o = list.shift(); G.firePatches.splice(G.firePatches.indexOf(o), 1); }
}
// 점화가 터진 뒤 (igniteTarget: 피해 계산 다음에 부름 → 새 용암이 같은 점화에 다시 계산되지 않음)
function bondOnIgnite(p, t, x, y) {
  const T = G.time, B = BOND;
  if (bondLink(p, 'bondWick') && !(T < (p.wickIgNext || 0))) { p.wickIgNext = T + B.wick.gap; bondLava(x, y, B.wick.igniteR, B.wick.igniteDur); }
  if (bondLink(p, 'bondEmber') && !(T < (p.emberSwordNext || 0)) && !t.dead) {   // 불티 매듭: 불꽃 검 (4초에 1번)
    p.emberSwordNext = T + B.ember.cd;
    if (hasFx(p, 'sunSword')) sunSwordSlash(p, fxLv(p, 'sunSword'), 1, t);   // 진짜 태양검 (그 장신구 피해·범위, 5회 카운트는 안 건드림)
    else bondEmberSword(p, t);
  }
}
// 불꽃 검 (태양검의 작은 판): 대상 ATK 100% + 주변 1.5칸 40% + 화상 2. 연출은 태양검 0.7배
function bondEmberSword(p, t) {
  const B = BOND.ember, lv = fxLv(p, 'bondEmber');
  const fx = { type: 'sunsword', x: t.x, y: t.y, follow: t, max: 1.25, hitK: 0.3, big: false };
  addEffect(fx);
  addText(t, '불꽃 검', '#ffd23f', true, -70);
  G.delayed.push({ t: 0.375, fn: () => {
    const x = t.dead ? fx.x : t.x, y = t.dead ? fx.y : t.y;
    fx.follow = null; fx.x = x; fx.y = y;
    blastFx(x, y, 1.5 * 0.7, 3, 1, true);
    for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= 1.5) {
      applyHit(p, e, (e === t ? B.smallMul : B.smallAoe) * lv, { fx: true, fire: true });
      if (!e.dead) addBurn(p, e, B.burn);                                    // 추가타 화상: 점화는 다음 직접 공격부터
    }
  } });
}
// 증기 심장: 주변 1.8칸 (화상+한기 중첩) × ATK 8%, 화기·냉기 중 높은 쪽 배율 한 번 + 받는 피해 +15% 2초. 중첩 소모 없음
function bondSteam(p, t) {
  const S = BOND.steam, T = G.time;
  t.steamNext = T + S.cd;
  const n = (t.burnStacks || 0) + (t.chill || 0), mult = n * S.per * fxLv(p, 'bondSteam'), el = fireAtk(p) >= iceAtk(p) ? 'fire' : 'ice';
  const x = t.x, y = t.y;
  addText(t, '증기 폭발!', '#e8f0f4', true, -50);
  addEffect({ type: 'ring', x, y, max: 0.45, color: 'rgba(230,240,245,0.9)', r: S.r });
  spawnParticles(x, y, { n: 22, color: ['#ffffff', '#dfe8ee', '#b8c8d0', '#ffcf9a'], speed: 2.2, up: 2.6, grav: -1.2, size: 5, life: 0.9, z: 0.4 });
  SFX.play('fire', 0.7); SFX.play('ice', 0.5);
  for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= S.r) {
    applyHit(p, e, mult, { fx: true, [el]: true, noElemFx: true });
    if (!e.dead) e.steamVuln = T + S.vulnDur;
  }
}
function bondSteamMul(tgt) { const p = G.player; return tgt.steamVuln > G.time && p ? 1 + BOND.steam.vuln * (fxLv(p, 'bondSteam') || 1) : 1; }   // combat.js applyHit

// ---------------- 냉기 ----------------
// 얼음 결정 채우기: 서리 핵 3초 · 서리 망치추 5초, 둘 다 있으면 합쳐서 3초에 1개. 가득이면 아무 일 없음(쿨도 안 돎), 재생 타이머 안 건드림
function bondCrystal(p, kind) {
  const T = G.time, both = hasFx(p, 'bondCore') && hasFx(p, 'bondHammer');
  const own = kind === 'core' ? 'bondCoreNext' : 'bondHammerNext', cd = kind === 'core' ? BOND.core.cd : BOND.hammer.cd;
  if (T < (p[own] || 0) || (both && T < (p.bondCrystNext || 0))) return false;
  if (!crystalGrow(p)) return false;
  p[own] = T + cd; p.bondCrystNext = T + BOND.crystalShareCd;
  addText(p, '결정 +1', '#bfe6ff', false, -46);
  return true;
}
function bondOnShatter(p) { if (bondLink(p, 'bondCore')) bondCrystal(p, 'core'); }   // ice.js shatter
// 서리 망치추 연결: 다음 반사 1번 2배 (ice.js crystalAbsorb, 쌓이지 않음)
function bondReflectMul(p) { if (!p.reflDouble) return 1; p.reflDouble = false; return BOND.hammer.reflectMul; }
// 망령 얼음관: 얼음 해골 5초 (기본 망자 능력치, 망자 최대 수에 안 셈, 동시에 2)
function bondCoffinRaise(p, v) {
  const live = (p.minions || []).filter(m => !m.dead && m.mtype === 'coffin');
  if (live.length >= BOND.coffin.max) return;
  const x = v.x, y = v.y;
  addEffect({ type: 'raise', x, y, max: 0.7 });
  G.delayed.push({ t: 0.4, fn: () => {
    if (!G.player || G.player !== p || p.dead) return;
    if ((p.minions || []).filter(m => !m.dead && m.mtype === 'coffin').length >= BOND.coffin.max) return;
    const m = makeMinion(p, 'goblin', baseStatsOf('goblin', G.floor), 'skel');
    m.mtype = 'coffin'; m.lifeT = BOND.coffin.dur; m.x = x; m.y = y; clampToMap(m);
    p.minions = (p.minions || []).filter(o => !o.dead).concat(m);
    addText(m, '얼음 해골', '#9fdcff', false, -36);
    spawnParticles(x, y, { n: 12, color: ['#ffffff', '#bfe8ff', '#5ab0e0'], speed: 1.8, up: 3 });
    SFX.play('raise', 0.7);
  } });
}
// 망자 공격 한기 (combat.js applyHit 망자 냉기 적중): 망령 얼음관 연결 +2 → 망자도 깨짐을 일으킴 (깨짐 피해는 플레이어 ATK 기준, shatter)
function bondMinionChill(p) { return bondLink(p, 'bondCoffin') ? BOND.coffin.chill : 0; }

// ---------------- 뇌기 ----------------
// 연쇄 번개 보정 (volt.js chainLightning 시작): 폭풍 축전기 연결 = 과부하 중 +2번·끝 낙뢰 / 뇌화 부싯돌 = 튈 때마다 화상, 화상 4 이상이면 +1번(최대 +3)
function bondChainMods(p) {
  return {
    cell: bondLink(p, 'bondCell') && (p.overT > 0 || p.lichOverT > 0),
    flint: hasFx(p, 'bondFlint'), plus: 0,
  };
}
function bondOnChainHit(p, mods, to) { if (mods.flint && !to.dead) addBurn(p, to, BOND.flint.burn); }
function bondChainExtra(mods, nx) {
  if (!mods.flint || mods.plus >= BOND.flint.maxPlus || !((nx.burnStacks || 0) >= BOND.flint.need)) return 0;
  mods.plus++; return BOND.flint.plus;
}
function bondChainEnd(p, mods, end) {
  if (!mods.cell || mods.cellDone || !end || end.dead) return;
  mods.cellDone = true;
  bondBolt(p, end, BOND.cell.bolt * fxLv(p, 'bondCell'), true);
}
// 번개 발자국 연결: 번개 돌진에 맞은 첫 적에서 연쇄 번개 (세트 위력, 돌진 한 번에 1번) — volt.js updateVoltDash
function bondOnDashHit(p, e) {
  if (p.boltHit.size !== 1 || !bondLink(p, 'bondTrail') || e.dead) return;
  chainLightning(p, e);
}
// 번개 망령관: 과부하 중인가 (진짜 과부하 또는 짧은 과부하)
function lichOver(p) { return hasFx(p, 'bondLich') && (p.overT > 0 || p.lichOverT > 0); }
// 소환물(망자·무구)이 적을 맞힘 → 낙뢰 ATK 60% × 0.5 (플레이어 ATK, 최고 속성치 배율). 소환물마다 1초에 1번, 과부하 한 번에 12번
function bondSummonHit(p, who, tgt) {
  if (!p || !lichOver(p) || !tgt || tgt.dead || tgt.team !== 'enemy') return;
  const L = BOND.lich, T = G.time;
  if (T < (who.lichNext || 0) || (p.lichCount || 0) >= L.cap) return;
  who.lichNext = T + L.perSec; p.lichCount = (p.lichCount || 0) + 1;
  const m = VOLT.overBolt * L.minionMul * fxLv(p, 'bondLich') * bondLichK(p);
  G.delayed.push({ t: 0.05, fn: () => bondBolt(p, tgt, m, false) });
}

// ---------------- 기예 × 속성 ----------------
// 무구 대상 (arms.js armsTarget): 불꽃 담금쇠 연결 = 사거리 안 화상이 가장 많은 적 먼저
function bondArmsTarget(p, except) {
  if (!bondLink(p, 'bondTemper')) return null;
  let best = null, bn = 0;
  for (const e of G.enemies) { if (!armsFoe(e) || e === except || dist(p, e) > ARMS.range) continue; if ((e.burnStacks || 0) > bn) { bn = e.burnStacks; best = e; } }
  return best;
}
function bondArmsMul(p, e) { return bondLink(p, 'bondTemper') && (e.burnStacks || 0) >= BOND.temper.need ? 1 + BOND.temper.bonus * fxLv(p, 'bondTemper') : 1; }
// 무구 한 대 맞힌 뒤 (arms.js armsHit)
function bondOnArmsHit(p, e, k) {
  if (!e.dead && hasFx(p, 'bondTemper')) addBurn(p, e, BOND.temper.burn);   // 불꽃 담금쇠: 화상 2
  if (!e.dead && hasFx(p, 'bondArmory')) addChill(p, e, BOND.armory.chill); // 군주의 무기고: 한기 2
  if (k) bondSummonHit(p, armsState(p, k), e);                             // 번개 망령관: 과부하 무구
}
// 군주의 무기고 연결: 무구가 휘두를 때 가장 가까운 망자 1명도 같은 무구로 (피해 50%, 망자의 대상에게, 고유 효과·깊은 상처 없음)
function bondArmoryEcho(p, k, mult) {
  if (!bondLink(p, 'bondArmory')) return;
  const ms = (p.minions || []).filter(m => !m.dead && !(m.spawnT > 0) && m.tgt && armsFoe(m.tgt)).sort((a, b) => dist(a, p) - dist(b, p));
  const m = ms[0]; if (!m) return;
  const t = m.tgt, T = G.time;
  const f = { key: k, tx: t.x, ty: t.y, th: Math.atan2(m.y - t.y, m.x - t.x), sg: Math.random() < 0.5 ? 1 : -1, tgt: t, t0: T,
    dur: ARMS_T.appear + ARMS_T.swing + ARMS_T.hold + ARMS_T.vanish, ghost: true, sc: BOND.armory.scale };
  G.armsFx.push(f);
  G.delayed.push({ t: ARMS_T.appear + ARMS_T.swing * ARMS_T.hitAt[k], fn: () => {
    if (p.dead || !armsFoe(t)) return;
    applyHit(p, t, mult * BOND.armory.mult, { fx: true, noCrit: true });
    spawnParticles(t.x, t.y, { n: 6, color: ['#cfeaff', '#7ab8ff', '#ffffff'], speed: 2, up: 1.2, size: 2, life: 0.3 });
  } });
}
// 강격이 터짐 (strike.js strikeHit, 강격 한 번에 처음 맞은 적 1번)
function bondOnStrike(p, e) {
  const B = BOND, T = G.time;
  if (hasFx(p, 'bondHammer')) {                                            // 서리 망치추
    p.bondDefT = B.hammer.defDur;
    if (bondLink(p, 'bondHammer')) { bondCrystal(p, 'hammer'); p.reflDouble = true; }
  }
  if (hasFx(p, 'bondAnvil')) {                                             // 천둥 모루
    const ex = e.x, ey = e.y, lv = fxLv(p, 'bondAnvil');
    if (bondLink(p, 'bondAnvil') && p.overT > 0) {                          // 연결: 과부하 중 낙뢰 3번 (주변 1칸)
      for (let i = 0; i < B.anvil.bolts; i++) G.delayed.push({ t: 0.1 + B.anvil.gap * i, fn: () => {
        skyBoltFx(ex, ey, i === B.anvil.bolts - 1); SFX.play('zap', 0.7); G.shake = Math.max(G.shake || 0, 0.1);
        for (const o of G.enemies) if (!o.dead && dist(o, { x: ex, y: ey }) <= B.anvil.r) applyHit(p, o, B.anvil.mult * lv, { fx: true, volt: true });
      } });
    }
    if (overOn(p)) { if (!(p.overT > 0) && p.overWait > 0) { p.overWait = Math.max(0, p.overWait - B.anvil.overCut); addText(p, '과부하 -2초', '#d6c8ff', false, -46); } }
    else G.delayed.push({ t: 0.08, fn: () => bondBolt(p, e, B.anvil.soloBolt * lv, true) });   // 과부하가 없으면 강격 대상에게 낙뢰
  }
}

// ---------------- 매 프레임 (accessory.js updateAccessory) ----------------
function updateBond(p, dt) {
  if (p.bondDefT > 0) p.bondDefT -= dt;
  for (const m of p.minions || []) if (m.mtype === 'coffin' && !m.dead) {  // 망령 얼음관 해골: 5초
    m.lifeT -= dt;
    if (m.lifeT <= 0) { m.dead = true; addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#bfe8ff', r: 0.8 }); spawnParticles(m.x, m.y, { n: 8, color: ['#ffffff', '#bfe8ff'], speed: 1.2, up: 2 }); }
  }
  if (!hasFx(p, 'bondLich')) { p.lichOverT = 0; return; }
  const L = BOND.lich, over = p.overT > 0 || p.lichOverT > 0;
  if (over && !p.lichWasOver) p.lichCount = 0;                              // 과부하 한 번마다 소환물 낙뢰 12번
  p.lichWasOver = over;
  if (overOn(p)) { p.lichOverT = 0; return; }
  if (p.lichOverT > 0) {                                                    // 짧은 과부하 (과부하 세트가 없을 때)
    p.lichOverT -= dt;
    if (Math.random() < dt * 10) spawnParticles(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), { n: 1, color: ['#ffffff', '#d6c8ff'], speed: 0.6, up: 2.5, grav: 0, life: 0.4, z: 0.6, size: 2 });
    if (p.lichOverT <= 0) { p.lichOverT = 0; p.lichWait = L.soloEvery; }
    return;
  }
  if (p.lichWait === undefined) p.lichWait = L.soloEvery;
  if (G.enemies.some(e => !e.dead && !e.data.totem)) p.lichWait -= dt;
  if (p.lichWait <= 0) {
    p.lichOverT = L.soloDur;
    addText(p, '과부하!', '#d6c8ff', false, -56);
    SFX.play('zap', 0.7); voltBurstFx(p.x, p.y, 1.0, 0.35, true);
  }
}
// 과부하 소환물 표시 (render_unit.js 망자 필터): 보랏빛 전기 테두리
function bondSummonOver(u) { const p = G.player; return !!(p && u.team === 'minion' && lichOver(p)); }

// ---------------- 표시 ----------------
// 카드 짧은 설명: "결속: A · B" + 기본 효과 (short.js SHORT)
for (const id of BOND_IDS) { const a = ACC_BY_ID[id]; SHORT[id] = `결속: ${a.lines.map(g => ALL_LINES[g].name).join(' · ')} — ${a.desc}`; }
// 자세히 보기: 연결 효과 (켜져 있으면 금색, 아니면 회색) + 세트별 "결속 n/2"
function bondDetailHtml(p, a) {
  if (!a || !a.bond) return '';
  const sets = a.lines.map(g => { const L = ALL_LINES[g], t = p ? comboTier(p, g) : 0; return `<span style="color:${L.color}">${L.icon} ${L.name}${p ? ` ${comboCount(p, g)}개 · 결속 ${bondCountIn(p, g)}/${BOND.maxPerSet}` : ''}${p && t >= 1 ? ' ✔' : ''}</span>`; }).join(' · ');
  const on = bondLinkOn(p, a);
  const link = a.link ? `<div class="bond-link ${on ? 'on' : ''}"><b>연결</b> (두 세트 모두 2단계 이상)${on ? ' — 켜짐' : ''}: ${a.link}</div>` : `<div class="bond-link on"><b>교차 결속</b>: 속성 동조 · 한 번에 하나만 가질 수 있음</div>`;
  return `<div class="bond-sets">🪢 ${sets}</div>${link}`;
}
