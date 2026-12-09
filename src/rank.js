/* ============== REYTING (ball faqat testning 1-urinishida beriladi) ============== */
const boardEv = id => { const e = S.board[id] && S.board[id].ev; return Array.isArray(e) ? e : []; };
const rName = id => (S.board[id] && S.board[id].name) || nameOf(id);
function periodStart(p){ const d = new Date(); d.setHours(0, 0, 0, 0); if(p === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); if(p === "month") d.setDate(1); if(p === "all") return 0; return d.getTime(); }
// Har bir test uchun faqat eng birinchi yozuv hisoblanadi
function firstOnly(ev){ const m = {}; ev.slice().sort((a, b) => (a.at || 0) - (b.at || 0)).forEach(e => { if(e && e.k && !m[e.k]) m[e.k] = e; }); return Object.values(m); }
function evFromAttempts(attempts){ return firstOnly((attempts || []).filter(a => TESTS[a.test]).map(a => ({ k: a.test, p: a.score, t: a.total, at: Date.parse(a.at) || 0, c: TESTS[a.test].topic.sec.id }))); }
const totalPts = id => firstOnly(boardEv(id)).reduce((s, e) => s + (e.p || 0), 0);
// Darajalar: (29 + 26) mavzu × 50 = 2750 ball (mock testlar keyin qo'shiladi)
const LEVELS = [[0,"🚶","Boshlovchi"],[150,"🚲","Izlanuvchi"],[400,"🚗","Bilimdon"],[750,"🚄","Zehnli"],[1200,"✈️","Olim"],[1800,"🚀","Ekspert"],[2400,"🛸","Afsona"]];
function levelOf(pts){ let i = 0; LEVELS.forEach((l, k) => { if(pts >= l[0]) i = k; }); const cur = LEVELS[i], nxt = LEVELS[i + 1] || null; return { i, emoji: cur[1], name: cur[2], from: cur[0], next: nxt ? nxt[0] : null, nextName: nxt ? nxt[2] : "" }; }
const dayKey = ms => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
function streakOf(attempts){
  const days = new Set((attempts || []).map(a => Date.parse(a.at)).filter(x => x > 0).map(dayKey));
  let d = new Date(); d.setHours(12, 0, 0, 0);
  if(!days.has(dayKey(d.getTime()))) d = new Date(d.getTime() - DAYMS);
  let n = 0; while(days.has(dayKey(d.getTime()))){ n++; d = new Date(d.getTime() - DAYMS); }
  return n;
}
const BOY_IMG = "data:image/png;base64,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";
// Daraja belgisi: 1-daraja — piksel bola rasmi, qolganlari emoji
const lvlIco = (i, h) => i === 0 ? `<img src="${BOY_IMG}" class="pix" alt="🚶" style="height:${h || 22}px">` : LEVELS[i][1];
function levelCardHtml(tp, extra){
  const lv = levelOf(tp), prog = lv.next ? Math.round((tp - lv.from) * 100 / (lv.next - lv.from)) : 100;
  const st = extra && extra.streak;
  return `<div class="card lvlcard"><div class="lvlhead"><span class="lvlico">${lv.i === 0 ? lvlIco(0, 64) : `<span style="font-size:46px;line-height:1">${lv.emoji}</span>`}</span>
      <div style="flex:1;min-width:0"><div class="row between" style="align-items:flex-start"><div><div class="muted" style="font-size:.8rem">Sizning darajangiz</div><div class="lvlname">${esc(lv.name)}</div></div>${st ? `<span class="pill gold">🔥 ${st} kun ketma-ket</span>` : ""}</div>
      <div class="muted">⭐ ${tp} ball${lv.next ? ` · keyingi daraja: ${lvlIco(lv.i + 1, 18)} ${esc(lv.nextName)} (${lv.next} ball)` : " · eng yuqori daraja! 🎉"}</div></div></div>
    ${extra ? `<div class="lvlstats"><div><b>${tp}</b><span>umumiy ball</span></div><div><b>${extra.week}</b><span>shu hafta</span></div><div><b>${extra.badges}</b><span>nishon</span></div></div>` : ""}
    <div class="lvlprog"><i style="width:${prog}%"></i></div>
    ${lv.next ? `<div class="muted" style="font-size:.9rem;margin-top:-4px">Keyingi darajagacha yana <b>${lv.next - tp}</b> ball</div>` : ""}
    <details class="lvlall"><summary>Barcha darajalar</summary><div class="grid" style="gap:6px;margin-top:8px">${LEVELS.map((l, i) => `<div class="${i === lv.i ? "cur" : i < lv.i ? "done" : "muted"}">${lvlIco(i, 18)} ${i === lv.i ? `<b>${esc(l[2])} — ${l[0]} balldan</b>` : `${esc(l[2])} — ${l[0]} balldan`}${i < lv.i ? " ✓" : ""}</div>`).join("")}</div></details></div>`;
}
const lvlTag = id => { const l = levelOf(totalPts(id)); return `<span title="${esc(l.name)}">${lvlIco(l.i, 18)}</span>`; };
// Davr oralig'i: day/week/month/all, "pw" — o'tgan hafta, "pm" — o'tgan oy, "M:YYYY-MM" — aniq oy (v26)
function periodRange(p){
  if(p === "pw"){ const to = periodStart("week"); return [to - 7 * DAYMS, to]; }
  if(p === "pm"){ const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); const to = d.getTime(); d.setMonth(d.getMonth() - 1); return [d.getTime(), to]; }
  if(typeof p === "string" && p.startsWith("M:")) return monthRange(p.slice(2));
  return [periodStart(p), Infinity];
}
function monthRange(m){ const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1; return [new Date(y, mo, 1).getTime(), new Date(y, mo + 1, 1).getTime()]; }
const monKey = ms => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const MON_UZ = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const monName = m => MON_UZ[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
// Ma'lumot bor oylar (eng yangisi birinchi), joriy oy kiritilmaydi
function pastMonths(evLists){ const cur = monKey(Date.now()), set = new Set(); evLists.forEach(l => (l || []).forEach(e => { if(e && e.at) set.add(monKey(e.at)); })); set.delete(cur); return [...set].sort().reverse(); }
const periodLabel = p => ({ day: "bugun", week: "shu hafta", month: "shu oy", all: "barcha vaqt", pw: "o'tgan hafta", pm: "o'tgan oy" })[p] || (String(p).startsWith("M:") ? monName(p.slice(2)) : p);
function sumEv(ev, p){ const [from, to] = periodRange(p); const f = firstOnly(ev).filter(e => e.at >= from && e.at < to); return { pts: f.reduce((s, e) => s + (e.p || 0), 0), n: f.length }; }
function rankRows(ids, p){
  const rows = ids.map(id => ({ id, ...sumEv(boardEv(id), p) })).sort((a, b) => b.pts - a.pts || b.n - a.n || rName(a.id).localeCompare(rName(b.id)));
  let r = 0; rows.forEach((x, i) => { if(i === 0 || x.pts !== rows[i - 1].pts) r = i + 1; x.rank = r; }); return rows;
}
const medal = r => r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : r;
function rankHtml(g, stu){
  const ids = Object.keys(g.members || {}).filter(id => S.people[id] || S.board[id]), rows = rankRows(ids, S.rankP); if(!stu) S.rkCur = g;
  const gnames = id => (g.groups || []).filter(x => (x.members || {})[id]).map(x => x.name).join(", ") || "—";
  let show = rows.filter(x => x.pts > 0);
  if(stu){ const top = show.slice(0, 10), me = rows.find(x => x.id === S.uid); show = top; if(me && !top.some(x => x.id === me.id)) show = [...top, me]; }
  else show = rows;
  const label = periodLabel(S.rankP), months = pastMonths(ids.map(boardEv));
  const chk = id => { if(stu) return ""; const r = S.results[id]; if(!r) return '<td class="n muted">—</td>'; const t = sumEv(evFromAttempts(r.attempts), S.rankP), b = rows.find(x => x.id === id);
    return b.pts > t.pts ? `<td class="n" title="Reyting natijalardagidan ko'p: ${t.pts}">⚠</td>` : '<td class="n muted">✓</td>'; };
  const top3 = rows.filter(x => x.pts > 0).slice(0, 3);
  const podium = top3.length ? `<div class="podium">${[1, 0, 2].map(i => top3[i] ? `<div class="pod ${i === 0 ? "p1" : ""}"><div class="m">${["🥇","🥈","🥉"][i]}</div><b>${esc(rName(top3[i].id))}</b><div class="muted">${top3[i].pts} ball</div></div>` : "<div></div>").join("")}</div>` : "";
  const tr = show.map(x => `<tr class="${x.id === S.uid ? "me" : ""}"><td class="n">${x.pts > 0 || !stu ? medal(x.rank) : "—"}</td><td>${stu ? esc(rName(x.id)) : onDot(x.id) + " " + stuLink(x.id, rName(x.id))} ${lvlTag(x.id)}${x.id === S.uid ? ' <span class="pill">siz</span>' : ""}</td>${g.multi ? `<td class="muted">${esc(gnames(x.id))}</td>` : ""}<td class="n">${x.n}</td><td class="n"><b>${x.pts}</b></td>${stu ? "" : chk(x.id)}</tr>`).join("");
  return `<div class="card grid"><div class="row between"><h2>🏆 Reyting · ${esc(g.name)}</h2>
    <div class="row" style="gap:6px">${[["day","Kunlik"],["week","Haftalik"],["month","Oylik"],["all","Umumiy"]].map(([k, l]) => `<button class="btn sm ${S.rankP === k ? "" : "ghost"}" data-rp="${k}">${l}</button>`).join("")}
      ${months.length ? `<select class="inp sm rpmon" id="rpMon" aria-label="Oy tanlash"><option value="">🗓 Oylar…</option>${months.map(m => `<option value="M:${m}" ${S.rankP === "M:" + m ? "selected" : ""}>${esc(monName(m))}</option>`).join("")}</select>` : ""}</div></div>
    <p class="muted" style="margin:0">Ball har bir testning <b>1-urinishida</b> to'g'ri javoblar soniga teng. Qayta ishlaganda ball berilmaydi. Davr: <b>${esc(label)}</b>.</p>
    ${podium}
    ${show.length && (rows.some(x => x.pts > 0) || !stu) ? `<div class="tbl"><table><thead><tr><th class="n">O'rin</th><th>Ism</th>${g.multi ? "<th>Guruh</th>" : ""}<th class="n">Testlar</th><th class="n">Ball</th>${stu ? "" : '<th class="n">Tekshiruv</th>'}</tr></thead><tbody>${tr}</tbody></table></div>` : `<p class="muted" style="margin:0">${label[0].toUpperCase() + label.slice(1)} hali ball yig'ilmagan. Birinchi bo'lib test ishlang!</p>`}
    ${stu ? "" : `<div class="row"><button class="btn ghost sm" id="recalc">Natijalar bo'yicha qayta hisoblash</button><span class="muted" style="font-size:.85rem">⚠ — reyting natijalardagidan ko'p. Qayta hisoblash ballni natijalar asosida to'g'rilaydi.</span></div>`}</div>`;
}
async function recalcBoard(g, btn){
  if(!btn.dataset.sure){ btn.dataset.sure = "1"; btn.textContent = "Tasdiqlang: ballni qayta hisoblash"; return; }
  btn.disabled = true; btn.textContent = "Hisoblanmoqda…"; let bad = 0;
  for(const id of Object.keys(g.members || {})){
    const r = S.results[id]; const ev = evFromAttempts(r ? r.attempts : []);
    try{ await S.db.doc("board/" + id).set({ name: rName(id), ev, um: Date.now() }); }catch(e){ bad++; }
  }
  toast(bad ? "Ba'zilarini yozib bo'lmadi: " + bad : "Reyting qayta hisoblandi"); render();
}
function bindRank(){
  main.querySelectorAll("[data-rp]").forEach(b => b.onclick = () => { S.rankP = b.dataset.rp; render(); });
  const rm = $("#rpMon"); if(rm) rm.onchange = () => { if(rm.value){ S.rankP = rm.value; render(); } };
  const p = $("#rgPick"); if(p) p.onchange = e => { S.rGroup = e.target.value; render(); };
  const rc = $("#recalc"); if(rc) rc.onclick = () => recalcBoard(S.rkCur, rc);
  main.querySelectorAll("[data-rg]").forEach(b => b.onclick = () => { const v = b.dataset.rg; let sel = S.rkSel.slice();
    if(v === "__all" || v === "__plat") sel = [v]; else { sel = sel.filter(x => x !== "__all" && x !== "__plat"); sel = sel.includes(v) ? sel.filter(x => x !== v) : [...sel, v]; if(!sel.length) sel = ["__all"]; }
    S.rkSel = sel; render(); });
  bindGoals(); bindCerts();
}
function renderRank(){
  const gs = myGroups();
  const tp = totalPts(S.uid), lv = levelOf(tp), st = streakOf(S.me.attempts || []);
  const prog = lv.next ? Math.round((tp - lv.from) * 100 / (lv.next - lv.from)) : 100;
  const head = levelCardHtml(tp, { streak: st, week: sumEv(boardEv(S.uid), "week").pts, badges: `${gotBadges(S.me.attempts, S.me.fixed, S.uid).length}/${BADGES.length}` });
  if(!gs.length){ main.innerHTML = head + `<div class="card"><h2>🏆 Reyting</h2><p class="muted">Siz hali guruhga biriktirilmagansiz. O'qituvchingizga murojaat qiling.</p></div>` + badgesCardHtml(S.me.attempts, S.me.fixed, S.uid); return; }
  if(!gs.some(g => g.id === S.rGroup)) S.rGroup = gs[0].id;
  const g = gs.find(x => x.id === S.rGroup);
  main.innerHTML = head + (gs.length > 1 ? `<div class="card row"><label for="rgPick" class="muted">Guruh:</label><select class="inp" id="rgPick">${gs.map(x => `<option value="${x.id}" ${x.id === g.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>` : "")
    + certStudentHtml(g) + goalsHtml(g, false) + rankHtml(g, true) + badgesCardHtml(S.me.attempts, S.me.fixed, S.uid);
  bindRank();
}
let boardUnsubs = {};
function unwatchBoard(){ Object.values(boardUnsubs).forEach(u => { try{ typeof u === "function" && u(); }catch(e){} }); boardUnsubs = {}; S.board = {}; }
// O'quvchi faqat o'z guruhlari a'zolarining ballini tinglaydi; xodimlar hammasini
function watchBoard(){
  if(!S.db || !S.uid) return;
  if(isTeacher()){
    if(!boardUnsubs.__all) boardUnsubs.__all = S.db.collection("board").onSnapshot(q => { const m = {}; q.docs.forEach(d => m[d.id] = d.data()); S.board = m; softRender(); }, () => {});
    return;
  }
  const want = new Set(myGroups().flatMap(g => Object.keys(g.members || {}))); want.add(S.uid);
  Object.keys(boardUnsubs).forEach(id => { if(!want.has(id)){ try{ typeof boardUnsubs[id] === "function" && boardUnsubs[id](); }catch(e){} delete boardUnsubs[id]; delete S.board[id]; } });
  want.forEach(id => { if(!boardUnsubs[id]) boardUnsubs[id] = S.db.doc("board/" + id).onSnapshot(s => { if(s.exists) S.board[id] = s.data(); else delete S.board[id]; softRender(); }, () => {}); });
}
function rankStaffHtml(){
  const gs = teacherGroups(), adm = seesAll();
  const sel = S.rkSel.filter(x => x === "__all" || x === "__plat" || gs.some(g => g.id === x)); S.rkSel = sel.length ? sel : ["__all"];
  const chip = (v, l) => `<button class="btn sm ${S.rkSel.includes(v) ? "" : "ghost"}" data-rg="${esc(v)}">${esc(l)}</button>`;
  const chips = `<div class="card"><div class="muted" style="margin-bottom:6px">Guruhlarni tanlang (bir nechtasini belgilasangiz, umumiy reyting chiqadi):</div><div class="row" style="gap:6px">${adm ? chip("__plat", "🌍 Butun platforma") : ""}${chip("__all", adm ? "Barcha guruhlar" : "Mening guruhlarim")}${gs.map(g => chip(g.id, g.name)).join("")}</div></div>`;
  let use, name;
  if(S.rkSel[0] === "__plat"){ use = gs; name = "Butun platforma"; }
  else if(S.rkSel[0] === "__all"){ use = gs; name = adm ? "Barcha guruhlar" : "Mening guruhlarim"; }
  else { use = gs.filter(g => S.rkSel.includes(g.id)); name = use.length === 1 ? use[0].name : use.map(g => g.name).join(" + "); }
  const members = {}; use.forEach(g => Object.keys(g.members || {}).forEach(id => members[id] = true));
  if(S.rkSel[0] === "__plat") Object.keys(S.board).forEach(id => { if(!S.people[id] || S.people[id].role === "student") members[id] = true; });
  const g = { name, members, groups: use, multi: use.length > 1 || S.rkSel[0] === "__plat" };
  return chips + weeklyTopHtml(Object.keys(members)) + certStaffHtml(use) + rankHtml(g, false);
}
function weeklyTopHtml(ids){
  const rows = rankRows(ids, "week").filter(x => x.pts > 0).slice(0, 3); if(!rows.length) return "";
  return `<div class="card"><h2 style="margin:0 0 8px">⭐ Haftaning eng yaxshilari</h2>${rows.map((x, i) => `<div class="row between" style="flex-wrap:nowrap;padding:4px 0"><span>${["🥇","🥈","🥉"][i]} <b>${esc(rName(x.id))}</b> ${lvlTag(x.id)}</span><b>${x.pts} ball</b></div>`).join("")}</div>`;
}

/* ============== NISHONLAR ============== */
const dIdx = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / DAYMS);
function longestStreak(at){
  const d = [...new Set(at.map(a => dIdx(atMs(a))))].sort((a, b) => a - b); let best = 0, run = 0;
  d.forEach((x, i) => { run = i && x === d[i - 1] + 1 ? run + 1 : 1; if(run > best) best = run; }); return best;
}
function badgeCtx(at, fixed, id){
  at = at || []; const gs = S.groups.filter(g => (g.members || {})[id]), seq = at.slice().sort((a, b) => atMs(a) - atMs(b));
  let hw = 0, ontime = 0;
  gs.forEach(g => (g.assignments || []).forEach(a => { const done = at.filter(x => x.test === a.test && String(x.at) >= String(a.at)).sort((p, q) => atMs(p) - atMs(q));
    if(done.length){ hw++; if(a.due){ const dd = new Date(done[0].at), ds = dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0"); if(ds <= a.due) ontime++; } } }));
  const firstBy = {}; seq.forEach(a => { if(!firstBy[a.test]) firstBy[a.test] = a; });
  const perfect = Object.values(firstBy).filter(a => a.total >= 10 && a.score === a.total).length;
  let aim = false; for(let i = 2; i < seq.length && !aim; i++) aim = [0, 1, 2].every(k => seq[i - k].total && seq[i - k].score / seq[i - k].total >= .9);
  let grow = false; if(seq.length >= 10){ const p = x => x.total ? x.score / x.total * 100 : 0, avg = l => l.reduce((s, x) => s + p(x), 0) / l.length; grow = avg(seq.slice(-5)) - avg(seq.slice(-10, -5)) >= 10; }
  const passed = TOPICS.filter(t => topicPassed(t.id, 80, at)).length;
  const book = SECTIONS.map(sec => sec.topics.every(t => topicPassed(t.id, 80, at)));
  return { streak: longestStreak(at), hw, ontime, perfect, aim, grow, fixed: Object.keys(fixed || {}).length, tests: new Set(at.map(a => a.test)).size, passed, book };
}
const BADGES = [
  { id: "s3", ico: "🕯️", name: "Uchqun", desc: "3 kun ketma-ket test ishladingiz", ok: c => c.streak >= 3 },
  { id: "s7", ico: "🔥", name: "Alanga", desc: "7 kun ketma-ket test ishladingiz", ok: c => c.streak >= 7 },
  { id: "s30", ico: "🌋", name: "Vulqon", desc: "30 kun ketma-ket test ishladingiz", ok: c => c.streak >= 30 },
  { id: "hw5", ico: "📅", name: "Vazifa ustasi", desc: "5 ta vazifani bajardingiz", ok: c => c.hw >= 5 },
  { id: "ontime", ico: "⏰", name: "Muddatda", desc: "Vazifani muddatida topshirdingiz", ok: c => c.ontime >= 1 },
  { id: "perfect", ico: "💯", name: "Mukammal", desc: "Testni 1-urinishda 100% yechdingiz", ok: c => c.perfect >= 1 },
  { id: "aim", ico: "🎯", name: "Aniq o'q", desc: "Ketma-ket 3 testda 90%+", ok: c => c.aim },
  { id: "grow", ico: "📈", name: "O'sish", desc: "So'nggi 5 natijangiz oldingisidan 10% yaxshi", ok: c => c.grow },
  { id: "fix", ico: "🔧", name: "Xatoni tuzatdim", desc: "10 ta xatoni to'g'rilab yechdingiz", ok: c => c.fixed >= 10 },
  { id: "ten", ico: "🧩", name: "Faol o'quvchi", desc: "10 xil testni ishladingiz", ok: c => c.tests >= 10 },
  { id: "t5", ico: "🏅", name: "Besh mavzu", desc: "5 ta mavzuni 80%+ bilan o'zlashtirdingiz", ok: c => c.passed >= 5 },
  { id: "t29", ico: "👑", name: "Universal qo'llanma tugadi", desc: "Universal qo'llanmaning 48 mavzusini 80%+ bilan o'zlashtirdingiz", ok: c => c.book[0] },
  { id: "b2", ico: "🏆", name: "5-sinf 1-qism tugadi", desc: "5-sinf ona tili 1-qismning 20 mavzusini 80%+ bilan o'zlashtirdingiz", ok: c => c.book[1] },
  { id: "b3", ico: "🎓", name: "5-sinf 2-qism tugadi", desc: "5-sinf ona tili 2-qismning 25 mavzusini 80%+ bilan o'zlashtirdingiz", ok: c => c.book[2] },
  { id: "b4", ico: "📚", name: "Kitobxon", desc: "36 ta badiiy asarning barchasini 80%+ bilan o'zlashtirdingiz", ok: c => c.book[3] },
  { id: "b5", ico: "🖋", name: "Adabiyotshunos", desc: "Adabiyot nazariyasining 15 mavzusini 80%+ bilan o'zlashtirdingiz", ok: c => c.book[4] }
];
function gotBadges(at, fixed, id){ const c = badgeCtx(at || [], fixed || {}, id); return BADGES.filter(b => b.ok(c)); }
function badgesCardHtml(at, fixed, id, staff){
  const got = new Set(gotBadges(at, fixed, id).map(b => b.id));
  return `<div class="card"><h2 style="margin:0 0 10px">🏅 ${staff ? "Nishonlar" : "Mening nishonlarim"} <span class="muted" style="font-size:.9rem;font-weight:500">${got.size} / ${BADGES.length}</span></h2>
    <div class="badges">${BADGES.map(b => `<div class="bdg ${got.has(b.id) ? "" : "off"}" title="${esc(b.desc)}"><div class="i">${b.ico}</div><div style="font-weight:700;font-size:.9rem">${esc(b.name)}</div><div class="muted" style="font-size:.74rem">${esc(b.desc)}</div></div>`).join("")}</div></div>`;
}

/* ============== GURUH MAQSADLARI ============== */
const GOALS = { goalT: { emoji: "🎯", label: "O'qituvchining maqsadi" }, goalA: { emoji: "👑", label: "Rahbarning maqsadi" } };
const goalPts = (g, from) => Object.keys(g.members || {}).reduce((s, id) => s + firstOnly(boardEv(id)).filter(e => e.at >= (from || 0)).reduce((a, e) => a + (e.p || 0), 0), 0);
const canEditGoal = k => k === "goalA" ? seesAll() : isTeacher();
function goalsHtml(g, staff){
  const parts = ["goalT", "goalA"].map(k => { const go = g[k], meta = GOALS[k], edit = staff && canEditGoal(k);
    const has = go && go.pts > 0, cur = has ? goalPts(g, go.from) : 0, p = has ? Math.min(100, Math.round(cur / go.pts * 100)) : 0, done = has && cur >= go.pts;
    if(!has && !edit) return "";
    const bar = has ? `<div class="row" style="gap:8px;flex-wrap:nowrap;margin-top:6px"><div class="bar" style="flex:1;height:14px"><i style="width:${p}%"></i></div><b>${p}%</b></div>
        <div class="muted" style="margin-top:2px">${cur} / ${go.pts} ball${done ? "" : ` · yana ${go.pts - cur} ball qoldi`}</div>${done ? `<div class="fb ok" style="margin-top:4px">🎉 Maqsadga erishildi! ${esc(go.title || "")}</div>` : ""}` : `<div class="muted">Hali maqsad qo'yilmagan.</div>`;
    const form = edit ? `<form class="inline" data-goalform="${k}" data-gid="${esc(g.id)}" style="margin-top:8px">
        <label>Ball chegarasi<input class="inp" name="pts" type="number" min="10" max="1000000" step="10" required value="${has ? go.pts : ""}" style="width:120px"></label>
        <label style="flex:1;min-width:150px">Sovg'a / mukofot<input class="inp" name="title" required maxlength="60" placeholder="Masalan: futbol o'ynaymiz" value="${has ? esc(go.title || "") : ""}"></label>
        <button class="btn sm" type="submit">${has ? "Saqlash" : "Maqsad qo'yish"}</button>
        ${has ? `<button class="btn ghost sm" type="button" data-goalreset="${k}" data-gid="${esc(g.id)}">Noldan boshlash</button><button class="btn danger sm" type="button" data-goaldel="${k}" data-gid="${esc(g.id)}">O'chirish</button>` : ""}</form>` : "";
    return `<div style="padding:10px 0;border-top:1px solid var(--line)"><div><b>${meta.emoji} ${meta.label}</b>${has ? ` — <span>${esc(go.title || "")}</span>` : ""}</div>${bar}${form}</div>`; }).join("");
  if(!parts) return "";
  return `<div class="card"><h2 style="margin:0 0 4px">🎯 Guruh maqsadlari${staff ? "" : " · " + esc(g.name)}</h2>${parts}</div>`;
}
function bindGoals(){
  main.querySelectorAll("form[data-goalform]").forEach(f => f.onsubmit = async e => { e.preventDefault();
    const g = S.groups.find(x => x.id === f.dataset.gid), k = f.dataset.goalform; if(!g || !canEditGoal(k)) return;
    const pts = Math.round(+f.elements.pts.value), title = f.elements.title.value.trim(); if(!(pts >= 10) || !title) return;
    await saveGroup({ ...g, [k]: { pts, title, from: (g[k] && g[k].from) || Date.now() } }, "Maqsad saqlandi"); });
  main.querySelectorAll("[data-goalreset]").forEach(b => b.onclick = async () => { const g = S.groups.find(x => x.id === b.dataset.gid), k = b.dataset.goalreset; if(!g || !g[k]) return;
    await saveGroup({ ...g, [k]: { ...g[k], from: Date.now() } }, "Hisob noldan boshlandi"); });
  main.querySelectorAll("[data-goaldel]").forEach(b => b.onclick = async () => { const g = S.groups.find(x => x.id === b.dataset.gid), k = b.dataset.goaldel; if(!g) return;
    const ng = { ...g }; delete ng[k]; await saveGroup(ng, "Maqsad o'chirildi"); });
}

/* ============== TABRIK (yangi mavzu, daraja, nishon) ============== */
function snapshotProgress(){ return { ok: new Set(accessInfo().ok), lvl: levelOf(totalPts(S.uid)).i, badges: new Set(gotBadges(S.me.attempts, S.me.fixed, S.uid).map(b => b.id)) }; }
function queueCelebrations(before){
  if(S.mode !== "student" || isTeacher()) return;
  const after = snapshotProgress(), out = [];
  TOPICS.filter(t => after.ok.has(t.id) && !before.ok.has(t.id)).forEach(t => out.push({ type: "topic", t }));
  if(after.lvl > before.lvl){ const L = LEVELS[after.lvl]; out.push({ type: "level", L }); }
  BADGES.filter(b => after.badges.has(b.id) && !before.badges.has(b.id)).forEach(b => out.push({ type: "badge", b }));
  S.celebrate.push(...out); if(out.length) setTimeout(nextCelebration, 600);
}
function nextCelebration(){
  if($(".celebrate")) return;
  const c = S.celebrate.shift(); if(!c) return;
  let big, title, text, btn = "";
  if(c.type === "topic"){ big = "🔓"; title = "Tabriklaymiz!"; text = `Yangi mavzu ochildi:<br><b>${c.t.n}. ${esc(c.t.title)}</b>`; btn = `<button class="btn" data-cgo="${c.t.id}">Yangi mavzuni boshlash</button>`; }
  else if(c.type === "level"){ big = c.L[1]; title = "Yangi daraja!"; text = `Siz endi <b>${esc(c.L[2])}</b> darajasidasiz. Shunday davom eting!`; }
  else { big = c.b.ico; title = "Yangi nishon!"; text = `<b>${esc(c.b.name)}</b> — ${esc(c.b.desc)}`; }
  openModal(`<div class="big">${big}</div><h2>${title}</h2><p style="margin:0">${text}</p><div class="row" style="justify-content:center">${btn}<button class="btn ${btn ? "ghost" : ""}" data-cclose="1">${btn ? "Keyinroq" : "Zo'r!"}</button></div>`, r => {
    r.querySelectorAll("[data-cclose]").forEach(b => b.onclick = () => { closeModal(); setTimeout(nextCelebration, 250); });
    r.querySelectorAll("[data-cgo]").forEach(b => b.onclick = () => { closeModal(); S.review = null; openTopic(b.dataset.cgo); setTimeout(nextCelebration, 400); });
  }, "celebrate");
  confetti(); try{ navigator.vibrate && navigator.vibrate([60, 40, 90]); }catch(e){}
}
function confetti(){
  const cv = $("#confetti"); if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  cv.classList.remove("hidden"); const ctx = cv.getContext("2d"); const W = cv.width = innerWidth, H = cv.height = innerHeight;
  const cols = ["#2a44a3","#1d2b5a","#e8b23a","#e5484d","#6e56cf","#3fd093"];
  const ps = Array.from({ length: 160 }, () => ({ x: W / 2 + (Math.random() - .5) * 120, y: H * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0; (function step(){ ctx.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if(++f < 150) requestAnimationFrame(step); else { ctx.clearRect(0, 0, W, H); cv.classList.add("hidden"); } })();
}

/* ============== 🎓 PREMIUM SERTIFIKAT: haftaning / oyning g'olibi (v26) ============== */
// G'oliblar: guruh bo'yicha davrda eng ko'p ball (testlarning 1-urinishi). Teng ball — barchasi g'olib.
function periodWinners(g, p){ const ids = Object.keys(g.members || {}).filter(id => !S.people[id] || S.people[id].role === "student"); const rows = rankRows(ids, p).filter(x => x.pts > 0); return rows.filter(x => x.rank === 1); }
const dmy = t => { const d = new Date(t); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); };
function certPeriodText(p){
  const [from, to] = periodRange(p), f = dmy;
  if(p === "pw" || p === "week") return `${f(from)} – ${f((to === Infinity ? Date.now() : to - 1))}`;
  const m = p.startsWith("M:") ? p.slice(2) : monKey(from); return monName(m);
}
const certKind = p => (p === "pw" || p === "week") ? "w" : "m";
function certInfo(p, id, g){
  const ev = sumEv(boardEv(id), p), gg = g || S.groups.find(x => (x.members || {})[id]) || {};
  const [from] = periodRange(p), no = `MS-${monKey(from).replace("-", "")}${certKind(p).toUpperCase()}-${String(Math.abs([...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 100000).padStart(5, "0")}`;
  return { kind: certKind(p), p, id, name: rName(id), group: gg.name || "", teacher: nameOf(gg.teacherId) || "", pts: ev.pts, n: ev.n, period: certPeriodText(p), no };
}
function drawCert(c){
  const W = 2000, H = 1414, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
  const NAVY = "#1d2b5a", NAVY2 = "#2a44a3", GOLD = "#c9962b", GOLD2 = "#e8b23a", INK = "#22262f";
  const SERIF = "Georgia, 'Times New Roman', serif", SANS = "Manrope, 'Segoe UI', Arial, sans-serif";
  const ctr = (t, y, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillText(t, W / 2, y); };
  const fitF = (t, max, size, w, fam) => { let s = size; x.font = `${w} ${s}px ${fam}`; while(s > 40 && x.measureText(t).width > max){ s -= 4; x.font = `${w} ${s}px ${fam}`; } return x.font; };
  // fon: krem qog'oz + nozik gilyosh naqsh
  const bg = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1300); bg.addColorStop(0, "#fffdf6"); bg.addColorStop(1, "#f3ead2"); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .045; x.strokeStyle = NAVY; x.lineWidth = 1;
  for(let k = 0; k < 28; k++){ x.beginPath(); for(let t = 0; t <= Math.PI * 2 + .01; t += .02){ const r = 300 + 34 * Math.sin(8 * t + k * .22) + k * 6; const px = W / 2 + r * Math.cos(t) * 1.75, py = H / 2 + 40 + r * Math.sin(t) * .92; t ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  x.restore();
  // ramkalar
  x.fillStyle = NAVY; x.fillRect(0, 0, W, 34); x.fillRect(0, H - 34, W, 34); x.fillRect(0, 0, 34, H); x.fillRect(W - 34, 0, 34, H);
  x.strokeStyle = GOLD; x.lineWidth = 6; x.strokeRect(58, 58, W - 116, H - 116);
  x.strokeStyle = NAVY; x.lineWidth = 2; x.strokeRect(78, 78, W - 156, H - 156);
  x.strokeStyle = GOLD2; x.lineWidth = 1.5; x.strokeRect(88, 88, W - 176, H - 176);
  // burchak naqshlari
  const corner = (cx, cy, sx, sy) => { x.save(); x.translate(cx, cy); x.scale(sx, sy); x.strokeStyle = GOLD; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, 120); x.quadraticCurveTo(0, 0, 120, 0); x.stroke(); x.beginPath(); x.moveTo(22, 120); x.quadraticCurveTo(22, 22, 120, 22); x.stroke();
    x.fillStyle = GOLD2; x.beginPath(); x.arc(40, 40, 11, 0, Math.PI * 2); x.fill(); x.fillStyle = NAVY; x.beginPath(); x.arc(40, 40, 5, 0, Math.PI * 2); x.fill(); x.restore(); };
  corner(100, 100, 1, 1); corner(W - 100, 100, -1, 1); corner(100, H - 100, 1, -1); corner(W - 100, H - 100, -1, -1);
  // logotip
  const lx = W / 2, ly = 205; x.save(); x.translate(lx, ly); x.fillStyle = NAVY;
  x.beginPath(); for(let i = 0; i < 16; i++){ const r = i % 2 ? 58 : 70, a = i * Math.PI / 8 - Math.PI / 2; i ? x.lineTo(r * Math.cos(a), r * Math.sin(a)) : x.moveTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill();
  x.strokeStyle = GOLD2; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 46, 0, Math.PI * 2); x.stroke();
  x.font = `800 38px ${SANS}`; x.fillStyle = GOLD2; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("MS", 0, 2); x.restore();
  ctr("MILLIY SERTIFIKAT · ONA TILI PLATFORMASI", 318, `700 30px ${SANS}`, NAVY2);
  // sarlavha
  ctr("SERTIFIKAT", 440, `700 128px ${SERIF}`, NAVY);
  const sub = c.kind === "w" ? "HAFTANING G'OLIBI" : "OYNING G'OLIBI";
  x.font = `800 40px ${SANS}`; const sw = x.measureText(sub).width + 90;
  const rg = x.createLinearGradient(W / 2 - sw / 2, 0, W / 2 + sw / 2, 0); rg.addColorStop(0, "#b07d1c"); rg.addColorStop(.5, GOLD2); rg.addColorStop(1, "#b07d1c");
  x.fillStyle = rg; x.beginPath(); x.moveTo(W / 2 - sw / 2 - 30, 478); x.lineTo(W / 2 + sw / 2 + 30, 478); x.lineTo(W / 2 + sw / 2 + 8, 508); x.lineTo(W / 2 + sw / 2 + 30, 538); x.lineTo(W / 2 - sw / 2 - 30, 538); x.lineTo(W / 2 - sw / 2 - 8, 508); x.closePath(); x.fill();
  ctr(sub, 522, `800 40px ${SANS}`, "#2b1d00");
  ctr("Ushbu sertifikat bilan taqdirlanadi", 632, `italic 400 42px ${SERIF}`, "#5d6680");
  ctr(c.name, 748, fitF(c.name, 1300, 104, "700 italic", SERIF), NAVY);
  x.strokeStyle = GOLD; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 520, 784); x.lineTo(W / 2 + 520, 784); x.stroke();
  const t1 = `${c.group ? "«" + c.group + "» guruhida " : ""}${c.period} ${c.kind === "w" ? "haftasi" : "oyi"} davomida`;
  ctr(t1, 856, fitF(t1, 1500, 38, "400", SERIF), INK);
  ctr(`mavzu testlaridan eng yuqori natija — ${c.pts} ball to'plab, 1-o'rinni egalladi.`, 912, `400 38px ${SERIF}`, INK);
  // ko'rsatkichlar
  const stats = [["BALL", String(c.pts)], ["TESTLAR", String(c.n)], ["O'RIN", "1"]], bw = 230, gx = W / 2 - (bw * 3 + 40) / 2;
  stats.forEach((s, i) => { const bx = gx + i * (bw + 20), by = 960; x.fillStyle = "rgba(29,43,90,.06)"; x.strokeStyle = "rgba(201,150,43,.6)"; x.lineWidth = 2;
    x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, 110, 18) : x.rect(bx, by, bw, 110); x.fill(); x.stroke();
    x.textAlign = "center"; x.fillStyle = NAVY; x.font = `800 52px ${SANS}`; x.fillText(s[1], bx + bw / 2, by + 62); x.fillStyle = "#8a7440"; x.font = `700 22px ${SANS}`; x.fillText(s[0], bx + bw / 2, by + 94); });
  // muhr (o'ng pastda)
  const mx = W - 330, my = H - 300; x.save(); x.translate(mx, my);
  x.fillStyle = "#b8292f"; [[-38, 80], [38, 80]].forEach(([dx]) => { x.beginPath(); x.moveTo(dx - 26, 40); x.lineTo(dx + 26, 40); x.lineTo(dx + 26, 150); x.lineTo(dx, 128); x.lineTo(dx - 26, 150); x.closePath(); x.fill(); });
  const sg = x.createRadialGradient(-30, -30, 10, 0, 0, 120); sg.addColorStop(0, "#fde9a8"); sg.addColorStop(.6, GOLD2); sg.addColorStop(1, "#a8761c"); x.fillStyle = sg;
  x.beginPath(); for(let i = 0; i < 48; i++){ const r = i % 2 ? 104 : 116, a = i * Math.PI / 24; i ? x.lineTo(r * Math.cos(a), r * Math.sin(a)) : x.moveTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill();
  x.strokeStyle = "rgba(90,60,0,.55)"; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 86, 0, Math.PI * 2); x.stroke();
  x.fillStyle = "#3b2600"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 54px ${SANS}`; x.fillText("1", 0, -14); x.font = `800 20px ${SANS}`; x.fillText("O'RIN", 0, 26);
  x.font = `700 15px ${SANS}`; x.fillText(c.kind === "w" ? "HAFTA" : "OY", 0, 52); x.restore();
  // imzolar
  const sig = (cx, name, role) => { x.strokeStyle = NAVY; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 210, H - 250); x.lineTo(cx + 210, H - 250); x.stroke();
    x.textAlign = "center"; x.fillStyle = NAVY; x.font = `italic 700 44px ${SERIF}`; x.fillText(name, cx, H - 268); x.fillStyle = "#5d6680"; x.font = `600 24px ${SANS}`; x.fillText(role, cx, H - 215); };
  sig(420, "Akbarali Abdullayev", "Platforma asoschisi");
  if(c.teacher && c.teacher !== "Akbarali Abdullayev") sig(940, c.teacher, "Guruh o'qituvchisi");
  // pastki qator
  x.textAlign = "left"; x.fillStyle = "#7b819a"; x.font = `600 22px ${SANS}`; x.fillText(`№ ${c.no}`, 240, H - 132);
  x.textAlign = "center"; x.fillText(`Berilgan sana: ${dmy(Date.now())}`, W / 2, H - 132);
  x.textAlign = "right"; x.fillText(location.host || "onatili.workers.dev", W - 470, H - 132);
  return cv;
}
function openCert(p, id, g){
  const c = certInfo(p, id, g); if(!c.pts) return toast("Bu davrda ball yo'q");
  const cv = drawCert(c), url = cv.toDataURL("image/png");
  openModal(`<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">🎓 ${c.kind === "w" ? "Haftaning" : "Oyning"} g'olibi</h2><button class="btn ghost sm" id="cClose">✕</button></div>
    <img src="${url}" alt="Sertifikat" class="certimg"><div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn ghost" id="cShare">📤 Ulashish</button><button class="btn" id="cDl">⬇️ PNG yuklab olish</button></div>`,
    r => { r.querySelector("#cClose").onclick = closeModal;
      const fname = `sertifikat-${c.kind === "w" ? "hafta" : "oy"}-${c.name.replace(/\s+/g, "_")}.png`;
      r.querySelector("#cDl").onclick = () => { const a = document.createElement("a"); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); };
      r.querySelector("#cShare").onclick = () => cv.toBlob(async b => { try{ const f = new File([b], fname, { type: "image/png" }); if(navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: "Sertifikat" }); else toast("Rasmni yuklab olib ulashing"); }catch(e){} }); }, "certmodal");
}
// O'quvchi: o'zi g'olib bo'lgan davrlar + guruh g'oliblari (motivatsiya)
function certStudentHtml(g){
  const per = [["pw", "O'tgan hafta"], ["pm", "O'tgan oy"]], mine = [], lead = [];
  per.forEach(([p, l]) => { const w = periodWinners(g, p); if(w.some(x => x.id === S.uid)) mine.push([p, l]); if(w.length) lead.push([l, w]); });
  const cur = [["week", "Shu hafta"], ["month", "Shu oy"]].map(([p, l]) => [l, periodWinners(g, p)]).filter(x => x[1].length);
  if(!mine.length && !lead.length && !cur.length) return "";
  return `<div class="card certcard"><h2 style="margin:0 0 6px">🎓 Sertifikatlar</h2>
    ${mine.length ? mine.map(([p, l]) => `<div class="certwin"><span class="cw-ic">🏆</span><div style="flex:1;min-width:0"><b>Tabriklaymiz! Siz ${l.toLowerCase()} guruhda 1-o'rinni egalladingiz.</b><div class="muted" style="font-size:.85rem">${sumEv(boardEv(S.uid), p).pts} ball · premium sertifikatingiz tayyor</div></div><button class="btn sm" data-cert="${p}|${esc(S.uid)}">🎓 Sertifikat</button></div>`).join("") : `<p class="muted" style="margin:0 0 6px;font-size:.88rem">Haftaning va oyning eng ko'p ball to'plagan o'quvchisi chiroyli sertifikat oladi. Siz ham harakat qiling!</p>`}
    <div class="certlist">${[...lead, ...cur].map(([l, w]) => `<div><small class="muted">${l} ${l.startsWith("Shu") ? "yetakchisi" : "g'olibi"}</small><b>${w.map(x => esc(rName(x.id))).join(", ")}</b><span class="pill">${w[0].pts} ball</span></div>`).join("")}</div></div>`;
}
// Xodim: tanlangan guruhlar bo'yicha g'oliblar va sertifikat tugmalari
function certStaffHtml(gs){
  const rows = []; gs.forEach(g => [["pw", "O'tgan hafta"], ["pm", "O'tgan oy"], ["week", "Shu hafta"], ["month", "Shu oy"]].forEach(([p, l]) => periodWinners(g, p).forEach(w => rows.push({ g, p, l, w }))));
  if(!rows.length) return "";
  return `<div class="card"><h2 style="margin:0 0 6px">🎓 G'oliblar sertifikati</h2><p class="muted" style="margin:0 0 8px;font-size:.85rem">Har guruhda haftaning va oyning eng ko'p ball to'plagan o'quvchisi. Tugatilgan davr uchun sertifikatni yuklab, guruhga tashlang.</p>
    <div class="tbl"><table><thead><tr><th>Guruh</th><th>Davr</th><th>G'olib</th><th class="n">Ball</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.g.name)}</td><td class="muted">${r.l}</td><td><b>${esc(rName(r.w.id))}</b></td><td class="n">${r.w.pts}</td><td class="n"><button class="btn ${r.p === "pw" || r.p === "pm" ? "" : "ghost"} sm" data-cert="${r.p}|${esc(r.w.id)}|${esc(r.g.id)}">🎓</button></td></tr>`).join("")}</tbody></table></div></div>`;
}
function bindCerts(){ main.querySelectorAll("[data-cert]").forEach(b => b.onclick = () => { const [p, id, gid] = b.dataset.cert.split("|"); openCert(p, id, gid ? S.groups.find(g => g.id === gid) : null); }); }
