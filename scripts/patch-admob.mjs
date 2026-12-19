#!/usr/bin/env node
// GİZLİLİK YAMASI (iOS): @capacitor-community/admob 9.1.0 → MobileAds.shared.start çağrısından hemen önce
// Publisher first-party ID'yi kapatır. node_modules git'te olmadığı için, `npm ci` her seferinde bu betiği
// (postinstall) yeniden uygular. Idempotenttir; bağlam bulunamazsa veya eklenti sürümü değişmişse HATA verir
// (sessizce atlamaz). Kaldırmak için: package.json postinstall'ı ve bu dosyayı silin.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pkgDir = path.join(root, 'node_modules/@capacitor-community/admob');
const swift = path.join(pkgDir, 'ios/Sources/AdMobPlugin/AdMobPlugin.swift');
if (!fs.existsSync(swift)) { console.log('[patch-admob] eklenti yok, atlandı'); process.exit(0); }
const ver = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;
if (ver !== '9.1.0') { console.error(`[patch-admob] eklenti sürümü ${ver}; yama yalnızca 9.1.0 için doğrulandı. Yamayı gözden geçirin.`); process.exit(1); }
const CALL = 'MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)';
let src = fs.readFileSync(swift, 'utf8');
if (src.includes(CALL)) { console.log('[patch-admob] zaten uygulanmış'); process.exit(0); }
const anchor = '        setRequestConfiguration(call)\n\n        MobileAds.shared.start { _ in';
if (src.split(anchor).length !== 2) { console.error('[patch-admob] bağlam bulunamadı veya birden fazla; yama uygulanamadı'); process.exit(1); }
const patched = `        setRequestConfiguration(call)

        // ORBIT POP gizlilik yaması: SDK başlatılmadan hemen önce Publisher first-party ID kapatılır.
        ${CALL}
        MobileAds.shared.start { _ in`;
src = src.replace(anchor, patched);
fs.writeFileSync(swift, src);
console.log('[patch-admob] uygulandı');
