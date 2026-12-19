# ORBIT POP — Android yayın rehberi (Google Play)

Paket adı (applicationId): `com.orbitpop.studio`. Hedef API: 37 (Play gereksinimi: 31 Ağustos 2026'dan itibaren en az API 36). minSdk 26.

## Senin yapman gerekenler (bir kerelik)

1. **Google Play Console geliştirici hesabı** aç ve doğrula (play.google.com/console).
2. **Uygulamayı oluştur**: ad "ORBIT POP", paket adı `com.orbitpop.studio`. Mağaza girişi, gizlilik politikası URL'si, Veri güvenliği formu, İçerik derecelendirmesi, Reklam kimliği (AD_ID) beyanı ("Evet, reklam için") ve "Reklam içerir" işaretini doldur.
3. **Play Uygulama İmzalama (Play App Signing)** açık kalsın (varsayılan). Aşağıdaki keystore yalnızca *yükleme (upload) anahtarı*dır.
4. **Upload keystore üret** (kendi bilgisayarında; parolayı sen girersin, komutta parola yok):
   ```
   keytool -genkeypair -v -keystore orbitpop-upload.jks -alias orbitpop-upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
   `.jks` dosyasını ve parolaları güvenli yerde yedekle (şifre yöneticisi). **Repoya koyma.** Base64'e çevir: `base64 -w0 orbitpop-upload.jks` (macOS: `base64 -i orbitpop-upload.jks`).
5. **AdMob'da Android uygulaması** oluştur; **uygulama kimliğini** (`ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX`) ve iki **reklam birimi kimliğini** (geçiş + ödüllü; `.../XXXXXXXXXX`) al.
6. **GitHub → Settings → Environments → `android-production`** oluştur, zorunlu onaylayıcı ekle; secrets'ları bu ortama gir:

| Secret | İçerik |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | upload `.jks` dosyasının base64'ü |
| `ANDROID_KEYSTORE_PASSWORD` | keystore parolası |
| `ANDROID_KEY_ALIAS` | anahtar takma adı (`orbitpop-upload`) |
| `ANDROID_KEY_PASSWORD` | anahtar parolası |
| `ADMOB_ANDROID_APP_ID` | AdMob Android **uygulama** kimliği (`~` içerir) |
| `VITE_ADMOB_ANDROID_INTERSTITIAL` | Android geçiş reklamı birim kimliği (`/` içerir) |
| `VITE_ADMOB_ANDROID_REWARDED` | Android ödüllü reklam birim kimliği |
| `VITE_ADMOB_IOS_INTERSTITIAL`, `VITE_ADMOB_IOS_REWARDED` | iOS birim kimlikleri (release doğrulaması iki platformu da ister) |
| `PLAY_SERVICE_ACCOUNT_JSON` | *Opsiyonel.* Play yükleme için servis hesabı JSON içeriği |

7. **Play servis hesabı (opsiyonel, otomatik yükleme için)**: Google Cloud'da servis hesabı + JSON anahtarı oluştur; Play Console → Kullanıcılar ve izinler → hesabı davet et, uygulama için "Sürüm yönetimi" izni ver; JSON'u `PLAY_SERVICE_ACCOUNT_JSON` secret'ına yapıştır. Yoksa workflow yüklemeyi atlar, AAB'yi artifact bırakır; elle yüklersin.
8. **İlk sürüm**: Play yeni uygulamada ilk AAB'nin Console'dan **elle** yüklenmesini isteyebilir. İlk AAB'yi `android-release` çıktısından indirip dahili test kanalına elle yükle; sonra otomatik yükleme çalışır (workflow sürümü `draft` olarak bırakır, Console'dan yayına sen alırsın).

## Workflow'lar

- `android-build.yml`: PR/elle; lint, test, native-test derleme, `cap sync`, `verify-android`, debug APK + **imzasız** AAB. Secret gerekmez, Google TEST reklam kimliğiyle derler. Play'e yüklenemez.
- `android-release.yml`: yalnız elle ve onayla; secret kontrolü, `build:release`, gerçek AdMob kimliği enjeksiyonu, **imzalı AAB**, artifact; `upload_to_play=true` ve servis hesabı varsa Play'e `draft` yükler.

`versionCode`: girdi boşsa GitHub run numarası; Play'de her yüklemede artmalı. `versionName`: varsayılan `2.0.0` (`-PORBIT_VERSION_NAME` / `ORBIT_VERSION_NAME` ile değişir).

## Yerel kontrol

`npm run verify:android` (ve `node scripts/verify-android.mjs --self-test`). Gerçek derleme yalnızca Android SDK + JDK 21 olan ortamda/CI'da çalışır.
