// ============================================================
// strike.js — 기예 분류 · 강격 세트 (2026-12-17)
//  강격 게이지(정수, 최대 10): 평타 적중 +1 · 스킬 적중 +2(스킬 한 번에 1번) · 무게추·분노의 띠로 더 참
//  가득 차면 다음 공격(평타든 스킬이든)이 강격 → 그 공격에 맞은 적마다 충격 피해(물리) + 기절, 게이지 0
//  강격 장신구 1개 이상 = 약한 강격(ATK 600%, 0.3초) / 2세트 = 정식 강격(1000%, 0.5초, 대체, 2026-12-20 상향). 보스 기절 절반
//  이펙트는 불꽃 말고 충격: 흙먼지·돌 조각·금·충격파 고리·히트스톱. 주황은 포인트로만
//  수치 config.js STRIKE · CRAFT_LINES.strike
//  p.strikeG 게이지, p.strikeReady 가득 참, p.strikeCast 강격이 된 스킬(castId), e.strikeCast 그 스킬에 이미 강격 맞음
// ============================================================
function strikeItems(p) { return (p.accs || []).some(id => accOk(id) && ACC_BY_ID[id].line === 'strike'); }
function strikeOn(p) { return comboTier(p, 'strike') >= 1 || strikeItems(p); }
// 게이지 추가량 (무게추·분노의 띠): 기본 × 레벨·숙련 배율을 반올림 → 정수. lvId를 주면 그 장신구를 안 가졌을 때 Lv1 값
function strikeGainOf(p, fx, base, lvId) {
  let v = fxLv(p, fx);
  if (!v && lvId) v = mastMul(p, ACC_BY_ID[lvId]);                         // 아직 없으면 Lv1 (숙련 포함)
  return Math.max(1, Math.round(base * (v || 1)));
}
function strikeGain(p, n, big) {
  if (!strikeOn(p) || p.strikeReady || n <= 0) return;
  p.strikeG = Math.min(STRIKE.max, (p.strikeG || 0) + n);
  p.strikeGainT = G.time; p.strikeGainBig = !!big;
  if (p.strikeG >= STRIKE.max) {                                            // 가득 참: 무기에 주황 금 + 낮은 "웅"
    p.strikeReady = true;
    SFX.play('charge', 0.35);
    G.strikeFx.push({ readyRing: true, x: p.x, y: p.y, t0: G.time, dur: 0.4 });   // 가득 찬 순간: 캐릭터 주위로 주황 고리
    addText(p, '강격 준비', '#ff8a3d', false, -50);
  }
}
// 평타 적중: 가득 찼으면 이 평타가 강격, 아니면 +1
function strikeOnBasicHit(p, t) {
  if (!strikeOn(p)) return;
  if (p.strikeReady) { strikeFire(p, [t], false); return; }
  strikeGain(p, STRIKE.basic, false);
}
// 스킬 적중: 가득 찼으면 이 스킬(castId)에 맞는 적 전부 강격(적마다 1번), 아니면 스킬 한 번에 +2 (+ 무게추)
function strikeOnSkillHit(p, t) {
  if (!strikeOn(p)) return;
  const cid = p.castId;
  if (p.strikeReady || p.strikeCast === cid) {
    if (p.strikeReady) { p.strikeCast = cid; p.strikeReady = false; p.strikeG = 0; p.strikeEv = (p.strikeEv || 0) + 1; }
    if (t.strikeCast === cid || t.dead) return;
    t.strikeCast = cid;
    strikeHit(p, t, true);
    return;
  }
  if (p.strikeGainCast === cid) return;
  p.strikeGainCast = cid;
  const w = hasFx(p, 'strikeWeight') ? strikeGainOf(p, 'strikeWeight', STRIKE.weight) : 0;
  strikeGain(p, STRIKE.skill + w, true);
}
// 분노의 띠: 피격 시 +2 (0.5초마다 1번) + 붉은 기운
function strikeOnHurt(p) {
  if (!hasFx(p, 'strikeBand') || !strikeOn(p) || G.time < (p.bandNext || 0)) return;
  p.bandNext = G.time + STRIKE.bandGap;
  strikeGain(p, strikeGainOf(p, 'strikeBand', STRIKE.band), false);
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: 'rgba(220,60,50,0.9)', r: 1.1 });
}
// 평타 강격 (대상 하나)
function strikeFire(p, targets) {
  p.strikeReady = false; p.strikeG = 0; p.strikeEv = (p.strikeEv || 0) + 1;
  for (const t of targets) if (!t.dead) strikeHit(p, t, false);
}
// 강격 한 대: 충격 피해 + 기절 (+ 파쇄·진동·대강격). 같은 강격(strikeEv)에서 히트스톱·흔들림·쐐기·장화·맥박은 한 번만
function strikeHit(p, e, isSkill) {
  const T = G.time, full = comboTier(p, 'strike') >= 1, B = full ? STRIKE.full : STRIKE.weak, tier = comboTier(p, 'strike');
  const ev = p.strikeEv || 0, first = p.strikeFxEv !== ev;
  p.strikeFxEv = ev;
  if (first) p.strikeBig = hasFx(p, 'strikeMaster') && Math.random() < STRIKE.master.chance;   // 대강격 (보정 없음)
  const big = p.strikeBig;
  const wasStun = e.stunT > 0;
  let mult = B.mult * (1 + STRIKE.wrist * fxLv(p, 'strikeWrist')) * (1 + (tier >= 2 ? STRIKE.tierUp : 0) + (tier >= 3 ? STRIKE.tierUp : 0));
  if (wasStun && hasFx(p, 'strikeGong')) mult *= 1 + STRIKE.gong.mul * fxLv(p, 'strikeGong');
  if (big) mult *= STRIKE.master.mul;
  const stun = B.stun + (tier >= 3 ? STRIKE.stun6 : 0) + (hasFx(p, 'strikeGong') ? STRIKE.gong.stun : 0);
  // 맞을 적: 대상 + 대강격이면 주변 1.5칸 다른 적
  const hits = [e];
  if (big) for (const o of G.enemies) if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) <= STRIKE.master.r) hits.push(o);
  let killed = false;
  const el = strikeElem(p);
  for (const u of hits) {
    if (u.dead) continue;
    const ti = G.texts.length, dealt = applyHit(p, u, mult, { fx: true, strike: true });
    const add = el && dealt > 0 && !u.dead ? strikeElemHit(p, u, el, dealt) : 0;
    strikeNumber(u, ti, dealt, add, el, big);                                // 충격 + 속성 추가 피해를 큰 숫자 하나로
    if (u.dead) { killed = true; continue; }
    const st = stun * (u.data.boss ? CFG.BOSS_STUN_MUL : 1);
    u.stunT = Math.max(u.stunT || 0, st); u.windupT = 0;
    if (hasFx(p, 'strikeGong')) u.gongUntil = T + st;
    if (hasFx(p, 'strikeCrusher')) { if (!(u.crushT > T)) addText(u, '방어 -30', '#ff8a3d', false, -44); u.crushT = T + STRIKE.crush.dur; }
  }
  if (wasStun && hasFx(p, 'strikeGong')) SFX.play('block', 0.9);           // "징~"
  // 8세트 대지 진동: 맞은 적 주변 2칸(대강격 1.5배) 충격파 60%, 보스는 0.3초 경직
  if (tier >= 4) {
    const R = STRIKE.quake.r * (big ? STRIKE.master.quakeR : 1);
    for (const o of G.enemies) if (!o.dead && !hits.includes(o) && Math.hypot(o.x - e.x, o.y - e.y) <= R) applyHit(p, o, mult * STRIKE.quake.mul, { fx: true, strike: true });
    for (const u of hits.concat(G.enemies.filter(o => !o.dead && Math.hypot(o.x - e.x, o.y - e.y) <= R))) if (!u.dead && u.data.boss) u.stagT = Math.max(u.stagT || 0, STRIKE.quake.stag);
    G.strikeFx.push({ quake: true, x: e.x, y: e.y, r: R, t0: T, dur: 0.55 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; spawnParticles(e.x + Math.cos(a) * R * 0.9, e.y + Math.sin(a) * R * 0.9, { n: 1, color: ['#6a5440', '#8a7058', '#4a3a2a'], speed: 0.8, up: 3.2, size: 4, life: 0.55 }); }   // 파동 둘레에서 튀는 돌 조각 10개
  }
  // 이펙트 (12-17 강화: 화면에서 가장 묵직하게). 약한 강격 70%, 대강격 1.5배
  //  충격 고리는 적마다 / 섬광·집중선·흙먼지·바닥 자국은 처음 맞은 적 1곳만 / 히트스톱·흔들림·화면 번쩍임은 한 번만
  //  파편 + 흙먼지는 강격 한 번에 최대 30개 (대강격 45)
  const sc = (full ? 1 : 0.7) * (big ? 1.5 : 1), F = STRIKE_FX, cap = big ? F.capBig : F.cap;
  if (first) p.strikeBits = 0;
  G.strikeFx.push({ ring: true, x: e.x, y: e.y, t0: T, dur: F.ringDur, sc, big });
  const dustN = first ? (big ? F.dustBig : F.dust) : 0, debN = Math.max(0, Math.min(Math.round(F.debris * (big ? 1.5 : 1)), cap - (p.strikeBits || 0) - dustN));
  if (debN) spawnParticles(e.x, e.y, { n: debN, color: ['#8a7058', '#a08868', '#5a4a3a', '#d8c8a8', '#ff8a3d'], speed: F.debrisSpd * (big ? 1.2 : 1), up: 3.2, size: F.debrisSize, life: 0.6 });
  p.strikeBits = (p.strikeBits || 0) + debN + dustN;
  if (first) {
    G.strikeFx.push({ burst: true, x: e.x, y: e.y, t0: T, dur: 0.22, sc });                       // 뾰족한 방사형 폭발 (흰 → 주황)
    G.strikeFx.push({ lines: true, x: e.x, y: e.y, t0: T, dur: 0.1, sc, seed: Math.random() });   // 집중선
    const puffs = []; for (let i = 0; i < dustN; i++) puffs.push({ a: (i + Math.random() * 0.6) / dustN * Math.PI * 2, sp: 0.9 + Math.random() * 0.8, r: 20 + Math.random() * 15 });
    G.strikeFx.push({ dust: true, x: e.x, y: e.y, t0: T, dur: 0.6, sc, puffs });                  // 흙먼지 구름
    G.strikeFx.push({ crack: true, x: e.x, y: e.y, t0: T, dur: big ? 1.0 : 0.6, small: !big, glow: big, seed: Math.random() * 99 }); strikeTrimCracks();   // 바닥 움푹 자국 + 방사형 금
    G.strikeScreen = { t0: T, dur: 0.1, a: big ? 0.28 : 0.16 };                                       // 화면 가장자리 주황 번쩍임
    // '강격!' 글자는 피해 숫자 위에 작게 (strikeNumber)
    p.strikeFlashT = T + 0.08;                                                                        // 내 몸 주황 번쩍
    const d0 = norm(e.x - p.x, e.y - p.y);
    G.strikeFx.push({ slash: true, x: p.x, y: p.y, d: d0.l ? d0 : { x: 1, y: 0 }, t0: T, dur: 0.18 });   // 두꺼운 주황 잔상
    hitStop(big ? F.stopBig : F.stop);
    G.shake = Math.max(G.shake || 0, F.shake * (big ? 1.5 : 1) * (full ? 1 : 0.7));
    SFX.play(big ? 'quake' : 'rock', 1); if (big) SFX.play('boom', 0.8);                              // 대강격: 크고 낮게
    if (hasFx(p, 'strikeBoots')) p.strikeDefT = STRIKE.boots.dur;          // 버팀 장화
    if (hasFx(p, 'strikeWedge')) strikeWedge(p, e);                         // 균열의 쐐기
    bondOnStrike(p, e);                                                     // 결속: 서리 망치추 · 천둥 모루
  }
  // 거인의 맥박: 강격으로 처치하면 게이지 +5 (강격 한 번에 1번)
  if (killed && hasFx(p, 'strikeHeart') && p.heartEv !== ev) {
    p.heartEv = ev;
    G.strikeFx.push({ beam: true, x: e.x, y: e.y, t0: T, dur: 0.35 });
    G.delayed.push({ t: 0.3, fn: () => { strikeGain(p, STRIKE.heart, true); SFX.play('hit', 0.5); } });   // "두근" (빛 줄기가 닿을 때)
  }
}
// 강격 연출 수치 (12-17 강화)
const STRIKE_FX = { ringR0: 20, ringR1: 110, ringW: 10, ringDur: 0.4, burst0: 30, burst1: 90, debris: 20, debrisSize: 5, debrisSpd: 4.5,
  shake: 0.4, stop: 0.1, stopBig: 0.18, dust: 7, dustBig: 12, cap: 30, capBig: 45, glow: 32 };
// 강격 속성 추가 피해 (2026-12-20): 화기·냉기·뇌기 속성치 중 가장 높은 것 (같으면 화기 > 냉기 > 뇌기), 모두 0이면 없음
//  추가 피해 = 그 강격 충격 피해(방어 적용 후 실제 값) × 속성치/100 × elemBonus. 방어·속성 배율 다시 안 곱함, 세트 부가 효과(화상·한기·전하·낙뢰 등) 없음
const STRIKE_ELEM = { fire: { col: '#ff9a3d', bits: ['#ff9a3d', '#ffd08a', '#ff5a1a'] }, ice: { col: '#8fdcff', bits: ['#ffffff', '#bfe8ff', '#8fdcff'] }, volt: { col: '#b49cff', bits: ['#e8dcff', '#b49cff', '#ffffff'] } };
function strikeElem(p) {
  const v = [['fire', fireAtk(p)], ['ice', iceAtk(p)], ['volt', voltAtk(p)]];
  let best = null; for (const [k, a] of v) if (a > 0 && (!best || a > best[1])) best = [k, a];
  return best ? { k: best[0], v: best[1] } : null;
}
function strikeElemHit(p, u, el, dealt) {                                  // 속성 추가 피해 (숫자는 strikeNumber가 충격과 합쳐 하나로) → 실제 들어간 양
  const add = dealt * el.v / 100 * STRIKE.elemBonus;
  if (add < 0.5) return 0;
  const n0 = G.texts.length;
  const d = applyHit(p, u, 0, { fx: true, flat: add, [el.k]: true, noElemFx: true, strikeElem: true }) || 0;
  if (G.texts.length > n0) G.texts.splice(n0, G.texts.length - n0);        // 따로 뜨는 숫자는 지움
  G.strikeFx.push({ elem: el.k, x: u.x, y: u.y, t0: G.time, dur: 0.3, seed: Math.random() * 9 });   // 속성 색 작은 섬광 + 조각
  return d;
}
// 강격 숫자 (2026-12-20): 충격 + 속성 추가 피해를 큰 숫자 하나로. 속성 색 진하게 (없으면 강격 주황), 일반 숫자 약 1.8배, 외곽선 두껍게,
//  처음 0.1초 1.3배 → 원래 크기 ("쾅"), 천천히 떠오름 (render.js drawText t.strike). 위에 작게 "강격!" 같은 색
const STRIKE_NUM_COL = { fire: '#ff5a1a', ice: '#2fb8ff', volt: '#9a5cff' };
function strikeNumber(u, ti, dealt, add, el, big) {
  const st = G.texts.slice(ti).find(t => t.strikeNum);
  if (!st) return;
  const crit = st.str.endsWith('!');
  st.str = String(Math.round((dealt || 0) + (add || 0))) + (crit ? '!' : '');
  st.color = add > 0 && el ? STRIKE_NUM_COL[el.k] : '#ff8a3d';
  addText(u, big ? '대강격!' : '강격!', st.color, false, st.dy - (crit ? 34 : 30));
  const lb = G.texts[G.texts.length - 1];
  lb.jx = st.jx; lb.size = big ? 15 : 13; lb.strike = true; lb.max = st.max; lb.lbl = true;
}
function strikeTrimCracks() { const c = G.strikeFx.filter(f => f.crack); while (c.length > STRIKE.cracks) { const o = c.shift(); G.strikeFx.splice(G.strikeFx.indexOf(o), 1); } }
// 균열의 쐐기: 공격 방향 직선 3칸 땅 갈라짐 (ATK 80% 물리)
function strikeWedge(p, e) {
  const d0 = norm(e.x - p.x, e.y - p.y), d = d0.l ? d0 : { x: 1, y: 0 }, W = STRIKE.wedge;
  const sx = e.x, sy = e.y, mult = W.mult * fxLv(p, 'strikeWedge');
  G.strikeFx.push({ wedge: true, x: sx, y: sy, d, len: W.len, t0: G.time, dur: 0.9, seed: Math.random() * 99 });
  strikeTrimCracks();
  G.delayed.push({ t: 0.08, fn: () => {
    for (const o of G.enemies) if (!o.dead && wolfSegDist(sx, sy, sx + d.x * W.len, sy + d.y * W.len, o) <= W.w + 0.25) applyHit(p, o, mult, { fx: true, strike: true });
    spawnParticles(sx + d.x * W.len * 0.5, sy + d.y * W.len * 0.5, { n: 8, color: ['#8a7058', '#5a4a3a', '#ff8a3d'], speed: 2, up: 2, size: 3, life: 0.5 });
  } });
}
function updateStrike(p, dt) {
  if (!G.strikeFx) G.strikeFx = [];
  const T = G.time;
  G.strikeFx = G.strikeFx.filter(f => T - f.t0 < f.dur);
  if (!strikeOn(p)) { p.strikeG = 0; p.strikeReady = false; }
}

// ---------- 그리기 ----------
// 바닥: 게이지 반원(발밑) · 장화 원 · 충격 고리 · 진동 파동 · 금 · 쐐기 (render.js drawGround)
function drawStrikeGround(ctx) {
  const p = G.player, T = G.time;
  if (G.strikeFx) for (const f of G.strikeFx) {
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    const s = ISO.toScreen(f.x, f.y);
    if (f.ring) {                                                          // 주황 충격 고리 20→110px, 두께 10 → 끝으로 얇아짐 (대강격 두 겹)
      const F = STRIKE_FX;
      for (const [dk, wk] of f.big ? [[0, 1], [0.2, 0.6]] : [[0, 1]]) {
        const q = clamp((k - dk) / (1 - dk), 0, 1), r = (F.ringR0 + (F.ringR1 - F.ringR0) * (1 - Math.pow(1 - q, 2))) * f.sc;
        ctx.save(); ctx.globalAlpha = (1 - q) * 0.95;
        ctx.strokeStyle = 'rgba(120,50,10,0.6)'; ctx.lineWidth = F.ringW * wk * (1 - q * 0.85) * Math.min(1.5, f.sc) + 3;   // 어두운 바깥 테 (배경과 구분)
        ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = q < 0.25 ? '#fff4e0' : '#ff8a3d'; ctx.lineWidth = F.ringW * wk * (1 - q * 0.85) * Math.min(1.5, f.sc);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    } else if (f.quake) {                                                  // 대지 진동: 바닥을 타고 퍼지는 흙먼지 파동 (두께 14, 진하게)
      const r = f.r * 32 * (0.3 + 0.7 * k);
      ctx.save(); ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = '#6e5640'; ctx.lineWidth = 14 * (1 - k) + 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(110,86,64,0.6)';
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.5, 5 + 5 * (1 - k), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    } else if (f.crack) {                                                  // 바닥 움푹 자국 + 방사형 금 (일반 작게 0.6초 / 대강격 크게 1초 + 금 사이 주황빛 0.5초)
      const z = f.small ? 0.6 : 1;
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - k * k);
      ctx.fillStyle = 'rgba(20,14,8,0.45)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 26 * z, 12 * z, 0, 0, Math.PI * 2); ctx.fill();   // 움푹 자국
      let sd = f.seed;
      const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
      const lines = [];
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + rnd() * 0.3, pts = [{ x: s.x, y: s.y }];
        for (let j = 1; j <= 3; j++) { const rr = j * (14 + rnd() * 10) * z, aa = a + (rnd() - 0.5) * 0.4; pts.push({ x: s.x + Math.cos(aa) * rr, y: s.y + Math.sin(aa) * rr * 0.5 }); }
        lines.push(pts);
      }
      ctx.strokeStyle = '#1e1812'; ctx.lineWidth = 3 * z + 0.5;
      for (const pts of lines) { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); }
      if (f.glow && T - f.t0 < 0.5) {                                      // 금 사이로 새어 나오는 주황빛
        ctx.globalAlpha = (1 - (T - f.t0) / 0.5) * (0.7 + 0.3 * Math.sin(T * 30)); ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 1.5;
        for (const pts of lines) { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); }
      }
      ctx.restore();
    } else if (f.dust) {                                                   // 흙먼지 구름: 바닥 따라 바깥으로 퍼지며 0.6초에 사라짐
      ctx.save();
      for (const pf of f.puffs) {
        const d = (1 - Math.pow(1 - k, 2)) * 60 * pf.sp * f.sc, x = s.x + Math.cos(pf.a) * d, y = s.y + Math.sin(pf.a) * d * 0.5 - 6, r = pf.r * (0.6 + 0.6 * k) * Math.min(1.4, f.sc);
        ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#9a8268';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.3 * (1 - k); ctx.fillStyle = '#c8b498'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (f.slash) {                                                  // 내 공격 방향 두꺼운 주황 잔상
      const a0 = ISO.toScreen(f.x, f.y), a1 = ISO.toScreen(f.x + f.d.x, f.y + f.d.y), ang = Math.atan2(a1.y - a0.y, a1.x - a0.x);
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - k); ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 12 * (1 - k * 0.5);
      ctx.beginPath(); ctx.arc(a0.x, a0.y - 30, 42, ang - 1.1, ang - 1.1 + 2.2 * Math.min(1, k * 3)); ctx.stroke();
      ctx.strokeStyle = '#fff0d8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(a0.x, a0.y - 30, 38, ang - 1.1, ang - 1.1 + 2.2 * Math.min(1, k * 3)); ctx.stroke();
      ctx.restore();
    } else if (f.readyRing) {                                              // 게이지 가득 찬 순간: 주황 고리
      const r = 20 + 50 * k;
      ctx.save(); ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else if (f.wedge) {                                                  // 균열의 쐐기: 앞으로 쩍 갈라지는 금, 사이로 주황빛
      const grow = clamp(k / 0.25, 0, 1), fade = 1 - clamp((k - 0.5) / 0.5, 0, 1);
      let sd = f.seed; const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
      const pts = [];
      for (let i = 0; i <= 8; i++) { const q = i / 8 * grow, j = (rnd() - 0.5) * 0.35; pts.push(ISO.toScreen(f.x + f.d.x * f.len * q - f.d.y * j, f.y + f.d.y * f.len * q + f.d.x * j)); }
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalAlpha = fade; ctx.strokeStyle = '#1e1812'; ctx.lineWidth = 7; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.globalAlpha = fade * (0.6 + 0.4 * Math.sin(T * 20)); ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.restore();
    }
  }
  if (!p || p.dead) return;
  if (p.strikeDefT > 0) {                                                  // 버팀 장화: 발밑 주황 테두리 원
    const k = clamp(p.strikeDefT / STRIKE.boots.dur, 0, 1);
    isoEllipse(ctx, p.x, p.y, 0.8, `rgba(255,138,61,${0.06 + 0.06 * k})`, `rgba(255,138,61,${0.5 + 0.4 * k})`, 2);
  }
  if (!strikeOn(p)) return;
  // 게이지: 발밑 앞쪽 반원 10칸
  const s = ISO.toScreen(p.x, p.y), n = p.strikeG || 0, ready = p.strikeReady, R = 30;
  const gain = T - (p.strikeGainT || -9) < 0.25, pul = ready ? 0.5 + 0.5 * Math.sin(T * 9) : 0;
  ctx.save(); ctx.lineCap = 'butt';
  for (let i = 0; i < STRIKE.max; i++) {
    const a0 = Math.PI * (0.08 + 0.84 * i / STRIKE.max) + 0.02, a1 = Math.PI * (0.08 + 0.84 * (i + 1) / STRIKE.max) - 0.02;
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 2, R, R * 0.5, 0, a0, a1);
    const on = i < n;
    ctx.strokeStyle = on ? (ready ? `rgba(255,${150 + 80 * pul},${80 + 80 * pul},1)` : '#ff8a3d') : 'rgba(30,20,14,0.55)';
    ctx.lineWidth = on && gain && i >= n - (p.strikeGainBig ? 3 : 1) ? 6 : 4;
    ctx.stroke();
  }
  if (gain && p.strikeGainBig) {                                           // 스킬로 확 차면 짧게 반짝 (무게추면 더 크게)
    const k = (T - p.strikeGainT) / 0.25;
    ctx.globalAlpha = 0.6 * (1 - k); ctx.strokeStyle = '#fff0d8'; ctx.lineWidth = 2 + (hasFx(p, 'strikeWeight') ? 3 : 1);
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 2, R + 4 + 8 * k, (R + 4 + 8 * k) * 0.5, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
  }
  ctx.restore();
}
// 유닛 위: 가득 참(무기에 주황 금 맥박) · 맥박 빛 줄기 · 섬광 (render.js 유닛 위)
function drawStrikeTop(ctx) {
  const p = G.player, T = G.time;
  if (p && !p.dead && p.strikeReady) {
    const s = ISO.toScreen(p.x, p.y), pul = 0.5 + 0.5 * Math.sin(T * 9), hx = s.x + (p.face || 1) * 16, hy = s.y - 34;
    ctx.save();
    const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, STRIKE_FX.glow + 6 * pul); g.addColorStop(0, `rgba(255,170,90,${0.55 + 0.3 * pul})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, STRIKE_FX.glow + 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,${160 + 60 * pul},90,${0.7 + 0.3 * pul})`; ctx.lineWidth = 1.5;   // 번지는 금
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * 7, hy + Math.sin(a) * 7); ctx.lineTo(hx + Math.cos(a + 0.4) * (12 + 4 * pul), hy + Math.sin(a + 0.4) * (12 + 4 * pul)); ctx.stroke(); }
    ctx.restore();
  }
  const SF = G.strikeScreen;                                               // 화면 가장자리 주황 번쩍임 (0.1초, 옅게)
  if (SF && T - SF.t0 < SF.dur) {
    const q = 1 - (T - SF.t0) / SF.dur, cv = ctx.canvas;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.35, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.7);
    g.addColorStop(0, 'rgba(255,138,61,0)'); g.addColorStop(1, `rgba(255,138,61,${SF.a * q})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore();
  }
  if (!G.strikeFx) return;
  for (const f of G.strikeFx) {
    const k = (T - f.t0) / f.dur; if (k < 0 || k > 1) continue;
    if (f.burst) {                                                         // 뾰족한 방사형 폭발 30→90px: 가운데 흰색 → 바깥 주황
      const s = ISO.toScreen(f.x, f.y), cy = s.y - 26, r = (STRIKE_FX.burst0 + (STRIKE_FX.burst1 - STRIKE_FX.burst0) * (1 - Math.pow(1 - k, 2))) * f.sc;
      ctx.save(); ctx.globalAlpha = 1 - k * k;
      const g = ctx.createRadialGradient(s.x, cy, 0, s.x, cy, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#fff0d8'); g.addColorStop(0.7, '#ff8a3d'); g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + f.t0, rr = i % 2 ? r * 0.3 : r * (0.8 + 0.2 * Math.sin(i * 7.3)); ctx.lineTo(s.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.75); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (f.lines) {                                                         // 집중선: 맞은 자리로 모이는 짧은 흰 직선 9개 (0.1초)
      const s = ISO.toScreen(f.x, f.y), cy = s.y - 26;
      ctx.save(); ctx.globalAlpha = 0.9 * (1 - k); ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const a = (i + f.seed) / 9 * Math.PI * 2, r0 = (150 - 70 * k) * f.sc, r1 = r0 - 45 * f.sc;
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.75); ctx.lineTo(s.x + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.75); ctx.stroke();
      }
      ctx.restore();
    }
    if (f.elem) {                                                          // 강격 속성 추가 피해: 속성 색 작은 섬광 + 불꽃/서리/번개 조각
      const s = ISO.toScreen(f.x, f.y), cy = s.y - 30, E = STRIKE_ELEM[f.elem];
      ctx.save(); ctx.globalAlpha = 1 - k;
      const g = ctx.createRadialGradient(s.x, cy, 0, s.x, cy, 34); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, E.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(s.x, cy, 34 * (0.6 + 0.4 * k), 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 6; i++) {
        const a = (i + f.seed) / 6 * Math.PI * 2, r = 12 + 40 * k, x = s.x + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.75 - (f.elem === 'fire' ? 14 * k : 0);
        ctx.fillStyle = E.bits[i % 3]; ctx.strokeStyle = E.bits[i % 3]; ctx.lineWidth = 2;
        if (f.elem === 'fire') { ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.quadraticCurveTo(x + 3, y, x, y + 3); ctx.quadraticCurveTo(x - 3, y, x, y - 6); ctx.fill(); }   // 불꽃 조각
        else if (f.elem === 'ice') { ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 2.5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 2.5, y); ctx.closePath(); ctx.fill(); }   // 서리 조각
        else { ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 7, y - Math.sin(a) * 5); ctx.lineTo(x + 2, y - 2); ctx.lineTo(x - 2, y + 2); ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 5); ctx.stroke(); }   // 번개 조각
      }
      ctx.restore();
    }
    if (f.beam && p) {                                                     // 거인의 맥박: 쓰러진 적 → 나에게 빨려 드는 주황 빛
      const a = ISO.toScreen(f.x, f.y), b = ISO.toScreen(p.x, p.y), q = k;
      ctx.save(); ctx.globalAlpha = 0.8 * (1 - q * 0.5); ctx.strokeStyle = '#ffb06a'; ctx.lineWidth = 4 * (1 - q) + 1; ctx.lineCap = 'round';
      const x0 = a.x + (b.x - a.x) * Math.max(0, q - 0.35), y0 = a.y - 24 + (b.y - a.y) * Math.max(0, q - 0.35), x1 = a.x + (b.x - a.x) * Math.min(1, q * 1.4), y1 = a.y - 24 + (b.y - a.y) * Math.min(1, q * 1.4);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
    }
  }
}
// 갑옷 파쇄기: 적 머리 위 금 간 방패 (render_unit.js)
function drawCrushMark(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#6a6e74'; ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(7, -1); ctx.quadraticCurveTo(7, 6, 0, 9); ctx.quadraticCurveTo(-7, 6, -7, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-1, -8); ctx.lineTo(2, -3); ctx.lineTo(-2, 1); ctx.lineTo(1, 6); ctx.stroke();
  ctx.restore();
}
