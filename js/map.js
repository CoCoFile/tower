// ============================================================
// map.js — 층 맵 생성: 층마다 다른 배치(초원 1~10층) + 장애물(나무·바위·덤불·그루터기)
//  장애물은 부딪힘(플레이어·적·아군이 통과 못 함). 시작점·계단·흙길·보스 공터는 항상 비워 둠
// ============================================================

// 층별 배치 종류
// 층별 흙길 모양: diag 대각선 / right·left 옆으로 크게 휨 / cross 사거리 / fork 갈림길(막다른 샛길) / ring 가운데를 도는 두 갈래 / boss 공터 경유
const PATH_SHAPE = { 1: 'diag', 2: 'right', 3: 'cross', 4: 'left', 5: 'boss', 6: 'fork', 7: 'ring', 8: 'cross', 9: 'right', 10: 'boss', 15: 'boss',
                     21: 'diag', 22: 'right', 23: 'ring', 24: 'left', 25: 'boss',
                     26: 'diag', 27: 'right', 28: 'ring', 29: 'left', 30: 'boss',
                     31: 'diag', 32: 'right', 33: 'ring', 34: 'left', 35: 'boss', 36: 'diag', 37: 'right', 38: 'ring', 39: 'left', 40: 'boss',
                     41: 'diag', 42: 'right', 43: 'ring', 44: 'left', 45: 'boss', 46: 'diag', 47: 'right', 48: 'ring', 49: 'left', 50: 'boss', 51: 'diag', 52: 'right', 53: 'ring', 54: 'left', 55: 'boss', 56: 'diag', 57: 'right', 58: 'ring', 59: 'left', 60: 'boss' };   // 21~29층 늪지
const GRASS_LAYOUT = { 1: 'meadow', 2: 'grove', 3: 'rocky', 4: 'stream', 5: 'boss',            // 초원
                       6: 'tunnel', 7: 'mushroom', 8: 'crystal', 9: 'river', 10: 'lair', 15: 'warcamp',   // 동굴
                       21: 'marsh', 22: 'reeds', 23: 'deadwood', 24: 'bog', 25: 'swamplair',
                       26: 'shadowmarsh', 27: 'mistreeds', 28: 'drowned', 29: 'deepmire', 30: 'hunterlair',
                       31: 'mossgarden', 32: 'fernbog', 33: 'rootwood', 34: 'glowmire', 35: 'grovelair',
                       36: 'oldtemple', 37: 'bonemarsh', 38: 'fogfen', 39: 'warpath', 40: 'herolair',
                       41: 'nave', 42: 'crypt', 43: 'altarhall', 44: 'sanctum', 45: 'wolflair', 46: 'nave', 47: 'crypt', 48: 'altarhall', 49: 'sanctum', 50: 'bloodlair', 51: 'nave', 52: 'crypt', 53: 'altarhall', 54: 'sanctum', 55: 'tanglelair', 56: 'nave', 57: 'crypt', 58: 'altarhall', 59: 'sanctum', 60: 'moonaltar' };   // 55: 엉겨 붙은 짐승 아레나   // 41~44 늑대 교단 신전   // 41~45 늑대 교단의 밤숲   // 36~39 사냥꾼, 40 용사 파티   // 31~35 드루이드   // 늪지 정원 (26~ 맵 전체가 늪, 암살자 등장)
const LAYOUT_NAME = { meadow: '풀밭', grove: '고블린 숲', rocky: '바위 언덕', stream: '시냇가', boss: '고블린 제단',
                      tunnel: '고블린 동굴 — 종유석 통로', mushroom: '버섯 동굴', crystal: '수정 동굴', river: '지하 물길', lair: '홉고블린 족장의 소굴', warcamp: '고블린 전쟁 진영', throne: '고블린 킹의 알현실',
                      marsh: '늪지 정원 — 물가', reeds: '갈대밭', deadwood: '죽은 나무 숲', bog: '깊은 수렁', swamplair: '가라앉은 사당 — 암살자의 늪',
                      shadowmarsh: '그림자 늪', mistreeds: '안개 갈대숲', drowned: '가라앉은 숲', deepmire: '검은 수렁', hunterlair: '사냥꾼의 사냥터',
                      mossgarden: '이끼 정원', fernbog: '고사리 늪', rootwood: '뿌리 숲', glowmire: '반딧불 수렁', grovelair: '달의 성소 — 대드루이드',
                      oldtemple: '낡은 신전 터', bonemarsh: '뼈의 늪', fogfen: '짙은 안개 습지', warpath: '용사의 길', herolair: '용사의 결투장',
                      nave: '교단 신전 — 기둥 회랑', crypt: '교단 신전 — 뼈의 납골당', altarhall: '교단 신전 — 번제의 제단', sanctum: '교단 신전 — 늑대신의 성소', pinewood: '밤의 침엽수림', pinerocks: '바위 비탈', pinegrove: '빽빽한 전나무숲', cultpath: '교단의 사냥길', wolflair: '사슬의 의식장 — 늑대인간 광전사', bloodlair: '피의 제단 — 피의 대사제', tanglelair: '짐승의 우리 — 엉겨 붙은 짐승', moonaltar: '달의 제단 — 교주' };
// 장애물 종류: r = 부딪힘 반경(칸)
const OBST = { tree: { r: 0.42 }, bush: { r: 0.32 }, rock: { r: 0.36 }, bigrock: { r: 0.55 }, stump: { r: 0.3 },
               stalagmite: { r: 0.34 }, crystal: { r: 0.34 }, mushroom: { r: 0.3 }, bones: { r: 0.28 },
               pillar: { r: 0.42 }, brazier: { r: 0.32 }, treasure: { r: 0.5 }, goldmound: { r: 0.9 },   // 그림은 크지만 부딪힘은 작게 (계단 가는 길에 끼던 문제)     // 알현실(20층)
               deadtree: { r: 0.4 }, reeds: { r: 0.3 }, mossrock: { r: 0.4 }, stake: { r: 0.16 },
               runestone: { r: 0.36 }, rockpillar: { r: 0.55 }, tent: { r: 0.75 }, wardrum: { r: 0.45 }, banner: { r: 0.22 }, lantern: { r: 0.3 }, ruinpillar: { r: 0.42 },   // 보스 전장
               tpillar: { r: 0.42 }, tbrazier: { r: 0.32 }, altar: { r: 0.55 }, wolfstatue: { r: 0.45 }, candles: { r: 0.2 },   // 41~44 교단 신전
               barricade: { r: 0.5 }, trophy: { r: 0.25 }, moonstone: { r: 0.42 } };      // 늪지(21~25층)

// 20층: 고블린 킹의 알현실 — 킹은 왼쪽 뒤 벽(x=0) 가운데 왕좌에서 오른쪽 아래(+x, 그림이 바라보는 쪽)를 봄.
//  플레이어는 맞은편(오른쪽 앞)에서 들어와 붉은 융단을 따라 왕좌로. 융단 양옆에 금장 기둥, 왕좌 양옆에 화로, 뒤 구석에 보물 더미
function genThroneMap(n) {
  const W = CFG.MAP_W, H = CFG.MAP_H, cy = H / 2;
  const throne = { x: 2.3, y: cy }, spawn = { x: W - 1.8, y: cy }, stairs = { x: 1.5, y: 1.5 };
  const path = []; for (let k = 0; k <= 40; k++) path.push({ x: spawn.x + (throne.x + 0.8 - spawn.x) * k / 40, y: cy });
  const pathDist = (x, y) => { let m = 99; for (const p of path) m = Math.min(m, Math.hypot(p.x - x, p.y - y)); return m; };
  const obstacles = [], O = (type, x, y, s) => obstacles.push({ obst: true, type, x, y, r: OBST[type].r, s: s || 1, v: (x * 7.3 + y * 3.1) % 1 });
  for (const x of [5.5, 9.5]) { O('pillar', x, cy - 3.6); O('pillar', x, cy + 3.6); }
  O('brazier', 3.6, cy - 2.4); O('brazier', 3.6, cy + 2.4);
  O('goldmound', 0.95, cy - 2.7, 1.3); O('goldmound', 0.95, cy + 2.7, 1.3);   // 왕좌 양옆 큰 금화산 (금화 폭탄을 더 자주 뿜음) + 바닥엔 킹을 중심으로 금화가 쫙 깔림 O('treasure', 1.0, H - 1.2, 1.5); O('treasure', W * 0.55, 0.9, 1.6);   // 보물 더미 4개 (금화 폭탄을 뿜음)
  // 횃불: 킹 뒤(왼쪽 벽 가운데)는 깃발 자리라 비움. y≈4.5 횃불은 화면에서 킹 머리 바로 위로 겹쳐 보여서 뺌
  const torches = [0.1, 0.62, 0.88].map(q => ({ x: -0.15, y: q * H })).concat([0.2, 0.45, 0.7, 0.92].map(q => ({ x: q * W, y: -0.15 })));
  return { layout: 'throne', shape: 'throne', theme: 'cave', torches, stairs, spawn, throne, name: LAYOUT_NAME.throne, path, pathDist, stream: null, streamDist: () => 99,
           flowerPatches: [], obstacles, clearing: null, dry: 0, seed: 1234 + n * 977 };
}

function genFloorMap(n) {
  if (n === 20) return genThroneMap(n);
  const W = CFG.MAP_W, H = CFG.MAP_H;
  let seed = 7919 + n * 104729;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const layout = GRASS_LAYOUT[n] || (n > 20 ? ['marsh', 'reeds', 'deadwood', 'bog', 'swamplair'][(n - 21) % 5] : n > 10 ? ['tunnel', 'mushroom', 'crystal', 'river', 'lair'][(n - 11) % 5] : 'meadow');   // 11층~: 동굴 배치 반복
  const boss = layout === 'boss' || layout === 'lair' || layout === 'warcamp' || layout === 'herolair' || layout === 'swamplair' || layout === 'hunterlair' || layout === 'grovelair' || layout === 'wolflair' || layout === 'bloodlair' || layout === 'tanglelair' || layout === 'moonaltar', theme = FLOOR_THEME(n);
  const spawn = { x: W - 2, y: H - 2 };
  const stairs = { x: 1.5, y: 1.5 };
  const clearing = boss ? { x: 5, y: 5, r: layout === 'swamplair' ? 1.8 : layout === 'warcamp' || layout === 'herolair' || layout === 'wolflair' || layout === 'bloodlair' ? 3.0 : layout === 'tanglelair' || layout === 'moonaltar' ? 3.4 : 2.6, lake: layout === 'swamplair' } : null;

  // 흙길: 층마다 모양이 다름 (PATH_SHAPE). 곡선(2차 베지어) + 살짝 구불구불
  const path = [];
  const road = (a, c, b, wob) => {
    const ph = rnd() * 6, amp = wob === undefined ? 0.35 + rnd() * 0.4 : wob;
    for (let k = 0; k <= 40; k++) {
      const q = k / 40, u = 1 - q;
      let x = u * u * a.x + 2 * u * q * c.x + q * q * b.x, y = u * u * a.y + 2 * u * q * c.y + q * q * b.y;
      const tx = 2 * u * (c.x - a.x) + 2 * q * (b.x - c.x), ty = 2 * u * (c.y - a.y) + 2 * q * (b.y - c.y), tl = Math.hypot(tx, ty) || 1;
      const off = Math.sin(q * Math.PI * 3 + ph) * amp * Math.sin(q * Math.PI);
      x += -ty / tl * off; y += tx / tl * off;
      path.push({ x: clamp(x, 0.6, W - 0.6), y: clamp(y, 0.6, H - 0.6) });
    }
  };
  const shape = PATH_SHAPE[n] || (n > 10 ? ['fork', 'ring', 'cross', 'right', 'boss'][(n - 11) % 5] : 'diag'), mid = { x: W / 2, y: H / 2 }, j = () => (rnd() - 0.5) * 2;
  const Rc = { x: W - 1.2, y: 1.2 }, Lc = { x: 1.2, y: H - 1.2 };          // 화면 오른쪽 / 왼쪽 모서리 쪽
  if (shape === 'diag') road(spawn, { x: mid.x + j() * 2, y: mid.y - j() * 2 }, stairs, 1.2);
  else if (shape === 'right') road(spawn, { x: Rc.x - 1 + j(), y: Rc.y + 1 + j() }, stairs);
  else if (shape === 'left') road(spawn, { x: Lc.x + 1 + j(), y: Lc.y - 1 + j() }, stairs);
  else if (shape === 'cross') { road(spawn, mid, stairs, 0.5); road({ x: 0.8, y: H - 2 - rnd() * 3 }, { x: mid.x + j(), y: mid.y + j() }, { x: W - 2 - rnd() * 3, y: 0.8 }, 0.5); }
  else if (shape === 'fork') { road(spawn, { x: mid.x + 2, y: mid.y + 1 }, mid, 0.4); road(mid, { x: mid.x - 2, y: 3 }, stairs, 0.4); road(mid, { x: W - 3, y: mid.y - 2 }, { x: W - 2.5, y: 2.5 }, 0.4); }
  else if (shape === 'ring') { road(spawn, { x: Rc.x - 2, y: Rc.y + 2 }, stairs, 0.3); road(spawn, { x: Lc.x + 2, y: Lc.y - 2 }, stairs, 0.3); }
  else if (shape === 'boss') { const cc = { x: 5, y: 5 }; road(spawn, { x: cc.x + 4 + j(), y: cc.y + 2 + j() }, cc, 0.5); road(cc, { x: 2.5, y: 4 }, stairs, 0.3); }
  const pathDist = (x, y) => { let m = 99; for (const p of path) m = Math.min(m, Math.hypot(p.x - x, p.y - y)); return m; };

  // 시냇물: 길과 엇갈리게 맵을 가로지름 (장식, 길과 만나는 곳엔 다리)
  let stream = null;
  if (layout === 'stream' || layout === 'river') {
    stream = [];
    const C = 12 + rnd() * 5, ph = rnd() * 6;                    // x + y ≈ C 인 대각선 (흙길과 엇갈림)
    for (let k = 0; k <= 60; k++) {
      const q = k / 60, x = q * W, y = C - x + Math.sin(q * Math.PI * 3 + ph) * 0.9;
      if (y >= 0.2 && y <= H - 0.2) stream.push({ x, y });
    }
  }
  // 늪 물웅덩이: 걸어 들어갈 수 있지만 느려짐 (리자드맨은 그대로). 시작점·계단·길(나무 다리)·보스 공터는 피함
  const pools = [];
  if (theme === 'swamp') {
    // 21→25층 갈수록 늪이 커짐: 물 비율 약 12 → 22 → 34 → 48%, 25층부터는 맵 전체가 늪(뭍은 진흙 섬뿐)
    const k = clamp(n - 20, 1, 5), slow = [0, 0.7, 0.7, 0.75, 0.8, 0.85][k];
    if (k >= 5) {
      const islands = [{ x: spawn.x + 0.3, y: spawn.y + 0.3, r: 1.9 }, { x: stairs.x - 0.2, y: stairs.y - 0.2, r: 1.7 }];
      if (layout === 'herolair') islands.push({ x: clearing.x, y: clearing.y, r: clearing.r + 0.6 });   // 용사의 결투장: 가운데 마른 돌 무대
      let t = 0;
      while (islands.length < 8 && t++ < 300) {
        const x = 1 + rnd() * (W - 2), y = 1 + rnd() * (H - 2), r = 0.6 + rnd() * 0.7;
        if (clearing && Math.hypot(x - clearing.x, y - clearing.y) < clearing.r + 1.2 + r) continue;   // 보스 자리는 물
        if (islands.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + 1.2)) continue;
        islands.push({ x, y, r });
      }
      pools.push({ x: W / 2, y: H / 2, rx: W, ry: H, a: 0, seed: rnd() * 100, full: true, slow, islands });
    } else {
      const target = [0, 0.12, 0.22, 0.34, 0.48][k], merge = k >= 3;
      const cover = () => { let c = 0, tot = 0; for (let x = 0.25; x < W; x += 0.5) for (let y = 0.25; y < H; y += 0.5) { tot++; if (inAny(x, y)) c++; } return c / tot; };
      const inAny = (x, y) => pools.some(p => { const c = Math.cos(-p.a), s = Math.sin(-p.a), dx = x - p.x, dy = y - p.y, u = dx * c - dy * s, v = dx * s + dy * c; return (u * u) / (p.rx * p.rx) + (v * v) / (p.ry * p.ry) < 1; });
      let tries = 0;
      while (cover() < target && tries++ < 300) {
        const x = 1.2 + rnd() * (W - 2.4), y = 1.2 + rnd() * (H - 2.4);
        const rx = 0.8 + k * 0.25 + rnd() * (0.6 + k * 0.35), ry = rx * (0.6 + rnd() * 0.45), R = Math.max(rx, ry);
        if (Math.hypot(x - spawn.x, y - spawn.y) < 2.4 + R || Math.hypot(x - stairs.x, y - stairs.y) < 2.1 + R) continue;
        if (clearing && Math.hypot(x - clearing.x, y - clearing.y) < clearing.r + R * 0.6) continue;
        if (pools.some(p => Math.hypot(p.x - x, p.y - y) < (merge ? Math.max(p.rx, p.ry) * 0.6 : Math.max(p.rx, p.ry) + R + 0.4))) continue;   // 24층쯤엔 서로 이어져 큰 늪이 됨
        pools.push({ x, y, rx, ry, a: rnd() * Math.PI, seed: rnd() * 100, slow });
      }
    }
  }
  // 그 자리의 물웅덩이 (없으면 null). 큰 늪 안 진흙 섬은 물 아님
  const poolAt = (x, y) => pools.find(p => { const c = Math.cos(-p.a), s = Math.sin(-p.a), dx = x - p.x, dy = y - p.y, u = dx * c - dy * s, v = dx * s + dy * c;
    return (u * u) / (p.rx * p.rx) + (v * v) / (p.ry * p.ry) < 1 && !(p.islands && p.islands.some(i => Math.hypot(x - i.x, y - i.y) < i.r)); }) || null;
  const streamDist = (x, y) => { if (!stream) return 99; let m = 99; for (const p of stream) m = Math.min(m, Math.hypot(p.x - x, p.y - y)); return m; };

  // 꽃밭 무리 (장식)
  const flowerPatches = [];
  const nfp = layout === 'flowers' ? 7 : layout === 'meadow' ? 3 : 1;
  for (let k = 0; k < nfp; k++) flowerPatches.push({ x: 1 + rnd() * (W - 2), y: 1 + rnd() * (H - 2), r: 0.8 + rnd() * 1.2 });

  // 장애물 배치
  const obstacles = [];
  const free = (x, y, r) => {
    if (x < 0.7 || y < 0.7 || x > W - 0.7 || y > H - 0.7) return false;
    if (Math.hypot(x - spawn.x, y - spawn.y) < 2.4 || Math.hypot(x - stairs.x, y - stairs.y) < 2.0) return false;
    if (pathDist(x, y) < 1.25 + r) return false;
    if (clearing && Math.hypot(x - clearing.x, y - clearing.y) < clearing.r + 0.4 + r) return false;
    if (streamDist(x, y) < 0.7 + r) return false;
    if (poolAt(x, y) && !(swampEdgeOk && poolType === 'reeds')) return false;
    for (const o of obstacles) if (Math.hypot(o.x - x, o.y - y) < o.r + r + 0.55) return false;
    return true;
  };
  let swampEdgeOk = false, poolType = null;
  const place = (type, x, y) => {
    const r = OBST[type].r; poolType = type; swampEdgeOk = true;
    if (!free(x, y, r)) return false;
    obstacles.push({ obst: true, type, x, y, r, s: 0.85 + rnd() * 0.35, v: rnd() });
    return true;
  };
  const scatter = (type, count) => { let tries = 0, k = 0; while (k < count && tries++ < 400) if (place(type, 0.8 + rnd() * (W - 1.6), 0.8 + rnd() * (H - 1.6))) k++; };
  // 보스 전장 장치: 길·공터 검사 없이 놓음 (시작점·계단·다른 장애물만 피함)
  const force = (type, x, y, s) => { const r = OBST[type].r; if (x < 0.7 || y < 0.7 || x > W - 0.7 || y > H - 0.7) return; if (Math.hypot(x - spawn.x, y - spawn.y) < 2.2 || Math.hypot(x - stairs.x, y - stairs.y) < 1.8) return;
    if (obstacles.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.3)) return; obstacles.push({ obst: true, type, x, y, r, s: s || 1, v: rnd() }); };
  const ringOf = (type, n, rad, a0, s) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * Math.PI * 2; force(type, clearing.x + Math.cos(a) * rad, clearing.y + Math.sin(a) * rad, s); } };
  const cluster = (type, count, cx, cy, spread) => { let tries = 0, k = 0; while (k < count && tries++ < 300) if (place(type, cx + (rnd() - 0.5) * spread, cy + (rnd() - 0.5) * spread)) k++; };

  if (layout === 'meadow') { scatter('tree', 3); scatter('bush', 3); scatter('rock', 1); }
  else if (layout === 'grove') {
    for (let g = 0; g < 2; g++) { const cx = 2.5 + rnd() * (W - 5), cy = 2.5 + rnd() * (H - 5); cluster('tree', 4, cx, cy, 4); cluster('bush', 2, cx, cy, 4.5); }
    scatter('tree', 2); scatter('stump', 1);
  } else if (layout === 'rocky') { scatter('bigrock', 3); scatter('rock', 4); scatter('tree', 2); scatter('stump', 2); }
  else if (layout === 'stream') {
    for (let k = 0; k < 4; k++) { const p = stream[4 + Math.floor(rnd() * 32)]; cluster('rock', 1, p.x, p.y, 2.2); }
    scatter('tree', 4); scatter('bush', 2);
  } else if (layout === 'flowers') { scatter('tree', 3); scatter('bush', 2); scatter('stump', 1); }
  else if (layout === 'tunnel') {                                         // 동굴: 종유석 무리
    for (let g = 0; g < 3; g++) { const cx = 2.5 + rnd() * (W - 5), cy = 2.5 + rnd() * (H - 5); cluster('stalagmite', 3, cx, cy, 3.5); }
    scatter('rock', 3); scatter('bones', 1);
  } else if (layout === 'mushroom') { scatter('mushroom', 7); scatter('stalagmite', 3); scatter('rock', 2); }
  else if (layout === 'crystal') { for (let g = 0; g < 3; g++) { const cx = 2.5 + rnd() * (W - 5), cy = 2.5 + rnd() * (H - 5); cluster('crystal', 3, cx, cy, 3); } scatter('stalagmite', 3); }
  else if (layout === 'river') { for (let k = 0; k < 4; k++) { const p = stream[4 + Math.floor(rnd() * Math.max(1, stream.length - 8))]; cluster('rock', 1, p.x, p.y, 2.2); } scatter('stalagmite', 4); scatter('mushroom', 2); }
  else if (layout === 'lair') {                                            // 족장의 소굴: 돌기둥 4개(돌진을 막음) + 해골·종유석 둘레
    ringOf('rockpillar', 4, 3.1, 0, 1);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + rnd() * 0.3; place(rnd() < 0.6 ? 'stalagmite' : 'bones', clearing.x + Math.cos(a) * 4.6, clearing.y + Math.sin(a) * 4.6); }
    scatter('mushroom', 2);
  }
  else if (layout === 'marsh') { scatter('deadtree', 2); scatter('reeds', 4); scatter('mossrock', 2); scatter('stump', 1); }
  else if (layout === 'reeds') {                                            // 갈대밭: 갈대 무리
    for (let g = 0; g < 4; g++) { const cx = 2 + rnd() * (W - 4), cy = 2 + rnd() * (H - 4); cluster('reeds', 4, cx, cy, 3.2); }
    scatter('deadtree', 1); scatter('mossrock', 1);
  } else if (layout === 'deadwood') { scatter('deadtree', 6); scatter('stump', 3); scatter('reeds', 2); scatter('bones', 1); }
  else if (layout === 'bog') { scatter('reeds', 5); scatter('mossrock', 3); scatter('deadtree', 2); }
  else if (layout === 'shadowmarsh') { scatter('deadtree', 4); scatter('reeds', 6); scatter('mossrock', 2); scatter('bones', 1); }
  else if (layout === 'mistreeds') { for (let g = 0; g < 5; g++) { const cx = 2 + rnd() * (W - 4), cy = 2 + rnd() * (H - 4); cluster('reeds', 4, cx, cy, 3.2); } scatter('deadtree', 2); }
  else if (layout === 'drowned') { scatter('deadtree', 8); scatter('stump', 3); scatter('reeds', 3); }
  else if (layout === 'deepmire') { scatter('reeds', 8); scatter('mossrock', 3); scatter('deadtree', 3); scatter('bones', 2); }
  else if (layout === 'mossgarden') { scatter('mossrock', 4); scatter('mushroom', 3); scatter('deadtree', 2); scatter('reeds', 4); }
  else if (layout === 'fernbog') { for (let g = 0; g < 4; g++) { const cx = 2 + rnd() * (W - 4), cy = 2 + rnd() * (H - 4); cluster('reeds', 3, cx, cy, 3); } scatter('mushroom', 3); scatter('stump', 2); }
  else if (layout === 'rootwood') { scatter('deadtree', 7); scatter('stump', 4); scatter('mushroom', 2); }
  else if (layout === 'glowmire') { scatter('mushroom', 7); scatter('reeds', 6); scatter('mossrock', 2); }
  else if (layout === 'warcamp') {                                         // 고블린 전쟁 진영: 천막·북·깃발 + 말뚝 울타리
    for (const [x, y] of [[9.6, 2.0], [2.0, 9.6], [11.6, 6.2], [6.2, 11.6]]) force('tent', x, y, 1);
    ringOf('wardrum', 2, 3.6, 0.0, 1); ringOf('banner', 4, 3.7, Math.PI / 4 + 0.5, 1);
    for (let k = 0; k < 7; k++) { force('stake', 0.8 + k * 0.4 + 7.6, 0.75); force('stake', 0.75, 0.8 + k * 0.4 + 7.6); }
    scatter('bones', 2); scatter('stalagmite', 2);
  }
  else if (layout === 'grovelair') {                                       // 달의 성소: 달의 돌 5개(안전지대) + 빛나는 버섯·이끼 바위
    ringOf('moonstone', 5, 3.6, 0.52, 1);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + rnd() * 0.3; place(rnd() < 0.6 ? 'mushroom' : 'mossrock', clearing.x + Math.cos(a) * 4.8, clearing.y + Math.sin(a) * 4.8); }
    scatter('deadtree', 3); scatter('reeds', 4);
  }
  else if (layout === 'oldtemple') { scatter('ruinpillar', 5); scatter('lantern', 3); scatter('reeds', 5); scatter('mossrock', 2); }
  else if (layout === 'bonemarsh') { scatter('bones', 5); scatter('deadtree', 4); scatter('reeds', 5); scatter('trophy', 2); }
  else if (layout === 'fogfen') { for (let g = 0; g < 4; g++) { const cx = 2 + rnd() * (W - 4), cy = 2 + rnd() * (H - 4); cluster('reeds', 4, cx, cy, 3.2); } scatter('deadtree', 3); scatter('lantern', 2); }
  else if (layout === 'warpath') { scatter('ruinpillar', 3); scatter('banner', 4); scatter('barricade', 2); scatter('reeds', 4); }
  else if (layout === 'herolair') {                                         // 용사의 결투장: 돌 무대 둘레 부서진 기둥 + 등롱, 바깥은 늪
    ringOf('ruinpillar', 6, 4.0, 0.26, 1.1); ringOf('lantern', 4, 3.4, 0.78, 1);
    scatter('reeds', 6); scatter('deadtree', 2);
  }
  else if (layout === 'hunterlair') { ringOf('barricade', 6, 3.3, 0.26, 1); force('trophy', 9.2, 1.6); force('trophy', 1.6, 9.2); scatter('deadtree', 4); scatter('reeds', 6); scatter('mossrock', 2); scatter('bones', 2); }   // 사냥꾼의 늪: 마른 공터 + 죽은 나무
  else if (layout === 'swamplair') {                                       // 암살자의 늪: 맵 전체가 물, 섬마다 죽은 나무
    ringOf('lantern', 6, 2.9, 0.26, 1); ringOf('ruinpillar', 3, 4.6, 1.2, 1);   // 가라앉은 사당: 돌 등롱 + 부서진 기둥
    scatter('deadtree', 4); scatter('reeds', 9); scatter('mossrock', 2); scatter('stump', 2);   // 죽은 나무·바위는 섬에만, 갈대는 물속에도
  }
  else if (layout === 'nave') {                                            // 기둥 회랑: 길 양옆으로 기둥이 줄지어 섬
    for (let k = 1; k <= 7; k++) { const p = path[Math.round(k / 8 * (path.length - 1))], q = path[Math.min(path.length - 1, Math.round(k / 8 * (path.length - 1)) + 1)], d = norm(q.x - p.x, q.y - p.y);
      for (const sd of [-1, 1]) place(k % 3 === 2 ? 'tbrazier' : 'tpillar', p.x - d.y * 2.1 * sd, p.y + d.x * 2.1 * sd); }
    scatter('candles', 4); scatter('bones', 2);
  }
  else if (layout === 'crypt') { scatter('bones', 6); scatter('candles', 5); scatter('tpillar', 3); scatter('wolfstatue', 2); scatter('tbrazier', 2); }
  else if (layout === 'altarhall') { scatter('altar', 2); scatter('tbrazier', 3); scatter('tpillar', 4); scatter('candles', 5); scatter('bones', 2); }
  else if (layout === 'sanctum') { scatter('wolfstatue', 4); scatter('tbrazier', 4); scatter('tpillar', 3); scatter('candles', 4); scatter('bones', 2); }
  else if (layout === 'pinewood') { scatter('tree', 7); scatter('rock', 2); scatter('stump', 2); }   // 41~45 밤숲 (임시: 초원 나무·바위)
  else if (layout === 'pinerocks') { scatter('bigrock', 3); scatter('rock', 3); scatter('tree', 4); }
  else if (layout === 'pinegrove') { for (let g = 0; g < 3; g++) { const cx = 2.5 + rnd() * (W - 5), cy = 2.5 + rnd() * (H - 5); cluster('tree', 4, cx, cy, 3.6); } scatter('stump', 2); }
  else if (layout === 'cultpath') { scatter('tree', 5); scatter('bones', 3); scatter('banner', 2); scatter('stake', 3); }
  else if (layout === 'moonaltar') {                                      // 달의 제단: 넓은 원형 아레나, 가장자리 화로. 제단 기둥 4개는 MoonAltar.setup이 놓음 (계단 근처라 force가 거름)
    for (const [x, y] of [[W - 0.7, 0.7], [0.7, H - 0.7], [W - 0.7, H - 0.7], [W / 2, 0.6], [0.6, H / 2]]) place('tbrazier', x, y);
    scatter('candles', 3); scatter('bones', 2);
  }
  else if (layout === 'tanglelair') {                                     // 짐승의 우리: 돌진이 벽까지 가도록 안쪽은 비움. 장식은 맵 가장자리에만
    for (const [x, y] of [[0.7, 0.7], [W - 0.7, 0.7], [0.7, H - 0.7], [W - 0.7, H - 0.7]]) place('tbrazier', x, y);
    for (let k = 0; k < 6; k++) { const t = 0.2 + k * 0.12; place(k % 2 ? 'bones' : 'candles', t * W, k < 3 ? 0.55 : H - 0.55); }
  }
  else if (layout === 'wolflair' || layout === 'bloodlair') {   // 50층 피의 제단도 같은 배치 (넓은 공터 + 바깥 기둥)                                        // 신전 안 사슬의 의식장: 핏빛 화로 둘레 + 뼈 + 바깥 기둥·늑대 석상 (돌진을 막는 기둥은 안쪽에 없음)
    ringOf('tbrazier', 6, 4.3, 0.15, 1); ringOf('bones', 4, 3.6, 0.7, 1);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + rnd() * 0.3; place(k % 3 === 1 ? 'wolfstatue' : 'tpillar', clearing.x + Math.cos(a) * 5.2, clearing.y + Math.sin(a) * 5.2); }
    scatter('candles', 3);
  }
  else if (layout === 'boss') {                                            // 고블린 제단: 룬석 6개 + 바깥 나무
    ringOf('runestone', 6, 3.4, 0.26, 1);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + rnd() * 0.3; place(rnd() < 0.7 ? 'tree' : 'bigrock', clearing.x + Math.cos(a) * 4.9, clearing.y + Math.sin(a) * 4.9); }
    scatter('bush', 2);
  }

  const dry = 0;
  // 동굴 횃불 위치 (뒤쪽 벽을 따라)
  const torches = theme === 'cave' ? [0.2, 0.45, 0.7, 0.92].flatMap(q => [{ x: q * W, y: -0.15 }, { x: -0.15, y: q * H }])
    : theme === 'temple' ? [0.18, 0.5, 0.82].flatMap(q => [{ x: q * W, y: -0.15, red: true }, { x: -0.15, y: q * H, red: true }]) : [];   // 신전: 벽 횃불은 핏빛 불꽃
  return { layout, arena: ARENA_OF[layout] || null, shape, theme, torches, stairs, name: LAYOUT_NAME[layout], path, pathDist, stream, streamDist, flowerPatches, obstacles, clearing, dry, pools, poolAt, seed: 1234 + n * 977 };
}

// 장애물 밀어내기: 원 바깥으로 (미끄러지듯 돌아감)
function resolveObstacles(u, ur) {
  if (!G.map) return;
  ur = ur || 0.28;
  for (const o of G.map.obstacles) {
    const dx = u.x - o.x, dy = u.y - o.y, d = Math.hypot(dx, dy), m = o.r + ur;
    if (d < m) {
      if (d < 0.001) { u.x += m; continue; }
      u.x = o.x + dx / d * m; u.y = o.y + dy / d * m;
    }
  }
}
