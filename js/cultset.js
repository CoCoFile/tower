// ============================================================
// cultset.js — 혈교 · 사교 세트 (2026-12-20): 변신 + 소환. 수치는 config.js CULT, 장신구 ACCESSORIES (line 'cult', tag trans/summon)
//  ① 의식 게이지 (적중 +1 · 처치 +5 · 소환물 처치 +3) 가득 → 자동 변신 (변신 장신구가 1개 이상일 때)
//     형태 = 사교 세트 단계 (2 광신도 · 4 광전사 · 6 대사제 · 8 교주, 반달 지팡이 +1단계). 그림 = 그 몹 시트(p.kind 교체), 화면 크기 플레이어 1.4배
//     변신 중 평타·Q·E = 형태 기술 (p.skills를 형태 기술로 바꿔 끼움 → 수동·오토가 그대로 씀). 끝나면 원래대로
//  ② 소환 장신구 = 소환물 한 종류. 서리 군주 망자(ice.js p.minions, mtype 'cult') 재사용, 능력치 = 플레이어 기준
//  ③ 흡수: 변신하는 순간 소환물을 몸으로 흡수 (하나당 피해 +10%·지속 +1초) → 끝나면 그대로 토해 냄
//  길: 변신·소환 개수 차이 2 이상 → 화신 / 교단의 주인, 아니면 의식의 중심 (cultPath)
// ============================================================
// 형태 기술을 SKILLS에 등록 (HUD·오토·사거리 계산이 그대로 동작)
for (const lv of [2, 4, 6, 8]) {
  const S = CULT.skill[lv];
  for (const k of ['q', 'e']) SKILLS['cf' + lv + k] = { id: 'cf' + lv + k, name: S[k].name, cd: S[k].cd, range: S[k].range, mult: 1, cultForm: lv, slot: k, desc: '사교 변신 기술' };
}
function cultCount(p, tag) {
  let n = 0;
  for (const id of new Set(p.accs || [])) { const a = ACC_BY_ID[id]; if (a && a.line === 'cult' && a.tag === tag) n += a.sig ? 2 : 1; }   // 시그니처는 자기 태그에 +1 (총 2)
  return n;
}
function cultPath(p) {
  const t = cultCount(p, 'trans'), s = cultCount(p, 'summon'), m = CULT.path.margin;
  return t - s >= m ? 'avatar' : s - t >= m ? 'lord' : 'ritual';
}
const CULT_PATH_NAME = { avatar: '화신의 길', lord: '교단의 주인', ritual: '의식의 중심' };
function cultTier(p) { return p && p.accs ? comboTier(p, 'cult') : 0; }
function cultPT(p, path, t) { return cultPath(p) === path && cultTier(p) >= t; }   // 그 길의 n단계 (1=2세트 … 4=8세트)
function cultCanTrans(p) { return cultCount(p, 'trans') > 0; }
function cultFormLv(p) {
  let i = Math.max(1, cultTier(p)) + (hasFx(p, 'cStaff') ? 1 : 0);
  return { lv: Math.min(8, i * 2), strong: i >= 5 };                         // 8단계 + 지팡이 = 강화 교주
}

// ---------------- 의식 게이지 ----------------
function cultGain(p, n) {
  if (!cultCanTrans(p) || p.cultForm || p.dead) return;
  p.ritG = Math.min(CULT.gauge, (p.ritG || 0) + n * (1 + CULT.pelt * fxLv(p, 'cPelt')));
  if (p.ritG >= CULT.gauge && !CULT.manual) cultTransform(p, false);
}
function cultOnHit(p, t) { cultGain(p, CULT.gain.hit); }                         // accOnHit (직접 적중)
function cultOnKill(p, v, src) {
  if (src && src.team === 'minion') cultGain(p, cultPT(p, 'ritual', 1) ? CULT.path.ritual.killGain2 : CULT.gain.minionKill);
  else cultGain(p, CULT.gain.kill);
  const F = p.cultForm;
  if (F && hasFx(p, 'cFrenzy') && F.frenzyAdd < CULT.frenzyChain.max) { F.frenzyAdd += CULT.frenzyChain.per; F.t += CULT.frenzyChain.per; }   // 광폭의 사슬
}

// ---------------- 변신 ----------------
function cultTransform(p, chained) {
  if (p.cultForm || p.dead) return;
  const { lv, strong } = cultFormLv(p), FK = CULT.forms[lv], path = cultPath(p), tier = cultTier(p);
  if (cultMerged(p)) cultSplit(p);                                           // 엉긴 짐승이면 먼저 흩어짐
  const sums = cultLive(p);
  // 흡수 / 광폭 후 흡수 / 분신 / (교단의 주인) 그대로 싸움
  let absorb = [], clones = [];
  if (path === 'ritual' && tier >= 4) clones = sums;
  else if (path === 'ritual' && tier >= 2) { for (const m of sums) m.frenzyUntil = G.time + CULT.path.ritual.frenzy4.dur; }
  else if (path !== 'lord') absorb = sums;
  const F = { lv, strong, kind: FK.kind, absorbed: [], clones: [], dmg: 0, frenzyAdd: 0, chained: !!chained, statue: false, horror: false, delayAbsorb: path === 'ritual' && tier >= 2 && tier < 4 ? G.time + CULT.path.ritual.frenzy4.dur : 0 };
  for (const m of absorb) cultAbsorbOne(p, F, m);
  if (clones.length) for (const m of clones) { m.cloneSave = { kind: m.kind, drawScale: m.drawScale }; m.kind = FK.kind; m.drawScale = CULT.path.ritual.cloneScale8; F.clones.push(m); spawnParticles(m.x, m.y, { n: 10, color: ['#ff3a4a', '#3a0408'], speed: 1.5, up: 2.5 }); }
  // 피 묻은 가면: 포효 + 흡수 하나당 HP 5% (회복 금지보다 먼저)
  if (hasFx(p, 'cMask')) {
    for (const e of G.enemies) if (!e.dead && !e.data.boss && dist(e, p) <= CULT.mask.push) { const d = norm(e.x - p.x, e.y - p.y); e.kbT = 0.2; e.kbVx = d.x * 1.5 / 0.2; e.kbVy = d.y * 1.5 / 0.2; }
    if (F.absorbed.length) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * CULT.mask.heal * F.absorbed.length * fxLv(p, 'cMask'));
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.4, color: '#ff5a5a', r: CULT.mask.push });
  }
  let dur = CULT.dur + (cultPT(p, 'avatar', 1) ? CULT.path.avatar.dur2 : 0) + (cultPT(p, 'ritual', 3) ? CULT.path.ritual.dur6 : 0) + CULT.tattoo * (hasFx(p, 'cTattoo') ? 1 : 0) + F.absorbed.length * CULT.absorb.sec;
  if (chained) dur *= CULT.path.avatar.chainDurMul8;
  F.t = F.max = dur;
  // 모습 바꾸기 (원래 값 기억)
  p.cultSave = { kind: p.kind, range: p.range, skills: p.skills, drawH: p.drawH };
  p.drawH = (SPRITE_H[p.cultSave.kind] || 70) * FK.scale;
  p.kind = FK.kind; p.range = CULT.skill[lv].basic.range;
  p.skills = [{ id: 'cf' + lv + 'q', lv: 1, cd: 0 }, { id: 'cf' + lv + 'e', lv: 1, cd: 0 }];
  p.cultForm = F; p.ritG = 0; p.atkAnimT = 0; p.anim = null;
  const nm = { 2: '늑대인간 광신도', 4: '늑대인간 광전사', 6: '피의 대사제', 8: strong ? '강화 교주' : '교주' }[lv];
  addText(p, chained ? '다시 변신!' : '변신!', '#ff3a4a', true, -80);
  HUD.banner(nm, `${Math.round(dur)}초 · ${CULT_PATH_NAME[path]}${F.absorbed.length ? ` · 흡수 ${F.absorbed.length}` : ''}`);
  SFX.play('growl', 1); SFX.play('boom', 0.6); G.shake = Math.max(G.shake || 0, 0.3); hitStop(0.06);
  spawnParticles(p.x, p.y, { n: 30, color: ['#ff3a4a', '#8a0e18', '#2a0408', '#ffb0b8'], speed: 2.5, up: 4, size: 4, life: 0.8 });
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.6, color: '#b01e2e', r: 2 });
}
function cultAbsorbOne(p, F, m) {
  if (m.dead) return;
  m.absorbed = true; F.absorbed.push(m);
  p.minions = p.minions.filter(o => o !== m);
  if (m.cult && m.cult.id === 'cult_statue_fragment') F.statue = true;
  if (m.cult && m.cult.id === 'cult_horror_altar') F.horror = true;
  if (m.cult && m.cult.id === 'cult_zealot_horn') p.ritStart = CULT.gauge * CULT.summon.cult_zealot_horn.absorbGauge;
  spawnParticles(m.x, m.y, { n: 12, color: ['#ff3a4a', '#8a0e18', '#ffb0b8'], speed: 0.8, up: 2, life: 0.6, toward: p });
  addEffect({ type: 'bolt', x: m.x, y: m.y, x2: p.x, y2: p.y, max: 0.3, color: '#ff3a4a', r: 0 });
}
function cultEnd(p) {
  const F = p.cultForm; if (!F) return;
  const T = G.time, x = p.x, y = p.y;
  if (cultPT(p, 'avatar', 3)) {                                              // 화신 6: 끝날 때 폭발
    const B = CULT.path.avatar.blast6;
    addEffect({ type: 'explosion', x, y, max: 0.4, color: '#ff3a4a', r: B.r }); G.shake = Math.max(G.shake || 0, 0.3); SFX.play('boom', 0.9);
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= B.r) applyHit(p, e, B.mult, { fx: true });
  }
  if (hasFx(p, 'cVest') && F.dmg > 0) {                                      // 찢어진 신복: 준 피해의 20%
    const amt = F.dmg * CULT.vestment.pct * fxLv(p, 'cVest');
    addEffect({ type: 'ring', x, y, max: 0.5, color: '#ff7a7a', r: CULT.vestment.r });
    for (const e of G.enemies) if (!e.dead && dist(e, p) <= CULT.vestment.r) applyHit(p, e, 0, { fx: true, flat: amt });
  }
  const S = p.cultSave || {};
  p.kind = S.kind || p.kind; p.range = S.range || p.range; if (S.skills) p.skills = S.skills; p.drawH = S.drawH;
  p.cultForm = null; p.cultSave = null; p.anim = null; p.atkAnimT = 0;
  for (const m of F.absorbed) {                                              // 토해 냄: HP 가득, 바로 전투
    const a = Math.random() * Math.PI * 2;
    m.absorbed = false; m.dead = false; m.hp = m.maxHp; m.x = clamp(x + Math.cos(a) * 1.2, 0.5, CFG.MAP_W - 0.5); m.y = clamp(y + Math.sin(a) * 1.2, 0.5, CFG.MAP_H - 0.5);
    m.windupT = 0; m.tgt = null; m.atkCd = 0.3;
    if (hasFx(p, 'cVest')) m.vestUntil = T + CULT.vestment.buffDur;
    p.minions = (p.minions || []).concat(m);
    spawnParticles(m.x, m.y, { n: 10, color: ['#ff3a4a', '#8a0e18'], speed: 1.8, up: 2.5 });
  }
  for (const m of F.clones) if (m.cloneSave) { m.kind = m.cloneSave.kind; m.drawScale = m.cloneSave.drawScale; m.cloneSave = null; }
  p.ritG = p.ritStart || 0; p.ritStart = 0;
  addText(p, '변신 풀림', '#ffb0b8', false, -60);
  if (cultPT(p, 'avatar', 4) && !F.chained) cultTransform(p, true);           // 화신 8: 게이지 없이 한 번 더 (지속 절반)
}
// 피해 배율 · 받는 피해 · 공격 속도 (accessory.js)
function cultDmgMul(p) {
  const F = p.cultForm; if (!F) return 1;
  return 1 + F.absorbed.length * CULT.absorb.dmg + (F.horror ? CULT.summon.cult_horror_altar.absorbDmg : 0) + (cultPT(p, 'avatar', 2) ? CULT.path.avatar.dmg4 : 0);
}
function cultTakenMul(p) {
  const F = p.cultForm; if (!F) return 1;
  return (cultPT(p, 'avatar', 3) ? 1 - CULT.path.avatar.cut6 : 1) * (F.statue ? 1 - CULT.summon.cult_statue_fragment.absorbCut : 1);
}
function cultAtkSpdMul(p) {
  const F = p.cultForm; if (!F) return 1;
  return (CULT.skill[F.lv].basic.spd || 1) * (1 + CULT.fang * fxLv(p, 'cFang'));
}

// ---------------- 형태 평타 · 기술 ----------------
function cultArcHit(p, t, R, arc, mult, opt) {                              // 앞 arc° 반지름 R
  const a0 = Math.atan2(t.y - p.y, t.x - p.x), half = arc / 2 * Math.PI / 180, hit = [];
  for (const e of G.enemies) {
    if (e.dead || dist(e, p) > R + 0.3) continue;
    const da = Math.abs(((Math.atan2(e.y - p.y, e.x - p.x) - a0) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    if (e === t || da <= half) { applyHit(p, e, mult, opt); hit.push(e); }
  }
  return hit;
}
function cultClaw(p, e) {                                                    // 짐승의 발톱: 변신 평타 출혈
  if (!hasFx(p, 'cClaw') || e.dead) return;
  cultBleed(e, p, CULT.claw.mult * fxLv(p, 'cClaw'), CULT.claw.dur, CULT.claw.max);
}
function cultBleed(e, p, mult, dur, max) {
  const b = e.cbleed && e.cbleed.until > G.time ? e.cbleed : (e.cbleed = { n: 0, tick: 0.5 });
  b.n = Math.min(max, b.n + 1); b.until = G.time + dur; b.mult = mult; b.src = p;
  if (b.n === 1) addText(e, '출혈', '#a01a22', false, -40);
}
function cultFormBasic(p, t) {
  const F = p.cultForm, B = CULT.skill[F.lv].basic, opt = { basic: true, form: true };
  if (F.lv === 6) cultFormAnim(p, 'sweep', 0.5); else if (F.lv === 8) cultFormAnim(p, 'swing', 0.45);   // 시트에 attack이 없는 형태
  if (F.lv === 2 || F.lv === 8) {
    applyHit(p, t, B.mult, opt); cultClaw(p, t);
    addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.18, color: F.lv === 8 ? '#d8c8ff' : '#ff8a8a', r: 0.6 });
  } else {
    const hit = cultArcHit(p, t, B.range, B.arc, B.mult, opt);
    for (const e of hit) cultClaw(p, e);
    addEffect({ type: 'arc', x: p.x, y: p.y, max: 0.22, color: F.lv === 4 ? 'rgba(255,140,60,0.85)' : 'rgba(220,40,60,0.85)', r: B.range, ang: Math.atan2(((t.x - p.x) + (t.y - p.y)) / 2, (t.x - p.x) - (t.y - p.y)) });
  }
  SFX.play('swing', 0.8);
}
function cultFormAnim(p, key, dur) { if (SPRITE_ANIMS[p.kind] && SPRITE_ANIMS[p.kind][key]) p.anim = { key, t0: G.time, dur }; }
// tryCastSkill에서 부름 (castId·accOnSkill 등은 이미 처리됨). M = 스킬 배율(피의 서약 등 포함)
function cultFormCast(p, sk, t, M, aim, slot) {
  const F = p.cultForm, lv = F.lv, S = CULT.skill[lv][sk.slot], opt = { form: true }, T = G.time;
  p.skillLockT = Math.max(p.skillLockT, 0.3);
  if (lv === 2 && sk.slot === 'q') {                                         // 3연속 할퀴기
    cultFormAnim(p, 'attack', 0.5);
    for (let i = 0; i < S.n; i++) G.delayed.push({ t: 0.12 * i, fn: () => { if (p.dead || t.dead) return; applyHit(p, t, S.mult * M, opt); cultClaw(p, t); addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.15, color: '#ff8a8a', r: 0.6 }); SFX.play('swing', 0.6); } });
  } else if (lv === 2) {                                                     // 돌진 할퀴기
    const sx = p.x, sy = p.y; p.x = t.x - aim.x * 0.7; p.y = t.y - aim.y * 0.7; clampToMap(p);
    for (let q = 0; q < 4; q++) addEffect({ type: 'ghost', x: sx + (p.x - sx) * q / 4, y: sy + (p.y - sy) * q / 4, max: 0.25, color: '#ff4a5a', r: p.drawH || 90 });
    applyHit(p, t, S.mult * M, opt); cultClaw(p, t); hitStop(0.04);
  } else if (lv === 4 && sk.slot === 'q') {                                  // 불꽃 베기 (앞 120°)
    cultFormAnim(p, 'attack', 0.6);
    G.delayed.push({ t: 0.2, fn: () => {
      if (p.dead) return;
      cultArcHit(p, t, S.range, S.arc, S.mult * M, opt);
      addEffect({ type: 'arc', x: p.x, y: p.y, max: 0.3, color: 'rgba(255,120,40,0.9)', r: S.range, ang: Math.atan2((aim.x + aim.y) / 2, aim.x - aim.y) });
      spawnParticles(p.x + aim.x * 1.5, p.y + aim.y * 1.5, { n: 18, color: ['#ff8a3d', '#ffd08a', '#ff4a1a'], speed: 2.5, up: 2, life: 0.5 });
      SFX.play('fire', 0.9); G.shake = Math.max(G.shake || 0, 0.15);
    } });
  } else if (lv === 4) {                                                     // 사슬 채찍: 직선 7칸, 맞은 적을 내 앞으로
    cultFormAnim(p, 'attack', 0.6);
    const ex = p.x + aim.x * S.range, ey = p.y + aim.y * S.range;
    addEffect({ type: 'bolt', x: p.x, y: p.y, x2: ex, y2: ey, max: 0.3, color: '#ff8a3d', r: 0, w: 1.4 });
    for (const e of G.enemies) {
      if (e.dead) continue;
      const rx = e.x - p.x, ry = e.y - p.y, al = rx * aim.x + ry * aim.y;
      if (al < 0 || al > S.range || Math.abs(rx * aim.y - ry * aim.x) > S.w + 0.3) continue;
      applyHit(p, e, S.mult * M, opt);
      if (!e.dead && !e.data.boss && !e.data.totem) { e.x = p.x + aim.x * 1.1; e.y = p.y + aim.y * 1.1; clampToMap(e); e.windupT = 0; }
    }
    SFX.play('scrape', 0.9);
  } else if (lv === 6 && sk.slot === 'q') {                                  // 낫 휘두르기 (앞 160°, 피해의 10% 흡혈)
    cultFormAnim(p, 'sweep', 0.8);
    G.delayed.push({ t: 0.3, fn: () => {
      if (p.dead) return;
      const before = G.enemies.reduce((s, e) => s + (e.dead ? 0 : e.hp), 0);
      cultArcHit(p, t, S.range, S.arc, S.mult * M, opt);
      const dealt = Math.max(0, before - G.enemies.reduce((s, e) => s + (e.dead ? 0 : e.hp), 0));
      if (dealt > 0) { const h = dealt * S.ls; p.hp = Math.min(p.maxHp, p.hp + h); vampStore(p, h); }
      addEffect({ type: 'arc', x: p.x, y: p.y, max: 0.32, color: 'rgba(200,20,40,0.9)', r: S.range, ang: Math.atan2((aim.x + aim.y) / 2, aim.x - aim.y) });
      SFX.play('swing', 1); G.shake = Math.max(G.shake || 0, 0.15);
    } });
  } else if (lv === 6) {                                                     // 피의 웅덩이: 적 쪽 원 3개 → 가시, 웅덩이 3초
    cultFormAnim(p, 'slam', 0.9);
    const pts = [{ x: t.x, y: t.y }];
    for (let i = 1; i < S.n; i++) { const a = Math.random() * Math.PI * 2; pts.push({ x: clamp(t.x + Math.cos(a) * 1.4, 0.5, CFG.MAP_W - 0.5), y: clamp(t.y + Math.sin(a) * 1.4, 0.5, CFG.MAP_H - 0.5) }); }
    G.cultFx = (G.cultFx || []).concat(pts.map(q => ({ pool: true, x: q.x, y: q.y, r: S.r, t0: T, warn: 0.6, dur: 0.6 + S.pool, next: T + 0.6 + 0.5, mult: S.poolMult * M })));
    G.delayed.push({ t: 0.6, fn: () => {
      if (p.dead) return;
      SFX.play('squish', 1); G.shake = Math.max(G.shake || 0, 0.15);
      for (const q of pts) { spawnParticles(q.x, q.y, { n: 12, color: ['#b01e2e', '#ff5a6a', '#3a0408'], speed: 2, up: 3.5, size: 3 }); for (const e of G.enemies) if (!e.dead && dist(e, q) <= S.r) applyHit(p, e, S.mult * M, opt); }
    } });
  } else if (lv === 8 && sk.slot === 'q') {                                  // 사슬 주술: 적 자리 원 → 0.6초 뒤 사슬 + 묶음
    cultFormAnim(p, 'chain', 0.8);
    const n = F.strong ? S.n2 : S.n, list = G.enemies.filter(e => !e.dead && dist(e, p) <= S.range + 2).sort((a, b) => dist(a, t) - dist(b, t)).slice(0, n);
    const pts = list.map(e => ({ x: e.x, y: e.y }));
    while (pts.length < n) { const a = Math.random() * Math.PI * 2; pts.push({ x: clamp(t.x + Math.cos(a) * 1.5, 0.5, CFG.MAP_W - 0.5), y: clamp(t.y + Math.sin(a) * 1.5, 0.5, CFG.MAP_H - 0.5) }); }
    G.cultFx = (G.cultFx || []).concat(pts.map(q => ({ chainWarn: true, x: q.x, y: q.y, r: S.r, t0: T, dur: S.delay + 0.3 })));
    G.delayed.push({ t: S.delay, fn: () => {
      if (p.dead) return;
      SFX.play('scrape', 1);
      for (const q of pts) for (const e of G.enemies) if (!e.dead && dist(e, q) <= S.r) {
        applyHit(p, e, S.mult * M, opt);
        if (!e.dead) e.rootT = Math.max(e.rootT || 0, S.bind * (e.data.boss ? 0.5 : 1));
        addEffect({ type: 'bolt', x: q.x, y: q.y - 0.01, x2: e.x, y2: e.y, max: 0.4, color: '#c8b8ff', r: 0 });
      }
    } });
  } else if (lv === 8) {                                                     // 달빛 낙인: 2초 뒤 폭발
    cultFormAnim(p, 'cast', 0.6);
    const list = [t].concat(G.enemies.filter(e => !e.dead && e !== t && dist(e, p) <= S.range).sort((a, b) => dist(a, p) - dist(b, p))).slice(0, F.strong ? S.n2 : S.n);
    for (const e of list) {
      addText(e, '낙인', '#d8c8ff', false, -46);
      G.cultFx = (G.cultFx || []).concat({ brand: true, tgt: e, x: e.x, y: e.y, r: S.r, t0: T, dur: S.delay + 0.3 });
      G.delayed.push({ t: S.delay, fn: () => {
        if (p.dead) return;
        const x = e.dead ? e.x : e.x, y = e.y;
        addEffect({ type: 'explosion', x, y, max: 0.4, color: '#d8c8ff', r: S.r }); SFX.play('boom', 0.8);
        for (const o of G.enemies) if (!o.dead && dist(o, { x, y }) <= S.r) applyHit(p, o, S.mult * M, opt);
      } });
    }
  }
}
// 교주 회피: 달그림자 이동 (짧은 순간이동). player.js doDodge 맨 앞
function cultBlink(p, dx, dy) {
  const F = p.cultForm; if (!F || F.lv !== 8) return false;
  if (p.dodgeCd > 0 || p.stunT > 0 || p.skillLockT > 0) return true;
  const d = norm(dx, dy); if (!d.l) return true;
  addEffect({ type: 'puff', x: p.x, y: p.y, max: 0.35, color: '#8a7ab8', r: 0.8 });
  p.x += d.x * CULT.skill[8].blink; p.y += d.y * CULT.skill[8].blink; clampToMap(p); resolveObstacles(p);
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: '#c8b8ff', r: 0.9 });
  p.invulnT = Math.max(p.invulnT, 0.3); p.dodgeCd = dodgeStat(p, 'cd');
  SFX.play('swing', 0.6);
  return true;
}

// ---------------- 소환 ----------------
function cultSumAccs(p) { return [...new Set(p.accs || [])].filter(id => CULT.summon[id]); }
function cultLive(p) { return (p.minions || []).filter(m => !m.dead && m.mtype === 'cult' && m.slot && !m.merged); }   // 자리가 있는 소환물 (고치·부화체 제외)
function cultMerged(p) { return (p.minions || []).find(m => !m.dead && m.mtype === 'cult' && m.mergeBeast) || null; }
// 소환물 최대 HP 대가: 살아 있는 소환물 하나당 4% (흡수 중 제외, 엉긴 짐승은 1마리분)
function cultHpCost(p) { return p.accs ? (cultLive(p).length + (cultMerged(p) ? 1 : 0)) * CULT.hpPerMinion : 0; }
// 원하는 자리 목록: 장신구마다 n마리 + 세트 보너스 (교단의 주인 +1·+2, 의식의 중심 6단계 +1)
function cultWanted(p) {
  const ids = cultSumAccs(p), out = [];
  for (const id of ids) for (let i = 0; i < CULT.summon[id].n; i++) out.push(id);
  let bonus = (cultPT(p, 'lord', 1) ? CULT.path.lord.max2 : 0) + (cultPT(p, 'lord', 4) ? CULT.path.lord.max8 : 0) + (cultPT(p, 'ritual', 3) ? CULT.path.ritual.max6 : 0);
  for (let i = 0; bonus > 0 && ids.length; i++, bonus--) out.push(ids[i % ids.length]);
  return out;
}
function cultSpawn(p, slot, at) {
  const C = CULT.summon[slot.id], a = Math.random() * Math.PI * 2;
  const m = makeMinion(p, C.kind, { hp: 1, atk: 1, def: 0 }, 'cult');
  m.mtype = 'cult'; m.cult = { id: slot.id, hp: C.hp, atk: C.atk }; m.slot = slot; m.drawScale = 0.7; m.baseSpd = m.spd; m.def = Math.round(p.def * 0.5);
  m.x = at ? at.x : p.x + Math.cos(a) * 1.3; m.y = at ? at.y : p.y + Math.sin(a) * 1.3; clampToMap(m);
  cultMinionStats(p, m); m.hp = m.maxHp;
  slot.m = m;
  p.minions = (p.minions || []).filter(o => !o.dead).concat(m);
  addEffect({ type: 'raise', x: m.x, y: m.y, max: 0.6 });
  spawnParticles(m.x, m.y, { n: 10, color: ['#b01e2e', '#ff5a6a', '#2a0408'], speed: 1.6, up: 2.5 });
  return m;
}
// 능력치 (ice.js minionStats에서 부름): 플레이어 최대 HP·ATK × 비율 × 장신구 레벨 × 길·버프
function cultMinionStats(p, m) {
  const c = m.cult; if (!c) return;
  const acc = ACC_BY_ID[c.id], lv = acc && acc.fx ? (fxLv(p, acc.fx) || 1) : 1, T = G.time;
  const up = cultPT(p, 'lord', 2) ? 1 + CULT.path.lord.stat4 : 1;
  const raw = p.maxHp + (p.hpCut || 0);
  const maxHp = Math.max(1, Math.round((m.mergeHp || raw * c.hp * lv) * up));
  if (m.maxHp && m.maxHp !== maxHp) m.hp = m.hp / m.maxHp * maxHp;
  m.maxHp = maxHp;
  let atk = (m.mergeAtk || p.atk * c.atk * lv) * up;
  const fr = m.frenzyUntil > T || p.bellUntil > T;
  if (fr) atk *= 1 + CULT.bell.buff;                                         // 광폭 (종 · 의식의 중심 4)
  if (m.vestUntil > T) atk *= 1 + CULT.vestment.buff * fxLv(p, 'cVest');      // 찢어진 신복: 토해 낸 뒤 3초
  const eye = (p.minions || []).find(o => !o.dead && o !== m && o.cult && o.cult.id === 'cult_eye_priest_eye' && dist(o, m) <= CULT.summon.cult_eye_priest_eye.auraR);
  if (eye) atk *= 1 + CULT.summon.cult_eye_priest_eye.aura;
  if (m.cloneSave && p.cultForm) atk *= 1 + p.cultForm.clones.length * CULT.absorb.dmg;   // 분신: 흡수 보너스를 나눠 받음
  m.atk = atk;
  m.spd = (m.baseSpd || 2) * (fr ? 1 + CULT.bell.buff : 1);
  m.atkSpd = (ENEMIES[m.kind] && ENEMIES[m.kind].atkSpd || 0.5) * (p.cultForm && cultPath(p) === 'lord' ? 1 + CULT.fang * fxLv(p, 'cFang') : 1);   // 교단의 주인: 송곳니 목걸이가 소환물에도
}
// 소환물 행동 앞 (ice.js updateMinions): true면 기본 행동 건너뜀
function cultMinionPre(p, m, dt) {
  const T = G.time;
  if (m.lifeT !== undefined) { m.lifeT -= dt; if (m.lifeT <= 0) { m.dead = true; addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#b01e2e', r: 0.8 }); return true; } }
  if (m.cocoon) {                                                            // 고치: 제자리, 8초 뒤 부화
    m.hatchT -= dt;
    if (m.hatchT <= 0) {
      m.dead = true;
      addEffect({ type: 'sheet', x: m.x, y: m.y, max: 1.2, kind: 'wolf_cocoon', anim: 'hatch', face: 1, sc: 0.7 });
      const C = CULT.cocoon, h = makeMinion(p, 'wolf_horror', { hp: 1, atk: 1, def: 0 }, 'cult');
      h.mtype = 'cult'; h.cult = { id: 'cult_cocoon_seed', hp: C.hp, atk: C.atk }; h.drawScale = 0.7; h.baseSpd = h.spd; h.lifeT = C.life; h.x = m.x; h.y = m.y; h.def = Math.round(p.def * 0.5);
      cultMinionStats(p, h); h.hp = h.maxHp;
      p.minions.push(h); SFX.play('squish', 0.8);
    }
    return true;
  }
  if (m.mergeBeast) {                                                        // 엉긴 짐승: 5초마다 돌진
    m.chargeT = (m.chargeT === undefined ? 3 : m.chargeT) - dt;
    if (m.chargeT <= 0 && m.tgt && !m.tgt.dead && dist(m, m.tgt) < 6) {
      m.chargeT = 5;
      const d = norm(m.tgt.x - m.x, m.tgt.y - m.y), L = Math.min(5, dist(m, m.tgt) + 1), sx = m.x, sy = m.y;
      m.x += d.x * L; m.y += d.y * L; clampToMap(m);
      for (let q = 0; q < 4; q++) addEffect({ type: 'ghost', x: sx + (m.x - sx) * q / 4, y: sy + (m.y - sy) * q / 4, max: 0.25, color: '#b01e2e', r: 80 });
      for (const e of G.enemies) if (!e.dead && segDist({ x1: sx, y1: sy, x2: m.x, y2: m.y }, e) <= 0.9) applyHit(m, e, 1.5, {});
      G.shake = Math.max(G.shake || 0, 0.12); SFX.play('stomp', 0.8);
    }
    return false;
  }
  const id = m.cult && m.cult.id, C = CULT.summon[id];
  if (!C) return false;
  if (id === 'cult_splitjaw_leash' && p.sjPounceAt && T - p.sjPounceAt < 0.5 && m.sjDone !== p.sjPounceAt && m.tgt && !m.tgt.dead) {   // 둘이 동시에 덮침
    m.sjDone = p.sjPounceAt; const t = m.tgt;
    m.anim = { key: 'pounce', t0: T, dur: 0.9 };
    G.delayed.push({ t: 0.4, fn: () => { if (m.dead || t.dead) return; const d = norm(t.x - m.x, t.y - m.y); m.x = t.x - d.x * 0.6; m.y = t.y - d.y * 0.6; clampToMap(m); applyHit(m, t, C.pounceMult, {}); cultMinionOnHit(p, m, t); spawnParticles(t.x, t.y, { n: 8, color: ['#b01e2e', '#ff8a8a'], speed: 2, up: 1.5 }); } });
  }
  if (id === 'cult_chain_hook') {                                            // 7초마다 멀리 있는 적을 끌어와 묶음
    m.hookT = (m.hookT === undefined ? 3 : m.hookT) - dt;
    if (m.hookT <= 0) {
      const far = G.enemies.filter(e => !e.dead && !e.data.totem && dist(e, m) <= C.range).sort((a, b) => dist(b, m) - dist(a, m))[0];
      if (far) {
        m.hookT = C.pull; m.anim = { key: 'pull', t0: T, dur: 1.0 };
        addEffect({ type: 'bolt', x: m.x, y: m.y, x2: far.x, y2: far.y, max: 0.4, color: '#8a5a4a', r: 0, w: 1.2 }); SFX.play('scrape', 0.7);
        if (far.data.boss) far.rootT = Math.max(far.rootT || 0, C.bossBind);
        else { const d = norm(far.x - m.x, far.y - m.y); far.x = m.x + d.x * 0.9; far.y = m.y + d.y * 0.9; clampToMap(far); far.rootT = Math.max(far.rootT || 0, C.bind); far.windupT = 0; }
        addText(far, '끌려옴', '#d08a7a', false, -40);
      } else m.hookT = 1;
    }
  }
  if (id === 'cult_eye_priest_eye') {                                        // 3초마다 가장 다친 소환물 회복
    m.healT = (m.healT === undefined ? C.every : m.healT) - dt;
    if (m.healT <= 0) {
      m.healT = C.every;
      const w = (p.minions || []).filter(o => !o.dead && o.mtype === 'cult' && o.hp < o.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (w) { w.hp = Math.min(w.maxHp, w.hp + w.maxHp * C.heal); m.anim = { key: 'buff', t0: T, dur: 1.0 }; spawnParticles(w.x, w.y, { n: 6, color: ['#ff8a9a', '#ffffff'], speed: 0.6, up: 2, life: 0.6 }); addEffect({ type: 'bolt', x: m.x, y: m.y, x2: w.x, y2: w.y, max: 0.3, color: '#ff8a9a', r: 0 }); }
    }
  }
  if (id === 'cult_horror_altar' && m.tgt && !m.tgt.dead && dist(m, m.tgt) <= 2.5) {   // 촉수 묶기
    m.bindT = (m.bindT === undefined ? 2 : m.bindT) - dt;
    if (m.bindT <= 0) { m.bindT = C.every; const t = m.tgt; m.anim = { key: 'bind', t0: T, dur: 0.8 }; G.delayed.push({ t: 0.35, fn: () => { if (m.dead || t.dead) return; applyHit(m, t, 1.0, {}); if (!t.dead) t.rootT = Math.max(t.rootT || 0, C.bind * (t.data.boss ? 0.5 : 1)); addEffect({ type: 'bolt', x: m.x, y: m.y, x2: t.x, y2: t.y, max: 0.3, color: '#d05a8a', r: 0 }); } }); }
  }
  return false;
}
// 소환물 공격 (ice.js minionRelease 맨 앞): 근접 한 방 (쌍두 변이체 3연타), 판정은 적에게만
function cultMinionRelease(p, m) {
  const t = m.tgt;
  startAttackAnim(m); m.swingT = 0.18;
  if (!t || t.dead || dist(m, t) > m.range + 0.8) return true;
  if (m.cult && m.cult.id === 'cult_twinhead_chain') {
    for (let i = 0; i < 3; i++) G.delayed.push({ t: 0.18 * i, fn: () => {
      if (m.dead || t.dead) return;
      applyHit(m, t, 0.55, i === 2 ? { knockback: 0.6 } : {}); cultMinionOnHit(p, m, t);
      addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.15, color: '#ff8a8a', r: 0.6 });
    } });
    return true;
  }
  addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.18, color: '#ff8a8a', r: 0.55 });
  applyHit(m, t, 1, {}); cultMinionOnHit(p, m, t);
  return true;
}
function cultMinionOnHit(p, m, t) {
  if (t.dead) return;
  if (cultPT(p, 'lord', 4)) { const B = CULT.path.lord.bleed8; cultBleed(t, p, B.mult, B.dur, B.max); }   // 교단의 주인 8: 출혈
  if (p.cultForm && cultPath(p) === 'lord' && hasFx(p, 'cClaw')) cultClaw(p, t);                          // 변신 장신구 효과가 소환물에도
}
// 소환물 죽음 (ice.js minionDied)
function cultMinionDied(p, m) {
  if (cultPT(p, 'lord', 3)) {                                                // 교단의 주인 6: 피의 폭발
    const B = CULT.path.lord.deathBlast6;
    addEffect({ type: 'explosion', x: m.x, y: m.y, max: 0.35, color: '#b01e2e', r: B.r }); SFX.play('squish', 0.8);
    for (const e of G.enemies) if (!e.dead && dist(e, m) <= B.r) applyHit(p, e, B.mult, { fx: true });
  }
  if (m.slot) {
    if (p.bellUntil > G.time) { m.slot.cd = 0; m.slot.at = { x: m.x, y: m.y }; }   // 종: 즉시 다시 일어남
    else m.slot.cd = CULT.summon[m.slot.id].cd;
  }
}
// 석상 도발 (ice.js enemyFoe): 주변 3칸 적이 석상을 먼저 노림
function cultTaunt(e) {
  const p = G.player; if (!p || !p.minions) return null;
  return p.minions.find(m => !m.dead && m.cult && m.cult.id === 'cult_statue_fragment' && dist(m, e) <= CULT.summon.cult_statue_fragment.taunt) || null;
}
// 엉긴 살점의 왕관: 엉기기 / 흩어지기
function cultMerge(p) {
  const list = cultLive(p); if (list.length < CULT.crown.need) return;
  const hpSum = list.reduce((s, m) => s + m.hp, 0), maxSum = list.reduce((s, m) => s + m.maxHp, 0), atkSum = list.reduce((s, m) => s + m.atk, 0);
  const cx = list.reduce((s, m) => s + m.x, 0) / list.length, cy = list.reduce((s, m) => s + m.y, 0) / list.length;
  for (const m of list) { m.merged = true; m.mergeRatio = m.hp / m.maxHp; spawnParticles(m.x, m.y, { n: 8, color: ['#b01e2e', '#5a1418'], speed: 0.8, up: 2, toward: { x: cx, y: cy } }); }
  p.cultMergedList = list;
  p.minions = p.minions.filter(m => !m.merged);
  const b = makeMinion(p, 'wolf_tangled_boss', { hp: 1, atk: 1, def: 0 }, 'cult');
  b.mtype = 'cult'; b.cult = { id: 'cult_flesh_crown', hp: 0, atk: 0 }; b.mergeBeast = true; b.mergeHp = maxSum; b.mergeAtk = atkSum * 0.6; b.drawScale = CULT.crown.scale; b.baseSpd = 2.4; b.lifeT = undefined;
  b.x = cx; b.y = cy; b.def = Math.round(p.def * 0.5); b.range = 1.6; b.atkSpd = 0.7;
  cultMinionStats(p, b); b.hp = Math.max(1, b.maxHp * hpSum / Math.max(1, maxSum));
  b.mergeUntil = G.time + CULT.crown.dur;
  p.minions.push(b);
  addText(b, '엉겨 붙음!', '#ff5a5a', true, -60); SFX.play('squish', 1); SFX.play('growl', 0.8);
}
function cultSplit(p) {
  const b = cultMerged(p), list = p.cultMergedList || [];
  const r = b ? clamp(b.hp / b.maxHp, 0.05, 1) : 1;
  if (b) { b.dead = true; addEffect({ type: 'explosion', x: b.x, y: b.y, max: 0.35, color: '#b01e2e', r: 1.2 }); }
  for (const m of list) {
    const a = Math.random() * Math.PI * 2;
    m.merged = false; m.dead = false; m.hp = Math.max(1, m.maxHp * r);
    m.x = clamp((b ? b.x : p.x) + Math.cos(a) * 0.9, 0.5, CFG.MAP_W - 0.5); m.y = clamp((b ? b.y : p.y) + Math.sin(a) * 0.9, 0.5, CFG.MAP_H - 0.5);
    p.minions.push(m);
  }
  p.cultMergedList = null;
}
// 출혈 (짐승의 발톱 · 교단의 주인 8): 0.5초마다 ATK × 배율 × 중첩
function updateCultBleed(dt) {
  for (const e of G.enemies) {
    const b = e.cbleed; if (e.dead || !b || !(b.until > G.time)) continue;
    b.tick -= dt;
    if (b.tick <= 0) { b.tick = 0.5; applyHit(b.src || G.player, e, b.mult * b.n, { fx: true, bleed: true, noCrit: true }); if (!e.dead) spawnParticles(e.x, e.y, { n: 1 + b.n, color: ['#8a0e18', '#b01a24'], speed: 0.3, up: 0.2, z: 0.9, size: 3, life: 0.5, grav: 14 }); }
  }
}

// ---------------- 매 프레임 (accessory.js updateAccessory) ----------------
function updateCult(p, dt) {
  updateCultBleed(dt);
  if (G.cultFx) G.cultFx = G.cultFx.filter(f => G.time - f.t0 < f.dur);
  for (const f of G.cultFx || []) if (f.pool && G.time >= f.next && G.time < f.t0 + f.dur) {   // 피의 웅덩이: 0.5초마다
    f.next += 0.5;
    for (const e of G.enemies) if (!e.dead && dist(e, f) <= f.r) applyHit(p, e, f.mult, { fx: true, noCrit: true });
  }
  const T = G.time, F = p.cultForm;
  if (F) {
    F.t -= dt;
    if (p.cultSave && p.cultSave.skills) for (const st of p.cultSave.skills) if (st.cd > 0) st.cd -= dt;   // 원래 기술 쿨도 돎
    if (hasFx(p, 'cTooth')) for (const st of p.skills) if (st.cd > 0) st.cd -= dt * (CULT.tooth - 1);   // 늑대신의 이빨: 형태 기술 쿨 2배
    if (F.delayAbsorb && T >= F.delayAbsorb) { F.delayAbsorb = 0; for (const m of cultLive(p)) cultAbsorbOne(p, F, m); F.t += F.absorbed.length * CULT.absorb.sec; }   // 의식의 중심 4: 광폭 6초 뒤 흡수
    if (Math.random() < dt * 8) spawnParticles(p.x + rand(-0.4, 0.4), p.y + rand(-0.4, 0.4), { n: 1, color: ['#ff3a4a', '#5a0a12'], speed: 0.4, up: 2, grav: 0, life: 0.5, z: 0.6, size: 3 });
    if (F.t <= 0 || p.dead) cultEnd(p);
  }
  if (!p.accs || p.dead) return;
  const fighting = G.enemies.some(e => !e.dead && !e.data.totem);
  // 길이 바뀌면 알림
  const path = cultPath(p), any = cultCount(p, 'trans') + cultCount(p, 'summon');
  if (any && p.cultPathWas && p.cultPathWas !== path) addText(p, CULT_PATH_NAME[path], '#ff8a8a', true, -70);
  p.cultPathWas = any ? path : null;
  // 소환 자리 맞추기
  const want = cultWanted(p), key = want.join(',');
  if (key !== p.cultKey) {
    p.cultKey = key;
    const old = p.cultSlots || [], slots = [];
    for (const id of want) {
      const i = old.findIndex(s => s.id === id);
      if (i >= 0) slots.push(old.splice(i, 1)[0]); else slots.push({ id, m: null, cd: 0.5 });
    }
    for (const s of old) if (s.m && !s.m.dead) { s.m.dead = true; addEffect({ type: 'puff', x: s.m.x, y: s.m.y, max: 0.5, color: '#b01e2e', r: 0.8 }); }
    p.cultSlots = slots;
  }
  for (const s of p.cultSlots || []) {
    if (s.m && (!s.m.dead || s.m.absorbed || s.m.merged)) continue;
    if (s.m && s.m.dead && !s.dn) { s.dn = true; }
    s.cd -= dt;
    if (s.cd <= 0 && (fighting || s.at)) { s.dn = false; const at = s.at; s.at = null; cultSpawn(p, s, at); }
  }
  if (!fighting) return;
  if (hasFx(p, 'sSplit')) {                                                  // 갈라진 늑대: 6초마다 둘이 동시에
    if (!p.sjNext) p.sjNext = T + CULT.summon.cult_splitjaw_leash.pounce;
    if (T >= p.sjNext) { p.sjPounceAt = T; p.sjNext = T + CULT.summon.cult_splitjaw_leash.pounce; }
  }
  if (hasFx(p, 'sCocoon')) {                                                 // 살점 고치 씨앗
    p.cocoonT = (p.cocoonT === undefined ? 5 : p.cocoonT) - dt;
    if (p.cocoonT <= 0) {
      p.cocoonT = CULT.cocoon.every;
      const e = G.enemies.filter(o => !o.dead && !o.data.totem).sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (e) {
        const a = Math.random() * Math.PI * 2, c = makeMinion(p, 'wolf_cocoon', { hp: 1, atk: 0, def: 0 }, 'cult');
        c.mtype = 'cult'; c.cocoon = true; c.hatchT = CULT.cocoon.hatch; c.drawScale = 0.7; c.cult = { id: 'cult_cocoon_seed', hp: 0.2, atk: 0 };
        c.x = clamp(e.x + Math.cos(a) * 1.2, 0.5, CFG.MAP_W - 0.5); c.y = clamp(e.y + Math.sin(a) * 1.2, 0.5, CFG.MAP_H - 0.5);
        cultMinionStats(p, c); c.hp = c.maxHp; c.atk = 0;
        p.minions.push(c); addEffect({ type: 'raise', x: c.x, y: c.y, max: 0.6 }); SFX.play('squish', 0.6);
      }
    }
  }
  if (hasFx(p, 'sBell')) {                                                   // 교단의 종: 20초마다 광폭 6초
    p.bellT = (p.bellT === undefined ? 8 : p.bellT) - dt;
    if (p.bellT <= 0) { p.bellT = CULT.bell.every; p.bellUntil = T + CULT.bell.dur; SFX.play('bell', 1); addText(p, '교단의 종!', '#ff8a8a', true, -64); addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.6, color: '#ff8a8a', r: 3 }); }
  }
  if (hasFx(p, 'sCrown')) {                                                  // 엉긴 살점의 왕관
    const b = cultMerged(p);
    if (b) { if (T >= b.mergeUntil || b.dead) cultSplit(p); }
    else if (!p.cultForm) {
      p.crownT = (p.crownT === undefined ? 10 : p.crownT) - dt;
      if (p.crownT <= 0 && cultLive(p).length >= CULT.crown.need) { p.crownT = CULT.crown.every; cultMerge(p); }
    }
  }
}
// 층 이동 (main.js 층 시작): 변신 풀고 엉긴 짐승 흩어짐
function cultFloorReset(p) {
  if (!p) return;
  if (p.cultForm) { const F = p.cultForm; F.chained = true; cultEnd(p); }
  if (cultMerged(p)) cultSplit(p);
  p.minions = (p.minions || []).filter(m => !(m.mtype === 'cult' && (m.cocoon || m.lifeT !== undefined)));
  G.cultFx = [];
}

// ---------------- 그리기 ----------------
function drawCultGround(ctx) {
  const T = G.time;
  for (const f of G.cultFx || []) {
    const k = (T - f.t0) / f.dur;
    if (f.pool) { const on = T >= f.t0 + f.warn; isoEllipse(ctx, f.x, f.y, f.r, on ? `rgba(140,10,24,${0.5 * (1 - Math.max(0, k - 0.8) * 5)})` : `rgba(200,30,50,${0.15 + 0.3 * (T - f.t0) / f.warn})`, on ? 'rgba(255,80,90,0.6)' : '#ff5a6a', 2); }
    if (f.chainWarn) isoEllipse(ctx, f.x, f.y, f.r, `rgba(180,160,255,${0.15 + 0.3 * k})`, '#c8b8ff', 2);
    if (f.brand && f.tgt && !f.tgt.dead) { f.x = f.tgt.x; f.y = f.tgt.y; isoEllipse(ctx, f.x, f.y, f.r * k, null, `rgba(216,200,255,${0.4 + 0.4 * Math.sin(T * 12)})`, 2); }
  }
}
// HUD: 의식 게이지 (변신 장신구가 있을 때)
function cultHudBar(p) {
  if (!p || !p.accs || !cultCanTrans(p)) return null;
  if (p.cultForm) return { k: Math.max(0, p.cultForm.t / p.cultForm.max), txt: `변신 ${Math.ceil(p.cultForm.t)}초`, on: true };
  return { k: (p.ritG || 0) / CULT.gauge, txt: `의식 ${Math.floor(p.ritG || 0)}/${CULT.gauge}`, on: false };
}
function cultPathLine(p) {
  const t = cultCount(p, 'trans'), s = cultCount(p, 'summon');
  return t + s ? `🐺 ${CULT_PATH_NAME[cultPath(p)]} (변신 ${t} · 소환 ${s})` : '';
}
