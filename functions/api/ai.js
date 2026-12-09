// Cloudflare Pages Function: /api/ai
// 1) Foydalanuvchining Firebase tokenini tekshiradi (Firestore orqali)
// 2) Kunlik limitni hisoblaydi (aiuse/{uid} — qoidalar limitdan oshishga yo'l qo'ymaydi)
// 3) Google Gemini (bepul API kaliti) ga so'rov yuboradi; ishlamasa Cloudflare Workers AI ga o'tadi
// Kalitlar faqat Cloudflare sozlamalarida turadi: GEMINI_API_KEY (Secret), FIREBASE_CONFIG yoki FIREBASE_PROJECT_ID.

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest", "gemini-2.5-flash-lite"];
const CF_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const DAY = 86400000;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export function projectIdOf(env) {
  if (env.FIREBASE_PROJECT_ID) return String(env.FIREBASE_PROJECT_ID).trim();
  const t = env.FIREBASE_CONFIG || "";
  try { const j = JSON.parse(t); if (j.projectId) return j.projectId; } catch (e) {}
  const m = /["']?projectId["']?\s*:\s*["']([^"']+)["']/.exec(t);
  return m ? m[1].trim() : "";
}

export function decodeToken(tok) {
  try {
    const p = tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const s = atob(p + "===".slice((p.length + 3) % 4));
    return JSON.parse(decodeURIComponent(Array.from(s, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
  } catch (e) { return null; }
}

// ---------- Kunlik limit (Firestore REST, foydalanuvchining o'z tokeni bilan) ----------
export async function countUse(projectId, uid, token, fetcher = fetch) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/aiuse/${uid}`;
  const auth = { authorization: "Bearer " + token, "content-type": "application/json" };
  for (let i = 0; i < 4; i++) {
    const today = Math.floor(Date.now() / DAY);
    const g = await fetcher(url, { headers: auth });
    let n = 1, pre;
    if (g.status === 404) pre = "currentDocument.exists=false";
    else if (g.ok) {
      const d = await g.json(), f = d.fields || {};
      const day = +((f.d && f.d.integerValue) || 0), cnt = +((f.n && f.n.integerValue) || 0);
      n = day === today ? cnt + 1 : 1;
      pre = "currentDocument.updateTime=" + encodeURIComponent(d.updateTime);
    }
    else if (g.status === 401) return { ok: false, status: 401 };
    else if (g.status === 403) return { ok: false, status: 403 };
    else return { ok: false, status: 502 };
    const body = { fields: { d: { integerValue: String(today) }, n: { integerValue: String(n) } } };
    const w = await fetcher(url + "?" + pre, { method: "PATCH", headers: auth, body: JSON.stringify(body) });
    if (w.ok) return { ok: true, n };
    if (w.status === 403) return { ok: false, status: 429 };   // qoidalar rad etdi: limit tugagan yoki AI o'chirilgan
    if (w.status === 401) return { ok: false, status: 401 };
    // 400/409 FAILED_PRECONDITION — boshqa so'rov bir vaqtda yozdi: qayta urinamiz
  }
  return { ok: false, status: 503 };
}

// ---------- Gemini ----------
function geminiBody(b) {
  const contents = b.messages && b.messages.length
    ? b.messages.map(m => ({ role: m.role === "assistant" || m.role === "model" ? "model" : "user", parts: [{ text: String(m.text ?? m.content ?? "") }] }))
    : [{ role: "user", parts: [{ text: String(b.prompt || "") }] }];
  const gc = { maxOutputTokens: b.max, temperature: b.temp ?? 0.4 };
  if (b.json) gc.responseMimeType = "application/json";
  // Rasmlar (mock PDF qoralamasi uchun): oxirgi foydalanuvchi xabariga qo'shiladi
  if (b.images && b.images.length) {
    const last = contents[contents.length - 1];
    b.images.forEach(im => last.parts.push({ inlineData: { mimeType: im.mime, data: im.data } }));
  }
  const body = { contents, generationConfig: gc };
  if (b.system) body.systemInstruction = { parts: [{ text: b.system }] };
  return body;
}
export async function askGemini(env, b, fetcher = fetch) {
  const key = env.GEMINI_API_KEY; if (!key) return { err: "kalit yo'q" };
  const base = b.models && b.models.length ? [...new Set([...b.models.filter(Boolean), ...GEMINI_MODELS])] : GEMINI_MODELS;
  const models = env.GEMINI_MODEL && !(b.models && b.models.length) ? [env.GEMINI_MODEL, ...base.filter(m => m !== env.GEMINI_MODEL)] : base;
  let last = "";
  for (const model of models) {
    const body = geminiBody(b);
    // b.think — chuqur tahlil (esse) uchun fikrlash byudjeti; aks holda tezkor rejim
    if (b.think && /2\.5|latest|[3-9]\./.test(model)) body.generationConfig.thinkingConfig = { thinkingBudget: b.think };
    else if (/2\.5-pro/.test(model)) continue;
    else if (/2\.5|latest/.test(model)) body.generationConfig.thinkingConfig = { thinkingBudget: 0 };
    try {
      const r = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body)
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) { last = model + ": " + r.status; if (r.status === 401 || r.status === 403) break; continue; }
      const c = j && j.candidates && j.candidates[0];
      const text = c && c.content && (c.content.parts || []).map(p => p.text || "").join("");
      if (text && text.trim()) return { text, provider: "Gemini · " + model };
      last = model + ": bo'sh javob";
    } catch (e) { last = model + ": " + (e && e.message); }
  }
  return { err: last };
}

// ---------- Cloudflare Workers AI (zaxira) ----------
export async function askWorkersAI(env, b) {
  if (!env.AI || !env.AI.run) return { err: "Workers AI ulanmagan" };
  const msgs = [];
  if (b.system) msgs.push({ role: "system", content: b.system + (b.json ? "\nFaqat toza JSON qaytar, boshqa hech narsa yozma." : "") });
  if (b.messages && b.messages.length) b.messages.forEach(m => msgs.push({ role: m.role === "assistant" || m.role === "model" ? "assistant" : "user", content: String(m.text ?? m.content ?? "") }));
  else msgs.push({ role: "user", content: String(b.prompt || "") });
  try {
    const model = env.CF_AI_MODEL || CF_MODEL;
    const r = await env.AI.run(model, { messages: msgs, max_tokens: b.max });
    const text = r && (typeof r.response === "string" ? r.response : r.response != null ? JSON.stringify(r.response) : "");
    if (text && text.trim()) return { text, provider: "Workers AI · " + model.split("/").pop() };
    return { err: "bo'sh javob" };
  } catch (e) { return { err: String(e && e.message || e) }; }
}

export function cleanBody(raw) {
  const b = raw && typeof raw === "object" ? raw : {};
  const max = Math.min(4096, Math.max(64, Math.round(+b.max || 900)));
  const system = String(b.system || "").slice(0, 4000);
  const prompt = String(b.prompt || "").slice(0, 16000);
  const messages = Array.isArray(b.messages) ? b.messages.slice(-16).map(m => ({ role: m && m.role === "assistant" ? "assistant" : "user", text: String((m && (m.text ?? m.content)) || "").slice(0, 6000) })).filter(m => m.text) : null;
  if (messages && messages.length && messages[messages.length - 1].role !== "user") messages.pop();
  // Rasmlar: ko'pi bilan 6 ta, har biri ~1.5 MB gacha (base64), faqat png/jpeg/webp
  const images = Array.isArray(b.images) ? b.images.slice(0, 6).map(im => ({ mime: /^image\/(png|jpeg|webp)$/.test(im && im.mime) ? im.mime : "", data: String((im && im.data) || "") }))
    .filter(im => im.mime && im.data.length > 100 && im.data.length < 2000000 && /^[A-Za-z0-9+/=]+$/.test(im.data)) : [];
  return { max, system, prompt, messages: messages && messages.length ? messages : null, json: !!b.json, images };
}

export async function onRequestGet({ env }) {
  return json({ ok: true, gemini: !!env.GEMINI_API_KEY, workersAI: !!(env.AI && env.AI.run), firebase: !!projectIdOf(env) });
}

export async function onRequestPost({ request, env }) {
  const projectId = projectIdOf(env);
  if (!projectId) return json({ error: "Server sozlanmagan: FIREBASE_CONFIG kiritilmagan." }, 500);
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const p = token && decodeToken(token);
  if (!p || !p.user_id || p.aud !== projectId || (p.exp || 0) * 1000 < Date.now()) return json({ error: "Tizimga qayta kiring." }, 401);
  let raw; try { raw = await request.json(); } catch (e) { return json({ error: "Noto'g'ri so'rov." }, 400); }
  const b = cleanBody(raw);
  if (!b.prompt && !b.messages) return json({ error: "Savol bo'sh." }, 400);
  if (!env.GEMINI_API_KEY && !(env.AI && env.AI.run)) return json({ error: "AI ulanmagan: admin Cloudflare'da GEMINI_API_KEY yoki Workers AI (AI) ni sozlashi kerak." }, 503);

  // Limit (token haqiqiyligini ham Firestore tekshiradi)
  let use;
  try { use = await countUse(projectId, p.user_id, token); } catch (e) { use = { ok: false, status: 502 }; }
  if (!use.ok) {
    const msg = use.status === 429 ? "Bugungi AI limiti tugadi yoki admin AI ni o'chirgan. Ertaga yana urinib ko'ring."
      : use.status === 401 ? "Tizimga qayta kiring."
      : use.status === 403 ? "Ruxsat yo'q (Firestore qoidalari yangilanmagan bo'lishi mumkin)."
      : "AI limitini tekshirib bo'lmadi. Birozdan keyin urinib ko'ring.";
    return json({ error: msg }, use.status === 429 ? 429 : use.status === 401 ? 401 : use.status === 403 ? 403 : 503);
  }

  let r = await askGemini(env, b);
  if (!r.text && !b.images.length) { const w = await askWorkersAI(env, b); if (w.text) r = w; else r = { err: (r.err || "") + " | " + (w.err || "") }; }
  if (!r.text) return json({ error: "AI hozir javob bera olmadi. Birozdan keyin urinib ko'ring.", detail: r.err }, 502);
  return json({ text: r.text, provider: r.provider, used: use.n });
}
