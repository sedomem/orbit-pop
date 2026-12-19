#!/usr/bin/env node
// Android proje yapılandırma denetimi. Linux'ta çalışır; Android SDK/Gradle GEREKTİRMEZ.
// Kullanım:
//   node scripts/verify-android.mjs [--release] [--root <dizin>]
//   node scripts/verify-android.mjs --self-test      (negatif testler: bozuk yapılandırmaların yakalandığını kanıtlar)
//   --release : gerçek AdMob uygulama kimliği (ORBIT_ADMOB_APP_ID) zorunlu; Google TEST kimliği HATA sayılır;
//               senkronlanmış web varlıklarında (assets/public) test reklam kimliği kalıntısı HATA sayılır.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname);
const argv = process.argv.slice(2);

// Google Play hedef API gereksinimi (https://developer.android.com/google/play/requirements/target-sdk):
// 31 Ağustos 2026'dan itibaren yeni uygulama ve güncellemeler API 36 (Android 16) veya üstünü hedeflemeli.
const MIN_TARGET_SDK = 36;
const MIN_SDK_FLOOR = 23;
const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const APP_ID_RE = /^ca-app-pub-\d{16}~\d{10}$/;
// Bu uygulamanın (AdMob + haptics + ağ) ihtiyaç duyduğu izinlerin TAMAMI. Başka izin eklenirse hata verir.
const ALLOWED_PERMISSIONS = new Set([
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.VIBRATE',
  'com.google.android.gms.permission.AD_ID',
]);

export function runChecks(root, { release = false, env = process.env } = {}) {
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  const P = (...a) => path.join(root, ...a);
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
  const walk = (dir, skip = () => false) =>
    !fs.existsSync(dir)
      ? []
      : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
          const p = path.join(dir, e.name);
          if (skip(p, e)) return [];
          return e.isDirectory() ? walk(p, skip) : [p];
        });

  // ---- Capacitor config ↔ Gradle tutarlılığı ----
  const cap = read(P('capacitor.config.ts')) ?? '';
  const capAppId = /appId:\s*['"]([^'"]+)['"]/.exec(cap)?.[1];
  const gradle = read(P('android/app/build.gradle'));
  const vars = read(P('android/variables.gradle'));
  const manifest = read(P('android/app/src/main/AndroidManifest.xml'));
  check('capacitor.config.ts appId okundu', !!capAppId, capAppId);
  check('android/app/build.gradle mevcut', !!gradle);
  check('AndroidManifest.xml mevcut', !!manifest);
  check('variables.gradle mevcut', !!vars);
  if (!gradle || !manifest || !vars) return results;

  // ---- Gizlilik: Publisher first-party ID kapalı (eklenti yaması, scripts/patch-admob.mjs) ----
  const adMobJava = read(P('node_modules/@capacitor-community/admob/android/src/main/java/com/getcapacitor/community/admob/AdMob.java')) ?? '';
  const fpCalls = adMobJava.match(/MobileAds\.putPublisherFirstPartyIdEnabled\(([^)]*)\)/g) ?? [];
  check('AdMob.java: first-party ID çağrısı tam 1 kez var', fpCalls.length === 1, `${fpCalls.length} çağrı`);
  check('AdMob.java: first-party ID yalnızca false ile çağrılıyor', fpCalls.length === 1 && /\(\s*false\s*\)/.test(fpCalls[0]));
  const initIdx = adMobJava.indexOf('MobileAds.initialize(');
  const fpIdx = adMobJava.indexOf('putPublisherFirstPartyIdEnabled');
  const resolveIdx = adMobJava.indexOf('call.resolve();', initIdx);
  check('AdMob.java: çağrı initialize geri çağrısında, JS çözümlemesinden (call.resolve) önce', initIdx > 0 && fpIdx > initIdx && resolveIdx > fpIdx);

  const appId = /applicationId\s+["']([^"']+)["']/.exec(gradle)?.[1];
  const ns = /namespace\s*=\s*["']([^"']+)["']/.exec(gradle)?.[1];
  check('applicationId = com.orbitpop.studio', appId === 'com.orbitpop.studio', appId);
  check('applicationId = capacitor.config.ts appId', !!appId && appId === capAppId, `${appId} / ${capAppId}`);
  check('namespace = applicationId', ns === appId, ns);
  check('MainActivity paket dizini applicationId ile uyumlu', fs.existsSync(P('android/app/src/main/java', ...(appId ?? 'x').split('.'), 'MainActivity.java')));
  const syncedCfg = read(P('android/app/src/main/assets/capacitor.config.json'));
  if (syncedCfg) check('Senkronlanmış capacitor.config.json appId tutarlı', JSON.parse(syncedCfg).appId === capAppId);
  check('allowMixedContent=false', /allowMixedContent:\s*false/.test(cap));

  // ---- SDK sürümleri ----
  const num = (k) => Number(new RegExp(`${k}\\s*=\\s*(\\d+)`).exec(vars)?.[1]);
  const minSdk = num('minSdkVersion');
  const targetSdk = num('targetSdkVersion');
  const compileSdk = num('compileSdkVersion');
  check(`targetSdk >= ${MIN_TARGET_SDK} (Google Play gereksinimi)`, targetSdk >= MIN_TARGET_SDK, String(targetSdk));
  check('compileSdk >= targetSdk', compileSdk >= targetSdk, `${compileSdk} / ${targetSdk}`);
  check(`minSdk makul (>= ${MIN_SDK_FLOOR} ve <= targetSdk)`, minSdk >= MIN_SDK_FLOOR && minSdk <= targetSdk, String(minSdk));
  check('app/build.gradle targetSdkVersion değişkenini kullanıyor', /targetSdkVersion\s+rootProject\.ext\.targetSdkVersion/.test(gradle));
  check('app/build.gradle minSdkVersion değişkenini kullanıyor', /minSdkVersion\s+rootProject\.ext\.minSdkVersion/.test(gradle));

  // ---- Sürüm yönetimi ----
  check('versionCode CI/gradle özelliğinden geliyor (sabit sayı değil)', /versionCode\s+orbitVersionCode/.test(gradle) && /ORBIT_VERSION_CODE/.test(gradle));
  check('versionName CI/gradle özelliğinden geliyor', /versionName\s+orbitVersionName/.test(gradle) && /ORBIT_VERSION_NAME/.test(gradle));

  // ---- İmzalama: sır yok, env'den okunuyor ----
  const sigBlock = /signingConfigs\s*\{[\s\S]*?\n    \}/.exec(gradle)?.[0] ?? '';
  const literalSecret = /(storePassword|keyPassword|keyAlias|storeFile)\s*(=\s*)?["'][^"']+["']/.test(sigBlock);
  check('signingConfigs blokunda sabit (literal) sır/yol yok', !!sigBlock && !literalSecret);
  check('İmzalama bilgisi ORBIT_KEYSTORE_* / ORBIT_KEY_* özelliklerinden okunuyor',
    ['ORBIT_KEYSTORE_FILE', 'ORBIT_KEYSTORE_PASSWORD', 'ORBIT_KEY_ALIAS', 'ORBIT_KEY_PASSWORD'].every((k) => gradle.includes(k)));
  check('İmza bilgisi yoksa release imzasız derlenebilir (koşullu signingConfig)', /if\s*\(orbitCanSign\)/.test(gradle));
  check('release debuggable=true değil', !/debuggable\s*(=\s*)?true/.test(gradle));

  // ---- Keystore/sır repoda yok ----
  const bad = walk(root, (p, e) => e.isDirectory() && ['node_modules', '.git', 'build', '.gradle', 'dist', '.cxx'].includes(e.name))
    .filter((p) => /\.(jks|keystore|p12|pepk)$/i.test(p) || /(^|\/)keystore\.properties$/.test(p) || /(^|\/)google-play.*\.json$/i.test(p) || /service-account.*\.json$/i.test(p))
    .map((p) => path.relative(root, p));
  check('Repoda keystore/.jks/keystore.properties/servis hesabı JSON dosyası yok', bad.length === 0, bad.join(', '));
  const gi = read(P('.gitignore')) ?? '';
  check('.gitignore: *.jks, *.keystore, keystore.properties, local.properties', ['*.jks', '*.keystore', 'keystore.properties', 'local.properties'].every((k) => gi.includes(k) || (read(P('android/.gitignore')) ?? '').includes(k)));
  const lp = path.join(root, 'android/local.properties');
  if (fs.existsSync(lp)) {
    try {
      const tracked = execFileSync('git', ['-C', root, 'ls-files', '--', 'android/local.properties'], { encoding: 'utf8' }).trim();
      check('local.properties git takibinde değil', tracked === '');
    } catch { /* git yok: atla */ }
  }

  // ---- Manifest: AdMob uygulama kimliği ----
  const meta = /<meta-data\s+[^>]*android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"[^>]*>/s.exec(manifest)?.[0] ?? '';
  const metaVal = /android:value="([^"]*)"/.exec(meta)?.[1];
  check('Manifest: com.google.android.gms.ads.APPLICATION_ID meta-data var', !!meta);
  check('Manifest: değer manifestPlaceholders (${admobAppId}) üzerinden geliyor (sabit kimlik gömülü değil)', metaVal === '${admobAppId}', metaVal ?? '');
  check('build.gradle: manifestPlaceholders admobAppId tanımlı', /manifestPlaceholders\s*=\s*\[\s*admobAppId:\s*orbitAdmobAppId\s*\]/.test(gradle));
  const defaultId = /orbitProp\('ORBIT_ADMOB_APP_ID',\s*'([^']*)'\)/.exec(gradle)?.[1];
  check('Varsayılan AdMob uygulama kimliği = Google TEST kimliği', defaultId === TEST_APP_ID, defaultId ?? '');
  // Test kimliği yalnızca build.gradle varsayılanında olabilir; başka kaynak dosyada sabitlenmişse sızıntı riski.
  const srcLeaks = walk(P('android/app/src/main'), (p, e) => e.isDirectory() && e.name === 'public')
    .filter((p) => /\.(xml|java|kt|json|gradle|properties)$/.test(p) && (read(p) ?? '').includes(TEST_PUBLISHER))
    .map((p) => path.relative(root, p));
  check('Test yayıncı kimliği android/app/src/main kaynaklarında sabitlenmemiş', srcLeaks.length === 0, srcLeaks.join(', '));

  const resolved = (env.ORBIT_ADMOB_APP_ID ?? '').trim() || defaultId;
  if (release) {
    check('Release: ORBIT_ADMOB_APP_ID tanımlı ve biçimi geçerli', APP_ID_RE.test(resolved ?? ''), (env.ORBIT_ADMOB_APP_ID ?? '').trim() ? 'tanımlı' : 'tanımlı değil');
    check('Release: AdMob uygulama kimliği Google TEST kimliği DEĞİL', !(resolved ?? '').startsWith(TEST_PUBLISHER), (resolved ?? '').startsWith(TEST_PUBLISHER) ? 'test kimliği duruyor' : 'gerçek kimlik');
    const pub = walk(P('android/app/src/main/assets/public')).filter((p) => /\.(js|html|css|json|webmanifest)$/.test(p) && (read(p) ?? '').includes(TEST_PUBLISHER));
    check('Release: senkronlanmış web varlıklarında Google test reklam kimliği yok', pub.length === 0, pub.map((p) => path.relative(root, p)).join(', '));
    check('Release: senkronlanmış web varlığı mevcut (cap sync çalıştı)', fs.existsSync(P('android/app/src/main/assets/public/index.html')));
  } else {
    check('Release dışı: AdMob kimliği (bilgi)', APP_ID_RE.test(resolved ?? ''), resolved === TEST_APP_ID ? 'Google TEST kimliği' : 'özel kimlik');
  }

  // ---- Manifest: izinler ve bayraklar ----
  const perms = [...manifest.matchAll(/<uses-permission\s+[^>]*android:name="([^"]+)"/g)].map((m) => m[1]);
  const extra = perms.filter((p) => !ALLOWED_PERMISSIONS.has(p));
  check('INTERNET izni var', perms.includes('android.permission.INTERNET'));
  check('İzin listesi beklenen kümenin içinde (fazladan izin yok)', extra.length === 0, extra.join(', '));
  check('Manifest: debuggable=true yok', !/android:debuggable\s*=\s*"true"/.test(manifest));
  check('Manifest: usesCleartextTraffic=true yok', !/usesCleartextTraffic\s*=\s*"true"/.test(manifest));
  check('Manifest: ana Activity android:exported="true" (launcher)', /<activity[^>]*android:exported="true"/s.test(manifest));
  check('Manifest: yalnız tek launcher Activity', (manifest.match(/android\.intent\.category\.LAUNCHER/g) ?? []).length === 1);

  // ---- Eklentiler (cap sync sonucu) ----
  const settings = read(P('android/capacitor.settings.gradle')) ?? '';
  for (const pl of ['capacitor-community-admob', 'capacitor-app', 'capacitor-haptics', 'capacitor-status-bar', 'capacitor-splash-screen']) {
    check(`capacitor.settings.gradle: ${pl} dahil`, settings.includes(`':${pl}'`));
  }

  // ---- Geri tuşu / yaşam döngüsü (src/ okunur, değiştirilmez) ----
  const bridge = read(P('src/platform/nativeBridge.ts')) ?? '';
  const app = read(P('src/App.tsx')) ?? '';
  check("nativeBridge: App.addListener('backButton') kayıtlı", /addListener\(\s*['"]backButton['"]/.test(bridge));
  check("nativeBridge: Android'de ele alınmayan geri tuşunda App.exitApp()", /exitApp\(\)/.test(bridge));
  check("nativeBridge: App.addListener('appStateChange') kayıtlı", /addListener\(\s*['"]appStateChange['"]/.test(bridge));
  check('App.tsx: onBackButton ve onBackground/onForeground işleyicileri tanımlı', /onBackButton\s*:/.test(app) && /onBackground\s*:/.test(app) && /onForeground\s*:/.test(app));
  check('App.tsx: arka plana giderken oyun duraklatılıyor + ses askıya alınıyor', /suspendForBackground\(\)/.test(app) && /'paused'/.test(app));

  return results;
}

function report(results, title) {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${title}`);
  for (const r of results) console.log(`${r.ok ? '  OK  ' : ' HATA '} ${r.name}${r.detail ? `  [${r.detail}]` : ''}`);
  console.log(`\n${results.length - failed.length}/${results.length} kontrol geçti.`);
  return failed.length;
}

// ---- Negatif testler: her mutasyon EN AZ bir kontrolü başarısız ettirmeli ----
function selfTest() {
  const rootDir = path.resolve(SCRIPT_DIR, '..');
  const files = [
    'capacitor.config.ts', '.gitignore', 'src/platform/nativeBridge.ts', 'src/App.tsx',
    'android/.gitignore', 'android/variables.gradle', 'android/capacitor.settings.gradle',
    'android/app/build.gradle', 'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/orbitpop/studio/MainActivity.java',
    'node_modules/@capacitor-community/admob/android/src/main/java/com/getcapacitor/community/admob/AdMob.java',
  ];
  const mk = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-android-'));
    for (const f of files) {
      fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
      fs.copyFileSync(path.join(rootDir, f), path.join(d, f));
    }
    return d;
  };
  const edit = (d, f, fn) => { const p = path.join(d, f); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  const M = 'android/app/src/main/AndroidManifest.xml';
  const G = 'android/app/build.gradle';
  const cases = [
    ['applicationId yanlış', (d) => edit(d, G, (s) => s.replace('applicationId "com.orbitpop.studio"', 'applicationId "com.example.bad"'))],
    ['capacitor appId farklı', (d) => edit(d, 'capacitor.config.ts', (s) => s.replace("appId: 'com.orbitpop.studio'", "appId: 'com.other.app'"))],
    ['AdMob meta-data silindi', (d) => edit(d, M, (s) => s.replace(/<meta-data\s[^>]*APPLICATION_ID[^>]*\/>/s, ''))],
    ['AdMob kimliği manifeste sabitlendi', (d) => edit(d, M, (s) => s.replace('${admobAppId}', 'ca-app-pub-1234567890123456~1234567890'))],
    ['Test kimliği kaynağa sızdı', (d) => edit(d, M, (s) => s.replace('</manifest>', '<!-- ca-app-pub-3940256099942544~3347511713 --></manifest>'))],
    ['Fazladan izin (kamera)', (d) => edit(d, M, (s) => s.replace('</manifest>', '<uses-permission android:name="android.permission.CAMERA" /></manifest>'))],
    ['targetSdk 35\'e düşürüldü', (d) => edit(d, 'android/variables.gradle', (s) => s.replace(/targetSdkVersion = \d+/, 'targetSdkVersion = 35'))],
    ['minSdk > targetSdk', (d) => edit(d, 'android/variables.gradle', (s) => s.replace(/minSdkVersion = \d+/, 'minSdkVersion = 40'))],
    ['İmza parolası koda gömüldü', (d) => edit(d, G, (s) => s.replace('storePassword orbitKeystorePassword', "storePassword 'hunter2'"))],
    ['versionCode sabit', (d) => edit(d, G, (s) => s.replace('versionCode orbitVersionCode', 'versionCode 7'))],
    ['first-party ID çağrısı silindi', (d) => edit(d, 'node_modules/@capacitor-community/admob/android/src/main/java/com/getcapacitor/community/admob/AdMob.java', (s) => s.replace('MobileAds.putPublisherFirstPartyIdEnabled(false)', 'true'))],
    ['first-party ID true yapıldı', (d) => edit(d, 'node_modules/@capacitor-community/admob/android/src/main/java/com/getcapacitor/community/admob/AdMob.java', (s) => s.replace('putPublisherFirstPartyIdEnabled(false)', 'putPublisherFirstPartyIdEnabled(true)'))],
    ['keystore repoda', (d) => fs.writeFileSync(path.join(d, 'android/app/upload.jks'), 'x')],
    ['debuggable=true', (d) => edit(d, M, (s) => s.replace('<application', '<application android:debuggable="true"'))],
    ['backButton dinleyicisi yok', (d) => edit(d, 'src/platform/nativeBridge.ts', (s) => s.replace(/addListener\(\s*'backButton'/, "addListener('somethingElse'"))],
    ['Cleartext trafik açık', (d) => edit(d, M, (s) => s.replace('<application', '<application android:usesCleartextTraffic="true"'))],
  ];
  let bad = 0;
  const base = mk();
  const baseFails = runChecks(base).filter((r) => !r.ok);
  console.log(`Temel (bozulmamış) kopya: ${baseFails.length === 0 ? 'OK' : 'HATA ' + baseFails.map((f) => f.name).join('; ')}`);
  if (baseFails.length) bad++;
  for (const [name, mutate] of cases) {
    const d = mk();
    mutate(d);
    const fails = runChecks(d).filter((r) => !r.ok);
    const caught = fails.length > 0;
    console.log(`${caught ? '  YAKALANDI ' : '  KAÇTI(!!) '} ${name}${caught ? `  -> ${fails[0].name}` : ''}`);
    if (!caught) bad++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  // --release modu: test kimliği varsayılan iken başarısız olmalı; geçerli sahte gerçek kimlikle geçmeli
  const rel1 = runChecks(base, { release: true, env: {} }).filter((r) => !r.ok);
  console.log(`${rel1.length ? '  YAKALANDI ' : '  KAÇTI(!!) '} --release, ORBIT_ADMOB_APP_ID yok/test kimliği`);
  if (!rel1.length) bad++;
  const rel2 = runChecks(base, { release: true, env: { ORBIT_ADMOB_APP_ID: 'ca-app-pub-3940256099942544~3347511713' } }).filter((r) => !r.ok);
  console.log(`${rel2.length ? '  YAKALANDI ' : '  KAÇTI(!!) '} --release, açıkça test kimliği verildi`);
  if (!rel2.length) bad++;
  const rel3 = runChecks(base, { release: true, env: { ORBIT_ADMOB_APP_ID: 'ca-app-pub-1111111111111111~2222222222' } }).filter((r) => !r.ok && !/senkronlanmış web varlığı mevcut/.test(r.name));
  console.log(`${rel3.length === 0 ? '  OK        ' : '  HATA(!!)  '} --release, biçimce geçerli (örnek) gerçek kimlik kabul edilir${rel3.length ? ' -> ' + rel3[0].name : ''}`);
  if (rel3.length) bad++;
  fs.rmSync(base, { recursive: true, force: true });
  console.log(bad ? `\n${bad} negatif test BAŞARISIZ.` : '\nTüm negatif testler beklendiği gibi.');
  process.exit(bad ? 1 : 0);
}

if (argv.includes('--self-test')) selfTest();
else if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const ri = argv.indexOf('--root');
  const root = ri >= 0 ? path.resolve(argv[ri + 1]) : path.resolve(SCRIPT_DIR, '..');
  const release = argv.includes('--release');
  const failed = report(runChecks(root, { release }), `ORBIT POP Android denetimi${release ? ' (--release)' : ''}`);
  process.exit(failed ? 1 : 0);
}
