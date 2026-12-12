# Milliy Sertifikat · Ona tili — joylash yo'riqnomasi (yangi akkauntlar bilan)

Bu platforma matematika platformasidan **butunlay alohida**: yangi GitHub repozitoriy, yangi Firebase loyiha, yangi Cloudflare Worker va yangi Telegram bot. Matematikaning hech bir kaliti yoki sozlamasiga tegilmaydi.

Kerakli narsalar: GitHub Desktop, Google akkaunt (Firebase va Gemini uchun), Cloudflare akkaunt, Telegram. Hammasi 30–40 daqiqa oladi.

### Hammasi bepul — kim nima qiladi

| Xizmat | Vazifasi | Bepul reja |
|---|---|---|
| **GitHub** | Kodni saqlaydi; har yangilanishda Cloudflare shu yerdan oladi | Free (private repo ham bepul) |
| **Cloudflare Workers** | Saytni internetga chiqaradi (hosting), AI va Telegram botni ishlatadi | Free: kuniga 100 000 so'rov, `*.workers.dev` manzil va SSL bepul |
| **Firebase** | Login/parol (Authentication) va baza (Firestore) | **Spark** (bepul) — karta kerak emas |
| **Gemini** | Esse va savollarni AI tekshiradi | AI Studio bepul kaliti |

> Firebase **Hosting** kerak emas: sayt Cloudflare'da turadi, Firebase faqat login va baza uchun. Shuning uchun Firebase'da **Blaze** (pullik) rejaga o'tmang — Spark yetadi.

> Maxfiy kalitlarni (token, parol, service account) hech qachon chatga, GitHub'ga yoki faylga yozmang — ular faqat Cloudflare'ning **Secret** bo'limiga kiritiladi. `config.js` faylini ham GitHub'ga qo'shmang: uni Worker o'zi yaratadi.

---

## 1. GitHub (yangi repozitoriy)

1. GitHub Desktop → **File → New repository**. Nomi: `ms-onatili`, joyi: kompyuteringizdagi istalgan papka → **Create repository**.
2. Zipni oching va ichidagi **hamma fayl va papkalarni** shu repozitoriy papkasiga ko'chiring (Windows so'rasa — **Replace / Overwrite all**).
3. GitHub Desktop'da chap pastda **Summary** ga `v1 — Ona tili platformasi` deb yozing → **Commit to main**.
4. **Publish repository** (yoki **Push origin**) ni bosing. **Keep this code private** belgisini qoldirsangiz bo'ladi.

## 2. Firebase (yangi loyiha)

1. console.firebase.google.com → **Add project** → nomi `ms-onatili` → Analytics shart emas → **Create**.
2. **Build → Authentication → Get started → Email/Password → Enable → Save**.
3. **Build → Firestore Database → Create database → Production mode** → joylashuv `eur3` → **Enable**.
4. **Firestore → Rules**: u yerdagi matnni to'liq o'chiring, `firestore.rules` faylidagi matnni qo'ying → **Publish**.
5. **Project settings (⚙) → General → Your apps → `</>` (Web)** → nom bering → **Register app**. Chiqqan `const firebaseConfig = {...}` blokini nusxalab, vaqtincha bloknotga saqlang.
6. Shu sahifadagi **Web API Key** ni ham bloknotga yozing.
7. **Project settings → Service accounts → Generate new private key** → JSON fayl yuklanadi. Uni hech kimga bermang.

## 3. Telegram bot (yangi)

1. Telegramda **@BotFather** → `/newbot` → nom: `Milliy Sertifikat · Ona tili` → username, masalan `ms_onatili_bot`.
2. BotFather bergan **token** ni bloknotga yozing.

## 4. Gemini API kaliti (bepul)

aistudio.google.com → **Get API key → Create API key**. Kalitni bloknotga yozing. (Matematikadagi kalitni ishlatmang — yangi Google loyihada yangisini oching.)

## 5. Cloudflare Worker (yangi)

1. dash.cloudflare.com → **Workers & Pages → Create → Import a repository** → GitHub'ni ulang → `ms-onatili` ni tanlang.
2. Project name: **`onatili`** (aynan shunday — `wrangler.jsonc` dagi nom bilan bir xil). Build/deploy buyruqlarini o'zgartirmang → **Deploy**.
3. Deploy tugagach **Settings → Variables and Secrets → Add**. Hammasining turi **Secret**:

| Nomi | Qiymati |
|---|---|
| `FIREBASE_CONFIG` | 2.5-banddagi butun `firebaseConfig = {...}` matni |
| `FIREBASE_API_KEY` | 2.6-banddagi Web API Key |
| `FB_SA` | 2.7-banddagi JSON faylning **to'liq** matni (bloknotda ochib, hammasini nusxalang) |
| `GEMINI_API_KEY` | 4-banddagi kalit |
| `TG_TOKEN` | 3-banddagi bot tokeni |
| `TG_SECRET` | o'zingiz o'ylagan uzun so'z, masalan `onatili2026sirliSoz` |
| `SITE_URL` | Worker manzili, masalan `https://onatili.<sizning-subdomen>.workers.dev` |
| `ESSAY_MODEL` | (ixtiyoriy) esse uchun model; bo'sh qolsa `gemini-2.5-pro` ishlatiladi |

4. **Deployments → oxirgi deploy → Retry deployment** (kalitlar kuchga kirishi uchun).

## 6. Bog'lash

1. Firebase → **Authentication → Settings → Authorized domains → Add domain** → `onatili.<subdomen>.workers.dev`.
2. Brauzerda oching: `https://onatili.<subdomen>.workers.dev/tg/setup?key=<TG_SECRET>` → `"ok": true` chiqishi kerak (bot ulandi).
3. Tekshirish: `https://onatili.<subdomen>.workers.dev/api/ai` → `"gemini": true` bo'lishi kerak.

## 7. Birinchi kirish

1. Saytni oching → **Birinchi sozlash** oynasida admin ismi, login va parolini kiriting (bir marta so'raladi).
2. **Xodimlar** → o'qituvchilar; **Guruhlar** → guruh va o'tish foizi; **Mavzular** → guruhga mavzularni ochish; **O'quvchilar** → login/parollar.
3. **AI** bo'limida kunlik limitlarni qo'ying va «AI ulanishini tekshirish» ni bosing.
4. Telegramda botingizni oching → /start → admin login/paroli bilan kiring.

## O'z domeningiz (ixtiyoriy, Cloudflare orqali)

Agar `onatili.uz` kabi domen sotib olgan bo'lsangiz:
1. Cloudflare → **Add a domain** → domeningizni yozing → **Free** rejani tanlang. Cloudflare bergan ikkita **nameserver**ni domen sotib olgan saytingizdagi (registrator) sozlamalarga yozing (kuchga kirishi bir necha soatgacha).
2. **Workers & Pages → onatili → Settings → Domains & Routes → Add → Custom domain** → `onatili.uz` (yoki `www.onatili.uz`) → **Add**.
3. Firebase → **Authentication → Settings → Authorized domains** ga shu domenni ham qo'shing.
4. Cloudflare'dagi `SITE_URL` Secret qiymatini yangi manzilga almashtiring → **Retry deployment** → `https://<domen>/tg/setup?key=<TG_SECRET>` ni bir marta oching.

Domen bo'lmasa, `https://onatili.<subdomen>.workers.dev` manzili ham bepul va to'liq ishlaydi.

## Mock test qo'shish (keyin)

**Admin → Mocklar → PDF dan yangi mock**: PDF yuklang → savollar kesiladi → «AI bilan javob topish» → javoblarni tekshiring → **45-topshiriq (esse) vaziyati** maydoniga topshiriq matnini yozing → **Nashr qilish**. O'quvchi testdan so'ng esseni rasm/PDF qilib yuklaydi, AI rasmiy mezon bo'yicha baholaydi, o'qituvchi natija sahifasida tasdiqlaydi yoki o'zgartiradi. Esse fayllari o'qituvchi/adminning Telegramiga ham boradi (bot ulangan bo'lsa).

## Keyingi yangilanishlar

Har yangi zipda: fayllarni repozitoriy papkasiga ko'chiring → **Overwrite all** → GitHub Desktop'da **Commit to main** → **Push origin**. Cloudflare 1–2 daqiqada o'zi yangilaydi. `firestore.rules` o'zgargan bo'lsa (yangilik ro'yxatida aytiladi), uni Firebase'da qayta **Publish** qiling.

## Audiokitoblar

Ikki yo'l: **platformadan** (Admin → 🎧 Audiokitoblar → ➕ Kitob qo'shish, hajm cheklovi yo'q — bir marta Firebase Storage'ni yoqish kerak) yoki **Telegram botda** /audio (20 MB gacha). Batafsil: **AUDIO.md**.

## Muammolar

| Belgi | Yechim |
|---|---|
| «Sayt hali sozlanmagan» | `FIREBASE_CONFIG` kiritilmagan yoki deploy qayta qilinmagan |
| «Bu domen ruxsat etilmagan» | 6.1-band |
| Bot javob bermaydi | 6.2-banddagi `/tg/setup` ni qayta oching; `TG_TOKEN`, `SITE_URL` ni tekshiring |
| Esse: «AI ulanmagan» | `GEMINI_API_KEY` va `FB_SA` Secret sifatida kiritilganini tekshiring |
| Ruxsat xatosi (permission) | `firestore.rules` Publish qilinmagan |
