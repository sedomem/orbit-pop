import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { IOS_ATT_ENABLED, personalizedAdsSupported } from '../config/privacy';
import { nativeBridge } from '../platform/nativeBridge';
import { canShowInterstitial } from './adPolicy';
import { ALLOW_WEB_MOCK_REWARD, resolveAdConfig } from './adConfig';
import type { AdConfig } from './adResolve';

export type RewardedStatus = 'rewarded' | 'dismissed' | 'unavailable' | 'busy';

export interface AdResult {
  rewarded: boolean;
  status: RewardedStatus;
}

const LOAD_TIMEOUT_MS = 12_000;
const SHOW_TIMEOUT_MS = 120_000;
/** Reklam hazır değilse geçişte en fazla bu kadar beklenir (çevrimdışı oyuncu takılmasın). */
const TRANSITION_WAIT_MS = 4_000;
/** Google yüklenen reklamı 1 saat geçerli sayar; biraz önce yenilenir. */
const AD_MAX_AGE_MS = 55 * 60_000;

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

  private runsSinceInterstitial = 0;
  private lastFullScreenMs = 0;
  private loadedAtMs = 0;
  private loading: Promise<void> | null = null;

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
      // Çevrimdışı açılış ya da geçici hata: sonraki bölüm geçişinde yeniden denenir
      this.canRequestAds = false;
      this.starting = null;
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

  /** Geçiş reklamını yükler; yükleme sürüyorsa aynı isteği bekler, hazırsa yeniden istemez. */
  private preloadInterstitial(): Promise<void> {
    if (!this.started || !this.config.units) return Promise.resolve();
    if (this.loadedAtMs && Date.now() - this.loadedAtMs < AD_MAX_AGE_MS) return Promise.resolve();
    if (this.loading) return this.loading;
    this.loadedAtMs = 0;
    this.loading = withTimeout(
      AdMob.prepareInterstitial({
        adId: this.config.units.interstitial,
        isTesting: this.config.mode === 'test',
        npa: this.npa,
      }),
      30_000,
    )
      .then(() => {
        this.loadedAtMs = Date.now();
      })
      .catch(() => {
        // Yüklenemedi; bir sonraki geçişte tekrar denenir
      })
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }

  /**
   * Bölüm bittikten sonra oyuncu "Sonraki / Tekrar" dediğinde ya da haritadan bölüm
   * seçtiğinde çağrılır; her çağrı biten bir bölümü sayar. Atış sırasında asla gösterilmez.
   * Reklam yoksa ya da yüklenemezse oyun beklemeden devam eder.
   */
  public async showInterstitialAfterRun(): Promise<boolean> {
    this.runsSinceInterstitial++;
    if (!nativeBridge.isNative()) return false;
    if (!this.started) {
      void this.start();
      return false;
    }
    if (!this.isEnabled()) return false;
    const eligible = canShowInterstitial(
      {
        runsSinceLast: this.runsSinceInterstitial,
        lastShownMs: this.lastFullScreenMs,
        adInFlight: this.adInFlight,
      },
      Date.now(),
    );
    if (!eligible) {
      void this.preloadInterstitial();
      return false;
    }

    this.adInFlight = true;
    const handles: PluginListenerHandle[] = [];
    try {
      await withTimeout(this.preloadInterstitial(), TRANSITION_WAIT_MS).catch(() => {});
      if (!this.loadedAtMs) return false;
      let close = () => {};
      const closed = new Promise<void>((resolve) => {
        close = resolve;
      });
      handles.push(
        await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => close()),
        await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => close()),
      );
      this.loadedAtMs = 0;
      await AdMob.showInterstitial();
      this.runsSinceInterstitial = 0;
      await withTimeout(closed, SHOW_TIMEOUT_MS).catch(() => {});
      this.lastFullScreenMs = Date.now();
      return true;
    } catch {
      return false;
    } finally {
      for (const h of handles) void h.remove().catch(() => {});
      this.adInFlight = false;
      void this.preloadInterstitial();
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

      this.lastFullScreenMs = Date.now();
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
