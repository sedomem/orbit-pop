import { Check } from 'lucide-react';
import { DAILY_REWARDS } from '../config/constants';
import { t } from '../i18n/translations';
import { canClaimDailyReward } from '../persistence/saveManager';
import type { SaveDataV2 } from '../types/game';
import { PowerUpOrb } from './OrbImage';
import { Icon, Sheet } from './Sheet';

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
    <Sheet title={t(lang, 'dailyTitle')} subtitle={t(lang, 'dailySubtitle')} icon="gift" closeLabel={t(lang, 'close')} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2.5">
        {DAILY_REWARDS.map((reward, idx) => {
          const done = idx < currentCycleIndex;
          const today = canClaim && idx === currentCycleIndex;
          return (
            <div key={reward.day} className={`cell relative !gap-1.5 ${idx === 6 ? 'col-span-3 !flex-row !justify-center !gap-6' : ''} ${today ? 'cell-today' : ''} ${done ? 'opacity-55' : ''}`}>
              <span className="text-[13px] font-extrabold text-violet-100">
                {t(lang, 'day')} {reward.day}
              </span>
              <PowerUpOrb id={reward.powerUp} className={idx === 6 ? 'w-20 h-20' : 'w-14 h-14'} />
              <span className="num text-base inline-flex items-center gap-1">
                <Icon name="coin" className="w-5 h-5" />
                {reward.coins}
              </span>
              {reward.amount > 1 && <span className="badge !top-1 !right-1">×{reward.amount}</span>}
              {done && <Check className="absolute inset-0 m-auto w-14 h-14 text-[#4CFF8A]" strokeWidth={4} aria-label={t(lang, 'claimed')} />}
            </div>
          );
        })}
      </div>
      <button type="button" disabled={!canClaim} onClick={onClaim} className="btn btn-green w-full min-h-[60px] mt-4 text-xl">
        {canClaim ? t(lang, 'claim') : t(lang, 'comeTomorrow')}
      </button>
    </Sheet>
  );
}
