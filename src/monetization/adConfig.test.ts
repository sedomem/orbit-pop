import assert from 'node:assert/strict';
import test from 'node:test';
import { canShowInterstitial } from './adPolicy';

// adConfig.ts import.meta.env kullandığı için saf çözümleyici dinamik içe aktarılır.
const TEST_UNITS = {
  android: { banner: 'a/b', interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917' },
  ios: { banner: 'a/b', interstitial: 'ca-app-pub-3940256099942544/4411468910', rewarded: 'ca-app-pub-3940256099942544/1712485313' },
};
const REAL = {
  VITE_ADMOB_ANDROID_INTERSTITIAL: 'ca-app-pub-1234567890123456/1234567890',
  VITE_ADMOB_ANDROID_REWARDED: 'ca-app-pub-1234567890123456/0987654321',
};

async function loadResolver() {
  const mod = await import('./adResolve.ts');
  return mod.resolveAdConfigFor;
}

test('web (native değil): reklam kapalı', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'native-test', native: false, platform: 'android', env: {}, testUnits: TEST_UNITS });
  assert.equal(cfg.mode, 'off');
});

test('release + gerçek kimlikler: production, test kimliği yok', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'release', native: true, platform: 'android', env: REAL, testUnits: null });
  assert.equal(cfg.mode, 'production');
  assert.equal(cfg.units?.rewarded, REAL.VITE_ADMOB_ANDROID_REWARDED);
});

test('release + eksik kimlik: test kimliğine DÜŞMEZ, reklam kapalı', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'release', native: true, platform: 'ios', env: {}, testUnits: TEST_UNITS });
  assert.equal(cfg.mode, 'off');
  assert.equal(cfg.units, null);
});

test('release + geçersiz biçim: reklam kapalı', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'release', native: true, platform: 'android', env: { VITE_ADMOB_ANDROID_INTERSTITIAL: 'x', VITE_ADMOB_ANDROID_REWARDED: 'y' }, testUnits: null });
  assert.equal(cfg.mode, 'off');
});

test('native-test: Google test kimlikleri kullanılır', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'native-test', native: true, platform: 'ios', env: {}, testUnits: TEST_UNITS });
  assert.equal(cfg.mode, 'test');
  assert.equal(cfg.units?.interstitial, TEST_UNITS.ios.interstitial);
});

test('diğer modlar (dev/web): reklam kapalı', async () => {
  const r = await loadResolver();
  const cfg = r({ mode: 'development', native: true, platform: 'android', env: REAL, testUnits: TEST_UNITS });
  assert.equal(cfg.mode, 'off');
});

test('interstitial: ilk 3 zaferden önce gösterilmez', () => {
  const s = { victoriesSinceLast: 2, lastShownMs: 0, adInFlight: false };
  assert.equal(canShowInterstitial(s, 1_000_000), false);
  assert.equal(canShowInterstitial({ ...s, victoriesSinceLast: 3 }, 1_000_000), true);
});

test('interstitial: bekleme süresi dolmadan ve reklam sürerken gösterilmez', () => {
  const base = { victoriesSinceLast: 5, lastShownMs: 1_000_000, adInFlight: false };
  assert.equal(canShowInterstitial(base, 1_000_000 + 60_000), false);
  assert.equal(canShowInterstitial(base, 1_000_000 + 120_000), true);
  assert.equal(canShowInterstitial({ ...base, adInFlight: true }, 1_000_000 + 500_000), false);
});
