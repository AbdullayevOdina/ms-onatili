/* ============== ARENA: o'yinlar, ligalar, ⚡, jonli raqib, turnir, jonli efir, klanlar ============== */
const AR = {};
AR.day = () => Math.floor((Date.now() + 18e6) / 864e5);              // Toshkent kuni (rules: arDay())
AR.season = () => new Date(Date.now() + 18e6).toISOString().slice(0, 7);
AR.week = () => Math.floor((AR.day() + 3) / 7);
AR.dayStr = d => new Date(d * 864e5).toISOString().slice(0, 10);
const LEAGUES = [[0, "Bronza", "🥉"], [300, "Kumush", "🥈"], [800, "Oltin", "🥇"], [1600, "Platina", "💠"], [3000, "Olmos", "💎"]];
const leagueOf = xp => { let i = 0; LEAGUES.forEach((l, k) => { if(xp >= l[0]) i = k; }); return { i, name: LEAGUES[i][1], ic: LEAGUES[i][2], from: LEAGUES[i][0], next: (LEAGUES[i + 1] || [null])[0] }; };
const AR_DEF = { on: true, enFree: 5, enPro: 20, enMax: 40, win: 1, daily: 2, streak7: 5, x2: "", packs: "10:5000\n30:12000\n100:30000" };
/* ===== Avatarlar: rangli ilm ramzlari (o'z SVG chizmalari, tashqi shriftsiz). lv — ochiladigan liga (0..4), ch — chempionlarga ===== */
const AV_ICON = {
  grad: '<path d="M3 15l16-7 16 7-16 7z" fill="#fff" fill-opacity=".25"/><path d="M10 18v7c0 2 4 4 9 4s9-2 9-4v-7"/><path d="M35 15v8"/><circle cx="35" cy="25" r="1.6" fill="#FAC775" stroke="#FAC775"/>',
  books: '<rect x="7" y="9" width="7" height="21" rx="1" fill="#fff" fill-opacity=".25"/><rect x="15" y="7" width="7" height="23" rx="1"/><path d="M24 10l6-1.5 4.5 20-6 1.5z" fill="#FAC775" fill-opacity=".9"/><path d="M9.5 14h2M17.5 12h2"/>',
  idea: '<circle cx="19" cy="19" r="4" fill="#FAC775" stroke="#FAC775"/><path d="M19 6v4M19 28v4M6 19h4M28 19h4M10 10l3 3M25 25l3 3M28 10l-3 3M13 25l-3 3"/>',
  comp: '<circle cx="19" cy="8" r="2.5" fill="#fff"/><path d="M19 10.5L10 31M19 10.5L28 31M12.5 25h13"/><path d="M8 31h4M26 31h4" stroke="#FAC775"/>',
  tele: '<path d="M6 17l20-9 3 6-20 9z" fill="#fff" fill-opacity=".25"/><path d="M15 21l-4 11M17 20l4 12"/><circle cx="31" cy="7" r="1.3" fill="#FAC775" stroke="none"/><circle cx="33" cy="12" r="1" fill="#FAC775" stroke="none"/>',
  flask: '<path d="M15 6h8M16 6v9l-8 13c-1 2 0 4 2 4h18c2 0 3-2 2-4l-8-13V6"/><path d="M11 24h16l3 5c.5 1 0 1.5-1 1.5H9c-1 0-1.5-.5-1-1.5z" fill="#5DCAA5" stroke="none"/><circle cx="17" cy="27" r="1" fill="#fff" stroke="none"/><circle cx="22" cy="26" r="1.4" fill="#fff" stroke="none"/>',
  quill: '<path d="M27 6c-6 2-14 9-17 21l-2 5"/><path d="M27 6c-1 7-5 14-13 18" fill="#fff" fill-opacity=".25"/><path d="M14 24l-3-2"/><path d="M8 32h7" stroke="#FAC775"/>',
  globe: '<circle cx="19" cy="19" r="12" fill="#fff" fill-opacity=".15"/><ellipse cx="19" cy="19" rx="5" ry="12"/><path d="M7 19h24M9 13h20M9 25h20"/>',
  atom: '<ellipse cx="19" cy="19" rx="13" ry="5"/><ellipse cx="19" cy="19" rx="13" ry="5" transform="rotate(60 19 19)"/><ellipse cx="19" cy="19" rx="13" ry="5" transform="rotate(-60 19 19)"/><circle cx="19" cy="19" r="2.8" fill="#FAC775" stroke="none"/>',
  dna: '<path d="M13 1c0 9 12 9 12 18s-12 9-12 18"/><path d="M25 1c0 9-12 9-12 18s12 9 12 18" stroke="#FAC775"/><path d="M15 5h8M14 11h10M14 27h10M15 33h8"/>',
  planet: '<circle cx="19" cy="19" r="8" fill="#EF9F27" stroke="#FAC775"/><ellipse cx="19" cy="19" rx="15" ry="5" transform="rotate(-20 19 19)"/><circle cx="31" cy="10" r="1.3" fill="#fff" stroke="none"/>',
  acad: '<path d="M19 5l3.6 8.4 9 .8-6.8 6 2 8.8L19 24.4 11.2 29l2-8.8-6.8-6 9-.8z" fill="#FAC775" fill-opacity=".35" stroke="#FAC775"/><circle cx="19" cy="17" r="2" fill="#fff" stroke="none"/>'
};
const AVATARS = [
  { id: "grad", n: "Bitiruvchi", bg: "#185FA5", ring: "#B5D4F4", lv: 0 }, { id: "books", n: "Kitoblar", bg: "#0F6E56", ring: "#9FE1CB", lv: 0 },
  { id: "idea", n: "G'oya", bg: "#993C1D", ring: "#F5C4B3", lv: 0 }, { id: "comp", n: "Sirkul", bg: "#534AB7", ring: "#CECBF6", lv: 0 },
  { id: "tele", n: "Teleskop", bg: "#0C447C", ring: "#85B7EB", lv: 1 }, { id: "flask", n: "Kolba", bg: "#085041", ring: "#5DCAA5", lv: 1 },
  { id: "quill", n: "Pero", bg: "#72243E", ring: "#F4C0D1", lv: 1 }, { id: "globe", n: "Globus", bg: "#3B6D11", ring: "#C0DD97", lv: 1 },
  { id: "atom", n: "Atom", bg: "#26215C", ring: "#FAC775", lv: 2 }, { id: "dna", n: "DNK", bg: "#04342C", ring: "#FAC775", lv: 3 },
  { id: "planet", n: "Sayyora", bg: "#412402", ring: "#FAC775", lv: 4 }, { id: "acad", n: "Akademik", bg: "#2C2C2A", ring: "#FAC775", lv: 4, ch: true }
];
// Eski emoji avatarlar → yangi ramzlar
const AV_LEGACY = { "🦊": "grad", "🐼": "books", "🐯": "idea", "🦁": "comp", "🐉": "tele", "🦄": "flask", "🚀": "atom", "👑": "acad" };
const avId = v => { v = AV_LEGACY[v] || v; return AVATARS.some(a => a.id === v) ? v : "grad"; };
const avMeta = v => AVATARS.find(a => a.id === avId(v));
function avSvg(v){ const a = avMeta(v);
  return `<svg viewBox="0 0 68 68" xmlns="http://www.w3.org/2000/svg" aria-label="${a.n}"><circle cx="34" cy="34" r="32" fill="${a.bg}" stroke="${a.ring}" stroke-width="4"/><circle cx="34" cy="34" r="27" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.5"/><g transform="translate(15 15)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${AV_ICON[a.id]}</g></svg>`; }
const avHtml = (v, cls) => `<span class="avi ${cls || ""}">${avSvg(v)}</span>`;
const avUnlocked = (a, L) => a.ch ? (L >= 4 || (((S.arCfg || {}).champ || {}).list || []).some(x => x.uid === S.uid)) : a.lv <= L;
const FRAMES = [["", "Oddiy"], ["fr-s", "Kumush"], ["fr-g", "Oltin"], ["fr-p", "Platina"], ["fr-d", "Olmos"]];
const AR_BADGES = [
  ["first", "🎮", "Birinchi o'yin", "1 ta o'yin", a => a.games >= 1], ["win1", "🏅", "Birinchi g'alaba", "1 g'alaba", a => a.wins >= 1],
  ["win10", "⚔️", "Jangchi", "10 ta g'alaba", a => a.wins >= 10], ["win50", "🏆", "Chempion", "50 ta g'alaba", a => a.wins >= 50],
  ["g25", "🕹", "Faol o'yinchi", "25 ta o'yin", a => a.games >= 25], ["perf", "💯", "Mukammal", "Xatosiz o'yin", a => (a.perfect || 0) >= 1],
  ["perf5", "🎯", "Aniq mergan", "5 ta xatosiz o'yin", a => (a.perfect || 0) >= 5], ["st3", "🔥", "Olov", "3 kun ketma-ket", a => (a.best || 0) >= 3],
  ["st7", "🌋", "Vulqon", "7 kun ketma-ket", a => (a.best || 0) >= 7], ["st30", "☄️", "Komet", "30 kun ketma-ket", a => (a.best || 0) >= 30],
  ["d7", "📅", "Kunlik ustoz", "7 ta kunlik savol", a => (a.dailyN || 0) >= 7], ["lg1", "🥈", "Kumush liga", "Kumush ligaga chiqing", a => leagueOf(a.sxp || 0).i >= 1 || (a.topL || 0) >= 1],
  ["lg2", "🥇", "Oltin liga", "Oltin ligaga chiqing", a => leagueOf(a.sxp || 0).i >= 2 || (a.topL || 0) >= 2], ["master", "🧠", "Mavzu ustasi", "Mavzuda 90% (10+ savol)", a => masterTopics(a).length >= 1],
  ["clan", "🛡", "Klan a'zosi", "Klanga qo'shiling", a => !!a.clan]];
const masterTopics = a => Object.entries(a.mt || {}).filter(([, v]) => v[1] >= 10 && v[0] / v[1] >= 0.9).map(([k]) => k);
S.ar = null; S.arCfg = { ...AR_DEF }; S.arAll = null; S.arAllAt = 0; S.clans = []; S.arTours = []; S.arTasks = []; S.arInvite = null; S.arGame = null; S.arTab = "play"; S.arBoard = "league";
const arCfg = () => ({ ...AR_DEF, ...(S.arCfg || {}) });
const plansCfg = () => ({ on: false, free: { n: 3, ai: 5 }, pro: { price: "", ai: 15 }, max: { price: "", ai: 40 }, ...(S.plans || {}) });
function tierOf(uid){
  const p = S.people[uid] || (uid === S.uid ? S.profile : null) || {};
  const okPlan = p.planUntil && p.planUntil >= isoDay(new Date());
  if(p.plan === "max" && okPlan) return "max";
  if(p.plan === "pro" && okPlan) return "pro";
  if(p.open) return "free";
  if(!payOn() && !plansCfg().on) return "pro";
  if(typeof userFree === "function" && userFree(uid)) return "pro";
  const st = paidState(p); return st.has && !st.expired ? "pro" : (plansCfg().on ? "free" : "pro");
}
const enCap = uid => { const c = arCfg(), t = tierOf(uid); return Math.max(1, Math.min(40, t === "max" ? +c.enMax : t === "pro" ? +c.enPro : +c.enFree || 5)); };
const isX2 = () => String(arCfg().x2 || "").split(/[\s,]+/).includes(AR.dayStr(AR.day()));

/* ----- o'z hujjatim ----- */
function arBlank(){ return { name: (S.profile && S.profile.name) || "", xp: 0, sxp: 0, season: AR.season(), en: enCap(S.uid), enDay: AR.day(), sDay: 0, streak: 0, best: 0, dailyN: 0, games: 0, wins: 0, perfect: 0, open: false, gid: "", av: "🦊", fr: "", ti: "", clan: null, grp: "", cen: "", mt: {}, rep: {}, q: {}, w: {}, wk: {}, last: null, cc: 0, tc: 0 }; }
async function arSave(next){ try{ await S.db.doc("arena/" + S.uid).set(next); S.ar = next; return true; }catch(e){ toast("Saqlanmadi: " + ((e && (e.code || e.message)) || "xato")); return false; } }
async function arEnsure(){
  if(!S.ar) return false;
  let a = { ...S.ar }, ch = false;
  if(a.season !== AR.season()){ a.last = { season: a.season, sxp: a.sxp || 0, league: leagueOf(a.sxp || 0).name }; if(a.sxp > 0){ const h = { ...(a.hist || {}) }; h[a.season] = { sxp: a.sxp || 0, league: leagueOf(a.sxp || 0).name, games: a.games || 0 }; const ks = Object.keys(h).sort(); while(ks.length > 24) delete h[ks.shift()]; a.hist = h; } a.season = AR.season(); a.sxp = 0; ch = true; }
  const g = myGroups()[0]; const grp = g ? g.id : "", cen = g && g.centerId ? g.centerId : "";
  if(a.grp !== grp || a.cen !== cen || a.name !== ((S.profile && S.profile.name) || a.name)){ a.grp = grp; a.cen = cen; a.name = (S.profile && S.profile.name) || a.name; ch = true; }
  if(ch && !(await arSave(a))) return false;
  if(a.enDay !== AR.day()){ const b = { ...a, enDay: AR.day(), en: Math.max(a.en, enCap(S.uid)) }; if(b.en > 40) b.en = a.en; await arSave(b); }
  return true;
}
/* ----- savollar banki: mavzular JSON (mcq + yozma) ----- */
const qid = (tid, k) => tid + ":" + k;
async function arQuestion(id){
  const [tid, k] = id.split(":"); if(tid === "my"){ const q = (S.arMyQ || []).find(x => x.id === k) || (await S.db.doc("arenaQ/" + k).get()).data(); return q ? { id, tid: q.topic || "", q: q.q, o: q.o, a: q.a, s: q.s || "", kind: "mc" } : null; }
  const d = await loadTopic(tid); if(!d) return null;
  if(k[0] === "o"){ const x = (d.open || [])[+k.slice(1)]; return x ? { id, tid, q: x.q, ans: x.a, s: x.s || "", kind: "open" } : null; }
  const x = (d.mcq || [])[+k]; return x ? { id, tid, q: x.q, o: x.o, a: x.a, s: x.s || "", kind: "mc" } : null;
}
function rng(seed){ let s = 0; for(const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) | 0; return () => { s = (s * 1103515245 + 12345) | 0; return ((s >>> 16) & 0x7fff) / 32768; }; }
function shuffle(a, seed){ const r = rng(seed), b = a.slice(); for(let i = b.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function arPools(){
  const acc = accessInfo(), P = myPass(), atts = S.me.attempts || [];
  const open = TOPICS.filter(t => acc.all || acc.ok.has(t.id)).map(t => t.id);
  const passed = open.filter(id => topicPassed(id, P, atts));
  return { open, passed };
}
async function arPick(topics, n, seed, openShare){
  const ids = []; const ts = shuffle(topics, seed + "t");
  for(let i = 0; ids.length < n * 3 && i < ts.length * 3; i++){ const tid = ts[i % ts.length]; const d = await loadTopic(tid).catch(() => null); if(!d) continue;
    const r = rng(seed + tid + i); const useOpen = openShare && r() < openShare && (d.open || []).length;
    const k = useOpen ? "o" + Math.floor(r() * d.open.length) : String(Math.floor(r() * (d.mcq || []).length)); const id = qid(tid, k); if(!ids.includes(id)) ids.push(id); }
  return shuffle(ids, seed).slice(0, n);
}
function weakTopic(){ const { open } = arPools(); const st = statsOf(S.me.attempts || []).list.filter(x => open.includes(x.id) && x.p < 80); return st[0] || null; }

/* ============== O'YIN DVIGATELI ============== */
// mode: duel (bot) | live (jonli raqib, xona) | blitz | surv | prac | rep | daily | task | mini | tour | room
const AR_MODES = { duel: { t: "🤖 Bot bilan duel", n: 7, per: 25, rated: true }, live: { t: "⚔️ Jonli duel", n: 7, per: 25, rated: true }, blitz: { t: "⚡ Blits · 60 soniya", n: 40, total: 60, rated: true },
  surv: { t: "💀 Omon qolish", n: 60, per: 30, lives: 3, rated: true }, prac: { t: "🏋️ Mashq", n: 10, per: 0 }, rep: { t: "🧠 Takrorlash", n: 10, per: 0 }, daily: { t: "📅 Kunlik savol", n: 1, per: 0 },
  task: { t: "🎟 Arena vazifasi", n: 10, per: 30 }, mini: { t: "📺 Mini-quiz · 3 daqiqa", n: 30, total: 180 }, tour: { t: "🏁 Turnir", n: 15, per: 30 }, room: { t: "🔑 Xona o'yini", n: 10, per: 25 } };
async function arStart(mode, opt = {}){
  const M = AR_MODES[mode]; if(!M) return;
  if(S.arGame && !S.arGame.done) return toast("Avval joriy o'yinni tugating");
  const pools = arPools();
  if(M.rated){
    if(!pools.passed.length) return openModal(`<h2>📖 Avval dars</h2><p>Reytingli o'yinlar faqat <b>o'zlashtirgan mavzularingiz</b> savollari bilan o'ynaladi. Hozircha birorta mavzuni o'zlashtirmagansiz.</p><p class="muted">Mashq rejimi ochiq — u bepul va XP bermaydi.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" id="x1">Yopish</button><button class="btn" id="x2">📚 Darslarga</button></div>`, r => { r.querySelector("#x1").onclick = closeModal; r.querySelector("#x2").onclick = () => { closeModal(); go("mavzu"); }; });
    if((S.ar.en || 0) < 1) return openModal(`<h2>⚡ Chaqmoq tugadi</h2><p>Ertaga yana ${enCap(S.uid)} ⚡ beriladi. Hozir <b>Mashq</b>, <b>Takrorlash</b> yoki <b>Kunlik savol</b> bilan shug'ullanishingiz mumkin.</p>${arPacksHtml()}<div class="row" style="justify-content:flex-end"><button class="btn" id="x1">Yopish</button></div>`, r => { r.querySelector("#x1").onclick = closeModal; bindTgPay(r); });
  }
  const seed = opt.seed || (S.uid + Date.now());
  let ids = opt.ids;
  if(!ids){
    const src = mode === "rep" ? null : opt.topics || (mode === "mini" ? [opt.topic] : M.rated ? pools.passed : pools.open);
    if(mode === "rep"){ ids = Object.entries(S.ar.rep || {}).filter(([, v]) => v.d <= AR.day()).map(([k]) => k).slice(0, M.n); if(!ids.length) return toast("Bugun takrorlanadigan savol yo'q 👍"); }
    else { if(!src || !src.length) return toast("Ochiq mavzu yo'q"); toast("Savollar tayyorlanmoqda…", 1500); ids = await arPick(src, M.n, seed, mode === "surv" || mode === "prac" ? 0.2 : 0); }
  }
  if(!ids.length) return toast("Savol topilmadi");
  const g = { mode, M, ids, seed, i: 0, ans: [], score: 0, correct: 0, lives: M.lives || 0, start: Date.now(), qStart: Date.now(), fast: 0, done: false, room: opt.room || null, opp: opt.opp || null, rated: !!M.rated, task: opt.task || null, tour: opt.tour || null, gid: "" };
  if(g.rated){ // 1 ⚡ — faqat o'yin boshida, bir marta (rules ham tekshiradi)
    g.gid = "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const a = { ...S.ar, games: (S.ar.games || 0) + 1, en: S.ar.en - 1, open: true, gid: g.gid };
    if(!(await arSave(a))) return toast("O'yin boshlanmadi. Boshqa oynada o'yin ochiq bo'lishi mumkin — sahifani yangilang.");
  }
  if(mode === "duel") g.opp = { name: "🤖 Bot", bot: true, acc: [0.55, 0.62, 0.7, 0.77, 0.84][leagueOf(S.ar.sxp || 0).i], score: 0, i: 0 };
  S.arGame = g; arPersist(); S.view = "arena-game"; arTick(); render(); window.scrollTo(0, 0);
}
function arPersist(){ try{ const g = S.arGame; if(g && !g.done && g.rated) localStorage.setItem("ms-arena-" + S.uid, JSON.stringify({ ...g, M: undefined })); else localStorage.removeItem("ms-arena-" + S.uid); }catch(e){} }
function arResume(){ // sahifa yangilansa — o'sha o'yin davom etadi, ⚡ qayta ayrilmaydi
  try{ const g = JSON.parse(localStorage.getItem("ms-arena-" + S.uid) || "null"); if(!g || !S.ar || !S.ar.open || g.gid !== S.ar.gid || g.done) return false;
    g.M = AR_MODES[g.mode]; g.qStart = Date.now(); S.arGame = g; S.view = "arena-game"; arTick(); return true; }catch(e){ return false; }
}
let arTimer = null;
function arTick(){ clearInterval(arTimer); arTimer = setInterval(() => { const g = S.arGame; if(!g || g.done){ clearInterval(arTimer); return; }
  if(g.paused) return; const el = $("#arClock"); const left = arLeft(g);
  if(el) el.textContent = left == null ? "" : Math.max(0, Math.ceil(left)) + " s";
  if(g.opp && g.opp.bot) arBotStep(g);
  if(left != null && left <= 0){ if(g.M.total) arFinish(); else if(!g.fb) arAnswer(null); }
}, 250); }
function arLeft(g){ if(g.M.total) return g.M.total - ((Date.now() - g.start - (g.pausedMs || 0)) / 1000); if(g.M.per) return g.fb ? null : g.M.per - (Date.now() - g.qStart) / 1000; return null; }
function arBotStep(g){ const o = g.opp; if(o.i >= g.ids.length) return; const due = (o.nextAt = o.nextAt || Date.now() + 4000 + Math.random() * 9000);
  if(Date.now() >= due){ if(Math.random() < o.acc) o.score += 10 + Math.floor(Math.random() * 4); o.i++; o.nextAt = Date.now() + 4000 + Math.random() * 9000; const e = $("#arOpp"); if(e) e.innerHTML = arOppHtml(g); } }
const arOppHtml = g => g.opp ? `<b>${esc(g.opp.name)}</b> ${g.opp.score} <small class="muted">(${Math.min(g.opp.i, g.ids.length)}/${g.ids.length})</small>` : "";
async function renderArenaGame(){
  const g = S.arGame; if(!g){ S.view = "home"; return render(); }
  if(g.done) return renderArenaEnd();
  const q = g.cur && g.cur.id === g.ids[g.i] ? g.cur : (g.cur = await arQuestion(g.ids[g.i]).catch(() => null));
  if(!q){ g.i++; if(g.i >= g.ids.length) return arFinish(); return renderArenaGame(); }
  const opts = q.kind === "mc" ? shuffle(q.o.map((t, k) => ({ t, k })), g.seed + S.uid + q.id) : null;
  const f = g.fb;
  main.innerHTML = `<div class="card argame"><div class="arhead"><b>${g.M.t}</b><span class="pill">${g.M.total ? "" : (g.i + 1) + " / " + g.ids.length}</span>${g.lives ? `<span>${"❤️".repeat(g.lives)}</span>` : ""}<span class="arclock" id="arClock"></span><span class="pill gold">⭐ ${g.score}</span>${g.opp ? `<span id="arOpp" class="aropp">${arOppHtml(g)}</span>` : ""}</div>
    <div class="arq">${q.q}</div>
    ${q.kind === "mc" ? `<div class="aropts">${opts.map((o, j) => `<button class="aropt ${f ? (o.k === q.a ? "ok" : f.pick === o.k ? "bad" : "") : ""}" data-k="${o.k}" ${f ? "disabled" : ""}><span>${"ABCD"[j]}</span><div>${o.t}</div></button>`).join("")}</div>`
      : `<div class="row" style="gap:8px"><input class="inp" id="arIn" placeholder="Javobni yozing" ${f ? "disabled" : ""} value="${f ? esc(f.given || "") : ""}" style="flex:1"><button class="btn" id="arSend" ${f ? "disabled" : ""}>Javob</button></div>`}
    ${f ? `<div class="arfb ${f.ok ? "ok" : "bad"}"><b>${f.ok ? "✓ To'g'ri!" + (f.bonus ? " +" + f.bonus + " tezlik" : "") : f.given == null ? "⏰ Vaqt tugadi" : "✗ Noto'g'ri"}</b>${!f.ok ? `<div class="muted">To'g'ri javob: <b>${q.kind === "mc" ? q.o[q.a] : esc((q.ans || [])[0] || "")}</b></div>` : ""}
      ${q.s ? `<div class="arsol">${q.s}</div>` : ""}${!f.ok ? `<div class="row" style="gap:6px;margin-top:8px">${q.tid && TOPICS.some(t => t.id === q.tid) ? `<button class="btn ghost sm" id="arLesson">📖 Darsni ochish</button>` : ""}<button class="btn ghost sm" id="arWhy">💡 Nima uchun?</button></div><div id="arWhyBox"></div>` : ""}
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="arNext">${g.i + 1 >= g.ids.length || (g.lives === 0 && g.M.lives) ? "Yakunlash" : "Keyingi ›"}</button></div></div>` : ""}
    <div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn ghost sm" id="arQuit">✕ Chiqish</button>${g.fast >= 3 ? `<span class="pill bad">⏳ Shoshilmang — o'ylab javob bering</span>` : `<span class="muted" style="font-size:.8rem">To'g'ri javob tezlikdan muhim: tezlik bonusi faqat to'g'ri javobga.</span>`}</div></div>`;
  typeset(main);
  main.querySelectorAll("[data-k]").forEach(b => b.onclick = () => arAnswer(+b.dataset.k));
  const s = $("#arSend"), inp = $("#arIn"); if(s){ s.onclick = () => arAnswer(inp.value); inp.onkeydown = e => { if(e.key === "Enter") arAnswer(inp.value); }; if(!f) inp.focus(); }
  const n = $("#arNext"); if(n) n.onclick = () => { g.fb = null; g.cur = null; if(g.paused){ g.pausedMs = (g.pausedMs || 0) + (Date.now() - g.paused); g.paused = 0; } g.i++; g.qStart = Date.now(); if(g.i >= g.ids.length || (g.M.lives && g.lives <= 0)) arFinish(); else { arPersist(); renderArenaGame(); } };
  const l = $("#arLesson"); if(l) l.onclick = () => { S.topic = q.tid; S.view = "topic"; S.sub = "nazariya"; S.tab = "mavzu"; S.arReturn = true; render(); };
  const w = $("#arWhy"); if(w) w.onclick = async () => { w.disabled = true; const box = $("#arWhyBox"); box.innerHTML = `<p class="muted">AI tushuntirmoqda…</p>`;
    try{ const r = await aiCall({ max: 700, system: "Sen sabrli ona tili va adabiyot o'qituvchisisan. O'zbek tilida, qisqa va tushunarli yoz.", prompt: `Savol: ${q.q}\nTo'g'ri javob: ${q.kind === "mc" ? q.o[q.a] : (q.ans || [])[0]}\nO'quvchi javobi: ${f.given ?? "javob bermadi"}\nO'quvchi nega xato qilgan bo'lishi mumkinligini va to'g'ri javobning qoidasini (yoki asardagi dalilini) 4–6 jumlada tushuntir.` });
      box.innerHTML = `<div class="arsol">${esc(r.text || "").replace(/\n/g, "<br>")}</div>`; typeset(box); }catch(e){ box.innerHTML = `<p class="muted">${esc((e && e.msg) || "AI hozir ishlamayapti")}</p>`; } };
  $("#arQuit").onclick = () => openConfirm(g.rated ? "O'yindan chiqasizmi? Sarflangan ⚡ qaytarilmaydi." : "O'yindan chiqasizmi?", () => { arFinish(true); });
}
async function arAnswer(v){
  const g = S.arGame; if(!g || g.fb || g.done) return; const q = g.cur; if(!q) return;
  const t = (Date.now() - g.qStart) / 1000;
  const ok = v == null ? false : q.kind === "mc" ? v === q.a : checkOpen(String(v), q.ans || []);
  let bonus = 0;
  if(ok){ if(t >= 1.5 && g.fast < 3) bonus = Math.max(0, 5 - Math.floor(t / 4)); g.score += 10 + bonus; g.correct++; }
  g.fast = v != null && t < 1.5 ? g.fast + 1 : 0;
  if(!ok && g.M.lives) g.lives--;
  g.ans.push({ id: q.id, ok, t: Math.round(t) });
  g.fb = { ok, bonus, pick: q.kind === "mc" ? v : null, given: v == null ? null : String(v) };
  // aqlli takrorlash: xato → 1 kun, to'g'ri takror → 3, 7 kun, keyin chiqadi
  const rep = { ...(S.ar.rep || {}) }, r0 = rep[q.id];
  if(!ok) rep[q.id] = { d: AR.day() + 1, s: 0 }; else if(r0){ const s = r0.s + 1; if(s >= 3) delete rep[q.id]; else rep[q.id] = { d: AR.day() + [1, 3, 7][s], s }; }
  S.ar.rep = Object.fromEntries(Object.entries(rep).slice(-200));
  const mt = { ...(S.ar.mt || {}) }; if(q.tid){ const m = mt[q.tid] || [0, 0]; mt[q.tid] = [m[0] + (ok ? 1 : 0), m[1] + 1]; } S.ar.mt = mt;
  if(g.room) arRoomPush(g);
  if(g.M.total && !ok){ g.paused = Date.now(); } // blits/mini: xato izohini o'qish vaqtida soat to'xtaydi
  if(g.M.total && ok){ g.fb = null; g.cur = null; g.i++; g.qStart = Date.now(); if(g.i >= g.ids.length) return arFinish(); arPersist(); return renderArenaGame(); }
  arPersist(); renderArenaGame();
}
async function arFinish(quit){
  const g = S.arGame; if(!g || g.done) return; g.done = true; clearInterval(arTimer);
  const n = g.ans.length, perfect = n >= 5 && g.correct === n;
  let win = null; if(g.opp){ const os = g.opp.bot ? g.opp.score : ((g.opp.live || {}).score || 0); win = g.score > os ? true : g.score < os ? false : null; }
  let xp = 0;
  if(g.rated && !quit){ xp = g.score + (win ? 20 : 0) + (perfect ? 10 : 0); if(isX2()) xp *= 2; }
  // kunlik/haftalik vazifalar
  const a = { ...S.ar }, d = AR.day(), wk = AR.week();
  const q = a.q && a.q.d === d ? { ...a.q } : { d, g: 0, c: 0, done: {} }; q.g++; q.c += g.correct;
  const w = a.w && a.w.w === wk ? { ...a.w } : { w: wk, g: 0, c: 0, wins: 0, days: [], done: {} }; w.g++; w.c += g.correct; if(win) w.wins++; if(!w.days.includes(d)) w.days = [...w.days, d];
  let qx = 0; const qd = { ...(q.done || {}) }, wd = { ...(w.done || {}) };
  if(q.g >= 3 && !qd.g3){ qd.g3 = 1; qx += 15; } if(q.c >= 15 && !qd.c15){ qd.c15 = 1; qx += 15; }
  if(w.wins >= 10 && !wd.w10){ wd.w10 = 1; qx += 50; } if(w.c >= 100 && !wd.c100){ wd.c100 = 1; qx += 50; } if(w.days.length >= 5 && !wd.d5){ wd.d5 = 1; qx += 40; }
  q.done = qd; w.done = wd; a.q = q; a.w = w;
  // haftalik o'sish uchun statistika
  const wkS = { ...(a.wk || {}) }; const cur = wkS[wk] || [0, 0, 0]; wkS[wk] = [cur[0] + g.correct, cur[1] + n, cur[2] + xp + (g.rated ? qx : 0)]; a.wk = Object.fromEntries(Object.entries(wkS).slice(-6));
  a.cc = (a.cc || 0) + g.correct; a.tc = (a.tc || 0) + n;
  if(g.rated){
    const add = Math.min(300, xp + (quit ? 0 : qx));
    a.xp = (a.xp || 0) + add; a.sxp = (a.sxp || 0) + add; a.open = false;
    if(win && !quit){ a.wins = (a.wins || 0) + 1; a.en = Math.min(a.en + (+arCfg().win || 0), 200); }
    if(perfect && !quit) a.perfect = (a.perfect || 0) + 1;
    a.topL = Math.max(a.topL || 0, leagueOf(a.sxp).i);
    g.xp = add;
  }
  if(g.task) a.tasks = { ...(a.tasks || {}), [g.task]: { c: g.correct, n, at: new Date().toISOString() } };
  await arSave(a);
  if(g.tour) try{ await S.db.doc("arenaTourRes/" + g.tour + "_" + S.uid).set({ uid: S.uid, tid: g.tour, name: S.ar.name, grp: S.ar.grp || "", score: g.score, c: g.correct, n, ans: g.ans.map(x => x.ok ? 1 : 0), t: Math.round((Date.now() - g.start) / 1000), at: new Date().toISOString() }); }catch(e){ toast("Turnir natijasi saqlanmadi"); }
  if(g.room) arRoomPush(g, true);
  g.win = win; g.perfect = perfect; arPersist(); try{ localStorage.removeItem("ms-arena-" + S.uid); }catch(e){}
  if(quit){ S.arGame = null; S.view = "home"; render(); return; }
  renderArenaEnd();
}
function renderArenaEnd(){
  const g = S.arGame; const n = g.ans.length;
  main.innerHTML = `<div class="card argame center"><div style="font-size:3rem">${g.win === true ? "🏆" : g.win === false ? "💪" : g.perfect ? "💯" : "🎉"}</div>
    <h2 style="margin:4px 0">${g.win === true ? "G'alaba!" : g.win === false ? "Bu safar raqib kuchli chiqdi" : g.opp ? "Durang" : "O'yin tugadi"}</h2>
    <p class="muted">${g.M.t} · ${g.correct} / ${n} to'g'ri · ⭐ ${g.score}${g.opp ? ` · raqib: ${g.opp.bot ? g.opp.score : (g.opp.live || {}).score || 0}` : ""}</p>
    ${g.rated ? `<p><span class="pill gold">+${g.xp || 0} XP</span>${g.win ? ` <span class="pill">+${arCfg().win} ⚡</span>` : ""}${isX2() ? ` <span class="pill">2× XP kuni</span>` : ""}</p>` : `<p class="muted">Bu rejim XP bermaydi — bilimni mustahkamlash uchun.</p>`}
    ${g.room ? `<div class="reacts">${["👏", "🔥", "😮", "😂", "🤝"].map(e => `<button class="chip" data-react="${e}">${e}</button>`).join("")}</div><div id="roomEnd"></div>` : ""}
    ${g.ans.some(x => !x.ok) ? `<p class="muted" style="font-size:.85rem">❗ Xato qilgan ${g.ans.filter(x => !x.ok).length} ta savolingiz «🧠 Takrorlash» ga qo'shildi (1, 3 va 7 kundan keyin qaytadi).</p>` : ""}
    <div class="row" style="justify-content:center;gap:8px"><button class="btn" id="arAgain">Yana o'ynash</button><button class="btn ghost" id="arHome">Arenaga qaytish</button></div></div>`;
  $("#arHome").onclick = () => { S.arGame = null; S.view = "home"; render(); };
  $("#arAgain").onclick = () => { const m = g.mode; S.arGame = null; S.view = "home"; if(["duel", "blitz", "surv", "prac"].includes(m)) arStart(m); else render(); };
  main.querySelectorAll("[data-react]").forEach(b => b.onclick = () => { S.db.doc("arenaRoom/" + g.room).update({ ["react." + S.uid]: b.dataset.react }).catch(() => {}); toast(b.dataset.react); });
  if(g.room) arRoomWatch(g.room, true);
}

/* ----- xonalar: jonli raqib, kod bilan xona, taklif ----- */
function arRoomPush(g, fin){ const me = { name: S.ar.name, score: g.score, i: g.ans.length, c: g.correct, done: !!fin || g.done, av: avId(S.ar.av) };
  S.db.doc("arenaRoom/" + g.room).update({ ["players." + S.uid]: me }).catch(() => {}); }
let roomUnsub = null;
function arRoomWatch(code, endView){
  if(roomUnsub) roomUnsub(); roomUnsub = S.db.doc("arenaRoom/" + code).onSnapshot(s => { if(!s.exists) return; const r = s.data(); S.arRoom = { id: code, ...r };
    const g = S.arGame;
    if(g && g.room === code && g.opp && !g.opp.bot){ const oid = Object.keys(r.players || {}).find(id => id !== S.uid); g.opp.live = (r.players || {})[oid] || {}; g.opp.score = g.opp.live.score || 0; g.opp.i = g.opp.live.i || 0; g.opp.name = g.opp.live.name || g.opp.name; const e = $("#arOpp"); if(e) e.innerHTML = arOppHtml(g); }
    if(endView){ const el = $("#roomEnd"); if(el) el.innerHTML = arRoomBoard(r); }
    if(S.view === "arena-room") renderArenaRoom();
    if(S.view === "arena-live" && S.liveId === code) renderLiveHost();
    if(r.mode !== "live" && !g && r.state === "run" && (r.players || {})[S.uid] && S.view === "arena-room") arStart(r.mode === "duel" ? "live" : "room", { ids: r.qs, seed: r.seed, room: code, opp: r.mode === "duel" ? { name: "Raqib", live: {} } : null });
  }, () => {});
}
const arRoomBoard = r => { const ps = Object.entries(r.players || {}).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));
  return `<div class="roomboard">${ps.map(([id, p], i) => `<div class="${id === S.uid ? "me" : ""}"><span>${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span> ${avHtml(p.av, "xs")} <b>${esc(p.name || "")}</b> <span class="muted">${p.done ? "✓" : (p.i || 0) + " savol"}</span> <b style="margin-left:auto">${p.score || 0}</b> ${(r.react || {})[id] ? `<span>${(r.react || {})[id]}</span>` : ""}</div>`).join("")}</div>`; };
async function arCreateRoom(mode, opt = {}){
  const code = String(1000 + Math.floor(Math.random() * 9000)) + (opt.duel ? "d" : "");
  const pools = arPools(); const src = opt.topics || (mode === "duel" ? pools.passed : pools.open);
  if(!src.length) return toast(mode === "duel" ? "Avval kamida bitta mavzuni o'zlashtiring" : "Ochiq mavzu yo'q");
  const seed = code + Date.now(); const qs = opt.ids || await arPick(src, mode === "duel" ? 7 : (opt.n || 10), seed, 0);
  const r = { host: S.uid, hostName: S.ar.name, mode, state: "wait", qs, seed, created: new Date().toISOString(), players: { [S.uid]: { name: S.ar.name, score: 0, i: 0, av: avId(S.ar.av) } }, react: {} };
  try{ await S.db.doc("arenaRoom/" + code).set(r); }catch(e){ toast("Xona ochilmadi (firestore.rules?)"); return null; }
  S.arRoomId = code; S.view = "arena-room"; arRoomWatch(code); render(); return code;
}
async function arJoinRoom(code){
  code = String(code || "").trim(); if(!/^\d{4}d?$/.test(code)) return toast("4 xonali kodni kiriting");
  const s = await S.db.doc("arenaRoom/" + code).get().catch(() => null); if(!s || !s.exists) return toast("Bunday xona yo'q");
  const r = s.data(); if(r.state !== "wait" && !(r.players || {})[S.uid]) return toast("O'yin allaqachon boshlangan");
  await S.db.doc("arenaRoom/" + code).update({ ["players." + S.uid]: { name: S.ar.name, score: 0, i: 0, av: avId(S.ar.av) } }).catch(() => toast("Qo'shilib bo'lmadi"));
  S.arRoomId = code; S.view = "arena-room"; arRoomWatch(code); render();
}
function renderArenaRoom(){
  const r = S.arRoom; if(!r){ main.innerHTML = `<div class="card"><p class="muted">Xona yuklanmoqda…</p></div>`; return; }
  if(r.mode === "live") return renderLivePlayer(r);
  const host = r.host === S.uid, n = Object.keys(r.players || {}).length;
  main.innerHTML = `<div class="card center"><h2 style="margin:0">${r.mode === "duel" ? "⚔️ Duel" : "🔑 Xona"} <span class="code" style="font-size:1.4rem">${esc(r.id)}</span></h2>
    <p class="muted">${r.state === "wait" ? (host ? "Do'stlaringiz shu kod bilan kiradi. Hamma kirgach «Boshlash» ni bosing." : "Xona egasi o'yinni boshlashini kuting…") : r.state === "run" ? "O'yin ketmoqda" : "O'yin tugagan"}</p>
    ${arRoomBoard(r)}<div class="row" style="justify-content:center;gap:8px;margin-top:10px">${host && r.state === "wait" ? `<button class="btn" id="rmGo" ${n < 2 ? "disabled" : ""}>▶ Boshlash (${n})</button>` : ""}${host && r.state === "wait" && r.mode === "duel" && n < 2 ? `<button class="btn ghost" id="rmBot">🤖 Bot bilan o'ynash</button>` : ""}<button class="btn ghost" id="rmX">Chiqish</button></div></div>`;
  const go_ = $("#rmGo"); if(go_) go_.onclick = async () => { if(r.mode === "duel" && (S.ar.en || 0) < 1) return toast("⚡ yetarli emas"); await S.db.doc("arenaRoom/" + r.id).update({ state: "run", start: new Date().toISOString() }).catch(() => toast("Boshlanmadi")); };
  const rb = $("#rmBot"); if(rb) rb.onclick = () => { S.db.doc("arenaRoom/" + r.id).delete().catch(() => {}); if(roomUnsub){ roomUnsub(); roomUnsub = null; } S.arRoom = null; S.view = "home"; arStart("duel"); };
  $("#rmX").onclick = () => { if(roomUnsub){ roomUnsub(); roomUnsub = null; } S.arRoom = null; S.view = "home"; render(); };
}
// Raqib izlash: navbat → topilmasa 25 soniyadan keyin bot
async function arSearch(){
  if((S.ar.en || 0) < 1) return arStart("duel");
  if(!arPools().passed.length) return arStart("duel");
  const me = "arenaQueue/" + S.uid; let stop = false;
  openModal(`<h2>🔎 Raqib izlanmoqda…</h2><p class="muted">Hozir onlayn o'quvchilardan o'xshash ligadagi raqib qidirilmoqda. 25 soniyada topilmasa — bot bilan o'ynaysiz.</p><div class="spin"></div><div class="row" style="justify-content:flex-end"><button class="btn ghost" id="sqX">Bekor qilish</button></div>`, rr => rr.querySelector("#sqX").onclick = () => { stop = true; S.db.doc(me).delete().catch(() => {}); closeModal(); });
  try{
    const lg = leagueOf(S.ar.sxp || 0).i, now = Date.now();
    const q = await S.db.collection("arenaQueue").get(); const cands = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.id !== S.uid && !x.room && now - Date.parse(x.at) < 30e3).sort((a, b) => Math.abs(a.lg - lg) - Math.abs(b.lg - lg));
    if(cands.length){ const o = cands[0]; const code = await arCreateRoomSilent(o); if(code){ await S.db.doc("arenaQueue/" + o.id).update({ room: code }).catch(() => {}); closeModal(); return; } }
    await S.db.doc(me).set({ at: new Date().toISOString(), lg, name: S.ar.name, room: "" });
    const un = S.db.doc(me).onSnapshot(async s => { const d = s.exists ? s.data() : null; if(stop || !d || !d.room) return; stop = true; un(); S.db.doc(me).delete().catch(() => {}); closeModal(); await arJoinRoom(d.room); }, () => {});
    setTimeout(() => { if(stop) return; stop = true; un(); S.db.doc(me).delete().catch(() => {}); closeModal(); toast("Raqib topilmadi — bot bilan o'ynaysiz"); arStart("duel"); }, 25e3);
  }catch(e){ closeModal(); arStart("duel"); }
}
async function arCreateRoomSilent(o){ const code = await arCreateRoom("duel", { duel: true }); if(!code) return null;
  setTimeout(() => { const r = S.arRoom; if(r && r.state === "wait" && Object.keys(r.players || {}).length >= 2) S.db.doc("arenaRoom/" + code).update({ state: "run" }).catch(() => {}); }, 4000);
  // raqib 4 soniyada kirmasa ham boshlash tugmasi ochiq
  return code; }
async function arInvite(uid){ const code = await arCreateRoom("duel", { duel: true }); if(!code) return;
  try{ await S.db.doc("arenaInvite/" + uid).set({ from: S.uid, name: S.ar.name, room: code, at: new Date().toISOString() }); toast("Taklif yuborildi ✓"); nfSend(uid, "duel", `${S.ar.name || "Raqib"} sizni duelga chaqirdi (xona ${code})`, { room: code }); }catch(e){ toast("Taklif yuborilmadi"); } }

/* ===== O'qishdan Arena XP: dars testi, kunlik mashq, mock (kuniga ko'pi bilan STUDY_CAP) ===== */
const STUDY_CAP = 60;
async function arStudyXp(dx, patch){
  if(!S.ar || S.role !== "student" || S.ar.open) return 0; const d = AR.day();
  const st = S.ar.stDay === d ? (S.ar.stx || 0) : 0, add = Math.max(0, Math.min(Math.round(dx) || 0, STUDY_CAP - st));
  if(!add && !patch) return 0;
  const a = { ...S.ar, ...(patch || {}), xp: (S.ar.xp || 0) + add, sxp: (S.ar.sxp || 0) + add, stDay: d, stx: st + add };
  try{ await S.db.doc("arena/" + S.uid).set(a); S.ar = a; return add; }catch(e){ return 0; }
}
// Yangi mock natijalari uchun bir martalik XP (mk — mukofotlangan mocklar)
async function arMockXp(){
  if(!S.ar || S.role !== "student" || S.arMkBusy) return; const mk = S.ar.mk || {};
  const fresh = Object.values(S.mockRes || {}).filter(r => r && r.mid && !mk[r.mid]); if(!fresh.length) return;
  S.arMkBusy = true; const patch = { mk: { ...mk } }; fresh.forEach(r => patch.mk[r.mid] = 1);
  const got = await arStudyXp(20 * fresh.length, patch); S.arMkBusy = false;
  if(got) toast(`⚔️ Mock uchun +${got} Arena XP`);
}

/* ============== ARENA SAHIFASI (o'quvchi) ============== */
async function renderArena(){
  if(S.view === "arena-game") return renderArenaGame();
  if(S.view === "arena-room") return renderArenaRoom();
  if(!S.ar){ main.innerHTML = `<div class="card"><p class="muted">Arena yuklanmoqda…</p></div>`; return; }
  if(!arCfg().on) { main.innerHTML = `<div class="card"><h2>⚔️ Arena</h2><p class="muted">Arena hozircha o'chirilgan.</p></div>`; return; }
  arLoadAll();
  const a = S.ar, L = leagueOf(a.sxp || 0), cap = enCap(S.uid), pools = arPools(), due = Object.values(a.rep || {}).filter(v => v.d <= AR.day()).length;
  const champ = (S.arCfg || {}).champ, inv = S.arInvite && Date.now() - Date.parse(S.arInvite.at) < 10 * 60e3 ? S.arInvite : null;
  const wk = a.wk || {}, cw = wk[AR.week()] || [0, 0, 0], pw = wk[AR.week() - 1] || [0, 0, 0], acc = x => x[1] ? Math.round(x[0] / x[1] * 100) : null;
  const tours = (S.arTours || []).filter(t => Date.parse(t.end) > Date.now()).sort((x, y) => String(x.start).localeCompare(String(y.start)));
  const myTasks = (S.arTasks || []).filter(t => myGroups().some(g => g.id === t.grp) && !(a.tasks || {})[t.id] && (!t.due || t.due >= isoDay(new Date())));
  const wt = weakTopic();
  const dailyDone = a.sDay === AR.day(), streakRisk = !dailyDone && a.sDay === AR.day() - 1 && a.streak >= 2;
  main.innerHTML = `${champ && champ.list && champ.list.length ? `<div class="card arbanner">👑 <b>${esc(champ.season)} mavsum chempioni:</b> ${esc(champ.list[0].name)} (${champ.list[0].sxp} XP)${champ.list[1] ? ` · 🥈 ${esc(champ.list[1].name)}` : ""}${champ.list[2] ? ` · 🥉 ${esc(champ.list[2].name)}` : ""}</div>` : ""}
    ${inv ? `<div class="card arbanner inv">⚔️ <b>${esc(inv.name)}</b> sizni duelga chaqiryapti! <button class="btn sm" id="invOk">Qabul qilish</button> <button class="btn ghost sm" id="invNo">Rad etish</button></div>` : ""}
    ${streakRisk ? `<div class="card arbanner warnb">🔥 ${a.streak} kunlik seriyangiz uziladi! Bugungi kunlik savolga javob bering.</div>` : ""}
    ${tours.filter(t => Date.parse(t.start) <= Date.now()).map(t => `<div class="card arbanner tour">🏁 <b>${esc(t.title)}</b> turniri hozir ketmoqda! <button class="btn sm" data-tourgo="${esc(t.id)}">Qatnashish</button></div>`).join("")}
    ${isX2() ? `<div class="card arbanner">✨ Bugun <b>2× XP</b> kuni!</div>` : ""}
    <div class="card arprof lg${L.i}"><div class="row" style="gap:12px;flex-wrap:nowrap"><div class="arav ${a.fr || ""}">${avHtml(a.av)}</div><div style="min-width:0;flex:1"><h2 style="margin:0">${esc(a.name)} ${a.ti ? `<small class="pill">${esc(a.ti)}</small>` : ""}</h2>
      <div>${L.ic} ${L.name} liga · ${a.xp || 0} XP jami</div></div><button class="btn ghost sm" id="arStyle">🎨</button></div>
      <div class="bar" style="margin:10px 0 4px"><i style="width:${L.next ? Math.round(((a.sxp || 0) - L.from) / (L.next - L.from) * 100) : 100}%"></i></div>
      <div class="row between" style="font-size:.85rem"><span>Mavsum: <b>${a.sxp || 0}</b> XP</span><span>${L.next ? (LEAGUES[L.i + 1][1] + "gacha " + (L.next - (a.sxp || 0)) + " XP") : "Eng yuqori liga!"}</span></div>
      <div class="arstats"><div><b>🔥 ${a.streak || 0}</b><span>kun ketma-ket</span></div><div><b>⚡ ${a.en || 0}</b><span>${a.en || 0}/${cap}</span></div><div><b>🏆 ${a.wins || 0}</b><span>g'alaba</span></div><div><b>🎮 ${a.games || 0}</b><span>o'yin</span></div></div>
      <div class="row between" style="font-size:.82rem;margin-top:8px"><span>📈 Bu hafta: +${cw[2]} XP · to'g'rilik ${acc(cw) ?? "—"}%${acc(pw) != null ? ` (o'tgan hafta ${acc(pw)}%)` : ""}</span><span>${AR.season()} · ${Math.max(0, new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1) - new Date()) / 864e5 | 0} kun qoldi</span></div>
      <div class="row" style="gap:6px;margin-top:8px">${a.last ? `<button class="btn ghost sm" id="arCert">🎓 ${esc(a.last.season)} mavsum sertifikati</button>` : ""}<button class="btn ghost sm" id="arCertNow">🎓 Joriy mavsum sertifikati</button></div>${arMyHistHtml()}</div>
    <div class="armodes">
      <button class="armode m1" id="mSearch"><span>⚔️</span><b>Raqib izlash</b><small>Jonli o'yinchi · 1 ⚡</small></button>
      <button class="armode m2" data-mode="duel"><span>🤖</span><b>Bot bilan duel</b><small>Reytingli · 1 ⚡</small></button>
      <button class="armode m3" data-mode="blitz"><span>⚡</span><b>Blits 60 s</b><small>Iloji boricha ko'p · 1 ⚡</small></button>
      <button class="armode m4" data-mode="surv"><span>💀</span><b>Omon qolish</b><small>3 ta xatogacha · 1 ⚡</small></button>
      <button class="armode m5" data-mode="prac"><span>🏋️</span><b>Mashq</b><small>Bepul · XP yo'q</small></button>
      <button class="armode m6" data-mode="rep"><span>🧠</span><b>Takrorlash</b><small>${due} ta savol kutmoqda</small></button>
      <div class="armode m7"><span>🔑</span><b>Kod bilan kirish</b><div class="row" style="gap:6px;flex-wrap:nowrap"><input class="inp" id="rmCode" inputmode="numeric" maxlength="5" placeholder="1234" style="min-width:0"><button class="btn sm" id="rmJoin">Kirish</button></div><button class="btn ghost sm" id="rmNew" style="margin-top:6px">+ Xona ochish</button></div>
      ${wt ? `<button class="armode m8" id="mWeak"><span>🎯</span><b>Zaif mavzu</b><small>${esc(wt.title)} · ${wt.p}%</small></button>` : ""}
    </div>
    ${!pools.passed.length ? `<div class="card warnb">📖 <b>Avval dars:</b> reytingli o'yinlar o'zlashtirgan mavzularingiz bilan o'ynaladi. Bitta mavzuni o'zlashtiring — Arena to'liq ochiladi. Mashq ochiq.</div>` : ""}
    <div class="hub2">${arDailyHtml()}${arQuestsHtml(myTasks)}</div>
    ${tours.length ? `<div class="card"><h2>🏁 Turnirlar</h2>${tours.map(t => `<div class="hrow"><div style="flex:1"><b>${esc(t.title)}</b><div class="muted" style="font-size:.82rem">${esc(fmtDate(t.start))} — ${esc(fmtDate(t.end))} · ${t.n || 15} savol</div></div>${Date.parse(t.start) <= Date.now() ? `<button class="btn sm" data-tourgo="${esc(t.id)}">Qatnashish</button>` : `<span class="pill">tez orada</span>`}</div>`).join("")}</div>` : ""}
    ${arBoardHtml()}
    ${arClanHtml()}
    <div class="card"><h2>🎖 Nishonlar ${AR_BADGES.filter(b => b[4](a)).length}/${AR_BADGES.length}</h2><div class="badges">${AR_BADGES.map(b => { const on = b[4](a); return `<div class="bdg2 ${on ? "on" : ""}"><div>${on ? b[1] : "🔒"}</div><b>${b[2]}</b><small>${b[3]}</small></div>`; }).join("")}</div>
      ${masterTopics(a).filter(id => { const t = TOPICS.find(x => x.id === id); return t && openSecIds().has(t.sec.id); }).length ? `<p style="margin:10px 0 0">🧠 <b>Mavzu ustasi:</b> ${masterTopics(a).filter(id => { const t = TOPICS.find(x => x.id === id); return t && openSecIds().has(t.sec.id); }).map(id => { const t = TOPICS.find(x => x.id === id); return t ? esc(t.n + ". " + t.title) : ""; }).join(" · ")}</p>` : ""}</div>
    ${arPacksHtml(true)}`;
  arBindPage();
}
function arDailyHtml(){
  const a = S.ar, done = a.sDay === AR.day();
  return `<div class="card"><div class="row between"><h2 style="margin:0">📅 Kunlik savol</h2><span class="pill">+30 XP · +${arCfg().daily} ⚡</span></div>
    <p class="muted" style="margin:6px 0">${done ? "✓ Bugungi savol yechildi. Ertaga yangisi chiqadi." : "Kuniga bitta urinish. Har kuni yechsangiz 🔥 seriya o'sadi, 7 kunda +" + arCfg().streak7 + " ⚡."}</p>
    ${done ? "" : `<button class="btn" id="dailyGo">Yechish</button>`}</div>`;
}
function arQuestsHtml(tasks){
  const a = S.ar, d = AR.day(), q = a.q && a.q.d === d ? a.q : { g: 0, c: 0, done: {} }, w = a.w && a.w.w === AR.week() ? a.w : { g: 0, c: 0, wins: 0, days: [], done: {} };
  const row = (t, v, n, x) => `<div class="quest ${v >= n ? "ok" : ""}"><span>${v >= n ? "✅" : "▫️"} ${t}</span><span class="muted">${Math.min(v, n)}/${n} · +${x} XP</span></div>`;
  return `<div class="card"><h2>🎯 Vazifalar</h2><div class="muted" style="font-size:.8rem;margin-bottom:4px">Bugun</div>${row("3 ta reytingli o'yin", q.g, 3, 15)}${row("15 ta to'g'ri javob", q.c, 15, 15)}${row("Kunlik savol", a.sDay === d ? 1 : 0, 1, 30)}
    <div class="muted" style="font-size:.8rem;margin:8px 0 4px">Shu hafta</div>${row("10 ta g'alaba", w.wins, 10, 50)}${row("100 ta to'g'ri javob", w.c, 100, 50)}${row("5 kun faol", (w.days || []).length, 5, 40)}
    ${tasks.length ? `<div class="muted" style="font-size:.8rem;margin:8px 0 4px">O'qituvchi vazifalari</div>${tasks.map(t => `<div class="quest"><span>🎟 ${esc(t.title)}${t.due ? ` <small class="muted">· ${esc(t.due)} gacha</small>` : ""}</span><button class="btn sm" data-task="${esc(t.id)}">Boshlash</button></div>`).join("")}` : ""}</div>`;
}
function arPacksHtml(card){
  if(S.role !== "student") return "";
  const inner = `${tgPayHtml("en")}<p class="muted" style="font-size:.8rem;margin:6px 0 0">Tasdiqlangach ⚡ hisobingizga avtomatik qo'shiladi. Pro: kuniga ${arCfg().enPro} ⚡, Max: ${arCfg().enMax} ⚡.</p>`;
  return card ? `<div class="card"><h2>⚡ Chaqmoq paketlari</h2>${inner}</div>` : inner;
}
function arLoadAll(force){
  if(!S.db || (!force && Date.now() - S.arAllAt < 120e3)) return; S.arAllAt = Date.now();
  S.db.collection("arena").get().then(q => { S.arAll = q.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }).catch(() => {});
}
/* Mavsumlar (oylar) tarixi va guruhlar reytingi (v26) */
const UZ_MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const monLabel = m => m && m.length >= 7 ? UZ_MONTHS[+m.slice(5, 7) - 1] + " " + m.slice(0, 4) : m;
S.arMon = ""; S.arHist = null; S.arGOpen = "";
function arLoadHist(){ if(S.arHist || !S.db) return; S.arHist = {}; S.db.collection("arenaHist").get().then(q => { q.docs.forEach(d => { S.arHist[d.id] = d.data(); }); softRender(); }).catch(() => {}); }
function arMonths(){
  const cur = AR.season(), set = new Set(Object.keys(S.arHist || {}));
  (S.arAll || []).forEach(x => { if(x.season && x.season < cur) set.add(x.season); if(x.last && x.last.season) set.add(x.last.season); Object.keys(x.hist || {}).forEach(k => set.add(k)); });
  set.delete(cur); return [...set].filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse().slice(0, 18);
}
// Tanlangan oy uchun o'yinchilar va ularning o'sha oydagi XP si
function arRowsFor(m){
  const cur = AR.season(); if(!m || m === cur) return (S.arAll || []).filter(x => x.season === cur);
  const h = S.arHist && S.arHist[m]; if(h && Array.isArray(h.list) && h.list.length) return h.list.map(x => ({ ...x }));
  return (S.arAll || []).map(x => { const v = x.season === m ? x.sxp : (x.last && x.last.season === m) ? x.last.sxp : (x.hist && x.hist[m]) ? x.hist[m].sxp : 0;
    return v > 0 ? { ...x, sxp: v } : null; }).filter(Boolean);
}
// Kurs guruhlari reytingi: a'zolar hozirgi guruh tarkibidan (o'tgan oylarda — o'sha oydagi guruh)
function arGroupRows(all, past){
  const og = openCfg().gid, byId = {}; all.forEach(x => { byId[x.id] = x; });
  return S.groups.filter(g => g.id !== og && !g.centerId).map(g => {
    const mem = Object.keys(g.members || {}).filter(id => !(S.people[id] && S.people[id].role && S.people[id].role !== "student"));
    const pl = past ? all.filter(x => x.grp === g.id && (x.sxp || 0) > 0) : mem.map(id => byId[id]).filter(x => x && (x.sxp || 0) > 0);
    const tot = pl.reduce((s, x) => s + (x.sxp || 0), 0), n = Math.max(mem.length, pl.length);
    return { g, n, act: pl.length, tot, avg: n ? Math.round(tot / n) : 0, top: pl.sort((p, q) => (q.sxp || 0) - (p.sxp || 0)) };
  }).filter(r => r.n > 0 && (r.tot > 0 || !past)).sort((p, q) => q.avg - p.avg || q.tot - p.tot);
}
function arMyHistHtml(){
  const a = S.ar || {}, h = { ...(a.hist || {}) }; if(a.last && a.last.season && !h[a.last.season]) h[a.last.season] = { sxp: a.last.sxp, league: a.last.league };
  const ks = Object.keys(h).filter(k => (h[k].sxp || 0) > 0).sort().reverse().slice(0, 12);
  if(!ks.length) return "";
  return `<div class="armhist"><div class="muted" style="font-size:.78rem;font-weight:700;margin:10px 0 6px">🗓 MAVSUMLARIM</div><div class="armh">${ks.map(k => { const L = leagueOf(h[k].sxp || 0);
    return `<button class="armhc" data-arhist="${k}" title="${esc(monLabel(k))} mavsumi"><small>${esc(monLabel(k))}</small><b>${h[k].sxp} XP</b><span>${L.ic} ${esc(h[k].league || L.name)}</span></button>`; }).join("")}</div></div>`;
}
function arBoardHtml(){
  const cur = AR.season(), mon = S.arMon && S.arMon !== cur ? S.arMon : "", past = !!mon;
  if(past) arLoadHist();
  const all = arRowsFor(mon), me = S.ar || {}, months = arMonths();
  const tabs = [["league", "🏅 Ligam"], ["group", "👥 Guruhim"], ["all", "🌍 Hamma"], ["groups", "🏫 Guruhlar reytingi"], ["centers", "🏢 Markazlar"], ["clans", "🛡 Klanlar"]].filter(t => S.ar || !["league", "group"].includes(t[0]));
  if(!tabs.some(t => t[0] === S.arBoard)) S.arBoard = S.ar ? "league" : "groups";
  const medalI = i => i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1;
  let rows = [], note = "";
  if(["league", "group", "all"].includes(S.arBoard)){
    let l = all; if(S.arBoard === "league") l = all.filter(x => leagueOf(x.sxp || 0).i === leagueOf((past ? ((all.find(y => y.id === S.uid) || {}).sxp) : me.sxp) || 0).i); if(S.arBoard === "group") l = all.filter(x => x.grp && x.grp === me.grp);
    rows = l.sort((x, y) => (y.sxp || 0) - (x.sxp || 0)).slice(0, 50).map((x, i) => `<div class="brow ${x.id === S.uid ? "me" : ""}"><span class="bn">${medalI(i)}</span>${past ? "" : onDot(x.id)}<span class="arav sm ${x.fr || ""}">${avHtml(x.av, "xs")}</span><b class="bname">${esc(x.name || "")}</b>${x.ti ? `<small class="pill">${esc(x.ti)}</small>` : ""}<span>${leagueOf(x.sxp || 0).ic}</span><b>${x.sxp || 0}</b>${!past && x.id !== S.uid && S.ar && isOnline(x.id) ? `<button class="btn ghost sm" data-inv="${esc(x.id)}">⚔️</button>` : ""}</div>`);
  } else if(S.arBoard === "groups"){
    const gr = arGroupRows(all, past), mx = Math.max(1, ...gr.map(r => r.avg));
    note = `Har bir kurs guruhi: a'zolar ${past ? "o'sha oyda" : "shu oyda"} yig'gan XP ning <b>a'zo boshiga o'rtachasi</b> — faol bo'lmagan a'zo o'rtachani tushiradi.`;
    rows = gr.map((r, i) => { const mine = myGroups().some(g => g.id === r.g.id), open = S.arGOpen === r.g.id;
      return `<div class="grow ${mine ? "me" : ""} ${i < 3 ? "t" + (i + 1) : ""}"><button class="grhead" data-argo="${esc(r.g.id)}"><span class="bn">${medalI(i)}</span><span class="grn"><b>${esc(r.g.name)}</b><small class="muted">🧑‍🏫 ${esc(nameOf(r.g.teacherId) || "—")} · ${r.act}/${r.n} faol · jami ${r.tot} XP</small><span class="grbar"><i style="width:${Math.round(r.avg / mx * 100)}%"></i></span></span><b class="gravg">${r.avg}<small>XP/a'zo</small></b><span class="sgchev">${open ? "▴" : "▾"}</span></button>
        ${open ? `<div class="grbody">${r.top.slice(0, 15).map((x, k) => `<div class="brow ${x.id === S.uid ? "me" : ""}"><span class="bn">${medalI(k)}</span><span class="arav sm ${x.fr || ""}">${avHtml(x.av, "xs")}</span><b class="bname">${esc(x.name || "")}</b><span>${leagueOf(x.sxp || 0).ic}</span><b>${x.sxp || 0}</b></div>`).join("") || `<p class="muted" style="margin:6px">Hali XP yig'ilmagan.</p>`}</div>` : ""}</div>`; });
  } else {
    const key = S.arBoard === "centers" ? "cen" : "clan", agg = {};
    all.forEach(x => { const k = x[key]; if(!k) return; (agg[k] = agg[k] || { s: 0, n: 0 }); agg[k].s += x.sxp || 0; agg[k].n++; });
    const nameOfK = k => key === "cen" ? ((((S.centers || {}).list || []).find(c => c.id === k) || {}).name || "Markaz") : ((S.clans.find(c => c.id === k) || {}).name || "Klan");
    note = "Jamoaviy jang: a'zolarning o'rtacha mavsum XP si bo'yicha.";
    rows = Object.entries(agg).map(([k, v]) => ({ k, avg: Math.round(v.s / v.n), ...v })).sort((x, y) => y.avg - x.avg).map((x, i) => `<div class="brow ${x.k === me[key] ? "me" : ""}"><span class="bn">${medalI(i)}</span><b class="bname">${esc(nameOfK(x.k))}</b><small class="muted">${x.n} o'yinchi · jami ${x.s}</small><b>${x.avg}</b></div>`);
  }
  const monSel = `<select class="inp sm armsel" id="arMonSel" aria-label="Mavsum (oy)"><option value="">🗓 ${esc(monLabel(cur))} (joriy)</option>${months.map(m => `<option value="${m}" ${m === mon ? "selected" : ""}>${esc(monLabel(m))}</option>`).join("")}</select>`;
  return `<div class="card"><div class="row between" style="gap:8px;margin-bottom:8px"><h2 style="margin:0">🏆 ${past ? esc(monLabel(mon)) + " mavsumi" : "Mavsum reytingi"}</h2>${monSel}</div>
    ${past ? `<p class="muted" style="font-size:.82rem;margin:0 0 6px">📜 Arxiv: ${esc(monLabel(mon))} oyi yakuniy natijalari.</p>` : ""}
    <div class="hubtabs">${tabs.map(([k, l]) => `<button data-arb="${k}" aria-selected="${S.arBoard === k}">${l}</button>`).join("")}</div>
    ${note ? `<p class="muted" style="font-size:.82rem;margin:0 0 6px">${note}</p>` : ""}
    <div class="board2">${rows.join("") || `<p class="muted">${past ? "Bu oy uchun natija topilmadi." : "Hali natija yo'q."}</p>`}</div></div>`;
}
function arBindBoard(){
  main.querySelectorAll("[data-arb]").forEach(b => b.onclick = () => { S.arBoard = b.dataset.arb; arLoadAll(true); render(); });
  main.querySelectorAll("[data-argo]").forEach(b => b.onclick = () => { S.arGOpen = S.arGOpen === b.dataset.argo ? "" : b.dataset.argo; render(); });
  main.querySelectorAll("[data-arhist]").forEach(b => b.onclick = () => { S.arMon = b.dataset.arhist; S.arBoard = "all"; arLoadHist(); render(); const c = $("#arMonSel"); if(c) c.scrollIntoView({ block: "center", behavior: "smooth" }); });
  const ms = $("#arMonSel"); if(ms) ms.onchange = () => { S.arMon = ms.value; if(S.arMon) arLoadHist(); render(); };
}
function arClanHtml(){
  const a = S.ar, my = S.clans.find(c => c.id === a.clan);
  if(my) return `<div class="card"><h2>🛡 ${esc(my.name)} <span class="pill">${Object.keys(my.members || {}).length} a'zo</span></h2><div class="gst">${Object.entries(my.members || {}).map(([id, n]) => `<span>${onDot(id)} ${esc(n)}${id === my.owner ? " 👑" : ""}</span>`).join("")}</div><div class="row" style="margin-top:10px"><button class="btn ghost sm" id="clanLeave">Klandan chiqish</button></div></div>`;
  return `<div class="card"><h2>🛡 Klanlar</h2><p class="muted" style="margin:0 0 8px">Klan oching yoki mavjudiga qo'shiling — jamoaviy musobaqalarda klaningiz uchun ball yig'asiz.</p>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><input class="inp" id="clanName" maxlength="30" placeholder="Klan nomi" style="min-width:0;flex:1"><button class="btn sm" id="clanNew">Ochish</button></div>
    <div class="board2" style="margin-top:10px">${S.clans.map(c => `<div class="brow"><b class="bname">🛡 ${esc(c.name)}</b><small class="muted">${Object.keys(c.members || {}).length} a'zo</small>${Object.keys(c.members || {}).length < 30 ? `<button class="btn sm" data-clan="${esc(c.id)}">Qo'shilish</button>` : `<span class="pill">to'la</span>`}</div>`).join("") || `<p class="muted">Hali klan yo'q.</p>`}</div></div>`;
}
function arBindPage(){
  const on = (s, f) => { const e = $(s); if(e) e.onclick = f; };
  bindTgPay(main);
  on("#mSearch", arSearch); main.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => arStart(b.dataset.mode));
  on("#mWeak", () => { const w = weakTopic(); if(w) arStart("prac", { topics: [w.id] }); });
  on("#rmJoin", () => arJoinRoom($("#rmCode").value)); on("#rmNew", () => arCreateRoom("room"));
  on("#dailyGo", arDaily); on("#arStyle", arStyleModal);
  on("#arCert", () => arCert(S.ar.last)); on("#arCertNow", () => arCert({ season: AR.season(), sxp: S.ar.sxp || 0, league: leagueOf(S.ar.sxp || 0).name }));
  on("#invOk", () => { const r = S.arInvite.room; S.db.doc("arenaInvite/" + S.uid).delete().catch(() => {}); S.arInvite = null; arJoinRoom(r); });
  on("#invNo", () => { S.db.doc("arenaInvite/" + S.uid).delete().catch(() => {}); S.arInvite = null; render(); });
  arBindBoard();
  main.querySelectorAll("[data-inv]").forEach(b => b.onclick = () => arInvite(b.dataset.inv));
  main.querySelectorAll("[data-tourgo]").forEach(b => b.onclick = () => arTourGo(b.dataset.tourgo));
  main.querySelectorAll("[data-task]").forEach(b => b.onclick = () => { const t = S.arTasks.find(x => x.id === b.dataset.task); if(t) arStart("task", { topics: t.topics, task: t.id }); });
  on("#clanNew", async () => { const n = ($("#clanName").value || "").trim(); if(n.length < 3) return toast("Nom kamida 3 harf"); if(S.clans.some(c => c.name.toLowerCase() === n.toLowerCase())) return toast("Bu nom band");
    const id = "c" + Date.now().toString(36); try{ await S.db.doc("clans/" + id).set({ name: n, owner: S.uid, members: { [S.uid]: S.ar.name }, at: new Date().toISOString() }); await arSave({ ...S.ar, clan: id }); toast("Klan ochildi 🛡"); }catch(e){ toast("Ochilmadi"); } });
  main.querySelectorAll("[data-clan]").forEach(b => b.onclick = async () => { try{ await S.db.doc("clans/" + b.dataset.clan).update({ ["members." + S.uid]: S.ar.name }); await arSave({ ...S.ar, clan: b.dataset.clan }); toast("Klanga qo'shildingiz 🛡"); }catch(e){ toast("Qo'shilib bo'lmadi"); } });
  on("#clanLeave", () => openConfirm("Klandan chiqasizmi?", async () => { const c = S.ar.clan; try{ const s = await S.db.doc("clans/" + c).get(); const d = s.data() || {}; const m = { ...(d.members || {}) }; delete m[S.uid]; await S.db.doc("clans/" + c).update({ members: m }); }catch(e){} await arSave({ ...S.ar, clan: null }); }));
}
async function arDaily(){
  const a = S.ar; if(a.sDay === AR.day()) return;
  const { open, passed } = arPools(); const src = passed.length ? passed : open; if(!src.length) return toast("Ochiq mavzu yo'q");
  const ids = await arPick(src, 1, "daily" + AR.day() + (S.ar.grp || ""), 0);
  const q = await arQuestion(ids[0]); if(!q) return toast("Savol topilmadi");
  const opts = shuffle(q.o.map((t, k) => ({ t, k })), "d" + AR.day());
  openModal(`<h2>📅 Kunlik savol</h2><div class="arq">${q.q}</div><div class="aropts">${opts.map((o, j) => `<button class="aropt" data-dk="${o.k}"><span>${"ABCD"[j]}</span><div>${o.t}</div></button>`).join("")}</div><div id="dRes"></div>`, r => {
    typeset(r);
    r.querySelectorAll("[data-dk]").forEach(b => b.onclick = async () => { const ok = +b.dataset.dk === q.a; r.querySelectorAll("[data-dk]").forEach(x => { x.disabled = true; if(+x.dataset.dk === q.a) x.classList.add("ok"); else if(x === b) x.classList.add("bad"); });
      const d = AR.day(), st = a.sDay === d - 1 ? (a.streak || 0) + 1 : 1, c = arCfg();
      const en = ok ? Math.min(a.en + (+c.daily || 0) + (st % 7 === 0 ? +c.streak7 || 0 : 0), 200) : a.en, xp = ok ? 30 * (isX2() ? 1 : 1) : 5;
      const rep = { ...(a.rep || {}) }; if(!ok) rep[q.id] = { d: d + 1, s: 0 };
      await arSave({ ...a, sDay: d, streak: st, best: Math.max(a.best || 0, st), dailyN: (a.dailyN || 0) + (ok ? 1 : 0), en, xp: (a.xp || 0) + xp, sxp: (a.sxp || 0) + xp, rep });
      r.querySelector("#dRes").innerHTML = `<div class="arfb ${ok ? "ok" : "bad"}"><b>${ok ? `✓ To'g'ri! +${xp} XP · +${en - a.en} ⚡ · 🔥 ${st}` : "✗ Noto'g'ri — ertaga yana urinib ko'ring. 🔥 seriya davom etadi."}</b>${q.s ? `<div class="arsol">${q.s}</div>` : ""}<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn" id="dX">Yopish</button></div></div>`;
      typeset(r); r.querySelector("#dX").onclick = () => { closeModal(); render(); }; });
  }, "wide");
}
function arStyleModal(){
  const a = S.ar, L = leagueOf(Math.max(a.sxp || 0, LEAGUES[a.topL || 0][0])).i, earned = AR_BADGES.filter(b => b[4](a));
  let sel = { av: avId(a.av), fr: a.fr || "", ti: a.ti || "" };
  const draw = r => { r.querySelector("#stBody").innerHTML = `<div class="muted">Avatar — ilm ramzlari (ligangiz oshgan sari ko'proq ochiladi)</div><div class="avpick">${AVATARS.map(a => { const ok = avUnlocked(a, L); return `<button class="avbtn ${sel.av === a.id ? "on" : ""}" data-av="${a.id}" ${ok ? "" : "disabled"} title="${esc(a.n)}">${avHtml(a.id)}${ok ? "" : `<b class="avlock">🔒</b>`}<small>${esc(a.n)}</small><small class="muted">${ok ? "" : a.ch ? "Chempion" : ["", "Kumush", "Oltin", "Platina", "Olmos"][a.lv]}</small></button>`; }).join("")}</div>
      <div class="muted" style="margin-top:10px">Ramka</div><div class="row" style="gap:6px">${FRAMES.map(([c, n], i) => `<button class="chip ${sel.fr === c ? "on" : ""}" data-fr="${c}" ${i <= L ? "" : "disabled"}>${i <= L ? n : "🔒 " + n}</button>`).join("")}</div>
      <div class="muted" style="margin-top:10px">Unvon (nishonlaringizdan)</div><div class="row" style="gap:6px"><button class="chip ${!sel.ti ? "on" : ""}" data-ti="">—</button>${earned.map(b => `<button class="chip ${sel.ti === b[2] ? "on" : ""}" data-ti="${esc(b[2])}">${b[1]} ${esc(b[2])}</button>`).join("")}</div>
      <div class="row" style="justify-content:center;margin:14px 0"><div class="arav big ${sel.fr}">${avHtml(sel.av)}</div></div>`;
    r.querySelectorAll("[data-av]").forEach(b => b.onclick = () => { sel.av = b.dataset.av; draw(r); }); r.querySelectorAll("[data-fr]").forEach(b => b.onclick = () => { sel.fr = b.dataset.fr; draw(r); }); r.querySelectorAll("[data-ti]").forEach(b => b.onclick = () => { sel.ti = b.dataset.ti; draw(r); }); };
  openModal(`<h2>🎨 Profil bezagi</h2><div id="stBody"></div><div class="row" style="justify-content:flex-end"><button class="btn ghost" id="stX">Bekor</button><button class="btn" id="stOk">Saqlash</button></div>`, r => { draw(r); r.querySelector("#stX").onclick = closeModal; r.querySelector("#stOk").onclick = async () => { await arSave({ ...S.ar, ...sel }); closeModal(); render(); }; });
}
async function arCert(s){
  const avImg = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(avSvg(S.ar.av)); });
  if(!s) return; const W = 1600, H = 1000, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const navy = "#1d2b5a", gold = "#e8b23a"; x.fillStyle = "#fbf9f3"; x.fillRect(0, 0, W, H); x.fillStyle = navy; x.fillRect(0, 0, W, 130); x.fillRect(0, H - 60, W, 60);
  x.strokeStyle = gold; x.lineWidth = 6; x.strokeRect(40, 170, W - 80, H - 270);
  x.fillStyle = "#fff"; x.font = "700 40px Arial"; x.fillText("MS Ona tili · Arena", 60, 80);
  x.textAlign = "center"; x.fillStyle = navy; x.font = "800 64px Georgia, serif"; x.fillText("MAVSUM SERTIFIKATI", W / 2, 290);
  x.font = "400 28px Arial"; x.fillStyle = "#5d6680"; x.fillText(s.season + " mavsumi yakunlari bo'yicha", W / 2, 345);
  x.font = "700 60px Georgia, serif"; x.fillStyle = "#1b2340"; x.fillText(S.ar.name || "", W / 2, 450);
  if(avImg) x.drawImage(avImg, W / 2 - 70, 500, 140, 140);
  x.font = "700 40px Arial"; x.fillStyle = navy; x.fillText(`${s.league} liga · ${s.sxp} XP`, W / 2, 700);
  x.font = "500 26px Arial"; x.fillStyle = "#5d6680"; x.fillText(`G'alabalar: ${S.ar.wins || 0} · O'yinlar: ${S.ar.games || 0} · Eng uzun seriya: ${S.ar.best || 0} kun`, W / 2, 760);
  x.fillStyle = "#c0392b"; x.font = "600 22px Arial"; x.fillText("Platforma ichki mukofoti. Rasmiy hujjat emas.", W / 2, 860);
  c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `arena-${s.season}.png`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, "image/png");
}
async function arTourGo(id){
  const t = S.arTours.find(x => x.id === id); if(!t) return;
  const ex = await S.db.doc("arenaTourRes/" + id + "_" + S.uid).get().catch(() => null);
  if(ex && ex.exists) return openModal(`<h2>🏁 ${esc(t.title)}</h2><p>Siz allaqachon qatnashgansiz: <b>${ex.data().score}</b> ball (${ex.data().c}/${ex.data().n}).</p>${await arTourBoardHtml(id)}<div class="row" style="justify-content:flex-end"><button class="btn" id="tX">Yopish</button></div>`, r => r.querySelector("#tX").onclick = closeModal);
  arStart("tour", { ids: t.qs, seed: t.id, tour: id });
}
async function arTourBoardHtml(id){
  const q = await S.db.collection("arenaTourRes", ["tid", "==", id]).get().catch(() => null); const l = q ? q.docs.map(d => d.data()) : [];
  l.sort((a, b) => b.score - a.score || a.t - b.t);
  return `<div class="board2">${l.slice(0, 30).map((x, i) => `<div class="brow ${x.uid === S.uid ? "me" : ""}"><span class="bn">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><b class="bname">${esc(x.name)}</b><small class="muted">${x.c}/${x.n} · ${Math.floor(x.t / 60)}:${String(x.t % 60).padStart(2, "0")}</small><b>${x.score}</b></div>`).join("") || `<p class="muted">Hali natija yo'q.</p>`}</div>`;
}
