import { useState } from 'react';
import { Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { t } from '../i18n/translations';
import { personalizedAdsSupported } from '../config/privacy';
import { adManager } from '../monetization/AdManager';
import { nativeBridge } from '../platform/nativeBridge';
import type { GameSettings, LanguageCode, SaveDataV2 } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { Sheet } from './Sheet';

interface SettingsModalProps {
  save: SaveDataV2;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onOpenLegal: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  save,
  onUpdateSettings,
  onOpenLegal,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const s = save.settings;
  const lang = s.language;
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleShareGame = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const text =
      lang === 'tr'
        ? `ORBIT POP'ta 5 dünya ve 100 kozmik bölümü keşfet! Nişan al, patlat, tekrarla.`
        : `Aim, ricochet, and blast cosmic bubbles across 5 worlds and 100 levels in ORBIT POP!`;
    const res = await nativeBridge.shareContent({
      title: 'ORBIT POP',
      text,
      url: shareUrl,
    });
    if (res === 'copied') {
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    }
  };

  return (
    <Sheet title={t(lang, 'settingsTitle')} icon="gear" closeLabel={t(lang, 'close')} onClose={onClose}>
      <div className="space-y-5">
          {/* SFX Volume */}
          <div>
            <div className="flex items-center justify-between text-base font-bold text-white mb-1.5">
              <label htmlFor="sfx-slider">{t(lang, 'sfxVolume')}</label>
              <span className="text-sm text-violet-200 tabular-nums">
                {Math.round(s.sfxVolume * 100)}%
              </span>
            </div>
            <input
              id="sfx-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.sfxVolume}
              onChange={(e) =>
                onUpdateSettings({ sfxVolume: Number(e.target.value) })
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Music Volume */}
          <div>
            <div className="flex items-center justify-between text-base font-bold text-white mb-1.5">
              <label htmlFor="music-slider">{t(lang, 'musicVolume')}</label>
              <span className="text-sm text-violet-200 tabular-nums">
                {Math.round(s.musicVolume * 100)}%
              </span>
            </div>
            <input
              id="music-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) })
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Language Switch */}
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-white">{t(lang, 'language')}</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35">
              {(['en', 'tr'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUpdateSettings({ language: code })}
                  className={`min-w-[52px] min-h-[40px] rounded-lg text-sm font-extrabold cursor-pointer transition-colors ${
                    lang === code
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-violet-200'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <ToggleRow
            label={t(lang, 'muteAll')}
            checked={s.muted}
            onChange={(val) => onUpdateSettings({ muted: val })}
          />
          <ToggleRow
            label={t(lang, 'haptics')}
            checked={s.haptics}
            onChange={(val) => onUpdateSettings({ haptics: val })}
          />
          <ToggleRow
            label={t(lang, 'colorblind')}
            checked={s.colorblindSymbols}
            onChange={(val) => onUpdateSettings({ colorblindSymbols: val })}
          />
          {personalizedAdsSupported(nativeBridge.getPlatform()) && (
            <ToggleRow
              label={t(lang, 'privacyAds')}
              checked={s.personalizedAdsConsent}
              onChange={(val) =>
                onUpdateSettings({
                  personalizedAdsConsent: val,
                  privacyConsentAnswered: true,
                })
              }
            />
          )}

          {/* Install PWA App (automatically hides when installed or inside Capacitor) */}
          {!nativeBridge.isNative() && <PWAInstallButton lang={lang} />}

          {nativeBridge.isNative() && adManager.isEnabled() && (
            <button
              type="button"
              onClick={() => void adManager.openPrivacyOptions()}
              className="btn btn-dark btn-sm w-full"
            >
              <span>{t(lang, 'adPrivacyOptions')}</span>
            </button>
          )}

          {/* Store Compliance: Privacy, Terms, Support, Account Deletion & Share */}
          <div className="pt-3 border-t border-white/15 space-y-2.5">
            <button
              type="button"
              onClick={onOpenLegal}
              className="btn btn-dark btn-sm w-full"
            >
              <ShieldCheck className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>{t(lang, 'legalSupportBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareGame()}
              className="btn btn-dark btn-sm w-full"
            >
              <Share2 className="w-4 h-4 text-violet-400" aria-hidden="true" />
              <span>{copiedNotice ? t(lang, 'shareCopied') : t(lang, 'shareGame')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                onResetSave();
                setConfirmReset(false);
              }}
              className="btn btn-red btn-sm w-full"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {confirmReset ? t(lang, 'resetConfirm') : t(lang, 'resetProgress')}
              </span>
            </button>

            <div className="pt-1 text-center text-[11px] text-violet-200/70">
              ORBIT POP · {t(lang, 'appVersion')}
            </div>
          </div>
      </div>
    </Sheet>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[40px]">
      <span className="text-base font-bold text-white">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="toggle cursor-pointer"
      />
    </label>
  );
}
