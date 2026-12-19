# ORBIT POP — App Store Gizlilik Veri Envanteri (iOS v1)

Son kontrol: 2026-12-19. Bu belge **doğrulanmış** ve **doğrulanamamış** bilgiyi ayrı gösterir. "DOĞRULANAMADI" yazan her yer, kaynağın açıkça söylemediği yerdir ve bir varsayım olarak işaretlenmiştir.

## 0. Kaynaklar ve sınırları
| Kaynak | Ne sağlıyor | Sınır |
|---|---|---|
| Google, "App Store data disclosure" (developers.google.com/admob/ios/privacy/data-disclosure) | SDK'nın topladığı veri türleri, amaçlar, kısmen bağlılık notu | Sayfa **SDK 13.12.0** için yazılmış; biz **13.13.0** kullanıyoruz (fark: 1 küçük sürüm, değişiklik **doğrulanamadı**). "Takip" sütunu yok. Sayfa özetleyici araçla okundu, tablo birebir kopya değil. |
| Google, "Privacy strategies" sayfası | ATT isteğe bağlıdır; Publisher first-party ID (SDK ≥10.14.0, **varsayılan açık**) | ATT reddedilince/hiç istenmeyince SDK davranışı **belirtilmiyor**. |
| Apple, "User privacy and data use" | "Tracking" tanımı; SDK sorumluluğu | Kişiselleştirilmemiş reklamı açıkça ele almıyor. |
| SDK 13.13.0 ikili paketi (`dl.google.com/...googlemobileadsios-spm-13.13.0.zip`) | SDK'nın **kendi** `PrivacyInfo.xcprivacy` dosyası | Bu ortamın ağ ayarları dl.google.com'a izin vermiyor → **indirilemedi, içi okunamadı**. |
| Eklenti kaynağı (`@capacitor-community/admob` 9.1.0, Swift) | Eklentinin ne çağırdığı | Okundu (bkz. §3). |
| `webview-native-ui/engine` 1.2.1 Swift kaynağı | Ağ/IDFA kodu var mı | Swift kaynağı tarandı: ağ, IDFA, ATT kodu **yok**. İçindeki `NativeUIPng.xcframework` önceden derlenmiş ikili; **içi denetlenemedi**. |

## 1. Veri türü bazında karşılaştırma
"Kullanıcıyla ilişkili" ve "takip" sütunlarında **Google yazdıysa** "Google: …" diye belirtilmiştir; yazmadıysa **DOĞRULANAMADI**'dır.

| Veri türü (App Store adı) | Toplanıyor mu? | Kullanıcıyla ilişkili mi? | Takip için mi? | Amaçlar | Manifestte şu an | ASC'de gereken beyan |
|---|---|---|---|---|---|---|
| **Device ID** | Evet (Google: "advertising identifier or other app- or developer-bounded identifiers") | **DOĞRULANAMADI** (Google yazmıyor) | **DOĞRULANAMADI** (Google yazmıyor; ATT yok, IDFA sıfır gelir) | Google: third-party advertising, analytics | Linked=false, Tracking=false; ThirdPartyAdvertising+Analytics | Veri türü beyan edilir. Bağlılık/takip için §2'ye bakın |
| **Advertising Data** ("ads the user has seen") | Evet | **DOĞRULANAMADI** | **DOĞRULANAMADI** | Google: analytics ve advertising özellikleri | Linked=false, Tracking=false; ThirdPartyAdvertising+Analytics | Beyan edilir |
| **Product Interaction** (uygulama açma dokunuşu, video izleme) | Evet | **DOĞRULANAMADI** | **DOĞRULANAMADI** | Google: reklam performansını iyileştirme | Linked=false, Tracking=false; ThirdPartyAdvertising | Beyan edilir. Google yalnız reklam performansı der; "Analytics"in de eklenip eklenmeyeceği **DOĞRULANAMADI** |
| **Coarse Location** (IP'den veya Approximate Location Services, kullanıcı izin verirse) | Evet (IP'den). Biz konum izni istemiyoruz | **DOĞRULANAMADI** | **DOĞRULANAMADI** | **Google amaç yazmıyor** → manifestteki "ThirdPartyAdvertising" **benim varsayımım**, Google'ın değil | Linked=false, Tracking=false; ThirdPartyAdvertising | Beyan edilir; amaç için §4 doğrulaması şart |
| **Crash Data** | Evet | **Hayır** (Google: "non-user related") | Google belirtmiyor | Google: SDK sorunlarını tanılama/iyileştirme; tanı bilgisi reklam ve analitik için de kullanılabilir | Linked=false, Tracking=false; AppFunctionality+Analytics+ThirdPartyAdvertising (bu turda reklam eklendi) | Beyan edilir |
| **Performance Data** (açılış süresi, hang, enerji) | Evet | **Evet** (Google: "user-associated") | Google belirtmiyor | Google: kullanıcı davranışı/özellik etkinliği/planlama (Analytics); reklam gösterme ve reklam gösteren kuruluşlarla paylaşım (Third-Party Advertising) | Linked=true, Tracking=false; Analytics+ThirdPartyAdvertising | Beyan edilir, **bağlı** işaretlenir |

Not: Manifest, App Store Connect'teki "App Privacy" formunun yerine geçmez. Form elle doldurulur; ikisi tutarlı olmalıdır.

## 2. "İzleme (tracking)" beyanı — açık risk
- Apple'a göre izleme: uygulamanın verisini **başka şirketlerin** uygulama/site verileriyle hedefli reklam veya ölçüm için birleştirmek, ya da veri simsarına vermek. Apple ayrıca, uygulamanın kendisi öyle kullanmasa bile **bu amaçla veri birleştiren bir üçüncü taraf SDK** eklemenin izleme sayıldığını yazıyor.
- Google'ın sayfaları AdMob SDK'sının verileri başka geliştiricilerin verileriyle birleştirip birleştirmediğini **söylemiyor**. Bu yüzden "Takip: HAYIR" sonucu **Google tarafından teyit edilmiş değildir**; bizim kararımızdır: ATT istenmez, kişiselleştirilmemiş reklam (`npa=1`) istenir, IDFA erişimi izinsiz sıfırdır.
- **Yapılacak (kullanıcı):** (a) AdMob konsolunda *Privacy & messaging* ayarlarına ve Google'ın AdMob veri-işleme belgelerine bakın; (b) ilk CI çalışmasının artifact'indeki `privacy-manifests/` klasörüne bakın: arşive gömülü bütün `PrivacyInfo.xcprivacy` dosyaları (Google SDK'sınınki dahil) orada toplanır; bu, SDK'nın **beyan ettiği** veri türlerini görmenin yoludur. **Manifest, ATT gerekliliğinin kanıtı değildir:** veri türlerini gösterir, verinin Apple tanımına göre *izleme amacıyla* kullanılıp kullanılmadığını tek başına kanıtlamaz (ve çürütmez); (c) tereddütte "izleme: EVET" işaretleyin — bu durumda ATT açılmalıdır (`IOS_ATT_ENABLED=true`, `NSUserTrackingUsageDescription`, `NSPrivacyTracking=true`, Google izleme alan adları). Yanlış "hayır" beyanı inceleme reddi sebebidir.

## 2b. AÇIK KONTROL MADDESİ OC-1 — App Store Connect beyanı bu madde kapanana kadar KESİNLEŞTİRİLMEZ
**Durum: AÇIK.** ATT bu madde yüzünden varsayımla **açılmaz**, "izleme: hayır" da varsayımla **onaylanmaz**.

**Sorulacak soru (Google'a):** *"Google Mobile Ads SDK 13.13.0, iOS'ta ATT izni **istenmeden**, `npa=1` (kişiselleştirilmemiş reklam) ile ve Publisher first-party ID **kapalıyken**: (1) Device ID, Advertising Data, Product Interaction, Coarse Location, Crash ve Performance verilerinin her biri için hangileri kullanıcıyla ilişkilendirilir? (2) Bu veriler, Apple'ın 'tracking' tanımına göre (uygulama verisini başka şirketlerin uygulama/site verileriyle hedefli reklam veya ölçüm için birleştirme ya da veri simsarıyla paylaşma) izleme amacıyla kullanılır mı? (3) Cevabınızı 13.13.0 için resmî bir belgeyle teyit eder misiniz?"*

**Kanal:** AdMob konsolu → Yardım → destek formu / AdMob Yardım Merkezi'nde "SDK privacy / App Store privacy labels" belgeleri. Yanıtı (tarih + bağlantı/e-posta ID'si) bu belgeye ekleyin.

**Kapanış ölçütü (hepsi):**
1. Google'dan 13.13.0 için yazılı/resmî yanıt veya belge; §1'deki her "DOĞRULANAMADI" hücresi bu yanıta göre doldurulur.
2. CI artifact'indeki `privacy-manifests/` dosyaları yanıtla çelişmiyor (manifest tek başına kanıt değildir; yalnız tutarlılık kontrolüdür).
3. İzleme "evet" çıkarsa: ATT açılır (`IOS_ATT_ENABLED=true`, `NSUserTrackingUsageDescription`, `NSPrivacyTracking=true`, izleme alan adları, politika güncellemesi); "hayır" çıkarsa mevcut yapılandırma kalır.
4. Sonuç commit'te `docs/PRIVACY_INVENTORY.md` içine işlenir; yalnız ondan sonra App Store Connect "App Privacy" formu doldurulur.

## 3. ATT kapalıyken SDK/eklenti davranışı — çelişki kontrolü
| Konu | Bulgu | Çelişki var mı |
|---|---|---|
| Eklenti ATT çağırıyor mu | `requestTrackingAuthorization` yalnız JS çağırırsa çalışır (eklentide "DEPRECATED" notu var). `AdManager`, `IOS_ATT_ENABLED=false` iken çağırmıyor | Hayır |
| `NSUserTrackingUsageDescription` | Yok (doğrulandı) | Hayır |
| Kişiselleştirilmemiş reklam | Eklenti her istekte `npa=1` ekini ekliyor (`GADRequestWithOption`); `AdManager` iOS'ta `npa=true` veriyor | Hayır |
| IDFA | ATT yoksa Apple'a göre tanımlayıcı sıfırdır; SDK `AdSupport` ile bağlanır (Google'ın Package.swift'inde) — standarttır | Hayır |
| **Android: Publisher first-party ID** | **KAPATILDI (v1, derleme doğrulaması bekliyor):** `AdMob.java` içinde `MobileAds.initialize` tamamlanma geri çağrısında, JS'e dönüşten (`call.resolve`) yani ilk reklam isteğinden önce `MobileAds.putPublisherFirstPartyIdEnabled(false)` (Google Next-Gen SDK belgesi: statik, `boolean` döner, ayar kalıcıdır). Google, çağrının `initialize`'a göre sırasını yazmıyor; genel kural "initialize sonrası" olduğundan geri çağrıya konuldu. Eklenti 9.1.0 bu çağrıyı kendisi yapmadığından `scripts/patch-admob.mjs` (`postinstall`) ekler; `verify-android.mjs` varlığını, tek olduğunu, yalnızca `false` olduğunu ve `call.resolve` öncesinde geldiğini denetler. Hata olursa yalnızca günlüğe uyarı yazar (reklam akışı bozulmaz) | **AÇIK MADDE (OC-2) kapanış koşulu:** Android CI derlemesi yeşil + cihazda `OrbitPop` günlüğünde uyarı yok. Android gizlilik/veri güvenliği beyanı OC-1/OC-2 kapanmadan gönderilmez. `npa=1` korunuyor |
| **Publisher first-party ID** (SDK ≥10.14.0, Google'da varsayılan AÇIK) | **KAPATILDI (v1):** `AdMobPlugin.initialize()` içinde, `MobileAds.shared.start` satırının hemen öncesinde `MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)` (çağrıyı Google'ın gösterdiği biçimde yazdık). Eklenti `GoogleMobileAds`'e doğrudan bağımlı olduğundan modül içe aktarma sorunu yok. `initialize` yalnız `AdManager.start()` içinden ve o tek seferlik (`starting` önbelleği) çağrılır; yani çağrı SDK başlatılmadan önce, bir kez çalışır. Google, çağrının başlatmaya göre zamanlamasını yazmıyor; sıra bizim tasarımımızdır. **Kalıcılık:** eklenti `node_modules` içinde olduğundan çağrı `scripts/patch-admob.mjs` ile (`postinstall`) her `npm ci`'de yeniden eklenir; bağlam/sürüm uyuşmazsa kurulum **hata verir**. `scripts/verify-ios.mjs` çağrının varlığını, tek olduğunu, `start`'tan hemen önce geldiğini ve `true` olmadığını denetler | Çelişki yok. **Derlenmedi** (Swift Linux'ta derlenemez); ilk CI'da doğrulanacak |
| Eklentinin manifesti | Kendi `PrivacyInfo.xcprivacy` dosyası var: `SystemBootTime` / `35F9.1` | Çelişki yok; uygulama manifesti boş `AccessedAPITypes` listeler, Xcode birleştirir |
| `webview-native-ui/engine` | Swift kaynağında ağ/IDFA/ATT yok; ikili xcframework içi **denetlenemedi**; kendi privacy manifesti **yok** | **DOĞRULANAMADI** (ikili) |

Sonuç: ATT gerektiren bir takip davranışı **koda bakarak bulunamadı**; ancak SDK'nın kapalı ikilisi okunamadığı için bu **kesin kanıt değildir**.

## 4. SKAdNetwork (50 kayıt)
Google'ın güncel listesi (developers.google.com/admob/ios/3p-skadnetworks, sayfa "Last updated: January 30, 2026" diyor; aynı sayfada başka tarihler de var, çelişkili) **50 kimlik** veriyor. `Info.plist` ile birebir karşılaştırma: **50/50 aynı, eksik 0, fazla 0, sıra aynı.** Google sayfası listenin hangi SDK sürümü için olduğunu **belirtmiyor**; "13.13.0 için geçerli" diye **teyit edemedim**. Gönderim öncesi kapı: `npm run verify:skad` (`scripts/check-skadnetwork.mjs`) Google'ın canlı sayfasından kimlikleri çıkarıp karşılaştırır; imzalı workflow bunu imzalamadan önce otomatik çalıştırır. Sayfa alınamazsa veya biçim değişirse çıkış kodu 2 verir ve kapı **geçilmez** (elle karşılaştırın).

## 5. App Privacy anketi için sizden beklenen
0. **OC-1 (§2b) kapanmadan form doldurulmaz.**
1. §2'deki izleme kararını OC-1 ile teyit edin.
2. §1'deki "DOĞRULANAMADI" satırlarını artifact'teki `privacy-manifests/` dosyalarıyla karşılaştırın; farklıysa hem formu hem `PrivacyInfo.xcprivacy` dosyasını güncelleyin.
3. Herkese açık gizlilik politikası URL'si ve ORBIT POP destek e-postası (yer tutucular `docs/PRIVACY_POLICY.md` içinde boş).
4. Yaş derecelendirmesi: şiddet/kumar/olgun içerik yok; reklam içeren oyun.

## 6. Uygulamanın kendi davranışı (değişmedi)
Hesap yok; kendi sunucumuza veri gönderimi yok; oyun verisi yalnız cihazda (`localStorage`); kamera/mikrofon/konum/rehber/fotoğraf izni yok; IAP/abonelik yok. `scripts/verify-ios.mjs` izin anahtarlarının yokluğunu denetler.
