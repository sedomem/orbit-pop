import { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Pause,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_CONFIG,
  POWERUP_LIST,
  WORLDS,
} from '../config/constants';
import { OrbitGameEngine, type LevelStartConfig } from '../game/OrbitGameEngine';
import { t } from '../i18n/translations';
import type {
  HudSnapshot,
  PowerUpId,
  RunOutcome,
  SaveDataV2,
} from '../types/game';
import { CosmicScene3D, type Scene3DTelemetry } from './CosmicScene3D';
import { PowerUpIconSvg } from './PowerUpIconSvg';

interface GamePlayViewProps {
  levelConfig: LevelStartConfig;
  runNonce: number;
  paused: boolean;
  extraShotsGrantNonce: number;
  save: SaveDataV2;
  onPauseToggle: () => void;
  onRestart: () => void;
  onMuteToggle: () => void;
  onUsePowerUp: (id: Exclude<PowerUpId, 'switch'>, costCoins: number) => boolean;
  onRunFinished: (outcome: Omit<RunOutcome, 'leveledUp' | 'newPlayerLevel' | 'bestScore'>) => void;
  hintText?: string;
}

export function GamePlayView({
  levelConfig,
  runNonce,
  paused,
  extraShotsGrantNonce,
  save,
  onPauseToggle,
  onRestart,
  onMuteToggle,
  onUsePowerUp,
  onRunFinished,
  hintText,
}: GamePlayViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitGameEngine | null>(null);
  const onRunFinishedRef = useRef(onRunFinished);
  onRunFinishedRef.current = onRunFinished;
  const telemetryRef = useRef<Scene3DTelemetry>({
    aimAngle: Math.PI / 2,
    shotImpulse: 0,
    impactTrauma: 0,
    combo: 0,
  });

  const lang = save.settings.language;
  const world = WORLDS.find((w) => w.id === levelConfig.worldId) ?? WORLDS[0];

  const [hud, setHud] = useState<HudSnapshot>({
    mode: levelConfig.mode,
    levelId: levelConfig.levelId,
    challengeId: levelConfig.challengeId,
    levelName: levelConfig.levelName,
    levelNameTr: levelConfig.levelNameTr,
    worldId: levelConfig.worldId,
    score: 0,
    bestScore: levelConfig.bestScore,
    shotsRemaining: levelConfig.shots,
    maxShots: levelConfig.shots,
    combo: 0,
    maxCombo: 0,
    bubblesRemaining: 0,
    starThresholds: levelConfig.starThresholds,
    currentBubble: { color: 'cyan', special: 'normal' },
    nextBubble: { color: 'ruby', special: 'normal' },
    activePrecision: false,
    canSwap: true,
  });

  const [showHint, setShowHint] = useState(Boolean(hintText));
  const [coinNotice, setCoinNotice] = useState<string | null>(null);
  const coinTimerRef = useRef<number | null>(null);
  const triggerPowerUpRef = useRef<(id: Exclude<PowerUpId, 'switch'>, costCoins: number) => void>(
    () => {},
  );

  // Mount engine once
  useEffect(() => {
    const engine = new OrbitGameEngine({
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRunFinished: (outcome) => {
        onRunFinishedRef.current(outcome);
      },
      onTelemetryUpdate: (data) => {
        const tel = telemetryRef.current;
        tel.aimAngle = data.aimAngle;
        tel.combo = data.combo;
        if (data.shotFired) {
          tel.shotImpulse = 1;
        }
        if (data.impactWeight) {
          tel.impactTrauma = Math.min(1, tel.impactTrauma + data.impactWeight);
        }
      },
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    const handleResize = () => engine.resizeCanvas();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.detachCanvas();
      engineRef.current = null;
    };
  }, []);

  // Sync visual settings
  useEffect(() => {
    engineRef.current?.updateVisualSettings({
      launcherSkin: save.equippedLauncher,
      bubbleStyle: save.equippedBubbleStyle,
      colorblindSymbols: save.settings.colorblindSymbols,
      hapticsEnabled: save.settings.haptics,
    });
  }, [
    save.equippedLauncher,
    save.equippedBubbleStyle,
    save.settings.colorblindSymbols,
    save.settings.haptics,
  ]);

  // Start / restart level on levelConfig or runNonce change
  useEffect(() => {
    engineRef.current?.startLevel(levelConfig);
    setShowHint(Boolean(hintText));
  }, [levelConfig, runNonce, hintText]);

  // Sync pause state
  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  // Grant extra shots from rewarded ad
  useEffect(() => {
    if (extraShotsGrantNonce > 0) {
      engineRef.current?.grantExtraShots(5);
    }
  }, [extraShotsGrantNonce]);

  const triggerPowerUp = (id: Exclude<PowerUpId, 'switch'>, costCoins: number) => {
    if (paused) return;
    const stock = save.inventory[id] ?? 0;
    if (stock <= 0 && save.coins < costCoins) {
      setCoinNotice(t(lang, 'notEnoughCoins'));
      if (coinTimerRef.current !== null) {
        window.clearTimeout(coinTimerRef.current);
      }
      coinTimerRef.current = window.setTimeout(() => {
        setCoinNotice(null);
        coinTimerRef.current = null;
      }, 1500);
      return;
    }
    const activated = engineRef.current?.activatePowerUp(id);
    if (!activated) return;
    onUsePowerUp(id, costCoins);
  };
  triggerPowerUpRef.current = triggerPowerUp;

  useEffect(() => {
    return () => {
      if (coinTimerRef.current !== null) {
        window.clearTimeout(coinTimerRef.current);
      }
    };
  }, []);

  // Keyboard controls (mounted cleanly per pause state)
  useEffect(() => {
    const heldKeys = new Set<string>();
    let rafId = 0;
    let last = performance.now();

    const tickAim = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!paused) {
        if (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')) {
          engineRef.current?.nudgeAim(1.65 * dt);
        }
        if (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')) {
          engineRef.current?.nudgeAim(-1.65 * dt);
        }
      }
      rafId = requestAnimationFrame(tickAim);
    };
    rafId = requestAnimationFrame(tickAim);

    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        heldKeys.add(e.code);
      } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        setShowHint(false);
        engineRef.current?.fireShot();
      } else if (e.code === 'KeyC' && !e.repeat) {
        engineRef.current?.swapBubbles();
      } else if (e.code === 'Digit1' && !e.repeat) {
        triggerPowerUpRef.current('precision', POWERUP_LIST[0].costCoins);
      } else if (e.code === 'Digit2' && !e.repeat) {
        triggerPowerUpRef.current('nova', POWERUP_LIST[1].costCoins);
      } else if (e.code === 'Digit3' && !e.repeat) {
        triggerPowerUpRef.current('prism', POWERUP_LIST[2].costCoins);
      } else if (e.code === 'Digit4' && !e.repeat) {
        triggerPowerUpRef.current('lightning', POWERUP_LIST[3].costCoins);
      } else if (e.code === 'Digit5' && !e.repeat) {
        triggerPowerUpRef.current('fireball', POWERUP_LIST[4].costCoins);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
    };

    const clearKeys = () => heldKeys.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
    };
  }, [paused]);

  const starProgressPct = Math.min(
    100,
    Math.round((hud.score / Math.max(1, hud.starThresholds[2])) * 100),
  );

  const earnedStars =
    hud.score >= hud.starThresholds[2]
      ? 3
      : hud.score >= hud.starThresholds[1]
        ? 2
        : hud.score >= hud.starThresholds[0]
          ? 1
          : 0;

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#070B19] flex flex-col items-center justify-between select-none">
      {/* World-Matched Backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={world.backdropUrl}
          alt={lang === 'tr' ? world.nameTr : world.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(7,11,25,0.24) 0%, rgba(7,11,25,0.88) 100%)',
          }}
        />
      </div>

      {/* Live 3D Orbital Core & Cosmic Shards Reacting to Shots & Aim */}
      <CosmicScene3D
        worldId={levelConfig.worldId}
        paused={paused}
        layoutMode="gameplay"
        telemetryRef={telemetryRef}
      />

      {/* Top Perimeter HUD (Pointer pass-through outside buttons) */}
      <header
        className="relative z-20 w-full max-w-[560px] px-3 pt-2.5 flex items-center justify-between gap-2 pointer-events-none"
        style={{
          paddingTop: 'calc(var(--safe-top) + 8px)',
          paddingLeft: 'max(12px, calc(var(--safe-left) + 10px))',
          paddingRight: 'max(12px, calc(var(--safe-right) + 10px))',
        }}
      >
        {/* Left: Level + Score + Star Bar */}
        <div className="flex items-center gap-3 bg-[#0B1124]/90 border border-slate-700/70 rounded-xl px-3 py-1.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400 truncate">
              {lang === 'tr' ? world.nameTr : world.name} ·{' '}
              {hud.mode === 'challenge'
                ? t(lang, 'challenges')
                : `${t(lang, 'level')} ${hud.levelId}`}
            </div>
            <div className="flex items-center gap-2">
              <span
                className="font-mono-num font-bold text-base sm:text-lg text-white tabular-nums"
                data-testid="hud-score"
              >
                {hud.score}
              </span>
              <div className="flex items-center gap-0.5" aria-label={`Stars ${earnedStars} of 3`}>
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-3.5 h-3.5 ${
                      earnedStars >= idx
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="w-28 sm:w-36 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-0.5">
              <div
                className="h-full bg-amber-400 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${starProgressPct / 100})` }}
              />
            </div>
          </div>
        </div>

        {/* Center/Right: Shots Counter + Utility Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <div
            className={`px-3 py-1.5 rounded-xl border text-center min-w-[60px] ${
              hud.shotsRemaining <= 4
                ? 'bg-rose-950/90 border-rose-500/70 text-rose-200'
                : 'bg-[#0B1124]/90 border-slate-700/70 text-slate-100'
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {t(lang, 'shots')}
            </div>
            <div
              className="font-mono-num font-bold text-base sm:text-lg leading-tight tabular-nums"
              data-testid="hud-shots"
            >
              {hud.shotsRemaining}
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onMuteToggle();
            }}
            aria-label={t(lang, 'muteAll')}
            className="h-10 w-10 rounded-xl bg-[#0B1124]/90 hover:bg-slate-800 border border-slate-700/70 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            {save.settings.muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label={t(lang, 'restart')}
            className="h-10 w-10 rounded-xl bg-[#0B1124]/90 hover:bg-slate-800 border border-slate-700/70 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPauseToggle();
            }}
            aria-label={t(lang, 'paused')}
            className="h-10 w-10 rounded-xl bg-[#0B1124]/90 hover:bg-slate-800 border border-slate-700/70 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Isolated Canvas Playfield (>=85% unobstructed area) */}
      <div className="relative z-10 flex-1 w-full flex items-center justify-center min-h-0 px-2 py-1">
        <div
          className="relative h-full max-h-[760px] aspect-[440/760] max-w-full flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            data-testid="game-canvas"
            onContextMenu={(e) => e.preventDefault()}
            onPointerMove={(e) =>
              engineRef.current?.handlePointerMove(e.clientX, e.clientY)
            }
            onPointerDown={(e) => {
              setShowHint(false);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if pointer capture is unsupported
              }
              engineRef.current?.handlePointerDown(e.clientX, e.clientY, e.button);
            }}
            onPointerUp={(e) => {
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // Ignore release errors
              }
              engineRef.current?.handlePointerUp(e.clientX, e.clientY, e.button);
            }}
            onPointerCancel={(e) => {
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // Ignore release errors
              }
              engineRef.current?.cancelPointer();
            }}
            style={{ width: '100%', height: '100%', touchAction: 'none' }}
            className="block rounded-2xl cursor-crosshair"
          />

          {/* Subtle Level Tip Banner (dismisses on first shot) */}
          {showHint && hintText && (
            <div className="absolute bottom-[136px] left-4 right-4 pointer-events-none flex justify-center">
              <div className="px-3.5 py-2 rounded-xl bg-[#0B1124]/92 border border-cyan-500/40 text-xs text-slate-200 text-center max-w-xs shadow-lg">
                {hintText}
              </div>
            </div>
          )}

          {/* Insufficient Coins Toast */}
          {coinNotice && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none">
              <div className="px-3.5 py-1.5 rounded-lg bg-rose-950/95 border border-rose-500/60 text-xs font-medium text-rose-100">
                {coinNotice}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Perimeter Power-Up Dock */}
      <footer
        className="relative z-20 w-full max-w-[540px] px-2.5 pb-2.5 flex items-center justify-between gap-1.5 pointer-events-auto"
        style={{
          paddingBottom: 'calc(var(--safe-bottom) + 8px)',
          paddingLeft: 'max(10px, calc(var(--safe-left) + 8px))',
          paddingRight: 'max(10px, calc(var(--safe-right) + 8px))',
        }}
      >
        {/* Swap Button */}
        <button
          type="button"
          tabIndex={-1}
          disabled={!hud.canSwap}
          onClick={(e) => {
            e.currentTarget.blur();
            engineRef.current?.swapBubbles();
          }}
          aria-label={`${t(lang, 'swap')} [C]`}
          title={`${t(lang, 'swap')} [C]`}
          className="min-h-[50px] px-2.5 py-1.5 rounded-xl bg-[#0B1124]/92 hover:bg-slate-800 disabled:opacity-45 border border-slate-700/80 text-slate-100 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer shrink-0"
        >
          <PowerUpIconSvg id="switch" className="w-4 h-4 text-cyan-400" />
          <span className="text-[10px] font-medium whitespace-nowrap">
            {t(lang, 'swap')} <span className="text-slate-400 hidden sm:inline">[C]</span>
          </span>
        </button>

        {/* 5 Tactical Power-Ups */}
        <div className="flex-1 grid grid-cols-5 gap-1.5">
          {POWERUP_LIST.map((pu) => {
            const pId = pu.id as Exclude<PowerUpId, 'switch'>;
            const count = save.inventory[pId] ?? 0;
            const isPrecisionActive = pId === 'precision' && hud.activePrecision;
            const fullName = lang === 'tr' ? pu.nameTr : pu.name;
            const shortLabel = fullName.split(' ')[0];

            return (
              <button
                key={pu.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  triggerPowerUp(pId, pu.costCoins);
                }}
                aria-label={`${fullName} [${pu.keyHint}] ${count > 0 ? `×${count}` : `${pu.costCoins}`}`}
                title={`${fullName} — ${lang === 'tr' ? pu.roleTr : pu.role} [${pu.keyHint}]`}
                className={`min-h-[50px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isPrecisionActive
                    ? 'bg-cyan-950/90 border-cyan-400 text-cyan-100'
                    : 'bg-[#0B1124]/92 hover:bg-slate-800 border-slate-700/80 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-1">
                  <PowerUpIconSvg id={pu.id} className="w-4 h-4" />
                  <span className="text-[10px] font-mono-num font-bold tabular-nums">
                    {count > 0 ? (
                      <span className="text-emerald-300">×{count}</span>
                    ) : (
                      <span className="text-amber-300 inline-flex items-center gap-0.5">
                        <Coins className="w-2.5 h-2.5" aria-hidden="true" />
                        {pu.costCoins}
                      </span>
                    )}
                  </span>
                </div>
                <span className="text-[10px] text-slate-300 leading-none truncate max-w-full">
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </footer>

      {/* Hidden structural attribute mirror for automated E2E inspection */}
      <span className="sr-only" data-board-width={BOARD_CONFIG.width}>
        {hud.bubblesRemaining}
      </span>
    </div>
  );
}
