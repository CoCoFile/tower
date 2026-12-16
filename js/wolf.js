// ============================================================
// wolf.js — 45층 보스: 늑대인간 광전사 (2026-12-16)
//  1페이즈: 불꽃 베기(앞 부채꼴) · 사슬 채찍(직선, 맞으면 끌려옴 → 확률로 곧장 불꽃 베기)
//  HP 50%: 포효(무적, 밀쳐냄, 붉은 비네트) → 광폭화(붉은 윤곽, 이속·공속↑, 쿨↓)
//  2페이즈: 돌진 할퀴기(띠 → 경로 판정 → 폭발 원 → 빈틈) · 도약 내려찍기(원 → 착지 판정 → 용암 균열) · 사슬 회전(주변 원 지속 피해)
//  수치는 config.js ENEMIES.wolf_berserker_boss.wolf 한곳. 그림은 assets.js SPRITE_ANIMS.wolf_berserker_boss
//  구조는 40층 용사(hero.js)와 같음: e.wact = 지금 기술(예고 → 발동 → 회복), e.anim = 시트·프레임
//  디버그: 콘솔에서 wolfDebug() 또는 F8 → 실제 판정(하늘색)과 예고 영역을 같이 그림
// ============================================================

// ---------- 시트 표 (그림 파일·프레임 수·fps·pad는 assets.js SPRITE_ANIMS, 여기는 판정 프레임·몸 위치 보정) ----------
//  shift = 몸통이 칸 가운데에서 벗어난 만큼 되돌림(그림 px, 오른쪽 보는 그림 기준). 시트마다 칸 너비가 달라 몸이 튀지 않게
//  새 그림(idle·death·chain·roar)은 SPRITE_ANIMS에 한 줄 + 여기 한 줄만 넣으면 바로 쓰임. 없으면 base로 임시 처리
const WOLF_SHEETS = {
  base:    { shift: 17.5 },
  walk:    { loop: true, shift: -13.5 },
  run:     { loop: true, shift: -10.5 },
  attack:  { hit: [6, 9], shift: 17.5 },     // 0~5 준비(사슬 당기며 눈 빛남) · 6~9 불꽃 베기 · 10~14 연기 회복
  attack2: { hit: [8, 9], shift: 3 },        // 0~2 웅크림 · 3~6 도약 · 7 내려침 · 8~9 착지 폭발 · 10~14 용암·연기 회복
  rush:    { hit: [9, 10], shift: f => -(21.5 + 58 * clamp((f - 7) / 5, 0, 1)) },   // 0~1 서기 · 2~8 가속·몸 날림 · 9 할퀴기 · 10~11 폭발 · 12~14 땅에 박힌 빈틈. 시트 안에서 몸이 앞으로 가는 만큼 되돌림(실제 이동은 코드)
  howl:    { shift: 12 },                     // 포효 (고개 젖히고 울부짖음, 눈 빛남)
  idle:    { loop: true, shift: 17.5 },       // 그림 생기면: 대기 루프 (없으면 base 숨쉬기)
  chain:   { loop: true, shift: 17.5 },       // 그림 생기면: 사슬 회전 (없으면 base + 코드 사슬)
  death:   { shift: 17.5 },                   // 그림 생기면: 사망 (없으면 base 기울며 사라짐)
};
const WOLF_KIND = 'wolf_berserker_boss';
let WOLF_DEBUG = false;
function wolfDebug(on) { WOLF_DEBUG = on === undefined ? !WOLF_DEBUG : !!on; return WOLF_DEBUG; }
window.addEventListener('keydown', ev => { if (ev.key === 'F8') { wolfDebug(); ev.preventDefault(); } });

function wolfHas(key) { const A = SPRITE_ANIMS[WOLF_KIND]; return !!(A && A[key] && SPRITES[WOLF_KIND + '_' + key]); }
// 구간 재생: segs = [[첫 장, 끝 장, 초], …] → 시간에 맞는 장
function wolfAnim(e, key, segs) {
  if (!wolfHas(key)) { e.anim = null; return; }
  const dur = segs.reduce((s, g) => s + g[2], 0);
  e.anim = { key, t0: G.time, dur: dur + 0.02, fn: t => { let a = 0; for (const [f0, f1, d] of segs) { if (t < a + d) return f0 + Math.min(f1 - f0, Math.floor((t - a) / d * (f1 - f0 + 1))); a += d; } return segs[segs.length - 1][1]; } };
}
function wolfLoop(e, key) { if (!(e.anim && e.anim.key === key && e.anim.loop)) e.anim = wolfHas(key) ? { key, t0: G.time, dur: 1e9, loop: true } : null; }
function wolfStop(e) { if (e.anim && e.anim.loop) e.anim = null; }

// ---------- AI ----------
function updateWolf(e, dt) {
  const W = e.data.wolf, p = G.player, T = G.time;
  if (!e.wcd) e.wcd = { slash: 0.8, whip: W.whip.first, rush: W.rush.first, leap: W.leap.first, spin: W.spin.first };
  if (e.rootT > 0) e.rootT -= dt;
  if (!e.enraged && !(e.wact && e.wact.k === 'roar') && e.hp <= e.maxHp * W.roar.at) return wolfStartRoar(e);
  if (e.wact) { wolfTick(e, dt); return; }
  if (p.dead) { wolfStop(e); return; }
  const cdm = e.enraged ? W.roar.cdMul : 1;
  for (const k in e.wcd) e.wcd[k] -= dt / cdm;
  const d = dist(e, p), c = e.wcd;
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  // 고를 수 있는 기술 (같은 기술 연속 금지, 평타인 불꽃 베기는 예외)
  const can = [];
  if (e.enraged) {
    if (c.spin <= 0 && d <= W.spin.near) can.push('spin');
    if (c.leap <= 0 && d >= W.leap.min && d <= W.leap.max) can.push('leap');
    if (c.rush <= 0 && d >= W.rush.min && d <= W.rush.max) can.push('rush');
  }
  if (c.whip <= 0 && d >= W.whip.min && d <= W.whip.max) can.push('whip');
  if (c.slash <= 0 && d <= W.slash.r * 0.8) can.push('slash');
  let pick = null;
  if (e.lastK === 'rush' && can.includes('leap')) pick = 'leap';               // 돌진 → (빈틈) → 내려찍기
  else pick = can.find(k => k !== e.lastK || k === 'slash') || null;
  if (pick) { wolfStop(e); return ({ slash: wolfStartSlash, whip: wolfStartWhip, rush: wolfStartRush, leap: wolfStartLeap, spin: wolfStartSpin })[pick](e); }
  // 이동: 가까우면 걷기, 멀면 네 발 질주
  if (e.rootT > 0) { wolfStop(e); return; }
  if (d > W.slash.r * 0.7) {
    const run = d > W.runAt, mul = (run ? W.runMul : 1) * (e.enraged ? W.roar.spd : 1);
    if (run) wolfLoop(e, 'run'); else wolfStop(e);
    moveToward(e, p.x, p.y, dt * mul, W.slash.r * 0.65);
  } else wolfStop(e);
  wolfSeparate(e);
}
function wolfSeparate(e) {
  for (const o of G.enemies) {
    if (o === e || o.dead) continue;
    const dx = e.x - o.x, dy = e.y - o.y, dd = Math.hypot(dx, dy), minD = 0.7 * ((e.data.size + o.data.size) / 2);
    if (dd > 0 && dd < minD) { e.x += dx / dd * (minD - dd) * 0.5; e.y += dy / dd * (minD - dd) * 0.5; }
  }
  clampToMap(e);
}
function wolfWind(e, t) { return t * (e.enraged ? e.data.wolf.roar.windMul : 1); }
function wolfBegin(e, k, wind, extra) {
  const T = G.time;
  e.wact = Object.assign({ k, t0: T, ph: 'wind', aim: { x: G.player.x, y: G.player.y } }, extra || {});
  e.curAtk = 'w_' + k; e.windupMax = wind; e.windupT = wind; e.atkFoe = G.player; e.atkSeq = (e.atkSeq || 0) + 1; e.aim = e.wact.aim;
  return e.wact;
}
function wolfEnd(e) { if (e.wact) e.lastK = e.wact.k; e.wact = null; e.windupT = 0; e.curAtk = null; }
// 기절·빙결로 끊김 (ai.js cancelWindup)
function wolfCancel(e) {
  const a = e.wact; if (!a || a.k === 'roar') return;
  if (a.k === 'whip' && a.pulling) G.player.stunT = Math.min(G.player.stunT, 0.1);
  wolfEnd(e); e.anim = null;
}
// 판정 도우미
function wolfInCone(e, u, A, r, arc) { const v = { x: u.x - e.x, y: u.y - e.y }, l = Math.hypot(v.x, v.y); if (l > r + 0.3) return false; if (l < 0.5) return true; const d = norm(A.x - e.x, A.y - e.y); return (v.x * d.x + v.y * d.y) / l >= Math.cos(arc / 2 * Math.PI / 180); }
function wolfSegDist(ax, ay, bx, by, u) { const t = segT(ax, ay, bx, by, u.x, u.y); return Math.hypot(u.x - (ax + (bx - ax) * t), u.y - (ay + (by - ay) * t)); }
function wolfTargets() { const p = G.player; return [p].concat(p.minions || []).filter(u => !u.dead); }

// ---------- 불꽃 베기 ----------
function wolfStartSlash(e, wind) {
  const S = e.data.wolf.slash, w = wind || wolfWind(e, S.windup);
  e.wcd.slash = S.cd;
  const a = wolfBegin(e, 'slash', w, { hitAt: G.time + w, until: G.time + w + S.act + S.rec });
  wolfAnim(e, 'attack', [[0, 5, w], [6, 9, S.act], [10, 14, S.rec]]);
  return a;
}
function wolfSlashHit(e) {
  const W = e.data.wolf, S = W.slash, A = e.wact.aim, d = norm(A.x - e.x, A.y - e.y);
  SFX.play('swing', 1); SFX.play('fire', 0.6); G.shake = Math.max(G.shake || 0, 0.16);
  addEffect({ type: 'wolfslash', x: e.x, y: e.y, max: 0.5, ang: Math.atan2(d.y, d.x), r: S.r, arc: S.arc });
  spawnParticles(e.x + d.x * 1.4, e.y + d.y * 1.4, { n: 12, color: ['#ff4a1a', '#ffb347', '#2a1a1a'], speed: 3, up: 2, size: 3, life: 0.5 });
  for (const u of wolfTargets()) if (wolfInCone(e, u, A, S.r * W.hit, S.arc)) applyHit(e, u, S.mult);
}

// ---------- 사슬 채찍 ----------
function wolfStartWhip(e) {
  const H = e.data.wolf.whip, w = wolfWind(e, H.warn);
  e.wcd.whip = H.cd;
  wolfBegin(e, 'whip', w, { len: 0 });
  wolfAnim(e, 'attack', [[0, 3, w], [3, 3, H.len / H.speed + 0.25 + H.back]]);
}
function wolfWhipTick(e, a, dt) {
  const H = e.data.wolf.whip, p = G.player, T = G.time;
  if (a.ph === 'wind') {
    e.windupT = Math.max(0, a.t0 + e.windupMax - T);
    if (T < a.t0 + e.windupMax * 0.7) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }   // 후반 30%는 방향 고정 (옆으로 피할 수 있게)
    if (T >= a.t0 + e.windupMax) { a.ph = 'out'; e.windupT = 0; a.d = norm(a.aim.x - e.x, a.aim.y - e.y); SFX.play('swing', 0.8); }
    return;
  }
  if (a.ph === 'out') {
    const prev = a.len; a.len = Math.min(H.len, a.len + H.speed * dt);
    const tip = { x: e.x + a.d.x * a.len, y: e.y + a.d.y * a.len };
    if (!a.hit && !p.dead && wolfSegDist(e.x, e.y, tip.x, tip.y, p) <= H.w * e.data.wolf.hit + 0.25 && dist(e, p) <= a.len + 0.3) {
      a.hit = true;
      const dodged = p.invulnT > 0;
      applyHit(e, p, H.mult);
      if (!dodged && !(e.stunT > 0) && !p.dead) {     // 구르기로 피하거나 완벽 막기(보스 기절)면 안 끌려옴
        a.ph = 'pull'; a.pulling = true; a.pt = 0; a.from = { x: p.x, y: p.y };
        a.to = { x: e.x + a.d.x * H.pull, y: e.y + a.d.y * H.pull };
        p.stunT = Math.max(p.stunT, H.stun + 0.22); p.moveTarget = null; p.dodgeT = 0;
        SFX.play('block', 0.7); G.shake = Math.max(G.shake || 0, 0.15); hitStop(0.04);
        addText(p, '끌려감', '#ff8a6a', false, -50);
        return;
      }
    }
    if (a.len >= H.len || prev === a.len) { a.ph = 'back'; a.bt = 0; }
    return;
  }
  if (a.ph === 'pull') {                              // 사슬에 감겨 보스 앞으로 끌려옴
    a.pt += dt; const k = Math.min(1, a.pt / 0.22), q = 1 - Math.pow(1 - k, 2);
    p.x = a.from.x + (a.to.x - a.from.x) * q; p.y = a.from.y + (a.to.y - a.from.y) * q; clampToMap(p);
    a.len = Math.max(0.6, dist(e, p));
    if (k >= 1) {
      a.pulling = false; a.d = norm(p.x - e.x, p.y - e.y); if (!a.d.l) a.d = { x: e.face, y: 0 };
      if (Math.random() < H.combo) { wolfEnd(e); e.wcd.slash = 0; wolfStartSlash(e, H.comboWind); return; }   // 끌어당긴 뒤 곧장 불꽃 베기
      a.ph = 'back'; a.bt = 0;
    }
    return;
  }
  if (a.ph === 'back') {
    a.bt += dt; a.len = Math.max(0, a.len - (H.len / H.back) * dt);
    if (a.len <= 0) { wolfEnd(e); e.anim = null; }
  }
}

// ---------- 포효 · 광폭화 ----------
function wolfStartRoar(e) {
  const R = e.data.wolf.roar;
  if (e.wact && e.wact.pulling) G.player.stunT = Math.min(G.player.stunT, 0.1);
  wolfEnd(e);
  e.wact = { k: 'roar', t0: G.time, until: G.time + R.dur, boom: false };
  e.wolfInv = true; e.windupT = 0;
  if (wolfHas('howl')) e.anim = { key: 'howl', t0: G.time, dur: R.dur };
  else e.anim = null;                                 // 그림 없으면 base를 키웠다 줄이는 펄스 (wolfMotion)
  addText(e, '포효', '#ff3030', true, -90);
}
function wolfRoarTick(e) {
  const R = e.data.wolf.roar, a = e.wact, T = G.time, p = G.player;
  if (!a.boom && T >= a.t0 + R.dur * 0.35) {
    a.boom = true; SFX.play('warcry'); G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.06);
    G.wolfVig = { t0: T, dur: R.dur + 0.8 };
    for (const k of [0, 0.14, 0.28]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.55, color: '#ff2a2a', r: R.r * (0.6 + k * 1.4) }) });
    spawnParticles(e.x, e.y, { n: 26, color: ['#ff2a2a', '#ff7a4a', '#2a1010'], speed: 4, up: 3, size: 4, life: 0.7 });
    if (!p.dead && dist(e, p) <= R.r) {                // 밀쳐냄 (막아도 밀림, 구르는 중이면 안 밀림)
      const v = norm(p.x - e.x, p.y - e.y), kb = R.kb * kbMul(p);
      if (!(p.invulnT > 0)) { p.x += (v.x || 1) * kb; p.y += v.y * kb; clampToMap(p); resolveObstacles(p, 0.3); }
    }
  }
  if (T >= a.until) {
    e.wolfInv = false; e.enraged = true; wolfEnd(e); e.anim = null;
    e.atkSpd *= R.atkSpd;
    for (const k of ['rush', 'leap']) e.wcd[k] = Math.min(e.wcd[k], 1.2);
    addText(e, '광폭화', '#ff3030', true, -90);
  }
}

// ---------- 돌진 할퀴기 (2페이즈) ----------
function wolfStartRush(e) {
  const R = e.data.wolf.rush, w = wolfWind(e, R.warn);
  e.wcd.rush = R.cd; e.anim = null;
  wolfBegin(e, 'rush', w, { hitSet: new Set() });
}
function wolfRushTick(e, a, dt) {
  const W = e.data.wolf, R = W.rush, p = G.player, T = G.time;
  if (a.ph === 'wind') {                              // 웅크림(base를 눌러 그림) + 돌진 방향 띠
    e.windupT = Math.max(0, a.t0 + e.windupMax - T);
    if (T < a.t0 + e.windupMax * 0.65) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
    if (T >= a.t0 + e.windupMax) {
      a.ph = 'dash'; e.windupT = 0; a.d = norm(a.aim.x - e.x, a.aim.y - e.y); a.sx = e.x; a.sy = e.y; a.left = a.dashDur = R.dist / R.speed;
      wolfAnim(e, 'rush', [[2, 8, a.left], [9, 9, 0.08], [10, 11, 0.22], [12, 14, R.vuln]]);
      SFX.play('roll', 0.8); G.shake = Math.max(G.shake || 0, 0.12);
    }
    return;
  }
  if (a.ph === 'dash') {
    const st = Math.min(dt, a.left), ox = e.x, oy = e.y; a.left -= dt;
    e.x += a.d.x * R.speed * st; e.y += a.d.y * R.speed * st; clampToMap(e); resolveObstacles(e, 0.45);
    const moved = Math.hypot(e.x - ox, e.y - oy);
    for (const u of wolfTargets()) if (!a.hitSet.has(u) && wolfSegDist(ox, oy, e.x, e.y, u) <= R.w * W.hit + 0.25) { a.hitSet.add(u); applyHit(e, u, R.mult); }
    if (Math.random() < 0.7) spawnParticles(e.x, e.y, { n: 1, color: ['#6a5a4a', '#ff5a2a'], speed: 0.6, up: 0.6, life: 0.35 });
    if (a.left <= 0 || (st > 0.004 && moved < R.speed * st * 0.2)) {   // 다 달렸거나 막힘 → 할퀴기
      a.ph = 'claw'; a.ct = T;
      if (e.anim && e.anim.fn) e.anim.t0 = T - a.dashDur;   // 막혀서 일찍 멈추면 남은 가속 장면은 건너뜀
    }
    return;
  }
  if (a.ph === 'claw') {
    if (!a.boomed && T >= a.ct + 0.08) {
      a.boomed = true;
      const c = { x: e.x + a.d.x * 0.7, y: e.y + a.d.y * 0.7 };
      addEffect({ type: 'crack', x: c.x, y: c.y, max: 0.9, color: 'rgba(40,10,6,0.9)', lines: makeCrack(8, R.boomR) });
      addEffect({ type: 'ring', x: c.x, y: c.y, max: 0.4, color: '#ff5a2a', r: R.boomR });
      spawnParticles(c.x, c.y, { n: 18, color: ['#ff4a1a', '#ffb347', '#3a2a1a'], speed: 3.2, up: 3.5, size: 4, life: 0.6 });
      G.shake = Math.max(G.shake || 0, 0.3); SFX.play('boom', 0.7);
      for (const u of wolfTargets()) if (dist(u, c) <= R.boomR * W.hit + 0.2) applyHit(e, u, R.boomMult);
    }
    if (T >= a.ct + 0.3) { a.ph = 'vuln'; e.vulnUntil = T + R.vuln; addText(e, '빈틈', '#ffe08a', true, -70); }
    return;
  }
  if (a.ph === 'vuln' && T >= e.vulnUntil) { wolfEnd(e); e.anim = null; }
}

// ---------- 도약 내려찍기 (2페이즈) ----------
function wolfStartLeap(e) {
  const L = e.data.wolf.leap, cr = wolfWind(e, L.crouch), p = G.player;
  e.wcd.leap = L.cd;
  const to = { x: p.x, y: p.y }; clampToMap(to);
  const a = wolfBegin(e, 'leap', cr + L.air, { from: { x: e.x, y: e.y }, to, cr, landAt: G.time + cr + L.air });
  a.x = to.x; a.y = to.y;                             // 오토가 피할 자리 (findThreat)
  e.face = faceFrom(to.x - e.x, to.y - e.y);
  wolfAnim(e, 'attack2', [[0, 2, cr], [3, 6, L.air], [7, 7, L.swing], [8, 9, 0.2], [10, 14, L.rec]]);
}
function wolfLeapTick(e, a, dt) {
  const W = e.data.wolf, L = W.leap, T = G.time;
  e.windupT = Math.max(0, a.landAt - T);
  if (T >= a.t0 + a.cr && T < a.landAt) {             // 공중: 착지 지점으로 날아감
    const k = (T - a.t0 - a.cr) / L.air, q = k * k * (3 - 2 * k);
    e.x = a.from.x + (a.to.x - a.from.x) * q; e.y = a.from.y + (a.to.y - a.from.y) * q;
    e.airZ = Math.sin(Math.PI * k) * L.height;
    if (!a.up) { a.up = true; SFX.play('roll', 0.7); spawnParticles(a.from.x, a.from.y, { n: 10, color: ['#6a5a4a', '#3a2a1a'], speed: 2, up: 2, size: 3 }); }
  }
  if (!a.landed && T >= a.landAt + L.swing) {
    a.landed = true; e.airZ = 0; e.x = a.to.x; e.y = a.to.y; e.windupT = 0;
    addEffect({ type: 'crack', x: e.x, y: e.y, max: 1.2, color: 'rgba(40,10,6,0.95)', lines: makeCrack(11, L.r * 1.2) });
    for (const k of [0, 0.12]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: a.to.x, y: a.to.y, max: 0.45, color: '#ff4a1a', r: L.r * (1 + k * 2) }) });
    spawnParticles(e.x, e.y, { n: 26, color: ['#ff4a1a', '#ffb347', '#3a2a1a', '#6a5a4a'], speed: 4, up: 5, size: 4, life: 0.8 });
    G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.06); SFX.play('quake', 0.9);
    for (const u of wolfTargets()) if (dist(u, e) <= L.r * W.hit + 0.2) applyHit(e, u, L.mult);
    wolfLava(e, e.x, e.y);
  }
  if (T >= a.landAt + L.swing + 0.2 + L.rec) { wolfEnd(e); e.anim = null; }
}
// 용암 균열: 몇 초 동안 밟으면 지속 피해 (오토는 걸어서 빠짐 — G.hazards)
function wolfLava(src, x, y) {
  const L = src.data.wolf.leap, until = G.time + L.lavaDur;
  const hz = { x, y, r: L.lavaR, until, wolfLava: true }; G.hazards.push(hz);
  (G.wolfLava = G.wolfLava || []).push({ x, y, r: L.lavaR, t0: G.time, until, tick: L.lavaTick, src, hz, lines: makeCrack(9, L.lavaR * 1.05), seed: Math.random() * 10 });
}
function updateWolfLava(dt) {
  if (!G.wolfLava || !G.wolfLava.length) return;
  const T = G.time, p = G.player;
  for (const f of G.wolfLava) {
    f.tick -= dt;
    if (f.tick <= 0) {
      f.tick += f.src.data.wolf.leap.lavaTick;
      if (!p.dead && dist(p, f) <= f.r * f.src.data.wolf.hit) applyHit(f.src, p, f.src.data.wolf.leap.lavaMult, { fx: true });
    }
  }
  const gone = G.wolfLava.filter(f => T >= f.until);
  if (gone.length) { G.hazards = G.hazards.filter(h => !gone.some(f => f.hz === h)); G.wolfLava = G.wolfLava.filter(f => T < f.until); }
}

// ---------- 사슬 회전 (2페이즈) ----------
function wolfStartSpin(e) {
  const S = e.data.wolf.spin, w = wolfWind(e, S.windup);
  e.wcd.spin = S.cd;
  const a = wolfBegin(e, 'spin', w, { start: G.time + w, until: G.time + w + S.dur, tick: 0 });
  a.x = e.x; a.y = e.y;
  if (wolfHas('chain')) wolfLoop(e, 'chain'); else e.anim = null;
  SFX.play('charge', 0.6);
}
function wolfSpinTick(e, a, dt) {
  const W = e.data.wolf, S = W.spin, T = G.time;
  a.x = e.x; a.y = e.y;
  e.windupT = Math.max(0, a.start - T);
  if (T >= a.start) {
    if (!a.on) { a.on = true; SFX.play('swing', 0.9); }
    a.tick -= dt;
    if (a.tick <= 0) {
      a.tick += S.tick; SFX.play('swing', 0.35);
      for (const u of wolfTargets()) if (dist(u, e) <= S.r * W.hit + 0.2) applyHit(e, u, S.mult);
    }
  }
  if (T >= a.until) { wolfEnd(e); e.anim = null; }
}

function wolfTick(e, dt) {
  const a = e.wact, T = G.time, p = G.player;
  if (a.k === 'roar') return wolfRoarTick(e);
  if (a.k === 'slash') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T < a.hitAt - 0.2) { a.aim = e.aim = { x: p.x, y: p.y }; e.face = faceFrom(p.x - e.x, p.y - e.y); }
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; wolfSlashHit(e); }
    } else if (T >= a.until) wolfEnd(e);
    return;
  }
  if (a.k === 'whip') return wolfWhipTick(e, a, dt);
  if (a.k === 'rush') return wolfRushTick(e, a, dt);
  if (a.k === 'leap') return wolfLeapTick(e, a, dt);
  if (a.k === 'spin') return wolfSpinTick(e, a, dt);
}

// 오토가 볼 위협 (ai.js findThreat): 예고 영역 안에 있으면
function wolfThreat(e, p) {
  const a = e.wact, W = e.data.wolf, T = G.time;
  if (!a || e.dead || e.stunT > 0 || e.frozenT > 0) return null;
  if (a.k === 'slash' && !a.fired && wolfInCone(e, p, a.aim, W.slash.r + 0.4, W.slash.arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (a.k === 'whip' && a.ph === 'wind') {
    const d = norm(a.aim.x - e.x, a.aim.y - e.y);
    if (wolfSegDist(e.x, e.y, e.x + d.x * W.whip.len, e.y + d.y * W.whip.len, p) <= W.whip.w + 0.45) return { kind: 'melee', src: e, eta: a.t0 + e.windupMax - T + dist(e, p) / W.whip.speed };
  }
  if (a.k === 'rush' && a.ph === 'wind') {
    const d = norm(a.aim.x - e.x, a.aim.y - e.y);
    if (wolfSegDist(e.x, e.y, e.x + d.x * (W.rush.dist + 0.7), e.y + d.y * (W.rush.dist + 0.7), p) <= W.rush.w + 0.5) return { kind: 'melee', src: e, eta: a.t0 + e.windupMax - T + dist(e, p) / W.rush.speed };
  }
  if (a.k === 'leap' && !a.landed && dist(p, a.to) <= W.leap.r + 0.5) return { kind: 'aoe', src: a, away: a.to, eta: a.landAt + W.leap.swing - T };
  if (a.k === 'spin' && dist(p, e) <= W.spin.r + 0.5) return { kind: 'aoe', src: a, away: e, eta: Math.max(0.05, a.start - T) };
  return null;
}

// 사망: 눈빛이 꺼지고 앞으로 기울며 검은 연기와 함께 사라짐 (combat.js onDeath)
function wolfDeath(e) {
  if (e.wact && e.wact.pulling) G.player.stunT = Math.min(G.player.stunT, 0.1);
  e.wact = null; e.wolfInv = false;
  addEffect({ type: 'wolfdeath', x: e.x, y: e.y, max: 1.8, face: e.face });
  G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.12);
  for (const f of G.wolfLava || []) f.until = Math.min(f.until, G.time + 0.5);
}

// ---------- 그리기 ----------
// render_unit.js drawUnit에서 부름: 시트별 몸 위치 보정 + 그림 없는 모션(숨쉬기·포효 펄스·웅크림·도약 높이) + 광폭화 붉은 윤곽
function wolfMotion(u, mt, img, scale) {
  let key = 'base';
  for (const k in WOLF_SHEETS) if (k !== 'base' && img && SPRITES[WOLF_KIND + '_' + k] === img) { key = k; break; }
  const sh = WOLF_SHEETS[key], A = (SPRITE_ANIMS[WOLF_KIND] || {})[key];
  let f = 0;
  if (u.anim && u.anim.key === key && A) { const t = G.time - u.anim.t0; f = u.anim.fn ? u.anim.fn(t) : u.anim.loop ? Math.floor(t * (A.fps || 8)) % A.frames : 0; }
  else if (key === 'walk' && A) f = Math.floor(G.time * A.fps) % A.frames;
  const shift = typeof sh.shift === 'function' ? sh.shift(f) : (sh.shift || 0);
  mt.dx += shift * scale;
  const a = u.wact, T = G.time;
  if (key === 'base' && !(u.moving)) {                  // 대기: 숨쉬기 (세로 1.5%) + 어깨 들썩
    mt.sy *= 1 + 0.015 * Math.sin(T * 2.6); mt.dy += Math.sin(T * 1.3 + 1) * 0.6;
  }
  if (a && a.k === 'rush' && a.ph === 'wind') {         // 돌진 예고: 낮게 웅크림
    const k = Math.min(1, (T - a.t0) / 0.18); mt.sy *= 1 - 0.14 * k; mt.sx *= 1 + 0.07 * k;
    mt.dx += Math.sin(T * 60) * 1.2;
  }
  if (a && a.k === 'roar' && key === 'base') {          // 포효 그림이 없을 때: 키웠다 줄이는 펄스
    const k = (T - a.t0) / (a.until - a.t0), s = 1 + 0.08 * Math.sin(Math.min(1, k * 1.6) * Math.PI) + 0.015 * Math.sin(T * 40);
    mt.sx *= s; mt.sy *= s;
  }
  if (u.airZ) mt.dy -= u.airZ;                          // 도약 높이
  if (u.enraged || (a && a.k === 'roar' && a.boom)) mt.glow = '#ff2a1a';   // 광폭화: 붉은 빛 윤곽
}

// 바닥: 예고(부채꼴·직선·원) + 용암 균열. 캐릭터보다 먼저 (render.js drawGround)
function drawWolfGround(ctx) {
  const T = G.time;
  for (const f of G.wolfLava || []) drawWolfLavaPatch(ctx, f, T);
  for (const e of G.enemies) {
    if (e.dead || !e.data.wolf) continue;
    const a = e.wact, W = e.data.wolf; if (!a) continue;
    const red = (al) => `rgba(255,50,40,${al})`;
    if (a.k === 'slash' && !a.fired) {
      const k = clamp(1 - (a.hitAt - T) / Math.max(0.1, e.windupMax), 0, 1);
      wolfCone(ctx, e, a.aim, W.slash.r, W.slash.arc, red(0.1 + 0.18 * k), red(0.75));
      wolfCone(ctx, e, a.aim, W.slash.r * k, W.slash.arc, red(0.22), null);
      if (WOLF_DEBUG) wolfCone(ctx, e, a.aim, W.slash.r * W.hit, W.slash.arc, null, 'rgba(80,220,255,0.9)');
    }
    if (a.k === 'whip' && a.ph === 'wind') {                       // 직선 경고선 (후반 30%는 진하게 = 방향 고정)
      const d = norm(a.aim.x - e.x, a.aim.y - e.y), locked = T >= a.t0 + e.windupMax * 0.7, k = clamp((T - a.t0) / e.windupMax, 0, 1);
      wolfBand(ctx, e.x, e.y, d, W.whip.len, W.whip.w, red(0.08 + 0.12 * k), locked ? red(0.95) : red(0.55));
      wolfBand(ctx, e.x, e.y, d, W.whip.len * k, W.whip.w * 0.35, red(0.35), null);
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, d, W.whip.len, W.whip.w * W.hit + 0.25, null, 'rgba(80,220,255,0.9)');
    }
    if (a.k === 'rush' && a.ph === 'wind') {
      const d = norm(a.aim.x - e.x, a.aim.y - e.y), k = clamp((T - a.t0) / e.windupMax, 0, 1), L = W.rush.dist;
      wolfBand(ctx, e.x, e.y, d, L, W.rush.w, red(0.12 + 0.12 * k), red(0.8));
      wolfBand(ctx, e.x, e.y, d, L * k, W.rush.w, red(0.25), null);
      isoEllipse(ctx, e.x + d.x * (L + 0.7), e.y + d.y * (L + 0.7), W.rush.boomR, red(0.1), red(0.6), 2);   // 끝 폭발 자리 (막히면 더 앞에서 터짐)
      if (WOLF_DEBUG) wolfBand(ctx, e.x, e.y, d, L, W.rush.w * W.hit + 0.25, null, 'rgba(80,220,255,0.9)');
    }
    if (a.k === 'leap' && !a.landed) {                              // 착지 원: 점점 차오름
      const k = clamp((T - a.t0) / (a.landAt - a.t0), 0, 1);
      isoEllipse(ctx, a.to.x, a.to.y, W.leap.r, red(0.12 + 0.12 * k), red(0.85), 3);
      isoEllipse(ctx, a.to.x, a.to.y, W.leap.r * k, red(0.28));
      if (WOLF_DEBUG) isoEllipse(ctx, a.to.x, a.to.y, W.leap.r * W.hit + 0.2, null, 'rgba(80,220,255,0.9)', 2);
    }
    if (a.k === 'spin') {
      const on = T >= a.start, k = on ? 1 : clamp((T - a.t0) / Math.max(0.1, a.start - a.t0), 0, 1);
      isoEllipse(ctx, e.x, e.y, W.spin.r, red(on ? 0.16 + 0.06 * Math.sin(T * 20) : 0.1), red(0.8), 2);
      if (!on) isoEllipse(ctx, e.x, e.y, W.spin.r * k, red(0.25));
      if (WOLF_DEBUG) isoEllipse(ctx, e.x, e.y, W.spin.r * W.hit + 0.2, null, 'rgba(80,220,255,0.9)', 2);
    }
    if (WOLF_DEBUG && a.k === 'rush' && a.ph === 'claw') { const c = { x: e.x + a.d.x * 0.7, y: e.y + a.d.y * 0.7 }; isoEllipse(ctx, c.x, c.y, W.rush.boomR * W.hit + 0.2, null, 'rgba(80,220,255,0.9)', 2); }
  }
}
function wolfCone(ctx, e, A, r, arc, fill, stroke) {
  if (r <= 0.02) return;
  const d = norm(A.x - e.x, A.y - e.y), ang = Math.atan2(d.y, d.x), sp = arc * Math.PI / 360, c = ISO.toScreen(e.x, e.y);
  ctx.beginPath(); ctx.moveTo(c.x, c.y);
  for (let i = 0; i <= 16; i++) { const a2 = ang - sp + 2 * sp * i / 16, q = ISO.toScreen(e.x + Math.cos(a2) * r, e.y + Math.sin(a2) * r); ctx.lineTo(q.x, q.y); }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function wolfBand(ctx, x, y, d, len, w, fill, stroke) {
  if (len <= 0.02) return;
  const n = { x: -d.y * w, y: d.x * w };
  const q = [[x + n.x, y + n.y], [x + d.x * len + n.x, y + d.y * len + n.y], [x + d.x * len - n.x, y + d.y * len - n.y], [x - n.x, y - n.y]].map(([a, b]) => ISO.toScreen(a, b));
  ctx.beginPath(); q.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawWolfLavaPatch(ctx, f, T) {
  const s = ISO.toScreen(f.x, f.y), cp = CFG.TILE_W / Math.SQRT2, R = f.r * cp;
  const life = clamp(Math.min((T - f.t0) / 0.25, (f.until - T) / 0.6), 0, 1), pulse = 0.75 + 0.25 * Math.sin(T * 6 + f.seed);
  ctx.save(); ctx.globalAlpha = life;
  ctx.fillStyle = 'rgba(30,8,4,0.55)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, 7); ctx.fill();   // 그을린 바닥
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const [w, col] of [[7, `rgba(255,70,20,${0.35 * pulse})`], [3, `rgba(255,170,60,${0.9 * pulse})`], [1.2, 'rgba(255,240,180,0.9)']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    for (const L of f.lines) { ctx.beginPath(); ctx.moveTo(s.x, s.y); for (const pt of L) { const q = ISO.toScreen(f.x + pt[0], f.y + pt[1]); ctx.lineTo(q.x, q.y); } ctx.stroke(); }
  }
  ctx.restore();
  if (WOLF_DEBUG) isoEllipse(ctx, f.x, f.y, f.r * f.src.data.wolf.hit, null, 'rgba(80,220,255,0.9)', 2);
}

// 위: 사슬(채찍·회전) + 포효 비네트 (render.js frame, 유닛·이펙트 뒤)
function drawWolfTop(ctx) {
  const T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.wolf || !e.wact) continue;
    const a = e.wact, H = SPRITE_H[e.kind] || 200, s = ISO.toScreen(e.x, e.y);
    const hand = { x: s.x + e.face * H * 0.3, y: s.y - H * 0.42 - (e.airZ || 0) };
    if (a.k === 'whip' && a.ph !== 'wind' && a.len > 0.05) {
      const tipW = a.ph === 'pull' ? { x: G.player.x, y: G.player.y } : { x: e.x + a.d.x * a.len, y: e.y + a.d.y * a.len };
      const tq = ISO.toScreen(tipW.x, tipW.y);
      drawChain(ctx, hand.x, hand.y, tq.x, tq.y - 24, e.enraged);
    }
    if (a.k === 'spin') {                                     // 머리 위로 도는 사슬 + 잔상
      const on = T >= a.start, sp = on ? 15 : 6 + 9 * clamp((T - a.t0) / Math.max(0.1, a.start - a.t0), 0, 1);
      const th = (T - a.t0) * sp, cp = CFG.TILE_W / Math.SQRT2, R = e.data.wolf.spin.r * cp * 0.92, cx = s.x, cy = s.y - H * 0.95;
      ctx.save(); ctx.lineCap = 'round';
      for (let k = 1; k <= 5; k++) {                           // 잔상 호
        ctx.strokeStyle = `rgba(${e.enraged ? '255,90,60' : '200,190,170'},${0.32 * (1 - k / 6)})`; ctx.lineWidth = 5 - k * 0.6;
        ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.42, 0, th - k * 0.3, th - (k - 1) * 0.3); ctx.stroke();
      }
      ctx.restore();
      const tip = { x: cx + Math.cos(th) * R, y: cy + Math.sin(th) * R * 0.42 };
      drawChain(ctx, s.x + e.face * H * 0.12, s.y - H * 0.8, tip.x, tip.y, e.enraged);
    }
  }
  if (G.wolfVig) {                                            // 포효: 화면 가장자리 붉은 비네트
    const v = G.wolfVig, k = (T - v.t0) / v.dur;
    if (k >= 1) G.wolfVig = null;
    else {
      const W = ctx.canvas.width, Hh = ctx.canvas.height, al = 0.55 * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      if (!G.wolfVigCv || G.wolfVigCv.width !== W) {
        const c = G.wolfVigCv = document.createElement('canvas'); c.width = W; c.height = Hh;
        const g = c.getContext('2d'), gr = g.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.3, W / 2, Hh / 2, Math.max(W, Hh) * 0.7);
        gr.addColorStop(0, 'rgba(200,0,0,0)'); gr.addColorStop(1, 'rgba(200,0,0,1)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = al; ctx.drawImage(G.wolfVigCv, 0, 0); ctx.restore();
    }
  }
}
// 사슬: 고리(타원·세로선 번갈아) 반복 + 끝에 쇠갈고리
function drawChain(ctx, x0, y0, x1, y1, hot) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 2) return;
  const ang = Math.atan2(dy, dx), n = Math.max(1, Math.floor(L / 8));
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
  if (hot) { ctx.shadowColor = '#ff3a1a'; ctx.shadowBlur = 8; }
  for (let i = 0; i < n; i++) {
    const x = i * (L / n) + 4;
    if (i % 2 === 0) { ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(x, 0, 5, 2.8, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = hot ? '#ff8a5a' : '#8a7a68'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(x, 0, 5, 2.8, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 4, 0); ctx.lineTo(x + 4, 0); ctx.stroke(); ctx.strokeStyle = hot ? '#ffb07a' : '#a89884'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 3, -0.6); ctx.lineTo(x + 3, -0.6); ctx.stroke(); }
  }
  ctx.translate(L, 0);                                       // 쇠갈고리
  ctx.strokeStyle = '#1e1a16'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(6, 0); ctx.arc(6, 7, 7, -Math.PI / 2, Math.PI * 0.75); ctx.stroke();
  ctx.strokeStyle = hot ? '#ff9a6a' : '#b8a890'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-1, -0.5); ctx.lineTo(6, -0.5); ctx.arc(6, 7, 7, -Math.PI / 2, Math.PI * 0.7); ctx.stroke();
  ctx.fillStyle = hot ? '#ffd0a0' : '#d8c8b0'; ctx.beginPath(); ctx.moveTo(0.5, 11); ctx.lineTo(-3, 6); ctx.lineTo(3, 9); ctx.fill();
  ctx.restore();
}
// 이펙트 (render.js drawEffect)
function drawWolfFx(ctx, e, k, s) {
  if (e.type === 'wolfslash') {                              // 불꽃 베기가 지나간 바닥: 주황 초승달 + 그을음
    const sp = e.arc * Math.PI / 360;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [rr, w, col] of [[0.95, 10, `rgba(255,80,20,${0.5 * (1 - k)})`], [0.95, 4, `rgba(255,200,90,${0.9 * (1 - k)})`], [0.7, 3, `rgba(255,120,40,${0.5 * (1 - k)})`]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      const a0 = e.ang - sp, a1 = e.ang - sp + 2 * sp * Math.min(1, k * 3);
      for (let i = 0; i <= 18; i++) { const a = a0 + (a1 - a0) * i / 18, q = ISO.toScreen(e.x + Math.cos(a) * e.r * rr, e.y + Math.sin(a) * e.r * rr); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }
  if (e.type === 'wolfdeath') {                              // 사망: 눈빛 꺼짐(어두워짐) → 앞으로 기울며 → 검은 연기 속으로
    const H = SPRITE_H[WOLF_KIND] || 200, base = SPRITES[WOLF_KIND], t = k * e.max; if (!base) return true;
    if (wolfHas('death')) {                                   // 사망 그림이 생기면 그대로 재생 (마지막 장 유지 후 흐려짐)
      const A = SPRITE_ANIMS[WOLF_KIND].death, im = SPRITES[WOLF_KIND + '_death'], n = A.frames, sw = im.width / n, sc = H / base.height, f = Math.min(n - 1, Math.floor(k * 1.4 * n));
      ctx.save(); ctx.translate(s.x + (WOLF_SHEETS.death.shift || 0) * sc * e.face, s.y); if (e.face < 0) ctx.scale(-1, 1); ctx.globalAlpha = 1 - clamp((k - 0.75) / 0.25, 0, 1);
      ctx.drawImage(im, f * sw, 0, sw, im.height, -sw * sc / 2, -im.height * sc + (A.pad || 0) * sc, sw * sc, im.height * sc); ctx.restore();
      return true;
    }
    const im = base, sc = H / im.height, w = im.width * sc;
    const dim = Math.min(1, t / 0.4), tilt = clamp((t - 0.35) / 0.8, 0, 1), fade = clamp((t - 0.9) / 0.9, 0, 1);
    ctx.save(); ctx.translate(s.x + WOLF_SHEETS.base.shift * sc * e.face, s.y); if (e.face < 0) ctx.scale(-1, 1);
    ctx.rotate(tilt * tilt * 0.55); ctx.globalAlpha = 1 - fade;
    ctx.filter = `brightness(${(1 - 0.55 * dim).toFixed(2)}) saturate(${(1 - 0.6 * dim).toFixed(2)})`;
    ctx.drawImage(im, -w / 2, -H, w, H); ctx.filter = 'none';
    ctx.restore();
    if (Math.random() < 0.6 && t > 0.5 && t < 1.6) spawnParticles(e.x + rand(-0.6, 0.6), e.y + rand(-0.6, 0.6), { n: 2, color: ['#1a1414', '#2a2020', '#ff5a2a'], speed: 0.6, up: 1.6, z: rand(0.5, 3), grav: -1, size: 5, life: 0.9 });
    return true;
  }
  return false;
}
