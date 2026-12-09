// ============================================================
// progress.js — 판 밖 성장 (2026-12-09 강화 개편)
//  업적(해금 + 보상 골드) · 소모품(판마다 구매) · 축복 뽑기 · 장신구 숙련 · 특성 포인트(공격·방어·속도)
//  기록은 Meta.d (tower.meta): ach{id:1 받음} · mast{id:n} · tal{atk,def,spd} · talPts(산 포인트)
// ============================================================
const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
const CONS_BY_ID = Object.fromEntries(CONSUMABLES.map(c => [c.id, c]));

// ---------------- 스토리 해금 ----------------
// Story.has = 지금 기록 기준(타이틀·준비 창), G.unlock = 판을 시작할 때 기준(판 중에는 안 바뀜 → 다음 판부터)
const Story = {
  has(id) {
    const u = STORY_UNLOCKS.find(x => x.id === id); if (!u) return true;
    const c = Codex.load();
    if (u.boss) return !!(c.mobs[u.boss] && c.mobs[u.boss].kill > 0);
    if (u.floor) return (c.best || 0) > u.floor;
    return false;
  },
  snapshot() { const o = {}; for (const u of STORY_UNLOCKS) o[u.id] = this.has(u.id); return o; },
  on(id) { return G.unlock ? !!G.unlock[id] : this.has(id); },     // 판 중
  // 타이틀로 돌아올 때 새로 열린 것 알림 (한 번만)
  fresh() {
    const m = Meta.load(); m.seenUnl = m.seenUnl || [];
    const n = STORY_UNLOCKS.filter(u => this.has(u.id) && !m.seenUnl.includes(u.id));
    if (n.length) { m.seenUnl.push(...n.map(u => u.id)); Meta.save(); }
    return n;
  },
};

// ---------------- 업적 ----------------
const Ach = {
  stat(k) {
    const c = Codex.load(), mobs = Object.entries(c.mobs || {});
    if (k === 'bosses') return mobs.reduce((s, [kind, m]) => s + (ENEMIES[kind] && ENEMIES[kind].boss ? m.kill || 0 : 0), 0);
    if (k === 'kills') return mobs.reduce((s, [, m]) => s + (m.kill || 0), 0);
    if (k === 'floor') return Math.max(0, (c.best || 0) - 1);
    if (k === 'clears') return c.clears || 0;
    if (k === 'runs') return c.runs || 0;
    if (k === 'set8') return c.set8 ? 1 : 0;
    const got = Object.keys(c.items || {}).filter(id => c.items[id] === 2 && ACC_BY_ID[id]).map(id => ACC_BY_ID[id]);
    if (k === 'sig') return got.filter(a => a.rarity === 'sig' && !a.boss).length;
    if (k === 'equip') return got.filter(a => a.boss).length;
    if (k === 'master') return Object.keys(c.maxed || {}).length;
    return 0;
  },
  done(id) { const a = ACH_BY_ID[id]; return !!a && this.stat(a.stat) >= a.goal; },
  unlocked(key) { return ACHIEVEMENTS.some(a => a.unlock.includes(key) && this.done(a.id)); },
  claimable() { const m = Meta.load(); return ACHIEVEMENTS.filter(a => this.done(a.id) && !m.ach[a.id]); },
  claim(id) {
    const a = ACH_BY_ID[id], m = Meta.load();
    if (!a || !this.done(id) || m.ach[id]) return false;
    m.ach[id] = 1; m.gold += a.gold; m.total += a.gold; Meta.save(); return true;
  },
  // 판 중에 새로 이룬 업적 알림
  seen: null,
  watch() {
    if (!this.seen) { this.seen = new Set(ACHIEVEMENTS.filter(a => this.done(a.id)).map(a => a.id)); return; }
    for (const a of ACHIEVEMENTS) if (!this.seen.has(a.id) && this.done(a.id)) {
      this.seen.add(a.id);
      HUD.banner(`기록 달성 · ${a.name}`, '황금 제단에서 보상 받기');
      SFX.play('levelup');
    }
  },
  unlockText(a) {
    return a.unlock.map(k => {
      const [t, id] = k.split(':');
      if (t === 'up') { const u = META_UPGRADES.find(x => x.id === id); return u ? `강화 · ${u.name}` : ''; }
      if (t === 'item') return `소모품 · ${CONS_BY_ID[id].name}`;
      if (k === 'bless') return '축복 뽑기';
      if (k === 'mastery') return '장신구 숙련';
      return '';
    }).filter(Boolean).join(', ');
  },
  html() {
    const m = Meta.load();
    return `<div class="mlist">${ACHIEVEMENTS.map(a => {
      const v = this.stat(a.stat), ok = v >= a.goal, got = m.ach[a.id];
      const un = this.unlockText(a);
      return `<div class="mrow ach${ok ? ' done' : ''}">
        <div class="mic">${a.icon}</div>
        <div class="mname">${a.name}<div class="mach-p">${ok ? '달성' : `${Math.min(v, a.goal)} / ${a.goal}`}</div></div>
        <div class="mtxt">${a.desc}${un ? `<div class="mnext">해금: ${un}</div>` : ''}</div>
        <button class="mbuy" ${ok && !got ? `data-claim="${a.id}"` : 'disabled'}>${got ? '받음' : `💰 ${a.gold}`}</button></div>`;
    }).join('')}</div>`;
  },
};

// ---------------- 장신구 숙련 ----------------
// 그 장신구를 최대 레벨까지 올려 본 적이 있어야 목록에 나옴. 숙련 n = 처음 얻을 때 Lv(1+n)
const Mastery = {
  lv(id) { return (Meta.load().mast || {})[id] || 0; },
  max(id) { return Math.max(0, accMaxLv(ACC_BY_ID[id]) - 1); },
  list() {
    if (!Story.has('mastery')) return [];
    const c = Codex.load();
    return Object.keys(c.maxed || {}).filter(id => ACC_BY_ID[id] && !ACC_BY_ID[id].boss).map(id => ({ id }));
  },
  cost(id) { return (MASTERY_COST[ACC_BY_ID[id].rarity || 'common'] || 60) * (this.lv(id) + 1); },
  canBuy(id) { return this.lv(id) < this.max(id) && Meta.load().gold >= this.cost(id); },
  buy(id) {
    if (!this.canBuy(id)) return false;
    const m = Meta.load(); m.gold -= this.cost(id); m.mast[id] = this.lv(id) + 1; Meta.save(); return true;
  },
  html() {
    if (!Story.has('mastery')) return '<div class="mlock">🔒 25층 보스를 쓰러뜨리면 열림</div>';
    const L = this.list();
    if (!L.length) return '<div class="mlock">최대 레벨을 찍어 본 장신구가 여기에 나옴</div>';
    return `<div class="mlist">${L.map(({ id }) => {
      const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, n = this.lv(id), M = this.max(id), full = n >= M, c = full ? 0 : this.cost(id);
      return `<div class="mrow${full ? ' max' : ''}">
        <div class="mic">${a.icon ? `<img src="${a.icon}" alt="">` : '◆'}</div>
        <div class="mname" style="color:${R.color}">${a.name}<div class="mdots">${'●'.repeat(n)}${'○'.repeat(M - n)}</div></div>
        <div class="mtxt">시작 Lv${1 + n}${full ? '' : ` <span class="mnext">→ Lv${2 + n}</span>`}</div>
        <button class="mbuy" ${!full && Meta.load().gold >= c ? `data-mast="${id}"` : 'disabled'}>${full ? '최대' : `💰 ${c}`}</button></div>`;
    }).join('')}</div>`;
  },
};
// 장신구를 처음 얻을 때 숙련만큼 레벨을 더 줌 (accessory.js addAccessory에서 부름)
function masteryBonus(p, id) {
  if (p !== G.player || ACC_BY_ID[id].boss) return;
  const a = ACC_BY_ID[id], n = Math.min(Mastery.lv(id), accMaxLv(a) - 1);
  for (let i = 0; i < n; i++) { p.accs.push(id); addAccStat(p, a.stat, accStatStep(a)); }
}
// 최대 레벨·세트 8개 기록 (업적용)
function codexAccProgress(p) {
  if (p !== G.player) return;
  const c = Codex.load(); c.maxed = c.maxed || {};
  let ch = false;
  for (const id of new Set(p.accs || [])) { const a = ACC_BY_ID[id]; if (!a.boss && !c.maxed[id] && accLv(p, id) >= accMaxLv(a)) { c.maxed[id] = 1; ch = true; } }
  if (!c.set8) for (const g of Object.keys(Object.assign({}, FIRE_LINES, typeof ICE_LINES !== 'undefined' ? ICE_LINES : {}, typeof VOLT_LINES !== 'undefined' ? VOLT_LINES : {}))) if (comboCount(p, g) >= 8) { c.set8 = 1; ch = true; break; }
  if (ch) Codex.saveSoon();
  Ach.watch();
}

// ---------------- 특성 포인트 (공격·방어·속도, 각 20단계, 5포인트마다 능력) ----------------
const TALENT = {
  get maxPts() { return Story.has('gold') ? 40 : 20; },   // 고블린 킹 전엔 저주 20겹까지만
  maxEach: 20,
  cost: n => 40 + 15 * n,            // n = 이미 산 포인트 수
  resetCost: 100,
  trees: [
    { id: 'atk', name: '이빨', sub: '공격', icon: '⚔', color: '#ff7a5a', per: '공격력 +1.5%',
      tiers: ['치명타 +5%', '공격 시 15% 확률 추가 피해 ATK 50%', '치명타 피해 +30%', '보스에게 주는 피해 +15%'] },
    { id: 'def', name: '털가죽', sub: '방어', icon: '🛡', color: '#6fb6ff', per: '최대 HP +1.5%',
      tiers: ['방어력 +10%', '받는 피해 -8%', 'HP 30% 이하 시 초당 HP 2% 회복', '층마다 1회 치명상 버티기 (HP 1)'] },
    { id: 'spd', name: '날렵함', sub: '속도', icon: '👟', color: '#7dffb0', per: '공격 속도 +1%',
      tiers: ['이동 속도 +8%', '스킬 쿨타임 -8%', '회피 쿨타임 -15%', '처치 시 2초 공격 속도 +25%'] },
  ],
};
const Talent = {
  d() { const m = Meta.load(); m.tal = m.tal || { atk: 0, def: 0, spd: 0 }; m.talPts = m.talPts || 0; return m; },
  pts(t) { return this.d().tal[t] || 0; },
  owned() { return this.d().talPts; },
  free() { const m = this.d(); return m.talPts - (m.tal.atk + m.tal.def + m.tal.spd); },
  canBuyPt() { const m = this.d(); return m.talPts < TALENT.maxPts && m.gold >= TALENT.cost(m.talPts); },
  buyPt() { if (!this.canBuyPt()) return false; const m = this.d(); m.gold -= TALENT.cost(m.talPts); m.talPts++; Meta.save(); return true; },
  add(t) { const m = this.d(); if (this.free() <= 0 || m.tal[t] >= TALENT.maxEach) return false; m.tal[t]++; Meta.save(); return true; },
  canReset() { const m = this.d(); return (m.tal.atk + m.tal.def + m.tal.spd) > 0 && m.gold >= TALENT.resetCost; },
  reset() { if (!this.canReset()) return false; const m = this.d(); m.gold -= TALENT.resetCost; m.tal = { atk: 0, def: 0, spd: 0 }; Meta.save(); return true; },
  applyTo(p) {
    const a = this.pts('atk'), d = this.pts('def'), s = this.pts('spd'), T = n => Math.floor(n / 5);
    p.atk *= 1 + 0.015 * a; p.maxHp = Math.round(p.maxHp * (1 + 0.015 * d)); p.hp = p.maxHp; p.atkSpd *= 1 + 0.01 * s;
    const ta = T(a), td = T(d), ts = T(s);
    if (ta >= 1) p.crit += 0.05;
    p.talExtra = ta >= 2; p.critDmg = (p.critDmg || 0) + (ta >= 3 ? 0.3 : 0); p.talBoss = ta >= 4;
    if (td >= 1) p.def *= 1.1;
    p.talTaken = td >= 2; p.talRegen = td >= 3; p.talLast = td >= 4;
    if (ts >= 1) p.spd *= 1.08;
    if (ts >= 2) p.cdRed = (p.cdRed || 0) + 0.08;
    p.dodgeCdRed = ts >= 3 ? 0.15 : 0; p.talRush = ts >= 4;
  },
  html() {
    const m = this.d(), free = this.free();
    const head = `<div class="tal-head">
      <span>상쇄한 저주 <b>${m.talPts}</b> / ${TALENT.maxPts}겹${TALENT.maxPts < 40 ? ' <small>(고블린 킹 처치 시 40겹)</small>' : ''} · 남은 힘 <b class="${free ? 'hl' : ''}">${free}</b></span>
      <button id="tal-buy" ${this.canBuyPt() ? '' : 'disabled'}>${m.talPts >= TALENT.maxPts ? '최대' : `저주 한 겹 상쇄 💰 ${TALENT.cost(m.talPts)}`}</button>
      <button id="tal-reset" ${this.canReset() ? '' : 'disabled'}>초기화 💰 ${TALENT.resetCost}</button></div>`;
    const cols = TALENT.trees.map(t => {
      const n = m.tal[t.id] || 0;
      let cells = '';
      for (let k = 1; k <= TALENT.maxEach; k++) cells += `<i class="${k <= n ? 'on' : ''}${k % 5 === 0 ? ' mk' : ''}"></i>`;
      return `<div class="tal-col" style="--c:${t.color}">
        <div class="tal-h">${t.icon} ${t.name} <small>${t.sub}</small> <b>${n}</b>/${TALENT.maxEach}</div>
        <div class="tal-per">포인트당 ${t.per}</div>
        <div class="tal-bar">${cells}</div>
        <div class="tal-tiers">${t.tiers.map((x, i) => `<div class="${n >= (i + 1) * 5 ? 'on' : ''}"><b>${(i + 1) * 5}</b> ${x}</div>`).join('')}</div>
        <button class="tal-add" data-tal="${t.id}" ${free > 0 && n < TALENT.maxEach ? '' : 'disabled'}>+1</button></div>`;
    }).join('');
    return head + `<div class="tal-cols">${cols}</div>`;
  },
};
// 특성 효과 (매 프레임): 낮은 HP 회복 · 처치 공속
function updateTalent(p, dt) {
  if (!p || p.dead) return;
  if (p.talRegen && p.hp < p.maxHp * 0.3) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt);
  if (p.talRushT > 0) p.talRushT -= dt;
}
function talentOnKill(p) { if (p && p.talRush) p.talRushT = 2; }
function talentLastStand(p) {
  if (!p.talLast || p.lastUsed) return false;
  p.lastUsed = true; p.hp = 1; p.dead = false; p.invulnT = Math.max(p.invulnT || 0, 1.2);
  addText(p, '버팀!', '#6fb6ff', true, -56);
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.6, color: '#6fb6ff', r: 1.6 });
  SFX.play('parry');
  return true;
}

// ---------------- 소모품 · 축복 ----------------
const Shop = {
  cart: {}, bless: null, blessN: 0,
  avail(start) { return CONSUMABLES.filter(c => (c.need || []).every(k => start ? Story.has(k) : Story.on(k)) && (start || !c.startOnly)); },
  blessOn() { return Story.has('gold'); },
  needPrep() { return this.avail(true).length > 0 || this.blessOn(); },
  cartCost() { return Object.entries(this.cart).reduce((s, [id, n]) => s + CONS_BY_ID[id].price * n, 0); },
  drawBless() {
    const m = Meta.load(), c = BLESS_COST(this.blessN);
    if (m.gold - this.cartCost() < c) return false;
    m.gold -= c; Meta.save(); this.blessN++;
    const pool = BLESSINGS.filter(b => !this.bless || b.id !== this.bless.id);
    this.bless = pool[Math.floor(Math.random() * pool.length)];
    return true;
  },
  // 출발할 때: 장바구니 결제 + 플레이어에 넣기
  applyRun(p) {
    const m = Meta.load(), cost = this.cartCost();
    if (cost && m.gold >= cost) { m.gold -= cost; Meta.save(); } else if (cost) this.cart = {};
    const n = id => this.cart[id] || 0;
    p.potions = n('potion'); p.maxPotions = n('potion') ? CONS_BY_ID.potion.max : 0;
    p.rerolls = n('reroll'); p.revives = n('revive');
    if (n('startAcc')) p.pendingPicks = (p.pendingPicks || 0) + 1;
    if (this.bless) { this.bless.apply(p); p.blessing = this.bless; addText(p, this.bless.name, '#ffe68a', true, -60); }
    this.cart = {}; this.bless = null; this.blessN = 0;
  },
  // 판 중 상점: 바로 사서 넣음
  have(p, id) { return id === 'potion' ? p.potions || 0 : id === 'reroll' ? p.rerolls || 0 : id === 'revive' ? p.revives || 0 : 0; },
  buyNow(p, id) {
    const c = CONS_BY_ID[id], m = Meta.load();
    if (!c || m.gold < c.price || this.have(p, id) >= c.max) return false;
    m.gold -= c.price; Meta.save();
    if (id === 'potion') { p.potions = (p.potions || 0) + 1; p.maxPotions = c.max; }
    if (id === 'reroll') p.rerolls = (p.rerolls || 0) + 1;
    if (id === 'revive') p.revives = (p.revives || 0) + 1;
    return true;
  },
};

// 출발 준비 창 (직업 고른 뒤): 소모품 담기 + 축복 뽑기 → 출발
const PrepUI = {
  cls: null, build: null,
  open(cls, build) { this.cls = cls; this.build = build; Shop.cart = {}; this.render(); HUD.show('title', false); HUD.show('prep', true); },
  render() {
    const m = Meta.load(), left = m.gold - Shop.cartCost();
    $('prep-gold').innerHTML = `💰 <b>${left}</b>`;
    const rows = Shop.avail(true).map(c => {
      const n = Shop.cart[c.id] || 0;
      return `<div class="prow"><span class="pic">${c.icon}</span><span class="pn"><b>${c.name}</b><small>${c.desc}</small></span>
        <span class="pq"><button data-dec="${c.id}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button data-inc="${c.id}" ${n < c.max && left >= c.price ? '' : 'disabled'}>+</button></span>
        <span class="pp">💰 ${c.price}</span></div>`;
    }).join('');
    const B = Shop.bless, bc = BLESS_COST(Shop.blessN);
    const bless = Shop.blessOn() ? `<div class="psec">축복 <small>한 판에 하나</small></div>
      <div class="pbless">${B ? `<span class="pic">${B.icon}</span><span class="pn"><b>${B.name}</b><small>${B.desc}</small></span>` : '<span class="pn"><small>축복 없음</small></span>'}
        <button id="prep-bless" ${left >= bc ? '' : 'disabled'}>${B ? '다시 뽑기' : '축복 뽑기'} 💰 ${bc}</button></div>` : '';
    $('prep-body').innerHTML = (rows ? `<div class="psec">소모품</div>${rows}` : '') + bless;
    $('prep-body').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const id = b.dataset.inc; Shop.cart[id] = (Shop.cart[id] || 0) + 1; SFX.play('click'); this.render(); });
    $('prep-body').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { const id = b.dataset.dec; Shop.cart[id] = Math.max(0, (Shop.cart[id] || 0) - 1); SFX.play('click'); this.render(); });
    const bb = $('prep-bless'); if (bb) bb.onclick = () => { if (Shop.drawBless()) { SFX.play('loot'); this.render(); } };
    const cost = Shop.cartCost();
    $('prep-go').textContent = cost ? `출발 (💰 ${cost})` : '출발';
    if (typeof fitOverlay === 'function') fitOverlay($('prep'));
  },
  go() { HUD.show('prep', false); Game.start(this.cls, this.build); },
  back() { Shop.cart = {}; HUD.show('prep', false); Game.toTitle(); },
};

// 보급 상점: 보스를 잡고 다음 구역으로 갈 때 (게임 멈춤)
const ShopUI = {
  open() { G.state = 'shop'; this.render(); HUD.show('shop', true); },
  render() {
    const p = G.player, m = Meta.load();
    $('shop-gold').innerHTML = `💰 <b>${m.gold}</b>`;
    $('shop-body').innerHTML = Shop.avail(false).map(c => {
      const h = Shop.have(p, c.id), ok = h < c.max && m.gold >= c.price;
      return `<div class="prow"><span class="pic">${c.icon}</span><span class="pn"><b>${c.name}</b><small>${c.desc}</small></span>
        <span class="pq"><b>${h}</b>/${c.max}</span><button data-buy="${c.id}" ${ok ? '' : 'disabled'}>💰 ${c.price}</button></div>`;
    }).join('');
    $('shop-body').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { if (Shop.buyNow(G.player, b.dataset.buy)) { SFX.play('pick'); this.render(); } });
    if (typeof fitOverlay === 'function') fitOverlay($('shop'));
  },
  close() { HUD.show('shop', false); G.state = 'play'; G.shopDone = true; Game.nextFloor(); },
};

// 샤먼 첫 처치: 황금의 저주에 이끌려 1층으로 (딱 한 번, 판이 끝남)
function shamanStory() {
  const m = Meta.load(); m.story = m.story || {};
  if (m.story.shaman || G.floor !== 5) return false;
  m.story.shaman = 1; Meta.save();
  G.state = 'story'; BGM.stop(); SFX.play('bossDie');
  $('story-text').innerHTML = '<p>"매듭이… 풀린다…"</p><p>"하지만 왕의 황금은… 너를 놓아주지 않는다…"</p>';
  $('story-sub').textContent = '황금의 저주가 몸을 휘감는다';
  $('story').classList.add('gold');
  HUD.show('story', true);
  $('story-go').classList.add('hidden');
  setTimeout(() => $('story-go').classList.remove('hidden'), 2200);
  return true;
}
function storyEnd() {
  HUD.show('story', false);
  $('story').classList.remove('gold');
  Game.onPlayerDead({ title: '황금의 저주에 이끌려 1층으로', info: '샤먼의 저주 매듭이 풀렸다 · 다음 도전부터 장신구 해금' });
}
