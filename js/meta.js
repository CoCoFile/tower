// ============================================================
// meta.js — 영구 강화 (성장형 로그라이크)
//  판이 끝나면 골드 정산 → 타이틀 '⚒ 강화'에서 영구 능력치·특수 강화 구매
//  기록: localStorage tower.meta = { gold, up: { id: 단계 } }
// ============================================================
const Meta = {
  d: null,
  load() {
    if (this.d) return this.d;
    let d = null;
    try { d = JSON.parse(localStorage.getItem('tower.meta')); } catch (e) {}
    this.d = Object.assign({ gold: 0, total: 0, up: {}, ach: {}, mast: {} }, d || {});
    this.d.ach = this.d.ach || {}; this.d.mast = this.d.mast || {};
    if (typeof ACC_RENAMED !== 'undefined') for (const [o, n] of Object.entries(ACC_RENAMED)) {   // 2026-12-16 장신구 개편: 없어진 장신구의 숙련은 이어받는 장신구로
      if (this.d.mast[o]) { this.d.mast[n] = Math.max(this.d.mast[n] || 0, this.d.mast[o]); delete this.d.mast[o]; }
      if (this.d.startMast === o) this.d.startMast = n;
    }
    for (const id of Object.keys(this.d.mast)) if (typeof ACC_BY_ID !== 'undefined' && !ACC_BY_ID[id]) delete this.d.mast[id];   // 남은 옛 id는 지움
    // 2026-12-09: 물약·다시 뽑기·시작 장신구·부활은 영구 강화 → 판마다 사는 소모품. 이미 산 단계는 쓴 골드를 돌려줌
    const old = { revive: () => 300, startAcc: () => 150, reroll: l => 80 + 60 * l, potion: l => 120 + 100 * l };
    let back = 0;
    for (const [id, c] of Object.entries(old)) { const n = this.d.up[id] || 0; for (let l = 0; l < n; l++) back += c(l); delete this.d.up[id]; }
    for (const [id, n] of Object.entries(this.d.up)) { const u = LEGACY_UPGRADES.find(x => x.id === id); if (u) for (let l = 0; l < n; l++) back += u.cost(l); delete this.d.up[id]; }   // 옛 영구 강화 전부 환급
    if (back) { this.d.gold += back; this.d.refund = (this.d.refund || 0) + back; try { localStorage.setItem('tower.meta', JSON.stringify(this.d)); } catch (e) {} }
    return this.d;
  },
  save() { try { localStorage.setItem('tower.meta', JSON.stringify(this.d)); } catch (e) {} if (typeof Cloud !== 'undefined') Cloud.queue(); },
  lv(id) { return this.load().up[id] || 0; },
  val(id) { const u = META_UPGRADES.find(x => x.id === id); return u ? u.per * this.lv(id) : 0; },
  locked(u) { const l = this.lv(u.id); return u.need && l < u.max && Codex.load().best < u.need(l) ? u.need(l) : 0; },
  // 업적으로 잠긴 강화 (이미 한 단계라도 산 건 계속 열림)
  achLock(u) { return u.ach && !this.lv(u.id) && !Ach.done(u.ach) ? ACH_BY_ID[u.ach] : null; },
  canBuy(u) { const l = this.lv(u.id); return l < u.max && !this.locked(u) && !this.achLock(u) && this.load().gold >= u.cost(l); },
  // 고를 수 있는 출발 층
  startFloors() { return START_FLOORS.slice(0, 1 + this.lv('startFloor')); },
  startPick() { let n = 1; try { n = +localStorage.getItem('tower.startFloor') || 1; } catch (e) {} return this.startFloors().some(f => f.n === n) ? n : 1; },
  setStart(n) { try { localStorage.setItem('tower.startFloor', n); } catch (e) {} },
  buy(id) {
    const u = META_UPGRADES.find(x => x.id === id);
    if (!u || !this.canBuy(u)) return false;
    const d = this.load();
    d.gold -= u.cost(this.lv(id)); d.up[id] = this.lv(id) + 1; this.save();
    return true;
  },
  // 출발할 때 플레이어에 적용
  applyTo(p) {
    p.atk += this.val('atk'); p.def += this.val('def');
    p.maxHp += this.val('hp'); p.hp = p.maxHp;
    p.crit += this.val('crit');
    // 스토리 해금 (30층 사냥꾼 구르기 2회 · 35층 대드루이드 장신구 12칸·카드 4장 · 40층 용사 장신구 20칸·장비 4칸)
    p.accSlots = Story.on('hero') ? 20 : Story.on('slots12') ? 12 : META.BASE_SLOTS;
    p.bonusCharges = Story.on('dodge2') ? 1 : 0;
    p.revives = 0; p.rerolls = 0; p.potions = 0; p.maxPotions = 0;   // 소모품은 출발 준비 창에서 (Shop.applyRun)
    p.cardN = Story.on('slots12') ? 4 : 3;
    p.mast = {}; for (const [k, v] of Object.entries(this.load().mast || {})) p.mast[k] = Math.min(MASTERY_MAX, v);   // 장신구 숙련 (고유 효과 %)
    p.luck = this.val('luck');
    p.focus = this.val('focus');       // 세트 집중: 카드 1장을 가장 많이 모은 세트에서
    p.floorHeal = CFG.FLOOR_HEAL + this.val('floorHeal');
    p.expUp = this.val('exp');
    p.blockUp = this.val('block');
    p.cdRed = (p.cdRed || 0) + this.val('skillCd');
    p.equipSlots = Story.on('hero') ? 4 : META.EQUIP_SLOTS;
    Talent.applyTo(p);                 // 특성 포인트
  },
  // 물약·다시 뽑기를 최대로 강화했으면 보스를 잡을 때마다 다시 채움
  isMax(id) { const u = META_UPGRADES.find(x => x.id === id); return !!u && this.lv(id) >= u.max; },
  bossRefill(p) {
    return;   // 2026-12-09: 소모품으로 바뀌어 보스 처치 충전은 없음 (상점에서 삼)
    if (!p || p.dead) return;
    const got = [];
    if (this.isMax('potion') && p.potions < p.maxPotions) { p.potions = p.maxPotions; got.push('물약'); }
    if (this.isMax('reroll') && (p.rerolls || 0) < this.val('reroll')) { p.rerolls = this.val('reroll'); got.push('다시 뽑기'); }
    if (got.length) addText(p, got.join('·') + ' 충전', '#8fd8ff', true, -64);
  },
  // 높은 층에서 출발: 그 층 평균 레벨까지 올림 (레벨마다 장신구 고르기)
  boostTo(p, lv) {
    while (p.lv < lv) { levelUp(p); }
    p.hp = p.maxHp; G.texts = [];
  },
  // 판 끝 정산: 이번 판 기록(G.run)으로 골드 계산 → 저장
  settle(clear) {
    const r = G.run;
    if (!r || r.settled) return null;
    r.settled = true;
    Gear.endRun();                     // 횟수 다 쓴 보스 장비는 부서짐
    const floors = Math.max(0, (clear ? FLOORS.length + 1 : G.floor) - (r.startFloor || 1));   // 이번 판에 직접 오른 층만
    const g = META.GOLD;
    const parts = [['사냥 (받음)', r.kills, r.hunt || 0], ['오른 층', floors, floors * g.floor]];   // 사냥 골드는 이미 받음
    if (clear) parts.push([FLOORS.length + '층 돌파', 1, g.clear]);
    // 보너스
    const B = META.BONUS, rec = this.records(), best = [];
    const mark = (k, v, lower) => { const o = rec[k]; if (v > 0 && (o == null || (lower ? v < o : v > o))) { rec[k] = v; best.push(k); return ' <i>최고 기록</i>'; } return ''; };
    if (r.fast) parts.push(['빠른 클리어', r.fast + '층', r.fast * B.fast]);
    if (r.noHit) parts.push(['무피격', r.noHit + '층', r.noHit * B.noHit]);
    const dps = Math.round(r.bestDps || 0), hit = Math.round(r.bestHit || 0);
    if (dps) parts.push(['최고 DPS' + mark('dps', dps), dps, Math.min(B.dpsMax, Math.round(dps / B.dpsPer))]);
    if (hit) parts.push(['최고 한 방' + mark('hit', hit), hit, Math.min(B.hitMax, Math.round(hit / B.hitPer))]);
    if (clear) {
      const t = Math.round(G.time - (r.t0 || 0)), par = floors * B.timePer;
      const tb = Math.min(B.timeMax, Math.max(0, Math.round((par - t) / B.timeDiv)));
      parts.push(['돌파 시간' + mark('time' + (r.startFloor || 1), t, true), `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, tb]);
    }
    if (best.length) this.saveRecords(rec);
    let sum = parts.reduce((s, x) => s + x[2], 0);
    const gu = this.val('goldUp');
    if (gu) { const b = Math.round(sum * gu); parts.push(['골드 강화', `+${Math.round(gu * 100)}%`, b]); sum += b; }
    const d = this.load(), add = sum - (r.hunt || 0); d.gold += add; d.total += add; this.save();
    return { sum, parts, unl: r.unl || [], spirit: r.spirit || [] };
  },
  records() { try { return JSON.parse(localStorage.getItem('tower.records')) || {}; } catch (e) { return {}; } },
  saveRecords(r) { try { localStorage.setItem('tower.records', JSON.stringify(r)); } catch (e) {} },
  settleHtml(res) {
    if (!res) return '';
    return `<div class="settle">${res.parts.map(([n, c, v]) => `<span class="sn">${n}</span><span class="sc">${c}</span><b>+${v}</b>`).join('')}</div>
      <div class="settle-sum">💰 골드 <b>+${res.sum}</b> <small>보유 ${this.load().gold}</small></div>`
      + HeroSpirit.settleLine(res.spirit)
      + (G.player && (G.player.blessings || []).length ? `<div class="settle-sum">✨ 축복 <b>${G.player.blessings.map(b => `${b.icon} ${b.name}`).join(' · ')}</b></div>` : '')
      + (res.unl && res.unl.length ? `<div class="settle-unl"><div class="su-h">🔓 해금</div>${res.unl.map(u => `<div class="su-r"><span>${unlIcon(u)}</span><b>${u.name}</b></div>`).join('')}</div>` : '');
  },
};

// 부활 강화: 한 판에 한 번
function tryMetaRevive(p) {
  if (!(p.revives > 0)) return false;
  if (vampNoRevive(p)) return false;                                     // 피의 성배: 부활 깃털 사용 불가
  p.revives--;
  if (G.run) G.run.revUsed = true;   // 용사의 기운: 부활 없이 조건
  p.hp = Math.round(p.maxHp * META.REVIVE_HP); p.dead = false; p.invulnT = Math.max(p.invulnT, 2);
  p.stunT = 0;
  addText(p, '부활!', '#7dffb0', true, -56);
  HUD.banner('부활!', '탑의 가호로 다시 일어났다');
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.8, color: '#7dffb0', r: 2.2 });
  spawnParticles(p.x, p.y, { n: 26, color: ['#7dffb0', '#fff'], speed: 3.5, up: 6, size: 3, life: 0.9 });
  for (const e of G.enemies) if (!e.dead && dist(e, p) <= 2.5 && !e.data.kingAI) {   // 주변 적 밀쳐냄
    const d = norm(e.x - p.x, e.y - p.y); e.x += d.x * 1.2; e.y += d.y * 1.2; clampToMap(e);
  }
  SFX.play('levelup');
  return true;
}

// ---------------- 강화 화면 ----------------
const MetaUI = {
  from: 'title',
  tab: 'talent',
  open(from) {
    this.from = from || 'title';
    this.render();
    ['title', 'dead', 'victory'].forEach(id => HUD.show(id, false));
    HUD.show('meta', true);
  },
  close() {
    HUD.show('meta', false);
    Game.toTitle();
  },
  render() {
    Talent.d();                        // 옛 특성 포인트 환급 처리
    const d = Meta.load();
    $('meta-gold').innerHTML = `💰 <b>${d.gold}</b> 골드` + (this.tab === 'mastery' && Mastery.spiritOn() ? ` <span class="mspirit-have"><img src="${HERO_SPIRIT.icon}" alt=""> ✦ <b>${Mastery.spirit()}</b></span>` : '') + (d.refund ? ` <span class="mrefund">강화 개편 환급 +${d.refund}</span>` : '');
    const row = u => {
      const l = Meta.lv(u.id), max = l >= u.max, c = max ? 0 : u.cost(l), lk = Meta.locked(u), ok = !max && !lk && d.gold >= c;
      const cur = l ? u.text(u.per * l) : (u.base ? u.base() : '없음');
      const next = max ? '' : u.text(u.per * (l + 1));
      const al = Meta.achLock(u);
      if (al) return `<div class="mrow locked"><div class="mic">${u.icon}</div><div class="mname">${u.name}</div><div class="mtxt">🔒 업적 <b>${al.name}</b> <span class="mnext">${al.desc}</span></div><button class="mbuy" disabled>잠김</button></div>`;
      return `<div class="mrow${max ? ' max' : ''}">
        <div class="mic">${u.icon}</div>
        <div class="mname">${u.name}<div class="mdots">${'●'.repeat(l)}${'○'.repeat(u.max - l)}</div></div>
        <div class="mtxt">${cur}${next ? ` <span class="mnext">→ ${next}</span>` : ''}</div>
        <button class="mbuy" data-id="${u.id}" ${ok ? '' : 'disabled'}>${max ? '최대' : lk ? `🔒 ${lk}층 도달` : `💰 ${c}`}</button></div>`;
    };
    // 탭: 기본 능력치 / 특수 강화 (탭 이름 옆 숫자 = 지금 살 수 있는 개수)
    const canBuy = u => Meta.canBuy(u);
    const tabs = [['talent', '저주 상쇄'], ['mastery', '숙련'], ['ach', '기록']];
    $('meta-tabs').innerHTML = tabs.map(([id, name]) => {
      const n = id === 'talent' ? Talent.free() : id === 'ach' ? Ach.claimable().length : id === 'mastery' ? Mastery.list().filter(x => Mastery.canBuy(x.id)).length : META_UPGRADES.filter(u => u.cat === id && canBuy(u)).length;
      return `<button data-tab="${id}" class="${this.tab === id ? 'on' : ''}">${name}${n ? ` <span class="mtab-n">${n}</span>` : ''}</button>`;
    }).join('');
    $('meta-tabs').querySelectorAll('button').forEach(b => b.onclick = () => {
      if (this.tab === b.dataset.tab) return;
      this.tab = b.dataset.tab; SFX.play('click'); this.render(); $('meta-body').scrollTop = 0;
    });
    const body = $('meta-body'), keep = body.scrollTop;   // 사고 나서 다시 그려도 스크롤 위치 유지
    if (this.tab === 'talent') body.innerHTML = Talent.html();
    else if (this.tab === 'ach') body.innerHTML = Ach.html();
    else if (this.tab === 'mastery') body.innerHTML = Mastery.html();
    else body.innerHTML = `<div class="mlist">${META_UPGRADES.filter(u => u.cat === this.tab).map(row).join('')}</div>`;
    body.scrollTop = keep;
    body.querySelectorAll('.mbuy[data-id]').forEach(b => b.onclick = () => {
      if (Meta.buy(b.dataset.id)) { SFX.play('levelup'); this.render(); }
    });
    body.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { if (Ach.claim(b.dataset.claim)) { SFX.play('loot'); this.render(); } });
    Talent.bind(body, () => this.render());
    body.querySelectorAll('[data-mel]').forEach(b => b.onclick = () => { if (Mastery.el === b.dataset.mel) return; Mastery.el = b.dataset.mel; SFX.play('click'); this.render(); $('meta-body').scrollTop = 0; });
    body.querySelectorAll('[data-mast]').forEach(b => b.onclick = e => { e.stopPropagation(); if (Mastery.buy(b.dataset.mast)) { SFX.play('levelup'); this.render(); } });
    body.querySelectorAll('[data-mspirit]').forEach(b => b.onclick = e => { e.stopPropagation(); if (Mastery.openBySpirit(b.dataset.mspirit)) { SFX.play('loot'); this.render(); } });   // 용사의 기운으로 판 수 조건 채움
    body.querySelectorAll('[data-mrow]').forEach(r => bindPress(r, () => {}, () => { SFX.play('click'); ItemDetail.mast(r.dataset.mrow, () => this.render(), false); }));
    if (typeof fitOverlay === 'function') fitOverlay($('meta'));
  },
};

// 회복 물약 (영구 강화): H키·칸 탭
function usePotion(p) {
  if (!p || p.dead || !(p.potions > 0) || p.hp >= p.maxHp) return false;
  p.potions--;
  const h = Math.round(p.maxHp * 0.4 * healMul(p, 'potion'));         // 흡혈 2세트·혈관 바늘·광기의 띠·변신: 물약 회복 깎임
  p.hp = Math.min(p.maxHp, p.hp + h);
  addText(p, '+' + h, '#7dffb0', true, -40);
  spawnParticles(p.x, p.y, { n: 14, color: ['#7dffb0', '#c9ffdd'], speed: 1.5, up: 4, size: 3, life: 0.7 });
  SFX.play('pick');
  return true;
}

// ---------------- 장비·능력치 창 (게임 중 I키 / 오른쪽 위 버튼) ----------------
const EquipUI = {
  render(p) {
    const pct = v => Math.round(v * 100) + '%';
    const red = 1 - CFG.DEF_K / (CFG.DEF_K + p.def);
    // 주요 능력치는 큰 칸, 나머지는 0·기본값이면 숨기고 값이 있는 것만 작게
    const main = [
      ['♥', 'HP', `${Math.ceil(p.hp)}<small> / ${Math.round(p.maxHp)}</small>`],
      ['⚔', '공격력', Math.round(p.atk)],
      ['🛡', '방어력', `${Math.round(p.def)}<small> -${pct(red)}</small>`],
      ['✦', '치명타', pct(p.crit)],
      ['⚡', '공격 속도', Math.round(p.atkSpd * 100) + '%'],
      ['👟', '이동 속도', Math.round(p.spd / (CLASSES[p.cls].spd || p.spd) * 100) + '%'],
    ];
    const extra = [
      [(p.blessings || []).length > 0, '축복', (p.blessings || []).map(b => `${b.icon} ${b.name}`).join(' · ')],   // 45층 해금 뒤 최대 2개
      [fireAtk(p) > 0, '화기 속성', fireAtk(p)],
      [iceAtk(p) > 0, '냉기 속성', iceAtk(p)],
      [voltAtk(p) > 0, '뇌기 속성', voltAtk(p)],
      [crystalMax(p) > 0, '얼음 결정', `${crystalCount(p)}/${crystalMaxEff(p)}`],
      [minionCap(p) > 0, '망자', `${(p.minions || []).filter(m => !m.dead).length}/${minionCap(p)}`],
      [p.skillDmg > 0, '스킬 피해', '+' + pct(p.skillDmg)],
      [p.cdRed > 0, '스킬 쿨타임', '-' + pct(p.cdRed)],
      [p.lifesteal > 0, '흡혈', pct(p.lifesteal)],
      [p.regen > 0, '초당 회복', pct(p.regen)],
      [p.blockUp > 0, '막기 피해 감소', pct(CFG.BLOCK.reduce + p.blockUp)],
      [dodgeStat(p, 'charges') > 1, '회피 연속', dodgeStat(p, 'charges') + '회'],
      [p.floorHeal > CFG.FLOOR_HEAL, '층 이동 회복', pct(p.floorHeal)],
      [p.expUp > 0, '경험치', '+' + pct(p.expUp)],
      [p.maxPotions > 0, '회복 물약', `${p.potions}/${p.maxPotions}`],
      [Meta.lv('revive') > 0, '부활', p.revives > 0 ? `${p.revives}회` : '사용함'],
      [!!p.rerollRefill, '다시 뽑기', `${p.rerolls || 0}회`],
    ].filter(x => x[0]);
    const skills = p.skills.map((s, i) => { const k = SKILLS[s.id];
      return `<div class="eq-sk">${skillIconImg(s.id, 'eq-ic')}<span><b>${i ? 'E' : 'Q'}</b> ${k.name}</span><small>${Math.round(skillCdOf(p, i))}초</small></div>`; }).join('');
    // 장신구·장비: 아이콘 칸 그리드 (이름 + 한 줄). 누르면 자세히 창
    const tile = id => { const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, E = comboDef(groupOf(a));
      return `<button class="eq-tile" data-id="${id}" style="border-color:${R.color}">${a.icon ? `<img src="${a.icon}" alt="">` : `<span class="eq-el" style="color:${E.color}">${E.icon}</span>`}
        <span class="t"><b style="color:${R.color}">${a.name}${accLvUp(p, a, false)}</b><small>${shortOf(id, a.udesc || a.desc || '')}</small></span></button>`; };
    const accs = accList(p), eqs = equipList(p);
    const groups = [...new Set(accs.map(id => groupOf(ACC_BY_ID[id])))].filter(g => comboDef(g).tiers && comboDef(g).tiers.length);
    const combos = groups.map(g => { const E = comboDef(g), n = comboCount(p, g), names = SHORT_TIER[g] || [];
      const on = E.tiers.map((t, i) => n >= t.n ? i : -1).filter(i => i >= 0), nx = E.tiers.findIndex(t => n < t.n);
      return `<div class="eq-combo" style="border-color:${E.color}"><b style="color:${E.color}">${E.icon} ${E.name} ${n}개</b>
        ${on.length ? `<span class="on">✔ ${on.map(i => names[i] || E.tiers[i].desc).join(' · ')}</span>` : ''}
        ${nx >= 0 ? `<span class="nx">다음 ${E.tiers[nx].n}개: ${names[nx] || E.tiers[nx].desc}</span>` : '<span class="on">완성</span>'}</div>`; }).join('');
    $('equip-sub').textContent = `${CLASSES[p.cls].name} Lv.${p.lv} · ${G.floor}층`;
    $('equip-body').innerHTML = `
      <div class="eq-col">
        <div class="eq-main">${main.map(([ic, k, v]) => `<div class="eq-stat"><span class="ic">${ic}</span><span class="k">${k}</span><span class="v">${v}</span></div>`).join('')}</div>
        ${extra.length ? `<div class="eq-extra">${extra.map(([, k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>` : ''}
        <h3>기술</h3>${skills}
      </div>
      <div class="eq-col wide">
        <h3>장신구 <small>${accs.length}/${slotsOf(p)}</small></h3>${combos}
        <div class="eq-grid">${accs.map(tile).join('') || '<div class="eq-none">없음</div>'}</div>
        <h3>장비 <small>${eqs.length}/${slotsOf(p, true)}</small></h3>
        <div class="eq-grid">${eqs.map(tile).join('') || '<div class="eq-none">없음</div>'}</div>
      </div>`;
    $('equip-body').querySelectorAll('.eq-tile').forEach(b => b.onclick = () => { SFX.play('click'); HUD.openAccDetail(ACC_BY_ID[b.dataset.id]); });
    $('equip-body').scrollTop = 0;
  },
};

// ---------------- 오토 장신구 설정 창: 노릴 세트 최대 3개 (누른 순서 = 우선순위) ----------------
const AutoSetUI = {
  render() {
    const sel = autoSets();
    const els = SET_GROUPS.filter(([el]) => ACTIVE_ELEMENTS.includes(el));   // 화기·냉기·뇌기·기예
    const rows = els.map(([el, L]) => {
      const E = ELEMENTS[el] || {};
      return `<div class="as-row"><div class="as-el" style="color:${E.color || '#ccc'}">${E.icon || ''} ${E.name || el}</div>${Object.keys(L).map(g => {
        const S = L[g], i = sel.indexOf(g);
        return `<button class="as-set${i >= 0 ? ' on' : ''}" data-g="${g}" style="--c:${S.color}">${i >= 0 ? `<b class="as-n">${i + 1}</b>` : ''}<span class="as-ic">${S.icon}</span><span class="as-nm">${S.name}</span></button>`;
      }).join('')}</div>`;
    }).join('');
    $('autoset-body').innerHTML = `<div class="as-help">우선 세트 최대 ${AUTO_SETS_MAX}개 · 누른 순서 = 우선순위</div>
      ${rows}
      <div class="as-sel">${sel.length ? sel.map((g, i) => `<span style="color:${setLine(g).color}">${i + 1}순위 ${setLine(g).icon} ${setLine(g).name}</span>`).join(' · ') : '<span class="as-none">선택 없음 · 자동</span>'}</div>
      <label class="as-noblood"><input type="checkbox" id="as-noblood"${autoNoBlood() ? ' checked' : ''}> 🩸 혈교 장신구 고르지 않기 (오토)</label>
      `;
    const nb = $('as-noblood'); if (nb) nb.onchange = () => { try { localStorage.setItem('tower.autoNoBlood', nb.checked ? '1' : '0'); } catch (e) {} SFX.play('click'); };
    $('autoset-body').querySelectorAll('.as-set').forEach(b => b.onclick = () => {
      SFX.play('click');
      const g = b.dataset.g, cur = autoSets(), i = cur.indexOf(g);
      if (i >= 0) cur.splice(i, 1); else if (cur.length < AUTO_SETS_MAX) cur.push(g); else return;
      setAutoSets(cur); this.render();
    });
    if (typeof fitOverlay === 'function') fitOverlay($('autoset'));
  },
};
