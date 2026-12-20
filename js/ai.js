// ============================================================
// ai.js — 플레이어 오토(공격/방어/회피) + 적 AI
// ============================================================

// 나를 노리는 위협 찾기: 근접 공격 예고 or 날아오는 투사체
function findThreat(p) {
  let best = null;
  const bk = b => b.pr !== undefined ? b.pr : b.eta;   // 보스 전장 기믹은 '남은 시간 - 가는 데 걸리는 시간'으로 비교
  for (const e of G.enemies) {
    if (e.dead || e.windupT <= 0 || e.data.attackType !== 'melee' || e.stunT > 0 || e.frozenT > 0 || e.data.wolf || e.data.horror || e.data.twin || e.data.tentacler || e.data.eyepriest || e.data.spore || e.data.bloodp || e.data.splitjaw || e.data.statue || e.data.tangled || e.data.cultlead || e.data.crawler) continue;   // 늑대인간 광전사·괴생명체는 아래 wolfThreat·horrorThreat
    if (e.atkFoe && e.atkFoe.team === 'minion' && !e.data.attacks) continue;   // 망자를 노리는 공격은 무시
    if (dist(e, p) <= e.range + 0.6) {
      if (!best || e.windupT < bk(best)) best = { kind: 'melee', src: e, eta: e.windupT };
    }
  }
  for (const e of G.enemies) {                         // 창병 돌진 예고: 경로 안이면 근접처럼
    if (e.dead || !(e.windupT > 0) || !(e.data.attackType === 'lunge' || e.curAtk === 'dash')) continue;
    if (inLungePath(e, p, 0.3) && (!best || e.windupT < bk(best))) best = { kind: 'melee', src: e, eta: e.windupT };
  }
  if (G.hazards && G.hazards.some(h => h.until < G.time - 0.1)) G.hazards = G.hazards.filter(h => h.until >= G.time - 0.1);   // 끝난 장판 정리 (독 안개 장판이 안 지워져 오토가 계속 막고 서 있던 문제)
  for (const h of G.hazards || []) {                   // 보스 전장 기믹 (arena.js): 안전한 자리로 가기 / 선에서 빠지기
    if (!h.shape) continue;
    const th = arenaThreat(h, p);
    if (!th) continue;
    const pr = th.kind === 'goto' ? Math.max(0.02, th.eta - Math.hypot(th.tx - p.x, th.ty - p.y) / Math.max(0.5, p.spd) - 0.35) : th.eta;   // 가야 할 거리만큼 급함
    if (!best || pr < bk(best)) best = Object.assign(th, { pr });
  }
  for (const h of G.hazards || []) {                   // 바닥 장판 (고블린 킹 저주 낙인)
    if (h.shape || dist(h, p) > h.r + 0.4) continue;
    const eta = h.until - G.time;
    if (eta <= 0) continue;
    if (!best || eta < bk(best)) best = { kind: 'aoe', src: h, eta };
  }
  for (const e of G.enemies) {                         // 늑대인간 광전사: 부채꼴·직선·띠 = 근접처럼, 착지 원·사슬 회전 = 걸어서 빠짐
    if (!e.data.wolf && !e.data.horror && !e.data.twin && !e.data.tentacler && !e.data.eyepriest && !e.data.bloodp && !e.data.splitjaw && !e.data.statue && !e.data.tangled && !e.data.cultlead && !e.data.crawler) continue;
    const th = e.data.cultlead ? cultLeadThreat(e, p) : e.data.crawler ? crawlerThreat(e, p) : e.data.tangled ? tangledThreat(e, p) : e.data.statue ? statueThreat(e, p) : e.data.splitjaw ? sjThreat(e, p) : e.data.bloodp ? bloodpThreat(e, p) : e.data.wolf ? wolfThreat(e, p) : e.data.twin ? twinThreat(e, p) : e.data.tentacler ? tentThreat(e, p) : e.data.eyepriest ? eyeThreat(e, p) : horrorThreat(e, p);
    if (th && (!best || th.eta < bk(best))) best = th;
  }
  for (const e of G.enemies) {                         // 대드루이드 달빛 폭발 (근접처럼 막기·구르기)
    if (e.dead || !e.data.druid || !(e.windupT > 0) || e.curAtk !== 'nova') continue;
    if (dist(e, p) <= e.data.druid.nova.r + 0.5 && (!best || e.windupT < bk(best))) best = { kind: 'melee', src: e, eta: e.windupT };
  }
  for (const e of G.enemies) {                         // 고블린 킹 위엄 (근접처럼 막기·구르기)
    if (e.dead || !e.data.kingAI || !(e.windupT > 0) || e.curAtk !== 'majesty') continue;
    if (dist(e, p) <= e.data.kingAI.majesty.r + 0.5 && (!best || e.windupT < bk(best))) best = { kind: 'melee', src: e, eta: e.windupT };
  }
  for (const pr of G.projectiles) {
    if (pr.team !== 'enemy') continue;
    const rx = p.x - pr.x, ry = p.y - pr.y;
    const sp = Math.hypot(pr.vx, pr.vy) || 1;
    const along = (rx * pr.vx + ry * pr.vy) / sp;   // 진행 방향 거리
    if (along <= 0 || along > 3.5) continue;
    const perp = Math.abs(rx * pr.vy - ry * pr.vx) / sp; // 경로와의 거리
    if (perp > 0.6) continue;
    const eta = along / sp;
    if (!best || eta < bk(best)) best = { kind: 'proj', src: pr, eta, vx: pr.vx / sp, vy: pr.vy / sp };
  }
  return best;
}

function chooseTarget(p, mode) {
  let alive = G.enemies.filter(e => !e.dead && !e.submerged && !e.hidden);
  if (alive.some(e => !e.shielded)) alive = alive.filter(e => !e.shielded);
  if (alive.some(e => !heroImmortal(e))) alive = alive.filter(e => !heroImmortal(e));   // 불굴 용사는 동료부터
  if (!alive.length) return null;
  if (mode === 'atk') {
    // 가까운(4칸) 적 중 HP 낮은 놈 우선
    const near = alive.filter(e => dist(p, e) < 4);
    if (near.length) return near.reduce((a, b) => (a.hp < b.hp ? a : b));
  }
  return alive.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));
}

function bestDodgeDir(p, threat) {
  let cands;
  if (threat.kind === 'melee' || threat.kind === 'aoe') {
    const S = threat.away || threat.src;
    let d = norm(p.x - S.x, p.y - S.y);
    if (!d.l) d = norm(Math.random() - 0.5, Math.random() - 0.5);
    cands = [d, { x: -d.y, y: d.x }, { x: d.y, y: -d.x }];
  } else {
    cands = [{ x: -threat.vy, y: threat.vx }, { x: threat.vy, y: -threat.vx }];
  }
  // 벽에서 먼 쪽 선택
  let best = cands[0], bs = -1e9;
  for (const c of cands) {
    const nx = p.x + c.x * dodgeStat(p, 'dist'), ny = p.y + c.y * dodgeStat(p, 'dist');
    const s = Math.min(nx, ny, CFG.MAP_W - nx, CFG.MAP_H - ny);
    if (s > bs) { bs = s; best = c; }
  }
  return best;
}

// 범위 스킬: 사거리 안에서 주변 적이 가장 많은 대상
function bestAoeTarget(p, sk) {
  let best = null, bn = 0;
  for (const e of G.enemies) {
    if (e.dead || dist(p, e) > sk.range) continue;
    let n = 0;
    for (const o of G.enemies) if (!o.dead && dist(o, e) <= sk.aoe) n++;
    if (n > bn) { bn = n; best = e; }
  }
  return best;
}

// 오토가 공격을 알아챘는지: 공격(위협) 하나당 한 번 판정 + 알아챈 뒤 반응 시간이 지나야 막기·구르기·피하기
// 확률: 막기(근접·투사체) · 장판 피하기 · 구르기(직업·회피기 react). 못 알아채면 그 공격은 그대로 맞음 (수동보다 너무 좋던 문제)
function threatAware(p, th, mode, dt) {
  if (!th) return null;
  const A = CFG.AUTO_AWARE, key = th.kind === 'melee' ? th.src.id + '_' + th.src.atkSeq : (th.src.grp || th.src);
  // 위협마다 한 번만 굴림 — 다른 위협과 번갈아 잡혀도 다시 안 굴림
  if (!p.aw || p.aw.size > 60) p.aw = new Map();
  let r = p.aw.get(key);
  if (!r) {
    // 막기·구르기 둘 다 되는 직업(전사)은 위협마다 랜덤으로 고름 / 막기가 없으면 구르기
    const choice = th.kind === 'aoe' || th.kind === 'goto' ? 'walk' : !canHoldBlock(p) ? 'dodge' : Math.random() < A.dodgeShare ? 'dodge' : 'block';
    const ch = th.kind === 'goto' ? A.raid : th.kind === 'aoe' ? (th.src.grp && th.src.grp.curse ? A.curse : A.aoe) : choice === 'block' ? (th.kind === 'proj' ? A.blockProj : A.block) : dodgeStat(p, 'react');
    r = { seen: Math.random() < Math.min(0.95, ch + (p.autoSkill || 0)), t0: G.time, choice };
    p.aw.set(key, r);
  }
  if (G.time - r.t0 > 3) return null;                  // 3초 넘게 같은 위협이면 무시 (막기만 하고 멈춰 있지 않게)
  return r.seen && G.time - r.t0 >= A.delay ? Object.assign({}, th, { choice: r.choice }) : null;
}
function autoControl(p, dt) {
  const mode = G.mode;
  p.blocking = false;

  const alive = G.enemies.filter(e => !e.dead);
  if (!alive.length) {
    if (G.stairs) moveToward(p, G.stairs.x, G.stairs.y, dt, 0);
    return;
  }

  // 직접 누른 스킬이 사거리 밖이면 먼저 다가가서 씀 (오토 중에도)
  if (p.pendingSkill) {
    const ps = p.pendingSkill;
    if (ps.t.dead || !skillReady(p, ps.slot)) p.pendingSkill = null;
    else if (dist(p, ps.t) <= playerSkill(p, ps.slot).range) { if (tryCastSkill(p, ps.t, ps.slot) !== 'busy') p.pendingSkill = null; return; }
    else { moveToward(p, ps.t.x, ps.t.y, dt, 0); return; }
  }

  p.retargetT -= dt;
  if (!p.target || p.target.dead || p.target.hidden || p.retargetT <= 0) {
    p.target = lockOf(p) || chooseTarget(p, mode);   // 누른 적이 있으면 그 적부터
    p.retargetT = 1.0;
  }
  const t = p.target;
  const threat = threatAware(p, findThreat(p), mode, dt);   // 오토도 공격을 놓칠 수 있음 (알아챌 확률 + 반응 시간)
  if (activeItem(p) && !(p.activeCd > 0) && alive.some(e => dist(e, p) < 4)) useActive(p);
  if (drumItem(p) && !(p.drumCd > 0) && (alive.filter(e => dist(e, p) < 5).length >= 3 || alive.some(e => e.data.boss && !e.shielded && dist(e, p) < 6))) useDrum(p);   // 뇌신의 북
  if (hornItem(p) && !(p.fhornCd > 0) && (alive.filter(e => dist(e, p) < 5).length >= 3 || alive.some(e => e.data.boss && !e.shielded))) useFrostHorn(p);   // 혹한의 뿔피리
  if (p.potions > 0 && p.hp < p.maxHp * 0.35) usePotion(p);          // 회복 물약
  const ranged = CLASSES[p.cls].attackType !== 'melee';

  if (hasTrap(p) && (p.trapCd || 0) <= 0) {
    let near = null, nd = 3.5;
    for (const e of G.enemies) if (!e.dead && e.data.attackType === 'melee' && !(e.rootT > 0) && dist(p, e) < nd) { nd = dist(p, e); near = e; }
    if (near) {
      const d = norm(near.x - p.x, near.y - p.y);
      placeTrap(p, p.x + d.x * Math.min(1.2, nd * 0.5), p.y + d.y * Math.min(1.2, nd * 0.5));
    }
  }
  if (hasMolt(p) && !(p.moltCd > 0) && !(p.dodgeT > 0) && !(p.skillLockT > 0)) {   // 뱀 무희 탈피: 위협인데 회피가 쿨이거나, 근처에 적이 몰렸을 때
    const crowd = alive.filter(e => dist(e, p) < 2).length;
    if ((threat && threat.kind !== 'aoe' && threat.kind !== 'goto' && p.dodgeCd > 0 && threat.eta <= 0.35) || crowd >= 3 || (crowd >= 1 && p.hp < p.maxHp * 0.4)) { if (useMolt(p)) return; }
  }
  if (hasShield(p)) {
    // 방어 모드: 항상 켬 / 회피·공격 모드: HP 50% 아래일 때만 켬 (MP는 텔레포트·파이어볼에 아낌)
    const want = mode === 'def' ? p.mp > 0 : (p.hp / p.maxHp < 0.5 && p.mp > 10);
    toggleShield(p, want);
  }
  // 전사 장착 보조기 (버프·결투)
  const sup = supportOf(p);
  if (sup && (sup.type === 'buff' || sup.type === 'fog') && (p.supportCd || 0) <= 0) {
    const near = G.enemies.filter(e => !e.dead && dist(e, p) < 3).length;
    if (near >= 2 || (t && t.data.boss && dist(t, p) < 4)) useSupport(p);
  }
  if (sup && sup.type === 'mark' && (p.supportCd || 0) <= 0 && t && dist(t, p) <= sup.range) useSupport(p);
  if (hasStealth(p)) {
    // 스킬·은신 둘 다 준비되면 은신 → 다가가서 암습
    if (p.stealthT <= 0 && (p.stealthCd || 0) <= 0 && skillReady(p, 0) && t) { enterStealth(p); return; }
    // 방어 모드: 위협이 오면 은신으로 피함
    if (mode === 'def' && threat && enterStealth(p)) return;
    if (p.stealthT > 0 && t) {
      const sk = playerSkill(p, 0);
      if (skillReady(p, 0)) {
        if (dist(p, t) > sk.range) { moveToward(p, t.x, t.y, dt, sk.range * 0.9); return; }
        tryCastSkill(p, t, 0); return;
      }
    }
  }
  // 방어 모드: 위협 오면 막기
  if (threat && threat.kind === 'goto') {              // 보스 전장 기믹: 안전한 자리(틈·엄폐·안전지대)로 감, 멀면 구르기로 서두름
    const dx = threat.tx - p.x, dy = threat.ty - p.y, d = Math.hypot(dx, dy);
    if (d > 0.2) {
      const late = threat.eta < d / Math.max(0.5, p.spd) + 0.3;
      if (((threat.roll && threat.eta <= 0.22) || (late && d > 1.2)) && p.dodgeCd <= 0 && !(p.dodgeT > 0) && !(p.skillLockT > 0)) { const n = norm(dx, dy); doDodge(p, n.x, n.y); return; }
      moveToward(p, threat.tx, threat.ty, dt, 0.1); return;
    }
    if (t && !t.dead && dist(p, t) <= p.range + 0.3) tryBasicAttack(p, t);   // 자리에서 닿는 적만 때림
    return;
  }
  if (threat && threat.kind === 'aoe') {               // 장판: 걸어서 빠짐, 터지기 직전이면 구르기 (막고 서 있지 않음)
    if (threat.eta <= 0.25 && p.dodgeCd <= 0 && !(p.dodgeT > 0)) { const d = bestDodgeDir(p, threat); doDodge(p, d.x, d.y); return; }
    const x0 = p.x, y0 = p.y; moveAway(p, threat.away || threat.src, dt);
    if (Math.hypot(p.x - x0, p.y - y0) > 0.001) return;  // 벽에 막혀 못 움직이면 그냥 싸움
  }   // 장판은 먼저 걸어서 빠지고, 늦으면 막기·구르기
  // 구르기로 고른 위협인데 구르기가 쿨이면 막기로 (막기가 있을 때)
  const wantDodge = threat && threat.kind !== 'aoe' && (threat.choice === 'dodge' || !canHoldBlock(p)) && !(p.dodgeCd > 0 && canHoldBlock(p));
  if (threat && threat.kind !== 'aoe' && !wantDodge && canHoldBlock(p)) {
    p.blocking = true;
    p.face = faceFrom(threat.src.x - p.x, threat.src.y - p.y);
    return;
  }
  // 회피 모드: 맞기 직전에 구르기
  // 회피 모드 (도적은 방어 모드에서도 은신이 쿨이면 구르기)
  if (threat && wantDodge) {
    const tm = dodgeStat(p, 'timing');
    const timing = threat.kind === 'melee' ? tm.melee : tm.proj;
    // 텔레포트 직업은 MP를 실드용으로 25 남겨둘 때만 사용
    const tele = dodgeStat(p, 'type') === 'teleport';
    const mpOk = !tele || p.mp >= (dodgeStat(p, 'mpCost') || 0) + 25;
    if (mpOk && threat.eta <= timing && p.dodgeCd <= 0) {
      const d = bestDodgeDir(p, threat);
      doDodge(p, d.x, d.y);
      return;
    }
    if ((threat.kind === 'melee' && (p.dodgeCd > 0 || !mpOk)) || threat.kind === 'aoe') { moveAway(p, threat.away || threat.src, dt); return; }   // 못 구르면 뒤로 물러남 (장판은 걸어서라도 빠짐)   // 못 구르면 뒤로 물러남
  }

  // 원거리 직업은 방어/회피 모드에서 근접 적과 거리 유지(카이팅)
  if (ranged && mode !== 'atk') {
    let near = null, nd = 2.2;
    for (const e of alive) {
      if (e.data.attackType !== 'melee' || e.rootT > 0) continue;
      const d = dist(p, e);
      if (d < nd) { nd = d; near = e; }
    }
    if (near && p.atkCd > 0.15) { moveAway(p, near, dt); return; }
  }

  // 질풍: 번개 돌진을 공격에도 씀 — 대상을 꿰뚫고 지나가게 (수동처럼. 회피 모드에서 충전이 1개뿐이면 근처에 예고 중인 적이 없을 때만)
  if (t && !threat && galeOn(p) && p.dodgeCd <= 0 && !(p.dodgeT > 0) && !(p.skillLockT > 0) && !(p.castT > 0)) {
    const ch = dodgeStat(p, 'charges') || 1, left = ch > 1 ? (p.dodgeCharges === undefined ? ch : p.dodgeCharges) : 1;
    const calm = !G.enemies.some(e => !e.dead && e.windupT > 0 && dist(e, p) < 4);
    const d = dist(p, t), D = dodgeStat(p, 'dist');
    if ((left >= 2 || calm) && d >= 0.6 && d <= D - 0.4) { doDodge(p, t.x - p.x, t.y - p.y); return; }
  }
  // 스킬
  // 스킬 (Q → E 순서로 준비된 것 사용)
  const oathSave = hasFx(p, 'vOath') && p.hp < p.maxHp * 0.25 && !(hasFx(p, 'vHeart') && !(p.heartCd > 0)) && !p.cultForm;   // 피의 서약: HP 25% 아래면 스킬 아낌 (심장 쿨이 돌아 있으면 예외)
  for (let slot = 0; slot < p.skills.length && t && !oathSave; slot++) {
    if (!skillReady(p, slot)) continue;
    const sk = playerSkill(p, slot);
    let st = t;
    if (sk.self) { st = nearestEnemy(p, sk.range); if (!st) continue; }       // 내 주변 범위기는 적이 붙어 있을 때만
    else if (sk.aoe) st = bestAoeTarget(p, sk) || t;
    // MP 스킬은 공격 모드가 아니면 실드용 MP 25를 남길 때만 사용
    const mpOk = !sk.mpCost || mode === 'atk' || p.mp >= sk.mpCost + 40;   // 실드용 MP 40 남김
    if (mpOk && dist(p, st) <= sk.range && tryCastSkill(p, st, slot) === true) return;
  }
  // 평타
  if (t) {
    if (dist(p, t) > p.range) moveToward(p, t.x, t.y, dt, p.range * 0.9);
    else tryBasicAttack(p, t);
  }
}

// 기절·빙결로 공격 예고가 끊김
function cancelWindup(e) {
  if (e.data && e.data.hero && (e.act || e.guardT > 0)) { e.act = null; e.anim = null; e.guardT = 0; }   // 용사: 기절·빙결이면 하던 기술 끊김
  if (e.data && e.data.wolf) wolfCancel(e);
  if (e.data && e.data.bloodp) bpCancel(e);
  if (e.data && e.data.splitjaw) sjCancel(e);
  if (e.data && e.data.statue) statueCancel(e);
  if (e.data && e.data.tangled) tangledCancel(e);
  if (e.data && e.data.cultlead) cultLeadCancel(e);
  if (e.data && e.data.crawler) crawlerCancel(e);      // 엉겨 붙은 짐승: 예고 중인 공격만 끊김        // 먹힌 석상: 예고 중이면 끊김 (박힘은 그대로)          // 갈라진 늑대: 덮치기·물기 끊김            // 피의 대사제: 하던 기술 끊김 (전환은 안 끊김, 흡수면 낙인 풀림)
  if (e.data && e.data.horror) horrorCancel(e);
  if (e.data && e.data.twin) twinCancel(e);
  if (e.data && e.data.eyepriest) eyeCancel(e);        // 눈알 사제: 포자·의식 끊김 (의식이면 쿨 5초 + 문양 깨짐)
  if (e.data && e.data.tentacler) tentCancel(e);        // 살점 사슬꾼: 끌기·묶기 풀림            // 쌍두 변이체: 연타·물기 끊김 (포효는 안 끊김)        // 괴생명체: 하던 기술 끊김 (자폭은 안 끊김, 묶기는 풀림)            // 늑대인간 광전사: 하던 기술 끊김 (포효는 안 끊김)
  if (!(e.windupT > 0)) return;
  e.windupT = 0; e.curAtk = null; e.aim = null;
  e.atkCd = Math.max(e.atkCd, 0.4);
}
// ---------------- 적 AI ----------------
function updateEnemy(e, dt) {
  if (e.dead) return;
  if (e.data.spore) { updateEyeSpore(e, dt); return; }
  if (e.bpMark) { e.windupT = 0; e.curAtk = null; return; }   // 피의 대사제 제물 낙인: 꼼짝 못 함 (끌려가는 건 bloodp.js)   // 눈알 포자: 직선 비행만 (eyepriest.js)
  if (e.eyeBuffT > G.time && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * ENEMIES.wolf_eyepriest.eyepriest.ritual.regen * dt);   // 눈알 사제 의식: 초당 최대 HP 1%
  if (e.data.statue) statueResist(e, dt);
  if (e.data.tangled) tgResist(e, dt);
  if (e.data.cultlead) clResist(e, dt);
  if (e.data.crawler) crResist(e, dt);                 // 엉겨 붙은 짐승: 밀림 면역, 기절·빙결 1/3
  if (e.tgRet) return;                                 // 떨어져 나간 늑대가 보스에게 돌아가는 중 (tangled.js)              // 먹힌 석상: 밀림 면역, 기절·빙결 절반
  e.atkCd -= dt * chillMul(e) * armsAtkMul(e); e.stunT -= dt; e.hitFlash -= dt; e.swingT -= dt;   // 한기: 공격 속도 둔화
  if (e.atkAnimT > 0) e.atkAnimT -= dt;
  if (e.slowT > 0) e.slowT -= dt;
  if (e.dotT > 0) {                                   // 독: 0.5초마다 피해 (방어 무시)
    e.dotT -= dt; e.dotTick -= dt;
    if (e.dotTick <= 0) {
      e.dotTick = 0.5;
      const d = Math.max(1, Math.round(e.dotDps * 0.5));
      e.hp -= d; addText(e, String(d), '#8ee07a');
      if (e.hp <= 0) { e.hp = 0; onDeath(e, e.dotSrc); return; }
    }
  }
  if (updateBurn(e, dt)) return;
  if (e.data.cocoon) { updateCocoon(e, dt); return; }   // 살점 고치: 설치물, 부화 시계만 (cocoon.js)
  if (updateChill(e, dt)) { cancelWindup(e); return; }   // 빙결 중엔 아무것도 못 함 (풀리면 깨짐), 하던 공격 예고는 끊김
  if (e.data.totem) { updateTotem(e, dt); return; }
  if (e.data.kingAI) { updateKing(e, dt); return; }
  if (e.dive) { updateDive(e, dt); return; }          // 암살자 잠수 중 (기절·밀침 무시)
  if (e.stl) { updateStealth(e, dt); return; }        // 암살자 은신 중
  if (e.leap) { updateLeap(e, dt); return; }          // 사냥꾼 도약 중
  if (e.kbT > 0) {
    e.kbT -= dt; e.x += e.kbVx * dt; e.y += e.kbVy * dt; clampToMap(e);
  }
  if (e.lungeT > 0) { updateLunge(e, dt); return; }   // 창병 돌진 중
  if (e.chanT > 0) { e.chanT -= dt; if (e.stunT > 0) e.chanT = 0; if (!(e.chanT > 0) && e.arRestAfter) { e.arRestT = e.arRestAfter; e.arRestAfter = 0; } return; }   // 보스 전장 기믹 시전 중 (제자리)
  if (e.arRestT > 0) { e.arRestT -= dt; if (e.stunT > 0) e.arRestT = 0; return; }   // 45·50·55층: 전장 시전 끝나고 1초 뒤부터 자기 기술
  if (e.sac) { cultSacTick(e); return; }               // 광신도 번제 의식 중 (무적, 안 끊김)
  if (e.stagT > 0) { e.stagT -= dt; return; }           // 강격 8세트 보스 경직: 이동·공격 정지 (예고는 취소 안 하고 멈춰 있음)
  if (e.data.horror && (e.spawnT > 0 || (e.hact && e.hact.k === 'boom'))) { updateHorror(e, dt); return; }   // 괴생명체: 기어 나오기·자폭은 기절로 안 끊김
  if (e.stunT > 0) { cancelWindup(e); return; }
  if (e.data.horror) { updateHorror(e, dt); return; }   // 41~44층 괴생명체 (cult.js)
  if (e.data.twin) { updateTwin(e, dt); return; }
  if (e.data.tentacler) { updateTentacler(e, dt); return; }
  if (e.data.eyepriest) { updateEyepriest(e, dt); return; }   // 41층~ 눈알 사제 (eyepriest.js)   // 41층~ 살점 사슬꾼 (tentacler.js)       // 41층~ 쌍두 변이체 (twin.js)
  if (e.data.wolf) { updateWolf(e, dt); return; }
  if (e.data.bloodp) { updateBloodp(e, dt); return; }
  if (e.data.splitjaw) { updateSplitjaw(e, dt); return; }
  if (e.data.statue) { updateStatue(e, dt); return; }
  if (e.data.tangled) { updateTangled(e, dt); return; }
  if (e.data.cultlead) { updateCultLead(e, dt); return; }   // 60층 교주 (cultlead.js)
  if (e.data.crawler) { updateCrawler(e, dt); return; }     // 60층 땅을 기는 늑대 (crawler.js)   // 55층 엉겨 붙은 짐승 (tangled.js)   // 41층~ 먹힌 석상 (statue.js)   // 41층~ 갈라진 늑대 무리 (splitjaw.js)   // 50층 피의 대사제 (bloodp.js)       // 45층 늑대인간 광전사 (wolf.js)
  if (e.data.hero) { updateHero(e, dt); return; }       // 40층 용사 (hero.js)        // 기절하면 공격 예고가 끊김 (예고가 멈춘 채 남아 오토가 계속 막기만 하던 문제)
  if (e.rootT > 0) e.rootT -= dt;
  const p = G.player;
  if (p.dead) return;

  if (e.buffT > 0) e.buffT -= dt;
  if (e.data.boss) bossLogic(e, dt);
  if (e.roarAnimT > 0) { e.roarAnimT -= dt; return; }   // 전투 함성 중엔 움직이지 않음

  // 은신 중: 플레이어 대신 근처 아무 곳(추측 지점)을 노림
  const hidden = p.stealthT > 0 || p.decoyT > 0;
  if (p.decoyT > 0 && p.decoy) { if (!e.guess || e.guess.decoy !== p.decoy) e.guess = { x: p.decoy.x + rand(-0.3, 0.3), y: p.decoy.y + rand(-0.3, 0.3), decoy: p.decoy }; }   // 탈피: 허물을 노림
  else if (hidden) {
    e.guessT = (e.guessT || 0) - dt;
    if (!e.guess || e.guessT <= 0) {
      e.guess = { x: p.x + rand(-2.5, 2.5), y: p.y + rand(-2.5, 2.5) };
      clampToMap(e.guess);
      e.guessT = rand(1.5, 2.5);
    }
  } else e.guess = null;
  const foe = e.windupT > 0 && e.atkFoe && !e.atkFoe.dead ? e.atkFoe : enemyFoe(e, dt);   // 플레이어 또는 더 가까운 망자
  const T = hidden && foe === p ? e.guess : foe;     // 노리는 곳
  turnLook(e, (e.windupT > 0 && e.aim) ? e.aim : T, dt);

  if (e.windupT > 0) {
    e.windupT -= dt * chillWindMul(e);               // 한기: 예고가 길어짐
    if (!(hidden && foe === p) && !((e.data.lunge || e.curAtk === 'dash') && e.windupT < e.windupMax * 0.6) && !(e.curAtk === 'snipe' && e.windupT < e.windupMax * 0.35)) e.aim = { x: foe.x, y: foe.y };   // 창병: 예고 후반엔 방향 고정(옆으로 피할 수 있게)
    e.face = faceFrom(e.aim.x - e.x, e.aim.y - e.y);
    if (e.windupT <= 0) releaseEnemyAttack(e);
    return;
  }

  const d = dist(e, T);
  if (e.data.stealth && stealthPick(e, T, foe, d, dt)) return;     // 암살자: 은신
  if (e.data.hunter && hunterPick(e, T, foe, d, dt)) return;       // 사냥꾼: 도약·기 모아 쏘기·공중 폭격
  if (e.data.heal && druidPick(e, T, foe, d, dt)) return;          // 드루이드: 동료 치유
  if (e.data.druid && druidBossPick(e, T, foe, d, dt)) return;     // 대드루이드: 가시 덩굴밭·달빛 폭발
  if (e.data.assassin && assassinPick(e, T, foe, d, dt)) return;   // 암살자: 잠수·돌진 베기
  if (e.data.bomb) e.bombT = (e.bombT === undefined ? e.data.bomb.first : e.bombT) - dt;
  if (d <= e.range && e.atkCd <= 0) {
    e.aim = { x: T.x, y: T.y }; e.atkFoe = foe;
    if (e.data.bomb) {                                  // 독침병: 폭탄이 준비됐으면 폭탄, 아니면 독침
      const bomb = e.bombT <= 0;
      e.curAtk = bomb ? 'bomb' : null; e.windupMax = bomb ? e.data.bomb.windup : e.data.windup;
      if (bomb) e.bombT = e.data.bomb.cd;
    }
    if (e.data.attacks) {                               // 보스 공격 패턴: 가까우면 반반 확률로 휘두르기, 아니면 내려찍기
      const q = e.data.attacks.quake;
      if (q && e.quakeT === undefined) e.quakeT = q.first;
      if (q && e.quakeT <= 0) { e.curAtk = 'quake'; e.quakeT = q.cd; setMotion(e, 'charge', q.windup); SFX.play('charge'); addText(e, '!!', '#ff3a3a', true, -70); }
      else if (e.data.attacks.spin) e.curAtk = 'spin';
      else e.curAtk = d < 1.6 && Math.random() < 0.5 ? 'sweep' : 'slam';
      e.windupMax = e.data.attacks[e.curAtk].windup;
    }
    e.windupT = e.windupMax;
    e.atkSeq = (e.atkSeq || 0) + 1;
    e.atkCd = 1 / e.atkSpd + e.windupMax;
    return;
  }

  // 이동 (덫에 묶이면 제자리)
  if (e.rootT > 0) { /* 묶임 */ }
  else if (e.data.keepDist && d < e.data.keepDist) moveAway(e, T, dt * 0.8);
  else if (d > e.range * 0.9) moveToward(e, T.x, T.y, dt, e.range * 0.85);

  // 서로 겹치지 않게
  for (const o of G.enemies) {
    if (o === e || o.dead) continue;
    const dx = e.x - o.x, dy = e.y - o.y, dd = Math.hypot(dx, dy);
    const minD = 0.7 * ((e.data.size + o.data.size) / 2);
    if (dd > 0 && dd < minD) {
      e.x += dx / dd * (minD - dd) * 0.5; e.y += dy / dd * (minD - dd) * 0.5;
    }
  }
  clampToMap(e);
}

// 적이 바라보는 방향(등 뒤 판정용): 목표 쪽으로 천천히 돌아감
function turnLook(e, T, dt) {
  const want = Math.atan2(T.y - e.y, T.x - e.x);
  if (e.lookA === undefined) e.lookA = want;
  let diff = want - e.lookA;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const maxTurn = 5 * dt;
  e.lookA += clamp(diff, -maxTurn, maxTurn);
  e.look = { x: Math.cos(e.lookA), y: Math.sin(e.lookA) };
}

function releaseEnemyAttack(e) {
  const p = G.player;
  e.lastAtk = e.curAtk || null;
  e.swingT = 0.18;
  startAttackAnim(e);
  const at = e.data.attackType;
  const A = e.aim || p;                               // 노린 곳 (은신 중이면 추측 지점)
  if (e.curAtk === 'dash') {                          // 암살자 돌진 베기: 창병 돌진과 같은 방식 (경로 모두 타격)
    const L = e.data.assassin.dash, d = norm(A.x - e.x, A.y - e.y);
    e.lungeCfg = L; e.lungeT = L.dur; e.lungeV = { x: d.x * L.dist / L.dur, y: d.y * L.dist / L.dur }; e.lungeHit = new Set();
    e.atkAnimT = SPRITE_ANIMS.lizard_assassin_boss.attack2.dur;
    SFX.play('swing'); SFX.play('roll', 0.6); hitStop(0.03);
    spawnParticles(e.x, e.y, { n: 12, color: ['#c8c8c0', '#9aa8a0', '#8ff0e0'], speed: 2, up: 1 });
    return;
  }
  if (e.curAtk === 'ambush') { ambushStrike(e); return; }
  if (e.curAtk === 'snipe') { hunterSnipe(e, A); return; }
  if (e.curAtk === 'rain') { hunterRain(e); return; }
  if (e.curAtk === 'heal') { druidHeal(e); return; }
  if (e.curAtk === 'thorns') { druidThorns(e); return; }
  if (e.curAtk === 'nova') { druidNova(e); return; }
  if (at === 'vine') { thornMark(e, A.x, A.y, e.data.vine); return; }
  if (at === 'orb') { druidOrbs(e, A); return; }
  if (at === 'melee' && e.curAtk && e.data.attacks) { bossMelee(e, A); return; }
  if (e.curAtk === 'bomb') { throwPoisonBomb(e, A); e.curAtk = null; return; }
  if (at === 'dart') {                                 // 독침: 빠른 직선 침, 맞으면 중독
    const d = norm(A.x - e.x, A.y - e.y), sp = e.data.projSpeed;
    SFX.play('arrow', 0.6);
    fireProjectile(e, { vx: d.x * sp, vy: d.y * sp, speed: sp, mult: 1, kind: 'dart', color: '#8aff5a', size: 5, life: 1.2, hitOpt: { poison: e.data.poison } });
    return;
  }
  if (at === 'lunge') {                               // 돌진 찌르기: 겨눈 방향으로 실제로 달려 나감
    const L = e.data.lunge, d = norm(A.x - e.x, A.y - e.y);
    e.lungeT = L.dur; e.lungeV = { x: d.x * L.dist / L.dur, y: d.y * L.dist / L.dur }; e.lungeHit = new Set();
    SFX.play('swing'); hitStop(0.02);
    spawnParticles(e.x, e.y, { n: 8, color: ['#c8b89a', '#a89878'], speed: 1.5, up: 1 });
    return;
  }
  if (at === 'melee') {
    addEffect({ type: 'slash', x: e.x + (A.x - e.x) * 0.6, y: e.y + (A.y - e.y) * 0.6, max: 0.18, color: '#ff8a8a', r: 0.6 });
    // 은신 중이면 노린 곳 근처(1칸)에 있어야 맞음
    const F = e.atkFoe && e.atkFoe.team === 'minion' && !e.atkFoe.dead ? e.atkFoe : p;   // 망자를 노렸으면 망자를 때림
    const inReach = dist(e, F) <= e.range + 0.4 && (F !== p || !(p.stealthT > 0 || p.decoyT > 0) || dist(p, A) <= 1.0);
    if (inReach) applyHit(e, F, 1);
  } else {
    const d = norm(A.x - e.x, A.y - e.y);
    const sp = e.data.projSpeed;
    SFX.play(at === 'arrow' ? 'arrow' : 'magic');
    fireProjectile(e, {
      vx: d.x * sp, vy: d.y * sp, speed: sp, mult: 1, kind: at,
      color: at === 'arrow' ? '#d9c38a' : '#7dff6a', size: at === 'arrow' ? 6 : 8, life: 2.5,
    });
  }
}

// 독 폭탄: 노린 자리로 포물선 → 떨어질 자리에 원 예고 → 터지며 피해 + 독 안개
function throwPoisonBomb(e, A) {
  const B = e.data.bomb, x = clamp(A.x, 0.6, CFG.MAP_W - 0.6), y = clamp(A.y, 0.6, CFG.MAP_H - 0.6);
  addEffect({ type: 'lob', x, y, x0: e.x, y0: e.y, x1: x, y1: y, max: B.flight });
  const hz = { x, y, r: B.r, until: G.time + B.flight, dur: B.flight, bomb: true }; G.hazards.push(hz);
  SFX.play('swing');
  G.delayed.push({ t: B.flight, fn: () => {
    G.hazards = G.hazards.filter(h => h !== hz);
    addEffect({ type: 'explosion', x, y, max: 0.4, color: '#8aff5a', r: B.r });
    spawnParticles(x, y, { n: 16, color: ['#8aff5a', '#4a8a2a', '#c8ffa0', '#333'], speed: 2.5, up: 3 });
    G.shake = Math.max(G.shake || 0, 0.12); SFX.play('boom', 0.5);
    const p = G.player;
    if (!p.dead && dist(p, { x, y }) <= B.r + 0.15) applyHit(e, p, B.mult, { poison: e.data.poison });
    for (const m of p.minions || []) if (!m.dead && dist(m, { x, y }) <= B.r + 0.15) applyHit(e, m, B.mult);
    G.clouds = G.clouds || [];
    const c = { x, y, r: B.cloudR, t: 0, max: B.cloud, src: e, poison: e.data.poison, seed: Math.random() * 6 };
    G.clouds.push(c);
    G.hazards.push({ x, y, r: B.cloudR, until: G.time + B.cloud, cloud: c });   // 오토가 안개 밖으로 걸어 나감
  } });
}
// 독 안개·중독 (플레이어): 안개 안에 있으면 중독이 계속 갱신됨, 중독은 0.5초마다 방어 무시 피해
function updatePoison(dt) {
  const p = G.player;
  G.clouds = (G.clouds || []).filter(c => (c.t += dt) < c.max);
  for (const c of G.clouds) if (!p.dead && dist(p, c) <= c.r && !(p.invulnT > 0)) poisonPlayer(p, c.src, c.poison);
  if (p.rootT > 0) p.rootT -= dt;                    // 덩굴 묶임
  if (p.poisonT > 0 && !p.dead) {
    p.poisonT -= dt; p.poisonTick = (p.poisonTick || 0.5) - dt;
    if (p.poisonTick <= 0) {
      p.poisonTick = 0.5;
      const d = Math.max(1, Math.round(p.poisonDps * 0.5 * (p.blocking ? 0.5 : 1)));
      p.hp -= d; addText(p, String(d), '#8ee07a');
      if (Math.random() < 0.5) spawnParticles(p.x, p.y, { n: 2, color: ['#8aff5a', '#4a8a2a'], speed: 0.4, up: 1.5, life: 0.5 });
      if (p.hp <= 0) { p.hp = 0; onDeath(p, p.poisonSrc); }
    }
  }
}
function poisonPlayer(p, src, P) {
  if (!P || !src) return;
  if (!(p.poisonT > 0)) { p.poisonTick = 0.5; addText(p, '중독', '#8ee07a', false, -30); }
  p.poisonT = Math.max(p.poisonT || 0, P.dur); p.poisonDps = src.atk * P.pct; p.poisonSrc = src;
}

// 창병 돌진: 지나가는 길에 닿은 모두(플레이어·망자)를 한 번씩 맞힘
function updateLunge(e, dt) {
  const L = e.lungeCfg || e.data.lunge, st = Math.min(dt, e.lungeT);
  e.lungeT -= dt;
  const ox = e.x, oy = e.y;
  e.x += e.lungeV.x * st; e.y += e.lungeV.y * st; clampToMap(e); resolveObstacles(e, 0.35);
  const moved = Math.hypot(e.x - ox, e.y - oy), want = Math.hypot(e.lungeV.x, e.lungeV.y) * st;
  if (want > 0.01 && moved < want * 0.2) {             // 벽·장애물에 막히면 멈춤
    e.lungeT = Math.min(e.lungeT, 0.02);
    const pil = L.pillarStun && G.map && G.map.obstacles.find(o => o.type === 'rockpillar' && Math.hypot(o.x - e.x, o.y - e.y) < o.r + 0.9);
    if (pil) {                                          // 홉고블린 돌진이 돌기둥에 부딪힘 → 기절
      e.stunT = L.pillarStun; cancelWindup(e); addText(e, '기둥 충돌!', '#ffd23f', true, -60);
      G.shake = Math.max(G.shake || 0, 0.5); SFX.play('quake', 0.9); hitStop(0.08);
      spawnParticles(pil.x, pil.y, { n: 24, color: ['#8a8278', '#6a635a', '#a8a090'], speed: 3.5, up: 4, size: 5 });
      addEffect({ type: 'crack', x: e.x, y: e.y, max: 1, color: 'rgba(30,20,10,0.8)', lines: makeCrack(7, 1) });
    }
  }
  if (Math.random() < 0.6) spawnParticles(e.x, e.y, { n: 1, color: ['#c8b89a'], speed: 0.5, up: 0.6, life: 0.4 });
  const p = G.player, r = L.w + 0.3;
  const touch = u => { const t = segT(ox, oy, e.x, e.y, u.x, u.y); return Math.hypot(u.x - (ox + (e.x - ox) * t), u.y - (oy + (e.y - oy) * t)) <= r; };
  if (!p.dead && !e.lungeHit.has(p) && touch(p)) { e.lungeHit.add(p); applyHit(e, p, L.mult); addEffect({ type: 'slash', x: p.x, y: p.y, max: 0.18, color: '#ff8a8a', r: 0.6 }); }
  for (const m of p.minions || []) if (!m.dead && !e.lungeHit.has(m) && touch(m)) { e.lungeHit.add(m); applyHit(e, m, L.mult); }
  if (e.lungeT <= 0 || e.stunT > 0) { e.lungeT = 0; e.lungeHit = null; e.lungeCfg = null; }   // 완벽 막기로 기절하면 멈춤
}
function segT(ax, ay, bx, by, px, py) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; return l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; }
// 창병 예고 경로 안에 있는지 (오토 회피·막기용)
function lungeCfgOf(e) { return e.curAtk === 'dash' && e.data.assassin ? e.data.assassin.dash : e.data.lunge; }
function inLungePath(e, u, pad) {
  const L = lungeCfgOf(e), A = e.aim || u, d = norm(A.x - e.x, A.y - e.y);
  const t = segT(e.x, e.y, e.x + d.x * L.dist, e.y + d.y * L.dist, u.x, u.y);
  return Math.hypot(u.x - (e.x + d.x * L.dist * t), u.y - (e.y + d.y * L.dist * t)) <= L.w + 0.3 + (pad || 0);
}

// 보스 근접 패턴 판정 (홉고블린): 내려찍기 = 앞쪽 원 / 휘두르기 = 주변 부채꼴
function bossMelee(e, A) {
  const p = G.player, at = e.data.attacks[e.curAtk], d = norm(A.x - e.x, A.y - e.y);
  const hidden = (p.stealthT > 0 || p.decoyT > 0) && dist(p, A) > 1.2;
  if (e.curAtk === 'quake') {                         // 기 모아 내려찍기: 큰 충격 + 맵 곳곳 낙석
    const c = { x: e.x + d.x * at.dist, y: e.y + d.y * at.dist };
    addEffect({ type: 'crack', x: c.x, y: c.y, max: 1.4, color: 'rgba(20,12,6,0.95)', lines: makeCrack(12, at.r * 1.3) });
    for (const k of [0, 0.1, 0.2]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: c.x, y: c.y, max: 0.5, color: '#ffb070', r: at.r * (1 + k * 3) }) });
    spawnParticles(c.x, c.y, { n: 40, color: ['#6a5436', '#8a7050', '#3a2a18', '#a89070'], speed: 4.5, up: 6, size: 5, life: 0.9 });
    G.shake = 0.6; hitStop(0.08); SFX.play('quake');
    addText(e, '지진!', '#ffb070', true, -70);
    if (!hidden && dist(p, c) <= at.r + 0.2) applyHit(e, p, at.mult);
    hitMinionsIn(e, m => dist(m, c) <= at.r + 0.2, at.mult);
    for (let i = 0; i < at.rocks; i++) {                // 맵 곳곳 무작위 낙석 (떨어질 자리에 그림자 원 먼저)
      const x = rand(0.8, CFG.MAP_W - 0.8), y = rand(0.8, CFG.MAP_H - 0.8), delay = 0.15 + Math.random() * at.rockSpread;
      G.delayed.push({ t: delay, fn: () => {
        addEffect({ type: 'rockfall', x, y, max: at.rockWarn, r: at.rockR, seed: Math.random() * 6 });
        G.delayed.push({ t: at.rockWarn, fn: () => {
          G.shake = Math.max(G.shake || 0, 0.12); SFX.play('rock');
          addEffect({ type: 'crack', x, y, max: 0.6, color: 'rgba(30,20,10,0.8)', lines: makeCrack(5, at.rockR) });
          spawnParticles(x, y, { n: 14, color: ['#7a7268', '#5a534b', '#a89c8c'], speed: 2.5, up: 3.5, size: 4 });
          if (!e.dead && dist(G.player, { x, y }) <= at.rockR + 0.2) applyHit(e, G.player, at.rockMult);
        } });
      } });
    }
  } else if (e.curAtk === 'slam') {
    const c = { x: e.x + d.x * at.dist, y: e.y + d.y * at.dist };
    addEffect({ type: 'crack', x: c.x, y: c.y, max: 0.8, color: 'rgba(30,20,10,0.9)', lines: makeCrack(8, at.r) });
    addEffect({ type: 'ring', x: c.x, y: c.y, max: 0.35, color: '#ffb070', r: at.r });
    spawnParticles(c.x, c.y, { n: 22, color: ['#6a5436', '#8a7050', '#3a2a18'], speed: 3, up: 4, size: 4 });
    G.shake = Math.max(G.shake || 0, 0.25); SFX.play('rock');
    if (!hidden && dist(p, c) <= at.r + 0.2) applyHit(e, p, at.mult);
    hitMinionsIn(e, m => dist(m, c) <= at.r + 0.2, at.mult);
  } else {
    const ang = Math.atan2(d.y, d.x);
    addEffect({ type: 'cone', x: e.x, y: e.y, ang, spread: at.arc * Math.PI / 180, r: at.r, max: 0.3, color: 'rgba(255,240,220,0.8)' });
    G.shake = Math.max(G.shake || 0, 0.12);
    const v = norm(p.x - e.x, p.y - e.y);
    const inArc = v.x * d.x + v.y * d.y >= Math.cos(at.arc / 2 * Math.PI / 180);
    if (!hidden && dist(p, e) <= at.r && inArc) {
      applyHit(e, p, at.mult);
      if (!(p.invulnT > 0) && !p.blocking) { p.x += v.x * at.kb * kbMul(p); p.y += v.y * at.kb * kbMul(p); clampToMap(p); }   // 밀려남 (막으면 버팀, 굳건한 서리면 절반)
    }
    hitMinionsIn(e, m => { const w = norm(m.x - e.x, m.y - e.y); return dist(m, e) <= at.r && w.x * d.x + w.y * d.y >= Math.cos(at.arc / 2 * Math.PI / 180); }, at.mult);
  }
}

function bossLogic(e, dt) {
  const b = e.data;
  if (e.quakeT > 0 && !(e.windupT > 0)) e.quakeT -= dt;
  // 전투 함성 (홉고블린): 주변 고블린과 자신 강화
  if (b.warcry && !(e.windupT > 0)) {
    const w = b.warcry;
    if (e.roarT === undefined) e.roarT = w.first;
    e.roarT -= dt;
    if (e.roarT <= 0) {
      e.roarT = w.cd; e.roarAnimT = w.anim; SFX.play('warcry');
      addText(e, '전투 함성!', '#ff5a3a', true, -60);
      G.delayed.push({ t: 0.5, fn: () => {
        if (e.dead) return;
        G.shake = Math.max(G.shake || 0, 0.3);
        for (const k of [0, 0.15, 0.3]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#ff5a3a', r: w.radius * 0.5 }) });
        for (const o of G.enemies) if (!o.dead && !o.data.totem && dist(o, e) <= w.radius) {
          o.buffT = w.dur; o.buffAtk = w.atk; o.buffSpd = w.spd;
          addText(o, '격노', '#ff7a5a', false, -30);
        }
      } });
    }
  }
  // 치유의 토템: 살아 있는 토템이 없을 때만 설치 (동시에 1개)
  if (b.totemCd) {
    if (e.totemT === undefined) e.totemT = b.totemFirst;
    const alive = e.totem && !e.totem.dead;
    if (!alive) e.totemT -= dt;
    if (!alive && e.totemT <= 0) {
      e.totemT = b.totemCd;
      const p = G.player, d = norm(e.x - p.x, e.y - p.y);      // 샤먼 옆(플레이어 기준 좌우 한쪽, 살짝 뒤)에 설치
      const side = Math.random() < 0.5 ? 1 : -1;
      const t = createEnemy('heal_totem', G.floor);
      t.x = e.x - d.y * side * 2.5 + d.x * 0.5; t.y = e.y + d.x * side * 2.5 + d.y * 0.5; clampToMap(t);
      t.spawnT = t.data.spawnDur; t.healT = t.data.healTick; t.owner = e;
      e.totem = t; G.enemies.push(t);
      e.atkAnimT = 0.6; e.swingT = 0.3;
      addText(e, '치유의 토템!', '#6dff8a', true, -40);
      spawnParticles(t.x, t.y, { n: 14, color: ['#5a4428', '#3a2a18', '#6dff8a'], speed: 2, up: 3 });
    }
  }
  // 소환
  b.summon.forEach((s, i) => {
    if (!e.summoned[i] && e.hp / e.maxHp <= s.at) {
      e.summoned[i] = true;
      addText(e, b.summonText || '나와라, 고블린들!', '#ff9f43', true, -40);
      for (let k = 0; k < s.n; k++) {
        const m = createEnemy(s.type, G.floor);
        m.x = e.x + rand(-1.5, 1.5); m.y = e.y + rand(-1.5, 1.5);
        clampToMap(m); m.summon = true;   // 소환몹: 골드 없음
        G.enemies.push(m);
        addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#c06bff', r: 0.8 });
      }
    }
  });
}

// 치유의 토템: 움직이지 않고, 1초마다 주변 아군 지속 회복
function updateTotem(t, dt) {
  const d = t.data;
  if (t.owner && t.owner.dead) { t.hp = 0; onDeath(t, null); return; }   // 샤먼이 쓰러지면 같이 부서짐
  if (t.spawnT > 0) { t.spawnT -= dt; return; }
  t.healT -= dt;
  if (t.healT > 0) return;
  t.healT = d.healTick;
  let any = false;
  for (const o of G.enemies) {
    if (o.dead || o === t || o.data.totem || dist(o, t) > d.healRadius || o.hp >= o.maxHp) continue;
    const amt = Math.max(1, Math.round(o.maxHp * d.healPct * (o.data.boss ? d.bossHealMul : 1)));
    o.hp = Math.min(o.maxHp, o.hp + amt);
    addText(o, '+' + amt, '#6dff8a', false, -10);
    spawnParticles(t.x, t.y, { n: 3, color: ['#6dff8a', '#c8ffd0'], speed: 0.5, up: 2, grav: 0, life: 0.6, toward: o });
    any = true;
  }
  if (any) addEffect({ type: 'ring', x: t.x, y: t.y, max: 0.5, color: 'rgba(109,255,138,0.5)', r: d.healRadius });
}

// ============================================================
// 고블린 킹 (20층): 왕좌에서 움직이지 않음. 지팡이를 들어(공격 시트 앞 14장) 마법·호령
// ============================================================
function updateKing(e, dt) {
  const K = e.data.kingAI, p = G.player;
  e.face = 1; e.stunT = 0; e.kbT = 0; e.slowT = 0; e.rootT = 0;      // 기절·밀침·둔화에 안 걸림
  if (e.curseT === undefined) { e.curseT = K.curse.first; e.summonT = K.summon.first; e.majT = 0; }
  // 2페이즈: 근위병 소환 + 근위병이 살아 있는 동안 보호막
  if (!e.phase2 && e.hp / e.maxHp <= K.phase2.at) {
    e.phase2 = true; e.guards = [];
    addText(e, '근위대! 나를 지켜라!', '#ffd23f', true, -110);
    G.shake = Math.max(G.shake || 0, 0.3); SFX.play('warcry');
    const put = (type, x, y) => {                         // 알현실 사방(벽 쪽)에서 금빛 연기와 함께 등장
      const g = createEnemy(type, G.floor);
      g.x = x; g.y = y; clampToMap(g); resolveObstacles(g, 0.35); g.summon = true;
      G.enemies.push(g);
      addEffect({ type: 'puff', x: g.x, y: g.y, max: 0.5, color: '#ffd23f', r: type === 'hob_guard' ? 1.1 : 0.8 });
      spawnParticles(g.x, g.y, { n: 10, color: ['#ffd23f', '#fff2b0', '#c9a23a'], speed: 1.8, up: 3 });
      return g;
    };
    // 사방: 위·아래 벽, 입구 쪽(오른쪽), 왕좌 쪽 양 구석 — 섞어서 한 명씩 다른 곳에서
    const W = CFG.MAP_W, Hh = CFG.MAP_H;
    const spots = [[4.5, 0.9], [8.5, 0.9], [12, 1.2], [4.5, Hh - 0.9], [8.5, Hh - 0.9], [12, Hh - 1.2], [W - 0.9, Hh * 0.35], [W - 0.9, Hh * 0.65]]
      .sort(() => Math.random() - 0.5)
      .sort((a, b) => (dist(p, { x: a[0], y: a[1] }) < 2.5) - (dist(p, { x: b[0], y: b[1] }) < 2.5));   // 플레이어 바로 옆은 뒤로
    let si = 0;
    for (let k = 0; k < K.phase2.guards; k++) { const [x, y] = spots[si++ % spots.length]; e.guards.push(put(K.phase2.guard, x, y)); }   // 근위대장: 살아 있는 동안 보호막
    for (const [type, cnt] of K.phase2.escort || []) for (let k = 0; k < cnt; k++) { const [x, y] = spots[si++ % spots.length]; put(type, x, y); }
  }
  const sh = !!(e.guards && e.guards.some(g => !g.dead));
  if (e.shielded && !sh) { addText(e, '보호막이 깨졌다!', '#ffd23f', true, -110); addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#ffd23f', r: 2 }); }
  e.shielded = sh;
  if (p.dead) return;
  const cdm = e.phase2 ? K.phase2.cdMul : 1;
  e.curseT -= dt; e.summonT -= dt; e.majT -= dt;
  if (e.windupT > 0) { e.windupT -= dt; if (e.windupT <= 0) kingRelease(e); return; }
  if (e.atkAnimT > 0) return;                                        // 지팡이 내리는 중
  const d = dist(e, p);
  const cast = (kind, w) => { e.curAtk = kind; e.windupT = e.windupMax = w; e.aim = { x: p.x, y: p.y }; };
  if (e.majT <= 0 && d < K.majesty.near) { cast('majesty', K.majesty.windup); e.majT = K.majesty.cd * cdm; addText(e, '!!', '#ff3a3a', true, -110); SFX.play('charge'); }
  else if (e.summonT <= 0) { cast('summon', K.summon.windup); e.summonT = K.summon.cd * cdm; }
  else if (e.curseT <= 0) { cast('curse', K.curse.windup); e.curseT = K.curse.cd * cdm; }
}

function kingRelease(e) {
  const K = e.data.kingAI, p = G.player;
  startAttackAnim(e); e.swingT = 0.2;
  if (e.curAtk === 'curse') {                          // 저주 낙인: 그 순간 플레이어 자리에 차례로
    const C = K.curse, n = e.phase2 ? C.marks2 : C.marks;
    SFX.play('magic');
    const grp = { curse: true };                        // 한 번 시전한 낙인들은 오토가 한 번에 알아챔(하나씩 따로 굴리면 거의 다 피함)
    for (let i = 0; i < n; i++) G.delayed.push({ t: i * C.gap, fn: () => {
      if (e.dead) return;
      const pl = G.player, x = clamp(pl.x + rand(-0.3, 0.3), 0.5, CFG.MAP_W - 0.5), y = clamp(pl.y + rand(-0.3, 0.3), 0.5, CFG.MAP_H - 0.5);
      addEffect({ type: 'curse', x, y, max: C.warn, r: C.r });
      const hz = { x, y, r: C.r, until: G.time + C.warn, grp }; G.hazards.push(hz);
      G.delayed.push({ t: C.warn, fn: () => {
        G.hazards = G.hazards.filter(h => h !== hz);
        addEffect({ type: 'explosion', x, y, max: 0.35, color: '#9a5aff', r: C.r });
        spawnParticles(x, y, { n: 12, color: ['#9a5aff', '#6dff8a', '#2a1a3a'], speed: 2.5, up: 3 });
        SFX.play('boom', 0.5);
        if (!e.dead && dist(G.player, { x, y }) <= C.r + 0.15) applyHit(e, G.player, C.mult);
      } });
    } });
  } else if (e.curAtk === 'summon') {                  // 왕의 호령: 맵 뒤쪽 가장자리에서 부하 입장
    addText(e, '호령! 나의 병사들이여!', '#ff9f43', true, -110);
    G.shake = Math.max(G.shake || 0, 0.2); SFX.play('warcry');
    for (const [type, cnt] of K.summon.list) for (let k = 0; k < cnt; k++) {
      const m = createEnemy(type, G.floor);
      if (G.map && G.map.throne) { m.x = rand(3, CFG.MAP_W - 2); m.y = Math.random() < 0.5 ? 0.8 : CFG.MAP_H - 0.8; }   // 알현실: 양옆 벽에서
      else if (Math.random() < 0.5) { m.x = rand(1, CFG.MAP_W - 1); m.y = 0.8; } else { m.x = 0.8; m.y = rand(1, CFG.MAP_H - 1); }
      m.summon = true; G.enemies.push(m);
      addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#ff9f43', r: 0.8 });
    }
  } else if (e.curAtk === 'majesty') {                 // 왕좌의 위엄: 주변 충격파 + 밀쳐냄
    const M = K.majesty;
    for (const k of [0, 0.1, 0.2]) G.delayed.push({ t: k, fn: () => addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#ffd23f', r: M.r * (0.5 + k * 2.5) }) });
    G.shake = Math.max(G.shake || 0, 0.4); hitStop(0.06); SFX.play('quake');
    if (dist(p, e) <= M.r + 0.2) {
      applyHit(e, p, M.mult);
      if (!(p.invulnT > 0) && !p.blocking) { const v = norm(p.x - e.x, p.y - e.y); p.x += v.x * M.kb * kbMul(p); p.y += v.y * M.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
    }
    hitMinionsIn(e, m => dist(m, e) <= M.r + 0.2, M.mult);
  }
}

// ---------------- 25층 보스: 리자드맨 암살자 ----------------
// 패턴 고르기: 잠수(쿨마다) → 돌진 베기(떨어져 있을 때) → 붙으면 회전 베기(기본 공격 흐름)
function assassinPick(e, T, foe, d, dt) {
  const S = e.data.assassin, p = G.player, enr = e.hp / e.maxHp <= 0.5;
  if (e.diveCd === undefined) e.diveCd = S.dive.first;
  if (e.dashCd === undefined) e.dashCd = S.dash.first;
  e.diveCd -= dt; e.dashCd -= dt;
  if (e.atkCd > 0.2) return false;
  if (e.diveCd <= 0 && foe === p && !p.dead) {         // 잠수는 물에서만: 물 위면 바로, 아니면 가까운 물로 걸어감
    const face = faceFrom(p.x - e.x, p.y - e.y), sp = shiftedPos(e, SPRITE_ANIMS.lizard_assassin_boss.dive.shift, face);
    if (!hasWater() || (isWater(e.x, e.y) && isWater(sp.x, sp.y))) { startDive(e); e.diveCd = enr ? S.dive.cd2 : S.dive.cd; return true; }
    const w = nearestWater(e.x, e.y, 0.9);
    if (w && dist(e, w) < 7) { moveToward(e, w.x, w.y, dt, 0.05); return true; }
  }
  if (e.dashCd <= 0 && d >= S.dash.min && d <= S.dash.max) {
    e.curAtk = 'dash'; e.aim = { x: T.x, y: T.y }; e.atkFoe = foe;
    e.windupMax = e.windupT = S.dash.windup; e.atkSeq = (e.atkSeq || 0) + 1;
    e.atkCd = 1 / e.atkSpd + e.windupMax; e.dashCd = enr ? S.dash.cd2 : S.dash.cd;
    addText(e, '!', '#ff3a3a', true, -60);
    return true;
  }
  if (e.dashCd <= 0 && d < S.dash.min) { moveAway(e, T, dt); clampToMap(e); return true; }   // 너무 붙어 있으면 뒤로 빠졌다가 돌진
  return false;
}
// 화면 가로 px(시트 기준) → 맵 좌표 이동 (잠수·튀어나오기 시트는 물보라 기준이라 시작·끝에 위치를 옮겨 맞춤)
function shiftedPos(e, px, face) {
  const sc = SPRITE_H[e.kind] / (SPRITES[e.kind] ? SPRITES[e.kind].height : 235);
  const a = px * sc * (face || e.face) / (CFG.TILE_W / 2), q = { x: e.x + a / 2, y: e.y - a / 2 };
  clampToMap(q); return q;
}
function shiftByPx(e, px) { const q = shiftedPos(e, px); e.x = q.x; e.y = q.y; }
// 늪 물 (25층 큰 늪 등): 암살자는 물에서만 잠수하고, 물속으로만 다니며, 물에서 튀어나옴
function hasWater() { return !!(G.map && G.map.pools && G.map.pools.length); }
function isWater(x, y) { return !!(G.map && G.map.poolAt && G.map.poolAt(x, y)); }
function nearestWater(x, y, inset) {                  // inset: 물가에서 이만큼 안쪽 (칸 단위로 대충)
  if (!hasWater()) return { x, y };
  const M = G.map;
  if (!M.waterPts) { M.waterPts = []; for (let i = 0.25; i < CFG.MAP_W; i += 0.25) for (let j = 0.25; j < CFG.MAP_H; j += 0.25) if (M.poolAt(i, j)) M.waterPts.push({ x: i, y: j }); }
  let best = null, bd = 1e9;
  for (const q of M.waterPts) {
    if (inset && !(M.poolAt(q.x + inset, q.y) && M.poolAt(q.x - inset, q.y) && M.poolAt(q.x, q.y + inset) && M.poolAt(q.x, q.y - inset))) continue;
    const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = q; }
  }
  return best || (inset ? nearestWater(x, y, 0) : null);
}
function startDive(e) {
  const S = e.data.assassin.dive, p = G.player;
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  e.dive = { ph: 'down', t: 0 }; e.windupT = 0; e.curAtk = null;
  shiftByPx(e, SPRITE_ANIMS.lizard_assassin_boss.dive.shift);   // 물보라 자리 = 실제 위치
  SFX.play('roll');
  addText(e, '잠수', '#8ff0ff', true, -60);
}
function updateDive(e, dt) {
  const S = e.data.assassin.dive, p = G.player, D = e.dive, enr = e.hp / e.maxHp <= 0.5;
  D.t += dt; e.stunT = 0; e.kbT = 0; e.lungeT = 0;
  if (D.ph === 'down') {
    if (D.t > S.down * 0.45 && !e.submerged) {
      e.submerged = true;
      spawnParticles(e.x, e.y, { n: 22, color: ['#bff6ff', '#6fd6ee', '#ffffff'], speed: 3, up: 4, life: 0.7 });
      SFX.play('ice', 0.5);
    }
    if (D.t >= S.down) { D.ph = 'under'; D.t = 0; }
  } else if (D.ph === 'under') {
    if (p.target === e) p.target = null;
    const goal = hasWater() ? nearestWater(p.x, p.y, 0.5) : p;   // 물속으로만: 플레이어에게 가장 가까운 물
    if (!p.dead && goal) { const d = norm(goal.x - e.x, goal.y - e.y), st = Math.min(d.l, S.chase * dt); e.x += d.x * st; e.y += d.y * st; }   // 물결이 쫓아옴 (장애물 무시)
    if (Math.random() < 0.25) spawnParticles(e.x, e.y, { n: 1, color: ['#bff6ff'], speed: 0.4, up: 0.8, life: 0.4 });
    if (D.t >= (enr ? S.under2 : S.under)) {
      const w = hasWater() ? nearestWater(p.x, p.y, 0.5) : p;
      D.ph = 'warn'; D.t = 0; D.x = w.x; D.y = w.y;
      D.hz = { x: D.x, y: D.y, r: S.r, until: G.time + S.warn, dur: S.warn, splash: true }; G.hazards.push(D.hz);
      SFX.play('charge', 0.6);
    }
  } else if (D.ph === 'warn') {
    e.x += (D.x - e.x) * Math.min(1, dt * 10); e.y += (D.y - e.y) * Math.min(1, dt * 10);
    if (D.t >= S.warn) { e.x = D.x; e.y = D.y; D.ph = 'up'; D.t = 0; D.hit = false; G.hazards = G.hazards.filter(h => h !== D.hz); }
  } else if (D.ph === 'up') {
    if (!D.hit && D.t >= S.hitAt) {                   // 튀어나오며 베기
      D.hit = true; e.submerged = false;
      addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.45, color: '#bff6ff', r: S.r });
      addEffect({ type: 'whirl', x: e.x, y: e.y, max: 0.3, color: '#8ff0e0', r: S.r });
      spawnParticles(e.x, e.y, { n: 36, color: ['#bff6ff', '#6fd6ee', '#ffffff', '#3aa8c8'], speed: 4.5, up: 6, size: 4, life: 0.9 });
      G.shake = Math.max(G.shake || 0, 0.35); hitStop(0.06); SFX.play('swing'); SFX.play('boom', 0.4);
      if (!p.dead && dist(p, e) <= S.r + 0.2) {
        applyHit(e, p, S.mult);
        const v = norm(p.x - e.x, p.y - e.y);
        if (!(p.invulnT > 0) && !p.blocking) { p.x += v.x * S.kb * kbMul(p); p.y += v.y * S.kb * kbMul(p); clampToMap(p); }
      }
      hitMinionsIn(e, m => dist(m, e) <= S.r + 0.2, S.mult);
    }
    if (D.t >= S.up) {
      shiftByPx(e, SPRITE_ANIMS.lizard_assassin_boss.emerge.shift);   // 끝 자세(몸) 자리로
      e.dive = null; e.submerged = false; e.atkCd = 0.5;
      if (enr) e.dashCd = 0;                          // 2페이즈: 튀어나오자마자 돌진 베기
    }
  }
}

// ---------------- 30층 보스 리자드맨 사냥꾼 (data.hunter) ----------------
function hunterPick(e, T, foe, d, dt) {
  const H = e.data.hunter, p = G.player, enr = e.hp / e.maxHp <= 0.5;
  if (e.leapCd === undefined) { e.leapCd = 0; e.snipeCd = H.snipe.first; e.rainCd = H.rain.first; }
  e.leapCd -= dt; e.snipeCd -= dt; e.rainCd -= dt;
  if (e.atkCd > 0.25 || foe !== p || p.dead) return false;
  if (e.leapCd <= 0 && d < H.leap.near) {                // 붙으면 확률로 뒤로 도약
    if (Math.random() < H.leap.chance) { startLeap(e, p); e.leapCd = H.leap.cd; return true; }
    e.leapCd = H.leap.recheck;
  }
  if (e.rainCd <= 0) {                                   // 공중 폭격
    e.curAtk = 'rain'; e.windupT = e.windupMax = H.rain.windup; e.aim = { x: p.x, y: p.y }; e.atkFoe = p;
    e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + H.rain.windup; e.rainCd = enr ? H.rain.cd2 : H.rain.cd;
    addText(e, '!', '#ff9f43', true, -70); return true;
  }
  if (e.snipeCd <= 0 && d <= H.snipe.len - 1) {   // 기 모아 쏘기 (거리 조건 없음, 2026-12-08)
    e.curAtk = 'snipe'; e.windupT = e.windupMax = H.snipe.windup; e.aim = { x: p.x, y: p.y }; e.atkFoe = p;
    e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + H.snipe.windup; e.snipeCd = enr ? H.snipe.cd2 : H.snipe.cd;
    addText(e, '!!', '#ff3a3a', true, -70); SFX.play('charge', 0.6); return true;
  }
  return false;
}
function startLeap(e, p) {
  const L = e.data.hunter.leap, base = Math.atan2(e.y - p.y, e.x - p.x);
  let best = null;
  for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {   // 뒤쪽으로, 막히면 옆으로 틀어서
    const a = base + da, q = { x: clamp(e.x + Math.cos(a) * L.dist, 0.8, CFG.MAP_W - 0.8), y: clamp(e.y + Math.sin(a) * L.dist, 0.8, CFG.MAP_H - 0.8) };
    if (!best || dist(q, p) > dist(best, p) + 0.5) best = q;
    if (dist(q, p) > L.dist * 0.9) break;
  }
  e.leap = { t: 0, x0: e.x, y0: e.y, x1: best.x, y1: best.y };
  e.face = faceFrom(p.x - e.x, p.y - e.y);
  SFX.play('roll', 0.7);
  spawnParticles(e.x, e.y, { n: 12, color: ['#c8b89a', '#a89878', '#8a7a5a'], speed: 2, up: 1.5 });
}
function updateLeap(e, dt) {
  const L = e.data.hunter.leap, Q = e.leap; Q.t += dt; e.stunT = 0; e.kbT = 0; e.windupT = 0;
  const k = clamp(Q.t / L.dur, 0, 1), s = k * k * (3 - 2 * k);
  e.x = Q.x0 + (Q.x1 - Q.x0) * s; e.y = Q.y0 + (Q.y1 - Q.y0) * s;
  if (Q.t >= L.dur) {
    e.leap = null; resolveObstacles(e, 0.45); e.atkCd = 0.3;
    spawnParticles(e.x, e.y, { n: 14, color: ['#c8b89a', '#a89878', '#bff6ff'], speed: 2.2, up: 1.5 });
    SFX.play('rock', 0.4);
    const H = e.data.hunter; if (e.snipeCd > 0.6) e.snipeCd = Math.min(e.snipeCd, 0.6);   // 도약 뒤엔 곧 기 모아 쏘기
  }
}
function hunterSnipe(e, A) {
  const S = e.data.hunter.snipe, d = norm(A.x - e.x, A.y - e.y);
  e.curAtk = null;
  SFX.play('arrow'); SFX.play('swing', 0.6); hitStop(0.03); G.shake = Math.max(G.shake || 0, 0.12);
  addEffect({ type: 'flash', x: e.x + d.x * 0.8, y: e.y + d.y * 0.8, max: 0.15, color: '#fff6d0', r: 0.8 });
  fireProjectile(e, { vx: d.x * S.speed, vy: d.y * S.speed, speed: S.speed, mult: S.mult, kind: 'arrow', color: '#fff2b0', size: 10, life: S.len / S.speed + 0.1 });
}
function hunterRain(e) {
  const R = e.data.hunter.rain, p = G.player, enr = e.hp / e.maxHp <= 0.5, n = enr ? R.n2 : R.n;
  e.curAtk = null;
  SFX.play('arrow');
  addEffect({ type: 'skyarrow', x: e.x, y: e.y, max: 0.5 });
  for (let i = 0; i < n; i++) {
    let x = p.x, y = p.y;
    if (i) { const a = Math.random() * Math.PI * 2, r = rand(1.6, 3); x += Math.cos(a) * r; y += Math.sin(a) * r; }   // 2페이즈: 하나 더 (근처 아무 곳)
    x = clamp(x, 0.6, CFG.MAP_W - 0.6); y = clamp(y, 0.6, CFG.MAP_H - 0.6);
    const hz = { x, y, r: R.r, start: G.time + R.warn, until: G.time + R.warn + R.dur, dur: R.warn, rain: true }; G.hazards.push(hz);
    for (let t = R.warn; t < R.warn + R.dur; t += R.tick) G.delayed.push({ t, fn: () => {
      for (let k = 0; k < 7; k++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R.r; addEffect({ type: 'rainarrow', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, max: 0.22 }); }
      if (Math.random() < 0.5) SFX.play('arrow', 0.3);
      if (e.dead) return;
      if (!p.dead && dist(p, { x, y }) <= R.r + 0.1) applyHit(e, p, R.mult);
      hitMinionsIn(e, m => dist(m, { x, y }) <= R.r + 0.1, R.mult);
    } });
    G.delayed.push({ t: R.warn + R.dur, fn: () => { G.hazards = G.hazards.filter(h => h !== hz); } });
  }
}

// ---------------- 31층~ 리자드맨 드루이드 · 35층 보스 대드루이드 ----------------
// 덩굴 가시: 노린 자리에 초록 원 → 가시가 솟아 원 안 모두(플레이어·망자) 피해 + 플레이어는 잠깐 묶임 (구르기로 풀림)
function thornMark(e, x, y, V, grp) {
  x = clamp(x, 0.5, CFG.MAP_W - 0.5); y = clamp(y, 0.5, CFG.MAP_H - 0.5);
  const hz = { x, y, r: V.r, until: G.time + V.warn, dur: V.warn, thorn: true, grp }; G.hazards.push(hz);
  SFX.play('magic', 0.4);
  G.delayed.push({ t: V.warn, fn: () => {
    G.hazards = G.hazards.filter(h => h !== hz);
    if (e.dead && !e.data.boss) return;
    addEffect({ type: 'thornburst', x, y, max: 0.6, r: V.r, seed: Math.random() * 6 });
    spawnParticles(x, y, { n: 12, color: ['#6ad05a', '#3a8a2a', '#a8f07a', '#6a4a2a'], speed: 2.4, up: 3, size: 2 });
    SFX.play('rock', 0.45);
    const p = G.player;
    if (!p.dead && dist(p, { x, y }) <= V.r + 0.15) {
      const inv = p.invulnT > 0;
      applyHit(e, p, V.mult);
      if (!inv && !p.dead) rootPlayer(p, V.root * (p.blocking ? 0.5 : 1));
    }
    hitMinionsIn(e, m => dist(m, { x, y }) <= V.r + 0.15, V.mult);
  } });
}
function rootPlayer(p, t) {
  if (!(t > 0)) return;
  if (!(p.rootT > 0)) addText(p, '묶임', '#8ee07a', false, -30);
  p.rootT = Math.max(p.rootT || 0, t);
}
// 드루이드: 다친 동료가 있으면 치유 (지팡이 들기 → 발밑 마법진)
function druidPick(e, T, foe, d, dt) {
  const H = e.data.heal;
  if (e.healCd === undefined) e.healCd = H.first;
  e.healCd -= dt;
  if (e.healCd > 0 || e.atkCd > 0.3) return false;
  const hurt = G.enemies.some(o => !o.dead && !o.data.totem && !o.hidden && dist(o, e) <= H.r && o.hp < o.maxHp * H.below);
  if (!hurt) { e.healCd = 0.8; return false; }
  e.healCd = H.cd;
  e.curAtk = 'heal'; e.windupT = e.windupMax = H.windup; e.aim = { x: e.x, y: e.y }; e.atkFoe = foe;
  e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + H.windup;
  addText(e, '치유', '#8ee07a', false, -60);
  return true;
}
function druidHeal(e) {
  const H = e.data.heal; e.curAtk = null;
  addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.5, color: '#8ef07a', r: H.r });
  SFX.play('magic', 0.6);
  for (const o of G.enemies) if (!o.dead && !o.data.totem && dist(o, e) <= H.r && o.hp < o.maxHp) {
    const v = Math.round(Math.min(o.maxHp - o.hp, o.maxHp * H.pct * (o.data.boss ? 0.5 : 1)));   // 보스는 절반
    if (v <= 0) continue;
    o.hp += v; addText(o, '+' + v, '#8ef07a', false, -40);
    spawnParticles(o.x, o.y, { n: 8, color: ['#a8f07a', '#6ad05a', '#ffffff'], speed: 0.6, up: 2.4, grav: -0.5, life: 0.9, z: 0.4 });
  }
}
// 대드루이드
function druidBossPick(e, T, foe, d, dt) {
  const D = e.data.druid, p = G.player, enr = e.hp / e.maxHp <= 0.5;
  if (e.thornCd === undefined) { e.thornCd = D.thorns.first; e.novaCd = D.nova.first; }
  e.thornCd -= dt; e.novaCd -= dt;
  if (e.atkCd > 0.25 || foe !== p || p.dead) return false;
  if (e.novaCd <= 0 && d <= D.nova.near) {              // 붙어 있으면 달빛 폭발
    e.curAtk = 'nova'; e.windupT = e.windupMax = D.nova.windup; e.aim = { x: e.x, y: e.y }; e.atkFoe = p;
    e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + D.nova.windup; e.novaCd = enr ? D.nova.cd2 : D.nova.cd;
    addText(e, '!!', '#ff7ab0', true, -80); SFX.play('charge', 0.6); return true;
  }
  if (e.thornCd <= 0) {                                 // 가시 덩굴밭
    e.curAtk = 'thorns'; e.windupT = e.windupMax = D.thorns.windup; e.aim = { x: p.x, y: p.y }; e.atkFoe = p;
    e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + D.thorns.windup; e.thornCd = enr ? D.thorns.cd2 : D.thorns.cd;
    addText(e, '!', '#8ef07a', true, -80); return true;
  }
  return false;
}
function druidThorns(e) {
  const C = e.data.druid.thorns, n = e.hp / e.maxHp <= 0.5 ? C.marks2 : C.marks, grp = { curse: true };
  e.curAtk = null;
  for (let i = 0; i < n; i++) G.delayed.push({ t: i * C.gap, fn: () => {
    if (e.dead) return;
    const pl = G.player; thornMark(e, pl.x + rand(-0.3, 0.3), pl.y + rand(-0.3, 0.3), C, grp);
  } });
}
function druidOrbs(e, A) {
  const O = e.data.druid.orb, n = e.hp / e.maxHp <= 0.5 ? O.n2 : O.n, base = Math.atan2(A.y - e.y, A.x - e.x);
  SFX.play('magic');
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * O.spread;
    fireProjectile(e, { vx: Math.cos(a) * O.speed, vy: Math.sin(a) * O.speed, speed: O.speed, mult: O.mult, kind: 'bolt', color: '#9ff0d8', size: 9, life: 2.6 });
  }
}
function druidNova(e) {
  const N = e.data.druid.nova, p = G.player;
  e.curAtk = null;
  addEffect({ type: 'druidnova', x: e.x, y: e.y, max: 0.7, r: N.r, seed: Math.random() * 6 });
  spawnParticles(e.x, e.y, { n: 26, color: ['#ffffff', '#ffd0e8', '#bff6e8'], speed: 5, up: 3, size: 2, life: 0.6 });
  SFX.play('boom', 0.8); hitStop(0.04); G.shake = Math.max(G.shake || 0, 0.25);
  if (!p.dead && dist(e, p) <= N.r + 0.2) {
    applyHit(e, p, N.mult);
    const v = norm(p.x - e.x, p.y - e.y);
    if (!(p.invulnT > 0) && !p.blocking) { p.x += v.x * N.kb * kbMul(p); p.y += v.y * N.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
  }
  hitMinionsIn(e, m => dist(m, e) <= N.r + 0.2, N.mult);
}

// ---------------- 리자드맨 암살자 은신 (일반 몹·보스 공용, data.stealth) ----------------
// 연기로 사라짐(fade) → 눈빛만 보이며 빠르게 다가옴(hide, 무적·안 노려짐) → 플레이어 등 뒤에 나타남(appear) → 짧은 예고 후 기습 베기
function stealthPick(e, T, foe, d, dt) {
  const S = e.data.stealth, p = G.player;
  if (e.stlCd === undefined) e.stlCd = S.first;
  e.stlCd -= dt;
  if (e.stlCd > 0 || foe !== p || p.dead || p.stealthT > 0 || p.decoyT > 0 || e.rootT > 0 || e.dive) return false;
  if (d < S.min) return false;
  e.stlCd = (e.hp / e.maxHp <= 0.5 && S.cd2) ? S.cd2 : S.cd;
  const away = norm(p.x - e.x, p.y - e.y);
  e.stl = { ph: 'out', t: 0, dx: away.l > 0.01 ? away.x : 1, dy: away.l > 0.01 ? away.y : 0 };   // 사라진 쪽의 반대편(플레이어 등 뒤)으로 나타남
  SFX.play('roll', 0.5);
  spawnParticles(e.x, e.y, { n: 14, color: ['#3a2048', '#6a3a8a', '#1a1020'], speed: 1.2, up: 2, life: 0.8 });
  return true;
}
function updateStealth(e, dt) {
  const S = e.data.stealth, p = G.player, st = e.stl;
  st.t += dt; e.stunT = 0; e.kbT = 0; e.windupT = 0;
  if (st.ph === 'out') {
    if (st.t > S.fade * 0.5) e.hidden = true;         // 반쯤 사라지면 노려지지 않음 (맞기는 함)
    if (st.t >= S.fade) { st.ph = 'hide'; st.t = 0; }
  } else if (st.ph === 'hide') {
    if (p.target === e) p.target = null;
    // 사라진 쪽 반대편 = 플레이어 등 뒤 0.9칸 자리로 빠르게
    const back = { x: p.x + st.dx * 0.9, y: p.y + st.dy * 0.9 };
    clampToMap(back);
    const v = norm(back.x - e.x, back.y - e.y), stp = Math.min(v.l, e.spd * S.spd * dt);
    e.x += v.x * stp; e.y += v.y * stp; e.face = faceFrom(p.x - e.x, p.y - e.y);
    if (Math.random() < dt * 10) spawnParticles(e.x + rand(-0.2, 0.2), e.y + rand(-0.2, 0.2), { n: 1, color: ['#2a1838', '#4a2a60'], speed: 0.3, up: 0.8, grav: 0, life: 0.6, z: 0.3 });
    if (st.t >= S.hide || (v.l < 0.15 && st.t > 0.5)) { st.ph = 'in'; st.t = 0; SFX.play('roll', 0.4); }
  } else if (st.ph === 'in') {
    if (st.t >= S.appear) {
      e.stl = null; e.hidden = false;
      e.face = faceFrom(p.x - e.x, p.y - e.y);
      e.curAtk = 'ambush'; e.windupT = e.windupMax = S.windup; e.aim = { x: p.x, y: p.y }; e.atkFoe = p;
      e.atkSeq = (e.atkSeq || 0) + 1; e.atkCd = 1 / e.atkSpd + S.windup;
      addText(e, '!', '#ff3a3a', true, -60);
      spawnParticles(e.x, e.y, { n: 16, color: ['#3a2048', '#6a3a8a', '#1a1020'], speed: 2, up: 2, life: 0.6 });
    }
  }
}
function ambushStrike(e) {
  const S = e.data.stealth, p = G.player;
  e.curAtk = null;
  addEffect({ type: 'whirl', x: e.x, y: e.y, max: 0.28, color: '#c8f0ff', r: S.r });
  SFX.play('swing'); hitStop(0.03);
  if (!p.dead && dist(e, p) <= S.r + 0.2) {
    applyHit(e, p, S.mult);
    const v = norm(p.x - e.x, p.y - e.y);
    if (S.kb && !(p.invulnT > 0) && !p.blocking) { p.x += v.x * S.kb * kbMul(p); p.y += v.y * S.kb * kbMul(p); clampToMap(p); }
  }
  hitMinionsIn(e, m => dist(m, e) <= S.r + 0.2, S.mult);
}

// ---------------- 고블린 동굴 기믹: 떨어지는 종유석 (6~19층, 알현실 빼고) ----------------
// 몇 초마다 1~3개: 대부분 플레이어 근처, 나머지는 맵 아무 곳. 그림자 원이 진해지며 종유석이 떨어짐 → 원 안 모두(적·망자 포함) 피해
function updateCaveFall(dt) {
  const C = CFG.CAVE_FALL, n = G.floor, p = G.player;
  if (FLOOR_THEME(n) !== 'cave' || !G.map || G.map.layout === 'throne' || G.state !== 'play' || p.dead) return;
  if (!G.enemies.some(e => !e.dead && !e.data.totem)) return;      // 다 잡으면 멈춤
  const t = clamp((n - 6) / 13, 0, 1);
  if (G.caveFallT === undefined || G.caveFallFloor !== n) { G.caveFallT = C.first; G.caveFallFloor = n; G.caveRock = null; }
  G.caveFallT -= dt;
  if (G.caveFallT > 0) return;
  G.caveFallT = (C.cdA + (C.cdB - C.cdA) * t) * rand(0.8, 1.2);
  if (!G.caveRock) { const g = createEnemy('goblin', n); G.caveRock = { team: 'enemy', kind: 'stalactite', atk: g.atk, crit: 0, data: {} }; }
  const cnt = 1 + Math.floor((n - 6) / 5), warn = C.warnA + (C.warnB - C.warnA) * t;
  for (let k = 0; k < cnt; k++) {
    let x, y;
    if (k === 0 || Math.random() < C.near) { x = p.x + rand(-1.6, 1.6); y = p.y + rand(-1.6, 1.6); if (Math.random() < 0.35) { x = p.x; y = p.y; } }
    else { x = rand(1, CFG.MAP_W - 1); y = rand(1, CFG.MAP_H - 1); }
    x = clamp(x, 0.6, CFG.MAP_W - 0.6); y = clamp(y, 0.6, CFG.MAP_H - 0.6);
    const delay = k * 0.25;
    G.delayed.push({ t: delay, fn: () => {
      addEffect({ type: 'rockfall', x, y, max: warn, r: C.r, seed: Math.random() * 6, spike: true });
      const hz = { x, y, r: C.r, until: G.time + warn }; G.hazards.push(hz);
      SFX.play('rock', 0.25);
      G.delayed.push({ t: warn, fn: () => {
        G.hazards = G.hazards.filter(h => h !== hz);
        if (G.floor !== n) return;
        G.shake = Math.max(G.shake || 0, 0.14); SFX.play('rock', 0.7);
        addEffect({ type: 'crack', x, y, max: 0.7, color: 'rgba(30,20,10,0.8)', lines: makeCrack(6, C.r) });
        spawnParticles(x, y, { n: 16, color: ['#7a7268', '#5a534b', '#a89c8c', '#cfc6b0'], speed: 2.6, up: 3.5, size: 4 });
        G.decals.push({ x, y, r: C.r * 0.8, t: 2.5, max: 2.5 });
        const pl = G.player, R = C.r + 0.2;
        if (!pl.dead && dist(pl, { x, y }) <= R) applyHit(G.caveRock, pl, C.mult);
        for (const m of pl.minions || []) if (!m.dead && dist(m, { x, y }) <= R) applyHit(G.caveRock, m, C.mult);
        for (const e of G.enemies) {                    // 적도 맞음 (최대 HP 비율, 보스는 조금)
          if (e.dead || e.submerged || e.data.totem || dist(e, { x, y }) > R + 0.1 * e.data.size) continue;
          const d = Math.max(1, Math.round(e.maxHp * (e.data.boss ? C.bossPct : C.enemyPct)));
          e.hp -= d; e.hitFlash = 0.12; addText(e, String(d), '#d8cfc0');
          if (!e.data.boss) e.stunT = Math.max(e.stunT || 0, 0.5);
          if (e.hp <= 0) { e.hp = 0; onDeath(e, pl); }
        }
      } });
    } });
  }
}

// ---------------- 20층 알현실 기믹: 보물 더미 금화 폭탄 ----------------
// 보물 더미가 차례로 들썩이며 빛남(예고) → 금화 주머니가 포물선으로 날아감, 떨어질 자리에 금색 원 → 터지며 원 안 모두(킹 빼고) 피해
function updateThroneTreasure(dt) {
  const C = CFG.THRONE_COIN, p = G.player;
  if (!G.map || G.map.layout !== 'throne' || G.state !== 'play' || p.dead) return;
  const king = G.enemies.find(e => e.data.kingAI && !e.dead);
  if (!king) return;
  const piles = G.map.obstacles.filter(o => o.type === 'treasure' || o.type === 'goldmound').flatMap(o => o.type === 'goldmound' ? [o, o] : [o]);   // 금화산은 두 번 차례
  if (!piles.length) return;
  if (G.coinT === undefined || G.coinFloor !== G.floor) { G.coinT = C.first; G.coinFloor = G.floor; G.coinPile = 0; G.coinSrc = null; }
  G.coinT -= dt;
  if (G.coinT > 0) return;
  const enr = king.hp / king.maxHp <= 0.5;
  G.coinT = (enr ? C.cd2 : C.cd) * rand(0.85, 1.15);
  if (!G.coinSrc) { const g = createEnemy('goblin', G.floor); G.coinSrc = { team: 'enemy', kind: 'coin', atk: g.atk, crit: 0, data: {} }; }
  const pile = piles[G.coinPile++ % piles.length];
  pile.shakeT = C.shake;                                 // 들썩이며 빛남
  SFX.play('loot', 0.35);
  const n = enr ? C.n2 : C.n;
  for (let k = 0; k < n; k++) {
    G.delayed.push({ t: C.shake + k * C.gap, fn: () => {
      if (G.floor !== 20 || G.state === 'victory') return;
      const near = k === 0 || Math.random() < C.near;
      const x = clamp(near ? p.x + rand(-1.4, 1.4) : rand(1.5, CFG.MAP_W - 1.5), 0.8, CFG.MAP_W - 0.8), y = clamp(near ? p.y + rand(-1.4, 1.4) : rand(1.5, CFG.MAP_H - 1.5), 0.8, CFG.MAP_H - 0.8);
      addEffect({ type: 'lob', coin: true, x, y, x0: pile.x, y0: pile.y, x1: x, y1: y, max: C.flight });
      const hz = { x, y, r: C.r, until: G.time + C.flight, dur: C.flight, coin: true }; G.hazards.push(hz);
      spawnParticles(pile.x, pile.y, { n: 6, color: ['#ffd23f', '#ffe9a0', '#c9962a'], speed: 1.5, up: 3, life: 0.5 });
      SFX.play('swing', 0.4);
      G.delayed.push({ t: C.flight, fn: () => {
        G.hazards = G.hazards.filter(h => h !== hz);
        if (G.floor !== 20) return;
        addEffect({ type: 'ring', x, y, max: 0.35, color: '#ffd23f', r: C.r });
        addEffect({ type: 'explosion', x, y, max: 0.35, color: '#ffd23f', r: C.r });
        spawnParticles(x, y, { n: 22, color: ['#ffd23f', '#ffe9a0', '#c9962a', '#fff6c8'], speed: 3, up: 4.5, size: 4, life: 0.9 });
        G.shake = Math.max(G.shake || 0, 0.12); SFX.play('boom', 0.35); SFX.play('loot', 0.25);
        const R = C.r + 0.2, pl = G.player;
        if (!pl.dead && dist(pl, { x, y }) <= R) applyHit(G.coinSrc, pl, C.mult);
        for (const m of pl.minions || []) if (!m.dead && dist(m, { x, y }) <= R) applyHit(G.coinSrc, m, C.mult);
        for (const e of G.enemies) {                      // 부하도 맞음 (킹은 자기 보물이라 안 맞음)
          if (e.dead || e.data.kingAI || e.data.totem || dist(e, { x, y }) > R + 0.1 * e.data.size) continue;
          const d = Math.max(1, Math.round(e.maxHp * C.enemyPct * (e.data.boss ? 0.3 : 1)));
          e.hp -= d; e.hitFlash = 0.12; addText(e, String(d), '#ffd23f');
          if (e.hp <= 0) { e.hp = 0; onDeath(e, pl); }
        }
      } });
    } });
  }
}
