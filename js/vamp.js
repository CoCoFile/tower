// ============================================================
// vamp.js — 혈교 · 흡혈 세트 (2026-12-20). 수치는 config.js VAMP, 장신구 ACCESSORIES (line 'vamp', cost = 대가)
//  흡혈: 직접 피해(평타·스킬·강격·무구·변신 기술)에서만. 실제 회복 = 흡혈% × 피해 × 효율 (효율 = 30% + 70% × 잃은 HP 비율)
//  혈기: 흡혈로 회복한 양(넘친 양 포함)을 저장, 최대 = 최대 HP × 60%. 적이 없으면 초당 10%씩 빠짐
//  4세트 혈기 해방 · 6세트 혈기 강화 · 8세트 피의 광란(세트 대가 해제). 대가 수치는 레벨·숙련 배율 없음 (메리트만 fxLv)
//  회복 배율 healMul: 물약·자연 회복·그 밖의 회복을 깎음 (흡혈·화로 회복은 제외), 변신 중엔 0 (cultset.js)
// ============================================================
function vampTier(p) { return p && p.accs ? comboTier(p, 'vamp') : 0; }
function vampFree(p) { return vampTier(p) >= 4; }                             // 8세트: 세트 대가 전부 해제
function vampOn(p) { return !!(p && p.accs && comboCount(p, 'vamp') > 0); }
// 흡혈 % (메리트 = fxLv)
function vampLs(p) {
  let ls = (vampTier(p) >= 1 ? VAMP.base : 0) + VAMP.needle.ls * fxLv(p, 'vNeedle') + VAMP.chalice.ls * fxLv(p, 'vChalice');
  if (p.heartT > 0) ls += VAMP.heartLs;
  return ls;
}
function vampEff(p) {
  if (p.vampRageT > 0 || p.heartT > 0) return 1;
  return VAMP.effMin + (1 - VAMP.effMin) * clamp(1 - p.hp / p.maxHp, 0, 1);
}
function vampGaugeMax(p) { return p.maxHp * VAMP.gaugeMax * (1 + VAMP.chalice.gauge * fxLv(p, 'vChalice')); }
// 직접 피해인가 (흡혈·달밤의 망토 대가): 평타·스킬 본 판정·강격·무구·변신 기술. 도트·추가타·소환물 제외
function vampDirect(src, opt) {
  if (!src || src.team !== 'player' || opt.dot || opt.bleed || opt.wound || opt.flat || opt.burst) return false;
  if (opt.basic || opt.strike || opt.arms || opt.form) return true;
  return src.skillWin > 0 && !opt.fx;
}
// 혈기 저장 (광기의 띠: 잃은 HP 비율만큼 최대 +50%)
function vampStore(p, amt) {
  if (!(amt > 0) || !vampOn(p)) return;
  const k = 1 + VAMP.madness.gauge * clamp(1 - p.hp / p.maxHp, 0, 1) * fxLv(p, 'vMadness');
  const was = p.vampG || 0, mx = vampGaugeMax(p);
  p.vampG = Math.min(mx, was + amt * k);
  if (p.vampG >= mx - 0.5 && was < mx - 0.5) { addText(p, '혈기 가득!', '#ff4a5a', false, -56); SFX.play('heartbeat', 0.6); }
}
// combat.js applyHit: 피해가 들어간 뒤 (src = 플레이어, 직접 피해)
function vampOnDamage(p, tgt, dmg, crit, opt) {
  if (!vampDirect(p, opt) || !(dmg > 0)) return;
  let ls = vampLs(p);
  if (!ls) return;
  if (crit && hasFx(p, 'vCloak')) ls *= VAMP.cloak.critLs;                    // 달밤의 망토: 치명타 흡혈 2배
  const amt = dmg * ls * vampEff(p);
  p.hp = Math.min(p.maxHp, p.hp + amt);                                     // 흡혈은 회복 대가를 받지 않음 (변신 중에도 됨)
  vampStore(p, amt);                                                        // 넘친 양 포함
  if (amt >= 1 && Math.random() < 0.35) spawnParticles(tgt.x, tgt.y, { n: 2, color: ['#d0303e', '#8a0e18'], speed: 0.6, up: 1.5, life: 0.5, toward: p });
}
// 달밤의 망토 대가: 치명타가 아닌 직접 공격(평타·스킬·강격) 피해 -25%
function vampDmgCut(p, crit, opt) {
  if (crit || !hasFx(p, 'vCloak')) return 1;
  if (!(opt.basic || opt.strike || opt.form || (p.skillWin > 0 && !opt.fx && !opt.dot && !opt.bleed && !opt.wound && !opt.flat))) return 1;
  return 1 - VAMP.cloak.nonCrit;
}
// 회복 배율 (흡혈 외). kind: 'potion' | 'regen' | 'other'
function healMul(p, kind) {
  if (!p || !p.accs) return 1;
  if (p.cultForm) return 0;                                                 // 사교 변신 중: 물약·회복 받지 않음
  let m = 1;
  if (vampTier(p) >= 1 && !vampFree(p) && (kind === 'potion' || kind === 'regen')) m *= 1 - VAMP.cost.heal2;   // 2세트 대가
  if (kind === 'potion' && hasFx(p, 'vNeedle')) m *= 1 - VAMP.needle.potion; // 혈관 바늘
  if (hasFx(p, 'vMadness')) m *= 1 - VAMP.madness.heal;                     // 광기의 띠: 흡혈 외 회복 -40%
  return m;
}
// 공격력 · 받는 피해 · 공격 속도 · 이동 (accessory.js · player.js)
function vampDmgMul(p) { return 1 + VAMP.fangs.atk * fxLv(p, 'vFangs'); }
function vampTakenMul(p) { return (vampTier(p) >= 2 && !vampFree(p) ? 1 + VAMP.cost.dmg4 : 1) * (hasFx(p, 'vFangs') ? 1 + VAMP.fangs.taken : 1); }
function vampAtkSpdMul(p) {
  let m = 1;
  if (p.vampRageT > 0) m *= 1 + VAMP.rage.atkSpd;                              // 6세트 혈기 강화
  if (vampFree(p) && p.hp <= p.maxHp * VAMP.frenzy.hp) m *= 1 + VAMP.frenzy.atkSpd;   // 8세트 피의 광란
  if (hasFx(p, 'vMadness')) m *= 1 + VAMP.madness.atkSpd * clamp(1 - p.hp / p.maxHp, 0, 1) * fxLv(p, 'vMadness');
  return m;
}
function vampSpdMul(p) { return hasFx(p, 'vCloak') ? 1 + 0.2 * fxLv(p, 'vCloak') : 1; }
function vampCritBonus(p) { return hasFx(p, 'vCloak') ? 0.15 * fxLv(p, 'vCloak') : 0; }
function vampSkillMul(p) { return 1 + VAMP.oath.skill * fxLv(p, 'vOath'); }   // 피의 서약: 스킬 피해 +40%
function vampCards(p) { return hasFx(p, 'vContract') ? 1 : 0; }                // 핏줄 계약서: 카드 +1
function vampNoRevive(p) { return hasFx(p, 'vChalice'); }                      // 피의 성배: 부활 깃털 금지
// HP 1 아래로는 안 내려가는 깎기
function vampDrain(p, amt) { if (amt > 0 && p.hp > 1) p.hp = Math.max(1, p.hp - amt); }

// ---------------- 스킬 · 해방 ----------------
// 스킬 사용 (accOnSkill): 피의 서약 대가 + 혈기가 가득이면 이번 스킬 첫 적중에 해방
function vampOnSkill(p) {
  if (hasFx(p, 'vOath')) { vampDrain(p, p.maxHp * VAMP.oath.hp); if (Math.random() < 0.5) spawnParticles(p.x, p.y, { n: 4, color: ['#d0303e', '#6a0a12'], speed: 0.8, up: 2, life: 0.4 }); }
  if (vampTier(p) >= 2 && (p.vampG || 0) >= vampGaugeMax(p) - 0.5) p.vampArm = p.castId;
}
function vampOnSkillHit(p, t) {
  if (!t || t.dead || p.vampArm !== p.castId) return;
  p.vampArm = null;
  vampBurst(p, t);
}
// 혈기 해방: 모은 혈기 × 300% (+피의 서약 30%), 대상 + 주변 1.5칸 (8세트 2.5칸), 방어 적용 추가타
function vampBurst(p, t) {
  const g = p.vampG || 0; if (!(g > 0) || !t) return;
  const B = VAMP.burst, R = vampFree(p) ? B.r8 : B.r, amount = g * B.mult * (1 + VAMP.oath.burst * fxLv(p, 'vOath'));
  p.vampG = vampFree(p) ? g * B.keep8 : 0;
  if (vampTier(p) >= 3) p.vampRageT = VAMP.rage.dur;
  const x = t.x, y = t.y, mult = amount / Math.max(1, p.atk);
  G.vampFx = (G.vampFx || []).concat({ spear: true, x, y, t0: G.time, dur: 0.7, r: R });
  addText(t, '혈기 해방!', '#ff3a4a', true, -66);
  G.delayed.push({ t: 0.16, fn: () => {
    G.shake = Math.max(G.shake || 0, 0.3); hitStop(0.06); SFX.play('squish', 1); SFX.play('boom', 0.7);
    addEffect({ type: 'ring', x, y, max: 0.45, color: '#ff3a4a', r: R });
    spawnParticles(x, y, { n: 30, color: ['#ff3a4a', '#8a0e18', '#ffb0b8', '#3a0408'], speed: 3.5, up: 3.5, size: 4, life: 0.7 });
    for (const e of G.enemies) if (!e.dead && dist(e, { x, y }) <= R) applyHit(p, e, mult, { fx: true, burst: true, noCrit: true });
  } });
}

// ---------------- 처치 · 죽음 ----------------
function vampOnKill(p, v) {
  if (!hasFx(p, 'vBrazier') || p.dead) return;                              // 번제의 화로: HP 6% (혈기로도)
  const amt = p.maxHp * VAMP.brazier.heal * fxLv(p, 'vBrazier');
  p.hp = Math.min(p.maxHp, p.hp + amt); vampStore(p, amt);
  spawnParticles(v.x, v.y, { n: 6, color: ['#ff7a3d', '#d0303e'], speed: 0.8, up: 2, life: 0.6, toward: p });
}
// 늑대신의 심장 (combat.js onDeath: 부활 깃털보다 먼저): 쿨 150초, 8초 동안 죽지 않음
function tryWolfHeart(p) {
  if (!hasFx(p, 'vHeart')) return false;
  if (p.heartT > 0) { p.hp = 1; p.dead = false; return true; }             // 발동 중: HP 1에서 버팀
  if ((p.heartCd || 0) > 0) return false;
  p.heartCd = VAMP.heart.cd; p.heartT = VAMP.heart.dur; p.hp = 1; p.dead = false;
  addText(p, '늑대신의 심장!', '#ff3a4a', true, -66);
  HUD.banner('늑대신의 심장', '8초 동안 죽지 않는다');
  SFX.play('heartbeat', 1); G.shake = Math.max(G.shake || 0, 0.3);
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.8, color: '#ff3a4a', r: 2.2 });
  return true;
}
function heartHold(p) { return p.heartT > 0; }                              // combat.js: HP 1 아래로 안 내려감

// ---------------- 최대 HP 깎기 (계약서 25% · 심장 15% · 사교 소환물 4%/마리) ----------------
//  p.hpCut = 지금 깎아 둔 양. 원래 최대 HP = p.maxHp + p.hpCut. 바뀔 때 현재 HP 비율 유지
function updateHpCut(p) {
  const pct = Math.min(0.8, (hasFx(p, 'vContract') ? VAMP.contract.hp : 0) + (hasFx(p, 'vHeart') ? VAMP.heartCost : 0) + cultHpCost(p));
  const raw = p.maxHp + (p.hpCut || 0), want = Math.round(raw * pct);
  if (want === (p.hpCut || 0)) return;
  const r = p.maxHp > 0 ? p.hp / p.maxHp : 1;
  p.maxHp = raw - want; p.hpCut = want;
  p.hp = p.dead ? p.hp : Math.max(1, Math.min(p.maxHp, r * p.maxHp));
}

// ---------------- 매 프레임 (accessory.js updateAccessory) ----------------
function updateVamp(p, dt) {
  updateHpCut(p);
  if (p.heartCd > 0) p.heartCd -= dt;                                        // 쿨 감소 효과 안 받음
  if (p.vampRageT > 0) p.vampRageT -= dt;
  if (p.heartT > 0) {
    p.heartT -= dt;
    if (Math.random() < dt * 12) spawnParticles(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), { n: 1, color: ['#ff3a4a', '#8a0e18'], speed: 0.4, up: 2, grav: 0, life: 0.5, z: 0.6, size: 3 });
    p.heartBeat = (p.heartBeat || 0) - dt;
    if (p.heartBeat <= 0) { p.heartBeat = 0.7; SFX.play('heartbeat', 0.8); }
    if (p.heartT <= 0) {                                                     // 끝: 모은 혈기 전부 해방 → HP가 바닥이면 쓰러짐
      p.heartT = 0;
      const t = nearestEnemy(p, 99);
      if (t && (p.vampG || 0) > 0) vampBurst(p, t);
      if (p.hp <= 1 && !p.dead) { p.hp = 0; onDeath(p, null); return; }
    }
  }
  if (p.dead) return;
  const fighting = G.enemies.some(e => !e.dead && !e.data.totem);
  if (!fighting && p.vampG > 0) p.vampG = Math.max(0, p.vampG - vampGaugeMax(p) * VAMP.decay * dt);
  if (p.vampG > vampGaugeMax(p)) p.vampG = vampGaugeMax(p);
  if (fighting) {                                                            // 1초마다 최대 HP 1% 감소 (6세트 · 번제의 화로 따로)
    p.vampDrainT = (p.vampDrainT || 0) + dt;
    if (p.vampDrainT >= 1) {
      p.vampDrainT -= 1;
      const k = (vampTier(p) >= 3 && !vampFree(p) ? VAMP.cost.drain6 : 0) + (hasFx(p, 'vBrazier') ? VAMP.brazier.drain : 0);
      if (k) vampDrain(p, p.maxHp * k);
    }
  }
  if (G.vampFx) G.vampFx = G.vampFx.filter(f => G.time - f.t0 < f.dur);
}

// ---------------- 그리기 ----------------
// 혈기 해방: 하늘에서 붉은 피의 창이 꽂힘 (render.js 위층)
function drawVampTop(ctx) {
  const p = G.player, T = G.time;
  for (const f of G.vampFx || []) {
    const k = (T - f.t0) / f.dur, s = ISO.toScreen(f.x, f.y);
    if (f.spear) {
      const fall = clamp(k / 0.23, 0, 1), tipY = s.y - 6 - 260 * (1 - fall * fall), L = 150, W = 12, a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = '#ff2a3a'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#b01e2e'; ctx.beginPath(); ctx.moveTo(s.x - W, tipY - L); ctx.lineTo(s.x + W, tipY - L); ctx.lineTo(s.x + W * 0.7, tipY - 22); ctx.lineTo(s.x, tipY); ctx.lineTo(s.x - W * 0.7, tipY - 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff8a94'; ctx.beginPath(); ctx.moveTo(s.x - 3, tipY - L); ctx.lineTo(s.x + 3, tipY - L); ctx.lineTo(s.x, tipY - 12); ctx.closePath(); ctx.fill();
      if (fall >= 1) { ctx.globalAlpha = a * 0.5; ctx.strokeStyle = '#ff3a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(s.x, s.y, f.r * CFG.TILE_W / Math.SQRT2 * (0.4 + 0.6 * k), f.r * CFG.TILE_H / Math.SQRT2 * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
  }
  if (!p || p.dead) return;
  const full = vampOn(p) && (p.vampG || 0) >= vampGaugeMax(p) - 0.5;
  if (full || p.heartT > 0 || p.vampRageT > 0) {                            // 몸에 붉은 기운
    const s = ISO.toScreen(p.x, p.y), H = (p.drawH || SPRITE_H[p.kind] || 70);
    ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * Math.sin(T * (p.heartT > 0 ? 9 : 5));
    const g = ctx.createRadialGradient(s.x, s.y - H * 0.5, 4, s.x, s.y - H * 0.5, H * 0.75);
    g.addColorStop(0, 'rgba(255,40,60,0.8)'); g.addColorStop(1, 'rgba(120,0,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - H * 0.5, H * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
}
// 대가 한 줄 (카드·자세히·장비창)
function costHtml(a) { return a && a.cost ? `<div class="acc-cost">대가: ${a.cost}</div>` : ''; }
