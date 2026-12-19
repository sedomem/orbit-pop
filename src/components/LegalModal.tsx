import { useState } from 'react';
import {
  FileText,
  Mail,
  ShieldCheck,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { SUPPORT_EMAIL } from '../config/contact';
import { t } from '../i18n/translations';
import type { LanguageCode } from '../types/game';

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
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center orbit-modal-backdrop bg-[#040711]/92"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'legalTitle')}
    >
      <div className="animate-modal-pop w-full max-w-lg orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            <h2 className="font-display font-bold text-lg text-white">
              {t(lang, 'legalTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="h-10 w-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/40 flex items-center gap-1.5">
          {(
            [
              ['privacy', t(lang, 'privacyTab')],
              ['terms', t(lang, 'termsTab')],
              ['support', t(lang, 'supportTab')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto orbit-scroll p-5 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          {tab === 'privacy' && (
            <div className="space-y-3">
              <p className="text-[11px] font-mono-num text-cyan-300">
                ORBIT POP · {t(lang, 'appVersion')}
              </p>
              {lang === 'tr' ? (
                <>
                  <h3 className="font-display font-bold text-white text-sm">
                    1. Yerel Oyun Kaydı
                  </h3>
                  <p>
                    100 bölümlük ilerlemen, yıldızların, altınların, kozmetiklerin ve ayarların
                    yalnızca cihazında saklanır. Hesap oluşturman gerekmez ve bu veriler bize
                    gönderilmez.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
                    2. Reklamlar ve Onay
                  </h3>
                  <p>
                    Mobil sürümler Google AdMob reklamları gösterir. AdMob, reklam sunmak ve
                    ölçmek için cihaz tanımlayıcıları ve benzeri verileri işleyebilir. Bölgene
                    göre ilk açılışta Google'ın onay formu gösterilir; seçimini Ayarlar'dan
                    istediğin an değiştirebilirsin. Reklam izlemek zorunlu değildir.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
                    3. Verilerini Silme
                  </h3>
                  <p>
                    Cihazındaki tüm oyun verilerini Destek sekmesindeki düğmeyle veya Ayarlar'daki
                    ilerlemeyi sıfırlama seçeneğiyle silebilirsin. Uygulamayı kaldırmak da yerel
                    verileri siler.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
                    4. Çocukların Gizliliği
                  </h3>
                  <p>
                    ORBIT POP, 13 yaşın altındaki çocuklardan bilerek kişisel veri toplamaz.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-display font-bold text-white text-sm">
                    1. Local Gameplay Storage
                  </h3>
                  <p>
                    Your 100-level progress, stars, coins, cosmetics and settings are stored only
                    on your device. No account is required and this data is not sent to us.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
                    2. Advertising & Consent
                  </h3>
                  <p>
                    Mobile builds show Google AdMob ads. AdMob may process device identifiers and
                    similar data to serve and measure ads. Depending on your region, Google's
                    consent form is shown on first launch; you can change your choice in Settings
                    at any time. Watching ads is never required.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
                    3. Deleting Your Data
                  </h3>
                  <p>
                    You can delete all game data on your device from the Support tab or by
                    resetting progress in Settings. Uninstalling the app also removes local data.
                  </p>
                  <h3 className="font-display font-bold text-white text-sm">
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
              <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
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
              <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-1.5">
                {SUPPORT_EMAIL ? (
                  <>
                    <div className="text-xs text-slate-400">{t(lang, 'supportContact')}</div>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}?subject=ORBIT%20POP%20Support`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200 underline-offset-4 hover:underline"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      <span>{SUPPORT_EMAIL}</span>
                    </a>
                  </>
                ) : null}
                <div className="text-[11px] font-mono-num text-slate-500 pt-1">
                  {t(lang, 'appVersion')} · com.orbitpop.studio
                </div>
              </div>

              <div className="rounded-xl bg-rose-950/25 border border-rose-500/35 p-4 space-y-3">
                <div className="flex items-center gap-2 text-rose-200 font-display font-bold text-sm">
                  <UserX className="w-4 h-4 text-rose-400" aria-hidden="true" />
                  <span>{t(lang, 'deleteAccountTitle')}</span>
                </div>
                <p className="text-xs text-slate-300">{t(lang, 'deleteAccountDesc')}</p>
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {confirmDelete ? t(lang, 'deleteAccountConfirm') : t(lang, 'deleteAccountBtn')}
                  </span>
                </button>
                {statusMsg && (
                  <p className="text-xs font-medium text-emerald-300">{statusMsg.text}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
