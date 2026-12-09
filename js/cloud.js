// ============================================================
// cloud.js — 가계정(아이디 + 비밀번호) + 클라우드 저장 (Firebase Auth 이메일/비밀번호 + Firestore)
//  아이디는 한글·영문·숫자·_ 2~12자 → 내부적으로 이메일로 바꿔 Firebase 이메일 로그인에 씀 (실제 메일은 안 감)
//   영문 소문자·숫자·_ 만이면 '<아이디>@player.tower', 한글이 섞이면 'k.<UTF-8 base32>@player.tower' (이메일엔 한글을 못 넣어서)
//  저장하는 것: 영구 강화(tower.meta) + 도감(tower.codex) → Firestore users/{uid}
//  로그인 안 해도 지금처럼 브라우저에 저장. 로그인하면 기기끼리 이어짐
//  index.html 을 파일로 열면(file://) 꺼짐 — 웹 주소(cocofile.github.io/tower)에서만 됨
// ============================================================
const FB_VER = '10.12.2';
const Cloud = {
  on: false, user: null, fb: null, ready: false, status: '', _t: 0, applying: false,
  async init() {
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || location.protocol === 'file:') { this.render(); return; }
    try {
      const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
      const [app, auth, fs] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
      const a = app.initializeApp(cfg);
      this.fb = { auth: auth.getAuth(a), db: fs.getFirestore(a), A: auth, F: fs };
      this.on = true;
      auth.getRedirectResult(this.fb.auth).catch(() => {});
      auth.onAuthStateChanged(this.fb.auth, u => this.onUser(u));
    } catch (e) { console.warn('cloud init', e); this.status = '연결 실패'; }
    this.render();
  },
  form: false, msg: '',
  idOk(id) { return /^[a-z0-9_가-힣]{2,12}$/.test(id); },
  // 한글 아이디는 이메일에 못 넣어서 UTF-8을 base32(소문자 a-z·2-7)로 바꿔 'k.<base32>@player.tower' (점은 아이디에 못 쓰니 영문 아이디와 안 겹침, 12자 = 60자 안)
  email(id) {
    if (/^[a-z0-9_]+$/.test(id)) return id + '@player.tower';
    const A = 'abcdefghijklmnopqrstuvwxyz234567'; let bits = 0, v = 0, o = '';
    for (const x of new TextEncoder().encode(id)) { v = (v << 8) | x; bits += 8; while (bits >= 5) { o += A[(v >>> (bits - 5)) & 31]; bits -= 5; } }
    if (bits > 0) o += A[(v << (5 - bits)) & 31];
    return 'k.' + o + '@player.tower';
  },
  idFromEmail(em) {
    const l = (em || '').replace(/@player\.tower$/, '');
    if (!l.startsWith('k.')) return l;
    const A = 'abcdefghijklmnopqrstuvwxyz234567', out = []; let bits = 0, v = 0;
    for (const c of l.slice(2)) { v = (v << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
    try { return new TextDecoder().decode(new Uint8Array(out)); } catch (e) { return l; }
  },
  // 로그인 / 새 계정 (mode = 'in' | 'new')
  async submit(mode) {
    if (!this.on) return;
    const id = (document.getElementById('acct-id').value || '').trim().toLowerCase(), pw = document.getElementById('acct-pw').value || '';
    if (!this.idOk(id)) { this.msg = '아이디는 한글·영문·숫자·_ 2~12자'; this.render(); return; }
    if (pw.length < 6) { this.msg = '비밀번호는 6자 이상'; this.render(); return; }
    const { A, auth } = this.fb;
    this.msg = mode === 'new' ? '만드는 중…' : '로그인 중…'; this.render(true);
    try {
      if (mode === 'new') await A.createUserWithEmailAndPassword(auth, this.email(id), pw);
      else await A.signInWithEmailAndPassword(auth, this.email(id), pw);
      try { localStorage.setItem('tower.lastId', id); } catch (e) {}
      this.form = false; this.msg = '';
    } catch (e) {
      const c = (e && e.code) || '';
      this.msg = c === 'auth/email-already-in-use' ? '이미 사용 중인 아이디'
        : c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials' ? '아이디 또는 비밀번호 오류'
        : c === 'auth/too-many-requests' ? '시도 횟수 초과. 잠시 후 다시 시도'
        : c === 'auth/network-request-failed' ? '인터넷 연결 확인'
        : c === 'auth/operation-not-allowed' ? '서버 로그인 비활성화 상태'
        : '실패 (' + c.replace('auth/', '') + ')';
    }
    this.render();
  },
  async logout() {
    if (!this.on) return;
    await this.flush();
    this.fb.A.signOut(this.fb.auth);
  },
  async onUser(u) {
    this.user = u; this.ready = false;
    if (!u) { this.status = ''; this.render(); return; }
    this.status = '불러오는 중…'; this.render();
    try {
      const { F, db } = this.fb, ref = F.doc(db, 'users', u.uid);
      const snap = await F.getDoc(ref), cdoc = snap.exists() ? snap.data() : null;
      const cloud = cdoc && cdoc.epoch === SAVE_EPOCH ? cdoc : null;   // 초기화 전 기록은 버림
      let owner = ''; try { owner = localStorage.getItem('tower.owner') || ''; } catch (e) {}
      // 이 기기의 기록: 로그인 없이 쌓은 것(owner 없음)이나 같은 계정 것이면 합침, 다른 계정 것이면 버리고 계정 것만
      const local = !owner || owner === u.uid ? { meta: Meta.load(), codex: Codex.load() } : null;
      const meta = pickMeta(local && local.meta, cloud && cloud.meta);
      const codex = mergeCodex(local && local.codex, cloud && cloud.codex);
      this.applying = true;
      Meta.d = Object.assign({ gold: 0, total: 0, up: {} }, meta); Meta.save();
      Codex.data = null; try { localStorage.setItem('tower.codex', JSON.stringify(codex)); } catch (e) {} Codex.load();
      this.applying = false;
      try { localStorage.setItem('tower.owner', u.uid); } catch (e) {}
      this.ready = true;
      await this.push(true);
      this.status = '☁ 저장됨';
      if (G.state === 'title') HUD.refreshTitleGold();
    } catch (e) { console.warn('cloud load', e); this.status = '불러오기 실패'; this.applying = false; }
    this.render();
  },
  // 저장 (로컬 저장 뒤 몇 초 모아서 올림)
  queue() {
    if (!this.ready || this.applying) return;
    clearTimeout(this._t); this._t = setTimeout(() => this.push(), 2500);
    if (this.status !== '저장 중…') { this.status = '저장 중…'; this.render(); }
  },
  async flush() { if (this._t) { clearTimeout(this._t); this._t = 0; await this.push(); } },
  async push(force) {
    this._t = 0;
    if (!this.ready || !this.user) return;
    try {
      const { F, db } = this.fb;
      await F.setDoc(F.doc(db, 'users', this.user.uid), {
        meta: Meta.load(), codex: Codex.load(), name: this.userId(), epoch: SAVE_EPOCH, updated: F.serverTimestamp(),
      });
      this.status = '☁ 저장됨';
    } catch (e) { console.warn('cloud save', e); this.status = '저장 실패 (다시 시도)'; if (!force) this._t = setTimeout(() => this.push(), 10000); }
    this.render();
  },
  userId() { return this.user ? this.idFromEmail(this.user.email) || '계정' : ''; },
  render(keepInputs) {
    const el = document.getElementById('acct');
    if (!el) return;
    if (!window.FIREBASE_CONFIG) { el.innerHTML = ''; return; }
    if (!this.on) { el.innerHTML = `<span class="acct-st">${location.protocol === 'file:' ? '계정: 웹 주소에서만' : this.status || '계정 연결 중…'}</span>`; return; }
    if (!this.user && this.form) {                   // 아이디·비밀번호 입력 칸
      const idv = document.getElementById('acct-id') ? document.getElementById('acct-id').value : (() => { try { return localStorage.getItem('tower.lastId') || ''; } catch (e) { return ''; } })();
      const pwv = document.getElementById('acct-pw') ? document.getElementById('acct-pw').value : '';
      el.innerHTML = `<div class="acct-form">
          <input id="acct-id" placeholder="아이디 (한글·영문·숫자 2~12자)" maxlength="12" autocomplete="username" autocapitalize="off" spellcheck="false">
          <input id="acct-pw" type="password" placeholder="비밀번호 (6자 이상)" autocomplete="current-password">
          <div class="acct-btns"><button id="acct-in">로그인</button><button id="acct-new">새 계정 만들기</button><button id="acct-x">닫기</button></div>
          <div class="acct-msg">${this.msg || '아이디 분실 시 복구 불가'}</div></div>`;
      el.querySelector('#acct-id').value = idv; el.querySelector('#acct-pw').value = pwv;
      el.querySelector('#acct-in').onclick = () => { SFX.play('click'); this.submit('in'); };
      el.querySelector('#acct-new').onclick = () => { SFX.play('click'); this.submit('new'); };
      el.querySelector('#acct-x').onclick = () => { SFX.play('click'); this.form = false; this.msg = ''; this.render(); };
      for (const i of el.querySelectorAll('input')) { i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') this.submit('in'); }; i.onkeyup = ev => ev.stopPropagation(); }
      return;
    }
    if (!this.user) {
      el.innerHTML = `<button id="acct-login">👤 로그인</button><span class="acct-st">로그인 시 강화·도감 계정 저장</span>`;
      el.querySelector('#acct-login').onclick = () => { SFX.play('click'); this.form = true; this.msg = ''; this.render(); setTimeout(() => { const i = document.getElementById(document.getElementById('acct-id').value ? 'acct-pw' : 'acct-id'); i && i.focus(); }, 0); };
    } else {
      const n = this.userId().replace(/[<>&]/g, '');
      el.innerHTML = `<span class="acct-name">👤 ${n}</span><span class="acct-st">${this.status}</span><button id="acct-logout">로그아웃</button>`;
      el.querySelector('#acct-logout').onclick = () => { SFX.play('click'); this.logout(); };
    }
  },
};
// 영구 강화: 지금까지 번 골드(total)가 더 많은 쪽 = 더 많이 플레이한 쪽
function pickMeta(a, b) {
  if (!a) return b || { gold: 0, total: 0, up: {} };
  if (!b) return a;
  return (a.total || 0) > (b.total || 0) ? a : b;
}
// 도감: 둘 중 큰 값으로 합침
function mergeCodex(a, b) {
  a = a || {}; b = b || {};
  const o = { items: {}, mobs: {}, skills: {}, best: Math.max(a.best || 0, b.best || 0), runs: Math.max(a.runs || 0, b.runs || 0), clears: Math.max(a.clears || 0, b.clears || 0) };
  for (const k of new Set([...Object.keys(a.items || {}), ...Object.keys(b.items || {})])) o.items[k] = Math.max((a.items || {})[k] || 0, (b.items || {})[k] || 0);
  for (const k of new Set([...Object.keys(a.skills || {}), ...Object.keys(b.skills || {})])) o.skills[k] = Math.max((a.skills || {})[k] || 0, (b.skills || {})[k] || 0);
  for (const k of new Set([...Object.keys(a.mobs || {}), ...Object.keys(b.mobs || {})])) {
    const x = (a.mobs || {})[k] || {}, y = (b.mobs || {})[k] || {};
    o.mobs[k] = { meet: Math.max(x.meet || 0, y.meet || 0), kill: Math.max(x.kill || 0, y.kill || 0) };
  }
  return o;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) Cloud.flush(); });
