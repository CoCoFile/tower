// ============================================================
// cocoon.js — 41~60층 설치형 몹 "살점 고치" (wolf_cocoon, 2026-12-18)
//  바닥에 붙은 살점 알. 움직이지도 공격하지도 않고, 시간이 지나면 괴생명체(wolf_horror)가 부화함. 그 전에 깨면 막음
//  → "먼저 고치를 깰지, 눈앞의 적을 잡을지" 고르게 만드는 시간 압박 장치
//  대기: base 맥박 + 안쪽 촉수 실루엣 밝아졌다 어두워짐 / 부화 3초 전: 빠른 맥박·좌우 흔들림·붉은 "!" / 부화: hatch 시트, 2~3컷에서 괴생명체 등장
//  깨짐: destroy 시트, "저지!" / 머리 위: HP 바 + 부화까지 남은 시간 바 (3초 이하 깜빡임)
//  넉백·기절·둔화·끌어당기기 면역 (매 프레임 자리·상태를 되돌림). 눈알 사제 버프·피의 대사제 흡수 대상 아님
//  수치는 config.js ENEMIES.wolf_cocoon.cocoon 한곳. 그림은 assets.js SPRITE_ANIMS.wolf_cocoon (도트화 tools/cocoon_sheets.py)
// ============================================================
function cocoonK() { return ENEMIES.wolf_cocoon.cocoon; }
function cocoonLeft(e) { return Math.max(0, e.hatchAt - G.time); }

// 층 시작 배치 (main.js): 플레이어 시작 자리에서 4칸 이상, 서로 3칸 이상
function cocoonPlace(p) {
  const K = cocoonK(), cs = G.enemies.filter(e => e.data.cocoon);
  const placed = [];
  for (const e of cs) {
    let best = null, bestScore = -1;
    for (let t = 0; t < 60; t++) {
      const x = rand(1.2, CFG.MAP_W - 1.2), y = rand(1.2, CFG.MAP_H - 1.2), q = { x, y };
      if (G.map && G.map.obstacles.some(o => o.r > 0 && Math.hypot(o.x - x, o.y - y) < o.r + 0.6)) continue;
      if (G.stairs && Math.hypot(G.stairs.x - x, G.stairs.y - y) < 1.5) continue;
      const dp = dist(q, p), dc = placed.length ? Math.min(...placed.map(o => dist(o, q))) : 99;
      if (dp >= K.fromPlayer && dc >= K.apart) { best = q; break; }
      const sc = Math.min(dp / K.fromPlayer, dc / K.apart); if (sc > bestScore) { bestScore = sc; best = q; }
    }
    e.x = best.x; e.y = best.y; placed.push(best);
    cocoonInit(e);
  }
}
function cocoonInit(e) {
  const K = cocoonK();
  e.home = { x: e.x, y: e.y };
  e.hatchAt = G.time + K.hatch + Math.random() * K.jitter;   // 고치마다 0~3초 어긋나게
  e.hatchMax = e.hatchAt - G.time;
  e.face = Math.random() < 0.5 ? 1 : -1;
}
function updateCocoon(e, dt) {
  const K = cocoonK(), T = G.time;
  if (!e.home) cocoonInit(e);                           // 층 시작 말고 다른 데서 생긴 고치
  e.x = e.home.x; e.y = e.home.y;                       // 설치물: 밀림·끌림·기절·둔화 무시
  e.kbT = 0; e.stunT = 0; e.slowT = 0; e.rootT = 0; e.windupT = 0; e.eyeBuffT = 0;
  if (!e.warned && T >= e.hatchAt - K.warn) { e.warned = true; SFX.play('magic', 0.35); }
  if (T >= e.hatchAt) cocoonHatch(e);
}
// 부화: hatch 시트 재생, 2~3컷 무렵 괴생명체 등장 (기존 등장 연출 spawn), 빈 껍질 2초 → 사라짐
function cocoonHatch(e) {
  const K = cocoonK(), A = SPRITE_ANIMS.wolf_cocoon.hatch;
  e.dead = true; e.hatched = true;
  if (G.player.target === e) G.player.target = null;
  addEffect({ type: 'sheet', x: e.x, y: e.y, max: A.dur + K.shell + 1.0, play: A.dur, kind: e.kind, anim: 'hatch', face: e.face, fade: 1.0 });
  SFX.play('shatter', 0.4);
  G.delayed.push({ t: A.dur * 2 / 6, fn: () => {         // 2컷: 위가 찢어지며 촉수가 솟음
    spawnParticles(e.x, e.y, { n: 12, color: ['#b0182a', '#e08a8a', '#5a0a1a'], speed: 2.2, up: 3.2, z: 0.8, size: 3, life: 0.7 });
    G.shake = Math.max(G.shake || 0, 0.1); SFX.play('hit', 0.7);
    const h = createEnemy(K.into, G.floor);
    h.x = e.x + 0.15; h.y = e.y + 0.25; h.face = e.face;
    h.spawnT = h.data.spawnDur; h.cultInv = true; h.summon = true;
    G.enemies.push(h);
    SFX.play('roar', 0.45);
  } });
}
// 맞을 때 (combat.js applyHit): 살점 파편 3~4개 + 철퍽
function cocoonOnHit(e) {
  spawnParticles(e.x, e.y, { n: 3 + (Math.random() < 0.5 ? 1 : 0), color: ['#b0182a', '#d06a6a', '#5a0a1a'], speed: 1.6, up: 2, z: 0.5, size: 2, life: 0.4 });
  SFX.play('squish', 0.8);
}
// 깨짐 (combat.js onDeath): destroy 시트, 납작한 덩어리 2초 → 사라짐, "저지!"
function cocoonDeath(e) {
  const K = cocoonK(), A = SPRITE_ANIMS.wolf_cocoon.destroy;
  addEffect({ type: 'sheet', x: e.x, y: e.y, max: A.dur + K.shell + 1.0, play: A.dur, kind: e.kind, anim: 'destroy', face: e.face, fade: 1.0 });
  spawnParticles(e.x, e.y, { n: 12, color: ['#b0182a', '#d06a6a', '#5a0a1a', '#3a0610'], speed: 2.6, up: 2.8, z: 0.6, size: 3, life: 0.6 });
  G.shake = Math.max(G.shake || 0, 0.05); SFX.play('squish', 1); SFX.play('kill', 0.5);
  addText(e, '저지!', '#ffd23f', true, -(SPRITE_H[e.kind] || 80) - 26);
}

// ---------- 그리기 ----------
// render_unit.js: 대기 맥박(1.2초 주기, 1~3%) · 부화 3초 전 빠른 맥박(0.4초)·좌우 흔들림
function cocoonMotion(u, mt) {
  const K = cocoonK(), T = G.time, left = u.hatchAt - T, soon = left <= K.warn;
  const per = soon ? K.pulseFast : K.pulse, ph = Math.sin((T + (u.id || 0) * 0.37) / per * Math.PI * 2);
  const amp = K.pulseAmp[0] + (K.pulseAmp[1] - K.pulseAmp[0]) * (0.5 + 0.5 * ph);
  mt.sx *= 1 + amp * 0.6; mt.sy *= 1 + amp;
  if (soon) mt.rot = (mt.rot || 0) + Math.sin(T * 22) * 0.05 * (1 - left / K.warn * 0.5);
}
// 위 (render.js): 안쪽 촉수 실루엣 빛 · 부화 3초 전 붉은 "!" · 남은 시간 바 (HP 바 아래)
function drawCocoonTop(ctx) {
  const K = cocoonK(), T = G.time;
  for (const e of G.enemies) {
    if (e.dead || !e.data.cocoon || !e.hatchAt) continue;
    const s = ISO.toScreen(e.x, e.y), H = SPRITE_H[e.kind] || 80, left = cocoonLeft(e), soon = left <= K.warn;
    const per = soon ? K.pulseFast : K.pulse, glow = 0.5 + 0.5 * Math.sin((T + (e.id || 0) * 0.37) / per * Math.PI * 2);
    // 안쪽 촉수 실루엣이 은은하게 밝아졌다 어두워짐 (알 윗부분에 붉은 빛)
    const cx = s.x, cy = s.y - H * 0.62, r = H * 0.3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,70,60,${(soon ? 0.32 : 0.16) * glow})`); g.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,110,100,${(soon ? 0.4 : 0.18) * glow})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {                        // 꿈틀대는 촉수 그림자
      const ox = (i - 1) * r * 0.45; ctx.beginPath(); ctx.moveTo(cx + ox, cy + r * 0.5);
      for (let k = 1; k <= 6; k++) ctx.lineTo(cx + ox + Math.sin(T * 3 + i * 2 + k) * 3, cy + r * 0.5 - k * r * 0.17);
      ctx.stroke();
    }
    ctx.restore();
    const headY = s.y - H - 6;                          // render_unit.js HP 바와 같은 높이
    if (soon) {                                          // 붉은 "!"
      ctx.save(); ctx.fillStyle = '#ff3a3a'; ctx.strokeStyle = '#1a0006'; ctx.lineWidth = 3; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      const y = headY - 12 + Math.sin(T * 12) * 2; ctx.strokeText('!', s.x, y); ctx.fillText('!', s.x, y); ctx.restore();
    }
    // 남은 시간 바: HP 바(headY) 바로 아래, 붉은색, 줄어듦, 3초 이하 깜빡임
    const bw = 34, k = clamp(left / (e.hatchMax || 1), 0, 1);
    if (!soon || Math.floor(T * 8) % 2 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s.x - bw / 2 - 1, headY + 6, bw + 2, 4);
      ctx.fillStyle = soon ? '#ff5040' : '#b01828'; ctx.fillRect(s.x - bw / 2, headY + 7, bw * k, 2);
    }
  }
}
