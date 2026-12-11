// ============================================================
// hero.js — 40층 보스: 리자드맨 용사 + 용사 파티 (앞 보스 3명: 암살자·사냥꾼·대드루이드, 약하게)
//  평타(검 휘두르기) · 가드(맞으면 방패 돌진 반격) · 방패 돌진 · 필사기(흰 검기) · 용사의 축복(파티 회복·공격↑)
//  불굴: 동료가 살아 있으면 HP 1 아래로 안 떨어짐(즉사 없음) → 동료가 다 쓰러지면 광폭화(검은 오로라)
//  광폭화 뒤엔 기술이 지나간 자리에 검은 불길 → 밟으면 검은 화상(도트)
//  수치는 config.js ENEMIES.lizard_hero.hero
// ============================================================
function heroPartyAlive() { return G.enemies.some(o => !o.dead && o.party); }
function heroImmortal(u) { return u && u.data && u.data.hero && heroPartyAlive(); }
function heroFx(f) { f.t0 = G.time; (G.hfx = G.hfx || []).push(f); }
function heroAnim(e, key, dur, wind) { e.anim = { key, t0: G.time, dur, wind: wind || 0 }; }

function updateHero(e, dt) {
  const H = e.data.hero, p = G.player, T = G.time, cdm = e.berserk ? H.berserk.cdMul : 1;
  if (!e.hcd) e.hcd = { slash: 0.5, rush: H.rush.first, ult: H.ult.first, guard: H.guard.first, buff: H.buff.first };
  // 광폭화 1페이즈 (2026-12-11 사용자): 동료가 다 쓰러지면 강제 연출 — 피해 무시, 무대 가운데로 천천히 걸어가 길게 변신 (괴성·흔들림)
  if (!e.berserk && !e.cine && !heroPartyAlive() && G.enemies.some(o => o.party)) heroCineStart(e);
  if (e.berserk && !e.ph2 && !e.cine && e.hp <= e.maxHp * H.oath.at) heroOathStart(e);   // 2페이즈: 맹세의 낙인
  if (e.cine) { if (e.cine.ph === 'oath') heroOathTick(e, dt); else heroCineTick(e, dt); return; }
  if (e.bzUntil > T) return;                           // 광폭화 변신 중 (제자리)
  if (p.dead) return;
  for (const k in e.hcd) e.hcd[k] -= dt / cdm;
  // 가드: 방패를 들고 버팀(받는 피해 0, 2026-12-11 사용자). 가드가 끝나면 곧바로 방패 돌진
  if (e.guardT > 0) {
    e.guardT -= dt; e.face = faceFrom(p.x - e.x, p.y - e.y);
    heroCleanse(e);                                   // 가드 중엔 화상·독·한기 등 계속 지움 (용암·오라로 새로 걸려도)
    if (e.guardT <= 0) {
      e.guardT = 0; e.anim = null;
      addText(e, e.guardHit ? '반격!' : '방패 돌진!', '#ffd23f', true, -70);
      heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.4, r: 1.6, col: '200,230,255' });
      e.guardHit = false; heroStartRush(e, H.guard.counterWind);
    }
    return;
  }
  if (e.act) { heroTick(e, dt); return; }
  const d = dist(e, p);
  if (e.hcd.ult <= 0 && d < 11) return heroStartUlt(e);
  if (e.hcd.buff <= 0 && (e.berserk || G.enemies.some(o => !o.dead && o.party && (o.hp < o.maxHp * H.buff.below)))) return heroStartBuff(e);
  if (e.hcd.guard <= 0 && d < 2.8 && !e.berserk) return heroStartGuard(e);
  if (e.hcd.rush <= 0 && d > 2.4 && d < 7) return heroStartRush(e, H.rush.windup);
  if (d <= e.range + 0.3 && e.hcd.slash <= 0) return heroStartSlash(e);
  moveToward(e, p.x, p.y, dt, e.range * 0.8);
}

// 진행 중인 기술 (예고 → 발동 → 마무리)
function heroTick(e, dt) {
  const a = e.act, H = e.data.hero, p = G.player, T = G.time;
  if (a.k === 'recover') { if (T >= a.until) e.act = null; return; }
  if (a.k === 'slash') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T < a.hitAt - 0.15) { e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; e.curAtk = null; heroSlashHit(e); }
    } else if (T >= a.until) e.act = null;
    return;
  }
  if (a.k === 'rush') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T < a.hitAt - a.wind * 0.35) { e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0; e.curAtk = null;
        const R = H.rush, dd = norm(e.aim.x - e.x, e.aim.y - e.y);
        a.sx = e.x; a.sy = e.y;
        e.lungeV = { x: dd.x * R.speed, y: dd.y * R.speed }; e.lungeT = R.dist / R.speed; e.lungeHit = new Set();
        e.lungeCfg = { dist: R.dist, w: R.w, mult: R.mult }; e.face = faceFrom(dd.x, dd.y);
        heroAnim(e, 'rush', a.until - T + 0.05, 0); e.anim.from = 4; SFX.play('rock', 0.7); G.shake = Math.max(G.shake || 0, 0.2);
      }
    } else if (!(e.lungeT > 0) && !a.trail) {
      a.trail = true;
      if (e.berserk && Math.hypot(e.x - a.sx, e.y - a.sy) > 0.3) heroFireLine([{ x: a.sx, y: a.sy }, { x: e.x, y: e.y }], e);
      heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.45, r: 1.6, col: e.berserk ? '150,80,255' : '255,240,200' });
    } else if (T >= a.until) e.act = null;
    return;
  }
  if (a.k === 'ult') {
    if (!a.fired) {
      if (T < a.hitAt - 0.3) { e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
      if (T >= a.hitAt) { a.fired = true; heroUltFire(e); }
    } else if (T >= a.until) e.act = null;
    return;
  }
  if (a.k === 'buff') {
    if (!a.fired && T >= a.hitAt) { a.fired = true; heroBuffFire(e); }
    else if (a.fired && T >= a.until) e.act = null;
  }
}

function heroStartSlash(e) {
  const S = e.data.hero.slash, T = G.time;
  e.hcd.slash = S.cd; e.curAtk = 'sweep'; e.windupMax = S.windup; e.windupT = S.windup; e.aim = { x: G.player.x, y: G.player.y }; e.atkFoe = G.player; e.atkSeq = (e.atkSeq || 0) + 1;
  e.act = { k: 'slash', hitAt: T + S.windup, until: T + S.dur };
  heroAnim(e, 'attack', S.dur, S.windup);
}
function heroSlashHit(e) {
  const S = e.data.hero.slash, A = e.aim, d = norm(A.x - e.x, A.y - e.y), half = S.arc / 2 * Math.PI / 180;
  SFX.play('swing', 1); G.shake = Math.max(G.shake || 0, 0.12);
  const R = S.r * (e.slashMul || 1);
  heroFx({ type: 'slash', x: e.x, y: e.y, dur: e.ph2 ? 0.4 : 0.32, r: R, ang: Math.atan2(d.y, d.x), half, black: !!e.berserk, oath: !!e.ph2 });
  if (e.ph2) {                                                    // 흑염 대검: 휘두를 때마다 작은 검은 검기
    const W = e.data.hero.oath.wave, a0 = Math.atan2(d.y, d.x);
    fireProjectile(e, { vx: Math.cos(a0) * W.speed, vy: Math.sin(a0) * W.speed, speed: W.speed, mult: W.mult, kind: 'swordwave', color: '#ffffff', size: W.size, life: W.range / W.speed, pierce: true, hitR: W.w, black: true, trailD: 0 });
    spawnParticles(e.x + d.x * 1.8, e.y + d.y * 1.8, { n: 16, color: ['#0a0210', '#3a1458', '#8a4ad0', '#c090ff'], speed: 3.5, up: 3, size: 4, life: 0.6 });
  }
  spawnParticles(e.x + d.x * 1.3, e.y + d.y * 1.3, { n: 10, color: e.berserk ? ['#14061e', '#8a4ad0'] : ['#ffffff', '#fff2c0', '#ffd23f'], speed: 3, up: 2, size: 3, life: 0.4 });
  for (const u of [G.player].concat(G.player.minions || [])) {
    if (u.dead) continue;
    const v = { x: u.x - e.x, y: u.y - e.y }, l = Math.hypot(v.x, v.y);
    if (l > R + 0.3) continue;
    if (l > 0.4 && Math.acos(clamp((v.x * d.x + v.y * d.y) / l, -1, 1)) > half) continue;
    applyHit(e, u, S.mult);
  }
  if (e.berserk) { const a = Math.atan2(d.y, d.x); heroFireLine(heroArcPts(e.x, e.y, 1.7 * (e.slashMul || 1), a - half * 0.85, a + half * 0.85, 8), e); }
}
function heroStartRush(e, wind) {
  const R = e.data.hero.rush, T = G.time;
  e.hcd.rush = R.cd; e.curAtk = 'dash'; e.windupMax = wind; e.windupT = wind; e.aim = { x: G.player.x, y: G.player.y }; e.atkFoe = G.player; e.atkSeq = (e.atkSeq || 0) + 1;
  e.act = { k: 'rush', wind, hitAt: T + wind, until: T + wind + R.dist / R.speed + 0.35 };
  heroAnim(e, 'rush', wind, wind); e.anim.windOnly = 4;
}
// ---------------- 광폭화 연출 (강제 이벤트) ----------------
function heroCineStart(e) {
  const T = G.time;
  { const nm = document.getElementById('cine-name'); if (nm) nm.textContent = '리자드맨 용사 · 검은 분노'; }
  e.cine = { ph: 'walk', t0: T }; G.cine = e;
  e.act = null; e.anim = null; e.guardT = 0; e.windupT = 0; e.curAtk = null; e.buffT = 0;
  heroCleanse(e);
  G.projectiles = G.projectiles.filter(q => q.team !== 'enemy');
  G.hazards = (G.hazards || []).filter(h => h.bfire);
  const p = G.player; p.moveTarget = null; p.target = null; p.lock = null;
  addText(e, '……', '#c06aff', true, -80);
  BGM.duck && BGM.duck(0.3);
}
function heroCineTick(e, dt) {
  const T = G.time, C = e.cine, B = e.data.hero.berserk, p = G.player;
  heroCleanse(e);
  if (C.ph === 'walk') {
    const cx = CFG.MAP_W / 2, cy = CFG.MAP_H / 2, d = norm(cx - e.x, cy - e.y);
    e.face = faceFrom(cx - e.x, cy - e.y);
    if (d.l > 0.12) { const st = Math.min(d.l, B.walk * dt); e.x += d.x * st; e.y += d.y * st; e.moving = true; }
    else { e.moving = false; C.ph = 'roar'; C.t0 = T; e.face = faceFrom(p.x - e.x, p.y - e.y); heroAnim(e, 'berserk', B.anim); e.anim.bz = true; SFX.play('charge', 0.8); }
    if (T - C.t0 > 6) { e.x = cx; e.y = cy; }                       // 막혀서 못 가면 가운데로
    return;
  }
  const t = T - C.t0;
  e.moving = false;
  // 기 모으기: 바닥에서 검은 기운이 빨려 들어옴
  if (t < B.roarAt && Math.random() < 0.6) {
    const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 1.5;
    spawnParticles(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, { n: 1, color: ['#14061e', '#5a2a8a', '#a060ff'], speed: 0.3, up: 1, size: 4, life: 0.6, toward: e });
    G.shake = Math.max(G.shake || 0, 0.05 + 0.12 * t / B.roarAt);
  }
  if (!C.roared && t >= B.roarAt) {                                  // 괴성
    C.roared = true; SFX.play('roar'); G.shake = Math.max(G.shake || 0, 0.45); hitStop(0.08);
    addText(e, '크아아아아!!', '#c06aff', true, -95);
    for (let k = 0; k < 4; k++) G.delayed.push({ t: k * 0.22, fn: () => { if (!e.dead) addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.7, color: '#7a2ad0', r: 2 + k * 1.2 }); } });
    heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.7, r: 3.5, col: '150,80,255' });
  }
  if (t >= B.roarAt && t < B.climax) {                                // 포효하는 동안: 계속 흔들림 + 검은 불티가 솟음
    G.shake = Math.max(G.shake || 0, 0.16 + 0.06 * Math.sin(T * 30));
    if (Math.random() < 0.8) spawnParticles(e.x + (Math.random() - 0.5) * 1.4, e.y + (Math.random() - 0.5) * 1.4, { n: 2, color: ['#0a0210', '#3a1458', '#8a4ad0', '#c090ff'], speed: 1.2, up: 6, size: 5, life: 1.0 });
    if (!C.ring2 && t > (B.roarAt + B.climax) / 2) { C.ring2 = true; SFX.play('quake', 0.6); heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.6, r: 2.8, col: '120,50,220' }); }
  }
  if (!C.burst && t >= B.climax) {                                    // 변신 폭발: 광폭화
    C.burst = true; heroBerserkBurst(e);
  }
  if (t >= B.anim) { e.cine = null; if (G.cine === e) G.cine = null; e.anim = null; BGM.duck && BGM.duck(1); }
}
function heroBerserkBurst(e) {
  const H = e.data.hero;
  e.berserk = true; e.spd *= H.berserk.spd;
  BGM.play('rage');   // 광폭화 곡
  const heal = e.maxHp - e.hp; e.hp = e.maxHp; if (heal > 0) addText(e, '+' + Math.round(heal), '#c06aff', true, -50);   // 광폭화: HP 가득 (사용자)
  addText(e, '광폭화!', '#c06aff', true, -80); SFX.play('warcry'); SFX.play('boom', 1); G.shake = Math.max(G.shake || 0, 0.8); hitStop(0.15);
  for (let k = 0; k < 3; k++) G.delayed.push({ t: k * 0.25, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.6, color: '#6a2aa0', r: 2.5 + k }) });
  spawnParticles(e.x, e.y, { n: 60, color: ['#1a0a24', '#3a1450', '#8a4ad0', '#000'], speed: 4, up: 6, size: 6, life: 1.3 });
  heroFx({ type: 'darkburst', x: e.x, y: e.y, dur: 1.6, r: 3.8 }); heroFx({ type: 'flash', x: e.x, y: e.y, dur: 0.6, black: true });
  heroFireLine(heroArcPts(e.x, e.y, 2.4, 0, Math.PI * 2, 18), e);
}
// ---------------- 광폭화 2페이즈: 맹세의 낙인 (2026-12-11 사용자) ----------------
// HP 40% 아래 → 짧은 강제 연출: 하늘이 일식처럼 어두워지고 검은 태양이 뜸 → 괴성 → 검에 검은 불꽃이 붙음(흑염 대검)
function heroOathStart(e) {
  e.cine = { ph: 'oath', t0: G.time }; G.cine = e;
  e.act = null; e.guardT = 0; e.windupT = 0; e.curAtk = null; e.moving = false;
  heroCleanse(e);
  G.projectiles = G.projectiles.filter(q => q.team !== 'enemy');
  G.hazards = (G.hazards || []).filter(h => h.bfire);
  const p = G.player; p.moveTarget = null; p.target = null;
  heroAnim(e, 'buff', e.data.hero.oath.cine); e.face = faceFrom(p.x - e.x, p.y - e.y);
  const nm = document.getElementById('cine-name'); if (nm) nm.textContent = '맹세의 낙인';
  addText(e, '……', '#c06aff', true, -80);
}
function heroOathTick(e, dt) {
  const T = G.time, C = e.cine, O = e.data.hero.oath, t = T - C.t0;
  heroCleanse(e); e.moving = false;
  if (!C.ecl && t >= O.eclipseAt) { C.ecl = true; G.eclipse = { t0: T, src: e }; SFX.play('charge', 0.9); }
  if (t < O.roarAt && Math.random() < 0.5) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 2; spawnParticles(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, { n: 1, color: ['#0a0210', '#5a2a8a'], speed: 0.3, up: 1, size: 4, life: 0.6, toward: e }); }
  if (!C.roared && t >= O.roarAt) {
    C.roared = true; SFX.play('roar'); G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.06);
    addText(e, '맹세의 낙인!', '#c06aff', true, -95);
    heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.7, r: 3.2, col: '150,80,255' });
  }
  if (t >= O.roarAt && t < O.igniteAt) G.shake = Math.max(G.shake || 0, 0.12 + 0.05 * Math.sin(T * 30));
  if (!C.lit && t >= O.igniteAt) {                                 // 흑염 대검: 검에 불이 붙음
    C.lit = true; e.ph2 = true; e.slashMul = O.slashR;
    BGM.play('eclipse');   // 2페이즈 맹세의 낙인 곡
    SFX.play('boom', 0.9); SFX.play('fire', 1); G.shake = Math.max(G.shake || 0, 0.6); hitStop(0.1);
    heroFx({ type: 'darkburst', x: e.x, y: e.y, dur: 1.2, r: 2.6 }); heroFx({ type: 'flash', x: e.x, y: e.y, dur: 0.4, black: true });
    spawnParticles(e.x, e.y, { n: 40, color: ['#0a0210', '#3a1458', '#8a4ad0', '#c090ff'], speed: 3.5, up: 6, size: 5, life: 1.1 });
    addText(e, '흑염 대검', '#e0c0ff', true, -60);
  }
  if (t >= O.cine) { e.cine = null; if (G.cine === e) G.cine = null; e.anim = null; }
}
// 일식: 화면이 어두워지고 하늘에 검은 태양 (용사가 살아 있는 동안)
function drawEclipse(ctx) {
  const E = G.eclipse; if (!E) return;
  if (!E.src || E.src.dead || G.floor !== 40) { E.out = E.out || G.time; }
  const T = G.time, k = clamp((T - E.t0) / 1.2, 0, 1) * (E.out ? clamp(1 - (T - E.out) / 1.5, 0, 1) : 1);
  if (E.out && k <= 0) { G.eclipse = null; return; }
  const W = Render.W, H = Render.H;
  ctx.save();
  // 어둠 + 가장자리 보랏빛 비네트
  ctx.fillStyle = `rgba(6,0,14,${0.42 * k})`; ctx.fillRect(-50, -50, W + 100, H + 100);
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(30,0,50,${0.5 * k})`);
  ctx.fillStyle = vg; ctx.fillRect(-50, -50, W + 100, H + 100);
  // 검은 태양
  const sx = W / 2, sy = 150 - 40 * (1 - k), r = 40;
  ctx.globalCompositeOperation = 'lighter';
  const cg = ctx.createRadialGradient(sx, sy, r * 0.9, sx, sy, r * 2.6);
  cg.addColorStop(0, `rgba(230,190,255,${1 * k})`); cg.addColorStop(0.2, `rgba(160,80,240,${0.65 * k})`); cg.addColorStop(1, 'rgba(60,10,120,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 14; i++) {                                    // 코로나 빛살 (천천히 돎)
    const a = T * 0.25 + i * Math.PI * 2 / 14, L = r * (1.7 + 0.5 * Math.sin(T * 2 + i * 1.7));
    const g = ctx.createLinearGradient(sx + Math.cos(a) * r, sy + Math.sin(a) * r, sx + Math.cos(a) * L, sy + Math.sin(a) * L);
    g.addColorStop(0, `rgba(235,205,255,${0.8 * k})`); g.addColorStop(1, 'rgba(120,40,220,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); ctx.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(0,0,0,${k})`; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,230,255,${0.9 * k})`; ctx.lineWidth = 1.5; ctx.shadowColor = '#d0a0ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
const HERO_BLADE = {"walk":[300,270,[[88.2,164.2,168.3,219.9],[84.2,168.0,163.6,226.9],[83.5,170.5,161.0,229.6],[84.2,169.7,160.9,230.4],[87.1,168.3,165.2,226.1],[89.2,165.4,171.3,220.4],[94.5,162.4,180.2,211.8],[98.0,161.3,186.0,207.7],[102.1,162.8,192.7,203.7],[104.6,164.2,197.2,203.8],[105.5,166.0,198.2,204.2],[104.2,167.6,195.8,207.8],[101.8,166.5,192.5,207.9],[97.6,163.8,185.1,209.0],[94.7,162.4,179.9,210.2],[90.9,161.5,175.6,211.5],[86.7,164.1,167.9,218.0],[84.5,166.5,164.3,222.8],[82.8,170.4,160.6,229.9],[83.3,171.2,160.5,231.0],[85.1,169.6,162.6,226.3],[90.0,164.6,171.5,220.6],[92.8,162.8,177.7,213.8],[97.5,162.1,187.3,207.8],[100.7,162.6,193.9,206.9],[103.2,164.3,196.7,205.4],[104.9,167.1,197.6,206.8],[103.2,167.7,195.6,209.1],[99.7,165.5,189.8,210.5],[96.0,163.6,185.0,211.0]]],"base":[260,270,[[89.8,169.8,177.3,216.0]]],"attack":[560,320,[[239.0,217.8,326.5,261.0],[229.1,212.5,310.6,256.1],[267.7,273.6,201.7,204.3],[322.7,221.4,370.4,272.5],[324.5,208.5,374.2,251.7],[324.5,198.7,377.8,235.9],[389.0,156.7,457.0,157.9],[340.7,170.5,378.1,112.4],[188.1,207.4,123.9,257.6],[239.5,217.8,331.0,262.2],[239.9,218.1,329.9,261.4]]],"guard":[300,300,[[108.4,202.9,194.7,244.9],[97.6,196.5,177.0,238.4],[89.0,203.9,163.9,262.0],[86.5,199.1,163.4,248.0],[186.8,162.9,96.6,184.3],[110.8,180.9,190.9,139.4],[124.4,169.9,189.3,125.8],[90.0,203.8,167.0,263.2],[107.6,208.8,200.6,251.0],[112.5,202.1,197.7,244.9]]],"rush":[420,300,[[166.5,201.0,258.7,246.7],[157.2,202.3,240.0,246.3],[141.9,197.7,209.6,258.8],[164.6,179.9,237.1,232.3],[180.8,181.3,262.6,231.1],[167.2,179.3,258.8,212.7],0,[153.7,214.0,232.1,261.2],[158.7,212.4,245.6,257.0],[168.5,201.9,258.1,244.9],[167.1,200.7,261.4,248.2]]],"ult":[520,360,[[216.9,255.2,311.1,301.8],[211.7,255.3,289.3,297.8],[235.9,313.1,179.9,244.1],[248.1,107.1,162.7,80.5],[261.0,118.4,178.9,77.8],[301.4,278.1,368.9,330.6],[305.2,274.7,386.0,334.1],[217.5,259.0,308.9,305.4],[218.5,257.1,307.5,300.1]]],"buff":[320,460,[[119.4,359.0,205.9,400.5],[115.1,324.3,212.9,279.8],[100.2,238.1,173.4,180.1],[123.0,216.5,182.8,156.8],[130.4,200.5,155.3,120.6],[149.5,199.0,156.0,110.9],[141.6,199.1,153.8,114.1],[137.4,202.9,153.7,114.6],[119.3,227.3,147.4,140.6],[118.5,357.0,206.5,401.1],[119.4,358.2,207.9,400.3]]],"berserk":[380,420,[[151.5,319.0,238.3,361.7],[136.5,314.8,224.0,360.2],[135.6,320.5,218.4,361.6],[129.3,320.1,206.9,371.5],[103.4,279.9,42.4,204.6],[147.6,324.9,231.6,365.2],[149.9,318.9,237.4,359.2],[151.2,318.2,238.7,361.0]]]};   // 시트·프레임마다 칼 손잡이(x1,y1) → 칼끝(x2,y2), 그림 좌표 (사용자가 원본에 칠한 노란 중심축 → art/units/lizard_hero/balde, /home/claude/blade2/map.py, 0 = 칼 안 보임)
// 흑염 대검: 지금 그려진 시트·프레임의 칼날을 따라 검은 불꽃 (render가 e._sf에 지금 장면을 남김, 2026-12-11 사용자: 모션 그림 다 있으니 동작 중에도)
function heroBladeFlames(e, H) {
  if (!e.ph2 || !e.flPs || !e._sf) return;
  const S = e._sf, B = HERO_BLADE[S.key]; if (!B) return;
  const L = B[2][S.f]; if (!L) return;
  const f = e.face < 0 ? -1 : 1, sh = (SPRITE_SHIFT[e.kind] || 0) * H * f, sk = (SPRITE_SINK[e.kind] || 0) * H, sc = S.scale;
  const P = (ix, iy) => [sh + (ix - S.sw / 2) * sc * f, sk + (iy - S.sh + S.pad) * sc];
  for (let i = 0; i < 6; i++) {
    const q = Math.random(), [x, y] = P(L[0] + (L[2] - L[0]) * q, L[1] + (L[3] - L[1]) * q);
    e.flPs.push({ x: x + (Math.random() - 0.5) * 4, y: y + (Math.random() - 0.5) * 4, vx: 0, vy: -(18 + Math.random() * 26), t: 0, life: 0.3 + Math.random() * 0.35,
      s: 5 + Math.random() * 6 + q * 5, dark: Math.random() < 0.5, ph: Math.random() * 6.28, sp: Math.random() < 0.06, front: true });
  }
}
// 연출 중 화면 위아래 검은 띠 + 아래 이름 (DOM #cine, HUD를 덮음)
function drawHeroCine() {
  const e = G.cine, on = !!e && G.state === 'play';
  const ct = on && e.cine ? G.time - e.cine.t0 : 0;
  const nm = on && e.cine && (e.cine.ph === 'roar' ? ct > 0.4 && ct < e.data.hero.berserk.anim - 0.4 : e.cine.ph === 'oath' ? ct > e.data.hero.oath.roarAt - 0.1 && ct < e.data.hero.oath.cine - 0.2 : false);
  const b = document.body;
  if (b.classList.contains('cine') !== on) b.classList.toggle('cine', on);
  if (b.classList.contains('cine-name') !== nm) b.classList.toggle('cine-name', nm);
}
// 가드: 걸려 있던 지속 피해·약화를 모두 지움 (2026-12-11 사용자)
function heroCleanse(e) {
  e.burnStacks = 0; e.burnT = 0; e.dotT = 0; e.dotDps = 0; e.chill = 0; e.chillT = 0; e.chillStore = 0;
  e.brandT = 0; e.slowT = 0; e.mistT = 0; e.rootT = 0;
}
function heroStartGuard(e) {
  const G_ = e.data.hero.guard;
  if (e.burnStacks > 0 || e.dotT > 0 || e.chill > 0 || e.brandT > 0) { addText(e, '정화', '#e8f6ff', false, -90); spawnParticles(e.x, e.y, { n: 16, color: ['#ffffff', '#cfe8ff', '#8fc8ff'], speed: 1.4, up: 4, size: 3, life: 0.7 }); }
  heroCleanse(e); addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.45, color: '#cfe8ff', r: 1.5 });
  e.hcd.guard = G_.cd; e.guardT = G_.dur; e.guardHit = false;
  heroAnim(e, 'guard', G_.dur); e.anim.guard = true;
  addText(e, '방패 가드', '#cfe0ff', false, -70);
}
function heroStartUlt(e) {
  const U = e.data.hero.ult, T = G.time;
  e.hcd.ult = U.cd; e.aim = { x: G.player.x, y: G.player.y };
  e.act = { k: 'ult', hitAt: T + U.windup, until: T + U.dur };
  heroAnim(e, 'ult', U.dur, U.windup);
  addText(e, e.berserk ? '흑검 일섬!' : '용사의 일격!', e.berserk ? '#c06aff' : '#ffffff', true, -80); SFX.play('charge', 0.9);
}
function heroUltDirs(e) { const U = e.data.hero.ult, a0 = Math.atan2(e.aim.y - e.y, e.aim.x - e.x); return e.berserk ? [a0 - U.spread, a0, a0 + U.spread] : [a0]; }
function heroUltFire(e) {
  const U = e.data.hero.ult;
  SFX.play('swing', 1); SFX.play('boom', 0.5); G.shake = Math.max(G.shake || 0, 0.35); hitStop(0.06);
  heroFx({ type: 'flash', x: e.x, y: e.y, dur: 0.25, black: !!e.berserk }); heroFx({ type: 'shock', x: e.x, y: e.y, dur: 0.5, r: 2.4, col: e.berserk ? '150,80,255' : '255,255,255' });
  for (const a of heroUltDirs(e)) fireProjectile(e, { vx: Math.cos(a) * U.speed, vy: Math.sin(a) * U.speed, speed: U.speed, mult: U.mult, kind: 'swordwave', color: '#ffffff',
    size: 16, life: U.range / U.speed, pierce: true, hitR: U.w, black: !!e.berserk, trailD: 0 });
}
function heroStartBuff(e) {
  const B = e.data.hero.buff, T = G.time;
  e.hcd.buff = B.cd;
  e.act = { k: 'buff', hitAt: T + B.peak, until: T + B.dur };
  heroAnim(e, 'buff', B.dur);
  addText(e, e.berserk ? '검은 맹세!' : '용사의 축복!', e.berserk ? '#c06aff' : '#ffe68a', true, -80); SFX.play('levelup', 0.6);
}
function heroBuffFire(e) {
  const B = e.data.hero.buff;
  const list = e.berserk ? [e] : G.enemies.filter(o => !o.dead && (o.party || o === e));
  for (const o of list) {
    if (o !== e) { const h = Math.round(o.maxHp * B.heal); o.hp = Math.min(o.maxHp, o.hp + h); addText(o, '+' + h, '#8eff8e', false, -40); }
    o.buffT = B.time; o.buffAtk = e.berserk ? B.bzAtk : B.atk; o.buffSpd = 0.1;
    addEffect({ type: 'ring', x: o.x, y: o.y, max: 0.6, color: e.berserk ? '#8a4ad0' : '#ffe68a', r: 1.3 });
    spawnParticles(o.x, o.y, { n: 14, color: e.berserk ? ['#3a1450', '#8a4ad0'] : ['#fff6c0', '#ffd23f'], speed: 1.2, up: 4, size: 4, life: 0.9 });
  }
  if (e.berserk) heroFireLine(heroArcPts(e.x, e.y, 2.2, 0, Math.PI * 2, 16), e);
  heroFx({ type: 'pillar', x: e.x, y: e.y, dur: 1.0, black: !!e.berserk });
}

// 가드 중 피격: 피해 0 (applyHit에서 부르고 바로 끝냄) — 막힌 자리에서 방패 불꽃, 방패막이 번쩍
function heroGuardBlock(tgt, src) {
  if (src && src.team !== 'enemy') { tgt.guardHit = true; tgt.guardHitT = G.time; }
  tgt.guardFlash = G.time;
  if (!(tgt.guardTxt > G.time)) { addText(tgt, '막음', '#cfe0ff', false, -50); tgt.guardTxt = G.time + 0.35; SFX.play('block', 0.7); }
  if (!(tgt.guardSpk > G.time) && src) {
    tgt.guardSpk = G.time + 0.08;
    const d = norm(src.x - tgt.x, src.y - tgt.y);
    spawnParticles(tgt.x + d.x * 0.9, tgt.y + d.y * 0.9, { n: 6, color: ['#ffffff', '#cfe8ff', '#8fc8ff'], speed: 3.5, up: 2.5, size: 3, life: 0.3 });
  }
}
// 가드 중 방패막: 몸을 감싼 반투명 빛 막 + 적 쪽으로 밝은 방패 호, 맞을 때마다 번쩍 (몸 앞에 그림)
function drawHeroGuard(ctx, e, s, H) {
  if (!(e.guardT > 0)) return;
  const T = G.time, fl = clamp(1 - (T - (e.guardFlash || -9)) / 0.25, 0, 1), cy = s.y - H * 0.36;
  const up = clamp((e.data.hero.guard.dur - e.guardT) / 0.15, 0, 1), end = clamp(e.guardT / 0.2, 0, 1), a = up * end;
  const p = ISO.toScreen(G.player.x, G.player.y), ang = Math.atan2(p.y - cy, p.x - s.x);
  const rx = H * 0.36, ry = H * 0.46;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(s.x, cy, H * 0.2, s.x, cy, ry);
  g.addColorStop(0, 'rgba(120,180,255,0)'); g.addColorStop(0.75, `rgba(140,200,255,${(0.12 + 0.25 * fl) * a})`); g.addColorStop(1, `rgba(220,240,255,${(0.35 + 0.4 * fl) * a})`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  // 육각 무늬가 천천히 흐름
  ctx.strokeStyle = `rgba(200,230,255,${(0.18 + 0.3 * fl) * a})`; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const yy = cy - ry + ((T * 30 + i * ry / 3) % (ry * 2)); const w = rx * Math.sqrt(Math.max(0, 1 - ((yy - cy) / ry) ** 2)); ctx.beginPath(); ctx.moveTo(s.x - w, yy); ctx.lineTo(s.x + w, yy); ctx.stroke(); }
  // 적 쪽 방패 호
  ctx.shadowColor = '#bfe0ff'; ctx.shadowBlur = 14 + 16 * fl;
  ctx.strokeStyle = `rgba(235,248,255,${(0.6 + 0.4 * fl) * a})`; ctx.lineWidth = 3 + 3 * fl;
  ctx.beginPath(); ctx.ellipse(s.x, cy, rx * 1.02, ry * 1.02, 0, ang - 0.9, ang + 0.9); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(160,210,255,${0.5 * a})`; ctx.beginPath(); ctx.ellipse(s.x, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ---------------- 검은 불길 (광폭화 뒤 기술이 지나간 자리, 이어진 띠) ----------------
// 불길 하나 = 꺾은선(pts) + 폭 w. 밟으면 검은 화상. 오토는 선 장판(line hazard)으로 보고 걸어서 빠짐
function heroFireLine(pts, src, extra) {
  const F = src.data.hero.fire, T = G.time;
  pts = pts.map(q => ({ x: clamp(q.x, 0.3, CFG.MAP_W - 0.3), y: clamp(q.y, 0.3, CFG.MAP_H - 0.3) }));
  const f = Object.assign({ pts, w: F.w, t0: T, until: T + F.dur, src, seed: Math.random() * 6, hz: [] }, extra || {});
  (G.bfires = G.bfires || []).push(f);
  for (let k = 0; k + 1 < pts.length; k++) { const h = { shape: 'line', x1: pts[k].x, y1: pts[k].y, x2: pts[k + 1].x, y2: pts[k + 1].y, w: F.w, until: f.until, dur: F.dur, noDraw: true, bfire: true }; f.hz.push(h); G.hazards.push(h); }
  return f;
}
function heroArcPts(cx, cy, r, a0, a1, n) { const out = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } return out; }
function fireDist(f, u) { let m = 99; for (let k = 0; k + 1 < f.pts.length; k++) m = Math.min(m, segDist({ x1: f.pts[k].x, y1: f.pts[k].y, x2: f.pts[k + 1].x, y2: f.pts[k + 1].y }, u)); return m; }
function updateHeroFx(dt) {
  const p = G.player;
  if (G.bfFloor !== G.floor) { G.bfires = []; G.hfx = []; G.bfFloor = G.floor; p.bfT = 0; }
  G.bfires = (G.bfires || []).filter(f => G.time < f.until);
  G.hfx = (G.hfx || []).filter(f => G.time < f.t0 + f.dur);
  // 날아가는 검기: 광폭화면 지나간 길에 이어진 검은 불길 (끝점이 검기를 따라감)
  for (const pr of G.projectiles) if (pr.kind === 'swordwave' && pr.black) {
    if (!pr.fire) pr.fire = heroFireLine([{ x: pr.x, y: pr.y }, { x: pr.x, y: pr.y }], pr.src);
    const f = pr.fire, e = f.pts[1]; e.x = clamp(pr.x, 0.3, CFG.MAP_W - 0.3); e.y = clamp(pr.y, 0.3, CFG.MAP_H - 0.3);
    f.hz[0].x2 = e.x; f.hz[0].y2 = e.y; f.until = f.hz[0].until = G.time + pr.src.data.hero.fire.dur;
  }
  if (!p.dead) for (const f of G.bfires) if (G.time - f.t0 > 0.15 && fireDist(f, p) <= f.w / 2 && !(p.invulnT > 0)) {
    const F = f.src.data.hero.fire;
    if (!(p.bfT > 0)) { p.bfTick = 0.5; addText(p, '검은 화상', '#c06aff', false, -30); }
    p.bfT = F.burn; p.bfDps = f.src.atk * F.pct; p.bfSrc = f.src;
  }
  if (p.bfT > 0 && !p.dead) {
    p.bfT -= dt; p.bfTick = (p.bfTick || 0.5) - dt;
    if (Math.random() < 0.3) spawnParticles(p.x, p.y, { n: 1, color: ['#14061e', '#6a2aa0', '#b06aff'], speed: 0.3, up: 2, life: 0.6, size: 4 });
    if (p.bfTick <= 0) {
      p.bfTick = 0.5;
      const d = Math.max(1, Math.round(p.bfDps * 0.5));
      p.hp -= d; addText(p, String(d), '#b06aff');
      if (p.hp <= 0) { p.hp = 0; onDeath(p, p.bfSrc); }
    }
  }
}

// ---------------- 그리기 ----------------
// 꺾은선을 따라 일정 간격 점 (불꽃 혀 자리)
function firePoints(pts, step) {
  const out = [];
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(L / step));
    for (let i = 0; i < n; i++) out.push({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n, d: Math.atan2(b.y - a.y, b.x - a.x) });
  }
  const z = pts[pts.length - 1]; out.push({ x: z.x, y: z.y, d: out.length ? out[out.length - 1].d : 0 });
  return out;
}
// 바닥: 이어진 검은 불길 띠 + 필사기 예고 띠
function drawHeroGround(ctx) {
  const T = G.time;
  for (const f of G.bfires || []) {
    const life = clamp((f.until - T) / 0.7, 0, 1), grow = clamp((T - f.t0) / 0.2, 0, 1), w = f.w * grow;
    ctx.save(); ctx.globalAlpha = life; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); f.pts.forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); };
    const px = w * CFG.TILE_H * 0.95;                    // 바닥에 눌린 띠 두께 (쿼터뷰라 세로 기준)
    path(); ctx.strokeStyle = 'rgba(110,40,210,0.22)'; ctx.lineWidth = px * 1.6; ctx.shadowColor = '#8a3aff'; ctx.shadowBlur = 22; ctx.stroke();   // 보랏빛 번짐
    path(); ctx.strokeStyle = 'rgba(12,3,20,0.55)'; ctx.lineWidth = px * 0.8; ctx.shadowColor = 'rgba(12,3,20,0.9)'; ctx.shadowBlur = 16; ctx.stroke();   // 그을린 바닥 (가장자리 번짐)
    path(); ctx.strokeStyle = `rgba(150,70,240,${0.16 + 0.08 * Math.sin(T * 9 + f.seed)})`; ctx.lineWidth = px * 0.35; ctx.shadowColor = '#9a4aff'; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;   // 자국 속 불씨
    ctx.restore();
    // 잔불 (2026-12-11 사용자: 검기·오로라처럼 입자 불꽃으로) — 띠 위 아무 곳에서 피어나 위로 일렁이며 사라짐
    const dt = Math.min(0.05, Math.max(0, T - (f.flT || T))); f.flT = T;
    const ps = f.ps || (f.ps = []);
    let len = 0; for (let k = 0; k + 1 < f.pts.length; k++) len += Math.hypot(f.pts[k + 1].x - f.pts[k].x, f.pts[k + 1].y - f.pts[k].y);
    const nS = dt * len * 130 * life * grow, nI = Math.floor(nS) + (Math.random() < nS % 1 ? 1 : 0);
    for (let i = 0; i < nI; i++) {
      let r = Math.random() * len, q = f.pts[0], d = { x: 0, y: 0 };
      for (let k = 0; k + 1 < f.pts.length; k++) { const A = f.pts[k], B = f.pts[k + 1], L = Math.hypot(B.x - A.x, B.y - A.y); if (r <= L || k + 2 === f.pts.length) { const t = L ? Math.min(1, r / L) : 0; q = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; d = L ? { x: (B.x - A.x) / L, y: (B.y - A.y) / L } : d; break; } r -= L; }
      const off = (Math.random() - 0.5) * f.w * 0.8;
      ps.push({ x: q.x - d.y * off, y: q.y + d.x * off, z: 0, vz: 34 + Math.random() * 40, vx: 0, t: 0, life: 0.5 + Math.random() * 0.6, s: 10 + Math.random() * 9, dark: Math.random() < 0.62, ph: Math.random() * 6.28, sp: Math.random() < 0.08 });
    }
    let j = 0;
    for (const q of ps) { q.t += dt; if (q.t >= q.life) continue; q.ph += dt * 9; q.vx += Math.sin(q.ph) * 40 * dt; q.vx *= 0.94; q.vz += 10 * dt; q.z += q.vz * dt; q.dx = (q.dx || 0) + q.vx * dt; ps[j++] = q; }
    ps.length = j;
    ctx.save();
    for (const q of ps) if (q.dark) {
      const o = ISO.toScreen(q.x, q.y), x = o.x + q.dx, y = o.y - q.z, k = q.t / q.life, rr = q.s * (1 - k * 0.7), al = (1 - k) * 0.85;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, `rgba(20,4,34,${al})`); g.addColorStop(0.6, `rgba(55,12,95,${al * 0.6})`); g.addColorStop(1, 'rgba(40,8,70,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.75, rr * 1.25, 0, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const q of ps) if (!q.dark) {
      const o = ISO.toScreen(q.x, q.y), x = o.x + q.dx, y = o.y - q.z, k = q.t / q.life;
      if (q.sp) { ctx.fillStyle = `rgba(230,190,255,${1 - k})`; ctx.fillRect(x, y, 2, 2); continue; }
      const rr = q.s * (1 - k * 0.8), al = (1 - k) * (1 - k * 0.6) * 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, `rgba(225,175,255,${al})`); g.addColorStop(0.45, `rgba(150,60,235,${al * 0.7})`); g.addColorStop(1, 'rgba(90,20,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.7, rr * 1.3, 0, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  for (const e of G.enemies) {
    if (e.dead || !e.data.hero || !e.act || e.act.k !== 'ult' || e.act.fired) continue;
    const U = e.data.hero.ult, k = clamp(1 - (e.act.hitAt - T) / U.windup, 0, 1);
    for (const a of heroUltDirs(e)) {
      const d = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -d.y * U.w, y: d.x * U.w }, L = U.range;
      const q = [[e.x + n.x, e.y + n.y], [e.x + d.x * L + n.x, e.y + d.y * L + n.y], [e.x + d.x * L - n.x, e.y + d.y * L - n.y], [e.x - n.x, e.y - n.y]].map(([x, y]) => ISO.toScreen(x, y));
      ctx.beginPath(); q.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.closePath();
      ctx.fillStyle = e.berserk ? `rgba(90,30,140,${0.12 + 0.25 * k})` : `rgba(255,255,255,${0.08 + 0.22 * k})`; ctx.fill();
      ctx.strokeStyle = e.berserk ? 'rgba(170,90,255,0.9)' : 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      const m = ISO.toScreen(e.x + d.x * L * k, e.y + d.y * L * k), o = ISO.toScreen(e.x, e.y);   // 차오르는 안쪽 줄
      ctx.strokeStyle = e.berserk ? 'rgba(200,140,255,0.8)' : 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(m.x, m.y); ctx.stroke();
    }
  }
}
// 광폭화 검은 오로라 (2026-12-11 사용자: "체력바 불타는 것처럼 은은한 불꽃") — 보스 HP 막대 불길(BossFlame)과 같은 입자 방식
// 몸 윤곽(타원) 둘레에서 입자가 피어올라 일렁이며 사라짐: 검보라 덩어리(뒤) + 보랏빛 불길(더하기 혼합) + 불티. back = 몸 뒤, front = 몸 앞 일부
function heroFlameStep(e, H) {
  const now = G.time, dt = Math.min(0.05, Math.max(0, now - (e.flT || now))); e.flT = now;
  const ps = e.flPs || (e.flPs = []);
  const n = Math.round(dt * 420 + (Math.random() < (dt * 420) % 1 ? 1 : 0));
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());     // 몸 전체(타원 안 아무 곳)에서 고르게
    const x = Math.cos(ang) * rr * H * 0.3, y = -H * 0.48 + Math.sin(ang) * rr * H * 0.48;
    const dark = Math.random() < 0.45;
    ps.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: -(22 + Math.random() * 30), t: 0, life: 0.45 + Math.random() * 0.5,
              s: (dark ? 9 : 6) + Math.random() * 6, dark, ph: Math.random() * 6.28, sp: Math.random() < 0.07, front: Math.random() < 0.55 });
  }
  for (let i = 0; i < 4 * dt * 60 / 4; i++) if (Math.random() < 0.5) ps.push({ x: (Math.random() - 0.5) * H * 0.7, y: 0, vx: 0, vy: -(8 + Math.random() * 10), t: 0, life: 0.6 + Math.random() * 0.5, s: 8 + Math.random() * 6, dark: Math.random() < 0.6, ph: Math.random() * 6.28, front: Math.random() < 0.5 });   // 발밑
  let j = 0;
  for (const q of ps) {
    q.t += dt; if (q.t >= q.life) continue;
    q.ph += dt * 9; q.vx += Math.sin(q.ph + q.y * 0.08) * 40 * dt; q.vx *= 0.94; q.vy -= 10 * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; ps[j++] = q;
  }
  ps.length = j;
}
function drawHeroAura(ctx, e, s, H, front) {
  if (!e.berserk) { if (e.flPs) e.flPs.length = 0; return; }
  if (!front) { heroFlameStep(e, H); heroBladeFlames(e, H); }
  const ps = e.flPs || [], now = G.time;
  ctx.save();
  if (!front) {   // 몸 뒤 은은한 보랏빛 + 발밑 그림자
    const fl = 0.55 + Math.sin(now * 11) * 0.1 + Math.sin(now * 17.3) * 0.08;
    ctx.globalCompositeOperation = 'lighter';
    const og = ctx.createRadialGradient(s.x, s.y - H * 0.5, H * 0.15, s.x, s.y - H * 0.5, H * 0.75);
    og.addColorStop(0, `rgba(120,50,220,${0.22 * fl})`); og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.5, H * 0.55, H * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const fg = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, H * 0.45);
    fg.addColorStop(0, 'rgba(10,0,18,0.6)'); fg.addColorStop(0.8, `rgba(90,30,170,${0.25 * fl})`); fg.addColorStop(1, 'rgba(90,30,170,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(s.x, s.y, H * 0.45, H * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 1) 검은 불꽃 몸통 (어두운 덩어리)
  for (const q of ps) if (q.dark && q.front === !!front) {
    const k = q.t / q.life, r = q.s * (1 - k * 0.7), a = (1 - k) * (front ? 0.45 : 0.75), x = s.x + q.x, y = s.y + q.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(20,4,34,${a})`); g.addColorStop(0.6, `rgba(55,12,95,${a * 0.6})`); g.addColorStop(1, 'rgba(40,8,70,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.75, r * 1.25, 0, 0, 6.283); ctx.fill();
  }
  // 2) 보랏빛 불길·불티 (더하기 혼합)
  ctx.globalCompositeOperation = 'lighter';
  for (const q of ps) if (!q.dark && q.front === !!front) {
    const k = q.t / q.life, x = s.x + q.x, y = s.y + q.y;
    if (q.sp) { ctx.fillStyle = `rgba(230,190,255,${1 - k})`; ctx.fillRect(x, y, 2, 2); continue; }
    const r = q.s * (1 - k * 0.8), a = (1 - k) * (1 - k * 0.6) * (front ? 0.55 : 0.7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(225,175,255,${a})`); g.addColorStop(0.45, `rgba(150,60,235,${a * 0.7})`); g.addColorStop(1, 'rgba(90,20,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 1.3, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}
// 검기 투사체 (2026-12-11 사용자 스케치: 반쯤 땅에 박힌 칼날): 진행 방향을 품은 세로 초승달 판이 아래쪽 ~30%는 땅속에 묻힌 채
// 바닥을 가르며 나아감. 3D로 계산해 쿼터뷰로 투영 → 어느 방향(8방향 포함)으로 쏴도 모양이 맞게 보임
// 흰 심 + 금빛·하얀 불꽃이 뒤로 휘날림, 땅에 닿는 곳은 빛나는 틈 + 흙먼지 (광폭화면 검은 심 + 보랏빛 불꽃)
const WAVE_ZPX = 40, WAVE_ZS = 2.8;                              // 높이 1칸 = 화면 40px, 칼날은 세로로 2.8배 늘림 (용사 키만큼, 2026-12-11 사용자)
function waveCrescent(R, dFrac, cu, cz) {                       // (u 앞뒤, z 높이) 다각형: 바깥 원 앞쪽 반 + 뒤로 물러난 큰 안쪽 원
  const d = R * dFrac, Ri = Math.hypot(d, R), pts = [], N = 22, ft = Math.atan2(R, d);
  for (let i = 0; i <= N; i++) { const t = -Math.PI / 2 + Math.PI * i / N; pts.push([cu + Math.cos(t) * R, cz + Math.sin(t) * R]); }
  for (let i = 1; i < N; i++) { const f = ft - 2 * ft * i / N; pts.push([cu - d + Math.cos(f) * Ri, cz + Math.sin(f) * Ri]); }
  return pts;
}
function clipAboveGround(pts) {                                 // z >= 0 만 남김 (Sutherland–Hodgman, 한 변)
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const A = pts[i], B = pts[(i + 1) % pts.length], ia = A[1] >= 0, ib = B[1] >= 0;
    if (ia) out.push(A);
    if (ia !== ib) { const t = A[1] / (A[1] - B[1]); out.push([A[0] + (B[0] - A[0]) * t, 0]); }
  }
  return out;
}
function drawSwordWave(ctx, p) {
  const blk = p.black, T = G.time, L = Math.hypot(p.vx, p.vy) || 1, dx = p.vx / L, dy = p.vy / L;
  const C = blk ? { glow: '#9a4aff', out: 'rgba(150,80,255,0.55)', mid: '#2a0a36', core: '#000000', fl0: 'rgba(10,2,16,0.95)', fl1: 'rgba(70,20,110,0.8)', fl2: 'rgba(170,100,255,0)', slit: '200,140,255', dust: ['#14061e', '#5a2a8a', '#c090ff'] }
                : { glow: '#fff3c8', out: 'rgba(255,230,170,0.6)', mid: 'rgba(255,255,255,0.95)', core: '#ffffff', fl0: 'rgba(255,255,255,0.95)', fl1: 'rgba(255,215,130,0.75)', fl2: 'rgba(255,170,60,0)', slit: '255,240,200', dust: ['#ffffff', '#fff2c0', '#c8b48a'] };
  const R = (p.size / 16) * 2.0, cz = -0.32 * R;                // 칼날 반지름(칸), 중심을 땅 아래로 → 아래 30% 정도 묻힘
  const P = (u, z, w = 0) => { const q = ISO.toScreen(p.x + dx * u - dy * w, p.y + dy * u + dx * w); return { x: q.x, y: q.y - z * WAVE_ZPX * WAVE_ZS }; };
  const path = (pts, w = 0) => { ctx.beginPath(); pts.forEach(([u, z], i) => { const q = P(u, z, w * (1 - 0.7 * Math.min(1, Math.abs(z) / (R * 0.75)))); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.closePath(); };
  ctx.save();
  // 땅을 가른 자국: 칼날 두께만큼 넓은 틈이 뒤로 늘어지며 좁아짐 (땅 위에 3D로 깔아서 방향마다 맞게, 가장자리는 들쭉날쭉 갈라짐)
  const seed = p.seed || (p.seed = Math.random() * 100), N2 = 18, u0 = -R * 1.9, u1 = R * 0.62;
  const slit = (wMax, jag) => {
    const L2 = [], Rr = [];
    for (let i = 0; i <= N2; i++) {
      const q = i / N2, u = u0 + (u1 - u0) * q, w = wMax * Math.pow(q, 0.7) * (1 - Math.pow(Math.max(0, q - 0.88) / 0.12, 2) * 0.6);
      const j1 = 1 + jag * Math.sin(u * 7.3 + seed), j2 = 1 + jag * Math.sin(u * 6.1 + seed * 1.7 + 2);
      L2.push(P(u, 0, w * j1)); Rr.push(P(u, 0, -w * j2));
    }
    ctx.beginPath(); L2.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); for (let i = Rr.length - 1; i >= 0; i--) ctx.lineTo(Rr[i].x, Rr[i].y); ctx.closePath();
  };
  const g0 = P(u0, 0), g1 = P(u1, 0);
  const lin = (a0, a1) => { const g = ctx.createLinearGradient(g0.x, g0.y, g1.x, g1.y); g.addColorStop(0, `rgba(${C.slit},0)`); g.addColorStop(0.35, `rgba(${C.slit},${a0})`); g.addColorStop(1, `rgba(${C.slit},${a1})`); return g; };
  ctx.shadowColor = C.glow; ctx.shadowBlur = 18;
  slit(R * 0.34, 0.35); ctx.fillStyle = blk ? 'rgba(10,2,16,0.75)' : 'rgba(60,40,25,0.55)'; ctx.fill();    // 갈라진 땅 그림자
  slit(R * 0.24, 0.3); ctx.fillStyle = lin(0.35, 0.8); ctx.fill();                                        // 틈 속 빛
  ctx.shadowBlur = 8; slit(R * 0.08, 0.2); ctx.fillStyle = blk ? 'rgba(220,180,255,0.95)' : 'rgba(255,255,255,0.95)'; ctx.fill();   // 흰 심
  // 칼날을 태우는 불꽃 입자 (2026-12-11 사용자: 삼각형 불꽃 혀 대신 보스 막대처럼 은은한 불꽃) — 칼날 위에서 피어나 그 자리에 남으며 위로 일렁임 → 날아가는 뒤로 불길이 늘어짐
  ctx.shadowBlur = 0;
  const now = T, dt = Math.min(0.05, Math.max(0, now - (p.flT || now))); p.flT = now;
  const fps = p.flPs || (p.flPs = []);
  const nSpawn = Math.round(dt * 1100 * (p.size / 16));
  for (let i = 0; i < nSpawn; i++) {
    const t = -Math.PI / 2 + Math.PI * Math.random(), edge = Math.random() < 0.6;              // 60%는 바깥 날, 나머지는 칼날 면 위
    const rr = edge ? R * (0.95 + Math.random() * 0.1) : R * (0.55 + Math.random() * 0.4), u = Math.cos(t) * rr, z = cz + Math.sin(t) * rr;
    if (z < 0.02) continue;
    const w = (Math.random() - 0.5) * R * 0.12;
    fps.push({ x: p.x + dx * u - dy * w, y: p.y + dy * u + dx * w, z, vz: 0.4 + Math.random() * 0.6, vw: (Math.random() - 0.5) * 0.6, t: 0, life: 0.35 + Math.random() * 0.45,
               s: (blk ? 16 : 13) + Math.random() * 10, dark: blk ? Math.random() < 0.5 : Math.random() < 0.25, ph: Math.random() * 6.28, sp: Math.random() < 0.08, front: Math.random() < 0.2 });
  }
  let fj = 0;
  for (const q of fps) { q.t += dt; if (q.t >= q.life) continue; q.ph += dt * 9; q.x += Math.sin(q.ph) * 0.4 * dt - dy * q.vw * dt; q.y += dx * q.vw * dt; q.z += q.vz * dt; fps[fj++] = q; }
  fps.length = fj;
  const drawFl = (front) => {
    const toS = (q) => { const o = ISO.toScreen(q.x, q.y); return { x: o.x, y: o.y - q.z * WAVE_ZPX * WAVE_ZS }; };
    for (const q of fps) if (q.dark && q.front === front) {
      const k = q.t / q.life, r = q.s * (1 - k * 0.6), al = (1 - k) * (front ? 0.45 : 0.75), o = toS(q);
      const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
      if (blk) { g.addColorStop(0, `rgba(20,4,34,${al})`); g.addColorStop(0.6, `rgba(55,12,95,${al * 0.6})`); g.addColorStop(1, 'rgba(40,8,70,0)'); }
      else { g.addColorStop(0, `rgba(255,170,60,${al * 0.7})`); g.addColorStop(0.6, `rgba(230,110,30,${al * 0.35})`); g.addColorStop(1, 'rgba(200,80,20,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(o.x, o.y, r * 0.75, r * 1.25, 0, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const q of fps) if (!q.dark && q.front === front) {
      const k = q.t / q.life, o = toS(q);
      if (q.sp) { ctx.fillStyle = blk ? `rgba(230,190,255,${1 - k})` : `rgba(255,240,190,${1 - k})`; ctx.fillRect(o.x, o.y, 2, 2); continue; }
      const r = q.s * (1 - k * 0.75), al = (1 - k) * (1 - k * 0.6) * (front ? 0.5 : 0.75) * (blk ? 1 : 0.6);
      const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
      if (blk) { g.addColorStop(0, `rgba(225,175,255,${al})`); g.addColorStop(0.45, `rgba(150,60,235,${al * 0.7})`); g.addColorStop(1, 'rgba(90,20,170,0)'); }
      else { g.addColorStop(0, `rgba(255,255,240,${al})`); g.addColorStop(0.45, `rgba(255,210,120,${al * 0.7})`); g.addColorStop(1, 'rgba(255,140,40,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(o.x, o.y, r * 0.7, r * 1.3, 0, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
  drawFl(false);
  // 칼날 본체 (겹겹이: 빛 → 중간 → 흰 심)
  ctx.shadowColor = C.glow; ctx.shadowBlur = 26;
  // 두께: 칼날 양옆으로 몇 겹 겹쳐 그림 (정면·뒤에서 볼 때도 납작한 선이 아니라 날 선 칼날로 보이게, 위로 갈수록 얇게)
  for (const [sc, dF, col, th] of [[1.08, 0.62, C.out, 0.28], [1, 0.5, C.mid, 0.17], [0.96, 0.3, C.core, 0.06]]) {
    const pts = clipAboveGround(waveCrescent(R * sc, dF, 0, cz)), W = R * th;
    const side = sg => pts.map(([u, z]) => P(u, z, sg * W * (0.45 + 0.55 * Math.min(1, z / (R * 0.18))) * (1 - 0.7 * Math.min(1, Math.abs(z) / (R * 0.75)))));   // 땅 쪽·끝 쪽은 얇게
    const A = side(1), B = side(-1);
    ctx.beginPath();                                                // 앞면·뒷면 + 둘 사이 옆면을 한 경로로 → 한 덩어리로 칠해짐(겹친 줄 안 보임)
    for (const S of [A, B]) { S.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); }
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length, a = A[i], b = A[j], c = B[j], d = B[i];
      if (pts[i][1] < 1e-6 && pts[j][1] < 1e-6) continue;          // 땅에 잘린 밑변은 옆면 안 그림 (밑에 꺾인 자국 생기던 것)
      const cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);   // 감는 방향을 맞춰 nonzero로 합쳐지게
      if (cr >= 0) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); }
      else { ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.lineTo(c.x, c.y); ctx.lineTo(b.x, b.y); }
      ctx.closePath(); }
    ctx.fillStyle = col; ctx.fill('nonzero');
  }
  ctx.shadowBlur = 0; drawFl(true);                              // 칼날 앞에 겹치는 불꽃 일부
  ctx.restore();
  if (Math.random() < 0.7) {                                       // 바닥에서 튀는 흙먼지·불티
    const q = Math.random() * R * 0.6;
    spawnParticles(p.x + dx * q, p.y + dy * q, { n: 1, color: C.dust, speed: 1.2, up: 2, life: 0.45, size: 3 });
  }
}
// 위층 연출 (유닛 위): 검 궤적 · 빛기둥 · 검은 폭발 · 충격파 · 섬광
function drawHeroTop(ctx) {
  const T = G.time;
  for (const f of G.hfx || []) {
    const k = clamp((T - f.t0) / f.dur, 0, 1), s = ISO.toScreen(f.x, f.y);
    ctx.save();
    if (f.type === 'slash') {                            // 초승달 검 궤적: 빠르게 그어지고 얇아지며 사라짐
      const sweep = Math.min(1, k / 0.35), fade = 1 - clamp((k - 0.35) / 0.65, 0, 1);
      const a0 = f.ang - f.half, a1 = f.ang - f.half + 2 * f.half * sweep;
      for (const [rr, lw, col] of f.black ? [[1, 22, 'rgba(120,50,220,0.35)'], [0.95, 12, 'rgba(20,4,30,0.95)'], [0.95, 4, 'rgba(200,140,255,0.9)']]
                                           : [[1, 24, 'rgba(255,220,140,0.35)'], [0.95, 12, 'rgba(255,255,255,0.9)'], [0.95, 4, '#ffffff']]) {
        ctx.globalAlpha = fade; ctx.strokeStyle = col; ctx.lineWidth = lw * fade + 1; ctx.lineCap = 'round';
        ctx.shadowColor = f.black ? '#9a4aff' : '#fff3c8'; ctx.shadowBlur = 16;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24, q = ISO.toScreen(f.x + Math.cos(a) * f.r * rr, f.y + Math.sin(a) * f.r * rr); i ? ctx.lineTo(q.x, q.y - 26) : ctx.moveTo(q.x, q.y - 26); }
        ctx.stroke();
      }
    } else if (f.type === 'pillar') {                    // 축복: 하늘에서 내려오는 빛기둥 + 올라가는 고리
      const a = Math.sin(k * Math.PI), W = 46;
      const g = ctx.createLinearGradient(0, s.y - 320, 0, s.y);
      if (f.black) { g.addColorStop(0, 'rgba(40,10,70,0)'); g.addColorStop(0.6, 'rgba(60,15,100,0.55)'); g.addColorStop(1, 'rgba(150,80,255,0.75)'); }
      else { g.addColorStop(0, 'rgba(255,240,180,0)'); g.addColorStop(0.6, 'rgba(255,235,160,0.55)'); g.addColorStop(1, 'rgba(255,255,230,0.85)'); }
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(s.x - W / 2 * (0.6 + 0.4 * a), s.y - 320, W * (0.6 + 0.4 * a), 320);
      for (let i = 0; i < 3; i++) { const q = (k * 1.5 + i / 3) % 1; ctx.globalAlpha = a * (1 - q); ctx.strokeStyle = f.black ? '#b070ff' : '#fff0b0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(s.x, s.y - q * 150, 34 * (1 - q * 0.4), 14 * (1 - q * 0.4), 0, 0, Math.PI * 2); ctx.stroke(); }
    } else if (f.type === 'darkburst') {                 // 광폭화: 검은 돔이 부풀고 보랏빛 균열
      const R = f.r * CFG.TILE_W / Math.SQRT2 * (0.3 + 0.7 * Math.min(1, k * 2)), a = 1 - k;
      const g = ctx.createRadialGradient(s.x, s.y - 20, 4, s.x, s.y - 20, R);
      g.addColorStop(0, `rgba(0,0,0,${0.85 * a})`); g.addColorStop(0.7, `rgba(40,10,70,${0.6 * a})`); g.addColorStop(1, 'rgba(120,50,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, s.y - 20, R, R * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(190,120,255,${a})`; ctx.lineWidth = 2; ctx.shadowColor = '#9a4aff'; ctx.shadowBlur = 12;
      for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI * 2 + 0.3; let x = s.x, y = s.y; ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 1; j <= 4; j++) { x = s.x + Math.cos(an + Math.sin(i * 3 + j) * 0.25) * R * j / 4; y = s.y + Math.sin(an + Math.sin(i * 3 + j) * 0.25) * R * 0.5 * j / 4; ctx.lineTo(x, y); } ctx.stroke(); }
    } else if (f.type === 'shock') {                     // 충격파 고리
      const R = f.r * k; ctx.globalAlpha = 1 - k;
      isoEllipse(ctx, f.x, f.y, R, null, `rgba(${f.col},0.9)`, 4 * (1 - k) + 1);
      isoEllipse(ctx, f.x, f.y, R * 0.8, null, `rgba(${f.col},0.4)`, 8 * (1 - k) + 1);
    } else if (f.type === 'flash') {                     // 화면 섬광
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = (1 - k) * (f.black ? 0.45 : 0.35); ctx.fillStyle = f.black ? '#0a0210' : '#ffffff';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    ctx.restore();
  }
}
// 쓰러진 용사: death 시트 재생 후 마지막 장면 유지
function drawHeroCorpse(ctx, o) {
  const a = SPRITE_ANIMS[o.kind] && SPRITE_ANIMS[o.kind].death, im = SPRITES[o.kind + '_death'], base = SPRITES[o.kind];
  if (!a || !im || !base) return;
  const n = a.frames, f = Math.min(n - 1, Math.floor((G.time - o.t0) / a.dur * n)), sw = im.width / n, sh = im.height;
  const scale = (SPRITE_H[o.kind] || 185) / base.height, s = ISO.toScreen(o.x, o.y), w = sw * scale, h = sh * scale;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(s.x + (SPRITE_SHIFT[o.kind] || 0) * (SPRITE_H[o.kind] || 185) * (o.face < 0 ? -1 : 1), s.y + (SPRITE_SINK[o.kind] || 0) * (SPRITE_H[o.kind] || 185)); if (o.face < 0) ctx.scale(-1, 1);
  ctx.drawImage(im, f * sw, 0, sw, sh, -w / 2, -h + (a.pad || 0) * scale, w, h);
  ctx.restore();
}
