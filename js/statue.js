// ============================================================
// statue.js — 41~60층 탱커 몹 "먹힌 석상" (wolf_statue, 2026-12-18)
//  살점에 먹혀 움직이게 된 늑대 석상. 앞은 돌(방어 45), 등의 살점이 약점. 아주 느리고 몸을 천천히(초당 70°) 돌림 → 옆·뒤로 돌아 들어가 등을 치는 몹
//  등 약점: 바라보는 방향 기준 등 뒤 120°에서 맞으면 방어 무시 + 피해 ×1.5 (투사체는 날아온 방향, 장판·도트는 제외) — combat.js applyHit에서 statueHitMod
//  등 털기: 2초 안에 약점 4번 → 0.5초 원 예고 → 주변 밀쳐냄 (벌이 아니라 "다시 돌아 들어가라" 신호, 약하게)
//  미늘창 내려찍기: 예고 1.3초(직사각형 + 끝 원, 방향 고정) → 판정 → 박힘 1.2초(반격 틈) → 복귀 0.4초
//  아군 막아 주기: 6칸 안 원거리·지원 아군(눈알 사제·살점 사슬꾼·광신도)과 플레이어 사이에 섬. 플레이어 투사체는 몸에서 멈춤(combat.js 기존 구조)
//  밀림 면역, 기절·빙결 시간 절반. 수치는 config.js ENEMIES.wolf_statue.statue. 시트는 tools/statue_sheets.py
//  slam 10컷: 0~1 어깨 뒤로 · 2~3 머리 위로(3에서 멈춤) · 4 내려치는 중 · 5 땅에 닿음(판정) · 6~7 박힘 · 8~9 복귀
// ============================================================
function stK() { return ENEMIES.wolf_statue.statue; }
// 밀림 면역 · 기절·빙결 절반 (ai.js updateEnemy 맨 앞)
function statueResist(e, dt) {
  e.kbT = 0;
  if (e.stunT > (e._st || 0) + 0.001) e.stunT = (e._st || 0) + (e.stunT - (e._st || 0)) * stK().ccMul;
  if (e.frozenT > (e._fz || 0) + 0.001) e.frozenT = (e._fz || 0) + (e.frozenT - (e._fz || 0)) * stK().ccMul;
  e._st = Math.max(0, e.stunT - dt); e._fz = Math.max(0, (e.frozenT || 0) - dt);
}
function stTurn(e, tx, ty, dt) {                        // 초당 70°만 돎
  const want = Math.atan2(ty - e.y, tx - e.x);
  if (e.lookA === undefined) e.lookA = want;
  let d = want - e.lookA; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  const m = stK().turn * Math.PI / 180 * dt; e.lookA += clamp(d, -m, m);
  stLook(e);
  return Math.abs(d);
}
function stLook(e) { e.look = { x: Math.cos(e.lookA), y: Math.sin(e.lookA) }; e.face = faceFrom(e.look.x, e.look.y); }
function stGuarded() { return G.enemies.filter(o => !o.dead && (o.data.eyepriest || o.data.tentacler || o.data.cultist) && !o.sac); }

function updateStatue(e, dt) {
  const K = stK(), p = G.player, T = G.time;
  if (!e.scd) { e.scd = { slam: K.slam.first, shake: 0 }; e.weak = []; if (e.lookA === undefined) { e.lookA = Math.atan2(p.y - e.y, p.x - e.x); } stLook(e); }
  if (e.rootT > 0) e.rootT -= dt;
  if (e.stact) { stTick(e, dt); return; }
  if (p.dead) return;
  for (const k in e.scd) e.scd[k] -= dt * chillMul(e) * armsAtkMul(e);
  e.weak = e.weak.filter(t => T - t < K.shake.win);
  if (e.weak.length >= K.shake.hits && e.scd.shake <= 0) return stStartShake(e);
  const d = dist(e, p), off = stTurn(e, p.x, p.y, dt);
  // 내려찍기: 거리 안 + 대충 앞에 있을 때 (등 뒤면 천천히 돌아야 함)
  if (e.scd.slam <= 0 && d <= K.slam.range && off <= K.slam.faceArc * Math.PI / 180) return stStartSlam(e);
  if (e.rootT > 0) return;
  // 이동: 막아 줄 아군이 있으면 아군과 플레이어 사이, 없으면 플레이어 쪽으로
  let tx = p.x, ty = p.y, stop = K.slam.range * 0.8;
  if (d > K.slam.range) {
    const al = stGuarded().filter(o => dist(o, e) <= K.guard.r).sort((a, b) => dist(a, e) - dist(b, e))[0];
    if (al) { const v = norm(p.x - al.x, p.y - al.y); tx = al.x + v.x * K.guard.ahead; ty = al.y + v.y * K.guard.ahead; stop = 0.2; }
  }
  const ox = e.x, oy = e.y;
  if (Math.hypot(tx - e.x, ty - e.y) > stop) moveToward(e, tx, ty, dt, stop);
  stLook(e);                                            // 이동해도 얼굴은 천천히 도는 방향
  if (Math.hypot(e.x - ox, e.y - oy) > 0.0005) stStep(e);
  wolfSeparate(e);
}
// 걷기 발소리: walk 0·4번 컷이 될 때 먼지 + 낮은 발소리 (render_unit.js 걷기 fps와 같은 시계)
function stStep(e) {
  const A = SPRITE_ANIMS[e.kind].walk, f = Math.floor(G.time * A.fps) % A.frames;
  if (f !== e._wf) { e._wf = f; if (f === 0 || f === 4) { spawnParticles(e.x, e.y, { n: 3, color: ['#8a8278', '#6a645c'], speed: 0.8, up: 0.6, size: 3, life: 0.5 }); SFX.play('stomp', 0.5); } }
}
function stBegin(e, k, extra) {
  e.stact = Object.assign({ k, t0: G.time }, extra || {});
  e.curAtk = 'st_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  return e.stact;
}
function stEnd(e) { e.stact = null; e.windupT = 0; e.curAtk = null; }
function statueCancel(e) {                              // 기절·빙결 (ai.js cancelWindup): 예고 중이면 끊김. 박힘·복귀는 그대로
  const a = e.stact; if (!a) return;
  if (a.k === 'slam' && a.fired) return;
  stEnd(e); e.anim = null;
}

// ---------- 미늘창 내려찍기 ----------
function stStartSlam(e) {
  const S = stK().slam;
  e.scd.slam = S.cd;
  const d = { x: e.look.x, y: e.look.y };              // 방향은 예고 시작 순간 고정 (예고 중 안 돎)
  stBegin(e, 'slam', { d, hitAt: G.time + S.wind + S.down, stuckEnd: G.time + S.wind + S.down + S.stuck, end: G.time + S.wind + S.down + S.stuck + S.rec });
  e.windupMax = S.wind; e.windupT = S.wind;
  cultAnim(e, 'slam', [[0, 1, S.wind * 0.27], [2, 3, S.wind * 0.27], [3, 3, S.wind * 0.46], [4, 4, S.down], [5, 5, 0.1], [6, 7, S.stuck - 0.1], [8, 9, S.rec]]);
}
function stSlamGeo(e, a) { const S = stK().slam; return { cx: e.x + a.d.x * S.tipAt, cy: e.y + a.d.y * S.tipAt }; }
function stSlamHit(e, a) {
  const K = stK(), S = K.slam, p = G.player, c = stSlamGeo(e, a);
  G.shake = Math.max(G.shake || 0, 0.15); SFX.play('quake', 0.9); SFX.play('stomp', 1);
  G.stFx.push({ crack: true, x: c.cx, y: c.cy, t0: G.time, dur: 1.5, lines: makeCrack(4 + Math.floor(Math.random() * 2), S.tipR * 0.9) });
  G.stFx.push({ dust: true, x: c.cx, y: c.cy, t0: G.time, dur: 0.5, r: S.tipR });
  spawnParticles(c.cx, c.cy, { n: 7, color: ['#8a8278', '#5a544c', '#b0a898'], speed: 2.6, up: 3, size: 3, life: 0.6 });   // 돌 조각
  for (const u of wolfTargets()) {
    const inTip = dist(u, { x: c.cx, y: c.cy }) <= S.tipR * K.hit;
    const inRect = !inTip && wolfSegDist(e.x, e.y, e.x + a.d.x * S.len * K.hit, e.y + a.d.y * S.len * K.hit, u) <= S.w / 2 * K.hit;
    if (!inTip && !inRect) continue;
    applyHit(e, u, inTip ? S.tipMult : S.mult);          // 둘 다 걸리면 큰 쪽 하나만
    if (inTip && u === p && !(p.invulnT > 0) && !p.blocking) { const v = norm(p.x - c.cx, p.y - c.cy); const dd = v.l ? v : a.d; p.x += dd.x * S.kb * kbMul(p); p.y += dd.y * S.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
  }
}
// ---------- 등 털기 ----------
function stStartShake(e) {
  const H = stK().shake;
  e.scd.shake = H.cd; e.weak = [];
  stBegin(e, 'shake', { hitAt: G.time + H.wind, end: G.time + H.wind + 0.25 });
  e.windupMax = H.wind; e.windupT = H.wind;
  cultAnim(e, 'slam', [[0, 0, H.wind + 0.25]]);
}
function stTick(e, dt) {
  const a = e.stact, T = G.time, K = stK(), p = G.player;
  if (a.k === 'slam') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.t0 + K.slam.wind - T);
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; stSlamHit(e, a); }
    } else if (T >= a.end) stEnd(e);
    return;
  }
  if (a.k === 'shake') {
    e.windupT = Math.max(0, a.hitAt - T);
    if (!a.fired && T >= a.hitAt) {
      a.fired = true; e.windupT = 0; const H = K.shake;
      G.stFx.push({ dust: true, x: e.x, y: e.y, t0: T, dur: 0.45, r: H.r }); SFX.play('stomp', 0.8);
      for (const u of wolfTargets()) if (dist(u, e) <= H.r * K.hit + 0.2) {
        applyHit(e, u, H.mult);
        if (u === p && !(p.invulnT > 0)) { const v = norm(p.x - e.x, p.y - e.y); p.x += (v.x || 1) * H.kb * kbMul(p); p.y += v.y * H.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
      }
    }
    if (T >= a.end) stEnd(e);
  }
}

// ---------- 피격 (combat.js applyHit) ----------
//  등 뒤 120°면 약점: 방어 무시 + ×1.5. 투사체는 날아온 방향(G.hitFrom), 장판·도트·부가 피해(opt.fx)는 약점 없음
function statueHitMod(src, tgt, mult, opt) {
  if (!src || src.team === 'enemy' || opt.fx || opt.dotTick || opt.patch) return null;
  const K = stK(), from = G.hitFrom || src;
  const v = norm(from.x - tgt.x, from.y - tgt.y), look = tgt.look || { x: tgt.face || 1, y: 0 };
  const weak = v.l > 0.01 && v.x * look.x + v.y * look.y <= Math.cos((180 - K.weakArc / 2) * Math.PI / 180);
  return weak ? { mult: mult * K.weakMul, opt: Object.assign({}, opt, { ignoreDef: true, statueWeak: true }) } : { mult, opt: Object.assign({}, opt, { statueFront: true }) };
}
function statueOnHit(tgt, opt, dmg) {
  const T = G.time, t = G.texts[G.texts.length - 1];
  if (opt.statueWeak) {
    tgt.weak = tgt.weak || []; tgt.weak.push(T);
    G.stFx.push({ flesh: true, u: tgt, t0: T, dur: 0.25 });
    spawnParticles(tgt.x, tgt.y, { n: 5, color: ['#b0182a', '#ff4a5a', '#5a0a1a'], speed: 2, up: 2.4, z: 1.1, size: 3, life: 0.45 });
    if (t) { t.color = '#ff4a4a'; t.size = Math.max(t.size || 0, 18); }
    if (!G.statueWeakShown) { G.statueWeakShown = true; addText(tgt, '약점!', '#ff4a4a', true, -(SPRITE_H[tgt.kind] || 150) * 0.75); }
  } else if (opt.statueFront) {
    spawnParticles(tgt.x, tgt.y, { n: 4, color: ['#c8c4bc', '#9a948c', '#ffffff'], speed: 2.2, up: 2, z: 0.9, size: 2, life: 0.25 });   // 회색 불꽃
    SFX.play('ting', 0.7);
    if (t) t.color = '#a8a8a8';
  }
}
function statueDeath(e) {
  const A = SPRITE_ANIMS[e.kind].death, K = stK();
  e.stact = null;
  addEffect({ type: 'sheet', x: e.x, y: e.y, max: A.dur + K.deathHold + K.deathFade, play: A.dur, kind: e.kind, anim: 'death', face: e.face, fade: K.deathFade, pad: true });
  G.shake = Math.max(G.shake || 0, 0.12); SFX.play('rock', 0.8);
}
function statueThreat(e, p) {
  const a = e.stact, K = stK(); if (!a || e.stunT > 0) return null;
  if (a.k === 'slam' && !a.fired) {
    const c = stSlamGeo(e, a);
    if (dist(p, { x: c.cx, y: c.cy }) <= K.slam.tipR + 0.4 || wolfSegDist(e.x, e.y, e.x + a.d.x * K.slam.len, e.y + a.d.y * K.slam.len, p) <= K.slam.w / 2 + 0.4) return { kind: 'melee', src: e, eta: a.hitAt - G.time };
  }
  if (a.k === 'shake' && !a.fired && dist(p, e) <= K.shake.r + 0.4) return { kind: 'aoe', src: a, away: e, eta: a.hitAt - G.time };
  return null;
}

// ---------- 그리기 ----------
function statueMotion(u, mt) {                          // 등 털기: 좌우 2~3px 떨림
  const a = u.stact;
  if (a && a.k === 'shake' && !a.fired) mt.dx += Math.sin(G.time * 70) * 2.5;
}
// 바닥: 내려찍기 경고(직사각형 + 끝 원, 안에서부터 차오름, 마지막 0.2초 깜빡임) · 등 털기 원 · 땅 갈라짐
function drawStatueGround(ctx) {
  const K = stK(), T = G.time;
  for (const f of G.stFx || []) if (f.crack) {
    const s = ISO.toScreen(f.x, f.y), k = (T - f.t0) / f.dur;
    ctx.save(); ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; ctx.strokeStyle = '#2e2a28'; ctx.lineCap = 'round';
    for (const [w, col] of [[4, '#1e1a18'], [1.5, '#5a544e']]) { ctx.strokeStyle = col; ctx.lineWidth = w;
      for (const L of f.lines) { ctx.beginPath(); ctx.moveTo(s.x, s.y); for (const pt of L) { const q = ISO.toScreen(f.x + pt[0], f.y + pt[1]); ctx.lineTo(q.x, q.y); } ctx.stroke(); } }
    ctx.restore();
  }
  for (const e of G.enemies) {
    if (e.dead || !e.data.statue || !e.stact) continue;
    const a = e.stact;
    if (a.k === 'slam' && !a.fired) {
      const S = K.slam, k = clamp((T - a.t0) / S.wind, 0, 1), blink = T > a.t0 + S.wind - 0.2 && Math.floor(T * 20) % 2 === 0;
      const red = al => `rgba(${blink ? 255 : 200},${blink ? 60 : 16},${blink ? 60 : 28},${al})`, c = stSlamGeo(e, a);
      wolfBand(ctx, e.x, e.y, a.d, S.len, S.w / 2, red(0.1), red(0.85));
      isoEllipse(ctx, c.cx, c.cy, S.tipR, red(0.12), red(0.9), 2.5);
      wolfBand(ctx, e.x, e.y, a.d, S.len * k, S.w / 2, red(0.28), null);   // 안(몸 쪽)부터 차오름
      if (k > 0.6) isoEllipse(ctx, c.cx, c.cy, S.tipR * (k - 0.6) / 0.4, red(0.32));
      if (WOLF_DEBUG) { wolfBand(ctx, e.x, e.y, a.d, S.len * K.hit, S.w / 2 * K.hit, null, 'rgba(80,220,255,0.9)'); isoEllipse(ctx, c.cx, c.cy, S.tipR * K.hit, null, 'rgba(80,220,255,0.9)', 2); }
    }
    if (a.k === 'shake' && !a.fired) {
      const k = clamp((T - a.t0) / K.shake.wind, 0, 1);
      isoEllipse(ctx, e.x, e.y, K.shake.r, 'rgba(200,180,150,0.1)', 'rgba(220,200,170,0.75)', 2);
      isoEllipse(ctx, e.x, e.y, K.shake.r * k, 'rgba(220,200,170,0.18)');
    }
  }
}
// 위: 박힘 동안 등 살점 맥동 · 약점 피격 섬광 · 먼지 고리
function drawStatueTop(ctx) {
  const T = G.time;
  if (!G.stFx) return;
  G.stFx = G.stFx.filter(f => T - f.t0 < f.dur);
  for (const e of G.enemies) {
    if (e.dead || !e.data.statue || !e.stact || e.stact.k !== 'slam' || !e.stact.fired || T > e.stact.stuckEnd) continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 197, pul = 0.5 + 0.5 * Math.sin(T * Math.PI * 4);   // 1초에 2번
    const bx = s.x - e.face * H * 0.12, by = s.y - H * 0.72;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, H * 0.22); g.addColorStop(0, `rgba(255,40,50,${0.25 + 0.3 * pul})`); g.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, H * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const f of G.stFx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1);
    if (f.flesh && !f.u.dead) {                         // 약점: 등에서 붉은 살점 터지는 섬광
      const u = f.u, s = ISO.toScreen(u.x, u.y), H = SPRITE_H[u.kind] || 197, bx = s.x - u.face * H * 0.12, by = s.y - H * 0.72;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ff2a3a';
      for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2 + f.t0, r = 8 + 20 * k; ctx.beginPath(); ctx.arc(bx + Math.cos(an) * r, by + Math.sin(an) * r * 0.7, 4 * (1 - k) + 1, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,120,${0.6 * (1 - k)})`; ctx.beginPath(); ctx.arc(bx, by, 14 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (f.dust) {                                // 먼지 고리
      ctx.save(); ctx.globalAlpha = 0.6 * (1 - k);
      isoEllipse(ctx, f.x, f.y, f.r * (0.4 + 0.8 * k), 'rgba(160,150,135,0.25)', 'rgba(190,180,165,0.7)', 3);
      ctx.restore();
    }
  }
}
