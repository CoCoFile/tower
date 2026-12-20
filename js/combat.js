// ============================================================
// combat.js — 피해 계산, 투사체, 이펙트, 데미지 숫자
// ============================================================

function calcDamage(src, tgt, mult, opt) {
  opt = opt || {};
  const crit = !opt.noCrit && (!!opt.forceCrit || Math.random() < (src.crit + (opt.critBonus || 0)));   // noCrit: 얼음 결정 반사 (서리 결정석이 없으면 치명 없음)
  const def = opt.ignoreDef ? 0 : tgt.crushT > G.time ? Math.max(0, tgt.def - STRIKE.crush.def) : tgt.def;   // ignoreDef: 먹힌 석상 등 약점   // 갑옷 파쇄기: 강격 맞은 적 방어 -30 (0 아래로는 안 내려감)
  let dmg = src.atk * mult * (CFG.DEF_K / (CFG.DEF_K + def));
  dmg *= rand(1 - CFG.DMG_VARIANCE, 1 + CFG.DMG_VARIANCE);
  if (crit) dmg *= CFG.CRIT_MULT + (src.critDmg || 0) + (opt.critDmg || 0);   // 특성: 치명타 피해 · 무구 숫돌
  if (opt.pctHp && tgt.team === 'player') dmg = Math.max(dmg, tgt.maxHp * opt.pctHp);   // 최대 HP 비율 피해 (괴생명체 자폭). 막기·보호막·받는 피해 감소는 뒤에서 그대로 적용
  return { dmg: Math.max(1, Math.round(dmg)), crit };
}

function applyHit(src, tgt, mult, opt) {
  opt = opt || {};
  const baseMult = mult;
  if (!tgt || tgt.dead) return;
  if (src && src.overT > 0 && src.team === 'player' && tgt.team === 'enemy' && !opt.fire && !opt.ice && !opt.volt && comboTier(src, 'over') >= 4)
    opt = Object.assign({}, opt, { volt: true, overAll: true });   // 과부하 8세트: 모든 공격이 뇌기 + 추가 피해
  if (tgt.submerged) return 0;                         // 물속 (암살자 잠수)
  if (tgt.invulnT > 0 && !opt.raid) { addText(tgt, '회피', '#8fd3ff'); return; }   // 레이드 기믹(반쪽·안전지대·엄폐)은 구르기로 못 넘김
  if (tgt.prisonT > 0) prisonReflect(tgt, src, calcDamage(src, tgt, mult, opt).dmg * CRYSTAL.prisonReflect);   // 얼음 감옥: 방어 +100 (condDef) + 받은 피해 절반만큼 반사
  if (tgt.shielded) { if (!(tgt.shieldTxtT > G.time)) { addText(tgt, '보호막', '#ffd23f'); tgt.shieldTxtT = G.time + 0.4; } return 0; }
  if (tgt.stealthT > 0) breakStealth(tgt);
  const sc = src && src.cls && CLASSES[src.cls];
  // 궁수 거리 보너스
  if (sc && sc.distBonus) {
    const b = sc.distBonus, k = clamp((dist(src, tgt) - b.from) / (b.to - b.from), 0, 1);
    mult *= 1 + b.max * k;
  }
  // 도적 등 뒤 공격 (적이 바라보는 방향의 반대쪽)
  if (sc && sc.backstab && tgt.look) {
    const d = norm(src.x - tgt.x, src.y - tgt.y);
    if (d.x * tgt.look.x + d.y * tgt.look.y < -0.2) {
      opt = Object.assign({}, opt, { critBonus: (opt.critBonus || 0) + sc.backstab.critBonus });
      addText(tgt, '등 뒤!', '#c9a6ff', false, -30);
    }
  }
  if (src && src.team === 'player' && tgt.team === 'enemy') {
    if (opt.overAll) mult *= 1 + VOLT.overAll;
    mult *= playerDmgMul(src, tgt) * (opt.fire ? fireMul(src) * heatMul(src, tgt) * (tgt.brandT > 0 ? 1.3 : 1) : 1) * (opt.ice ? iceMul(src) : 1) * (opt.volt ? voltMul(src) * (tgt.data.boss && hasFx(src, 'lightningRod') ? 1 + 0.15 * fxLv(src, 'lightningRod') : 1) : 1);   // 달아오른 칼날 · 피뢰침(보스 뇌기 +15%)
    const vc = voltCritBonus(src) + vampCritBonus(src); if (vc) opt = Object.assign({}, opt, { critBonus: (opt.critBonus || 0) + vc });   // 고전압 코일 · 달밤의 망토 치명 +15%
    if (tgt.burnStacks > 0 && hasFx(src, 'scorchCrit')) opt = Object.assign({}, opt, { critBonus: (opt.critBonus || 0) + 0.12 * fxLv(src, 'scorchCrit') });   // 그을린 손잡이
  }
  if (tgt.team === 'player') mult *= playerTakenMul(tgt, src);
  if (tgt.cine) return;                                                                      // 용사 광폭화 연출 중: 피해 없음
  if (tgt.team === 'player' && src && src.team === 'enemy' && tgt.pullSafeUntil > G.time) return 0;   // 사슬꾼에 끌려온 직후 0.4초: 다른 적 공격 판정 무효 (예고는 계속)
  if (tgt.cultInv) { if (!(tgt.shieldTxtT > G.time)) { addText(tgt, '무적', '#d05a8a'); tgt.shieldTxtT = G.time + 0.4; } return 0; }   // 광신도 번제 중 · 괴생명체 기어 나오는 중
  if (tgt.wolfInv) { if (!(tgt.shieldTxtT > G.time)) { addText(tgt, '무적', '#ff8a6a'); tgt.shieldTxtT = G.time + 0.4; } return 0; }   // 늑대인간 광전사 포효 중
  if (src && src.team !== 'enemy' && tgt.data) {   // 60층: 교주 휘청 ×1.3 · 땅을 기는 늑대 저항 ×1.5 / 숨 고르기 ×1.3
    if (tgt.clVuln > G.time) mult *= tgt.data.cultlead.drain.staggerMul;
    if (tgt.crVuln > G.time) mult *= tgt.data.crawler.resist.vuln;
    if (tgt.crVuln2 > G.time) mult *= tgt.data.crawler.rite.breathMul;
  }
  if (src && src.team === 'enemy') mult *= altarAtkMul(src) * moonFloorAtkMul(src);   // + 41~59층 보름달: 만월 +25%, 달빛 기둥 안 +15% (moonfloor.js)   // 만월: 교주·광신도 공격력 +30%
  if (tgt.tgWeakUntil > G.time && src && src.team !== 'enemy') mult *= tgt.data.tangled.weakMul;
  if (tgt.steamVuln > G.time && src && src.team !== 'enemy' && !opt.flat) mult *= bondSteamMul(tgt);   // 증기 심장: 받는 피해 +15% 2초   // 엉겨 붙은 짐승 쓰러짐: 받는 피해 ×2
  if (tgt.vulnUntil > G.time && src && src.team === 'player') mult *= tgt.data.wolf.rush.vulnMul;   // 늑대인간 광전사 돌진 뒤 빈틈: 받는 피해 증가
  if (tgt.guardT > 0 && tgt.data && tgt.data.hero) { heroGuardBlock(tgt, src); return; }   // 용사 방패 가드: 피해 0
  if (src && src.team === 'enemy' && src.buffT > 0) mult *= 1 + (src.buffAtk || 0);   // 전투 함성(격노)
  if (tgt.data && tgt.data.statue) { const m = statueHitMod(src, tgt, mult, opt); if (m) { mult = m.mult; opt = m.opt; } }   // 먹힌 석상: 등 뒤 120°면 약점
  let { dmg, crit } = opt.flat ? { dmg: Math.max(1, Math.round(opt.flat)), crit: false } : calcDamage(src, tgt, mult, opt);   // flat: 정해진 피해 그대로 (강격 속성 추가 피해 — 방어·배율 다시 적용 안 함)
  if (src && src.team === 'player' && tgt.team === 'enemy' && src.accs) { const c = vampDmgCut(src, crit, opt); if (c < 1) dmg = Math.max(1, Math.round(dmg * c)); }   // 달밤의 망토 대가: 치명 아닌 직접 공격 -25%
  if (crit && src && src.team === 'player' && tgt.team === 'enemy' && !opt.fx && src.accs) voltOnCrit(src, tgt);   // 고전압 코일
  // 검투사 연격: 적중마다 콤보
  if (src && src.team === 'player' && tgt.team === 'enemy' && archCount(src, 'w_glad')) {
    src.combo = Math.min(10, (src.combo || 0) + 1); src.comboT = 3;
  }
  let blocked = false;
  // 전사 완벽 막기: 막기 시작 직후에 맞으면 피해 0 + 근접 공격자 기절
  const pb = tgt.team === 'player' && perfectOf(tgt);
  const sup = tgt.team === 'player' && supportOf(tgt);
  const meleeSrc = src && src.team === 'enemy' && (src.data.attackType === 'melee' || src.data.attackType === 'lunge') && dist(src, tgt) < 2.5;
  if (pb && tgt.blocking && !opt.raid && (tgt.blockT || 0) <= pb.window) {
    if (sup && sup.counter && meleeSrc) applyHit(tgt, src, sup.perfectCounter);   // 반격 막기: 완벽 반격
    addText(tgt, '완벽 막기!', '#9fe0ff', true, -40); SFX.play('parry');
    addEffect({ type: 'ring', x: tgt.x, y: tgt.y, max: 0.35, color: '#9fe0ff', r: 1.1 });
    G.shake = Math.max(G.shake || 0, 0.12);
    if (src && src.team === 'enemy' && (src.data.attackType === 'melee' || src.data.attackType === 'lunge') && dist(src, tgt) < 2.5) {
      src.stunT = Math.max(src.stunT, pb.stun * (src.data.boss ? CFG.BOSS_STUN_MUL : 1)); src.windupT = 0;
    }
    return;
  }
  if (tgt.blocking && !opt.raid) {
    dmg = Math.max(1, Math.round(dmg * (1 - CFG.BLOCK.reduce - (tgt.blockUp || 0))));
    blocked = true; SFX.play('block');
    if (sup && sup.counter && meleeSrc) G.delayed.push({ t: 0.05, fn: () => { if (!src.dead) applyHit(tgt, src, sup.counter); } });
  }
  // 매직 실드: MP가 먼저 피해를 받음
  const ms = tgt.team === 'player' && CLASSES[tgt.cls].magicShield;
  if (ms && tgt.shieldOn && tgt.mp > 0) {
    const k = ms.mpPerDmg || 1;
    const absorb = Math.min(dmg, Math.floor(tgt.mp / k));      // MP로 막을 수 있는 피해량
    const cost = Math.min(tgt.mp, Math.ceil(absorb * k));
    tgt.mp -= cost; dmg -= absorb;
    addText(tgt, '-' + cost + ' MP', '#6fb6ff', false, -14);
    addEffect({ type: 'ring', x: tgt.x, y: tgt.y, max: 0.25, color: '#6fb6ff', r: 0.7 });
    tgt.hitFlash = 0.08;
    if (dmg <= 0) return;
  }
  if (tgt.team === 'player' && tgt.ashHp > 0) { dmg = ashAbsorb(tgt, dmg); if (dmg <= 0) { tgt.hitFlash = 0.08; return 0; } }   // 재의 갑주 보호막
  // 빙정 갑주: 얼음 결정(임시 체력)이 먼저 받고 반사
  if (tgt.team === 'player' && tgt.crystHp > 0) { dmg = crystalAbsorb(tgt, src, dmg); if (dmg <= 0) { tgt.hitFlash = 0.08; return 0; } }
  if (tgt.team === 'enemy' && tgt.chill > 0 && !opt.noElemFx) storeChillDmg(tgt, dmg, opt);   // 절대영도: 한기 동안 받은 피해 저장
  tgt.hp -= dmg;
  if (tgt.team === 'player' && tgt.hp < 1 && heartHold(tgt)) tgt.hp = 1;   // 늑대신의 심장: 8초 동안 HP 1 아래로 안 내려감
  if (src && src.team === 'player' && tgt.team === 'enemy' && src.accs) { vampOnDamage(src, tgt, dmg, crit, opt); if (src.cultForm) src.cultForm.dmg += dmg; }   // 흡혈 · 변신 중 준 피해 (찢어진 신복)
  if (src && src.talExtra && src.team === 'player' && tgt.team === 'enemy' && !opt.fx && Math.random() < 0.15) G.delayed.push({ t: 0.08, fn: () => { if (!tgt.dead) applyHit(src, tgt, 0.5, { fx: true }); } });   // 특성(공격 10): 추가 피해
  if (G.run && dmg > 0) runDmg(src, tgt, dmg);
  tgt.hitFlash = 0.12;
  if (tgt.data && tgt.data.cocoon) cocoonOnHit(tgt);    // 살점 고치: 살점 파편 + 철퍽
  if (tgt.team === 'player') { if (!blocked) SFX.play('hurt'); }
  else if (opt.fx && opt.fire) SFX.play('fire');
  else if (opt.ice) SFX.play('ice', opt.fx ? 0.6 : 1);
  else if (opt.volt) SFX.play('zap', 0.4);
  if (tgt.team !== 'player') { if (opt.ice) iceHitFx(tgt, crit); else if (opt.volt) voltHitFx(tgt, crit); }
  else SFX.play(crit ? 'crit' : 'hit', opt.fx ? 0.6 : 1);
  const col = tgt.team === 'player' ? '#ff6b6b' : tgt.team === 'minion' ? '#9fb8cc' : DMG_COLOR[(opt.fire ? 'fire' : opt.ice ? 'ice' : opt.volt ? 'volt' : 'normal') + (crit ? 'Crit' : '')];
  addText(tgt, (blocked ? '막기 ' : '') + dmg + (crit ? '!' : ''), blocked ? '#9ab' : opt.arms ? (crit ? '#ffe14d' : '#bfe4ff') : col, crit);
  if (opt.strike) { const t = G.texts[G.texts.length - 1]; t.color = '#ff8a3d'; t.size = crit ? 31 : 25; t.strike = true; t.strikeNum = true; t.max = 1.4; }   // 강격 숫자: 일반의 약 1.8배, 쾅 + 천천히 (strike.js strikeNumber가 속성 추가 피해와 합침)
  if (opt.arms) G.texts[G.texts.length - 1].size = 20;               // 무구 한 방: 스킬 피해처럼 크게, 창백한 푸른색
  if (opt.statueWeak || opt.statueFront) statueOnHit(tgt, opt, dmg);   // 약점: 붉은 섬광·붉은 숫자 / 앞: 회색 불꽃·팅·회색 숫자
  if (opt.bleed || opt.wound) { const t = G.texts[G.texts.length - 1]; t.color = opt.bleed ? '#8a1a22' : '#e04a4a'; t.size = 12; }   // 출혈: 작고 어두운 빨강 · 깊은 상처: 작은 붉은 숫자
  if (opt.stun) {
    const st = opt.stun * (tgt.data && tgt.data.boss ? CFG.BOSS_STUN_MUL : 1);
    tgt.stunT = Math.max(tgt.stunT, st); tgt.windupT = 0;
  }
  if (opt.root && tgt.team === 'enemy') tgt.rootT = Math.max(tgt.rootT || 0, opt.root * (tgt.data.boss ? 0.5 : 1));
  if (opt.slow && tgt.team === 'enemy') { tgt.slowT = opt.slowDur; tgt.slowMul = 1 - opt.slow; }
  if (opt.poison && tgt.team === 'player' && dmg > 0) poisonPlayer(tgt, src, opt.poison);   // 리자드맨 독침·독 폭탄
  if (opt.dot && tgt.team === 'enemy') { tgt.dotT = opt.dotDur; tgt.dotDps = src.atk * opt.dot; tgt.dotSrc = src; tgt.dotTick = 0.5; tgt.burn = false; }
  if (opt.knockback && tgt.team === 'enemy' && !tgt.data.totem && !tgt.data.cocoon) {
    // 공격자 반대 방향으로 0.15초 동안 밀림 (보스는 절반)
    const d = norm(tgt.x - src.x, tgt.y - src.y);
    const kb = opt.knockback * (tgt.data.boss ? 0.5 : 1);
    tgt.kbT = 0.15; tgt.kbVx = d.x * kb / 0.15; tgt.kbVy = d.y * kb / 0.15;
  }
  // 장신구: 흡혈, 평타 속성 효과
  if (src && src.team === 'player' && tgt.team === 'enemy') {
    const ls = accLifesteal(src);
    if (ls > 0) src.hp = Math.min(src.maxHp, src.hp + dmg * ls);
  }
  if (tgt.team === 'player' && src && src.team === 'enemy') accOnHurt(tgt, src);
  if (src && src.team === 'minion' && tgt.team === 'enemy' && dmg > 0) bondSummonHit(G.player, src, tgt);   // 번개 망령관: 과부하 망자 낙뢰
  if (tgt.hp > 0 && opt.ice && !opt.noElemFx && tgt.team === 'enemy') addChill(G.player, tgt, opt.chill === undefined ? (src && src.team === 'minion' ? fxLv(G.player, 'coldCrystal') + bondMinionChill(G.player) : 0) : opt.chill);   // 망령 얼음관 연결: 망자 한기 +2   // 망자 공격의 한기는 혼불 결정이 있을 때만 (2026-12-16)   // 내 냉기 적중은 한기 안 쌓음 (오라로), 망자는 1   // 냉기 적중 = 한기 1중첩 (따로 정하면 그만큼)
  if (tgt.hp > 0 && src && src.team === 'player' && tgt.team === 'enemy' && tgt.woundT > G.time) armsWoundHit(src, tgt, opt);   // 깊은 상처 (직접 공격만)
  if (tgt.hp <= 0) { tgt.hp = 0; onDeath(tgt, src); }
  else if (src && src.team === 'player' && !opt.fx) {
    accOnHit(src, tgt, baseMult, crit);
    if (opt.basic) accOnBasicHit(src, tgt);
    else if (src.skillWin > 0) accOnSkillHit(src, tgt);
  }
  return dmg;
}

// 사냥 골드: 처치하면 바로 보유 골드에 더함 (보급 상점에서 바로 씀)
function huntGold(u) {
  const g = META.GOLD, n = u.data.boss ? g.boss : Math.round(g.kill + g.killPer * (G.floor - 1));
  if (!n) return;
  const d = Meta.load(); d.gold += n; d.total += n; Meta.save();
  G.run.hunt = (G.run.hunt || 0) + n;
  addText(u, `+${n}💰`, '#ffd23f', !!u.data.boss, -34);
  spawnParticles(u.x, u.y, { n: u.data.boss ? 18 : 5, color: ['#ffd23f', '#fff2a8'], speed: 2.2, up: 4, size: 2, life: 0.6 });
}
function onDeath(u, src) {
  if (heroImmortal(u)) {                               // 40층 용사: 동료가 살아 있으면 HP 1 아래로 안 떨어짐 (즉사 없음)
    u.hp = 1; u.dead = false;
    if (!(u.immTxt > G.time)) { addText(u, '불굴', '#ffd23f', true, -70); u.immTxt = G.time + 1.2; }
    return;
  }
  if (u.team === 'player' && (tryWolfHeart(u) || talentLastStand(u) || tryPhoenix(u) || tryMetaRevive(u))) return;   // 늑대신의 심장이 부활 깃털보다 먼저
  if (u.team === 'enemy' && u.data.cultist && cultTrySacrifice(u)) return;
  if (u.team === 'enemy' && u.data.cultlead && leadTrySuicide(u)) return;   // 60층 교주: 죽지 않고 자결 연출 → 땅을 기는 늑대 (cultlead.js)   // 늑대인간 광신도: 죽지 않고 번제 의식 → 괴생명체 (cult.js)
  u.dead = true;
  if (u.team === 'minion') { minionDied(G.player, u); return; }
  if (u.team === 'enemy' && u.data.spore) { eyeSporeSwatted(u); return; }   // 눈알 포자를 쳐 냄: 보상·처치 효과 없음
  if (u.team === 'enemy') {
    if (G.run && !u.data.totem) {
      G.run.kills++; talentOnKill(G.player);
      if (!u.summon) huntGold(u);                         // 사냥 골드 (소환몹 없음)
      if (u.data.boss) { G.run.bosses++; const p = G.player; if (p && p.rerollRefill) p.rerolls = 3; setTimeout(() => Ach.watch(), 0); }
    }
    SFX.play(u.data.boss ? 'bossDie' : 'kill');
    Codex.kill(u.kind);
    if (u.data.hero) {                                  // 40층 용사: 쓰러지는 장면 재생 후 마지막 장면이 그 층에 남음
      G.map.obstacles.push({ obst: true, type: 'herocorpse', x: u.x, y: u.y, r: -1, t0: G.time, face: u.face, kind: u.kind });
      G.shake = 0.5; hitStop(0.15); addText(u, '용사 쓰러짐', '#ffe68a', true, -80);
      G.bfires = []; G.hazards = G.hazards.filter(h => !h.bfire); G.player.bfT = 0;   // 검은 불길 꺼짐
    }
    if (u.data.horror) horrorDeath(u);
    if (u.data.eyepriest) eyeDeath(u);                  // 눈알 사제: 떠다니던 눈알이 떨어짐 (걸어 둔 버프는 유지)
    if (u.data.tentacler) tentDeath(u);                 // 살점 사슬꾼: 묶고 있던 중이면 즉시 풀림                   // 괴생명체: 붙잡던 촉수 풀림
    if (u.data.wolf) wolfDeath(u);
    if (u.data.bloodp) bpDeath(u);
    if (u.data.cocoon) cocoonDeath(u);
    if (u.data.splitjaw) { sjDeath(u); tangledSplitDied(u); }   // 떨어져 나간 늑대면 보스 쪽 집계
    if (u.data.statue) statueDeath(u);
    if (u.data.crawler) crawlerDeath(u);
    HeroSpirit.onKill(u);                                // 40층 리자드맨 용사: 용사의 기운 (progress.js)
    if (u.data.tangled) tangledDeath(u);                 // 엉겨 붙은 짐승: 시체 더미 2초 → 사라짐, 떨어져 나간 늑대도 쓰러짐                   // 먹힌 석상: 돌무더기로 부서짐 → 1초 → 0.5초 사라짐                   // 살점 고치: 깨짐 시트 + 저지!                       // 피의 대사제: 살점 속으로 가라앉음 + 남은 광신도·괴생명체도 쓰러짐                       // 늑대인간 광전사: 눈빛 꺼지고 기울며 연기 속으로
    if (u.data.kingAI) {                                // 고블린 킹: 왕좌 자리에 쓰러진 모습이 남음 (death 시트 재생 후 마지막 프레임 유지)
      const th = G.map && G.map.obstacles.find(o => o.throne);
      if (th) { th.corpse = true; th.t0 = G.time; }
      G.hazards = []; G.shake = 0.5;
    }
    const br = SPRITE_ANIMS[u.kind] && SPRITE_ANIMS[u.kind].break;
    if (br && SPRITES[u.kind + '_break']) addEffect({ type: 'sheet', x: u.x, y: u.y, max: br.dur, kind: u.kind, anim: 'break', face: u.face });
    else if ((u.data.twin || u.data.tentacler || u.data.eyepriest || u.data.splitjaw) && SPRITES[u.kind + '_death']) addEffect({ type: 'sheet', x: u.x, y: u.y, max: SPRITE_ANIMS[u.kind].death.dur + 1.0, play: SPRITE_ANIMS[u.kind].death.dur, kind: u.kind, anim: 'death', face: u.face, pad: !!u.data.splitjaw });   // 쌍두 변이체: 사망 재생 후 1초 뒤 사라짐
    else if (!u.data.kingAI && !u.data.hero && !u.data.wolf && !u.data.bloodp && !u.data.cocoon && !u.data.statue && !u.data.tangled && !u.data.crawler && !u.selfBoom) addEffect({ type: 'puff', x: u.x, y: u.y, max: 0.5, color: '#bbb', r: 0.8 });
    gainExp(G.player, u.exp);
    accOnKill(G.player, u, src);
    if (u.data.drop) dropBossItem(u);
  } else {
    SFX.play('dead'); BGM.stop();
    Game.onPlayerDead();
  }
}

// ---------------- 투사체 ----------------
// opts: target(유도) 또는 vx/vy(직선), speed, mult, aoe, critBonus, kind, color, size
function fireProjectile(src, opts) {
  const p = Object.assign({ x: src.x, y: src.y, src, team: src.team, life: 3, size: 5, color: '#fff' }, opts);
  if (p.target) {
    const d = norm(p.target.x - p.x, p.target.y - p.y);
    p.vx = d.x * p.speed; p.vy = d.y * p.speed;
  }
  G.projectiles.push(p);
}

function updateProjectiles(dt) {
  const keep = [];
  for (const p of G.projectiles) {
    p.life -= dt;
    if (p.target && !p.target.dead) {
      const d = norm(p.target.x - p.x, p.target.y - p.y);
      p.vx = d.x * p.speed; p.vy = d.y * p.speed;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0 || p.x < 0 || p.y < 0 || p.x > CFG.MAP_W || p.y > CFG.MAP_H) {
      if (p.aoe) projectileImpact(p, null);
      continue;
    }
    let hitUnit = null;
    if (p.team !== 'enemy') {                          // 플레이어·망자 투사체 → 적
      for (const e of G.enemies) {
        if (!e.dead && dist(p, e) < 0.45 * (e.data.size || 1)) { hitUnit = e; break; }
      }
    } else {
      const pl = G.player;
      if (p.pierce) {                                   // 관통 (용사 검기): 닿은 대상마다 한 번씩, 계속 날아감
        p.hitSet = p.hitSet || new Set();
        for (const u of [pl].concat(pl.minions || [])) if (!u.dead && !p.hitSet.has(u) && dist(p, u) < (p.hitR || 0.45)) { p.hitSet.add(u); applyHit(p.src, u, p.mult); }
      } else if (!pl.dead && dist(p, pl) < 0.45) hitUnit = pl;
      else for (const m of (pl.minions || [])) if (!m.dead && dist(p, m) < 0.45 * (m.data.size || 1)) { hitUnit = m; break; }   // 망자도 맞음
    }
    if (hitUnit) { projectileImpact(p, hitUnit); continue; }
    keep.push(p);
  }
  G.projectiles = keep;
}

function projectileImpact(p, unit) {
  if (p.aoe) {
    addEffect({ type: 'explosion', x: p.x, y: p.y, max: 0.4, color: p.color, r: p.aoe });
    const targets = p.team !== 'enemy' ? G.enemies : [G.player].concat(G.player.minions || []);
    for (const t of targets) {
      if (!t.dead && dist(p, t) <= p.aoe) { G.hitFrom = p; applyHit(p.src, t, p.mult, Object.assign({ critBonus: p.critBonus }, p.hitOpt)); G.hitFrom = null; }
    }
  } else if (unit) {
    G.hitFrom = { x: p.x - (p.vx || 0) * 0.2, y: p.y - (p.vy || 0) * 0.2 };   // 투사체가 날아온 방향 (먹힌 석상 등 약점)
    applyHit(p.src, unit, p.mult, Object.assign({ critBonus: p.critBonus }, p.hitOpt));
    G.hitFrom = null;
    if (p.kind === 'wind' && typeof windBladeHit === 'function') windBladeHit(p);   // 뱀 무희: 꽃이 피고 흩어짐
    else addEffect({ type: 'spark', x: p.x, y: p.y, max: 0.2, color: p.color, r: 0.3 });
  }
}

// ---------------- 이펙트 / 텍스트 ----------------
function addEffect(e) { e.t = 0; G.effects.push(e); }
// 피해 숫자 색: 일반 흰색 / 치명 레몬색(크게 + !) / 화염 주황 / 화염 치명 진한 주황(크게 + !)
const DMG_COLOR = { normal: '#ffffff', normalCrit: '#fff04d', fire: '#ff9a3d', fireCrit: '#ff6a1a', ice: '#8fdcff', iceCrit: '#4ab4ff', volt: '#b49cff', voltCrit: '#8a5cff' };   // 뇌기 청보라 / 치명 진한 보라   // 냉기 하늘색 / 냉기 치명 진한 하늘색
function addText(u, str, color, big, dy) {
  str = String(str).replace(/\d+\.\d+/g, m => String(Math.round(+m)));   // 떠오르는 숫자는 소수점 없이
  G.texts.push({ x: u.x, y: u.y, str, color: color || '#fff', big: !!big, t: 0, max: 0.9, dy: dy || 0, jx: rand(-8, 8) });
}
function updateFx(dt) {
  for (const e of G.effects) e.t += dt;
  G.effects = G.effects.filter(e => e.t < e.max);
  for (const t of G.texts) t.t += dt;
  G.texts = G.texts.filter(t => t.t < t.max);
}

// 정산 보너스용 기록: 내가 준 피해(최고 한 방·5초 최고 DPS), 이번 층 피격 여부
function runDmg(src, tgt, dmg) {
  const r = G.run;
  if (tgt === G.player) { r.floorHurt = true; return; }
  if (tgt.team !== 'enemy' || src !== G.player) return;
  if (dmg > r.bestHit) r.bestHit = dmg;
  const W = META.BONUS.dpsWin;
  r.win.push([G.time, dmg]); r.winSum += dmg;
  while (r.win.length && r.win[0][0] < G.time - W) r.winSum -= r.win.shift()[1];
  const dps = r.winSum / W;
  if (dps > r.bestDps) r.bestDps = dps;
}
