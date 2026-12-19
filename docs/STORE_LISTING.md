# ORBIT POP — Mağaza Metinleri ve Beyan Taslakları

Durum: TASLAK. Yalnızca koddan doğrulanan özellikler yazıldı (100 seviyelik kampanya, 5 dünya, Meydan Okuma modu,
6 güçlendirici, günlük görev, kozmetikler, başarımlar, TR/EN, yerel kayıt). Çevrimiçi sıralama, hesap, satın alma YOKTUR; yazılmamalı.
Bu belge OC-1 kapanmadan mağaza gizlilik/veri beyanı olarak GÖNDERİLMEZ (bkz. PRIVACY_INVENTORY.md §2b).

## Ortak
| Alan | Değer |
|---|---|
| Ad | ORBIT POP |
| Bundle ID / applicationId | com.orbitpop.studio |
| Fiyat | Ücretsiz, reklamlı (AdMob), uygulama içi satın alma YOK |
| Kategori | Oyunlar > Bulmaca (alt: Arcade) |
| İkon | public/store-icon-1024x1024.png (1024x1024, RGB, alfa yok) |
| Destek e-postası | **EKSİK: ORBIT POP'a özel adres gerekli** (kortbull@gmail.com kullanılmayacak) |
| Gizlilik politikası URL | **EKSİK: herkese açık URL gerekli** (kaynak: docs/PRIVACY_POLICY.md) |
| Destek sayfası URL | **EKSİK** |

## Türkçe
**Alt başlık (iOS, ≤30):** Nişan al, eşleştir, patlat.
**Kısa açıklama (Play, ≤80):** Kozmik baloncukları nişan alıp eşleştir, zincirleme patlat.

**Açıklama:**
ORBIT POP, uzayın derinliklerinde geçen bir baloncuk atışı bulmacasıdır. Nişan al, aynı renkleri eşleştir, zincirleme patlamalar yap.

• 5 dünyada 100 seviyelik kampanya
• Sınırlı atışlı, taktik gerektiren Meydan Okuma modu
• 6 güçlendirici: Hassasiyet, Nova, Prizma, Şimşek, Ateş Topu ve Anahtar
• Günlük görev, başarımlar ve kozmetik seçenekler
• Türkçe ve İngilizce
• Hesap gerekmez; ilerlemen cihazında saklanır

Ücretsizdir. Ödüllü video ve ara sıra gösterilen reklamlar içerir; satın alma yoktur.

**Anahtar kelimeler (iOS, ≤100):** baloncuk,bulmaca,nişan,eşleştir,arcade,uzay,patlat,zincir,puzzle,bubble

## English
**Subtitle (iOS, ≤30):** Aim. Match. Explode. Repeat.
**Short description (Play, ≤80):** Aim, match and chain-pop cosmic bubbles across 100 levels.

**Description:**
ORBIT POP is a space-themed bubble-shooter puzzle. Aim, match colors and trigger chain explosions.

• 100-level campaign across 5 worlds
• Challenge mode with limited shots and tactical puzzles
• 6 power-ups: Precision, Nova, Prism, Lightning, Fireball and Switch
• Daily challenge, achievements and cosmetics
• English and Turkish
• No account needed; your progress is stored on your device

Free to play. Contains rewarded video ads and occasional interstitial ads; there are no in-app purchases.

**Keywords (iOS, ≤100):** bubble,shooter,puzzle,aim,match,arcade,space,pop,chain,casual

## Ekran görüntüleri
Gerçek cihaz/simülatör görüntüsü gerekir. Sandbox'ta cihaz yok; web derlemesinden tarayıcı görüntüsü alınabilir ama mağazaya
"cihaz görüntüsü" diye yüklenmemeli. Gerekli boyutlar (resmi gereksinimi App Store Connect/Play Console'da doğrula):
iOS 6.9" ve 6.5" iPhone seti; Play: en az 2 telefon görüntüsü + 512x512 ikon + 1024x500 öne çıkan görsel.

## App Store gizlilik beyanı (App Privacy) — TASLAK, GÖNDERME
Kaynak: Google AdMob SDK veri açıklaması (13.12.0 için yazılmış; 13.13.0 doğrulanmadı) ve PrivacyInfo.xcprivacy.
- Veri toplama: SDK kaynaklı Device ID, Advertising Data, Product Interaction, Crash/Performance Data, Coarse Location (Google'ın sayfası). Bağlantı (linked) durumu Google'ca belirtilmeyen alanlar BELİRSİZ.
- Tracking: **BELİRSİZ** — OC-1 (Google'ın yazılı yanıtı) olmadan "Hayır" da "Evet" de yazılmaz. ATT kapalı kalır.
- Uygulamanın kendi verisi: hesap yok, sunucu yok; yalnızca yerel kayıt.

## Google Play Veri Güvenliği — TASLAK, GÖNDERME
- Android SDK davranışı için resmi Google AdMob Android veri açıklaması ayrıca doğrulanacak (Android ajanı notu: PRIVACY_INVENTORY.md'ye eklenecek).
- Paylaşılan veri (reklam SDK'sı): cihaz/diğer kimlikler, reklam verisi, çökme/performans günlükleri — Google sayfasıyla birebir doğrulandıktan sonra işaretlenecek.
- Veri silme: hesap yok; uygulamayı kaldırmak yerel veriyi siler.
- Reklam kimliği (AD_ID) izni: Android manifestinde bildirimi Android ajanının çıktısına göre netleştir.

## Hedef kitle / yaş
Genel kitle; çocuklara yönelik DEĞİL (Play "Families" politikası ve COPPA/Kids kategorisi seçilmemeli). Yaş derecelendirme anketi
mağazada doldurulacak (kullanıcı hesabı gerekir). Çocuklara yönelik değilse bunu beyan et; reklam içerik derecelendirmesini AdMob'da ayarla.
