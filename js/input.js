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
  moveDir() {
    const k = this.keys;
    let sx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);   // 화면 오른쪽 +
    let sy = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);   // 화면 아래 +
    if (!sx && !sy) return null;
    return norm(sx + sy, sy - sx);
  },

  init(canvas) {
    const toCanvas = (ev) => {
      if (FIT.rot) {   // 세로 폰: 화면을 90° 돌려 그렸으니 터치 좌표도 거꾸로 돌림
        const r = canvas.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = ev.clientX - cx, dy = ev.clientY - cy;
        this.sx = canvas.width / 2 + dy / FIT.k * (canvas.width / 1000);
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
      if (this.leftDown && G.state === 'play' && G.mode === 'manual' && !G.player.target) this.setMove();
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
      if (e.touches.length > 1) return;
      toCanvas(tPoint(e)); this.leftDown = true; this.onLeftClick();
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      toCanvas(tPoint(e));
      if (this.leftDown && G.state === 'play' && G.mode === 'manual' && !G.player.target) this.setMove();
    }, { passive: false });
    const tEnd = e => { e.preventDefault(); if (!e.touches.length) this.leftDown = false; };
    canvas.addEventListener('touchend', tEnd, { passive: false });
    canvas.addEventListener('touchcancel', tEnd, { passive: false });

    // 회피 칸 터치: 이동 중인 방향(없으면 공격 대상·바라보는 쪽)으로 회피
    const dodgeBtn = $('slot-dodge');
    const doDodgeTouch = e => {
      e.preventDefault();
      if (G.state !== 'play' || G.mode !== 'manual') return;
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
    [['slot-skill', () => manualSkill(G.player, 0)], ['slot-skill2', () => manualSkill(G.player, 1)], ['slot-active', () => useActive(G.player)]].forEach(([id, fn]) => {
      $(id).addEventListener('touchstart', e => { e.preventDefault(); if (G.mode === 'manual' && G.state === 'play') fn(); }, { passive: false });
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.leftDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    window.addEventListener('blur', () => { this.leftDown = this.rightDown = false; this.keys = {}; });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (G.state === 'loot' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); HUD.closeLoot(); return; }
      if (G.state !== 'play') return;
      const p = G.player;
      if (e.code === 'Tab') { e.preventDefault(); Game.cycleMode(); return; }
      if (e.code === 'Escape') { Game.askQuit(); return; }
      if (G.mode !== 'manual') return;
      if (e.code === 'Space') {
        e.preventDefault();
        const md = this.moveDir();   // WASD 누르고 있으면 그 방향, 아니면 마우스 방향
        if (md) doDodge(p, md.x, md.y);
        else doDodge(p, this.wx - p.x, this.wy - p.y);
      } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
        manualSkill(p, 0);
      } else if (e.code === 'KeyE' || e.code === 'Digit2') {
        manualSkill(p, 1);
      } else if (e.code === 'KeyT' || e.code === 'Digit3') {
        useActive(p);
      }
    });
  },

  // 우클릭 / 막기 칸 누름
  pressRight() {
    this.rightDown = true;
    if (G.state !== 'play' || G.mode !== 'manual') return;
    const p = G.player;
    if (hasStealth(p)) enterStealth(p);
    if (hasShield(p)) toggleShield(p);
    if (hasTrap(p)) placeTrap(p, this.wx, this.wy);
    if (supportOf(p) && supportOf(p).type !== 'hold') useSupport(p);
  },

  onLeftClick() {
    if (G.state !== 'play' || G.mode !== 'manual') return;
    const p = G.player;
    const e = this.pickEnemy();
    if (e) { p.target = e; p.moveTarget = null; p.pendingSkill = null; }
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
      if (e.dead) continue;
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
