import { useState } from 'react';
import {
  FileText,
  Mail,
  Trash2,
  UserX,
} from 'lucide-react';
import { SUPPORT_EMAIL } from '../config/contact';
import { t } from '../i18n/translations';
import type { LanguageCode } from '../types/game';
import { Sheet, Tabs } from './Sheet';

interface LegalModalProps {
  lang: LanguageCode;
  onResetSave: () => void;
  onClose: () => void;
}

type LegalTab = 'privacy' | 'terms' | 'support';

export function LegalModal({
  lang,
  onResetSave,
  onClose,
}: LegalModalProps) {
  const [tab, setTab] = useState<LegalTab>('privacy');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string } | null>(null);

  const handleDeleteClick = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onResetSave();
    setConfirmDelete(false);
    setStatusMsg({ text: t(lang, 'accountDeletedMsg') });
  };

  return (
    <Sheet
      title={t(lang, 'legalTitle')}
      closeLabel={t(lang, 'close')}
      onClose={onClose}
      strip={<Tabs value={tab} onChange={setTab} items={[['privacy', t(lang, 'privacyTab')], ['terms', t(lang, 'termsTab')], ['support', t(lang, 'supportTab')]]} />}
    >
      <div className="space-y-4 text-[15px] text-violet-50 leading-relaxed">
          {tab === 'privacy' && (
            <div className="space-y-3">
              <p className="text-[11px] text-cyan-300">
                ORBIT POP · {t(lang, 'appVersion')}
              </p>
              {lang === 'tr' ? (
                <>
                  <h3 className="font-display font-bold text-white text-base">
                    1. Yerel Oyun Kaydı
                  </h3>
                  <p>
                    100 bölümlük ilerlemen, yıldızların, altınların, kozmetiklerin ve ayarların
                    yalnızca cihazında saklanır. Hesap oluşturman gerekmez ve bu veriler bize
                    gönderilmez.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    2. Reklamlar ve Onay
                  </h3>
                  <p>
                    Mobil sürümler Google AdMob reklamları gösterir. AdMob, reklam sunmak ve
                    ölçmek için cihaz tanımlayıcıları ve benzeri verileri işleyebilir. Bölgene
                    göre ilk açılışta Google'ın onay formu gösterilir; seçimini Ayarlar'dan
                    istediğin an değiştirebilirsin. Bölümler
                    arasında geçiş reklamı gösterilir; ödüllü videolar isteğe bağlıdır.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    3. Verilerini Silme
                  </h3>
                  <p>
                    Cihazındaki tüm oyun verilerini Destek sekmesindeki düğmeyle veya Ayarlar'daki
                    ilerlemeyi sıfırlama seçeneğiyle silebilirsin. Uygulamayı kaldırmak da yerel
                    verileri siler.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    4. Çocukların Gizliliği
                  </h3>
                  <p>
                    ORBIT POP, 13 yaşın altındaki çocuklardan bilerek kişisel veri toplamaz.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-display font-bold text-white text-base">
                    1. Local Gameplay Storage
                  </h3>
                  <p>
                    Your 100-level progress, stars, coins, cosmetics and settings are stored only
                    on your device. No account is required and this data is not sent to us.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    2. Advertising & Consent
                  </h3>
                  <p>
                    Mobile builds show Google AdMob ads. AdMob may process device identifiers and
                    similar data to serve and measure ads. Depending on your region, Google's
                    consent form is shown on first launch; you can change your choice in Settings
                    at any time. Interstitial ads are shown between levels;
                    rewarded videos are optional.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    3. Deleting Your Data
                  </h3>
                  <p>
                    You can delete all game data on your device from the Support tab or by
                    resetting progress in Settings. Uninstalling the app also removes local data.
                  </p>
                  <h3 className="font-display font-bold text-white text-base">
                    4. Children’s Privacy
                  </h3>
                  <p>
                    ORBIT POP does not knowingly collect personal data from children under 13.
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'terms' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-cyan-300 text-sm font-semibold">
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>ORBIT POP — End User License Terms</span>
              </div>
              {lang === 'tr' ? (
                <>
                  <p>
                    1. ORBIT POP kişisel ve ticari olmayan eğlence amaçlı lisanslanmıştır. Uygulama
                    içi altınlar, güçlendiriciler ve kozmetikler yalnızca oyun içi sanal öğelerdir;
                    gerçek para değeri taşımaz ve devredilemez.
                  </p>
                  <p>
                    2. Uygulama “olduğu gibi” sunulur ve herhangi bir garanti verilmez.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. ORBIT POP is licensed for personal, non-commercial entertainment. Virtual
                    coins, power-ups, and cosmetics have no real-world monetary value and cannot be
                    transferred or redeemed for currency.
                  </p>
                  <p>
                    2. The software is provided &ldquo;as is&rdquo; without warranty of any kind.
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-black/30 border border-white/15 p-3.5 space-y-1.5">
                {SUPPORT_EMAIL ? (
                  <>
                    <div className="text-sm text-violet-200">{t(lang, 'supportContact')}</div>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}?subject=ORBIT%20POP%20Support`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200 underline-offset-4 hover:underline"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      <span>{SUPPORT_EMAIL}</span>
                    </a>
                  </>
                ) : null}
                <div className="text-[11px] text-slate-500 pt-1">
                  {t(lang, 'appVersion')} · com.orbitpop.studio
                </div>
              </div>

              <div className="rounded-xl bg-rose-950/25 border border-rose-500/35 p-4 space-y-3">
                <div className="flex items-center gap-2 text-rose-200 font-display font-bold text-sm">
                  <UserX className="w-4 h-4 text-rose-400" aria-hidden="true" />
                  <span>{t(lang, 'deleteAccountTitle')}</span>
                </div>
                <p className="text-sm text-violet-50">{t(lang, 'deleteAccountDesc')}</p>
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {confirmDelete ? t(lang, 'deleteAccountConfirm') : t(lang, 'deleteAccountBtn')}
                  </span>
                </button>
                {statusMsg && (
                  <p className="text-sm font-medium text-emerald-300">{statusMsg.text}</p>
                )}
              </div>
            </div>
          )}
      </div>
    </Sheet>
  );
}
