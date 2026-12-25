/** Geçiş reklamı politikası (saf mantık; AdManager kullanır, testlerle doğrulanır). */
export interface InterstitialState {
  /** Son reklamdan beri biten (kazanılan ya da kaybedilen) bölüm sayısı */
  runsSinceLast: number;
  lastShownMs: number; // 0 = hiç gösterilmedi
  adInFlight: boolean;
}

/** AdMob kuralı: en fazla her iki kullanıcı işleminde bir geçiş reklamı. 2'nin altına indirmeyin. */
export const INTERSTITIAL_EVERY_RUNS = 2;
/** Art arda tam ekran reklam (ödüllü dahil) çıkmasın */
export const INTERSTITIAL_MIN_INTERVAL_MS = 45_000;

export function canShowInterstitial(state: InterstitialState, nowMs: number): boolean {
  if (state.adInFlight) return false;
  if (state.runsSinceLast < INTERSTITIAL_EVERY_RUNS) return false;
  return state.lastShownMs === 0 || nowMs - state.lastShownMs >= INTERSTITIAL_MIN_INTERVAL_MS;
}
