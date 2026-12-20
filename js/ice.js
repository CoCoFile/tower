// ============================================================
// ice.js — 냉기 장신구 (2026-12-07)
//  공통 상태 = 한기(e.chill): 중첩당 이동·공격 속도 감소. 세트끼리는 한기만 같이 씀
//  2026-12-10: 냉기 = 지속 싸움 → 한기는 적중이 아니라 '한기 오라'(내 주변, 1초마다)로 쌓임 (다단 히트가 유리하지 않게)
//  ① 절대영도: 오라 → 쌓인다 → 느려진다 → 얼었다 → 깨진다 (4개 깨짐, 8개 깨짐 강화)
//  ② 서리 군주: 한기로 쓰러뜨린 적이 망자로 (p.minions, 다음 층에도 따라옴)
//  ③ 빙정 갑주: 얼음 결정 = 임시 체력(p.crystHp) + 냉기 반사
//  공용: 혹한의 뿔피리 [F] 한파
// ============================================================

// 냉기 속성: 1당 내 냉기 피해 +1% (장신구 stat.iceAtk + 절대영도 4개 +20). 망자 피해에는 안 붙음
function iceAtkRaw(p) { const t = comboTier(p, 'zero'); return (p.iceAtk || 0) + (t >= 2 ? 10 : 0) + (t >= 3 ? 10 : 0); }
function iceAtk(p) { return bondSyncAtk(p, 'ice', iceAtkRaw(p)); }   // 교차 결속: 속성 동조 (bond.js) —   // 절대영도 4·6세트 +10씩 (2026-12-16)
function iceMul(p) { return 1 + iceAtk(p) / 100; }
function chillMax(p) { return CHILL.max; }                                      // 2026-12-16: 빙결석의 최대 중첩 감소 없앰
function shatterOn(p) { return comboTier(p, 'zero') >= 1 || hasFx(p, 'freezeStone'); }   // 절대영도 2세트 또는 빙결석
// 한기 오라 (절대영도 2세트): 내 주변 R칸 적에게 1초마다 한기 (8세트 +1칸 · 2중첩)
function auraOn(p) { return p && comboTier(p, 'zero') >= 1; }
function auraR(p) { return CHILL.auraR + (comboTier(p, 'zero') >= 4 ? 1 : 0) + 0.5 * fxLv(p, 'chillBasic'); }   // 한기 부적 +0.5칸/Lv
function updateAura(p, dt) {
  const cc = fxLv(p, 'chillBasic');
  if (cc && G.enemies.some(e => !e.dead)) {                                    // 한기 부적: 2초마다 주변 2칸 한기 1 (오라 없이도)
    p.charmChillT = (p.charmChillT || 0) - dt;
    if (p.charmChillT <= 0) { p.charmChillT = 2; for (const e of G.enemies) if (!e.dead && !e.data.totem && dist(e, p) <= 2) addChill(p, e, cc); }
  }
  if (!auraOn(p)) { p.auraT = 0; return; }
  p.auraT = (p.auraT || 0) - dt;
  if (p.auraT > 0) return;
  p.auraT = 1;
  const R = auraR(p), n = comboTier(p, 'zero') >= 4 ? 2 : 1;
  for (const e of G.enemies) if (!e.dead && !e.data.totem && dist(e, p) <= R + (e.size || 1) * 0.2) addChill(p, e, n);
}
// 한기 둔화 배율 (이동·공격 속도). 보스는 절반만
function chillMul(e) {
  if (!(e.chill > 0) || e.team !== 'enemy') return 1;
  return Math.max(0.25, 1 - CHILL.per * e.chill * (e.data.boss ? CHILL.bossMul : 1));
}
// 공격 예고가 차오르는 속도: 둔화 + 절대영도 4개(중첩당 예고 +5%)
function chillWindMul(e) { return chillMul(e) * armsAtkMul(e); }   // 도끼 둔화도 예고를 늘림   // 2026-12-16: 절대영도 6세트의 예고 느려짐 없앰

// 한기 쌓기
function addChill(p, e, n) {
  if (!p || !e || e.dead || e.team !== 'enemy' || e.data.totem || !(n > 0)) return;
  if (e.frozenT > 0 || G.time < (e.chillImm || 0)) return;
  const mx = chillMax(p), before = e.chill || 0;
  if (!before) e.chillStore = 0;
  e.chill = Math.min(mx, before + rndN(n)); e.chillT = CHILL.dur;
  if (Math.random() < 0.6) spawnParticles(e.x, e.y, { n: 1 + Math.min(3, n), color: ['#bfe8ff', '#ffffff', '#8fdcff'], speed: 0.8, up: 1.8, grav: 1.5, life: 0.5 });
  if (e.chill >= mx && before < mx) {
    if (shatterOn(p)) freezeEnemy(p, e);
    else addText(e, '한기 최대', '#bfe8ff', false, -34);
  }
}
function freezeEnemy(p, e) {
  e.frozenT = CHILL.freeze * (e.data.boss ? CHILL.bossMul : 1);
  e.windupT = 0; e.kbT = 0;
  addText(e, '빙결', '#d8f4ff', true, -40);
  SFX.play('freeze');
  spawnParticles(e.x, e.y, { n: 12, color: ['#ffffff', '#bfe8ff', '#8fdcff'], speed: 1.5, up: 2.5 });
}
// 절대영도(시그): 한기가 쌓인 동안 받은 피해의 50% 저장 → 깨질 때 추가로 폭발
function storeChillDmg(e, dmg, opt) {
  const p = G.player;
  if (!p || opt.stored || !hasFx(p, 'absZero')) return;
  e.chillStore = (e.chillStore || 0) + dmg * CHILL.storePct * fxLv(p, 'absZero');   // 40%, 2026-12-16 상한 없앰
}
// 냉기 피해 직접 주기 (반사·저장 폭발 등 정해진 양)
function dealIce(p, t, amount, opt) {
  if (!t || t.dead || t.team !== 'enemy' || amount <= 0) return;
  if (t.shielded) return;
  opt = opt || {};
  const d = Math.max(1, Math.round(amount * (opt.noMul ? 1 : iceMul(p) * playerDmgMul(p, t))));
  t.hp -= d; t.hitFlash = 0.08;
  addText(t, String(d), DMG_COLOR.ice, false, -8);
  if (t.hp <= 0) { t.hp = 0; onDeath(t, p); return; }
  if (opt.chill) addChill(p, t, opt.chill);
}

// 매 프레임 (적마다): 한기 시간, 빙결 → 깨짐, 서리 안개. true면 이번 프레임 행동 안 함
function updateChill(e, dt) {
  const p = G.player;
  if (e.frozenT > 0) {
    e.frozenT -= dt;
    if (e.frozenT <= 0) { e.frozenT = 0; shatter(p, e); }
    return true;
  }
  if (!(e.chill > 0)) return false;
  e.chillT -= dt;
  if (e.chillT <= 0) {                                                   // 안 쌓이면 1초에 1씩 빠짐
    e.chill = Math.max(0, e.chill - 1); e.chillT = 1;
    if (!e.chill) { e.chillStore = 0; return false; }
  }
  if (Math.random() < dt * (1 + e.chill * 0.5)) spawnParticles(e.x + rand(-0.25, 0.25), e.y + rand(-0.25, 0.25), { n: 1, color: ['#dff4ff', '#9fdcff'], speed: 0.2, up: 0.6, grav: 0.6, life: 0.6, z: 0.5, size: 2 });
  if (p && e.chill >= 5 && hasFx(p, 'frostMist')) {                     // 서리 안개: 주변에 한기 번짐
    e.mistT = (e.mistT || 0) - dt;
    if (e.mistT <= 0) {
      e.mistT = 1;
      for (const o of G.enemies) if (!o.dead && o !== e && dist(o, e) <= 2) addChill(p, o, fxLv(p, 'frostMist'));
      addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: 'rgba(200,236,255,0.6)', r: 2 });
    }
  }
  return false;
}
// 깨짐: 빙결이 풀리는 순간 주변 냉기 피해 + 한기 전이 (→ 연쇄)
function shatter(p, e, depth) {
  if (!p || e.dead) return;
  depth = depth || 0;
  const zt = comboTier(p, 'zero'), zero = hasFx(p, 'absZero'), big = zt >= 4;   // 8세트: 대붕괴
  const R = CHILL.shatterR + (zero ? 1 : 0) + (big ? 1 : 0), chillN = zero ? 5 : CHILL.shatterChill;
  const mult = CHILL.shatterMult * (zt >= 3 ? 1.1 : 1) * (big ? CHILL.bigMul : 1);   // 6세트 +10%
  const stored = zero ? (e.chillStore || 0) : 0;
  const x = e.x, y = e.y;
  bondOnShatter(p);                                                        // 서리 핵 연결: 결정 +1 (3초에 1번)
  e.chillImm = G.time + (big ? CHILL.bigImm : CHILL.imm);
  addText(e, stored > 0 ? '절대영도!' : big ? '대붕괴!' : '깨짐!', '#d8f4ff', true, -48);
  iceBurstFx(x, y, R, stored > 0 || big ? 1 : 0.6);
  if (big) G.shake = Math.max(G.shake || 0, 0.2);
  SFX.play('shatter');
  const hit = G.enemies.filter(o => !o.dead && dist(o, { x, y }) <= R);
  for (const o of hit) {
    applyHit(p, o, o === e ? mult : mult * (big ? CHILL.bigSide : 0.5), { fx: true, ice: true, chill: 0, stored: true });   // 주변: 기본 절반, 대붕괴는 bigSide
    if (stored > 0) dealIce(p, o, stored * (o === e ? 1 : 0.25), { noMul: true });
  }
  if (!e.dead) { e.chill = 0; e.chillStore = 0; }
  for (const o of hit) if (o !== e && !o.dead) addChill(p, o, chillN);   // 주변 한기 → 쌓이면 다시 깨짐 (연쇄)
  if (hasFx(p, 'winterRing') && depth < 3) {                               // 겨울 왕의 반지: 맞은 적 중 한기가 최대인 적도 바로 깨짐 (연쇄 최대 3회)
    const nx = hit.filter(o => o !== e && !o.dead && (o.frozenT > 0 || (o.chill || 0) >= chillMax(p))).sort((a, b) => (b.chill || 0) - (a.chill || 0))[0];
    if (nx) G.delayed.push({ t: 0.12, fn: () => { if (!nx.dead) { nx.frozenT = 0; shatter(p, nx, depth + 1); } } });
  }
}

// 적중 (평타·스킬, 장신구 자체 피해 제외): 서리 반지·빙결석 한기, 결정 흡수 충전, 두꺼운 얼음 반격
function iceOnHit(p, t) {
  if (t.dead) return;
  const was = (t.chill || 0) > 0;
  const n = fxLv(p, 'frostEdge') + fxLv(p, 'freezeStone');                   // 서리 반지·빙결석: 적중 시 한기 1 (×레벨·숙련, 소수는 확률)
  if (n) addChill(p, t, n);
  if (was && hasFx(p, 'frostEdge') && !t.dead) applyHit(p, t, CHILL.ringMult * fxLv(p, 'frostEdge'), { fx: true, ice: true, chill: 0 });   // 한기 적에게 냉기 추가타 10%
  if (p.absorbN > 0 && !t.dead) { p.absorbN--; applyHit(p, t, 0.5 * fxLv(p, 'crystAbsorb'), { fx: true, ice: true, chill: 0 }); }   // 결정 흡수
  const th = p.thick;
  if (th && th.e === t && G.time - th.t <= 1 && !(G.time < (t.thickNext || 0)) && !t.dead) {   // 두꺼운 얼음: 피격 후 1초 안에 그 적을 공격 → 냉기 반격
    t.thickNext = G.time + 1; p.thick = null;
    addText(t, '반격', '#bfe6ff', false, -36);
    applyHit(p, t, 1.0 * fxLv(p, 'thickIce') * (th.cryst ? 2 : 1), { fx: true, ice: true, chill: 0 });
  }
}
// 피격 (HP까지 들어온 피격): 두꺼운 얼음 기록 — 결정이 막은 피격은 crystalAbsorb에서 기록
function iceOnHurt(p, src) { if (hasFx(p, 'thickIce') && !(p.thick && p.thick.t === G.time)) p.thick = { e: src, t: G.time, cryst: false }; }
// 회피: 빠른 결빙 — 결정 1개 생성 (10초마다)
function iceOnDodge(p) {
  if (!hasFx(p, 'quickFreeze') || G.time < (p.qfNext || 0) || !crystalMax(p)) return;
  p.qfNext = G.time + CRYSTAL.quickCd; crystalGrow(p);
}
// 스킬 사용: 고드름 주머니 · 서리 손아귀
function iceOnSkill(p, t) {
  if (hasFx(p, 'icicle')) {
    const near = G.enemies.filter(e => !e.dead && !e.data.totem && dist(e, p) <= 6).sort((a, b) => dist(a, p) - dist(b, p));
    for (let i = 0, ni = Math.round(3 * fxLv(p, 'icicle')); i < ni && near.length; i++) {
      const e = near[i % near.length];
      G.delayed.push({ t: 0.06 * i, fn: () => { if (!e.dead) fireProjectile(p, { target: e, speed: 12, mult: 0.2, kind: 'icicle', color: '#cfefff', size: 5, hitOpt: { fx: true, ice: true, chill: 1 } }); } });
    }
  }
  if (hasFx(p, 'frostGrip') && !(G.time < (p.gripNext || 0)) && minionsCounted(p).length < minionCap(p)) {
    let best = null, bd = 5;
    for (const c of G.corpses || []) { const d = dist(c, p); if (d < bd) { bd = d; best = c; } }
    if (best) {
      p.gripNext = G.time + MINION.gripCd;
      G.corpses = G.corpses.filter(c => c !== best);
      addEffect({ type: 'bolt', x: p.x, y: p.y, x2: best.x, y2: best.y, max: 0.25, color: '#9fdcff', r: 0 });
      raiseMinion(p, best, false);
    }
  }
}
// 처치: 망자 일으키기 · 뿔피리 쿨 · 쓰러진 자리 기록
function iceOnKill(p, v, src) {
  if (!v || v.data.totem) return;
  if (p.fhornCd > 0 && hasFx(p, 'frostHorn')) p.fhornCd = Math.max(0, p.fhornCd - FROST_HORN.killCd);
  if (src && src.team === 'minion' && !src.dead && hasFx(p, 'soulHarvest')) {   // 영혼 수확
    const sk = fxLv(p, 'soulHarvest');
    src.hp = Math.min(src.maxHp, src.hp + src.maxHp * 0.2 * sk);
    if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * sk * healMul(p, 'other'));
    spawnParticles(v.x, v.y, { n: 5, color: ['#9fdcff', '#ffffff'], speed: 0.6, up: 2, grav: 0, life: 0.6, toward: src });
  }
  if (!v.data.boss && !v.data.kingAI) {
    G.corpses = (G.corpses || []).concat({ x: v.x, y: v.y, kind: v.kind, hp: v.maxHp, atk: v.atk, def: v.def }).slice(-12);
  }
  const lt = comboTier(p, 'lord');
  if (v.data.kingAI) return;
  if (v.data.boss) { if (lt >= 4) raiseMinion(p, v, true); return; }   // 8세트: 보스 망자
  if (lt >= 1 && ((v.chill || 0) >= CHILL.raiseAt || v.frozenT > 0)) raiseMinion(p, v, false);
  else if (hasFx(p, 'coldSoul') && (v.chill || 0) > 0 && Math.random() < MINION.soulChance * fxLv(p, 'coldSoul')) raiseMinion(p, v, false);   // 차가운 영혼: 한기 적 처치 시 20%
}

// ============================================================
// ② 서리 군주: 망자
// ============================================================
// 망자 최대 수 (2026-12-16): 서리 군주 장신구가 있으면 기본 1 · 2세트 2 · 4세트 3 + 얼음 군단기 1 + 서리 왕관 2 (×레벨·숙련, 소수는 확률로 한 번 굴림). 서리 기사는 안 셈
function minionCap(p) {
  if (!comboCount(p, 'lord')) return 0;
  const t = comboTier(p, 'lord');
  return (t >= 2 ? 3 : t >= 1 ? 2 : 1) + fxCap(p, 'iceBanner', 1) + fxCap(p, 'frostCrown', 2);
}
function minionsCounted(p) { return (p.minions || []).filter(m => !m.dead && m.mtype !== 'knight' && m.mtype !== 'coffin' && m.mtype !== 'cult'); }   // 서리 기사·망령 얼음관 해골은 안 셈
// 망자 능력치: 원래 적 × 배율(일반 50% · 해골 40% · 보스 30% · 서리 기사 100%) × (1 + 보정). 2026-12-16: 90% 상한 없앰
//  HP 보너스(서리 묘비)는 예외: 레벨·숙련 배율을 완만하게(softLv) → 최대 레벨 + 최대 숙련에서 1.5배
function minionStats(p, m) {
  if (m.mtype === 'cult') { cultMinionStats(p, m); return; }               // 사교 소환물: 플레이어 기준 (cultset.js)
  const up = comboTier(p, 'lord') >= 3 ? 0.25 : 0;                          // 6세트: HP·공격력 +25%
  const hpK = m.ratio * (1 + up + 0.3 * softLv(fxLv(p, 'tomb')));
  const atkK = m.ratio * (1 + up + 0.3 * fxLv(p, 'deadChain')) * (1 + 0.15 * fxLv(p, 'coldCrystal'));   // 망자의 사슬 · 혼불 결정
  const maxHp = Math.max(1, Math.round(m.baseHp * hpK));
  if (m.maxHp && m.maxHp !== maxHp) m.hp = m.hp / m.maxHp * maxHp;
  m.maxHp = maxHp; if (m.hp === undefined) m.hp = maxHp;
  m.atk = m.baseAtk * atkK;
}
// 적 종류·층으로 기본 능력치 (createEnemy와 같은 식, 도감 기록 없이)
function baseStatsOf(kind, floor) {
  const D = ENEMIES[kind], s = floorScale(floor);
  return { hp: D.hp * s * CFG.ENEMY_HP_MUL, atk: D.atk * s * CFG.ENEMY_ATK_MUL, def: D.def * s };
}
function makeMinion(p, kind, base, kindOf) {
  const D = ENEMIES[kind];
  const ratio = kindOf === 'boss' ? MINION.boss : kindOf === 'skel' ? MINION.skel : kindOf === 'knight' ? MINION.knight : MINION.ratio;
  const m = {
    id: UID++, team: 'minion', kind, mtype: kindOf, ratio,
    data: Object.assign({}, D, { boss: false, drop: null, summon: [], minionBoss: kindOf === 'boss' }),
    baseHp: base.hp, baseAtk: base.atk, def: base.def * MINION.def, crit: 0,
    spd: D.spd || 2, atkSpd: D.atkSpd || 0.5, range: Math.max(1, D.range || 1.1),
    x: p.x, y: p.y, face: 1, atkCd: 0.6, windupT: 0, windupMax: 1, hitFlash: 0, invulnT: 0, stunT: 0, swingT: 0, dead: false,
  };
  if (kind === 'goblin_shaman' || kind === 'royal_shaman') m.range = 5;
  if (kind === 'goblin_archer') m.range = 5;
  if (kind === 'lizard_spear') m.range = 1.6;
  if (kind === 'lizard_dart') m.range = 5;
  minionStats(p, m);
  m.hp = m.maxHp;
  return m;
}
// 칸이 꽉 찼을 때 밀어낼 망자: 보스 망자 → 가장 약한 것(일반 먼저), 일반 망자 → 얼음 해골만
function weakestMinion(list, forBoss) {
  const pow = m => m.maxHp * m.atk;
  let cand = list.filter(m => m.mtype === 'skel');
  if (forBoss) { const nb = list.filter(m => m.mtype !== 'boss'); cand = nb.length ? nb : list; }
  return cand.sort((a, b) => pow(a) - pow(b))[0] || null;
}
function raiseMinion(p, v, boss) {
  const cap = minionCap(p);
  if (!cap) return;
  // 칸이 꽉 찼으면 밀어낼 망자를 고름 (보스 망자 → 가장 약한 것, 일반 → 얼음 해골만). 없으면 안 일어남
  const makeRoom = () => {
    const list = minionsCounted(p), pending = G.delayed.filter(d => d.raise).length;   // 일어나는 중인 망자도 셈 (서리 기사는 안 셈)
    if (list.length + pending < cap) return true;
    const out = weakestMinion(list, boss);
    if (!out) return false;
    out.dead = true; addEffect({ type: 'puff', x: out.x, y: out.y, max: 0.5, color: '#bfe8ff', r: 0.8 });
    return true;
  };
  if (!makeRoom()) return;
  const x = v.x, y = v.y, kind = v.kind;
  const base = { hp: v.maxHp || v.hp, atk: v.atk, def: v.def };   // 쓰러진 적(또는 쓰러진 자리 기록)의 능력치 그대로
  addEffect({ type: 'raise', x, y, max: 0.7 });
  G.delayed.push({ t: 0.6, raise: true, fn: () => {
    if (!G.player || G.player !== p || p.dead) return;
    if (minionsCounted(p).length >= minionCap(p)) { const out = weakestMinion(minionsCounted(p), boss); if (!out) return; out.dead = true; }
    const m = makeMinion(p, kind, base, boss ? 'boss' : 'raised');
    m.x = x; m.y = y; clampToMap(m);
    p.minions = (p.minions || []).filter(o => !o.dead).concat(m);
    addText(m, boss ? '보스 망자!' : '망자', '#9fdcff', boss, -40);
    spawnParticles(x, y, { n: boss ? 30 : 14, color: ['#ffffff', '#bfe8ff', '#5ab0e0'], speed: 2, up: 3.5 });
    SFX.play('raise');
  } });
}
function spawnSkeleton(p) {
  const a = Math.random() * Math.PI * 2;
  const m = makeMinion(p, 'goblin', baseStatsOf('goblin', G.floor), 'skel');
  m.x = p.x + Math.cos(a) * 1.2; m.y = p.y + Math.sin(a) * 1.2; clampToMap(m);
  p.minions = (p.minions || []).filter(o => !o.dead).concat(m);
  addEffect({ type: 'raise', x: m.x, y: m.y, max: 0.7 });
  addText(m, '얼음 해골', '#9fdcff', false, -36);
  SFX.play('raise');
}
// 망자 사망: 냉기 폭발(6개) + 서리 왕관(10초 뒤 한 번 더)
function minionDied(p, m) {
  if (m.mtype === 'cult') { if (p && !p.dead) cultMinionDied(p, m); addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#b01e2e', r: 0.8 }); return; }   // 사교 소환물
  iceBurstFx(m.x, m.y, comboTier(p, 'lord') >= 4 ? 1.5 : 0.9, 0.35, true);
  if (m.mtype === 'knight' && SPRITES.frost_knight_death) addEffect({ type: 'sheet', x: m.x, y: m.y, max: 0.8, kind: 'frost_knight', anim: 'death', face: m.face });
  if (m.mtype === 'knight') spawnParticles(m.x, m.y, { n: 24, color: ['#ffffff', '#cfefff', '#7ab8ff', '#3a6a9a'], speed: 3, up: 4, size: 4, life: 0.8 });   // 서리 기사: 얼음 조각으로 부서짐
  if (!p || p.dead) return;
  if (comboTier(p, 'lord') >= 4) {                                          // 8세트: 망자 사망 시 냉기 폭발
    for (const e of G.enemies) if (!e.dead && dist(e, m) <= 1.5) applyHit(p, e, 0.8, { fx: true, ice: true, chill: 3 });
  }
  if (hasFx(p, 'frostCrown') && !m.revived && m.mtype !== 'knight' && m.mtype !== 'coffin') p.minionGraves = (p.minionGraves || []).concat({ m, t: MINION.revive });
}
// 서리 기사 (망자의 서리 왕관): 20초마다, 최대 1기, 망자 수에 안 셈. 보통 망자(원래 적의 50%)의 2배
function spawnKnight(p) {
  const a = Math.random() * Math.PI * 2;
  const m = makeMinion(p, 'frost_knight', baseStatsOf('lizard_spear', Math.max(1, G.floor)), 'knight');
  m.x = p.x + Math.cos(a) * 1.3; m.y = p.y + Math.sin(a) * 1.3; clampToMap(m);
  m.spawnT = 0.8; m.anim = { key: 'spawn', t0: G.time, dur: 0.8 };
  p.minions = (p.minions || []).filter(o => !o.dead).concat(m);
  addEffect({ type: 'raise', x: m.x, y: m.y, max: 0.9 });
  addEffect({ type: 'crack', x: m.x, y: m.y, max: 0.8, color: 'rgba(160,220,255,0.9)', lines: makeCrack(7, 1.0) });
  spawnParticles(m.x, m.y, { n: 26, color: ['#ffffff', '#bfe8ff', '#7ab8ff'], speed: 1.6, up: 5, size: 4, life: 0.8 });   // 땅에서 얼음이 솟으며 일어남
  addText(m, '서리 기사', '#9fdcff', true, -60);
  SFX.play('raise');
}
// 망자 행동: 가까운 적을 쫓아가 냉기 공격 (적이 없으면 플레이어 곁)
function updateMinion(p, m, i, dt) {
  if (m.hitFlash > 0) m.hitFlash -= dt;
  if (m.spawnT > 0) { m.spawnT -= dt; return; }                    // 서리 기사 등장 중
  if (m.atkAnimT > 0) m.atkAnimT -= dt;
  m.swingT -= dt;
  const sp = 1 + 0.3 * fxLv(p, 'scepter');
  m.atkCd -= dt * sp;
  if (hasFx(p, 'scepter')) {                                    // 겨울 군주의 홀: 주변 적 한기
    m.auraT = (m.auraT || 0) - dt;
    if (m.auraT <= 0) { m.auraT = 1; for (const e of G.enemies) if (!e.dead && dist(e, m) <= 1.5) addChill(p, e, 1); }
  }
  if (m.windupT > 0) {
    m.windupT -= dt * sp;
    if (m.tgt && !m.tgt.dead) m.face = faceFrom(m.tgt.x - m.x, m.tgt.y - m.y);
    if (m.windupT <= 0) minionRelease(p, m);
    return;
  }
  m.retT = (m.retT || 0) - dt;
  if (!m.tgt || m.tgt.dead || m.tgt.shielded || m.retT <= 0) {
    m.retT = 0.5; m.tgt = null;
    let bd = 8;
    for (const e of G.enemies) if (!e.dead && !e.shielded && dist(e, m) < bd && dist(e, p) < 9) { bd = dist(e, m); m.tgt = e; }
  }
  const t = m.tgt;
  if (!t) {                                                     // 따라다님: 플레이어 둘레
    const a = i * 2.1 + 0.7, fx = p.x + Math.cos(a) * 1.4, fy = p.y + Math.sin(a) * 1.4;
    if (Math.hypot(fx - m.x, fy - m.y) > 0.4) moveMinion(m, fx, fy, dt * sp, 0.3);
    return;
  }
  const d = dist(m, t);
  if (d > m.range) { moveMinion(m, t.x, t.y, dt * sp, m.range * 0.85); return; }
  m.face = faceFrom(t.x - m.x, t.y - m.y);
  if (m.atkCd <= 0) {
    m.atkCd = 1 / m.atkSpd;
    m.windupMax = m.windupT = Math.max(0.2, (m.data.windup || 0.4) * (m.mtype === 'boss' ? 2 : 0.8));   // 보스 망자는 예고 2배
  }
}
function moveMinion(m, x, y, dt, stop) { moveToward(m, x, y, dt, stop); resolveObstacles(m); }
function minionRelease(p, m) {
  if (m.mtype === 'cult') { cultMinionRelease(p, m); return; }            // 사교 소환물: 근접 (냉기 아님)
  const t = m.tgt;
  startAttackAnim(m); m.swingT = 0.18;
  if (!t || t.dead) return;
  const at = m.data.attackType;
  if (at === 'arrow' || at === 'bolt' || at === 'dart' || at === 'vine' || at === 'orb') {
    fireProjectile(m, { target: t, speed: (m.data.projSpeed || 8) * 1.2, mult: 1, kind: at === 'arrow' ? 'arrow' : 'bolt', color: '#bfe8ff', size: at === 'arrow' ? 6 : 7, life: 2, hitOpt: { ice: true } });
    return;
  }
  if (dist(m, t) > m.range + 0.6) return;
  if (m.mtype === 'boss') {                                     // 보스 망자(홉고블린): 내려찍기 — 대상 주변 1.3칸
    addEffect({ type: 'crack', x: t.x, y: t.y, max: 0.6, color: 'rgba(120,180,220,0.9)', lines: makeCrack(7, 1.3) });
    iceBurstFx(t.x, t.y, 1.3, 0.4, true);
    G.shake = Math.max(G.shake || 0, 0.1);
    for (const e of G.enemies) if (!e.dead && dist(e, t) <= 1.3) applyHit(m, e, 1.2, { ice: true });
    return;
  }
  addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.18, color: '#bfe8ff', r: 0.55 });
  applyHit(m, t, 1, { ice: true });
}
function updateMinions(p, dt) {
  const cap = minionCap(p);
  p.minions = (p.minions || []).filter(m => !m.dead);
  if (!cap && p.minions.some(m => m.mtype !== 'coffin' && m.mtype !== 'cult')) {      // 세트가 꺼지면 망자도 흩어짐 (망령 얼음관 해골은 제 시간까지)
    for (const m of p.minions) if (m.mtype !== 'coffin' && m.mtype !== 'cult') { m.dead = true; addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#bfe8ff', r: 0.8 }); }
    p.minions = p.minions.filter(m => !m.dead); p.minionGraves = [];
  }
  while (minionsCounted(p).length > cap) { const w = weakestMinion(minionsCounted(p), true); w.dead = true; p.minions = p.minions.filter(m => m !== w); }
  if (!cap && !p.minions.length) return;
  for (const m of p.minions) minionStats(p, m);                  // 장신구가 바뀌면 능력치도 바로
  const fighting = G.enemies.some(e => !e.dead && !e.data.totem);
  if (fighting && (comboTier(p, 'lord') >= 1 || hasFx(p, 'tomb'))) {   // 얼음 해골: 서리 군주 2세트 또는 서리 묘비 (15초, 차가운 영혼 + 2세트면 -5초)
    p.skelT = (p.skelT === undefined ? 3 : p.skelT) - dt;
    if (p.skelT <= 0) {
      p.skelT = hasFx(p, 'coldSoul') && comboTier(p, 'lord') >= 1 ? Math.max(5, MINION.skelCd - 5 * fxLv(p, 'coldSoul')) : MINION.skelCd;
      if (p.minions.filter(m => m.mtype === 'skel').length < MINION.skelMax && minionsCounted(p).length < cap) spawnSkeleton(p);
    }
  }
  if (fighting && hasFx(p, 'frostCrown')) {                      // 서리 기사: 20초마다 (살아 있으면 안 부름)
    p.knightT = (p.knightT === undefined ? 5 : p.knightT) - dt;
    if (p.knightT <= 0) { p.knightT = MINION.knightCd; if (!p.minions.some(m => m.mtype === 'knight' && !m.dead)) spawnKnight(p); }
  }
  if (p.minionGraves && p.minionGraves.length) {                 // 서리 왕관: 쓰러진 망자가 다시 일어남
    for (const g of p.minionGraves) g.t -= dt;
    const ready = p.minionGraves.filter(g => g.t <= 0);
    p.minionGraves = p.minionGraves.filter(g => g.t > 0);
    for (const g of ready) {
      if (minionsCounted(p).length >= cap) continue;
      const m = g.m;
      Object.assign(m, { dead: false, revived: true, hp: m.maxHp, x: clamp(p.x + rand(-1, 1), 0.5, CFG.MAP_W - 0.5), y: clamp(p.y + rand(-1, 1), 0.5, CFG.MAP_H - 0.5), windupT: 0, tgt: null });
      p.minions.push(m);
      addEffect({ type: 'raise', x: m.x, y: m.y, max: 0.7 });
      addText(m, '다시 일어남', '#9fdcff', false, -36);
    }
  }
  p.minions.forEach((m, i) => { if (!m.dead && !(m.mtype === 'cult' && cultMinionPre(p, m, dt)) && !m.dead) updateMinion(p, m, i, dt); });   // 사교 소환물 특수 행동
  for (const m of p.minions) {                                   // 서로·플레이어와 겹치지 않게
    for (const o of p.minions.concat(p)) {
      if (o === m) continue;
      const dx = m.x - o.x, dy = m.y - o.y, dd = Math.hypot(dx, dy), minD = 0.55;
      if (dd > 0 && dd < minD) { m.x += dx / dd * (minD - dd) * 0.5; m.y += dy / dd * (minD - dd) * 0.5; }
    }
    clampToMap(m);
  }
}
// 층 이동: 망자는 플레이어 곁으로 따라오고 HP 30% 회복
function minionsToFloor(p) {
  p.minions = (p.minions || []).filter(m => !m.dead);
  p.minions.forEach((m, i) => {
    const a = i * 2.1 + 0.7;
    m.x = clamp(p.x + Math.cos(a) * 1.2, 0.5, CFG.MAP_W - 0.5); m.y = clamp(p.y + Math.sin(a) * 1.2, 0.5, CFG.MAP_H - 0.5);
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * MINION.floorHeal);
    m.tgt = null; m.windupT = 0; m.atkCd = 0.5;
  });
  p.minionGraves = [];
}
// 적이 노릴 대상: 플레이어 또는 더 가까운 망자
function enemyFoe(e, dt) {
  const p = G.player, ms = p.minions;
  if (!ms || !ms.length || e.data.boss) return p;
  const tt = cultTaunt(e); if (tt) return tt;                               // 석상의 조각: 주변 3칸 적이 석상을 먼저                 // 보스는 망자를 무시 (망자는 유체 — 보스가 망자에게 묶여 패턴을 못 쓰던 문제)
  e.foeT = (e.foeT || 0) - dt;
  if (!e.foe || e.foe.dead || e.foeT <= 0) {
    e.foeT = 0.6;
    let best = p, bd = dist(e, p) - 0.5;                           // 같은 거리면 플레이어 우선
    for (const m of ms) if (!m.dead && dist(e, m) < bd) { bd = dist(e, m); best = m; }
    e.foe = best;
  }
  return e.foe;
}
// 보스 범위 공격에 망자도 맞음
function hitMinionsIn(src, test, mult) {
  for (const m of (G.player.minions || [])) if (!m.dead && test(m)) applyHit(src, m, mult);
}

// ============================================================
// ③ 빙정 갑주: 얼음 결정
// ============================================================
// 얼음 결정 (2026-12-16 반사형): 최대 기본 1 (빙정 갑주 장신구) · 2세트 2 · 6세트 3. 1개 = 최대 HP 7% 고정
function crystalMax(p) {
  if (!comboCount(p, 'crystal')) return 0;
  const t = comboTier(p, 'crystal');
  return t >= 3 ? 3 : t >= 1 ? 2 : 1;
}
function crystalSize(p) { return p.maxHp * CRYSTAL.pct; }
function crystalCap(p) { return crystalMax(p) * crystalSize(p); }
function crystalMaxEff(p) { return crystalMax(p); }
function crystalRegenT(p) { return CRYSTAL.regen - (hasFx(p, 'quickFreeze') ? 1 : 0); }   // 재생 5초 고정 (빠른 결빙 항상 -1초)
function crystalCount(p) { return p.crystHp > 0 ? Math.ceil(p.crystHp / crystalSize(p) - 1e-6) : 0; }
// 결정 하나 생성 (재생·서리 결정석·빠른 결빙)
function crystalGrow(p) {
  const cap = crystalCap(p); if (!cap || (p.crystHp || 0) >= cap - 0.5) return false;
  p.crystHp = Math.min(cap, (p.crystHp || 0) + crystalSize(p));
  spawnParticles(p.x, p.y, { n: 6, color: ['#ffffff', '#bfe6ff'], speed: 1, up: 2.5, life: 0.5 });
  if (hasFx(p, 'eternalWinter')) for (const e of G.enemies) if (!e.dead && dist(e, p) <= 2) addChill(p, e, fxLv(p, 'eternalWinter'));
  return true;
}
// 반사 위력: ATK 60% × (4·6세트 +10%씩 · 차가운 숨결 +20% · 굳건한 서리 +25%(결정 2개 이상)) × 영원한 겨울(가득 1.5배)
function reflectMult(p, full) {
  const t = comboTier(p, 'crystal'), firm = hasFx(p, 'firmFrost') && crystalCount(p) >= 2;
  return CRYSTAL.reflect * (1 + (t >= 2 ? 0.1 : 0) + (t >= 3 ? 0.1 : 0) + 0.2 * fxLv(p, 'coldBreath') + (firm ? 0.25 * fxLv(p, 'firmFrost') : 0))
    * (full && hasFx(p, 'eternalWinter') ? 1 + 0.5 * fxLv(p, 'eternalWinter') : 1);
}
// 피해를 결정이 먼저 받음 → 남은 피해 반환. 반사: 결정이 막을 때마다 공격한 적에게 냉기 (적마다 0.5초에 1회)
//  근접은 그 자리에서, 원거리(2.5칸 밖)는 결정에서 고드름이 날아가 맞음 (투사체의 src = 쏜 적)
function crystalAbsorb(p, src, dmg) {
  const before = crystalCount(p), full = crystalMax(p) > 0 && p.crystHp >= crystalCap(p) - 0.5;
  const take = Math.min(dmg, p.crystHp);
  p.crystHp -= take; p.crystHitAt = G.time;
  if (p.crystHp < 0.5) p.crystHp = 0;
  const after = crystalCount(p);
  addText(p, '-' + Math.round(take), '#bfe6ff', false, -14);
  if (src && src.team === 'enemy' && hasFx(p, 'thickIce')) p.thick = { e: src, t: G.time, cryst: true };
  bondOnHurt(p, src);                                                      // 서리 핵: 결정이 막아도 공격한 적 한기   // 두꺼운 얼음: 결정이 막은 피격 → 반격 2배
  const t = comboTier(p, 'crystal');
  if (t >= 1 && src && src.team === 'enemy' && !src.dead && !(G.time < (src.reflNext || 0))) {
    src.reflNext = G.time + CRYSTAL.reflectCd;
    const m = reflectMult(p, full) * bondReflectMul(p), firm = hasFx(p, 'firmFrost') && before >= 2;   // 서리 망치추: 다음 반사 1번 2배
    const opt = { fx: true, ice: true, chill: firm ? 2 : 0, noCrit: !hasFx(p, 'frostGem') };   // 서리 결정석: 반사 치명 가능
    const spread = (t >= 4 ? 1 : 0) + (hasFx(p, 'sharpCryst') ? 0.5 * fxLv(p, 'sharpCryst') : 0);   // 8세트: 주변 1.5칸 그대로 · 날카로운 결정: 절반
    const splash = () => { if (spread) for (const o of G.enemies) if (!o.dead && o !== src && dist(o, src) <= CRYSTAL.spreadR) applyHit(p, o, m * spread, opt); };
    if (dist(src, p) <= 2.5) {
      addEffect({ type: 'bolt', x: p.x, y: p.y, x2: src.x, y2: src.y, max: 0.18, color: '#bfe6ff', r: 0 });
      applyHit(p, src, m, opt); splash();
    } else {
      fireProjectile(p, { target: src, speed: 14, mult: m, kind: 'icicle', color: '#cfefff', size: 6, life: 2, hitOpt: opt });
      G.delayed.push({ t: dist(src, p) / 14, fn: () => { if (!src.dead) splash(); } });
    }
  }
  for (let i = after; i < before; i++) crystalBreak(p);
  if (before > 0 && after === 0) tryPrison(p);
  return dmg - take;
}
function crystalBreak(p) {
  const big = comboTier(p, 'crystal') >= 4;
  iceBurstFx(p.x, p.y, CRYSTAL.breakR, big ? 0.6 : 0.35, true);
  p.crystHitAt = G.time;
  SFX.play('shatter', 0.6);
  for (const e of G.enemies) if (!e.dead && dist(e, p) <= CRYSTAL.breakR) {
    if (big) applyHit(p, e, CRYSTAL.shardMult, { fx: true, ice: true, chill: CRYSTAL.breakChill });   // 8세트: 얼음 파편 ATK 80%
    else addChill(p, e, CRYSTAL.breakChill);
  }
  if (hasFx(p, 'crystAbsorb')) p.absorbN = 2;                                 // 결정 흡수: 다음 공격 2회에 냉기 추가
}
// 얼음 감옥 (시그): 결정이 모두 깨지면 2초 동안 받는 피해 절반 + 막은 만큼 반사
function tryPrison(p) {
  if (!hasFx(p, 'icePrison') || p.prisonCd > 0 || p.dead) return;
  p.prisonT = CRYSTAL.prisonDur; p.prisonCd = CRYSTAL.prisonCd;
  addText(p, '얼음 감옥!', '#d8f4ff', true, -56);
  SFX.play('freeze');
  iceBurstFx(p.x, p.y, 1.6, 0.6);
}
function prisonReflect(p, src, dmg) {
  addText(p, '반사', '#bfe6ff', false, -20);
  if (src && src.team === 'enemy' && !src.dead) dealIce(p, src, dmg);
}
function prisonEnd(p) {
  iceBurstFx(p.x, p.y, 3, 1);
  SFX.play('shatter'); G.shake = Math.max(G.shake || 0, 0.3);
  for (const e of G.enemies) if (!e.dead && dist(e, p) <= 3) applyHit(p, e, 1.5 * fxLv(p, 'icePrison'), { fx: true, ice: true, chill: 5 });
}
function updateCrystals(p, dt) {
  if (p.prisonCd > 0) p.prisonCd -= dt;
  if (p.prisonT > 0) { p.prisonT -= dt; if (p.prisonT <= 0) prisonEnd(p); }
  if (p.firmDef) { p.def -= p.firmDef; p.firmDef = 0; }                      // 예전 굳건한 서리 방어 (2026-12-16 없앰) 되돌림
  const max = crystalMax(p);
  if (!max) { p.crystHp = 0; return; }
  const cap = crystalCap(p);
  if (p.crystHp > cap) p.crystHp = cap;
  if (comboTier(p, 'crystal') >= 1 && (p.crystHp || 0) < cap - 0.5) {      // 2세트: 5초마다 하나 재생
    p.crystT = (p.crystT === undefined ? 0 : p.crystT) + dt / crystalRegenT(p);
    if (p.crystT >= 1) { p.crystT = 0; crystalGrow(p); }
  } else p.crystT = 0;
  if (hasFx(p, 'frostGem') && G.enemies.some(e => !e.dead)) {               // 서리 결정석: 10초마다 하나
    p.gemT = (p.gemT === undefined ? CRYSTAL.gemCd : p.gemT) - dt;
    if (p.gemT <= 0) { p.gemT = CRYSTAL.gemCd; crystalGrow(p); }
  }
}
// 넉백 배율 (2026-12-16: 굳건한 서리 넉백 절반 없앰)
function kbMul(p) { return 1; }

// ============================================================
// 혹한의 뿔피리 [F]: 맵 전체 한파
// ============================================================
function hornItem(p) { return hasFx(p, 'frostHorn') ? ACC_BY_ID.frost_horn : null; }
function useFrostHorn(p) {
  if (!hornItem(p) || p.fhornCd > 0 || p.dead || p.stunT > 0) return false;
  p.fhornCd = FROST_HORN.cd;
  addText(p, '한파!', '#d8f4ff', true, -56);
  addEffect({ type: 'frostwave', x: p.x, y: p.y, max: 1.1 });
  SFX.play('horn'); G.shake = Math.max(G.shake || 0, 0.3); hitStop(0.05);
  setMotion(p, 'charge', 0.3);
  G.enemies.filter(e => !e.dead).forEach((e, i) => G.delayed.push({ t: 0.15 + Math.min(0.4, dist(e, p) * 0.04), fn: () => {
    if (e.dead) return;
    iceBurstFx(e.x, e.y, e.data.boss ? 1.6 : 1, e.data.boss ? 0.8 : 0.45, true);
    applyHit(p, e, FROST_HORN.mult * fxLv(p, 'frostHorn'), { fx: true, ice: true, chill: FROST_HORN.chill });
  } }));
  return true;
}

// 매 프레임 (플레이어)
function updateIce(p, dt) {
  if (p.fhornCd > 0) p.fhornCd -= dt;
  if (p.dead) return;
  updateAura(p, dt);
  updateCrystals(p, dt);
  updateMinions(p, dt);
  if (G.corpses && G.corpses.length > 12) G.corpses = G.corpses.slice(-12);
}

// 한기 오라 그림: 발밑 옅은 서리 원 + 둘레 눈송이 (render.js drawGround 아래 층)
function drawChillAura(ctx) {
  const p = G.player;
  if (!p || p.dead || !auraOn(p)) return;
  const s = ISO.toScreen(p.x, p.y), R = auraR(p) * CFG.TILE_W / Math.SQRT2, T = G.time;
  ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.5);
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
  g.addColorStop(0, 'rgba(190,232,255,0.05)'); g.addColorStop(0.8, 'rgba(190,232,255,0.12)'); g.addColorStop(1, 'rgba(220,244,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  const pulse = 1 - ((p.auraT || 0) % 1);                               // 1초마다 퍼지는 고리 (한기가 쌓이는 박자)
  ctx.strokeStyle = `rgba(220,244,255,${0.35 * (1 - pulse)})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R * (0.4 + 0.6 * pulse), 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,236,255,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -T * 10;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (Math.random() < 0.5) { const a = rand(0, Math.PI * 2), r = rand(0.3, 1) * auraR(p); spawnParticles(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, { n: 1, color: ['#ffffff', '#cfefff'], speed: 0.2, up: 0.8, grav: 0.3, life: 0.8, size: 2 }); }
}
