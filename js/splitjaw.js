// ============================================================
// splitjaw.js — 41~60층 떼 사냥 몹 "갈라진 늑대" (wolf_splitjaw, 2026-12-18)
//  머리가 여러 겹 턱으로 갈라진 변이 늑대. 한 마리는 약하지만 무리(같은 층의 갈라진 늑대 전부)로 플레이어를 돌다가 동시에 덮침
//  무리: 우두머리 = 살아 있는 녀석 중 id가 가장 작은 녀석 (죽으면 다음 녀석). 반지름 3.5칸 원을 120° 간격으로 같은 방향으로 돌고 4~6초마다 방향 바꿈
//   플레이어가 다가오면 그 녀석은 원 바깥으로 물러나며 계속 돎
//  동시 덮치기: 우두머리 쿨 6초(첫 3초). 전원 웅크림 + 각자 붉은 직선 경고(4.5칸, 방향은 예고 시작 순간 고정, 마리마다 0.15초 시차)
//   → 0.25초 동안 4.5칸 돌진(경로 판정 ATK 100% + 0.5칸 밀림) → 착지 0.5초 멈춤(반격 틈)
//  근접 물기: 1.2칸 안이면 예고 0.3초 ATK 60% (쿨 1.5) / 혼자 남으면 직접 쫓아가며 3초마다 혼자 덮치기(예고 0.6)
//  구조는 twin.js·tentacler.js와 같음: e.sact = 지금 기술, e.anim = 시트·구간(cultAnim). 수치는 config.js ENEMIES.wolf_splitjaw.splitjaw
//  pounce 시트 7컷 (원본 8컷에서 깨진 7번째 컷 뺌): 0~1 웅크림 · 2~3 도약 · 4 턱이 벌어지며 물기 · 5 착지 · 6 복귀
// ============================================================
function sjK() { return ENEMIES.wolf_splitjaw.splitjaw; }
function sjPack() { return G.enemies.filter(o => !o.dead && o.data.splitjaw && !(o.spawnT > 0)).sort((a, b) => a.id - b.id); }
function sjState() { if (!G.sj) G.sj = { ang: Math.random() * Math.PI * 2, dir: 1, flipAt: G.time + 5, cd: sjK().pounce.first, growlAt: G.time + 3 }; return G.sj; }

function updateSplitjaw(e, dt) {
  const K = sjK(), p = G.player, T = G.time, S = sjState();
  if (!e.jcd) e.jcd = { bite: rand(0.3, 1), solo: K.solo.first };
  if (e.rootT > 0) e.rootT -= dt;
  if (e.sact) { sjTick(e, dt); return; }
  if (p.dead) return;
  for (const k in e.jcd) e.jcd[k] -= dt * chillMul(e) * armsAtkMul(e);
  const pack = sjPack(), i = pack.indexOf(e), lead = pack[0] === e, d = dist(e, p);
  if (lead) {                                             // 우두머리가 무리 시계를 돌림 (한 프레임에 한 번)
    S.cd -= dt * chillMul(e) * armsAtkMul(e);
    S.ang += S.dir * K.circle.angSpd * dt;
    if (T >= S.flipAt) { S.dir *= -1; S.flipAt = T + rand(K.circle.flip[0], K.circle.flip[1]); }
    if (pack.length >= 2 && S.cd <= 0 && pack.every(o => !o.sact) && dist(e, p) <= K.pounce.startR) return sjGroupPounce(pack);
  }
  if (e.jcd.bite <= 0 && d <= K.bite.r) return sjStartBite(e);
  if (pack.length <= 1) {                                // 혼자 남음: 직접 쫓아가며 3초마다 혼자 덮치기
    if (e.jcd.solo <= 0 && d <= K.pounce.len * 0.95 && d >= 1.6) { e.jcd.solo = K.solo.cd; return sjStartPounce(e, T, K.solo.wind); }
    if (!(e.rootT > 0)) moveToward(e, p.x, p.y, dt, K.bite.r * 0.8);
    wolfSeparate(e); return;
  }
  if (lead && T >= S.growlAt) { S.growlAt = T + rand(4, 7); SFX.play('growl', 0.6); }   // 원 그리기 중 가끔 낮게 으르렁 (무리 중 한 마리만)
  // 원 그리기: 플레이어 둘레 반지름 3.5칸, 120°(무리 수로 나눔) 간격. 플레이어가 다가오면 바깥으로 물러남
  const a = S.ang + i * Math.PI * 2 / pack.length;
  const close = d < K.circle.r - K.circle.backNear;
  const R = K.circle.r + (close ? K.circle.back : 0);
  let tx = clamp(p.x + Math.cos(a) * R, 0.6, CFG.MAP_W - 0.6), ty = clamp(p.y + Math.sin(a) * R, 0.6, CFG.MAP_H - 0.6);
  if (close) { const v = norm(e.x - p.x, e.y - p.y); tx = clamp(e.x + v.x * 1.5 + (tx - e.x) * 0.5, 0.6, CFG.MAP_W - 0.6); ty = clamp(e.y + v.y * 1.5 + (ty - e.y) * 0.5, 0.6, CFG.MAP_H - 0.6); }
  if (!(e.rootT > 0) && Math.hypot(tx - e.x, ty - e.y) > 0.25) moveToward(e, tx, ty, dt, 0.15);
  wolfSeparate(e);
}
function sjBegin(e, k, extra) {
  e.sact = Object.assign({ k, t0: G.time }, extra || {});
  e.curAtk = 'sj_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  return e.sact;
}
function sjEnd(e) { e.sact = null; e.windupT = 0; e.curAtk = null; }
function sjCancel(e) { if (!e.sact) return; sjEnd(e); e.anim = null; }   // 기절·빙결로 끊김 (ai.js cancelWindup)

// ---------- 동시 덮치기 ----------
function sjGroupPounce(pack) {
  const K = sjK(), S = sjState(), T = G.time;
  S.cd = K.pounce.cd;
  pack.slice(0, K.pounce.maxLines).forEach((o, i) => sjStartPounce(o, T + i * K.pounce.stagger, K.pounce.wind));   // 경고 선 최대 3개, 0.15초 시차
}
function sjStartPounce(e, start, wind) {
  sjBegin(e, 'pounce', { start, wind, ph: 'wait' });
  e.windupT = 0;
}
function sjPounceTick(e, a, dt) {
  const K = sjK(), P = K.pounce, T = G.time, p = G.player;
  if (a.ph === 'wait') {
    if (T < a.start) return;
    a.ph = 'wind'; a.t0 = T; a.aim = { x: p.x, y: p.y };   // 방향은 예고 시작 순간 고정
    a.d = norm(a.aim.x - e.x, a.aim.y - e.y); if (!a.d.l) a.d = { x: e.face || 1, y: 0 };
    e.face = faceFrom(a.d.x, a.d.y); e.windupMax = a.wind; e.windupT = a.wind;
    cultAnim(e, 'pounce', [[0, 1, a.wind], [2, 3, P.dash * 0.6], [4, 4, P.dash * 0.4], [5, 5, P.land * 0.5], [6, 6, P.land * 0.5]]);
    return;
  }
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, a.t0 + a.wind - T);
    if (T >= a.t0 + a.wind) { a.ph = 'dash'; a.dt0 = T; a.from = { x: e.x, y: e.y }; e.windupT = 0; SFX.play('swing', 0.7); a.ghostAt = T; }
    return;
  }
  if (a.ph === 'dash') {
    const k = clamp((T - a.dt0) / P.dash, 0, 1), ox = e.x, oy = e.y;
    e.x = a.from.x + a.d.x * P.len * k; e.y = a.from.y + a.d.y * P.len * k;
    resolveObstacles(e, 0.35); clampToMap(e);
    if (T >= a.ghostAt) { a.ghostAt = T + P.dash / 3; G.sjFx.push({ ghost: true, x: ox, y: oy, face: e.face, f: k < 0.6 ? 2 : 3, t0: T, dur: 0.25, kind: e.kind }); }   // 어두운 잔상 2~3개
    if (!a.hit && !p.dead && wolfSegDist(ox, oy, e.x, e.y, p) <= P.w * K.hit + K.body) {   // 지나가는 경로에 있으면
      a.hit = true;
      const was = p.hp; applyHit(e, p, P.mult);
      if (p.hp < was) sjBiteFx(p);
      if (!(p.invulnT > 0) && !p.blocking) { p.x += a.d.x * P.kb * kbMul(p); p.y += a.d.y * P.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
    }
    if (k >= 1) { a.ph = 'land'; a.lt0 = T; }
    return;
  }
  if (a.ph === 'land' && T >= a.lt0 + P.land) sjEnd(e);   // 착지 0.5초 멈춤 (반격 틈)
}

// ---------- 근접 물기 ----------
function sjStartBite(e) {
  const B = sjK().bite, p = G.player;
  e.jcd.bite = B.cd;
  sjBegin(e, 'bite', { hitAt: G.time + B.wind, until: G.time + B.wind + 0.3 });
  e.windupMax = B.wind; e.windupT = B.wind; e.face = faceFrom(p.x - e.x, p.y - e.y);
  cultAnim(e, 'pounce', [[1, 1, B.wind], [4, 4, 0.18], [6, 6, 0.12]]);
}
function sjTick(e, dt) {
  const a = e.sact, T = G.time, p = G.player, K = sjK();
  if (a.k === 'pounce') return sjPounceTick(e, a, dt);
  if (a.k === 'bite') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0;
        if (!p.dead && dist(e, p) <= K.bite.r + 0.3) { const was = p.hp; applyHit(e, p, K.bite.mult); if (p.hp < was) sjBiteFx(p); }
        else SFX.play('swing', 0.4);
      }
    } else if (T >= a.until) sjEnd(e);
  }
}
// 물기 명중: 붉은 이빨 자국 섬광 + 콱 + 피 방울
function sjBiteFx(u) {
  G.sjFx.push({ teeth: true, x: u.x, y: u.y, t0: G.time, dur: 0.3 });
  SFX.play('chomp', 1);
  spawnParticles(u.x, u.y, { n: 5, color: ['#b0182a', '#ff3a4a'], speed: 1.8, up: 2, z: 0.6, size: 2, life: 0.4 });
}
function sjThreat(e, p) {
  const a = e.sact, K = sjK();
  if (!a || e.stunT > 0) return null;
  if (a.k === 'pounce' && (a.ph === 'wind' || a.ph === 'wait') && a.d) {
    if (wolfSegDist(e.x, e.y, e.x + a.d.x * K.pounce.len, e.y + a.d.y * K.pounce.len, p) <= K.pounce.w + 0.5) return { kind: 'melee', src: e, eta: Math.max(0.05, a.t0 + a.wind - G.time) };
  }
  if (a.k === 'bite' && !a.fired && dist(e, p) <= K.bite.r + 0.4) return { kind: 'melee', src: e, eta: a.hitAt - G.time };
  return null;
}
function sjDeath(e) { e.sact = null; }

// ---------- 그리기 ----------
// 바닥 (render.js drawGround): 경고 선 — 얇고 진한 붉은 직선, 끝으로 갈수록 밝아지며 채워짐
function drawSplitjawGround(ctx) {
  const K = sjK(), T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.splitjaw || !e.sact || e.sact.k !== 'pounce' || e.sact.ph !== 'wind') continue;
    const a = e.sact, k = clamp((T - a.t0) / a.wind, 0, 1), L = K.pounce.len, hw = K.pounce.w / 2;
    wolfBand(ctx, e.x, e.y, a.d, L, hw, 'rgba(120,0,12,0.16)', 'rgba(170,10,24,0.85)');
    const seg = 10, n = Math.floor(seg * k);
    for (let i = 0; i < n; i++) {                        // 앞쪽부터 차오름, 끝으로 갈수록 밝게
      const q = i / seg, x = e.x + a.d.x * L * q, y = e.y + a.d.y * L * q;
      wolfBand(ctx, x, y, a.d, L / seg, hw * 0.7, `rgba(${170 + 80 * q | 0},${20 + 40 * q | 0},${30 + 30 * q | 0},${0.35 + 0.35 * q})`, null);
    }
    if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, a.d, L, K.pounce.w * K.hit + K.body, null, 'rgba(80,220,255,0.9)');
  }
}
// 위 (render.js frame): 돌진 잔상 · 이빨 자국 섬광
function drawSplitjawTop(ctx) {
  const T = G.time;
  if (!G.sjFx) return;
  G.sjFx = G.sjFx.filter(f => T - f.t0 < f.dur);
  for (const f of G.sjFx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1), s = ISO.toScreen(f.x, f.y);
    if (f.ghost) {
      const im = SPRITES[f.kind + '_pounce'], A = SPRITE_ANIMS[f.kind].pounce, still = SPRITES[f.kind];
      if (!im) continue;
      const sw = im.width / A.frames, sc = (SPRITE_H[f.kind] || 90) / (still ? still.height : im.height);
      ctx.save(); ctx.globalAlpha = 0.4 * (1 - k); ctx.filter = 'brightness(0.15)';
      ctx.translate(s.x, s.y); if (f.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(im, f.f * sw, 0, sw, im.height, -sw * sc / 2, -im.height * sc + (A.pad || 0) * sc, sw * sc, im.height * sc);
      ctx.restore();
    } else if (f.teeth) {                                // 위아래 이빨 자국이 맞물리듯 번쩍
      const y = s.y - 28, w = 26, gap = 9 * (1 - k);
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ff2a3a'; ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 1;
      for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = s.x - w / 2 + i * w / 4, yy = y + sd * gap;
        ctx.beginPath(); ctx.moveTo(x - 3, yy); ctx.lineTo(x + 3, yy); ctx.lineTo(x, yy - sd * 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }
}
