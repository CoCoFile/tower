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
  // 판 중에 보스를 처음 쓰러뜨려 새로 열린 것 → 바로 알림 + 정산 창에 표시 (타이틀 알림엔 다시 안 뜸)
  watch() {
    const m = Meta.load(); m.seenUnl = m.seenUnl || [];
    const n = STORY_UNLOCKS.filter(u => this.has(u.id) && !m.seenUnl.includes(u.id));
    if (!n.length) return;
    m.seenUnl.push(...n.map(u => u.id)); Meta.save();
    if (G.run) G.run.unl = (G.run.unl || []).concat(n);
    HUD.unlockPop(n);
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
    Story.watch();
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
  lv(id) { return Math.min(MASTERY_MAX, (Meta.load().mast || {})[id] || 0); },
  max(id) { return MASTERY_MAX; },
  list() {
    if (!Story.has('mastery')) return [];
    const c = Codex.load();
    return Object.keys(c.items || {}).filter(id => c.items[id] === 2 && ACC_BY_ID[id] && !ACC_BY_ID[id].boss).map(id => ({ id }));   // 한 번이라도 얻어 본 장신구
  },
  cost(id) { return (MASTERY_COST[ACC_BY_ID[id].rarity || 'common'] || 60) * (this.lv(id) + 1); },
  maxRuns(id) { return +((Codex.load().maxed || {})[id] || 0); },     // 최대 레벨을 찍은 판 수
  need(id) { return this.lv(id); },                                       // 다음 단계에 필요한 최대 레벨 횟수 (처음 = 0)
  open(id) { return this.lv(id) < this.max(id) && (this.maxRuns(id) >= this.need(id) || this.spiritOpened(id) >= this.need(id)); },
  // 용사의 기운 (HERO_SPIRIT): 해금(40층 용사 첫 처치) 뒤에만
  spiritOn() { return typeof HERO_SPIRIT !== 'undefined' && Story.has('hero'); },
  spirit() { return +(Meta.load().spirit || 0); },
  spiritOpened(id) { return +((Meta.load().spiritOpen || {})[id] || 0); },
  spiritCost(id) { return HERO_SPIRIT.cost[ACC_BY_ID[id].rarity || 'common'] || 1; },
  halfLv(id) { return Math.ceil(accMaxLv(ACC_BY_ID[id]) / 2); },
  openBySpirit(id) {                                                      // 기운으로 그 단계의 판 수 조건만 채움 (골드로 사는 건 그대로)
    if (!this.spiritOn() || this.open(id) || this.lv(id) >= this.max(id)) return false;
    const m = Meta.load(), c = this.spiritCost(id);
    if ((m.spirit || 0) < c) return false;
    m.spirit -= c; m.spiritOpen = m.spiritOpen || {}; m.spiritOpen[id] = this.need(id); Meta.save(); return true;
  },
  canBuy(id) { return this.open(id) && Meta.load().gold >= this.cost(id); },
  buy(id) {
    if (!this.canBuy(id)) return false;
    const m = Meta.load(); m.gold -= this.cost(id); m.mast[id] = this.lv(id) + 1; Meta.save(); return true;
  },
  // 출발 때 들고 갈 숙련 장신구 (1개, 고른 것 기억 Meta.d.startMast)
  owned() { return Story.has('mastery') ? Object.keys(Meta.load().mast || {}).filter(id => this.lv(id) > 0 && ACC_BY_ID[id]) : []; },
  pick() { const id = Meta.load().startMast; return id && this.lv(id) > 0 && ACC_BY_ID[id] ? id : null; },
  setPick(id) { const m = Meta.load(); m.startMast = m.startMast === id ? null : id; Meta.save(); },
  depart(p) { const id = this.pick(); if (id && Story.on('acc')) addAccessory(p, id); },
  html() {
    if (!Story.has('mastery')) return '<div class="mlock">🔒 25층 보스를 쓰러뜨리면 열림</div>';
    const L = this.list();
    if (!L.length) return '<div class="mlock">얻어 본 장신구가 여기에 나옴</div>';
    // 하위 탭: 화기 / 냉기 / 뇌기 (옆 숫자 = 지금 숙련할 수 있는 개수), 안에서는 세트별로 묶고 레어도 높은 순
    const ELS = MAST_TABS.filter(([k]) => k !== 'bond' || L.some(x => ACC_BY_ID[x.id].bond));   // 결속은 얻어 본 뒤에
    if (!ELS.some(([k]) => k === this.el)) this.el = (ELS.find(([k]) => L.some(x => mastTab(x.id) === k)) || ELS[0])[0];
    const sub = `<div class="msub">${ELS.map(([k, nm]) => {
      const mine = L.filter(x => mastTab(x.id) === k), n = mine.filter(x => this.canBuy(x.id)).length;
      return `<button data-mel="${k}" class="${this.el === k ? 'on' : ''}">${nm} <span class="msub-c">${mine.length}</span>${n ? ` <span class="mtab-n">${n}</span>` : ''}</button>`;
    }).join('')}</div>`;
    const LINES = ALL_LINES, RO = { sig: 0, epic: 1, rare: 2, common: 3 };
    const order = Object.keys(LINES);
    const mine = L.filter(x => mastTab(x.id) === this.el).sort((x, y) => {
      const a = ACC_BY_ID[x.id], b = ACC_BY_ID[y.id];
      const la = a.line ? order.indexOf(a.line) : 99, lb = b.line ? order.indexOf(b.line) : 99;
      return la - lb || (RO[a.rarity] ?? 4) - (RO[b.rarity] ?? 4);
    });
    if (!mine.length) return sub + '<div class="mlock">이 속성은 아직 얻어 본 장신구 없음</div>';
    mine.sort((x, y) => (Fav.mast(y.id) ? 1 : 0) - (Fav.mast(x.id) ? 1 : 0));   // 즐겨찾기 묶음 먼저
    let lastLine = '';
    return sub + `<div class="mlist">${mine.map(({ id }) => {
      const ln = Fav.mast(id) ? 'fav' : ACC_BY_ID[id].line || 'shared';
      const head = ln !== lastLine ? `<div class="mline">${ln === 'fav' ? '★ 즐겨찾기' : LINES[ln] ? `${LINES[ln].icon || ''} ${LINES[ln].name}` : '공용'}</div>` : '';
      lastLine = ln;
      return head + this.row(id);
    }).join('')}</div>`;
  },
  row(id) {
    {
      const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, n = this.lv(id), M = this.max(id), full = n >= M, c = full ? 0 : this.cost(id);
      const lock = !full && !this.open(id), pct = k => Math.round(mastPct(k) * 100);
      const txt = n === 0 ? `들고 출발 <span class="mnext">→ 숙련 시작</span>`
        : `효과 +${pct(n)}%${full ? '' : lock ? ` <span class="mlk">🔒 ${this.spiritOn() && HERO_SPIRIT.halfLv ? `Lv ${this.halfLv(id)} 이상` : '최대 Lv'} ${this.maxRuns(id)}/${this.need(id)}회</span>` : ` <span class="mnext">→ +${pct(n + 1)}%</span>`}`;
      const sc = lock && this.spiritOn() ? this.spiritCost(id) : 0, sOk = sc && this.spirit() >= sc;   // 판 수가 모자라면 기운으로 열기
      const sBtn = sc ? `<button class="mspirit" ${sOk ? `data-mspirit="${id}"` : 'disabled'}><img src="${HERO_SPIRIT.icon}" alt=""> 기운 <b class="${sOk ? '' : 'short'}">${sc}</b>으로 열기</button>` : '';
      return `<div class="mrow${full ? ' max' : ''}" data-mrow="${id}">
        <div class="mic">${a.icon ? `<img src="${a.icon}" alt="">` : '◆'}</div>
        <div class="mname" style="color:${R.color}">${Fav.mark(Fav.mast(id))}${a.name}<div class="mdots">${'●'.repeat(n)}${'○'.repeat(M - n)}</div></div>
        <div class="mtxt">${txt}</div>
        ${sBtn}<button class="mbuy" ${!full && !lock && Meta.load().gold >= c ? `data-mast="${id}"` : 'disabled'}>${full ? '최대' : lock ? '🔒' : `💰 ${c}`}</button></div>`;
    }
  },
};
// 장신구를 처음 얻을 때 숙련만큼 레벨을 더 줌 (accessory.js addAccessory에서 부름)
function masteryBonus(p, id) {}   // 2026-12-09: 숙련은 시작 레벨 대신 고유 효과 % (mastMul)
// 최대 레벨·세트 8개 기록 (업적용)
function codexAccProgress(p) {
  if (p !== G.player) return;
  const c = Codex.load(); c.maxed = c.maxed || {};
  let ch = false;
  const rm = (G.run && G.run.maxed) || {};   // 판마다 한 번씩 셈 (숙련 다음 단계 조건)
  const half = typeof HERO_SPIRIT !== 'undefined' && HERO_SPIRIT.halfLv && Story.on('hero');   // 용사의 기운 해금 뒤: 최대 레벨 절반(올림) 이상도 1판
  for (const id of new Set(p.accs || [])) { const a = ACC_BY_ID[id]; if (!a.boss && !rm[id] && accLv(p, id) >= (half ? Math.ceil(accMaxLv(a) / 2) : accMaxLv(a))) { rm[id] = 1; c.maxed[id] = (+c.maxed[id] || 0) + 1; ch = true; } }
  if (!c.set8) for (const g of Object.keys(ALL_LINES)) if (comboCount(p, g) >= 8) { c.set8 = 1; ch = true; break; }
  if (ch) Codex.saveSoon();
  Ach.watch();
}

// ---------------- 용사의 기운 얻기 (HERO_SPIRIT) ----------------
//  용사(lizard_hero)를 쓰러뜨릴 때마다: 처치 +1 · 그 판 부활 안 씀 +1 · 전투 시작부터 fastSec초 안 +1. 첫 처치(해금되는 판)도 받음
const HeroSpirit = {
  onKill(e) {
    if (typeof HERO_SPIRIT === 'undefined' || e.kind !== HERO_SPIRIT.boss || !G.run) return;
    const H = HERO_SPIRIT, got = [];
    got.push(['처치', H.gain.kill]);
    if (!G.run.revUsed) got.push(['부활 없이', H.gain.noRevive]);
    if (e.spT0 != null && G.time - e.spT0 <= H.fastSec) got.push(['빠른 처치', H.gain.fast]);
    const n = got.reduce((s, x) => s + x[1], 0);
    const m = Meta.load(); m.spirit = (m.spirit || 0) + n; Meta.save();
    G.run.spirit = (G.run.spirit || []).concat(got);
    addText(G.player, '용사의 기운 +' + n, '#ffd23f', true, -90);
    G.spiritPop = { t0: G.time, n };
  },
  // 처치 순간 플레이어 머리 위 아이콘 (render.js 위 레이어)
  drawPop(ctx) {
    const P = G.spiritPop; if (!P || !G.player) return;
    const k = (G.time - P.t0) / 1.8; if (k >= 1) { G.spiritPop = null; return; }
    const im = this._im || (this._im = Object.assign(new Image(), { src: vurl(HERO_SPIRIT.icon) }));
    if (!im.complete || !im.naturalWidth) return;
    const s = ISO.toScreen(G.player.x, G.player.y), sz = 34 * (k < 0.15 ? k / 0.15 : 1);
    ctx.save(); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    ctx.drawImage(im, s.x - sz / 2 - 62, s.y - 118 - k * 20 - sz / 2, sz, sz); ctx.restore();
  },
  settleLine(list) {                                                         // 정산 창: 받은 것만 "용사의 기운 +1 (처치) +1 (부활 없이) +1 (빠른 처치)"
    if (!list || !list.length) return '';
    return `<div class="settle-spirit"><img src="${HERO_SPIRIT.icon}" alt=""> 용사의 기운 ${list.map(([nm, v]) => `<b>+${v}</b> <small>(${nm})</small>`).join(' ')} <small class="ss-have">보유 ${Mastery.spirit()}</small></div>`;
  },
};
function unlIcon(u) { return u.img ? `<img class="unl-img" src="${u.img}" alt="">` : u.icon; }   // 해금 알림 아이콘 (그림이 있으면 그림)

// ---------------- 저주 상쇄 (공격·방어·속도, 각 20칸, 5포인트마다 능력) ----------------
// 2026-12-09: 보스 첫 처치마다 5포인트(5층 샤먼부터), 포인트는 공짜. 대신 찍은 만큼 판마다 유지비, 다시 찍기 공짜
const TALENT = {
  // 보스를 처음 쓰러뜨릴 때마다 매듭 하나 = 5포인트 (5층 샤먼 5 → 40층 용사 40)
  get maxPts() { return 5 * STORY_UNLOCKS.filter(u => Story.has(u.id)).length; },
  maxEach: 20,
  tierCost: [2, 5, 10, 20],          // 한 트리에서 1~5칸 · 6~10 · 11~15 · 16~20칸, 포인트당 판마다 골드
  upkeepOf(n) { let c = 0; for (let k = 1; k <= n; k++) c += this.tierCost[Math.min(3, Math.floor((k - 1) / 5))]; return c; },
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
  d() {
    const m = Meta.load(); m.tal = m.tal || { atk: 0, def: 0, spd: 0 };
    if (!m.talV2) {                                   // 옛 방식(골드로 포인트 구매) 환급
      let back = 0; for (let n = 0; n < (m.talPts || 0); n++) back += 40 + 15 * n;
      if (back) { m.gold += back; m.refund = (m.refund || 0) + back; }
      m.talPts = 0; m.talV2 = 1; m.tal = { atk: 0, def: 0, spd: 0 }; Meta.save();
    }
    return m;
  },
  on() { return Story.has('acc'); },
  pts(t) { return this.d().tal[t] || 0; },
  used() { const t = this.d().tal; return t.atk + t.def + t.spd; },
  free() { return this.on() ? Math.max(0, TALENT.maxPts - this.used()) : 0; },
  upkeep() { const t = this.d().tal; return this.on() ? TALENT.trees.reduce((s, x) => s + TALENT.upkeepOf(t[x.id] || 0), 0) : 0; },
  add(t) { const m = this.d(); if (this.free() <= 0 || m.tal[t] >= TALENT.maxEach) return false; m.tal[t]++; Meta.save(); return true; },
  sub(t) { const m = this.d(); if (!(m.tal[t] > 0)) return false; m.tal[t]--; Meta.save(); return true; },
  reset() { const m = this.d(); m.tal = { atk: 0, def: 0, spd: 0 }; Meta.save(); return true; },
  applyTo(p) {
    if (!Story.on('acc')) return;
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
  // 트리 칸 (강화 창 · 출발 준비 창 공용)
  cols(small) {
    const m = this.d(), free = this.free();
    return `<div class="tal-cols${small ? ' small' : ''}">${TALENT.trees.map(t => {
      const n = m.tal[t.id] || 0;
      let cells = '';
      for (let k = 1; k <= TALENT.maxEach; k++) cells += `<i class="${k <= n ? 'on' : ''}${k % 5 === 0 ? ' mk' : ''}"></i>`;
      return `<div class="tal-col" style="--c:${t.color}">
        <div class="tal-h">${t.icon} ${t.name} <small>${t.sub}</small> <b>${n}</b>/${TALENT.maxEach}</div>
        ${small ? '' : `<div class="tal-per">포인트당 ${t.per}</div>`}
        <div class="tal-bar">${cells}</div>
        ${small ? `<div class="tal-now">능력 <b>${Math.floor(n / 5)}</b>/4</div>`
          : `<div class="tal-tiers">${t.tiers.map((x, i) => `<div class="${n >= (i + 1) * 5 ? 'on' : ''}"><b>${(i + 1) * 5}</b> ${x}</div>`).join('')}</div>`}
        <div class="tal-btns">${[[-99, '0'], [-5, '−5'], [-1, '−1'], [1, '+1'], [5, '+5'], [99, 'Max']].map(([d, l]) => {
          const ok = d < 0 ? n > 0 : free > 0 && n < TALENT.maxEach;
          return `<button class="${d < 0 ? 'tal-sub' : 'tal-add'}${Math.abs(d) > 1 ? ' tal-x' : ''}" data-tstep="${t.id}:${d}" ${ok ? '' : 'disabled'}>${l}</button>`; }).join('')}</div>
        <div class="tal-cost">판마다 💰 ${TALENT.upkeepOf(n)}</div></div>`;
    }).join('')}</div>`;
  },
  html() {
    if (!this.on()) return '<div class="mlock">🔒 5층 보스를 쓰러뜨리면 열림</div>';
    const free = this.free();
    return `<div class="tal-head">
      <span>포인트 <b>${this.used()}</b> / ${TALENT.maxPts}${TALENT.maxPts < 40 ? ' <small>(새 보스 처치 시 +5)</small>' : ''} · 남은 포인트 <b class="${free ? 'hl' : ''}">${free}</b></span>
      <span>판마다 유지비 <b>💰 ${this.upkeep()}</b></span>
      <button id="tal-reset" ${this.used() ? '' : 'disabled'}>초기화</button></div>
      <div class="tal-note">출발할 때 찍은 포인트만큼 골드 소모 · 깊이 찍을수록 비쌈 (칸당 2 · 5 · 10 · 20) · 다시 찍기 무료</div>` + this.cols(false);
  },
  bind(root, re) {
    // 0 · −5 · −1 · +1 · +5 · Max (남은 포인트·트리 최대까지만)
    root.querySelectorAll('[data-tstep]').forEach(b => b.onclick = () => {
      const [id, d] = b.dataset.tstep.split(':'), k = +d; let ch = 0;
      for (let i = 0; i < Math.abs(k); i++) { if (k > 0 ? this.add(id) : this.sub(id)) ch++; else break; }
      if (ch) { SFX.play('click'); re(); }
    });
    const r = root.querySelector('#tal-reset'); if (r) r.onclick = () => { this.reset(); SFX.play('click'); re(); };
  },
};

// ---------------- 보스 장비 보관 (장착 칸 · 보관함 8칸 · 사용 횟수) ----------------
//  Meta.d.gear = { eq: [{id, uses, k}], box: [...] }. 같은 장비가 또 떨어지면 따로 한 칸
//  장착한 채 출발하면 1 소모(판 중에 새로 장착해도 그 판에 1), 0이 되면 판이 끝날 때 부서짐
const Gear = {
  d() { const m = Meta.load(); m.gear = m.gear || { eq: [], box: [] }; return m.gear; },
  on() { return Story.has('equip'); },
  slots() { return G.player && G.state !== 'title' && G.player.equipSlots ? G.player.equipSlots : (Story.has('hero') ? 4 : 3); },
  full(it) { return GEAR_USES[ACC_BY_ID[it.id].rarity] || 5; },
  make(id) { return { id, uses: GEAR_USES[ACC_BY_ID[id].rarity] || 5, k: Date.now() + Math.random() }; },
  any() { const g = this.d(); return g.eq.length + g.box.length > 0; },
  // 출발: 장착한 장비 적용 + 횟수 1 소모
  depart(p) {
    const g = this.d(); this.purge();
    if (!Story.on('equip')) return;
    g.eq = g.eq.slice(0, p.equipSlots || 3);
    const seen = new Set();
    for (const it of g.eq) {
      if (seen.has(it.id)) continue; seen.add(it.id);
      it.uses--; it.run = 1;
      addAccessory(p, it.id);
    }
    Meta.save();
  },
  purge() { const g = this.d(); g.eq = g.eq.filter(x => x.uses > 0); g.box = g.box.filter(x => x.uses > 0); for (const x of [...g.eq, ...g.box]) delete x.run; },
  endRun() { this.purge(); Meta.save(); },
  usesTxt(it) { return it.uses > 0 ? `${it.uses}회` : (it.run ? '마지막 판' : '부서짐'); },
  // 판 중: 장착 (target = 장착 칸에서 뺄 것, 없으면 빈칸에) → 뺀 건 보관함, 보관함이 꽉 차면 폐기
  equipNow(p, it, target) {
    const g = this.d();
    if (target) {
      g.eq = g.eq.filter(x => x !== target);
      removeAccessory(p, target.id);
      if (g.box.length < GEAR_BOX) g.box.push(target); else addText(p, `${ACC_BY_ID[target.id].name} 폐기`, '#ff7a6a', false, -60);
    }
    if (!it.run) { it.uses--; it.run = 1; }
    g.eq.push(it);
    if (!(p.accs || []).includes(it.id)) addAccessory(p, it.id);
    Meta.save(); HUD.refreshMode();
  },
  store(it, replace) {
    const g = this.d();
    if (replace) g.box = g.box.filter(x => x !== replace);
    if (g.box.length >= GEAR_BOX) return false;
    g.box.push(it); Meta.save(); return true;
  },
  // 출발 준비 창: 장착 ↔ 보관
  toBox(it) { const g = this.d(); if (g.box.length >= GEAR_BOX) return false; g.eq = g.eq.filter(x => x !== it); g.box.push(it); Meta.save(); return true; },
  toEq(it) {
    const g = this.d(), same = g.eq.find(x => x.id === it.id);
    if (same) { g.eq = g.eq.map(x => x === same ? it : x); g.box = g.box.map(x => x === it ? same : x); Meta.save(); return true; }
    if (g.eq.length >= this.slots()) return false;
    g.box = g.box.filter(x => x !== it); g.eq.push(it); Meta.save(); return true;
  },
  // 자동 장착: 등급(시그 > 영웅) → 남은 횟수 많은 순으로 서로 다른 장비를 칸만큼
  autoEquip() {
    const g = this.d(), S = this.slots(), all = g.eq.concat(g.box), sc = it => (ACC_BY_ID[it.id].rarity === 'sig' ? 100 : 50) + (it.uses || 0);
    all.sort((x, y) => sc(y) - sc(x));
    const eq = [], ids = new Set();
    for (const it of all) if (eq.length < S && !ids.has(it.id)) { eq.push(it); ids.add(it.id); }
    g.eq = eq; g.box = all.filter(it => !eq.includes(it)); Meta.save();
  },
  trash(it) { const g = this.d(); g.box = g.box.filter(x => x !== it); g.eq = g.eq.filter(x => x !== it); Meta.save(); },
  chip(it, where, i) {
    const a = ACC_BY_ID[it.id], R = RARITY[a.rarity] || RARITY.epic, low = it.uses <= 1;
    return `<div class="gchip" data-w="${where}" data-i="${i}" style="border-color:${R.color}">
      ${a.icon ? `<img src="${a.icon}" alt="">` : ''}<span class="gn" style="color:${R.color}">${Fav.mark(it.fav)}${a.name}</span>
      <span class="gu${low ? ' low' : ''}">${this.usesTxt(it)}</span></div>`;
  },
};
// 특성 효과 (매 프레임): 낮은 HP 회복 · 처치 공속
function updateTalent(p, dt) {
  if (!p || p.dead) return;
  if (p.talRegen && p.hp < p.maxHp * 0.3) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt * healMul(p, 'regen'));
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
  cart: {}, blesses: [null, null], blessNs: [0, 0],   // 축복 칸 (45층 해금 'bless2' 뒤 2칸, 칸마다 따로 뽑기·비용)
  avail(start) { return CONSUMABLES.filter(c => (c.need || []).every(k => start ? Story.has(k) : Story.on(k)) && (start || !c.startOnly)); },
  blessOn() { return Story.has('gold'); },
  blessSlots() { return Story.has('bless2') ? BLESS_SLOTS2 : 1; },
  needPrep() { return this.avail(true).length > 0 || this.blessOn() || Talent.on() || (Gear.on() && Gear.any()) || Mastery.owned().length > 0; },
  total() { return this.cartCost() + Talent.upkeep(); },
  cartCost() { return Object.entries(this.cart).reduce((s, [id, n]) => s + CONS_BY_ID[id].price * n, 0); },
  drawBless(i) {
    i = i || 0;
    const m = Meta.load(), c = BLESS_COST(this.blessNs[i] || 0);
    if (m.gold - this.total() < c) return false;
    m.gold -= c; Meta.save(); this.blessNs[i] = (this.blessNs[i] || 0) + 1;
    const cur = this.blesses[i], other = this.blesses.filter((b, k) => k !== i && b);   // 다시 뽑기는 지금 것 제외 · 다른 칸 축복과 중복 불가
    const pool = BLESSINGS.filter(b => (!cur || b.id !== cur.id) && !other.some(o => o.id === b.id));
    this.blesses[i] = pool[Math.floor(Math.random() * pool.length)];
    return true;
  },
  // 출발할 때: 장바구니 결제 + 플레이어에 넣기
  applyRun(p) {
    const m = Meta.load(), cost = this.total();
    if (cost && m.gold >= cost) { m.gold -= cost; m.lastCart = Object.assign({}, this.cart); Meta.save(); } else if (cost) this.cart = {};
    else { m.lastCart = {}; Meta.save(); }
    const n = id => this.cart[id] || 0;
    p.supply = { potion: n('potion'), revive: n('revive') };   // 오토: 보급 상점에서 이만큼 다시 채움
    p.potions = n('potion'); p.maxPotions = n('potion') ? CONS_BY_ID.potion.max : 0;
    p.rerolls = n('reroll') ? 3 : 0; p.rerollRefill = !!n('reroll'); p.revives = n('revive'); p.focus = 0.2 * n('focus');
    if (n('startAcc')) p.pendingPicks = (p.pendingPicks || 0) + 1;
    const bl = this.blesses.slice(0, this.blessSlots()).filter(Boolean);   // 축복 (최대 2개) 모두 적용
    bl.forEach((b, i) => { b.apply(p); addText(p, b.name, '#ffe68a', true, -60 - i * 22); });
    p.blessings = bl; p.blessing = bl[0] || null;
    this.cart = {}; this.blesses = [null, null]; this.blessNs = [0, 0];
  },
  // 판 중 상점: 바로 사서 넣음
  have(p, id) { return id === 'potion' ? p.potions || 0 : id === 'reroll' ? p.rerolls || 0 : id === 'revive' ? p.revives || 0 : id === 'focus' ? Math.round((p.focus || 0) / 0.2) : 0; },
  buyNow(p, id) {
    const c = CONS_BY_ID[id], m = Meta.load();
    if (!c || m.gold < c.price || this.have(p, id) >= c.max) return false;
    m.gold -= c.price; Meta.save();
    if (id === 'potion') { p.potions = (p.potions || 0) + 1; p.maxPotions = c.max; }
    if (id === 'reroll') p.rerolls = (p.rerolls || 0) + 1;
    if (id === 'revive') p.revives = (p.revives || 0) + 1;
    if (id === 'focus') p.focus = Math.min(0.6, (p.focus || 0) + 0.2);
    return true;
  },
};

// 숙련 하위 탭 (2026-12-20): 화기·냉기·뇌기·기예·흡혈·사교·결속 — 혈교는 세트별로 나눔
const MAST_TABS = [['fire', '🔥 화기'], ['ice', '❄ 냉기'], ['volt', '⚡ 뇌기'], ['craft', '⚔ 기예'], ['vamp', '🩸 흡혈'], ['cult', '🐺 사교'], ['bond', '🪢 결속']];
function mastTab(id) { const a = ACC_BY_ID[id]; return a.el === 'blood' ? a.line : a.el; }
// 출발 준비 창 (직업 고른 뒤): 보스 장비 장착 · 저주 상쇄 · 소모품 · 축복 → 출발
// 왼쪽 클릭 = 원래 동작, 오른쪽 클릭(폰은 꾹 누르기) = 자세히
function bindPress(el, onClick, onDetail) {
  let lp = 0, fired = 0;
  const detail = e => { if (e) e.preventDefault(); if (Date.now() - fired < 600) return; fired = Date.now(); onDetail(); };
  el.oncontextmenu = detail;
  el.addEventListener('touchstart', () => { clearTimeout(lp); lp = setTimeout(() => detail(), 450); }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach(t => el.addEventListener(t, () => clearTimeout(lp), { passive: true }));
  el.onclick = e => { if (Date.now() - fired < 600) return; onClick(e); };
}
// 즐겨찾기: 숙련 장신구 = Meta.d.fav[id], 보스 장비 = 장비마다 it.fav. 목록 맨 앞으로
const Fav = {
  mast(id) { return !!(Meta.load().fav || {})[id]; },
  togMast(id) { const m = Meta.load(); m.fav = m.fav || {}; if (m.fav[id]) delete m.fav[id]; else m.fav[id] = 1; Meta.save(); },
  togGear(it) { it.fav = !it.fav; Meta.save(); },
  mark(on) { return on ? '<span class="favm">★</span>' : ''; },
};
// 자세히 창 (출발 준비 숙련·보관함, 황금 제단 숙련): #accd 창, 버튼은 창 안에. build() = { id, extra, acts:[{label, cls, fn}] }
// fn이 true를 돌려주면 창을 그대로 두고 다시 그림
const ItemDetail = {
  open(build, onChange) {
    const b = build();
    $('accd-card').innerHTML = itemDetailHtml(b.id, null, b.extra) + `<div class="accd-acts">${b.acts.map((a, i) => `<button data-ia="${i}" class="${a.cls || ''}">${a.label}</button>`).join('')}</div>`;
    $('accd-pick').classList.add('hidden');
    $('accd-card').querySelectorAll('[data-ia]').forEach(btn => btn.onclick = () => {
      const keep = b.acts[+btn.dataset.ia].fn();
      if (onChange) onChange();
      if (keep) this.open(build, onChange); else HUD.closeAccDetail();
    });
    G.detailAcc = null;
    HUD.show('accd', true);
  },
  mast(id, onChange, prep) {
    this.open(() => {
      const n = Mastery.lv(id), M = Mastery.max(id), pc = Math.round(mastPct(n) * 100), fav = Fav.mast(id), sel = Mastery.pick() === id;
      const acts = [];
      if (prep) acts.push({ label: sel ? '들고 출발 해제' : '들고 출발', cls: sel ? '' : 'go', fn: () => { Mastery.setPick(id); SFX.play('pick'); return false; } });
      acts.push({ label: fav ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기', cls: 'favb' + (fav ? ' on' : ''), fn: () => { Fav.togMast(id); SFX.play('click'); return true; } });
      return { id, extra: `<div class="accd-lv">숙련 ${n}/${M} · ${pc ? `효과 +${pc}%` : '들고 출발만'}${sel ? ' · 이번 판에 들고 출발' : ''}</div>`, acts };
    }, onChange);
  },
  gear(it, onChange) {
    let sure = false;
    this.open(() => {
      const g = Gear.d(), inEq = g.eq.includes(it), fav = !!it.fav;
      const acts = [
        { label: inEq ? '보관함으로' : '장착', cls: inEq ? '' : 'go', fn: () => {
          const ok = inEq ? Gear.toBox(it) : Gear.toEq(it);
          if (ok) { SFX.play('pick'); return false; }
          SFX.play('click'); PrepUI.warn = inEq ? '보관함이 꽉 참' : '장착 칸이 꽉 참'; return false; } },
        { label: fav ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기', cls: 'favb' + (fav ? ' on' : ''), fn: () => { Gear.d(); Fav.togGear(it); SFX.play('click'); return true; } },
        { label: sure ? '폐기?' : '폐기', cls: 'trash' + (sure ? ' sure' : ''), fn: () => { if (!sure) { sure = true; return true; } Gear.trash(it); SFX.play('click'); return false; } },
      ];
      return { id: it.id, extra: `<div class="accd-lv">${inEq ? '장착 중' : '보관함'} · 남은 횟수 ${Gear.usesTxt(it)}</div>`, acts };
    }, onChange);
  },
};
const PrepUI = {
  cls: null, build: null, warn: '',
  open(cls, build) {
    this.cls = cls; this.build = build;
    const lc = Meta.load().lastCart || {}, av = Shop.avail(true);   // 지난 출발 때 담은 그대로
    Shop.cart = {}; for (const c of av) if (lc[c.id]) Shop.cart[c.id] = Math.min(c.max, lc[c.id]);
    document.body.classList.add('prepopen'); this.warn = ''; this.render(); HUD.show('title', false); HUD.show('prep', true); },
  tab: null,
  render() {
    const m = Meta.load(), left = m.gold - Shop.total();
    $('prep-gold').innerHTML = `💰 <b class="${left < 0 ? 'neg' : ''}">${left}</b>`;
    const T = [];                                          // 탭: 소모품 · 저주 상쇄 · 보스 장비 · 숙련 · 축복 (넘치면 스크롤)
    const rows = Shop.avail(true).map(c => {
      const n = Shop.cart[c.id] || 0;
      return `<div class="prow"><span class="pic">${c.icon}</span><span class="pn"><b>${c.name}</b><small>${c.desc}</small></span>
        <span class="pq"><button data-dec="${c.id}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button data-inc="${c.id}" ${n < c.max && left >= c.price ? '' : 'disabled'}>+</button></span>
        <span class="pp">💰 ${c.price}</span></div>`;
    }).join('');
    if (rows) T.push({ id: 'shop', name: '소모품', badge: Shop.cartCost() ? `💰${Shop.cartCost()}` : '', html: rows });
    if (Talent.on()) T.push({ id: 'tal', name: '저주 상쇄', badge: Talent.upkeep() ? `💰${Talent.upkeep()}` : (Talent.free() ? `+${Talent.free()}` : ''),
      html: `<div class="psec">남은 포인트 ${Talent.free()} · 판마다 💰 ${Talent.upkeep()}</div>` + Talent.cols(true) });
    if (Gear.on() && Gear.any()) {
      const g = Gear.d(), S = Gear.slots();
      g.box.sort((x, y) => (y.fav ? 1 : 0) - (x.fav ? 1 : 0));   // 즐겨찾기 먼저
      T.push({ id: 'gear', name: '보스 장비', badge: `${g.eq.length}/${S}`,
        html: `<div class="psec">장착 ${g.eq.length}/${S} <small>장착한 채 출발 시 1회 소모 · ${document.body.classList.contains('touch') ? '꾹 누르면' : '우클릭'} 자세히</small> <button id="gear-auto" class="mini">자동 장착</button></div>
        <div class="gwrap"><div class="gbox eq">${g.eq.map((it, i) => Gear.chip(it, 'eq', i)).join('')}${'<div class="gchip empty">빈 칸</div>'.repeat(Math.max(0, S - g.eq.length))}</div>
        <div class="gsub">보관함 ${g.box.length}/${GEAR_BOX}</div>
        <div class="gbox">${g.box.map((it, i) => Gear.chip(it, 'box', i)).join('') || '<div class="dim">비어 있음</div>'}</div></div>` });
    }
    const MO = Mastery.owned().sort((x, y) => (Fav.mast(y) ? 1 : 0) - (Fav.mast(x) ? 1 : 0));
    if (MO.length) {
      const sel = Mastery.pick();
      // 속성 하위 탭(화기·냉기·뇌기) + 세트별 묶음 (2026-12-10 사용자: "카테고리별로 나누고")
      const ELS = MAST_TABS.filter(([k]) => k !== 'bond' || MO.some(id => mastTab(id) === k));   // 기예·흡혈·사교는 비어 있어도 탭은 보임
      if (!ELS.some(([k]) => k === this.mel)) this.mel = (sel && ELS.find(([k]) => mastTab(sel) === k) || ELS.find(([k]) => MO.some(id => mastTab(id) === k)) || ELS[0])[0];
      const LINES = ALL_LINES, order = Object.keys(LINES), RO = { sig: 0, epic: 1, rare: 2, common: 3 };
      const list = MO.filter(id => mastTab(id) === this.mel).sort((x, y) => {
        const fa = Fav.mast(x) ? 0 : 1, fb = Fav.mast(y) ? 0 : 1, a = ACC_BY_ID[x], b = ACC_BY_ID[y];
        return fa - fb || (a.line ? order.indexOf(a.line) : 99) - (b.line ? order.indexOf(b.line) : 99) || (RO[a.rarity] ?? 4) - (RO[b.rarity] ?? 4);
      });
      const groups = [];
      for (const id of list) { const k = Fav.mast(id) ? 'fav' : ACC_BY_ID[id].line || 'shared'; let g = groups.find(q => q.k === k); if (!g) groups.push(g = { k, ids: [] }); g.ids.push(id); }
      const card = id => {
        const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common;
        return `<div class="mpc${sel === id ? ' sel' : ''}" data-mp="${id}"><div class="mpi">${a.icon ? `<img src="${a.icon}" alt="">` : '◆'}</div><b style="color:${R.color}">${Fav.mark(Fav.mast(id))}${a.name}</b><small>${mastPct(Mastery.lv(id)) ? `숙련 +${Math.round(mastPct(Mastery.lv(id)) * 100)}%` : '숙련'}</small></div>`;
      };
      const selTxt = sel ? `<b style="color:${(RARITY[ACC_BY_ID[sel].rarity] || RARITY.common).color}">${ACC_BY_ID[sel].name}</b>` : '없음';
      T.push({ id: 'mast', name: '숙련', badge: sel ? '1' : '', html: `<div class="psec">1개 들고 출발 · 선택 ${selTxt} <small>${document.body.classList.contains('touch') ? '꾹 누르면' : '우클릭'} 자세히</small></div>`
        + (ELS.length > 1 ? `<div class="msub">${ELS.map(([k, nm]) => `<button data-pmel="${k}" class="${this.mel === k ? 'on' : ''}">${nm} <span class="msub-c">${MO.filter(id => mastTab(id) === k).length}</span>${sel && mastTab(sel) === k ? ' <span class="mtab-n">✔</span>' : ''}</button>`).join('')}</div>` : '')
        + (list.length ? '' : '<div class="mlock">이 분류는 아직 숙련한 장신구 없음</div>')
        + groups.map(g => `<div class="mline">${g.k === 'fav' ? '★ 즐겨찾기' : LINES[g.k] ? `${LINES[g.k].icon || ''} ${LINES[g.k].name}` : '공용'}</div><div class="mpick">${g.ids.map(card).join('')}</div>`).join('') });
    }
    const NB = Shop.blessSlots();
    if (Shop.blessOn()) T.push({ id: 'bless', name: '축복', badge: Shop.blesses.slice(0, NB).filter(Boolean).map(b => b.icon).join(''), html: `<div class="psec">${NB > 1 ? `한 판에 ${NB}개 (같은 축복은 겹치지 않음)` : '한 판에 하나'}</div>`
      + Array.from({ length: NB }, (_, i) => { const B = Shop.blesses[i], bc = BLESS_COST(Shop.blessNs[i] || 0);
        return `<div class="pbless">${B ? `<span class="pic">${B.icon}</span><span class="pn"><b>${B.name}</b><small>${B.desc}</small></span>` : `<span class="pn"><small>${NB > 1 ? `${i + 1}번 칸 · ` : ''}축복 없음</small></span>`}
        <button class="prep-bless" data-bi="${i}" ${left >= bc ? '' : 'disabled'}>${B ? '다시 뽑기' : '축복 뽑기'} 💰 ${bc}</button></div>`; }).join('') });
    if (!T.find(t => t.id === this.tab)) this.tab = T.length ? T[0].id : null;
    const tabs = $('prep-tabs');
    tabs.innerHTML = T.length > 1 ? T.map(t => `<button data-ptab="${t.id}" class="${t.id === this.tab ? 'on' : ''}">${t.name}${t.badge ? ` <small>${t.badge}</small>` : ''}</button>`).join('') : '';
    tabs.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { this.tab = b.dataset.ptab; $('prep-body').scrollTop = 0; SFX.play('click'); this.render(); });
    const cur = T.find(t => t.id === this.tab);
    const body = $('prep-body'), keep = body.scrollTop;
    body.innerHTML = cur ? cur.html : ''; body.scrollTop = keep;
    const ga = $('gear-auto'); if (ga) ga.onclick = () => { Gear.autoEquip(); SFX.play('pick'); this.render(); };
    const re = () => { this.warn = ''; this.render(); };
    body.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const id = b.dataset.inc; Shop.cart[id] = (Shop.cart[id] || 0) + 1; SFX.play('click'); re(); });
    body.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { const id = b.dataset.dec; Shop.cart[id] = Math.max(0, (Shop.cart[id] || 0) - 1); SFX.play('click'); re(); });
    Talent.bind(body, re);
    body.querySelectorAll('[data-pmel]').forEach(b => b.onclick = () => { if (this.mel === b.dataset.pmel) return; this.mel = b.dataset.pmel; body.scrollTop = 0; SFX.play('click'); this.render(); });
    body.querySelectorAll('[data-mp]').forEach(c => bindPress(c, () => { Mastery.setPick(c.dataset.mp); SFX.play('pick'); re(); },
      () => { SFX.play('click'); ItemDetail.mast(c.dataset.mp, () => this.render(), true); }));
    // 장비: 왼쪽 클릭 = 장착 칸 ↔ 보관함, 오른쪽 클릭(꾹) = 자세히 (즐겨찾기·폐기는 그 창에서)
    const g = Gear.d();
    body.querySelectorAll('.gchip[data-w]').forEach(c => {
      const it = (c.dataset.w === 'eq' ? g.eq : g.box)[+c.dataset.i];
      if (!it) return;
      bindPress(c, () => {
        const ok = c.dataset.w === 'eq' ? Gear.toBox(it) : Gear.toEq(it);
        if (ok) { SFX.play('pick'); re(); } else { SFX.play('click'); this.warn = c.dataset.w === 'eq' ? '보관함이 꽉 참' : '장착 칸이 꽉 참'; this.render(); }
      }, () => { this.warn = ''; SFX.play('click'); ItemDetail.gear(it, () => this.render()); });
    });
    body.querySelectorAll('.prep-bless').forEach(bb => bb.onclick = () => { if (Shop.drawBless(+bb.dataset.bi)) { SFX.play('loot'); re(); } });
    const cost = Shop.total();
    $('prep-go').textContent = cost ? `출발 (💰 ${cost})` : '출발';
    $('prep-warn').textContent = this.warn;
    if (typeof fitOverlay === 'function') fitOverlay($('prep'));
  },
  go() {
    if (Meta.load().gold < Shop.total()) { this.warn = '골드 부족 · 저주 상쇄나 소모품을 줄여야 출발 가능'; SFX.play('click'); this.render(); return; }
    document.body.classList.remove('prepopen'); HUD.show('prep', false); Game.start(this.cls, this.build);
  },
  back() { Shop.cart = {}; document.body.classList.remove('prepopen'); HUD.show('prep', false); Game.toTitle(); },
};

// 보급 상점: 보스를 잡고 다음 구역으로 갈 때 (게임 멈춤)
const ShopUI = {
  open() {
    G.state = 'shop';
    const p = G.player;
    if (G.accAuto && p.supply) {                          // 오토: 출발 때 산 만큼 다시 채우고 넘어감
      for (const id of ['potion', 'revive']) while (Shop.have(p, id) < (p.supply[id] || 0) && Shop.buyNow(p, id));
    }
    this.render(); HUD.show('shop', true);
    clearTimeout(this.tm); $('shop-auto').textContent = '';
    if (G.accAuto) { $('shop-auto').textContent = '자동 진행'; this.tm = setTimeout(() => { if (G.state === 'shop') this.close(); }, 2000); }
  },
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
  close() { clearTimeout(this.tm); HUD.show('shop', false); G.state = 'play'; G.shopDone = true; Game.nextFloor(); },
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

// ---------------- 보스 첫 만남 대사 (메이플식 대화 창) ----------------
const Talk = {
  lines: null, i: 0, shown: 0, t: 0, auto: 0, imgs: {},
  seen(n) { const m = Meta.load(); return !!(m.talks && m.talks[n]); },
  maybe(n) {
    if (!BOSS_TALKS[n] || this.seen(n)) return false;
    this.lines = BOSS_TALKS[n]; this.i = 0; this.floor = n; this.onEnd = null;
    G.talkPrev = G.state; G.state = 'talk';
    HUD.show('talk', true); this.draw(); return true;
  },
  play(lines, onEnd) {                                 // 층과 상관없는 대화 (특별층 등)
    this.lines = lines; this.i = 0; this.floor = null; this.onEnd = onEnd || null;
    G.talkPrev = G.state; G.state = 'talk';
    HUD.show('talk', true); this.draw(); return true;
  },
  face(who) {
    const kind = who === 'me' ? (G.player ? G.player.cls : 'warrior') : who;
    return { kind, f: TALK_FACE[kind] || {}, name: (TALK_FACE[kind] || {}).name || (who === 'me' ? CLASSES[kind].name : ENEMIES[kind] ? ENEMIES[kind].name : kind) };
  },
  portrait(kind, f) {
    const cv = $('talk-face'), c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const src = f.src || SPRITE_FILES[kind];
    let im = this.imgs[src];
    if (!im) { im = this.imgs[src] = new Image(); im.onload = () => this.portrait(kind, f); im.src = vurl(src); return; }
    if (!im.complete || !im.naturalWidth) return;
    const [x, y, w, h] = f.crop || [0, 0, im.naturalWidth, im.naturalHeight];
    const k = Math.min(cv.width / w, cv.height / h), dw = w * k, dh = h * k;
    c.imageSmoothingEnabled = !f.pixel;
    c.drawImage(im, x, y, w, h, (cv.width - dw) / 2, cv.height - dh, dw, dh);   // 어깨가 창 아래에 붙게
  },
  draw() {
    const [who, text] = this.lines[this.i], F = this.face(who);
    $('talk-name').textContent = F.name;
    $('talk').classList.toggle('me', who === 'me');
    $('talk').style.setProperty('--tc', who === 'me' ? '#ffd23f' : (typeof BOSS_AURA !== 'undefined' && BOSS_AURA[F.kind]) || '#ff6a5a');
    this.portrait(F.kind, F.f);
    this.text = text; this.shown = 0; this.t = 0; this.auto = 0;
    $('talk-text').textContent = '';
    $('talk-next').classList.remove('on');
  },
  update(dt) {
    if (!this.lines) return;
    if (this.shown < this.text.length) {
      this.t += dt; const n = Math.min(this.text.length, Math.floor(this.t * 32));
      if (n !== this.shown) { this.shown = n; $('talk-text').textContent = this.text.slice(0, n); if (n >= this.text.length) $('talk-next').classList.add('on'); }
    } else if (G.accAuto) { this.auto += dt; if (this.auto > 2.2) this.next(); }
  },
  next() {
    if (!this.lines) return;
    if (this.shown < this.text.length) { this.shown = this.text.length; $('talk-text').textContent = this.text; $('talk-next').classList.add('on'); return; }   // 글자 다 보이기
    SFX.play('click');
    if (++this.i < this.lines.length) return this.draw();
    this.end();
  },
  end() {
    if (this.floor != null) { const m = Meta.load(); m.talks = m.talks || {}; m.talks[this.floor] = 1; Meta.save(); }
    this.lines = null; HUD.show('talk', false);
    if (G.state === 'talk') G.state = 'play';
    const cb = this.onEnd; this.onEnd = null; if (cb) cb();
  },
};
