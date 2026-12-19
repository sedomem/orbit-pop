import { Award, Check, Coins, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../config/constants';
import { t } from '../i18n/translations';
import { getAchievementProgress } from '../persistence/saveManager';
import type { SaveDataV2 } from '../types/game';

interface AchievementsModalProps {
  save: SaveDataV2;
  onClaimAchievement: (id: string) => void;
  onClose: () => void;
}

export function AchievementsModal({
  save,
  onClaimAchievement,
  onClose,
}: AchievementsModalProps) {
  const lang = save.settings.language;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'achievementsTitle')}
    >
      <div className="animate-modal-pop w-full max-w-xl orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h2 className="font-display font-bold text-xl text-white">
              {t(lang, 'achievementsTitle')}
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

        <div className="flex-1 overflow-y-auto orbit-scroll p-4 sm:p-5 space-y-3">
          {ACHIEVEMENTS.map((ach) => {
            const current = getAchievementProgress(save, ach.metric);
            const pct = Math.min(100, Math.round((current / ach.target) * 100));
            const claimed = save.claimedAchievements.includes(ach.id);
            const ready = current >= ach.target && !claimed;

            return (
              <div
                key={ach.id}
                className="rounded-xl bg-slate-900/85 border border-slate-700/80 p-4 flex items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0">
                  <h3 className="font-display font-bold text-base text-white truncate">
                    {lang === 'tr' ? ach.titleTr : ach.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {lang === 'tr' ? ach.descriptionTr : ach.description}
                  </p>
                  <div className="flex items-center gap-2.5 mt-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 origin-left"
                        style={{ transform: `scaleX(${pct / 100})` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-300 tabular-nums">
                      {Math.min(current, ach.target)}/{ach.target}
                    </span>
                  </div>
                </div>

                {claimed ? (
                  <span className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 text-xs font-semibold flex items-center gap-1 shrink-0">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    {t(lang, 'claimed')}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimAchievement(ach.id)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs flex items-center gap-1 shrink-0 cursor-pointer disabled:cursor-not-allowed tabular-nums whitespace-nowrap"
                  >
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />+{ach.rewardCoins}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
