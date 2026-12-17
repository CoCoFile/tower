// ============================================================
// twin.js — 41층~ 일반 몹 "쌍두 변이체" (wolf_twinhead, 2026-12-17)
//  사교도 전사 둘이 하나로 붙은 덩어리, 앞뒤에 머리. 괴생명체보다 조금 약한 주력 근접
//  패턴: 곡도 3연타(앞) · 등 뒤 물어뜯기(뒤, 몸은 안 돎) · 포효(첫 발견·HP 50% 1번씩) · 느린 회전(초당 120°)
//  구조는 cult.js 괴생명체와 같음: e.tact = 지금 기술(예고 → 발동 → 회복), e.anim = 시트·구간 재생(cultAnim)
//  e.fa = 몸이 보는 방향(월드 각도). 수치는 config.js ENEMIES.wolf_twinhead.twin 한곳
//  시트 구간 (실제 그림 확인): attack 12장 = 0~1 준비 · 2~3 1타 · 4~5 2타 준비 · 6~7 2타 옆베기 · 8 3타 들어올림 · 9~10 3타 내려찍기 · 11 회복
//                             bite 8장 = 0~2 예고(뒤 머리 꿈틀) · 3~5 물기 · 6~7 복귀 / roar 6장 / death 6장
// ============================================================
function twinAng(e, x, y) { return Math.atan2(y - e.y, x - e.x); }
function twinDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
function twinFace(e) { const s0 = ISO.toScreen(e.x, e.y), s1 = ISO.toScreen(e.x + Math.cos(e.fa), e.y + Math.sin(e.fa)); e.face = s1.x >= s0.x ? 1 : -1; }
function twinRage(e) { return e.buffT > 0 ? 1 + e.data.twin.roar.atkSpd : 1; }   // 포효 뒤 공격 속도
// 부채꼴 안 (중심 c, 방향 각도 a, 반지름 r, 각 arc)
function twinInCone(cx, cy, a, r, arcDeg, u) {
  const dx = u.x - cx, dy = u.y - cy, l = Math.hypot(dx, dy);
  if (l > r + 0.3) return false; if (l < 0.4) return true;
  return Math.abs(twinDiff(Math.atan2(dy, dx), a)) <= arcDeg / 2 * Math.PI / 180;
}
function twinTargets() { const p = G.player; return [p].concat(p.minions || []).filter(u => !u.dead); }

function updateTwin(e, dt) {
  const W = e.data.twin, p = G.player, T = G.time;
  if (e.fa == null) e.fa = twinAng(e, p.x, p.y);
  if (!e.tcd) e.tcd = { combo: rand(0.5, 1.2), bite: 1.5 };
  if (e.rootT > 0) e.rootT -= dt;
  if (e.tact) { twinTick(e, dt); twinFace(e); return; }
  if (p.dead) return;
  for (const k in e.tcd) e.tcd[k] -= dt * chillMul(e) * armsAtkMul(e) * twinRage(e);
  const d = dist(e, p), toP = twinAng(e, p.x, p.y), off = Math.abs(twinDiff(toP, e.fa));
  // 포효: 처음 발견 · HP 50% 아래로 처음
  if (!e.roared1 && d <= W.roar.see) { e.roared1 = true; return twinStartRoar(e); }
  if (!e.roared2 && e.hp <= e.maxHp * 0.5) { e.roared2 = true; return twinStartRoar(e); }
  // 등 뒤 (뒤쪽 120° = 앞에서 120° 넘게 벗어남)
  const behind = off >= Math.PI - W.bite.arc / 2 * Math.PI / 180;
  e.backT = behind && d <= W.bite.r + 0.8 ? (e.backT || 0) + dt : 0;
  if (behind && d <= W.bite.r && (e.tcd.bite <= 0 || e.backT >= W.bite.camp)) return twinStartBite(e);
  if (!behind && d <= W.combo.reach && off <= W.combo.front / 2 * Math.PI / 180 && e.tcd.combo <= 0) return twinStartCombo(e);
  // 회전: 초당 120°까지만
  const turn = W.turn * Math.PI / 180 * dt, df = twinDiff(toP, e.fa);
  e.fa += clamp(df, -turn, turn); twinFace(e);
  // 이동: 보는 방향과 90° 넘게 어긋나면 제자리에서 돌기만
  if (!(e.rootT > 0) && d > W.combo.reach * 0.75 && Math.abs(twinDiff(toP, e.fa)) < Math.PI / 2) { moveToward(e, p.x, p.y, dt, W.combo.reach * 0.7); twinFace(e); }
  wolfSeparate(e);
}
function twinBegin(e, k, extra) {
  e.tact = Object.assign({ k, t0: G.time, aimA: e.fa }, extra || {});
  e.curAtk = 'tw_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  return e.tact;
}
function twinEnd(e) { e.tact = null; e.windupT = 0; e.curAtk = null; }
// 기절·빙결로 끊김 (ai.js cancelWindup)
function twinCancel(e) { if (e.tact && e.tact.k !== 'roar') { twinEnd(e); e.anim = null; } }

// 곡도 3연타: 방향 고정. 1타·2타 ATK 80% (2칸 120°) → 0.15초 더 멈춤 → 3타 ATK 140% (2.4칸 90°, 0.8칸 밀림)
function twinStartCombo(e) {
  const C = e.data.twin.combo, r = twinRage(e), s = t => t / r;
  e.tcd.combo = C.cd;
  const h1 = s(C.wind), h2 = h1 + s(0.15 + 0.2), h3 = h2 + s(0.15 + 0.2 + C.gap3), end = h3 + s(0.15 + C.rec);
  twinBegin(e, 'combo', { hits: [h1, h2, h3], end, done: 0 });
  e.windupMax = h1; e.windupT = h1;
  cultAnim(e, 'attack', [[0, 1, h1], [2, 3, s(0.15)], [4, 5, s(0.2)], [6, 7, s(0.15)], [8, 8, s(0.2 + C.gap3)], [9, 10, s(0.15)], [11, 11, s(C.rec)]]);
}
function twinComboHit(e, i) {
  const C = e.data.twin.combo, a = e.tact.aimA, big = i === 2, r = big ? C.r3 : C.r, arc = big ? C.arc3 : C.arc;
  SFX.play('swing', 0.8);
  G.twinFx.push({ slash: true, x: e.x, y: e.y, a, r, arc, t0: G.time, dur: 0.18, big, dir: i === 1 ? -1 : 1 });
  let hit = false;
  for (const u of twinTargets()) if (twinInCone(e.x, e.y, a, r * e.data.twin.hit, arc, u)) {
    hit = true;
    applyHit(e, u, big ? C.mult3 : C.mult);
    if (big && u === G.player && !u.dead && !(u.invulnT > 0) && !u.blocking) { const v = norm(u.x - e.x, u.y - e.y); u.x += v.x * C.kb * kbMul(u); u.y += v.y * C.kb * kbMul(u); clampToMap(u); resolveObstacles(u, 0.35); }
  }
  if (big) {                                                               // 3타: 작은 충격 고리 + 짧은 흔들림
    const cx = e.x + Math.cos(a) * r * 0.6, cy = e.y + Math.sin(a) * r * 0.6;
    addEffect({ type: 'ring', x: cx, y: cy, max: 0.3, color: '#c84a3a', r: 1.0 });
    spawnParticles(cx, cy, { n: 8, color: ['#5a4a3a', '#8a7058', '#c84a3a'], speed: 2.2, up: 2, size: 3, life: 0.4 });
    G.shake = Math.max(G.shake || 0, 0.15); SFX.play('rock', 0.6);
  } else if (hit) SFX.play('hit', 0.6);
}
// 등 뒤 물어뜯기: 몸은 앞을 본 채 뒤를 묾. ATK 130%
function twinStartBite(e) {
  const B = e.data.twin.bite, r = twinRage(e), s = t => t / r;
  e.tcd.bite = B.cd; e.backT = 0;
  const h = s(B.wind), end = h + s(0.3 + 0.25);
  twinBegin(e, 'bite', { hits: [h], end, done: 0, aimA: e.fa + Math.PI });
  e.windupMax = h; e.windupT = h;
  cultAnim(e, 'bite', [[0, 2, h], [3, 5, s(0.3)], [6, 7, s(0.25)]]);
}
function twinBiteHit(e) {
  const B = e.data.twin.bite, a = e.tact.aimA;
  for (const u of twinTargets()) if (twinInCone(e.x, e.y, a, B.r * e.data.twin.hit, B.arc, u)) {
    applyHit(e, u, B.mult);
    if (!u.dead) {
      spawnParticles(u.x, u.y, { n: 10, color: ['#8a0e18', '#c01a2a', '#ff5a5a'], speed: 2.4, up: 2.4, size: 3, life: 0.5 });   // 피 방울
      G.twinFx.push({ teeth: true, x: u.x, y: u.y, t0: G.time, dur: 0.2 });                                                   // 이빨 자국 섬광
    }
    SFX.play('crit', 0.9);                                                 // "콱"
  }
}
// 포효: 1초 제자리, 주변 2칸 플레이어 0.6칸 밀어냄(피해 없음), 6초간 공속 +30%·이속 +20%·붉은 오라
function twinStartRoar(e) {
  const R = e.data.twin.roar;
  twinBegin(e, 'roar', { hits: [0.25], end: R.dur, done: 0 });
  e.windupT = 0;
  cultAnim(e, 'roar', [[0, 5, R.dur]]);
  SFX.play('roar', 0.8);
}
function twinRoarFire(e) {
  const R = e.data.twin.roar, p = G.player;
  G.twinFx.push({ roar: true, x: e.x, y: e.y, t0: G.time, dur: 0.6, face: e.face });
  G.shake = Math.max(G.shake || 0, 0.18);
  if (!p.dead && dist(p, e) <= R.r && !(p.invulnT > 0)) { const v = norm(p.x - e.x, p.y - e.y); p.x += v.x * R.push * kbMul(p); p.y += v.y * R.push * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
  e.buffT = R.buff; e.buffSpd = R.spd; e.buffAtk = 0;
  addText(e, '포효!', '#ff5a4a', true, -80);
}
function twinTick(e, dt) {
  const a = e.tact, T = G.time, el = T - a.t0;
  if (a.k !== 'roar') e.windupT = Math.max(0, a.hits[a.done] != null ? a.hits[a.done] - el : 0);
  while (a.done < a.hits.length && el >= a.hits[a.done]) {
    const i = a.done++;
    if (a.k === 'combo') twinComboHit(e, i);
    else if (a.k === 'bite') twinBiteHit(e);
    else twinRoarFire(e);
  }
  if (a.k === 'combo' && a.done < 3) e.windupMax = a.hits[a.done] - (a.done ? a.hits[a.done - 1] : 0);
  if (el >= a.end) twinEnd(e);
}

// 오토가 볼 위협 (ai.js findThreat)
function twinThreat(e, p) {
  const a = e.tact, W = e.data.twin, T = G.time;
  if (!a || e.dead || e.stunT > 0 || a.k === 'roar' || a.done >= a.hits.length) return null;
  const big = a.k === 'combo' && a.done === 2, r = a.k === 'bite' ? W.bite.r : big ? W.combo.r3 : W.combo.r, arc = a.k === 'bite' ? W.bite.arc : big ? W.combo.arc3 : W.combo.arc;
  if (!twinInCone(e.x, e.y, a.aimA, r + 0.4, arc + 10, p)) return null;
  return { kind: 'melee', src: e, eta: a.hits[a.done] - (T - a.t0) };
}

// ---------- 그리기 ----------
// 바닥 경고 (render.js drawGround): 앞쪽 연타 = 주황빛 붉은색, 등 뒤 물기 = 진한 붉은색
function drawTwinGround(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.twin) continue;
    const a = e.tact; if (!a || a.k === 'roar' || a.done >= a.hits.length) continue;
    const W = e.data.twin, el = T - a.t0, prev = a.done ? a.hits[a.done - 1] : 0, k = clamp((el - prev) / Math.max(0.05, a.hits[a.done] - prev), 0, 1);
    const center = { x: e.x + Math.cos(a.aimA), y: e.y + Math.sin(a.aimA) };
    if (a.k === 'bite') {
      wolfCone(ctx, e, center, W.bite.r, W.bite.arc, `rgba(150,10,20,${0.14 + 0.18 * k})`, 'rgba(170,20,30,0.95)');
      wolfCone(ctx, e, center, W.bite.r * k, W.bite.arc, 'rgba(150,10,20,0.3)', null);
    } else {
      const big = a.done === 2, r = big ? W.combo.r3 : W.combo.r, arc = big ? W.combo.arc3 : W.combo.arc;
      wolfCone(ctx, e, center, r, arc, `rgba(240,100,60,${0.1 + 0.16 * k})`, big ? 'rgba(255,90,50,0.95)' : 'rgba(240,110,70,0.85)');
      wolfCone(ctx, e, center, r * k, arc, 'rgba(240,100,60,0.25)', null);
    }
    if (WOLF_DEBUG) { const r = a.k === 'bite' ? W.bite.r : a.done === 2 ? W.combo.r3 : W.combo.r, arc = a.k === 'bite' ? W.bite.arc : a.done === 2 ? W.combo.arc3 : W.combo.arc; wolfCone(ctx, e, center, r * W.hit, arc, null, 'rgba(80,220,255,0.9)'); }
  }
}
// 베기 궤적 · 이빨 자국 · 포효 음파 (유닛 위)
function drawTwinTop(ctx) {
  if (!G.twinFx) return;
  const T = G.time;
  G.twinFx = G.twinFx.filter(f => T - f.t0 < f.dur);
  for (const f of G.twinFx) {
    const k = (T - f.t0) / f.dur, s = ISO.toScreen(f.x, f.y);
    if (f.slash) {                                                         // 짧은 붉은 회색 베기 궤적
      const half = f.arc / 2 * Math.PI / 180, pts = [];
      for (let i = 0; i <= 12; i++) { const q = i / 12 * Math.min(1, k * 2.5), aa = f.a - half * f.dir + 2 * half * f.dir * q, w = ISO.toScreen(f.x + Math.cos(aa) * f.r * 0.85, f.y + Math.sin(aa) * f.r * 0.85); pts.push({ x: w.x, y: w.y - 28 }); }
      ctx.save(); ctx.globalAlpha = 0.8 * (1 - k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#8a6a6a'; ctx.lineWidth = f.big ? 10 : 7; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.strokeStyle = '#d04a3a'; ctx.lineWidth = f.big ? 4 : 3; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.restore();
    } else if (f.teeth) {                                                  // 이빨 자국 섬광
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffffff';
      for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s.x - 12 + i * 8, y = s.y - 34 + sg * 7; ctx.beginPath(); ctx.moveTo(x - 3, y - sg * 3); ctx.lineTo(x + 3, y - sg * 3); ctx.lineTo(x, y + sg * 4); ctx.fill(); }
      ctx.restore();
    } else if (f.roar) {                                                   // 두 머리 쪽에서 붉은 음파 고리 2개
      for (const [dx, dl] of [[18, 0], [-18, 0.12]]) {
        const q = clamp((k * f.dur - dl) / (f.dur - dl), 0, 1); if (q <= 0) continue;
        const r = 14 + 70 * q;
        ctx.save(); ctx.globalAlpha = 0.7 * (1 - q); ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 4 * (1 - q) + 1;
        ctx.beginPath(); ctx.ellipse(s.x + dx * (f.face || 1), s.y - 95, r, r * 0.6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    }
  }
}
// 대기: 숨쉬기(세로 1~2%) — render_unit.js에서 기본 그림일 때 세로 배율로 씀
function twinBreath(e) { return 1 + 0.015 * Math.sin(G.time * 2.4 + (e.id || 0)); }
