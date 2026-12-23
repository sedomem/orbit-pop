import { useEffect, useRef, useState } from 'react';
import { Share2 } from 'lucide-react';
import { t } from '../i18n/translations';
import { adManager } from '../monetization/AdManager';
import { soundEngine } from '../audio/SoundEngine';
import { nativeBridge } from '../platform/nativeBridge';
import type { LanguageCode, RunOutcome } from '../types/game';
import { PowerUpOrb } from './OrbImage';
import { Icon } from './Sheet';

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
      soundEngine.resumeFromBackground();
      adBusyRef.current = false;
      setLoadingAd(false);
    }
  };

  const [shown, setShown] = useState(0);
  const [count, setCount] = useState(0);
  // Yıldızlar sırayla konar, puan sayarak artar
  useEffect(() => {
    const timers = Array.from({ length: outcome.stars }, (_, i) =>
      window.setTimeout(() => {
        setShown(i + 1);
        soundEngine.play('star', 1, 1 + i * 0.12);
      }, 380 + i * 330),
    );
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const q = Math.min(1, (now - t0) / 1100);
      setCount(Math.round(outcome.score * (1 - (1 - q) ** 3)));
      if (q < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(raf);
    };
  }, [outcome]);

  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const win = outcome.victory;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center orbit-modal-backdrop" role="dialog" aria-modal="true" aria-label={win ? t(lang, 'victory') : t(lang, 'defeat')}>
      {win && <div className="rays" aria-hidden="true" />}
      <div className="relative w-full max-w-sm animate-modal-pop">
        {win && (
          <div className="flex items-end justify-center -mb-9 relative z-10">
            {[1, 2, 3].map((i) => (
              <span key={i} className={`relative ${i === 2 ? 'w-[124px] h-[124px] -mx-3 mb-3' : 'w-24 h-24'} ${i === 1 ? '-rotate-12' : i === 3 ? 'rotate-12' : ''}`}>
                <Icon name="star_off" className="absolute inset-0 w-full h-full" />
                {shown >= i && <Icon name="star" className="absolute inset-0 w-full h-full animate-star-land drop-shadow-[0_0_22px_rgba(255,205,60,.9)]" />}
              </span>
            ))}
          </div>
        )}
        <div className={`panel px-5 pb-5 text-center ${win ? 'pt-12' : 'pt-6'}`}>
          <p className="text-sm font-extrabold text-violet-200">
            {outcome.mode === 'challenge' ? t(lang, 'challenges') : `${t(lang, 'level')} ${outcome.levelId}`} · {lang === 'tr' ? outcome.levelNameTr : outcome.levelName}
          </p>
          <h2 className="title-text text-[40px] leading-tight">{win ? t(lang, 'victory') : t(lang, 'defeat')}</h2>
          <div className="num text-5xl mt-2">{count.toLocaleString(locale)}</div>
          <p className="text-sm font-bold text-violet-200/80">
            {t(lang, 'best')}: {outcome.bestScore.toLocaleString(locale)}
          </p>
          {outcome.leveledUp && (
            <p className="mt-2 font-extrabold text-cyan-300">
              {t(lang, 'levelUpBanner')} Lv.{outcome.newPlayerLevel}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 my-4">
            <div className="cell">
              <Icon name="coin" className="w-8 h-8" />
              <span className="num text-lg">+{outcome.coinsEarned}</span>
            </div>
            <div className="cell">
              <Icon name="flame" className="w-8 h-8" />
              <span className="num text-lg">x{Math.max(1, outcome.maxCombo)}</span>
            </div>
            <div className="cell">
              <PowerUpOrb id="precision" className="w-8 h-8" />
              <span className="num text-lg">%{outcome.accuracyPercent}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {win && hasNextLevel && (
              <button type="button" data-start="true" onClick={onNextLevel} className="btn btn-green w-full min-h-[62px] text-2xl">
                {t(lang, 'nextLevel')}
              </button>
            )}
            {!win && !outcome.extraShotAdUsed && adManager.isRewardedAvailable() && (
              <>
                <button type="button" disabled={loadingAd} onClick={handleRewardedAd} className="btn btn-green w-full min-h-[62px] text-xl">
                  <Icon name="play" className="w-7 h-7" />
                  {loadingAd ? t(lang, 'adLoading') : t(lang, 'watchAdShots')}
                </button>
                {adFailed && (
                  <p className="text-sm font-bold text-amber-300" role="status">
                    {t(lang, 'adNotAvailable')}
                  </p>
                )}
              </>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" data-start={!win || !hasNextLevel ? 'true' : undefined} onClick={onReplay} className={`btn ${win ? 'btn-blue' : 'btn-gold'} min-h-[52px]`}>
                {win ? t(lang, 'replay') : t(lang, 'tryAgain')}
              </button>
              <button type="button" onClick={onOpenWorldMap} className="btn btn-blue min-h-[52px]">
                {t(lang, 'mapShort')}
              </button>
            </div>
            {win && (
              <button type="button" onClick={() => void handleShareScore()} className="inline-flex items-center gap-2 min-h-[44px] px-4 text-sm font-extrabold text-violet-100">
                <Share2 className="w-4 h-4" aria-hidden="true" />
                {sharedCopied ? t(lang, 'shareCopied') : t(lang, 'shareScore')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
