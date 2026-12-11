// ============================================================
// 쥐 전사(갓 쓴 선비 검객) 먹 기술 (2026-12-10)
//  Q 일도양단: 도약하며 칼끝에서 먹 꼬리 → 내려찍는 순간 넓게 번지는 먹 폭발
//  E 난필: 발도 자세 → 사라짐 → 원 안에 지그재그 먹 획 26개 → 한 번에 터지며 먹이 위로 솟구침(inkgeyser) → 다시 나타남
//  그림 원본 art/units/warrior/ (처리 /home/claude/ratnew/proc.py), 이펙트 시안 /home/claude/inkfx/*.html
// ============================================================
const INK = '#141216';
const ink = a => `rgba(20,18,22,${Math.max(0, Math.min(1, a))})`;
const inkRnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const inkEase = x => 1 - Math.pow(1 - x, 3);
// 도약 시트(칸 300×330, 발 y=320, 가운데 x=150)에서 장마다 칼끝 자리
const LEAP_TIP = [[184, 110], [177, 96], [92, 51], [45, 115], [241, 276], [242, 290], [249, 315], [182, 314]];
const LEAP_CELL = { w: 300, foot: 320 };

// 화면 1칸(세계 1) 크기(px) — 원을 화면 타원으로 그릴 때
function inkCellPx() { return CFG.TILE_W / Math.SQRT2; }

// ---------------- Q 일도양단 ----------------
function castIldo(p, sk, t, M, aim, slot) {
  const a = SPRITE_ANIMS[p.kind] && SPRITE_ANIMS[p.kind].leap, dur = sk.dur;
  const d = dist(p, t), land = Math.max(0, d - 0.7);   // 대상 바로 앞에 착지
  p.ildo = { t: 0, dur, sx: p.x, sy: p.y, tx: p.x + aim.x * land, ty: p.y + aim.y * land, target: t, M, slot, hit: false, trail: [] };
  if (a) p.anim = { key: 'leap', t0: G.time, dur };
  p.skillLockT = Math.max(p.skillLockT, dur); p.castT = 0; p.swingT = 0; p.atkAnimT = 0;
  p.face = faceFrom(t.x - p.x, t.y - p.y);
}
function updateIldo(p, dt) {
  const L = p.ildo; if (!L) return;
  L.t += dt;
  const sk = SKILLS.smash, k = L.t / L.dur, f = Math.min(7, Math.floor(k * 8));
  // 공중: 2~4번째 장 동안 앞으로 날아감 (무적)
  const m = clamp((k - sk.flyFrom) / (sk.impactAt - sk.flyFrom), 0, 1);
  if (k >= sk.flyFrom && !L.hit) {
    p.x = L.sx + (L.tx - L.sx) * inkEase(m); p.y = L.sy + (L.ty - L.sy) * inkEase(m); clampToMap(p);
    p.invulnT = Math.max(p.invulnT || 0, 0.05);
  }
  // 먹 꼬리: 칼끝 자리를 장마다 찍어 이음 (화면 오프셋으로 기억)
  if (k >= 0.12 && !L.hit) {
    const tip = LEAP_TIP[f], sc = (SPRITE_H[p.kind] || 96) / 230;
    L.trail.push({ x: p.x, y: p.y, ox: (tip[0] - LEAP_CELL.w / 2) * sc * p.face, oy: (tip[1] - LEAP_CELL.foot) * sc, t: G.time });
    if (!L.fx) { L.fx = { type: 'inktrail', x: p.x, y: p.y, max: L.dur + 0.4, pts: L.trail }; addEffect(L.fx); }
  }
  if (k >= sk.impactAt && !L.hit) { L.hit = true; ildoImpact(p, L); }
  if (L.t >= L.dur) p.ildo = null;
}
function ildoImpact(p, L) {
  const sk = SKILLS.smash, t = L.target, R = sk.aoe;
  for (const e of G.enemies) {
    if (e.dead || e.submerged || dist(e, p) > R + 0.3 * (e.data.size || 1)) continue;
    applyHit(p, e, L.M, { stun: e === t ? sk.stun : sk.stunAoe });
  }
  addEffect({ type: 'inkburst', x: p.x, y: p.y, max: 1.7, R, ground: true });   // 캐릭터 아래에 그림
  SFX.play('boom', 0.8);
  G.shake = Math.max(G.shake || 0, 0.28); hitStop(0.07);
}

// ---------------- E 난필 ----------------
function castKalbaram(p, sk, M, slot) {
  const R = sk.aoe, N = sk.strokes, segs = [];
  // 원 둘레를 황금각(약 137°)씩 돌며 튕기는 점들 → 구간마다 한쪽으로 휜 곡선 (원 안 고르게 빽빽)
  let an = -2.4 + Math.random() * 6.28; const pts = [];
  for (let i = 0; i <= N; i++) {
    const r = R * (i % 4 === 2 ? 0.35 + 0.3 * Math.random() : 0.88 + 0.12 * Math.random());
    pts.push({ dx: Math.cos(an) * r, dy: Math.sin(an) * r }); an += 2.39996 + (Math.random() - 0.5) * 0.25;
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1], mx = (a.dx + b.dx) / 2, my = (a.dy + b.dy) / 2, ddx = b.dx - a.dx, ddy = b.dy - a.dy, bend = (0.2 + 0.25 * Math.random()) * (i % 2 ? 1 : -1);
    segs.push({ a, b, c: { dx: mx - ddy * bend, dy: my + ddx * bend }, sd: i * 7.3 + Math.random() * 3 });
  }
  const tot = sk.stance + sk.gone;
  p.kalb = { t: 0, x: p.x, y: p.y, M, slot, segs, done: false };
  p.anim = { key: 'stance', t0: G.time, dur: sk.stance };
  p.skillLockT = Math.max(p.skillLockT, tot + sk.back * 0.6); p.castT = 0; p.swingT = 0; p.atkAnimT = 0;
  addEffect({ type: 'inkslash', x: p.x, y: p.y, max: tot + 1.5, R, segs, stance: sk.stance, gone: sk.gone, ground: true });
}
function updateKalbaram(p, dt) {
  const B = p.kalb; if (!B) return;
  const sk = SKILLS.spin;
  B.t += dt;
  p.x = B.x; p.y = B.y;
  if (B.t >= sk.stance - 0.08) p.invulnT = Math.max(p.invulnT || 0, 0.05);   // 사라져 있는 동안 무적
  p.vanished = B.t >= sk.stance && B.t < sk.stance + sk.gone;
  if (!B.done && B.t >= sk.stance + sk.gone) {
    B.done = true; p.vanished = false;
    p.anim = { key: 'stanceEnd', t0: G.time, dur: sk.back };
    for (const e of G.enemies) if (!e.dead && !e.submerged && dist(e, p) <= sk.aoe + 0.3 * (e.data.size || 1)) applyHit(p, e, B.M);
    SFX.play('boom', 1); G.shake = Math.max(G.shake || 0, 0.42); hitStop(0.09);
    // 먹이 위로 솟구치며 터짐 (2026-12-11 사용자): 획 위 곳곳 + 가운데에서 먹 기둥·먹방울
    const R = sk.aoe, jets = [{ dx: 0, dy: 0, big: 1 }];
    for (let i = 0; i < 10; i++) { const sg = B.segs[(i * 7) % B.segs.length], u = 0.2 + 0.6 * inkRnd(i + 31), a = sg.a, b = sg.b, c = sg.c;
      jets.push({ dx: (1 - u) * (1 - u) * a.dx + 2 * (1 - u) * u * c.dx + u * u * b.dx, dy: (1 - u) * (1 - u) * a.dy + 2 * (1 - u) * u * c.dy + u * u * b.dy, big: 0 }); }
    addEffect({ type: 'inkgeyser', x: B.x, y: B.y, max: 1.3, R, jets, seed: Math.random() * 100 });
  }
  if (B.t >= sk.stance + sk.gone + sk.back) p.kalb = null;
}
function updateInkBlade(p, dt) { if (p.ildo) updateIldo(p, dt); if (p.kalb) updateKalbaram(p, dt); }

// ---------------- 그리기 ----------------
// 먹 붓 획 하나: 시작은 먹 덩어리, 가운데 굵기가 출렁, 끝은 마른 붓(갈필), 둘레 번짐·먹점
function inkBrush(ctx, P, k, alpha, wm, bleed, sc, sd) {
  const n = 80, m = Math.max(2, Math.floor(n * k));
  const width = u => (2.5 + 9 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (0.8 + 0.35 * Math.sin(u * 17 + sd))) * sc * wm;
  if (bleed > 0) for (let i = 0; i < m; i += 2) {
    const u = i / n, q = P(u), q2 = P(Math.min(1, u + 0.01)), ang = Math.atan2(q2.y - q.y, q2.x - q.x), w = width(u) * (1.5 + 0.4 * inkRnd(i + sd));
    ctx.fillStyle = `rgba(30,26,34,${alpha * 0.045 * bleed})`; ctx.beginPath(); ctx.ellipse(q.x, q.y, w * 1.3, w * 0.8, ang, 0, 7); ctx.fill();
  }
  for (let i = 0; i < m; i++) {
    const u = i / n, q = P(u), q2 = P(Math.min(1, u + 0.01)), ang = Math.atan2(q2.y - q.y, q2.x - q.x), nx = -Math.sin(ang), ny = Math.cos(ang), w = width(u);
    if (u < 0.72) { ctx.fillStyle = ink(alpha); ctx.beginPath(); ctx.ellipse(q.x + (inkRnd(i + sd) - 0.5) * 1.5 * sc, q.y, w * 1.25, w * 0.55, ang, 0, 7); ctx.fill(); }
    else for (let L = 0; L < 5; L++) {
      if (inkRnd(i * 7 + L + sd) < 0.35 + (u - 0.72) * 1.6) continue;
      const o = (L / 4 - 0.5) * w * 1.1; ctx.fillStyle = ink(alpha * 0.85); ctx.beginPath(); ctx.ellipse(q.x + nx * o, q.y + ny * o * 0.6, 2.6 * sc, 1.1 * sc, ang, 0, 7); ctx.fill();
    }
  }
  if (k > 0.05) { const q = P(0), w = width(0.06); ctx.fillStyle = ink(alpha); ctx.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, r = w * (1.1 + 0.45 * inkRnd(i + sd)); ctx.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.7); } ctx.fill(); }
  for (let i = 0; i < 6; i++) { const u = inkRnd(i + sd + 3) * k, q = P(u); if (inkRnd(i + sd) < 0.6) { ctx.fillStyle = ink(alpha * 0.8); ctx.beginPath(); ctx.arc(q.x + (inkRnd(i + sd + 9) - 0.5) * 40 * sc, q.y + (inkRnd(i + sd + 2) - 0.5) * 16 * sc, (1.5 + 3 * inkRnd(i + sd + 4)) * sc, 0, 7); ctx.fill(); } }
}
function drawInkFx(ctx, e, k, s) {
  const t = k * e.max;
  if (e.type === 'inktrail') {                  // 일도양단 먹 꼬리: 칼끝 자리를 이은 붓 자국 + 튀는 먹점
    const pts = e.pts; ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i], age = (G.time - p1.t) / 0.35; if (age >= 1) continue;
      const a = ISO.toScreen(p0.x, p0.y), b = ISO.toScreen(p1.x, p1.y), w = (5 + 7 * (i / pts.length)) * (1 - age);
      ctx.strokeStyle = ink(0.85 * (1 - age)); ctx.lineWidth = Math.max(1, w);
      ctx.beginPath(); ctx.moveTo(a.x + p0.ox, a.y + p0.oy); ctx.lineTo(b.x + p1.ox, b.y + p1.oy); ctx.stroke();
      if (inkRnd(i + Math.floor(p1.t * 50)) < 0.5) { ctx.fillStyle = ink(0.7 * (1 - age)); ctx.beginPath(); ctx.arc(b.x + p1.ox + (inkRnd(i) - 0.5) * 14, b.y + p1.oy + (inkRnd(i + 5) - 0.2) * 14 + age * 10, 1 + 1.6 * inkRnd(i + 7), 0, 7); ctx.fill(); }
    }
    return true;
  }
  if (e.type === 'inkburst') {                  // 일도양단 착지: 낮고 넓게 번지는 먹 (바닥 번짐 + 먹 물결 + 둥근 먹방울)
    const cp = inkCellPx(), R = e.R * cp, sc = R / 190, cx = s.x, cy = s.y;
    const al = t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.6), gr = inkEase(Math.min(1, t / 0.45));
    for (let L = 0; L < 3; L++) {
      const rr0 = R * gr * (1 - L * 0.28); ctx.globalAlpha = al * (0.22 + L * 0.25); ctx.fillStyle = INK; ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, rr = rr0 * (0.82 + 0.3 * inkRnd(i + L * 50) + 0.08 * Math.sin(a * 5 + L)); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.5); }
      ctx.fill();
    }
    ctx.globalAlpha = al * 0.85; ctx.fillStyle = INK;
    for (let i = 0; i < 22; i++) { const a = inkRnd(i + 40) * 6.283, d = R * (0.9 + 0.5 * inkRnd(i + 3)) * gr, s2 = (5 + 9 * inkRnd(i)) * sc; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, s2, s2 * 0.55, 0, 0, 7); ctx.fill(); }
    if (t < 0.9) {
      const kk = t / 0.9; ctx.globalAlpha = 1;
      for (let L = 0; L < 2; L++) {
        const kL = Math.max(0, kk - L * 0.12); if (kL <= 0) continue; const rr = R * 1.05 * inkEase(Math.min(1, kL * 1.6));
        ctx.globalAlpha = Math.max(0, (1 - kL) * 0.85); ctx.strokeStyle = INK; ctx.lineWidth = (16 - L * 6) * sc * (1 - kL); ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r2 = rr * (0.92 + 0.12 * inkRnd(i + L * 9)); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.5 - (1 - kL) * 8 * sc); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 30; i++) {
        const a = inkRnd(i + 11) * 6.283, sp = R * (0.35 + 0.75 * inkRnd(i + 12)), tt = Math.min(1, kk * 1.4), s2 = (4 + 7 * inkRnd(i + 13)) * sc;
        ctx.fillStyle = ink(1 - kk * 0.8); ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * sp * inkEase(tt), cy + Math.sin(a) * sp * 0.5 * inkEase(tt) - Math.sin(Math.PI * tt) * (25 + 35 * inkRnd(i + 5)) * sc, s2, s2 * 0.9, 0, 0, 7); ctx.fill();
      }
      if (kk < 0.5) { const k2 = kk / 0.5; ctx.fillStyle = ink(1 - k2); ctx.beginPath(); ctx.ellipse(cx, cy - 18 * sc * Math.sin(Math.PI * k2), 70 * sc * (0.6 + k2), 26 * sc * (1 - k2 * 0.5), 0, 0, 7); ctx.fill(); }
    }
    return true;
  }
  if (e.type === 'inkslash') {                  // 난필: 예고 원 → 획이 이어 그려짐 → 한 번에 터짐 → 자국
    const cp = inkCellPx(), R = e.R * cp, sc = R / 250, burstT = e.stance + e.gone, N = e.segs.length;
    const P = sg => u => { const ax = sg.a.dx, ay = sg.a.dy, bx = sg.b.dx, by = sg.b.dy, cx = sg.c.dx, cy = sg.c.dy;
      const wx = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * cx + u * u * bx, wy = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * cy + u * u * by;
      return ISO.toScreen(e.x + wx, e.y + wy); };
    // 예고: 자세 잡는 동안 바닥에 점선 먹 원
    if (t < burstT) {
      const kk = Math.min(1, t / Math.max(0.1, e.stance)); ctx.save(); ctx.strokeStyle = ink(0.35 * Math.min(1, kk * 2)); ctx.lineWidth = 2.5; ctx.setLineDash([9, 7]);
      ctx.beginPath(); for (let i = 0; i <= 48; i++) { const a = -Math.PI / 2 + Math.PI * 2 * inkEase(kk) * i / 48, q = ISO.toScreen(e.x + Math.cos(a) * e.R, e.y + Math.sin(a) * e.R); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke(); ctx.restore();
    }
    if (t >= e.stance && t < burstT + 0.05) {    // 획이 하나씩 이어서
      const span = e.gone / N;
      for (let i = 0; i < N; i++) { const st = e.stance + i * span; if (t < st) continue; const kk = Math.min(1, (t - st) / span);
        inkBrush(ctx, P(e.segs[i]), kk, 0.95, 1, 0.6, sc, e.segs[i].sd);
        if (kk < 1) { const q = P(e.segs[i])(kk); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(q.x, q.y - 5, 2.5, 0, 7); ctx.fill(); } }
    }
    if (t >= burstT) {
      const kk = t - burstT, al = kk < 0.9 ? 1 : Math.max(0, 1 - (kk - 0.9) / 0.6);
      for (const sg of e.segs) inkBrush(ctx, P(sg), 1, 0.4 * al, 1.1, 2, sc, sg.sd);   // 바닥 자국
      if (kk < 0.8) {
        const q = kk / 0.8;
        ctx.save(); ctx.globalAlpha = Math.max(0, 0.3 - q * 0.6); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
        for (const sg of e.segs) inkBrush(ctx, P(sg), 1, Math.max(0, 1 - q) * 0.9, 1 + 0.25 * inkEase(Math.min(1, q * 3)), 1 + 2 * q, sc, sg.sd);
        for (let i = 0; i < 60; i++) { const sg = e.segs[i % N], p0 = P(sg)(inkRnd(i + 3)), a = inkRnd(i + 9) * 6.28, d = (10 + 40 * inkRnd(i + 1)) * sc * inkEase(Math.min(1, q * 2));
          ctx.fillStyle = ink(1 - q); ctx.beginPath(); ctx.ellipse(p0.x + Math.cos(a) * d, p0.y + Math.sin(a) * d * 0.5 - Math.sin(Math.PI * Math.min(1, q * 1.5)) * 20 * sc * inkRnd(i + 4), (2 + 4 * inkRnd(i + 5)) * sc, (2 + 3 * inkRnd(i + 6)) * sc, 0, 0, 7); ctx.fill(); }
        for (let i = 0; i < 14; i++) { const p0 = P(e.segs[i % N])(inkRnd(i + 50)); ctx.fillStyle = ink(0.8 * (1 - q)); ctx.fillRect(p0.x + (inkRnd(i + 51) - 0.5) * 20 * sc - 1.2 * sc, p0.y, 2.4 * sc, (4 + 22 * inkRnd(i + 52)) * sc * inkEase(Math.min(1, q * 2))); }
      }
    }
    return true;
  }
  if (e.type === 'inkgeyser') {                 // 난필 마지막: 먹이 위로 솟구치며 폭발 (유닛 위에 그림)
    const cp = inkCellPx(), R = e.R * cp, sc = R / 250, sd = e.seed;
    const js = e.jets.map((j, i) => ({ j, i, q: ISO.toScreen(e.x + j.dx, e.y + j.dy) })).sort((a, b) => a.q.y - b.q.y);
    for (const { j, i, q } of js) {
      const dl = j.big ? 0 : 0.025 * (i % 6), tt = t - dl; if (tt <= 0) continue;
      const H = (j.big ? 360 : 170 + 110 * inkRnd(i + sd)) * sc, W0 = (j.big ? 40 : 15 + 9 * inkRnd(i + sd + 1)) * sc;
      const up = inkEase(Math.min(1, tt / 0.16)), fall = Math.min(1, Math.max(0, (tt - 0.32) / 0.6));
      const lean = (inkRnd(i + sd + 2) - 0.5) * 0.4;
      if (fall < 1) {                               // 먹 기둥: 붓으로 위로 그은 듯 — 아래 굵고 끝은 뾰족, 올라간 뒤 위부터 부서지며 가라앉음
        const top = H * up * (1 - 0.8 * fall), bot = top * fall * 0.9, N = 18;
        for (const [wm, a] of [[1.9, 0.16], [1, 0.82]]) {   // 번짐 + 심
          ctx.fillStyle = ink(a * (1 - fall)); ctx.beginPath();
          for (let m = 0; m <= N; m++) { const v = m / N, h = bot + (top - bot) * v, w = W0 * wm * Math.pow(1 - v, 0.7) * (0.8 + 0.35 * inkRnd(m + i * 9 + sd)); ctx.lineTo(q.x + lean * h - w, q.y - h); }
          for (let m = N; m >= 0; m--) { const v = m / N, h = bot + (top - bot) * v, w = W0 * wm * Math.pow(1 - v, 0.7) * (0.8 + 0.35 * inkRnd(m + i * 5 + sd + 3)); ctx.lineTo(q.x + lean * h + w, q.y - h); }
          ctx.fill();
        }
        ctx.fillStyle = ink(0.45 * (1 - fall)); ctx.beginPath(); ctx.ellipse(q.x, q.y, W0 * 1.8, W0 * 0.6, 0, 0, 7); ctx.fill();   // 바닥 고임
      }
      // 먹방울: 기둥 끝에서 튀어 오른 뒤 떨어짐
      const nd = j.big ? 18 : 6;
      for (let d = 0; d < nd; d++) {
        const r1 = inkRnd(i * 13 + d + sd), r2 = inkRnd(i * 7 + d * 3 + sd), ang = r1 * 6.283, t0 = 0.1 + 0.08 * r2, tm = tt - t0; if (tm <= 0) continue;
        const h0 = H * (0.55 + 0.45 * r1), vh = (120 + 260 * r2) * sc, vx = Math.cos(ang) * (60 + 140 * r2) * sc, vy = Math.sin(ang) * (25 + 50 * r1) * sc;
        const hz = h0 + vh * tm - 1500 * sc * tm * tm; if (hz < 0) continue;
        const sz = (3 + 5 * inkRnd(d + i + sd + 9)) * sc * (j.big ? 1.3 : 1), vz = vh - 3000 * sc * tm;
        ctx.fillStyle = ink(0.9); ctx.beginPath(); ctx.ellipse(q.x + lean * h0 + vx * tm, q.y + vy * tm - hz, sz * 0.8, sz * (1 + Math.min(1.5, Math.abs(vz) / (500 * sc))), 0, 0, 7); ctx.fill();
      }
    }
    if (t < 0.2) { const q = ISO.toScreen(e.x, e.y), k2 = t / 0.2; ctx.fillStyle = `rgba(255,255,255,${0.3 * (1 - k2)})`; ctx.beginPath(); ctx.ellipse(q.x, q.y, R * (0.5 + 0.6 * k2), R * 0.5 * (0.5 + 0.6 * k2), 0, 0, 7); ctx.fill(); }   // 터지는 순간 흰 번쩍
    return true;
  }
  return false;
}

// ---------------- 우클릭 묵향: 몸에서 먹 안개가 계속 뿜어져 나옴 (주인공을 따라감) ----------------
// 판정은 지금 쥐 자리 기준 반경 r. 그림은 뿜어진 먹 연기(G.inkPuffs)가 그 자리에 남아 퍼지며 흩어짐
// → 서 있으면 몸 둘레에 고이고, 움직이면 뒤로 꼬리처럼 남음
function castMukhyang(p, s) {
  p.mukT = s.dur; p.mukR = s.r; p.mukEmit = 0;
  for (let i = 0; i < 24; i++) emitInkPuff(p, true);    // 처음엔 한 번에 확 퍼짐
  addText(p, '묵향', '#d8d0c0', true, -44);
  SFX.play('skill');
}
function inInkFog(e) {
  const p = G.player;
  return !!(p && p.mukT > 0 && !p.dead && e && e.team === 'enemy' && dist(p, e) <= (p.mukR || 2.5) + (e.size || 1) * 0.2);
}
function emitInkPuff(p, burst) {
  const a = rand(0, Math.PI * 2), R = p.mukR || 2.5, go = (burst ? rand(0.55, 0.95) : rand(0.2, 0.75)) * R;
  (G.inkPuffs = G.inkPuffs || []).push({
    x: p.x + Math.cos(a) * rand(0, 0.3), y: p.y + Math.sin(a) * rand(0, 0.3),
    vx: Math.cos(a) * go, vy: Math.sin(a) * go, t0: G.time, life: burst ? rand(1.2, 1.7) : rand(1.0, 1.5),
    r0: rand(0.35, 0.55), r1: rand(0.75, 1.15) * R / 2.5, seed: Math.random() * 10, rise: rand(6, 16),
  });
}
function updateMukhyang(p, dt) {
  p.mukT -= dt;
  if (p.mukT <= 0) { p.mukT = 0; return; }
  p.mukEmit -= dt;
  while (p.mukEmit <= 0) { emitInkPuff(p, false); p.mukEmit += 0.035; }
}
// 그리기: under = 바닥에 깔린 먹 연기(캐릭터 아래) / over = 몸에서 피어오르는 가는 연기 줄기(캐릭터 위)
function drawInkFog(ctx, layer) {
  const P = G.inkPuffs; if (!P || !P.length) return;
  const cp = inkCellPx();
  if (layer === 'under') G.inkPuffs = P.filter(q => G.time - q.t0 < q.life);
  ctx.save();
  for (const q of G.inkPuffs) {
    const age = (G.time - q.t0) / q.life; if (age >= 1) continue;
    const ease = 1 - Math.pow(1 - age, 2), dd = ease;   // vx·vy = 퍼져 나갈 거리
    const x = q.x + q.vx * dd, y = q.y + q.vy * dd, s = ISO.toScreen(x, y);
    const fade = age < 0.15 ? age / 0.15 : Math.pow(1 - (age - 0.15) / 0.85, 1.4);
    const r = (q.r0 + (q.r1 - q.r0) * ease) * cp;
    if (layer === 'under' || layer === 'over') {
      const A = layer === 'under' ? 1 : 0.22;            // over: 캐릭터 위를 덮는 옅은 막
      ctx.save(); ctx.translate(s.x, s.y - (layer === 'over' ? 10 + 18 * ease : 0)); ctx.scale(1, layer === 'over' ? 0.75 : 0.55);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(6,4,8,${0.95 * fade * A})`);
      g.addColorStop(0.55, `rgba(12,9,15,${0.7 * fade * A})`);
      g.addColorStop(1, 'rgba(26,22,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (layer === 'over' && q.seed % 1 < 0.45) {
      // 일부만 위로 피어오르는 향 줄기
      const h = q.rise + 26 * ease, sw = Math.sin(q.seed * 3 + age * 5) * 6;
      ctx.strokeStyle = `rgba(10,8,12,${0.85 * fade})`; ctx.lineWidth = 4 * (1 - age) + 1.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 8);
      ctx.bezierCurveTo(s.x + sw, s.y - 8 - h * 0.35, s.x - sw, s.y - 8 - h * 0.7, s.x + sw * 0.6, s.y - 8 - h);
      ctx.stroke();
    }
  }
  // 판정 범위: 쥐 발밑에 아주 옅은 붓 고리 (서 있든 움직이든 쥐를 따라감)
  const p = G.player;
  if (layer === 'under' && p && p.mukT > 0) {
    const s = ISO.toScreen(p.x, p.y), R = p.mukR * cp, a = Math.min(1, p.mukT / 0.5) * 0.6;
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.5);
    ctx.strokeStyle = `rgba(20,18,24,${a})`; ctx.lineWidth = 3; ctx.setLineDash([14, 9]); ctx.lineDashOffset = -G.time * 12;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
