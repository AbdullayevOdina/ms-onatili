/* ============== TELEGRAM BOT (worker.js → /api/tg/*) ============== */
async function tgApi(path, body){
  const t = await S.fb.token();
  const h = { authorization: "Bearer " + t }; if(body) h["content-type"] = "application/json";
  const r = await fetch("/api/tg/" + path, { method: "POST", headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if(!r.ok) throw { msg: j.error || "Bot bilan bog'lanib bo'lmadi", status: r.status };
  return j;
}
// Test tugagach: natija xabari o'quvchiga va ota-onasiga (bot o'chiq bo'lsa jim o'tadi)
function tgNotify(){ if(S.fb) tgApi("notify").catch(() => {}); }
function tgCardHtml(){
  const st = S.tg;
  if(st === undefined){ S.tg = null; tgApi("status").then(j => { S.tg = j; softRender(); }).catch(() => { S.tg = { off: true }; }); }
  if(!st || st.off) return "";
  const bot = st.bot ? "@" + esc(st.bot) : "Telegram bot";
  return `<div class="card"><div class="row between" style="gap:10px;flex-wrap:wrap"><div><h2 style="margin:0 0 4px">📲 Telegram bot</h2><span class="muted">${st.linked ? `✅ Ulangan — ${bot}. Natijalar, kunlik savollar va eslatmalar shu yerga keladi.` : `${bot} ga ulang: test natijalari, kunlik savollar, eslatmalar va to'lov Telegramda.`}</span></div>
    ${st.linked ? `<button class="btn ghost" id="tgUnlink" type="button">Uzish</button>` : `<button class="btn" id="tgLink" type="button">Telegramni ulash</button>`}</div></div>`;
}
function bindTgCard(){
  const l = $("#tgLink");
  if(l) l.onclick = async () => {
    l.disabled = true; const w = window.open("about:blank", "_blank");   // popup bloklanmasligi uchun oldindan ochiladi
    try{ const j = await tgApi("code"); if(w) w.location.href = j.link; else location.href = j.link;
      toast("Telegramda «Start» ni bosing (havola 15 daqiqa amal qiladi)", 6000);
      setTimeout(() => { S.tg = undefined; softRender(); }, 20000); }
    catch(e){ if(w) w.close(); toast((e && e.msg) || "Xatolik"); }
    l.disabled = false;
  };
  const u = $("#tgUnlink");
  if(u) u.onclick = async () => { if(!confirm("Telegram bot bilan bog'lanish uzilsinmi?")) return;
    try{ await tgApi("unlink"); S.tg = undefined; toast("Telegram uzildi"); softRender(); }catch(e){ toast((e && e.msg) || "Xatolik"); } };
}

/* ===== To'lov — faqat Telegram bot orqali =====
   Sayt to'lov turini (kurs / Pro / Max / ⚡) tanlatadi → server summa va to'liq tavsifni o'zi hisoblaydi →
   bot ochiladi (login-parol bilan kirish majburiy) → o'quvchi chek yuboradi → admin bir tugma bilan tasdiqlaydi → saytda avtomatik ochiladi */
function tgPayHtml(only){
  const st = S.tgPay;
  if(st === undefined || (st && !st.off && Date.now() - (S.tgPayAt || 0) > 120000 && !S.tgPayBusy)){
    S.tgPayBusy = true; if(st === undefined) S.tgPay = null;
    tgApi("payopts").then(j => { S.tgPay = j; S.tgPayAt = Date.now(); }).catch(e => { S.tgPay = { off: true, msg: e && e.msg }; S.tgPayAt = Date.now(); })
      .then(() => { S.tgPayBusy = false; softRender(); });
  }
  if(!st) return `<p class="muted" style="margin:0">⏳ To'lov turlari yuklanmoqda…</p>`;
  if(st.off) return `<div class="note" style="margin:0">To'lov boti hozir ishlamayapti. Admin bilan bog'laning: <a href="tel:+998937730407">+998 93 773 04 07</a>, <a href="https://t.me/akbaraliabdullayev" target="_blank" rel="noopener">@akbaraliabdullayev</a></div>`;
  const kinds = only === "plan" ? ["pro", "max"] : only ? [only] : ["course", "pro", "max", "en"];
  const opts = (st.opts || []).filter(o => kinds.includes(o.kind));
  if(!opts.length) return "";
  const so = n => n ? Number(n).toLocaleString("ru-RU").replace(/[  ]/g, " ") + " so'm" : "";
  const T = { course: ["📘", "Oylik kurs to'lovi"], pro: ["⭐", "Pro tarif"], max: ["💎", "Max tarif"], en: ["⚡", "Arena energiyasi"] };
  const rows = opts.map(o => o.kind === "en"
    ? `<div class="tgpay">${only === "en" ? "" : `<b>${T.en[0]} ${T.en[1]}</b>`}<div class="row" style="gap:6px;flex-wrap:wrap">${o.packs.map(p => `<button class="btn ghost sm" data-tgpay="en:${p.n}" type="button">⚡ ${p.n}${p.price ? " · " + so(p.price) : ""}</button>`).join("")}</div></div>`
    : `<div class="tgpay"><div>${only === "course" ? "" : `<b>${T[o.kind][0]} ${T[o.kind][1]}</b> `}${o.price ? `<span class="muted">${only === "course" ? "" : "· "}${so(o.price)} / oy</span>` : ""}</div><div class="row" style="gap:6px;flex-wrap:wrap">${o.months.map(m => `<button class="btn ${o.kind === "course" && m === 1 ? "" : "ghost"} sm" data-tgpay="${o.kind}:${m}" type="button">${m} oy${o.price ? " · " + so(o.price * m) : ""}</button>`).join("")}</div></div>`).join("");
  return `<div class="grid" style="gap:10px">${rows}<p class="muted" style="font-size:.82rem;margin:0">📲 Tugmani bosing → Telegram'da ${st.bot ? "@" + esc(st.bot) : "bot"} ochiladi → login va parolingiz bilan kiring → kartaga to'lab, chek rasmini yuboring. Admin tasdiqlagach shu yerda avtomatik ochiladi.</p></div>`;
}
function bindTgPay(root){
  (root || document).querySelectorAll("[data-tgpay]").forEach(b => b.onclick = async () => {
    const [kind, n] = b.dataset.tgpay.split(":"); b.disabled = true;
    const w = window.open("about:blank", "_blank");
    try{ const j = await tgApi("pay", kind === "en" ? { kind, pack: +n } : { kind, months: +n });
      if(w) w.location.href = j.link; else location.href = j.link;
      toast("Telegram'da «Start» ni bosing va login-parolingiz bilan kiring", 7000); }
    catch(e){ if(w) w.close(); toast((e && e.msg) || "Xatolik"); }
    b.disabled = false;
  });
}

/* ===== Admin: bot orqali kelgan cheklar (saytda ko'rish va tasdiqlash) ===== */
function tgPaysCardHtml(){
  const st = S.tgPays;
  if(st === undefined || (st && !st.busy && Date.now() - (S.tgPaysAt || 0) > 60000)){
    S.tgPays = st || null; S.tgPaysAt = Date.now();
    tgApi("pays").then(j => { S.tgPays = j; softRender(); }).catch(e => { S.tgPays = { off: true, msg: e && e.msg }; softRender(); });
  }
  if(!st) return `<div class="card"><h2 style="margin:0">📥 Kutilayotgan cheklar</h2><p class="muted" style="margin:6px 0 0">⏳ Yuklanmoqda…</p></div>`;
  if(st.off) return `<div class="card"><h2 style="margin:0">📥 Kutilayotgan cheklar</h2><p class="muted" style="margin:6px 0 0">${esc(st.msg || "Bot bilan bog'lanib bo'lmadi")}. Bot ishlayotganini tekshiring yoki birozdan so'ng ↻ ni bosing.</p></div>`;
  const so = n => n ? Number(n).toLocaleString("ru-RU").replace(/[  ]/g, " ") + " so'm" : "";
  const nw = st.list.filter(r => r.status === "new"), old = st.list.filter(r => r.status !== "new");
  const row = r => `<div class="paychk ${r.status}"><div class="pc1"><b>${esc(r.name)}</b> <span class="muted">${esc(r.login)} · ${esc(r.group)}</span></div>
    <div class="pc2">🧾 <b>${esc(r.what)}</b>${r.amount ? ` · 💰 ${so(r.amount)}` : ""} <span class="muted">· ${esc(fmtDate(new Date(r.at).toISOString()))}</span>${r.note ? `<div class="muted">📝 ${esc(r.note)}</div>` : ""}</div>
    ${r.status === "new" ? `<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn ghost sm" data-pcimg="${r.id}">📷 Chek</button><button class="btn sm" data-pcok="${r.id}">✅ Tasdiqlash</button>
      <select class="inp sm" data-pcalt="${r.id}" style="width:auto"><option value="">✏️ Boshqa variant</option>${r.kind === "en" ? [10, 30, 50, 100].map(n => `<option value="e${n}">⚡ ${n}</option>`).join("") : [1, 2, 3, 6, 12].map(m => `<option value="${m}">+${m} oy</option>`).join("")}</select>
      <select class="inp sm" data-pcno="${r.id}" style="width:auto"><option value="">❌ Rad etish</option><option>Summa to'liq emas</option><option>Chek o'qilmaydi yoki noto'g'ri</option><option>Pul kelib tushmagan</option><option value="-">Sababsiz</option></select></div>
      <div class="pcimg" id="pci-${r.id}"></div>`
    : `<div class="muted" style="font-size:.85rem">${r.status === "ok" ? "✅ " + esc(r.res) : "❌ Rad etildi" + (r.reason ? ": " + esc(r.reason) : "")} · ${esc(r.byName)}</div>`}</div>`;
  return `<div class="card grid"><div class="row between"><h2 style="margin:0">📥 Kutilayotgan cheklar <span class="pill ${nw.length ? "bad" : ""}">${nw.length}</span></h2><button class="btn ghost sm" id="pcRef">↻</button></div>
    ${st.staffLinked ? "" : `<div class="note" style="margin:0">Telegram botga admin sifatida kirmagansiz — cheklar shu yerda va 🔔 da ko'rinadi. Botda ham olish uchun @${esc((S.tg && S.tg.bot) || "uzmath_bot")} ga admin login-paroli bilan kiring.</div>`}
    ${nw.length ? nw.map(row).join("") : `<p class="muted" style="margin:0">Hozir tasdiq kutayotgan chek yo'q.</p>`}
    ${old.length ? `<details><summary class="muted" style="cursor:pointer">Oxirgi 14 kun: ${old.length} ta ko'rib chiqilgan</summary><div class="grid" style="gap:6px;margin-top:6px">${old.map(row).join("")}</div></details>` : ""}</div>`;
}
function bindTgPays(){
  const done = async (id, body, b) => { if(b) b.disabled = true;
    try{ const r = await tgApi("paydecide", { id, ...body }); toast(r.status === "ok" ? "✅ Tasdiqlandi: " + r.res : "❌ Rad etildi"); }
    catch(e){ toast((e && e.msg) || "Xatolik"); }
    S.tgPays = undefined; softRender(); };
  const rf = $("#pcRef"); if(rf) rf.onclick = () => { S.tgPays = undefined; softRender(); };
  main.querySelectorAll("[data-pcok]").forEach(b => b.onclick = () => openConfirm("Chek tasdiqlansinmi? Tarif / muddat / ⚡ darhol qo'shiladi.", () => done(b.dataset.pcok, { opt: "i" }, b)));
  main.querySelectorAll("[data-pcalt]").forEach(s => s.onchange = () => { const v = s.value; if(!v) return; openConfirm(`Shu variant bilan tasdiqlansinmi: ${s.options[s.selectedIndex].text}?`, () => done(s.dataset.pcalt, { opt: v }), ); s.value = ""; });
  main.querySelectorAll("[data-pcno]").forEach(s => s.onchange = () => { const v = s.value; if(!v) return; openConfirm("Chek rad etilsinmi? O'quvchiga sababi bilan xabar boradi.", () => done(s.dataset.pcno, { reason: v === "-" ? "" : v })); s.value = ""; });
  main.querySelectorAll("[data-pcimg]").forEach(b => b.onclick = async () => { const box = $("#pci-" + b.dataset.pcimg); if(box.innerHTML){ box.innerHTML = ""; return; }
    box.innerHTML = `<span class="muted">⏳</span>`;
    try{ const t = await S.fb.token(); const r = await fetch("/api/tg/payfile", { method: "POST", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify({ id: b.dataset.pcimg }) });
      if(!r.ok) throw 0; const bl = await r.blob(), u = URL.createObjectURL(bl);
      box.innerHTML = /^image\//.test(bl.type) ? `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Chek"></a>` : `<a class="btn ghost sm" href="${u}" download="chek">⬇ Chek faylini yuklab olish</a>`; }
    catch(e){ box.innerHTML = `<span class="muted">Chek ochilmadi</span>`; } });
}
