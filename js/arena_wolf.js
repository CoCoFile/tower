// ============================================================
// arena_wolf.js — 45·50·55층 보스 전장 기믹 (늑대 교단). 수치는 config.js ARENA_CFG chain / blood / cage
//  arena.js의 ARENA_FN에 패턴을 더하고, 진행·오토 회피·그리기는 arena.js에서 여기 함수를 부름
//   sweep  불꽃 사슬 회전: 맵 가운데에서 사슬 2줄이 한 바퀴 (0.4초마다 피해, 구르기 무적으로 넘김)
//   ccage  사슬 감옥(레이드): 플레이어 둘레 원 울타리가 조여 옴. 울타리는 못 지나가고 틈으로만 나감
//   flood  피의 홍수(레이드): 바닥 전체가 핏물, 돌판 위만 안전. 돌판은 2초마다 하나씩 가라앉음
//   hcage  철창 낙하(레이드): 반쪽 장판(half) 예고 → 철창. 안이면 피해 + 갇힘, 짐승이 철창 쪽으로 돌진 → 부딪히면 쓰러짐
//  45~55층 패턴은 시전 내내 보스가 멈춰 서고(arenaCastR), 끝나고 1초 쉼 (ai.js arRestT)
// ============================================================
function arenaMid() { return { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 }; }
function angGap(a, b) { return Math.abs(((a - b) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); }
function sweepAng(h, t) { return h.a0 + h.spin * clamp(t - h.t0, 0, h.dur); }
function sweepArm(h, A, k) { const a = A + k / h.n * Math.PI * 2; return { x1: h.x, y1: h.y, x2: h.x + Math.cos(a) * h.len, y2: h.y + Math.sin(a) * h.len }; }
function ccR(h) { return h.r0 + (h.r1 - h.r0) * clamp((G.time - h.t0) / h.dur, 0, 1); }
function ccGapHalf(h, r) { return Math.min(Math.PI / 2, h.gapW / 2 / Math.max(0.5, r)); }
function floodSafe(h, u, pad) { return h.plates.some(pl => G.time < pl.sinkAt && dist(pl, u) <= pl.r + (pad || 0)); }

Object.assign(ARENA_FN, {
  // 코스: 불꽃 사슬 회전 — 1.2초 예고(사슬 자리·화살표) → 4초 동안 시계 방향 한 바퀴
  sweep(b, c, enr) {
    const M = arenaMid(), t0 = G.time + c.warn;
    const h = { shape: 'sweep', x: M.x, y: M.y, a0: rand(0, Math.PI * 2), n: c.n, len: CFG.MAP_W / 2 + 0.6, w: c.w, t0, dur: c.dur, spin: Math.PI * 2 / c.dur,
      until: t0 + c.dur, src: b, mult: c.mult, tick: c.tick, last: new Map() };
    G.hazards.push(h);
    arenaCastR(b, c.warn + c.dur, c.text, c.color); SFX.play('scrape', 1); SFX.play('charge', 0.6);
    G.delayed.push({ t: c.warn, fn: () => { if (b.dead) return; SFX.play('fire', 0.9); G.shake = Math.max(G.shake || 0, 0.2); } });
    return c.warn + c.dur + 0.6;
  },
  // 레이드: 사슬 감옥 — 플레이어 둘레 반지름 4 → 0.8로 2.5초에 조임, 틈 하나. 다 조였을 때 안이면 220%
  cage(b, c, enr) {
    const p = G.player, q = arenaMapClamp({ x: p.x, y: p.y });
    const h = { shape: 'ccage', x: q.x, y: q.y, r0: c.r0, r1: c.r1, t0: G.time, dur: c.dur, gapA: rand(0, Math.PI * 2), gapW: c.gapW, until: G.time + c.dur, src: b, mult: c.mult, side: null };
    G.hazards.push(h);
    arenaCastR(b, c.dur + 0.3, c.text, '#ff6a3a'); SFX.play('scrape', 1); SFX.play('charge', 0.8);
    G.delayed.push({ t: c.dur, fn: () => {
      G.hazards = G.hazards.filter(x => x !== h);
      if (b.dead) return;
      G.shake = Math.max(G.shake || 0, 0.4); SFX.play('boom', 1); SFX.play('fire', 0.8);
      addEffect({ type: 'ring', x: h.x, y: h.y, max: 0.45, color: '#ff8a3d', r: c.r1 + 0.6 });
      spawnParticles(h.x, h.y, { n: 22, color: ['#ff8a3d', '#ffd08a', '#3a2a22'], speed: 3.5, up: 3, size: 4 });
      for (const u of arenaTargets()) if (dist(h, u) <= c.r1 + 0.35) applyHit(b, u, c.mult, { raid: true });
    } });
    return c.dur + 0.8;
  },
  // 레이드: 피의 홍수 — 1.5초에 걸쳐 핏물이 퍼짐 → 돌판 3개만 안전, 2초마다 하나씩 가라앉음 (마지막 1개는 끝까지), 총 5초
  flood(b, c, enr) {
    const W = CFG.MAP_W, H = CFG.MAP_H, plates = [], obs = G.map ? G.map.obstacles : [];
    for (let tries = 0; tries < 400 && plates.length < c.plates; tries++) {
      const q = { x: rand(1.4, W - 1.4), y: rand(1.4, H - 1.4) };
      if (plates.some(o => dist(o, q) < 3)) continue;
      if (obs.some(o => o.r > 0 && Math.hypot(o.x - q.x, o.y - q.y) < o.r + c.r + 0.15)) continue;
      plates.push(q);
    }
    if (plates.length < 2) return false;
    const t0 = G.time + c.spread, keep = Math.floor(Math.random() * plates.length);
    let k = 0;
    plates.forEach((pl, i) => { pl.r = c.r; pl.sinkAt = i === keep ? 1e9 : t0 + c.sink * (++k); pl.sunk = false; });
    const cl = G.map.clearing || arenaMid();
    const h = { shape: 'flood', x: cl.x, y: cl.y, plates, t0, spread: c.spread, until: t0 + c.dur, dur: c.spread, src: b, mult: c.mult, tick: c.tick, next: t0 };
    G.hazards.push(h);
    arenaCastR(b, c.spread + c.dur, c.text, '#ff3a4a'); SFX.play('squish', 1); SFX.play('charge', 0.7);
    return c.spread + c.dur + 0.6;
  },
  // 레이드: 철창 낙하 — 보스 앞 직선으로 반 나눔(반쪽 장판 예고) → 철창. 안이면 150% + 2초 갇힘, 짐승은 곧장 철창으로 돌진
  halfcage(b, c, enr) {
    const p = G.player, toP = Math.atan2(p.y - b.y, p.x - b.x);
    let a = Math.random() < 0.75 ? toP + rand(-0.5, 0.5) : rand(0, Math.PI * 2);
    let nx = Math.cos(a), ny = Math.sin(a), cc = nx * b.x + ny * b.y + c.off;
    if (halfPoly(nx, ny, cc).length < 3) { nx = -nx; ny = -ny; cc = nx * b.x + ny * b.y + c.off; }   // 그쪽엔 맵이 없음 → 반대쪽
    if (halfPoly(nx, ny, cc).length < 3) return false;
    const warn = { shape: 'half', nx, ny, c: cc, until: G.time + c.warn, dur: c.warn, src: b, mult: c.mult, col: '190,190,210' };
    G.hazards.push(warn);
    arenaCast(b, c.warn, c.text, '#c8c8d8'); SFX.play('scrape', 1); SFX.play('charge', 0.7);
    G.delayed.push({ t: c.warn, fn: () => {
      G.hazards = G.hazards.filter(x => x !== warn);
      if (b.dead) return;
      const T = G.time, h = { shape: 'hcage', nx, ny, c: cc, t0: T, trapUntil: T + c.trap, until: T + c.lift, src: b, trapped: false, hitAt: 0, bang: false };
      G.hazards.push(h);
      G.ar.flash.push({ shape: 'half', nx, ny, c: cc, until: T + 0.4, max: 0.4, col: '220,220,235' });
      G.shake = Math.max(G.shake || 0, 0.45); hitStop(0.05); SFX.play('boom', 0.9); SFX.play('ting', 1); SFX.play('quake', 0.6);
      for (const u of arenaTargets()) if (u.x * nx + u.y * ny > cc) {
        applyHit(b, u, c.mult, { raid: true });
        if (u === p) { h.trapped = true; addText(p, '갇힘!', '#d8d8e8', true, -50); }
      }
      if (!b.dead && !(b.stunT > 0) && !(b.frozenT > 0) && typeof tgStartCharge === 'function' && !(b.tact && b.tact.k === 'tear')) {   // 짐승: 곧장 철창 쪽으로 돌진 (예고 0.6초)
        b.chanT = 0; if (b.tact) tgEnd(b);
        tgStartCharge(b, 0.6, true, { x: nx, y: ny }, h);
      }
    } });
    return c.warn + c.lift + 0.5;
  },
});

// ---------------- 진행 (arena.js updateArena에서 매 프레임) ----------------
function arenaWolfTick(dt) {
  const T = G.time, p = G.player;
  for (const h of G.hazards) {
    if (h.shape === 'sweep' && T >= h.t0 && T <= h.until) {
      const A = sweepAng(h, T);
      for (const u of arenaTargets()) {
        if (dist(h, u) > h.len + 0.4) continue;
        let on = false;
        for (let k = 0; k < h.n && !on; k++) if (segDist(sweepArm(h, A, k), u) <= h.w / 2 + 0.25) on = true;
        if (!on || T - (h.last.get(u) ?? -9) < h.tick) continue;
        h.last.set(u, T); applyHit(h.src, u, h.mult);
      }
      if (Math.random() < 0.6) { const k = Math.floor(Math.random() * h.n), s = sweepArm(h, A, k), t = Math.random(); spawnParticles(s.x1 + (s.x2 - s.x1) * t, s.y1 + (s.y2 - s.y1) * t, { n: 1, color: ['#ff8a3d', '#ffd08a', '#ff4a1a'], speed: 0.8, up: 1.6, life: 0.4, size: 3 }); }
    }
    if (h.shape === 'ccage' && T <= h.until && !p.dead) {          // 울타리: 틈 말고는 못 지나감
      const r = ccR(h), v = norm(p.x - h.x, p.y - h.y), d = v.l, inGap = d > 0.05 && angGap(Math.atan2(v.y, v.x), h.gapA) < ccGapHalf(h, r);
      if (h.side === null) h.side = d < r ? 'in' : 'out';
      if (inGap) h.side = d < r ? 'in' : 'out';
      else if (h.side === 'in' && d > r - 0.3) { const dd = Math.max(0, r - 0.3), q = d > 0.05 ? v : { x: 1, y: 0 }; p.x = h.x + q.x * dd; p.y = h.y + q.y * dd; }
      else if (h.side === 'out' && d < r + 0.3) { const q = d > 0.05 ? v : { x: 1, y: 0 }; p.x = h.x + q.x * (r + 0.3); p.y = h.y + q.y * (r + 0.3); clampToMap(p); }
    }
    if (h.shape === 'flood') {
      for (const pl of h.plates) if (!pl.sunk && T >= pl.sinkAt) {   // 돌판 가라앉음
        pl.sunk = true; SFX.play('squish', 1); SFX.play('quake', 0.5); G.shake = Math.max(G.shake || 0, 0.15);
        spawnParticles(pl.x, pl.y, { n: 18, color: ['#7a0a18', '#c0283a', '#8a8278'], speed: 2.6, up: 2.4, size: 4 });
      }
      if (T >= h.next && T <= h.until) {
        h.next += h.tick;
        for (const u of arenaTargets()) if (!floodSafe(h, u, 0.15)) applyHit(h.src, u, h.mult, { raid: true });
        if (Math.random() < 0.8) SFX.play('squish', 0.4);
      }
    }
    if (h.shape === 'hcage' && T < h.trapUntil && !p.dead) {      // 철창: 갇힌 쪽은 못 나가고, 바깥은 못 들어감
      const d = p.x * h.nx + p.y * h.ny - h.c;
      if (h.trapped && d < 0.35) { p.x += h.nx * (0.35 - d); p.y += h.ny * (0.35 - d); clampToMap(p); }
      else if (!h.trapped && d > -0.35) { p.x -= h.nx * (d + 0.35); p.y -= h.ny * (d + 0.35); clampToMap(p); }
    }
    if (h.shape === 'hcage' && h.hitAt && !h.bang) {               // 짐승이 철창에 쾅
      h.bang = true; SFX.play('ting', 1); SFX.play('scrape', 0.8);
      const b = h.src; spawnParticles(b.x + h.nx * 0.8, b.y + h.ny * 0.8, { n: 16, color: ['#e8e8f0', '#9a9aa8', '#ffd08a'], speed: 3.5, up: 2.6, size: 3, life: 0.5 });
    }
  }
}

// ---------------- 오토 회피 (arena.js arenaThreat) ----------------
function arenaWolfThreat(h, p) {
  const T = G.time;
  if (h.shape === 'sweep') {                       // 다가오는 사슬: 사슬 뒤쪽으로 구르기
    if (T > h.until) return null;
    const d = dist(h, p); if (d > h.len + 0.4) return null;
    const ap = Math.atan2(p.y - h.y, p.x - h.x), now = Math.max(T, h.t0), A = sweepAng(h, now), half = Math.atan2(h.w / 2 + 0.35, Math.max(0.6, d));
    let eta = 1e9;
    for (let k = 0; k < h.n; k++) {
      const arm = A + k / h.n * Math.PI * 2, da = ((ap - arm) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2);
      const tt = da > Math.PI * 2 - half ? 0 : (now - T) + Math.max(0, da - half) / h.spin;
      if (T + tt <= h.until) eta = Math.min(eta, tt);
    }
    if (eta > 1.0) return null;
    const back = ap - 0.7, r = Math.max(1.2, d);
    return { kind: 'goto', src: h, eta: Math.max(0.02, eta), roll: true, ...arenaMapClampXY(h.x + Math.cos(back) * r, h.y + Math.sin(back) * r) };
  }
  if (h.shape === 'ccage') {                       // 감옥: 틈 쪽 바깥으로
    if (T > h.until) return null;
    const r = ccR(h); if (dist(h, p) > r + 0.2 && h.side !== 'in') return null;
    return { kind: 'goto', src: h, eta: Math.max(0.05, h.until - T), ...arenaMapClampXY(h.x + Math.cos(h.gapA) * (r + 1.2), h.y + Math.sin(h.gapA) * (r + 1.2)) };
  }
  if (h.shape === 'flood') {                       // 홍수: 곧 가라앉지 않는 가장 가까운 돌판으로
    if (T > h.until) return null;
    const ok = h.plates.filter(pl => pl.sinkAt - T > 1.2);
    const pool = ok.length ? ok : h.plates.filter(pl => T < pl.sinkAt);
    if (!pool.length || pool.some(pl => dist(pl, p) <= pl.r - 0.3)) return null;
    const pl = pool.reduce((a, b) => dist(a, p) < dist(b, p) ? a : b);
    return { kind: 'goto', src: h, eta: Math.max(0.05, h.t0 - T), tx: pl.x, ty: pl.y };
  }
  return null;                                     // hcage: 예고는 half 장판이 맡음
}

// ---------------- 그리기 ----------------
function arenaFillMap(ctx) { const W = CFG.MAP_W, H = CFG.MAP_H; arenaPoly(ctx, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }]); }
function arenaCircPath(ctx, x, y, r, a0, a1) { circPts(x, y, r, a0, a1, 40).forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); }
// 바닥 (drawArenaGround에서 장판마다)
function drawArenaWolfGround(ctx, h, k) {
  const T = G.time;
  if (h.shape === 'sweep') {
    if (T > h.until) return;
    const A = sweepAng(h, T), warn = T < h.t0;
    if (warn) {                                    // 사슬 자리 + 도는 방향 화살표
      for (let i = 0; i < h.n; i++) {
        arenaPoly(ctx, rectOf(sweepArm(h, A, i), h.w)); ctx.fillStyle = `rgba(255,120,50,${0.15 + 0.3 * k})`; ctx.fill();
        ctx.strokeStyle = `rgba(255,170,90,${0.5 + 0.4 * Math.sin(T * 14)})`; ctx.lineWidth = 2; ctx.stroke();
        for (const rr of [2.4, 4.8]) {
          const a0 = A + i / h.n * Math.PI * 2 + 0.15, a1 = a0 + 0.55 + 0.2 * k;
          ctx.beginPath(); arenaCircPath(ctx, h.x, h.y, rr, a0, a1); ctx.strokeStyle = 'rgba(255,200,130,0.75)'; ctx.lineWidth = 3; ctx.stroke();
          const e = ISO.toScreen(h.x + Math.cos(a1) * rr, h.y + Math.sin(a1) * rr), e0 = ISO.toScreen(h.x + Math.cos(a1 - 0.12) * (rr - 0.25), h.y + Math.sin(a1 - 0.12) * (rr - 0.25)), e1 = ISO.toScreen(h.x + Math.cos(a1 - 0.12) * (rr + 0.25), h.y + Math.sin(a1 - 0.12) * (rr + 0.25));
          ctx.beginPath(); ctx.moveTo(e0.x, e0.y); ctx.lineTo(e.x, e.y); ctx.lineTo(e1.x, e1.y); ctx.stroke();
        }
      }
    } else {                                       // 지나간 자리 그을림 (부채꼴 잔광)
      for (let i = 0; i < h.n; i++) {
        const a = A + i / h.n * Math.PI * 2;
        ctx.beginPath(); const c0 = ISO.toScreen(h.x, h.y); ctx.moveTo(c0.x, c0.y); arenaCircPath(ctx, h.x, h.y, h.len, a - 0.5, a); ctx.closePath();
        ctx.fillStyle = 'rgba(255,90,30,0.16)'; ctx.fill();
        arenaPoly(ctx, rectOf(sweepArm(h, A, i), h.w * 1.6)); ctx.fillStyle = 'rgba(255,110,40,0.3)'; ctx.fill();
      }
    }
    isoEllipse(ctx, h.x, h.y, 0.45, 'rgba(40,20,12,0.6)', '#ff8a3d', 2);
  } else if (h.shape === 'ccage') {
    const r = ccR(h), gh = ccGapHalf(h, r);
    ctx.beginPath(); arenaCircPath(ctx, h.x, h.y, r, h.gapA + gh, h.gapA + Math.PI * 2 - gh); { const c0 = ISO.toScreen(h.x, h.y); ctx.lineTo(c0.x, c0.y); } ctx.closePath();
    ctx.fillStyle = `rgba(255,80,30,${0.12 + 0.25 * k + 0.05 * Math.sin(T * 14)})`; ctx.fill();
    isoEllipse(ctx, h.x, h.y, h.r1, null, `rgba(255,60,30,${0.5 + 0.4 * k})`, 2);
    const g0 = ISO.toScreen(h.x + Math.cos(h.gapA) * r, h.y + Math.sin(h.gapA) * r), g1 = ISO.toScreen(h.x + Math.cos(h.gapA) * (r + 1.4), h.y + Math.sin(h.gapA) * (r + 1.4));
    ctx.strokeStyle = 'rgba(140,255,170,0.45)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.stroke();   // 틈 (나가는 길)
  } else if (h.shape === 'flood') {
    const cov = T < h.t0 ? clamp(1 - (h.t0 - T) / h.spread, 0, 1) : 1;
    if (cov < 1) {                                 // 제단 쪽에서 퍼지는 핏물 + 가장자리부터 붉게
      const R = Math.hypot(CFG.MAP_W, CFG.MAP_H) * cov;
      ctx.save(); arenaFillMap(ctx); ctx.clip();
      ctx.beginPath(); arenaCircPath(ctx, h.x, h.y, Math.max(0.1, R), 0, Math.PI * 2); ctx.closePath(); ctx.fillStyle = 'rgba(150,0,22,0.45)'; ctx.fill();
      const a = 0.12 + 0.3 * cov;
      ctx.restore();
      arenaFillMap(ctx); ctx.strokeStyle = `rgba(200,20,40,${a + 0.3})`; ctx.lineWidth = 6 + 10 * cov; ctx.stroke();
    } else {
      arenaFillMap(ctx);
      for (const pl of h.plates) if (T < pl.sinkAt) { circPts(pl.x, pl.y, pl.r, Math.PI * 2, 0, 28).forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); }
      ctx.fillStyle = `rgba(130,0,20,${0.5 + 0.06 * Math.sin(T * 5)})`; ctx.fill('evenodd');
      for (let i = 0; i < 6; i++) {                // 일렁이는 물결
        const q = { x: (i * 2.3 + T * 0.7) % CFG.MAP_W, y: (i * 3.7 + T * 0.4) % CFG.MAP_H };
        if (floodSafe(h, q, 0.3)) continue;
        isoEllipse(ctx, q.x, q.y, 0.5 + 0.2 * Math.sin(T * 3 + i), null, 'rgba(230,80,90,0.35)', 1.5);
      }
    }
    for (const pl of h.plates) {                   // 높은 돌판 (하얗게)
      if (T >= pl.sinkAt) { const s = clamp((T - pl.sinkAt) / 0.6, 0, 1); if (s < 1) isoEllipse(ctx, pl.x, pl.y, pl.r * (1 - 0.4 * s), `rgba(90,80,75,${0.7 * (1 - s)})`); continue; }
      const warn = pl.sinkAt - T < 1, blink = warn && Math.floor(T * 10) % 2;
      isoEllipse(ctx, pl.x, pl.y, pl.r + 0.08, 'rgba(20,10,10,0.5)');
      isoEllipse(ctx, pl.x, pl.y, pl.r, blink ? '#8a7470' : '#b8b0a6', blink ? '#ff6a6a' : '#f4f0ea', 3);
      isoEllipse(ctx, pl.x, pl.y, pl.r * 0.6, null, 'rgba(120,110,100,0.6)', 1.5);
      if (warn) {                                  // 금
        const s = ISO.toScreen(pl.x, pl.y), kk = 1 - (pl.sinkAt - T);
        ctx.strokeStyle = 'rgba(40,20,20,0.9)'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a) * 30 * kk, s.y + Math.sin(a) * 15 * kk); ctx.stroke(); }
      }
    }
  } else if (h.shape === 'hcage') {
    const lift = clamp((T - h.trapUntil) / Math.max(0.1, h.until - h.trapUntil), 0, 1);
    arenaPoly(ctx, halfPoly(h.nx, h.ny, h.c)); ctx.fillStyle = `rgba(20,20,30,${0.28 * (1 - lift)})`; ctx.fill();
    ctx.save(); arenaPoly(ctx, halfPoly(h.nx, h.ny, h.c)); ctx.clip();   // 철창 그림자 격자
    ctx.strokeStyle = `rgba(10,10,16,${0.35 * (1 - lift)})`; ctx.lineWidth = 3;
    for (let v = 0; v <= CFG.MAP_W; v += 0.9) { const a = ISO.toScreen(v, 0), b = ISO.toScreen(v, CFG.MAP_H); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    for (let v = 0; v <= CFG.MAP_H; v += 0.9) { const a = ISO.toScreen(0, v), b = ISO.toScreen(CFG.MAP_W, v); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
  }
}
// 피의 수로: 흘러간 자리 핏물 (drawArenaGround 띠마다)
function drawBloodLane(ctx, h, i, b) {
  const L = h.axis === 'x' ? CFG.MAP_W : CFG.MAP_H, f = laneFront(h, i), back = clamp(f - h.dir * 3, 0, L), fr = clamp(f, 0, L);
  if (Math.abs(fr - back) < 0.05) return;
  const pts = h.axis === 'x' ? [{ x: back, y: b[0] }, { x: fr, y: b[0] }, { x: fr, y: b[1] }, { x: back, y: b[1] }] : [{ x: b[0], y: back }, { x: b[0], y: fr }, { x: b[1], y: fr }, { x: b[1], y: back }];
  arenaPoly(ctx, pts); ctx.fillStyle = 'rgba(150,0,24,0.5)'; ctx.fill();
}
// 위층: 피의 물결 머리 / 늑대 떼 (drawArenaTop에서 look 있는 lanes)
function drawArenaWolfLanes(ctx, h) {
  const T = G.time;
  h.bands.forEach((b, i) => {
    const t0 = laneT0(h, i); if (T < t0 - 0.1 || T > t0 + h.run + 0.2) return;
    const f = laneFront(h, i), L = h.axis === 'x' ? CFG.MAP_W : CFG.MAP_H;
    if (f < -0.6 || f > L + 0.6) return;
    if (h.look === 'blood') {                      // 물결 머리: 붉은 물마루 + 거품
      const n = 6;
      ctx.save(); ctx.lineCap = 'round';
      for (const [w, c] of [[10, 'rgba(120,0,20,0.6)'], [5, 'rgba(220,40,60,0.85)'], [2, 'rgba(255,190,190,0.9)']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
        for (let q = 0; q <= n; q++) {
          const m = b[0] + q / n * (b[1] - b[0]), v = f + Math.sin(T * 12 + q * 1.7) * 0.12, pos = h.axis === 'x' ? { x: v, y: m } : { x: m, y: v }, s = ISO.toScreen(pos.x, pos.y);
          q ? ctx.lineTo(s.x, s.y - 10 - Math.abs(Math.sin(T * 9 + q)) * 6) : ctx.moveTo(s.x, s.y - 10);
        }
        ctx.stroke();
      }
      ctx.restore();
      if (Math.random() < 0.4) { const m = rand(b[0], b[1]), pos = h.axis === 'x' ? { x: f, y: m } : { x: m, y: f }; spawnParticles(pos.x, pos.y, { n: 2, color: ['#c0283a', '#7a0a18', '#ff8a9a'], speed: 1.2, up: 1.8, life: 0.4, size: 3 }); }
      return;
    }
    // 늑대 떼: 갈라진 늑대 시트를 작게·어둡게·반투명 (판정 없는 연출)
    const kind = 'wolf_splitjaw', im = SPRITES[kind + '_walk'], A = SPRITE_ANIMS[kind] && SPRITE_ANIMS[kind].walk, still = SPRITES[kind];
    const mv = h.axis === 'x' ? { x: h.dir, y: 0 } : { x: 0, y: h.dir }, face = (mv.x - mv.y) >= 0 ? 1 : -1;
    for (let q = 0; q < 3; q++) {
      const m = b[0] + (q + 0.5) / 3 * (b[1] - b[0]), off = (q % 2) * 0.6 + Math.sin(q * 2.3) * 0.2, v = f - h.dir * off;
      const pos = h.axis === 'x' ? { x: v, y: m } : { x: m, y: v };
      if (pos.x < -0.5 || pos.y < -0.5 || pos.x > CFG.MAP_W + 0.5 || pos.y > CFG.MAP_H + 0.5) continue;
      const s = ISO.toScreen(pos.x, pos.y);
      ctx.save(); ctx.globalAlpha = 0.72;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (im && A) {
        const sw = im.width / A.frames, sc = (SPRITE_H[kind] || 88) * 0.62 / (still ? still.height : im.height), fr = Math.floor(T * (A.fps || 12) * 1.3 + q * 3) % A.frames;
        ctx.filter = 'brightness(0.32) saturate(0.6)'; ctx.translate(s.x, s.y); if (face < 0) ctx.scale(-1, 1);
        ctx.drawImage(im, fr * sw, 0, sw, im.height, -sw * sc / 2, -im.height * sc + (A.pad || 0) * sc, sw * sc, im.height * sc);
      } else { ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 14, 18, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#ff3a3a'; ctx.fillRect(s.x + face * 12 - 1, s.y - 24 - Math.abs(Math.sin(T * 20 + q)) * 3, 2, 2);   // 붉은 눈
      if (Math.random() < 0.12) spawnParticles(pos.x, pos.y, { n: 1, color: ['#6a5a50', '#8a7a6a'], speed: 0.8, up: 1, life: 0.4 });
    }
  });
}
// 위층: 불타는 사슬·사슬 감옥 울타리·철창 (drawArenaTop에서)
function drawArenaWolfTop(ctx) {
  const T = G.time;
  for (const h of G.hazards) {
    if (h.shape === 'sweep' && T >= h.t0 && T <= h.until) {
      const A = sweepAng(h, T), c = ISO.toScreen(h.x, h.y);
      for (let i = 0; i < h.n; i++) { const s = sweepArm(h, A, i), e = ISO.toScreen(s.x2, s.y2); drawChain(ctx, c.x, c.y - 12, e.x, e.y - 12, true); }
      ctx.save(); ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.arc(c.x, c.y - 12, 9, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    if (h.shape === 'ccage' && T <= h.until) {
      const r = ccR(h), gh = ccGapHalf(h, r), n = Math.max(6, Math.round(r * 5));
      const pts = circPts(h.x, h.y, r, h.gapA + gh, h.gapA + Math.PI * 2 - gh, n).map(q => ISO.toScreen(q.x, q.y));
      for (let i = 0; i + 1 < pts.length; i++) drawChain(ctx, pts[i].x, pts[i].y - 14, pts[i + 1].x, pts[i + 1].y - 14, true);
      const anchors = (G.map ? G.map.obstacles : []).filter(o => o.type === 'tpillar').sort((a, b) => dist(a, h) - dist(b, h)).slice(0, 4);
      const ends = anchors.length ? anchors : [{ x: 0.3, y: 0.3 }, { x: CFG.MAP_W - 0.3, y: 0.3 }, { x: 0.3, y: CFG.MAP_H - 0.3 }, { x: CFG.MAP_W - 0.3, y: CFG.MAP_H - 0.3 }];
      for (const o of ends) {                      // 기둥에서 뻗은 사슬
        const a = Math.atan2(o.y - h.y, o.x - h.x); if (angGap(a, h.gapA) < gh + 0.2) continue;
        const s0 = ISO.toScreen(o.x, o.y), s1 = ISO.toScreen(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r);
        drawChain(ctx, s0.x, s0.y - 40, s1.x, s1.y - 14, false);
      }
    }
    if (h.shape === 'hcage' && T <= h.until) {
      const seg = lineAcrossMap(h.nx * h.c, h.ny * h.c, -h.ny, h.nx);
      if (!isFinite(seg.x1) || !isFinite(seg.x2)) continue;
      const fall = clamp((T - h.t0) / 0.15, 0, 1), lift = clamp((T - h.trapUntil) / Math.max(0.1, h.until - h.trapUntil), 0, 1);
      const dy = -260 * (1 - fall) - 120 * lift, hgt = 70, L = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1), n = Math.max(2, Math.round(L / 0.45));
      const shake = h.hitAt && T - h.hitAt < 0.35 ? Math.sin(T * 90) * 4 * (1 - (T - h.hitAt) / 0.35) : 0;
      ctx.save(); ctx.globalAlpha = 1 - lift;
      const tops = [], bots = [];
      for (let i = 0; i <= n; i++) {
        const q = ISO.toScreen(seg.x1 + (seg.x2 - seg.x1) * i / n, seg.y1 + (seg.y2 - seg.y1) * i / n);
        bots.push({ x: q.x + shake, y: q.y + dy }); tops.push({ x: q.x + shake, y: q.y + dy - hgt });
      }
      for (let i = 0; i <= n; i++) {
        ctx.strokeStyle = '#1a1a20'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bots[i].x, bots[i].y); ctx.lineTo(tops[i].x, tops[i].y - 8); ctx.stroke();
        ctx.strokeStyle = '#8a8a98'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bots[i].x - 1, bots[i].y); ctx.lineTo(tops[i].x - 1, tops[i].y - 8); ctx.stroke();
        ctx.fillStyle = '#c8c8d4'; ctx.beginPath(); ctx.moveTo(tops[i].x - 3, tops[i].y - 8); ctx.lineTo(tops[i].x, tops[i].y - 15); ctx.lineTo(tops[i].x + 3, tops[i].y - 8); ctx.fill();   // 창살 끝
      }
      for (const rail of [tops, bots.map(q => ({ x: q.x, y: q.y - 10 }))]) {
        ctx.strokeStyle = '#1a1a20'; ctx.lineWidth = 6; ctx.beginPath(); rail.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
        ctx.strokeStyle = '#7a7a88'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    }
  }
}
