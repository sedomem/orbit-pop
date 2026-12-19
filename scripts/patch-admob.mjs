#!/usr/bin/env node
// GİZLİLİK YAMASI: @capacitor-community/admob 9.1.0 Publisher first-party ID'yi kapatmıyor (Google'da varsayılan AÇIK).
//  - iOS:     MobileAds.shared.start çağrısından hemen ÖNCE setPublisherFirstPartyIDEnabled(false)
//  - Android: MobileAds.initialize tamamlanınca, JS'e dönmeden (yani ilk reklam isteğinden) ÖNCE
//             MobileAds.putPublisherFirstPartyIdEnabled(false). Google çağrının initialize'a göre sırasını yazmıyor;
//             genel kural "initialize sonrası" olduğundan çağrı tamamlanma geri çağrısındadır.
// node_modules git'te olmadığı için `npm ci` her seferinde bu betiği (postinstall) yeniden uygular. Idempotenttir;
// bağlam bulunamazsa veya eklenti sürümü değişmişse HATA verir (sessizce atlamaz).
// Kaldırmak için: package.json postinstall'ı ve bu dosyayı silin.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pkgDir = path.join(root, 'node_modules/@capacitor-community/admob');
const swift = path.join(pkgDir, 'ios/Sources/AdMobPlugin/AdMobPlugin.swift');
const java = path.join(pkgDir, 'android/src/main/java/com/getcapacitor/community/admob/AdMob.java');

if (!fs.existsSync(swift) || !fs.existsSync(java)) { console.log('[patch-admob] eklenti yok, atlandı'); process.exit(0); }
const ver = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;
if (ver !== '9.1.0') { console.error(`[patch-admob] eklenti sürümü ${ver}; yama yalnızca 9.1.0 için doğrulandı. Yamayı gözden geçirin.`); process.exit(1); }

function patch(file, label, call, anchor, replacement) {
  let src = fs.readFileSync(file, 'utf8');
  if (src.includes(call)) { console.log(`[patch-admob] ${label}: zaten uygulanmış`); return; }
  if (src.split(anchor).length !== 2) { console.error(`[patch-admob] ${label}: bağlam bulunamadı veya birden fazla; yama uygulanamadı`); process.exit(1); }
  fs.writeFileSync(file, src.replace(anchor, () => replacement));
  console.log(`[patch-admob] ${label}: uygulandı`);
}

// ---- iOS ----
const SWIFT_CALL = 'MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)';
patch(
  swift, 'iOS', SWIFT_CALL,
  '        setRequestConfiguration(call)\n\n        MobileAds.shared.start { _ in',
  `        setRequestConfiguration(call)

        // ORBIT POP gizlilik yaması: SDK başlatılmadan hemen önce Publisher first-party ID kapatılır.
        ${SWIFT_CALL}
        MobileAds.shared.start { _ in`,
);

// ---- Android ----
const JAVA_CALL = 'MobileAds.putPublisherFirstPartyIdEnabled(false)';
const JAVA_ANCHOR = '                    (initializationStatus) -> {\n                        // SDK initialization and the banner parent must both be ready.';
patch(
  java, 'Android', JAVA_CALL, JAVA_ANCHOR,
  `                    (initializationStatus) -> {
                        // ORBIT POP gizlilik yaması: ilk reklam isteğinden (JS'e dönüşten) önce Publisher first-party ID kapatılır.
                        try {
                            if (!${JAVA_CALL}) {
                                android.util.Log.w("OrbitPop", "Publisher first-party ID kapatma kararı kaydedilemedi");
                            }
                        } catch (Exception e) {
                            android.util.Log.w("OrbitPop", "Publisher first-party ID kapatılamadı: " + e.getMessage());
                        }
                        // SDK initialization and the banner parent must both be ready.`,
);
