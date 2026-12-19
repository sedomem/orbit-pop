/** Reklam yapılandırması için saf (ortamdan bağımsız) çözümleme mantığı. */

export type AdMode = 'production' | 'test' | 'off';

export interface AdUnits {
  banner: string;
  interstitial: string;
  rewarded: string;
}

export interface AdConfig {
  mode: AdMode;
  units: AdUnits | null;
}

const UNIT_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

export interface AdConfigInput {
  mode: string;
  native: boolean;
  platform: 'ios' | 'android';
  env: Record<string, string | undefined>;
  testUnits: Record<'android' | 'ios', AdUnits> | null;
}

/** Saf (test edilebilir) çözümleme. Release modunda test kimliklerine asla düşmez. */
export function resolveAdConfigFor(input: AdConfigInput): AdConfig {
  if (!input.native) return { mode: 'off', units: null };

  if (input.mode === 'release') {
    const p = input.platform === 'ios' ? 'IOS' : 'ANDROID';
    const get = (k: string) => (input.env[`VITE_ADMOB_${p}_${k}`] ?? '').trim();
    const units: AdUnits = {
      banner: get('BANNER'),
      interstitial: get('INTERSTITIAL'),
      rewarded: get('REWARDED'),
    };
    // Banner kullanılmıyor; yalnızca rewarded + interstitial zorunlu.
    const valid = UNIT_PATTERN.test(units.interstitial) && UNIT_PATTERN.test(units.rewarded);
    return valid ? { mode: 'production', units } : { mode: 'off', units: null };
  }

  if (input.mode === 'native-test' && input.testUnits) {
    return { mode: 'test', units: input.testUnits[input.platform] };
  }
  return { mode: 'off', units: null };
}

