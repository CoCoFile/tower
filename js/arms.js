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

// ---------- 무기 하나 공격 (2026-12-17 개편: 캐릭터를 축으로 크게) ----------
//  나타남 0.08 → 휘두름 0.12(앞부분에서 가속) → 끝자세 0.06 → 사라짐 0.2. 판정은 궤적이 대상을 지나는 순간(hitAt)
//  ARMS.range(5칸)는 방향을 정하는 거리. 판정 범위(ARMS.w)에 적이 하나도 없으면 쿨이 다 돼도 기다림 (헛스윙 금지)
const ARMS_T = { appear: 0.08, swing: 0.12, hold: 0.06, vanish: 0.2,
  hitAt: { sword: 0.71, spear: 0.8, axe: 0.4, hammer: 1.0, shield: 0.85 } };   // 휘두름 구간 중 판정 시점 비율
// 판정: 축(ox,oy)에서 방향 d로. len = 방패 돌진 거리
function armsArea(k, ox, oy, d, len) {
  const W = ARMS.w[k], out = [];
  for (const e of G.enemies) {
    if (!armsFoe(e)) continue;
    const vx = e.x - ox, vy = e.y - oy, l = Math.hypot(vx, vy), body = 0.3;
    if (k === 'sword') { if (l <= W.r + body && (l < 0.5 || Math.acos(clamp((vx * d.x + vy * d.y) / l, -1, 1)) <= W.arc / 2 * Math.PI / 180)) out.push(e); }
    else if (k === 'spear') { if (wolfSegDist(ox, oy, ox + d.x * W.len, oy + d.y * W.len, e) <= W.w / 2 + body) out.push(e); }
    else if (k === 'axe') { if (l <= W.r + body) out.push(e); }
    else if (k === 'hammer') { if (Math.hypot(e.x - (ox + d.x * W.fwd), e.y - (oy + d.y * W.fwd)) <= W.r + body) out.push(e); }
    else if (k === 'shield') { if (wolfSegDist(ox, oy, ox + d.x * len, oy + d.y * len, e) <= W.w / 2 + body) out.push(e); }
  }
  return out;
}
// 무기 하나 공격. 반환 false = 판정 범위에 적이 없어 안 휘두름 (쿨 그대로 대기)
//  o: { depth(열쇠 연쇄), master(백병의 주인), at:{x,y}(연쇄 대상 쪽으로 날아가 그 자리 기준), from:{x,y}(날아오는 출발점) }
function armsStrike(p, k, t, o) {
  o = o || {};
  const W = ARMS.w[k], T = G.time;
  const fly = !!o.at;
  let ox = p.x, oy = p.y;
  const d0 = norm(t.x - ox, t.y - oy), d = d0.l ? d0 : { x: p.face || 1, y: 0 };
  if (fly) { ox = t.x - d.x * 0.8; oy = t.y - d.y * 0.8; }               // 연쇄 대상이 범위 밖: 그 대상 앞에서 같은 동작
  const len = k === 'shield' ? Math.min(W.len, Math.max(1, Math.hypot(t.x - ox, t.y - oy))) : 0;
  if (!armsArea(k, ox, oy, d, len).length) return false;
  const fx = { key: k, ox, oy, d, len, t0: T, follow: !fly, bright: !!o.master, from: o.from || null,
    dur: ARMS_T.appear + ARMS_T.swing + ARMS_T.hold + ARMS_T.vanish };
  G.armsFx.push(fx);
  if (comboTier(p, 'arms') >= 1) {                                         // 공명: 다른 무구 쿨 -0.5초
    for (const k2 of armsOwned(p)) if (k2 !== k) { const s = armsState(p, k2); s.cd = Math.max(0, s.cd - ARMS.resonance); }
    G.armsFx.push({ reso: true, x: p.x, y: p.y, t0: T, dur: 0.3 });
  }
  G.delayed.push({ t: ARMS_T.appear, fn: () => SFX.play('swing', 0.7) }); // 휘두르기 소리는 휘두름 시작에
  G.delayed.push({ t: ARMS_T.appear + ARMS_T.swing * ARMS_T.hitAt[k], fn: () => {
    if (p.dead) return;
    if (fx.follow) { fx.ox = p.x; fx.oy = p.y; }                           // 캐릭터를 축으로 (움직여도 따라감)
    const hits = armsArea(k, fx.ox, fx.oy, d, len);
    fx.hit = hits.length > 0;
    if (k === 'shield') p.armsShieldT = ARMS.shieldDur;
    if (!hits.length) return;                                              // 아무도 안 맞음: 타격 소리·히트스톱·흔들림 없음
    const killed = armsImpact(p, k, hits, d, armsMul(p, k) * W.mult, fx);
    // 무기고의 열쇠: 처치하면 사라지지 않고 바로 다음 적에게 (한 번 공격에 최대 3회)
    const depth = o.depth || 0;
    if (killed && hasFx(p, 'armsKey') && depth < ARMS.keyChain) {
      const nx = armsTarget(p, null);
      if (nx) {
        fx.dur = ARMS_T.appear + ARMS_T.swing + ARMS_T.hold + 0.05; SFX.play('block', 0.55);   // "철컥"
        const inReach = armsArea(k, p.x, p.y, norm(nx.x - p.x, nx.y - p.y), k === 'shield' ? Math.min(W.len, dist(p, nx)) : 0).includes(nx);
        const from = { x: fx.ox + d.x * 1.2, y: fx.oy + d.y * 1.2 };
        G.delayed.push({ t: 0.06, fn: () => { if (armsFoe(nx)) armsStrike(p, k, nx, { depth: depth + 1, from, at: inReach ? null : { x: nx.x, y: nx.y } }); } });
      }
    }
  } });
  return true;
}
// 타격감: 맞은 적 하얀 플래시 + 살짝 밀림 + 베기 자국 + 파편(최대 24) / 한 번만: 히트스톱·흔들림·타격 소리
const ARMS_FEEL = {
  stop: { sword: 0.04, spear: 0.04, axe: 0.04, hammer: 0.07, shield: 0.04 },
  shake: { sword: 0.06, spear: 0.06, axe: 0.06, hammer: 0.14, shield: 0.08 },
  sfx: { sword: 'parry', axe: 'parry', spear: 'hit', hammer: 'rock', shield: 'block' },   // 챙 · 푹 · 쿵 · 텅
  push: 0.2, shards: 24,
};
function armsImpact(p, k, hits, d, mult, fx) {
  const W = ARMS.w[k], per = Math.max(2, Math.min(8, Math.floor(ARMS_FEEL.shards / hits.length)));
  let killed = false;
  for (const e of hits) {
    const kd = armsHit(p, e, mult, fx);
    if (kd) { killed = true; G.armsFx.push({ pillar: true, x: e.x, y: e.y, t0: G.time, dur: 0.4 }); continue; }   // 처치: 푸른 빛이 위로 솟음
    if (e.dead) continue;
    e.hitFlash = Math.max(e.hitFlash || 0, 0.08);
    const v = k === 'axe' || k === 'hammer' ? norm(e.x - (fx.ox + (k === 'hammer' ? d.x * W.fwd : 0)), e.y - (fx.oy + (k === 'hammer' ? d.y * W.fwd : 0))) : d;
    const dir = v.l === 0 ? d : v;
    if (!e.data.boss && !e.data.totem) { e.kbT = 0.08; e.kbVx = dir.x * ARMS_FEEL.push / 0.08; e.kbVy = dir.y * ARMS_FEEL.push / 0.08; }   // 공격 방향으로 0.2칸 (보스는 플래시만)
    if (k === 'hammer') { const st = W.stun * (e.data.boss ? CFG.BOSS_STUN_MUL : 1); e.stunT = Math.max(e.stunT || 0, st); e.windupT = 0; }
    if (k === 'shield' && !e.data.totem) { const kb = W.kb * (e.data.boss ? 0.5 : 1); e.kbT = 0.15; e.kbVx = dir.x * kb / 0.15; e.kbVy = dir.y * kb / 0.15; }
    G.armsFx.push({ mark: true, key: k, x: e.x, y: e.y, d: dir, t0: G.time, dur: 0.15, crit: fx.crit, seed: Math.random() });   // 베기 자국
    spawnParticles(e.x, e.y, { n: per, color: fx.crit ? ['#fff2a0', '#ffd23f', '#ffffff'] : ['#ffffff', '#cfeaff', '#7fc4ff'], speed: 3, up: 1.4, size: 2, life: 0.35, dir });
  }
  hitStop(ARMS_FEEL.stop[k]);                                              // 같은 프레임에 겹쳐도 가장 큰 것 하나 (hitStop = max)
  G.shake = Math.max(G.shake || 0, ARMS_FEEL.shake[k]);
  SFX.play(ARMS_FEEL.sfx[k], k === 'hammer' ? 1 : 0.8);
  if (k === 'hammer') { const cx = fx.ox + d.x * W.fwd, cy = fx.oy + d.y * W.fwd; addEffect({ type: 'ring', x: cx, y: cy, max: 0.35, color: '#cfeaff', r: W.r + 0.2 }); fx.crack = true; }
  return killed;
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
    if (s.cd <= 0) { const t = armsTarget(p); if (t && armsStrike(p, k, t)) s.cd = s.max; }   // 5칸 안 적 방향으로, 판정 범위에 적이 없으면 준비된 채 기다림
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
    for (const [k, st] of ok) {                                            // 판정 범위에 그 적이 없으면 그 적 쪽으로 날아가 그 자리 기준으로
      const inReach = armsArea(k, p.x, p.y, norm(t.x - p.x, t.y - p.y), k === 'shield' ? Math.min(ARMS.w[k].len, dist(p, t)) : 0).includes(t);
      if (armsStrike(p, k, t, { master: true, from: inReach ? null : { x: p.x, y: p.y }, at: inReach ? null : { x: t.x, y: t.y } })) { st.lastMaster = T; break; }
    }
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
    if (f.mark) { drawArmsMark(ctx, f, k); continue; }
    if (f.pillar) { drawArmsPillar(ctx, f, k); continue; }
    drawArmsWeapon(ctx, f, k);
  }
}
// 무기 그림 하나: tipAng = 날 끝이 가리킬 화면 각도 (아이콘은 날이 오른쪽 위 -45°). 크기 140px(방패 110px) ≈ 캐릭터 키 1.3배
function armsSprite(ctx, key, x, y, tipAng, alpha, bright, size) {
  const im = armsImg(key); if (!im.complete || !im.naturalWidth) return;
  const sz = size || (key === 'shield' ? 110 : 140);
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
    ctx.globalAlpha = alpha * (0.25 + 0.75 * q); ctx.strokeStyle = '#9fcff0'; ctx.lineWidth = (w || 16) * (0.35 + 0.65 * q);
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
  const p = G.player, Tt = k * f.dur;
  if (f.follow && p && !p.dead && Tt < ARMS_T.appear + ARMS_T.swing * ARMS_T.hitAt[f.key] + 0.01) { f.ox = p.x; f.oy = p.y; }   // 판정 순간까지 캐릭터를 따라감
  const A = ARMS_T.appear, S = ARMS_T.swing, Hd = ARMS_T.hold, V = ARMS_T.vanish;
  const ap = clamp(Tt / A, 0, 1), sw = clamp((Tt - A) / S, 0, 1), vn = clamp((Tt - A - S - Hd) / V, 0, 1);
  const eIn = q => q * q;                                                  // 앞부분에서 가속
  const W = ARMS.w[f.key], d = f.d, ox = f.ox, oy = f.oy, L = ARMS_LIFT;
  const scr = (x, y, lift) => { const s = ISO.toScreen(x, y); return { x: s.x, y: s.y - (lift === undefined ? L : lift) }; };
  const wAng = Math.atan2(d.y, d.x);                                       // 월드 방향 각도
  const alpha = (0.5 + 0.5 * ap) * (1 - vn);
  const sAng = (wa) => { const a = scr(ox, oy), b = scr(ox + Math.cos(wa), oy + Math.sin(wa)); return Math.atan2(b.y - a.y, b.x - a.x); };   // 월드 각도 → 화면 각도
  let x, y, tip;
  if (f.key === 'sword') {                                                 // 등 뒤에서 나타나 나를 축으로 대상 방향 200° 반원
    const half = W.arc / 2 * Math.PI / 180, a0 = wAng - half, a1 = wAng + half, a = a0 + (a1 - a0) * eIn(sw), R = W.r;
    const outer = [], inner = [];
    for (let i = 0; i <= 18; i++) { const aa = a0 + (a - a0) * (i / 18); outer.push(scr(ox + Math.cos(aa) * R, oy + Math.sin(aa) * R)); inner.push(scr(ox + Math.cos(aa) * R * 0.82, oy + Math.sin(aa) * R * 0.82)); }
    if (sw > 0 && vn < 1) armsTrail(ctx, outer, 0.85 * (1 - vn), 16, inner);
    const aa = sw > 0 ? a : wAng + Math.PI;                                // 나타날 땐 등 뒤
    const c = scr(ox + Math.cos(aa) * R * 0.5, oy + Math.sin(aa) * R * 0.5, L + 8);
    x = c.x; y = c.y; tip = sAng(aa);
  } else if (f.key === 'spear') {                                          // 몸 옆에서 뒤로 살짝 당겼다가 대상 방향으로 길게 찌름
    const pull = sw < 0.3 ? -0.5 * (sw / 0.3) : -0.5 + (W.len + 0.5) * eIn((sw - 0.3) / 0.7);
    const side = { x: -d.y * 0.35, y: d.x * 0.35 };
    const tipW = { x: ox + side.x + d.x * (0.8 + pull), y: oy + side.y + d.y * (0.8 + pull) };
    const c = scr(tipW.x - d.x * 1.0, tipW.y - d.y * 1.0, L + 6);
    x = c.x; y = c.y; tip = sAng(wAng);
    if (sw > 0.3 && vn < 1) {
      const s0 = scr(ox + side.x, oy + side.y), s1 = scr(tipW.x, tipW.y);
      armsTrail(ctx, [s0, { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 }, s1], 0.85 * (1 - vn), 12);
    }
  } else if (f.key === 'axe') {                                            // 내 주위를 한 바퀴 반 크게 회전
    const a0 = wAng + Math.PI, spin = Math.PI * 3 * eIn(sw), a = a0 + spin, R = W.r;
    const outer = [], inner = [];
    const from = a - Math.min(spin, Math.PI * 1.4);
    for (let i = 0; i <= 22; i++) { const aa = from + (a - from) * (i / 22); outer.push(scr(ox + Math.cos(aa) * R, oy + Math.sin(aa) * R)); inner.push(scr(ox + Math.cos(aa) * R * 0.8, oy + Math.sin(aa) * R * 0.8)); }
    if (sw > 0 && vn < 1) armsTrail(ctx, outer, 0.8 * (1 - vn), 16, inner);
    const c = scr(ox + Math.cos(a) * R * 0.55, oy + Math.sin(a) * R * 0.55, L + 8);
    x = c.x; y = c.y; tip = sAng(a);
  } else if (f.key === 'hammer') {                                         // 머리 위로 높이 솟았다가 앞쪽 1.5칸에 내려찍음
    const top = scr(ox, oy, 150), hit = scr(ox + d.x * W.fwd, oy + d.y * W.fwd, 18);
    const up = clamp(ap * 1.0, 0, 1), q = eIn(sw);
    x = top.x + (hit.x - top.x) * q; y = top.y + (hit.y - top.y) * q + (1 - up) * 30;
    tip = -Math.PI / 2 + (sAng(wAng) + Math.PI / 2) * q;                    // 머리 위로 들었다가 앞으로 넘어오며 내려찍음
    if (sw > 0 && sw < 1) armsTrail(ctx, [top, { x: (top.x + x) / 2, y: (top.y + y) / 2 - 10 }, { x, y }], 0.7, 14);
    if (f.crack) {                                                         // 착지점 원형 충격 + 바닥 금
      const c = ISO.toScreen(ox + d.x * W.fwd, oy + d.y * W.fwd);
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - vn); ctx.strokeStyle = '#2a3440'; ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) { const aa = i / 8 * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(aa) * 26, c.y + Math.sin(aa) * 13); ctx.lineTo(c.x + Math.cos(aa + 0.25) * 48, c.y + Math.sin(aa + 0.25) * 24); ctx.stroke(); }
      ctx.restore();
    }
  } else {                                                                 // 방패: 내 앞에서 나타나 대상 방향으로 돌진
    const st = scr(ox + d.x * 0.5, oy + d.y * 0.5, L + 10), en = scr(ox + d.x * f.len, oy + d.y * f.len, L + 10), q = eIn(sw);
    x = st.x + (en.x - st.x) * q; y = st.y + (en.y - st.y) * q; tip = -Math.PI / 4;
    if (sw > 0 && vn < 1) armsTrail(ctx, [st, { x: (st.x + x) / 2, y: (st.y + y) / 2 }, { x, y }], 0.7 * (1 - vn), 22);
  }
  // 어디서 날아오나 (열쇠 연쇄·백병의 주인 원거리): 나타나는 동안 그 자리에서 날아옴
  if (f.from && ap < 1) {
    const fS = scr(f.from.x, f.from.y, L + 8), q = 1 - (1 - ap) * (1 - ap);
    const fx2 = fS.x + (x - fS.x) * q, fy2 = fS.y + (y - fS.y) * q;
    armsTrail(ctx, [fS, { x: fx2, y: fy2 }], 0.7, 8);
    x = fx2; y = fy2;
  }
  if (ap < 1) {                                                            // 나타남: 푸른 빛 점이 모임
    ctx.save(); ctx.fillStyle = '#cfeaff';
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + f.t0, r = 40 * (1 - ap); ctx.globalAlpha = 0.85 * (1 - ap); ctx.fillRect(x + Math.cos(a) * r - 2, y + Math.sin(a) * r * 0.7 - 2, 4, 4); }
    ctx.restore();
  }
  if (vn > 0 && !f.dust) { f.dust = true; const c = f.key === 'hammer' ? { x: ox + d.x * W.fwd, y: oy + d.y * W.fwd } : { x: ox + d.x, y: oy + d.y }; spawnParticles(c.x, c.y, { n: 6, color: ['#cfeaff', '#7fc4ff', '#ffffff'], speed: 0.6, up: 2.6, size: 2, life: 0.5 }); }   // 사라짐: 푸른 가루
  armsSprite(ctx, f.key, x, y, tip, alpha, f.bright);
}
// 맞은 적 몸 위 베기 자국(0.15초) · 처치 빛 기둥
function drawArmsMark(ctx, f, k) {
  const s = ISO.toScreen(f.x, f.y), cx = s.x, cy = s.y - 30;
  ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round';
  const col = f.crit ? '#fff2a0' : '#f4fbff';
  if (f.key === 'hammer') {                                                // 원형 충격 자국
    ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, 12 + 22 * k, (12 + 22 * k) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (f.key === 'spear' || f.key === 'shield') {                    // 찌른 방향 짧은 빛 줄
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
function drawArmsVolley(ctx, f, k) {
  const tS = ISO.toScreen(f.x, f.y), n = f.keys.length, T = k * f.dur;
  const ap = clamp(T / 0.3, 0, 1), fall = clamp((T - 0.55) / 0.15, 0, 1), vn = clamp((T - 0.75) / 0.3, 0, 1);
  if (ap < 1 || fall < 1) isoEllipse(ctx, f.x, f.y, ARMS.volleyR * (0.4 + 0.6 * ap), `rgba(127,196,255,${0.08 + 0.1 * ap})`, `rgba(191,228,255,${0.4 + 0.4 * Math.sin(T * 30) ** 2})`, 2);   // 떨어질 자리 예고
  f.keys.forEach((key, i) => {
    const a = i / n * Math.PI * 2 - Math.PI / 2;
    const hx = tS.x + Math.cos(a) * 64, hy = tS.y - 160 + Math.sin(a) * 22;
    const x = hx + (tS.x + Math.cos(a) * 14 - hx) * fall, y = hy + (tS.y - 18 - hy) * fall * fall;
    if (fall > 0 && fall < 1) armsTrail(ctx, [{ x: hx, y: hy }, { x, y }], 0.7, 6);
    armsSprite(ctx, key, x, y, Math.PI / 2, (0.4 + 0.6 * ap) * (1 - vn), true, key === 'shield' ? 90 : 120);   // 날 끝이 아래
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
