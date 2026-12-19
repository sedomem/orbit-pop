import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { t } from '../i18n/translations';
import { nativeBridge } from '../platform/nativeBridge';
import type { LanguageCode } from '../types/game';

interface OfflineIndicatorProps {
  lang: LanguageCode;
}

export function OfflineIndicator({ lang }: OfflineIndicatorProps) {
  const [online, setOnline] = useState<boolean>(() => nativeBridge.isOnline());

  useEffect(() => {
    return nativeBridge.subscribeNetworkStatus(setOnline);
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ top: 'calc(var(--safe-top) + 8px)' }}
      className="fixed left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)] px-3.5 py-1.5 rounded-xl bg-amber-950/95 border border-amber-400/60 text-amber-100 text-xs font-medium flex items-center gap-2 shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
      <span className="truncate">{t(lang, 'offlineBanner')}</span>
    </div>
  );
}
