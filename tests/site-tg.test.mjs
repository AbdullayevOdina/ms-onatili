// Saytdagi "Telegramni ulash" kartasi va test natijasi xabarini worker bilan birga sinash.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { firestore, seed, read } from "./fsmock.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if(url.startsWith("https://firestore.googleapis.com/")) return firestore(url, opts);
  if(url.startsWith("/api/")) { const r = await worker.fetch(new Request("https://w.test" + url, opts), env, ctx); await flush(); return r; }
  throw new Error("kutilmagan: " + url);
};
const { default: worker } = await import(path.join(ROOT, "worker.js"));
const waits = []; const ctx = { waitUntil: p => waits.push(p) }; const flush = async () => { while(waits.length) await waits.shift(); };
const calls = [];
const env = { TG_TOKEN: "1:T", TG_SECRET: "s", FB_SA: JSON.stringify({ project_id: "ms-test", client_email: "a@b", private_key: "x" }), FIREBASE_API_KEY: "k", SITE_URL: "https://w.test",
  __mockToken: "t", TG_BOT_USERNAME: "uzmath_bot", __verifyToken: async t => t === "tok-s1" ? "s1" : null,
  __tg: async (m, p) => { calls.push({ m, p: JSON.parse(JSON.stringify(p).replace(/Ö/g, "O'").replace(/ö/g, "o'").replace(/Ğ/g, "G'").replace(/ğ/g, "g'").replace(/Ş/g, "Sh").replace(/ş/g, "sh").replace(/Ç/g, "Ch").replace(/ç/g, "ch").replace(/ʼ/g, "'")) }); return { ok: true, result: { message_id: 1, username: "uzmath_bot" } }; } };
seed("users/s1", { name: "Ali Valiyev", login: "ali", role: "student" });
seed("results/s1", { name: "Ali Valiyev", attempts: [] });

// index.html dagi Telegram blokini ajratib olib, brauzer o'rnini bosuvchilar bilan ishga tushiramiz
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const a = html.indexOf("/* ============== TELEGRAM BOT"), b = html.indexOf("/* ============== O'QITUVCHI");
const code = html.slice(a, b);
const dom = {}; let renders = 0, toasts = [], opened = null;
const S = { fb: { token: async () => "tok-s1" } };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = sel => dom[sel] || null;
const softRender = () => { renders++; };
const toast = m => toasts.push(m);
const window = { open: () => (opened = { location: {}, close(){} }) };
const confirm = () => true;
const fn = new Function("S", "esc", "$", "softRender", "toast", "window", "confirm", "location", code + "; return { tgApi, tgNotify, tgCardHtml, bindTgCard };");
const T = fn(S, esc, $, softRender, toast, window, confirm, {});
const tick = () => new Promise(r => setTimeout(r, 30));

// 1) Birinchi ko'rinish: holat so'raladi, keyin "Telegramni ulash" tugmasi
assert.equal(T.tgCardHtml(), ""); await tick();
assert.equal(renders, 1); assert.deepEqual(S.tg, { linked: false, bot: "uzmath_bot" });
let h = T.tgCardHtml(); assert.match(h, /Telegramni ulash/); assert.match(h, /@uzmath_bot/);
// 2) Tugma bosiladi → bir martalik havola
const btn = { disabled: false }; dom["#tgLink"] = btn; T.bindTgCard(); await btn.onclick();
assert.match(opened.location.href, /^https:\/\/t\.me\/uzmath_bot\?start=c_[A-Z0-9]+$/);
const startCode = opened.location.href.split("start=")[1];
// 3) O'quvchi Telegramda Start bosadi → bot akkauntni ulaydi
await worker.fetch(new Request("https://w.test/tg/webhook", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "s" },
  body: JSON.stringify({ update_id: 1, message: { message_id: 2, from: { id: 5001, first_name: "Ali" }, chat: { id: 5001, type: "private" }, text: "/start " + startCode } }) }), env, ctx); await flush();
assert.equal(read("tgusers/s1").chat, 5001);
assert.ok(calls.some(c => /Ali Valiyev/.test(c.p.text || "")), "botda xush kelibsiz xabari");
// 4) Holat yangilanadi → "Ulangan"
S.tg = undefined; T.tgCardHtml(); await tick(); h = T.tgCardHtml();
assert.match(h, /✅ Ulangan — @uzmath_bot/); assert.match(h, /Uzish/);
// 5) Test tugadi → sayt tgNotify() chaqiradi → botga natija
seed("results/s1", { name: "Ali Valiyev", attempts: [{ test: "05-test", score: 26, total: 30, at: new Date().toISOString() }] });
const n0 = calls.length; T.tgNotify(); await tick(); await tick();
const msg = calls.slice(n0).find(c => /Test yakunlandi/.test(c.p.text || ""));
assert.ok(msg, "natija xabari"); assert.equal(msg.p.chat_id, 5001); assert.match(msg.p.text, /Universal · 5-mavzu · test/); assert.match(msg.p.text, /26\/30/);
// takroriy chaqiruv — ikkinchi marta yuborilmaydi
const n1 = calls.length; T.tgNotify(); await tick(); await tick();
assert.equal(calls.slice(n1).filter(c => /Test yakunlandi/.test(c.p.text || "")).length, 0);
// 6) Uzish
const ub = {}; dom["#tgLink"] = null; dom["#tgUnlink"] = ub; T.bindTgCard(); await ub.onclick();
assert.equal(read("tgusers/s1"), null); assert.ok(toasts.includes("Telegram uzildi"));
// 7) Bot sozlanmagan bo'lsa — karta umuman ko'rinmaydi, xato chiqmaydi
const envOff = env.TG_TOKEN; env.TG_TOKEN = ""; S.tg = undefined; T.tgCardHtml(); await tick();
assert.equal(T.tgCardHtml(), ""); env.TG_TOKEN = envOff;
console.log("✅ Sayt ↔ bot: ulash tugmasi, havola, ulangan holat, test natijasi xabari, takrorlanmaslik, uzish, bot o'chiq holat — hammasi o'tdi");
