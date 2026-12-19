// ============================================================
// arena.js — 보스 전장 기믹 (5·10·15·25·30·35층)
//  층마다 레이드형 1개 + 탄막·코스형 1개. 수치는 config.js ARENA_CFG
//  장판은 G.hazards에 shape를 달아 넣음 → 오토가 findThreat(arenaThreat)로 피함
//   half   반쪽 장판(직선 한쪽)      ring  퍼지는 충격파 고리(틈으로 피함)
//   lanes  돌격대 줄(띠 사이로 피함)  line  맵을 가로지르는 베기선
//   cover  엄폐(장애물 뒤로 숨기)     safe  안전지대만 빼고 전부
//   beam   두 샤먼 사이 광선
//  45·50·55층 (늑대 교단) 패턴은 arena_wolf.js: sweep 불꽃 사슬 회전, ccage 사슬 감옥, flood 피의 홍수, hcage 철창
// ============================================================
const ARENA_OF = { herolair: 'hero', boss: 'altar', lair: 'den', warcamp: 'warcamp', swamplair: 'shrine', hunterlair: 'hunt', grovelair: 'moon', wolflair: 'chain', bloodlair: 'blood', tanglelair: 'cage' };
const ARENA_BOSS = { altar: 'goblin_shaman', den: 'hobgoblin', warcamp: 'hobgoblin', shrine: 'lizard_assassin_boss', hunt: 'lizard_hunter_boss', moon: 'lizard_druid_boss', chain: 'wolf_berserker_boss', blood: 'wolf_blood_priestess', cage: 'wolf_tangled_boss' };
const COVER_TYPES = new Set(['barricade', 'rockpillar', 'deadtree', 'mossrock', 'bigrock', 'rock', 'stump', 'runestone', 'moonstone', 'lantern', 'ruinpillar', 'tent', 'wardrum', 'tree', 'stalagmite']);

function arenaFree(e) {
  return e && !e.dead && !(e.windupT > 0) && !e.dive && !e.stl && !e.leap && !(e.lungeT > 0) && !(e.stunT > 0) && !(e.frozenT > 0) && !(e.chanT > 0) && !e.hidden && !e.submerged && !(e.roarAnimT > 0)
    && !e.wact && !e.bact && !e.tact && !(e.arRestT > 0);   // 45·50·55층 보스: 자기 기술 중이거나 전장 시전 직후 1초는 시전 안 함
}
function arenaCast(e, dur, text, color) {
  e.chanT = dur; e.chanMax = dur; e.chanCol = color || '#ffd23f';
  addText(e, text, color || '#ffd23f', true, -70);
}
function arenaCastR(e, dur, text, color) { arenaCast(e, dur, text, color); e.arRestAfter = 1; }   // 시전 끝나고 1초 쉼 (ai.js) — 45·50·55층 보스 자체 패턴과 안 겹치게
const arenaMapClamp = q => { q.x = clamp(q.x, 0.5, CFG.MAP_W - 0.5); q.y = clamp(q.y, 0.5, CFG.MAP_H - 0.5); return q; };

function updateArena(dt) {
  const M = G.map, p = G.player;
  if (p && p.arSlow) { p.slowT -= dt; if (!(p.slowT > 0)) { p.arSlow = false; p.slowT = 0; } }   // 피의 수로 둔화
  if (!M || !M.arena || G.state !== 'play') return;
  const A = ARENA_CFG[M.arena];
  if (!A) return;                                      // 장식만 있는 전장 (40층 용사의 결투장)
  if (!G.ar || G.ar.floor !== G.floor) G.ar = { floor: G.floor, t: [A.p1.first, A.p2.first], busy: 0, emit: [], flash: [] };
  const S = G.ar;
  arenaEmitters(dt); arenaRings(); arenaLanes(); arenaBeams(dt); arenaWolfTick(dt);
  S.flash = S.flash.filter(f => G.time < f.until);
  if (p.dead) return;
  const boss = G.enemies.find(e => !e.dead && e.kind === ARENA_BOSS[M.arena]);
  if (!boss) return;
  const enr = boss.hp / boss.maxHp <= 0.5;
  S.t[0] -= dt * (enr ? 1.25 : 1); S.t[1] -= dt * (enr ? 1.25 : 1);
  if (G.time < S.busy || !arenaFree(boss)) return;
  const i = S.t[0] <= 0 ? 0 : S.t[1] <= 0 ? 1 : -1;
  if (i < 0) return;
  const c = i === 0 ? A.p1 : A.p2;
  const used = ARENA_FN[c.kind](boss, c, enr);
  if (used === false) { S.t[i] = 2; return; }
  S.t[i] = c.cd; S.busy = G.time + used;
  S.t[1 - i] = Math.max(S.t[1 - i], 2.5);               // 두 패턴이 겹치지 않게
}

// ---------------- 패턴 ----------------
const ARENA_FN = {
  // 탄막: 나선 (보스가 멈춰 서서 여러 갈래로 빙글빙글 쏨)
  spiral(b, c, enr) {
    arenaCast(b, c.cast, c.text, c.color);
    SFX.play('magic', 0.8);
    G.ar.emit.push({ src: b, until: G.time + c.cast, every: c.every, t: 0, ang: rand(0, Math.PI * 2), arms: c.arms + (enr ? 1 : 0),
      speed: c.speed, spin: c.spin * (Math.random() < 0.5 ? 1 : -1), mult: c.mult, color: c.color, size: c.size });
    return c.cast + 0.6;
  },
  // 레이드: 반쪽 장판 (보스를 지나는 직선 한쪽이 전부 터짐)
  half(b, c, enr) {
    const p = G.player, toP = Math.atan2(p.y - b.y, p.x - b.x);
    const a = Math.random() < 0.65 ? toP + rand(-0.6, 0.6) : rand(0, Math.PI * 2);   // 대개 플레이어 쪽 절반
    const nx = Math.cos(a), ny = Math.sin(a), off = nx * b.x + ny * b.y;
    const h = { shape: 'half', nx, ny, c: off, until: G.time + c.warn, dur: c.warn, src: b, mult: c.mult, col: '120,255,140' };
    G.hazards.push(h);
    arenaCast(b, c.warn, c.text, '#7dff8a'); SFX.play('charge', 0.8);
    G.delayed.push({ t: c.warn, fn: () => {
      G.hazards = G.hazards.filter(x => x !== h);
      if (b.dead) return;
      G.ar.flash.push({ shape: 'half', nx, ny, c: off, until: G.time + 0.45, max: 0.45, col: '170,255,170' });
      G.shake = Math.max(G.shake || 0, 0.35); SFX.play('boom', 0.9);
      for (const u of arenaTargets()) if (u.x * nx + u.y * ny > off) applyHit(b, u, c.mult, { raid: true });
    } });
    return c.warn + 0.8;
  },
  // 코스: 퍼지는 충격파 고리 — 고리마다 틈이 하나, 틈으로 서 있거나 구르기로 넘음
  rings(b, c, enr) {
    arenaCast(b, c.cast + 0.2, c.text, '#ffb070'); SFX.play('charge', 0.7);
    const n = c.n + (enr ? 1 : 0); let ga = rand(0, Math.PI * 2);
    for (let k = 0; k < n; k++) {
      const gapA = ga; ga += rand(1.6, 3.4) * (Math.random() < 0.5 ? 1 : -1);
      G.delayed.push({ t: c.cast + k * c.gap, fn: () => {
        if (b.dead) return;
        const h = { shape: 'ring', x: b.x, y: b.y, start: G.time, speed: c.speed, w: c.w, gapA, gapW: c.gapW, until: G.time + 14 / c.speed, src: b, mult: c.mult, hit: new Set() };
        G.hazards.push(h);
        G.shake = Math.max(G.shake || 0, 0.2); SFX.play('quake', 0.6);
        addEffect({ type: 'crack', x: b.x, y: b.y, max: 0.9, color: 'rgba(30,18,8,0.8)', lines: makeCrack(8, 1.2) });
        spawnParticles(b.x, b.y, { n: 14, color: ['#7a6248', '#a08868', '#4a3a28'], speed: 3, up: 3, size: 4 });
      } });
    }
    return c.cast + n * c.gap + 1.2;
  },
  // 레이드: 돌격 표식 — 표식 뒤 플레이어 쪽으로 끝까지 돌진. 돌기둥에 부딪히면 기절
  charge(b, c, enr) {
    const h = { shape: 'cover', src: b, until: G.time + c.warn, dur: c.warn, charge: true };
    G.hazards.push(h);
    arenaCast(b, c.warn, c.text, '#ff6a4a'); SFX.play('warcry', 0.7);
    G.delayed.push({ t: c.warn, fn: () => {
      G.hazards = G.hazards.filter(x => x !== h);
      if (b.dead || b.stunT > 0) return;
      const p = G.player, d = norm(p.x - b.x, p.y - b.y);
      if (!d.l) return;
      b.chanT = 0; b.windupT = 0;
      b.lungeV = { x: d.x * c.speed, y: d.y * c.speed }; b.lungeT = 15 / c.speed; b.lungeHit = new Set();
      b.lungeCfg = { w: c.w, mult: c.mult, dist: 15, pillarStun: c.stun };
      b.face = faceFrom(d.x, d.y); G.shake = Math.max(G.shake || 0, 0.25); SFX.play('rock', 0.8);
    } });
    return c.warn + 1.6;
  },
  // 코스: 고블린 돌격대 — 맵을 가로지르는 띠 2~4줄로 고블린 떼가 달려옴. 띠 사이 틈에 서 있기
  lanes(b, c, enr) {
    const axis = Math.random() < 0.5 ? 'x' : 'y', L = axis === 'x' ? CFG.MAP_H : CFG.MAP_W, bands = [];
    let o = rand(0.2, 1.6);
    while (o + c.bw < L - 0.2) { bands.push([o, o + c.bw]); o += c.bw + rand(1.5, enr ? 2.0 : 2.6); }
    const t0 = G.time + c.warn, stag = c.stag || 0, tail = stag * (bands.length - 1);
    if (c.look && Math.random() < 0.5) bands.reverse();             // 차례로 흐를 때 어느 끝부터일지
    const h = { shape: 'lanes', axis, bands, dir: Math.random() < 0.5 ? 1 : -1, t0, run: c.run, stag, until: t0 + c.run + tail, dur: c.warn, src: b, mult: c.mult, hit: bands.map(() => new Set()),
      look: c.look || null, kb: c.kb, slow: c.slow, slowDur: c.slowDur };
    G.hazards.push(h);
    if (c.look) {                                                    // 45~55층: 패턴 끝까지 보스가 멈춰 섬
      arenaCastR(b, c.warn + c.run + tail, c.text, c.look === 'blood' ? '#ff3a4a' : '#b8a890');
      SFX.play(c.look === 'blood' ? 'squish' : 'growl', 1);
      for (let k = 0; k < bands.length; k++) G.delayed.push({ t: c.warn + k * stag, fn: () => { G.shake = Math.max(G.shake || 0, 0.2); SFX.play(c.look === 'blood' ? 'squish' : 'growl', 0.6); } });
    } else {
      arenaCast(b, 0.9, c.text, '#ff8a4a'); SFX.play('warcry', 0.9);
      G.delayed.push({ t: c.warn, fn: () => { G.shake = Math.max(G.shake || 0, 0.3); SFX.play('quake', 0.5); } });
    }
    return c.warn + c.run + tail + 0.6;
  },
  // 레이드: 영혼 사슬 — 두 샤먼 사이에 광선. 선을 넘지 말 것 (샤먼이 둘 다 살아 있을 때만)
  tether(b, c, enr) {
    const sh = G.enemies.filter(e => !e.dead && e.kind === 'goblin_shaman' && arenaFree(e));
    if (sh.length < 2) return false;
    const [s1, s2] = sh;
    const h = { shape: 'beam', a: s1, b: s2, warnUntil: G.time + c.warn, until: G.time + c.warn + c.dur, dur: c.warn, src: s1, mult: c.mult, w: c.w, tick: 0, tickT: c.tick };
    G.hazards.push(h);
    s1.chanT = s2.chanT = c.warn + c.dur; s1.chanMax = s2.chanMax = c.warn + c.dur; s1.chanCol = s2.chanCol = '#7dff8a';
    addText(s1, c.text, '#7dff8a', true, -60); SFX.play('magic', 1);
    return c.warn + c.dur + 0.5;
  },
  // 탄막: 표창 일제 투척 — 사방으로 3번, 매번 틈이 어긋남
  knives(b, c, enr) {
    const waves = c.waves + (enr ? 1 : 0);
    arenaCast(b, waves * c.gap + 0.3, c.text, '#cfe0e8');
    const a0 = rand(0, Math.PI * 2);
    for (let w = 0; w < waves; w++) G.delayed.push({ t: 0.25 + w * c.gap, fn: () => {
      if (b.dead) return;
      SFX.play('arrow', 0.6);
      for (let k = 0; k < c.n; k++) {
        const a = a0 + (k + (w % 2) * 0.5) / c.n * Math.PI * 2;
        fireProjectile(b, { vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, speed: c.speed, mult: c.mult, kind: 'knife', color: '#d8e8f0', size: 5, life: 4 });
      }
    } });
    return waves * c.gap + 0.9;
  },
  // 레이드: 그림자 십자 베기 — 맵을 가로지르는 선 여러 줄이 차례로 베임
  cross(b, c, enr) {
    const p = G.player, n = c.lines + (enr ? 1 : 0);
    arenaCast(b, c.warn + n * c.step + 0.2, c.text, '#c89cff'); SFX.play('charge', 0.7);
    for (let k = 0; k < n; k++) {
      const q = k < 2 ? { x: p.x, y: p.y } : arenaMapClamp({ x: p.x + rand(-2.6, 2.6), y: p.y + rand(-2.6, 2.6) });
      const a = rand(0, Math.PI), seg = lineAcrossMap(q.x, q.y, Math.cos(a), Math.sin(a));
      const until = G.time + c.warn + k * c.step;
      const h = Object.assign({ shape: 'line', w: c.w, until, dur: until - G.time, src: b, mult: c.mult }, seg);
      G.hazards.push(h);
      G.delayed.push({ t: until - G.time, fn: () => {
        G.hazards = G.hazards.filter(x => x !== h);
        if (b.dead) return;
        G.ar.flash.push(Object.assign({ shape: 'line', w: c.w, until: G.time + 0.3, max: 0.3, col: '220,190,255' }, seg));
        SFX.play('swing', 0.8); G.shake = Math.max(G.shake || 0, 0.12);
        for (const u of arenaTargets()) if (segDist(seg, u) <= c.w / 2 + 0.15) applyHit(b, u, c.mult);
      } });
    }
    return c.warn + n * c.step + 0.8;
  },
  // 레이드: 사냥 표식 — 엄폐물 뒤에 숨지 않으면 관통 화살
  cover(b, c, enr) {
    const h = { shape: 'cover', src: b, until: G.time + c.warn, dur: c.warn };
    G.hazards.push(h);
    arenaCast(b, c.warn + 0.2, c.text, '#ff5a3a'); SFX.play('charge', 0.9);
    G.delayed.push({ t: c.warn, fn: () => {
      G.hazards = G.hazards.filter(x => x !== h);
      if (b.dead) return;
      const p = G.player, cov = coverOf(b, p);
      const end = cov ? { x: cov.x, y: cov.y } : (() => { const d = norm(p.x - b.x, p.y - b.y); return lineAcrossMap(b.x, b.y, d.x, d.y, true); })();
      G.ar.flash.push({ shape: 'shot', x1: b.x, y1: b.y, x2: end.x, y2: end.y, until: G.time + 0.35, max: 0.35 });
      SFX.play('arrow', 1); G.shake = Math.max(G.shake || 0, 0.3);
      if (cov) { addText(p, '엄폐!', '#8fffb0', true, -40); spawnParticles(cov.x, cov.y, { n: 14, color: ['#8a6a44', '#c8a878', '#5a4028'], speed: 3, up: 3, size: 4 }); }
      else applyHit(b, p, c.mult, { raid: true });
      for (const m of p.minions || []) if (!m.dead && !coverOf(b, m)) applyHit(b, m, c.mult);
    } });
    return c.warn + 0.8;
  },
  // 탄막: 화살 부채 연사 — 부채꼴 화살을 4번, 매번 틈이 어긋남
  fan(b, c, enr) {
    const vol = c.volleys + (enr ? 1 : 0);
    arenaCast(b, vol * c.gap + 0.3, c.text, '#ffb070');
    for (let v = 0; v < vol; v++) G.delayed.push({ t: 0.3 + v * c.gap, fn: () => {
      if (b.dead) return;
      const p = G.player, base = Math.atan2(p.y - b.y, p.x - b.x);
      b.face = faceFrom(Math.cos(base), Math.sin(base)); SFX.play('arrow', 0.7);
      const n = c.n + (v % 2 ? -1 : 0);
      for (let k = 0; k < n; k++) {
        const a = base + (n > 1 ? (k / (n - 1) - 0.5) : 0) * c.spread;
        fireProjectile(b, { vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, speed: c.speed, mult: c.mult, kind: 'arrow', color: '#e8dcb8', size: 6, life: 3 });
      }
    } });
    return vol * c.gap + 0.8;
  },
  // 레이드: 자연의 분노 — 달의 돌 앞 안전지대 밖은 전부 가시 덩굴
  safe(b, c, enr) {
    const stones = G.map.obstacles.filter(o => o.type === 'moonstone');
    const cl = G.map.clearing || { x: 5, y: 5 };
    const pool = stones.length ? stones.slice() : [{ x: 3, y: 9 }, { x: 9, y: 3 }, { x: 10, y: 10 }];
    const zones = [];
    for (let k = 0; k < c.zones && pool.length; k++) {
      const s = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], d = norm(cl.x - s.x, cl.y - s.y);
      zones.push({ x: s.x + d.x * 1.15, y: s.y + d.y * 1.15, r: c.r });
    }
    const h = { shape: 'safe', zones, until: G.time + c.warn, dur: c.warn, src: b, mult: c.mult };
    G.hazards.push(h);
    arenaCast(b, c.warn + 0.2, c.text, '#e8f4ff'); SFX.play('charge', 1);
    G.delayed.push({ t: c.warn, fn: () => {
      G.hazards = G.hazards.filter(x => x !== h);
      if (b.dead) return;
      G.ar.flash.push({ shape: 'safe', zones, until: G.time + 0.5, max: 0.5 });
      G.shake = Math.max(G.shake || 0, 0.45); SFX.play('boom', 1);
      for (let k = 0; k < 26; k++) {
        const q = { x: rand(0.5, CFG.MAP_W - 0.5), y: rand(0.5, CFG.MAP_H - 0.5) };
        if (zones.some(z => dist(z, q) < z.r + 0.3)) continue;
        G.delayed.push({ t: rand(0, 0.25), fn: () => addEffect({ type: 'thornburst', x: q.x, y: q.y, max: 0.7, r: 0.9, seed: Math.random() * 6 }) });
      }
      for (const u of arenaTargets()) if (!zones.some(z => dist(z, u) <= z.r + 0.1)) applyHit(b, u, c.mult, { raid: true });
    } });
    return c.warn + 0.8;
  },
};

// ---------------- 진행 중인 것들 ----------------
function arenaTargets() { const p = G.player; return [p].concat(p.minions || []).filter(u => !u.dead); }
function arenaEmitters(dt) {
  const S = G.ar;
  for (const m of S.emit) {
    if (m.src.dead || G.time > m.until) { m.done = true; continue; }
    m.t -= dt;
    while (m.t <= 0) {
      m.t += m.every;
      for (let k = 0; k < m.arms; k++) {
        const a = m.ang + k / m.arms * Math.PI * 2;
        fireProjectile(m.src, { vx: Math.cos(a) * m.speed, vy: Math.sin(a) * m.speed, speed: m.speed, mult: m.mult, color: m.color, size: m.size, life: 5.5 });
      }
      m.ang += m.spin * m.every;
    }
  }
  S.emit = S.emit.filter(m => !m.done);
}
function ringR(h) { return (G.time - h.start) * h.speed; }
function inRingGap(h, u) { const a = Math.atan2(u.y - h.y, u.x - h.x); let d = Math.abs(((a - h.gapA) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); return d < h.gapW / 2; }
function arenaRings() {
  for (const h of G.hazards) {
    if (h.shape !== 'ring' || G.time > h.until) continue;
    const r = ringR(h);
    for (const u of arenaTargets()) {
      if (h.hit.has(u) || Math.abs(dist(h, u) - r) > h.w / 2 + 0.2 || inRingGap(h, u)) continue;
      h.hit.add(u); applyHit(h.src, u, h.mult);
    }
  }
}
function laneT0(h, i) { return h.t0 + (h.stag || 0) * (i || 0); }   // 띠마다 출발 시각 (피의 수로: 0.5초씩 차례로)
function laneFront(h, i) { const L = h.axis === 'x' ? CFG.MAP_W : CFG.MAP_H, k = (G.time - laneT0(h, i)) / h.run; return h.dir > 0 ? -1 + (L + 2) * k : L + 1 - (L + 2) * k; }
function inLane(h, u, pad) { const v = h.axis === 'x' ? u.y : u.x; return h.bands.some(b => v > b[0] - (pad || 0) && v < b[1] + (pad || 0)); }
function arenaLanes() {
  for (const h of G.hazards) {
    if (h.shape !== 'lanes' || G.time < h.t0 || G.time > h.until) continue;
    h.bands.forEach((b, i) => {
      const t0 = laneT0(h, i); if (G.time < t0 || G.time > t0 + h.run) return;
      const f = laneFront(h, i), hit = h.hit[i];
      for (const u of arenaTargets()) {
        const v = h.axis === 'x' ? u.x : u.y, w = h.axis === 'x' ? u.y : u.x;
        if (hit.has(u) || w < b[0] - 0.1 || w > b[1] + 0.1 || Math.abs(v - f) > 0.8) continue;
        hit.add(u);
        const was = u.hp; applyHit(h.src, u, h.mult);
        if (u !== G.player) continue;
        const kb = h.axis === 'x' ? { x: h.dir, y: 0 } : { x: 0, y: h.dir }, kd = h.kb !== undefined ? (u.invulnT > 0 || u.blocking ? 0 : h.kb * kbMul(u)) : 0.6;
        u.x += kb.x * kd; u.y += kb.y * kd; clampToMap(u);
        if (h.slow && u.hp < was) { u.slowT = Math.max(u.slowT || 0, h.slowDur); u.slowMul = 1 - h.slow; u.arSlow = true; }   // 피의 수로: 둔화
      }
    });
  }
}
function beamSeg(h) { return { x1: h.a.x, y1: h.a.y, x2: h.b.x, y2: h.b.y }; }
function arenaBeams(dt) {
  for (const h of G.hazards) {
    if (h.shape !== 'beam') continue;
    if (h.a.dead || h.b.dead) { h.until = G.time - 1; continue; }
    if (G.time < h.warnUntil || G.time > h.until) continue;
    h.tick -= dt;
    if (h.tick > 0) continue;
    h.tick = h.tickT;
    const seg = beamSeg(h);
    for (const u of arenaTargets()) if (segDist(seg, u) <= h.w / 2 + 0.2) applyHit(h.src, u, h.mult);
  }
}

// ---------------- 도우미 ----------------
function segDist(s, u) { const t = segT(s.x1, s.y1, s.x2, s.y2, u.x, u.y); return Math.hypot(u.x - (s.x1 + (s.x2 - s.x1) * t), u.y - (s.y1 + (s.y2 - s.y1) * t)); }
function segNear(s, u) { const t = segT(s.x1, s.y1, s.x2, s.y2, u.x, u.y); return { x: s.x1 + (s.x2 - s.x1) * t, y: s.y1 + (s.y2 - s.y1) * t }; }
// (x,y)를 지나는 방향 (dx,dy) 직선이 맵을 가로지르는 선분. fwd = 그 점에서 앞쪽 끝만
function lineAcrossMap(x, y, dx, dy, fwd) {
  const W = CFG.MAP_W, H = CFG.MAP_H, ts = [];
  if (Math.abs(dx) > 1e-6) ts.push(-x / dx, (W - x) / dx);
  if (Math.abs(dy) > 1e-6) ts.push(-y / dy, (H - y) / dy);
  const ok = ts.filter(t => { const px = x + dx * t, py = y + dy * t; return px >= -0.01 && px <= W + 0.01 && py >= -0.01 && py <= H + 0.01; });
  const tMax = Math.max(...ok), tMin = Math.min(...ok);
  if (fwd) return { x: x + dx * tMax, y: y + dy * tMax };
  return { x1: x + dx * tMin, y1: y + dy * tMin, x2: x + dx * tMax, y2: y + dy * tMax };
}
// S에서 u로 가는 길을 막는 엄폐물 (가장 가까운 것)
function coverOf(S, u) {
  if (!G.map) return null;
  let best = null, bd = 1e9;
  const D = dist(S, u);
  for (const o of G.map.obstacles) {
    if (!COVER_TYPES.has(o.type)) continue;
    const t = segT(S.x, S.y, u.x, u.y, o.x, o.y);
    if (t <= 0.02 || t >= 0.999) continue;
    const q = { x: S.x + (u.x - S.x) * t, y: S.y + (u.y - S.y) * t };
    if (Math.hypot(q.x - o.x, q.y - o.y) > o.r + 0.12 || dist(S, o) > D) continue;
    const d = dist(S, o); if (d < bd) { bd = d; best = o; }
  }
  return best;
}
// 숨을 자리: S에서 볼 때 엄폐물 바로 뒤 (플레이어에게 가장 가까운 곳)
function coverSpot(S, u) {
  let best = null, bd = 1e9;
  for (const o of G.map.obstacles) {
    if (!COVER_TYPES.has(o.type) || dist(S, o) < 1.2) continue;
    const d = norm(o.x - S.x, o.y - S.y), q = { x: o.x + d.x * (o.r + 0.45), y: o.y + d.y * (o.r + 0.45) };
    if (q.x < 0.5 || q.y < 0.5 || q.x > CFG.MAP_W - 0.5 || q.y > CFG.MAP_H - 0.5) continue;
    if (G.map.obstacles.some(x => x !== o && Math.hypot(x.x - q.x, x.y - q.y) < x.r + 0.3)) continue;
    const dd = dist(u, q); if (dd < bd) { bd = dd; best = q; }
  }
  return best;
}

// 오토용: 이 장판이 플레이어에게 위협인지 → {kind:'goto', tx,ty} (그 자리로 가기) 또는 {kind:'aoe', away} (걸어서 빠지기)
function arenaThreat(h, p) {
  const eta = (h.t0 || h.until) - G.time;
  if (h.shape === 'half') {
    const d = p.x * h.nx + p.y * h.ny - h.c;
    if (d <= -0.3 || eta <= 0) return null;
    return { kind: 'goto', src: h, eta, ...arenaMapClampXY(p.x - h.nx * (d + 1.3), p.y - h.ny * (d + 1.3)) };
  }
  if (h.shape === 'safe') {
    if (eta <= 0 || h.zones.some(z => dist(z, p) <= z.r - 0.35)) return null;
    const z = h.zones.reduce((a, b) => dist(a, p) < dist(b, p) ? a : b);
    return { kind: 'goto', src: h, eta, tx: z.x, ty: z.y };
  }
  if (h.shape === 'cover') {
    if (eta <= 0) return null;
    if (h.charge) {                                    // 돌진: 기둥 뒤로 (없으면 옆으로 비킴)
      if (coverOf(h.src, p)) return null;
      const q = coverSpot(h.src, p);
      if (q && dist(q, p) < 6) return { kind: 'goto', src: h, eta, tx: q.x, ty: q.y };
      return null;
    }
    if (coverOf(h.src, p)) return null;
    const q = coverSpot(h.src, p);
    return q ? { kind: 'goto', src: h, eta, tx: q.x, ty: q.y } : null;
  }
  if (h.shape === 'line') {
    if (eta <= 0 || segDist(h, p) > h.w / 2 + 0.4) return null;
    return { kind: 'aoe', src: h, eta, away: segNear(h, p) };
  }
  if (h.shape === 'beam') {
    if (G.time > h.until) return null;
    const s = beamSeg(h);
    if (segDist(s, p) > h.w / 2 + 0.6) return null;
    return { kind: 'aoe', src: h, eta: Math.max(0.05, h.warnUntil - G.time), away: segNear(s, p) };
  }
  if (h.shape === 'lanes') {
    if (G.time > h.until || !inLane(h, p, 0.4)) return null;
    const v = h.axis === 'x' ? p.y : p.x;
    let best = null;                                   // 가장 가까운 틈 (띠 밖) 좌표
    for (const b of h.bands) for (const e of [b[0] - 0.55, b[1] + 0.55]) {
      if (e < 0.5 || e > (h.axis === 'x' ? CFG.MAP_H : CFG.MAP_W) - 0.5 || h.bands.some(o => e > o[0] - 0.3 && e < o[1] + 0.3)) continue;
      if (best === null || Math.abs(e - v) < Math.abs(best - v)) best = e;
    }
    if (best === null) return null;
    return { kind: 'goto', src: h, eta: Math.max(0.05, eta), tx: h.axis === 'x' ? p.x : best, ty: h.axis === 'x' ? best : p.y };
  }
  if (h.shape === 'sweep' || h.shape === 'ccage' || h.shape === 'flood' || h.shape === 'hcage') return arenaWolfThreat(h, p);
  if (h.shape === 'ring') {
    const r = ringR(h), d = dist(h, p);
    if (r > d + h.w || inRingGap(h, p)) return null;
    const re = (d - r) / h.speed;
    if (re > 1.3) return null;
    return { kind: 'goto', src: h, eta: re, roll: true, tx: h.x + Math.cos(h.gapA) * d, ty: h.y + Math.sin(h.gapA) * d };
  }
  return null;
}
function arenaMapClampXY(x, y) { return { tx: clamp(x, 0.6, CFG.MAP_W - 0.6), ty: clamp(y, 0.6, CFG.MAP_H - 0.6) }; }

// ---------------- 그리기 ----------------
function arenaPoly(ctx, pts) { ctx.beginPath(); pts.forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); }
function halfPoly(nx, ny, c) {                         // 맵 사각형을 n·p > c 쪽으로 자른 다각형
  const W = CFG.MAP_W, H = CFG.MAP_H, box = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], out = [];
  for (let i = 0; i < 4; i++) {
    const a = box[i], b = box[(i + 1) % 4], da = a.x * nx + a.y * ny - c, db = b.x * nx + b.y * ny - c;
    if (da > 0) out.push(a);
    if ((da > 0) !== (db > 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
function rectOf(s, w) { const d = norm(s.x2 - s.x1, s.y2 - s.y1), nx = -d.y * w / 2, ny = d.x * w / 2;
  return [{ x: s.x1 + nx, y: s.y1 + ny }, { x: s.x2 + nx, y: s.y2 + ny }, { x: s.x2 - nx, y: s.y2 - ny }, { x: s.x1 - nx, y: s.y1 - ny }]; }
function circPts(x, y, r, a0, a1, n) { const pts = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }); } return pts; }

// 바닥 장판 예고 (drawGround에서)
function drawArenaGround(ctx) {
  if (!G.map || !G.map.arena) return;
  const T = G.time;
  for (const h of G.hazards) {
    if (!h.shape || h.noDraw) continue;
    const k = h.dur ? clamp(1 - (h.until - T) / h.dur, 0, 1) : 1;
    ctx.save();
    if (h.shape === 'half') {
      arenaPoly(ctx, halfPoly(h.nx, h.ny, h.c));
      ctx.fillStyle = `rgba(${h.col},${0.2 + 0.25 * k + 0.07 * Math.sin(T * 14)})`; ctx.fill();
      ctx.strokeStyle = `rgba(${h.col},0.9)`; ctx.lineWidth = 3; ctx.stroke();
      const mid = halfPoly(h.nx, h.ny, h.c + (1 - k) * 14);      // 안쪽에서 차오르는 띠
      if (mid.length > 2) { arenaPoly(ctx, mid); ctx.fillStyle = `rgba(${h.col},0.18)`; ctx.fill(); }
    } else if (h.shape === 'safe') {
      const W = CFG.MAP_W, H = CFG.MAP_H;
      arenaPoly(ctx, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }]);
      for (const z of h.zones) { const pts = circPts(z.x, z.y, z.r, Math.PI * 2, 0, 28); pts.forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); }
      ctx.fillStyle = `rgba(70,190,60,${0.12 + 0.22 * k + 0.05 * Math.sin(T * 12)})`; ctx.fill('evenodd');
      for (const z of h.zones) {
        isoEllipse(ctx, z.x, z.y, z.r, `rgba(230,245,255,${0.25 + 0.15 * Math.sin(T * 6)})`, 'rgba(255,255,255,0.95)', 3);
        isoEllipse(ctx, z.x, z.y, z.r * (0.5 + 0.5 * k), null, 'rgba(200,230,255,0.6)', 1.5);
      }
    } else if (h.shape === 'line') {
      arenaPoly(ctx, rectOf(h, h.w));
      ctx.fillStyle = `rgba(180,120,255,${0.1 + 0.25 * k})`; ctx.fill();
      ctx.strokeStyle = `rgba(200,150,255,${0.5 + 0.4 * k})`; ctx.lineWidth = 2; ctx.stroke();
      arenaPoly(ctx, rectOf(h, h.w * k)); ctx.fillStyle = 'rgba(160,90,255,0.25)'; ctx.fill();
    } else if (h.shape === 'lanes') {
      const W = CFG.MAP_W, H = CFG.MAP_H;
      for (const [bi, b] of h.bands.entries()) {
        const t0b = laneT0(h, bi), warn = T < t0b; if (T > t0b + h.run + 0.15) continue;
        const kb = clamp(1 - (t0b - T) / (t0b - h.t0 + h.dur), 0, 1);
        const pts = h.axis === 'x' ? [{ x: 0, y: b[0] }, { x: W, y: b[0] }, { x: W, y: b[1] }, { x: 0, y: b[1] }] : [{ x: b[0], y: 0 }, { x: b[1], y: 0 }, { x: b[1], y: H }, { x: b[0], y: H }];
        arenaPoly(ctx, pts);
        const col = h.look === 'blood' ? '200,20,40' : h.look === 'wolves' ? '170,150,130' : '255,110,50';
        ctx.fillStyle = warn ? `rgba(${col},${0.16 + 0.24 * kb})` : `rgba(${col},0.32)`; ctx.fill();
        ctx.strokeStyle = h.look === 'blood' ? 'rgba(255,70,80,0.85)' : h.look === 'wolves' ? 'rgba(220,200,170,0.8)' : 'rgba(255,140,70,0.85)'; ctx.lineWidth = 2; ctx.stroke();
        if (h.look === 'blood' && !warn) drawBloodLane(ctx, h, bi, b);
        if (warn) for (let q = 0; q < 4; q++) {                       // 달려올 방향 화살표
          const along = ((q / 4 + T * 0.8) % 1) * (h.axis === 'x' ? W : H), m = (b[0] + b[1]) / 2, sgn = h.dir;
          const c0 = h.axis === 'x' ? { x: along, y: m } : { x: m, y: along }, c1 = h.axis === 'x' ? { x: along + 0.5 * sgn, y: m } : { x: m, y: along + 0.5 * sgn };
          const s0 = ISO.toScreen(c0.x, c0.y), s1 = ISO.toScreen(c1.x, c1.y);
          ctx.strokeStyle = h.look === 'blood' ? 'rgba(255,150,150,0.7)' : 'rgba(255,200,120,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
        }
      }
    } else if (h.shape === 'ring') {
      if (T > h.until) { ctx.restore(); continue; }
      const r = ringR(h);
      const a0 = h.gapA + h.gapW / 2, a1 = h.gapA + Math.PI * 2 - h.gapW / 2;
      const draw = (rr, col, lw) => { const pts = circPts(h.x, h.y, rr, a0, a1, 64); ctx.beginPath(); pts.forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); };
      draw(r, 'rgba(255,150,70,0.35)', h.w * CFG.TILE_H * 0.9);
      draw(r, 'rgba(255,220,150,0.95)', 3);
      const g0 = ISO.toScreen(h.x + Math.cos(h.gapA) * Math.max(0.5, r), h.y + Math.sin(h.gapA) * Math.max(0.5, r)), g1 = ISO.toScreen(h.x + Math.cos(h.gapA) * 14, h.y + Math.sin(h.gapA) * 14);
      ctx.strokeStyle = 'rgba(140,255,170,0.25)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.stroke();   // 틈 방향
    } else if (h.shape === 'sweep' || h.shape === 'ccage' || h.shape === 'flood' || h.shape === 'hcage') {
      drawArenaWolfGround(ctx, h, k);
    } else if (h.shape === 'beam') {
      const s = beamSeg(h), a = ISO.toScreen(s.x1, s.y1), b = ISO.toScreen(s.x2, s.y2);
      if (T < h.warnUntil) { ctx.setLineDash([8, 6]); ctx.strokeStyle = `rgba(125,255,138,${0.4 + 0.4 * Math.sin(T * 20)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y - 30); ctx.lineTo(b.x, b.y - 30); ctx.stroke(); ctx.setLineDash([]); }
    } else if (h.shape === 'cover') {
      const p = G.player, cov = coverOf(h.src, p);
      if (!h.charge) for (const o of G.map.obstacles) if (COVER_TYPES.has(o.type) && dist(o, h.src) > 1.2) {   // 숨을 자리 표시
        const d = norm(o.x - h.src.x, o.y - h.src.y);
        isoEllipse(ctx, o.x + d.x * (o.r + 0.45), o.y + d.y * (o.r + 0.45), 0.42, 'rgba(120,255,160,0.16)', 'rgba(140,255,170,0.6)', 1.5);
      }
      if (h.charge) for (const o of G.map.obstacles) if (o.type === 'rockpillar') isoEllipse(ctx, o.x, o.y, o.r + 0.25, null, `rgba(255,220,150,${0.4 + 0.3 * Math.sin(T * 8)})`, 2);
      const a = ISO.toScreen(h.src.x, h.src.y), end = cov ? cov : (() => { const d = norm(p.x - h.src.x, p.y - h.src.y); return d.l ? lineAcrossMap(h.src.x, h.src.y, d.x, d.y, true) : p; })(), b = ISO.toScreen(end.x, end.y);
      ctx.strokeStyle = cov ? 'rgba(200,255,210,0.55)' : `rgba(255,50,40,${0.35 + 0.5 * k})`; ctx.lineWidth = cov ? 2 : 2 + 8 * k;
      if (cov) ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 20); ctx.lineTo(b.x, b.y - 20); ctx.stroke(); ctx.setLineDash([]);
      if (!cov) { const s = ISO.toScreen(p.x, p.y); ctx.strokeStyle = `rgba(255,60,40,${0.6 + 0.4 * Math.sin(T * 16)})`; ctx.lineWidth = 2;   // 표식
        ctx.beginPath(); ctx.arc(s.x, s.y - 34, 12 - 4 * k, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s.x - 16, s.y - 34); ctx.lineTo(s.x + 16, s.y - 34); ctx.moveTo(s.x, s.y - 50); ctx.lineTo(s.x, s.y - 18); ctx.stroke(); }
    }
    ctx.restore();
  }
  // 터진 순간 번쩍
  for (const f of G.ar && G.ar.floor === G.floor ? G.ar.flash : []) {
    const a = clamp((f.until - T) / f.max, 0, 1);
    ctx.save();
    if (f.shape === 'half') { arenaPoly(ctx, halfPoly(f.nx, f.ny, f.c)); ctx.fillStyle = `rgba(${f.col},${0.55 * a})`; ctx.fill(); }
    else if (f.shape === 'line') { arenaPoly(ctx, rectOf(f, f.w * (1 + (1 - a)))); ctx.fillStyle = `rgba(${f.col},${0.7 * a})`; ctx.fill(); }
    else if (f.shape === 'safe') { const W = CFG.MAP_W, H = CFG.MAP_H; arenaPoly(ctx, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }]);
      for (const z of f.zones) { circPts(z.x, z.y, z.r, Math.PI * 2, 0, 28).forEach((q, i) => { const s = ISO.toScreen(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath(); }
      ctx.fillStyle = `rgba(110,230,90,${0.5 * a})`; ctx.fill('evenodd'); }
    ctx.restore();
  }
  // 시전 중인 보스 발밑 마법진
  for (const e of G.enemies) if (!e.dead && e.chanT > 0) {
    const k = 1 - e.chanT / (e.chanMax || 1), col = e.chanCol || '#ffd23f';
    ctx.save(); ctx.globalAlpha = 0.85;
    isoEllipse(ctx, e.x, e.y, 1.1 + 0.1 * Math.sin(T * 10), null, col, 3);
    const s = ISO.toScreen(e.x, e.y); ctx.strokeStyle = col; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = T * 2 + i / 6 * Math.PI * 2; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 40, s.y + Math.sin(a) * 20, 3, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 0.5; isoEllipse(ctx, e.x, e.y, 1.1 * k, col + '33');
    ctx.restore();
  }
}

// 위층 (유닛 위): 달려오는 고블린 떼, 영혼 사슬 광선, 관통 화살
function drawArenaTop(ctx) {
  if (!G.map || !G.map.arena) return;
  const T = G.time;
  for (const h of G.hazards) {
    if (h.shape === 'lanes' && h.look && T >= h.t0 - 0.1 && T <= h.until + 0.2) drawArenaWolfLanes(ctx, h);
    else if (h.shape === 'lanes' && T >= h.t0 - 0.1 && T <= h.until + 0.2) {
      const f = laneFront(h);
      for (const b of h.bands) for (let q = 0; q < 5; q++) {
        const m = b[0] + (q + 0.5) / 5 * (b[1] - b[0]), off = (q % 2) * 0.45 + Math.sin(q * 3.1) * 0.2, v = f - h.dir * off;
        const pos = h.axis === 'x' ? { x: v, y: m } : { x: m, y: v };
        if (pos.x < -0.5 || pos.y < -0.5 || pos.x > CFG.MAP_W + 0.5 || pos.y > CFG.MAP_H + 0.5) continue;
        const s = ISO.toScreen(pos.x, pos.y), bob = Math.abs(Math.sin(T * 22 + q)) * 4;
        ctx.save(); ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5a8a3a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 12 - bob, 8, 10, 0, 0, Math.PI * 2); ctx.fill();   // 고블린 실루엣
        ctx.fillStyle = '#6ea048'; ctx.beginPath(); ctx.arc(s.x, s.y - 25 - bob, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffdd66'; ctx.fillRect(s.x - 4, s.y - 27 - bob, 2, 2); ctx.fillRect(s.x + 2, s.y - 27 - bob, 2, 2);
        ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - 10, s.y - 4 - bob); ctx.lineTo(s.x + 12, s.y - 30 - bob); ctx.stroke();
        ctx.restore();
        if (Math.random() < 0.15) spawnParticles(pos.x, pos.y, { n: 1, color: ['#8a7050', '#a89070'], speed: 0.8, up: 1, life: 0.4 });
      }
    }
    if (h.shape === 'beam' && T >= h.warnUntil && T <= h.until && !h.a.dead && !h.b.dead) {
      const a = ISO.toScreen(h.a.x, h.a.y), b = ISO.toScreen(h.b.x, h.b.y);
      ctx.save(); ctx.lineCap = 'round';
      for (const [w, c] of [[16, 'rgba(80,255,120,0.18)'], [8, 'rgba(120,255,150,0.5)'], [3, 'rgba(230,255,235,0.95)']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w * (0.85 + 0.15 * Math.sin(T * 30)); ctx.beginPath(); ctx.moveTo(a.x, a.y - 40);
        for (let i = 1; i <= 10; i++) { const t = i / 10; ctx.lineTo(a.x + (b.x - a.x) * t + (i < 10 ? Math.sin(T * 40 + i * 2) * 4 : 0), a.y - 40 + (b.y - a.y) * t + (i < 10 ? Math.cos(T * 35 + i) * 3 : 0)); }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  drawArenaWolfTop(ctx);
  for (const f of G.ar && G.ar.floor === G.floor ? G.ar.flash : []) if (f.shape === 'shot') {
    const a = clamp((f.until - T) / f.max, 0, 1), s0 = ISO.toScreen(f.x1, f.y1), s1 = ISO.toScreen(f.x2, f.y2);
    ctx.save(); ctx.lineCap = 'round';
    for (const [w, c] of [[18, `rgba(255,120,60,${0.3 * a})`], [7, `rgba(255,200,120,${0.8 * a})`], [2, `rgba(255,255,240,${a})`]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(s0.x, s0.y - 30); ctx.lineTo(s1.x, s1.y - 20); ctx.stroke(); }
    ctx.restore();
  }
}

// ---------------- 전장 바닥 장식 (층 그림 캐시에 한 번) ----------------
function drawArenaDecor(g) {
  const M = G.map, cl = M.clearing; if (!M.arena || !cl) return;
  let seed = M.seed * 3 + 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const P = (x, y) => ISO.toScreen(x, y), W = CFG.MAP_W, H = CFG.MAP_H, C = P(cl.x, cl.y);
  const ell = (x, y, r, fill, stroke, lw) => { const s = P(x, y); g.beginPath(); g.ellipse(s.x, s.y, r * CFG.TILE_W / Math.SQRT2, r * CFG.TILE_H / Math.SQRT2, 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); } };
  g.save();
  { const c0 = P(0, 0), c1 = P(W, 0), c2 = P(W, H), c3 = P(0, H); g.beginPath(); g.moveTo(c0.x, c0.y); g.lineTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.lineTo(c3.x, c3.y); g.closePath(); g.clip(); }
  const A = M.arena;
  if (A === 'altar') {                                   // 고블린 제단: 이끼 낀 돌판 + 초록 룬 원
    ell(cl.x, cl.y, 1.5, '#6a6a5e'); ell(cl.x, cl.y, 1.25, '#7c7c70'); ell(cl.x, cl.y, 1.25, null, '#55554a', 2);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, q = P(cl.x + Math.cos(a) * 0.75, cl.y + Math.sin(a) * 0.75); g.fillStyle = '#5c5c52'; g.fillRect(q.x - 1, q.y - 1, 3, 2); }
    for (const [r, lw] of [[3.3, 3], [2.9, 1.5], [2.2, 1.5]]) ell(cl.x, cl.y, r, null, 'rgba(110,255,140,0.5)', lw);
    g.fillStyle = 'rgba(150,255,170,0.65)'; g.font = 'bold 13px serif'; g.textAlign = 'center';
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈ';
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, q = P(cl.x + Math.cos(a) * 3.1, cl.y + Math.sin(a) * 3.1); g.fillText(runes[k], q.x, q.y + 4); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.26, q0 = P(cl.x + Math.cos(a) * 1.5, cl.y + Math.sin(a) * 1.5), q1 = P(cl.x + Math.cos(a) * 2.9, cl.y + Math.sin(a) * 2.9);
      g.strokeStyle = 'rgba(110,255,140,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.stroke(); }
    for (let k = 0; k < 40; k++) { const q = P(cl.x + rand(-3, 3), cl.y + rand(-3, 3)); g.fillStyle = 'rgba(70,110,50,0.5)'; g.beginPath(); g.ellipse(q.x, q.y, 4 + rnd() * 6, 2 + rnd() * 2, 0, 0, Math.PI * 2); g.fill(); }
  } else if (A === 'den') {                               // 족장의 소굴: 짐승 가죽 깔개 + 발톱 자국 + 뼈 + 핏자국
    const s = C;
    g.fillStyle = '#6a4a2a'; g.beginPath();
    for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2, r = 1.6 + (k % 2 ? 0.25 : -0.1) + Math.sin(k * 1.7) * 0.15, q = P(cl.x + Math.cos(a) * r, cl.y + Math.sin(a) * r); k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
    g.closePath(); g.fill(); g.strokeStyle = '#3a2614'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(160,120,70,0.35)'; for (let k = 0; k < 18; k++) g.fillRect(s.x - 50 + rnd() * 100, s.y - 22 + rnd() * 44, 8, 2);
    for (let k = 0; k < 14; k++) { const q = P(rand(1, W - 1), rand(1, H - 1)); g.strokeStyle = 'rgba(20,12,6,0.55)'; g.lineWidth = 2;
      for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(q.x + j * 5, q.y); g.lineTo(q.x + j * 5 + 10, q.y + 9); g.stroke(); } }
    for (let k = 0; k < 10; k++) { const q = P(rand(1, W - 1), rand(1, H - 1)); g.fillStyle = 'rgba(110,20,14,0.35)'; g.beginPath(); g.ellipse(q.x, q.y, 10 + rnd() * 14, 4 + rnd() * 5, rnd(), 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 30; k++) { const q = P(rand(0.6, W - 0.6), rand(0.6, H - 0.6)); g.fillStyle = '#cfc6b0'; g.fillRect(q.x - 4, q.y, 8, 2); g.fillRect(q.x - 5, q.y - 1, 2, 4); g.fillRect(q.x + 3, q.y - 1, 2, 4); }
  } else if (A === 'warcamp') {                           // 고블린 전쟁 진영: 짓밟힌 흙 + 모닥불 자리 + 나무 판자 + 흩어진 무기
    ell(cl.x, cl.y, 3.6, 'rgba(110,84,52,0.55)');
    ell(cl.x, cl.y, 0.7, '#2a1e14'); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, q = P(cl.x + Math.cos(a) * 0.8, cl.y + Math.sin(a) * 0.8); g.fillStyle = '#7a7268'; g.beginPath(); g.ellipse(q.x, q.y, 5, 3.5, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,120,40,0.35)'; g.beginPath(); g.ellipse(C.x, C.y, 22, 11, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 12; k++) { const q = P(rand(1, W - 1), rand(1, H - 1)), a = rnd() * 3; g.save(); g.translate(q.x, q.y); g.rotate(a);
      if (rnd() < 0.5) { g.fillStyle = '#8a6a44'; g.fillRect(-12, -1, 24, 2); g.fillStyle = '#b8b8b0'; g.fillRect(10, -3, 6, 6); }   // 창·도끼
      else { g.fillStyle = '#6a4a2a'; g.fillRect(-14, -5, 28, 10); g.fillStyle = '#4a3218'; g.fillRect(-14, -1, 28, 2); } g.restore(); }   // 판자
    for (let k = 0; k < 60; k++) { const q = P(cl.x + rand(-3.4, 3.4), cl.y + rand(-3.4, 3.4)); g.fillStyle = 'rgba(60,40,20,0.5)'; g.fillRect(q.x, q.y, 4, 2); }   // 발자국
  } else if (A === 'shrine') {                            // 가라앉은 사당: 물속 돌판 + 동그란 돌 단 + 연꽃
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; for (const r of [2.4, 3.0]) { const q = P(cl.x + Math.cos(a) * r, cl.y + Math.sin(a) * r); g.fillStyle = 'rgba(150,170,160,0.32)'; g.fillRect(q.x - 8, q.y - 3, 16, 6); } }
    ell(cl.x, cl.y, 1.9, null, 'rgba(200,220,210,0.4)', 3); ell(cl.x, cl.y, 1.2, null, 'rgba(200,220,210,0.3)', 2);
    for (let k = 0; k < 14; k++) { const q = P(rand(1, W - 1), rand(1, H - 1)); g.fillStyle = '#3a7a4a'; g.beginPath(); g.ellipse(q.x, q.y, 9, 4.5, 0, 0.3, Math.PI * 2 - 0.3); g.fill();
      if (rnd() < 0.5) { g.fillStyle = '#ffb8d8'; g.beginPath(); g.arc(q.x + 2, q.y - 3, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff0f6'; g.fillRect(q.x + 1, q.y - 5, 2, 2); } }
  } else if (A === 'hunt') {                              // 사냥터: 꽂힌 화살 + 그물 + 짐승 뼈 + 핏자국 줄
    for (let k = 0; k < 26; k++) { const q = P(rand(0.8, W - 0.8), rand(0.8, H - 0.8)); g.strokeStyle = '#6a5034'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + 5, q.y - 12); g.stroke(); g.fillStyle = '#e8e0c8'; g.fillRect(q.x + 3, q.y - 15, 4, 4); }
    for (let k = 0; k < 3; k++) { const q = P(rand(2, W - 2), rand(2, H - 2)); g.strokeStyle = 'rgba(200,180,140,0.45)'; g.lineWidth = 1;
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(q.x - 24 + i * 6, q.y - 10); g.lineTo(q.x + 6 + i * 6, q.y + 10); g.stroke(); g.beginPath(); g.moveTo(q.x + 24 + i * 6, q.y - 10); g.lineTo(q.x - 6 + i * 6, q.y + 10); g.stroke(); } }
    for (let k = 0; k < 6; k++) { let x = rand(1, W - 1), y = rand(1, H - 1); for (let j = 0; j < 8; j++) { x += rand(-0.4, 0.6); y += rand(-0.4, 0.6); const q = P(x, y); g.fillStyle = 'rgba(120,20,14,0.4)'; g.beginPath(); g.ellipse(q.x, q.y, 3, 1.5, 0, 0, Math.PI * 2); g.fill(); } }
    ell(cl.x, cl.y, 2.4, 'rgba(90,70,40,0.35)');
  } else if (A === 'hero') {                             // 용사의 결투장: 둥근 돌 무대 + 방사형 돌판 + 금빛 문장
    ell(cl.x, cl.y, 3.3, '#5e6058'); ell(cl.x, cl.y, 3.3, null, '#3a3c34', 4);
    for (const [r, c] of [[3.0, '#6e7068'], [2.1, '#767870'], [1.2, '#7e8078']]) { ell(cl.x, cl.y, r, c); ell(cl.x, cl.y, r, null, 'rgba(30,30,24,0.6)', 2); }
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, q0 = P(cl.x + Math.cos(a) * 1.2, cl.y + Math.sin(a) * 1.2), q1 = P(cl.x + Math.cos(a) * 3.3, cl.y + Math.sin(a) * 3.3);
      g.strokeStyle = 'rgba(30,30,24,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.stroke(); }
    for (let k = 0; k < 30; k++) { const q = P(cl.x + rand(-3, 3), cl.y + rand(-3, 3)); g.fillStyle = 'rgba(70,110,50,0.45)'; g.beginPath(); g.ellipse(q.x, q.y, 4 + rnd() * 6, 2 + rnd() * 2, 0, 0, Math.PI * 2); g.fill(); }
    const s = C; g.strokeStyle = 'rgba(255,210,110,0.7)'; g.lineWidth = 3;               // 가운데 방패·검 문장
    g.beginPath(); g.moveTo(s.x, s.y - 16); g.lineTo(s.x + 18, s.y - 6); g.lineTo(s.x + 14, s.y + 8); g.lineTo(s.x, s.y + 16); g.lineTo(s.x - 14, s.y + 8); g.lineTo(s.x - 18, s.y - 6); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(s.x - 26, s.y + 10); g.lineTo(s.x + 26, s.y - 10); g.stroke();
  } else if (A === 'moon') {                              // 달의 성소: 은빛 초승달 문양 + 하얀 꽃잎 길
    ell(cl.x, cl.y, 2.5, 'rgba(220,235,255,0.08)'); ell(cl.x, cl.y, 2.5, null, 'rgba(220,235,255,0.55)', 2.5); ell(cl.x, cl.y, 3.7, null, 'rgba(220,235,255,0.3)', 1.5);
    const s = C; g.fillStyle = 'rgba(235,245,255,0.6)'; g.beginPath(); g.ellipse(s.x, s.y, 30, 15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(40,70,60,0.9)'; g.beginPath(); g.ellipse(s.x + 9, s.y - 2, 26, 13, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, q = P(cl.x + Math.cos(a) * 3.1, cl.y + Math.sin(a) * 3.1); g.fillStyle = 'rgba(235,245,255,0.6)'; g.beginPath(); g.arc(q.x, q.y, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(40,70,60,0.9)'; g.beginPath(); g.arc(q.x + 2.5, q.y - 1, 4.4, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 120; k++) { const q = P(rand(0.5, W - 0.5), rand(0.5, H - 0.5)); g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,250,0.55)' : 'rgba(255,190,225,0.5)'; g.beginPath(); g.ellipse(q.x, q.y, 2.5, 1.3, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}

// ---------------- 전장 장치 그리기 (drawObstacle에서) ----------------
function drawArenaObstacle(ctx, o, s, sc) {
  const T = G.time, hot = G.hazards && G.hazards.some(h => h.shape);   // 기믹이 돌고 있으면 장치가 더 빛남
  if (o.type === 'runestone') {                         // 룬석: 이끼 낀 선돌 + 초록 룬
    const h = 50 * sc, w = 11 * sc;
    ctx.fillStyle = '#5e6058'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y); ctx.lineTo(s.x - w * 0.75, s.y - h); ctx.lineTo(s.x + w * 0.2, s.y - h - 6 * sc); ctx.lineTo(s.x + w * 0.8, s.y - h + 4); ctx.lineTo(s.x + w, s.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#787a70'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y); ctx.lineTo(s.x - w * 0.75, s.y - h); ctx.lineTo(s.x - w * 0.2, s.y - h - 3); ctx.lineTo(s.x - w * 0.3, s.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e7a3a'; ctx.fillRect(s.x - w, s.y - 8, w * 1.2, 5);
    const g = 0.55 + 0.45 * Math.sin(T * 2.4 + o.v * 6) + (hot ? 0.4 : 0);
    ctx.shadowColor = '#7dff8a'; ctx.shadowBlur = 12 * g; ctx.strokeStyle = `rgba(150,255,170,${Math.min(1, 0.5 + 0.4 * g)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - h * 0.8); ctx.lineTo(s.x, s.y - h * 0.3); ctx.moveTo(s.x, s.y - h * 0.7); ctx.lineTo(s.x + 5, s.y - h * 0.6); ctx.moveTo(s.x, s.y - h * 0.5); ctx.lineTo(s.x - 5, s.y - h * 0.4); ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (o.type === 'rockpillar') {                 // 돌기둥: 굵은 원기둥 + 금 + 부서진 꼭대기 (홉고블린 돌진을 막음)
    const h = 92 * sc, w = 17 * sc;
    ctx.fillStyle = '#3c3630'; ctx.beginPath(); ctx.ellipse(s.x, s.y, w + 6, (w + 6) * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    const gr = ctx.createLinearGradient(s.x - w, 0, s.x + w, 0); gr.addColorStop(0, '#8a8278'); gr.addColorStop(0.45, '#6a635a'); gr.addColorStop(1, '#3e3832');
    ctx.fillStyle = gr; ctx.fillRect(s.x - w, s.y - h, w * 2, h);
    ctx.beginPath(); ctx.ellipse(s.x, s.y, w, w * 0.5, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#9a9288'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y - h); ctx.lineTo(s.x - w * 0.4, s.y - h - 9); ctx.lineTo(s.x + w * 0.1, s.y - h - 3); ctx.lineTo(s.x + w * 0.6, s.y - h - 11); ctx.lineTo(s.x + w, s.y - h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,18,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s.x - 4, s.y - h + 10); ctx.lineTo(s.x + 3, s.y - h * 0.6); ctx.lineTo(s.x - 2, s.y - h * 0.35); ctx.lineTo(s.x + 6, s.y - 10); ctx.stroke();
    ctx.fillStyle = '#4e7a3a'; ctx.fillRect(s.x - w, s.y - 12, w * 0.9, 6);
  } else if (o.type === 'tent') {                       // 가죽 천막
    const w = 34 * sc, h = 46 * sc;
    ctx.fillStyle = '#5a4026'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y + 4); ctx.lineTo(s.x, s.y - h); ctx.lineTo(s.x + w, s.y + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5a36'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y + 4); ctx.lineTo(s.x, s.y - h); ctx.lineTo(s.x - 4, s.y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e140a'; ctx.beginPath(); ctx.moveTo(s.x - 8, s.y + 5); ctx.lineTo(s.x + 2, s.y - h * 0.45); ctx.lineTo(s.x + 12, s.y + 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 2; for (const d of [-0.5, 0.5]) { ctx.beginPath(); ctx.moveTo(s.x + d * w, s.y - h * 0.48 + 2); ctx.lineTo(s.x + d * w * 0.5, s.y - h * 0.48 - 6); ctx.stroke(); }
    ctx.strokeStyle = '#4a3218'; ctx.beginPath(); ctx.moveTo(s.x, s.y - h); ctx.lineTo(s.x + 3, s.y - h - 12); ctx.stroke();
    ctx.fillStyle = '#d8d0b8'; ctx.beginPath(); ctx.arc(s.x + 3, s.y - h - 14, 4, 0, Math.PI * 2); ctx.fill();
  } else if (o.type === 'wardrum') {                    // 전쟁 북 (돌격대 예고 때 둥둥 흔들림)
    const lane = G.hazards && G.hazards.some(h => h.shape === 'lanes' && G.time < h.t0), bob = lane ? Math.abs(Math.sin(T * 14)) * 3 : 0;
    const w = 18 * sc, h = 22 * sc;
    ctx.fillStyle = '#6a3a1e'; ctx.fillRect(s.x - w, s.y - h - bob, w * 2, h); ctx.beginPath(); ctx.ellipse(s.x, s.y - bob, w, w * 0.45, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#a02a1a'; ctx.fillRect(s.x - w, s.y - h * 0.75 - bob, w * 2, 3); ctx.fillRect(s.x - w, s.y - h * 0.3 - bob, w * 2, 3);
    ctx.fillStyle = '#d8c098'; ctx.beginPath(); ctx.ellipse(s.x, s.y - h - bob, w, w * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4026'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x + w - 2, s.y - h - 14 - bob * 3); ctx.lineTo(s.x + 4, s.y - h - bob); ctx.stroke();
  } else if (o.type === 'banner') {                     // 고블린 전쟁 깃발
    const h = 70 * sc;
    ctx.strokeStyle = '#4a3218'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - h); ctx.stroke();
    ctx.fillStyle = '#8a1e14'; ctx.beginPath(); ctx.moveTo(s.x, s.y - h + 2);
    for (let i = 0; i <= 6; i++) ctx.lineTo(s.x + i * 4.5, s.y - h + 2 + Math.sin(T * 5 + i * 0.8 + o.v * 6) * 3);
    for (let i = 6; i >= 0; i--) ctx.lineTo(s.x + i * 4.5, s.y - h + 30 + (i % 2 ? 5 : 0) + Math.sin(T * 5 + i * 0.8 + o.v * 6) * 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcb8'; ctx.beginPath(); ctx.arc(s.x + 13, s.y - h + 16 + Math.sin(T * 5 + 3 + o.v * 6) * 3, 5, 0, Math.PI * 2); ctx.fill();
  } else if (o.type === 'stake') {                      // 뾰족 말뚝
    ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x, s.y - 26 * sc); ctx.lineTo(s.x + 4, s.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(s.x - 3, s.y - 10, 2, 9);
  } else if (o.type === 'lantern') {                    // 물속 돌 등롱 (은은한 불빛)
    const h = 44 * sc;
    ctx.fillStyle = '#6e7a72'; ctx.fillRect(s.x - 9, s.y - 6, 18, 6); ctx.fillRect(s.x - 4, s.y - h * 0.55, 8, h * 0.5);
    ctx.fillStyle = '#7e8a82'; ctx.fillRect(s.x - 9, s.y - h * 0.75, 18, h * 0.22);
    const f = 0.7 + 0.3 * Math.sin(T * 3 + o.v * 6); ctx.shadowColor = '#ffcf6a'; ctx.shadowBlur = 16 * f;
    ctx.fillStyle = `rgba(255,210,110,${0.8 * f})`; ctx.fillRect(s.x - 5, s.y - h * 0.72, 10, h * 0.15); ctx.shadowBlur = 0;
    ctx.fillStyle = '#566058'; ctx.beginPath(); ctx.moveTo(s.x - 15, s.y - h * 0.75); ctx.lineTo(s.x, s.y - h); ctx.lineTo(s.x + 15, s.y - h * 0.75); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e7a3a'; ctx.fillRect(s.x - 9, s.y - 4, 7, 3);
  } else if (o.type === 'ruinpillar') {                 // 부서진 사당 기둥
    const h = 54 * sc, w = 12 * sc;
    ctx.fillStyle = '#6a7068'; ctx.fillRect(s.x - w, s.y - h, w * 2, h); ctx.fillStyle = '#868c84'; ctx.fillRect(s.x - w, s.y - h, w * 0.7, h);
    ctx.fillStyle = '#6a7068'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y - h); ctx.lineTo(s.x - 2, s.y - h - 10); ctx.lineTo(s.x + 4, s.y - h - 2); ctx.lineTo(s.x + w, s.y - h - 7); ctx.lineTo(s.x + w, s.y - h); ctx.fill();
    ctx.fillStyle = '#4e7a3a'; for (let i = 0; i < 4; i++) ctx.fillRect(s.x - w + i * 5, s.y - h * (0.2 + 0.18 * i), 6, 4);
    ctx.fillStyle = '#868c84'; ctx.beginPath(); ctx.ellipse(s.x + 18, s.y - 3, 9, 4, 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (o.type === 'barricade') {                  // 나무 방책 (엄폐물)
    const w = 26 * sc;
    for (const [dx, a] of [[-6, -0.5], [6, 0.5], [0, 0]]) { ctx.save(); ctx.translate(s.x + dx * sc, s.y - 8); ctx.rotate(a);
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-4, -26 * sc, 8, 30 * sc); ctx.fillStyle = '#8a6a44'; ctx.fillRect(-4, -26 * sc, 3, 30 * sc);
      ctx.fillStyle = '#c8b090'; ctx.beginPath(); ctx.moveTo(-4, -26 * sc); ctx.lineTo(0, -34 * sc); ctx.lineTo(4, -26 * sc); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#5a3c20'; ctx.fillRect(s.x - w, s.y - 20 * sc, w * 2, 6); ctx.fillRect(s.x - w, s.y - 10 * sc, w * 2, 6);
    ctx.fillStyle = '#7a5634'; ctx.fillRect(s.x - w, s.y - 20 * sc, w * 2, 2);
  } else if (o.type === 'trophy') {                     // 사냥 전리품 장대 (뿔 달린 해골)
    ctx.strokeStyle = '#4a3218'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - 56 * sc); ctx.stroke();
    ctx.fillStyle = '#e0d6bc'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 58 * sc, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1410'; ctx.fillRect(s.x - 4, s.y - 60 * sc, 2, 3); ctx.fillRect(s.x + 2, s.y - 60 * sc, 2, 3);
    ctx.strokeStyle = '#d8ccb0'; ctx.lineWidth = 2; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s.x + d * 5, s.y - 64 * sc); ctx.quadraticCurveTo(s.x + d * 18, s.y - 70 * sc, s.x + d * 14, s.y - 84 * sc); ctx.stroke(); }
  } else if (o.type === 'moonstone') {                  // 달의 돌: 흰 선돌 + 초승달 (안전지대가 되면 환하게)
    const h = 58 * sc, w = 12 * sc, safe = G.hazards && G.hazards.some(z => z.shape === 'safe' && z.zones.some(q => Math.hypot(q.x - o.x, q.y - o.y) < 1.6));
    ctx.fillStyle = '#b8bcc4'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y); ctx.quadraticCurveTo(s.x - w - 2, s.y - h * 0.7, s.x, s.y - h); ctx.quadraticCurveTo(s.x + w + 2, s.y - h * 0.7, s.x + w, s.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8dce4'; ctx.beginPath(); ctx.moveTo(s.x - w, s.y); ctx.quadraticCurveTo(s.x - w - 2, s.y - h * 0.7, s.x, s.y - h); ctx.lineTo(s.x - 2, s.y); ctx.closePath(); ctx.fill();
    const g = (safe ? 1 : 0.45) * (0.7 + 0.3 * Math.sin(T * 2 + o.v * 6));
    ctx.shadowColor = '#cfe8ff'; ctx.shadowBlur = (safe ? 30 : 10) * g;
    ctx.fillStyle = `rgba(220,240,255,${0.5 + 0.5 * g})`; ctx.beginPath(); ctx.arc(s.x, s.y - h * 0.55, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a4a8b0'; ctx.beginPath(); ctx.arc(s.x + 3, s.y - h * 0.57, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4e7a3a'; ctx.fillRect(s.x - w, s.y - 6, w, 4);
  } else return false;
  return true;
}
