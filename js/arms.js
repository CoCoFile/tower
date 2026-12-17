// ============================================================
// arms.js — 기예 분류 · 무구 세트 (2026-12-17)
//  무구 장신구(검·창·도끼·망치·방패) 1개 = 떠도는 무기 1자루. 평소엔 안 보이고, 쿨이 다 되면 5칸 안 가장 가까운 적 곁에 나타나 공격하고 사라짐
//  피해 = 물리 (ATK 기준, 적 방어 적용, 화기·냉기·뇌기 보너스 없음). 레벨·숙련 배율(fxLv)은 무구 피해에만. 쿨·범위·기절·수는 고정
//  쿨 단축: 평타 적중 -0.3초 · 스킬 적중 -1초(스킬 한 번에 1번) · 공명(2세트) 무구 하나가 공격할 때마다 다른 무구 -0.5초
//  수치 config.js ARMS · CRAFT_LINES.arms. 그림은 장신구 아이콘을 키워 씀 (assets/items/arms_*.png)
//  p.arms = { sword: { cd, max, lastMaster }, ... }   G.armsFx = 그릴 무기·섬광
// ============================================================
const ARMS_KEYS = ['sword', 'spear', 'axe', 'hammer', 'shield'];
const ARMS_IMG = {};
function armsImg(key) {
  const id = ARMS.w[key] ? ARMS.w[key].id : key;
  if (!ARMS_IMG[id]) { const im = new Image(); im.src = vurl(`assets/items/${id}.png`); ARMS_IMG[id] = im; }
  return ARMS_IMG[id];
}
function armsOwned(p) { return ARMS_KEYS.filter(k => hasFx(p, ARMS.w[k].fx)); }
function armsState(p, k) {
  const A = p.arms || (p.arms = {});
  return A[k] || (A[k] = { cd: ARMS.w[k].cd * 0.5, max: ARMS.w[k].cd, lastMaster: -9 });   // 처음 얻으면 절반 쿨부터
}
// 무구 피해 배율 = 그 무기 장신구의 레벨·숙련 × 세트 4·6단계
function armsMul(p, k) { const t = comboTier(p, 'arms'); return fxLv(p, ARMS.w[k].fx) * (1 + (t >= 2 ? ARMS.tierUp : 0) + (t >= 3 ? ARMS.tierUp : 0)); }
function armsFoe(e) { return e && !e.dead && !e.cultInv && !e.submerged && !e.hidden && !(e.spawnT > 0) && !e.data.totemInv; }
function armsTarget(p, except) {
  let best = null, bd = ARMS.range;
  for (const e of G.enemies) { if (!armsFoe(e) || e === except) continue; const d = dist(p, e); if (d <= bd) { bd = d; best = e; } }
  return best;
}
// 한 대 맞히기 (물리). 숫돌이면 내 치명 확률로 치명, 치명 피해 +30%
function armsHit(p, e, mult, fxRef) {
  if (!armsFoe(e)) return false;
  const wh = fxLv(p, 'armsWhet'), crit = wh > 0 && Math.random() < (p.crit || 0);
  const was = e.dead;
  applyHit(p, e, mult, { fx: true, arms: true, noCrit: !crit, forceCrit: crit, critDmg: crit ? ARMS.whetCrit * wh : 0 });
  if (hasFx(p, 'armsDuel') && !e.dead) {                                   // 결투자의 표식
    if (!(e.duelT > G.time)) addText(e, '표식', '#a9c4d6', false, -40);
    e.duelT = G.time + ARMS.duelDur; e.duelK = fxLv(p, 'armsDuel');
  }
  if (fxRef && crit) fxRef.crit = true;
  return !was && e.dead;                                                   // 이번에 쓰러뜨렸나
}
function armsFlash(x, y, crit, big) {
  G.armsFx.push({ flash: true, x, y, t0: G.time, dur: 0.18, crit });
  spawnParticles(x, y, { n: big ? 10 : 6, color: crit ? ['#fff2a0', '#ffd23f', '#ffffff'] : ['#ffffff', '#bfe4ff', '#7fc4ff'], speed: 2.4, up: 1.6, size: 2, life: 0.35 });
  G.shake = Math.max(G.shake || 0, big ? 0.14 : 0.05);
}

// 무기 하나 공격: 나타남(0.1) → 동작(0.2, 이때 판정) → 사라짐(0.2)
//  o: { depth(열쇠 연쇄), master(백병의 주인), from:{x,y}(어디서 날아오나) }
function armsStrike(p, k, t, o) {
  o = o || {};
  const W = ARMS.w[k], T = G.time;
  const d0 = norm(t.x - p.x, t.y - p.y), d = d0.l ? d0 : { x: 1, y: 0 };
  const fx = { key: k, x: t.x, y: t.y, d, t0: T, dur: 0.5, px: p.x, py: p.y, bright: !!o.master, from: o.from || null };
  G.armsFx.push(fx);
  if (comboTier(p, 'arms') >= 1) {                                         // 공명: 다른 무구 쿨 -0.5초
    for (const k2 of armsOwned(p)) if (k2 !== k) { const s = armsState(p, k2); s.cd = Math.max(0, s.cd - ARMS.resonance); }
    G.armsFx.push({ reso: true, x: p.x, y: p.y, t0: T, dur: 0.3 });
  }
  SFX.play('swing', 0.5);
  G.delayed.push({ t: 0.28, fn: () => {
    if (p.dead) return;
    const mul = W.mult * armsMul(p, k), ox = fx.x, oy = fx.y;
    let killed = false;
    const hitList = [];
    if (k === 'sword') {                                                   // 대상 앞에서 1.5칸 부채꼴 (나→대상 방향)
      const cx = ox - d.x * 0.6, cy = oy - d.y * 0.6, half = W.arc / 2 * Math.PI / 180;
      for (const e of G.enemies) { if (!armsFoe(e)) continue; const v = norm(e.x - cx, e.y - cy); if (v.l <= W.r + 0.3 && (v.l < 0.4 || Math.acos(clamp(v.x * d.x + v.y * d.y, -1, 1)) <= half)) hitList.push(e); }
    } else if (k === 'spear') {                                            // 대상을 관통하는 직선 3칸
      const sx = ox - d.x * 0.8, sy = oy - d.y * 0.8;
      for (const e of G.enemies) if (armsFoe(e) && wolfSegDist(sx, sy, sx + d.x * W.len, sy + d.y * W.len, e) <= W.w + 0.25) hitList.push(e);
    } else if (k === 'axe' || k === 'hammer') {                            // 대상 주변 원
      for (const e of G.enemies) if (armsFoe(e) && Math.hypot(e.x - ox, e.y - oy) <= W.r + 0.25) hitList.push(e);
    } else if (k === 'shield') {                                           // 내 옆에서 대상까지 돌진 경로
      for (const e of G.enemies) if (armsFoe(e) && wolfSegDist(fx.px, fx.py, ox, oy, e) <= W.w + 0.3) hitList.push(e);
      p.armsShieldT = ARMS.shieldDur;
    }
    if (!hitList.length && armsFoe(t)) hitList.push(t);
    for (const e of hitList) {
      const kd = armsHit(p, e, mul, fx);
      if (kd) killed = true;
      if (!e.dead && k === 'hammer') { const st = W.stun * (e.data.boss ? CFG.BOSS_STUN_MUL : 1); e.stunT = Math.max(e.stunT || 0, st); e.windupT = 0; }
      if (!e.dead && k === 'shield' && !e.data.totem) { const v = norm(e.x - p.x, e.y - p.y), kb = W.kb * (e.data.boss ? 0.5 : 1); e.kbT = 0.15; e.kbVx = v.x * kb / 0.15; e.kbVy = v.y * kb / 0.15; }
    }
    armsFlash(ox, oy, fx.crit, k === 'hammer');
    if (k === 'hammer') { addEffect({ type: 'ring', x: ox, y: oy, max: 0.35, color: '#bfe4ff', r: W.r + 0.3 }); fx.crack = true; SFX.play('rock', 0.6); }
    else SFX.play('hit', 0.6);
    // 무기고의 열쇠: 처치하면 사라지지 않고 바로 다음 적에게 (한 번 공격에 최대 3회)
    const depth = o.depth || 0;
    if (killed && hasFx(p, 'armsKey') && depth < ARMS.keyChain) {
      const nx = armsTarget(p, t);
      if (nx) { fx.dur = 0.3; SFX.play('block', 0.5); G.delayed.push({ t: 0.06, fn: () => { if (armsFoe(nx)) armsStrike(p, k, nx, { depth: depth + 1, from: { x: ox, y: oy } }); } }); }
    }
  } });
}

// 일제 공격 (8세트): 모든 무구가 적 하나 위 하늘에 원형으로 → 잠깐 멈춤 → 동시에 내리꽂힘
function armsVolley(p) {
  const keys = armsOwned(p); if (!keys.length) return false;
  let t = null;
  for (const e of G.enemies) if (armsFoe(e) && e.data.boss && dist(p, e) <= ARMS.range) { t = e; break; }
  t = t || armsTarget(p); if (!t) return false;
  const fx = { volley: true, keys, x: t.x, y: t.y, t0: G.time, dur: 1.05 };
  G.armsFx.push(fx);
  addText(p, '일제 공격!', '#a9c4d6', true, -56);
  SFX.play('charge', 0.6);
  G.delayed.push({ t: 0.7, fn: () => {
    if (p.dead) return;
    const tx = armsFoe(t) ? t.x : fx.x, ty = armsFoe(t) ? t.y : fx.y; fx.x = tx; fx.y = ty;
    for (const k of keys) {
      const m = armsMul(p, k);
      if (armsFoe(t)) armsHit(p, t, ARMS.w[k].mult * m * ARMS.volleyMul, fx);
      for (const e of G.enemies) if (armsFoe(e) && Math.hypot(e.x - tx, e.y - ty) <= ARMS.volleyR + 0.25) armsHit(p, e, ARMS.volleyWave * m, fx);
    }
    G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.06); SFX.play('boom', 0.8);
    addEffect({ type: 'ring', x: tx, y: ty, max: 0.5, color: '#bfe4ff', r: ARMS.volleyR + 0.3 });
    addEffect({ type: 'ring', x: tx, y: ty, max: 0.35, color: '#ffffff', r: ARMS.volleyR * 0.6 });
    spawnParticles(tx, ty, { n: 30, color: ['#ffffff', '#bfe4ff', '#7fc4ff', '#a9c4d6'], speed: 4, up: 3, size: 3, life: 0.7 });
    fx.crack = true;
  } });
  return true;
}

function updateArms(p, dt) {
  if (!G.armsFx) G.armsFx = [];
  const T = G.time;
  G.armsFx = G.armsFx.filter(f => T - f.t0 < f.dur + 0.05);
  if (p.dead || !p.accs) return;
  const keys = armsOwned(p); if (!keys.length) return;
  for (const k of keys) {
    const s = armsState(p, k);
    if (s.cd > 0) { s.cd -= dt; if (s.cd <= 0) { s.cd = 0; s.flashT = T; } }
    if (s.cd <= 0) { const t = armsTarget(p); if (t) { s.cd = s.max; armsStrike(p, k, t); } }   // 적이 없으면 준비된 채 기다림
  }
  if (comboTier(p, 'arms') >= 4) {                                         // 일제 공격 10초마다
    p.armsVolleyT = (p.armsVolleyT === undefined ? ARMS.volleyEvery * 0.5 : p.armsVolleyT) - dt;
    if (p.armsVolleyT <= 0 && armsVolley(p)) p.armsVolleyT = ARMS.volleyEvery;
    else if (p.armsVolleyT < 0) p.armsVolleyT = 0;                         // 적이 없으면 준비된 채 기다림
  }
}
// 평타 적중: 모든 무구 쿨 -0.3초 + 백병의 주인 (쿨이 가장 짧게 남은 무구가 즉시, 무구마다 1초에 1번)
function armsOnBasicHit(p, t) {
  const keys = armsOwned(p); if (!keys.length) return;
  for (const k of keys) { const s = armsState(p, k); s.cd = Math.max(0, s.cd - ARMS.basicCut); }
  if (hasFx(p, 'armsMaster') && armsFoe(t)) {
    const T = G.time, ok = keys.map(k => [k, armsState(p, k)]).filter(([, s]) => T - s.lastMaster >= ARMS.masterGap).sort((a, b) => a[1].cd - b[1].cd);
    if (ok.length) { ok[0][1].lastMaster = T; armsStrike(p, ok[0][0], t, { master: true, from: { x: p.x, y: p.y } }); }
  }
}
// 스킬 적중: 스킬 한 번에 1번, 모든 무구 쿨 -1초
function armsOnSkillHit(p) {
  if (p.armsCast === p.castId) return; p.armsCast = p.castId;
  for (const k of armsOwned(p)) { const s = armsState(p, k); s.cd = Math.max(0, s.cd - ARMS.skillCut); }
}

// ---------- 그리기 ----------
// 바닥: 방패 방어 원 (render.js drawGround)
function drawArmsGround(ctx) {
  const p = G.player; if (!p || p.dead || !(p.armsShieldT > 0)) return;
  const k = clamp(p.armsShieldT / ARMS.shieldDur, 0, 1), pul = 0.5 + 0.5 * Math.sin(G.time * 8);
  isoEllipse(ctx, p.x, p.y, 0.75, `rgba(127,196,255,${0.08 + 0.08 * k})`, `rgba(169,212,255,${0.45 + 0.35 * pul * k})`, 2);
}
// 무기·잔상·섬광 (render.js 유닛 위)
function drawArmsTop(ctx) {
  if (!G.armsFx || !G.armsFx.length) return;
  const T = G.time, S = (x, y) => ISO.toScreen(x, y);
  for (const f of G.armsFx) {
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    if (f.flash) {                                                         // 타격 섬광
      const s = S(f.x, f.y), r = 10 + 26 * k;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = f.crit ? '#fff2a0' : '#ffffff';
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(s.x + Math.cos(a) * rr, s.y - 30 + Math.sin(a) * rr * 0.8); } ctx.fill();
      ctx.restore(); continue;
    }
    if (f.reso) {                                                          // 공명: 내 몸에서 짧은 푸른 선
      const s = S(f.x, f.y);
      ctx.save(); ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = '#a9d4ff'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + f.t0 * 3, r0 = 14 + 24 * k, r1 = r0 + 10; ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r0, s.y - 30 + Math.sin(a) * r0 * 0.6); ctx.lineTo(s.x + Math.cos(a) * r1, s.y - 30 + Math.sin(a) * r1 * 0.6); ctx.stroke(); }
      ctx.restore(); continue;
    }
    if (f.volley) { drawArmsVolley(ctx, f, k); continue; }
    drawArmsWeapon(ctx, f, k);
  }
}
// 무기 그림 하나: tipAng = 날 끝이 가리킬 화면 각도 (아이콘은 날이 오른쪽 위 -45°)
function armsSprite(ctx, key, x, y, tipAng, alpha, bright, size) {
  const im = armsImg(key); if (!im.complete || !im.naturalWidth) return;
  const sz = size || 78;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(tipAng + Math.PI / 4);
  if (bright) { ctx.shadowColor = '#d8f0ff'; ctx.shadowBlur = 12; }
  ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
  ctx.restore();
}
function armsTrail(ctx, pts, alpha, w) {
  if (pts.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const q = i / pts.length;
    ctx.globalAlpha = alpha * q; ctx.strokeStyle = q > 0.7 ? '#e8f6ff' : '#7fc4ff'; ctx.lineWidth = (w || 6) * q;
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
  ctx.restore();
}
function drawArmsWeapon(ctx, f, k) {
  const tS = ISO.toScreen(f.x, f.y), T0 = { x: tS.x, y: tS.y - 30 };
  const dS = ISO.toScreen(f.x + f.d.x, f.y + f.d.y), u0 = norm(dS.x - tS.x, dS.y - tS.y), u = u0.l ? u0 : { x: 1, y: 0 }, ang = Math.atan2(u.y, u.x);
  // 단계: 나타남 0~0.2 · 동작 0.2~0.6 · 사라짐 0.6~1
  const ap = clamp(k / 0.2, 0, 1), at = clamp((k - 0.2) / 0.4, 0, 1), vn = clamp((k - 0.6) / 0.4, 0, 1);
  const alpha = (0.55 + 0.45 * ap) * (1 - vn);
  const ease = q => 1 - Math.pow(1 - q, 3);
  let x = T0.x, y = T0.y, tip = ang;
  const trail = [];
  if (f.key === 'sword') {                                                 // 위 → 아래 부채꼴, 반달 궤적
    const piv = { x: T0.x - u.x * 30, y: T0.y - u.y * 14 - 8 }, R = 34;
    const a0 = ang - 1.9, a1 = ang + 1.0, a = a0 + (a1 - a0) * ease(at);
    for (let i = 0; i <= 10; i++) { const q = i / 10, aa = a0 + (a - a0) * q; trail.push({ x: piv.x + Math.cos(aa) * R * 1.5, y: piv.y + Math.sin(aa) * R * 1.5 * 0.75 }); }
    if (at > 0 && vn < 1) armsTrail(ctx, trail, 0.75 * (1 - vn), 7);
    x = piv.x + Math.cos(a) * R * 0.75; y = piv.y + Math.sin(a) * R * 0.75 * 0.75; tip = a;
  } else if (f.key === 'spear') {                                          // 살짝 물러났다 직선 관통
    const back = at < 0.3 ? -12 * (at / 0.3) : -12 + 150 * ease((at - 0.3) / 0.7);
    x = T0.x - u.x * 70 + u.x * back; y = T0.y - u.y * 70 + u.y * back;
    if (at > 0.3) { const sx = T0.x - u.x * 82, sy = T0.y - u.y * 82; armsTrail(ctx, [{ x: sx, y: sy }, { x: (sx + x) / 2, y: (sy + y) / 2 }, { x, y }], 0.8 * (1 - vn), 4); }
  } else if (f.key === 'axe') {                                            // 대상 위에서 한 바퀴 반 회전, 회오리 궤적
    const spin = Math.PI * 3 * ease(at), cy = T0.y - 6;
    x = T0.x + Math.cos(spin) * 30; y = cy + Math.sin(spin) * 30 * 0.55; tip = spin + Math.PI / 2;
    for (let i = 0; i <= 14; i++) { const aa = spin - i * 0.18; trail.unshift({ x: T0.x + Math.cos(aa) * 44, y: cy + Math.sin(aa) * 44 * 0.55 }); }
    if (at > 0 && vn < 1) armsTrail(ctx, trail, 0.7 * (1 - vn), 6);
  } else if (f.key === 'hammer') {                                         // 솟았다가 내려찍기 + 바닥 금
    const up = at < 0.45 ? ease(at / 0.45) : 1 - Math.pow((at - 0.45) / 0.55, 2);
    x = T0.x + 8; y = T0.y + 10 - 95 * up; tip = -Math.PI / 2 + Math.PI * 0.85 * clamp((at - 0.45) / 0.55, 0, 1);
    if (at > 0.45 && at < 1) armsTrail(ctx, [{ x, y: y - 50 }, { x, y }], 0.6, 8);
    if (f.crack) {                                                         // 착지점 바닥 금
      ctx.save(); ctx.globalAlpha = 0.8 * (1 - vn); ctx.strokeStyle = '#2a3440'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(tS.x, tS.y); ctx.lineTo(tS.x + Math.cos(a) * 18, tS.y + Math.sin(a) * 9); ctx.lineTo(tS.x + Math.cos(a + 0.25) * 32, tS.y + Math.sin(a + 0.25) * 16); ctx.stroke(); }
      ctx.restore();
    }
  } else if (f.key === 'shield') {                                         // 내 옆에서 나타나 대상에게 돌진
    const pS = ISO.toScreen(f.px, f.py), st = { x: pS.x - u.y * 26, y: pS.y - 30 + u.x * 14 };
    const q = ease(at); x = st.x + (T0.x - u.x * 18 - st.x) * q; y = st.y + (T0.y - u.y * 10 - st.y) * q; tip = -Math.PI / 4;
    if (at > 0) armsTrail(ctx, [st, { x: (st.x + x) / 2, y: (st.y + y) / 2 }, { x, y }], 0.6 * (1 - vn), 14);
  }
  // 어디서 날아오나 (열쇠 연쇄·백병의 주인): 나타나는 동안 그 자리에서 날아옴
  if (f.from && ap < 1) {
    const fS = ISO.toScreen(f.from.x, f.from.y), q = ease(ap);
    const fx = fS.x + (x - fS.x) * q, fy = fS.y - 30 + (y - fS.y + 30) * q;
    armsTrail(ctx, [{ x: fS.x, y: fS.y - 30 }, { x: fx, y: fy }], 0.6, 5);
    x = fx; y = fy;
  }
  if (ap < 1) {                                                            // 나타남: 푸른 빛 점이 모임
    ctx.save(); ctx.fillStyle = '#bfe4ff';
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + f.t0, r = 26 * (1 - ap); ctx.globalAlpha = 0.8 * (1 - ap); ctx.fillRect(x + Math.cos(a) * r - 1.5, y + Math.sin(a) * r * 0.7 - 1.5, 3, 3); }
    ctx.restore();
  }
  if (vn > 0 && !f.dust) { f.dust = true; spawnParticles(f.x, f.y, { n: 6, color: ['#bfe4ff', '#7fc4ff', '#ffffff'], speed: 0.6, up: 2.6, size: 2, life: 0.5 }); }   // 사라짐: 푸른 가루
  armsSprite(ctx, f.key, x, y, tip, alpha * (0.85 + 0.15 * ap), f.bright, f.key === 'shield' ? 62 : 78);
}
function drawArmsVolley(ctx, f, k) {
  const tS = ISO.toScreen(f.x, f.y), n = f.keys.length, T = k * f.dur;
  const ap = clamp(T / 0.3, 0, 1), fall = clamp((T - 0.55) / 0.15, 0, 1), vn = clamp((T - 0.75) / 0.3, 0, 1);
  if (ap < 1 || fall < 1) isoEllipse(ctx, f.x, f.y, ARMS.volleyR * (0.4 + 0.6 * ap), `rgba(127,196,255,${0.08 + 0.1 * ap})`, `rgba(191,228,255,${0.4 + 0.4 * Math.sin(T * 30) ** 2})`, 2);   // 떨어질 자리 예고
  f.keys.forEach((key, i) => {
    const a = i / n * Math.PI * 2 - Math.PI / 2;
    const hx = tS.x + Math.cos(a) * 64, hy = tS.y - 160 + Math.sin(a) * 22;
    const x = hx + (tS.x + Math.cos(a) * 14 - hx) * fall, y = hy + (tS.y - 18 - hy) * fall * fall;
    if (fall > 0 && fall < 1) armsTrail(ctx, [{ x: hx, y: hy }, { x, y }], 0.7, 6);
    armsSprite(ctx, key, x, y, Math.PI / 2, (0.4 + 0.6 * ap) * (1 - vn), true, key === 'shield' ? 58 : 74);   // 날 끝이 아래
  });
  if (f.crack && vn < 1) {
    ctx.save(); ctx.globalAlpha = 0.85 * (1 - vn); ctx.strokeStyle = '#2a3440'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(tS.x, tS.y); ctx.lineTo(tS.x + Math.cos(a) * 30, tS.y + Math.sin(a) * 15); ctx.lineTo(tS.x + Math.cos(a + 0.2) * 58, tS.y + Math.sin(a + 0.2) * 29); ctx.stroke(); }
    ctx.restore();
  }
}

// ---------- HUD: 버프 칸에 무구 쿨 (아래에서 위로 차오름, 다 차면 테두리 반짝) ----------
const ArmsHUD = {
  sig: '',
  update(p) {
    const el = document.getElementById('p-arms'); if (!el) return;
    const keys = p && !p.dead ? armsOwned(p) : [];
    const sig = keys.join(',');
    if (sig !== this.sig) {
      this.sig = sig;
      el.innerHTML = keys.map(k => `<div class="arm-ic" data-k="${k}"><img src="${vurl(`assets/items/${ARMS.w[k].id}.png`)}" alt=""><i></i></div>`).join('');
      el.classList.toggle('hidden', !keys.length);
    }
    if (!keys.length) return;
    for (const node of el.children) {
      const k = node.dataset.k, s = armsState(p, k), fill = 1 - clamp(s.cd / s.max, 0, 1);
      node.firstChild.nextSibling.style.height = Math.round((1 - fill) * 100) + '%';
      node.classList.toggle('ready', s.cd <= 0);
      node.classList.toggle('flash', G.time - (s.flashT || -9) < 0.35);
    }
  },
};
