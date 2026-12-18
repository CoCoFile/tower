// ============================================================
// eyepriest.js — 41층~ 원거리·지원 몹 "눈알 사제" (wolf_eyepriest, 2026-12-17)
//  얼굴에서 큰 눈이 솟은 늑대 사제. 뒤에 서서 눈알 포자를 뱉고, 주변 아군을 강화 → "먼저 파고들어 잡을지" 고민하게
//  패턴: 눈알 포자(느린 직선 투사체, 쳐 낼 수 있음, 맞으면 붉은 시야) · 버프 의식(아군 공속·이속·재생) · 거리 유지(아군 뒤 선호)
//  구조는 twin.js·tentacler.js와 같음: e.pact = 지금 기술, e.anim = 시트·구간(cultAnim). 수치는 config.js ENEMIES.wolf_eyepriest.eyepriest
//  시트 (다른 세션 도트화, 이름 spit→spore, ritual→buff): spore 7장 = 0~2 예고 · 3~4 뱉음 · 5~6 복귀 / buff 8장 = 0~1 들어 올림 · 2~5 유지 · 6~7 내림
//  떠다니는 눈알 3개는 base에서 오려 낸 assets/units/wolf_eyepriest/eyes.png (16×18 칸 3개)를 코드로 띄움
//  포자는 작은 적 유닛(wolf_eyespore, HP 1)이라 평타·스킬·무구 무엇에 맞아도 터짐. 처치 보상·처치 효과 없음 (combat.js onDeath)
// ============================================================
let EYE_IMG = null;
function eyeImg() { if (!EYE_IMG) { EYE_IMG = new Image(); EYE_IMG.src = vurl('assets/units/wolf_eyepriest/eyes.png'); } return EYE_IMG; }
function eyeAllies(e, r) { return G.enemies.filter(o => o !== e && !o.dead && !o.data.boss && !o.data.spore && !o.data.cocoon && !o.cultInv && dist(o, e) <= r); }
function eyeAtkMul(e) { return e.eyeBuffT > G.time ? 1 + ENEMIES.wolf_eyepriest.eyepriest.ritual.atkSpd : 1; }   // ai.js armsAtkMul에서 곱함
function eyeSpdMul(u) { return u.eyeBuffT > G.time ? 1 + ENEMIES.wolf_eyepriest.eyepriest.ritual.spd : 1; }    // player.js moveToward

function updateEyepriest(e, dt) {
  const K = e.data.eyepriest, p = G.player, T = G.time;
  if (!e.pcd) e.pcd = { spore: rand(0.8, 1.6), ritual: K.ritual.first };
  if (e.rootT > 0) e.rootT -= dt;
  if (e.pact) { eyeTick(e, dt); return; }
  if (p.dead) return;
  for (const k in e.pcd) e.pcd[k] -= dt * chillMul(e) * armsAtkMul(e);
  const d = dist(e, p);
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  if (e.pcd.ritual <= 0 && eyeAllies(e, K.ritual.r).length) return eyeStartRitual(e);
  // 이동: 약 5칸 유지, 3칸 안이면 ×0.8로 물러남 (막히면 제자리에서 포자). 아군이 있으면 아군 뒤쪽 자리를 선호
  let blocked = false;
  if (!(e.rootT > 0)) {
    if (d < K.flee) {
      const v = norm(e.x - p.x, e.y - p.y), ox = e.x, oy = e.y;
      moveToward(e, e.x + v.x, e.y + v.y, dt * K.fleeMul, 0); resolveObstacles(e, 0.4); clampToMap(e);
      blocked = Math.hypot(e.x - ox, e.y - oy) < e.spd * K.fleeMul * dt * 0.3;
      e.face = faceFrom(p.x - e.x, p.y - e.y);
    } else {
      const al = eyeAllies(e, 8).sort((a, b) => dist(a, p) - dist(b, p))[0];
      let tx, ty;
      if (al) { const v = norm(al.x - p.x, al.y - p.y); tx = al.x + v.x * K.behind; ty = al.y + v.y * K.behind; }   // 아군 뒤 (플레이어 - 아군 - 나)
      else { const v = norm(e.x - p.x, e.y - p.y); tx = p.x + v.x * K.keep; ty = p.y + v.y * K.keep; }
      if (Math.hypot(tx - p.x, ty - p.y) < K.keep - 0.5) { const v = norm(tx - p.x, ty - p.y); tx = p.x + v.x * K.keep; ty = p.y + v.y * K.keep; }
      tx = clamp(tx, 0.6, CFG.MAP_W - 0.6); ty = clamp(ty, 0.6, CFG.MAP_H - 0.6);
      if (Math.hypot(tx - e.x, ty - e.y) > 0.4) moveToward(e, tx, ty, dt, 0.3);
      e.face = faceFrom(p.x - e.x, p.y - e.y);
    }
  }
  if (e.pcd.spore <= 0 && d <= K.spore.range && (d >= K.flee || blocked || e.rootT > 0)) return eyeStartSpore(e);
  wolfSeparate(e);
}
function eyeBegin(e, k, extra) {
  e.pact = Object.assign({ k, t0: G.time }, extra || {});
  e.curAtk = 'ep_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  return e.pact;
}
function eyeEnd(e) { e.pact = null; e.windupT = 0; e.curAtk = null; }
// 기절·빙결로 끊김 (ai.js cancelWindup). 의식이 끊기면 쿨 5초 + 바닥 문양 깨짐
function eyeCancel(e) {
  if (!e.pact) return;
  if (e.pact.k === 'ritual' && !e.pact.done) eyeBreak(e);
  eyeEnd(e); e.anim = null;
}
function eyeBreak(e) {
  e.pcd.ritual = e.data.eyepriest.ritual.breakCd;
  G.eyeFx.push({ broken: true, x: e.x, y: e.y, r: e.data.eyepriest.ritual.r, t0: G.time, dur: 0.6, seed: Math.random() * 99 });
  addText(e, '의식 실패', '#c88', false, -70); SFX.play('shatter', 0.5);
}

// 눈알 포자: 예고 0.6초(큰 눈 붉게 번쩍 + 점선) → 초당 6칸 직선 눈알
function eyeStartSpore(e) {
  const S = e.data.eyepriest.spore, p = G.player;
  e.pcd.spore = S.cd;
  eyeBegin(e, 'spore', { aimA: Math.atan2(p.y - e.y, p.x - e.x), hitAt: S.wind, end: S.wind + 0.2 + 0.3 });
  e.windupMax = S.wind; e.windupT = S.wind;
  cultAnim(e, 'spore', [[0, 2, S.wind], [3, 4, 0.2], [5, 6, 0.3]]);
}
function eyeFireSpore(e) {
  const S = e.data.eyepriest.spore, a = e.pact.aimA;
  const D = ENEMIES.wolf_eyespore;                                         // createEnemy를 안 거침 (도감에 안 올라감)
  const u = makeUnit({ hp: 1, atk: e.atk, def: 0, spd: 0, atkSpd: 1, range: 0 }, { team: 'enemy', kind: 'wolf_eyespore', type: 'wolf_eyespore', data: D, windupT: 0, windupMax: 0, exp: 0, atkCd: 99, summoned: [] });
  u.x = e.x + Math.cos(a) * 0.6; u.y = e.y + Math.sin(a) * 0.6; u.face = e.face;
  u.spore = { vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, left: S.range + 0.5, mult: S.mult, src: e, spin: 0 };
  u.summon = true;
  G.enemies.push(u);
  SFX.play('magic', 0.6);
}
// 포자 이동 (ai.js updateEnemy): 직선, 플레이어에 닿으면 ATK 90% + 붉은 시야 2초, 장애물·사거리 끝에서 터짐
function updateEyeSpore(u, dt) {
  const s = u.spore, p = G.player, K = ENEMIES.wolf_eyepriest.eyepriest;
  const step = Math.hypot(s.vx, s.vy) * dt;
  u.x += s.vx * dt; u.y += s.vy * dt; s.left -= step; s.spin += dt * 14;
  if (!p.dead && dist(u, p) <= K.spore.hitR) {
    if (!(p.invulnT > 0)) {
      applyHit(u, p, s.mult);
      if (!p.dead && !(p.invulnT > 0)) p.redVisionUntil = G.time + K.spore.blind;
    }
    eyeSporePop(u, true); return;
  }
  let hitWall = false;
  if (G.map) for (const o of G.map.obstacles) if (Math.hypot(o.x - u.x, o.y - u.y) < o.r) { hitWall = true; break; }
  if (s.left <= 0 || hitWall || u.x < 0 || u.y < 0 || u.x > CFG.MAP_W || u.y > CFG.MAP_H) eyeSporePop(u, false);
}
function eyeSporePop(u, onPlayer) {
  if (u.dead) return;
  u.dead = true;
  spawnParticles(u.x, u.y, { n: 8, color: ['#8a0e18', '#e8c8b8', '#c01a2a', '#f0e0d0'], speed: 2, up: 1.6, size: 3, life: 0.4 });   // 피 섞인 점액
  SFX.play(onPlayer ? 'hit' : 'shatter', 0.6);                             // "퍽"
}
// 쳐 냄 (combat.js onDeath에서 부름): 공중에서 터지는 작은 파편 + 다른 소리. 처치 보상·효과 없음
function eyeSporeSwatted(u) {
  spawnParticles(u.x, u.y, { n: 10, color: ['#f0e0d0', '#c01a2a', '#ffffff'], speed: 3, up: 2.6, z: 0.9, size: 2, life: 0.4 });
  SFX.play('parry', 0.5);
}

// 버프 의식: 1.2초 제자리 (15% 피해·기절·넉백이면 끊김) → 5칸 안 아군 6초 공속 +30%·이속 +15%·초당 HP 1%
function eyeStartRitual(e) {
  const R = e.data.eyepriest.ritual;
  e.pcd.ritual = R.cd;
  eyeBegin(e, 'ritual', { hp0: e.hp, fireAt: R.cast, end: R.cast + R.lower });
  e.windupT = 0;
  cultAnim(e, 'buff', [[0, 1, 0.2], [2, 5, R.cast - 0.2], [6, 7, R.lower]]);
  SFX.play('magic', 0.5);
}
function eyeRitualFire(e) {
  const R = e.data.eyepriest.ritual, T = G.time;
  const al = eyeAllies(e, R.r);
  for (const o of al) {
    o.eyeBuffT = T + R.dur;                                                // 여러 사제 버프는 겹치지 않고 지속만 갱신
    G.eyeFx.push({ beam: true, src: e, tgt: o, t0: T, dur: 0.4 });
  }
  if (al.length) { SFX.play('warcry', 0.5); addText(e, '피의 의식!', '#ff4a5a', true, -78); }
}
function eyeTick(e, dt) {
  const a = e.pact, T = G.time, el = T - a.t0;
  if (a.k === 'spore') {
    e.windupT = Math.max(0, a.hitAt - el);
    if (el < a.hitAt * 0.7 && G.player) a.aimA = Math.atan2(G.player.y - e.y, G.player.x - e.x);   // 예고 후반엔 방향 고정
    if (!a.fired && el >= a.hitAt) { a.fired = true; eyeFireSpore(e); }
    if (el >= a.end) eyeEnd(e);
    return;
  }
  // 의식: 최대 HP 15% 이상 맞거나 넉백되면 끊김 (기절은 ai.js cancelWindup → eyeCancel)
  if (!a.done && (a.hp0 - e.hp >= e.maxHp * e.data.eyepriest.ritual.breakHp || e.kbT > 0)) { eyeBreak(e); eyeEnd(e); e.anim = null; return; }
  if (!a.done && el >= a.fireAt) { a.done = true; eyeRitualFire(e); }
  if (el >= a.end) eyeEnd(e);
}
function eyeDeath(e) {
  if (e.pact && e.pact.k === 'ritual' && !e.pact.done) G.eyeFx.push({ broken: true, x: e.x, y: e.y, r: e.data.eyepriest.ritual.r, t0: G.time, dur: 0.6, seed: Math.random() * 99 });
  e.pact = null;
  G.eyeFx.push({ eyesFall: true, x: e.x, y: e.y, face: e.face, t0: G.time, dur: 0.9, ph: e.id || 0 });   // 떠다니던 눈알이 툭 떨어짐
}
// 오토가 볼 위협
function eyeThreat(e, p) {
  const a = e.pact;
  if (!a || a.k !== 'spore' || a.fired || e.stunT > 0) return null;
  const dx = Math.cos(a.aimA), dy = Math.sin(a.aimA);
  if (wolfSegDist(e.x, e.y, e.x + dx * e.data.eyepriest.spore.range, e.y + dy * e.data.eyepriest.spore.range, p) > 0.7) return null;
  return { kind: 'melee', src: e, eta: a.hitAt - (G.time - a.t0) + dist(e, p) / e.data.eyepriest.spore.speed };
}

// ---------- 그리기 ----------
// 바닥 (render.js drawGround): 포자 점선 경고 · 의식 원형 문양(5칸, 천천히 그려짐) · 깨진 문양
function drawEyeGround(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.eyepriest || !e.pact) continue;
    const a = e.pact, el = T - a.t0, K = e.data.eyepriest;
    if (a.k === 'spore' && !a.fired) {                                     // 얇은 붉은 점선
      const s0 = ISO.toScreen(e.x, e.y), s1 = ISO.toScreen(e.x + Math.cos(a.aimA) * K.spore.range, e.y + Math.sin(a.aimA) * K.spore.range);
      ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * clamp(el / a.hitAt, 0, 1); ctx.strokeStyle = '#e0303a'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -T * 40;
      ctx.beginPath(); ctx.moveTo(s0.x, s0.y - 4); ctx.lineTo(s1.x, s1.y - 4); ctx.stroke(); ctx.restore();
    }
    if (a.k === 'ritual' && !a.done) eyeSigil(ctx, e.x, e.y, K.ritual.r, clamp(el / a.fireAt, 0, 1), 1, T);
  }
  for (const f of G.eyeFx || []) {
    if (!f.broken) continue;
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    eyeSigil(ctx, f.x, f.y, f.r, 1, 1 - k, T, f.seed);
  }
}
// 원형 문양: prog = 그려진 정도(0~1), alpha, seed가 있으면 금 가며 깨짐
function eyeSigil(ctx, x, y, r, prog, alpha, T, seed) {
  const P = (wx, wy) => ISO.toScreen(wx, wy);
  ctx.save(); ctx.globalAlpha = alpha * 0.75; ctx.strokeStyle = '#b0182a'; ctx.lineWidth = 2;
  const ring = (rr, end) => { ctx.beginPath(); for (let i = 0; i <= 64 * end; i++) { const a = i / 64 * Math.PI * 2, q = P(x + Math.cos(a) * rr, y + Math.sin(a) * rr); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke(); };
  ring(r, prog); ring(r * 0.82, prog);
  if (prog > 0.5) {                                                        // 안쪽 눈 문양
    const q = (prog - 0.5) * 2, c = P(x, y);
    ctx.globalAlpha = alpha * 0.6 * q; ctx.beginPath(); ctx.ellipse(c.x, c.y, 40, 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(176,24,42,${0.5 * q * alpha})`; ctx.beginPath(); ctx.ellipse(c.x, c.y, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = `rgba(176,24,42,${0.6 * alpha})`;
  for (let i = 0; i < 12 * prog; i++) { const a = i / 12 * Math.PI * 2, q = P(x + Math.cos(a) * r * 0.91, y + Math.sin(a) * r * 0.91); ctx.fillRect(q.x - 2, q.y - 1, 4, 2); }   // 룬 점
  if (seed != null) {                                                      // 깨짐: 금
    let sd = seed; const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
    ctx.globalAlpha = alpha; ctx.strokeStyle = '#1a0a0e'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) { const a = rnd() * Math.PI * 2, r0 = r * (0.3 + rnd() * 0.6), q0 = P(x + Math.cos(a) * r0, y + Math.sin(a) * r0), q1 = P(x + Math.cos(a + 0.3) * (r0 + 0.8), y + Math.sin(a + 0.3) * (r0 + 0.8)); ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke(); }
  }
  ctx.restore();
}
// 유닛 위: 떠다니는 눈알 · 큰 눈 번쩍 · 지팡이 맥박 · 버프 빛 줄기 · 버프 받은 적 오라·눈 문양 · 포자 · 붉은 시야
function drawEyeTop(ctx) {
  const T = G.time, im = eyeImg();
  if (!G.eyeFx) G.eyeFx = [];
  G.eyeFx = G.eyeFx.filter(f => T - f.t0 < f.dur);
  for (const e of G.enemies) {
    if (e.dead) continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 80;
    if (e.data.spore) { drawEyeSpore(ctx, e, s, T, im); continue; }
    if (e.eyeBuffT > T) {                                                  // 버프 받은 적: 붉은 오라 + 머리 위 작은 눈 문양
      const pul = 0.5 + 0.5 * Math.sin(T * 5 + (e.id || 0));
      ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * pul; ctx.strokeStyle = '#ff3a4a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.32, H * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      const ey = s.y - H - 16; ctx.globalAlpha = 0.9; ctx.fillStyle = '#f0e0d0'; ctx.beginPath(); ctx.ellipse(s.x, ey, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c01a2a'; ctx.beginPath(); ctx.arc(s.x, ey, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (!e.data.eyepriest) continue;
    // 떠다니는 눈알 3개: 어깨 높이에서 천천히 원을 그리며 둥둥
    if (im.complete && im.naturalWidth) for (let i = 0; i < 3; i++) {
      const a = T * 0.9 + i * 2.1 + (e.id || 0), x = s.x + Math.cos(a) * H * 0.32, y = s.y - H * 0.62 + Math.sin(a) * H * 0.08 + Math.sin(T * 2.6 + i) * 4;
      ctx.drawImage(im, i * 16, 0, 16, 18, x - 9, y - 10, 18, 20);
    }
    const a = e.pact;
    if (a && a.k === 'spore' && !a.fired) {                                // 큰 눈 붉게 번쩍
      const k = clamp((T - a.t0) / a.hitAt, 0, 1), hx = s.x + (e.face || 1) * H * 0.12, hy = s.y - H * 0.8;
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 8 + 10 * k); g.addColorStop(0, `rgba(255,60,60,${0.5 + 0.5 * k})`); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 18, 0, Math.PI * 2); ctx.fill();
    }
    if (a && a.k === 'ritual' && !a.done) {                                // 지팡이 끝 눈알 붉은 맥박
      const sx = s.x + (e.face || 1) * H * 0.4, sy = s.y - H * 1.05, pul = 0.5 + 0.5 * Math.sin(T * 14);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14 + 10 * pul); g.addColorStop(0, 'rgba(255,70,70,0.85)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const f of G.eyeFx) {
    const k = (T - f.t0) / f.dur;
    if (f.beam && f.src && f.tgt) {                                        // 지팡이 → 아군 붉은 빛 줄기 0.4초
      const a = ISO.toScreen(f.src.x, f.src.y), b = ISO.toScreen(f.tgt.x, f.tgt.y), H = SPRITE_H[f.src.kind] || 80, Hb = SPRITE_H[f.tgt.kind] || 60;
      const ax = a.x + (f.src.face || 1) * H * 0.4, ay = a.y - H * 1.05, bx = b.x, by = b.y - Hb * 0.5;
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - k); ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff2a3a'; ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 30, bx, by); ctx.stroke();
      ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 30, bx, by); ctx.stroke();
      ctx.restore();
    } else if (f.eyesFall && im.complete && im.naturalWidth) {             // 사망: 눈알이 바닥으로 툭 떨어져 사라짐
      const s = ISO.toScreen(f.x, f.y), H = 130;
      ctx.save(); ctx.globalAlpha = 1 - clamp((k - 0.6) / 0.4, 0, 1);
      for (let i = 0; i < 3; i++) {
        const a = f.ph + i * 2.1, x0 = s.x + Math.cos(a) * H * 0.32, y0 = s.y - H * 0.62, fall = Math.min(1, k * 1.8);
        const y = y0 + (s.y - 6 - y0) * fall * fall - (fall >= 1 ? Math.sin(Math.min(1, (k * 1.8 - 1) * 4) * Math.PI) * 6 : 0);
        ctx.drawImage(im, i * 16, 0, 16, 18, x0 - 9, y - 10, 18, 20);
      }
      ctx.restore();
    }
  }
  // 붉은 시야: 화면 가장자리 붉은 비네트 2초 (가운데는 잘 보이게)
  const p = G.player;
  if (p && p.redVisionUntil > T) {
    const q = clamp((p.redVisionUntil - T) / ENEMIES.wolf_eyepriest.eyepriest.spore.blind, 0, 1), cv = ctx.canvas;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.32, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.68);
    g.addColorStop(0, 'rgba(90,0,10,0)'); g.addColorStop(1, `rgba(110,0,12,${0.55 * q})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore();
  }
}
// 포자: 작은 눈알이 굴러가듯 돌며 날아감 + 짧은 신경 꼬리
function drawEyeSpore(ctx, u, s, T, im) {
  const sp = u.spore, y = s.y - 30, d = norm(sp.vx, sp.vy), t1 = ISO.toScreen(u.x - d.x * 0.5, u.y - d.y * 0.5);
  ctx.save();
  ctx.strokeStyle = '#a0303a'; ctx.lineWidth = 2; ctx.lineCap = 'round';  // 신경 꼬리
  ctx.beginPath(); ctx.moveTo(s.x, y); ctx.quadraticCurveTo((s.x + t1.x) / 2 + Math.sin(T * 20) * 4, (y + t1.y - 30) / 2, t1.x, t1.y - 30); ctx.stroke();
  ctx.translate(s.x, y); ctx.rotate(sp.spin);
  if (im.complete && im.naturalWidth) ctx.drawImage(im, 0, 0, 16, 18, -10, -11, 20, 22);
  else { ctx.fillStyle = '#f0e0d0'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
// 대기: 숨쉬기 (render_unit.js)
function eyeBreath(e) { return 1 + 0.015 * Math.sin(G.time * 1.9 + (e.id || 0)); }
