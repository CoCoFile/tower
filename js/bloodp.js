// ============================================================
// bloodp.js — 50층 보스: 피의 대사제 (wolf_blood_priestess, 2026-12-18)
//  피의 사교를 이끄는 늑대 여사제. 광신도(제물)를 삼켜 힘을 얻음 → "광신도를 먼저 잡을지" 고민하게
//  1페이즈: 낫 휘두르기(앞 부채꼴) · 피의 웅덩이(원 4개 → 가시 → 웅덩이) · 제물 흡수(낙인 1초 → 삼킴, 그 사이 광신도를 잡으면 실패·경직) · 광신도 호출
//  HP 50%: 무적 2초 전환(phase2 시트, 밀쳐냄, 붉은 번쩍) → 2페이즈: 몸 1.15배 + 붉은 틴트, 쿨 ×0.75 · 예고 ×0.9, 피의 비 추가, 흡수 회복 5%
//  사망: death 시트 → 2초 남았다 사라짐, 남은 광신도·괴생명체도 피를 토하며 쓰러짐
//  수치는 config.js ENEMIES.wolf_blood_priestess.bloodp 한곳. 그림은 assets.js SPRITE_ANIMS.wolf_blood_priestess
//  구조는 wolf.js와 같음: e.bact = 지금 기술(예고 → 발동 → 회복), e.anim = 시트·구간(cultAnim). 판정은 예고 × hit(0.9). F8이면 판정 표시
// ============================================================
const BP_KIND = 'wolf_blood_priestess';
function bpK(e) { return (e && e.data.bloodp) || ENEMIES[BP_KIND].bloodp; }
function bpWind(e, t) { return t * (e.bpP2 ? bpK(e).phase2.windMul : 1); }
function bpCultists() { return G.enemies.filter(o => !o.dead && o.data.cultist && !o.sac && !o.bpEaten); }
function bpTargets() { const p = G.player; return [p].concat(p.minions || []).filter(u => !u.dead); }

// ---------- AI ----------
function updateBloodp(e, dt) {
  const K = bpK(e), p = G.player, T = G.time;
  if (!e.bcd) { e.bcd = { sweep: 0.8, pool: K.pool.first, absorb: K.absorb.first, rain: K.rain.first }; e.bpCallT = K.call.every; e.bpBaseAtk = e.atk; e.bpStacks = []; }
  if (e.rootT > 0) e.rootT -= dt;
  bpStackTick(e);
  if (!e.bpP2 && !(e.bact && e.bact.k === 'phase2') && e.hp <= e.maxHp * K.phase2.at) return bpStartPhase2(e);
  if (!e.bpP2) bpCallTick(e, dt);
  if (e.bact) { bpTick(e, dt); return; }
  if (p.dead) return;
  const cdm = e.bpP2 ? K.phase2.cdMul : 1, sp = chillMul(e) * armsAtkMul(e);
  for (const k in e.bcd) e.bcd[k] -= dt * sp / (k === 'rain' ? 1 : cdm);
  const d = dist(e, p), c = e.bcd, raining = e.bpRainUntil > T;
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  if (!raining) {
    if (e.bpP2 && c.rain <= 0) return bpStartRain(e);
    if (c.absorb <= 0 && bpCultists().length) return bpStartAbsorb(e);
    if (c.pool <= 0 && d <= 9) return bpStartPool(e);
  }
  if (c.sweep <= 0 && d <= K.sweep.range) return bpStartSweep(e);
  if (raining || e.rootT > 0) return;                    // 피의 비: 제자리
  if (d > K.sweep.range * 0.8) moveToward(e, p.x, p.y, dt, K.sweep.range * 0.75);
  wolfSeparate(e);
}
function bpBegin(e, k, wind, extra) {
  e.bact = Object.assign({ k, t0: G.time, aim: { x: G.player.x, y: G.player.y } }, extra || {});
  e.curAtk = 'bp_' + k; e.windupMax = wind || 0.01; e.windupT = wind || 0; e.atkFoe = G.player; e.atkSeq = (e.atkSeq || 0) + 1; e.aim = e.bact.aim;
  return e.bact;
}
function bpEnd(e) { e.bact = null; e.windupT = 0; e.curAtk = null; }
// 기절·빙결로 끊김 (ai.js cancelWindup). 전환은 안 끊김. 흡수가 끊기면 낙인 풀림
function bpCancel(e) {
  const a = e.bact; if (!a || a.k === 'phase2') return;
  if (a.k === 'absorb' && a.tgt && !a.ate) bpUnmark(a.tgt);
  bpEnd(e); e.anim = null;
}
function bpUnmark(u) { if (u) { u.bpMark = null; u.bpPull = null; } }
function bpTick(e, dt) {
  const a = e.bact, T = G.time, p = G.player;
  if (a.k === 'phase2') return bpPhase2Tick(e, a);
  if (a.k === 'stagger') { if (T >= a.until) bpEnd(e); return; }
  if (a.k === 'sweep') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T < a.hitAt - 0.2) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }   // 마지막 0.2초는 방향 고정
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; bpSweepHit(e); }
    } else if (T >= a.until) bpEnd(e);
    return;
  }
  if (a.k === 'pool') return bpPoolTick(e, a);
  if (a.k === 'absorb') return bpAbsorbTick(e, a, dt);
  if (a.k === 'rain') { if (T >= a.until) bpEnd(e); return; }
}

// ---------- 낫 휘두르기 ----------
function bpStartSweep(e) {
  const S = bpK(e).sweep, w = bpWind(e, S.wind);
  e.bcd.sweep = S.cd;
  bpBegin(e, 'sweep', w, { hitAt: G.time + w, until: G.time + w + S.act + S.rec });
  cultAnim(e, 'sweep', [[0, 2, w], [3, 5, S.act], [6, 7, S.rec * 0.45], [8, 9, S.rec * 0.55]]);
}
function bpSweepHit(e) {
  const K = bpK(e), S = K.sweep, A = e.bact.aim, d = norm(A.x - e.x, A.y - e.y);
  SFX.play('swing', 1); G.shake = Math.max(G.shake || 0, 0.14);
  G.bpFx.push({ crescent: true, x: e.x, y: e.y, ang: Math.atan2(d.y, d.x), r: S.r * (e.bpP2 ? 1.08 : 1), arc: S.arc, t0: G.time, dur: 0.32 });
  let hit = false;
  for (const u of bpTargets()) if (wolfInCone(e, u, A, S.r * K.hit, S.arc)) {
    const was = u.hp; applyHit(e, u, S.mult);
    if (u.hp < was) hit = true;
    if (u === G.player && !(u.invulnT > 0) && !u.blocking) { const v = norm(u.x - e.x, u.y - e.y); u.x += v.x * S.kb * kbMul(u); u.y += v.y * S.kb * kbMul(u); clampToMap(u); resolveObstacles(u, 0.35); }
  }
  if (hit) { hitStop(0.05); spawnParticles(G.player.x, G.player.y, { n: 12, color: ['#b0182a', '#ff3a4a', '#3a0a12'], speed: 3, up: 2.5, size: 3, life: 0.5 }); }
}

// ---------- 피의 웅덩이 ----------
//  원 i는 낫을 드는 동안 0.3초 간격으로 플레이어 자리(첫 원)와 그 둘레에 생김 → 바닥 찍기 0.8초 뒤부터 생긴 순서대로 0.15초 간격 가시
function bpStartPool(e) {
  const P = bpK(e).pool, w = bpWind(e, P.wind);
  e.bcd.pool = P.cd;
  const a = bpBegin(e, 'pool', w, { slamAt: G.time + w, n: 0, until: G.time + w + 0.15 + 0.6 });
  e.windupT = 0;                                        // 예고는 바닥 원이 맡음 (오토가 원을 보고 피함)
  cultAnim(e, 'slam', [[0, 2, w], [3, 3, 0.15], [4, 7, 0.6]]);
  SFX.play('magic', 0.5);
  return a;
}
function bpPoolTick(e, a) {
  const P = bpK(e).pool, T = G.time, p = G.player, gap = bpWind(e, P.gap);
  while (a.n < P.n && T >= a.t0 + a.n * gap) {
    let x = p.x, y = p.y;
    if (a.n > 0) { const ang = Math.random() * Math.PI * 2, r = rand(P.spread[0], P.spread[1]); x += Math.cos(ang) * r; y += Math.sin(ang) * r; }
    x = clamp(x, 0.6, CFG.MAP_W - 0.6); y = clamp(y, 0.6, CFG.MAP_H - 0.6);
    G.bpMarks.push({ x, y, r: P.r, t0: T, at: Math.max(a.slamAt, T) + P.delay + a.n * P.chain * gap, src: e, kind: 'spike', i: a.n });
    a.n++;
  }
  if (!a.slammed && T >= a.slamAt) {
    a.slammed = true; G.shake = Math.max(G.shake || 0, 0.22); SFX.play('quake', 0.6); hitStop(0.03);
    const d = { x: e.face, y: 0 }; spawnParticles(e.x + d.x * 1.2, e.y, { n: 14, color: ['#b0182a', '#3a0a12', '#ff5a6a'], speed: 2.5, up: 2, size: 3, life: 0.5 });
    for (const m of G.bpMarks) if (m.src === e && m.kind === 'spike' && m.at < T + P.delay) m.at = T + P.delay + m.i * P.chain * gap;
  }
  if (a.n >= P.n && T >= a.until) bpEnd(e);
}
// 원이 터짐 (가시 / 핏방울) — 매 프레임 (main.js updateBloodpWorld)
function bpMarkFire(m) {
  const e = m.src, K = bpK(e), p = G.player;
  if (m.kind === 'spike') {
    const P = K.pool;
    G.bpFx.push({ spike: true, x: m.x, y: m.y, r: m.r, t0: G.time, dur: 0.7, seed: Math.random() * 99 });
    SFX.play('rock', 0.45);
    for (const u of bpTargets()) if (dist(u, m) <= m.r * K.hit + 0.2) {
      const was = u.hp; applyHit(e, u, P.mult);
      if (u === p && u.hp < was) { u.slowT = Math.max(u.slowT || 0, P.slow); u.slowMul = P.slowMul; u.bpSlow = true; }
    }
    G.bpPools.push({ x: m.x, y: m.y, r: m.r, t0: G.time, until: G.time + P.dur, tick: P.tick, src: e, seed: Math.random() * 99 });
  } else {
    const R = K.rain;
    G.bpFx.push({ drop: true, x: m.x, y: m.y, t0: G.time, dur: 0.35 });
    spawnParticles(m.x, m.y, { n: 5, color: ['#b0182a', '#ff3a4a'], speed: 1.5, up: 1.6, size: 2, life: 0.35 });
    for (const u of bpTargets()) if (dist(u, m) <= m.r * K.hit + 0.15) applyHit(e, u, R.mult);
  }
}
function updateBloodpWorld(dt) {
  if (!G.bpMarks) return;
  const T = G.time, p = G.player;
  if (p && p.bpSlow) { p.slowT -= dt; if (!(p.slowT > 0)) { p.bpSlow = false; p.slowT = 0; } }   // 플레이어 둔화 (가시)
  if (G.bpMarks.length) {
    const fire = G.bpMarks.filter(m => T >= m.at);
    if (fire.length) { G.bpMarks = G.bpMarks.filter(m => T < m.at); for (const m of fire) if (!m.src.dead || m.kind === 'spike') bpMarkFire(m); }
  }
  for (const f of G.bpPools) {
    f.tick -= dt;
    if (f.tick <= 0) {
      const P = bpK(f.src).pool; f.tick += P.tick;
      if (!p.dead && !(p.invulnT > 0) && dist(p, f) <= f.r * bpK(f.src).hit) applyHit(f.src, p, P.dps * P.tick, { fx: true });   // 회피 중엔 안 받음
    }
  }
  if (G.bpPools.length) G.bpPools = G.bpPools.filter(f => T < f.until);
  // 피의 비: 비 오는 동안 원 생성
  for (const e of G.enemies) {
    if (e.dead || !e.data.bloodp || !(e.bpRainUntil > T)) continue;
    const R = bpK(e).rain;
    e.bpRainNext = (e.bpRainNext || T) ;
    while (T >= e.bpRainNext && e.bpRainNext < e.bpRainUntil) {
      for (let k = 0; k < R.per; k++) {
        if (G.bpMarks.filter(m => m.kind === 'rain').length >= R.max) break;   // 동시 원 최대 12개
        let x, y;
        if (k % 2 === 0 && !p.dead) { const a = Math.random() * Math.PI * 2, r = Math.random() * R.near; x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r; }
        else { x = rand(0.8, CFG.MAP_W - 0.8); y = rand(0.8, CFG.MAP_H - 0.8); }
        x = clamp(x, 0.5, CFG.MAP_W - 0.5); y = clamp(y, 0.5, CFG.MAP_H - 0.5);
        G.bpMarks.push({ x, y, r: R.r, t0: T, at: T + R.delay, src: e, kind: 'rain' });
      }
      e.bpRainNext += R.every;
    }
  }
}

// ---------- 제물 흡수 ----------
function bpStartAbsorb(e) {
  const A = bpK(e).absorb, cs = bpCultists();
  e.bcd.absorb = A.cd;
  const near = cs.filter(o => dist(o, e) <= A.near).sort((a, b) => dist(a, e) - dist(b, e))[0];
  const tgt = near || cs.sort((a, b) => dist(a, e) - dist(b, e))[0];
  if (!tgt) return;
  const w = bpWind(e, A.wind);
  bpBegin(e, 'absorb', w, { tgt, eatAt: G.time + w, pulled: !near, from: { x: tgt.x, y: tgt.y } });
  e.windupT = 0;                                        // 플레이어를 노리는 공격이 아님
  tgt.bpMark = e; tgt.windupT = 0; tgt.curAtk = null;
  if (!near) tgt.bpPull = true;
  e.face = faceFrom(tgt.x - e.x, tgt.y - e.y);
  cultAnim(e, 'absorb', [[0, 2, w], [3, 5, A.eat], [6, 7, 0.4], [8, 9, 0.3]]);
  addText(tgt, '제물', '#ff3a4a', true, -60);
  SFX.play('magic', 0.6);
}
function bpAbsorbTick(e, a, dt) {
  const A = bpK(e).absorb, T = G.time, u = a.tgt;
  if (!a.ate) {
    e.face = faceFrom(u.x - e.x, u.y - e.y);
    if (u.dead || u.sac || !u.bpMark) {                  // 흡수 실패: 촉수가 끊어지며 휘청 (반격 틈)
      bpUnmark(u);
      G.bpFx.push({ snap: true, src: e, x: u.x, y: u.y, t0: T, dur: 0.5 });
      addText(e, '!', '#ffe04a', true, -150); SFX.play('shatter', 0.7);
      e.bact = { k: 'stagger', t0: T, until: T + A.fail }; e.windupT = 0; e.curAtk = null;
      e.anim = null; e.bpStagger = T + A.fail;
      return;
    }
    // 멀리 있던 광신도는 촉수로 끌어옴: 낙인 시간 동안 보스 앞 1.3칸까지
    const front = { x: e.x + (e.face || 1) * A.pullTo * 0.75, y: e.y + 0.35 };
    if (a.pulled) {
      const k = clamp((T - a.t0) / (a.eatAt - a.t0), 0, 1), q = k * k;
      u.x = a.from.x + (front.x - a.from.x) * q; u.y = a.from.y + (front.y - a.from.y) * q;
    }
    if (T >= a.eatAt) {                                  // 삼킴
      a.ate = true; a.eatT = T; a.until = T + A.eat + 0.7;
      u.bpEaten = true; u.dead = true; bpUnmark(u);
      if (G.player.target === u) G.player.target = null;
      G.bpFx.push({ eat: true, src: e, x: u.x, y: u.y, face: u.face, t0: T, dur: A.eat });
      SFX.play('hit', 0.8); G.shake = Math.max(G.shake || 0, 0.12);
    }
    return;
  }
  if (!a.done && T >= a.eatT + A.eat) {                 // 꿀꺽: 회복 + 공격력 중첩
    a.done = true;
    const heal = Math.round(e.maxHp * (e.bpP2 ? A.heal2 : A.heal));
    e.hp = Math.min(e.maxHp, e.hp + heal); addText(e, '+' + heal, '#6aff7a', true, -120);
    e.bpStacks.push(T + A.dur); if (e.bpStacks.length > A.stack) e.bpStacks.shift();
    e.bpStacks.sort((x, y) => x - y);
    SFX.play('kill', 0.7); addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.6, color: '#ff2a3a', r: 1.8 });
    spawnParticles(e.x, e.y, { n: 16, color: ['#b0182a', '#ff3a4a', '#5a0a1a'], speed: 2, up: 3, size: 3, life: 0.7 });
  }
  if (T >= a.until) bpEnd(e);
}
function bpStackTick(e) {
  const T = G.time;
  e.bpStacks = (e.bpStacks || []).filter(t => t > T);
  e.atk = e.bpBaseAtk * (1 + bpK(e).absorb.atk * e.bpStacks.length);
}

// ---------- 광신도 호출 (1페이즈) ----------
function bpCallTick(e, dt) {
  const C = bpK(e).call, alive = G.enemies.filter(o => !o.dead && o.data.cultist).length;
  if (alive > 0) { e.bpCallT = C.every; return; }
  e.bpCallT -= dt;
  if (e.bpCallT > 0) return;
  e.bpCallT = C.every;
  const n = Math.min(C.n, C.max - alive);
  for (let k = 0; k < n; k++) {
    const m = createEnemy('wolf_cultist', G.floor);
    const side = Math.floor(Math.random() * 4);
    m.x = side === 0 ? 0.8 : side === 1 ? CFG.MAP_W - 0.8 : rand(1, CFG.MAP_W - 1);
    m.y = side === 2 ? 0.8 : side === 3 ? CFG.MAP_H - 0.8 : rand(1, CFG.MAP_H - 1);
    m.summon = true; G.enemies.push(m);
    addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#b0182a', r: 0.8 });
  }
  addText(e, '제물을 바쳐라!', '#ff4a5a', true, -150); SFX.play('warcry', 0.5);
}

// ---------- 2페이즈 전환 ----------
function bpStartPhase2(e) {
  const P = bpK(e).phase2;
  if (e.bact && e.bact.k === 'absorb' && e.bact.tgt && !e.bact.ate) bpUnmark(e.bact.tgt);
  bpEnd(e);
  e.bact = { k: 'phase2', t0: G.time, until: G.time + P.dur, boom: false };
  e.wolfInv = true; e.windupT = 0;                      // combat.js: 무적
  cultAnim(e, 'phase2', [[0, 7, P.dur]]);
  addText(e, '피여, 깨어나라!', '#ff2a3a', true, -150);
}
function bpPhase2Tick(e, a) {
  const P = bpK(e).phase2, T = G.time, p = G.player;
  if (!a.boom && T >= a.t0 + P.dur * 0.4) {             // 등 촉수가 펼쳐지는 순간: 붉은 충격 고리 + 흔들림 + 밀쳐냄 + 화면 붉게
    a.boom = true; SFX.play('roar'); SFX.play('boom', 0.5); G.shake = Math.max(G.shake || 0, 0.3); hitStop(0.06);
    G.wolfVig = { t0: T, dur: 1.2 };
    for (const k of [0, 0.12, 0.24]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.55, color: '#ff1a2a', r: P.r * (0.6 + k * 1.6) }) });
    spawnParticles(e.x, e.y, { n: 28, color: ['#ff1a2a', '#b0182a', '#2a0a10'], speed: 4, up: 3, size: 4, life: 0.7 });
    if (!p.dead && dist(e, p) <= P.r && !(p.invulnT > 0)) { const v = norm(p.x - e.x, p.y - e.y), kb = P.kb * kbMul(p); p.x += (v.x || 1) * kb; p.y += v.y * kb; clampToMap(p); resolveObstacles(p, 0.3); }
  }
  if (T >= a.until) {
    e.wolfInv = false; e.bpP2 = true; bpEnd(e); e.anim = null;
    e.bcd.rain = bpK(e).rain.first; e.bcd.sweep = Math.min(e.bcd.sweep, 0.5);
    addText(e, '2페이즈', '#ff2a3a', true, -150);
  }
}

// ---------- 피의 비 (2페이즈) ----------
function bpStartRain(e) {
  const R = bpK(e).rain, T = G.time;
  e.bcd.rain = R.cd + R.dur;
  bpBegin(e, 'rain', 0, { until: T + 0.6 });
  e.windupT = 0;
  e.bpRainUntil = T + R.dur; e.bpRainNext = T + 0.2;
  cultAnim(e, 'slam', [[0, 2, 0.4], [2, 2, 0.2]]);
  addText(e, '피의 비', '#ff3a4a', true, -150); SFX.play('magic', 0.7);
}

// ---------- 사망 ----------
function bpDeath(e) {
  const K = bpK(e);
  if (e.bact && e.bact.k === 'absorb' && e.bact.tgt) bpUnmark(e.bact.tgt);
  e.bact = null; e.wolfInv = false; e.bpRainUntil = 0;
  G.bpMarks = []; G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.12);
  for (const f of G.bpPools) f.until = Math.min(f.until, G.time + 0.6);
  // 남은 광신도·괴생명체도 피를 토하며 쓰러짐 (보상 없음)
  for (const o of G.enemies) {
    if (o === e || o.dead || !(o.data.cultist || o.data.horror)) continue;
    G.delayed.push({ t: rand(0.2, 0.9), fn: () => {
      if (o.dead) return;
      if (o.data.horror) horrorDeath(o);
      o.dead = true; o.sac = null; o.cultInv = false;
      spawnParticles(o.x, o.y, { n: 14, color: ['#b0182a', '#ff3a4a', '#3a0a12'], speed: 2.4, up: 2.6, size: 3, life: 0.7 });
      const dk = SPRITE_ANIMS[o.kind] && SPRITE_ANIMS[o.kind].death;
      if (dk && SPRITES[o.kind + '_death']) addEffect({ type: 'sheet', x: o.x, y: o.y, max: dk.dur + 1.0, play: dk.dur, kind: o.kind, anim: 'death', face: o.face });
      else addEffect({ type: 'puff', x: o.x, y: o.y, max: 0.6, color: '#7a1a22', r: 0.9 });
    } });
  }
  const D = SPRITE_ANIMS[e.kind].death;
  addEffect({ type: 'sheet', x: e.x, y: e.y, max: D.dur + K.deathHold + 1.0, play: D.dur, kind: e.kind, anim: 'death', face: e.face, sc: e.bpP2 ? K.phase2.scale : 1, filter: e.bpP2 ? 'sepia(0.25) saturate(1.5) hue-rotate(-8deg)' : null, fade: 1.0, pad: true });   // pad: 떨어진 낫이 바닥선 아래로 내려온 만큼 내림
}

// 오토가 볼 위협
function bloodpThreat(e, p) {
  const a = e.bact, K = bpK(e), T = G.time;
  if (a && a.k === 'sweep' && !a.fired && !(e.stunT > 0) && wolfInCone(e, p, a.aim, K.sweep.r + 0.4, K.sweep.arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  for (const m of G.bpMarks || []) if (m.src === e && dist(p, m) <= m.r + 0.45) return { kind: 'aoe', src: m, away: m, eta: Math.max(0.05, m.at - T) };
  return null;
}

// ---------- 그리기 ----------
// render_unit.js: 이동 출렁·기울기, 전환 중 크기, 2페이즈 1.15배·붉은 빛, 경직 휘청
function bloodpMotion(u, mt) {
  const K = bpK(u), T = G.time, a = u.bact;
  let s = u.bpP2 ? K.phase2.scale : 1;
  if (a && a.k === 'phase2') { const k = clamp((T - a.t0) / (a.until - a.t0), 0, 1); s = 1 + (K.phase2.scale / 1.344 - 1) * k; }   // phase2 시트 끝 장이 이동 시트보다 1.34배 → 끝에서 1.15배가 되게 줄임
  mt.sx *= s; mt.sy *= s;
  if (u.moving && !u.anim) {                             // 미끄러지는 이동: 위아래 출렁 + 살짝 기울기
    const ph = T * 6 + (u.id || 0);
    mt.dy -= Math.abs(Math.sin(ph)) * 2.5; mt.rot = (mt.rot || 0) + Math.sin(ph) * 0.025;
  } else if (!u.anim) mt.sy *= 1 + 0.012 * Math.sin(T * 2.2);   // 대기: 숨쉬기
  if (a && a.k === 'stagger') { const k = (T - a.t0) / (a.until - a.t0); mt.rot = (mt.rot || 0) + Math.sin(k * Math.PI * 5) * 0.08 * (1 - k); }
  if (u.bpP2 || (a && a.k === 'phase2' && a.boom)) mt.glow = '#c0101e';
}
function bloodpFilter(u) { return u.bpP2 ? 'sepia(0.25) saturate(1.5) hue-rotate(-8deg)' : null; }   // 2페이즈 붉은 틴트

// 바닥 (render.js drawGround): 휘두르기 부채꼴 · 웅덩이 · 원 예고(안쪽부터 차오름) · 낙인
function drawBloodpGround(ctx) {
  const T = G.time;
  if (!G.bpPools) return;
  for (const f of G.bpPools) {                           // 피 웅덩이: 어두운 붉은 타원, 표면이 천천히 일렁임
    const s = ISO.toScreen(f.x, f.y), cp = CFG.TILE_W / Math.SQRT2, R = f.r * cp, life = clamp(Math.min((T - f.t0) / 0.2, (f.until - T) / 0.6), 0, 1);
    ctx.save(); ctx.globalAlpha = life;
    ctx.fillStyle = 'rgba(70,4,12,0.75)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,20,34,0.55)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) { const w = 0.45 + 0.25 * Math.sin(T * 1.6 + f.seed + k * 2); ctx.beginPath(); ctx.ellipse(s.x + Math.sin(T + k) * 4, s.y, R * w, R * w * 0.5, 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,120,130,0.25)'; ctx.beginPath(); ctx.ellipse(s.x - R * 0.3, s.y - R * 0.12, R * 0.2, R * 0.06, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const m of G.bpMarks) {                           // 원 예고: 테두리 + 안쪽부터 차오름
    const k = clamp((T - m.t0) / Math.max(0.1, m.at - m.t0), 0, 1), rain = m.kind === 'rain';
    isoEllipse(ctx, m.x, m.y, m.r, `rgba(150,10,24,${0.12 + 0.12 * k})`, `rgba(200,20,36,${rain ? 0.7 : 0.9})`, rain ? 1.5 : 2.5);
    isoEllipse(ctx, m.x, m.y, m.r * k, `rgba(190,16,32,${0.3 + 0.2 * k})`);
    if (WOLF_DEBUG) isoEllipse(ctx, m.x, m.y, m.r * bpK(m.src).hit, null, 'rgba(80,220,255,0.9)', 2);
  }
  for (const e of G.enemies) {
    if (e.dead || !e.data.bloodp || !e.bact) continue;
    const a = e.bact, K = bpK(e);
    if (a.k === 'sweep' && !a.fired) {
      const k = clamp(1 - (a.hitAt - T) / Math.max(0.1, e.windupMax), 0, 1), red = al => `rgba(220,20,40,${al})`;
      wolfCone(ctx, e, a.aim, K.sweep.r, K.sweep.arc, red(0.1 + 0.18 * k), red(0.8));
      wolfCone(ctx, e, a.aim, K.sweep.r * k, K.sweep.arc, red(0.22), null);
      if (WOLF_DEBUG) wolfCone(ctx, e, a.aim, K.sweep.r * K.hit, K.sweep.arc, null, 'rgba(80,220,255,0.9)');
    }
  }
}
// 위 (render.js frame): 낫 궤적 · 가시 · 핏방울 · 흡수 촉수·낙인·삼키기 · 실패 · 오라·중첩 · 피의 비 어둠·붉은 줄
function drawBloodpTop(ctx) {
  const T = G.time;
  if (!G.bpFx) return;
  G.bpFx = G.bpFx.filter(f => T - f.t0 < f.dur);
  const raining = G.enemies.some(e => !e.dead && e.data.bloodp && e.bpRainUntil > T);
  if (raining || G.bpDim > 0) {                          // 피의 비: 맵 전체가 살짝 어두워짐
    G.bpDim = clamp((G.bpDim || 0) + (raining ? 1 : -1) * 0.03, 0, 1);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(30,0,6,${0.28 * G.bpDim})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  }
  for (const m of G.bpMarks || []) if (m.kind === 'rain') {   // 하늘에서 짧은 붉은 줄이 떨어지는 예고
    const k = clamp((T - m.t0) / (m.at - m.t0), 0, 1), s = ISO.toScreen(m.x, m.y), y0 = s.y - 260 + 250 * k;
    ctx.save(); ctx.strokeStyle = `rgba(220,30,50,${0.35 + 0.5 * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, y0 - 22); ctx.lineTo(s.x, y0); ctx.stroke(); ctx.restore();
  }
  for (const e of G.enemies) {
    if (e.dead || !e.data.bloodp) continue;
    const s = ISO.toScreen(e.x, e.y), H = (SPRITE_H[e.kind] || 200) * (e.bpP2 ? bpK(e).phase2.scale : 1), a = e.bact;
    if (e.bpStacks && e.bpStacks.length) {               // 흡수 성공: 붉은 오라 + 머리 위 중첩 숫자
      const pul = 0.5 + 0.5 * Math.sin(T * 6);
      ctx.save(); ctx.globalAlpha = 0.22 + 0.12 * pul; ctx.strokeStyle = '#ff2a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.36, H * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff4a5a'; ctx.strokeStyle = '#1a0006'; ctx.lineWidth = 3;
      const txt = '피 ×' + e.bpStacks.length; ctx.strokeText(txt, s.x, s.y - H - 18); ctx.fillText(txt, s.x, s.y - H - 18); ctx.restore();
    }
    if (a && a.k === 'absorb' && !a.ate && a.tgt && !a.tgt.dead) {   // 낙인 + 촉수 선 (사슬꾼 촉수와 같은 그림)
      const u = a.tgt, q = ISO.toScreen(u.x, u.y), Hu = SPRITE_H[u.kind] || 60, k = clamp((T - a.t0) / (a.eatAt - a.t0), 0, 1);
      const hand = { x: s.x - e.face * H * 0.15, y: s.y - H * 0.55 };
      drawTentacle(ctx, hand, { x: q.x, y: q.y - Hu * 0.5 }, T, k > 0.4);
      const my = q.y - Hu - 20, rr = 11 + 2 * Math.sin(T * 10);
      ctx.save(); ctx.strokeStyle = '#ff2a3a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(q.x, my, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(q.x, my, rr * 0.55, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2 + T * 1.5; ctx.beginPath(); ctx.moveTo(q.x + Math.cos(an) * rr * 0.55, my + Math.sin(an) * rr * 0.55); ctx.lineTo(q.x + Math.cos(an) * rr, my + Math.sin(an) * rr); ctx.stroke(); }
      ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(q.x, my, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      isoEllipse(ctx, u.x, u.y, 0.55, 'rgba(200,20,40,0.18)', 'rgba(255,40,60,0.7)', 2);
    }
  }
  for (const f of G.bpFx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1);
    if (f.crescent) {                                    // 낫 궤적: 붉은 반달을 크게
      const c = ISO.toScreen(f.x, f.y), sp = f.arc * Math.PI / 360, cp = CFG.TILE_W / Math.SQRT2;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round';
      const sweep = (rr, lw, col) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        const a0 = f.ang - sp, a1 = f.ang - sp + 2 * sp * Math.min(1, k * 2.2);
        for (let i = 0; i <= 20; i++) { const an = a0 + (a1 - a0) * i / 20, q = ISO.toScreen(f.x + Math.cos(an) * rr, f.y + Math.sin(an) * rr); i ? ctx.lineTo(q.x, q.y - 30) : ctx.moveTo(q.x, q.y - 30); }
        ctx.stroke(); };
      sweep(f.r * 0.92, 16, 'rgba(120,0,14,0.55)'); sweep(f.r * 0.92, 8, 'rgba(230,30,50,0.85)'); sweep(f.r * 0.92, 2.5, 'rgba(255,190,190,0.95)'); sweep(f.r * 0.7, 5, 'rgba(200,20,40,0.45)');
      ctx.restore();
    } else if (f.spike) {                                // 피의 가시: 바닥에서 3~4개 솟았다 무너짐
      const s = ISO.toScreen(f.x, f.y), cp = CFG.TILE_W / Math.SQRT2, up = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
      ctx.save(); let sd = f.seed; const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
      for (let i = 0; i < 4; i++) {
        const ox = (rnd() - 0.5) * f.r * cp * 1.1, oy = (rnd() - 0.5) * f.r * cp * 0.4, h = (34 + rnd() * 26) * up, w = 6 + rnd() * 4, lean = (rnd() - 0.5) * 10;
        ctx.fillStyle = '#7a0a16'; ctx.beginPath(); ctx.moveTo(s.x + ox - w, s.y + oy); ctx.lineTo(s.x + ox + lean, s.y + oy - h); ctx.lineTo(s.x + ox + w, s.y + oy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d0203a'; ctx.beginPath(); ctx.moveTo(s.x + ox - w * 0.3, s.y + oy); ctx.lineTo(s.x + ox + lean, s.y + oy - h); ctx.lineTo(s.x + ox + w * 0.2, s.y + oy); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    } else if (f.drop) {                                 // 핏방울 튐
      const s = ISO.toScreen(f.x, f.y);
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#c01a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 10 + 14 * k, 4 + 6 * k, 0, 0, 7); ctx.fill(); ctx.restore();
    } else if (f.eat) {                                  // 삼키기: 광신도가 살점 입 속으로 빨려 들어가며 작아짐
      const im = SPRITES.wolf_cultist, e = f.src, mouth = { x: e.x + (e.face || 1) * 0.55, y: e.y + 0.1 };
      if (im) {
        const x = f.x + (mouth.x - f.x) * k, y = f.y + (mouth.y - f.y) * k, q = ISO.toScreen(x, y), H = (SPRITE_H.wolf_cultist || 62) * (1 - k * 0.9), sc = H / im.height;
        ctx.save(); ctx.globalAlpha = 1 - k * 0.6; ctx.translate(q.x, q.y + 4 * k); if (f.face < 0) ctx.scale(-1, 1); ctx.rotate(k * 0.8);
        ctx.filter = `brightness(${1 - 0.4 * k}) sepia(${k}) saturate(${1 + 2 * k})`;
        ctx.drawImage(im, -im.width * sc / 2, -im.height * sc, im.width * sc, im.height * sc); ctx.restore();
      }
    } else if (f.snap && !f.src.dead) {                  // 흡수 실패: 촉수가 끊어짐
      const e = f.src, s = ISO.toScreen(e.x, e.y), q = ISO.toScreen(f.x, f.y), H = SPRITE_H[e.kind] || 200, mid = { x: (s.x + q.x) / 2, y: (s.y - H * 0.55 + q.y - 30) / 2 };
      ctx.save(); ctx.globalAlpha = 1 - k;
      drawTentacle(ctx, { x: s.x - e.face * H * 0.15, y: s.y - H * 0.55 }, { x: mid.x - (mid.x - s.x) * k * 0.6, y: mid.y + 20 * k }, T, false);
      ctx.restore();
      spawnParticles(f.x, f.y, { n: 1, color: ['#b0182a'], speed: 1, up: 1, size: 2, life: 0.3 });
    }
  }
}
