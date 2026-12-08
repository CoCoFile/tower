// ============================================================
// volt.js — 뇌기 장신구 (2026-12-07)
//  공통 상태 = 전하(p.charge): 적이 아니라 내 몸에 쌓임 (최대 10, 싸우지 않으면 빠짐)
//  ① 과부하: 전하 10 → 몸이 하얗게 빛나며 딜 상승 → 끝나면 전하 0
//  ② 연쇄 번개: 적중 시 번개가 적에서 적으로 (전하가 많을수록 더 많이)
//  ③ 질풍: 구르기가 번개 돌진으로
//  공용: 뇌신의 북 [G] 폭풍
// ============================================================
const VOLT_COLOR = '#b49cff';
function voltAtk(p) { return (p.voltAtk || 0) + (comboTier(p, 'over') >= 2 ? 20 : 0); }
function voltMul(p) { return 1 + voltAtk(p) / 100; }
function voltOn(p) { return comboTier(p, 'over') >= 1 || comboTier(p, 'chain') >= 1 || comboTier(p, 'gale') >= 1 || hasFx(p, 'thunderDrum'); }
function galeOn(p) { return comboTier(p, 'gale') >= 1; }

// 전하 얻기 (과부하 중엔 안 쌓임)
function addCharge(p, n) {
  if (!voltOn(p) || p.overT > 0) return;
  p.chargeIdle = 0;
  p.charge = Math.min(VOLT.max, (p.charge || 0) + n * (1 + 0.5 * fxLv(p, 'capacitor')));
  if (p.charge >= VOLT.max && comboTier(p, 'over') >= 1) startOverload(p);
}
function startOverload(p) {
  p.overT = VOLT.overDur + 2 * fxLv(p, 'insulGlove'); p.overExt = 0;
  addText(p, '과부하!', '#ffffff', true, -56);
  SFX.play('zap', 1); G.shake = Math.max(G.shake || 0, 0.15);
  spawnParticles(p.x, p.y, { n: 24, color: ['#ffffff', '#d6c8ff', VOLT_COLOR], speed: 3.5, up: 3 });
  if (comboTier(p, 'over') >= 3) {                                   // 6개: 켜지는 순간 폭발
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: '#ffffff', r: 2 });
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= 2) applyHit(p, e, 1.2, { fx: true, volt: true, stun: 0.5 });
  }
}
function endOverload(p) {
  p.overT = 0; p.charge = 0;
  if (comboTier(p, 'over') >= 4) {                                   // 8개: 끝날 때 방전
    addText(p, '방전!', '#ffffff', true, -56);
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.5, color: VOLT_COLOR, r: 3 });
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: '#ffffff', r: 2 });
    SFX.play('zap', 1); G.shake = Math.max(G.shake || 0, 0.25); hitStop(0.04);
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= 3) {
      addEffect({ type: 'bolt', x: p.x, y: p.y, x2: e.x, y2: e.y, max: 0.2, color: '#ffffff', r: 0 });
      applyHit(p, e, 2.0, { fx: true, volt: true });
    }
  }
}
function voltDmgMul(p, tgt) {
  let m = 1;
  if (p.overT > 0) m *= 1 + (hasFx(p, 'rampage') ? 0.4 * fxLv(p, 'rampage') : VOLT.overDmg);
  return m;
}
function voltAtkSpdMul(p) {
  return (p.overT > 0 && comboTier(p, 'over') >= 2 ? 1.2 : 1) * (p.drumT > 0 ? 1.3 : 1) * (hasFx(p, 'sprint') && p.moving ? 1 + 0.15 * fxLv(p, 'sprint') : 1);
}
function voltSpdMul(p) { return (p.drumT > 0 ? 1.3 : 1) * (p.galeSpdT > 0 ? 1.2 : 1); }
function voltCritBonus(p) { return p.overT > 0 && hasFx(p, 'hvCoil') ? 0.2 * fxLv(p, 'hvCoil') : 0; }

// 적중 (평타·스킬)
function voltOnHit(p, t) {
  if (!voltOn(p)) return;
  if (comboTier(p, 'over') >= 1 || comboTier(p, 'chain') >= 1) addCharge(p, 1);
  if (t.dead) return;
  if (hasFx(p, 'voltEdge') && !(G.time < (p.voltEdgeNext || 0))) {   // 전기 반지
    p.voltEdgeNext = G.time + 0.3;
    applyHit(p, t, 0.25 * fxLv(p, 'voltEdge'), { fx: true, volt: true });
  }
  if (p.overT > 0 && hasFx(p, 'shortCircuit') && !(G.time < (p.leakNext || 0))) {   // 누전
    const o = G.enemies.filter(e => !e.dead && e !== t && dist(e, t) <= 2);
    if (o.length) {
      p.leakNext = G.time + 0.3;
      const e = o[Math.floor(Math.random() * o.length)];
      addEffect({ type: 'bolt', x: t.x, y: t.y, x2: e.x, y2: e.y, max: 0.15, color: '#ffffff', r: 0 });
      applyHit(p, e, 0.3 * fxLv(p, 'shortCircuit'), { fx: true, volt: true });
    }
  }
  if (comboTier(p, 'chain') >= 1 && !t.dead && !(G.time < (p.chainNext || 0))) {
    p.chainNext = G.time + (hasFx(p, 'stormCore') ? 0.8 - 0.15 * fxLv(p, 'stormCore') : 0.8);
    chainLightning(p, t);
  }
  if (p.counterT > 0 && hasFx(p, 'counterBolt') && !t.dead) {          // 역습의 뇌전
    p.counterT = 0;
    applyHit(p, t, 2.0 * fxLv(p, 'counterBolt'), { fx: true, volt: true });
    addText(t, '역습!', '#ffffff', false, -36);
  }
}
// 연쇄 번개: t에서 시작해 주변 적에게 차례로 튐
function chainLightning(p, t) {
  const tier = comboTier(p, 'chain');
  const jumps = Math.min(6, 2 + Math.round(fxLv(p, 'copperNeck')) + (tier >= 2 ? Math.floor((p.charge || 0) / 3) : 0));   // 최대 6번
  const R = 2.5 + fxLv(p, 'conductor'), sig = hasFx(p, 'thunderChain');
  const branches = hasFx(p, 'forkBolt') ? 2 : 1;
  SFX.play('zap', 0.5);
  for (let b = 0; b < branches; b++) {
    let cur = t, mult = (b ? 0.15 : 0.25) * (b ? fxLv(p, 'forkBolt') : 1), prev = null;   // 두 번째 갈래는 절반
    const hit = new Set([t]);
    for (let i = 0; i < jumps; i++) {
      let cand = G.enemies.filter(e => !e.dead && !e.data.totem && e !== cur && e !== prev && !hit.has(e) && dist(e, cur) <= R);
      if (b === 1 && i === 0) cand = cand.slice().reverse();               // 두 번째 갈래는 다른 쪽으로
      if (!cand.length) break;
      cand.sort((a, c) => (hasFx(p, 'lightningRod') ? (c.data.boss ? 1 : 0) - (a.data.boss ? 1 : 0) : 0) || dist(a, cur) - dist(c, cur));
      const nx = b === 1 && i === 0 && cand.length > 1 ? cand[1] : cand[0];
      const from = cur, to = nx, m = mult * (hasFx(p, 'lightningRod') && nx.data.boss ? 1 + 0.2 * fxLv(p, 'lightningRod') : 1), last = i === jumps - 1;
      G.delayed.push({ t: 0.05 * (i + 1), fn: () => {
        if (to.dead) return;
        addEffect({ type: 'bolt', x: from.x, y: from.y, x2: to.x, y2: to.y, max: 0.18, color: Math.random() < 0.5 ? '#ffffff' : VOLT_COLOR, r: 0 });
        applyHit(p, to, m, Object.assign({ fx: true, volt: true }, hasFx(p, 'residual') ? { dot: 0.1 * fxLv(p, 'residual'), dotDur: 2 } : {}));
      } });
      hit.add(nx); prev = cur; cur = nx;
      mult = sig ? mult * (1 + 0.1 * fxLv(p, 'thunderChain')) : tier >= 4 ? mult * 0.9 : mult * 0.8;
      if (i === jumps - 1 || !G.enemies.some(e => !e.dead && e !== cur && !hit.has(e) && dist(e, cur) <= R)) {
        const end = cur, em = mult;
        G.delayed.push({ t: 0.05 * (i + 2), fn: () => {
          if (tier >= 3 && !b) {                                       // 6개: 끝 자리 폭발 (첫 갈래만)
            addEffect({ type: 'ring', x: end.x, y: end.y, max: 0.3, color: VOLT_COLOR, r: 1.2 });
            for (const e of G.enemies) if (!e.dead && dist(e, end) <= 1.2) applyHit(p, e, 0.3, { fx: true, volt: true });
          }
          if (sig && !end.dead) {                                      // 천둥의 사슬: 마지막 적에 낙뢰
            addEffect({ type: 'bolt', x: end.x - 1.5, y: end.y - 1.5, x2: end.x, y2: end.y, max: 0.25, color: '#ffffff', r: 0 });
            applyHit(p, end, 1.2 * fxLv(p, 'thunderChain'), { fx: true, volt: true });
          }
        } });
        break;
      }
    }
  }
}
function voltOnSkill(p, t) {
  if (hasFx(p, 'dischargeBand') && t && !t.dead && comboTier(p, 'chain') >= 1) {   // 방전 팔찌
    chainLightning(p, t);
    G.delayed.push({ t: 0.15, fn: () => { if (!t.dead) chainLightning(p, t); } });
    if (fxLvl(p, 'dischargeBand') >= 4) G.delayed.push({ t: 0.3, fn: () => { if (!t.dead) chainLightning(p, t); } });   // Lv4부터 3번
  }
}
function voltOnKill(p, v) {
  if (p.overT > 0 && hasFx(p, 'thunderHeart') && (p.overExt || 0) < 6 * fxLv(p, 'thunderHeart')) { p.overT += 1; p.overExt = (p.overExt || 0) + 1; }   // 뇌신의 심장
}
function voltOnHurt(p, src) {
  if (!hasFx(p, 'staticCloak') || G.time < (p.cloakNext || 0)) return;   // 정전기 망토
  p.cloakNext = G.time + 0.5;
  addCharge(p, 2);
  addEffect({ type: 'bolt', x: p.x, y: p.y, x2: src.x, y2: src.y, max: 0.15, color: VOLT_COLOR, r: 0 });
  applyHit(p, src, 0.5 * fxLv(p, 'staticCloak'), { fx: true, volt: true });
}

// ---------------- 질풍: 번개 돌진 ----------------
// 질풍 2개부터 회피 수치를 덮어씀 (반격 자세 등 나머지는 원래 회피 그대로)
function galeStat(p, key, base) {
  const t = comboTier(p, 'gale');
  if (key === 'type') return 'bolt';
  if (key === 'dist') return VOLT.dashDist + 0.5 * fxLv(p, 'boltBoots') + 1.5 * fxLv(p, 'breach');
  if (key === 'dur') return VOLT.dashDur;
  if (key === 'iframe') return base + 0.15 * fxLv(p, 'windCloak');
  if (key === 'cd') return Math.max(0.6, base * (t >= 2 ? 0.75 : 1) - 0.4 * fxLv(p, 'galeFeather'));
  if (key === 'charges') return base + (t >= 3 ? 1 : 0);
  if (key === 'name') return '번개 돌진';
  return base;
}
function voltDashStart(p) {
  p.boltHit = new Set(); p.boltDash = true;
  addCharge(p, 2);
  SFX.play('zap', 0.7);
  if (hasFx(p, 'afterimage')) {                                       // 번개 잔상
    const x = p.x, y = p.y;
    addEffect({ type: 'ghost', x, y, max: 1, color: VOLT_COLOR, r: 70 });
    G.delayed.push({ t: 1, fn: () => {
      addEffect({ type: 'ring', x, y, max: 0.35, color: '#ffffff', r: 1.2 });
      for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= 1.2) applyHit(p, e, 0.8 * fxLv(p, 'afterimage'), { fx: true, volt: true });
    } });
  }
}
function updateVoltDash(p) {
  if (p.dodgeT > 0 && p.dodgeType === 'bolt') {
    if (Math.random() < 0.8) addEffect({ type: 'ghost', x: p.x, y: p.y, max: 0.22, color: Math.random() < 0.5 ? '#ffffff' : VOLT_COLOR, r: 80 });
    spawnParticles(p.x, p.y, { n: 2, color: ['#ffffff', VOLT_COLOR], speed: 1.5, up: 1.5, life: 0.3 });
    for (const e of G.enemies) if (!e.dead && !p.boltHit.has(e) && dist(e, p) < 0.9) {
      p.boltHit.add(e);
      applyHit(p, e, 0.6, Object.assign({ fx: true, volt: true }, hasFx(p, 'breach') ? { stun: 0.5 * fxLv(p, 'breach') } : {}));
      if (hasFx(p, 'boltStep') && (p.stepChain || 0) < 2 + fxLvl(p, 'boltStep') && !p.stepUsed) {   // 번개 걸음: 쿨 초기화
        p.stepUsed = true; p.stepChain = (p.stepChain || 0) + 1;
        G.delayed.push({ t: 0.21, fn: () => { p.dodgeCd = 0; addText(p, '번개 걸음', '#ffffff', false, -40); } });
      }
    }
    return;
  }
  if (p.boltDash) {                                                   // 돌진 끝
    p.boltDash = false;
    if (!p.stepUsed) p.stepChain = 0;
    p.stepUsed = false;
    if (comboTier(p, 'gale') >= 2) p.galeSpdT = 2;
    if (hasFx(p, 'counterBolt')) p.counterT = 1.5;
    if (comboTier(p, 'gale') >= 4) {                                  // 8개: 번개 착지
      addEffect({ type: 'bolt', x: p.x - 1.2, y: p.y - 1.2, x2: p.x, y2: p.y, max: 0.25, color: '#ffffff', r: 0 });
      addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: VOLT_COLOR, r: 1.5 });
      G.shake = Math.max(G.shake || 0, 0.15); SFX.play('zap', 1);
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= 1.5) applyHit(p, e, 1.5, { fx: true, volt: true, stun: 0.5 });
    }
  }
}

// ---------------- 뇌신의 북 [G] ----------------
function drumItem(p) { return hasFx(p, 'thunderDrum') ? ACC_BY_ID.thunder_drum : null; }
function useDrum(p) {
  if (!drumItem(p) || p.drumCd > 0 || p.dead || p.stunT > 0) return false;
  p.drumCd = VOLT.drumCd; p.drumT = VOLT.drumDur * fxLv(p, 'thunderDrum');
  addText(p, '폭풍!', '#ffffff', true, -56);
  SFX.play('zap', 1); G.shake = Math.max(G.shake || 0, 0.2);
  for (const k of [0, 0.12, 0.24]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.45, color: k ? VOLT_COLOR : '#ffffff', r: 2.2 }) });
  setMotion(p, 'charge', 0.25);
  return true;
}

// 매 프레임
function updateVolt(p, dt) {
  if (p.drumCd > 0) p.drumCd -= dt;
  if (p.dead) return;
  if (p.galeSpdT > 0) p.galeSpdT -= dt;
  if (p.counterT > 0) p.counterT -= dt;
  if (!voltOn(p)) { p.charge = 0; p.overT = 0; return; }
  updateVoltDash(p);
  if (p.drumT > 0) {                                                 // 폭풍: 쿨 2배 빠르게 + 전하 가득
    p.drumT -= dt;
    for (const sk of p.skills) if (sk.cd > 0) sk.cd -= dt;
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (!(p.overT > 0)) { p.charge = VOLT.max; if (comboTier(p, 'over') >= 1) startOverload(p); }
  }
  if (p.overT > 0) {
    p.overT -= dt;
    if (Math.random() < dt * 14) spawnParticles(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), { n: 1, color: ['#ffffff', '#d6c8ff'], speed: 0.6, up: 2.5, grav: 0, life: 0.4, z: 0.6, size: 2 });
    if (p.overT <= 0) endOverload(p);
    return;
  }
  if (hasFx(p, 'staticShoes')) {                                     // 정전기 신발: 3칸마다 전하 1
    if (p.lastSx !== undefined) p.moveAcc = (p.moveAcc || 0) + Math.min(1, Math.hypot(p.x - p.lastSx, p.y - p.lastSy));
    p.lastSx = p.x; p.lastSy = p.y;
    if (p.moveAcc >= 3) { p.moveAcc -= 3; addCharge(p, fxLv(p, 'staticShoes')); }
  }
  p.chargeIdle = (p.chargeIdle || 0) + dt;
  if (p.chargeIdle > VOLT.idle && p.charge > 0) p.charge = Math.max(0, p.charge - VOLT.decay * dt);
  if (p.charge > 0 && Math.random() < dt * p.charge * 0.8) spawnParticles(p.x + rand(-0.25, 0.25), p.y + rand(-0.25, 0.25), { n: 1, color: [VOLT_COLOR, '#ffffff'], speed: 1, up: 1.5, life: 0.25, z: 0.6, size: 2 });
}
