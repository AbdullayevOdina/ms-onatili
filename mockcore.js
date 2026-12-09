/* Mock testlar uchun umumiy hisob-kitob: javobni tekshirish, xom ball, Rash bahosi, sertifikat.
   index.html (platforma) va mock.html (test oynasi) ikkalasi ham shu faylni ishlatadi. */
(function(){
const MC = {};
MC.LAST_OPEN = 44; MC.ESSAY_N = 45;
MC.RASCH_AI = "Rash modeli (milliy sertifikat baholash tizimi): har bir o'quvchi qobiliyati θ (teta) va har bir savol qiyinligi b bitta logit shkalasida o'lchanadi. To'g'ri javob ehtimoli P = 1 / (1 + e^-(θ − b)). Ball oddiy to'g'ri javoblar soni emas: qiyin savolga to'g'ri javob ko'proq, oson savolga xato ko'proq ta'sir qiladi; ochiq savollar (36–44, a va b bandlar) og'irroq. θ eng katta ehtimollik usulida topiladi va 0–75 shkalaga o'tkaziladi. Darajalar: A+ 70–75, A 65–69,9, B+ 60–64,9, B 55–59,9, C+ 50–54,9, C 46–49,9, 46 dan past — daraja yo'q. Ona tilida test qismi (1–44) Rash bo'yicha 75 ballik, 45-topshiriq esse rasmiy mezon (12 band × 2 = 24 ball) bo'yicha baholanib 75 ballik shkalaga o'tkaziladi (ball × 75 / 24); yakuniy ball — ikkalasining o'rtachasi, daraja shu yakuniy balldan. Natija taxminiy, rasmiy sertifikat emas; savollar qiyinligi platforma natijalari bo'yicha kalibrlanadi.";
// ---- Alifbo: eski lotin (oʻ gʻ sh ch) → yangi (ö ğ ş ç). Tekshiruvda ikkalasi teng qabul qilinadi ----
// Yangi alifbo (2027): Oʻ→Ö, Gʻ→Ğ, Sh→Ş, Ch→Ç; tutuq belgisi ʼ. Lotincha xorijiy nomlar o'zgarmaydi.
const KEEP = /\b(?:Chrome|Chat\w*|Push|Flash\w*|English|Cash\w*|Sheets|Shift|Touch|Fetch|Match|Sketch|Watch\w*|Search|Rasch|Microsoft|Windows|Android|iPhone|Google|Gemini|Cloudflare|GitHub|Telegram|Firebase|Click|Payme|Uzcard|Humo|Visa|Excel|Word|PDF|PNG|JPG|JPEG|WebP|HTML|CSV|JSON|ID|AI|XP|OTM|DTM|Esc|Enter)\b/g;
MC.toNew = function(s){
  s = String(s == null ? "" : s); if(!/[OoGgSsCcʻʼ‘’`']/.test(s)) return s;
  const keep = []; s = s.replace(/(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.[\w.]+|@\w+|\b[\w-]+\.(?:md|js|mjs|json|jsonc|html|txt|png|pdf|sh|toml)\b|\/[a-z_]+\b|\b[A-Z0-9]*_[A-Z0-9_]+\b/g, m => (keep.push(m), "\u0001" + (keep.length - 1) + "\u0002")).replace(KEEP, m => (keep.push(m), "\u0001" + (keep.length - 1) + "\u0002"));
  return s
    .replace(/([OoGg])[\u2018\u02BB\u0060\u2019\u02BC']/g, (m, c) => ({ O: "Ö", o: "ö", G: "Ğ", g: "ğ" }[c]))
    .replace(/S[Hh]/g, "Ş").replace(/sh/g, "ş").replace(/C[Hh]/g, "Ç").replace(/ch/g, "ç")
    .replace(/(\p{L})[\u2019\u02BC\u2018\u0060'](?=\p{L})/gu, "$1ʼ")
    .replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]);
};
// Eski yozuvga (PDF shriftlarida Ş/Ğ yo'q bo'lgan joylar uchun)
MC.toOld = s => String(s == null ? "" : s).replace(/Ö/g, "O'").replace(/ö/g, "o'").replace(/Ğ/g, "G'").replace(/ğ/g, "g'").replace(/Ş/g, "Sh").replace(/ş/g, "sh").replace(/Ç/g, "Ch").replace(/ç/g, "ch").replace(/ʼ/g, "'");
/* Sahifadagi barcha matnni yangi alifboda ko'rsatish (MutationObserver + canvas).
   O'tkazib yuboriladi: kiritish maydonlari, kod, [data-nt] (login, parol, havolalar). */
MC.liveAlphabet = function(root){
  if(MC._live || typeof document === "undefined") return; MC._live = 1;
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE|NOSCRIPT|svg|math)$/i;
  const bad = el => { for(let e = el; e && e.nodeType === 1; e = e.parentNode){ if(SKIP.test(e.nodeName) || (e.hasAttribute && (e.hasAttribute("data-nt") || e.isContentEditable)) || (e.classList && (e.classList.contains("katex") || e.classList.contains("MathJax")))) return true; if(e.nodeName === "MJX-CONTAINER") return true; } return false; };
  const fixText = n => { const v = n.nodeValue; if(!v || v.length < 2 || bad(n.parentNode)) return; const w = MC.toNew(v); if(w !== v) n.nodeValue = w; };
  const fixAttr = el => { if(el.nodeType !== 1 || bad(el)) return; ["placeholder", "title", "aria-label", "alt"].forEach(a => { const v = el.getAttribute && el.getAttribute(a); if(v){ const w = MC.toNew(v); if(w !== v) el.setAttribute(a, w); } }); if(el.nodeName === "OPTION" || el.nodeName === "OPTGROUP"){ const l = el.getAttribute("label"); if(l) el.setAttribute("label", MC.toNew(l)); } };
  const walk = node => { if(node.nodeType === 3) return fixText(node); if(node.nodeType !== 1 || bad(node)) return; fixAttr(node);
    const tw = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n; while((n = tw.nextNode())){ if(n.nodeType === 3) fixText(n); else fixAttr(n); } };
  const R = root || document.body; walk(R); try{ document.title = MC.toNew(document.title); }catch(e){}
  new MutationObserver(ms => { for(const m of ms){ if(m.type === "characterData") fixText(m.target); else if(m.type === "attributes") fixAttr(m.target); else m.addedNodes.forEach(walk); } })
    .observe(R, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt", "label"] });
  // Canvas (reyting rasmlari, sertifikat) — chiziladigan matn ham yangi alifboda
  try{ const P = CanvasRenderingContext2D.prototype; ["fillText", "strokeText", "measureText"].forEach(f => { const o = P[f]; P[f] = function(t, ...a){ return o.call(this, typeof t === "string" ? MC.toNew(t) : t, ...a); }; }); }catch(e){}
  // Toast/alert/confirm/prompt matnlari
  ["alert", "confirm", "prompt"].forEach(f => { const o = window[f]; if(o) window[f] = function(t, ...a){ return o.call(window, typeof t === "string" ? MC.toNew(t) : t, ...a); }; });
};
const normWord = s => MC.toNew(String(s || "")).toLowerCase().replace(/[«»"“”„.,;:!?()\[\]]/g, " ").replace(/[-–—]/g, "-").replace(/\s+/g, " ").trim();
MC.sameText = (a, b) => normWord(a) === normWord(b) && normWord(a) !== "";
// ---- Ochiq javoblar: matematik ifodani songa aylantirish ----
MC.num = function(s){
  s = String(s || "").trim().toLowerCase(); if(!s) return null;
  s = s.replace(/−|–/g, "-").replace(/,/g, ".").replace(/×|·/g, "*").replace(/:/g, "/").replace(/\^/g, "**")
    .replace(/arctg|arctan/g, "T").replace(/\bln\b|ln/g, "L").replace(/pi|π/g, "(P)").replace(/\be\b/g, "(E)").replace(/sqrt/g, "√");
  for(let k = 0; k < 4; k++) s = s.replace(/([√TL])\s*([0-9.]+|\(P\)|\(E\))/g, "$1($2)");
  s = s.replace(/√/g, "S").replace(/(\d|\))\s*(\(|S|T|L)/g, "$1*$2").replace(/\)\s*(\d|\()/g, ")*$1");
  if(!/^[0-9+\-*/().\sPSELT]*$/.test(s)) return null;
  try{ const v = Function("P", "S", "E", "L", "T", "return (" + s + ")")(Math.PI, Math.sqrt, Math.E, Math.log, Math.atan); return Number.isFinite(v) ? v : null; }catch(e){ return null; }
};
const norm = s => String(s || "").toLowerCase().replace(/−|–/g, "-").replace(/,/g, ".").replace(/\s+/g, "").replace(/[{}]/g, "").replace(/pi/g, "π").replace(/sqrt/g, "√");
// part = { show, ok:[...], val?, tol?, text? }
MC.checkOpen = function(user, part){
  const u = String(user || "").trim(); if(!u || !part) return false;
  const oks = part.ok || [];
  if(oks.some(o => MC.sameText(o, u))) return true;
  if(part.text){ const nu = norm(u); if(oks.some(o => norm(o) === nu)) return true; }
  const a = MC.num(u);
  if(a !== null && part.val != null && Math.abs(a - part.val) <= (part.tol || 1e-6)) return true;
  for(const o of oks){
    if(/^[A-Z]+$/.test(o)){ if(u.toUpperCase().replace(/[^A-Z]/g, "").startsWith(o)) return true; continue; }
    const b = MC.num(o);
    if(a !== null && b !== null && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b))) return true;
  }
  return false;
};
// ---- Bandlar ro'yxati va rasmiy vaznlar (jami 100 xom ball) ----
// Ona tili va adabiyot: 1–32 test (10 ta oson 1,3 ball, 22 ta 2,2 ball); 33–35 moslashtirish 2,2 ball; 36–44 ochiq: a) 1,7, b) 1,85.
// 45 — esse: Rash hisobiga kirmaydi, alohida 24 ballik mezon bilan baholanadi va 75 ballik shkalaga o'tkaziladi.
MC.items = function(key){
  const easy = new Set((key.easy || []).map(Number)), it = [];
  for(let n = 1; n <= 35; n++) it.push({ id: String(n), n, sec: n <= 32 ? "test" : "match", w: n <= 32 && easy.has(n) ? 1.3 : 2.2, prior: n <= 32 ? (easy.has(n) ? -1.2 : 0) : 0.3 });
  for(let n = 36; n <= MC.LAST_OPEN; n++){ it.push({ id: n + "a", n, part: 0, sec: "open", w: 1.7, prior: 0.6 }); it.push({ id: n + "b", n, part: 1, sec: "open", w: 1.85, prior: 1.2 }); }
  return it;
};
MC.grade = function(key, ans){
  ans = ans || {};
  const items = MC.items(key).map(x => {
    let user, ok;
    if(x.part == null){ user = ans[x.n] || ""; ok = !!user && user === (key.mc || {})[x.n]; }
    else { const a = ans[x.n] || ["", ""]; user = a[x.part] || ""; ok = MC.checkOpen(user, ((key.open || {})[x.n] || [])[x.part]); }
    return { ...x, user, ok };
  });
  const raw = Math.round(items.reduce((s, x) => s + (x.ok ? x.w : 0), 0) * 10) / 10;
  const sec = k => { const r = items.filter(x => x.sec === k); return { ok: r.filter(x => x.ok).length, n: r.length }; };
  return { items, raw, test: sec("test"), match: sec("match"), open: sec("open"), correct: items.filter(x => x.ok).length };
};
// ---- Rash modeli (dixotomik bandlar; ochiq savolning a va b qismlari alohida band) ----
const P = (t, b) => 1 / (1 + Math.exp(b - t));
MC.theta = function(items, diff){
  const N = items.length; let r = items.filter(x => x.ok).length;
  r = Math.min(Math.max(r, 0.3), N - 0.3);                       // 0 yoki to'liq ball uchun cheklangan baho
  let t = Math.log(r / (N - r));
  for(let k = 0; k < 60; k++){
    let e = 0, v = 0; items.forEach(x => { const p = P(t, diff[x.id]); e += p; v += p * (1 - p); });
    const st = (r - e) / Math.max(v, 1e-6); t += Math.max(-1, Math.min(1, st)); if(Math.abs(st) < 1e-6) break;
  }
  return Math.max(-5, Math.min(5, t));
};
// 75 ballik shkala: θ bo'yicha "o'rtacha qiyinlikdagi" (dastlabki) test variantida kutiladigan xom ball × 0,75
MC.score = function(key, ans){
  const g = MC.grade(key, ans), cal = key.cal || null;
  const diff = {}, ref = {}; g.items.forEach(x => { ref[x.id] = x.prior; diff[x.id] = cal && cal[x.id] != null ? cal[x.id] : x.prior; });
  const th = MC.theta(g.items, diff);
  const exp = g.items.reduce((s, x) => s + x.w * P(th, ref[x.id]), 0);
  const W = g.items.reduce((s, x) => s + x.w, 0), full = g.items.every(x => x.ok), none = !g.items.some(x => x.ok);
  const s75 = full ? 75 : none ? 0 : Math.round(exp / W * 75 * 10) / 10;
  return { ...g, theta: Math.round(th * 100) / 100, s75, level: MC.level(s75), calibrated: !!cal };
};
// Yakuniy ball: test (Rash, 75) va esse (24 → 75) o'rtachasi. Esse hali baholanmagan bo'lsa — null
MC.essay75 = t => Math.round(Math.max(0, Math.min(24, +t || 0)) / 24 * 75 * 10) / 10;
MC.essayOf = e => !e ? null : (e.teacher && e.teacher.total != null ? +e.teacher.total : (e.total != null ? +e.total : null));
MC.final = (test75, essay24) => essay24 == null ? null : Math.round((test75 + MC.essay75(essay24)) / 2 * 10) / 10;
MC.level = s => s >= 70 ? "A+" : s >= 65 ? "A" : s >= 60 ? "B+" : s >= 55 ? "B" : s >= 50 ? "C+" : s >= 46 ? "C" : "—";
MC.otm = (s, max) => { const l = MC.level(s); return l === "A+" || l === "A" ? max : Math.round(Math.min(s, 65) / 65 * max * 10) / 10; };
// ---- Kalibrlash (JML): kamida 30 natija kerak. rows = [[0/1,...], ...] items tartibida ----
MC.calibrate = function(key, rows){
  const items = MC.items(key), I = items.length;
  const use = rows.filter(r => { const s = r.reduce((a, b) => a + b, 0); return s > 0 && s < I; });
  if(use.length < 30) return null;
  const pm = items.reduce((s, x) => s + x.prior, 0) / I;
  let b = items.map((x, i) => { const p = (use.reduce((s, r) => s + r[i], 0) + 0.5) / (use.length + 1); return Math.log((1 - p) / p); });
  let th = use.map(r => { const s = r.reduce((a, c) => a + c, 0); return Math.log(s / (I - s)); });
  for(let it = 0; it < 80; it++){
    th = th.map((t, p) => { const s = use[p].reduce((a, c) => a + c, 0); for(let k = 0; k < 8; k++){ let e = 0, v = 0; b.forEach(bi => { const q = P(t, bi); e += q; v += q * (1 - q); }); t += Math.max(-1, Math.min(1, (s - e) / Math.max(v, 1e-6))); } return Math.max(-6, Math.min(6, t)); });
    b = b.map((bi, i) => { const s = use.reduce((a, r) => a + r[i], 0), sc = Math.min(Math.max(s, 0.5), use.length - 0.5); for(let k = 0; k < 8; k++){ let e = 0, v = 0; th.forEach(t => { const q = P(t, bi); e += q; v += q * (1 - q); }); bi -= Math.max(-1, Math.min(1, (sc - e) / Math.max(v, 1e-6))); } return Math.max(-6, Math.min(6, bi)); });
    const m = b.reduce((a, c) => a + c, 0) / I; b = b.map(x => x - m + pm);
  }
  const f = (I - 1) / I, cal = {}; items.forEach((x, i) => cal[x.id] = Math.round(((b[i] - pm) * f + pm) * 1000) / 1000);
  return { cal, n: use.length };
};
MC.rowOf = (key, ans) => MC.grade(key, ans).items.map(x => x.ok ? 1 : 0);

// ---- Formulalar varag'i (admin o'zgartira oladi: config/formulas) ----
MC.FORMULAS = `# Algebra
(a\\pm b)^2=a^2\\pm 2ab+b^2,\\quad a^2-b^2=(a-b)(a+b)
(a\\pm b)^3=a^3\\pm 3a^2b+3ab^2\\pm b^3,\\quad a^3\\pm b^3=(a\\pm b)(a^2\\mp ab+b^2)
a^m\\cdot a^n=a^{m+n},\\quad (a^m)^n=a^{mn},\\quad a^{\\frac{m}{n}}=\\sqrt[n]{a^m}
ax^2+bx+c=0:\\ D=b^2-4ac,\\ x_{1,2}=\\dfrac{-b\\pm\\sqrt D}{2a}
\\text{Viyet: } x_1+x_2=-\\dfrac ba,\\quad x_1x_2=\\dfrac ca
|a|\\ge 0,\\quad \\sqrt{a^2}=|a|
# Logarifm va ko'rsatkichli funksiya
\\log_a b=c\\iff a^c=b\\quad (a>0,\\ a\\ne1,\\ b>0)
\\log_a(xy)=\\log_a x+\\log_a y,\\quad \\log_a\\dfrac xy=\\log_a x-\\log_a y
\\log_a x^k=k\\log_a x,\\quad \\log_{a^k}x=\\dfrac1k\\log_a x,\\quad \\log_a b=\\dfrac{\\log_c b}{\\log_c a}
a^{\\log_a b}=b,\\quad \\log_a b\\cdot\\log_b a=1
# Progressiyalar
a_n=a_1+(n-1)d,\\quad S_n=\\dfrac{a_1+a_n}{2}\\,n=\\dfrac{2a_1+(n-1)d}{2}\\,n
b_n=b_1q^{n-1},\\quad S_n=\\dfrac{b_1(q^n-1)}{q-1},\\quad S=\\dfrac{b_1}{1-q}\\ (|q|<1)
# Trigonometriya
\\sin^2\\alpha+\\cos^2\\alpha=1,\\quad 1+\\operatorname{tg}^2\\alpha=\\dfrac1{\\cos^2\\alpha},\\quad 1+\\operatorname{ctg}^2\\alpha=\\dfrac1{\\sin^2\\alpha}
\\sin(\\alpha\\pm\\beta)=\\sin\\alpha\\cos\\beta\\pm\\cos\\alpha\\sin\\beta
\\cos(\\alpha\\pm\\beta)=\\cos\\alpha\\cos\\beta\\mp\\sin\\alpha\\sin\\beta,\\quad \\operatorname{tg}(\\alpha\\pm\\beta)=\\dfrac{\\operatorname{tg}\\alpha\\pm\\operatorname{tg}\\beta}{1\\mp\\operatorname{tg}\\alpha\\operatorname{tg}\\beta}
\\sin2\\alpha=2\\sin\\alpha\\cos\\alpha,\\quad \\cos2\\alpha=\\cos^2\\alpha-\\sin^2\\alpha=1-2\\sin^2\\alpha=2\\cos^2\\alpha-1
\\sin\\alpha\\pm\\sin\\beta=2\\sin\\dfrac{\\alpha\\pm\\beta}2\\cos\\dfrac{\\alpha\\mp\\beta}2,\\quad \\cos\\alpha+\\cos\\beta=2\\cos\\dfrac{\\alpha+\\beta}2\\cos\\dfrac{\\alpha-\\beta}2
\\cos\\alpha-\\cos\\beta=-2\\sin\\dfrac{\\alpha+\\beta}2\\sin\\dfrac{\\alpha-\\beta}2
\\sin x=a:\\ x=(-1)^k\\arcsin a+\\pi k;\\quad \\cos x=a:\\ x=\\pm\\arccos a+2\\pi k
\\operatorname{tg}x=a:\\ x=\\operatorname{arctg}a+\\pi k,\\quad k\\in\\mathbb Z
# Hosila va integral
(x^n)'=nx^{n-1},\\ (\\sin x)'=\\cos x,\\ (\\cos x)'=-\\sin x,\\ (\\operatorname{tg}x)'=\\dfrac1{\\cos^2x}
(e^x)'=e^x,\\ (a^x)'=a^x\\ln a,\\ (\\ln x)'=\\dfrac1x,\\ (\\log_a x)'=\\dfrac1{x\\ln a}
(uv)'=u'v+uv',\\quad \\left(\\dfrac uv\\right)'=\\dfrac{u'v-uv'}{v^2},\\quad \\big(f(g(x))\\big)'=f'(g(x))\\,g'(x)
\\text{Urinma: } y=f(x_0)+f'(x_0)(x-x_0)
\\int x^n dx=\\dfrac{x^{n+1}}{n+1}+C,\\ \\int\\dfrac{dx}x=\\ln|x|+C,\\ \\int e^xdx=e^x+C
\\int\\sin x\\,dx=-\\cos x+C,\\quad \\int\\cos x\\,dx=\\sin x+C
\\int_a^b f(x)dx=F(b)-F(a),\\quad V=\\pi\\int_a^b f^2(x)\\,dx
# Planimetriya
S_\\triangle=\\tfrac12ah=\\tfrac12ab\\sin C=\\sqrt{p(p-a)(p-b)(p-c)}=\\dfrac{abc}{4R}=pr
\\dfrac a{\\sin A}=\\dfrac b{\\sin B}=\\dfrac c{\\sin C}=2R,\\quad c^2=a^2+b^2-2ab\\cos C
m_c^2=\\dfrac{2a^2+2b^2-c^2}4,\\quad \\text{bissektrisa: } \\dfrac{AD}{DC}=\\dfrac{AB}{BC}
S_{\\text{par}}=ah=ab\\sin\\alpha,\\quad S_{\\text{romb}}=\\dfrac{d_1d_2}2,\\quad S_{\\text{trap}}=\\dfrac{a+b}2h
\\text{Muntazam } n\\text{-burchak ichki burchagi: }\\dfrac{180^\\circ(n-2)}n,\\quad S_{6}=\\dfrac{3\\sqrt3}{2}a^2
C=2\\pi R,\\ S=\\pi R^2,\\ l=\\dfrac{\\pi R\\alpha}{180^\\circ},\\ S_{\\text{sek}}=\\dfrac{\\pi R^2\\alpha}{360^\\circ}
AE\\cdot EB=CE\\cdot ED,\\quad PA^2=PB\\cdot PC\\ \\text{(urinma va kesuvchi)}
# Stereometriya
V_{\\text{prizma}}=S_{\\text{asos}}h,\\quad V_{\\text{piramida}}=\\tfrac13S_{\\text{asos}}h,\\quad V_{\\text{kesik}}=\\tfrac13h\\big(S_1+S_2+\\sqrt{S_1S_2}\\big)
V_{\\text{silindr}}=\\pi R^2h,\\ S_{\\text{yon}}=2\\pi Rh;\\quad V_{\\text{konus}}=\\tfrac13\\pi R^2h,\\ S_{\\text{yon}}=\\pi Rl
V_{\\text{kesik konus}}=\\tfrac13\\pi h(R^2+Rr+r^2),\\quad V_{\\text{shar}}=\\tfrac43\\pi R^3,\\ S_{\\text{sfera}}=4\\pi R^2
# Vektorlar va koordinatalar
|AB|=\\sqrt{(x_2-x_1)^2+(y_2-y_1)^2+(z_2-z_1)^2},\\quad M=\\left(\\dfrac{x_1+x_2}2;\\dfrac{y_1+y_2}2\\right)
\\vec a\\cdot\\vec b=x_1x_2+y_1y_2+z_1z_2=|\\vec a||\\vec b|\\cos\\varphi
(x-a)^2+(y-b)^2=R^2,\\quad y=kx+b,\\ k=\\operatorname{tg}\\alpha;\\ \\ k_1=k_2\\ (\\parallel),\\ k_1k_2=-1\\ (\\perp)
d=\\dfrac{|Ax_0+By_0+C|}{\\sqrt{A^2+B^2}}
# Kombinatorika va ehtimollik
P_n=n!,\\quad A_n^k=\\dfrac{n!}{(n-k)!},\\quad C_n^k=\\dfrac{n!}{k!(n-k)!}
P(A)=\\dfrac mn,\\quad P(A\\cup B)=P(A)+P(B)-P(A\\cap B)`;
MC.parseFormulas = txt => { const out = []; String(txt || "").split("\n").forEach(l => { l = l.trim(); if(!l) return; if(l.startsWith("#")) out.push({ t: l.replace(/^#+\s*/, ""), f: [] }); else { if(!out.length) out.push({ t: "Formulalar", f: [] }); out[out.length - 1].f.push(l); } }); return out; };

// ---- Logo (Ilm yulduzi · MS) ----
MC.star = (cx, cy, R, r, n = 8) => { let p = []; for(let i = 0; i < 2 * n; i++){ const a = Math.PI / n * i - Math.PI / 2, rr = i % 2 ? r : R; p.push((cx + rr * Math.cos(a)).toFixed(2) + "," + (cy + rr * Math.sin(a)).toFixed(2)); } return p.join(" "); };
MC.logoSvg = (sz = 36) => `<svg class="mslogo" width="${sz}" height="${sz}" viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" rx="20" fill="#0a0a0a"/><polygon points="${MC.star(40, 40, 34, 27)}" fill="#f59e0b"/><circle cx="40" cy="40" r="20" fill="#0a0a0a"/><text x="40" y="46.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="17" fill="#fff">MS</text></svg>`;

// ---- Sertifikat (PNG). Rasmiy sertifikatga o'xshatilmagan, "rasmiy emas" yozuvi bor ----
MC.certificate = function(o){
  const W = 1600, H = 1130, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const navy = "#1d2b5a", gold = "#e8b23a";
  x.fillStyle = "#fbf9f3"; x.fillRect(0, 0, W, H);
  x.fillStyle = navy; x.fillRect(0, 0, W, 150); x.fillRect(0, H - 70, W, 70);
  for(let i = 0; i < W / 14; i++) for(let j = 0; j < 2; j++){ if((i + j) % 2) continue; x.fillStyle = gold; x.fillRect(i * 14, 150 + j * 7, 14, 7); }
  x.strokeStyle = gold; x.lineWidth = 4; x.strokeRect(30, 190, W - 60, H - 290);
  // logo
  x.save(); x.translate(60, 35); const s = 80 / 80; x.scale(s, s);
  x.fillStyle = "#2a3d7a"; x.beginPath(); x.roundRect ? x.roundRect(0, 0, 80, 80, 20) : x.rect(0, 0, 80, 80); x.fill();
  x.fillStyle = gold; x.beginPath(); MC.star(40, 40, 34, 27).split(" ").forEach((pt, i) => { const [a, b] = pt.split(",").map(Number); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.fill();
  x.fillStyle = navy; x.beginPath(); x.arc(40, 40, 20, 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = "800 17px Arial"; x.textAlign = "center"; x.fillText("MS", 40, 46.5); x.restore();
  x.textAlign = "left"; x.fillStyle = "#fff"; x.font = "700 40px Arial"; x.fillText("MS Ona tili platformasi", 165, 78); x.font = "400 26px Arial"; x.fillStyle = "#c9d2ef"; x.fillText("Mock test natijasi · tayyorlov platformasi", 165, 116);
  x.textAlign = "center"; x.fillStyle = navy; x.font = "800 58px Georgia, serif"; x.fillText("MOCK TEST NATIJASI", W / 2, 285);
  x.font = "400 26px Arial"; x.fillStyle = "#5d6680"; x.fillText("Ushbu natija quyidagi o'quvchiga tegishli:", W / 2, 340);
  x.font = "700 56px Georgia, serif"; x.fillStyle = "#1b2340"; x.fillText(o.name || "", W / 2, 415);
  x.strokeStyle = gold; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 360, 440); x.lineTo(W / 2 + 360, 440); x.stroke();
  x.font = "600 30px Arial"; x.fillStyle = navy; x.fillText(o.mock + " · " + o.date, W / 2, 492);
  // ball doirasi
  x.fillStyle = navy; x.beginPath(); x.arc(420, 690, 135, 0, 7); x.fill(); x.strokeStyle = gold; x.lineWidth = 8; x.stroke();
  x.fillStyle = gold; x.font = "800 74px Arial"; x.fillText(String(o.final != null ? o.final : o.s75).replace(".", ","), 420, 705); x.fillStyle = "#fff"; x.font = "600 26px Arial"; x.fillText(o.final != null ? "/ 75 · yakuniy" : "/ 75 ball", 420, 750);
  x.fillStyle = navy; x.font = "700 30px Arial"; x.fillText("Daraja", 420, 870);
  x.fillStyle = gold; x.font = "800 56px Arial"; x.fillText(o.level, 420, 932);
  x.textAlign = "left"; x.font = "600 30px Arial"; x.fillStyle = "#1b2340";
  const f = v => String(v).replace(".", ",");
  const rows = [["1–32 test", o.test], ["33–35 moslashtirish", o.match], ["36–44 ochiq (a/b)", o.open], ["Test qismi (Rash)", f(o.s75) + " / 75"], ["45 · Esse", o.essay24 != null ? f(o.essay24) + " / 24 → " + f(MC.essay75(o.essay24)) + " / 75" : "tekshirilmagan"], ["Rash bahosi (θ)", f(o.theta)]];
  rows.forEach((r, i) => { const y = 575 + i * 58; x.fillStyle = "#5d6680"; x.font = "500 28px Arial"; x.fillText(r[0], 660, y); x.fillStyle = navy; x.font = "700 30px Arial"; x.textAlign = "right"; x.fillText(r[1], 1450, y); x.textAlign = "left"; x.strokeStyle = "#dde2ee"; x.lineWidth = 1; x.beginPath(); x.moveTo(660, y + 20); x.lineTo(1450, y + 20); x.stroke(); });
  x.fillStyle = "#c0392b"; x.font = "700 26px Arial"; x.textAlign = "center"; x.fillText("Taxminiy natija. Rasmiy milliy sertifikat EMAS.", W / 2, 1015);
  x.fillStyle = "#fff"; x.font = "500 22px Arial"; x.textAlign = "left"; x.fillText("ID: " + (o.id || ""), 40, H - 27); x.textAlign = "right"; x.fillText(o.site || location.host, W - 40, H - 27);
  return c;
};
window.MSMOCK = MC;
if(typeof document !== "undefined"){ const go = () => MC.liveAlphabet(); if(document.body) go(); else document.addEventListener("DOMContentLoaded", go); }
})();
