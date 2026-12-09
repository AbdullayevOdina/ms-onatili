// ONA TILI — kitoblar (bo'limlar), bloklar va mavzular. Yagona manba:
// node scripts/gen_sections.mjs → src/core.js (SECTIONS) va worker.js (SECS, TOPICS) yangilanadi.
// Yozuv: eski lotin (o', g'); saytda va botda avtomatik yangi alifboda ko'rsatiladi.
export const BOOKS = [
  { id: "idc1", pre: "", title: "Universal qo'llanma", short: "Universal", ico: "📘", blocks: [
    ["1–5-mavzular: Fonetika va grafika", ["Unli tovushlar", "Undosh tovushlar", "Bo'g'in, urg'u, qo'sh va qator undoshlar", "Fonetik hodisalar (tovush tushishi, orttirilishi, almashinishi)", "Alifbo va grafika. Yangi o'zbek alifbosi"]],
    ["6–10-mavzular: Orfografiya va orfoepiya", ["Unli va undoshlar imlosi", "Asos va qo'shimchalar imlosi", "Qo'shib, chiziqcha bilan va ajratib yozish", "Bosh harflar imlosi va bo'g'in ko'chirish", "Orfoepiya: adabiy talaffuz me'yorlari"]],
    ["11–15-mavzular: Leksikologiya", ["So'z va uning ma'nolari (bir ma'noli, ko'p ma'noli, ko'chma ma'no)", "Sinonim, antonim, omonim va paronimlar", "O'z va o'zlashgan qatlam. Eskirgan va yangi so'zlar", "Qo'llanish doirasiga ko'ra so'zlar: sheva, atama, kasb-hunar, jargon", "Frazeologiya va leksikografiya (lug'atlar)"]],
    ["16–20-mavzular: Morfemika va so'z yasalishi", ["Morfema va uning turlari", "Qo'shimchalar: so'z yasovchi, shakl yasovchi, so'z o'zgartuvchi", "So'z yasash usullari", "Tuzilishiga ko'ra so'zlar: sodda, qo'shma, juft, takroriy", "So'z turkumlari tasnifi"]],
    ["21–25-mavzular: Fe'l", ["Fe'lning ma'no turlari. O'timli va o'timsiz, bo'lishli va bo'lishsiz fe'llar", "Fe'l nisbatlari", "Fe'l mayllari, zamonlari, shaxs-son shakllari", "Fe'lning vazifa shakllari: sifatdosh, ravishdosh, harakat nomi", "Ko'makchi fe'llar va to'liqsiz fe'l"]],
    ["26–30-mavzular: Ot, sifat, son", ["Ot: ma'no turlari, atoqli va turdosh otlar", "Ko'plik, egalik va kesimlik shakllari", "Kelishiklar", "Sifat: ma'no turlari va darajalari", "Son: ma'no turlari va imlosi"]],
    ["31–35-mavzular: Ravish, olmosh va yordamchi so'zlar", ["Ravish", "Olmosh", "Ko'makchilar", "Bog'lovchilar va yuklamalar", "Modal, undov va taqlid so'zlar"]],
    ["36–40-mavzular: Sintaksis. Sodda gap", ["So'z birikmasi", "Gap va uning turlari", "Bosh bo'laklar: ega va kesim", "Ikkinchi darajali bo'laklar", "Uyushiq va ajratilgan bo'laklar. Undalma va kirish so'zlar"]],
    ["41–45-mavzular: Qo'shma gap va punktuatsiya", ["Bog'langan qo'shma gap", "Ergash gapli qo'shma gap", "Bog'lovchisiz qo'shma gap", "Ko'chirma va o'zlashtirma gap", "Punktuatsiya: tinish belgilari"]],
    ["46–48-mavzular: Matn, uslub va esse", ["Matn va uning tuzilishi", "Nutq uslublari", "Esse yozish: talablar va baholash mezonlari"]]
  ] },
  { id: "idc2", group: "Maktab darsliklari", pre: "2-", title: "5-sinf Ona tili · 1-qism", short: "5-sinf 1", ico: "📗", blocks: [
    ["1–5-mavzular: Alifbo, gap va matn", ["Alifbo va harflar", "Darak gap va uning tinish belgilari", "So'roq gap va buyruq gap", "Istak gap va undov gap", "Matn, sarlavha va xatboshi"]],
    ["6–10-mavzular: So'z ma'nosi va fe'l", ["So'zning bosh va ko'chma ma'nosi", "Fe'l: harakat va holat fe'llari", "Bo'lishli va bo'lishsiz fe'llar", "Fe'l zamonlari", "Tasviriy matn va hikoya yozish"]],
    ["11–15-mavzular: Unlilar, sinonimlar, lug'at", ["Unlilar talaffuzi va imlosi: a, o, o'", "Unlilar talaffuzi va imlosi: e, i, u", "Sinonimlar va sinonimik qator", "Talaffuzi va yozilishi farq qiladigan so'zlar", "Lug'atlar bilan ishlash"]],
    ["16–20-mavzular: Atoqli otlar va undoshlar imlosi", ["Atoqli otlar va bosh harf imlosi", "Joy nomlarining yozilishi", "K–g, q–g' almashinuvi", "D–t, b–p undoshlari imlosi", "Iqtibos, epigraf va taqdimot"]]
  ] },
  { id: "idc3", group: "Maktab darsliklari", pre: "3-", title: "5-sinf Ona tili · 2-qism", short: "5-sinf 2", ico: "📙", blocks: [
    ["1–5-mavzular: Undoshlar imlosi va ot", ["F, v, p undoshlari imlosi", "Q va g' undoshlari imlosi", "Z–s undoshlari va tutuq belgisi", "Ot va uning ma'no turlari", "Ko'plik qo'shimchasi"]],
    ["6–10-mavzular: Sifat va bo'g'in", ["Sifat: ma'nosi va so'roqlari", "Tub va yasama sifatlar", "Sifat darajalari", "O'yin nomlari va qo'shtirnoq imlosi", "Bo'g'in va so'zni bo'g'in ko'chirish"]],
    ["11–15-mavzular: Son va olmosh", ["Son va uning ma'no turlari", "Sanalarni va raqamlarni yozish", "-ta qo'shimchasi va sonlar imlosi", "O'lchov (hisob) so'zlari", "Olmosh"]],
    ["16–20-mavzular: Lug'at boyligi", ["Eskirgan so'zlar: tarixiy so'zlar va arxaizmlar", "Yangi so'zlar (neologizmlar)", "Harf birikmalari va yangi alifbo: ş, ç, ng", "Antonim va omonimlar", "Iboralar (frazeologik birikmalar)"]],
    ["21–25-mavzular: Nutq uslublari", ["So'zlashuv uslubi", "Dialog va uning tinish belgilari", "Rasmiy uslub: ariza, e'lon, tabrik", "Badiiy va ilmiy uslub", "Kitob haqida taqriz yozish"]]
  ] },
  { id: "idc4", pre: "4-", title: "Adabiyot — asarlar", short: "Asarlar", ico: "📚", blocks: [
    ["1–5: O'tkan kunlar, Kecha va kunduz", ["\"O'tkan kunlar\" – 1-qism (1–71 bet) — Abdulla Qodiriy", "\"O'tkan kunlar\" – 2-qism (72–154 bet) — Abdulla Qodiriy", "\"O'tkan kunlar\" – 3-qism (155–220 bet) — Abdulla Qodiriy", "\"Kecha va kunduz\" – 1-qism (3–110 bet) — Abdulhamid Cho'lpon", "\"Kecha va kunduz\" – 2-qism (111–265 bet) — Abdulhamid Cho'lpon"]],
    ["6–10: Tushda kechgan umrlar, Ikki eshik orasi, Lolazor", ["\"Tushda kechgan umrlar\" – 1-qism (1–65 bet) — O'tkir Hoshimov", "\"Tushda kechgan umrlar\" – 2-qism (66–142 bet) — O'tkir Hoshimov", "\"Ikki eshik orasi\" – 1-qism (1–112 bet) — O'tkir Hoshimov", "\"Ikki eshik orasi\" – 2-qism (113–215 bet) — O'tkir Hoshimov", "\"Lolazor\" — Murod Muhammad Do'st"]],
    ["11–15: Otamdan qolgan dalalar, Qiyomat", ["\"Otamdan qolgan dalalar\" – 1-qism (1–74 bet) — Tog'ay Murod", "\"Otamdan qolgan dalalar\" – 2-qism (75–168 bet) — Tog'ay Murod", "\"Qiyomat\" – 1-qism (1–66 bet) — Chingiz Aytmatov", "\"Qiyomat\" – 2-qism (67–126 bet) — Chingiz Aytmatov", "\"Qiyomat\" – 3-qism (127–188 bet) — Chingiz Aytmatov"]],
    ["16–20: Asrga tatigulik kun, Zamonamiz qahramoni", ["\"Asrga tatigulik kun\" – 1-qism (1–147 bet) — Chingiz Aytmatov", "\"Asrga tatigulik kun\" – 2-qism (148–242 bet) — Chingiz Aytmatov", "\"Asrga tatigulik kun\" – 3-qism (243–421 bet) — Chingiz Aytmatov", "\"Zamonamiz qahramoni\" – 1-qism (1–68 bet) — Mixail Lermontov", "\"Zamonamiz qahramoni\" – 2-qism (69–173 bet) — Mixail Lermontov"]],
    ["21–25: Yashamoq, Sag'ri teri tilsimi", ["\"Yashamoq\" – 1-qism (1–140 bet) — Yu Xua", "\"Yashamoq\" – 2-qism (141–281 bet) — Yu Xua", "\"Sag'ri teri tilsimi\" – 1-qism (Tilsim) — Onore de Balzak", "\"Sag'ri teri tilsimi\" – 2-qism (Yuraksiz ayol) — Onore de Balzak", "\"Sag'ri teri tilsimi\" – 3-qism (Jon talvasasi) — Onore de Balzak"]],
    ["26–31: Graf Monte Kristo, Yo'l-yo'l pijama, Gulliver", ["\"Graf Monte Kristo\" – 1-qism (1–243 bet) — Aleksandr Dyuma", "\"Graf Monte Kristo\" – 2-qism (244–497 bet) — Aleksandr Dyuma", "\"Graf Monte Kristo\" – 3-qism (498–745 bet) — Aleksandr Dyuma", "\"Yo'l-yo'l pijama kiygan bolakay\" — Jon Boyn", "\"Gulliverning sayohatlari\" – 1-qism (1–115 bet) — Jonatan Svift", "\"Gulliverning sayohatlari\" – 2-qism (116–242 bet) — Jonatan Svift"]],
    ["32–37: Qissa va dramalar", ["\"Sudxo'rning o'limi\" — Sadriddin Ayniy", "\"Chapaklar va chalpaklar mamlakati\" — Erkin A'zam", "\"Oq kema\" — Chingiz Aytmatov", "\"Molxona\" — Jorj Oruell", "\"Kichkina shahzoda\" — Antuan de Sent-Ekzyuperi", "\"Temir xotin\" — Sharof Boshbekov"]],
    ["38–42: Hikoya va she'riyat", ["\"Ranjkom\" — Abdulla Oripov", "\"Anor\" — Abdulla Qahhor", "\"Mening o'g'rigina bolam\" — G'afur G'ulom", "\"Muzqaymoq\" — Odil Yoqubov", "\"Tafakkur\" — Zulfiya Qurolboy qizi"]],
    ["43–47: Zamonaviy hikoyalar", ["\"Shamolni tutib bo'lmaydi\" — Nazar Eshonqul", "\"Maymun yetaklagan odam\" — Nazar Eshonqul", "\"Puankare\" — Abduqayum Yo'ldosh", "\"Hayotga muhabbat\" — Jek London", "\"Oq sukunat\" — Jek London"]],
    ["48–53: Jahon hikoyachiligi", ["\"Garov\" — Anton Chexov", "\"Xameleon\" — Anton Chexov", "\"Semiz va ozg'in\" — Anton Chexov", "\"Malla sochlilar uyushmasi\" — Artur Konan Doyl", "\"Evrilish\" — Frans Kafka", "Aziz Nesin hikoyalari"]]
  ] },
  { id: "idc5", pre: "5-", title: "Adabiyot nazariyasi", short: "Nazariya", ico: "🖋", blocks: [
    ["1–5-mavzular: Adabiy tur va janrlar", ["Adabiyot turlari: epos, lirika, drama", "Epik janrlar: roman, qissa, hikoya, ertak, doston", "Lirik janrlar va mumtoz she'riy shakllar (g'azal, ruboiy, tuyuq, fard, muxammas)", "Dramatik janrlar: tragediya, komediya, drama", "Xalq og'zaki ijodi (folklor)"]],
    ["6–10-mavzular: Badiiy asar tahlili", ["Syujet va kompozitsiya", "Obraz, xarakter va badiiy detal", "Mavzu, g'oya va konflikt", "Badiiy tasvir vositalari: o'xshatish, sifatlash, jonlantirish, metafora", "Mumtoz badiiy san'atlar: tashbeh, tazod, tajnis, iyhom, talmeh, tajohuli orifona"]],
    ["11–15-mavzular: She'r tuzilishi va adabiyot tarixi", ["Barmoq vazni, bo'g'in va turoq", "Aruz vazni asoslari", "Qofiya, raviy va radif", "Mumtoz adabiyot: Navoiy, Bobur va boshqalar", "Jadid adabiyoti va XX asr o'zbek adabiyoti"]]
  ] }
];
