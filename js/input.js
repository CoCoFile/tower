// ============================================================
// input.js — 마우스/키보드
//  좌클릭: 이동 / 적 클릭 시 공격 (누르고 있으면 계속 이동)
//  우클릭(누르고 있기): 막기
//  Space: 회피(마우스 방향으로 구르기)
//  Q 또는 1: 첫 번째 스킬 / E 또는 2: 두 번째 스킬
//  WASD: 화면 기준 상하좌우 이동 (누르는 동안, 클릭 이동/타겟 취소)
//  Tab: 모드 전환 (수동 → 오토·공격 → 오토·방어 → 오토·회피)
// ============================================================

const Input = {
  sx: 0, sy: 0, wx: 0, wy: 0,
  leftDown: false, rightDown: false, hoverEnemy: null,
  keys: {},

  // WASD → 월드 방향 (쿼터뷰라 화면 위 = 월드 (-1,-1))
  joy: null,   // 폰 조이스틱: { id, cx, cy, x, y } (x·y = 화면 기준 -1~1)
  moveDir() {
    const k = this.keys;
    let sx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);   // 화면 오른쪽 +
    let sy = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);   // 화면 아래 +
    if (this.joy && Math.hypot(this.joy.x, this.joy.y) > 0.22) { sx = this.joy.x; sy = this.joy.y; }
    if (!sx && !sy) return null;
    return norm(sx + sy, sy - sx);
  },

  init(canvas) {
    const toCanvas = (ev) => {
      if (FIT.rot) {   // 세로 폰: 화면을 90° 돌려 그렸으니 터치 좌표도 거꾸로 돌림
        const r = canvas.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = ev.clientX - cx, dy = ev.clientY - cy;
        this.sx = canvas.width / 2 + dy / FIT.k * (canvas.width / FIT.LW);
        this.sy = canvas.height / 2 - dx / FIT.k * (canvas.height / 640);
      } else {
        const r = canvas.getBoundingClientRect();
        this.sx = (ev.clientX - r.left) * (canvas.width / r.width);
        this.sy = (ev.clientY - r.top) * (canvas.height / r.height);
      }
      const w = ISO.toWorld(this.sx, this.sy);
      this.wx = w.x; this.wy = w.y;
    };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousemove', e => {
      toCanvas(e);
      if (this.leftDown && G.state === 'play' && !G.player.target) this.setMove();
    });
    canvas.addEventListener('mousedown', e => {
      toCanvas(e);
      if (e.button === 0) { this.leftDown = true; this.onLeftClick(); }
      if (e.button === 2) this.pressRight();
    });

    // ---- 터치 (휴대폰): 화면을 누르고 있으면 이동 / 적을 누르면 공격 ----
    const tPoint = (ev) => { const t = ev.changedTouches[0]; return { clientX: t.clientX, clientY: t.clientY }; };
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      toCanvas(tPoint(e)); this.leftDown = true; this.onLeftClick();
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      toCanvas(tPoint(e));
      if (this.leftDown && G.state === 'play' && !G.player.target) this.setMove();
    }, { passive: false });
    const tEnd = e => { e.preventDefault(); if (!e.touches.length) this.leftDown = false; };
    canvas.addEventListener('touchend', tEnd, { passive: false });
    canvas.addEventListener('touchcancel', tEnd, { passive: false });

    // ---- 조이스틱 (폰, 왼쪽 아래): 누른 채 끌면 그 방향으로 이동 (WASD와 같음) ----
    const joy = $('joy'), knob = $('joy-knob'), JR = 62;   // 손잡이가 움직이는 반경(논리 px)
    const joyMove = (t) => {
      let dx = (t.clientX - this.joy.cx) / FIT.k, dy = (t.clientY - this.joy.cy) / FIT.k;
      if (FIT.rot) { const ox = dx; dx = dy; dy = -ox; }        // 세로 폰: 화면을 돌려 그렸으니 방향도 되돌림
      const m = Math.hypot(dx, dy), c = m > JR ? JR / m : 1;
      dx *= c; dy *= c;
      this.joy.x = dx / JR; this.joy.y = dy / JR;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    joy.addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.changedTouches[0], r = joy.getBoundingClientRect();
      this.joy = { id: t.identifier, cx: r.left + r.width / 2, cy: r.top + r.height / 2, x: 0, y: 0 };
      joy.classList.add('on'); joyMove(t);
    }, { passive: false });
    joy.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (this.joy && t.identifier === this.joy.id) joyMove(t);
    }, { passive: false });
    const joyEnd = e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (this.joy && t.identifier === this.joy.id) { this.joy = null; knob.style.transform = ''; joy.classList.remove('on'); }
    };
    joy.addEventListener('touchend', joyEnd, { passive: false });
    joy.addEventListener('touchcancel', joyEnd, { passive: false });

    // 회피 칸 터치: 이동 중인 방향(없으면 공격 대상·바라보는 쪽)으로 회피
    const dodgeBtn = $('slot-dodge');
    const doDodgeTouch = e => {
      e.preventDefault();
      if (G.state !== 'play') return;
      G.manualT = 0.4;                                // 오토 중이어도 잠깐 직접 조작
      const p = G.player, md = this.moveDir();
      let dx, dy;
      if (md) { dx = md.x; dy = md.y; }
      else if (this.leftDown) { dx = this.wx - p.x; dy = this.wy - p.y; }
      else if (p.moveTarget) { dx = p.moveTarget.x - p.x; dy = p.moveTarget.y - p.y; }
      else if (p.target && !p.target.dead) { dx = p.x - p.target.x; dy = p.y - p.target.y; }   // 대상이 있으면 뒤로 빠짐
      else { dx = p.face < 0 ? -1 : 1; dy = p.face < 0 ? 1 : -1; }
      if (Math.hypot(dx, dy) < 0.01) { dx = 1; dy = 0; }
      doDodge(p, dx, dy);
    };
    dodgeBtn.addEventListener('touchstart', doDodgeTouch, { passive: false });
    dodgeBtn.addEventListener('click', e => { if (!IS_TOUCH) doDodgeTouch(e); });
    // 막기 칸: 누르고 있는 동안 막기 (우클릭과 같음)
    const blockBtn = $('slot-block');
    blockBtn.addEventListener('touchstart', e => { e.preventDefault(); this.pressRight(); }, { passive: false });
    const blockUp = e => { e.preventDefault(); this.rightDown = false; };
    blockBtn.addEventListener('touchend', blockUp, { passive: false });
    blockBtn.addEventListener('touchcancel', blockUp, { passive: false });
    // 스킬·T 칸은 터치 즉시 반응 (click 지연 없이)
    [['slot-skill', () => manualSkill(G.player, 0)], ['slot-skill2', () => manualSkill(G.player, 1)], ['slot-active', () => useActive(G.player)], ['slot-potion', () => usePotion(G.player)], ['slot-horn', () => useFrostHorn(G.player)], ['slot-drum', () => useDrum(G.player)]].forEach(([id, fn]) => {
      $(id).addEventListener('touchstart', e => { e.preventDefault(); if (G.state === 'play') fn(); }, { passive: false });
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.leftDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    window.addEventListener('blur', () => { this.leftDown = this.rightDown = false; this.keys = {}; });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (G.state === 'talk' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); Talk.next(); return; }
      if (G.state === 'talk' && e.code === 'Escape') { Talk.end(); return; }
      if (G.state === 'loot' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); HUD.closeLoot(); return; }
      if (G.state === 'pick' && e.code === 'KeyR' && !G.detailOpen) { HUD.rerollPick(); return; }   // 레벨업 창: R = 다시 뽑기
      { const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);   // 레벨업 창: 1~4 = 그 번호 카드 선택 (2026-12-10)
        if (m && G.state === 'pick' && !G.detailOpen && !G.swapNew && G.pickChoices && G.pickChoices[+m[1] - 1]) { e.preventDefault(); if (!HUD.guarded()) HUD.choosePick(G.pickChoices[+m[1] - 1]); return; } }
      if (e.code === 'KeyI') { if (G.equipOpen) Game.closeEquip(); else Game.openEquip(); return; }
      if (G.equipOpen && e.code === 'Escape') { Game.closeEquip(); return; }
      if (G.state !== 'play') return;
      const p = G.player;
      if (e.code === 'Tab') { e.preventDefault(); Game.cycleMode(); return; }
      if (e.code === 'Escape') { Game.askQuit(); return; }
      // 스킬·액티브는 오토 중에도 직접 쓸 수 있음
      if (e.code === 'KeyQ' || e.code === 'Digit1') { manualSkill(p, 0); return; }
      if (e.code === 'KeyE' || e.code === 'Digit2') { manualSkill(p, 1); return; }
      if (e.code === 'KeyT' || e.code === 'Digit3') { useActive(p); return; }
      if (e.code === 'KeyH' || e.code === 'Digit4') { usePotion(p); return; }   // 물약 H (R은 다시 뽑기)
      if (e.code === 'KeyF' || e.code === 'Digit5') { useFrostHorn(p); return; }   // 혹한의 뿔피리
      if (e.code === 'KeyG' || e.code === 'Digit6') { useDrum(p); return; }        // 뇌신의 북
      if (e.code === 'Space') {
        e.preventDefault(); G.manualT = 0.4;
        const md = this.moveDir();   // WASD 누르고 있으면 그 방향, 아니면 마우스 방향
        if (md) doDodge(p, md.x, md.y);
        else doDodge(p, this.wx - p.x, this.wy - p.y);
      }
    });
  },

  // 오토 중 직접 조작 중인지: 이동 입력·누르고 있는 클릭/터치·막기 (떼면 0.4초 뒤 다시 오토)
  manualHeld() { return !!(this.moveDir() || this.leftDown || this.rightDown); },

  // 우클릭 / 막기 칸 누름
  pressRight() {
    this.rightDown = true;
    if (G.state !== 'play') return;
    const p = G.player;
    if (hasStealth(p)) enterStealth(p);
    if (hasShield(p)) toggleShield(p);
    if (hasTrap(p)) placeTrap(p, this.wx, this.wy);
    if (hasMolt(p)) { const md = this.moveDir && this.moveDir(); useMolt(p, md ? md.x : 0, md ? md.y : 0); }   // 탈피: 움직이는 쪽(없으면 가까운 적 반대쪽)
    if (supportOf(p) && supportOf(p).type !== 'hold') useSupport(p);
  },

  onLeftClick() {
    if (G.state !== 'play') return;
    const p = G.player;
    const e = this.pickEnemy();
    if (e) { p.target = e; p.lock = e; p.moveTarget = null; p.pendingSkill = null; }   // 누른 적 = 고정 타겟 (평타·스킬이 먼저 노림)
    else { p.target = null; p.pendingSkill = null; this.setMove(); }
  },

  setMove() {
    const p = G.player;
    const m = 0.6;
    p.moveTarget = { x: clamp(this.wx, m, CFG.MAP_W - m), y: clamp(this.wy, m, CFG.MAP_H - m) };
  },

  // 화면상 캐릭터 몸통 영역으로 적 선택
  pickEnemy() {
    let best = null, bd = 1e9;
    for (const e of G.enemies) {
      if (e.dead || e.hidden) continue;
      const s = ISO.toScreen(e.x, e.y);
      const H = SPRITE_H[e.kind] || 56;
      const hw = 22 * e.data.size;
      if (this.sx > s.x - hw && this.sx < s.x + hw && this.sy > s.y - H && this.sy < s.y + 10) {
        const d = Math.abs(this.sy - (s.y - H / 2));
        if (d < bd) { bd = d; best = e; }
      }
    }
    return best;
  },

  update() {
    this.hoverEnemy = G.state === 'play' ? this.pickEnemy() : null;
  },
};
