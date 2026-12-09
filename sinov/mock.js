(() => {
  const LS = "__mockfb";
  let st; try{ st = JSON.parse(localStorage.getItem(LS)) || null; }catch(e){}
  st = st || { docs: {}, users: {}, cur: null, seq: 1 };
  const save = () => localStorage.setItem(LS, JSON.stringify(st));
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const listeners = new Set();
  const colDocs = (col, w) => Object.keys(st.docs).filter(p => p.startsWith(col + "/") && p.split("/").length === col.split("/").length + 1)
    .filter(p => !w || (st.docs[p] || {})[w[0]] === w[2]).map(p => ({ id: p.split("/").pop(), data: () => clone(st.docs[p]) }));
  const fire = l => setTimeout(() => { if(!listeners.has(l)) return;
    if(l.kind === "doc"){ const d = st.docs[l.path]; l.cb({ id: l.path.split("/").pop(), exists: () => d !== undefined, data: () => clone(d) }); }
    else l.cb({ docs: colDocs(l.col, l.where) }); }, 5);
  const notify = () => { save(); listeners.forEach(fire); };
  window.__MOCK = { st, dump: () => clone(st), failNext: null };
  const fs = {
    getFirestore: () => ({}),
    doc: (db, p) => ({ path: p, id: p.split("/").pop() }),
    collection: (db, p) => ({ col: p }),
    where: (a, op, b) => [a, op, b],
    query: (c, w) => ({ col: c.col, where: w }),
    setDoc: async (r, d) => { if(window.__MOCK.failNext && window.__MOCK.failNext.test(r.path)){ window.__MOCK.failNext = null; throw { code: "permission-denied" }; } st.docs[r.path] = clone(d); notify(); },
    updateDoc: async (r, d) => { if(!st.docs[r.path]) throw { code: "not-found" }; const doc = st.docs[r.path]; Object.entries(clone(d)).forEach(([k, v]) => { const ks = k.split("."); let o = doc; ks.slice(0, -1).forEach(x => { o[x] = o[x] || {}; o = o[x]; }); o[ks[ks.length - 1]] = v; }); notify(); },
    getDocs: async q => ({ docs: Object.keys(st.docs).filter(k => k.startsWith(q.col + "/") && k.split("/").length === 2).map(k => ({ id: k.split("/")[1], data: () => clone(st.docs[k]) })).filter(d => !q.where || d.data()[q.where[0]] === q.where[2]) }),
    deleteDoc: async r => { delete st.docs[r.path]; notify(); },
    getDoc: async r => { const d = st.docs[r.path]; return { id: r.id, exists: () => d !== undefined, data: () => clone(d) }; },
    onSnapshot: (ref, cb) => { const l = ref.path ? { kind: "doc", path: ref.path, cb } : { kind: "col", col: ref.col, where: ref.where, cb }; listeners.add(l); fire(l); return () => listeners.delete(l); }
  };
  const apps = [];
  const app = { initializeApp: (cfg, name) => { const a = { name: name || "[DEFAULT]" }; apps.push(a); return a; }, getApps: () => apps };
  const auths = new Map();
  const mkUser = (uid, email) => ({ uid, email, getIdToken: async () => "h." + btoa(JSON.stringify({ user_id: uid, aud: "demo-ms", exp: Date.now() / 1000 + 3600 })) + ".s" });
  const auth = {
    getAuth: a => { if(!auths.has(a.name)){ const o = { name: a.name, currentUser: null, ls: [] }; if(a.name === "[DEFAULT]" && st.cur){ const u = Object.entries(st.users).find(([e, v]) => v.uid === st.cur); if(u) o.currentUser = mkUser(st.cur, u[0]); } auths.set(a.name, o); } return auths.get(a.name); },
    onAuthStateChanged: (au, cb) => { au.ls.push(cb); setTimeout(() => cb(au.currentUser), 10); return () => {}; },
    signInWithEmailAndPassword: async (au, email, pass) => { const u = st.users[email]; if(!u || u.pass !== pass) throw { code: "auth/invalid-credential" }; au.currentUser = mkUser(u.uid, email); if(au.name === "[DEFAULT]"){ st.cur = u.uid; save(); au.ls.forEach(f => f(au.currentUser)); } return { user: au.currentUser }; },
    createUserWithEmailAndPassword: async (au, email, pass) => { if(st.users[email]) throw { code: "auth/email-already-in-use" }; const uid = "u" + (st.seq++); st.users[email] = { uid, pass }; save(); au.currentUser = mkUser(uid, email); if(au.name === "[DEFAULT]"){ st.cur = uid; save(); setTimeout(() => au.ls.forEach(f => f(au.currentUser)), 0); } return { user: au.currentUser }; },
    signOut: async au => { au.currentUser = null; if(au.name === "[DEFAULT]"){ st.cur = null; save(); au.ls.forEach(f => f(null)); } },
    EmailAuthProvider: { credential: (email, pass) => ({ email, pass }) },
    reauthenticateWithCredential: async (u, c) => { if(!st.users[c.email] || st.users[c.email].pass !== c.pass) throw { code: "auth/invalid-credential" }; },
    updatePassword: async (u, np) => { st.users[u.email].pass = np; save(); },
    deleteUser: async u => { delete st.users[u.email]; save(); }
  };
  window.__FBMODS = { app, auth, fs };
})();
