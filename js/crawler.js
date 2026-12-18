// ============================================================
// crawler.js — 60층 구역 최종 보스: 땅을 기는 늑대 "굿을 멈추지 못한 자" (wolf_crawler_boss, 2026-12-19)
//  교주가 자결하며 흘려보낸 피·영혼에 빙의된 박수무당 개. 걷기 시트가 없어 idle을 코드로 꿈틀대며 기어감
//  1페이즈: 신칼 베기(2연타) · 물어뜯기(직선, 출혈) · 방울 울림(소리 고리, 경직) · 부적 뿌리기(유도, 3장이면 묶임) · 기어 돌진(지그재그 3번 → 물기) · 무당의 저항(틈, 피해 ×1.5)
//  2페이즈(HP 50%): 미친 굿판 — 미친 굿(주변 지속 피해 → 내려찍기) · 붉은 눈 응시(가시 선) · 부적 강화(8장 + 바닥 함정) · 마지막 굿(안전한 원 3개)
//  HP 80·60·40·20%: 등의 팔이 떨어져 나가며 기술 하나씩 약해짐
//  처치 → 몸이 녹아 사라지고 무당 개 구출 (rescue.js DogRescue)
//  수치는 config.js ENEMIES.wolf_crawler_boss.crawler. 판정은 예고 × hit(0.9). F8이면 판정 표시
// ============================================================
function crK() { return ENEMIES.wolf_crawler_boss.crawler; }
function crLook(e) { e.look = { x: Math.cos(e.lookA), y: Math.sin(e.lookA) }; e.face = faceFrom(e.look.x, e.look.y); }
function crTurn(e, tx, ty, dt) {
  const want = Math.atan2(ty - e.y, tx - e.x);
  if (e.lookA === undefined) e.lookA = want;
  let d = want - e.lookA; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  const m = crK().turn * Math.PI / 180 * dt; e.lookA += clamp(d, -m, m); crLook(e);
  return Math.abs(d);
}
function crAim(e, p) { e.lookA = Math.atan2(p.y - e.y, p.x - e.x); crLook(e); }
function crResist(e, dt) {
  const m = crK().ccMul; e.kbT = 0;
  if (e.stunT > (e._st || 0) + 0.001) e.stunT = (e._st || 0) + (e.stunT - (e._st || 0)) * m;
  if (e.frozenT > (e._fz || 0) + 0.001) e.frozenT = (e._fz || 0) + (e.frozenT - (e._fz || 0)) * m;
  e._st = Math.max(0, e.stunT - dt); e._fz = Math.max(0, (e.frozenT || 0) - dt);
}
function crPose(e, key, f) { e.anim = { key, t0: G.time, dur: 1e9, fn: () => f || 0 }; }

// 자결 연출 끝에 생성 (cultlead.js)
function crawlerSpawn(A) {
  const K = crK(), T = G.time;
  const e = createEnemy('wolf_crawler_boss', G.floor);
  const c = G.map.clearing || { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 };
  e.x = A ? A.dog.x + K.spawnOff : c.x; e.y = A ? A.dog.y + K.spawnOff : c.y; clampToMap(e);
  e.lookA = Math.atan2(G.player.y - e.y, G.player.x - e.x); crLook(e);
  e.wolfInv = true; e.ract = { k: 'intro', t0: T, until: T + K.intro };
  crPose(e, 'roar', 0);
  G.enemies.push(e);
  SFX.play('roar', 1); SFX.play('boom', 0.6); G.shake = Math.max(G.shake || 0, 0.4);
  MoonAltar.card('땅을 기는 늑대', '굿을 멈추지 못한 자');
  if (A) { A.phase = 'crawler'; }
  G.delayed.push({ t: 0.6, fn: () => BGM.play('crawler') });
  return e;
}

function updateCrawler(e, dt) {
  const K = crK(), p = G.player, T = G.time, A = G.altar;
  if (!e.rcd) { e.rcd = { slash: 1.2, bite: 3, bell: K.bell.first, throw: 3, dash: 5, frenzy: 4, gaze: 5, rite: 0 }; e.crResistAt = T + K.resist.every; e.crMarks = K.resist.marks.slice(); e.crArms = K.arms.marks.slice(); e.crRiteDone = false; e.crStepAt = T; }
  if (e.rootT > 0) e.rootT -= dt;
  if (Math.random() < dt * 0.12) crBellSound(0.22);   // 멀리서 깨진 방울 소리가 가끔
  if (A && A.phase === 'crawler') { A.edge = Math.max(0, (A.edge || 0) + (e.crP2 ? dt / 3 : -dt)); A.moonGrow = Math.min(1, (A.moonGrow || 0) + (e.crP2 ? dt / 40 : 0)); }
  // 팔이 떨어져 나감 (HP 80·60·40·20%)
  while (e.crArms.length && e.hp <= e.maxHp * e.crArms[0]) crArmDrop(e, e.crArms.shift());
  if (e.ract && e.ract.k === 'intro') { if (T >= e.ract.until) { e.wolfInv = false; e.ract = null; e.anim = null; } return; }
  if (!e.crP2 && e.hp <= e.maxHp * K.phase2.at && !(e.ract && e.ract.k === 'p2')) return crStartPhase2(e);
  // 무당의 저항: HP 75·50·25% 한 번씩 + 20초마다 (하던 행동 취소)
  const cut = e.crMarks.length && e.hp <= e.maxHp * e.crMarks[0];
  if (!(e.ract && (e.ract.k === 'p2' || e.ract.k === 'resist' || e.ract.k === 'rite')) && (cut || T >= e.crResistAt)) {
    if (cut) e.crMarks.shift();
    return crStartResist(e);
  }
  // 마지막 굿: HP 30% 처음 + 이후 25초마다
  if (e.crP2 && !(e.ract) && ((!e.crRiteDone && e.hp <= e.maxHp * K.rite.at) || (e.crRiteDone && T >= e.crRiteNext))) return crStartRite(e);
  if (e.ract) { crTick(e, dt); return; }
  if (p.dead) return;
  const cdm = e.crP2 ? K.phase2.cdMul : 1;
  for (const k in e.rcd) e.rcd[k] -= dt * chillMul(e) * armsAtkMul(e) / cdm;
  const d = dist(e, p), off = crTurn(e, p.x, p.y, dt) * 180 / Math.PI;
  if (e.rcd.dash <= 0 && d > K.dash.prefer) return crStartDash(e);
  if (e.crP2 && e.rcd.frenzy <= 0 && d <= K.frenzy.r + 1) return crStartFrenzy(e);
  if (e.crP2 && e.rcd.gaze <= 0) return crStartGaze(e);
  if (e.rcd.bell <= 0) return crStartBell(e);
  if (e.rcd.throw <= 0 && d >= 2.5) return crStartThrow(e);
  if (e.rcd.bite <= 0 && d <= K.bite.len && off <= 25) return crStartBite(e);
  if (e.rcd.slash <= 0 && d <= K.slash.trig && off <= 70) return crStartSlash(e);
  if (e.rootT > 0) return;
  if (d > K.slash.trig * 0.75) {
    moveToward(e, p.x, p.y, dt * (e.crP2 ? K.phase2.spdMul : 1), K.slash.trig * 0.6); crLook(e);
    if (T >= e.crStepAt) { e.crStepAt = T + K.step; SFX.play('stomp', 0.6); G.shake = Math.max(G.shake || 0, 0.04); }   // 발 닿는 박자마다 낮은 쿵
  }
  wolfSeparate(e);
}
function crBegin(e, k, wind, extra) {
  e.ract = Object.assign({ k, t0: G.time, wind }, extra || {});
  e.curAtk = 'cr_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  e.windupMax = wind || 0.01; e.windupT = wind || 0;
  return e.ract;
}
function crEnd(e) { e.ract = null; e.windupT = 0; e.curAtk = null; e.anim = null; }
function crawlerCancel(e) {                               // 기절·빙결: 예고 중인 공격만
  const a = e.ract; if (!a) return;
  if (['intro', 'p2', 'resist', 'rite', 'dash'].includes(a.k) || a.fired) return;
  crEnd(e);
}

// ---------- 기술 시작 ----------
function crStartSlash(e) {
  const S = crK().slash; e.rcd.slash = S.cd;
  crBegin(e, 'slash', S.wind, { aim: { x: e.x + e.look.x, y: e.y + e.look.y }, hitAt: G.time + S.wind, two: !e.crNoSecond });
  crPose(e, 'slash', 0); SFX.play('swing', 0.4);
}
function crStartBite(e, fromDash) {
  const B = crK().bite; e.rcd.bite = B.cd;
  if (!fromDash) crAim(e, G.player);
  crBegin(e, 'bite', fromDash ? B.dashWind : B.wind, { d: { x: e.look.x, y: e.look.y }, hitAt: G.time + (fromDash ? B.dashWind : B.wind) });
  crPose(e, 'bite', 0);
}
function crStartBell(e) {
  const B = crK().bell; e.rcd.bell = B.cd;
  crBegin(e, 'bell', B.wind, { hitAt: G.time + B.wind });
  crPose(e, 'bell', 0); crBellSound(0.6);
}
function crStartThrow(e) {
  const H = crK().throw; e.rcd.throw = H.cd;
  crAim(e, G.player);
  crBegin(e, 'throw', H.wind, { hitAt: G.time + H.wind });
  crPose(e, 'throw', 0); SFX.play('paper', 0.6);
}
function crStartDash(e) {
  const D = crK().dash; e.rcd.dash = D.cd;
  crBegin(e, 'dash', 0, { hop: 0, ph: 'pause', next: G.time + D.pause });
  e.windupT = 0; crPose(e, 'dash', 0); SFX.play('growl', 1);
}
function crStartResist(e) {
  const R = crK().resist, T = G.time;
  crEnd(e);
  e.crResistAt = T + R.every;
  e.ract = { k: 'resist', t0: T, until: T + (e.crLongResist ? R.dur2 : R.dur) };
  e.crVuln = e.ract.until; crPose(e, 'resist', 0);
  SFX.play('whine', 1); addText(e, '…멈춰…', '#ffffff', true, -(SPRITE_H[e.kind] || 260) * 0.8);
}
function crStartPhase2(e) {
  const P = crK().phase2, T = G.time;
  crEnd(e); e.crP2 = true; e.wolfInv = true;
  e.ract = { k: 'p2', t0: T, until: T + P.inv };
  crPose(e, 'roar', 0);
  SFX.play('roar', 1); G.delayed.push({ t: 0.15, fn: () => SFX.play('roar', 0.7) }); G.shake = Math.max(G.shake || 0, 0.5); hitStop(0.08);
  const A = G.altar; if (A) { A.gut = { t0: T }; A.redAt = T; }
  HUD.banner('미친 굿판', '굿이 멈추지 않는다');
  e.rcd.frenzy = 2; e.rcd.gaze = 4;
}
function crStartFrenzy(e) {
  const F = crK().frenzy; e.rcd.frenzy = F.cd;
  crBegin(e, 'frenzy', 0, { until: G.time + F.dur, tick: 0, ph: 'dance' });
  e.windupT = 0; crPose(e, 'frenzy', 0); crDrum(F.dur);
}
function crStartGaze(e) {
  const Z = crK().gaze, p = G.player, n = Z.lines[0] + Math.floor(Math.random() * (Z.lines[1] - Z.lines[0] + 1));
  e.rcd.gaze = Z.cd; crAim(e, p);
  const base = Math.atan2(p.y - e.y, p.x - e.x), lines = [];
  for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * Z.spread * Math.PI / 180 / Math.max(1, n - 1); lines.push({ x: Math.cos(a), y: Math.sin(a) }); }
  crBegin(e, 'gaze', Z.wind, { lines, hitAt: G.time + Z.wind });
  e.anim = null; SFX.play('magic', 0.7);
}
function crStartRite(e) {
  const R = crK().rite, T = G.time;
  crEnd(e); e.crRiteDone = true; e.crRiteNext = T + R.every;
  const c = G.map.clearing || { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 };
  e.ract = { k: 'rite', t0: T, ph: 'go', c, goUntil: T + R.goMax };
  addText(e, '마지막 굿', '#ff3a4a', true, -(SPRITE_H[e.kind] || 260));
}

// ---------- 진행 ----------
function crTick(e, dt) {
  const K = crK(), a = e.ract, T = G.time, p = G.player, A = G.altar;
  if (a.k === 'resist') {
    if (Math.random() < dt * 20) spawnParticles(e.x, e.y, { n: 1, color: ['#ffffff', '#fff4d0'], speed: 0.3, up: 2.6, z: 1.3, grav: -0.5, life: 0.8 });   // 안의 무당이 저항 중 (빌던 손 쪽 하얀 알갱이)
    if (T >= a.until) { crEnd(e); e.crVuln = 0; }
    return;
  }
  if (a.k === 'p2') {
    if (T >= a.until) { e.wolfInv = false; crEnd(e); }
    return;
  }
  if (a.k === 'slash') {
    const S = K.slash;
    if (!a.hit1) { e.windupT = Math.max(0, a.hitAt - T); if (T >= a.hitAt) { a.hit1 = true; a.strikeT = T; crPose(e, 'slash', 1); crCone(e, a.aim, S.r, S.arc, S.mult); SFX.play('scrape', 1); a.next = T + S.gap; a.until = T + (a.two ? S.gap : 0) + S.rec; } return; }
    if (a.two && !a.hit2 && T >= a.next) { a.hit2 = true; a.strikeT = T; crPose(e, 'slash', 1); crCone(e, a.aim, S.r, S.arc, S.mult2); SFX.play('scrape', 1); }
    if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'bite') {
    const B = K.bite;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; a.strikeT = T; a.big = true; a.until = T + B.rec; e.windupT = 0; crPose(e, 'bite', 1);
        SFX.play('chomp', 1); G.shake = Math.max(G.shake || 0, 0.18);
        for (const u of wolfTargets()) if (wolfSegDist(e.x, e.y, e.x + a.d.x * B.len * K.hit, e.y + a.d.y * B.len * K.hit, u) <= B.w / 2 * K.hit + 0.2) {
          const was = u.hp; applyHit(e, u, B.mult);
          if (u === p && p.hp < was) p.crBleed = { until: T + B.bleed, next: T + B.tick, src: e };
        }
      }
    } else if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'bell') {
    const B = K.bell;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0; a.strikeT = T; const n = e.crBell2 ? B.rings2 : B.rings; a.until = T + (n - 1) * B.gap + 0.4;
        for (let i = 0; i < n; i++) G.delayed.push({ t: i * B.gap, fn: () => { if (!e.dead && A) { A.crRings.push({ x: e.x, y: e.y, t0: G.time, speed: B.speed, maxR: B.maxR, w: B.w, mult: B.mult, stun: B.stun, src: e }); crBellSound(0.9); } } });
      }
    } else if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'throw') {
    const H = K.throw;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0; a.strikeT = T; a.until = T + 0.4;
        const n = Math.max(1, (e.crP2 ? H.n2 : H.n) - (e.crLessTalis ? H.armCut : 0)), base = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < n; i++) { const an = base + (i - (n - 1) / 2) * H.arc * Math.PI / 180 / Math.max(1, n - 1); A.talis.push({ x: e.x + Math.cos(an) * 1.2, y: e.y + Math.sin(an) * 1.2, a: an, t0: T, life: H.range / H.speed, src: e, spin: Math.random() * 6 }); }
        SFX.play('paper', 1);
      }
    } else if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'dash') {                                   // 지그재그 3번 (각 3칸, 0.25초, 꺾일 때 0.15초 멈춤) → 물어뜯기
    const D = K.dash;
    if (a.ph === 'pause') {
      if (T < a.next) return;
      if (a.hop >= D.hops) { crEnd(e); crStartBite(e, true); return; }
      crAim(e, p);
      const side = a.hop % 2 ? -1 : 1, base = Math.atan2(p.y - e.y, p.x - e.x) + side * D.zig * Math.PI / 180;
      a.d = { x: Math.cos(base), y: Math.sin(base) }; a.from = { x: e.x, y: e.y }; a.ph = 'go'; a.g0 = T; a.hop++;
      SFX.play('stomp', 0.7);
      return;
    }
    const k = clamp((T - a.g0) / D.dur, 0, 1), ox = e.x, oy = e.y;
    e.x = a.from.x + a.d.x * D.len * k; e.y = a.from.y + a.d.y * D.len * k; resolveObstacles(e, 0.5); clampToMap(e);
    e.lookA = Math.atan2(a.d.y, a.d.x); crLook(e);
    if (!a.hitP && !p.dead && wolfSegDist(ox, oy, e.x, e.y, p) <= K.bodyR) { a.hitP = true; applyHit(e, p, D.mult); }
    if (Math.random() < 0.5) spawnParticles(ox, oy, { n: 1, color: ['#4a3a30', '#6a5a4a'], speed: 0.8, up: 0.6, size: 3, life: 0.4 });
    if (k >= 1) { a.ph = 'pause'; a.next = T + D.pause; }
    return;
  }
  if (a.k === 'frenzy') {                                 // 미친 굿 2초: 주변 지속 피해 → 마지막 내려찍기
    const F = K.frenzy;
    if (a.ph === 'dance') {
      a.tick -= dt;
      if (a.tick <= 0) { a.tick += F.tick; if (!p.dead && dist(p, e) <= F.r * K.hit + 0.2) applyHit(e, p, F.mult, { fx: true }); }
      if (T >= a.until) { a.ph = 'slam'; crAim(e, p); a.aim = { x: e.x + e.look.x, y: e.y + e.look.y }; a.slamAt = T + F.slamWind; crPose(e, 'slash', 0); e.windupMax = F.slamWind; e.windupT = F.slamWind; }
      return;
    }
    if (a.ph === 'slam') {
      e.windupT = Math.max(0, a.slamAt - T);
      if (T >= a.slamAt) { a.ph = 'rec'; a.strikeT = T; a.big = true; a.until = T + 0.5; e.windupT = 0; crPose(e, 'slash', 1); crCone(e, a.aim, F.slamR, F.slamArc, F.slamMult); SFX.play('boom', 0.8); G.shake = Math.max(G.shake || 0, 0.3); }
      return;
    }
    if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'gaze') {
    const Z = K.gaze;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0; a.until = T + 0.5;
        for (const L of a.lines) {
          A.fx.push({ spikes: true, x: e.x, y: e.y, d: L, len: Z.len, t0: T, dur: 0.6 });
          if (!p.dead && wolfSegDist(e.x, e.y, e.x + L.x * Z.len, e.y + L.y * Z.len, p) <= Z.w / 2 * K.hit + 0.2 && !a.hitP) { a.hitP = true; applyHit(e, p, Z.mult); }
        }
        SFX.play('rock', 0.8); G.shake = Math.max(G.shake || 0, 0.15);
      }
    } else if (T >= a.until) crEnd(e);
    return;
  }
  if (a.k === 'rite') return crRiteTick(e, a, dt);
}
// 부채꼴 판정 (방향 고정)
function crCone(e, aim, r, arc, mult) {
  const K = crK(); G.shake = Math.max(G.shake || 0, 0.15);
  for (const u of wolfTargets()) if (wolfInCone(e, u, aim, r * K.hit, arc)) applyHit(e, u, mult);
}
// 마지막 굿: 가운데로 기어가 frenzy 4초 → 안전한 원 3개 밖은 폭발(ATK 250%, 최대 HP 45% 상한) → 숨 고르기 1.5초(피해 ×1.3)
function crRiteTick(e, a, dt) {
  const R = crK().rite, T = G.time, p = G.player, A = G.altar;
  if (a.ph === 'go') {
    if (dist(e, a.c) > 0.6 && T < a.goUntil) { moveToward(e, a.c.x, a.c.y, dt * R.goSpd, 0.3); crLook(e); return; }
    a.ph = 'hold'; a.t1 = T; a.boomAt = T + R.hold;
    crPose(e, 'frenzy', 0); crDrum(R.hold);
    const safe = [];
    for (let t = 0; t < 200 && safe.length < R.safe; t++) {
      const q = { x: rand(1.5, CFG.MAP_W - 1.5), y: rand(1.5, CFG.MAP_H - 1.5) };
      if (dist(q, e) < 3.5 || safe.some(s => dist(s, q) < R.apart) || dist(q, p) > R.reach) continue;
      safe.push(q);
    }
    while (safe.length < R.safe) safe.push({ x: clamp(p.x + rand(-2, 2), 1.5, CFG.MAP_W - 1.5), y: clamp(p.y + rand(-2, 2), 1.5, CFG.MAP_H - 1.5) });
    A.rite = { safe, r: R.safeR, t0: T, at: a.boomAt }; a.safe = safe;
    HUD.banner('마지막 굿', '하얀 원 안으로!');
    return;
  }
  if (a.ph === 'hold') {
    e.windupT = Math.max(0, a.boomAt - T); e.windupMax = R.hold;
    if (T >= a.boomAt) {
      a.ph = 'breath'; a.until = T + R.breath; e.windupT = 0; e.crVuln2 = a.until;
      if (A) { A.redAt = T; A.rite = null; }
      SFX.play('boom', 1); SFX.play('quake', 1); G.shake = Math.max(G.shake || 0, 0.45); hitStop(0.1);
      const inSafe = a.safe.some(s => dist(s, p) <= R.safeR);
      if (!p.dead && !inSafe) {
        const est = calcDamage(e, p, R.mult, {}).dmg, cap = p.maxHp * R.cap;
        applyHit(e, p, est > cap ? R.mult * cap / est : R.mult);
      }
      crPose(e, 'resist', 0);
    }
    return;
  }
  if (a.ph === 'breath' && T >= a.until) { crEnd(e); e.crVuln2 = 0; }
}
// 팔이 떨어져 나감: 피 튐 + 검은 팔 잔해 2초 꿈틀 → 기술 하나 약해짐
function crArmDrop(e, at) {
  const A = G.altar, T = G.time;
  spawnParticles(e.x, e.y, { n: 18, color: ['#b0182a', '#5a0a14', '#ff3a4a'], speed: 2.6, up: 3, z: 1.2, size: 3, life: 0.7 });
  if (A) A.fx.push({ arm: true, x: e.x + rand(-1, 1), y: e.y + rand(-0.6, 0.6), t0: T, dur: 2.4, seed: Math.random() * 9, face: e.face });
  SFX.play('squish', 1); SFX.play('whine', 0.5); G.shake = Math.max(G.shake || 0, 0.15);
  const K = crK();
  if (at === 0.8) { e.crBell2 = true; addText(e, '방울이 깨졌다', '#ffd23f', true, -(SPRITE_H[e.kind] || 260) * 0.7); }
  if (at === 0.6) { e.crLessTalis = true; addText(e, '부적이 줄었다', '#ffd23f', true, -(SPRITE_H[e.kind] || 260) * 0.7); }
  if (at === 0.4) { e.crNoSecond = true; addText(e, '신칼이 무뎌졌다', '#ffd23f', true, -(SPRITE_H[e.kind] || 260) * 0.7); }
  if (at === 0.2) { e.crLongResist = true; addText(e, '저항이 길어진다', '#ffd23f', true, -(SPRITE_H[e.kind] || 260) * 0.7); }
}
// 소리
function crBellSound(k) { SFX.play('bell', k); G.delayed.push({ t: 0.09, fn: () => SFX.play('bell', k * 0.7) }); G.delayed.push({ t: 0.21, fn: () => SFX.play('bell', k * 0.5) }); }
function crDrum(dur) { let t = 0, gap = 0.4; while (t < dur) { G.delayed.push({ t, fn: () => SFX.play('stomp', 0.8) }); t += gap; gap = Math.max(0.12, gap * 0.85); } }   // 북소리 점점 빨라짐

// ---------- 전역 (main.js 매 프레임): 소리 고리 · 부적 · 바닥 부적 함정 · 출혈 · 부적 중첩 ----------
function updateCrawlerWorld(dt) {
  const A = G.altar; if (!A) return;
  if (!A.crRings) { A.crRings = []; A.talis = []; A.traps = []; }
  const T = G.time, p = G.player, K = crK();
  for (const r of A.crRings) {
    r.R = Math.max(0, (T - r.t0) * r.speed);
    if (!r.hit && !p.dead && Math.abs(dist(p, r) - r.R) <= r.w * 0.9 / 2 + 0.25 && r.R > 0.4) {
      r.hit = true; const was = p.hp; applyHit(r.src, p, r.mult);
      if (p.hp < was && !(p.invulnT > 0)) p.stunT = Math.max(p.stunT || 0, r.stun);
    }
  }
  A.crRings = A.crRings.filter(r => r.R < r.maxR && !r.src.dead);
  // 부적: 초당 8칸, 살짝 유도(초당 40°)
  const H = K.throw;
  for (const t of A.talis) {
    if (!p.dead) { const want = Math.atan2(p.y - t.y, p.x - t.x); let d = want - t.a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const m = H.home * Math.PI / 180 * dt; t.a += clamp(d, -m, m); }
    t.x += Math.cos(t.a) * H.speed * dt; t.y += Math.sin(t.a) * H.speed * dt; t.spin += dt * 10;
    if (!p.dead && dist(t, p) <= H.hitR && !(p.invulnT > 0)) {
      t.dead = true; const was = p.hp; applyHit(t.src, p, H.mult);
      if (p.hp < was) crTalisStick(p);
    }
    if (T - t.t0 >= t.life || t.x < 0 || t.y < 0 || t.x > CFG.MAP_W || t.y > CFG.MAP_H) {
      t.dead = true;
      if (t.src.crP2 && !t.trapDone) { t.trapDone = true; A.traps.push({ x: clamp(t.x, 0.5, CFG.MAP_W - 0.5), y: clamp(t.y, 0.5, CFG.MAP_H - 0.5), t0: T, until: T + H.trap, a: t.a }); }   // 2페이즈: 바닥에 떨어져 3초 함정
    }
  }
  A.talis = A.talis.filter(t => !t.dead);
  for (const tr of A.traps) if (!tr.used && !p.dead && dist(tr, p) <= 0.45 && !(p.invulnT > 0)) { tr.used = true; crTalisStick(p); SFX.play('paper', 0.8); }
  A.traps = A.traps.filter(tr => !tr.used && T < tr.until);
  // 붙은 부적 5초 뒤 사라짐, 3장이면 1초 묶임
  if (p.crTalis) p.crTalis = p.crTalis.filter(x => x > T);
  // 출혈 (물어뜯기): 3초, 0.5초마다 ATK 10%
  if (p.crBleed) {
    if (T >= p.crBleed.until || p.dead) p.crBleed = null;
    else if (T >= p.crBleed.next) { p.crBleed.next += K.bite.tick; if (!p.crBleed.src.dead) applyHit(p.crBleed.src, p, K.bite.bleedPct, { fx: true }); spawnParticles(p.x, p.y, { n: 2, color: ['#b0182a'], speed: 0.6, up: 1, size: 2, life: 0.4 }); }
  }
  // 구출 연출 진행
  if (A.rescue) DogRescue.update(dt);
}
function crTalisStick(p) {
  const H = crK().throw, T = G.time;
  p.crTalis = (p.crTalis || []).filter(x => x > T); p.crTalis.push(T + H.stick);
  if (p.crTalis.length >= H.stack && bindFree() && !(p.rootT > 0)) {
    const src = G.enemies.find(e => !e.dead && e.data.crawler) || G.player;
    bindTake(src); p.rootT = H.bind; p.moveTarget = null; p.crTalis = []; G.delayed.push({ t: H.bind + 0.05, fn: () => bindDone(src) });
    addText(p, '속박', '#ff4a5a', true, -70); SFX.play('magic', 0.7);
  }
}

// ---------- 사망 → 구출 ----------
function crawlerDeath(e) {
  const A = G.altar, T = G.time;
  e.ract = null;
  hitStop(0.5); MoonAltar.flash(0.35);                      // 0.5초 슬로 + 하얀 번쩍
  if (A) { A.crRings = []; A.talis = []; A.traps = []; A.rite = null; A.crDeath = { x: e.x, y: e.y, face: e.face, t0: T }; }
  G.player.crBleed = null; G.player.crTalis = [];
  BGM.stop(); SFX.play('bossDie', 1); SFX.play('whine', 0.8);
  DogRescue.begin(e);
}

// ---------- 그리기 ----------
// render_unit.js: 기어가는 꿈틀(위아래 4px·앞뒤 3px, 0.5초) · 예고 당김·때림 밀기 · 저항 떨림 · 컷 바뀔 때 붉은 번쩍 · 2페이즈 붉은 기운
function crawlerMotion(u, mt) {
  const T = G.time, a = u.ract, K = crK();
  if (u.moving && !u.anim) { const ph = (T % K.step) / K.step * Math.PI * 2; mt.dy -= Math.abs(Math.sin(ph)) * 4; mt.dx += Math.sin(ph) * 3; mt.rot = (mt.rot || 0) + Math.sin(ph) * 0.035; }
  else if (!u.anim) mt.sy *= 1 + 0.012 * Math.sin(T * 2);
  if (a) {
    const inWind = (a.k === 'slash' && !a.hit1) || ((a.k === 'bite' || a.k === 'bell' || a.k === 'throw' || a.k === 'gaze') && !a.fired) || (a.k === 'frenzy' && a.ph === 'slam');
    if (inWind) { mt.dx -= 10; mt.dx += Math.sin(T * 60) * 1.5; }
    if (a.strikeT && T - a.strikeT < 0.26) { const t = T - a.strikeT, push = a.big ? 40 : 20; mt.dx += push * (t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.2); }
    if (a.k === 'resist') mt.dx += Math.sin(T * 50) * 4;
    if (a.k === 'frenzy' && a.ph === 'dance') { mt.dx += Math.sin(T * 18) * 5; mt.rot = (mt.rot || 0) + Math.sin(T * 9) * 0.05; }
    if (a.k === 'rite' && a.ph === 'hold') mt.dx += Math.sin(T * 30) * 3;
  }
  const sig = u.anim ? u.anim.key + (u.anim.fn ? u.anim.fn() : 0) : 'idle';
  if (sig !== u._crSig) { u._crSig = sig; u.crFlashT = T; }   // 컷이 바뀌는 순간 0.08초 붉게 (팔 개수 다른 컷 사이를 가림)
  if (u.crP2) mt.glow = '#c0101e';
}
function crawlerFilter(u) { return G.time - (u.crFlashT || -9) < 0.08 ? 'brightness(1.3) sepia(1) saturate(6) hue-rotate(-35deg)' : null; }
// 바닥: 베기·굿 부채꼴 · 물어뜯기 직선 · 응시 선 · 소리 고리 · 미친 굿 원 · 굿판 원 · 마지막 굿 부적 바닥·안전한 원 · 바닥 부적 함정
function drawCrawlerGround(ctx) {
  const A = G.altar; if (!A || !A.crRings) return;
  const T = G.time, K = crK(), red = al => `rgba(220,20,36,${al})`;
  if (A.gut) {                                            // 핏빛 굿판 원 (가운데 r 6)
    const c = G.map.clearing || { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 }, al = A.phase === 'done' ? Math.max(0, 1 - (T - (A.doneT || T)) / 1.5) : Math.min(1, (T - A.gut.t0) / 1.5);
    if (al > 0) { ctx.save(); ctx.globalAlpha = al; isoEllipse(ctx, c.x, c.y, K.phase2.gutR, 'rgba(120,0,14,0.12)', 'rgba(200,20,36,0.7)', 3); isoEllipse(ctx, c.x, c.y, K.phase2.gutR - 0.4, null, 'rgba(200,20,36,0.4)', 1.5); ctx.restore(); }
  }
  if (A.rite) {                                           // 아레나 바닥 전체에 빨간 부적 + 하얀 안전한 원 3개
    const k = clamp((T - A.rite.t0) / (A.rite.at - A.rite.t0), 0, 1);
    ctx.save(); ctx.fillStyle = `rgba(200,20,36,${0.12 + 0.22 * k})`;
    for (let x = 0.5; x < CFG.MAP_W; x += 0.9) for (let y = 0.5; y < CFG.MAP_H; y += 0.9) {
      if (A.rite.safe.some(s => Math.hypot(s.x - x, s.y - y) < A.rite.r)) continue;
      const s = ISO.toScreen(x, y); ctx.fillRect(s.x - 4, s.y - 6, 8, 11);
    }
    ctx.restore();
    for (const s of A.rite.safe) isoEllipse(ctx, s.x, s.y, A.rite.r, 'rgba(255,255,255,0.18)', `rgba(255,255,255,${0.7 + 0.3 * Math.sin(T * 8)})`, 3);
  }
  for (const tr of A.traps) { const s = ISO.toScreen(tr.x, tr.y); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(tr.a); ctx.fillStyle = '#e8d8a0'; ctx.fillRect(-6, -4, 12, 8); ctx.fillStyle = '#b0182a'; ctx.fillRect(-3, -3, 2, 6); ctx.fillRect(1, -3, 2, 6); ctx.restore(); }
  for (const r of A.crRings) { const R = Math.max(0.05, r.R || 0); isoEllipse(ctx, r.x, r.y, R + r.w / 2, null, 'rgba(255,230,160,0.9)', 3); isoEllipse(ctx, r.x, r.y, Math.max(0.05, R - r.w / 2), null, 'rgba(200,150,60,0.6)', 2); }
  for (const e of G.enemies) {
    if (e.dead || !e.data.crawler || !e.ract) continue;
    const a = e.ract;
    if (a.k === 'slash' && !a.hit1) { const k = clamp((T - a.t0) / a.wind, 0, 1); wolfCone(ctx, e, a.aim, K.slash.r, K.slash.arc, red(0.1 + 0.15 * k), red(0.8)); wolfCone(ctx, e, a.aim, K.slash.r * k, K.slash.arc, red(0.24), null); }
    if (a.k === 'bite' && !a.fired) { const k = clamp((T - a.t0) / a.wind, 0, 1); wolfBand(ctx, e.x, e.y, a.d, K.bite.len, K.bite.w / 2, red(0.12), red(0.85)); wolfBand(ctx, e.x, e.y, a.d, K.bite.len * k, K.bite.w / 2, red(0.26), null); }
    if (a.k === 'gaze' && !a.fired) { const k = clamp((T - a.t0) / a.wind, 0, 1); for (const L of a.lines) { wolfBand(ctx, e.x, e.y, L, K.gaze.len, K.gaze.w / 2, red(0.08), red(0.7)); wolfBand(ctx, e.x, e.y, L, K.gaze.len * k, K.gaze.w / 2, red(0.22), null); } }
    if (a.k === 'frenzy') {
      if (a.ph === 'dance') isoEllipse(ctx, e.x, e.y, K.frenzy.r, red(0.16 + 0.08 * Math.sin(T * 12)), red(0.8), 2.5);
      if (a.ph === 'slam') { const k = clamp(1 - (a.slamAt - T) / K.frenzy.slamWind, 0, 1); wolfCone(ctx, e, a.aim, K.frenzy.slamR, K.frenzy.slamArc, red(0.12), red(0.85)); wolfCone(ctx, e, a.aim, K.frenzy.slamR * k, K.frenzy.slamArc, red(0.26), null); }
    }
  }
}
// 위: 부적 날아감 · 가시 선 · 떨어진 팔 · 깃발 · 붙은 부적 · 구출 연출(녹아 사라짐)
function drawCrawlerTop(ctx) {
  const A = G.altar; if (!A || !A.crRings) return;
  const T = G.time, p = G.player;
  for (const t of A.talis) {
    const s = ISO.toScreen(t.x, t.y), y = s.y - 34;
    ctx.save(); ctx.translate(s.x, y); ctx.rotate(Math.sin(t.spin) * 0.6);
    ctx.fillStyle = '#e8d8a0'; ctx.fillRect(-6, -9, 12, 18); ctx.fillStyle = '#a0101e'; ctx.fillRect(-3, -6, 2, 12); ctx.fillRect(1, -6, 2, 12); ctx.fillRect(-4, -1, 8, 2);
    ctx.restore();
  }
  if (p.crTalis && p.crTalis.length && !p.dead) {         // 플레이어에게 붙은 부적
    const s = ISO.toScreen(p.x, p.y);
    p.crTalis.forEach((x, i) => { ctx.save(); ctx.translate(s.x - 10 + i * 10, s.y - 50); ctx.rotate((i - 1) * 0.3); ctx.fillStyle = '#e8d8a0'; ctx.fillRect(-4, -6, 8, 12); ctx.fillStyle = '#a0101e'; ctx.fillRect(-1, -4, 2, 8); ctx.restore(); });
  }
  if (A.gut && A.phase === 'crawler') {                   // 찢어진 오방신장기 깃발 5개 (가장자리, 바람에 흔들림)
    const c = G.map.clearing || { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 }, cols = ['#2a5ad0', '#d02a2a', '#e8c020', '#f0f0f0', '#1a1a1a'];
    for (let i = 0; i < 5; i++) {
      const an = -Math.PI / 2 + i / 5 * Math.PI * 2, s = ISO.toScreen(c.x + Math.cos(an) * (crK().phase2.gutR + 0.6), c.y + Math.sin(an) * (crK().phase2.gutR + 0.6));
      ctx.save(); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - 80); ctx.stroke();
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(s.x, s.y - 80);
      for (let k = 0; k <= 6; k++) ctx.lineTo(s.x + k * 6, s.y - 80 + Math.sin(T * 5 + k + i) * 3);
      for (let k = 6; k >= 0; k--) ctx.lineTo(s.x + k * 6 - (k % 2 ? 3 : 0), s.y - 52 + Math.sin(T * 5 + k + i) * 3 + (k > 3 ? (k % 2 ? 6 : -2) : 0));   // 찢어진 끝
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  for (const f of A.fx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1);
    if (f.spikes) {                                       // 선을 따라 핏빛 가시
      ctx.save();
      for (let i = 1; i <= 8; i++) {
        const q = i / 8, s = ISO.toScreen(f.x + f.d.x * f.len * q, f.y + f.d.y * f.len * q), h = 34 * (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7);
        ctx.fillStyle = '#7a0a16'; ctx.beginPath(); ctx.moveTo(s.x - 6, s.y); ctx.lineTo(s.x, s.y - h); ctx.lineTo(s.x + 6, s.y); ctx.fill();
      }
      ctx.restore();
    } else if (f.arm) {                                   // 떨어진 검은 팔 잔해: 2초 꿈틀 → 사라짐
      const s = ISO.toScreen(f.x, f.y), al = k < 0.8 ? 1 : (1 - k) / 0.2, wig = k < 0.8 ? Math.sin(T * 14 + f.seed) : 0;
      ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = '#120a0c'; ctx.lineCap = 'round'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(s.x - 26 * f.face, s.y); ctx.quadraticCurveTo(s.x, s.y - 10 + wig * 6, s.x + 22 * f.face, s.y - 4 + wig * 4); ctx.stroke();
      ctx.lineWidth = 3; for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(s.x + 22 * f.face, s.y - 4 + wig * 4); ctx.lineTo(s.x + 32 * f.face, s.y - 8 + j * 6 + wig * 3); ctx.stroke(); }
      ctx.fillStyle = '#7a0a16'; ctx.beginPath(); ctx.arc(s.x - 26 * f.face, s.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  if (A.crDeath) DogRescue.drawMelt(ctx);
}
function crawlerThreat(e, p) {
  const a = e.ract, K = crK(), T = G.time; if (!a) return null;
  if (a.k === 'slash' && !a.hit1 && wolfInCone(e, p, a.aim, K.slash.r + 0.4, K.slash.arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (a.k === 'bite' && !a.fired && wolfSegDist(e.x, e.y, e.x + a.d.x * K.bite.len, e.y + a.d.y * K.bite.len, p) <= K.bite.w / 2 + 0.4) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (a.k === 'frenzy' && a.ph === 'dance' && dist(p, e) <= K.frenzy.r + 0.4) return { kind: 'aoe', src: a, away: e, eta: 0.3 };
  if (a.k === 'frenzy' && a.ph === 'slam' && wolfInCone(e, p, a.aim, K.frenzy.slamR + 0.4, K.frenzy.slamArc)) return { kind: 'melee', src: e, eta: a.slamAt - T };
  if (a.k === 'gaze' && !a.fired) for (const L of a.lines) if (wolfSegDist(e.x, e.y, e.x + L.x * K.gaze.len, e.y + L.y * K.gaze.len, p) <= K.gaze.w / 2 + 0.4) return { kind: 'melee', src: e, eta: a.hitAt - T };
  return null;
}
