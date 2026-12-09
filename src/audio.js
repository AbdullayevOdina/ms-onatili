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
  if(AUS.open){ const b = (AUS.books || []).find(x => x.id === AUS.open); if(b) return renderAudioBook(b, admin); AUS.open = null; }
  const L = AUS.books;
  const q = (AUS.q || "").trim().toLowerCase();
  const list = (L || []).filter(b => !q || (b.title + " " + b.author).toLowerCase().includes(q));
  const hint = admin ? `<p class="muted" style="margin:8px 0 0">➕ Yangi kitob qo'shish: Telegram botda <b>/audio</b> yozing (yoki «🎧 Audiokitoblar» tugmasi) → nom → muallif → audio fayllar (har biri 20 MB gacha) → ✅ Tayyor.</p>` : "";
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
        <div class="row" style="justify-content:center;gap:8px"><button class="chip" id="auRate" title="Tezlik">${AUS.rate}×</button>${admin ? `<button class="btn danger sm" id="auDel">🗑 O'chirish</button>` : ""}</div>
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
      if(AUS.cur && AUS.cur.id === b.id){ AU.pause(); AUS.cur = null; auBar(); } AUS.books = AUS.books.filter(x => x.id !== b.id); AUS.open = null; toast("O'chirildi"); render(); }
    catch(e){ toast("Xatolik: " + e.message); } });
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
