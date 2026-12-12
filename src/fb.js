
render();

/* ============== FIREBASE (login/parol) ============== */
(async () => {
  const gate = $("#gate");
  const cfg = window.FIREBASE_CONFIG;
  const showGate = html => { gate.innerHTML = `<div class="gatewrap"><div class="card gatecard">${/class="gatehead"/.test(html) ? "" : window.MSMOCK ? MSMOCK.logoSvg(56) : ""}${html}</div></div>`; gate.classList.remove("hidden"); };
  const hideGate = () => gate.classList.add("hidden");
  const notReady = (title, why) => showGate(`<h2>${title}</h2><p class="muted" style="margin:0">${why}</p>
    <p class="muted" style="margin:0;font-size:.9em">Admin uchun: Cloudflare → <b>Workers &amp; Pages → loyiha → Settings → Variables and Secrets</b> bo'limiga <code>FIREBASE_CONFIG</code> ni kiriting, so'ng <b>Deployments → Retry deployment</b> ni bosing. Batafsil: SOZLASH.md.</p>`);
  if(!cfg || !cfg.apiKey || !cfg.projectId || !cfg.appId){ notReady("Sayt hali sozlanmagan", "Admin Firebase kalitlarini ulamaguncha sayt ishlamaydi."); return; }
  if(!window.__FBMODS){
    try{
      const r = await fetch("https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=" + encodeURIComponent(cfg.apiKey));
      if(r.status === 400 || r.status === 403){
        const j = await r.json().catch(() => ({})), msg = JSON.stringify(j);
        if(/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|blocked/i.test(msg)){ notReady("Firebase kaliti noto'g'ri", "Kiritilgan apiKey qabul qilinmadi. Kalitni Firebase → Project settings dan qayta nusxalang."); return; }
      }
    }catch(e){ /* tekshiruv xizmati ishlamasa — davom etamiz */ }
  }
  const V = "10.14.1", CDN = "https://www.gstatic.com/firebasejs/" + V + "/";
  let M;
  try{ M = window.__FBMODS || { app: await import(CDN + "firebase-app.js"), auth: await import(CDN + "firebase-auth.js"), fs: await import(CDN + "firebase-firestore.js") }; }
  catch(e){ showGate(`<h2>Ulanib bo'lmadi</h2><p class="muted">Internetni tekshirib, sahifani yangilang.</p>`); return; }
  const app = M.app.initializeApp(cfg), auth = M.auth.getAuth(app), fsdb = M.fs.getFirestore(app);
  const F = M.fs, A = M.auth;
  const emailOf = login => String(login).trim().toLowerCase() + "@ms-login.uz";
  const wrapErr = e => ({ code: e && e.code === "permission-denied" ? "invalid_argument" : (e && e.code), message: e && e.message });
  const db = {
    doc: p => { const r = F.doc(fsdb, p); return {
      id: r.id,
      set: d => F.setDoc(r, d).catch(e => { throw wrapErr(e); }),
      update: d => F.updateDoc(r, d).catch(e => { throw wrapErr(e); }),
      delete: () => F.deleteDoc(r).catch(e => { throw wrapErr(e); }),
      get: () => F.getDoc(r).then(s => ({ id: s.id, exists: s.exists(), data: () => s.data() })),
      onSnapshot: (f, er) => F.onSnapshot(r, s => f({ id: s.id, exists: s.exists(), data: () => s.data() }), er || (() => {})) }; },
    collection: (p, where) => { const c = F.collection(fsdb, p), q = where ? F.query(c, F.where(where[0], where[1], where[2])) : c;
      return { get: () => F.getDocs(q).then(s => ({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) })),
        onSnapshot: (f, er) => F.onSnapshot(q, s => f({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) }), er || (() => {})) }; }
  };
  S.db = db;
  const loginErr = e => { const c = e && e.code || ""; return /invalid-credential|wrong-password|user-not-found|invalid-email/.test(c) ? "Login yoki parol noto'g'ri." : /too-many/.test(c) ? "Juda ko'p urinish. Birozdan keyin qayta urining." : /network/.test(c) ? "Internet yo'q." : /api-key|invalid-api|app-not-authorized|unauthorized-domain/.test(c) ? "Firebase kalitlari noto'g'ri yoki bu domen ruxsat etilmagan (Firebase → Authentication → Settings → Authorized domains). Adminga xabar bering." : /operation-not-allowed/.test(c) ? "Firebase'da Email/Password kirish yoqilmagan. Adminga xabar bering." : "Kirib bo'lmadi: " + (c || (e && e.message)); };

  let unsubs = [], busy = false;
  const teardown = () => { unsubs.forEach(u => { try{ u(); }catch(e){} }); unsubs = []; stopTimer();
    Object.assign(S, { uid: null, role: null, profile: null, me: { attempts: [], fixed: {}, daily: null }, people: {}, results: {}, creds: {}, groups: [], board: {}, aiUse: null, aiUsage: {}, online: {}, hub: null, ar: null, arAll: null, arAllAt: 0, arGame: null, arRoom: null, arInvite: null, clans: [], arTours: [], arTasks: [], arMyQ: null, notifMine: [], notifAll: [], plans: {}, mockRes: {}, mockKeys: {}, mockKeyTry: {}, mockCfg: {}, mockDraft: null, centers: {}, cView: null,
      active: null, review: null, mode: "student", tab: "mavzu", view: "home", confirm: null, pwEdit: null, tGroup: null, stuView: null, celebrate: [], chat: {}, aiText: {}, aiBusy: {} });
    $("#modalRoot").innerHTML = ""; document.body.style.overflow = ""; };

  // Telefon: 901234567 / +998 90 123 45 67 → 998901234567
  const normPhone = v => { let d = String(v || "").replace(/\D/g, ""); if(d.length === 9) d = "998" + d; return /^998\d{9}$/.test(d) ? d : ""; };
  const maskPhone = d => d.slice(0, 5) + "****" + d.slice(-2);
  const loginOf = v => { const t = String(v || "").trim(); return /^[+\d\s()-]{9,}$/.test(t) && normPhone(t) ? normPhone(t) : t; };
  async function loginView(tab){
    let oc = { on: true }; try{ const s = await db.doc("config/open").get(); if(s.exists) oc = { on: true, ...(s.data() || {}) }; }catch(e){}
    const reg = tab === "reg" && oc.on;
    const head = t => `<div class="gatehead">${window.MSMOCK ? MSMOCK.logoSvg(52) : ""}<div><h2>${t}</h2><small>ONA TILI VA ADABIYOT</small></div></div>`;
    showGate(reg ? `${head("Ro'yxatdan o'tish")}
      <p class="muted" style="margin:0">Ism, familiya va telefon raqamingizni kiriting. Telefon raqamingiz keyin <b>login</b> bo'ladi.</p>
      <form id="regForm" style="display:grid;gap:10px">
        <label class="muted" style="display:grid;gap:4px">Ism<input class="inp" id="rgName" required minlength="2" autocomplete="given-name"></label>
        <label class="muted" style="display:grid;gap:4px">Familiya<input class="inp" id="rgSur" required minlength="2" autocomplete="family-name"></label>
        <label class="muted" style="display:grid;gap:4px">Telefon raqam<input class="inp" id="rgTel" required inputmode="tel" placeholder="+998 90 123 45 67" autocomplete="tel"></label>
        <label class="muted" style="display:grid;gap:4px">Parol (kamida 6 belgi)<input class="inp" id="rgPass" type="password" required minlength="6" autocomplete="new-password"></label>
        <div class="warn hidden" id="rgErr"></div>
        <button class="btn" type="submit">Ro'yxatdan o'tish</button>
        <button class="btn ghost" type="button" id="lgT1">Orqaga</button></form>
      <p class="muted" style="margin:0;font-size:.8rem">🆓 Bepul «Mehmon» hisobi: har bo'limning birinchi darslari ochiq, qolganini Pro obunada ochasiz.</p>`
      : `${head("Milliy Sertifikat")}
      <p class="muted" style="margin:0">Login va parolingiz bilan kiring.</p>
      <form id="loginForm" style="display:grid;gap:10px">
        <label class="muted" style="display:grid;gap:4px">Login yoki telefon<input class="inp" id="lgLogin" required autocomplete="username" autocapitalize="off" spellcheck="false"></label>
        <label class="muted" style="display:grid;gap:4px">Parol<input class="inp" id="lgPass" type="password" required autocomplete="current-password"></label>
        <div class="warn hidden" id="lgErr"></div>
        <button class="btn" type="submit">Kirish</button></form>
      ${oc.on ? `<p class="muted center" style="margin:0;font-size:.88rem">Hisobingiz yo'qmi?</p><button class="btn ghost" type="button" id="lgT2">🆕 Ro'yxatdan o'tish</button>` : `<p class="muted" style="margin:0;font-size:.85rem">Login va parolni o'qituvchingiz beradi.</p>`}`);
    gate.querySelector(".gatewrap").insertAdjacentHTML("beforeend", `<div class="gatefoot">${typeof contactHtml === "function" ? contactHtml() : ""}</div>`);
    if(typeof aboutGrid === "function") gate.querySelector(".gatewrap").insertAdjacentHTML("afterend", `<section class="gatepromo"><h3>Nima uchun aynan shu platforma?</h3>${aboutGrid()}</section>`);
    { const t3 = $("#lgT3"); if(t3) t3.onclick = () => loginView("reg"); }
    const t1 = $("#lgT1"), t2 = $("#lgT2"); if(t1) t1.onclick = () => loginView("in"); if(t2) t2.onclick = () => loginView("reg");
    if(!reg){
      $("#loginForm").onsubmit = async e => { e.preventDefault(); const er = $("#lgErr"), b = e.target.querySelector("button"); er.classList.add("hidden"); b.disabled = true;
        try{ await A.signInWithEmailAndPassword(auth, emailOf(loginOf($("#lgLogin").value)), $("#lgPass").value); }
        catch(err){ er.textContent = loginErr(err); er.classList.remove("hidden"); }
        b.disabled = false; };
      return;
    }
    $("#regForm").onsubmit = async e => { e.preventDefault(); const er = $("#rgErr"), b = e.target.querySelector("button"); er.classList.add("hidden");
      const fail = m => { er.textContent = m; er.classList.remove("hidden"); b.disabled = false; busy = false; };
      const name = ($("#rgName").value.trim() + " " + $("#rgSur").value.trim()).replace(/\s+/g, " "), tel = normPhone($("#rgTel").value), pass = $("#rgPass").value;
      if(!tel) return fail("Telefon raqam noto'g'ri. Masalan: +998 90 123 45 67");
      if(pass.length < 6) return fail("Parol kamida 6 belgidan iborat bo'lsin.");
      b.disabled = true; busy = true; let cu = null;
      try{
        cu = (await A.createUserWithEmailAndPassword(auth, emailOf(tel), pass)).user;
        const now = new Date().toISOString();
        await db.doc("users/" + cu.uid).set({ name, login: tel, role: "student", open: true, phone: maskPhone(tel), createdBy: cu.uid, createdAt: now });
        const made = cu; cu = null;
        try{ await db.doc("creds/" + made.uid).set({ login: tel, pass, phone: tel, open: true, createdBy: made.uid }); }catch(x){}
        busy = false; await onUser(made);
      }catch(err){ const c = (err && err.code) || "";
        if(cu){ try{ await cu.delete(); }catch(x){} }
        fail(/email-already-in-use/.test(c) ? "Bu telefon raqam bilan hisob allaqachon bor. «Kirish»ni bosing." : /permission-denied|invalid_argument/.test(c) ? "Ro'yxatdan o'tish hozir yopiq. Admin bilan bog'laning." : /network/.test(c) ? "Internet yo'q." : "Ro'yxatdan o'tib bo'lmadi: " + (c || (err && err.message) || err)); }
    };
  }
  function setupView(){
    showGate(`<h2>Birinchi sozlash</h2><p class="muted" style="margin:0">Admin hisobini yarating. Bu faqat bir marta so'raladi.</p>
      <form id="setupForm" style="display:grid;gap:10px">
        <label class="muted" style="display:grid;gap:4px">Ism familiya<input class="inp" id="suName" required minlength="2"></label>
        <label class="muted" style="display:grid;gap:4px">Login<input class="inp" id="suLogin" required pattern="[a-z0-9._\\-]{3,30}" autocapitalize="off" placeholder="admin"></label>
        <label class="muted" style="display:grid;gap:4px">Parol (kamida 6 belgi)<input class="inp" id="suPass" required minlength="6"></label>
        <div class="warn hidden" id="suErr"></div>
        <button class="btn" type="submit">Admin yaratish</button></form>`);
    $("#setupForm").onsubmit = async e => { e.preventDefault(); const er = $("#suErr"); er.classList.add("hidden");
      const name = $("#suName").value.trim(), login = $("#suLogin").value.trim().toLowerCase(), pass = $("#suPass").value;
      busy = true;
      try{
        const c = await A.createUserWithEmailAndPassword(auth, emailOf(login), pass), uid = c.user.uid, now = new Date().toISOString();
        await db.doc("users/" + uid).set({ name, login, role: "admin", createdBy: uid, createdAt: now });
        await db.doc("creds/" + uid).set({ login, pass, createdBy: uid });
        await db.doc("config/setup").set({ at: now, by: uid });
        try{ await db.doc("config/ai").set({ on: true, limit: 15, limitStaff: 60 }); }catch(e){}
        busy = false; await onUser(c.user);
      }catch(err){ busy = false; const c = (err && err.code) || ""; er.textContent = /operation-not-allowed/.test(c) ? "Firebase → Authentication → Sign-in method bo'limida Email/Password ni yoqing." : /permission-denied|invalid_argument/.test(c) ? "Firestore qoidalari (firestore.rules) hali Publish qilinmagan." : "Yaratilmadi: " + (c || (err && err.message) || err); er.classList.remove("hidden"); }
    };
  }

  async function onUser(user){
    let prof = null;
    for(let i = 0; i < 6 && !prof; i++){ try{ const s = await db.doc("users/" + user.uid).get(); if(s.exists) prof = s.data(); }catch(e){} if(!prof) await new Promise(r => setTimeout(r, 400)); }
    if(!prof){ showGate(`<h2>Hisob topilmadi</h2><p class="muted">Bu login uchun ma'lumot yo'q. Adminga murojaat qiling.</p><button class="btn" id="gOut">Chiqish</button>`); $("#gOut").onclick = () => A.signOut(auth); return; }
    S.uid = user.uid; S.role = prof.role; S.profile = { name: prof.name, open: !!prof.open, plan: prof.plan || "", planUntil: prof.planUntil || "" };
    S.mode = (prof.role === "admin" || prof.role === "subadmin") ? "admin" : prof.role === "teacher" ? "teacher" : "student";
    S.tab = tabsOf(S.mode)[0][0]; S.view = "home";
    { const h = decodeURIComponent(location.hash.slice(1)); if(h && h !== "mock" && tabsOf(S.mode).some(x => x[0] === h)) S.tab = h; }   // sahifa yangilansa — shu bo'limda qoladi
    if(location.hash === "#mock"){ if(S.mode === "student") S.tab = "mock"; else if(S.mode === "teacher") S.tab = "t-mock"; else if(prof.role === "admin") S.tab = "a-mock"; history.replaceState(null, "", location.pathname + location.search); }
    const sub = (ref, fn) => unsubs.push(ref.onSnapshot(fn, () => {}));
    const prune = () => { if(prof.role === "student" || !Object.keys(S.people || {}).length) return; S.groups.forEach(g => { if(!g.members) return; const m = {}; Object.keys(g.members).forEach(id => { if(S.people[id]) m[id] = g.members[id]; }); g.members = m; }); };
    sub(db.collection("users"), q => { const m = {}; q.docs.forEach(d => { m[d.id] = { id: d.id, ...d.data() }; }); if(S.payInit && isTeacher() && S.pay && S.pay.on){ const mine = new Set(); teacherGroups().forEach(g => Object.keys(g.members || {}).forEach(id => mine.add(id)));
        Object.keys(m).forEach(id => { const n = m[id], o = S.people[id]; if(payReqOf(n) && (!o || o.payReq !== n.payReq) && (isAdmin() || isSub() || mine.has(id))) toast("💰 " + (n.name || "O'quvchi") + " to'lov qildi", 6000); }); }
      S.payInit = true; S.people = m;
      const me = m[S.uid]; if(me && me.role !== S.role){ location.reload(); return; }
      prune(); softRender(); });
    sub(db.collection("groups"), q => { S.groups = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))); prune(); watchBoard(); softRender(); });
    sub(db.doc("results/" + S.uid), s => { const d = s.exists ? s.data() : {}; S.me = { attempts: d.attempts || [], fixed: d.fixed || {}, daily: d.daily || null }; softRender(); });
    sub(db.doc("config/pay"), s => { S.pay = s.exists ? (s.data() || {}) : {}; softRender(); });
    sub(db.doc("config/ai"), s => { if(s.exists) S.aiCfg = { limit: 15, limitStaff: 60, on: true, ...s.data() }; softRender(); });
    sub(db.doc("aiuse/" + S.uid), s => { S.aiUse = s.exists ? s.data() : null; softRender(); });
    unsubs.push(unwatchBoard); watchBoard();
    // Onlayn holat: presence/{uid} har 4 daqiqada (sahifa ko'rinib turganda); users.seen — sessiya boshida bir marta
    const beat = () => { if(document.visibilityState !== "visible" || !S.uid) return; db.doc("presence/" + S.uid).set({ at: new Date().toISOString(), name: prof.name || "", role: prof.role }).catch(() => {}); };
    try{ db.doc("users/" + S.uid).update({ seen: new Date().toISOString() }).catch(() => {}); }catch(e){}
    beat(); const hb = setInterval(beat, 4 * 60e3); const vis = () => beat(); document.addEventListener("visibilitychange", vis);
    unsubs.push(() => { clearInterval(hb); document.removeEventListener("visibilitychange", vis); });
    if(prof.role !== "student") sub(db.collection("presence"), q => { const m = {}; q.docs.forEach(d => { m[d.id] = Date.parse((d.data() || {}).at) || 0; }); S.online = m; if(S.onlineTick) clearTimeout(S.onlineTick); S.onlineTick = setTimeout(softRender, 300); });
    // ===== ARENA =====
    sub(db.doc("config/arena"), s => { S.arCfg = s.exists ? (s.data() || {}) : {}; softRender(); });
    { let nf1 = true, nf2 = true;
      sub(db.collection("notif/" + S.uid + "/items"), q => { const old = new Set(S.notifMine.map(n => n.id)); S.notifMine = q.docs.map(d => ({ id: d.id, ...d.data() }));
        if(!nf1) S.notifMine.filter(n => !old.has(n.id)).forEach(n => toast((NF_ICO[n.type] || "🔔") + " " + n.text, 6000)); nf1 = false; updateWho(); });
      sub(db.collection("notifAll"), q => { const old = new Set(S.notifAll.map(n => n.id)); S.notifAll = q.docs.map(d => ({ id: d.id, ...d.data() }));
        if(!nf2){ const vis = new Set(nfVisibleAll().map(n => n.id)); S.notifAll.filter(n => !old.has(n.id) && vis.has(n.id) && n.by !== S.uid).forEach(n => toast((NF_ICO[n.kind] || "📣") + " " + n.text, 7000)); } nf2 = false; updateWho(); }); }
    sub(db.doc("config/open"), s => { S.openCfg = s.exists ? (s.data() || {}) : {}; softRender(); });
    sub(db.doc("config/plans"), s => { S.plans = s.exists ? (s.data() || {}) : {}; softRender(); });
    sub(db.collection("clans"), q => { S.clans = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name))); softRender(); });
    sub(db.collection("arenaTour"), q => { S.arTours = q.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); });
    sub(db.collection("arenaTask"), q => { S.arTasks = q.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); });
    if(prof.role === "student"){
      sub(db.doc("arenaInvite/" + S.uid), s => { const d = s.exists ? s.data() : null; const fresh = d && Date.now() - Date.parse(d.at) < 10 * 60e3; if(fresh && (!S.arInvite || S.arInvite.at !== d.at)) toast("⚔️ " + d.name + " sizni duelga chaqiryapti! Arena bo'limiga o'ting.", 7000); S.arInvite = fresh ? d : null; softRender(); });
      let arFirst = true;
      sub(db.doc("arena/" + S.uid), async s => {
        if(!s.exists){ if(arFirst){ arFirst = false; try{ await db.doc("arena/" + S.uid).set(arBlank()); }catch(e){} } return; }
        S.ar = s.data(); if(arFirst){ arFirst = false; await arEnsure(); if(arResume()) render(); if(typeof arMockXp === "function") setTimeout(arMockXp, 800); } softRender(); });
    }
    sub(db.doc("config/centers"), s => { S.centers = s.exists ? (s.data() || {}) : {}; softRender(); });
    sub(db.doc("config/mocks"), s => { S.mockCfg = s.exists ? (s.data() || {}) : {}; softRender(); });
    if(prof.role === "student") sub(db.collection("mockres", ["uid", "==", S.uid]), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.mockRes = m; softRender(); if(typeof arMockXp === "function") arMockXp(); });
    sub(prof.role === "student" ? db.collection("essays", ["uid", "==", S.uid]) : db.collection("essays"), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.essays = m; softRender(); });
    if(prof.role !== "student") {
      sub(db.collection("mockres"), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.mockRes = m; softRender(); });
      sub(db.collection("mockkeys"), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.mockKeys = m; softRender(); });
      sub(db.doc("config/formulas"), s => { S.formulas = s.exists ? (s.data() || {}).text || null : null; });
    }
    if(prof.role !== "student"){
      sub(db.collection("results"), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.results = m; softRender(); });
      sub(prof.role === "admin" ? db.collection("creds") : db.collection("creds", ["createdBy", "==", S.uid]), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.creds = m; softRender(); });
      if(prof.role === "admin") sub(db.collection("aiuse"), q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.aiUsage = m; if(S.tab === "a-ai") softRender(); });
    }
    hideGate(); render(); window.scrollTo(0, 0);
  }

  // ----- Hisoblarni boshqarish (ikkinchi Firebase ilova: admin/o'qituvchi tizimdan chiqmaydi) -----
  const secAuth = () => A.getAuth(M.app.getApps().find(a => a.name === "sec") || M.app.initializeApp(cfg, "sec"));
  async function asUser(uid, fn){
    const c = S.creds[uid]; if(!c) throw { msg: "Bu hisobning paroli bazada topilmadi." };
    const sa = secAuth();
    let cred; try{ cred = await A.signInWithEmailAndPassword(sa, emailOf(c.login), c.pass); }
    catch(e){ throw { msg: "Saqlangan parol hisobga mos kelmadi. Foydalanuvchi parolni o'zgartirgan bo'lishi mumkin." }; }
    try{ return await fn(cred.user, c); } finally{ try{ await A.signOut(sa); }catch(e){} }
  }
  S.fb = {
    logout: () => A.signOut(auth),
    token: () => auth.currentUser.getIdToken(),
    storage: async () => { if(!M.st) M.st = await import(CDN + "firebase-storage.js"); return { S: M.st, st: M.st.getStorage(app) }; },
    savePay: async cfg => { try{ await db.doc("config/pay").set(cfg); }catch(e){ throw { msg: "Saqlanmadi. Firestore qoidalari yangilanganini tekshiring (config/pay)." }; } },
    setPaid: async (uid, until) => { try{ await db.doc("users/" + uid).update({ paidUntil: until, payReq: "" }); }catch(e){ throw { msg: "To'lov muddati saqlanmadi." }; } },
    setFree: async (uid, v) => { if(!isAdmin()) throw { msg: "Faqat admin" }; try{ await db.doc("users/" + uid).update({ free: !!v }); }catch(e){ throw { msg: "Saqlanmadi (firestore.rules?)" }; } },
    saveCenters: async cfg => { try{ await db.doc("config/centers").set(cfg); }catch(e){ throw { msg: "Saqlanmadi. firestore.rules yangilanganini tekshiring (config/centers)." }; } },
    payRequest: async () => { try{ await db.doc("users/" + S.uid).update({ payReq: new Date().toISOString() }); }catch(e){ throw { msg: "So'rov yuborilmadi. Birozdan keyin urinib ko'ring." }; } },
    createAccount: async ({ name, login, pass, role, groupId, centerId }) => {
      login = String(login).trim().toLowerCase(); name = String(name || "").trim();
      if(name.length < 2) throw { msg: "Ism familiyani kiriting." };
      if(!/^[a-z0-9._-]{3,30}$/.test(login)) throw { msg: "Login: 3–30 belgi, kichik lotin harf, raqam, nuqta yoki chiziq." };
      if(String(pass).length < 6) throw { msg: "Parol kamida 6 belgi bo'lsin." };
      if(!["student", "teacher", "subadmin"].includes(role)) throw { msg: "Noto'g'ri rol." };
      if(role !== "student" && !isAdmin()) throw { msg: "Xodim hisobini faqat admin yaratadi." };
      if(Object.values(S.people).some(p => p.login === login)) throw { msg: "Bu login band." };
      const g = groupId ? S.groups.find(x => x.id === groupId) : null;
      if(role === "student" && !isAdmin() && !g) throw { msg: "Avval guruhni tanlang." };
      const sa = secAuth(); let uid;
      try{ uid = (await A.createUserWithEmailAndPassword(sa, emailOf(login), pass)).user.uid; }
      catch(e){ throw { msg: e && e.code === "auth/email-already-in-use" ? "Bu login band." : e && e.code === "auth/weak-password" ? "Parol juda oddiy." : "Hisob yaratilmadi: " + ((e && e.code) || (e && e.message)) }; }
      finally{ try{ await A.signOut(sa); }catch(e){} }
      const createdBy = role === "student" && g ? g.teacherId : S.uid;
      try{
        const u0 = { name, login, role, createdBy, createdAt: new Date().toISOString() };
        if(centerId && role === "teacher" && isAdmin()) u0.centerId = String(centerId);
        if(role === "student" && S.pay && S.pay.on){ const d = new Date(); d.setDate(d.getDate() + (S.pay.trial >= 0 ? +S.pay.trial : 7)); u0.paidUntil = isoDay(d); }
        await db.doc("users/" + uid).set(u0);
        await db.doc("creds/" + uid).set({ login, pass, createdBy });
      }catch(e){ throw { msg: "Ruxsat yo'q yoki saqlanmadi. Firestore qoidalarini tekshiring." }; }
      if(g) await saveGroup({ ...g, members: { ...(g.members || {}), [uid]: true } });
      return uid;
    },
    changeMyPassword: async (cur, np) => {
      const u = auth.currentUser; if(!u) throw { msg: "Tizimga qayta kiring." };
      try{ await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, cur)); }
      catch(e){ throw { msg: /too-many/.test((e && e.code) || "") ? "Juda ko'p urinish. Birozdan keyin qayta urining." : "Hozirgi parol noto'g'ri." }; }
      try{ await A.updatePassword(u, np); }
      catch(e){ throw { msg: /weak-password/.test((e && e.code) || "") ? "Parol juda oddiy." : "Parol o'zgarmadi: " + ((e && e.code) || "") }; }
      // Ustoz/admin ro'yxatidagi nusxani yangilash (o'quvchi parolni unutsa, ustoz ko'ra oladi)
      try{ await db.doc("creds/" + S.uid).update({ pass: np }); }catch(e){ /* qoidalar yangilanmagan bo'lsa ham parol o'zgargan */ }
    },
    changePassword: async (uid, np) => {
      np = String(np).trim(); if(np.length < 6) throw { msg: "Parol kamida 6 belgi bo'lsin." };
      const c = S.creds[uid];
      await asUser(uid, user => A.updatePassword(user, np));
      try{ await db.doc("creds/" + uid).set({ ...c, pass: np }); }catch(e){ throw { msg: "Parol o'zgardi, lekin bazaga yozilmadi. Qayta urinib ko'ring." }; }
    },
    deleteAccount: async uid => {
      if(uid === S.uid) throw { msg: "O'z hisobingizni o'chira olmaysiz." };
      await asUser(uid, user => A.deleteUser(user));
      for(const g of S.groups){ if((g.members || {})[uid]){ const m = { ...g.members }; delete m[uid]; await saveGroup({ ...g, members: m }); } }
      for(const p of ["results/", "board/", "aiuse/", "creds/", "users/"]){ try{ await db.doc(p + uid).delete(); }catch(e){} }
    }
  };

  A.onAuthStateChanged(auth, async user => {
    teardown();
    if(user){ if(!busy) await onUser(user); return; }
    render(); document.body.classList.remove("stu", "running");
    $("#tabs").innerHTML = ""; $("#bottomnav").innerHTML = ""; $("#who").innerHTML = "";
    let done = true, err = null;
    try{ const s = await db.doc("config/setup").get(); done = s.exists; }catch(e){ err = e; }
    if(err){
      const c = String((err && err.code) || ""), m = String((err && err.message) || "");
      let why;
      if(/permission-denied|invalid_argument/.test(c)) why = `<b>Firestore qoidalari (Rules) Publish qilinmagan.</b><br>Firebase → Firestore Database → <b>Rules</b> yorlig'i → hamma matnni o'chirib, <code>firestore.rules</code> faylidagi matnni qo'ying → <b>Publish</b>.`;
      else if(/not-found|does not exist|NOT_FOUND/i.test(c + m)) why = `<b>Firestore bazasi yaratilmagan.</b><br>Firebase → Build → <b>Firestore Database</b> → <b>Create database</b> → Start in production mode → Enable. Keyin Rules ni ham Publish qiling.`;
      else if(/unavailable|offline/i.test(c + m)) why = `<b>Firestore bazasiga ulanib bo'lmadi.</b><br>Ko'pincha sababi: Firestore Database hali yaratilmagan. Firebase → Build → <b>Firestore Database</b> → <b>Create database</b>. Yaratilgan bo'lsa — internetni tekshiring.`;
      else why = `<b>Bazani o'qib bo'lmadi.</b><br>Xato: <code>${(c || m).replace(/[<>&]/g, "")}</code>`;
      showGate(`<h2>Firebase to'liq sozlanmagan</h2><p class="muted" style="margin:0">${why}</p>
        <button class="btn" id="gRetry">Qayta tekshirish</button>
        <button class="btn ghost" id="gLogin">Baribir login oynasiga o'tish</button>`);
      $("#gRetry").onclick = () => location.reload();
      $("#gLogin").onclick = () => loginView();
      return;
    }
    done ? loginView() : setupView();
  });
})();
