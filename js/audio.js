// ============================================================
// audio.js — 효과음·배경음 (Web Audio로 즉석 합성, 음원 파일 없음)
//  SFX.play('hit' | 'crit' | 'hurt' | 'block' | 'parry' | 'swing' | 'skill' | 'roll' | 'kill' | 'bossDie'
//           | 'boom' | 'quake' | 'rock' | 'arrow' | 'magic' | 'levelup' | 'pick' | 'loot' | 'stairs' | 'dead' | 'victory' | 'click')
//  BGM.play('title' | 'grass' | 'cave' | 'boss' | 'swamp' | 'hero' | 'rage' | 'eclipse' | 'temple' | 'wolfboss') / BGM.stop()
//  켜기/끄기: localStorage tower.bgm / tower.sfx ('0' = 끔)
// ============================================================

const AUDIO = {
  ctx: null, master: null, sfxBus: null, bgmBus: null, noiseBuf: null,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = 0.9;
      // 살짝 눌러 주는 컴프레서 → 소리가 겹쳐도 찢어지지 않음
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = SFX.on ? 1 : 0; this.sfxBus.connect(this.master);
      this.bgmBus = c.createGain(); this.bgmBus.gain.value = BGM.on ? BGM.vol : 0; this.bgmBus.connect(this.master);
      const n = c.sampleRate, buf = this.noiseBuf = c.createBuffer(1, n, n), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  // 첫 사용자 동작에서 오디오 켜기 (브라우저 자동재생 정책)
  unlockOnce() {
    const go = () => { this.init(); if (BGM.want && !BGM.cur && BGM.on) BGM.play(BGM.want, true); };
    ['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, go, { capture: true }));
  },
};

// ---------------- 소리 재료 ----------------
function _tone(bus, t, { type = 'sine', f = 440, f2, dur = 0.1, vol = 0.1, att = 0.003, curve = 'exp', detune = 0 }) {
  const c = AUDIO.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  if (f2) { if (curve === 'lin') o.frequency.linearRampToValueAtTime(f2, t + dur); else o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function _noise(bus, t, { dur = 0.1, vol = 0.1, type = 'bandpass', f = 1500, f2, q = 1, att = 0.002 }) {
  const c = AUDIO.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = AUDIO.noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

// ---------------- 효과음 ----------------
const SFX = {
  on: localStorage.getItem('tower.sfx') !== '0',
  last: {},
  // 같은 소리가 한꺼번에 여러 번 나면(광역기·연쇄) 시끄러우니 최소 간격
  GAP: { hit: 0.045, crit: 0.06, hurt: 0.08, block: 0.06, kill: 0.05, arrow: 0.05, magic: 0.06, rock: 0.07, boom: 0.06, swing: 0.05, fire: 0.08, ice: 0.07, zap: 0.06, shatter: 0.08, freeze: 0.1 },
  setOn(v) { this.on = v; localStorage.setItem('tower.sfx', v ? '1' : '0'); if (AUDIO.sfxBus) AUDIO.sfxBus.gain.value = v ? 1 : 0; },
  play(name, k = 1) {
    if (!this.on) return;
    const c = AUDIO.init(); if (!c) return;
    const now = c.currentTime, gap = this.GAP[name] || 0.03;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    const fn = this.defs[name]; if (!fn) return;
    try { fn(AUDIO.sfxBus, now + 0.005, k); } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
  },
  defs: {
    // 베기 휘두름: 짧은 바람 소리
    swing: (b, t) => { _noise(b, t, { dur: 0.12, vol: 0.10, f: 2600, f2: 900, q: 1.2 }); },
    // 적중: 퍽 (저음 쿵 + 짧은 타격 노이즈)
    heartbeat: (b, t, k) => {                           // 심장 박동: 두 번 쿵쿵 (늑대신의 심장 · 혈기 가득)
      _tone(b, t, { type: 'sine', f: 70, f2: 40, dur: 0.12, vol: 0.22 * k, att: 0.005 });
      _tone(b, t + 0.18, { type: 'sine', f: 62, f2: 36, dur: 0.14, vol: 0.17 * k, att: 0.005 });
    },
    bell: (b, t, k) => {                                // 깨진 방울 (땅을 기는 늑대)
      _tone(b, t, { type: 'triangle', f: 1760, f2: 1640, dur: 0.35, vol: 0.09 * k });
      _tone(b, t, { type: 'square', f: 2350, f2: 2200, dur: 0.18, vol: 0.03 * k });
      _noise(b, t, { dur: 0.05, vol: 0.06 * k, f: 5000, q: 3 });
    },
    paper: (b, t, k) => {                               // 종이 펄럭 (부적)
      _noise(b, t, { dur: 0.12, vol: 0.12 * k, f: 2600, q: 0.8 });
      _noise(b, t + 0.07, { dur: 0.08, vol: 0.08 * k, f: 3400, q: 0.8 });
    },
    scrape: (b, t, k) => {                              // 쇠 긁힘 (신칼)
      _noise(b, t, { dur: 0.22, vol: 0.12 * k, f: 3800, f2: 1800, q: 6 });
      _tone(b, t, { type: 'sawtooth', f: 900, f2: 600, dur: 0.18, vol: 0.03 * k });
    },
    whine: (b, t, k) => {                               // 낮게 우는 개 소리 (무당의 저항)
      _tone(b, t, { type: 'triangle', f: 520, f2: 380, dur: 0.6, vol: 0.07 * k, att: 0.1 });
      _tone(b, t + 0.4, { type: 'triangle', f: 440, f2: 300, dur: 0.7, vol: 0.05 * k, att: 0.1 });
    },
    inhale: (b, t, k) => {                              // 숨 들이쉼: 엉겨 붙은 짐승 돌진 예고
      _noise(b, t, { dur: 0.7, vol: 0.14 * k, f: 500, f2: 1600, q: 1.2, att: 0.4 });
    },
    stomp: (b, t, k) => {                               // 쿵: 먹힌 석상 발소리·내려찍기
      _tone(b, t, { type: 'sine', f: 75, f2: 35, dur: 0.22, vol: 0.4 * k });
      _noise(b, t, { dur: 0.12, vol: 0.12 * k, f: 300, q: 1 });
    },
    ting: (b, t, k) => {                                // 팅: 먹힌 석상 앞(돌)에 맞음
      _tone(b, t, { type: 'triangle', f: 1900, f2: 1500, dur: 0.12, vol: 0.12 * k });
      _tone(b, t, { type: 'sine', f: 3100, dur: 0.06, vol: 0.06 * k });
    },
    chomp: (b, t, k) => {                               // 콱: 갈라진 늑대 물기
      _tone(b, t, { type: 'square', f: 180, f2: 70, dur: 0.08, vol: 0.18 * k });
      _noise(b, t, { dur: 0.05, vol: 0.28 * k, f: 2400, q: 1.5 });
      _noise(b, t + 0.05, { dur: 0.04, vol: 0.18 * k, f: 3200, q: 2 });
    },
    howl: (b, t, k) => {                                // 늑대 울음: 길게 올라갔다 내려옴 (보름달 층 만월)
      _tone(b, t, { type: 'sine', f: 330, f2: 620, dur: 0.7, vol: 0.09 * k, att: 0.15 });
      _tone(b, t + 0.6, { type: 'sine', f: 620, f2: 400, dur: 1.4, vol: 0.08 * k, att: 0.05 });
      _tone(b, t + 0.05, { type: 'triangle', f: 340, f2: 600, dur: 0.7, vol: 0.03 * k, att: 0.2 });
      _tone(b, t + 0.65, { type: 'triangle', f: 610, f2: 380, dur: 1.4, vol: 0.025 * k, att: 0.05 });
    },
    growl: (b, t, k) => {                               // 낮은 으르렁
      _tone(b, t, { type: 'sawtooth', f: 70, f2: 55, dur: 0.7, vol: 0.06 * k, att: 0.08, curve: 'lin' });
      _noise(b, t, { dur: 0.7, vol: 0.08 * k, f: 220, q: 4, att: 0.08 });
    },
    squish: (b, t, k) => {                              // 철퍽: 살점 고치 맞음·깨짐
      _tone(b, t, { type: 'sine', f: 120, f2: 50, dur: 0.14, vol: 0.28 * k });
      _noise(b, t, { dur: 0.1, vol: 0.2 * k, f: 700, q: 2.5 });
      _noise(b, t + 0.03, { dur: 0.06, vol: 0.1 * k, f: 1400, q: 3 });
    },
    hit: (b, t, k) => {
      _tone(b, t, { type: 'sine', f: 170, f2: 60, dur: 0.12, vol: 0.32 * k });
      _noise(b, t, { dur: 0.07, vol: 0.22 * k, f: 1800, q: 0.9 });
      _noise(b, t, { dur: 0.03, vol: 0.12 * k, type: 'highpass', f: 4000 });
    },
    // 치명타: 더 세게 + 쨍한 금속음
    crit: (b, t) => {
      _tone(b, t, { type: 'sine', f: 200, f2: 50, dur: 0.18, vol: 0.42 });
      _noise(b, t, { dur: 0.1, vol: 0.3, f: 2200, q: 0.8 });
      _tone(b, t, { type: 'square', f: 1560, f2: 1200, dur: 0.12, vol: 0.05 });
      _tone(b, t + 0.01, { type: 'triangle', f: 2480, dur: 0.16, vol: 0.06 });
    },
    // 플레이어 피격: 둔탁 + 낮은 신음 같은 톤
    hurt: (b, t) => {
      _tone(b, t, { type: 'sine', f: 130, f2: 45, dur: 0.16, vol: 0.38 });
      _noise(b, t, { dur: 0.1, vol: 0.18, type: 'lowpass', f: 900 });
      _tone(b, t, { type: 'sawtooth', f: 220, f2: 140, dur: 0.12, vol: 0.05 });
    },
    // 막기: 방패에 탁 (금속 둔탁)
    block: (b, t) => {
      _tone(b, t, { type: 'triangle', f: 520, f2: 380, dur: 0.12, vol: 0.14 });
      _tone(b, t, { type: 'square', f: 860, dur: 0.05, vol: 0.04 });
      _noise(b, t, { dur: 0.05, vol: 0.15, f: 3000, q: 2 });
    },
    // 완벽 막기: 챙! 하고 맑게 울림
    parry: (b, t) => {
      _noise(b, t, { dur: 0.05, vol: 0.2, type: 'highpass', f: 3000 });
      [1320, 1980, 2640].forEach((f, i) => _tone(b, t, { type: 'triangle', f, dur: 0.45 - i * 0.1, vol: 0.09 - i * 0.02 }));
      _tone(b, t, { type: 'sine', f: 200, f2: 80, dur: 0.15, vol: 0.25 });
    },
    // 스킬 시전: 기합 섞인 휘익
    skill: (b, t) => {
      _noise(b, t, { dur: 0.22, vol: 0.14, f: 700, f2: 3200, q: 1.5 });
      _tone(b, t, { type: 'sawtooth', f: 180, f2: 420, dur: 0.18, vol: 0.05 });
    },
    // 구르기: 흙바닥 쓸리는 소리
    roll: (b, t) => { _noise(b, t, { dur: 0.22, vol: 0.13, type: 'lowpass', f: 1400, f2: 500, att: 0.03 }); _tone(b, t + 0.15, { type: 'sine', f: 110, f2: 70, dur: 0.08, vol: 0.12 }); },
    // 적 쓰러짐
    kill: (b, t) => { _tone(b, t, { type: 'square', f: 300, f2: 90, dur: 0.18, vol: 0.06 }); _noise(b, t, { dur: 0.16, vol: 0.1, type: 'lowpass', f: 1200, f2: 300 }); },
    bossDie: (b, t) => {
      _tone(b, t, { type: 'sawtooth', f: 160, f2: 30, dur: 1.2, vol: 0.18 });
      _noise(b, t, { dur: 1.0, vol: 0.28, type: 'lowpass', f: 1800, f2: 120 });
      [0, 0.12, 0.26].forEach(d => _tone(b, t + d, { type: 'sine', f: 120, f2: 40, dur: 0.3, vol: 0.35 }));
    },
    // 폭발(점화·화산): 쾅 + 지글
    boom: (b, t, k) => {
      _tone(b, t, { type: 'sine', f: 120, f2: 35, dur: 0.45, vol: 0.5 * k });
      _noise(b, t, { dur: 0.5, vol: 0.32 * k, type: 'lowpass', f: 2600, f2: 200, att: 0.004 });
      _noise(b, t + 0.05, { dur: 0.35, vol: 0.08 * k, type: 'highpass', f: 5000 });
    },
    fire: (b, t) => { _noise(b, t, { dur: 0.18, vol: 0.07, f: 2400, f2: 1200, q: 0.7 }); },
    // 냉기 적중: 짧고 맑은 쨍
    ice: (b, t, k) => { _tone(b, t, { type: 'triangle', f: 2200, f2: 1500, dur: 0.12, vol: 0.05 * k }); _noise(b, t, { dur: 0.08, vol: 0.06 * k, type: 'highpass', f: 4500 }); },
    // 뇌기: 지직 (짧은 전기 소리)
    zap: (b, t, k) => { _tone(b, t, { type: 'square', f: 1400, f2: 300, dur: 0.09, vol: 0.05 * k }); _noise(b, t, { dur: 0.1, vol: 0.09 * k, type: 'highpass', f: 3000 }); },
    // 빙결: 얼어붙는 소리
    freeze: (b, t) => { _noise(b, t, { dur: 0.35, vol: 0.09, f: 6000, f2: 2500, q: 2, att: 0.05 }); _tone(b, t, { type: 'sine', f: 1800, f2: 2600, dur: 0.3, vol: 0.04, curve: 'lin' }); },
    // 깨짐: 유리 깨지는 소리
    shatter: (b, t, k) => {
      _noise(b, t, { dur: 0.3, vol: 0.22 * k, type: 'highpass', f: 3500, att: 0.002 });
      [0, 0.03, 0.07, 0.11].forEach((d, i) => _tone(b, t + d, { type: 'triangle', f: 2600 + i * 700, f2: 1800 + i * 500, dur: 0.12, vol: 0.05 * k }));
      _tone(b, t, { type: 'sine', f: 160, f2: 60, dur: 0.2, vol: 0.15 * k });
    },
    // 망자 일어남: 낮게 울리는 바람
    raise: (b, t) => { _noise(b, t, { dur: 0.6, vol: 0.08, f: 500, f2: 1400, q: 2, att: 0.15 }); _tone(b, t, { type: 'sine', f: 220, f2: 330, dur: 0.5, vol: 0.05, att: 0.1, curve: 'lin' }); },
    // 혹한의 뿔피리: 낮은 뿔 소리 + 눈보라
    horn: (b, t) => {
      _tone(b, t, { type: 'sawtooth', f: 110, f2: 104, dur: 1.1, vol: 0.12, att: 0.08, curve: 'lin' });
      _tone(b, t, { type: 'sawtooth', f: 165, f2: 156, dur: 1.1, vol: 0.07, att: 0.08, curve: 'lin' });
      _noise(b, t + 0.2, { dur: 1.2, vol: 0.12, f: 3000, f2: 900, q: 0.8, att: 0.2 });
    },
    // 지진(홉고블린 기 모아 내려찍기): 깊은 굉음
    quake: (b, t) => {
      _tone(b, t, { type: 'sine', f: 70, f2: 28, dur: 1.1, vol: 0.6 });
      _tone(b, t, { type: 'sawtooth', f: 55, f2: 30, dur: 0.9, vol: 0.12 });
      _noise(b, t, { dur: 1.2, vol: 0.35, type: 'lowpass', f: 700, f2: 90, att: 0.01 });
    },
    charge: (b, t) => { _tone(b, t, { type: 'sawtooth', f: 90, f2: 260, dur: 1.2, vol: 0.06, curve: 'lin', att: 0.2 }); _noise(b, t, { dur: 1.2, vol: 0.05, f: 300, f2: 1600, q: 3, att: 0.3 }); },
    // 낙석 착지
    rock: (b, t) => { _tone(b, t, { type: 'sine', f: 100, f2: 40, dur: 0.18, vol: 0.28 }); _noise(b, t, { dur: 0.12, vol: 0.18, type: 'lowpass', f: 1600 }); },
    // 적 화살 발사
    arrow: (b, t) => { _noise(b, t, { dur: 0.14, vol: 0.08, f: 3500, f2: 1500, q: 3 }); _tone(b, t, { type: 'triangle', f: 330, f2: 180, dur: 0.06, vol: 0.05 }); },
    // 샤먼 마법탄
    magic: (b, t) => { _tone(b, t, { type: 'sine', f: 500, f2: 900, dur: 0.18, vol: 0.06 }); _tone(b, t, { type: 'triangle', f: 760, f2: 1300, dur: 0.15, vol: 0.04, detune: 12 }); },
    // 괴성 (용사 광폭화): 낮게 끓다가 치솟는 포효 + 거친 떨림 + 깊은 울림
    roar: (b, t) => {
      _tone(b, t, { type: 'sawtooth', f: 70, f2: 150, dur: 0.55, vol: 0.14, att: 0.2, curve: 'lin' });
      _tone(b, t + 0.45, { type: 'sawtooth', f: 150, f2: 55, dur: 1.4, vol: 0.17, att: 0.04 });
      _tone(b, t + 0.45, { type: 'sawtooth', f: 222, f2: 80, dur: 1.2, vol: 0.06, att: 0.04, detune: 18 });
      _tone(b, t, { type: 'square', f: 46, f2: 36, dur: 1.9, vol: 0.09, att: 0.3 });
      for (let i = 0; i < 16; i++) _noise(b, t + 0.3 + i * 0.085, { dur: 0.1, vol: 0.1, f: 420 + (i % 4) * 90, q: 1.6 });
      _noise(b, t + 0.45, { dur: 1.5, vol: 0.2, f: 1500, f2: 260, q: 0.9, att: 0.06 });
      _tone(b, t + 0.45, { type: 'sine', f: 62, f2: 24, dur: 1.7, vol: 0.5 });
    },
    warcry: (b, t) => { _tone(b, t, { type: 'sawtooth', f: 150, f2: 110, dur: 0.9, vol: 0.12, att: 0.08 }); _tone(b, t, { type: 'square', f: 75, f2: 60, dur: 0.9, vol: 0.07, att: 0.08 }); _noise(b, t, { dur: 0.9, vol: 0.08, f: 600, q: 2, att: 0.08 }); },
    levelup: (b, t) => { [523, 659, 784, 1047].forEach((f, i) => _tone(b, t + i * 0.07, { type: 'square', f, dur: 0.22, vol: 0.06 })); _tone(b, t + 0.28, { type: 'triangle', f: 1568, dur: 0.4, vol: 0.06 }); },
    pick: (b, t) => { _tone(b, t, { type: 'triangle', f: 880, dur: 0.08, vol: 0.08 }); _tone(b, t + 0.06, { type: 'triangle', f: 1320, dur: 0.14, vol: 0.08 }); },
    loot: (b, t) => { [784, 988, 1175, 1568, 1976].forEach((f, i) => _tone(b, t + i * 0.06, { type: 'triangle', f, dur: 0.35, vol: 0.07 })); _noise(b, t, { dur: 0.5, vol: 0.04, type: 'highpass', f: 6000 }); },
    stairs: (b, t) => { [392, 523, 659].forEach((f, i) => _tone(b, t + i * 0.09, { type: 'triangle', f, dur: 0.2, vol: 0.07 })); },
    clear: (b, t) => { [523, 659, 784].forEach((f, i) => _tone(b, t + i * 0.1, { type: 'square', f, dur: 0.25, vol: 0.05 })); _tone(b, t + 0.3, { type: 'square', f: 1047, dur: 0.5, vol: 0.05 }); },
    dead: (b, t) => { [392, 349, 311, 262].forEach((f, i) => _tone(b, t + i * 0.22, { type: 'triangle', f, dur: 0.4, vol: 0.09 })); },
    victory: (b, t) => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => _tone(b, t + i * 0.12, { type: 'square', f, dur: i === 5 ? 0.8 : 0.18, vol: 0.06 })); },
    click: (b, t) => { _tone(b, t, { type: 'triangle', f: 660, dur: 0.05, vol: 0.05 }); },
  },
};

// ---------------- 배경음 (짧은 루프를 박자에 맞춰 예약 재생) ----------------
// 곡: 음표 문자열 8분음표 단위 ('.' = 쉼, '-' = 앞 음 늘이기). 화음은 마디마다 하나
const NOTE = (() => { const m = {}, names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let o = 1; o <= 7; o++) names.forEach((n, i) => { m[n + o] = 440 * Math.pow(2, ((o + 1) * 12 + i - 69) / 12); });
  for (let o = 1; o <= 7; o++) [['Db', 'C#'], ['Eb', 'D#'], ['Gb', 'F#'], ['Ab', 'G#'], ['Bb', 'A#']].forEach(([fl, sh]) => { m[fl + o] = m[sh + o]; });   // 플랫 이름도
  return m; })();
const SONGS = {
  // 초원: 밝은 C장조, 경쾌
  grass: { bpm: 112, lead: 'square', leadVol: 0.045, bassType: 'triangle', drums: 'light', pad: 0.018,
    chords: ['C3 E3 G3', 'A2 C3 E3', 'F2 A2 C3', 'G2 B2 D3', 'C3 E3 G3', 'A2 C3 E3', 'F2 A2 C3', 'G2 B2 D3'],
    mel: 'E5 . G5 E5 C5 . D5 E5 | A4 . C5 E5 D5 . C5 A4 | F4 . A4 C5 F5 . E5 C5 | D5 . G4 B4 D5 - . . | G5 . E5 G5 C6 . B5 G5 | A5 . E5 C5 E5 . A5 . | F5 . C5 A4 C5 . F5 E5 | D5 . B4 G4 B4 D5 G5 .' },
  // 동굴: 어두운 A단조, 느리고 울림
  cave: { bpm: 76, lead: 'triangle', leadVol: 0.06, bassType: 'sine', drums: 'drip', pad: 0.022, echo: 0.32,
    chords: ['A2 C3 E3', 'F2 A2 C3', 'D2 F2 A2', 'E2 G#2 B2', 'A2 C3 E3', 'F2 A2 C3', 'D2 F2 A2', 'E2 G#2 B2'],
    mel: 'A4 - - . C5 - B4 . | A4 - - . E4 - - . | D4 - F4 . A4 - G4 . | E4 - - - G#4 - - . | E5 - - . D5 - C5 . | C5 - - . A4 - - . | F4 - A4 . D5 - C5 . | B4 - - - G#4 - E4 .' },
  // 보스: 빠른 D단조, 드럼
  boss: { bpm: 148, lead: 'square', leadVol: 0.04, bassType: 'sawtooth', drums: 'full', pad: 0.012, bassPulse: true,
    chords: ['D2 F2 A2', 'Bb2 D3 F3', 'C3 E3 G3', 'A2 C#3 E3', 'D2 F2 A2', 'Bb2 D3 F3', 'C3 E3 G3', 'A2 C#3 E3'],
    mel: 'D5 . D5 F5 A5 . G5 F5 | F5 . D5 Bb4 D5 . F5 . | E5 . C5 E5 G5 . F5 E5 | E5 . C#5 A4 C#5 E5 A5 . | A5 . F5 A5 D6 . C6 A5 | Bb5 . F5 D5 F5 . Bb5 . | G5 . E5 C5 E5 G5 C6 . | A5 - C#6 . E6 - - .' },
  // 늪지: 축축하고 느린 E단조, 물방울 드럼 + 울림 (반음 내려가는 베이스로 끈적하게)
  swamp: { bpm: 84, lead: 'triangle', leadVol: 0.055, bassType: 'sine', drums: 'drip', pad: 0.024, echo: 0.36,
    chords: ['E2 G2 B2', 'C3 E3 G3', 'A2 C3 E3', 'B2 D#3 F#3', 'E2 G2 B2', 'D3 F#3 A3', 'C3 E3 G3', 'B2 D#3 F#3'],
    mel: 'B4 - - . G4 - E4 . | E5 - - . C5 - - . | A4 - C5 . E5 - D5 . | D#5 - - - B4 - - . | G5 - F#5 . E5 - B4 . | A4 - - . F#4 - A4 . | G4 - E4 . C5 - B4 . | F#4 - - - D#4 - B3 .' },
  // 40층 리자드맨 용사 (2026-12-11 사용자): 용사 파티전 — C단조, 영웅적이지만 비장하게. 금관 같은 톱니파 + 합창 패드 + 팀파니
  hero: { bpm: 128, lead: 'sawtooth', leadVol: 0.026, bassType: 'triangle', drums: 'epic', pad: 0.016, choir: true, echo: 0.22,
    chords: ['C3 Eb3 G3', 'Ab2 C3 Eb3', 'Eb3 G3 Bb3', 'Bb2 D3 F3', 'C3 Eb3 G3', 'Ab2 C3 Eb3', 'F2 Ab2 C3', 'G2 B2 D3'],
    mel: 'C5 - - G4 C5 - Eb5 - | D5 - C5 - Ab4 - - . | G4 - Bb4 - Eb5 - G5 - | F5 - - Eb5 D5 - Bb4 . | C5 - Eb5 - G5 - C6 - | Bb5 - Ab5 - G5 - Eb5 . | F5 - Ab5 - C6 - Bb5 Ab5 | G5 - - - B4 - D5 .' },
  // 광폭화 뒤: 같은 선율을 빠르고 거칠게
  // 광폭화 뒤: 느리고 무겁게 — 84bpm 긴 음 선율 한 옥타브 아래 · 파워 코드 · 서브 베이스 · 마디당 북 두 번 (2026-12-11 사용자: 무겁고 느린 음)
  rage: { bpm: 84, lead: 'sawtooth', leadVol: 0.032, oct: -1, bassType: 'sawtooth', drums: 'doom', pad: 0.016, choir: true, sub: true, power: true, echo: 0.3,
    chords: ['C2 G2 C3', 'C2 G2 C3', 'Ab1 Eb2 Ab2', 'G1 D2 G2', 'C2 G2 C3', 'Db2 Ab2 Db3', 'Bb1 F2 Bb2', 'G1 D2 G2'],
    mel: 'C5 - - - - - Eb5 - | D5 - - - C5 - - - | Ab4 - - - - - C5 - | B4 - - - - - - . | C5 - - - G5 - - - | Ab5 - - - G5 - F5 - | Eb5 - - - D5 - - - | B4 - - - - - - .' },
  // 2페이즈 맹세의 낙인(일식): 72bpm C 프리지안 — 반음 위 Db가 불길하게, 긴 음 · 파워 코드 · 서브 베이스 · 종소리 · doom 북 (2026-12-11 사용자: 무겁고 느리게)
  eclipse: { bpm: 72, lead: 'sawtooth', leadVol: 0.03, oct: -1, bassType: 'sawtooth', drums: 'doom', pad: 0.022, choir: true, sub: true, power: true, bell: true, echo: 0.38,
    chords: ['C2 G2 C3', 'Db2 Ab2 Db3', 'C2 G2 C3', 'B1 F#2 B2', 'Ab1 Eb2 Ab2', 'Db2 Ab2 Db3', 'Bb1 F2 Bb2', 'C2 G2 C3'],
    mel: 'C5 - - - - - - - | Db5 - - - C5 - - - | G4 - - - Ab4 - - - | B4 - - - - - - . | C5 - - - Eb5 - - - | F5 - - - Eb5 - Db5 - | C5 - - - Bb4 - - - | C5 - - - - - - .' },
  // 41~44층 교단 신전 (2026-12-16 사용자: 음산하게): 64bpm B 로크리안 — 감5도(F)와 반음 위 C가 불길하게, 띄엄띄엄한 긴 음 · 합창 패드 · 종소리 · 서브 베이스 · 물방울 북 · 깊은 울림
  temple: { bpm: 64, lead: 'triangle', leadVol: 0.05, oct: -1, bassType: 'sine', drums: 'drip', pad: 0.026, choir: true, sub: true, bell: true, echo: 0.45,
    chords: ['B1 D2 F2', 'C2 E2 G2', 'B1 D2 F2', 'G1 B1 D2', 'E2 G2 B2', 'C2 E2 G2', 'F1 A1 C2', 'B1 D2 F2'],
    mel: 'B4 - - - . . C5 - | B4 - - - F4 - - . | . . D5 - C5 - B4 - | G4 - - - . . . . | E5 - - - D5 - - . | C5 - - - . . B4 - | A4 - - - F4 - - . | B4 - - - - - - .' },
  // 45층 신전의 광전사 보스전: 같은 로크리안을 doom 북·파워 코드로 무겁게 (96bpm)
  wolfboss: { bpm: 96, lead: 'sawtooth', leadVol: 0.03, oct: -1, bassType: 'sawtooth', drums: 'doom', pad: 0.018, choir: true, sub: true, power: true, bell: true, echo: 0.3,
    chords: ['B1 F#2 B2', 'C2 G2 C3', 'B1 F#2 B2', 'F1 C2 F2', 'G1 D2 G2', 'C2 G2 C3', 'A1 E2 A2', 'B1 F#2 B2'],
    mel: 'B4 - - D5 F5 - - - | E5 - D5 - C5 - - - | B4 - - D5 F5 - B5 - | A5 - - - F5 - - . | G5 - - - F5 - E5 - | D5 - - - C5 - - - | E5 - - - D5 - C5 - | B4 - - - - - - .' },
  // 60층 달의 제단 교주전: 같은 로크리안을 더 느리고 낮게 (84bpm, 종소리 많이)
  moonlead: { bpm: 84, lead: 'triangle', leadVol: 0.04, oct: -1, bassType: 'sawtooth', drums: 'doom', pad: 0.022, choir: true, sub: true, power: true, bell: true, echo: 0.4,
    chords: ['B1 F#2 B2', 'C2 G2 C3', 'B1 F#2 B2', 'F1 C2 F2', 'G1 D2 G2', 'C2 G2 C3', 'A1 E2 A2', 'B1 F#2 B2'],
    mel: 'B4 - - - . . C5 - | B4 - - - F4 - - . | . . D5 - C5 - B4 - | G4 - - - . . . . | F5 - - - E5 - - . | D5 - - - . . C5 - | B4 - - - F4 - - . | B4 - - - - - - .' },
  // 60층 땅을 기는 늑대: 가장 무겁게 (104bpm, 두 옥타브 아래 베이스)
  crawler: { bpm: 104, lead: 'sawtooth', leadVol: 0.034, oct: -1, bassType: 'sawtooth', drums: 'doom', pad: 0.02, choir: true, sub: true, power: true, bell: true, echo: 0.25,
    chords: ['B1 F#2 B2', 'B1 F#2 B2', 'C2 G2 C3', 'B1 F#2 B2', 'F1 C2 F2', 'F1 C2 F2', 'G1 D2 G2', 'B1 F#2 B2'],
    mel: 'B4 - B4 - D5 - F5 - | F5 - - - E5 - - . | C5 - C5 - E5 - G5 - | F5 - - - B4 - - . | F5 - - - E5 - D5 - | C5 - - - B4 - - . | D5 - - - E5 - F5 - | B4 - - - - - - .' },
  // 타이틀: 초원 곡을 느리고 조용하게
  title: { bpm: 90, lead: 'triangle', leadVol: 0.05, bassType: 'triangle', drums: 'none', pad: 0.02, echo: 0.25,
    chords: ['C3 E3 G3', 'A2 C3 E3', 'F2 A2 C3', 'G2 B2 D3', 'C3 E3 G3', 'A2 C3 E3', 'F2 A2 C3', 'G2 B2 D3'],
    mel: 'E5 - - . G5 - E5 . | C5 - - . E5 - - . | F5 - E5 . C5 - A4 . | B4 - - - G4 - - . | E5 - G5 . C6 - B5 . | A5 - - . E5 - - . | F5 - A5 . G5 - F5 . | D5 - - - B4 - - .' },
};

const BGM = {
  on: localStorage.getItem('tower.bgm') !== '0',
  vol: 0.55, cur: null, want: null, timer: null, step: 0, nextT: 0, echoNode: null,
  setOn(v) {
    this.on = v; localStorage.setItem('tower.bgm', v ? '1' : '0');
    if (AUDIO.bgmBus) AUDIO.bgmBus.gain.setTargetAtTime(v ? this.vol : 0, AUDIO.ctx.currentTime, 0.1);
    if (!v) { const w = this.want; this.stopNow(); this.want = w; }
    else if (this.want && !this.cur) { AUDIO.init(); this.play(this.want, true); }
  },
  play(name, force) {
    this.want = name;
    if (!force && this.cur === name) return;
    const c = AUDIO.ctx;
    if (!c || !this.on) return;                          // 첫 터치 전·꺼져 있으면 예약만 (unlockOnce/setOn이 시작)
    this.stopNow();
    if (!SONGS[name]) name = 'cave';
    const S = SONGS[name];
    this.cur = name; this.song = S; this.step = 0; this.nextT = c.currentTime + 0.12;
    this.parse(S);
    // 곡마다 따로 버스를 만들어 곡을 바꿀 때 부드럽게 줄임
    this.bus = c.createGain(); this.bus.gain.value = 0.0001; this.bus.connect(AUDIO.bgmBus);
    this.bus.gain.exponentialRampToValueAtTime(1, c.currentTime + 0.8);
    if (S.echo) {   // 동굴 울림
      const d = c.createDelay(1), fb = c.createGain(), wet = c.createGain();
      d.delayTime.value = 60 / S.bpm * 0.75; fb.gain.value = S.echo; wet.gain.value = 0.5;
      this.bus.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(AUDIO.bgmBus);
      this.echoNode = wet;
    }
    this.timer = setInterval(() => this.tick(), 60);
    this.tick();
  },
  stopNow() {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    const c = AUDIO.ctx;
    if (c && this.bus) { const b = this.bus, e = this.echoNode; b.gain.setTargetAtTime(0.0001, c.currentTime, 0.25); setTimeout(() => { b.disconnect(); if (e) e.disconnect(); }, 1500); }
    this.bus = null; this.echoNode = null; this.cur = null;
  },
  stop() { this.want = null; this.stopNow(); },
  parse(S) {
    const bars = S.mel.split('|').map(b => b.trim().split(/\s+/));
    S._mel = []; for (const b of bars) for (const n of b) S._mel.push(n);   // 마디당 8칸
    S._chords = S.chords.map(ch => ch.split(' ').map(n => NOTE[n]));
  },
  tick() {
    const c = AUDIO.ctx, S = this.song; if (!c || !S || !this.bus) return;
    const e8 = 60 / S.bpm / 2;   // 8분음표 길이
    while (this.nextT < c.currentTime + 0.25) {
      this.note(S, this.step, this.nextT, e8);
      this.step = (this.step + 1) % S._mel.length;
      this.nextT += e8;
    }
  },
  note(S, i, t, e8) {
    const b = this.bus, bar = Math.floor(i / 8), pos = i % 8, ch = S._chords[bar % S._chords.length];
    // 멜로디 (뒤따르는 '-' 만큼 늘임)
    const n = S._mel[i];
    if (n && n !== '.' && n !== '-' && NOTE[n]) {
      let len = 1; while (S._mel[(i + len) % S._mel.length] === '-' && len < 8) len++;
      const f0 = NOTE[n] * Math.pow(2, S.oct || 0);
      _tone(b, t, { type: S.lead, f: f0, dur: e8 * len * 0.92, vol: S.leadVol, att: 0.01 });
      if (S.power) _tone(b, t, { type: 'sawtooth', f: f0 * 1.5, dur: e8 * len * 0.9, vol: S.leadVol * 0.55, detune: 7, att: 0.01 });   // 5도 겹쳐 파워 코드
      if (S.lead === 'square') _tone(b, t, { type: 'square', f: NOTE[n], dur: e8 * len * 0.9, vol: S.leadVol * 0.4, detune: 9 });
      if (S.lead === 'sawtooth') { _tone(b, t, { type: 'sawtooth', f: f0, dur: e8 * len * 0.9, vol: S.leadVol * 0.6, detune: -11, att: 0.03 });
        _tone(b, t, { type: 'triangle', f: f0 / 2, dur: e8 * len * 0.9, vol: S.leadVol * 1.2, att: 0.02 }); }   // 금관 두께
    }
    // 베이스
    if (S.bassPulse) _tone(b, t, { type: S.bassType, f: ch[0], dur: e8 * 0.8, vol: 0.05, att: 0.005 });
    if (S.sub && pos % 4 === 0) _tone(b, t, { type: 'sine', f: ch[0] / 2, dur: e8 * 3.8, vol: 0.09, att: 0.02 });   // 서브 베이스
    else if (pos === 0 || pos === 4) _tone(b, t, { type: S.bassType, f: ch[0] * (pos === 4 && S.drums !== 'drip' ? 2 : 1), dur: e8 * 3.6, vol: 0.09, att: 0.01 });
    // 화음 (마디 시작에 깔리는 패드 + 초원은 아르페지오)
    if (pos === 0) ch.forEach(f => _tone(b, t, { type: 'sine', f: f * 2, dur: e8 * 7.8, vol: S.pad, att: 0.25 }));
    if (S.choir && pos === 0) ch.forEach(f => { for (const dt of [-8, 8]) _tone(b, t, { type: 'triangle', f: f * 2, dur: e8 * 7.9, vol: S.pad * 0.9, att: e8 * 2, detune: dt }); });   // 합창 같은 패드
    if (S.bell && pos === 0 && bar % 2 === 0) { _tone(b, t, { type: 'sine', f: ch[0] * 4, dur: e8 * 9, vol: 0.05, att: 0.004 }); _tone(b, t, { type: 'sine', f: ch[0] * 4 * 2.76, dur: e8 * 4, vol: 0.018, att: 0.004 }); }   // 일식 종
    if (S.drums === 'light' && pos % 2 === 1) _tone(b, t, { type: 'triangle', f: ch[(pos >> 1) % 3] * 4, dur: e8 * 0.8, vol: 0.022 });
    // 타악기
    if (S.drums === 'light') {
      if (pos === 0 || pos === 4) _tone(b, t, { type: 'sine', f: 120, f2: 50, dur: 0.12, vol: 0.09 });
      _noise(b, t, { dur: 0.03, vol: pos % 2 ? 0.012 : 0.02, type: 'highpass', f: 7000 });
    } else if (S.drums === 'full') {
      if (pos === 0 || pos === 3 || pos === 4) _tone(b, t, { type: 'sine', f: 140, f2: 45, dur: 0.14, vol: 0.16 });
      if (pos === 2 || pos === 6) _noise(b, t, { dur: 0.12, vol: 0.09, f: 1800, q: 0.7 });
      _noise(b, t, { dur: 0.025, vol: 0.02, type: 'highpass', f: 8000 });
    } else if (S.drums === 'epic' || S.drums === 'epicfast') {   // 팀파니·스네어 (마지막 마디는 북 굴리기)
      const fast = S.drums === 'epicfast', last = bar % 8 === 7;
      if (pos === 0 || (fast && (pos === 3 || pos === 6)) || (!fast && pos === 3)) _tone(b, t, { type: 'sine', f: 95, f2: 50, dur: 0.38, vol: pos === 0 ? 0.22 : 0.14 });
      if (pos === 4 || (fast && pos === 2)) { _noise(b, t, { dur: 0.16, vol: 0.1, f: 1600, q: 0.6 }); _tone(b, t, { type: 'triangle', f: 190, f2: 120, dur: 0.1, vol: 0.06 }); }
      if (last && pos >= 4) _tone(b, t, { type: 'sine', f: 170 - (pos - 4) * 18, f2: 70, dur: 0.2, vol: 0.13 });
      if (fast || pos % 2 === 0) _noise(b, t, { dur: 0.03, vol: 0.016, type: 'highpass', f: 8000 });
    } else if (S.drums === 'heavy') {   // 광폭화: 낮은 북 + 두 번 차는 킥 + 묵직한 스네어
      if (pos === 0 || pos === 1 || pos === 3 || pos === 5) _tone(b, t, { type: 'sine', f: 75, f2: 35, dur: 0.42, vol: pos === 0 ? 0.26 : 0.17 });
      if (pos === 2 || pos === 6) { _noise(b, t, { dur: 0.22, vol: 0.11, f: 900, q: 0.5 }); _tone(b, t, { type: 'triangle', f: 140, f2: 80, dur: 0.16, vol: 0.08 }); }
      if (bar % 8 === 7 && pos >= 4) _tone(b, t, { type: 'sine', f: 120 - (pos - 4) * 14, f2: 45, dur: 0.25, vol: 0.16 });
      if (pos % 2 === 0) _noise(b, t, { dur: 0.04, vol: 0.012, type: 'highpass', f: 6000 });
    } else if (S.drums === 'doom') {   // 느린 광폭화: 큰 북 두 번 + 3박 스네어 + 마지막 마디 북 굴리기
      if (pos === 0 || pos === 3) _tone(b, t, { type: 'sine', f: 70, f2: 30, dur: 0.6, vol: pos === 0 ? 0.28 : 0.18 });
      if (pos === 4) { _noise(b, t, { dur: 0.35, vol: 0.12, f: 700, q: 0.5 }); _tone(b, t, { type: 'triangle', f: 120, f2: 70, dur: 0.25, vol: 0.09 }); }
      if (bar % 8 === 7 && pos >= 5) _tone(b, t, { type: 'sine', f: 110 - (pos - 5) * 15, f2: 40, dur: 0.3, vol: 0.18 });
    } else if (S.drums === 'drip') {   // 동굴 물방울
      if (Math.random() < 0.09) _tone(b, t + Math.random() * e8, { type: 'sine', f: 1400 + Math.random() * 900, f2: 700, dur: 0.12, vol: 0.03 });
    }
  },
};

AUDIO.unlockOnce();
