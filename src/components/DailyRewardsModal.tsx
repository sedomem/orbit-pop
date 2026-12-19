import { Check, Coins, Gift, X } from 'lucide-react';
import { DAILY_REWARDS, POWERUP_LIST } from '../config/constants';
import { t } from '../i18n/translations';
import { canClaimDailyReward } from '../persistence/saveManager';
import type { SaveDataV2 } from '../types/game';
import { PowerUpIconSvg } from './PowerUpIconSvg';

interface DailyRewardsModalProps {
  save: SaveDataV2;
  onClaim: () => void;
  onClose: () => void;
}

export function DailyRewardsModal({
  save,
  onClaim,
  onClose,
}: DailyRewardsModalProps) {
  const lang = save.settings.language;
  const canClaim = canClaimDailyReward(save);
  const currentCycleIndex = save.dailyReward.streak % DAILY_REWARDS.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'dailyTitle')}
    >
      <div className="animate-modal-pop w-full max-w-lg orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            <div>
              <h2 className="font-display font-bold text-xl text-white">
                {t(lang, 'dailyTitle')}
              </h2>
              <p className="text-xs text-slate-400">{t(lang, 'dailySubtitle')}</p>
            </div>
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

        <div className="flex-1 overflow-y-auto orbit-scroll p-4 sm:p-5">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARDS.map((reward, idx) => {
              const alreadyClaimedInCycle =
                idx < currentCycleIndex || (!canClaim && idx === currentCycleIndex);
              const isTodayTarget = canClaim && idx === currentCycleIndex;
              const puMeta = POWERUP_LIST.find((p) => p.id === reward.powerUp);

              return (
                <div
                  key={reward.day}
                  className={`rounded-xl border p-3 flex flex-col items-center text-center gap-1.5 ${
                    idx === 6 ? 'col-span-3 sm:col-span-2' : ''
                  } ${
                    isTodayTarget
                      ? 'bg-emerald-950/60 border-emerald-400'
                      : alreadyClaimedInCycle
                        ? 'bg-slate-900/45 border-slate-800 opacity-65'
                        : 'bg-slate-900/85 border-slate-700/80'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-slate-400">
                    {t(lang, 'day')} {reward.day}
                  </span>

                  <div className="flex items-center gap-1.5 text-amber-300 font-mono-num font-bold text-sm tabular-nums">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />+{reward.coins}
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-slate-200">
                    <PowerUpIconSvg id={reward.powerUp} className="w-3.5 h-3.5" />
                    <span>
                      ×{reward.amount}{' '}
                      {puMeta ? (lang === 'tr' ? puMeta.nameTr : puMeta.name) : ''}
                    </span>
                  </div>

                  {alreadyClaimedInCycle && (
                    <Check className="w-4 h-4 text-emerald-400" aria-label={t(lang, 'claimed')} />
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!canClaim}
            onClick={onClaim}
            className="mt-5 w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-base cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            {canClaim ? t(lang, 'claim') : t(lang, 'claimed')}
          </button>
        </div>
      </div>
    </div>
  );
}
