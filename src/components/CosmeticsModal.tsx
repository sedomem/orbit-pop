import { useState } from 'react';
import { Check } from 'lucide-react';
import { COSMETICS_CATALOG } from '../config/constants';
import { t } from '../i18n/translations';
import { getTotalStars } from '../persistence/saveManager';
import { COLOR_ORDER } from '../game/art';
import type { BubbleStyleId, LauncherSkinId, SaveDataV2 } from '../types/game';
import { ColorOrb, LauncherImage } from './OrbImage';
import { CoinPill, Icon, Sheet, Tabs } from './Sheet';

interface CosmeticsModalProps {
  save: SaveDataV2;
  onUnlockOrEquip: (id: LauncherSkinId | BubbleStyleId) => void;
  onClose: () => void;
}

export function CosmeticsModal({
  save,
  onUnlockOrEquip,
  onClose,
}: CosmeticsModalProps) {
  const lang = save.settings.language;
  const [tab, setTab] = useState<'launcher' | 'bubble'>('launcher');
  const totalStars = getTotalStars(save);

  const items = COSMETICS_CATALOG.filter((c) => c.category === tab);

  return (
    <Sheet
      title={t(lang, 'cosmeticsTitle')}
      icon="palette"
      closeLabel={t(lang, 'close')}
      onClose={onClose}
      header={<CoinPill coins={save.coins} />}
      strip={<Tabs value={tab} onChange={setTab} items={[['launcher', t(lang, 'launchersTab')], ['bubble', t(lang, 'bubblesTab')]]} />}
    >
      <div className="grid grid-cols-2 gap-3">
        {items.map((item) => {
          const unlocked = save.unlockedCosmetics.includes(item.id);
          const equipped = save.equippedLauncher === item.id || save.equippedBubbleStyle === item.id;
          const starsMet = !item.unlockStars || totalStars >= item.unlockStars;
          return (
            <div key={item.id} className={`cell !gap-2 !p-3 ${equipped ? 'cell-today' : ''}`}>
              <div className="h-24 flex items-center justify-center">
                {item.category === 'launcher' ? (
                  <LauncherImage id={item.id as LauncherSkinId} className="w-24 h-24" />
                ) : (
                  <div className="grid grid-cols-3">
                    {COLOR_ORDER.map((c) => (
                      <ColorOrb key={c} color={c} style={item.id as BubbleStyleId} className="w-12 h-12" />
                    ))}
                  </div>
                )}
              </div>
              <h3 className="title-text text-lg leading-tight text-center">{lang === 'tr' ? item.nameTr : item.name}</h3>
              {equipped ? (
                <span className="min-h-[44px] inline-flex items-center gap-1.5 font-extrabold text-[#7DFFA8]">
                  <Check className="w-5 h-5" strokeWidth={4} aria-hidden="true" />
                  {t(lang, 'equipped')}
                </span>
              ) : unlocked ? (
                <button type="button" onClick={() => onUnlockOrEquip(item.id)} className="btn btn-blue btn-sm w-full">
                  {t(lang, 'equip')}
                </button>
              ) : starsMet ? (
                <button type="button" disabled={save.coins < item.costCoins} onClick={() => onUnlockOrEquip(item.id)} className="btn btn-gold btn-sm w-full">
                  <Icon name="coin" className="w-5 h-5" />
                  {item.costCoins}
                </button>
              ) : (
                <span className="min-h-[44px] inline-flex items-center gap-1.5 num text-base" aria-label={t(lang, 'starsRequired')}>
                  <Icon name="lock" className="w-6 h-6" />
                  <Icon name="star" className="w-5 h-5" />
                  {totalStars}/{item.unlockStars}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
