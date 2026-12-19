import { Globe2, Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { t } from '../i18n/translations';
import type { LanguageCode } from '../types/game';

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
    <div
      className="fixed inset-0 z-40 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/86"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'paused')}
    >
      <div className="animate-modal-pop w-full max-w-sm orbit-modal-panel overflow-y-auto orbit-scroll rounded-2xl bg-[#0B1124] border border-slate-700/80 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display font-bold text-2xl text-white">
            {t(lang, 'paused')}
          </h2>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={t(lang, 'muteAll')}
            className="h-10 w-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-rose-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-cyan-400" />
            )}
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
            <span>{t(lang, 'resume')}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <span>{t(lang, 'restart')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorldMap}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Globe2 className="w-4 h-4 text-violet-400" aria-hidden="true" />
            <span>{t(lang, 'levelMap')}</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'mainTitle')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
