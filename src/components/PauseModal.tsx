import { Volume2, VolumeX } from 'lucide-react';
import { t } from '../i18n/translations';
import type { LanguageCode } from '../types/game';
import { Sheet } from './Sheet';

interface PauseModalProps {
  lang: LanguageCode;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenWorldMap: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
}

export function PauseModal({
  lang,
  muted,
  onResume,
  onRestart,
  onOpenWorldMap,
  onReturnTitle,
  onToggleMute,
}: PauseModalProps) {
  return (
    <Sheet title={t(lang, 'paused')} closeLabel={t(lang, 'resume')} onClose={onResume}>
      <div className="space-y-2.5 pt-1">
        <button type="button" onClick={onResume} className="btn btn-green w-full min-h-[62px] text-2xl">
          {t(lang, 'resume')}
        </button>
        <button type="button" onClick={onRestart} className="btn btn-blue w-full min-h-[52px]">
          {t(lang, 'restart')}
        </button>
        <button type="button" onClick={onOpenWorldMap} className="btn btn-blue w-full min-h-[52px]">
          {t(lang, 'levelMap')}
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onToggleMute} className="btn btn-dark min-h-[52px]">
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            {t(lang, muted ? 'soundOff' : 'soundOn')}
          </button>
          <button type="button" onClick={onReturnTitle} className="btn btn-dark min-h-[52px]">
            {t(lang, 'mainTitle')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
