import { Coins, Flame, Lock, Play, Star, X } from 'lucide-react';
import { t } from '../i18n/translations';
import { CHALLENGE_LEVELS } from '../levels/campaignLevels';
import type { SaveDataV2 } from '../types/game';

interface ChallengeModeModalProps {
  save: SaveDataV2;
  onSelectChallenge: (challengeId: string) => void;
  onClose: () => void;
}

export function ChallengeModeModal({
  save,
  onSelectChallenge,
  onClose,
}: ChallengeModeModalProps) {
  const lang = save.settings.language;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'challengesTitle')}
    >
      <div className="animate-modal-pop w-full max-w-2xl orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Flame className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-xl text-white truncate">
                {t(lang, 'challengesTitle')}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{t(lang, 'challengesSubtitle')}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'close')}
              className="h-10 w-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto orbit-scroll p-4 sm:p-5 space-y-3">
          {CHALLENGE_LEVELS.map((ch) => {
            const unlocked = save.highestUnlockedLevel >= ch.unlockCampaignLevel;
            const prog = save.challengeProgress[ch.id];

            return (
              <div
                key={ch.id}
                className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 ${
                  unlocked
                    ? 'bg-slate-900/85 border-slate-700/80'
                    : 'bg-slate-900/40 border-slate-800/60 opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-amber-400">
                      0{ch.index}
                    </span>
                    <h3 className="font-display font-bold text-base text-white truncate">
                      {lang === 'tr' ? ch.nameTr : ch.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {lang === 'tr' ? ch.ruleSummaryTr : ch.ruleSummary}
                  </p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-300 tabular-nums">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />+{ch.rewardCoins}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            (prog?.stars ?? 0) >= s
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </span>
                    {prog?.bestScore ? (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono-num text-slate-300">
                          {t(lang, 'best')}: {prog.bestScore}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectChallenge(ch.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
                      <span>{t(lang, 'play')}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {t(lang, 'unlockAtLevel')} {ch.unlockCampaignLevel}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
