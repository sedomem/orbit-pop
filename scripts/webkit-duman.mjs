// iPhone'un motoru WebKit'te oyunu oynatır: birkaç bölüm açar, atış yapar, hata ve ekranları günlüğe yazar.
import { webkit, devices } from 'playwright';
const b = await webkit.launch();
let bad = 0;
for (const [ad, lv] of [['wk_1', 1], ['wk_20', 20], ['wk_78', 78]]) {
  const c = await b.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 2, locale: 'tr-TR' });
  const p = await c.newPage();
  p.on('pageerror', (e) => { bad++; console.log('HATA', ad, String(e)); });
  p.on('console', (m) => m.type() === 'error' && console.log('KONSOL', ad, m.text().slice(0, 200)));
  await p.addInitScript((level) => {
    const progress = {};
    for (let i = 1; i < level; i++) progress[i] = { stars: 3, bestScore: 4000, completed: true };
    localStorage.setItem('orbit_pop_save_v2', JSON.stringify({ version: 2, coins: 900, xp: 10, playerLevel: 5, highestUnlockedLevel: level, levelProgress: progress, challengeProgress: {}, inventory: { precision: 2, nova: 2, prism: 2, lightning: 1, fireball: 1 }, unlockedCosmetics: ['apex_pulse', 'cosmic_gloss'], equippedLauncher: 'apex_pulse', equippedBubbleStyle: 'cosmic_gloss', claimedAchievements: [], dailyReward: { streak: 0, lastClaimDate: null }, stats: { totalPopped: 0, totalCascades: 0, bestCombo: 0, shotsFired: 0, powerUpsUsed: 0, gamesPlayed: 0 }, settings: { sfxVolume: 0.8, musicVolume: 0.5, muted: false, haptics: true, colorblindSymbols: false, language: 'tr', personalizedAdsConsent: false, privacyConsentAnswered: true } }));
  }, lv);
  await p.goto('http://localhost:4173/?autostart=1');
  await p.waitForTimeout(6000);
  const before = await p.getByTestId('hud-shots').count();
  const score0 = await p.getByTestId('hud-score').innerText();
  for (const [x, y] of [[90, 260], [300, 250], [200, 260], [60, 300], [340, 300], [150, 260]]) { await p.touchscreen.tap(x, y); await p.waitForTimeout(1300); }
  const gl = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl'));
  const ink = await p.evaluate(() => { const k = document.querySelector('[data-testid=game-canvas]'); const d = k.getContext('2d').getImageData(0, 0, k.width, Math.floor(k.height / 2)).data; let n = 0; for (let i = 3; i < d.length; i += 400) if (d[i] > 200) n++; return n; });
  console.log(ink > 200 ? 'OK' : (bad++, 'HATA'), ad, 'cizim', ink, 'webgl', gl, 'puan', score0, '->', await p.getByTestId('hud-score').innerText(), before);
  const j = await p.screenshot({ type: 'jpeg', quality: 55, scale: 'css' });
  console.log(`GORSEL-${ad}-BAS\n${j.toString('base64').replace(/.{180}/g, '$&\n')}\nGORSEL-${ad}-SON`);
  await c.close();
}
await b.close();
process.exit(bad ? 1 : 0);
