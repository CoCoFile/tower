// ============================================================
// cult.js — 41~44층 늑대 교단 (2026-12-16)
//  늑대인간 광신도: 평범한 단검 몹(기본 AI). 쓰러질 때가 되면 죽지 않고 무조건 번제 의식(무적) → 그 자리에서 괴생명체가 기어 나옴
//  괴생명체: 층마다 3~6마리, 하나하나 중간 보스급. 패턴 = 할퀴기(평타) · 물기 · 달려들기 · 촉수 찌르기 · 촉수 묶기 · 자폭
//   촉수에 묶이면(처음 lock초는 구르기도 못 함) 주변 괴생명체가 달려와 자폭을 시작함. 묶인 사이 구르기로 빠져나갈 수 있음
//  수치는 config.js ENEMIES.wolf_cultist.cultist · ENEMIES.wolf_horror.horror 한곳. 그림은 assets.js SPRITE_ANIMS
//  구조는 wolf.js와 같음: e.hact = 지금 기술(예고 → 발동 → 회복), e.anim = 시트·구간 재생. 예고 그리기는 wolfCone·wolfBand 재사용
//  디버그: F8(wolfDebug)이면 실제 판정(하늘색)도 그림
// ============================================================

// 구간 재생 (wolfAnim과 같지만 몹 종류를 가리지 않음)
function cultAnim(e, key, segs) {
  const A = SPRITE_ANIMS[e.kind];
  if (!(A && A[key] && SPRITES[e.kind + '_' + key])) { e.anim = null; return; }
  const dur = segs.reduce((s, g) => s + g[2], 0);
  e.anim = { key, t0: G.time, dur: dur + 0.02, fn: t => { let a = 0; for (const [f0, f1, d] of segs) { if (t < a + d) return f0 + Math.min(f1 - f0, Math.floor((t - a) / Math.max(0.01, d) * (f1 - f0 + 1))); a += d; } return segs[segs.length - 1][1]; } };
}

// ---------- 광신도: 번제 ----------
// combat.js onDeath 맨 앞에서 부름. true면 죽지 않음
function cultTrySacrifice(u) {
  if (!u.data.cultist || u.summonedHorror || u.bpMark) return false;   // 피의 대사제 낙인이 찍힌 광신도는 번제 없이 그냥 죽음 (흡수 실패)
  u.hp = 1; u.dead = false;
  if (u.sac) return true;                               // 이미 의식 중 (화상 등으로 또 불림)
  const C = u.data.cultist;
  u.sac = { t0: G.time, until: G.time + C.sacDur };
  u.cultInv = true; u.windupT = 0; u.curAtk = null; u.stunT = 0; u.frozenT = 0; u.kbT = 0; u.rootT = 0;
  if (G.player.target === u) G.player.target = null;
  cultAnim(u, 'sacrifice', [[0, 5, C.sacDur]]);
  addText(u, '번제!', '#ff4a5a', true, -60);
  SFX.play('warcry', 0.6);
  return true;
}
function cultSacTick(e) {
  const C = e.data.cultist, T = G.time, k = (T - e.sac.t0) / C.sacDur;
  if (!e.sac.blood && k > 0.55) {                       // 단검이 꽂히는 순간: 피 분수 + 바닥 핏자국
    e.sac.blood = true; G.shake = Math.max(G.shake || 0, 0.15);
    spawnParticles(e.x, e.y, { n: 18, color: ['#b0182a', '#ff3a4a', '#3a0a12'], speed: 3, up: 3.5, size: 3, life: 0.7 });
    SFX.play('hit', 0.8);
  }
  if (T < e.sac.until) return;
  // 의식 끝: 광신도는 사라지고 괴생명체가 핏웅덩이에서 기어 나옴
  e.summonedHorror = true; e.dead = true; e.cultInv = false;
  if (G.run) G.run.kills++;
  Codex.kill(e.kind);
  gainExp(G.player, e.exp);
  const h = createEnemy(C.into, G.floor);
  h.x = e.x; h.y = e.y; h.face = e.face;
  h.spawnT = h.data.spawnDur; h.cultInv = true;
  G.enemies.push(h);
  addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.7, color: '#b0182a', r: 1.6 });
  spawnParticles(e.x, e.y, { n: 24, color: ['#b0182a', '#5a0a1a', '#ff6a7a'], speed: 2.5, up: 2.5, size: 3, life: 0.9 });
  SFX.play('boom', 0.4); G.shake = Math.max(G.shake || 0, 0.25);
}

// ---------- 괴생명체 AI ----------
function horrorTargets() { const p = G.player; return [p].concat(p.minions || []).filter(u => !u.dead); }
function updateHorror(e, dt) {
  const H = e.data.horror, p = G.player, T = G.time;
  if (e.spawnT > 0) { e.spawnT -= dt; if (e.spawnT <= 0) { e.cultInv = false; addText(e, '끼에에엑!', '#d05a8a', false, -70); } return; }
  if (!e.hcd) {
    e.hcd = { claw: rand(0.3, 1), bite: H.bite.first, lunge: H.lunge.first + rand(0, 2), stab: H.stab.first + rand(0, 1.5), bind: H.bind.first + rand(0, 3) };
    if (!e.role) { G.horrorRoleN = (G.horrorRoleN || 0) + 1; e.role = G.horrorRoleN % 2 ? 'rush' : 'tent'; }   // 번갈아 돌격형·촉수형
  }
  if (e.rootT > 0) e.rootT -= dt;
  if (e.hact) { horrorTick(e, dt); return; }
  if (p.dead) return;
  for (const k in e.hcd) e.hcd[k] -= dt * chillMul(e);
  const d = dist(e, p), c = e.hcd;
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  // 묶인 플레이어에게 달려가 자폭 (부름 받은 괴생명체) · HP가 낮으면 붙었을 때 스스로 자폭
  if (e.boomCall && T < e.boomCall) {
    if (d <= H.boom.near) return horrorStartBoom(e);
    if (!(e.rootT > 0)) moveToward(e, p.x, p.y, dt * H.boom.spdMul, H.boom.near * 0.8);
    wolfSeparate(e); return;   // 자폭하러 갈 때는 뭉쳐도 됨
  }
  e.boomCall = 0;
  if (e.hp <= e.maxHp * H.boom.low && d <= H.boom.near) return horrorStartBoom(e);
  const can = [];
  const bindOk = !(p.rootT > 0) && T >= (G.horrorBindAt || 0) && bindFree();   // 묶기 공유: 사슬꾼 끌어당기기와 동시에 1개만 (tentacler.js)
  if (c.bind <= 0 && bindOk && d >= H.bind.min && d <= H.bind.max) can.push('bind');
  if (c.lunge <= 0 && d >= H.lunge.min && d <= H.lunge.max) can.push('lunge');
  if (c.stab <= 0 && d >= H.stab.min && d <= H.stab.max) can.push('stab');
  if (c.bite <= 0 && d <= H.bite.r * 0.85) can.push('bite');
  if (c.claw <= 0 && d <= H.claw.r * 0.8) can.push('claw');
  const pick = can.find(k => k !== e.lastK || k === 'claw');
  if (pick) { horrorDropTok(e); return ({ claw: horrorStartMelee, bite: horrorStartMelee, stab: horrorStartStab, lunge: horrorStartLunge, bind: horrorStartBind })[pick](e, pick); }
  horrorMove(e, dt, d);
}

// ---------- 포위 이동 (2026-12-17) ----------
// 뭉치지 않고 플레이어 둘레에 고르게 서서 압박. 조합 = 포위 + 뒤 잡기 + 치고 빠지기 + 역할(돌격형·촉수형) + 공격 차례(토큰)
//  · 뒤 잡기: 플레이어가 보는 쪽(공격 대상·이동 방향) 앞 ring.open 각도는 비우고 나머지 원호(옆·뒤)에 고르게 섬
//  · 역할: 돌격형 = 가까운 원(ring.rushR), 달려들기·물기 자주, 파고들기 우선 / 촉수형 = 먼 원(ring.tentR), 찌르기·묶기 자주
//  · 토큰: 한 번에 ring.tok마리만 원 안으로 파고들어 할퀴기·물기 → 때리면 바로 뒤로 빠져 원으로 돌아감(ring.backDur초)
//  수치 config wolf_horror.horror.ring · roles
function horrorCdMul(e, k) { const R = e.data.horror.roles[e.role || 'rush']; return (R && R[k]) || 1; }
function horrorActive() { return G.enemies.filter(o => !o.dead && o.data.horror && !(o.spawnT > 0) && !(o.hact && o.hact.k === 'boom') && !(o.boomCall > G.time)); }
// 플레이어가 보는 방향: 공격 대상 쪽 → 아니면 최근 이동 방향 → 아니면 그대로
function horrorFront(p) {
  const t = p.target && !p.target.dead ? p.target : null;
  if (t) return Math.atan2(t.y - p.y, t.x - p.x);
  const lp = G.horrorLastP; G.horrorLastP = { x: p.x, y: p.y };
  if (lp && Math.hypot(p.x - lp.x, p.y - lp.y) > 0.05) return Math.atan2(p.y - lp.y, p.x - lp.x);
  return G.horrorFrontA != null ? G.horrorFrontA : 0;
}
function horrorSlots() {
  const T = G.time; if (G.horrorSlotAt > T) return; G.horrorSlotAt = T + 0.25;
  const p = G.player, list = horrorActive(), n = list.length; if (!n) return;
  const R = list[0].data.horror.ring;
  // 보는 방향은 천천히 따라감 (휙휙 돌면 자리가 요동침)
  const want = horrorFront(p), cur = G.horrorFrontA != null ? G.horrorFrontA : want;
  let da = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)); da = clamp(da, -R.turn * 0.25, R.turn * 0.25);
  const front = G.horrorFrontA = cur + da;
  const back = front + Math.PI, arc = Math.PI * 2 - R.open * Math.PI / 180;   // 앞쪽 open도는 비움
  const rel = o => { const a = Math.atan2(o.y - p.y, o.x - p.x) - back; return Math.atan2(Math.sin(a), Math.cos(a)); };
  list.sort((a, b) => rel(a) - rel(b));                                    // 지금 순서를 지켜서 자리를 나눔 (서로 엇갈리지 않게)
  const sway = Math.sin(T * R.sway) * 0.25;                                // 살짝 좌우로 흔들리며 압박
  list.forEach((o, i) => { o.slotA = back + sway + (n === 1 ? 0 : (i / (n - 1) - 0.5) * Math.min(arc, (n - 1) * R.minStep)); });
  // 파고드는 차례: 근접 기술 준비된 애 중 돌격형 먼저, ring.tok마리 (혼자·둘이면 다 파고듦)
  G.horrorTok = (G.horrorTok || []).filter(o => list.includes(o) && o.tokUntil > T);
  const want2 = list.filter(o => !G.horrorTok.includes(o) && !(o.backUntil > T) && o.hcd && (o.hcd.claw <= 0 || o.hcd.bite <= 0)).sort((a, b) => (a.role === 'rush' ? 0 : 1) - (b.role === 'rush' ? 0 : 1));
  for (const o of want2) if (G.horrorTok.length < (n <= 2 ? n : R.tok)) { G.horrorTok.push(o); o.tokUntil = T + R.tokDur; }
}
function horrorDropTok(e) { if (G.horrorTok) G.horrorTok = G.horrorTok.filter(o => o !== e); e.tokUntil = 0; }
function horrorMove(e, dt, d) {
  const H = e.data.horror, R = H.ring, p = G.player, T = G.time;
  horrorSlots();
  if (e.rootT > 0) { horrorSpread(e); return; }
  if (e.backUntil > T) {                                                   // 치고 빠지기: 뒤로 휙 물러남
    const b = norm(e.x - p.x, e.y - p.y);
    if (b.l) moveToward(e, e.x + b.x, e.y + b.y, dt * R.backSpd, 0);
    e.face = faceFrom(p.x - e.x, p.y - e.y);
  } else if ((G.horrorTok || []).includes(e) || e.slotA == null) {         // 파고들기
    if (d > H.claw.r * 0.7) moveToward(e, p.x, p.y, dt, H.claw.r * 0.65);
  } else {
    const r = e.role === 'tent' ? R.tentR : R.rushR;
    let tx = p.x + Math.cos(e.slotA) * r, ty = p.y + Math.sin(e.slotA) * r;
    tx = clamp(tx, 0.6, CFG.MAP_W - 0.6); ty = clamp(ty, 0.6, CFG.MAP_H - 0.6);
    if (Math.hypot(tx - e.x, ty - e.y) > 0.25) moveToward(e, tx, ty, dt * (d < r - 0.8 ? 0.8 : 1), 0.2);
    e.face = faceFrom(p.x - e.x, p.y - e.y);                               // 움직여도 플레이어를 노려봄
  }
  horrorSpread(e);
}
// 괴생명체끼리는 ring.gap칸 넘게 떨어지려 함 (다른 몹과는 보통 겹침 방지)
function horrorSpread(e) {
  const gap = e.data.horror.ring.gap;
  for (const o of G.enemies) {
    if (o === e || o.dead) continue;
    const dx = e.x - o.x, dy = e.y - o.y, dd = Math.hypot(dx, dy) || 0.01, minD = o.data.horror ? gap : 0.7 * ((e.data.size + o.data.size) / 2);
    if (dd < minD) { const k = o.data.horror ? 0.12 : 0.5; e.x += dx / dd * (minD - dd) * k; e.y += dy / dd * (minD - dd) * k; }
  }
  clampToMap(e);
}
function horrorBegin(e, k, wind, extra) {
  e.hact = Object.assign({ k, t0: G.time, ph: 'wind', aim: { x: G.player.x, y: G.player.y } }, extra || {});
  e.curAtk = 'h_' + k; e.windupMax = wind; e.windupT = wind; e.atkFoe = G.player; e.atkSeq = (e.atkSeq || 0) + 1; e.aim = e.hact.aim;
  return e.hact;
}
function horrorEnd(e) {
  if (e.hact && e.hact.k === 'bind') bindDone(e);                          // 묶기 공유 해제 (다음 묶기는 2초 뒤)
  if (e.hact) { e.lastK = e.hact.k; if ((e.hact.k === 'claw' || e.hact.k === 'bite') && !e.dead) { const R = e.data.horror.ring; e.backUntil = G.time + R.backDur; horrorDropTok(e); } }   // 치고 빠지기
  e.hact = null; e.windupT = 0; e.curAtk = null;
}
// 기절·빙결로 끊김 (ai.js cancelWindup). 자폭은 안 끊김, 묶기는 풀림
function horrorCancel(e) {
  const a = e.hact; if (!a || a.k === 'boom') return;
  if (a.k === 'bind' && a.ph === 'hold') horrorRelease(e);
  horrorEnd(e); e.anim = null;
}

// 할퀴기(평타) · 물기: 앞 부채꼴, 예고 끝에 판정
function horrorStartMelee(e, k) {
  const S = e.data.horror[k], key = k === 'bite' ? 'bite' : 'attack';
  e.hcd[k] = S.cd * horrorCdMul(e, k);
  horrorBegin(e, k, S.windup, { hitAt: G.time + S.windup, until: G.time + S.windup + S.rec });
  cultAnim(e, key, [[0, 1, S.windup], [2, 5, S.rec]]);
}
function horrorMeleeHit(e, k) {
  const H = e.data.horror, S = H[k], A = e.hact.aim, d = norm(A.x - e.x, A.y - e.y);
  SFX.play(k === 'bite' ? 'hit' : 'swing', 0.9);
  addEffect({ type: 'arc', x: e.x + d.x * 0.6, y: e.y + d.y * 0.6, max: 0.25, ang: Math.atan2((d.x + d.y) / 2, d.x - d.y), r: S.r * 0.8, color: k === 'bite' ? '#ff3a5a' : '#c77aff' });
  let hit = false;
  for (const u of horrorTargets()) if (wolfInCone(e, u, A, S.r * H.hit, S.arc)) { applyHit(e, u, S.mult); hit = true; }
  if (k === 'bite' && hit) {                            // 물기: 피를 빨아 회복
    const n = Math.round(e.maxHp * S.heal); e.hp = Math.min(e.maxHp, e.hp + n); addText(e, '+' + n, '#ff6a7a');
    spawnParticles(e.x + d.x * 0.8, e.y + d.y * 0.8, { n: 8, color: ['#b0182a', '#ff3a4a'], speed: 2, up: 1.5, life: 0.4 });
  }
}

// 촉수 찌르기: 직선 띠 (중거리)
function horrorStartStab(e) {
  const S = e.data.horror.stab;
  e.hcd.stab = S.cd * horrorCdMul(e, 'stab');
  horrorBegin(e, 'stab', S.windup, { hitAt: G.time + S.windup, until: G.time + S.windup + S.rec });
  cultAnim(e, 'tentacle', [[0, 0, S.windup], [1, 4, S.rec]]);
}
function horrorStabHit(e) {
  const H = e.data.horror, S = H.stab, a = e.hact, d = norm(a.aim.x - e.x, a.aim.y - e.y);
  a.d = d; a.shownUntil = G.time + 0.25;
  SFX.play('swing', 0.8); G.shake = Math.max(G.shake || 0, 0.08);
  spawnParticles(e.x + d.x * S.len, e.y + d.y * S.len, { n: 8, color: ['#6a2a5a', '#c77aff', '#2a0a1a'], speed: 2.5, up: 1.5, life: 0.4 });
  for (const u of horrorTargets()) if (wolfSegDist(e.x, e.y, e.x + d.x * S.len, e.y + d.y * S.len, u) <= S.w * H.hit + 0.25) applyHit(e, u, S.mult);
}

// 달려들기: 띠 예고 → 빠르게 돌진하며 경로에 닿으면 1번 베기
function horrorStartLunge(e) {
  const L = e.data.horror.lunge;
  e.hcd.lunge = L.cd * horrorCdMul(e, 'lunge');
  horrorBegin(e, 'lunge', L.windup);
  cultAnim(e, 'lunge', [[0, 1, L.windup], [2, 5, L.dist / L.speed + L.rec]]);
}
function horrorLungeTick(e, a, dt) {
  const H = e.data.horror, L = H.lunge, T = G.time, p = G.player;
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, a.t0 + e.windupMax - T);
    if (T < a.t0 + e.windupMax * 0.7) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
    if (T >= a.t0 + e.windupMax) { a.ph = 'dash'; e.windupT = 0; a.d = norm(a.aim.x - e.x, a.aim.y - e.y); if (!a.d.l) a.d = { x: e.face, y: 0 }; a.went = 0; a.hit = new Set(); SFX.play('swing', 0.9); }
    return;
  }
  if (a.ph === 'dash') {
    const step = Math.min(L.speed * dt, L.dist - a.went), ox = e.x, oy = e.y;
    e.x += a.d.x * step; e.y += a.d.y * step; clampToMap(e); if (typeof resolveObstacles === 'function') resolveObstacles(e, 0.35);
    const moved = Math.hypot(e.x - ox, e.y - oy); a.went += step;
    if (Math.random() < 0.6) spawnParticles(e.x, e.y, { n: 1, color: ['#3a1a2a', '#6a2a5a'], speed: 0.8, up: 0.6, life: 0.3 });
    for (const u of horrorTargets()) if (!a.hit.has(u) && dist(e, u) <= L.w * H.hit + 0.55) { a.hit.add(u); applyHit(e, u, L.mult); }
    if (a.went >= L.dist - 1e-3 || moved < step * 0.3) { a.ph = 'rec'; a.until = T + L.rec; }
    return;
  }
  if (T >= a.until) horrorEnd(e);
}

// 촉수 묶기: 경고선 → 촉수가 뻗음 → 맞으면 묶임(이동 불가, 처음 lock초는 구르기도 불가) → 주변 괴생명체에게 자폭 신호
function horrorStartBind(e) {
  const B = e.data.horror.bind;
  e.hcd.bind = B.cd * horrorCdMul(e, 'bind'); G.horrorBindAt = G.time + B.gap; bindTake(e);
  horrorBegin(e, 'bind', B.windup, { len: 0 });
  cultAnim(e, 'bind', [[0, 1, B.windup], [2, 3, B.len / B.speed + 0.1], [4, 4, B.dur + 0.4]]);
}
function horrorBindTick(e, a, dt) {
  const H = e.data.horror, B = H.bind, p = G.player, T = G.time;
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, a.t0 + e.windupMax - T);
    if (T < a.t0 + e.windupMax * 0.7) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
    if (T >= a.t0 + e.windupMax) { a.ph = 'out'; e.windupT = 0; a.d = norm(a.aim.x - e.x, a.aim.y - e.y); if (!a.d.l) a.d = { x: e.face, y: 0 }; SFX.play('swing', 0.6); }
    return;
  }
  if (a.ph === 'out') {
    a.len = Math.min(B.len, a.len + B.speed * dt);
    const tip = { x: e.x + a.d.x * a.len, y: e.y + a.d.y * a.len };
    if (!p.dead && wolfSegDist(e.x, e.y, tip.x, tip.y, p) <= B.w * H.hit + 0.25 && dist(e, p) <= a.len + 0.3) {
      const free = p.invulnT > 0 || p.blocking || p.rootT > 0;   // 구르기·막기면 안 묶임
      applyHit(e, p, B.mult);
      if (!free && !p.dead && !(e.stunT > 0)) {
        a.ph = 'hold'; a.until = T + B.dur; a.tgt = p;
        p.rootT = Math.max(p.rootT || 0, B.dur); p.bindBy = e; p.bindLockT = T + B.lock; p.moveTarget = null;
        addText(p, '촉수에 묶임!', '#d05a8a', true, -54);
        SFX.play('block', 0.6); G.shake = Math.max(G.shake || 0, 0.15); hitStop(0.04);
        horrorCallBoom(e, p);
        return;
      }
      a.ph = 'back';
      return;
    }
    if (a.len >= B.len) a.ph = 'back';
    return;
  }
  if (a.ph === 'hold') {                                // 촉수로 붙잡고 있음 (플레이어가 구르면 rootT가 0이 되어 풀림)
    a.len = dist(e, p);
    if (p.dead || !(p.rootT > 0) || p.bindBy !== e || T >= a.until) { horrorRelease(e); a.ph = 'back'; }
    return;
  }
  if (a.ph === 'back') {
    a.len = Math.max(0, (a.len || 0) - B.speed * 1.5 * dt);
    if (a.len <= 0) { horrorEnd(e); e.anim = null; }
  }
}
function horrorRelease(e) {
  const p = G.player;
  if (p.bindBy === e) { p.bindBy = null; p.bindLockT = 0; p.rootT = Math.min(p.rootT || 0, 0.05); }
}
// 묶이면 가까운 괴생명체 몇 마리가 달려와 자폭
function horrorCallBoom(src, p) {
  const B = src.data.horror.boom;
  const list = G.enemies.filter(o => o !== src && !o.dead && o.data.horror && !(o.spawnT > 0) && !(o.hact && o.hact.k === 'boom') && dist(o, p) <= B.callR)
    .sort((a, b) => dist(a, p) - dist(b, p)).slice(0, B.call);
  for (const o of list) {
    if (o.hact) horrorCancel(o);
    o.boomCall = G.time + B.chase;
    addText(o, '!!', '#ff4a5a', true, -70);
  }
}

// 자폭: 배가 부풀어 오름(원 예고) → 폭발, 본인은 죽음
function horrorStartBoom(e) {
  const B = e.data.horror.boom;
  e.boomCall = 0;
  horrorBegin(e, 'boom', B.windup, { at: { x: e.x, y: e.y }, hitAt: G.time + B.windup });
  cultAnim(e, 'explode', [[0, 2, B.windup]]);
  addText(e, '부풀어 오른다!', '#ff6a3a', false, -70);
}
function horrorBoomTick(e, a) {
  const H = e.data.horror, B = H.boom, T = G.time;
  e.windupT = Math.max(0, a.hitAt - T);
  if (T < a.hitAt) { if (Math.random() < 0.3) spawnParticles(e.x, e.y, { n: 1, color: ['#ff6a3a', '#b0182a'], speed: 1, up: 1.5, life: 0.3 }); return; }
  // 펑
  G.shake = Math.max(G.shake || 0, 0.35); hitStop(0.06); SFX.play('boom', 0.9);
  addEffect({ type: 'explosion', x: e.x, y: e.y, max: 0.45, color: '#ff3a4a', r: B.r });
  addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#ff8a3a', r: B.r * 1.1 });
  spawnParticles(e.x, e.y, { n: 36, color: ['#b0182a', '#ff3a4a', '#5a0a1a', '#ff8a3a'], speed: 4.5, up: 4, size: 4, life: 0.9 });
  if (SPRITES[e.kind + '_explode']) addEffect({ type: 'sheet', x: e.x, y: e.y, max: 0.35, kind: e.kind, anim: 'explode', face: e.face, from: 3 });
  for (const u of horrorTargets()) if (dist(e, u) <= B.r * H.hit + 0.3) applyHit(e, u, B.mult, { pctHp: B.pctHp });   // 플레이어는 최소 최대 HP의 pctHp
  horrorEnd(e); e.cultInv = false; e.selfBoom = true;
  e.hp = 0; onDeath(e, null);
}

function horrorTick(e, dt) {
  const a = e.hact, T = G.time, p = G.player;
  if (a.k === 'boom') return horrorBoomTick(e, a);
  if (a.k === 'lunge') return horrorLungeTick(e, a, dt);
  if (a.k === 'bind') return horrorBindTick(e, a, dt);
  // 할퀴기·물기·촉수 찌르기
  if (!a.fired) {
    e.windupT = Math.max(0, a.hitAt - T);
    if (T < a.hitAt - 0.2) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
    if (T >= a.hitAt) { a.fired = true; e.windupT = 0; if (a.k === 'stab') horrorStabHit(e); else horrorMeleeHit(e, a.k); }
  } else if (T >= a.until) horrorEnd(e);
}

// 죽을 때: 붙잡고 있던 촉수 풀림 (combat.js onDeath)
function horrorDeath(e) { if (e.hact && e.hact.k === 'bind' && e.hact.ph === 'hold') horrorRelease(e); if (e.hact && e.hact.k === 'bind') bindDone(e); e.hact = null; }

// 오토가 볼 위협 (ai.js findThreat)
function horrorThreat(e, p) {
  const a = e.hact, H = e.data.horror, T = G.time;
  if (!a || e.dead || e.stunT > 0 || e.frozenT > 0) return null;
  if ((a.k === 'claw' || a.k === 'bite') && !a.fired && wolfInCone(e, p, a.aim, H[a.k].r + 0.4, H[a.k].arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  const band = (len, w, extra) => { const d = norm(a.aim.x - e.x, a.aim.y - e.y); return wolfSegDist(e.x, e.y, e.x + d.x * len, e.y + d.y * len, p) <= w + extra; };
  if (a.k === 'stab' && !a.fired && band(H.stab.len, H.stab.w, 0.45)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (a.k === 'lunge' && a.ph === 'wind' && band(H.lunge.dist + 0.5, H.lunge.w, 0.5)) return { kind: 'melee', src: e, eta: a.t0 + e.windupMax - T + dist(e, p) / H.lunge.speed };
  if (a.k === 'bind' && a.ph === 'wind' && band(H.bind.len, H.bind.w, 0.45)) return { kind: 'melee', src: e, eta: a.t0 + e.windupMax - T + dist(e, p) / H.bind.speed };
  if (a.k === 'boom' && dist(p, a.at) <= H.boom.r + 0.5) return { kind: 'aoe', src: a, away: a.at, eta: a.hitAt - T };
  return null;
}

// ---------- 그리기 ----------
// 바닥 예고 (render.js drawGround)
function drawCultGround(ctx) {
  const T = G.time;
  const pur = al => `rgba(200,60,150,${al})`, red = al => `rgba(255,50,60,${al})`, dbg = 'rgba(80,220,255,0.9)';
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.sac) {                                        // 번제: 발밑 핏빛 원이 커짐
      const k = clamp((T - e.sac.t0) / e.data.cultist.sacDur, 0, 1);
      isoEllipse(ctx, e.x, e.y, 0.4 + 0.9 * k, `rgba(140,10,30,${0.25 + 0.3 * k})`, `rgba(255,40,60,${0.5 + 0.4 * Math.sin(T * 18)})`, 2);
      continue;
    }
    if (e.spawnT > 0 && e.data.horror) { isoEllipse(ctx, e.x, e.y, 1.3, 'rgba(110,8,24,0.45)', null); continue; }
    const a = e.hact, H = e.data.horror; if (!a || !H) continue;
    if ((a.k === 'claw' || a.k === 'bite') && !a.fired) {
      const S = H[a.k], k = clamp(1 - (a.hitAt - T) / Math.max(0.1, e.windupMax), 0, 1), c = a.k === 'bite' ? red : pur;
      wolfCone(ctx, e, a.aim, S.r, S.arc, c(0.1 + 0.16 * k), c(0.75));
      wolfCone(ctx, e, a.aim, S.r * k, S.arc, c(0.22), null);
      if (WOLF_DEBUG) wolfCone(ctx, e, a.aim, S.r * H.hit, S.arc, null, dbg);
    }
    if (a.k === 'stab' && !a.fired) {
      const d = norm(a.aim.x - e.x, a.aim.y - e.y), k = clamp(1 - (a.hitAt - T) / Math.max(0.1, e.windupMax), 0, 1);
      wolfBand(ctx, e.x, e.y, d, H.stab.len, H.stab.w, pur(0.1 + 0.14 * k), pur(0.8));
      wolfBand(ctx, e.x, e.y, d, H.stab.len * k, H.stab.w * 0.4, pur(0.35), null);
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, d, H.stab.len, H.stab.w * H.hit + 0.25, null, dbg);
    }
    if (a.k === 'lunge' && a.ph === 'wind') {
      const d = norm(a.aim.x - e.x, a.aim.y - e.y), k = clamp((T - a.t0) / e.windupMax, 0, 1);
      wolfBand(ctx, e.x, e.y, d, H.lunge.dist, H.lunge.w, red(0.1 + 0.12 * k), red(0.8));
      wolfBand(ctx, e.x, e.y, d, H.lunge.dist * k, H.lunge.w, red(0.22), null);
    }
    if (a.k === 'bind' && a.ph === 'wind') {            // 촉수 경고선 (후반 30%는 진하게 = 방향 고정)
      const d = norm(a.aim.x - e.x, a.aim.y - e.y), k = clamp((T - a.t0) / e.windupMax, 0, 1), locked = T >= a.t0 + e.windupMax * 0.7;
      wolfBand(ctx, e.x, e.y, d, H.bind.len, H.bind.w, pur(0.08 + 0.12 * k), locked ? pur(0.95) : pur(0.55));
      wolfBand(ctx, e.x, e.y, d, H.bind.len * k, H.bind.w * 0.35, pur(0.35), null);
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, d, H.bind.len, H.bind.w * H.hit + 0.25, null, dbg);
    }
    if (a.k === 'boom') {                               // 자폭 원: 점점 차오르고 깜빡임이 빨라짐
      const k = clamp((T - a.t0) / Math.max(0.1, a.hitAt - a.t0), 0, 1), fl = 0.5 + 0.5 * Math.sin(T * (10 + 30 * k));
      isoEllipse(ctx, a.at.x, a.at.y, H.boom.r, red(0.1 + 0.15 * k + 0.08 * fl), red(0.9), 3);
      isoEllipse(ctx, a.at.x, a.at.y, H.boom.r * k, red(0.3));
      if (WOLF_DEBUG) isoEllipse(ctx, a.at.x, a.at.y, H.boom.r * H.hit + 0.3, null, dbg, 2);
    }
  }
}
// 촉수 (유닛 위): 묶기 뻗음·붙잡음·되감기, 찌르기 잔상
function drawCultTop(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.horror || !e.hact) continue;
    const a = e.hact, H = e.data.horror;
    const mouth = ISO.toScreen(e.x, e.y), hY = (SPRITE_H[e.kind] || 100) * 0.55;
    const m = { x: mouth.x + e.face * 21, y: mouth.y - hY };
    if (a.k === 'bind' && (a.ph === 'out' || a.ph === 'hold' || a.ph === 'back') && a.d) {
      let tip;
      if (a.ph === 'hold') { const q = ISO.toScreen(G.player.x, G.player.y); tip = { x: q.x, y: q.y - 26 }; }
      else { const q = ISO.toScreen(e.x + a.d.x * a.len, e.y + a.d.y * a.len); tip = { x: q.x, y: q.y - 20 }; }
      drawTentacle(ctx, m, tip, T, a.ph === 'hold');
      if (a.ph === 'hold') {                            // 몸에 감긴 고리
        ctx.save(); ctx.strokeStyle = '#5a1a4a'; ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(tip.x, tip.y + 6 + i * 9, 16, 6, 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.strokeStyle = '#c77aff'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(tip.x, tip.y + 5 + i * 9, 16, 6, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
      }
    }
    if (a.k === 'stab' && a.fired && a.d && T < a.shownUntil) {
      const q = ISO.toScreen(e.x + a.d.x * H.stab.len, e.y + a.d.y * H.stab.len);
      ctx.save(); ctx.globalAlpha = clamp((a.shownUntil - T) / 0.25, 0, 1);
      drawTentacle(ctx, m, { x: q.x, y: q.y - 20 }, T, false);
      ctx.restore();
    }
  }
}
function drawTentacle(ctx, a, b, T, tight) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = 14;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, w = Math.sin(k * Math.PI) * (tight ? 3 : 7) * Math.sin(T * 14 - k * 9);
    pts.push({ x: a.x + dx * k + nx * w, y: a.y + dy * k + ny * w, r: 6 * (1 - k * 0.65) });
  }
  ctx.save(); ctx.lineCap = 'round';
  for (const [col, add] of [['#1a0812', 2.5], ['#5a1a4a', 0], ['#9a4a8a', -3.5]]) {
    for (let i = 0; i < N; i++) { const p = pts[i], q = pts[i + 1]; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, p.r * 2 + add); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
  }
  ctx.fillStyle = '#e0a0d0';                               // 빨판
  for (let i = 2; i < N; i += 2) { const p = pts[i]; ctx.beginPath(); ctx.arc(p.x + nx * p.r * 0.4, p.y + ny * p.r * 0.4, Math.max(1, p.r * 0.35), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
