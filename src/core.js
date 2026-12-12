/* =====================================================================
   MILLIY SERTIFIKAT — ONA TILI VA ADABIYOT PLATFORMASI
   Firebase (login/parol) + Cloudflare Pages + AI (Gemini / Workers AI)
   ===================================================================== */
/* ===== Versiya: har yuklashda +1, "Nima yangi" oynasi ===== */
const APP_VERSION = 3;
const CHANGELOG = [
  [3, "10.12.2026", ["🎧 Audiokitoblarni endi platformaning o'zidan yuklash mumkin: Admin → Audiokitoblar → ➕ Kitob qo'shish — hajm cheklovi yo'q, yuklanish foizi ko'rinib turadi", "Kitobga istalgan joyga yangi qism qo'shish (➕ Qism qo'shish)", "Bot 20 MB dan katta faylni olsa, platformadan yuklash havolasini beradi", "Qorong'u dizayn biroz yorug'roq va o'qilishi osonroq qilindi"]],
  [2, "09.12.2026", ["🎧 Audiokitoblar bo'limi: asarlarni saytda tinglash — 10 soniya oldinga/orqaga, tezlik (0,75×–2×), qismlar, to'xtagan joy eslab qolinadi, boshqa bo'limga o'tsangiz ham ijro davom etadi", "Admin Telegram botda /audio orqali istalgan kitobni yuklaydi (bir yoki bir nechta qism, muqova rasmi)"]],
  [1, "05.12.2026", ["Ona tili va adabiyot platformasi ishga tushdi — butun platforma yangi o'zbek alifbosida (Ö, Ğ, Ş, Ç)", "5 ta kitob: Universal qo'llanma, 5-sinf 1- va 2-qism, Adabiyot — 36 asar, Adabiyot nazariyasi", "Yozma javoblarda Ö Ğ Ş Ç tugmalari; eski yozuvda yozilgan javob ham to'g'ri qabul qilinadi", "Mock: 45-topshiriq — esse rasm yoki PDF qilib yuklanadi, AI rasmiy mezon (12 band, 24 ball) bo'yicha baholaydi, o'qituvchi tasdiqlaydi", "Yakuniy ball = (test qismi Rash bo'yicha 75 + esse 75) / 2, daraja va sertifikat shundan"]]
];
function openChangelog(){
  openModal(`<h2>🆕 Nima yangi · v${APP_VERSION}</h2>${CHANGELOG.map(([v, d, l]) => `<div style="margin:10px 0 0"><b>v${v}</b> <span class="muted" style="font-size:.85rem">${d}</span><ul style="margin:4px 0 0;padding-left:20px">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" id="clX">Yopish</button></div>`, r => { r.querySelector("#clX").onclick = closeModal; });
  try{ localStorage.setItem("ms-ver-seen", String(APP_VERSION)); }catch(e){}
}


/* ============== MUNDARIJA: KITOBLAR (BO'LIMLAR) ============== */
const T_ = (n, t) => ({ id: String(n).padStart(2, "0"), n, title: t });
const T2 = (n, t) => ({ id: "2-" + String(n).padStart(2, "0"), n, title: t });
const T3 = (n, t) => ({ id: "3-" + String(n).padStart(2, "0"), n, title: t });
const T4 = (n, t) => ({ id: "4-" + String(n).padStart(2, "0"), n, title: t });
const T5 = (n, t) => ({ id: "5-" + String(n).padStart(2, "0"), n, title: t });
const SECTIONS = [
  { id: "idc1", title: "Universal qo'llanma", short: "Universal", ico: "📘", blocks: [
    { name: "1–5-mavzular: Fonetika va grafika", topics: [T_(1,"Unli tovushlar"), T_(2,"Undosh tovushlar"), T_(3,"Bo'g'in, urg'u, qo'sh va qator undoshlar"), T_(4,"Fonetik hodisalar (tovush tushishi, orttirilishi, almashinishi)"), T_(5,"Alifbo va grafika. Yangi o'zbek alifbosi")] },
    { name: "6–10-mavzular: Orfografiya va orfoepiya", topics: [T_(6,"Unli va undoshlar imlosi"), T_(7,"Asos va qo'shimchalar imlosi"), T_(8,"Qo'shib, chiziqcha bilan va ajratib yozish"), T_(9,"Bosh harflar imlosi va bo'g'in ko'chirish"), T_(10,"Orfoepiya: adabiy talaffuz me'yorlari")] },
    { name: "11–15-mavzular: Leksikologiya", topics: [T_(11,"So'z va uning ma'nolari (bir ma'noli, ko'p ma'noli, ko'chma ma'no)"), T_(12,"Sinonim, antonim, omonim va paronimlar"), T_(13,"O'z va o'zlashgan qatlam. Eskirgan va yangi so'zlar"), T_(14,"Qo'llanish doirasiga ko'ra so'zlar: sheva, atama, kasb-hunar, jargon"), T_(15,"Frazeologiya va leksikografiya (lug'atlar)")] },
    { name: "16–20-mavzular: Morfemika va so'z yasalishi", topics: [T_(16,"Morfema va uning turlari"), T_(17,"Qo'shimchalar: so'z yasovchi, shakl yasovchi, so'z o'zgartuvchi"), T_(18,"So'z yasash usullari"), T_(19,"Tuzilishiga ko'ra so'zlar: sodda, qo'shma, juft, takroriy"), T_(20,"So'z turkumlari tasnifi")] },
    { name: "21–25-mavzular: Fe'l", topics: [T_(21,"Fe'lning ma'no turlari. O'timli va o'timsiz, bo'lishli va bo'lishsiz fe'llar"), T_(22,"Fe'l nisbatlari"), T_(23,"Fe'l mayllari, zamonlari, shaxs-son shakllari"), T_(24,"Fe'lning vazifa shakllari: sifatdosh, ravishdosh, harakat nomi"), T_(25,"Ko'makchi fe'llar va to'liqsiz fe'l")] },
    { name: "26–30-mavzular: Ot, sifat, son", topics: [T_(26,"Ot: ma'no turlari, atoqli va turdosh otlar"), T_(27,"Ko'plik, egalik va kesimlik shakllari"), T_(28,"Kelishiklar"), T_(29,"Sifat: ma'no turlari va darajalari"), T_(30,"Son: ma'no turlari va imlosi")] },
    { name: "31–35-mavzular: Ravish, olmosh va yordamchi so'zlar", topics: [T_(31,"Ravish"), T_(32,"Olmosh"), T_(33,"Ko'makchilar"), T_(34,"Bog'lovchilar va yuklamalar"), T_(35,"Modal, undov va taqlid so'zlar")] },
    { name: "36–40-mavzular: Sintaksis. Sodda gap", topics: [T_(36,"So'z birikmasi"), T_(37,"Gap va uning turlari"), T_(38,"Bosh bo'laklar: ega va kesim"), T_(39,"Ikkinchi darajali bo'laklar"), T_(40,"Uyushiq va ajratilgan bo'laklar. Undalma va kirish so'zlar")] },
    { name: "41–45-mavzular: Qo'shma gap va punktuatsiya", topics: [T_(41,"Bog'langan qo'shma gap"), T_(42,"Ergash gapli qo'shma gap"), T_(43,"Bog'lovchisiz qo'shma gap"), T_(44,"Ko'chirma va o'zlashtirma gap"), T_(45,"Punktuatsiya: tinish belgilari")] },
    { name: "46–48-mavzular: Matn, uslub va esse", topics: [T_(46,"Matn va uning tuzilishi"), T_(47,"Nutq uslublari"), T_(48,"Esse yozish: talablar va baholash mezonlari")] }
  ] },
  { id: "idc2", title: "5-sinf Ona tili · 1-qism", short: "5-sinf 1", ico: "📗", group: "Maktab darsliklari", blocks: [
    { name: "1–5-mavzular: Alifbo, gap va matn", topics: [T2(1,"Alifbo va harflar"), T2(2,"Darak gap va uning tinish belgilari"), T2(3,"So'roq gap va buyruq gap"), T2(4,"Istak gap va undov gap"), T2(5,"Matn, sarlavha va xatboshi")] },
    { name: "6–10-mavzular: So'z ma'nosi va fe'l", topics: [T2(6,"So'zning bosh va ko'chma ma'nosi"), T2(7,"Fe'l: harakat va holat fe'llari"), T2(8,"Bo'lishli va bo'lishsiz fe'llar"), T2(9,"Fe'l zamonlari"), T2(10,"Tasviriy matn va hikoya yozish")] },
    { name: "11–15-mavzular: Unlilar, sinonimlar, lug'at", topics: [T2(11,"Unlilar talaffuzi va imlosi: a, o, o'"), T2(12,"Unlilar talaffuzi va imlosi: e, i, u"), T2(13,"Sinonimlar va sinonimik qator"), T2(14,"Talaffuzi va yozilishi farq qiladigan so'zlar"), T2(15,"Lug'atlar bilan ishlash")] },
    { name: "16–20-mavzular: Atoqli otlar va undoshlar imlosi", topics: [T2(16,"Atoqli otlar va bosh harf imlosi"), T2(17,"Joy nomlarining yozilishi"), T2(18,"K–g, q–g' almashinuvi"), T2(19,"D–t, b–p undoshlari imlosi"), T2(20,"Iqtibos, epigraf va taqdimot")] }
  ] },
  { id: "idc3", title: "5-sinf Ona tili · 2-qism", short: "5-sinf 2", ico: "📙", group: "Maktab darsliklari", blocks: [
    { name: "1–5-mavzular: Undoshlar imlosi va ot", topics: [T3(1,"F, v, p undoshlari imlosi"), T3(2,"Q va g' undoshlari imlosi"), T3(3,"Z–s undoshlari va tutuq belgisi"), T3(4,"Ot va uning ma'no turlari"), T3(5,"Ko'plik qo'shimchasi")] },
    { name: "6–10-mavzular: Sifat va bo'g'in", topics: [T3(6,"Sifat: ma'nosi va so'roqlari"), T3(7,"Tub va yasama sifatlar"), T3(8,"Sifat darajalari"), T3(9,"O'yin nomlari va qo'shtirnoq imlosi"), T3(10,"Bo'g'in va so'zni bo'g'in ko'chirish")] },
    { name: "11–15-mavzular: Son va olmosh", topics: [T3(11,"Son va uning ma'no turlari"), T3(12,"Sanalarni va raqamlarni yozish"), T3(13,"-ta qo'shimchasi va sonlar imlosi"), T3(14,"O'lchov (hisob) so'zlari"), T3(15,"Olmosh")] },
    { name: "16–20-mavzular: Lug'at boyligi", topics: [T3(16,"Eskirgan so'zlar: tarixiy so'zlar va arxaizmlar"), T3(17,"Yangi so'zlar (neologizmlar)"), T3(18,"Harf birikmalari va yangi alifbo: ş, ç, ng"), T3(19,"Antonim va omonimlar"), T3(20,"Iboralar (frazeologik birikmalar)")] },
    { name: "21–25-mavzular: Nutq uslublari", topics: [T3(21,"So'zlashuv uslubi"), T3(22,"Dialog va uning tinish belgilari"), T3(23,"Rasmiy uslub: ariza, e'lon, tabrik"), T3(24,"Badiiy va ilmiy uslub"), T3(25,"Kitob haqida taqriz yozish")] }
  ] },
  { id: "idc4", title: "Adabiyot — asarlar", short: "Asarlar", ico: "📚", blocks: [
    { name: "1–5: O'tkan kunlar, Kecha va kunduz", topics: [T4(1,"\"O'tkan kunlar\" – 1-qism (1–71 bet) — Abdulla Qodiriy"), T4(2,"\"O'tkan kunlar\" – 2-qism (72–154 bet) — Abdulla Qodiriy"), T4(3,"\"O'tkan kunlar\" – 3-qism (155–220 bet) — Abdulla Qodiriy"), T4(4,"\"Kecha va kunduz\" – 1-qism (3–110 bet) — Abdulhamid Cho'lpon"), T4(5,"\"Kecha va kunduz\" – 2-qism (111–265 bet) — Abdulhamid Cho'lpon")] },
    { name: "6–10: Tushda kechgan umrlar, Ikki eshik orasi, Lolazor", topics: [T4(6,"\"Tushda kechgan umrlar\" – 1-qism (1–65 bet) — O'tkir Hoshimov"), T4(7,"\"Tushda kechgan umrlar\" – 2-qism (66–142 bet) — O'tkir Hoshimov"), T4(8,"\"Ikki eshik orasi\" – 1-qism (1–112 bet) — O'tkir Hoshimov"), T4(9,"\"Ikki eshik orasi\" – 2-qism (113–215 bet) — O'tkir Hoshimov"), T4(10,"\"Lolazor\" — Murod Muhammad Do'st")] },
    { name: "11–15: Otamdan qolgan dalalar, Qiyomat", topics: [T4(11,"\"Otamdan qolgan dalalar\" – 1-qism (1–74 bet) — Tog'ay Murod"), T4(12,"\"Otamdan qolgan dalalar\" – 2-qism (75–168 bet) — Tog'ay Murod"), T4(13,"\"Qiyomat\" – 1-qism (1–66 bet) — Chingiz Aytmatov"), T4(14,"\"Qiyomat\" – 2-qism (67–126 bet) — Chingiz Aytmatov"), T4(15,"\"Qiyomat\" – 3-qism (127–188 bet) — Chingiz Aytmatov")] },
    { name: "16–20: Asrga tatigulik kun, Zamonamiz qahramoni", topics: [T4(16,"\"Asrga tatigulik kun\" – 1-qism (1–147 bet) — Chingiz Aytmatov"), T4(17,"\"Asrga tatigulik kun\" – 2-qism (148–242 bet) — Chingiz Aytmatov"), T4(18,"\"Asrga tatigulik kun\" – 3-qism (243–421 bet) — Chingiz Aytmatov"), T4(19,"\"Zamonamiz qahramoni\" – 1-qism (1–68 bet) — Mixail Lermontov"), T4(20,"\"Zamonamiz qahramoni\" – 2-qism (69–173 bet) — Mixail Lermontov")] },
    { name: "21–25: Yashamoq, Sag'ri teri tilsimi", topics: [T4(21,"\"Yashamoq\" – 1-qism (1–140 bet) — Yu Xua"), T4(22,"\"Yashamoq\" – 2-qism (141–281 bet) — Yu Xua"), T4(23,"\"Sag'ri teri tilsimi\" – 1-qism (Tilsim) — Onore de Balzak"), T4(24,"\"Sag'ri teri tilsimi\" – 2-qism (Yuraksiz ayol) — Onore de Balzak"), T4(25,"\"Sag'ri teri tilsimi\" – 3-qism (Jon talvasasi) — Onore de Balzak")] },
    { name: "26–31: Graf Monte Kristo, Yo'l-yo'l pijama, Gulliver", topics: [T4(26,"\"Graf Monte Kristo\" – 1-qism (1–243 bet) — Aleksandr Dyuma"), T4(27,"\"Graf Monte Kristo\" – 2-qism (244–497 bet) — Aleksandr Dyuma"), T4(28,"\"Graf Monte Kristo\" – 3-qism (498–745 bet) — Aleksandr Dyuma"), T4(29,"\"Yo'l-yo'l pijama kiygan bolakay\" — Jon Boyn"), T4(30,"\"Gulliverning sayohatlari\" – 1-qism (1–115 bet) — Jonatan Svift"), T4(31,"\"Gulliverning sayohatlari\" – 2-qism (116–242 bet) — Jonatan Svift")] },
    { name: "32–37: Qissa va dramalar", topics: [T4(32,"\"Sudxo'rning o'limi\" — Sadriddin Ayniy"), T4(33,"\"Chapaklar va chalpaklar mamlakati\" — Erkin A'zam"), T4(34,"\"Oq kema\" — Chingiz Aytmatov"), T4(35,"\"Molxona\" — Jorj Oruell"), T4(36,"\"Kichkina shahzoda\" — Antuan de Sent-Ekzyuperi"), T4(37,"\"Temir xotin\" — Sharof Boshbekov")] },
    { name: "38–42: Hikoya va she'riyat", topics: [T4(38,"\"Ranjkom\" — Abdulla Oripov"), T4(39,"\"Anor\" — Abdulla Qahhor"), T4(40,"\"Mening o'g'rigina bolam\" — G'afur G'ulom"), T4(41,"\"Muzqaymoq\" — Odil Yoqubov"), T4(42,"\"Tafakkur\" — Zulfiya Qurolboy qizi")] },
    { name: "43–47: Zamonaviy hikoyalar", topics: [T4(43,"\"Shamolni tutib bo'lmaydi\" — Nazar Eshonqul"), T4(44,"\"Maymun yetaklagan odam\" — Nazar Eshonqul"), T4(45,"\"Puankare\" — Abduqayum Yo'ldosh"), T4(46,"\"Hayotga muhabbat\" — Jek London"), T4(47,"\"Oq sukunat\" — Jek London")] },
    { name: "48–53: Jahon hikoyachiligi", topics: [T4(48,"\"Garov\" — Anton Chexov"), T4(49,"\"Xameleon\" — Anton Chexov"), T4(50,"\"Semiz va ozg'in\" — Anton Chexov"), T4(51,"\"Malla sochlilar uyushmasi\" — Artur Konan Doyl"), T4(52,"\"Evrilish\" — Frans Kafka"), T4(53,"Aziz Nesin hikoyalari")] }
  ] },
  { id: "idc5", title: "Adabiyot nazariyasi", short: "Nazariya", ico: "🖋", blocks: [
    { name: "1–5-mavzular: Adabiy tur va janrlar", topics: [T5(1,"Adabiyot turlari: epos, lirika, drama"), T5(2,"Epik janrlar: roman, qissa, hikoya, ertak, doston"), T5(3,"Lirik janrlar va mumtoz she'riy shakllar (g'azal, ruboiy, tuyuq, fard, muxammas)"), T5(4,"Dramatik janrlar: tragediya, komediya, drama"), T5(5,"Xalq og'zaki ijodi (folklor)")] },
    { name: "6–10-mavzular: Badiiy asar tahlili", topics: [T5(6,"Syujet va kompozitsiya"), T5(7,"Obraz, xarakter va badiiy detal"), T5(8,"Mavzu, g'oya va konflikt"), T5(9,"Badiiy tasvir vositalari: o'xshatish, sifatlash, jonlantirish, metafora"), T5(10,"Mumtoz badiiy san'atlar: tashbeh, tazod, tajnis, iyhom, talmeh, tajohuli orifona")] },
    { name: "11–15-mavzular: She'r tuzilishi va adabiyot tarixi", topics: [T5(11,"Barmoq vazni, bo'g'in va turoq"), T5(12,"Aruz vazni asoslari"), T5(13,"Qofiya, raviy va radif"), T5(14,"Mumtoz adabiyot: Navoiy, Bobur va boshqalar"), T5(15,"Jadid adabiyoti va XX asr o'zbek adabiyoti")] }
  ] }
];
const READY = new Set(["01","02","03","04","05","06","07","08","09","10","11","12","13","14","15","16","17","18","19","2-01","2-02","2-03","2-04","2-05","2-06","2-07","2-08","2-09","2-10","2-11","2-12","2-13","2-14","2-15","2-16","2-17","2-18","2-19","2-20","20","21","22","23","24","25","26","27","28","29","3-01","3-02","3-03","3-04","3-05","3-06","3-07","3-08","3-09","3-10","3-11","3-12","3-13","3-14","3-15","3-16","3-17","3-18","3-19","3-20","3-21","3-22","3-23","3-24","3-25","30","31","32","33","34","35","36","37","38","39","4-01","4-02","4-03","4-04","4-05","4-06","4-07","4-08","4-09","4-10","4-11","4-12","4-13","4-14","4-15","4-16","4-17","4-18","4-19","4-20","4-21","4-22","4-23","4-24","4-25","4-26","4-27","4-28","4-29","4-30","4-31","4-32","4-33","4-34","4-35","4-36","4-37","4-38","4-39","4-40","4-41","4-42","4-43","4-44","4-45","4-46","4-47","4-48","4-49","4-50","4-51","4-52","4-53","40","41","42","43","44","45","46","47","48","5-01","5-02","5-03","5-04","5-05","5-06","5-07","5-08","5-09","5-10","5-11","5-12","5-13","5-14","5-15"]);
SECTIONS.forEach(s => { s.topics = s.blocks.flatMap(b => b.topics); s.topics.forEach(t => t.sec = s); });
const SECTION = SECTIONS[0];
const secById = id => SECTIONS.find(s => s.id === id) || SECTIONS[0];
const BLOCKS = SECTIONS.flatMap(s => s.blocks.map(b => ({ ...b, sec: s, name: s.short + " · " + b.name })));
const TOPICS = BLOCKS.flatMap(b => b.topics);
const topicById = id => TOPICS.find(t => t.id === id);
const KINDS = { test: { label: "Test (A–D)", short: "Test", count: 30, min: 60 }, open: { label: "Javob yozish", short: "Yozma", count: 20, min: 60 } };
const keyOf = (topic, kind) => topic + "-" + kind;
const TESTS = {};
TOPICS.forEach(t => Object.keys(KINDS).forEach(k => { TESTS[keyOf(t.id, k)] = { key: keyOf(t.id, k), topic: t, kind: k, name: `${t.sec.short} · ${t.n}-mavzu · ${KINDS[k].short} (${KINDS[k].count})`, total: KINDS[k].count }; }));
const tLabel = t => `${t.sec.short}, ${t.n}-mavzu`;
const testName = k => TESTS[k] ? TESTS[k].name : k;

/* ============== YORDAMCHILAR ============== */
const $ = s => document.querySelector(s);
const main = $("#main");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
const pctPill = p => `<span class="pill ${p >= 80 ? "ok" : p >= 50 ? "" : "bad"}">${p}%</span>`;
const sPill = (s, t) => pctPill(pct(s, t)).replace(/>(\d+)%</, `>${s}/${t}<`);
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DAYMS = 864e5;
const atMs = a => Date.parse(a.at) || 0;
function fmtDate(iso){ try{ const d = new Date(iso); return d.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }); }catch(e){ return String(iso); } }
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function toast(m, ms){ const t = $("#toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.add("hidden"), ms || 3200); }
function typeset(el){ try{ if(window.MathJax && MathJax.typesetPromise){ MathJax.typesetClear && MathJax.typesetClear([el]); MathJax.typesetPromise([el]).catch(() => {}); } }catch(e){} }
let mjWait = setInterval(() => { if(window.MathJax && MathJax.typesetPromise){ clearInterval(mjWait); typeset(main); } }, 300);
setTimeout(() => clearInterval(mjWait), 20000);
function latest(list){ return list.length ? list.reduce((a, b) => String(a.at) > String(b.at) ? a : b) : null; }
function bestOf(list){ return list.reduce((m, a) => Math.max(m, a.score), -1); }

/* Javobni tekshirish: so'z (ikki alifboda), son */
// So'z javoblar: yangi va eski alifbo teng (o'/oʻ/ö, sh/ş…), katta-kichik harf, qo'shtirnoq va tinish belgilari hisobga olinmaydi
// Kutilgan javobda bosh harf bo'lsa (Toshkent, BMT), katta-kichik harf ham tekshiriladi
function norm(s, keepCase){ s = String(s ?? "").trim(); if(window.MSMOCK) s = MSMOCK.toNew(s.replace(/[ʻ‘’`´]/g, "'")); return (keepCase ? s : s.toLowerCase()).replace(/[«»"“”„]/g, "").replace(/[–—]/g, "-").replace(/\s+/g, "").replace(/[.!?;:]+$/, ""); }
function num(s){ s = norm(s).replace(",", "."); if(/^[-+]?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const m = s.match(/^([-+]?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/); if(m && parseFloat(m[2]) !== 0) return parseFloat(m[1]) / parseFloat(m[2]); return null; }
function lev(a, b){ if(a === b) return 0; if(Math.abs(a.length - b.length) > 2) return 9; let p = Array.from({length: b.length + 1}, (_, j) => j);
  for(let i = 1; i <= a.length; i++){ const c = [i]; for(let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
// Ball: 1 = to'g'ri (aynan yoki 1 harflik xato), 0.5 = qisman (2 harflik xato yoki ko'p so'zli javobning yarmi), 0 = xato
function gradeOpen(given, answers){ const g = norm(given); if(!g) return 0; const gn = num(g); let best = 0;
  for(const a of answers || []){ const an = num(a);
    if(gn !== null || an !== null){ if(gn !== null && an !== null && Math.abs(gn - an) < 1e-9) return 1; continue; }
    if(/[A-ZÖĞŞÇ]/.test(String(a)) ? norm(a, true) === norm(given, true) : norm(a) === g) return 1;
    const n = norm(a), d = lev(n, g);
    if(d <= 1 && (n.length >= 6 || (n.length >= 4 && n.length === g.length))) return 1;
    if(d === 2 && n.length >= 7) best = 0.5;
    const ws = s => String(s ?? "").toLowerCase().split(/[\s,;]+/).map(w => norm(w)).filter(w => w.length > 2);
    const aw = ws(a), gw = new Set(ws(given));
    if(aw.length >= 2){ const hit = aw.filter(w => gw.has(w) || [...gw].some(x => x.length >= 4 && lev(x, w) <= 1)).length;
      if(hit === aw.length) return 1; if(hit * 2 >= aw.length) best = 0.5; }
  }
  return best; }
function checkOpen(given, answers){ return gradeOpen(given, answers) === 1; }
function gradeQ(q, ans){ return q.t === "mc" ? (ans === q.a ? 1 : 0) : gradeOpen(ans, q.a); }
function isRight(q, ans){ return q.t === "mc" ? ans === q.a : checkOpen(ans, q.a); }

/* ============== HOLAT ============== */
const S = {
  db: null, fb: null, uid: null, role: null, isOwner: false, canEdit: false, profile: null,
  mode: "student", tab: "mavzu", view: "home", topic: null, sub: "nazariya",
  data: {}, active: null, review: null, onlyWrong: false,
  me: { attempts: [], fixed: {}, daily: null }, people: {}, results: {}, creds: {}, groups: [], roles: { teachers: {} },
  board: {}, aiCfg: { limit: 15, limitStaff: 60, on: true }, aiUse: null,
  sec: null, accSec: "idc1", tGroup: null, tTopic: "01", tKind: "test", accGroup: null, stGroup: null,
  confirm: null, pwEdit: null, open: {}, dirty: false, aiBusy: {}, aiText: {}, chat: {}, stuView: null,
  stC: null, stT: "all", rankP: "week", rGroup: null, rkSel: ["__all"], rkCur: null, tick: null, celebrate: []
};
const isAdmin = () => S.role === "admin";
const isSub = () => S.role === "subadmin";
const seesAll = () => isAdmin() || isSub();
const isTeacher = () => seesAll() || S.role === "teacher";
const isStudentRole = () => S.role === "student";
const nameOf = id => (S.people[id] && S.people[id].name) || (S.results[id] && S.results[id].name) || (id === S.uid && S.profile && S.profile.name) || ((S.groups.find(g => g.teacherId === id && g.teacherName) || {}).teacherName) || "Ismsiz";
const attemptsOf = id => id === S.uid ? (S.me.attempts || []) : ((S.results[id] && S.results[id].attempts) || []);
// Ochiq ro'yxatdan o'tgan o'quvchilar: kurs/maktab statistikasiga aralashmaydi; darslarni admin tanlagan "ochiq guruh" orqali ko'radi
const openCfg = () => ({ on: true, gid: "", ...(S.openCfg || {}) });   // hujjat bo'lmasa — ro'yxatdan o'tish ochiq
const isOpenU = id => { const p = S.people[id] || (id === S.uid ? S.profile : null) || {}; return !!p.open; };
const myGroups = () => { const gs = S.groups.filter(g => g.members && g.members[S.uid]); const og = openCfg().gid;
  if(isOpenU(S.uid) && og && !gs.some(g => g.id === og)){ const g = S.groups.find(x => x.id === og); if(g) gs.push(g); } return gs; };
const teacherGroups = () => seesAll() ? S.groups : S.groups.filter(g => g.teacherId === S.uid);
const teacherIds = () => Object.keys(S.people).filter(id => S.people[id].role === "teacher");
const studentIds = () => Object.keys(S.people).filter(id => S.people[id].role === "student");

async function write(fn, okMsg){
  if(!S.db){ toast("Ma'lumotlar bazasiga ulanmagan."); return false; }
  try{ await fn(); if(okMsg) toast(okMsg); return true; }
  catch(e){
    if(e && (e.code === "invalid_argument" || e.code === "permission-denied")) toast("Ruxsat yo'q. Bu amalni bajarish huquqingiz yo'q.");
    else if(e && /quota/.test(e.code || "")) toast("Ma'lumotlar bazasi limiti tugadi.");
    else toast("Saqlanmadi, qayta urinib ko'ring.");
    return false;
  }
}
function groupBody(g){ const { id, ...rest } = g; return JSON.parse(JSON.stringify(rest)); }
const saveGroup = (g, msg) => write(() => S.db.doc("groups/" + g.id).set(groupBody(g)), msg);

/* ============== QULFLASH VA O'TISH FOIZI ============== */
const passOf = g => Math.min(100, Math.max(10, Math.round(+(g && g.pass) || 80)));
function bestPct(tid, kind, atts){ const l = atts.filter(a => a.test === keyOf(tid, kind)); return l.length ? Math.max(...l.map(a => pct(a.score, a.total))) : null; }
function topicPassed(tid, P, atts){ return Object.keys(KINDS).every(k => (bestPct(tid, k, atts) ?? -1) >= P); }
function unlockedIn(g, atts){
  // Ketma-ket ochish har bir kitob (bo'lim) ichida alohida ishlaydi
  const open = g.open || {}, ok = new Set(), locked = new Map(); const P = passOf(g);
  SECTIONS.forEach(sec => { let prev = null;
    sec.topics.forEach(t => { if(!open[t.id]) return;
      if(g.seq === false || !prev || topicPassed(prev.id, P, atts)) ok.add(t.id); else locked.set(t.id, { prev, P });
      prev = t; }); });
  return { ok, locked };
}
// O'quvchiga ochilgan kitoblar (bo'limlar): guruhida kamida bitta mavzusi ochilganlari; mehmon — admin tanlagani (standart: 1-kitob)
function openSecIds(){
  if(isTeacher()) return new Set(SECTIONS.map(s => s.id));
  const ids = new Set();
  if(isOpenU(S.uid) && !myGroups().length){ const b = openCfg().books; (Array.isArray(b) && b.length ? b : [SECTIONS[0].id]).forEach(x => ids.add(x)); return ids; }
  myGroups().forEach(g => { const o = g.open || {}; SECTIONS.forEach(sec => { if(sec.topics.some(t => o[t.id])) ids.add(sec.id); }); });
  return ids;
}
const visSections = () => { const s = openSecIds(); return SECTIONS.filter(x => s.has(x.id)); };
// Faqat ochiq kitoblardagi urinishlar (statistika, AI tavsiyalar va h.k. uchun)
const visAtts = at => { const s = openSecIds(); return (at || []).filter(a => TESTS[a.test] && s.has(TESTS[a.test].topic.sec.id)); };
// Hali tayyorlanmagan mavzular (mavzular/<id>.json yo'q) — "Tez orada"
function accessInfo(atts){ const r = accessInfo0(atts); TOPICS.forEach(t => { if(!READY.has(t.id)){ r.ok.delete(t.id); r.locked.set(t.id, "⏳ Tez orada"); } }); return r; }
function accessInfo0(atts){
  atts = atts || S.me.attempts || [];
  const ok = new Set(), locked = new Map();
  if(isTeacher()){ TOPICS.forEach(t => ok.add(t.id)); return { ok, locked, all: true }; }
  // Mehmon (ochiq ro'yxatdan o'tgan, guruhsiz): har bo'limning birinchi N ta mavzusi Free, Pro/Max'da hammasi
  if(isOpenU(S.uid) && !myGroups().length){ const N = +plansCfg().free.n || 3, free = tierOf(S.uid) === "free", vs = openSecIds();
    TOPICS.forEach(t => { if(!vs.has(t.sec.id)) return; if(!free || t.n <= N) ok.add(t.id); else locked.set(t.id, "⭐ Pro obunada ochiladi"); }); return { ok, locked, all: false }; }
  myGroups().forEach(g => { const r = unlockedIn(g, atts); r.ok.forEach(id => ok.add(id)); r.locked.forEach((v, id) => { if(!locked.has(id)) locked.set(id, v); }); });
  ok.forEach(id => locked.delete(id));
  if(typeof tierOf === "function" && (plansCfg().on || isOpenU(S.uid)) && tierOf(S.uid) === "free"){ const N = +plansCfg().free.n || 0;
    [...ok].forEach(id => { const t = TOPICS.find(x => x.id === id); if(t && t.n > N){ ok.delete(id); locked.set(id, "⭐ Pro obunada ochiladi"); } }); }
  return { ok, locked, all: false };
}
const myPass = () => { const gs = myGroups(); return gs.length ? Math.min(...gs.map(passOf)) : 80; };

/* ============== REJIMLAR VA BO'LIMLAR ============== */
// Telefondagi pastki menyu uchun qisqa nomlar
const SHORT_LBL = { mavzu: "Darslar", vazifa: "Vazifa", kunlik: "Mashq", reyting: "Reyting", natija: "Natija", mock: "Mock", arena: "Arena", audio: "Audio", profil: "Profil" };
const MODES = {
  admin:   { label: "Admin", tabs: [["a-rank","Statistika · reyting","📊"],["a-pay","To'lov","💳"],["a-teachers","Xodimlar","🧑‍🏫"],["a-groups","Guruhlar","🧑‍🤝‍🧑"],["a-students","O'quvchilar","👥"],["a-lessons","Mavzular","📚"],["a-centers","Markazlar","🏫"],["a-mock","Mocklar","🎯"],["a-arena","Arena","⚔️"],["a-audio","Audiokitoblar","🎧"],["a-ai","AI","🤖"]] },
  teacher: { label: "O'qituvchi", tabs: [["t-results","Natijalar","📊"],["t-lessons","Mavzular","📚"],["t-assign","Vazifalar","📅"],["t-students","O'quvchilar","👥"],["t-analytics","Tahlil","🔎"],["t-errors","Savollar","❓"],["t-rank","Reyting","🏆"],["t-mock","Mock","🎯"],["t-arena","Arena","⚔️"]] },
  student: { label: "O'quvchi", tabs: [["mavzu","Mavzular","📚"],["vazifa","Vazifalar","📅"],["kunlik","Kunlik mashq","⚡"],["reyting","Reyting","🏆"],["natija","Natijalarim","📊"],["arena","Arena","⚔️"],["mock","Mock testlar","🎯"],["audio","Audiokitoblar","🎧"],["profil","Profil","👤"]] }
};
const SUB_TABS = ["a-groups","a-students","a-rank","a-audio"];
const tabsOf = m => (m === "admin" && isSub()) ? MODES.admin.tabs.filter(x => SUB_TABS.includes(x[0])) : MODES[m].tabs;   // Profil o'quvchida har doim ko'rinadi
const modeLabel = m => (m === "admin" && isSub()) ? "Yordamchi admin" : MODES[m].label;
function availableModes(){ const m = ["student"]; if(isTeacher()) m.unshift("teacher"); if(seesAll()) m.unshift("admin"); return m; }
function setMode(m, tab){ stopTimer(); S.active = null; S.review = null; S.mode = m; S.view = "home"; S.tab = tab || tabsOf(m)[0][0]; S.confirm = null; render(); window.scrollTo(0, 0); }
function go(tab){ if(S.active && !S.active.done){ confirmLeave(() => { S.view = "home"; S.tab = tab; render(); }); return; } S.view = "home"; S.tab = tab; S.review = null; render(); window.scrollTo(0, 0); }
function confirmLeave(then){ openConfirm("Test hali tugamagan. Chiqsangiz, javoblar saqlanmaydi. Chiqasizmi?", () => { stopTimer(); S.active = null; then(); }); }
$("#home").onclick = () => go(tabsOf(S.mode)[0][0]);
$("#verBtn").onclick = openChangelog; $("#verBtn").textContent = "v" + APP_VERSION;

function badgeCount(tab){ if(tab === "a-pay") return pendingPays().length; if(tab === "vazifa") return dueTasks().length; if(tab === "natija") return mistakeItems().length ? 0 : 0; return 0; }
function setHH(){ const h = document.querySelector("header.top"); if(h) document.documentElement.style.setProperty("--hh", h.offsetHeight + "px"); }
addEventListener("resize", setHH);
function renderChrome(){
  requestAnimationFrame(setHH);
  const modes = availableModes();
  if(!modes.includes(S.mode)){ S.mode = modes[0]; S.tab = tabsOf(S.mode)[0][0]; }
  if(!tabsOf(S.mode).some(t => t[0] === S.tab)) S.tab = tabsOf(S.mode)[0][0];
  document.body.classList.toggle("stu", S.mode === "student");
  document.body.classList.toggle("running", !!(S.active && !S.active.done));
  const tabs = tabsOf(S.mode);
  const sel = k => S.view === "home" ? S.tab === k : k === "mavzu";
  $("#tabs").innerHTML = tabs.map(([k, l, ic]) => { const b = badgeCount(k); return `<button role="tab" data-tab="${k}" aria-selected="${sel(k)}"><span aria-hidden="true">${ic}</span>${l}${b ? `<span class="badge">${b}</span>` : ""}</button>`; }).join("");
  $("#bottomnav").innerHTML = S.mode === "student" ? tabs.map(([k, l, ic]) => { const b = badgeCount(k); return `<button data-tab="${k}" aria-selected="${sel(k)}" title="${l}"><span class="ic" aria-hidden="true">${ic}</span><span class="lbl">${SHORT_LBL[k] || l}</span>${b ? `<span class="badge">${b}</span>` : ""}</button>`; }).join("") : "";
  document.querySelectorAll("#tabs [data-tab], #bottomnav [data-tab]").forEach(b => b.onclick = () => go(b.dataset.tab));
  updateWho();
}
function updateWho(){
  const w = $("#who"); if(!S.uid){ w.innerHTML = ""; return; }
  const modes = availableModes();
  const role = isAdmin() ? "Admin" : isSub() ? "Yordamchi admin" : isTeacher() ? "O'qituvchi" : "O'quvchi";
  let pts = "", due = "";
  if(S.mode === "student"){
    const tp = totalPts(S.uid), lv = levelOf(tp), st = streakOf(S.me.attempts || []);
    pts = `<button class="chip" id="myPts" title="${esc(lv.name)}${lv.next ? " · keyingi daraja " + lv.next + " ballda" : ""}">⭐ ${tp} ${lvlIco(lv.i, 16)}${st ? " · 🔥" + st : ""}</button>`;
    const dc = dueTasks().length; if(dc) due = `<button class="chip" id="dueBtn" title="Muddati yaqin vazifalar">⏰ ${dc}</button>`;
  }
  w.innerHTML = (modes.length > 1 ? `<div class="modes" role="group" aria-label="Rejim">${modes.map(m => `<button data-mode="${m}" aria-pressed="${m === S.mode}">${modeLabel(m)}</button>`).join("")}</div>` : `<span class="pill">${role}</span>`)
    + `<span class="muted" style="font-weight:700">${esc((S.profile && S.profile.name) || "")}</span>${pts}${due}`
    + `<button class="chip" id="themeBtn" title="Yorug'/qorong'i rejim">${document.documentElement.getAttribute("data-theme") === "dark" ? "☀️" : "🌙"}</button>${isTeacher() && payOn() ? (() => { const n = pendingPays().length; return `<button class="chip" id="payBell" title="To'lov so'rovlari">💰${n ? ` <b style="background:var(--bad);color:#fff;border-radius:999px;padding:0 6px;font-size:.75rem">${n}</b>` : ""}</button>`; })() : ""}${typeof nfUnread === "function" ? (() => { const n = nfUnread(); return `<button class="chip" id="nfBtn" title="Bildirishnomalar">🔔${n ? ` <b class="nfb">${n}</b>` : ""}</button>`; })() : ""}<button class="chip" id="pwBtn" title="Parolni o'zgartirish">🔑</button><button class="chip" id="logout" title="Chiqish">🚪<span class="hlbl"> Chiqish</span></button>`;
  if(S.mode !== "student" && typeof onlineIds === "function"){ const n = onlineIds().filter(id => S.people[id]).length; w.insertAdjacentHTML("afterbegin", `<button class="chip onchip" id="onBtn" title="Hozir onlayn">🟢 ${n}</button>`); $("#onBtn").onclick = openOnlineList; }
  w.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { if(b.dataset.mode === S.mode) return; if(S.active && !S.active.done){ confirmLeave(() => setMode(b.dataset.mode)); return; } setMode(b.dataset.mode); });
  $("#logout").onclick = () => openConfirm("Platformadan chiqasizmi?", () => S.fb && S.fb.logout());
  $("#pwBtn").onclick = openMyPassword;
  const pb = $("#payBell"); if(pb) pb.onclick = () => { S.bellOpen = !S.bellOpen; render(); };
  $("#themeBtn").onclick = () => { const cur = document.documentElement.getAttribute("data-theme") || "dark"; const nx = cur === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-theme", nx); try{ localStorage.setItem("ot-theme", nx); }catch(e){} updateWho(); };
  const mp = $("#myPts"); if(mp) mp.onclick = () => go("reyting");
  const db_ = $("#dueBtn"); if(db_) db_.onclick = () => go("vazifa");
  const nb = $("#nfBtn"); if(nb) nb.onclick = openNotif;
}

function render(){
  if(!S.uid){ main.innerHTML = ""; return; }
  renderChrome(); navSync();
  const t = S.tab;
  if(S.mode === "student" && payLocked() && !(S.active && !S.active.done)){ renderPayLock(); return; }
  if(String(S.view).startsWith("arena")){ if(S.view === "arena-live") renderLiveHost(); else renderArena(); return; }
  if(S.mode === "student"){
    if(S.active) renderRun();
    else if(S.view === "topic") renderTopic();
    else if(t === "mavzu") renderHome();
    else if(t === "vazifa") renderStudentTasks();
    else if(t === "kunlik") renderDaily();
    else if(t === "reyting") renderRank();
    else if(t === "natija") renderMine();
    else if(t === "mock") renderMock();
    else if(t === "arena") renderArena();
    else if(t === "audio") renderAudio(false);
    else if(t === "profil") renderProfile();
  } else if(S.mode === "teacher"){
    if(S.active) renderRun(); else renderTeacher();
  } else if(S.mode === "admin"){
    if(t === "a-rank") renderRankHub();
    else if(t === "a-teachers") renderAdminTeachers();
    else if(t === "a-groups") renderAdminGroups();
    else if(t === "a-students") renderAdminStudents();
    else if(t === "a-lessons") renderAdminLessons();
    else if(t === "a-ai") renderAdminAI();
    else if(t === "a-mock") renderAdminMock();
    else if(t === "a-arena") renderArenaStaff();
    else if(t === "a-audio") renderAudio(true);
    else if(t === "a-centers") renderCenters();
    else if(t === "a-pay"){ main.innerHTML = tgPaysCardHtml() + payCfgHtml() + plansCardHtml(); bindTgPays(); bindPayCfg(); bindPlans(); }
  }
  payBannerInsert(); payPanelInsert();
  typeset(main);
  if(typeof auBar === "function") auBar();
}
/* ===== Telefondagi «orqaga» tugmasi (sayt va APK): har o'tish tarixga yoziladi ===== */
const NAV = { ready: false, lastRoot: 0, skip: false };
const navKey = () => [S.mode, S.tab, S.view, S.topic || "", S.sub || ""].join("|");
const navSnap = () => ({ k: navKey(), mode: S.mode, tab: S.tab, view: S.view, topic: S.topic || null, sub: S.sub || null });
function navSync(){
  if(!S.uid || NAV.skip) return;
  try{
    if(!NAV.ready){ NAV.ready = true; history.replaceState({ root: true }, "", location.pathname + location.search); history.pushState(navSnap(), "", "#" + S.tab); return; }
    const cur = history.state;
    if(!cur || cur.k !== navKey()) history.pushState(navSnap(), "", "#" + S.tab);
  }catch(e){}
}
window.addEventListener("popstate", e => {
  if(!S.uid) return;
  const st = e.state, stay = () => { try{ history.pushState(navSnap(), "", "#" + S.tab); }catch(x){} };
  if(S.stuView){ S.stuView = null; renderStudentModal(); stay(); return; }
  if($("#modalRoot").innerHTML){ if($(".celebrate")) $("#modalRoot").innerHTML = ""; else closeModal(); stay(); return; }
  const ov = document.querySelector(".bigpod"); if(ov){ ov.remove(); stay(); return; }
  if(!st || st.root){
    if(Date.now() - NAV.lastRoot < 2000){ history.back(); return; }
    NAV.lastRoot = Date.now(); toast("Chiqish uchun yana bir marta bosing"); stay(); return;
  }
  const apply = () => { let v = st.view;
    if((v === "arena-game" && !S.arGame) || ((v === "arena-room" || v === "arena-live") && !S.arRoom)) v = "home";
    if(v === "topic" && !st.topic) v = "home";
    NAV.skip = true; Object.assign(S, { mode: st.mode, tab: st.tab, view: v, topic: st.topic, sub: st.sub }); render(); NAV.skip = false;
    try{ history.replaceState(navSnap(), "", "#" + S.tab); }catch(x){} window.scrollTo(0, 0); };
  if(S.active && !S.active.done){ stay(); confirmLeave(apply); return; }
  apply();
});
// Snapshot kelganda: yozilayotgan forma yoki ishlanayotgan testni buzmaslik
function softRender(){
  if(S.active && !S.active.done){ updateWho(); return; }
  const a = document.activeElement;
  if(a && main.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)){ S.dirty = true; return; }
  if($("#modalRoot").innerHTML && !S.stuView){ S.dirty = true; return; }
  render(); if(S.stuView) renderStudentModal();
}
main.addEventListener("focusout", () => setTimeout(() => { if(S.dirty){ S.dirty = false; softRender(); } }, 150));

/* ============== MODALLAR ============== */
function openModal(html, bind, cls){ const r = $("#modalRoot"); r.innerHTML = `<div class="modal ${cls || ""}"><div class="card">${html}</div></div>`; const m = r.firstChild; m.onclick = e => { if(e.target === m && !(cls || "").includes("celebrate")) closeModal(); }; if(bind) bind(r); typeset(r); }
function closeModal(){ $("#modalRoot").innerHTML = ""; if(S.dirty){ S.dirty = false; softRender(); } }
function openConfirm(text, yes){ openModal(`<p style="margin:0">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" id="cNo">Yo'q</button><button class="btn" id="cYes">Ha</button></div>`,
  r => { r.querySelector("#cNo").onclick = closeModal; r.querySelector("#cYes").onclick = () => { closeModal(); yes(); }; }); }
document.addEventListener("keydown", e => { if(e.key === "Escape"){ if(S.stuView){ S.stuView = null; renderStudentModal(); } else if($("#modalRoot").innerHTML && !$(".celebrate")) closeModal(); } });

async function loadTopic(id){
  if(S.data[id]) return S.data[id];
  const r = await fetch("mavzular/" + id + ".json"); if(!r.ok) throw new Error("load");
  const d = await r.json(); S.data[id] = d; return d;
}

/* ----- O'z parolini o'zgartirish (hamma rol) ----- */
function openMyPassword(){
  openModal(`<h2 style="margin:0">🔑 Parolni o'zgartirish</h2>
    <form id="myPwForm" style="display:grid;gap:10px">
      <label class="muted" style="display:grid;gap:4px">Hozirgi parol<input class="inp" name="cur" type="password" required autocomplete="current-password"></label>
      <label class="muted" style="display:grid;gap:4px">Yangi parol (kamida 6 belgi)<input class="inp" name="np" type="password" required minlength="6" maxlength="40" autocomplete="new-password"></label>
      <label class="muted" style="display:grid;gap:4px">Yangi parolni takrorlang<input class="inp" name="np2" type="password" required minlength="6" maxlength="40" autocomplete="new-password"></label>
      <div class="warn hidden" id="myPwErr"></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" id="myPwNo">Bekor</button><button class="btn" type="submit">Saqlash</button></div>
    </form>`, r => {
    r.querySelector("#myPwNo").onclick = closeModal;
    const f = r.querySelector("#myPwForm"), er = r.querySelector("#myPwErr");
    f.onsubmit = async e => { e.preventDefault(); er.classList.add("hidden");
      const cur = f.elements.cur.value, np = f.elements.np.value.trim(), np2 = f.elements.np2.value.trim();
      const fail = m => { er.textContent = m; er.classList.remove("hidden"); };
      if(np.length < 6) return fail("Yangi parol kamida 6 belgi bo'lsin.");
      if(np !== np2) return fail("Yangi parol va takrori mos kelmadi.");
      if(np === cur) return fail("Yangi parol eskisidan farq qilsin.");
      const b = f.querySelector("button[type=submit]"); b.disabled = true;
      try{ await S.fb.changeMyPassword(cur, np); closeModal(); toast("✓ Parol o'zgartirildi. Keyingi safar yangi parol bilan kiring.", 5000); }
      catch(err){ fail((err && err.msg) || "Parol o'zgarmadi."); b.disabled = false; }
    };
  });
}
