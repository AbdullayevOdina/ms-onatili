// Botning barcha oqimlarini soxta Telegram, Firestore va Gemini bilan sinash.
// Ishga tushirish (repo ildizida):  node tests/bot.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { firestore, seed, read, list, docs } from "./fsmock.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// ——— Vaqt: sinovda soatni boshqaramiz (kesh TTL va cron vaqtlari uchun) ———
const realNow = Date.now.bind(Date);
let OFFSET = 0;
Date.now = () => realNow() + OFFSET;
const skip = min => { OFFSET += min * 60000; };
// Toshkent vaqti bo'yicha aniq soatga o'tish
function setTashkent(h, m, weekday){
  const cur = new Date(Date.now() + 300 * 60000);
  let target = Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate(), h, m) - 300 * 60000;
  if(weekday != null){ while(new Date(target + 300 * 60000).getUTCDay() !== weekday) target += 86400000; }
  if(target < Date.now()) target += weekday != null ? 7 * 86400000 : 86400000;
  OFFSET += target - Date.now();
}

// Bot matnlarini yangi alifbodan eski yozuvga qaytarish (sinov matnlari eski yozuvda yozilgan)
const toOld = s => String(s).replace(/Ö/g, "O'").replace(/ö/g, "o'").replace(/Ğ/g, "G'").replace(/ğ/g, "g'").replace(/Ş/g, "Sh").replace(/ş/g, "sh").replace(/Ç/g, "Ch").replace(/ç/g, "ch").replace(/ʼ/g, "'");
const oldDeep = v => typeof v === "string" ? toOld(v) : Array.isArray(v) ? v.map(oldDeep) : v && typeof v === "object" && !(v instanceof Uint8Array) && !(v.bytes) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, oldDeep(x)])) : v;
// ——— Soxta tarmoq ———
const calls = [];          // Telegram chaqiruvlari
const charts = [];
const authEmails = [];
let geminiQueue = [];
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if(url.startsWith("https://firestore.googleapis.com/")) return firestore(url, opts);
  if(url.startsWith("https://identitytoolkit.googleapis.com/")){
    const b = JSON.parse(opts.body); authEmails.push(b.email);
    const acc = { "ali@ms-login.uz": "s1", "vali@ms-login.uz": "s2", "karim@ms-login.uz": "t1", "admin@ms-login.uz": "a1", "sub@ms-login.uz": "sa1", "lola@ms-login.uz": "t2", "998901234567@ms-login.uz": "s9" };
    return new Response(JSON.stringify(b.password === "parol123" && acc[b.email] ? { localId: acc[b.email] } : { error: { message: "INVALID_LOGIN_CREDENTIALS" } }));
  }
  if(url.startsWith("https://api.telegram.org/file/")) return new Response(new Uint8Array([1, 2, 3]));
  throw new Error("Kutilmagan so'rov: " + url);
};

const { default: worker } = await import(path.join(ROOT, "worker.js"));

let mid = 100;
const env = {
  TG_TOKEN: "123:TEST", TG_SECRET: "sir", FIREBASE_API_KEY: "AIzaTEST", GEMINI_API_KEY: "g", SITE_URL: "https://ms-onatili.test.workers.dev",
  FB_SA: JSON.stringify({ project_id: "ms-test", client_email: "x@ms-test.iam.gserviceaccount.com", private_key: "-----BEGIN PRIVATE KEY-----\nAA==\n-----END PRIVATE KEY-----\n" }),
  FIREBASE_CONFIG: 'const firebaseConfig = { apiKey: "AIzaTEST", authDomain: "ms-test.firebaseapp.com", projectId: "ms-test", appId: "1:2:web:3" };',
  TG_BOT_USERNAME: "ms_onatili_bot",
  __mockToken: "tok",
  __tg: async (method, p) => {
    calls.push({ method, p: oldDeep(p), raw: p });   // tekshiruvlar eski yozuvda; raw — botdan chiqqan (yangi alifbo)
    if(method === "getFile") return { ok: true, result: { file_path: "x.jpg", file_size: 10 } };
    if(String(p.chat_id) === "999") return { ok: false, error_code: 403, description: "blocked" };
    return { ok: true, result: { message_id: ++mid, username: "ms_onatili_bot" } };
  },
  __gemini: async ({ json }) => {
    if(geminiQueue.length){ const x = geminiQueue.shift(); if(x instanceof Error) throw x; return x; }
    if(json) throw { status: 503 };
    return "**Yechim:** 2x = 8, x = 4.\n**Javob:** 4";
  },
  __chart: async ch => { charts.push(ch); return new Uint8Array([137, 80, 78, 71]); },
  __assets: async id => { const f = path.join(ROOT, "mavzular", id + ".json"); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response("", { status: 404 }); },
  __initUser: async init => Number(init),
  __verifyToken: async tok => tok === "id-s1" ? "s1" : tok === "id-s2" ? "s2" : tok === "id-s9" ? "s9" : tok === "id-a1" ? "a1" : tok === "id-t1" ? "t1" : null
};
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
async function flush(){ while(waits.length) await waits.shift(); }

// ——— Yordamchilar ———
let upd = 1;
async function hook(update){
  const r = await worker.fetch(new Request("https://w.test/tg/webhook", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "sir" }, body: JSON.stringify({ update_id: upd++, ...update }) }), env, ctx);
  assert.equal(r.status, 200); await flush();
}
const user = id => ({ id, is_bot: false, first_name: "U" + id });
const say = (id, text, extra = {}) => hook({ message: { message_id: ++mid, from: user(id), chat: { id, type: "private" }, text, ...extra } });
const tap = (id, data, msgId = 5, caption) => hook({ callback_query: { id: "cb" + mid++, from: user(id), data, message: { message_id: msgId, chat: { id }, caption } } });
const sentTo = id => calls.filter(c => String(c.p.chat_id) === String(id));
const lastText = id => { const l = sentTo(id).filter(c => c.p.text || c.p.caption); return (l[l.length - 1] || { p: {} }).p.text || l[l.length - 1].p.caption; };
const allText = id => sentTo(id).map(c => c.p.text || c.p.caption || "").join("\n---\n");
const btns = c => JSON.stringify(c && c.p.reply_markup || {});
const lastWithKb = id => [...sentTo(id)].reverse().find(c => c.p.reply_markup && c.p.reply_markup.inline_keyboard);
let passed = 0;
async function step(name, fn){
  const n0 = calls.length;
  try{ await fn(); passed++; console.log("✅", name); }
  catch(e){ console.log("❌", name); console.log(calls.slice(n0).map(c => c.method + " " + JSON.stringify(c.p).slice(0, 260)).join("\n")); throw e; }
}
const dayKeyT = () => new Date(Date.now() + 300 * 60000).toISOString().slice(0, 10);
const iso = (d = 0) => { const t = new Date(Date.now() + 300 * 60000 + d * 86400000); return t.toISOString().slice(0, 10); };
const isoAt = d => new Date(Date.now() - d * 86400000).toISOString();

// ——— Sayt ma'lumotlari (saytdagi haqiqiy tuzilma) ———
seed("config/pay", { on: true, card: "8600123456789012", holder: "Akbarali Abdullayev", price: "150000", trial: 7, tg: "@akbaraliabdullayev" });
seed("config/centers", { list: [{ id: "c1", name: "Ilm markazi" }] });
seed("users/a1", { name: "Akbarali Abdullayev", login: "admin", role: "admin", createdAt: isoAt(90) });
seed("users/sa1", { name: "Yordamchi Admin", login: "sub", role: "subadmin", createdBy: "a1", createdAt: isoAt(60) });
seed("users/t1", { name: "Karim ustoz", login: "karim", role: "teacher", createdBy: "a1", createdAt: isoAt(60) });
seed("users/t2", { name: "Lola ustoz", login: "lola", role: "teacher", createdBy: "a1", centerId: "c1", createdAt: isoAt(60) });
seed("users/s1", { name: "Ali Valiyev", login: "ali", role: "student", createdBy: "t1", createdAt: isoAt(30), paidUntil: iso(20) });
seed("users/s2", { name: "Vali Karimov", login: "vali", role: "student", createdBy: "t1", createdAt: isoAt(40), paidUntil: iso(-3), payReq: iso(-1) });
seed("users/s3", { name: "Sardor Bepul", login: "sardor", role: "student", createdBy: "t1", createdAt: isoAt(10), free: true });
seed("users/s4", { name: "Markaz O'quvchisi", login: "markaz1", role: "student", createdBy: "t2", createdAt: isoAt(10), paidUntil: iso(2) });
seed("groups/g1", { name: "MS-1 guruh", teacherId: "t1", teacherName: "Karim ustoz", members: { s1: true, s2: true, s3: true }, open: { "01": true, "02": true, "03": true }, pass: 70, createdAt: isoAt(50) });
seed("groups/g2", { name: "Markaz guruhi", teacherId: "t2", centerId: "c1", members: { s4: true }, open: { "6-01": true }, createdAt: isoAt(20) });
seed("results/s1", { name: "Ali Valiyev", attempts: [
  { id: "r1", test: "01-test", topic: "01", kind: "test", score: 27, total: 30, wrong: [3, 9, 14], at: isoAt(3) },
  { id: "r2", test: "02-test", topic: "02", kind: "test", score: 12, total: 30, wrong: [1, 2, 4], at: isoAt(1) },
  { id: "r3", test: "02-open", topic: "02", kind: "open", score: 9, total: 20, wrong: [1], at: isoAt(1) }
] });
seed("results/s4", { name: "Markaz O'quvchisi", attempts: [{ test: "6-01-test", score: 25, total: 30, at: isoAt(2) }] });
seed("board/s1", { name: "Ali Valiyev", ev: [{ k: "01-test", p: 27, t: 30, at: realNow() - 3 * 86400000, c: "idc1" }, { k: "02-test", p: 12, t: 30, at: realNow() - 86400000, c: "idc1" }] });
seed("board/s4", { name: "Markaz O'quvchisi", ev: [{ k: "3-01-test", p: 25, t: 30, at: realNow() - 2 * 86400000, c: "idc3" }] });

// ═════════════════════ SINOVLAR ═════════════════════
await step("Sayt: /config.js Cloudflare'dagi FIREBASE_CONFIG dan beriladi", async () => {
  const r = await worker.fetch(new Request("https://w.test/config.js"), env, ctx);
  const t = await r.text();
  assert.match(t, /window\.FIREBASE_CONFIG/); assert.match(t, /"projectId": "ms-test"/); assert.match(t, /"apiKey": "AIzaTEST"/);
  const g = await worker.fetch(new Request("https://w.test/api/ai"), env, ctx);
  assert.equal((await g.json()).firebase, true);
});

await step("/tg/setup: webhook, buyruqlar, menyu tugmasi, tavsif", async () => {
  const bad = await worker.fetch(new Request("https://w.test/tg/setup?key=xato"), env, ctx); assert.equal(bad.status, 403);
  const r = await worker.fetch(new Request("https://w.test/tg/setup?key=sir"), env, ctx);
  const j = await r.json(); assert.equal(j.ok, true);
  const wh = calls.find(c => c.method === "setWebhook"); assert.equal(wh.p.url, "https://w.test/tg/webhook"); assert.equal(wh.p.secret_token, "sir");
  assert.match(calls.find(c => c.method === "setMyDescription").p.description, /Milliy Sertifikat/);
  const wrong = await worker.fetch(new Request("https://w.test/tg/webhook", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "x" }, body: "{}" }), env, ctx);
  assert.equal(wrong.status, 403);
});

await step("Mehmon: /start — brend va kirish tugmasi", async () => {
  await say(1001, "/start");
  assert.match(lastText(1001), /Milliy Sertifikat · Ona tili platformasining rasmiy boti/);
  { const raw = calls.filter(c => c.method === "sendMessage" && String(c.raw.chat_id) === "1001").pop().raw.text; assert.match(raw, /töliq platforma/); assert.match(raw, /tekşiriladi/); assert.match(raw, /@akbaraliabdullayev/); }
  assert.ok(btns(sentTo(1001).at(-1)).includes("m:login"));
});

await step("Kirish: login@ms-login.uz, parol o'chiriladi, 5 xato → 15 daqiqa blok", async () => {
  await tap(1001, "m:login"); await say(1001, "Ali");
  await say(1001, "xato1");
  assert.equal(authEmails.at(-1), "ali@ms-login.uz");
  assert.ok(sentTo(1001).some(c => c.method === "deleteMessage"));
  assert.match(lastText(1001), /noto'g'ri \(1\/5\)/);
  for(let i = 2; i <= 5; i++){ await say(1001, "Ali"); await say(1001, "xato" + i); }
  assert.match(lastText(1001), /5 marta noto'g'ri/);
  await tap(1001, "m:login"); assert.match(lastText(1001), /daqiqadan keyin/);
  skip(16);
  await tap(1001, "m:login"); await say(1001, "ali"); await say(1001, "parol123");
  assert.match(lastText(1001), /Xush kelibsiz, Ali Valiyev/);
  assert.equal(read("tgusers/s1").chat, 1001);
  assert.ok(JSON.stringify(sentTo(1001).at(-1).p.reply_markup).includes("Kunlik savollar"));
});

await step("Natijalarim: mavzu nomlari kitobdan, zaif mavzu va o'tish foizi (guruh 70%)", async () => {
  await say(1001, "📊 Natijalarim");
  const t = lastText(1001);
  assert.match(t, /Universal · 2-mavzu · test — 12\/30/);
  assert.match(t, /Takrorlash kerak<\/b> \(o'tish 70%\)/);
  assert.match(t, /Universal 2-mavzu|Universal · 2-mavzu — 4\d%/);
  assert.match(t, /Ball: <b>39<\/b>/);
});

await step("Kunlik savollar: AI zaif mavzudan o'zbekcha savol tuzadi, seriya 🕯️", async () => {
  const items = [0, 1, 2, 3, 4].map(i => ({ q: `${i + 2} ga bo'linadigan son qaysi? (${i})`, o: [String(10 * (i + 2)), "7", "11", "13"], a: 0, e: "Bo'linish belgisi.", tp: "Bo'linish" }));
  let prompt = "";
  const g0 = env.__gemini; env.__gemini = async a => { prompt = a.parts[0].text; return JSON.stringify({ items }); };
  await say(1001, "⚡ Kunlik savollar");
  env.__gemini = g0;
  assert.match(prompt, /Undosh tovushlar \(Universal · 2-mavzu\)/);
  assert.match(prompt, /o'zbek tilida/);
  assert.match(prompt, /Milliy sertifikat \(ona tili\)/);
  const d = read("tgdaily/s1"); assert.equal(d.src, "ai"); assert.equal(d.course, "idc1"); assert.equal(d.items.length, 5);
  for(let i = 0; i < 5; i++){ const it = read("tgdaily/s1").items[i]; await tap(1001, `dq:${i}:${i === 4 ? (it.a + 1) % 4 : it.a}`); }
  const t = lastText(1001);
  assert.match(t, /4\/5/); assert.match(t, /🕯️ Seriya: <b>1 kun/);
  assert.equal(read("tgstats/s1").streak, 1);
  await tap(1001, "dq:0:0"); assert.match(calls.at(-1).p.text || "", /javob berilgan|eskirgan/);
});

await step("Kunlik savollar: AI ishlamasa — kitobdagi savollar (LaTeX → oddiy matn)", async () => {
  OFFSET += 86400000;                                         // ertasi kun
  await say(1001, "⚡ Kunlik savollar");
  const d = read("tgdaily/s1"); assert.equal(d.src, "bank"); assert.equal(d.items.length, 5);
  const q = sentTo(1001).filter(c => /Savol 1\/5/.test(c.p.text || "")).at(-1).p.text;
  assert.ok(!/\$|\\frac|\\cdot/.test(q), "LaTeX qolmasligi kerak: " + q);
  const book = JSON.parse(fs.readFileSync(path.join(ROOT, "mavzular/02.json"), "utf8")).mcq.length
    + JSON.parse(fs.readFileSync(path.join(ROOT, "mavzular/01.json"), "utf8")).mcq.length;
  assert.ok(book > 0);
});

await step("Kunlik savollar: 'faqat kitobdan' sozlamasi — AI chaqirilmaydi", async () => {
  seed("config/tgbot", { dailyBookOnly: true }); skip(2);
  OFFSET += 86400000;
  let called = false; const g0 = env.__gemini; env.__gemini = async () => { called = true; return "{}"; };
  await say(1001, "⚡ Kunlik savollar");
  env.__gemini = g0;
  assert.equal(called, false); assert.equal(read("tgdaily/s1").src, "bank");
  seed("config/tgbot", { dailyBookOnly: false }); skip(2);
});

await step("AI ustoz: matnli savol, kunlik limit (aiuse)", async () => {
  await say(1001, "🤖 AI ustoz");
  await say(1001, "2x + 3 = 11 ni yeching");
  assert.match(lastText(1001), /<b>Yechim:<\/b>/); assert.match(lastText(1001), /Bugun yana 14 ta/);
  assert.equal(read("aiuse/s1").n, 1);
  await say(1001, "⬅️ Menyu");
});

await step("To'lov qilmagan o'quvchi qulflanadi; chek ustoz va adminlarga boradi", async () => {
  await say(2001, "/start"); await tap(2001, "m:login"); await say(2001, "vali"); await say(2001, "parol123");
  await say(2001, "⚡ Kunlik savollar");
  const t = lastText(2001);
  assert.match(t, /Obuna muddati tugagan/); assert.match(t, /Karta: <code>\d{4} \d{4} \d{4} \d{4}<\/code>/); assert.match(t, /150 000 so'm/); assert.match(t, /Akbarali Abdullayev/);
  // xodimlar botga kiradi
  for(const [chat, login] of [[3001, "karim"], [4001, "admin"], [5001, "sub"], [6001, "lola"]]){ await say(chat, "/start"); await tap(chat, "m:login"); await say(chat, login); await say(chat, "parol123"); }
  await tap(2001, "rc:s2");
  await say(2001, undefined, { photo: [{ file_id: "chek1", file_size: 5000 }], caption: "Click orqali" });
  const id = list("tgpay")[0].split("/")[1];
  const rec = read("tgpay/" + id); assert.equal(rec.status, "new"); assert.equal(rec.uid, "s2");
  const got = new Set(calls.filter(c => c.method === "sendPhoto").map(c => String(c.p.chat_id)));
  assert.ok(got.has("3001") && got.has("4001") && got.has("5001"), [...got].join(","));
  assert.ok(!got.has("6001"), "boshqa (markaz) ustozi ko'rmasligi kerak");
});

await step("Ustoz chekni +1 oy tasdiqlaydi: saytdagi paidUntil (YYYY-MM-DD) kalendar oyi, payReq tozalanadi", async () => {
  const id = list("tgpay")[0].split("/")[1];
  await tap(3001, `pa:${id}:1`, 50, "💳 Yangi to'lov cheki");
  const u = read("users/s2");
  const exp = (() => { const [y, m, d] = iso(0).split("-").map(Number); const t = new Date(Date.UTC(y, m, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(d, last)); return t.toISOString().slice(0, 10); })();
  assert.equal(u.paidUntil, exp); assert.equal(u.payReq, "");
  assert.equal(read("tgpay/" + id).status, "ok");
  assert.match(allText(2001), /To'lov tasdiqlandi/);
  await tap(4001, `pa:${id}:1`, 51); assert.match(calls.at(-1).p.text || "", /allaqachon/);
  skip(2);
  await say(2001, "⚡ Kunlik savollar");
  assert.ok(!/Obuna muddati tugagan/.test(lastText(2001)));
});

await step("Bepul o'quvchi va to'lov tizimi o'chiq bo'lsa — qulf yo'q", async () => {
  seed("config/pay", { on: false, card: "8600123456789012" }); skip(2);
  seed("users/s2", { name: "Vali Karimov", login: "vali", role: "student", createdBy: "t1", paidUntil: iso(-5) }); skip(2);
  await say(2001, "💳 To'lov");
  assert.match(lastText(2001), /Bepul \(to'lov tizimi o'chirilgan\)/);
  seed("config/pay", { on: true, card: "8600123456789012", holder: "Akbarali Abdullayev", price: "150000" }); skip(2);
});

await step("Ota-ona: havola orqali ulanadi, farzand kartasi, ustozga yozadi, ustoz javob beradi", async () => {
  await say(1001, "👤 Profil");
  await tap(1001, "pl:s1");
  const link = lastText(1001).match(/start=p_([A-Z0-9]+)/)[1];
  await say(7001, "/start p_" + link);
  assert.match(lastText(7001), /Farzandingiz: <b>Ali Valiyev/);
  assert.match(allText(1001), /Ota-onangiz/);
  await say(7001, "📊 Farzandim");
  const t = lastText(7001); assert.match(t, /MS-1 guruh/); assert.match(t, /20 kun qoldi|gacha/);
  await say(7001, "✉️ Ustozga yozish");
  await say(7001, "Assalomu alaykum, farzandim qanday o'qiyapti?");
  assert.ok(sentTo(3001).some(c => c.method === "copyMessage"));
  await tap(3001, "rp:7001"); await say(3001, "Yaxshi, lekin 2-mavzuni takrorlasin.");
  assert.ok(sentTo(7001).some(c => c.method === "copyMessage"));
});

await step("Ustoz: faqat o'z guruhi, guruh kartasi, nofaollar eslatmasi navbat orqali", async () => {
  await say(3001, "👥 Guruhlarim");
  const kb = btns(sentTo(3001).at(-1)); assert.ok(kb.includes("g:g1") && !kb.includes("g:g2"));
  await tap(3001, "g:g1");
  const t = calls.filter(c => c.method === "editMessageText" && String(c.p.chat_id) === "3001").at(-1).p.text;
  assert.match(t, /MS-1 guruh/); assert.match(t, /O'tish foizi: 70%/); assert.match(t, /O'quvchilar: <b>3<\/b>/);
  await tap(3001, "gi:g1");
  assert.match(lastText(3001), /Nofaollar/);
  await tap(3001, "gir:g1");
  assert.ok(list("tgqueue").length >= 1);
  await worker.fetch(new Request("https://w.test/tg/cron?key=sir"), env, ctx);
  assert.equal(list("tgqueue").length, 0);
  await tap(3001, "g:g2"); assert.match(lastText(3001), /Ruxsat yo'q/);
});

await step("Ustoz o'quvchi qidiradi, kartadan +1 oy beradi", async () => {
  await say(3001, "🔎 O'quvchi qidirish"); await say(3001, "sardor");
  assert.ok(btns(sentTo(3001).at(-1)).includes("us:s3"));
  await tap(3001, "us:s3"); assert.match(lastText(3001), /Bepul/);
});

await step("Yordamchi admin markaz guruhini ko'rmaydi; admin hammasini ko'radi", async () => {
  await say(5001, "👥 Guruhlar");
  const kb = btns(sentTo(5001).at(-1)); assert.ok(kb.includes("g:g1") && !kb.includes("g:g2"));
  await say(4001, "👥 Guruhlar");
  const kb2 = btns(sentTo(4001).at(-1)); assert.ok(kb2.includes("g:g1") && kb2.includes("g:g2"));
});

await step("To'lovlar bo'limi: saytdagi «To'lov qildim» so'rovlari ham ko'rinadi", async () => {
  seed("users/s4", { name: "Markaz O'quvchisi", login: "markaz1", role: "student", paidUntil: iso(-2), payReq: iso(0) }); skip(2);
  await say(4001, "🔔 To'lovlar");
  assert.match(lastText(4001), /Saytda «To'lov qildim» bosganlar:<\/b> 1/);
});

await step("Statistika: matn, grafik rasm, PDF (brend bilan)", async () => {
  await say(4001, "📊 Statistika");
  const t = lastText(4001); assert.match(t, /STATISTIKA/); assert.match(t, /Guruhlar/);
  await tap(4001, "stc:w");
  assert.ok(calls.some(c => c.method === "sendPhoto" && c.p.photo && c.p.photo.filename === "faollik.png"));
  await tap(4001, "stp:w");
  const doc = calls.filter(c => c.method === "sendDocument").at(-1).p.document;
  assert.match(doc.filename, /^MS_Statistika_/);
  const pdf = Buffer.from(doc.bytes).toString("latin1");
  assert.ok(pdf.startsWith("%PDF-1.4")); assert.match(pdf, /MS ONA TILI/); assert.match(pdf, /ms_onatili_bot/);
});

await step("Reyting: guruh, davrlar, PDF", async () => {
  await say(1001, "🏆 Reyting");
  const t = lastText(1001); assert.match(t, /REYTING<\/b> · MS-1 guruh/); assert.match(t, /Ali Valiyev/);
  await tap(1001, "rtp:me:a");
  assert.match(calls.filter(c => c.method === "sendDocument").at(-1).p.document.filename, /^MS_Reyting_/);
});

await step("Markazlar: rahbar havolasi va markaz hisoboti", async () => {
  await say(4001, "🏫 Markazlar");
  await tap(4001, "ce:c1"); assert.match(lastText(4001), /Ilm markazi/); assert.match(lastText(4001), /Markaz guruhi/);
  await tap(4001, "cel:c1");
  const code = lastText(4001).match(/start=m_([A-Z0-9]+)/)[1];
  await say(8001, "/start m_" + code);
  assert.match(lastText(8001), /Ilm markazi<\/b> rahbari/);
  await say(8001, "📈 Markaz hisoboti");
  assert.match(lastText(8001), /STATISTIKA/);
});

await step("Admin: ommaviy xabar hammaga (navbat), bloklagan foydalanuvchi belgilanadi", async () => {
  seed("tgchats/999", { role: "parent", kids: ["s1"], name: "Bloklagan" }); skip(2);
  await say(4001, "📢 Xabar yuborish");
  await tap(4001, "bca:all:x");
  await say(4001, "Ertaga mock test bo'ladi!");
  await tap(4001, "bcok");
  await worker.fetch(new Request("https://w.test/tg/cron?key=sir"), env, ctx);
  const got = new Set(calls.filter(c => c.method === "copyMessage" && String(c.p.from_chat_id) === "4001").map(c => String(c.p.chat_id)));
  for(const id of ["1001", "2001", "3001", "7001"]) assert.ok(got.has(id), "yetmadi: " + id);
  assert.equal(read("tgchats/999").blocked, true);
});

await step("Admin: sozlamalar — karta (16 raqam), kunlik savollar soni, 'faqat kitobdan'", async () => {
  await say(4001, "⚙️ Bot sozlamalari");
  assert.ok(btns(sentTo(4001).at(-1)).includes("st:dailyBookOnly"));
  await tap(4001, "st:card"); await say(4001, "8600 12");
  assert.match(lastText(4001), /16 ta raqam/);
  await say(4001, "9860 1111 2222 3333\nYangi Egasi");
  const p = read("config/pay"); assert.equal(p.card, "9860111122223333"); assert.equal(p.holder, "Yangi Egasi"); assert.equal(p.on, true);
  await tap(4001, "st:dailyCount"); assert.equal(read("config/tgbot").dailyCount, 7);
});

await step("Cron: 09:00 kunlik eslatma (qulflanganlarga emas), 19:00 to'lov eslatmasi, 21:00 statistika, dushanba hisobotlari", async () => {
  seed("users/s2", { name: "Vali Karimov", login: "vali", role: "student", paidUntil: iso(-1) });
  seed("users/s1", { name: "Ali Valiyev", login: "ali", role: "student", createdBy: "t1", paidUntil: iso(3) });
  skip(5);
  setTashkent(9, 5);
  const n0 = calls.length;
  await worker.scheduled({}, env, ctx); await flush();
  await worker.scheduled({}, env, ctx); await flush();
  const morning = calls.slice(n0).filter(c => /Bugungi .* savol/.test(c.p.text || ""));
  assert.ok(morning.some(c => String(c.p.chat_id) === "1001")); assert.ok(!morning.some(c => String(c.p.chat_id) === "2001"));
  setTashkent(19, 5);
  seed("users/s1", { name: "Ali Valiyev", login: "ali", role: "student", createdBy: "t1", paidUntil: iso(3) }); skip(2);
  const n1 = calls.length;
  await worker.scheduled({}, env, ctx); await flush(); await worker.scheduled({}, env, ctx); await flush();
  const ev = calls.slice(n1).map(c => String(c.p.chat_id) + ":" + (c.p.text || "")).join("\n");
  assert.match(ev, /1001:💳 <b>To'lov eslatmasi<\/b>[\s\S]*3 kundan keyin/);
  assert.match(ev, /7001:💳 <b>To'lov eslatmasi/);
  setTashkent(21, 10); skip(1);
  const n2 = calls.length;
  await worker.scheduled({}, env, ctx); await flush(); await worker.scheduled({}, env, ctx); await flush();
  assert.ok(calls.slice(n2).some(c => String(c.p.chat_id) === "4001" && /KUNLIK STATISTIKA/.test(c.p.text || "")));
  setTashkent(10, 5, 1); skip(1);
  const n3 = calls.length;
  for(let i = 0; i < 3; i++){ await worker.scheduled({}, env, ctx); await flush(); }
  const wk = calls.slice(n3);
  assert.ok(wk.some(c => String(c.p.chat_id) === "3001" && /Haftalik hisobot — MS-1 guruh/.test(c.p.text || "")));
  assert.ok(wk.some(c => String(c.p.chat_id) === "7001" && /Haftalik hisobot — Ali Valiyev/.test(c.p.text || "")));
  assert.ok(wk.some(c => String(c.p.chat_id) === "8001" && /MARKAZ · HAFTALIK/.test(c.p.text || "")));
});

await step("Mini App panel: initData bilan statistika, reyting, o'quvchi ko'rinishi", async () => {
  // cron sinovi soatni dushanbaga suradi — o'quvchi to'lovi qaysi kunda ishga tushirilmasin, amal qilib tursin
  seed("users/s1", { name: "Ali Valiyev", login: "ali", role: "student", createdBy: "t1", paidUntil: iso(30) }); skip(2);
  const api = async (tgId, body) => { const r = await worker.fetch(new Request("https://w.test/api/tg/app", { method: "POST", body: JSON.stringify({ initData: String(tgId), ...body }) }), env, ctx); return [r.status, await r.json()]; };
  let [st, j] = await api(4001, { action: "init" }); assert.equal(st, 200); assert.equal(j.role, "admin"); assert.ok(j.groups.length >= 2);
  [st, j] = await api(4001, { action: "stats", period: "w" }); assert.equal(st, 200); assert.ok(j.students >= 4);
  [st, j] = await api(1001, { action: "me" }); assert.equal(j.name, "Ali Valiyev"); assert.ok(j.weak.some(w => /Universal · 2-mavzu/.test(w.label)));
  [st, j] = await api(1001, { action: "stats" }); assert.equal(st, 403);
  [st] = await api(424242, { action: "init" }); assert.equal(st, 403);
  const page = await (await worker.fetch(new Request("https://w.test/tg/app"), env, ctx)).text();
  assert.match(page, /MS ONA TILI/); assert.ok(!/SAT/.test(page));
  const script = page.split("<script>")[1].split("</script>")[0];
  new Function(script);                               // sintaksis tekshiruvi
});

await step("Sayt API: Telegramni ulash havolasi va test natijasi xabari", async () => {
  const r = await worker.fetch(new Request("https://w.test/api/tg/code", { method: "POST", headers: { authorization: "Bearer id-s1" } }), env, ctx);
  const j = await r.json(); assert.match(j.link, /^https:\/\/t\.me\/ms_onatili_bot\?start=c_/);
  seed("results/s1", { name: "Ali Valiyev", attempts: [{ test: "03-test", score: 24, total: 30, at: new Date(Date.now()).toISOString() }] }); skip(2);
  const n = calls.length;
  const r2 = await worker.fetch(new Request("https://w.test/api/tg/notify", { method: "POST", headers: { authorization: "Bearer id-s1" } }), env, ctx);
  assert.equal((await r2.json()).ok, true);
  const msgs = calls.slice(n).map(c => c.p.text || "").join("\n");
  assert.match(msgs, /Test yakunlandi<\/b>\nUniversal · 3-mavzu · test/); assert.match(msgs, /24\/30/);
});

await step("Chiqish: /logout", async () => {
  await say(1001, "/logout"); await tap(1001, "pf:out");
  assert.equal(read("tgusers/s1"), null); assert.equal(read("tgchats/1001").role, "guest");
});


// ═════════════ To'lov faqat bot orqali: sayt → bot (to'liq tavsif) → chek → bir tugma bilan tasdiq ═════════════
const sapi = async (tok, p, body) => { const r = await worker.fetch(new Request("https://w.test/api/tg/" + p, { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), env, ctx); await flush(); return [r.status, await r.json()]; };
const photoMsg = (id, cap = "") => hook({ message: { message_id: ++mid, from: user(id), chat: { id, type: "private" }, photo: [{ file_id: "PH" + mid, width: 10, height: 10 }], caption: cap } });
const lastPay = () => { const ids = list("tgpay").map(x => x.split("/")[1]); return ids.map(id => ({ id, ...read("tgpay/" + id) })).sort((a, b) => a.at - b.at).at(-1); };

await step("To'lov: sayt narxlarni serverdan oladi (kurs, Pro, Max, ⚡ paketlar)", async () => {
  seed("config/plans", { on: true, free: { n: 3, ai: 3 }, pro: { price: "99 000", ai: 15 }, max: { price: "199000", ai: 40 } });
  seed("config/arena", { on: true, packs: "10:5000\n30:12000\n100:30000" }); skip(2);
  const [st, j] = await sapi("id-s2", "payopts");
  assert.equal(st, 200);
  assert.deepEqual(j.opts.map(o => o.kind), ["course", "pro", "max", "en"]);
  assert.equal(j.opts[1].price, 99000); assert.equal(j.opts[3].packs[1].n, 30);
  const [st2, e] = await sapi("id-s2", "pay", { kind: "pro", months: 0 }); assert.equal(st2, 200);   // 0 → 1 oy
  const [st3] = await sapi("id-s2", "pay", { kind: "en", pack: 7 }); assert.equal(st3, 400);       // bunday paket yo'q
  const [st4] = await sapi("bad", "pay", { kind: "pro", months: 1 }); assert.equal(st4, 401);
});

let payLink;
await step("To'lov: saytdan botga — kirish majburiy (login + parol), keyin to'liq tavsif va summa", async () => {
  const [, j] = await sapi("id-s2", "pay", { kind: "pro", months: 3, amount: 1 });   // summa saytdan qabul qilinmaydi
  assert.match(j.link, /^https:\/\/t\.me\/ms_onatili_bot\?start=y_/); assert.equal(j.amount, 297000);
  assert.match(j.desc, /Pro tarif — 3 oy · Vali Karimov \(vali\) · MS-1 guruh/);
  payLink = j.link.split("start=")[1];
  await say(7001, "/start " + payLink);
  assert.match(lastText(7001), /loginingizni/);
  await say(7001, "vali"); await say(7001, "xato");
  assert.match(lastText(7001), /noto'g'ri \(1\/5\)/);
  await say(7001, "vali"); await say(7001, "parol123");
  const t = lastText(7001);
  assert.match(t, /⭐ Pro tarif — 3 oy/); assert.match(t, /297 000 so'm/); assert.match(t, /Karta: <code>\d{4} \d{4} \d{4} \d{4}<\/code>/); assert.match(t, /MS-1 guruh/);
  assert.match(btns(lastWithKb(7001)), /ry:/);
  assert.equal(read("tgusers/s2").chat, 7001);
});

await step("To'lov: boshqa akkaunt bilan kirsa — ogohlantirish", async () => {
  const [, j] = await sapi("id-s2", "pay", { kind: "max", months: 1 });
  await say(8001, "/start " + j.link.split("start=")[1]); await say(8001, "sub"); await say(8001, "parol123");
  assert.match(lastText(8001), /boshqa akkaunt uchun/);
  await say(8001, "/logout"); await tap(8001, "pf:out");
});

let pid;
await step("To'lov: chek adminga tayyor tavsif va «✅ Tasdiqlash» tugmasi bilan boradi", async () => {
  const code = payLink.slice(2);
  await tap(7001, "ry:" + code);
  assert.match(lastText(7001), /chekining/);
  await photoMsg(7001, "Payme orqali");
  const r = lastPay(); pid = r.id;
  assert.equal(r.kind, "pro"); assert.equal(r.months, 3); assert.equal(r.amount, 297000); assert.equal(r.uid, "s2");
  assert.equal(read("tgcodes/" + code), null);                       // havola bir martalik
  const toAdmin = sentTo(4001).filter(c => c.method === "sendPhoto").at(-1);
  assert.match(toAdmin.p.caption, /⭐ Pro tarif — 3 oy/); assert.match(toAdmin.p.caption, /297 000 so'm/); assert.match(toAdmin.p.caption, /Vali Karimov \(vali\)/); assert.match(toAdmin.p.caption, /Payme orqali/);
  assert.match(btns(toAdmin), new RegExp(`pa:${pid}:i`)); assert.match(btns(toAdmin), /Tasdiqlash: Pro \+3 oy/);
  assert.match(lastText(7001), /Chek adminga yuborildi/);
});

await step("To'lov: ustoz tarifni tasdiqlay olmaydi, admin bir tugma bilan tasdiqlaydi → saytda Pro ochiladi", async () => {
  await tap(3001, `pa:${pid}:i`, 60, "💳 Yangi to'lov cheki");
  assert.match(JSON.stringify(calls.at(-1).p), /admin tasdiqlaydi/);
  await tap(4001, `pe:${pid}`, 61, "💳 Yangi to'lov cheki");
  assert.equal(calls.at(-1).method, "editMessageReplyMarkup"); assert.match(btns(calls.at(-1)), /\+6 oy/);
  await tap(4001, `pb:${pid}`, 61, "💳 Yangi to'lov cheki");
  await tap(4001, `pa:${pid}:i`, 61, "💳 Yangi to'lov cheki");
  const u = read("users/s2"); assert.equal(u.plan, "pro");
  const t0 = new Date(Date.now() + 300 * 60000), ex = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + 3, 1));   // oy oxiri qisqarsa — oy oxiri (sayt kabi)
  assert.equal(u.planUntil.slice(0, 7), ex.toISOString().slice(0, 7));
  assert.equal(read("tgpay/" + pid).status, "ok"); assert.match(read("tgpay/" + pid).res, /Pro \+3 oy/);
  assert.match(allText(7001), /Pro<\/b> tarif <b>.*<\/b> gacha faol/);
  const nf = [...docs.keys()].filter(x => x.startsWith("notif/s2/items/"));
  assert.ok(nf.some(k => /To'lov tasdiqlandi: ⭐ Pro \+3 oy/.test(read(k).text) && read(k).type === "plan"));
  await tap(4001, `pa:${pid}:i`, 61); assert.match(JSON.stringify(calls.at(-1).p), /allaqachon/);
});

await step("To'lov: bot menyusida tanlash (⚡ paket), rad etish sababi bilan, boshqa variant bilan tasdiqlash", async () => {
  await say(7001, "💳 To'lov");
  const m = lastWithKb(7001); assert.match(lastText(7001), /⭐ Pro tarif: .* gacha/); assert.match(btns(m), /po:s2:en:30/); assert.match(btns(m), /po:s2:max:1/);
  await tap(7001, "po:s2:en:30");
  assert.match(lastText(7001), /30 ⚡ Arena energiyasi/); assert.match(lastText(7001), /12 000 so'm/);
  const code = btns(lastWithKb(7001)).match(/ry:([A-Z0-9]+)/)[1];
  await tap(7001, "ry:" + code); await photoMsg(7001);
  let r = lastPay(); assert.equal(r.kind, "en"); assert.equal(r.pack, 30);
  await tap(4001, `pr:${r.id}`, 70, "💳 Yangi to'lov cheki"); assert.match(btns(calls.at(-1)), /Summa to'liq emas/);
  await tap(4001, `pn:${r.id}:1`, 70, "💳 Yangi to'lov cheki");
  assert.equal(read("tgpay/" + r.id).status, "no"); assert.equal(read("tgpay/" + r.id).reason, "Summa to'liq emas");
  assert.match(allText(7001), /Sabab: <b>Summa to'liq emas<\/b>/);
  seed("arena/s2", { en: 3, xp: 120, sxp: 50, games: 4, wins: 2, enDay: 1, sDay: 0, open: false, season: "2026-11" });
  await tap(7001, "po:s2:en:30"); const code2 = btns(lastWithKb(7001)).match(/ry:([A-Z0-9]+)/)[1];
  await tap(7001, "ry:" + code2); await photoMsg(7001); r = lastPay();
  await tap(4001, `pa:${r.id}:e50`, 71, "💳 Yangi to'lov cheki");
  const a = read("arena/s2"); assert.equal(a.en, 53); assert.equal(a.xp, 120); assert.equal(a.games, 4);
  assert.match(allText(7001), /50 ⚡<\/b> qo'shildi/);
});

await step("To'lov: ochiq o'quvchi telefon raqam bilan kiradi, kurs to'lovi so'ralmaydi, qulf yo'q", async () => {
  seed("users/s9", { name: "Sardor Karimov", login: "998901234567", role: "student", open: true, phone: "99890****67", createdAt: isoAt(1) }); skip(2);
  await say(9001, "/start"); await tap(9001, "m:login"); await say(9001, "+998 (90) 123-45-67"); await say(9001, "parol123");
  assert.match(allText(9001), /Xush kelibsiz, Sardor Karimov/);
  await say(9001, "⚡ Kunlik savollar"); assert.ok(!/Obuna muddati tugagan/.test(lastText(9001)));
  await say(9001, "💳 To'lov");
  const b = btns(lastWithKb(9001)); assert.ok(!/:course:/.test(b)); assert.match(b, /po:s9:pro:1/); assert.match(lastText(9001), /Tarif: Free/);
  const [, j] = await sapi("id-s9", "payopts"); assert.deepEqual(j.opts.map(o => o.kind), ["pro", "max", "en"]);
});


// ═════════════ v20: cheklar saytda, Telegram guruhlar, viktorina, rasmli natijalar, motivatsiya ═════════════
const grpMsg = (chatId, fromId, text, title = "MS-1 chat") => hook({ message: { message_id: ++mid, from: user(fromId), chat: { id: chatId, type: "supergroup", title }, text } });
const grpTap = (chatId, fromId, data, msgId = 9) => hook({ callback_query: { id: "cb" + mid++, from: user(fromId), data, message: { message_id: msgId, chat: { id: chatId, type: "supergroup", title: "MS-1 chat" } } } });

await step("Cheklar saytda: adminga 🔔, ro'yxat, chek rasmi, saytdan rad etish/tasdiqlash", async () => {
  await tap(7001, "po:s2:max:1"); const code = btns(lastWithKb(7001)).match(/ry:([A-Z0-9]+)/)[1];
  await tap(7001, "ry:" + code); await photoMsg(7001, "Click");
  const r = lastPay();
  const nf = [...docs.keys()].filter(k => k.startsWith("notif/a1/items/")).map(k => read(k)).find(x => /Yangi chek: Vali Karimov — 💎 Max tarif — 1 oy · 199 000 so'm/.test(x.text));
  assert.ok(nf, "adminning saytdagi 🔔 xabari"); assert.equal(nf.type, "pay");
  let [st, j] = await sapi("id-s2", "pays"); assert.equal(st, 403);
  [st, j] = await sapi("id-a1", "pays"); assert.equal(st, 200);
  const it = j.list.find(x => x.id === r.id); assert.equal(it.status, "new"); assert.equal(it.amount, 199000); assert.equal(it.name, "Vali Karimov"); assert.equal(typeof j.staffLinked, "boolean");
  const f = await worker.fetch(new Request("https://w.test/api/tg/payfile", { method: "POST", headers: { authorization: "Bearer id-a1", "content-type": "application/json" }, body: JSON.stringify({ id: r.id }) }), env, ctx);
  assert.equal(f.status, 200); assert.equal(f.headers.get("content-type"), "image/jpeg"); assert.equal((await f.arrayBuffer()).byteLength, 3);
  [st, j] = await sapi("id-t1", "paydecide", { id: r.id, opt: "i" }); assert.equal(st, 400); assert.match(j.error, /admin tasdiqlaydi/);
  [st, j] = await sapi("id-a1", "paydecide", { id: r.id, opt: "i" }); assert.equal(st, 200); assert.equal(j.status, "ok"); assert.match(j.res, /Max \+1 oy/);
  assert.equal(read("users/s2").plan, "max"); assert.match(allText(7001), /Max<\/b> tarif/);
  [st, j] = await sapi("id-a1", "paydecide", { id: r.id, opt: "i" }); assert.equal(st, 400); assert.match(j.error, /allaqachon/);
  await tap(7001, "po:s2:en:10"); const code2 = btns(lastWithKb(7001)).match(/ry:([A-Z0-9]+)/)[1]; await tap(7001, "ry:" + code2); await photoMsg(7001);
  const r2 = lastPay(); [st, j] = await sapi("id-a1", "paydecide", { id: r2.id, reason: "Pul kelib tushmagan" });
  assert.equal(j.status, "no"); assert.equal(read("tgpay/" + r2.id).reason, "Pul kelib tushmagan"); assert.match(allText(7001), /Sabab: <b>Pul kelib tushmagan/);
});

let G1 = -100555;
await step("Guruh: botdan «Guruhga qo'shish» tugmasi → startgroup → avtomatik ulanadi", async () => {
  await say(4001, "👥 Telegram guruhlar"); assert.match(lastText(4001), /Hali ulangan guruh yo'q/);
  await tap(4001, "gn"); assert.match(btns(lastWithKb(4001)), /gn:all/); assert.match(btns(lastWithKb(4001)), /gn:g1/);
  await tap(4001, "gn:g1");
  const link = JSON.parse(btns(lastWithKb(4001))).inline_keyboard[0][0].url;
  assert.match(link, /^https:\/\/t\.me\/ms_onatili_bot\?startgroup=g_[A-Z0-9]+&admin=post_messages$/);
  await grpMsg(G1, 4001, "/start@ms_onatili_bot " + link.split("startgroup=")[1].split("&")[0]);
  const G = read("tggroups/" + G1); assert.equal(G.gid, "g1"); assert.equal(G.byName, "Akbarali Abdullayev"); assert.equal(G.on.quiz, true);
  assert.match(lastText(G1), /boti ulandi/); assert.match(lastText(G1), /MS-1 guruh/);
});

await step("Guruh: /ulash (ustoz), begona rad etiladi, /sozlash, /uzish, botni chiqarish", async () => {
  const G2 = -100666;
  await grpMsg(G2, 7001, "/ulash"); assert.match(lastText(G2), /faqat platformadagi ustoz yoki admin/);
  await grpMsg(G2, 3001, "/ulash@ms_onatili_bot"); assert.match(btns(lastWithKb(G2)), /gk:g1/); assert.ok(!/gk:all/.test(btns(lastWithKb(G2))));
  await grpTap(G2, 7001, "gk:g1"); assert.equal(read("tggroups/" + G2), null);
  await grpTap(G2, 3001, "gk:g2"); assert.equal(read("tggroups/" + G2), null);           // boshqa ustozning guruhi
  await grpTap(G2, 3001, "gk:g1"); assert.equal(read("tggroups/" + G2).gid, "g1");
  await grpMsg(G2, 3001, "/sozlash"); assert.match(btns(lastWithKb(G2)), /gs:quiz/);
  await grpTap(G2, 3001, "gs:quiz"); assert.equal(read("tggroups/" + G2).on.quiz, false);
  await grpTap(G2, 3001, "gs:qn"); assert.equal(read("tggroups/" + G2).qn, 4);
  await grpMsg(G2, 3001, "/uzish"); assert.equal(read("tggroups/" + G2), null);
  await grpTap(G2, 3001, "gk:g1"); await hook({ my_chat_member: { chat: { id: G2, type: "supergroup" }, new_chat_member: { status: "kicked" } } }); assert.equal(read("tggroups/" + G2), null);
  await say(4001, "👥 Telegram guruhlar"); assert.match(lastText(4001), /MS-1 chat → MS-1 guruh/);
});

await step("Guruh: 21:00 — albom: reyting kartasi + xulosa kartasi, tagida qisqa matn", async () => {
  seed("board/s1", { name: "Ali Valiyev", ev: [{ k: "03-test", p: 24, t: 30, at: Date.now() - 3600e3, c: "idc1" }, { k: "02-test", p: 10, t: 30, at: Date.now() - 86400e3 - 3600e3, c: "idc1" }] });
  seed("board/s2", { name: "Vali Karimov", ev: [{ k: "01-test", p: 18, t: 30, at: Date.now() - 7200e3 }] });
  seed("results/s2", { name: "Vali Karimov", attempts: [{ test: "01-test", score: 18, total: 30, at: new Date(Date.now() - 7200e3).toISOString() }] });
  seed("results/s1", { name: "Ali Valiyev", attempts: [{ test: "03-test", score: 24, total: 30, at: new Date(Date.now() - 3600e3).toISOString() }] }); skip(2);
  setTashkent(21, 5); const n0 = calls.length; charts.length = 0;
  for(let i = 0; i < 4; i++){ await worker.scheduled({}, env, ctx); await flush(); }
  const ph = calls.slice(n0).find(c => c.method === "sendMediaGroup" && String(c.p.chat_id) === String(G1));
  assert.ok(ph, "albom yuborildi"); assert.equal(ph.p.files, 2);
  const cap = ph.p.media[0].caption;
  assert.match(cap, /Kunlik reyting<\/b> · MS-1 guruh/); assert.match(cap, /🥇 <b>Ali Valiyev<\/b> — 24 ball/); assert.match(cap, /Eng ko'p o'sgan: <b>Vali Karimov<\/b> \(\+18 ball\)/);
  const cfgs = charts.filter(c => typeof c === "string" && c.includes("msCard")); assert.ok(cfgs.length >= 2, "2 ta karta");
  const P = cfg => JSON.parse(cfg.match(/\}\)\(c,(\{.*\})\);\}\}\]\}$/)[1]);
  const D = oldDeep(P(cfgs[0])), S2 = oldDeep(P(cfgs[1]));   // karta matni yangi alifboda; tekshiruv eski yozuvda
  assert.equal(D.k, "r"); assert.equal(D.per, "KUNLIK"); assert.equal(D.scope, "MS-1 guruh");
  assert.deepEqual(D.rows.map(r => [r.r, r.n, r.t, r.pc, r.p, r.d]), [[1, "Ali Valiyev", 1, 80, 24, 14], [2, "Vali Karimov", 1, 60, 18, 18]]);
  assert.deepEqual(D.idle, ["Sardor B."]); assert.equal(D.chips[0][1], "2 / 3"); assert.ok(D.rows[0].lv && D.rows[0].lc);
  assert.equal(S2.k, "s"); assert.equal(S2.act, 2); assert.equal(S2.tot, 3); assert.match(S2.grewT, /kechagiga nisbatan/); assert.equal(S2.grew[0].n, "Vali Karimov");
  for(const cfg of cfgs) new Function("return " + cfg)();      // sintaksis
});

await step("Viktorina: belgilangan vaqtda quiz so'rovnoma, javob hisobi, +2 Arena XP, kechki chempion", async () => {
  seed("tgchats/7001", Object.assign({}, read("tgchats/7001"))); skip(2);
  setTashkent(8, 10); const n0 = calls.length;
  for(let i = 0; i < 6 && !calls.slice(n0).some(c => c.method === "sendPoll"); i++){ await worker.scheduled({}, env, ctx); await flush(); }
  const poll = calls.slice(n0).find(c => c.method === "sendPoll"); assert.ok(poll, "viktorina yuborildi");
  assert.equal(poll.p.type, "quiz"); assert.equal(poll.p.is_anonymous, false); assert.equal(poll.p.options.length, 4); assert.ok(poll.p.question.length <= 300);
  const n1 = calls.length; for(let i = 0; i < 3; i++){ await worker.scheduled({}, env, ctx); await flush(); }
  assert.equal(calls.slice(n1).filter(c => c.method === "sendPoll").length, 0, "bir slotda bitta");
  // sinov: so'rovnoma ID ni qo'lda yozamiz (soxta Telegram poll obyektini qaytarmaydi)
  seed("tgquiz/P1", { chat: G1, gid: "g1", a: 2, at: Date.now(), day: dayKeyT() });
  const a0 = read("arena/s2"); const xp0 = a0.xp;
  await hook({ poll_answer: { poll_id: "P1", user: { id: 7001, first_name: "Vali" }, option_ids: [2] } });
  await hook({ poll_answer: { poll_id: "P1", user: { id: 9999, first_name: "Mehmon" }, option_ids: [1] } });
  const q = read(`tgqday/${G1}_${dayKeyT()}`); assert.equal(q.u["7001"].c, 1); assert.equal(q.u["7001"].name, "Vali Karimov"); assert.equal(q.u["9999"].c, 0);
  assert.equal(read("arena/s2").xp, xp0 + 2); assert.equal(read("arena/s2").stx, (a0.stDay === Math.floor((Date.now() + 18e6) / 864e5) ? a0.stx || 0 : 0) + 2);
});

await step("Dushanba: haftalik albom + Arena ligasi; ustozga pasayganlar/kirmaganlar shaxsan; o'quvchiga «siz» motivatsiya", async () => {
  seed("board/s3", { name: "Sardor Bepul", ev: [{ k: "01-test", p: 20, t: 30, at: Date.now() - 9 * 86400e3, c: "idc1" }] }); skip(2);
  setTashkent(10, 5, 1); const n0 = calls.length;
  for(let i = 0; i < 8; i++){ await worker.scheduled({}, env, ctx); await flush(); }
  const out = calls.slice(n0);
  const alb = out.find(c => (c.method === "sendPhoto" || c.method === "sendMediaGroup") && String(c.p.chat_id) === String(G1)); assert.ok(alb, "haftalik rasm");
  assert.match(alb.p.caption || alb.p.media[0].caption, /Haftalik reyting/);
  const staff = out.filter(c => (c.method === "sendPhoto" || c.method === "sendMessage") && ["3001", "4001"].includes(String(c.p.chat_id)) && /e'tibor kerak/.test(c.p.caption || c.p.text || ""));
  assert.ok(staff.length >= 1, "ustoz/adminga pasayganlar"); assert.match(staff[0].p.caption || staff[0].p.text, /Kirmagan|Pasayganlar/);
  assert.ok(!out.some(c => String(c.p.chat_id) === String(G1) && /Pasayganlar|Kirmagan/.test(c.p.caption || c.p.text || "")), "guruhga salbiy chiqmaydi");
  setTashkent(19, 5); const n1 = calls.length;
  for(let i = 0; i < 4; i++){ await worker.scheduled({}, env, ctx); await flush(); }
  const mot = calls.slice(n1).filter(c => c.method === "sendMessage" && /(edingiz|ko'rinmayapsiz|sog'indik|qodirsiz|pasaydi|tanaffus|qadamingizni|chempionning)/.test(c.p.text || ""));
  for(const m of mot){ assert.ok(!/\b(sen|seni|sening|eding|ajrat)\b/.test(m.p.text), "faqat «siz»: " + m.p.text); }
});

await step("Guruh: yangi turnir e'loni va tugagan turnir natijalari", async () => {
  seed("arenaTour/T1", { title: "Shanba turniri", start: new Date(Date.now() - 3 * 3600e3).toISOString(), end: new Date(Date.now() - 600e3).toISOString(), n: 10, at: new Date(Date.now() + 60e3).toISOString() });
  seed("arenaTourRes/T1_s1", { uid: "s1", tid: "T1", name: "Ali Valiyev", grp: "g1", score: 95, c: 9, n: 10, t: 120 });
  seed("arenaTourRes/T1_s2", { uid: "s2", tid: "T1", name: "Vali Karimov", grp: "g1", score: 80, c: 8, n: 10, t: 100 }); skip(2);
  OFFSET += (5 - new Date(Date.now() + 300 * 60000).getUTCMinutes() % 5) * 60000;
  const n0 = calls.length; for(let i = 0; i < 6; i++){ await worker.scheduled({}, env, ctx); await flush(); skip(1); }
  const tx = calls.slice(n0).filter(c => String(c.p.chat_id) === String(G1)).map(c => c.p.text || "").join("\n");
  assert.match(tx, /Turnir yakunlandi: Shanba turniri/); assert.match(tx, /🥇 Ali Valiyev — 95 ball/);
});

await step("Reyting rasmini istalgan vaqtda: /reyting → davr tugmalari, /reyting oylik, botdan guruhga", async () => {
  await grpMsg(G1, 4001, "/reyting"); assert.match(lastText(G1), /Qaysi reyting/); assert.match(btns(lastWithKb(G1)), /gx:d.*gx:w.*gx:m.*gx:a/s);
  let n0 = calls.length; await grpTap(G1, 7001, "gx:d"); assert.ok(!calls.slice(n0).some(c => /sendPhoto|sendMediaGroup/.test(c.method)), "o'quvchi bosa olmaydi");
  n0 = calls.length; charts.length = 0; await grpTap(G1, 4001, "gx:d");
  let ph = calls.slice(n0).find(c => /sendPhoto|sendMediaGroup/.test(c.method) && String(c.p.chat_id) === String(G1)); assert.ok(ph); assert.match((ph.p.caption || ph.p.media[0].caption), /Kunlik reyting/);
  assert.ok(charts.some(c => typeof c === "string" && c.includes("msCard") && c.includes("KUNLIK")));
  n0 = calls.length; await grpMsg(G1, 4001, "/reyting@ms_onatili_bot oylik");
  ph = calls.slice(n0).find(c => /sendPhoto|sendMediaGroup/.test(c.method) && String(c.p.chat_id) === String(G1)); assert.match((ph.p.caption || ph.p.media[0].caption), /Oylik reyting/);
  await tap(4001, "gr:" + G1); assert.match(btns(lastWithKb(4001)), new RegExp(`gr:${G1}:a`));
  n0 = calls.length; await tap(4001, `gr:${G1}:a`);
  ph = calls.slice(n0).find(c => /sendPhoto|sendMediaGroup/.test(c.method) && String(c.p.chat_id) === String(G1)); assert.match((ph.p.caption || ph.p.media[0].caption), /Umumiy reyting/);
  assert.match(lastText(4001), /Reyting guruhga yuborildi/);
});

console.log(`\n${passed} ta sinov o'tdi. Telegram chaqiruvlari: ${calls.length}, Firestore hujjatlari: ${docs.size}`);

// ═════════════ 45-topshiriq: esse — AI mezon bo'yicha baholaydi, fayllar ustozga boradi, o'qituvchi tasdig'i ═════════════
await step("Esse: rasm yuklanadi → AI 12 band bo'yicha baholaydi → essays/ ga yoziladi, ustozga Telegramda boradi", async () => {
  const B64 = "A".repeat(400);
  const eapi = async (tok, p, body) => { const r = await worker.fetch(new Request("https://w.test/api/" + p, { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify(body) }), env, ctx); await flush(); return [r.status, await r.json()]; };
  let [st, j] = await eapi("id-s1", "essay", { mid: "m01", files: [{ mime: "image/jpeg", data: B64 }] });
  assert.equal(st, 409, "avval mock javoblari kerak");
  seed("mockres/s1_m01", { uid: "s1", mid: "m01", name: "Ali Valiyev", ans: {}, at: new Date().toISOString(), title: "Ona tili mock — 1" });
  [st] = await eapi("id-s1", "essay", { mid: "m01", files: [{ mime: "text/html", data: B64 }] }); assert.equal(st, 400, "faqat rasm/PDF");
  let seen = null;
  env.__essayAI = async x => { seen = x; return { text: JSON.stringify({ readable: true, status: "ok", words: 180, transcript: "Kitob — bilim manbai...",
    bands: Array.from({ length: 12 }, (_, i) => ({ n: i + 1, ball: i < 6 ? 2 : 1.4, izoh: "izoh" })), errors: [{ band: 7, turi: "imlo", xato: "kitop", togri: "kitob", izoh: "" }], total: 99, taqriz: "Yaxshi", maslahat: "Imloga e'tibor" }), provider: "test" }; };
  [st, j] = await eapi("id-s1", "essay", { mid: "m01", files: [{ mime: "image/jpeg", data: B64 }, { mime: "image/png", data: B64 }] });
  assert.equal(st, 200, JSON.stringify(j).slice(0, 300));
  assert.match(seen.system, /12/); assert.equal(seen.files.length, 2);
  const e = read("essays/s1_m01");
  assert.equal(e.bands.length, 12); assert.equal(e.bands[6].ball, 1.5, "ball 0,5 qadamga yaxlitlanadi");
  assert.equal(e.total, 21, "AI yozgan 99 emas — bandlar yig'indisi"); assert.equal(e.s75, 65.6); assert.equal(e.tries, 1); assert.equal(e.teacher, null);
  const sent = calls.filter(c => c.method === "sendDocument"); assert.ok(sent.length >= 2, "fayllar ustozga yuborildi");
  assert.match(sent.at(-1).p.caption, /AI bahosi: <b>21 \/ 24<\/b>/);
  [st] = await eapi("id-s2", "essay/file", { id: "s1_m01", i: 0 }); assert.equal(st, 403, "begona o'quvchi faylni ko'ra olmaydi");
  await eapi("id-s1", "essay", { mid: "m01", files: [{ mime: "image/jpeg", data: B64 }] });
  [st, j] = await eapi("id-s1", "essay", { mid: "m01", files: [{ mime: "image/jpeg", data: B64 }] });
  assert.equal(st, 409); assert.match(j.error, /2 marta/);
  delete env.__essayAI;
});
// ═════════════ Audiokitoblar: admin botda yuklaydi → sayt ro'yxati → oqim ═════════════
await step("Audiokitob: /audio → nom → muallif → 2 audio + muqova + havola → Tayyor → /api/audio va /audio/{id}/{n}", async () => {
  await say(3001, "/audio"); assert.doesNotMatch(lastText(3001) || "", /Audiokitoblar<\/b> —/, "ustozga ruxsat yo'q");
  await say(4001, "🎧 Audiokitoblar"); assert.match(lastText(4001), /Audiokitoblar<\/b> — 0 ta/);
  await tap(4001, "au:new"); assert.match(lastText(4001), /nomini/);
  await say(4001, "O'tkan kunlar"); await say(4001, "Abdulla Qodiriy");
  const kb = btns(lastWithKb(4001)); const id = (kb.match(/au:ok:([a-z0-9]+)/) || [])[1]; assert.ok(id, kb);
  await tap(4001, "au:ok:" + id); assert.match(lastText(4001), /birorta audio/);
  await say(4001, undefined, { audio: { file_id: "A1", duration: 600, file_size: 5e6, mime_type: "audio/mpeg", title: "1-bob" } });
  await say(4001, undefined, { document: { file_id: "BIG", file_name: "x.mp3", mime_type: "audio/mpeg", file_size: 30e6 } }); assert.match(lastText(4001), /Bu fayl katta \(28\.6 MB\), platformadan yuklang/);
  await say(4001, undefined, { audio: { file_id: "A2", duration: 900, file_size: 6e6, mime_type: "audio/mpeg" } });
  await say(4001, undefined, { photo: [{ file_id: "P0" }, { file_id: "P1" }] });
  await say(4001, "https://example.org/3.mp3");
  await tap(4001, "au:ok:" + id); assert.match(allText(4001), /saytga qo'shildi/);
  const bk = read("audiobooks/" + id);
  assert.equal(bk.parts.length, 3); assert.equal(bk.parts[0].fid, "A1"); assert.equal(bk.parts[1].fid, "A2"); assert.equal(bk.parts[2].url, "https://example.org/3.mp3");
  assert.equal(bk.duration, 1500); assert.equal(bk.cover, "P1"); assert.equal(bk.fileUrl, "/audio/" + id + "/0"); assert.equal(bk.author, "Abdulla Qodiriy");
  assert.equal(list("audioparts").length, 0, "qoralama qismlar tozalandi");
  const g = async p => worker.fetch(new Request("https://w.test" + p, { headers: { range: "bytes=0-" } }), env, ctx);
  let r = await g("/api/audio"); const j = await r.json();
  assert.equal(j.books.length, 1); assert.equal(j.books[0].parts.length, 3); assert.equal(j.books[0].cover, `/audio/${id}/cover`); assert.equal(j.books[0].parts[1].src, `/audio/${id}/1`);
  r = await g(`/audio/${id}/0`); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "audio/mpeg"); assert.equal(r.headers.get("accept-ranges"), "bytes");
  r = await g(`/audio/${id}/2`); assert.equal(r.status, 302);
  r = await g(`/audio/${id}/cover`); assert.equal(r.status, 200);
  r = await g(`/audio/${id}/9`); assert.equal(r.status, 404);
  // qism qo'shish, saytdan o'chirish (faqat admin)
  await tap(4001, "au:add:" + id); await say(4001, undefined, { voice: { file_id: "V1", duration: 30, mime_type: "audio/ogg" } }); await tap(4001, "au:ok:" + id);
  assert.equal(read("audiobooks/" + id).parts.length, 4);
  const del = tok => worker.fetch(new Request("https://w.test/api/audio", { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify({ del: id }) }), env, ctx);
  assert.equal((await del("id-s1")).status, 403);
  assert.equal((await del("id-a1")).status, 200); assert.equal(read("audiobooks/" + id), null);
});
await step("Audiokitob: saytdan Firebase Storage orqali yuklash (/api/audio add) → qism qo'shish → o'chirish (Storage yo'llari qaytadi)", async () => {
  const post = (tok, body) => worker.fetch(new Request("https://w.test/api/audio", { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify(body) }), env, ctx);
  const U = n => `https://firebasestorage.googleapis.com/v0/b/x.appspot.com/o/audiobooks%2Fbk1test%2F${n}.mp3?alt=media&token=t`;
  const part = n => ({ url: U(n), sp: "audiobooks/bk1test/" + n + ".mp3", dur: 3600, size: 80e6, mime: "audio/mpeg", name: n });
  assert.equal((await post("id-s1", { add: { id: "bk1test", title: "Kecha va kunduz", parts: [part("a")] } })).status, 403, "o'quvchi yuklay olmaydi");
  assert.equal((await post("id-a1", { add: { id: "bk1test", title: "X", parts: [{ url: "https://evil.test/a.mp3" }] } })).status, 400, "begona havola qabul qilinmaydi");
  let r = await post("id-a1", { add: { id: "bk1test", title: "Kecha va kunduz", author: "Cho'lpon", parts: [part("a"), part("c")], cover: { url: U("cov"), sp: "audiobooks/bk1test/cov.jpg" } } });
  assert.equal(r.status, 200, await r.clone().text());
  r = await post("id-a1", { add: { id: "bk1test", pos: 2, parts: [part("b")] } }); assert.equal(r.status, 200);
  const bk = read("audiobooks/bk1test");
  assert.deepEqual(bk.parts.map(p => p.name), ["a", "b", "c"], "2-qism o'rniga qo'yildi"); assert.equal(bk.duration, 10800); assert.equal(bk.title, "Kecha va kunduz");
  const g = p => worker.fetch(new Request("https://w.test" + p), env, ctx);
  const j = await (await g("/api/audio")).json(); const b = j.books.find(x => x.id === "bk1test");
  assert.ok(b, "ro'yxatda darhol ko'rinadi"); assert.equal(b.cover, "/audio/bk1test/cover");
  r = await g("/audio/bk1test/1"); assert.equal(r.status, 302); assert.equal(r.headers.get("location"), U("b"));
  r = await g("/audio/bk1test/cover"); assert.equal(r.status, 302);
  r = await post("id-a1", { del: "bk1test" }); const d = await r.json();
  assert.deepEqual(d.sp.sort(), ["audiobooks/bk1test/a.mp3", "audiobooks/bk1test/b.mp3", "audiobooks/bk1test/c.mp3", "audiobooks/bk1test/cov.jpg"]);
  assert.equal(read("audiobooks/bk1test"), null);
});
console.log(`Esse va audio sinovlari bilan jami: ${passed} ta`);
