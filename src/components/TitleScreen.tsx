import { useEffect, useRef } from 'react';
import {
  Award,
  Coins,
  Flame,
  Gift,
  Globe2,
  Palette,
  Play,
  Settings,
  ShieldCheck,
  Star,
  Trophy,
} from 'lucide-react';
import { TITLE_BACKDROP_URL } from '../config/constants';
import { t } from '../i18n/translations';
import {
  canClaimDailyReward,
  getTotalStars,
  getUnclaimedAchievementsCount,
} from '../persistence/saveManager';
import type { SaveDataV2, ScreenOverlay } from '../types/game';
import { CosmicScene3D } from './CosmicScene3D';
import { OrbitLogoSvg } from './OrbitLogoSvg';

interface TitleScreenProps {
  save: SaveDataV2;
  paused?: boolean;
  onStartCampaignLevel: (levelId: number) => void;
  onOpenOverlay: (overlay: ScreenOverlay) => void;
  onAnswerConsent: (personalizedAds: boolean) => void;
}

export function TitleScreen({
  save,
  paused = false,
  onStartCampaignLevel,
  onOpenOverlay,
  onAnswerConsent,
}: TitleScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lang = save.settings.language;
  const totalStars = getTotalStars(save);
  const currentWorldId = Math.min(5, Math.ceil(save.highestUnlockedLevel / 20));
  const dailyAvailable = canClaimDailyReward(save);
  const unclaimedTrophies = getUnclaimedAchievementsCount(save);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const orbs = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: 0.32 + ((i * 53) % 62) / 100,
      r: 7 + (i % 4) * 5,
      speed: 0.008 + (i % 5) * 0.004,
      phase: i * 0.9,
      color: ['#38BDF8', '#F43F5E', '#10B981', '#F59E0B', '#A855F7'][i % 5],
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    let time = 0;

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!prefersReducedMotion) time += dt;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const orb of orbs) {
        const px = orb.x * canvas.width + Math.sin(time * 0.7 + orb.phase) * 18;
        const py =
          ((orb.y - time * orb.speed) % 1.1 + 1.1) % 1.1 * canvas.height;
        const grad = ctx.createRadialGradient(
          px - orb.r * 0.3,
          py - orb.r * 0.3,
          orb.r * 0.15,
          px,
          py,
          orb.r,
        );
        grad.addColorStop(0, 'rgba(255,255,255,0.65)');
        grad.addColorStop(0.5, orb.color);
        grad.addColorStop(1, 'rgba(7,11,25,0.1)');

        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(px, py, orb.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReducedMotion && !paused) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [paused]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#070B19] flex flex-col justify-between select-none">
      {/* Illustrated Key-Art Backdrop with Resilient Fallback */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#070B19] via-[#0B1530] to-[#070B19]">
        <img
          src={TITLE_BACKDROP_URL}
          alt="Orbital Observatory Backdrop"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-[50%_62%] opacity-85"
          style={{
            maskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.45) 20%, rgba(0,0,0,1) 46%, rgba(0,0,0,1) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.45) 20%, rgba(0,0,0,1) 46%, rgba(0,0,0,1) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,11,25,0.86) 0%, rgba(7,11,25,0.32) 48%, rgba(7,11,25,0.92) 100%)',
          }}
        />
      </div>

      {/* Real-Time Three.js 3D Orbital Core & Starfield */}
      <CosmicScene3D
        worldId={currentWorldId}
        paused={paused}
        layoutMode="title"
      />

      {/* Live Ambient Floating Orbs */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Perimeter Status Strip */}
      <div
        className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-3 sm:pt-4"
        style={{
          paddingTop: 'calc(var(--safe-top) + 12px)',
          paddingLeft: 'max(16px, calc(var(--safe-left) + 12px))',
          paddingRight: 'max(16px, calc(var(--safe-right) + 12px))',
        }}
      >
        <div className="flex items-center gap-4 text-sm font-medium text-slate-200 tabular-nums">
          <span className="flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" aria-hidden="true" />
            <span className="font-mono-num font-bold">{totalStars}</span>
            <span className="text-slate-400 text-xs">/ 300</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono-num font-bold">{save.coins}</span>
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-xs text-slate-300 hidden sm:inline tabular-nums">
            Lv.{save.playerLevel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenOverlay('settings')}
          aria-label={t(lang, 'settings')}
          className="h-11 w-11 rounded-xl bg-slate-900/85 border border-slate-700/70 text-slate-200 hover:text-white hover:border-cyan-400/60 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Center Negative-Space Title Lockup + Primary CTA */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pb-3 sm:pb-6 min-h-0">
        <div className="animate-float-slow mb-4 sm:mb-8 flex justify-center w-full">
          <OrbitLogoSvg />
        </div>

        <div className="flex flex-col items-center gap-3 w-full max-w-xs">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartCampaignLevel(save.highestUnlockedLevel)}
            className="w-full min-h-[54px] px-8 py-3.5 rounded-2xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display font-bold text-lg tracking-wide shadow-[0_10px_30px_rgba(34,211,238,0.35)] flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-slate-950" aria-hidden="true" />
            <span>
              {t(lang, 'continueLevel')} {save.highestUnlockedLevel}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => onOpenOverlay('worlds')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>{t(lang, 'worlds')}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenOverlay('challenges')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>{t(lang, 'challenges')}</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Dock + Control Hint Line */}
      <div
        className="relative z-10 flex flex-col items-center gap-2.5 sm:gap-3 px-4 pb-3 sm:pb-4"
        style={{
          paddingBottom: 'calc(var(--safe-bottom) + 12px)',
          paddingLeft: 'max(16px, calc(var(--safe-left) + 12px))',
          paddingRight: 'max(16px, calc(var(--safe-right) + 12px))',
        }}
      >
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-2.5 w-full max-w-xs sm:max-w-none">
          <button
            type="button"
            onClick={() => onOpenOverlay('daily')}
            className={`min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              dailyAvailable
                ? 'border-emerald-400/75 text-emerald-200'
                : 'border-slate-700/75 text-slate-200'
            }`}
          >
            <Gift className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>{t(lang, 'daily')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenOverlay('cosmetics')}
            className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/75 text-slate-200 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-4 h-4 text-violet-400" aria-hidden="true" />
            <span>{t(lang, 'workshop')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenOverlay('achievements')}
            className="relative min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/75 text-slate-200 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span>{t(lang, 'achievements')}</span>
            {unclaimedTrophies > 0 && (
              <span className="text-[11px] font-mono-num font-bold text-amber-300">
                ({unclaimedTrophies})
              </span>
            )}
          </button>
        </div>

        <p className="text-[11px] sm:text-xs text-slate-400 text-center tracking-wide">
          <span className="sm:hidden">{t(lang, 'tapToShootHint')}</span>
          <span className="hidden sm:inline">{t(lang, 'controlHint')}</span>
        </p>

        {!save.settings.privacyConsentAnswered && (
          <div
            role="region"
            aria-label={t(lang, 'consentTitle')}
            className="w-full max-w-2xl rounded-xl bg-[#0B1124]/95 border border-cyan-500/40 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shadow-xl"
          >
            <div className="flex items-start gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                {t(lang, 'consentBody')}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenOverlay('legal')}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-medium cursor-pointer"
              >
                {t(lang, 'privacyTerms')}
              </button>
              <button
                type="button"
                onClick={() => onAnswerConsent(false)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] font-medium cursor-pointer"
              >
                {t(lang, 'essentialOnly')}
              </button>
              <button
                type="button"
                onClick={() => onAnswerConsent(true)}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                {t(lang, 'acceptAll')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
