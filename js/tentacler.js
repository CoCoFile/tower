// ============================================================
// tentacler.js — 41층~ 견제 몹 "살점 사슬꾼" (wolf_tentacler, 2026-12-17)
//  팔이 긴 촉수로 변한 늑대 사교도. 4칸쯤 거리를 두고 촉수를 던져 끌어오고 짧게 묶음. 혼자서는 약하고 다른 몹과 엮여서 위협
//  패턴: 촉수 끌어당기기(핵심) · 촉수 휘두르기(근접) · 거리 유지 이동
//  구조는 twin.js와 같음: e.kact = 지금 기술, e.anim = 시트·구간(cultAnim). 수치는 config.js ENEMIES.wolf_tentacler.tentacler 한곳
//  시트 구간 (실제 그림 확인): whip 7장 = 0~1 들어 올림(예고) · 2~4 휘두름 · 5~6 복귀
//                             pull 10장 = 0~3 촉수 뒤로 감음(예고) · 4~5 던짐 · 6~7 끌어당김 · 8~9 복귀 / death 6장
//  긴 촉수는 코드로 그림 (그림의 pull 프레임은 몸 동작만)
//
//  묶기 공유 쿨 (안전장치): 맵 전체에서 "끌어당기기 + 괴생명체 촉수 묶기" 중 동시에 1개만 진행 (G.bindBusy = 진행 중인 몹).
//   하나가 끝나면(bindDone) 다른 묶기는 G.bindNextAt(2초) 뒤에. 끌려온 직후 0.4초는 다른 적 공격이 안 들어감(p.pullSafeUntil, combat.js)
// ============================================================
function bindFree() { const b = G.bindBusy; return !(b && !b.dead && b.bindBusy) && G.time >= (G.bindNextAt || 0); }
function bindTake(e) { G.bindBusy = e; e.bindBusy = true; }
function bindDone(e) {
  if (!e || !e.bindBusy) return;
  e.bindBusy = false;
  if (G.bindBusy === e) { G.bindBusy = null; G.bindNextAt = G.time + ((G.player && G.player.dead) ? 0 : (ENEMIES.wolf_tentacler.tentacler.shareGap)); }
}
// 시야: 몹 → 대상 직선이 장애물에 막히나
function tentLos(e, t) {
  if (!G.map) return true;
  for (const o of G.map.obstacles) if (wolfSegDist(e.x, e.y, t.x, t.y, o) < o.r) return false;
  return true;
}
function tentFoe(p) { return p && !p.dead && !p.cine; }

function updateTentacler(e, dt) {
  const K = e.data.tentacler, p = G.player, T = G.time;
  if (!e.kcd) e.kcd = { pull: K.pull.first, whip: rand(0.3, 1) };
  if (e.rootT > 0) e.rootT -= dt;
  if (e.kact) { tentTick(e, dt); return; }
  if (!tentFoe(p)) return;
  for (const k in e.kcd) e.kcd[k] -= dt * chillMul(e) * armsAtkMul(e);
  if (e.missStop > T) return;                                              // 끌어당기기 빗나감: 1초 멈춤 (반격 틈)
  const d = dist(e, p);
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  if (e.kcd.whip <= 0 && d <= K.whip.r) return tentStartWhip(e);
  if (e.kcd.pull <= 0 && d >= K.pull.min && d <= K.pull.max && !(p.rootT > 0) && !(p.invulnT > 0) && bindFree() && tentLos(e, p)) return tentStartPull(e);
  // 이동: 약 4칸 거리 유지 (너무 가까우면 물러나고 멀면 다가감)
  if (!(e.rootT > 0)) {
    if (d < K.keep - 0.8) { const v = norm(e.x - p.x, e.y - p.y); moveToward(e, e.x + v.x, e.y + v.y, dt, 0); resolveObstacles(e, 0.4); e.face = faceFrom(p.x - e.x, p.y - e.y); }
    else if (d > K.keep + 0.8) moveToward(e, p.x, p.y, dt, K.keep);
  }
  wolfSeparate(e);
}
function tentBegin(e, k, extra) {
  e.kact = Object.assign({ k, t0: G.time, ph: 'wind' }, extra || {});
  e.curAtk = 'tc_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  return e.kact;
}
function tentEnd(e) { if (e.kact && e.kact.k === 'pull') { tentRelease(e); bindDone(e); } e.kact = null; e.windupT = 0; e.curAtk = null; }
// 기절·빙결로 끊김 (ai.js cancelWindup): 묶고 있던 것도 풀림
function tentCancel(e) { if (e.kact) { tentEnd(e); e.anim = null; } }
function tentDeath(e) { if (e.kact) tentEnd(e); }

// 촉수 휘두르기: 예고 0.5초 앞쪽 2.2칸 140° → ATK 110% + 0.5칸 밀어냄
function tentStartWhip(e) {
  const W = e.data.tentacler.whip, p = G.player;
  e.kcd.whip = W.cd;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  tentBegin(e, 'whip', { aimA: a, hitAt: W.wind, end: W.wind + 0.3 + 0.25 });
  e.windupMax = W.wind; e.windupT = W.wind;
  cultAnim(e, 'whip', [[0, 1, W.wind], [2, 4, 0.3], [5, 6, 0.25]]);
}
function tentWhipHit(e) {
  const W = e.data.tentacler.whip, a = e.kact.aimA;
  SFX.play('swing', 0.8);
  G.tentFx.push({ slash: true, x: e.x, y: e.y, a, r: W.r, arc: W.arc, t0: G.time, dur: 0.2 });
  for (const u of twinTargets()) if (twinInCone(e.x, e.y, a, W.r * e.data.tentacler.hit, W.arc, u)) {
    applyHit(e, u, W.mult);
    if (u.dead) continue;
    spawnParticles(u.x, u.y, { n: 8, color: ['#8a0e18', '#c01a2a'], speed: 2, up: 2, size: 3, life: 0.45 });   // 피 방울
    if (u === G.player && !(u.invulnT > 0) && !u.blocking) { const v = norm(u.x - e.x, u.y - e.y); u.x += v.x * W.kb * kbMul(u); u.y += v.y * W.kb * kbMul(u); clampToMap(u); resolveObstacles(u, 0.35); }
  }
}

// 촉수 끌어당기기: 예고 0.8초(직선 경고, 방향 고정) → 초당 18칸으로 뻗음 → 맞으면 ATK 60% + 0.3초 끌려옴 + 0.8초 묶임
function tentStartPull(e) {
  const P = e.data.tentacler.pull, p = G.player;
  e.kcd.pull = P.cd;
  bindTake(e);
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  tentBegin(e, 'pull', { aimA: a, len: 0, wind: P.wind });
  e.windupMax = P.wind; e.windupT = P.wind;
  cultAnim(e, 'pull', [[0, 3, P.wind], [4, 5, P.len / P.speed + 0.05], [6, 7, P.drag + P.bind], [8, 9, 0.3]]);
}
function tentPullTick(e, a, dt) {
  const K = e.data.tentacler, P = K.pull, p = G.player, T = G.time, el = T - a.t0;
  const dx = Math.cos(a.aimA), dy = Math.sin(a.aimA);
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, P.wind - el);
    if (el >= P.wind) { a.ph = 'out'; e.windupT = 0; SFX.play('swing', 0.7); }
    return;
  }
  if (a.ph === 'out') {                                                    // 앞쪽부터 뻗음
    a.len = Math.min(P.len, a.len + P.speed * dt);
    const tx = e.x + dx * a.len, ty = e.y + dy * a.len;
    if (tentFoe(p) && !(p.invulnT > 0) && !(p.dodgeT > 0) && wolfSegDist(e.x, e.y, tx, ty, p) <= P.w / 2 + 0.3 && dist(e, p) <= a.len + 0.3) {
      // 명중: 피해 + 끌기 시작
      applyHit(e, p, P.mult);
      if (p.dead) { a.ph = 'back'; return; }
      a.ph = 'drag'; a.tdrag = T; a.fromX = p.x; a.fromY = p.y;
      p.tentBy = e; p.rootT = Math.max(p.rootT || 0, P.drag + P.bind); p.bindLockT = T + P.drag; p.moveTarget = null;   // 끌려오는 동안 회피 불가
      SFX.play('block', 1); G.shake = Math.max(G.shake || 0, 0.08);     // "철썩"
      addText(p, '끌려간다!', '#d05a6a', true, -54);
      if (K.coop) for (const o of G.enemies) if (!o.dead && o.data.twin && dist(o, e) <= K.coopR && o.tcd) o.tcd.combo = Math.min(o.tcd.combo, K.coopCd);   // 협동: 쌍두 변이체 연타 준비
      return;
    }
    if (a.len >= P.len) { a.ph = 'back'; a.miss = true; }
    return;
  }
  if (a.ph === 'drag') {                                                   // 0.3초 동안 사슬꾼 앞 1.2칸까지 (장애물에 막히면 멈춤)
    const q = clamp((T - a.tdrag) / P.drag, 0, 1), gx = e.x + Math.cos(Math.atan2(p.y - e.y, p.x - e.x)) * P.front, gy = e.y + Math.sin(Math.atan2(p.y - e.y, p.x - e.x)) * P.front;
    if (!tentFoe(p) || p.tentBy !== e) { a.ph = 'back'; return; }
    const ox = p.x, oy = p.y, step = Math.min(1, dt / Math.max(0.01, P.drag * (1 - q) + dt));
    p.x += (gx - p.x) * step; p.y += (gy - p.y) * step; clampToMap(p); resolveObstacles(p, 0.35);
    if (Math.random() < 0.7) G.tentFx.push({ ghost: true, x: ox, y: oy, t0: T, dur: 0.18 });   // 끌려오는 동안 붉은 잔상
    a.len = dist(e, p);
    if (q >= 1) {
      a.ph = 'hold'; a.until = T + P.bind;
      p.pullSafeUntil = T + K.safe;                                        // 끌려온 직후 0.4초 다른 적 공격 안 들어감
      p.rootT = Math.max(p.rootT || 0, P.bind); p.bindLockT = 0;           // 이제 회피로 풀 수 있음
      p.tentHoldUntil = a.until;
    }
    return;
  }
  if (a.ph === 'hold') {                                                   // 0.8초 묶임 (회피하면 풀림)
    a.len = dist(e, p);
    if (!tentFoe(p) || p.tentBy !== e) { a.ph = 'back'; return; }
    if (!(p.rootT > 0)) {                                                  // 회피로 풀림: 촉수 고리 끊어지며 파편
      spawnParticles(p.x, p.y, { n: 12, color: ['#8a1a2a', '#c86a7a', '#5a0a14'], speed: 2.6, up: 2.2, size: 3, life: 0.45 });
      SFX.play('hit', 0.6); tentRelease(e); a.ph = 'back'; return;
    }
    if (T >= a.until) { tentRelease(e); a.ph = 'back'; }
    return;
  }
  if (a.ph === 'back') {                                                   // 출렁이며 짧아짐
    a.len = Math.max(0, (a.len || 0) - P.speed * 1.3 * dt);
    if (a.len <= 0) { if (a.miss) e.missStop = T + P.missStop; tentEnd(e); }
  }
}
function tentRelease(e) {
  const p = G.player;
  if (p && p.tentBy === e) { p.tentBy = null; p.tentHoldUntil = 0; p.rootT = Math.min(p.rootT || 0, 0.02); p.bindLockT = 0; }
}
function tentTick(e, dt) {
  const a = e.kact, T = G.time;
  if (a.k === 'pull') return tentPullTick(e, a, dt);
  const el = T - a.t0;
  e.windupT = Math.max(0, a.hitAt - el);
  if (!a.fired && el >= a.hitAt) { a.fired = true; tentWhipHit(e); }
  if (el >= a.end) tentEnd(e);
}
// 오토가 볼 위협 (ai.js findThreat)
function tentThreat(e, p) {
  const a = e.kact, K = e.data.tentacler, T = G.time;
  if (!a || e.dead || e.stunT > 0) return null;
  if (a.k === 'whip' && !a.fired && twinInCone(e.x, e.y, a.aimA, K.whip.r + 0.4, K.whip.arc + 10, p)) return { kind: 'melee', src: e, eta: a.hitAt - (T - a.t0) };
  if (a.k === 'pull' && a.ph === 'wind') {
    const dx = Math.cos(a.aimA), dy = Math.sin(a.aimA);
    if (wolfSegDist(e.x, e.y, e.x + dx * K.pull.len, e.y + dy * K.pull.len, p) <= K.pull.w / 2 + 0.5) return { kind: 'melee', src: e, eta: K.pull.wind - (T - a.t0) + dist(e, p) / K.pull.speed };
  }
  return null;
}

// ---------- 그리기 ----------
function tentHand(e) { const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 120; return { x: s.x + (e.face || 1) * H * 0.18, y: s.y - H * 0.5 }; }
// 바닥 경고 (render.js drawGround): 끌어당기기 직선(진한 붉은) · 휘두르기 부채꼴
function drawTentGround(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.tentacler || !e.kact) continue;
    const a = e.kact, K = e.data.tentacler, el = T - a.t0, dir = { x: Math.cos(a.aimA), y: Math.sin(a.aimA) };
    if (a.k === 'pull' && a.ph === 'wind') {
      const k = clamp(el / K.pull.wind, 0, 1);
      wolfBand(ctx, e.x, e.y, dir, K.pull.len, K.pull.w / 2, `rgba(140,10,24,${0.12 + 0.16 * k})`, 'rgba(170,20,36,0.95)');
      wolfBand(ctx, e.x, e.y, dir, K.pull.len * k, K.pull.w * 0.2, 'rgba(170,20,36,0.4)', null);
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, dir, K.pull.len, K.pull.w / 2 + 0.3, null, 'rgba(80,220,255,0.9)');
    }
    if (a.k === 'whip' && !a.fired) {
      const k = clamp(el / a.hitAt, 0, 1), c = { x: e.x + dir.x, y: e.y + dir.y };
      wolfCone(ctx, e, c, K.whip.r, K.whip.arc, `rgba(220,70,70,${0.1 + 0.16 * k})`, 'rgba(230,80,80,0.85)');
      wolfCone(ctx, e, c, K.whip.r * k, K.whip.arc, 'rgba(220,70,70,0.25)', null);
    }
  }
}
// 긴 촉수(코드) · 묶임 고리 · 끌림 잔상 · 휘두르기 궤적 (유닛 위)
function drawTentTop(ctx) {
  const T = G.time, p = G.player;
  if (!G.tentFx) G.tentFx = [];
  G.tentFx = G.tentFx.filter(f => T - f.t0 < f.dur);
  for (const f of G.tentFx) {
    const k = (T - f.t0) / f.dur, s = ISO.toScreen(f.x, f.y);
    if (f.ghost) {                                                         // 끌려오는 플레이어 뒤 붉은 잔상
      ctx.save(); ctx.globalAlpha = 0.4 * (1 - k); ctx.fillStyle = '#c0283a';
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 26, 12, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (f.slash) {                                                  // 휘두르기 붉은 궤적
      const half = f.arc / 2 * Math.PI / 180, pts = [];
      for (let i = 0; i <= 12; i++) { const q = i / 12 * Math.min(1, k * 2.5), aa = f.a - half + 2 * half * q, w = ISO.toScreen(f.x + Math.cos(aa) * f.r * 0.85, f.y + Math.sin(aa) * f.r * 0.85); pts.push({ x: w.x, y: w.y - 26 }); }
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#8a1a2a'; ctx.lineWidth = 9; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.strokeStyle = '#e06a6a'; ctx.lineWidth = 3; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.restore();
    }
  }
  for (const e of G.enemies) {
    if (e.dead || !e.data.tentacler || !e.kact || e.kact.k !== 'pull') continue;
    const a = e.kact; if (a.ph === 'wind' || !(a.len > 0)) continue;
    const h = tentHand(e);
    let tip;
    if ((a.ph === 'drag' || a.ph === 'hold') && p) { const q = ISO.toScreen(p.x, p.y); tip = { x: q.x, y: q.y - 28 }; }
    else { const q = ISO.toScreen(e.x + Math.cos(a.aimA) * a.len, e.y + Math.sin(a.aimA) * a.len); tip = { x: q.x, y: q.y - 26 }; }
    drawFleshChain(ctx, h, tip, T, a.ph === 'back' || a.ph === 'drag' ? 9 : 3, a.ph !== 'hold' && a.ph !== 'drag');
    if (a.ph === 'hold' && p) {                                            // 묶임: 몸에 촉수 고리 3개 + 머리 위 작은 촉수 아이콘
      const q = ISO.toScreen(p.x, p.y);
      ctx.save(); ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { const y = q.y - 14 - i * 12; ctx.strokeStyle = '#5a1020'; ctx.beginPath(); ctx.ellipse(q.x, y, 15, 5.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#c86a7a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(q.x, y - 1, 15, 5.5, 0, Math.PI, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 4; }
      ctx.strokeStyle = '#c84a5a'; ctx.lineWidth = 3; ctx.lineCap = 'round';   // 머리 위 꼬인 촉수
      ctx.beginPath(); for (let i = 0; i <= 10; i++) { const x = q.x - 10 + i * 2, y = q.y - 78 + Math.sin(i * 1.2 + T * 10) * 3; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
      ctx.restore();
    }
  }
}
// 마디가 있는 살점 촉수 (진한 붉은색·탁한 분홍, 두께 8) + 끝 뼈 갈고리. wave = 출렁임 세기
function drawFleshChain(ctx, a, b, T, wave, hook) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = Math.max(6, Math.round(L / 14));
  const pts = [];
  for (let i = 0; i <= N; i++) { const q = i / N, w = Math.sin(q * Math.PI) * wave * Math.sin(T * 16 - q * 10); pts.push({ x: a.x + dx * q + nx * w, y: a.y + dy * q + ny * w }); }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3a0810'; ctx.lineWidth = 10; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
  ctx.strokeStyle = '#8a1a2a'; ctx.lineWidth = 7; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
  ctx.strokeStyle = '#c86a7a'; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y - 2) : ctx.moveTo(q.x, q.y - 2)); ctx.stroke();
  ctx.fillStyle = '#5a1020';                                               // 마디
  for (let i = 1; i < N; i += 1) { const q = pts[i]; ctx.beginPath(); ctx.ellipse(q.x, q.y, 3, 4.5, Math.atan2(dy, dx), 0, Math.PI * 2); ctx.fill(); }
  if (hook) {                                                              // 끝 뼈 갈고리
    const ang = Math.atan2(dy, dx);
    ctx.translate(b.x, b.y); ctx.rotate(ang);
    ctx.fillStyle = '#e8dcc0'; ctx.strokeStyle = '#6a5a48'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(10, -2); ctx.quadraticCurveTo(14, 6, 6, 9); ctx.lineTo(7, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
// 대기: 숨쉬기 (render_unit.js 기본 그림일 때)
function tentBreath(e) { return 1 + 0.014 * Math.sin(G.time * 2.1 + (e.id || 0)); }
