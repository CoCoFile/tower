// ============================================================
// cultlead.js — 60층 달의 제단: 무대(제단·묶인 무당 개·보름달) + 교주(1·2페이즈) + 자결 연출 (2026-12-19)
//  교주: 늙은 늑대인간 대사제. 제단 뒤에 묶인 박수무당 개의 신기를 빨아들이며 싸움. 떠서 이동, 4~6칸 거리 유지, 붙으면 달그림자 이동
//  1페이즈: 지팡이 쳐내기 · 사슬 주술(원 3개 → 묶임) · 달빛 낙인 · 힘 흡수(핵심: 3초 안에 HP 6% 깎으면 끊김·휘청)
//  2페이즈(HP 50%): 강제 흡수 + 붉은 오라, 보름달 게이지(만월 5초 강화), 달빛 기둥, 피의 설교(고리), 사슬 원 5개
//  HP 0: 자결 연출 약 6초 (조작 불가·모두 무적) → 땅을 기는 늑대(crawler.js) 등장
//  수치는 config.js ENEMIES.wolf_cult_leader_boss.cultlead / MOON_ALTAR. 판정은 예고 × hit(0.9)
// ============================================================
function clK() { return ENEMIES.wolf_cult_leader_boss.cultlead; }

// ---------- 무대 ----------
const MoonAltar = {
  // 층 시작 (main.js setupFloor, 60층 moonaltar 맵일 때)
  setup() {
    const A = MOON_ALTAR, c = { x: A.altar[0], y: A.altar[1] };
    const pillars = [];
    for (let i = 0; i < 4; i++) {                         // 제단 기둥 4개 (사슬이 묶인 자리, 부딪힘)
      const a = Math.PI / 4 + i * Math.PI / 2, q = { x: c.x + Math.cos(a) * A.pillarR, y: c.y + Math.sin(a) * A.pillarR };
      pillars.push(q); G.map.obstacles = G.map.obstacles.filter(o => Math.hypot(o.x - q.x, o.y - q.y) > 0.9);
      G.map.obstacles.push({ obst: true, type: 'tpillar', x: q.x, y: q.y, r: OBST.tpillar.r, s: 1, v: 0.5 });
    }
    G.map.obstacles = G.map.obstacles.filter(o => o.type === 'tpillar' || Math.hypot(o.x - c.x, o.y - c.y) > 1.2);
    const dog = { npc: true, x: c.x, y: c.y, face: 1 };
    G.map.obstacles.push({ obst: true, type: 'altar_dog', npc: dog, x: c.x, y: c.y, r: 0.7 });
    G.altar = { c, pillars, dog, phase: 'leader', moon: 0, moonCol: 0, fullUntil: 0, blood: 0, chains: [true, true, true, true], fx: [], marks: [], rings: [], cols: [], dim: 0, card: null };
    G.altar.front = { x: c.x + A.front, y: c.y + A.front };
    G.delayed.push({ t: 0.6, fn: () => MoonAltar.card('교주', '달을 섬기는 늙은 사제') });
  },
  card(name, sub) { if (G.altar) G.altar.card = { name, sub, t0: G.time, dur: MOON_ALTAR.cardDur }; },
  // 매 프레임 (main.js)
  update(dt) {
    const A = G.altar; if (!A) return;
    const T = G.time, p = G.player;
    if (A.phase === 'leader' && Math.random() < dt * 14) {   // 무당 개 → 마법진으로 힘이 빨려 나감
      const a = Math.random() * Math.PI * 2;
      spawnParticles(A.dog.x, A.dog.y, { n: 1, color: ['#ff5a6a', '#ffd0d0'], speed: 0.2, up: 0.5, z: 0.9, grav: 0, life: 1.1, toward: { x: A.c.x + Math.cos(a) * MOON_ALTAR.circleR, y: A.c.y + Math.sin(a) * MOON_ALTAR.circleR } });
    }
    // 보름달 게이지 (교주 2페이즈)
    const lead = G.enemies.find(e => !e.dead && e.data.cultlead);
    if (lead && lead.clP2 && A.phase === 'leader' && !G.cine) {
      if (A.fullUntil > T) { if (T + dt >= A.fullUntil) { A.moon = 0; addText(lead, '달이 기운다', '#d8d0ff', false, -120); } }
      else { A.moon = Math.min(1, A.moon + dt / clK().moon.fill); if (A.moon >= 1) { A.fullUntil = T + clK().moon.full; SFX.play('warcry', 0.8); HUD.banner('만월', '교주와 광신도가 강해진다'); } }
    }
    // 달 색: 0 창백 · 1 만월(붉음) · 2 핏빛(자결 뒤) — 부드럽게
    const want = A.phase !== 'leader' && A.phase !== 'done' ? 2 : A.fullUntil > T ? 1 : 0;
    A.moonCol += (want - A.moonCol) * Math.min(1, dt * 2);
    // 사슬 원 → 사슬 솟음
    if (A.marks.length) {
      const fire = A.marks.filter(m => T >= m.at); A.marks = A.marks.filter(m => T < m.at);
      for (const m of fire) clChainFire(m);
    }
    // 피의 설교 고리
    for (const r of A.rings) {
      const R = Math.max(0, (T - r.t0) * r.speed);
      if (!r.hit && !p.dead && Math.abs(dist(p, r) - R) <= r.w * 0.9 / 2 + 0.25 && R > 0.3) { r.hit = true; applyHit(r.src, p, r.mult); }
      r.R = R;
    }
    A.rings = A.rings.filter(r => r.R < r.maxR && !r.src.dead);
    // 달빛 기둥
    for (const c of A.cols) {
      const k = (T - c.t0) / c.dur; if (k < 0) continue;
      c.x = c.a.x + (c.b.x - c.a.x) * k; c.y = c.a.y + (c.b.y - c.a.y) * k;
      c.tick -= dt;
      if (c.tick <= 0) {
        c.tick += c.every;
        if (!p.dead && !(p.invulnT > 0) && dist(p, c) <= c.r * clK().hit + 0.15) applyHit(c.src, p, c.mult, { fx: true });
      }
      for (const u of G.enemies) if (!u.dead && u.data.cultist && dist(u, c) <= c.r + 0.2) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * clK().pillar.cultHeal * dt);
    }
    A.cols = A.cols.filter(c => T < c.t0 + c.dur && !c.src.dead);
    // 달빛 낙인
    if (p.clBrand && T >= p.clBrand.at) {
      const b = p.clBrand; p.clBrand = null;
      const B = clK().brand, at = { x: p.x, y: p.y };
      A.fx.push({ boom: true, x: at.x, y: at.y, r: B.r, t0: T, dur: 0.45 });
      SFX.play('boom', 0.7); G.shake = Math.max(G.shake || 0, 0.18);
      if (!p.dead && dist(p, at) <= B.r * clK().hit + 0.2) applyHit(b.src, p, B.mult);
      for (const u of G.enemies) if (!u.dead && u.data.cultist && dist(u, at) <= B.r + 0.3) { u.hp -= Math.max(1, Math.round(b.src.atk * B.mult * 0.8)); u.hitFlash = 0.12; addText(u, '낙인', '#d8d0ff', false, -50); if (u.hp <= 0) { u.hp = 0; onDeath(u, b.src); } }
    }
    if (A.phase === 'leader') clCallTick(dt);
    A.fx = A.fx.filter(f => T - f.t0 < f.dur);
  },
  // 교주 단계 동안 무당 개·제단은 공격 대상이 아님 (장애물로만 막음)

  // ---------- 그리기 ----------
  // 바닥 (render.js drawGround 앞): 핏빛 마법진·제단 돌판
  drawGround(ctx) {
    const A = G.altar; if (!A) return;
    const t = G.time, c = A.c, Rr = MOON_ALTAR.circleR, pulse = 0.5 + 0.5 * Math.sin(t * 2.2), al = A.phase === 'done' ? Math.max(0, 1 - (t - (A.doneT || t)) / 1.5) : 1;
    const pt = (r, a) => ISO.toScreen(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    const ring = (r, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= 96; i++) { const s = pt(r, i / 96 * Math.PI * 2); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); } ctx.stroke(); };
    const poly = (r, n, step, o, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= n; i++) { const s = pt(r, o + (i * step % n) / n * Math.PI * 2); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); } ctx.stroke(); };
    // 제단 돌판
    ctx.save();
    const s0 = ISO.toScreen(c.x, c.y), cp = CFG.TILE_W / Math.SQRT2;
    ctx.fillStyle = '#2a2024'; ctx.beginPath(); ctx.ellipse(s0.x, s0.y, MOON_ALTAR.slabR * cp, MOON_ALTAR.slabR * cp * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a3a3e'; ctx.lineWidth = 3; ctx.stroke();
    if (al > 0) {
      ctx.globalAlpha = al; ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(s0.x, s0.y, 10, s0.x, s0.y, Rr * 70);
      gl.addColorStop(0, `rgba(220,30,50,${0.28 + 0.12 * pulse})`); gl.addColorStop(1, 'rgba(90,0,10,0)');
      ctx.fillStyle = gl; ctx.save(); ctx.translate(s0.x, s0.y); ctx.scale(1, 0.5); ctx.beginPath(); ctx.arc(0, 0, Rr * 70, 0, Math.PI * 2); ctx.restore(); ctx.fill();
      ring(Rr, 3.5, `rgba(255,70,80,${0.7 + 0.2 * pulse})`); ring(Rr - 0.3, 1.5, 'rgba(255,90,100,0.5)');
      ring(Rr * 0.62, 2.5, `rgba(255,170,150,${0.45 + 0.3 * pulse})`); ring(Rr * 0.32, 1.5, 'rgba(255,90,100,0.55)');
      poly(Rr - 0.3, 7, 3, t * 0.1, 'rgba(255,80,90,0.5)', 1.6);
      poly(Rr * 0.62, 6, 2, -t * 0.18, 'rgba(255,170,150,0.4)', 1.5); poly(Rr * 0.62, 6, 2, -t * 0.18 + Math.PI / 3, 'rgba(255,170,150,0.4)', 1.5);
      ctx.fillStyle = `rgba(255,200,200,${0.55 + 0.3 * pulse})`;
      for (let i = 0; i < 28; i++) { const a = t * 0.15 + i / 28 * Math.PI * 2, s = pt(Rr - 0.15, a), k = i % 3; ctx.fillRect(s.x - 2, s.y - (k ? 2 : 4), 4, k ? 2 : 6); if (k === 2) ctx.fillRect(s.x - 4, s.y - 1, 8, 2); }
    }
    ctx.restore();
    clDrawGround(ctx);
  },
  // 사슬 4줄: 무당 개 그림 끝(bound.png의 사슬 끝) → 제단 기둥 (A.chains[i] = 아직 안 끊어짐)
  dogScale() { const b = SPRITES.dog_shaman_bound; return b ? MOON_ALTAR.dogH / b.height : 0.4; },
  chainEnd(i) {                                          // bound.png 사슬 끝 [x, y] (그림 px, 256×248) → 화면
    const A = G.altar, s = ISO.toScreen(A.dog.x, A.dog.y), k = this.dogScale(), E = MOON_ALTAR.chainEnds[i], b = SPRITES.dog_shaman_bound;
    const W = b ? b.width : 256, H = b ? b.height : 248;
    return { x: s.x + (E[0] - W / 2) * k + this.dogShake(), y: s.y + (E[1] - H) * k };
  },
  dogShake() { const A = G.altar; return A && A.dogShakeUntil > G.time ? Math.sin(G.time * 70) * 3 : 0; },
  drawChains(ctx) {
    const A = G.altar; if (!A) return;
    // 기둥 순서: 사슬 끝(왼위·왼아래·오른위·오른아래)과 화면에서 가까운 기둥끼리
    const ps = A.pillars.map(q => ({ q, s: ISO.toScreen(q.x, q.y) }));
    const ends = [0, 1, 2, 3].map(i => this.chainEnd(i));
    const used = new Set(), pair = [];
    for (let i = 0; i < 4; i++) { let best = -1, bd = 1e9; ps.forEach((P, j) => { if (used.has(j)) return; const d = Math.hypot(P.s.x - ends[i].x, P.s.y - 70 - ends[i].y); if (d < bd) { bd = d; best = j; } }); used.add(best); pair.push(best); }
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      if (!A.chains[i]) continue;
      const e = ends[i], P = ps[pair[i]].s, tx = P.x, ty = P.y - 70, taut = A.drainChain === i;
      for (const [w, col] of [[6, 'rgba(40,20,14,0.6)'], [3, '#7a5a3a']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        for (let k = 0; k <= 14; k++) { const q = k / 14, x = e.x + (tx - e.x) * q, y = e.y + (ty - e.y) * q + (taut ? 0 : Math.sin(q * Math.PI) * 10) + Math.sin(G.time * 3 + q * 8 + i) * 1.2; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      ctx.fillStyle = '#a07a4a';                          // 고리 무늬
      for (let k = 1; k < 9; k++) { const q = k / 9, x = e.x + (tx - e.x) * q, y = e.y + (ty - e.y) * q + (taut ? 0 : Math.sin(q * Math.PI) * 10); ctx.beginPath(); ctx.ellipse(x, y, 3, 2, Math.atan2(ty - e.y, tx - e.x), 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  },
  // 깊이 정렬된 장애물로 그림 (render_map.js): 묶인 무당 개 (교주·늑대 단계) / 쓰러진 무당 개(구출) / 일어선 무당 개
  drawDog(ctx, o) {
    const A = G.altar; if (!A || A.dogHidden) return;
    const n = o.npc, key = A.dogPose || 'bound', im = key === 'base' ? SPRITES.dog_shaman : SPRITES['dog_shaman_' + key], k = this.dogScale();
    if (!im) return;
    const s = ISO.toScreen(n.x, n.y);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(s.x + this.dogShake(), s.y); if (n.face < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    if (A.dogDark > 0) ctx.filter = `brightness(${1 - 0.8 * A.dogDark})`;
    ctx.drawImage(im, -im.width * k / 2, -im.height * k, im.width * k, im.height * k);
    ctx.filter = 'none'; ctx.restore();
    if (key === 'bound') this.drawChains(ctx);
    if (A.dogDark > 0) {                                  // 검은 기운이 덮으며 부풀어 오름
      ctx.save(); ctx.globalAlpha = Math.min(1, A.dogDark);
      const g = ctx.createRadialGradient(s.x, s.y - 40, 0, s.x, s.y - 40, 40 + 90 * A.dogDark);
      g.addColorStop(0, 'rgba(10,0,4,0.95)'); g.addColorStop(1, 'rgba(10,0,4,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 40, 40 + 90 * A.dogDark, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  },
  // 화면 위 (render.js 맨 위): 보름달·게이지·이름 카드·화면 붉게·하얀 번쩍
  drawTop(ctx) {
    const A = G.altar; if (!A) return;
    const T = G.time, cv = ctx.canvas, W = cv.width, H = cv.height;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 어두움 (자결 연출)
    if (A.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${0.45 * A.dim})`; ctx.fillRect(0, 0, W, H); }
    // 굿판 2페이즈: 가장자리 붉게
    if (A.edge > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(120,0,12,0)'); g.addColorStop(1, `rgba(120,0,12,${0.4 * A.edge})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // 보름달 (화면 위 가운데에서 약간 오른쪽)
    const mx = W * 0.62, my = 70, mr = 34 * (1 + 0.25 * (A.moonGrow || 0));
    const mc = A.moonCol, col = mc < 1 ? [232 - 20 * mc, 236 - 150 * mc, 255 - 170 * mc] : [212 - 40 * (mc - 1), 86 - 60 * (mc - 1), 85 - 55 * (mc - 1)];
    const rgb = col.map(v => Math.round(clamp(v, 0, 255))).join(',');
    const glow = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.4);
    glow.addColorStop(0, `rgba(${rgb},0.35)`); glow.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (const [dx, dy, r] of [[-10, -6, 7], [8, 6, 5], [4, -12, 4], [-4, 12, 3]]) { ctx.beginPath(); ctx.arc(mx + dx * mr / 34, my + dy * mr / 34, r * mr / 34, 0, Math.PI * 2); ctx.fill(); }
    // 보름달 게이지 (교주 2페이즈)
    const lead = G.enemies.find(e => !e.dead && e.data.cultlead);
    if (lead && lead.clP2 && A.phase === 'leader') {
      const bw = 110, bx = mx - bw / 2, by = my + mr + 10, full = A.fullUntil > T;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
      ctx.fillStyle = full ? (Math.floor(T * 6) % 2 ? '#ff3a3a' : '#ff8080') : '#d8d0ff'; ctx.fillRect(bx, by, bw * (full ? (A.fullUntil - T) / clK().moon.full : A.moon), 5);
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = full ? '#ff6a6a' : '#cfc8ef'; ctx.fillText(full ? '만월' : '보름달', mx, by + 20);
    }
    // 이름 카드
    if (A.card) {
      const k = (T - A.card.t0) / A.card.dur;
      if (k >= 1) A.card = null;
      else {
        const al = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
        ctx.globalAlpha = al; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H * 0.36, W, 92);
        ctx.font = 'bold 42px serif'; ctx.fillStyle = '#f2e6e6'; ctx.strokeStyle = '#300008'; ctx.lineWidth = 5;
        ctx.strokeText(A.card.name, W / 2, H * 0.36 + 50); ctx.fillText(A.card.name, W / 2, H * 0.36 + 50);
        ctx.font = 'italic 17px serif'; ctx.fillStyle = '#d8a0a0'; ctx.fillText(A.card.sub, W / 2, H * 0.36 + 78);
        ctx.globalAlpha = 1;
      }
    }
    // 하얀 번쩍
    if (A.flashAt && T - A.flashAt < A.flashDur) { ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - (T - A.flashAt) / A.flashDur)})`; ctx.fillRect(0, 0, W, H); }
    if (A.redAt && T - A.redAt < 0.5) { ctx.fillStyle = `rgba(255,20,30,${0.55 * (1 - (T - A.redAt) / 0.5)})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  },
  flash(dur) { if (G.altar) { G.altar.flashAt = G.time; G.altar.flashDur = dur; } },
};
function altarSpdMul(u) { return G.altar && G.altar.fullUntil > G.time && (u.data.cultist || u.data.cultlead) ? 1 + clK().moon.spd : 1; }   // 만월: 이속 +20% (player.js moveToward)
function altarAtkMul(src) { return G.altar && src && src.data && G.altar.fullUntil > G.time && (src.data.cultist || src.data.cultlead) ? 1 + clK().moon.atk : 1; }   // 만월: 공격력 +30% (combat.js applyHit)

// ---------- 교주 AI ----------
function clLook(e, tx, ty) { e.face = faceFrom(tx - e.x, ty - e.y); }
function clResist(e, dt) {
  const m = clK().ccMul; e.kbT = 0;
  if (e.stunT > (e._st || 0) + 0.001) e.stunT = (e._st || 0) + (e.stunT - (e._st || 0)) * m;
  if (e.frozenT > (e._fz || 0) + 0.001) e.frozenT = (e._fz || 0) + (e.frozenT - (e._fz || 0)) * m;
  e._st = Math.max(0, e.stunT - dt); e._fz = Math.max(0, (e.frozenT || 0) - dt);
}
function clW(e, t) { return t * (e.clP2 ? clK().phase2.windMul : 1); }
function updateCultLead(e, dt) {
  const K = clK(), p = G.player, T = G.time;
  if (!e.ccd) { e.ccd = { swing: 0.8, chain: K.chain.first, brand: K.brand.first, drain: K.drain.first, shade: 0, pillar: K.pillar.first, sermon: K.sermon.first }; e.clBase = e.atk; e.clNear = 0; }
  if (e.clEnd) return clSuicideTick(e, dt);
  e.atk = e.clBase * (e.clBuffUntil > T ? 1 + K.drain.atk : 1);
  if (e.rootT > 0) e.rootT -= dt;
  if (!e.clP2 && !e.cact && e.hp <= e.maxHp * K.phase2.at) return clStartPhase2(e);
  if (!e.clP2 && e.cact && e.cact.k !== 'p2' && e.hp <= e.maxHp * K.phase2.at) { clEnd(e); return clStartPhase2(e); }
  if (e.cact) { clTick(e, dt); return; }
  if (p.dead) return;
  const cdm = e.clP2 ? K.phase2.cdMul : 1;
  for (const k in e.ccd) e.ccd[k] -= dt * chillMul(e) * armsAtkMul(e) / cdm;
  const d = dist(e, p);
  e.clNear = d <= K.shade.near ? e.clNear + dt : 0;
  clLook(e, p.x, p.y);
  if (e.ccd.shade <= 0 && e.clNear >= K.shade.stay) return clStartShade(e);
  if (e.ccd.drain <= 0) return clStartDrain(e, K.drain.dur, true);
  if (e.clP2 && e.ccd.sermon <= 0) return clStartSermon(e);
  if (e.clP2 && e.ccd.pillar <= 0) return clStartPillar(e);
  if (e.ccd.brand <= 0 && !p.clBrand) return clStartBrand(e);
  if (e.ccd.chain <= 0 && bindFree()) return clStartChain(e);
  if (e.ccd.swing <= 0 && d <= K.swing.trig) return clStartSwing(e);
  // 떠서 이동: 4~6칸 유지
  if (e.rootT > 0) return;
  const keep = (K.keep[0] + K.keep[1]) / 2;
  if (d < K.keep[0] || d > K.keep[1]) {
    const v = norm(e.x - p.x, e.y - p.y), tx = clamp(p.x + v.x * keep, 1, CFG.MAP_W - 1), ty = clamp(p.y + v.y * keep, 1, CFG.MAP_H - 1);
    moveToward(e, tx, ty, dt, 0.2); clLook(e, p.x, p.y);
  }
  wolfSeparate(e);
}
function clBegin(e, k, wind, extra) {
  e.cact = Object.assign({ k, t0: G.time, wind }, extra || {});
  e.curAtk = 'cl_' + k; e.atkSeq = (e.atkSeq || 0) + 1; e.atkFoe = G.player;
  e.windupMax = wind || 0.01; e.windupT = wind || 0;
  return e.cact;
}
function clEnd(e) {
  const a = e.cact;
  if (a && a.k === 'drain' && G.altar) G.altar.drainChain = -1;
  e.cact = null; e.windupT = 0; e.curAtk = null; e.anim = null; e.clFade = 0;
}
function clPose(e, key, f) { e.anim = { key, t0: G.time, dur: 1e9, fn: () => f || 0 }; }
function cultLeadCancel(e) {                             // 기절·빙결: 예고 중인 공격만 끊김 (흡수·전환·사라지기는 그대로)
  const a = e.cact; if (!a || e.clEnd) return;
  if (a.k === 'p2' || a.k === 'drain' || a.k === 'shade' || a.k === 'stagger' || a.fired) return;
  clEnd(e);
}

// 지팡이 쳐내기
function clStartSwing(e) {
  const S = clK().swing, w = clW(e, S.wind);
  e.ccd.swing = S.cd;
  clBegin(e, 'swing', w, { aim: { x: G.player.x, y: G.player.y }, hitAt: G.time + w });
  clPose(e, 'swing', 0);
}
// 사슬 주술: 원 3개(2페이즈 5개)가 0.3초 간격으로 플레이어 자리에 → 각 0.8초 뒤 사슬
function clStartChain(e) {
  const C = clK().chain, w = clW(e, C.wind);
  e.ccd.chain = C.cd;
  clBegin(e, 'chain', w, { hitAt: G.time + w, n: 0, max: e.clP2 ? C.n2 : C.n });
  clPose(e, 'chain', 0);
}
function clChainFire(m) {
  const C = clK().chain, p = G.player, A = G.altar;
  A.fx.push({ chainUp: true, x: m.x, y: m.y, t0: G.time, dur: 0.6 });
  SFX.play('shatter', 0.35);
  if (!p.dead && dist(p, m) <= C.r * clK().hit + 0.2) {
    const was = p.hp; applyHit(m.src, p, C.mult);
    if (p.hp < was && !(p.invulnT > 0) && bindFree() && !(p.rootT > 0)) { bindTake(m.src); p.rootT = C.bind; p.moveTarget = null; A.fx.push({ bound: true, t0: G.time, dur: C.bind }); G.delayed.push({ t: C.bind + 0.05, fn: () => bindDone(m.src) }); }
  }
}
// 달빛 낙인
function clStartBrand(e) {
  const B = clK().brand, w = clW(e, B.cast);
  e.ccd.brand = B.cd;
  clBegin(e, 'brand', w, { hitAt: G.time + w });
  clPose(e, 'cast', 0);
}
// 힘 흡수: 제단 앞으로 미끄러져 감 → drain (끊으면 휘청)
function clStartDrain(e, dur, breakable) {
  const D = clK().drain;
  e.ccd.drain = D.cd;
  clBegin(e, 'drain', 0, { ph: 'go', dur, breakable, goUntil: G.time + D.goMax });
  e.windupT = 0;
}
// 달그림자 이동
function clStartShade(e) {
  const S = clK().shade;
  e.ccd.shade = S.cd; e.clNear = 0;
  clBegin(e, 'shade', 0, { ph: 'out' });
  e.windupT = 0; clPose(e, 'vanish', 0);
  SFX.play('magic', 0.5);
}
// 2페이즈
function clStartPhase2(e) {
  const P = clK().phase2;
  e.clP2 = true; e.wolfInv = true;
  clBegin(e, 'p2', 0, { until: G.time + P.inv });
  e.windupT = 0;
  addText(e, '신기를 내놓아라!', '#ff3a4a', true, -(SPRITE_H[e.kind] || 260) - 10);
  SFX.play('roar', 0.8); G.shake = Math.max(G.shake || 0, 0.25); G.wolfVig = { t0: G.time, dur: 1.2 };
  e.ccd.pillar = Math.min(e.ccd.pillar, 4); e.ccd.sermon = Math.min(e.ccd.sermon, 6);
}
function clStartSermon(e) {
  const S = clK().sermon, w = clW(e, S.cast);
  e.ccd.sermon = S.cd;
  clBegin(e, 'sermon', w, { hitAt: G.time + w });
  clPose(e, 'cast', 0);
  SFX.play('magic', 0.7);
}
function clStartPillar(e) {
  const P = clK().pillar, T = G.time, A = G.altar;
  e.ccd.pillar = P.cd;
  // 아레나 한쪽 → 반대쪽 (평행한 3줄, 플레이어를 지나가게)
  const p = G.player, horiz = Math.random() < 0.5, dir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < P.n; i++) {
    const off = (i - (P.n - 1) / 2) * P.spacing;
    const a = horiz ? { x: dir > 0 ? 0.6 : CFG.MAP_W - 0.6, y: clamp(p.y + off, 0.8, CFG.MAP_H - 0.8) } : { x: clamp(p.x + off, 0.8, CFG.MAP_W - 0.8), y: dir > 0 ? 0.6 : CFG.MAP_H - 0.6 };
    const b = horiz ? { x: dir > 0 ? CFG.MAP_W - 0.6 : 0.6, y: a.y } : { x: a.x, y: dir > 0 ? CFG.MAP_H - 0.6 : 0.6 };
    A.cols.push({ a, b, x: a.x, y: a.y, r: P.r, t0: T + P.lead, dur: P.dur, tick: 0, every: P.tick, mult: P.mult, src: e, shown: T });
  }
  addText(e, '달빛이여', '#d8e0ff', false, -(SPRITE_H[e.kind] || 260));
  SFX.play('magic', 0.5);
}
function clTick(e, dt) {
  const K = clK(), a = e.cact, T = G.time, p = G.player, A = G.altar;
  if (a.k === 'swing') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; a.strikeT = T; a.until = T + K.swing.rec; e.windupT = 0; clPose(e, 'swing', 1);
        SFX.play('swing', 1); G.shake = Math.max(G.shake || 0, 0.1);
        for (const u of wolfTargets()) if (wolfInCone(e, u, a.aim, K.swing.r * K.hit, K.swing.arc)) {
          applyHit(e, u, K.swing.mult);
          if (u === p && !(p.invulnT > 0) && !p.blocking) { const v = norm(p.x - e.x, p.y - e.y); p.x += v.x * K.swing.kb * kbMul(p); p.y += v.y * K.swing.kb * kbMul(p); clampToMap(p); resolveObstacles(p, 0.35); }
        }
      }
    } else if (T >= a.until) clEnd(e);
    return;
  }
  if (a.k === 'chain') {
    const C = K.chain;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; clPose(e, 'chain', 1); SFX.play('stomp', 0.8); G.shake = Math.max(G.shake || 0, 0.1); a.nextAt = T; a.until = T + (a.max - 1) * C.gap + 0.4; }
      return;
    }
    while (a.n < a.max && T >= a.nextAt) {                // 원이 0.3초 간격으로 플레이어 자리에
      A.marks.push({ x: p.x, y: p.y, r: C.r, t0: T, at: T + C.delay, src: e });
      a.n++; a.nextAt += C.gap;
    }
    if (T >= a.until) clEnd(e);
    return;
  }
  if (a.k === 'brand') {
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) { a.fired = true; e.windupT = 0; a.until = T + 0.3; if (!p.dead) { p.clBrand = { at: T + K.brand.dur, t0: T, src: e }; SFX.play('magic', 0.8); addText(p, '낙인', '#d8d0ff', true, -80); } }
    } else if (T >= a.until) clEnd(e);
    return;
  }
  if (a.k === 'sermon') {
    const S = K.sermon;
    if (!a.fired) {
      e.windupT = Math.max(0, a.hitAt - T);
      if (T >= a.hitAt) {
        a.fired = true; e.windupT = 0; a.until = T + (S.rings - 1) * S.gap + 0.3;
        for (let i = 0; i < S.rings; i++) G.delayed.push({ t: i * S.gap, fn: () => { if (!e.dead && G.altar) { G.altar.rings.push({ x: e.x, y: e.y, t0: G.time, speed: S.speed, maxR: S.maxR, w: S.w, mult: S.mult, src: e, R: 0 }); SFX.play('warcry', 0.35); } } });
      }
    } else if (T >= a.until) clEnd(e);
    return;
  }
  if (a.k === 'shade') {
    const S = K.shade;
    if (a.ph === 'out') { e.clFade = clamp((T - a.t0) / S.fade, 0, 1); if (T >= a.t0 + S.fade) { a.ph = 'gone'; a.t1 = T; e.clHidden = true; spawnParticles(e.x, e.y, { n: 10, color: ['#2a1a2e', '#6a5a7a'], speed: 1.2, up: 2, size: 3, life: 0.6 }); } return; }
    if (a.ph === 'gone') {
      if (T >= a.t1 + S.gap) {
        let best = null;
        for (let t = 0; t < 30; t++) { const an = Math.random() * Math.PI * 2, r = rand(S.dist[0], S.dist[1]), x = p.x + Math.cos(an) * r, y = p.y + Math.sin(an) * r; if (x < 1 || y < 1 || x > CFG.MAP_W - 1 || y > CFG.MAP_H - 1) continue; best = { x, y }; break; }
        if (!best) best = { x: clamp(CFG.MAP_W - p.x, 1, CFG.MAP_W - 1), y: clamp(CFG.MAP_H - p.y, 1, CFG.MAP_H - 1) };
        e.x = best.x; e.y = best.y; resolveObstacles(e, 0.4); e.clHidden = false; a.ph = 'in'; a.t2 = T; clLook(e, p.x, p.y);
        spawnParticles(e.x, e.y, { n: 10, color: ['#2a1a2e', '#6a5a7a'], speed: 1.2, up: 2, size: 3, life: 0.6 });
      }
      return;
    }
    e.clFade = 1 - clamp((T - a.t2) / S.appear, 0, 1);    // 나타날 때 vanish 컷을 거꾸로
    if (T >= a.t2 + S.appear) clEnd(e);
    return;
  }
  if (a.k === 'drain') return clDrainTick(e, a, dt);
  if (a.k === 'stagger') { if (T >= a.until) { clEnd(e); e.clVuln = 0; } return; }
  if (a.k === 'p2') {
    if (T >= a.until) { e.wolfInv = false; clEnd(e); clStartDrain(e, K.phase2.drainDur, false); e.ccd.drain = K.drain.cd; }
    return;
  }
}
function clDrainTick(e, a, dt) {
  const K = clK(), D = K.drain, T = G.time, A = G.altar;
  if (a.ph === 'go') {                                    // 제단 앞으로 미끄러져 감 (빨리)
    const f = A.front;
    if (dist(e, f) > 0.4 && T < a.goUntil) { moveToward(e, f.x, f.y, dt * D.goSpd, 0.2); clLook(e, A.dog.x, A.dog.y); return; }
    a.ph = 'pull'; a.t1 = T; a.until = T + a.dur; a.hp0 = e.hp;
    clLook(e, A.dog.x, A.dog.y); clPose(e, 'drain', 0);
    A.drainChain = e.x < A.dog.x ? 0 : 2;                // 가까운 쪽 위 사슬 하나가 교주 손으로 팽팽하게
    SFX.play('magic', 0.8); addText(e, '신기를…', '#ff8a8a', false, -(SPRITE_H[e.kind] || 260));
    return;
  }
  // 무당 개 → 교주 붉은 알갱이
  if (Math.random() < dt * 30) spawnParticles(A.dog.x, A.dog.y, { n: 1, color: ['#ff3a4a', '#ffb0b0'], speed: 0.2, up: 0.6, z: 0.9, grav: 0, life: 0.6, toward: { x: e.x, y: e.y } });
  if (a.breakable && a.hp0 - e.hp >= e.maxHp * D.breakPct) {   // 끊김: 휘청 2초 (받는 피해 ×1.3)
    A.drainChain = -1;
    e.cact = { k: 'stagger', t0: T, until: T + D.stagger }; e.clVuln = T + D.stagger; e.windupT = 0;
    clPose(e, 'stagger', 0); addText(e, '!', '#ffe04a', true, -(SPRITE_H[e.kind] || 260)); SFX.play('shatter', 0.8);
    spawnParticles(e.x, e.y, { n: 12, color: ['#ff3a4a', '#ffd0d0'], speed: 2, up: 2.4, size: 3, life: 0.6 });
    return;
  }
  if (T >= a.until) {                                     // 성공: 최대 HP 8% + 10초 공격력 +20%
    const heal = Math.round(e.maxHp * D.heal); e.hp = Math.min(e.maxHp, e.hp + heal);
    addText(e, '+' + heal, '#6aff7a', true, -(SPRITE_H[e.kind] || 260) * 0.8);
    e.clBuffUntil = T + D.atkDur; SFX.play('kill', 0.7);
    addEffect({ type: 'ring', x: e.x, y: e.y, max: 0.6, color: '#ff2a3a', r: 1.6 });
    clEnd(e);
  }
}
// 광신도 호출 (교주 단계)
function clCallTick(dt) {
  const A = G.altar, C = clK().call;
  const lead = G.enemies.find(e => !e.dead && e.data.cultlead && !e.clEnd); if (!lead) return;
  const alive = G.enemies.filter(o => !o.dead && o.data.cultist).length;
  if (alive > 0) { A.callT = C.every; return; }
  A.callT = (A.callT == null ? C.every : A.callT) - dt;
  if (A.callT > 0) return;
  A.callT = C.every;
  for (let k = 0; k < Math.min(C.n, C.max - alive); k++) {
    const m = createEnemy('wolf_cultist', G.floor), side = Math.floor(Math.random() * 4);
    m.x = side === 0 ? 0.8 : side === 1 ? CFG.MAP_W - 0.8 : rand(1, CFG.MAP_W - 1);
    m.y = side === 2 ? 0.8 : side === 3 ? CFG.MAP_H - 0.8 : rand(1, CFG.MAP_H - 1);
    m.summon = true; G.enemies.push(m);
    addEffect({ type: 'puff', x: m.x, y: m.y, max: 0.5, color: '#7a1a22', r: 0.8 });
  }
  addText(lead, '달의 자식들이여!', '#ff6a6a', true, -(SPRITE_H[lead.kind] || 260));
}

// ---------- 자결 연출 (교주 HP 0) ----------
//  combat.js onDeath에서 부름: 죽지 않고 HP 1로 남아 연출 → 끝에 사라지고 땅을 기는 늑대 생성
function leadTrySuicide(u) {
  if (u.clEnd) { u.hp = 1; u.dead = false; return true; }
  const K = clK().suicide, T = G.time, A = G.altar;
  u.hp = 1; u.dead = false; u.wolfInv = true; u.stunT = 0; u.frozenT = 0; u.rootT = 0; u.clEnd = { t0: T, step: 0 }; u.cact = null; u.windupT = 0; u.curAtk = null; u.clFade = 0; u.clHidden = false;
  u.cine = { ph: 'suicide', t0: T }; G.cine = u;
  if (A) { A.drainChain = -1; A.marks = []; A.rings = []; A.cols = []; A.phase = 'suicide'; }
  G.player.clBrand = null;
  clPose(u, 'death', 0);
  // 광신도 전부 쓰러짐 (보상 없음)
  for (const o of G.enemies) if (o !== u && !o.dead) {
    if (o.data.horror) horrorDeath(o);
    o.dead = true; o.sac = null; o.cultInv = false;
    const D = SPRITE_ANIMS[o.kind] && SPRITE_ANIMS[o.kind].death;
    if (D && SPRITES[o.kind + '_death']) addEffect({ type: 'sheet', x: o.x, y: o.y, max: D.dur + 1.0, play: D.dur, kind: o.kind, anim: 'death', face: o.face });
    else addEffect({ type: 'puff', x: o.x, y: o.y, max: 0.6, color: '#5a1a22', r: 0.9 });
  }
  BGM.stop(); SFX.play('bossDie', 0.6);
  return true;
}
function clSuicideTick(e, dt) {
  const K = clK().suicide, T = G.time, t = T - e.clEnd.t0, A = G.altar, st = e.clEnd;
  if (A) A.dim = Math.min(1, t / 0.8);
  if (st.step === 0 && t >= K.kneel) { st.step = 1; clPose(e, 'death', 1); SFX.play('hurt', 1); SFX.play('roar', 0.5); A && A.fx.push({ stab: true, u: e, t0: T, dur: 0.5 }); G.shake = Math.max(G.shake || 0, 0.15); }
  if (st.step === 1 && t >= K.kneel + K.stab) { st.step = 2; clPose(e, 'death', 2); A && A.fx.push({ bloodFlow: true, from: { x: e.x, y: e.y }, t0: T, dur: K.flow }); }
  if (st.step === 2 && t >= K.kneel + K.stab + K.fall) { st.step = 3; clPose(e, 'death', 3); }
  const tChains = K.kneel + K.stab + K.flow;
  if (st.step === 3 && t >= tChains) { st.step = 4; st.chainAt = T; if (A) A.dogShakeUntil = T + K.chainGap * 4 + 0.6; SFX.play('hurt', 0.8); }
  if (st.step === 4) {
    const n = Math.floor((T - st.chainAt) / K.chainGap);
    if (A) for (let i = 0; i < 4; i++) if (i < n && A.chains[i]) {
      A.chains[i] = false; G.shake = Math.max(G.shake || 0, 0.2); SFX.play('shatter', 0.8);
      const s = MoonAltar.chainEnd(i); spawnParticles(A.dog.x, A.dog.y, { n: 8, color: ['#7a5a3a', '#a07a4a'], speed: 2, up: 2, size: 3, life: 0.5 });
    }
    if (n >= 4) { st.step = 5; st.darkAt = T; }
  }
  if (st.step === 5) {
    const k = clamp((T - st.darkAt) / K.dark, 0, 1); if (A) A.dogDark = k;
    if (k >= 1) {
      st.step = 6;
      MoonAltar.flash(0.15);
      // 교주 시체는 남았다가 서서히 사라짐
      addEffect({ type: 'sheet', x: e.x, y: e.y, max: 0.1 + K.corpse, play: 0.1, kind: e.kind, anim: 'death', face: e.face, fade: 1.2, pad: true });
      e.dead = true; e.wolfInv = false; e.clEnd = null;
      if (G.cine === e) G.cine = null; e.cine = null;
      if (A) { A.dogDark = 0; A.dogHidden = true; A.dim = 0; }
      crawlerSpawn(A);
    }
  }
}

// ---------- 교주 그리기 ----------
function cultLeadMotion(u, mt) {
  const T = G.time, a = u.cact;
  if (!u.clEnd) mt.dy -= 3 + Math.sin(T * 2.4 + (u.id || 0)) * 3;   // 떠서 이동: 위아래 흔들림
  if (a && !a.fired && (a.k === 'swing' || a.k === 'chain' || a.k === 'brand' || a.k === 'sermon')) { const k = clamp((T - a.t0) / Math.max(0.05, a.wind), 0, 1); mt.dx -= 6 * k; mt.dx += Math.sin(T * 55) * 1; }
  if (a && a.strikeT && T - a.strikeT < 0.26) { const t = T - a.strikeT; mt.dx += 14 * (t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.2); }
  if (u.clP2 && !u.clEnd) mt.glow = '#c0101e';
  if (a && a.k === 'stagger') { const k = (T - a.t0) / (a.until - a.t0); mt.rot = (mt.rot || 0) + Math.sin(k * Math.PI * 6) * 0.06 * (1 - k); }
}
function cultLeadAlpha(u) { return u.clHidden ? 0 : 1 - 0.85 * (u.clFade || 0); }
// 바닥 (MoonAltar.drawGround에서): 쳐내기 부채꼴 · 사슬 원 · 낙인 남은 시간 원 · 설교 고리 · 달빛 기둥 경로·기둥
function clDrawGround(ctx) {
  const A = G.altar, K = clK(), T = G.time, p = G.player;
  for (const e of G.enemies) {
    if (e.dead || !e.data.cultlead || !e.cact) continue;
    const a = e.cact, red = al => `rgba(220,20,36,${al})`;
    if (a.k === 'swing' && !a.fired) { const k = clamp((T - a.t0) / a.wind, 0, 1); wolfCone(ctx, e, a.aim, K.swing.r, K.swing.arc, red(0.1 + 0.15 * k), red(0.8)); wolfCone(ctx, e, a.aim, K.swing.r * k, K.swing.arc, red(0.24), null); }
  }
  for (const m of A.marks) { const k = clamp((T - m.t0) / (m.at - m.t0), 0, 1); isoEllipse(ctx, m.x, m.y, m.r, 'rgba(120,90,60,0.15)', 'rgba(200,160,110,0.85)', 2.5); isoEllipse(ctx, m.x, m.y, m.r * k, 'rgba(170,120,70,0.32)'); }
  if (p.clBrand) {                                       // 낙인 폭발 범위 (플레이어 따라다님)
    const k = clamp((T - p.clBrand.t0) / (p.clBrand.at - p.clBrand.t0), 0, 1);
    isoEllipse(ctx, p.x, p.y, K.brand.r, 'rgba(200,190,255,0.08)', `rgba(220,210,255,${0.5 + 0.4 * k})`, 2);
    isoEllipse(ctx, p.x, p.y, K.brand.r * k, 'rgba(200,190,255,0.2)');
  }
  for (const r of A.rings) {                              // 피의 설교: 퍼지는 붉은 고리 (두께 0.5칸)
    const R = Math.max(0.05, (T - r.t0) * r.speed);
    isoEllipse(ctx, r.x, r.y, R + r.w / 2, null, 'rgba(255,40,50,0.9)', 3); isoEllipse(ctx, r.x, r.y, Math.max(0.05, R - r.w / 2), null, 'rgba(160,10,20,0.7)', 2);
  }
  for (const c of A.cols) {                               // 달빛 기둥: 지나갈 경로(흐린 선) + 바닥 원
    const s0 = ISO.toScreen(c.a.x, c.a.y), s1 = ISO.toScreen(c.b.x, c.b.y);
    ctx.save(); ctx.strokeStyle = 'rgba(210,220,255,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke(); ctx.restore();
    if (T >= c.t0) isoEllipse(ctx, c.x, c.y, c.r, 'rgba(210,220,255,0.25)', 'rgba(230,235,255,0.85)', 2);
  }
}
// 위 (render.js frame): 달빛 기둥 빛 · 사슬 솟음 · 낙인 표시 · 폭발 · 자결 찌르기 섬광 · 피 흐름
function drawCultLeadTop(ctx) {
  const A = G.altar; if (!A) return;
  const T = G.time, p = G.player, K = clK();
  for (const c of A.cols) {
    if (T < c.t0) continue;
    const s = ISO.toScreen(c.x, c.y), cp = CFG.TILE_W / Math.SQRT2, w = c.r * cp;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(s.x - w, 0, s.x + w, 0); g.addColorStop(0, 'rgba(200,210,255,0)'); g.addColorStop(0.5, 'rgba(225,232,255,0.42)'); g.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = g; ctx.fillRect(s.x - w, s.y - 420, w * 2, 420); ctx.restore();
  }
  for (const e of G.enemies) {                           // 흡수 중 붉은 사슬 (교주 손 → 제단 기둥 방향 대신 무당 개)
    if (e.dead || !e.data.cultlead || !e.cact || e.cact.k !== 'drain' || e.cact.ph !== 'pull') continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 260, base = SPRITES[e.kind], k = base ? H / base.height : 1;
    const d = ISO.toScreen(A.dog.x, A.dog.y), dy = d.y - 50;
    const handX = s.x + e.face * (14 - 160) * k, handY = s.y - (300 - 177) * k;   // drain.png 사슬 끝: 원본 x≈28, y≈355 (640칸) → 320칸 x≈14, y≈177, 바닥선 300
    ctx.save(); ctx.lineCap = 'round';
    for (const [w, col] of [[6, 'rgba(60,0,8,0.6)'], [3, '#b02030']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(d.x, dy); ctx.stroke(); }
    ctx.restore();
  }
  if (p.clBrand && !p.dead) {                             // 머리 위 초승달 낙인 + 남은 시간 원
    const s = ISO.toScreen(p.x, p.y), y = s.y - 96, k = clamp((p.clBrand.at - T) / K.brand.dur, 0, 1);
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(s.x, y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#d8d0ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, y, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    ctx.fillStyle = '#e8e0ff'; ctx.beginPath(); ctx.arc(s.x, y, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3a3050'; ctx.beginPath(); ctx.arc(s.x + 4, y - 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const f of A.fx) {
    const k = clamp((T - f.t0) / f.dur, 0, 1);
    if (f.chainUp) {                                       // 바닥에서 사슬이 솟음
      const s = ISO.toScreen(f.x, f.y), h = 70 * (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7);
      ctx.save(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { const ox = (i - 1) * 12; ctx.beginPath(); for (let j = 0; j <= 6; j++) { const y = s.y - h * j / 6, x = s.x + ox + Math.sin(j * 1.3 + i) * 4; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      ctx.restore();
    } else if (f.bound && !p.dead) {                       // 묶임: 플레이어 발밑 사슬 고리
      isoEllipse(ctx, p.x, p.y, 0.5, null, '#a07a4a', 3);
    } else if (f.boom) {
      ctx.save(); ctx.globalAlpha = 1 - k; isoEllipse(ctx, f.x, f.y, f.r * (0.6 + 0.4 * k), 'rgba(220,210,255,0.35)', 'rgba(240,235,255,0.9)', 3); ctx.restore();
    } else if (f.stab && !f.u.dead) {                      // 가슴에서 붉은 섬광
      const s = ISO.toScreen(f.u.x, f.u.y), H = SPRITE_H[f.u.kind] || 260;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const y = s.y - H * 0.45;
      const g = ctx.createRadialGradient(s.x, y, 0, s.x, y, 60); g.addColorStop(0, `rgba(255,40,40,${0.9 * (1 - k)})`); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, y, 60, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (f.bloodFlow) {                              // 교주 → 제단: 사슬을 타고 흐르는 붉은 알갱이 줄
      const a = ISO.toScreen(f.from.x, f.from.y), b = ISO.toScreen(A.dog.x, A.dog.y);
      ctx.save(); ctx.fillStyle = '#d01a2a';
      for (let i = 0; i < 14; i++) { const q = ((i / 14) + (T - f.t0) * 0.9) % 1; if (q > k + 0.05) continue; const x = a.x + (b.x - a.x) * q, y = a.y - 20 + (b.y - 50 - a.y + 20) * q - Math.sin(q * Math.PI) * 30; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
}
function cultLeadThreat(e, p) {
  const a = e.cact, K = clK(), T = G.time, A = G.altar;
  if (a && a.k === 'swing' && !a.fired && wolfInCone(e, p, a.aim, K.swing.r + 0.4, K.swing.arc)) return { kind: 'melee', src: e, eta: a.hitAt - T };
  if (A) for (const m of A.marks) if (dist(p, m) <= m.r + 0.4) return { kind: 'aoe', src: m, away: m, eta: Math.max(0.05, m.at - T) };
  return null;
}
