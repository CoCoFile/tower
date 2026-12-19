// ============================================================
// moonfloor.js — 41~59층 구역 기믹 "보름달" (보스 층 45·50·55는 전장 기믹, 60층 달의 제단은 cultlead.js)
//  적이 남아 있는 동안 화면 위 달 게이지가 참 (41층 60초 → 59층 45초). 80%에 경고, 가득 차면 만월:
//  남은 적 공격·이동 +25%, 붉은 눈, 화면 가장자리 붉게. 다 잡으면 달이 서서히 기움
//  달빛 기둥 1개(51층~ 2개)가 맵을 떠다님: 안의 늑대 몹은 회복·공격↑, 플레이어가 서 있으면 게이지 -60%
//  수치는 config.js CFG.MOON_FLOOR. 그리기: render.js (바닥·위층·어둠 구멍), render_unit.js (하얀 테두리·붉은 눈)
// ============================================================
function moonFloorOn() {
  const C = CFG.MOON_FLOOR, n = G.floor;
  return !!(G.map && n >= C.from && n <= C.to && !G.map.arena && G.map.theme === 'temple' && !G.rescue);
}
function moonFloorLive() { return !!(G.mf && G.mf.floor === G.floor); }
function moonFloorFull() { return moonFloorLive() && G.mf.full && !G.mf.end; }
function moonWolf(e) { return e.team === 'enemy' && e.kind && e.kind.startsWith('wolf_') && !e.data.cocoon && !e.data.boss && e.kind !== 'wolf_eyespore'; }
function moonFloorAtkMul(src) {                       // combat.js applyHit
  if (!moonFloorLive() || !src || src.team !== 'enemy' || G.mf.end) return 1;
  const C = CFG.MOON_FLOOR;
  return 1 + (G.mf.full ? C.full.atk : 0) + (src.mfIn ? C.pillar.atk : 0);
}
function moonSpdMul(u) { return u.team === 'enemy' && moonFloorFull() ? 1 + CFG.MOON_FLOOR.full.spd : 1; }   // player.js moveToward

function moonFloorInit() {
  const C = CFG.MOON_FLOOR, P = C.pillar, W = CFG.MAP_W, H = CFG.MAP_H, p = G.player, obs = G.map.obstacles;
  const n = G.floor >= P.at2 ? P.n[1] : P.n[0], pillars = [];
  for (let tries = 0; tries < 300 && pillars.length < n; tries++) {
    const q = { x: rand(P.r + 0.5, W - P.r - 0.5), y: rand(P.r + 0.5, H - P.r - 0.5) };
    if (p && dist(p, q) < 3.5) continue;
    if (pillars.some(o => dist(o, q) < 4)) continue;
    if (obs.some(o => o.r > 0 && Math.hypot(o.x - q.x, o.y - q.y) < o.r + 0.6)) continue;
    const a = rand(0, Math.PI * 2);
    pillars.push({ x: q.x, y: q.y, r: P.r, vx: Math.cos(a), vy: Math.sin(a), seed: Math.random() * 9 });
  }
  G.mf = { floor: G.floor, v: 0, full: false, warned: false, end: false, pillars, edge: 0, inP: false, fade: 0, fullT: 0 };
}
function moonPillarMove(pl, dt) {
  const P = CFG.MOON_FLOOR.pillar, W = CFG.MAP_W, H = CFG.MAP_H, m = 0.9;
  pl.x += pl.vx * P.spd * dt; pl.y += pl.vy * P.spd * dt;
  if (pl.x < m) { pl.x = m; pl.vx = Math.abs(pl.vx); } else if (pl.x > W - m) { pl.x = W - m; pl.vx = -Math.abs(pl.vx); }   // 벽: 방향 바꿈
  if (pl.y < m) { pl.y = m; pl.vy = Math.abs(pl.vy); } else if (pl.y > H - m) { pl.y = H - m; pl.vy = -Math.abs(pl.vy); }
  for (const o of G.map.obstacles) {                     // 장애물: 튕김
    if (!(o.r > 0)) continue;
    const d = norm(pl.x - o.x, pl.y - o.y), R = o.r + 0.45;
    if (d.l >= R || d.l < 1e-4) continue;
    const dot = pl.vx * d.x + pl.vy * d.y;
    if (dot < 0) { pl.vx -= 2 * dot * d.x; pl.vy -= 2 * dot * d.y; }
    pl.x = o.x + d.x * R; pl.y = o.y + d.y * R;
  }
}

function updateMoonFloor(dt) {
  if (G.state !== 'play' || !moonFloorOn()) return;
  if (!moonFloorLive()) moonFloorInit();
  const C = CFG.MOON_FLOOR, P = C.pillar, M = G.mf, p = G.player, T = G.time;
  for (const pl of M.pillars) moonPillarMove(pl, dt);
  const alive = G.enemies.some(e => !e.dead && !e.data.totem);
  if (!alive) {                                          // 다 잡음: 달이 서서히 기움
    if (!M.end) { M.end = true; for (const e of G.enemies) e.mfIn = false; }
    M.v = Math.max(0, M.v - dt / 4); M.edge = Math.max(0, M.edge - dt / 1.5); M.fade = Math.max(0, M.fade - dt / 3);
    return;
  }
  M.fade = Math.min(1, M.fade + dt / 1.5);
  M.inP = !p.dead && M.pillars.some(pl => dist(pl, p) <= pl.r);
  if (!M.full) {
    const fill = C.fill[0] + (C.fill[1] - C.fill[0]) * clamp((G.floor - C.from) / Math.max(1, C.to - C.from), 0, 1);
    M.v = Math.min(1, M.v + dt / fill * (M.inP ? 1 - P.slow : 1));
    if (!M.warned && M.v >= C.warnAt) { M.warned = true; SFX.play('bell', 0.9); }
    if (M.v >= 1) {                                      // 만월
      M.full = true; M.fullT = T;
      SFX.play('howl', 1); G.shake = Math.max(G.shake || 0, 0.3);
      HUD.banner('만월', '남은 적의 공격·이동이 빨라진다');
    }
  } else M.edge = Math.min(1, M.edge + dt / 1.2);
  for (const e of G.enemies) {                          // 달빛 기둥 안 늑대 몹: 회복 + 공격↑ (하얀 테두리)
    if (e.dead) { e.mfIn = false; continue; }
    e.mfIn = moonWolf(e) && M.pillars.some(pl => dist(pl, e) <= pl.r);
    if (!e.mfIn || e.hp >= e.maxHp) continue;
    const h = Math.min(e.maxHp - e.hp, e.maxHp * P.heal * (M.full ? P.fullHeal : 1) * dt);
    e.hp += h; e.mfHeal = (e.mfHeal || 0) + h;
    if (!(e.mfHealT > T)) { e.mfHealT = T + 1; if (e.mfHeal >= 1) addText(e, '+' + Math.round(e.mfHeal), '#e8f0ff'); e.mfHeal = 0; }
  }
}

// ---------- 그리기 ----------
function moonPillarCol(M) { return M.full ? '255,70,70' : '225,235,255'; }
function drawMoonFloorGround(ctx) {
  if (!moonFloorLive() || !moonFloorOn()) return;
  const M = G.mf, T = G.time, col = moonPillarCol(M);
  for (const pl of M.pillars) {
    const a = M.fade;
    isoEllipse(ctx, pl.x, pl.y, pl.r, `rgba(${col},${(0.09 + 0.03 * Math.sin(T * 2 + pl.seed)) * a})`, `rgba(${col},${0.3 * a})`, 1.5);
    isoEllipse(ctx, pl.x, pl.y, pl.r * (0.55 + 0.1 * Math.sin(T * 1.7 + pl.seed)), null, `rgba(${col},${0.15 * a})`, 1);
  }
}
function drawMoonFloorTop(ctx) {
  if (!moonFloorLive() || !moonFloorOn()) return;
  const M = G.mf, T = G.time, col = moonPillarCol(M);
  // 달빛 기둥: 위에서 내려오는 아주 옅은 원기둥
  for (const pl of M.pillars) {
    const s = ISO.toScreen(pl.x, pl.y), rx = pl.r * CFG.TILE_W / Math.SQRT2, ry = pl.r * CFG.TILE_H / Math.SQRT2, top = s.y - 900;
    ctx.save(); ctx.globalAlpha = M.fade;
    const g = ctx.createLinearGradient(0, top, 0, s.y);
    g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.7, `rgba(${col},0.07)`); g.addColorStop(1, `rgba(${col},0.13)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s.x - rx, top); ctx.lineTo(s.x - rx, s.y); ctx.ellipse(s.x, s.y, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(s.x + rx, top); ctx.closePath(); ctx.fill();
    const g2 = ctx.createLinearGradient(s.x - rx, 0, s.x + rx, 0);   // 가운데 밝은 줄기
    g2.addColorStop(0, `rgba(${col},0)`); g2.addColorStop(0.5, `rgba(${col},0.06)`); g2.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g2; ctx.fillRect(s.x - rx * 0.6, top, rx * 1.2, s.y - top);
    for (let i = 0; i < 5; i++) {                       // 떠오르는 빛 알갱이
      const k = (T * 0.25 + i / 5 + pl.seed) % 1, x = s.x + Math.sin(i * 2.1 + pl.seed) * rx * 0.7, y = s.y - k * 220;
      ctx.fillStyle = `rgba(${col},${0.5 * (1 - k)})`; ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.restore();
  }
  // 화면 공간: 만월 가장자리 + 달 게이지
  const cv = ctx.canvas, W = cv.width, H = cv.height;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (M.edge > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.max(W, H) * 0.72);
    g.addColorStop(0, 'rgba(130,0,14,0)'); g.addColorStop(1, `rgba(130,0,14,${(0.32 + 0.06 * Math.sin(T * 2)) * M.edge})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (M.fade > 0 || M.v > 0) {
    const mx = W / 2, my = 52, mr = 20, v = M.v, a = Math.max(M.fade, M.end ? M.v : 0);
    let rgb;
    if (M.full) rgb = [214, 60, 56];
    else if (v < 0.8) { const t = v / 0.8; rgb = [232 + 23 * t, 236 - 16 * t, 255 - 135 * t]; }
    else { const t = (v - 0.8) / 0.2; rgb = [255 - 20 * t, 220 - 90 * t, 120 - 40 * t]; }
    const c = rgb.map(x => Math.round(clamp(x, 0, 255))).join(',');
    const blink = !M.full && v >= CFG.MOON_FLOOR.warnAt ? 0.55 + 0.45 * Math.abs(Math.sin(T * 6)) : 1;
    ctx.globalAlpha = a;
    const glow = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.3);
    glow.addColorStop(0, `rgba(${c},${0.35 * blink})`); glow.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr * 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,30,0.75)'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();   // 이지러진 부분
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.clip();   // 차오르는 달: 왼쪽에서 오른쪽으로 밝아짐
    ctx.globalAlpha = a * blink; ctx.fillStyle = `rgb(${c})`;
    ctx.beginPath(); ctx.arc(mx, my, mr, Math.PI / 2, Math.PI * 1.5, false); ctx.ellipse(mx, my, Math.abs(1 - 2 * Math.min(1, v)) * mr, mr, 0, -Math.PI / 2, Math.PI / 2, v < 0.5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (const [dx, dy, r] of [[-6, -4, 4], [5, 4, 3], [2, -8, 2.5]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = a;
    if (M.inP && !M.full) { ctx.strokeStyle = `rgba(255,255,255,${0.6 + 0.3 * Math.sin(T * 5)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, mr + 4, 0, Math.PI * 2); ctx.stroke(); }   // 기둥 안: 게이지 느려짐
    const bw = 90, bx = mx - bw / 2, by = my + mr + 9;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 8);
    ctx.fillStyle = M.full ? (Math.floor(T * 4) % 2 ? '#ff3a3a' : '#ff7070') : `rgb(${c})`; ctx.fillRect(bx, by, bw * v, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx + bw * CFG.MOON_FLOOR.warnAt, by - 1, 1, 6);
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = M.full ? '#ff6a6a' : '#d8d4ec';
    ctx.fillText(M.full ? '만월' : M.inP ? '보름달 · 달빛 속' : '보름달', mx, by + 18);
  }
  ctx.restore();
}
