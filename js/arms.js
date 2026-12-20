// ============================================================
// arms.js — 기예 분류 · 무구 세트 (2026-12-17 개편 3: 무기 4종 영웅, 스킬 한 방)
//  무구 장신구(장검·창·도끼·망치, 전부 영웅) 1개 = 떠도는 무기 1자루. 평소엔 안 보이고, 쿨이 끝나면 5칸 안 가장 가까운 적을
//  대상 주변 무작위 방향에서 덮쳐 스킬급 한 방 + 고유 효과(출혈·깊은 상처·둔화·기절)
//  피해 = 물리 (ATK 기준, 적 방어 적용, 화기·냉기·뇌기 보너스 없음). 레벨·숙련 배율(fxLv)은 피해(한 방·출혈·깊은 상처)에만.
//  둔화 수치·기절·경직·지속·쿨은 고정
//  쿨 단축: 평타 적중 -0.3초 · 스킬 적중 -1초(스킬 한 번에 1번) · 공명(2세트) 무구 하나가 공격할 때마다 다른 무구 -1.5초
//  4세트: 무구가 공격할 때마다 2초간 방어 +8 (최대 3중첩, 지속 갱신)
//  수치 config.js ARMS · CRAFT_LINES.arms. 그림은 장신구 아이콘을 키워 씀 (assets/items/arms_*.png)
//  p.arms = { sword: { cd, max, resoT }, ... }   G.armsFx = 그릴 무기·자국·금
// ============================================================
const ARMS_KEYS = ['sword', 'spear', 'axe', 'hammer'];
const ARMS_IMG = {};
function armsImg(key) {
  const id = ARMS.w[key] ? ARMS.w[key].id : key;
  if (!ARMS_IMG[id]) { const im = new Image(); im.src = vurl(`assets/items/${id}.png`); ARMS_IMG[id] = im; }
  return ARMS_IMG[id];
}
function armsOwned(p) { return ARMS_KEYS.filter(k => hasFx(p, ARMS.w[k].fx)); }
function armsState(p, k) {
  const A = p.arms || (p.arms = {});
  return A[k] || (A[k] = { cd: ARMS.w[k].cd * 0.5, max: ARMS.w[k].cd });   // 처음 얻으면 절반 쿨부터
}
// 무구 피해 배율 = 그 무기 장신구의 레벨·숙련
function armsMul(p, k) { return fxLv(p, ARMS.w[k].fx); }
// 지금 레벨의 실제 피해 % (아직 안 가졌으면 Lv1, 숙련 포함) — 카드 설명용
function armsPct(p, k, base) { const id = ARMS.w[k].id; let v = p ? fxLv(p, ARMS.w[k].fx) : 0; if (!v) v = p ? mastMul(p, ACC_BY_ID[id]) : 1; return Math.round(base * 100 * (v || 1)); }
function armsFoe(e) { return e && !e.dead && !e.cultInv && !e.submerged && !e.hidden && !(e.spawnT > 0); }
function armsTarget(p, except) {
  const bt = bondArmsTarget(p, except); if (bt) return bt;                 // 불꽃 담금쇠 연결: 화상이 가장 많은 적 먼저
  let best = null, bd = ARMS.range;
  for (const e of G.enemies) { if (!armsFoe(e) || e === except) continue; const d = dist(p, e); if (d <= bd) { bd = d; best = e; } }
  return best;
}
// 한 대 맞히기 (물리, 치명 없음)
function armsHit(p, e, mult, k) {
  if (!armsFoe(e)) return false;
  const was = e.dead;
  applyHit(p, e, mult * bondArmsMul(p, e), { fx: true, arms: true, noCrit: true });   // 불꽃 담금쇠 연결: 화상 5 이상 +20%
  bondOnArmsHit(p, e, k);                                                  // 결속: 화상 2 · 한기 2 · 과부하 무구 낙뢰
  return !was && e.dead;
}

// ---------- 무기 하나 공격 (2026-12-17 개편 2: 대상 기준 무작위 방향에서 덮침, 크게) ----------
//  대상 주변 360° 중 무작위 방향 θ에서 나타나 대상을 가로질러 휘두르고 사라짐. 직전 무구와 60° 안쪽이면 다시 뽑음
//  나타남 0.08 → 휘두름 0.12(앞부분에서 가속) → 끝자세 0.06 → 사라짐 0.2. 판정은 궤적이 대상을 지나는 순간(hitAt)
//  대상 = 5칸(ARMS.range) 안 가장 가까운 적, 헛스윙 대기 없음
const ARMS_T = { appear: 0.08, swing: 0.12, hold: 0.06, vanish: 0.2,
  hitAt: { sword: 0.6, spear: 0.76, axe: 0.4, hammer: 1.0 } };   // 휘두름 구간 중 판정 시점 비율
function armsTheta() {
  let th = 0;
  for (let i = 0; i < 12; i++) {
    th = Math.random() * Math.PI * 2;
    const last = G.armsLastTh; if (last == null) break;
    if (Math.abs(Math.atan2(Math.sin(th - last), Math.cos(th - last))) >= Math.PI / 3) break;   // 60° 안쪽이면 다시
  }
  G.armsLastTh = th; return th;
}
// 판정: f = { key, tx, ty(대상 자리), th(등장 방향), sg(검·도끼 도는 방향 ±1) }
function armsArea(f) {
  const k = f.key, W = ARMS.w[k], out = [], ux = Math.cos(f.th), uy = Math.sin(f.th), body = 0.3;
  for (const e of G.enemies) {
    if (!armsFoe(e)) continue;
    const vx = e.x - f.tx, vy = e.y - f.ty, l = Math.hypot(vx, vy);
    if (k === 'sword') {                                                   // 대상 중심 반지름 2칸, θ에서 sg 방향으로 200°
      if (l > W.r + body) continue;
      if (l < 0.5) { out.push(e); continue; }
      let da = (Math.atan2(vy, vx) - f.th) * f.sg; da = ((da % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (da <= W.arc * Math.PI / 180) out.push(e);
    } else if (k === 'spear') {                                            // θ쪽 2칸 지점 → 대상 지나 반대쪽으로 직선 4칸
      const sx = f.tx + ux * W.back, sy = f.ty + uy * W.back;
      if (wolfSegDist(sx, sy, sx - ux * W.len, sy - uy * W.len, e) <= W.w / 2 + body) out.push(e);
    } else if (k === 'axe' || k === 'hammer') { if (l <= W.r + body) out.push(e); }   // 대상 중심 원
  }
  return out;
}
// 무기 하나 공격. o: { th(등장 방향 지정) }
function armsStrike(p, k, t, o) {
  o = o || {};
  const W = ARMS.w[k], T = G.time;
  const th = o.th != null ? o.th : armsTheta();
  const fx = { key: k, tx: t.x, ty: t.y, th, sg: Math.random() < 0.5 ? 1 : -1, tgt: t, t0: T,
    dur: ARMS_T.appear + ARMS_T.swing + ARMS_T.hold + ARMS_T.vanish };
  G.armsFx.push(fx);
  const tier = comboTier(p, 'arms');
  if (tier >= 1) {                                                         // 공명: 다른 무구 쿨 -1.5초 (쿨 아이콘 반짝)
    for (const k2 of armsOwned(p)) if (k2 !== k) { const s = armsState(p, k2); s.cd = Math.max(0, s.cd - ARMS.resonance); s.resoT = T; }
  }
  if (tier >= 2) {                                                         // 4세트: 2초간 방어 +8 (최대 3중첩, 지속 갱신)
    const g = p.armsGuard && p.armsGuard.until > T ? p.armsGuard : { n: 0 };
    p.armsGuard = { n: Math.min(ARMS.guard.max, g.n + 1), until: T + ARMS.guard.dur };
  }
  G.delayed.push({ t: ARMS_T.appear, fn: () => SFX.play('swing', 0.8) }); // 휘두르기 소리는 휘두름 시작에
  bondArmoryEcho(p, k, armsMul(p, k) * W.mult);                            // 군주의 무기고 연결: 가장 가까운 망자도 같은 무구로
  G.delayed.push({ t: ARMS_T.appear + ARMS_T.swing * ARMS_T.hitAt[k], fn: () => {
    if (p.dead) return;
    if (armsFoe(t)) { fx.tx = t.x; fx.ty = t.y; }                          // 판정 순간의 대상 자리
    const hits = armsArea(fx);
    fx.hit = hits.length > 0;
    if (!hits.length) return;                                              // 아무도 안 맞음: 타격 소리·히트스톱·흔들림 없음
    armsImpact(p, k, hits, armsMul(p, k) * W.mult, fx);
  } });
  return true;
}
// 타격감 (스킬 한 방처럼): 맞은 적 하얀 플래시 + 지나간 방향으로 살짝 밀림 + 타격 자국 + 파편(최대 24) / 한 번만: 히트스톱·흔들림·타격 소리
const ARMS_FEEL = {
  stop: { sword: 0.06, spear: 0.06, axe: 0.06, hammer: 0.1 },
  shake: { sword: 0.08, spear: 0.08, axe: 0.08, hammer: 0.16 },
  sfx: { sword: 'parry', axe: 'parry', spear: 'hit', hammer: 'rock' },   // 챙 · 푹 · 챙 · 쿵
  push: 0.2, shards: 24,
};
// 무구가 그 적을 지나간 방향: 창 = 찌른 방향(-θ), 망치 = 대상에서 바깥, 장검·도끼 = 도는 방향의 접선
function armsPassDir(f, e) {
  const ux = Math.cos(f.th), uy = Math.sin(f.th);
  if (f.key === 'spear') return { x: -ux, y: -uy };
  const r = norm(e.x - f.tx, e.y - f.ty);
  if (f.key === 'hammer') return r.l ? r : { x: -ux, y: -uy };
  if (!r.l) return { x: -ux, y: -uy };
  const sg = f.key === 'axe' ? 1 : f.sg;
  return { x: -r.y * sg, y: r.x * sg };
}
function armsImpact(p, k, hits, mult, fx) {
  const W = ARMS.w[k], T = G.time, lv = armsMul(p, k), per = Math.max(2, Math.min(8, Math.floor(ARMS_FEEL.shards / hits.length)));
  for (const e of hits) {
    const dir = armsPassDir(fx, e);
    if (armsHit(p, e, mult, k)) { G.armsFx.push({ pillar: true, x: e.x, y: e.y, t0: T, dur: 0.4 }); continue; }   // 처치: 푸른 빛이 위로 솟음
    if (e.dead) continue;
    e.hitFlash = Math.max(e.hitFlash || 0, 0.08);
    if (!e.data.boss && !e.data.totem) { e.kbT = 0.08; e.kbVx = dir.x * ARMS_FEEL.push / 0.08; e.kbVy = dir.y * ARMS_FEEL.push / 0.08; }   // 0.2칸 (보스는 플래시만)
    // 고유 효과
    if (k === 'sword') { if (!(e.bleedT > T)) addText(e, '출혈', '#a01a22', false, -40); e.bleedT = T + W.bleed.dur; e.bleedMul = W.bleed.dps * lv; e.bleedSrc = p; }   // 출혈 (중첩 없음, 지속 갱신)
    if (k === 'spear') { if (!(e.woundT > T)) addText(e, '깊은 상처', '#d03a3a', false, -40); e.woundT = T + W.wound.dur; e.woundMul = W.wound.mult * lv; e.woundAng = Math.random(); }
    if (k === 'axe') {                                                     // 둔화: 이동 -40%, 공격 -30% (보스 절반)
      const b = e.data.boss ? 0.5 : 1;
      e.slowT = Math.max(e.slowT || 0, W.slow.dur); e.slowMul = 1 - W.slow.move * b;
      e.axeSlowT = T + W.slow.dur; e.axeAtkMul = 1 - W.slow.atk * b;
    }
    if (k === 'hammer') {                                                  // 기절 1초 · 보스는 0.3초 경직
      if (e.data.boss) e.stagT = Math.max(e.stagT || 0, W.stag);
      else { e.stunT = Math.max(e.stunT || 0, W.stun); e.windupT = 0; e.gongUntil = T + W.stun; }
    }
    G.armsFx.push({ mark: true, key: k, x: e.x, y: e.y, d: dir, t0: T, dur: 0.15, seed: Math.random() });   // 타격 자국
    spawnParticles(e.x, e.y, { n: per, color: ['#ffffff', '#cfeaff', '#9fd8ff'], speed: 3, up: 1.4, size: 2, life: 0.35, dir });
  }
  hitStop(ARMS_FEEL.stop[k]);                                              // 같은 프레임에 겹쳐도 가장 큰 것 하나 (hitStop = max)
  G.shake = Math.max(G.shake || 0, ARMS_FEEL.shake[k]);
  SFX.play(ARMS_FEEL.sfx[k], k === 'hammer' ? 1 : 0.85);
  if (k === 'hammer') {                                                    // 착지점 원형 충격파 + 바닥 금 (1초, 동시에 최대 3개)
    addEffect({ type: 'ring', x: fx.tx, y: fx.ty, max: 0.4, color: '#cfeaff', r: W.r + 0.2 });
    G.armsFx.push({ crack: true, x: fx.tx, y: fx.ty, t0: T, dur: 1.0, seed: Math.random() * 99 });
    const c = G.armsFx.filter(f => f.crack); while (c.length > 3) G.armsFx.splice(G.armsFx.indexOf(c.shift()), 1);
  }
}
// 깊은 상처: 그 적을 직접 공격할 때마다 ATK 15% 추가 (적마다 0.3초에 1번) — combat.js applyHit에서 부름
//  발동: 평타 적중(opt.basic) · 스킬 본 판정(스킬 창 안 + fx·fire·ice·volt 표시 없음) · 무구 한 방(opt.arms)
//  안 함: 지속 피해(화상·출혈·독·용암·오라) · 장신구·세트 추가타(fx 표시: 화염 날·낙뢰·연쇄·반사·폭발·강격 충격 등) · 망자 · 깊은 상처 자신
function armsWoundDirect(p, opt) {
  if (!p || p.team !== 'player' || opt.wound || opt.bleed || opt.dot) return false;
  if (opt.basic || opt.arms) return true;
  return p.skillWin > 0 && !opt.fx && !opt.fire && !opt.ice && !opt.volt && !opt.strike;
}
function armsWoundHit(p, e, opt) {
  if (!(e.woundT > G.time) || e.dead || !armsWoundDirect(p, opt)) return;
  if (G.time - (e.woundLast || -9) < ARMS.w.spear.wound.gap) return;
  e.woundLast = G.time; e.woundFlashT = G.time;
  applyHit(p, e, e.woundMul || ARMS.w.spear.wound.mult, { fx: true, wound: true, noCrit: true });
}
function updateArms(p, dt) {
  if (!G.armsFx) G.armsFx = [];
  const T = G.time;
  G.armsFx = G.armsFx.filter(f => T - f.t0 < f.dur + 0.05);
  // 출혈: 0.5초마다 ATK 25%/초 (물리) + 피 방울 똑똑
  for (const e of G.enemies) {
    if (e.dead || !(e.bleedT > T)) continue;
    e.bleedTick = (e.bleedTick || 0) - dt;
    if (e.bleedTick <= 0) {
      e.bleedTick = 0.5;
      const src = e.bleedSrc && !e.bleedSrc.dead ? e.bleedSrc : p;
      applyHit(src, e, (e.bleedMul || ARMS.w.sword.bleed.dps) * 0.5, { fx: true, bleed: true, noCrit: true });
      if (!e.dead) spawnParticles(e.x, e.y, { n: 2, color: ['#8a0e18', '#b01a24'], speed: 0.3, up: 0.2, z: 0.9, size: 3, life: 0.5, grav: 14 });
    }
  }
  if (p.dead || !p.accs) return;
  const keys = armsOwned(p); if (!keys.length) return;
  for (const k of keys) {
    const s = armsState(p, k);
    if (s.cd > 0) { s.cd -= dt; if (s.cd <= 0) { s.cd = 0; s.flashT = T; } }
    if (s.cd <= 0) { const t = armsTarget(p); if (t) { s.cd = s.max; armsStrike(p, k, t); } }   // 5칸 안 가장 가까운 적 (없으면 준비된 채 기다림)
  }
}
// 4세트 방어 (accessory.js condDef)
function armsGuardDef(p) { return p.armsGuard && p.armsGuard.until > G.time ? ARMS.guard.def * p.armsGuard.n : 0; }
// 도끼 둔화: 적 공격 간격·예고가 길어짐 (ai.js)
function armsAtkMul(e) { return (e.axeSlowT > G.time ? (e.axeAtkMul || 1) : 1) * eyeAtkMul(e); }   // 눈알 사제 의식 버프(공속 +30%)도 여기서 곱함
// 평타 적중: 모든 무구 쿨 -0.3초
function armsOnBasicHit(p, t) {
  for (const k of armsOwned(p)) { const s = armsState(p, k); s.cd = Math.max(0, s.cd - ARMS.basicCut); }
}
// 스킬 적중: 스킬 한 번에 1번, 모든 무구 쿨 -1초
function armsOnSkillHit(p) {
  if (p.armsCast === p.castId) return; p.armsCast = p.castId;
  for (const k of armsOwned(p)) { const s = armsState(p, k); s.cd = Math.max(0, s.cd - ARMS.skillCut); }
}

// ---------- 그리기 ----------
// 바닥: 방패 방어 원 (render.js drawGround)
function drawArmsGround(ctx) {
  const p = G.player, T = G.time;
  for (const e of G.enemies) {                                             // 도끼 둔화: 발밑 회색빛 푸른 소용돌이 고리
    if (e.dead || !(e.axeSlowT > T)) continue;
    const s = ISO.toScreen(e.x, e.y), k = clamp((e.axeSlowT - T) / ARMS.w.axe.slow.dur, 0, 1);
    ctx.save(); ctx.globalAlpha = 0.35 + 0.4 * k; ctx.strokeStyle = '#8fa8b8'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const a0 = T * 3 + i * 2.1; ctx.beginPath(); ctx.ellipse(s.x, s.y, 24 - i * 5, (24 - i * 5) * 0.5, 0, a0, a0 + 3.6); ctx.stroke(); }
    ctx.restore();
  }
  if (G.armsFx) for (const f of G.armsFx) {                                // 망치 착지점 바닥 금 (1초)
    if (!f.crack) continue;
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    const c = ISO.toScreen(f.x, f.y);
    let sd = f.seed; const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
    ctx.save(); ctx.globalAlpha = 0.85 * (1 - k * k); ctx.strokeStyle = '#1e2630'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rnd() * 0.3; let x = c.x, y = c.y; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 1; j <= 3; j++) { const rr = j * (16 + rnd() * 10), aa = a + (rnd() - 0.5) * 0.4; x = c.x + Math.cos(aa) * rr; y = c.y + Math.sin(aa) * rr * 0.5; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
  }
  if (!p || p.dead) return;
  const n = p.armsGuard && p.armsGuard.until > T ? p.armsGuard.n : 0;     // 4세트 방어: 중첩 수만큼 고리
  for (let i = 0; i < n; i++) isoEllipse(ctx, p.x, p.y, 0.6 + i * 0.14, null, `rgba(159,216,255,${0.35 + 0.1 * Math.sin(T * 6 + i)})`, 2);
}
// 무기·잔상·섬광 (render.js 유닛 위)
function drawArmsTop(ctx) {
  const T = G.time;
  for (const e of G.enemies) {                                             // 깊은 상처: 몸에 짧은 사선 상처 자국 5초 (붉은 테두리), 추가 피해마다 번쩍
    if (e.dead || !(e.woundT > T)) continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 60, cy = s.y - H * 0.5, fl = T - (e.woundFlashT || -9) < 0.15;
    const a = -0.6 + (e.woundAng || 0) * 0.4, l = 11;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = fl ? '#ffd0d0' : '#b01a24'; ctx.lineWidth = fl ? 6 : 5; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(a) * l, cy - Math.sin(a) * l); ctx.lineTo(s.x + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke();
    ctx.strokeStyle = fl ? '#ffffff' : '#3a0a0e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(a) * l, cy - Math.sin(a) * l); ctx.lineTo(s.x + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke();
    ctx.restore();
  }
  if (!G.armsFx || !G.armsFx.length) return;
  for (const f of G.armsFx) {
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    if (f.crack) continue;                                                 // 바닥 금은 drawArmsGround
    if (f.mark) { drawArmsMark(ctx, f, k); continue; }
    if (f.pillar) { drawArmsPillar(ctx, f, k); continue; }
    drawArmsWeapon(ctx, f, k);
  }
}
// 무기 그림 하나: tipAng = 날 끝이 가리킬 화면 각도 (아이콘은 날이 오른쪽 위 -45°). 크기 140px(방패 110px) ≈ 캐릭터 키 1.3배
function armsSprite(ctx, key, x, y, tipAng, alpha, bright, size) {
  const im = armsImg(key); if (!im.complete || !im.naturalWidth) return;
  const sz = size || 140;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(tipAng + Math.PI / 4);
  if (bright) { ctx.shadowColor = '#d8f0ff'; ctx.shadowBlur = 14; }
  ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
  ctx.restore();
}
// 궤적: 바깥은 창백한 푸른색, 안쪽 가장자리는 거의 흰색, 옅은 글로우. pts = 바깥 가장자리 화면 좌표, inner = 안쪽 가장자리
function armsTrail(ctx, pts, alpha, w, inner) {
  if (pts.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(150,210,255,0.8)'; ctx.shadowBlur = 10;
  for (let i = 1; i < pts.length; i++) {
    const q = i / (pts.length - 1);
    ctx.globalAlpha = alpha * (0.25 + 0.75 * q); ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = (w || 16) * (0.35 + 0.65 * q);
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  const ip = inner || pts;
  for (let i = 1; i < ip.length; i++) {
    const q = i / (ip.length - 1);
    ctx.globalAlpha = alpha * q; ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = Math.max(1.5, (w || 16) * 0.3 * q);
    ctx.beginPath(); ctx.moveTo(ip[i - 1].x, ip[i - 1].y); ctx.lineTo(ip[i].x, ip[i].y); ctx.stroke();
  }
  ctx.restore();
}
const ARMS_LIFT = 22;   // 궤적·무기를 바닥에서 띄우는 높이(px). 궤적 반지름은 판정 범위와 같은 칸 수로 (쿼터뷰 납작)
function drawArmsWeapon(ctx, f, k) {
  if (f.ghost || bondArmsOver()) {                                         // 망자가 휘두르는 무구: 0.6배·푸르스름 반투명 / 번개 망령관 과부하: 보랏빛
    ctx.save();
    if (f.ghost) { ctx.globalAlpha = 0.55; ctx.filter = 'hue-rotate(10deg) saturate(0.6) brightness(1.3)'; }
    else ctx.filter = 'drop-shadow(0 0 4px #b49cff) drop-shadow(0 0 2px #ffffff)';
    drawArmsWeaponIn(ctx, f, k); ctx.restore(); return;
  }
  drawArmsWeaponIn(ctx, f, k);
}
function bondArmsOver() { const p = G.player; return !!(p && lichOver(p)); }
function drawArmsWeaponIn(ctx, f, k) {
  const Tt = k * f.dur;
  if (f.tgt && armsFoe(f.tgt) && Tt < ARMS_T.appear + ARMS_T.swing * ARMS_T.hitAt[f.key] + 0.01) { f.tx = f.tgt.x; f.ty = f.tgt.y; }   // 판정 순간까지 대상을 따라감
  const A = ARMS_T.appear, S = ARMS_T.swing, Hd = ARMS_T.hold, V = ARMS_T.vanish;
  const ap = clamp(Tt / A, 0, 1), sw = clamp((Tt - A) / S, 0, 1), vn = clamp((Tt - A - S - Hd) / V, 0, 1);
  const eIn = q => q * q;                                                  // 앞부분에서 가속
  const W = ARMS.w[f.key], tx = f.tx, ty = f.ty, th = f.th, ux = Math.cos(th), uy = Math.sin(th), L = ARMS_LIFT;
  const scr = (x, y, lift) => { const s = ISO.toScreen(x, y); return { x: s.x, y: s.y - (lift === undefined ? L : lift) }; };
  const sAng = (wa) => { const a = scr(tx, ty), b = scr(tx + Math.cos(wa), ty + Math.sin(wa)); return Math.atan2(b.y - a.y, b.x - a.x); };   // 월드 각도 → 화면 각도
  const alpha = (0.5 + 0.5 * ap) * (1 - vn);
  let x, y, tip;
  if (f.key === 'sword') {                                                 // θ쪽 바깥에서 나타나 대상을 중심으로 200° 반원을 그리며 반대편까지
    const R = W.r, a0 = th, a1 = th + f.sg * W.arc * Math.PI / 180, a = a0 + (a1 - a0) * eIn(sw);
    const outer = [], inner = [];
    for (let i = 0; i <= 18; i++) { const aa = a0 + (a - a0) * (i / 18); outer.push(scr(tx + Math.cos(aa) * R, ty + Math.sin(aa) * R)); inner.push(scr(tx + Math.cos(aa) * R * 0.8, ty + Math.sin(aa) * R * 0.8)); }
    if (sw > 0 && vn < 1) armsTrail(ctx, outer, 0.85 * (1 - vn), 16, inner);
    const rr = sw > 0 ? R * 0.72 : R * (1.25 - 0.53 * ap);                  // 나타날 땐 바깥에서 들어옴 (대상에서 떨어져서 휘두름)
    const c = scr(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr, L + 8);
    x = c.x; y = c.y; tip = sAng(a);
  } else if (f.key === 'spear') {                                          // θ쪽 2칸 밖에서 나타나 살짝 당겼다가 대상을 관통해 반대편으로
    const st = W.back, pull = sw < 0.3 ? 0.6 * (sw / 0.3) : 0.6 - (W.len + 0.6) * eIn((sw - 0.3) / 0.7);
    const tipD = st - 0.6 + pull;                                           // 대상에서 θ쪽으로 창끝까지 거리 (음수 = 반대편)
    const c = scr(tx + ux * (tipD + 1.0), ty + uy * (tipD + 1.0), L + 6);
    x = c.x; y = c.y; tip = sAng(th + Math.PI);
    if (sw > 0.3 && vn < 1) { const s0 = scr(tx + ux * st, ty + uy * st), s1 = scr(tx + ux * tipD, ty + uy * tipD); armsTrail(ctx, [s0, { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 }, s1], 0.85 * (1 - vn), 12); }
  } else if (f.key === 'axe') {                                            // θ쪽에서 나타나 대상 주위를 한 바퀴 반
    const R = W.r, spin = Math.PI * 3 * eIn(sw), a = th + spin * f.sg;
    const outer = [], inner = [], back = Math.min(spin, Math.PI * 1.4);
    for (let i = 0; i <= 22; i++) { const aa = a - f.sg * back * (1 - i / 22); outer.push(scr(tx + Math.cos(aa) * R, ty + Math.sin(aa) * R)); inner.push(scr(tx + Math.cos(aa) * R * 0.78, ty + Math.sin(aa) * R * 0.78)); }
    if (sw > 0 && vn < 1) armsTrail(ctx, outer, 0.8 * (1 - vn), 16, inner);
    const c = scr(tx + Math.cos(a) * R * 0.72, ty + Math.sin(a) * R * 0.72, L + 8);
    x = c.x; y = c.y; tip = sAng(a);
  } else if (f.key === 'hammer') {                                         // θ쪽 비스듬한 위에서 나타나 크게 솟았다가 대상에게 내려찍음
    const top = scr(tx + ux * 2.4, ty + uy * 2.4, 190), hit = scr(tx, ty, 18), q = eIn(sw);
    x = top.x + (hit.x - top.x) * q; y = top.y + (hit.y - top.y) * q + (1 - ap) * 30;
    const down = sAng(th + Math.PI);
    tip = -Math.PI / 2 + (down + Math.PI / 2) * q;
    if (sw > 0 && sw < 1) armsTrail(ctx, [top, { x: (top.x + x) / 2, y: (top.y + y) / 2 - 10 }, { x, y }], 0.7, 14);
  }
  if (ap < 1) {                                                            // 나타남: 푸른 빛 점이 모임
    ctx.save(); ctx.fillStyle = '#cfeaff';
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + f.t0, r = 40 * (1 - ap); ctx.globalAlpha = 0.85 * (1 - ap); ctx.fillRect(x + Math.cos(a) * r - 2, y + Math.sin(a) * r * 0.7 - 2, 4, 4); }
    ctx.restore();
  }
  if (vn > 0 && !f.dust) { f.dust = true; spawnParticles(tx, ty, { n: 6, color: ['#cfeaff', '#7fc4ff', '#ffffff'], speed: 0.6, up: 2.6, size: 2, life: 0.5 }); }   // 사라짐: 푸른 가루
  armsSprite(ctx, f.key, x, y, tip, alpha, false, f.sc ? 140 * f.sc : 0);
}
// 맞은 적 몸 위 베기 자국(0.15초) · 처치 빛 기둥
function drawArmsMark(ctx, f, k) {
  const s = ISO.toScreen(f.x, f.y), cx = s.x, cy = s.y - 30;
  ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round';
  const col = '#f4fbff';
  if (f.key === 'hammer') {                                                // 원형 충격 자국
    ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, 12 + 22 * k, (12 + 22 * k) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (f.key === 'spear') {                                         // 찌른 방향 짧은 빛 줄
    const a = ISO.toScreen(f.x - f.d.x * 0.5, f.y - f.d.y * 0.5), b = ISO.toScreen(f.x + f.d.x * 0.5, f.y + f.d.y * 0.5);
    ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - k) + 1.5; ctx.shadowColor = '#9fcff0'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 30); ctx.lineTo(b.x, b.y - 30); ctx.stroke();
  } else {                                                                 // 검·도끼: 사선 빛 줄 1~2개
    ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1.5; ctx.shadowColor = '#9fcff0'; ctx.shadowBlur = 8;
    const n = f.seed > 0.5 ? 2 : 1, ext = 18 + 8 * k;
    for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 9; ctx.beginPath(); ctx.moveTo(cx - ext + off, cy - ext * 0.8); ctx.lineTo(cx + ext + off, cy + ext * 0.8); ctx.stroke(); }
  }
  ctx.restore();
}
function drawArmsPillar(ctx, f, k) {
  const s = ISO.toScreen(f.x, f.y), h = 40 + 90 * k, w = 14 * (1 - k * 0.6);
  ctx.save(); ctx.globalAlpha = 0.75 * (1 - k);
  const g = ctx.createLinearGradient(s.x, s.y, s.x, s.y - h); g.addColorStop(0, 'rgba(160,215,255,0.9)'); g.addColorStop(1, 'rgba(160,215,255,0)');
  ctx.fillStyle = g; ctx.fillRect(s.x - w / 2, s.y - h, w, h);
  ctx.restore();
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
      node.classList.toggle('flash', G.time - (s.flashT || -9) < 0.35 || G.time - (s.resoT || -9) < 0.3);   // 다 참 · 공명으로 확 줄어듦
    }
  },
};
