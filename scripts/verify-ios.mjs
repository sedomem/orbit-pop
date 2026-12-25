#!/usr/bin/env node
// iOS proje yapılandırma denetimi. Linux'ta çalışır; Xcode gerektirmez.
// Kullanım: node scripts/verify-ios.mjs [--release]
//   --release : Google örnek AdMob uygulama kimliğini HATA sayar (CI'da gerçek kimlik enjekte edildikten sonra).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const release = process.argv.includes('--release');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const P = (...a) => path.join(root, ...a);
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);

// ---- Info.plist (basit anahtar okuma) ----
const plistPath = P('ios/App/App/Info.plist');
const plist = read(plistPath);
check('Info.plist mevcut', !!plist);
if (plist) {
  const hasKey = (k) => plist.includes(`<key>${k}</key>`);
  const strVal = (k) => plist.match(new RegExp(`<key>${k}</key>\\s*<string>([^<]*)</string>`))?.[1];
  const SAMPLE = 'ca-app-pub-3940256099942544~1458002511';
  const gad = strVal('GADApplicationIdentifier');
  check('GADApplicationIdentifier var', !!gad, gad ?? 'yok (SDK açılışta çöker)');
  check('GADApplicationIdentifier biçimi geçerli', /^ca-app-pub-\d{16}~\d{10}$/.test(gad ?? ''), gad ?? '');
  if (release) check('Release: Google ÖRNEK uygulama kimliği kalmamış', gad !== SAMPLE, gad === SAMPLE ? 'örnek kimlik duruyor' : 'gerçek kimlik');
  else check('Release dışı: örnek kimlik (bilgi)', true, gad === SAMPLE ? 'Google örnek kimliği (test)' : 'özel kimlik');

  const att = /IOS_ATT_ENABLED\s*=\s*(true|false)/.exec(read(P('src/config/privacy.ts')) ?? '')?.[1];
  check('IOS_ATT_ENABLED okundu', !!att, att);
  if (att === 'false') check('ATT kapalı: NSUserTrackingUsageDescription yok', !hasKey('NSUserTrackingUsageDescription'));
  else check('ATT açık: NSUserTrackingUsageDescription var', hasKey('NSUserTrackingUsageDescription'));

  const skad = [...plist.matchAll(/<key>SKAdNetworkIdentifier<\/key>\s*<string>([^<]+)<\/string>/g)].map((m) => m[1]);
  check('SKAdNetworkItems >= 40 kayıt', skad.length >= 40, `${skad.length} kayıt`);
  check('SKAdNetwork Google kimliği (cstr6suwn9) var', skad.includes('cstr6suwn9.skadnetwork'));
  check('SKAdNetwork kayıtları benzersiz', new Set(skad).size === skad.length);
  check('ITSAppUsesNonExemptEncryption=false', /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist));
  const orient = plist.match(/<key>UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/)?.[1] ?? '';
  check('Yalnız dikey yön', /Portrait/.test(orient) && !/Landscape/.test(orient) && !/PortraitUpsideDown/.test(orient));
  check('iPad yön anahtarı yok', !hasKey('UISupportedInterfaceOrientations~ipad'));
  check('UIRequiredDeviceCapabilities arm64', /<string>arm64<\/string>/.test(plist) && !/armv7/.test(plist));
  check('UILaunchStoryboardName=LaunchScreen', strVal('UILaunchStoryboardName') === 'LaunchScreen');
  check('Durum çubuğu LightContent', strVal('UIStatusBarStyle') === 'UIStatusBarStyleLightContent');
  const forbidden = ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSLocationWhenInUseUsageDescription',
    'NSLocationAlwaysUsageDescription', 'NSContactsUsageDescription', 'NSPhotoLibraryUsageDescription',
    'NSBluetoothAlwaysUsageDescription', 'NSUserTrackingUsageDescription'].filter((k) => hasKey(k) && !(k === 'NSUserTrackingUsageDescription' && att === 'true'));
  check('Gereksiz izin açıklaması yok', forbidden.length === 0, forbidden.join(', '));
}

// ---- Privacy Manifest ----
const pm = read(P('ios/App/App/PrivacyInfo.xcprivacy'));
check('PrivacyInfo.xcprivacy mevcut', !!pm);
if (pm) {
  const att = /IOS_ATT_ENABLED\s*=\s*(true|false)/.exec(read(P('src/config/privacy.ts')) ?? '')?.[1];
  check('NSPrivacyTracking = ATT kararı ile tutarlı', att === 'false' ? /<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(pm) : /<key>NSPrivacyTracking<\/key>\s*<true\/>/.test(pm));
  check('NSPrivacyTrackingDomains dizisi var', pm.includes('<key>NSPrivacyTrackingDomains</key>'));
  check('NSPrivacyAccessedAPITypes anahtarı var', pm.includes('<key>NSPrivacyAccessedAPITypes</key>'));
  check('NSPrivacyCollectedDataTypes anahtarı var', pm.includes('<key>NSPrivacyCollectedDataTypes</key>'));
  const dataTypes = [...pm.matchAll(/<string>(NSPrivacyCollectedDataType[A-Za-z]+)<\/string>/g)].map((m) => m[1]);
  check('Toplanan veri türleri bildirilmiş', dataTypes.length >= 4, `${dataTypes.length} satır`);
  check('XML iyi biçimli (etiket dengesi)', (pm.match(/<dict>/g) ?? []).length === (pm.match(/<\/dict>/g) ?? []).length && (pm.match(/<array\/?>/g) ?? []).length === (pm.match(/<\/array>|<array\/>/g) ?? []).length);
}

// ---- pbxproj ----
const pbx = read(P('ios/App/App.xcodeproj/project.pbxproj'));
check('project.pbxproj mevcut', !!pbx);
if (pbx) {
  check('PRODUCT_BUNDLE_IDENTIFIER = com.orbitpop.studio', /PRODUCT_BUNDLE_IDENTIFIER = com\.orbitpop\.studio;/.test(pbx));
  check('Yalnız iPhone (TARGETED_DEVICE_FAMILY = 1)', !/TARGETED_DEVICE_FAMILY = "?1,2"?;/.test(pbx) && /TARGETED_DEVICE_FAMILY = 1;/.test(pbx));
  check('IPHONEOS_DEPLOYMENT_TARGET >= 15', /IPHONEOS_DEPLOYMENT_TARGET = (1[5-9]|[2-9]\d)\./.test(pbx));
  check('PrivacyInfo.xcprivacy Resources aşamasında', /PrivacyInfo\.xcprivacy in Resources/.test(pbx) && /path = PrivacyInfo\.xcprivacy/.test(pbx));
}

// ---- Capacitor yapılandırması + eklenti kaydı ----
const capJson = read(P('ios/App/App/capacitor.config.json'));
check('ios capacitor.config.json mevcut (cap sync yapılmış)', !!capJson);
if (capJson) {
  const c = JSON.parse(capJson);
  check('appId = com.orbitpop.studio', c.appId === 'com.orbitpop.studio', c.appId);
  check('appName = ORBIT POP', c.appName === 'ORBIT POP', c.appName);
  check('webDir = dist', c.webDir === 'dist');
}
const pkgSwift = read(P('ios/App/CapApp-SPM/Package.swift')) ?? '';
for (const n of ['capacitor-community/admob', 'capacitor/app', 'capacitor/haptics', 'capacitor/splash-screen', 'capacitor/status-bar']) {
  check(`SPM eklenti kayıtlı: ${n}`, pkgSwift.includes(n.split('/')[1]) , '');
}
check('Cordova eklentisi yok (kullanılmıyor)', !/cordova-plugin/.test(pkgSwift));
check('Web varlıkları kopyalandı (ios/App/App/public/index.html)', fs.existsSync(P('ios/App/App/public/index.html')));
const pubIdx = read(P('ios/App/App/public/index.html')) ?? '';
check('public içinde service worker kaydı yok', !fs.existsSync(P('ios/App/App/public/sw.js')) && !fs.existsSync(P('ios/App/App/public/registerSW.js')));
void pubIdx;

// ---- App Icon ----
function pngInfo(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) return null;
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], colorType = b[25];
  // colorType: 2=RGB, 6=RGBA, 4=gray+alpha, 3=palette; tRNS parçası = saydamlık
  let hasTrns = false;
  for (let o = 8; o < b.length; ) { const len = b.readUInt32BE(o); const type = b.toString('ascii', o + 4, o + 8); if (type === 'tRNS') hasTrns = true; if (type === 'IEND') break; o += 12 + len; }
  return { w, h, depth, colorType, alpha: colorType === 6 || colorType === 4 || hasTrns };
}
const iconDir = P('ios/App/App/Assets.xcassets/AppIcon.appiconset');
const iconContents = read(path.join(iconDir, 'Contents.json'));
check('AppIcon Contents.json mevcut', !!iconContents);
if (iconContents) {
  const j = JSON.parse(iconContents);
  const files = j.images.map((i) => i.filename).filter(Boolean);
  check('AppIcon dosya adı tanımlı', files.length >= 1, files.join(','));
  for (const f of files) {
    const fp = path.join(iconDir, f);
    const info = fs.existsSync(fp) ? pngInfo(fp) : null;
    check(`AppIcon ${f} = 1024x1024`, !!info && info.w === 1024 && info.h === 1024, info ? `${info.w}x${info.h}` : 'yok');
    check(`AppIcon ${f} alfa kanalı YOK`, !!info && !info.alpha, info ? `colorType=${info.colorType}` : '');
  }
}

// ---- Launch Screen ----
const sb = read(P('ios/App/App/Base.lproj/LaunchScreen.storyboard'));
check('LaunchScreen.storyboard mevcut', !!sb);
if (sb) {
  check('LaunchScreen koyu #0B0630 arka plan', /red="0\.043" green="0\.024" blue="0\.188"/.test(sb));
  check('LaunchScreen Splash görseli kullanıyor', /image="Splash"/.test(sb) || /name="Splash"/.test(sb));
}
const splashDir = P('ios/App/App/Assets.xcassets/Splash.imageset');
const splashFiles = fs.existsSync(splashDir) ? fs.readdirSync(splashDir).filter((f) => f.endsWith('.png')) : [];
check('Splash görselleri mevcut', splashFiles.length >= 1, `${splashFiles.length} dosya`);
for (const f of splashFiles) { const i = pngInfo(path.join(splashDir, f)); check(`Splash ${f} kare ve alfasız`, !!i && i.w === i.h && !i.alpha, i ? `${i.w}x${i.h}` : ''); }

// ---- Workflow dosyaları ----
for (const f of ['ios-build-unsigned.yml', 'ios-testflight.yml']) check(`Workflow mevcut: ${f}`, fs.existsSync(P('.github/workflows', f)));

// ---- Sırların repoda olmaması ----
const bad = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist'].includes(e.name)) continue;
    const full = path.join(d, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(p12|p8|cer|mobileprovision|keystore|jks)$/i.test(e.name) || /GoogleService-Info\.plist$/.test(e.name)) bad.push(path.relative(root, full));
  }
})(P('ios'));
check('ios/ altında sertifika/anahtar/profil dosyası yok', bad.length === 0, bad.join(', '));


// ---- Bundle ID: tüm yapılandırmalarda aynı mı? ----
{
  const BID = 'com.orbitpop.studio';
  const src = [
    ['capacitor.config.ts', /appId:\s*'([^']+)'/],
    ['ios/App/App/capacitor.config.json', /"appId":\s*"([^"]+)"/],
    ['ios/App/App.xcodeproj/project.pbxproj', /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g],
  ];
  for (const [f, re] of src) {
    const t = read(P(f));
    if (t === null) { check(`Bundle ID kaynağı mevcut: ${f}`, f.includes('capacitor.config.json') ? true : false, 'yok'); continue; }
    const found = re.global ? [...t.matchAll(re)].map((m) => m[1]) : [t.match(re)?.[1]];
    check(`Bundle ID ${f}`, found.length > 0 && found.every((v) => v === BID), found.join(','));
  }
  const info = read(P('ios/App/App/Info.plist')) ?? '';
  check('Info.plist CFBundleIdentifier = $(PRODUCT_BUNDLE_IDENTIFIER)', /<key>CFBundleIdentifier<\/key>\s*<string>\$\(PRODUCT_BUNDLE_IDENTIFIER\)<\/string>/.test(info));
  const others = [];
  for (const f of ['capacitor.config.ts', 'README.md', 'ios/App/App.xcodeproj/project.pbxproj']) {
    for (const m of (read(P(f)) ?? '').matchAll(/\bcom\.(?!apple\.)[a-z0-9]+\.[a-z0-9.]+/gi)) if (m[0] !== BID && !/^com\.(google|getcapacitor)/.test(m[0])) others.push(`${f}:${m[0]}`);
  }
  check('Başka (farklı) bundle ID benzeri değer yok', others.length === 0, others.join(', '));
}

// ---- Package.resolved: bağımlılıklar sabitli mi? ----
{
  const rf = read(P('ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved'));
  check('Package.resolved mevcut', !!rf);
  if (rf) {
    const j = JSON.parse(rf);
    const pin = (id) => j.pins.find((x) => x.identity === id);
    const gma = pin('swift-package-manager-google-mobile-ads');
    const ump = pin('swift-package-manager-google-user-messaging-platform');
    const eng = pin('engine');
    check('Pin: Google Mobile Ads 13.13.0', gma?.state.version === '13.13.0' && /^[0-9a-f]{40}$/.test(gma?.state.revision ?? ''));
    check('Pin: UMP 3.1.x', /^3\.1\./.test(ump?.state.version ?? '') && /^[0-9a-f]{40}$/.test(ump?.state.revision ?? ''));
    check('Pin: webview-native-ui/engine 1.x', /^1\./.test(eng?.state.version ?? '') && /^[0-9a-f]{40}$/.test(eng?.state.revision ?? ''));
    const pk = read(P('node_modules/@capacitor-community/admob/Package.swift')) ?? '';
    if (pk) check('Pin, eklentinin tam sürüm şartıyla uyumlu (GMA exact 13.13.0)', /exact:\s*"13\.13\.0"/.test(pk));
  }
}

// ---- Publisher first-party ID kapalı ve SDK başlatılmadan hemen önce (eklentide) mi? ----
{
  const CALL = 'MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)';
  const strip = (t) => t.replace(/\/\/.*$/gm, '');
  const ad = strip(read(P('ios/App/App/AppDelegate.swift')) ?? '');
  check('AppDelegate: çağrı YOK (taşındı)', !/setPublisherFirstPartyIDEnabled/.test(ad));
  check('AppDelegate: SDK’yı başlatmıyor', !/MobileAds\.shared\.start|GADMobileAds/.test(ad));
  const swiftApp = ['App.swift', 'SceneDelegate.swift', 'CapacitorView.swift'].map((f) => read(P('ios/App/App', f)) ?? '').join('\n');
  check('Diğer uygulama dosyaları SDK’yı başlatmıyor', !/MobileAds\.shared\.start/.test(swiftApp));

  const plugRaw = read(P('node_modules/@capacitor-community/admob/ios/Sources/AdMobPlugin/AdMobPlugin.swift'));
  check('Eklenti kaynağı okunabilir (npm ci yapılmış)', !!plugRaw);
  if (plugRaw) {
    const plug = strip(plugRaw);
    check('Eklenti: GoogleMobileAds içe aktarıyor (doğrudan bağımlı)', /^import GoogleMobileAds$/m.test(plug));
    const nCall = plug.split(CALL).length - 1, nStart = (plug.match(/MobileAds\.shared\.start/g) ?? []).length;
    check('Eklenti: çağrı tam 1 kez', nCall === 1, `${nCall}`);
    check('Eklenti: MobileAds.start tam 1 kez', nStart === 1, `${nStart}`);
    check('Çağrı, MobileAds.shared.start satırının HEMEN öncesinde (arada kod yok)', new RegExp(CALL.replace(/[().]/g, '\\$&') + '\\s*\\n\\s*MobileAds\\.shared\\.start').test(plug));
    const initBlock = plug.match(/@objc func initialize[\s\S]*?\n    \}/)?.[0] ?? '';
    check('Çağrı ve start aynı fonksiyonda: initialize()', initBlock.includes(CALL) && /MobileAds\.shared\.start/.test(initBlock));
    check('Çağrı "true" ile etkinleştirilmiyor', !/setPublisherFirstPartyIDEnabled\(\s*true\s*\)/.test(plug));
    check('Eklenti: load()/otomatik başlatma yok', !/override public func load\(\)[\s\S]{0,400}MobileAds\.shared\.start/.test(plug));
  }
  // Yama kalıcı mı? (node_modules git'te yok; npm ci sonrası yeniden uygulanmalı)
  const pj = JSON.parse(read(P('package.json')) ?? '{}');
  check('package.json postinstall → scripts/patch-admob.mjs', /patch-admob\.mjs/.test(pj.scripts?.postinstall ?? ''));
  check('scripts/patch-admob.mjs mevcut', fs.existsSync(P('scripts/patch-admob.mjs')));
  // JS tarafında initialize en fazla bir kez (başlatma tek seferlik)
  const am0 = read(P('src/monetization/AdManager.ts')) ?? '';
  const inits = [];
  (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) w(f); else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) && /AdMob\.initialize\(/.test(fs.readFileSync(f, 'utf8'))) inits.push(path.relative(root, f)); } })(P('src'));
  check('JS: AdMob.initialize yalnız AdManager içinde', inits.length === 1 && inits[0].endsWith('AdManager.ts'), inits.join(','));
  check('JS: start() tek seferlik (starting önbelleği)', /if \(this\.starting\) return this\.starting;/.test(am0));

  // npa=1 korunuyor ve iOS'ta kişiselleştirme kapalı
  const priv = read(P('src/config/privacy.ts')) ?? '';
  check('IOS_ATT_ENABLED = false', /IOS_ATT_ENABLED\s*=\s*false/.test(priv));
  check('personalizedAdsSupported: iOS\'ta ATT\'ye bağlı', /platform\s*!==\s*'ios'\s*\|\|\s*IOS_ATT_ENABLED/.test(priv));
  const am = read(P('src/monetization/AdManager.ts')) ?? '';
  check('AdManager npa hesabı personalizedAdsSupported kullanıyor', /npa\s*=\s*!\(\s*personalized\s*&&\s*personalizedAdsSupported\(/.test(am));
  check('AdManager: her reklam isteğinde npa geçiriliyor', (() => { const m = fs.readFileSync('src/monetization/AdManager.ts','utf8'); const n = (m.match(/AdMob\.prepare\w+\(/g) ?? []).length; return n >= 2 && (m.match(/npa: this\.npa/g) ?? []).length === n; })());
  check('App: geçiş reklamı Sonraki, Tekrar ve harita geçişlerine bağlı', (fs.readFileSync('src/App.tsx','utf8').match(/void showInterstitialThen\(/g) ?? []).length === 3);
  const app = read(P('src/App.tsx')) ?? '';
  check('App: kişiselleştirme desteklenmeyen platformda otomatik "hayır"', /personalizedAdsSupported/.test(app) && /personalizedAdsConsent:\s*false/.test(app));
}

// ---- Rapor ----
let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  — ' + r.detail : ''}`); }
console.log(`\n${results.length - fail}/${results.length} kontrol geçti${release ? ' (release modu)' : ''}.`);
process.exit(fail ? 1 : 0);
