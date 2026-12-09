/* ============== O'QITUVCHI ============== */
const stuLink = (id, label) => `<a href="#" class="stulink" data-stu="${esc(id)}">${esc(label || nameOf(id))}</a>`;
const lastMs = id => { const l = latest(attemptsOf(id)); return l ? atMs(l) : 0; };
function inactTag(id){
  const ms = lastMs(id);
  if(!ms) return ' <span class="pill gray" title="Hali test ishlamagan">💤 kirmagan</span>';
  const d = Math.floor((Date.now() - ms) / DAYMS);
  return d >= 5 ? ` <span class="pill bad" title="Oxirgi faollik ${d} kun oldin">💤 ${d} kun</span>` : "";
}
const topicSelect = (id, sel) => `<select class="inp" id="${id}">${BLOCKS.map(b => `<optgroup label="${esc(b.name)}">${b.topics.map(t => `<option value="${t.id}" ${t.id === sel ? "selected" : ""}>${t.n}. ${esc(t.title)}</option>`).join("")}</optgroup>`).join("")}</select>`;
const testOptions = sel => BLOCKS.map(b => `<optgroup label="${esc(b.name)}">${b.topics.flatMap(t => Object.keys(KINDS).map(k => { const key = keyOf(t.id, k); return `<option value="${key}" ${key === sel ? "selected" : ""}>${esc(TESTS[key].name)}</option>`; })).join("")}</optgroup>`).join("");
function currentGroup(){ const gs = teacherGroups(); return gs.find(x => x.id === S.tGroup) || gs[0]; }

function renderTeacher(){
  if(S.tab === "t-mock"){ renderTeacherMock(); return; }
  if(S.tab === "t-arena"){ renderArenaStaff(); return; }
  const gs = teacherGroups();
  if(!gs.length){ main.innerHTML = `<div class="card"><h2>Guruh yo'q</h2><p class="muted">${seesAll() ? `Avval <b>Admin → Guruhlar</b> bo'limida guruh yarating.` : `Sizga hali guruh biriktirilmagan. Admin guruh yaratib, sizni o'qituvchi qilib belgilashi kerak.`}</p></div>`; return; }
  if(!gs.some(g => g.id === S.tGroup)) S.tGroup = gs[0].id;
  if(S.tab === "t-rank"){ main.innerHTML = rankStaffHtml(); bindRank(); return; }
  const g = gs.find(x => x.id === S.tGroup);
  const head = `<div class="card row between"><div class="row"><label for="gPick" class="muted">Guruh:</label><select class="inp" id="gPick">${gs.map(x => `<option value="${x.id}" ${x.id === g.id ? "selected" : ""}>${esc(x.name)}${seesAll() ? " · " + esc(nameOf(x.teacherId)) : ""}</option>`).join("")}</select></div>
      <div class="row"><span class="pill">${Object.keys(g.members || {}).length} o'quvchi</span><span class="pill gray">O'tish: ${passOf(g)}%</span></div></div>`;
  let body = "";
  if(S.tab === "t-results") body = tResults(g);
  else if(S.tab === "t-lessons") body = lessonAccessHtml(g);
  else if(S.tab === "t-assign") body = tAssign(g);
  else if(S.tab === "t-students") body = tStudents(g);
  else if(S.tab === "t-analytics") body = tAnalytics(g);
  else if(S.tab === "t-errors") body = tErrors(g);
  main.innerHTML = head + body;
  $("#gPick").onchange = e => { S.tGroup = e.target.value; render(); };
  bindTeacher(g);
}
function tResults(g){
  const ids = Object.keys(g.members || {}), P = passOf(g), open = g.open || {};
  const tid = S.tTopic, ks = Object.keys(KINDS);
  const rows = ids.map(id => { const at = attemptsOf(id), last = latest(at), passedN = TOPICS.filter(t => topicPassed(t.id, P, at)).length;
    return `<tr><td><b>${stuLink(id)}</b>${inactTag(id)}</td><td class="n">${passedN}/${TOPICS.filter(t => open[t.id]).length || TOPICS.length}</td>${ks.map(k => { const l = at.filter(a => a.test === keyOf(tid, k)); if(!l.length) return `<td class="n muted">—</td>`;
      return `<td class="n">${sPill(bestOf(l), KINDS[k].count)}<div class="muted" style="font-size:.78rem">${l.length}× · ${l.slice().sort((a, b) => String(a.at) > String(b.at) ? 1 : -1).map(a => pct(a.score, a.total) + "%").join(" → ")}</div></td>`; }).join("")}
      <td class="n">${topicPassed(tid, P, at) ? '<span class="pill ok">✓</span>' : '<span class="muted">—</span>'}</td><td class="muted">${last ? esc(fmtDate(last.at)) : "—"}</td></tr>`; }).join("");
  // Telefon uchun: har o'quvchi — ixcham karta
  const cards = ids.map(id => { const at = attemptsOf(id), last = latest(at), passedN = TOPICS.filter(t => topicPassed(t.id, P, at)).length, ok = topicPassed(tid, P, at);
    return `<div class="mcard"><div class="mc1"><b>${stuLink(id)}</b>${inactTag(id)}${ok ? '<span class="pill ok">✓ ' + P + '%</span>' : ""}</div>
      <div class="mc2">${ks.map(k => { const l = at.filter(a => a.test === keyOf(tid, k)); return `<div><span class="muted">${KINDS[k].short}</span> ${l.length ? sPill(bestOf(l), KINDS[k].count) + `<small class="muted">${l.length}× · ${pct(l[l.length - 1].score, l[l.length - 1].total)}%</small>` : '<span class="muted">—</span>'}</div>`; }).join("")}</div>
      <div class="mc3 muted">O'tgan: ${passedN}/${TOPICS.filter(t => open[t.id]).length || TOPICS.length} · ${last ? esc(fmtDate(last.at)) : "faollik yo'q"}</div></div>`; }).join("");
  return `<div class="card grid"><div class="row between wrap2"><h2>📊 Natijalar</h2>${topicSelect("tTopicPick", tid)}</div>
    <div class="row" style="gap:6px"><button class="btn ghost sm" data-exp="res-csv">⬇ Excel</button><button class="btn ghost sm" data-exp="res-pdf">🖨 PDF</button></div>
    ${ids.length ? `<div class="tbl dt-only"><table><thead><tr><th>O'quvchi</th><th class="n">O'tgan mavzular</th>${ks.map(k => `<th class="n">${KINDS[k].short} (${KINDS[k].count})</th>`).join("")}<th class="n">${P}%</th><th>Oxirgi faollik</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="mcards mb-only">${cards}</div>
    <p class="muted" style="font-size:.85rem;margin:0">Katakda: eng yaxshi natija, urinishlar soni va har bir urinish (vaqt tartibida). "O'tgan mavzular" — ikkala qismdan ${P}% olingan mavzular.</p>` : `<p class="muted">Guruhda hali o'quvchi yo'q. "O'quvchilar" bo'limidan qo'shing.</p>`}</div>`;
}
function lessonAccessHtml(g){
  const open = g.open || {}, n = TOPICS.filter(t => open[t.id]).length;
  const sec = secById(S.accSec);
  const sn = sec.topics.filter(t => open[t.id]).length;
  return `<div class="card grid"><h2>📚 Mavzularga ruxsat · ${esc(g.name)}</h2>
    <p class="muted" style="margin:0">Yopiq mavzu o'quvchiga qulf belgisi bilan ko'rinadi. Mavzularni o'tgan sari oching. Vazifa qilib berilgan test esa mavzu yopiq bo'lsa ham ishlanadi.</p>
    <div class="gate">
      <label class="row" style="gap:8px;cursor:pointer;display:flex;flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" style="margin-top:4px" data-seq ${g.seq === false ? "" : "checked"}><span><b>Ketma-ket ochish:</b> har bir kitob ichida keyingi mavzu oldingisining ikkala testidan (30 talik va 20 talik) o'tish foizi olingandan keyin ochiladi</span></label>
      <form class="inline" id="passForm"><label>O'tish foizi (shu guruh uchun)<input class="inp" name="p" type="number" min="10" max="100" step="5" value="${passOf(g)}" style="width:120px"></label><button class="btn sm" type="submit">Saqlash</button>
        <span class="row" style="gap:6px">${[60, 70, 80, 90].map(x => `<button type="button" class="btn ${passOf(g) === x ? "" : "ghost"} sm" data-pq="${x}">${x}%</button>`).join("")}</span></form>
    </div>
    <div class="booktabs">${SECTIONS.map(x => `<button class="book ${x.id === sec.id ? "on" : ""}" data-accsec="${x.id}"><span class="bi">${x.ico}</span><span><b>${esc(x.title)}</b><span class="bm">Ochiq: ${x.topics.filter(t => open[t.id]).length} / ${x.topics.length}</span></span></button>`).join("")}</div>
    <div class="row"><span class="pill ${sn ? "ok" : ""}">${esc(sec.short)}: ochiq ${sn} / ${sec.topics.length}</span><span class="pill gray">Jami ochiq: ${n} / ${TOPICS.length}</span><button class="btn ghost sm" data-accall="1">${esc(sec.short)}ni to'liq ochish</button><button class="btn danger sm" data-accall="0">${esc(sec.short)}ni yopish</button></div>
    <div class="tbl"><table><tbody>${sec.blocks.map(b => `<tr><td colspan="3" class="muted" style="font-weight:700;padding-top:12px">${esc(b.name)}</td></tr>` + b.topics.map(t => `<tr><td><b>${t.n}. ${esc(t.title)}</b></td><td>${open[t.id] ? '<span class="pill ok">🔓 Ochiq</span>' : '<span class="pill gray">🔒 Yopiq</span>'}</td><td class="n"><button class="btn ${open[t.id] ? "ghost" : ""} sm" data-acc="${t.id}">${open[t.id] ? "Yopish" : "Ochish"}</button></td></tr>`).join("")).join("")}</tbody></table></div></div>`;
}
function bindAccess(g){
  const sq = main.querySelector("[data-seq]"); if(sq) sq.onchange = () => saveGroup({ ...g, seq: sq.checked }, sq.checked ? "Ketma-ket ochish yoqildi" : "Ketma-ket ochish o'chirildi");
  const pf = $("#passForm"); if(pf) pf.onsubmit = e => { e.preventDefault(); const p = Math.round(+pf.elements.p.value); if(!(p >= 10 && p <= 100)){ toast("10 dan 100 gacha son kiriting."); return; } saveGroup({ ...g, pass: p }, `O'tish foizi: ${p}%`); };
  main.querySelectorAll("[data-pq]").forEach(b => b.onclick = () => saveGroup({ ...g, pass: +b.dataset.pq }, `O'tish foizi: ${b.dataset.pq}%`));
  main.querySelectorAll("[data-accsec]").forEach(b => b.onclick = () => { S.accSec = b.dataset.accsec; render(); });
  main.querySelectorAll("[data-acc]").forEach(b => b.onclick = () => { const id = b.dataset.acc, open = { ...(g.open || {}) }; if(open[id]) delete open[id]; else open[id] = true; saveGroup({ ...g, open }, open[id] ? "Mavzu ochildi" : "Mavzu yopildi"); });
  main.querySelectorAll("[data-accall]").forEach(b => b.onclick = () => { const on = b.dataset.accall === "1", sec = secById(S.accSec), open = { ...(g.open || {}) };
    sec.topics.forEach(t => { if(on) open[t.id] = true; else delete open[t.id]; }); saveGroup({ ...g, open }, on ? `${sec.short} to'liq ochildi` : `${sec.short} yopildi`); });
}
function tAssign(g){
  const ids = Object.keys(g.members || {});
  const list = (g.assignments || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return `<div class="card grid"><h2>📅 Yangi vazifa</h2>
      <form class="inline" id="assignForm"><label>Test<select class="inp" id="aTest">${testOptions(S.tTest || "01-test")}</select></label>
        <label>Muddat<input class="inp" type="date" id="aDue"></label>
        <label style="flex:1;min-width:180px">Izoh<input class="inp" id="aNote" maxlength="120" placeholder="Masalan: nazariyani o'qib keling"></label>
        <button class="btn" type="submit">Vazifa berish</button></form></div>
    <div class="card"><h2 style="margin-bottom:10px">Berilgan vazifalar</h2>
    ${list.length ? `<div class="grid">${list.map(a => { const sts = ids.map(id => ({ id, st: taskStatus(a, attemptsOf(id)) })); const done = sts.filter(x => x.st.k === "done").length, op = S.open[a.id];
      return `<div style="border-bottom:1px solid var(--line);padding-bottom:12px;display:grid;gap:8px"><div class="row between"><div><b>${esc(testName(a.test))}</b>
          <div class="muted" style="font-size:.9rem">${a.due ? "Muddat: " + esc(a.due) : "Muddatsiz"}${a.note ? " · " + esc(a.note) : ""}</div></div>
          <div class="row"><span class="pill ${done === ids.length && ids.length ? "ok" : ""}">Bajardi: ${done}/${ids.length}</span><button class="btn ghost sm" data-toggle="${a.id}">${op ? "Yopish" : "Batafsil"}</button><button class="btn danger sm" data-del="${a.id}">${S.confirm === a.id ? "Rostdanmi?" : "O'chirish"}</button></div></div>
        ${op ? `<div class="tbl"><table><tbody>${sts.map(x => `<tr><td>${esc(nameOf(x.id))}</td><td class="n">${x.st.k === "done" ? sPill(x.st.best, x.st.total) : x.st.k === "late" ? '<span class="pill bad">Muddati o\'tgan</span>' : '<span class="pill gray">Bajarilmagan</span>'}</td></tr>`).join("")}</tbody></table></div>` : ""}</div>`; }).join("")}</div>` : `<p class="muted">Hali vazifa berilmagan.</p>`}</div>`;
}
function tStudents(g){
  const ids = Object.keys(g.members || {}).filter(id => S.people[id]);
  return `<div class="card grid"><h2>👥 O'quvchi qo'shish</h2><p class="muted" style="margin:0">Login va parol yarating va o'quvchiga bering. U shu bilan saytga kiradi va avtomatik shu guruhga qo'shiladi.</p>${newAcctForm("student", g.id)}</div>
    <div class="card"><h2 style="margin-bottom:10px">Guruh o'quvchilari <span class="pill">${ids.length}</span></h2>${acctTable(ids, { group: true })}</div>`;
}
function tAnalytics(g){
  const ids = Object.keys(g.members || {});
  if(!ids.length) return `<div class="card"><h2>Tahlil</h2><p class="muted">Guruhda o'quvchi yo'q.</p></div>`;
  const per = ids.map(id => ({ id, st: statsOf(attemptsOf(id)), last: latest(attemptsOf(id)) }));
  const agg = {}; per.forEach(x => x.st.list.forEach(l => { const a = agg[l.id] = agg[l.id] || { title: l.title, s: 0, t: 0, n: 0 }; a.s += l.s; a.t += l.t; a.n++; }));
  const topics = Object.values(agg).map(a => ({ ...a, p: Math.round(a.s / a.t * 100) })).sort((a, b) => a.p - b.p);
  const week = Date.now() - 7 * DAYMS, done = per.filter(x => x.st.tests);
  const avg = done.length ? Math.round(done.reduce((s, x) => s + x.st.avg, 0) / done.length) : null;
  const idle = per.filter(x => !x.last || atMs(x.last) < week), k = "grp-" + g.id;
  return weeklyReportHtml(g) + goalsHtml(g, true) + `<div class="card grid"><h2>🔎 Guruh tahlili</h2>
      <div class="tiles"><div class="tile"><b>${avg === null ? "—" : avg + "%"}</b><span class="muted">o'rtacha natija</span></div><div class="tile"><b>${done.length}/${ids.length}</b><span class="muted">test ishlagan</span></div><div class="tile"><b>${idle.length}</b><span class="muted">7 kundan beri nofaol</span></div></div>
      ${idle.length ? `<p class="muted" style="margin:0;font-size:.9rem">Nofaol: ${idle.map(x => esc(nameOf(x.id))).join(", ")}</p>` : ""}</div>
    <div class="card grid"><div class="row between"><h2>🤖 AI xulosa</h2>${aiLeftHtml()}</div><p class="muted" style="margin:0">AI guruh natijalarini o'qib, kimga nima kerakligini va o'qituvchi uchun amaliy qadamlarni yozadi.</p>
      <div class="row"><button class="aibtn" data-aigrp="1" ${S.aiBusy[k] ? "disabled" : ""}>${S.aiBusy[k] ? "🤖 Tahlil qilinmoqda…" : "🤖 AI tahlil qilsin"}</button></div>${aiBox(k)}</div>
    <div class="card grid"><h2>Eng qiyin mavzular</h2>
      ${topics.length ? `<div class="tbl"><table><thead><tr><th>Mavzu</th><th>O'rtacha</th><th class="n">O'quvchi</th></tr></thead><tbody>${topics.map(x => `<tr><td>${esc(x.title)}</td><td style="min-width:140px"><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${x.p}%"></i></div><b>${x.p}%</b></div></td><td class="n">${x.n}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Hali natija yo'q.</p>`}</div>
    <div class="card grid"><h2>Kim nimada qiynalyapti</h2>
      <div class="tbl"><table><thead><tr><th>O'quvchi</th><th class="n">Urinish</th><th class="n">O'rtacha</th><th>Zaif mavzular</th><th>Oxirgi faollik</th></tr></thead><tbody>${per.map(x => { const w = x.st.list.filter(l => l.p < passOf(g)).slice(0, 3);
        return `<tr><td><b>${stuLink(x.id)}</b></td><td class="n">${attemptsOf(x.id).length}</td><td class="n">${x.st.avg === null ? "—" : pctPill(x.st.avg)}</td><td>${w.length ? w.map(l => `<div style="font-size:.9rem">${esc(l.title)} <b class="fb bad">${l.p}%</b></div>`).join("") : '<span class="muted">—</span>'}</td><td class="muted">${x.last ? esc(fmtDate(x.last.at)) : "—"}</td></tr>`; }).join("")}</tbody></table></div></div>`;
}
function aiGroupAnalysis(g){
  const ids = Object.keys(g.members || {});
  const data = ids.map(id => { const st = statsOf(attemptsOf(id)), l = latest(attemptsOf(id));
    return `- ${nameOf(id)}: o'rtacha ${st.avg === null ? "yo'q" : st.avg + "%"}, ${st.tests} test, oxirgi faollik ${l ? fmtDate(l.at) : "yo'q"}; mavzular: ${st.list.map(x => x.title + " " + x.p + "%").join("; ") || "yo'q"}`; }).join("\n");
  runAI("grp-" + g.id, { max: 1200, prompt: `Sen o'qituvchining yordamchisisan. "${g.name}" guruhi (o'tish chegarasi ${passOf(g)}%) natijalari:\n${data}\n\nQisqa va aniq yoz: 1) guruh bo'yicha eng zaif mavzular; 2) har bir o'quvchiga 1 jumlalik tavsiya; 3) nofaol yoki xavf ostidagilar; 4) o'qituvchi uchun 3 ta amaliy qadam. Faqat berilgan ma'lumotga tayan. Ro'yxat ishlat.` });
}
function tErrors(g){
  const tid = S.tTopic, kind = S.tKind, key = keyOf(tid, kind), d = S.data[tid];
  if(!d){ loadTopic(tid).then(() => { if(S.tab === "t-errors") render(); }); return `<div class="card muted">Yuklanmoqda…</div>`; }
  const qs = topicQs(d, kind), ids = Object.keys(g.members || {});
  const per = ids.map(id => ({ id, list: attemptsOf(id).filter(a => a.test === key).sort((a, b) => String(a.at) > String(b.at) ? 1 : -1) }));
  const did = per.filter(x => x.list.length), notDid = per.filter(x => !x.list.length), atts = did.flatMap(x => x.list), N = atts.length;
  const wrongCnt = qs.map(() => 0); atts.forEach(a => (a.wrong || []).forEach(i => { if(wrongCnt[i] !== undefined) wrongCnt[i]++; }));
  const order = qs.map((q, i) => i).sort((a, b) => wrongCnt[b] - wrongCnt[a] || a - b);
  const avg = N ? Math.round(atts.reduce((s, a) => s + a.score / a.total, 0) / N * 100) : 0, k = "gen-" + key;
  return `<div class="card grid"><div class="row between"><h2>❓ Savollar tahlili</h2><div class="row">${topicSelect("tTopicPick", tid)}<select class="inp" id="tKindPick">${Object.keys(KINDS).map(x => `<option value="${x}" ${x === kind ? "selected" : ""}>${KINDS[x].label}</option>`).join("")}</select></div></div>
      <div class="tiles"><div class="tile"><b>${did.length}/${ids.length}</b><span class="muted">ishlagan o'quvchi</span></div><div class="tile"><b>${N}</b><span class="muted">jami urinish</span></div><div class="tile"><b>${N ? avg + "%" : "—"}</b><span class="muted">o'rtacha</span></div></div>
      ${notDid.length ? `<p class="muted" style="margin:0;font-size:.9rem">Ishlamaganlar: ${notDid.map(x => esc(nameOf(x.id))).join(", ")}</p>` : ""}</div>
    <div class="card grid"><div class="row between"><h2>🤖 AI: qo'shimcha savollar</h2>${aiLeftHtml()}</div><p class="muted" style="margin:0">Guruh eng ko'p xato qilgan savollar asosida AI 10 ta yangi mashq tuzadi (javoblari bilan). Darsda yoki uyga vazifa sifatida foydalaning.</p>
      <div class="row"><button class="aibtn" data-aigen="1" ${S.aiBusy[k] || !N ? "disabled" : ""}>${S.aiBusy[k] ? "🤖 Tuzilmoqda…" : "🤖 10 ta mashq tuz"}</button>${S.aiText[k] ? `<button class="btn ghost sm" data-printai="${k}">🖨 Chop etish</button>` : ""}</div>${aiBox(k)}</div>
    ${did.length ? `<div class="card tbl"><h2 style="margin-bottom:8px">Savollar bo'yicha (eng qiyini tepada)</h2><table><thead><tr><th class="n">№</th><th>Savol</th><th>To'g'ri javob</th><th>To'g'ri yechganlar</th></tr></thead><tbody>
      ${order.map(i => { const q = qs[i], right = N - wrongCnt[i], p = Math.round(right / N * 100);
        return `<tr><td class="n">${i + 1}</td><td>${q.q}</td><td>${q.t === "mc" ? "ABCD"[q.a] + ") " + q.o[q.a] : esc(q.a[0])}</td><td style="min-width:150px"><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${p}%"></i></div><span class="muted">${right}/${N}</span></div></td></tr>`; }).join("")}
    </tbody></table></div>` : `<div class="card"><p class="muted" style="margin:0">Bu testni guruhda hali hech kim ishlamagan.</p></div>`}`;
}
function aiGenQuestions(g){
  const tid = S.tTopic, kind = S.tKind, key = keyOf(tid, kind), qs = topicQs(S.data[tid], kind), ids = Object.keys(g.members || {});
  const cnt = qs.map(() => 0); ids.forEach(id => attemptsOf(id).filter(a => a.test === key).forEach(a => (a.wrong || []).forEach(i => cnt[i]++)));
  const top = qs.map((q, i) => ({ q, c: cnt[i] })).sort((a, b) => b.c - a.c).slice(0, 6).map(x => "- " + stripTags(x.q.q));
  runAI("gen-" + key, { max: 1800, prompt: `Mavzu: ${topicById(tid).title}. Guruh eng ko'p xato qilgan savollar:\n${top.join("\n")}\n\nShu turdagi 10 ta YANGI mashq tuz (boshqa sonlar bilan, oson → qiyin). Har biridan keyin javobini [Javob: ...] ko'rinishida yoz. Javoblarni ikki marta tekshir. Raqamlangan ro'yxat.` });
}
function bindTeacher(g){
  bindAccess(g); bindAccounts(g); bindGoals();
  const tp = $("#tTopicPick"); if(tp) tp.onchange = e => { S.tTopic = e.target.value; render(); };
  const kp = $("#tKindPick"); if(kp) kp.onchange = e => { S.tKind = e.target.value; render(); };
  const ag = main.querySelector("[data-aigrp]"); if(ag) ag.onclick = () => aiGroupAnalysis(g);
  const gq = main.querySelector("[data-aigen]"); if(gq) gq.onclick = () => aiGenQuestions(g);
  main.querySelectorAll("[data-printai]").forEach(b => b.onclick = () => printRows(`${tLabel(topicById(S.tTopic))}: qo'shimcha mashqlar`, S.aiText[b.dataset.printai].split("\n").filter(Boolean).map(l => [l])));
  const af = $("#assignForm");
  if(af) af.onsubmit = async e => { e.preventDefault(); const a = { id: rid(), test: $("#aTest").value, due: $("#aDue").value || "", note: $("#aNote").value.trim(), at: new Date().toISOString() }; S.tTest = a.test;
    await saveGroup({ ...g, assignments: [...(g.assignments || []), a] }, "Vazifa berildi"); };
  main.querySelectorAll("[data-toggle]").forEach(b => b.onclick = () => { S.open[b.dataset.toggle] = !S.open[b.dataset.toggle]; render(); });
  main.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { const id = b.dataset.del; if(S.confirm !== id){ S.confirm = id; render(); return; } S.confirm = null;
    await saveGroup({ ...g, assignments: (g.assignments || []).filter(a => a.id !== id) }, "Vazifa o'chirildi"); });
}

/* ============== TO'LOV (qo'lda tasdiqlanadi) ============== */
const isoDay = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const todayISO = () => isoDay(new Date());
const payOn = () => !!(S.pay && S.pay.on);
const fmtDay = iso => { const M = ["yan","fev","mar","apr","may","iyun","iyul","avg","sen","okt","noy","dek"]; const [y,m,d] = String(iso).split("-").map(Number); return d + "-" + M[m-1] + " " + y; };
const daysLeft = iso => Math.round((new Date(iso + "T00:00:00") - new Date(todayISO() + "T00:00:00")) / 86400000);
const addMonthISO = iso => { const base = (iso && iso >= todayISO()) ? iso : todayISO(); const d = new Date(base + "T00:00:00"), day = d.getDate(); d.setMonth(d.getMonth() + 1); if(d.getDate() < day) d.setDate(0); return isoDay(d); };
function paidState(p){ if(!p || !p.paidUntil) return { has: false }; const left = daysLeft(p.paidUntil); return { has: true, until: p.paidUntil, left, expired: left < 0 }; }
const payLocked = () => S.mode === "student" && S.role === "student" && !isOpenU(S.uid) && payOn() && !(typeof plansCfg === "function" && plansCfg().on) && !userFree(S.uid) && paidState(S.people[S.uid]).expired === true;
const cardFmt = c => String(c || "").replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim();
const TG_DEFAULT = "@akbaraliabdullayev";
const tgUrl = (v, name) => { v = String(v || "").trim(); if(!v) v = TG_DEFAULT; let u;
  if(/^https?:\/\//i.test(v)) u = v.replace(/^http:/i, "https:");
  else if(/^(t|telegram)\.me\//i.test(v)) u = "https://" + v;
  else u = "https://t.me/" + v.replace(/^@/, "");
  if(!/^https:\/\/(t|telegram)\.me\/[A-Za-z0-9_+\/-]+$/.test(u.split("?")[0])) return "";
  if(name && !u.includes("?")) u += "?text=" + encodeURIComponent("Assalomu alaykum, men " + name + ". To'lov chekini yuboryapman.");
  return u; };
const payReqOf = p => !!(p && p.role === "student" && p.payReq && p.payReq > (p.paidUntil || ""));
const pendingPays = () => { if(!payOn() || !isTeacher()) return []; const mine = new Set(); teacherGroups().forEach(g => Object.keys(g.members || {}).forEach(id => mine.add(id)));
  return Object.keys(S.people).filter(id => payReqOf(S.people[id]) && !userFree(id) && (isAdmin() || isSub() || mine.has(id))).sort((a, b) => String(S.people[b].payReq).localeCompare(String(S.people[a].payReq))); };
const agoTxt = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? "hozirgina" : m < 60 ? m + " daqiqa oldin" : m < 1440 ? Math.round(m / 60) + " soat oldin" : Math.round(m / 1440) + " kun oldin"; };
const payInfoHtml = () => { const P = S.pay || {}, me = S.people[S.uid] || {}, tl = tgUrl(P.tg, me.name);
  return `${P.price ? `<p style="margin:6px 0"><b>Oylik to'lov:</b> ${esc(String(P.price))} so'm</p>` : ""}
    ${P.card ? `<div class="paycard"><div class="muted" style="font-size:.85rem">Karta raqami</div><div class="paynum" id="payNum">${esc(cardFmt(P.card))}</div>${P.holder ? `<div class="muted">${esc(P.holder)}</div>` : ""}<button class="btn sm" id="payCopy">📋 Nusxa olish</button></div>` : `<p class="muted">To'lov ma'lumotlari hali kiritilmagan. O'qituvchingizga murojaat qiling.</p>`}
    ${tl ? `<p style="margin:10px 0 0"><a class="btn sm" href="${esc(tl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block">📎 Chekni Telegramga yuborish</a></p>` : ""}
    ${P.note ? `<p class="muted" style="margin:8px 0 0">${esc(P.note)}</p>` : ""}`; };
function bindPayCommon(){
  const c = $("#payCopy"); if(c) c.onclick = async () => { try{ await navigator.clipboard.writeText(String((S.pay||{}).card||"").replace(/\D/g,"")); toast("Karta raqami nusxalandi"); }catch(e){ toast("Raqamni qo'lda ko'chiring"); } };
}
function renderPayLock(){
  main.innerHTML = `<div class="card" style="max-width:560px;margin:0 auto"><div style="text-align:center"><div style="font-size:2.6rem">🔒</div><h2 style="margin:6px 0">To'lov muddati tugadi</h2>
    <p class="muted">Davom etish uchun oylik to'lovni Telegram bot orqali amalga oshiring. Natijalaringiz va ballaringiz saqlanib turibdi.</p></div>${tgPayHtml("course")}</div>`;
  bindTgPay(main);
}
function payBannerInsert(){
  if(S.mode !== "student" || S.role !== "student" || !payOn() || payLocked() || userFree(S.uid) || (S.active && !S.active.done)) return;
  const st = paidState(S.people[S.uid]); if(!st.has) return;
  if(st.left > 3){ main.insertAdjacentHTML("afterbegin", `<div class="card" style="border-left:4px solid var(--ok);padding:8px 14px"><span class="muted">💳 To'lov: <b>${fmtDay(st.until)}</b> gacha · ${st.left} kun qoldi</span></div>`); return; }
  const sent = (S.people[S.uid] || {}).payReq && S.people[S.uid].payReq > (S.people[S.uid].paidUntil || "");
  main.insertAdjacentHTML("afterbegin", `<div class="card" style="border-left:4px solid #f59e0b;padding:10px 14px"><b>⏰ To'lov muddati ${st.left === 0 ? "bugun tugaydi" : st.left + " kundan keyin tugaydi"}</b> (${fmtDay(st.until)}). <a href="#" id="payShow">To'lash</a><div id="payBox" class="hidden" style="margin-top:8px">${tgPayHtml("course")}</div></div>`);
  const a = $("#payShow"); if(a) a.onclick = e => { e.preventDefault(); $("#payBox").classList.toggle("hidden"); bindTgPay($("#payBox")); };
}
function payPanelInsert(){
  if(!S.bellOpen || !isTeacher() || !payOn() || (S.active && !S.active.done)) return;
  const ids = pendingPays();
  main.insertAdjacentHTML("afterbegin", `<div class="card" style="border-left:4px solid #f59e0b"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🔔 To'lov so'rovlari <span class="pill">${ids.length}</span></h2><button class="btn ghost sm" id="payPanelX" type="button">Yopish</button></div>
    ${ids.length ? `<div class="tbl"><table><tbody>${ids.map(id => { const p = S.people[id], g = S.groups.find(x => (x.members || {})[id]);
      return `<tr><td><b>${esc(p.name || id)}</b><div class="muted" style="font-size:.8rem">${esc(g ? g.name : "guruhsiz")} · ${agoTxt(p.payReq)}</div></td><td class="n"><button class="btn sm" data-payok="${esc(id)}">+1 oy</button></td></tr>`; }).join("")}</tbody></table></div><p class="muted" style="font-size:.85rem;margin:6px 0 0">Chek Telegramga kelganini tekshirib, "+1 oy" ni bosing.</p>` : `<p class="muted" style="margin:8px 0 0">Hozircha yangi so'rov yo'q.</p>`}</div>`);
  const x = $("#payPanelX"); if(x) x.onclick = () => { S.bellOpen = false; render(); };
  main.querySelectorAll("[data-payok]").forEach(b => b.onclick = async () => { const id = b.dataset.payok, p = S.people[id] || {}; b.disabled = true;
    try{ const u = addMonthISO(p.paidUntil); await S.fb.setPaid(id, u); toast((p.name || "O'quvchi") + ": " + fmtDay(u) + " gacha"); }catch(e){ toast((e && e.msg) || "Xatolik"); b.disabled = false; } });
}
function renderProfile(){
  const me = S.people[S.uid] || {}, st = paidState(me), open = isOpenU(S.uid), tier = tierOf(S.uid);
  const stat = !st.has ? `<span class="pill">Muddat belgilanmagan</span>` : st.expired ? `<span class="pill bad">⛔ Muddat tugagan: ${fmtDay(st.until)}</span>` : `<span class="pill ok">✅ ${fmtDay(st.until)} gacha · ${st.left} kun qoldi</span>`;
  const course = !open && payOn() && !userFree(S.uid);
  const planOn = plansCfg().on || open, tl = { free: "🆓 Free", pro: "⭐ Pro", max: "💎 Max" }[tier] || "";
  const pv = plansCfg(), so = n => n ? Number(String(n).replace(/\D/g, "")).toLocaleString("ru-RU") + " so'm" : "";
  const gs = myGroups(), g = gs[0], teacher = g && (S.people[g.teacherId] || {}).name;
  const at = visAtts((S.me && S.me.attempts) || []), P = myPass(), sts = statsOf(at), VS = openSecIds(), passed = TOPICS.filter(t => VS.has(t.sec.id) && topicPassed(t.id, P, at)).length;
  const a = S.ar || {}, L = typeof leagueOf === "function" ? leagueOf(a.sxp || 0) : null;
  const mocks = Object.keys(S.mockRes || {}).length, phone = open ? (me.login ? "+" + me.login.slice(0, 5) + "****" + me.login.slice(-2) : me.phone || "") : "";
  main.innerHTML = `<div class="card profhead"><div class="arav ${a.fr || ""}" style="width:76px;height:76px">${avHtml(a.av)}</div>
      <div style="min-width:0;flex:1"><h2 style="margin:0 0 4px">${esc(me.name || (S.profile && S.profile.name) || "Profil")} ${open ? `<span class="pill">👤 Mehmon</span>` : ""}${planOn ? ` <span class="pill ok">${tl}</span>` : ""}</h2>
        <div class="muted profmeta">${open ? `📱 ${esc(phone)}` : `🔑 ${esc(me.login || "—")}`}${g && !open ? ` · 👥 ${esc(g.name)}` : ""}${teacher && !open ? ` · 🧑‍🏫 ${esc(teacher)}` : ""}</div>
        ${L ? `<div class="muted profmeta">${L.ic} ${esc(L.name)} liga · ${a.sxp || 0} XP${a.ti ? " · " + esc(a.ti) : ""}</div>` : ""}</div>
      <button class="btn ghost sm" id="prStyle" type="button">🎨 Avatar</button></div>
    <div class="tiles proftiles"><div class="tile"><b>${passed}</b><span class="muted">o'zlashtirilgan mavzu</span></div><div class="tile"><b>${sts.tests}</b><span class="muted">ishlangan test</span></div>
      <div class="tile"><b>${sts.avg === null ? "—" : sts.avg + "%"}</b><span class="muted">o'rtacha natija</span></div><div class="tile"><b>🔥 ${streakOf(at)}</b><span class="muted">kun ketma-ket</span></div>
      <div class="tile"><b>${a.wins || 0}/${a.games || 0}</b><span class="muted">Arena g'alaba/o'yin</span></div><div class="tile"><b>${mocks}</b><span class="muted">mock topshirilgan</span></div></div>
    ${course ? `<div class="card grid"><h2 style="margin:0">💳 Oylik kurs to'lovi</h2><div>${stat}</div>${tgPayHtml("course")}</div>` : ""}
    ${planOn ? `<div class="card grid"><h2 style="margin:0">⭐ Tarif: ${tl}${me.plan && me.planUntil && me.planUntil >= isoDay(new Date()) ? ` <span class="pill ok">${fmtDay(me.planUntil)} gacha</span>` : ""}</h2>
      <div class="plans3"><div class="${tier === "free" ? "cur" : ""}"><b>🆓 Free</b><span class="muted">Har bo'limning birinchi ${pv.free.n} ta mavzusi, AI kuniga ${pv.free.ai} ta, ⚡ ${arCfg().enFree}/kun</span></div>
        <div class="${tier === "pro" ? "cur" : ""}"><b>⭐ Pro</b><span class="muted">Barcha mavzular, AI kuniga ${pv.pro.ai} ta, ⚡ ${arCfg().enPro}/kun${pv.pro.price ? " · " + so(pv.pro.price) + "/oy" : ""}</span></div>
        <div class="${tier === "max" ? "cur" : ""}"><b>💎 Max</b><span class="muted">Barcha mavzular, AI kuniga ${pv.max.ai} ta, ⚡ ${arCfg().enMax}/kun${pv.max.price ? " · " + so(pv.max.price) + "/oy" : ""}</span></div></div>
      ${tgPayHtml("plan")}</div>` : ""}
    ${tgCardHtml()}
    <div class="card"><h2 style="margin:0 0 10px">⚙️ Hisob</h2><div class="row" style="gap:8px;flex-wrap:wrap">
      <button class="btn ghost" id="prPw" type="button">🔑 Parolni o'zgartirish</button><button class="btn ghost" id="prMock" type="button">🎯 Mock natijalari va sertifikatlar</button>
      <button class="btn ghost" id="prArena" type="button">⚔️ Arena profili</button><button class="btn ghost" id="prVer" type="button">🆕 Nima yangi (v${APP_VERSION})</button></div></div>`;
  bindTgPay(main); bindTgCard();
  const on = (id, f) => { const e = $(id); if(e) e.onclick = f; };
  on("#prPw", openMyPassword); on("#prMock", () => go("mock")); on("#prArena", () => go("arena")); on("#prVer", openChangelog);
  on("#prStyle", () => { if(S.ar && typeof arStyleModal === "function") arStyleModal(); else go("arena"); });
}
function payCfgHtml(){ if(!isAdmin()) return `<div class="card"><p class="muted">To'lov sozlamalarini faqat admin o'zgartiradi.</p></div>`; const P = S.pay || {};
  return `<div class="card"><h2 style="margin:0 0 4px">💳 Oylik to'lov</h2><p class="muted" style="margin:0 0 10px">O'quvchi saytda «To'lash» ni bosadi → Telegram botga to'liq tavsif bilan o'tadi → chek yuboradi → sizga botda «✅ Tasdiqlash» tugmasi bilan keladi. Naqd to'lovni shu yerda "+1 oy" bilan qo'lda ham belgilash mumkin. Muddati tugagan o'quvchida hamma narsa yopiladi.</p>
    <div class="row" style="gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap"><span class="pill ${P.on ? "ok" : "bad"}" id="payState">${P.on ? "✅ Yoqilgan" : "⛔ O'chirilgan"}</span><button class="btn ${P.on ? "danger" : ""}" id="payToggle" type="button">${P.on ? "To'lov tizimini o'chirish" : "To'lov tizimini yoqish"}</button><span class="muted" style="font-size:.85rem">${P.on ? "Muddati tugagan o'quvchilar qulflanadi." : "Hozir hech kim qulflanmaydi, to'lov ustuni ham ko'rinmaydi."}</span></div>
    <form id="payCfg" class="grid" style="display:grid;gap:10px">
      <label>Karta raqami<input class="inp" name="card" inputmode="numeric" maxlength="23" placeholder="8600 0000 0000 0000" value="${esc(cardFmt(P.card))}" autocomplete="off"></label>
      <label>Karta egasi<input class="inp" name="holder" maxlength="60" placeholder="ISM FAMILIYA" value="${esc(P.holder || "")}"></label>
      <label>Oylik narx (so'm)<input class="inp" name="price" maxlength="20" placeholder="500 000" value="${esc(P.price || "")}"></label>
      <label>Yangi o'quvchiga sinov muddati (kun)<input class="inp" name="trial" type="number" min="0" max="60" value="${P.trial >= 0 && P.trial !== undefined ? P.trial : 7}"></label>
      <label>Telegram havola (chek yuborish uchun)<input class="inp" name="tg" maxlength="80" placeholder="@username" value="${esc(P.tg || TG_DEFAULT)}"></label>
      <label>Izoh (ixtiyoriy)<input class="inp" name="note" maxlength="160" placeholder="Masalan: To'lov chekini @username ga yuboring" value="${esc(P.note || "")}"></label>
      <div class="row" style="gap:8px"><button class="btn" type="submit">Saqlash</button><button class="btn ghost" type="button" id="payGiveTrial">Muddati yo'q o'quvchilarga sinov berish</button></div></form></div>`; }
function bindPayCfg(){
  const f = $("#payCfg"); if(!f) return;
  const tg = $("#payToggle"); if(tg) tg.onclick = async () => { const on = !(S.pay && S.pay.on);
    if(on && !(S.pay && S.pay.card)){ toast("Avval karta raqamini kiriting va saqlang, keyin yoqing"); return; }
    tg.disabled = true; try{ await S.fb.savePay({ ...(S.pay || {}), on }); toast(on ? "To'lov tizimi yoqildi" : "To'lov tizimi o'chirildi"); }catch(x){ toast((x && x.msg) || "Xatolik"); tg.disabled = false; } };
  f.onsubmit = async e => { e.preventDefault(); const v = f.elements, card = v.card.value.replace(/\D/g, "");
    if(card && card.length < 16){ toast("Karta raqami 16 raqam bo'lishi kerak"); return; }
    if(v.tg.value.trim() && !tgUrl(v.tg.value)){ toast("Telegram havola noto'g'ri. Masalan: @username"); return; }
    try{ await S.fb.savePay({ on: !!(S.pay && S.pay.on), card, holder: v.holder.value.trim(), price: v.price.value.trim(), trial: Math.max(0, Math.min(60, +v.trial.value || 0)), tg: v.tg.value.trim(), note: v.note.value.trim() }); toast("To'lov sozlamalari saqlandi"); }catch(x){ toast((x && x.msg) || "Xatolik"); } };
  $("#payGiveTrial").onclick = async () => { const n = Math.max(0, +f.elements.trial.value || 0), d = new Date(); d.setDate(d.getDate() + n); const iso = isoDay(d);
    const ids = Object.keys(S.people).filter(id => S.people[id].role === "student" && !S.people[id].paidUntil); if(!ids.length){ toast("Barcha o'quvchilarda muddat bor"); return; }
    try{ for(const id of ids) await S.fb.setPaid(id, iso); toast(ids.length + " ta o'quvchiga " + fmtDay(iso) + " gacha muddat berildi"); }catch(x){ toast((x && x.msg) || "Xatolik"); } };
}

/* ============== ADMIN ============== */
function renderAdminStats(){
  const studs = mainStudentIds(), allAtt = studs.flatMap(id => attemptsOf(id)), week = Date.now() - 7 * DAYMS;
  const active = studs.filter(id => attemptsOf(id).some(a => atMs(a) >= week)).length;
  if(!SECTIONS.some(x => x.id === S.stC)) S.stC = SECTIONS[0].id;
  if(S.stT !== "all" && !KINDS[S.stT]) S.stT = "all";
  const barCell = (n, avg) => n ? `<div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${avg}%"></i></div><span class="muted">${avg}%</span></div>` : '<span class="muted">—</span>';
  const sumOf = keys => { const sc = [], who = new Set();
    keys.forEach(k => studs.forEach(id => { const a = latest(attemptsOf(id).filter(x => x.test === k)); if(a){ sc.push(a.score / a.total); who.add(id); } }));
    return { n: who.size, avg: sc.length ? Math.round(sc.reduce((x, y) => x + y, 0) / sc.length * 100) : null }; };
  const secTopics = secById(S.stC).topics, kindKeys = Object.keys(KINDS);
  let topicHead, topicRows;
  if(S.stT === "all"){
    topicHead = `<tr><th>Mavzu</th>${kindKeys.map(k => `<th>${KINDS[k].short}</th>`).join("")}</tr>`;
    topicRows = secTopics.map(t => `<tr><td>${t.n}. ${esc(t.title)}</td>${kindKeys.map(k => { const r = sumOf([keyOf(t.id, k)]);
      return `<td style="min-width:130px">${barCell(r.n, r.avg)}${r.n ? `<div class="muted" style="font-size:.75rem">${r.n} ta o'quvchi</div>` : ""}</td>`; }).join("")}</tr>`).join("");
  } else {
    topicHead = `<tr><th>Mavzu</th><th>Test</th><th class="n">Ishlagan</th><th>O'rtacha natija</th></tr>`;
    topicRows = secTopics.map(t => { const r = sumOf([keyOf(t.id, S.stT)]);
      return `<tr><td>${t.n}. ${esc(t.title)}</td><td>${esc(KINDS[S.stT].short)}</td><td class="n">${r.n}</td><td style="min-width:150px">${barCell(r.n, r.avg)}</td></tr>`; }).join("");
  }
  const bookSel = `<div style="margin-bottom:10px"><select class="inp" id="stBook" aria-label="Qism" style="max-width:100%">${SECTIONS.map(x => `<option value="${x.id}" ${x.id === S.stC ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></div>`;
  const typeChips = `<div class="fchips" role="group" aria-label="Test turi"><button type="button" data-stt="all" aria-pressed="${S.stT === "all"}">Umumiy</button>${kindKeys.map(k => `<button type="button" data-stt="${k}" aria-pressed="${S.stT === k}">${esc(KINDS[k].label)}</button>`).join("")}</div>`;
  const groupRows = S.groups.map(g => { const ids = Object.keys(g.members || {});
    const st = ids.map(id => statsOf(attemptsOf(id))).filter(x => x.avg !== null), avg = st.length ? Math.round(st.reduce((s, x) => s + x.avg, 0) / st.length) + "%" : "—";
    const act = ids.filter(id => attemptsOf(id).some(a => atMs(a) >= week)).length;
    return `<tr><td><b>${esc(g.name)}</b></td><td>${esc(nameOf(g.teacherId))}</td><td class="n">${ids.length}</td><td class="n">${act}</td><td class="n">${avg}</td><td class="n">${passOf(g)}%</td><td class="n">${Object.keys(g.open || {}).length}</td></tr>`; }).join("");
  main.innerHTML = `<div class="tiles"><div class="tile"><b>${studs.length}</b><span class="muted">o'quvchi</span></div><div class="tile"><b>${teacherIds().length}</b><span class="muted">o'qituvchi</span></div><div class="tile"><b>${S.groups.length}</b><span class="muted">guruh</span></div><div class="tile"><b>${active}</b><span class="muted">7 kunda faol</span></div><div class="tile"><b>${allAtt.length}</b><span class="muted">jami urinish</span></div></div>
    ${weeklyTopHtml(studs)}
    <div class="card"><h2 style="margin-bottom:10px">Guruhlar bo'yicha</h2>${S.groups.length ? `<div class="tbl"><table><thead><tr><th>Guruh</th><th>O'qituvchi</th><th class="n">O'quvchi</th><th class="n">7 kunda faol</th><th class="n">O'rtacha</th><th class="n">O'tish %</th><th class="n">Ochiq mavzu</th></tr></thead><tbody>${groupRows}</tbody></table></div>` : `<p class="muted">Hali guruh yo'q.</p>`}</div>
    <div class="card"><h2 style="margin-bottom:10px">Testlar bo'yicha</h2>
      ${bookSel}${typeChips}
      <div class="tbl"><table><thead>${topicHead}</thead><tbody>${topicRows}</tbody></table></div>
      <p class="muted" style="font-size:.85rem;margin:6px 0 0">Har o'quvchining har bir testdagi oxirgi urinishi hisoblanadi.</p></div>`;
  const sb = $("#stBook"); if(sb) sb.onchange = e => { S.stC = e.target.value; render(); };
  main.querySelectorAll("[data-stt]").forEach(b => b.onclick = () => { S.stT = b.dataset.stt; render(); });
}
function renderAdminTeachers(){
  const ids = mainTeacherIds().sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const subIds = Object.keys(S.people).filter(id => S.people[id].role === "subadmin").sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  main.innerHTML = `<div class="card grid"><h2>🧑‍🏫 O'qituvchi qo'shish</h2><p class="muted" style="margin:0">Login va parol yarating va o'qituvchiga bering. Keyin "Guruhlar" bo'limida unga guruh oching.</p>${newAcctForm("teacher")}</div>
    <div class="card"><h2 style="margin-bottom:10px">O'qituvchilar <span class="pill">${ids.length}</span></h2>${acctTable(ids, { teacherGroups: true })}</div>
    <div class="card grid"><h2>🛡 Yordamchi admin qo'shish</h2><p class="muted" style="margin:0">Yordamchi admin hamma guruh, o'quvchi, natija va reytingni ko'radi, o'quvchi qo'shadi va guruhga biriktiradi, maqsad qo'yadi. O'qituvchi yoki admin qo'sha olmaydi va o'quvchini o'chira olmaydi.</p>${newAcctForm("subadmin")}</div>
    <div class="card"><h2 style="margin-bottom:10px">Yordamchi adminlar <span class="pill">${subIds.length}</span></h2>${acctTable(subIds, {})}</div>`;
  bindAccounts();
}
function renderAdminStudents(){
  const ids = mainStudentIds().sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if(!mainGroups().some(g => g.id === S.stGroup)) S.stGroup = mainGroups()[0] ? mainGroups()[0].id : "";
  main.innerHTML = `<div class="card grid"><h2>👥 O'quvchi qo'shish</h2>
      ${mainGroups().length ? `<div class="row"><label for="stGroup" class="muted">Guruh:</label><select class="inp" id="stGroup">${mainGroups().map(g => `<option value="${g.id}" ${g.id === S.stGroup ? "selected" : ""}>${esc(g.name)} · ${esc(nameOf(g.teacherId))}</option>`).join("")}</select></div>${newAcctForm("student", S.stGroup)}` : `<p class="muted" style="margin:0">Avval "Guruhlar" bo'limida guruh yarating.</p>`}</div>
    ${studentGroupsHtml(ids)}
    ${isAdmin() ? openStudentsCard() : ""}`;
  bindOpenCard(); bindStudentGroups();
  const sg = $("#stGroup"); if(sg) sg.onchange = e => { S.stGroup = e.target.value; render(); };
  bindAccounts();
}
function renderAdminGroups(){
  const tch = [S.uid, ...mainTeacherIds()].filter(Boolean);
  const tOpts = sel => tch.map(id => `<option value="${id}" ${id === sel ? "selected" : ""}>${esc(id === S.uid ? nameOf(id) + " (siz)" : nameOf(id))}</option>`).join("");
  const sub = isSub();
  main.innerHTML = `${sub ? "" : `<div class="card grid"><h2>🧑‍🤝‍🧑 Yangi guruh</h2>
      <form class="inline" id="gForm"><label style="flex:1;min-width:180px">Guruh nomi<input class="inp" id="gName" required maxlength="60" placeholder="Masalan: MS-1 (ertalab)"></label>
        <label>O'qituvchi<select class="inp" id="gTeacher">${tOpts(tch[1] || tch[0])}</select></label>
        <label>O'tish foizi<input class="inp" id="gPass" type="number" min="10" max="100" step="5" value="80" style="width:110px"></label>
        <button class="btn" type="submit">Yaratish</button></form>
      ${teacherIds().length ? "" : `<p class="muted" style="margin:0;font-size:.9rem">Boshqa o'qituvchini tanlash uchun avval "Xodimlar" bo'limida o'qituvchi hisobini yarating.</p>`}</div>`}
    <div class="card"><h2 style="margin-bottom:10px">Guruhlar</h2>
    ${mainGroups().length ? `<div class="tbl"><table><thead><tr><th>Guruh</th><th>O'qituvchi</th><th class="n">O'quvchi</th><th class="n">O'tish %</th>${payOn() && isAdmin() ? "<th>To'lov</th>" : ""}<th></th></tr></thead><tbody>${mainGroups().map(g => `<tr>
      <td><b>${esc(g.name)}</b></td><td>${sub ? esc(nameOf(g.teacherId)) : `<select class="inp" data-gt="${g.id}" aria-label="O'qituvchi">${tOpts(g.teacherId)}${tch.includes(g.teacherId) ? "" : `<option value="${esc(g.teacherId)}" selected>${esc(nameOf(g.teacherId))}</option>`}</select>`}</td>
      <td class="n">${Object.keys(g.members || {}).length}</td><td class="n">${passOf(g)}%</td>${payOn() && isAdmin() ? `<td>${groupPayCell(g)}</td>` : ""}
      <td class="n"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn ghost sm" data-gopen="${g.id}">Ochish</button>${sub ? "" : `<button class="btn danger sm" data-gdel="${g.id}">${S.confirm === g.id ? "Rostdanmi?" : "O'chirish"}</button>`}</div></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Hali guruh yo'q.</p>`}</div>`;
  if($("#gForm")) $("#gForm").onsubmit = async e => { e.preventDefault(); const name = $("#gName").value.trim(); if(!name) return;
    const tid = $("#gTeacher").value, p = Math.min(100, Math.max(10, Math.round(+$("#gPass").value || 80)));
    const g = { id: "g" + rid(), name, teacherId: tid, teacherName: nameOf(tid), members: {}, assignments: [], open: {}, seq: true, pass: p, createdAt: new Date().toISOString() };
    if(await saveGroup(g, "Guruh yaratildi")) $("#gName").value = ""; };
  bindGroupPay();
  main.querySelectorAll("[data-gt]").forEach(s => s.onchange = () => { const g = S.groups.find(x => x.id === s.dataset.gt); saveGroup({ ...g, teacherId: s.value, teacherName: nameOf(s.value) }, "O'qituvchi o'zgartirildi"); });
  main.querySelectorAll("[data-gopen]").forEach(b => b.onclick = () => { S.tGroup = b.dataset.gopen; setMode("teacher", "t-results"); });
  main.querySelectorAll("[data-gdel]").forEach(b => b.onclick = () => { const id = b.dataset.gdel; if(S.confirm !== id){ S.confirm = id; render(); return; } S.confirm = null; write(() => S.db.doc("groups/" + id).delete(), "Guruh o'chirildi"); });
}
function renderAdminLessons(){
  if(!S.groups.length){ main.innerHTML = `<div class="card"><h2>Mavzularga ruxsat</h2><p class="muted">Avval <b>Guruhlar</b> bo'limida guruh yarating. Mavzular guruhlarga ochiladi.</p></div>`; return; }
  if(!S.groups.some(g => g.id === S.accGroup)) S.accGroup = S.groups[0].id;
  const g = S.groups.find(x => x.id === S.accGroup);
  main.innerHTML = `<div class="card row"><label for="accGroup" class="muted">Guruh:</label><select class="inp" id="accGroup">${S.groups.map(x => `<option value="${x.id}" ${x.id === g.id ? "selected" : ""}>${esc(x.name)} · ${esc(nameOf(x.teacherId))}</option>`).join("")}</select></div>` + lessonAccessHtml(g);
  $("#accGroup").onchange = e => { S.accGroup = e.target.value; render(); };
  bindAccess(g);
}
function renderAdminAI(){
  const c = S.aiCfg, k = "aitest";
  const usage = S.aiUsage || {};
  const rows = Object.keys(usage).filter(id => usage[id].d === aiDay()).map(id => ({ id, n: usage[id].n })).sort((a, b) => b.n - a.n).slice(0, 30);
  main.innerHTML = `<div class="card grid"><h2>🤖 AI sozlamalari</h2>
      <p class="muted" style="margin:0">AI so'rovlari Cloudflare funksiyasi orqali bepul Google Gemini'ga, u ishlamasa Cloudflare Workers AI'ga yuboriladi. Har bir foydalanuvchiga kunlik limit qo'yiladi — bepul limitdan chiqib ketmaslik uchun.</p>
      <form class="inline" id="aiForm">
        <label class="row" style="gap:8px;cursor:pointer;color:var(--ink)"><input type="checkbox" name="on" ${c.on !== false ? "checked" : ""}> AI yoqilgan</label>
        <label>O'quvchi uchun kunlik limit<input class="inp" name="limit" type="number" min="0" max="500" value="${+c.limit || 0}" style="width:130px"></label>
        <label>Xodimlar uchun kunlik limit<input class="inp" name="limitStaff" type="number" min="0" max="2000" value="${+c.limitStaff || 0}" style="width:130px"></label>
        <button class="btn" type="submit">Saqlash</button></form>
      <div class="row"><button class="aibtn" id="aiTest" ${S.aiBusy[k] ? "disabled" : ""}>${S.aiBusy[k] ? "🤖 Tekshirilmoqda…" : "🤖 AI ulanishini tekshirish"}</button>${aiLeftHtml()}</div>${aiBox(k)}
      ${S.aiProvider ? `<p class="muted" style="margin:0;font-size:.9rem">Oxirgi javob bergan model: <b>${esc(S.aiProvider)}</b></p>` : ""}</div>
    <div class="card"><h2 style="margin-bottom:10px">Bugungi AI ishlatilishi</h2>${rows.length ? `<div class="tbl"><table><thead><tr><th>Foydalanuvchi</th><th class="n">So'rovlar</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(nameOf(r.id))}</td><td class="n">${r.n}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted" style="margin:0">Bugun hali AI ishlatilmagan.</p>`}</div>`;
  $("#aiForm").onsubmit = e => { e.preventDefault(); const f = e.target;
    const cfg = { on: f.elements.on.checked, limit: Math.max(0, Math.round(+f.elements.limit.value || 0)), limitStaff: Math.max(0, Math.round(+f.elements.limitStaff.value || 0)) };
    write(() => S.db.doc("config/ai").set(cfg), "AI sozlamalari saqlandi"); };
  $("#aiTest").onclick = async () => { S.aiBusy[k] = true; S.aiText[k] = ""; render();
    try{ const r = await aiCall({ prompt: "Bitta jumlada o'zingni tanishtir va 2+2 ning javobini ayt.", max: 120 }); S.aiText[k] = "✓ Ishlayapti (" + (r.provider || "AI") + "): " + r.text.trim(); S.aiProvider = r.provider; }
    catch(e){ S.aiText[k] = "⚠ " + ((e && e.msg) || "Ulanmadi"); }
    S.aiBusy[k] = false; render(); };
}

/* ============== HISOBLAR (login/parol) ============== */
const genPass = () => { const A = "abcdefghjkmnpqrstuvwxyz23456789"; return Array.from({ length: 7 }, () => A[Math.floor(Math.random() * A.length)]).join(""); };
function suggestLogin(name){
  const base = name.toLowerCase().replace(/[ʻ'’`‘]/g, "").replace(/[^a-z0-9 ]/g, "").trim().split(/\s+/).slice(0, 2).join(".") || "user";
  let l = base, n = 1; const used = new Set(Object.values(S.people).map(p => p.login)); while(used.has(l)) l = base + (++n); return l;
}
function newAcctForm(role, groupId){
  return `<form class="inline" data-newacct="${role}" data-group="${groupId || ""}">
      <label style="flex:1;min-width:170px">Ism familiya<input class="inp" name="name" required minlength="2" maxlength="60" placeholder="Masalan: Aziz Karimov" autocomplete="off"></label>
      <label>Login<input class="inp" name="login" required minlength="3" maxlength="30" pattern="[a-z0-9._\\-]{3,30}" placeholder="aziz.karimov" autocomplete="off" autocapitalize="off"></label>
      <label>Parol<input class="inp" name="pass" required minlength="6" maxlength="40" value="${genPass()}" autocomplete="off" autocapitalize="off"></label>
      <button class="btn" type="submit">${role === "teacher" ? "O'qituvchi qo'shish" : role === "subadmin" ? "Yordamchi admin qo'shish" : "O'quvchi qo'shish"}</button></form>`;
}
/* O'quvchilar — guruh-guruh (v24): har guruh ochiladigan blok, qidiruv, login/parol yopiq */
function studentGroupsHtml(ids){
  S.stOpenG = S.stOpenG || {};
  const gs = mainGroups().slice().sort((a, b) => a.name.localeCompare(b.name));
  const used = new Set(), blocks = [];
  gs.forEach(g => { const m = ids.filter(id => (g.members || {})[id] && !used.has(id)); m.forEach(id => used.add(id)); blocks.push({ id: g.id, name: g.name, t: nameOf(g.teacherId), ids: m }); });
  const none = ids.filter(id => !used.has(id)); if(none.length) blocks.push({ id: "_none", name: "Guruhsiz", t: "", ids: none });
  const act = id => { const at = attemptsOf(id); return at.some(a => Date.now() - (Date.parse(a.at) || 0) < 7 * DAYMS); };
  return `<div class="card"><div class="row between" style="margin-bottom:10px;gap:10px"><h2 style="margin:0">Barcha o'quvchilar <span class="pill">${ids.length}</span> <span class="muted" style="font-size:.85rem;font-weight:500">${blocks.length} guruh</span></h2>
      <div class="row" style="gap:8px"><input class="inp" id="stSearch" type="search" placeholder="🔎 Ism yoki login…" style="width:200px" autocomplete="off"><button class="btn ghost sm" id="stAll">${blocks.every(b => S.stOpenG[b.id]) ? "Hammasini yopish" : "Hammasini ochish"}</button></div></div>
    <div class="sgroups">${blocks.map(b => { const a = b.ids.filter(act).length;
      return `<details class="sgrp" data-sg="${b.id}" ${S.stOpenG[b.id] ? "open" : ""}><summary><span class="sgname">${b.id === "_none" ? "📭" : "👥"} ${esc(b.name)}</span>${b.t ? `<span class="muted sgt">🧑‍🏫 ${esc(b.t)}</span>` : ""}<span class="sgmeta"><span class="pill">${b.ids.length} o'quvchi</span>${b.ids.length ? `<span class="pill ${a ? "ok" : ""}">7 kunda faol: ${a}</span>` : ""}</span><span class="sgchev">▾</span></summary>
        <div class="sgbody">${b.ids.length ? acctTable(b.ids, { moveGroups: true, inGroup: true }) : `<p class="muted" style="margin:6px 4px">Bu guruhda hali o'quvchi yo'q.</p>`}</div></details>`; }).join("")}</div>
    <p class="muted" id="stNoHit" style="display:none;margin:8px 4px 0">Hech narsa topilmadi.</p></div>`;
}
function bindStudentGroups(){
  main.querySelectorAll("details.sgrp").forEach(d => d.ontoggle = () => { if(!S.stSearchOn) S.stOpenG[d.dataset.sg] = d.open; });
  const all = $("#stAll"); if(all) all.onclick = () => { const ds = [...main.querySelectorAll("details.sgrp")], open = !ds.every(d => d.open); ds.forEach(d => { S.stOpenG[d.dataset.sg] = open; }); render(); };
  const q = $("#stSearch"); if(q) q.oninput = () => { const v = q.value.trim().toLowerCase(); S.stSearchOn = !!v; let hits = 0;
    main.querySelectorAll("details.sgrp").forEach(d => { let n = 0; d.querySelectorAll("tr[data-q]").forEach(tr => { const ok = !v || tr.dataset.q.includes(v); tr.style.display = ok ? "" : "none"; if(ok) n++; });
      d.style.display = v && !n ? "none" : ""; d.open = v ? n > 0 : !!S.stOpenG[d.dataset.sg]; hits += n; });
    $("#stNoHit").style.display = v && !hits ? "" : "none"; };
}
function acctTable(ids, opt){
  opt = opt || {};
  if(!ids.length) return `<p class="muted">Hali hech kim yo'q.</p>`;
  const rows = ids.map(id => { const p = S.people[id] || {}, c = S.creds[id], editing = S.pwEdit === id;
    const gsel = opt.moveGroups ? `<td><select class="inp" data-mv="${id}" aria-label="Guruh"><option value="">— guruhsiz —</option>${S.groups.map(g => `<option value="${g.id}" ${(g.members || {})[id] ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></td>` : "";
    let ptd = ""; if(payOn() && (opt.moveGroups || opt.group) && p.role === "student" && userFree(id)){ ptd = `<td style="min-width:170px"><span class="pill ok">🎁 Bepul${p.free ? "" : " (guruh)"}</span> ${isAdmin() ? `<button class="btn ghost sm" data-free="${id}" data-v="${p.free ? 0 : 1}">${p.free ? "Pullik qilish" : "🎁 Bepul qilish"}</button>` : ""}</td>`; }
    else if(payOn() && (opt.moveGroups || opt.group) && p.role === "student"){ const st = paidState(p), req = p.payReq && p.payReq > (p.paidUntil || "");
      ptd = `<td style="min-width:170px">${isAdmin() ? `<button class="btn ghost sm" data-free="${id}" data-v="1" style="float:right">🎁</button>` : ""}${st.has ? `<span class="pill ${st.expired ? "bad" : "ok"}">${st.expired ? "⛔ tugagan" : "✅"} ${fmtDay(st.until)}${st.expired ? "" : " · " + st.left + " kun"}</span>` : '<span class="muted">belgilanmagan</span>'}${req ? ' <span class="pill gold">💰 to\'lov qildim</span>' : ""}
        <div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-paid="${id}">+1 oy</button><input class="inp" type="date" data-paiddate="${id}" value="${st.has ? st.until : ""}" style="width:138px;padding:4px 6px"></div></td>`; }
    else if(payOn() && (opt.moveGroups || opt.group)) ptd = "<td></td>";
    const gtxt = opt.teacherGroups ? `<td class="muted">${esc(S.groups.filter(g => g.teacherId === id).map(g => g.name).join(", ") || "—")}</td>` : "";
    const q = ((p.name || "") + " " + ((c && c.login) || p.login || "")).toLowerCase();
    return `<tr data-q="${esc(q)}"><td>${onDot(id)} <b>${p.role === "student" ? stuLink(id, p.name || id) : esc(p.name || id)}</b><div class="muted seen">${esc(seenTxt(id))}</div></td>
      <td>${c ? `<div class="credbox"><div><span class="credk">Login</span><span class="code" data-cl="${id}">••••••</span></div><div><span class="credk">Parol</span><span class="code" data-cp="${id}">••••••</span></div><button class="btn ghost sm eye" data-eye="${id}" title="Ko'rsatish / yashirish" aria-label="Login va parolni ko'rsatish">👁</button></div>` : `<span class="muted">${esc(p.login || "—")}</span>`}</td>${gsel}${ptd}${gtxt}
      <td class="n"><div class="row acts" style="justify-content:flex-end">
        ${editing ? `<input class="inp" data-pwin="${id}" value="${genPass()}" style="width:120px" autocapitalize="off"><button class="btn sm" data-pwsave="${id}">Saqlash</button><button class="btn ghost sm" data-pwcancel="1">Bekor</button>`
          : `${c ? `<button class="btn ghost sm" data-copy="${id}" title="Login va parolni nusxalash">📋 Nusxa</button><button class="btn ghost sm" data-pw="${id}" title="Parolni yangilash">🔑 Parol</button>` : ""}${isSub() ? "" : `<button class="btn danger sm" data-delacct="${id}" title="O'chirish">${S.confirm === id ? "Rostdanmi?" : "🗑"}</button>`}`}
      </div></td></tr>`; }).join("");
  return `<div class="tbl"><table><thead><tr><th>Ism</th><th>Login · parol</th>${opt.moveGroups ? `<th>${opt.inGroup ? "Ko'chirish" : "Guruh"}</th>` : ""}${payOn() && (opt.moveGroups || opt.group) ? "<th>To'lov</th>" : ""}${opt.teacherGroups ? "<th>Guruhlar</th>" : ""}<th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
async function moveStudent(uid, gid){
  for(const g of S.groups){ const m = { ...(g.members || {}) }; const has = !!m[uid], want = g.id === gid; if(has === want) continue; if(want) m[uid] = true; else delete m[uid]; await saveGroup({ ...g, members: m }); }
  toast("Guruh yangilandi");
}
function bindAccounts(){
  main.querySelectorAll("form[data-newacct]").forEach(f => {
    const nm = f.elements.name, lg = f.elements.login; let touched = false;
    lg.oninput = () => { touched = true; }; nm.oninput = () => { if(!touched) lg.value = suggestLogin(nm.value); };
    f.onsubmit = async e => { e.preventDefault(); const btn = f.querySelector("button"); btn.disabled = true;
      try{ await S.fb.createAccount({ name: nm.value.trim(), login: lg.value, pass: f.elements.pass.value, role: f.dataset.newacct, groupId: f.dataset.group, centerId: f.dataset.center });
        openModal(`<h2>✓ Hisob yaratildi</h2><p style="margin:0">${esc(nm.value.trim())}</p><div class="gate"><div>Login: <span class="code">${esc(lg.value.toLowerCase())}</span></div><div>Parol: <span class="code">${esc(f.elements.pass.value)}</span></div></div><p class="muted" style="margin:0">Bu ma'lumotni egasiga bering. Keyin ham ro'yxatdagi "Nusxa" tugmasi bilan olishingiz mumkin.</p><div class="row" style="justify-content:flex-end"><button class="btn" id="okc">Tushunarli</button></div>`, r => r.querySelector("#okc").onclick = closeModal);
        f.reset(); f.elements.pass.value = genPass(); touched = false; }
      catch(err){ toast((err && err.msg) || "Xatolik. Qayta urinib ko'ring."); }
      btn.disabled = false; };
  });
  main.querySelectorAll("[data-free]").forEach(b => b.onclick = async () => { b.disabled = true; try{ await S.fb.setFree(b.dataset.free, b.dataset.v === "1"); toast("Saqlandi"); }catch(e){ toast((e && e.msg) || "Xatolik"); b.disabled = false; } });
  main.querySelectorAll("[data-paid]").forEach(b => b.onclick = async () => { const id = b.dataset.paid, p = S.people[id] || {}; b.disabled = true;
    try{ const u = addMonthISO(p.paidUntil); await S.fb.setPaid(id, u); toast((p.name || "O'quvchi") + ": " + fmtDay(u) + " gacha"); }catch(e){ toast((e && e.msg) || "Xatolik"); b.disabled = false; } });
  main.querySelectorAll("[data-paiddate]").forEach(i => i.onchange = async () => { if(!i.value) return; try{ await S.fb.setPaid(i.dataset.paiddate, i.value); toast("Muddat saqlandi: " + fmtDay(i.value)); }catch(e){ toast((e && e.msg) || "Xatolik"); } });
  main.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => { const c = S.creds[b.dataset.copy], p = S.people[b.dataset.copy] || {};
    const txt = `${p.name || ""}\nSayt: ${location.href.split("#")[0]}\nLogin: ${c.login}\nParol: ${c.pass}`;
    try{ await navigator.clipboard.writeText(txt); toast("Nusxalandi"); }catch(e){ toast("Login: " + c.login + " · Parol: " + c.pass, 6000); } });
  main.querySelectorAll("[data-eye]").forEach(b => b.onclick = () => { const id = b.dataset.eye, c = S.creds[id] || {}, l = main.querySelector(`[data-cl="${id}"]`), pw = main.querySelector(`[data-cp="${id}"]`);
    const show = !b.classList.contains("on"); b.classList.toggle("on", show); b.textContent = show ? "🙈" : "👁";
    if(l) l.textContent = show ? c.login || "—" : "••••••"; if(pw) pw.textContent = show ? c.pass || "—" : "••••••"; });
  main.querySelectorAll("[data-pw]").forEach(b => b.onclick = () => { S.pwEdit = b.dataset.pw; render(); });
  main.querySelectorAll("[data-pwcancel]").forEach(b => b.onclick = () => { S.pwEdit = null; render(); });
  main.querySelectorAll("[data-pwsave]").forEach(b => b.onclick = async () => { const id = b.dataset.pwsave, v = main.querySelector(`[data-pwin="${id}"]`).value.trim(); b.disabled = true;
    try{ await S.fb.changePassword(id, v); S.pwEdit = null; toast("Parol yangilandi"); render(); }catch(err){ toast((err && err.msg) || "Parol yangilanmadi."); b.disabled = false; } });
  main.querySelectorAll("[data-delacct]").forEach(b => b.onclick = async () => { const id = b.dataset.delacct; if(S.confirm !== id){ S.confirm = id; render(); return; } S.confirm = null; b.disabled = true;
    try{ await S.fb.deleteAccount(id); toast("Hisob o'chirildi"); }catch(err){ toast((err && err.msg) || "O'chirilmadi."); } });
  main.querySelectorAll("[data-mv]").forEach(sel => sel.onchange = () => moveStudent(sel.dataset.mv, sel.value));
}

/* ============== O'QUVCHI TAFSILOTLARI (modal) ============== */
const noteGroup = id => S.groups.find(g => (g.members || {})[id] && (seesAll() || g.teacherId === S.uid));
function studentModalHtml(id){
  const at = attemptsOf(id), st = statsOf(at), tp = totalPts(id), lv = levelOf(tp), strk = streakOf(at);
  const gs = S.groups.filter(g => (g.members || {})[id]), P = gs.length ? Math.min(...gs.map(passOf)) : 80;
  const byTest = {}; at.forEach(a => { (byTest[a.test] = byTest[a.test] || []).push(a); });
  const tests = Object.keys(byTest).map(k => { const l = byTest[k].slice().sort((a, b) => String(a.at) > String(b.at) ? 1 : -1); return { k, l, last: l[l.length - 1], best: bestOf(l) }; }).sort((a, b) => String(b.last.at).localeCompare(String(a.last.at)));
  const weak = st.list.filter(x => x.p < P).slice(0, 5), ng = noteGroup(id), n = ng && (ng.notes || {})[id], k = "stu-" + id;
  return `<div class="row between" style="flex-wrap:nowrap;align-items:flex-start"><div><h2 style="margin:0">${esc(nameOf(id))}</h2><div class="muted">${esc(gs.map(g => g.name).join(", ") || "—")}</div></div><button class="btn ghost sm" data-stuclose="1">✕ Yopish</button></div>
    <div class="tiles"><div class="tile"><b>${tp}</b><span class="muted">⭐ ball · ${lvlIco(lv.i, 16)} ${esc(lv.name)}</span></div><div class="tile"><b>${TOPICS.filter(t => topicPassed(t.id, P, at)).length}/${TOPICS.length}</b><span class="muted">o'tgan mavzu</span></div><div class="tile"><b>${st.avg === null ? "—" : st.avg + "%"}</b><span class="muted">o'rtacha</span></div><div class="tile"><b>${strk ? "🔥" + strk : "—"}</b><span class="muted">ketma-ket kun</span></div></div>
    ${ng ? `<div><b>💬 Ustoz izohi</b> <span class="muted">(o'quvchi o'z ekranida ko'radi)</span><textarea class="inp" id="stuNote" rows="2" maxlength="300" style="width:100%;margin-top:4px" placeholder="Masalan: 3-mavzuni takrorlasin">${esc(n ? n.t : "")}</textarea><button class="btn sm" id="stuNoteSave" style="margin-top:6px">Izohni saqlash</button></div>` : ""}
    <div class="grid" style="gap:8px"><div class="row"><button class="btn ghost" id="stuPar">👪 Ota-onaga haftalik hisobot</button></div>${S.parRep === id ? `<textarea class="inp" id="stuParTx" rows="9" style="width:100%">${esc(parentReport(id))}</textarea>
      <div class="row" style="gap:8px"><button class="btn sm" id="stuParCp">📋 Nusxalash</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=%20&text=${encodeURIComponent(parentReport(id))}">✈️ Telegram</a></div>` : ""}</div>
    <div class="grid" style="gap:8px"><div class="row between"><b>🤖 AI xulosa</b>${aiLeftHtml()}</div><div class="row"><button class="aibtn" id="stuAI" ${S.aiBusy[k] || !at.length ? "disabled" : ""}>${S.aiBusy[k] ? "🤖 Yozilmoqda…" : "🤖 Bu o'quvchi haqida AI xulosa"}</button></div>${aiBox(k)}</div>
    ${weak.length ? `<div class="note"><b>Zaif mavzular:</b> ${weak.map(x => `${esc(x.title)} <b>${x.p}%</b>`).join(" · ")}</div>` : ""}
    ${badgesCardHtml(at, (S.results[id] || {}).fixed || {}, id, true)}
    <h3 style="margin:4px 0 0">Ishlagan testlari</h3>
    ${tests.length ? `<div class="tbl"><table><thead><tr><th>Test</th><th class="n">Oxirgi</th><th class="n">Eng yaxshi</th><th class="n">Urinish</th><th class="n">Sana</th></tr></thead><tbody>${tests.map(x => `<tr><td>${esc(testName(x.k))}</td><td class="n">${sPill(x.last.score, x.last.total)}</td><td class="n">${x.best}/${x.last.total}</td><td class="n">${x.l.length}</td><td class="n muted">${esc(fmtDate(x.last.at))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Hali test ishlamagan.</p>`}`;
}
function renderStudentModal(){
  const r = $("#modalRoot");
  if(!S.stuView){ r.innerHTML = ""; document.body.style.overflow = ""; return; }
  const y = r.querySelector(".card") ? r.querySelector(".card").scrollTop : 0;
  r.innerHTML = `<div class="modal stumodal"><div class="card grid">${studentModalHtml(S.stuView.id)}</div></div>`; document.body.style.overflow = "hidden";
  const m = r.firstChild; m.onclick = e => { if(e.target === m){ S.stuView = null; renderStudentModal(); } };
  r.querySelector(".card").scrollTop = y;
  r.querySelector("[data-stuclose]").onclick = () => { S.stuView = null; renderStudentModal(); };
  const ns = r.querySelector("#stuNoteSave"); if(ns) ns.onclick = async () => { const id = S.stuView.id, ng = noteGroup(id); if(!ng) return; const t = r.querySelector("#stuNote").value.trim(); const notes = { ...(ng.notes || {}) };
    if(t) notes[id] = { t, at: new Date().toISOString(), by: S.uid }; else delete notes[id]; await saveGroup({ ...ng, notes }, t ? "Izoh saqlandi" : "Izoh o'chirildi"); };
  const pr = r.querySelector("#stuPar"); if(pr) pr.onclick = async () => { const id = S.stuView.id; S.parRep = S.parRep === id ? null : id;
    if(S.parRep && !(S.arOne || {})[id]){ try{ const d = await S.db.doc("arena/" + id).get(); S.arOne = { ...(S.arOne || {}), [id]: d.exists ? d.data() : {} }; }catch(e){} } if(S.stuView) renderStudentModal(); };
  const pc = r.querySelector("#stuParCp"); if(pc) pc.onclick = async () => { const t = r.querySelector("#stuParTx").value; try{ await navigator.clipboard.writeText(t); toast("Nusxalandi ✓"); }catch(e){ r.querySelector("#stuParTx").select(); document.execCommand("copy"); toast("Nusxalandi ✓"); } };
  const sa = r.querySelector("#stuAI"); if(sa) sa.onclick = () => { const id = S.stuView.id, st = statsOf(attemptsOf(id));
    runAI("stu-" + id, { max: 700, prompt: `O'quvchi: ${nameOf(id)}. Mavzular bo'yicha natijalar: ${st.list.map(x => x.title + " " + x.p + "%").join("; ")}. Jami urinishlar: ${attemptsOf(id).length}. Ketma-ket kunlar: ${streakOf(attemptsOf(id))}. Oxirgi faollik: ${fmtDate((latest(attemptsOf(id)) || {}).at || "")}.\nO'qituvchi uchun qisqa xulosa yoz: kuchli tomonlari, zaif mavzulari, keyingi 2 haftalik tavsiya (3–5 band) va ota-onaga yuborish mumkin bo'lgan 2 jumlalik xabar.` }); };
  typeset(r);
}
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-stu]"); if(!a || !isTeacher()) return; e.preventDefault(); S.stuView = { id: a.dataset.stu }; renderStudentModal(); });

/* ============== HAFTALIK HISOBOT, EKSPORT, ZAXIRA ============== */
function weekData(g){
  const from = Date.now() - 7 * DAYMS, ids = Object.keys(g.members || {});
  const head = ["O'quvchi", "Testlar (7 kun)", "O'rtacha %", "Ball (7 kun)", "O'tgan mavzular", "Oxirgi faollik"];
  const rows = ids.map(id => { const all = attemptsOf(id), at = all.filter(a => atMs(a) >= from), pc = at.filter(a => a.total).map(a => a.score / a.total * 100), l = latest(all);
    return { id, name: nameOf(id), n: at.length, avg: pc.length ? Math.round(pc.reduce((s, x) => s + x, 0) / pc.length) : null, pts: sumEv(boardEv(id), "week").pts, passed: TOPICS.filter(t => topicPassed(t.id, passOf(g), all)).length, last: l ? fmtDate(l.at) : "—", idle: !l || atMs(l) < from }; })
    .sort((a, b) => b.pts - a.pts || b.n - a.n);
  return { head, rows, table: [head, ...rows.map(r => [r.name, r.n, r.avg === null ? "—" : r.avg, r.pts, r.passed, r.last])] };
}
function weeklyReportHtml(g){
  const w = weekData(g), act = w.rows.filter(r => !r.idle).length, idle = w.rows.filter(r => r.idle);
  return `<div class="card grid"><div class="row between"><h2>📋 Haftalik hisobot</h2><div class="row" style="gap:6px"><button class="btn ghost sm" data-exp="week-csv">⬇ Excel</button><button class="btn ghost sm" data-exp="week-pdf">🖨 PDF</button></div></div>
    <p class="muted" style="margin:0">Oxirgi 7 kun · faol: <b>${act}</b> · faol emas: <b>${idle.length}</b>${idle.length ? " (" + idle.map(r => esc(r.name)).join(", ") + ")" : ""}</p>
    <div class="tbl"><table><thead><tr><th>O'quvchi</th><th class="n">Test</th><th class="n">O'rt.</th><th class="n">Ball</th><th class="n">O'tgan</th></tr></thead><tbody>${w.rows.map(r => `<tr><td>${stuLink(r.id)}${inactTag(r.id)}</td><td class="n">${r.n}</td><td class="n">${r.avg === null ? "—" : r.avg + "%"}</td><td class="n"><b>${r.pts}</b></td><td class="n">${r.passed}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function resultsTable(g){
  const ids = Object.keys(g.members || {}), t = topicById(S.tTopic);
  return { title: `${g.name} — ${t.n}. ${t.title}`, rows: [["O'quvchi", ...Object.keys(KINDS).map(k => KINDS[k].label), "O'tgan mavzular", "Oxirgi faollik"], ...ids.map(id => { const at = attemptsOf(id), l = latest(at);
    return [nameOf(id), ...Object.keys(KINDS).map(k => { const x = at.filter(a => a.test === keyOf(t.id, k)); return x.length ? Math.round(bestOf(x) / KINDS[k].count * 100) + "% (" + x.length + "x)" : "—"; }), TOPICS.filter(tt => topicPassed(tt.id, passOf(g), at)).length, l ? fmtDate(l.at) : "—"]; })] };
}
function downloadBlob(name, blob){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
function downloadCsv(name, rows){ const csv = "﻿" + rows.map(r => r.map(c => { const s = String(c == null ? "" : c); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(";")).join("\r\n"); downloadBlob(name, new Blob([csv], { type: "text/csv;charset=utf-8" })); }
function printRows(title, rows){
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(f);
  const d = f.contentWindow.document;
  d.open(); d.write(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:13px/1.45 system-ui,sans-serif;margin:18px}h1{font-size:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eee}</style><h1>${esc(title)}</h1><div>${esc(new Date().toLocaleDateString("uz"))}</div><br><table>${rows.map((r, i) => `<tr>${r.map(c => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join("")}</tr>`).join("")}</table>`); d.close();
  setTimeout(() => { try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){} setTimeout(() => f.remove(), 3000); }, 300);
}
function backupJson(){
  const o = { eksport: new Date().toISOString(), people: S.people, groups: S.groups, results: S.results, board: S.board, ai: S.aiCfg };
  downloadBlob("milliy-sertifikat-zaxira-" + todayStr() + ".json", new Blob([JSON.stringify(o)], { type: "application/json" })); toast("Zaxira nusxa yuklab olindi");
}
const backupCardHtml = () => isAdmin() ? `<div class="card grid"><h2>💾 Zaxira nusxa</h2><p class="muted" style="margin:0">Barcha guruhlar, o'quvchilar, natijalar va reytingni bitta fayl qilib yuklab oladi. Vaqti-vaqti bilan saqlab qo'ying.</p><div class="row"><button class="btn" data-exp="backup">⬇ Zaxira nusxani yuklab olish</button></div></div>` : "";
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-exp]"); if(!b) return;
  const k = b.dataset.exp, g = isTeacher() ? currentGroup() : null;
  if(k === "backup" && isAdmin()) return backupJson();
  if(!g) return;
  if(k === "week-csv") downloadCsv(`haftalik-${g.name}.csv`, weekData(g).table);
  else if(k === "week-pdf") printRows(`Haftalik hisobot — ${g.name}`, weekData(g).table);
  else if(k === "res-csv"){ const r = resultsTable(g); downloadCsv(`natijalar-${g.name}.csv`, r.rows); }
  else if(k === "res-pdf"){ const r = resultsTable(g); printRows(r.title, r.rows); }
});

/* ===== Ochiq ro'yxatdan o'tgan o'quvchilar (Free, guruhsiz, statistikaga kirmaydi) ===== */
function openStudentsCard(){
  const c = openCfg(), ids = openStudentIds().sort((a, b) => String((S.people[b] || {}).createdAt).localeCompare(String((S.people[a] || {}).createdAt)));
  const tierLbl = id => ({ free: "🆓 Free", pro: "⭐ Pro", max: "💎 Max" })[tierOf(id)] || "";
  const today = isoDay(new Date()), wk = ids.filter(id => Date.now() - Date.parse((S.people[id] || {}).createdAt || 0) < 7 * 864e5).length;
  return `<div class="card grid"><h2>🌐 Ochiq o'quvchilar <span class="pill">${ids.length}</span>${wk ? ` <span class="pill">+${wk} shu hafta</span>` : ""}</h2>
    <p class="muted" style="margin:0;font-size:.88rem">Saytda o'zi ro'yxatdan o'tganlar. Kurs/maktab o'quvchilariga aralashmaydi va umumiy statistikaga kirmaydi. Free'da har kitobning birinchi ${plansCfg().free.n} ta mavzusi ochiq, Pro/Max'da hammasi.</p>
    <label class="row"><input type="checkbox" id="opOn" ${c.on ? "checked" : ""}> Saytda «Ro'yxatdan o'tish» ochiq</label>
    <div class="row"><label class="muted" for="opG">Ular ko'radigan darslar (ochiq guruh):</label><select class="inp" id="opG"><option value="">— tanlanmagan —</option>${mainGroups().map(g => `<option value="${g.id}" ${g.id === c.gid ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select><button class="btn sm" id="opSave">Saqlash</button></div>
    ${c.gid ? "" : `<div><div class="muted" style="font-size:.88rem;margin-bottom:6px">Mehmonlarga ochiq kitoblar (Free'da har birining birinchi ${plansCfg().free.n} ta mavzusi):</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${SECTIONS.map(x => { const on = (Array.isArray(c.books) && c.books.length ? c.books : [SECTIONS[0].id]).includes(x.id); return `<label class="chip ${on ? "on" : ""}"><input type="checkbox" data-opbook="${x.id}" ${on ? "checked" : ""} style="margin-right:4px">${x.ico} ${esc(x.short || x.title)}</label>`; }).join("")}</div></div>`}
    ${ids.length ? `<div class="tbl"><table><thead><tr><th>Ism</th><th>Telefon</th><th>Tarif</th><th>Faollik</th><th></th></tr></thead><tbody>${ids.map(id => { const p = S.people[id] || {}, cr = S.creds[id] || {};
      return `<tr><td>${onDot(id)}${esc(p.name || "")}</td><td><a href="tel:+${esc(cr.phone || "")}">${esc(cr.phone ? "+" + cr.phone : p.phone || "")}</a></td><td>${tierLbl(id)}${p.planUntil && p.planUntil >= today ? `<div class="muted" style="font-size:.75rem">${esc(p.planUntil)} gacha</div>` : ""}</td><td class="muted" style="font-size:.82rem">${seenTxt(id)}</td>
        <td><div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn ghost sm" data-optier="${id}">Tarif</button><button class="btn ghost sm" data-opdel="${id}" title="O'chirish">🗑</button></div></td></tr>`; }).join("")}</tbody></table></div>` : `<p class="muted" style="margin:0">Hali hech kim ro'yxatdan o'tmagan.</p>`}</div>`;
}
function bindOpenCard(){
  const sv = $("#opSave"); if(!sv) return;
  const books = () => { const l = [...main.querySelectorAll("[data-opbook]")].filter(x => x.checked).map(x => x.dataset.opbook); return l.length ? l : (openCfg().books || [SECTIONS[0].id]); };
  sv.onclick = () => write(() => S.db.doc("config/open").set({ on: $("#opOn").checked, gid: $("#opG").value, books: books() }), "Saqlandi");
  main.querySelectorAll("[data-opbook]").forEach(x => x.onchange = () => sv.click());
  $("#opOn").onchange = () => sv.click();
  main.querySelectorAll("[data-optier]").forEach(b => b.onclick = () => planModal(b.dataset.optier));
  main.querySelectorAll("[data-opdel]").forEach(b => b.onclick = () => openConfirm(`${nameOf(b.dataset.opdel)} hisobini o'chirasizmi? (Kirish ma'lumoti ham o'chadi)`, async () => {
    const id = b.dataset.opdel; await write(async () => { await S.db.doc("users/" + id).delete(); try{ await S.db.doc("creds/" + id).delete(); }catch(e){} }, "O'chirildi"); }));
}
// Tarif berish oynasi (Pro yoki Max, muddati bilan)
function planModal(id){
  const p = S.people[id] || {}, d = new Date(Date.now() + 30 * 864e5);
  openModal(`<h2>Tarif: ${esc(nameOf(id))}</h2><p class="muted" style="margin:0">Hozir: ${({ free: "🆓 Free", pro: "⭐ Pro", max: "💎 Max" })[tierOf(id)]}</p>
    <div class="row"><select class="inp" id="pmT"><option value="pro">⭐ Pro</option><option value="max" ${p.plan === "max" ? "selected" : ""}>💎 Max</option></select>
    <input class="inp" id="pmD" type="date" value="${esc(p.planUntil && p.planUntil >= isoDay(new Date()) ? p.planUntil : isoDay(d))}"></div>
    <div class="row"><button class="btn" id="pmGo">Berish</button>${p.plan ? `<button class="btn ghost" id="pmOff">Olib tashlash</button>` : ""}<button class="btn ghost" id="pmX">Yopish</button></div>`);
  $("#pmX").onclick = closeModal;
  $("#pmGo").onclick = async () => { const d2 = $("#pmD").value; if(!d2) return toast("Muddatni tanlang"); await write(() => S.db.doc("users/" + id).update({ plan: $("#pmT").value, planUntil: d2 }), "Tarif berildi"); closeModal(); };
  const off = $("#pmOff"); if(off) off.onclick = async () => { await write(() => S.db.doc("users/" + id).update({ plan: "", planUntil: "" }), "Olib tashlandi"); closeModal(); };
}

// Ota-onaga haftalik hisobot matni (AI'siz, aniq raqamlar bilan)
function parentReport(id){
  const dm = t => { const d = new Date(t); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0"); };
  const at = attemptsOf(id), now = Date.now(), wk = at.filter(a => now - Date.parse(a.at || 0) < 7 * 864e5), prev = at.filter(a => { const d = now - Date.parse(a.at || 0); return d >= 7 * 864e5 && d < 14 * 864e5; });
  const pct = l => { const t = l.reduce((s, a) => s + (a.total || 0), 0); return t ? Math.round(l.reduce((s, a) => s + (a.score || 0), 0) / t * 100) : null; };
  const gs = S.groups.filter(g => (g.members || {})[id]), P = gs.length ? Math.min(...gs.map(passOf)) : 80;
  const days = new Set(wk.map(a => String(a.at).slice(0, 10))).size, p1 = pct(wk), p0 = pct(prev);
  const topics = [...new Set(wk.map(a => TESTS[a.test] && TESTS[a.test].topic).filter(Boolean))];
  const passed = topics.filter(t => topicPassed(t.id, P, at)).map(t => t.n + ". " + t.title);
  const weak = statsOf(at).list.filter(x => x.p < P).slice(0, 3).map(x => x.title + " (" + x.p + "%)");
  const mk = Object.values(S.mockRes || {}).filter(r => r.uid === id && now - Date.parse(r.at || 0) < 7 * 864e5);
  const ar = (S.arOne || {})[id] || (S.arAll || []).find(x => x.id === id), seen = (S.people[id] || {}).seen;
  const L = [`Assalomu alaykum! ${nameOf(id)}ning haftalik natijalari (${dm(now - 6 * 864e5)} – ${dm(now)}):`, ""];
  L.push(`📅 Faol kunlar: ${days}/7`);
  L.push(`📝 Yechilgan testlar: ${wk.length} ta` + (p1 != null ? `, o'rtacha natija ${p1}%` : "") + (p1 != null && p0 != null ? ` (o'tgan haftada ${p0}%, ${p1 >= p0 ? "▲ +" : "▼ "}${p1 - p0}%)` : ""));
  if(passed.length) L.push(`✅ O'zlashtirilgan mavzular: ${passed.join("; ")}`);
  if(mk.length) L.push(`🎯 Mock test: ${mk.length} ta topshirildi`);
  const aw = ar && ar.wk && typeof AR !== "undefined" ? ar.wk[AR.week()] : null; if(aw && aw[1]) L.push(`⚔️ Arena: ${aw[1]} ta savol, ${Math.round(aw[0] / aw[1] * 100)}% to'g'ri, +${aw[2]} XP`);
  if(weak.length) L.push(`📌 E'tibor berish kerak: ${weak.join("; ")}`);
  L.push(`🔥 Ketma-ket kunlar: ${streakOf(at)}`);
  if(!wk.length) L.push(`⚠️ Bu hafta platformada test yechilmagan${seen ? " (oxirgi kirish: " + fmtDate(seen) + ")" : ""}. Iltimos, farzandingiz bilan gaplashing.`);
  L.push("", `Savollar bo'lsa: ${CONTACT.phone}, Telegram @${CONTACT.tg}`);
  return L.join("\n");
}
