# 🎧 Audiokitoblar — yo'riqnoma (v2)

Saytda yangi **🎧 Audiokitoblar** bo'limi bor (o'quvchi menyusida va Admin → Audiokitoblar). Kitoblarni admin **Telegram bot orqali** yuklaydi — hech qanday qo'shimcha hisob, kalit yoki pullik xizmat kerak emas. Fayllar Telegram serverida saqlanadi, sayt ularni Worker orqali o'ynatadi.

## Joylash (bir marta)
1. Zipdagi fayllarni repozitoriy papkasiga ko'chiring → **Overwrite all** → GitHub Desktop: **Commit to main** → **Push origin**. Cloudflare 1–2 daqiqada yangilanadi.
2. Yangi kalit yoki sozlama **kerak emas** (mavjud `TG_TOKEN` va `FB_SA` ishlatiladi).
3. Ixtiyoriy: `firestore.rules` ni Firebase → Firestore → Rules ga qo'yib **Publish** qiling (audiobooks qoidasi qo'shildi; qo'ymasangiz ham ishlaydi).

## Kitob qo'shish (admin yoki yordamchi admin)
1. Botda **🎧 Audiokitoblar** tugmasini bosing yoki `/audio` yozing (menyu tugmasi ko'rinmasa — /menu).
2. **➕ Yangi audiokitob qo'shish** → kitob **nomini** yozing → **muallifni** yozing (bilmasangiz «-»).
3. **Audio fayllarni** yuboring: bitta yoki bir nechta qism, tartib bilan. Kanaldan **forward** qilsangiz ham bo'ladi. Har qabul qilingan fayl ostida 👌 chiqadi.
   - 🖼 Muqova kerak bo'lsa — rasm yuboring (ixtiyoriy; bo'lmasa chiroyli muqova avtomatik chiziladi).
   - 🔗 Fayl o'rniga to'g'ridan **mp3 havola** (`https://…mp3`) yuborsa ham bo'ladi.
4. **✅ Tayyor** bosing — kitob darhol saytda chiqadi.

Keyin: ro'yxatdan kitobni tanlab **➕ Qism qo'shish** yoki **🗑 O'chirish** mumkin. Saytda ham admin kitob sahifasida 🗑 tugmasi bor.

⚠️ **20 MB cheklovi.** Telegram bot 20 MB dan katta faylni saytga uzata olmaydi. Katta kitobni qismlarga (boblarga) bo'lib yuboring — 64 kbit/s mp3 da 20 MB ≈ 40 daqiqa. Kattaroq fayl yuborilsa bot ogohlantiradi.

## O'quvchi nima ko'radi
- Kitoblar ro'yxati: muqova, nom, muallif, davomiylik, tinglash progressi; 6 tadan ko'p bo'lsa qidiruv.
- Pleer: ▶/⏸, **10 soniya orqaga / oldinga**, oldingi/keyingi qism, vaqt chizig'i, tezlik 0,75×–2×.
- To'xtagan joy (qism + soniya) eslab qolinadi; qism tugasa keyingisi o'zi boshlanadi.
- Boshqa bo'limga o'tsa ham ijro davom etadi — pastda mini pleer chiqadi. Telefon qulf ekranida ham boshqarish tugmalari bor.

## Texnik
- Firestore: `audiobooks/{id}` = `{ id, title, author, duration, fileUrl, cover, parts[{fid|url, dur, size, name, mime}], createdAt }`; yuklash paytidagi qoralama — `audioparts/`.
- Worker: `GET /api/audio` — ro'yxat; `GET /audio/{id}/{n}` — n-qism oqimi (Range, oldinga o'tkazish ishlaydi); `GET /audio/{id}/cover`; `POST /api/audio {del}` — admin o'chiradi.
- Sinov: `node tests/bot.test.mjs` (43 ta, audio sinovi bilan).
