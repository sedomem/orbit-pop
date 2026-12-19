import { nativeBridge } from '../platform/nativeBridge';
import { resolveAdConfigFor, type AdConfig, type AdUnits } from './adResolve';

export type { AdConfig, AdMode, AdUnits } from './adResolve';

/**
 * Reklam yapılandırması.
 *
 * Build modları (vite --mode):
 *  - "release"     : Mağaza yayını. Yalnızca VITE_ADMOB_* ile verilen GERÇEK reklam birimleri
 *                    kullanılır. Eksikse reklamlar kapalı kalır; Google test kimliklerine
 *                    ASLA düşülmez (scripts/verify-release.mjs ayrıca build'i durdurur).
 *  - "native-test" : Cihaz testi. Google'ın resmi test reklam birimleri kullanılır.
 *  - diğer (dev/web): Reklam yok. Yalnızca DEV'de web önizleme için sahte ödül verilir.
 */

const MODE = import.meta.env.MODE;
const IS_RELEASE = MODE === 'release';

// Google'ın herkese açık test birimleri. Release bundle'ına girmemesi için
// yalnızca release dışı modlarda tanımlanır (build sonrası dist taraması da yapılır).
const TEST_UNITS: Record<'android' | 'ios', AdUnits> | null = IS_RELEASE
  ? null
  : {
      android: {
        banner: 'ca-app-pub-3940256099942544/6300978111',
        interstitial: 'ca-app-pub-3940256099942544/1033173712',
        rewarded: 'ca-app-pub-3940256099942544/5224354917',
      },
      ios: {
        banner: 'ca-app-pub-3940256099942544/2934735716',
        interstitial: 'ca-app-pub-3940256099942544/4411468910',
        rewarded: 'ca-app-pub-3940256099942544/1712485313',
      },
    };

export function resolveAdConfig(): AdConfig {
  return resolveAdConfigFor({
    mode: MODE,
    native: nativeBridge.isNative(),
    platform: nativeBridge.getPlatform() === 'ios' ? 'ios' : 'android',
    env: import.meta.env as Record<string, string | undefined>,
    testUnits: TEST_UNITS,
  });
}

/** Yalnızca `vite dev` ve web'de sahte ödül izin verilir. Üretim bundle'ında false'a katlanır. */
export const ALLOW_WEB_MOCK_REWARD: boolean = import.meta.env.DEV;
