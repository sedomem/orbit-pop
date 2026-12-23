import { t } from '../i18n/translations';
import { CHALLENGE_LEVELS } from '../levels/campaignLevels';
import { artUrl } from '../game/art';
import type { SaveDataV2 } from '../types/game';
import { Icon, Sheet, Stars } from './Sheet';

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
    <Sheet title={t(lang, 'challengesTitle')} subtitle={t(lang, 'challengesSubtitle')} icon="flame" closeLabel={t(lang, 'close')} onClose={onClose}>
      <div className="space-y-3">
        {CHALLENGE_LEVELS.map((ch) => {
          const unlocked = save.highestUnlockedLevel >= ch.unlockCampaignLevel;
          const prog = save.challengeProgress[ch.id];
          return (
            <article key={ch.id} className="relative overflow-hidden rounded-2xl border-2 border-white/15">
              <img src={artUrl(`bg${ch.worldId}_s`)} alt="" loading="lazy" className={`absolute inset-0 w-full h-full object-cover ${unlocked ? '' : 'grayscale brightness-50'}`} />
              <div className="absolute inset-0 bg-gradient-to-r from-[#160A48]/95 via-[#160A48]/75 to-[#160A48]/35" />
              <div className="relative flex items-center gap-3 p-3.5">
                <div className="flex-1 min-w-0">
                  <h3 className="title-text text-xl leading-tight">{lang === 'tr' ? ch.nameTr : ch.name}</h3>
                  <p className="text-[13px] text-violet-100 leading-snug">{lang === 'tr' ? ch.ruleSummaryTr : ch.ruleSummary}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <Stars n={prog?.stars ?? 0} className="w-6 h-6" />
                    <span className="num text-base inline-flex items-center gap-1">
                      <Icon name="coin" className="w-5 h-5" />+{ch.rewardCoins}
                    </span>
                  </div>
                </div>
                {unlocked ? (
                  <button type="button" onClick={() => onSelectChallenge(ch.id)} className="btn btn-gold min-h-[52px] px-5 text-lg">
                    {t(lang, 'play')}
                  </button>
                ) : (
                  <div className="flex flex-col items-center text-[12px] font-extrabold text-violet-100">
                    <Icon name="lock" className="w-9 h-9" />
                    {t(lang, 'level')} {ch.unlockCampaignLevel}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </Sheet>
  );
}
