import { useState } from 'react';
import { Download, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { t } from '../i18n/translations';
import type { LanguageCode } from '../types/game';

interface PWAInstallButtonProps {
  lang: LanguageCode;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { canInstall, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!canInstall && !isIOS) {
    return null;
  }

  return (
    <div className="rounded-xl bg-slate-900/90 border border-cyan-500/35 p-3 space-y-2">
      {canInstall ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'installApp')}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowIOSGuide((v) => !v)}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/50 text-cyan-200 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Share className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'iosInstallTitle')}</span>
        </button>
      )}
      <p className="text-[11px] text-slate-400 text-center">
        {showIOSGuide ? t(lang, 'iosInstallSteps') : t(lang, 'installAppHint')}
      </p>
    </div>
  );
}
