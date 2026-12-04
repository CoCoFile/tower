// ============================================================
// cloud.js — 계정(구글 로그인) + 클라우드 저장 (Firebase Auth + Firestore)
//  저장하는 것: 영구 강화(tower.meta) + 도감(tower.codex) → Firestore users/{uid}
//  로그인 안 해도 지금처럼 브라우저에 저장. 로그인하면 기기끼리 이어짐
//  index.html 을 파일로 열면(file://) 꺼짐 — 구글 로그인은 승인된 도메인(cocofile.github.io)에서만 됨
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
  async login() {
    if (!this.on) return;
    const { A, auth } = this.fb, prov = new A.GoogleAuthProvider();
    try { await A.signInWithPopup(auth, prov); }
    catch (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) A.signInWithRedirect(auth, prov);
      else if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') { this.status = '로그인 실패'; this.render(); }
    }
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
      const snap = await F.getDoc(ref), cloud = snap.exists() ? snap.data() : null;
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
        meta: Meta.load(), codex: Codex.load(), name: this.user.displayName || '', updated: F.serverTimestamp(),
      });
      this.status = '☁ 저장됨';
    } catch (e) { console.warn('cloud save', e); this.status = '저장 실패 (다시 시도)'; if (!force) this._t = setTimeout(() => this.push(), 10000); }
    this.render();
  },
  render() {
    const el = document.getElementById('acct');
    if (!el) return;
    if (!window.FIREBASE_CONFIG) { el.innerHTML = ''; return; }
    if (!this.on) { el.innerHTML = `<span class="acct-st">${location.protocol === 'file:' ? '계정: 웹 주소에서만' : this.status || '계정 연결 중…'}</span>`; return; }
    if (!this.user) {
      el.innerHTML = `<button id="acct-login">G 구글 로그인</button><span class="acct-st">로그인하면 강화·도감이 계정에 저장돼요</span>`;
      el.querySelector('#acct-login').onclick = () => { SFX.play('click'); this.login(); };
    } else {
      const n = (this.user.displayName || this.user.email || '계정').replace(/[<>&]/g, '');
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
