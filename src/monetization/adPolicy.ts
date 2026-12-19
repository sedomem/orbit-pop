/** Interstitial gösterim politikası (saf mantık; AdManager kullanır, testlerle doğrulanır). */
export interface InterstitialState {
  victoriesSinceLast: number;
  lastShownMs: number; // 0 = hiç gösterilmedi
  adInFlight: boolean;
}

export const INTERSTITIAL_MIN_VICTORIES = 3;
export const INTERSTITIAL_MIN_INTERVAL_MS = 120_000;

export function canShowInterstitial(state: InterstitialState, nowMs: number): boolean {
  if (state.adInFlight) return false;
  if (state.victoriesSinceLast < INTERSTITIAL_MIN_VICTORIES) return false;
  if (state.lastShownMs !== 0 && nowMs - state.lastShownMs < INTERSTITIAL_MIN_INTERVAL_MS) {
    return false;
  }
  return true;
}
