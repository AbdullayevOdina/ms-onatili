/* ============== ONLAYN HOLAT + REYTING VA STATISTIKA MARKAZI (admin) ============== */
// presence/{uid} = { at: ISO, name, role } — har 4 daqiqada yangilanadi; 6 daqiqa ichida bo'lsa — onlayn
const ONLINE_MS = 6 * 60e3;
S.online = {};
const isOnline = id => { const t = S.online[id]; return !!t && Date.now() - t < ONLINE_MS; };
const seenMs = id => Math.max(S.online[id] || 0, Date.parse((S.people[id] || {}).seen || "") || 0);
function seenTxt(id){
  if(isOnline(id)) return "onlayn";
  const t = seenMs(id); if(!t) return "hali kirmagan";
  const m = Math.round((Date.now() - t) / 60e3);
  return "oxirgi marta: " + (m < 60 ? m + " daqiqa oldin" : m < 1440 ? Math.round(m / 60) + " soat oldin" : Math.round(m / 1440) + " kun oldin");
}
const onDot = id => `<i class="ondot ${isOnline(id) ? "on" : ""}" title="${esc(seenTxt(id))}" aria-label="${esc(seenTxt(id))}"></i>`;
const onlineIds = () => Object.keys(S.online).filter(isOnline);
function openOnlineList(){
  const ids = onlineIds().filter(id => S.people[id]).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const role = id => ({ admin: "Admin", subadmin: "Yordamchi", teacher: "O'qituvchi", student: "O'quvchi" })[(S.people[id] || {}).role] || "";
  openModal(`<h2>🟢 Hozir onlayn <span class="pill">${ids.length}</span></h2>${ids.length ? `<div class="onlist">${ids.map(id => `<div>${onDot(id)} <b>${esc(nameOf(id))}</b> <span class="muted">${role(id)}</span></div>`).join("")}</div>` : `<p class="muted">Hozir hech kim onlayn emas.</p>`}
    <div class="row" style="justify-content:flex-end"><button class="btn" id="onX">Yopish</button></div>`, r => r.querySelector("#onX").onclick = closeModal);
}

/* ----- Admin bog'lanish ma'lumoti (hamma joyda) ----- */
const CONTACT = { phone: "+998 93 773 04 07", tel: "+998937730407", tg: "akbaraliabdullayev" };
const contactHtml = () => `<div class="contact"><span>📞 Admin bilan bog'lanish:</span> <a href="tel:${CONTACT.tel}">${CONTACT.phone}</a> <a href="https://t.me/${CONTACT.tg}" target="_blank" rel="noopener">Telegram: @${CONTACT.tg}</a> <a href="#" class="aboutLink">ℹ️ Platforma haqida</a></div>`;
/* ===== Platforma haqida (reklama/ma'lumot): kirish sahifasida va hamma uchun oynada ===== */
const ABOUT = [
  ["📚", "5 ta kitob", "Universal qo'llanma, 5-sinf ona tili (1- va 2-qism), 36 ta badiiy asar, adabiyot nazariyasi"],
  ["📝", "Har mavzuda 50 ta savol", "Nazariya, 30 ta test va 20 ta yozma savol — avtomatik tekshiriladi"],
  ["🎯", "Mock testlar", "Haqiqiy Milliy sertifikat formati (45 topshiriq + esse), Rash bo'yicha ball, daraja va sertifikat"],
  ["🤖", "AI ustoz", "Xatoni qoida bilan tushuntiradi, o'xshash savol beradi, esseni rasmiy mezon bo'yicha tekshiradi"],
  ["⚔️", "Arena", "Boshqalar bilan jonli bellashuv, ligalar, turnirlar va klanlar"],
  ["📈", "Shaxsiy statistika", "Kunlik mashq, takrorlash, reyting, ota-onaga haftalik hisobot"],
  ["📲", "Telegram bot", "Kunlik savollar, natijalar, eslatmalar — telefoningizda"],
  ["🆓", "Bepul boshlang", "Free tarifda har kitobning birinchi darslari ochiq; Pro va Max — hammasi"]
];
const aboutGrid = () => `<div class="aboutgrid">${ABOUT.map(([i, t, d]) => `<div class="aboutit"><span class="abi">${i}</span><div><b>${t}</b><small>${d}</small></div></div>`).join("")}</div>`;
function openAbout(){
  openModal(`<div class="abouthead">${window.MSMOCK ? MSMOCK.logoSvg(48) : ""}<div><h2 style="margin:0">Milliy Sertifikat · Ona tili</h2><span class="muted">Ona tili va adabiyotdan milliy sertifikatga to'liq tayyorlanish platformasi</span></div></div>
    ${aboutGrid()}<div class="note" style="margin:0">${contactHtml().replace(/<a href="#" class="aboutLink">.*?<\/a>/, "")}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="abX">Yopish</button></div>`, r => { r.querySelector("#abX").onclick = closeModal; }, "aboutmodal");
}
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest(".aboutLink"); if(a){ e.preventDefault(); openAbout(); } });

/* ----- Reyting va statistika ----- */
const HUB_TABS = [["plat", "📊 Platforma"], ["months", "🗓 Oylar"], ["groups", "🧑‍🤝‍🧑 Guruhlar"], ["topics", "📚 Mavzular"], ["rank", "🏆 Reyting"], ["guests", "🌐 Mehmonlar"]];
const hubTabs = () => HUB_TABS.filter(t => t[0] !== "guests" || isAdmin());
function renderRankHub(){
  if(!hubTabs().some(t => t[0] === S.hub)) S.hub = "plat";
  const head = `<div class="hubtabs" role="tablist">${hubTabs().map(([k, l]) => `<button role="tab" data-hub="${k}" aria-selected="${S.hub === k}">${l}</button>`).join("")}</div>`;
  let body = "";
  if(S.hub === "rank") body = rankStaffHtml();
  else if(S.hub === "groups") body = hubGroups();
  else if(S.hub === "topics") body = hubTopics();
  else if(S.hub === "months") body = hubMonths();
  else if(S.hub === "guests") body = hubGuests();
  else body = hubPlatform();
  main.innerHTML = head + body;
  main.querySelectorAll("[data-hub]").forEach(b => b.onclick = () => { S.hub = b.dataset.hub; render(); });
  if(S.hub === "rank") bindRank();
  if(S.hub === "topics"){ const sb = $("#stBook"); if(sb) sb.onchange = e => { S.stC = e.target.value; render(); }; main.querySelectorAll("[data-stt]").forEach(b => b.onclick = () => { S.stT = b.dataset.stt; render(); }); }
  if(S.hub === "groups") main.querySelectorAll("[data-hg]").forEach(b => b.onclick = () => { S.rkSel = [b.dataset.hg]; S.hub = "rank"; render(); window.scrollTo(0, 0); });
  if(S.hub === "plat"){ const o = $("#hubOnline"); if(o) o.onclick = openOnlineList; }
  if(S.hub === "months"){ bindCerts(); const ms = $("#hmSel"); if(ms) ms.onchange = () => { S.hMon = ms.value; render(); }; main.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => { S.hMon = b.dataset.hm; render(); window.scrollTo(0, 0); }); }
  if(S.hub === "guests"){ main.querySelectorAll("[data-gp]").forEach(b => b.onclick = () => { S.gP = b.dataset.gp; render(); }); const q = $("#gSearch"); if(q) q.oninput = () => { const v = q.value.trim().toLowerCase(); main.querySelectorAll("tr[data-q]").forEach(tr => tr.style.display = !v || tr.dataset.q.includes(v) ? "" : "none"); }; }
}
function weekSplit(list, msOf){ const now = Date.now(), w1 = now - 7 * DAYMS, w2 = now - 14 * DAYMS; let a = 0, b = 0; list.forEach(x => { const t = msOf(x); if(t >= w1) a++; else if(t >= w2) b++; }); return [a, b]; }
const growth = (a, b) => b ? Math.round((a - b) / b * 100) : (a ? 100 : 0);
const growthHtml = (a, b) => { const g = growth(a, b); return `<small class="gr ${g > 0 ? "up" : g < 0 ? "dn" : ""}">${g > 0 ? "▲ +" : g < 0 ? "▼ " : "• "}${g}% <span class="muted">o'tgan haftaga</span></small>`; };
function hubPlatform(){
  const studs = mainStudentIds(), allAtt = studs.flatMap(id => attemptsOf(id).map(a => ({ ...a, _id: id })));
  const now = Date.now(), week = now - 7 * DAYMS, prev = now - 14 * DAYMS;
  const actIn = (from, to) => studs.filter(id => attemptsOf(id).some(a => { const t = atMs(a); return t >= from && t < to; })).length;
  const act = actIn(week, now + 1), actPrev = actIn(prev, week);
  const [attW, attP] = weekSplit(allAtt, atMs);
  const newW = studs.filter(id => Date.parse((S.people[id] || {}).createdAt || "") >= week).length;
  const onl = onlineIds().filter(id => S.people[id]).length;
  const tile = (v, l, extra = "", id = "") => `<div class="tile kpi" ${id ? `id="${id}" role="button" tabindex="0"` : ""}><b>${v}</b><span class="muted">${l}</span>${extra}</div>`;
  const tiles = `<div class="tiles kpis">${tile(studs.length, "o'quvchi", `<small class="gr up">${newW ? "+" + newW + " shu hafta" : "&nbsp;"}</small>`)}${tile(mainTeacherIds().length, "o'qituvchi")}${tile(mainGroups().length, "guruh")}
    ${tile(`<i class="ondot on"></i> ${onl}`, "hozir onlayn", `<small class="muted">ro'yxat ›</small>`, "hubOnline")}${tile(act, "7 kunda faol", growthHtml(act, actPrev))}${tile(attW, "test (7 kun)", growthHtml(attW, attP))}</div>`;
  // 1) 30 kunlik faollik
  const days = [...Array(30)].map((_, i) => { const d = new Date(now - (29 - i) * DAYMS); return isoDay(d); });
  const cnt = {}, who = {}; allAtt.forEach(a => { const d = isoDay(new Date(atMs(a))); cnt[d] = (cnt[d] || 0) + 1; (who[d] = who[d] || new Set()).add(a._id); });
  const mx = Math.max(1, ...days.map(d => cnt[d] || 0)), W = 600, H = 150, bw = W / 30;
  const bars = days.map((d, i) => { const v = cnt[d] || 0, h = Math.round(v / mx * (H - 24)); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${H - 18 - h}" width="${(bw - 4).toFixed(1)}" height="${Math.max(h, v ? 2 : 0)}" rx="3" class="cb"><title>${d}: ${v} ta test, ${(who[d] || new Set()).size} ta o'quvchi</title></rect>`; }).join("");
  const line = days.map((d, i) => `${(i * bw + bw / 2).toFixed(1)},${(H - 18 - Math.round(((who[d] || new Set()).size) / mx * (H - 24))).toFixed(1)}`).join(" ");
  const lbl = [0, 7, 14, 21, 29].map(i => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle" class="cl">${days[i].slice(5).replace("-", ".")}</text>`).join("");
  const chart = `<div class="card"><h2 style="margin-bottom:4px">📈 Faollik (30 kun)</h2><div class="muted" style="font-size:.82rem"><span class="lg b"></span> ishlangan testlar · <span class="lg l"></span> faol o'quvchilar</div>
    <svg viewBox="0 0 ${W} ${H}" class="chart30" role="img" aria-label="30 kunlik faollik">${bars}<polyline points="${line}" class="cln"/>${lbl}</svg></div>`;
  // 3) Eng qiyin mavzular
  const byT = {}; studs.forEach(id => { const lastBy = {}; attemptsOf(id).forEach(a => { if(TESTS[a.test] && a.total && (!lastBy[a.test] || String(a.at) > String(lastBy[a.test].at))) lastBy[a.test] = a; });
    Object.values(lastBy).forEach(a => { const T = TESTS[a.test], k = T.topic.id; (byT[k] = byT[k] || { t: T.topic, s: 0, n: 0, who: new Set() }); byT[k].s += a.score / a.total; byT[k].n++; byT[k].who.add(id); }); });
  const hard = Object.values(byT).filter(x => x.who.size >= 2).map(x => ({ ...x, p: Math.round(x.s / x.n * 100) })).sort((a, b) => a.p - b.p).slice(0, 5);
  const hardHtml = `<div class="card"><h2 style="margin-bottom:8px">🧱 Eng qiyin mavzular (TOP-5)</h2>${hard.length ? hard.map((x, i) => `<div class="hrow"><span class="hn">${i + 1}</span><div style="flex:1;min-width:0"><div class="ht">${esc(x.t.n + ". " + x.t.title)}</div><div class="bar"><i style="width:${x.p}%"></i></div></div><b class="${x.p < 50 ? "bad" : ""}">${x.p}%</b><small class="muted">${x.who.size} o'q.</small></div>`).join("") : `<p class="muted">Kamida 2 o'quvchi ishlagan mavzular paydo bo'lgach ko'rinadi.</p>`}</div>`;
  // 4) Xavf ostidagi o'quvchilar
  const risk = studs.map(id => { const at = attemptsOf(id), last = at.reduce((m, a) => Math.max(m, atMs(a)), 0), st = statsOf(at), idle = last ? Math.floor((now - last) / DAYMS) : null;
    const why = []; if(idle === null) why.push("hali test ishlamagan"); else if(idle >= 7) why.push(idle + " kundan beri faol emas"); if(st.avg !== null && st.avg < 50 && st.tests >= 2) why.push("o'rtacha " + st.avg + "%");
    return { id, why, w: (idle === null ? 30 : idle) + (st.avg !== null && st.avg < 50 ? 20 : 0) }; }).filter(x => x.why.length).sort((a, b) => b.w - a.w);
  const riskHtml = `<div class="card"><h2 style="margin-bottom:8px">⚠️ E'tibor kerak <span class="pill">${risk.length}</span></h2><p class="muted" style="margin:0 0 8px;font-size:.85rem">7 kundan beri kirmagan, hali boshlamagan yoki natijasi 50% dan past o'quvchilar.</p>
    ${risk.length ? `<div class="risk">${risk.slice(0, 12).map(x => { const g = S.groups.find(gg => (gg.members || {})[x.id]); return `<div>${onDot(x.id)} <a href="#" data-stu="${esc(x.id)}"><b>${esc(nameOf(x.id))}</b></a> <span class="muted">${esc(g ? g.name : "")}</span><div class="muted" style="font-size:.8rem">${esc(x.why.join(" · "))} · ${esc(seenTxt(x.id))}</div></div>`; }).join("")}</div>${risk.length > 12 ? `<p class="muted" style="font-size:.8rem;margin:6px 0 0">… yana ${risk.length - 12} ta</p>` : ""}` : `<p class="muted">Hammasi yaxshi 👍</p>`}</div>`;
  // 5) Mock darajalari
  const lv = { "A+": 0, A: 0, "B+": 0, B: 0, "C+": 0, C: 0, "—": 0 }; let mn = 0;
  Object.values(S.mockRes || {}).forEach(r => { if(!studs.includes(r.uid)) return; const k = (S.mockKeys || {})[r.mid]; if(!k) return; lv[mockScore(r).level]++; mn++; });
  const lmx = Math.max(1, ...Object.values(lv));
  const mockHtml = `<div class="card"><h2 style="margin-bottom:8px">🎯 Mock darajalari <span class="pill">${mn} natija</span></h2>${mn ? `<div class="lvls">${Object.entries(lv).map(([k, v]) => `<div><div class="lb"><i style="height:${Math.round(v / lmx * 100)}%"></i></div><b>${v}</b><span>${k === "—" ? "darajasiz" : k}</span></div>`).join("")}</div>` : `<p class="muted">Hali mock topshirilmagan.</p>`}</div>`;
  // 7) To'lov holati
  let payHtml = "";
  if(payOn()){ const c = { act: 0, exp: 0, free: 0, none: 0 }; studs.forEach(id => { if(userFree(id)) return c.free++; const s = paidState(S.people[id]); if(!s.has) c.none++; else if(s.expired) c.exp++; else c.act++; });
    payHtml = `<div class="card"><h2 style="margin-bottom:8px">💳 To'lov holati</h2><div class="tiles">${tile(c.act, "✅ faol")}${tile(c.exp, "⛔ tugagan")}${tile(c.free, "🎁 bepul")}${tile(c.none, "belgilanmagan")}</div></div>`; }
  return tiles + chart + `<div class="hub2">${hardHtml}${riskHtml}</div><div class="hub2">${mockHtml}${payHtml || hubGroupCompare(3)}</div>` + (typeof backupCardHtml === "function" && isAdmin() ? backupCardHtml() : "");
}
// 6) Guruhlarni solishtirish
function groupStats(){
  const week = Date.now() - 7 * DAYMS;
  return mainGroups().map(g => { const ids = Object.keys(g.members || {}).filter(id => S.people[id]);
    const st = ids.map(id => statsOf(attemptsOf(id))).filter(x => x.avg !== null), avg = st.length ? Math.round(st.reduce((s, x) => s + x.avg, 0) / st.length) : null;
    return { g, n: ids.length, act: ids.filter(id => attemptsOf(id).some(a => atMs(a) >= week)).length, onl: ids.filter(isOnline).length, avg }; })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || b.act - a.act);
}
function hubGroupCompare(limit){
  const gs = groupStats().slice(0, limit || 99);
  return `<div class="card"><h2 style="margin-bottom:8px">🏅 Guruhlar solishtiruvi</h2>${gs.length ? gs.map((x, i) => `<div class="hrow"><span class="hn">${i + 1}</span><div style="flex:1;min-width:0"><div class="ht">${esc(x.g.name)}</div><div class="bar"><i style="width:${x.avg || 0}%"></i></div></div><b>${x.avg == null ? "—" : x.avg + "%"}</b></div>`).join("") : `<p class="muted">Guruh yo'q.</p>`}</div>`;
}
/* ===== 🗓 Oylar: istalgan oy statistikasi va oyma-oy jadval (v26) ===== */
function monthStats(m, studs, people){
  const [from, to] = monthRange(m), atts = [];
  studs.forEach(id => attemptsOf(id).forEach(a => { const t = atMs(a); if(t >= from && t < to) atts.push({ ...a, _id: id, _t: t }); }));
  const act = new Set(atts.map(a => a._id)), pc = atts.filter(a => a.total).map(a => a.score / a.total);
  const pts = studs.reduce((s, id) => s + sumEv(boardEv(id), "M:" + m).pts, 0);
  const newU = (people || studs).filter(id => { const c = Date.parse((S.people[id] || {}).createdAt || ""); return c >= from && c < to; }).length;
  return { m, from, to, atts, act: act.size, tests: atts.length, avg: pc.length ? Math.round(pc.reduce((x, y) => x + y, 0) / pc.length * 100) : null, pts, full: atts.filter(a => a.total && a.score >= a.total).length, newU };
}
function hubMonths(){
  const studs = mainStudentIds(), cur = monKey(Date.now());
  const ms = new Set([cur]); studs.forEach(id => attemptsOf(id).forEach(a => ms.add(monKey(atMs(a))))); studs.forEach(id => boardEv(id).forEach(e => e.at && ms.add(monKey(e.at))));
  const months = [...ms].filter(m => m <= cur).sort().reverse().slice(0, 24);
  if(!months.includes(S.hMon)) S.hMon = cur;
  const m = S.hMon, X = monthStats(m, studs), pi = months.indexOf(m), P = months[pi + 1] ? monthStats(months[pi + 1], studs) : null;
  const gr = (a, b) => { if(b == null || a == null) return ""; const d = a - b; return `<small class="gr ${d > 0 ? "up" : d < 0 ? "dn" : ""}">${d > 0 ? "▲ +" : d < 0 ? "▼ " : "• "}${d}${typeof a === "number" && String(a).length && b !== undefined ? "" : ""} <span class="muted">o'tgan oyga</span></small>`; };
  const tile = (v, l, ex = "") => `<div class="tile kpi"><b>${v}</b><span class="muted">${l}</span>${ex}</div>`;
  const tiles = `<div class="tiles kpis">${tile(X.act, "faol o'quvchi", P ? gr(X.act, P.act) : "")}${tile(X.tests, "test ishlandi", P ? gr(X.tests, P.tests) : "")}${tile(X.avg == null ? "—" : X.avg + "%", "o'rtacha natija", P && X.avg != null && P.avg != null ? gr(X.avg, P.avg) : "")}
    ${tile(X.pts, "jami ball", P ? gr(X.pts, P.pts) : "")}${tile(X.full, "100% natija")}${tile(X.newU, "yangi o'quvchi")}</div>`;
  // kunlik faollik (oy kunlari)
  const nd = Math.round((X.to - X.from) / DAYMS), cnt = {}, who = {};
  X.atts.forEach(a => { const d = new Date(a._t).getDate(); cnt[d] = (cnt[d] || 0) + 1; (who[d] = who[d] || new Set()).add(a._id); });
  const mx = Math.max(1, ...Object.values(cnt)), W = 620, H = 150, bw = W / nd;
  const bars = [...Array(nd)].map((_, i) => { const v = cnt[i + 1] || 0, h = Math.round(v / mx * (H - 24)); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${H - 18 - h}" width="${Math.max(1, bw - 4).toFixed(1)}" height="${Math.max(h, v ? 2 : 0)}" rx="3" class="cb"><title>${i + 1}-kun: ${v} ta test, ${(who[i + 1] || new Set()).size} o'quvchi</title></rect>`; }).join("");
  const line = [...Array(nd)].map((_, i) => `${(i * bw + bw / 2).toFixed(1)},${(H - 18 - Math.round(((who[i + 1] || new Set()).size) / mx * (H - 24))).toFixed(1)}`).join(" ");
  const lbl = [1, 8, 15, 22, nd].map(d => `<text x="${((d - 1) * bw + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle" class="cl">${d}</text>`).join("");
  const chart = `<div class="card"><h2 style="margin-bottom:4px">📈 ${esc(monName(m))} — kunlik faollik</h2><div class="muted" style="font-size:.82rem"><span class="lg b"></span> testlar · <span class="lg l"></span> faol o'quvchilar</div><svg viewBox="0 0 ${W} ${H}" class="chart30" role="img" aria-label="Oy faolligi">${bars}<polyline points="${line}" class="cln"/>${lbl}</svg></div>`;
  // oy reytingi (TOP-10)
  const top = rankRows(studs, "M:" + m).filter(x => x.pts > 0).slice(0, 10);
  const topH = `<div class="card"><div class="row between" style="margin-bottom:8px"><h2 style="margin:0">🏆 ${esc(monName(m))} — TOP-10</h2>${top[0] ? `<button class="btn sm" data-cert="M:${m}|${esc(top[0].id)}">🎓 G'olib sertifikati</button>` : ""}</div>
    ${top.length ? `<div class="tbl"><table><thead><tr><th class="n">O'rin</th><th>O'quvchi</th><th>Guruh</th><th class="n">Testlar</th><th class="n">Ball</th></tr></thead><tbody>${top.map(x => { const g = S.groups.find(gg => (gg.members || {})[x.id]); return `<tr><td class="n">${medal(x.rank)}</td><td>${stuLink(x.id, rName(x.id))}</td><td class="muted">${esc(g ? g.name : "—")}</td><td class="n">${x.n}</td><td class="n"><b>${x.pts}</b></td></tr>`; }).join("")}</tbody></table></div>` : `<p class="muted" style="margin:0">Bu oyda ball yig'ilmagan.</p>`}</div>`;
  // guruhlar shu oyda
  const gs = mainGroups().map(g => { const ids = Object.keys(g.members || {}).filter(id => studs.includes(id)); const S2 = monthStats(m, ids, []); return { g, n: ids.length, ...S2 }; }).filter(x => x.n).sort((a, b) => (b.avg || 0) - (a.avg || 0));
  const gH = `<div class="card"><h2 style="margin-bottom:8px">🧑‍🤝‍🧑 Guruhlar — ${esc(monName(m))}</h2>${gs.length ? `<div class="tbl"><table><thead><tr><th>Guruh</th><th class="n">Faol</th><th class="n">Testlar</th><th class="n">O'rtacha</th><th class="n">Ball</th></tr></thead><tbody>${gs.map(x => `<tr><td><b>${esc(x.g.name)}</b><div class="muted" style="font-size:.78rem">${esc(nameOf(x.g.teacherId))}</div></td><td class="n">${x.act}/${x.n}</td><td class="n">${x.tests}</td><td class="n">${x.avg == null ? "—" : x.avg + "%"}</td><td class="n"><b>${x.pts}</b></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Guruh yo'q.</p>`}</div>`;
  // oyma-oy jadval
  const hist = months.slice(0, 12).map(k => monthStats(k, studs));
  const hH = `<div class="card"><h2 style="margin-bottom:8px">📜 Oyma-oy natijalar</h2><p class="muted" style="margin:0 0 8px;font-size:.85rem">Oy ustiga bossangiz, o'sha oy batafsil ochiladi.</p><div class="tbl"><table><thead><tr><th>Oy</th><th class="n">Faol</th><th class="n">Testlar</th><th class="n">O'rtacha</th><th class="n">Ball</th><th class="n">Yangi</th></tr></thead><tbody>${hist.map(h => `<tr class="${h.m === m ? "me" : ""}"><td><a href="#" data-hm="${h.m}"><b>${esc(monName(h.m))}</b></a>${h.m === cur ? ' <span class="pill">joriy</span>' : ""}</td><td class="n">${h.act}</td><td class="n">${h.tests}</td><td class="n">${h.avg == null ? "—" : h.avg + "%"}</td><td class="n">${h.pts}</td><td class="n">${h.newU}</td></tr>`).join("")}</tbody></table></div></div>`;
  const sel = `<div class="card row between" style="gap:10px"><div><h2 style="margin:0">🗓 ${esc(monName(m))}${m === cur ? ' <span class="pill">joriy oy</span>' : ' <span class="pill">arxiv</span>'}</h2><div class="muted" style="font-size:.85rem">Istalgan oyni tanlang — o'sha oy natijalari saqlanib qoladi.</div></div>
    <select class="inp" id="hmSel" style="width:auto">${months.map(k => `<option value="${k}" ${k === m ? "selected" : ""}>${esc(monName(k))}</option>`).join("")}</select></div>`;
  return sel + tiles + chart + topH + gH + hH;
}
/* ===== 🌐 Mehmonlar: o'zi ro'yxatdan o'tganlar statistikasi (v26) ===== */
function hubGuests(){
  const hid = hiddenIds(), ids = studentIds().filter(id => (S.people[id] || {}).open && !hid.has(id));
  S.gP = S.gP || "month";
  const now = Date.now(), wk = now - 7 * DAYMS, [from, to] = periodRange(S.gP);
  const rows = ids.map(id => { const p = S.people[id] || {}, at = attemptsOf(id), inP = at.filter(a => { const t = atMs(a); return t >= from && t < to; }), pc = inP.filter(a => a.total).map(a => a.score / a.total);
    const last = at.reduce((mx, a) => Math.max(mx, atMs(a)), 0), seen = Date.parse(p.seen || "") || 0;
    return { id, p, n: inP.length, all: at.length, avg: pc.length ? Math.round(pc.reduce((x, y) => x + y, 0) / pc.length * 100) : null, pts: sumEv(boardEv(id), S.gP).pts, last: Math.max(last, seen), reg: Date.parse(p.createdAt || "") || 0, plan: tierOf(id) }; })
    .sort((a, b) => b.pts - a.pts || b.n - a.n || b.last - a.last);
  const act7 = rows.filter(r => r.last >= wk).length, newW = rows.filter(r => r.reg >= wk).length, newM = rows.filter(r => r.reg >= monthRange(monKey(now))[0]).length;
  const testedEver = rows.filter(r => r.all > 0).length, paid = rows.filter(r => r.plan && r.plan !== "free").length;
  const tile = (v, l) => `<div class="tile kpi"><b>${v}</b><span class="muted">${l}</span></div>`;
  const tiles = `<div class="tiles kpis">${tile(ids.length, "jami mehmon")}${tile(newW, "yangi (7 kun)")}${tile(newM, "yangi (shu oy)")}${tile(act7, "7 kunda faol")}${tile(testedEver ? Math.round(testedEver / Math.max(1, ids.length) * 100) + "%" : "0%", "test ishlaganlar")}${tile(paid, "Pro/Max tarifda")}</div>`;
  // ro'yxatdan o'tish dinamikasi (oxirgi 6 oy)
  const mk = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return monKey(d.getTime()); });
  const regC = mk.map(k => rows.filter(r => r.reg && monKey(r.reg) === k).length), rmx = Math.max(1, ...regC);
  const regH = `<div class="card"><h2 style="margin-bottom:8px">📈 Ro'yxatdan o'tganlar (oylar)</h2><div class="mbars">${mk.map((k, i) => `<div><div class="lb"><i style="height:${Math.round(regC[i] / rmx * 100)}%"></i></div><b>${regC[i]}</b><span>${esc(MON_UZ[+k.slice(5, 7) - 1].slice(0, 3))}</span></div>`).join("")}</div></div>`;
  const per = [["week", "Haftalik"], ["month", "Oylik"], ["pm", "O'tgan oy"], ["all", "Umumiy"]];
  const fmt = t => t ? new Date(t).toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—";
  const tbl = `<div class="card"><div class="row between" style="gap:8px;margin-bottom:8px"><h2 style="margin:0">🌐 Mehmonlar reytingi <span class="pill">${ids.length}</span></h2><div class="row" style="gap:6px">${per.map(([k, l]) => `<button class="btn sm ${S.gP === k ? "" : "ghost"}" data-gp="${k}">${l}</button>`).join("")}</div></div>
    <input class="inp" id="gSearch" type="search" placeholder="🔎 Ism yoki login…" style="margin-bottom:8px" autocomplete="off">
    ${rows.length ? `<div class="tbl"><table><thead><tr><th class="n">#</th><th>Mehmon</th><th class="n">Testlar</th><th class="n">O'rtacha</th><th class="n">Ball</th><th>Ro'yxatdan</th><th>Oxirgi faollik</th></tr></thead><tbody>${rows.map((r, i) => `<tr data-q="${esc(((r.p.name || "") + " " + (r.p.login || "")).toLowerCase())}"><td class="n">${r.pts > 0 ? medal(i + 1) : "—"}</td><td>${onDot(r.id)} ${stuLink(r.id, r.p.name || r.id)}${r.plan && r.plan !== "free" ? ` <span class="pill">${esc(String(r.plan).toUpperCase())}</span>` : ""}</td><td class="n">${r.n}${S.gP !== "all" ? `<small class="muted"> / ${r.all}</small>` : ""}</td><td class="n">${r.avg == null ? "—" : r.avg + "%"}</td><td class="n"><b>${r.pts}</b></td><td class="muted">${fmt(r.reg)}</td><td class="muted">${r.last ? fmt(r.last) : "kirmagan"}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Hali o'zi ro'yxatdan o'tgan mehmon yo'q.</p>`}</div>`;
  return `<p class="muted" style="margin:0 0 10px">Saytga o'zi ro'yxatdan o'tgan (guruhsiz, Mehmon · Free) foydalanuvchilar. Ular asosiy kurs statistikasiga qo'shilmaydi.</p>` + tiles + regH + tbl;
}
function hubGroups(){
  const gs = groupStats();
  return `<p class="muted" style="margin:0 0 10px">Guruhlar o'rtacha natija bo'yicha tartiblangan. Guruhni bossangiz, uning reytingi ochiladi.</p>
    ${gs.length ? `<div class="gcards">${gs.map((x, i) => `<button class="card gcard" data-hg="${esc(x.g.id)}"><div class="row between" style="flex-wrap:nowrap;gap:8px"><b class="gname">${i < 3 ? ["🥇", "🥈", "🥉"][i] + " " : ""}${esc(x.g.name)}</b><span class="gavg">${x.avg == null ? "—" : x.avg + "%"}</span></div>
      <div class="muted" style="font-size:.85rem">${esc(nameOf(x.g.teacherId))}</div><div class="bar" style="margin:8px 0"><i style="width:${x.avg || 0}%"></i></div>
      <div class="gst"><span>👥 ${x.n} o'quvchi</span><span>⚡ ${x.act} faol</span><span><i class="ondot on"></i> ${x.onl} onlayn</span><span>🔓 ${Object.keys(x.g.open || {}).length} mavzu</span></div></button>`).join("")}</div>` : `<div class="card"><p class="muted">Hali guruh yo'q.</p></div>`}`;
}
function hubTopics(){
  const studs = mainStudentIds();
  if(!SECTIONS.some(x => x.id === S.stC)) S.stC = SECTIONS[0].id;
  if(S.stT !== "all" && !KINDS[S.stT]) S.stT = "all";
  const kindKeys = S.stT === "all" ? Object.keys(KINDS) : [S.stT];
  const sumOf = k => { const sc = [], who = new Set(); studs.forEach(id => { const a = latest(attemptsOf(id).filter(x => x.test === k)); if(a && a.total){ sc.push(a.score / a.total); who.add(id); } }); return { n: who.size, avg: sc.length ? Math.round(sc.reduce((x, y) => x + y, 0) / sc.length * 100) : null }; };
  const rows = secById(S.stC).topics.map(t => `<div class="trow"><div class="ttl2">${t.n}. ${esc(t.title)}</div><div class="tkinds">${kindKeys.map(k => { const r = sumOf(keyOf(t.id, k));
    return `<div class="tk"><span class="muted">${esc(KINDS[k].short)}</span>${r.n ? `<div class="bar"><i style="width:${r.avg}%"></i></div><b>${r.avg}%</b><small class="muted">${r.n} o'q.</small>` : `<span class="muted">—</span>`}</div>`; }).join("")}</div></div>`).join("");
  return `<div class="card"><h2 style="margin-bottom:10px">📚 Mavzular bo'yicha</h2>
    <div style="margin-bottom:10px"><select class="inp" id="stBook" aria-label="Qism" style="max-width:100%">${SECTIONS.map(x => `<option value="${x.id}" ${x.id === S.stC ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></div>
    <div class="fchips" role="group" aria-label="Test turi"><button type="button" data-stt="all" aria-pressed="${S.stT === "all"}">Umumiy</button>${Object.keys(KINDS).map(k => `<button type="button" data-stt="${k}" aria-pressed="${S.stT === k}">${esc(KINDS[k].label)}</button>`).join("")}</div>
    <div class="tlist">${rows}</div><p class="muted" style="font-size:.85rem;margin:6px 0 0">Har o'quvchining har bir testdagi oxirgi urinishi hisoblanadi.</p></div>`;
}
try{ document.getElementById("contactFoot").innerHTML = contactHtml(); }catch(e){}
