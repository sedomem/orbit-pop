#!/usr/bin/env node
// İki Package.resolved dosyasının PİN içeriğini (kimlik, sürüm, revizyon) karşılaştırır; biçim (v2/v3) farkını yok sayar.
// Kullanım: node scripts/compare-package-resolved.mjs <repoda-kayıtlı.resolved> <CI-çözümlenen.resolved>
import fs from 'node:fs';
const [a, b] = process.argv.slice(2);
if (!a || !b) { console.error('Kullanım: compare-package-resolved.mjs <committed> <resolved>'); process.exit(2); }
const pins = (f) => {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const list = j.pins ?? j.object?.pins ?? [];
  return new Map(list.map((p) => [String(p.identity ?? p.package).toLowerCase(), `${p.state?.version ?? p.state?.branch ?? '?'}@${p.state?.revision}`]));
};
const A = pins(a), B = pins(b);
let bad = 0;
for (const k of new Set([...A.keys(), ...B.keys()])) {
  const x = A.get(k), y = B.get(k);
  if (x !== y) { bad++; console.log(`FARK  ${k}\n  repoda : ${x ?? '(yok)'}\n  çözüm  : ${y ?? '(yok)'}`); }
  else console.log(`AYNI  ${k}  ${x}`);
}
if (bad) { console.error(`\n${bad} bağımlılık sabitlemesi uyuşmuyor. CI artifact'indeki Package.resolved dosyasını inceleyip commit'leyin.`); process.exit(1); }
console.log('\nPackage.resolved sabitlemeleri CI çözümüyle birebir aynı.');
