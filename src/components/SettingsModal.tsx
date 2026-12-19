import { useState } from 'react';
import { Settings, Share2, ShieldCheck, Trash2, X } from 'lucide-react';
import { t } from '../i18n/translations';
import { personalizedAdsSupported } from '../config/privacy';
import { adManager } from '../monetization/AdManager';
import { nativeBridge } from '../platform/nativeBridge';
import type { GameSettings, LanguageCode, SaveDataV2 } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'settingsTitle')}
    >
      <div className="animate-modal-pop w-full max-w-md orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            <h2 className="font-display font-bold text-xl text-white">
              {t(lang, 'settingsTitle')}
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

        <div className="flex-1 overflow-y-auto orbit-scroll p-5 space-y-5">
          {/* SFX Volume */}
          <div>
            <div className="flex items-center justify-between text-sm text-slate-200 mb-1.5">
              <label htmlFor="sfx-slider">{t(lang, 'sfxVolume')}</label>
              <span className="font-mono-num text-xs text-slate-400 tabular-nums">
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
            <div className="flex items-center justify-between text-sm text-slate-200 mb-1.5">
              <label htmlFor="music-slider">{t(lang, 'musicVolume')}</label>
              <span className="font-mono-num text-xs text-slate-400 tabular-nums">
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
            <span className="text-sm text-slate-200">{t(lang, 'language')}</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {(['en', 'tr'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUpdateSettings({ language: code })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    lang === code
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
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
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t(lang, 'adPrivacyOptions')}</span>
            </button>
          )}

          {/* Store Compliance: Privacy, Terms, Support, Account Deletion & Share */}
          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={onOpenLegal}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-200 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>{t(lang, 'legalSupportBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareGame()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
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
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {confirmReset ? t(lang, 'resetConfirm') : t(lang, 'resetProgress')}
              </span>
            </button>

            <div className="pt-1 text-center text-[11px] font-mono-num text-slate-500">
              ORBIT POP · {t(lang, 'appVersion')}
            </div>
          </div>
        </div>
      </div>
    </div>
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
      <span className="text-sm text-slate-200">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-5 h-5 accent-cyan-400 rounded cursor-pointer"
      />
    </label>
  );
}
