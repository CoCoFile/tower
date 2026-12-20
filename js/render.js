// ============================================================
// render.js — 쿼터뷰 그리기 핵심: 한 프레임 순서(frame)·바닥 위 물건·투사체·이펙트·글자·도형 도우미
//  맵 바닥·장애물 = render_map.js, 유닛·상태 그림 = render_unit.js (둘 다 Object.assign(Render, …)로 붙임)
// ============================================================

const Render = {
  ctx: null, floorCache: null,

  init(canvas) {
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width; this.H = canvas.height;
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
    if (TH0 === 'temple') { this.buildTempleFloor(c); done(); return; }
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
    ctx.fillStyle = TH_ === 'grass' ? '#142016' : TH_ === 'cave' ? '#0a0908' : TH_ === 'swamp' ? '#0e1612' : TH_ === 'temple' ? '#09070a' : '#121212';   // 늪: 짙은 녹색   // 초원: 짙은 숲 / 동굴: 거의 검정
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
    if (TH_ === 'cave' || TH_ === 'temple') this.drawDarkness();   // 신전도 어둡게 (화로·촛불·횃불 둘레만 밝음)
    if (TH_ === 'swamp') this.drawSwampMist();
    if (G.floor > 40 && !G.rescue && TH_ === 'grass') this.drawNight();   // 41~45층 밤숲
    drawArenaTop(ctx);                                            // 고블린 돌격대·영혼 사슬·관통 화살
    drawEclipse(ctx);                                             // 용사 2페이즈: 일식 (화면 어둡게 + 검은 태양)
    drawHeroTop(ctx);                                             // 40층 용사: 검 궤적·빛기둥·검은 폭발·섬광
    drawCultLeadTop(ctx);
    drawCrawlerTop(ctx);
    drawWolfTop(ctx);
    drawBloodpTop(ctx);
    drawCocoonTop(ctx);
    drawSplitjawTop(ctx);
    drawStatueTop(ctx);
    drawTangledTop(ctx);                                          // 엉겨 붙은 짐승: 돌진 잔상·등 몸통 맥동·살점 가닥·늑대 실                                           // 먹힌 석상: 박힘 중 등 살점 맥동·약점 섬광·먼지 고리                                         // 갈라진 늑대: 돌진 잔상·이빨 자국                                           // 살점 고치: 안쪽 빛·부화 경고·남은 시간 바                                           // 피의 대사제: 낫 궤적·가시·흡수 촉수·낙인·피의 비
    drawCultTop(ctx);
    drawTwinTop(ctx);
    drawEyeTop(ctx);                                              // 눈알 사제: 떠다니는 눈알·빛 줄기·버프 오라·포자·붉은 시야
    drawTentTop(ctx);                                             // 살점 사슬꾼: 긴 촉수·묶임 고리·끌림 잔상                                             // 쌍두 변이체: 베기 궤적·이빨 자국·포효 음파
    drawArmsTop(ctx);
    HeroSpirit.drawPop(ctx);
    MoonAltar.drawTop(ctx);
    drawVampTop(ctx);                                             // 혈기 해방 피의 창 · 몸의 붉은 기운
    drawMoonFloorTop(ctx);                                        // 41~59층 보름달: 달빛 기둥·만월 테두리·화면 위 달 게이지
    drawStrikeTop(ctx);                                           // 강격: 가득 참 맥박·섬광·맥박 빛 줄기 (strike.js)                                             // 무구: 떠도는 무기·잔상·섬광 (arms.js)                                             // 괴생명체 촉수 (묶기·찌르기)                                             // 늑대인간 광전사: 사슬·포효 비네트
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
      glow.addColorStop(0, t.red ? 'rgba(220,50,50,0.42)' : 'rgba(255,170,70,0.45)'); glow.addColorStop(1, t.red ? 'rgba(160,20,30,0)' : 'rgba(255,120,40,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y - 8, 60, 0, Math.PI * 2); ctx.fill();   // 빛 범위는 고정
      ctx.fillStyle = '#4a2e1a'; ctx.fillRect(s.x - 2, s.y - 4, 4, 16);
      ctx.fillStyle = t.red ? '#c8242a' : '#ff7a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, 5 * fl, 9 * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = t.red ? '#ff9a7a' : '#ffe08a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 8, 2.5, 5 * fl, 0, 0, Math.PI * 2); ctx.fill();
    }
  },
  // 동굴 어둠: 플레이어 주변·횃불 주변만 밝음
  // 41~45층 밤숲: 푸른 밤 어둠, 플레이어 둘레만 밝게. 그라데이션은 한 번만 그려 두고 위치만 옮겨 찍음 (모바일 가볍게)
  drawNight() {
    const p = G.player; if (!p) return;
    const W = this.W, H = this.H;
    if (!this.nightCv || this.nightCv.width !== W * 2) {
      const c = this.nightCv = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
      const g = c.getContext('2d'), gr = g.createRadialGradient(W, H, 60, W, H, 420);
      gr.addColorStop(0, 'rgba(6,10,30,0.18)'); gr.addColorStop(1, 'rgba(6,10,30,0.62)');
      g.fillStyle = gr; g.fillRect(0, 0, W * 2, H * 2);
    }
    const s = ISO.toScreen(p.x, p.y), a = G.map && G.map.clearing ? 0.75 : 1;   // 보스 공터는 조금 덜 어둡게 (예고가 보이게)
    this.ctx.save(); this.ctx.globalAlpha = a; this.ctx.drawImage(this.nightCv, s.x - W, s.y - 30 - H); this.ctx.restore();
  },
  drawDarkness() {
    const ctx = this.ctx, p = G.player; if (!p) return;
    if (!this.darkCv) { this.darkCv = document.createElement('canvas'); this.darkCv.width = this.W; this.darkCv.height = this.H; }
    const d = this.darkCv.getContext('2d');
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this.W, this.H);
    const throneRoom = G.map && G.map.layout === 'throne';
    const temple = G.map && G.map.theme === 'temple';
    d.fillStyle = temple ? (G.map.clearing ? 'rgba(10,3,6,0.45)' : 'rgba(10,3,6,0.5)') : throneRoom || (G.map && G.map.arena) ? 'rgba(8,4,10,0.5)' : 'rgba(5,4,10,0.62)';   // 보스 전장은 덜 어둡게 (장판이 보이게), 신전 일반 층은 동굴보다 조금 옅게
    d.fillRect(0, 0, this.W, this.H);   // 2026-12-19: 이 줄이 위 주석 뒤에 붙어 있어서 동굴·신전 어둠이 안 그려지고 있었음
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
    if (temple) for (const o of G.map.obstacles) {                     // 신전: 화로·촛불·제단 둘레만 밝음
      const q = ISO.toScreen(o.x, o.y);
      if (o.type === 'tbrazier') hole(q.x, q.y - 35, 190, 0.85); else if (o.type === 'candles') hole(q.x, q.y - 10, 85, 0.6); else if (o.type === 'altar') hole(q.x, q.y - 20, 110, 0.6);
    }
    for (const f of G.firePatches) { const q = ISO.toScreen(f.x, f.y); hole(q.x, q.y, 90 * f.r, 0.7); }   // 용암도 빛남
    for (const f of G.wolfLava || []) { const q = ISO.toScreen(f.x, f.y); hole(q.x, q.y, 70 * f.r, 0.75); }   // 광전사 용암 균열도 빛남
    for (const e of G.enemies) if (!e.dead && e.data.boss) { const q = ISO.toScreen(e.x, e.y); hole(q.x, q.y - 40, 160, 0.5); }   // 보스는 어둠 속에서도 보이게
    for (const m of p.minions || []) if (!m.dead) { const q = ISO.toScreen(m.x, m.y); hole(q.x, q.y - 20, 70, 0.5); }   // 망자는 은은히 빛남
    for (const e of G.effects) if (e.type === 'fireblast' || e.type === 'sunsword' || e.type === 'frostwave' || e.type === 'iceburst' || e.type === 'voltburst' || e.type === 'skybolt') { const q = ISO.toScreen(e.x, e.y); hole(q.x, q.y - 20, 160, 0.9); }
    if (G.stairs) { const q = ISO.toScreen(G.stairs.x, G.stairs.y); hole(q.x, q.y - 20, 110, 0.8); }
    if (G.mf && G.mf.floor === G.floor) for (const pl of G.mf.pillars) { const q = ISO.toScreen(pl.x, pl.y); hole(q.x, q.y - 40, 175, 0.7 * G.mf.fade); }   // 보름달 층: 달빛 기둥
    if (G.rescue) { const R = G.rescue, q = ISO.toScreen(R.c.x, R.c.y), a = 0.85 * (1 - R.fade * 0.5); hole(q.x, q.y - 20, 330, a); hole(q.x, q.y - 40, 160, 0.9); }   // 봉인된 방: 마법진이 밝힘
    if (G.map.arena) {                                                   // 보스 전장: 공터·장치·장판이 보이게
      const cl = G.map.clearing; if (cl) { const q = ISO.toScreen(cl.x, cl.y); hole(q.x, q.y, 300, 0.75); }
      for (const o of G.map.obstacles) if (o.type === 'wardrum' || o.type === 'banner' || o.type === 'rockpillar') { const q = ISO.toScreen(o.x, o.y); hole(q.x, q.y - 30, 120, 0.6); }
      for (const h of G.hazards || []) if (h.shape === 'ring') { const q = ISO.toScreen(h.x, h.y); hole(q.x, q.y, Math.min(900, 40 + ringR(h) * 80), 0.5); }
      for (const h of G.hazards || []) if (h.shape === 'lanes' || h.shape === 'beam' || h.shape === 'sweep' || h.shape === 'flood' || h.shape === 'ccage' || h.shape === 'hcage') { hole(this.W / 2, this.H / 2, 900, 0.45); break; }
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
    MoonAltar.drawGround(ctx);
    drawMoonFloorGround(ctx);
    drawCultGround(ctx);                                          // 사교 형태 기술 예고 (웅덩이·사슬 원·낙인)
    drawCrawlerGround(ctx);
    drawWolfGround(ctx);
    drawBloodpGround(ctx);
    drawSplitjawGround(ctx);
    drawStatueGround(ctx);
    drawTangledGround(ctx);                                       // 엉겨 붙은 짐승: 부채꼴·원·돌진 경고 선                                        // 먹힌 석상: 내려찍기 경고·등 털기 원·땅 갈라짐                                      // 갈라진 늑대: 덮치기 경고 선                                        // 피의 대사제: 휘두르기 부채꼴·웅덩이·원 예고
    drawCultGround(ctx);
    drawTwinGround(ctx);
    drawEyeGround(ctx);                                           // 눈알 사제: 포자 점선·의식 문양
    drawTentGround(ctx);                                          // 살점 사슬꾼: 끌어당기기 직선·휘두르기 부채꼴 경고                                          // 쌍두 변이체: 연타(주황빛 붉은)·물기(진한 붉은) 경고
    drawArmsGround(ctx);
    drawStrikeGround(ctx);                                        // 강격: 게이지 반원·충격 고리·진동·금·쐐기                                          // 무구: 방패 방어 원                                          // 41~44층 번제 원·괴생명체 예고                                          // 45층 늑대인간 광전사: 예고·용암 균열
    for (const e of G.enemies) {
      if (e.dead || e.windupT <= 0 || e.data.wolf || e.data.horror || e.data.twin || e.data.tentacler || e.data.eyepriest || e.data.spore || e.data.bloodp || e.data.splitjaw || e.data.statue || e.data.tangled || e.data.cultlead || e.data.crawler) continue;   // 늑대인간 광전사 예고는 wolf.js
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
    ctx.fillText(G.floor === 40 && Rescue.avail() ? '봉인된 방 ▲' : G.floor >= FLOORS.length ? '탈출' : G.floor === 40 ? '신전으로 ▲' : G.floor === 44 ? '의식장으로 ▲' : G.floor === 49 ? '피의 제단으로 ▲' : G.floor === 54 || G.floor === 59 ? '짐승의 우리로 ▲' : G.floor === 5 ? '동굴로 ▲' : G.floor === 20 ? '늪으로 ▲' : G.floor === 25 || G.floor === 30 || G.floor === 35 ? '더 깊은 늪으로 ▲' : FLOOR_THEME(G.floor) === 'cave' ? '더 깊이 ▲' : '다음 층 ▲', sc.x, sc.y - 56);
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
    if (drawDancerFx(ctx, e, k, s) || drawWolfFx(ctx, e, k, s)) { ctx.restore(); return; }   // 뱀 무희 꽃 이펙트 (돌풍·꽃·꽃잎 베기)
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
      const sw = im.width / a.frames, scale = (SPRITE_H[e.kind] || 64) / (still ? still.height : im.height) * (e.sc || 1);   // sc: 피의 대사제 2페이즈 1.15배
      const kp = e.play ? Math.min(1, e.t / e.play) : k;   // play: 그 시간 동안 재생하고 끝 장면 유지 (쌍두 변이체 사망)
      if (e.play) ctx.globalAlpha = clamp((e.max - e.t) / (e.fade || 0.3), 0, 1);
      if (e.filter) ctx.filter = e.filter;
      const f0 = e.from || 0, f = Math.min(a.frames - 1, f0 + Math.floor(kp * (a.frames - f0)));   // from: 그 장부터 재생 (괴생명체 자폭 뒷부분)
      ctx.translate(s.x + (SPRITE_SHIFT[e.kind] || 0) * (SPRITE_H[e.kind] || 64) * (e.face < 0 ? -1 : 1), s.y + (SPRITE_SINK[e.kind] || 0) * (SPRITE_H[e.kind] || 64)); if (e.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(im, f * sw, 0, sw, im.height, -sw * scale / 2, -im.height * scale + (e.pad ? (a.pad || 0) * scale : 0), sw * scale, im.height * scale);
      ctx.filter = 'none'; ctx.restore(); return;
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
    const sc = t.strike && t.t < 0.1 ? 1.3 - 0.3 * (t.t / 0.1) : 1;   // 강격 숫자: 처음 0.1초 1.3배 → 원래 크기 ("쾅")
    ctx.font = `${t.strike ? '900' : 'bold'} ${Math.round((t.size || (t.big ? 20 : 14)) * sc)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = t.strike ? 5 : 3; ctx.strokeStyle = t.strike ? '#000' : 'rgba(0,0,0,0.8)'; ctx.lineJoin = 'round';   // 강격: 검은 외곽선 두껍게
    const y = s.y - 70 + t.dy - k * (t.strike ? 16 : 30) - (t.pop ? Math.sin(Math.min(1, k * 5) * Math.PI) * 16 : 0);   // 강격은 천천히 떠오름 · pop: 살짝 튀어 오름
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
