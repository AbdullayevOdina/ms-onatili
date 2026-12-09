/* ============== MOCK TESTLAR (platforma qismi; test oynasi — mock.html) ============== */
const MK = window.MSMOCK;
S.mockIdx = null; S.essays = {}; S.mockCfg = {}; S.mockRes = {}; S.mockKeys = {}; S.mockKeyTry = {};
function loadMockIndex(){
  if(S.mockIdx || S.mockIdxLoading) return; S.mockIdxLoading = true;
  fetch("mocks/index.json").then(r => r.ok ? r.json() : []).catch(() => []).then(l => { S.mockIdx = Array.isArray(l) ? l : []; S.mockIdxLoading = false; softRender(); });
}
// Statik mocklar + admin PDF dan qo'shganlari (config/mocks.extra)
function mockList(all){
  const st = S.mockCfg.st || {}, extra = S.mockCfg.extra || [];
  const l = [...(S.mockIdx || []), ...extra].map(m => ({ ...m, off: !!(st[m.id] || {}).off }));
  return all ? l : l.filter(m => !m.off);
}
const mockTitle = mid => (mockList(true).find(m => m.id === mid) || {}).title || mid;
const mockRid = (uid, mid) => uid + "_" + mid;
function mockKey(mid){
  if(S.mockKeys[mid]) return S.mockKeys[mid];
  if(!S.mockKeyTry[mid] && S.db){ S.mockKeyTry[mid] = 1; S.db.doc("mockkeys/" + mid).get().then(s => { if(s.exists){ S.mockKeys[mid] = s.data(); softRender(); } }).catch(() => {}); }
  return null;
}
// Yakuniy = (test qismi Rash /75 + esse /75) / 2; esse hali yo'q bo'lsa — faqat test qismi
function mockScore(res){ const k = mockKey(res.mid); if(!k) return null; const sc = MK.score(k, res.ans), e24 = MK.essayOf((S.essays || {})[mockRid(res.uid, res.mid)]), fin = MK.final(sc.s75, e24);
  return { ...sc, test75: sc.s75, e24, s75: fin == null ? sc.s75 : fin, level: fin == null ? sc.level : MK.level(fin), partial: fin == null }; }
const mockLvlPill = sc => sc ? `<span class="pill" style="background:${sc.level === "—" ? "var(--line)" : "var(--gold2,#fff4d6)"};color:var(--navy,#1d2b5a)">${String(sc.s75).replace(".", ",")} / 75 · ${sc.level === "—" ? "daraja yo'q" : sc.level}${sc.partial ? " · esse kutilmoqda" : ""}</span>` : `<span class="pill">tekshirilmoqda</span>`;
const mockLink = (mid, uid) => "mock.html?m=" + encodeURIComponent(mid) + (uid ? "&u=" + encodeURIComponent(uid) : "");
function mockInProgress(mid){ try{ const s = JSON.parse(localStorage.getItem("ms-mock-" + S.uid + "-" + mid) || "null"); return !!(s && s.begun && !s.done); }catch(e){ return false; } }

/* ----- O'quvchi ----- */
function renderMock(){
  loadMockIndex();
  if(!S.mockIdx){ main.innerHTML = `<section class="card"><p class="muted">Yuklanmoqda…</p></section>`; return; }
  const list = mockList();
  const mine = mid => S.mockRes[mockRid(S.uid, mid)];
  const done = list.filter(m => mine(m.id)), scs = done.map(m => mockScore(mine(m.id))).filter(Boolean);
  const best = scs.length ? Math.max(...scs.map(s => s.s75)) : null;
  main.innerHTML = `<section class="card mockhero"><div><h2 style="margin:0">🎯 Mock testlar</h2>
      <p class="muted" style="margin:6px 0 0">Milliy sertifikat formati: 45 topshiriq — 32 test, 3 moslashtirish, 9 ta a/b bandli ochiq savol va esse. Test qismi Rash modeli bo'yicha 75 ballik, esse rasmiy mezon (24 ball) bo'yicha 75 ballik shkalada baholanadi; yakuniy ball — ikkalasining o'rtachasi.</p></div>
      <div class="mockstat"><div><b>${done.length}</b><span>topshirildi</span></div><div><b>${list.length}</b><span>jami</span></div><div><b>${best == null ? "—" : String(best).replace(".", ",")}</b><span>eng yaxshi</span></div></div></section>
    ${list.length ? `<section class="mockgrid">${list.map((m, i) => { const r = mine(m.id), sc = r ? mockScore(r) : null, prog = !r && mockInProgress(m.id);
      return `<article class="card mockcard ${r ? "done" : ""}"><div class="mockno">${i + 1}</div><div style="min-width:0"><h3 style="margin:0">${esc(m.title)}</h3>
        <div class="muted" style="font-size:.85rem">45 topshiriq · ${m.dur || 150} daqiqa${r ? " · " + esc(fmtDate(r.at)) : ""}</div>
        <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${r ? mockLvlPill(sc) : prog ? `<span class="pill" style="background:#fff4d6">⏳ davom etmoqda</span>` : ""}</div></div>
        <a class="btn ${r ? "ghost" : ""}" href="${mockLink(m.id)}">${r ? "Natija" : prog ? "Davom ettirish" : "Boshlash"}</a></article>`; }).join("")}</section>` : `<section class="card"><p class="muted">Hozircha mock testlar yo'q.</p></section>`}`;
}

/* ----- O'qituvchi: mock natijalari ----- */
function mockStudents(){
  const ids = new Set(); teacherGroups().forEach(g => Object.keys(g.members || {}).forEach(id => ids.add(id)));
  if(seesAll()) Object.values(S.people).forEach(p => { if(p.role === "student") ids.add(p.id); });
  return [...ids].map(id => S.people[id]).filter(p => p && p.role === "student" && !(typeof hiddenIds === "function" && hiddenIds().has(p.id) && !seesAll()));
}
function renderTeacherMock(){
  loadMockIndex();
  const list = mockList(true); if(!S.mockSel || !list.some(m => m.id === S.mockSel)) S.mockSel = (list[0] || {}).id;
  const mid = S.mockSel, key = mid ? mockKey(mid) : null, studs = mockStudents();
  const rows = studs.map(p => { const r = S.mockRes[mockRid(p.id, mid)]; return { p, r, sc: r && key ? mockScore(r) : null }; })
    .sort((a, b) => (b.sc ? b.sc.s75 : -1) - (a.sc ? a.sc.s75 : -1) || String(a.p.name).localeCompare(String(b.p.name)));
  const got = rows.filter(x => x.sc), avg = got.length ? Math.round(got.reduce((s, x) => s + x.sc.s75, 0) / got.length * 10) / 10 : null;
  const lv = {}; got.forEach(x => lv[x.sc.level] = (lv[x.sc.level] || 0) + 1);
  main.innerHTML = `<section class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">🎯 Mock natijalari</h2>
      <select class="inp" id="mockSel" style="max-width:320px">${list.map(m => `<option value="${esc(m.id)}" ${m.id === mid ? "selected" : ""}>${esc(m.title)}${m.off ? " (yopiq)" : ""}</option>`).join("")}</select></div>
      ${!list.length ? `<p class="muted">Mocklar yo'q.</p>` : !key ? `<div class="warn">Bu mock uchun javoblar kaliti yuklanmagan (Admin → Mocklar).</div>` : ""}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><span class="pill">Topshirgan: ${got.length} / ${studs.length}</span>${avg != null ? `<span class="pill">O'rtacha: ${String(avg).replace(".", ",")} / 75</span>` : ""}${["A+", "A", "B+", "B", "C+", "C", "—"].filter(l => lv[l]).map(l => `<span class="pill">${l === "—" ? "darajasiz" : l}: ${lv[l]}</span>`).join("")}<a class="btn ghost sm" href="${mockLink(mid)}" target="_blank" rel="noopener">Testni ko'rish</a></div>
      <div class="tbl" style="margin-top:12px"><table><thead><tr><th>O'quvchi</th><th class="n">Yakuniy /75</th><th>Daraja</th><th class="n">Test /75</th><th class="n">Esse /24</th><th class="n">Test</th><th class="n">Ochiq</th><th>Sana</th><th></th></tr></thead><tbody>
      ${rows.map(x => `<tr><td>${esc(x.p.name)}</td>${x.r ? `<td class="n"><b>${x.sc ? String(x.sc.s75).replace(".", ",") : "…"}</b></td><td>${x.sc ? x.sc.level : ""}</td><td class="n">${x.sc ? String(x.sc.test75).replace(".", ",") : ""}</td><td class="n">${x.sc ? (x.sc.e24 == null ? `<span class="muted">—</span>` : String(x.sc.e24).replace(".", ",")) : ""}${(() => { const e = (S.essays || {})[mockRid(x.p.id, mid)]; return e && !e.teacher ? ` <span title="AI baholadi, tasdiq kutilmoqda">🤖</span>` : e ? " ✅" : ""; })()}</td><td class="n">${x.sc ? x.sc.test.ok + x.sc.match.ok + "/35" : ""}</td><td class="n">${x.sc ? x.sc.open.ok + "/18" : ""}</td><td class="muted">${esc(fmtDate(x.r.at))}</td>
        <td style="white-space:nowrap"><a class="btn ghost sm" href="${mockLink(mid, x.p.id)}" target="_blank" rel="noopener">Ko'rish</a> <button class="btn ghost sm" data-mreset="${esc(x.p.id)}" title="Natijani o'chirib, qayta topshirishga ruxsat berish">↺</button></td>` : `<td class="n muted">—</td><td></td><td></td><td></td><td></td><td></td><td class="muted">topshirmagan</td><td></td>`}</tr>`).join("") || `<tr><td colspan="8" class="muted">O'quvchilar yo'q.</td></tr>`}</tbody></table></div></section>`;
  $("#mockSel").onchange = e => { S.mockSel = e.target.value; render(); };
  main.querySelectorAll("[data-mreset]").forEach(b => b.onclick = () => {
    if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = "O'chirilsinmi?"; b.classList.add("danger"); setTimeout(() => { if(b.isConnected){ delete b.dataset.sure; b.textContent = "↺"; b.classList.remove("danger"); } }, 4000); return; }
    S.db.doc("mockres/" + mockRid(b.dataset.mreset, mid)).delete().then(() => toast("✓ Natija o'chirildi — o'quvchi qayta topshira oladi")).catch(() => toast("O'chirilmadi"));
  });
}

/* ----- Admin: mocklarni boshqarish ----- */
function renderAdminMock(){
  loadMockIndex();
  const list = mockList(true), st = S.mockCfg.st || {};
  const cnt = mid => Object.values(S.mockRes).filter(r => r.mid === mid).length;
  main.innerHTML = `<section class="card"><h2 style="margin-top:0">🎯 Mocklar</h2>
    <div class="tbl"><table><thead><tr><th>Mock</th><th>Kalit</th><th class="n">Natijalar</th><th>Kalibrlash</th><th>Holat</th><th></th></tr></thead><tbody>
    ${list.map(m => { const k = S.mockKeys[m.id], n = cnt(m.id); return `<tr><td><b>${esc(m.title)}</b><div class="muted" style="font-size:.8rem">${esc(m.id)}${/^x/.test(m.id) ? " · PDF/AI" : ""}</div></td>
      <td>${k ? "✅" : "❌ yo'q"}</td><td class="n">${n}</td>
      <td>${k && k.cal ? `✓ ${k.calN || ""} ta natija bo'yicha` : `<span class="muted">${n >= 30 ? "mumkin" : "kamida 30 natija kerak"}</span>`}${k && n >= 30 ? ` <button class="btn ghost sm" data-cal="${esc(m.id)}">Kalibrlash</button>` : ""}</td>
      <td><button class="btn ghost sm" data-moff="${esc(m.id)}">${(st[m.id] || {}).off ? "🔒 yopiq" : "🟢 ochiq"}</button></td>
      <td><a class="btn ghost sm" href="${mockLink(m.id)}" target="_blank" rel="noopener">Sinash</a></td></tr>`; }).join("")}</tbody></table></div>
    <p class="muted" style="font-size:.85rem">Natija Rash modeli bilan hisoblanadi. 30+ natija to'plangach «Kalibrlash» savollar qiyinligini haqiqiy natijalardan qayta baholaydi va ballar aniqroq bo'ladi.</p></section>
  <section class="card"><h2 style="margin-top:0">🔑 Javoblar kalitini yuklash</h2>
    <p class="muted" style="margin:0 0 8px">Tayyor mocklar uchun <b>mock-kalitlar.json</b> faylini tanlang (bir marta). Kalitlar faqat o'qituvchilarga va mockni topshirgan o'quvchiga ko'rinadi.</p>
    <input type="file" id="keysFile" accept=".json,application/json"> <span class="muted" id="keysMsg"></span></section>
  ${mockAiCardHtml()}`;
  main.querySelectorAll("[data-moff]").forEach(b => b.onclick = async () => { const id = b.dataset.moff, cur = { ...(S.mockCfg.st || {}) }; cur[id] = { ...(cur[id] || {}), off: !(cur[id] || {}).off };
    try{ await S.db.doc("config/mocks").set({ ...S.mockCfg, st: cur }); }catch(e){ toast("Saqlanmadi (firestore.rules yangilanganmi?)"); } });
  main.querySelectorAll("[data-cal]").forEach(b => b.onclick = async () => { const mid = b.dataset.cal, k = S.mockKeys[mid];
    const rows = Object.values(S.mockRes).filter(r => r.mid === mid).map(r => MK.rowOf(k, r.ans)), c = MK.calibrate(k, rows);
    if(!c) return toast("Kalibrlash uchun kamida 30 ta (0 va to'liq balldan farqli) natija kerak");
    try{ await S.db.doc("mockkeys/" + mid).set({ ...k, cal: c.cal, calN: c.n, calAt: new Date().toISOString() }); toast("✓ " + c.n + " ta natija bo'yicha kalibrlandi"); }catch(e){ toast("Saqlanmadi"); } });
  $("#keysFile").onchange = async e => { const f = e.target.files[0], msg = $("#keysMsg"); if(!f) return; msg.textContent = "Yuklanmoqda…";
    try{ const j = JSON.parse(await f.text()); const keys = j.type === "ms-mock-keys" ? j.keys : j.mc ? { [j.mock ? "m" + String(j.mock).padStart(2, "0") : "m00"]: j } : null; if(!keys) throw 0;
      let n = 0; for(const [mid, k] of Object.entries(keys)){ if(!k.mc || !k.open) continue; const old = S.mockKeys[mid] || {}; await S.db.doc("mockkeys/" + mid).set({ mc: k.mc, easy: k.easy || [], open: k.open, sol: k.sol || {}, flag: k.flag || {}, ...(old.cal ? { cal: old.cal, calN: old.calN || 0 } : {}) }); n++; }
      msg.textContent = "✓ " + n + " ta mock kaliti saqlandi"; }
    catch(err){ msg.textContent = err instanceof SyntaxError || err === 0 ? "Fayl o'qilmadi: bu mock-kalitlar.json emas." : "Saqlanmadi: " + ((err && (err.code || err.message)) || "noma'lum xato") + (err && /permission/.test(err.code || err.message || "") ? " — Firebase'da yangi firestore.rules Publish qilinmaganga o'xshaydi." : ""); msg.style.color = "var(--bad)"; } };
  bindMockAi();
}
