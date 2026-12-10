// ============================================================
// player.js — 플레이어 공통 행동(이동/평타/스킬/회피/막기) + 수동 조작
// ============================================================

// ---------------- 장착 (회피기·보조기) / 계열 ----------------
function supportOf(p) { return p.loadout && p.loadout.support ? SUPPORTS[p.loadout.support] : null; }
// 누르고 있는 막기를 쓰는 상태인지 (다른 직업은 고유 보조기가 있으면 막기 없음)
function canHoldBlock(p) {
  if (hasStealth(p) || hasShield(p) || hasTrap(p) || hasMolt(p)) return false;
  const s = supportOf(p);
  return !s || s.type === 'hold';
}
function perfectOf(p) {
  const s = supportOf(p);
  const base = s ? s.perfect : CLASSES[p.cls].perfectBlock;
  if (!base) return null;
  return { window: base.window + 0.05 * archCount(p, 'w_shield'), stun: base.stun };
}
// 장착한 기술 중 해당 계열 기술 수 (Q·E·회피·보조)
function archCount(p, archId) {
  if (!p.loadout) return 0;
  let n = 0;
  for (const id of [p.skills[0].id, p.skills[1].id, p.loadout.dodge, p.loadout.support]) {
    const a = ABIL_ARCH[id]; if (a && a.id === archId) n++;
  }
  return n;
}
// 플레이어가 주는 피해 배율 (버프·광기·연격·결투)
function playerDmgMul(p, tgt) {
  let m = 1;
  if (p.buffT > 0) m *= 1 + (p.hp / p.maxHp <= 0.5 ? p.buffLowAtk : p.buffAtk);
  const bz = archCount(p, 'w_berserk');
  if (bz) m *= 1 + (1 - p.hp / p.maxHp) * 0.15 * bz;
  const gl = archCount(p, 'w_glad');
  if (gl && p.combo) m *= 1 + p.combo * 0.01 * gl;
  if (p.markT > 0 && p.markTarget === tgt) m *= 1 + SUPPORTS.duel.dmgUp;
  if (p.talBoss && tgt && tgt.data && tgt.data.boss) m *= 1.15;   // 특성(공격 20)
  return m * accDmgMul(p, tgt);
}
// 플레이어가 받는 피해 배율 (철옹성·결투·돌파)
function playerTakenMul(p, src) {
  let m = 1 - 0.05 * archCount(p, 'w_shield');
  if (p.markT > 0 && p.markTarget === src) m *= 1 - SUPPORTS.duel.dmgDown;
  if (p.dashGuardT > 0) m *= 1 - (dodgeStat(p, 'guard') || 0);
  if (p.talTaken) m *= 0.92;   // 특성(방어 10)
  return m * accTakenMul(p, src);
}
// 보조기 사용 (buff·mark: 눌러서 사용)
function useSupport(p) {
  const s = supportOf(p);
  if (!s || s.type === 'hold' || (p.supportCd || 0) > 0 || p.stunT > 0) return false;
  if (s.type === 'buff') {
    p.buffT = s.dur; p.buffAtk = s.atk; p.buffLowAtk = s.lowHpAtk; p.buffSpd = s.spd;
    addText(p, s.name + '!', '#ff9f43', true, -40);
    addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.5, color: '#ff9f43', r: 1.6 });
  } else if (s.type === 'mark') {
    let t = (typeof Input !== 'undefined' && Input.hoverEnemy) || p.target;
    if (!t || t.dead || dist(p, t) > s.range) t = nearestEnemy(p, s.range);
    if (!t) { addText(p, '대상 없음', '#aaa', false, -40); return false; }
    p.markTarget = t; p.markT = s.dur;
    addText(t, '결투!', '#d6a03a', true, -40);
  }
  p.supportCd = s.cd * (1 - 0.05 * archCount(p, 'w_basic'));
  return true;
}

// 스킬 슬롯: p.skills = [{ id, lv, cd }, ...]  (0 = Q, 1 = E)
function playerSkill(p, slot) { return SKILLS[p.skills[slot || 0].id]; }
function skillLvMul(p, slot) { return (1 + SKILL_LV.dmg * (p.skills[slot || 0].lv - 1)) * (1 + (p.skillDmg || 0)); }
function skillCdOf(p, slot) {
  return SKILLS[p.skills[slot || 0].id].cd * (1 - SKILL_LV.cd * (p.skills[slot || 0].lv - 1)) * (1 - 0.05 * archCount(p, 'w_basic')) * (1 - (p.cdRed || 0));
}
function skillReady(p, slot) { return p.skills[slot || 0].cd <= 0; }

// 늪 물웅덩이: 들어가면 느려짐 (리자드맨은 물에 익숙해서 그대로)
function poolMul(u) {
  if (!G.map || !G.map.poolAt || (u.kind && u.kind.startsWith('lizard'))) return 1;
  const pl = G.map.poolAt(u.x, u.y);
  if (pl && u.team === 'player' && Math.random() < 0.06) spawnParticles(u.x, u.y, { n: 1, color: ['#a8d8c8', '#e8fff8'], speed: 0.6, up: 1.2, life: 0.35 });
  return pl ? (pl.slow || CFG.POOL_SLOW) : 1;
}
function moveToward(u, tx, ty, dt, stopDist) {
  if (u.team === 'player' && u.rootT > 0) return false;   // 덩굴에 묶임
  const d = norm(tx - u.x, ty - u.y);
  if (d.l <= (stopDist || 0.05)) return true;
  const sp = u.spd * (u.chill > 0 ? chillMul(u) : 1) * (u.team === 'player' ? voltSpdMul(u) : 1) * (u.buffT > 0 ? 1 + (u.buffSpd || 0) : 1) * (u.fangT > 0 ? 1.1 : 1) * (u.team === 'player' && blazeOn(u) ? 1.1 : 1) * (u.blocking ? CFG.BLOCK.moveMul : 1) * (u.stealthT > 0 ? stealthStat(u, 'moveMul') : 1) * (u.slowT > 0 ? u.slowMul : 1) * poolMul(u) * dt;
  const step = Math.min(sp, d.l - (stopDist || 0));
  const m = steerAround(u, d.x, d.y);                 // 앞에 장애물이 있으면 옆으로 비켜 감
  u.x += m.x * step; u.y += m.y * step;
  u.face = faceFrom(d.x, d.y);
  clampToMap(u);
  return false;
}
// 장애물 피해 가기: 앞쪽 1.6칸 안의 장애물이 진로를 막으면 트인 쪽으로 방향을 틂 (맵 가장자리 쪽은 피함)
function steerAround(u, dx, dy) {
  if (!G.map || !G.map.obstacles.length) return { x: dx, y: dy };
  let sx = 0, sy = 0;
  const px = -dy, py = dx, M = 0.9;
  for (const o of G.map.obstacles) {
    if (o.throne) continue;                               // 왕좌(고블린 킹)는 피하지 않고 다가감
    const rx = o.x - u.x, ry = o.y - u.y, ahead = rx * dx + ry * dy;
    if (ahead <= 0 || ahead > 1.6 + o.r) continue;
    const lat = rx * px + ry * py, R = o.r + 0.34;
    if (Math.abs(lat) >= R) continue;
    let side = lat > 0 ? -1 : 1;                          // 장애물 반대쪽으로
    if (u.steerO === o) side = u.steerSide;               // 같은 장애물이면 같은 쪽 유지 (흔들림 방지)
    const tx = u.x + px * side * 1.2, ty = u.y + py * side * 1.2;
    if (tx < M || ty < M || tx > CFG.MAP_W - M || ty > CFG.MAP_H - M) side = -side;   // 가장자리 쪽이면 반대로
    u.steerO = o; u.steerSide = side;
    const w = (R - Math.abs(lat)) / R * 2.2 * (1.3 - ahead / (1.6 + o.r));
    sx += px * side * w; sy += py * side * w;
  }
  return norm(dx + sx, dy + sy);
}

function moveAway(u, from, dt) {
  const d = norm(u.x - from.x, u.y - from.y);
  let dx = d.x, dy = d.y;
  // 벽에 붙으면 옆으로 미끄러지기
  const nx = u.x + dx * 0.5, ny = u.y + dy * 0.5;
  if (nx < 1 || nx > CFG.MAP_W - 1) dx = 0;
  if (ny < 1 || ny > CFG.MAP_H - 1) dy = 0;
  if (dx === 0 && dy === 0) { dx = -d.y; dy = d.x; }
  const n = norm(dx, dy);
  const sp = u.spd * (u.chill > 0 ? chillMul(u) : 1) * poolMul(u);
  u.x += n.x * sp * dt; u.y += n.y * sp * dt;
  clampToMap(u);
}

// ---------------- 은신 (도적) ----------------
function stealthStat(p, key) {
  const st = p.cls && CLASSES[p.cls].stealth;
  return st ? st[key] : 1;
}
function hasStealth(p) { return !!(p.cls && CLASSES[p.cls].stealth); }
function hasTrap(p) { return !!(p.cls && CLASSES[p.cls].trap); }
// 덫 설치 (x, y = 원하는 위치, 사거리 밖이면 사거리 끝으로)
function placeTrap(p, x, y) {
  const tr = hasTrap(p) && CLASSES[p.cls].trap;
  if (!tr || (p.trapCd || 0) > 0 || p.stunT > 0) return false;
  const d = norm(x - p.x, y - p.y);
  const r = Math.min(d.l, tr.range);
  const t = { x: p.x + d.x * r, y: p.y + d.y * r, armT: tr.armT, life: tr.life, owner: p };
  clampToMap(t);
  const mine = G.traps.filter(q => q.owner === p);
  if (mine.length >= tr.max) G.traps.splice(G.traps.indexOf(mine[0]), 1);   // 가장 오래된 덫 제거
  G.traps.push(t);
  p.trapCd = tr.cd;
  addEffect({ type: 'ring', x: t.x, y: t.y, max: 0.3, color: '#d9b26a', r: 0.6 });
  return true;
}
function updateTraps(dt) {
  const keep = [];
  for (const t of G.traps) {
    t.life -= dt; if (t.armT > 0) t.armT -= dt;
    if (t.life <= 0) continue;
    let hit = null;
    if (t.armT <= 0) for (const e of G.enemies) if (!e.dead && dist(e, t) <= CLASSES[t.owner.cls].trap.radius + 0.2 * (e.data.size || 1)) { hit = e; break; }
    if (hit) {
      const tr = CLASSES[t.owner.cls].trap;
      applyHit(t.owner, hit, tr.mult);
      hit.rootT = tr.root * (hit.data.boss ? 0.5 : 1);
      hit.x = t.x; hit.y = t.y;
      addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.25, color: '#d9b26a', r: 0.8 });
      addText(hit, '묶임!', '#d9b26a', false, -40);
      continue;
    }
    keep.push(t);
  }
  G.traps = keep;
}

function hasShield(p) { return !!(p.cls && CLASSES[p.cls].magicShield); }
function toggleShield(p, on) {
  if (!hasShield(p)) return;
  const v = on === undefined ? !p.shieldOn : on;
  if (v === !!p.shieldOn) return;
  p.shieldOn = v;
  addText(p, v ? '매직 실드 ON' : '매직 실드 OFF', '#6fb6ff', false, -40);
}
function enterStealth(p) {
  if (!hasStealth(p) || p.stealthT > 0 || (p.stealthCd || 0) > 0 || p.stunT > 0) return false;
  p.stealthT = stealthStat(p, 'maxDur');
  p.blocking = false;
  addEffect({ type: 'puff', x: p.x, y: p.y, max: 0.35, color: '#8a5ab8', r: 0.7 });
  addText(p, '은신', '#c9a6ff', false, -40);
  for (const e of G.enemies) { e.windupT = 0; e.guess = null; }   // 적이 놓치고 엉뚱한 곳을 찾기 시작
  return true;
}
function breakStealth(p) {
  if (!(p.stealthT > 0)) return;
  p.stealthT = 0; p.stealthCd = stealthStat(p, 'cd');
}
// 은신 중 공격이면 피해 배율을 돌려주고 은신 해제
function consumeStealth(p, isSkill) {
  if (!(p.stealthT > 0)) return 1;
  const m = stealthStat(p, isSkill ? 'skillMul' : 'basicMul');
  breakStealth(p);
  addText(p, isSkill ? '암습!' : '기습!', '#c9a6ff', true, -44);
  return m;
}

function tryBasicAttack(p, t) {
  if (p.atkCd > 0 || p.blocking || !t || t.dead || p.petalT > 0) return false;   // 꽃잎 춤 중엔 평타 없음 (이동·회피는 됨)
  if (dist(p, t) > p.range + 0.05) return false;
  const c = CLASSES[p.cls];
  p.atkCd = 1 / (p.atkSpd * accAtkSpdMul(p) * (p.talRushT > 0 ? 1.25 : 1));
  p.face = faceFrom(t.x - p.x, t.y - p.y);
  p.swingT = 0.18;
  startAttackAnim(p);
  accOnAction(p);
  const sb = consumeStealth(p, false);
  if (c.attackType === 'melee') {
    const rp = p.riposteT > 0 && dodgeStat(p, 'riposte');
    if (rp) {                                                            // 구르기 반격: 강한 평타 + 스킬 쿨 감소
      p.riposteT = 0;
      for (const st of p.skills) st.cd = Math.max(0, st.cd - rp.cdCut);
      setMotion(p, 'lunge', 0.2);
      addText(p, '반격!', '#ffd23f', true, -44);
      addEffect({ type: 'flash', x: t.x, y: t.y, max: 0.2, color: '#ffd23f', r: 1 });
      spawnParticles(t.x, t.y, { n: 8, color: ['#ffd23f', '#fff'], speed: 2.5, up: 2 });
      hitStop(0.04);
    }
    SFX.play('swing');
    applyHit(p, t, sb * (rp ? rp.mult : 1), { basic: true });
    addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.18, color: '#fff', r: 0.6 });
  } else if (c.attackType === 'wind') {                                 // 뱀 무희: 부채 바람 칼날
    SFX.play('swing', 0.5);
    fireProjectile(p, { target: t, speed: c.projSpeed, mult: 1, kind: 'wind', color: '#bff5e8', size: 7, hitOpt: { basic: true } });
  } else if (c.attackType === 'arrow') {
    fireProjectile(p, { target: t, speed: c.projSpeed, mult: 1, kind: 'arrow', color: '#e8e0c0', size: 4, hitOpt: { basic: true } });
  } else {
    fireProjectile(p, { target: t, speed: c.projSpeed, mult: 1, kind: 'bolt', color: '#8fb4ff', size: 6, hitOpt: { basic: true } });
  }
  return true;
}

// 스킬 사용 시도. 'cd' | 'range' | 'mp' | true
function tryCastSkill(p, t, slot) {
  slot = slot || 0;
  const sk = playerSkill(p, slot), st = p.skills[slot];
  if (st.cd > 0) return 'cd';
  if (p.skillLockT > 0 || p.dodgeT > 0 || p.castT > 0) return 'busy';   // 스킬·구르기 모션은 끊지 않음 (평타만 끊김)
  if (!t || t.dead) return 'range';
  if (dist(p, t) > sk.range) return 'range';
  if (sk.mpCost && p.mp < sk.mpCost) return 'mp';
  if (sk.mpCost) p.mp -= sk.mpCost;
  p.blocking = false;
  p.atkAnimT = 0; p.swingT = 0;                         // 평타 모션 중이어도 즉시 끊고 스킬
  p.skillLockT = 0.3;                                   // 스킬 모션 동안 막기·구르기·다른 스킬 안 끊김 (아래에서 모션 길이로 늘림)
  st.cd = skillCdOf(p, slot);
  p.skillWin = 1.0;                                     // 이 시간 안의 피해 = 스킬 적중
  SFX.play('skill');
  accOnSkill(p, t, slot);
  accOnAction(p);
  p.face = faceFrom(t.x - p.x, t.y - p.y);
  p.swingT = 0.25;
  startAttackAnim(p);
  const lvm = skillLvMul(p, slot);
  const M = sk.mult * lvm * consumeStealth(p, true);   // 레벨 보너스 × 은신 보너스
  const aim = norm(t.x - p.x, t.y - p.y);
  switch (sk.id) {
    // ---------- 뱀 무희 ----------
    case 'gust': case 'petal': dancerCast(p, sk, t, M, aim); break;
    // ---------- 전사 ----------
    case 'smash': {
      // 뛰어올랐다가 내려찍는 순간에 충격
      setMotion(p, 'jump', 0.3); p.skillLockT = Math.max(p.skillLockT, 0.3); p.castT = 0.22; p.castSlot = slot;
      G.delayed.push({ t: 0.22, fn: () => {
        const c = t.dead ? { x: p.x + aim.x, y: p.y + aim.y } : t;
        if (!t.dead) applyHit(p, t, M, { stun: sk.stun });
        for (const e of G.enemies) {
          if (e === t || e.dead || dist(e, c) > sk.aoe) continue;
          applyHit(p, e, sk.aoeMult * lvm, { knockback: sk.knockback });
        }
        addEffect({ type: 'crack', x: c.x, y: c.y, max: 0.7, color: 'rgba(30,20,10,0.9)', lines: makeCrack(7, sk.aoe) });
        addEffect({ type: 'ring', x: c.x, y: c.y, max: 0.4, color: '#ffb347', r: sk.aoe });
        addEffect({ type: 'ring', x: c.x, y: c.y, max: 0.25, color: '#fff3c4', r: sk.aoe * 0.6 });
        spawnParticles(c.x, c.y, { n: 18, color: ['#a08060', '#7a6048', '#c8b090'], speed: 3, up: 3, life: 0.6, size: 3 });
        G.shake = Math.max(G.shake || 0, 0.22); hitStop(0.06);
      } });
      break;
    }

    case 'spin': {
      setMotion(p, 'spin', 0.35, { turns: 2 }); p.skillLockT = Math.max(p.skillLockT, 0.35);
      addEffect({ type: 'whirl', x: p.x, y: p.y, follow: p, max: 0.35, color: '#ffffff', r: sk.aoe });
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= sk.aoe) {
        applyHit(p, e, M);
        spawnParticles(e.x, e.y, { n: 5, color: ['#ffffff', '#ffe9a8'], speed: 2.5, up: 1.5, life: 0.3, size: 2 });
      }
      break;
    }

    case 'charge': {
      const sx = p.x, sy = p.y;
      p.x = t.x - aim.x * 0.8; p.y = t.y - aim.y * 0.8; clampToMap(p);
      p.invulnT = Math.max(p.invulnT, sk.iframe);
      setMotion(p, 'dash', 0.2); p.skillLockT = Math.max(p.skillLockT, 0.2);
      // 지나간 길: 잔상 + 먼지
      const L = dist({ x: sx, y: sy }, p);
      for (let q = 0; q < 5; q++) addEffect({ type: 'ghost', x: sx + aim.x * L * q / 5, y: sy + aim.y * L * q / 5, max: 0.25 + q * 0.04, color: '#d6a03a', r: SPRITE_H[p.kind] || 72 });
      for (const e of G.enemies) {
        if (e === t || e.dead) continue;
        const rx = e.x - sx, ry = e.y - sy, along = rx * aim.x + ry * aim.y;
        if (along > 0 && along < L && Math.abs(rx * aim.y - ry * aim.x) < 0.8) applyHit(p, e, sk.pathMult * lvm);
      }
      applyHit(p, t, M, { knockback: sk.knockback });
      addEffect({ type: 'flash', x: t.x, y: t.y, max: 0.18, color: '#fff3c4', r: 1.2 });
      spawnParticles(sx, sy, { n: 10, color: ['#a08060', '#c8b090'], speed: 1.5, up: 1, life: 0.4, size: 3 });
      G.shake = Math.max(G.shake || 0, 0.12); hitStop(0.05);
      break;
    }

    case 'rage': {
      // 붉은 기운을 모았다가 크게 벰
      p.hp = Math.max(1, p.hp - p.hp * sk.hpCost);
      setMotion(p, 'charge', 0.22, { color: '#ff2a1a' }); p.skillLockT = Math.max(p.skillLockT, 0.22); p.castT = 0.22; p.castSlot = slot;
      spawnParticles(p.x, p.y, { n: 12, color: ['#ff3a2a', '#a01010'], speed: 0.6, up: 3.5, grav: -2, life: 0.4, size: 3 });
      G.delayed.push({ t: 0.22, fn: () => {
        setMotion(p, 'lunge', 0.18); p.skillLockT = Math.max(p.skillLockT, 0.18);
        if (t.dead) return;
        applyHit(p, t, M);
        addEffect({ type: 'arc', x: t.x, y: t.y, max: 0.3, color: 'rgba(255,40,30,0.85)', r: 1.6, ang: Math.atan2(aim.y, aim.x) + Math.PI / 2 });
        spawnParticles(t.x, t.y, { n: 14, color: ['#c01818', '#ff4a3a', '#600808'], speed: 3, up: 2.5, life: 0.5, size: 3 });
        G.shake = Math.max(G.shake || 0, 0.18); hitStop(0.07);
      } });
      break;
    }

    case 'bloodwhirl': {
      setMotion(p, 'spin', 0.4, { turns: 2 }); p.skillLockT = Math.max(p.skillLockT, 0.4);
      addEffect({ type: 'whirl', x: p.x, y: p.y, follow: p, max: 0.4, color: '#d6402f', r: sk.aoe });
      let dealt = 0;
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= sk.aoe) {
        dealt += applyHit(p, e, M) || 0;
        spawnParticles(e.x, e.y, { n: 5, color: ['#ff3a2a', '#a01010'], speed: 1.5, up: 2, life: 0.8, size: 3, grav: 2, toward: p });   // 흡혈 방울
      }
      const heal = Math.round(dealt * sk.lifesteal);
      if (heal > 0) G.delayed.push({ t: 0.35, fn: () => { p.hp = Math.min(p.maxHp, p.hp + heal); addText(p, '+' + heal, '#6dff8a', false, -20); } });
      break;
    }

    case 'shieldthrow': {
      // 방패가 실제로 날아가 적 사이를 튕겨 다님 (칸당 0.06초)
      setMotion(p, 'lunge', 0.2); p.skillLockT = Math.max(p.skillLockT, 0.2);
      let cur = t, from = { x: p.x, y: p.y }, time = 0; const hit = new Set();
      for (let b = 0; b <= sk.bounces && cur; b++) {
        const tgt = cur, dur = Math.max(0.08, dist(from, tgt) * 0.06);
        const fx = { type: 'flyshield', x: from.x, y: from.y, x2: tgt.x, y2: tgt.y, max: dur, color: '#c83a3a', r: 0 };
        if (time <= 0) addEffect(fx); else G.delayed.push({ t: time, fn: () => addEffect(fx) });
        time += dur;
        G.delayed.push({ t: time, fn: () => {
          if (tgt.dead) return;
          applyHit(p, tgt, M, { stun: sk.stun });
          spawnParticles(tgt.x, tgt.y, { n: 6, color: ['#ffe14d', '#ffffff'], speed: 2.5, up: 1.5, life: 0.25, size: 2 });
          hitStop(0.03);
        } });
        hit.add(tgt); from = { x: tgt.x, y: tgt.y };
        let nxt = null, nd = sk.bounceRange;
        for (const e of G.enemies) if (!e.dead && !hit.has(e) && dist(e, tgt) <= nd) { nd = dist(e, tgt); nxt = e; }
        cur = nxt;
      }
      break;
    }

    case 'flurry': {
      setMotion(p, 'flurry', sk.hits * sk.interval + 0.05, { hits: sk.hits }); p.skillLockT = Math.max(p.skillLockT, sk.hits * sk.interval + 0.05);
      for (let k = 0; k < sk.hits; k++) {
        G.delayed.push({ t: k * sk.interval, fn: () => {
          if (t.dead || p.dead) return;
          applyHit(p, t, M);
          const ang = Math.atan2(aim.y, aim.x) + (k % 2 ? 0.9 : -0.9);
          addEffect({ type: 'arc', x: t.x, y: t.y, max: 0.15, color: 'rgba(255,225,120,0.9)', r: 0.9, ang });
          spawnParticles(t.x, t.y, { n: 3, color: ['#ffe14d', '#ffffff'], speed: 2, up: 1.2, life: 0.2, size: 2 });
          if (k === sk.hits - 1) { hitStop(0.05); G.shake = Math.max(G.shake || 0, 0.1); }
        } });
      }
      break;
    }

    case 'bash': {
      setMotion(p, 'lunge', 0.22); p.skillLockT = Math.max(p.skillLockT, 0.22);
      const cosLim = Math.cos(sk.cone / 2 * Math.PI / 180);
      addEffect({ type: 'cone', x: p.x, y: p.y, max: 0.25, color: '#9fd0ff', r: sk.range, ang: Math.atan2(aim.y, aim.x), spread: sk.cone * Math.PI / 180 });
      let any = false;
      for (const e of G.enemies) {
        if (e.dead || dist(e, p) > sk.range) continue;
        const d = norm(e.x - p.x, e.y - p.y);
        if (d.x * aim.x + d.y * aim.y >= cosLim) { applyHit(p, e, M, { stun: sk.stun }); any = true;
          spawnParticles(e.x, e.y, { n: 6, color: ['#bfe0ff', '#ffffff'], speed: 2.5, up: 1.5, life: 0.3, size: 2 }); }
      }
      if (any) { hitStop(0.05); G.shake = Math.max(G.shake || 0, 0.1); }
      break;
    }

    case 'snipe':
      p.castT = sk.cast; p.castTarget = t; p.castSlot = slot;
      break;
    case 'multishot':
    case 'fan': {
      const base = Math.atan2(aim.y, aim.x), sp = sk.spread * Math.PI / 180;
      for (let k = 0; k < sk.count; k++) {
        const a = base - sp / 2 + sp * k / (sk.count - 1);
        fireProjectile(p, { vx: Math.cos(a) * sk.projSpeed, vy: Math.sin(a) * sk.projSpeed, speed: sk.projSpeed, mult: M,
          kind: sk.id === 'fan' ? 'knife' : 'arrow', color: sk.id === 'fan' ? '#d6d0e8' : '#e8e0c0', size: 4, life: sk.range / sk.projSpeed });
      }
      break;
    }
    case 'explosive':
      fireProjectile(p, { target: t, speed: sk.projSpeed, mult: M, aoe: sk.aoe, kind: 'arrow', color: '#ff9a3c', size: 6 });
      break;
    case 'binding':
      fireProjectile(p, { target: t, speed: sk.projSpeed, mult: M, kind: 'arrow', color: '#d9b26a', size: 5, hitOpt: { root: sk.root } });
      break;
    // ---------- 마법사 ----------
    case 'fireball':
      fireProjectile(p, { target: t, speed: sk.projSpeed, mult: M, aoe: sk.aoe, kind: 'fireball', color: '#ff7a2a', size: 10 });
      break;
    case 'icebolt':
      fireProjectile(p, { target: t, speed: sk.projSpeed, mult: M, kind: 'bolt', color: '#9fe8ff', size: 7, hitOpt: { slow: sk.slow, slowDur: sk.slowDur } });
      break;
    case 'chain': {
      let cur = t, m = M; const hit = new Set();
      let from = p;
      for (let b = 0; b <= sk.bounces && cur; b++) {
        applyHit(p, cur, m); hit.add(cur);
        addEffect({ type: 'bolt', x: from.x, y: from.y, x2: cur.x, y2: cur.y, max: 0.3, color: '#bfe0ff', r: 0 });
        from = cur; m *= sk.decay;
        let nxt = null, nd = sk.bounceRange;
        for (const e of G.enemies) if (!e.dead && !hit.has(e) && dist(e, cur) <= nd) { nd = dist(e, cur); nxt = e; }
        cur = nxt;
      }
      break;
    }
    case 'nova': {
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= sk.aoe) applyHit(p, e, M, { knockback: sk.knockback });
      addEffect({ type: 'explosion', x: p.x, y: p.y, max: 0.4, color: '#8fb4ff', r: sk.aoe });
      break;
    }
    // ---------- 도적 ----------
    case 'ambush': {
      addEffect({ type: 'puff', x: p.x, y: p.y, max: 0.3, color: '#8a5ab8', r: 0.6 });
      p.x = t.x + aim.x * 0.7; p.y = t.y + aim.y * 0.7;
      clampToMap(p);
      p.face = faceFrom(t.x - p.x, t.y - p.y);
      p.invulnT = Math.max(p.invulnT, sk.iframe);
      applyHit(p, t, M, { forceCrit: true });
      addEffect({ type: 'slash', x: t.x, y: t.y, max: 0.25, color: '#d59bff', r: 0.9 });
      break;
    }
    case 'poison':
      fireProjectile(p, { target: t, speed: sk.projSpeed, mult: M, kind: 'knife', color: '#8ee07a', size: 4,
        hitOpt: { dot: sk.dot * lvm, dotDur: sk.dotDur } });
      break;
    case 'smoke': {
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= sk.aoe) applyHit(p, e, M);
      addEffect({ type: 'puff', x: p.x, y: p.y, max: 0.6, color: '#777788', r: sk.aoe });
      // 연막 은신 (은신 쿨과 별개)
      p.stealthT = Math.max(p.stealthT || 0, sk.stealthDur);
      for (const e of G.enemies) { e.windupT = 0; e.guess = null; }
      break;
    }
  }
  return true;
}

// 공격 애니메이션 시작 (시트가 있을 때만 의미 있음)
function startAttackAnim(u) {
  const a = SPRITE_ANIMS[u.kind] && SPRITE_ANIMS[u.kind].attack;
  if (a) u.atkAnimT = a.dur;
}

function finishCast(p) {
  const sk = playerSkill(p, p.castSlot || 0);
  const t = p.castTarget;
  p.castTarget = null;
  if (sk.id === 'snipe' && t && !t.dead) {
    fireProjectile(p, { target: t, speed: sk.projSpeed, mult: sk.mult * skillLvMul(p, p.castSlot || 0), critBonus: sk.critBonus, kind: 'arrow', color: '#ffe14d', size: 6 });
  }
}

// 직업별 회피 수치 (없으면 CFG.DODGE 기본값)
function dodgeStat(p, key) {
  let v = dodgeStatBase(p, key);
  if (key === 'cd' && p && p.dodgeCdRed) v *= 1 - p.dodgeCdRed;   // 특성(속도 15)
  return p && p.accs && galeOn(p) ? galeStat(p, key, v) : v;   // 질풍: 구르기 → 번개 돌진
}
function dodgeStatBase(p, key) {
  const c = p.loadout && p.loadout.dodge ? DODGES[p.loadout.dodge] : CLASSES[p.cls].dodge;
  if (key === 'charges') return ((c && c.charges) || 1) + (p.bonusCharges || 0);   // 영구 강화: 구르기 충전 +N
  if (key === 'gap' && !(c && c.gap) && !CFG.DODGE.gap) return dodgeStat(p, 'dur') + 0.08;
  if (key === 'name' && !(c && c.name) && !CFG.DODGE.name) return '회피';
  return c && c[key] !== undefined ? c[key] : CFG.DODGE[key];
}

function doDodge(p, dx, dy) {
  if (p.stunT > 0) return false;
  if (p.skillLockT > 0 || p.castT > 0) { if (!(p.dodgeCd > 0)) p.queuedDodge = { x: dx, y: dy, t: 0.4 }; return false; }   // 스킬 모션은 안 끊음 → 끝나면 바로 구름
  if (p.dodgeCd > 0) return false;
  let d = norm(dx, dy);
  if (d.l === 0) d = { x: p.face, y: -p.face };
  SFX.play('roll');
  if (dodgeStat(p, 'type') === 'teleport') return doTeleport(p, d);
  p.dodgeDir = d;
  p.dodgeDur = dodgeStat(p, 'dur');
  p.dodgeSpeed = dodgeStat(p, 'dist') / p.dodgeDur;
  p.rootT = 0;                                          // 구르면 묶임이 풀림
  p.dodgeT = p.dodgeDur;
  const ch = dodgeStat(p, 'charges') || 1;
  if (ch > 1) {
    // 연속 회피: 횟수 1 소모, 다음 사용까지는 짧은 간격만
    if (p.dodgeCharges === undefined) p.dodgeCharges = ch;
    if (p.dodgeCharges <= 0) { p.dodgeT = 0; return false; }
    p.dodgeCharges--;
    const rc = dodgeStat(p, 'cd') * (1 - 0.05 * archCount(p, 'w_basic'));
    if (!(p.dodgeRecharge > 0)) p.dodgeRecharge = rc;
    p.dodgeCd = p.dodgeCharges > 0 ? dodgeStat(p, 'gap') : p.dodgeRecharge;   // 다 쓰면 충전될 때까지 (오토가 쿨로 인식)
  } else p.dodgeCd = dodgeStat(p, 'cd') * (1 - 0.05 * archCount(p, 'w_basic'));
  p.invulnT = Math.max(p.invulnT, dodgeStat(p, 'iframe'));
  // 회피기 종류별 추가 동작
  const dt_ = dodgeStat(p, 'type');
  p.dodgeType = dt_;
  if (dt_ === 'bolt') voltDashStart(p);                                  // 질풍: 번개 돌진
  if (dt_ === 'fortress') { p.dodgeSpeed = 0; }                         // 제자리 무적
  if (dt_ === 'dash') { p.dashGuardT = p.dodgeDur + 0.2; p.dashHit = new Set(); }
  if (dt_ === 'slash') {
    const L = dodgeStat(p, 'dist'), sx = p.x, sy = p.y;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const rx = e.x - sx, ry = e.y - sy, along = rx * d.x + ry * d.y;
      if (along > -0.3 && along < L + 0.3 && Math.abs(rx * d.y - ry * d.x) < 0.9) applyHit(p, e, dodgeStat(p, 'mult'));
    }
    addEffect({ type: 'bolt', x: sx, y: sy, x2: sx + d.x * L, y2: sy + d.y * L, max: 0.2, color: '#ffd23f', r: 0 });
  }
  p.blocking = false; p.riposteT = 0;
  p.atkAnimT = 0; p.swingT = 0;
  p.face = faceFrom(d.x, d.y);
  return true;
}

// 텔레포트: 즉시 순간이동 (MP 소모)
function doTeleport(p, d) {
  const cost = dodgeStat(p, 'mpCost') || 0;
  if (p.mp < cost) { addText(p, 'MP 부족', '#6fb6ff', false, -40); return false; }
  p.mp -= cost;
  addEffect({ type: 'puff', x: p.x, y: p.y, max: 0.35, color: '#8fb4ff', r: 0.7 });
  const fx0 = p.x, fy0 = p.y;
  p.x += d.x * dodgeStat(p, 'dist'); p.y += d.y * dodgeStat(p, 'dist');
  clampToMap(p);
  accOnDodge(p, fx0, fy0, true);
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: '#8fb4ff', r: 0.9 });
  p.dodgeCd = dodgeStat(p, 'cd');
  p.invulnT = Math.max(p.invulnT, dodgeStat(p, 'iframe'));
  p.blocking = false; p.atkAnimT = 0; p.swingT = 0; p.moveTarget = null;
  p.face = faceFrom(d.x, d.y);
  return true;
}

// 공통 타이머 + 상태 처리. true면 이번 프레임 다른 행동 불가
function playerCommon(p, dt) {
  p.atkCd -= dt; p.dodgeCd -= dt;
  for (const st of p.skills) if (st.cd > 0) st.cd -= dt;
  p.invulnT -= dt; p.stunT -= dt; p.hitFlash -= dt; p.swingT -= dt;
  if (p.atkAnimT > 0) p.atkAnimT -= dt;
  if (p.stealthCd > 0) p.stealthCd -= dt;
  if (p.trapCd > 0) p.trapCd -= dt;
  if (hasMolt(p) || p.petalT > 0) updateDancer(p, dt);   // 뱀 무희: 탈피 미끼·꽃잎 춤
  // 연속 회피 횟수 충전
  const chMax = dodgeStat(p, 'charges') || 1;
  if (chMax > 1) {
    if (p.dodgeCharges === undefined) p.dodgeCharges = chMax;
    if (p.dodgeCharges < chMax) {
      p.dodgeRecharge -= dt;
      if (p.dodgeRecharge <= 0) {
        p.dodgeCharges++;
        p.dodgeRecharge = p.dodgeCharges < chMax ? dodgeStat(p, 'cd') * (1 - 0.05 * archCount(p, 'w_basic')) : 0;
        if (p.dodgeCd > dodgeStat(p, 'gap')) p.dodgeCd = 0;
      }
    }
  }
  if (p.stealthT > 0) { p.stealthT -= dt; if (p.stealthT <= 0) breakStealth(p); }
  if (p.maxMp) p.mp = Math.min(p.maxMp, p.mp + (CLASSES[p.cls].mpRegen || 0) * dt);
  if (p.blocking && (p.skillLockT > 0 || p.dodgeT > 0 || p.castT > 0)) p.blocking = false;   // 오토도 스킬·구르기 모션 중엔 막기 안 함
  if (p.blocking && !(p.blockT > 0)) { p.atkAnimT = 0; p.swingT = 0; }   // 막기 시작 = 평타 모션 즉시 취소
  p.blockT = p.blocking ? (p.blockT || 0) + dt : 0;   // 막기 유지 시간(방어 모션용)
  if (p.supportCd > 0) p.supportCd -= dt;
  if (p.riposteT > 0) p.riposteT -= dt;
  if (p.skillLockT > 0) p.skillLockT -= dt;
  if (p.queuedDodge) {
    p.queuedDodge.t -= dt;
    if (p.queuedDodge.t <= 0) p.queuedDodge = null;
    else if (!(p.skillLockT > 0) && !(p.castT > 0)) { const q = p.queuedDodge; p.queuedDodge = null; doDodge(p, q.x, q.y); }
  }
  if (p.buffT > 0) p.buffT -= dt;
  if (p.markT > 0) { p.markT -= dt; if (!p.markTarget || p.markTarget.dead) p.markT = 0; }
  if (p.dashGuardT > 0) p.dashGuardT -= dt;
  if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; }
  if (p.dodgeT > 0) {
    if (p.dodgeType === 'dash') {                                       // 돌파: 부딪힌 적 밀쳐냄
      for (const e of G.enemies) if (!e.dead && !p.dashHit.has(e) && dist(e, p) < 0.9) {
        p.dashHit.add(e);
        const n = norm(e.x - p.x, e.y - p.y), kb = dodgeStat(p, 'push') * (e.data.boss ? 0.5 : 1);
        e.kbT = 0.15; e.kbVx = n.x * kb / 0.15; e.kbVy = n.y * kb / 0.15; e.windupT = 0;
      }
    }
    p.dodgeT -= dt;
    if (p.dodgeT <= 0 && dodgeStat(p, 'riposte')) {                        // 구르기 끝: 반격 자세
      p.riposteT = dodgeStat(p, 'riposte').window;
      addText(p, '반격 자세', '#ffd23f', false, -40);
    }
    if (p.dodgeT <= 0 && p.dodgeType === 'fortress') {                   // 철벽 끝: 주변 밀쳐내기
      for (const e of G.enemies) if (!e.dead && dist(e, p) <= dodgeStat(p, 'radius')) applyHit(p, e, dodgeStat(p, 'mult'), { knockback: dodgeStat(p, 'push') });
      addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.35, color: '#9fd0ff', r: dodgeStat(p, 'radius') });
    }
    p.x += p.dodgeDir.x * p.dodgeSpeed * dt; p.y += p.dodgeDir.y * p.dodgeSpeed * dt;
    clampToMap(p);
    return true;
  }
  if (p.castT > 0) {
    p.castT -= dt;
    if (p.castT <= 0) finishCast(p);
    return true;
  }
  if (p.stunT > 0) { p.blocking = false; return true; }
  return false;
}

// ---------------- 수동 조작 ----------------
function manualControl(p, dt) {
  p.blocking = Input.rightDown && canHoldBlock(p) && !(p.skillLockT > 0) && !(p.dodgeT > 0) && !(p.castT > 0);   // 도적=은신, 마법사=실드, 궁수=덫, 전사 보조기가 막기류가 아니면 막기 없음
  if (p.blocking && !(p.blockT > 0)) { p.atkAnimT = 0; p.swingT = 0; }   // 누르는 그 프레임에 평타 모션 취소
  manualAct(p, dt);
  // 막는 동안은 이동 방향과 상관없이 마우스가 있는 쪽(화면 좌우)을 바라봄. 캐릭터 바로 위면 그대로 유지
  if (p.blocking) {
    const sx = Input.sx - ISO.toScreen(p.x, p.y).x;
    if (Math.abs(sx) > 8) p.face = sx > 0 ? 1 : -1;
  }
}
function manualAct(p, dt) {
  if (p.petalT > 0 && !Input.moveDir() && petalChase(p, dt)) return;   // 꽃잎 춤: 직접 안 움직이면 적을 쫓아감

  // 사거리 밖에서 스킬 누른 경우: 다가가서 사용
  if (p.pendingSkill) {
    const t = p.pendingSkill.t, slot = p.pendingSkill.slot;
    if (t.dead || !skillReady(p, slot)) p.pendingSkill = null;
    else if (dist(p, t) <= playerSkill(p, slot).range) { if (tryCastSkill(p, t, slot) !== 'busy') p.pendingSkill = null; return; }
    else { moveToward(p, t.x, t.y, dt, 0); return; }
  }

  if (p.target && p.target.dead) p.target = null;
  const lk = lockOf(p);

  // WASD·조이스틱 이동: 클릭 이동/추적은 취소하고 직접 이동 (고정 타겟은 유지)
  // 이동 중 평타: 고정 타겟(없으면 가장 가까운 적)이 사거리 안이면 걸으면서 휘두름, 휘두르는 동안은 조금 느려짐
  const md = Input.moveDir();
  if (md) {
    p.moveTarget = null; p.target = null; p.pendingSkill = null;
    const slow = p.atkAnimT > 0 ? CFG.MOVE_ATK_SLOW : 1;
    const sp = p.spd * (p.blocking ? CFG.BLOCK.moveMul : 1) * poolMul(p) * slow * dt;
    if (!(p.rootT > 0)) { p.x += md.x * sp; p.y += md.y * sp; }   // 묶이면 제자리 (공격은 됨)
    clampToMap(p);
    if (!p.blocking && !(p.castT > 0) && !(p.skillLockT > 0)) {
      const at = lk && dist(p, lk) <= p.range + 0.05 ? lk : nearestEnemy(p, p.range);
      if (at) tryBasicAttack(p, at);
    }
    if (!p.blocking && !(p.atkAnimT > 0)) p.face = faceFrom(md.x, md.y);
    return;
  }

  if (p.blocking) {
    if (p.moveTarget && moveToward(p, p.moveTarget.x, p.moveTarget.y, dt)) p.moveTarget = null;
    return;
  }
  // 자동 평타: 직접 움직이지 않고 서 있을 때 주변(사거리 + 1칸) 적이 있으면 알아서 붙어서 때림
  if (!p.target && !p.moveTarget && !(p.castT > 0)) {
    const near = lk && dist(p, lk) <= p.range + CFG.AUTO_BASIC_R ? lk : nearestEnemy(p, p.range + CFG.AUTO_BASIC_R);
    if (near) { p.target = near; p.autoTgt = near; }
  }
  // 자동으로 잡은 적이 멀어지면(궁수가 물러남 등) 쫓아가지 않고 놓음 — 직접 찍은 적은 계속 쫓음
  if (p.target && p.target === p.autoTgt && dist(p, p.target) > p.range + CFG.AUTO_BASIC_R + 0.6) { p.target = null; p.autoTgt = null; }
  if (p.target) {
    if (dist(p, p.target) > p.range) moveToward(p, p.target.x, p.target.y, dt, p.range * 0.9);
    else tryBasicAttack(p, p.target);
  } else if (p.moveTarget) {
    if (moveToward(p, p.moveTarget.x, p.moveTarget.y, dt)) p.moveTarget = null;
  }
}

function manualSkill(p, slot) {
  slot = slot || 0;
  const sk = playerSkill(p, slot);
  if (!skillReady(p, slot)) { addText(p, '재사용 대기', '#aaa', false, -40); return; }
  if (sk.mpCost && p.mp < sk.mpCost) { addText(p, 'MP 부족', '#6fb6ff', false, -40); return; }
  let t = Input.hoverEnemy || lockOf(p) || p.target;
  if (sk.self) t = nearestEnemy(p, sk.range) || t;      // 내 주변 범위 스킬
  if (!t || t.dead) t = nearestEnemy(p, sk.range);
  if (!t) t = nearestEnemy(p, 99);
  if (!t) return;
  const r = tryCastSkill(p, t, slot);
  if (r === 'range') { p.pendingSkill = { t, slot }; p.target = t; }
  else if (r === 'busy') p.pendingSkill = { t, slot };   // 스킬·구르기 끝나면 이어서 씀
}

// 고정 타겟 (적을 누르면 생김): 죽거나 물속이거나 너무 멀어지면(10칸) 풀림
function lockOf(p) {
  const l = p.lock;
  if (l && (l.dead || l.submerged || l.hidden || dist(p, l) > 10)) p.lock = null;
  return p.lock || null;
}
function nearestEnemy(p, maxR) {
  let best = null, bd = maxR;
  for (const e of G.enemies) {
    if (e.dead || e.submerged || e.hidden) continue;
    const d = dist(p, e);
    if (d <= bd) { bd = d; best = e; }
  }
  return best;
}
