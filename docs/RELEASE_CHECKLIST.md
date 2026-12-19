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
