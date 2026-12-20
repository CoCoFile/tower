// ============================================================
// render_unit.js — 유닛 그리기(drawUnit) · 킹 시체 · 물결·은신 눈 · 빙정 갑주 · 과부하 번개 · 덩굴 · 보스 기운
// ============================================================

Object.assign(Render, {
  // 고블린 킹 쓰러짐: death 시트를 dur 동안 재생 후 마지막 프레임 유지
  drawKingCorpse(o) {
    const a = SPRITE_ANIMS.goblin_king.death, im = SPRITES.goblin_king_death, still = SPRITES.goblin_king;
    if (!im || !still) return;
    const ctx = this.ctx, s = ISO.toScreen(o.x, o.y), H = SPRITE_H.goblin_king, sc = H / still.height;
    const f = Math.min(a.frames - 1, Math.floor((G.time - o.t0) / a.dur * a.frames));
    const sw = im.width / a.frames;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 16 * 2.2, 7 * 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, f * sw, 0, sw, im.height, s.x - sw * sc / 2, s.y - im.height * sc + (a.pad || 0) * sc, sw * sc, im.height * sc);   // pad: 바닥 아래로 떨어진 왕관·지팡이 자리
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
    if (u.vanished || (u.data && u.data.spore)) return;   // 눈알 포자는 eyepriest.js가 그림                                                                            // 난필: 사라진 동안                          // 은신: 눈빛만
    const isP = u.team === 'player', isM = u.team === 'minion';
    const info = isP ? CLASSES[u.cls] : u.data;
    const size = (isP ? 1 : info.size) * (u.drawScale || (u.drawH ? 1.4 : 1));

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 16 * size, 7 * size, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    if (u.invulnT > 0 && isP && !u.ildo && !u.kalb) ctx.globalAlpha = 0.55;
    if (u.stealthT > 0) ctx.globalAlpha = 0.3;
    const hasAtkAnim = SPRITE_ANIMS[u.kind] && SPRITE_ANIMS[u.kind].attack && SPRITES[u.kind + '_attack'];
    const lunge = u.swingT > 0 && !hasAtkAnim ? 4 * u.face : 0;
    const H = u.drawH || (SPRITE_H[u.kind] || 64) * (u.drawScale || 1);   // 사교 변신 (플레이어 키 1.4배) · 소환물 0.7배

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

    let img = (u.tgP2 && SPRITES[u.kind + '_idle2']) || stillImg, sx = 0, sw = 0, sh = 0, padPx = 0;   // 엉겨 붙은 짐승 2페이즈: 멈춤 자세 교체 (배율은 base 기준 그대로)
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
      if (ha.fn) f = ha.fn(t);                                               // 늑대인간 광전사: 구간마다 정한 장 (wolf.js wolfAnim)
      else if (ha.loop) f = Math.floor(t * (a.fps || 8)) % n;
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
    if (u.data && u.data.wolf) wolfMotion(u, mt, img, scale);
    if (u.data && u.data.bloodp) bloodpMotion(u, mt);
    if (u.data && u.data.cocoon) cocoonMotion(u, mt);
    if (u.data && u.data.statue) statueMotion(u, mt);
    if (u.data && u.data.tangled) tangledMotion(u, mt);
    if (u.data && u.data.cultlead) cultLeadMotion(u, mt);
    if (u.data && u.data.crawler) crawlerMotion(u, mt);   // 엉겨 붙은 짐승: 2컷 공격 사이 당김·밀기·떨림, 2페이즈 붉은 기운   // 먹힌 석상: 등 털기 떨림   // 살점 고치: 맥박 · 부화 직전 빠른 맥박·흔들림   // 피의 대사제: 이동 출렁·기울기 · 2페이즈 1.15배·붉은 빛 · 경직 휘청   // 늑대인간 광전사: 시트별 몸 위치·숨쉬기·웅크림·도약 높이·광폭화 윤곽
    if (img) {
      const w = sw * scale, h = sh * scale;
      ctx.translate(s.x + lunge + mt.dx * u.face + (SPRITE_SHIFT[u.kind] || 0) * H * u.face, s.y + bobY + mt.dy + (SPRITE_SINK[u.kind] || 0) * H);
      if (u.face < 0) ctx.scale(-1, 1);
      if (tilt) ctx.rotate(tilt);
      if (mt.rot) { ctx.translate(0, -h / 2); ctx.rotate(mt.rot); ctx.translate(0, h / 2); }
      if (mt.sx !== 1 || mt.sy !== 1) ctx.scale(mt.sx, mt.sy);
      if (u.data && u.data.twin && !u.anim && !u.moving) ctx.scale(1, twinBreath(u));
      if (u.data && u.data.tentacler && !u.anim && !u.moving) ctx.scale(1, tentBreath(u));
      if (u.data && u.data.eyepriest && !u.anim && !u.moving) ctx.scale(1, eyeBreath(u));   // 눈알 사제 대기: 숨쉬기   // 살점 사슬꾼 대기: 숨쉬기   // 쌍두 변이체 대기: 숨쉬기 (세로 1.5%)
      if (mt.glow) { ctx.shadowColor = mt.glow; ctx.shadowBlur = 16; }
      if (roll) { ctx.translate(0, -h / 2); ctx.rotate(roll); ctx.translate(0, h / 2); }
      if (u.hitFlash > 0) ctx.filter = 'brightness(3)';
      else if (u.stagT > 0) ctx.filter = 'brightness(2.2) saturate(0)';   // 강격·망치 경직: 잠깐 하얗게 굳음
      else if (u.axeSlowT > G.time) ctx.filter = 'brightness(0.72) saturate(0.7)';   // 도끼 둔화: 살짝 어두운 틴트
      else if (isP && u.strikeFlashT > G.time) ctx.filter = 'sepia(1) saturate(4) hue-rotate(-12deg) brightness(1.5)';   // 강격 치는 순간 주황 번쩍 (0.08초)
      else if (isP && u.overT > 0) { ctx.filter = 'brightness(1.9) saturate(0.3)'; ctx.shadowColor = '#d6c8ff'; ctx.shadowBlur = 18; }   // 과부하: 몸이 하얗게 빛남
      else if (isM && u.mtype === 'cult') {               // 사교 소환물: 원래 색 + 붉은 테두리 (광폭이면 더 붉게)
        ctx.filter = (u.frenzyUntil > G.time || (G.player && G.player.bellUntil > G.time)) ? 'drop-shadow(0 0 3px #ff2a3a) saturate(1.3)' : 'drop-shadow(0 0 2px #b01e2e)';
        if (bondSummonOver(u)) ctx.filter += ' drop-shadow(0 0 4px #b49cff)';
      }
      else if (isM) {                                     // 망자: 반투명 하늘색 얼음 + 흰 서리 테두리
        ctx.filter = 'grayscale(0.85) sepia(0.35) hue-rotate(165deg) saturate(2.4) brightness(1.4)';
        ctx.globalAlpha *= 0.6; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 9;   // 유체: 더 투명하게
        if (bondSummonOver(u)) { ctx.shadowColor = '#b49cff'; ctx.shadowBlur = 14; if (Math.random() < 0.15) spawnParticles(u.x + rand(-0.25, 0.25), u.y + rand(-0.25, 0.25), { n: 1, color: ['#ffffff', '#d6c8ff'], speed: 0.6, up: 2, grav: 0, life: 0.3, z: 0.6, size: 2 }); }   // 번개 망령관: 과부하 망자 보랏빛 테두리 + 스파크
      }
      else {
        const gold = (u.kind === 'royal_guard' || u.kind === 'hob_guard' || u.kind === 'royal_shaman') ? 'sepia(1) saturate(3) hue-rotate(-12deg) brightness(1.15) ' : '';   // 근위병: 금색 (빙결·한기 중에도 유지)
        if (u.frozenT > 0) ctx.filter = gold ? gold + 'brightness(1.35) saturate(0.7)' : 'grayscale(0.6) sepia(0.3) hue-rotate(170deg) saturate(2) brightness(1.5)';   // 빙결
        else if (u.chill > 0) ctx.filter = gold + `saturate(${(1 - 0.06 * u.chill).toFixed(2)}) brightness(${(1 + 0.045 * u.chill).toFixed(2)})`;   // 한기: 많이 쌓일수록 하얗게
        else if (gold) ctx.filter = gold.trim();
        if (u.berserk && u.data && u.data.hero && !u.frozenT) { ctx.filter = 'brightness(0.8) saturate(1.15)'; }   // 광폭화: 몸이 어둡게 + 보랏빛 윤곽
      }
      if (u.data && u.data.bloodp && u.bpP2 && ctx.filter === 'none') ctx.filter = bloodpFilter(u);
      if (u.data && u.data.crawler && ctx.filter === 'none') ctx.filter = crawlerFilter(u) || 'none';
      if (u.cultForm) ctx.filter = 'drop-shadow(0 0 2px #ff2a3a) drop-shadow(0 0 3px #b01e2e)';   // 사교 변신: 몸에 붉은 테두리
      if (u.mfIn && ctx.filter === 'none') ctx.filter = 'drop-shadow(0 0 1px #ffffff) drop-shadow(0 0 2px #f0f4ff)';   // 보름달 층: 달빛 기둥 안 늑대 몹 (하얀 테두리)   // 컷 바뀔 때 붉은 번쩍
      if (u.data && u.data.cultlead) ctx.globalAlpha *= cultLeadAlpha(u);   // 달그림자 이동: 점점 투명   // 피의 대사제 2페이즈: 붉은 틴트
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
    if (isM) isoEllipse(ctx, u.x, u.y, 0.42 * (info.size || 1) * (u.drawScale || 1), u.mtype === 'cult' ? 'rgba(176,30,46,0.18)' : 'rgba(143,220,255,0.18)', u.mtype === 'cult' ? 'rgba(255,90,100,0.7)' : 'rgba(191,232,255,0.8)', 2);   // 망자 발밑 냉기 · 사교 소환물 붉게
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
    if (!isP && u.team === 'enemy' && moonFloorFull()) {                                             // 보름달 층 만월: 붉게 빛나는 눈
      const ey = s.y - H * 0.78, fx = (u.face || 1) * H * 0.08;
      ctx.save(); ctx.fillStyle = '#ff2a2a'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 6; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(G.time * 8);
      ctx.fillRect(s.x + fx - 4, ey, 3, 2); ctx.fillRect(s.x + fx + 2, ey, 3, 2); ctx.restore();
    }
    if (!isP && u.dotT > 0) { ctx.fillStyle = '#8ee07a'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☠', s.x + 14, headY + 2); }
    if (!isP && u.burnStacks > 0) { ctx.fillStyle = '#ffb03d'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔥' + u.burnStacks, s.x - 16, headY + 2); }
    if (!isP && u.chill > 0) { ctx.fillStyle = '#bfe8ff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('❄' + u.chill, s.x + 18, headY + 2); }
    if (!isP && u.rootT > 0) {
      isoEllipse(ctx, u.x, u.y, 0.5, null, '#d9b26a', 3);   // 덫에 묶임
    }
    if (u.stunT > 0) {
      const big = u.gongUntil > G.time;                    // 뇌진탕 징: 별이 더 크고 오래 돎
      ctx.fillStyle = '#ffe14d'; ctx.font = (big ? 'bold 19px' : '14px') + ' sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(big ? '★ ★ ★' : '★ ★', s.x + Math.sin(G.time * (big ? 7 : 10)) * (big ? 7 : 4), headY - 10);
    }
    if (u.team === 'enemy' && u.crushT > G.time) drawCrushMark(ctx, s.x, headY - (u.stunT > 0 ? 30 : 12));   // 갑옷 파쇄기: 금 간 방패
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
      if (isP && u.ashHp > 0) { ctx.fillStyle = '#ff9a4a'; ctx.fillRect(s.x - bw / 2, headY - 3, bw * Math.min(1, u.ashHp / u.maxHp), 2); }   // 재의 갑주 보호막: HP 바 위 주황 줄
    }
  },

});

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
const BOSS_AURA = { wolf_berserker_boss: '#ff3a2a', dog_shaman: '#ffe9a8', dog_bound: '#ffd0a0', wolf_cult_leader_boss: '#d8d0ff', wolf_crawler_boss: '#ff3a3a', snake_dancer: '#5fe0c8', snake_bound: '#b98aff', lizard_hero: '#ffe68a', goblin_shaman: '#7dff6a', hobgoblin: '#ff6a3a', hob_guard: '#ffd23f', goblin_king: '#ffd23f',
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
