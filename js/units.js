// ============================================================
// units.js — 플레이어/적 생성, 레벨업
// ============================================================

let UID = 1;

function makeUnit(base, extra) {
  return Object.assign({
    id: UID++, x: 0, y: 0,
    hp: base.hp, maxHp: base.hp, atk: base.atk, def: base.def,
    spd: base.spd, atkSpd: base.atkSpd, range: base.range, crit: base.crit || 0,
    atkCd: 0, stunT: 0, invulnT: 0, hitFlash: 0, face: 1, swingT: 0,
    blocking: false, dead: false,
  }, extra);
}

function createPlayer(cls, build) {
  const c = CLASSES[cls], b = build || {};
  return makeUnit(c, {
    team: 'player', kind: cls, cls, lv: 1, exp: 0,
    skills: [{ id: b.q || c.skill, lv: 1, cd: 0 }, { id: b.e || c.skill2, lv: 1, cd: 0 }],
    loadout: c.loadout ? { dodge: b.dodge || c.loadout.dodge, support: b.support || c.loadout.support } : null,
    accs: [], pendingPicks: 0, skillDmg: 0, cdRed: 0, lifesteal: 0, regen: 0,
    combo: 0, comboT: 0, buffT: 0, markT: 0, supportCd: 0,
    dodgeCd: 0, dodgeT: 0, dodgeDir: null,
    castT: 0, castTarget: null, pendingSkill: null,
    moveTarget: null, target: null, retargetT: 0,
    mp: c.mp || 0, maxMp: c.mp || 0,
  });
}

// 층 보정: 층마다 ×(1+FLOOR_SCALE) 복리
function floorScale(floor) { const L = CFG.FLOOR_SCALE_LATE, f = L ? Math.min(floor, L.from) : floor; return Math.pow(1 + CFG.FLOOR_SCALE, Math.max(0, f - 1)) * (L ? Math.pow(1 + L.rate, Math.max(0, floor - L.from)) : 1); }
function earlyEase(floor) {
  const EE = CFG.EASE_END; if (EE && floor >= EE.from) return { hp: EE.hp, atk: EE.atk };   // 41층부터 (소환·생성되는 적도 createEnemy(그 층)이라 같이 적용)
  const K = CFG.EARLY_EASE; if (!K || !K.length) return { hp: 1, atk: 1 };
  if (floor <= K[0][0]) return { hp: K[0][1], atk: K[0][2] };
  for (let i = 1; i < K.length; i++) if (floor <= K[i][0]) {
    const [f0, h0, a0] = K[i - 1], [f1, h1, a1] = K[i], k = (floor - f0) / (f1 - f0);
    return { hp: h0 + (h1 - h0) * k, atk: a0 + (a1 - a0) * k };
  }
  const Z = K[K.length - 1]; return { hp: Z[1], atk: Z[2] };
}
function createEnemy(type, floor) {
  Codex.meet(type);
  const e = ENEMIES[type];
  const s = floorScale(floor), LB = CFG.LATE_BOSS, lb = e.boss && LB && floor >= LB.from, lbAtk = lb && !(LB.atkTo && floor > LB.atkTo);
  return makeUnit(
    { hp: Math.round(e.hp * s * CFG.ENEMY_HP_MUL * earlyEase(floor).hp * (lb ? LB.hp : 1)), atk: e.atk * s * CFG.ENEMY_ATK_MUL * earlyEase(floor).atk * (lbAtk ? LB.atk : 1), def: e.def * s * earlyEase(floor).hp, spd: e.spd, atkSpd: e.atkSpd, range: e.range, crit: e.crit || 0 },
    {
      team: 'enemy', kind: type, type, data: e,
      windupT: 0, windupMax: e.windup,
      exp: Math.round(e.exp * (CFG.EXP_MUL || 1) * (1 + CFG.FLOOR_EXP_SCALE * (floor - 1))),
      atkCd: rand(0.3, 1.2),           // 첫 공격 타이밍 분산
      healT: e.healCd || 0, summoned: [],
    });
}

function expToNext(lv) { return Math.floor(CFG.EXP_BASE * Math.pow(lv, 1.5)); }

function gainExp(p, n) {
  if (p.expUp) n = Math.round(n * (1 + p.expUp));     // 경험치 강화
  p.exp += n;
  addText(p, '+' + n + ' EXP', '#e8d27a', false, -14);
  while (p.exp >= expToNext(p.lv)) {
    p.exp -= expToNext(p.lv);
    levelUp(p);
  }
}

function levelUp(p) {
  const g = CLASSES[p.cls].growth;
  p.lv++;
  p.maxHp += g.hp;
  p.atk += g.atk;
  p.def += g.def;
  if (p.maxMp) { p.maxMp += g.mp || 0; p.mp = Math.min(p.maxMp, p.mp + p.maxMp * CFG.LEVELUP_HEAL); }
  p.hp = Math.min(p.maxHp, p.hp + g.hp + p.maxHp * CFG.LEVELUP_HEAL);
  addText(p, 'LEVEL UP!', '#ffe14d', true, -30);
  if (Story.on('acc')) p.pendingPicks = (p.pendingPicks || 0) + 1;   // 장신구는 샤먼을 쓰러뜨린 다음 판부터
  SFX.play('levelup');     // 장신구 선택 (안전할 때 화면 열림)
  addEffect({ type: 'ring', x: p.x, y: p.y, max: 0.7, color: '#ffe14d', r: 1.4 });
}

function snapshotPlayer(p) {
  return { lv: p.lv, exp: p.exp, maxHp: p.maxHp, atk: p.atk, def: p.def, maxMp: p.maxMp,
    crit: p.crit, atkSpd: p.atkSpd, spd: p.spd, skillDmg: p.skillDmg, cdRed: p.cdRed, lifesteal: p.lifesteal, regen: p.regen,
    accs: p.accs.slice(), phoenixUsed: p.phoenixUsed || 0,
    skills: p.skills.map(s => ({ id: s.id, lv: s.lv, cd: 0 })),
    loadout: p.loadout ? Object.assign({}, p.loadout) : null };
}
