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
  save() { try { localStorage.setItem('tower.meta', JSON.stringify(this.d)); } catch (e) {} },
  lv(id) { return this.load().up[id] || 0; },
  val(id) { const u = META_UPGRADES.find(x => x.id === id); return u ? u.per * this.lv(id) : 0; },
  canBuy(u) { const l = this.lv(u.id); return l < u.max && this.load().gold >= u.cost(l); },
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
    if (this.lv('startAcc')) p.pendingPicks = 1;
  },
  // 판 끝 정산: 이번 판 기록(G.run)으로 골드 계산 → 저장
  settle(clear) {
    const r = G.run;
    if (!r || r.settled) return null;
    r.settled = true;
    const floors = clear ? FLOORS.length : Math.max(0, G.floor - 1);
    const g = META.GOLD;
    const parts = [['처치', r.kills, r.kills * g.kill], ['보스', r.bosses, r.bosses * g.boss], ['오른 층', floors, floors * g.floor]];
    if (clear) parts.push(['20층 돌파', 1, g.clear]);
    const sum = parts.reduce((s, x) => s + x[2], 0);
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
      const l = Meta.lv(u.id), max = l >= u.max, c = max ? 0 : u.cost(l), ok = !max && d.gold >= c;
      const cur = l ? u.text(u.per * l) : (u.base ? u.base() : '없음');
      const next = max ? '' : u.text(u.per * (l + 1));
      return `<div class="mrow${max ? ' max' : ''}">
        <div class="mic">${u.icon}</div>
        <div class="mname">${u.name}<div class="mdots">${'●'.repeat(l)}${'○'.repeat(u.max - l)}</div></div>
        <div class="mtxt">${cur}${next ? ` <span class="mnext">→ ${next}</span>` : ''}</div>
        <button class="mbuy" data-id="${u.id}" ${ok ? '' : 'disabled'}>${max ? '최대' : `💰 ${c}`}</button></div>`;
    };
    $('meta-body').innerHTML =
      `<h3>기본 능력치</h3>${META_UPGRADES.filter(u => u.cat === 'base').map(row).join('')}
       <h3>특수 강화</h3>${META_UPGRADES.filter(u => u.cat === 'special').map(row).join('')}`;
    $('meta-body').querySelectorAll('.mbuy').forEach(b => b.onclick = () => {
      if (Meta.buy(b.dataset.id)) { SFX.play('levelup'); this.render(); }
    });
    if (typeof fitOverlay === 'function') fitOverlay($('meta'));
  },
};
