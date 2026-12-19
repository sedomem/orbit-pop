# ORBIT POP — Yayın kontrol listesi (güncel durum için `docs/` raporlarına bakın)

## Kod kapıları
- [x] `npm ci` temiz kurulum
- [x] `npm run lint`, `npm test`, `npm run build`
- [x] `npm run build:release` yalnızca gerçek AdMob birimleriyle çalışır; dist taraması test kimliği/sahte ödül/service worker bulursa durur
- [ ] Gerçek AdMob uygulama + reklam birimi kimlikleri girildi
- [ ] Destek e-postası (`src/config/contact.ts`) ve yayınlanmış gizlilik politikası URL'si
- [ ] iOS: GitHub Actions / macOS runner'da Xcode 26 / iOS 26 SDK ile archive
- [ ] Android: `targetSdk` güncel Play şartı, imzalı AAB
- [ ] Gerçek cihaz testleri (iPhone + Android)

## iOS gönderim kapıları (hepsi işaretlenmeden App Store Connect'e gönderilmez)
- [ ] **OC-1 kapandı** (`docs/PRIVACY_INVENTORY.md` §2b): Google'dan 13.13.0 için yazılı yanıt; App Privacy formu bu yanıta göre dolduruldu. ATT varsayımla açılmadı.
- [ ] `npm run verify:skad` temiz (Google'ın güncel SKAdNetwork listesiyle birebir) — imzalı workflow da otomatik çalıştırır.
- [ ] `node scripts/verify-ios.mjs --release` temiz (gerçek AdMob uygulama kimliği enjekte edildi, eklentideki `setPublisherFirstPartyIDEnabled(false)` yaması (`patch-admob.mjs`) uygulanmış ve `npa=1` korunuyor).
- [ ] İlk imzasız CI geçti; `Package.resolved` pinleri CI çözümüyle aynı; `privacy-manifests/` artifact'i incelendi.
