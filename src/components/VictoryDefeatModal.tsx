import { useRef, useState } from 'react';
import {
  ArrowRight,
  Coins,
  Globe2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { adManager } from '../monetization/AdManager';
import { soundEngine } from '../audio/SoundEngine';
import { nativeBridge } from '../platform/nativeBridge';
import type { LanguageCode, RunOutcome } from '../types/game';

interface VictoryDefeatModalProps {
  outcome: RunOutcome;
  lang: LanguageCode;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onOpenWorldMap: () => void;
  onExtraShotsGranted: () => void;
}

export function VictoryDefeatModal({
  outcome,
  lang,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onOpenWorldMap,
  onExtraShotsGranted,
}: VictoryDefeatModalProps) {
  const [loadingAd, setLoadingAd] = useState(false);
  const [adFailed, setAdFailed] = useState(false);
  const adBusyRef = useRef(false);
  const rewardGrantedRef = useRef(false);
  const [sharedCopied, setSharedCopied] = useState(false);

  const handleShareScore = async () => {
    const label = lang === 'tr' ? outcome.levelNameTr : outcome.levelName;
    const text =
      lang === 'tr'
        ? `ORBIT POP — ${label} bölümünde ${outcome.score} puan (${outcome.stars}★, ×${Math.max(1, outcome.maxCombo)} kombo)!`
        : `ORBIT POP — Scored ${outcome.score} (${outcome.stars}★, ×${Math.max(1, outcome.maxCombo)} combo) on ${label}!`;
    const res = await nativeBridge.shareContent({
      title: 'ORBIT POP',
      text,
      url: typeof window !== 'undefined' ? window.location.origin : '',
    });
    if (res === 'copied') {
      setSharedCopied(true);
      window.setTimeout(() => setSharedCopied(false), 2000);
    }
  };

  const handleRewardedAd = async () => {
    // Ref: React state güncellenmeden gelen çift dokunuşları da engeller.
    if (adBusyRef.current || rewardGrantedRef.current) return;
    adBusyRef.current = true;
    setLoadingAd(true);
    setAdFailed(false);
    soundEngine.suspendForBackground();
    try {
      const res = await adManager.showRewardedAd();
      if (res.rewarded && !rewardGrantedRef.current) {
        rewardGrantedRef.current = true;
        onExtraShotsGranted();
      } else if (!res.rewarded) {
        setAdFailed(true);
      }
    } finally {
      soundEngine.resumeFromBackground(false);
      adBusyRef.current = false;
      setLoadingAd(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center orbit-modal-backdrop bg-[#040711]/88"
      role="dialog"
      aria-modal="true"
      aria-label={outcome.victory ? t(lang, 'victory') : t(lang, 'defeat')}
    >
      <div className="animate-modal-pop w-full max-w-md orbit-modal-panel overflow-y-auto orbit-scroll rounded-2xl bg-[#0B1124] border border-slate-700/80 p-5 sm:p-6 shadow-2xl">
        {/* Title & Stars */}
        <div className="text-center">
          <div className="text-xs text-slate-400 font-medium">
            {outcome.mode === 'challenge'
              ? t(lang, 'challenges')
              : `${t(lang, 'level')} ${outcome.levelId}`}{' '}
            · {lang === 'tr' ? outcome.levelNameTr : outcome.levelName}
          </div>

          <h2
            className={`font-display font-extrabold text-3xl mt-1 ${
              outcome.victory ? 'text-white' : 'text-rose-200'
            }`}
          >
            {outcome.victory ? t(lang, 'victory') : t(lang, 'defeat')}
          </h2>

          {outcome.victory && (
            <div className="flex items-center justify-center gap-2.5 my-4">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-10 h-10 transition-transform ${
                    outcome.stars >= idx
                      ? 'text-amber-400 fill-amber-400 scale-105 drop-shadow-[0_0_14px_rgba(251,191,36,0.45)]'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          )}

          {outcome.leveledUp && (
            <div className="mt-2 mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {t(lang, 'levelUpBanner')} Lv.{outcome.newPlayerLevel}
              </span>
            </div>
          )}
        </div>

        {/* Mastery Metrics Grid */}
        <div className="grid grid-cols-2 gap-2.5 my-4">
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[11px] text-slate-400">{t(lang, 'score')}</div>
            <div className="font-mono-num font-bold text-xl text-white tabular-nums">
              {outcome.score}
            </div>
            <div className="text-[11px] text-slate-500 font-mono-num tabular-nums">
              {t(lang, 'best')}: {outcome.bestScore}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[11px] text-slate-400">{t(lang, 'coinsEarned')}</div>
            <div className="font-mono-num font-bold text-xl text-amber-300 flex items-center gap-1.5 tabular-nums">
              <Coins className="w-4 h-4" aria-hidden="true" />+{outcome.coinsEarned}
            </div>
            <div className="text-[11px] text-cyan-300 font-mono-num tabular-nums">
              +{outcome.xpEarned} {t(lang, 'xpEarned')}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[11px] text-slate-400">{t(lang, 'maxCombo')}</div>
            <div className="font-mono-num font-bold text-lg text-white tabular-nums">
              ×{Math.max(1, outcome.maxCombo)}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <div className="text-[11px] text-slate-400">{t(lang, 'accuracy')}</div>
            <div className="font-mono-num font-bold text-lg text-emerald-300 tabular-nums">
              {outcome.accuracyPercent}%
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5 mt-4">
          {outcome.victory && hasNextLevel ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t(lang, 'nextLevel')}</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          ) : null}

          {!outcome.victory && !outcome.extraShotAdUsed && adManager.isRewardedAvailable() && (
            <>
            <button
              type="button"
              disabled={loadingAd}
              onClick={handleRewardedAd}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
              <span>
                {loadingAd ? t(lang, 'adLoading') : t(lang, 'watchAdShots')}
              </span>
            </button>
              {adFailed && (
                <p className="text-center text-xs text-amber-300" role="status">
                  {t(lang, 'adNotAvailable')}
                </p>
              )}
            </>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-start={!outcome.victory || !hasNextLevel ? 'true' : undefined}
              onClick={onReplay}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>{outcome.victory ? t(lang, 'replay') : t(lang, 'tryAgain')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenWorldMap}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Globe2 className="w-4 h-4 text-violet-400" aria-hidden="true" />
              <span>{t(lang, 'levelMap')}</span>
            </button>
          </div>

          {outcome.victory && (
            <button
              type="button"
              onClick={() => void handleShareScore()}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>{sharedCopied ? t(lang, 'shareCopied') : t(lang, 'shareScore')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
