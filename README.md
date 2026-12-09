# Milliy Sertifikat · Ona tili platformasi

Ona tili va adabiyotdan Milliy sertifikatga tayyorlovchi platforma (Matematika v26 bazasida): 5 ta kitob (Universal qo'llanma, 5-sinf 1- va 2-qism, Adabiyot — 36 asar, Adabiyot nazariyasi), har mavzuda nazariya · 30 test · 20 yozma, mock testlar (Rash + esse), AI ustoz va esse tekshiruvchisi, Arena, reyting, sertifikat, Telegram bot, to'lov. Butun platforma yangi o'zbek alifbosida (Ö, Ğ, Ş, Ç).

- Joylash: **JOYLASH.md**
- Bot tafsilotlari: **BOT_SOZLASH.md**
- Audiokitoblar: **AUDIO.md**
- Mavzu matnlari: `manba/*.txt` (eski yozuvda yoziladi) → `sh build_index.sh` → `mavzular/*.json` (yangi alifbo) va `index.html`
- Kitoblar ro'yxati: `scripts/sections.mjs`
- Sinov: `node tests/bot.test.mjs`
