import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { IOS_ATT_ENABLED, personalizedAdsSupported } from '../config/privacy';
import { nativeBridge } from '../platform/nativeBridge';
import { canShowInterstitial, INTERSTITIAL_MIN_INTERVAL_MS } from './adPolicy';
import { ALLOW_WEB_MOCK_REWARD, resolveAdConfig } from './adConfig';
import type { AdConfig } from './adResolve';

export type RewardedStatus = 'rewarded' | 'dismissed' | 'unavailable' | 'busy';

export interface AdResult {
  rewarded: boolean;
  status: RewardedStatus;
}

const LOAD_TIMEOUT_MS = 12_000;
const SHOW_TIMEOUT_MS = 120_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = window.setTimeout(() => reject(new Error('ad-timeout')), ms);
    promise.then(
      (v) => {
        window.clearTimeout(id);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(id);
        reject(e);
      },
    );
  });
}

/**
 * AdMob entegrasyonu (@capacitor-community/admob).
 *
 * Kurallar:
 *  - Ödül yalnızca native SDK'nın `Rewarded` olayı tetiklenirse verilir.
 *  - Aynı anda tek reklam akışı çalışır; her akış en fazla bir kez ödül üretir.
 *  - Reklam yüklenemez/gösterilemezse oyun normal devam eder, hata ekranı çıkmaz.
 *  - Test reklam kimlikleri yalnızca "native-test" modunda kullanılır (bkz. adConfig.ts).
 */
class AdManager {
  private config: AdConfig = { mode: 'off', units: null };
  private started = false;
  private starting: Promise<void> | null = null;
  private canRequestAds = false;
  private npa = true;

  private victoriesSinceInterstitial = 0;
  private lastInterstitialMs = 0;

  private adInFlight = false;

  /** Kullanıcının "kişiselleştirilmiş reklam" tercihi (Ayarlar). */
  public setPersonalizedConsent(personalized: boolean): void {
    // iOS'ta ATT açık değilse kişiselleştirme desteklenmez; her zaman kişiselleştirilmemiş.
    this.npa = !(personalized && personalizedAdsSupported(nativeBridge.getPlatform()));
  }

  public isEnabled(): boolean {
    return this.config.mode !== 'off' && this.canRequestAds;
  }

  /** "Reklam izle" düğmesinin gösterilip gösterilmeyeceği. */
  public isRewardedAvailable(): boolean {
    if (!nativeBridge.isNative()) return ALLOW_WEB_MOCK_REWARD;
    return this.isEnabled();
  }

  /**
   * UMP onay akışı → (iOS) ATT → SDK başlatma. Birden çok çağrı güvenlidir.
   * Hata olursa reklamlar kapalı kalır, oyun etkilenmez.
   */
  public start(): Promise<void> {
    if (this.starting) return this.starting;
    this.starting = this.doStart();
    return this.starting;
  }

  private async doStart(): Promise<void> {
    this.config = resolveAdConfig();
    if (this.config.mode === 'off' || !nativeBridge.isNative()) return;
    try {
      let info = await AdMob.requestConsentInfo();
      if (
        info.status === AdmobConsentStatus.REQUIRED &&
        info.isConsentFormAvailable
      ) {
        info = await AdMob.showConsentForm();
      }
      this.canRequestAds = info.canRequestAds;
      if (!this.canRequestAds) return;

      if (nativeBridge.getPlatform() === 'ios' && IOS_ATT_ENABLED) {
        const att = await AdMob.trackingAuthorizationStatus();
        if (att.status === 'notDetermined') {
          await AdMob.requestTrackingAuthorization();
        }
      }

      await AdMob.initialize({ initializeForTesting: this.config.mode === 'test' });
      this.started = true;
      void this.preloadInterstitial();
    } catch {
      this.canRequestAds = false;
    }
  }

  /** Ayarlar'dan gizlilik seçeneklerini yeniden açar (UMP gerektiriyorsa). */
  public async openPrivacyOptions(): Promise<void> {
    if (!nativeBridge.isNative() || this.config.mode === 'off') return;
    try {
      await AdMob.showPrivacyOptionsForm();
    } catch {
      // Form yoksa sessizce geç
    }
  }

  public recordVictory(): void {
    this.victoriesSinceInterstitial++;
  }

  public getCooldownRemainingMs(): number {
    if (this.lastInterstitialMs === 0) return 0;
    return Math.max(0, INTERSTITIAL_MIN_INTERVAL_MS - (Date.now() - this.lastInterstitialMs));
  }

  private async preloadInterstitial(): Promise<void> {
    if (!this.started || !this.config.units) return;
    try {
      await AdMob.prepareInterstitial({
        adId: this.config.units.interstitial,
        isTesting: this.config.mode === 'test',
        npa: this.npa,
      });
    } catch {
      // Yüklenemedi; bir sonraki fırsatta tekrar denenir
    }
  }

  /**
   * Seviyeler arası geçişte (kullanıcı "Sonraki"/"Tekrar" dediğinde) çağrılır; oyun
   * sırasında ya da zafer/yenilgi animasyonu üstünde asla gösterilmez.
   * Reklam kapanana veya hata verene kadar bekler.
   */
  public async maybeShowInterstitial(): Promise<boolean> {
    if (!this.isEnabled() || !this.started || !this.config.units) return false;
    const eligible = canShowInterstitial(
      {
        victoriesSinceLast: this.victoriesSinceInterstitial,
        lastShownMs: this.lastInterstitialMs,
        adInFlight: this.adInFlight,
      },
      Date.now(),
    );
    if (!eligible) return false;

    this.adInFlight = true;
    const handles: PluginListenerHandle[] = [];
    try {
      const closed = new Promise<void>((resolve) => {
        void AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => resolve()).then((h) =>
          handles.push(h),
        );
        void AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => resolve()).then(
          (h) => handles.push(h),
        );
      });
      await withTimeout(
        AdMob.prepareInterstitial({
          adId: this.config.units.interstitial,
          isTesting: this.config.mode === 'test',
          npa: this.npa,
        }),
        LOAD_TIMEOUT_MS,
      );
      this.victoriesSinceInterstitial = 0;
      this.lastInterstitialMs = Date.now();
      await AdMob.showInterstitial();
      await withTimeout(closed, SHOW_TIMEOUT_MS).catch(() => {});
      return true;
    } catch {
      return false;
    } finally {
      for (const h of handles) void h.remove().catch(() => {});
      this.adInFlight = false;
    }
  }

  /**
   * Ödüllü reklam. `rewarded: true` yalnızca native SDK ödül olayını bildirdiyse döner.
   * Aynı çağrı için ödül en fazla bir kez üretilir.
   */
  public async showRewardedAd(): Promise<AdResult> {
    if (!nativeBridge.isNative()) {
      if (ALLOW_WEB_MOCK_REWARD) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        return { rewarded: true, status: 'rewarded' };
      }
      return { rewarded: false, status: 'unavailable' };
    }
    if (this.adInFlight) return { rewarded: false, status: 'busy' };
    if (!this.isEnabled() || !this.started || !this.config.units) {
      return { rewarded: false, status: 'unavailable' };
    }

    this.adInFlight = true;
    const handles: PluginListenerHandle[] = [];
    let rewardCount = 0;
    try {
      const dismissed = new Promise<void>((resolve) => {
        void AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
          rewardCount++;
        }).then((h) => handles.push(h));
        void AdMob.addListener(RewardAdPluginEvents.Dismissed, () => resolve()).then((h) =>
          handles.push(h),
        );
        void AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => resolve()).then((h) =>
          handles.push(h),
        );
      });

      await withTimeout(
        AdMob.prepareRewardVideoAd({
          adId: this.config.units.rewarded,
          isTesting: this.config.mode === 'test',
          npa: this.npa,
        }),
        LOAD_TIMEOUT_MS,
      );
      // showRewardVideoAd yalnızca SDK ödülü onayladığında resolve eder (native callback).
      let earned = false;
      const shown = AdMob.showRewardVideoAd()
        .then(() => {
          earned = true;
        })
        .catch(() => {});
      await withTimeout(dismissed, SHOW_TIMEOUT_MS).catch(() => {});
      await Promise.race([shown, new Promise((r) => window.setTimeout(r, 400))]);

      return earned || rewardCount > 0
        ? { rewarded: true, status: 'rewarded' }
        : { rewarded: false, status: 'dismissed' };
    } catch {
      return rewardCount > 0
        ? { rewarded: true, status: 'rewarded' }
        : { rewarded: false, status: 'unavailable' };
    } finally {
      for (const h of handles) void h.remove().catch(() => {});
      this.adInFlight = false;
      void this.preloadInterstitial();
    }
  }
}

export const adManager = new AdManager();
