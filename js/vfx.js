// ============================================================
// vfx.js — 기술 연출: 도트 입자, 히트스톱, 캐릭터 동작(모션), 특수 이펙트
//  그림을 새로 그리지 않고 같은 스프라이트를 움직여서 기술마다 다른 손맛을 냄
// ============================================================

// ---------------- 도트 입자 ----------------
// opt: n, color(s), speed, up(위로 튀는 힘), life, size, grav, toward(빨려 들어갈 대상)
function spawnParticles(x, y, opt) {
  const n = opt.n || 8;
  const colors = Array.isArray(opt.color) ? opt.color : [opt.color || '#fff'];
  for (let i = 0; i < n; i++) {
    const a = opt.dir ? Math.atan2(opt.dir.y, opt.dir.x) + rand(-0.7, 0.7) : Math.random() * Math.PI * 2, sp = (opt.speed || 2) * rand(0.4, 1);   // dir: 그 방향으로 튐 (무구 파편)
    G.particles.push({
      x, y, z: opt.z || 0.3,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (opt.up || 2) * rand(0.5, 1.2),
      t: 0, max: (opt.life || 0.5) * rand(0.7, 1.2), size: opt.size || 3,
      grav: opt.grav === undefined ? 9 : opt.grav, color: colors[i % colors.length], toward: opt.toward || null,
    });
  }
}
function updateParticles(dt) {
  for (const p of G.particles) {
    p.t += dt;
    if (p.toward && !p.toward.dead) {          // 흡혈 방울처럼 대상에게 빨려 들어감
      const d = norm(p.toward.x - p.x, p.toward.y - p.y);
      p.vx += d.x * 30 * dt; p.vy += d.y * 30 * dt;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.z += p.vz * dt; p.vz -= p.grav * dt;
    if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
  }
  G.particles = G.particles.filter(p => p.t < p.max);
}
function drawParticles(ctx) {
  for (const p of G.particles) {
    const s = ISO.toScreen(p.x, p.y), k = p.t / p.max;
    ctx.globalAlpha = 1 - k * k;
    ctx.fillStyle = p.color;
    const sz = Math.max(1, Math.round(p.size * (1 - k * 0.5)));
    ctx.fillRect(Math.round(s.x - sz / 2), Math.round(s.y - p.z * 32 - sz / 2), sz, sz);   // 각진 도트
  }
  ctx.globalAlpha = 1;
}

// ---------------- 히트스톱 (타격 순간 잠깐 멈춤) ----------------
function hitStop(t) { G.hitstop = Math.max(G.hitstop || 0, t); }

// ---------------- 캐릭터 동작 ----------------
// kind: jump(뛰어올라 내려찍기) / spin(회전) / lunge(앞으로 찌르기) / charge(기 모으며 떨림) / flurry(좌우 번갈아 찌르기) / dash(돌진 기울기)
function setMotion(u, kind, dur, extra) { u.motion = Object.assign({ kind, t: 0, dur }, extra || {}); }
function updateMotion(u, dt) {
  if (!u.motion) return;
  u.motion.t += dt;
  if (u.motion.t >= u.motion.dur) u.motion = null;
}
// 그리기용 변형값: dx(화면 가로), dy(위아래), rot(회전), sx·sy(늘림), glow(빛 색)
function motionTransform(u) {
  const m = u.motion, out = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, glow: null };
  if (!m) return out;
  const k = clamp(m.t / m.dur, 0, 1);
  switch (m.kind) {
    case 'jump': {
      const up = k < 0.75 ? Math.sin(k / 0.75 * Math.PI / 2) : 1 - (k - 0.75) / 0.25;   // 천천히 올라 빠르게 내려찍음
      out.dy = -up * 26;
      if (k > 0.75) { out.sx = 1.15; out.sy = 0.85; }                                   // 착지 찌그러짐
      out.rot = -0.25 * up;
      break;
    }
    case 'spin': out.rot = k * Math.PI * 2 * (m.turns || 2); out.dy = -Math.sin(k * Math.PI) * 6; break;
    case 'lunge': out.dx = Math.sin(k * Math.PI) * 12; out.rot = 0.15 * Math.sin(k * Math.PI); break;
    case 'charge':
      out.dx = rand(-2, 2); out.dy = rand(-1.5, 1.5);
      out.sx = 1 + 0.08 * k; out.sy = 1 - 0.06 * k; out.glow = m.color || '#ff3a2a';
      break;
    case 'flurry': {
      const n = m.hits || 4, ph = (k * n) % 1;
      out.dx = Math.sin(ph * Math.PI) * 9; out.rot = (Math.floor(k * n) % 2 ? 0.2 : -0.2) * Math.sin(ph * Math.PI);
      break;
    }
    case 'dash': out.rot = 0.3; out.sx = 1.12; out.sy = 0.92; break;
  }
  return out;
}

// ---------------- 특수 이펙트 그리기 (Render.drawEffect에서 호출) ----------------
function drawVfxEffect(ctx, e, k, s) {
  if (drawIceVoltFx(ctx, e, k, s)) return true;
  switch (e.type) {
    case 'crack': {                                   // 바닥 균열
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = e.color; ctx.lineWidth = 2;
      for (const c of e.lines) {
        ctx.beginPath(); ctx.moveTo(s.x, s.y);
        for (const pt of c) { const q = ISO.toScreen(e.x + pt[0], e.y + pt[1]); ctx.lineTo(q.x, q.y); }
        ctx.stroke();
      }
      return true;
    }
    case 'arc': {                                     // 크게 베는 초승달 궤적
      ctx.globalAlpha = 1 - k;
      const r = e.r * 30 * (0.8 + 0.4 * k), a0 = e.ang - 1.1, a1 = e.ang + 1.1;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 24, r, r * 0.55, 0, a0, a1);
      ctx.ellipse(s.x + Math.cos(e.ang) * r * 0.25, s.y - 24 + Math.sin(e.ang) * r * 0.12, r * 0.8, r * 0.4, 0, a1, a0, true);
      ctx.fill();
      return true;
    }
    case 'whirl': {                                   // 회전 궤적 (플레이어 따라감)
      const u = e.follow || e, p = ISO.toScreen(u.x, u.y);
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.strokeStyle = e.color; ctx.lineWidth = 5;
      const rx = e.r * 32, ry = e.r * 16, a = k * Math.PI * 4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 20, rx, ry, 0, a, a + Math.PI * 1.3); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y - 20, rx * 0.8, ry * 0.8, 0, a + Math.PI, a + Math.PI * 2); ctx.stroke();
      return true;
    }
    case 'cone': {                                    // 앞쪽 부채꼴 충격
      ctx.globalAlpha = 0.6 * (1 - k);
      ctx.fillStyle = e.color;
      const r = e.r * (0.6 + 0.4 * k);
      ctx.beginPath(); ctx.moveTo(s.x, s.y);
      for (let i = 0; i <= 8; i++) {
        const a = e.ang - e.spread / 2 + e.spread * i / 8;
        const q = ISO.toScreen(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath(); ctx.fill();
      return true;
    }
    case 'flyshield': {                               // 날아가는 방패
      const a = ISO.toScreen(e.x, e.y), b = ISO.toScreen(e.x2, e.y2);
      const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - 26;
      ctx.save(); ctx.translate(x, y); ctx.rotate(k * Math.PI * 6);
      ctx.fillStyle = '#c83a3a'; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8c070'; ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
      return true;
    }
    case 'pillar': {                                  // 땅기둥: 바닥 경고 → 기둥이 솟음
      const W = 14, h = Math.min(1, k * 1.6) * 46;
      ctx.globalAlpha = 0.35 + 0.35 * k;
      ctx.strokeStyle = e.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, e.r * 32, e.r * 16, 0, 0, Math.PI * 2); ctx.stroke();
      if (k > 0.35) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#8a6a3a'; ctx.fillRect(s.x - W / 2, s.y - h, W, h);
        ctx.fillStyle = '#c9a25a'; ctx.fillRect(s.x - W / 2, s.y - h, W / 2, h);
        ctx.fillStyle = '#5a4428'; ctx.beginPath(); ctx.moveTo(s.x - W / 2, s.y - h); ctx.lineTo(s.x, s.y - h - 10); ctx.lineTo(s.x + W / 2, s.y - h); ctx.fill();
      }
      return true;
    }
    case 'curse': {                                   // 고블린 킹 저주 낙인: 보라 원이 차오르고 룬이 돎 → 터짐
      const R = e.r * CFG.TILE_W / Math.SQRT2;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = `rgba(120,60,200,${0.12 + 0.25 * k})`; ctx.strokeStyle = '#b07aff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `rgba(190,120,255,${0.25 + 0.35 * k})`;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * k, R * 0.5 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6dff8a'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) { const a = G.time * 3 + i * 2.09; ctx.beginPath(); ctx.ellipse(s.x + Math.cos(a) * R * 0.6, s.y + Math.sin(a) * R * 0.3, 4, 2, 0, 0, Math.PI * 2); ctx.stroke(); }
      return true;
    }
    case 'rockfall': {                                // 낙석: 바닥 그림자 원이 진해지며 돌이 위에서 떨어짐
      const R = e.r * CFG.TILE_W / Math.SQRT2;
      ctx.globalAlpha = 0.25 + 0.45 * k; ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * (0.4 + 0.6 * k), R * 0.5 * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      const fall = Math.pow(k, 2), y = s.y - 420 * (1 - fall), sz = 14 + 6 * k;   // 가속하며 떨어짐
      ctx.globalAlpha = Math.min(1, k * 3);
      if (e.spike) {                                  // 종유석: 끝이 아래로 뾰족한 돌기둥
        const L = 34 + 6 * Math.sin(e.seed * 5), W = 9;
        ctx.fillStyle = '#5a534b'; ctx.beginPath(); ctx.moveTo(s.x - W, y - L - 6); ctx.lineTo(s.x + W, y - L - 6); ctx.lineTo(s.x + 2, y); ctx.lineTo(s.x - 1, y - 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7a7268'; ctx.beginPath(); ctx.moveTo(s.x - W + 2, y - L - 6); ctx.lineTo(s.x - 2, y - L - 6); ctx.lineTo(s.x - 1, y - 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(150,200,220,0.6)'; ctx.fillRect(s.x - 1, y - 8, 2, 4);    // 물기
        return true;
      }
      ctx.save(); ctx.translate(s.x, y - sz); ctx.rotate(e.seed + k * 4);
      ctx.fillStyle = '#5a534b'; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, rr = sz * (0.75 + 0.25 * Math.sin(e.seed * 3 + i * 2)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a7268'; ctx.beginPath(); ctx.ellipse(-sz * 0.25, -sz * 0.25, sz * 0.4, sz * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return true;
    }
    case 'fireblast': {                               // 점화 폭발: 섬광 → 솟는 불덩이 + 바닥 충격파
      const R = e.r * CFG.TILE_W / Math.SQRT2, pw = e.power || 0.5;   // 바닥 원 크기 = 실제 피해 범위
      // 바닥 충격파 (두 겹)
      for (const [d, w] of [[0, 5], [0.12, 3]]) {
        const q = clamp((k - d) / (1 - d), 0, 1); if (q <= 0) continue;
        ctx.globalAlpha = (1 - q) * 0.9; ctx.strokeStyle = e.sun ? (d ? '#ffffff' : '#ffe14d') : (d ? '#ffd23f' : '#ff7a3d'); ctx.lineWidth = w * (1 - q) + 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, R * (0.3 + 1.15 * q), R * 0.5 * (0.3 + 1.15 * q), 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 바닥에서 솟는 반구 (점점 커짐 → 마지막에 흐려짐)
      const g = 1 - Math.pow(1 - Math.min(1, k / 0.7), 2.2);                 // 0.7까지 부풀어 오름
      const rx = R * (0.15 + 0.95 * g), ry = rx * 0.5, h = rx * (0.75 + 0.25 * pw);
      const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const dome = () => { ctx.beginPath(); ctx.ellipse(s.x, s.y, rx, h, 0, Math.PI, Math.PI * 2); ctx.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI); ctx.closePath(); };
      ctx.globalAlpha = 0.92 * fade;
      const grd = ctx.createRadialGradient(s.x, s.y - h * 0.35, rx * 0.05, s.x, s.y - h * 0.2, rx * 1.05);
      if (e.sun) { grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, '#fff3a0'); grd.addColorStop(0.7, '#ffd23f'); grd.addColorStop(1, 'rgba(230,150,20,0.7)'); }   // 태양검: 노란 태양
      else { grd.addColorStop(0, '#fff6c0'); grd.addColorStop(0.35, '#ffd23f'); grd.addColorStop(0.7, '#ff7a3d'); grd.addColorStop(1, 'rgba(200,40,10,0.75)'); }
      ctx.fillStyle = grd; dome(); ctx.fill();
      ctx.globalAlpha = fade; ctx.strokeStyle = '#fff1a0'; ctx.lineWidth = 2;       // 반구 테두리
      ctx.beginPath(); ctx.ellipse(s.x, s.y, rx, h, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;   // 윗부분 하이라이트
      ctx.beginPath(); ctx.ellipse(s.x - rx * 0.15, s.y - h * 0.15, rx * 0.6, h * 0.7, 0, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
      const fr = rx * 0.55, cy = s.y - h * 1.05;                             // 연기는 반구 꼭대기 위로
      // 연기 (뒤로 갈수록)
      if (k > 0.35) {
        const q = (k - 0.35) / 0.65;
        ctx.globalAlpha = 0.45 * (1 - q); ctx.fillStyle = '#3a302a';
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2 + e.seed;
          ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * fr * 0.6, cy - 10 * q + Math.sin(a) * fr * 0.3 - 18 * q, fr * (0.3 + 0.25 * q), 0, Math.PI * 2); ctx.fill();
        }
      }
      // 첫 순간 하얀 섬광
      if (k < 0.12) {
        ctx.globalAlpha = 1 - k / 0.12; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(s.x, s.y - 16, R * (0.35 + 0.3 * pw), 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }
    case 'sunsword': {                                // 태양검: 적 머리 위에 생김(0~0.25) → 내리꽂힘(~0.3) → 꽂힌 채 타오름 → 사라짐
      const u = e.follow || e, c = ISO.toScreen(u.x, u.y), big = e.big !== false, sc = big ? 1 : 0.7;
      const L = 120 * sc, W = 11 * sc, hk = e.hitK || 0.3;
      let tipY, a = 1;
      if (k < 0.25) { const q = k / 0.25; tipY = c.y - 150 * sc - 20 * (1 - q); a = q; }          // 머리 위에서 나타나 빛남
      else if (k < hk) { const q = (k - 0.25) / (hk - 0.25); tipY = c.y - 150 * sc + (150 * sc - 8) * q * q; }   // 쾅
      else { tipY = c.y - 8; a = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1; }                                // 꽂힘
      const baseY = tipY - L, x = c.x;
      ctx.globalAlpha = a; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 28;
      // 칼날 (아래를 향함)
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath(); ctx.moveTo(x - W, baseY); ctx.lineTo(x + W, baseY); ctx.lineTo(x + W * 0.8, tipY - L * 0.14); ctx.lineTo(x, tipY); ctx.lineTo(x - W * 0.8, tipY - L * 0.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(x - W * 0.35, baseY); ctx.lineTo(x + W * 0.35, baseY); ctx.lineTo(x, tipY - L * 0.1); ctx.closePath(); ctx.fill();
      // 가드 + 손잡이 + 끝 장식
      ctx.fillStyle = '#d9a520'; ctx.fillRect(x - W * 2.4, baseY - 6 * sc, W * 4.8, 7 * sc);
      ctx.fillStyle = '#8a5a12'; ctx.fillRect(x - W * 0.45, baseY - 30 * sc, W * 0.9, 24 * sc);
      ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(x, baseY - 33 * sc, 5 * sc, 0, Math.PI * 2); ctx.fill();
      // 나타날 때 머리 위 빛 고리
      if (k < hk) {                                    // 나타날 때 칼 뒤에 작은 태양 (빛살 회전)
        const hy = tipY - L * 0.55, rr = 22 * sc, rot = k * 6;
        ctx.globalAlpha = 0.55 * a; ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3;
        for (let i = 0; i < 12; i++) { const an = rot + i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * rr * 1.2, hy + Math.sin(an) * rr * 1.2); ctx.lineTo(x + Math.cos(an) * rr * 1.9, hy + Math.sin(an) * rr * 1.9); ctx.stroke(); }
        ctx.globalAlpha = 0.35 * a; ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(x, hy, rr, 0, Math.PI * 2); ctx.fill();
      }
      // 꽂힌 뒤: 바닥에 불꽃 고리 + 칼에서 불티
      if (k >= hk) {
        const q = (k - hk) / (1 - hk);
        ctx.globalAlpha = 0.5 * (1 - q); ctx.fillStyle = '#ffe14d';
        ctx.beginPath(); ctx.ellipse(x, c.y, 34 * sc * (0.6 + q), 15 * sc * (0.6 + q), 0, 0, Math.PI * 2); ctx.fill();
        if (Math.random() < 0.5) spawnParticles(u.x, u.y, { n: 1, color: ['#fff3a0', '#ffd23f'], speed: 0.4, up: 3, z: 1.2 * sc, life: 0.5 });
      }
      ctx.shadowBlur = 0;
      return true;
    }
    case 'volcano': {                                 // 화산: 땅이 솟아 분화구에서 용암
      const h = Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * 34 * (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3a2a18';
      ctx.beginPath(); ctx.moveTo(s.x - 34, s.y); ctx.lineTo(s.x - 9, s.y - h); ctx.lineTo(s.x + 9, s.y - h); ctx.lineTo(s.x + 34, s.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4428';
      ctx.beginPath(); ctx.moveTo(s.x - 34, s.y); ctx.lineTo(s.x - 9, s.y - h); ctx.lineTo(s.x, s.y - h); ctx.lineTo(s.x - 10, s.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a3d'; ctx.shadowColor = '#ff5a2a'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - h, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      return true;
    }
    case 'lavabomb': {                                // 용암탄: 예고 원 + 포물선으로 날아와 떨어짐
      const a = ISO.toScreen(e.x0, e.y0);
      ctx.globalAlpha = 0.3 + 0.5 * k; ctx.strokeStyle = '#ff5a2a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, e.r * 32 * k, e.r * 16 * k, 0, 0, Math.PI * 2); ctx.stroke();
      const x = a.x + (s.x - a.x) * k, y = a.y + (s.y - a.y) * k - 34 - Math.sin(k * Math.PI) * 110 + 34 * k;
      ctx.globalAlpha = 1; ctx.fillStyle = '#ff7a3d'; ctx.shadowColor = '#ff5a2a'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a18'; ctx.fillRect(x - 2, y - 2, 3, 3);
      ctx.shadowBlur = 0;
      return true;
    }
    case 'shatter': {                                 // 깨짐: 바닥 서리 원 + 사방으로 튀는 얼음 조각
      const R = e.r * CFG.TILE_W / Math.SQRT2, sd = e.seed || 0;
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.fillStyle = '#dff4ff';
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * (0.4 + 0.6 * Math.min(1, k * 3)), R * 0.5 * (0.4 + 0.6 * Math.min(1, k * 3)), 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * (0.3 + k), R * 0.5 * (0.3 + k), 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 10; i++) {                  // 얼음 조각
        const a = sd + i * 0.63, d = R * (0.2 + 0.9 * k) * (0.6 + (i % 3) * 0.2);
        const x = s.x + Math.cos(a) * d, y = s.y - 20 + Math.sin(a) * d * 0.5 - Math.sin(k * Math.PI) * (16 + (i % 4) * 6);
        ctx.fillStyle = i % 2 ? '#ffffff' : '#9fdcff';
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill();
      }
      return true;
    }
    case 'raise': {                                   // 망자 일어남: 바닥 서리 문양 + 솟는 냉기
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
      ctx.strokeStyle = '#9fdcff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 26, 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 16, 8, k * 2, 0, Math.PI * 2); ctx.stroke();
      const g = ctx.createLinearGradient(s.x, s.y, s.x, s.y - 70);
      g.addColorStop(0, 'rgba(191,232,255,0.7)'); g.addColorStop(1, 'rgba(191,232,255,0)');
      ctx.fillStyle = g; ctx.fillRect(s.x - 14, s.y - 70 * k, 28, 70 * k);
      return true;
    }
    case 'frostwave': {                               // 한파: 화면이 하얗게 얼어붙고 서리 고리가 퍼짐
      const W = ctx.canvas.width, Hh = ctx.canvas.height;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.max(0, (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85)) * 0.55;
      const g = ctx.createRadialGradient(W / 2, Hh / 2, Hh * 0.2, W / 2, Hh / 2, Hh * 0.9);
      g.addColorStop(0, 'rgba(235,248,255,0.35)'); g.addColorStop(1, 'rgba(220,242,255,1)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
      ctx.restore();
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      const R = 40 + 900 * k;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#9fdcff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * 0.85, R * 0.425, 0, 0, Math.PI * 2); ctx.stroke();
      return true;
    }
    case 'flash': {                                   // 타격 섬광
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, rr = (i % 2 ? 6 : 18) * e.r * (1 + k);
        ctx.lineTo(s.x + Math.cos(a) * rr, s.y - 24 + Math.sin(a) * rr * 0.7);
      }
      ctx.closePath(); ctx.fill();
      return true;
    }
  }
  return false;
}

// 바닥 균열 모양 미리 만들기 (방사형 지그재그)
function makeCrack(n, len) {
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rand(-0.3, 0.3), pts = [];
    for (let j = 1; j <= 3; j++) {
      const r = len * j / 3;
      pts.push([Math.cos(a + rand(-0.25, 0.25)) * r, Math.sin(a + rand(-0.25, 0.25)) * r]);
    }
    lines.push(pts);
  }
  return lines;
}

// ============================================================
// 냉기·뇌기 화려한 연출 (2026-12-08, 사용자: "얼음이랑 번개 이펙트가 너무 쪼금해")
// ============================================================
// 얼음 폭발: 섬광 → 바닥 서리 + 사방으로 솟는 얼음 가시 → 깨지며 흩어짐
function iceBurstFx(x, y, R, pw, depth) {
  pw = clamp(pw == null ? 0.5 : pw, 0, 1);
  addEffect({ type: 'iceburst', x, y, max: 0.75 + 0.25 * pw, r: R, power: pw, seed: Math.random() * 6 });
  G.decals.push({ x, y, r: R * 0.85, t: 2.5, max: 2.5, ice: true });                  // 서리 자국
  spawnParticles(x, y, { n: 18 + 16 * pw, color: ['#ffffff', '#dff4ff', '#9fdcff', '#5ab0e0'], speed: 3.5 + 3 * pw, up: 4 + 3 * pw, size: 3, life: 0.75 });   // 얼음 조각
  spawnParticles(x, y, { n: 10, color: ['#ffffff', '#eaf8ff'], speed: 1, up: 1.2, grav: -0.8, size: 4, life: 1.2, z: 0.5 });   // 눈가루
  G.shake = Math.max(G.shake || 0, (0.12 + 0.18 * pw) * (depth ? 0.6 : 1));
  if (!depth) hitStop(0.03 + 0.05 * pw);
}
// 냉기 적중: 작은 눈꽃 + 조각 (같은 적에 0.12초에 한 번)
function iceHitFx(t, crit) {
  if (G.time < (t.iceFxT || 0)) return;
  t.iceFxT = G.time + 0.12;
  addEffect({ type: 'frosthit', x: t.x, y: t.y, max: crit ? 0.45 : 0.32, r: crit ? 1.5 : 1, seed: Math.random() * 6 });
  spawnParticles(t.x, t.y, { n: crit ? 8 : 4, color: ['#ffffff', '#bfe8ff', '#8fdcff'], speed: 2, up: 2.2, size: 2, life: 0.45, z: 0.5 });
}
// 번개 폭발: 섬광 + 바닥에 번쩍이는 전기 고리 + 사방으로 뻗는 번개 줄기
function voltBurstFx(x, y, R, pw, depth) {
  pw = clamp(pw == null ? 0.5 : pw, 0, 1);
  addEffect({ type: 'voltburst', x, y, max: 0.5 + 0.2 * pw, r: R, power: pw, seed: Math.random() * 6 });
  G.decals.push({ x, y, r: R * 0.7, t: 1.8, max: 1.8, volt: true });
  spawnParticles(x, y, { n: 20 + 16 * pw, color: ['#ffffff', '#e6dcff', '#b49cff', '#8a5cff'], speed: 5 + 3 * pw, up: 3 + 2 * pw, size: 2, life: 0.45, grav: 2 });
  G.shake = Math.max(G.shake || 0, (0.12 + 0.18 * pw) * (depth ? 0.6 : 1));
  if (!depth) hitStop(0.02 + 0.05 * pw);
}
// 하늘에서 내리치는 낙뢰
function skyBoltFx(x, y, big) {
  addEffect({ type: 'skybolt', x, y, max: big ? 0.4 : 0.3, r: big ? 1.4 : 1, seed: Math.random() * 6 });
  spawnParticles(x, y, { n: big ? 18 : 10, color: ['#ffffff', '#e6dcff', '#b49cff'], speed: 4, up: 3, size: 2, life: 0.4, grav: 2 });
}
// 뇌기 적중: 작은 스파크 (같은 적에 0.1초에 한 번)
function voltHitFx(t, crit) {
  if (G.time < (t.voltFxT || 0)) return;
  t.voltFxT = G.time + 0.1;
  addEffect({ type: 'zaphit', x: t.x, y: t.y, max: crit ? 0.3 : 0.22, r: crit ? 1.5 : 1, seed: Math.random() * 6 });
}
// 들쭉날쭉한 번개 줄 (화면 좌표)
function jaggedPath(ctx, ax, ay, bx, by, seg, amp) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  ctx.beginPath(); ctx.moveTo(ax, ay);
  for (let i = 1; i < seg; i++) { const q = i / seg, o = rand(-amp, amp) * Math.sin(q * Math.PI); ctx.lineTo(ax + dx * q + nx * o, ay + dy * q + ny * o); }
  ctx.lineTo(bx, by);
}
function strokeBolt(ctx, ax, ay, bx, by, col, w, amp) {
  const L = Math.hypot(bx - ax, by - ay), seg = Math.max(4, Math.round(L / 14));
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = col; ctx.shadowBlur = 14 * w;
  jaggedPath(ctx, ax, ay, bx, by, seg, amp); ctx.strokeStyle = col; ctx.globalAlpha *= 0.75; ctx.lineWidth = 6 * w; ctx.stroke();
  ctx.globalAlpha /= 0.75;
  jaggedPath(ctx, ax, ay, bx, by, seg, amp * 0.6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2 * w; ctx.stroke();
  for (let i = 0; i < 2; i++) {                                    // 곁가지
    const q = rand(0.25, 0.75), sx = ax + (bx - ax) * q, sy = ay + (by - ay) * q, a = Math.atan2(by - ay, bx - ax) + rand(-1.1, 1.1), l = L * rand(0.12, 0.25);
    jaggedPath(ctx, sx, sy, sx + Math.cos(a) * l, sy + Math.sin(a) * l, 3, 5); ctx.strokeStyle = col; ctx.lineWidth = 1.6 * w; ctx.stroke();
  }
  ctx.restore();
}
function drawIceShard(ctx, x, y, h, w, lean, a) {               // 땅에서 솟은 얼음 가시 (밑동 x,y)
  const tx = x + lean * h, ty = y - h;
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, 'rgba(90,170,225,0.9)'); g.addColorStop(0.55, 'rgba(190,232,255,0.92)'); g.addColorStop(1, 'rgba(255,255,255,0.98)');
  ctx.globalAlpha = a; ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.7 + lean * h * 0.5, y - h * 0.62); ctx.lineTo(tx, ty); ctx.lineTo(x + w * 0.8 + lean * h * 0.5, y - h * 0.55); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.globalAlpha = a * 0.7; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;   // 가운데 결
  ctx.beginPath(); ctx.moveTo(x - w * 0.15, y - 1); ctx.lineTo(tx - lean * 2, ty + h * 0.12); ctx.stroke();
}
function drawIceVoltFx(ctx, e, k, s) {
  switch (e.type) {
    case 'iceburst': {
      const R = e.r * CFG.TILE_W / Math.SQRT2, pw = e.power || 0.5, sd = e.seed || 0;
      const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, grow = Math.min(1, k / 0.18);
      // 바닥 서리
      ctx.globalAlpha = 0.55 * fade;
      const gd = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, R * 1.1);
      gd.addColorStop(0, 'rgba(240,250,255,0.95)'); gd.addColorStop(0.6, 'rgba(160,215,250,0.6)'); gd.addColorStop(1, 'rgba(120,190,240,0)');
      ctx.fillStyle = gd; ctx.beginPath(); ctx.ellipse(s.x, s.y, R * 1.1 * (0.4 + 0.6 * grow), R * 0.55 * (0.4 + 0.6 * grow), 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;   // 서리 결
      for (let i = 0; i < 9; i++) {
        const a = sd + i / 9 * Math.PI * 2, l = R * (0.6 + 0.4 * Math.sin(sd * 3 + i)) * grow;
        ctx.beginPath(); ctx.moveTo(s.x, s.y);
        const mx = s.x + Math.cos(a + 0.15) * l * 0.5, my = s.y + Math.sin(a + 0.15) * l * 0.25;
        ctx.lineTo(mx, my); ctx.lineTo(s.x + Math.cos(a) * l, s.y + Math.sin(a) * l * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a + 0.9) * l * 0.2, my + Math.sin(a + 0.9) * l * 0.1); ctx.stroke();
      }
      // 충격파 두 겹
      for (const [d, col, w] of [[0, '#ffffff', 5], [0.1, '#8fdcff', 3]]) {
        const q = clamp((k - d) / (0.8 - d), 0, 1); if (q <= 0 || q >= 1) continue;
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = col; ctx.lineWidth = w * (1 - q) + 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, R * (0.3 + 1.2 * q), R * 0.5 * (0.3 + 1.2 * q), 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 얼음 가시 (뒤에서 앞으로)
      const n = 7 + Math.round(6 * pw), list = [];
      for (let i = 0; i < n; i++) {
        const a = sd + i / n * Math.PI * 2 + Math.sin(sd + i) * 0.3, d = R * (0.35 + 0.5 * ((i * 7 + 3) % 5) / 4);
        list.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * 0.5, h: (20 + 22 * pw) * (0.7 + 0.5 * ((i * 3) % 4) / 3) * (0.7 + 0.3 * e.r), w: 5 + 3 * pw, lean: Math.cos(a) * 0.35, delay: (i % 3) * 0.03 });
      }
      list.push({ x: s.x, y: s.y + 1, h: (38 + 30 * pw) * (0.8 + 0.2 * e.r), w: 9 + 4 * pw, lean: 0.05, delay: 0 });   // 가운데 큰 가시
      list.sort((a, b) => a.y - b.y);
      ctx.save(); ctx.shadowColor = '#9fdcff'; ctx.shadowBlur = 14;
      for (const sp of list) {
        const g2 = clamp((k - sp.delay) / 0.14, 0, 1); if (g2 <= 0) continue;
        const up = 1 - Math.pow(1 - g2, 3), brk = k > 0.55 ? (k - 0.55) / 0.45 : 0;   // 솟음 → 깨지며 가라앉음
        drawIceShard(ctx, sp.x, sp.y + brk * 6, sp.h * up * (1 - brk * 0.6), sp.w, sp.lean, 1 - brk);
      }
      ctx.restore();
      if (k < 0.12) {                                                  // 섬광
        ctx.globalAlpha = 1 - k / 0.12; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(s.x, s.y - 18, R * (0.35 + 0.3 * pw), 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }
    case 'frosthit': {                                               // 눈꽃
      const cy = s.y - 30, rr = (12 + 10 * k) * e.r, rot = (e.seed || 0) + k * 2.5;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.shadowColor = '#8fdcff'; ctx.shadowBlur = 10; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = rot + i / 6 * Math.PI * 2, ex = s.x + Math.cos(a) * rr, ey = cy + Math.sin(a) * rr;
        ctx.beginPath(); ctx.moveTo(s.x, cy); ctx.lineTo(ex, ey); ctx.stroke();
        const bx = s.x + Math.cos(a) * rr * 0.6, by = cy + Math.sin(a) * rr * 0.6;
        for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + sgn * 0.8) * rr * 0.3, by + Math.sin(a + sgn * 0.8) * rr * 0.3); ctx.stroke(); }
      }
      ctx.globalAlpha = (1 - k) * 0.6; ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.arc(s.x, cy, rr * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return true;
    }
    case 'voltburst': {
      const R = e.r * CFG.TILE_W / Math.SQRT2, pw = e.power || 0.5;
      const fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, grow = 1 - Math.pow(1 - Math.min(1, k / 0.25), 2);
      // 보랏빛 돔
      ctx.globalAlpha = 0.55 * fade;
      const gd = ctx.createRadialGradient(s.x, s.y - R * 0.2, 2, s.x, s.y - R * 0.15, R * 1.05);
      gd.addColorStop(0, 'rgba(255,255,255,0.95)'); gd.addColorStop(0.35, 'rgba(214,200,255,0.75)'); gd.addColorStop(1, 'rgba(120,80,230,0)');
      ctx.fillStyle = gd; ctx.beginPath(); ctx.ellipse(s.x, s.y - R * 0.15 * grow, R * grow, R * 0.75 * grow, 0, 0, Math.PI * 2); ctx.fill();
      // 바닥 전기 고리 (매 프레임 흔들림)
      ctx.save(); ctx.shadowColor = VOLT_COLOR; ctx.shadowBlur = 16; ctx.lineJoin = 'round';
      for (const [rk, col, w] of [[1, VOLT_COLOR, 4], [0.92, '#ffffff', 2]]) {
        ctx.globalAlpha = fade; ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, rr = R * rk * grow * (1 + rand(-0.08, 0.08)); const px = s.x + Math.cos(a) * rr, py = s.y + Math.sin(a) * rr * 0.5; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
      ctx.restore();
      // 사방으로 뻗는 번개 줄기
      ctx.globalAlpha = fade;
      const arms = 6 + Math.round(5 * pw);
      for (let i = 0; i < arms; i++) {
        if (Math.random() < 0.25) continue;
        const a = (e.seed || 0) + i / arms * Math.PI * 2 + rand(-0.2, 0.2), rr = R * grow * rand(0.85, 1.15);
        strokeBolt(ctx, s.x, s.y - 16, s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr * 0.5, i % 2 ? '#ffffff' : VOLT_COLOR, 0.7, 7);
      }
      if (k < 0.12) {
        ctx.globalAlpha = 1 - k / 0.12; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(s.x, s.y - 16, R * (0.4 + 0.3 * pw), 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }
    case 'skybolt': {
      const fl = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, w = e.r;
      ctx.globalAlpha = fl * (Math.random() < 0.15 ? 0.5 : 1);
      strokeBolt(ctx, s.x + rand(-30, 30), s.y - 460, s.x, s.y - 8, VOLT_COLOR, 1.3 * w, 22);
      ctx.globalAlpha = 0.7 * fl; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 4, 30 * w * (0.6 + k), 13 * w * (0.6 + k), 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9 * fl; ctx.strokeStyle = VOLT_COLOR; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 4, 46 * w * (0.4 + k), 20 * w * (0.4 + k), 0, 0, Math.PI * 2); ctx.stroke();
      return true;
    }
    case 'thornburst': {                                             // 덩굴 가시: 땅에서 휘어진 가시 덩굴이 솟았다 가라앉음
      const R = e.r * CFG.TILE_W / Math.SQRT2, sd = e.seed || 0, up = k < 0.2 ? 1 - Math.pow(1 - k / 0.2, 3) : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#3a6a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      const list = [];
      for (let i = 0; i < 9; i++) { const a = sd + i / 9 * Math.PI * 2, d = R * (0.2 + 0.7 * ((i * 5) % 9) / 8); list.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * 0.5, h: (22 + 18 * ((i * 7) % 5) / 4) * e.r, lean: Math.cos(a) * 0.4 }); }
      list.sort((a, b) => a.y - b.y);
      ctx.globalAlpha = 1;
      for (const t of list) {
        const h = t.h * up, tx = t.x + t.lean * h, ty = t.y - h;
        ctx.fillStyle = '#4a8a2a'; ctx.strokeStyle = '#2a4a1a'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(t.x - 5, t.y); ctx.quadraticCurveTo(t.x - 3 + t.lean * h * 0.3, t.y - h * 0.6, tx, ty); ctx.quadraticCurveTo(t.x + 3 + t.lean * h * 0.5, t.y - h * 0.5, t.x + 5, t.y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c8e890'; for (let j = 1; j <= 2; j++) { const q = j / 3, px = t.x + (tx - t.x) * q, py = t.y + (ty - t.y) * q; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 6, py - 2); ctx.lineTo(px + 1, py + 2); ctx.fill(); }   // 가시
      }
      return true;
    }
    case 'druidnova': {                                              // 달빛 폭발: 분홍·흰 별빛이 퍼짐
      const R = e.r * CFG.TILE_W / Math.SQRT2, g = 1 - Math.pow(1 - Math.min(1, k / 0.35), 2), fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
      ctx.globalAlpha = 0.5 * fade;
      const gd = ctx.createRadialGradient(s.x, s.y - 20, 2, s.x, s.y - 10, R);
      gd.addColorStop(0, 'rgba(255,255,255,0.95)'); gd.addColorStop(0.4, 'rgba(255,200,230,0.6)'); gd.addColorStop(1, 'rgba(180,255,230,0)');
      ctx.fillStyle = gd; ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, R * g, R * 0.6 * g, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, R * g, R * 0.5 * g, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffa8d8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(s.x, s.y, R * g * 0.85, R * 0.42 * g, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.shadowColor = '#ffd0ec'; ctx.shadowBlur = 16; ctx.fillStyle = '#ffffff';
      const cy = s.y - 40, L = 30 + 40 * g;                          // 가운데 별
      ctx.globalAlpha = fade;
      ctx.beginPath(); ctx.moveTo(s.x, cy - L); ctx.lineTo(s.x + 5, cy); ctx.lineTo(s.x, cy + L); ctx.lineTo(s.x - 5, cy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s.x - L, cy); ctx.lineTo(s.x, cy + 5); ctx.lineTo(s.x + L, cy); ctx.lineTo(s.x, cy - 5); ctx.closePath(); ctx.fill();
      ctx.restore();
      return true;
    }
    case 'zaphit': {
      const cy = s.y - 28, rr = 16 * e.r;
      ctx.globalAlpha = 1 - k;
      for (let i = 0; i < 3; i++) { const a = rand(0, Math.PI * 2); strokeBolt(ctx, s.x, cy, s.x + Math.cos(a) * rr, cy + Math.sin(a) * rr, i ? VOLT_COLOR : '#ffffff', 0.5, 4); }
      ctx.save(); ctx.globalAlpha = (1 - k) * 0.85; ctx.fillStyle = '#ffffff'; ctx.shadowColor = VOLT_COLOR; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(s.x, cy, 5 * e.r * (1 - k) + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      return true;
    }
  }
  return false;
}
