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
    this.d = Object.assign({ gold: 0, total: 0, up: {} }, d || {});
    return this.d;
  },
  save() { try { localStorage.setItem('tower.meta', JSON.stringify(this.d)); } catch (e) {} if (typeof Cloud !== 'undefined') Cloud.queue(); },
  lv(id) { return this.load().up[id] || 0; },
  val(id) { const u = META_UPGRADES.find(x => x.id === id); return u ? u.per * this.lv(id) : 0; },
  locked(u) { const l = this.lv(u.id); return u.need && l < u.max && Codex.load().best < u.need(l) ? u.need(l) : 0; },
  canBuy(u) { const l = this.lv(u.id); return l < u.max && !this.locked(u) && this.load().gold >= u.cost(l); },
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
    p.accSlots = META.BASE_SLOTS + this.val('slots');
    p.bonusCharges = this.val('dodge');
    p.revives = this.val('revive');
    p.rerolls = this.val('reroll');
    p.cardN = 3 + this.val('cards');
    p.luck = this.val('luck');
    p.potions = p.maxPotions = this.val('potion');
    p.floorHeal = CFG.FLOOR_HEAL + this.val('floorHeal');
    p.expUp = this.val('exp');
    p.blockUp = this.val('block');
    p.cdRed = (p.cdRed || 0) + this.val('skillCd');
    p.equipSlots = META.EQUIP_SLOTS + this.val('equip');
    if (this.lv('startAcc')) p.pendingPicks = 1;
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
    const floors = Math.max(0, (clear ? FLOORS.length + 1 : G.floor) - (r.startFloor || 1));   // 이번 판에 직접 오른 층만
    const g = META.GOLD;
    const parts = [['처치', r.kills, r.kills * g.kill], ['보스', r.bosses, r.bosses * g.boss], ['오른 층', floors, floors * g.floor]];
    if (clear) parts.push(['20층 돌파', 1, g.clear]);
    let sum = parts.reduce((s, x) => s + x[2], 0);
    const gu = this.val('goldUp');
    if (gu) { const b = Math.round(sum * gu); parts.push(['골드 강화', `+${Math.round(gu * 100)}%`, b]); sum += b; }
    const d = this.load(); d.gold += sum; d.total += sum; this.save();
    return { sum, parts };
  },
  settleHtml(res) {
    if (!res) return '';
    return `<div class="settle">${res.parts.map(([n, c, v]) => `<span>${n} ${c} → <b>+${v}</b></span>`).join('')}</div>
      <div class="settle-sum">💰 골드 <b>+${res.sum}</b> <small>(보유 ${this.load().gold})</small></div>`;
  },
};

// 부활 강화: 한 판에 한 번
function tryMetaRevive(p) {
  if (!(p.revives > 0)) return false;
  p.revives--;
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
    const d = Meta.load();
    $('meta-gold').innerHTML = `💰 <b>${d.gold}</b> 골드`;
    const row = u => {
      const l = Meta.lv(u.id), max = l >= u.max, c = max ? 0 : u.cost(l), lk = Meta.locked(u), ok = !max && !lk && d.gold >= c;
      const cur = l ? u.text(u.per * l) : (u.base ? u.base() : '없음');
      const next = max ? '' : u.text(u.per * (l + 1));
      return `<div class="mrow${max ? ' max' : ''}">
        <div class="mic">${u.icon}</div>
        <div class="mname">${u.name}<div class="mdots">${'●'.repeat(l)}${'○'.repeat(u.max - l)}</div></div>
        <div class="mtxt">${cur}${next ? ` <span class="mnext">→ ${next}</span>` : ''}</div>
        <button class="mbuy" data-id="${u.id}" ${ok ? '' : 'disabled'}>${max ? '최대' : lk ? `🔒 ${lk}층 도달` : `💰 ${c}`}</button></div>`;
    };
    $('meta-body').innerHTML =
      `<h3>기본 능력치</h3><div class="mgrid">${META_UPGRADES.filter(u => u.cat === 'base').map(row).join('')}</div>
       <h3>특수 강화</h3><div class="mgrid">${META_UPGRADES.filter(u => u.cat === 'special').map(row).join('')}</div>`;
    $('meta-body').querySelectorAll('.mbuy').forEach(b => b.onclick = () => {
      if (Meta.buy(b.dataset.id)) { SFX.play('levelup'); this.render(); }
    });
    if (typeof fitOverlay === 'function') fitOverlay($('meta'));
  },
};

// 회복 물약 (영구 강화): R키·칸 탭
function usePotion(p) {
  if (!p || p.dead || !(p.potions > 0) || p.hp >= p.maxHp) return false;
  p.potions--;
  const h = Math.round(p.maxHp * 0.4);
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
    const stats = [
      ['HP', `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`],
      ['공격력', p.atk.toFixed(1)],
      ['방어력', `${p.def.toFixed(1)} <small>(받는 피해 -${pct(red)})</small>`],
      ['치명타', pct(p.crit)],
      ['공격 속도', p.atkSpd.toFixed(2) + '회/초'],
      ['이동 속도', p.spd.toFixed(2)],
      ['스킬 피해', '+' + pct(p.skillDmg || 0)],
      ['스킬 쿨 감소', pct(p.cdRed || 0)],
      ['흡혈', pct(p.lifesteal || 0)],
      ['초당 회복', pct(p.regen || 0)],
      ['막기 피해 감소', pct(CFG.BLOCK.reduce + (p.blockUp || 0))],
      ['구르기', `${dodgeStat(p, 'charges')}번 연속 · 쿨 ${dodgeStat(p, 'cd')}초`],
      ['층 이동 회복', pct(p.floorHeal || CFG.FLOOR_HEAL)],
      ['경험치', p.expUp ? '+' + pct(p.expUp) : '기본'],
    ];
    const left = [
      ['회복 물약', p.maxPotions ? `${p.potions}/${p.maxPotions}` : '없음'],
      ['부활', p.revives > 0 ? `${p.revives}번 남음` : (Meta.lv('revive') ? '사용함' : '없음')],
      ['다시 뽑기', `${p.rerolls || 0}번 남음`],
    ];
    const skills = p.skills.map((s, i) => { const k = SKILLS[s.id];
      return `<div class="eq-sk">${skillIconImg(s.id, 'eq-ic')}<b>${i ? 'E' : 'Q'} ${k.name}</b> <small>쿨 ${skillCdOf(p, i).toFixed(1)}초</small></div>`; }).join('');
    const itemRow = id => { const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, E = comboDef(groupOf(a));
      const d = a.udesc || a.desc || '';
      return `<div class="eq-item" style="border-color:${R.color}">${a.icon ? `<img src="${a.icon}" alt="">` : `<span class="eq-el" style="color:${E.color}">${E.icon}</span>`}
        <div><b style="color:${R.color}">${a.name}</b> <small>${R.name} · ${accStatText(a)}</small><div class="eq-d"><span class="s">${shortOf(id, d)}</span><span class="l">${d}</span></div></div></div>`; };
    const accs = accList(p), eqs = equipList(p);
    const groups = [...new Set(accs.map(id => groupOf(ACC_BY_ID[id])))];
    const combos = groups.map(g => { const E = comboDef(g), n = comboCount(p, g), t = comboTier(p, g);
      return `<div class="eq-combo"><b style="color:${E.color}">${E.icon} ${E.name} ${n}개 ${'★'.repeat(t)}</b> ${E.tiers.map(x => `<span class="${n >= x.n ? 'on' : ''}">${x.n}개: <span class="s">${(SHORT_TIER[g] || [])[E.tiers.indexOf(x)] || x.desc}</span><span class="l">${x.desc}</span></span>`).join('')}</div>`; }).join('');
    $('equip-sub').textContent = `${CLASSES[p.cls].name} Lv.${p.lv} · ${G.floor}층`;
    $('equip-body').innerHTML = `
      <div class="eq-col">
        <h3>능력치</h3><table class="eq-stats">${stats.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
        <h3>기술</h3>${skills}
        <h3>남은 것</h3><table class="eq-stats">${left.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
      </div>
      <div class="eq-col wide">
        <h3>장신구 <small>${accs.length}/${slotsOf(p)}</small></h3>${combos}${accs.map(itemRow).join('') || '<div class="eq-none">없음</div>'}
        <h3>장비 <small>${eqs.length}/${slotsOf(p, true)}</small></h3>${eqs.map(itemRow).join('') || '<div class="eq-none">없음 (보스가 떨어뜨림)</div>'}
      </div>`;
    $('equip-body').scrollTop = 0;
  },
};
