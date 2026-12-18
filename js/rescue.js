// ============================================================
// rescue.js — 봉인된 방: 뱀의 영웅 (40층 용사를 처음 쓰러뜨린 판에 한 번, 구할 때까지)
// 어두운 동굴, 바닥 가득 큰 마법진, 가운데 사슬에 묶인 뱀 무희. 몹은 없음
// 다가가면 사슬이 끊어짐(해방) → 대화 → 클리어 (판 끝)
// ============================================================
const Rescue = {
  avail() { const m = Meta.load(); return !(m.story && m.story.snake); },

  enter() {
    G.state = 'transition'; SFX.play('stairs');
    const p = G.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (p.floorHeal || CFG.FLOOR_HEAL));   // 층 이동처럼 회복
    $('fade').classList.add('on');
    setTimeout(() => { this.setup(); $('fade').classList.remove('on'); }, 450);
  },

  setup() {
    const N = 40, W = CFG.MAP_W, H = CFG.MAP_H;          // 40층 위 (층이 45까지 늘어난 뒤로 FLOORS.length 대신 고정)
    Game.setupFloor(N, true);                                // 층 정리·플레이어 초기화는 그대로 쓰고 내용만 바꿈
    G.enemies = []; G.stairs = null;
    const M = genFloorMap(RESCUE.map);                 // 동굴 배치(벽·횃불·수정) 위에 가운데를 비움
    const c = { x: W / 2, y: H / 2 };
    M.name = '봉인된 방'; M.stairs = null; M.arena = null; M.layout = 'sealroom';
    M.path = []; M.pathDist = () => 99; M.stream = []; M.streamDist = () => 99; M.clearing = { x: c.x, y: c.y, r: RESCUE.r + 0.6 };
    M.obstacles = M.obstacles.filter(o => dist(o, c) > RESCUE.r + 1);
    G.map = M;
    const p = G.player, sp = { x: W - 1.8, y: H - 1.8 };
    p.x = sp.x; p.y = sp.y;
    const npc = { npc: true, kind: 'snake_dancer', x: c.x, y: c.y, face: 1, anim: 'bound', t0: G.time };
    M.obstacles.push({ obst: true, type: 'rescue_npc', npc, x: c.x, y: c.y, r: 0.6 });
    const fr = norm(sp.x - c.x, sp.y - c.y);
    G.rescue = { npc, c, theme: 'cave', phase: 'wait', fade: 0, front: { x: c.x + fr.x * 1.9, y: c.y + fr.y * 1.9 } };
    Render.floorCache = null;
    BGM.play('cave');
    HUD.banner('봉인된 방', '사슬에 묶인 뱀의 영웅');
    G.delayed.push({ t: 0.8, fn: () => { if (G.rescue && G.state === 'play') Talk.play(RESCUE_TALK_IN, () => { if (G.rescue && G.rescue.phase === 'wait') G.stairs = G.rescue.front; }); } });
  },

  update(dt) {
    const R = G.rescue;
    if (!R) return;
    if (R.phase === 'free') R.fade = Math.min(1, R.fade + dt / 1.5);
    if (R.phase === 'wait' && G.state === 'play' && Math.random() < dt * 12) {   // 마법진이 뱀 무희의 힘을 빨아들임: 가운데 → 테두리
      const a = Math.random() * Math.PI * 2;
      spawnParticles(R.npc.x, R.npc.y, { n: 1, color: ['#c79aff', '#7dffd8'], speed: 0.2, up: 0.5, z: 0.9, grav: 0, life: 1.1, toward: { x: R.c.x + Math.cos(a) * RESCUE.r, y: R.c.y + Math.sin(a) * RESCUE.r } });
    }
  },

  onCleared() {},                                    // 몹이 없어 계속 불림: 계단 대신 대화 뒤 뱀 무희 앞이 목표 (setup)

  reach() {                                           // 뱀 무희 앞에 닿음 → 사슬 끊어짐
    const R = G.rescue;
    if (!R || R.phase !== 'wait') return;
    G.stairs = null; R.phase = 'free'; R.npc.anim = 'free'; R.npc.t0 = G.time;
    G.player.moveTarget = null; G.player.target = null;
    G.shake = Math.max(G.shake || 0, 0.25); SFX.play('shatter'); SFX.play('bossDie');
    for (const a of this.anchors()) spawnParticles(a.x, a.y, { n: 14, color: ['#c79aff', '#e8dcff', '#7dffd8'], speed: 2.5, up: 3, life: 0.8 });
    addEffect({ type: 'ring', x: R.c.x, y: R.c.y, max: 0.9, color: 'rgba(125,255,216,0.8)', r: RESCUE.r });
    spawnParticles(R.c.x, R.c.y, { n: 40, color: ['#c79aff', '#7dffd8', '#ffffff', '#ff8aa0'], speed: 3.5, up: 4, z: 0.8, life: 1.2 });
    HUD.banner('봉인 해제', '뱀의 영웅이 풀려났다');
    G.delayed.push({ t: RESCUE.freeDur + 0.4, fn: () => {
      if (!G.rescue) return;
      R.npc.anim = 'dance'; R.npc.t0 = G.time;
      Talk.play(RESCUE_TALK_OUT, () => this.finish());
    } });
  },

  finish() {
    const m = Meta.load(); m.story = m.story || {}; m.story.snake = 1; Meta.save();
    if (G.run) { G.run.unl = G.run.unl || []; G.run.unl.push({ icon: '🐍', name: '뱀의 영웅 구출', desc: '뱀 무희를 봉인에서 풀어 줌' }); }
    G.rescue = null;
    HUD.banner('뱀의 영웅 구출', '탑은 더 위로 이어진다');
    Game.nextFloor();                                  // 40층 다음 (보급 상점 → 41층). 2026-12-16 전엔 여기서 판이 끝났음
  },

  anchors() {                                         // 사슬이 박힌 자리: 마법진 안쪽 4곳
    const R = G.rescue, out = [];
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; out.push({ x: R.c.x + Math.cos(a) * RESCUE.r * 0.62, y: R.c.y + Math.sin(a) * RESCUE.r * 0.62 }); }
    return out;
  },

  // ---------- 그리기 ----------
  drawCircle(ctx) {                                   // 바닥 가득 큰 마법진 (돌아가는 고리·룬·별 모양), 해방되면 사라짐
    const R = G.rescue;
    if (!R) return;
    const al = 1 - R.fade;
    if (al <= 0) return;
    const t = G.time, cx = R.c.x, cy = R.c.y, Rr = RESCUE.r, pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    const pt = (r, a) => ISO.toScreen(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    const ring = (r, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= 96; i++) { const s = pt(r, i / 96 * Math.PI * 2); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); } ctx.stroke(); };
    const poly = (r, n, step, o, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= n; i++) { const s = pt(r, o + (i * step % n) / n * Math.PI * 2); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); } ctx.stroke(); };
    ctx.save();
    ctx.globalAlpha = al;
    ctx.globalCompositeOperation = 'lighter';
    const s0 = ISO.toScreen(cx, cy), gl = ctx.createRadialGradient(s0.x, s0.y, 10, s0.x, s0.y, Rr * 70);
    gl.addColorStop(0, `rgba(140,80,255,${0.3 + 0.12 * pulse})`); gl.addColorStop(1, 'rgba(60,20,120,0)');
    ctx.fillStyle = gl; ctx.save(); ctx.translate(s0.x, s0.y); ctx.scale(1, 0.5); ctx.beginPath(); ctx.arc(0, 0, Rr * 70, 0, Math.PI * 2); ctx.restore(); ctx.fill();
    ring(Rr, 3.5, `rgba(190,140,255,${0.75 + 0.2 * pulse})`);
    ring(Rr - 0.3, 1.5, 'rgba(190,140,255,0.55)');
    ring(Rr * 0.62, 2.5, `rgba(125,255,216,${0.5 + 0.3 * pulse})`);
    ring(Rr * 0.32, 1.5, 'rgba(190,140,255,0.6)');
    poly(Rr - 0.3, 7, 3, t * 0.1, 'rgba(190,140,255,0.55)', 1.6);            // 칠각별 (천천히)
    poly(Rr * 0.62, 6, 2, -t * 0.18, 'rgba(125,255,216,0.45)', 1.5);         // 안쪽 삼각 둘 (반대로)
    poly(Rr * 0.62, 6, 2, -t * 0.18 + Math.PI / 3 * 0.5 * 2, 'rgba(125,255,216,0.45)', 1.5);
    ctx.fillStyle = `rgba(230,210,255,${0.6 + 0.3 * pulse})`;               // 두 고리 사이 룬
    for (let i = 0; i < 28; i++) {
      const a = t * 0.15 + i / 28 * Math.PI * 2, s = pt(Rr - 0.15, a), k = i % 3;
      ctx.fillRect(s.x - 2, s.y - (k ? 2 : 4), 4, k ? 2 : 6); if (k === 2) ctx.fillRect(s.x - 4, s.y - 1, 8, 2);
    }
    for (const a of this.anchors()) { const s = ISO.toScreen(a.x, a.y); ctx.fillStyle = `rgba(190,140,255,${0.5 + 0.4 * pulse})`; ctx.beginPath(); ctx.ellipse(s.x, s.y, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    if (R.phase === 'wait') this.drawChains(ctx);
  },

  drawChains(ctx) {                                   // 마법진 → 뱀 무희 사슬 (흔들리는 보랏빛 줄)
    const R = G.rescue, c = ISO.toScreen(R.npc.x, R.npc.y);
    ctx.save(); ctx.lineCap = 'round';
    for (const a of this.anchors()) {
      const s = ISO.toScreen(a.x, a.y), y0 = s.y - 2, y1 = c.y - 26;
      for (const [w, col] of [[7, 'rgba(120,60,220,0.25)'], [3, 'rgba(200,170,255,0.85)']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const q = i / 16, x = s.x + (c.x - s.x) * q, y = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 8 + Math.sin(G.time * 5 + q * 9) * 1.5;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(230,210,255,0.9)';
      for (let i = 1; i < 8; i++) {
        const q = (i / 8 + G.time * 0.12) % 1, x = s.x + (c.x - s.x) * q, y = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 8;
        ctx.beginPath(); ctx.ellipse(x, y, 3.2, 2, Math.atan2(y1 - y0, c.x - s.x), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  },

  drawNpc(ctx, o) {
    const n = o.npc, a = SPRITE_ANIMS.snake_dancer[n.anim], im = SPRITES['snake_dancer_' + n.anim], base = SPRITES.snake_dancer;
    const s = ISO.toScreen(n.x, n.y);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (!im || !base) { ctx.restore(); return; }
    const k = (SPRITE_H.snake_dancer || 104) / base.height, fn = a.frames;
    const f = n.anim === 'free' ? Math.min(fn - 1, Math.floor((G.time - n.t0) / RESCUE.freeDur * fn)) : Math.floor((G.time - n.t0) * (a.fps || 8)) % fn;
    const sw = im.width / fn, sh = im.height;
    ctx.translate(s.x, s.y); if (n.face < 0) ctx.scale(-1, 1);
    ctx.drawImage(im, f * sw, 0, sw, sh, -sw * k / 2, -sh * k + (a.pad || 0) * k, sw * k, sh * k);
    ctx.restore();
    const R = G.rescue;
    if (R && R.phase === 'wait' && G.stairs) {         // 다가가라는 표시
      ctx.save(); ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(G.time * 4); ctx.fillText('▼ 사슬 끊기', s.x, s.y - (SPRITE_H.snake_dancer || 104) - 6);
      ctx.restore();
    }
  },
};

// ============================================================
// DogRescue — 60층 달의 제단: 땅을 기는 늑대 처치 → 박수무당 개 구출 (2026-12-19, 뱀 구출과 같은 흐름)
//  처음 한 번만 구출 연출 (Meta.d.story.dog). 그 뒤로는 60층 처치 = 그냥 클리어
//  흐름: 슬로·번쩍(crawler.js) → death 0 0.6초 → death 1 → 2초 동안 검게 어두워지며 아래부터 녹음(빌던 손이 마지막) → 손이 내려가며 사라짐
//        → 하얀 빛이 퍼지고 그 자리에 무당 개가 쓰러져 있음(사슬 없는 bound) → 달이 원래 색, 굿판·깃발 사라짐
//        → 대화(MOON_TALK_OUT) → 일어섬(base) → 배너 '구출' → Game.victory('박수무당 개 구출')
// ============================================================
const DogRescue = {
  avail() { const m = Meta.load(); return !(m.story && m.story.dog); },
  begin(e) {
    const A = G.altar; if (!A) return;
    A.rescue = { t0: G.time, ph: 'melt', x: e.x, y: e.y, first: this.avail() };
    A.rescuing = A.rescue.first;                          // 처음이면 층 클리어(계단)를 막고 대화 뒤 바로 승리
  },
  update(dt) {
    const A = G.altar, R = A.rescue, T = G.time, M = MOON_ALTAR.melt;
    const t = T - R.t0;
    if (R.ph === 'melt' && Math.random() < dt * 40 && t > M.fall) {   // 검은 알갱이가 흩어짐
      const k = clamp((t - M.fall) / M.dur, 0, 1);
      spawnParticles(R.x + rand(-1.6, 1.6), R.y + rand(-0.5, 0.5), { n: 1, color: ['#0a0406', '#2a1418'], speed: 0.5, up: 1.4 + k * 2, z: 0.3 + k, grav: -0.4, life: 0.9 });
    }
    if (R.ph === 'melt' && t >= M.fall + M.dur + M.hand) {
      R.ph = 'light'; R.t1 = T;
      MoonAltar.flash(0.4); SFX.play('heal', 1); SFX.play('magic', 0.8);
      addEffect({ type: 'ring', x: R.x, y: R.y, max: 0.9, color: 'rgba(255,255,255,0.9)', r: 3 });
      spawnParticles(R.x, R.y, { n: 40, color: ['#ffffff', '#fff4d0', '#ffd8e0'], speed: 3, up: 4, z: 0.6, life: 1.2 });
      const o = G.map.obstacles.find(q => q.type === 'altar_dog');
      A.dog.x = R.x; A.dog.y = R.y; if (o) { o.x = R.x; o.y = R.y; }
      A.dogHidden = false; A.dogPose = 'bound_free'; A.dogDark = 0;
      A.phase = 'done'; A.doneT = T; A.edge = 0; A.moonGrow = 0; A.crDeath = null;
      if (!R.first) { A.rescue = null; return; }        // 이미 구한 적 있음: 그냥 클리어 (계단)
      G.delayed.push({ t: 1.2, fn: () => { if (G.altar && G.altar.rescue) Talk.play(MOON_TALK_OUT, () => DogRescue.stand()); } });
    }
  },
  stand() {
    const A = G.altar; if (!A) return;
    A.dogPose = 'base';                                    // base.png (일어선 모습)
    spawnParticles(A.dog.x, A.dog.y, { n: 20, color: ['#ffffff', '#ffe9a8'], speed: 2, up: 3, life: 0.8 });
    SFX.play('levelup', 0.8);
    HUD.banner('구출', '박수무당 개가 풀려났다');
    G.delayed.push({ t: 1.6, fn: () => DogRescue.finish() });
  },
  finish() {
    const m = Meta.load(); m.story = m.story || {}; m.story.dog = 1; Meta.save();
    if (G.run) { G.run.unl = G.run.unl || []; G.run.unl.push({ icon: '🐕', name: '박수무당 개 구출', desc: '빙의된 무당 개를 굿에서 풀어 줌' }); }
    if (G.altar) { G.altar.rescue = null; G.altar.rescuing = false; }
    Game.victory('박수무당 개 구출');
  },
  // 땅을 기는 늑대가 녹아 사라짐 (crawler.js drawCrawlerTop에서): death 0 → 1, 검게 어두워지며 아래부터 녹음, 빌던 손이 마지막에 내려가며 사라짐
  drawMelt(ctx) {
    const A = G.altar, D = A.crDeath, M = MOON_ALTAR.melt; if (!D) return;
    const kind = 'wolf_crawler_boss', im = SPRITES[kind + '_death'], base = SPRITES[kind], an = SPRITE_ANIMS[kind].death; if (!im || !base) return;
    const t = G.time - D.t0, f = t < M.fall ? 0 : 1, sw = im.width / an.frames, sh = im.height, sc = (SPRITE_H[kind] || 265) / base.height;
    const s = ISO.toScreen(D.x, D.y);
    const mk = clamp((t - M.fall) / M.dur, 0, 1), hk = clamp((t - M.fall - M.dur) / M.hand, 0, 1);
    if (hk >= 1) return;
    // 위에서부터 남길 높이: 녹는 동안 아래부터 잘려 나감, 맨 위(빌던 손) 12%만 남았다가 내려가며 사라짐
    const top = (() => { if (!this._top) { const c = document.createElement('canvas'); c.width = sw; c.height = sh; const x = c.getContext('2d'); x.drawImage(im, sw, 0, sw, sh, 0, 0, sw, sh); const d = x.getImageData(0, 0, sw, sh).data; let y0 = sh; for (let y = 0; y < sh && y0 === sh; y++) for (let xx = 0; xx < sw; xx++) if (d[(y * sw + xx) * 4 + 3] > 0) { y0 = y; break; } this._top = y0; } return this._top; })();
    const bottom = sh - (an.pad || 0), body = bottom - top;
    const keep = f === 0 ? sh : top + body * (1 - 0.88 * mk);
    ctx.save();
    ctx.translate(s.x, s.y + hk * 40); if (D.face < 0) ctx.scale(-1, 1);
    ctx.globalAlpha = 1 - hk;
    ctx.filter = `brightness(${1 - 0.85 * mk})`;
    ctx.beginPath(); ctx.rect(-sw * sc / 2, -sh * sc + (an.pad || 0) * sc, sw * sc, keep * sc); ctx.clip();
    ctx.drawImage(im, f * sw, 0, sw, sh, -sw * sc / 2, -sh * sc + (an.pad || 0) * sc, sw * sc, sh * sc);
    ctx.restore();
  },
};
