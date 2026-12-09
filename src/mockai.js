/* ----- Admin: PDF → savol rasmlari → AI qoralama → tekshirib nashr qilish ----- */
const MOCK_NUMS = [...Array(33).keys()].map(i => i + 1).concat([36, 37, 38, 39, 40, 41, 42, 43, 44, 45]);
function mockAiCardHtml(){
  const d = S.mockDraft;
  return `<section class="card" id="aiCard"><h2 style="margin-top:0">📄 PDF dan yangi mock (AI qoralama)</h2>
    <p class="muted" style="margin:0 0 8px">PDF yuklang: savollar rangli ramkalar bo'yicha rasm qilib kesiladi, AI javoblarni taklif qiladi. Hammasini tekshirib, so'ng <b>Nashr qilish</b>ni bosing. Noto'g'ri kesilgan savol rasmini qo'lda almashtirish mumkin.</p>
    ${d ? mockDraftHtml(d) : `<div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" id="mdTitle" placeholder="Mock nomi, masalan: Ona tili mock — 3" style="max-width:320px"><input type="file" id="mdPdf" accept="application/pdf"></div><div class="muted" id="mdMsg" style="margin-top:6px"></div>`}</section>`;
}
function mockDraftHtml(d){
  const easyN = d.q.filter(q => q.n <= 32 && q.easy).length;
  return `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><input class="inp" id="mdTitle" value="${esc(d.title)}" style="max-width:320px">
      <span class="pill">${d.q.length} ta blok</span><span class="pill" style="${easyN === 10 ? "" : "background:#fde8e6"}">Oson: ${easyN} / 10</span>
      <button class="btn ghost sm" id="mdAi">🤖 AI bilan javob topish</button><button class="btn sm" id="mdPub">✓ Nashr qilish</button><button class="btn ghost sm" id="mdDrop">Bekor qilish</button></div>
    ${d.q.length !== 43 ? `<div class="warn" style="margin-top:8px">43 ta blok kutilgan (1–32, 33–35 moslashtirish, 36–45), ${d.q.length} ta topildi. Raqamlarni tekshiring va kerak bo'lsa rasmni almashtiring.</div>` : ""}
    <label class="muted" style="display:grid;gap:4px;margin-top:8px">45-topshiriq (esse) vaziyati — AI baholashda shu matnga tayanadi<textarea class="inp" id="mdEssay" rows="3" maxlength="3000" placeholder="Masalan: Ijtimoiy tarmoqlar yoshlar uchun foydalimi? Fikringizni dalillar bilan asoslang.">${esc(d.essay || "")}</textarea></label>
    <div class="muted" id="mdMsg" style="margin:6px 0"></div>
    <div class="mdgrid">${d.q.map((q, i) => `<div class="mdq"><div class="row" style="justify-content:space-between;gap:6px"><b>${q.n <= 32 ? q.n : q.n === 33 ? "33–35" : q.n}</b>
        ${q.n <= 32 ? `<label class="muted" style="font-size:.8rem"><input type="checkbox" data-easy="${i}" ${q.easy ? "checked" : ""}> oson</label>` : ""}</div>
      <img src="${q.img}" data-zoom="${i}" alt="">
      ${q.n <= 32 ? `<select class="inp" data-ans="${i}">${["", "A", "B", "C", "D"].map(l => `<option ${q.ans === l ? "selected" : ""}>${l}</option>`).join("")}</select>`
        : q.n === 33 ? `<div class="row" style="gap:4px">${[0, 1, 2].map(k => `<select class="inp" data-m="${i}" data-k="${k}" title="${33 + k}">${["", "A", "B", "C", "D", "E", "F"].map(l => `<option ${(q.ans || [])[k] === l ? "selected" : ""}>${l}</option>`).join("")}</select>`).join("")}</div>`
        : q.n === 45 ? `<div class="muted" style="font-size:.8rem">✍️ Esse — javob kaliti kerak emas</div>`
        : `<div class="row" style="gap:4px"><input class="inp" data-o="${i}" data-k="0" placeholder="a)" value="${esc((q.ans || [])[0] || "")}"><input class="inp" data-o="${i}" data-k="1" placeholder="b)" value="${esc((q.ans || [])[1] || "")}"></div>`}
      ${q.note ? `<div class="muted" style="font-size:.75rem">${esc(q.note)}</div>` : ""}
      <label class="muted" style="font-size:.75rem;cursor:pointer">🖼 rasmni almashtirish<input type="file" accept="image/*" data-rep="${i}" hidden></label></div>`).join("")}</div>`;
}
function bindMockAi(){
  const d = S.mockDraft, msg = t => { const m = $("#mdMsg"); if(m) m.textContent = t; };
  if(!d){ const f = $("#mdPdf"); if(f) f.onchange = e => { const file = e.target.files[0]; if(file) mockFromPdf(file, ($("#mdTitle").value || "").trim(), msg); }; return; }
  $("#mdTitle").oninput = e => d.title = e.target.value;
  $("#mdEssay").oninput = e => d.essay = e.target.value;
  main.querySelectorAll("[data-easy]").forEach(c => c.onchange = () => { d.q[+c.dataset.easy].easy = c.checked; renderAdminMock(); });
  main.querySelectorAll("[data-ans]").forEach(s => s.onchange = () => d.q[+s.dataset.ans].ans = s.value);
  main.querySelectorAll("[data-m]").forEach(s => s.onchange = () => { const q = d.q[+s.dataset.m]; q.ans = q.ans || ["", "", ""]; q.ans[+s.dataset.k] = s.value; });
  main.querySelectorAll("[data-o]").forEach(s => s.oninput = () => { const q = d.q[+s.dataset.o]; q.ans = q.ans || ["", ""]; q.ans[+s.dataset.k] = s.value; });
  main.querySelectorAll("[data-zoom]").forEach(im => im.onclick = () => openModal(`<img src="${im.src}" style="width:100%"><div class="row" style="justify-content:flex-end"><button class="btn" id="zx">Yopish</button></div>`, r => r.querySelector("#zx").onclick = closeModal, "wide"));
  main.querySelectorAll("[data-rep]").forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if(!f) return; const img = new Image(); img.src = URL.createObjectURL(f); await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0); d.q[+inp.dataset.rep].img = mockEncode(c); renderAdminMock(); });
  $("#mdDrop").onclick = () => { S.mockDraft = null; renderAdminMock(); };
  $("#mdAi").onclick = async () => { const b = $("#mdAi"); b.disabled = true;
    try{ for(let i = 0; i < d.q.length; i += 4){ msg(`🤖 AI yechmoqda: ${Math.min(i + 4, d.q.length)} / ${d.q.length}…`); const part = d.q.slice(i, i + 4).filter(q => q.n !== 45); if(part.length) await mockAiSolve(d, part); }
      mockFixEasy(d); renderAdminMock(); toast("✓ AI javoblari qo'yildi — har birini tekshiring!", 6000); }
    catch(e){ msg((e && e.msg) || "AI ishlamadi"); b.disabled = false; } };
  $("#mdPub").onclick = () => mockPublish(d, msg);
}
// rasmni Firestore hujjatiga sig'adigan qilib kodlash (≤ ~700 KB)
function mockEncode(c){
  let w = c.width, h = c.height; if(w > 1100){ h = Math.round(h * 1100 / w); w = 1100; }
  const o = document.createElement("canvas"); o.width = w; o.height = h; const x = o.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(c, 0, 0, w, h);
  let u = o.toDataURL("image/webp", 0.85); if(!/^data:image\/webp/.test(u) || u.length > 700000) u = o.toDataURL("image/jpeg", 0.82);
  return u;
}
async function loadPdfJs(){
  if(window.pdfjsLib) return window.pdfjsLib;
  await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  return window.pdfjsLib;
}
// Sahifadan rangli ramkali bloklarni topish: chap chegaradagi rangli vertikal chiziqlar bo'yicha
function mockBoxes(cv){
  const W = cv.width, H = cv.height, px = cv.getContext("2d").getImageData(0, 0, W, H).data;
  const col = (x, y) => { const i = (y * W + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2]; return Math.max(r, g, b) - Math.min(r, g, b) > 45 && Math.min(r, g, b) < 225; };
  let bx = -1, best = 0;
  for(let x = 0; x < W * 0.25; x++){ let c = 0; for(let y = 0; y < H; y += 2) if(col(x, y)) c++; if(c > best){ best = c; bx = x; } }
  if(bx < 0 || best < H * 0.05) return [];
  const on = y => { for(let x = Math.max(0, bx - 3); x <= Math.min(W - 1, bx + 3); x++) if(col(x, y)) return true; return false; };
  const runs = []; let y0 = -1, gap = 0;
  for(let y = 0; y < H; y++){ if(on(y)){ if(y0 < 0) y0 = y; gap = 0; } else if(y0 >= 0 && ++gap > 6){ const y1 = y - gap; if(y1 - y0 > H * 0.03) runs.push([y0, y1]); y0 = -1; gap = 0; } }
  if(y0 >= 0 && H - y0 > H * 0.03) runs.push([y0, H - 1]);
  return runs.map(([a, b]) => { let x1 = W - bx; const mid = Math.round((a + b) / 2); for(let x = W - 1; x > W / 2; x--) if(col(x, mid)){ x1 = x; break; }
    return { x: Math.max(0, bx - 4), y: Math.max(0, a - 16), w: Math.min(W, x1 + 5) - Math.max(0, bx - 4), h: Math.min(H, b + 16) - Math.max(0, a - 16) }; });
}
async function mockFromPdf(file, title, msg){
  try{
    msg("PDF o'qilmoqda…"); const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, blocks = [];
    for(let p = 1; p <= pdf.numPages; p++){
      msg(`Sahifa ${p} / ${pdf.numPages} kesilmoqda…`);
      const pg = await pdf.getPage(p), vp = pg.getViewport({ scale: 1240 / pg.getViewport({ scale: 1 }).width });
      const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: cx, viewport: vp }).promise;
      mockBoxes(cv).forEach((b, k) => { if(p === 1 && k === 0 && b.h < cv.height * 0.09) return; // sarlavha bloki
        const c = document.createElement("canvas"); c.width = b.w; c.height = b.h; c.getContext("2d").drawImage(cv, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h); blocks.push(mockEncode(c)); });
    }
    if(!blocks.length) throw { msg: "PDFda rangli ramkali savollar topilmadi." };
    S.mockDraft = { title: title || file.name.replace(/\.pdf$/i, ""), q: blocks.map((img, i) => ({ n: MOCK_NUMS[i] || 46 + i, img, ans: null, easy: false })).filter(q => q.n <= 45) };
    renderAdminMock(); toast("✓ " + blocks.length + " ta blok kesildi. Endi «AI bilan javob topish» ni bosing.", 6000);
  }catch(e){ msg((e && e.msg) || "PDF o'qilmadi (internet yoki fayl muammosi)."); }
}
async function mockAiSolve(d, part){
  const images = part.map(q => { const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(q.img); return { mime: m[1], data: m[2] }; });
  const desc = part.map((q, i) => `${i + 1}-rasm: ${q.n <= 32 ? q.n + "-savol (A–D variantli)" : q.n === 33 ? "33, 34, 35-topshiriqlar (moslashtirish, A–F)" : q.n + "-savol (a va b bandli ochiq savol)"}`).join("; ");
  const j = await aiCall({ json: true, max: 1600, images, system: "Sen ko'p yillik tajribaga ega filolog va testolog — ona tili va adabiyot o'qituvchisisan. Savollarni diqqat bilan o'qib, amaldagi imlo, grammatika, punktuatsiya qoidalari va adabiyot faktlari asosida yech. Faqat JSON qaytar.",
    prompt: `Rasmlarda Milliy sertifikat ona tili va adabiyot testi savollari: ${desc}. Har birini yech. JSON format: {"<raqam>": {"ans": "A", "easy": true}} — 1–32 uchun ans harf (A–D), easy — savol oson bo'lsa true; {"33": "C", "34": "A", "35": "F"} — moslashtirish; ochiq savol uchun {"<raqam>": {"a": "javob", "b": "javob"}}, javobni qisqa yoz: bitta so'z yoki so'z birikmasi (masalan: "atov gap", "tajnis"), ortiqcha izohsiz. Faqat JSON.` });
  let r = {}; try{ r = aiJson(j.text); }catch(e){}
  part.forEach(q => { const v = r[q.n];
    if(q.n <= 32){ if(v && /^[A-D]$/.test(String(v.ans || v).trim())) q.ans = String(v.ans || v).trim(); if(v && v.easy != null) q.easy = !!v.easy; q.note = v ? "AI taklifi" : "AI javob bermadi"; }
    else if(q.n === 33){ q.ans = [r[33], r[34], r[35]].map(x => /^[A-F]$/.test(String(x || "").trim()) ? String(x).trim() : ""); q.note = "AI taklifi"; }
    else if(v){ q.ans = [String(v.a || ""), String(v.b || "")]; q.note = "AI taklifi"; } });
}
function mockFixEasy(d){ const mc = d.q.filter(q => q.n <= 32); let e = mc.filter(q => q.easy); if(e.length > 10) e.slice(10).forEach(q => q.easy = false); else mc.filter(q => !q.easy).slice(0, 10 - e.length).forEach(q => q.easy = true); }
async function mockPublish(d, msg){
  const miss = d.q.filter(q => q.n !== 45).filter(q => q.n <= 32 ? !q.ans : q.n === 33 ? !(q.ans && q.ans.every(Boolean)) : !(q.ans && q.ans[0] && q.ans[1])).map(q => q.n === 33 ? "33–35" : q.n);
  if(miss.length) return msg("Javobi kiritilmagan: " + miss.join(", "));
  if(d.q.filter(q => q.n <= 32 && q.easy).length !== 10) return msg("1–32 dan aynan 10 tasini «oson» deb belgilang (1,3 ballik).");
  const mid = "x" + Date.now().toString(36), title = (d.title || "").trim() || "Yangi mock";
  try{
    msg("Rasmlar saqlanmoqda…");
    for(const q of d.q) await S.db.doc("mockimg/" + mid + "_" + q.n).set({ d: q.img });
    const Q = []; for(let n = 1; n <= 45; n++){ const src = n >= 33 && n <= 35 ? 33 : n; if(!d.q.some(q => q.n === src)) continue; Q.push({ n, t: n <= 32 ? "mc" : n <= 35 ? "match" : n === 45 ? "essay" : "open", img: "fs:" + src }); }
    await S.db.doc("mockdata/" + mid).set({ title, dur: 180, q: Q, essay: String(d.essay || "").trim().slice(0, 3000), at: new Date().toISOString() });
    const mc = {}, open = {}; d.q.forEach(q => { if(q.n <= 32) mc[q.n] = q.ans; else if(q.n === 33) q.ans.forEach((a, k) => mc[33 + k] = a); else if(q.n !== 45) open[q.n] = q.ans.map(a => ({ show: a, ok: [a.replace(/−/g, "-")] })); });
    await S.db.doc("mockkeys/" + mid).set({ mc, easy: d.q.filter(q => q.n <= 32 && q.easy).map(q => q.n), open, sol: {}, flag: {} });
    await S.db.doc("config/mocks").set({ ...S.mockCfg, extra: [...(S.mockCfg.extra || []), { id: mid, title, n: 45, dur: 180 }] });
    S.mockDraft = null; renderAdminMock(); toast("✓ Mock nashr qilindi: " + title, 6000);
  }catch(e){ msg("Saqlanmadi: firestore.rules yangilanganini tekshiring."); }
}
