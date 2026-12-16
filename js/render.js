// ============================================================
// render.js — 쿼터뷰 그리기 (이미지 있으면 이미지, 없으면 도형)
// ============================================================

const Render = {
  ctx: null, floorCache: null,

  init(canvas) {
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width; this.H = canvas.height;
  },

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
    if (o.type === 'rescue_npc') { Rescue.drawNpc(this.ctx, o); return; }   // 봉인된 방: 묶인 뱀 무희
    if (o.type === 'herocorpse') { drawHeroCorpse(this.ctx, o); return; }   // 40층 용사 쓰러진 모습   // 왕좌는 킹 그림에 포함. 쓰러지면 쓰러진 모습이 남음
    const ctx = this.ctx, s = ISO.toScreen(o.x, o.y), sc = o.s, p = G.player, M = G.map;
    const behind = p && !p.dead && (p.x + p.y) < (o.x + o.y) && Math.hypot(p.x - o.x, p.y - o.y) < 2.2;
    ctx.save();
    if (behind && (o.type === 'tree' || o.type === 'pillar' || o.type === 'deadtree' || o.type === 'rockpillar' || o.type === 'tent' || o.type === 'moonstone' || o.type === 'runestone' || o.type === 'banner' || o.type === 'ruinpillar')) ctx.globalAlpha = 0.45;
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

  buildFloor() {
    const c = document.createElement('canvas');
    c.width = this.W; c.height = this.H;
    const g = c.getContext('2d');
    const TW = CFG.TILE_W, TH = CFG.TILE_H;
    const done = () => { if (G.map && G.map.arena) drawArenaDecor(g); this.floorCache = c; };   // 보스 전장 바닥 장식
    const TH0 = (G.rescue && G.rescue.theme) || FLOOR_THEME(G.floor);   // 봉인된 방은 동굴
    if (TH0 === 'grass') { this.buildGrassFloor(c); done(); return; }
    if (G.map && G.map.layout === 'throne') { this.buildThroneFloor(c); done(); return; }
    if (TH0 === 'cave') { this.buildCaveFloor(c); done(); return; }
    if (TH0 === 'swamp') { this.buildSwampFloor(c); done(); return; }
    const tint = ['#3b3f36', '#363a31', '#3f3a33', '#34382f', '#3d3d38'][(G.floor - 1) % 5];

    // 바닥 두께(앞면)
    const L = ISO.toScreen(0, CFG.MAP_H), B = ISO.toScreen(CFG.MAP_W, CFG.MAP_H), R = ISO.toScreen(CFG.MAP_W, 0);
    const thick = 22;
    g.fillStyle = '#23251f';
    g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(B.x, B.y); g.lineTo(B.x, B.y + thick); g.lineTo(L.x, L.y + thick); g.fill();
    g.fillStyle = '#1b1c18';
    g.beginPath(); g.moveTo(B.x, B.y); g.lineTo(R.x, R.y); g.lineTo(R.x, R.y + thick); g.lineTo(B.x, B.y + thick); g.fill();

    for (let i = 0; i < CFG.MAP_W; i++) {
      for (let j = 0; j < CFG.MAP_H; j++) {
        const top = ISO.toScreen(i, j);
        if (SPRITES.tile) {
          const img = SPRITES.tile, w = TW, h = img.height * (TW / img.width);
          g.drawImage(img, top.x - w / 2, top.y, w, h);
        } else {
          g.beginPath();
          g.moveTo(top.x, top.y);
          g.lineTo(top.x + TW / 2, top.y + TH / 2);
          g.lineTo(top.x, top.y + TH);
          g.lineTo(top.x - TW / 2, top.y + TH / 2);
          g.closePath();
          g.fillStyle = (i + j) % 2 ? tint : shade(tint, 8);
          g.fill();
          g.strokeStyle = 'rgba(0,0,0,0.25)';
          g.stroke();
        }
      }
    }
    this.floorCache = c;
  },

  frame() {
    const ctx = this.ctx;
    const TH_ = (G.rescue && G.rescue.theme) || FLOOR_THEME(G.floor);
    ctx.fillStyle = TH_ === 'grass' ? '#142016' : TH_ === 'cave' ? '#0a0908' : TH_ === 'swamp' ? '#0e1612' : '#121212';   // 늪: 짙은 녹색   // 초원: 짙은 숲 / 동굴: 거의 검정
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.save();
    if (G.shake > 0) ctx.translate(rand(-4, 4) * G.shake / 0.18, rand(-3, 3) * G.shake / 0.18);
    if (!this.floorCache) this.buildFloor();
    ctx.drawImage(this.floorCache, 0, 0);

    if (TH_ === 'swamp' && G.map && G.map.pools) this.drawSwampWater();
    if (G.stairs && !G.rescue) this.drawStairs(G.stairs);
    for (const d of G.decals) { const a = Math.min(1, d.t / d.max * 1.5); isoEllipse(this.ctx, d.x, d.y, d.r, d.ice ? `rgba(225,245,255,${0.45 * a})` : d.volt ? `rgba(40,20,80,${0.45 * a})` : `rgba(20,12,8,${0.5 * a})`, d.ice ? `rgba(255,255,255,${0.6 * a})` : null, d.ice ? 1.5 : 0); }   // 그을린 자국
    for (const t of G.traps) this.drawTrap(t);
    for (const f of G.firePatches) this.drawLava(f);
    for (const c of G.clouds || []) this.drawPoisonCloud(c);
    this.drawGround();
    Rescue.drawCircle(ctx);                           // 봉인된 방: 바닥 마법진·사슬
    drawDancerGround(ctx);                             // 뱀 무희 꽃잎 춤 꽃 문양·탈피 허물
    drawInkFog(ctx, 'under');                          // 묵향 먹 안개 (바닥)
    drawChillAura(ctx);                                // 한기 오라 (바닥)
    for (const e of G.effects) if (e.ground) this.drawEffect(e);   // 바닥 이펙트 (먹 폭발·먹 획): 캐릭터 아래

    // 깊이 정렬 (x+y 작은 것 = 뒤)
    const list = [];
    for (const e of G.enemies) if (!e.dead) list.push(e);
    for (const a of G.allies) if (!a.dead) list.push(a);
    for (const m of G.player.minions || []) if (!m.dead) list.push(m);   // 망자
    if (!G.player.dead) list.push(G.player);
    if (G.map) for (const o of G.map.obstacles) list.push(o);
    list.sort((a, b) => (a.x + a.y) - (b.x + b.y));
    for (const u of list) { if (u.obst) this.drawObstacle(u); else this.drawUnit(u); }

    for (const d of G.drops) this.drawDrop(d);
    for (const p of G.projectiles) this.drawProjectile(p);
    drawInkFog(ctx, 'over');
    for (const e of G.effects) if (!e.ground) this.drawEffect(e);
    drawParticles(ctx);
    this.drawTorches();
    if (TH_ === 'cave') this.drawDarkness();
    if (TH_ === 'swamp') this.drawSwampMist();
    drawArenaTop(ctx);                                            // 고블린 돌격대·영혼 사슬·관통 화살
    drawEclipse(ctx);                                             // 용사 2페이즈: 일식 (화면 어둡게 + 검은 태양)
    drawHeroTop(ctx);                                             // 40층 용사: 검 궤적·빛기둥·검은 폭발·섬광
    drawDancerTop(ctx);                                           // 뱀 무희 꽃잎 회오리·꽃잎 입자 (유닛 위)
    for (const t of G.texts) this.drawText(t);
    ctx.restore();
    drawHeroCine();                                               // 용사 광폭화 연출: 위아래 검은 띠
  },

  // 횃불 (동굴 벽·동굴 입구): 일렁이는 불꽃 + 빛
  drawTorches() {
    const M = G.map; if (!M || !M.torches || !M.torches.length) return;
    const ctx = this.ctx;
    for (const [i, t] of M.torches.entries()) {
      const s = t.sx !== undefined ? { x: t.sx, y: t.sy } : (() => { const q = ISO.toScreen(t.x, t.y); return { x: q.x, y: q.y - 60 }; })();
      const fl = 0.94 + 0.04 * Math.sin(G.time * 2.2 + i * 2.3) + 0.02 * Math.sin(G.time * 4.7 + i);   // 느리고 은은하게 일렁임
      const glow = ctx.createRadialGradient(s.x, s.y - 8, 2, s.x, s.y - 8, 60);
      glow.addColorStop(0, 'rgba(255,170,70,0.45)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y - 8, 60, 0, Math.PI * 2); ctx.fill();   // 빛 범위는 고정
      ctx.fillStyle = '#4a2e1a'; ctx.fillRect(s.x - 2, s.y - 4, 4, 16);
      ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, 5 * fl, 9 * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 8, 2.5, 5 * fl, 0, 0, Math.PI * 2); ctx.fill();
    }
  },
  // 동굴 어둠: 플레이어 주변·횃불 주변만 밝음
  drawDarkness() {
    const ctx = this.ctx, p = G.player; if (!p) return;
    if (!this.darkCv) { this.darkCv = document.createElement('canvas'); this.darkCv.width = this.W; this.darkCv.height = this.H; }
    const d = this.darkCv.getContext('2d');
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this.W, this.H);
    const throneRoom = G.map && G.map.layout === 'throne';
    d.fillStyle = throneRoom || (G.map && G.map.arena) ? 'rgba(8,4,10,0.5)' : 'rgba(5,4,10,0.62)';   // 보스 전장은 덜 어둡게 (장판이 보이게) d.fillRect(0, 0, this.W, this.H);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const gr = d.createRadialGradient(x, y, r * 0.2, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill(); };
    const ps = ISO.toScreen(p.x, p.y); hole(ps.x, ps.y - 30, 290, 1);
    for (const t of G.map.torches) { const q = ISO.toScreen(t.x, t.y); hole(q.x, q.y - 60, 150, 0.8); }
    if (throneRoom) {                                                    // 알현실: 화로·왕좌 주변이 밝음
      for (const o of G.map.obstacles) if (o.type === 'brazier') { const q = ISO.toScreen(o.x, o.y); hole(q.x, q.y - 35, 210, 0.85); }
      for (const o of G.map.obstacles) if (o.type === 'goldmound') { const q = ISO.toScreen(o.x, o.y); hole(q.x, q.y - 40, o.shakeT > 0 ? 230 : 170, 0.75); }   // 금화산은 은은히 빛남
      for (const o of G.map.obstacles) if (o.type === 'treasure') { const q = ISO.toScreen(o.x, o.y); hole(q.x, q.y - 15, o.shakeT > 0 ? 140 : 80, 0.6); }   // 보물 더미 (금화 폭탄 직전엔 환하게)
      for (const h of G.hazards || []) if (h.coin) { const q = ISO.toScreen(h.x, h.y); hole(q.x, q.y, 90, 0.7); }
      const q = ISO.toScreen(G.map.throne.x, G.map.throne.y); hole(q.x, q.y - 70, 200, 0.6);
    }
    for (const f of G.firePatches) { const q = ISO.toScreen(f.x, f.y); hole(q.x, q.y, 90 * f.r, 0.7); }   // 용암도 빛남
    for (const m of p.minions || []) if (!m.dead) { const q = ISO.toScreen(m.x, m.y); hole(q.x, q.y - 20, 70, 0.5); }   // 망자는 은은히 빛남
    for (const e of G.effects) if (e.type === 'fireblast' || e.type === 'sunsword' || e.type === 'frostwave' || e.type === 'iceburst' || e.type === 'voltburst' || e.type === 'skybolt') { const q = ISO.toScreen(e.x, e.y); hole(q.x, q.y - 20, 160, 0.9); }
    if (G.stairs) { const q = ISO.toScreen(G.stairs.x, G.stairs.y); hole(q.x, q.y - 20, 110, 0.8); }
    if (G.rescue) { const R = G.rescue, q = ISO.toScreen(R.c.x, R.c.y), a = 0.85 * (1 - R.fade * 0.5); hole(q.x, q.y - 20, 330, a); hole(q.x, q.y - 40, 160, 0.9); }   // 봉인된 방: 마법진이 밝힘
    if (G.map.arena) {                                                   // 보스 전장: 공터·장치·장판이 보이게
      const cl = G.map.clearing; if (cl) { const q = ISO.toScreen(cl.x, cl.y); hole(q.x, q.y, 300, 0.75); }
      for (const o of G.map.obstacles) if (o.type === 'wardrum' || o.type === 'banner' || o.type === 'rockpillar') { const q = ISO.toScreen(o.x, o.y); hole(q.x, q.y - 30, 120, 0.6); }
      for (const h of G.hazards || []) if (h.shape === 'ring') { const q = ISO.toScreen(h.x, h.y); hole(q.x, q.y, Math.min(900, 40 + ringR(h) * 80), 0.5); }
      for (const h of G.hazards || []) if (h.shape === 'lanes' || h.shape === 'beam') { hole(this.W / 2, this.H / 2, 900, 0.45); break; }
    }
    ctx.drawImage(this.darkCv, 0, 0);
  },

  // 바닥 표시: 타겟 링, 이동 지점, 공격 예고
  // 수동 조작 보조: 평타 사거리 원(내 발밑, 적이 들어오면 밝아짐) + 고정 타겟 표시(빙빙 도는 붉은 조준 테)
  drawAimHelp() {
    const ctx = this.ctx, p = G.player;
    if (!p || p.dead) return;
    const manual = G.mode === 'manual' || G.manualT > 0;
    if (manual) {
      const inR = G.enemies.some(e => !e.dead && !e.submerged && !e.hidden && dist(p, e) <= p.range + 0.05);
      ctx.save(); ctx.setLineDash([6, 6]); ctx.lineDashOffset = -G.time * 12;
      isoEllipse(ctx, p.x, p.y, p.range, inR ? 'rgba(255,220,120,0.07)' : null, inR ? 'rgba(255,220,120,0.7)' : 'rgba(255,255,255,0.42)', 2);
      ctx.restore();
    }
    const l = p.lock;
    if (l && !l.dead && !l.submerged && !l.hidden) {
      const s = ISO.toScreen(l.x, l.y), r = 0.75 * (l.data.size || 1), rx = r * CFG.TILE_W / Math.SQRT2, ry = r * CFG.TILE_H / Math.SQRT2;
      ctx.save(); ctx.strokeStyle = 'rgba(255,80,70,0.9)'; ctx.lineWidth = 2.5;
      for (let k = 0; k < 4; k++) {                          // 4조각 호가 천천히 돔
        const a = G.time * 1.6 + k * Math.PI / 2;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, rx, ry, 0, a, a + 0.9); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,80,70,0.9)';
      ctx.beginPath(); ctx.moveTo(s.x, s.y - ry - 4); ctx.lineTo(s.x - 4, s.y - ry - 11); ctx.lineTo(s.x + 4, s.y - ry - 11); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },
  drawGround() {
    this.drawAimHelp();
    const ctx = this.ctx, p = G.player;
    for (const e of G.enemies) if (e.data.boss && !e.dead && !e.submerged && !e.hidden && !e.data.totem) drawBossAura(ctx, e);   // 보스 발밑 기운
    drawArenaGround(ctx);                                         // 보스 전장 기믹 예고
    drawHeroGround(ctx);                                          // 40층 용사: 검은 불길·필사기 예고
    for (const e of G.enemies) {
      if (e.dead || e.windupT <= 0) continue;
      const k = 1 - e.windupT / e.windupMax;
      if (e.data.kingAI) {                                       // 고블린 킹: 위엄만 바닥 원 (낙인·호령은 지팡이 드는 동작으로 예고)
        if (e.curAtk === 'majesty') {
          const r = e.data.kingAI.majesty.r;
          isoEllipse(ctx, e.x, e.y, r, `rgba(255,210,63,${0.12 + 0.15 * k})`, 'rgba(255,190,40,0.85)', 3);
          isoEllipse(ctx, e.x, e.y, r * k, 'rgba(255,120,40,0.25)');
        } else {
          isoEllipse(ctx, e.x, e.y, 0.9 + 0.3 * Math.sin(G.time * 12), null, e.curAtk === 'curse' ? 'rgba(154,90,255,0.8)' : 'rgba(255,159,67,0.8)', 3);
        }
        continue;
      }
      if (e.curAtk === 'nova') {                                    // 대드루이드 달빛 폭발: 내 주변 큰 원 (분홍)
        const r = e.data.druid.nova.r;
        isoEllipse(ctx, e.x, e.y, r, 'rgba(255,120,190,0.16)', 'rgba(255,140,200,0.85)', 3);
        isoEllipse(ctx, e.x, e.y, r * k, 'rgba(255,150,210,0.28)');
        continue;
      }
      if (e.curAtk === 'heal') continue;
      if (e.curAtk === 'ambush') {                                  // 암살자 은신 기습: 내 주변 원
        const r = e.data.stealth.r;
        isoEllipse(ctx, e.x, e.y, r, 'rgba(255,60,60,0.18)', 'rgba(255,60,60,0.8)', 2);
        isoEllipse(ctx, e.x, e.y, r * k, 'rgba(255,60,60,0.28)');
        continue;
      }
      if (e.curAtk && e.data.attacks && e.data.attacks[e.curAtk]) {   // 보스 패턴 예고
        const at = e.data.attacks[e.curAtk], A = e.aim || p, d = norm(A.x - e.x, A.y - e.y);
        if (e.curAtk === 'sweep') {
          const ang = Math.atan2(d.y, d.x), sp = at.arc * Math.PI / 360, c = ISO.toScreen(e.x, e.y);
          ctx.fillStyle = `rgba(255,60,60,${0.12 + 0.18 * k})`; ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(c.x, c.y);
          for (let i = 0; i <= 16; i++) { const a = ang - sp + 2 * sp * i / 16, q = ISO.toScreen(e.x + Math.cos(a) * at.r * (e.slashMul || 1), e.y + Math.sin(a) * at.r * (e.slashMul || 1)); ctx.lineTo(q.x, q.y); }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          const cx = e.x + d.x * at.dist, cy = e.y + d.y * at.dist;
          isoEllipse(ctx, cx, cy, at.r, `rgba(255,60,60,${e.curAtk === 'quake' ? 0.22 : 0.15})`, 'rgba(255,60,60,0.7)', e.curAtk === 'quake' ? 3 : 2);
          isoEllipse(ctx, cx, cy, at.r * k, 'rgba(255,60,60,0.25)');
        }
      } else if (e.curAtk === 'snipe') {                      // 사냥꾼 기 모아 쏘기: 긴 띠 (후반 방향 고정)
        const S = e.data.hunter.snipe, A = e.aim || p, d = norm(A.x - e.x, A.y - e.y), n = { x: -d.y * S.w, y: d.x * S.w }, L = S.len;
        const q = [[e.x + n.x, e.y + n.y], [e.x + d.x * L + n.x, e.y + d.y * L + n.y], [e.x + d.x * L - n.x, e.y + d.y * L - n.y], [e.x - n.x, e.y - n.y]].map(([x, y]) => ISO.toScreen(x, y));
        ctx.beginPath(); q.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.closePath();
        ctx.fillStyle = `rgba(255,60,60,${0.1 + 0.2 * k})`; ctx.fill(); ctx.strokeStyle = e.windupT < e.windupMax * 0.35 ? 'rgba(255,40,40,0.95)' : 'rgba(255,90,90,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      } else if (e.data.attackType === 'lunge' || e.curAtk === 'dash') {   // 창병·암살자 돌진: 돌진할 길 (긴 띠) + 차오르는 안쪽
        const L = lungeCfgOf(e), A = e.aim || p, d = norm(A.x - e.x, A.y - e.y), w = L.w, n = { x: -d.y * w, y: d.x * w };
        const band = (len, fill, stroke) => {
          const q = [[e.x + n.x, e.y + n.y], [e.x + d.x * len + n.x, e.y + d.y * len + n.y], [e.x + d.x * len - n.x, e.y + d.y * len - n.y], [e.x - n.x, e.y - n.y]].map(([x, y]) => ISO.toScreen(x, y));
          ctx.beginPath(); q.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.closePath();
          if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
        };
        band(L.dist, 'rgba(255,60,60,0.15)', 'rgba(255,60,60,0.7)');
        band(L.dist * k, 'rgba(255,60,60,0.28)');
        const tip = ISO.toScreen(e.x + d.x * L.dist, e.y + d.y * L.dist);
        ctx.fillStyle = 'rgba(255,90,90,0.8)'; ctx.beginPath(); ctx.arc(tip.x, tip.y, 3, 0, Math.PI * 2); ctx.fill();
      } else if (e.data.attackType === 'melee') {
        isoEllipse(ctx, e.x, e.y, e.range + 0.4, 'rgba(255,60,60,0.15)', 'rgba(255,60,60,0.6)');
        isoEllipse(ctx, e.x, e.y, (e.range + 0.4) * k, 'rgba(255,60,60,0.25)');
      } else {
        const A = e.aim || p;
        const a = ISO.toScreen(e.x, e.y), b = ISO.toScreen(A.x, A.y);
        ctx.strokeStyle = `rgba(255,80,80,${0.25 + 0.5 * k})`;
        ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (const h of G.hazards || []) if (h.splash) {        // 암살자 튀어나올 자리: 물결 원이 차오름
      const k = clamp(1 - (h.until - G.time) / h.dur, 0, 1);
      isoEllipse(ctx, h.x, h.y, h.r, 'rgba(255,60,60,0.15)', 'rgba(255,70,70,0.85)', 3);
      isoEllipse(ctx, h.x, h.y, h.r * k, 'rgba(255,60,60,0.28)');
    }
    for (const h of G.hazards || []) if (h.coin) {          // 금화 폭탄 떨어질 자리: 금색 원이 차오름
      const k = clamp(1 - (h.until - G.time) / h.dur, 0, 1);
      isoEllipse(ctx, h.x, h.y, h.r, 'rgba(255,210,63,0.13)', 'rgba(255,200,40,0.9)', 2);
      isoEllipse(ctx, h.x, h.y, h.r * k, 'rgba(255,190,40,0.3)');
    }
    for (const h of G.hazards || []) if (h.rain) {          // 사냥꾼 공중 폭격: 원이 차오름 → 화살비 동안 붉게
      if (G.time < h.start) {
        const k = clamp(1 - (h.start - G.time) / h.dur, 0, 1);
        isoEllipse(ctx, h.x, h.y, h.r, 'rgba(255,140,40,0.14)', 'rgba(255,150,50,0.9)', 2);
        isoEllipse(ctx, h.x, h.y, h.r * k, 'rgba(255,120,40,0.28)');
      } else isoEllipse(ctx, h.x, h.y, h.r, 'rgba(255,60,40,0.22)', 'rgba(255,80,50,0.9)', 3);
    }
    for (const h of G.hazards || []) if (h.thorn) {         // 덩굴 가시 솟을 자리: 초록 원이 차오름 + 가장자리 덩굴
      const k = clamp(1 - (h.until - G.time) / h.dur, 0, 1);
      isoEllipse(ctx, h.x, h.y, h.r, 'rgba(90,200,70,0.14)', 'rgba(130,230,90,0.9)', 2);
      isoEllipse(ctx, h.x, h.y, h.r * k, 'rgba(90,200,70,0.3)');
      ctx.strokeStyle = 'rgba(70,130,40,0.9)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + h.x, q0 = ISO.toScreen(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r), q1 = ISO.toScreen(h.x + Math.cos(a) * h.r * (1 - 0.45 * k), h.y + Math.sin(a) * h.r * (1 - 0.45 * k));
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.quadraticCurveTo((q0.x + q1.x) / 2 + 4, (q0.y + q1.y) / 2 - 3, q1.x, q1.y); ctx.stroke();
      }
    }
    for (const h of G.hazards || []) if (h.bomb) {          // 독 폭탄 떨어질 자리: 원이 차오름
      const k = clamp(1 - (h.until - G.time) / h.dur, 0, 1);
      isoEllipse(ctx, h.x, h.y, h.r, 'rgba(120,220,60,0.12)', 'rgba(150,240,80,0.8)', 2);
      isoEllipse(ctx, h.x, h.y, h.r * k, 'rgba(120,220,60,0.25)');
    }
    if (p.target && !p.target.dead) isoEllipse(ctx, p.target.x, p.target.y, 0.55 * p.target.data.size, null, '#ffd23f');
    if (Input.hoverEnemy && Input.hoverEnemy !== p.target) isoEllipse(ctx, Input.hoverEnemy.x, Input.hoverEnemy.y, 0.55 * Input.hoverEnemy.data.size, null, 'rgba(255,120,120,0.8)');
    if (p.moveTarget && G.mode === 'manual') isoEllipse(ctx, p.moveTarget.x, p.moveTarget.y, 0.25, null, 'rgba(140,220,255,0.8)');
  },

  // 덫: 바닥의 톱니 고리 (설치 직후엔 흐리게)
  drawTrap(t) {
    const ctx = this.ctx, s = ISO.toScreen(t.x, t.y);
    ctx.save();
    ctx.globalAlpha = t.armT > 0 ? 0.4 : 0.95;
    isoEllipse(ctx, t.x, t.y, 0.42, 'rgba(60,46,30,0.9)', '#8a6a3a', 2);
    ctx.fillStyle = '#c9cdd4';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, rx = 15, ry = 7.5;
      const x = s.x + Math.cos(a) * rx, y = s.y + Math.sin(a) * ry;
      ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x - 2, y); ctx.lineTo(x + 2, y); ctx.fill();
    }
    ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 3, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  drawStairs(s) {
    const ctx = this.ctx, sc = ISO.toScreen(s.x, s.y);
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 4);
    isoEllipse(ctx, s.x, s.y, 0.9, `rgba(120,200,255,${0.15 + 0.2 * pulse})`, 'rgba(120,200,255,0.8)');
    if (SPRITES.stairs) {
      const img = SPRITES.stairs, w = 80, h = img.height * (w / img.width);
      ctx.drawImage(img, sc.x - w / 2, sc.y - h + 16, w, h);
    } else {
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = shade('#7a7468', k * 10);
        ctx.fillRect(sc.x - 26 + k * 4, sc.y - 8 - k * 10, 52 - k * 8, 10);
      }
    }
    ctx.fillStyle = '#bfe6ff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(G.floor >= FLOORS.length ? (Rescue.avail() ? '봉인된 방 ▲' : '탈출') : G.floor === 5 ? '동굴로 ▲' : G.floor === 20 ? '늪으로 ▲' : G.floor === 25 || G.floor === 30 || G.floor === 35 ? '더 깊은 늪으로 ▲' : FLOOR_THEME(G.floor) === 'cave' ? '더 깊이 ▲' : '다음 층 ▲', sc.x, sc.y - 56);
  },

  // 독 안개 (리자드맨 독 폭탄): 초록 연기 덩어리가 천천히 일렁임
  drawPoisonCloud(c) {
    const ctx = this.ctx, life = Math.min(1, c.t / 0.3, (c.max - c.t) / 0.6), t = G.time;
    ctx.save();
    isoEllipse(ctx, c.x, c.y, c.r, `rgba(150,220,40,${0.3 * life})`, `rgba(210,255,90,${0.8 * life})`, 2.5);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + t * 0.4 + c.seed, rr = c.r * (0.35 + 0.45 * ((i * 37 % 10) / 10));
      const s = ISO.toScreen(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr), bob = Math.sin(t * 1.7 + i) * 3;
      const r = 14 + 6 * Math.sin(t * 1.3 + i * 2);
      const g = ctx.createRadialGradient(s.x, s.y - 10 + bob, 2, s.x, s.y - 10 + bob, r);
      g.addColorStop(0, `rgba(200,255,110,${0.6 * life})`); g.addColorStop(1, 'rgba(120,190,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y - 10 + bob, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  // 용암 웅덩이: 일렁이는 테두리 + 굳은 가장자리 + 맥동하는 빛 + 끓어오르는 거품
  drawLava(f) {
    const ctx = this.ctx, c = ISO.toScreen(f.x, f.y), t = G.time, sd = f.seed || 0;
    const life = Math.min(1, f.t / f.max * 2.5), grow = Math.min(1, (f.max - f.t) / 0.25);   // 처음엔 퍼지고, 끝엔 식음
    const RX = f.r * CFG.TILE_W / Math.SQRT2 * (0.6 + 0.4 * grow), RY = RX * 0.5;
    const blob = (k, wob) => {                                  // 울퉁불퉁 일렁이는 모양
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const a = i / 20 * Math.PI * 2;
        const w = 1 + wob * (Math.sin(a * 3 + t * 2.2 + sd) * 0.6 + Math.sin(a * 5 - t * 3.1 + sd * 2) * 0.4);
        const x = c.x + Math.cos(a) * RX * k * w, y = c.y + Math.sin(a) * RY * k * w;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    ctx.save();
    // 바깥 열기: 붉은 빛이 바닥으로 번짐 (검은 테두리 대신)
    const halo = ctx.createRadialGradient(c.x, c.y, RX * 0.7, c.x, c.y, RX * 1.35);
    halo.addColorStop(0, 'rgba(255,90,30,0.45)'); halo.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1, 0.5); ctx.translate(-c.x, -c.y);
    ctx.globalAlpha = life; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(c.x, c.y, RX * 1.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 0.6 * life; ctx.fillStyle = '#b8381a'; blob(1.0, 0.07); ctx.fill();          // 식어가는 붉은 가장자리
    const pulse = 0.5 + 0.5 * Math.sin(t * 4 + sd);
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, RX);
    g.addColorStop(0, `rgba(255,${200 + 40 * pulse | 0},90,1)`); g.addColorStop(0.45, '#ff7a2a'); g.addColorStop(0.85, '#c0301a'); g.addColorStop(1, 'rgba(90,20,8,0.9)');
    ctx.globalAlpha = 0.9 * life; ctx.fillStyle = g; blob(0.92, 0.09); ctx.fill();
    ctx.shadowColor = '#ff6a2a'; ctx.shadowBlur = 10 * life;                                      // 빛 번짐
    ctx.globalAlpha = 0.55 * life * (0.6 + 0.4 * pulse); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.5;   // 갈라진 빛 줄기
    for (let i = 0; i < 4; i++) {
      const a = sd * 3 + i * 1.6 + Math.sin(t * 0.7 + i) * 0.2;
      ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * RX * 0.1, c.y + Math.sin(a) * RY * 0.1);
      ctx.quadraticCurveTo(c.x + Math.cos(a + 0.5) * RX * 0.45, c.y + Math.sin(a + 0.5) * RY * 0.45, c.x + Math.cos(a + 0.2) * RX * 0.8, c.y + Math.sin(a + 0.2) * RY * 0.8);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const nb = 3 + Math.round(f.r * 3);                                                      // 거품: 부풀다 톡 터짐
    for (let i = 0; i < nb; i++) {
      const ph = (t * (0.9 + (i % 3) * 0.25) + i * 0.37 + sd) % 1;
      const a = (sd * 7 + i * 2.39) % (Math.PI * 2), d = 0.15 + ((i * 0.618 + sd) % 0.6);
      const bx = c.x + Math.cos(a) * RX * d, by = c.y + Math.sin(a) * RY * d;
      if (ph < 0.85) {
        const br = 1 + 4 * (ph / 0.85);
        ctx.globalAlpha = 0.9 * life; ctx.fillStyle = '#ffcf6a';
        ctx.beginPath(); ctx.ellipse(bx, by - br * 0.4, br, br * 0.75, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6c0'; ctx.fillRect(bx - br * 0.4, by - br * 0.9, Math.max(1, br * 0.35), Math.max(1, br * 0.35));
      } else {
        const q = (ph - 0.85) / 0.15;
        ctx.globalAlpha = (1 - q) * life; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(bx, by - 2, 5 + 4 * q, (5 + 4 * q) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
  },

  drawDrop(d) {                                            // 보스 장신구: 빛나며 통통 튐
    const ctx = this.ctx, s = ISO.toScreen(d.x, d.y), img = SPRITES['item_' + d.id];
    const bob = Math.abs(Math.sin(d.t * 5)) * 10 * Math.max(0, 1 - d.t / 1.2) + 6;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 14 + 6 * Math.sin(G.time * 6);
    if (img) ctx.drawImage(img, s.x - 24, s.y - 48 - bob, 48, 48);
    else { ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.arc(s.x, s.y - 20 - bob, 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  },

  // 고블린 킹 쓰러짐: death 시트를 dur 동안 재생 후 마지막 프레임 유지
  drawKingCorpse(o) {
    const a = SPRITE_ANIMS.goblin_king.death, im = SPRITES.goblin_king_death, still = SPRITES.goblin_king;
    if (!im || !still) return;
    const ctx = this.ctx, s = ISO.toScreen(o.x, o.y), H = SPRITE_H.goblin_king, sc = H / still.height;
    const f = Math.min(a.frames - 1, Math.floor((G.time - o.t0) / a.dur * a.frames));
    const sw = im.width / a.frames;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 16 * 2.2, 7 * 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, f * sw, 0, sw, im.height, s.x - sw * sc / 2, s.y - im.height * sc, sw * sc, im.height * sc);
    ctx.restore();
  },

  // 물속에서 움직이는 암살자: 어두운 그림자 + 퍼지는 물결 고리
  drawRipple(u, s) {
    const ctx = this.ctx, t = G.time;
    ctx.save();
    ctx.fillStyle = 'rgba(10,30,40,0.45)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 3; k++) {
      const ph = (t * 1.6 + k / 3) % 1;
      ctx.strokeStyle = `rgba(190,246,255,${(1 - ph) * 0.75})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 12 + ph * 34, 5 + ph * 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220,250,255,0.8)';
    for (let k = 0; k < 4; k++) { const a = t * 3 + k * 1.6; ctx.fillRect(s.x + Math.cos(a) * 14 - 1, s.y + Math.sin(a) * 6 - 1, 3, 2); }
    ctx.restore();
  },
  // 은신한 암살자: 그림자 없이 노란 눈빛 두 점 + 옅은 연기
  drawStealthEyes(u, s) {
    const ctx = this.ctx, H = SPRITE_H[u.kind] || 64, y = s.y - H * 0.78, f = u.face || 1, a = 0.75 + 0.25 * Math.sin(G.time * 9 + u.id), es = Math.max(3, H * 0.035);
    ctx.save();
    ctx.fillStyle = 'rgba(40,20,60,0.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.22, H * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 8; ctx.fillStyle = `rgba(255,230,90,${a})`;
    const g = H * 0.07;
    ctx.fillRect(s.x + f * H * 0.05 - g - es / 2, y, es, es * 0.8); ctx.fillRect(s.x + f * H * 0.05 + g - es / 2, y, es, es * 0.8);
    ctx.restore();
  },
  drawUnit(u) {
    const ctx = this.ctx, s = ISO.toScreen(u.x, u.y);
    if (u.dive && (u.dive.ph === 'under' || u.dive.ph === 'warn')) { this.drawRipple(u, s); return; }   // 물속: 물결만
    if (u.stl && u.stl.ph === 'hide') { this.drawStealthEyes(u, s); return; }
    if (u.vanished) return;                                                                            // 난필: 사라진 동안                          // 은신: 눈빛만
    const isP = u.team === 'player', isM = u.team === 'minion';
    const info = isP ? CLASSES[u.cls] : u.data;
    const size = isP ? 1 : info.size;

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 16 * size, 7 * size, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    if (u.invulnT > 0 && isP && !u.ildo && !u.kalb) ctx.globalAlpha = 0.55;
    if (u.stealthT > 0) ctx.globalAlpha = 0.3;
    const hasAtkAnim = SPRITE_ANIMS[u.kind] && SPRITE_ANIMS[u.kind].attack && SPRITES[u.kind + '_attack'];
    const lunge = u.swingT > 0 && !hasAtkAnim ? 4 * u.face : 0;
    const H = SPRITE_H[u.kind] || 64;

    // 이동 여부 판정(직전 프레임 위치와 비교)
    const moved = u.lx !== undefined && Math.hypot(u.x - u.lx, u.y - u.ly) > 0.0005;
    u.lx = u.x; u.ly = u.y;
    u.moving = moved || (u.moving && u.moveHold > 0);
    u.moveHold = moved ? 0.1 : (u.moveHold || 0) - 1 / 60;

    const anims = SPRITE_ANIMS[u.kind] || {};
    const stillImg = SPRITES[u.kind];
    const walkImg = SPRITES[u.kind + '_walk'];
    const dodgeImg = SPRITES[u.kind + '_dodge'];
    const ca = u.atkAnimT > 0 && u.lastAtk !== undefined ? u.lastAtk : u.curAtk;   // 쏜 뒤 동작이 끝날 때까지는 쏜 공격의 시트
    const atkKey = ca === 'snipe' && (SPRITE_ANIMS[u.kind] || {}).attack3 ? 'attack3' : (ca === 'sweep' || ca === 'bomb' || ca === 'dash' || ca === 'rain' || ca === 'nova') && (SPRITE_ANIMS[u.kind] || {}).attack2 ? 'attack2' : 'attack';   // 보스 휘두르기·독침병 폭탄은 다른 시트   // 보스: 휘두르기는 다른 시트
    const atkImg = SPRITES[u.kind + '_' + atkKey];
    const guardImg = SPRITES[u.kind + '_guard'];
    const gwImg = SPRITES[u.kind + '_guardWalk'];
    // 기준 배율: 정지 이미지(없으면 걷기 1프레임) 높이를 H에 맞춤
    const baseH = stillImg ? stillImg.height : (walkImg ? walkImg.height : 0);
    const scale = baseH ? H / baseH : 1;

    let img = stillImg, sx = 0, sw = 0, sh = 0, padPx = 0;
    let bobY = 0, tilt = 0, roll = 0;   // 시트 없을 때 대체 모션
    if (u.dodgeT > 0 && u.team === 'player' && dodgeStat(u, 'type') === 'leap') {
      const k = clamp(1 - u.dodgeT / (u.dodgeDur || CFG.DODGE.dur), 0, 1);
      bobY = -Math.sin(k * Math.PI) * 26;                 // 도약: 포물선으로 뛰어오름
    } else if (u.dodgeT > 0 && u.team === 'player' && ['evade', 'dash', 'slash', 'bolt'].includes(dodgeStat(u, 'type')) && !(u.cls === 'snake_dancer' && dodgeStat(u, 'type') === 'evade')) {   // 뱀 무희 회피는 시트만 (잔상 없음, 무적 동안 반투명)
      tilt = 0.35;                                         // 몸을 앞으로 숙이고 빠짐
      if (Math.random() < 0.5) addEffect({ type: 'ghost', x: u.x, y: u.y, max: 0.18, color: (CLASSES[u.cls] || {}).color || '#fff', r: H });
    } else if (u.dodgeT > 0 && u.team === 'player' && dodgeStat(u, 'type') === 'fortress') {
      /* 철벽: 제자리 (아래에서 보호막 그림) */
    } else if (u.dodgeT > 0 && isP && dodgeStat(u, 'type') === 'roll') {
      /* 쥐 전사 도약: 회전 없이 도약 시트 (2026-12-10) */
    } else if (u.dodgeT > 0 && !(anims.dodge && dodgeImg)) {
      roll = clamp(1 - u.dodgeT / (u.dodgeDur || CFG.DODGE.dur), 0, 1) * Math.PI * 2;
    } else if (u.moving && !(anims.walk && walkImg)) {
      const ph = G.time * 14 + u.id;
      bobY = -Math.abs(Math.sin(ph)) * 4;
      tilt = Math.sin(ph) * 0.07;
    }
    // 구르기 시트는 구르기류 회피기일 때만 (돌파·철벽·회피 베기는 대체 모션)
    const rollSheet = anims.dodge && dodgeImg && u.dodgeT > 0 && (!isP || dodgeStat(u, 'type') === 'roll' || !u.loadout);
    const spawnImg = SPRITES[u.kind + '_spawn'];
    const ha = u.anim && anims[u.anim.key] && SPRITES[u.kind + '_' + u.anim.key] && G.time - u.anim.t0 < u.anim.dur ? u.anim : null;
    if (ha) {                                                                 // 용사: 기술마다 따로 시트 (예고 → 발동)
      const a = anims[ha.key], im = SPRITES[u.kind + '_' + ha.key], n = a.frames, t = G.time - ha.t0;
      let f;
      if (ha.loop) f = Math.floor(t * (a.fps || 8)) % n;
      else if (ha.bz) { const B = u.data.hero.berserk; f = t < B.roarAt ? Math.floor(t / B.roarAt * 3) : t < B.climax ? (Math.floor(t * 9) % 4 === 0 ? 3 : 4) : 5 + Math.floor(clamp((t - B.climax) / (ha.dur - B.climax), 0, 0.999) * 3); }
      else if (ha.guard) f = t < 0.3 ? Math.floor(t / 0.3 * 4) : t > ha.dur - 0.3 ? 7 + Math.floor((t - (ha.dur - 0.3)) / 0.3 * 3) : 4 + Math.floor(t * 5) % 3;
      else if (ha.windOnly) f = Math.floor(clamp(t / ha.dur, 0, 0.999) * ha.windOnly);
      else if (ha.from) f = ha.from + Math.floor(clamp(t / ha.dur, 0, 0.999) * (n - ha.from));
      else if (ha.wind && a.windup) f = t < ha.wind ? Math.floor(t / ha.wind * a.windup) : a.windup + Math.floor(clamp((t - ha.wind) / (ha.dur - ha.wind), 0, 0.999) * (n - a.windup));
      else f = Math.floor(clamp(t / ha.dur, 0, 0.999) * n);
      img = im; sw = im.width / n; sh = im.height; sx = clamp(f, 0, n - 1) * sw; padPx = a.pad || 0;
    } else if (u.leap && anims.jump && SPRITES[u.kind + '_jump']) {                // 사냥꾼 도약
      const a = anims.jump, im = SPRITES[u.kind + '_jump'], k = clamp(u.leap.t / u.data.hunter.leap.dur, 0, 0.999);
      img = im; sw = im.width / a.frames; sh = im.height; sx = Math.floor(k * a.frames) * sw; padPx = a.pad || 0;
    } else if (u.stl && anims.stealth && SPRITES[u.kind + '_stealth']) {             // 은신: 연기로 사라짐 / 나타남 (거꾸로)
      const a = anims.stealth, im = SPRITES[u.kind + '_stealth'], S = u.data.stealth;
      const k = u.stl.ph === 'out' ? clamp(u.stl.t / S.fade, 0, 0.999) : 1 - clamp(u.stl.t / S.appear, 0, 0.999);
      img = im; sw = im.width / a.frames; sh = im.height; sx = Math.min(a.frames - 1, Math.floor(k * a.frames)) * sw; padPx = a.pad || 0;
    } else if (u.dive && (u.dive.ph === 'down' || u.dive.ph === 'up') && anims.dive) {   // 암살자 잠수·튀어나오기
      const a = u.dive.ph === 'down' ? anims.dive : anims.emerge, im = SPRITES[u.kind + (u.dive.ph === 'down' ? '_dive' : '_emerge')];
      if (im) {
        const S = u.data.assassin.dive, k = clamp(u.dive.t / (u.dive.ph === 'down' ? S.down : S.up), 0, 0.999);
        img = im; sw = im.width / a.frames; sh = im.height; sx = Math.floor(k * a.frames) * sw; padPx = a.pad || 0;
      }
    } else if (anims.spawn && spawnImg && u.spawnT > 0) {                       // 솟아나기 (토템 등)
      const a = anims.spawn;
      img = spawnImg; sw = spawnImg.width / a.frames; sh = spawnImg.height;
      sx = Math.min(a.frames - 1, Math.floor((1 - u.spawnT / u.data.spawnDur) * a.frames)) * sw;
    } else if (rollSheet) {
      const a = anims.dodge;
      img = dodgeImg; sw = dodgeImg.width / a.frames; sh = dodgeImg.height;
      const k = clamp(1 - u.dodgeT / (u.dodgeDur || CFG.DODGE.dur), 0, 0.999);
      sx = Math.floor(k * a.frames) * sw;
    } else if (anims.warcry && SPRITES[u.kind + '_warcry'] && u.roarAnimT > 0) {   // 전투 함성
      const a = anims.warcry, im = SPRITES[u.kind + '_warcry'];
      img = im; sw = im.width / a.frames; sh = im.height;
      sx = Math.min(a.frames - 1, Math.floor((1 - u.roarAnimT / u.data.warcry.anim) * a.frames)) * sw;
    } else if (anims[atkKey] && atkImg && u.atkAnimT > 0) {
      const a = anims[atkKey];
      img = atkImg; sw = atkImg.width / a.frames; sh = atkImg.height;
      const k = clamp(1 - u.atkAnimT / a.dur, 0, 0.999);
      const w0 = a.windup || 0;
      sx = (w0 + Math.floor(k * (a.frames - w0))) * sw; padPx = a.pad || 0;
    } else if (anims.guardWalk && gwImg && u.blocking && u.moving && (u.blockT || 0) > (anims.guard ? anims.guard.raiseDur : 0)) {
      const a = anims.guardWalk;   // 방패 든 채로 걷기 (막기 속도가 느려서 걷기보다 느린 fps)
      img = gwImg; sw = gwImg.width / a.frames; sh = gwImg.height;
      sx = (Math.floor(G.time * a.fps) % a.frames) * sw;
    } else if (anims.guard && guardImg && u.blocking) {
      const a = anims.guard, t = u.blockT || 0;
      img = guardImg; sw = guardImg.width / a.frames; sh = guardImg.height;
      const f = t < a.raiseDur
        ? Math.floor(t / a.raiseDur * a.raise)
        : a.raise + Math.floor((t - a.raiseDur) * a.fps) % (a.frames - a.raise);
      sx = Math.min(f, a.frames - 1) * sw;
    } else if (anims[atkKey] && atkImg && anims[atkKey].windup && u.windupT > 0) {
      const a = anims[atkKey];      // 적 공격 예고: 앞 windup 프레임 유지
      img = atkImg; sw = atkImg.width / a.frames; sh = atkImg.height;
      sx = Math.min(a.windup - 1, Math.floor((1 - u.windupT / u.windupMax) * a.windup)) * sw; padPx = a.pad || 0;
    } else if (anims.walk && walkImg && (u.moving || !stillImg)) {
      const a = anims.walk;
      img = walkImg; sw = walkImg.width / a.frames; sh = walkImg.height;
      sx = u.moving ? (Math.floor(G.time * a.fps) % a.frames) * sw : 0; padPx = a.pad || 0;
    } else if (anims.idle && SPRITES[u.kind + '_idle']) {
      const a = anims.idle, im = SPRITES[u.kind + '_idle'];
      img = im; sw = im.width / a.frames; sh = im.height;
      sx = (Math.floor((G.time + (u.id % 7) * 0.37) * a.fps) % a.frames) * sw;
    } else if (img) { sw = img.width; sh = img.height; }

    if (u.data && u.data.hero) {                         // 용사: 지금 장면(시트·프레임)을 남겨 흑염 대검 불꽃이 칼을 따라가게
      let key = 'base'; for (const k of ['walk', 'attack', 'guard', 'rush', 'ult', 'buff', 'berserk']) if (img && SPRITES[u.kind + '_' + k] === img) key = k;
      u._sf = { key, f: sw ? Math.round(sx / sw) : 0, sw: sw || (img ? img.width : 0), sh: sh || (img ? img.height : 0), pad: padPx, scale };
      drawHeroAura(ctx, u, s, H);   // 용사 광폭화: 검은 오로라
    }
    const mt = motionTransform(u);                       // 기술 동작 (뛰기·회전·찌르기 등)
    if (img) {
      const w = sw * scale, h = sh * scale;
      ctx.translate(s.x + lunge + mt.dx * u.face + (SPRITE_SHIFT[u.kind] || 0) * H * u.face, s.y + bobY + mt.dy + (SPRITE_SINK[u.kind] || 0) * H);
      if (u.face < 0) ctx.scale(-1, 1);
      if (tilt) ctx.rotate(tilt);
      if (mt.rot) { ctx.translate(0, -h / 2); ctx.rotate(mt.rot); ctx.translate(0, h / 2); }
      if (mt.sx !== 1 || mt.sy !== 1) ctx.scale(mt.sx, mt.sy);
      if (mt.glow) { ctx.shadowColor = mt.glow; ctx.shadowBlur = 16; }
      if (roll) { ctx.translate(0, -h / 2); ctx.rotate(roll); ctx.translate(0, h / 2); }
      if (u.hitFlash > 0) ctx.filter = 'brightness(3)';
      else if (isP && u.overT > 0) { ctx.filter = 'brightness(1.9) saturate(0.3)'; ctx.shadowColor = '#d6c8ff'; ctx.shadowBlur = 18; }   // 과부하: 몸이 하얗게 빛남
      else if (isM) {                                     // 망자: 반투명 하늘색 얼음 + 흰 서리 테두리
        ctx.filter = 'grayscale(0.85) sepia(0.35) hue-rotate(165deg) saturate(2.4) brightness(1.4)';
        ctx.globalAlpha *= 0.6; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 9;   // 유체: 더 투명하게
      }
      else {
        const gold = (u.kind === 'royal_guard' || u.kind === 'hob_guard' || u.kind === 'royal_shaman') ? 'sepia(1) saturate(3) hue-rotate(-12deg) brightness(1.15) ' : '';   // 근위병: 금색 (빙결·한기 중에도 유지)
        if (u.frozenT > 0) ctx.filter = gold ? gold + 'brightness(1.35) saturate(0.7)' : 'grayscale(0.6) sepia(0.3) hue-rotate(170deg) saturate(2) brightness(1.5)';   // 빙결
        else if (u.chill > 0) ctx.filter = gold + `saturate(${(1 - 0.06 * u.chill).toFixed(2)}) brightness(${(1 + 0.045 * u.chill).toFixed(2)})`;   // 한기: 많이 쌓일수록 하얗게
        else if (gold) ctx.filter = gold.trim();
        if (u.berserk && u.data && u.data.hero && !u.frozenT) { ctx.filter = 'brightness(0.8) saturate(1.15)'; }   // 광폭화: 몸이 어둡게 + 보랏빛 윤곽
      }
      ctx.imageSmoothingEnabled = !SPRITE_PIXEL[u.kind];
      ctx.drawImage(img, sx, 0, sw, sh, -w / 2, -h + padPx * scale, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.filter = 'none'; ctx.shadowBlur = 0;
    } else {
      ctx.translate(s.x + lunge + mt.dx * u.face, s.y + bobY + mt.dy);
      if (mt.rot) { ctx.translate(0, -H / 2); ctx.rotate(mt.rot * u.face); ctx.translate(0, H / 2); }
      if (mt.sx !== 1 || mt.sy !== 1) ctx.scale(mt.sx, mt.sy);
      if (mt.glow) { ctx.shadowColor = mt.glow; ctx.shadowBlur = 16; }
      drawPawn(ctx, 0, 0, H, u.hitFlash > 0 ? '#ffffff' : info.color, info.icon, u.face);
    }
    ctx.restore();

    if (u.frozenT > 0) {                                  // 빙결: 얼음 덩어리
      ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#cfefff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      const w = H * 0.62 * (info.size > 1.3 ? 0.8 : 1), hh = H * 0.95;
      ctx.beginPath(); ctx.moveTo(s.x - w / 2, s.y + 2); ctx.lineTo(s.x - w / 2 - 4, s.y - hh * 0.6); ctx.lineTo(s.x - w * 0.15, s.y - hh); ctx.lineTo(s.x + w / 2, s.y - hh * 0.8); ctx.lineTo(s.x + w / 2 + 3, s.y + 2); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (isP && (u.crystHp > 0 || u.prisonT > 0)) drawIceEncase(ctx, u, s, H);   // 빙정 갑주: 얼음 결정에 갇힌 모습 (얼음 감옥은 더 두껍게)
    if (u.data && u.data.hero) { drawHeroAura(ctx, u, s, H, true); drawHeroGuard(ctx, u, s, H); }   // 용사 광폭화: 몸 앞 검은 불꽃 · 가드 방패막
    if (isP && u.overT > 0) drawOverloadArcs(ctx, s, H);
    if (isP && u.rootT > 0) drawRootVines(ctx, s, H, u.rootT);                       // 덩굴 묶임                             // 과부하: 몸 주위 번개
    if (isM) isoEllipse(ctx, u.x, u.y, 0.42 * (info.size || 1), 'rgba(143,220,255,0.18)', 'rgba(191,232,255,0.8)', 2);   // 망자 발밑 냉기
    if (u.shielded) {                                     // 고블린 킹 보호막 (근위병이 살아 있는 동안)
      ctx.save(); ctx.globalAlpha = 0.22 + 0.08 * Math.sin(G.time * 4);
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.45, H * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      for (const g of u.guards || []) if (!g.dead) {          // 근위병과 금색 끈으로 연결
        const q = ISO.toScreen(g.x, g.y);
        ctx.save(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(s.x, s.y - H * 0.4); ctx.lineTo(q.x, q.y - 30); ctx.stroke(); ctx.restore();
      }
    }
    if (!isM && (u.kind === 'royal_guard' || u.kind === 'hob_guard' || u.kind === 'royal_shaman')) isoEllipse(ctx, u.x, u.y, u.kind === 'hob_guard' ? 0.9 : u.kind === 'royal_shaman' ? 0.7 : 0.5, null, 'rgba(255,210,63,0.7)', 2);
    if (u.shieldOn && u.mp > 0) {
      ctx.save(); ctx.globalAlpha = 0.25 + 0.1 * Math.sin(G.time * 5);
      ctx.fillStyle = '#6fb6ff'; ctx.strokeStyle = '#bfe0ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.42, H * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // 상태 표시
    const headY = s.y - H - 6;
    if (u.blocking && !(SPRITE_ANIMS[u.kind] && SPRITE_ANIMS[u.kind].guard && SPRITES[u.kind + '_guard'])) {
      ctx.strokeStyle = '#9fd0ff'; ctx.lineWidth = 4;
      const a0 = u.face > 0 ? 0 : Math.PI, sp = Math.PI / 2.5;
      ctx.beginPath(); ctx.arc(s.x + 10 * u.face, s.y - H * 0.5, 18, a0 - sp, a0 + sp); ctx.stroke();
    }
    if (isP && u.dodgeT > 0 && u.dodgeType === 'fortress') {                 // 철벽 보호막
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#9fd0ff'; ctx.strokeStyle = '#e0f0ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.5, H * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (isP && u.buffT > 0) isoEllipse(ctx, u.x, u.y, 0.7, 'rgba(255,159,67,0.15)', '#ff9f43', 2);   // 전투 함성
    if (u.team === 'ally' && u.ally) isoEllipse(ctx, u.x, u.y, 0.4, 'rgba(109,255,138,0.15)', '#6dff8a', 2);   // 아군 고블린 표시
    if (isP && u.robeT > 0) {                                                                          // 샤먼의 로브 보호막
      ctx.save(); ctx.globalAlpha = 0.22 + 0.08 * Math.sin(G.time * 6); ctx.fillStyle = '#6dff8a'; ctx.strokeStyle = '#c8ffd0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - H * 0.45, H * 0.45, H * 0.58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (!isP && G.player.markT > 0 && G.player.markTarget === u) {                                    // 결투 대상
      ctx.fillStyle = '#d6a03a'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚔', s.x, headY - 12);
    }
    if (!isP && u.buffT > 0 && u.team === 'enemy') isoEllipse(ctx, u.x, u.y, 0.5 * (info.size || 1), 'rgba(255,60,40,0.15)', '#ff5a3a', 2);   // 격노(전투 함성)
    if (!isP && u.slowT > 0) isoEllipse(ctx, u.x, u.y, 0.45, 'rgba(150,220,255,0.25)', '#9fe8ff', 2);   // 둔화
    if (!isP && u.dotT > 0) { ctx.fillStyle = '#8ee07a'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☠', s.x + 14, headY + 2); }
    if (!isP && u.burnStacks > 0) { ctx.fillStyle = '#ffb03d'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔥' + u.burnStacks, s.x - 16, headY + 2); }
    if (!isP && u.chill > 0) { ctx.fillStyle = '#bfe8ff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('❄' + u.chill, s.x + 18, headY + 2); }
    if (!isP && u.rootT > 0) {
      isoEllipse(ctx, u.x, u.y, 0.5, null, '#d9b26a', 3);   // 덫에 묶임
    }
    if (u.stunT > 0) {
      ctx.fillStyle = '#ffe14d'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('★ ★', s.x + Math.sin(G.time * 10) * 4, headY - 10);
    }
    if (u.castT > 0 && playerSkill(u, u.castSlot || 0).cast) {
      const k = 1 - u.castT / playerSkill(u, u.castSlot || 0).cast;
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y - H / 2, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    }
    if (u.team === 'enemy' && G.player.stealthT > 0 && u.windupT <= 0) {
      ctx.fillStyle = '#c9a6ff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('?', s.x, headY - 12);
    }
    if (isP && !u.dead) {                                // 남은 적이 모두 숨어 있으면(은신·잠수) 내 머리 위에 '?'
      const alive = G.enemies.filter(e => !e.dead && !e.data.totem);
      if (alive.length && alive.every(e => e.hidden || e.submerged)) {
        ctx.fillStyle = '#ffe14d'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('?', s.x, headY - 12 + Math.sin(G.time * 6) * 2);
      }
    }
    if (u.team === 'enemy' && u.windupT > 0) {
      ctx.fillStyle = '#ff4d4d'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('!', s.x, headY - 12);
    }

    // HP바
    if (!(info.boss) || G.enemies.filter(e => e.data.boss && !e.dead).length > 1) {   // 보스가 여럿이면 머리 위 HP도 표시
      const bw = isP ? 44 : 34;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s.x - bw / 2 - 1, headY - 1, bw + 2, 6);
      ctx.fillStyle = isP ? '#4cd964' : u.team === 'ally' ? '#6dff8a' : isM ? '#8fdcff' : '#e74c3c';
      const sh = isP ? Math.max(0, u.crystHp || 0) : 0, tot = Math.max(u.maxHp, u.hp + sh);   // 방어막은 HP 뒤에 회색
      ctx.fillRect(s.x - bw / 2, headY, bw * (u.hp / tot), 4);
      if (sh > 0) { ctx.fillStyle = '#b4b4b4'; ctx.fillRect(s.x - bw / 2 + bw * (u.hp / tot), headY, bw * (sh / tot), 4); }
    }
  },

  drawProjectile(p) {
    const ctx = this.ctx, s = ISO.toScreen(p.x, p.y);
    if (p.kind === 'swordwave') { drawSwordWave(ctx, p); return; }   // 용사 필사기: 땅에 박힌 칼날 (3D 투영, 회전 없이)
    const y = s.y - 26;
    const vs = { x: (p.vx - p.vy) * CFG.TILE_W / 2, y: (p.vx + p.vy) * CFG.TILE_H / 2 };
    const ang = Math.atan2(vs.y, vs.x);
    const img = SPRITES[p.kind];
    ctx.save(); ctx.translate(s.x, y); ctx.rotate(ang);
    if (p.kind === 'wind') drawWindBlade(ctx, p);          // 뱀 무희 부채 바람
    else if (img) {
      const w = p.size * 5;
      ctx.drawImage(img, -w / 2, -w / 2, w, w);
    } else if (p.kind === 'icicle') {                    // 고드름
      ctx.fillStyle = '#e8f8ff'; ctx.strokeStyle = '#6ab8e8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -3.5); ctx.lineTo(-10, 0); ctx.lineTo(-8, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (p.kind === 'dart') {                     // 독침: 가는 침 + 초록 독
      ctx.strokeStyle = '#d8d0b8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.fillStyle = '#8aff5a'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(5, -2.5); ctx.lineTo(5, 2.5); ctx.fill();
      ctx.fillStyle = '#b05a3a'; ctx.fillRect(-11, -2, 4, 4);
    } else if (p.kind === 'arrow' || p.kind === 'knife') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.fill();
    } else {
      ctx.shadowColor = p.color; ctx.shadowBlur = 14;
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  drawEffect(e) {
    const ctx = this.ctx, k = e.t / e.max, s = ISO.toScreen(e.x, e.y);
    ctx.save();
    if (drawVfxEffect(ctx, e, k, s)) { ctx.restore(); return; }
    if (drawDancerFx(ctx, e, k, s)) { ctx.restore(); return; }   // 뱀 무희 꽃 이펙트 (돌풍·꽃·꽃잎 베기)
    if (drawInkFx(ctx, e, k, s)) { ctx.restore(); return; }   // 쥐 전사 먹 기술
    if (e.type === 'rainarrow') {                         // 공중 폭격 화살: 위에서 꽂힘
      const y0 = s.y - 170 * (1 - k), tilt = 12;
      ctx.strokeStyle = '#e8dcb8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x - tilt * (1 - k) - 4, y0 - 22); ctx.lineTo(s.x - tilt * (1 - k), y0); ctx.stroke();
      ctx.fillStyle = '#c8c8c0'; ctx.beginPath(); ctx.moveTo(s.x - tilt * (1 - k), y0 + 4); ctx.lineTo(s.x - tilt * (1 - k) - 3, y0 - 3); ctx.lineTo(s.x - tilt * (1 - k) + 3, y0 - 3); ctx.fill();
      if (k > 0.85) { ctx.fillStyle = 'rgba(200,180,140,0.6)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 5, 2, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); return;
    }
    if (e.type === 'skyarrow') {                          // 하늘로 쏘아 올린 화살
      const y = s.y - 90 - 260 * k;
      ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 3; ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.moveTo(s.x + 10, y + 30); ctx.lineTo(s.x + 14, y); ctx.stroke();
      ctx.restore(); return;
    }
    if (e.type === 'lob') {                              // 날아가는 독 폭탄 (포물선 + 빙글빙글)
      const a = ISO.toScreen(e.x0, e.y0), b = ISO.toScreen(e.x1, e.y1), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - 40 - Math.sin(k * Math.PI) * 90 + 40 * k;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      const im = SPRITES.poison_bomb;
      ctx.translate(x, y); ctx.rotate(k * 9);
      if (e.coin) {                                       // 금화 주머니: 금 자루 + 반짝임, 금화 흘림
        ctx.scale(1.5, 1.5);
        ctx.fillStyle = '#8a5a24'; ctx.beginPath(); ctx.ellipse(0, 2, 11, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a8742e'; ctx.beginPath(); ctx.ellipse(-3, 0, 6, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, -8, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c9962a'; ctx.fillRect(-4, -6, 8, 3);
        ctx.fillStyle = '#fff6c8'; ctx.fillRect(2, -10, 2, 2);
        if (Math.random() < 0.5) spawnParticles(e.x0 + (e.x1 - e.x0) * k, e.y0 + (e.y1 - e.y0) * k, { n: 1, color: ['#ffd23f'], speed: 0.4, up: 2, life: 0.4 });
      } else if (im) ctx.drawImage(im, -13, -16, 26, 32); else { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); return;
    }
    if (e.type === 'sheet') {                            // 스프라이트 시트 1회 재생 (토템 부서짐 등)
      const a = SPRITE_ANIMS[e.kind][e.anim], im = SPRITES[e.kind + '_' + e.anim], still = SPRITES[e.kind];
      const sw = im.width / a.frames, scale = (SPRITE_H[e.kind] || 64) / (still ? still.height : im.height);
      const f = Math.min(a.frames - 1, Math.floor(k * a.frames));
      ctx.translate(s.x + (SPRITE_SHIFT[e.kind] || 0) * (SPRITE_H[e.kind] || 64) * (e.face < 0 ? -1 : 1), s.y + (SPRITE_SINK[e.kind] || 0) * (SPRITE_H[e.kind] || 64)); if (e.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(im, f * sw, 0, sw, im.height, -sw * scale / 2, -im.height * scale, sw * scale, im.height * scale);
      ctx.restore(); return;
    }
    ctx.globalAlpha = 1 - k;
    switch (e.type) {
      case 'ring': isoEllipse(ctx, e.x, e.y, e.r * (0.3 + k), null, e.color, 3); break;
      case 'explosion':
        isoEllipse(ctx, e.x, e.y, e.r * (0.4 + 0.6 * k), hexA(e.color, 0.45), e.color, 2); break;
      case 'heal':
        ctx.fillStyle = e.color; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('+', s.x - 10, s.y - 30 - k * 20); ctx.fillText('+', s.x + 10, s.y - 40 - k * 20); break;
      case 'puff':
        ctx.fillStyle = e.color;
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 20 * k, s.y - 20 + Math.sin(a) * 10 * k, 6 * (1 - k) + 2, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'slash':
        ctx.strokeStyle = e.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s.x, s.y - 26, 18 * e.r + 6 * k, -0.9 + k, 0.9 + k); ctx.stroke(); break;
      case 'bolt': {                                      // 번개·돌진 궤적
        const a = ISO.toScreen(e.x, e.y), b = ISO.toScreen(e.x2, e.y2);
        const col = e.color === '#ffffff' ? (typeof VOLT_COLOR !== 'undefined' ? VOLT_COLOR : '#b49cff') : e.color;   // 흰 번개도 보랏빛 테두리
        ctx.globalAlpha = (1 - k) * (Math.random() < 0.12 ? 0.5 : 1);
        strokeBolt(ctx, a.x, a.y - 24, b.x, b.y - 24, col, e.w || 1, 10);
        ctx.globalAlpha = (1 - k) * 0.8; ctx.fillStyle = '#ffffff';                    // 끝 섬광
        ctx.beginPath(); ctx.arc(b.x, b.y - 24, 7 * (e.w || 1) * (1 - k) + 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ghost': {                                     // 회피 잔상
        ctx.globalAlpha = 0.35 * (1 - k);
        ctx.fillStyle = e.color;
        roundRect(ctx, s.x - e.r * 0.22, s.y - e.r * 0.9, e.r * 0.44, e.r * 0.85, 8); ctx.fill();
        break;
      }
      case 'spark':
        ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(s.x, s.y - 26, 8 * (1 - k) + 2, 0, Math.PI * 2); ctx.fill(); break;
    }
    ctx.restore();
  },

  drawText(t) {
    const ctx = this.ctx, s = ISO.toScreen(t.x, t.y), k = t.t / t.max;
    ctx.save();
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.font = `bold ${t.big ? 20 : 14}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    const y = s.y - 70 + t.dy - k * 30;
    ctx.strokeText(t.str, s.x + t.jx, y);
    ctx.fillStyle = t.color; ctx.fillText(t.str, s.x + t.jx, y);
    ctx.restore();
  },
};

// ---------------- 도형 도우미 ----------------
function isoEllipse(ctx, x, y, r, fill, stroke, lw) {
  const s = ISO.toScreen(x, y);
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, Math.max(0.1, r * CFG.TILE_W / Math.SQRT2), Math.max(0.1, r * CFG.TILE_H / Math.SQRT2), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

// 이미지 없을 때 임시 캐릭터 (몸통 + 머리 + 글자)
function drawPawn(ctx, x, y, H, color, label, face) {
  const bw = H * 0.42, bh = H * 0.55, hr = H * 0.2;
  ctx.fillStyle = shade(color, -25);
  roundRect(ctx, x - bw / 2, y - bh, bw, bh, 8); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x - bw / 2 + 2, y - bh + 2, bw - 4, bh - 8, 6); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - bh - hr + 4, hr, 0, Math.PI * 2);
  ctx.fillStyle = shade(color, 20); ctx.fill();
  // 눈 (바라보는 방향)
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(x + face * hr * 0.45, y - bh - hr + 2, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(H * 0.22)}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(label, x, y - bh * 0.35);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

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

// 빙정 갑주: 캐릭터가 반투명 얼음 결정(육각 기둥 + 뾰족한 머리) 안에 갇힌 모습. 면마다 밝기가 달라 입체적
//  결정이 줄수록 옅어지고 금이 감, 맞으면 번쩍, 얼음 감옥이면 더 두껍게
function iceCrystalPrism(ctx, x0, y0, rx, h, tip, a, tilt, seed) {
  const ry = rx * 0.5, N = 6, top = y0 - h, faces = [];
  const V = (ang, y) => [x0 + Math.cos(ang) * rx + tilt * (y0 - y), y + Math.sin(ang) * ry];
  const angs = []; for (let i = 0; i < N; i++) angs.push(i / N * Math.PI * 2 + Math.PI / 6 + seed);
  const apex = [x0 + tilt * (h + tip), top - tip];
  for (let i = 0; i < N; i++) {
    const a1 = angs[i], a2 = angs[(i + 1) % N], mid = (a1 + a2) / 2 + (a2 < a1 ? Math.PI : 0);
    const front = Math.sin(mid) > 0;                         // 아래쪽(보는 쪽)을 향한 면
    const lit = 0.5 + 0.5 * Math.cos(mid - Math.PI * 0.85);   // 왼쪽 위에서 빛
    faces.push({ front, lit, side: [V(a1, y0), V(a2, y0), V(a2, top), V(a1, top)], cap: [V(a1, top), V(a2, top), apex], y: Math.sin(mid) });
  }
  faces.sort((f1, f2) => f1.y - f2.y);                         // 뒤 면부터
  const poly = q => { ctx.beginPath(); q.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
  for (const f of faces) {
    const fa = f.front ? 1 : 0.35;
    // 옆면: 아래는 짙은 파랑, 위는 밝게
    const [b1, b2, t2, t1] = f.side;
    const g = ctx.createLinearGradient(0, y0, 0, top);
    const L = f.lit;
    g.addColorStop(0, `rgba(${60 + 60 * L | 0},${140 + 60 * L | 0},${210 + 30 * L | 0},${Math.min(0.75, 0.32 * a * fa)})`);
    g.addColorStop(1, `rgba(${170 + 85 * L | 0},${220 + 35 * L | 0},255,${Math.min(0.7, (0.1 + 0.25 * L) * a * fa)})`);
    ctx.fillStyle = g; poly(f.side); ctx.fill();
    // 윗머리 면 (더 밝음)
    ctx.fillStyle = `rgba(${200 + 55 * L | 0},${235 + 20 * L | 0},255,${Math.min(0.85, (0.25 + 0.45 * L) * a * fa)})`; poly(f.cap); ctx.fill();
    // 모서리: 앞 면은 또렷하게, 밝은 쪽 세로 모서리엔 하이라이트
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, (f.front ? 0.75 : 0.22) * a)})`; ctx.lineWidth = f.front ? 1.4 : 1;
    poly(f.side); ctx.stroke(); poly(f.cap); ctx.stroke();
    if (f.front && L > 0.55) {
      ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, 0.9 * a)})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(t1[0], t1[1]); ctx.stroke();
    }
  }
  return { left: x0 - rx, right: x0 + rx, top: top - tip };
}
function drawIceEncase(ctx, u, s, H) {
  const prison = u.prisonT > 0, max = Math.max(1, crystalMaxEff(u)), n = crystalCount(u);
  const f = prison ? 1 : clamp(u.crystHp / Math.max(1, crystalCap(u)), 0, 1);
  const hit = clamp(1 - (G.time - (u.crystHitAt || -9)) / 0.25, 0, 1);
  const W = H * 0.4 + 8, x0 = s.x, y0 = s.y + 4;
  const a = (prison ? 1.25 : 0.6 + 0.4 * f) * (1 + 0.5 * hit);
  ctx.save();
  ctx.shadowColor = '#8fdcff'; ctx.shadowBlur = 10 + 10 * hit;
  // 뒤쪽 작은 결정 두 개 + 가운데 큰 결정 (몸을 감쌈)
  iceCrystalPrism(ctx, x0 - W * 0.85, y0 - 6, W * 0.32, H * 0.45, H * 0.18, a * 0.9, -0.35, 0.3);
  iceCrystalPrism(ctx, x0 + W * 0.9, y0 - 4, W * 0.28, H * 0.38, H * 0.15, a * 0.9, 0.4, 0.1);
  ctx.shadowBlur = 6 + 10 * hit;
  iceCrystalPrism(ctx, x0, y0, W, H * 0.92, H * 0.24, a, 0.04, 0);
  ctx.shadowBlur = 0;
  // 빛 띠 (큰 결정 앞쪽에서 위아래로 훑음)
  const sw = ((G.time * 0.55) % 1.8 - 0.4);
  if (sw > 0 && sw < 1) {
    const yy = y0 - H * 1.05 * sw;
    const gl = ctx.createLinearGradient(0, yy - 10, 0, yy + 10);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.6, 0.4 * a)})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(x0, yy, W * 0.95, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 금 (결정이 깨질수록)
  const cracks = prison ? 0 : Math.round((1 - f) * 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < cracks; i++) {
    let cx = x0 + Math.sin(i * 2.3) * W * 0.6, cy = y0 - H * (0.2 + 0.6 * ((i * 0.37) % 1));
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let j = 0; j < 3; j++) { cx += Math.cos(i * 1.7 + j * 2.1) * 8; cy += Math.sin(i * 1.3 + j * 1.9) * 8; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  // 반짝임
  for (let i = 0; i < 4; i++) {
    const tw = 0.5 + 0.5 * Math.sin(G.time * 3 + i * 1.7); if (tw < 0.45) continue;
    const px = x0 + [-0.6, 0.5, 0.05, -0.9][i] * W, py = y0 - H * [0.9, 0.7, 1.1, 0.45][i], r = 4.5 * tw;
    ctx.globalAlpha = Math.min(1, tw * a); ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(px, py - r * 1.7); ctx.lineTo(px + r * 0.35, py); ctx.lineTo(px, py + r * 1.7); ctx.lineTo(px - r * 0.35, py); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(px - r * 1.7, py); ctx.lineTo(px, py + r * 0.35); ctx.lineTo(px + r * 1.7, py); ctx.lineTo(px, py - r * 0.35); ctx.closePath(); ctx.fill();
  }
  // 발밑 결정 (개수 = 남은 결정), 앞쪽 반원에 놓임
  ctx.globalAlpha = 1; ctx.shadowColor = '#8fdcff'; ctx.shadowBlur = 8;
  const base = [];
  for (let i = 0; i < n; i++) { const an = Math.PI * (0.12 + 0.76 * (n > 1 ? i / (n - 1) : 0.5)); base.push([x0 - Math.cos(an) * (W + 6), y0 + Math.sin(an) * (W + 6) * 0.45]); }
  base.sort((p1, p2) => p1[1] - p2[1]).forEach(([bx, by], i) => drawIceShard(ctx, bx, by, 13 + (i % 3) * 5, 4, (bx - x0) / W * 0.3, 0.95));
  ctx.restore();
}
// 과부하: 몸 주위를 감도는 번개
// 과부하: 몸을 감고 위아래로 흐르는 전류 줄기 4개(끊김 없이 이어짐) + 줄기 머리에서 가끔 튀는 짧은 스파크 + 옅은 보랏빛
const OVER_SPARKS = [];
function drawOverloadArcs(ctx, s, H) {
  const t = G.time, cx = s.x, cy = s.y - H * 0.5;
  ctx.save();
  ctx.globalAlpha = 0.26 + 0.06 * Math.sin(t * 3.5);                      // 은은한 보랏빛 (빠른 깜빡임 없음)
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, H * 0.8);
  g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.5, 'rgba(180,156,255,0.3)'); g.addColorStop(1, 'rgba(180,156,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, H * 0.62, H * 0.72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const rx = H * 0.36, heads = [];
  for (let i = 0; i < 4; i++) {
    const sp = (i % 2 ? -1 : 1) * (4.2 + i * 0.6), ph = i * 1.7;           // 줄기마다 도는 방향·속도 다름
    const head = t * sp + ph, N = 16, span = 2.1;                          // 꼬리 길이(라디안)
    const pts = [];
    for (let k = 0; k <= N; k++) {
      const a = head - Math.sign(sp) * span * (1 - k / N);
      const tt = t - (1 - k / N) * 0.35;                                   // 꼬리는 조금 전 높이 → 위아래로 흐름
      const yb = Math.sin(tt * (1.3 + i * 0.25) + ph) * H * 0.36;          // 몸을 타고 오르내림
      const wob = 1 + 0.1 * Math.sin(a * 5 + t * 7 + i) + 0.05 * Math.sin(a * 17 - t * 23 + i * 3);   // 지직거리는 결(매끄럽게)
      pts.push([cx + Math.cos(a) * rx * wob, cy + yb + Math.sin(a) * rx * 0.32 * wob, Math.sin(a)]);
    }
    for (let k = 1; k <= N; k++) {                                         // 꼬리 → 머리로 갈수록 굵고 밝게, 몸 뒤쪽은 흐리게
      const q = k / N, [x0, y0] = pts[k - 1], [x1, y1, back] = pts[k], dim = back < 0 ? 0.35 : 1;
      ctx.globalAlpha = q * 0.55 * dim; ctx.strokeStyle = '#9a7bff'; ctx.lineWidth = 1 + q * 4.5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha = q * 0.95 * dim; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.6 + q * 1.6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    const h = pts[N]; heads.push(h);
    if (h[2] >= 0) {                                                       // 앞쪽에 있을 때 머리 빛
      ctx.globalAlpha = 0.8; const hg = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], 7);
      hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(180,156,255,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(h[0], h[1], 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 짧은 스파크: 줄기 머리에서 바깥으로 툭 튀고 0.12초 동안 같은 모양 유지
  if (Math.random() < 0.22) {
    const h = heads[(Math.random() * heads.length) | 0], a = Math.atan2(h[1] - cy, h[0] - cx) + rand(-0.6, 0.6), L = rand(8, 16), pts = [[0, 0]];
    for (let k = 1; k <= 3; k++) pts.push([Math.cos(a) * L * k / 3 + rand(-3, 3), Math.sin(a) * L * k / 3 + rand(-3, 3)]);
    OVER_SPARKS.push({ ox: h[0] - cx, oy: h[1] - cy, pts, t0: t, back: h[2] < 0 });
  }
  for (let i = OVER_SPARKS.length - 1; i >= 0; i--) {
    const sp = OVER_SPARKS[i], age = t - sp.t0;
    if (age > 0.12 || age < 0) { OVER_SPARKS.splice(i, 1); continue; }
    ctx.globalAlpha = (1 - age / 0.12) * (sp.back ? 0.35 : 0.9); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3;
    ctx.beginPath(); sp.pts.forEach(([x, y], k) => k ? ctx.lineTo(cx + sp.ox + x, cy + sp.oy + y) : ctx.moveTo(cx + sp.ox + x, cy + sp.oy + y)); ctx.stroke();
  }
  ctx.restore();
}

// 덩굴 묶임: 발목을 감는 초록 덩굴 + 잎
function drawRootVines(ctx, s, H, t) {
  const a = Math.min(1, t / 0.2);
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const ang = i / 5 * Math.PI * 2 + 0.4, bx = s.x + Math.cos(ang) * 16, by = s.y + Math.sin(ang) * 7;
    const h = H * (0.32 + 0.1 * Math.sin(i * 2.1));
    ctx.strokeStyle = i % 2 ? '#3a7a2a' : '#5aa83a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx - Math.cos(ang) * 14, by - h * 0.35, s.x + Math.cos(ang + 1.6) * 12, s.y - h * 0.65, s.x + Math.cos(ang + 2.4) * 6, s.y - h);
    ctx.stroke();
    ctx.fillStyle = '#8ee07a'; ctx.beginPath(); ctx.ellipse(s.x + Math.cos(ang + 1.6) * 12, s.y - h * 0.62, 4, 2, ang, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// 보스 기운: 발밑에서 맥동하는 빛 + 천천히 도는 룬 고리 두 겹 + 위로 피어오르는 빛 알갱이 (보스마다 색)
const BOSS_AURA = { snake_dancer: '#5fe0c8', snake_bound: '#b98aff', lizard_hero: '#ffe68a', goblin_shaman: '#7dff6a', hobgoblin: '#ff6a3a', hob_guard: '#ffd23f', goblin_king: '#ffd23f',
  lizard_assassin_boss: '#a070ff', lizard_hunter_boss: '#ff9f43', lizard_druid_boss: '#bff6e8' };
function drawBossAura(ctx, e) {
  const col = e.berserk ? '#7a2ad0' : BOSS_AURA[e.kind] || '#ff5a5a', s = ISO.toScreen(e.x, e.y), R = 0.85 * (e.data.size || 1.5) * CFG.TILE_W / Math.SQRT2, t = G.time;
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.5 + e.id), enr = e.hp / e.maxHp <= 0.5;
  ctx.save();
  // 바닥 빛
  const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, R * 1.3);
  g.addColorStop(0, col + 'aa'); g.addColorStop(0.55, col + '44'); g.addColorStop(1, col + '00');
  ctx.globalAlpha = 0.55 * pulse; ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(s.x, s.y, R * 1.3, R * 0.65, 0, 0, Math.PI * 2); ctx.fill();
  // 룬 고리 두 겹 (반대로 돎)
  ctx.globalAlpha = 0.75; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10;
  for (const [rr, sp, n] of [[1, 0.5, 12], [0.72, -0.8, 8]]) {
    ctx.lineWidth = rr === 1 ? 2 : 1.5;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, R * rr, R * rr * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < n; i++) {                                    // 룬 눈금
      const a = t * sp + i / n * Math.PI * 2, x = s.x + Math.cos(a) * R * rr, y = s.y + Math.sin(a) * R * rr * 0.5;
      ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - 4); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 2); ctx.closePath(); ctx.stroke();
    }
  }
  // 피어오르는 빛 알갱이 (2페이즈면 더 많이·빨리)
  ctx.shadowBlur = 8; ctx.fillStyle = col;
  const N = enr ? 14 : 9, H = SPRITE_H[e.kind] || 120;
  for (let i = 0; i < N; i++) {
    const ph = (t * (enr ? 0.55 : 0.4) + i / N + e.id * 0.13) % 1, a = i * 2.4 + e.id;
    const x = s.x + Math.cos(a) * R * (0.4 + 0.6 * ((i * 7) % 5) / 4) + Math.sin(t * 2 + i) * 4, y = s.y + Math.sin(a) * R * 0.4 - ph * H * 0.9;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
