// ============================================================
// main.js — 게임 흐름(타이틀 → 층 진행 → 보스 → 클리어) + 메인 루프
// ============================================================

const G = {
  state: 'title',   // title | play | transition | dead | victory
  floor: 1, mode: (() => { try { const m = localStorage.getItem('tower.mode'); return m && MODES.some(x => x.id === m) ? m : 'def'; } catch (e) { return 'def'; } })(), speed: 1, time: 0, manualT: 0,
  player: null, enemies: [], allies: [], drops: [], firePatches: [], decals: [], projectiles: [], effects: [], texts: [], traps: [], delayed: [], particles: [], hitstop: 0,
  stairs: null, snapshot: null,
  accAuto: (() => { try { return localStorage.getItem('tower.accAuto') === '1'; } catch (e) { return false; } })(),   // 장신구 자동 선택
};

const Game = {
  // 직업 고른 뒤: 소모품·축복이 열려 있으면 출발 준비 창, 아니면 바로 출발
  begin(cls, build) { if (Shop.needPrep()) PrepUI.open(cls, build); else { HUD.show('title', false); this.start(cls, build); } },
  // build: { q, e, dodge, support } — 시작 화면에서 고른 기술 (없으면 직업 기본값)
  start(cls, build) {
    G.player = createPlayer(cls, build);
    G.unlock = Story.snapshot();                     // 스토리 해금은 판을 시작할 때 기준 (새로 연 건 다음 판부터)
    Meta.applyTo(G.player);                          // 영구 강화 적용 (특성 포함)
    Shop.applyRun(G.player);                         // 소모품·축복·저주 상쇄 유지비 (출발 준비 창)
    Gear.depart(G.player);                           // 장착한 보스 장비 (횟수 1 소모)
    Mastery.depart(G.player);                        // 숙련 장신구 1개 들고 출발
    const sf = START_FLOORS.find(f => f.n === Meta.startPick()) || START_FLOORS[0];   // 출발 층 (강화)
    G.run = { kills: 0, bosses: 0, settled: false, startFloor: sf.n, t0: G.time || 0, win: [], winSum: 0, bestDps: 0, bestHit: 0, fast: 0, noHit: 0, floors: 0, maxed: {} };
    G.floor = sf.n;
    Codex.startRun(G.player);
    if (sf.lv > 1) Meta.boostTo(G.player, sf.lv);
    HUD.show('title', false);
    HUD.show('hud', true);
    HUD.refreshMode();
    this.setupFloor(sf.n);
  },

  setupFloor(n, quiet) {
    G.cine = null; G.cineK = 0; G.eclipse = null;
    const f = FLOORS[n - 1];
    G.floor = n;
    Codex.floor(n);
    G.enemies = []; G.hazards = []; G.allies = []; G.drops = []; G.firePatches = []; G.decals = []; G.projectiles = []; G.effects = []; G.texts = []; G.traps = []; G.delayed = []; G.particles = []; G.petals = []; G.wolfLava = []; G.wolfVig = null; G.corpses = []; G.clouds = []; G.player && (G.player.poisonT = 0, G.player.rootT = 0, G.player.bindBy = null, G.player.bindLockT = 0, G.player.tentBy = null, G.player.tentHoldUntil = 0, G.player.pullSafeUntil = 0); G.horrorBindAt = 0; G.horrorTok = []; G.horrorSlotAt = 0; G.horrorFrontA = null; G.horrorLastP = null; G.horrorRoleN = 0; G.armsFx = []; G.strikeFx = []; G.twinFx = []; G.tentFx = []; G.eyeFx = []; G.player && (G.player.redVisionUntil = 0); G.bindBusy = null; G.bindNextAt = 0; G.bpMarks = []; G.bpPools = []; G.bpFx = []; G.bpDim = 0; G.sj = null; G.sjFx = []; G.stFx = []; G.statueWeakShown = false; G.tgFx = []; G.tgWeakShown = false; G.altar = null; G.player && (G.player.clBrand = null, G.player.crBleed = null, G.player.crTalis = []); G.hitFrom = null; G.player && (G.player.bpSlow = false); G.mf = null; G.player && (G.player.arSlow && (G.player.slowT = 0), G.player.arSlow = false);
    G.stairs = null; G.shopDone = false; G.rescue = null; G.sheds = []; G.inkPuffs = [];
    const p = G.player;
    p.lastUsed = false; Ach.watch();
    G.map = genFloorMap(n);                            // 층마다 다른 배치 + 장애물
    const sp = G.map.spawn || { x: CFG.MAP_W - 2, y: CFG.MAP_H - 2 };
    Object.assign(p, {
      x: sp.x, y: sp.y, target: null, lock: null, moveTarget: null, pendingSkill: null,
      atkCd: 0, dodgeCd: 0, trapCd: 0, dodgeCharges: undefined, dodgeRecharge: 0, dodgeT: 0, castT: 0, stunT: 0, invulnT: 1.0, blocking: false, dead: false,
    });
    for (const st of p.skills) st.cd = 0;
    Object.assign(p, { decoyT: 0, decoy: null, petalT: 0, mukT: 0, supportCd: 0, buffT: 0, markT: 0, combo: 0, comboT: 0, dashGuardT: 0, riposteT: 0, fangT: 0, robeT: 0, robeCd: 0, hornUsed: false, hornT: 0, skullT: 0, skullStacks: 0, prisonT: 0 });
    cultFloorReset(p);                                 // 사교: 변신 풀고 엉긴 짐승 흩어짐 (고치·부화체 정리)
    minionsToFloor(p);                                 // 서리 군주: 망자는 다음 층에도 따라옴 (HP 30% 회복)
    G.snapshot = snapshotPlayer(p);

    // 적은 맵 위쪽(먼 쪽)에 배치, 보스는 중앙 뒤
    for (const [type, cnt] of f.spawns) {
      for (let i = 0; i < cnt; i++) {
        const e = createEnemy(type, n);
        if (f.party && e.data.boss && !e.data.hero) {   // 40층 용사 파티: 앞 보스들을 약하게, 소환 없음
          e.party = true; e.maxHp = Math.round(e.maxHp * f.party.hp); e.hp = e.maxHp; e.atk *= f.party.atk;
          e.summoned = (e.data.summon || []).map(() => true);
        }
        if (e.data.kingAI) {                               // 고블린 킹: 알현실 왼쪽 뒤 벽 가운데 왕좌 (그림처럼 오른쪽 아래를 봄). 왕좌 자리는 부딪힘
          const T = G.map.throne || { x: 2.3, y: CFG.MAP_H / 2 };
          e.x = T.x; e.y = T.y;
          G.map.obstacles.push({ obst: true, throne: true, x: e.x, y: e.y, r: 0.75, type: 'throne' });
          G.enemies.push(e); continue;
        }
        if (e.data.boss) {                                 // 보스: 공터 가운데, 여러 마리면 둘레로 벌려 세움
          const c = G.map.clearing || { x: 4, y: 4 }, k = G.enemies.filter(o => o.data.boss).length;
          e.x = c.x + (k ? Math.cos(k * 2.1) * 2.6 : 0); e.y = c.y + (k ? Math.sin(k * 2.1) * 2.6 : 0);
        }
        else if (G.map.throne) { e.x = rand(4.5, 9.5); e.y = rand(3.5, CFG.MAP_H - 3.5); }   // 알현실: 홀 가운데
        else { e.x = rand(2, 8); e.y = rand(2, 8); }
        for (let k = 0; k < 3; k++) resolveObstacles(e, 0.35);
        clampToMap(e);
        G.enemies.push(e);
      }
    }
    if (G.map.layout === 'moonaltar') MoonAltar.setup();   // 60층 달의 제단
    cocoonPlace(p);                                    // 살점 고치: 플레이어에서 4칸 이상, 서로 3칸 이상 떨어진 자리
    Render.floorCache = null;
    if (G.run) { G.run.floorT0 = G.time; G.run.floorHurt = false; }
    G.state = 'play';
    BGM.play(n === 40 && !G.rescue ? 'hero' : n === 60 ? 'moonlead' : n === 45 || n === 50 || n === 55 ? 'wolfboss' : f.boss ? 'boss' : FLOOR_THEME(n));   // 45층 신전 광전사전: 음산한 보스 곡   // 40층 용사전 전용 곡 (광폭화 rage · 2페이즈 eclipse는 hero.js)
    HUD.banner(`${n}F`, f.boss ? `보스 — ${f.spawns.filter(s => ENEMIES[s[0]].boss).map(s => ENEMIES[s[0]].name + (s[1] > 1 ? ' ×' + s[1] : '')).join(' + ')}` : G.map.name);
    if (f.boss && !quiet) Talk.maybe(n);                         // 보스 층 처음이면 대사
  },

  onFloorCleared() {
    if (G.rescue) { Rescue.onCleared(); return; }
    if (G.altar && (G.altar.rescuing || G.altar.phase === 'suicide')) return;   // 60층: 구출 연출 중엔 계단 없음 (끝에 바로 승리)      // 봉인된 방: 계단 없음
    if (shamanStory()) return;                       // 샤먼 첫 처치: 그 판은 여기서 끝
    const r = G.run;
    if (r && r.floorT0 != null) {                     // 정산 보너스: 빠른 클리어·무피격 층
      const f = FLOORS[G.floor - 1], par = f && f.boss ? META.BONUS.parBoss : META.BONUS.par;
      if (G.time - r.floorT0 <= par) r.fast++;
      if (!r.floorHurt) r.noHit++;
      r.floorT0 = null;
    }
    G.stairs = G.map && G.map.stairs ? { x: G.map.stairs.x, y: G.map.stairs.y } : { x: 1.5, y: 1.5 };
    SFX.play('clear');
    HUD.banner('CLEAR!', G.floor === 40 && Rescue.avail() ? '봉인된 방이 열렸다' : G.floor >= FLOORS.length ? '탈출구가 열렸다' : '계단이 나타났다');
  },

  victory(title) {
    G.state = 'victory'; SFX.play('victory'); BGM.stop(); Codex.clear();
    $('victory-title').textContent = title || `탑 ${FLOORS.length}층 돌파!`;
    $('victory-info').innerHTML = `${CLASSES[G.player.cls].name} Lv.${G.player.lv} · ${FLOORS.length}층 돌파` + Meta.settleHtml(Meta.settle(true));
    HUD.show('victory', true);
  },

  nextFloor() {
    if (G.floor === 40 && Rescue.avail()) { Rescue.enter(); return; }   // 40층 첫 돌파: 봉인된 방(뱀의 영웅) → 구하면 41층으로 (2026-12-16)
    if (G.floor >= FLOORS.length) { this.victory(); return; }
    const cf = FLOORS[G.floor - 1];
    if (cf && cf.boss && !G.shopDone && Story.on('shop') && Shop.avail(false).length) { ShopUI.open(); return; }   // 보스 잡고 다음 구역: 보급 상점
    G.state = 'transition'; SFX.play('stairs');
    const p = G.player;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (p.floorHeal || CFG.FLOOR_HEAL));
    if (p.maxMp) p.mp = Math.min(p.maxMp, p.mp + p.maxMp * CFG.FLOOR_HEAL);
    $('fade').classList.add('on');
    setTimeout(() => {
      this.setupFloor(G.floor + 1);
      $('fade').classList.remove('on');
    }, 450);
  },

  onPlayerDead(story) {
    G.state = 'dead';
    $('btn-retry').classList.toggle('hidden', !META.RETRY);
    $('dead-title').textContent = story ? story.title : '쓰러졌습니다';
    $('dead-info').innerHTML = META.RETRY ? '' : (story ? story.info : `${CLASSES[G.player.cls].name} Lv.${G.player.lv} · ${G.floor}층에서 쓰러짐`) + Meta.settleHtml(Meta.settle(false));
    setTimeout(() => HUD.show('dead', true), story ? 0 : 600);
  },

  retryFloor() {
    const p = G.player, s = G.snapshot;
    Object.assign(p, s, { skills: s.skills.map(k => Object.assign({}, k)), loadout: s.loadout ? Object.assign({}, s.loadout) : null, accs: s.accs.slice() });
    p.pendingPicks = 0;
    p.hp = p.maxHp; if (p.maxMp) p.mp = p.maxMp; p.shieldOn = false;
    HUD.show('dead', false);
    this.setupFloor(G.floor);
  },

  toTitle() {
    HUD.show('dead', false); HUD.show('victory', false); HUD.show('hud', false); HUD.show('pick', false); HUD.show('quit', false); HUD.show('loot', false); HUD.show('meta', false); HUD.show('equip', false); HUD.show('prep', false); HUD.show('shop', false); G.equipOpen = false;
    HUD.refreshTitleGold && HUD.refreshTitleGold();
    HUD.show('title', true);
    G.state = 'title';
    const nu = Story.fresh();                        // 새로 열린 것 알림
    $('title-note').innerHTML = nu.map(u => `<div>${unlIcon(u)} <b>${u.name} 해금</b> — ${u.text}</div>`).join('');
    $('title-note').classList.toggle('hidden', !nu.length);
    BGM.play('title');
  },

  setMode(m) {
    if (!MODES.some(x => x.id === m)) m = 'def';
    G.mode = m;
    try { localStorage.setItem('tower.mode', m); } catch (e) {}
    const p = G.player;
    if (p) { p.moveTarget = null; p.pendingSkill = null; p.blocking = false; }
    HUD.refreshMode();
  },
  cycleMode() {
    const i = MODES.findIndex(m => m.id === G.mode);
    this.setMode(MODES[(i + 1) % MODES.length].id);
  },
  // 장비·능력치 창: 게임 멈춤
  openEquip() {
    if (!G.player || !['play', 'pick'].includes(G.state)) return;
    G.prevState = G.state; G.state = 'paused'; G.equipOpen = true;
    EquipUI.render(G.player);
    HUD.show('equip', true);
  },
  // 오토 장신구 설정 창 (노릴 세트 최대 3개 + 우선순위)
  openAutoSet() {
    if (G.state === 'play' || G.state === 'pick') { G.prevState = G.state; G.state = 'paused'; G.autoSetOpen = 'game'; }
    else G.autoSetOpen = 'title';
    AutoSetUI.render(); HUD.show('autoset', true);
  },
  closeAutoSet() {
    if (!G.autoSetOpen) return;
    const from = G.autoSetOpen; G.autoSetOpen = null; HUD.show('autoset', false);
    if (from === 'game' && G.state === 'paused') G.state = G.prevState || 'play';
    if (G.state === 'pick') G.pickT = Math.max(G.pickT, 1.2);
  },
  closeEquip() {
    if (!G.equipOpen) return;
    G.equipOpen = false; HUD.show('equip', false);
    if (G.state === 'paused') G.state = G.prevState || 'play';
  },
  // 등반 중단: 게임을 멈추고 확인 창
  askQuit() {
    if (!G.player || G.state === 'title' || G.state === 'paused') return;
    G.prevState = G.state === 'pick' ? 'pick' : 'play';
    G.state = 'paused';
    const p = G.player;
    $('quit-info').textContent = `${CLASSES[p.cls].name} Lv.${p.lv} · ${G.floor}층 · 중단 시 현재 기록으로 골드 정산`;
    HUD.show('quit', true);
  },
  // 장신구 선택 자동/수동 (조작 모드와 별개, 브라우저에 기억)
  setAccAuto(on) {
    G.accAuto = !!on;
    try { localStorage.setItem('tower.accAuto', on ? '1' : '0'); } catch (e) {}
    $('acc-auto-btn').textContent = '장신구: ' + (on ? '자동' : '수동');
    $('acc-auto-btn').classList.toggle('on', !!on);
    $('pick-auto-chk').checked = !!on;
    if (on && G.state === 'pick') G.pickT = Math.min(G.pickT, 1.2);
  },
  toggleSpeed() {
    G.speed = G.speed === 1 ? 2 : 1;
    $('speed-btn').textContent = `x${G.speed}`;
  },

  update(dt) {
    // 히트스톱: 타격 순간 세계가 잠깐 멈춤 (흔들림·입자만 진행)
    if (G.hitstop > 0) { G.hitstop -= dt; if (G.shake > 0) G.shake -= dt; return; }
    // 레벨업 장신구 선택 중: 게임 정지 (오토 모드면 몇 초 뒤 자동 선택)
    if (G.state === 'talk') { Talk.update(dt); return; }    // 보스 첫 만남 대사: 게임 정지
    if (G.state === 'loot') {                         // 보스 장신구 카드: 확인 누를 때까지 정지 (자동이면 2.5초 뒤 닫힘)
      if (G.accAuto) { G.lootT -= dt; if (G.lootT <= 0) HUD.closeLoot(); }
      return;
    }
    if (G.state === 'pick') {
      if (G.accAuto && !G.detailOpen) { G.pickT -= dt; if (G.pickT <= 0) { if (G.swapNew) HUD.doSwap(autoSwapOut(G.player, G.swapNew)); else { const c = autoPickAcc(G.player, G.pickChoices); if (c === 'reroll') { HUD.rerollPick(); G.pickT = 0.8; } else if (c === 'skip') HUD.skipPick(); else HUD.choosePick(c); } } }
      return;
    }
    G.time += dt;
    Input.update();
    if (G.state === 'play') {
      const p = G.player;
      if (G.cine) { p.moveTarget = null; p.moving = false; p.invulnT = Math.max(p.invulnT || 0, 0.1); p.blocking = false; }   // 용사 광폭화 연출: 조작·공격 불가
      else if (!playerCommon(p, dt)) {
        // 오토여도 조이스틱·WASD·클릭/터치·막기·회피를 누르는 동안은 직접 조작, 떼면 0.4초 뒤 다시 오토
        if (G.mode !== 'manual' && Input.manualHeld()) G.manualT = 0.4;
        if (G.manualT > 0) G.manualT -= dt;
        if (G.mode === 'manual' || G.manualT > 0) manualControl(p, dt);
        else { if (p.moveTarget && G.mode !== 'manual') p.moveTarget = null; autoControl(p, dt); }
      }
      for (const e of G.enemies) updateEnemy(e, dt);
      updateTangledWorld(dt);
      MoonAltar.update(dt); updateCrawlerWorld(dt);   // 60층 달의 제단                          // 엉겨 붙은 짐승: 떨어져 나간 늑대 재흡수
      updateProjectiles(dt);
      updatePoison(dt);
      updateCaveFall(dt);                              // 동굴: 떨어지는 종유석
      updateMoonFloor(dt);                             // 41~59층 신전: 보름달 게이지·달빛 기둥 (moonfloor.js)
      updateThroneTreasure(dt);
      Rescue.update(dt);                               // 봉인된 방: 마법진 연출                        // 알현실: 보물 더미 금화 폭탄
      updateArena(dt);                                 // 보스 전장 기믹 (5·10·15·25·30·35층)
      updateHeroFx(dt);                                // 40층 용사: 검은 불길·검은 화상
      updateWolfLava(dt);
      updateBloodpWorld(dt);                           // 50층 피의 대사제: 원 예고 → 가시·핏방울, 피 웅덩이, 피의 비                              // 45층 늑대인간 광전사: 용암 균열
      updateTraps(dt);
      resolveObstacles(p); for (const e of G.enemies) if (!e.dead && !e.data.totem && !e.data.fixed) resolveObstacles(e); for (const a of G.allies) if (a.ally) resolveObstacles(a);
      updateAccessory(p, dt);
      updateTalent(p, dt);
      updateAllies(dt);
      updateDrops(dt);
      // 지연 실행 (연속 베기·반격 등)
      for (const d of G.delayed) d.t -= dt;
      const due = G.delayed.filter(d => d.t <= 0); G.delayed = G.delayed.filter(d => d.t > 0);
      for (const d of due) d.fn();

      const alive = G.enemies.some(e => !e.dead);
      if (!alive && !G.stairs) this.onFloorCleared();
      if (G.state !== 'play') return;                  // 이번 프레임에 카드(보스템·레벨업)가 열렸으면 계단 처리 안 함
      if (G.stairs && dist(p, G.stairs) < 0.7 && !G.drops.length) { if (G.rescue) Rescue.reach(); else this.nextFloor(); }   // 보스 드랍을 먹기 전엔 안 넘어감
      else if (p.pendingPicks > 0 && !p.dead && G.state === 'play') HUD.openPick(p);
    }
    updateFx(dt);
    updateParticles(dt);
    for (const d of G.decals) d.t -= dt; G.decals = G.decals.filter(d => d.t > 0);
    if (G.player) updateMotion(G.player, dt);
    for (const e of G.enemies) if (e.motion) updateMotion(e, dt);
    if (G.shake > 0) G.shake -= dt;
  },
};

// ---------------- 부팅 ----------------
// 화면 맞추기: 큰 화면은 예전처럼 캔버스만 키우고, 1000×640보다 작은 화면(휴대폰)은
// 캔버스 + HUD 전체를 한 덩어리로 축소 → UI 배치가 PC와 똑같이 유지됨
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
// 전체화면 (안드로이드 크롬 등). 아이폰 사파리는 지원 안 함 → 홈 화면에 추가하면 주소창 없이 열림
const FS_OK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const isStandalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
function enterFullscreen() {
  if (!FS_OK || isFullscreen() || isStandalone()) return;
  const el = document.documentElement;
  const req = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen();
  Promise.resolve(req).then(() => {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  }).catch(() => {});
}
function toggleFullscreen() {
  if (isFullscreen()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else enterFullscreen();
}

const FIT = { k: 1, rot: false, LW: 1000 };   // LW = 논리 화면 너비 (폰 가로가 길면 1000보다 넓혀 양옆 검은 띠를 없앰)
function setLogicalWidth(LW) {
  FIT.LW = LW;
  $('game').width = LW;
  ISO.ox = LW / 2;
  if (typeof Render !== 'undefined') { Render.W = LW; Render.floorCache = null; Render.darkCv = null; }
}
// 폰 안전 영역(노치·다이내믹 아일랜드·상태 표시줄·홈 막대) — CSS env() 값을 재서 씀
function safeInsets() {
  let el = document.getElementById('safe-probe');
  if (!el) {
    el = document.createElement('div'); el.id = 'safe-probe';
    el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(el);
  }
  const cs = getComputedStyle(el), f = k => parseFloat(cs[k]) || 0;
  return { t: f('paddingTop'), r: f('paddingRight'), b: f('paddingBottom'), l: f('paddingLeft') };
}
function fitScreen() {
  const sv = window.innerWidth, sh = window.innerHeight, wrap = $('wrap');
  const S = IS_TOUCH ? safeInsets() : { t: 0, r: 0, b: 0, l: 0 };
  const vw = sv - S.l - S.r, vh = sh - S.t - S.b;          // 안전 영역 크기
  const dx = (S.l - S.r) / 2, dy = (S.t - S.b) / 2;          // 안전 영역 가운데로 옮김
  FIT.vw = vw; FIT.vh = vh;
  // 터치 기기를 세로로 들고 있으면 화면을 90° 돌려서 보여 줌 → 폰만 옆으로 눕히면 됨 (자동 회전 꺼져 있어도 OK)
  const rot = IS_TOUCH && vh > vw;
  const W = rot ? vh : vw, H = rot ? vw : vh;
  const LW = IS_TOUCH ? Math.max(1000, Math.min(1500, Math.round(640 * W / H))) : 1000;
  if (LW !== FIT.LW) setLogicalWidth(LW);
  const k = Math.min(W / LW, H / 640);
  FIT.k = k; FIT.rot = rot;
  if (k >= 1 && !rot) {
    wrap.style.width = LW * k + 'px'; wrap.style.height = 640 * k + 'px';
    wrap.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%)`;
  } else {
    wrap.style.width = LW + 'px'; wrap.style.height = '640px';
    wrap.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%)${rot ? ' rotate(90deg)' : ''} scale(${k})`;
  }
  if (typeof fitOverlays === 'function') fitOverlays();
}

// 주소창에 ?v=버전 이 보이지 않게 바로 지움 (캐시를 건너뛰는 용도로만 쓰고 숨김)
if (/[?&]v=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);

// 새 버전 확인: 서버의 version.txt 가 이 페이지 버전과 다르면 새 주소로 다시 열어 캐시를 건너뜀
function checkUpdate() {
  if (!location.protocol.startsWith('http') || !window.BUILD_VER) return Promise.resolve(false);
  return fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(v => {
    v = (v || '').trim();
    if (!v || v === window.BUILD_VER) return false;
    const key = 'tower.reloadedFor';
    if (sessionStorage.getItem(key) === v) return false;   // 무한 새로고침 방지
    sessionStorage.setItem(key, v);
    location.replace(location.pathname + '?v=' + v);
    return true;                                              // 새로 여는 중 → 화면 안 보여 줌
  }).catch(() => false);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && (!G.player || G.state === 'title')) checkUpdate(); });

// 폰: 선택창(레벨업·기술 선택·드랍 카드 등)은 맵 크기에 맞출 필요 없이 화면 전체를 쓰고 글자를 크게
// overlay 를 화면 전체로 넓히고, 내용이 화면에 꽉 차도록 zoom (최대 PC와 같은 실제 크기 ×1.1)
function fitOverlay(el) {
  if (!IS_TOUCH || FIT.k >= 1) { el.style.zoom = ''; el.style.left = el.style.top = el.style.width = el.style.height = ''; return; }
  if (el.classList.contains('hidden')) return;
  const rot = FIT.rot, sw = FIT.vw || window.innerWidth, sh = FIT.vh || window.innerHeight, vw = rot ? sh : sw, vh = rot ? sw : sh;   // 안전 영역 기준
  const Lw = vw / FIT.k, Lh = vh / FIT.k;              // 화면 전체 = 논리 좌표 크기
  // 자연 크기 재기 (zoom 1, 화면 전체 넓이)
  el.style.zoom = 1; el.style.left = (FIT.LW - Lw) / 2 + 'px'; el.style.top = (640 - Lh) / 2 + 'px';
  el.style.width = Lw + 'px'; el.style.height = Lh + 'px';
  // 실제로 차지하는 영역(여백 포함)을 화면 좌표로 재서 합침 — 절대 위치 요소(#acct 등)는 빼고
  let top = 1e9, bot = -1e9, w = 0;
  const eb = el.getBoundingClientRect(), ek = (FIT.rot ? eb.height : eb.width) / el.offsetWidth || 1;   // 화면 배율(회전·축소) 보정
  for (const c of el.children) {
    const cs = getComputedStyle(c);
    if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;
    const r = c.getBoundingClientRect(), mt = parseFloat(cs.marginTop) || 0, mb = parseFloat(cs.marginBottom) || 0;
    const t = FIT.rot ? r.left : r.top, b = FIT.rot ? r.right : r.bottom;
    top = Math.min(top, t / ek - mt); bot = Math.max(bot, b / ek + mb);
    w = Math.max(w, c.offsetWidth);
  }
  const h = bot - top + 16;
  if (!w || !(h > 16)) return;
  const z = Math.max(0.6, Math.min(Lw * 0.96 / w, Lh * 0.95 / h, 1.1 / FIT.k));   // 내용이 화면보다 크면 줄여서라도 다 보이게
  el.style.zoom = z;
  el.style.left = (FIT.LW - Lw) / 2 / z + 'px'; el.style.top = (640 - Lh) / 2 / z + 'px';
  el.style.width = Lw / z + 'px'; el.style.height = Lh / z + 'px';
}
function fitOverlays() { document.querySelectorAll('.overlay').forEach(fitOverlay); }
// 글꼴·그림이 늦게 들어오면 글줄·크기가 바뀌므로 다시 맞춤 (첫 실행 때 가끔 창이 화면 밖으로 넘치던 문제)
let _refitT = 0;
function refitSoon() { clearTimeout(_refitT); _refitT = setTimeout(() => document.querySelectorAll('.overlay:not(.hidden)').forEach(fitOverlay), 60); }
document.addEventListener('load', e => { if (e.target && e.target.tagName === 'IMG' && e.target.closest && e.target.closest('.overlay')) refitSoon(); }, true);
window.addEventListener('load', refitSoon);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(refitSoon);

function refreshSoundBtns() {
  $('bgm-btn').classList.toggle('off', !BGM.on); $('sfx-btn').classList.toggle('off', !SFX.on);
  $('sfx-btn').innerHTML = (SFX.on ? '🔊' : '🔇') + '<span class="lb"> 효과음</span>';
}

window.addEventListener('load', () => {
  // 첫 화면: 새 버전 확인·글꼴·크기 맞춤이 끝날 때까지 가려 뒀다가 한 번에 보여 줌 (폰에서 창이 몇 번 바뀌어 보이던 문제)
  const wait = ms => new Promise(r => setTimeout(r, ms));
  Promise.race([Promise.all([checkUpdate(), document.fonts && document.fonts.ready ? document.fonts.ready : null]), wait(1500).then(() => [false])])
    .then(([reloading]) => {
      if (reloading) return;
      // 크기가 더 안 바뀔 때까지(최대 0.9초) 맞춰 본 뒤 보여 줌
      let last = '', same = 0, n = 0;
      const settle = () => {
        fitOverlays();
        const z = [...document.querySelectorAll('.overlay:not(.hidden)')].map(e => e.style.zoom).join();
        same = z === last ? same + 1 : 0; last = z;
        if (same >= 2 || ++n > 9) reveal();
        else setTimeout(settle, 100);
      };
      // 그림(시트·장신구·기술 아이콘)이 전부 받아질 때까지 대기 화면 유지 (2026-12-20 사용자: 그림 다 떠야 로딩 된 걸로). 막대 = 받은 비율
      //  그동안도 계속 크기 맞춤. 다 받으면 0.4초 뒤 닫음. 안전장치: 90초가 지나면 그냥 닫음
      const reveal = () => {
        const bar = document.querySelector('#boot .bb i'), sub = document.querySelector('#boot .bs'), t0 = performance.now();
        if (bar) bar.style.transition = 'width 0.25s linear';
        const keep = setInterval(() => {
          fitOverlays();
          const k = BOOT.total ? BOOT.done / BOOT.total : 0;
          if (bar) bar.style.width = Math.round(k * 100) + '%';
          if (sub) sub.textContent = BOOT.total ? `불러오는 중 ${BOOT.done} / ${BOOT.total}` : '불러오는 중';
          if ((BOOT.total && BOOT.done >= BOOT.total) || performance.now() - t0 > 90000) {
            clearInterval(keep);
            setTimeout(() => {
              fitOverlays();
              document.body.classList.remove('booting');
              const bt = $('boot'); if (bt) { bt.classList.add('done'); setTimeout(() => bt.remove(), 500); }
            }, 400);
          }
        }, 200);
      };
      settle();
    });
  BGM.want = 'title';
  Detail.set(Detail.on);
  $('codex-btn').onclick = () => { SFX.play('click'); CodexUI.open(); };
  $('meta-btn').onclick = () => { SFX.play('click'); MetaUI.open('title'); };
  HUD.refreshTitleGold();
  Cloud.init();
  // 장신구·장비·기술 아이콘 미리 받아 두기 (레벨업 카드가 뜰 때 그림이 늦게 나오지 않게)
  window.ICON_CACHE = [...new Set(Object.values(ACC_BY_ID).map(a => a.icon).filter(Boolean).concat(Object.keys(SKILL_ICON).map(skillIconSrc)))]
    .map(src => { const im = new Image(); im.decoding = 'async'; BOOT.add(1); im.onload = im.onerror = () => BOOT.tick(); im.src = vurl(src); return im; });   // 받기 끝나면 로딩 막대에 셈
  $('codex-close').onclick = () => { SFX.play('click'); CodexUI.close(); };
  refreshSoundBtns();
  $('bgm-btn').onclick = () => { BGM.setOn(!BGM.on); refreshSoundBtns(); };
  $('sfx-btn').onclick = () => { SFX.setOn(!SFX.on); refreshSoundBtns(); SFX.play('click'); };
  window.addEventListener('keydown', e => { if (e.code === 'KeyM') { BGM.setOn(!BGM.on); refreshSoundBtns(); } });
  document.body.classList.toggle('touch', IS_TOUCH);
  if (IS_TOUCH) {   // 터치 기기: 칸 위 키 이름을 터치 안내로
    const lab = { 'slot-skill': '탭', 'slot-skill2': '탭', 'slot-dodge': '탭', 'slot-block': '꾹 누르기', 'slot-active': '탭', 'slot-potion': '탭' };
    for (const id in lab) $(id).querySelector('.key').textContent = lab[id];
  }
  fitScreen();
  window.addEventListener('resize', fitScreen);
  document.addEventListener('fullscreenchange', () => { setTimeout(fitScreen, 100); const f = isFullscreen(); $('fs-btn').innerHTML = f ? '✕<span class="lb"> 전체화면 끄기</span>' : '⛶<span class="lb"> 전체화면</span>'; $('fs-btn').classList.toggle('on', f); });
  document.addEventListener('webkitfullscreenchange', () => { setTimeout(fitScreen, 100); const f = isFullscreen(); $('fs-btn').innerHTML = f ? '✕<span class="lb"> 전체화면 끄기</span>' : '⛶<span class="lb"> 전체화면</span>'; $('fs-btn').classList.toggle('on', f); });
  if (IS_TOUCH && FS_OK && !isStandalone()) {
    $('fs-btn').classList.remove('hidden');
    $('fs-btn').onclick = toggleFullscreen;
    // 화면 처음 터치할 때 자동으로 전체화면 (브라우저가 터치 같은 사용자 동작 때만 허용)
    const first = () => { enterFullscreen(); window.removeEventListener('touchend', first, true); };
    window.addEventListener('touchend', first, true);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('orientationchange', () => setTimeout(fitScreen, 200));
  const canvas = $('game');
  Render.init(canvas);
  Input.init(canvas);
  HUD.init();
  HUD.refreshMode();
  loadSprites(() => { Render.floorCache = null; });

  let last = performance.now();
  function loop(now) {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (G.player && G.state !== 'title') {
      const steps = G.speed;
      for (let i = 0; i < steps; i++) Game.update(dt);
      Render.frame();
      HUD.update();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
