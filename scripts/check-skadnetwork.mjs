#!/usr/bin/env node
// SKAdNetworkItems listesini Google'ın GÜNCEL resmi listesiyle karşılaştırır (gönderim öncesi kapı).
// Kullanım: node scripts/check-skadnetwork.mjs            (ağdan çeker)
//           node scripts/check-skadnetwork.mjs --file x.html   (yerel kopya / test)
// Çıkış 0: birebir aynı. 1: eksik/fazla var. 2: Google sayfası alınamadı veya liste çıkarılamadı (kapı GEÇİLMEZ).
import fs from 'node:fs';
const URL_ = 'https://developers.google.com/admob/ios/3p-skadnetworks';
const fileArg = process.argv.indexOf('--file');
let html;
try {
  html = fileArg > -1 ? fs.readFileSync(process.argv[fileArg + 1], 'utf8') : await (await fetch(URL_, { signal: AbortSignal.timeout(30000) })).text();
} catch (e) { console.error('Google listesi alınamadı:', e.message); process.exit(2); }
const re = /\b([a-z0-9]{10})\.skadnetwork\b/g;
const google = [...new Set([...html.matchAll(re)].map((m) => m[1]))];
if (google.length < 30) { console.error(`Google sayfasından yalnızca ${google.length} kimlik çıkarıldı; sayfa biçimi değişmiş olabilir. Elle karşılaştırın.`); process.exit(2); }
const plist = fs.readFileSync(new URL('../ios/App/App/Info.plist', import.meta.url), 'utf8');
const ours = [...new Set([...plist.matchAll(/<string>([a-z0-9]{10})\.skadnetwork<\/string>/g)].map((m) => m[1]))];
const missing = google.filter((x) => !ours.includes(x)), extra = ours.filter((x) => !google.includes(x));
console.log(`Google: ${google.length} · Info.plist: ${ours.length}`);
if (missing.length) console.log('EKSİK (Google listesinde var, bizde yok):', missing.join(' '));
if (extra.length) console.log('FAZLA (bizde var, Google listesinde yok):', extra.join(' '));
if (missing.length || extra.length) process.exit(1);
console.log('SKAdNetwork listesi Google’ın güncel listesiyle birebir aynı.');
