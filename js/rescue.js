// ============================================================
// rescue.js — 특별층: 봉인된 뱀의 영웅 (40층 용사를 처음 쓰러뜨린 판에 딱 한 번)
// 가운데 사슬에 묶인 뱀 무희 + 둘레 흡수의 봉인석 4개. 봉인석이 번갈아 저주 낙인, 리자드맨 잔당이 계속 몰려옴
// 봉인석을 다 부수면 잔당이 흩어지고 해방 → 대화 → 클리어 (판 끝)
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
    const N = FLOORS.length;
    Game.setupFloor(N);                                // 층 정리·플레이어 초기화는 그대로 쓰고 내용만 바꿈
    G.enemies = []; G.stairs = null;
    const M = genFloorMap(35);                         // 달의 성소 배치 (달의 돌·초승달 문양)
    M.name = '봉인된 뱀의 방'; M.stairs = null; M.arena = null;
    G.map = M;
    const c = M.clearing || { x: CFG.MAP_W / 2, y: CFG.MAP_H / 2 }, p = G.player, sp = M.spawn || { x: CFG.MAP_W - 2, y: CFG.MAP_H - 2 };
    p.x = sp.x; p.y = sp.y;
    M.obstacles = M.obstacles.filter(o => dist(o, c) > RESCUE.ring + 1.2);   // 봉인석 둘레는 비움
    const npc = { npc: true, kind: 'snake_dancer', x: c.x, y: c.y, face: 1, anim: 'bound', t0: G.time };
    M.obstacles.push({ obst: true, type: 'rescue_npc', npc, x: c.x, y: c.y, r: 0.7 });   // 부딪힘 + 깊이 정렬용
    for (let i = 0; i < RESCUE.seals; i++) {
      const a = Math.PI / 4 + i * Math.PI * 2 / RESCUE.seals, e = createEnemy('seal_stone', N);
      e.x = c.x + Math.cos(a) * RESCUE.ring; e.y = c.y + Math.sin(a) * RESCUE.ring; e.summon = true; e.seal = true;
      clampToMap(e); G.enemies.push(e);
    }
    G.rescue = { npc, c, phase: 'seal', curseT: RESCUE.curse.first, waveT: RESCUE.wave.first, ci: 0 };
    Render.floorCache = null;
    BGM.play('boss');
    HUD.banner('특별층', '봉인된 뱀의 방');
    G.delayed.push({ t: 0.6, fn: () => { if (G.rescue && G.state === 'play') Talk.play(RESCUE_TALK_IN); } });
  },

  update(dt) {
    const R = G.rescue;
    if (!R || G.state !== 'play') return;
    const p = G.player;
    if (R.phase === 'seal') {
      const seals = G.enemies.filter(e => e.seal && !e.dead);
      if (!seals.length) return this.broken();
      if (p.dead) return;
      // 흡수: 뱀 무희 → 봉인석으로 보랏빛 알갱이
      if (Math.random() < dt * 10) { const s = seals[Math.floor(Math.random() * seals.length)]; spawnParticles(R.npc.x, R.npc.y, { n: 1, color: ['#c79aff', '#7dffd8'], speed: 0.3, up: 0.6, z: 0.9, grav: 0, life: 0.9, toward: s }); }
      // 저주 낙인: 살아 있는 봉인석이 번갈아
      R.curseT -= dt;
      if (R.curseT <= 0) {
        R.curseT = RESCUE.curse.cd * (0.6 + 0.4 * seals.length / RESCUE.seals);   // 봉인석이 줄면 남은 것들이 더 자주
        const s = seals[R.ci++ % seals.length];
        this.curse(s);
      }
      // 리자드맨 잔당
      R.waveT -= dt;
      if (R.waveT <= 0) {
        const W = RESCUE.wave; R.waveT = W.cd;
        const alive = G.enemies.filter(e => !e.dead && !e.seal).length;
        const n = Math.min(W.max - alive, W.n[0] + Math.floor(Math.random() * (W.n[1] - W.n[0] + 1)));
        for (let i = 0; i < n; i++) this.spawnLizard(W.types[Math.floor(Math.random() * W.types.length)]);
      }
    }
  },

  curse(s) {
    const C = RESCUE.curse, pl = G.player, grp = { curse: true };
    addEffect({ type: 'ring', x: s.x, y: s.y, max: 0.5, color: 'rgba(170,110,255,0.7)', r: 1.2 });
    SFX.play('magic');
    const x = clamp(pl.x + rand(-0.3, 0.3), 0.5, CFG.MAP_W - 0.5), y = clamp(pl.y + rand(-0.3, 0.3), 0.5, CFG.MAP_H - 0.5);
    addEffect({ type: 'curse', x, y, max: C.warn, r: C.r });
    const hz = { x, y, r: C.r, until: G.time + C.warn, grp }; G.hazards.push(hz);
    G.delayed.push({ t: C.warn, fn: () => {
      G.hazards = G.hazards.filter(h => h !== hz);
      if (!G.rescue) return;
      addEffect({ type: 'explosion', x, y, max: 0.35, color: '#9a5aff', r: C.r });
      spawnParticles(x, y, { n: 12, color: ['#9a5aff', '#c79aff', '#2a1a3a'], speed: 2.5, up: 3 });
      SFX.play('boom', 0.5);
      if (!G.player.dead && dist(G.player, { x, y }) <= C.r + 0.15) applyHit(s, G.player, C.mult);
      hitMinionsIn(s, m => dist(m, { x, y }) <= C.r + 0.2, C.mult);
    } });
  },

  spawnLizard(type) {
    const W = CFG.MAP_W, H = CFG.MAP_H, side = Math.floor(Math.random() * 4), t = rand(1, (side % 2 ? H : W) - 1);
    const pos = side === 0 ? { x: t, y: 0.8 } : side === 1 ? { x: W - 0.8, y: t } : side === 2 ? { x: t, y: H - 0.8 } : { x: 0.8, y: t };
    if (dist(pos, G.player) < 3) { pos.x = W - pos.x; pos.y = H - pos.y; }
    const m = createEnemy(type, FLOORS.length);
    m.x = pos.x; m.y = pos.y; m.summon = true;          // 잔당: 골드 없음
    clampToMap(m); G.enemies.push(m);
    addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#7a9a6a', r: 0.8 });
  },

  broken() {                                          // 봉인석 전부 파괴 → 잔당 흩어짐 → 해방
    const R = G.rescue;
    R.phase = 'free'; R.npc.anim = 'free'; R.npc.t0 = G.time;
    for (const e of G.enemies) if (!e.dead) { addEffect({ type: 'puff', x: e.x, y: e.y, max: 0.5, color: '#7a9a6a', r: 0.9 }); e.dead = true; e.hp = 0; }
    G.hazards = []; G.projectiles = G.projectiles.filter(q => q.team !== 'enemy');
    G.shake = Math.max(G.shake || 0, 0.25); SFX.play('shatter'); SFX.play('bossDie');
    addEffect({ type: 'ring', x: R.c.x, y: R.c.y, max: 0.8, color: 'rgba(125,255,216,0.8)', r: 3.5 });
    spawnParticles(R.c.x, R.c.y, { n: 40, color: ['#c79aff', '#7dffd8', '#ffffff', '#ff8aa0'], speed: 3.5, up: 4, z: 0.8, life: 1.2 });
    HUD.banner('봉인 해제', '뱀의 영웅이 풀려났다');
    G.delayed.push({ t: RESCUE.freeDur + 0.4, fn: () => {
      if (!G.rescue) return;
      R.npc.anim = 'dance'; R.npc.t0 = G.time;
      Talk.play(RESCUE_TALK_OUT, () => this.finish());
    } });
  },

  onCleared() {                                       // 적이 다 사라짐(봉인석까지): broken에서 처리, 계단 없음
    if (G.rescue && G.rescue.phase === 'seal') this.broken();
    G.stairs = null;
  },

  finish() {
    const m = Meta.load(); m.story = m.story || {}; m.story.snake = 1; Meta.save();
    if (G.run) { G.run.unl = G.run.unl || []; G.run.unl.push({ icon: '🐍', name: '뱀의 영웅 구출', desc: '뱀 무희를 봉인에서 풀어 줌' }); }
    G.rescue = null;
    Game.victory('뱀의 영웅 구출');
  },

  // ---------- 그리기 ----------
  drawNpc(ctx, o) {
    const n = o.npc, A = SPRITE_ANIMS.snake_dancer, a = A[n.anim], im = SPRITES['snake_dancer_' + n.anim], base = SPRITES.snake_dancer;
    const s = ISO.toScreen(n.x, n.y), R = G.rescue;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (R && R.phase === 'seal') {                     // 발밑 보랏빛 주술진
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 3);
      ctx.strokeStyle = `rgba(170,110,255,${0.35 + 0.3 * pulse})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 38 + pulse * 4, 17 + pulse * 2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (!im || !base) { ctx.restore(); return; }
    const k = (SPRITE_H.snake_dancer || 104) / base.height, fn = a.frames;
    let f;
    if (n.anim === 'free') f = Math.min(fn - 1, Math.floor((G.time - n.t0) / RESCUE.freeDur * fn));
    else f = Math.floor((G.time - n.t0) * (a.fps || 8)) % fn;
    const sw = im.width / fn, sh = im.height;
    ctx.translate(s.x, s.y);
    ctx.drawImage(im, f * sw, 0, sw, sh, -sw * k / 2, -sh * k + (a.pad || 0) * k, sw * k, sh * k);
    ctx.restore();
  },

  drawChains(ctx) {                                   // 봉인석 → 뱀 무희 사슬 (흔들리는 보랏빛 줄)
    const R = G.rescue;
    if (!R || R.phase !== 'seal') return;
    const c = ISO.toScreen(R.npc.x, R.npc.y);
    ctx.save();
    for (const e of G.enemies) {
      if (!e.seal || e.dead) continue;
      const s = ISO.toScreen(e.x, e.y), y0 = s.y - 34, y1 = c.y - 26;
      const hit = e.hitFlash > 0 ? 1 : 0;
      ctx.lineCap = 'round';
      for (const [w, col] of [[7, 'rgba(120,60,220,0.25)'], [3, `rgba(${200 + hit * 55},170,255,0.85)`]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const q = i / 16, x = s.x + (c.x - s.x) * q, y = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 14 + Math.sin(G.time * 5 + q * 9) * 2;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      // 사슬 고리
      ctx.fillStyle = 'rgba(230,210,255,0.9)';
      for (let i = 1; i < 8; i++) {
        const q = (i / 8 + G.time * 0.15) % 1, x = s.x + (c.x - s.x) * q, y = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 14;
        ctx.beginPath(); ctx.ellipse(x, y, 3.2, 2, Math.atan2(y1 - y0, c.x - s.x), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  },

  drawSeal(ctx, e) {                                  // 흡수의 봉인석: 떠 있는 보라 수정 + 도는 룬
    const s = ISO.toScreen(e.x, e.y), t = G.time, fl = e.hitFlash > 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
    // 받침돌
    ctx.fillStyle = '#3a3346'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 2, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4c4460'; ctx.fillRect(s.x - 20, s.y - 10, 40, 8); ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    // 룬 고리
    ctx.strokeStyle = 'rgba(190,140,255,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, 26, 11, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = t * 0.8 + i * Math.PI / 3; ctx.fillStyle = 'rgba(220,190,255,0.85)'; ctx.fillRect(s.x + Math.cos(a) * 26 - 1.5, s.y - 10 + Math.sin(a) * 11 - 1.5, 3, 3); }
    // 떠 있는 수정
    const by = s.y - 40 + Math.sin(t * 2 + e.x) * 3, h = 26, w = 11;
    const g = ctx.createLinearGradient(s.x - w, by, s.x + w, by);
    g.addColorStop(0, fl ? '#ffffff' : '#5b2a9a'); g.addColorStop(0.5, fl ? '#ffffff' : '#b98aff'); g.addColorStop(1, fl ? '#ffffff' : '#3a1870');
    ctx.shadowColor = '#a070ff'; ctx.shadowBlur = 14 + 6 * Math.sin(t * 3);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s.x, by - h); ctx.lineTo(s.x + w, by - 4); ctx.lineTo(s.x, by + h * 0.45); ctx.lineTo(s.x - w, by - 4); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,240,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s.x, by - h); ctx.lineTo(s.x, by + h * 0.45); ctx.stroke();
    // HP 막대
    const bw = 40, r = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s.x - bw / 2, by - h - 12, bw, 5);
    ctx.fillStyle = '#b98aff'; ctx.fillRect(s.x - bw / 2, by - h - 12, bw * r, 5);
    ctx.restore();
  },
};
