// ============================================================
// hud.js — 화면 UI (DOM)
// ============================================================

const $ = id => document.getElementById(id);

const HUD = {
  init() {
    // 직업 선택 카드
    const wrap = $('class-list');
    wrap.innerHTML = '';
    Object.entries(CLASSES).filter(([id]) => ACTIVE_CLASSES.includes(id)).forEach(([id, c]) => {
      const sk = SKILLS[c.skill], sk2 = SKILLS[c.skill2];
      const card = document.createElement('div');
      card.className = 'class-card';
      const skRow = (id, label, name, desc) => `<div class="cc-skill">${skillIconImg(id, 'cc-ic')}<span><b>${label} ${name}</b><br>${desc}</span></div>`;
      card.innerHTML = `<div class="cc-left">
        <img class="cc-portrait" src="${vurl(`assets/units/${id}/portrait.png`)}" alt=""
             onload="this.nextElementSibling.style.display='none'" onerror="this.remove()">
        <div class="cc-icon" style="background:${c.color}">${c.icon}</div>
        <div class="cc-name">${c.name}</div>
        <div class="cc-desc">${c.desc}</div>
        <table class="cc-stat">
          <tr><td>HP</td><td>${c.hp}</td><td>공격</td><td>${c.atk}</td></tr>
          <tr><td>방어</td><td>${c.def}</td><td>공속</td><td>${c.atkSpd}</td></tr>
          <tr><td>사거리</td><td>${c.range}</td><td>치명</td><td>${Math.round(c.crit * 100)}%</td></tr>
        </table></div>
        <div class="cc-right"><div class="cc-rh">기술</div>
        ${skRow(sk.id, 'Q', sk.name, shortOf(sk.id, sk.desc))}
        ${skRow(sk2.id, 'E', sk2.name, shortOf(sk2.id, sk2.desc))}` +
        (!SKILL_SELECT && c.loadout ? [['dodge', IS_TOUCH ? '회피' : 'Space', DODGES], ['support', IS_TOUCH ? '보조' : '우클릭', SUPPORTS]].map(([k, lb, T]) => {
          const id = c.loadout[k], d = T[id];
          return d ? skRow(id, lb, d.name, shortOf(id, d.desc)) : '';
        }).join('') : '') +
        (c.molt ? skRow('slide', IS_TOUCH ? '회피' : 'Space', c.dodge.name, shortOf('snake_dancer_dodge', ''))
          + skRow('molt', IS_TOUCH ? '보조' : '우클릭', c.molt.name, shortOf('molt', '')) : '') + '</div>';
      card.dataset.cls = id;
      if (classLocked(id)) card.classList.add('locked');   // 처음 켤 때(타이틀이 HUD.show를 안 거치고 뜰 때)도 잠금 표시
      card.onclick = () => { if (classLocked(id)) return; SKILL_SELECT ? this.openSetup(id) : this.quickStart(id); };
      wrap.appendChild(card);
    });

    // 모드 버튼
    const mw = $('mode-btns');
    mw.innerHTML = '';
    MODES.forEach(m => {
      const b = document.createElement('button');
      b.textContent = m.name; b.dataset.mode = m.id;
      b.onclick = () => Game.setMode(m.id);
      mw.appendChild(b);
    });
    $('speed-btn').onclick = () => Game.toggleSpeed();
    $('acc-auto-btn').onclick = () => Game.setAccAuto(!G.accAuto);
    $('quit-btn').onclick = () => Game.askQuit();
    $('hud-left').onclick = () => { SFX.play('click'); Game.openEquip(); };   // 왼쪽 위 내 상태 칸을 누르면 장비·능력치 창
    $('equip-close').onclick = () => Game.closeEquip();
    $('autoset-btn').onclick = () => { SFX.play('click'); Game.openAutoSet(); };
    $('autoset-btn2').onclick = () => { SFX.play('click'); Game.openAutoSet(); };
    $('autoset-close').onclick = () => { SFX.play('click'); Game.closeAutoSet(); };
    $('autoset-clear').onclick = () => { SFX.play('click'); setAutoSets([]); AutoSetUI.render(); };
    $('talk-skip').onclick = e => { e.stopPropagation(); SFX.play('click'); Talk.end(); };
    $('talk-box').onclick = () => Talk.next();
    $('loot-store').onclick = () => { if (!this.guarded()) this.lootStore(); };
    $('loot-equip').onclick = () => { if (!this.guarded()) this.lootEquip(); };
    $('loot-drop').onclick = () => { if (!this.guarded()) this.lootDo('drop'); };
    $('quit-yes').onclick = () => { this.show('quit', false); const r = Meta.settle(false); Game.toTitle(); if (r) this.banner(`💰 +${r.sum} 골드`, '중단 정산'); };
    $('quit-no').onclick = () => { this.show('quit', false); if (G.state === 'paused') G.state = G.prevState || 'play'; };
    $('pick-auto-chk').onchange = e => Game.setAccAuto(e.target.checked);
    Game.setAccAuto(G.accAuto);
    $('setup-ok').onclick = () => { this.show('setup', false); Game.begin(this.setupCls, this.setupSel); };
    $('setup-back').onclick = () => { this.show('setup', false); this.show('title', true); };
    $('btn-retry').onclick = () => Game.retryFloor();
    $('pick-reroll').onclick = () => this.rerollPick();
    $('pick-skip').onclick = () => this.skipPick();
    $('accd-close').onclick = () => this.closeAccDetail();
    $('accd-pick').onclick = () => { if (this.guarded()) return; const a = G.detailAcc; this.closeAccDetail(); if (a && G.state === 'pick') this.choosePick(a); };
    $('btn-meta-dead').onclick = () => MetaUI.open('dead');
    $('btn-meta-win').onclick = () => MetaUI.open('victory');
    $('meta-close').onclick = () => { SFX.play('click'); const d = Meta.load(); if (d.refund) { delete d.refund; Meta.save(); } MetaUI.close(); };
    $('story-go').onclick = () => { SFX.play('click'); storyEnd(); };
    $('prep-go').onclick = () => { SFX.play('click'); PrepUI.go(); };
    $('prep-back').onclick = () => { SFX.play('click'); PrepUI.back(); };
    $('shop-go').onclick = () => { SFX.play('click'); ShopUI.close(); };
    $('btn-restart').onclick = () => Game.toTitle();
    $('btn-again').onclick = () => Game.toTitle();
    $('slot-skill').onclick = () => { if (G.state === 'play') manualSkill(G.player, 0); };
    $('slot-skill2').onclick = () => { if (G.state === 'play') manualSkill(G.player, 1); };
    $('slot-active').onclick = () => { if (G.state === 'play') useActive(G.player); };
    $('slot-potion').onclick = () => { if (G.state === 'play') usePotion(G.player); };
    $('slot-drum').onclick = () => { if (G.state === 'play') useDrum(G.player); };
    $('slot-horn').onclick = () => { if (G.state === 'play') useFrostHorn(G.player); };
  },

  // ---------- 시작 기술 선택 ----------
  // 전사: Q·E·회피·보조 각각 4계열 중 선택 / 다른 직업: Q·E만 스킬 풀에서
  quickStart(cls) {
    const c = CLASSES[cls];
    Game.begin(cls, { q: c.skill, e: c.skill2, dodge: c.loadout && c.loadout.dodge, support: c.loadout && c.loadout.support });
  },
  openSetup(cls) {
    const c = CLASSES[cls], arch = ARCHETYPES[cls];
    this.setupCls = cls;
    this.setupSel = { q: c.skill, e: c.skill2, dodge: c.loadout && c.loadout.dodge, support: c.loadout && c.loadout.support };
    const rows = [['q', 'Q'], ['e', 'E']];
    if (arch) rows.push(['dodge', IS_TOUCH ? '회피' : 'Space'], ['support', IS_TOUCH ? '보조' : '우클릭']);
    const optsOf = k => arch ? arch.map(a => ({ id: a[k], a }))
                             : c.skillPool.map(id => ({ id, a: null }));
    const info = (k, id) => k === 'dodge' ? DODGES[id] : k === 'support' ? SUPPORTS[id] : SKILLS[id];
    const draw = () => {
      const sel = this.setupSel;
      $('setup-rows').innerHTML = rows.map(([k, label]) => `<div class="setup-row"><div class="lbl">${label}</div>` +
        optsOf(k).map(({ id, a }) => {
          const d = info(k, id), other = k === 'q' ? sel.e : k === 'e' ? sel.q : null;
          return `<button class="setup-opt ${sel[k] === id ? 'on' : ''} ${other === id ? 'dis' : ''}" data-k="${k}" data-id="${id}">
            ${skillIconImg(id, 'opt-ic')}<b>${a ? `<i style="color:${a.color}">${a.name}</i> ` : ''}${d.name}${d.cd ? ` <i>· 쿨 ${d.cd}초</i>` : ''}</b><span class="s">${shortOf(id, d.desc)}</span><span class="l">${d.desc}</span></button>`;
        }).join('') + '</div>').join('');
      $('setup-rows').querySelectorAll('.setup-opt').forEach(b => b.onclick = () => { this.setupSel[b.dataset.k] = b.dataset.id; draw(); });
      $('setup-arch').innerHTML = arch ? arch.map(a => {
        const n = [sel.q, sel.e, sel.dodge, sel.support].filter(id => ABIL_ARCH[id] === a).length;
        return `<span style="color:${a.color};${n ? '' : 'opacity:.45'}">${a.name} ${n}/4 — ${a.passive}</span>: <span class="s">${SHORT_PASSIVE[a.id] || ''}</span><span class="l">${a.pdesc}</span>`;
      }).join('<br>') : '';
    };
    $('setup-title').textContent = `${c.name} — 이번 판 기술 선택`;
    draw();
    this.show('title', false);
    this.show('setup', true);
  },

  // ---------- 레벨업 장신구 선택 ----------
  refreshTitleGold() {
    document.querySelectorAll('.class-card[data-cls]').forEach(c => c.classList.toggle('locked', classLocked(c.dataset.cls)));   // 클라우드 불러온 뒤에도 잠금 다시 확인
    $('title-gold').innerHTML = `💰 ${Meta.load().gold}`;
    const fl = Meta.startFloors(), cur = Meta.startPick();       // 출발 층 고르기 (강화로 열림)
    $('start-floor').classList.toggle('hidden', fl.length < 2);
    $('start-floor').innerHTML = '출발 층 ' + fl.map(f => `<button data-n="${f.n}" class="${f.n === cur ? 'on' : ''}">${f.n}층${f.lv > 1 ? ` <small>Lv${f.lv}</small>` : ''}</button>`).join('');
    $('start-floor').querySelectorAll('button').forEach(b => b.onclick = () => { SFX.play('click'); Meta.setStart(+b.dataset.n); this.refreshTitleGold(); });
  },
  // 창이 막 뜬 직후의 누름은 무시 (화면을 연타하다 카드가 잘못 골리는 것 막기)
  guardOn(el) { this.guardAt = performance.now(); if (el) { el.classList.add('guard'); setTimeout(() => el.classList.remove('guard'), CFG.PICK_GUARD * 1000); } },
  guarded() { return performance.now() - (this.guardAt || 0) < CFG.PICK_GUARD * 1000; },
  openPick(p) {
    this.guardOn($('pick'));
    G.state = 'pick';
    G.pickChoices = rollAccChoices(p);
    G.swapNew = null;
    this.renderPick(p);
    this.show('pick', true);
  },
  skipPick() {
    const p = G.player;
    if (G.state !== 'pick' || G.swapNew) return;
    SFX.play('click');
    this.show('pick', false);
    p.pendingPicks = Math.max(0, (p.pendingPicks || 0) - 1);
    G.state = 'play';
  },
  rerollPick() {
    const p = G.player;
    if (G.state !== 'pick' || G.swapNew || !(p.rerolls > 0)) return;
    p.rerolls--; SFX.play('click');
    G.pickChoices = rollAccChoices(p);
    this.renderPick(p);
  },
  renderPick(p) {
    for (const a of G.pickChoices) Codex.seeItem(a.id);
    G.pickT = 1.5;                                   // 자동 선택이면 1.5초 동안 보여 주고 고름
    $('pick-h1').innerHTML = p.lv === 1 ? '시작 장신구' : `LEVEL UP! <small>Lv.${p.lv}</small>`;
    $('pick-slots').innerHTML = `장신구 칸 <b>${accList(p).length}/${slotsOf(p)}</b>`;
    $('pick-reroll').innerHTML = `🔄 다시 뽑기 (${p.rerolls || 0})${document.body.classList.contains('touch') ? '' : ' <small>[R]</small>'}`;
    $('pick-reroll').classList.toggle('hidden', !(p.rerolls > 0));
    $('pick-skip').classList.toggle('hidden', !(slotsFull(p) && p.lv > 1));   // 칸이 꽉 찼으면 이번 장신구는 건너뛸 수 있음
    $('pick-list').innerHTML = G.pickChoices.map((a, i) => {
      const R = RARITY[a.rarity] || RARITY.common;
      return `<div class="pick-card pick-row rar-${a.rarity || 'common'}${a.bond ? ' bond' : ''}" data-i="${i}" style="border-color:${R.color}; box-shadow: 0 0 ${a.rarity === 'sig' ? 18 : a.rarity === 'epic' ? 12 : a.rarity === 'rare' ? 6 : 0}px ${R.color}">
        ${document.body.classList.contains('touch') ? '' : `<span class="pick-key">${i + 1}</span>`}<div class="pr-art">${a.icon ? `<img class="pick-ic" src="${a.icon}" alt="">` : ''}${this.comboBadge(p, a)}</div>
        <div class="pr-body">
          <div class="nm" style="color:${R.color}">${a.name}${accLvUp(p, a)}</div>
          <div class="st">${accStatText(a)}</div>
          <div class="fx">${a.tag ? `<span class="ctag ${a.tag}">${a.tag === 'trans' ? '변신' : '소환'}</span> ` : ''}${shortOf(a.id, a.desc)}</div>${costHtml(a)}
        </div>
        <button class="pr-more" data-i="${i}">자세히</button></div>`;
    }).join('');
    $('pick-list').querySelectorAll('.pr-more').forEach(b => b.onclick = e => { e.stopPropagation(); SFX.play('click'); this.openAccDetail(G.pickChoices[+b.dataset.i]); });
    $('pick-list').querySelectorAll('.pick-card').forEach(el => el.onclick = () => { if (!this.guarded()) this.choosePick(G.pickChoices[+el.dataset.i]); });
    $('pick-swap').innerHTML = ''; $('pick-list').classList.remove('hidden'); $('pick-sub').classList.remove('hidden');
    if (typeof fitOverlay === 'function') fitOverlay($('pick'));
  },
  // 콤보 그림: 묶음 아이콘 + 8칸 막대(가진 개수 채움, 이번에 늘어날 칸 반짝) + 단계 눈금 + 다음 단계 이름
  comboBadge(p, a) {
    const own = accLv(p, a.id) > 0;                     // 가진 장신구 = 레벨업 → 세트 개수는 그대로
    if (allLines(a)) return this.allFireBadge(p, own ? 0 : +1, null, a);
    const g = groupOf(a), E = comboDef(g), n = comboCount(p, g);
    if (own && E && E.tiers && E.tiers.length) {
      const max = E.tiers[E.tiers.length - 1].n, marks = new Set(E.tiers.map(t => t.n));
      let pips = '';
      for (let k = 1; k <= max; k++) pips += `<i class="${k <= n ? 'on' : ''}${marks.has(k) ? ' mk' : ''}" style="--c:${E.color}"></i>`;
      const lv = accLv(p, a.id);
      return `<div class="cb"><div class="cb-h" style="color:${E.color}"><span class="cb-ic">${E.icon}</span> ${E.name} <span class="cb-n">${n}개</span></div>
        <div class="cb-pips">${pips}</div><div class="cb-next reach"><b>▲ 레벨업</b></div></div>`;
    }
    if (!E || !E.tiers || !E.tiers.length) return `<div class="cb"><div class="cb-h" style="color:${E ? E.color : '#ccc'}">${E ? E.icon : ''} 공용</div><div class="cb-next">세트 효과 없음</div></div>`;
    const max = E.tiers[E.tiers.length - 1].n, marks = new Set(E.tiers.map(t => t.n)), w = setWeight(a, g), m = n + w;   // 시그니처는 +2
    let pips = '';
    for (let k = 1; k <= max; k++) pips += `<i class="${k <= n ? 'on' : k <= m ? 'new' : ''}${marks.has(k) ? ' mk' : ''}" style="--c:${E.color}"></i>`;
    const nx = E.tiers.findIndex(t => t.n > n), names = SHORT_TIER[g] || [];   // 아직 안 켜진 첫 단계
    const reach = nx >= 0 && m >= E.tiers[nx].n;
    const nextTxt = nx >= 0 ? `${reach ? '<b>▶ 활성화</b> ' : ''}${E.tiers[nx].n}개: ${names[nx] || E.tiers[nx].desc}` : '모든 단계 완성';
    return `<div class="cb"><div class="cb-h" style="color:${E.color}"><span class="cb-ic">${E.icon}</span> ${E.name} <span class="cb-n">${n} → ${m}</span></div>
      <div class="cb-pips">${pips}</div><div class="cb-next${reach ? ' reach' : ''}">${nextTxt}</div></div>`;
  },
  // 카드별 자세히: 새 창
  openAccDetail(a) {
    const p = G.player, R = RARITY[a.rarity] || RARITY.common, g = groupOf(a), E = comboDef(g), n = comboCount(p, g);
    const tiers = (E.tiers || []).map((t, i) => `<div class="${n >= t.n ? 'done' : n + 1 >= t.n ? 'next' : ''}">${n >= t.n ? '✔' : n + 1 >= t.n ? '▶' : '·'} <b>${t.n}개</b> ${(SHORT_TIER[g] || [])[i] ? `<em>${SHORT_TIER[g][i]}</em> — ` : ''}${t.desc}</div>`).join('');
    $('accd-card').innerHTML = `<div class="accd-top">${a.icon ? `<img src="${a.icon}" alt="">` : ''}<div>
        <div class="nm" style="color:${R.color}">${a.name}${accLvUp(p, a, G.state === 'pick' && G.pickChoices && G.pickChoices.includes(a))}</div>${a.boss ? `<div class="rar" style="color:${R.color}">보스 장비</div>` : ''}
        <div class="st">${accStatText(a)}</div></div></div>
      <div class="accd-desc">${a.udesc || a.desc || ''}${SHORT_FN[a.id] ? `<br><b style="color:#ff8a3d">지금: ${SHORT_FN[a.id](p)}</b>` : ''}</div>${costHtml(a)}${a.line === 'cult' ? `<div class="bond-sets">${a.tag === 'trans' ? '[변신]' : '[소환]'} ${cultPathLine(p) || ''}</div>` : ''}${bondDetailHtml(p, a)}
      ${a.boss ? '' : `<div class="accd-lv">${accLvLine(p, a)}</div>`}
      ${tiers ? `<div class="accd-h" style="color:${E.color}">${E.icon} ${E.name} 세트 효과 · ${n}개</div><div class="accd-tiers">${tiers}</div>` : ''}`;
    G.detailOpen = true; G.detailAcc = a;
    $('accd-pick').classList.toggle('hidden', !(G.state === 'pick' && G.pickChoices && G.pickChoices.includes(a)));
    this.show('accd', true);
  },
  closeAccDetail() { G.detailOpen = false; this.show('accd', false); },
  // 칸이 꽉 찼을 때: 버릴 것 고르기 (장신구 = pick 창, 장비 = loot 창)
  swapHtml(p, newId) {
    const equip = isEquip(newId), list = equip ? equipList(p) : accList(p), A = ACC_BY_ID[newId];
    const tierName = (g, i) => (SHORT_TIER[g] || [])[i] || comboDef(g).tiers[i].desc;
    const gN = groupOf(A);
    // 이 장신구를 버리고 새 것을 넣으면 콤보가 어떻게 바뀌나 → 확인 칸에 보여 줌
    const comboDiff = out => {
      const O = ACC_BY_ID[out], rows = []; let down = false;
      const cnt = g => comboCount(p, g) - setWeight(O, g) + setWeight(A, g);
      for (const g of new Set([...groupsOf(O), ...groupsOf(A)])) {
        const E = comboDef(g); if (!E || !E.tiers) continue;
        const b = comboCount(p, g), a = cnt(g);
        const lines = [];
        E.tiers.forEach((t, i) => {
          if (b >= t.n && a < t.n) { down = true; lines.push(`<div class="sw-down">▼ ${t.n}개 비활성화: ${tierName(g, i)}</div>`); }
          if (b < t.n && a >= t.n) lines.push(`<div class="sw-up">▲ ${t.n}개 활성화: ${tierName(g, i)}</div>`);
        });
        const col = a > b ? '#8fe08f' : a < b ? '#ff7a6a' : '#aaa';
        rows.push(`<div class="swc-g"><b style="color:${E.color}">${E.icon} ${E.name}</b> <span style="color:${col}">${b} → ${a}개</span>${lines.join('') || '<div class="sw-same">변화 없음</div>'}</div>`);
      }
      return { html: rows.join('') || '<div class="sw-same">세트 효과 변화 없음</div>', down };
    };
    this._swapDiff = {};
    const kind = equip ? '장비' : '장신구';
    const row = id => { const a = ACC_BY_ID[id], R = RARITY[a.rarity] || RARITY.common, df = comboDiff(id);
      this._swapDiff[id] = { html: df.html, name: a.name, color: R.color, nn: A.name, nc: (RARITY[A.rarity] || RARITY.common).color };
      return `<div class="pick-card pick-row sw-row" data-id="${id}" style="border-color:${R.color}">
        <div class="pr-art">${a.icon ? `<img class="pick-ic" src="${a.icon}" alt="">` : ''}${this.lossBadge(p, a, A)}</div>
        <div class="pr-body"><div class="nm" style="color:${R.color}">${a.name}${accLvUp(p, a, false)}</div><div class="st">${accStatText(a)}</div>
          <div class="fx">${shortOf(id, a.udesc || a.desc || '')}</div></div></div>`; };
    const RN = RARITY[A.rarity] || RARITY.common;
    const newRow = `<div class="sw-top-h">새 ${equip ? '장비' : '장신구'}</div><div class="pick-card pick-row sw-newrow" style="border-color:${RN.color}; box-shadow: 0 0 10px ${RN.color}">
      <div class="pr-art">${A.icon ? `<img class="pick-ic" src="${A.icon}" alt="">` : ''}${this.comboBadge(p, A)}</div>
      <div class="pr-body"><div class="nm" style="color:${RN.color}">${A.name}</div><div class="st">${accStatText(A)}</div>
        <div class="fx">${shortOf(A.id, A.udesc || A.desc || '')}</div></div></div>`;
    return `${newRow}<div class="swap-h">교체할 ${kind} 선택 <span>${list.length}/${slotsOf(p, equip)}</span></div>
      <div class="swap-list sw-rows">${list.map(row).join('')}</div>
      <div class="sw-confirm"><div class="swc-body"><div class="sw-same">교체할 ${kind} 선택 시 세트 효과 변화 표시</div></div></div>
      <div class="btns"><button class="swap-ok" disabled>교체</button><button class="swap-skip">획득 안 함</button>${equip ? '' : '<button class="swap-back">← 다른 카드</button>'}</div>`;
  },
  // 불사조 깃털·혹한의 뿔피리 같은 '모든 ○○ 세트 +1' 장신구: 세트 셋을 한 줄씩 n → n±1
  allFireBadge(p, d, A, it) {
    const LS = allLines(it), E = comboDef(it.el);
    const rows = Object.keys(LS).map(g => {
      const L = LS[g], n = comboCount(p, g), capped = it.bond && d > 0 && bondCountIn(p, g) >= BOND.maxPerSet;   // 결속: 그 세트에 이미 2개면 안 셈
      const m = n + (capped ? 0 : d) + (d < 0 && A ? setWeight(A, g) : 0);
      const bc = it.bond ? ` <small class="bc">결속 ${Math.min(BOND.maxPerSet, bondCountIn(p, g) + (d > 0 && !capped ? 1 : 0))}/${BOND.maxPerSet}${capped ? ' · 안 셈' : ''}</small>` : '';
      const t = L.tiers.findIndex(t => d > 0 ? (n < t.n && m >= t.n) : (n >= t.n && m < t.n));
      const tag = t < 0 ? '' : d > 0 ? ` <b class="up">▶ ${L.tiers[t].n}개 활성화</b>` : ` <b class="lose">▼ ${L.tiers[t].n}개 비활성화</b>`;
      return `<div class="af-row"><span style="color:${L.color}">${L.icon} ${L.name}</span> ${n} → ${m}${tag}${bc}</div>`;
    }).join('');
    return `<div class="cb"><div class="cb-h" style="color:${E.color}"><span class="cb-ic">${E.icon}</span> ${E.name}</div>${rows}</div>`;
  },
  // 가진 장신구 줄의 세트 그림: 버리면 그 세트가 n → n-1 (빠질 칸 빨갛게 깜빡), 꺼지는 단계 표시
  lossBadge(p, a, A) {
    if (allLines(a)) return this.allFireBadge(p, -1, A, a);
    const g = groupOf(a), E = comboDef(g), n = comboCount(p, g);
    if (!E || !E.tiers || !E.tiers.length) return `<div class="cb"><div class="cb-h" style="color:${E ? E.color : '#ccc'}">${E ? E.icon : ''} 공용</div><div class="cb-next">세트 효과 없음</div></div>`;
    const after = n - setWeight(a, g) + setWeight(A, g), max = E.tiers[E.tiers.length - 1].n, marks = new Set(E.tiers.map(t => t.n));
    let pips = '';
    for (let k = 1; k <= max; k++) pips += `<i class="${k <= after ? 'on' : k <= n ? 'lose' : ''}${marks.has(k) ? ' mk' : ''}" style="--c:${E.color}"></i>`;
    const names = SHORT_TIER[g] || [], lost = E.tiers.map((t, i) => [t, i]).filter(([t]) => n >= t.n && after < t.n);
    const txt = lost.length ? `<b class="lose">▼ ${lost[0][0].n}개 비활성화</b> ${names[lost[0][1]] || lost[0][0].desc}`
      : '세트 효과 변화 없음';
    return `<div class="cb"><div class="cb-h" style="color:${E.color}"><span class="cb-ic">${E.icon}</span> ${E.name} <span class="cb-n">${n} → ${after}</span></div>
      <div class="cb-pips">${pips}</div><div class="cb-next${lost.length ? ' lost' : ''}">${txt}</div></div>`;
  },
  bindSwap(root, fn) {
    G.swapSel = null;
    const ok = root.querySelector('.swap-ok'), body = root.querySelector('.swc-body');
    root.querySelectorAll('.sw-row').forEach(b => b.onclick = () => {
      SFX.play('click');
      root.querySelectorAll('.sw-row.sel').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel'); G.swapSel = b.dataset.id;
      const d = this._swapDiff[b.dataset.id];
      body.innerHTML = `<div class="swc-t"><span style="color:${d.color}">${d.name}</span> → <span style="color:${d.nc}">${d.nn}</span></div>${d.html}`;
      ok.disabled = false; ok.textContent = '교체';
    });
    ok.onclick = () => { if (G.swapSel) { const s = G.swapSel; G.swapSel = null; fn(s); } };
    const sk = root.querySelector('.swap-skip'); if (sk) sk.onclick = () => { G.swapSel = null; fn(null); };
    const bk = root.querySelector('.swap-back'); if (bk) bk.onclick = () => { G.swapNew = null; G.swapSel = null; this.renderPick(G.player); };
  },
  // 장신구 교체 확정 (out = 버릴 id, null = 새 것 포기)
  doSwap(out) {
    const p = G.player, id = G.swapNew;
    if (G.state !== 'pick' || !id) return;
    G.swapNew = null;
    this.show('pick', false);
    p.pendingPicks = Math.max(0, (p.pendingPicks || 0) - 1);
    G.state = 'play';
    if (out) { removeAccessory(p, out); addAccessory(p, id); addText(p, `${ACC_BY_ID[out].name} → ${ACC_BY_ID[id].name}`, '#ffe14d', false, -44); }
  },
  // ---------- 보스 장비 획득: 보관 · 장착 · 폐기 ----------
  openLoot(it) {
    SFX.play('loot'); if (G.state !== 'loot') this.guardOn($('loot'));
    const a = ACC_BY_ID[it.id], R = RARITY[a.rarity] || RARITY.epic, g = Gear.d();
    G.lootIt = it; G.lootMode = null;
    if (G.state !== 'loot') G.lootPrev = G.state;
    G.state = 'loot'; G.lootT = 2.5;
    $('loot-title').textContent = '보스 장비 획득';
    $('loot-card').innerHTML = `<div class="pick-card loot-card" style="border-color:${R.color}; box-shadow: 0 0 ${a.rarity === 'sig' ? 24 : 14}px ${R.color}">
      ${a.icon ? `<img class="loot-icon" src="${a.icon}" alt="">` : ''}
      <div class="nm" style="color:${R.color}">${a.name}</div>
      <div class="rar" style="color:${R.color}">${R.name} · 사용 ${it.uses}회</div>
      <div class="st">${accStatText(a)}</div>
      <div class="fx"><span class="s">${shortOf(a.id, a.udesc)}</span><span class="l">${a.udesc || a.desc || ''}</span></div>
      ${a.active ? '<div class="up">[T] 사용</div>' : ''}</div>
      <div class="loot-slots">장착 ${g.eq.length}/${Gear.slots()} · 보관함 ${g.box.length}/${GEAR_BOX}</div>`;
    $('loot-card').classList.remove('hidden'); $('loot-swap').innerHTML = '';
    $('loot-btns').classList.remove('hidden');
    $('loot').classList.remove('swapping');
    this.show('loot', true);
  },
  // 보관/장착할 자리가 없으면 고르기: mode 'store' = 보관함에서 버릴 것, 'equip' = 장착 칸에서 뺄 것
  lootChoose(mode) {
    const it = G.lootIt, g = Gear.d();
    const same = mode === 'equip' && g.eq.find(x => x.id === it.id);
    const list = mode === 'store' ? g.box : g.eq;
    G.lootMode = mode; G.lootT = 99; G.swapSel = null;
    const head = mode === 'store' ? `보관함이 꽉 참 · 폐기할 장비 선택` : same ? `같은 장비는 하나만 장착 · 바꿀 장비` : `장착 칸이 꽉 참 · 뺄 장비 선택`;
    const note = mode === 'equip' && g.box.length >= GEAR_BOX ? '<div class="sw-down">보관함이 꽉 차 있어 뺀 장비는 폐기</div>' : mode === 'equip' ? '<div class="sw-same">뺀 장비는 보관함으로</div>' : '';
    $('loot-card').classList.add('hidden'); $('loot-btns').classList.add('hidden');
    $('loot').classList.add('swapping');
    $('loot-swap').innerHTML = `<div class="swap-h">${head}</div><div class="gbox gpick">${list.map((x, i) => {
      const A = ACC_BY_ID[x.id], RR = RARITY[A.rarity] || RARITY.epic, dis = same && x !== same;
      return `<div class="gchip big${dis ? ' dis' : ''}" data-i="${i}" style="border-color:${RR.color}">
        ${A.icon ? `<img src="${A.icon}" alt="">` : ''}<span class="gn" style="color:${RR.color}">${A.name}<small>${shortOf(x.id, A.udesc || A.desc || '')}</small></span><span class="gu${x.uses <= 1 ? ' low' : ''}">${Gear.usesTxt(x)}</span></div>`;
    }).join('')}</div>${note}
      <div class="btns"><button class="swap-ok" disabled>${mode === 'store' ? '폐기하고 보관' : '교체'}</button><button class="swap-back">← 뒤로</button></div>`;
    const root = $('loot-swap'), ok = root.querySelector('.swap-ok');
    root.querySelectorAll('.gchip:not(.dis)').forEach(r => r.onclick = () => {
      SFX.play('click'); root.querySelectorAll('.gchip.sel').forEach(x => x.classList.remove('sel'));
      r.classList.add('sel'); G.swapSel = list[+r.dataset.i]; ok.disabled = false;
    });
    ok.onclick = () => { if (G.swapSel) this.lootDo(mode, G.swapSel); };
    root.querySelector('.swap-back').onclick = () => { SFX.play('click'); this.openLoot(it); G.lootT = 99; };
    setTimeout(refitSoon, 300);
  },
  lootStore() {
    const g = Gear.d();
    if (g.box.length >= GEAR_BOX) return this.lootChoose('store');
    this.lootDo('store');
  },
  lootEquip() {
    const g = Gear.d(), it = G.lootIt;
    if (g.eq.some(x => x.id === it.id) || g.eq.length >= Gear.slots()) return this.lootChoose('equip');
    this.lootDo('equip');
  },
  lootDo(mode, target) {
    const p = G.player, it = G.lootIt, a = ACC_BY_ID[it.id];
    if (mode === 'store') { Gear.store(it, target); addText(p, `${a.name} 보관`, '#ffe14d', false, -44); }
    else if (mode === 'equip') { Gear.equipNow(p, it, target); addText(p, `${a.name} 장착`, '#ffe14d', false, -44); }
    else addText(p, `${a.name} 폐기`, '#aaa', false, -44);
    SFX.play(mode === 'drop' ? 'click' : 'pick');
    this.closeLootUI();
  },
  closeLootUI() {
    G.lootIt = null; G.lootMode = null; G.swapSel = null;
    this.show('loot', false);
    if (G.state === 'loot') G.state = G.lootPrev === 'pick' ? 'pick' : 'play';
  },
  // Enter·자동: 장착 칸이 비었으면 장착, 아니면 보관, 보관함도 꽉 차면 폐기
  closeLoot() {
    const it = G.lootIt;
    if (!it) return this.closeLootUI();
    if (G.lootMode) { if (G.swapSel) this.lootDo(G.lootMode, G.swapSel); return; }
    const g = Gear.d();
    if (!g.eq.some(x => x.id === it.id) && g.eq.length < Gear.slots()) return this.lootDo('equip');
    if (g.box.length < GEAR_BOX) return this.lootDo('store');
    this.lootDo('drop');
  },

  choosePick(a) {
    SFX.play('pick');
    const p = G.player;
    if (G.state !== 'pick') return;
    if (slotsFull(p) && !accLv(p, a.id)) {          // 칸이 꽉 참 → 버릴 장신구 고르기 (가진 것의 레벨업은 칸 안 씀)
      G.swapNew = a.id; G.pickT = 2;
      if (G.accAuto) return this.doSwap(autoSwapOut(p, a.id));
      $('pick-list').classList.add('hidden'); $('pick-sub').classList.add('hidden');   // 교체 중엔 안내 줄 숨김
      $('pick-swap').innerHTML = this.swapHtml(p, a.id);
      this.bindSwap($('pick-swap'), out => this.doSwap(out));
      $('pick-h1').innerHTML = '장신구 교체';
      if (typeof fitOverlay === 'function') { fitOverlay($('pick')); refitSoon(); setTimeout(refitSoon, 300); }
      return;
    }
    this.show('pick', false);
    p.pendingPicks = Math.max(0, (p.pendingPicks || 0) - 1);
    G.state = 'play';
    addAccessory(p, a.id);
  },

  show(id, on) {
    const el = $(id); el.classList.toggle('hidden', !on);
    if (id === 'title' && on) document.querySelectorAll('.class-card[data-cls]').forEach(c => c.classList.toggle('locked', classLocked(c.dataset.cls)));
    if (id === 'hud') { document.body.classList.toggle('ingame', on);
      // 폰 게임 중: 소리·전체화면 버튼을 맵 가운데가 아니라 화면 위쪽 구석(게임 화면 안)으로
      const tgt = on && IS_TOUCH ? $('wrap') : document.body;
      for (const b of ['snd-btns', 'fs-btn']) if ($(b).parentNode !== tgt) tgt.appendChild($(b)); }
    if (on && el.classList.contains('overlay')) { fitOverlay(el); requestAnimationFrame(() => fitOverlay(el)); setTimeout(() => fitOverlay(el), 300); }
  },

  unlockPop(list) {
    const el = $('unlock-pop');
    el.innerHTML = `<div class="up-h">🔓 해금</div>` + list.map(u => `<div class="up-r"><span class="up-i">${unlIcon(u)}</span><div><b>${u.name}</b><small>${u.text}</small></div></div>`).join('');
    el.classList.remove('hidden', 'out'); void el.offsetWidth; el.classList.add('on');
    SFX.play('levelup');
    clearTimeout(this._upT); this._upT = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.classList.add('hidden'), 600); }, 5500);
  },
  banner(text, sub) {
    const b = $('banner');
    b.innerHTML = `<div>${text}</div>${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },

  refreshMode() {
    document.querySelectorAll('#mode-btns button').forEach(b => b.classList.toggle('on', b.dataset.mode === G.mode));
    document.body.classList.toggle('automode', G.mode !== 'manual');
    $('help').textContent = G.mode === 'manual'
      ? `WASD/좌클릭: 이동 · 적 클릭: 공격 · 우클릭: ${G.player && hasStealth(G.player) ? '은신' : G.player && hasShield(G.player) ? '매직 실드 켜기/끄기' : G.player && hasTrap(G.player) ? '덫 설치(마우스 쪽)' : G.player && hasMolt(G.player) ? '탈피' : G.player && supportOf(G.player) && supportOf(G.player).type !== 'hold' ? supportOf(G.player).name : '막기(누르기)'} · Space: ${G.player ? dodgeStat(G.player, 'name') : '회피'} · Q/E: 스킬${G.player && activeItem(G.player) ? ' · T: ' + activeItem(G.player).name : ''}${G.player && hornItem(G.player) ? ' · F: 한파' : ''}${G.player && drumItem(G.player) ? ' · G: 폭풍' : ''} · Tab: 모드`
      : '오토 진행 중 · 이동·막기·회피를 누르는 동안은 직접 조작, 떼면 다시 오토 · Tab: 모드';
  },

  update() {
    const p = G.player;
    if (!p) return;
    const c = CLASSES[p.cls];
    $('p-name').textContent = `${c.name}  Lv.${p.lv}`;
    { const sh = Math.max(0, p.crystHp || 0), tot = Math.max(p.maxHp, p.hp + sh);   // 방어막(얼음 결정 임시 체력)은 HP 뒤에 회색으로
      $('p-hp').style.width = (p.hp / tot * 100) + '%';
      const se = $('p-shield'); se.style.left = (p.hp / tot * 100) + '%'; se.style.width = (sh / tot * 100) + '%'; }
    ArmsHUD.update(p);                                                     // 무구 쿨 (arms.js)
    $('p-hp-t').textContent = `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}` + (p.ashHp >= 1 ? `  🔥+${Math.round(p.ashHp)}` : '') + (p.crystHp > 0 ? `  💎${crystalCount(p)} (+${Math.ceil(p.crystHp)})` : '') + ((p.minions || []).length ? `  ☠${p.minions.filter(m => !m.dead).length}` : '') + (p.overT > 0 ? '  ⚡과부하' : overOn(p) && p.overWait > 0 ? `  ⚡${Math.ceil(p.overWait)}` : '') + (hasFx(p, 'conductor') ? `  ⚡도체 ${(p.condN || 0) % 3}/3` : '') + (hasFx(p, 'vHeart') ? (p.heartT > 0 ? `  🫀${Math.ceil(p.heartT)}초` : p.heartCd > 0 ? `  🫀${Math.ceil(p.heartCd)}` : '  🫀') : '');   // 늑대신의 심장: 발동 중 남은 시간 · 쿨
    { const on = vampOn(p) || hasFx(p, 'vHeart'); this.show('p-vamp-bar', on);   // 혈기 게이지 (HP 바 아래 얇은 붉은 줄, 가득이면 깜빡)
      if (on) { const mx = vampGaugeMax(p), k = mx > 0 ? (p.vampG || 0) / mx : 0; $('p-vamp').style.width = (k * 100) + '%'; $('p-vamp-bar').classList.toggle('full', k >= 0.99); } }
    { const rb = cultHudBar(p); this.show('p-rit-bar', !!rb);               // 사교 의식 게이지 · 변신 남은 시간
      if (rb) { $('p-rit').style.width = (rb.k * 100) + '%'; $('p-rit-t').textContent = rb.txt; $('p-rit-bar').classList.toggle('on', rb.on); } }
    this.show('p-mp-bar', !!p.maxMp);
    if (p.maxMp) {
      $('p-mp').style.width = (p.mp / p.maxMp * 100) + '%';
      $('p-mp-t').textContent = `MP ${Math.floor(p.mp)} / ${Math.round(p.maxMp)}`;
    }
    const need = expToNext(p.lv);
    $('p-exp').style.width = (p.exp / need * 100) + '%';
    $('p-exp-t').textContent = `EXP ${Math.floor(p.exp)} / ${Math.round(need)}`;
    $('p-stat').textContent = `공격 ${Math.round(p.atk)} · 방어 ${Math.round(p.def)} · 치명 ${Math.round(p.crit * 100)}%`;

    $('floor').textContent = G.rescue ? '봉인된 방' : `${G.floor}F / ${FLOORS.length}F`;
    const left = G.enemies.filter(e => !e.dead).length;
    $('enemies').textContent = G.rescue ? (G.rescue.phase === 'wait' ? '뱀 무희에게 다가가기' : '봉인 해제') : left ? `남은 적 ${left}` : '계단으로 이동!';

    const boss = G.enemies.find(e => e.data.boss && !e.dead);
    this.show('boss-bar', !!boss);
    if (!boss) BossFlame.step(false);
    if (boss) {
      const nb = G.enemies.filter(e => e.data.boss && !e.dead).length;
      const bz = !!boss.berserk, txt = boss.data.name + (nb > 1 ? ` 외 보스 ${nb - 1}` : ''), nm = $('boss-name');
      $('boss-bar').classList.toggle('berserk', bz);
      $('boss-bar').classList.toggle('crawler', !!boss.data.crawler);   // 땅을 기는 늑대: 위에서 내려오는 바 + 75·50·25% 눈금(저항 지점)          // 용사 광폭화: 보라색 불타는 막대 + 피가 떨어지는 이름
      BossFlame.step(bz);
      if (nm.dataset.t !== txt + bz) {
        nm.dataset.t = txt + bz;
        nm.innerHTML = '<span class="bn">' + txt + (bz ? [[12, 0], [31, 0.7], [52, 0.25], [71, 1.1], [88, 0.45]].map(([l, d]) => `<i class="drip" style="left:${l}%;animation-delay:${d}s"></i>`).join('') : '') + '</span>';
      }
      $('boss-hp').style.width = (boss.hp / boss.maxHp * 100) + '%';
    }

    const setIcon = (slot, sid) => {
      const el = $(slot), src = skillIconSrc(sid), im = el.querySelector('.sicon');
      if (im.dataset.sid !== sid) { im.dataset.sid = sid; if (src) im.src = src; el.classList.toggle('hasicon', !!src); }
    };
    setIcon('slot-skill', p.skills[0].id); setIcon('slot-skill2', p.skills[1].id);
    const cc = CLASSES[p.cls] || {};
    setIcon('slot-dodge', (p.loadout && p.loadout.dodge) || (cc.molt ? 'slide' : '')); setIcon('slot-block', (p.loadout && p.loadout.support) || (cc.molt ? 'molt' : ''));
    [['slot-skill', 0], ['slot-skill2', 1]].forEach(([id, i]) => {
      const st = p.skills[i], s = SKILLS[st.id];
      slotCd(id, st.cd, skillCdOf(p, i));
      $(id + '-name').textContent = s.name + (st.lv > 1 ? ` Lv${st.lv}` : '');
      $(id).classList.toggle('nomp', !!(s.mpCost && p.mp < s.mpCost));
    });
    slotCd('slot-dodge', p.dodgeCd, dodgeStat(p, 'cd'));
    $('slot-dodge').classList.toggle('unbind', !!p.tentBy && p.tentHoldUntil > G.time);   // 사슬꾼 묶임: 회피 누르면 풀림 (폰에서 반짝)
    const tele = dodgeStat(p, 'type') === 'teleport';
    const chMax = dodgeStat(p, 'charges') || 1;
    $('slot-dodge-name').textContent = dodgeStat(p, 'name') + (chMax > 1 ? ` ${p.dodgeCharges ?? chMax}/${chMax}` : '');
    if (chMax > 1 && (p.dodgeCharges ?? chMax) <= 0) slotCd('slot-dodge', p.dodgeRecharge, dodgeStat(p, 'cd'));
    $('slot-dodge').classList.toggle('nomp', tele && p.mp < (dodgeStat(p, 'mpCost') || 0));
    const stl = hasStealth(p), shd = hasShield(p), trp = hasTrap(p), sup = supportOf(p), mlt = hasMolt(p);
    $('slot-block-name').textContent = mlt ? '탈피' : stl ? '은신' : shd ? (p.shieldOn ? '실드 ON' : '실드 OFF')
      : trp ? `덫 ${G.traps.filter(t => t.owner === p).length}/${CLASSES[p.cls].trap.max}` : sup ? sup.name : '막기';
    $('slot-block').classList.toggle('active', p.blocking || p.stealthT > 0 || !!p.shieldOn || p.buffT > 0 || p.markT > 0 || p.mukT > 0);
    $('slot-dodge').classList.toggle('active', p.riposteT > 0);
    if (mlt) slotCd('slot-block', p.moltCd || 0, CLASSES[p.cls].molt.cd);
    else if (stl) slotCd('slot-block', p.stealthCd || 0, stealthStat(p, 'cd'));
    else if (trp) slotCd('slot-block', p.trapCd || 0, CLASSES[p.cls].trap.cd);
    else if (sup && sup.cd) slotCd('slot-block', p.supportCd || 0, sup.cd);
    else slotCd('slot-block', 0, 1);
    // 계열 표시: 검투사 콤보
    const gl = archCount(p, 'w_glad');
    $('p-stat').textContent = `공격 ${Math.round(p.atk)} · 방어 ${Math.round(p.def)} · 치명 ${Math.round(p.crit * 100)}%` + (gl ? ` · 연격 ${p.combo || 0}` : '');
    const act = activeItem(p);
    this.show('slot-active', !!act);
    if (act) {
      if ($('slot-active-icon').getAttribute('src') !== act.icon) { $('slot-active-icon').src = act.icon; $('slot-active').title = act.name + '\n' + act.udesc; }
      slotCd('slot-active', p.activeCd || 0, act.cd);
    }
    this.show('slot-drum', !!drumItem(p));
    if (drumItem(p)) { slotCd('slot-drum', p.drumCd || 0, VOLT.drumCd); $('slot-drum').classList.toggle('active', p.drumT > 0); }
    this.show('slot-horn', !!hornItem(p));
    if (hornItem(p)) slotCd('slot-horn', p.fhornCd || 0, FROST_HORN.cd);
    this.show('slot-potion', (p.maxPotions || 0) > 0);
    if (p.maxPotions) { $('slot-potion-n').textContent = `${p.potions}/${p.maxPotions}`; $('slot-potion').classList.toggle('empty', !(p.potions > 0)); }
    const accKey = (p.accs || []).join();
    if (accKey !== this.accKey) {
      this.accKey = accKey;
      const groups = [...new Set(accList(p).flatMap(id => ACC_BY_ID[id].bond ? ACC_BY_ID[id].lines : [groupOf(ACC_BY_ID[id])]))];
      const cpl = cultPathLine(p);
      $('p-acc').innerHTML = groups.map(g => {
        const E = comboDef(g), n = comboCount(p, g);
        return `<span style="color:${E.color}" title="${E.tiers.map(t => t.n + '개: ' + t.desc).join('\n')}">${E.icon}${E.name} ${n} ${'★'.repeat(comboTier(p, g))}</span>`;
      }).join(' ') + (cpl ? ` <span style="color:#ff8a8a">${cpl}</span>` : '') + `<div class="acc-list"><small>장신구 ${accList(p).length}/${slotsOf(p)}</small> ${accList(p).map(id => { const a = ACC_BY_ID[id];
        const col = a.bond ? (bondLinkOn(p, a) || a.cross ? '#ffd23f' : '#8a8a8a') : (RARITY[a.rarity] || RARITY.common).color;   // 결속: 연결 켜짐 금색 · 꺼짐 회색
        return `<span title="${a.desc || ''}${a.link ? '\n연결: ' + a.link : ''}${a.cost ? '\n대가: ' + a.cost : ''}" style="color:${col}">${a.bond ? '🪢' : ''}${a.name}${accLv(p, id) > 1 ? `<sup>${accLv(p, id)}</sup>` : ''}</span>`; }).join(' · ')}</div>` +
        (equipList(p).length ? `<div class="acc-list"><small>장비 ${equipList(p).length}/${META.EQUIP_SLOTS}</small> ${equipList(p).map(id => { const a = ACC_BY_ID[id];
        return `<span title="${a.udesc || ''}" style="color:${(RARITY[a.rarity] || RARITY.common).color}">${a.name}</span>`; }).join(' · ')}</div>` : '');
    }
    $('loot-auto').textContent = G.state === 'loot' && G.accAuto && !G.lootMode ? `자동 진행: ${Math.ceil(Math.max(0, G.lootT))}초 뒤 닫힘` : '';
    if (G.state === 'pick' && G.accAuto) $('pick-auto').textContent = `자동 선택: ${Math.ceil(Math.max(0, G.pickT))}초 뒤 (카드를 누르면 직접 선택)`;
    else $('pick-auto').textContent = '';
  },
};

function slotCd(id, cd, max) {
  const el = $(id);
  const k = Math.max(0, cd) / max;
  el.querySelector('.cd').style.height = (k * 100) + '%';
  el.querySelector('.cdt').textContent = cd > 0 ? String(Math.ceil(cd)) : '';
}

// 용사 광폭화 보스 막대: 막대 테두리를 따라 검보라 불길이 피어오름 (캔버스 입자)
const BossFlame = {
  cv: null, ctx: null, ps: [], last: 0, on: false,
  M: 34, W: 360, H: 14,                               // 막대 바깥 여백·막대 크기
  init() {
    const bar = document.querySelector('#boss-bar .bar.boss'); if (!bar) return false;
    const cv = document.createElement('canvas'); cv.id = 'boss-flame';
    cv.width = (this.W + this.M * 2) * 2; cv.height = (this.H + this.M * 2) * 2;
    bar.appendChild(cv); this.cv = cv; this.ctx = cv.getContext('2d'); this.ctx.scale(2, 2);
    return true;
  },
  spawn() {
    const { M, W, H } = this, r = Math.random();
    let x, y, vx = 0, vy;
    if (r < 0.72) { x = M + Math.random() * W; y = M + 1 + Math.random() * 2; vy = -(26 + Math.random() * 34); }         // 위 테두리
    else if (r < 0.92) { const left = Math.random() < 0.5; x = left ? M - 1 : M + W + 1; y = M + Math.random() * H; vx = (left ? -1 : 1) * (6 + Math.random() * 10); vy = -(14 + Math.random() * 18); } // 양 끝
    else { x = M + Math.random() * W; y = M + H; vy = -(4 + Math.random() * 6); vx = (Math.random() - 0.5) * 8; }    // 아래 테두리 (살짝)
    const dark = Math.random() < 0.45;
    this.ps.push({ x, y, vx, vy, t: 0, life: 0.5 + Math.random() * 0.6, s: (dark ? 7 : 5) + Math.random() * 5, dark, ph: Math.random() * 6.28, sp: Math.random() < 0.06 });
  },
  step(on) {
    if (!on) { if (this.on && this.cv) { this.ctx.clearRect(0, 0, 9999, 9999); this.cv.style.display = 'none'; this.ps.length = 0; } this.on = false; return; }
    if (!this.cv && !this.init()) return;
    const now = performance.now() / 1000, dt = Math.min(0.05, this.last ? now - this.last : 0.016); this.last = now;
    if (!this.on) { this.cv.style.display = ''; this.on = true; }
    const n = Math.round(dt * 340); for (let i = 0; i < n; i++) this.spawn();
    const { ctx, M, W, H } = this;
    ctx.clearRect(0, 0, W + M * 2, H + M * 2);
    const keep = [];
    for (const q of this.ps) {
      q.t += dt; if (q.t >= q.life) continue;
      q.ph += dt * 9;
      q.vx += Math.sin(q.ph + q.x * 0.08) * 40 * dt; q.vx *= 0.94; q.vy -= 10 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; keep.push(q);
    }
    this.ps = keep;
    // 1) 검은 불꽃 몸통 (어두운 덩어리)
    ctx.globalCompositeOperation = 'source-over';
    for (const q of this.ps) if (q.dark) {
      const k = q.t / q.life, r = q.s * (1 - k * 0.7), a = (1 - k) * 0.75;
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, `rgba(20,4,34,${a})`); g.addColorStop(0.6, `rgba(55,12,95,${a * 0.6})`); g.addColorStop(1, 'rgba(40,8,70,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y, r * 0.75, r * 1.25, 0, 0, 6.283); ctx.fill();
    }
    // 2) 보랏빛 불길·불티 (더하기 혼합)
    ctx.globalCompositeOperation = 'lighter';
    for (const q of this.ps) if (!q.dark) {
      const k = q.t / q.life;
      if (q.sp) { ctx.fillStyle = `rgba(230,190,255,${1 - k})`; ctx.fillRect(q.x, q.y, 1.4, 1.4); continue; }
      const r = q.s * (1 - k * 0.8), a = (1 - k) * (1 - k * 0.6) * 0.7;
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, `rgba(225,175,255,${a})`); g.addColorStop(0.45, `rgba(150,60,235,${a * 0.7})`); g.addColorStop(1, 'rgba(90,20,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, q.y, r * 0.7, r * 1.3, 0, 0, 6.283); ctx.fill();
    }
    // 3) 막대 테두리를 감싸는 은은한 빛 (일렁임)
    const fl = 0.55 + Math.sin(now * 11) * 0.1 + Math.sin(now * 17.3) * 0.08;
    ctx.shadowColor = '#a050ff'; ctx.shadowBlur = 10; ctx.strokeStyle = `rgba(170,90,255,${fl * 0.6})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(M - 1, M - 1, W + 2, H + 2, 5); ctx.stroke(); ctx.shadowBlur = 0;
    // 막대 안쪽은 불이 덮지 않게 대부분 지움 (HP가 보이게)
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.beginPath(); ctx.roundRect(M, M, W, H, 4); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  },
};
