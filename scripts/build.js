// Cloudflare Pages build paytida ishlaydi (Build command: node scripts/build.js, Build output: dist).
// Saytga kerakli fayllarni dist/ ga ko'chiradi va Environment variables dagi Firebase kalitlaridan dist/config.js yaratadi.
// Ichki fayllar (scripts/, firestore.rules, SOZLASH.md) dist ga tushmaydi — saytda ochiq turmaydi.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "dist");
const env = process.env;
const KEYS = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
const ENV_NAMES = {
  apiKey: "FIREBASE_API_KEY", authDomain: "FIREBASE_AUTH_DOMAIN", projectId: "FIREBASE_PROJECT_ID",
  storageBucket: "FIREBASE_STORAGE_BUCKET", messagingSenderId: "FIREBASE_MESSAGING_SENDER_ID", appId: "FIREBASE_APP_ID"
};

// 1-usul: FIREBASE_CONFIG ga Firebase'dan nusxalangan butun "firebaseConfig = {...}" matni qo'yiladi
function parseSnippet(text) {
  const out = {};
  if (!text) return out;
  try { const j = JSON.parse(text); if (j && typeof j === "object") return j; } catch (e) {}
  for (const k of KEYS) {
    const m = new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`).exec(text);
    if (m) out[k] = m[1].trim();
  }
  return out;
}
function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f)); }
  else fs.copyFileSync(src, dst);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ["index.html", "mavzular", "_headers", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", ".well-known", "mock.html", "mockcore.js", "mocks"]) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) copy(p, path.join(OUT, f));
}

const cfg = parseSnippet(env.FIREBASE_CONFIG);
for (const k of KEYS) { const v = (env[ENV_NAMES[k]] || "").trim(); if (v) cfg[k] = v; }
if (cfg.projectId && !cfg.authDomain) cfg.authDomain = cfg.projectId + ".firebaseapp.com";
let ready = !!(cfg.apiKey && cfg.projectId && cfg.appId);

let body;
if (!ready) {
  // Kalit kiritilmagan, lekin repodagi config.js to'ldirilgan bo'lsa — o'shani ishlatamiz
  const cur = fs.existsSync(path.join(ROOT, "config.js")) ? fs.readFileSync(path.join(ROOT, "config.js"), "utf8") : "";
  if (/apiKey"?\s*:\s*"[^"]+"/.test(cur)) { body = cur; ready = true; console.log("[config] repodagi config.js ishlatildi."); }
}
if (!body) {
  const final = {};
  for (const k of KEYS) final[k] = ready ? String(cfg[k] || "") : "";
  body = "// Bu fayl Cloudflare Pages build paytida avtomatik yaratiladi (scripts/build.js).\n" +
    "// Qiymatlarni Cloudflare → Workers & Pages → loyiha → Settings → Variables and Secrets bo'limida o'zgartiring.\n" +
    "window.FIREBASE_CONFIG = " + JSON.stringify(final, null, 2) + ";\n";
}
// Worker rejimida: kalitlar build paytida ko'rinmasa config.js yozilmaydi — uni Worker o'zi
// Cloudflare'dagi FIREBASE_CONFIG (Runtime Secret) dan har so'rovda beradi (worker.js → /config.js).
if (ready) fs.writeFileSync(path.join(OUT, "config.js"), body);
else console.log("[config] config.js ni Worker beradi (FIREBASE_CONFIG — Runtime variables and secrets).");

const n = fs.existsSync(path.join(OUT, "mavzular")) ? fs.readdirSync(path.join(OUT, "mavzular")).length : 0;
console.log(`[build] dist tayyor: index.html + ${n} ta mavzu fayli.`);
if (ready) console.log("[config] Firebase ulandi: loyiha = " + (cfg.projectId || "(config.js)"));
else console.log("[config] Build'da Firebase kalitlari yo'q — bu normal: Worker FIREBASE_CONFIG ni ishlatadi.");
if (!env.GEMINI_API_KEY) console.log("[ai] Eslatma: GEMINI_API_KEY build paytida ko'rinmaydi — bu normal (u Secret, faqat funksiya ishlaganda o'qiladi).");
