# ORBIT POP

Aim. Match. Explode. Repeat. — React + TypeScript + Vite, özel Canvas2D oyun motoru, Three.js arka plan, Capacitor ile iOS/Android.
Tamamen yerel kayıt; hesap, sunucu ve çevrimiçi sıralama yok. Gelir: AdMob (rewarded + kontrollü interstitial).

## Komutlar
| Komut | Ne yapar |
|---|---|
| `npm ci` | Temiz kurulum |
| `npm run dev` | Web geliştirme (reklam yok, sahte ödül yalnızca burada) |
| `npm run lint` | TypeScript denetimi |
| `npm test` | Birim testleri |
| `npm run build` | Web/PWA build |
| `npm run cap:sync:test` | Native cihaz testi build'i (Google TEST reklamları — mağazaya yüklenmez) |
| `npm run cap:sync:release` | Mağaza build'i. `.env.release` içinde 4 gerçek AdMob birimi zorunlu; yoksa/test kimliğiyse durur |

## Reklam kimlikleri
`.env.example` dosyasını `.env.release` olarak kopyalayıp doldurun (git'e girmez). AdMob **uygulama** kimlikleri native projelere yazılır (AndroidManifest.xml / Info.plist).

## Bundle ID
`com.orbitpop.studio` (Capacitor `appId`).
