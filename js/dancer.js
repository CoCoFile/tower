// ============================================================
// dancer.js — 뱀 무희: 부채 바람(평타) · 돌풍(Q) · 꽃잎 춤(E) · 미끄러지기(Space) · 탈피(우클릭)
// ============================================================
function hasMolt(p) { return !!(p && p.cls && CLASSES[p.cls].molt); }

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
  addText(p, '탈피', '#bff5e8', false, -40);
  spawnParticles(shed.x, shed.y, { n: 10, color: ['#f2ead8', '#d8ccb0', '#bff5e8'], speed: 1.5, up: 1.5, life: 0.5 });
  return true;
}

function updateDancer(p, dt) {
  if (p.moltCd > 0) p.moltCd -= dt;
  if (p.decoyT > 0) { p.decoyT -= dt; if (p.decoyT <= 0) p.decoy = null; }
  if (G.sheds && G.sheds.length) {
    for (const s of G.sheds) {
      s.t -= dt;
      if (s.t <= 0 && !s.burst) {                      // 미끼가 끝나면 허물이 꽃잎으로 터짐
        s.burst = true;
        const M = CLASSES[p.cls] && CLASSES[p.cls].molt;
        if (M) for (const e of G.enemies) if (!e.dead && dist(e, s) <= M.burstR) applyHit(p, e, M.burstMult);
        addEffect({ type: 'ring', x: s.x, y: s.y, max: 0.4, color: 'rgba(255,170,190,0.8)', r: M ? M.burstR : 1.5 });
        spawnParticles(s.x, s.y, { n: 18, color: ['#ff9eb5', '#ffd0dc', '#f2ead8'], speed: 2.4, up: 2.5, life: 0.7 });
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
      let any = false;
      // 장신구 적중 효과(화상·점화·연쇄 등)는 적마다 1초에 한 번만 — 0.25초마다 다 붙으면 점화 폭발이 끝없이 이어짐 (2026-12-10 사용자)
      for (const e of G.enemies) if (!e.dead && !e.submerged && dist(e, w) <= sk.aoe + 0.3 * (e.data.size || 1)) {
        const proc = G.time >= (e.petalProc || 0);
        if (proc) e.petalProc = G.time + sk.procGap;
        applyHit(p, e, sk.mult * (p.petalM || 1), proc ? {} : { fx: true });
        any = true;
      }
      if (any) SFX.play('swing', 0.4);
    }
    if (Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2, r = sk.aoe * (0.3 + Math.random() * 0.7);
      spawnParticles(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, { n: 1, color: ['#ff9eb5', '#ffd0dc', '#fff'], speed: 0.8, up: 1.6, z: 0.5, grav: 0.6, life: 0.5, size: 3 });
    }
    if (p.petalT <= 0) { p.petalT = 0; p.petalW = null; if (p.anim && p.anim.key === 'dance') p.anim = null; }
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
    for (let i = 0; i < 26; i++) {
      const a = ang + (Math.random() - 0.5) * 2 * half, r = Math.random() * sk.len;
      spawnParticles(p.x + Math.cos(a) * r * 0.3, p.y + Math.sin(a) * r * 0.3, { n: 1, color: ['#e8fff8', '#bff5e8', '#ff9eb5'], speed: 0.1, up: 1, z: 0.6, grav: 0.5, life: 0.6, size: 3, toward: { x: gx, y: gy } });
    }
    SFX.play('swing'); G.shake = Math.max(G.shake || 0, 0.1);
    return;
  }
  if (sk.id === 'petal') {                             // 꽃잎 춤
    p.petalT = sk.dur; p.petalTick = 0; p.petalM = M / sk.mult; p.petalW = { x: p.x, y: p.y, tgt: null };
    p.anim = { key: 'dance', t0: G.time, dur: sk.dur, loop: true };
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: 'rgba(255,170,190,0.8)', r: 1.2 });
  }
}

// ---------- 그리기 ----------
function drawSheds(ctx) {
  const im = SPRITES.snake_shed;
  for (const s of G.sheds || []) {
    if (s.burst) continue;
    const q = ISO.toScreen(s.x, s.y), a = Math.min(1, s.t / 0.3);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (im) { const w = 58, h = im.height * w / im.width; ctx.drawImage(im, q.x - w / 2, q.y - h + 6, w, h); }
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 6);                     // 미끼: 적이 노리는 표시
    ctx.strokeStyle = `rgba(255,170,190,${0.4 + 0.4 * pulse})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, 26 + pulse * 3, 11 + pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
function drawPetalAura(ctx, p) {
  if (!(p.petalT > 0) || !p.petalW) return;
  const sk = SKILLS.petal, t = G.time, fade = Math.min(1, p.petalT / 0.3), w = p.petalW;
  const q = ISO.toScreen(w.x, w.y);
  ctx.save(); ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(191,245,232,0.5)'; ctx.lineWidth = 2;          // 바닥 바람 고리
  for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(q.x, q.y, sk.aoe * 32 * (0.7 + 0.3 * k), sk.aoe * 16 * (0.7 + 0.3 * k), 0, t * 4 + k, t * 4 + k + 4.2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(232,255,248,0.35)'; ctx.lineWidth = 3;         // 위로 감겨 오르는 회오리 결
  for (let k = 0; k < 4; k++) { const h = 14 + k * 16, rr = (0.45 + k * 0.17) * sk.aoe; ctx.beginPath(); ctx.ellipse(q.x, q.y - h, rr * 26, rr * 9, 0, t * 6 + k * 1.3, t * 6 + k * 1.3 + 3.6); ctx.stroke(); }
  for (let i = 0; i < 22; i++) {                       // 회오리를 도는 꽃잎
    const a = t * 5 + i / 22 * Math.PI * 2, f = ((i * 37) % 10) / 10, r = sk.aoe * (0.35 + 0.6 * f);
    const s2 = ISO.toScreen(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r), h = 10 + 56 * ((i * 53 % 17) / 17) + 6 * Math.sin(t * 3 + i);
    ctx.save(); ctx.translate(s2.x, s2.y - h); ctx.rotate(a * 2 + i);
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ff9eb5' : '#ffc6d4';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
// 부채 바람 칼날 (평타 투사체)
function drawWindBlade(ctx, pr) {
  ctx.shadowColor = '#bff5e8'; ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(232,255,248,0.95)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-4, 0, 9, -1.2, 1.2); ctx.stroke();
  ctx.strokeStyle = 'rgba(127,224,200,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-9, 0, 9, -1.0, 1.0); ctx.stroke();
  ctx.fillStyle = '#ff9eb5'; ctx.beginPath(); ctx.ellipse(-14, Math.sin(G.time * 20) * 3, 3, 1.5, 0.5, 0, Math.PI * 2); ctx.fill();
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
    for (let i = 0; i < 18; i++) {
      const a = e.ang + (rnd(i) - 0.5) * 2 * HALF, r = 1 + rnd(i + 9) * e.len + k2 * 1.5, q = W(r, a);
      ctx.fillStyle = i % 2 ? `rgba(255,190,210,${1 - k2})` : `rgba(200,255,230,${1 - k2})`;
      ctx.save(); ctx.translate(q.x, q.y - 18 - k2 * 20 * rnd(i + 3)); ctx.rotate(k2 * 6 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
}
