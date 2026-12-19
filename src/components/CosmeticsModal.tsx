import { useState } from 'react';
import { Check, Coins, Lock, Palette, Star, X } from 'lucide-react';
import { COSMETICS_CATALOG } from '../config/constants';
import { t } from '../i18n/translations';
import { getTotalStars } from '../persistence/saveManager';
import type { BubbleStyleId, LauncherSkinId, SaveDataV2 } from '../types/game';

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'cosmeticsTitle')}
    >
      <div className="animate-modal-pop w-full max-w-xl orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-violet-400" aria-hidden="true" />
            <div>
              <h2 className="font-display font-bold text-xl text-white">
                {t(lang, 'cosmeticsTitle')}
              </h2>
              <p className="text-xs text-slate-400">{t(lang, 'cosmeticsSubtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-sm font-mono-num font-bold text-amber-300 tabular-nums">
              <Coins className="w-4 h-4" aria-hidden="true" />
              {save.coins}
            </span>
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

        <div className="grid grid-cols-2 gap-2 p-3 bg-[#080D1C] border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => setTab('launcher')}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'launcher'
                ? 'bg-violet-500 text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            {t(lang, 'launchersTab')}
          </button>
          <button
            type="button"
            onClick={() => setTab('bubble')}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'bubble'
                ? 'bg-violet-500 text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            {t(lang, 'bubblesTab')}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto orbit-scroll p-4 sm:p-5 space-y-3">
          {items.map((item) => {
            const unlocked = save.unlockedCosmetics.includes(item.id);
            const equipped =
              save.equippedLauncher === item.id || save.equippedBubbleStyle === item.id;
            const starsMet = !item.unlockStars || totalStars >= item.unlockStars;
            const canAfford = save.coins >= item.costCoins;

            return (
              <div
                key={item.id}
                className="rounded-xl bg-slate-900/85 border border-slate-700/80 p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-full shrink-0 border-2 border-slate-950 shadow-inner"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, #ffffff, ${item.primaryColor} 45%, ${item.accentColor} 100%)`,
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-white truncate">
                      {lang === 'tr' ? item.nameTr : item.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {lang === 'tr' ? item.descriptionTr : item.description}
                    </p>
                    {item.unlockStars && !unlocked && (
                      <div className="flex items-center gap-1 text-[11px] text-amber-300 mt-1 tabular-nums">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <span>
                          {t(lang, 'starsRequired')}: {totalStars}/{item.unlockStars}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {equipped ? (
                  <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    {t(lang, 'equipped')}
                  </span>
                ) : unlocked ? (
                  <button
                    type="button"
                    onClick={() => onUnlockOrEquip(item.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {t(lang, 'equip')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!starsMet || !canAfford}
                    onClick={() => onUnlockOrEquip(item.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
                  >
                    {!starsMet ? (
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{item.costCoins}</span>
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
