// ============================================================
// volt.js — 뇌기 장신구 (2026-12-07)
//  2026-12-10 개편: 전하 없앰, 뇌기는 '스킬 사용'에 맞춤 (스킬 한 번에 적마다 1번 → 다단 히트 스킬이 유리하지 않게)
//  ① 과부하: 일정 시간마다 저절로 켜짐 → 과부하 중 스킬에 맞은 적마다 낙뢰
//  ② 연쇄 번개: 스킬이 처음 맞힌 적에 번개 → 주변 적에게 차례로 튐 (스킬 한 번에 1번)
//  ③ 질풍: 구르기가 번개 돌진으로
//  공용: 뇌신의 북 [G] 폭풍
// ============================================================
const VOLT_COLOR = '#b49cff';
function voltAtkRaw(p) { const t = comboTier(p, 'over'); return (p.voltAtk || 0) + (t >= 2 ? 10 : 0) + (t >= 3 ? 10 : 0); }
function voltAtk(p) { return bondSyncAtk(p, 'volt', voltAtkRaw(p)); }   // 교차 결속: 속성 동조 (bond.js) —   // 과부하 4·6세트 +10씩 (2026-12-16)
function voltMul(p) { return 1 + voltAtk(p) / 100; }
function voltOn(p) { return elemCount(p, 'volt') > 0 || bondVolt(p); }   // + 뇌기 세트가 들어간 결속 (bond.js)                       // 뇌기 장신구가 하나라도 (장신구 하나로도 작동)
function galeOn(p) { return comboTier(p, 'gale') >= 1 || hasFx(p, 'boltBoots'); }   // 번개 장화: 세트 없이도 번개 돌진
function overOn(p) { return comboTier(p, 'over') >= 1 || hasFx(p, 'capacitor'); }  // 축전기: 세트 없이도 과부하

// ---------------- 과부하: 일정 시간마다 저절로 켜짐 ----------------
// 과부하 간격·지속: 2세트 10초마다 4초 (축전기 -2초), 축전기만이면 15초마다 3초. 6세트 +1초, 절연 장갑 +2초
function overEvery(p) { return comboTier(p, 'over') >= 1 ? Math.max(4, VOLT.overEvery - 2 * fxLv(p, 'capacitor')) : VOLT.capEvery; }
function overDur(p) { return (comboTier(p, 'over') >= 1 ? VOLT.overDur : VOLT.capDur) + (comboTier(p, 'over') >= 3 ? 1 : 0) + 2 * fxLv(p, 'insulGlove'); }
function startOverload(p) {
  p.overT = overDur(p);
  addText(p, '과부하!', '#ffffff', true, -56);
  SFX.play('zap', 1); G.shake = Math.max(G.shake || 0, 0.15);
  voltBurstFx(p.x, p.y, 1.4, 0.5);
  skyBoltFx(p.x, p.y, true);
}
function endOverload(p) { p.overT = 0; p.overWait = overEvery(p); }
// 과부하 낙뢰 배율: ATK 60% (2026-12-16: 4세트 ×1.5·폭주 회로 +80% 없앰)
function overBoltMult(p) { return VOLT.overBolt; }
function voltDmgMul(p, tgt) { return 1; }   // 과부하 피해 +20%는 없앰 (낙뢰로)
function voltAtkSpdMul(p) {
  return (p.drumT > 0 ? 1.3 : 1) * (hasFx(p, 'sprint') && p.moving ? 1 + 0.15 * fxLv(p, 'sprint') : 1);
}
function voltSpdMul(p) { return (p.drumT > 0 ? 1.3 : 1) * (p.galeSpdT > 0 ? 1.15 : 1); }   // 질풍 6세트: 돌진 후 2초 +15%
function voltCritBonus(p) { return 0; }   // 고전압 코일은 2026-12-16부터 치명 시 낙뢰 (voltOnCrit)
// 고전압 코일: 과부하 중 치명타(장신구 자체 피해 제외) → 낙뢰 1발
function voltOnCrit(p, t) {
  if (!(p.overT > 0) || !hasFx(p, 'hvCoil') || t.dead) return;
  G.delayed.push({ t: 0.05, fn: () => { if (t.dead) return; skyBoltFx(t.x, t.y, true); SFX.play('zap', 0.6); applyHit(p, t, overBoltMult(p) * fxLv(p, 'hvCoil'), { fx: true, volt: true }); } });
}

// 적중 (평타·스킬)
function voltOnHit(p, t) {
  if (!voltOn(p) || t.dead) return;
  if (p.counterT > 0 && hasFx(p, 'counterBolt')) {                     // 역습의 뇌전
    p.counterT = 0;
    applyHit(p, t, 2.0 * fxLv(p, 'counterBolt'), { fx: true, volt: true });
    addText(t, '역습!', '#ffffff', false, -36);
  }
}
function voltOnBasicHit(p, t) {
  if (p.sprintReady && hasFx(p, 'sprint') && !t.dead) { p.sprintReady = false; applyHit(p, t, 0.4 * fxLv(p, 'sprint'), { fx: true, volt: true }); voltBurstFx(t.x, t.y, 0.6, 0.25, true); }   // 질주 본능: 3칸 이동마다 다음 평타 뇌기
}
// 스킬 사용 (뇌신의 심장: 과부하 중 스킬을 쓰면 확률로 그 스킬 쿨 즉시 초기화)
function voltOnCast(p, st) {
  if (hasFx(p, 'conductor') && (p.condN = (p.condN || 0) + 1) % 3 === 0) p.condReady = true;   // 도체 반지: 스킬 3번째 → 다음 스킬 첫 적중에 큰 연쇄
  if (!(p.overT > 0) || !hasFx(p, 'thunderHeart') || Math.random() >= VOLT.heartChance * fxLv(p, 'thunderHeart')) return;
  G.delayed.push({ t: 0.05, fn: () => { st.cd = 0; addText(p, '쿨 초기화', '#ffffff', true, -60); voltBurstFx(p.x, p.y, 0.8, 0.3, true); } });
}
// 스킬로 맞힌 적 — 스킬 한 번(p.castId)에 적마다 1번
function voltOnSkillHit(p, t) {
  if (!voltOn(p) || !t || t.dead || t.voltCast === p.castId) return;
  t.voltCast = p.castId;
  if (hasFx(p, 'voltEdge')) applyHit(p, t, 0.4 * fxLv(p, 'voltEdge'), { fx: true, volt: true });   // 전기 반지
  if (!(p.overT > 0) && hasFx(p, 'insulGlove') && !t.dead) applyHit(p, t, 0.3 * fxLv(p, 'insulGlove'), { fx: true, volt: true });   // 절연 장갑: 과부하 밖
  if (p.overT > 0 && overOn(p)) {                                    // 과부하 낙뢰 (폭주 회로: 맞은 적에서 연쇄 번개)
    const m = overBoltMult(p);
    G.delayed.push({ t: 0.05, fn: () => {
      if (t.dead) return;
      skyBoltFx(t.x, t.y, true); SFX.play('zap', 0.7);
      applyHit(p, t, m * bondLichK(p), { fx: true, volt: true });       // 번개 망령관: 최고 속성치 배율
      if (hasFx(p, 'rampage') && !t.dead) chainLightning(p, t, fxLv(p, 'rampage'), { noFirst: true });
    } });
  }
  if (hasFx(p, 'copperNeck') && p.copperCast !== p.castId && !t.dead) {   // 구리 목걸이: 스킬 첫 적중 작은 연쇄 (2번, 2세트 +1)
    p.copperCast = p.castId;
    chainLightning(p, t, fxLv(p, 'copperNeck'), { mult: 0.5, jumps: 2 + (comboTier(p, 'chain') >= 1 ? 1 : 0), small: true });
  }
  if (p.condReady && hasFx(p, 'conductor') && !t.dead) {               // 도체 반지: 큰 연쇄 (4번, 2세트면 거리 +1칸)
    p.condReady = false;
    chainLightning(p, t, fxLv(p, 'conductor'), { mult: 1.0, jumps: 4, rPlus: comboTier(p, 'chain') >= 1 ? 1 : 0 });
  }
  if (p.overT > 0 && comboTier(p, 'over') >= 4) {                   // 8개: 번개 메아리 — 0.4초 뒤 그 스킬 위력 그대로(VOLT.echo) 뇌기로 한 번 더
    const em = (p.castMult || 1) * VOLT.echo;
    G.delayed.push({ t: 0.4, fn: () => {
      if (t.dead) return;
      voltBurstFx(t.x, t.y, 0.9, 0.35, true); addEffect({ type: 'ghost', x: t.x, y: t.y, max: 0.3, color: '#ffffff', r: 60 });
      applyHit(p, t, em, { fx: true, volt: true });
    } });
  }
  if (comboTier(p, 'chain') >= 1 && p.chainCast !== p.castId) {      // 연쇄 번개: 스킬이 처음 맞힌 적에서
    p.chainCast = p.castId;
    chainLightning(p, t);
    if (hasFx(p, 'dischargeBand')) {                                 // 방전 팔찌: 한 번 더 (Lv4부터 두 번 더)
      const n = fxLvl(p, 'dischargeBand') >= 4 ? 2 : 1;
      for (let i = 1; i <= n; i++) G.delayed.push({ t: 0.25 * i, fn: () => { if (!t.dead) chainLightning(p, t, 0.5 * fxLv(p, 'dischargeBand')); } });
    }
  }
  if (p.overT > 0 && hasFx(p, 'shortCircuit') && p.leakCast !== p.castId) {   // 누전: 과부하 중 스킬마다 주변 3명 스파크
    p.leakCast = p.castId;
    const o = G.enemies.filter(e => !e.dead && dist(e, p) <= 3).sort(() => Math.random() - 0.5).slice(0, 3);
    o.forEach((e, i) => G.delayed.push({ t: 0.08 * i, fn: () => {
      if (e.dead) return;
      addEffect({ type: 'bolt', x: p.x, y: p.y, x2: e.x, y2: e.y, max: 0.18, color: '#ffffff', r: 0 });
      applyHit(p, e, 0.5 * fxLv(p, 'shortCircuit'), { fx: true, volt: true });
    } }));
  }
}
// 연쇄 번개: t에서 시작해 주변 적에게 차례로 튐
//  o (없으면 연쇄 번개 세트 기본): mult 첫 위력 · jumps 튀는 횟수 · rPlus 거리 · small 작은 연쇄(구리 목걸이·번개 걸음) · noFirst 첫 적은 이미 맞음(폭주 회로) · storm 폭풍의 핵 한 번 썼나
function chainLightning(p, t, scale, o) {
  o = o || {};
  const C = VOLT.chain, tier = comboTier(p, 'chain');
  scale = (scale || 1) * (1 + (tier >= 2 ? C.tierUp : 0) + (tier >= 3 ? C.tierUp : 0));   // 4·6세트 +10%씩
  const bm = bondChainMods(p);                                                            // 결속: 폭풍 축전기(과부하 중 +2·끝 낙뢰) · 뇌화 부싯돌(화상·+1번)
  let jumps = (o.jumps !== undefined ? o.jumps : C.jumps + (tier >= 3 ? 1 : 0)) + (bm.cell ? BOND.cell.plusJumps : 0);          // 6세트 +1번
  const base = o.mult !== undefined ? o.mult : C.mult;
  const R = C.r + (o.rPlus || 0), sig = hasFx(p, 'thunderChain');
  const branches = hasFx(p, 'forkBolt') && !o.small ? 2 : 1;
  const rod = hasFx(p, 'lightningRod'), st = o.st || { storm: false };
  const dot = hasFx(p, 'residual') ? { dot: 0.1 * fxLv(p, 'residual'), dotDur: 2 } : {};
  const hitOne = (to, m) => {                                          // 맞히고, 폭풍의 핵: 이 연쇄로 죽으면 그 자리에서 새 연쇄 (절반, 한 번)
    applyHit(p, to, m, Object.assign({ fx: true, volt: true }, dot));
    bondOnChainHit(p, bm, to);
    if (to.dead && hasFx(p, 'stormCore') && !st.storm) {
      st.storm = true;
      const nx = G.enemies.filter(e => !e.dead && !e.data.totem && dist(e, to) <= R).sort((a, b) => dist(a, to) - dist(b, to))[0];
      if (nx) G.delayed.push({ t: 0.12, fn: () => { if (!nx.dead) { voltBurstFx(to.x, to.y, 0.8, 0.3, true); chainLightning(p, nx, 0.5 * fxLv(p, 'stormCore'), Object.assign({}, o, { st, noFirst: false })); } } });
    }
  };
  if (!o.noFirst) { skyBoltFx(t.x, t.y, false); hitOne(t, base * scale); SFX.play('zap', 0.5); }   // 처음 맞힌 적에 먼저
  const cnt = new Map([[t, 1]]);                                       // 한 번 연쇄에 같은 적은 최대 C.perTarget번 (8세트 다시 튀기 제한)
  for (let b = 0; b < branches; b++) {
    let cur = t, mult = base * scale * (b ? 0.5 * fxLv(p, 'forkBolt') : 1) * (sig ? 1 : 1 - C.decay), prev = null;   // 두 번째 갈래는 절반
    const hit = new Set([t]);
    const re = tier >= 4;                                              // 8세트: 같은 적에게 다시 튐 (혼자면 그 적에게 다시 떨어짐)
    const pick = c => G.enemies.filter(e => !e.dead && !e.data.totem && e !== c && (re ? (cnt.get(e) || 0) < C.perTarget : !hit.has(e)) && dist(e, c) <= R);
    for (let i = 0; i < jumps; i++) {
      let cand = pick(cur);
      if (re && cand.length > 1 && prev) cand = cand.filter(e => e !== prev);   // 바로 직전 적으로는 안 돌아감 (다른 적이 있으면)
      if (re && !cand.length && !cur.dead && (cnt.get(cur) || 0) < C.perTarget) cand = [cur];   // 혼자 남으면 같은 적에게 다시
      if (b === 1 && i === 0) cand = cand.slice().reverse();               // 두 번째 갈래는 다른 쪽으로
      if (!cand.length) break;
      cand.sort((a, c) => (rod ? (c.data.boss ? 1 : 0) - (a.data.boss ? 1 : 0) : 0) || dist(a, cur) - dist(c, cur));   // 피뢰침: 보스 먼저
      const nx = b === 1 && i === 0 && cand.length > 1 ? cand[1] : cand[0];
      jumps += bondChainExtra(bm, nx);                                   // 뇌화 부싯돌: 화상 4 이상인 적에게 튀면 1번 더 (연쇄 한 번에 최대 +3)
      const from = cur, to = nx, m = mult;
      G.delayed.push({ t: 0.07 * (i + 1), fn: () => {
        if (to.dead) return;
        if (from === to) skyBoltFx(to.x, to.y, false);                    // 같은 적에게 다시: 위에서 내리꽂힘
        else addEffect({ type: 'bolt', x: from.x, y: from.y, x2: to.x, y2: to.y, max: 0.26, color: Math.random() < 0.5 ? '#ffffff' : VOLT_COLOR, r: 0, w: o.small ? 0.8 : 1.1 });
        hitOne(to, m);
      } });
      hit.add(nx); cnt.set(nx, (cnt.get(nx) || 0) + 1); prev = cur; cur = nx;
      mult = sig ? mult * (1 + 0.1 * fxLv(p, 'thunderChain')) : mult * (1 - C.decay);
      if (i === jumps - 1 || !pick(cur).length && !(re && (cnt.get(cur) || 0) < C.perTarget)) {
        const end = cur;
        G.delayed.push({ t: 0.07 * (i + 2), fn: () => {
          if (tier >= 4 && !b && !o.small) {                           // 8세트: 끝 자리 번개 폭발 (첫 갈래만)
            voltBurstFx(end.x, end.y, 1.5, 0.5, true);
            for (const e of G.enemies) if (!e.dead && dist(e, end) <= 1.5) applyHit(p, e, C.endBurst * scale, { fx: true, volt: true });
          }
          if (!b) bondChainEnd(p, bm, end);                             // 폭풍 축전기 연결: 끝 자리 낙뢰
          if (sig && !end.dead && !o.small) {                          // 천둥의 사슬: 마지막 적에 낙뢰
            skyBoltFx(end.x, end.y, true); G.shake = Math.max(G.shake || 0, 0.12);
            applyHit(p, end, 1.2 * fxLv(p, 'thunderChain'), { fx: true, volt: true });
          }
        } });
        break;
      }
    }
  }
}
function voltOnSkill(p, t) {}
function voltOnKill(p, v) {}
function voltOnHurt(p, src) {
  if (!hasFx(p, 'staticCloak') || G.time < (p.cloakNext || 0)) return;   // 정전기 망토
  p.cloakNext = G.time + 0.5;
  if (!(p.overT > 0) && p.overWait > 0) p.overWait -= 0.5 * fxLv(p, 'staticCloak');   // 다음 과부하 앞당김
  addEffect({ type: 'bolt', x: p.x, y: p.y, x2: src.x, y2: src.y, max: 0.15, color: VOLT_COLOR, r: 0 });
  applyHit(p, src, 0.5 * fxLv(p, 'staticCloak'), { fx: true, volt: true });
}

// ---------------- 질풍: 번개 돌진 ----------------
// 질풍 2개부터 회피 수치를 덮어씀 (반격 자세 등 나머지는 원래 회피 그대로)
// 2026-12-16: 회피 쿨·충전·무적은 질풍 세트 단계로만 (장신구는 안 바꿈)
function galeStat(p, key, base) {
  const t = comboTier(p, 'gale');
  if (key === 'type') return 'bolt';
  if (key === 'dist') return VOLT.dashDist + 0.5 * fxLv(p, 'boltBoots') + 1.5 * fxLv(p, 'breach');
  if (key === 'dur') return VOLT.dashDur;
  if (key === 'iframe') return base;
  if (key === 'cd') return base * (t >= 2 ? 0.85 : 1);                    // 4세트 -15%
  if (key === 'charges') return base + (t >= 4 ? 1 : 0);                  // 8세트 +1
  if (key === 'name') return '번개 돌진';
  return base;
}
function voltDashStart(p) {
  p.boltHit = new Set(); p.boltDash = true; p.boltFrom = { x: p.x, y: p.y };
  SFX.play('zap', 0.7);
  if (hasFx(p, 'afterimage')) {                                       // 번개 잔상
    const x = p.x, y = p.y;
    addEffect({ type: 'ghost', x, y, max: 1, color: VOLT_COLOR, r: 70 });
    G.delayed.push({ t: 1, fn: () => {
      voltBurstFx(x, y, 1.2, 0.4, true);
      for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= 1.2) applyHit(p, e, 0.8 * fxLv(p, 'afterimage'), { fx: true, volt: true });
    } });
  }
}
function updateVoltDash(p) {
  if (p.dodgeT > 0 && p.dodgeType === 'bolt') {
    if (Math.random() < 0.8) addEffect({ type: 'ghost', x: p.x, y: p.y, max: 0.22, color: Math.random() < 0.5 ? '#ffffff' : VOLT_COLOR, r: 80 });
    spawnParticles(p.x, p.y, { n: 2, color: ['#ffffff', VOLT_COLOR], speed: 1.5, up: 1.5, life: 0.3 });
    for (const e of G.enemies) if (!e.dead && !p.boltHit.has(e) && dist(e, p) < 0.9) {
      p.boltHit.add(e);
      bondOnDashHit(p, e);                                          // 번개 발자국 연결: 첫 적에서 연쇄 번개
      applyHit(p, e, 0.6 * (comboTier(p, 'gale') >= 3 ? 1.15 : 1), Object.assign({ fx: true, volt: true }, hasFx(p, 'breach') ? { stun: 0.5 * fxLv(p, 'breach') } : {}));   // 6세트 돌진 피해 +15%
      if (hasFx(p, 'boltStep')) {                                   // 번개 걸음: 맞은 적에게 낙뢰 3연속 (각 80%) → 마지막 낙뢰에서 근처 적에게 연쇄 1번
        const B = VOLT.boltStep;
        for (let i = 0; i < B.n; i++) G.delayed.push({ t: B.first + B.gap * i, fn: () => {
          if (e.dead) return;
          skyBoltFx(e.x, e.y, i === B.n - 1); SFX.play('zap', 0.6);
          applyHit(p, e, B.mult * fxLv(p, 'boltStep'), { fx: true, volt: true });
          if (i === B.n - 1 && !e.dead) chainLightning(p, e, fxLv(p, 'boltStep'), { mult: B.mult, jumps: 1, small: true, noFirst: true });
        } });
      }
    }
    return;
  }
  if (p.boltDash) {                                                   // 돌진 끝
    p.boltDash = false;
    if (p.boltFrom) addEffect({ type: 'bolt', x: p.boltFrom.x, y: p.boltFrom.y, x2: p.x, y2: p.y, max: 0.3, color: VOLT_COLOR, r: 0, w: 1.3 });   // 지나간 길에 번개
    if (comboTier(p, 'gale') >= 3) p.galeSpdT = 2;                     // 6세트: 돌진 후 2초 이속 +15%
    if (hasFx(p, 'counterBolt')) p.counterT = 1.5;
    if (hasFx(p, 'windCloak')) p.cloakDefT = 1;                       // 바람 망토: 1초 방어 +30 (condDef)
    if (hasFx(p, 'galeFeather') && p.boltFrom) {                      // 질풍 깃: 지나간 길에 1.5초 번개 흔적
      const tr = { x0: p.boltFrom.x, y0: p.boltFrom.y, x1: p.x, y1: p.y, until: G.time + 1.5, x: p.x, y: p.y };
      (p.voltTrails = p.voltTrails || []).push(tr);
      addEffect({ type: 'bolt', x: tr.x0, y: tr.y0, x2: tr.x1, y2: tr.y1, max: 1.5, color: VOLT_COLOR, r: 0, w: 0.8 });
    }
    if (comboTier(p, 'gale') >= 4) {                                  // 8개: 번개 착지
      skyBoltFx(p.x, p.y, true); voltBurstFx(p.x, p.y, 1.5, 0.7);
      SFX.play('zap', 1);
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= 1.5) applyHit(p, e, 1.5, { fx: true, volt: true, stun: 0.5 });
    }
  }
}

// ---------------- 뇌신의 북 [G] ----------------
function drumItem(p) { return hasFx(p, 'thunderDrum') ? ACC_BY_ID.thunder_drum : null; }
function useDrum(p) {
  if (!drumItem(p) || p.drumCd > 0 || p.dead || p.stunT > 0) return false;
  p.drumCd = VOLT.drumCd; p.drumT = VOLT.drumDur * fxLv(p, 'thunderDrum');
  addText(p, '폭풍!', '#ffffff', true, -56);
  SFX.play('zap', 1); G.shake = Math.max(G.shake || 0, 0.2);
  for (const k of [0, 0.12, 0.24]) G.delayed.push({ t: k, fn: () => { skyBoltFx(p.x + rand(-1, 1), p.y + rand(-1, 1), !k); if (!k) voltBurstFx(p.x, p.y, 2.5, 1); } });
  setMotion(p, 'charge', 0.25);
  return true;
}

// 매 프레임
function updateVolt(p, dt) {
  if (p.drumCd > 0) p.drumCd -= dt;
  if (p.dead) return;
  if (p.galeSpdT > 0) p.galeSpdT -= dt;
  if (p.counterT > 0) p.counterT -= dt;
  if (!voltOn(p)) { p.overT = 0; return; }
  updateVoltDash(p);
  const over = overOn(p);
  if (p.drumT > 0) {                                                 // 폭풍: 쿨 2배 빠르게 + 과부하 유지
    p.drumT -= dt;
    for (const sk of p.skills) if (sk.cd > 0) sk.cd -= dt;                // 2026-12-16: 회피 쿨 가속은 없앰 (회피는 질풍 세트만)
    if (over) { if (!(p.overT > 0)) startOverload(p); p.overT = Math.max(p.overT, 0.3); }
  }
  if (p.overT > 0) {
    p.overT -= dt;
    if (Math.random() < dt * 14) spawnParticles(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), { n: 1, color: ['#ffffff', '#d6c8ff'], speed: 0.6, up: 2.5, grav: 0, life: 0.4, z: 0.6, size: 2 });
    if (p.overT <= 0) endOverload(p);
  } else if (over) {
    if (p.overWait === undefined) p.overWait = overEvery(p);
    if (G.enemies.some(e => !e.dead && !e.data.totem)) p.overWait -= dt;   // 싸우는 중에만
    if (p.overWait <= 0) startOverload(p);
  }
  if (hasFx(p, 'sprint')) {                                           // 질주 본능: 3칸 이동마다 다음 평타 뇌기
    if (p.lastSx !== undefined) p.moveAcc = (p.moveAcc || 0) + Math.min(1, Math.hypot(p.x - p.lastSx, p.y - p.lastSy));
    if (p.moveAcc >= 3) { p.moveAcc -= 3; if (!p.sprintReady) { p.sprintReady = true; spawnParticles(p.x, p.y, { n: 4, color: ['#ffffff', VOLT_COLOR], speed: 1, up: 1.5, life: 0.3 }); } }
  }
  p.lastSx = p.x; p.lastSy = p.y;
  if (p.sdFrom && !(p.dodgeT > 0)) {                                   // 정전기 신발: 회피가 끝날 때 이동한 칸당 15% 방전 (작은 파란 스파크)
    const d = Math.hypot(p.x - p.sdFrom.x, p.y - p.sdFrom.y); p.sdFrom = null;
    if (d > 0.3 && hasFx(p, 'staticShoes')) {
      spawnParticles(p.x, p.y, { n: 10, color: ['#9fd8ff', '#ffffff', '#6aa8ff'], speed: 2.2, up: 1.2, size: 2, life: 0.35 });
      addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.25, color: 'rgba(160,216,255,0.8)', r: 1.5 });
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= 1.5) applyHit(p, e, 0.15 * d * fxLv(p, 'staticShoes'), { fx: true, volt: true });
    }
  }
  if (p.voltTrails && p.voltTrails.length) {                           // 질풍 깃 번개 흔적: 위에 있는 적 0.25초마다 20%
    p.voltTrails = p.voltTrails.filter(tr => G.time < tr.until);
    for (const tr of p.voltTrails) for (const e of G.enemies) {
      if (e.dead || G.time < (e.trailNext || 0)) continue;
      const k = segT(tr.x0, tr.y0, tr.x1, tr.y1, e.x, e.y), qx = tr.x0 + (tr.x1 - tr.x0) * k, qy = tr.y0 + (tr.y1 - tr.y0) * k;
      if (Math.hypot(e.x - qx, e.y - qy) <= 0.6) { e.trailNext = G.time + 0.25; applyHit(p, e, 0.2 * fxLv(p, 'galeFeather'), { fx: true, volt: true }); }
    }
  }
}
// 회피 시작 (player.js doDodge): 정전기 신발 거리 재기
function voltOnDodgeStart(p) { if (hasFx(p, 'staticShoes')) p.sdFrom = { x: p.x, y: p.y }; }
