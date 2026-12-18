// ============================================================
// render_map.js — 맵 바닥(초원·늪·동굴·알현실) 캐시 그리기 · 늪 물·안개 · 장애물 · 금화 더미
// ============================================================

Object.assign(Render, {
  // 바닥은 층마다 한 번만 그려서 캐시
  // ---------- 초원 바닥 (1~10층) : 이미지 없이 코드로, 배치는 G.map (map.js) ----------
  buildGrassFloor(c) {
    const g = c.getContext('2d'), TW = CFG.TILE_W, TH = CFG.TILE_H, W = CFG.MAP_W, H = CFG.MAP_H, M = G.map;
    let seed = M.seed;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (x, y) => ISO.toScreen(x, y);
    const mix = (a, b, t) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
      const ch = sh => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
      return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1); };
    const dryTo = '#8a8a46';                                                  // 마른 풀 쪽으로 섞기 (6층~)
    const grass = c0 => M.dry ? mix(c0, dryTo, M.dry) : c0;
    const cl = M.clearing;
    const inClear = (x, y, pad) => cl && Math.hypot(x - cl.x, y - cl.y) < cl.r + (pad || 0);

    // 절벽 단면 (흙 + 위쪽 풀 끝자락)
    const L = P(0, H), B = P(W, H), Rr = P(W, 0), thick = 26;
    const face = (a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y + thick); g.lineTo(a.x, a.y + thick); g.fill(); };
    face(L, B, '#5a4630'); face(B, Rr, '#46371f');
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let k = 0; k < 60; k++) { const q = rnd(), side = rnd() < 0.5; const a = side ? L : B, b = side ? B : Rr;
      g.fillRect(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q + 6 + rnd() * 16, 3 + rnd() * 5, 2); }
    g.strokeStyle = grass('#3f6b2c'); g.lineWidth = 4;
    g.beginPath(); g.moveTo(L.x, L.y + 1); g.lineTo(B.x, B.y + 1); g.lineTo(Rr.x, Rr.y + 1); g.stroke();

    // 타일
    const greens = ['#56843e', '#5b8a42', '#4f7c39', '#61904a', '#53813d'];
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const top = P(i, j), cx = i + 0.5, cy = j + 0.5;
      let col = grass(greens[Math.floor(rnd() * greens.length)]);
      const pd = M.pathDist(cx, cy);
      if (pd < 0.75 || inClear(cx, cy)) col = ['#8a6e48', '#93764e', '#82663f'][Math.floor(rnd() * 3)];
      else if (pd < 1.2 || inClear(cx, cy, 0.6)) col = grass(['#6f7a40', '#76803f'][Math.floor(rnd() * 2)]);
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + TW / 2, top.y + TH / 2); g.lineTo(top.x, top.y + TH); g.lineTo(top.x - TW / 2, top.y + TH / 2); g.closePath();
      g.fillStyle = col; g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 1; g.stroke();
    }
    g.save();                                                                  // 이후 바닥 장식은 맵 안에서만
    { const c0 = P(0, 0), c1 = P(W, 0), c2 = P(W, H), c3 = P(0, H);
      g.beginPath(); g.moveTo(c0.x, c0.y); g.lineTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.lineTo(c3.x, c3.y); g.closePath(); g.clip(); }
    for (let k = 0; k < 26; k++) {                                            // 빛·그늘 얼룩
      const s = P(rnd() * W, rnd() * H), r = 18 + rnd() * 40;
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,200,0.05)' : 'rgba(0,40,0,0.07)';
      g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); g.fill();
    }
    // 시냇물 (+ 흙길과 만나는 곳 다리)
    if (M.stream && M.stream.length > 1) {
      g.save();                                                                // 맵 마름모 안에서만
      const c0 = P(0, 0), c1 = P(W, 0), c2 = P(W, H), c3 = P(0, H);
      g.beginPath(); g.moveTo(c0.x, c0.y); g.lineTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.lineTo(c3.x, c3.y); g.closePath(); g.clip();
      const line = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); M.stream.forEach((p, i) => { const s = P(p.x, p.y); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.stroke(); };
      line(34, '#6f6a44'); line(26, '#3f7fb0'); line(16, '#5aa6d6'); line(4, 'rgba(255,255,255,0.35)');
      let lastB = null;
      for (const p of M.stream) if (M.pathDist(p.x, p.y) < 0.6 && (!lastB || Math.hypot(p.x - lastB.x, p.y - lastB.y) > 2)) {   // 길과 만나는 곳마다 다리
        lastB = p;
        const s = P(p.x, p.y);
        for (let k = -2; k <= 2; k++) { g.fillStyle = k % 2 ? '#8a5e34' : '#9b6c3e'; g.fillRect(s.x - 18 + k * 2, s.y - 4 + k * 3.2, 36, 4); }
      }
      g.restore();
    }
    // 보스 공터 둘레 돌 + 가운데 제단 자국
    if (cl) {
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, s = P(cl.x + Math.cos(a) * (cl.r + 0.3), cl.y + Math.sin(a) * (cl.r + 0.3));
        g.fillStyle = '#7a7a72'; g.beginPath(); g.ellipse(s.x, s.y - 3, 7, 5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#9a9a90'; g.beginPath(); g.ellipse(s.x - 2, s.y - 5, 4, 2.5, 0, 0, Math.PI * 2); g.fill();
      }
      const s = P(cl.x, cl.y); g.strokeStyle = 'rgba(120,60,140,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(s.x, s.y, 50, 25, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(s.x, s.y, 34, 17, 0, 0, Math.PI * 2); g.stroke();
    }
    // 풀숲·꽃·자갈 (꽃밭 무리 근처엔 꽃 많이)
    const flowerNear = (x, y) => M.flowerPatches.some(f => Math.hypot(f.x - x, f.y - y) < f.r);
    for (let k = 0; k < 560; k++) {
      const x = rnd() * W, y = rnd() * H, s = P(x, y), r = rnd();
      if (M.streamDist(x, y) < 0.5) continue;
      if (M.pathDist(x, y) < 0.8 || inClear(x, y)) { if (r < 0.25) { g.fillStyle = '#6a5436'; g.fillRect(s.x, s.y, 2, 2); } continue; }
      const fl = flowerNear(x, y);
      if (fl && r < 0.7 || !fl && r > 0.72 && r < 0.86) {
        g.fillStyle = ['#ffffff', '#ffe066', '#ff9ec4', '#b9a2ff', '#ff7a7a'][Math.floor(rnd() * 5)];
        g.fillRect(s.x - 1, s.y - 1, 3, 3); g.fillStyle = '#ffcf3a'; g.fillRect(s.x, s.y, 1, 1);
      } else if (r < 0.72) {
        g.strokeStyle = rnd() < 0.5 ? grass('#3f6e2c') : grass('#79a854'); g.lineWidth = 1.2;
        const h = 4 + rnd() * 5;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - 2, s.y - h); g.moveTo(s.x, s.y); g.lineTo(s.x + 0.5, s.y - h - 1); g.moveTo(s.x, s.y); g.lineTo(s.x + 3, s.y - h + 1); g.stroke();
      } else {
        g.fillStyle = '#8b8b80'; g.beginPath(); g.ellipse(s.x, s.y, 2 + rnd() * 2, 1.5 + rnd(), 0, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    // 장애물 그림자 (바닥에)
    for (const o of M.obstacles) {
      const s = P(o.x, o.y), w = (o.type === 'tree' ? 26 : o.type === 'bigrock' ? 26 : 16) * o.s;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(s.x + 4, s.y + 2, w, w * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  },

  // ---------- 늪지 정원 (21~40층) ----------
  // 질척한 이끼 땅 + 진흙 길(나무 판자 다리) + 탁한 물웅덩이(연잎·물풀) + 갈대·이끼 덤불
  buildSwampFloor(c) {
    const g = c.getContext('2d'), TW = CFG.TILE_W, TH = CFG.TILE_H, W = CFG.MAP_W, H = CFG.MAP_H, M = G.map;
    let seed = M.seed;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (x, y) => ISO.toScreen(x, y);
    const cl = M.clearing;
    const inClear = (x, y, pad) => cl && Math.hypot(x - cl.x, y - cl.y) < cl.r + (pad || 0);
    // 단면: 젖은 진흙 + 물이 스민 줄
    const L = P(0, H), B = P(W, H), Rr = P(W, 0), thick = 26;
    const face = (a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y + thick); g.lineTo(a.x, a.y + thick); g.fill(); };
    face(L, B, '#3e3a26'); face(B, Rr, '#302d1c');
    g.fillStyle = 'rgba(80,120,90,0.25)';
    for (let k = 0; k < 40; k++) { const q = rnd(), side = rnd() < 0.5; const a = side ? L : B, b = side ? B : Rr;
      g.fillRect(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q + 3, 2, 6 + rnd() * 16); }
    g.strokeStyle = '#3c5a2e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(L.x, L.y + 1); g.lineTo(B.x, B.y + 1); g.lineTo(Rr.x, Rr.y + 1); g.stroke();
    // 타일: 이끼 낀 땅 (군데군데 진흙)
    const moss = ['#3f5a32', '#44603a', '#3a542e', '#4a6538', '#41583a'];
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const top = P(i, j), cx = i + 0.5, cy = j + 0.5;
      let col = moss[Math.floor(rnd() * moss.length)];
      if (rnd() < 0.18) col = ['#4e4a30', '#55502f'][Math.floor(rnd() * 2)];
      if (inClear(cx, cy) && !cl.lake) col = ['#5a5236', '#625a3a', '#544c32'][Math.floor(rnd() * 3)];
      else if (M.pathDist(cx, cy) < 1.0) col = ['#4c4630', '#524b33'][Math.floor(rnd() * 2)];
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + TW / 2, top.y + TH / 2); g.lineTo(top.x, top.y + TH); g.lineTo(top.x - TW / 2, top.y + TH / 2); g.closePath();
      g.fillStyle = col; g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.06)'; g.lineWidth = 1; g.stroke();
    }
    g.save();
    { const c0 = P(0, 0), c1 = P(W, 0), c2 = P(W, H), c3 = P(0, H);
      g.beginPath(); g.moveTo(c0.x, c0.y); g.lineTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.lineTo(c3.x, c3.y); g.closePath(); g.clip(); }
    for (let k = 0; k < 30; k++) {                                            // 진흙·그늘 얼룩
      const s = P(rnd() * W, rnd() * H), r = 18 + rnd() * 46;
      g.fillStyle = rnd() < 0.5 ? 'rgba(70,60,30,0.16)' : 'rgba(0,25,10,0.12)';
      g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.5, 0, 0, Math.PI * 2); g.fill();
    }
    // 진흙 길 (가운데가 더 질척)
    const line = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); M.path.forEach((p, i) => { const s = P(p.x, p.y); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.stroke(); };
    line(30, 'rgba(70,60,36,0.55)'); line(18, 'rgba(92,78,46,0.6)');
    // 물웅덩이: 진흙 테두리 → 탁한 물 → 안쪽 어두움 → 물풀 점 → 연잎
    const poolPath = (p, k) => { g.beginPath();
      for (let a = 0; a <= 40; a++) { const t = a / 40 * Math.PI * 2, w = 1 + 0.08 * Math.sin(t * 3 + p.seed) + 0.05 * Math.sin(t * 5 + p.seed * 2);
        const lx = Math.cos(t) * p.rx * k * w, ly = Math.sin(t) * p.ry * k * w, x = p.x + lx * Math.cos(p.a) - ly * Math.sin(p.a), y = p.y + lx * Math.sin(p.a) + ly * Math.cos(p.a), s = P(x, y);
        a ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); } g.closePath(); };
    // 겹친 웅덩이는 하나로 이어지게: 테두리 → 물가 선 → 물 → 깊은 곳 순서로 전부 그린 뒤 장식
    for (const p of M.pools) { poolPath(p, 1.12); g.fillStyle = '#4a4128'; g.fill(); }
    for (const p of M.pools) { poolPath(p, 1.0); g.strokeStyle = 'rgba(150,190,150,0.45)'; g.lineWidth = 4; g.stroke(); }
    for (const p of M.pools) { poolPath(p, 0.985); g.fillStyle = '#2f4a3c'; g.fill(); }
    // 깊은 곳: 웅덩이 전체 모양(합친 것)을 흐리게 번진 그림으로 → 물가에서 멀수록 어두움. 겹친 웅덩이도 한 덩어리로 보임
    {
      const mk = document.createElement('canvas'); mk.width = c.width; mk.height = c.height;
      const m = mk.getContext('2d'), gg = g;
      for (const p of M.pools) { m.beginPath();
        for (let a = 0; a <= 40; a++) { const t = a / 40 * Math.PI * 2, w = 1 + 0.08 * Math.sin(t * 3 + p.seed) + 0.05 * Math.sin(t * 5 + p.seed * 2);
          const lx = Math.cos(t) * p.rx * w, ly = Math.sin(t) * p.ry * w, x = p.x + lx * Math.cos(p.a) - ly * Math.sin(p.a), y = p.y + lx * Math.sin(p.a) + ly * Math.cos(p.a), q = P(x, y);
          a ? m.lineTo(q.x, q.y) : m.moveTo(q.x, q.y); } m.closePath(); m.fillStyle = '#000'; m.fill(); }
      for (const p of M.pools) for (const i of p.islands || []) { const q = P(i.x, i.y), rx = i.r * TW / 1.45 + 6; m.globalCompositeOperation = 'destination-out'; m.beginPath(); m.ellipse(q.x, q.y, rx, rx / 2, 0, 0, Math.PI * 2); m.fill(); m.globalCompositeOperation = 'source-over'; }
      const bl = document.createElement('canvas'); bl.width = c.width; bl.height = c.height;
      const b = bl.getContext('2d');
      b.filter = 'blur(22px)'; b.drawImage(mk, 0, 0); b.filter = 'none';
      b.globalCompositeOperation = 'source-in'; b.fillStyle = 'rgb(14,30,24)'; b.fillRect(0, 0, bl.width, bl.height);
      b.globalCompositeOperation = 'destination-in'; b.drawImage(mk, 0, 0);   // 물 밖으로 번진 건 지움
      gg.save(); gg.globalAlpha = 0.75; gg.drawImage(bl, 0, 0); gg.restore();
    }
    for (const p of M.pools) {
      const inPool = (x, y) => M.poolAt(x, y) === p;
      const n = Math.round(Math.min(p.rx * p.ry, W * H) * 10);
      for (let k = 0; k < n; k++) {                                         // 물풀 점
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.85, lx = Math.cos(a) * p.rx * r, ly = Math.sin(a) * p.ry * r;
        const x = p.x + lx * Math.cos(p.a) - ly * Math.sin(p.a), y = p.y + lx * Math.sin(p.a) + ly * Math.cos(p.a), s = P(x, y);
        if (!inPool(x, y)) continue;
        g.fillStyle = rnd() < 0.5 ? 'rgba(110,150,70,0.5)' : 'rgba(80,120,60,0.4)'; g.fillRect(s.x, s.y, 2 + rnd() * 3, 1.5);
      }
      const lp = p.full ? 22 : Math.max(1, Math.round(p.rx * p.ry * 0.8)) + Math.floor(rnd() * 2);
      for (let k = 0; k < lp; k++) {                                        // 연잎 (가끔 분홍 꽃)
        const a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.5, lx = Math.cos(a) * p.rx * r, ly = Math.sin(a) * p.ry * r;
        const wx = p.full ? 0.5 + rnd() * (W - 1) : p.x + lx * Math.cos(p.a) - ly * Math.sin(p.a), wy = p.full ? 0.5 + rnd() * (H - 1) : p.y + lx * Math.sin(p.a) + ly * Math.cos(p.a);
        if (!inPool(wx, wy)) continue;
        const s = P(wx, wy), rr = 7 + rnd() * 4, cut = rnd() * 6;
        g.fillStyle = '#4f8a3a'; g.beginPath(); g.ellipse(s.x, s.y, rr, rr * 0.5, 0, cut + 0.35, cut + Math.PI * 2 - 0.35); g.lineTo(s.x, s.y); g.fill();
        g.fillStyle = '#67a24a'; g.beginPath(); g.ellipse(s.x - 1, s.y - 1, rr * 0.5, rr * 0.25, 0, 0, Math.PI * 2); g.fill();
        if (rnd() < 0.35) { g.fillStyle = '#f0a8c8'; g.beginPath(); g.arc(s.x + 2, s.y - 3, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffe080'; g.fillRect(s.x + 1, s.y - 4, 2, 2); }
      }
    }
    for (const p of M.pools) for (const i of p.islands || []) {             // 큰 늪 안 진흙 섬 (풀 조금)
      const s = P(i.x, i.y), rx = i.r * TW / 1.45, ry = rx / 2;
      g.fillStyle = '#3a3420'; g.beginPath(); g.ellipse(s.x, s.y + 2, rx + 3, ry + 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4e4a2e'; g.beginPath(); g.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4a6538'; g.beginPath(); g.ellipse(s.x - rx * 0.2, s.y - ry * 0.2, rx * 0.6, ry * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(150,190,150,0.3)'; g.beginPath(); g.ellipse(s.x, s.y + 1, rx + 1, ry + 1, 0, 0, Math.PI); g.fill();   // 물가 거품 테
      g.fillStyle = '#4e4a2e'; g.beginPath(); g.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4a6538'; g.beginPath(); g.ellipse(s.x - rx * 0.15, s.y - ry * 0.15, rx * 0.7, ry * 0.65, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#5e7a3a'; g.lineWidth = 1.2; for (let k = 0; k < 8 + i.r * 14; k++) { const x = s.x + (rnd() - 0.5) * rx, y = s.y + (rnd() - 0.5) * ry; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y - 6); g.moveTo(x, y); g.lineTo(x + 2, y - 5); g.stroke(); }
    }
    // 길이 물웅덩이를 지나는 곳엔 나무 판자 다리
    let lastB = null;
    for (const p of M.path) if (M.poolAt(p.x, p.y) && (!lastB || Math.hypot(p.x - lastB.x, p.y - lastB.y) > 0.3)) {
      lastB = p; const s = P(p.x, p.y);
      g.fillStyle = '#3a2a18'; g.fillRect(s.x - 15, s.y - 1, 30, 4);
      g.fillStyle = (Math.round(p.x * 3) % 2) ? '#7a5a34' : '#86643a'; g.fillRect(s.x - 14, s.y - 3, 28, 4);
      g.fillStyle = '#2a1e10'; g.fillRect(s.x - 15, s.y - 2, 2, 7); g.fillRect(s.x + 13, s.y - 2, 2, 7);
    }
    // 보스 공터: 젖은 진흙 + 둘레 뼈 말뚝 + 바닥의 비늘 문양 (큰 늪이면 없음)
    if (cl && !cl.lake) {
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, s = P(cl.x + Math.cos(a) * (cl.r + 0.3), cl.y + Math.sin(a) * (cl.r + 0.3));
        g.fillStyle = '#4a3a24'; g.fillRect(s.x - 2, s.y - 14, 4, 14); g.fillStyle = '#d8d0b8'; g.beginPath(); g.arc(s.x, s.y - 16, 4, 0, Math.PI * 2); g.fill();
      }
      const s = P(cl.x, cl.y); g.strokeStyle = 'rgba(90,160,140,0.35)'; g.lineWidth = 2;
      for (const r of [50, 34]) { g.beginPath(); g.ellipse(s.x, s.y, r, r / 2, 0, 0, Math.PI * 2); g.stroke(); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.beginPath(); g.arc(s.x + Math.cos(a) * 42, s.y + Math.sin(a) * 21, 5, Math.PI, 0); g.stroke(); }
    }
    // 풀·작은 갈대·버섯·자갈
    for (let k = 0; k < 520; k++) {
      const x = rnd() * W, y = rnd() * H, s = P(x, y), r = rnd();
      if (M.poolAt(x, y)) continue;
      if (M.pathDist(x, y) < 0.7 || inClear(x, y)) { if (r < 0.3) { g.fillStyle = r < 0.12 ? 'rgba(40,60,50,0.6)' : '#3e3622'; g.fillRect(s.x, s.y, 3, 2); } continue; }
      if (r < 0.62) {
        g.strokeStyle = rnd() < 0.5 ? '#2e4a24' : '#5e7a3a'; g.lineWidth = 1.2; const h = 4 + rnd() * 6;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - 2, s.y - h); g.moveTo(s.x, s.y); g.lineTo(s.x + 1, s.y - h - 2); g.moveTo(s.x, s.y); g.lineTo(s.x + 3, s.y - h + 1); g.stroke();
      } else if (r < 0.7) {
        g.strokeStyle = '#6a6a3a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + 1, s.y - 12); g.stroke();
        g.fillStyle = '#5a3a1e'; g.fillRect(s.x - 1, s.y - 14, 3, 5);
      } else if (r < 0.74) {
        g.fillStyle = '#c8b890'; g.beginPath(); g.ellipse(s.x, s.y - 2, 3, 2, 0, Math.PI, Math.PI * 2); g.fill(); g.fillRect(s.x - 0.5, s.y - 2, 1, 2);
      } else if (r < 0.82) {
        g.fillStyle = '#5e6a52'; g.beginPath(); g.ellipse(s.x, s.y, 2 + rnd() * 2, 1.5 + rnd(), 0, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    for (const o of M.obstacles) {
      const s = P(o.x, o.y), w = (o.type === 'deadtree' ? 24 : o.type === 'mossrock' ? 20 : 14) * o.s;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(s.x + 4, s.y + 2, w, w * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  },
  // 늪 물웅덩이 움직임: 물결 고리·거품 (매 프레임)
  drawSwampWater() {
    const ctx = this.ctx, t = G.time;
    for (const p of G.map.pools) {
      const nr = p.full ? 14 : Math.min(6, 1 + Math.round(p.rx * p.ry / 1.5));
      for (let k = 0; k < nr; k++) {
        const ph = (t * 0.35 + p.seed + k * 0.37) % 1, a = p.seed * 3 + k * 2.1, r = 0.2 + ((k * 0.618) % 0.6);
        const wx = p.full ? 0.8 + ((p.seed * 7 + k * 3.71) % (CFG.MAP_W - 1.6)) : p.x + Math.cos(a) * p.rx * r * Math.cos(p.a);
        const wy = p.full ? 0.8 + ((p.seed * 3 + k * 5.13) % (CFG.MAP_H - 1.6)) : p.y + Math.sin(a) * p.ry * r;
        if (G.map.poolAt(wx, wy) !== p) continue;
        const s = ISO.toScreen(wx, wy);
        ctx.strokeStyle = `rgba(190,230,200,${(1 - ph) * 0.35})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, 4 + ph * 16, 2 + ph * 7, 0, 0, Math.PI * 2); ctx.stroke();
      }
      for (let b = 0; b < (p.full ? 6 : 1); b++) {
      const bph = (t * 0.6 + p.seed * 1.7 + b * 0.53) % 2;                   // 거품: 부풀다가 톡
      const a = p.seed * 5 + b * 2.3 + Math.floor(t * 0.3 + p.seed + b * 0.4);
      const bx = p.full ? 1 + Math.abs(Math.sin(a * 1.7)) * (CFG.MAP_W - 2) : p.x + Math.cos(a) * p.rx * 0.4, by = p.full ? 1 + Math.abs(Math.cos(a * 2.3)) * (CFG.MAP_H - 2) : p.y + Math.sin(a) * p.ry * 0.4;
      if (bph < 1 && G.map.poolAt(bx, by) === p) {
        const s = ISO.toScreen(bx, by);
        ctx.fillStyle = `rgba(170,200,150,${0.5 * (1 - bph)})`; ctx.beginPath(); ctx.arc(s.x, s.y - 1, 1.5 + bph * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(s.x - 1, s.y - 2 - bph * 2, 1, 1);
      }
      }
    }
  },
  // 늪 안개: 천천히 흘러가는 옅은 안개 (유닛 위에)
  drawSwampMist() {
    const ctx = this.ctx, t = G.time;
    ctx.save();
    for (let k = 0; k < 7; k++) {
      const x = ((k * 2.3 + t * 0.12) % (CFG.MAP_W + 4)) - 2, y = (k * 3.7) % CFG.MAP_H, s = ISO.toScreen(x, y);
      const gr = ctx.createRadialGradient(s.x, s.y - 20, 4, s.x, s.y - 20, 120);
      gr.addColorStop(0, 'rgba(200,225,205,0.07)'); gr.addColorStop(1, 'rgba(200,225,205,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(s.x, s.y - 20, 120, 50, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  // ---------- 동굴 바닥 (6~10층) ----------
  buildCaveFloor(c) {
    const g = c.getContext('2d'), TW = CFG.TILE_W, TH = CFG.TILE_H, W = CFG.MAP_W, H = CFG.MAP_H, M = G.map;
    let seed = M.seed + 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (x, y) => ISO.toScreen(x, y);
    const cl = M.clearing, inClear = (x, y, pad) => cl && Math.hypot(x - cl.x, y - cl.y) < cl.r + (pad || 0);
    // 뒤쪽 두 변: 솟은 동굴 벽
    const T0 = P(0, 0), Rr = P(W, 0), L = P(0, H), B = P(W, H), WH = 110;
    const wall = (a, b, col, col2) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y - WH); g.lineTo(a.x, a.y - WH); g.fill();
      for (let k = 0; k < 70; k++) {                                          // 바위 결
        const q = rnd(), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - rnd() * WH;
        g.fillStyle = rnd() < 0.5 ? col2 : 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y, 6 + rnd() * 14, 4 + rnd() * 8, 0, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y - 18); g.lineTo(a.x, a.y - 18); g.fill();   // 벽 밑 그늘
      // 위쪽 울퉁불퉁한 실루엣
      g.fillStyle = '#0c0b0a'; g.beginPath(); g.moveTo(a.x, a.y - WH);
      for (let k = 1; k <= 14; k++) { const q = k / 14; g.lineTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - WH - rnd() * 22); }
      g.lineTo(b.x, b.y - WH - 60); g.lineTo(a.x, a.y - WH - 60); g.fill();
    };
    wall(L, T0, '#3a3430', '#4a433d'); wall(T0, Rr, '#2e2a26', '#3d3732');
    // 앞쪽 단면
    const thick = 26, face = (a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y + thick); g.lineTo(a.x, a.y + thick); g.fill(); };
    face(L, B, '#2a2622'); face(B, Rr, '#201d1a');
    // 돌 바닥 타일
    const stones = ['#4a4540', '#45403b', '#504a44', '#423d38', '#4d4741'];
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const top = P(i, j), cx = i + 0.5, cy = j + 0.5, pd = M.pathDist(cx, cy);
      let col = stones[Math.floor(rnd() * stones.length)];
      if (pd < 0.75 || inClear(cx, cy)) col = ['#5a5249', '#5f574d', '#564e45'][Math.floor(rnd() * 3)];   // 닳은 길
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + TW / 2, top.y + TH / 2); g.lineTo(top.x, top.y + TH); g.lineTo(top.x - TW / 2, top.y + TH / 2); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1; g.stroke();
    }
    g.save();
    { g.beginPath(); g.moveTo(T0.x, T0.y); g.lineTo(Rr.x, Rr.y); g.lineTo(B.x, B.y); g.lineTo(L.x, L.y); g.closePath(); g.clip(); }
    for (let k = 0; k < 40; k++) {                                            // 균열
      const s = P(rnd() * W, rnd() * H); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(s.x, s.y); let x = s.x, y = s.y; for (let q = 0; q < 3; q++) { x += (rnd() - 0.5) * 18; y += (rnd() - 0.5) * 8; g.lineTo(x, y); } g.stroke();
    }
    for (let k = 0; k < 8; k++) {                                             // 물웅덩이
      const x = rnd() * W, y = rnd() * H; if (M.pathDist(x, y) < 1) continue;
      const s = P(x, y), r = 8 + rnd() * 14;
      g.fillStyle = 'rgba(40,70,90,0.55)'; g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(160,200,220,0.25)'; g.beginPath(); g.ellipse(s.x - r * 0.3, s.y - 1, r * 0.4, r * 0.12, 0, 0, Math.PI * 2); g.fill();
    }
    if (M.stream && M.stream.length > 1) {                                    // 지하 물길
      const line = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); M.stream.forEach((p, i) => { const s = P(p.x, p.y); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.stroke(); };
      line(34, '#2a2824'); line(26, '#1d3a52'); line(16, '#2b5a7e'); line(3, 'rgba(160,220,255,0.3)');
      let lastB = null;
      for (const p of M.stream) if (M.pathDist(p.x, p.y) < 0.6 && (!lastB || Math.hypot(p.x - lastB.x, p.y - lastB.y) > 2)) {
        lastB = p; const s = P(p.x, p.y);
        for (let k = -2; k <= 2; k++) { g.fillStyle = k % 2 ? '#5a4a38' : '#6a5844'; g.fillRect(s.x - 18 + k * 2, s.y - 4 + k * 3.2, 36, 4); }
      }
    }
    for (let k = 0; k < 260; k++) {                                           // 자갈·뼛조각
      const x = rnd() * W, y = rnd() * H, s = P(x, y), r = rnd();
      if (M.streamDist(x, y) < 0.5) continue;
      if (r < 0.75) { g.fillStyle = rnd() < 0.5 ? '#2f2b27' : '#6a645c'; g.fillRect(s.x, s.y, 2 + rnd() * 2, 2); }
      else if (r < 0.85) { g.fillStyle = '#cfc6b0'; g.fillRect(s.x - 3, s.y, 6, 2); g.fillRect(s.x - 4, s.y - 1, 2, 4); g.fillRect(s.x + 2, s.y - 1, 2, 4); }   // 뼈
      else if (M.layout === 'mushroom' || r > 0.97) { g.fillStyle = '#7ad6c0'; g.fillRect(s.x - 1, s.y - 3, 3, 3); g.fillStyle = '#d8e8d0'; g.fillRect(s.x, s.y, 1, 3); }   // 작은 버섯
    }
    if (cl) {                                                                 // 소굴: 제단 문양 + 해골 둘레
      const s = P(cl.x, cl.y);
      g.strokeStyle = 'rgba(160,60,200,0.45)'; g.lineWidth = 2;
      for (const k of [1, 0.66]) { g.beginPath(); g.ellipse(s.x, s.y, 56 * k, 28 * k, 0, 0, Math.PI * 2); g.stroke(); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, q = P(cl.x + Math.cos(a) * 1.25, cl.y + Math.sin(a) * 1.25);
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(q.x, q.y); g.stroke(); }
    }
    g.restore();
    for (const o of M.obstacles) {                                            // 장애물 그림자
      const s = P(o.x, o.y), w = (o.type === 'bigrock' ? 26 : 16) * o.s;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(s.x + 4, s.y + 2, w, w * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  },

  // 41~44층 늑대 교단 신전: 검게 그을린 돌벽(벽돌 + 해진 핏빛 휘장 + 늑대 두개골 문장), 금 간 어두운 판석, 말라붙은 핏자국, 희미한 의식 원
  buildTempleFloor(c) {
    const g = c.getContext('2d'), TW = CFG.TILE_W, TH = CFG.TILE_H, W = CFG.MAP_W, H = CFG.MAP_H, M = G.map;
    let seed = M.seed + 41;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (x, y) => ISO.toScreen(x, y);
    const T0 = P(0, 0), Rr = P(W, 0), L = P(0, H), B = P(W, H), WH = 124;
    const quad = (a, b, c2, d, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c2.x, c2.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); };
    const up = (q, h) => ({ x: q.x, y: q.y - h });
    // 벽: 큰 돌 블록 + 그을음 + 이끼 낀 아래 그늘 + 위 무너진 실루엣
    const wall = (a, b, col, alongY) => {
      quad(a, b, up(b, WH), up(a, WH), col);
      const rows = 6, n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 42);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1;
      for (let r = 1; r < rows; r++) { const h = WH * r / rows; g.beginPath(); g.moveTo(a.x, a.y - h); g.lineTo(b.x, b.y - h); g.stroke(); }
      for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
        const q = (k + (r % 2) * 0.5) / n; if (q <= 0 || q >= 1) continue;
        const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - WH * r / rows;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - WH / rows); g.stroke();
        const v = rnd(); if (v < 0.22) { g.fillStyle = v < 0.1 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)'; g.fillRect(x + 3, y - WH / rows + 3, 26, WH / rows - 5); }
      }
      for (let k = 0; k < 14; k++) {                                         // 그을음 얼룩 (위로 번짐)
        const q = rnd(), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - WH * (0.4 + rnd() * 0.5);
        const gr = g.createRadialGradient(x, y, 2, x, y, 22 + rnd() * 20); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 40, 30, 0, 0, Math.PI * 2); g.fill();
      }
      for (let k = 0; k < 6; k++) {                                          // 벽을 타고 흘러내린 핏자국
        const q = 0.05 + rnd() * 0.9, x = a.x + (b.x - a.x) * q, y0 = a.y + (b.y - a.y) * q - WH * (0.55 + rnd() * 0.3), len = 18 + rnd() * 40;
        g.fillStyle = 'rgba(90,10,18,0.55)'; g.fillRect(x, y0, 2 + rnd() * 2, len); g.beginPath(); g.arc(x + 1.5, y0 + len, 2.2, 0, Math.PI * 2); g.fill();
      }
      quad(a, b, up(b, 24), up(a, 24), 'rgba(0,0,0,0.4)');
      g.fillStyle = '#060506'; g.beginPath(); g.moveTo(a.x, a.y - WH);                    // 위: 무너진 돌 실루엣
      for (let k = 1; k <= 18; k++) { const q = k / 18; g.lineTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - WH - (k % 3 === 0 ? 4 : 10 + rnd() * 10)); }
      g.lineTo(b.x, b.y - WH - 70); g.lineTo(a.x, a.y - WH - 70); g.fill();
    };
    wall(L, T0, '#2b2528', true); wall(T0, Rr, '#221d20', false);
    // 해진 핏빛 휘장 + 늑대 두개골 문장
    const banner = (wx, wy, along, hw, len) => {
      const a = up(along === 'y' ? P(wx, wy - hw) : P(wx - hw, wy), WH - 12), b = up(along === 'y' ? P(wx, wy + hw) : P(wx + hw, wy), WH - 12);
      g.fillStyle = '#1a1214'; g.fillRect(Math.min(a.x, b.x) - 5, Math.min(a.y, b.y) - 4, Math.abs(b.x - a.x) + 10, Math.abs(b.y - a.y) + 5);   // 검은 막대
      g.fillStyle = '#4a0e16'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
      const N = 7; for (let k = N; k >= 0; k--) { const q = k / N; g.lineTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q + len * (0.75 + 0.25 * ((k % 2) ? rnd() : 0.9))); }   // 너덜너덜한 밑단
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y) + 2, Math.abs(b.x - a.x) * 0.3, len * 0.7);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2 + len * 0.4, s = 1;   // 늑대 두개골 (빛바랜 뼈색)
      g.fillStyle = '#b8a890';
      g.beginPath(); g.moveTo(cx - 10 * s, cy - 6 * s); g.lineTo(cx - 13 * s, cy - 17 * s); g.lineTo(cx - 5 * s, cy - 9 * s); g.lineTo(cx + 5 * s, cy - 9 * s); g.lineTo(cx + 13 * s, cy - 17 * s); g.lineTo(cx + 10 * s, cy - 6 * s); g.lineTo(cx + 5 * s, cy + 10 * s); g.lineTo(cx - 5 * s, cy + 10 * s); g.closePath(); g.fill();
      g.fillStyle = '#c8242a'; g.fillRect(cx - 7 * s, cy - 4 * s, 4 * s, 3 * s); g.fillRect(cx + 3 * s, cy - 4 * s, 4 * s, 3 * s);   // 붉은 눈
      g.fillStyle = '#2a1a18'; g.fillRect(cx - 2 * s, cy + 3 * s, 4 * s, 3 * s);
    };
    for (const q of [0.33, 0.66]) { banner(q * W, 0, 'x', 0.5, 70); banner(0, q * H, 'y', 0.5, 70); }
    // 앞쪽 단면
    const thick = 26;
    quad(L, B, { x: B.x, y: B.y + thick }, { x: L.x, y: L.y + thick }, '#1a1517'); quad(B, Rr, { x: Rr.x, y: Rr.y + thick }, { x: B.x, y: B.y + thick }, '#141012');
    // 바닥: 칙칙한 판석 (가끔 깨진 판·핏물 밴 판)
    const stones = ['#3a3537', '#363133', '#3d3739', '#332e30', '#38322f'];
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const top = P(i, j), cx = i + 0.5, cy = j + 0.5, pd = M.pathDist(cx, cy), v = rnd();
      let col = stones[Math.floor(rnd() * stones.length)];
      if (pd < 0.8) col = ['#45403f', '#423c3b', '#4a4341'][Math.floor(rnd() * 3)];   // 닳은 순례길
      if (v < 0.06) col = '#3a2628';                                         // 핏물 밴 판석
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + TW / 2, top.y + TH / 2); g.lineTo(top.x, top.y + TH); g.lineTo(top.x - TW / 2, top.y + TH / 2); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.2; g.stroke();
      if (v > 0.93) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.moveTo(top.x - TW * 0.3, top.y + TH * 0.5); g.lineTo(top.x + TW * 0.1, top.y + TH * 0.35); g.lineTo(top.x + TW * 0.25, top.y + TH * 0.7); g.stroke(); }   // 깨진 판
    }
    g.save();
    { g.beginPath(); g.moveTo(T0.x, T0.y); g.lineTo(Rr.x, Rr.y); g.lineTo(B.x, B.y); g.lineTo(L.x, L.y); g.closePath(); g.clip(); }
    for (let k = 0; k < 30; k++) {                                            // 균열
      const s = P(rnd() * W, rnd() * H); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(s.x, s.y); let x = s.x, y = s.y; for (let q = 0; q < 4; q++) { x += (rnd() - 0.5) * 20; y += (rnd() - 0.5) * 9; g.lineTo(x, y); } g.stroke();
    }
    for (let k = 0; k < 9; k++) {                                             // 말라붙은 핏자국 (번진 웅덩이 + 튄 방울 + 끌린 자국)
      const x = 1 + rnd() * (W - 2), y = 1 + rnd() * (H - 2), s = P(x, y), r = 10 + rnd() * 20;
      g.fillStyle = 'rgba(70,8,14,0.55)'; g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.45, rnd(), 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(40,4,8,0.5)'; g.beginPath(); g.ellipse(s.x + r * 0.2, s.y, r * 0.5, r * 0.2, 0, 0, Math.PI * 2); g.fill();
      for (let q = 0; q < 6; q++) { g.fillStyle = 'rgba(70,8,14,0.6)'; g.beginPath(); g.arc(s.x + (rnd() - 0.5) * r * 3, s.y + (rnd() - 0.5) * r, 1 + rnd() * 2, 0, Math.PI * 2); g.fill(); }
      if (rnd() < 0.4) { const e = P(x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 3); g.strokeStyle = 'rgba(60,6,12,0.4)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(e.x, e.y); g.stroke(); }
    }
    for (let n = 0, tries = 0; n < 2 && tries < 30; tries++) {                // 희미한 의식 원 (길에서 떨어진 곳)
      const x = 2.5 + rnd() * (W - 5), y = 2.5 + rnd() * (H - 5); if (M.pathDist(x, y) < 1.5) continue; n++;
      const c0 = P(x, y), R = 1.3 + rnd() * 0.5;
      g.strokeStyle = 'rgba(150,20,30,0.38)'; g.lineWidth = 2;
      for (const k of [1, 0.8]) { g.beginPath(); for (let q = 0; q <= 48; q++) { const a = q / 48 * Math.PI * 2, pt = P(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k); q ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y); } g.stroke(); }
      g.beginPath(); for (let q = 0; q <= 5; q++) { const a = (q * 2 / 5) * Math.PI * 2 - Math.PI / 2, pt = P(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8); q ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y); } g.stroke();   // 별
      g.fillStyle = 'rgba(150,20,30,0.45)';
      for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2, pt = P(x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9); g.fillRect(pt.x - 2, pt.y - 1, 4, 2); }   // 룬 점
      g.fillStyle = 'rgba(60,6,12,0.4)'; g.beginPath(); g.ellipse(c0.x, c0.y, 14, 6, 0, 0, Math.PI * 2); g.fill();
    }
    const cl = M.clearing;
    if (cl) {                                                                 // 45층 의식장: 바닥에 크게 새긴 사슬 문양 원 + 핏자국 (보스 공터)
      const c0 = P(cl.x, cl.y), R = cl.r + 0.4;
      const ring = (r, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let q = 0; q <= 64; q++) { const a = q / 64 * Math.PI * 2, pt = P(cl.x + Math.cos(a) * r, cl.y + Math.sin(a) * r); q ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y); } g.stroke(); };
      g.fillStyle = 'rgba(40,6,10,0.35)'; g.beginPath(); for (let q = 0; q <= 64; q++) { const a = q / 64 * Math.PI * 2, pt = P(cl.x + Math.cos(a) * R, cl.y + Math.sin(a) * R); q ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y); } g.fill();
      ring(R, 'rgba(160,24,34,0.5)', 3); ring(R - 0.35, 'rgba(160,24,34,0.35)', 1.5); ring(R * 0.45, 'rgba(160,24,34,0.4)', 2);
      for (let q = 0; q < 24; q++) {                                          // 사슬 고리 무늬
        const a = q / 24 * Math.PI * 2, pt = P(cl.x + Math.cos(a) * (R - 0.18), cl.y + Math.sin(a) * (R - 0.18));
        g.strokeStyle = 'rgba(90,80,80,0.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(pt.x, pt.y, 5, 2.5, a * 0.5, 0, Math.PI * 2); g.stroke();
      }
      g.strokeStyle = 'rgba(160,24,34,0.35)'; g.lineWidth = 2;
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2, pa = P(cl.x + Math.cos(a) * R * 0.45, cl.y + Math.sin(a) * R * 0.45), pb = P(cl.x + Math.cos(a) * (R - 0.35), cl.y + Math.sin(a) * (R - 0.35)); g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); }
      g.fillStyle = 'rgba(70,8,14,0.6)'; g.beginPath(); g.ellipse(c0.x, c0.y, 26, 11, 0, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 220; k++) {                                           // 돌 부스러기·뼛조각·녹은 촛농
      const x = rnd() * W, y = rnd() * H, s = P(x, y), r = rnd();
      if (r < 0.7) { g.fillStyle = rnd() < 0.5 ? '#1e1a1c' : '#554e4c'; g.fillRect(s.x, s.y, 2 + rnd() * 2, 2); }
      else if (r < 0.85) { g.fillStyle = '#a89a86'; g.fillRect(s.x - 3, s.y, 6, 2); g.fillRect(s.x - 4, s.y - 1, 2, 4); g.fillRect(s.x + 2, s.y - 1, 2, 4); }
      else if (r < 0.92) { g.fillStyle = 'rgba(200,190,160,0.5)'; g.beginPath(); g.ellipse(s.x, s.y, 3, 1.5, 0, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    for (const o of M.obstacles) {                                            // 장애물 그림자
      const s = P(o.x, o.y), w = (o.type === 'tpillar' || o.type === 'altar' ? 26 : o.type === 'wolfstatue' ? 22 : 14) * o.s;
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(s.x + 4, s.y + 2, w, w * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  },

  // 20층 고블린 킹의 알현실: 벽돌 벽 + 금 장식 띠 + 붉은 깃발, 윤나는 돌 바닥, 붉은 융단, 왕좌 단(段)
  buildThroneFloor(c) {
    const g = c.getContext('2d'), TW = CFG.TILE_W, TH = CFG.TILE_H, W = CFG.MAP_W, H = CFG.MAP_H, M = G.map, cy = M.throne.y;
    let seed = M.seed + 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const P = (x, y) => ISO.toScreen(x, y);
    const T0 = P(0, 0), Rr = P(W, 0), L = P(0, H), B = P(W, H), WH = 130;
    const quad = (a, b, c2, d, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c2.x, c2.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); };
    const up = (q, h) => ({ x: q.x, y: q.y - h });
    // 벽: 벽돌 + 아래 그늘 + 위 금장 띠
    const wall = (a, b, col, dark) => {
      quad(a, b, up(b, WH), up(a, WH), col);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
      const rows = 8, n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 30);
      for (let r = 1; r < rows; r++) { const h = WH * r / rows; g.beginPath(); g.moveTo(a.x, a.y - h); g.lineTo(b.x, b.y - h); g.stroke(); }
      for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
        const q = (k + (r % 2) * 0.5) / n; if (q <= 0 || q >= 1) continue;
        const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - WH * r / rows;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - WH / rows); g.stroke();
        if (rnd() < 0.18) { g.fillStyle = dark; g.fillRect(x + 3, y - WH / rows + 3, 10, WH / rows - 5); }
      }
      quad(a, b, up(b, 22), up(a, 22), 'rgba(0,0,0,0.35)');                            // 벽 밑 그늘
      quad(up(a, WH - 14), up(b, WH - 14), up(b, WH + 4), up(a, WH + 4), '#2a2026');    // 위 장식 띠
      g.strokeStyle = '#c9a23a'; g.lineWidth = 2;
      for (const h of [WH - 12, WH + 2]) { g.beginPath(); g.moveTo(a.x, a.y - h); g.lineTo(b.x, b.y - h); g.stroke(); }
      quad(up(a, WH + 4), up(b, WH + 4), up(b, WH + 70), up(a, WH + 70), '#0c0a0c');
    };
    wall(L, T0, '#433a40', 'rgba(255,255,255,0.04)'); wall(T0, Rr, '#372f35', 'rgba(255,255,255,0.03)');
    // 깃발: 벽을 따라 비스듬한 천 + 금 테두리 + 왕관 문양
    const banner = (wx, wy, along, hw, len, top) => {
      const a0 = along === 'y' ? P(wx, wy - hw) : P(wx - hw, wy), b0 = along === 'y' ? P(wx, wy + hw) : P(wx + hw, wy);
      const a = up(a0, WH - top), b = up(b0, WH - top), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      g.fillStyle = '#c9a23a'; g.fillRect(Math.min(a.x, b.x) - 6, Math.min(a.y, b.y) - 4, Math.abs(b.x - a.x) + 12, Math.abs(b.y - a.y) + 5);   // 깃대
      for (const [col, ins] of [['#c9a23a', 0], ['#7a1620', 3]]) {
        const ia = { x: a.x + (b.x - a.x) * ins / 40, y: a.y + (b.y - a.y) * ins / 40 }, ib = { x: b.x - (b.x - a.x) * ins / 40, y: b.y - (b.y - a.y) * ins / 40 };
        g.fillStyle = col; g.beginPath(); g.moveTo(ia.x, ia.y); g.lineTo(ib.x, ib.y); g.lineTo(ib.x, ib.y + len - ins); g.lineTo(m.x, m.y + len * 0.82 - ins); g.lineTo(ia.x, ia.y + len - ins); g.closePath(); g.fill();
      }
      const cx = m.x, cyy = m.y + len * 0.38, s = Math.min(1.4, hw * 0.9);          // 왕관 문양
      g.fillStyle = '#ffd23f'; g.beginPath();
      g.moveTo(cx - 12 * s, cyy + 7 * s); g.lineTo(cx - 12 * s, cyy - 6 * s); g.lineTo(cx - 6 * s, cyy); g.lineTo(cx, cyy - 9 * s); g.lineTo(cx + 6 * s, cyy); g.lineTo(cx + 12 * s, cyy - 6 * s); g.lineTo(cx + 12 * s, cyy + 7 * s); g.closePath(); g.fill();
      g.fillStyle = '#e04050'; g.fillRect(cx - 2 * s, cyy + 1 * s, 4 * s, 3 * s);
    };
    banner(0, cy, 'y', 1.3, 112, 6);                                               // 킹 뒤 큰 깃발
    for (const q of [0.33, 0.6, 0.82]) banner(q * W, 0, 'x', 0.55, 72, 10);
    banner(0, H * 0.07, 'y', 0.45, 60, 10); banner(0, H * 0.93, 'y', 0.45, 60, 10);
    // 앞쪽 단면
    const thick = 26;
    quad(L, B, { x: B.x, y: B.y + thick }, { x: L.x, y: L.y + thick }, '#241e22'); quad(B, Rr, { x: Rr.x, y: Rr.y + thick }, { x: B.x, y: B.y + thick }, '#1b1619');
    // 바닥: 윤나는 돌 타일 (체크)
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const top = P(i, j), base = (i + j) % 2 ? '#423b42' : '#3a343b';
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + TW / 2, top.y + TH / 2); g.lineTo(top.x, top.y + TH); g.lineTo(top.x - TW / 2, top.y + TH / 2); g.closePath();
      g.fillStyle = shade(base, Math.round((rnd() - 0.5) * 8)); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1; g.stroke();
      if (rnd() < 0.25) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.ellipse(top.x - 6, top.y + TH * 0.4, 10, 3, 0, 0, Math.PI * 2); g.fill(); }   // 윤기
    }
    g.save();
    { g.beginPath(); g.moveTo(T0.x, T0.y); g.lineTo(Rr.x, Rr.y); g.lineTo(B.x, B.y); g.lineTo(L.x, L.y); g.closePath(); g.clip(); }
    for (let k = 0; k < 18; k++) {                                            // 금 간 자국
      const s = P(rnd() * W, rnd() * H); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(s.x, s.y); let x = s.x, y = s.y; for (let q = 0; q < 3; q++) { x += (rnd() - 0.5) * 16; y += (rnd() - 0.5) * 7; g.lineTo(x, y); } g.stroke();
    }
    // 왕좌 단: 융단보다 먼저(뒤) — 윗면 + 앞 두 면 + 금 테두리, 계단 두 줄
    const dx0 = 0.2, dx1 = 3.7, dy0 = cy - 2.1, dy1 = cy + 2.1, dh = 12;
    const d1 = P(dx0, dy0), d2 = P(dx1, dy0), d3 = P(dx1, dy1), d4 = P(dx0, dy1);
    quad(d2, d3, { x: d3.x, y: d3.y + dh }, { x: d2.x, y: d2.y + dh }, '#2a2328');
    quad(d3, d4, { x: d4.x, y: d4.y + dh }, { x: d3.x, y: d3.y + dh }, '#221c21');
    quad(d1, d2, d3, d4, '#4e4550');
    g.strokeStyle = '#c9a23a'; g.lineWidth = 2; g.beginPath(); g.moveTo(d1.x, d1.y); g.lineTo(d2.x, d2.y); g.lineTo(d3.x, d3.y); g.lineTo(d4.x, d4.y); g.stroke();
    for (const s of [0.45, 0.9]) {                                             // 단 앞 계단
      const a = P(dx1 + s, dy0 + 0.6 + s), b = P(dx1 + s, dy1 - 0.6 - s);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = 'rgba(201,162,58,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y - 2); g.lineTo(b.x, b.y - 2); g.stroke();
    }
    // 붉은 융단: 입구에서 왕좌 단까지 (금 테두리 + 마름모 무늬)
    const cw = 0.85, x0 = 1.0, x1 = W + 0.2;
    quad(P(x0, cy - cw), P(x1, cy - cw), P(x1, cy + cw), P(x0, cy + cw), '#c9a23a');
    quad(P(x0 + 0.1, cy - cw + 0.12), P(x1, cy - cw + 0.12), P(x1, cy + cw - 0.12), P(x0 + 0.1, cy + cw - 0.12), '#8a1a24');
    quad(P(x0 + 0.1, cy - cw + 0.12), P(x1, cy - cw + 0.12), P(x1, cy - cw + 0.3), P(x0 + 0.1, cy - cw + 0.3), '#6a1019');
    g.strokeStyle = 'rgba(255,210,63,0.6)'; g.lineWidth = 1.5;
    for (const o of [-0.55, 0.55]) { const a = P(x0 + 0.3, cy + o), b = P(x1, cy + o); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    for (let x = x0 + 1.2; x < x1 - 0.3; x += 1.5) {
      const q = [P(x - 0.35, cy), P(x, cy - 0.32), P(x + 0.35, cy), P(x, cy + 0.32)];
      g.fillStyle = 'rgba(255,210,63,0.55)'; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill();
      const r = [P(x - 0.15, cy), P(x, cy - 0.13), P(x + 0.15, cy), P(x, cy + 0.13)];
      g.fillStyle = '#8a1a24'; g.beginPath(); r.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill();
    }
    // 킹을 중심으로 쫙 깔린 금화: 왕좌에 가까울수록 두껍게 (융단 가운데는 덜)
    { const T = M.throne || { x: 2.3, y: cy }, RR = 4.6;
      const dens = (x, y) => { const d = Math.hypot((x - T.x) * 0.85, y - T.y); let w = 1 - d / RR; if (x > T.x + 0.8 && Math.abs(y - cy) < 0.85) w *= 0.25; return w; };
      for (let k = 0; k < 60; k++) {                                          // 작은 금화 더미 (킹에 가까울수록 많이)
        const x = rnd() * 6.5, y = T.y + (rnd() - 0.5) * 2 * RR, w = dens(x, y);
        if (w <= 0.15 || rnd() > w * 1.3) continue;
        const s = P(x, y), hp = makeGoldHeap(10 + 16 * w * rnd(), 4 + 10 * w * rnd(), Math.round(20 + 60 * w), Math.floor(rnd() * 1e6) + 3, false);
        g.drawImage(hp, s.x - hp.width / 4, s.y - hp.height / 2 + 8, hp.width / 2, hp.height / 2);
      }
      for (let k = 0; k < 1400; k++) {                                        // 낱개 금화
        const x = rnd() * 7.5, y = T.y + (rnd() - 0.5) * 2 * (RR + 0.6), w = dens(x, y) + 0.12;
        if (w <= 0 || rnd() > w) continue;
        const s = P(x, y), c = rnd();
        g.fillStyle = c < 0.6 ? '#ffd23f' : c < 0.85 ? '#e8b838' : '#fff0a0'; g.beginPath(); g.ellipse(s.x, s.y, 3.2, 1.6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#a87a1a'; g.fillRect(s.x - 1.5, s.y + 0.5, 3, 1);
        if (rnd() < 0.04) { g.fillStyle = ['#e04050', '#4ab4ff', '#6dff8a', '#c06bff'][Math.floor(rnd() * 4)]; g.fillRect(s.x + 2, s.y - 2, 3, 3); }   // 보석
      }
      for (let k = 0; k < 10; k++) {                                          // 굴러다니는 금잔·작은 상자
        const x = T.x + 0.5 + rnd() * 2.5, y = T.y + (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() * 2), s = P(x, y);
        if (rnd() < 0.5) { g.fillStyle = '#e0b030'; g.fillRect(s.x - 2, s.y - 9, 4, 9); g.beginPath(); g.ellipse(s.x, s.y - 10, 6, 2.5, 0, 0, Math.PI * 2); g.fill(); }
        else { g.fillStyle = '#5a3a1a'; g.fillRect(s.x - 8, s.y - 8, 16, 9); g.fillStyle = '#ffd23f'; g.fillRect(s.x - 8, s.y - 5, 16, 2); }
      }
    }
    for (let k = 0; k < 60; k++) {                                            // 흩어진 금화·뼛조각
      const x = rnd() * W, y = rnd() * H, s = P(x, y), r = rnd();
      if (Math.abs(y - cy) < 1) continue;
      if (r < 0.55) { g.fillStyle = rnd() < 0.5 ? '#2a2428' : '#5a5258'; g.fillRect(s.x, s.y, 2, 2); }
      else if (r < 0.85 && x < 6) { g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(s.x, s.y, 3, 1.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#a87a1a'; g.fillRect(s.x - 1, s.y, 3, 1); }
      else if (r >= 0.85) { g.fillStyle = '#cfc6b0'; g.fillRect(s.x - 3, s.y, 6, 2); g.fillRect(s.x - 4, s.y - 1, 2, 4); g.fillRect(s.x + 2, s.y - 1, 2, 4); }
    }
    g.restore();
    for (const o of M.obstacles) {                                            // 장애물 그림자
      const s = P(o.x, o.y), w = (o.type === 'pillar' ? 24 : 16) * o.s;
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(s.x + 5, s.y + 3, w, w * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  },

  // 5층: 맵 뒤쪽 꼭짓점(계단 쪽)에 동굴 입구
  drawCaveEntrance(g) {
    const P = (x, y) => ISO.toScreen(x, y), st = G.map.stairs, at = P(-0.15, st.y + 0.2);   // 왼쪽 뒤 벽, 계단 바로 뒤
    const cx = at.x, cy = at.y + 4;
    g.fillStyle = '#4a443e';                                                  // 바위 언덕
    g.beginPath(); g.moveTo(cx - 170, cy + 10); g.quadraticCurveTo(cx - 140, cy - 120, cx - 30, cy - 150); g.quadraticCurveTo(cx + 60, cy - 170, cx + 120, cy - 110);
    g.quadraticCurveTo(cx + 170, cy - 60, cx + 170, cy + 10); g.closePath(); g.fill();
    g.fillStyle = '#5a534b';
    for (const [dx, dy, rx, ry] of [[-110, -60, 40, 30], [90, -70, 44, 32], [-40, -120, 50, 26], [40, -130, 40, 22], [130, -20, 30, 24], [-140, -10, 28, 22]]) { g.beginPath(); g.ellipse(cx + dx, cy + dy, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#3a6a2c';                                                  // 바위 위 풀·덩굴
    for (const [dx, dy, r] of [[-90, -95, 16], [-60, -132, 12], [70, -112, 14], [110, -80, 12], [10, -150, 10]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); g.fill(); }
    // 동굴 입구 (검은 아치)
    const grd = g.createRadialGradient(cx, cy - 30, 5, cx, cy - 30, 70);
    grd.addColorStop(0, '#000000'); grd.addColorStop(0.7, '#0e0b09'); grd.addColorStop(1, '#2a241f');
    g.fillStyle = grd; g.beginPath(); g.moveTo(cx - 52, cy + 4); g.quadraticCurveTo(cx - 55, cy - 80, cx, cy - 86); g.quadraticCurveTo(cx + 55, cy - 80, cx + 52, cy + 4); g.closePath(); g.fill();
    g.strokeStyle = '#2a241f'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#d8d0bc';                                                  // 입구 위 해골 장식
    g.beginPath(); g.arc(cx, cy - 96, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#000'; g.fillRect(cx - 5, cy - 99, 3, 3); g.fillRect(cx + 2, cy - 99, 3, 3);
    G.map.torches = [{ x: 0.1, y: -0.6, sx: cx - 66, sy: cy - 40 }, { x: -0.6, y: 0.1, sx: cx + 66, sy: cy - 40 }];   // 입구 양옆 횃불
  },

  // 맵 안 장애물 (캐릭터와 깊이 정렬). 플레이어가 나무 뒤에 있으면 나무를 반투명하게
  drawObstacle(o) {
    if (o.throne) { if (o.corpse) this.drawKingCorpse(o); return; }
    if (o.type === 'rescue_npc') { Rescue.drawNpc(this.ctx, o); return; }
    if (o.type === 'altar_dog') { MoonAltar.drawDog(this.ctx, o); return; }   // 60층 제단의 무당 개   // 봉인된 방: 묶인 뱀 무희
    if (o.type === 'herocorpse') { drawHeroCorpse(this.ctx, o); return; }   // 40층 용사 쓰러진 모습   // 왕좌는 킹 그림에 포함. 쓰러지면 쓰러진 모습이 남음
    const ctx = this.ctx, s = ISO.toScreen(o.x, o.y), sc = o.s, p = G.player, M = G.map;
    const behind = p && !p.dead && (p.x + p.y) < (o.x + o.y) && Math.hypot(p.x - o.x, p.y - o.y) < 2.2;
    ctx.save();
    if (behind && (o.type === 'tree' || o.type === 'pillar' || o.type === 'deadtree' || o.type === 'rockpillar' || o.type === 'tent' || o.type === 'moonstone' || o.type === 'runestone' || o.type === 'banner' || o.type === 'ruinpillar' || o.type === 'tpillar' || o.type === 'wolfstatue')) ctx.globalAlpha = 0.45;
    const dry = M && M.dry;
    if (o.type === 'tree') {
      const sway = Math.sin(G.time * 1.3 + o.v * 6) * 1.5;
      ctx.fillStyle = '#5a3c24'; ctx.fillRect(s.x - 4 * sc, s.y - 30 * sc, 8 * sc, 30 * sc);
      ctx.fillStyle = '#6e4a2c'; ctx.fillRect(s.x - 4 * sc, s.y - 30 * sc, 3 * sc, 30 * sc);
      const cols = dry ? ['#4a5a26', '#566a2c', '#6e7e36', '#86924a'] : ['#2f5a26', '#36662b', '#4a7d36', '#5d9044'];
      for (const [dx, dy, r, ci] of [[0, -52, 24, 0], [-15, -40, 17, 1], [15, -41, 17, 1], [-5, -62, 15, 2], [7, -50, 12, 3], [-10, -48, 8, 3]]) {
        ctx.fillStyle = cols[ci]; ctx.beginPath(); ctx.arc(s.x + (dx + sway * (-dy / 60)) * sc, s.y + dy * sc, r * sc, 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.type === 'bush') {
      const cols = dry ? ['#4a5a26', '#566a2c', '#6e7e36'] : ['#2f5a26', '#36662b', '#4a7d36'];
      for (const [dx, dy, r, ci] of [[-8, -8, 10, 0], [7, -9, 11, 1], [0, -15, 9, 2]]) { ctx.fillStyle = cols[ci]; ctx.beginPath(); ctx.arc(s.x + dx * sc, s.y + dy * sc, r * sc, 0, Math.PI * 2); ctx.fill(); }
      if (o.v > 0.5) { ctx.fillStyle = '#d23a3a'; for (const [dx, dy] of [[-6, -10], [4, -14], [8, -6]]) ctx.fillRect(s.x + dx * sc, s.y + dy * sc, 3, 3); }   // 열매
    } else if (o.type === 'rock' || o.type === 'bigrock') {
      const k = (o.type === 'bigrock' ? 1.6 : 1) * sc;
      ctx.fillStyle = '#6e6e66'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 8 * k, 16 * k, 11 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a8a80'; ctx.beginPath(); ctx.ellipse(s.x - 4 * k, s.y - 12 * k, 10 * k, 6 * k, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a8a89c'; ctx.beginPath(); ctx.ellipse(s.x - 6 * k, s.y - 14 * k, 4 * k, 2 * k, -0.2, 0, Math.PI * 2); ctx.fill();
      if (o.v > 0.6) { ctx.fillStyle = '#5d8a3e'; ctx.beginPath(); ctx.ellipse(s.x + 6 * k, s.y - 4 * k, 6 * k, 3 * k, 0, 0, Math.PI * 2); ctx.fill(); }   // 이끼
    } else if (drawArenaObstacle(ctx, o, s, sc)) {                            // 보스 전장 장치 (arena)
    } else if (o.type === 'stalagmite') {                                   // 종유석(석순)
      ctx.fillStyle = '#5a534b'; ctx.beginPath(); ctx.moveTo(s.x - 12 * sc, s.y); ctx.lineTo(s.x - 2 * sc, s.y - 48 * sc); ctx.lineTo(s.x + 3 * sc, s.y - 44 * sc); ctx.lineTo(s.x + 12 * sc, s.y); ctx.fill();
      ctx.fillStyle = '#7a7268'; ctx.beginPath(); ctx.moveTo(s.x - 8 * sc, s.y - 4); ctx.lineTo(s.x - 2 * sc, s.y - 44 * sc); ctx.lineTo(s.x - 1 * sc, s.y - 4); ctx.fill();
      if (o.v > 0.5) { ctx.fillStyle = '#4a443e'; ctx.beginPath(); ctx.moveTo(s.x + 6 * sc, s.y); ctx.lineTo(s.x + 12 * sc, s.y - 22 * sc); ctx.lineTo(s.x + 17 * sc, s.y); ctx.fill(); }
    } else if (o.type === 'crystal') {                                      // 수정: 은은하게 빛남
      const pulse = 0.6 + 0.4 * Math.sin(G.time * 2 + o.v * 6);
      ctx.shadowColor = '#7ad8ff'; ctx.shadowBlur = 14 * pulse;
      for (const [dx, h, w, col] of [[-7, 30, 6, '#5ab8e8'], [3, 44, 8, '#8ad8ff'], [10, 24, 5, '#4a98d0']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(s.x + (dx - w) * sc, s.y); ctx.lineTo(s.x + dx * sc, s.y - h * sc); ctx.lineTo(s.x + (dx + w) * sc, s.y); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(s.x + 1 * sc, s.y - 36 * sc, 2, 14 * sc);
    } else if (o.type === 'mushroom') {                                     // 빛나는 버섯
      const pulse = 0.6 + 0.4 * Math.sin(G.time * 1.6 + o.v * 6);
      for (const [dx, h, r] of [[-6, 14, 8], [6, 20, 10], [0, 8, 6]]) {
        ctx.fillStyle = '#d8e0c8'; ctx.fillRect(s.x + dx * sc - 1.5, s.y - h * sc, 3, h * sc);
        ctx.shadowColor = '#6affd0'; ctx.shadowBlur = 12 * pulse;
        ctx.fillStyle = '#3ac8a0'; ctx.beginPath(); ctx.ellipse(s.x + dx * sc, s.y - h * sc, r * sc, r * 0.55 * sc, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#b8fff0'; ctx.fillRect(s.x + dx * sc - 2, s.y - h * sc - r * 0.3 * sc, 2, 2);
      }
    } else if (o.type === 'bones') {                                        // 해골 더미
      ctx.fillStyle = '#cfc6b0';
      for (const [dx, dy, r] of [[-6, -6, 6], [5, -5, 5], [0, -12, 6]]) { ctx.beginPath(); ctx.arc(s.x + dx * sc, s.y + dy * sc, r * sc, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#1a1410'; ctx.fillRect(s.x - 3, s.y - 14 * sc, 2, 2); ctx.fillRect(s.x + 1, s.y - 14 * sc, 2, 2);
      ctx.fillStyle = '#bdb49e'; ctx.fillRect(s.x - 12 * sc, s.y - 2, 24 * sc, 3);
    } else if (o.type === 'pillar') {                                       // 알현실 기둥: 돌 기둥 + 금 띠 + 기둥머리
      const h = 118 * sc, w = 14 * sc;
      ctx.fillStyle = '#2e272c'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 3, w + 9, (w + 9) * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a4148'; ctx.fillRect(s.x - w - 6, s.y - 14, (w + 6) * 2, 11);
      ctx.fillStyle = '#5a5058'; ctx.fillRect(s.x - w, s.y - h, w * 2, h - 12);
      ctx.fillStyle = '#6e646c'; ctx.fillRect(s.x - w, s.y - h, w * 0.7, h - 12);
      ctx.fillStyle = '#3e363c'; ctx.fillRect(s.x + w * 0.45, s.y - h, w * 0.55, h - 12);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 1; k < 4; k++) ctx.fillRect(s.x - w, s.y - h + (h - 12) * k / 4, w * 2, 1);
      ctx.fillStyle = '#c9a23a'; for (const y of [s.y - 26, s.y - h * 0.55, s.y - h + 12]) ctx.fillRect(s.x - w - 1, y, w * 2 + 2, 4);
      ctx.fillStyle = '#4a4148'; ctx.fillRect(s.x - w - 8, s.y - h - 10, (w + 8) * 2, 12);
      ctx.fillStyle = '#c9a23a'; ctx.fillRect(s.x - w - 8, s.y - h - 10, (w + 8) * 2, 3);
    } else if (o.type === 'brazier') {                                      // 화로: 금 그릇 + 일렁이는 불
      const fl = 0.92 + 0.08 * Math.sin(G.time * 3 + o.v * 6);
      ctx.fillStyle = '#6a5020'; for (const dx of [-8, 0, 8]) ctx.fillRect(s.x + dx * sc - 1.5, s.y - 22 * sc, 3, 22 * sc);
      const gl = ctx.createRadialGradient(s.x, s.y - 40 * sc, 2, s.x, s.y - 40 * sc, 70);
      gl.addColorStop(0, 'rgba(255,170,70,0.5)'); gl.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(s.x, s.y - 40 * sc, 70, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a23a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 24 * sc, 16 * sc, 7 * sc, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 26 * sc, 16 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 36 * sc, 11 * fl * sc, 15 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.ellipse(s.x - 2, s.y - 34 * sc, 7 * sc, 10 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 31 * sc, 3 * sc, 6 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'tpillar') {                                      // 신전 기둥: 검게 그을린 돌 + 금 간 자국 + 감긴 핏빛 천
      const h = 112 * sc, w = 14 * sc;
      ctx.fillStyle = '#1e1a1c'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 3, w + 9, (w + 9) * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#353032'; ctx.fillRect(s.x - w - 6, s.y - 14, (w + 6) * 2, 11);
      ctx.fillStyle = '#3e3839'; ctx.fillRect(s.x - w, s.y - h, w * 2, h - 12);
      ctx.fillStyle = '#4a4344'; ctx.fillRect(s.x - w, s.y - h, w * 0.6, h - 12);
      ctx.fillStyle = '#2a2527'; ctx.fillRect(s.x + w * 0.45, s.y - h, w * 0.55, h - 12);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 1; k < 5; k++) ctx.fillRect(s.x - w, s.y - h + (h - 12) * k / 5, w * 2, 1);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s.x - w * 0.2, s.y - h * 0.8); ctx.lineTo(s.x + w * 0.2, s.y - h * 0.65); ctx.lineTo(s.x - w * 0.1, s.y - h * 0.5); ctx.stroke();
      const cy = s.y - h * (0.45 + o.v * 0.2);                                // 감긴 천
      ctx.fillStyle = '#4a0e16'; ctx.fillRect(s.x - w - 1, cy, w * 2 + 2, 9);
      ctx.beginPath(); ctx.moveTo(s.x + w * 0.3, cy + 9); ctx.lineTo(s.x + w * 0.9, cy + 9); ctx.lineTo(s.x + w * 0.7, cy + 34); ctx.lineTo(s.x + w * 0.5, cy + 26); ctx.lineTo(s.x + w * 0.35, cy + 38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2527'; ctx.fillRect(s.x - w - 7, s.y - h - 8, (w + 7) * 2, 10);
      ctx.fillStyle = '#1a1617'; ctx.fillRect(s.x - w - 7, s.y - h - 8, (w + 7) * 2 * (0.4 + o.v * 0.4), 3);   // 깨진 기둥머리
    } else if (o.type === 'tbrazier') {                                     // 핏빛 화로: 검은 쇠 그릇 + 붉은 불꽃
      const fl = 0.9 + 0.1 * Math.sin(G.time * 3.4 + o.v * 6) + 0.04 * Math.sin(G.time * 9 + o.v * 3);
      ctx.fillStyle = '#1e1a1c'; for (const dx of [-9, 0, 9]) ctx.fillRect(s.x + dx * sc - 1.5, s.y - 24 * sc, 3, 24 * sc);
      const gl = ctx.createRadialGradient(s.x, s.y - 40 * sc, 2, s.x, s.y - 40 * sc, 75);
      gl.addColorStop(0, 'rgba(210,40,40,0.45)'); gl.addColorStop(1, 'rgba(140,10,20,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(s.x, s.y - 40 * sc, 75, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a2426'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 26 * sc, 16 * sc, 7 * sc, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#3a3234'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 28 * sc, 16 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a0e18'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 39 * sc, 11 * fl * sc, 16 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d02a2a'; ctx.beginPath(); ctx.ellipse(s.x - 1, s.y - 37 * sc, 7 * sc, 11 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9a7a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 33 * sc, 3 * sc, 6 * fl * sc, 0, 0, Math.PI * 2); ctx.fill();
      if (Math.random() < 0.08) spawnParticles(o.x, o.y, { n: 1, color: ['#d02a2a', '#ff6a4a', '#3a0a10'], speed: 0.4, up: 2.2, life: 0.8, size: 2 });
    } else if (o.type === 'altar') {                                        // 번제 제단: 검은 돌 단 + 핏물 + 단검 + 촛불
      const k = sc, fl = 0.85 + 0.15 * Math.sin(G.time * 5 + o.v * 6);
      ctx.fillStyle = '#1e1a1c'; ctx.beginPath(); ctx.moveTo(s.x - 30 * k, s.y - 8 * k); ctx.lineTo(s.x, s.y + 6 * k); ctx.lineTo(s.x + 30 * k, s.y - 8 * k); ctx.lineTo(s.x + 30 * k, s.y - 22 * k); ctx.lineTo(s.x, s.y - 8 * k); ctx.lineTo(s.x - 30 * k, s.y - 22 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2527'; ctx.beginPath(); ctx.moveTo(s.x - 30 * k, s.y - 8 * k); ctx.lineTo(s.x, s.y + 6 * k); ctx.lineTo(s.x, s.y - 8 * k); ctx.lineTo(s.x - 30 * k, s.y - 22 * k); ctx.fill();
      ctx.fillStyle = '#3e3839'; ctx.beginPath(); ctx.moveTo(s.x - 30 * k, s.y - 22 * k); ctx.lineTo(s.x, s.y - 8 * k); ctx.lineTo(s.x + 30 * k, s.y - 22 * k); ctx.lineTo(s.x, s.y - 36 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(110,10,20,0.85)'; ctx.beginPath(); ctx.ellipse(s.x + 2, s.y - 22 * k, 14 * k, 5 * k, 0, 0, Math.PI * 2); ctx.fill();   // 핏물
      ctx.fillStyle = 'rgba(110,10,20,0.7)'; ctx.fillRect(s.x + 10 * k, s.y - 18 * k, 2, 14 * k); ctx.fillRect(s.x - 14 * k, s.y - 16 * k, 2, 10 * k);   // 흘러내림
      ctx.fillStyle = '#a8a8b0'; ctx.fillRect(s.x - 6 * k, s.y - 30 * k, 14 * k, 2); ctx.fillStyle = '#3a2418'; ctx.fillRect(s.x - 10 * k, s.y - 31 * k, 5 * k, 4);   // 단검
      for (const dx of [-22, 22]) {                                         // 양끝 촛불
        ctx.fillStyle = '#d8ccb0'; ctx.fillRect(s.x + dx * k - 2, s.y - 34 * k, 4, 10 * k);
        ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.ellipse(s.x + dx * k, s.y - 37 * k, 2 * fl, 4 * fl, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.type === 'wolfstatue') {                                   // 늑대신 석상: 받침 위 앉아 울부짖는 늑대 (붉은 눈)
      const k = sc, glow = 0.6 + 0.4 * Math.sin(G.time * 1.8 + o.v * 6);
      ctx.fillStyle = '#2a2527'; ctx.fillRect(s.x - 18 * k, s.y - 16 * k, 36 * k, 16 * k);
      ctx.fillStyle = '#353032'; ctx.fillRect(s.x - 18 * k, s.y - 18 * k, 36 * k, 4 * k);
      ctx.fillStyle = '#4a4344'; ctx.beginPath();                            // 몸 실루엣 (앉은 늑대, 고개 젖힘)
      ctx.moveTo(s.x - 14 * k, s.y - 18 * k); ctx.lineTo(s.x - 12 * k, s.y - 46 * k); ctx.lineTo(s.x - 6 * k, s.y - 66 * k); ctx.lineTo(s.x - 2 * k, s.y - 82 * k);
      ctx.lineTo(s.x + 6 * k, s.y - 96 * k); ctx.lineTo(s.x + 8 * k, s.y - 88 * k); ctx.lineTo(s.x + 3 * k, s.y - 80 * k); ctx.lineTo(s.x + 10 * k, s.y - 74 * k);
      ctx.lineTo(s.x + 8 * k, s.y - 60 * k); ctx.lineTo(s.x + 12 * k, s.y - 40 * k); ctx.lineTo(s.x + 14 * k, s.y - 18 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a5253'; ctx.beginPath(); ctx.moveTo(s.x - 12 * k, s.y - 46 * k); ctx.lineTo(s.x - 6 * k, s.y - 66 * k); ctx.lineTo(s.x - 2 * k, s.y - 50 * k); ctx.lineTo(s.x - 6 * k, s.y - 20 * k); ctx.closePath(); ctx.fill();   // 빛 받는 면
      ctx.fillStyle = '#4a4344'; ctx.beginPath(); ctx.moveTo(s.x - 4 * k, s.y - 84 * k); ctx.lineTo(s.x - 7 * k, s.y - 94 * k); ctx.lineTo(s.x, s.y - 88 * k); ctx.fill();   // 귀
      ctx.shadowColor = '#ff2a2a'; ctx.shadowBlur = 8 * glow; ctx.fillStyle = `rgba(255,50,50,${0.6 + 0.4 * glow})`; ctx.fillRect(s.x + 1 * k, s.y - 84 * k, 3 * k, 2 * k); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s.x - 8 * k, s.y - 30 * k); ctx.lineTo(s.x - 2 * k, s.y - 40 * k); ctx.stroke();   // 금
      ctx.fillStyle = 'rgba(90,10,18,0.6)'; ctx.fillRect(s.x - 10 * k, s.y - 18 * k, 20 * k, 3);   // 받침의 핏자국
    } else if (o.type === 'candles') {                                      // 바닥 촛불 무더기 (녹아내린 촛농)
      ctx.fillStyle = 'rgba(210,200,170,0.6)'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, 13 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      for (const [dx, dy, h] of [[-7, 0, 12], [0, -3, 18], [6, 1, 9], [-2, 3, 7], [9, -2, 14]]) {
        const x = s.x + dx * sc, y = s.y + dy * sc, fl = 0.8 + 0.2 * Math.sin(G.time * 7 + dx + o.v * 6);
        ctx.fillStyle = '#d8ccb0'; ctx.fillRect(x - 2, y - h * sc, 4, h * sc); ctx.fillStyle = '#b8ac90'; ctx.fillRect(x + 1, y - h * sc, 1, h * sc);
        ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.ellipse(x, y - h * sc - 3, 1.8 * fl, 3.5 * fl, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe0a0'; ctx.fillRect(x - 0.5, y - h * sc - 3, 1, 2);
      }
    } else if (o.type === 'goldmound') {                                    // 킹 옆 큰 금화산: 낱개 금화를 쌓아 올린 더미(한 번 그려 캐시) + 반짝임 (금화 폭탄 직전엔 들썩)
      if (o.shakeT > 0) { o.shakeT -= 1 / 60; ctx.translate(Math.sin(G.time * 55) * 3, -Math.abs(Math.sin(G.time * 28)) * 4); }
      if (!o.cv) o.cv = makeGoldHeap(90, 64, 900, Math.floor(o.v * 1e6) + 7, true);
      const cv = o.cv, w = cv.width * sc / 2, h = cv.height * sc / 2;
      const glow = ctx.createRadialGradient(s.x, s.y - 30 * sc, 6, s.x, s.y - 30 * sc, 120 * sc);
      glow.addColorStop(0, `rgba(255,220,100,${o.shakeT > 0 ? 0.45 : 0.22})`); glow.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y - 30 * sc, 120 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(cv, s.x - w / 2, s.y - h + 14 * sc, w, h);
      for (let k = 0; k < 7; k++) {                        // 반짝임 (별 모양)
        const tw = 0.5 + 0.5 * Math.sin(G.time * 2.3 + k * 1.7 + o.v * 9);
        if (tw < 0.72) continue;
        const a = k * 1.9 + o.v, x = s.x + Math.cos(a) * 55 * sc, y = s.y - (12 + Math.abs(Math.sin(a * 1.3)) * 45) * sc, q = (tw - 0.72) / 0.28;
        ctx.fillStyle = `rgba(255,255,235,${q})`; ctx.fillRect(x - 1, y - 6 * q, 2, 12 * q); ctx.fillRect(x - 6 * q, y - 1, 12 * q, 2);
      }
    } else if (o.type === 'treasure') {                                     // 보물 더미: 금화 + 상자 (금화 폭탄 직전엔 들썩이며 빛남)
      if (o.shakeT > 0) {
        o.shakeT -= 1 / 60;
        const q = o.shakeT; ctx.translate(Math.sin(G.time * 60) * 2.5, -Math.abs(Math.sin(G.time * 30)) * 3);
        const gl = ctx.createRadialGradient(s.x, s.y - 16, 2, s.x, s.y - 16, 75); gl.addColorStop(0, `rgba(255,230,110,${0.9 * Math.min(1, q * 3)})`); gl.addColorStop(1, 'rgba(255,200,60,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(s.x, s.y - 16, 75, 0, Math.PI * 2); ctx.fill();
        if (Math.random() < 0.4) spawnParticles(o.x, o.y, { n: 1, color: ['#ffd23f', '#fff6c8'], speed: 0.8, up: 2.5, life: 0.4 });
      }
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(s.x - 4 * sc, s.y - 26 * sc, 22 * sc, 15 * sc);
      ctx.fillStyle = '#7a5226'; ctx.fillRect(s.x - 4 * sc, s.y - 30 * sc, 22 * sc, 6 * sc);
      ctx.fillStyle = '#c9a23a'; ctx.fillRect(s.x - 4 * sc, s.y - 21 * sc, 22 * sc, 2); ctx.fillRect(s.x + 5 * sc, s.y - 24 * sc, 4 * sc, 5 * sc);
      for (const [dx, dy, r, col] of [[-6, -6, 12, '#c9962a'], [6, -4, 10, '#d9a832'], [-2, -12, 9, '#ffd23f'], [-12, -3, 7, '#e0b030']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(s.x + dx * sc, s.y + dy * sc, r * sc, r * 0.6 * sc, 0, Math.PI, Math.PI * 2); ctx.fill();
      }
      const tw = 0.5 + 0.5 * Math.sin(G.time * 2.5 + o.v * 9);
      ctx.fillStyle = `rgba(255,255,230,${tw})`; ctx.fillRect(s.x - 3 * sc, s.y - 16 * sc, 2, 2); ctx.fillRect(s.x + 7 * sc, s.y - 9 * sc, 2, 2);
      ctx.fillStyle = '#e04050'; ctx.fillRect(s.x - 9 * sc, s.y - 9 * sc, 3, 3);
    } else if (o.type === 'deadtree') {                                     // 늪의 죽은 나무: 굽은 줄기 + 앙상한 가지 + 늘어진 이끼
      const lean = (o.v - 0.5) * 10, sway = Math.sin(G.time * 0.9 + o.v * 6) * 1.2;
      ctx.fillStyle = '#4a4034'; ctx.beginPath(); ctx.moveTo(s.x - 7 * sc, s.y); ctx.quadraticCurveTo(s.x - 4 * sc, s.y - 30 * sc, s.x + lean * sc - 3 * sc, s.y - 62 * sc);
      ctx.lineTo(s.x + lean * sc + 3 * sc, s.y - 62 * sc); ctx.quadraticCurveTo(s.x + 5 * sc, s.y - 30 * sc, s.x + 7 * sc, s.y); ctx.fill();
      ctx.fillStyle = '#5e5446'; ctx.fillRect(s.x - 5 * sc, s.y - 40 * sc, 3 * sc, 38 * sc);
      ctx.fillStyle = '#3a3028'; for (const dx of [-12, -4, 6, 12]) ctx.fillRect(s.x + dx * sc, s.y - 3, 6 * sc, 3);   // 뿌리
      ctx.strokeStyle = '#4a4034'; ctx.lineCap = 'round';
      const tip = { x: s.x + lean * sc, y: s.y - 62 * sc };
      for (const [dx, dy, w] of [[-20, -16, 3], [18, -12, 3], [-10, -26, 2], [12, -24, 2], [-26, -6, 2], [24, -2, 2]]) {
        ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(tip.x, tip.y + 10); ctx.lineTo(tip.x + (dx + sway) * sc, tip.y + dy * sc); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(120,150,90,0.85)'; ctx.lineWidth = 2;              // 늘어진 이끼
      for (const [dx, dy, l] of [[-18, -14, 16], [16, -10, 20], [-8, -22, 12], [22, -2, 14]]) {
        ctx.beginPath(); ctx.moveTo(tip.x + dx * sc, tip.y + dy * sc); ctx.quadraticCurveTo(tip.x + (dx + sway * 2) * sc, tip.y + (dy + l / 2) * sc, tip.x + (dx + sway) * sc, tip.y + (dy + l) * sc); ctx.stroke();
      }
      ctx.lineCap = 'butt';
    } else if (o.type === 'reeds') {                                        // 갈대: 흔들리는 줄기 + 부들 이삭
      const sway = Math.sin(G.time * 1.6 + o.v * 6) * 2.5;
      for (let k = 0; k < 9; k++) {
        const dx = (k - 4) * 3.2 * sc + Math.sin(k * 7 + o.v * 9) * 2, h = (26 + ((k * 37 + o.v * 50) % 18)) * sc, bend = sway * (0.6 + (k % 3) * 0.2);
        ctx.strokeStyle = k % 2 ? '#5a7a3a' : '#7a8a44'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s.x + dx, s.y); ctx.quadraticCurveTo(s.x + dx, s.y - h * 0.6, s.x + dx + bend, s.y - h); ctx.stroke();
        if (k % 3 === 1) { ctx.fillStyle = '#6a4424'; ctx.fillRect(s.x + dx + bend - 2, s.y - h - 2, 4, 9 * sc); }
      }
      ctx.strokeStyle = '#4a6a30'; ctx.lineWidth = 2;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s.x + k * 4, s.y); ctx.quadraticCurveTo(s.x + k * 12 * sc, s.y - 8 * sc, s.x + k * 16 * sc, s.y - 4 * sc); ctx.stroke(); }   // 누운 잎
    } else if (o.type === 'mossrock') {                                     // 이끼 덮인 바위
      const k = 1.25 * sc;
      ctx.fillStyle = '#545a4e'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 8 * k, 16 * k, 11 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a7062'; ctx.beginPath(); ctx.ellipse(s.x + 5 * k, s.y - 7 * k, 8 * k, 6 * k, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4e7a36'; ctx.beginPath(); ctx.ellipse(s.x - 3 * k, s.y - 14 * k, 13 * k, 6 * k, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a9a46'; ctx.beginPath(); ctx.ellipse(s.x - 6 * k, s.y - 16 * k, 6 * k, 2.5 * k, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4e7a36'; for (const dx of [-10, -2, 6]) ctx.fillRect(s.x + dx * k, s.y - 12 * k, 2, (4 + (dx & 3)) * k);   // 흘러내린 이끼
    } else if (o.type === 'stump') {
      ctx.fillStyle = '#5a3c24'; ctx.fillRect(s.x - 10 * sc, s.y - 12 * sc, 20 * sc, 12 * sc);
      ctx.fillStyle = '#c8a070'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 12 * sc, 10 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s.x, s.y - 12 * sc, 5 * sc, 2.5 * sc, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },

});

// 금화 더미 그림: 낱개 금화를 뒤(위)에서 앞(아래)으로 쌓아 올림 → 돔 모양. 노랑 계열만 써서 갈색 덩어리로 안 보이게
// W·H = 반폭·높이(px, 2배 해상도로 그림), n = 금화 수, items = 왕관·상자·잔·보석 꽂기
function makeGoldHeap(W, H, n, seed, items) {
  const S = 2, cv = document.createElement('canvas'); cv.width = (W * 2 + 24) * S; cv.height = (H + 30) * S;
  const g = cv.getContext('2d'); g.scale(S, S);
  let sd = seed || 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  const cx = W + 12, by = H + 16;                         // 바닥 가운데
  const pts = [];
  for (let k = 0; k < n; k++) {
    const u = rnd() * 2 - 1, top = H * Math.pow(Math.max(0, 1 - u * u), 0.75);
    const yy = -rnd() * top;                              // 돔 안 아무 높이
    pts.push({ x: cx + u * W + (rnd() - 0.5) * 4, y: by + yy * 1 + Math.abs(u) * 6 - 6 * (1 - Math.abs(u)) * rnd(), r: rnd() });
  }
  // 바닥 그림자
  g.fillStyle = 'rgba(60,40,0,0.35)'; g.beginPath(); g.ellipse(cx, by + 2, W + 6, 10, 0, 0, Math.PI * 2); g.fill();
  pts.sort((a, b) => a.y - b.y);
  const cols = ['#ffd23f', '#ffdc5a', '#f5c542', '#ffe680', '#f0bc30'];
  for (const p of pts) {
    if (p.r < 0.1) {                                       // 세워진 금화 (옆면)
      g.fillStyle = '#c99a20'; g.fillRect(p.x - 1.5, p.y - 5, 3, 7); g.fillStyle = '#ffe680'; g.fillRect(p.x - 1.5, p.y - 5, 1, 7);
      continue;
    }
    g.fillStyle = '#b8860f'; g.beginPath(); g.ellipse(p.x, p.y + 0.8, 5.2, 2.6, 0, 0, Math.PI * 2); g.fill();      // 두께
    g.fillStyle = cols[Math.floor(p.r * cols.length)]; g.beginPath(); g.ellipse(p.x, p.y, 5, 2.4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,120,10,0.9)'; g.lineWidth = 0.6; g.beginPath(); g.ellipse(p.x, p.y, 3, 1.3, 0, 0, Math.PI * 2); g.stroke();   // 동전 안쪽 테
    if (p.r > 0.75) { g.fillStyle = 'rgba(255,255,230,0.95)'; g.fillRect(p.x - 3, p.y - 1.4, 2, 1); }                    // 하이라이트
  }
  if (items) {
    const ty = by - H;                                    // 꼭대기
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#a8760a'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - 12, ty + 4); g.lineTo(cx - 12, ty - 8); g.lineTo(cx - 6, ty - 2); g.lineTo(cx, ty - 12); g.lineTo(cx + 6, ty - 2); g.lineTo(cx + 12, ty - 8); g.lineTo(cx + 12, ty + 4); g.closePath(); g.fill(); g.stroke();   // 왕관
    g.fillStyle = '#e04050'; g.fillRect(cx - 2, ty - 4, 4, 4); g.fillStyle = '#4ab4ff'; g.fillRect(cx - 9, ty - 1, 3, 3); g.fillStyle = '#6dff8a'; g.fillRect(cx + 6, ty - 1, 3, 3);
    // 반쯤 묻힌 보물 상자 (왼쪽 아래)
    const bx = cx - W * 0.55, bY = by - 12;
    g.fillStyle = '#6a4220'; g.fillRect(bx - 13, bY - 10, 26, 14); g.fillStyle = '#8a5a2a'; g.fillRect(bx - 14, bY - 16, 28, 7);
    g.fillStyle = '#ffd23f'; g.fillRect(bx - 14, bY - 9, 28, 2); g.fillRect(bx - 2, bY - 13, 4, 6);
    for (let k = 0; k < 9; k++) { g.fillStyle = cols[k % 5]; g.beginPath(); g.ellipse(bx - 12 + k * 3, bY + 4 + (k % 2) * 2, 4.5, 2.2, 0, 0, Math.PI * 2); g.fill(); }   // 상자를 덮은 금화
    // 금잔 (오른쪽)
    const gx = cx + W * 0.5, gy = by - 26;
    g.fillStyle = '#e8b838'; g.fillRect(gx - 2, gy - 12, 4, 12); g.fillRect(gx - 6, gy - 1, 12, 3);
    g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(gx, gy - 13, 8, 3.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c99a20'; g.beginPath(); g.ellipse(gx, gy - 13, 5, 1.8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c06bff'; g.fillRect(gx - 1, gy - 8, 3, 3);
    // 흩어진 보석
    for (let k = 0; k < 6; k++) { const a = rnd(), x = cx + (rnd() - 0.5) * W * 1.4, y = by - rnd() * H * 0.6 - 4; g.fillStyle = ['#e04050', '#4ab4ff', '#6dff8a', '#c06bff'][k % 4]; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 3, y); g.lineTo(x, y + 3); g.lineTo(x - 3, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x - 1, y - 2, 1, 1); }
  }
  return cv;
}
