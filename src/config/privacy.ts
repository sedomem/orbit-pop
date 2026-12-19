/**
 * ATT (App Tracking Transparency) kararı — iOS, v1.
 *
 * Apple'a göre "tracking", kullanıcı/cihaz verisini başka şirketlerin uygulama veya web
 * sitelerinden topladığı verilerle hedefli reklam/ölçüm amacıyla ilişkilendirmek ya da
 * veri komisyoncularıyla paylaşmaktır. ORBIT POP'un kendisi böyle bir veri toplamaz;
 * tek olası takip kaynağı, AdMob'un reklam kimliği (IDFA) ile KİŞİSELLEŞTİRİLMİŞ reklam
 * göstermesidir. İlk sürümde iOS'ta yalnızca kişiselleştirilmemiş reklam gösterilir:
 * IDFA kullanılmaz, ATT istenmez, NSUserTrackingUsageDescription eklenmez ve App Store
 * Connect'te "Veri Takibi İçin Kullanılıyor" işaretlenmez.
 *
 * Kişiselleştirilmiş reklam sonradan açılacaksa: bu bayrağı true yapın, Info.plist'e
 * NSUserTrackingUsageDescription ekleyin, PrivacyInfo.xcprivacy'de NSPrivacyTracking'i
 * true yapıp tracking domain'lerini girin ve App Privacy beyanını güncelleyin.
 * scripts/verify-ios.mjs bu dosyayla plist/manifest tutarlılığını denetler.
 */
export const IOS_ATT_ENABLED = false;

export function personalizedAdsSupported(platform: string): boolean {
  return platform !== 'ios' || IOS_ATT_ENABLED;
}
