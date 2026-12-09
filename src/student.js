/* Yangi alifbo harflari tugmalari (yozma javoblar uchun) */
const ABK = ["Ö", "ö", "Ğ", "ğ", "Ş", "ş", "Ç", "ç", "ʼ"];
function bindAbk(root){ root.querySelectorAll("[data-ak]").forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => { const inp = b.closest(".gin").querySelector("input"), c = b.dataset.ak, p = inp.selectionStart ?? inp.value.length;
  inp.value = inp.value.slice(0, p) + c + inp.value.slice(inp.selectionEnd ?? p); inp.focus(); inp.setSelectionRange(p + c.length, p + c.length); inp.dispatchEvent(new Event("input")); }; }); }
/* ============== O'QUVCHI: MAVZULAR ============== */
function ringSvg(p, color){
  const r = 19, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, p)) / 100);
  return `<svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="23" cy="23" r="${r}" fill="none" stroke="${color || "var(--accent)"}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
}
function topicProgress(tid, atts){ const t = bestPct(tid, "test", atts), o = bestPct(tid, "open", atts); return { t, o, p: Math.round(((t ?? 0) + (o ?? 0)) / 2), any: t !== null || o !== null }; }
function renderNoBooks(){
  main.innerHTML = `<section class="card hero"><h1>Salom, ${esc(((S.profile && S.profile.name) || "").split(" ")[0] || "o'quvchi")}! 👋</h1>
    <p style="margin:0">Sizga hali kitob ochilmagan. Ustozingiz mavzularni ochgach, ular shu yerda paydo bo'ladi.</p></section>
    <div class="card"><p class="muted" style="margin:0">Savollar bo'lsa: ${typeof contactHtml === "function" ? contactHtml() : ""}</p></div>`;
}
function renderHome(){
  const acc = accessInfo(), atts = S.me.attempts || [], P = myPass();
  // Joriy kitob: tanlangan, aks holda davom etiladigan mavzu turgan kitob
  const VS = visSections();
  if(!VS.length) return renderNoBooks();
  if(!S.sec || !VS.some(x => x.id === S.sec)){ const nx = TOPICS.find(t => acc.ok.has(t.id) && !topicPassed(t.id, P, atts) && VS.some(x => x.id === t.sec.id)); S.sec = nx ? nx.sec.id : VS[0].id; }
  const sec = secById(S.sec);
  const passedN = sec.topics.filter(t => topicPassed(t.id, P, atts)).length;
  const openN = sec.topics.filter(t => acc.ok.has(t.id)).length;
  const tp = totalPts(S.uid), lv = levelOf(tp), st = streakOf(atts);
  const nextT = sec.topics.find(t => acc.ok.has(t.id) && !topicPassed(t.id, P, atts));
  const bookBtn = (x, cls) => { const n = x.topics.filter(t => topicPassed(t.id, P, atts)).length, o = x.topics.filter(t => acc.ok.has(t.id)).length;
    return `<button class="book ${cls || ""} ${x.id === sec.id ? "on" : ""}" data-sec="${x.id}" aria-selected="${x.id === sec.id}"><span class="bi">${x.ico}</span><span><b>${esc(x.title)}</b><span class="bm">${x.topics.length} mavzu · ${o ? o + " ta ochiq · " + n + " ta o'tilgan" : "hali ochilmagan"}</span></span></button>`; };
  // Guruhlangan kitoblar (masalan, Maktab darsliklari): bitta kartochka, bosilsa ichidagi sinf darsliklari ochiladi
  const tops = [], seenG = {};
  VS.forEach(x => { if(!x.group) return tops.push(x); if(seenG[x.group]) return seenG[x.group].items.push(x); seenG[x.group] = { group: x.group, items: [x] }; tops.push(seenG[x.group]); });
  const grpBtn = g => { const on = g.items.some(x => x.id === sec.id), tn = g.items.reduce((s, x) => s + x.topics.length, 0);
    return `<button class="book grp ${on ? "on" : ""}" data-grp="${esc(g.group)}" aria-expanded="${on}"><span class="bi">🏫</span><span><b>${esc(g.group)}</b><span class="bm">${g.items.length} ta darslik · ${tn} mavzu ${on ? "▴" : "▾"}</span></span></button>`; };
  const curG = tops.find(x => x.items && x.items.some(y => y.id === sec.id));
  const secTabs = VS.length < 2 ? "" : `<div class="booktabs" role="tablist">${tops.map(x => x.items ? grpBtn(x) : bookBtn(x)).join("")}</div>${curG ? `<div class="booktabs subbooks"><span class="sbh">🏫 ${esc(curG.group)}:</span>${curG.items.map(x => bookBtn(x, "sm")).join("")}</div>` : ""}`;
  const notGroup = !isTeacher() && !myGroups().length;
  main.innerHTML = `
  <section class="card hero">
    <div class="row between"><span class="pill">${sec.ico} ${esc(sec.title)} · o'tish chegarasi ${P}%</span><span class="pill">${lvlIco(lv.i, 16)} ${esc(lv.name)}${st ? " · 🔥 " + st : ""}</span></div>
    <h1>Salom, ${esc(((S.profile && S.profile.name) || "").split(" ")[0] || "o'quvchi")}! 👋</h1>
    <p class="muted" style="margin:0">Har bir mavzuda nazariya, 30 ta test va 20 ta yozma savol bor. Mavzu testlaridan ${P}% olsangiz, keyingi mavzu ochiladi.</p>
    <div class="stats"><div><b>${passedN}/${sec.topics.length}</b>o'zlashtirilgan</div><div><b>${openN}</b>ochiq mavzu</div><div><b>${tp}</b>ball</div></div>
    ${nextT ? `<div><button class="btn herocta" data-t="${nextT.id}">▶ Davom etish: ${nextT.n}-mavzu</button></div>` : ""}
  </section>
  ${notGroup && isOpenU(S.uid) ? `<div class="note">👤 Siz <b>Mehmon</b> rejimidasiz${tierOf(S.uid) === "free" ? ` (🆓 Free): har bo'limning birinchi ${+plansCfg().free.n || 3} ta mavzusi ochiq. Barcha mavzular uchun <a href="#" id="goProf">⭐ Pro obuna</a>.` : "."}</div>` : notGroup ? `<div class="note">Siz hali guruhga biriktirilmagansiz. Mavzular o'qituvchingiz guruhingizga ochganda paydo bo'ladi.</div>` : ""}
  ${secTabs}
  ${dueBannerHtml()}${myNotesHtml()}
  <div class="grid" style="gap:18px">${sec.blocks.map(b => `<section class="blk"><h3>${esc(b.name)}</h3><div class="topics">${b.topics.map(t => {
    const open = acc.ok.has(t.id), lk = acc.locked.get(t.id), pr = topicProgress(t.id, atts), passed = topicPassed(t.id, P, atts);
    let meta, ring;
    if(open){ meta = pr.any ? `Test: ${pr.t === null ? "—" : pr.t + "%"} · Yozma: ${pr.o === null ? "—" : pr.o + "%"}${passed ? " · ✅ o'tildi" : ""}` : "Nazariya · 30 test · 20 yozma"; ring = ringSvg(pr.p, passed ? "var(--ok)" : "var(--accent)") + `<span class="num">${passed ? "✓" : t.n}</span>`; }
    else if(typeof lk === "string"){ meta = lk; ring = ringSvg(0) + `<span class="lock">⭐</span>`; }
    else if(lk){ meta = `🔒 ${lk.prev.n}-mavzudan ${lk.P}% oling`; ring = ringSvg(0) + `<span class="lock">🔒</span>`; }
    else { meta = "🔒 Hali ochilmagan"; ring = ringSvg(0) + `<span class="lock">🔒</span>`; }
    return `<button class="topic ${open ? "" : "locked"} ${passed ? "passed" : ""}" data-t="${t.id}" style="--p:${open ? pr.p : 0}%"><span class="tb">${passed ? "✓ " : open ? "" : "🔒 "}${esc(t.id)}</span><span class="tx"><span class="t">${esc(t.title)}</span><span class="m">${meta}</span></span><span class="ring">${ring}</span><i class="tpb"></i></button>`; }).join("")}</div></section>`).join("")}</div>`;
  main.querySelectorAll("[data-t]").forEach(b => b.onclick = () => openTopic(b.dataset.t));
  main.querySelectorAll("[data-sec]").forEach(b => b.onclick = () => { S.sec = b.dataset.sec; render(); });
  main.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => { const g = tops.find(x => x.items && x.group === b.dataset.grp); if(g && !g.items.some(x => x.id === sec.id)){ S.sec = g.items[0].id; render(); } });
  const gp = $("#goProf"); if(gp) gp.onclick = e => { e.preventDefault(); go("profil"); };
}
async function openTopic(id, sub){
  const acc = accessInfo();
  if(!READY.has(id)){ toast("⏳ Bu mavzu tayyorlanmoqda — tez orada qo'shiladi."); return; }
  if(!acc.ok.has(id) && !S.forceOpen && typeof acc.locked.get(id) === "string"){ const t = topicById(id);
    return openModal(`<div style="font-size:2.4rem;text-align:center">⭐</div><h2 style="text-align:center">${t.n}. ${esc(t.title)}</h2><p class="muted" style="text-align:center;margin:0">Bu mavzu <b>Pro</b> yoki <b>Max</b> obunada ochiladi. Obunani Profil bo'limida Telegram orqali to'lab olasiz.</p>
      <div class="row" style="justify-content:center;gap:8px"><button class="btn ghost" id="lkX">Yopish</button><button class="btn" id="lkPro">⭐ Obuna olish</button></div>`, r => { r.querySelector("#lkX").onclick = closeModal; r.querySelector("#lkPro").onclick = () => { closeModal(); go("profil"); }; });
  }
  if(!acc.ok.has(id) && !S.forceOpen){
    const lk = acc.locked.get(id), t = topicById(id);
    openModal(`<div style="font-size:2.4rem;text-align:center">🔒</div><h2 style="text-align:center">${t.n}. ${esc(t.title)}</h2><p class="muted" style="margin:0;text-align:center">${lk ? `Bu mavzu ochilishi uchun <b>${lk.prev.n}-mavzu</b> testlaridan (30 talik test va 20 talik yozma) kamida <b>${lk.P}%</b> to'plang.` : "Bu mavzuni hali o'qituvchingiz ochmagan."}</p><div class="row" style="justify-content:center">${lk ? `<button class="btn" id="goPrev">${lk.prev.n}-mavzuga o'tish</button>` : ""}<button class="btn ghost" id="lkClose">Yopish</button></div>`, r => {
      r.querySelector("#lkClose").onclick = closeModal; const gp = r.querySelector("#goPrev"); if(gp) gp.onclick = () => { closeModal(); openTopic(lk.prev.id); }; });
    return;
  }
  S.view = "topic"; S.topic = id; S.sec = topicById(id).sec.id; S.sub = sub || "nazariya"; S.review = null; S.mode === "student" || (S.mode = "student");
  main.innerHTML = `<div class="card muted">Yuklanmoqda…</div>`;
  try{ await loadTopic(id); }catch(e){ main.innerHTML = `<div class="card">Mavzuni yuklab bo'lmadi. Internetni tekshirib, sahifani yangilang.</div>`; return; }
  render(); window.scrollTo(0, 0);
}

/* ============== MAVZU SAHIFASI ============== */
function renderTopic(){
  const t = topicById(S.topic), d = S.data[S.topic];
  if(!d){ openTopic(S.topic, S.sub); return; }
  const P = myPass(), atts = S.me.attempts || [], pr = topicProgress(t.id, atts), passed = topicPassed(t.id, P, atts);
  const subs = [["nazariya", "📖 Nazariya"], ["flash", "🃏 Kartochkalar"], ["test", "📝 30 ta test"], ["open", "✍️ 20 ta yozma"], ["ustoz", "🤖 AI ustoz"]];
  let body = "";
  if(S.sub === "nazariya") body = theoryHTML(d);
  else if(S.sub === "ustoz") body = chatHTML(t);
  else if(S.sub === "flash") body = flashHTML(t, d);
  else body = S.review && S.review.kind === S.sub && S.review.att.topic === t.id ? reviewHTML() : startHTML(S.sub);
  main.innerHTML = `<div class="tpanel"><button id="back" class="tback" aria-label="Mavzular ro'yxatiga qaytish">← <span>Orqaga</span></button>
      <button class="tbook" id="bookBtn" title="${esc(t.sec.title)} — barcha mavzular"><span class="tbi">${t.sec.ico}</span><span class="tbn">${esc(t.sec.title)}</span></button>
      <div class="tttl"><span class="tnum">${t.n}</span><h1>${esc(t.title)}</h1></div>${S.arGame && !S.arGame.done ? `<button class="btn sm" id="arBack">⚔️ O'yinga qaytish</button>` : S.role === "student" ? `<button class="btn ghost sm" id="miniQ" title="Shu mavzu bo'yicha 3 daqiqalik tezkor savollar">📺 Mini-quiz</button>` : ""}</div>
    <div class="row between" style="margin:2px 0 8px">${passed ? `<span class="pill ok">✅ O'zlashtirildi</span>` : `<span class="pill gray">Test: ${pr.t ?? "—"}${pr.t === null ? "" : "%"} · Yozma: ${pr.o ?? "—"}${pr.o === null ? "" : "%"} · kerak ${P}%</span>`}</div>
    <div class="sub" role="tablist">${subs.map(([k, l]) => `<button data-sub="${k}" aria-selected="${S.sub === k}">${l}</button>`).join("")}</div>${body}`;
  $("#back").onclick = () => { S.view = "home"; S.tab = "mavzu"; S.review = null; render(); window.scrollTo(0, 0); };
  const ab = $("#arBack"); if(ab) ab.onclick = () => { S.view = "arena-game"; render(); };
  const mq = $("#miniQ"); if(mq) mq.onclick = () => { if(!S.ar) return toast("Arena yuklanmoqda…"); arStart("mini", { topic: t.id }); };
  $("#bookBtn").onclick = () => { S.sec = t.sec.id; S.view = "home"; S.tab = "mavzu"; S.review = null; render(); window.scrollTo(0, 0); };
  main.querySelectorAll("[data-sub]").forEach(b => b.onclick = () => { S.sub = b.dataset.sub; S.review = null; render(); });
  main.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { S.sub = b.dataset.go; S.review = null; render(); window.scrollTo(0, 0); });
  const st = $("#startRun"); if(st) st.onclick = () => startTopicRun(S.topic, S.sub);
  bindReview(); bindChat(t); bindFlash();
}
/* ============== FLASH KARTOCHKALAR ============== */
function flashCards(d){
  const out = [];
  (d.theory || []).forEach(sc => sc.p.forEach(p => { const m = p.match(/^<b>([^<]{2,60})<\/b>\s*[—–:-]\s*([\s\S]{8,})$/); if(m) out.push({ f: m[1], b: m[2], k: "Atama" }); }));
  (d.open || []).forEach(q => out.push({ f: q.q, b: `<b>${esc(q.a[0])}</b>${q.s ? `<div class="fcs">${q.s}</div>` : ""}`, k: "Savol" }));
  return out;
}
function flashHTML(t, d){
  if(!S.fc || S.fc.topic !== t.id){ const n = flashCards(d).length; S.fc = { topic: t.id, i: 0, flip: false, ord: [...Array(n).keys()] }; }
  const cards = flashCards(d), f = S.fc, c = cards[f.ord[f.i]];
  if(!c) return `<section class="card muted">Bu mavzuda kartochkalar yo'q.</section>`;
  return `<section class="card fcwrap"><div class="row between"><span class="pill gray">${f.i + 1} / ${cards.length} · ${c.k}</span><button class="btn ghost sm" id="fcMix">🔀 Aralashtirish</button></div>
    <button class="fc ${f.flip ? "flip" : ""}" id="fcCard" aria-label="Kartochkani aylantirish"><span class="fci"><span class="fcf"><span class="fck">${c.k === "Atama" ? "📌 Atama" : "❓ Savol"}</span><span class="fct">${c.f}</span><span class="fch">Javobni ko'rish uchun bosing</span></span><span class="fcb"><span class="fck">✅ Javob</span><span class="fct">${c.b}</span></span></span></button>
    <div class="row" style="justify-content:center;gap:10px"><button class="btn ghost" id="fcPrev" ${f.i ? "" : "disabled"}>← Oldingi</button><button class="btn ghost" id="fcFlip">↻ Aylantirish</button><button class="btn" id="fcNext" ${f.i < cards.length - 1 ? "" : "disabled"}>Keyingi →</button></div>
    <p class="muted" style="margin:0;text-align:center;font-size:.85rem">Klaviatura: ← → — o'tish, probel — aylantirish</p></section>`;
}
function bindFlash(){
  const card = $("#fcCard"); if(!card) return; const f = S.fc;
  const mv = k => { const n = f.ord.length; const j = f.i + k; if(j < 0 || j >= n) return; f.i = j; f.flip = false; render(); };
  card.onclick = $("#fcFlip").onclick = () => { f.flip = !f.flip; card.classList.toggle("flip", f.flip); };
  $("#fcPrev").onclick = () => mv(-1); $("#fcNext").onclick = () => mv(1);
  $("#fcMix").onclick = () => { for(let i = f.ord.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [f.ord[i], f.ord[j]] = [f.ord[j], f.ord[i]]; } f.i = 0; f.flip = false; render(); };
  if(!window.__fcKey){ window.__fcKey = true; document.addEventListener("keydown", e => { if(S.view !== "topic" || S.sub !== "flash" || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const b = e.key === "ArrowRight" ? "#fcNext" : e.key === "ArrowLeft" ? "#fcPrev" : e.key === " " ? "#fcFlip" : null; const el = b && $(b); if(el && !el.disabled){ e.preventDefault(); el.click(); } }); }
}
/* ============== ASAR KARTASI: muqova, muallif portreti, qiziqarli fakt ============== */
function hue(s){ let h = 0; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function workInfo(t){ const s = String(t.title), m = s.match(/^(.*?)\s+—\s+([^—]+)$/); if(!m) return null;
  const q = m[1].match(/^["“«](.+?)["”»]\s*(.*)$/), name = q ? q[1] : m[1].replace(/\s*\(.+\)$/, ""), rest = q ? q[2] : ((m[1].match(/\((.+)\)$/) || [])[1] || "");
  return { name, sub: rest.replace(/^[–-]\s*/, "").replace(/^\((.+)\)$/, "$1"), author: m[2].trim() }; }
function initials(n){ return String(n).split(/[\s.]+/).filter(w => /^[A-ZÖĞŞÇ]/.test(w)).slice(-2).map(w => w[0]).join("") || "✍"; }
function workCardHTML(t, d){
  const w = t.sec.id === "idc4" ? workInfo({ title: d.title || t.title }) : null;
  if(!w && !d.fakt) return "";
  const h = hue(d.title || t.title);
  const cover = w ? `<div class="wcov" style="--h:${h}"><span class="wcl"></span><span class="wct">${esc(w.name)}</span><span class="wca">${esc(w.author)}</span></div>` : "";
  const auth = w ? `<div class="wau"><span class="avt" style="--h:${(h + 140) % 360}">${esc(initials(w.author))}</span><span><span class="muted" style="font-size:.8rem">Muallif</span><b>${esc(w.author)}</b>${w.sub ? `<span class="muted" style="font-size:.85rem">${esc(w.sub)}</span>` : ""}</span></div>` : "";
  const fakt = d.fakt ? `<div class="fakt"><b>💡 Qiziqarli fakt</b><p>${d.fakt}</p></div>` : "";
  return `<section class="card wcard">${cover}<div class="wbody">${auth}${fakt}</div></section>`;
}
function theoryHTML(d){
  const t = topicById(d.id || S.topic);
  return `${t ? workCardHTML(t, d) : ""}<section class="card th"><p class="note" style="margin:0"><b>Maqsad:</b> ${esc(d.goal)}</p></section>
  ${d.theory.map(s => `<section class="card th"><h2>${s.h}</h2>${s.p.map(p => `<p>${p}</p>`).join("")}</section>`).join("")}
  <section class="card th"><h2>Yechilgan misollar</h2>${d.examples.map((e, i) => `<div class="ex"><div class="q"><span class="qn">${i + 1}</span> ${e.q}</div><details><summary>Yechimni ko'rish</summary><p>${e.s}</p><p class="ans">Javob: ${esc(e.a)}</p></details></div>`).join("")}</section>
  <section class="card row between"><span>Nazariyani o'qib bo'ldingizmi? Tushunmagan joyingizni <b>🤖 AI ustoz</b>dan so'rang.</span>
    <span class="row"><button class="btn" data-go="test">30 ta testni boshlash</button><button class="btn ghost" data-go="open">20 ta yozma</button></span></section>`;
}
function startHTML(kind){
  const k = KINDS[kind], key = keyOf(S.topic, kind), d = S.data[S.topic];
  const n = kind === "test" ? d.mcq.length : d.open.length;
  const past = (S.me.attempts || []).filter(a => a.test === key).slice(-5).reverse();
  const first = !(S.me.attempts || []).some(a => a.test === key) && !boardEv(S.uid).some(e => e.k === key);
  return `<section class="card grid">
    <div class="row between"><h2>${k.label}: ${n} ta savol</h2>${first ? `<span class="pill gold">⭐ 1-urinish — reytingga ball beriladi</span>` : `<span class="pill gray">Qayta urinish — ball berilmaydi</span>`}</div>
    <ul style="margin:0;padding-left:20px;display:grid;gap:4px">
      <li>Vaqt: <b>${k.min} daqiqa</b>. Vaqt tugasa, javoblar avtomatik topshiriladi.</li>
      <li>${kind === "test" ? "Har bir savolda 4 ta variant (A, B, C, D), bittasi to'g'ri." : "Javobni so'z yoki so'z birikmasi bilan yozing. Yangi alifbo harflari uchun Ö Ğ Ş Ç ʼ tugmalari bor; eski yozuvda (oʻ, gʻ, sh, ch) yozsangiz ham to'g'ri hisoblanadi. Katta-kichik harf ahamiyatsiz."}</li>
      <li>Noto'g'ri javob uchun ball ayrilmaydi — har bir savolga javob bering.</li>
      <li>Oxirida har bir savolning yechimi va <b>🤖 "Nega xato?"</b> AI tushuntirishi bo'ladi.</li>
    </ul>
    <div class="row"><button class="btn" id="startRun">▶ Boshlash</button></div>
    ${past.length ? `<div><h3 style="margin:6px 0">Oldingi urinishlar</h3><div class="tbl"><table><thead><tr><th>Sana</th><th class="n">Natija</th><th class="n">Vaqt</th></tr></thead><tbody>${past.map(a => `<tr><td>${esc(fmtDate(a.at))}</td><td class="n">${sPill(a.score, a.total)}</td><td class="n">${Math.round((a.sec || 0) / 60)} daq</td></tr>`).join("")}</tbody></table></div></div>` : ""}
  </section>`;
}

/* ============== TEST JARAYONI (aralash savollar: mc / open) ============== */
function topicQs(d, kind){ return kind === "test" ? d.mcq.map((q, i) => ({ t: "mc", q: q.q, o: q.o, a: q.a, s: q.s, src: { key: keyOf(d.id, "test"), i } })) : d.open.map((q, i) => ({ t: "open", q: q.q, a: q.a, s: q.s, src: { key: keyOf(d.id, "open"), i } })); }
async function startTopicRun(tid, kind){
  const d = await loadTopic(tid);
  startRun({ key: keyOf(tid, kind), topic: tid, kind, title: `${topicById(tid).n}. ${topicById(tid).title} · ${KINDS[kind].label}`, qs: topicQs(d, kind), min: KINDS[kind].min });
}
function startRun(o){
  S.active = { ...o, ans: o.qs.map(q => q.t === "mc" ? null : ""), start: Date.now(), end: Date.now() + o.min * 60000, done: false };
  S.review = null; render(); window.scrollTo(0, 0); startTimer();
}
function startTimer(){ stopTimer(); S.tick = setInterval(() => { const a = S.active; if(!a || a.done){ stopTimer(); return; }
  const left = Math.max(0, a.end - Date.now()); const el = $("#timer"); if(el){ el.textContent = mmss(left); el.classList.toggle("low", left < 5 * 60000); }
  if(left <= 0){ stopTimer(); toast("Vaqt tugadi — javoblar topshirildi."); finishRun(); } }, 1000); }
function stopTimer(){ if(S.tick){ clearInterval(S.tick); S.tick = null; } }
const mmss = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const answered = a => a.ans.filter(x => x !== null && String(x).trim() !== "").length;
function renderRun(){
  const a = S.active; if(a.done){ return renderRunResult(); }
  main.innerHTML = `<div class="crumbs">${esc(a.title)}</div>
    <div class="qs">${a.qs.map((q, i) => `<article class="qcard"><div class="qhead"><span class="qn">${i + 1}</span><div>${q.q}</div></div>${q.t === "mc"
      ? `<div class="opts" role="radiogroup">${q.o.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}" ${a.ans[i] === j ? "checked" : ""}><span class="L">${"ABCD"[j]})</span><span>${o}</span></label>`).join("")}</div>`
      : `<div class="gin"><label class="muted" for="g${i}">Javob:</label><input id="g${i}" data-i="${i}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a.ans[i])}"><span class="abk">${ABK.map(c => `<button type="button" data-ak="${c}">${c}</button>`).join("")}</span></div>`}</article>`).join("")}</div>
    <div class="foot"><span class="timer" id="timer">${mmss(a.end - Date.now())}</span><div class="progress"><i id="prog" style="width:${pct(answered(a), a.qs.length)}%"></i></div><span id="cnt" class="muted">${answered(a)}/${a.qs.length}</span><button class="btn" id="finish">Topshirish</button></div>`;
  const upd = () => { $("#prog").style.width = pct(answered(a), a.qs.length) + "%"; $("#cnt").textContent = answered(a) + "/" + a.qs.length; };
  main.querySelectorAll("input[type=radio]").forEach(r => r.onchange = () => { a.ans[+r.name.slice(1)] = +r.value; upd(); });
  main.querySelectorAll(".gin input").forEach(inp => inp.oninput = () => { a.ans[+inp.dataset.i] = inp.value; upd(); });
  bindAbk(main);
  $("#finish").onclick = () => { const left = a.qs.length - answered(a);
    if(left) openConfirm(`${left} ta savolga javob berilmagan. Baribir topshirasizmi?`, finishRun); else finishRun(); };
}
async function finishRun(){
  const a = S.active; if(!a || a.done) return; stopTimer();
  const pts = a.qs.map((q, i) => gradeQ(q, a.ans[i])), res = pts.map(x => x === 1);
  const score = pts.reduce((x, y) => x + y, 0), wrong = res.map((ok, i) => ok ? null : i).filter(i => i !== null), half = pts.map((x, i) => x === 0.5 ? i : null).filter(i => i !== null);
  const sec = Math.round((Date.now() - a.start) / 1000), now = new Date().toISOString();
  a.done = true; a.res = res; a.score = score; a.wrong = wrong; a.sec = sec;
  const before = snapshotProgress();
  if(a.key === "XATO"){ await finishMistakes(a, res); render(); return; }
  if(a.key === "DAILY"){ await finishDaily(a); render(); return; }
  const att = { id: rid(), test: a.key, topic: a.topic, kind: a.kind, score, total: a.qs.length, wrong, ...(half.length ? { half } : {}), ans: a.ans, sec, at: now };
  const first = !(S.me.attempts || []).some(x => x.test === a.key) && !boardEv(S.uid).some(e => e.k === a.key);
  a.att = att; a.first = first; a.saved = "saving";
  S.review = { kind: a.kind, att, first, pts: first ? score : 0 }; S.active = null; S.sub = a.kind; S.view = "topic"; S.topic = a.topic;
  render(); window.scrollTo(0, 0);
  if(S.mode === "student" && !isTeacher()){
    const attempts = [...(S.me.attempts || []), att].slice(-400);
    try{
      await S.db.doc("results/" + S.uid).set({ name: S.profile.name, attempts, fixed: S.me.fixed || {}, daily: S.me.daily || null, updatedAt: now });
      S.me = { ...S.me, attempts };
      if(first){ const ev = [...boardEv(S.uid), { k: a.key, p: score, t: att.total, at: Date.now(), c: TESTS[a.key].topic.sec.id }]; S.board[S.uid] = { name: S.profile.name, ev };
        try{ await S.db.doc("board/" + S.uid).set({ name: S.profile.name, ev, um: Date.now() }); }catch(e){} }
      S.review.saved = true;
      tgNotify();
      if(first && typeof arStudyXp === "function"){ const ax = await arStudyXp(Math.round(10 * score / Math.max(1, att.total))); if(ax){ S.review.axp = ax; toast(`⚔️ +${ax} Arena XP`); } }
    }catch(e){ S.review.saved = false; }
    render(); queueCelebrations(before);
  } else { S.review.saved = "staff"; render(); }
}
function renderRunResult(){ S.active = null; render(); }

/* ============== NATIJA VA YECHIMLAR ============== */
function reviewHTML(){
  const { kind, att } = S.review, d = S.data[att.topic], qs = topicQs(d, kind), p = pct(att.score, att.total), P = myPass();
  const passedNow = p >= P;
  const savedTxt = S.review.saved === "saving" ? `<span class="pill gray">Saqlanmoqda…</span>` : S.review.saved === false ? `<span class="pill bad">Saqlanmadi — internetni tekshiring</span>` : S.review.saved === "staff" ? `<span class="pill gray">Xodim rejimi — natija saqlanmaydi</span>` : `<span class="pill ok">✓ Saqlandi</span>`;
  return `<section class="card grid">
      <div class="row between"><div><div class="score">${att.score}/${att.total}</div><div class="muted">${p}% · ${Math.round(att.sec / 60)} daqiqa${(att.half || []).length ? ` · ½ ball: ${att.half.length} ta` : ""}</div></div><div class="grid" style="justify-items:end;gap:6px">${pctPill(p)}${savedTxt}</div></div>
      ${S.review.first ? `<div class="pill gold" style="justify-self:start">🏆 Reytingga +${S.review.pts} ball</div>` : `<div class="muted" style="font-size:.9rem">Qayta urinish — reytingga ball qo'shilmaydi.</div>`}
      <p style="margin:0">${passedNow ? `Ajoyib! Bu qismdan o'tish chegarasi (${P}%) bajarildi.` : `O'tish uchun kamida ${P}% kerak. Xatolaringiz yechimini ko'rib, qayta urinib ko'ring — AI ustoz yordam beradi.`}</p>
      <div class="row"><button class="btn" id="retry">↻ Qayta ishlash</button><button class="btn ghost" data-go="nazariya">Nazariyaga qaytish</button>${att.wrong.length ? `<button class="btn ghost" id="onlyWrong">${S.onlyWrong ? "Hammasini ko'rsatish" : "Faqat xatolar"}</button>` : ""}</div>
    </section>
    <div class="qs">${qs.map((q, i) => { const ok = !att.wrong.includes(i), hf = (att.half || []).includes(i), my = att.ans[i];
      if(S.onlyWrong && ok) return "";
      const body = q.t === "mc" ? `<div class="opts">${q.o.map((o, j) => `<div class="opt ${j === q.a ? "isright" : (j === my ? "iswrong" : "")}"><span class="L">${"ABCD"[j]})</span><span>${o}</span></div>`).join("")}</div>`
        : `<div class="gin"><span class="muted">Sizning javobingiz:</span> <b class="code">${esc(my || "—")}</b> <span class="muted">· To'g'ri javob:</span> <b class="ans">${esc(q.a[0])}</b></div>`;
      const k = att.id + "-" + i;
      return `<article class="qcard ${ok ? "right" : hf ? "half" : "wrong"}"><div class="qhead"><span class="qn">${i + 1}</span><div>${q.q}</div></div>${body}
        <div class="fb ${ok ? "ok" : hf ? "hf" : "bad"}">${ok ? "✓ To'g'ri" : hf ? "½ Qisman to'g'ri — 0,5 ball" : (my === null || my === "" ? "Javob berilmagan" : "✗ Noto'g'ri")}</div>
        <div class="sol"><b>Yechim:</b> ${q.s}</div>
        ${!ok ? `<div class="row"><button class="aibtn" data-why="${i}" ${S.aiBusy[k] ? "disabled" : ""}>${S.aiBusy[k] ? "🤖 AI o'ylayapti…" : "🤖 Nega xato? AI tushuntirsin"}</button></div>` : ""}${aiBox(k)}
      </article>`; }).join("")}</div>`;
}
function bindReview(){
  const r = $("#retry"); if(r) r.onclick = () => { S.onlyWrong = false; startTopicRun(S.review.att.topic, S.review.kind); };
  const ow = $("#onlyWrong"); if(ow) ow.onclick = () => { S.onlyWrong = !S.onlyWrong; render(); };
  main.querySelectorAll("[data-why]").forEach(b => b.onclick = () => explainWrong(+b.dataset.why));
}
function explainWrong(i){
  const { kind, att } = S.review, d = S.data[att.topic], q = topicQs(d, kind)[i];
  const my = q.t === "mc" ? (att.ans[i] === null ? "javob bermagan" : "ABCD"[att.ans[i]] + ") " + q.o[att.ans[i]]) : (att.ans[i] || "javob bermagan");
  const right = q.t === "mc" ? "ABCD"[q.a] + ") " + q.o[q.a] : q.a[0];
  runAI(att.id + "-" + i, { prompt: `O'quvchi quyidagi savolda xato qildi. Yoz:\n1) O'quvchi qayerda adashgan bo'lishi mumkin (uning javobiga qarab).\n2) To'g'ri yechim — 3–6 qisqa qadamda.\n3) Shunga o'xshash bitta mashq (javobini oxirida qavsda ber).\n\nMavzu: ${topicById(att.topic).title}\nSavol: ${stripTags(q.q)}\nO'quvchining javobi: ${stripTags(my)}\nTo'g'ri javob: ${stripTags(right)}\nTayyor yechim: ${stripTags(q.s)}` });
}

/* ============== AI USTOZ (mavzu bo'yicha suhbat) ============== */
function chatHTML(t){
  const c = S.chat[t.id] || [], busy = S.aiBusy["chat-" + t.id];
  return `<section class="card grid">
    <div class="row between"><h2>🤖 AI ustoz · ${t.n}-mavzu</h2>${aiLeftHtml()}</div>
    <p class="muted" style="margin:0">Mavzu bo'yicha istalgan savolni bering: "EKUB qanday topiladi?", "3-misolni tushunmadim", "menga shunga o'xshash misol ber". Ustoz javobni darrov aytmay, o'ylashga yordam beradi.</p>
    <div class="chat" id="chatBox">${c.length ? c.map(m => `<div class="msg ${m.r === "u" ? "u" : "a"}">${esc(m.t)}</div>`).join("") : `<div class="msg a">Salom! Men ${esc(t.title)} mavzusi bo'yicha yordamchingizman. Nimani tushuntirib beray?</div>`}${busy ? `<div class="msg a typing">Yozmoqda</div>` : ""}</div>
    <form class="inline" id="chatForm"><label style="flex:1;min-width:200px">Savolingiz<input class="inp" id="chatIn" maxlength="600" autocomplete="off" placeholder="Masalan: ergash gap nima?"></label><button class="btn" type="submit" ${busy ? "disabled" : ""}>Yuborish</button>${c.length ? `<button class="btn ghost" type="button" id="chatClear">Tozalash</button>` : ""}</form>
    <div class="row" style="gap:6px">${["Mavzuni qisqacha tushuntir", "Menga 3 ta mashq ber", "Eng ko'p uchraydigan xatolar qaysi?"].map(x => `<button class="btn soft sm" data-ask="${esc(x)}" ${busy ? "disabled" : ""}>${esc(x)}</button>`).join("")}</div>
  </section>`;
}
function bindChat(t){
  const f = $("#chatForm"); if(!f) return;
  const box = $("#chatBox"); if(box) box.scrollTop = box.scrollHeight;
  const send = async text => {
    text = String(text || "").trim(); if(!text) return;
    const c = S.chat[t.id] = S.chat[t.id] || []; c.push({ r: "u", t: text }); const key = "chat-" + t.id;
    S.aiBusy[key] = true; render();
    const d = S.data[t.id];
    const sys = AI_SYS + ` Hozir o'quvchi bilan "${t.title}" mavzusi bo'yicha suhbatlashyapsan. Mavzu nazariyasi bo'limlari: ${d.theory.map(s => stripTags(s.h)).join("; ")}. O'quvchiga test javobini darrov aytma — yo'naltiruvchi savollar va maslahat ber, kerak bo'lsa yechimni bosqichma-bosqich ko'rsat. Mavzudan tashqari savollarga muloyim rad javobi ber.`;
    try{ const r = await aiCall({ system: sys, messages: c.slice(-12).map(m => ({ role: m.r === "u" ? "user" : "assistant", text: m.t })), max: 800 }); c.push({ r: "a", t: r.text.trim() }); }
    catch(e){ c.push({ r: "a", t: "⚠ " + ((e && e.msg) || "AI javob bera olmadi.") }); }
    S.aiBusy[key] = false; if(S.view === "topic" && S.sub === "ustoz") render();
  };
  f.onsubmit = e => { e.preventDefault(); send($("#chatIn").value); };
  main.querySelectorAll("[data-ask]").forEach(b => b.onclick = () => send(b.dataset.ask));
  const cl = $("#chatClear"); if(cl) cl.onclick = () => { S.chat[t.id] = []; render(); };
}

/* ============== VAZIFALAR ============== */
function taskStatus(a, attempts){
  const done = attempts.filter(x => x.test === a.test && String(x.at) >= String(a.at));
  if(done.length) return { k: "done", best: bestOf(done), total: TESTS[a.test] ? TESTS[a.test].total : done[0].total };
  if(a.due && a.due < todayStr()) return { k: "late" };
  return { k: "todo" };
}
function dueDays(a){ if(!a.due) return null; const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(a.due + "T00:00:00") - t) / DAYMS); }
const dueText = n => n < 0 ? `${-n} kun o'tib ketgan` : n === 0 ? "bugun tugaydi!" : n === 1 ? "ertaga tugaydi" : `${n} kun qoldi`;
function myTasks(){ return myGroups().flatMap(g => (g.assignments || []).map(a => ({ ...a, group: g.name }))); }
function dueTasks(){ if(S.mode !== "student" || isTeacher()) return []; const at = S.me.attempts || []; return myTasks().filter(a => taskStatus(a, at).k !== "done").map(a => ({ a, n: dueDays(a) })).filter(x => x.n !== null && x.n <= 2).sort((x, y) => x.n - y.n); }
function dueBannerHtml(){ const d = dueTasks(); if(!d.length) return ""; return `<div class="warn">⏰ <b>Muddati yaqin vazifalar:</b><br>${d.map(x => `${esc(testName(x.a.test))} — <b>${dueText(x.n)}</b>`).join("<br>")}</div>`; }
function myNotesHtml(){ return myGroups().map(g => (g.notes || {})[S.uid] ? `<div class="note">💬 <b>Ustoz izohi:</b> ${esc(g.notes[S.uid].t)} <span class="muted">· ${esc(fmtDate(g.notes[S.uid].at))}</span></div>` : "").join(""); }
function renderStudentTasks(){
  const gs = myGroups();
  const head = gs.length ? `<div class="card"><h2>Guruhim</h2><p style="margin:6px 0 0">${gs.map(g => `<b>${esc(g.name)}</b> <span class="muted">· o'qituvchi: ${esc(nameOf(g.teacherId))} · o'tish chegarasi ${passOf(g)}%</span>`).join("<br>")}</p></div>` : `<div class="card"><h2>Guruh</h2><p class="muted" style="margin:6px 0 0">Siz hali guruhga biriktirilmagansiz. O'qituvchingizga murojaat qiling.</p></div>`;
  const tasks = myTasks().sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9")));
  main.innerHTML = dueBannerHtml() + myNotesHtml() + head + (gs.length ? `<div class="card"><h2 style="margin-bottom:10px">📅 Vazifalar</h2>${tasks.length ? `<div class="grid">${tasks.map(a => {
      const st = taskStatus(a, S.me.attempts || []), n = dueDays(a);
      const pill = st.k === "done" ? `<span class="pill ok">✓ Bajarildi · ${st.best}/${st.total}</span>` : st.k === "late" ? `<span class="pill bad">Muddati o'tgan</span>` : `<span class="pill ${n !== null && n <= 1 ? "bad" : ""}">Bajarilmagan${n !== null ? " · ⏰ " + dueText(n) : ""}</span>`;
      return `<div class="row between" style="border-bottom:1px solid var(--line);padding-bottom:12px"><div><b>${esc(testName(a.test))}</b> <span class="muted">· ${esc(TESTS[a.test] ? TESTS[a.test].topic.title : "")}</span>
        <div class="muted" style="font-size:.9rem">${a.due ? "Muddat: " + esc(a.due) : "Muddatsiz"}${a.note ? " · " + esc(a.note) : ""}</div><div style="margin-top:4px">${pill}</div></div>
        ${TESTS[a.test] ? `<button class="btn ${st.k === "done" ? "ghost" : ""}" data-start="${a.test}">${st.k === "done" ? "Qayta ishlash" : "Boshlash"}</button>` : ""}</div>`; }).join("")}</div>` : `<p class="muted">Hozircha vazifa yo'q.</p>`}</div>` : "");
  main.querySelectorAll("[data-start]").forEach(b => b.onclick = async () => { const T = TESTS[b.dataset.start]; S.view = "topic"; S.topic = T.topic.id; S.sub = T.kind; await startTopicRun(T.topic.id, T.kind); });
}

/* ============== XATOLARIM ============== */
const fixedOf = () => S.me.fixed || {};
function mistakeItems(){
  const at = visAtts(S.me.attempts), fx = fixedOf(), by = {};
  at.forEach(a => { if(!TESTS[a.test]) return; if(!by[a.test] || String(a.at) > String(by[a.test].at)) by[a.test] = a; });
  const out = [];
  Object.values(by).forEach(a => (a.wrong || []).forEach(i => { const f = fx[a.test + ":" + i]; if(f && String(f) >= String(a.at)) return; out.push({ key: a.test, i, topic: a.topic, kind: a.kind }); }));
  return out;
}
function mistakesCardHtml(){
  const it = mistakeItems();
  if(!it.length) return `<div class="card"><h2 style="margin:0 0 4px">🔧 Xatolarim</h2><p class="muted" style="margin:0">Hozircha ustida ishlaydigan xato yo'q. Zo'r! 🎉</p></div>`;
  return `<div class="card grid"><h2 style="margin:0">🔧 Xatolarim <span class="pill bad">${it.length}</span></h2>
    <p class="muted" style="margin:0">Oxirgi urinishlarda xato qilgan savollaringiz. To'g'ri yechsangiz, ro'yxatdan chiqadi (ball berilmaydi).</p>
    <div class="row"><button class="btn" id="xatoStart">Xatolarni mashq qilish (${Math.min(10, it.length)} ta)</button></div></div>`;
}
async function startMistakes(){
  const it = mistakeItems().sort(() => Math.random() - .5).slice(0, 10); if(!it.length) return;
  for(const x of it) await loadTopic(x.topic);
  const qs = it.map(x => { const d = S.data[x.topic]; return { ...topicQs(d, x.kind)[x.i], src: { key: x.key, i: x.i } }; });
  startRun({ key: "XATO", title: "🔧 Xatolarim — mashq", qs, min: 30 });
}
async function finishMistakes(a, res){
  const fx = { ...fixedOf() }, now = new Date().toISOString();
  a.qs.forEach((q, i) => { if(res[i]) fx[q.src.key + ":" + q.src.i] = now; });
  const keys = Object.keys(fx); if(keys.length > 800) keys.sort((x, y) => String(fx[x]).localeCompare(String(fx[y]))).slice(0, keys.length - 800).forEach(k => delete fx[k]);
  const before = snapshotProgress();
  if(!isTeacher()){ try{ await S.db.doc("results/" + S.uid).set({ name: S.profile.name, attempts: S.me.attempts || [], fixed: fx, daily: S.me.daily || null, updatedAt: now }); S.me = { ...S.me, fixed: fx }; a.saved = true; }catch(e){ a.saved = false; } }
  S.done = a; S.active = null; S.tab = "natija"; S.view = "home"; queueCelebrations(before);
}

/* ============== KUNLIK MASHQ (AI) ============== */
function renderDaily(){
  const dl = S.me.daily && S.me.daily.date === todayStr() ? S.me.daily : null;
  const mi = mistakeItems().length;
  if(!dl){
    const n = (S.me.attempts || []).reduce((s, a) => s + (a.wrong || []).length, 0);
    main.innerHTML = `<section class="card hero"><span class="pill">⚡ Har kuni yangi</span><h1>Bugungi mashq</h1><p class="muted" style="margin:0">AI sizning xatolaringiz asosida bugun uchun 5 ta yangi savol tuzadi — xuddi shu turdagi, lekin boshqa sonlar bilan.</p></section>
      <section class="card grid"><div class="row between"><h2>⚡ 5 ta savol</h2>${aiLeftHtml()}</div>
      <p style="margin:0">${n ? `Siz testlarda jami <b>${n}</b> ta xato qilgansiz. Ulardan eng so'nggilari asosida savollar tuziladi.` : "Avval biror mavzu testini ishlang. Shundan keyin AI xatolaringiz asosida har kuni yangi savollar tuzib beradi."}</p>
      <div class="row"><button class="btn" id="mkDaily" ${n && !S.aiBusy.daily ? "" : "disabled"}>${S.aiBusy.daily ? "🤖 Tuzilmoqda…" : "Bugungi 5 ta savolni olish"}</button></div>
      ${S.aiText.daily ? `<div class="warn">${esc(S.aiText.daily)}</div>` : ""}
      <p class="muted" style="margin:0;font-size:.88rem">Savollarni AI tuzadi, shuning uchun kamdan-kam xato bo'lishi mumkin. Shubhali savolni o'qituvchingizga ko'rsating.</p></section>
      ${mi ? mistakesCardHtml() : ""}`;
    const b = $("#mkDaily"); if(b) b.onclick = makeDaily; const xs = $("#xatoStart"); if(xs) xs.onclick = startMistakes; return;
  }
  if(!dl.done){
    main.innerHTML = `<section class="card grid"><div class="row between"><h2>⚡ Bugungi mashq</h2><span class="muted">${esc(dl.date)} · ${dl.items.length} ta savol</span></div><p class="muted" style="margin:0">Vaqt cheklanmagan. Tayyor bo'lganda boshlang.</p><div class="row"><button class="btn" id="goDaily">▶ Boshlash</button></div></section>`;
    $("#goDaily").onclick = () => startRun({ key: "DAILY", title: "⚡ Bugungi mashq (AI)", qs: dl.items.map(x => ({ t: "mc", q: esc(x.q), o: x.o.map(esc), a: x.a, s: esc(x.s) })), min: 30 });
    return;
  }
  main.innerHTML = `<section class="card row between"><div><h2>⚡ Bugungi mashq</h2><span class="muted">${esc(dl.date)}</span></div><div class="score">${dl.score}/${dl.items.length}</div></section>
    <div class="qs">${dl.items.map((q, i) => { const my = dl.ans[i], ok = my === q.a;
      return `<article class="qcard ${ok ? "right" : "wrong"}"><div class="qhead"><span class="qn">${i + 1}</span><div>${esc(q.q)}</div></div>
      <div class="opts">${q.o.map((o, j) => `<div class="opt ${j === q.a ? "isright" : (j === my ? "iswrong" : "")}"><span class="L">${"ABCD"[j]})</span><span>${esc(o)}</span></div>`).join("")}</div>
      <div class="sol"><b>Yechim:</b> ${esc(q.s)}</div></article>`; }).join("")}</div>
    <section class="card row between"><span>Ertaga yangi savollar tayyor bo'ladi. Hozircha xatolaringiz ustida ishlang.</span>${mi ? `<button class="btn" id="xatoStart">🔧 Xatolarim (${mi})</button>` : ""}</section>`;
  const xs = $("#xatoStart"); if(xs) xs.onclick = startMistakes;
}
async function makeDaily(){
  const recent = []; const at = (S.me.attempts || []).slice().reverse();
  for(const a of at){ if(recent.length >= 10) break; if(!TESTS[a.test]) continue; await loadTopic(a.topic); const qs = topicQs(S.data[a.topic], a.kind);
    (a.wrong || []).slice(0, 3).forEach(i => { if(qs[i] && recent.length < 10) recent.push({ t: topicById(a.topic).title, q: stripTags(qs[i].q) }); }); }
  if(!recent.length){ toast("Hali xato yo'q — avval test ishlang."); return; }
  S.aiBusy.daily = true; S.aiText.daily = ""; render();
  try{
    const r = await aiCall({ json: true, max: 1800, prompt: `O'quvchi quyidagi savollarda xato qilgan:\n${recent.map((x, i) => `${i + 1}. [${x.t}] ${x.q}`).join("\n")}\n\nShu savollardagi qoida va mavzularga mos 5 ta YANGI savol tuz (boshqa so'z va misollar bilan, o'xshash qiyinlikda). Har birida 4 ta variant, bittasi to'g'ri. Har bir javobni amaldagi imlo, grammatika va punktuatsiya qoidalari (yoki asar matni) bo'yicha ikki marta tekshir; bahsli yoki ikki ma'noli savol tuzma.\nFaqat JSON qaytar: {"items":[{"q":"savol","o":["A","B","C","D"],"a":0,"s":"qisqa yechim"}]} — "a" to'g'ri variant indeksi (0-3).` });
    const items = (aiJson(r.text).items || []).filter(x => x && x.q && Array.isArray(x.o) && x.o.length === 4 && Number.isInteger(+x.a) && +x.a >= 0 && +x.a < 4).map(x => ({ q: String(x.q), o: x.o.map(String), a: +x.a, s: String(x.s || "") })).slice(0, 5);
    if(!items.length) throw { msg: "AI to'g'ri formatda savol tuza olmadi. Qayta urinib ko'ring." };
    const daily = { date: todayStr(), items, ans: items.map(() => null), done: false };
    await S.db.doc("results/" + S.uid).set({ name: S.profile.name, attempts: S.me.attempts || [], fixed: S.me.fixed || {}, daily, updatedAt: new Date().toISOString() });
    S.me = { ...S.me, daily };
  }catch(e){ S.aiText.daily = (e && e.msg) || "AI savol tuza olmadi. Qayta urinib ko'ring."; }
  S.aiBusy.daily = false; render();
}
async function finishDaily(a){
  const dl = { ...S.me.daily, ans: a.ans, done: true, score: a.score };
  try{ await S.db.doc("results/" + S.uid).set({ name: S.profile.name, attempts: S.me.attempts || [], fixed: S.me.fixed || {}, daily: dl, updatedAt: new Date().toISOString() }); }catch(e){}
  S.me = { ...S.me, daily: dl }; S.active = null; S.view = "home"; S.tab = "kunlik";
  if(typeof arStudyXp === "function"){ const ax = await arStudyXp(5); if(ax) toast(`⚔️ Kunlik mashq: +${ax} Arena XP`); }
}

/* ============== NATIJALARIM ============== */
function statsOf(attempts){
  const lastBy = {}; (attempts || []).forEach(a => { if(!TESTS[a.test]) return; if(!lastBy[a.test] || String(a.at) > String(lastBy[a.test].at)) lastBy[a.test] = a; });
  const by = {}; let s = 0, t = 0;
  Object.values(lastBy).forEach(a => { const T = TESTS[a.test]; if(!a.total) return; const id = T.topic.id;
    (by[id] = by[id] || { id, title: T.topic.n + ". " + T.topic.title, s: 0, t: 0 }); by[id].s += a.score; by[id].t += a.total; s += a.score; t += a.total; });
  const list = Object.values(by).map(x => ({ ...x, p: Math.round(x.s / x.t * 100) })).sort((a, b) => a.p - b.p);
  return { list, avg: t ? Math.round(s / t * 100) : null, tests: Object.keys(lastBy).length };
}
function renderMine(){
  const at = visAtts(S.me.attempts).slice().reverse(), st = statsOf(visAtts(S.me.attempts)), P = myPass();
  const weak = st.list.filter(x => x.p < P).slice(0, 5), good = st.list.filter(x => x.p >= 85).length;
  const last = S.done; S.done = null;
  main.innerHTML = `${last ? `<div class="card row between"><div><h2>🔧 Xatolar mashqi</h2><span class="muted">${last.score}/${last.qs.length} to'g'ri · to'g'ri yechilganlar ro'yxatdan chiqdi</span></div><div class="score">${last.score}/${last.qs.length}</div></div>` : ""}
    <div class="tiles"><div class="tile"><b>${st.avg === null ? "—" : st.avg + "%"}</b><span class="muted">o'rtacha natija</span></div><div class="tile"><b>${st.tests}</b><span class="muted">ishlangan test</span></div><div class="tile"><b>${good}</b><span class="muted">kuchli mavzu (85%+)</span></div><div class="tile"><b>${totalPts(S.uid)}</b><span class="muted">⭐ ball</span></div></div>
    ${tgCardHtml()}
    ${mistakesCardHtml()}
    <div class="card grid"><div class="row between"><h2>🧭 AI maslahat: shaxsiy reja</h2>${aiLeftHtml()}</div>
      <p class="muted" style="margin:0">AI natijalaringizni ko'rib, keyingi 7 kun uchun aniq reja tuzadi.</p>
      <div class="row"><button class="aibtn" id="aiPlan" ${S.aiBusy.plan || !st.tests ? "disabled" : ""}>${S.aiBusy.plan ? "🤖 Tuzilmoqda…" : "🤖 Reja tuzib ber"}</button></div>${aiBox("plan")}</div>
    ${weak.length ? `<div class="note"><b>Takrorlash kerak (${P}% dan past):</b> ${weak.map(x => `${esc(x.title)} <b>${x.p}%</b>`).join(" · ")}</div>` : ""}
    <div class="card"><h2 style="margin-bottom:10px">📊 Barcha urinishlar</h2>
      ${at.length ? `<div class="tbl"><table><thead><tr><th>Sana</th><th>Test</th><th class="n">Natija</th><th class="n">Xato</th></tr></thead><tbody>${at.slice(0, 60).map(a => `<tr><td>${esc(fmtDate(a.at))}</td><td>${esc(testName(a.test))}</td><td class="n">${sPill(a.score, a.total)}</td><td class="n muted">${(a.wrong || []).length}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Hali natija yo'q. "Mavzular" bo'limidan birinchi testni ishlang.</p>`}</div>`;
  const xs = $("#xatoStart"); if(xs) xs.onclick = startMistakes;
  bindTgCard();
  const ap = $("#aiPlan"); if(ap) ap.onclick = () => runAI("plan", { max: 900, prompt: `O'quvchining natijalari (har bir mavzu bo'yicha oxirgi urinishlar foizi): ${st.list.map(x => x.title + " " + x.p + "%").join("; ")}. O'tish chegarasi ${P}%. Ochiq mavzular: ${[...accessInfo().ok].map(id => tLabel(topicById(id))).join("; ")}. Ketma-ket kunlar: ${streakOf(S.me.attempts)}. Xatolar soni: ${mistakeItems().length}.\nKeyingi 7 kun uchun aniq, qisqa reja tuz: har kun uchun 1–2 qator (qaysi mavzu, nima qilish: nazariya / 30 talik test / yozma / xatolarim). Oxirida 2 ta motivatsion jumla. Ro'yxat ko'rinishida yoz.` });
}

