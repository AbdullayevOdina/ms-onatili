/* ============== ARENA: jonli efir (Kahoot), turnirlar, vazifalar, o'z savollari, admin boshqaruvi ============== */
// ----- Jonli efir: o'qituvchi boshqaradi, o'quvchilar kod bilan kiradi -----
async function liveCreate(src, n, per){
  let qs = [];
  if(src === "my"){ const l = (S.arMyQ || []).map(q => "my:" + q.id); qs = shuffle(l, Date.now()).slice(0, n); }
  else { const sec = secById(src); qs = await arPick(sec ? sec.topics.map(t => t.id) : TOPICS.map(t => t.id), n, "live" + Date.now(), 0); }
  if(!qs.length) return toast("Savol topilmadi");
  const code = String(1000 + Math.floor(Math.random() * 9000));
  try{ await S.db.doc("arenaRoom/" + code).set({ host: S.uid, hostName: (S.profile || {}).name || "", mode: "live", state: "wait", qs, seed: code, per: per || 20, cur: -1, phase: "lobby", qAt: "", created: new Date().toISOString(), players: {}, react: {} }); }
  catch(e){ return toast("Xona ochilmadi (firestore.rules?)"); }
  S.liveId = code; S.view = "arena-live"; arRoomWatch(code); render();
}
async function renderLiveHost(){
  const r = S.arRoom; if(!r || r.id !== S.liveId){ main.innerHTML = `<div class="card"><p class="muted">Yuklanmoqda…</p></div>`; return; }
  const ps = Object.entries(r.players || {}), q = r.cur >= 0 ? await arQuestion(r.qs[r.cur]).catch(() => null) : null;
  const answered = ps.filter(([, p]) => p.ans && p.ans[r.cur] != null).length;
  const left = r.phase === "q" ? Math.max(0, Math.ceil(r.per - (Date.now() - Date.parse(r.qAt)) / 1000)) : 0;
  const dist = q && q.kind === "mc" ? q.o.map((_, k) => ps.filter(([, p]) => p.ans && p.ans[r.cur] === k).length) : [];
  main.innerHTML = `<div class="live ${S.big ? "big" : ""}"><div class="row between"><h2 style="margin:0">📺 Jonli o'yin · kod <span class="code">${esc(r.id)}</span></h2><div class="row" style="gap:6px"><button class="btn ghost sm" id="lvBig">${S.big ? "Kichik ekran" : "⛶ Katta ekran"}</button><button class="btn ghost sm" id="lvX">Yopish</button></div></div>
    ${r.phase === "lobby" ? `<div class="center"><p class="lvcode">${esc(r.id)}</p><p>O'quvchilar <b>Arena → Kod bilan kirish</b> orqali shu kodni kiritadi.</p><div class="lvplayers">${ps.map(([, p]) => `<span>${avHtml(p.av, "xs")} ${esc(p.name)}</span>`).join("") || `<span class="muted">Hali hech kim yo'q</span>`}</div><button class="btn" id="lvNext" ${ps.length ? "" : "disabled"}>▶ Boshlash (${ps.length})</button></div>`
    : r.phase === "end" ? `<div class="center"><h2>🏆 Natijalar</h2>${livePodium(r)}</div>`
    : `<div class="lvhead"><span class="pill">${r.cur + 1} / ${r.qs.length}</span><span class="lvtimer">${r.phase === "q" ? left + " s" : "⏸"}</span><span class="pill">✋ ${answered} / ${ps.length}</span></div>
      <div class="arq lvq">${q ? q.q : ""}</div>${q && q.kind === "mc" ? `<div class="aropts">${q.o.map((o, k) => `<div class="aropt ${r.phase === "res" && k === q.a ? "ok" : ""}"><span>${"ABCD"[k]}</span><div>${o}</div>${r.phase === "res" ? `<b class="lvcnt">${dist[k]}</b>` : ""}</div>`).join("")}</div>` : ""}
      ${r.phase === "res" ? `${q && q.s ? `<div class="arsol">${q.s}</div>` : ""}${roomTop(r, 5)}` : ""}
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px">${r.phase === "q" ? `<button class="btn" id="lvRes">Javobni ko'rsatish</button>` : `<button class="btn" id="lvNext">${r.cur + 1 >= r.qs.length ? "🏁 Yakunlash" : "Keyingi savol ›"}</button>`}</div>`}</div>`;
  typeset(main);
  const up = d => S.db.doc("arenaRoom/" + r.id).update(d).catch(() => toast("Saqlanmadi"));
  const nx = $("#lvNext"); if(nx) nx.onclick = () => r.cur + 1 >= r.qs.length ? up({ phase: "end", state: "done" }) : up({ cur: r.cur + 1, phase: "q", state: "run", qAt: new Date().toISOString() });
  const rs = $("#lvRes"); if(rs) rs.onclick = () => up({ phase: "res" });
  $("#lvBig").onclick = () => { S.big = !S.big; if(S.big && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); render(); };
  $("#lvX").onclick = () => openConfirm("Jonli o'yinni yopasizmi?", () => { if(roomUnsub){ roomUnsub(); roomUnsub = null; } S.arRoom = null; S.view = "home"; S.big = false; render(); });
  clearTimeout(S.lvT); if(r.phase === "q") S.lvT = setTimeout(() => { if(S.view === "arena-live") renderLiveHost(); }, 1000);
}
const roomTop = (r, n) => { const ps = Object.entries(r.players || {}).sort((a, b) => (b[1].score || 0) - (a[1].score || 0)).slice(0, n); return `<div class="board2">${ps.map(([, p], i) => `<div class="brow"><span class="bn">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><span>${avHtml(p.av, "xs")}</span><b class="bname">${esc(p.name)}</b><b>${p.score || 0}</b></div>`).join("")}</div>`; };
const livePodium = r => { const ps = Object.entries(r.players || {}).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));
  return `<div class="podium lvpod">${[1, 0, 2].map(i => ps[i] ? `<div class="pod ${i === 0 ? "p1" : ""}"><div class="m">${["🥇", "🥈", "🥉"][i]}</div><div>${avHtml(ps[i][1].av, "md")}</div><b>${esc(ps[i][1].name)}</b><div class="muted">${ps[i][1].score || 0}</div></div>` : "<div></div>").join("")}</div>${roomTop(r, 20)}`; };
// o'quvchi tomoni: jonli o'yinda joriy savolga javob
async function renderLivePlayer(r){
  const me = (r.players || {})[S.uid] || {}, q = r.cur >= 0 ? await arQuestion(r.qs[r.cur]).catch(() => null) : null, mine = me.ans && me.ans[r.cur];
  main.innerHTML = `<div class="card argame"><div class="arhead"><b>📺 Jonli o'yin · ${esc(r.hostName || "")}</b><span class="pill gold">⭐ ${me.score || 0}</span></div>
    ${r.phase === "lobby" ? `<p class="center">O'qituvchi o'yinni boshlashini kuting… 👀</p>`
    : r.phase === "end" ? `<h2 class="center">🏁 O'yin tugadi</h2>${livePodium(r)}`
    : `<p class="muted">${r.cur + 1} / ${r.qs.length}-savol</p><div class="arq">${q ? q.q : ""}</div>${q && q.kind === "mc" ? `<div class="aropts">${q.o.map((o, k) => `<button class="aropt ${r.phase === "res" ? (k === q.a ? "ok" : mine === k ? "bad" : "") : mine === k ? "sel" : ""}" data-lk="${k}" ${mine != null || r.phase !== "q" ? "disabled" : ""}><span>${"ABCD"[k]}</span><div>${o}</div></button>`).join("")}</div>` : ""}
      ${r.phase === "res" && q && q.s ? `<div class="arsol">${q.s}</div>` : mine != null ? `<p class="center muted">Javobingiz qabul qilindi ✓</p>` : ""}`}
    <div class="row" style="justify-content:flex-end"><button class="btn ghost sm" id="lpX">Chiqish</button></div></div>`;
  typeset(main);
  main.querySelectorAll("[data-lk]").forEach(b => b.onclick = () => { const k = +b.dataset.lk, t = (Date.now() - Date.parse(r.qAt)) / 1000, ok = k === q.a;
    const sc = (me.score || 0) + (ok ? 10 + Math.max(0, Math.round(10 * (1 - t / (r.per || 20)))) : 0);
    S.db.doc("arenaRoom/" + r.id).update({ ["players." + S.uid]: { ...me, name: S.ar.name, av: avId(S.ar.av), score: sc, ans: { ...(me.ans || {}), [r.cur]: k } } }).catch(() => {}); });
  $("#lpX").onclick = () => { if(roomUnsub){ roomUnsub(); roomUnsub = null; } S.arRoom = null; S.view = "home"; render(); };
}

/* ----- Xodimlar uchun Arena sahifasi ----- */
const ARS_TABS = () => [["board", "🏆 Reyting"], ["live", "📺 Jonli efir"], ["tour", "🏁 Turnirlar"], ["task", "🎟 Vazifalar"], ["myq", "✍️ Savollarim"], ...(isAdmin() ? [["set", "⚙️ Sozlamalar"], ["clans", "🛡 Klanlar"], ["stat", "📊 Statistika"]] : [])];
async function renderArenaStaff(){
  if(S.view === "arena-live") return renderLiveHost();
  if(!ARS_TABS().some(t => t[0] === S.arsTab)) S.arsTab = "board";
  arLoadAll(); if(!S.arMyQ) arLoadMyQ();
  const head = `<div class="hubtabs">${ARS_TABS().map(([k, l]) => `<button data-ars="${k}" aria-selected="${S.arsTab === k}">${l}</button>`).join("")}</div>`;
  const secOpts = sel => SECTIONS.map(s => `<option value="${s.id}" ${s.id === sel ? "selected" : ""}>${esc(s.title)}</option>`).join("");
  let h = "";
  if(S.arsTab === "live") h = `<div class="card grid"><h2>📺 Jonli efir (Kahoot kabi)</h2><p class="muted" style="margin:0">Savollar katta ekranda chiqadi, o'quvchilar telefondan javob beradi. Tez va to'g'ri javob ko'proq ball oladi. Strim va dars uchun.</p>
      <div class="row" style="gap:8px"><select class="inp" id="lvSrc">${secOpts(S.stC)}<option value="my">✍️ Mening savollarim (${(S.arMyQ || []).length})</option></select><label class="muted">Savollar <input class="inp" id="lvN" type="number" min="3" max="30" value="10" style="width:80px"></label><label class="muted">Soniya <input class="inp" id="lvPer" type="number" min="10" max="90" value="20" style="width:80px"></label><button class="btn" id="lvGo">▶ Xona ochish</button></div></div>`;
  else if(S.arsTab === "tour"){
    const ts = (S.arTours || []).slice().sort((a, b) => String(b.start).localeCompare(String(a.start)));
    h = `<div class="card grid"><h2>🏁 Yangi turnir</h2><p class="muted" style="margin:0">Belgilangan vaqtda hamma bir xil savollarni yechadi. Har o'quvchi bir marta qatnashadi.</p>
      <div class="row" style="gap:8px"><input class="inp" id="tTitle" placeholder="Masalan: Shanba turniri" style="flex:1;min-width:180px"><select class="inp" id="tSec">${secOpts(S.stC)}</select></div>
      <div class="row" style="gap:8px"><label class="muted">Boshlanish <input class="inp" id="tStart" type="datetime-local"></label><label class="muted">Davomiyligi (daq) <input class="inp" id="tDur" type="number" value="60" min="10" style="width:90px"></label><label class="muted">Savollar <input class="inp" id="tN" type="number" value="15" min="5" max="40" style="width:80px"></label><button class="btn" id="tGo">Yaratish</button></div></div>
      <div class="card"><h2>Turnirlar</h2>${ts.map(t => `<div class="hrow"><div style="flex:1;min-width:0"><b>${esc(t.title)}</b><div class="muted" style="font-size:.82rem">${esc(fmtDate(t.start))} — ${esc(fmtDate(t.end))} · ${t.n} savol</div></div><button class="btn ghost sm" data-trep="${esc(t.id)}">📊 Hisobot</button>${isAdmin() || t.by === S.uid ? `<button class="btn ghost sm" data-tdel="${esc(t.id)}">🗑</button>` : ""}</div>`).join("") || `<p class="muted">Hali turnir yo'q.</p>`}</div>`;
  } else if(S.arsTab === "task"){
    const gs = teacherGroups(), sec = secById(S.stC) || SECTIONS[0];
    const mine = (S.arTasks || []).filter(t => gs.some(g => g.id === t.grp));
    h = `<div class="card grid"><h2>🎟 Arena o'yinini vazifa qilib berish</h2><div class="row" style="gap:8px"><select class="inp" id="akG">${gs.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select><select class="inp" id="akSec">${secOpts(sec.id)}</select><select class="inp" id="akT">${sec.topics.map(t => `<option value="${t.id}">${t.n}. ${esc(t.title)}</option>`).join("")}</select><label class="muted">Muddat <input class="inp" id="akDue" type="date"></label><button class="btn" id="akGo" ${gs.length ? "" : "disabled"}>Berish</button></div></div>
      <div class="card"><h2>Berilgan vazifalar</h2>${mine.map(t => { const g = S.groups.find(x => x.id === t.grp) || { members: {} }, ids = Object.keys(g.members || {}); const res = ids.map(id => ({ id, r: ((S.arAll || []).find(x => x.id === id) || { tasks: {} }).tasks || {} })).map(x => ({ id: x.id, v: x.r[t.id] }));
        return `<details class="hrow" style="display:block"><summary><b>${esc(t.title)}</b> · ${esc(g.name || "")} · bajardi ${res.filter(x => x.v).length}/${ids.length}${t.due ? " · " + esc(t.due) + " gacha" : ""}</summary><div class="board2">${res.map(x => `<div class="brow">${onDot(x.id)}<b class="bname">${esc(nameOf(x.id))}</b>${x.v ? `<b>${x.v.c}/${x.v.n}</b>` : `<span class="muted">bajarmagan</span>`}</div>`).join("")}</div></details>`; }).join("") || `<p class="muted">Hali vazifa yo'q.</p>`}</div>`;
  } else if(S.arsTab === "myq"){
    h = `<div class="card grid"><h2>✍️ O'z savolingizni qo'shish</h2><p class="muted" style="margin:0">Jonli efirda «Mening savollarim» manbasi sifatida ishlatiladi.</p>
      <textarea class="inp" id="mqQ" rows="2" placeholder="Savol matni"></textarea><div class="mqopts">${[0, 1, 2, 3].map(k => `<label><input type="radio" name="mqA" value="${k}" ${k ? "" : "checked"}> <input class="inp" id="mqO${k}" placeholder="${"ABCD"[k]} variant"></label>`).join("")}</div>
      <input class="inp" id="mqS" placeholder="Qisqa yechim (ixtiyoriy)"><div class="row"><button class="btn" id="mqGo">Qo'shish</button></div></div>
      <div class="card grid"><h2>📋 Ko'p savolni birdan qo'shish</h2><p class="muted" style="margin:0;font-size:.88rem">Har qatorga bitta savol: <code>Savol | A | B | C | D | to'g'ri harf</code>. Masalan: <code>2+3=? | 4 | 5 | 6 | 7 | B</code></p>
      <textarea class="inp bulkq" id="mqBulk" rows="6" placeholder="$x^2=9$ bo'lsa, musbat x=? | 1 | 2 | 3 | 9 | C"></textarea>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" id="mqBulkGo">Qo'shish</button><span class="muted" id="mqBulkInfo" style="font-size:.85rem"></span></div>
      <details><summary style="cursor:pointer;font-weight:700">🤖 AI bilan savol yaratish</summary><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
        <select class="inp" id="mqAiT" style="max-width:100%">${TOPICS.map(t => `<option value="${t.id}">${esc(t.n + ". " + t.title)}</option>`).join("")}</select>
        <select class="inp" id="mqAiN" style="width:auto">${[5, 10, 15].map(n => `<option>${n}</option>`).join("")}</select>
        <button class="btn ghost" id="mqAiGo">Yaratish</button> ${typeof aiLeftHtml === "function" ? aiLeftHtml() : ""}</div>
        <p class="muted" style="font-size:.82rem;margin:6px 0 0">AI savollarni yuqoridagi maydonga yozadi — tekshirib, keyin «Qo'shish»ni bosing.</p></details></div>
      <div class="card"><h2>Savollarim <span class="pill">${(S.arMyQ || []).length}</span></h2>${(S.arMyQ || []).map(q => `<div class="hrow"><div style="flex:1;min-width:0"><div>${q.q}</div><div class="muted" style="font-size:.82rem">✓ ${q.o[q.a]}</div></div><button class="btn ghost sm" data-mqdel="${esc(q.id)}">🗑</button></div>`).join("") || `<p class="muted">Hali savol yo'q.</p>`}</div>`;
  } else if(S.arsTab === "set"){
    const c = arCfg(), studs = mainStudentIds().sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    const all = (S.arAll || []).filter(x => x.season === AR.season()).sort((a, b) => (b.sxp || 0) - (a.sxp || 0));
    h = `<div class="card grid"><h2>⚙️ Arena sozlamalari</h2><label class="row"><input type="checkbox" id="asOn" ${c.on ? "checked" : ""}> Arena yoqilgan</label>
      <div class="setgrid">${[["enFree", "Free ⚡ (kuniga)"], ["enPro", "Pro ⚡ (kuniga)"], ["enMax", "Max ⚡ (kuniga)"], ["win", "G'alaba mukofoti ⚡"], ["daily", "Kunlik savol ⚡"], ["streak7", "7 kunlik seriya ⚡"]].map(([k, l]) => `<label class="muted">${l}<input class="inp" data-as="${k}" type="number" min="0" max="40" value="${esc(String(c[k]))}"></label>`).join("")}</div>
      <label class="muted">2× XP kunlari (YYYY-MM-DD, vergul bilan)<input class="inp" id="asX2" value="${esc(c.x2 || "")}" placeholder="2026-12-01, 2026-12-08"></label>
      <label class="muted">⚡ paketlar (har qatorda soni:narxi)<textarea class="inp" id="asPk" rows="3">${esc(c.packs || "")}</textarea></label>
      <p class="muted" style="margin:0;font-size:.82rem">Firestore qoidalari bo'yicha: kunlik to'ldirish 40 ⚡ dan, kunlik savol mukofoti 7 ⚡ dan oshmaydi.</p><div class="row"><button class="btn" id="asSave">Saqlash</button></div></div>
      <div class="card grid"><h2>🎁 O'quvchiga ⚡ sovg'a qilish</h2><div class="row" style="gap:8px"><select class="inp" id="gfU">${studs.map(id => `<option value="${id}">${esc(nameOf(id))}</option>`).join("")}</select><input class="inp" id="gfN" type="number" value="10" min="1" max="200" style="width:90px"><button class="btn" id="gfGo">Berish</button></div><p class="muted" style="margin:0;font-size:.82rem">To'lov qilgan o'quvchiga paket ⚡ ni shu yerdan qo'shing.</p></div>
      <div class="card grid"><h2>🏁 Mavsumni yakunlash (${AR.season()})</h2><p style="margin:0">Hozirgi top-3: ${all.slice(0, 3).map((x, i) => `${["🥇", "🥈", "🥉"][i]} ${esc(x.name)} (${x.sxp || 0})`).join(" · ") || "—"}</p><div class="row"><button class="btn" id="seasonGo" ${all.length ? "" : "disabled"}>Top-3 ga ⚡ sovg'a (20/10/5) va e'lon qilish</button></div><p class="muted" style="margin:0;font-size:.82rem">Yangi oy boshlanganda mavsum XP o'zi nolga tushadi.</p></div>`;
  } else if(S.arsTab === "clans"){
    h = `<div class="card"><h2>🛡 Klanlar <span class="pill">${S.clans.length}</span></h2>${S.clans.map(c => `<details class="hrow" style="display:block"><summary><b>${esc(c.name)}</b> · ${Object.keys(c.members || {}).length} a'zo · egasi ${esc(nameOf(c.owner))}</summary>
      <div class="row" style="gap:6px;margin:8px 0"><input class="inp" data-cren="${esc(c.id)}" value="${esc(c.name)}" style="flex:1"><button class="btn sm" data-crensave="${esc(c.id)}">Nomni saqlash</button><button class="btn danger sm" data-cdel="${esc(c.id)}">O'chirish</button></div>
      <div class="board2">${Object.entries(c.members || {}).map(([id, n]) => `<div class="brow">${onDot(id)}<b class="bname">${esc(n)}</b><button class="btn ghost sm" data-ckick="${esc(c.id)}|${esc(id)}">Chiqarish</button></div>`).join("")}</div></details>`).join("") || `<p class="muted">Hali klan yo'q.</p>`}</div>`;
  } else if(S.arsTab === "board"){ h = arBoardHtml();
  } else if(S.arsTab === "stat"){
    const all = S.arAll || [], ss = all.filter(x => x.season === AR.season());
    h = `<div class="tiles kpis"><div class="tile"><b>${all.length}</b><span class="muted">ishtirokchi</span></div><div class="tile"><b>${all.reduce((s, x) => s + (x.games || 0), 0)}</b><span class="muted">jami o'yin</span></div><div class="tile"><b>${ss.length}</b><span class="muted">shu mavsumda</span></div><div class="tile"><b>${all.filter(x => x.sDay === AR.day()).length}</b><span class="muted">bugun kunlik savol</span></div><div class="tile"><b>${S.clans.length}</b><span class="muted">klan</span></div></div>
      <div class="card"><h2>🧹 Eski xonalar</h2><p class="muted">24 soatdan eski o'yin xonalari va navbat yozuvlarini o'chiradi.</p><button class="btn ghost" id="cleanRooms">Eski xonalarni tozalash</button></div>`;
  }
  main.innerHTML = head + h;
  arBindStaff();
}
async function arLoadMyQ(){ S.arMyQ = []; try{ const q = await S.db.collection("arenaQ", ["by", "==", S.uid]).get(); S.arMyQ = q.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }catch(e){} }
function arBindStaff(){
  const on = (s, f) => { const e = $(s); if(e) e.onclick = f; };
  main.querySelectorAll("[data-ars]").forEach(b => b.onclick = () => { S.arsTab = b.dataset.ars; render(); });
  if(S.arsTab === "board") arBindBoard();
  on("#lvGo", () => liveCreate($("#lvSrc").value, Math.min(30, Math.max(3, +$("#lvN").value || 10)), Math.min(90, Math.max(10, +$("#lvPer").value || 20))));
  on("#tGo", async () => { const title = $("#tTitle").value.trim(), st = $("#tStart").value; if(!title || !st) return toast("Nom va boshlanish vaqtini kiriting");
    const start = new Date(st), end = new Date(start.getTime() + (+$("#tDur").value || 60) * 60e3), n = Math.min(40, Math.max(5, +$("#tN").value || 15)), sec = secById($("#tSec").value);
    const id = "t" + Date.now().toString(36), qs = await arPick(sec.topics.map(t => t.id), n, id, 0.15);
    write(async () => { await S.db.doc("arenaTour/" + id).set({ title, start: start.toISOString(), end: end.toISOString(), n: qs.length, qs, sec: sec.id, by: S.uid, at: new Date().toISOString() }); nfBroadcast("all", "tour", `🏁 Yangi turnir: ${title} — ${fmtDate(start.toISOString())}`); }, "Turnir yaratildi"); });
  main.querySelectorAll("[data-tdel]").forEach(b => b.onclick = () => openConfirm("Turnirni o'chirasizmi?", () => write(() => S.db.doc("arenaTour/" + b.dataset.tdel).delete(), "O'chirildi")));
  main.querySelectorAll("[data-trep]").forEach(b => b.onclick = () => arTourReport(b.dataset.trep));
  const aks = $("#akSec"); if(aks) aks.onchange = e => { S.stC = e.target.value; render(); };
  on("#akGo", () => { const t = TOPICS.find(x => x.id === $("#akT").value); const id = "k" + Date.now().toString(36);
    write(async () => { const gv = $("#akG").value, dv = $("#akDue").value || ""; await S.db.doc("arenaTask/" + id).set({ grp: gv, topics: [t.id], title: t.n + ". " + t.title, due: dv, by: S.uid, at: new Date().toISOString() }); nfBroadcast(gv, "task", `🎟 Arena vazifasi: ${t.n}. ${t.title}${dv ? " · muddat " + dv : ""}`); }, "Vazifa berildi"); });
  on("#mqGo", async () => { const q = $("#mqQ").value.trim(), o = [0, 1, 2, 3].map(k => $("#mqO" + k).value.trim()), a = +((main.querySelector("[name=mqA]:checked") || {}).value || 0);
    if(!q || o.some(x => !x)) return toast("Savol va 4 ta variantni to'ldiring");
    if(await write(() => S.db.doc("arenaQ/q" + Date.now().toString(36)).set({ q, o, a, s: $("#mqS").value.trim(), by: S.uid, at: new Date().toISOString() }), "Savol qo'shildi")) arLoadMyQ(); });
  const bulkParse = txt => { const ok = [], bad = [];
    String(txt || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((ln, i) => { const p = ln.split("|").map(x => x.trim());
      const h = (p[5] || "").toUpperCase().replace(/[^ABCD]/g, "");
      if(p.length >= 6 && p[0] && p.slice(1, 5).every(Boolean) && h.length === 1) ok.push({ q: p[0], o: p.slice(1, 5), a: "ABCD".indexOf(h), s: p[6] || "" }); else bad.push(i + 1); });
    return { ok, bad }; };
  on("#mqBulkGo", async () => { const { ok, bad } = bulkParse($("#mqBulk").value), info = $("#mqBulkInfo");
    if(bad.length){ info.textContent = `❗ Noto'g'ri qatorlar: ${bad.slice(0, 12).join(", ")}${bad.length > 12 ? "…" : ""}`; return; }
    if(!ok.length) return toast("Savol yo'q");
    if(ok.length > 100) return toast("Bir martada ko'pi bilan 100 ta");
    let n = 0; const t0 = Date.now().toString(36);
    for(let i = 0; i < ok.length; i++){ try{ await S.db.doc("arenaQ/q" + t0 + i.toString(36).padStart(2, "0")).set({ ...ok[i], by: S.uid, at: new Date().toISOString() }); n++; }catch(e){} }
    toast(`${n} ta savol qo'shildi`); arLoadMyQ(); });
  on("#mqAiGo", async () => { const b = $("#mqAiGo"), t = TOPICS.find(x => x.id === $("#mqAiT").value), n = +$("#mqAiN").value; if(!t) return;
    b.disabled = true; b.textContent = "⏳ Yaratilmoqda…";
    try{ const r = await aiCall({ max: 2200, prompt: `Mavzu: "${t.title}" (Milliy sertifikat, ona tili va adabiyot). ${n} ta test savoli tuz, har biri 4 variantli, bittasi to'g'ri. Javobni FAQAT qatorlar bilan ber, boshqa hech narsa yozma. Har qator formati: Savol | A | B | C | D | to'g'ri harf | qisqa yechim. Savollar aniq, bir ma'noli bo'lsin, imlosi to'g'ri bo'lsin. "|" belgisini savol ichida ishlatma. Qiyinlik: o'rtacha va qiyin aralash.` });
      const lines = String(r.text || "").split(/\r?\n/).map(x => x.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(x => x.split("|").length >= 6);
      const ta = $("#mqBulk"); if(ta){ ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + lines.join("\n"); }
      toast(lines.length ? `${lines.length} ta savol tayyor — tekshirib «Qo'shish»ni bosing` : "AI javobini o'qib bo'lmadi");
    }catch(e){ toast((e && e.msg) || "AI xatosi"); }
    const b2 = $("#mqAiGo"); if(b2){ b2.disabled = false; b2.textContent = "Yaratish"; } });
  main.querySelectorAll("[data-mqdel]").forEach(b => b.onclick = async () => { if(await write(() => S.db.doc("arenaQ/" + b.dataset.mqdel).delete(), "O'chirildi")) arLoadMyQ(); });
  on("#asSave", () => { const c = { ...arCfg(), on: $("#asOn").checked, x2: $("#asX2").value.trim(), packs: $("#asPk").value.trim() }; main.querySelectorAll("[data-as]").forEach(i => c[i.dataset.as] = Math.max(0, Math.min(40, +i.value || 0))); c.daily = Math.min(c.daily, 2); c.streak7 = Math.min(c.streak7, 5);
    write(() => S.db.doc("config/arena").set(c), "Saqlandi"); });
  on("#gfGo", async () => { const id = $("#gfU").value, n = Math.max(1, Math.min(200, +$("#gfN").value || 0)); const s = await S.db.doc("arena/" + id).get().catch(() => null);
    if(!s || !s.exists) return toast("Bu o'quvchi hali Arenaga kirmagan"); const d = s.data(); write(() => S.db.doc("arena/" + id).set({ ...d, en: Math.min(200, (d.en || 0) + n) }), `${nameOf(id)}: +${n} ⚡`); });
  on("#seasonGo", () => openConfirm("Top-3 ga ⚡ sovg'a berib, chempionlarni e'lon qilasizmi?", async () => {
    const all = (S.arAll || []).filter(x => x.season === AR.season()).sort((a, b) => (b.sxp || 0) - (a.sxp || 0)).slice(0, 3), gift = [20, 10, 5];
    for(let i = 0; i < all.length; i++){ const x = all[i]; const { id, ...d } = x; await S.db.doc("arena/" + id).set({ ...d, en: Math.min(200, (d.en || 0) + gift[i]) }).catch(() => {}); }
    write(() => S.db.doc("config/arena").set({ ...arCfg(), champ: { season: AR.season(), list: all.map(x => ({ uid: x.id, name: x.name, sxp: x.sxp || 0 })) } }), "Chempionlar e'lon qilindi 👑"); }));
  main.querySelectorAll("[data-crensave]").forEach(b => b.onclick = () => { const id = b.dataset.crensave, v = main.querySelector(`[data-cren="${id}"]`).value.trim(); if(v.length >= 3) write(() => S.db.doc("clans/" + id).update({ name: v }), "Saqlandi"); });
  main.querySelectorAll("[data-cdel]").forEach(b => b.onclick = () => openConfirm("Klanni o'chirasizmi?", () => write(() => S.db.doc("clans/" + b.dataset.cdel).delete(), "O'chirildi")));
  main.querySelectorAll("[data-ckick]").forEach(b => b.onclick = () => { const [cid, uid] = b.dataset.ckick.split("|"), c = S.clans.find(x => x.id === cid); const m = { ...(c.members || {}) }; delete m[uid]; write(() => S.db.doc("clans/" + cid).update({ members: m }), "Chiqarildi"); });
  on("#cleanRooms", async () => { let n = 0; const old = Date.now() - 864e5;
    for(const col of ["arenaRoom", "arenaQueue"]){ const q = await S.db.collection(col).get().catch(() => null); if(!q) continue; for(const d of q.docs){ const x = d.data(); if(Date.parse(x.created || x.at || 0) < old){ await S.db.doc(col + "/" + d.id).delete().catch(() => {}); n++; } } }
    toast(n + " ta eski yozuv o'chirildi"); });
}
async function arTourReport(id){
  const t = S.arTours.find(x => x.id === id); if(!t) return;
  const q = await S.db.collection("arenaTourRes", ["tid", "==", id]).get().catch(() => null); const l = q ? q.docs.map(d => d.data()) : [];
  l.sort((a, b) => b.score - a.score || a.t - b.t);
  const wrong = t.qs.map((qid_, i) => ({ i, qid: qid_, w: l.filter(x => x.ans && x.ans[i] === 0).length, n: l.filter(x => x.ans && x.ans[i] != null).length })).sort((a, b) => b.w / (b.n || 1) - a.w / (a.n || 1));
  const qq = await Promise.all(wrong.slice(0, 5).map(w => arQuestion(w.qid).catch(() => null)));
  const avg = l.length ? Math.round(l.reduce((s, x) => s + x.c / x.n, 0) / l.length * 100) : 0;
  openModal(`<div class="row between"><h2 style="margin:0">📊 ${esc(t.title)}</h2><button class="btn ghost sm" id="trBig">⛶ Podium (katta ekran)</button></div>
    <div class="tiles"><div class="tile"><b>${l.length}</b><span class="muted">qatnashdi</span></div><div class="tile"><b>${avg}%</b><span class="muted">o'rtacha</span></div><div class="tile"><b>${t.n}</b><span class="muted">savol</span></div></div>
    <h3>❗ Eng ko'p xato qilingan savollar</h3>${wrong.slice(0, 5).map((w, k) => `<div class="hrow" style="display:block"><b>${w.i + 1}-savol · ${w.n ? Math.round(w.w / w.n * 100) : 0}% xato</b><div class="arq" style="font-size:.95rem">${qq[k] ? qq[k].q : ""}</div></div>`).join("")}
    <h3>🏆 Natijalar</h3><div class="board2">${l.map((x, i) => `<div class="brow"><span class="bn">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><b class="bname">${esc(x.name)}</b><small class="muted">${esc((S.groups.find(g => g.id === x.grp) || {}).name || "")} · ${x.c}/${x.n}</small><b>${x.score}</b></div>`).join("") || `<p class="muted">Hali natija yo'q.</p>`}</div>
    <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn ghost" id="trCsv" ${l.length ? "" : "disabled"}>⬇️ CSV (Excel)</button><button class="btn" id="trX">Yopish</button></div>`, r => { typeset(r); r.querySelector("#trX").onclick = closeModal;
      r.querySelector("#trCsv").onclick = () => arTourCsv(t, l);
      r.querySelector("#trBig").onclick = () => { closeModal(); const ov = document.createElement("div"); ov.className = "bigpod"; ov.innerHTML = `<button class="btn">✕</button><h1>🏁 ${esc(t.title)}</h1>${livePodium({ players: Object.fromEntries(l.map(x => [x.uid, { name: x.name, score: x.score, av: "" }])) })}`; ov.querySelector("button").onclick = () => { ov.remove(); if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); }; document.body.appendChild(ov); if(ov.requestFullscreen) ov.requestFullscreen().catch(() => {}); }; }, "wide");
}

/* ----- Free / Pro / Max obunalari (admin sozlaydi) ----- */
function plansCardHtml(){
  if(!isAdmin()) return ""; const p = plansCfg(), studs = [...mainStudentIds(), ...openStudentIds()].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const maxers = studs.filter(id => { const q = S.people[id] || {}; return q.plan && q.planUntil && q.planUntil >= isoDay(new Date()); });
  return `<div class="card grid"><h2>⭐ Free / Pro / Max obunalari</h2><label class="row"><input type="checkbox" id="plOn" ${p.on ? "checked" : ""}> Obuna tizimi yoqilgan <span class="muted" style="font-size:.85rem">(yoqilsa, to'lovi tugagan o'quvchi bloklanmaydi — Free darajaga tushadi)</span></label>
    <div class="plans">${[["free", "🆓 Free", "Bepul"], ["pro", "⭐ Pro", "To'lov muddati faol"], ["max", "💎 Max", "Admin beradi"]].map(([k, t, d]) => `<div class="plan"><h3>${t}</h3><div class="muted" style="font-size:.8rem">${d}</div>
      ${k === "free" ? `<label class="muted">Har kitobda ochiq mavzular<input class="inp" data-pl="free.n" type="number" min="0" max="50" value="${p.free.n}"></label>` : `<label class="muted">Narxi (so'm/oy)<input class="inp" data-pl="${k}.price" value="${esc(p[k].price || "")}" placeholder="masalan 150000"></label>`}
      <label class="muted">AI so'rovlari (kuniga)<input class="inp" data-pl="${k}.ai" type="number" min="0" max="200" value="${p[k].ai}"></label>
      <div class="muted" style="font-size:.8rem">Arena: ${k === "free" ? arCfg().enFree : k === "pro" ? arCfg().enPro : arCfg().enMax} ⚡/kun${k === "free" ? " · darslar va testlar cheklangan · Mock ochiq · klan ochish yo'q" : " · hamma darslar · klan ochish"}</div></div>`).join("")}</div>
    <div class="row"><button class="btn" id="plSave">Saqlash</button></div>
    <h3 style="margin:8px 0 0">⭐ Tarif berish (Pro / Max)</h3><div class="row" style="gap:8px"><select class="inp" id="mxU">${studs.map(id => `<option value="${id}">${esc(nameOf(id))}${isOpenU(id) ? " 🌐" : ""}</option>`).join("")}</select><button class="btn" id="mxGo">Tanlash</button></div>
    ${maxers.length ? `<div class="gst">${maxers.map(id => `<span>${(S.people[id] || {}).plan === "max" ? "💎" : "⭐"} ${esc(nameOf(id))} · ${esc((S.people[id] || {}).planUntil || "")} <button class="btn ghost sm" data-mxoff="${id}">✕</button></span>`).join("")}</div>` : ""}</div>`;
}
function bindPlans(){
  const s = $("#plSave"); if(!s) return;
  s.onclick = () => { const p = JSON.parse(JSON.stringify(plansCfg())); p.on = $("#plOn").checked; main.querySelectorAll("[data-pl]").forEach(i => { const [a, b] = i.dataset.pl.split("."); p[a][b] = b === "price" ? i.value.trim() : Math.max(0, +i.value || 0); }); write(() => S.db.doc("config/plans").set(p), "Saqlandi"); };
  $("#mxGo").onclick = () => { const id = $("#mxU").value; if(id) planModal(id); };
  main.querySelectorAll("[data-mxoff]").forEach(b => b.onclick = () => write(() => S.db.doc("users/" + b.dataset.mxoff).update({ plan: "", planUntil: "" }), "Olib tashlandi"));
}

// Turnir natijalarini CSV qilib yuklab olish (Excel ochadi: ; ajratgich, UTF-8 BOM)
function arTourCsv(t, l){
  const cell = v => { const x = String(v == null ? "" : v); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const head = ["O'rin", "Ism", "Guruh", "To'g'ri", "Savollar", "Foiz", "Ball", "Vaqt (s)", ...t.qs.map((_, i) => (i + 1) + "-savol")];
  const rows = l.map((x, i) => [i + 1, x.name, (S.groups.find(g => g.id === x.grp) || {}).name || "", x.c, x.n, x.n ? Math.round(x.c / x.n * 100) + "%" : "", x.score, x.t != null ? Math.round(x.t) : "",
    ...t.qs.map((_, k) => x.ans && x.ans[k] != null ? (x.ans[k] ? "+" : "−") : "")]);
  const csv = "\ufeff" + [head, ...rows].map(r => r.map(cell).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = ("turnir-" + t.title).replace(/[^\w\u0400-\u04FF\-]+/g, "_").slice(0, 60) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
