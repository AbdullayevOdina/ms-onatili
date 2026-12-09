# Milliy Sertifikat · Ona tili — Telegram bot (sozlash)

> Bosqichma-bosqich joylash: **JOYLASH.md**. Bot barcha xabar, tugma va rasmlarni avtomatik yangi alifboda (Ö, Ğ, Ş, Ç) yuboradi; PDF hisobotlar eski yozuvda (PDF shriftida Ş/Ğ yo'q).

Sayt, AI (`/api/ai`) va bot (`/tg/*`) bitta Cloudflare **Worker** ichida ishlaydi. Arxitektura SAT Math botidagi bilan bir xil.

## Repoga qo'shiladigan / o'zgaradigan fayllar
| Fayl | Nima |
|---|---|
| `worker.js` | Yangi: sayt + AI + bot |
| `wrangler.jsonc` | Yangi: Worker sozlamasi, har daqiqalik cron, sayt fayllari (`dist`) |
| `scripts/build.js` | O'zgardi: `config.js` ni endi Worker o'zi beradi |
| `tests/` | Botni soxta Telegram va Firestore bilan sinash (`node tests/bot.test.mjs`) |
| `BOT_SOZLASH.md` | Shu yo'riqnoma |

`functions/api/ai.js` o'zgarmaydi: Worker `/api/ai` so'rovlarini shu faylning o'ziga beradi (limit va qoidalar avvalgidek ishlaydi).

## Cloudflare Secret'lari
Ular **Worker → Settings → Variables and Secrets** bo'limiga kiritiladi. Turi **Secret** bo'lishi kerak. Build bo'limiga yoki Text turida kiritmang.

| Nomi | Qiymati |
|---|---|
| `TG_TOKEN` | @BotFather bergan token |
| `TG_SECRET` | o'zingiz o'ylagan uzun tasodifiy so'z (webhook himoyasi va `/tg/setup` kaliti) |
| `FB_SA` | Firebase service account JSON faylining **to'liq** matni |
| `FIREBASE_API_KEY` | Firebase → Project settings → General → Web API Key |
| `FIREBASE_CONFIG` | Firebase'dan nusxalangan butun `const firebaseConfig = {...}` matni (sayt shundan ishlaydi) |
| `SITE_URL` | Worker manzili, masalan `https://onatili.<subdomen>.workers.dev` |
| `GEMINI_API_KEY` | Google AI Studio kaliti |

## Ishga tushirish
1. Kalitlarni kiritgandan keyin **Deployments** bo'limida oxirgi deploy **Ready** bo'lishini kuting.
2. Brauzerda `https://<worker-manzil>/tg/setup?key=<TG_SECRET>` manzilini oching. `"ok": true` chiqishi kerak.
3. Firebase → Authentication → Settings → **Authorized domains** bo'limiga Worker manzilini qo'shing, aks holda saytga kirib bo'lmaydi.
4. Telegramda botni oching → /start → login va parol.

## Vaqtlar (Toshkent)
- 09:00 — kunlik savol eslatmasi
- 19:00 — nofaollik, seriya va to'lov muddati eslatmalari
- 21:00 — adminlarga kunlik statistika
- Dushanba 10:00 — haftalik hisobotlar (ustoz, admin, ota-ona, markaz)

Ommaviy xabarlar `tgqueue` navbati orqali, daqiqasiga taxminan 40 tadan ketadi.

## Sayt bilan moslik (`worker.js` boshidagi `BOT={...}`)
- Login: `login@ms-login.uz` (saytdagi `emailOf`)
- To'lov: `users/{uid}.paidUntil = "YYYY-MM-DD"`. Tasdiqlanganda sayt kabi kalendar oyi qo'shiladi va `payReq` tozalanadi.
- To'lov sozlamalari: `config/pay` (`on`, `card`, `holder`, `price`, `note`). Saytda to'lov tizimi o'chirilgan bo'lsa, bot hech kimni qulflamaydi.
- Kurslar: 5 bo'lim (`idc1` Universal qo'llanma, `idc2`/`idc3` 5-sinf 1-/2-qism, `idc4` Adabiyot — asarlar, `idc5` Adabiyot nazariyasi), 144 mavzu. Kunlik savollar o'quvchining xato qilgan yoki guruhga ochilgan mavzularidan tuziladi. AI ishlamasa, savollar kitobning o'zidan (`mavzular/*.json`) olinadi.

## To'lov — faqat bot orqali (2026-11-20)
1. O'quvchi saytda (Profil, qulf ekrani, Arena) to'lov turini tanlaydi: oylik kurs (1/2/3 oy), ⭐ Pro yoki 💎 Max (1/3/6 oy), ⚡ paket.
2. Summa va tavsifni **server** hisoblaydi (`config/pay`, guruh narxi, `config/plans`, `config/arena.packs`) — saytdan kelgan summaga ishonilmaydi.
3. Bot `y_<kod>` havolasi bilan ochiladi. Shu akkauntga ulanmagan Telegram bo'lsa — **login va parol majburiy** (parol xabari darhol o'chiriladi, 5 xato → 15 daqiqa blok). Boshqa akkaunt bilan kirsa — ogohlantiriladi.
4. O'quvchi chek rasmini yuboradi → admin/ustozga tayyor tavsif: kim, guruh, nima uchun, summa, hozirgi holat + tugmalar:
   - **✅ Tasdiqlash** (tanlanganidek), **✏️ Boshqa variant** (+1…12 oy yoki boshqa ⚡ miqdori), **❌ Rad etish** (sababi bilan).
5. Tasdiqlanganda avtomatik: kurs → `users.paidUntil`, Pro/Max → `users.plan`, `planUntil`, ⚡ → `arena/{uid}.en`. O'quvchiga botda va saytdagi 🔔 da xabar.
6. Tarif va ⚡ to'lovlarini faqat admin / yordamchi admin tasdiqlaydi; ustoz — faqat o'z guruhining kurs to'lovini.
7. Botdagi «💳 To'lov» menyusida ham xuddi shu tanlovlar bor. Ochiq (o'zi ro'yxatdan o'tgan) o'quvchidan kurs to'lovi so'ralmaydi, u telefon raqami bilan kiradi.
Sinov: `node tests/bot.test.mjs` (33 ta), `node tests/site-tg.test.mjs`.

## v20 — Telegram guruhlar, viktorina, rasmli natijalar
- **Ulash:** botda xodim menyusi → «👥 Telegram guruhlar» → «➕ Yangi guruh ulash» → platforma guruhini tanlash → «➕ Guruhga qo'shish» (startgroup havolasi, 24 soat). Zaxira: guruhda `/ulash` (faqat botga kirgan ustoz/admin). `/sozlash`, `/reyting`, `/uzish`. Bot guruhdan chiqarilsa — avtomatik uziladi.
- **Postlar:** har kuni 21:00 kunlik albom (TOP-10, o'sganlar, umumiy ko'rsatkichlar + kun savollari chempioni); dushanba 10:00 haftalik (+ Arena ligasi TOP-10); oyning 1-kuni oylik (+ umumiy TOP-10). Guruhga faqat ijobiy natijalar.
- **Viktorina:** Telegram quiz so'rovnomasi, standart 08:00/13:00/19:00 (soni 1–5, vaqtlar /sozlash da). Javob bergan va platformaga ulangan o'quvchiga +2 Arena XP (kunlik 60 XP chegarasida).
- **Ustoz/adminga shaxsan:** haftalik/oylik pasayganlar va kirmaganlar (rasm + ro'yxat). O'quvchiga «siz» deb 2 qatorli motivatsiya (kirmaganlarga 2/4/7/14-kun, pasayganlarga dushanba), kuniga ko'pi bilan bitta.
- **Cheklar saytda:** chek kelganda xodimlarning saytdagi 🔔 ga xabar; Admin → 💳 To'lov → «📥 Kutilayotgan cheklar» (chek rasmi, ✅ / ✏️ / ❌). API: `/api/tg/pays`, `/api/tg/payfile`, `/api/tg/paydecide`.
- Webhook yangi `poll_answer` turini o'zi qayta sozlaydi (cron, `WH_VER`), `/tg/setup` ni qayta ochish shart emas.
- Kolleksiyalar: `tggroups`, `tggpost`, `tgquiz`, `tgqday`.
Sinov: `node tests/bot.test.mjs` (40 ta).

## v21 — guruh hisoboti bitta rasm
- Albom o'rniga bitta rasm: davrning to'liq reyting jadvali (podium + # · Ism · Test · To'g'ri % · Ball · O'sish ▲/▼, faol bo'lmaganlar kulrang oxirida; 30 dan ko'p bo'lsa — keyingi rasm). Kunlik — shu kun (kechagiga nisbatan), haftalik — 7 kun (o'tgan haftaga nisbatan), oylik — 30 kun (o'tgan oyga nisbatan).
- Rasm quickchart'da Chart.js kanvasiga chiziladi (`drawRatingTable`); xizmat javob bermasa — matnli jadval yuboriladi.
- Webhook manzili cron tomonidan endi o'zgartirilmaydi (faqat `poll_answer` qo'shiladi). `SITE_URL` to'g'ri bo'lishi kerak: `https://matematika.mathuz.workers.dev`.

## v22 — reytingni istalgan vaqtda yuborish
- Guruhda `/reyting` → «🌙 Kunlik · 🏆 Haftalik · 🏛 Oylik · 📚 Umumiy» tugmalari (faqat ustoz/admin bosadi); yoki `/reyting kunlik|haftalik|oylik|umumiy` — darhol.
- Botda: «👥 Telegram guruhlar» → guruh → «📊 Reyting yuborish» → davr.
- Avtomatik jadval o'zgarmaydi: har kuni 21:00, dushanba 10:00, oyning 1-kuni 10:30.

## v23 — Ochilmagan kitoblar yashirildi · Platforma haqida · Premium dizayn
- O'quvchi faqat admin/ustoz ochgan kitoblarni ko'radi (bosh sahifa, natijalar, xatolar, mahorat, bot kunlik savollari).
- Mehmonlar: Admin → O'quvchilar → 🌐 Ochiq o'quvchilar → "Mehmonlarga ochiq kitoblar" — belgilangan kitoblargina ko'rinadi.
- "ℹ️ Platforma haqida" — sahifa pastida, kirish sahifasida va botning mehmon salomlashuvida.
- Yangi to'q ko'k / oltin rang uslubi, kirish sahifasi, pastki menyu, Arena va Profil kartalari yangilandi.
- Firebase rules o'zgarmagan (v20 dagi bilan bir xil).

## v24 — Telegram guruhga premium reyting kartalari
- Kunlik/haftalik/oylik/umumiy hisobot endi 2 ta rasmli albom:
  1) REYTING — medallar (1–3), daraja (Boshlovchi, Izlanuvchi, Bilimdon…), test soni, to'g'ri %, o'sish ▲/▼, ball chizig'i; yuqorida Faol / Testlar / O'rtacha / Jami ball; pastda test topshirmaganlar bloki.
  2) XULOSA — faollik halqasi, 4 ko'rsatkich (testlar, o'rtacha, jami ball, 100% natijalar), eng ko'p o'sganlar, kun savollari chempioni (haftalikda — Arena yetakchisi).
- 15 tadan ko'p faol o'quvchi bo'lsa — reyting 2 rasmga bo'linadi.
- Rasm chizilmasa: zaxira grafik → matnli jadval; xodimga shaxsan sabab yuboriladi.

## v25 — O'quvchilar bo'limi
- Admin → O'quvchilar: guruh-guruh bloklar (o'qituvchi, o'quvchi soni, 7 kunda faol), «Hammasini ochish/yopish», ism/login qidiruvi.
- Login va parol yopiq turadi (••••••); 👁 bosilganda ko'rinadi. «📋 Nusxa» avvalgidek ishlaydi.
- Bu ko'rinish Xodimlar ro'yxatida ham (login/parol yopiq).

## v26 — Yangi kitob, Arena va Statistika oylari, sertifikat, mehmonlar
- **Yangi kitob:** «Tezkor matematika (1–3-sinf)» — `tm3`, mavzular `mavzular/7-01.json … 7-36.json` (har birida nazariya, 4 namuna, 30 test, 20 yozma). Admin guruhga ochishi kerak (Guruhlar → mavzularni ochish); mehmonlarga ham belgilash mumkin. Botda kurs `tm3` — bolalar darajasi.
- **35-dars** (To'g'ri to'rtburchak yuzasi) — PDF da 3 bet yo'q edi; mazmuni shu mavzu bo'yicha tuzildi. Kitobdan rasm kelganda aniqlashtiriladi.
- **Arena:** «🏫 Guruhlar reytingi» (kurs guruhlari, a'zo boshiga o'rtacha XP, guruhni bosganda a'zolari), oy tanlash — o'tgan mavsumlar arxivi; o'quvchi kartasida «🗓 Mavsumlarim». Xodimlarda Arena → «🏆 Reyting» bo'limi.
- **Bot:** har oy boshida o'tgan oy Arena natijalarini `arenaHist/{YYYY-MM}` ga yozadi (bir marta).
- **Statistika:** «🗓 Oylar» (istalgan oy: KPI, kunlik faollik, TOP-10, guruhlar, oyma-oy jadval), reytingda «🗓 Oylar…» tanlash, «🌐 Mehmonlar» (faqat admin).
- **🎓 Sertifikat:** haftaning / oyning g'olibi (guruhda eng ko'p ball) — o'quvchi o'zi yuklab oladi, xodim Reyting sahifasida g'oliblar ro'yxatidan.
- **Mock:** telefonda keng misol rasmi avtomatik qatorlarga bo'linadi; 🔍 kattalashtirishda surib/kattalashtirib ko'rish.
- **Firestore qoidalari o'zgardi:** `arenaHist` o'qish qoidasi qo'shildi — Firebase Console → Firestore → Rules ga yangi `firestore.rules` ni qo'yib **Publish** qiling.


## Esse (45-topshiriq)
- `POST /api/essay` `{mid, files:[{mime,data}]}` — o'quvchi mockdan keyin rasm (JPG/PNG/WebP, 8 tagacha) yoki PDF yuboradi; AI (`ESSAY_MODEL` yoki gemini-2.5-pro, fikrlash rejimi) rasmiy mezon bo'yicha 12 band × 2 ball baholaydi; natija `essays/{uid}_{mid}` ga yoziladi; fayllar o'qituvchi/admin Telegramiga yuboriladi. Har o'quvchiga 2 urinish.
- `POST /api/essay/file` `{id, i}` — fayl egasi yoki uning ustozi/admini uchun.
- O'qituvchi bahosi saytda `teacher` maydoniga yoziladi (firestore.rules).

## v2 — 🎧 Audiokitoblar
Admin va yordamchi admin menyusida **🎧 Audiokitoblar** tugmasi va `/audio` buyrug'i: nom → muallif → audio fayllar (har biri ≤ 20 MB, bir nechta qism, muqova rasmi yoki mp3 havola) → ✅ Tayyor. Batafsil: **AUDIO.md**.
