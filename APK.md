# Android ilova (APK) — GitHub Actions orqali

Ilova saytni (https://onatili.onatilimsplatforma.workers.dev) to'liq ekranda ochadigan Android ilova (TWA).
Paket nomi: `uz.msplatforma.onatili`. Kodni o'zgartirish shart emas — sayt yangilansa, ilova ham yangilanadi.

## 1. Fayllarni repoga joylash
1. `onatili-v2.zip` ni oching, ichidagi hamma narsani repo papkasiga (`ms-onatili`) ustidan nusxalang.
   Muhim: `.github` va `.well-known` papkalari yashirin bo'lishi mumkin — ular ham nusxalansin.
2. GitHub Desktop → Commit → **Push origin**.

## 2. APK ni olish
1. GitHub'da repo → **Actions** → chapda **Android APK**.
2. Push qilganingizda o'zi boshlanadi. Qo'lda: **Run workflow** → **Run workflow**.
3. 5–8 daqiqadan keyin yashil ✓ chiqadi. Run'ni oching → pastda **Artifacts** → **onatili-apk** → yuklab oling.
4. Zip ichidagi `.apk` ni telefonga o'tkazing va o'rnating ("Noma'lum manbalardan o'rnatish"ga ruxsat bering).

## 3. Manzil satrini yo'qotish (assetlinks.json) — keyinroq
Hozir ilova ochilganda tepada kichik manzil satri ko'rinadi. Uni olib tashlash uchun:
1. Run sahifasidagi **Summary** da "SHA-256 barmoq izi" ni nusxalang.
2. `.well-known/assetlinks.json` faylini shunday qiling (BARMOQ_IZI o'rniga nusxalangan qiymat):
```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "uz.msplatforma.onatili",
    "sha256_cert_fingerprints": ["BARMOQ_IZI"]
  }
}]
```
3. Push qiling, sayt yangilangach https://onatili.onatilimsplatforma.workers.dev/.well-known/assetlinks.json ochilishini tekshiring.

Diqqat: secret qo'yilmasa, har run yangi kalit bilan imzolaydi — barmoq izi va imzo har safar boshqacha bo'ladi
(yangi APK ni o'rnatishdan oldin eskisini o'chirish kerak bo'ladi). Doimiy kalit uchun:
repo → Settings → Secrets and variables → Actions → **New repository secret**,
nomi `ANDROID_DEBUG_KEYSTORE_B64`, qiymati — debug.keystore faylining base64 matni
(kompyuterda: `keytool -genkeypair -v -keystore debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -validity 10000 -dname "CN=Android Debug,O=Android,C=US"`,
keyin `base64 -w0 debug.keystore`). Bu kalitni hech kimga bermang.

## Play Market uchun
Debug APK faqat telefonga o'rnatish va sinash uchun. Play Market'ga chiqarishda release imzo (AAB) kerak — alohida qilamiz.
