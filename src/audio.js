/* ============== AUDIOKITOBLAR (worker.js → /api/audio, /audio/{id}/{n}) ==============
   Kitoblarni admin Telegram botda /audio orqali yuklaydi. Bu yerda: ro'yxat → kitob → pleer.
   Pleer bitta (AU) va sahifadan tashqarida yashaydi — boshqa bo'limga o'tsangiz ham ijro davom etadi (pastda mini pleer). */
const AU = new Audio(); AU.preload = "metadata";
const AUS = { books: null, err: "", loading: false, open: null, cur: null, n: 0, rate: 1, saveT: 0 };
const AU_RATES = [1, 1.25, 1.5, 1.75, 2, 0.75];
const auFmt = s => { s = Math.max(0, Math.floor(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const auLen = s => { s = Math.round(+s || 0); if(!s) return ""; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} soat ${m} daq` : `${m || 1} daq`; };
const auPos = id => { try{ return JSON.parse(localStorage.getItem("au:" + id) || "null"); }catch(e){ return null; } };
function auSavePos(force){
  const b = AUS.cur; if(!b || !isFinite(AU.currentTime)) return;
  if(!force && Date.now() - AUS.saveT < 4000) return; AUS.saveT = Date.now();
  try{ localStorage.setItem("au:" + b.id, JSON.stringify({ n: AUS.n, t: Math.floor(AU.currentTime), at: Date.now() })); }catch(e){}
}
async function loadAudio(force){
  if(AUS.loading || (AUS.books && !force)) return; AUS.loading = true; AUS.err = "";
  try{ const r = await fetch("/api/audio", { cache: "no-store" }); const j = await r.json(); AUS.books = Array.isArray(j.books) ? j.books : []; if(j.error) AUS.err = j.error; }
  catch(e){ AUS.books = AUS.books || []; AUS.err = "Ro'yxatni yuklab bo'lmadi. Internetni tekshiring."; }
  AUS.loading = false;
  if(S.tab === "audio" || S.tab === "a-audio") render();
}
function auCover(b, cls){
  const h = hue(b.title);
  return b.cover ? `<div class="aucov ${cls || ""}" style="--h:${h}"><img src="${esc(b.cover)}" alt="" loading="lazy"></div>`
    : `<div class="wcov aucov ${cls || ""}" style="--h:${h}"><span class="wcl"></span><span class="wct">${esc(b.title)}</span><span class="wca">${esc(b.author || "")}</span><span class="auhp" aria-hidden="true">🎧</span></div>`;
}
function renderAudio(admin){
  loadAudio();
  if(admin && AUS.form) return renderAuForm();
  if(AUS.open){ const b = (AUS.books || []).find(x => x.id === AUS.open); if(b) return renderAudioBook(b, admin); AUS.open = null; }
  const L = AUS.books;
  const q = (AUS.q || "").trim().toLowerCase();
  const list = (L || []).filter(b => !q || (b.title + " " + b.author).toLowerCase().includes(q));
  const hint = admin ? `<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="auAdd">➕ Kitob qo'shish</button>${AUS.up ? `<span class="pill">⏫ Yuklanmoqda: ${AUS.up.pct || 0}%</span>` : ""}</div>
    <p class="muted" style="margin:8px 0 0;font-size:.85rem">Platformadan har qanday hajmdagi MP3/M4A yuklanadi. Kichik fayllarni (20 MB gacha) Telegram botda <b>/audio</b> orqali ham yuborish mumkin.</p>` : "";
  main.innerHTML = `<section class="card auhero"><div><h2 style="margin:0">🎧 Audiokitoblar</h2>
      <p class="muted" style="margin:6px 0 0">Asarlarni tinglang — yo'lda, uyda, istalgan joyda. Qayerda to'xtaganingiz eslab qolinadi.</p>${hint}</div>
      ${L && L.length > 6 ? `<input id="auQ" type="search" placeholder="🔎 Kitob yoki muallif" value="${esc(AUS.q || "")}" style="max-width:280px">` : ""}</section>
    ${!L ? `<section class="card"><p class="muted">Yuklanmoqda…</p></section>`
      : !L.length ? `<section class="card auempty"><div style="font-size:2.4rem">🎧</div><p><b>Hozircha audiokitob yo'q.</b></p><p class="muted">${esc(AUS.err || (admin ? "Birinchi kitobni Telegram bot orqali yuklang." : "Tez orada qo'shiladi."))}</p></section>`
      : `<section class="augrid">${list.map(b => { const p = auPos(b.id), pct = p && b.duration ? Math.min(100, Math.round(((b.parts.slice(0, p.n).reduce((s, x) => s + (x.dur || 0), 0)) + p.t) / b.duration * 100)) : 0;
          return `<button class="card aucard" data-au="${esc(b.id)}">${auCover(b)}<span class="aui"><b>${esc(b.title)}</b>${b.author ? `<span class="muted">${esc(b.author)}</span>` : ""}
            <span class="muted aum">${b.parts.length > 1 ? b.parts.length + " qism · " : ""}${auLen(b.duration) || "audio"}${AUS.cur && AUS.cur.id === b.id && !AU.paused ? " · ▶️ tinglanmoqda" : ""}</span>
            ${p ? `<span class="aupg"><i style="width:${pct || 2}%"></i></span>` : ""}</span></button>`; }).join("")}</section>`}`;
  main.querySelectorAll("[data-au]").forEach(b => b.onclick = () => { AUS.open = b.dataset.au; render(); window.scrollTo(0, 0); });
  const ad = $("#auAdd"); if(ad) ad.onclick = () => auOpenForm(null);
  const qi = $("#auQ"); if(qi) qi.oninput = () => { AUS.q = qi.value; const pos = qi.selectionStart; render(); const n = $("#auQ"); if(n){ n.focus(); n.setSelectionRange(pos, pos); } };
}
function renderAudioBook(b, admin){
  const playing = AUS.cur && AUS.cur.id === b.id, p = auPos(b.id);
  const n = playing ? AUS.n : (p ? p.n : 0);
  main.innerHTML = `<section class="card aubook">
      <button class="btn ghost sm" id="auBack">← Barcha kitoblar</button>
      <div class="auhead">${auCover(b, "big")}<div class="aumeta"><h2 style="margin:0">${esc(b.title)}</h2>${b.author ? `<div class="muted" style="font-size:1.05rem">${esc(b.author)}</div>` : ""}
        <div class="muted" style="font-size:.88rem">${b.parts.length} qism${b.duration ? " · " + auLen(b.duration) : ""}</div>
        ${!playing && p && (p.t > 5 || p.n) ? `<div class="pill" style="width:fit-content">⏯ To'xtagan joy: ${b.parts.length > 1 ? p.n + 1 + "-qism, " : ""}${auFmt(p.t)}</div>` : ""}</div></div>
      <div class="auplayer" id="auPl">
        <div class="aunow" id="auNow">${esc(auPartName(b, n))}</div>
        <input type="range" id="auSeek" min="0" max="1000" value="0" aria-label="Vaqt">
        <div class="autime"><span id="auT">0:00</span><span id="auD">${b.parts[n] && b.parts[n].dur ? auFmt(b.parts[n].dur) : "--:--"}</span></div>
        <div class="auctl">
          <button class="aub" id="auPrev" title="Oldingi qism" ${n > 0 ? "" : "disabled"}>⏮</button>
          <button class="aub" id="auRw" title="10 soniya orqaga">↺<small>10</small></button>
          <button class="aub play" id="auPlay" title="Ijro / to'xtatish">${playing && !AU.paused ? "⏸" : "▶"}</button>
          <button class="aub" id="auFw" title="10 soniya oldinga">↻<small>10</small></button>
          <button class="aub" id="auNext" title="Keyingi qism" ${n < b.parts.length - 1 ? "" : "disabled"}>⏭</button>
        </div>
        <div class="row" style="justify-content:center;gap:8px"><button class="chip" id="auRate" title="Tezlik">${AUS.rate}×</button>${admin ? `<button class="btn ghost sm" id="auAddP">➕ Qism qo'shish</button><button class="btn danger sm" id="auDel">🗑 O'chirish</button>` : ""}</div>
      </div>
      ${b.parts.length > 1 ? `<div class="auparts"><h3 style="margin:0 0 6px">Qismlar</h3>${b.parts.map((x, i) => `<button class="aupart ${i === n ? "on" : ""}" data-pn="${i}"><span class="aupn">${i + 1}</span><span>${esc(x.name || i + 1 + "-qism")}</span><span class="muted">${x.dur ? auFmt(x.dur) : ""}</span></button>`).join("")}</div>` : ""}
    </section>`;
  $("#auBack").onclick = () => { AUS.open = null; render(); window.scrollTo(0, 0); };
  $("#auPlay").onclick = () => { if(AUS.cur && AUS.cur.id === b.id){ AU.paused ? AU.play().catch(auErr) : AU.pause(); } else auStart(b, n, p && p.n === n ? p.t : 0); };
  $("#auRw").onclick = () => auSkip(b, -10); $("#auFw").onclick = () => auSkip(b, 10);
  $("#auPrev").onclick = () => auStart(b, n - 1, 0); $("#auNext").onclick = () => auStart(b, n + 1, 0);
  $("#auRate").onclick = () => { AUS.rate = AU_RATES[(AU_RATES.indexOf(AUS.rate) + 1) % AU_RATES.length]; AU.playbackRate = AUS.rate; $("#auRate").textContent = AUS.rate + "×"; try{ localStorage.setItem("au-rate", AUS.rate); }catch(e){} };
  const sk = $("#auSeek");
  sk.oninput = () => { if(AUS.cur && AUS.cur.id === b.id && AU.duration) AU.currentTime = sk.value / 1000 * AU.duration; };
  main.querySelectorAll("[data-pn]").forEach(x => x.onclick = () => auStart(b, +x.dataset.pn, 0));
  const del = $("#auDel"); if(del) del.onclick = () => openConfirm(`«${b.title}» audiokitobi o'chirilsinmi?`, async () => {
    try{ const t = await S.fb.token(); const r = await fetch("/api/audio", { method: "POST", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ del: b.id }) }); const j = await r.json(); if(!r.ok) throw new Error(j.error || r.status);
      auStorageDel(j.sp);
      if(AUS.cur && AUS.cur.id === b.id){ AU.pause(); AUS.cur = null; auBar(); } AUS.books = AUS.books.filter(x => x.id !== b.id); AUS.open = null; toast("O'chirildi"); render(); }
    catch(e){ toast("Xatolik: " + e.message); } });
  const ap = $("#auAddP"); if(ap) ap.onclick = () => auOpenForm(b);
  auSync();
}
const auPartName = (b, n) => b.parts.length > 1 ? `${n + 1}-qism${b.parts[n] && b.parts[n].name ? " · " + b.parts[n].name : ""}` : (b.parts[0] && b.parts[0].name) || b.title;
function auErr(e){ if(e && e.name === "NotAllowedError") return; toast("Audio ochilmadi: " + ((e && e.message) || "xatolik")); }
function auStart(b, n, t){
  if(n < 0 || n >= b.parts.length) return;
  auSavePos(true);
  AUS.cur = b; AUS.n = n;
  AU.src = b.parts[n].src; AU.playbackRate = AUS.rate;
  if(t > 0){ const go = () => { AU.currentTime = t; AU.removeEventListener("loadedmetadata", go); }; AU.addEventListener("loadedmetadata", go); }
  AU.play().catch(auErr);
  if("mediaSession" in navigator){
    try{ navigator.mediaSession.metadata = new MediaMetadata({ title: auPartName(b, n), artist: b.author || "", album: b.title, artwork: b.cover ? [{ src: location.origin + b.cover, sizes: "512x512", type: "image/jpeg" }] : [] }); }catch(e){}
  }
  if(S.tab === "audio" || S.tab === "a-audio") render(); else auBar();
}
function auSkip(b, d){ if(!(AUS.cur && AUS.cur.id === b.id)){ const p = auPos(b.id); auStart(b, p ? p.n : 0, Math.max(0, (p ? p.t : 0) + d)); return; } AU.currentTime = Math.max(0, Math.min((AU.duration || 1e9) - 1, AU.currentTime + d)); }
// Ekrandagi pleer va mini pleerni audio holatiga moslash (to'liq render qilmasdan)
function auSync(){
  const b = AUS.cur, on = !!(b && AUS.open === b.id && $("#auPl"));
  if(on){
    const d = AU.duration, t = AU.currentTime;
    $("#auPlay").textContent = AU.paused ? "▶" : "⏸";
    $("#auT").textContent = auFmt(t); if(isFinite(d) && d > 0) $("#auD").textContent = auFmt(d);
    const sk = $("#auSeek"); if(sk && document.activeElement !== sk && isFinite(d) && d > 0) sk.value = Math.round(t / d * 1000);
  }
  auBar();
}
function auBar(){
  let bar = $("#aubar");
  const show = AUS.cur && !(AUS.open === AUS.cur.id && (S.tab === "audio" || S.tab === "a-audio") && S.view === "home") && !document.body.classList.contains("running") && S.uid;
  document.body.classList.toggle("auon", !!show);
  if(!show){ if(bar) bar.remove(); return; }
  if(!bar){ bar = document.createElement("div"); bar.id = "aubar"; bar.className = "aubar"; document.body.appendChild(bar);
    bar.innerHTML = `<button class="aubi" id="aubOpen"></button><button class="aub" id="aubRw" title="10 soniya orqaga">↺</button><button class="aub play" id="aubPlay"></button><button class="aub" id="aubX" title="Yopish">✕</button><i class="aubp"></i>`;
    $("#aubOpen").onclick = () => { if(!AUS.cur) return; AUS.open = AUS.cur.id; if(S.mode === "admin" && tabsOf("admin").some(t => t[0] === "a-audio")) go("a-audio"); else if(S.mode === "student") go("audio"); else setMode("student", "audio"); };
    $("#aubRw").onclick = () => { AU.currentTime = Math.max(0, AU.currentTime - 10); };
    $("#aubPlay").onclick = () => AU.paused ? AU.play().catch(auErr) : AU.pause();
    $("#aubX").onclick = () => { auSavePos(true); AU.pause(); AUS.cur = null; auBar(); };
  }
  const b = AUS.cur;
  bar.querySelector("#aubOpen").innerHTML = `<b>${esc(b.title)}</b><span class="muted">${esc(auPartName(b, AUS.n))} · ${auFmt(AU.currentTime)}</span>`;
  bar.querySelector("#aubPlay").textContent = AU.paused ? "▶" : "⏸";
  bar.querySelector(".aubp").style.width = (AU.duration ? AU.currentTime / AU.duration * 100 : 0) + "%";
}
AU.addEventListener("timeupdate", () => { auSavePos(); auSync(); });
AU.addEventListener("play", auSync); AU.addEventListener("pause", () => { auSavePos(true); auSync(); });
AU.addEventListener("loadedmetadata", auSync);
AU.addEventListener("ended", () => { const b = AUS.cur; if(!b) return; if(AUS.n < b.parts.length - 1) auStart(b, AUS.n + 1, 0); else { try{ localStorage.removeItem("au:" + b.id); }catch(e){} auSync(); toast("🎉 Kitob tugadi!"); } });
AU.addEventListener("error", () => { if(AUS.cur) toast("Audio faylni yuklab bo'lmadi. Keyinroq urinib ko'ring."); });
addEventListener("pagehide", () => auSavePos(true));
try{ const r = +localStorage.getItem("au-rate"); if(AU_RATES.includes(r)) AUS.rate = r; }catch(e){}
if("mediaSession" in navigator){
  const ms = navigator.mediaSession, h = (a, f) => { try{ ms.setActionHandler(a, f); }catch(e){} };
  h("play", () => AU.play().catch(() => {})); h("pause", () => AU.pause());
  h("seekbackward", () => { AU.currentTime = Math.max(0, AU.currentTime - 10); }); h("seekforward", () => { AU.currentTime = Math.min(AU.duration || 1e9, AU.currentTime + 10); });
  h("previoustrack", () => AUS.cur && auStart(AUS.cur, AUS.n - 1, 0)); h("nexttrack", () => AUS.cur && auStart(AUS.cur, AUS.n + 1, 0));
}

/* ——— Platformadan yuklash (admin): fayllar brauzerdan to'g'ridan Firebase Storage'ga (hajm cheklovi yo'q),
   so'ng /api/audio {add} — Worker kitobni Firestore'ga yozadi. Yo'l: audiobooks/{id}/{fayl} ——— */
const AU_EXT = { mp3: "audio/mpeg", m4a: "audio/mp4", m4b: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", flac: "audio/flac" };
const auMime = f => (f.type && /^audio\//.test(f.type) ? f.type : AU_EXT[(f.name.split(".").pop() || "").toLowerCase()] || "");
const auMB = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
const auNewId = () => { const a = "abcdefghjkmnpqrstuvwxyz23456789"; let s = ""; for(const x of crypto.getRandomValues(new Uint8Array(12))) s += a[x % a.length]; return s; };
function auOpenForm(b){
  if(AUS.up){ toast("Avvalgi yuklash hali tugamadi."); return; }
  AUS.form = b ? { id: b.id, book: b, title: b.title, author: b.author || "", pos: "", files: [], cover: null } : { id: auNewId(), book: null, title: "", author: "", pos: "", files: [], cover: null };
  render(); window.scrollTo(0, 0);
}
// Fayl davomiyligi (soniya) — brauzer o'zi o'qiydi, serverga yuklashdan oldin
function auDurOf(file){
  return new Promise(res => { const a = new Audio(), u = URL.createObjectURL(file); let ok = false;
    const end = v => { if(ok) return; ok = true; URL.revokeObjectURL(u); a.src = ""; res(Math.round(v) || 0); };
    a.preload = "metadata"; a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 0); a.onerror = () => end(0); setTimeout(() => end(0), 10000); a.src = u; });
}
function renderAuForm(){
  const F = AUS.form, U = AUS.up, add = !!F.book;
  const tot = F.files.reduce((s, f) => s + f.size, 0);
  main.innerHTML = `<section class="card aubook" style="display:grid;gap:12px">
    <button class="btn ghost sm" id="auFBack" style="width:fit-content" ${U ? "disabled" : ""}>← Orqaga</button>
    <h2 style="margin:0">${add ? "➕ Qism qo'shish — " + esc(F.book.title) : "➕ Yangi audiokitob"}</h2>
    <p class="muted" style="margin:0;font-size:.88rem">Fayllar to'g'ridan Firebase Storage'ga yuklanadi — hajm cheklovi yo'q (1 GB gacha bitta fayl). Bir nechta faylni birdan tanlasangiz, nomi bo'yicha tartib bilan qism bo'ladi.</p>
    ${add ? "" : `<label class="muted" style="display:grid;gap:4px">Kitob nomi *<input class="inp" id="auFT" maxlength="120" value="${esc(F.title)}" ${U ? "disabled" : ""}></label>
    <label class="muted" style="display:grid;gap:4px">Muallif<input class="inp" id="auFA" maxlength="80" value="${esc(F.author)}" ${U ? "disabled" : ""}></label>`}
    <label class="muted" style="display:grid;gap:4px">Qism raqami (ixtiyoriy)<input class="inp" id="auFP" type="number" min="1" max="999" placeholder="${add ? "Bo'sh qolsa — oxiriga qo'shiladi (hozir " + F.book.parts.length + " qism)" : "Bo'sh qolsa — 1-qismdan boshlanadi"}" value="${esc(F.pos)}" ${U ? "disabled" : ""}></label>
    <label class="muted" style="display:grid;gap:4px">Audio fayllar (MP3 / M4A) *<input class="inp" id="auFF" type="file" accept="audio/*,.mp3,.m4a,.m4b,.aac,.ogg,.opus,.wav" multiple ${U ? "disabled" : ""}></label>
    ${F.files.length ? `<div class="auparts">${F.files.map((f, i) => `<div class="aupart"><span class="aupn">${i + 1}</span><span>${esc(f.name)}</span><span class="muted">${auMB(f.size)}</span></div>`).join("")}<p class="muted" style="margin:4px 0 0;font-size:.85rem">Jami: ${F.files.length} fayl · ${auMB(tot)}</p></div>` : ""}
    ${add ? "" : `<label class="muted" style="display:grid;gap:4px">Muqova rasmi (ixtiyoriy)<input class="inp" id="auFC" type="file" accept="image/*" ${U ? "disabled" : ""}></label>${F.cover ? `<span class="muted" style="font-size:.85rem">🖼 ${esc(F.cover.name)}</span>` : ""}`}
    <div id="auFPg" class="${U ? "" : "hidden"}" style="display:grid;gap:6px">
      <div class="aupg" style="height:10px"><i id="auFBar" style="width:${U ? U.pct : 0}%"></i></div>
      <div class="muted" id="auFTxt" style="font-size:.88rem">${U ? esc(U.txt || "") : ""}</div>
    </div>
    <div class="warn hidden" id="auFErr"></div>
    <div class="row" style="gap:8px">${U ? `<button class="btn danger" id="auFStop">⏹ To'xtatish</button>` : `<button class="btn" id="auFGo">⏫ Yuklash</button>`}</div>
  </section>`;
  const v = id => $(id) ? $(id).value : "";
  const keep = () => { if(!add){ F.title = v("#auFT"); F.author = v("#auFA"); } F.pos = v("#auFP"); };
  ["#auFT", "#auFA", "#auFP"].forEach(id => { const e = $(id); if(e) e.oninput = keep; });
  $("#auFBack").onclick = () => { if(AUS.up) return; AUS.form = null; render(); };
  const ff = $("#auFF"); if(ff) ff.onchange = () => { keep(); F.files = [...ff.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); render(); };
  const fc = $("#auFC"); if(fc) fc.onchange = () => { keep(); F.cover = fc.files[0] || null; render(); };
  const go = $("#auFGo"); if(go) go.onclick = () => { keep(); auUpload().catch(() => {}); };
  const stp = $("#auFStop"); if(stp) stp.onclick = () => { if(AUS.up){ AUS.up.stop = true; try{ AUS.up.task && AUS.up.task.cancel(); }catch(e){} } };
}
function auFErr(m){ const e = $("#auFErr"); if(e){ e.textContent = m; e.classList.remove("hidden"); } else toast(m, 6000); }
function auProg(pct, txt){ const U = AUS.up; if(!U) return; U.pct = pct; U.txt = txt; const b = $("#auFBar"), t = $("#auFTxt"), w = $("#auFPg"); if(w) w.classList.remove("hidden"); if(b) b.style.width = pct + "%"; if(t) t.textContent = txt; }
const auWarnLeave = e => { e.preventDefault(); e.returnValue = ""; };
async function auStorageDel(paths){
  if(!paths || !paths.length) return;
  try{ const { S: SM, st } = await S.fb.storage(); for(const p of paths) await SM.deleteObject(SM.ref(st, p)).catch(() => {}); }catch(e){}
}
async function auUpload(){
  const F = AUS.form; if(!F || AUS.up) return;
  const title = (F.book ? F.book.title : F.title).trim();
  if(!title) return auFErr("Kitob nomini yozing.");
  if(!F.files.length) return auFErr("Kamida bitta audio fayl tanlang.");
  const bad = F.files.find(f => !auMime(f)); if(bad) return auFErr(`«${bad.name}» audio fayl emas. MP3 yoki M4A tanlang.`);
  const big = F.files.find(f => f.size > 1024 * 1048576); if(big) return auFErr(`«${big.name}» 1 GB dan katta. Uni qismlarga bo'ling.`);
  if(F.pos && !(+F.pos >= 1)) return auFErr("Qism raqami 1 yoki undan katta son bo'lsin.");
  let SM, st;
  try{ ({ S: SM, st } = await S.fb.storage()); }catch(e){ return auFErr("Firebase Storage ulanmadi: " + (e.message || e) + ". AUDIO.md dagi «Firebase Storage'ni yoqish» bo'limini bajaring."); }
  const U = AUS.up = { pct: 0, txt: "Tayyorlanmoqda…", stop: false, task: null, done: [] };
  addEventListener("beforeunload", auWarnLeave);
  render();
  const total = F.files.reduce((s, f) => s + f.size, 0) + (F.cover ? F.cover.size : 0); let sent = 0;
  const put = (file, path, mime, label) => new Promise((res, rej) => {
    const task = U.task = SM.uploadBytesResumable(SM.ref(st, path), file, { contentType: mime, cacheControl: "public, max-age=31536000" });
    task.on("state_changed", s => { const now = sent + s.bytesTransferred; auProg(Math.min(99, Math.floor(now / total * 100)), `${label} · ${auMB(now)} / ${auMB(total)}`); },
      rej, async () => { sent += file.size; U.done.push(path); try{ res(await SM.getDownloadURL(task.snapshot.ref)); }catch(e){ rej(e); } });
  });
  const safe = n => n.normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-80);
  try{
    const parts = [];
    for(let i = 0; i < F.files.length; i++){
      if(U.stop) throw { code: "storage/canceled" };
      const f = F.files[i], mime = auMime(f), dur = await auDurOf(f);
      const path = `audiobooks/${F.id}/${Date.now()}-${safe(f.name)}`;
      const url = await put(f, path, mime, `${i + 1}/${F.files.length}: ${f.name}`);
      parts.push({ url, sp: path, dur, size: f.size, mime, name: f.name.replace(/\.[^.]+$/, "").slice(0, 100) });
    }
    let cover = null;
    if(F.cover && !U.stop){ const path = `audiobooks/${F.id}/cover-${Date.now()}-${safe(F.cover.name)}`; cover = { url: await put(F.cover, path, F.cover.type || "image/jpeg", "Muqova"), sp: path }; }
    if(U.stop) throw { code: "storage/canceled" };
    auProg(99, "Saytga yozilmoqda…");
    const t = await S.fb.token();
    const r = await fetch("/api/audio", { method: "POST", headers: { authorization: "Bearer " + t, "content-type": "application/json" },
      body: JSON.stringify({ add: { id: F.id, title, author: F.book ? undefined : F.author.trim(), pos: F.pos ? +F.pos : 0, parts, cover } }) });
    const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.error || "Server xatosi " + r.status);
    AUS.up = null; removeEventListener("beforeunload", auWarnLeave);
    AUS.form = null; AUS.open = F.id; toast(`✅ «${title}» — ${parts.length} qism yuklandi`, 4000);
    await loadAudio(true); render();
  }catch(e){
    const done = U.done.slice(); AUS.up = null; removeEventListener("beforeunload", auWarnLeave);
    auStorageDel(done);   // chala yuklangan fayllar Storage'da qolmasin
    const c = (e && e.code) || "";
    const m = c === "storage/canceled" ? "Yuklash to'xtatildi." : c === "storage/unauthorized" ? "Ruxsat yo'q: Firebase → Storage → Rules ga storage.rules ni qo'yib Publish qiling (AUDIO.md)."
      : /no-default-bucket|bucket-not-found|project-not-found/.test(c) ? "Firebase Storage yoqilmagan yoki FIREBASE_CONFIG da storageBucket yo'q (AUDIO.md)."
      : /retry-limit|network/i.test(c + (e && e.message)) ? "Internet uzildi. Qaytadan urinib ko'ring." : "Xatolik: " + ((e && e.message) || c || e);
    if(S.tab === "a-audio") render(); auFErr(m);
  }
}
