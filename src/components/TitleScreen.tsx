import { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { artUrl, img, preloadGameArt } from '../game/art';
import { t } from '../i18n/translations';
import { canClaimDailyReward, getTotalStars, getUnclaimedAchievementsCount } from '../persistence/saveManager';
import type { SaveDataV2, ScreenOverlay } from '../types/game';
import { Backdrop } from './Backdrop';
import { CoinPill, Icon } from './Sheet';

interface TitleScreenProps {
  save: SaveDataV2;
  paused?: boolean;
  onStartCampaignLevel: (levelId: number) => void;
  onOpenOverlay: (overlay: ScreenOverlay) => void;
  onAnswerConsent: (personalizedAds: boolean) => void;
}

export function TitleScreen({ save, paused = false, onStartCampaignLevel, onOpenOverlay, onAnswerConsent }: TitleScreenProps) {
  const lang = save.settings.language;
  const trophies = getUnclaimedAchievementsCount(save);
  // Oyna'ya basınca boş sahne görünmesin: sıradaki dünyanın görselleri burada hazırlanır
  const world = Math.min(5, Math.ceil(save.highestUnlockedLevel / 20));
  useEffect(() => {
    const id = window.setTimeout(() => {
      preloadGameArt(world, save.equippedBubbleStyle);
      img(`bg${world}`);
      img(`depth${world}`);
    }, 400);
    return () => window.clearTimeout(id);
  }, [world, save.equippedBubbleStyle]);
  const asking = !save.settings.privacyConsentAnswered;
  const tiles: Array<[ScreenOverlay, string, string, string | null]> = [
    ['worlds', 'map', t(lang, 'worlds'), null],
    ['challenges', 'flame', t(lang, 'challengesShort'), null],
    ['daily', 'gift', t(lang, 'dailyShort'), canClaimDailyReward(save) ? '!' : null],
    ['cosmetics', 'palette', t(lang, 'workshop'), null],
    ['achievements', 'cup', t(lang, 'achievements'), trophies ? String(trophies) : null],
  ];

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      <Backdrop world={0} paused={paused} />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#1A0A4A] via-[#1A0A4A]/70 to-transparent" />

      <div className="relative z-10 h-full max-w-[520px] mx-auto flex flex-col safe-pad">
        <div className="flex items-center gap-2">
          <span className="pill">
            <Icon name="star" className="w-6 h-6 -ml-1" />
            {getTotalStars(save)}
            <span className="text-white/60 text-sm">/300</span>
          </span>
          <CoinPill coins={save.coins} />
          <button type="button" onClick={() => onOpenOverlay('settings')} aria-label={t(lang, 'settings')} className="ml-auto w-12 h-12 active:scale-90 transition-transform">
            <Icon name="gear" className="w-12 h-12 drop-shadow-[0_4px_6px_rgba(10,0,50,.6)]" />
          </button>
        </div>

        <h1 className="flex-1 min-h-0 flex items-center justify-center py-3">
          <img src={artUrl('logo')} alt="ORBIT POP" draggable={false} className="animate-logo max-h-full w-[88%] max-w-[420px] object-contain drop-shadow-[0_16px_24px_rgba(20,0,70,.55)]" />
        </h1>

        <div className="flex flex-col items-center gap-5 pb-1">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartCampaignLevel(save.highestUnlockedLevel)}
            className="btn btn-gold animate-breathe w-[78%] min-h-[78px] rounded-[28px] flex-col !gap-0"
          >
            <span className="text-4xl leading-none">{t(lang, 'play')}</span>
            <span className="text-base leading-tight opacity-90">
              {t(lang, 'level')} {save.highestUnlockedLevel}
            </span>
          </button>

          <nav className="grid grid-cols-5 gap-2 w-full">
            {tiles.map(([id, icon, label, badge]) => (
              <button key={id} type="button" onClick={() => onOpenOverlay(id)} className="dock-tile">
                <Icon name={icon} className="w-11 h-11" />
                <span className="text-[11px] leading-tight text-center">{label}</span>
                {badge && <span className="badge">{badge}</span>}
              </button>
            ))}
          </nav>

          {asking && (
            <div role="region" aria-label={t(lang, 'consentTitle')} className="panel w-full p-3.5">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-[13px] text-violet-50 leading-snug">{t(lang, 'consentBody')}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3">
                <button type="button" onClick={() => onOpenOverlay('legal')} className="btn btn-dark btn-sm">{t(lang, 'privacyTerms')}</button>
                <button type="button" onClick={() => onAnswerConsent(false)} className="btn btn-blue btn-sm">{t(lang, 'essentialOnly')}</button>
                <button type="button" onClick={() => onAnswerConsent(true)} className="btn btn-blue btn-sm">{t(lang, 'acceptAll')}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
