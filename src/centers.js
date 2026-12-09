/* ============== HAMKOR O'QUV MARKAZLAR (SAT platformasidan) ============== */
const centersList = () => (S.centers && S.centers.list) || [];
const centerOf = g => g && g.centerId ? centersList().find(c => c.id === g.centerId) || { id: g.centerId, name: "?" } : null;
const mainGroups = () => S.groups.filter(g => !g.centerId);
const hiddenIds = () => { const s = new Set(); S.groups.filter(g => g.centerId).forEach(g => Object.keys(g.members || {}).forEach(id => s.add(id))); return s; };
const mainStudentIds = () => { const h = hiddenIds(); return studentIds().filter(id => !h.has(id) && !(S.people[id] || {}).open); };
const openStudentIds = () => studentIds().filter(id => (S.people[id] || {}).open);
const mainTeacherIds = () => teacherIds().filter(id => !(S.people[id] || {}).centerId);
function groupPay(g){ const c = centerOf(g); const mode = (g && g.payMode) || (c && c.payMode) || "paid";
  return { mode, price: (g && g.price) || (c && c.price) || (S.pay && S.pay.price) || "" }; }
const userGroups = uid => S.groups.filter(g => (g.members || {})[uid]);
function userFree(uid){ const p = S.people[uid] || {}; if(p.free) return true; const gs = userGroups(uid); return gs.length > 0 && gs.every(g => groupPay(g).mode === "free"); }
function userPrice(uid){ const x = userGroups(uid).map(groupPay).find(y => y.mode !== "free"); return x ? x.price : ((S.pay && S.pay.price) || ""); }
function payStats(ids){ const o = { n: ids.length, free: 0, ok: 0, exp: 0, none: 0 };
  ids.forEach(id => { if(userFree(id)) o.free++; else { const st = paidState(S.people[id]); if(!st.has) o.none++; else if(st.expired) o.exp++; else o.ok++; } }); return o; }
const payStatsHtml = o => `<span class="pill ok" title="To'lagan">✅ ${o.ok}</span> <span class="pill" style="background:#fee2e2;color:#b91c1c" title="Muddati tugagan">⛔ ${o.exp}</span> <span class="pill" title="Bepul">🎁 ${o.free}</span>${o.none ? ` <span class="pill" title="Muddat belgilanmagan">? ${o.none}</span>` : ""}`;
function groupPayCell(g){ if(!isAdmin()) { const p = groupPay(g); return `<span class="muted">${p.mode === "free" ? "🎁 bepul" : esc(String(p.price || "—"))}</span>`; }
  const c = centerOf(g), cm = c ? (c.payMode === "free" ? "bepul" : "pullik") : "umumiy";
  return `<div class="row" style="flex-wrap:nowrap;gap:6px"><select class="inp" data-gpm="${g.id}" aria-label="To'lov turi" style="width:auto"><option value="" ${!g.payMode ? "selected" : ""}>${c ? "Markaz" : "Umumiy"} (${cm})</option><option value="paid" ${g.payMode === "paid" ? "selected" : ""}>Pullik</option><option value="free" ${g.payMode === "free" ? "selected" : ""}>🎁 Bepul</option></select>
    <input class="inp" data-gpr="${g.id}" placeholder="narx" value="${esc(g.price || "")}" maxlength="20" style="width:90px" ${g.payMode === "free" ? "disabled" : ""}></div>`; }
function bindGroupPay(){
  main.querySelectorAll("[data-gpm]").forEach(s => s.onchange = () => { const g = S.groups.find(x => x.id === s.dataset.gpm); if(g) saveGroup({ ...g, payMode: s.value }, "To'lov turi saqlandi"); });
  main.querySelectorAll("[data-gpr]").forEach(i => i.onchange = () => { const g = S.groups.find(x => x.id === i.dataset.gpr); if(g) saveGroup({ ...g, price: i.value.trim() }, "Narx saqlandi"); });
  main.querySelectorAll("[data-free]").forEach(b => b.onclick = async () => { b.disabled = true; try{ await S.fb.setFree(b.dataset.free, b.dataset.v === "1"); toast("Saqlandi"); }catch(e){ toast((e && e.msg) || "Xatolik"); b.disabled = false; } });
}
function saveCenters(list, msg){ return write(() => S.fb.saveCenters({ list }), msg); }

S.cView = null;
function renderCenters(){
  const cs = centersList();
  if(S.cView && !cs.some(c => c.id === S.cView)) S.cView = null;
  if(!S.cView){
    const rows = cs.map(c => { const gs = S.groups.filter(g => g.centerId === c.id), ids = [...new Set(gs.flatMap(g => Object.keys(g.members || {})))], tch = Object.keys(S.people).filter(id => S.people[id].role === "teacher" && S.people[id].centerId === c.id);
      return `<tr><td><b>${esc(c.name)}</b>${c.payMode === "free" ? ' <span class="pill">🎁 bepul</span>' : c.price ? ` <span class="muted">${esc(String(c.price))}</span>` : ""}</td><td class="n">${tch.length}</td><td class="n">${gs.length}</td><td class="n">${ids.length}</td><td>${payStatsHtml(payStats(ids))}</td>
        <td class="n"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn sm" data-copen="${c.id}">Ochish</button><button class="btn danger sm" data-cdel="${c.id}">${S.confirm === c.id ? "Rostdanmi?" : "O'chirish"}</button></div></td></tr>`; }).join("");
    main.innerHTML = `<div class="card" style="display:grid;gap:10px"><h2>Yangi hamkor o'quv markaz</h2><form class="inline" id="cForm"><label style="flex:1;min-width:180px">Markaz nomi<input class="inp" id="cName" required maxlength="60" placeholder="Masalan: Najot Ta'lim"></label><button class="btn" type="submit">Qo'shish</button></form>
      <p class="muted" style="margin:0;font-size:.9rem">Markazning ustozlari, guruhlari va o'quvchilari umumiy statistika, guruh va o'quvchilar ro'yxatida ko'rinmaydi — faqat shu bo'limda.</p></div>
      <div class="card"><h2 style="margin-bottom:10px">Hamkor o'quv markazlar <span class="pill">${cs.length}</span></h2>${cs.length ? `<div class="tbl"><table><thead><tr><th>Markaz</th><th class="n">Ustoz</th><th class="n">Guruh</th><th class="n">O'quvchi</th><th>To'lov</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="muted">Hali markaz yo'q.</p>`}</div>`;
    $("#cForm").onsubmit = async e => { e.preventDefault(); const name = $("#cName").value.trim(); if(!name) return; await saveCenters([...cs, { id: "c" + rid(), name, payMode: "paid", price: "" }], "Markaz qo'shildi"); $("#cName").value = ""; };
    main.querySelectorAll("[data-copen]").forEach(b => b.onclick = () => { S.cView = b.dataset.copen; render(); window.scrollTo(0, 0); });
    main.querySelectorAll("[data-cdel]").forEach(b => b.onclick = () => { const id = b.dataset.cdel;
      if(S.groups.some(g => g.centerId === id)){ toast("Avval markazdagi guruhlarni o'chiring yoki o'tkazing."); return; }
      if(S.confirm !== id){ S.confirm = id; render(); return; } S.confirm = null; saveCenters(cs.filter(c => c.id !== id), "Markaz o'chirildi"); });
    return;
  }
  const c = cs.find(x => x.id === S.cView), gs = S.groups.filter(g => g.centerId === c.id);
  const tch = Object.keys(S.people).filter(id => S.people[id].role === "teacher" && S.people[id].centerId === c.id).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const ids = [...new Set(gs.flatMap(g => Object.keys(g.members || {})))].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if(!gs.some(g => g.id === S.cStGroup)) S.cStGroup = gs[0] ? gs[0].id : "";
  const ps = payStats(ids), wk = new Date(Date.now() - 7 * 864e5).toISOString();
  const act = ids.filter(id => attemptsOf(id).some(a => String(a.at) >= wk)).length;
  const gRows = gs.map(g => { const m = Object.keys(g.members || {}), lasts = m.map(id => latest(attemptsOf(id).filter(a => a.kind !== "open"))).filter(Boolean);
    const avg = lasts.length ? Math.round(lasts.reduce((s, a) => s + a.score / a.total, 0) / lasts.length * 100) + "%" : "—";
    return `<tr><td><b>${esc(g.name)}</b></td><td>${esc(nameOf(g.teacherId))}</td><td class="n">${m.length}</td><td class="n">${avg}</td><td>${groupPayCell(g)}<div style="margin-top:4px">${payStatsHtml(payStats(m))}</div></td>
      <td class="n"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn ghost sm" data-gopen="${g.id}">Ochish</button><button class="btn danger sm" data-gdel="${g.id}">${S.confirm === g.id ? "Rostdanmi?" : "O'chirish"}</button></div></td></tr>`; }).join("");
  main.innerHTML = `<div class="row" style="justify-content:space-between"><button class="btn ghost sm" id="cBack">← Barcha markazlar</button></div>
    <div class="card" style="display:grid;gap:10px"><h2 style="margin:0">🏫 ${esc(c.name)}</h2>
      <div class="tiles"><div class="tile"><b>${tch.length}</b><span class="muted">ustoz</span></div><div class="tile"><b>${gs.length}</b><span class="muted">guruh</span></div><div class="tile"><b>${ids.length}</b><span class="muted">o'quvchi</span></div><div class="tile"><b>${act}</b><span class="muted">7 kunda faol</span></div></div>
      <div>${payStatsHtml(ps)} <span class="muted" style="font-size:.85rem">✅ to'lagan · ⛔ muddati tugagan · 🎁 bepul</span></div>
      <form class="inline" id="cCfg"><label>Markaz uchun to'lov<select class="inp" name="mode"><option value="paid" ${c.payMode !== "free" ? "selected" : ""}>Pullik</option><option value="free" ${c.payMode === "free" ? "selected" : ""}>🎁 Bepul</option></select></label>
        <label>Oylik narx (so'm)<input class="inp" name="price" maxlength="20" value="${esc(c.price || "")}" placeholder="umumiy narx"></label><label>Nomi<input class="inp" name="name" maxlength="60" value="${esc(c.name)}"></label><button class="btn" type="submit">Saqlash</button></form>
      <p class="muted" style="margin:0;font-size:.85rem">Guruhda alohida belgilanmagan bo'lsa, markazning sozlamasi ishlaydi. To'lov tizimi "Statistika"dan umumiy yoqilgan bo'lishi kerak.</p></div>
    <div class="card" style="display:grid;gap:10px"><h2 style="margin:0">Ustozlar <span class="pill">${tch.length}</span></h2>
      ${newAcctForm("teacher").replace('data-newacct="teacher"', `data-newacct="teacher" data-center="${c.id}"`)}
      ${tch.length ? acctTable(tch, { teacherGroups: true }) : `<p class="muted" style="margin:0">Hali ustoz yo'q.</p>`}</div>
    <div class="card" style="display:grid;gap:10px"><h2 style="margin:0">Guruhlar <span class="pill">${gs.length}</span></h2>
      <form class="inline" id="cgForm"><label style="flex:1;min-width:160px">Guruh nomi<input class="inp" id="cgName" required maxlength="60"></label><label>Ustoz<select class="inp" id="cgTeacher">${tch.map(id => `<option value="${id}">${esc(nameOf(id))}</option>`).join("") || `<option value="">— avval ustoz qo'shing —</option>`}</select></label><button class="btn" type="submit">Guruh yaratish</button></form>
      ${gs.length ? `<div class="tbl"><table><thead><tr><th>Guruh</th><th>Ustoz</th><th class="n">O'quvchi</th><th class="n">Test o'rt.</th><th>To'lov</th><th></th></tr></thead><tbody>${gRows}</tbody></table></div>` : ""}</div>
    ${gs.length ? `<div class="card" style="display:grid;gap:10px"><h2 style="margin:0">O'quvchilar <span class="pill">${ids.length}</span></h2>
      <div class="row"><label class="muted" for="cStG">Guruh:</label><select class="inp" id="cStG">${gs.map(g => `<option value="${g.id}" ${g.id === S.cStGroup ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></div>${newAcctForm("student", S.cStGroup)}
      ${ids.length ? acctTable(ids, { group: true }) : ""}</div>` : ""}`;
  $("#cBack").onclick = () => { S.cView = null; render(); };
  $("#cCfg").onsubmit = async e => { e.preventDefault(); const f = e.target.elements; await saveCenters(cs.map(x => x.id === c.id ? { ...x, name: f.name.value.trim() || x.name, payMode: f.mode.value, price: f.price.value.trim() } : x), "Markaz saqlandi"); };
  $("#cgForm").onsubmit = async e => { e.preventDefault(); const name = $("#cgName").value.trim(), t = $("#cgTeacher").value; if(!name || !t){ toast("Avval ustoz qo'shing"); return; }
    if(await saveGroup({ id: "g" + rid(), name, teacherId: t, teacherName: nameOf(t), members: {}, assignments: [], open: {}, seq: true, pass: 80, centerId: c.id, createdAt: new Date().toISOString() }, "Guruh yaratildi")) $("#cgName").value = ""; };
  const sg = $("#cStG"); if(sg) sg.onchange = e => { S.cStGroup = e.target.value; render(); };
  main.querySelectorAll("[data-gopen]").forEach(b => b.onclick = () => { S.tGroup = b.dataset.gopen; setMode("teacher", "t-results"); });
  main.querySelectorAll("[data-gdel]").forEach(b => b.onclick = () => { const id = b.dataset.gdel; if(S.confirm !== id){ S.confirm = id; render(); return; } S.confirm = null; write(() => S.db.doc("groups/" + id).delete(), "Guruh o'chirildi"); });
  bindAccounts(); bindGroupPay();
}
