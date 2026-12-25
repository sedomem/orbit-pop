// YALNIZCA duman testi: test kopyasının index.html'ine gömülür, mağaza paketine girmez.
// Bölümleri kendi oynar, sonuç ekranında düğmeye basar; geçiş reklamı 2. biten bölümden sonra çıkmalı.
history.replaceState(null, '', '?autostart=1');
localStorage.setItem('orbit_pop_save_v2', JSON.stringify({ version: 2, coins: 900, xp: 10, playerLevel: 5, highestUnlockedLevel: 1, levelProgress: {}, challengeProgress: {}, inventory: { precision: 2, nova: 2, prism: 2, lightning: 1, fireball: 1 }, unlockedCosmetics: ['apex_pulse', 'cosmic_gloss'], equippedLauncher: 'apex_pulse', equippedBubbleStyle: 'cosmic_gloss', claimedAchievements: [], dailyReward: { streak: 0, lastClaimDate: null }, stats: { totalPopped: 0, totalCascades: 0, bestCombo: 0, shotsFired: 0, powerUpsUsed: 0, gamesPlayed: 0 }, settings: { sfxVolume: 0, musicVolume: 0, muted: true, haptics: false, colorblindSymbols: false, language: 'tr', personalizedAdsConsent: false, privacyConsentAnswered: true } }));
let son = '', biten = 0, bekle = 0;
setInterval(() => {
  const d = document.body?.dataset.state ?? '';
  if (d !== son) { console.log(`ROBOT durum=${d} biten=${biten}`); son = d; if (d === 'gameover') { biten++; bekle = 4; } }
  if (bekle > 0) { bekle--; return; }
  if (d === 'playing') {
    const k = document.querySelector('[data-testid=game-canvas]'); if (!k) return;
    const r = k.getBoundingClientRect();
    const o = { bubbles: true, pointerId: 1, button: 0, pointerType: 'touch', clientX: r.left + r.width * (0.1 + Math.random() * 0.8), clientY: r.top + r.height * 0.35 };
    for (const t of ['pointermove', 'pointerdown', 'pointerup']) k.dispatchEvent(new PointerEvent(t, o));
  } else if (d === 'gameover') {
    const b = document.querySelector('[role=dialog] [data-start=true]');
    if (b) { console.log(`ROBOT dugme biten=${biten}`); b.click(); bekle = 8; }
  }
}, 500);
