import { Check } from 'lucide-react';
import { ACHIEVEMENTS } from '../config/constants';
import { t } from '../i18n/translations';
import { getAchievementProgress } from '../persistence/saveManager';
import type { SaveDataV2 } from '../types/game';
import { Icon, Sheet } from './Sheet';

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
    <Sheet title={t(lang, 'achievementsTitle')} icon="cup" closeLabel={t(lang, 'close')} onClose={onClose}>
      <div className="space-y-2.5">
        {ACHIEVEMENTS.map((ach) => {
          const current = Math.min(getAchievementProgress(save, ach.metric), ach.target);
          const claimed = save.claimedAchievements.includes(ach.id);
          const ready = current >= ach.target && !claimed;
          return (
            <div key={ach.id} className={`cell !flex-row !items-center !gap-3 !p-3 ${ready ? 'cell-today' : ''}`}>
              <div className="flex-1 min-w-0">
                <h3 className="title-text text-lg leading-tight">{lang === 'tr' ? ach.titleTr : ach.title}</h3>
                <p className="text-[13px] text-violet-100/90 leading-snug">{lang === 'tr' ? ach.descriptionTr : ach.description}</p>
                <div className="relative h-4 mt-1.5 rounded-full bg-black/45 overflow-hidden">
                  <div className="absolute inset-y-0 left-0 star-bar rounded-full" style={{ width: `${(current / ach.target) * 100}%` }} />
                  <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white [text-shadow:0_1px_2px_#000]">
                    {current}/{ach.target}
                  </span>
                </div>
              </div>
              {claimed ? (
                <Check className="w-9 h-9 text-[#4CFF8A] shrink-0" strokeWidth={4} aria-label={t(lang, 'claimed')} />
              ) : (
                <button type="button" disabled={!ready} onClick={() => onClaimAchievement(ach.id)} className="btn btn-gold btn-sm shrink-0">
                  <Icon name="coin" className="w-5 h-5" />
                  {ach.rewardCoins}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
