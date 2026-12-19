import { useState } from 'react';
import { Lock, Star, X } from 'lucide-react';
import { WORLDS } from '../config/constants';
import { t } from '../i18n/translations';
import { CAMPAIGN_LEVELS } from '../levels/campaignLevels';
import type { SaveDataV2 } from '../types/game';

interface WorldMapModalProps {
  save: SaveDataV2;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

export function WorldMapModal({ save, onSelectLevel, onClose }: WorldMapModalProps) {
  const lang = save.settings.language;
  const currentWorld = Math.min(5, Math.ceil(save.highestUnlockedLevel / 20));
  const [selectedWorldId, setSelectedWorldId] = useState<number>(currentWorld);

  const world = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];
  const worldLevels = CAMPAIGN_LEVELS.filter((l) => l.worldId === selectedWorldId);

  const worldStars = worldLevels.reduce(
    (sum, lvl) => sum + (save.levelProgress[lvl.id]?.stars ?? 0),
    0,
  );
  const totalCampaignStars = CAMPAIGN_LEVELS.reduce(
    (sum, lvl) => sum + (save.levelProgress[lvl.id]?.stars ?? 0),
    0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/90"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'levelMap')}
    >
      <div className="animate-modal-pop w-full max-w-3xl orbit-modal-panel flex flex-col rounded-2xl bg-[#0B1124] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 gap-3">
          <div>
            <h2 className="font-display font-bold text-xl text-white">
              {t(lang, 'levelMap')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {lang === 'tr' ? world.subtitleTr : world.subtitle} ·{' '}
              <span className="font-mono-num text-amber-300">{worldStars} / 60 ★</span>
              <span className="text-slate-500 ml-2">({totalCampaignStars} / 300 ★)</span>
            </p>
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

        {/* 5-World Selector Strip */}
        <div className="flex overflow-x-auto orbit-scroll sm:grid sm:grid-cols-5 gap-2 p-3 bg-[#080D1C] border-b border-slate-800/80">
          {WORLDS.map((w) => {
            const active = w.id === selectedWorldId;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWorldId(w.id)}
                className={`shrink-0 min-h-[46px] px-3 py-1.5 rounded-xl text-left transition-colors cursor-pointer border ${
                  active
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                    : 'bg-slate-900/90 text-slate-200 hover:text-white border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold truncate">
                    {w.id}. {lang === 'tr' ? w.nameTr : w.name}
                  </span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? '#0F172A' : w.accentHex }}
                    aria-hidden="true"
                  />
                </div>
                <div
                  className={`text-[10px] font-mono-num tabular-nums ${
                    active ? 'text-slate-900 font-semibold' : 'text-slate-400'
                  }`}
                >
                  Lv.{w.levelRange[0]}–{w.levelRange[1]}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected World Artwork Banner */}
        <div className="relative h-20 sm:h-24 shrink-0 overflow-hidden border-b border-slate-800/80">
          <img
            src={world.backdropUrl}
            alt={lang === 'tr' ? world.nameTr : world.name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-75"
          />
          <div
            className="absolute inset-0 flex items-center justify-between px-5"
            style={{
              background:
                'linear-gradient(90deg, rgba(7,11,25,0.9) 0%, rgba(7,11,25,0.45) 60%, rgba(7,11,25,0.8) 100%)',
            }}
          >
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider text-slate-300">
                {t(lang, 'world')} {world.id} / 5
              </div>
              <div className="font-display font-bold text-lg text-white">
                {lang === 'tr' ? world.nameTr : world.name}
              </div>
            </div>
            <div className="text-right font-mono-num tabular-nums">
              <div className="text-sm font-bold text-amber-300">{worldStars} / 60 ★</div>
              <div className="text-[11px] text-slate-300">
                Lv.{world.levelRange[0]}–{world.levelRange[1]}
              </div>
            </div>
          </div>
        </div>

        {/* 20-Level Grid */}
        <div className="flex-1 overflow-y-auto orbit-scroll p-4 sm:p-5">
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
            {worldLevels.map((lvl) => {
              const unlocked = lvl.id <= save.highestUnlockedLevel;
              const prog = save.levelProgress[lvl.id];
              const stars = prog?.stars ?? 0;
              const isCurrent = lvl.id === save.highestUnlockedLevel;

              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvl.id)}
                  aria-label={`${t(lang, 'level')} ${lvl.id}${unlocked ? '' : ` (${t(lang, 'locked')})`}`}
                  className={`min-h-[68px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 transition-all ${
                    !unlocked
                      ? 'bg-slate-900/45 border-slate-800/60 text-slate-600 cursor-not-allowed'
                      : isCurrent
                        ? 'bg-cyan-950/60 border-cyan-400 text-white hover:bg-cyan-900/70 cursor-pointer shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                        : 'bg-slate-900/85 border-slate-700/80 text-slate-100 hover:border-cyan-400/70 cursor-pointer'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <span className="font-mono-num font-bold text-base tabular-nums">
                        {lvl.id}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              stars >= s
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-slate-600" aria-hidden="true" />
                      <span className="font-mono-num text-xs text-slate-600 tabular-nums">
                        {lvl.id}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
