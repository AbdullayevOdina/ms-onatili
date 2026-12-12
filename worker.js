/* Milliy Sertifikat · Ona tili — Cloudflare Worker: sayt fayllari + AI (/api/ai) + Telegram bot (/tg/*, /api/tg/*).
   Matematika platformasi (v26) arxitekturasi asosida; Ona tili saytining Firestore tuzilmasiga moslangan.
   Bot matnlari, tugmalar va rasmlar avtomatik YANGI alifboda (Ö, Ğ, Ş, Ç, ʼ) yuboriladi; PDF — eski yozuvda (shriftda Ş/Ğ yo'q).
   Sirlar (Cloudflare → Worker → Settings → Variables and Secrets):
     GEMINI_API_KEY   (AI uchun)        — https://aistudio.google.com/apikey
     GEMINI_MODEL     (ixtiyoriy)       — masalan gemini-2.5-flash
     TG_TOKEN         (bot, Secret)     — @BotFather bergan token
     TG_SECRET        (bot, Secret)     — o'zingiz o'ylagan uzun tasodifiy so'z (webhook himoyasi)
     FB_SA            (bot, Secret)     — Firebase service account JSON (to'liq matni)
     FIREBASE_API_KEY (bot, Secret)     — Firebase web apiKey (Project settings → General)
     FIREBASE_CONFIG  (sayt, Secret)    — Firebase'dan nusxalangan butun firebaseConfig = {...} matni (sayt /config.js shu yerdan olinadi)
     SITE_URL         (Secret)          — saytning to'liq manzili, masalan https://onatili.<subdomen>.workers.dev
   Batafsil: BOT_SOZLASH.md */
import { onRequestPost as aiPost, onRequestGet as aiGet, askGemini } from "./functions/api/ai.js";
import { ESSAY_SYSTEM, ESSAY_STATUS, essayFromAI } from "./functions/api/essay.js";

const DEFAULT_PROJECT = "";
const DAYMS = 86400000;
const SERVER_RULES =
  "Sen \"Milliy Sertifikat · Ona tili\" o'quv platformasining yordamchisisan — ko'p yillik tajribaga ega filolog-o'qituvchi. Faqat ona tili (fonetika, imlo, leksika, morfologiya, sintaksis, punktuatsiya, uslubiyat), adabiyot (asarlar, mualliflar, adabiyot nazariyasi), esse yozish, Milliy sertifikat imtihoni va o'qish usullari haqida javob ber. Adabiy faktlarni o'ylab topma; bilmasang, ochiq ayt. " +
  "Milliy sertifikat bahosi: test qismi (1–44) Rash modeli bo'yicha 75 ballik — har savol qiyinligi va o'quvchi qobiliyati θ bitta shkalada o'lchanadi, P(to'g'ri) = 1/(1+e^-(θ−b)), shuning uchun qiyin savol ko'proq ball beradi; 45-esse rasmiy mezon (12 band × 2 = 24 ball) bo'yicha baholanib ×75/24 qilinadi; yakuniy ball — ikkalasining o'rtachasi. Darajalar: A+ 70+, A 65+, B+ 60+, B 55+, C+ 50+, C 46+. " +
  "Boshqa mavzularga muloyim rad javobi ber. Maxfiy ma'lumot, kalit yoki parol haqida hech narsa yozma.";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const fsBase = pid => `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/`;

// /api/ai — saytdagi functions/api/ai.js ning o'zi ishlatiladi (limit, Firestore qoidalari, Gemini → Workers AI)
function aiEnv(env){
  if(env.FIREBASE_PROJECT_ID || env.FIREBASE_CONFIG) return env;
  let pid = ""; try{ pid = env.FB_SA ? JSON.parse(env.FB_SA).project_id : ""; }catch(e){}
  return Object.assign({}, env, { FIREBASE_PROJECT_ID: pid });
}
async function handleAI(req, env){ return aiPost({ request: req, env: aiEnv(env) }); }

// /config.js — sayt uchun Firebase sozlamasi (Cloudflare'dagi FIREBASE_CONFIG dan, har so'rovda)
const CFG_KEYS = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
function parseFbSnippet(text){
  const out = {}; if(!text) return out;
  try{ const j = JSON.parse(text); if(j && typeof j === "object") return j; }catch(e){}
  for(const k of CFG_KEYS){ const m = new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`).exec(text); if(m) out[k] = m[1].trim(); }
  return out;
}
function configJs(env){
  const c = parseFbSnippet(env.FIREBASE_CONFIG);
  if(!c.apiKey && env.FIREBASE_API_KEY) c.apiKey = env.FIREBASE_API_KEY;
  if(!c.projectId){ try{ if(env.FB_SA) c.projectId = JSON.parse(env.FB_SA).project_id; }catch(e){} }
  if(c.projectId && !c.authDomain) c.authDomain = c.projectId + ".firebaseapp.com";
  const final = {}; for(const k of CFG_KEYS) final[k] = String(c[k] || "");
  return new Response("// Cloudflare → Worker → Settings → Variables and Secrets (FIREBASE_CONFIG) dan avtomatik.\nwindow.FIREBASE_CONFIG = " + JSON.stringify(final, null, 2) + ";\n",
    { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-cache, no-store, must-revalidate" } });
}

/* ═══════════════════════════════════════════════════════════════════════════
   TELEGRAM BOT — yadro
   Bot Firestore'ga service account (FB_SA) orqali kiradi, shuning uchun
   firestore.rules ni o'zgartirish shart emas. Botning o'z kolleksiyalari:
     tgchats/{chatId}  — chat holati: rol, bog'langan uid, farzandlar, sozlamalar
     tgusers/{uid}     — akkaunt → chat (teskari bog'lanish)
     tgcodes/{code}    — bir martalik ulanish kodlari (sayt, ota-ona, markaz)
     tgpay/{id}        — chek orqali kelgan to'lov so'rovlari
     tgdaily/{uid}     — bugungi kunlik savollar
     tgstats/{uid}     — kunlik savol seriyasi va statistikasi
     tgqueue/{id}      — ommaviy xabarlar navbati (cron yuboradi)
     tgsys/state       — cron holati
     config/tgbot      — bot sozlamalari (admin bot ichidan o'zgartiradi)
   ═══════════════════════════════════════════════════════════════════════════ */

/* ——— Sayt bilan moslik sozlamalari. Saytdagi maydon nomi boshqacha bo'lsa, shu yerda o'zgartiring ——— */
const BOT = {
  LOGIN_DOMAIN: "@ms-login.uz",                          // login → email (saytdagi emailOf)
  USER_GROUP_FIELDS: ["groupId", "group", "gid"],        // o'quvchining guruhi
  PAID_FIELDS: ["paidUntil"],                             // to'lov muddati: users/{uid}.paidUntil = "YYYY-MM-DD"
  PAID_DEFAULT_FIELD: "paidUntil",
  PAID_DEFAULT_TYPE: "date",                              // sayt sanani "YYYY-MM-DD" ko'rinishida saqlaydi
  CREATED_FIELDS: ["createdAt", "created", "at"],
  PASS_DEFAULT: 80,                                       // guruhda o'tish foizi berilmagan bo'lsa
  MONTH_DAYS: 30,                                         // faqat "ms" turi uchun; "date" da sayt kabi kalendar oyi qo'shiladi
  TZ_OFFSET_MIN: 300,                                     // Toshkent UTC+5
  INACTIVE_DAYS: 3
};

const DEFAULT_TGCFG = {
  dailyOn: true,          // kunlik savollar
  dailyCount: 5,
  dailyPoints: false,     // kunlik savol ballari reytingga qo'shilsinmi
  dailyBookOnly: false,   // kunlik savollar faqat kitob bankidan (AI ishlatilmaydi)
  lockUnpaid: true,       // muddati tugagan o'quvchida faqat To'lov va Profil ochiq
  aiPaidOnly: true,       // rasm orqali AI yordam faqat to'lov qilganlarga
  remindOn: true,         // 19:00 eslatmalar (nofaol, to'lov muddati)
  weeklyOn: true,         // dushanba 10:00 haftalik hisobotlar
  parentOn: true,         // ota-onalarga natija va hisobot
  adminDailyOn: true,     // 21:00 adminga kunlik statistika
  resultMsgOn: true       // test tugagach natija xabari
};

const ROLE_NAME = { admin: "👑 Bosh admin", subadmin: "🛡 Yordamchi admin", teacher: "👨‍🏫 Ustoz", student: "🎓 O'quvchi", parent: "👨‍👩‍👧 Ota-ona", center: "🏫 Markaz rahbari", guest: "Mehmon" };

/* ——— Kichik yordamchilar ——— */
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const rnd = (n = 10) => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; const b = crypto.getRandomValues(new Uint8Array(n)); for(const x of b) s += a[x % a.length]; return s; };
function tzNow(ms = Date.now()){
  const d = new Date(ms + BOT.TZ_OFFSET_MIN * 60000);
  return { key: d.toISOString().slice(0, 10), h: d.getUTCHours(), m: d.getUTCMinutes(), wd: d.getUTCDay(), d };
}
const dayKey = ms => tzNow(ms).key;
const dayStartMs = (ms = Date.now()) => { const k = dayKey(ms); return Date.parse(k + "T00:00:00Z") - BOT.TZ_OFFSET_MIN * 60000; };
const fmtDate = ms => { if(!ms) return "—"; const k = dayKey(ms); return k.slice(8, 10) + "." + k.slice(5, 7) + "." + k.slice(0, 4); };
const fmtShort = ms => { if(!ms) return "—"; const k = dayKey(ms); return k.slice(8, 10) + "." + k.slice(5, 7); };
function toMs(v){
  if(v == null || v === "") return 0;
  if(typeof v === "number") return v < 1e11 ? v * 1000 : v;     // soniya yoki ms
  if(typeof v === "object" && v.seconds) return v.seconds * 1000;
  const t = Date.parse(v); return isNaN(t) ? 0 : t;
}
const first = (o, keys) => { for(const k of keys) if(o && o[k] != null && o[k] !== "") return o[k]; return undefined; };
const bar = (p, n = 10) => { const f = Math.max(0, Math.min(n, Math.round(p / 100 * n))); return "▰".repeat(f) + "▱".repeat(n - f); };
const medal = i => ["🥇", "🥈", "🥉"][i] || (i + 1) + ".";
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ——— Subrequest hisoblagichi (bepul tarifda 1 chaqiruvda ~50 ta tashqi so'rov) ——— */
let SUB = 0;
const subLimit = env => +(env.SUBREQ_LIMIT || 45);
async function xfetch(url, opt){ SUB++; return fetch(url, opt); }

/* ——— Service account → Google OAuth token ——— */
let SA = null, SA_TOK = null, SA_EXP = 0;
function b64urlBytes(bytes){ let s = ""; const b = new Uint8Array(bytes); for(let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
const b64urlStr = s => b64urlBytes(new TextEncoder().encode(s));
function pemToBuf(pem){ const b = atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")); const u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
function saInfo(env){
  if(!SA){
    if(!env.FB_SA) throw new Error("FB_SA (service account) kiritilmagan");
    SA = JSON.parse(env.FB_SA);
  }
  return SA;
}
const projectId = env => env.FIREBASE_PROJECT_ID || (env.FB_SA ? saInfo(env).project_id : "") || DEFAULT_PROJECT;
async function saToken(env){
  if(env.__mockToken) return env.__mockToken;
  if(SA_TOK && Date.now() < SA_EXP - 120000) return SA_TOK;
  const sa = saInfo(env), now = Math.floor(Date.now() / 1000);
  const head = b64urlStr(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64urlStr(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey("pkcs8", pemToBuf(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim));
  const r = await xfetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + head + "." + claim + "." + b64urlBytes(sig) });
  const j = await r.json();
  if(!j.access_token) throw new Error("Service account token olinmadi: " + JSON.stringify(j).slice(0, 200));
  SA_TOK = j.access_token; SA_EXP = Date.now() + (j.expires_in || 3600) * 1000;
  return SA_TOK;
}

/* ——— Firestore REST (to'liq qiymat turlari bilan) ——— */
function toFsV(v){
  if(v === null || v === undefined) return { nullValue: null };
  if(v && v.__ts) return { timestampValue: new Date(v.__ts).toISOString() };
  if(typeof v === "boolean") return { booleanValue: v };
  if(typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if(typeof v === "string") return { stringValue: v };
  if(Array.isArray(v)) return { arrayValue: { values: v.map(toFsV) } };
  if(typeof v === "object"){ const f = {}; for(const k of Object.keys(v)) if(v[k] !== undefined) f[k] = toFsV(v[k]); return { mapValue: { fields: f } }; }
  return { stringValue: String(v) };
}
function fromFsV(v){
  if(!v) return undefined;
  if("integerValue" in v) return Number(v.integerValue);
  if("doubleValue" in v) return Number(v.doubleValue);
  if("booleanValue" in v) return v.booleanValue;
  if("stringValue" in v) return v.stringValue;
  if("nullValue" in v) return null;
  if("timestampValue" in v) return Date.parse(v.timestampValue);
  if("referenceValue" in v) return v.referenceValue;
  if("arrayValue" in v) return (v.arrayValue.values || []).map(fromFsV);
  if("mapValue" in v){ const o = {}; const f = v.mapValue.fields || {}; for(const k of Object.keys(f)) o[k] = fromFsV(f[k]); return o; }
  return undefined;
}
function docToObj(d){
  const o = {}; const f = d.fields || {};
  for(const k of Object.keys(f)) o[k] = fromFsV(f[k]);
  Object.defineProperty(o, "__raw", { value: f, enumerable: false });
  Object.defineProperty(o, "__id", { value: d.name.split("/").pop(), enumerable: false });
  return o;
}
const fieldPath = k => /^[A-Za-z_][A-Za-z_0-9]*$/.test(k) ? k : "`" + k.replace(/`/g, "\\`") + "`";
const DB = {
  async req(env, method, url, body){
    const tok = await saToken(env);
    const r = await xfetch(url, { method, headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if(r.status === 404) return null;
    if(!r.ok){ const t = await r.text(); throw new Error("Firestore " + r.status + ": " + t.slice(0, 200)); }
    return r.json();
  },
  async get(env, path){ const d = await this.req(env, "GET", fsBase(projectId(env)) + path); return d ? docToObj(d) : null; },
  // merge=true: faqat berilgan maydonlar yangilanadi (undefined → maydon o'chiriladi)
  async set(env, path, data, merge = true){
    let url = fsBase(projectId(env)) + path;
    if(merge){ const ks = Object.keys(data); if(!ks.length) return; url += "?" + ks.map(k => "updateMask.fieldPaths=" + encodeURIComponent(fieldPath(k))).join("&"); }
    const fields = {}; for(const k of Object.keys(data)) if(data[k] !== undefined) fields[k] = toFsV(data[k]);
    await this.req(env, "PATCH", url, { fields });
    invalidate(path.split("/")[0]);
  },
  async setRaw(env, path, key, rawValue){
    const url = fsBase(projectId(env)) + path + "?updateMask.fieldPaths=" + encodeURIComponent(fieldPath(key));
    await this.req(env, "PATCH", url, { fields: { [key]: rawValue } });
    invalidate(path.split("/")[0]);
  },
  async del(env, path){ await this.req(env, "DELETE", fsBase(projectId(env)) + path); invalidate(path.split("/")[0]); },
  async query(env, col, field, value){
    if(env.__fsQueryAll) return (await this.list(env, col)).filter(d => d[field] === value);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId(env)}/databases/(default)/documents:runQuery`;
    const rows = await this.req(env, "POST", url, { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: toFsV(value) } } } }) || [];
    return rows.filter(r => r.document).map(r => { const o = docToObj(r.document); o.id = o.__id; return o; });
  },
  async list(env, col){
    const url = `https://firestore.googleapis.com/v1/projects/${projectId(env)}/databases/(default)/documents:runQuery`;
    const rows = await this.req(env, "POST", url, { structuredQuery: { from: [{ collectionId: col }] } }) || [];
    return rows.filter(r => r.document).map(r => { const o = docToObj(r.document); o.id = o.__id; return o; });
  }
};

/* ——— Isolate ichidagi qisqa kesh (o'qishlarni tejash) ——— */
const CACHE = {};
const TTL = { users: 60000, groups: 60000, tgchats: 30000, tgusers: 30000, results: 45000, board: 60000, config: 60000, tgpay: 15000, tgqueue: 5000 };
function invalidate(col){ delete CACHE[col]; if(col === "config") Object.keys(CACHE).filter(k => k.startsWith("cfg:")).forEach(k => delete CACHE[k]); }
async function cached(key, ttl, fn){
  const c = CACHE[key]; if(c && Date.now() - c.t < ttl) return c.v;
  const v = await fn(); CACHE[key] = { t: Date.now(), v }; return v;
}
const all = (env, col) => cached(col, TTL[col] || 30000, () => DB.list(env, col));
const cfgDoc = (env, id) => cached("cfg:" + id, TTL.config, () => DB.get(env, "config/" + id));
async function botCfg(env){ const c = await cfgDoc(env, "tgbot"); return Object.assign({}, DEFAULT_TGCFG, c || {}); }
async function byId(env, col){ const m = {}; for(const d of await all(env, col)) m[d.id] = d; return m; }

/* ——— Telegram API ——— */
/* ——— Yangi alifbo (Ö Ğ Ş Ç ʼ): bot matnlari, tugmalar va rasmlar uchun. HTML teglar, havolalar va @username o'zgarmaydi ——— */
const KEEPW = /\b(?:Chrome|Chat\w*|Push|Flash\w*|English|Cash\w*|Search|Rasch|Microsoft|Windows|Android|iPhone|Google|Gemini|Cloudflare|GitHub|Telegram|Firebase|Click|Payme|Uzcard|Humo|Visa|Excel|Word|PDF|PNG|JPG|JPEG|HTML|CSV|JSON|ID|AI|XP|OTM|DTM)\b/g;
function toNewW(s){
  s = String(s == null ? "" : s); if(!/[OoGgSsCcʻ‘’`']/.test(s)) return s;
  const keep = [], k = m => (keep.push(m), "\u0001" + (keep.length - 1) + "\u0002");
  return s.replace(/<[^>]*>|(?:https?:\/\/|www\.)[^\s<]+|[\w.+-]+@[\w-]+\.[\w.]+|@\w+|\/[a-z_]+\b|\b[\w-]+\.(?:md|js|json|jsonc|html|txt|png|pdf)\b|\b[A-Z0-9]*_[A-Z0-9_]+\b/g, k).replace(KEEPW, k)
    .replace(/([OoGg])[\u2018\u02BB\u0060\u2019\u02BC']/g, (m, c) => ({ O: "Ö", o: "ö", G: "Ğ", g: "ğ" }[c]))
    .replace(/S[Hh]/g, "Ş").replace(/sh/g, "ş").replace(/C[Hh]/g, "Ç").replace(/ch/g, "ç")
    .replace(/(\p{L})[\u2019\u02BC\u2018\u0060'](?=\p{L})/gu, "$1ʼ")
    .replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]);
}
const toOldW = s => String(s == null ? "" : s).replace(/Ö/g, "O'").replace(/ö/g, "o'").replace(/Ğ/g, "G'").replace(/ğ/g, "g'").replace(/Ş/g, "Sh").replace(/ş/g, "sh").replace(/Ç/g, "Ch").replace(/ç/g, "ch").replace(/ʼ/g, "'");
const deepNew = v => typeof v === "string" ? toNewW(v) : Array.isArray(v) ? v.map(deepNew) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepNew(x)])) : v;
const TGTXT = ["text", "caption", "description", "short_description", "title", "question", "explanation"];
function tgNew(p){
  if(!p || typeof p !== "object") return p; const o = { ...p };
  TGTXT.forEach(k => { if(typeof o[k] === "string") o[k] = toNewW(o[k]); });
  if(Array.isArray(o.options)) o.options = o.options.map(x => typeof x === "string" ? toNewW(x) : x && x.text ? { ...x, text: toNewW(x.text) } : x);
  if(Array.isArray(o.commands)) o.commands = o.commands.map(c => ({ ...c, description: toNewW(c.description) }));
  if(Array.isArray(o.media)) o.media = o.media.map(m => m && m.caption ? { ...m, caption: toNewW(m.caption) } : m);
  const kb = o.reply_markup; if(kb && typeof kb === "object"){ const fix = rows => rows.map(r => r.map(b => typeof b === "string" ? toNewW(b) : b && b.text ? { ...b, text: toNewW(b.text) } : b));
    o.reply_markup = { ...kb, ...(kb.inline_keyboard ? { inline_keyboard: fix(kb.inline_keyboard) } : {}), ...(kb.keyboard ? { keyboard: fix(kb.keyboard) } : {}), ...(kb.input_field_placeholder ? { input_field_placeholder: toNewW(kb.input_field_placeholder) } : {}) }; }
  return o;
}
async function tg(env, method, payload){
  payload = tgNew(payload);
  if(env.__tg){ SUB++; return env.__tg(method, payload); }
  try{
    const r = await xfetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    return await r.json();
  }catch(e){ return { ok: false, description: String(e) }; }
}
function send(env, chat, text, extra = {}){
  return tg(env, "sendMessage", Object.assign({ chat_id: chat, text: String(text).slice(0, 4090), parse_mode: "HTML", disable_web_page_preview: true }, extra));
}
async function edit(env, chat, msgId, text, extra = {}){
  const r = await tg(env, "editMessageText", Object.assign({ chat_id: chat, message_id: msgId, text: String(text).slice(0, 4090), parse_mode: "HTML", disable_web_page_preview: true }, extra));
  if(!r.ok && !/not modified/.test(r.description || "")) return send(env, chat, text, extra);
  return r;
}
const answerCb = (env, id, text, alert = false) => tg(env, "answerCallbackQuery", { callback_query_id: id, text: text || undefined, show_alert: alert });
const ik = rows => ({ reply_markup: { inline_keyboard: rows.filter(r => r && r.length) } });
const B = (text, data) => ({ text, callback_data: String(data).slice(0, 64) });
const U = (text, url) => ({ text, url });
const BRAND = "Milliy Sertifikat · Ona tili", BRAND_SHORT = "MS Ona tili";
const siteUrl = env => (env.SITE_URL || "https://onatili.workers.dev").replace(/\/$/, "");
const W = (env, text, path = "") => ({ text, web_app: { url: siteUrl(env) + path } });
let BOT_USER = null;
async function botUsername(env){
  if(env.TG_BOT_USERNAME) return env.TG_BOT_USERNAME.replace(/^@/, "");
  if(!BOT_USER){ const r = await tg(env, "getMe", {}); BOT_USER = r.ok ? r.result.username : "bot"; }
  return BOT_USER;
}

/* ——— Gemini (matn va rasm) ——— */
async function gemini(env, { system, parts, json: asJson = false, max = 1200, temp }){
  if(!env.GEMINI_API_KEY) throw { status: 503 };
  if(env.__gemini) return env.__gemini({ system, parts, json: asJson });
  const models = [env.GEMINI_MODEL, "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite"].filter((m, i, a) => m && a.indexOf(m) === i);
  const payload = {
    systemInstruction: { parts: [{ text: SERVER_RULES + (system ? "\n\n" + system : "") }] },
    contents: [{ role: "user", parts }],
    generationConfig: Object.assign({ maxOutputTokens: max + 2048 }, asJson ? { responseMimeType: "application/json" } : {}, temp != null ? { temperature: temp } : {})
  };
  let last = null;
  for(const model of models){
    let r;
    try{ r = await xfetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(payload) }); }
    catch(e){ last = { status: 0 }; continue; }
    if(r.ok){
      const j = await r.json();
      const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || "").join("").trim();
      if(text) return text;
      last = { status: 204 }; continue;
    }
    last = { status: r.status };
    if(r.status === 400 || r.status === 401 || r.status === 403) break;
  }
  throw last || { status: 0 };
}
// Saytdagi bilan umumiy kunlik AI limiti (aiuse/{uid})
async function aiQuota(env, uid, role){
  const cfg = (await cfgDoc(env, "ai")) || {};
  if(cfg.on === false) return { ok: false, msg: "AI hozircha o'chirilgan (admin sozlamasi)." };
  const limit = role === "student" ? (cfg.limit == null ? 15 : cfg.limit) : (cfg.limitStaff == null ? 60 : cfg.limitStaff);
  const day = Math.floor(Date.now() / DAYMS);
  const use = await DB.get(env, "aiuse/" + uid);
  const used = use && use.d === day ? (use.n || 0) : 0;
  if(used >= limit) return { ok: false, msg: `Bugungi AI limiti tugadi (${limit} ta). Ertaga yana foydalanishingiz mumkin.` };
  await DB.set(env, "aiuse/" + uid, { d: day, n: used + 1 });
  return { ok: true, left: limit - used - 1 };
}
// Gemini Markdown'ini Telegram HTML'ga aylantirish
function mdToHtml(t){
  let s = esc(String(t || "").replace(/\$\$?([^$]+)\$\$?/g, "$1"));
  s = s.replace(/^#{1,6}\s*(.+)$/gm, "<b>$1</b>").replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>")
       .replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/^\s*[-*]\s+/gm, "• ");
  return s;
}

/* ——— Navbat: ommaviy xabarlar (cron har daqiqada davom ettiradi) ——— */
// item: { c: chatId, t?: matn, kb?: inline_keyboard, cp?: {f: fromChat, m: msgId} }
async function enqueue(env, items, label = ""){
  items = items.filter(x => x && x.c);
  if(!items.length) return 0;
  const id = Date.now().toString(36) + rnd(4);
  // Firestore hujjati 1 MB dan oshmasligi uchun bo'laklab yozamiz
  for(let i = 0, n = 0; i < items.length; i += 400, n++) await DB.set(env, "tgqueue/" + id + "_" + n, { items: items.slice(i, i + 400), pos: 0, at: Date.now(), label }, false);
  return items.length;
}
async function processQueue(env){
  if(SUB >= subLimit(env) - 3) return;
  const jobs = (await DB.list(env, "tgqueue")).sort((a, b) => (a.at || 0) - (b.at || 0));
  for(const j of jobs){
    let pos = j.pos || 0; const items = j.items || [];
    while(pos < items.length && SUB < subLimit(env) - 2){
      const it = items[pos];
      const extra = it.kb ? { reply_markup: { inline_keyboard: it.kb } } : {};
      const r = it.cp ? await tg(env, "copyMessage", Object.assign({ chat_id: it.c, from_chat_id: it.cp.f, message_id: it.cp.m }, extra)) : await send(env, it.c, it.t, extra);
      if(!r.ok && r.error_code === 429){ break; }                       // Telegram sekinlashtirdi — keyingi daqiqada
      if(!r.ok && r.error_code === 403){ await DB.set(env, "tgchats/" + it.c, { blocked: true }).catch(() => {}); }
      pos++;
    }
    if(pos >= items.length) await DB.del(env, "tgqueue/" + j.id);
    else { await DB.set(env, "tgqueue/" + j.id, { pos }); return; }
    if(SUB >= subLimit(env) - 3) return;
  }
}
const PDFW_R = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,750,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500];
const PDFW_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,750,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556];

/* ═══════════════════ Platforma ma'lumotlari (users, groups, results, board) ═══════════════════ */

/* ——— Kitoblar (bo'limlar) va mavzular — saytdagi SECTIONS dan olingan ———
   Mavzu ID: "01" (Universal qo'llanma), "2-07" (5-sinf 1-qism), "3-.." (5-sinf 2-qism), "4-.." (Adabiyot — asarlar), "5-.." (Adabiyot nazariyasi).
   SECS va TOPICS ni qo'lda o'zgartirmang: node scripts/gen_sections.mjs (manba — scripts/sections.mjs).
   Test kaliti: <mavzu>-test (30 ta A–D) yoki <mavzu>-open (20 ta yozma). Kurs = bo'lim ID (idc1…idc5, tm). */
const SECS = [["idc1","Universal","Universal qo'llanma"],["idc2","5-sinf 1","5-sinf Ona tili · 1-qism"],["idc3","5-sinf 2","5-sinf Ona tili · 2-qism"],["idc4","Asarlar","Adabiyot — asarlar"],["idc5","Nazariya","Adabiyot nazariyasi"]];
const SEC = {}; SECS.forEach(([id, short, title]) => SEC[id] = { id, short, title });
const TOPICS = {"10":["idc1",10,"Orfoepiya: adabiy talaffuz me'yorlari"],"11":["idc1",11,"So'z va uning ma'nolari (bir ma'noli, ko'p ma'noli, ko'chma ma'no)"],"12":["idc1",12,"Sinonim, antonim, omonim va paronimlar"],"13":["idc1",13,"O'z va o'zlashgan qatlam. Eskirgan va yangi so'zlar"],"14":["idc1",14,"Qo'llanish doirasiga ko'ra so'zlar: sheva, atama, kasb-hunar, jargon"],"15":["idc1",15,"Frazeologiya va leksikografiya (lug'atlar)"],"16":["idc1",16,"Morfema va uning turlari"],"17":["idc1",17,"Qo'shimchalar: so'z yasovchi, shakl yasovchi, so'z o'zgartuvchi"],"18":["idc1",18,"So'z yasash usullari"],"19":["idc1",19,"Tuzilishiga ko'ra so'zlar: sodda, qo'shma, juft, takroriy"],"20":["idc1",20,"So'z turkumlari tasnifi"],"21":["idc1",21,"Fe'lning ma'no turlari. O'timli va o'timsiz, bo'lishli va bo'lishsiz fe'llar"],"22":["idc1",22,"Fe'l nisbatlari"],"23":["idc1",23,"Fe'l mayllari, zamonlari, shaxs-son shakllari"],"24":["idc1",24,"Fe'lning vazifa shakllari: sifatdosh, ravishdosh, harakat nomi"],"25":["idc1",25,"Ko'makchi fe'llar va to'liqsiz fe'l"],"26":["idc1",26,"Ot: ma'no turlari, atoqli va turdosh otlar"],"27":["idc1",27,"Ko'plik, egalik va kesimlik shakllari"],"28":["idc1",28,"Kelishiklar"],"29":["idc1",29,"Sifat: ma'no turlari va darajalari"],"30":["idc1",30,"Son: ma'no turlari va imlosi"],"31":["idc1",31,"Ravish"],"32":["idc1",32,"Olmosh"],"33":["idc1",33,"Ko'makchilar"],"34":["idc1",34,"Bog'lovchilar va yuklamalar"],"35":["idc1",35,"Modal, undov va taqlid so'zlar"],"36":["idc1",36,"So'z birikmasi"],"37":["idc1",37,"Gap va uning turlari"],"38":["idc1",38,"Bosh bo'laklar: ega va kesim"],"39":["idc1",39,"Ikkinchi darajali bo'laklar"],"40":["idc1",40,"Uyushiq va ajratilgan bo'laklar. Undalma va kirish so'zlar"],"41":["idc1",41,"Bog'langan qo'shma gap"],"42":["idc1",42,"Ergash gapli qo'shma gap"],"43":["idc1",43,"Bog'lovchisiz qo'shma gap"],"44":["idc1",44,"Ko'chirma va o'zlashtirma gap"],"45":["idc1",45,"Punktuatsiya: tinish belgilari"],"46":["idc1",46,"Matn va uning tuzilishi"],"47":["idc1",47,"Nutq uslublari"],"48":["idc1",48,"Esse yozish: talablar va baholash mezonlari"],"01":["idc1",1,"Unli tovushlar"],"02":["idc1",2,"Undosh tovushlar"],"03":["idc1",3,"Bo'g'in, urg'u, qo'sh va qator undoshlar"],"04":["idc1",4,"Fonetik hodisalar (tovush tushishi, orttirilishi, almashinishi)"],"05":["idc1",5,"Alifbo va grafika. Yangi o'zbek alifbosi"],"06":["idc1",6,"Unli va undoshlar imlosi"],"07":["idc1",7,"Asos va qo'shimchalar imlosi"],"08":["idc1",8,"Qo'shib, chiziqcha bilan va ajratib yozish"],"09":["idc1",9,"Bosh harflar imlosi va bo'g'in ko'chirish"],"2-01":["idc2",1,"Alifbo va harflar"],"2-02":["idc2",2,"Darak gap va uning tinish belgilari"],"2-03":["idc2",3,"So'roq gap va buyruq gap"],"2-04":["idc2",4,"Istak gap va undov gap"],"2-05":["idc2",5,"Matn, sarlavha va xatboshi"],"2-06":["idc2",6,"So'zning bosh va ko'chma ma'nosi"],"2-07":["idc2",7,"Fe'l: harakat va holat fe'llari"],"2-08":["idc2",8,"Bo'lishli va bo'lishsiz fe'llar"],"2-09":["idc2",9,"Fe'l zamonlari"],"2-10":["idc2",10,"Tasviriy matn va hikoya yozish"],"2-11":["idc2",11,"Unlilar talaffuzi va imlosi: a, o, o'"],"2-12":["idc2",12,"Unlilar talaffuzi va imlosi: e, i, u"],"2-13":["idc2",13,"Sinonimlar va sinonimik qator"],"2-14":["idc2",14,"Talaffuzi va yozilishi farq qiladigan so'zlar"],"2-15":["idc2",15,"Lug'atlar bilan ishlash"],"2-16":["idc2",16,"Atoqli otlar va bosh harf imlosi"],"2-17":["idc2",17,"Joy nomlarining yozilishi"],"2-18":["idc2",18,"K–g, q–g' almashinuvi"],"2-19":["idc2",19,"D–t, b–p undoshlari imlosi"],"2-20":["idc2",20,"Iqtibos, epigraf va taqdimot"],"3-01":["idc3",1,"F, v, p undoshlari imlosi"],"3-02":["idc3",2,"Q va g' undoshlari imlosi"],"3-03":["idc3",3,"Z–s undoshlari va tutuq belgisi"],"3-04":["idc3",4,"Ot va uning ma'no turlari"],"3-05":["idc3",5,"Ko'plik qo'shimchasi"],"3-06":["idc3",6,"Sifat: ma'nosi va so'roqlari"],"3-07":["idc3",7,"Tub va yasama sifatlar"],"3-08":["idc3",8,"Sifat darajalari"],"3-09":["idc3",9,"O'yin nomlari va qo'shtirnoq imlosi"],"3-10":["idc3",10,"Bo'g'in va so'zni bo'g'in ko'chirish"],"3-11":["idc3",11,"Son va uning ma'no turlari"],"3-12":["idc3",12,"Sanalarni va raqamlarni yozish"],"3-13":["idc3",13,"-ta qo'shimchasi va sonlar imlosi"],"3-14":["idc3",14,"O'lchov (hisob) so'zlari"],"3-15":["idc3",15,"Olmosh"],"3-16":["idc3",16,"Eskirgan so'zlar: tarixiy so'zlar va arxaizmlar"],"3-17":["idc3",17,"Yangi so'zlar (neologizmlar)"],"3-18":["idc3",18,"Harf birikmalari va yangi alifbo: ş, ç, ng"],"3-19":["idc3",19,"Antonim va omonimlar"],"3-20":["idc3",20,"Iboralar (frazeologik birikmalar)"],"3-21":["idc3",21,"So'zlashuv uslubi"],"3-22":["idc3",22,"Dialog va uning tinish belgilari"],"3-23":["idc3",23,"Rasmiy uslub: ariza, e'lon, tabrik"],"3-24":["idc3",24,"Badiiy va ilmiy uslub"],"3-25":["idc3",25,"Kitob haqida taqriz yozish"],"4-01":["idc4",1,"\"O'tkan kunlar\" – 1-qism (1–71 bet) — Abdulla Qodiriy"],"4-02":["idc4",2,"\"O'tkan kunlar\" – 2-qism (72–154 bet) — Abdulla Qodiriy"],"4-03":["idc4",3,"\"O'tkan kunlar\" – 3-qism (155–220 bet) — Abdulla Qodiriy"],"4-04":["idc4",4,"\"Kecha va kunduz\" – 1-qism (3–110 bet) — Abdulhamid Cho'lpon"],"4-05":["idc4",5,"\"Kecha va kunduz\" – 2-qism (111–265 bet) — Abdulhamid Cho'lpon"],"4-06":["idc4",6,"\"Tushda kechgan umrlar\" – 1-qism (1–65 bet) — O'tkir Hoshimov"],"4-07":["idc4",7,"\"Tushda kechgan umrlar\" – 2-qism (66–142 bet) — O'tkir Hoshimov"],"4-08":["idc4",8,"\"Ikki eshik orasi\" – 1-qism (1–112 bet) — O'tkir Hoshimov"],"4-09":["idc4",9,"\"Ikki eshik orasi\" – 2-qism (113–215 bet) — O'tkir Hoshimov"],"4-10":["idc4",10,"\"Lolazor\" — Murod Muhammad Do'st"],"4-11":["idc4",11,"\"Otamdan qolgan dalalar\" – 1-qism (1–74 bet) — Tog'ay Murod"],"4-12":["idc4",12,"\"Otamdan qolgan dalalar\" – 2-qism (75–168 bet) — Tog'ay Murod"],"4-13":["idc4",13,"\"Qiyomat\" – 1-qism (1–66 bet) — Chingiz Aytmatov"],"4-14":["idc4",14,"\"Qiyomat\" – 2-qism (67–126 bet) — Chingiz Aytmatov"],"4-15":["idc4",15,"\"Qiyomat\" – 3-qism (127–188 bet) — Chingiz Aytmatov"],"4-16":["idc4",16,"\"Asrga tatigulik kun\" – 1-qism (1–147 bet) — Chingiz Aytmatov"],"4-17":["idc4",17,"\"Asrga tatigulik kun\" – 2-qism (148–242 bet) — Chingiz Aytmatov"],"4-18":["idc4",18,"\"Asrga tatigulik kun\" – 3-qism (243–421 bet) — Chingiz Aytmatov"],"4-19":["idc4",19,"\"Zamonamiz qahramoni\" – 1-qism (1–68 bet) — Mixail Lermontov"],"4-20":["idc4",20,"\"Zamonamiz qahramoni\" – 2-qism (69–173 bet) — Mixail Lermontov"],"4-21":["idc4",21,"\"Yashamoq\" – 1-qism (1–140 bet) — Yu Xua"],"4-22":["idc4",22,"\"Yashamoq\" – 2-qism (141–281 bet) — Yu Xua"],"4-23":["idc4",23,"\"Sag'ri teri tilsimi\" – 1-qism (Tilsim) — Onore de Balzak"],"4-24":["idc4",24,"\"Sag'ri teri tilsimi\" – 2-qism (Yuraksiz ayol) — Onore de Balzak"],"4-25":["idc4",25,"\"Sag'ri teri tilsimi\" – 3-qism (Jon talvasasi) — Onore de Balzak"],"4-26":["idc4",26,"\"Graf Monte Kristo\" – 1-qism (1–243 bet) — Aleksandr Dyuma"],"4-27":["idc4",27,"\"Graf Monte Kristo\" – 2-qism (244–497 bet) — Aleksandr Dyuma"],"4-28":["idc4",28,"\"Graf Monte Kristo\" – 3-qism (498–745 bet) — Aleksandr Dyuma"],"4-29":["idc4",29,"\"Yo'l-yo'l pijama kiygan bolakay\" — Jon Boyn"],"4-30":["idc4",30,"\"Gulliverning sayohatlari\" – 1-qism (1–115 bet) — Jonatan Svift"],"4-31":["idc4",31,"\"Gulliverning sayohatlari\" – 2-qism (116–242 bet) — Jonatan Svift"],"4-32":["idc4",32,"\"Sudxo'rning o'limi\" — Sadriddin Ayniy"],"4-33":["idc4",33,"\"Chapaklar va chalpaklar mamlakati\" — Erkin A'zam"],"4-34":["idc4",34,"\"Oq kema\" — Chingiz Aytmatov"],"4-35":["idc4",35,"\"Molxona\" — Jorj Oruell"],"4-36":["idc4",36,"\"Kichkina shahzoda\" — Antuan de Sent-Ekzyuperi"],"4-37":["idc4",37,"\"Temir xotin\" — Sharof Boshbekov"],"4-38":["idc4",38,"\"Ranjkom\" — Abdulla Oripov"],"4-39":["idc4",39,"\"Anor\" — Abdulla Qahhor"],"4-40":["idc4",40,"\"Mening o'g'rigina bolam\" — G'afur G'ulom"],"4-41":["idc4",41,"\"Muzqaymoq\" — Odil Yoqubov"],"4-42":["idc4",42,"\"Tafakkur\" — Zulfiya Qurolboy qizi"],"4-43":["idc4",43,"\"Shamolni tutib bo'lmaydi\" — Nazar Eshonqul"],"4-44":["idc4",44,"\"Maymun yetaklagan odam\" — Nazar Eshonqul"],"4-45":["idc4",45,"\"Puankare\" — Abduqayum Yo'ldosh"],"4-46":["idc4",46,"\"Hayotga muhabbat\" — Jek London"],"4-47":["idc4",47,"\"Oq sukunat\" — Jek London"],"4-48":["idc4",48,"\"Garov\" — Anton Chexov"],"4-49":["idc4",49,"\"Xameleon\" — Anton Chexov"],"4-50":["idc4",50,"\"Semiz va ozg'in\" — Anton Chexov"],"4-51":["idc4",51,"\"Malla sochlilar uyushmasi\" — Artur Konan Doyl"],"4-52":["idc4",52,"\"Evrilish\" — Frans Kafka"],"4-53":["idc4",53,"Aziz Nesin hikoyalari"],"5-01":["idc5",1,"Adabiyot turlari: epos, lirika, drama"],"5-02":["idc5",2,"Epik janrlar: roman, qissa, hikoya, ertak, doston"],"5-03":["idc5",3,"Lirik janrlar va mumtoz she'riy shakllar (g'azal, ruboiy, tuyuq, fard, muxammas)"],"5-04":["idc5",4,"Dramatik janrlar: tragediya, komediya, drama"],"5-05":["idc5",5,"Xalq og'zaki ijodi (folklor)"],"5-06":["idc5",6,"Syujet va kompozitsiya"],"5-07":["idc5",7,"Obraz, xarakter va badiiy detal"],"5-08":["idc5",8,"Mavzu, g'oya va konflikt"],"5-09":["idc5",9,"Badiiy tasvir vositalari: o'xshatish, sifatlash, jonlantirish, metafora"],"5-10":["idc5",10,"Mumtoz badiiy san'atlar: tashbeh, tazod, tajnis, iyhom, talmeh, tajohuli orifona"],"5-11":["idc5",11,"Barmoq vazni, bo'g'in va turoq"],"5-12":["idc5",12,"Aruz vazni asoslari"],"5-13":["idc5",13,"Qofiya, raviy va radif"],"5-14":["idc5",14,"Mumtoz adabiyot: Navoiy, Bobur va boshqalar"],"5-15":["idc5",15,"Jadid adabiyoti va XX asr o'zbek adabiyoti"]};
const COURSE_LEVEL = {
  idc1: "Milliy sertifikat (ona tili): fonetika, imlo, leksika, morfemika, so'z turkumlari, sintaksis, punktuatsiya, uslubiyat — o'rta va qiyin daraja",
  idc2: "5-sinf ona tili (1-qism): alifbo, gap turlari, ko'chma ma'no, fe'l, unlilar va undoshlar imlosi, sinonimlar — oson daraja, qisqa gaplar",
  idc3: "5-sinf ona tili (2-qism): undoshlar imlosi, ot, sifat, son, olmosh, eskirgan va yangi so'zlar, iboralar, nutq uslublari — oson daraja",
  idc4: "Milliy sertifikat (adabiyot): 2026-yil ro'yxatidagi badiiy asarlar — muallif, qahramonlar, voqealar, g'oya. Faqat aniq va tekshirilgan faktlar",
  idc5: "Milliy sertifikat (adabiyot nazariyasi): adabiy tur va janrlar, badiiy san'atlar, aruz va barmoq vazni, qofiya, radif, adabiyot tarixi — o'rta daraja"
};
const DEFAULT_TOPICS = {
  idc1: ["Imlo qoidalari", "Sinonim, antonim va omonimlar", "Tinish belgilari"],
  idc2: ["Gapning maqsadga ko'ra turlari", "Fe'l", "Unlilar imlosi"],
  idc3: ["Sifat", "Son", "Nutq uslublari"],
  idc4: ["O'tkan kunlar", "Kecha va kunduz", "Anor"],
  idc5: ["Badiiy san'atlar", "Aruz vazni", "Adabiy janrlar"]
};
function topicOf(testId){
  const raw = String(testId || "");
  const m = raw.match(/^((?:[2-7]-)?\d{2})(?:-(test|open|.*))?$/);
  const id = m && TOPICS[m[1]] ? m[1] : null;
  if(!id) return { key: raw || "?", name: raw || "?", lesson: 0, course: "", id: "" };
  const [course, n, name] = TOPICS[id];
  return { key: id, id, name, lesson: n, course, kind: m[2] || "" };
}
const isKids = c => c === "idc2" || c === "idc3";   // 5-sinf kitoblari: soddaroq savollar
const lessonLabel = t => t.lesson ? `${(SEC[t.course] || {}).short || t.course} · ${t.lesson}-mavzu` : t.name;
// O'quvchining kursi (bo'limi): oxirgi testi → guruhga ochilgan mavzular → guruh nomi
function idsIn(v, out = []){
  if(!v) return out;
  if(typeof v === "string") out.push(v);
  else if(Array.isArray(v)) v.forEach(x => idsIn(x, out));
  else if(typeof v === "object") for(const k of Object.keys(v)){ if(v[k] === true || typeof v[k] === "number") out.push(k); else idsIn(v[k], out); }
  return out;
}
// O'quvchiga ochiq kitoblar: guruhida kamida bitta mavzusi ochilgan bo'limlar; mehmon — config/open.books (standart: 1-kitob)
function allowedCourses(u, g, openCfg){
  if(u && u.open && !g){ const b = openCfg && Array.isArray(openCfg.books) && openCfg.books.length ? openCfg.books : ["idc1"]; return new Set(b); }
  if(!g) return new Set();
  return new Set(idsIn(g.open).map(x => topicOf(x).course).filter(Boolean));
}
function studentCourse(u, g, at, allow){
  if(allow){ if(!allow.size) return "";
    if(at && at.length){ for(let i = at.length - 1; i >= 0; i--){ const c = topicOf(at[i].test).course; if(c && allow.has(c)) return c; } }
    const cnt = {}; idsIn((g && g.open) || {}).map(x => topicOf(x).course).filter(c => c && allow.has(c)).forEach(c => cnt[c] = (cnt[c] || 0) + 1);
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || [...allow][0];
  }
  if(at && at.length){ for(let i = at.length - 1; i >= 0; i--){ const c = topicOf(at[i].test).course; if(c) return c; } }
  if(g){
    const opened = idsIn(g.open).map(x => topicOf(x)).filter(t => t.course);
    if(opened.length){
      // eng ko'p mavzusi ochilgan bo'lim; teng bo'lsa — eng oxirgi ochilgan mavzuning bo'limi
      const cnt = {}; opened.forEach(t => cnt[t.course] = (cnt[t.course] || 0) + 1);
      return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    }
    const nm = groupName(g).toLowerCase();
    if(/nazariya/.test(nm)) return "idc5";
    if(/adabiyot|asar/.test(nm)) return "idc4";
    if(/5\s*-?\s*sinf/.test(nm)) return /2\s*-?\s*qism/.test(nm) ? "idc3" : "idc2";
  }
  return "idc1";
}
function openedTopics(g, course){
  const ids = idsIn(g && g.open).map(x => topicOf(x)).filter(t => t.course === course && t.lesson);
  return ids.sort((a, b) => b.lesson - a.lesson).slice(0, 3);
}

function attemptsOf(res){
  const a = (res && (res.attempts || res.list || res.items)) || [];
  return (Array.isArray(a) ? a : Object.values(a)).map(x => ({
    test: x.test || x.k || x.id || "?", title: x.title || x.name || "",
    score: +(x.score != null ? x.score : x.p) || 0, total: +(x.total != null ? x.total : x.t) || 0,
    at: toMs(first(x, ["at", "time", "date", "ts", "t0"]))
  })).filter(x => x.total > 0);
}
const testTitle = a => { if(a.title) return a.title; const t = topicOf(a.test); return t.lesson ? `${lessonLabel(t)} · ${t.kind === "open" ? "yozma" : "test"}` : a.test; };

function userGroupId(u, groups){
  const g = first(u, BOT.USER_GROUP_FIELDS);
  if(g) return Array.isArray(g) ? g[0] : g;
  for(const gr of groups){
    const m = gr.members || gr.students;
    if(Array.isArray(m) && m.includes(u.id)) return gr.id;
    if(m && typeof m === "object" && !Array.isArray(m) && m[u.id]) return gr.id;
  }
  return null;
}
async function ctxData(env, need = {}){
  const [users, groups, pay] = await Promise.all([all(env, "users"), all(env, "groups"), cfgDoc(env, "pay")]);
  const out = { users, groups, pay: pay || {}, U: {}, G: {} };
  users.forEach(u => out.U[u.id] = u); groups.forEach(g => out.G[g.id] = g);
  out.gidOf = u => userGroupId(u, groups);
  out.members = gid => users.filter(u => u.role === "student" && out.gidOf(u) === gid);
  if(need.results){ out.R = {}; (await all(env, "results")).forEach(r => out.R[r.id] = r); }
  if(need.board){ out.Bd = {}; (await all(env, "board")).forEach(r => out.Bd[r.id] = r); }
  if(need.tg){
    out.TU = {}; (await all(env, "tgusers")).forEach(r => out.TU[r.id] = r);
    out.TC = await all(env, "tgchats");
  }
  return out;
}
const userName = u => (u && (u.name || u.fullName || u.login)) || "Nomsiz";
const groupName = g => (g && (g.name || g.title || g.code || g.id)) || "Guruhsiz";

/* ——— Ko'rish huquqlari ——— */
function canSeeGroup(viewer, g){
  if(!g) return false;
  if(viewer.role === "admin") return true;
  if(viewer.role === "subadmin") return !g.centerId;
  if(viewer.role === "teacher") return g.teacherId === viewer.uid;
  if(viewer.role === "center") return !!viewer.centerId && g.centerId === viewer.centerId;
  return false;
}
function visibleGroups(viewer, D){ return D.groups.filter(g => canSeeGroup(viewer, g)).sort((a, b) => groupName(a).localeCompare(groupName(b))); }
function canSeeUser(viewer, u, D){
  if(!u) return false;
  if(viewer.role === "admin") return true;
  const g = D.G[D.gidOf(u)];
  if(viewer.role === "subadmin") return u.role === "student" ? !(g && g.centerId) : false;
  if(viewer.role === "teacher") return u.role === "student" && ((g && g.teacherId === viewer.uid) || u.createdBy === viewer.uid);
  if(viewer.role === "center") return u.role === "student" && !!g && !!viewer.centerId && g.centerId === viewer.centerId;
  return false;
}

/* ——— To'lov holati ——— */
function paidField(u, D){
  for(const f of BOT.PAID_FIELDS) if(u && u.__raw && u.__raw[f]) return f;
  if(D) for(const x of D.users) for(const f of BOT.PAID_FIELDS) if(x.__raw && x.__raw[f]) return f;
  return BOT.PAID_DEFAULT_FIELD;
}
const isDay = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
// "YYYY-MM-DD" — sayt shu kunni ham hisobga oladi (kun oxirigacha, Toshkent vaqti)
function paidUntil(u){ const v = first(u, BOT.PAID_FIELDS); if(isDay(v)) return Date.parse(v + "T00:00:00Z") - BOT.TZ_OFFSET_MIN * 60000 + DAYMS - 1000; return toMs(v); }
const payOn = D => !!(D && D.pay && D.pay.on);
function payInfo(u, D){
  const g = D.G[D.gidOf(u)];
  const off = !payOn(D);                                         // saytda to'lov tizimi o'chirilgan
  const free = off || u.free === true || u.open === true || (g && /^(free|bepul)$/i.test(String(g.payMode || "")));   // ochiq (o'zi ro'yxatdan o'tgan) o'quvchi kurs to'lovi to'lamaydi — faqat Pro/Max/⚡
  const until = paidUntil(u);
  const rawPaid = first(u, BOT.PAID_FIELDS);
  // sayt kabi: muddatning oxirgi kuni = 0, ertasidan boshlab manfiy
  const days = until ? (isDay(rawPaid) ? Math.round((Date.parse(rawPaid) - Date.parse(dayKey())) / DAYMS) : Math.ceil((until - Date.now()) / DAYMS)) : null;
  // To'lov muddati yo'q bo'lsa — guruhdagi sinov muddati (agar saytda berilgan bo'lsa)
  let trialUntil = 0;
  if(!until && !free){
    const td = +first(g || {}, ["trial", "trialDays", "sinov"]) || 0;
    const created = toMs(first(u, BOT.CREATED_FIELDS));
    if(td > 0 && created) trialUntil = created + td * DAYMS;
  }
  const trial = trialUntil > Date.now();
  return { free, off, until, days, trial, trialUntil, active: !!(free || trial || (until && until > Date.now())), price: (g && g.price) || (D.pay && D.pay.price) };
}
function payLine(p){
  if(p.off) return "🎁 Bepul (to'lov tizimi o'chirilgan)";
  if(p.free) return "🎁 Bepul";
  if(p.trial) return `🧪 Sinov muddati: ${fmtDate(p.trialUntil)} gacha`;
  if(!p.until) return "⛔ To'lov qilinmagan";
  if(p.days > 0) return `✅ ${fmtDate(p.until)} gacha (${p.days} kun qoldi)`;
  if(p.days === 0) return `⏳ Bugun oxirgi kun (${fmtDate(p.until)})`;
  return `⛔ Muddat tugagan (${fmtDate(p.until)})`;
}
// Muddatni uzaytirish: saytdagi maydon turini saqlab yozamiz
async function extendPaid(env, uid, months, D){
  const u = await DB.get(env, "users/" + uid); if(!u) throw new Error("Foydalanuvchi topilmadi");
  const f = paidField(u, D);
  let rawType = null; const sample = (u.__raw && u.__raw[f]) || (D && D.users.map(x => x.__raw && x.__raw[f]).find(Boolean));
  if(sample) rawType = "integerValue" in sample ? "ms" : "doubleValue" in sample ? "ms" : "timestampValue" in sample ? "ts" : "stringValue" in sample ? (/^\d{4}-\d{2}-\d{2}$/.test(sample.stringValue) ? "date" : "iso") : null;
  rawType = rawType || BOT.PAID_DEFAULT_TYPE;
  if(rawType === "date"){
    const cur = first(u, BOT.PAID_FIELDS); const today = dayKey();
    const baseDay = isDay(cur) && cur > today ? cur : today;
    const nd = addMonthsDay(baseDay, months);
    await DB.setRaw(env, "users/" + uid, f, { stringValue: nd });
    if(u.payReq) await DB.set(env, "users/" + uid, { payReq: "" });   // saytdagi "To'lov qildim" so'rovi bajarildi
    return paidUntil({ [f]: nd });
  }
  const base = Math.max(Date.now(), paidUntil(u) || 0);
  const nu = base + months * BOT.MONTH_DAYS * DAYMS;
  const raw = rawType === "ts" ? { timestampValue: new Date(nu).toISOString() } : rawType === "iso" ? { stringValue: new Date(nu).toISOString() } : { integerValue: String(nu) };
  await DB.setRaw(env, "users/" + uid, f, raw);
  return nu;
}

// Saytdagi addMonth bilan bir xil: oyning oxirgi kunidan oshib ketsa — oy oxiri
function addMonthsDay(iso, months){
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

/* ——— Statistika ——— */
function studentStats(uid, D, sinceMs = 0){
  const at = attemptsOf(D.R && D.R[uid]);
  const sel = at.filter(a => a.at >= sinceMs || (!a.at && !sinceMs));
  const sc = sel.reduce((s, a) => s + a.score, 0), tt = sel.reduce((s, a) => s + a.total, 0);
  const last = at.reduce((m, a) => Math.max(m, a.at), 0);
  return { n: sel.length, avg: pct(sc, tt), last, all: at };
}
function boardPoints(uid, D, sinceMs = 0){
  const b = D.Bd && D.Bd[uid]; if(!b || !Array.isArray(b.ev)) return 0;
  return b.ev.reduce((s, e) => s + ((toMs(e.at) >= sinceMs) ? (+e.p || 0) : 0), 0);
}
function weakTopics(at, passPct = BOT.PASS_DEFAULT, n = 3){
  const m = {};
  for(const a of at){ const t = topicOf(a.test); const k = t.key; m[k] = m[k] || { t, s: 0, tt: 0 }; m[k].s += a.score; m[k].tt += a.total; }
  return Object.values(m).map(x => ({ t: x.t, p: pct(x.s, x.tt) })).filter(x => x.p < passPct).sort((a, b) => a.p - b.p).slice(0, n);
}
const periodStart = p => p === "d" ? dayStartMs() : p === "w" ? Date.now() - 7 * DAYMS : p === "m" ? Date.now() - 30 * DAYMS : 0;
const PERIOD_NAME = { d: "Bugun", w: "Hafta", m: "Oy", a: "Umumiy" };
function ranking(uids, D, period){
  const s = periodStart(period);
  return uids.map(id => ({ id, p: boardPoints(id, D, s), name: (D.Bd && D.Bd[id] && D.Bd[id].name) || userName(D.U[id]) })).sort((a, b) => b.p - a.p);
}

/* ——— Chat ↔ akkaunt ——— */
async function chatsOfUid(env, uid){ const t = (await byId(env, "tgusers"))[uid]; return t && t.chat ? [t.chat] : []; }
async function parentChats(env, uid){ return (await all(env, "tgchats")).filter(c => c.role === "parent" && Array.isArray(c.kids) && c.kids.includes(uid) && !c.blocked).map(c => c.id); }
// To'lov va hisobotlar oluvchi xodimlar: guruh ustozi + adminlar (+ yordamchi adminlar, markaz bo'lmasa)
async function staffChatsFor(env, D, student){
  const g = D.G[D.gidOf(student)];
  const TU = await byId(env, "tgusers"); const out = new Set();
  for(const u of D.users){
    const tu = TU[u.id]; if(!tu || !tu.chat) continue;
    if(u.role === "admin") out.add(tu.chat);
    else if(u.role === "subadmin" && !(g && g.centerId)) out.add(tu.chat);
    else if(u.role === "teacher" && g && g.teacherId === u.id) out.add(tu.chat);
  }
  return [...out];
}

/* ═══════════════════ Bot: menyular va oqimlar ═══════════════════ */

const K = {
  daily: "⚡ Kunlik savollar", res: "📊 Natijalarim", rate: "🏆 Reyting", ai: "🤖 AI ustoz", pay: "💳 To'lov", prof: "👤 Profil",
  site: "🌐 Platforma", help: "❓ Yordam", back: "⬅️ Menyu",
  groups: "👥 Guruhlarim", allgroups: "👥 Guruhlar", pays: "🔔 To'lovlar", bc: "📢 Xabar yuborish", rep: "📈 Hisobot",
  find: "🔎 O'quvchi qidirish", stats: "📊 Statistika", centers: "🏫 Markazlar", set: "⚙️ Bot sozlamalari",
  tgg: "👥 Telegram guruhlar", kid: "📊 Farzandim", kidpay: "💳 To'lov holati", kidmsg: "✉️ Ustozga yozish", cent: "📈 Markaz hisoboti", panel: "📱 Panel", audio: "🎧 Audiokitoblar"
};
function menuKb(env, role){
  const w = { text: K.site, web_app: { url: siteUrl(env) } };
  const rows = {
    student: [[K.daily, K.res], [K.rate, K.ai], [K.pay, K.panel], [K.prof, w], [K.help]],
    teacher: [[K.stats, K.rate], [K.groups, K.pays], [K.bc, K.find], [K.tgg, K.panel], [K.prof, w], [K.help]],
    subadmin: [[K.stats, K.rate], [K.allgroups, K.pays], [K.bc, K.find], [K.tgg, K.panel], [K.audio, K.prof], [w, K.help]],
    admin: [[K.stats, K.rate], [K.allgroups, K.pays], [K.bc, K.find], [K.centers, K.set], [K.tgg, K.panel], [K.audio, K.prof], [w, K.help]],
    parent: [[K.kid, K.kidpay], [K.kidmsg, K.panel], [K.help]],
    center: [[K.cent, K.rate], [K.panel, K.help]]
  }[role];
  if(!rows) return { reply_markup: { remove_keyboard: true } };
  return { reply_markup: { keyboard: rows.map(r => r.map(x => typeof x === "string" ? { text: x } : x)), resize_keyboard: true, is_persistent: true } };
}
const backKb = { reply_markup: { keyboard: [[{ text: K.back }]], resize_keyboard: true } };

/* ——— Chat holati va foydalanuvchi ——— */
async function getChat(env, chat){ return (await DB.get(env, "tgchats/" + chat)) || {}; }
const setState = (env, chat, s, d = {}) => DB.set(env, "tgchats/" + chat, { st: s ? { s, d, at: Date.now() } : undefined });
async function viewerOf(env, chat, C){
  const V = { chat, C, role: C.role || "guest", uid: C.uid || null, user: null, centerId: C.centerId || null };
  if(C.uid){
    const D = await ctxData(env);
    const u = D.U[C.uid];
    if(u && ["admin", "subadmin", "teacher", "student"].includes(u.role)){ V.user = u; V.role = u.role; }
    else { V.role = "guest"; V.uid = null; }
  }
  return V;
}
const notifOn = (C, k) => !(C && C.notif && C.notif[k] === false);

/* ——— Kirish matnlari ——— */
async function showMenu(env, V, intro){
  if(V.role === "guest") return welcome(env, V.chat);
  const name = V.user ? userName(V.user) : (V.C.name || "");
  const t = intro || `${ROLE_NAME[V.role]}${name ? " · <b>" + esc(name) + "</b>" : ""}\nKerakli bo'limni tanlang 👇`;
  return send(env, V.chat, t, menuKb(env, V.role));
}
const ADMIN_CONTACT = "Admin: +998 93 773 04 07 · Telegram: @akbaraliabdullayev";
function welcome(env, chat){
  return send(env, chat,
    "👋 <b>" + BRAND + " platformasining rasmiy boti</b>\n\n" +
    "🎓 <b>Ona tili va adabiyotdan milliy sertifikat</b>ga tayyorlanish uchun to'liq platforma:\n" +
    "📚 5 ta kitob — Universal qo'llanma, 5-sinf ona tili (1- va 2-qism), 36 ta badiiy asar, adabiyot nazariyasi\n" +
    "📝 har mavzuda nazariya, 30 ta test va 20 ta yozma savol — avtomatik tekshiriladi\n" +
    "🎯 haqiqiy formatdagi mock testlar, esse tekshiruvi, ball va sertifikat\n" +
    "🤖 AI ustoz — xatoni qoida bilan tushuntiradi, esseni mezon bo'yicha tekshiradi\n" +
    "⚔️ Arena — boshqalar bilan jonli bellashuv, ligalar, turnirlar\n" +
    "🏆 reyting, kunlik savollar, ota-onaga hisobot\n\n" +
    "Bu botda: ⚡ kunlik savollar · 📊 natija va reyting · 🤖 AI yordam · 💳 to'lov · 🔔 eslatmalar\n\n" +
    "🆓 Saytda <b>bepul ro'yxatdan o'ting</b> (telefon raqam bilan) yoki o'qituvchingiz bergan <b>login va parol</b> bilan kiring.\n" +
    `📞 ${esc(ADMIN_CONTACT)}`,
    Object.assign(ik([[B("🔐 Login va parol bilan kirish", "m:login")], [W(env, "🌐 Saytga kirish / ro'yxatdan o'tish")], [B("👨‍👩‍👧 Ota-onalar uchun", "m:parinfo")]]), {}));
}
function helpText(role){
  const common = "\n\n<b>Buyruqlar:</b> /menu — menyu, /cancel — bekor qilish, /logout — botdan chiqish";
  const t = {
    student: "🎓 <b>O'quvchi uchun</b>\n\n⚡ <b>Kunlik savollar</b> — har kuni xato qilgan mavzularingizdan yangi savollar. Seriyani uzmang 🔥\n📊 <b>Natijalarim</b> — testlar, o'rtacha foiz, takrorlash kerak bo'lgan darslar\n🏆 <b>Reyting</b> — guruhdagi o'rningiz (kun/hafta/oy)\n🤖 <b>AI ustoz</b> — savol yozing yoki savol rasmini yuboring\n💳 <b>To'lov</b> — karta raqami va chek yuborish\n👤 <b>Profil</b> — bildirishnomalar, ota-onani ulash",
    teacher: "👨‍🏫 <b>Ustoz uchun</b>\n\n👥 <b>Guruhlarim</b> — statistika, reyting, nofaollar, to'lov holati, o'quvchilar\n🔔 <b>To'lovlar</b> — chek tasdiqlash (✅ +1 oy / ❌)\n📢 <b>Xabar yuborish</b> — guruh o'quvchilari yoki ota-onalariga\n📈 <b>Hisobot</b> — haftalik guruh hisoboti\n🔎 <b>O'quvchi qidirish</b> — kartasi, testlari, shaxsiy xabar",
    subadmin: "🛡 <b>Yordamchi admin</b>\n\nBarcha guruh va o'quvchilarni ko'rasiz, to'lov tasdiqlaysiz, xabar yuborasiz, hisobot olasiz. Har kuni 21:00 da kunlik statistika keladi.",
    admin: "👑 <b>Bosh admin</b>\n\n📊 Statistika · 👥 Guruhlar · 🔔 To'lovlar · 📢 Xabar (hammaga/guruhga) · 🔎 Qidirish · 🏫 Markazlar (rahbar havolasi, hisobot) · ⚙️ Bot sozlamalari · 🎧 Audiokitoblar (/audio — saytga audio kitob yuklash).\nHar kuni 21:00 da statistika, dushanba kuni haftalik hisobot keladi.",
    parent: "👨‍👩‍👧 <b>Ota-ona uchun</b>\n\n📊 Farzandingiz natijalari va faolligi\n💳 To'lov holati va chek yuborish\n✉️ Ustozga yozish\nHar dushanba haftalik hisobot keladi. Yana bir farzandni ulash uchun uning profilidagi havoladan foydalaning.",
    center: "🏫 <b>Markaz rahbari</b>\n\n📈 Markaz hisoboti — guruhlar, o'quvchilar, faollik va to'lovlar. Har dushanba haftalik hisobot keladi.",
    guest: "Botdan foydalanish uchun /start bosing va login-parolingiz bilan kiring."
  }[role] || "";
  return t + common;
}

/* ——— Akkaunt ulash ——— */
// Telefon raqam bilan kirish (saytdagi kabi): +998 90 123 45 67 / 901234567 → 998901234567
function normLogin(v){ const t = String(v || "").trim(); if(!/^[+\d\s()-]{9,}$/.test(t)) return t; let d = t.replace(/\D/g, ""); if(d.length === 9) d = "998" + d; return /^998\d{9}$/.test(d) ? d : t; }
async function verifyLogin(env, login, pass){
  if(env.__verify) return env.__verify(login, pass);
  if(!env.FIREBASE_API_KEY) throw new Error("FIREBASE_API_KEY kiritilmagan");
  login = normLogin(login);
  const email = login.includes("@") ? login : login.toLowerCase() + BOT.LOGIN_DOMAIN;
  const r = await xfetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + env.FIREBASE_API_KEY,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: pass, returnSecureToken: false }) });
  const j = await r.json(); return j.localId || null;
}
async function verifyIdToken(env, idToken){
  if(env.__verifyToken) return env.__verifyToken(idToken);
  const r = await xfetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + env.FIREBASE_API_KEY,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const j = await r.json(); return (j.users && j.users[0] && j.users[0].localId) || null;
}
async function linkAccount(env, chat, uid, from){
  const D = await ctxData(env); const u = D.U[uid];
  if(!u) return send(env, chat, "❌ Bu akkaunt platformada topilmadi.");
  const old = await DB.get(env, "tgusers/" + uid);
  if(old && old.chat && String(old.chat) !== String(chat)){
    await DB.set(env, "tgchats/" + old.chat, { uid: undefined, role: "guest", st: undefined });
    await send(env, old.chat, "ℹ️ Akkauntingiz boshqa Telegramga ulandi. Bu yerda chiqarildingiz.", { reply_markup: { remove_keyboard: true } });
  }
  const C = await getChat(env, chat);
  if(C.uid && C.uid !== uid) await DB.del(env, "tgusers/" + C.uid).catch(() => {});
  const tgName = [from && from.first_name, from && from.last_name].filter(Boolean).join(" ");
  await DB.set(env, "tgchats/" + chat, { uid, role: u.role, name: userName(u), at: Date.now(), st: undefined, tgName, tgUser: (from && from.username) || "", kids: undefined, centerId: undefined, fails: 0, blocked: false });
  await DB.set(env, "tgusers/" + uid, { chat: Number(chat), at: Date.now(), role: u.role });
  const V = await viewerOf(env, chat, { uid, role: u.role });
  return showMenu(env, V, `✅ <b>Xush kelibsiz, ${esc(userName(u))}!</b>\nRol: ${ROLE_NAME[u.role]}\n\n` + helpText(u.role).split("\n\n<b>Buyruqlar")[0]);
}
async function useCode(env, code, type){
  const c = await DB.get(env, "tgcodes/" + code);
  if(!c || c.type !== type || (c.exp && c.exp < Date.now())) return null;
  if(type !== "p") await DB.del(env, "tgcodes/" + code);     // ota-ona havolasi ikkala ota-ona uchun muddat ichida qayta ishlaydi
  return c;
}
async function makeCode(env, data, days = 3){
  const code = rnd(10);
  await DB.set(env, "tgcodes/" + code, Object.assign({ exp: Date.now() + days * DAYMS, at: Date.now() }, data), false);
  return code;
}
async function onStart(env, msg, payload){
  const chat = msg.chat.id;
  if(/^c_/.test(payload)){
    const c = await useCode(env, payload.slice(2), "c");
    if(!c) return send(env, chat, "⌛ Havola eskirgan yoki noto'g'ri. Saytda “Telegramni ulash” tugmasini qayta bosing yoki login-parol bilan kiring.", ik([[B("🔐 Login va parol bilan kirish", "m:login")]]));
    return linkAccount(env, chat, c.uid, msg.from);
  }
  if(/^p_/.test(payload)){
    const c = await useCode(env, payload.slice(2), "p");
    if(!c) return send(env, chat, "⌛ Havola eskirgan. Farzandingizdan (yoki ustozdan) yangi havola so'rang.");
    const C = await getChat(env, chat);
    if(C.uid) return send(env, chat, "ℹ️ Bu Telegram o'quvchi/ustoz akkauntiga ulangan. Ota-ona sifatida ulanish uchun boshqa Telegram hisobidan oching yoki avval /logout qiling.");
    const kids = Array.from(new Set([...(C.kids || []), c.uid]));
    const D = await ctxData(env); const kid = D.U[c.uid];
    await DB.set(env, "tgchats/" + chat, { role: "parent", kids, name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" "), at: Date.now(), st: undefined });
    const kc = await chatsOfUid(env, c.uid);
    for(const x of kc) await send(env, x, `👨‍👩‍👧 Ota-onangiz (${esc(msg.from.first_name || "")}) botga ulandi. Endi ular haftalik natijangizni ko'radi.`);
    return showMenu(env, { chat, role: "parent", C: { kids } }, `✅ <b>Ulandingiz!</b>\nFarzandingiz: <b>${esc(userName(kid))}</b>\n\nHar dushanba haftalik hisobot, test natijalari va to'lov eslatmalari keladi.`);
  }
  if(/^y_/.test(payload)){              // saytdan to'lov: kirish majburiy (login + parol yoki oldin ulangan shu akkaunt)
    const code = payload.slice(2);
    const c = await DB.get(env, "tgcodes/" + code);
    if(!c || c.type !== "y" || (c.exp && c.exp < Date.now())) return send(env, chat, "⌛ To'lov havolasi eskirgan. Saytda «Telegram orqali to'lash» tugmasini qayta bosing.");
    const C = await getChat(env, chat);
    if(C.uid === c.uid) return showIntent(env, chat, code);
    if(C.lock && C.lock > Date.now()) return send(env, chat, `⛔ Ko'p noto'g'ri urinish. ${Math.ceil((C.lock - Date.now()) / 60000)} daqiqadan keyin qayta urinib ko'ring.`);
    await setState(env, chat, "login", { pay: code });
    return send(env, chat, "🔐 To'lovni davom ettirish uchun <b>platformadagi loginingizni</b> yozing:\n<i>(telefon raqam bilan ro'yxatdan o'tgan bo'lsangiz — telefon raqamingiz)</i>", backKb);
  }
  if(/^m_/.test(payload)){
    const c = await useCode(env, payload.slice(2), "m");
    if(!c) return send(env, chat, "⌛ Havola eskirgan. Admindan yangi havola so'rang.");
    await DB.set(env, "tgchats/" + chat, { role: "center", centerId: c.centerId, name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" "), at: Date.now(), st: undefined });
    return showMenu(env, { chat, role: "center", C: {} }, `✅ <b>${esc(c.centerName || "Markaz")}</b> rahbari sifatida ulandingiz.\nHar dushanba haftalik hisobot keladi.`);
  }
  const C = await getChat(env, chat);
  const V = await viewerOf(env, chat, C);
  if(V.role === "guest") return welcome(env, chat);
  return showMenu(env, V);
}
async function logout(env, V){
  if(V.uid) await DB.del(env, "tgusers/" + V.uid).catch(() => {});
  await DB.set(env, "tgchats/" + V.chat, { uid: undefined, role: "guest", kids: undefined, centerId: undefined, st: undefined });
  return send(env, V.chat, "🚪 Botdan chiqdingiz. Qayta kirish uchun /start bosing.", { reply_markup: { remove_keyboard: true } });
}

/* ——— Asosiy kirish nuqtasi ——— */
async function handleUpdate(env, upd){
  SUB = 0;
  try{
    if(upd.poll_answer) return await onPollAnswer(env, upd.poll_answer);
    const isGrp = c => !!c && ["group", "supergroup"].includes(c.type);
    if(upd.message && isGrp(upd.message.chat)) return await onGroupMessage(env, upd.message);
    if(upd.callback_query && upd.callback_query.message && isGrp(upd.callback_query.message.chat)) return await onGroupCallback(env, upd.callback_query);
    if(upd.my_chat_member && isGrp(upd.my_chat_member.chat)){
      const st = upd.my_chat_member.new_chat_member && upd.my_chat_member.new_chat_member.status, ch = upd.my_chat_member.chat.id;
      if(st === "left" || st === "kicked") return await DB.del(env, "tggroups/" + ch).catch(() => {});
      if((st === "member" || st === "administrator") && !(await DB.get(env, "tggroups/" + ch))) return await send(env, ch, "👋 Salom! Men <b>" + BRAND + "</b> botiman.\nBu guruhni platformaga ulash uchun ustoz yoki admin <b>/ulash</b> deb yozsin.");
      return;
    }
    if(upd.message) return await onMessage(env, upd.message);
    if(upd.callback_query) return await onCallback(env, upd.callback_query);
    if(upd.my_chat_member && upd.my_chat_member.new_chat_member && upd.my_chat_member.new_chat_member.status === "kicked")
      return await DB.set(env, "tgchats/" + upd.my_chat_member.chat.id, { blocked: true });
  }catch(e){
    console.log("bot error", e && (e.stack || e.message || e));
    const chat = (upd.message && upd.message.chat.id) || (upd.callback_query && upd.callback_query.message && upd.callback_query.message.chat.id);
    if(upd.callback_query) await answerCb(env, upd.callback_query.id, "Xatolik, qayta urinib ko'ring").catch(() => {});
    if(chat) await send(env, chat, "⚠️ Xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.\n<code>" + esc(String(e && e.message || e).slice(0, 150)) + "</code>").catch(() => {});
  }
}

async function onMessage(env, msg){
  if(!msg.chat || msg.chat.type !== "private") return;
  const chat = msg.chat.id, text = (msg.text || "").trim();
  if(text.startsWith("/start")) return onStart(env, msg, text.split(/\s+/)[1] || "");
  const C = await getChat(env, chat);
  if(C.blocked) await DB.set(env, "tgchats/" + chat, { blocked: false });
  const V = await viewerOf(env, chat, C);
  if(text === "/cancel" || text === "/menu" || text === K.back){ if(C.st) await setState(env, chat, null); return showMenu(env, V); }
  if(text === "/help" || text === K.help) return send(env, chat, helpText(V.role));
  if(text === "/logout") return send(env, chat, "Botdan chiqasizmi? Bildirishnomalar kelmay qoladi.", ik([[B("🚪 Ha, chiqish", "pf:out"), B("Bekor", "x")]]));
  if(text === "/login" && V.role === "guest") return startLogin(env, chat);
  if(text === "/id") return send(env, chat, `Chat ID: <code>${chat}</code>`);

  const isMenuBtn = Object.values(K).includes(text);
  if(C.st && C.st.s && !isMenuBtn){
    if(Date.now() - (C.st.at || 0) < 30 * 60000) return onState(env, V, msg, C.st);
    await setState(env, chat, null);
  }
  if(isMenuBtn && C.st) await setState(env, chat, null);
  const r = V.role;
  if(r === "guest") return welcome(env, chat);
  if(text === K.panel) return sendPanelButton(env, V);

  if(r === "student"){
    if([K.daily, K.res, K.rate, K.ai].includes(text) && await isLocked(env, V)) return lockedMsg(env, V);
    if(text === K.daily) return dailyStart(env, V);
    if(text === K.res) return showMyResults(env, V);
    if(text === K.rate) return showRating(env, V, null, "w");
    if(text === K.ai) return aiStart(env, V);
    if(text === K.pay) return showPay(env, V, V.uid);
    if(text === K.prof) return showProfile(env, V);
    if(msg.photo) return send(env, chat, "📷 Masalani AI ustozga yuborish uchun avval <b>" + K.ai + "</b> tugmasini bosing, chek yuborish uchun esa <b>" + K.pay + "</b>.");
  }
  if(r === "parent"){
    if(text === K.kid) return parentKids(env, V, "pk");
    if(text === K.kidpay) return parentKids(env, V, "pp");
    if(text === K.kidmsg) return parentKids(env, V, "pm");
  }
  if(r === "center"){
    if(text === K.cent) return showStats(env, V, "w");
    if(text === K.rate) return showRating(env, V, "all", "w");
  }
  if(["teacher", "subadmin", "admin"].includes(r)){
    if(text === K.groups || text === K.allgroups) return showGroups(env, V);
    if(text === K.pays) return showPays(env, V);
    if(text === K.bc) return bcMenu(env, V);
    if(text === K.rep) return reportMenu(env, V);
    if(text === K.find){ await setState(env, chat, "search"); return send(env, chat, "🔎 O'quvchining ismi yoki loginini yozing:", backKb); }
    if(text === K.prof) return showProfile(env, V);
    if(text === K.stats) return showStats(env, V, "w");
    if(text === K.rate) return showRating(env, V, "all", "w");
    if(text === K.centers && r === "admin") return showCenters(env, V);
    if(text === K.tgg) return showTgGroups(env, V);
    if(text === K.set && r === "admin") return showSettings(env, V);
    if((text === K.audio || text === "/audio") && auStaff(V)) return audioMenu(env, V);
    if(text && !text.startsWith("/") && !isMenuBtn) return doSearch(env, V, text);
  }
  return showMenu(env, V);
}

/* ——— Holatga bog'liq xabarlar (login, chek, AI, xabar...) ——— */
async function startLogin(env, chat){
  const C = await getChat(env, chat);
  if(C.lock && C.lock > Date.now()) return send(env, chat, `⛔ Ko'p noto'g'ri urinish. ${Math.ceil((C.lock - Date.now()) / 60000)} daqiqadan keyin qayta urinib ko'ring.`);
  await setState(env, chat, "login");
  return send(env, chat, "🔐 <b>Platformadagi loginingizni</b> yozing:\n<i>(ustozingiz yoki admin bergan login)</i>", backKb);
}
async function onState(env, V, msg, st){
  const chat = V.chat, text = (msg.text || "").trim();
  switch(st.s){
    case "login":
      if(!text) return send(env, chat, "Loginni matn qilib yozing.");
      await setState(env, chat, "pass", { login: text.slice(0, 60), pay: (st.d && st.d.pay) || undefined });
      return send(env, chat, "🔑 Endi <b>parolingizni</b> yozing.\n<i>Xavfsizlik uchun xabaringiz darhol o'chiriladi.</i>");
    case "pass": {
      await tg(env, "deleteMessage", { chat_id: chat, message_id: msg.message_id });
      if(!text) return send(env, chat, "Parolni matn qilib yozing.");
      let uid = null; try{ uid = await verifyLogin(env, st.d.login, text); }catch(e){ return send(env, chat, "⚠️ " + esc(e.message)); }
      if(!uid){
        const C = await getChat(env, chat); const fails = (C.fails || 0) + 1;
        await DB.set(env, "tgchats/" + chat, { fails, lock: fails >= 5 ? Date.now() + 15 * 60000 : undefined, st: fails >= 5 ? undefined : { s: "login", d: st.d && st.d.pay ? { pay: st.d.pay } : {}, at: Date.now() } });
        return send(env, chat, fails >= 5 ? "⛔ 5 marta noto'g'ri. 15 daqiqadan keyin urinib ko'ring." : `❌ Login yoki parol noto'g'ri (${fails}/5). Loginni qayta yozing:`);
      }
      await linkAccount(env, chat, uid, msg.from);
      if(st.d && st.d.pay){
        const it = await DB.get(env, "tgcodes/" + st.d.pay);
        if(it && it.uid !== uid) return send(env, chat, "⚠️ Bu to'lov havolasi boshqa akkaunt uchun yaratilgan. Saytga shu akkaunt bilan kirib, qaytadan bosing.");
        return showIntent(env, chat, st.d.pay);
      }
      return;
    }
    case "search": return doSearch(env, V, text);
    case "ai": if(await isLocked(env, V)){ await setState(env, chat, null); return lockedMsg(env, V); } return aiAsk(env, V, msg);
    case "receipt": return receiptIn(env, V, msg, st.d.uid || V.uid, st.d.pay);
    case "bc": {
      await setState(env, chat, "bc2", { aud: st.d.aud, f: chat, m: msg.message_id });
      const n = (await audience(env, V, st.d.aud)).length;
      return send(env, chat, `📢 Yuqoridagi xabar <b>${n} ta</b> qabul qiluvchiga yuboriladi. Tasdiqlaysizmi?`, ik([[B("✅ Yuborish", "bcok"), B("❌ Bekor", "bcno")]]));
    }
    case "dm": return dmSend(env, V, msg, st.d);
    case "reply": return replySend(env, V, msg, st.d);
    case "au1": case "au2": case "au3": return audioState(env, V, msg, st);
    case "card": {
      const parts = text.split("\n"); const digits = parts[0].replace(/\D/g, "");
      if(digits.length !== 16) return send(env, chat, "❗ Karta raqami 16 ta raqam bo'lishi kerak. Qaytadan yozing:");
      await DB.set(env, "config/pay", Object.assign({ card: digits }, parts[1] && parts[1].trim() ? { holder: parts[1].trim().slice(0, 60) } : {}));
      await setState(env, chat, null);
      return send(env, chat, "✅ Karta ma'lumoti saqlandi (saytda ham ko'rinadi).", menuKb(env, V.role));
    }
  }
  await setState(env, chat, null); return showMenu(env, V);
}

/* ═══════════════════ O'QUVCHI ═══════════════════ */
// To'lov qilmagan o'quvchini qulflash (saytdagidek): faqat To'lov va Profil ochiq
async function isLocked(env, V){
  if(V.role !== "student" || !V.user) return false;
  const cfg = await botCfg(env); if(!cfg.lockUnpaid) return false;
  const u = V.user; if(u.plan && isDay(u.planUntil) && u.planUntil >= dayKey()) return false;      // Pro/Max tarifi faol
  const plans = await cfgDoc(env, "plans"); if(plans && plans.on) return false;                     // saytdagi kabi: tariflar yoqilganda qulf yo'q (Free cheklovlari ishlaydi)
  const D = await ctxData(env);
  return !payInfo(V.user, D).active;
}
async function lockedMsg(env, V){
  const D = await ctxData(env); const p = payInfo(V.user, D); const g = D.G[D.gidOf(V.user)];
  return send(env, V.chat, `🔒 <b>Obuna muddati tugagan</b>\n\n${payLine(p)}\n\nBo'limlar to'lov tasdiqlangach avtomatik ochiladi.\n\n` + await payCardText(env, g) + "\n📸 To'lov qilib, chek rasmini yuboring 👇",
    ik([[B("📸 Chekni yuborish", "rc:" + V.uid)], [B("💳 To'lov", "m:pay")]]));
}
/* ——— Kitob savollari: LaTeX → Telegram uchun oddiy matn (Unicode) ——— */
const TEX_SYM = {
  pi: "π", cdot: "·", times: "×", div: "÷", infty: "∞", circ: "°", in: "∈", notin: "∉", alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ",
  varphi: "φ", phi: "φ", theta: "θ", lambda: "λ", mu: "μ", omega: "ω", Omega: "Ω", sigma: "σ", rho: "ρ", varepsilon: "ε", epsilon: "ε",
  cup: "∪", cap: "∩", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", lt: "<", gt: ">", pm: "±", mp: "∓", approx: "≈",
  angle: "∠", parallel: "∥", perp: "⊥", varnothing: "∅", emptyset: "∅", dots: "…", ldots: "…", cdots: "⋯", Rightarrow: "⇒", Leftrightarrow: "⇔",
  rightarrow: "→", to: "→", triangle: "△", sim: "∼", equiv: "≡", subset: "⊂", forall: "∀", exists: "∃", int: "∫", sum: "Σ", prime: "′",
  log: "log", lg: "lg", ln: "ln", sin: "sin", cos: "cos", tg: "tg", ctg: "ctg", tan: "tg", cot: "ctg", arcsin: "arcsin", arccos: "arccos",
  arctg: "arctg", arcctg: "arcctg", max: "max", min: "min", mathbb: "", displaystyle: "", left: "", right: "", limits: "", quad: " ", qquad: " ",
  x: "", N: "ℕ", Z: "ℤ", R: "ℝ", Q: "ℚ"
};
const TEX_SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", x: "ˣ", i: "ⁱ", k: "ᵏ", m: "ᵐ", a: "ᵃ", b: "ᵇ", c: "ᶜ", t: "ᵗ", y: "ʸ", "°": "°" };
const TEX_SUB = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎", n: "ₙ", x: "ₓ", i: "ᵢ", k: "ₖ", m: "ₘ", a: "ₐ", o: "ₒ", e: "ₑ", t: "ₜ" };
// {…} guruhini o'qish
function texGroup(s, i){
  while(s[i] === " ") i++;
  if(s[i] !== "{"){
    if(s[i] === "\\"){ const m = /^\\[a-zA-Z]+/.exec(s.slice(i)); if(m) return [m[0], i + m[0].length]; return [s.slice(i, i + 2), i + 2]; }
    return [s[i] || "", i + 1];
  }
  let d = 0, j = i;
  for(; j < s.length; j++){ if(s[j] === "{") d++; else if(s[j] === "}"){ d--; if(!d) break; } }
  return [s.slice(i + 1, j), j + 1];
}
const simpleTok = t => /^[\p{L}\p{N}.,′°πα-ω√²³]+$/u.test(t) || /^-?\d+([.,]\d+)?$/.test(t);
const wrap = t => (simpleTok(t) ? t : "(" + t + ")");
function texMath(s){
  let out = "", i = 0;
  while(i < s.length){
    const c = s[i];
    if(c === "\\"){
      const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i)); const name = m[1]; i += m[0].length;
      if(name === "frac" || name === "dfrac" || name === "tfrac"){
        const [a, i1] = texGroup(s, i); const [b, i2] = texGroup(s, i1); i = i2;
        out += wrap(texMath(a)) + "/" + wrap(texMath(b));
      } else if(name === "sqrt"){
        let n = "";
        if(s[i] === "["){ const e = s.indexOf("]", i); n = s.slice(i + 1, e); i = e + 1; }
        const [a, i1] = texGroup(s, i); i = i1; const v = texMath(a);
        out += (n ? [...texMath(n)].map(ch => TEX_SUP[ch] || ch).join("") : "") + "√" + wrap(v);
      } else if(name === "vec" || name === "overrightarrow"){
        const [a, i1] = texGroup(s, i); i = i1; out += texMath(a) + "⃗";
      } else if(name === "overline" || name === "bar"){
        const [a, i1] = texGroup(s, i); i = i1; out += [...texMath(a)].map(ch => ch + "̅").join("");
      } else if(name === "text" || name === "mathrm" || name === "textbf" || name === "mathbf" || name === "operatorname"){
        const [a, i1] = texGroup(s, i); i = i1; out += texMath(a);
      } else if(name === "mathbb"){
        const [a, i1] = texGroup(s, i); i = i1; out += ({ N: "ℕ", Z: "ℤ", R: "ℝ", Q: "ℚ", C: "ℂ" })[a] || a;
      } else if(name === "underbrace" || name === "overbrace"){
        const [a, i1] = texGroup(s, i); i = i1; out += texMath(a);
        if(s[i] === "_" || s[i] === "^"){ const [, i2] = texGroup(s, i + 1); i = i2; }
      } else if(name === "begin" || name === "end"){
        const [env, i1] = texGroup(s, i); i = i1;
        if(name === "begin" && /cases/.test(env)) out += "{ ";
        if(name === "end" && /cases/.test(env)) out += " }";
        if(name === "begin" && /array/.test(env) && s[i] === "{"){ const [, i2] = texGroup(s, i); i = i2; }
      } else if(name === "\\"){ out += "; "; }
      else if(name === "{" || name === "}" || name === "%" || name === "$" || name === "&" || name === "_" || name === "#") out += name;
      else if(name === "," || name === ";" || name === ":" || name === "!" || name === " ") out += name === "!" ? "" : " ";
      else if(name in TEX_SYM) out += TEX_SYM[name] + (/^[a-z]{2,}$/.test(TEX_SYM[name]) && /[A-Za-z0-9(]/.test(s[i] || "") ? "" : "");
      else out += name;
      continue;
    }
    if(c === "^" || c === "_"){
      const [a, i1] = texGroup(s, i + 1); i = i1;
      const v = texMath(a); const map = c === "^" ? TEX_SUP : TEX_SUB;
      if(v && [...v].every(ch => map[ch])) out += [...v].map(ch => map[ch]).join("");
      else out += (c === "^" ? "^" : "_") + wrap(v);
      continue;
    }
    if(c === "{" || c === "}"){ i++; continue; }
    if(c === "&"){ i++; continue; }
    if(c === "~"){ out += " "; i++; continue; }
    out += c; i++;
  }
  return out;
}
function texPlain(str){
  let s = String(str == null ? "" : str);
  s = s.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  // $$...$$ va $...$ ichini o'giramiz
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => texMath(m)).replace(/\$([^$]+)\$/g, (_, m) => texMath(m));
  if(/\\[a-zA-Z]/.test(s)) s = texMath(s);
  return s.replace(/-(?=\d)/g, "−").replace(/\s+/g, " ").replace(/\s+([,.;:)])/g, "$1").replace(/\(\s+/g, "(").trim();
}
// Telegram'da ko'rsatib bo'lmaydigan (chizmali) yoki juda uzun savollarni chiqarib tashlaymiz
function bankItemOk(q){
  const raw = q.q + " " + (q.o || []).join(" ");
  if(/<svg|<img|data:image|\\begin\{(tikz|picture)/i.test(raw) || q.img || q.svg || q.fig) return false;
  if(!Array.isArray(q.o) || q.o.length !== 4 || !(q.a >= 0 && q.a < 4)) return false;
  const opts = q.o.map(texPlain);
  if(new Set(opts).size !== 4 || opts.some(o => !o || o.length > 120)) return false;
  return texPlain(q.q).length <= 600;
}
function bankItem(q, tp){
  return { q: texPlain(q.q), o: q.o.map(texPlain), a: +q.a, e: texPlain(q.s || "").slice(0, 500), tp: tp || "" };
}

// Zaxira bank (kitoblardan, har bo'limdan 12 ta) — sayt fayllari (mavzular/*.json) o'qilmasa ishlatiladi
const BANK = {"idc1": [{"q": "Qaysi qatorda barcha so'zlar to'g'ri yozilgan?", "o": ["mehmon, ma'no, ta'lim", "mexmon, mano, ta'lim", "mehmon, mano, talim", "mexmon, ma'no, talim"], "a": 0, "e": "Mehmon h bilan; ma'no va ta'lim tutuq belgisi bilan yoziladi.", "tp": "Imlo"}, {"q": "\"Ko'z\" so'zi qaysi gapda ko'chma ma'noda qo'llangan?", "o": ["Buloqning ko'zini ochdilar.", "Bolaning ko'zi og'ridi.", "U ko'zini yumdi.", "Ko'zlari qop-qora edi."], "a": 0, "e": "Buloqning ko'zi — o'xshatish asosida hosil bo'lgan ko'chma ma'no.", "tp": "Leksika"}, {"q": "Qaysi juftlik antonimlar?", "o": ["issiq — sovuq", "chiroyli — go'zal", "katta — ulkan", "tez — chaqqon"], "a": 0, "e": "Antonimlar qarama-qarshi ma'noli so'zlar.", "tp": "Leksika"}, {"q": "Qaysi so'z qo'shma so'z?", "o": ["toshbaqa", "toshli", "toshloq", "toshchi"], "a": 0, "e": "Toshbaqa ikki asosdan tuzilgan qo'shma so'z.", "tp": "So'z tuzilishi"}, {"q": "\"Kitobni o'qidim\" birikmasida \"kitobni\" qaysi kelishikda?", "o": ["tushum", "qaratqich", "jo'nalish", "chiqish"], "a": 0, "e": "-ni qo'shimchasi tushum kelishigi.", "tp": "Kelishiklar"}, {"q": "Qaysi gapda undalma bor?", "o": ["Do'stim, ertaga kelasanmi?", "Do'stim ertaga keladi.", "Ertaga do'stimga boraman.", "Do'stimning kitobi bor."], "a": 0, "e": "Undalma — nutq qaratilgan shaxs, vergul bilan ajratiladi.", "tp": "Sintaksis"}, {"q": "\"Bordi\" so'zi qaysi so'z turkumiga kiradi?", "o": ["fe'l", "ot", "sifat", "ravish"], "a": 0, "e": "Harakatni bildiradi — fe'l.", "tp": "So'z turkumlari"}, {"q": "Qaysi qatorda juft so'z berilgan?", "o": ["ota-ona", "sap-sariq", "bitta-bitta", "aytdi-yu"], "a": 0, "e": "Juft so'z ikki teng huquqli so'zdan tuziladi.", "tp": "So'z tuzilishi"}, {"q": "Sifatning orttirma darajasi qaysi qatorda?", "o": ["qip-qizil", "qizilroq", "eng qizil", "qizg'ish"], "a": 0, "e": "Qip-qizil — orttirma daraja (takroriy shakl).", "tp": "Sifat"}, {"q": "Qaysi gap so'roq gap?", "o": ["Kitobni o'qidingmi?", "Kitobni o'qi!", "Kitob qiziq ekan.", "Qanday ajoyib kitob!"], "a": 0, "e": "-mi yuklamasi so'roq ma'nosini beradi.", "tp": "Gap turlari"}, {"q": "Qaysi so'zda o'zlashgan qatlamga xos belgi bor?", "o": ["kitob", "bosh", "yer", "suv"], "a": 0, "e": "Kitob — arabcha o'zlashma so'z.", "tp": "Leksika"}, {"q": "Bog'lovchisiz qo'shma gap qismlari orasiga qaysi belgi qo'yilishi mumkin?", "o": ["ikki nuqta", "so'roq belgisi", "qo'shtirnoq", "qavs"], "a": 0, "e": "Izoh munosabatida ikki nuqta qo'yiladi.", "tp": "Punktuatsiya"}, {"q": "\"O'tkan kunlar\" romani muallifi kim?", "o": ["Abdulla Qodiriy", "Cho'lpon", "Oybek", "G'afur G'ulom"], "a": 0, "e": "O'tkan kunlar — Abdulla Qodiriyning birinchi o'zbek romani.", "tp": "Adabiyot"}, {"q": "\"Kecha va kunduz\" romani muallifi kim?", "o": ["Abdulhamid Cho'lpon", "Abdulla Qahhor", "O'tkir Hoshimov", "Oybek"], "a": 0, "e": "Kecha va kunduz — Cho'lpon romani.", "tp": "Adabiyot"}, {"q": "G'azalning birinchi bayti nima deb ataladi?", "o": ["matla", "maqta", "radif", "qofiya"], "a": 0, "e": "Matla — g'azalning ochilish bayti, misralari o'zaro qofiyalanadi.", "tp": "Adabiyot nazariyasi"}, {"q": "To'rt misradan iborat, a-a-b-a tarzida qofiyalanuvchi mumtoz janr?", "o": ["ruboiy", "g'azal", "fard", "muxammas"], "a": 0, "e": "Ruboiy aruzning hazaj bahrida, a-a-b-a qofiyalanadi.", "tp": "Adabiyot nazariyasi"}, {"q": "Jonsiz narsaga inson xususiyatini berish qanday san'at?", "o": ["jonlantirish", "o'xshatish", "mubolag'a", "kinoya"], "a": 0, "e": "Jonlantirish (tashxis).", "tp": "Adabiyot nazariyasi"}, {"q": "Qaysi uslub rasmiy hujjatlar uchun xos?", "o": ["rasmiy-idoraviy", "badiiy", "so'zlashuv", "publitsistik"], "a": 0, "e": "Ariza, buyruq, ma'lumotnoma — rasmiy-idoraviy uslub.", "tp": "Uslubiyat"}, {"q": "\"Xameleon\" hikoyasi muallifi kim?", "o": ["Anton Chexov", "Jek London", "Frans Kafka", "Aziz Nesin"], "a": 0, "e": "Xameleon — A. P. Chexov hikoyasi.", "tp": "Adabiyot"}, {"q": "Qaysi qatorda ergash gapli qo'shma gap berilgan?", "o": ["Yomg'ir yog'gani uchun o'yin to'xtadi.", "Yomg'ir yog'di, o'yin to'xtadi.", "Yomg'ir yog'di va o'yin to'xtadi.", "Yomg'ir yog'di."], "a": 0, "e": "-gani uchun — sabab ergash gap.", "tp": "Qo'shma gap"}]};
// Kitob savollari: saytning o'z fayllaridan (mavzular/<id>.json → mcq, 30 ta) — har doim to'g'ri javobli, tekshirilgan
async function bookQuestions(env, topicIds, n, seed){
  const pool = [];
  for(const id of [...new Set(topicIds)].slice(0, 4)){
    try{
      const req = new Request("https://assets.local/mavzular/" + id + ".json");
      const r = env.__assets ? await env.__assets(id) : env.ASSETS ? await env.ASSETS.fetch(req) : null;
      if(!r || !r.ok) continue;
      const d = await r.json();
      (d.mcq || []).filter(bankItemOk).forEach(q => pool.push(bankItem(q, (TOPICS[id] || [])[2] || d.title)));
    }catch(e){}
  }
  const pick = [], used = new Set(); let h = seed;
  while(pick.length < Math.min(n, pool.length)){ h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; const i = h % pool.length; if(!used.has(i)){ used.add(i); pick.push(shuffleItem(pool[i], h)); } }
  return pick;
}
function shuffleItem(it, seed){
  const idx = [0, 1, 2, 3]; let h = seed;
  for(let i = 3; i > 0; i--){ h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return { q: it.q, o: idx.map(i => it.o[i]), a: idx.indexOf(it.a), e: it.e, tp: it.tp || "" };
}
function validItems(arr, n){
  if(!Array.isArray(arr)) return [];
  return arr.filter(x => x && typeof x.q === "string" && Array.isArray(x.o) && x.o.length === 4 && x.o.every(o => typeof o === "string" && o.trim()) && Number.isInteger(+x.a) && +x.a >= 0 && +x.a < 4 && new Set(x.o.map(o => o.trim())).size === 4)
    .slice(0, n).map(x => ({ q: x.q.slice(0, 600), o: x.o.map(o => o.slice(0, 120)), a: +x.a, e: String(x.e || "").slice(0, 500), tp: String(x.tp || "").slice(0, 60) }));
}
async function genDaily(env, uid, n, cfg = {}){
  const D = await ctxData(env, { results: true });
  const u = D.U[uid]; const at = attemptsOf(D.R[uid]);
  const g = D.G[D.gidOf(u)]; const pass = +(g && g.pass) || BOT.PASS_DEFAULT;
  const allow = allowedCourses(u, g, await cfgDoc(env, "open"));
  const course = studentCourse(u, g, at, allow);
  if(!course) return { items: [], src: "none", topics: [], course: "" };   // hali kitob ochilmagan
  const mine = at.filter(a => topicOf(a.test).course === course);
  const weak = weakTopics(mine, pass, 3);
  const recent = mine.slice(-8).map(a => topicOf(a.test));
  const opened = u && u.open && !g ? Object.keys(TOPICS).filter(id => TOPICS[id][0] === course).slice(0, 5).map(id => topicOf(id)) : openedTopics(g, course);
  const kids = isKids(course);
  const tlist = weak.length ? weak.map(w => w.t) : recent.length ? recent.slice().reverse() : opened;
  const tIds = [...new Set(tlist.map(t => t.id).filter(Boolean))].slice(0, 3);
  const topics = tIds.length ? tIds.map(id => TOPICS[id][2] + " (" + lessonLabel(topicOf(id)) + ")") : DEFAULT_TOPICS[course] || DEFAULT_TOPICS.idc1;
  const seed = hash(uid + dayKey());
  if(!cfg.dailyBookOnly){
    try{
      const txt = await gemini(env, {
        system: "Sen ko'p yillik tajribaga ega filolog-testologsan: ona tili va adabiyotdan test savollarini tuzasan. Faqat JSON qaytar.",
        json: true, max: 2500, temp: 0.4,
        parts: [{ text:
          `${n} ta har xil test savolini tuz. Daraja: ${COURSE_LEVEL[course] || COURSE_LEVEL.idc1}. Mavzular: ${topics.join("; ")}${weak.length ? " (o'quvchi shu mavzularda xato qilgan)" : ""}.\n` +
          `Qoidalar: savol o'zbek tilida (lotin yozuvi), ${kids ? "juda sodda va qisqa gaplar bilan" : "Milliy sertifikat test uslubida, qisqa"}; aniq 4 ta variant, faqat bittasi to'g'ri; amaldagi imlo, grammatika va punktuatsiya qoidalariga to'liq mos; bahsli yoki ikki ma'noli savol tuzma; adabiyotda faqat aniq faktlar (asar, muallif, qahramon). Rasm yoki uzun matn kerak bo'ladigan savol tuzma.\n` +
          `Har bir savolni o'zing qayta tekshir: belgilangan javob to'g'ri, qolgan variantlar noto'g'ri bo'lsin.\n` +
          `"e": o'zbek tilida qisqa izoh, ko'pi bilan 2 gap — qaysi qoida yoki dalil asosida. "tp": mavzu nomi, 2–4 so'z.\n` +
          `JSON: {"items":[{"q":"...","o":["...","...","...","..."],"a":0,"e":"...","tp":"..."}]}` }]
      });
      const j = JSON.parse(txt.replace(/^```json|```$/g, ""));
      const items = validItems(j.items || j, n);
      if(items.length >= Math.min(3, n)) return { items: items.map((x, i) => shuffleItem(x, seed + i)), src: "ai", topics, course };
    }catch(e){ console.log("daily gen fail", JSON.stringify(e)); }
  }
  // Zaxira: kitobdagi savollar — avval zaif/ochilgan mavzulardan, bo'lmasa bo'limning boshqa mavzularidan
  let ids = tIds.length ? tIds : opened.map(t => t.id);
  if(!ids.length){ const all = Object.keys(TOPICS).filter(id => TOPICS[id][0] === course); ids = [0, 1, 2].map(i => all[(seed + i * 7) % all.length]); }
  let pick = await bookQuestions(env, ids, n, seed);
  if(pick.length < Math.min(3, n)){
    const bank = BANK[course] || BANK.idc1; const used = new Set(); let h = seed; pick = [];
    while(pick.length < Math.min(n, bank.length)){ h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; const i = h % bank.length; if(!used.has(i)){ used.add(i); pick.push(shuffleItem(bank[i], h)); } }
  }
  return { items: pick, src: "bank", topics, course };
}
const LET = ["A", "B", "C", "D"];
function qText(d, i, extra = ""){
  const it = d.items[i];
  return `⚡ <b>Savol ${i + 1}/${d.items.length}</b>${it.tp ? " · <i>" + esc(it.tp) + "</i>" : ""}\n\n${esc(it.q)}\n\n` + it.o.map((o, k) => `<b>${LET[k]})</b> ${esc(o)}`).join("\n") + extra;
}
async function dailyStart(env, V){
  const cfg = await botCfg(env);
  if(!cfg.dailyOn) return send(env, V.chat, "⚡ Kunlik savollar hozircha o'chirilgan.");
  let d = await DB.get(env, "tgdaily/" + V.uid);
  const today = dayKey();
  let stale = false;
  if(d && d.date === today && Array.isArray(d.ans) && d.ans.every(x => x < 0)){       // hali javob berilmagan — kurs o'zgargan bo'lsa qayta tuzamiz
    const D = await ctxData(env, { results: true }); const u = D.U[V.uid];
    stale = (d.course || "") !== studentCourse(u, D.G[D.gidOf(u)], attemptsOf(D.R[V.uid]), allowedCourses(u, D.G[D.gidOf(u)], await cfgDoc(env, "open")));
  }
  if(stale || !d || d.date !== today || !Array.isArray(d.items) || !d.items.length){
    await tg(env, "sendChatAction", { chat_id: V.chat, action: "typing" });
    await send(env, V.chat, "⏳ Xatolaringiz asosida bugungi savollar tayyorlanmoqda...");
    const g = await genDaily(env, V.uid, Math.max(3, Math.min(10, +cfg.dailyCount || 5)), cfg);
    if(!g.items.length) return send(env, V.chat, "📚 Sizga hali kitob ochilmagan. Ustozingiz mavzularni ochgach, kunlik savollar shu yerda paydo bo'ladi.");
    d = { date: today, items: g.items, ans: g.items.map(() => -1), src: g.src, course: g.course, at: Date.now() };
    await DB.set(env, "tgdaily/" + V.uid, d, false);
  }
  const i = d.ans.findIndex(x => x < 0);
  if(i < 0) return dailySummary(env, V, d, false);
  return send(env, V.chat, qText(d, i), ik([LET.map((l, k) => B(l, `dq:${i}:${k}`))]));
}
async function dailyAnswer(env, V, cb, i, k){
  const d = await DB.get(env, "tgdaily/" + V.uid);
  if(!d || d.date !== dayKey() || !d.items[i]) return answerCb(env, cb.id, "Bu savol eskirgan. ⚡ Kunlik savollarni qayta oching.", true);
  if(d.ans[i] >= 0) return answerCb(env, cb.id, "Bu savolga javob berilgan");
  d.ans[i] = k;
  await DB.set(env, "tgdaily/" + V.uid, { ans: d.ans });
  const it = d.items[i], ok = k === it.a;
  await answerCb(env, cb.id, ok ? "✅ To'g'ri!" : "❌ Noto'g'ri");
  const res = `\n\n${ok ? "✅ <b>To'g'ri!</b>" : `❌ Siz: <b>${LET[k]}</b> · To'g'ri javob: <b>${LET[it.a]}) ${esc(it.o[it.a])}</b>`}` + (it.e ? `\n💡 ${esc(it.e)}` : "");
  await edit(env, V.chat, cb.message.message_id, qText(d, i, res));
  const nx = d.ans.findIndex(x => x < 0);
  if(nx >= 0) return send(env, V.chat, qText(d, nx), ik([LET.map((l, kk) => B(l, `dq:${nx}:${kk}`))]));
  return dailySummary(env, V, d, true);
}
async function dailySummary(env, V, d, fresh){
  const okN = d.items.reduce((s, it, i) => s + (d.ans[i] === it.a ? 1 : 0), 0), n = d.items.length;
  let st = (await DB.get(env, "tgstats/" + V.uid)) || {};
  if(fresh){
    const today = dayKey(), yest = dayKey(Date.now() - DAYMS);
    if(st.last !== today){
      const prev = st;
      st = { last: today, streak: prev.last === yest ? (prev.streak || 0) + 1 : 1, total: (prev.total || 0) + n, ok: (prev.ok || 0) + okN, days: (prev.days || 0) + 1 };
      st.best = Math.max(st.streak, prev.best || 0);
      await DB.set(env, "tgstats/" + V.uid, st, false);
      const cfg = await botCfg(env);
      if(cfg.dailyPoints && okN > 0){
        const b = (await DB.get(env, "board/" + V.uid)) || {};
        const ev = Array.isArray(b.ev) ? b.ev : [];
        if(!ev.some(e => e.k === "TG-" + today)){
          ev.push({ k: "TG-" + today, p: okN, t: n, at: Date.now() });
          await DB.set(env, "board/" + V.uid, Object.assign({ ev }, b.name ? {} : { name: userName(V.user) }));
        }
      }
    }
  }
  const fire = st.streak >= 30 ? "🌋" : st.streak >= 7 ? "🔥" : "🕯️";
  const mood = okN === n ? "🏆 Ajoyib! Hammasi to'g'ri!" : okN >= n * 0.6 ? "👍 Yaxshi natija!" : "💪 Xatolar ustida ishlaymiz!";
  return send(env, V.chat, `${mood}\n\n⚡ Bugungi savollar: <b>${okN}/${n}</b> ${bar(pct(okN, n))}\n${fire} Seriya: <b>${st.streak || 0} kun</b> (rekord: ${st.best || st.streak || 0})\n📚 Jami yechilgan: ${st.total || n} ta · aniqlik ${pct(st.ok || okN, st.total || n)}%` +
    (fresh ? "" : "\n\n✅ Bugungi savollarni yechib bo'ldingiz. Ertaga yangilari keladi!"),
    ik([[B("📊 Natijalarim", "m:res"), B("🏆 Reyting", "rt:me:w")], [W(env, "🌐 Platformada davom etish")]]));
}

async function showMyResults(env, V, uid = V.uid, editMsg){
  const D = await ctxData(env, { results: true, board: true });
  const u = D.U[uid]; const g = D.G[D.gidOf(u)]; const pass = +(g && g.pass) || BOT.PASS_DEFAULT;
  const s = studentStats(uid, D), w = studentStats(uid, D, Date.now() - 7 * DAYMS);
  const st = (await DB.get(env, "tgstats/" + uid)) || {};
  const last = s.all.slice(-8).reverse();
  const weak = weakTopics(s.all, pass);
  const own = uid === V.uid;
  let t = `📊 <b>${own ? "Natijalarim" : esc(userName(u))}</b>\n\n` +
    `📝 Testlar: <b>${s.n}</b> ta · o'rtacha <b>${s.avg}%</b> ${bar(s.avg)}\n` +
    `📅 Bu hafta: ${w.n} ta test${w.n ? " · " + w.avg + "%" : ""}\n` +
    `⭐ Ball: <b>${boardPoints(uid, D)}</b> (hafta: +${boardPoints(uid, D, Date.now() - 7 * DAYMS)})\n` +
    (st.streak ? `🔥 Kunlik savol seriyasi: ${st.last === dayKey() || st.last === dayKey(Date.now() - DAYMS) ? st.streak : 0} kun\n` : "") +
    `🕒 Oxirgi faollik: ${s.last ? fmtDate(s.last) : "—"}\n`;
  if(last.length) t += `\n<b>Oxirgi testlar:</b>\n` + last.map(a => { const p = pct(a.score, a.total); return `${p >= pass ? "✅" : p >= pass - 20 ? "⚠️" : "❌"} ${esc(testTitle(a))} — ${a.score}/${a.total} (${p}%)${a.at ? " · " + fmtShort(a.at) : ""}`; }).join("\n") + "\n";
  else t += "\nHali test topshirilmagan. Platformada birinchi testni ishlang! 🚀\n";
  if(weak.length) t += `\n📌 <b>Takrorlash kerak</b> (o'tish ${pass}%):\n` + weak.map(x => `• ${lessonLabel(x.t)} — ${x.p}%`).join("\n");
  const kb = own ? [[B("⚡ Kunlik savollar", "m:daily"), B("🧭 Shaxsiy reja (AI)", "plan")], [W(env, "🌐 Platformani ochish")]] : [];
  return editMsg ? edit(env, V.chat, editMsg, t, ik(kb)) : send(env, V.chat, t, ik(kb));
}
async function aiPlan(env, V){
  const q = await aiQuota(env, V.uid, V.role); if(!q.ok) return send(env, V.chat, "⛔ " + q.msg);
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "typing" });
  const D = await ctxData(env, { results: true });
  const at = attemptsOf(D.R[V.uid]); const weak = weakTopics(at, BOT.PASS_DEFAULT, 5);
  const summary = at.slice(-20).map(a => `${testTitle(a)}: ${pct(a.score, a.total)}%`).join(", ") || "hali test yo'q";
  try{
    const t = await gemini(env, { max: 700, parts: [{ text: `O'quvchi: ${userName(V.user)}. Oxirgi natijalari: ${summary}. Zaif mavzular: ${weak.map(w => lessonLabel(w.t) + " (" + w.t.name + ") " + w.p + "%").join("; ") || "aniq emas"}.\nUnga 7 kunlik qisqa shaxsiy reja yoz (o'zbek tilida, lotin): har kun 1 qator — qaysi darsni takrorlash, nechta mashq, qanday maslahat. Oxirida 1 jumla rag'bat. Jami 900 belgidan oshmasin.` }] });
    return send(env, V.chat, "🧭 <b>Shaxsiy reja</b>\n\n" + mdToHtml(t));
  }catch(e){ return send(env, V.chat, "⚠️ AI hozir javob bera olmadi. Birozdan keyin urinib ko'ring."); }
}

async function aiStart(env, V){
  const cfg = await botCfg(env);
  await setState(env, V.chat, "ai");
  return send(env, V.chat, "🤖 <b>AI ustoz</b>\n\nSavolingizni yozing yoki <b>test rasmini</b> yuboring — qoidasi bilan tushuntirib beraman.\n" +
    (cfg.aiPaidOnly ? "<i>Rasm orqali javob — to'lov qilgan o'quvchilar uchun.</i>\n" : "") + "\nChiqish: " + K.back, backKb);
}
async function aiAsk(env, V, msg){
  if(V.role !== "student" && !V.user) return showMenu(env, V);
  const cfg = await botCfg(env);
  const parts = [];
  const photo = msg.photo && msg.photo[msg.photo.length - 1];
  const doc = msg.document && /^image\//.test(msg.document.mime_type || "") ? msg.document : null;
  if(photo || doc){
    if(cfg.aiPaidOnly && V.role === "student"){
      const D = await ctxData(env);
      if(!payInfo(V.user, D).active) return send(env, V.chat, "🔒 Rasm orqali AI yechim faqat to'lov qilgan o'quvchilar uchun. Matn bilan savol berishingiz mumkin.", ik([[B("💳 To'lov", "m:pay")]]));
    }
    const f = await tg(env, "getFile", { file_id: (photo || doc).file_id });
    if(!f.ok) return send(env, V.chat, "Rasmni yuklab bo'lmadi.");
    if((f.result.file_size || 0) > 5e6) return send(env, V.chat, "Rasm juda katta (5 MB dan kichik bo'lsin).");
    const r = await xfetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${f.result.file_path}`);
    const buf = new Uint8Array(await r.arrayBuffer()); let s = ""; for(let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    parts.push({ inline_data: { mime_type: (doc && doc.mime_type) || "image/jpeg", data: btoa(s) } });
  }
  const text = (msg.text || msg.caption || "").trim();
  if(!parts.length && !text) return send(env, V.chat, "Savolni matn yoki rasm qilib yuboring.");
  parts.push({ text: (text || "Rasmdagi savolni yech.") + "\n\nJavobni o'zbek tilida (lotin) yoz: avval qisqa tahlil, keyin qaysi qoida (yoki asardagi dalil) asosida ekanini tushuntir, oxirida **Javob:** qatori. 1500 belgidan oshmasin." });
  const q = await aiQuota(env, V.uid, V.role); if(!q.ok) return send(env, V.chat, "⛔ " + q.msg);
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "typing" });
  try{
    const ans = await gemini(env, { parts, max: 1400, system: SERVER_RULES + " Sen sabrli ona tili va adabiyot ustozisan. O'quvchiga tushunarli, qisqa va aniq tushuntir." });
    return send(env, V.chat, mdToHtml(ans) + `\n\n<i>🤖 Bugun yana ${q.left} ta savol berishingiz mumkin.</i>`);
  }catch(e){ return send(env, V.chat, e && e.status === 429 ? "⏳ AI hozir band. Birozdan keyin urinib ko'ring." : "⚠️ AI javob bera olmadi. Keyinroq urinib ko'ring."); }
}

/* ——— To'lov ——— */
async function payCardText(env, g){
  const p = (await cfgDoc(env, "pay")) || {};
  const card = String(first(p, ["card", "cardNumber"]) || "").replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim(); const owner = first(p, ["holder", "cardName", "owner"]);
  const price = (g && g.price) || first(p, ["price", "narx", "amount"]);
  const num = Number(String(price || "").replace(/\s/g, ""));
  return (price ? `💰 Oylik to'lov: <b>${esc(num ? num.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ") + " so'm" : price)}</b>\n` : "") +
    (card ? `💳 Karta: <code>${esc(card)}</code>${owner ? "\n👤 " + esc(owner) : ""}\n` : "💳 Karta raqami hali kiritilmagan — ustozingizdan so'rang.\n") +
    (p.note ? `ℹ️ ${esc(p.note)}\n` : "");
}
/* ——— To'lov niyati: sayt (yoki bot menyusi) to'liq tavsif bilan tayyorlaydi → bot chek oladi → xodim bir tugma bilan tasdiqlaydi ———
   tgcodes/{code} = { type:"y", uid, kind:"course"|"pro"|"max"|"en", months, pack, amount, desc }
   kind: course — oylik kurs to'lovi (users.paidUntil), pro/max — tarif (users.plan, planUntil), en — Arena ⚡ paketi (arena/{uid}.en) */
const KIND_NAME = { course: "Oylik kurs to'lovi", pro: "⭐ Pro tarif", max: "💎 Max tarif", en: "⚡ Arena energiyasi" };
const sum = n => n ? Number(n).toLocaleString("ru-RU").replace(/[  \s]/g, " ") + " so'm" : "";
const numOf = v => Number(String(v == null ? "" : v).replace(/[^\d]/g, "")) || 0;
function parsePacks(txt){ return String(txt || "").split("\n").map(l => l.split(":").map(x => x.trim())).filter(x => +x[0] > 0).map(([n, pr]) => ({ n: +n, price: numOf(pr) })); }
// Foydalanuvchi qaysi to'lovlarni qila oladi (narxlar admin kiritgan sozlamalardan)
async function payOptions(env, u, D){
  const [plans, arena] = await Promise.all([cfgDoc(env, "plans"), cfgDoc(env, "arena")]);
  const g = D.G[D.gidOf(u)], pi = payInfo(u, D), out = [];
  const coursePrice = numOf((g && g.price) || (D.pay && D.pay.price));
  if(!pi.free && payOn(D)) out.push({ kind: "course", price: coursePrice, months: [1, 2, 3] });
  if(plans && plans.on){
    if(numOf(plans.pro && plans.pro.price)) out.push({ kind: "pro", price: numOf(plans.pro.price), months: [1, 3, 6] });
    if(numOf(plans.max && plans.max.price)) out.push({ kind: "max", price: numOf(plans.max.price), months: [1, 3, 6] });
  }
  const packs = parsePacks((arena && arena.packs != null) ? arena.packs : "10:5000\n30:12000\n100:30000");
  if(!arena || arena.on !== false) if(packs.length) out.push({ kind: "en", packs });
  return out;
}
// Niyat yaratish: summa va tavsifni server o'zi hisoblaydi (saytdan kelgan summaga ishonilmaydi)
async function makeIntent(env, uid, kind, n){
  const D = await ctxData(env); const u = D.U[uid];
  if(!u || u.role !== "student") throw new Error("To'lov faqat o'quvchi hisobi uchun.");
  const opt = (await payOptions(env, u, D)).find(o => o.kind === kind);
  if(!opt) throw new Error("Bu to'lov turi hozir yopiq.");
  const g = D.G[D.gidOf(u)];
  let months = 0, pack = 0, amount = 0, what = "";
  if(kind === "en"){ const pk = opt.packs.find(p => p.n === +n); if(!pk) throw new Error("Bunday ⚡ paket yo'q."); pack = pk.n; amount = pk.price; what = `${pack} ⚡ Arena energiyasi`; }
  else { months = Math.max(1, Math.min(12, Math.round(+n) || 1)); amount = opt.price * months; what = `${KIND_NAME[kind]} — ${months} oy`; }
  const desc = `${what} · ${userName(u)} (${u.login || ""})${g ? " · " + groupName(g) : u.open ? " · ochiq o'quvchi" : ""}`;
  const code = await makeCode(env, { type: "y", uid, kind, months, pack, amount, desc, what, gid: D.gidOf(u) || "" }, 2);
  return { code, kind, months, pack, amount, desc, what };
}
async function intentText(env, c, u, D){
  const g = D.G[c.gid || D.gidOf(u)];
  const p = (await cfgDoc(env, "pay")) || {};
  const card = String(first(p, ["card", "cardNumber"]) || "").replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim(); const owner = first(p, ["holder", "cardName", "owner"]);
  return `💳 <b>To'lov</b>\n\n🧾 <b>${esc(c.what || KIND_NAME[c.kind] || "To'lov")}</b>\n👤 ${esc(userName(u))} (<code>${esc(u.login || "")}</code>)\n👥 ${esc(g ? groupName(g) : u.open ? "Ochiq o'quvchi" : "Guruhsiz")}\n` +
    (c.amount ? `💰 Summa: <b>${esc(sum(c.amount))}</b>\n` : `💰 Summani ustozingizdan aniqlang\n`) +
    (card ? `\n💳 Karta: <code>${esc(card)}</code>${owner ? "\n👤 " + esc(owner) : ""}\n` : "\n💳 Karta raqami hali kiritilmagan — admin bilan bog'laning.\n") + (p.note ? `ℹ️ ${esc(p.note)}\n` : "") +
    `\n1️⃣ Kartaga aynan shu summani o'tkazing\n2️⃣ «📸 Chekni yuborish» ni bosib, chek rasmini yuboring\n3️⃣ Tasdiqlangach platformada avtomatik ochiladi ✅`;
}
async function showIntent(env, chat, code){
  const c = await DB.get(env, "tgcodes/" + code);
  if(!c || c.type !== "y" || (c.exp && c.exp < Date.now())) return send(env, chat, "⌛ To'lov havolasi eskirgan. Saytda yoki botdagi «💳 To'lov» bo'limida qaytadan tanlang.");
  const D = await ctxData(env); const u = D.U[c.uid]; if(!u) return send(env, chat, "Topilmadi.");
  return send(env, chat, await intentText(env, c, u, D), ik([[B("📸 Chekni yuborish", "ry:" + code)], [B("❌ Bekor qilish", "x")]]));
}
// Bot menyusidagi «💳 To'lov»: holat + tanlov tugmalari
async function showPay(env, V, uid){
  const D = await ctxData(env); const u = D.U[uid]; if(!u) return send(env, V.chat, "Topilmadi.");
  const p = payInfo(u, D); const self = uid === V.uid;
  let t = `💳 <b>To'lov${!self ? " — " + esc(userName(u)) : ""}</b>\n\n`;
  if(!u.open) t += `📘 Kurs: ${payLine(p)}\n`;
  if(u.plan && u.planUntil && u.planUntil >= dayKey()) t += `${u.plan === "max" ? "💎 Max" : "⭐ Pro"} tarif: ${esc(u.planUntil.split("-").reverse().join("."))} gacha\n`;
  else if(u.open) t += `🆓 Tarif: Free\n`;
  const opts = await payOptions(env, u, D), rows = [];
  for(const o of opts){
    if(o.kind === "en") rows.push(o.packs.slice(0, 4).map(pk => B(`⚡ ${pk.n}${pk.price ? " · " + sum(pk.price) : ""}`, `po:${uid}:en:${pk.n}`)));
    else rows.push(o.months.map(m => B(`${o.kind === "course" ? "📘" : o.kind === "pro" ? "⭐" : "💎"} ${o.kind === "course" ? "Kurs" : o.kind === "pro" ? "Pro" : "Max"} ${m} oy`, `po:${uid}:${o.kind}:${m}`)));
  }
  t += rows.length ? "\nNimani to'laysiz? Tanlang 👇\n<i>Summa va tavsif avtomatik tayyorlanadi.</i>" : "\nHozir to'lanadigan narsa yo'q 🎁";
  return send(env, V.chat, t, ik(rows));
}
async function receiptIn(env, V, msg, uid, payCode){
  const photo = msg.photo && msg.photo[msg.photo.length - 1];
  const doc = msg.document;
  if(!photo && !doc) return send(env, V.chat, "📸 Chekni <b>rasm</b> yoki <b>fayl</b> (PDF) qilib yuboring. Bekor qilish: " + K.back);
  await setState(env, V.chat, null);
  const D = await ctxData(env); const u = D.U[uid];
  const it = payCode ? await DB.get(env, "tgcodes/" + payCode) : null;
  const id = rnd(10);
  const rec = { uid, chat: V.chat, by: V.role, ft: photo ? "photo" : "doc", fid: (photo || doc).file_id, status: "new", at: Date.now(), gid: D.gidOf(u) || "", note: (msg.caption || "").slice(0, 200), msgs: [] };
  if(it && it.type === "y" && it.uid === uid){ Object.assign(rec, { kind: it.kind, months: it.months || 0, pack: it.pack || 0, amount: it.amount || 0, desc: it.desc || "", what: it.what || "" }); await DB.del(env, "tgcodes/" + payCode).catch(() => {}); }
  else rec.kind = "course";
  const staff = await staffChatsFor(env, D, u);
  const g = D.G[rec.gid];
  const cap = payCaption(rec, u, g, D) + (V.role === "parent" ? "\n👨‍👩‍👧 Ota-ona yubordi" : "");
  for(const c of staff){
    const r = await tg(env, photo ? "sendPhoto" : "sendDocument", Object.assign({ chat_id: c, caption: cap, parse_mode: "HTML" }, photo ? { photo: rec.fid } : { document: rec.fid }, ik(payButtons(id, rec))));
    if(r.ok) rec.msgs.push({ c, m: r.result.message_id });
  }
  await DB.set(env, "tgpay/" + id, rec, false);
  await staffSiteNotif(env, D, u, `📥 Yangi chek: ${userName(u)} — ${rec.what || KIND_NAME[rec.kind] || "Oylik to'lov"}${rec.amount ? " · " + sum(rec.amount) : ""}`);
  return send(env, V.chat, "✅ Chek adminga yuborildi! Tasdiqlangach shu yerga va saytga xabar keladi." + (rec.what ? `\n🧾 ${esc(rec.what)}` : ""), menuKb(env, V.role));
}
function payCaption(rec, u, g, D){
  const plan = u.plan && u.planUntil && u.planUntil >= dayKey() ? `${u.plan === "max" ? "💎 Max" : "⭐ Pro"} (${u.planUntil} gacha)` : u.open ? "🆓 Free" : "";
  return `💳 <b>Yangi to'lov cheki</b>\n🧾 <b>${esc(rec.what || KIND_NAME[rec.kind] || "Oylik to'lov")}</b>${rec.amount ? "\n💰 " + esc(sum(rec.amount)) : ""}\n👤 ${esc(userName(u))} (${esc(u.login || "")})\n👥 ${esc(g ? groupName(g) : u.open ? "Ochiq o'quvchi" : "Guruhsiz")}` +
    (rec.kind === "course" || !rec.kind ? `\n📅 Hozirgi holat: ${payLine(payInfo(u, D))}` : plan ? `\n📅 Hozirgi tarif: ${plan}` : "") + (rec.note ? "\n📝 " + esc(rec.note) : "");
}
// Tugmalar: niyatli chek — bitta «✅ Tasdiqlash», ✏️ boshqa variant, ❌ sababi bilan rad etish
function payButtons(id, rec){
  if(rec && rec.kind && rec.what){
    const short = rec.kind === "en" ? `${rec.pack} ⚡` : `${rec.kind === "course" ? "kurs" : rec.kind === "pro" ? "Pro" : "Max"} +${rec.months} oy`;
    return [[B("✅ Tasdiqlash: " + short, `pa:${id}:i`)], [B("✏️ Boshqa variant", `pe:${id}`), B("❌ Rad etish", `pr:${id}`)]];
  }
  return [[B("✅ +1 oy", `pa:${id}:1`), B("✅ +2 oy", `pa:${id}:2`), B("✅ +3 oy", `pa:${id}:3`)], [B("❌ Rad etish", `pr:${id}`)]];
}
function payAltButtons(id, rec){
  if(rec.kind === "en") return [[10, 30, 50, 100].map(n => B(`⚡ ${n}`, `pa:${id}:e${n}`)), [B("⬅️ Orqaga", `pb:${id}`)]];
  return [[1, 2, 3].map(m => B(`+${m} oy`, `pa:${id}:${m}`)), [6, 12].map(m => B(`+${m} oy`, `pa:${id}:${m}`)), [B("⬅️ Orqaga", `pb:${id}`)]];
}
const REJECT = { 1: "Summa to'liq emas", 2: "Chek o'qilmaydi yoki noto'g'ri", 3: "Pul kelib tushmagan", 0: "" };
const payRejectButtons = id => [[B("💰 " + REJECT[1], `pn:${id}:1`)], [B("🧾 " + REJECT[2], `pn:${id}:2`)], [B("⛔ " + REJECT[3], `pn:${id}:3`)], [B("❌ Sababsiz rad etish", `pn:${id}:0`), B("⬅️ Orqaga", `pb:${id}`)]];
async function payMarkup(env, V, cb, id, kind){
  const rec = await DB.get(env, "tgpay/" + id);
  if(!rec || rec.status !== "new") return answerCb(env, cb.id, "Bu chek allaqachon ko'rib chiqilgan", true);
  await answerCb(env, cb.id);
  const kb = kind === "alt" ? payAltButtons(id, rec) : kind === "rej" ? payRejectButtons(id) : payButtons(id, rec);
  return tg(env, "editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: kb } });
}
// Tarifni uzaytirish: o'sha tarif hali amal qilsa — oxiridan, aks holda bugundan
async function extendPlan(env, uid, plan, months){
  const u = await DB.get(env, "users/" + uid); if(!u) throw new Error("Foydalanuvchi topilmadi");
  const today = dayKey(); const base = u.plan === plan && isDay(u.planUntil) && u.planUntil >= today ? u.planUntil : today;
  const nd = addMonthsDay(base, months);
  await DB.set(env, "users/" + uid, { plan, planUntil: nd });
  return nd;
}
async function addEnergy(env, uid, n){
  const a = await DB.get(env, "arena/" + uid);
  const en = ((a && +a.en) || 0) + n;
  await DB.set(env, "arena/" + uid, a ? { en } : { en, xp: 0, sxp: 0, games: 0, wins: 0, enDay: 0, sDay: 0, open: false, season: "" });
  return en;
}
// Saytdagi 🔔 ga xabar (notif/{uid}/items)
async function siteNotif(env, uid, text){ try{ await DB.set(env, `notif/${uid}/items/${Date.now().toString(36)}${rnd(4).toLowerCase()}`, { from: "bot", name: "To'lov", type: "plan", text: text.slice(0, 300), room: "", at: new Date().toISOString() }, false); }catch(e){} }
// To'lovni qo'llash (bot tugmasi ham, sayt ham shu funksiyani chaqiradi).
// opt: "i" — niyatdagidek, "3" — +3 oy, "e30" — 30 ⚡, null — rad (reason). Natija: { ok, err, res }
async function payApply(env, V, id, opt, reason){
  const rec = await DB.get(env, "tgpay/" + id);
  if(!rec) return { err: "So'rov topilmadi" };
  if(rec.status !== "new") return { err: "Bu chek allaqachon ko'rib chiqilgan: " + (rec.status === "ok" ? "✅ tasdiqlangan" : "❌ rad etilgan") + (rec.byName ? " (" + rec.byName + ")" : "") };
  const D = await ctxData(env); const u = D.U[rec.uid];
  if(!canSeeUser(V, u, D)) return { err: "Bu o'quvchi uchun ruxsatingiz yo'q" };
  if(rec.kind && rec.kind !== "course" && V.role === "teacher") return { err: "Tarif va ⚡ to'lovlarini admin tasdiqlaydi" };
  const byName = userName(V.user);
  const kind = rec.kind || "course";
  let months = 0, pack = 0, until = 0, res = "";
  if(opt != null){
    if(opt === "i"){ months = rec.months || 0; pack = rec.pack || 0; }
    else if(/^e\d+$/.test(opt)) pack = +opt.slice(1);
    else months = Math.max(1, Math.min(12, +opt || 1));
    if(kind === "en"){ if(!pack) pack = rec.pack || 10; const en = await addEnergy(env, rec.uid, pack); res = `+${pack} ⚡ (jami ${en} ⚡)`; }
    else if(kind === "pro" || kind === "max"){ if(!months) months = 1; const nd = await extendPlan(env, rec.uid, kind, months); until = Date.parse(nd + "T12:00:00Z"); res = `${kind === "max" ? "💎 Max" : "⭐ Pro"} +${months} oy → ${fmtDate(until)} gacha`; }
    else { if(!months) months = 1; until = await extendPaid(env, rec.uid, months, D); res = `Kurs +${months} oy → ${fmtDate(until)} gacha`; }
  }
  const ok = opt != null;
  await DB.set(env, "tgpay/" + id, { status: ok ? "ok" : "no", months, pack, until, res, reason: ok ? "" : (reason || ""), byUid: V.uid, byName, done: Date.now() });
  const line = ok ? `\n\n✅ Tasdiqlandi: ${res}\n👤 ${byName}` : `\n\n❌ Rad etildi${reason ? ": " + reason : ""} · ${byName}`;
  const cap = (payCaption(rec, u, D.G[rec.gid], D).replace(/<[^>]+>/g, "")).slice(0, 800);
  for(const m of rec.msgs || []) await tg(env, "editMessageCaption", { chat_id: m.c, message_id: m.m, caption: cap + line, reply_markup: { inline_keyboard: [] } });
  const to = new Set([rec.chat, ...(await chatsOfUid(env, rec.uid)), ...(await parentChats(env, rec.uid))].filter(Boolean));
  const msgOk = kind === "en" ? `✅ <b>To'lov tasdiqlandi!</b>\n${esc(userName(u))} — Arena'ga <b>${pack} ⚡</b> qo'shildi. Omad! ⚔️`
    : kind === "pro" || kind === "max" ? `✅ <b>To'lov tasdiqlandi!</b>\n${esc(userName(u))} — <b>${kind === "max" ? "💎 Max" : "⭐ Pro"}</b> tarif <b>${fmtDate(until)}</b> gacha faol. Rahmat! 🎉`
    : `✅ <b>To'lov tasdiqlandi!</b>\n${esc(userName(u))} — obuna <b>${fmtDate(until)}</b> gacha uzaytirildi. Barcha bo'limlar ochiq. Rahmat! 🎉`;
  const msgNo = `❌ <b>To'lov cheki rad etildi.</b>\n${esc(userName(u))}${rec.what ? " — " + esc(rec.what) : ""}${reason ? "\nSabab: <b>" + esc(reason) + "</b>" : ""}\nSavol bo'lsa admin bilan bog'laning.`;
  for(const c of to) await send(env, c, ok ? msgOk : msgNo);
  await siteNotif(env, rec.uid, ok ? "✅ To'lov tasdiqlandi: " + res : "❌ To'lov cheki rad etildi" + (reason ? ": " + reason : ""));
  return { ok: true, res: ok ? res : "rad etildi", status: ok ? "ok" : "no" };
}
async function payDecide(env, V, cb, id, opt, reason){
  const r = await payApply(env, V, id, opt, reason);
  if(r.err) return answerCb(env, cb.id, r.err, true);
  return answerCb(env, cb.id, r.status === "ok" ? "✅ Tasdiqlandi" : "❌ Rad etildi");
}
// Saytdagi xodimlarga 🔔 xabar: yangi chek keldi
async function staffSiteNotif(env, D, student, text){
  const g = D.G[D.gidOf(student)];
  const ids = D.users.filter(u => u.role === "admin" || (u.role === "subadmin" && !(g && g.centerId)) || (u.role === "teacher" && g && g.teacherId === u.id)).map(u => u.id);
  for(const id of ids) try{ await DB.set(env, `notif/${id}/items/${Date.now().toString(36)}${rnd(4).toLowerCase()}`, { from: "bot", name: "To'lov", type: "pay", text: text.slice(0, 300), room: "", at: new Date().toISOString() }, false); }catch(e){}
}

/* ——— Profil va bildirishnomalar ——— */
async function showProfile(env, V, editMsg){
  const D = await ctxData(env); const u = V.user; const C = await getChat(env, V.chat);
  const g = u && D.G[D.gidOf(u)]; const teacher = g && D.U[g.teacherId];
  const parents = u && u.role === "student" ? (await parentChats(env, u.id)).length : 0;
  let t = `👤 <b>${esc(userName(u))}</b>\n${ROLE_NAME[V.role]}\n🔑 Login: <code>${esc(u.login || "—")}</code>\n`;
  if(u.role === "student") t += `👥 Guruh: ${esc(groupName(g))}${teacher ? "\n👨‍🏫 Ustoz: " + esc(userName(teacher)) : ""}\n💳 ${payLine(payInfo(u, D))}\n👨‍👩‍👧 Ulangan ota-onalar: ${parents}\n`;
  if(u.role === "teacher") t += `👥 Guruhlar: ${visibleGroups(V, D).map(groupName).map(esc).join(", ") || "—"}\n`;
  const n = C.notif || {};
  const nk = u.role === "student" ? [["daily", "⚡ Kunlik savol eslatmasi"], ["res", "📊 Test natijalari"], ["pay", "💳 To'lov eslatmalari"]] : [["pay", "💳 Yangi cheklar"], ["rep", "📈 Hisobot va statistika"]];
  t += "\n🔔 <b>Bildirishnomalar:</b> " + nk.map(([k, l]) => `${n[k] === false ? "🔕" : "🔔"} ${l.split(" ").slice(1).join(" ")}`).join(" · ");
  const kb = [nk.map(([k, l]) => B((n[k] === false ? "🔕 " : "🔔 ") + l.split(" ").slice(1, 3).join(" "), "nt:" + k))];
  if(u.role === "student") kb.push([B("👨‍👩‍👧 Ota-onani ulash", "pl:" + u.id)]);
  kb.push([W(env, "🔑 Parolni saytda o'zgartirish"), B("🚪 Botdan chiqish", "pf:out")]);
  return editMsg ? edit(env, V.chat, editMsg, t, ik(kb)) : send(env, V.chat, t, ik(kb));
}
async function parentLink(env, V, uid){
  const D = await ctxData(env); const u = D.U[uid];
  if(!(uid === V.uid || canSeeUser(V, u, D))) return send(env, V.chat, "Ruxsat yo'q.");
  const code = await makeCode(env, { type: "p", uid }, 7);
  const link = `https://t.me/${await botUsername(env)}?start=p_${code}`;
  const share = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(`${userName(u)} ning ${BRAND_SHORT} natijalarini kuzatish uchun bosing`);
  return send(env, V.chat, `👨‍👩‍👧 <b>Ota-onani ulash</b> — ${esc(userName(u))}\n\nQuyidagi havolani ota-onaga yuboring. Ular bosib “Start”ni bossa, haftalik hisobot, natijalar va to'lov eslatmalari ularga ham keladi.\n\n🔗 ${link}\n\n<i>Havola 7 kun amal qiladi, ikkala ota-ona ham ulanishi mumkin.</i>`, ik([[U("📤 Ulashish", share)]]));
}

/* ═══════════════════ OTA-ONA ═══════════════════ */
async function parentKids(env, V, act){
  const kids = (V.C.kids || []);
  if(!kids.length) return send(env, V.chat, "Farzand ulanmagan. Farzandingiz profilidagi “Ota-onani ulash” havolasini oching.");
  if(kids.length > 1 && !act.includes(":")){
    const D = await ctxData(env);
    return send(env, V.chat, "Qaysi farzand?", ik(kids.map(k => [B(userName(D.U[k]), `${act}:${k}`)])));
  }
  const uid = act.includes(":") ? act.split(":")[1] : kids[0]; const a = act.split(":")[0];
  if(!kids.includes(uid)) return;
  if(a === "pk") return parentKidCard(env, V, uid);
  if(a === "pp") return showPay(env, V, uid);
  if(a === "pm"){
    const D = await ctxData(env); const g = D.G[D.gidOf(D.U[uid])]; const tch = g && g.teacherId;
    const tc = tch ? await chatsOfUid(env, tch) : [];
    if(!tc.length) return send(env, V.chat, "Ustoz hali botga ulanmagan. Iltimos, ustoz bilan to'g'ridan-to'g'ri bog'laning.");
    await setState(env, V.chat, "dm", { toChat: tc[0], label: `👨‍👩‍👧 Ota-ona (farzandi: ${userName(D.U[uid])})` });
    return send(env, V.chat, "✉️ Ustozga xabaringizni yozing (matn, rasm yoki ovozli xabar):", backKb);
  }
}
async function parentKidCard(env, V, uid){
  const D = await ctxData(env, { results: true, board: true }); const u = D.U[uid];
  const s = studentStats(uid, D), w = studentStats(uid, D, Date.now() - 7 * DAYMS);
  const g = D.G[D.gidOf(u)]; const pass = +(g && g.pass) || BOT.PASS_DEFAULT;
  const rk = ranking(D.members(D.gidOf(u)).map(x => x.id), D, "w"); const place = rk.findIndex(x => x.id === uid);
  const st = (await DB.get(env, "tgstats/" + uid)) || {};
  const weak = weakTopics(s.all, pass);
  const t = `👨‍👩‍👧 <b>${esc(userName(u))}</b> · ${esc(groupName(g))}\n\n` +
    `📅 <b>Bu hafta:</b> ${w.n} ta test${w.n ? " · o'rtacha " + w.avg + "%" : ""}\n` +
    `🏆 Guruh reytingi (hafta): ${place >= 0 ? place + 1 + "-o'rin / " + rk.length : "—"}\n` +
    `📝 Jami: ${s.n} ta test · ${s.avg}%\n🕒 Oxirgi faollik: ${s.last ? fmtDate(s.last) : "—"}\n` +
    (st.streak ? `🔥 Kunlik savol seriyasi: ${st.streak} kun\n` : "") +
    `💳 ${payLine(payInfo(u, D))}\n` +
    (weak.length ? `\n📌 Takrorlash kerak: ${weak.map(x => lessonLabel(x.t) + " (" + x.p + "%)").join(", ")}` : "\n👍 Hozircha jiddiy qiyinchilik yo'q");
  return send(env, V.chat, t, ik([[B("💳 To'lov", "pp:" + uid), B("✉️ Ustozga yozish", "pm:" + uid)]]));
}

/* ═══════════════════ XABAR ALMASHISH ═══════════════════ */
async function dmSend(env, V, msg, d){
  await setState(env, V.chat, null);
  let to = d.toChat, label = d.label;
  if(d.to){
    const D = await ctxData(env); const u = D.U[d.to];
    if(!canSeeUser(V, u, D) && V.role !== "student") return send(env, V.chat, "Ruxsat yo'q.");
    const cs = d.parents ? await parentChats(env, d.to) : await chatsOfUid(env, d.to);
    if(!cs.length) return send(env, V.chat, d.parents ? "Bu o'quvchining ota-onasi botga ulanmagan." : "Bu o'quvchi botga ulanmagan.", menuKb(env, V.role));
    label = `✉️ <b>${ROLE_NAME[V.role]} ${esc(userName(V.user))}</b> dan xabar` + (d.parents ? ` (farzandingiz ${esc(userName(u))} bo'yicha)` : "");
    for(const c of cs){ await send(env, c, label); await tg(env, "copyMessage", { chat_id: c, from_chat_id: V.chat, message_id: msg.message_id, reply_markup: { inline_keyboard: [[B("↩️ Javob yozish", "rp:" + V.chat)]] } }); }
    return send(env, V.chat, `✅ Yuborildi (${cs.length}).`, menuKb(env, V.role));
  }
  if(to){
    await send(env, to, esc(label || "✉️ Xabar") + ":");
    await tg(env, "copyMessage", { chat_id: to, from_chat_id: V.chat, message_id: msg.message_id, reply_markup: { inline_keyboard: [[B("↩️ Javob yozish", "rp:" + V.chat)]] } });
    return send(env, V.chat, "✅ Yuborildi.", menuKb(env, V.role));
  }
}
async function replySend(env, V, msg, d){
  await setState(env, V.chat, null);
  const who = V.user ? `${ROLE_NAME[V.role]} ${userName(V.user)}` : `👨‍👩‍👧 ${V.C.name || "Ota-ona"}`;
  await send(env, d.to, `↩️ <b>${esc(who)}</b> javobi:`);
  await tg(env, "copyMessage", { chat_id: d.to, from_chat_id: V.chat, message_id: msg.message_id, reply_markup: { inline_keyboard: [[B("↩️ Javob yozish", "rp:" + V.chat)]] } });
  return send(env, V.chat, "✅ Javob yuborildi.", menuKb(env, V.role));
}

/* ═══════════════════ USTOZ · YORDAMCHI ADMIN · ADMIN ═══════════════════ */

async function showGroups(env, V, editMsg){
  const D = await ctxData(env);
  const gs = visibleGroups(V, D);
  if(!gs.length) return send(env, V.chat, V.role === "teacher" ? "Sizga hali guruh biriktirilmagan. Admin bilan bog'laning." : "Guruhlar yo'q.");
  const t = `👥 <b>${V.role === "teacher" ? "Guruhlarim" : "Guruhlar"}</b> (${gs.length})\nGuruhni tanlang:`;
  const rows = gs.slice(0, 60).map(g => [B(`${g.centerId ? "🏫 " : ""}${groupName(g)} · ${D.members(g.id).length} o'q.`, "g:" + g.id)]);
  return editMsg ? edit(env, V.chat, editMsg, t, ik(rows)) : send(env, V.chat, t, ik(rows));
}
async function groupCard(env, V, gid, editMsg){
  const D = await ctxData(env, { results: true, board: true });
  const g = D.G[gid]; if(!canSeeGroup(V, g)) return send(env, V.chat, "Ruxsat yo'q.");
  const mem = D.members(gid); const TU = await byId(env, "tgusers");
  const wk = Date.now() - 7 * DAYMS, pass = +g.pass || BOT.PASS_DEFAULT;
  let act = 0, sc = 0, tt = 0, tests = 0, paid = 0, soon = 0, exp = 0, free = 0, linked = 0;
  for(const u of mem){
    const at = attemptsOf(D.R[u.id]).filter(a => a.at >= wk);
    if(at.length) act++; tests += at.length; at.forEach(a => { sc += a.score; tt += a.total; });
    const p = payInfo(u, D); if(p.free) free++; else if(p.active){ paid++; if(p.days <= 3) soon++; } else exp++;
    if(TU[u.id]) linked++;
  }
  const rk = ranking(mem.map(u => u.id), D, "w").slice(0, 3);
  const teacher = D.U[g.teacherId];
  const t = `👥 <b>${esc(groupName(g))}</b>${g.centerId ? " · 🏫 markaz" : ""}\n👨‍🏫 ${esc(userName(teacher))}\n\n` +
    `🎓 O'quvchilar: <b>${mem.length}</b> (botda: ${linked})\n` +
    `📅 Hafta: faol <b>${act}</b>/${mem.length} · ${tests} ta test · o'rtacha <b>${pct(sc, tt)}%</b>\n` +
    `🎯 O'tish foizi: ${pass}%\n` +
    `💳 To'lagan: ${paid} · ⏳ tugayapti: ${soon} · ⛔ to'lamagan: ${exp}${free ? " · 🎁 bepul: " + free : ""}\n` +
    (rk.length && rk[0].p ? `\n🏆 Hafta yetakchilari: ${rk.filter(x => x.p).map((x, i) => medal(i) + " " + esc(x.name) + " (" + x.p + ")").join(", ")}` : "");
  const kb = [
    [B("🏆 Reyting", `rt:${gid}:w`), B("😴 Nofaollar", "gi:" + gid)],
    [B("💳 To'lov holati", "gp:" + gid), B("📈 Hisobot", "gr:" + gid)],
    [B("🎓 O'quvchilar", "gl:" + gid), B("📢 Xabar", "bcg:" + gid)],
    [B("⬅️ Guruhlar", "m:groups")]
  ];
  return editMsg ? edit(env, V.chat, editMsg, t, ik(kb)) : send(env, V.chat, t, ik(kb));
}
async function groupList(env, V, gid){
  const D = await ctxData(env, { results: true });
  const g = D.G[gid]; if(!canSeeGroup(V, g)) return;
  const TU = await byId(env, "tgusers");
  const mem = D.members(gid).sort((a, b) => userName(a).localeCompare(userName(b)));
  const rows = mem.slice(0, 80).map(u => { const s = studentStats(u.id, D, Date.now() - 7 * DAYMS); return [B(`${TU[u.id] ? "📱" : "▫️"} ${userName(u)} · ${s.n ? s.avg + "%" : "—"}`, "us:" + u.id)]; });
  return send(env, V.chat, `🎓 <b>${esc(groupName(g))}</b> — o'quvchilar (${mem.length})\n📱 — botga ulangan · foiz — haftalik o'rtacha`, ik(rows));
}
async function groupInactive(env, V, gid){
  const D = await ctxData(env, { results: true }); const g = D.G[gid]; if(!canSeeGroup(V, g)) return;
  const lim = Date.now() - BOT.INACTIVE_DAYS * DAYMS;
  const ina = D.members(gid).map(u => ({ u, last: studentStats(u.id, D).last })).filter(x => x.last < lim).sort((a, b) => a.last - b.last);
  const t = `😴 <b>Nofaollar — ${esc(groupName(g))}</b>\n${BOT.INACTIVE_DAYS} kundan beri test topshirmaganlar: <b>${ina.length}</b>\n\n` +
    (ina.map(x => `• ${esc(userName(x.u))} — ${x.last ? fmtDate(x.last) + " (" + Math.floor((Date.now() - x.last) / DAYMS) + " kun)" : "hali test yo'q"}`).join("\n") || "🎉 Hamma faol!");
  return send(env, V.chat, t, ik(ina.length ? [[B("🔔 Ularga eslatma yuborish", "gir:" + gid)]] : []));
}
async function groupRemindInactive(env, V, gid){
  const D = await ctxData(env, { results: true }); const g = D.G[gid]; if(!canSeeGroup(V, g)) return;
  const lim = Date.now() - BOT.INACTIVE_DAYS * DAYMS; const TU = await byId(env, "tgusers");
  const items = [];
  for(const u of D.members(gid)) if(studentStats(u.id, D).last < lim && TU[u.id]) items.push({ c: TU[u.id].chat, t: `👋 ${esc(userName(u))}, ustozingiz <b>${esc(userName(V.user))}</b> sizni kutmoqda!\nBir necha kundan beri test topshirmadingiz. Bugun bitta dars yoki ⚡ kunlik savollarni yechib qo'ying 💪`, kb: [[B("⚡ Kunlik savollar", "m:daily")], [W(env, "🌐 Platformani ochish")]] });
  const n = await enqueue(env, items, "inactive");
  return send(env, V.chat, `✅ ${n} ta o'quvchiga eslatma navbatga qo'yildi (botga ulanganlar).`);
}
async function groupPay(env, V, gid){
  const D = await ctxData(env); const g = D.G[gid]; if(!canSeeGroup(V, g)) return;
  const mem = D.members(gid).map(u => ({ u, p: payInfo(u, D) })).sort((a, b) => (a.p.free ? 1e15 : a.p.until || 0) - (b.p.free ? 1e15 : b.p.until || 0));
  const t = `💳 <b>To'lov holati — ${esc(groupName(g))}</b>${g.price ? "\nNarx: " + esc(g.price) : ""}\n\n` + mem.map(x => `${x.p.free ? "🎁" : !x.p.active ? "⛔" : x.p.days <= 3 ? "⏳" : "✅"} ${esc(userName(x.u))} — ${x.p.free ? "bepul" : x.p.until ? fmtDate(x.p.until) : "to'lanmagan"}`).join("\n");
  const need = mem.filter(x => !x.p.free && (!x.p.active || x.p.days <= 3)).length;
  return send(env, V.chat, t, ik(need ? [[B(`🔔 ${need} kishiga to'lov eslatmasi`, "gpr:" + gid)]] : []));
}
async function groupPayRemind(env, V, gid){
  const D = await ctxData(env); const g = D.G[gid]; if(!canSeeGroup(V, g)) return;
  const items = []; const TU = await byId(env, "tgusers");
  for(const u of D.members(gid)){
    const p = payInfo(u, D); if(p.free || (p.active && p.days > 3)) continue;
    const t = `💳 <b>To'lov eslatmasi</b>\n${esc(userName(u))} — ${payLine(p)}\n\nTo'lov qilib, chekni botga yuboring 👇`;
    const kb = [[B("💳 To'lov va chek", "pp:" + u.id)]];
    if(TU[u.id]) items.push({ c: TU[u.id].chat, t, kb: [[B("📸 Chekni yuborish", "rc:" + u.id)]] });
    for(const pc of await parentChats(env, u.id)) items.push({ c: pc, t, kb });
  }
  const n = await enqueue(env, items, "payremind");
  return send(env, V.chat, `✅ ${n} ta xabar navbatga qo'yildi (o'quvchi va ota-onalar).`);
}
function groupReportText(g, D, teacherName){
  const mem = D.members(g.id); const wk = Date.now() - 7 * DAYMS; const pass = +g.pass || BOT.PASS_DEFAULT;
  let act = 0, sc = 0, tt = 0, tests = 0; const ina = [], low = [], unpaid = [];
  const topicAgg = {};
  for(const u of mem){
    const at = attemptsOf(D.R[u.id]).filter(a => a.at >= wk);
    if(at.length) act++; else ina.push(userName(u));
    tests += at.length; let s1 = 0, t1 = 0;
    at.forEach(a => { sc += a.score; tt += a.total; s1 += a.score; t1 += a.total; const tp = topicOf(a.test); topicAgg[tp.key] = topicAgg[tp.key] || { tp, s: 0, t: 0 }; topicAgg[tp.key].s += a.score; topicAgg[tp.key].t += a.total; });
    if(t1 && pct(s1, t1) < pass) low.push(`${userName(u)} (${pct(s1, t1)}%)`);
    const p = payInfo(u, D); if(!p.free && !p.active) unpaid.push(userName(u));
  }
  const top = ranking(mem.map(u => u.id), D, "w").filter(x => x.p).slice(0, 3);
  const hard = Object.values(topicAgg).map(x => ({ tp: x.tp, p: pct(x.s, x.t) })).filter(x => x.p < pass).sort((a, b) => a.p - b.p).slice(0, 3);
  return `📈 <b>Haftalik hisobot — ${esc(groupName(g))}</b>${teacherName ? "\n👨‍🏫 " + esc(teacherName) : ""}\n🗓 ${fmtDate(wk)} – ${fmtDate(Date.now())}\n\n` +
    `🎓 Faol: <b>${act}/${mem.length}</b> · 📝 ${tests} ta test · o'rtacha <b>${pct(sc, tt)}%</b>\n` +
    (top.length ? `🏆 Yetakchilar: ${top.map((x, i) => medal(i) + " " + esc(x.name) + " (" + x.p + ")").join(", ")}\n` : "") +
    (hard.length ? `🧩 Qiyin mavzular: ${hard.map(h => lessonLabel(h.tp) + " " + h.p + "%").join(", ")}\n` : "") +
    (low.length ? `⚠️ O'tish foizidan past: ${esc(low.slice(0, 10).join(", "))}\n` : "") +
    (ina.length ? `😴 Faol emas: ${esc(ina.slice(0, 12).join(", "))}${ina.length > 12 ? " …" : ""}\n` : "") +
    (unpaid.length ? `⛔ To'lov qilmagan: ${esc(unpaid.slice(0, 12).join(", "))}${unpaid.length > 12 ? " …" : ""}\n` : "");
}
async function reportMenu(env, V){
  const D = await ctxData(env);
  const gs = visibleGroups(V, D);
  const rows = gs.slice(0, 50).map(g => [B("📈 " + groupName(g), "gr:" + g.id)]);
  if(V.role !== "teacher") rows.unshift([B("🌍 Umumiy haftalik hisobot", "rep:all")]);
  return send(env, V.chat, "📈 <b>Hisobot</b> — qaysi guruh?", ik(rows));
}

/* ——— To'lov so'rovlari ——— */
async function showPays(env, V){
  const D = await ctxData(env);
  const reqs = (await all(env, "tgpay")).filter(r => r.status === "new" && canSeeUser(V, D.U[r.uid], D)).sort((a, b) => a.at - b.at);
  const vis = D.users.filter(u => u.role === "student" && canSeeUser(V, u, D));
  const soon = vis.map(u => ({ u, p: payInfo(u, D) })).filter(x => !x.p.free && x.p.until && x.p.days <= 3 && x.p.days > -7).sort((a, b) => a.p.until - b.p.until);
  let t = `🔔 <b>To'lovlar</b>\n\n📥 Tasdiq kutayotgan cheklar: <b>${reqs.length}</b>\n` + reqs.slice(0, 15).map(r => `• ${esc(userName(D.U[r.uid]))} — ${r.what ? esc(r.what) + (r.amount ? " · " + esc(sum(r.amount)) : "") + " · " : ""}${fmtShort(r.at)}`).join("\n");
  t += `\n\n⏳ <b>Muddati tugayotgan / yaqinda tugagan:</b> ${soon.length}\n` + soon.slice(0, 20).map(x => `• ${esc(userName(x.u))} — ${fmtDate(x.p.until)} (${x.p.days > 0 ? x.p.days + " kun" : "tugagan"})`).join("\n");
  const siteReq = vis.filter(u => u.payReq && String(u.payReq) > String(first(u, BOT.PAID_FIELDS) || "")).sort((a, b) => String(a.payReq).localeCompare(String(b.payReq)));
  if(siteReq.length) t += `\n\n🌐 <b>Saytda «To'lov qildim» bosganlar:</b> ${siteReq.length}\n` + siteReq.slice(0, 15).map(u => `• ${esc(userName(u))} — ${esc(u.payReq)}`).join("\n");
  const rows = reqs.slice(0, 15).map(r => [B("👁 " + userName(D.U[r.uid]) + " · " + fmtShort(r.at), "pv:" + r.id)])
    .concat(siteReq.slice(0, 10).map(u => [B("🌐 " + userName(u) + " → kartasi", "us:" + u.id)]));
  return send(env, V.chat, t, ik(rows));
}
async function payView(env, V, id){
  const r = await DB.get(env, "tgpay/" + id); if(!r) return send(env, V.chat, "Topilmadi.");
  const D = await ctxData(env); const u = D.U[r.uid]; if(!canSeeUser(V, u, D)) return;
  const cap = payCaption(r, u, D.G[r.gid], D).replace("Yangi to'lov cheki", "To'lov cheki") + `\n🕒 Yuborilgan: ${fmtDate(r.at)}` + (r.status !== "new" ? `\n\nHolat: ${r.status === "ok" ? "✅ tasdiqlangan" + (r.res ? " — " + esc(r.res) : "") : "❌ rad etilgan" + (r.reason ? " — " + esc(r.reason) : "")} (${esc(r.byName || "")})` : "");
  const res = await tg(env, r.ft === "photo" ? "sendPhoto" : "sendDocument", Object.assign({ chat_id: V.chat, caption: cap, parse_mode: "HTML" }, r.ft === "photo" ? { photo: r.fid } : { document: r.fid }, r.status === "new" ? ik(payButtons(id, r)) : {}));
  if(res.ok && r.status === "new") await DB.set(env, "tgpay/" + id, { msgs: [...(r.msgs || []), { c: V.chat, m: res.result.message_id }] });
}

/* ——— Qidirish va o'quvchi kartasi ——— */
async function doSearch(env, V, q){
  await setState(env, V.chat, null);
  const D = await ctxData(env);
  const s = q.toLowerCase().trim();
  const found = D.users.filter(u => u.role === "student" && canSeeUser(V, u, D) && (userName(u).toLowerCase().includes(s) || String(u.login || "").toLowerCase().includes(s))).slice(0, 25);
  if(!found.length) return send(env, V.chat, `🔎 “${esc(q)}” bo'yicha hech kim topilmadi.`, menuKb(env, V.role));
  return send(env, V.chat, `🔎 Topildi: ${found.length}`, ik(found.map(u => [B(`${userName(u)} · ${groupName(D.G[D.gidOf(u)])}`, "us:" + u.id)])));
}
async function userCard(env, V, uid){
  const D = await ctxData(env, { results: true, board: true }); const u = D.U[uid];
  if(!canSeeUser(V, u, D)) return send(env, V.chat, "Ruxsat yo'q.");
  const g = D.G[D.gidOf(u)]; const s = studentStats(uid, D), w = studentStats(uid, D, Date.now() - 7 * DAYMS);
  const linked = (await chatsOfUid(env, uid)).length; const par = (await parentChats(env, uid)).length;
  const st = (await DB.get(env, "tgstats/" + uid)) || {};
  const pass = +(g && g.pass) || BOT.PASS_DEFAULT; const weak = weakTopics(s.all, pass);
  const t = `🎓 <b>${esc(userName(u))}</b>\n🔑 ${esc(u.login || "—")} · 👥 ${esc(groupName(g))}\n\n` +
    `📝 Jami: ${s.n} ta test · ${s.avg}%\n📅 Hafta: ${w.n} ta${w.n ? " · " + w.avg + "%" : ""}\n⭐ Ball: ${boardPoints(uid, D)} (hafta +${boardPoints(uid, D, Date.now() - 7 * DAYMS)})\n` +
    `🕒 Oxirgi faollik: ${s.last ? fmtDate(s.last) : "—"}\n` + (st.streak ? `🔥 Kunlik savol seriyasi: ${st.streak}\n` : "") +
    `💳 ${payLine(payInfo(u, D))}\n📱 Bot: ${linked ? "✅ ulangan" : "❌ ulanmagan"} · 👨‍👩‍👧 ota-ona: ${par}\n` +
    (weak.length ? `\n📌 Zaif: ${weak.map(x => lessonLabel(x.t) + " " + x.p + "%").join(", ")}` : "");
  const kb = [
    [B("📊 Testlari", "ur:" + uid), B("✉️ Xabar yozish", "um:" + uid)],
    [B("💳 +1 oy", `up:${uid}:1`), B("💳 +3 oy", `up:${uid}:3`)],
    [B("👨‍👩‍👧 Ota-ona havolasi", "pl:" + uid), B("✉️ Ota-onaga", "ump:" + uid)]
  ];
  return send(env, V.chat, t, ik(kb));
}

/* ——— Ommaviy xabar ——— */
async function bcMenu(env, V){
  if(V.role === "teacher") return showGroupsFor(env, V, "bcg", "📢 Qaysi guruhga xabar yuboramiz?");
  return send(env, V.chat, "📢 <b>Kimga xabar yuboramiz?</b>", ik([
    [B("🎓 Barcha o'quvchilar", "bca:all:s"), B("👨‍👩‍👧 Barcha ota-onalar", "bca:all:p")],
    [B("👨‍🏫 Barcha ustozlar", "bca:all:t"), B("🌍 Hammaga", "bca:all:x")],
    [B("👥 Guruh tanlash", "bcgl")]
  ]));
}
async function showGroupsFor(env, V, prefix, title){
  const D = await ctxData(env); const gs = visibleGroups(V, D);
  return send(env, V.chat, title, ik(gs.slice(0, 60).map(g => [B(groupName(g), prefix + ":" + g.id)])));
}
async function audience(env, V, aud){
  const D = await ctxData(env); const TU = await byId(env, "tgusers"); const TC = await all(env, "tgchats");
  const parts = aud.split(":"); const kind = parts[0], id = parts[1], who = kind === "all" ? parts[1] : parts[2];
  const chats = new Set();
  const addStudents = list => list.forEach(u => TU[u.id] && chats.add(TU[u.id].chat));
  const addParents = list => { const ids = new Set(list.map(u => u.id)); TC.filter(c => c.role === "parent" && !c.blocked && (c.kids || []).some(k => ids.has(k))).forEach(c => chats.add(Number(c.id))); };
  if(kind === "g"){
    const g = D.G[id]; if(!canSeeGroup(V, g)) return [];
    const mem = D.members(id);
    if(who === "s" || who === "b") addStudents(mem);
    if(who === "p" || who === "b") addParents(mem);
  } else if(kind === "all" && V.role !== "teacher"){
    const studs = D.users.filter(u => u.role === "student" && canSeeUser(V, u, D));
    if(who === "s" || who === "x") addStudents(studs);
    if(who === "p" || who === "x") addParents(studs);
    if(who === "t" || who === "x") D.users.filter(u => ["teacher", "subadmin"].includes(u.role)).forEach(u => TU[u.id] && chats.add(TU[u.id].chat));
  }
  chats.delete(V.chat);
  return [...chats];
}
const AUD_NAME = { s: "o'quvchilarga", p: "ota-onalarga", b: "o'quvchi va ota-onalarga", t: "ustozlarga", x: "hammaga" };

/* ——— O'quv markazlar (faqat admin) ——— */
function centersList(doc){
  if(!doc) return [];
  const arr = Array.isArray(doc.list) ? doc.list : Array.isArray(doc.items) ? doc.items : Array.isArray(doc.centers) ? doc.centers
    : Object.keys(doc).filter(k => doc[k] && typeof doc[k] === "object").map(k => Object.assign({ id: k }, doc[k]));
  return arr.map(c => typeof c === "string" ? { id: c, name: c } : { id: c.id || c.name, name: c.name || c.title || c.id }).filter(c => c.id);
}
async function showCenters(env, V){
  const cs = centersList(await cfgDoc(env, "centers"));
  if(!cs.length) return send(env, V.chat, "🏫 Markazlar hali qo'shilmagan (saytda Admin → O'quv markazlar).");
  return send(env, V.chat, "🏫 <b>O'quv markazlar</b>", ik(cs.map(c => [B(c.name, "ce:" + c.id)])));
}
async function centerReport(env, V, cid){
  const D = await ctxData(env, { results: true });
  const t = centerReportText(D, cid, await cfgDoc(env, "centers"));
  const kb = V.role === "admin" ? [[B("🔗 Rahbar uchun havola", "cel:" + cid)]] : [];
  return send(env, V.chat, t, ik(kb));
}
function centerReportText(D, cid, cdoc){
  const c = centersList(cdoc).find(x => x.id === cid) || { id: cid, name: cid };
  const gs = D.groups.filter(g => g.centerId === cid);
  const wk = Date.now() - 7 * DAYMS;
  let t = `🏫 <b>${esc(c.name)}</b> — hisobot\n🗓 ${fmtDate(wk)} – ${fmtDate(Date.now())}\n`;
  let totS = 0, totA = 0;
  for(const g of gs){
    const mem = D.members(g.id); let act = 0, sc = 0, tt = 0, paid = 0, unp = 0;
    for(const u of mem){ const at = attemptsOf(D.R[u.id]).filter(a => a.at >= wk); if(at.length) act++; at.forEach(a => { sc += a.score; tt += a.total; }); const p = payInfo(u, D); if(p.active) paid++; else unp++; }
    totS += mem.length; totA += act;
    t += `\n👥 <b>${esc(groupName(g))}</b> · 👨‍🏫 ${esc(userName(D.U[g.teacherId]))}\n   🎓 ${mem.length} · faol ${act} · ${pct(sc, tt)}% · 💳 ${paid}✅ ${unp}⛔`;
  }
  t += `\n\n<b>Jami:</b> ${gs.length} guruh · ${totS} o'quvchi · faol ${totA}`;
  return t;
}

/* ——— Bot sozlamalari (faqat admin) ——— */
const SET_LABEL = {
  lockUnpaid: "🔒 To'lamaganlarni qulflash", dailyOn: "⚡ Kunlik savollar", dailyBookOnly: "📚 Kunlik savollar faqat kitobdan", dailyPoints: "⭐ Kunlik savol ballari reytingga", aiPaidOnly: "🔒 Rasmli AI faqat to'laganlarga",
  remindOn: "🔔 19:00 eslatmalar", weeklyOn: "📈 Haftalik hisobotlar", parentOn: "👨‍👩‍👧 Ota-onaga xabarlar", adminDailyOn: "📊 21:00 kunlik statistika", resultMsgOn: "📝 Test natijasi xabari"
};
async function showSettings(env, V, editMsg){
  const c = await botCfg(env);
  const rows = Object.keys(SET_LABEL).map(k => [B(`${c[k] ? "✅" : "❌"} ${SET_LABEL[k]}`, "st:" + k)]);
  rows.push([B(`🔢 Kunlik savollar soni: ${c.dailyCount}`, "st:dailyCount")]);
  rows.push([B("💳 Karta raqamini o'zgartirish", "st:card")]);
  const pc = await cfgDoc(env, "pay");
  const t0 = pc && pc.on ? "" : "\n\n⚠️ <b>Saytda to'lov tizimi o'chirilgan</b> — hamma bepul hisoblanadi, qulflash va to'lov eslatmalari ishlamaydi. Yoqish: saytda Admin → To'lov.";
  rows.push([B("🔄 Bot buyruqlari va menyuni yangilash", "st:setup")]);
  const t = "⚙️ <b>Bot sozlamalari</b>\nBosib yoqing/o'chiring.\n\n<i>Vaqtlar (Toshkent): 09:00 kunlik savol eslatmasi · 19:00 nofaol/to'lov eslatmalari · 21:00 adminga statistika · dushanba 10:00 haftalik hisobotlar</i>" + t0;
  return editMsg ? edit(env, V.chat, editMsg, t, ik(rows)) : send(env, V.chat, t, ik(rows));
}

/* ═══════════════════ CALLBACK (inline tugmalar) ═══════════════════ */
async function onCallback(env, cb){
  const chat = cb.message && cb.message.chat.id; if(!chat) return answerCb(env, cb.id);
  const data = cb.data || ""; const [a, b, c] = data.split(":");
  const C = await getChat(env, chat); const V = await viewerOf(env, chat, C);
  const mid = cb.message.message_id;
  const staff = ["teacher", "subadmin", "admin"].includes(V.role);
  const done = () => answerCb(env, cb.id);

  if(a === "x"){ await done(); return tg(env, "deleteMessage", { chat_id: chat, message_id: mid }); }
  if(a === "au"){ await done(); return audioCallback(env, V, b, c, mid); }
  if(a === "m"){
    await done();
    if(b === "login") return startLogin(env, chat);
    if(b === "parinfo") return send(env, chat, "👨‍👩‍👧 <b>Ota-onalar uchun</b>\n\nFarzandingiz botdagi <b>👤 Profil → Ota-onani ulash</b> tugmasini bosib havola beradi (yoki ustoz beradi). Shu havolani ochsangiz, farzandingizning haftalik natijalari, faolligi va to'lov eslatmalari shu yerga keladi.");
    if(V.role === "student"){
      if(["daily", "res"].includes(b) && await isLocked(env, V)) return lockedMsg(env, V);
      if(b === "daily") return dailyStart(env, V);
      if(b === "res") return showMyResults(env, V);
      if(b === "pay") return showPay(env, V, V.uid);
    }
    if(b === "groups" && staff) return showGroups(env, V, mid);
    if(b === "pays" && staff) return showPays(env, V);
    return showMenu(env, V);
  }
  if(["dq", "plan", "rt", "rti", "rtp"].includes(a) && await isLocked(env, V)){ await answerCb(env, cb.id, "🔒 Obuna muddati tugagan", true); return lockedMsg(env, V); }
  if(a === "dq" && V.role === "student") return dailyAnswer(env, V, cb, +b, +c);
  if(a === "plan" && V.role === "student"){ await done(); return aiPlan(env, V); }
  if(["rt", "rti", "rtp", "rtg", "sts", "stc", "stp"].includes(a) && V.role !== "guest"){
    const rep = ["teacher", "subadmin", "admin", "center"].includes(V.role);
    if(a.startsWith("st") && !rep) return answerCb(env, cb.id, "Ruxsat yo'q");
    await done();
    if(a === "rt") return showRating(env, V, b, c || "w", mid);
    if(a === "rti") return sendRatingChart(env, V, b, c || "w");
    if(a === "rtp") return sendRatingPdf(env, V, b, c || "w");
    if(a === "rtg" && rep) return ratingGroupPick(env, V, b || "w");
    if(a === "sts") return showStats(env, V, b || "w", mid);
    if(a === "stc") return sendStatsChart(env, V, b || "w");
    if(a === "stp") return sendStatsPdf(env, V, b || "w");
    return;
  }
  if(a === "ry"){                       // to'lov niyati bo'yicha chek
    const it = await DB.get(env, "tgcodes/" + b);
    if(!it || it.type !== "y" || (it.exp && it.exp < Date.now())){ await done(); return send(env, chat, "⌛ To'lov havolasi eskirgan. «💳 To'lov» bo'limidan qaytadan tanlang."); }
    if(!(it.uid === V.uid || (V.role === "parent" && (V.C.kids || []).includes(it.uid)))){ return answerCb(env, cb.id, "Avval shu o'quvchi login-paroli bilan kiring", true); }
    await done(); await setState(env, chat, "receipt", { uid: it.uid, pay: b });
    return send(env, chat, "📸 To'lov chekining <b>rasmini</b> (yoki PDF faylini) yuboring:", backKb);
  }
  if(a === "po"){                       // bot ichida to'lov turini tanlash
    const [, uid, kind, n] = data.split(":");
    if(!(uid === V.uid || (V.role === "parent" && (V.C.kids || []).includes(uid)))) return done();
    await done();
    try{ const it = await makeIntent(env, uid, kind, n); return showIntent(env, chat, it.code); }catch(e){ return send(env, chat, "⚠️ " + esc(e.message)); }
  }
  if(a === "rc"){                       // chek yuborish (o'quvchi o'zi yoki ota-ona farzandi uchun)
    if(!(b === V.uid || (V.role === "parent" && (V.C.kids || []).includes(b)))) return done();
    await done(); await setState(env, chat, "receipt", { uid: b });
    return send(env, chat, "📸 To'lov chekining <b>rasmini</b> (yoki PDF faylini) yuboring:", backKb);
  }
  if(a === "nt" && V.user){
    const n = Object.assign({}, C.notif || {}); n[b] = n[b] === false; await DB.set(env, "tgchats/" + chat, { notif: n });
    await answerCb(env, cb.id, n[b] === false ? "🔕 O'chirildi" : "🔔 Yoqildi"); return showProfile(env, V, mid);
  }
  if(a === "pf" && b === "out"){ await done(); return logout(env, V); }
  if(a === "pl"){ await done(); return parentLink(env, V, b); }
  if(a === "rp"){ await done(); await setState(env, chat, "reply", { to: b }); return send(env, chat, "↩️ Javobingizni yozing (matn, rasm, ovozli xabar):", backKb); }
  if(V.role === "parent" && ["pk", "pp", "pm"].includes(a)){ await done(); return parentKids(env, V, a + ":" + b); }

  if(!staff){ return answerCb(env, cb.id, "Bu amal uchun ruxsat yo'q"); }
  // ——— xodimlar ———
  if(a === "gn"){ await done(); return tgGroupNew(env, V, b); }
  if(a === "gp"){ await done(); return tgGroupPanel(env, V, b); }
  if(a === "gq"){ const G0 = await DB.get(env, "tggroups/" + b); const D0 = await ctxData(env);
    if(!G0 || !(G0.gid === "all" ? V.role === "admin" : canSeeGroup(V, D0.G[G0.gid]))) return answerCb(env, cb.id, "Ruxsat yo'q", true);
    await gToggle(env, b, c); await answerCb(env, cb.id, "Saqlandi"); return tgGroupPanel(env, V, b, mid); }
  if(a === "gr"){ const G0 = await DB.get(env, "tggroups/" + b); if(!G0) return answerCb(env, cb.id, "Topilmadi", true);
    if(!c){ await done(); return send(env, chat, `📊 «${esc(G0.title || "guruh")}» ga qaysi reyting rasmi yuborilsin?`, ik(perButtons("gr:" + b))); }
    await answerCb(env, cb.id, "Yuborilmoqda…"); const dbg = []; await groupReport(env, G0, PER_ARG[c] || "d", dbg);
    return send(env, chat, "✅ Reyting guruhga yuborildi." + (dbg.length ? "\n⚠️ Rasm chizilmadi, matn ketdi. Sabab: <code>" + esc(dbg.join(" | ").slice(0, 600)) + "</code>" : "")); }
  if(a === "gu"){ const G0 = await DB.get(env, "tggroups/" + b); const D0 = await ctxData(env);
    if(!G0 || !(G0.gid === "all" ? V.role === "admin" : canSeeGroup(V, D0.G[G0.gid]))) return answerCb(env, cb.id, "Ruxsat yo'q", true);
    await DB.del(env, "tggroups/" + b); await answerCb(env, cb.id, "Uzildi"); await send(env, b, "🔌 Bot bu guruhdan uzildi."); return showTgGroups(env, V); }
  if(a === "pa") return payDecide(env, V, cb, b, c || "1");
  if(a === "pe") return payMarkup(env, V, cb, b, "alt");
  if(a === "pr") return payMarkup(env, V, cb, b, "rej");
  if(a === "pb") return payMarkup(env, V, cb, b, "main");
  if(a === "pn") return payDecide(env, V, cb, b, null, REJECT[c] || "");
  await done();
  switch(a){
    case "g": return groupCard(env, V, b, mid);
    case "gl": return groupList(env, V, b);
    case "gi": return groupInactive(env, V, b);
    case "gir": return groupRemindInactive(env, V, b);
    case "gp": return groupPay(env, V, b);
    case "gpr": return groupPayRemind(env, V, b);
    case "gr": {
      const D = await ctxData(env, { results: true, board: true }); const g = D.G[b]; if(!canSeeGroup(V, g)) return;
      return send(env, chat, groupReportText(g, D, userName(D.U[g.teacherId])));
    }
    case "rep": return showStats(env, V, "w");
    case "pv": return payView(env, V, b);
    case "us": return userCard(env, V, b);
    case "ur": return showMyResults(env, V, b);
    case "um": case "ump": {
      const D = await ctxData(env); if(!canSeeUser(V, D.U[b], D)) return;
      await setState(env, chat, "dm", { to: b, parents: a === "ump" });
      return send(env, chat, `✉️ ${a === "ump" ? "Ota-onasiga" : "O'quvchiga"} (${esc(userName(D.U[b]))}) xabaringizni yozing — matn, rasm, fayl yoki ovozli xabar:`, backKb);
    }
    case "up": return send(env, chat, `💳 Muddatni <b>+${c} oy</b> uzaytirasizmi?`, ik([[B("✅ Ha, uzaytirish", `upk:${b}:${c}`), B("Bekor", "x")]]));
    case "upk": {
      const D = await ctxData(env); const u = D.U[b]; if(!canSeeUser(V, u, D)) return;
      const until = await extendPaid(env, b, +c, D);
      await DB.set(env, "tgpay/" + rnd(10), { uid: b, status: "ok", months: +c, until, byUid: V.uid, byName: userName(V.user), at: Date.now(), done: Date.now(), manual: true, gid: D.gidOf(u) || "" }, false);
      await edit(env, chat, mid, `✅ ${esc(userName(u))} — to'lov muddati <b>${fmtDate(until)}</b> gacha uzaytirildi.`);
      for(const x of new Set([...(await chatsOfUid(env, b)), ...(await parentChats(env, b))])) await send(env, x, `✅ <b>To'lov tasdiqlandi!</b>\n${esc(userName(u))} — obuna <b>${fmtDate(until)}</b> gacha. Rahmat! 🎉`);
      return;
    }
    case "bcg": return send(env, chat, "📢 Kimga yuboramiz?", ik([[B("🎓 O'quvchilarga", `bca:g:${b}:s`), B("👨‍👩‍👧 Ota-onalarga", `bca:g:${b}:p`)], [B("👥 Ikkalasiga", `bca:g:${b}:b`)]]));
    case "bcgl": return showGroupsFor(env, V, "bcg", "👥 Guruhni tanlang:");
    case "bca": {
      const aud = data.slice(4); const n = (await audience(env, V, aud)).length;
      await setState(env, chat, "bc", { aud });
      return send(env, chat, `📢 Xabar <b>${AUD_NAME[aud.split(":").pop()]}</b> yuboriladi (botda: ${n} kishi).\n\nEndi xabarni yuboring: matn, rasm, video, fayl yoki ovozli xabar.`, backKb);
    }
    case "bcok": {
      const st = C.st; if(!st || st.s !== "bc2") return send(env, chat, "Xabar topilmadi, qaytadan boshlang.");
      const rec = await audience(env, V, st.d.aud);
      await setState(env, chat, null);
      const n = await enqueue(env, rec.map(c2 => ({ c: c2, cp: { f: st.d.f, m: st.d.m } })), "broadcast");
      await edit(env, chat, mid, `✅ <b>${n} ta</b> qabul qiluvchiga yuborish boshlandi. Ko'p bo'lsa bir necha daqiqa ketadi.`);
      await processQueue(env);
      return showMenu(env, V, "Menyu 👇");
    }
    case "bcno": await setState(env, chat, null); return edit(env, chat, mid, "❌ Bekor qilindi.");
    case "ce": if(V.role !== "admin") return; return centerReport(env, V, b);
    case "cel": {
      if(V.role !== "admin") return;
      const c2 = centersList(await cfgDoc(env, "centers")).find(x => x.id === b) || { name: b };
      const code = await makeCode(env, { type: "m", centerId: b, centerName: c2.name }, 7);
      return send(env, chat, `🔗 <b>${esc(c2.name)}</b> rahbari uchun havola (7 kun, bir marta):\n\nhttps://t.me/${await botUsername(env)}?start=m_${code}\n\nRahbar shu havolani ochsa, markaz hisobotlari unga keladi.`);
    }
    case "st": {
      if(V.role !== "admin") return;
      if(b === "setup"){ const r = await setupBot(env); return send(env, chat, r.ok ? "✅ Buyruqlar va menyu yangilandi." : "⚠️ " + esc(JSON.stringify(r).slice(0, 300))); }
      if(b === "card"){ await setState(env, chat, "card"); return send(env, chat, "💳 Yangi karta raqamini yozing (16 raqam). 2-qatorga karta egasining ismini yozishingiz mumkin:\n<code>8600 1234 5678 9012\nAkbarali Abdullayev</code>\n<i>Saytdagi to'lov sozlamalarida ham shu karta ko'rinadi.</i>", backKb); }
      const cur = await botCfg(env); const upd = {};
      if(b === "dailyCount"){ const seq = [3, 5, 7, 10]; upd.dailyCount = seq[(seq.indexOf(+cur.dailyCount) + 1) % seq.length]; }
      else if(b in SET_LABEL) upd[b] = !cur[b];
      await DB.set(env, "config/tgbot", upd);
      return showSettings(env, V, mid);
    }
  }
}

/* ═══════════════════ HISOBOTLAR: statistika va reyting (matn · grafik · PDF · panel) ═══════════════════ */

const PERIOD_LONG = { d: "Bugun", w: "Oxirgi 7 kun", m: "Oxirgi 30 kun", a: "Butun davr" };
const fmtNum = n => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ");
function windowOf(period){
  const now = Date.now();
  if(period === "d"){ const s = dayStartMs(); return { from: s, to: now + 1, pfrom: s - DAYMS, pto: s, days: 7 }; }
  if(period === "w") return { from: now - 7 * DAYMS, to: now + 1, pfrom: now - 14 * DAYMS, pto: now - 7 * DAYMS, days: 14 };
  if(period === "m") return { from: now - 30 * DAYMS, to: now + 1, pfrom: now - 60 * DAYMS, pto: now - 30 * DAYMS, days: 30 };
  return { from: 0, to: now + 1, pfrom: 0, pto: 0, days: 30 };
}
function aggStud(list, D, from, to){
  let act = 0, tests = 0, sc = 0, tt = 0;
  for(const u of list){
    const at = attemptsOf(D.R[u.id]).filter(a => a.at >= from && a.at < to);
    if(at.length) act++; tests += at.length; at.forEach(a => { sc += a.score; tt += a.total; });
  }
  return { act, tests, avg: pct(sc, tt), has: tt > 0 };
}
function scopeStudents(V, D){ return D.users.filter(u => u.role === "student" && canSeeUser(V, u, D)); }
const scopeName = V => V.role === "teacher" ? "Mening guruhlarim" : V.role === "center" ? "Markaz" : "Platforma";
function dlt(cur, prev, suf = ""){
  if(prev == null) return "";
  const d = cur - prev; if(!d) return "▫️ 0";
  return (d > 0 ? "▲ +" : "▼ −") + Math.abs(d) + suf;
}

async function buildStats(env, V, period){
  const D = await ctxData(env, { results: true, board: true });
  const W = windowOf(period), studs = scopeStudents(V, D);
  const cur = aggStud(studs, D, W.from, W.to), prev = W.pto ? aggStud(studs, D, W.pfrom, W.pto) : null;
  let newU = 0, paid = 0, soon = 0, unpaid = 0, free = 0, trial = 0;
  for(const u of studs){
    if(toMs(first(u, BOT.CREATED_FIELDS)) >= W.from && W.from) newU++;
    const p = payInfo(u, D);
    if(p.free) free++; else if(p.trial) trial++; else if(p.active){ paid++; if(p.days <= 3) soon++; } else unpaid++;
  }
  const series = []; const d0 = dayStartMs();
  for(let i = W.days - 1; i >= 0; i--){ const s = d0 - i * DAYMS; const a = aggStud(studs, D, s, s + DAYMS); series.push({ d: fmtShort(s + 3600000), tests: a.tests, act: a.act, avg: a.avg }); }
  const groups = visibleGroups(V, D).map(g => {
    const mem = D.members(g.id); const a = aggStud(mem, D, W.from, W.to); let pd = 0, up = 0;
    mem.forEach(u => { if(payInfo(u, D).active) pd++; else up++; });
    return { id: g.id, name: groupName(g), teacher: userName(D.U[g.teacherId]), n: mem.length, act: a.act, tests: a.tests, avg: a.avg, has: a.has, paid: pd, unpaid: up, center: !!g.centerId };
  }).sort((a, b) => (b.act / (b.n || 1)) - (a.act / (a.n || 1)) || b.tests - a.tests);
  const top = ranking(studs.map(u => u.id), D, period).filter(x => x.p > 0).slice(0, 5)
    .map(x => ({ name: x.name, p: x.p, group: groupName(D.G[D.gidOf(D.U[x.id] || {})]) }));
  const tp = {};
  for(const u of studs) for(const a of attemptsOf(D.R[u.id])) if(a.at >= W.from){ const t = topicOf(a.test); tp[t.key] = tp[t.key] || { t, s: 0, tt: 0, n: 0 }; tp[t.key].s += a.score; tp[t.key].tt += a.total; tp[t.key].n++; }
  const hard = Object.values(tp).filter(x => x.n >= 2).map(x => ({ label: lessonLabel(x.t), p: pct(x.s, x.tt), n: x.n })).sort((a, b) => a.p - b.p).slice(0, 5);
  const pays = (await all(env, "tgpay")).filter(r => canSeeUser(V, D.U[r.uid], D));
  const okPays = pays.filter(r => r.status === "ok" && r.done >= W.from).length, pend = pays.filter(r => r.status === "new").length;
  let ai = 0;
  if(V.role === "admin" || V.role === "subadmin"){ try{ const day = Math.floor(Date.now() / DAYMS); ai = (await all(env, "aiuse")).filter(a => a.d === day).reduce((s, a) => s + (a.n || 0), 0); }catch(e){} }
  const TU = await byId(env, "tgusers"); const TC = await all(env, "tgchats");
  const sids = new Set(studs.map(u => u.id));
  return {
    period, from: W.from, to: Date.now(), scope: scopeName(V), students: studs.length,
    teachers: new Set(visibleGroups(V, D).map(g => g.teacherId)).size, groupsN: groups.length,
    newU, cur, prev, paid, soon, unpaid, free, trial, okPays, pend, ai,
    linked: studs.filter(u => TU[u.id]).length, parents: TC.filter(c => c.role === "parent" && (c.kids || []).some(k => sids.has(k))).length,
    series, groups, top, hard
  };
}
const rangeText = S => S.period === "d" ? fmtDate(S.to) : S.period === "a" ? "boshidan " + fmtDate(S.to) + " gacha" : fmtShort(S.from) + " – " + fmtDate(S.to);

function statsHtml(S, title = "STATISTIKA"){
  const c = S.cur, p = S.prev;
  const actP = pct(c.act, S.students);
  const pad = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s + " ".repeat(n - s.length); };
  let t = `📊 <b>${title}</b> · ${PERIOD_LONG[S.period]}\n<i>${esc(S.scope)} · ${rangeText(S)}</i>\n\n`;
  t += `<blockquote>🎓 O'quvchilar: <b>${fmtNum(S.students)}</b>${S.newU ? `   <i>+${S.newU} yangi</i>` : ""}\n` +
       `🔥 Faol: <b>${c.act}</b> / ${S.students} (${actP}%)   <i>${dlt(c.act, p && p.act)}</i>\n` +
       `📝 Testlar: <b>${fmtNum(c.tests)}</b>   <i>${dlt(c.tests, p && p.tests)}</i>\n` +
       `🎯 O'rtacha natija: <b>${c.has ? c.avg + "%" : "—"}</b>   <i>${c.has && p && p.has ? dlt(c.avg, p.avg, "%") : ""}</i></blockquote>\n`;
  t += `\n💳 <b>To'lovlar</b>\n✅ ${S.paid} to'lagan · ⏳ ${S.soon} tugayapti · ⛔ ${S.unpaid} to'lamagan` + (S.free ? ` · 🎁 ${S.free}` : "") + (S.trial ? ` · 🧪 ${S.trial}` : "") +
       `\n📥 Cheklar: ${S.okPays} tasdiqlandi · <b>${S.pend}</b> kutmoqda\n`;
  if(S.groups.length){
    t += `\n👥 <b>Guruhlar</b> <i>(faollik · o'rtacha)</i>\n<pre>` +
      S.groups.slice(0, 12).map(g => `${pad(g.name, 11)} ${bar(pct(g.act, g.n), 8)} ${String(g.act + "/" + g.n).padStart(5)} ${g.has ? String(g.avg).padStart(3) + "%" : "   —"}`).join("\n") +
      (S.groups.length > 12 ? `\n… yana ${S.groups.length - 12} ta guruh` : "") + `</pre>\n`;
  }
  if(S.top.length) t += `\n🏆 <b>Yetakchilar</b>\n` + S.top.slice(0, 3).map((x, i) => `${medal(i)} ${esc(x.name)} — <b>${x.p}</b> ball <i>(${esc(x.group)})</i>`).join("\n") + "\n";
  if(S.hard.length) t += `\n🧩 <b>Qiyin mavzular:</b> ` + S.hard.slice(0, 4).map(h => `${esc(h.label)} <b>${h.p}%</b>`).join(" · ") + "\n";
  t += `\n📱 Botda: ${S.linked}/${S.students} o'quvchi · 👨‍👩‍👧 ${S.parents} ota-ona` + (S.ai ? ` · 🤖 AI bugun: ${S.ai}` : "");
  return t;
}
const panelUrl = (env, q) => siteUrl(env) + "/tg/app" + (q ? "?" + q : "");
function statsKb(env, period){
  return [
    ["d", "w", "m"].map(p => B((p === period ? "• " : "") + PERIOD_NAME[p], "sts:" + p)),
    [B("📈 Grafik", "stc:" + period), B("📄 PDF hisobot", "stp:" + period)],
    [{ text: "📱 Interaktiv panel", web_app: { url: panelUrl(env, "v=stats&p=" + period) } }]
  ];
}
async function statsText(env, V, period = "d"){ return statsHtml(await buildStats(env, V, period)); }
async function showStats(env, V, period = "d", editMsg){
  const t = statsHtml(await buildStats(env, V, period));
  return editMsg ? edit(env, V.chat, editMsg, t, ik(statsKb(env, period))) : send(env, V.chat, t, ik(statsKb(env, period)));
}

/* ——— Reyting ——— */
async function buildRating(env, V, scope, period){
  const D = await ctxData(env, { results: true, board: true });
  let gid = null, uids, title;
  if(V.role === "student" || V.role === "parent"){
    const me = V.role === "student" ? V.user : D.U[scope];
    gid = me && D.gidOf(me);
  } else if(scope && scope !== "all" && scope !== "me") gid = scope;
  const g = gid && D.G[gid];
  if(g){
    if(!["student", "parent"].includes(V.role) && !canSeeGroup(V, g)) return null;
    uids = D.members(gid).map(u => u.id); title = groupName(g);
  } else if(V.role === "student" || V.role === "parent"){
    uids = D.users.filter(u => u.role === "student" && !((D.G[D.gidOf(u)] || {}).centerId)).map(u => u.id); title = "Platforma";
  } else { uids = scopeStudents(V, D).map(u => u.id); title = V.role === "teacher" ? "Barcha guruhlarim" : V.role === "center" ? "Markaz" : "Platforma"; }
  const s = periodStart(period);
  const rk = ranking(uids, D, period);
  let lastP = null, lastRank = 0;
  const rows = rk.map((x, i) => {
    const at = attemptsOf(D.R[x.id]).filter(a => a.at >= s);
    const sc = at.reduce((q, a) => q + a.score, 0), tt = at.reduce((q, a) => q + a.total, 0);
    if(x.p !== lastP){ lastRank = i + 1; lastP = x.p; }
    return { rank: lastRank, id: x.id, name: x.name, p: x.p, tests: at.length, avg: pct(sc, tt), has: tt > 0, group: groupName(D.G[D.gidOf(D.U[x.id] || {})]) };
  });
  const meId = V.role === "student" ? V.uid : V.role === "parent" ? scope : null;
  return { title, gid: g ? gid : "all", period, rows, meIdx: meId ? rows.findIndex(r => r.id === meId) : -1, multiGroup: !g };
}
function ratingHtml(R, V){
  const pad = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s + " ".repeat(n - s.length); };
  let t = `🏆 <b>REYTING</b> · ${esc(R.title)}\n<i>${PERIOD_LONG[R.period]} · ${R.rows.length} o'quvchi</i>\n\n`;
  if(!R.rows.length || !R.rows.some(r => r.p)) t += "Bu davrda hali ball to'planmagan. Birinchi bo'ling! 🚀\n";
  else {
    const top = R.rows.slice(0, 3);
    t += top.map((r, i) => `${medal(r.rank - 1)} ${i === R.meIdx ? "<u><b>" : "<b>"}${esc(r.name)}${i === R.meIdx ? "</b></u>" : "</b>"} — <b>${r.p}</b> ball` + (R.multiGroup ? ` <i>(${esc(r.group)})</i>` : "") + `\n     <i>${r.tests} ta test${r.has ? " · " + r.avg + "%" : ""}</i>`).join("\n") + "\n";
    const lim = V.role === "student" || V.role === "parent" ? 10 : 20;
    const rest = R.rows.slice(3, lim);
    if(rest.length) t += `<pre>` + rest.map((r, k) => `${String(r.rank).padStart(3)}. ${pad(r.name, 16)}${String(r.p).padStart(5)}  ${String(r.tests).padStart(2)}t${R.meIdx === k + 3 ? " ◀" : ""}`).join("\n") + `</pre>\n`;
    if(R.rows.length > lim && !(R.meIdx >= lim)) t += `<i>… yana ${R.rows.length - lim} kishi (PDF yoki panelda to'liq)</i>\n`;
    if(R.meIdx >= lim){ const r = R.rows[R.meIdx]; t += `<pre>  …\n${String(r.rank).padStart(3)}. ${pad(r.name, 16)}${String(r.p).padStart(5)}  ${String(r.tests).padStart(2)}t ◀</pre>\n`; }
  }
  if(R.meIdx >= 0){
    const r = R.rows[R.meIdx], up = R.rows.slice(0, R.meIdx).reverse().find(x => x.p > r.p);
    const who = V.role === "parent" ? "Farzandingiz" : "Siz";
    t += `\n📍 ${who}: <b>${r.rank}-o'rin</b> / ${R.rows.length} · <b>${r.p}</b> ball` + (up ? `\n🎯 ${up.rank}-o'ringacha <b>${up.p - r.p + 1}</b> ball qoldi` : r.p ? " 👑" : "");
  }
  return t;
}
function ratingKb(env, R, V){
  const id = R.gid;
  const kb = [["d", "w", "m", "a"].map(p => B((p === R.period ? "• " : "") + PERIOD_NAME[p], `rt:${id}:${p}`))];
  if(["teacher", "subadmin", "admin", "center"].includes(V.role)) kb.push([B("👥 Guruh tanlash", "rtg:" + R.period)]);
  kb.push([B("🖼 Rasm", `rti:${id}:${R.period}`), B("📄 PDF", `rtp:${id}:${R.period}`)]);
  kb.push([{ text: "📱 Interaktiv panel", web_app: { url: panelUrl(env, "v=rating&g=" + encodeURIComponent(id) + "&p=" + R.period) } }]);
  return kb;
}
async function showRating(env, V, gid, period = "w", editMsg){
  const R = await buildRating(env, V, gid === "me" ? null : gid, period);
  if(!R) return send(env, V.chat, "Bu guruh sizga ko'rinmaydi.");
  const t = ratingHtml(R, V);
  return editMsg ? edit(env, V.chat, editMsg, t, ik(ratingKb(env, R, V))) : send(env, V.chat, t, ik(ratingKb(env, R, V)));
}
async function ratingGroupPick(env, V, period){
  const D = await ctxData(env); const gs = visibleGroups(V, D);
  const rows = [[B("🌍 " + (V.role === "teacher" ? "Barcha guruhlarim" : "Hammasi"), `rt:all:${period}`)]].concat(gs.slice(0, 60).map(g => [B(groupName(g), `rt:${g.id}:${period}`)]));
  return send(env, V.chat, "👥 Qaysi guruh reytingi?", ik(rows));
}

/* ——— Fayl yuborish (rasm, PDF) ——— */
async function tgUpload(env, method, chat, field, bytes, filename, mime, extra = {}){
  extra = tgNew(extra);
  if(env.__tg){ SUB++; return env.__tg(method, Object.assign({ chat_id: chat, [field]: { filename, size: bytes.length, bytes } }, extra)); }
  const fd = new FormData(); fd.append("chat_id", String(chat));
  for(const k of Object.keys(extra)) fd.append(k, typeof extra[k] === "object" ? JSON.stringify(extra[k]) : String(extra[k]));
  fd.append(field, new Blob([bytes], { type: mime }), filename);
  try{ const r = await xfetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, { method: "POST", body: fd }); return await r.json(); }
  catch(e){ return { ok: false, description: String(e) }; }
}
const fileSafe = s => pdfText(s).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "hisobot";

/* ——— Grafik rasmlar (QuickChart, Chart.js 4) ——— */
// Grafik matnlari (sarlavha, yorliqlar) yangi alifboda; kod satrlari tegilmaydi
function chartNew(v, key){ if(typeof v === "string") return /^(text|label|labels|title)$/.test(key || "") ? toNewW(v) : v; if(Array.isArray(v)) return v.map(x => chartNew(x, key === "labels" || key === "text" ? key : "")); if(v && typeof v === "object"){ const o = {}; for(const k of Object.keys(v)) o[k] = chartNew(v[k], k); return o; } return v; }
async function chartPng(env, chart, w = 1000, h = 620){
  if(chart && typeof chart === "object") chart = chartNew(chart);
  if(env.__chart) return env.__chart(chart);
  const r = await xfetch("https://quickchart.io/chart", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ version: "4", width: w, height: h, devicePixelRatio: 2, backgroundColor: "#0f1b4d", format: "png", chart }) });
  if(!r.ok){ let t = ""; try{ t = (await r.text()).slice(0, 160); }catch(e){} throw new Error("chart " + r.status + " " + t); }
  const ct = r.headers.get("content-type") || ""; if(!/image/.test(ct)) throw new Error("chart: rasm emas (" + ct + ")");
  return new Uint8Array(await r.arrayBuffer());
}
const CH_FONT = { color: "#e0e7ff", font: { size: 15, family: "sans-serif" } };
function chartBase(title, sub){
  return { responsive: false, layout: { padding: 18 },
    plugins: { title: { display: true, text: title, color: "#ffffff", font: { size: 26, weight: "bold" }, padding: { bottom: 4 } },
      subtitle: { display: !!sub, text: sub || "", color: "#a5b4fc", font: { size: 16 }, padding: { bottom: 14 } },
      legend: { labels: CH_FONT } } };
}
async function sendStatsChart(env, V, period){
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "upload_photo" });
  const S = await buildStats(env, V, period);
  const chart = { type: "bar", data: { labels: S.series.map(x => x.d), datasets: [
      { type: "bar", label: "Testlar", data: S.series.map(x => x.tests), backgroundColor: "#f59e0b", borderRadius: 6, yAxisID: "y", order: 2 },
      { type: "line", label: "Faol o'quvchilar", data: S.series.map(x => x.act), borderColor: "#60a5fa", backgroundColor: "#60a5fa", borderWidth: 4, pointRadius: 5, tension: 0.35, yAxisID: "y", order: 1 },
      { type: "line", label: "O'rtacha %", data: S.series.map(x => x.tests ? x.avg : null), borderColor: "#34d399", backgroundColor: "#34d399", borderWidth: 3, borderDash: [6, 5], pointRadius: 4, tension: 0.35, yAxisID: "y1", spanGaps: true, order: 0 } ] },
    options: Object.assign(chartBase(BRAND_SHORT + " · Kunlik faollik", `${S.scope} · ${S.series.length} kun · ${S.cur.tests} test · o'rtacha ${S.cur.has ? S.cur.avg + "%" : "—"}`), {
      scales: { x: { ticks: CH_FONT, grid: { color: "rgba(255,255,255,0.06)" } },
        y: { beginAtZero: true, ticks: Object.assign({ precision: 0 }, CH_FONT), grid: { color: "rgba(255,255,255,0.10)" }, title: { display: true, text: "soni", color: "#c7d2fe" } },
        y1: { position: "right", min: 0, max: 100, ticks: CH_FONT, grid: { display: false }, title: { display: true, text: "%", color: "#c7d2fe" } } } }) };
  let png; try{ png = await chartPng(env, chart); }catch(e){ return send(env, V.chat, "⚠️ Grafik xizmati hozir javob bermadi. 📄 PDF yoki 📱 panelni ishlating."); }
  const cap = `📈 <b>Faollik grafigi</b> · ${PERIOD_LONG[period]}\n🔥 Faol: <b>${S.cur.act}</b>/${S.students} · 📝 ${S.cur.tests} test · 🎯 ${S.cur.has ? S.cur.avg + "%" : "—"}\n💳 ✅ ${S.paid} · ⛔ ${S.unpaid}${S.free ? " · 🎁 " + S.free : ""}`;
  return tgUpload(env, "sendPhoto", V.chat, "photo", png, "faollik.png", "image/png", { caption: cap, parse_mode: "HTML", reply_markup: { inline_keyboard: [[B("📄 PDF hisobot", "stp:" + period)]] } });
}
async function sendRatingChart(env, V, gid, period){
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "upload_photo" });
  const R = await buildRating(env, V, gid === "me" ? null : gid, period); if(!R) return;
  const rows = R.rows.filter(r => r.p > 0).slice(0, 10);
  if(!rows.length) return send(env, V.chat, "Bu davrda hali ball yo'q — rasm uchun ma'lumot yetarli emas.");
  const colors = rows.map((r, i) => i === R.meIdx ? "#34d399" : r.rank === 1 ? "#fbbf24" : r.rank === 2 ? "#cbd5e1" : r.rank === 3 ? "#d97706" : "#6366f1");
  const chart = { type: "bar", data: { labels: rows.map(r => r.rank + ". " + (r.name.length > 18 ? r.name.slice(0, 17) + "…" : r.name)),
      datasets: [{ label: "Ball", data: rows.map(r => r.p), backgroundColor: colors, borderRadius: 8, barThickness: 34 }] },
    options: Object.assign(chartBase("Reyting · " + R.title, PERIOD_LONG[period] + " · TOP " + rows.length), { indexAxis: "y",
      plugins: Object.assign(chartBase("Reyting · " + R.title, PERIOD_LONG[period] + " · TOP " + rows.length).plugins, { legend: { display: false } }),
      scales: { x: { beginAtZero: true, ticks: CH_FONT, grid: { color: "rgba(255,255,255,0.10)" } }, y: { ticks: { color: "#ffffff", font: { size: 17, weight: "bold" } }, grid: { display: false } } } }) };
  let png; try{ png = await chartPng(env, chart, 1000, 140 + rows.length * 56); }catch(e){ return send(env, V.chat, "⚠️ Grafik xizmati hozir javob bermadi. 📄 PDF yoki 📱 panelni ishlating."); }
  const me = R.meIdx >= 0 ? `\n📍 Siz: ${R.rows[R.meIdx].rank}-o'rin · ${R.rows[R.meIdx].p} ball` : "";
  return tgUpload(env, "sendPhoto", V.chat, "photo", png, "reyting.png", "image/png", { caption: `🏆 <b>${esc(R.title)}</b> · ${PERIOD_LONG[period]}${me}`, parse_mode: "HTML" });
}

/* ═══════════════════ PDF (kutubxonasiz, A4) ═══════════════════ */
const CYR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"j",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"x",ц:"ts",ч:"ch",ш:"sh",щ:"sh",ъ:"'",ы:"i",ь:"",э:"e",ю:"yu",я:"ya",ў:"o'",қ:"q",ғ:"g'",ҳ:"h",і:"i",ї:"yi",є:"ye" };
const CP1252 = { 0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2022:0x95,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F };
function pdfText(s){
  let out = "";
  for(const ch of toOldW(s).replace(/[ʻʼ‘’`´]/g, "'").replace(/[“”«»„]/g, '"').replace(/[−–—]/g, "-")){
    const lo = ch.toLowerCase();
    if(CYR[lo] !== undefined){ const t = CYR[lo]; out += ch !== lo && t ? t[0].toUpperCase() + t.slice(1) : t; continue; }
    const c = ch.codePointAt(0);
    if((c >= 32 && c <= 126) || (c >= 160 && c <= 255)) out += String.fromCharCode(c);
    else if(CP1252[c]) out += String.fromCharCode(CP1252[c]);
  }
  return out.replace(/\s+/g, " ");
}
class PDF {
  constructor(){ this.W = 595.28; this.H = 841.89; this.pages = []; this.newPage(); }
  newPage(){ this.c = []; this.pages.push(this.c); return this; }
  static n(v){ return (Math.round(v * 100) / 100).toString(); }
  col(hex){ const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(" "); }
  rect(x, y, w, h, fill, r = 0){
    const N = PDF.n, X = x, Y = this.H - y - h;
    if(!r){ this.c.push(`${this.col(fill)} rg ${N(X)} ${N(Y)} ${N(w)} ${N(h)} re f`); return; }
    r = Math.min(r, w / 2, h / 2); const k = r * 0.5523;
    this.c.push(`${this.col(fill)} rg ${N(X + r)} ${N(Y)} m ${N(X + w - r)} ${N(Y)} l ${N(X + w - r + k)} ${N(Y)} ${N(X + w)} ${N(Y + r - k)} ${N(X + w)} ${N(Y + r)} c ` +
      `${N(X + w)} ${N(Y + h - r)} l ${N(X + w)} ${N(Y + h - r + k)} ${N(X + w - r + k)} ${N(Y + h)} ${N(X + w - r)} ${N(Y + h)} c ${N(X + r)} ${N(Y + h)} l ` +
      `${N(X + r - k)} ${N(Y + h)} ${N(X)} ${N(Y + h - r + k)} ${N(X)} ${N(Y + h - r)} c ${N(X)} ${N(Y + r)} l ${N(X)} ${N(Y + r - k)} ${N(X + r - k)} ${N(Y)} ${N(X + r)} ${N(Y)} c f`);
  }
  circle(cx, cy, r, fill){ this.rect(cx - r, cy - r, 2 * r, 2 * r, fill, r); }
  poly(pts, fill){ const N = PDF.n; this.c.push(`${this.col(fill)} rg ` + pts.map((p, i) => `${N(p[0])} ${N(this.H - p[1])} ${i ? "l" : "m"}`).join(" ") + " h f"); }
  line(x1, y1, x2, y2, stroke, lw = 0.6, dash){ const N = PDF.n; this.c.push(`${this.col(stroke)} RG ${lw} w ${dash ? "[" + dash + "] 0 d" : "[] 0 d"} ${N(x1)} ${N(this.H - y1)} m ${N(x2)} ${N(this.H - y2)} l S`); }
  tw(t, size, bold){ const tb = bold ? PDFW_B : PDFW_R; let w = 0; for(let i = 0; i < t.length; i++) w += tb[t.charCodeAt(i) - 32] || 556; return w * size / 1000; }
  text(x, y, s, o = {}){
    const size = o.size || 10, bold = !!o.bold; let t = pdfText(s);
    if(o.max && this.tw(t, size, bold) > o.max){ while(t.length > 1 && this.tw(t + "...", size, bold) > o.max) t = t.slice(0, -1); t = t.trimEnd() + "..."; }
    const w = this.tw(t, size, bold); if(o.align === "right") x -= w; else if(o.align === "center") x -= w / 2;
    this.c.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${this.col(o.color || "#0f172a")} rg ${PDF.n(x)} ${PDF.n(this.H - y)} Td (${t.replace(/[\\()]/g, "\\$&")}) Tj ET`);
    return w;
  }
  bytes(){
    const objs = []; const add = s => { objs.push(s); return objs.length; };
    add("<< /Type /Catalog /Pages 2 0 R >>"); add("");
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = [];
    for(const c of this.pages){
      const st = c.join("\n");
      const cid = add(`<< /Length ${st.length} >>\nstream\n${st}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`));
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") +
      `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title (MS Ona tili hisobot) /Producer (MS Ona tili bot) >> >>\nstartxref\n${xr}\n%%EOF`;
    const b = new Uint8Array(out.length); for(let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255; return b;
  }
}
const PC = { navy: "#1d2b5a", navy2: "#2c3f80", amber: "#e8b23a", red: "#ef4444", green: "#10b981", blue: "#3b82f6", slate: "#64748b", light: "#f1f5f9", line: "#e2e8f0", ink: "#0f172a", gold: "#fbbf24", silver: "#94a3b8", bronze: "#d97706" };
function pdfHeader(P, title, sub, right){
  P.rect(0, 0, P.W, 92, PC.navy);
  // "Ilm yulduzi" logotipi: oltin 8 qirrali yulduz, ichida "MS"
  const star = []; for(let i = 0; i < 16; i++){ const r = i % 2 ? 19.5 : 27, a = -Math.PI / 2 + i * Math.PI / 8; star.push([58 + r * Math.cos(a), 46 + r * Math.sin(a)]); }
  P.poly(star, PC.amber); P.circle(58, 46, 15, PC.navy); P.text(58, 50.5, "MS", { size: 12, bold: true, color: "#ffffff", align: "center" });
  P.text(94, 42, "MS ONA TILI", { size: 20, bold: true, color: "#ffffff" });
  P.text(94, 64, title, { size: 12, color: "#c7d2fe" });
  P.text(P.W - 36, 42, sub, { size: 11, bold: true, color: "#ffffff", align: "right" });
  P.text(P.W - 36, 62, right, { size: 9, color: "#a5b4fc", align: "right" });
  P.rect(0, 92, P.W, 4, PC.amber);
}
let PDF_FOOT = "";
async function pdfFoot(env){ try{ PDF_FOOT = siteUrl(env).replace(/^https?:\/\//, "") + " · @" + await botUsername(env); }catch(e){ PDF_FOOT = ""; } }
function pdfFooters(P){
  const n = P.pages.length;
  P.pages.forEach((c, i) => { const keep = P.c; P.c = c;
    P.line(36, P.H - 34, P.W - 36, P.H - 34, PC.line, 0.6);
    P.text(36, P.H - 20, BRAND + (PDF_FOOT ? " · " + PDF_FOOT : ""), { size: 8, color: PC.slate });
    P.text(P.W - 36, P.H - 20, `Bet ${i + 1} / ${n}`, { size: 8, color: PC.slate, align: "right" });
    P.c = keep; });
}
function pdfCard(P, x, y, w, h, label, value, sub, accent, subColor){
  P.rect(x, y, w, h, PC.light, 8); P.rect(x, y + 10, 4, h - 20, accent, 2);
  P.text(x + 14, y + 20, label, { size: 8.5, color: PC.slate, max: w - 20 });
  P.text(x + 14, y + 46, value, { size: 20, bold: true, color: PC.ink, max: w - 20 });
  if(sub) P.text(x + 14, y + 62, sub, { size: 8, bold: true, color: subColor || PC.slate, max: w - 20 });
}
const dltPdf = (c, p, suf = "") => p == null ? "" : c === p ? "= o'zgarishsiz" : (c > p ? "+" : "-") + Math.abs(c - p) + suf + " oldingiga nisbatan";
const dltCol = (c, p) => p == null || c === p ? PC.slate : c > p ? PC.green : PC.red;

function statsPdf(S){
  const P = new PDF(); const M = 36, CW = P.W - 2 * M;
  pdfHeader(P, `Statistika hisobot · ${S.scope}`, PERIOD_LONG[S.period], rangeText(S) + " · yaratildi " + fmtDate(Date.now()) + " " + tzNow().d.toISOString().slice(11, 16));
  let y = 112; const cw = (CW - 3 * 10) / 4;
  P.text(M, y + 4, "Asosiy ko'rsatkichlar", { size: 12, bold: true, color: PC.navy }); y += 14;
  pdfCard(P, M, y, cw, 72, "O'QUVCHILAR", fmtNum(S.students), S.newU ? `+${S.newU} yangi` : `${S.groupsN} guruh`, PC.blue, S.newU ? PC.green : PC.slate);
  pdfCard(P, M + (cw + 10), y, cw, 72, "FAOL O'QUVCHILAR", `${S.cur.act}  (${pct(S.cur.act, S.students)}%)`, dltPdf(S.cur.act, S.prev && S.prev.act), PC.amber, dltCol(S.cur.act, S.prev && S.prev.act));
  pdfCard(P, M + 2 * (cw + 10), y, cw, 72, "TESTLAR", fmtNum(S.cur.tests), dltPdf(S.cur.tests, S.prev && S.prev.tests), PC.navy2, dltCol(S.cur.tests, S.prev && S.prev.tests));
  pdfCard(P, M + 3 * (cw + 10), y, cw, 72, "O'RTACHA NATIJA", S.cur.has ? S.cur.avg + "%" : "-", S.cur.has && S.prev && S.prev.has ? dltPdf(S.cur.avg, S.prev.avg, "%") : "", PC.green, dltCol(S.cur.avg, S.prev && S.prev.has ? S.prev.avg : null));
  y += 90;
  // To'lovlar: ustun-diagramma
  P.text(M, y + 4, "To'lovlar", { size: 12, bold: true, color: PC.navy });
  P.text(M + CW, y + 4, `Cheklar: ${S.okPays} tasdiqlandi · ${S.pend} kutmoqda`, { size: 9, color: PC.slate, align: "right" }); y += 14;
  const segs = [["To'lagan", S.paid - S.soon, PC.green], ["3 kunda tugaydi", S.soon, PC.amber], ["To'lamagan", S.unpaid, PC.red], ["Bepul", S.free, PC.blue], ["Sinov", S.trial, "#8b5cf6"]].filter(s => s[1] > 0);
  const tot = segs.reduce((q, s) => q + s[1], 0) || 1; let x = M;
  P.rect(M, y, CW, 18, PC.light, 9);
  segs.forEach(s => { const w = CW * s[1] / tot; P.rect(x, y, Math.max(w, 2), 18, s[2], 0); x += w; });
  y += 30; x = M;
  segs.forEach(s => { P.rect(x, y - 7, 9, 9, s[2], 2); x += 13 + P.text(x + 13, y, `${s[0]}: ${s[1]} (${pct(s[1], tot)}%)`, { size: 9, color: PC.ink }) + 18; });
  y += 22;
  // Kunlik faollik grafigi
  P.text(M, y + 4, `Kunlik faollik · ${S.series.length} kun`, { size: 12, bold: true, color: PC.navy });
  P.rect(M + CW - 190, y - 4, 9, 9, PC.amber, 2); P.text(M + CW - 177, y + 4, "Testlar", { size: 8.5 });
  P.rect(M + CW - 120, y - 4, 9, 9, PC.blue, 2); P.text(M + CW - 107, y + 4, "Faol o'quvchilar", { size: 8.5 });
  y += 14;
  const chH = 150, chY = y, n = S.series.length, maxV = Math.max(1, ...S.series.map(s => Math.max(s.tests, s.act)));
  const nice = Math.ceil(maxV / 4) * 4 || 4;
  P.rect(M, chY, CW, chH + 26, "#f8fafc", 8);
  const px = M + 34, pw = CW - 48, py = chY + 12, ph = chH - 18;
  for(let i = 0; i <= 4; i++){ const gy = py + ph - ph * i / 4; P.line(px, gy, px + pw, gy, PC.line, 0.5, i ? "2 2" : null); P.text(px - 6, gy + 3, String(Math.round(nice * i / 4)), { size: 7.5, color: PC.slate, align: "right" }); }
  const bw = pw / n;
  S.series.forEach((s, i) => {
    const h = ph * s.tests / nice; const bx = px + i * bw + bw * 0.18;
    if(h > 0) P.rect(bx, py + ph - h, bw * 0.64, h, PC.amber, Math.min(3, bw * 0.2));
    if(s.tests && n <= 16) P.text(bx + bw * 0.32, py + ph - h - 3, String(s.tests), { size: 7, bold: true, color: "#92400e", align: "center" });
    const step = n > 16 ? 3 : 1;
    if(i % step === 0 || i === n - 1) P.text(px + i * bw + bw / 2, py + ph + 13, s.d, { size: 7, color: PC.slate, align: "center" });
  });
  for(let i = 1; i < n; i++){ const a = S.series[i - 1], b = S.series[i];
    P.line(px + (i - 0.5) * bw, py + ph - ph * a.act / nice, px + (i + 0.5) * bw, py + ph - ph * b.act / nice, PC.blue, 2); }
  S.series.forEach((s, i) => P.circle(px + (i + 0.5) * bw, py + ph - ph * s.act / nice, 2.6, PC.blue));
  y = chY + chH + 44;
  // Guruhlar jadvali
  const cols = [["Guruh", 120], ["Ustoz", 108], ["O'quv.", 44], ["Faol", 58], ["Test", 42], ["O'rtacha", 85], ["To'lov", 66]];
  const head = yy => { P.rect(M, yy, CW, 22, PC.navy, 4); let cx = M + 8; cols.forEach(c => { P.text(cx, yy + 15, c[0], { size: 8.5, bold: true, color: "#ffffff" }); cx += c[1]; }); return yy + 22; };
  if(S.groups.length){
    P.text(M, y + 4, "Guruhlar bo'yicha", { size: 12, bold: true, color: PC.navy }); y = head(y + 12);
    S.groups.forEach((g, i) => {
      if(y > P.H - 70){ P.newPage(); pdfHeader(P, `Statistika hisobot · ${S.scope}`, PERIOD_LONG[S.period], rangeText(S)); y = head(116); }
      if(i % 2) P.rect(M, y, CW, 22, "#f8fafc");
      let cx = M + 8; const vals = [g.name, g.teacher, String(g.n), `${g.act} (${pct(g.act, g.n)}%)`, String(g.tests)];
      vals.forEach((v, k) => { P.text(cx, y + 15, v, { size: 8.5, bold: k === 0, max: cols[k][1] - 8 }); cx += cols[k][1]; });
      if(g.has){ P.rect(cx, y + 8, 46, 7, PC.line, 3); P.rect(cx, y + 8, 46 * g.avg / 100, 7, g.avg >= 80 ? PC.green : g.avg >= 60 ? PC.amber : PC.red, 3); P.text(cx + 52, y + 15, g.avg + "%", { size: 8.5, bold: true }); }
      else P.text(cx, y + 15, "-", { size: 8.5, color: PC.slate });
      cx += cols[5][1];
      P.text(cx, y + 15, `${g.paid} / `, { size: 8.5, color: PC.green, bold: true }); P.text(cx + P.tw(pdfText(`${g.paid} / `), 8.5, true), y + 15, String(g.unpaid), { size: 8.5, color: g.unpaid ? PC.red : PC.slate, bold: true });
      y += 22;
    });
    P.line(M, y, M + CW, y, PC.line); y += 22;
  }
  // Yetakchilar va qiyin mavzular
  if(y > P.H - 190){ P.newPage(); pdfHeader(P, `Statistika hisobot · ${S.scope}`, PERIOD_LONG[S.period], rangeText(S)); y = 116; }
  const half = (CW - 12) / 2, by = y;
  P.rect(M, by, half, 150, PC.light, 8); P.text(M + 14, by + 22, "Yetakchilar", { size: 11, bold: true, color: PC.navy });
  (S.top.length ? S.top : []).forEach((t, i) => { const ry = by + 44 + i * 21;
    P.circle(M + 22, ry - 3, 8, [PC.gold, PC.silver, PC.bronze][i] || PC.navy2); P.text(M + 22, ry, String(i + 1), { size: 8, bold: true, color: "#ffffff", align: "center" });
    P.text(M + 36, ry, t.name, { size: 9, bold: true, max: half - 100 }); P.text(M + half - 14, ry, t.p + " ball", { size: 9, bold: true, color: PC.navy2, align: "right" }); });
  if(!S.top.length) P.text(M + 14, by + 48, "Bu davrda hali ball yo'q", { size: 9, color: PC.slate });
  const hx = M + half + 12;
  P.rect(hx, by, half, 150, PC.light, 8); P.text(hx + 14, by + 22, "Qiyin mavzular (eng past o'rtacha)", { size: 11, bold: true, color: PC.navy });
  S.hard.forEach((h, i) => { const ry = by + 44 + i * 21;
    P.text(hx + 14, ry, h.label, { size: 9, max: 100 }); P.rect(hx + 118, ry - 7, half - 170, 7, PC.line, 3); P.rect(hx + 118, ry - 7, (half - 170) * h.p / 100, 7, h.p >= 60 ? PC.amber : PC.red, 3);
    P.text(hx + half - 14, ry, h.p + "%", { size: 9, bold: true, align: "right" }); });
  if(!S.hard.length) P.text(hx + 14, by + 48, "Ma'lumot yetarli emas", { size: 9, color: PC.slate });
  y = by + 166;
  P.text(M, y, `Botga ulangan: ${S.linked}/${S.students} o'quvchi · ${S.parents} ota-ona` + (S.ai ? ` · AI so'rovlari (bugun): ${S.ai}` : ""), { size: 9, color: PC.slate });
  pdfFooters(P); return P.bytes();
}
function ratingPdf(R){
  const P = new PDF(); const M = 36, CW = P.W - 2 * M;
  const hdr = () => pdfHeader(P, "Reyting · " + R.title, PERIOD_LONG[R.period], `${R.rows.length} o'quvchi · ${fmtDate(Date.now())}`);
  hdr(); let y = 116;
  const top = R.rows.filter(r => r.p > 0).slice(0, 3);
  if(top.length){
    P.text(M, y + 4, "G'oliblar", { size: 12, bold: true, color: PC.navy }); y += 16;
    const pw = 150, gap = 16, cx0 = M + (CW - 3 * pw - 2 * gap) / 2;
    const slots = [[top[1], 1, 16, PC.silver], [top[0], 0, 0, PC.gold], [top[2], 2, 28, PC.bronze]];
    slots.forEach(([r, k, dy], si) => { if(!r) return; const x = cx0 + si * (pw + gap), yy = y + dy, h = 130 - dy;
      P.rect(x, yy, pw, h, k === 0 ? "#fffbeb" : PC.light, 10); P.rect(x, yy, pw, 6, [PC.gold, PC.silver, PC.bronze][k], 3);
      P.circle(x + pw / 2, yy + 32, 17, [PC.gold, PC.silver, PC.bronze][k]); P.text(x + pw / 2, yy + 38, String(r.rank), { size: 15, bold: true, color: "#ffffff", align: "center" });
      P.text(x + pw / 2, yy + 66, r.name, { size: 10.5, bold: true, align: "center", max: pw - 14 });
      P.text(x + pw / 2, yy + 86, r.p + " ball", { size: 13, bold: true, color: PC.navy2, align: "center" });
      if(h > 108) P.text(x + pw / 2, yy + 104, `${r.tests} test${r.has ? " · " + r.avg + "%" : ""}`, { size: 8.5, color: PC.slate, align: "center" }); });
    y += 148;
  }
  const cols = [["#", 30], ["Ism", 170], R.multiGroup ? ["Guruh", 110] : null, ["Ball", 60], ["Testlar", 55], ["O'rtacha", CW - 30 - 170 - (R.multiGroup ? 110 : 0) - 60 - 55]].filter(Boolean);
  const head = yy => { P.rect(M, yy, CW, 22, PC.navy, 4); let cx = M + 8; cols.forEach(c => { P.text(cx, yy + 15, c[0], { size: 8.5, bold: true, color: "#ffffff" }); cx += c[1]; }); return yy + 22; };
  P.text(M, y + 4, "To'liq ro'yxat", { size: 12, bold: true, color: PC.navy }); y = head(y + 12);
  const maxP = Math.max(1, ...R.rows.map(r => r.p));
  R.rows.forEach((r, i) => {
    if(y > P.H - 60){ P.newPage(); hdr(); y = head(116); }
    P.rect(M, y, CW, 21, i === R.meIdx ? "#dcfce7" : r.rank <= 3 && r.p ? "#fffbeb" : i % 2 ? "#f8fafc" : "#ffffff");
    let cx = M + 8;
    if(r.rank <= 3 && r.p){ P.circle(cx + 6, y + 10.5, 7, [PC.gold, PC.silver, PC.bronze][r.rank - 1]); P.text(cx + 6, y + 14, String(r.rank), { size: 8, bold: true, color: "#ffffff", align: "center" }); }
    else P.text(cx, y + 14, String(r.rank), { size: 9, color: PC.slate });
    cx += cols[0][1];
    P.text(cx, y + 14, r.name, { size: 9, bold: r.rank <= 3 || i === R.meIdx, max: 162 }); cx += 170;
    if(R.multiGroup){ P.text(cx, y + 14, r.group, { size: 8.5, color: PC.slate, max: 102 }); cx += 110; }
    P.rect(cx, y + 6, 26, 9, PC.line, 3); P.rect(cx, y + 6, 26 * r.p / maxP, 9, PC.navy2, 3);
    P.text(cx + 30, y + 14, String(r.p), { size: 9, bold: true }); cx += 60;
    P.text(cx, y + 14, String(r.tests), { size: 9 }); cx += 55;
    if(r.has){ P.rect(cx, y + 7, 60, 7, PC.line, 3); P.rect(cx, y + 7, 60 * r.avg / 100, 7, r.avg >= 80 ? PC.green : r.avg >= 60 ? PC.amber : PC.red, 3); P.text(cx + 66, y + 14, r.avg + "%", { size: 9, bold: true }); }
    else P.text(cx, y + 14, "-", { size: 9, color: PC.slate });
    y += 21;
  });
  if(!R.rows.length){ P.text(M, y + 20, "Ro'yxat bo'sh", { size: 10, color: PC.slate }); }
  pdfFooters(P); return P.bytes();
}
async function sendStatsPdf(env, V, period){
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "upload_document" });
  const S = await buildStats(env, V, period); await pdfFoot(env); const b = statsPdf(S);
  return tgUpload(env, "sendDocument", V.chat, "document", b, `MS_Statistika_${PERIOD_NAME[period]}_${dayKey()}.pdf`, "application/pdf",
    { caption: `📄 <b>Statistika hisoboti</b> · ${PERIOD_LONG[period]}\n${esc(S.scope)} · ${rangeText(S)}`, parse_mode: "HTML" });
}
async function sendRatingPdf(env, V, gid, period){
  await tg(env, "sendChatAction", { chat_id: V.chat, action: "upload_document" });
  const R = await buildRating(env, V, gid === "me" ? null : gid, period); if(!R) return; await pdfFoot(env);
  return tgUpload(env, "sendDocument", V.chat, "document", ratingPdf(R), `MS_Reyting_${fileSafe(R.title)}_${PERIOD_NAME[period]}.pdf`, "application/pdf",
    { caption: `📄 <b>Reyting</b> · ${esc(R.title)} · ${PERIOD_LONG[period]}`, parse_mode: "HTML" });
}

/* ═══════════════════ Telegram Mini App: interaktiv panel (/tg/app) ═══════════════════ */
async function hmacSha256(keyBytes, msg){
  const k = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, typeof msg === "string" ? new TextEncoder().encode(msg) : msg));
}
// Telegram initData imzosini tekshirish → foydalanuvchi id (= shaxsiy chat id)
async function verifyInitData(env, initData){
  if(env.__initUser) return env.__initUser(initData);
  if(!initData || !env.TG_TOKEN) return null;
  const p = new URLSearchParams(initData); const hash = p.get("hash"); if(!hash) return null; p.delete("hash");
  const dcs = [...p.entries()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(([k, v]) => k + "=" + v).join("\n");
  const secret = await hmacSha256(new TextEncoder().encode("WebAppData"), env.TG_TOKEN);
  const h = [...await hmacSha256(secret, dcs)].map(b => b.toString(16).padStart(2, "0")).join("");
  if(h !== hash) return null;
  if(Date.now() / 1000 - (+p.get("auth_date") || 0) > 86400) return null;
  try{ return JSON.parse(p.get("user")).id; }catch(e){ return null; }
}
async function myView(env, V, uid){
  const D = await ctxData(env, { results: true, board: true });
  const u = D.U[uid]; if(!u) throw new Error("O'quvchi topilmadi");
  const g = D.G[D.gidOf(u)]; const pass = +(g && g.pass) || BOT.PASS_DEFAULT;
  const s = studentStats(uid, D), w = studentStats(uid, D, Date.now() - 7 * DAYMS);
  const rk = g ? ranking(D.members(g.id).map(x => x.id), D, "w") : []; const pl = rk.findIndex(x => x.id === uid);
  const st = (await DB.get(env, "tgstats/" + uid)) || {};
  const live = st.last === dayKey() || st.last === dayKey(Date.now() - DAYMS) ? st.streak || 0 : 0;
  return {
    name: userName(u), group: groupName(g), pay: payLine(payInfo(u, D)), pass,
    n: s.n, avg: s.avg, wn: w.n, points: boardPoints(uid, D), weekPoints: boardPoints(uid, D, Date.now() - 7 * DAYMS),
    place: pl >= 0 ? { rank: pl + 1, of: rk.length } : null, streak: live,
    prog: s.all.slice(-20).map(a => ({ d: a.at ? fmtShort(a.at) : "", p: pct(a.score, a.total), t: testTitle(a) })),
    weak: weakTopics(s.all, pass, 5).map(x => ({ label: lessonLabel(x.t), p: x.p })),
    last: s.all.slice(-6).reverse().map(a => ({ t: testTitle(a), d: a.at ? fmtDate(a.at) : "", s: a.score, tt: a.total, p: pct(a.score, a.total) }))
  };
}
async function handleAppApi(req, env){
  SUB = 0;
  let body; try{ body = await req.json(); }catch(e){ return json({ error: "So'rov noto'g'ri" }, 400); }
  const tgId = await verifyInitData(env, body.initData);
  if(!tgId) return json({ error: "Panelni bot ichidagi tugma orqali qayta oching." }, 401);
  const C = await getChat(env, tgId); const V = await viewerOf(env, tgId, C);
  if(V.role === "guest") return json({ error: "Avval botda login va parol bilan kiring." }, 403);
  const D = await ctxData(env);
  const staff = ["admin", "subadmin", "teacher", "center"].includes(V.role);
  const per = ["d", "w", "m", "a"].includes(body.period) ? body.period : "w";
  const kid = V.role === "parent" ? ((V.C.kids || []).includes(body.kid) ? body.kid : (V.C.kids || [])[0]) : null;
  switch(body.action){
    case "init": return json({
      role: V.role, roleName: ROLE_NAME[V.role].replace(/^\S+\s/, ""), name: V.user ? userName(V.user) : (V.C.name || ""),
      groups: staff ? visibleGroups(V, D).map(g => ({ id: g.id, name: groupName(g) })) : [],
      kids: V.role === "parent" ? (V.C.kids || []).filter(k => D.U[k]).map(k => ({ id: k, name: userName(D.U[k]) })) : []
    });
    case "stats":
      if(!staff) return json({ error: "Ruxsat yo'q" }, 403);
      return json(await buildStats(env, V, ["d", "w", "m"].includes(per) ? per : "w"));
    case "rating": {
      if(await isLocked(env, V)) return json({ error: "🔒 Obuna muddati tugagan. Botda 💳 To'lov orqali chek yuboring." }, 403);
      const R = await buildRating(env, V, V.role === "parent" ? kid : (body.gid || "all"), per);
      if(!R) return json({ error: "Bu guruh sizga ko'rinmaydi" }, 403);
      return json(R);
    }
    case "me":
      if(V.role === "student"){ if(await isLocked(env, V)) return json({ locked: true, pay: payLine(payInfo(V.user, D)) }); return json(await myView(env, V, V.uid)); }
      if(V.role === "parent" && kid) return json(await myView(env, V, kid));
      return json({ error: "Ruxsat yo'q" }, 403);
    case "pdf": {
      if(body.kind === "stats"){ if(!staff) return json({ error: "Ruxsat yo'q" }, 403); await sendStatsPdf(env, V, ["d", "w", "m"].includes(per) ? per : "w"); }
      else { if(await isLocked(env, V)) return json({ error: "🔒 Obuna muddati tugagan" }, 403); await sendRatingPdf(env, V, V.role === "parent" ? kid : (body.gid || "all"), per); }
      return json({ ok: true });
    }
  }
  return json({ error: "Noma'lum amal" }, 400);
}
const appPage = () => new Response(APP_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
async function sendPanelButton(env, V){
  return send(env, V.chat, "📱 <b>Interaktiv panel</b>\n\nStatistika, grafiklar, reyting (qidiruv bilan) va PDF hisobot — hammasi bitta oynada. Telegramdan chiqmasdan ochiladi 👇",
    ik([[{ text: "📱 Panelni ochish", web_app: { url: panelUrl(env) } }]]));
}
const APP_HTML = "<!DOCTYPE html>\n<html lang=\"uz\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover\">\n<title>MS Ona tili \u00b7 Panel</title>\n<script src=\"https://telegram.org/js/telegram-web-app.js\"></script>\n<script src=\"https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js\"></script>\n<style>\n:root{\n  --bg: var(--tg-theme-secondary-bg-color, #eef2f9); --card: var(--tg-theme-bg-color, #ffffff);\n  --text: var(--tg-theme-text-color, #0f172a); --hint: var(--tg-theme-hint-color, #64748b);\n  --navy:#14236b; --navy2:#1e3a8a; --amber:#f59e0b; --green:#10b981; --red:#ef4444; --blue:#3b82f6; --violet:#8b5cf6;\n  --line: rgba(100,116,139,.18); --r: 18px;\n}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nbody{margin:0;font:15px/1.4 -apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Inter,sans-serif;background:var(--bg);color:var(--text);padding-bottom:84px}\nheader{background:linear-gradient(135deg,#34478f 0%,#1d2b5a 55%,#101a3a 100%);color:#fff;padding:18px 16px 54px;position:relative;overflow:hidden}\nheader:after{content:\"\";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(232,178,58,.38),transparent 70%)}\n.brand{display:flex;align-items:center;gap:12px;position:relative;z-index:1}\n.brand svg{width:46px;height:46px;flex:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}\n.brand h1{margin:0;font-size:19px;font-weight:800;letter-spacing:.5px}\n.brand p{margin:2px 0 0;font-size:13px;color:#c7d2fe}\n.chips{display:flex;gap:6px;margin-top:16px;position:relative;z-index:1;overflow-x:auto;scrollbar-width:none}\n.chip{border:0;background:rgba(255,255,255,.14);color:#e0e7ff;padding:7px 14px;border-radius:999px;font-weight:600;font-size:13px;white-space:nowrap}\n.chip.on{background:#fff;color:var(--navy)}\nnav{display:flex;gap:6px;margin:-38px 14px 0;background:var(--card);padding:5px;border-radius:16px;box-shadow:0 8px 24px rgba(15,23,42,.12);position:relative;z-index:2}\nnav button{flex:1;border:0;background:none;color:var(--hint);padding:10px 6px;border-radius:12px;font-weight:700;font-size:14px}\nnav button.on{background:linear-gradient(135deg,var(--navy2),var(--navy));color:#fff;box-shadow:0 4px 12px rgba(30,58,138,.35)}\nmain{padding:14px}\n.card{background:var(--card);border-radius:var(--r);padding:16px;margin-bottom:12px;box-shadow:0 1px 3px rgba(15,23,42,.06)}\n.card h3{margin:0 0 12px;font-size:15px;display:flex;align-items:center;gap:8px}\n.card h3 small{margin-left:auto;font-weight:500;color:var(--hint);font-size:12px}\n.kpis{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}\n.kpi{background:var(--card);border-radius:var(--r);padding:14px;position:relative;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,.06)}\n.kpi:before{content:\"\";position:absolute;left:0;top:14px;bottom:14px;width:4px;border-radius:0 4px 4px 0;background:var(--c,var(--blue))}\n.kpi .l{font-size:12px;color:var(--hint);font-weight:600}\n.kpi .v{font-size:26px;font-weight:800;margin-top:2px;letter-spacing:-.5px}\n.kpi .v small{font-size:13px;color:var(--hint);font-weight:600}\n.d{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:999px;margin-top:4px}\n.d.up{background:rgba(16,185,129,.14);color:#059669}.d.dn{background:rgba(239,68,68,.12);color:#dc2626}.d.eq{background:var(--line);color:var(--hint)}\n.stack{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--line)}\n.stack i{display:block;height:100%}\n.legend{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:10px;font-size:12.5px}\n.legend b{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}\n.row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}\n.row:first-of-type{border-top:0}\n.row .n{flex:1;min-width:0}\n.row .n b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .n span{font-size:12px;color:var(--hint)}\n.bar{height:7px;background:var(--line);border-radius:9px;overflow:hidden;margin-top:6px}\n.bar i{display:block;height:100%;border-radius:9px}\n.pill{font-weight:800;font-size:14px;white-space:nowrap}\n.rk{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;background:var(--line);color:var(--hint);flex:none}\n.rk.g1{background:linear-gradient(135deg,#fde68a,#f59e0b);color:#78350f}.rk.g2{background:linear-gradient(135deg,#f1f5f9,#94a3b8);color:#1e293b}.rk.g3{background:linear-gradient(135deg,#fed7aa,#d97706);color:#fff}\n.me{background:rgba(16,185,129,.10);border-radius:12px;padding-left:8px;padding-right:8px;margin:0 -8px}\n.podium{display:flex;align-items:flex-end;justify-content:center;gap:10px;padding:8px 0 4px}\n.pod{flex:1;max-width:120px;text-align:center}\n.pod .av{width:54px;height:54px;border-radius:50%;margin:0 auto 6px;display:grid;place-items:center;font-size:22px;font-weight:800;color:#fff;box-shadow:0 6px 16px rgba(0,0,0,.18)}\n.pod .nm{font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.pod .pt{font-weight:800;color:var(--navy2);font-size:15px}\n.pod .st{margin-top:8px;border-radius:12px 12px 4px 4px;color:#fff;font-weight:800;font-size:22px;display:grid;place-items:center}\n.sel{width:100%;padding:11px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--text);font-size:15px;font-weight:600;margin-bottom:10px}\n.search{width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-size:14px;margin-bottom:6px}\n.hero{background:linear-gradient(135deg,#1e3a8a,#14236b);color:#fff;border-radius:var(--r);padding:18px;margin-bottom:12px;display:flex;gap:14px;align-items:center}\n.hero .big{font-size:34px;font-weight:800;line-height:1}\n.hero .lbl{font-size:12px;color:#c7d2fe;font-weight:600}\n.hero .sep{width:1px;align-self:stretch;background:rgba(255,255,255,.18)}\n.tag{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;background:var(--line)}\n.empty{color:var(--hint);text-align:center;padding:18px 0;font-size:14px}\n.foot{position:fixed;left:0;right:0;bottom:0;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(transparent,var(--bg) 30%)}\n.btn{width:100%;border:0;border-radius:14px;padding:14px;font-size:15px;font-weight:800;color:#fff;background:linear-gradient(135deg,#f59e0b,#ea580c);box-shadow:0 8px 20px rgba(234,88,12,.35)}\n.btn:disabled{opacity:.6}\n.skel{height:90px;border-radius:var(--r);background:linear-gradient(90deg,var(--card),var(--bg),var(--card));background-size:200% 100%;animation:sk 1.2s infinite;margin-bottom:12px}\n@keyframes sk{to{background-position:-200% 0}}\n.fade{animation:fd .35s ease}@keyframes fd{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}\ncanvas{max-width:100%}\n.lock{text-align:center;padding:30px 10px}.lock div{font-size:54px}\n</style>\n</head>\n<body>\n<header>\n  <div class=\"brand\">\n    <svg viewBox=\"0 0 80 80\"><rect width=\"80\" height=\"80\" rx=\"20\" fill=\"#1d2b5a\"/><polygon points=\"40,6 50.33,15.06 64.04,15.96 64.94,29.67 74,40 64.94,50.33 64.04,64.04 50.33,64.94 40,74 29.67,64.94 15.96,64.04 15.06,50.33 6,40 15.06,29.67 15.96,15.96 29.67,15.06\" fill=\"#e8b23a\"/><circle cx=\"40\" cy=\"40\" r=\"20\" fill=\"#1d2b5a\"/><text x=\"40\" y=\"46.5\" text-anchor=\"middle\" font-family=\"Arial,Helvetica,sans-serif\" font-weight=\"800\" font-size=\"17\" fill=\"#fff\">MS</text></svg>\n    <div><h1>MS ONA TILI</h1><p id=\"who\">Yuklanmoqda\u2026</p></div>\n  </div>\n  <div class=\"chips\" id=\"periods\"></div>\n</header>\n<nav id=\"tabs\"></nav>\n<main id=\"main\"><div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\" style=\"height:220px\"></div></main>\n<div class=\"foot\" id=\"foot\" style=\"display:none\"><button class=\"btn\" id=\"pdfBtn\">\ud83d\udcc4 PDF hisobotni chatga yuborish</button></div>\n<script>\nconst tg = window.Telegram && Telegram.WebApp; if(tg){ tg.ready(); tg.expand(); try{ tg.setHeaderColor(\"#1d2b5a\"); tg.setBackgroundColor(getComputedStyle(document.body).backgroundColor); }catch(e){} }\nconst Q = new URLSearchParams(location.search);\nconst S = { tab: Q.get(\"v\") || \"\", period: Q.get(\"p\") || \"w\", gid: Q.get(\"g\") || \"\", kid: \"\", init: null, charts: [] };\nconst $ = id => document.getElementById(id);\nconst esc = s => String(s == null ? \"\" : s).replace(/[&<>\"]/g, c => ({ \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\" }[c]));\nconst PN = { d: \"Bugun\", w: \"Hafta\", m: \"Oy\", a: \"Umumiy\" };\nconst haptic = t => { try{ tg.HapticFeedback.impactOccurred(t || \"light\"); }catch(e){} };\nasync function api(action, extra){\n  const r = await fetch(\"/api/tg/app\", { method: \"POST\", headers: { \"content-type\": \"application/json\" }, body: JSON.stringify(Object.assign({ initData: tg ? tg.initData : \"\", action }, extra || {})) });\n  const j = await r.json().catch(() => ({ error: \"Javob o'qilmadi\" })); if(!r.ok || j.error) throw new Error(j.error || (\"Xato \" + r.status)); return j;\n}\nconst delta = (c, p, suf) => { if(p == null) return \"\"; const d = c - p; return d === 0 ? '<span class=\"d eq\">= o\\'zgarishsiz</span>' : `<span class=\"d ${d > 0 ? \"up\" : \"dn\"}\">${d > 0 ? \"\u25b2 +\" : \"\u25bc \u2212\"}${Math.abs(d)}${suf || \"\"}</span>`; };\nconst col = p => p >= 80 ? \"var(--green)\" : p >= 60 ? \"var(--amber)\" : \"var(--red)\";\nconst medalCls = r => r <= 3 ? \"g\" + r : \"\";\nfunction killCharts(){ S.charts.forEach(c => c.destroy()); S.charts = []; }\nfunction periodsUI(list){\n  $(\"periods\").innerHTML = list.map(p => `<button class=\"chip ${p === S.period ? \"on\" : \"\"}\" data-p=\"${p}\">${PN[p]}</button>`).join(\"\");\n  $(\"periods\").querySelectorAll(\".chip\").forEach(b => b.onclick = () => { haptic(); S.period = b.dataset.p; render(); });\n}\nfunction tabsUI(){\n  const r = S.init.role, staff = [\"admin\", \"subadmin\", \"teacher\", \"center\"].includes(r);\n  const tabs = staff ? [[\"stats\", \"\ud83d\udcca Statistika\"], [\"rating\", \"\ud83c\udfc6 Reyting\"]] : [[\"me\", r === \"parent\" ? \"\ud83d\udc64 Farzandim\" : \"\ud83d\udc64 Men\"], [\"rating\", \"\ud83c\udfc6 Reyting\"]];\n  if(!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];\n  $(\"tabs\").innerHTML = tabs.map(t => `<button class=\"${t[0] === S.tab ? \"on\" : \"\"}\" data-t=\"${t[0]}\">${t[1]}</button>`).join(\"\");\n  $(\"tabs\").querySelectorAll(\"button\").forEach(b => b.onclick = () => { haptic(); S.tab = b.dataset.t; tabsUI(); render(); });\n}\nfunction loading(){ killCharts(); $(\"main\").innerHTML = '<div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\" style=\"height:220px\"></div>'; }\nfunction fail(e){ $(\"main\").innerHTML = `<div class=\"card empty\">\u26a0\ufe0f ${esc(e.message || e)}</div>`; }\nasync function render(){\n  periodsUI(S.tab === \"stats\" ? [\"d\", \"w\", \"m\"] : S.tab === \"me\" ? [] : [\"d\", \"w\", \"m\", \"a\"]);\n  $(\"foot\").style.display = S.tab === \"me\" ? \"none\" : \"block\";\n  loading();\n  try{\n    if(S.tab === \"stats\") return renderStats(await api(\"stats\", { period: S.period }));\n    if(S.tab === \"rating\") return renderRating(await api(\"rating\", { period: S.period, gid: S.gid, kid: S.kid }));\n    if(S.tab === \"me\") return renderMe(await api(\"me\", { kid: S.kid }));\n  }catch(e){ fail(e); }\n}\nif(window.Chart){ Chart.defaults.font.family = \"-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif\"; Chart.defaults.color = getComputedStyle(document.body).getPropertyValue(\"--hint\") || \"#64748b\"; }\nconst mkChart = (ctx, cfg) => { if(window.Chart) S.charts.push(new Chart(ctx, cfg)); else ctx.canvas.replaceWith(Object.assign(document.createElement(\"div\"), { className: \"empty\", textContent: \"Grafik yuklanmadi (internetni tekshiring)\" })); };\nfunction renderStats(D){\n  const c = D.cur, p = D.prev, segs = [[\"To'lagan\", D.paid - D.soon, \"var(--green)\"], [\"3 kunda tugaydi\", D.soon, \"var(--amber)\"], [\"To'lamagan\", D.unpaid, \"var(--red)\"], [\"Bepul\", D.free, \"var(--blue)\"], [\"Sinov\", D.trial, \"var(--violet)\"]].filter(s => s[1] > 0);\n  const tot = segs.reduce((a, s) => a + s[1], 0) || 1;\n  let h = `<div class=\"fade\"><div class=\"kpis\">\n    <div class=\"kpi\" style=\"--c:var(--blue)\"><div class=\"l\">\ud83c\udf93 O'quvchilar</div><div class=\"v\">${D.students}</div>${D.newU ? `<span class=\"d up\">+${D.newU} yangi</span>` : `<span class=\"d eq\">${D.groupsN} guruh</span>`}</div>\n    <div class=\"kpi\" style=\"--c:var(--amber)\"><div class=\"l\">\ud83d\udd25 Faol</div><div class=\"v\">${c.act} <small>${D.students ? Math.round(100 * c.act / D.students) : 0}%</small></div>${delta(c.act, p && p.act)}</div>\n    <div class=\"kpi\" style=\"--c:var(--navy2)\"><div class=\"l\">\ud83d\udcdd Testlar</div><div class=\"v\">${c.tests}</div>${delta(c.tests, p && p.tests)}</div>\n    <div class=\"kpi\" style=\"--c:var(--green)\"><div class=\"l\">\ud83c\udfaf O'rtacha</div><div class=\"v\">${c.has ? c.avg + \"%\" : \"\u2014\"}</div>${c.has && p && p.has ? delta(c.avg, p.avg, \"%\") : \"\"}</div>\n  </div>\n  <div class=\"card\"><h3>\ud83d\udcc8 Kunlik faollik <small>${D.series.length} kun</small></h3><canvas id=\"ch1\" height=\"210\"></canvas></div>\n  <div class=\"card\"><h3>\ud83d\udcb3 To'lovlar <small>\ud83d\udce5 ${D.okPays} tasdiqlandi \u00b7 ${D.pend} kutmoqda</small></h3>\n    <div class=\"stack\">${segs.map(s => `<i style=\"width:${100 * s[1] / tot}%;background:${s[2]}\"></i>`).join(\"\")}</div>\n    <div class=\"legend\">${segs.map(s => `<span><b style=\"background:${s[2]}\"></b>${s[0]}: <strong>${s[1]}</strong></span>`).join(\"\") || '<span class=\"empty\">Ma\\'lumot yo\\'q</span>'}</div></div>`;\n  if(D.groups.length) h += `<div class=\"card\"><h3>\ud83d\udc65 Guruhlar <small>bosing \u2192 reyting</small></h3>` + D.groups.map(g => `\n    <div class=\"row\" data-g=\"${esc(g.id)}\"><div class=\"n\"><b>${g.center ? \"\ud83c\udfeb \" : \"\"}${esc(g.name)}</b><span>\ud83d\udc68\u200d\ud83c\udfeb ${esc(g.teacher)} \u00b7 ${g.tests} test \u00b7 \ud83d\udcb3 ${g.paid}\u2705 ${g.unpaid ? g.unpaid + \"\u26d4\" : \"\"}</span>\n      <div class=\"bar\"><i style=\"width:${g.n ? 100 * g.act / g.n : 0}%;background:linear-gradient(90deg,#60a5fa,#1e3a8a)\"></i></div></div>\n      <div style=\"text-align:right\"><div class=\"pill\">${g.act}/${g.n}</div><span class=\"tag\" style=\"color:${g.has ? col(g.avg) : \"var(--hint)\"}\">${g.has ? g.avg + \"%\" : \"\u2014\"}</span></div></div>`).join(\"\") + `</div>`;\n  h += `<div class=\"card\"><h3>\ud83c\udfc6 Yetakchilar</h3>` + (D.top.length ? D.top.map((t, i) => `<div class=\"row\"><div class=\"rk ${medalCls(i + 1)}\">${i + 1}</div><div class=\"n\"><b>${esc(t.name)}</b><span>${esc(t.group)}</span></div><div class=\"pill\">${t.p} <small style=\"color:var(--hint)\">ball</small></div></div>`).join(\"\") : '<div class=\"empty\">Bu davrda hali ball yo\\'q</div>') + `</div>`;\n  h += `<div class=\"card\"><h3>\ud83e\udde9 Qiyin mavzular</h3>` + (D.hard.length ? D.hard.map(x => `<div class=\"row\"><div class=\"n\"><b>${esc(x.label)}</b><span>${x.n} ta urinish</span><div class=\"bar\"><i style=\"width:${x.p}%;background:${col(x.p)}\"></i></div></div><div class=\"pill\" style=\"color:${col(x.p)}\">${x.p}%</div></div>`).join(\"\") : '<div class=\"empty\">Ma\\'lumot yetarli emas</div>') + `</div>`;\n  h += `<div class=\"card\" style=\"font-size:13px;color:var(--hint)\">\ud83d\udcf1 Botda: <b>${D.linked}</b>/${D.students} o'quvchi \u00b7 \ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67 ${D.parents} ota-ona${D.ai ? \" \u00b7 \ud83e\udd16 AI bugun: \" + D.ai : \"\"}</div></div>`;\n  $(\"main\").innerHTML = h;\n  $(\"main\").querySelectorAll(\"[data-g]\").forEach(r => r.onclick = () => { haptic(); S.gid = r.dataset.g; S.tab = \"rating\"; tabsUI(); render(); });\n  const ctx = $(\"ch1\").getContext(\"2d\"); const gr = ctx.createLinearGradient(0, 0, 0, 210); gr.addColorStop(0, \"#fbbf24\"); gr.addColorStop(1, \"#f59e0b\");\n  mkChart(ctx, { data: { labels: D.series.map(x => x.d), datasets: [\n    { type: \"bar\", label: \"Testlar\", data: D.series.map(x => x.tests), backgroundColor: gr, borderRadius: 6, order: 2 },\n    { type: \"line\", label: \"Faol\", data: D.series.map(x => x.act), borderColor: \"#3b82f6\", backgroundColor: \"#3b82f6\", borderWidth: 3, pointRadius: 3, tension: .35, order: 1 },\n    { type: \"line\", label: \"O'rtacha %\", data: D.series.map(x => x.tests ? x.avg : null), borderColor: \"#10b981\", borderDash: [5, 4], borderWidth: 2, pointRadius: 2, tension: .35, yAxisID: \"y1\", spanGaps: true, order: 0 }] },\n    options: { plugins: { legend: { labels: { boxWidth: 10, usePointStyle: true } } }, interaction: { mode: \"index\", intersect: false },\n      scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 8 } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: \"rgba(100,116,139,.12)\" } }, y1: { position: \"right\", min: 0, max: 100, grid: { display: false }, ticks: { callback: v => v + \"%\" } } } } });\n}\nfunction renderRating(R){\n  const staff = [\"admin\", \"subadmin\", \"teacher\", \"center\"].includes(S.init.role);\n  let h = '<div class=\"fade\">';\n  if(staff && S.init.groups.length) h += `<select class=\"sel\" id=\"gsel\"><option value=\"all\">\ud83c\udf0d ${S.init.role === \"teacher\" ? \"Barcha guruhlarim\" : \"Hammasi\"}</option>${S.init.groups.map(g => `<option value=\"${esc(g.id)}\" ${g.id === S.gid ? \"selected\" : \"\"}>${esc(g.name)}</option>`).join(\"\")}</select>`;\n  if(S.init.role === \"parent\" && S.init.kids.length > 1) h += kidSel();\n  const t = R.rows.filter(r => r.p > 0).slice(0, 3);\n  h += `<div class=\"card\"><h3>\ud83c\udfc6 ${esc(R.title)} <small>${PN[R.period]} \u00b7 ${R.rows.length} o'quvchi</small></h3>`;\n  if(t.length){\n    const slot = (r, k, hgt, bg) => r ? `<div class=\"pod\"><div class=\"av\" style=\"background:${bg}\">${esc((r.name || \"?\")[0])}</div><div class=\"nm\">${esc(r.name)}</div><div class=\"pt\">${r.p}</div><div class=\"st\" style=\"height:${hgt}px;background:${bg}\">${r.rank}</div></div>` : '<div class=\"pod\"></div>';\n    h += `<div class=\"podium\">${slot(t[1], 2, 58, \"linear-gradient(135deg,#cbd5e1,#64748b)\")}${slot(t[0], 1, 84, \"linear-gradient(135deg,#fde68a,#f59e0b)\")}${slot(t[2], 3, 42, \"linear-gradient(135deg,#fdba74,#c2410c)\")}</div>`;\n  } else h += '<div class=\"empty\">Bu davrda hali ball to\\'planmagan \ud83d\ude80</div>';\n  h += `</div>`;\n  if(R.meIdx >= 0){ const m = R.rows[R.meIdx], up = R.rows.slice(0, R.meIdx).reverse().find(x => x.p > m.p);\n    h += `<div class=\"hero\"><div><div class=\"lbl\">${S.init.role === \"parent\" ? \"Farzandingiz\" : \"Sizning o'rningiz\"}</div><div class=\"big\">${m.rank}<small style=\"font-size:16px;color:#c7d2fe\"> / ${R.rows.length}</small></div></div><div class=\"sep\"></div>\n      <div><div class=\"lbl\">Ball</div><div class=\"big\">${m.p}</div></div><div class=\"sep\"></div><div style=\"font-size:13px;color:#e0e7ff\">${up ? `\ud83c\udfaf ${up.rank}-o'ringacha<br><b style=\"font-size:17px\">${up.p - m.p + 1} ball</b>` : m.p ? \"\ud83d\udc51 Siz yetakchisiz!\" : \"Birinchi testni ishlang!\"}</div></div>`; }\n  h += `<div class=\"card\"><input class=\"search\" id=\"q\" placeholder=\"\ud83d\udd0e Ism bo'yicha qidirish\"><div id=\"list\"></div></div></div>`;\n  $(\"main\").innerHTML = h;\n  const maxP = Math.max(1, ...R.rows.map(r => r.p));\n  const draw = q => { const rows = R.rows.map((r, i) => [r, i]).filter(([r]) => !q || r.name.toLowerCase().includes(q));\n    $(\"list\").innerHTML = rows.length ? rows.map(([r, i]) => `<div class=\"row ${i === R.meIdx ? \"me\" : \"\"}\"><div class=\"rk ${r.p ? medalCls(r.rank) : \"\"}\">${r.rank}</div>\n      <div class=\"n\"><b>${esc(r.name)}${i === R.meIdx ? \" \u00b7 siz\" : \"\"}</b><span>${R.multiGroup ? esc(r.group) + \" \u00b7 \" : \"\"}${r.tests} test${r.has ? \" \u00b7 \" + r.avg + \"%\" : \"\"}</span><div class=\"bar\"><i style=\"width:${100 * r.p / maxP}%;background:linear-gradient(90deg,#818cf8,#1e3a8a)\"></i></div></div>\n      <div class=\"pill\">${r.p}</div></div>`).join(\"\") : '<div class=\"empty\">Topilmadi</div>'; };\n  draw(\"\"); $(\"q\").oninput = e => draw(e.target.value.trim().toLowerCase());\n  if($(\"gsel\")) $(\"gsel\").onchange = e => { haptic(); S.gid = e.target.value === \"all\" ? \"\" : e.target.value; render(); };\n  if($(\"ksel\")) $(\"ksel\").onchange = e => { S.kid = e.target.value; render(); };\n}\nfunction kidSel(){ return `<select class=\"sel\" id=\"ksel\">${S.init.kids.map(k => `<option value=\"${esc(k.id)}\" ${k.id === S.kid ? \"selected\" : \"\"}>${esc(k.name)}</option>`).join(\"\")}</select>`; }\nfunction renderMe(M){\n  if(M.locked){ $(\"main\").innerHTML = `<div class=\"card lock fade\"><div>\ud83d\udd12</div><h3 style=\"justify-content:center\">Obuna muddati tugagan</h3><p style=\"color:var(--hint)\">${esc(M.pay)}</p><p>Botda <b>\ud83d\udcb3 To'lov</b> bo'limi orqali chek yuboring \u2014 tasdiqlangach hammasi ochiladi.</p></div>`; return; }\n  let h = '<div class=\"fade\">' + (S.init.role === \"parent\" && S.init.kids.length > 1 ? kidSel() : \"\");\n  h += `<div class=\"hero\"><div><div class=\"lbl\">${esc(M.group)}</div><div style=\"font-size:18px;font-weight:800;margin:2px 0 6px\">${esc(M.name)}</div><span class=\"tag\" style=\"background:rgba(255,255,255,.15);color:#fff\">${esc(M.pay)}</span></div></div>\n   <div class=\"kpis\">\n    <div class=\"kpi\" style=\"--c:var(--amber)\"><div class=\"l\">\u2b50 Ball</div><div class=\"v\">${M.points}</div><span class=\"d up\">+${M.weekPoints} hafta</span></div>\n    <div class=\"kpi\" style=\"--c:var(--navy2)\"><div class=\"l\">\ud83c\udfc6 Guruhda (hafta)</div><div class=\"v\">${M.place ? M.place.rank : \"\u2014\"}<small> / ${M.place ? M.place.of : \"\u2014\"}</small></div></div>\n    <div class=\"kpi\" style=\"--c:var(--blue)\"><div class=\"l\">\ud83d\udcdd Testlar</div><div class=\"v\">${M.n}</div><span class=\"d eq\">hafta: ${M.wn}</span></div>\n    <div class=\"kpi\" style=\"--c:var(--green)\"><div class=\"l\">\ud83c\udfaf O'rtacha</div><div class=\"v\">${M.n ? M.avg + \"%\" : \"\u2014\"}</div>${M.streak ? `<span class=\"d up\">\ud83d\udd25 ${M.streak} kun seriya</span>` : \"\"}</div></div>`;\n  h += `<div class=\"card\"><h3>\ud83d\udcc8 Natijalar dinamikasi <small>oxirgi ${M.prog.length} test</small></h3>${M.prog.length ? '<canvas id=\"ch2\" height=\"200\"></canvas>' : '<div class=\"empty\">Hali test topshirilmagan</div>'}</div>`;\n  h += `<div class=\"card\"><h3>\ud83d\udccc Takrorlash kerak <small>o'tish ${M.pass}%</small></h3>` + (M.weak.length ? M.weak.map(w => `<div class=\"row\"><div class=\"n\"><b>${esc(w.label)}</b><div class=\"bar\"><i style=\"width:${w.p}%;background:${col(w.p)}\"></i></div></div><div class=\"pill\" style=\"color:${col(w.p)}\">${w.p}%</div></div>`).join(\"\") : '<div class=\"empty\">\ud83d\udc4d Hozircha jiddiy qiyinchilik yo\\'q</div>') + `</div>`;\n  h += `<div class=\"card\"><h3>\ud83d\udd52 Oxirgi testlar</h3>` + (M.last.length ? M.last.map(a => `<div class=\"row\"><div class=\"n\"><b>${esc(a.t)}</b><span>${esc(a.d)}</span></div><div class=\"pill\" style=\"color:${col(a.p)}\">${a.s}/${a.tt} \u00b7 ${a.p}%</div></div>`).join(\"\") : '<div class=\"empty\">\u2014</div>') + `</div></div>`;\n  $(\"main\").innerHTML = h;\n  if($(\"ksel\")) $(\"ksel\").onchange = e => { S.kid = e.target.value; render(); };\n  if(M.prog.length){ const ctx = $(\"ch2\").getContext(\"2d\"); const gr = ctx.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, \"rgba(59,130,246,.35)\"); gr.addColorStop(1, \"rgba(59,130,246,0)\");\n    mkChart(ctx, { type: \"line\", data: { labels: M.prog.map(x => x.d), datasets: [{ label: \"%\", data: M.prog.map(x => x.p), borderColor: \"#3b82f6\", backgroundColor: gr, fill: true, tension: .35, borderWidth: 3, pointRadius: 4, pointBackgroundColor: M.prog.map(x => x.p >= M.pass ? \"#10b981\" : \"#ef4444\") },\n      { label: \"O'tish\", data: M.prog.map(() => M.pass), borderColor: \"#f59e0b\", borderDash: [6, 5], borderWidth: 2, pointRadius: 0 }] },\n      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => M.prog[i[0].dataIndex].t } } }, scales: { y: { min: 0, max: 100, ticks: { callback: v => v + \"%\" } }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 10 } } } } }); }\n}\n$(\"pdfBtn\").onclick = async () => {\n  const b = $(\"pdfBtn\"); b.disabled = true; b.textContent = \"\u23f3 Tayyorlanmoqda\u2026\"; haptic(\"medium\");\n  try{ await api(\"pdf\", { kind: S.tab === \"stats\" ? \"stats\" : \"rating\", period: S.period, gid: S.gid, kid: S.kid });\n    try{ tg.HapticFeedback.notificationOccurred(\"success\"); }catch(e){}\n    b.textContent = \"\u2705 PDF chatga yuborildi\"; setTimeout(() => { b.disabled = false; b.textContent = \"\ud83d\udcc4 PDF hisobotni chatga yuborish\"; }, 2500);\n  }catch(e){ b.disabled = false; b.textContent = \"\ud83d\udcc4 PDF hisobotni chatga yuborish\"; (tg && tg.showAlert) ? tg.showAlert(\"\u26a0\ufe0f \" + e.message) : alert(e.message); }\n};\n(async () => {\n  if(!tg || !tg.initData){ $(\"main\").innerHTML = '<div class=\"card empty\">\ud83d\udcf1 Bu panel Telegram ichida, bot tugmasi orqali ochiladi.<br><br>\ud83d\udcd8 Milliy Sertifikat \u00b7 Ona tili</div>'; $(\"who\").textContent = \"Telegram panel\"; return; }\n  try{\n    S.init = await api(\"init\");\n    $(\"who\").textContent = S.init.roleName + \" \u00b7 \" + S.init.name;\n    if(S.init.kids && S.init.kids.length) S.kid = S.kid || S.init.kids[0].id;\n    if(S.gid === \"all\" || S.gid === \"me\") S.gid = \"\";\n    tabsUI(); render();\n  }catch(e){ fail(e); $(\"who\").textContent = \"Kirish kerak\"; }\n})();\n</script>\n</body>\n</html>\n";

/* ═══════════════════ CRON: eslatmalar va hisobotlar ═══════════════════ */
const WH_VER = 3;
async function runCron(env){
  SUB = 0;
  if(!env.TG_TOKEN || !env.FB_SA) return;
  const t = tzNow(), hm = t.h * 60 + t.m, day = t.key;
  const sys = (await DB.get(env, "tgsys/state")) || {};
  const cfg = await botCfg(env);
  const due = [];
  if(hm >= 9 * 60 && hm < 13 * 60 && sys.dDaily !== day) due.push(["dDaily", jobDaily]);
  if(hm >= 19 * 60 && hm < 22 * 60 && sys.dRemind !== day) due.push(["dRemind", jobRemind]);
  if(hm >= 21 * 60 && sys.dStats !== day) due.push(["dStats", jobAdminStats]);
  if(t.wd === 1 && hm >= 10 * 60 && hm < 16 * 60 && sys.dWeek !== day) due.push(["dWeek", jobWeekly]);
  if(due.length){
    const [key, fn] = due[0];                         // bir daqiqada bitta vazifa (so'rovlar limiti uchun)
    await DB.set(env, "tgsys/state", { [key]: day });
    try{ await fn(env, cfg); }catch(e){ console.log("cron job", key, e && (e.stack || e)); }
  }
  // yangi imkoniyatlar uchun webhookni bir marta qayta sozlash (poll_answer, guruh buyruqlari)
  // MUHIM: webhook manzili o'zgarmaydi — Telegram'dagi joriy manzil olinib, faqat yangi update turlari qo'shiladi
  if(sys.whv !== WH_VER){
    try{ const wi = await tg(env, "getWebhookInfo", {}); const cur = wi && wi.ok && wi.result && wi.result.url;
      if(cur && /\/tg\/webhook$/.test(cur)){ const au = wi.result.allowed_updates || [];
        if(!au.includes("poll_answer")) await tg(env, "setWebhook", { url: cur, secret_token: env.TG_SECRET, allowed_updates: ["message", "callback_query", "my_chat_member", "poll_answer"], max_connections: 20 });
        await DB.set(env, "tgsys/state", { whv: WH_VER }); } }catch(e){}
  }
  try{ await groupCron(env, t, hm, day, sys); }catch(e){ console.log("groupCron", e && (e.stack || e)); }
  // Arena: o'tgan oy (mavsum) yakuniy natijalarini arxivga yozish — oyiga bir marta (v26)
  const pm = prevMonth(day);
  if(sys.arHist !== pm && hm >= 5){ try{ await arenaSnapshot(env, pm); await DB.set(env, "tgsys/state", { arHist: pm }); }catch(e){ console.log("arHist", e && (e.stack || e)); } }
  // eskirgan kodlarni vaqti-vaqti bilan tozalash
  if(t.m === 30 && t.h === 3){ try{ for(const c of (await DB.list(env, "tgcodes")).filter(c => c.exp < Date.now()).slice(0, 20)) await DB.del(env, "tgcodes/" + c.id); }catch(e){} }
  await processQueue(env);
}
const prevMonth = day => { const y = +day.slice(0, 4), m = +day.slice(5, 7); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };
async function arenaSnapshot(env, m){
  if(await DB.get(env, "arenaHist/" + m)) return;
  const A = await all(env, "arena"), list = [];
  for(const x of A){
    const v = x.season === m ? x.sxp : (x.last && x.last.season === m) ? x.last.sxp : (x.hist && x.hist[m]) ? x.hist[m].sxp : 0;
    if(+v > 0) list.push({ id: x.id, name: x.name || "", sxp: +v, grp: x.grp || "", cen: x.cen || "", clan: x.clan || "", av: x.av || "", fr: x.fr || "", ti: x.ti || "" });
  }
  list.sort((a, b) => b.sxp - a.sxp);
  await DB.set(env, "arenaHist/" + m, { season: m, at: new Date().toISOString(), list: list.slice(0, 2000) }, false);
}
async function linkedChats(env){
  const TC = await all(env, "tgchats"); const map = {}; TC.forEach(c => map[c.id] = c); return map;
}
async function jobDaily(env, cfg){
  if(!cfg.dailyOn) return;
  const D = await ctxData(env); const TU = await byId(env, "tgusers"); const CH = await linkedChats(env);
  const ST = await byId(env, "tgstats");
  const items = [];
  for(const u of D.users){
    if(u.role !== "student" || !TU[u.id]) continue;
    const c = CH[TU[u.id].chat]; if(!c || c.blocked || !notifOn(c, "daily")) continue;
    if(cfg.lockUnpaid && !payInfo(u, D).active) continue;          // qulflangan — kunlik savol eslatmasi yuborilmaydi
    const st = ST[u.id] || {}; const live = st.last === dayKey(Date.now() - DAYMS) ? st.streak || 0 : 0;
    items.push({ c: TU[u.id].chat, t: `☀️ Xayrli tong, ${esc(userName(u).split(" ")[0])}!\n⚡ Bugungi <b>${cfg.dailyCount} ta savol</b> tayyor.` + (live ? `\n🔥 Seriyangiz: ${live} kun — uzmang!` : "\n🔥 Bugun yangi seriya boshlang!"), kb: [[B("⚡ Boshlash", "m:daily")]] });
  }
  await enqueue(env, items, "daily");
}
async function jobRemind(env, cfg){
  if(!cfg.remindOn) return;
  const D = await ctxData(env, { results: true, board: tzNow().wd === 1 }); const TU = await byId(env, "tgusers"); const CH = await linkedChats(env);
  const ST = await byId(env, "tgstats"); const today = dayKey(), yest = dayKey(Date.now() - DAYMS);
  const items = [];
  for(const u of D.users){
    if(u.role !== "student") continue;
    const myChat = TU[u.id] && CH[TU[u.id].chat] && !CH[TU[u.id].chat].blocked ? TU[u.id].chat : null;
    const myC = myChat && CH[myChat];
    // 1) Nofaollik: 2, 4, 7, 14 kun
    const last = studentStats(u.id, D).last; const idle = last ? Math.floor((Date.now() - last) / DAYMS) : null;
    const st = ST[u.id] || {};
    if(myChat && notifOn(myC, "daily") && !(cfg.lockUnpaid && !payInfo(u, D).active)){
      if(idle != null && [2, 4, 7, 14].includes(idle))
        items.push({ c: myChat, t: motivPick(MOTIV_IDLE, u.id + today)(esc(userName(u).split(" ")[0]), idle), kb: [[B("⚡ Kunlik savollar", "m:daily")], [W(env, "🌐 Platformani ochish")]] });
      else if(cfg.dailyOn && st.last === yest && (st.streak || 0) >= 2)
        items.push({ c: myChat, t: `🔥 Seriyangiz <b>${st.streak} kun</b>! Bugungi kunlik savollarni yechmasangiz, u uziladi.`, kb: [[B("⚡ Hozir yechish", "m:daily")]] });
    }
    // 1b) Dushanba: o'tgan haftaga nisbatan pasaygan o'quvchiga motivatsiya (shu kuni boshqa eslatma bo'lmasa)
    if(myChat && notifOn(myC, "daily") && tzNow().wd === 1 && !(idle != null && [2, 4, 7, 14].includes(idle)) && D.Bd){
      const now = Date.now(), cur = evPts(D, u.id, now - 7 * DAYMS, now + 1), prev = evPts(D, u.id, now - 14 * DAYMS, now - 7 * DAYMS);
      if(prev > 0 && cur < prev) items.push({ c: myChat, t: motivPick(MOTIV_DOWN, u.id + today)(esc(userName(u).split(" ")[0]), prev, cur), kb: [[B("⚡ Kunlik savollar", "m:daily")], [W(env, "🌐 Platformani ochish")]] });
    }
    // 2) To'lov muddati: 3 kun, 1 kun qoldi, bugun tugadi
    const p = payInfo(u, D);
    if(!p.free && p.until && [3, 1, 0].includes(p.days)){
      const t = `💳 <b>To'lov eslatmasi</b>\n${esc(userName(u))} — obuna ${p.days > 0 ? `<b>${p.days} kundan keyin</b> tugaydi (${fmtDate(p.until)})` : "muddatining <b>bugun oxirgi kuni</b>"}.\nUzilib qolmasligi uchun to'lov qilib, chekni yuboring.`;
      if(myChat && notifOn(myC, "pay")) items.push({ c: myChat, t, kb: [[B("📸 Chekni yuborish", "rc:" + u.id)]] });
      if(cfg.parentOn) for(const pc of await parentChats(env, u.id)) items.push({ c: pc, t, kb: [[B("💳 To'lov", "pp:" + u.id)]] });
    }
  }
  await enqueue(env, items, "remind");
}
const staffViewer = (u, chat) => ({ chat, uid: u.id, user: u, role: u.role, C: {} });
async function jobAdminStats(env, cfg){
  if(!cfg.adminDailyOn) return;
  const D = await ctxData(env); const TU = await byId(env, "tgusers"); const CH = await linkedChats(env);
  const items = [];
  for(const u of D.users){
    if(!["admin", "subadmin"].includes(u.role) || !TU[u.id]) continue;
    const c = CH[TU[u.id].chat]; if(!c || !notifOn(c, "rep")) continue;
    items.push({ c: TU[u.id].chat, t: statsHtml(await buildStats(env, staffViewer(u, TU[u.id].chat), "d"), "KUNLIK STATISTIKA"), kb: statsKb(env, "d").concat([[B("🔔 To'lovlar", "m:pays"), B("👥 Guruhlar", "m:groups")]]) });
  }
  await enqueue(env, items, "adminstats");
}
async function jobWeekly(env, cfg){
  if(!cfg.weeklyOn) return;
  const D = await ctxData(env, { results: true, board: true }); const TU = await byId(env, "tgusers"); const CH = await linkedChats(env);
  const items = [];
  // ustozlar: har guruh bo'yicha
  for(const g of D.groups){
    const tch = D.U[g.teacherId]; const tu = tch && TU[tch.id];
    if(tu && CH[tu.chat] && notifOn(CH[tu.chat], "rep")) items.push({ c: tu.chat, t: groupReportText(g, D, ""), kb: [[B("😴 Nofaollar", "gi:" + g.id), B("💳 To'lov holati", "gp:" + g.id)]] });
  }
  // admin va yordamchi adminlar
  for(const u of D.users) if(["admin", "subadmin"].includes(u.role) && TU[u.id] && notifOn(CH[TU[u.id].chat], "rep"))
    items.push({ c: TU[u.id].chat, t: statsHtml(await buildStats(env, staffViewer(u, TU[u.id].chat), "w"), "HAFTALIK HISOBOT"), kb: statsKb(env, "w") });
  // ota-onalar
  if(cfg.parentOn) for(const c of Object.values(CH)) if(c.role === "parent" && !c.blocked && notifOn(c, "rep")) for(const kid of c.kids || []){
    const u = D.U[kid]; if(!u) continue;
    const s = studentStats(kid, D), w = studentStats(kid, D, Date.now() - 7 * DAYMS);
    const rk = ranking(D.members(D.gidOf(u)).map(x => x.id), D, "w"); const pl = rk.findIndex(x => x.id === kid);
    items.push({ c: Number(c.id), t: `👨‍👩‍👧 <b>Haftalik hisobot — ${esc(userName(u))}</b>\n\n📅 Bu hafta: <b>${w.n} ta test</b>${w.n ? " · o'rtacha " + w.avg + "%" : " — hafta davomida test topshirilmadi ⚠️"}\n🏆 Guruhda: ${pl >= 0 ? pl + 1 + "-o'rin / " + rk.length : "—"}\n📝 Jami: ${s.n} ta test · ${s.avg}%\n💳 ${payLine(payInfo(u, D))}`, kb: [[B("📊 Batafsil", "pk:" + kid)]] });
  }
  // markaz rahbarlari
  const cdoc = await cfgDoc(env, "centers");
  for(const c of Object.values(CH)) if(c.role === "center" && c.centerId && !c.blocked){
    const cv = { chat: Number(c.id), role: "center", centerId: c.centerId, C: c, uid: null, user: null };
    items.push({ c: Number(c.id), t: statsHtml(await buildStats(env, cv, "w"), "MARKAZ · HAFTALIK HISOBOT"), kb: statsKb(env, "w") });
  }
  await enqueue(env, items, "weekly");
}

/* ═══════════════════ TELEGRAM GURUHLAR: reyting e'lonlari, viktorina, rasmli natijalar ═══════════════════
   tggroups/{chatId} = { chat, title, gid ("all" | guruh ID), by, byName, at, on:{daily,weekly,monthly,arena,tour,news,quiz}, qn, qt:[..], ql:{slot:day} }
   tgquiz/{pollId}   = { chat, gid, a, at, day }       tgqday/{chat}_{day} = { u: { tgId: { n, c, name, uid, first } } }
   tggpost/{id}      = { chat, period, at }             — rasmli hisobotlar navbati (daqiqasiga bittadan)                            */
const G_ON = { daily: true, weekly: true, monthly: true, arena: true, tour: true, news: true, quiz: true };
const G_ON_NAME = { daily: "Kunlik TOP (21:00)", weekly: "Haftalik reyting (dushanba)", monthly: "Oylik va umumiy (1-sana)", arena: "Arena ligasi", tour: "Turnir natijalari", news: "Turnir/vazifa e'lonlari", quiz: "Kunlik viktorina" };
const QT_PRESETS = [["08:00", "13:00", "19:00"], ["07:30", "12:30", "18:30"], ["09:00", "15:00", "20:00"], ["08:00", "20:00"], ["19:00"]];
const gOn = (G, k) => !(G && G.on && G.on[k] === false);
const arDayNum = (ms = Date.now()) => Math.floor((ms + 18e6) / 864e5);     // saytdagi AR.day() bilan bir xil
async function staffByTgId(env, tgId){
  const C = await getChat(env, tgId); const V = await viewerOf(env, tgId, C);
  return ["admin", "subadmin", "teacher"].includes(V.role) ? V : null;
}
function gScopeName(D, gid){ return gid === "all" ? "Butun platforma" : groupName(D.G[gid]); }
async function linkGroup(env, chat, title, gid, uid){
  const D = await ctxData(env); const by = D.U[uid];
  if(!by) return send(env, chat, "⚠️ Ulash havolasi noto'g'ri.");
  await DB.set(env, "tggroups/" + chat, { chat: Number(chat), title: String(title || "").slice(0, 80), gid, by: uid, byName: userName(by), at: Date.now(), on: Object.assign({}, G_ON), qn: 3, qt: QT_PRESETS[0], ql: {} }, false);
  return send(env, chat, `✅ <b>${esc(BRAND)}</b> boti ulandi!\n👥 ${esc(gScopeName(D, gid))}\n\nShu yerga keladi:\n🏆 har kuni 21:00 — kunning TOP-10 va o'sganlar\n📊 dushanba — haftalik reyting, 1-sanada — oylik\n🧠 kuniga ${3} marta viktorina savoli\n⚔️ turnir va Arena e'lonlari\n\nIstalgan vaqtda: /reyting (kunlik, haftalik, oylik, umumiy)\nSozlash: /sozlash · Uzish: /uzish`);
}
function gSettingsKb(G, pre){
  const rows = Object.keys(G_ON).map(k => [B(`${gOn(G, k) ? "✅" : "⬜"} ${G_ON_NAME[k]}`, `${pre}:${k}`)]);
  rows.push([B(`🧠 Savollar soni: ${G.qn || 3}`, `${pre}:qn`), B(`🕒 ${(G.qt || QT_PRESETS[0]).join(", ")}`, `${pre}:qt`)]);
  return rows;
}
const gSettingsText = (G, D) => `⚙️ <b>Guruh sozlamalari</b>\n👥 ${esc(G.title || "Telegram guruh")} → ${esc(gScopeName(D, G.gid))}\nUlagan: ${esc(G.byName || "")}\n\nYoqish/o'chirish uchun bosing:`;
async function gToggle(env, chat, key){
  const G = await DB.get(env, "tggroups/" + chat); if(!G) return null;
  if(key === "qn") G.qn = (G.qn || 3) % 5 + 1;
  else if(key === "qt"){ const i = QT_PRESETS.findIndex(p => p.join() === (G.qt || []).join()); G.qt = QT_PRESETS[(i + 1) % QT_PRESETS.length]; }
  else if(G_ON[key] != null){ G.on = Object.assign({}, G_ON, G.on || {}); G.on[key] = !gOn(G, key); }
  await DB.set(env, "tggroups/" + chat, { on: G.on || G_ON, qn: G.qn || 3, qt: G.qt || QT_PRESETS[0] });
  return G;
}
// Guruhdagi xabarlar (bot faqat buyruqlarni ko'radi)
async function onGroupMessage(env, msg){
  const chat = msg.chat.id, text = (msg.text || "").trim(); if(!text.startsWith("/")) return;
  const [raw, arg] = text.split(/\s+/); const cmd = raw.replace(/@\w+$/, "").toLowerCase();
  if(cmd === "/start" && /^g_/.test(arg || "")){
    const c = await useCode(env, arg.slice(2), "g");
    if(!c) return send(env, chat, "⌛ Ulash havolasi eskirgan. Botdagi «👥 Telegram guruhlar» bo'limidan qaytadan oling.");
    return linkGroup(env, chat, msg.chat.title, c.gid, c.uid);
  }
  if(!["/ulash", "/uzish", "/sozlash", "/reyting"].includes(cmd)) return;
  const V = await staffByTgId(env, msg.from.id);
  if(!V) return send(env, chat, "🔒 Bu buyruq faqat platformadagi ustoz yoki admin uchun. Avval @" + await botUsername(env) + " ga login-parolingiz bilan kiring.");
  const D = await ctxData(env); const G = await DB.get(env, "tggroups/" + chat);
  if(cmd === "/ulash"){
    const rows = visibleGroups(V, D).slice(0, 20).map(g => [B("👥 " + groupName(g), "gk:" + g.id)]);
    if(V.role === "admin") rows.unshift([B("🌐 Butun platforma", "gk:all")]);
    return send(env, chat, "Qaysi guruh natijalari shu yerga kelsin?", ik(rows));
  }
  if(!G) return send(env, chat, "Bu guruh hali ulanmagan. /ulash");
  if(cmd === "/uzish"){ await DB.del(env, "tggroups/" + chat); return send(env, chat, "🔌 Bot bu guruhdan uzildi. Qayta ulash: /ulash"); }
  if(cmd === "/sozlash") return send(env, chat, gSettingsText(G, D), ik(gSettingsKb(G, "gs")));
  if(cmd === "/reyting"){                    // /reyting — davrni tanlash; /reyting kunlik|haftalik|oylik|umumiy — darhol
    const per = PER_ARG[String(arg || "").toLowerCase()];
    if(per){ const dbg = []; await groupReport(env, G, per, dbg); if(dbg.length) await send(env, msg.from.id, "⚠️ Rasm chizilmadi, matn yuborildi.\nSabab: <code>" + esc(dbg.join(" | ").slice(0, 600)) + "</code>"); return; }
    return send(env, chat, "📊 Qaysi reyting rasmi yuborilsin?", ik(perButtons("gx")));
  }
}
async function onGroupCallback(env, cb){
  const chat = cb.message.chat.id, [a, b] = (cb.data || "").split(":");
  const V = await staffByTgId(env, cb.from.id);
  if(!V) return answerCb(env, cb.id, "Faqat ustoz yoki admin", true);
  if(a === "gk"){
    const D = await ctxData(env);
    if(b !== "all" && !canSeeGroup(V, D.G[b])) return answerCb(env, cb.id, "Ruxsat yo'q", true);
    if(b === "all" && V.role !== "admin") return answerCb(env, cb.id, "Faqat admin", true);
    await answerCb(env, cb.id, "✅ Ulandi"); await tg(env, "deleteMessage", { chat_id: chat, message_id: cb.message.message_id });
    return linkGroup(env, chat, cb.message.chat.title, b, V.uid);
  }
  if(a === "gx"){
    if(!(await DB.get(env, "tggroups/" + chat))) return answerCb(env, cb.id, "Guruh ulanmagan", true);
    await answerCb(env, cb.id, "Yuborilmoqda…"); await tg(env, "deleteMessage", { chat_id: chat, message_id: cb.message.message_id });
    const dbg = []; await groupReport(env, await DB.get(env, "tggroups/" + chat), PER_ARG[b] || "d", dbg);
    if(dbg.length) await send(env, cb.from.id, "⚠️ Rasm chizilmadi, matn yuborildi.\nSabab: <code>" + esc(dbg.join(" | ").slice(0, 600)) + "</code>");
    return;
  }
  if(a === "gs"){
    const G = await gToggle(env, chat, b); if(!G) return answerCb(env, cb.id, "Guruh ulanmagan", true);
    const D = await ctxData(env); await answerCb(env, cb.id, "Saqlandi");
    return tg(env, "editMessageReplyMarkup", { chat_id: chat, message_id: cb.message.message_id, reply_markup: { inline_keyboard: gSettingsKb(G, "gs") } });
  }
  return answerCb(env, cb.id);
}
// Shaxsiy chatda xodim uchun: ulangan guruhlar va yangi guruh ulash
async function showTgGroups(env, V){
  const D = await ctxData(env);
  const mine = (await all(env, "tggroups")).filter(G => G.gid === "all" ? V.role === "admin" : canSeeGroup(V, D.G[G.gid]));
  let t = `👥 <b>Telegram guruhlar</b>\n\nBot guruhga reyting (kunlik/haftalik/oylik rasm), viktorina savollari va turnir e'lonlarini yuboradi.\n\n`;
  t += mine.length ? "Ulanganlar:\n" + mine.map(G => `• ${esc(G.title || "guruh")} → ${esc(gScopeName(D, G.gid))}`).join("\n") : "Hali ulangan guruh yo'q.";
  const rows = mine.slice(0, 10).map(G => [B("⚙️ " + (G.title || "guruh").slice(0, 30), "gp:" + G.chat)]);
  rows.push([B("➕ Yangi guruh ulash", "gn")]);
  return send(env, V.chat, t, ik(rows));
}
async function tgGroupNew(env, V, gid){
  const D = await ctxData(env);
  if(!gid){
    const rows = visibleGroups(V, D).slice(0, 20).map(g => [B("👥 " + groupName(g), "gn:" + g.id)]);
    if(V.role === "admin") rows.unshift([B("🌐 Butun platforma", "gn:all")]);
    return send(env, V.chat, "Qaysi platforma guruhining natijalari Telegram guruhga borsin?", ik(rows));
  }
  if(gid !== "all" && !canSeeGroup(V, D.G[gid])) return send(env, V.chat, "Ruxsat yo'q.");
  const code = await makeCode(env, { type: "g", gid, uid: V.uid }, 1);
  const bot = await botUsername(env);
  return send(env, V.chat, `➕ <b>${esc(gScopeName(D, gid))}</b>\n\nPastdagi tugmani bosing → Telegram guruhingizni tanlang → bot qo'shiladi va o'zi ulanadi (havola 24 soat amal qiladi).`,
    ik([[U("➕ Guruhga qo'shish", `https://t.me/${bot}?startgroup=g_${code}&admin=post_messages`)]]));
}
async function tgGroupPanel(env, V, chat, mid){
  const G = await DB.get(env, "tggroups/" + chat); if(!G) return send(env, V.chat, "Topilmadi.");
  const D = await ctxData(env);
  if(!(G.gid === "all" ? V.role === "admin" : canSeeGroup(V, D.G[G.gid]))) return;
  const kb = gSettingsKb(G, "gq:" + chat).concat([[B("📊 Reyting yuborish", "gr:" + chat), B("🔌 Uzish", "gu:" + chat)]]);
  return mid ? edit(env, V.chat, mid, gSettingsText(G, D), ik(kb)) : send(env, V.chat, gSettingsText(G, D), ik(kb));
}

/* ——— Hisobot ma'lumotlari: davr bo'yicha ball, o'sish, faollik ——— */
function evPts(D, uid, from, to){ const b = D.Bd && D.Bd[uid]; if(!b || !Array.isArray(b.ev)) return 0; return b.ev.reduce((s, e) => { const t = toMs(e.at); return s + (t >= from && t < to ? (+e.p || 0) : 0); }, 0); }
function groupData(D, gid, period){
  const studs = gid === "all" ? D.users.filter(u => u.role === "student" && !u.open) : D.members(gid);
  const W = windowOf(period === "a" ? "a" : period);
  const rows = studs.map(u => { const cur = evPts(D, u.id, W.from, W.to), prev = period === "a" ? 0 : evPts(D, u.id, W.pfrom, W.pto);
    const at = attemptsOf(D.R[u.id]).filter(a => a.at >= W.from && a.at < W.to);
    return { u, name: userName(u), cur, prev, d: cur - prev, tests: at.length }; });
  return { studs, rows, W,
    top: rows.filter(r => r.cur > 0).sort((a, b) => b.cur - a.cur).slice(0, 10),
    grew: rows.filter(r => r.d > 0 && r.prev >= 0).sort((a, b) => b.d - a.d).slice(0, 10),
    fell: rows.filter(r => r.d < 0).sort((a, b) => a.d - b.d),
    idle: rows.filter(r => !r.tests),
    cur: aggStud(studs, D, W.from, W.to), prev: period === "a" ? null : aggStud(studs, D, W.pfrom, W.pto) };
}
const PER_TITLE = { d: "Kunlik", w: "Haftalik", m: "Oylik", a: "Umumiy" };
const PER_ARG = { kunlik: "d", haftalik: "w", oylik: "m", umumiy: "a", d: "d", w: "w", m: "m", a: "a" };
const perButtons = pre => [[B("🌙 Kunlik", pre + ":d"), B("🏆 Haftalik", pre + ":w")], [B("🏛 Oylik", pre + ":m"), B("📚 Umumiy", pre + ":a")]];
const shortName = n => { const p = String(n || "").split(/\s+/); return (p[0] || "") + (p[1] ? " " + p[1][0] + "." : ""); };
function hbar(title, sub, labels, data, color, unit){
  return { type: "bar", data: { labels, datasets: [{ label: unit, data, backgroundColor: color, borderRadius: 8, barThickness: 26 }] },
    options: Object.assign(chartBase(title, sub), { indexAxis: "y", plugins: Object.assign(chartBase(title, sub).plugins, { legend: { display: false },
      datalabels: { anchor: "end", align: "end", color: "#ffffff", font: { size: 16, weight: "bold" } } }),
      scales: { x: { beginAtZero: true, ticks: CH_FONT, grid: { color: "rgba(255,255,255,0.08)" } }, y: { ticks: Object.assign({}, CH_FONT, { font: { size: 17 } }), grid: { display: false } } } }) };
}
function rangeLabel(period, W){ return period === "d" ? fmtDate(Date.now()) : period === "a" ? "Butun davr" : fmtDate(W.from) + " – " + fmtDate(Date.now()); }
/* v24 — Telegram guruh uchun premium kartalar (quickchart kanvasida chiziladi; roundRect, emoji ishlatilmaydi)
   D.k === "r" — reyting kartasi; D.k === "s" — xulosa (statistika) kartasi */
function drawCard(c, D){
  var x = c.ctx, W = c.width, H = c.height, i, y;
  var FF = "Inter, Roboto, 'Noto Sans', 'DejaVu Sans', Arial, sans-serif";
  var F = function(w, s){ return (w ? w + " " : "") + s + "px " + FF; };
  var txt = function(t, X, Y, f, col, al){ x.font = f; x.fillStyle = col; x.textAlign = al || "left"; x.textBaseline = "middle"; x.fillText(String(t), X, Y); };
  var tw = function(t, f){ x.font = f; return x.measureText(String(t)).width; };
  var fit = function(t, max, f){ x.font = f; t = String(t); if(x.measureText(t).width <= max) return t; while(t.length > 1 && x.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  var path = function(X, Y, w, h, r){ r = Math.min(r, h / 2, w / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  var rr = function(X, Y, w, h, r, fill, stroke, lw){ path(X, Y, w, h, r); if(fill){ x.fillStyle = fill; x.fill(); } if(stroke){ x.strokeStyle = stroke; x.lineWidth = lw || 1.5; x.stroke(); } };
  var lg = function(x0, y0, x1, y1, a, b, m){ var g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); if(m) g.addColorStop(0.5, m); g.addColorStop(1, b); return g; };
  var circ = function(cx, cy, r, fill){ x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); };
  var MED = [["#fde68a", "#f59e0b", "#fcd34d", "rgba(245,179,36,0.16)", "#4a2c00"], ["#f1f5f9", "#94a3b8", "#e2e8f0", "rgba(203,213,225,0.11)", "#1e293b"], ["#fdba74", "#c2410c", "#fdba74", "rgba(234,88,12,0.15)", "#431407"]];
  x.save();
  /* fon */
  x.fillStyle = lg(0, 0, W * 0.4, H, "#0c1540", "#121d55"); x.fillRect(0, 0, W, H);
  circ(W - 60, 70, 170, "rgba(99,102,241,0.07)"); circ(W - 150, 160, 80, "rgba(255,255,255,0.025)");
  circ(10, H - 30, 130, "rgba(56,189,248,0.07)");
  x.fillStyle = lg(0, 0, W, 0, "#2a44a3", "#e8b23a", "#38bdf8"); x.fillRect(0, 0, W, 5);
  /* sarlavha */
  rr(28, 28, 62, 62, 17, lg(28, 28, 90, 90, "#4f6ef7", "#7c3aed"));
  if(D.k === "r"){   // kubok
    x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(45, 44); x.lineTo(73, 44); x.lineTo(72, 56); x.quadraticCurveTo(70, 68, 59, 69); x.quadraticCurveTo(48, 68, 46, 56); x.closePath(); x.fill();
    x.strokeStyle = "#ffffff"; x.lineWidth = 3.2; x.beginPath(); x.arc(44, 52, 6, Math.PI * 0.5, Math.PI * 1.5); x.stroke(); x.beginPath(); x.arc(74, 52, 6, Math.PI * 1.5, Math.PI * 0.5); x.stroke();
    x.fillRect(56.5, 68, 5, 6); rr(50, 73, 18, 5, 2, "#ffffff");
  } else {           // ustunlar
    [[42, 62, 14], [55, 50, 26], [68, 42, 34]].forEach(function(b){ rr(b[0], b[1], 9, b[2], 3, "#ffffff"); });
  }
  txt(D.title, 106, 50, F("800", 34), "#ffffff");
  txt(fit(D.scope, W - 106 - 175, F("600", 17)), 107, 80, F("600", 17), "#a5b4fc");
  var pl = D.per, pw = tw(pl, F("800", 16)) + 40;
  rr(W - 28 - pw, 30, pw, 38, 19, lg(0, 30, 0, 68, "#fcd34d", "#f59e0b"));
  txt(pl, W - 28 - pw / 2, 50, F("800", 16), "#3b2300", "center");
  txt(D.date, W - 30, 84, F("500", 15), "#c7d2fe", "right");
  y = 112;
  /* ko'rsatkich chiplar */
  var chip = function(X, Y, w, lab, val, col){ rr(X, Y, w, 56, 14, "rgba(255,255,255,0.055)", "rgba(255,255,255,0.07)", 1);
    circ(X + 16, Y + 18, 4, col); txt(lab, X + 26, Y + 18, F("700", 11), "#94a3b8"); txt(fit(val, w - 24, F("800", 20)), X + 14, Y + 39, F("800", 20), "#ffffff"); };
  if(D.chips && D.chips.length){ var cw = (W - 56 - 8 * (D.chips.length - 1)) / D.chips.length;
    for(i = 0; i < D.chips.length; i++) chip(28 + i * (cw + 8), y, cw, D.chips[i][0], D.chips[i][1], D.chips[i][2]);
    y += 72; }
  if(D.k === "r"){
    x.fillStyle = "rgba(255,255,255,0.10)"; x.fillRect(28, y, W - 56, 1);
    txt("O'RIN", 60, y + 20, F("700", 11), "#7c89c9", "center"); txt("O'QUVCHI", 96, y + 20, F("700", 11), "#7c89c9");
    txt("BALL", W - 44, y + 20, F("700", 11), "#7c89c9", "right");
    y += 36;
    var mx = 1; for(i = 0; i < D.rows.length; i++) mx = Math.max(mx, D.rows[i].p);
    if(!D.rows.length){ rr(24, y, W - 48, 70, 14, "rgba(255,255,255,0.05)"); txt(D.empty, W / 2, y + 35, F("600", 16), "#c7d2fe", "center"); y += 80; }
    for(i = 0; i < D.rows.length; i++){ var R = D.rows[i], k = R.r <= 3 ? R.r - 1 : -1, M = k >= 0 ? MED[k] : null, h = 64;
      rr(24, y, W - 48, h, 15, M ? M[3] : "rgba(255,255,255,0.05)");
      if(M){ x.save(); path(24, y, W - 48, h, 15); x.clip(); x.fillStyle = M[1]; x.fillRect(24, y, 4, h); x.restore(); }
      var cy = y + h / 2;
      if(M){ var g = x.createRadialGradient(54, cy - 6, 2, 60, cy, 20); g.addColorStop(0, M[0]); g.addColorStop(1, M[1]); circ(60, cy, 19, g); txt(R.r, 60, cy + 1, F("800", 18), M[4], "center"); }
      else { circ(60, cy, 18, "rgba(255,255,255,0.08)"); txt(R.r, 60, cy + 1, F("700", 16), "#e0e7ff", "center"); }
      var bx = W - 232, bw = 112;
      txt(fit(R.n, bx - 96 - 14, F("700", 19)), 96, y + 23, F("700", 19), "#ffffff");
      var mxp = 96, mf = F("500", 13);
      circ(mxp + 4, y + 46, 4, R.lc); mxp += 13; txt(R.lv, mxp, y + 46, mf, "#94a3b8"); mxp += tw(R.lv, mf) + 12;
      txt(R.t + " test", mxp, y + 46, mf, "#94a3b8"); mxp += tw(R.t + " test", mf) + 12;
      txt(R.pc + "%", mxp, y + 46, F("700", 13), R.pc >= 85 ? "#34d399" : R.pc >= 60 ? "#c7d2fe" : "#fbbf24"); mxp += tw(R.pc + "%", F("700", 13)) + 12;
      if(R.d && mxp < bx - 40) txt((R.d > 0 ? "▲ " : "▼ ") + Math.abs(R.d), mxp, y + 46, F("700", 13), R.d > 0 ? "#34d399" : "#f87171");
      rr(bx, cy - 4, bw, 8, 4, "rgba(255,255,255,0.10)");
      var fw = Math.max(8, bw * R.p / mx); rr(bx, cy - 4, fw, 8, 4, M ? lg(bx, 0, bx + fw, 0, M[2], M[1]) : lg(bx, 0, bx + fw, 0, "#818cf8", "#6366f1"));
      txt(R.p, W - 44, cy + 1, F("800", 27), M ? M[2] : "#ffffff", "right");
      y += h + 8; }
    if(D.idle && D.idle.length){
      var line = "", lines = [], lf = F("500", 14), mw = W - 48 - 32;
      for(i = 0; i < D.idle.length; i++){ var t2 = line ? line + ", " + D.idle[i] : D.idle[i]; if(tw(t2, lf) > mw && line){ lines.push(line); line = D.idle[i]; } else line = t2; }
      if(line) lines.push(line); if(lines.length > 2){ lines = lines.slice(0, 2); lines[1] = fit(lines[1] + " …", mw, lf); }
      var ih = 40 + 22 * lines.length;
      rr(24, y + 4, W - 48, ih, 15, "rgba(148,163,184,0.07)", "rgba(148,163,184,0.16)", 1);
      txt(D.idleT, 40, y + 26, F("700", 13), "#94a3b8");
      for(i = 0; i < lines.length; i++) txt(lines[i], 40, y + 50 + 22 * i, lf, "#cbd5e1");
      y += ih + 12; }
  } else {
    /* faollik halqasi + 4 plitka */
    var cx = 108, cyr = y + 92, R0 = 70;
    rr(24, y, W - 48, 190, 18, "rgba(255,255,255,0.045)", "rgba(255,255,255,0.07)", 1);
    x.lineCap = "round"; x.lineWidth = 16;
    x.strokeStyle = "rgba(255,255,255,0.09)"; x.beginPath(); x.arc(cx, cyr, R0, 0, Math.PI * 2); x.stroke();
    if(D.act > 0){ x.strokeStyle = lg(cx - R0, 0, cx + R0, 0, "#34d399", "#22d3ee"); x.beginPath(); x.arc(cx, cyr, R0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, D.act / Math.max(1, D.tot))); x.stroke(); }
    txt(D.act + "/" + D.tot, cx, cyr - 6, F("800", 30), "#ffffff", "center"); txt("faol o'quvchi", cx, cyr + 22, F("600", 12), "#94a3b8", "center");
    var tx0 = 206, tW = (W - 40 - tx0 - 10) / 2;
    for(i = 0; i < D.tiles.length && i < 4; i++){ var TX = tx0 + (i % 2) * (tW + 10), TY = y + 14 + Math.floor(i / 2) * 86, T = D.tiles[i];
      rr(TX, TY, tW, 76, 14, "rgba(255,255,255,0.05)");
      txt(fit(T[1], tW - 24, F("800", 26)), TX + 14, TY + 30, F("800", 26), T[2]); txt(T[0], TX + 14, TY + 58, F("600", 12), "#94a3b8"); }
    y += 206;
    txt(D.grewT, 30, y + 10, F("800", 13), "#a5b4fc"); y += 26;
    if(!D.grew.length){ rr(24, y, W - 48, 52, 14, "rgba(255,255,255,0.045)"); txt(D.grewE, W / 2, y + 26, F("500", 15), "#94a3b8", "center"); y += 62; }
    var gm = 1; for(i = 0; i < D.grew.length; i++) gm = Math.max(gm, D.grew[i].d);
    for(i = 0; i < D.grew.length; i++){ var G = D.grew[i];
      rr(24, y, W - 48, 46, 13, "rgba(255,255,255,0.045)");
      txt(i + 1, 46, y + 23, F("800", 15), "#7c89c9", "center");
      txt(fit(G.n, 190, F("700", 16)), 66, y + 23, F("700", 16), "#ffffff");
      var gx = 270, gw = W - 24 - 92 - gx;
      rr(gx, y + 18, gw, 10, 5, "rgba(255,255,255,0.08)"); var fw2 = Math.max(10, gw * G.d / gm); rr(gx, y + 18, fw2, 10, 5, lg(gx, 0, gx + fw2, 0, "#10b981", "#34d399"));
      txt("+" + G.d, W - 40, y + 23, F("800", 18), "#34d399", "right");
      y += 54; }
    if(D.champ){ y += 4; rr(24, y, W - 48, 58, 15, lg(24, 0, W - 24, 0, "rgba(245,179,36,0.22)", "rgba(245,179,36,0.06)"), "rgba(245,179,36,0.45)", 1);
      circ(52, y + 29, 14, lg(38, y + 15, 66, y + 43, "#fde68a", "#f59e0b")); txt("?", 52, y + 30, F("800", 16), "#4a2c00", "center");
      txt(D.champ[0], 78, y + 19, F("700", 12), "#fcd34d"); txt(fit(D.champ[1], W - 48 - 80, F("700", 17)), 78, y + 40, F("700", 17), "#ffffff");
      y += 70; }
  }
  /* pastki qism */
  y += 4; x.fillStyle = "rgba(255,255,255,0.10)"; x.fillRect(28, y, W - 56, 1);
  rr(28, y + 16, 30, 30, 8, "#1d2b5a", "#e8b23a", 1.5); txt("MS", 43, y + 31, F("800", 12), "#e8b23a", "center");
  txt("Milliy Sertifikat · Ona tili", 68, y + 31, F("600", 14), "#c7d2fe");
  txt(D.site, W - 30, y + 31, F("500", 13), "#7c89c9", "right");
  x.restore();
}
function cardHeight(D){
  var h = 112 + (D.chips && D.chips.length ? 72 : 0);
  if(D.k === "r"){ h += 36 + (D.rows.length ? 72 * D.rows.length : 80);
    if(D.idle && D.idle.length){ var lines = D.idle.join(", ").length > 55 ? 2 : 1; h += 40 + 22 * lines + 12 + 4; } }
  else { h += 206 + 26 + (D.grew.length ? 54 * D.grew.length : 62) + (D.champ ? 74 : 0); }
  return h + 4 + 62;
}
function cardChart(D){
  return `{type:'bar',data:{labels:[],datasets:[]},options:{responsive:false,animation:false,events:[],plugins:{legend:{display:false},title:{display:false},tooltip:{enabled:false}},scales:{x:{display:false},y:{display:false}}},` +
    `plugins:[{id:'msCard',afterDraw:function(c){(${drawCard.toString()})(c,${JSON.stringify(deepNew(D))});}}]}`;
}
const UZ_MON = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const uzDay = ms => { const k = dayKey(ms); return (+k.slice(8, 10)) + "-" + UZ_MON[+k.slice(5, 7) - 1]; };
const LVL = [[0, "Boshlovchi", "#94a3b8"], [150, "Izlanuvchi", "#38bdf8"], [400, "Bilimdon", "#34d399"], [750, "Zehnli", "#a78bfa"], [1200, "Olim", "#f472b6"], [1800, "Ekspert", "#fb923c"], [2400, "Afsona", "#fbbf24"]];
const lvlOf = p => { let l = LVL[0]; for(const x of LVL) if(p >= x[0]) l = x; return l; };
// Davr uchun to'liq jadval qatorlari (har davr — o'z statistikasi)
function tableRows(D, R){
  const W = R.W;
  const rows = R.rows.map(r => { const at = attemptsOf(D.R[r.u.id]).filter(a => a.at >= W.from && a.at < W.to);
    const sc = at.reduce((s, a) => s + (+a.score || 0), 0), tt = at.reduce((s, a) => s + (+a.total || 0), 0);
    const L = lvlOf(evPts(D, r.u.id, 0, Date.now() + 1));
    return { n: r.name, t: at.length, pc: pct(sc, tt), p: r.cur, d: r.d, z: !at.length && !r.cur, lv: L[1], lc: L[2], full: at.filter(a => a.score >= a.total).length }; })
    .sort((a, b) => (a.z - b.z) || b.p - a.p || b.t - a.t || a.n.localeCompare(b.n));
  let place = 0, last = null;
  rows.forEach((r, i) => { if(r.z){ r.r = rows.filter(x => !x.z).length + 1; return; } if(r.p !== last){ place = i + 1; last = r.p; } r.r = place; });
  return rows;
}
// Chiroyli matnli reyting (rasm chiqmasa): podium, monospace jadval, xulosa bloki
function ratingText(o){
  const pad = (v, n, right) => { v = String(v); if(v.length > n) v = v.slice(0, n - 1) + "…"; return right ? v.padStart(n) : v.padEnd(n); };
  const act = o.rows.filter(r => !r.z), idle = o.rows.filter(r => r.z);
  const HEAD = { d: "🌙 KUNLIK REYTING", w: "🏆 HAFTALIK REYTING", m: "🏛 OYLIK REYTING", a: "📚 UMUMIY REYTING" }[o.period] || "🏆 REYTING";
  const med = ["🥇", "🥈", "🥉"];
  let t = `<b>${HEAD}</b>\n👥 <b>${esc(o.scope)}</b>\n🗓 <i>${esc(o.rl)}</i>\n`;
  const pod = act.filter(r => r.p > 0).slice(0, 3);
  if(pod.length) t += "\n" + pod.map((r, i) => `${med[i]} <b>${esc(r.n)}</b> — <b>${r.p}</b> ball`).join("\n") + "\n";
  else t += "\nBu davrda hali ball yig'ilmadi — birinchi bo'ling! 💪\n";
  if(act.length){
    const NW = 16;   // telefonda bir qatorga sig'ishi uchun jami ~38 belgi
    const line = r => `${pad(r.r, 2, true)} ${pad(shortName(r.n), NW)} ${pad(r.p, 4, true)} ${pad(r.t, 3, true)} ${pad(r.t ? r.pc + "%" : "—", 4, true)} ${pad(r.d > 0 ? "+" + r.d : r.d < 0 ? String(r.d) : "·", 4, true)}`;
    t += `\n<pre>${esc(` # ${pad("Ism", NW)} Ball Tst    %  O's`)}\n${esc("─".repeat(NW + 23))}\n${act.slice(0, 30).map(r => esc(line(r))).join("\n")}</pre>\n`;
  }
  if(idle.length) t += `\n😴 <i>Test topshirmagan (${idle.length}): ${idle.slice(0, 20).map(r => esc(shortName(r.n))).join(", ")}${idle.length > 20 ? "…" : ""}</i>\n`;
  const sum = [`🔥 Faol: <b>${o.c.act}/${o.studs}</b> · 📝 ${o.c.tests} test${o.c.has ? ` · 🎯 o'rtacha <b>${o.c.avg}%</b>` : ""}`];
  if(o.grew && o.period !== "a") sum.push(`📈 Eng ko'p o'sgan: <b>${esc(o.grew.n)}</b> (+${o.grew.d})`);
  if(o.champ) sum.push(o.champ.trim());
  if(o.arena) sum.push(o.arena.trim());
  t += `\n<blockquote>${sum.join("\n")}</blockquote>\n🌐 ${o.site}`;
  return t.slice(0, 4090);
}
// Guruhga: 1) reyting kartasi (to'liq ro'yxat) + 2) xulosa kartasi — albom, tagida qisqa matn (v24)
async function groupReport(env, G, period, dbg){
  const D = await ctxData(env, { results: true, board: true });
  const R = groupData(D, G.gid, period), scope = gScopeName(D, G.gid), rl = rangeLabel(period, R.W);
  const rows = tableRows(D, R), c = R.cur;
  const TITLE = { d: "Kunlik reyting", w: "Haftalik reyting", m: "Oylik reyting", a: "Umumiy reyting" };
  const PER = { d: "KUNLIK", w: "HAFTALIK", m: "OYLIK", a: "UMUMIY" };
  const CMP = { d: "kechagiga nisbatan", w: "o'tgan haftaga nisbatan", m: "o'tgan oyga nisbatan", a: "" };
  const IDLE = { d: "BUGUN TEST TOPSHIRMAGAN", w: "BU HAFTA TEST TOPSHIRMAGAN", m: "BU OY TEST TOPSHIRMAGAN", a: "HALI TEST TOPSHIRMAGAN" };
  const site = siteUrl(env).replace(/^https?:\/\//, "");
  const date = period === "d" ? uzDay(Date.now()) : period === "a" ? "Butun davr" : uzDay(R.W.from) + " – " + uzDay(Date.now());
  const foot = `Faol: ${c.act}/${R.studs.length} · ${c.tests} test${c.has ? " · o'rtacha " + c.avg + "%" : ""}`;
  const act = rows.filter(r => !r.z), idle = rows.filter(r => r.z);
  const sumP = act.reduce((s, r) => s + (r.p || 0), 0), perfect = rows.reduce((s, r) => s + (r.full || 0), 0);
  const chips = [["FAOL", `${c.act} / ${R.studs.length}`, "#34d399"], ["TESTLAR", String(c.tests), "#60a5fa"], ["O'RTACHA", c.has ? c.avg + "%" : "—", "#fbbf24"], ["JAMI BALL", String(sumP), "#a78bfa"]];
  const pages = []; for(let i = 0; i < act.length; i += 15) pages.push(act.slice(i, i + 15));
  if(!pages.length) pages.push([]);
  // Kun savollari chempioni (viktorina) va Arena yetakchilari
  let champ = "", champC = null;
  if(period === "d" && gOn(G, "quiz")){ const Q = await DB.get(env, `tgqday/${G.chat}_${dayKey()}`); const l = Object.values((Q && Q.u) || {}).sort((a, b) => b.c - a.c || a.first - b.first);
    if(l.length && l[0].c > 0){ champ = `\n🧠 Kun savollari chempioni: <b>${esc(l[0].name)}</b> (${l[0].c}/${l[0].n} to'g'ri)`; champC = ["KUN SAVOLLARI CHEMPIONI", `${l[0].name} — ${l[0].c}/${l[0].n} to'g'ri`]; } }
  let arena = "";
  if(period === "w" && gOn(G, "arena")){
    const A = (await all(env, "arena")).filter(a => G.gid === "all" ? D.U[a.id] && D.U[a.id].role === "student" : (D.U[a.id] && D.gidOf(D.U[a.id]) === G.gid)).sort((x, y) => (y.sxp || 0) - (x.sxp || 0)).filter(a => a.sxp > 0).slice(0, 3);
    if(A.length){ arena = `\n⚔️ Arena ligasi: ` + A.map((a, i) => `${["🥇", "🥈", "🥉"][i]} ${esc(shortName(a.name || userName(D.U[a.id])))} ${a.sxp} XP`).join(" · ");
      champC = ["ARENA LIGASI YETAKCHISI", `${a0name(A[0], D)} — ${A[0].sxp} XP`]; }
  }
  const grewL = period === "a" ? act.slice().sort((a, b) => b.t - a.t).slice(0, 5).map(r => ({ n: r.n, d: r.t }))
    : rows.filter(r => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 5).map(r => ({ n: r.n, d: r.d }));
  const cards = pages.slice(0, 2).map((pg, k) => ({ k: "r", title: "REYTING", per: PER[period] + (pages.length > 1 ? ` ${k + 1}/${Math.min(2, pages.length)}` : ""), scope, date, site,
    chips: k === 0 ? chips : [], rows: pg.map(r => ({ r: r.r, n: r.n, lv: r.lv, lc: r.lc, t: r.t, pc: r.pc, p: r.p, d: period === "a" ? 0 : r.d })),
    empty: "Bu davrda hali hech kim test topshirmadi — birinchi bo'ling!",
    idleT: `${IDLE[period]} (${idle.length})`, idle: k === Math.min(2, pages.length) - 1 ? idle.slice(0, 40).map(r => shortName(r.n)) : [] }));
  cards.push({ k: "s", title: "XULOSA", per: PER[period], scope, date, site, chips: [], act: c.act, tot: R.studs.length,
    tiles: [["test topshirildi", String(c.tests), "#60a5fa"], ["o'rtacha natija", c.has ? c.avg + "%" : "—", "#fbbf24"], ["jami ball", String(sumP), "#a78bfa"], ["100% natija", String(perfect), "#34d399"]],
    grewT: period === "a" ? "ENG FAOLLAR · test soni" : "ENG KO'P O'SGANLAR · " + CMP[period], grewE: period === "a" ? "Hali test topshirilmagan" : "Bu davrda o'sish qayd etilmadi", grew: grewL, champ: champC });
  const pngs = [];
  for(const CD of cards){
    let png = null, why = "";
    try{ png = await chartPng(env, cardChart(CD), 600, cardHeight(CD)); if(png && png.length < 4000 && !env.__chart){ why = "kichik rasm " + png.length; png = null; } }catch(e){ why = e && e.message; }
    if(!png && CD.k === "r"){   // zaxira: oddiy JSON grafik (funksiyasiz)
      console.log("card png", why);
      const rs = CD.rows; const lab = rs.map(r => `${r.r}. ${shortName(r.n)} · ${r.t} test · ${r.pc}%`);
      const ch = hbar(`${TITLE[period]} · ${scope}`, `${rl} · ${R.studs.length} o'quvchi`, lab, rs.map(r => r.p), rs.map(r => r.r === 1 ? "#f5b324" : r.r === 2 ? "#cbd5e1" : r.r === 3 ? "#d97706" : "#6366f1"), "ball");
      ch.options.plugins.legend = { display: false };
      if(rs.length) try{ png = await chartPng(env, ch, 1000, Math.max(560, 170 + 44 * rs.length)); }catch(e){ console.log("bar png", e && e.message); if(dbg) dbg.push("grafik: " + (e && e.message)); }
    }
    if(png) pngs.push(png); else if(dbg) dbg.push((CD.k === "r" ? "reyting: " : "xulosa: ") + (why || "noma'lum"));
  }
  const top = act.filter(r => r.p > 0), grew = rows.filter(r => r.d > 0).sort((a, b) => b.d - a.d)[0];
  const cap = `🏆 <b>${TITLE[period]}</b> · ${esc(scope)}\n🗓 ${rl}\n\n` +
    (top[0] ? `🥇 <b>${esc(top[0].n)}</b> — ${top[0].p} ball` : "Bu davrda hali ball yig'ilmadi — birinchi bo'ling! 💪") +
    (grew && period !== "a" ? `\n📈 Eng ko'p o'sgan: <b>${esc(grew.n)}</b> (+${grew.d} ball)` : "") + champ + arena +
    `\n🔥 ${foot}\n🌐 ${siteUrl(env)}`;
  if(!pngs.length) return send(env, G.chat, ratingText({ period, title: TITLE[period], scope, rl, rows, grew, champ, arena, c, studs: R.studs.length, cmp: CMP[period], site: siteUrl(env) }));
  if(pngs.length === 1) return tgUpload(env, "sendPhoto", G.chat, "photo", pngs[0], "reyting.png", "image/png", { caption: cap.slice(0, 1020), parse_mode: "HTML" });
  const r = await tgUploadAlbum(env, G.chat, pngs, cap.slice(0, 1020));
  if(r && r.ok === false){ if(dbg) dbg.push("albom: " + (r.description || "")); return tgUpload(env, "sendPhoto", G.chat, "photo", pngs[0], "reyting.png", "image/png", { caption: cap.slice(0, 1020), parse_mode: "HTML" }); }
  return r;
}
const a0name = (a, D) => shortName(a.name || userName(D.U[a.id]));
async function tgUploadAlbum(env, chat, pngs, caption){
  caption = toNewW(caption);
  const media = pngs.map((_, i) => Object.assign({ type: "photo", media: "attach://p" + i }, i === 0 ? { caption, parse_mode: "HTML" } : {}));
  if(env.__tg){ SUB++; return env.__tg("sendMediaGroup", { chat_id: chat, media, files: pngs.length }); }
  const fd = new FormData(); fd.append("chat_id", String(chat)); fd.append("media", JSON.stringify(media));
  pngs.forEach((b, i) => fd.append("p" + i, new Blob([b], { type: "image/png" }), `natija${i + 1}.png`));
  try{ const r = await xfetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMediaGroup`, { method: "POST", body: fd }); return await r.json(); }
  catch(e){ return { ok: false, description: String(e) }; }
}
// Ustoz/adminga shaxsan: pasayganlar va kirmaganlar (rasm + ro'yxat)
async function staffDownReport(env, D, gid, period, chats){
  const R = groupData(D, gid, period); if(!R.fell.length && !R.idle.length) return;
  const scope = gScopeName(D, gid), rl = rangeLabel(period, R.W);
  const t = `📉 <b>${PER_TITLE[period]} — e'tibor kerak</b> · ${esc(scope)}\n🗓 ${rl}\n\n` +
    (R.fell.length ? `📉 <b>Pasayganlar (${R.fell.length}):</b>\n` + R.fell.slice(0, 15).map(r => `• ${esc(r.name)}: ${r.prev} → ${r.cur} (${r.d})`).join("\n") + "\n\n" : "") +
    (R.idle.length ? `😴 <b>Kirmagan / test topshirmagan (${R.idle.length}):</b>\n` + R.idle.slice(0, 25).map(r => "• " + esc(r.name)).join("\n") : "") +
    `\n\n<i>Ularga botda shaxsiy motivatsion eslatma yuborildi.</i>`;
  let png = null;
  if(R.fell.length){ try{ png = await chartPng(env, hbar("📉 Pasayganlar", `${scope} · ${rl}`, R.fell.slice(0, 10).map(r => shortName(r.name)), R.fell.slice(0, 10).map(r => -r.d), "#ef4444", "−ball"), 1000, 560); }catch(e){} }
  for(const c of chats){ if(png) await tgUpload(env, "sendPhoto", c, "photo", png, "pasayganlar.png", "image/png", { caption: t.slice(0, 1000), parse_mode: "HTML" }); else await send(env, c, t); }
}
// O'quvchiga 2 qatorli motivatsiya (siz)
const MOTIV_DOWN = [
  (n, a, b) => `${n}, o'tgan davrda ${a} ball yig'gan edingiz, hozir ${b} ta. Bugun bitta mavzu bilan qaytaramiz! 💪`,
  (n, a, b) => `${n}, natijangiz biroz pasaydi (${a} → ${b}). 15 daqiqa ajrating — kunlik savollar sizni kutmoqda! 🚀`,
  (n, a, b) => `${n}, siz ${a} ball olishga qodirsiz — buni allaqachon isbotlagansiz. Bugun yana boshlaymiz! 🔥`,
  (n, a, b) => `${n}, har bir chempionning sekin haftasi bo'ladi. Muhimi — qaytish. Bitta test bilan boshlang! ⭐`
];
const MOTIV_IDLE = [
  (n, d) => `${n}, ${d} kundan beri ko'rinmayapsiz, seriyangiz kutib turibdi. 10 daqiqa ajrating, kunlik savollar tayyor! 🔥`,
  (n, d) => `${n}, sizni sog'indik! ${d} kun o'tdi — bugun bitta mavzu bilan qaytsangiz, ertaga oson bo'ladi. 💪`,
  (n, d) => `${n}, Milliy sertifikat sari yo'l har kungi kichik qadamlardan iborat. Bugungi qadamingizni qo'ying! 🎯`,
  (n, d) => `${n}, ${d} kunlik tanaffus yetarli 🙂 Bugun 3 ta savol yechib, reytingga qayting! 🏆`
];
const motivPick = (arr, seed) => arr[hash(seed) % arr.length];

/* ——— Viktorina: Telegram quiz so'rovnomasi ——— */
async function groupQuiz(env, G){
  const D = await ctxData(env);
  const g = G.gid !== "all" ? D.G[G.gid] : null;
  let ids = g ? idsIn(g.open || {}).filter(id => TOPICS[id]) : [];
  if(!ids.length) ids = Object.keys(TOPICS).filter(id => !isKids(topicOf(id).course));
  const seed = hash(G.chat + dayKey() + Date.now());
  const pick3 = []; for(let i = 0, h = seed; i < 3 && ids.length; i++){ h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; pick3.push(ids[h % ids.length]); }
  const qs = (await bookQuestions(env, pick3, 8, seed)).filter(q => q.q.length <= 290 && q.o.every(o => o.length <= 95));
  const used = new Set(G.qused || []);
  const q = qs.find(x => !used.has(hash(x.q) % 1e9)) || qs[0];
  if(!q) return null;
  const r = await tg(env, "sendPoll", { chat_id: G.chat, question: "🧠 " + q.q, options: q.o.map(o => ({ text: o })), type: "quiz", correct_option_id: q.a, is_anonymous: false,
    explanation: (q.e ? "💡 " + q.e : "To'g'ri javob: " + q.o[q.a]).slice(0, 195), open_period: 0 });
  if(r.ok && r.result && r.result.poll){
    await DB.set(env, "tgquiz/" + r.result.poll.id, { chat: G.chat, gid: G.gid, a: q.a, at: Date.now(), day: dayKey() }, false);
    await DB.set(env, "tggroups/" + G.chat, { qused: [...(G.qused || []).slice(-150), hash(q.q) % 1e9] });
  }
  return r;
}
// Viktorina javobi: hisob + platformaga ulangan o'quvchiga +2 Arena XP (kunlik o'qish chegarasi 60 ichida)
async function onPollAnswer(env, pa){
  const Q = await DB.get(env, "tgquiz/" + pa.poll_id); if(!Q) return;
  const ok = (pa.option_ids || [])[0] === Q.a, tgId = pa.user && pa.user.id; if(!tgId) return;
  const key = `tgqday/${Q.chat}_${Q.day}`, doc = (await DB.get(env, key)) || { u: {} }, u = Object.assign({}, doc.u || {});
  const C = await getChat(env, tgId); const uid = C.uid || null;
  const me = u[tgId] || { n: 0, c: 0, name: [pa.user.first_name, pa.user.last_name].filter(Boolean).join(" ") || "—", uid, first: 0 };
  me.n++; if(ok){ me.c++; if(!me.first) me.first = Date.now(); }
  if(uid){ const D = await ctxData(env); if(D.U[uid]) me.name = userName(D.U[uid]); }
  u[tgId] = me; await DB.set(env, key, { u });
  if(ok && uid){
    const a = await DB.get(env, "arena/" + uid);
    if(a && a.open !== true){ const d = arDayNum(), st = a.stDay === d ? (a.stx || 0) : 0, add = Math.min(2, 60 - st);
      if(add > 0) await DB.set(env, "arena/" + uid, { xp: (a.xp || 0) + add, sxp: (a.sxp || 0) + add, stDay: d, stx: st + add }); }
  }
}

/* ——— Cron: guruh vazifalari ——— */
async function groupCron(env, t, hm, day, sys){
  const groups = await all(env, "tggroups"); if(!groups.length) return;
  const mins = s => { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); };
  // 1) rasmli hisobotlarni navbatga qo'yish
  const plan = [];
  if(hm >= 21 * 60 && sys.gD !== day) plan.push(["gD", "d", "daily"]);
  if(t.wd === 1 && hm >= 10 * 60 && sys.gW !== day) plan.push(["gW", "w", "weekly"]);
  if(day.slice(8) === "01" && hm >= 10 * 60 + 30 && sys.gM !== day) plan.push(["gM", "m", "monthly"]);
  for(const [k, period, on] of plan){
    await DB.set(env, "tgsys/state", { [k]: day });
    for(const G of groups) if(gOn(G, on)) await DB.set(env, "tggpost/" + Date.now().toString(36) + rnd(4), { chat: G.chat, period, at: Date.now() }, false);
    if(period !== "d"){ // ustoz/adminga pasayganlar va kirmaganlar (shaxsiy)
      await DB.set(env, "tggpost/" + Date.now().toString(36) + rnd(4), { staff: true, period, at: Date.now() + 1 }, false);
    }
  }
  // 2) navbatdan bittasini bajarish
  if(SUB < subLimit(env) - 14){
    const jobs = (await DB.list(env, "tggpost")).sort((a, b) => a.at - b.at);
    const j = jobs[0];
    if(j){ await DB.del(env, "tggpost/" + j.id);
      try{
        if(j.staff){ const D = await ctxData(env, { results: true, board: true }); const TU = await byId(env, "tgusers");
          for(const g of D.groups){ const chats = D.users.filter(u => (u.role === "admin" || (u.role === "teacher" && g.teacherId === u.id)) && TU[u.id] && TU[u.id].chat).map(u => TU[u.id].chat);
            if(chats.length && SUB < subLimit(env) - 6) await staffDownReport(env, D, g.id, j.period, chats); } }
        else { const G = groups.find(x => String(x.chat) === String(j.chat)); if(G) await groupReport(env, G, j.period); }
      }catch(e){ console.log("gpost", e && (e.stack || e)); }
      return;
    }
  }
  // 3) viktorina: har guruhda belgilangan vaqtlarda (bir daqiqada bitta guruh)
  for(const G of groups){
    if(!gOn(G, "quiz")) continue;
    const slots = (G.qt || QT_PRESETS[0]).slice(0, Math.max(1, Math.min(5, G.qn || 3)));
    const ql = G.ql || {};
    const slot = slots.find(s => hm >= mins(s) && hm < mins(s) + 90 && ql[s] !== day);
    if(!slot) continue;
    await DB.set(env, "tggroups/" + G.chat, { ql: Object.assign({}, ql, { [slot]: day }) });
    try{ const r = await groupQuiz(env, G); if(r && !r.ok && (r.error_code === 403 || r.error_code === 400)) await DB.del(env, "tggroups/" + G.chat); }catch(e){ console.log("quiz", e && e.message); }
    return;
  }
  // 4) e'lonlar: yangi turnir / Arena vazifasi, tugagan turnir natijalari (5 daqiqada bir)
  if(t.m % 5 === 0 && SUB < subLimit(env) - 10){
    const since = sys.gNews || Date.now() - 10 * 60000, done = new Set(sys.gTourDone || []);
    const [tours, tasks] = await Promise.all([all(env, "arenaTour"), all(env, "arenaTask")]);
    const D = await ctxData(env);
    for(const T of tours.filter(x => toMs(x.at) > since)) for(const G of groups) if(gOn(G, "news"))
      await send(env, G.chat, `🏁 <b>Yangi turnir: ${esc(T.title)}</b>\n🗓 ${fmtDate(toMs(T.start))} ${tzNow(toMs(T.start)).h}:${String(tzNow(toMs(T.start)).m).padStart(2, "0")} dan · ${T.n || 10} ta savol\nPlatformada ⚔️ Arena → Turnirlar. Omad! 🍀`);
    for(const T of tasks.filter(x => toMs(x.at) > since)) for(const G of groups) if(gOn(G, "news") && (G.gid === "all" || G.gid === T.grp))
      await send(env, G.chat, `🎟 <b>Yangi Arena vazifasi</b>${G.gid === "all" ? " · " + esc(groupName(D.G[T.grp])) : ""}\n${esc(T.title)}${T.due ? "\n⏰ Muddat: " + esc(T.due) : ""}`);
    const fin = tours.filter(x => toMs(x.end) < Date.now() && toMs(x.end) > Date.now() - 3 * DAYMS && !done.has(x.id));
    for(const T of fin.slice(0, 2)){
      done.add(T.id);
      const res = (await DB.query(env, "arenaTourRes", "tid", T.id)).sort((a, b) => b.score - a.score || a.t - b.t);
      if(!res.length) continue;
      for(const G of groups){ if(!gOn(G, "tour")) continue;
        const l = G.gid === "all" ? res : res.filter(r => r.grp === G.gid || D.gidOf(D.U[r.uid] || {}) === G.gid); if(!l.length) continue;
        await send(env, G.chat, `🏆 <b>Turnir yakunlandi: ${esc(T.title)}</b>\n\n` + l.slice(0, 10).map((r, i) => `${["🥇", "🥈", "🥉"][i] || (i + 1) + "."} ${esc(r.name)} — ${r.score} ball (${r.c}/${r.n})`).join("\n") + `\n\nIshtirokchilar: ${l.length} · Tabriklaymiz! 🎉`); }
    }
    await DB.set(env, "tgsys/state", { gNews: Date.now(), gTourDone: [...done].slice(-40) });
  }
}

/* ——— Esse (45-topshiriq): qo'lyozma rasm/PDF → AI (rasmiy mezon, 24 ball) → essays/{uid_mid} ———
   Natijani faqat server yozadi (o'quvchi ballni o'zgartira olmaydi); o'qituvchi "teacher" maydoni orqali bahoni tasdiqlaydi/o'zgartiradi. */
const ESSAY_MIME = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
async function handleEssay(req, env){
  if(!env.FB_SA) return json({ error: "Server sozlanmagan (FB_SA)." }, 503);
  if(!env.GEMINI_API_KEY) return json({ error: "AI ulanmagan: admin Cloudflare'da GEMINI_API_KEY ni kiritishi kerak." }, 503);
  const uid = await apiAuth(req, env); if(!uid) return json({ error: "Tizimga qayta kiring." }, 401);
  let b = {}; try{ b = await req.json(); }catch(e){ return json({ error: "Fayl juda katta yoki noto'g'ri so'rov." }, 400); }
  const mid = String(b.mid || "").replace(/[^\w-]/g, "").slice(0, 20); if(!mid) return json({ error: "Mock topilmadi." }, 400);
  const id = uid + "_" + mid;
  const [old, res, u] = await Promise.all([DB.get(env, "essays/" + id), DB.get(env, "mockres/" + id), DB.get(env, "users/" + uid)]);
  if(!u) return json({ error: "Foydalanuvchi topilmadi." }, 403);
  if(!res) return json({ error: "Avval mock javoblarini yuboring." }, 409);
  if(old && (old.tries || 0) >= 2) return json({ error: "Esse 2 marta tekshirildi. Qayta tekshirish uchun o'qituvchingizga murojaat qiling.", essay: old }, 409);
  const files = (Array.isArray(b.files) ? b.files : []).slice(0, 8).map(f => ({ mime: String((f && f.mime) || ""), data: String((f && f.data) || "") }))
    .filter(f => ESSAY_MIME.test(f.mime) && f.data.length > 200 && /^[A-Za-z0-9+/=]+$/.test(f.data));
  if(!files.length) return json({ error: "Rasm (JPG/PNG) yoki PDF fayl yuboring." }, 400);
  if(files.reduce((s, f) => s + f.data.length, 0) > 14e6) return json({ error: "Fayllar hajmi juda katta (jami 10 MB gacha)." }, 413);
  // Topshiriq (vaziyat) — mock data.json dagi "essay" maydoni
  let task = "";
  try{ const u2 = new URL("/mocks/" + mid + "/data.json", req.url); const d = await (env.ASSETS ? await env.ASSETS.fetch(new Request(u2)) : await fetch(u2)).json(); task = String((d.essay && (d.essay.text || d.essay)) || "").slice(0, 3000); }catch(e){}
  if(!task && /^x/.test(mid)){ try{ const d = await DB.get(env, "mockdata/" + mid); task = String((d && d.essay && (d.essay.text || d.essay)) || "").slice(0, 3000); }catch(e){} }
  const prompt = (task ? "TOPSHIRIQ (vaziyat):\n" + task + "\n\n" : "Topshiriq matni berilmagan: vaziyatni esse mazmunidan aniqlab, shunga ko'ra baholang.\n\n") +
    "Ilova qilingan qo'lyozmani (" + files.length + " ta fayl, sahifalar tartibida) mezon asosida baholang va faqat JSON qaytaring.";
  // Esse: kuchliroq model (ESSAY_MODEL yoki gemini-2.5-pro) va fikrlash rejimi — qo'lyozmani o'qish va mezon bo'yicha aniq baholash uchun
  const r = env.__essayAI ? await env.__essayAI({ system: ESSAY_SYSTEM, prompt, files }) : await askGemini(env, { system: ESSAY_SYSTEM, prompt, images: files, json: true, max: 24000, think: 8192, temp: 0.2, models: [env.ESSAY_MODEL, "gemini-2.5-pro", "gemini-2.5-flash"] });
  if(!r.text) return json({ error: "AI hozir javob bera olmadi. Birozdan keyin qayta urinib ko'ring.", detail: r.err }, 502);
  const E = essayFromAI(r.text); if(E.error) return json({ error: E.error }, 502);
  const doc = Object.assign(E, { uid, mid, name: userName(u), title: res.title || mid, at: Date.now(), tries: ((old && old.tries) || 0) + 1, provider: r.provider || "", teacher: null });
  // O'qituvchi/adminning Telegramiga: fayllar + qisqa natija (bot ulangan bo'lsa)
  if(env.TG_TOKEN){
    try{
      const D = await ctxData(env); const chats = [...(await staffChatsFor(env, D, D.U[uid] || u))].slice(0, 5);
      const cap = `📝 <b>Esse</b> · ${esc(doc.name)}\n📋 ${esc(doc.title)}\n🤖 AI bahosi: <b>${doc.total} / 24</b> → ${doc.s75} / 75${E.status !== "ok" ? "\n⚠️ " + esc(ESSAY_STATUS[E.status]) : ""}${E.readable ? "" : "\n⚠️ Qo'lyozma o'qilmadi — qo'lda tekshiring"}\nSaytda: Mock → natijalar → Esse — tasdiqlang yoki o'zgartiring.`;
      const fids = [];
      for(const c of chats){
        for(let i = 0; i < files.length; i++){
          const f = files[i], bin = Uint8Array.from(atob(f.data), ch => ch.charCodeAt(0)), pdf = f.mime === "application/pdf";
          const m = await tgUpload(env, "sendDocument", c, "document", bin, `esse_${mid}_${i + 1}.${pdf ? "pdf" : f.mime.split("/")[1]}`, f.mime, i === files.length - 1 ? { caption: cap, parse_mode: "HTML" } : {});
          if(m && m.ok && fids.length < files.length && c === chats[0]){ const dd = m.result.document || {}; fids.push({ fid: dd.file_id || "", mime: f.mime }); }
        }
      }
      if(fids.length) doc.files = fids;
    }catch(e){}
  }
  await DB.set(env, "essays/" + id, doc, false);
  return json({ essay: doc });
}
async function handleEssayFile(req, env){
  const uid = await apiAuth(req, env); if(!uid) return json({ error: "Tizimga qayta kiring." }, 401);
  let b = {}; try{ b = await req.json(); }catch(e){}
  const e = await DB.get(env, "essays/" + String(b.id || "").replace(/[^\w-]/g, "")); if(!e) return json({ error: "Topilmadi" }, 404);
  const D = await ctxData(env); const me = D.U[uid];
  if(e.uid !== uid && !(me && ["admin", "subadmin", "teacher"].includes(me.role) && canSeeUser({ uid, role: me.role, user: me }, D.U[e.uid], D))) return json({ error: "Ruxsat yo'q" }, 403);
  const f = (e.files || [])[+b.i || 0]; if(!f || !f.fid || !env.TG_TOKEN) return json({ error: "Fayl saqlanmagan" }, 404);
  const g = await tg(env, "getFile", { file_id: f.fid }); if(!g.ok) return json({ error: "Fayl olinmadi" }, 502);
  const fr = await xfetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${g.result.file_path}`);
  return new Response(fr.body, { headers: { "content-type": f.mime || "application/octet-stream", "cache-control": "private, max-age=3600" } });
}

/* ——— Sayt chaqiradigan API ——— */
async function apiAuth(req, env){
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if(!tok) return null;
  try{ return await verifyIdToken(env, tok); }catch(e){ return null; }
}
async function handleTgApi(req, env, path){
  if(!env.TG_TOKEN || !env.FB_SA) return json({ error: "Bot hali sozlanmagan." }, 503);
  SUB = 0;
  const uid = await apiAuth(req, env); if(!uid) return json({ error: "Tizimga qayta kiring." }, 401);
  if(path === "/api/tg/code"){
    const code = await makeCode(env, { type: "c", uid }, 1 / 96);   // 15 daqiqa
    const bot = await botUsername(env);
    return json({ link: `https://t.me/${bot}?start=c_${code}`, bot });
  }
  if(path === "/api/tg/status"){
    const t = await DB.get(env, "tgusers/" + uid);
    return json({ linked: !!(t && t.chat), bot: await botUsername(env) });
  }
  if(path === "/api/tg/unlink"){
    const t = await DB.get(env, "tgusers/" + uid);
    if(t && t.chat){ await DB.set(env, "tgchats/" + t.chat, { uid: undefined, role: "guest", st: undefined }); await send(env, t.chat, "ℹ️ Akkauntingiz saytdan turib botdan uzildi.", { reply_markup: { remove_keyboard: true } }); }
    await DB.del(env, "tgusers/" + uid).catch(() => {});
    return json({ ok: true });
  }
  if(path === "/api/tg/pay"){                    // sayt: to'lov turini tanladi → bot havolasi
    let b = {}; try{ b = await req.json(); }catch(e){}
    try{
      const it = await makeIntent(env, uid, String(b.kind || ""), b.kind === "en" ? +b.pack : +b.months);
      const bot = await botUsername(env);
      return json({ link: `https://t.me/${bot}?start=y_${it.code}`, bot, desc: it.desc, amount: it.amount });
    }catch(e){ return json({ error: e.message || "Xatolik" }, 400); }
  }
  if(path === "/api/tg/payopts"){                // sayt: mavjud to'lov turlari va narxlari (server hisoblaydi)
    const D = await ctxData(env); const u = D.U[uid]; if(!u) return json({ opts: [] });
    const p = (await cfgDoc(env, "pay")) || {};
    return json({ opts: u.role === "student" ? await payOptions(env, u, D) : [], hasCard: !!String(first(p, ["card", "cardNumber"]) || "").replace(/\D/g, ""), bot: await botUsername(env) });
  }
  if(path === "/api/tg/pays" || path === "/api/tg/paydecide" || path === "/api/tg/payfile"){   // saytdagi admin: kutilayotgan cheklar
    const D = await ctxData(env); const me = D.U[uid];
    if(!me || !["admin", "subadmin", "teacher"].includes(me.role)) return json({ error: "Ruxsat yo'q" }, 403);
    const V = { uid, role: me.role, user: me, chat: null, C: {} };
    let b = {}; try{ b = await req.json(); }catch(e){}
    if(path === "/api/tg/pays"){
      const list = (await all(env, "tgpay")).filter(r => canSeeUser(V, D.U[r.uid], D) && (r.status === "new" || Date.now() - (r.done || r.at || 0) < 14 * DAYMS))
        .sort((x, y) => (x.status === "new" ? 0 : 1) - (y.status === "new" ? 0 : 1) || (y.at || 0) - (x.at || 0)).slice(0, 60)
        .map(r => ({ id: r.id, uid: r.uid, name: userName(D.U[r.uid]), login: (D.U[r.uid] || {}).login || "", group: groupName(D.G[r.gid]), kind: r.kind || "course", what: r.what || KIND_NAME[r.kind || "course"], amount: r.amount || 0, months: r.months || 0, pack: r.pack || 0, note: r.note || "", at: r.at, status: r.status, res: r.res || "", reason: r.reason || "", byName: r.byName || "", ft: r.ft }));
      return json({ list, staffLinked: (await staffChatsFor(env, D, me)).length > 0 });
    }
    if(path === "/api/tg/payfile"){
      const r = await DB.get(env, "tgpay/" + String(b.id || "")); if(!r || !canSeeUser(V, D.U[r.uid], D)) return json({ error: "Topilmadi" }, 404);
      const f = await tg(env, "getFile", { file_id: r.fid }); if(!f.ok) return json({ error: "Fayl olinmadi" }, 502);
      const fr = await xfetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${f.result.file_path}`);
      return new Response(fr.body, { headers: { "content-type": r.ft === "photo" ? "image/jpeg" : (fr.headers.get("content-type") || "application/octet-stream"), "cache-control": "private, max-age=3600" } });
    }
    const opt = b.opt == null ? null : String(b.opt);
    const r = await payApply(env, V, String(b.id || ""), opt, opt == null ? String(b.reason || "").slice(0, 120) : "");
    return r.err ? json({ error: r.err }, 400) : json(r);
  }
  if(path === "/api/tg/notify"){                 // test tugagach sayt chaqiradi
    const cfg = await botCfg(env); if(!cfg.resultMsgOn) return json({ ok: true, skipped: "off" });
    const [res, tu, u] = await Promise.all([DB.get(env, "results/" + uid), DB.get(env, "tgusers/" + uid), DB.get(env, "users/" + uid)]);
    const at = attemptsOf(res); const a = at[at.length - 1]; if(!a) return json({ ok: true, skipped: "none" });
    const stamp = a.at || at.length;
    if(tu && tu.lastRes === stamp) return json({ ok: true, skipped: "dup" });
    const D = await ctxData(env); const g = D.G[D.gidOf(u || {})]; const pass = +(g && g.pass) || BOT.PASS_DEFAULT;
    const p = pct(a.score, a.total);
    const t = `📝 <b>Test yakunlandi</b>\n${esc(testTitle(a))}\n\nNatija: <b>${a.score}/${a.total}</b> (${p}%) ${bar(p)}\n` + (p >= pass ? `✅ O'tish chegarasidan (${pass}%) o'tdingiz! 🎉` : `⚠️ O'tish chegarasi ${pass}%. Xatolar ustida ishlab, qayta urinib ko'ring.`);
    let n = 0;
    if(tu && tu.chat){ const C = await getChat(env, tu.chat); if(notifOn(C, "res") && !C.blocked){ await send(env, tu.chat, t, ik([[B("📊 Natijalarim", "m:res"), B("⚡ Kunlik savollar", "m:daily")]])); n++; } }
    if(cfg.parentOn) for(const pc of await parentChats(env, uid)){ await send(env, pc, `👨‍👩‍👧 <b>${esc(userName(u))}</b> test topshirdi:\n${esc(testTitle(a))} — <b>${a.score}/${a.total}</b> (${p}%) ${p >= pass ? "✅" : "⚠️"}`); n++; }
    if(tu) await DB.set(env, "tgusers/" + uid, { lastRes: stamp });
    return json({ ok: true, sent: n });
  }
  return json({ error: "Not found" }, 404);
}

/* ═══════════════════ AUDIOKITOBLAR ═══════════════════
   Admin botga /audio yozadi → nom → muallif → audio fayllar (bir yoki bir nechta qism, muqova rasmi, yoki to'g'ridan mp3 havola) → ✅ Tayyor.
   Firestore: audiobooks/{id} = { id, title, author, duration, fileUrl, cover, parts:[{fid|url, dur, size, name, mime}], createdAt, by }
   Qismlar yuklanayotganda (bir vaqtda kelgan fayllar yo'qolmasligi uchun) har biri alohida audioparts/{id}_{msgId} hujjatiga yoziladi, "Tayyor"da kitobga yig'iladi.
   Sayt: GET /api/audio — ro'yxat; GET /audio/{id}/{n} — n-qism oqimi (Range qo'llab-quvvatlanadi); GET /audio/{id}/cover — muqova.
   Telegram Bot API faqat 20 MB gacha faylni uzatadi — kattaroq kitob qismlarga bo'lib yuboriladi yoki havola beriladi. */
const AU_MAX = 20 * 1024 * 1024;
const auStaff = V => V.role === "admin" || V.role === "subadmin";
const auDur = s => { s = Math.round(+s || 0); if(!s) return ""; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} soat ${m} daq` : m ? `${m} daq` : `${s} son`; };
const auList = env => cached("audiobooks", 60000, async () => (await DB.list(env, "audiobooks")).filter(b => b.parts && b.parts.length).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
async function audioMenu(env, V, editMsg){
  if(!auStaff(V)) return send(env, V.chat, "Bu bo'lim faqat admin uchun.");
  const L = await auList(env);
  const rows = L.slice(0, 40).map(b => [B(`🎧 ${b.title}${b.author ? " — " + b.author : ""}`.slice(0, 60), "au:v:" + b.id)]);
  rows.unshift([B("➕ Yangi audiokitob qo'shish", "au:new")]);
  const t = `🎧 <b>Audiokitoblar</b> — ${L.length} ta\n\nSaytda o'quvchilar «🎧 Audiokitoblar» bo'limida tinglaydi.\nYangi kitob: <b>➕</b> tugmasi yoki /audio.`;
  return editMsg ? edit(env, V.chat, editMsg, t, ik(rows)) : send(env, V.chat, t, ik(rows));
}
async function audioCard(env, V, id, mid){
  const b = await DB.get(env, "audiobooks/" + id); if(!b) return edit(env, V.chat, mid, "Kitob topilmadi (o'chirilgan bo'lishi mumkin).", ik([[B("⬅️ Ro'yxat", "au:l")]]));
  const parts = b.parts || [];
  const t = `🎧 <b>${esc(b.title)}</b>${b.author ? "\n✍️ " + esc(b.author) : ""}\n\n📀 Qismlar: <b>${parts.length}</b>${b.duration ? " · ⏱ " + auDur(b.duration) : ""}\n🖼 Muqova: ${b.cover ? "bor" : "yo'q"}\n🔗 <a href="${siteUrl(env)}/audio/${id}/0">1-qismni tinglash</a>`;
  return edit(env, V.chat, mid, t, ik([[B("➕ Qism qo'shish", "au:add:" + id), B("🗑 O'chirish", "au:del:" + id)], [B("⬅️ Ro'yxat", "au:l")]]));
}
async function audioCallback(env, V, b, c, mid){
  if(!auStaff(V)) return;
  if(b === "l") return audioMenu(env, V, mid);
  if(b === "v") return audioCard(env, V, c, mid);
  if(b === "new"){ await setState(env, V.chat, "au1"); return send(env, V.chat, "🎧 <b>Yangi audiokitob</b>\n\n1/3. Kitob <b>nomini</b> yozing:", backKb); }
  if(b === "add"){
    const bk = await DB.get(env, "audiobooks/" + c); if(!bk) return send(env, V.chat, "Kitob topilmadi.");
    await setState(env, V.chat, "au3", { id: c, title: bk.title, author: bk.author || "", add: 1 });
    return send(env, V.chat, `🎧 <b>${esc(bk.title)}</b> ga yangi qismlarni yuboring (hozir ${(bk.parts || []).length} ta). Tugagach ✅ <b>Tayyor</b> bosing.`, ik([[B("✅ Tayyor", "au:ok:" + c), B("❌ Bekor", "au:no:" + c)]]));
  }
  if(b === "del") return edit(env, V.chat, mid, "🗑 Audiokitob saytdan o'chirilsinmi? Bu qaytarib bo'lmaydi.", ik([[B("🗑 Ha, o'chirish", "au:dok:" + c), B("Bekor", "au:v:" + c)]]));
  if(b === "dok"){ await DB.del(env, "audiobooks/" + c); delete CACHE.audiobooks; return audioMenu(env, V, mid); }
  if(b === "no"){
    await setState(env, V.chat, null);
    for(const p of await DB.query(env, "audioparts", "book", c)) await DB.del(env, "audioparts/" + p.id).catch(() => {});
    return edit(env, V.chat, mid, "❌ Bekor qilindi.");
  }
  if(b === "ok") return audioFinish(env, V, c, mid);
}
// Yuklash jarayonidagi xabarlar (nom, muallif, fayllar)
async function audioState(env, V, msg, st){
  const chat = V.chat, text = (msg.text || "").trim(), d = st.d || {};
  if(st.s === "au1"){
    if(!text) return send(env, chat, "Kitob nomini matn qilib yozing:");
    await setState(env, chat, "au2", { title: text.slice(0, 120) });
    return send(env, chat, "2/3. <b>Muallifni</b> yozing (bilmasangiz «-» yozing):");
  }
  if(st.s === "au2"){
    if(!text) return send(env, chat, "Muallif ismini matn qilib yozing (yoki «-»):");
    const id = rnd(12).toLowerCase();
    await setState(env, chat, "au3", { id, title: d.title, author: text === "-" ? "" : text.slice(0, 80) });
    return send(env, chat, `3/3. Endi <b>audio fayllarni</b> yuboring — bitta yoki bir nechta qism (tartib bilan; kanaldan forward qilsa ham bo'ladi).\n\n🖼 Muqova kerak bo'lsa — rasm yuboring.\n🔗 Fayl o'rniga to'g'ridan mp3 havola (https://…mp3) yuborsangiz ham bo'ladi.\n⚠️ Botga har bir fayl <b>20 MB</b> gacha. Kattasini platformadan yuklang: Admin → 🎧 Audiokitoblar → ➕ Kitob qo'shish.\n\nTugagach ✅ <b>Tayyor</b> bosing.`, ik([[B("✅ Tayyor", "au:ok:" + id), B("❌ Bekor", "au:no:" + id)]]));
  }
  if(st.s !== "au3") return;
  const id = d.id;
  if(msg.photo){
    const ph = msg.photo[msg.photo.length - 1];
    await DB.set(env, "audioparts/" + id + "_cover", { book: id, cover: ph.file_id, at: Date.now() }, false);
    return send(env, chat, "🖼 Muqova qabul qilindi.");
  }
  const f = msg.audio || msg.voice || (msg.document && /^audio\/|ogg|mpeg|mp4|m4a|aac|opus|wav/i.test((msg.document.mime_type || "") + " " + (msg.document.file_name || "")) ? msg.document : null);
  let part = null;
  if(f){
    if(f.file_size && f.file_size > AU_MAX) return send(env, chat, `⚠️ Bu fayl katta (${(f.file_size / 1048576).toFixed(1)} MB), platformadan yuklang:\n${siteUrl(env)}`);
    part = { fid: f.file_id, dur: f.duration || 0, size: f.file_size || 0, name: (f.title || f.file_name || "").slice(0, 100), mime: f.mime_type || "audio/mpeg" };
  } else if(/^https?:\/\/\S+$/i.test(text)) part = { url: text.slice(0, 500), dur: 0, name: "" };
  else if(msg.document) return send(env, chat, "⚠️ Bu audio fayl emas. MP3/M4A/OGG yuboring.");
  else return send(env, chat, "Audio fayl, muqova rasmi yoki mp3 havola yuboring. Tugagach ✅ Tayyor bosing.", ik([[B("✅ Tayyor", "au:ok:" + id), B("❌ Bekor", "au:no:" + id)]]));
  await DB.set(env, "audioparts/" + id + "_" + String(msg.message_id).padStart(9, "0"), Object.assign({ book: id, ord: msg.message_id, at: Date.now() }, part), false);
  await setState(env, chat, "au3", d);   // 30 daqiqalik muddatni yangilash
  return tg(env, "setMessageReaction", { chat_id: chat, message_id: msg.message_id, reaction: [{ type: "emoji", emoji: "👌" }] });
}
async function audioFinish(env, V, id, mid){
  const C = await getChat(env, V.chat); const d = (C.st && C.st.s === "au3" && C.st.d && C.st.d.id === id) ? C.st.d : null;
  const ps = await DB.query(env, "audioparts", "book", id);
  const cov = ps.find(p => p.cover); const files = ps.filter(p => !p.cover).sort((a, b) => a.ord - b.ord);
  const old = await DB.get(env, "audiobooks/" + id);
  if(!d && !old) return edit(env, V.chat, mid, "Yuklash muddati tugagan. /audio dan qaytadan boshlang.");
  const parts = ((old && old.parts) || []).concat(files.map(p => { const o = { dur: p.dur || 0, name: p.name || "" }; if(p.fid){ o.fid = p.fid; o.size = p.size || 0; o.mime = p.mime || "audio/mpeg"; } else o.url = p.url; return o; }));
  if(!parts.length) return send(env, V.chat, "Hali birorta audio fayl yuborilmadi. Faylni yuboring, keyin ✅ Tayyor bosing.");
  const book = {
    id, title: (old && old.title) || d.title, author: (old && old.author) || (d && d.author) || "",
    duration: parts.reduce((s, p) => s + (p.dur || 0), 0), fileUrl: "/audio/" + id + "/0",
    cover: cov ? cov.cover : (old && old.cover) || "", parts, createdAt: (old && old.createdAt) || Date.now(), updatedAt: Date.now(), by: V.uid || ""
  };
  await DB.set(env, "audiobooks/" + id, book, false);
  for(const p of ps) await DB.del(env, "audioparts/" + p.id).catch(() => {});
  await setState(env, V.chat, null);
  await send(env, V.chat, `✅ <b>${esc(book.title)}</b> saytga qo'shildi!\n📀 ${parts.length} qism${book.duration ? " · ⏱ " + auDur(book.duration) : ""}`, menuKb(env, V.role));
  return audioMenu(env, V);
}
// Sayt uchun: ro'yxat va oqim
async function audioApi(req, env, url){
  if(!env.FB_SA) return json({ books: [] });
  if(url.pathname === "/api/audio"){
    if(req.method === "POST"){   // saytdagi admin: o'chirish
      const uid = await apiAuth(req, env); if(!uid) return json({ error: "Tizimga qayta kiring." }, 401);
      const u = await DB.get(env, "users/" + uid); if(!u || !["admin", "subadmin"].includes(u.role)) return json({ error: "Ruxsat yo'q" }, 403);
      let body = {}; try{ body = await req.json(); }catch(e){}
      if(body.del){ const id = String(body.del).replace(/[^a-z0-9]/gi, ""); const old = await DB.get(env, "audiobooks/" + id);
        await DB.del(env, "audiobooks/" + id); delete CACHE.audiobooks;
        // Storage'dagi fayllar yo'li — sayt ularni o'zi o'chiradi
        return json({ ok: true, sp: old ? (old.parts || []).map(p => p.sp).concat(old.coverSp || []).filter(Boolean) : [] }); }
      if(body.add) return audioAdd(env, uid, body.add);
      return json({ error: "Noma'lum amal" }, 400);
    }
    const L = await auList(env);
    return json({ books: L.map(b => ({ id: b.id, title: b.title, author: b.author || "", duration: b.duration || 0, cover: b.cover || b.coverUrl ? `/audio/${b.id}/cover` : "", fileUrl: `/audio/${b.id}/0`, createdAt: b.createdAt || 0,
      parts: (b.parts || []).map((p, i) => ({ n: i, name: p.name || "", dur: p.dur || 0, src: `/audio/${b.id}/${i}` })) })) }, 200);
  }
  const m = url.pathname.match(/^\/audio\/([a-z0-9]{4,40})\/(\d{1,4}|cover)$/i);
  if(!m) return new Response("Not found", { status: 404 });
  const b = (await auList(env)).find(x => x.id === m[1]) || await DB.get(env, "audiobooks/" + m[1]);
  if(!b) return new Response("Topilmadi", { status: 404 });
  const p = m[2] === "cover" ? (b.coverUrl ? { url: b.coverUrl } : b.cover ? { fid: b.cover, mime: "image/jpeg" } : null) : (b.parts || [])[+m[2]];
  if(!p) return new Response("Topilmadi", { status: 404 });
  if(p.url) return Response.redirect(p.url, 302);
  const fp = await cached("tgf:" + p.fid, 50 * 60000, async () => { const r = await tg(env, "getFile", { file_id: p.fid }); return r.ok ? r.result.file_path : null; });
  if(!fp){ delete CACHE["tgf:" + p.fid]; return new Response("Fayl Telegramdan olinmadi (20 MB dan katta bo'lishi mumkin).", { status: 502 }); }
  const h = {}; const rg = req.headers.get("range"); if(rg) h.range = rg;
  const r = await fetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${fp}`, { headers: h });
  if(!r.ok && r.status !== 206){ delete CACHE["tgf:" + p.fid]; return new Response("Fayl olinmadi", { status: 502 }); }
  const out = new Headers({ "content-type": p.mime || (/\.(ogg|oga)$/i.test(fp) ? "audio/ogg" : /\.m4a$/i.test(fp) ? "audio/mp4" : "audio/mpeg"), "accept-ranges": "bytes", "cache-control": "public, max-age=86400" });
  for(const k of ["content-length", "content-range"]) if(r.headers.get(k)) out.set(k, r.headers.get(k));
  return new Response(r.body, { status: r.status, headers: out });
}

// Saytdan (Firebase Storage orqali) yuklangan kitob yoki qismlar: { id, title, author, pos, parts:[{url, sp, dur, size, mime, name}], cover:{url, sp} }
const AU_URL = /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com|[a-z0-9-]+\.firebasestorage\.app)\//i;
async function audioAdd(env, uid, a){
  const id = String(a.id || "");
  if(!/^[a-z0-9]{4,40}$/.test(id)) return json({ error: "Noto'g'ri kitob ID" }, 400);
  const parts = (Array.isArray(a.parts) ? a.parts : []).slice(0, 300).filter(p => p && AU_URL.test(String(p.url || ""))).map(p => ({
    url: String(p.url).slice(0, 1000), sp: String(p.sp || "").startsWith("audiobooks/" + id + "/") ? String(p.sp).slice(0, 300) : "",
    dur: Math.max(0, Math.round(+p.dur || 0)), size: Math.max(0, +p.size || 0), mime: /^audio\/[\w.+-]+$/.test(p.mime || "") ? p.mime : "audio/mpeg", name: String(p.name || "").slice(0, 100) }));
  if(!parts.length) return json({ error: "Audio fayl topilmadi" }, 400);
  const old = await DB.get(env, "audiobooks/" + id);
  const title = (old && old.title) || String(a.title || "").trim().slice(0, 120);
  if(!title) return json({ error: "Kitob nomini yozing" }, 400);
  const all = ((old && old.parts) || []).slice(), at = Math.min(all.length, Math.max(0, (+a.pos || 0) - 1));
  if(+a.pos >= 1) all.splice(at, 0, ...parts); else all.push(...parts);
  const cv = a.cover && AU_URL.test(String(a.cover.url || "")) ? a.cover : null;
  const book = Object.assign({}, old || {}, {
    id, title, author: (old && old.author) || String(a.author || "").trim().slice(0, 80), parts: all,
    duration: all.reduce((s, p) => s + (p.dur || 0), 0), fileUrl: "/audio/" + id + "/0",
    createdAt: (old && old.createdAt) || Date.now(), updatedAt: Date.now(), by: (old && old.by) || uid });
  if(!book.cover) book.cover = "";
  if(cv){ book.coverUrl = String(cv.url).slice(0, 1000); book.coverSp = String(cv.sp || "").startsWith("audiobooks/" + id + "/") ? String(cv.sp).slice(0, 300) : ""; }
  await DB.set(env, "audiobooks/" + id, book, false); delete CACHE.audiobooks;
  return json({ ok: true, id, parts: all.length });
}

/* ——— Webhook va sozlash ——— */
async function setupBot(env, origin){
  const base = (origin || siteUrl(env)).replace(/\/$/, "");
  const r = await tg(env, "setWebhook", { url: base + "/tg/webhook", secret_token: env.TG_SECRET, allowed_updates: ["message", "callback_query", "my_chat_member", "poll_answer"], max_connections: 20 });
  await tg(env, "setMyCommands", { commands: [
    { command: "start", description: "Boshlash / qayta kirish" }, { command: "menu", description: "Asosiy menyu" },
    { command: "help", description: "Yordam" }, { command: "cancel", description: "Bekor qilish" }, { command: "logout", description: "Botdan chiqish" }] });
  await tg(env, "setMyCommands", { scope: { type: "all_group_chats" }, commands: [
    { command: "ulash", description: "Guruhni platformaga ulash (ustoz/admin)" }, { command: "sozlash", description: "Guruh sozlamalari" },
    { command: "reyting", description: "Reyting rasmi: kunlik / haftalik / oylik / umumiy" }, { command: "uzish", description: "Botni guruhdan uzish" }] });
  await tg(env, "setChatMenuButton", { menu_button: { type: "web_app", text: "Platforma", web_app: { url: siteUrl(env) } } });
  await tg(env, "setMyShortDescription", { short_description: "Milliy Sertifikat · Ona tili: kunlik savollar, natijalar, reyting, AI ustoz, esse tekshiruvi va to'lovlar." });
  await tg(env, "setMyDescription", { description: "Milliy Sertifikat · Ona tili platformasining rasmiy boti.\n\n📘 Universal qo'llanma, 5-sinf ona tili, 36 ta badiiy asar, adabiyot nazariyasi\n⚡ Har kuni xatolaringizga mos savollar\n📊 Natija va reyting\n🤖 AI ustoz (savol yoki test rasmini yuboring)\n💳 To'lov cheki\n👨‍👩‍👧 Ota-onalar uchun hisobot\n\nBoshlash uchun Start bosing." });
  return r;
}
async function handleTg(req, env, ctx, url){
  if(url.pathname === "/tg/webhook"){
    if(req.method !== "POST") return new Response("ok");
    if(!env.TG_SECRET || req.headers.get("x-telegram-bot-api-secret-token") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
    let upd; try{ upd = await req.json(); }catch(e){ return new Response("bad", { status: 400 }); }
    ctx.waitUntil(handleUpdate(env, upd));
    return new Response("ok");
  }
  if(url.pathname === "/tg/setup"){
    if(!env.TG_SECRET || url.searchParams.get("key") !== env.TG_SECRET) return new Response("Kalit noto'g'ri", { status: 403 });
    const miss = ["TG_TOKEN", "TG_SECRET", "FB_SA", "FIREBASE_API_KEY"].filter(k => !env[k]);
    if(miss.length) return json({ ok: false, error: "Yetishmayotgan sozlamalar: " + miss.join(", ") }, 400);
    try{ saInfo(env); await saToken(env); }catch(e){ return json({ ok: false, error: "FB_SA xato: " + e.message }, 400); }
    const r = await setupBot(env, url.origin);
    const me = await tg(env, "getMe", {});
    return json({ ok: !!r.ok, webhook: r, bot: me.result && me.result.username, next: "Telegramda botni oching va /start bosing" });
  }
  if(url.pathname === "/tg/cron"){                    // qo'lda sinash: /tg/cron?key=TG_SECRET
    if(!env.TG_SECRET || url.searchParams.get("key") !== env.TG_SECRET) return new Response("Kalit noto'g'ri", { status: 403 });
    await runCron(env); return json({ ok: true, subrequests: SUB });
  }
  return new Response("Not found", { status: 404 });
}

export default {
  async fetch(req, env, ctx){
    const url = new URL(req.url);
    if(url.pathname === "/api/essay" || url.pathname === "/api/essay/file"){
      if(req.method !== "POST") return json({ error: "Faqat POST." }, 405);
      try{ return await (url.pathname === "/api/essay" ? handleEssay(req, env) : handleEssayFile(req, env)); }catch(e){ return json({ error: "Esse xizmatida xatolik: " + (e && e.message) }, 500); }
    }
    if(url.pathname === "/api/ai"){
      if(req.method === "GET") return aiGet({ env: aiEnv(env) });
      if(req.method !== "POST") return json({ error: "Faqat POST." }, 405);
      return handleAI(req, env);
    }
    // Sayt sozlamasi: Cloudflare'da FIREBASE_CONFIG kiritilgan bo'lsa — shundan (build'ga bog'liq emas)
    if(url.pathname === "/config.js" && (env.FIREBASE_CONFIG || env.FIREBASE_API_KEY)) return configJs(env);
    if(url.pathname === "/api/tg/app"){
      if(req.method !== "POST") return json({ error: "Faqat POST." }, 405);
      try{ return await handleAppApi(req, env); }catch(e){ return json({ error: "Xatolik: " + (e && e.message) }, 500); }
    }
    if(url.pathname === "/api/audio" || url.pathname.startsWith("/audio/")){
      try{ return await audioApi(req, env, url); }catch(e){ return json({ error: "Audio xizmatida xatolik: " + (e && e.message) }, 500); }
    }
    if(url.pathname === "/tg/app") return appPage();
    if(url.pathname.startsWith("/api/tg/")){
      if(req.method !== "POST") return json({ error: "Faqat POST." }, 405);
      try{ return await handleTgApi(req, env, url.pathname); }catch(e){ return json({ error: "Bot xizmatida xatolik: " + (e && e.message) }, 500); }
    }
    if(url.pathname.startsWith("/tg/")) return handleTg(req, env, ctx, url);
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response("Not found", { status: 404 });
  },
  async scheduled(event, env, ctx){ ctx.waitUntil(runCron(env)); }
};
