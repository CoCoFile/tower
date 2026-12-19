// ============================================================
// tangled.js — 55층 보스: 엉겨 붙은 짐승 (wolf_tangled_boss, 2026-12-18)
//  사교도 여럿이 늑대로 변한 채 한 덩어리로 엉겨 붙은 네 발 짐승. 돌진형 보스 — 피하는 것 자체가 공략
//  1페이즈: 물어뜯기 2연타(앞 좁은 부채꼴) · 팔 휘두르기(앞 150°, 밀쳐냄) · 사방 물기(옆·뒤에 붙어 있으면) · 돌진(벽까지, 박히면 쓰러짐 2.5초 = 받는 피해 ×2)
//  HP 50%: 찢어지기(무적 2.2초, 포효 → 머리 둘이 뜯겨 나가 갈라진 늑대 2마리) → 2페이즈: 쿨 ×0.8 · 예고 ×0.9 · 이속 ×1.2, 돌진 2연속
//   떨어져 나간 늑대는 10초 안에 못 잡으면 보스에게 다시 붙어 최대 HP 8%씩 회복. 둘 다 잡으면 보스 방어 -30%
//  공격 시트가 2컷(예고·때림)뿐이라 몸 당기기·밀기·떨림은 코드(tangledMotion)로 채움
//  수치는 config.js ENEMIES.wolf_tangled_boss.tangled 한곳. 시트는 tools/tangled_sheets.py. 판정은 예고 × hit(0.9), F8이면 판정 표시
// ============================================================
function tgK(e) { return (e && e.data.tangled) || ENEMIES.wolf_tangled_boss.tangled; }
function tgWind(e, t) { return t * (e.tgP2 ? tgK(e).phase2.windMul : 1); }
function tgLook(e) { e.look = { x: Math.cos(e.lookA), y: Math.sin(e.lookA) }; e.face = faceFrom(e.look.x, e.look.y); }
function tgTurn(e, tx, ty, dt) {
  const want = Math.atan2(ty - e.y, tx - e.x);
  if (e.lookA === undefined) e.lookA = want;
  let d = want - e.lookA; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  const m = tgK(e).turn * Math.PI / 180 * dt; e.lookA += clamp(d, -m, m); tgLook(e);
}
function tgOff(e, u) { const v = norm(u.x - e.x, u.y - e.y); return v.l < 0.01 ? 0 : Math.acos(clamp(v.x * e.look.x + v.y * e.look.y, -1, 1)) * 180 / Math.PI; }   // 앞에서 몇 도
function tgResist(e, dt) {                              // 밀림 면역, 기절·빙결 1/3 (ai.js updateEnemy 맨 앞)
  const m = tgK(e).ccMul; e.kbT = 0;
  if (e.stunT > (e._st || 0) + 0.001) e.stunT = (e._st || 0) + (e.stunT - (e._st || 0)) * m;
  if (e.frozenT > (e._fz || 0) + 0.001) e.frozenT = (e._fz || 0) + (e.frozenT - (e._fz || 0)) * m;
  e._st = Math.max(0, e.stunT - dt); e._fz = Math.max(0, (e.frozenT || 0) - dt);
}

// ---------- AI ----------
function updateTangled(e, dt) {
  const K = tgK(e), p = G.player, T = G.time;
  if (!e.tcd2) { e.tcd2 = { bite: 0.8, sweep: K.sweep.first, thrash: 0, charge: K.charge.first }; e.tgSideT = 0; e.lookA = Math.atan2(p.y - e.y, p.x - e.x); tgLook(e); }
  if (e.rootT > 0) e.rootT -= dt;
  if (!e.tgP2 && !(e.tact && e.tact.k === 'tear') && e.hp <= e.maxHp * K.phase2.at) return tgStartTear(e);
  if (e.tact) { tgTick(e, dt); return; }
  if (p.dead) return;
  const cdm = e.tgP2 ? K.phase2.cdMul : 1, sp = chillMul(e) * armsAtkMul(e);
  for (const k in e.tcd2) e.tcd2[k] -= dt * sp / cdm;
  const d = dist(e, p), off = tgOff(e, p);
  // 옆·뒤(앞 120° 밖) 2.5칸 안에 머문 시간
  if (d <= K.thrash.near && off > K.thrash.frontArc / 2) e.tgSideT += dt; else e.tgSideT = Math.max(0, e.tgSideT - dt * 2);
  if (e.tcd2.thrash <= 0 && e.tgSideT >= K.thrash.stay) return tgStartThrash(e);
  if (e.tcd2.charge <= 0 && d > K.charge.prefer) return tgStartCharge(e, tgWind(e, K.charge.wind), false);
  if (e.tcd2.sweep <= 0 && d <= K.sweep.r && off <= K.sweep.sideArc / 2) return tgStartSweep(e);
  if (e.tcd2.bite <= 0 && d <= K.bite.r && off <= K.bite.arc / 2 + 10) return tgStartBite(e);
  tgTurn(e, p.x, p.y, dt);
  if (e.rootT > 0) return;
  if (d > K.bite.r * 0.8) {
    const ox = e.x, oy = e.y;
    moveToward(e, p.x, p.y, dt * (e.tgP2 ? K.phase2.spdMul : 1), K.bite.r * 0.7);
    tgLook(e);
    if (Math.hypot(e.x - ox, e.y - oy) > 0.0005) tgStep(e);
  }
  wolfSeparate(e);
}
function tgStep(e) {                                    // 걷기: 발 닿는 컷마다 낮은 발소리 + 먼지, 가끔 여러 목소리 으르렁
  const A = SPRITE_ANIMS[e.kind].walk, f = Math.floor(G.time * A.fps) % A.frames;
  if (f !== e._wf) {
    e._wf = f;
    if (f === 0 || f === 4) { SFX.play('stomp', 0.55); spawnParticles(e.x, e.y, { n: 3, color: ['#6a5a50', '#4a403a'], speed: 0.9, up: 0.6, size: 3, life: 0.5 }); }
    if (f === 2 && Math.random() < 0.15) { SFX.play('growl', 1); G.delayed.push({ t: 0.12, fn: () => SFX.play('growl', 0.7) }); }
  }
}
function tgBegin(e, k, wind, extra) {
  e.tact = Object.assign({ k, t0: G.time, wind }, extra || {});
  e.curAtk = 'tg_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  e.windupMax = wind || 0.01; e.windupT = wind || 0;
  return e.tact;
}
function tgEnd(e) { e.tact = null; e.windupT = 0; e.curAtk = null; e.anim = null; }
function tangledCancel(e) {                             // 기절·빙결: 예고 중인 공격만 끊김 (돌진·쓰러짐·찢어지기는 그대로)
  const a = e.tact; if (!a) return;
  if (a.k === 'tear' || a.k === 'charge' || a.k === 'crash' || a.k === 'reel') return;
  if (a.hit1 || a.fired) return;
  tgEnd(e);
}
function tgPose(e, key, f) { e.anim = { key, t0: G.time, dur: 1e9, fn: () => f }; }   // 2컷 시트: 장 고정

// ---------- 물어뜯기 2연타 ----------
function tgStartBite(e) {
  const B = tgK(e).bite, w = tgWind(e, B.wind);
  e.tcd2.bite = B.cd;
  tgBegin(e, 'bite', w, { aim: { x: e.x + e.look.x, y: e.y + e.look.y }, hitAt: G.time + w });
  tgPose(e, 'bite', 0);
}
// ---------- 팔 휘두르기 ----------
function tgStartSweep(e) {
  const S = tgK(e).sweep, w = tgWind(e, S.wind);
  e.tcd2.sweep = S.cd;
  tgBegin(e, 'sweep', w, { aim: { x: e.x + e.look.x, y: e.y + e.look.y }, hitAt: G.time + w });
  tgPose(e, 'sweep', 0);
}
// ---------- 사방 물기 ----------
function tgStartThrash(e) {
  const H = tgK(e).thrash, w = tgWind(e, H.wind);
  e.tcd2.thrash = H.cd; e.tgSideT = 0;
  tgBegin(e, 'thrash', w, { hitAt: G.time + w });
  tgPose(e, 'thrash', 0);
}
// ---------- 돌진 ----------
// 방향은 예고 시작 순간 고정, 경고 선은 아레나 가장자리(맵 끝)까지
function tgWallLen(x, y, d) {
  const M = tgK().charge.margin; let t = 99;
  if (d.x > 1e-4) t = Math.min(t, (CFG.MAP_W - M - x) / d.x); if (d.x < -1e-4) t = Math.min(t, (M - x) / d.x);
  if (d.y > 1e-4) t = Math.min(t, (CFG.MAP_H - M - y) / d.y); if (d.y < -1e-4) t = Math.min(t, (M - y) / d.y);
  return Math.max(0.5, t);
}
function tgStartCharge(e, wind, second, to, cage) {        // to: 돌진 방향 (55층 철창 낙하: 철창 쪽), cage: 철창 장판 (경계에 부딪히면 벽 충돌)
  const C = tgK(e).charge, p = G.player;
  if (!second) e.tcd2.charge = C.cd;
  e.lookA = to ? Math.atan2(to.y, to.x) : Math.atan2(p.y - e.y, p.x - e.x); tgLook(e);
  const d = { x: e.look.x, y: e.look.y };
  tgBegin(e, 'charge', wind, { d, ph: 'wind', len: tgWallLen(e.x, e.y, d), second, hitAt: G.time + wind, cage: cage || null });
  tgPose(e, 'walk', 0);
  SFX.play('inhale', 1);
}
function tgChargeTick(e, a, dt) {
  const K = tgK(e), C = K.charge, T = G.time, p = G.player;
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, a.hitAt - T);
    if (T >= a.hitAt) { a.ph = 'run'; e.windupT = 0; e.anim = { key: 'run', t0: T, dur: 1e9, loop: true }; a.ghostAt = T; a.dustAt = T; }
    return;
  }
  if (a.ph === 'run') {
    const ox = e.x, oy = e.y, step = C.speed * (e.tgP2 ? K.phase2.spdMul : 1) * dt;
    e.x += a.d.x * step; e.y += a.d.y * step;
    let wall = e.x < C.margin || e.y < C.margin || e.x > CFG.MAP_W - C.margin || e.y > CFG.MAP_H - C.margin;
    if (!wall && a.cage && G.time < a.cage.trapUntil && e.x * a.cage.nx + e.y * a.cage.ny > a.cage.c - C.bodyR * 0.5) { wall = true; a.cage.hitAt = G.time; }   // 55층 철창에 쾅
    if (!wall && G.map) for (const o of G.map.obstacles) if (o.r > 0 && Math.hypot(o.x - e.x, o.y - e.y) < o.r + C.bodyR * 0.6) { wall = true; break; }   // 기둥도 벽 취급
    e.x = clamp(e.x, C.margin, CFG.MAP_W - C.margin); e.y = clamp(e.y, C.margin, CFG.MAP_H - C.margin);
    if (T >= a.ghostAt) { a.ghostAt = T + 0.07; G.tgFx.push({ ghost: true, x: ox, y: oy, face: e.face, f: Math.floor(T * SPRITE_ANIMS[e.kind].run.fps) % SPRITE_ANIMS[e.kind].run.frames, t0: T, dur: 0.22, kind: e.kind, p2: e.tgP2 }); }
    if (T >= a.dustAt) { a.dustAt = T + 0.08; spawnParticles(ox, oy, { n: 2, color: ['#6a5a50', '#8a7a6a'], speed: 1, up: 0.8, size: 3, life: 0.4 }); }
    if (!a.hitP && !p.dead && wolfSegDist(ox, oy, e.x, e.y, p) <= C.w / 2 * K.hit + C.bodyR * 0.5) {   // 경로의 플레이어: 맞고 옆으로 튕겨남 (돌진은 계속)
      a.hitP = true;
      applyHit(e, p, C.mult);
      if (!(p.invulnT > 0) && !p.blocking) {
        const side = (p.x - e.x) * -a.d.y + (p.y - e.y) * a.d.x >= 0 ? 1 : -1, n = { x: -a.d.y * side, y: a.d.x * side };
        p.x += n.x * C.side * kbMul(p); p.y += n.y * C.side * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35);
      }
    }
    for (const m of (p.minions || [])) if (!m.dead && !(a.hitM || (a.hitM = new Set())).has(m) && wolfSegDist(ox, oy, e.x, e.y, m) <= C.w / 2 * K.hit + 0.4) { a.hitM.add(m); applyHit(e, m, C.mult); }
    if (wall) tgCrash(e, a);
    return;
  }
}
function tgCrash(e, a) {
  const K = tgK(e), C = K.charge, T = G.time;
  G.shake = Math.max(G.shake || 0, C.crashShake); hitStop(0.08); SFX.play('boom', 0.9); SFX.play('quake', 1);
  const wx = e.x + a.d.x * 0.8, wy = e.y + a.d.y * 0.8;
  spawnParticles(wx, wy, { n: 14, color: ['#8a8278', '#5a544c', '#b0a898', '#3a3430'], speed: 3.4, up: 3.2, z: 0.6, size: 4, life: 0.7 });   // 벽 쪽 돌 파편
  addEffect({ type: 'ring', x: wx, y: wy, max: 0.45, color: '#b0a898', r: 1.6 });
  if (e.tgP2 && !a.second) {                            // 2페이즈 첫 돌진: 쓰러지지 않고 0.6초 비틀 → 두 번째 돌진
    e.tact = { k: 'reel', t0: T, until: T + K.phase2.reel }; e.windupT = 0;
    tgPose(e, 'walk', 0);
    return;
  }
  e.tact = { k: 'crash', t0: T, rise: T + C.down, until: T + C.down + C.rise }; e.windupT = 0;
  e.tgWeakUntil = T + C.down;                           // 쓰러진 동안 받는 피해 ×2 (combat.js)
  tgPose(e, 'crash', 0);
  if (!G.tgWeakShown) { G.tgWeakShown = true; addText(e, '약점!', '#ff4a4a', true, -(SPRITE_H[e.kind] || 200) * 0.6); }
}

// ---------- 찢어지기 (HP 50%) ----------
function tgStartTear(e) {
  const P = tgK(e).phase2, T = G.time;
  e.tact = null; e.windupT = 0; e.curAtk = null; e.tgWeakUntil = 0;
  e.tact = { k: 'tear', t0: T, roarEnd: T + P.roar, until: T + P.roar + P.rip };
  e.wolfInv = true;                                     // combat.js: 무적
  tgPose(e, 'tear', 0);
  SFX.play('roar', 1); SFX.play('warcry', 0.8); G.delayed.push({ t: 0.15, fn: () => SFX.play('roar', 0.7) }); G.delayed.push({ t: 0.32, fn: () => SFX.play('growl', 1) });   // 여러 늑대 울음 겹침
  G.shake = Math.max(G.shake || 0, 0.3); G.wolfVig = { t0: T, dur: 1.4 };
  const p = G.player;
  if (!p.dead && dist(e, p) <= P.r && !(p.invulnT > 0)) { const v = norm(p.x - e.x, p.y - e.y); p.x += (v.x || 1) * P.kb * kbMul(p); p.y += v.y * P.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.3); }
  for (const k of [0, 0.12]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#ff2a2a', r: P.r * (0.7 + k * 2) }) });
  addText(e, '찢어진다!', '#ff3a3a', true, -(SPRITE_H[e.kind] || 200) - 10);
}
function tgTearTick(e, a) {
  const K = tgK(e), P = K.phase2, T = G.time;
  if (!a.ripped && T >= a.roarEnd) { a.ripped = true; tgPose(e, 'tear', 1); G.tgFx.push({ strands: true, u: e, t0: T, dur: P.rip }); SFX.play('squish', 1); }
  if (T < a.until) return;
  // 끝: 갈라진 늑대 2마리가 등 양옆으로 떨어짐
  const n = { x: -e.look.y, y: e.look.x };
  for (const sd of [-1, 1]) {
    const w = createEnemy('wolf_splitjaw', G.floor);
    w.x = clamp(e.x + n.x * P.dropOff * sd - e.look.x * 0.3, 0.8, CFG.MAP_W - 0.8); w.y = clamp(e.y + n.y * P.dropOff * sd - e.look.y * 0.3, 0.8, CFG.MAP_H - 0.8);
    w.summon = true; w.tgOwner = e; w.tgUntil = T + P.rejoin; w.face = e.face;
    G.enemies.push(w);
    spawnParticles(w.x, w.y, { n: 10, color: ['#6a5a50', '#b0182a', '#8a7a6a'], speed: 2, up: 1.6, size: 3, life: 0.6 });   // 착지 먼지
    addEffect({ type: 'ring', x: w.x, y: w.y, max: 0.4, color: '#8a7a6a', r: 1.0 });
  }
  G.shake = Math.max(G.shake || 0, 0.15); SFX.play('stomp', 1);
  e.wolfInv = false; e.tgP2 = true; e.tgKilled = 0; tgEnd(e);
  e.tcd2.charge = Math.min(e.tcd2.charge, 3); e.tcd2.bite = 0.6;
}
// 떨어져 나간 늑대: 실 이펙트 · 10초 뒤 재흡수(보스 HP 8%씩) · 둘 다 잡히면 보스 방어 -30% (main.js 매 프레임)
function updateTangledWorld(dt) {
  if (!G.tgFx) return;
  const T = G.time;
  for (const w of G.enemies) {
    if (w.dead || !w.tgOwner) continue;
    const o = w.tgOwner;
    if (o.dead) continue;
    if (!w.tgRet && T >= w.tgUntil) { w.tgRet = { t0: T, from: { x: w.x, y: w.y } }; w.sact = null; w.windupT = 0; w.curAtk = null; w.anim = null; addText(w, '…', '#ff4a5a', false, -50); }
    if (w.tgRet) {                                       // 0.8초 동안 보스에게 달려가 붙음 (가는 길 판정 없음)
      const K = tgK(o), k = clamp((T - w.tgRet.t0) / K.phase2.rejoinRun, 0, 1);
      w.x = w.tgRet.from.x + (o.x - w.tgRet.from.x) * k; w.y = w.tgRet.from.y + (o.y - w.tgRet.from.y) * k; w.face = faceFrom(o.x - w.tgRet.from.x, o.y - w.tgRet.from.y);
      w.moving = true;
      if (k >= 1) {
        w.dead = true; w.tgRejoined = true;
        const heal = Math.round(o.maxHp * K.phase2.heal); o.hp = Math.min(o.maxHp, o.hp + heal);
        addText(o, '+' + heal, '#6aff7a', true, -(SPRITE_H[o.kind] || 200) * 0.7); o.tgPuff = T;
        SFX.play('squish', 1); spawnParticles(o.x, o.y, { n: 12, color: ['#b0182a', '#5a0a1a'], speed: 1.6, up: 2.4, size: 3, life: 0.6 });
        if (G.player.target === w) G.player.target = null;
      }
    }
  }
}
// 갈라진 늑대 사망 (combat.js onDeath → sjDeath 다음)
function tangledSplitDied(w) {
  const o = w.tgOwner; if (!o || o.dead || w.tgRejoined) return;
  o.tgKilled = (o.tgKilled || 0) + 1;
  if (o.tgKilled >= 2 && !o.tgWeakened) {
    o.tgWeakened = true; o.def = Math.round(o.def * (1 - tgK(o).phase2.defCut));
    addText(o, '몸이 약해졌다', '#ffd23f', true, -(SPRITE_H[o.kind] || 200) - 10);
  }
}

function tgTick(e, dt) {
  const a = e.tact, K = tgK(e), T = G.time, p = G.player;
  if (a.k === 'tear') return tgTearTick(e, a);
  if (a.k === 'charge') return tgChargeTick(e, a, dt);
  if (a.k === 'reel') { if (T >= a.until) tgStartCharge(e, tgWind(e, K.phase2.wind2), true); return; }
  if (a.k === 'crash') {
    if (!a.rising && T >= a.rise) { a.rising = true; tgPose(e, 'crash', 1); }
    if (T >= a.until) { tgEnd(e); e.tgWeakUntil = 0; }
    return;
  }
  if (a.k === 'bite') {
    const B = K.bite;
    if (!a.hit1) { e.windupT = Math.max(0, a.hitAt - T); if (T >= a.hitAt) { a.hit1 = true; a.strikeT = T; tgPose(e, 'bite', 1); tgCone(e, a, B.r, B.arc, B.mult); SFX.play('chomp', 1); a.next = T + B.gap; a.wind2At = a.next - tgWind(e, B.wind2); } return; }
    if (!a.hit2) {
      if (!a.re && T >= a.wind2At) { a.re = true; a.reT = T; tgPose(e, 'bite', 0); e.windupMax = a.next - T; e.windupT = e.windupMax; }   // 2타 예고 (경고 다시 채움)
      if (a.re) e.windupT = Math.max(0, a.next - T);
      if (T >= a.next) { a.hit2 = true; a.strikeT = T; tgPose(e, 'bite', 1); tgCone(e, a, B.r, B.arc, B.mult2); SFX.play('chomp', 1); a.until = T + B.rec; e.windupT = 0; }
      return;
    }
    if (T >= a.until) tgEnd(e);
    return;
  }
  if (a.k === 'sweep' || a.k === 'thrash') {
    const S = K[a.k];
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; a.strikeT = T; a.until = T + S.rec; e.windupT = 0; tgPose(e, a.k, 1);
        if (a.k === 'sweep') { SFX.play('swing', 1); tgCone(e, a, S.r, S.arc, S.mult, S.kb); }
        else {
          for (const k of [0, 0.07, 0.15]) G.delayed.push({ t: k, fn: () => SFX.play('chomp', 0.8) });   // 여러 개 "콱"
          G.shake = Math.max(G.shake || 0, 0.12);
          for (const u of wolfTargets()) if (dist(u, e) <= S.r * K.hit + 0.2) applyHit(e, u, S.mult);
        }
      }
    } else if (T >= a.until) tgEnd(e);
  }
}
// 부채꼴 판정 (예고 시작 때 고정한 방향)
function tgCone(e, a, r, arc, mult, kb) {
  const K = tgK(e), p = G.player;
  G.shake = Math.max(G.shake || 0, 0.12);
  let hit = false;
  for (const u of wolfTargets()) if (wolfInCone(e, u, a.aim, r * K.hit, arc)) {
    const was = u.hp; applyHit(e, u, mult); if (u.hp < was) hit = true;
    if (kb && u === p && !(p.invulnT > 0) && !p.blocking) { const v = norm(p.x - e.x, p.y - e.y); p.x += v.x * kb * kbMul(p); p.y += v.y * kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
  }
  if (hit) spawnParticles(p.x, p.y, { n: 6, color: ['#b0182a', '#ff3a4a'], speed: 2, up: 2, size: 3, life: 0.4 });
}
function tangledDeath(e) {
  const K = tgK(e), A = SPRITE_ANIMS[e.kind].death, T = G.time;
  e.tact = null; e.wolfInv = false; e.tgWeakUntil = 0;
  addEffect({ type: 'sheet', x: e.x, y: e.y, max: A.dur + K.deathHold + K.deathFade, play: A.dur, kind: e.kind, anim: 'death', face: e.face, fade: K.deathFade, pad: true });
  G.tgFx.push({ wisps: true, x: e.x, y: e.y, t0: T, dur: 1.4, H: SPRITE_H[e.kind] || 200 });   // 사람 몸통에서 붉은 기운이 위로 흩어짐
  G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.12); SFX.play('roar', 0.6);
  for (const w of G.enemies) if (!w.dead && w.tgOwner === e) {   // 떨어져 나간 늑대도 함께 쓰러짐
    w.dead = true; w.sact = null;
    const D = SPRITE_ANIMS[w.kind].death;
    addEffect({ type: 'sheet', x: w.x, y: w.y, max: D.dur + 1.0, play: D.dur, kind: w.kind, anim: 'death', face: w.face, pad: true });
  }
}
function tangledThreat(e, p) {
  const a = e.tact, K = tgK(e), T = G.time; if (!a) return null;
  if (a.k === 'bite' && (!a.hit1 || (a.re && !a.hit2)) && wolfInCone(e, p, a.aim, K.bite.r + 0.4, K.bite.arc)) return { kind: 'melee', src: e, eta: (a.hit1 ? a.next : a.hitAt) - T };
  if (a.k === 'sweep' && !a.fired && wolfInCone(e, p, a.aim, K.sweep.r + 0.4, K.sweep.arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (a.k === 'thrash' && !a.fired && dist(p, e) <= K.thrash.r + 0.4) return { kind: 'aoe', src: a, away: e, eta: a.hitAt - T };
  if (a.k === 'charge' && a.ph === 'wind' && wolfSegDist(e.x, e.y, e.x + a.d.x * a.len, e.y + a.d.y * a.len, p) <= K.charge.w / 2 + 0.5) return { kind: 'melee', src: e, eta: Math.max(0.05, a.hitAt - T + dist(e, p) / K.charge.speed) };
  return null;
}

// ---------- 그리기 ----------
// render_unit.js: 2컷 공격 사이 움직임 — 예고 때 뒤로 당기며 떨림, 때릴 때 앞으로 확 밀었다 돌아옴, 사방 물기 좌우 흔들기, 재흡수 부풂, 2페이즈 붉은 기운
function tangledMotion(u, mt) {
  const K = tgK(u), T = G.time, a = u.tact;
  if (a && (a.k === 'bite' || a.k === 'sweep' || a.k === 'thrash' || (a.k === 'charge' && a.ph === 'wind'))) {
    const inWind = a.k === 'bite' ? (!a.hit1 || (a.re && !a.hit2)) : a.k === 'charge' ? true : !a.fired;
    if (inWind) {
      const t0 = a.k === 'bite' && a.re ? a.reT : a.t0, end = a.k === 'bite' ? (a.hit1 ? a.next : a.hitAt) : a.hitAt;
      const k = clamp((T - t0) / Math.max(0.05, end - t0), 0, 1);
      mt.dx -= (a.k === 'charge' ? 12 : 10) * Math.sin(k * Math.PI / 2);   // 뒤로 천천히 당김
      mt.dx += Math.sin(T * 60) * (a.k === 'charge' ? 2 : 1.2); mt.dy += Math.cos(T * 53) * 0.8;   // 아주 약하게 떨림
    }
    if (a.strikeT && T - a.strikeT < 0.26) {          // 때리는 순간: 앞으로 확 밀었다(0.06초) 0.2초에 걸쳐 원위치
      const t = T - a.strikeT; mt.dx += 20 * (t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.2);
    }
    if (a.k === 'thrash' && a.fired && T - a.strikeT < 0.3) mt.dx += Math.sin((T - a.strikeT) / 0.3 * Math.PI * 6) * 6;   // 좌우로 3번
  }
  if (a && a.k === 'reel') { const k = (T - a.t0) / (a.until - a.t0); mt.rot = (mt.rot || 0) + Math.sin(k * Math.PI * 4) * 0.06 * (1 - k); }
  if (a && a.k === 'tear' && !a.ripped) mt.dx += Math.sin(T * 50) * 1.5;
  if (u.tgPuff && T - u.tgPuff < 0.4) { const s = 1 + 0.07 * Math.sin((T - u.tgPuff) / 0.4 * Math.PI); mt.sx *= s; mt.sy *= s; }
  if (!a && !u.moving) mt.sy *= 1 + 0.01 * Math.sin(T * 2);   // 숨쉬기
  if (u.tgP2) mt.glow = '#c0101e';
}
// 바닥: 물어뜯기·휘두르기 부채꼴, 사방 물기 원, 돌진 경고 선 (안에서부터 차오름)
function drawTangledGround(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.tangled || !e.tact) continue;
    const a = e.tact, K = tgK(e), red = al => `rgba(220,20,36,${al})`;
    const cone = (r, arc, t0, end) => {
      const k = clamp((T - t0) / Math.max(0.05, end - t0), 0, 1);
      wolfCone(ctx, e, a.aim, r, arc, red(0.1 + 0.15 * k), red(0.8)); wolfCone(ctx, e, a.aim, r * k, arc, red(0.24), null);
      if (WOLF_DEBUG) wolfCone(ctx, e, a.aim, r * K.hit, arc, null, 'rgba(80,220,255,0.9)');
    };
    if (a.k === 'bite') { if (!a.hit1) cone(K.bite.r, K.bite.arc, a.t0, a.hitAt); else if (a.re && !a.hit2) cone(K.bite.r, K.bite.arc, a.reT, a.next); }
    if (a.k === 'sweep' && !a.fired) cone(K.sweep.r, K.sweep.arc, a.t0, a.hitAt);
    if (a.k === 'thrash' && !a.fired) {
      const k = clamp((T - a.t0) / (a.hitAt - a.t0), 0, 1);
      isoEllipse(ctx, e.x, e.y, K.thrash.r, red(0.1), red(0.8), 2.5); isoEllipse(ctx, e.x, e.y, K.thrash.r * k, red(0.24));
      if (WOLF_DEBUG) isoEllipse(ctx, e.x, e.y, K.thrash.r * K.hit, null, 'rgba(80,220,255,0.9)', 2);
    }
    if (a.k === 'charge' && a.ph === 'wind') {
      const k = clamp((T - a.t0) / (a.hitAt - a.t0), 0, 1);
      wolfBand(ctx, e.x, e.y, a.d, a.len, K.charge.w / 2, red(0.1 + 0.1 * k), red(0.85));
      wolfBand(ctx, e.x, e.y, a.d, a.len * k, K.charge.w / 2, red(0.25), null);
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, a.d, a.len, K.charge.w / 2 * K.hit + K.charge.bodyR * 0.5, null, 'rgba(80,220,255,0.9)');
    }
  }
}
// 위: 돌진 잔상 · 쓰러짐 중 등 몸통 맥동 · 찢어지는 살점 가닥 · 떨어져 나간 늑대 실 · 사망 붉은 기운
function drawTangledTop(ctx) {
  const T = G.time;
  if (!G.tgFx) return;
  G.tgFx = G.tgFx.filter(f => T - f.t0 < f.dur);
  for (const e of G.enemies) {
    if (e.dead || !e.data.tangled) continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 200;
    if (e.tgWeakUntil > T) {                            // 등 위 사람 몸통이 붉게 맥동 (1초에 2번)
      const pul = 0.5 + 0.5 * Math.sin(T * Math.PI * 4), bx = s.x - e.face * H * 0.08, by = s.y - H * 0.45;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, H * 0.35); g.addColorStop(0, `rgba(255,40,50,${0.25 + 0.35 * pul})`); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, H * 0.35, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  for (const w of G.enemies) {                          // 떨어져 나간 늑대: 머리 위 작은 붉은 실이 보스와 이어짐
    if (w.dead || !w.tgOwner || w.tgOwner.dead) continue;
    const o = w.tgOwner, a = ISO.toScreen(w.x, w.y), b = ISO.toScreen(o.x, o.y), Hw = SPRITE_H[w.kind] || 88, Ho = SPRITE_H[o.kind] || 200;
    const ax = a.x, ay = a.y - Hw * 0.9, bx = b.x, by = b.y - Ho * 0.6, left = Math.max(0, w.tgUntil - T);
    ctx.save(); ctx.strokeStyle = `rgba(200,20,40,${0.35 + (left < 3 ? 0.4 * (0.5 + 0.5 * Math.sin(T * 14)) : 0.15)})`; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -T * 30;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 40, bx, by); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(ax, ay, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const f of G.tgFx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1);
    if (f.ghost) {                                      // 돌진: 몸 뒤 어두운 잔상
      const im = SPRITES[f.kind + '_run'], A = SPRITE_ANIMS[f.kind].run, still = SPRITES[f.kind];
      if (!im) continue;
      const s = ISO.toScreen(f.x, f.y), sw = im.width / A.frames, sc = (SPRITE_H[f.kind] || 200) / (still ? still.height : im.height) * (f.p2 ? 1 : 1);
      ctx.save(); ctx.globalAlpha = 0.35 * (1 - k); ctx.filter = 'brightness(0.12)';
      ctx.translate(s.x, s.y); if (f.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(im, f.f * sw, 0, sw, im.height, -sw * sc / 2, -im.height * sc + (A.pad || 0) * sc, sw * sc, im.height * sc);
      ctx.restore();
    } else if (f.strands && !f.u.dead) {                // 등에서 살점 가닥이 늘어남
      const u = f.u, s = ISO.toScreen(u.x, u.y), H = SPRITE_H[u.kind] || 200, bx = s.x - u.face * H * 0.1, by = s.y - H * 0.55;
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const an = -Math.PI / 2 + (i - 3) * 0.32, len = H * (0.15 + 0.45 * k) * (0.7 + (i % 3) * 0.15), ex = bx + Math.cos(an) * len * (i < 3 ? 1.2 : -1.2) * 0.6, ey = by + Math.sin(an) * len;
        ctx.strokeStyle = '#5a0a14'; ctx.lineWidth = 4 * (1 - k * 0.5); ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + ex) / 2 + Math.sin(T * 9 + i) * 6, (by + ey) / 2, ex, ey); ctx.stroke();
        ctx.strokeStyle = '#c0283a'; ctx.lineWidth = 2 * (1 - k * 0.5); ctx.stroke();
      }
      ctx.restore();
    } else if (f.wisps) {                               // 사망: 붉은 기운이 위로 흩어짐
      const s = ISO.toScreen(f.x, f.y);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const x = s.x + Math.sin(i * 2.3 + k * 3) * 30 * (0.5 + k), y = s.y - f.H * 0.4 - k * 90 - i * 6;
        ctx.fillStyle = `rgba(255,40,50,${0.5 * (1 - k)})`; ctx.beginPath(); ctx.arc(x, y, 6 * (1 - k * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
}
