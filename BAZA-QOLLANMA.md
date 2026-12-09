> ✅ v1 (Ona tili) da bu qo'llanmadagi barcha almashtirishlar bajarildi. Joylash — JOYLASH.md.

# Ona tili platformasi uchun BAZA — qo'llanma (yangi chat uchun)

Bu papka — ishlab turgan **Milliy Sertifikat · Matematika** platformasining (v26) to'liq kodi. Undan **Ona tili** platformasi yasaladi: kod, dizayn, Arena, reyting, bot, to'lov, mocklar — hammasi bir xil qoladi, **faqat fan (kitoblar, mavzular, savollar, matnlar) o'zgaradi**.

> Muhim: bu alohida platforma. Matematika platformasining Firebase loyihasi, Cloudflare Worker, Telegram bot va kalitlari **ishlatilmaydi va o'zgartirilmaydi**. Hammasi yangidan ochiladi.

## 1. Tuzilma (qisqacha)
| Qism | Fayl | Izoh |
|---|---|---|
| Sayt kodi | `src/*.js`, `src/head.html` | `sh build_index.sh` → `index.html` (tartib: core rank ai student tg staff centers hub arena arena2 notif mock mockai fb) |
| Mavzular | `mavzular/<id>.json` | har mavzu: `{id,n,title,goal,theory[{h,p[]}],examples[{q,s,a}],mcq[{q,o[4],a,s}],open[{q,a[],s}]}` — odatda 30 test + 20 yozma |
| Kitoblar ro'yxati | `src/core.js` → `SECTIONS` | `{id,title,short,ico,blocks:[{name,topics:[T(n,"nom")]}]}`; id yasovchilar `T2…T7` (fayl nomi prefiksi) |
| Mock testlar | `mock.html`, `mockcore.js`, `mocks/index.json`, `mocks/mXX/` | `data.json` + savol rasmlari (`q/`, `o/`). Javob kalitlari Firestore `mockkeys` da (GitHub'ga qo'yilmaydi). `mockcore.js` — ball/daraja hisoblash (matematika sertifikati 45 savol formati) |
| Server + bot + AI | `worker.js`, `functions/api/ai.js` | Cloudflare Worker: sayt fayllari, `/api/ai`, Telegram bot (`/tg/*`), cron |
| Qoidalar | `firestore.rules` | anti-cheat; Firebase Console → Rules → Publish |
| Build | `scripts/build.js`, `wrangler.jsonc` | Cloudflare `node scripts/build.js` bilan `dist/` yig'adi |
| Sinov | `tests/*.mjs`, `sinov/` | `node tests/bot.test.mjs` (matematika mavzu fayllariga tayangan — yangi kontentga moslab yangilanadi; hozir namunalar yo'qligi uchun 6-qadamda to'xtaydi); `sinov/mock.js` — brauzer sinovlari uchun soxta Firebase |

Namuna sifatida faqat 3 ta mavzu fayli (`01.json`, `6-01.json`, `7-01.json`) va 1 ta mock (`m01`) qoldirildi — formatni ko'rish uchun. Ona tili kontenti tayyor bo'lgach ular o'chiriladi.

## 2. Fan o'zgarganda nimalarni almashtirish kerak
**A. Kontent**
- `mavzular/` — ona tili mavzulari (yangi prefiks, masalan `ot1-01.json` yoki `2-01`…). `SECTIONS` va `T*` funksiyalari shunga moslanadi.
- `src/core.js` → `SECTIONS` (kitoblar va bloklar), `CHANGELOG` (yangi tarix, v1 dan), `APP_VERSION`.
- `mocks/` + `mockcore.js` — Ona tili sertifikati formati boshqacha (savollar soni, bo'limlar, yozma ish/insho). `mockcore.js` dagi ball va daraja hisobini Ona tili qoidalariga moslash kerak.
- `worker.js`: `SECS`, `TOPICS`, `BANK` (botdagi tayyor savollar), `COURSE_LEVEL`, `DEFAULT_TOPICS`, `studentCourse` (guruh nomidan kursni aniqlash), `isKids`, `topicOf` regex (mavzu id formati).
- `src/rank.js` → nishonlar (`BADGES`: «1-kitob tugadi»… `c.book[i]`).

**B. Brend va matnlar** (hamma joyda «Matematika» → «Ona tili»)
- `src/head.html`: `<title>`, meta description, logotip (`MS`).
- `src/fb.js:58` — kirish sahifasi «MATEMATIKA PLATFORMASI».
- `src/hub.js` — `CONTACT`, `ABOUT` (8 ta afzallik, «7 ta kitob»…), «Platforma haqida» oynasi.
- `src/rank.js` — sertifikat matni `drawCert` («MILLIY SERTIFIKAT · MATEMATIKA PLATFORMASI», sayt manzili).
- `src/arena.js` — `MS Matematika · Arena` (sertifikat), AI tizim matni.
- AI ko'rsatmalari (o'qituvchi roli): `src/ai.js` (`AI_SYS`), `src/arena.js:173`, `src/arena2.js:144`, `src/mockai.js:89–90`, `worker.js:18`, `worker.js:1048`, `worker.js:1199–1203`.
- `worker.js`: `BRAND`, `BRAND_SHORT`, mehmon salomlashuvi (~634-qator), PDF hisobot sarlavhasi (~2164–2174), Telegram kartasi pastki yozuvi (~2794), `setMyShortDescription` / `setMyDescription` (~3132).
- `mock.html:3` — sarlavha.
- KaTeX (formulalar) — ona tilida deyarli kerak emas, lekin qoldirsa zarar yo'q.

**Qidirish uchun:** `grep -rni "matematik" src worker.js mock.html` — hammasini topadi.

## 3. Yangi infratuzilma (matematikanikidan ALOHIDA)
1. **GitHub** — yangi repo (masalan `ONA-TILI`).
2. **Firebase** — yangi loyiha; Authentication (Email/Password) yoqiladi; Firestore yaratiladi; `firestore.rules` Publish qilinadi.
3. **Cloudflare Worker** — `wrangler.jsonc` da `"name"` ni yangisiga almashtiring (masalan `"onatili"`), repo ulanadi.
4. **Telegram** — @BotFather orqali yangi bot.
5. **Cloudflare Secrets** (faqat Cloudflare'da, chatga yozilmaydi): `GEMINI_API_KEY` (ixtiyoriy `GEMINI_MODEL`), `TG_TOKEN`, `TG_SECRET`, `FB_SA` (service account JSON), `FIREBASE_API_KEY`, `FIREBASE_CONFIG`, `SITE_URL` = yangi Worker manzili. To'liq ro'yxat `worker.js` boshida.
6. Saytni birinchi ochgan odam **admin** bo'ladi (ism, login, parol bir marta so'raladi).
7. Botni ulash: `SITE_URL/tg/setup?key=TG_SECRET` (skrinshot olsangiz manzil qatorini kesing).

Batafsil: `SOZLASH.md` (umumiy o'rnatish) va `BOT_SOZLASH.md` (bot, guruhlar, to'lov; v20–v26 bo'limlari).

## 4. Ish tartibi (foydalanuvchi bilan kelishilgan)
- Foydalanuvchi o'zgarishlarni birma-bir aytadi → ro'yxatga yoziladi → «Tayyorla» deyilganda hammasi birga qilinadi.
- Har yuklash — zip + o'zbekcha bosqichma-bosqich joylash yo'riqnomasi (GitHub Desktop: nusxalash → Overwrite all → Commit → Push).
- Versiya har yuklashda +1, «Nima yangi» ro'yxatiga yoziladi.
- Maxfiy kalitlar chatga yozilmaydi; `config.js` va kalit fayllari zipga qo'shilmaydi.
- Telefon (360 px) va kompyuterda tekshiriladi.
