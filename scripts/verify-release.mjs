#!/usr/bin/env node
// Release (mağaza) build'inin güvenli olduğunu doğrular.
//   node scripts/verify-release.mjs env    -> build ÖNCESİ: gerçek AdMob kimlikleri tanımlı mı?
//   node scripts/verify-release.mjs dist   -> build SONRASI: dist içinde test/debug kalıntısı var mı?
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv } from 'vite';

const GOOGLE_TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const UNIT = /^ca-app-pub-\d{16}\/\d{10}$/;
const errors = [];
const step = process.argv[2];

if (step === 'env') {
  const env = { ...loadEnv('release', process.cwd(), 'VITE_'), ...process.env };
  const need = [
    'VITE_ADMOB_ANDROID_INTERSTITIAL',
    'VITE_ADMOB_ANDROID_REWARDED',
    'VITE_ADMOB_IOS_INTERSTITIAL',
    'VITE_ADMOB_IOS_REWARDED',
  ];
  for (const key of need) {
    const v = (env[key] ?? '').trim();
    if (!UNIT.test(v)) errors.push(`${key} tanımlı değil veya biçimi geçersiz (ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX).`);
    else if (v.startsWith(GOOGLE_TEST_PUBLISHER)) errors.push(`${key} Google TEST kimliği; release için gerçek kimlik gerekir.`);
  }
} else if (step === 'dist') {
  const walk = (dir) =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  if (!existsSync('dist')) errors.push('dist/ bulunamadı.');
  else {
    for (const f of walk('dist').filter((p) => /\.(js|html|css|json|webmanifest)$/.test(p))) {
      const txt = readFileSync(f, 'utf8');
      if (txt.includes(GOOGLE_TEST_PUBLISHER)) errors.push(`${f}: Google test reklam kimliği içeriyor.`);
      if (/web-preview/.test(txt)) errors.push(`${f}: web önizleme reklam kalıntısı içeriyor.`);
      if (/Uncaught Orbit Pop UI Error/.test(txt)) errors.push(`${f}: debug log metni içeriyor.`);
    }
    if (existsSync('dist/sw.js') || existsSync('dist/registerSW.js')) errors.push('dist içinde PWA service worker var (native build\'de olmamalı).');
  }
} else {
  errors.push('Kullanım: verify-release.mjs env|dist');
}

if (errors.length) {
  console.error('\n❌ RELEASE DOĞRULAMASI BAŞARISIZ:\n - ' + errors.join('\n - ') + '\n');
  process.exit(1);
}
console.log(`✅ release doğrulaması (${step}) geçti.`);
