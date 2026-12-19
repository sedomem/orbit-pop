# ORBIT POP — iOS Yayın Kılavuzu

Bu repoda **hiçbir sertifika, özel anahtar, parola veya gerçek reklam kimliği yoktur**. Tümü GitHub Secrets'ta durur.
Mac gerekmez: derleme GitHub Actions `macos-26` koşucusunda yapılır (Xcode 26 / iOS 26 SDK — Apple'ın 28 Nisan 2026 şartı).

## Mimarî notları
- Capacitor 9.2, **Swift Package Manager** tabanlı iOS projesi (`ios/App/CapApp-SPM`). **CocoaPods yoktur** (`Podfile`/`Pods` yok), bu yüzden `pod install` adımı bilerek yoktur.
- Bundle ID: `com.orbitpop.studio` · Sürüm `1.0` (build numarası release workflow'unda ayarlanır) · Minimum iOS 16.0 · **yalnız iPhone, yalnız dikey**.
- AdMob eklentisi (9.1.0) ek olarak `webview-native-ui/engine` ve Google SPM paketlerini derleme sırasında GitHub'dan çeker. Sürümler `Package.resolved` ile **sabitlidir** (commit'lidir): Google Mobile Ads 13.13.0, UMP 3.1.0, engine 1.2.1 (revizyon hash'leriyle). CI her çalışmada paketleri çözer, `scripts/compare-package-resolved.mjs` ile repodaki pinlerle karşılaştırır; uyuşmazsa **durur**, sonra arşivi `-disableAutomaticPackageResolution` ile yapar (yeni sürüm sessizce girmez). npm tarafı `package-lock.json` + `npm ci` ile sabittir.
- **Dikkat:** Bu `Package.resolved` dosyası Linux'ta, `git ls-remote` ile alınan gerçek etiket/revizyonlardan elle yazıldı (Swift/Xcode yoktu). İlk CI'da Xcode başka bir pin üretirse karşılaştırma adımı hata verir ve artifact'te `Package.resolved.from-ci` bulunur; onu repodaki dosyanın yerine koyup commit'leyin.

## İmzasız ve imzalı çıktı farkı (önemli)
`ios-build-unsigned.yml` **imzasız** arşiv üretir (`CODE_SIGNING_ALLOWED=NO`). Bu çıktı IPA'ya dönüştürülemez, **TestFlight/App Store Connect'e yüklenemez, cihaza kurulamaz**. Yalnızca "kod Xcode 26 ile derleniyor" kanıtıdır. TestFlight için `ios-testflight.yml` (App Store Connect API anahtarıyla **bulut yönetimli imzalama** ile **imzalı** arşiv → IPA) gerekir.

## GitHub'a ilk aktarım ve ilk derleme (siz yapacaksınız; ben push yapmıyorum)
1. github.com'da **boş, özel (private)** bir depo oluşturun (README/.gitignore/lisans eklemeyin). Özel depoda macOS dakikaları ücretli çarpanla sayılır; güncel plan/dakika kotanızı GitHub Billing'den kontrol edin.
2. Verilen arşivi açın (içinde `.git` ve tek yerel commit var). Terminalde proje klasöründe:
   ```
   git branch -M main
   git remote add origin https://github.com/<kullanici>/<depo>.git
   git push -u origin main
   ```
   Giriş GitHub'ın kendi penceresinden/Credential Manager'dan yapılır. **Token/parolayı sohbete yazmayın.**
3. Depoda **Actions** sekmesi → solda **iOS Build (unsigned)** → **Run workflow** (dal: `main`) → **Run workflow**.
4. İşin bitmesini bekleyin (yaklaşık 15–30 dk; ilk SPM indirmesi uzun sürebilir). Yeşil tik = derleme + arşiv başarılı. Kırmızıysa iş satırına tıklayıp başarısız adımın günlüğünü kopyalayın.
5. Aynı çalıştırma sayfasının altındaki **Artifacts** bölümünden `orbitpop-ios-unsigned` dosyasını indirin: `OrbitPop-unsigned-app.zip` (imzasız .app), `xcodebuild.log`, `Package.resolved.from-ci`, `privacy-manifests/` (arşivdeki tüm gizlilik manifestleri). Artifact 14 gün saklanır.
6. Bu çalıştırma geçmeden imzalı workflow'u (`ios-testflight.yml`) **çalıştırmayın**.

## Workflow'lar
| Dosya | Ne yapar | Sır gerekir mi |
|---|---|---|
| `.github/workflows/ios-build-unsigned.yml` | Sıra: Xcode 26 seç → `npm ci` → `lint` → `test` → `build:native-test` → `cap sync` → `verify-ios` → SPM çöz + pin doğrula → imzasız `xcodebuild archive` → `.app` zip artifact | **Hayır** (test AdMob kimlikleri) |
| `.github/workflows/ios-testflight.yml` | Yalnız elle çalışır, `ios-production` ortam onayı ister. Reklam kimliği denetimi → `build:release` → gerçek AdMob uygulama kimliğini Info.plist'e yazar → `verify-ios --release` → imzalı arşiv → IPA → (isteğe bağlı) TestFlight yükleme | **Evet** |

## GitHub Secrets (Settings → Environments → `ios-production` → Secrets)
| Ad | İçerik |
|---|---|
| `ASC_KEY_ID` | `C4J9MZKY5M` (ORBIT POP CI anahtarı; gizli değil) |
| `ASC_ISSUER_ID` | App Store Connect → Users and Access → Integrations sayfasındaki Issuer ID (gizli değil) |
| `ASC_KEY_P8` | İndirilen `AuthKey_C4J9MZKY5M.p8` dosyasının **metin içeriği** (Not Defteri ile açıp `-----BEGIN PRIVATE KEY-----` satırlarıyla birlikte tamamını yapıştırın; base64 gerekmez) |
| `ADMOB_IOS_APP_ID` | `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY` (iOS uygulama kimliği) |
| `VITE_ADMOB_IOS_INTERSTITIAL`, `VITE_ADMOB_IOS_REWARDED` | iOS reklam birimi kimlikleri (`.../1234567890`) |
| `VITE_ADMOB_ANDROID_INTERSTITIAL`, `VITE_ADMOB_ANDROID_REWARDED` | `verify-release.mjs` dört kimliği birlikte ister; Android aşamasına kadar yer tutucu **gerçek biçimli** değer gerekir. Android AdMob birimlerini oluşturunca doldurun. |

İmzalama: Sertifika ve profil Apple tarafında `-allowProvisioningUpdates` ile otomatik üretilir; `.p12`, profil veya sertifika parolası GEREKMEZ. Takım kimliği (`C7B48BF848`) gizli değildir, workflow içinde yazılıdır.

Güvenlik: Parolaları/anahtarları **sohbete, e-postaya veya repoya yazmayın**; yalnız GitHub Secrets ekranına yapıştırın. `ios-production` ortamına zorunlu onaylayıcı ekleyin, `main` dışı dallardan çalışmasını kısıtlayın.

## Sizin yapmanız gerekenler (Apple Developer)
1. Apple Developer Program üyeliği (yıllık ücretli) etkin olmalı.
2. Certificates, Identifiers & Profiles → **Identifiers**: `com.orbitpop.studio` App ID'sini kaydedin. **Zaten başka bir hesapta kayıtlıysa söyleyin; kimliği biz değiştirmeyiz, birlikte karar veririz.** (Bu ortamdan uygunluk kontrol edilemedi.)
3. (Gerekmiyor) Sertifika/profil elle üretilmez; bulut imzalama halleder.
4. (Yapıldı) App ID `com.orbitpop.studio` kayıtlı.
5. App Store Connect'te uygulamayı oluşturun (ad, bundle ID, SKU, birincil dil).
6. (Yapıldı) "ORBIT POP CI" API anahtarı (Admin; bulut sertifikası için gerekli).
7. AdMob'da iOS uygulaması ekleyin → uygulama kimliği + 2 reklam birimi (Interstitial, Rewarded). Test cihazı/`app-ads.txt` gerekiyorsa ekleyin.
8. Gizlilik politikası URL'si + ORBIT POP destek e-postası (bkz. `docs/PRIVACY_INVENTORY.md` §4).
9. Secrets'ı yukarıdaki gibi girin → önce `upload_to_testflight=false` ile çalıştırıp IPA'yı artifact olarak doğrulayın → sonra `true`.

Not (Xcode sürümü): GoogleMobileAds 13.4+ en az **Xcode 26.2** ister. `macos-26` imajında Xcode_26.0.1 … Xcode_26.6 kurulu (runner-images, Aralık 2026); workflow en yüksek 26.x'i seçer ve 26.2'nin altındaysa durur.

## Yapılmadı / doğrulanmadı (Linux'ta mümkün değil)
Ek: `MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)` yaması ve eklentinin `GADMaxAdContentRating`/`kGADAdSizeSmartBannerPortrait` kullanımı yalnız Google belgeleriyle doğrulandı; SDK arayüz dosyasıyla (swiftinterface) derleme düzeyinde doğrulanmadı, ilk CI derlemesi gerçek sınav olacak.
Gerçek Xcode derlemesi, arşiv, imzalama, IPA, simülatör/cihaz testi, Dynamic Island ve farklı iPhone ekran denemeleri, arka plan/ön plan davranışı, gerçek reklam gösterimi. Bunlar workflow çalıştıktan sonra TestFlight'ta cihazda test edilmelidir.
