# 🎧 Audiokitoblar — yo'riqnoma (v3)

Saytda **🎧 Audiokitoblar** bo'limi bor (o'quvchi menyusida va Admin → Audiokitoblar). Kitoblarni admin yoki yordamchi admin **ikki yo'l** bilan yuklaydi:

| Yo'l | Qachon | Hajm |
|---|---|---|
| **Platformadan** (Admin → 🎧 Audiokitoblar → ➕ Kitob qo'shish) | Katta fayllar, butun kitob | Cheklovsiz (bitta fayl 1 GB gacha) |
| **Telegram bot** (/audio) | Kichik fayllar, telefondan tez | Har fayl 20 MB gacha |

Bot 20 MB dan katta fayl olsa: «Bu fayl katta, platformadan yuklang» deb sayt havolasini yuboradi.

---

## 1. Bir martalik sozlash — Firebase Storage (platformadan yuklash uchun)

1. **console.firebase.google.com** → Ona tili loyihangiz → chap menyu **Build → Storage** → **Get started**.
   - Firebase **Blaze** tarifini so'rasa — karta ulang. Bepul chegara: **5 GB saqlash, oyiga 100 GB yuklab olish** (US-mintaqa, masalan `us-central1`). Shundan oshsa pul yechiladi. Xavfsizlik uchun: Google Cloud → **Billing → Budgets & alerts** → 1 $ lik ogohlantirish qo'ying.
   - Mintaqa so'ralsa: **us-central1** (bepul chegara shu yerda).
   - «Start in production mode» ni tanlang.
2. **Storage → Rules** oynasiga zipdagi **`storage.rules`** faylining butun matnini qo'yib **Publish** bosing. Firebase «Firestore'ga ruxsat berilsinmi?» deb so'rasa — **Allow / Grant** bosing (qoida admin rolini Firestore'dan tekshiradi).
3. **Project settings → General → Your apps** dagi `firebaseConfig` da `storageBucket` qatori borligini tekshiring (masalan `…appspot.com` yoki `…firebasestorage.app`). Cloudflare'dagi **`FIREBASE_CONFIG`** Secret'ida ham shu qator bo'lishi kerak. Yo'q bo'lsa — butun configni qayta nusxalab `FIREBASE_CONFIG` ga qo'ying va **Retry deployment**.

## 2. Platformadan kitob qo'shish

1. Saytga admin bo'lib kiring → **Admin → 🎧 Audiokitoblar → ➕ Kitob qo'shish**.
2. **Kitob nomi**, **muallif**, kerak bo'lsa **qism raqami** (bo'sh qolsa 1-qismdan).
3. **Audio fayllar** — MP3 yoki M4A, bir nechtasini birdan tanlash mumkin (nomi bo'yicha tartiblanadi: `01-bob.mp3`, `02-bob.mp3`…). Muqova rasmi ixtiyoriy.
4. **⏫ Yuklash** — yuklanish foizi va MB ko'rinadi. Tugaguncha sahifani yopmang (yopsangiz brauzer ogohlantiradi). **⏹ To'xtatish** — chala fayllar o'chiriladi.
5. Tayyor bo'lgach kitob darhol ro'yxatda chiqadi.

**Mavjud kitobga qism qo'shish:** kitobni oching → **➕ Qism qo'shish** → fayl(lar) → «Qism raqami» ga joyini yozing (masalan 3 — 3-qism bo'lib qo'yiladi, qolganlari suriladi; bo'sh — oxiriga).
**O'chirish:** kitob sahifasida **🗑 O'chirish** — Storage'dagi fayllar ham o'chadi.

## 3. Bot orqali (avvalgiday, 20 MB gacha)

Botda **🎧 Audiokitoblar** yoki `/audio` → **➕ Yangi audiokitob** → nom → muallif → audio fayllar (forward ham bo'ladi, har biriga 👌) → muqova rasm (ixtiyoriy) yoki `https://…mp3` havola → **✅ Tayyor**. Ro'yxatdan kitobni tanlab **➕ Qism qo'shish** / **🗑 O'chirish**.
⚠️ Platformadan yuklangan kitobni **bot orqali** o'chirsangiz, Storage'dagi fayllar qolib ketadi — bunday kitoblarni saytdan o'chiring.

## O'quvchi nima ko'radi
- Kitoblar ro'yxati: muqova, nom, muallif, davomiylik, tinglash progressi; 6 tadan ko'p bo'lsa qidiruv.
- Pleer: ▶/⏸, 10 soniya orqaga/oldinga, oldingi/keyingi qism, vaqt chizig'i, tezlik 0,75×–2×.
- To'xtagan joy eslab qolinadi; qism tugasa keyingisi o'zi boshlanadi; boshqa bo'limda mini pleer; qulf ekranida boshqaruv.

## Muammolar
| Xabar | Yechim |
|---|---|
| «Ruxsat yo'q: … storage.rules» | 1.2-band: `storage.rules` ni Publish qiling, Firestore ruxsatiga «Allow» bosing |
| «Firebase Storage yoqilmagan yoki … storageBucket yo'q» | 1.1 va 1.3-bandlar |
| «Internet uzildi» | Qaytadan yuklang (chala fayllar avtomatik o'chiriladi) |

## Texnik
- Storage: `audiobooks/{kitobId}/{vaqt}-{fayl}`; qoidalar `storage.rules` (hamma o'qiydi, admin/subadmin yoki `admin:true` custom claim yozadi; audio/rasm, < 1 GB).
- Firestore: `audiobooks/{id}` = `{ id, title, author, duration, fileUrl, cover (Telegram), coverUrl/coverSp (Storage), parts[{fid | url+sp, dur, size, name, mime}], createdAt }`; bot qoralamasi `audioparts/`.
- Worker: `GET /api/audio` — ro'yxat; `GET /audio/{id}/{n}` — Telegram fayli oqimi yoki Storage havolasiga 302; `POST /api/audio {add}` — saytdan yuklangan qismlarni yozadi (faqat firebasestorage havolalari qabul qilinadi); `{del}` — o'chiradi va Storage yo'llarini qaytaradi.
- Sinov: `node tests/bot.test.mjs` (44 ta).
