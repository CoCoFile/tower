// ============================================================
// dancer.js — 뱀 무희: 부채 바람(평타) · 돌풍(Q) · 꽃잎 춤(E) · 미끄러지기(Space) · 탈피(우클릭)
//  2026-12-16 꽃 느낌으로 화려하게: 전용 벚꽃잎 입자(G.petals) + 피어나는 꽃(drawFlower)
//   평타 = 꽃잎을 흘리며 나는 바람 칼날 → 맞으면 꽃이 톡 피고 흩어짐
//   돌풍 = 꽃 부채(살대 끝에 꽃) + 꽃잎이 몰아 모으는 곳으로 휘감겨 들어가 큰 꽃이 핌
//   꽃잎 춤 = 바닥 꽃 문양 + 꽃잎 회오리, 벨 때마다 꽃잎 X자 베기
//   탈피 = 허물이 분홍빛으로 달아오르다 큰 꽃으로 터짐(꽃잎 분수 + 허물 조각)
// ============================================================
function hasMolt(p) { return !!(p && p.cls && CLASSES[p.cls].molt); }

// ---------- 꽃잎 입자 (벚꽃잎 모양, 팔랑이며 내려앉음) ----------
const PETAL_COL = ['#ff8fb1', '#ffb3c8', '#ffd6e2', '#fff4f7', '#ff9eb5', '#ffc6d4'];
const petalRnd = i => { const v = Math.sin(i * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const petalEase = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
// o: x,y,z, vx,vy,vz, life, size, grav, drag, col, toward{x,y}, pullA, shape('petal'|'shard')
function spawnPetal(o) {
  const P = G.petals || (G.petals = []);
  P.push({
    x: o.x, y: o.y, z: o.z ?? 0.6, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz ?? 0.5,
    t: 0, max: (o.life || 0.8) * rand(0.8, 1.2), size: (o.size || 3) * rand(0.8, 1.2),
    grav: o.grav ?? 1.2, drag: o.drag ?? 1.2, col: o.col || PETAL_COL[(Math.random() * PETAL_COL.length) | 0],
    rot: Math.random() * 6.283, vr: rand(-8, 8), tum: Math.random() * 6.283, vt: rand(4, 10), ph: Math.random() * 6.283,
    toward: o.toward || null, pullA: o.pullA || 0, shape: o.shape || 'petal',
  });
}
// 한 점에서 사방으로 터지는 꽃잎
function spawnPetals(x, y, o) {
  for (let i = 0; i < (o.n || 8); i++) {
    const a = o.ang !== undefined ? o.ang + (Math.random() - 0.5) * (o.spread ?? 6.283) : Math.random() * 6.283, sp = (o.speed ?? 2) * rand(0.35, 1);
    const r = (o.r || 0) * Math.sqrt(Math.random());
    spawnPetal(Object.assign({}, o, { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (o.up ?? 1.5) * rand(0.4, 1.2), col: o.color ? o.color[i % o.color.length] : undefined }));
  }
}
function updatePetals(dt) {
  const P = G.petals; if (!P || !P.length) return;
  for (const q of P) {
    q.t += dt;
    if (q.toward) { const d = norm(q.toward.x - q.x, q.toward.y - q.y); if (d.l > 0.15) { q.vx += (d.x * q.pullA - d.y * q.pullA * 0.35) * dt; q.vy += (d.y * q.pullA + d.x * q.pullA * 0.35) * dt; } }   // 살짝 돌며 빨려 듦
    const dr = Math.exp(-q.drag * dt); q.vx *= dr; q.vy *= dr;
    q.x += q.vx * dt + Math.sin(q.t * 5 + q.ph) * 0.35 * dt; q.y += q.vy * dt + Math.cos(q.t * 4 + q.ph) * 0.35 * dt;   // 팔랑임
    q.vz -= q.grav * dt; q.vz *= Math.exp(-q.drag * 0.6 * dt); q.z += q.vz * dt;
    if (q.z < 0) { q.z = 0; q.vz = 0; q.vx *= 0.4; q.vy *= 0.4; q.vr *= 0.4; q.vt *= 0.2; }
    q.rot += q.vr * dt; q.tum += q.vt * dt;
  }
  G.petals = P.filter(q => q.t < q.max);
  if (G.petals.length > 520) G.petals.splice(0, G.petals.length - 520);
}

// 탈피: 허물을 미끼로 두고 뒤로 미끄러짐. 적은 몇 초 동안 허물 쪽을 노림, 미끼가 끝나면 허물이 꽃잎으로 터짐
function useMolt(p, dx, dy) {
  const M = hasMolt(p) && CLASSES[p.cls].molt;
  if (!M || (p.moltCd || 0) > 0 || p.stunT > 0 || p.dodgeT > 0 || p.castT > 0) return false;
  let d = norm(dx || 0, dy || 0);
  if (!d.l) {                                          // 방향이 없으면 가장 가까운 적 반대쪽
    const e = nearestEnemy(p, 8);
    d = e ? norm(p.x - e.x, p.y - e.y) : { x: -p.face, y: p.face, l: 1 };
    if (!d.l) d = { x: -p.face, y: p.face };
  }
  const shed = { x: p.x, y: p.y, t: M.decoy, max: M.decoy, face: p.face };
  G.sheds = (G.sheds || []).concat(shed);
  p.decoy = shed; p.decoyT = M.decoy;
  for (const e of G.enemies) { e.guess = null; if (e.windupT > 0 && !e.data.boss) e.aim = { x: shed.x, y: shed.y }; }   // 하던 공격도 허물 쪽으로
  p.moltCd = M.cd;
  p.dodgeDir = d; p.dodgeDur = M.dur; p.dodgeSpeed = M.dist / M.dur; p.dodgeT = M.dur; p.dodgeType = 'molt';
  p.invulnT = Math.max(p.invulnT, M.iframe); p.rootT = 0;
  p.blocking = false; p.atkAnimT = 0; p.swingT = 0; p.moveTarget = null;
  p.face = faceFrom(-d.x, -d.y);                       // 허물 쪽을 바라보며 빠짐
  p.anim = { key: 'molt', t0: G.time, dur: 0.55 };
  SFX.play('roll');
  addText(p, '탈피', '#ffc6d4', false, -40);
  spawnParticles(shed.x, shed.y, { n: 8, color: ['#f2ead8', '#d8ccb0'], speed: 1.5, up: 1.5, life: 0.5 });
  spawnPetals(shed.x, shed.y, { n: 14, speed: 2.4, up: 1.2, z: 0.3, life: 0.9, size: 3, drag: 2 });   // 벗는 순간 꽃잎 고리
  addEffect({ type: 'ring', x: shed.x, y: shed.y, max: 0.35, color: 'rgba(255,190,210,0.7)', r: 0.9 });
  return true;
}

function updateDancer(p, dt) {
  if (p.moltCd > 0) p.moltCd -= dt;
  if (p.decoyT > 0) { p.decoyT -= dt; if (p.decoyT <= 0) p.decoy = null; }
  updatePetals(dt);
  // 평타 바람 칼날: 날아가며 꽃잎을 흘림
  for (const pr of G.projectiles) if (pr.kind === 'wind' && pr.src === p) {
    pr.ptT = (pr.ptT || 0) - dt;
    while (pr.ptT <= 0) { pr.ptT += 0.03; spawnPetal({ x: pr.x + rand(-0.1, 0.1), y: pr.y + rand(-0.1, 0.1), z: 0.8 + rand(-0.15, 0.15), vx: -pr.vx * 0.08 + rand(-0.4, 0.4), vy: -pr.vy * 0.08 + rand(-0.4, 0.4), vz: rand(-0.2, 0.4), life: 0.5, size: 2.4, grav: 0.8, drag: 2 }); }
  }
  if (G.sheds && G.sheds.length) {
    for (const s of G.sheds) {
      s.t -= dt;
      if (s.t > 0 && s.t < 0.6) {                      // 터지기 직전: 허물 틈으로 꽃잎이 새어 나옴
        s.leak = (s.leak || 0) - dt;
        while (s.leak <= 0) { s.leak += 0.025; spawnPetal({ x: s.x + rand(-0.25, 0.25), y: s.y + rand(-0.25, 0.25), z: rand(0.2, 1.2), vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.6), vz: rand(0.8, 1.8), life: 0.7, size: 2.6, grav: 0.6 }); }
      }
      if (s.t <= 0 && !s.burst) {                      // 미끼가 끝나면 허물이 큰 꽃으로 터짐
        s.burst = true;
        const M = CLASSES[p.cls] && CLASSES[p.cls].molt, R = M ? M.burstR : 1.5;
        let any = false;
        if (M) for (const e of G.enemies) if (!e.dead && dist(e, s) <= M.burstR) { applyHit(p, e, M.burstMult); any = true; }
        addEffect({ type: 'bloom', x: s.x, y: s.y, max: 1.2, R, rot: Math.random() * 6.283, ground: true, big: true });
        addEffect({ type: 'bloomtop', x: s.x, y: s.y, max: 0.6, R });
        spawnPetals(s.x, s.y, { n: 46, speed: 3.6, up: 4, z: 0.4, life: 1.4, size: 3.4, grav: 2.2, drag: 1.4 });   // 꽃잎 분수
        spawnPetals(s.x, s.y, { n: 9, speed: 2.6, up: 3, z: 0.5, life: 0.9, size: 4, grav: 6, drag: 0.8, shape: 'shard', color: ['#f2ead8', '#e4d8bc', '#fffaf0'] });   // 허물 조각
        SFX.play('boom', 0.45); G.shake = Math.max(G.shake || 0, 0.14); if (any) hitStop(0.04);
      }
    }
    G.sheds = G.sheds.filter(s => s.t > -0.4);
  }
  if (p.petalT > 0) {                                  // 꽃잎 춤: 무희는 제자리에서 춤, 꽃잎 바람이 따로 적을 쫓아가며 벰
    const sk = SKILLS.petal, w = p.petalW || (p.petalW = { x: p.x, y: p.y });
    p.petalT -= dt; p.petalTick -= dt;
    // 쫓을 적: 고정 타겟 → 지금 대상 → 바람에서 가장 가까운 적 (무희에게서 chaseR 안)
    const ok = e => e && !e.dead && !e.submerged && !e.hidden && dist(e, p) <= sk.chaseR;
    let t = w.tgt;
    if (!ok(t)) { t = (typeof lockOf === 'function' && lockOf(p)) || p.target; if (!ok(t)) { t = null; let bd = 1e9; for (const e of G.enemies) if (ok(e) && !e.data.totem) { const d = dist(e, w); if (d < bd) { bd = d; t = e; } } } w.tgt = t; }
    const gx = t ? t.x : p.x, gy = t ? t.y : p.y, n = norm(gx - w.x, gy - w.y);
    const step = Math.min(n.l, sk.chaseSpd * dt);
    if (n.l > (t ? 0.15 : 0.8)) { w.x += n.x * step; w.y += n.y * step; }
    if (p.petalTick <= 0) {
      p.petalTick += sk.tick;
      let any = 0;
      // 0.5초마다 (2026-12-10 사용자: 1초 → 0.5초 텀)
      for (const e of G.enemies) if (!e.dead && !e.submerged && dist(e, w) <= sk.aoe + 0.3 * (e.data.size || 1)) {
        applyHit(p, e, sk.mult * (p.petalM || 1));
        if (any++ < 6) addEffect({ type: 'petalcut', x: e.x, y: e.y, max: 0.38, rot: rand(-0.5, 0.5), h: 20 + 10 * (e.data.size || 1) });   // 꽃잎 X자 베기
      }
      if (any) SFX.play('swing', 0.4);
      w.pulse = G.time;                                 // 벨 때 회오리가 한 번 부풂
    }
    w.emit = (w.emit || 0) - dt;
    while (w.emit <= 0) {                               // 회오리에서 흩날리는 꽃잎
      w.emit += 0.022;
      const a = Math.random() * 6.283, r = sk.aoe * rand(0.3, 1);
      spawnPetal({ x: w.x + Math.cos(a) * r, y: w.y + Math.sin(a) * r, z: rand(0.3, 2), vx: -Math.sin(a) * 2.2, vy: Math.cos(a) * 2.2, vz: rand(0.2, 1), life: 0.7, size: 2.8, grav: 0.9, drag: 1.6 });
    }
    if (p.petalT <= 0) {
      spawnPetals(w.x, w.y, { n: 34, r: sk.aoe * 0.6, speed: 3.4, up: 2.2, z: 0.8, life: 1.1, size: 3.2, grav: 1.4 });   // 끝: 회오리가 풀리며 흩어짐
      p.petalT = 0; p.petalW = null; if (p.anim && p.anim.key === 'dance') p.anim = null;
    }
    else if (!(p.dodgeT > 0) && (!p.anim || G.time - p.anim.t0 >= p.anim.dur)) p.anim = { key: 'dance', t0: G.time, dur: p.petalT, loop: true };   // 회피·탈피 뒤 다시 춤
  }
}

// 스킬: player.js tryCastSkill에서 부름
function dancerCast(p, sk, t, M, aim) {
  if (sk.id === 'gust') {                              // 돌풍: 앞쪽 부채꼴 바람 + 한곳으로 몰아 모음
    p.anim = { key: 'attack2', t0: G.time, dur: 0.6 }; p.skillLockT = Math.max(p.skillLockT, 0.35);
    const ang = Math.atan2(aim.y, aim.x), half = sk.arc / 2 * Math.PI / 180;
    const gx = p.x + aim.x * sk.gather, gy = p.y + aim.y * sk.gather;
    for (const e of G.enemies) {
      if (e.dead || e.submerged) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > sk.len + 0.4 * (e.data.size || 1)) continue;
      let da = Math.abs(Math.atan2(dy, dx) - ang); if (da > Math.PI) da = Math.PI * 2 - da;
      if (d > 0.6 && da > half) continue;
      applyHit(p, e, M);
      if (e.dead || e.data.fixed || e.data.totem || e.data.kingAI) continue;
      const n = norm(gx - e.x, gy - e.y), pull = Math.min(n.l, sk.pull * (e.data.boss ? 0.4 : 1));   // 바람이 한곳으로 휩쓸어 모음
      if (pull > 0.05) { e.kbT = 0.22; e.kbVx = n.x * pull / 0.22; e.kbVy = n.y * pull / 0.22; if (!e.data.boss) e.windupT = 0; }
    }
    addEffect({ type: 'gust', x: p.x, y: p.y, ang, len: sk.len, arc: sk.arc, max: 0.9 });
    addEffect({ type: 'gustbloom', x: gx, y: gy, max: 1.5, delay: 0.16, rot: Math.random() * 6.283, R: 1.25, ground: true });   // 모이는 곳에 큰 꽃
    addEffect({ type: 'gustswirl', x: gx, y: gy, max: 0.75, rot: ang });
    for (let i = 0; i < 44; i++) {                      // 부채 따라 쏟아진 꽃잎이 모이는 곳으로 휘감겨 듦
      const a = ang + (Math.random() - 0.5) * 2 * half, sp = rand(4, 8);
      spawnPetal({ x: p.x + Math.cos(a) * 0.5, y: p.y + Math.sin(a) * 0.5, z: rand(0.4, 1.4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rand(0, 1), life: rand(0.9, 1.4), size: 3.2, grav: 0.4, drag: 1.7, toward: { x: gx, y: gy }, pullA: 11 });
    }
    for (let i = 0; i < 16; i++) {
      const a = ang + (Math.random() - 0.5) * 2 * half, r = Math.random() * sk.len;
      spawnParticles(p.x + Math.cos(a) * r * 0.3, p.y + Math.sin(a) * r * 0.3, { n: 1, color: ['#e8fff8', '#bff5e8'], speed: 0.1, up: 1, z: 0.6, grav: 0.5, life: 0.6, size: 2, toward: { x: gx, y: gy } });
    }
    SFX.play('swing'); G.shake = Math.max(G.shake || 0, 0.12);
    return;
  }
  if (sk.id === 'petal') {                             // 꽃잎 춤
    p.petalT = sk.dur; p.petalTick = sk.first || 0; p.petalM = M / sk.mult; p.petalW = { x: p.x, y: p.y, tgt: null };
    p.anim = { key: 'dance', t0: G.time, dur: sk.dur, loop: true };
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: 'rgba(255,170,190,0.8)', r: 1.2 });
    addEffect({ type: 'bloom', x: p.x, y: p.y, max: 0.9, R: 1.1, rot: Math.random() * 6.283, ground: true });
    spawnPetals(p.x, p.y, { n: 20, speed: 2.6, up: 2.4, z: 0.5, life: 0.9, size: 3, grav: 1.5 });
  }
}

// 평타 바람 칼날이 맞았을 때 (combat.js projectileImpact)
function windBladeHit(pr) {
  const vs = { x: (pr.vx - pr.vy) * CFG.TILE_W / 2, y: (pr.vx + pr.vy) * CFG.TILE_H / 2 };
  addEffect({ type: 'petalhit', x: pr.x, y: pr.y, max: 0.45, ang: Math.atan2(vs.y, vs.x), rot: Math.random() * 6.283 });
  spawnPetals(pr.x, pr.y, { n: 8, speed: 2.4, up: 1.6, z: 0.8, life: 0.7, size: 3, grav: 1.6, drag: 1.6 });
}

// ---------- 그리기 ----------
// 벚꽃잎 하나 (밑동 0,0 → +x 쪽 끝, 끝이 살짝 파임)
function petalPath(ctx, L, W) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(L * 0.3, -W * 1.15, L * 0.85, -W * 1.05, L, -W * 0.38);
  ctx.lineTo(L * 0.86, 0); ctx.lineTo(L, W * 0.38);
  ctx.bezierCurveTo(L * 0.85, W * 1.05, L * 0.3, W * 1.15, 0, 0);
  ctx.closePath();
}
// 화면 위 한 장: tum = 뒤집히며 납작해짐(팔랑임)
function drawPetalAt(ctx, x, y, sz, rot, tum, col, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(tum)));
  ctx.translate(-sz, 0); ctx.fillStyle = col; petalPath(ctx, sz * 2, sz * 0.9); ctx.fill();
  ctx.fillStyle = 'rgba(255,90,140,0.35)'; ctx.beginPath(); ctx.ellipse(sz * 0.35, 0, sz * 0.4, sz * 0.25, 0, 0, 7); ctx.fill();   // 밑동 진한 분홍
  ctx.restore();
}
// 피어나는 꽃: open 0~1, flat = 세로 눌림(바닥에 깔리면 0.5)
function drawFlower(ctx, x, y, R, open, rot, a, flat, o = {}) {
  if (R < 1 || a <= 0.01) return;
  const n = o.n || 5, L = R * (0.3 + 0.7 * open);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(1, flat);
  const g = ctx.createRadialGradient(0, 0, R * 0.04, 0, 0, R);
  g.addColorStop(0, o.cIn || '#ff5f93'); g.addColorStop(0.45, o.cMid || '#ff9fbe'); g.addColorStop(1, o.cOut || '#fff0f5');
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.rotate(rot + i / n * 6.283); ctx.fillStyle = g; petalPath(ctx, L, L * (0.26 + 0.22 * open)); ctx.fill();
    if (o.edge) { ctx.strokeStyle = o.edge; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  }
  if (!o.noCenter) {                                    // 꽃술
    ctx.fillStyle = '#ffe08a';
    for (let i = 0; i < n * 2; i++) { const b = rot + i / (n * 2) * 6.283 + 0.3, r = L * 0.2; ctx.beginPath(); ctx.arc(Math.cos(b) * r, Math.sin(b) * r, Math.max(1, R * 0.035), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(0, 0, Math.max(1.5, R * 0.07), 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawPetals(ctx) {
  for (const q of G.petals || []) {
    const s = ISO.toScreen(q.x, q.y), k = q.t / q.max, a = Math.min(1, q.t / 0.05) * (k > 0.65 ? (1 - k) / 0.35 : 1), y = s.y - q.z * 32;
    if (q.shape === 'shard') {                          // 허물 조각
      ctx.save(); ctx.globalAlpha = a; ctx.translate(s.x, y); ctx.rotate(q.rot); ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(q.tum)));
      ctx.fillStyle = q.col; ctx.strokeStyle = 'rgba(150,130,100,0.7)'; ctx.lineWidth = 1;
      const z = q.size; ctx.beginPath(); ctx.moveTo(-z, -z * 0.6); ctx.lineTo(z * 0.9, -z * 0.8); ctx.lineTo(z * 1.1, z * 0.5); ctx.lineTo(-z * 0.6, z * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore(); continue;
    }
    drawPetalAt(ctx, s.x, y, q.size, q.rot, q.tum, q.col, a);
  }
}

// 바닥: 꽃잎 춤 꽃 문양 + 탈피 허물 (캐릭터 아래)
function drawDancerGround(ctx) {
  const p = G.player;
  if (p && p.petalT > 0 && p.petalW) {
    const sk = SKILLS.petal, w = p.petalW, q = ISO.toScreen(w.x, w.y), t = G.time, fade = Math.min(1, p.petalT / 0.3, (sk.dur - p.petalT) / 0.25 + 0.2);
    const R = sk.aoe * inkCellPx(), pu = w.pulse ? Math.max(0, 1 - (t - w.pulse) / 0.3) : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, R * 1.1);
    g.addColorStop(0, `rgba(255,140,180,${0.35 * fade})`); g.addColorStop(1, 'rgba(255,140,180,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y, R * 1.1, R * 0.55, 0, 0, 7); ctx.fill();
    ctx.restore();
    drawFlower(ctx, q.x, q.y, R * (1 + 0.08 * pu), 1, t * 1.1, 0.32 * fade, 0.5, { n: 8, cIn: '#ff4f8a', cMid: '#ff8fb1', cOut: 'rgba(255,230,240,0.6)', noCenter: true, edge: 'rgba(255,240,246,0.7)' });
    drawFlower(ctx, q.x, q.y, R * 0.62, 1, -t * 1.7, 0.4 * fade, 0.5, { n: 5, cIn: '#ff6f9c', cMid: '#ffb3c8', cOut: '#fff4f7' });
    ctx.save(); ctx.strokeStyle = `rgba(255,214,226,${0.55 * fade})`; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, R, R * 0.5, 0, 0, 7); ctx.stroke(); ctx.restore();
  }
  drawSheds(ctx);
}
function drawSheds(ctx) {
  const im = SPRITES.snake_shed;
  for (const s of G.sheds || []) {
    if (s.burst) continue;
    const q = ISO.toScreen(s.x, s.y), a = Math.min(1, s.t / 0.3 + 0.5), ch = s.t < 0.6 ? 1 - s.t / 0.6 : 0;   // ch: 터지기 직전 달아오름
    const jx = ch ? Math.sin(G.time * 70) * 2.5 * ch : 0;
    ctx.save(); ctx.globalAlpha = Math.min(1, a);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 6);
    if (im) {
      const w = 58, h = im.height * w / im.width;
      ctx.shadowColor = ch ? '#ff5f93' : '#ff9eb5'; ctx.shadowBlur = 8 + 6 * pulse + 18 * ch;   // 분홍빛 테두리
      ctx.drawImage(im, q.x - w / 2 + jx, q.y - h + 6, w, h); ctx.shadowBlur = 0;
      if (ch) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * ch; ctx.drawImage(im, q.x - w / 2 + jx, q.y - h + 6, w, h); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, a); }
    }
    if (ch) {                                           // 허물 틈으로 새는 빛줄기
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const b = -Math.PI / 2 + (petalRnd(i) - 0.5) * 2.6, len = (20 + 40 * petalRnd(i + 7)) * ch, cx = q.x + jx, cy = q.y - 26;
        const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(b) * len, cy + Math.sin(b) * len);
        g.addColorStop(0, `rgba(255,200,220,${0.9 * ch})`); g.addColorStop(1, 'rgba(255,150,190,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 3 + 3 * ch; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(b) * len, cy + Math.sin(b) * len); ctx.stroke();
      }
      ctx.restore();
    }
    drawFlower(ctx, q.x, q.y, 24 + pulse * 3 + 10 * ch, 1, G.time * 0.8, 0.25 + 0.25 * pulse + 0.3 * ch, 0.45, { n: 5, noCenter: true, cIn: 'rgba(255,120,160,0)', cMid: 'rgba(255,150,190,0.5)', cOut: '#ffd6e2' });   // 미끼: 적이 노리는 꽃 표시
    ctx.restore();
  }
}
// 위: 꽃잎 춤 회오리 + 꽃잎 입자 (render.js 맨 위 층)
function drawDancerTop(ctx) {
  const p = G.player;
  if (p && p.petalT > 0) drawPetalAura(ctx, p);
  drawPetals(ctx);
}
function drawPetalAura(ctx, p) {
  if (!(p.petalT > 0) || !p.petalW) return;
  const sk = SKILLS.petal, t = G.time, fade = Math.min(1, p.petalT / 0.3), w = p.petalW;
  const q = ISO.toScreen(w.x, w.y), pu = w.pulse ? Math.max(0, 1 - (t - w.pulse) / 0.3) : 0, sw = 1 + 0.15 * pu;
  ctx.save(); ctx.globalAlpha = fade;
  ctx.globalCompositeOperation = 'lighter';               // 회오리 속 분홍 빛기둥
  const g = ctx.createLinearGradient(0, q.y, 0, q.y - 90);
  g.addColorStop(0, 'rgba(255,150,190,0.32)'); g.addColorStop(1, 'rgba(255,150,190,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y - 40, sk.aoe * 18 * sw, 52, 0, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(191,245,232,0.55)'; ctx.lineWidth = 2;          // 바닥 바람 고리
  for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(q.x, q.y, sk.aoe * 32 * (0.7 + 0.3 * k) * sw, sk.aoe * 16 * (0.7 + 0.3 * k) * sw, 0, t * 4 + k, t * 4 + k + 4.2); ctx.stroke(); }
  for (let k = 0; k < 5; k++) {                         // 위로 감겨 오르는 회오리 결 (민트·분홍 번갈아)
    const h = 12 + k * 15, rr = (0.45 + k * 0.16) * sk.aoe * sw;
    ctx.strokeStyle = k % 2 ? 'rgba(255,200,220,0.5)' : 'rgba(232,255,248,0.45)'; ctx.lineWidth = 3 - k * 0.3;
    ctx.beginPath(); ctx.ellipse(q.x, q.y - h, rr * 26, rr * 9, 0, t * 6 + k * 1.3, t * 6 + k * 1.3 + 3.6); ctx.stroke();
  }
  for (let i = 0; i < 34; i++) {                        // 회오리를 도는 꽃잎 (뒤쪽은 옅게)
    const a = t * (4.5 + (i % 3) * 0.8) + i / 34 * Math.PI * 2, f = ((i * 37) % 10) / 10, r = sk.aoe * (0.3 + 0.65 * f) * sw;
    const s2 = ISO.toScreen(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r), h = 8 + 70 * ((i * 53 % 17) / 17) + 6 * Math.sin(t * 3 + i);
    const back = Math.sin(a + Math.PI / 4) < 0 ? 0.55 : 1;
    drawPetalAt(ctx, s2.x, s2.y - h, 3.2 + 1.4 * petalRnd(i), a * 2 + i, t * 7 + i, PETAL_COL[i % PETAL_COL.length], back);
  }
  // 춤추는 무희 허리 둘레를 도는 꽃잎 고리
  const ps = ISO.toScreen(p.x, p.y), ph = (SPRITE_H[p.kind] || 104) * 0.45;
  for (let i = 0; i < 8; i++) {
    const a = t * 3.2 + i / 8 * 6.283, x = ps.x + Math.cos(a) * 30, y = ps.y - ph + Math.sin(a) * 9;
    drawPetalAt(ctx, x, y, 3, a + 1.6, t * 5 + i, PETAL_COL[(i * 2) % PETAL_COL.length], Math.sin(a) < 0 ? 0.45 : 0.95);
  }
  ctx.restore();
}
// 부채 바람 칼날 (평타 투사체): 초승달 바람 + 그 둘레를 도는 꽃잎 (꽃잎 꼬리는 G.petals)
function drawWindBlade(ctx, pr) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {                         // 뒤로 흐르는 바람 결
    const yy = (i - 1) * 6, g = ctx.createLinearGradient(-34, 0, -6, 0);
    g.addColorStop(0, 'rgba(191,245,232,0)'); g.addColorStop(1, i === 1 ? 'rgba(255,190,210,0.7)' : 'rgba(191,245,232,0.6)');
    ctx.strokeStyle = g; ctx.lineWidth = i === 1 ? 3 : 1.6; ctx.beginPath(); ctx.moveTo(-34, yy * 1.4); ctx.quadraticCurveTo(-18, yy, -6, yy * 0.6); ctx.stroke();
  }
  const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);   // 은은한 빛무리
  gl.addColorStop(0, 'rgba(255,200,220,0.5)'); gl.addColorStop(1, 'rgba(255,200,220,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
  ctx.restore();
  // 초승달 날: 바깥 호와 안쪽 호 사이를 채움
  const cg = ctx.createLinearGradient(-10, 0, 10, 0);
  cg.addColorStop(0, '#9ff0dc'); cg.addColorStop(0.6, '#f4fffb'); cg.addColorStop(1, '#ffd6e2');
  ctx.shadowColor = '#ffb3c8'; ctx.shadowBlur = 12; ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(-3, 0, 13, -1.25, 1.25); ctx.arc(-9, 0, 11, 1.1, -1.1, true); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(-3, 0, 13, -1.2, 1.2); ctx.stroke();
  for (let i = 0; i < 3; i++) {                         // 날 둘레를 도는 꽃잎 셋
    const a = G.time * 14 + i * 2.09, x = -6 + Math.cos(a) * 9, y = Math.sin(a) * 9;
    drawPetalAt(ctx, x, y, 2.8, a + 1.6, G.time * 9 + i, i === 1 ? '#fff4f7' : '#ff9eb5', 1);
  }
}
// 돌풍 연출: 부채꼴로 퍼지는 바람 결
// 돌풍 = 부채 펼침 (2026-12-10 사용자가 시안 3 고름): 반투명 부채가 살대째 펼쳐짐 → 끝 테두리가 밀려 나가며 꽃잎이 흩날림
function drawGustFx(ctx, e, k, s) {
  const t = k * e.max, HALF = e.arc / 2 * Math.PI / 180, R = 0.6 + e.len, RIBS = 9;
  const ease = x => 1 - Math.pow(1 - x, 3), rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const W = (r, a) => ISO.toScreen(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
  const o = s, rpx = Math.hypot(W(R, e.ang).x - o.x, W(R, e.ang).y - o.y);
  // 부채 (0.25초에 펼쳐지고 0.45초부터 사라짐)
  const kk = Math.min(1, t / 0.25), fade = t > 0.45 ? Math.max(0, 1 - (t - 0.45) / 0.35) : 1;
  if (fade > 0) {
    ctx.save(); ctx.globalAlpha = fade;
    const span = 2 * HALF * ease(kk), a0 = e.ang - HALF;
    const g = ctx.createRadialGradient(o.x, o.y, 8, o.x, o.y, rpx);
    g.addColorStop(0, 'rgba(255,180,200,.05)'); g.addColorStop(0.7, 'rgba(160,240,220,.28)'); g.addColorStop(1, 'rgba(230,255,250,.5)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(o.x, o.y);
    for (let j = 0; j <= 24; j++) { const q = W(R, a0 + span * j / 24); ctx.lineTo(q.x, q.y); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(240,255,250,.75)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < RIBS; i++) {
      const a = a0 + 2 * HALF * i / (RIBS - 1); if (a > a0 + span + 1e-3) break;
      const q = W(R, a); ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,210,225,.95)'; ctx.lineWidth = 4; ctx.beginPath();
    for (let j = 0; j <= 24; j++) { const q = W(R, a0 + span * j / 24); j ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
    ctx.stroke(); ctx.restore();
    // 꽃 부채: 살대 끝마다 꽃이 피어남 (펼쳐진 살대부터)
    for (let i = 0; i < RIBS; i++) {
      const a = a0 + 2 * HALF * i / (RIBS - 1), ki = (span - 2 * HALF * i / (RIBS - 1)) / (2 * HALF) * 4 + Math.max(0, t - 0.25) * 4; if (ki <= 0) continue;
      const q = W(R, a), big = i % 2 ? 0.75 : 1;
      drawFlower(ctx, q.x, q.y - 4, 15 * big, petalEase(Math.min(1, ki)), e.ang + i * 1.3 + t * 2, fade, 0.7, { n: 5 });
    }
  }
  if (t < 0.18) {                                     // 펼치는 순간 손끝 섬광
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k3 = t / 0.18, rr = 18 + 40 * k3;
    const g2 = ctx.createRadialGradient(o.x, o.y - 30, 0, o.x, o.y - 30, rr);
    g2.addColorStop(0, `rgba(255,235,245,${0.8 * (1 - k3)})`); g2.addColorStop(1, 'rgba(255,170,200,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(o.x, o.y - 30, rr, 0, 7); ctx.fill(); ctx.restore();
  }
  // 밀려 나가는 끝 테두리 2겹 + 꽃잎
  if (t > 0.22 && t < 0.9) {
    const k2 = (t - 0.22) / 0.68;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let w = 0; w < 2; w++) {
      const r = R + k2 * 1.2 + w * 0.4, al = (1 - k2) * (w ? 0.4 : 0.8);
      ctx.strokeStyle = `rgba(230,255,250,${al})`; ctx.lineWidth = 3; ctx.beginPath();
      for (let j = 0; j <= 24; j++) { const q = W(r, e.ang - HALF * 1.05 + 2 * HALF * 1.05 * j / 24); j ? ctx.lineTo(q.x, q.y - 8) : ctx.moveTo(q.x, q.y - 8); }
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 28; i++) {
      const a = e.ang + (rnd(i) - 0.5) * 2 * HALF, r = 1 + rnd(i + 9) * e.len + k2 * 1.5, q = W(r, a);
      drawPetalAt(ctx, q.x, q.y - 18 - k2 * 24 * rnd(i + 3), 3 + 1.5 * rnd(i + 5), k2 * 6 + i, k2 * 9 + i, i % 3 ? PETAL_COL[i % PETAL_COL.length] : '#dffff4', 1 - k2);
    }
  }
}

// ---------- 이펙트 (render.js drawEffect에서 부름) ----------
function drawDancerFx(ctx, e, k, s) {
  const T = k * e.max;
  switch (e.type) {
    case 'gust': drawGustFx(ctx, e, k, s); return true;
    case 'gustbloom': {                                 // 돌풍이 몰아 모은 곳: 바닥에 큰 꽃이 핌 (바닥 층)
      const t = T - (e.delay || 0); if (t < 0) return true;
      if (!e.sp && t > 0.05) { e.sp = true; spawnPetals(e.x, e.y, { n: 26, r: 0.5, speed: 3, up: 2.6, z: 0.3, life: 1.1, size: 3.2, grav: 1.6 }); }
      const Rp = e.R * inkCellPx(), op = petalEase(t / 0.3), a = t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / 0.45);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, Rp * 1.3);
      g.addColorStop(0, `rgba(255,150,190,${0.55 * a})`); g.addColorStop(1, 'rgba(255,150,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, s.y, Rp * 1.3, Rp * 0.65, 0, 0, 7); ctx.fill(); ctx.restore();
      drawFlower(ctx, s.x, s.y, Rp * 1.12, op, e.rot + 0.63 - t * 0.3, 0.55 * a, 0.5, { n: 5, noCenter: true, cIn: '#ff8fb1', cMid: '#ffc6d4', cOut: '#fff8fa' });
      drawFlower(ctx, s.x, s.y, Rp * 0.85, op, e.rot + t * 0.5, 0.9 * a, 0.5, { n: 5, edge: 'rgba(255,255,255,0.6)' });
      if (t < 0.5) { const kr = t / 0.5; ctx.strokeStyle = `rgba(255,220,232,${1 - kr})`; ctx.lineWidth = 4 * (1 - kr) + 1; ctx.beginPath(); ctx.ellipse(s.x, s.y, Rp * (0.4 + 1.1 * petalEase(kr)), Rp * (0.2 + 0.55 * petalEase(kr)), 0, 0, 7); ctx.stroke(); }
      return true;
    }
    case 'gustswirl': {                                 // 꽃잎 소용돌이가 모이는 곳으로 감겨 듦 (위 층)
      const kA = k;
      ctx.save();
      for (let arm = 0; arm < 3; arm++) {               // 소용돌이 팔 (바람 결)
        ctx.strokeStyle = `rgba(220,255,245,${0.45 * (1 - kA)})`; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let j = 0; j <= 16; j++) {
          const u = j / 16, an = e.rot + T * 10 + arm * 2.094 + u * 2.6, r = (1.8 * (1 - kA) + 0.25) * (0.3 + 0.7 * u);
          const q = ISO.toScreen(e.x + Math.cos(an) * r, e.y + Math.sin(an) * r), y = q.y - 12 - 30 * u * (1 - kA);
          j ? ctx.lineTo(q.x, y) : ctx.moveTo(q.x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 30; i++) {
        const arm = i % 3, u = i / 30, an = e.rot + T * 10 + arm * 2.094 + u * 2.6, r = (1.8 * (1 - kA) + 0.25) * (0.3 + 0.7 * u);
        const q = ISO.toScreen(e.x + Math.cos(an) * r, e.y + Math.sin(an) * r);
        drawPetalAt(ctx, q.x, q.y - 14 - 40 * u * (1 - kA), 3.4, an * 2, T * 8 + i, PETAL_COL[i % PETAL_COL.length], 1 - kA * kA);
      }
      ctx.restore();
      return true;
    }
    case 'petalhit': {                                  // 평타 적중: 꽃이 톡 피었다가 꽃잎이 흩어짐
      const cx = s.x, cy = s.y - 26, op = petalEase(T / 0.1), a = T < 0.18 ? 1 : Math.max(0, 1 - (T - 0.18) / 0.27);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const kk = Math.min(1, T / 0.3);
      ctx.strokeStyle = `rgba(230,255,248,${0.9 * (1 - kk)})`; ctx.lineWidth = 3 * (1 - kk) + 1;   // 바람이 베고 지나간 초승달
      ctx.beginPath(); ctx.arc(cx, cy, 14 + 14 * kk, e.ang - 1.2, e.ang + 1.2); ctx.stroke();
      ctx.restore();
      drawFlower(ctx, cx, cy, 12 + 8 * op, op, e.rot + T * 4, a, 0.85, { n: 5 });
      if (T > 0.1) { const k2 = (T - 0.1) / 0.35;
        for (let i = 0; i < 5; i++) { const b = e.rot + i * 1.2566, d = 14 + 26 * petalEase(k2);
          drawPetalAt(ctx, cx + Math.cos(b) * d, cy + Math.sin(b) * d * 0.7 + 10 * k2 * k2, 3.4, b, k2 * 8 + i, PETAL_COL[i], 1 - k2); } }
      return true;
    }
    case 'petalcut': {                                  // 꽃잎 춤 타격: 분홍 X자 베기 + 작은 꽃
      const cx = s.x, cy = s.y - (e.h || 24), L = 24;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let j = 0; j < 2; j++) {
        const u = petalEase((T - j * 0.06) / 0.12); if (u <= 0) continue;
        const b = e.rot + (j ? 0.85 : -0.85), dx = Math.cos(b), dy = Math.sin(b) * 0.8, al = Math.max(0, 1 - (T - j * 0.06) / 0.3);
        const x0 = cx - dx * L, y0 = cy - dy * L, x1 = cx - dx * L + dx * 2 * L * u, y1 = cy - dy * L + dy * 2 * L * u, mx = (x0 + x1) / 2 - dy * 7, my = (y0 + y1) / 2 + dx * 7;
        ctx.strokeStyle = `rgba(255,120,170,${0.8 * al})`; ctx.lineWidth = 7 * al + 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        ctx.strokeStyle = `rgba(255,245,250,${al})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
      }
      ctx.restore();
      const op = petalEase((T - 0.1) / 0.1), a = T < 0.22 ? 1 : Math.max(0, 1 - (T - 0.22) / 0.16);
      if (T > 0.1) drawFlower(ctx, cx, cy, 11 * op, op, e.rot * 3 + T * 5, a, 0.85, { n: 5 });
      return true;
    }
    case 'bloom': {                                     // 큰 꽃이 바닥에서 피어남 (탈피 터짐·꽃잎 춤 시작, 바닥 층)
      const Rp = e.R * inkCellPx(), op = petalEase(T / 0.25), a = T < 0.6 ? 1 : Math.max(0, 1 - (T - 0.6) / (e.max - 0.6)), sc = e.big ? 1.15 : 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, Rp * 1.3);
      g.addColorStop(0, `rgba(255,160,200,${0.6 * a})`); g.addColorStop(1, 'rgba(255,160,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, s.y, Rp * 1.3, Rp * 0.65, 0, 0, 7); ctx.fill(); ctx.restore();
      drawFlower(ctx, s.x, s.y, Rp * 1.05 * sc, op, e.rot, 0.85 * a, 0.5, { n: 5, noCenter: true, cIn: '#ff7aa6', cMid: '#ffc0d2', cOut: '#fff6f9', edge: 'rgba(255,255,255,0.5)' });
      drawFlower(ctx, s.x, s.y, Rp * 0.68 * sc, petalEase((T - 0.06) / 0.25), e.rot + 0.63, a, 0.5, { n: 5, cIn: '#ff3f7f', cMid: '#ff8fb1', cOut: '#ffe3ec' });
      for (let w = 0; w < (e.big ? 2 : 1); w++) {       // 꽃잎 충격파
        const kr = (T - w * 0.12) / 0.45; if (kr <= 0 || kr >= 1) continue;
        const rr = Rp * (0.5 + 0.9 * petalEase(kr));
        ctx.strokeStyle = `rgba(255,214,226,${(1 - kr) * (w ? 0.5 : 0.9)})`; ctx.lineWidth = 4 * (1 - kr) + 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, rr, rr * 0.5, 0, 0, 7); ctx.stroke();
        if (!w) for (let i = 0; i < 12; i++) { const b = i / 12 * 6.283 + e.rot; drawPetalAt(ctx, s.x + Math.cos(b) * rr, s.y + Math.sin(b) * rr * 0.5, 4, Math.atan2(Math.sin(b) * 0.5, Math.cos(b)), 0, PETAL_COL[i % PETAL_COL.length], 1 - kr); }
      }
      return true;
    }
    case 'bloomtop': {                                  // 탈피 터짐 순간: 분홍 섬광 + 빛기둥 (위 층)
      const Rp = e.R * inkCellPx(), rr = Rp * (0.5 + 0.6 * k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(s.x, s.y - 24, 0, s.x, s.y - 24, rr);
      g.addColorStop(0, `rgba(255,240,246,${0.9 * (1 - k)})`); g.addColorStop(0.5, `rgba(255,150,190,${0.5 * (1 - k)})`); g.addColorStop(1, 'rgba(255,150,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 24, rr, 0, 7); ctx.fill();
      const pw = 26 * (1 - k), pg = ctx.createLinearGradient(0, s.y, 0, s.y - 150);
      pg.addColorStop(0, `rgba(255,200,220,${0.7 * (1 - k)})`); pg.addColorStop(1, 'rgba(255,200,220,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(s.x, s.y - 70, pw, 80, 0, 0, 7); ctx.fill();
      ctx.restore();
      return true;
    }
  }
  return false;
}
