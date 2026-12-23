import { useEffect, useRef, useState } from 'react';
import { Pause } from 'lucide-react';
import { POWERUP_LIST } from '../config/constants';
import { OrbitGameEngine, type LevelStartConfig } from '../game/OrbitGameEngine';
import { artUrl } from '../game/art';
import { t } from '../i18n/translations';
import type {
  HudSnapshot,
  PowerUpId,
  RunOutcome,
  SaveDataV2,
} from '../types/game';
import { Backdrop, createSceneSignal } from './Backdrop';
import { PowerUpOrb, SpecialOrb } from './OrbImage';
import { Icon } from './Sheet';

interface GamePlayViewProps {
  levelConfig: LevelStartConfig;
  runNonce: number;
  paused: boolean;
  extraShotsGrantNonce: number;
  save: SaveDataV2;
  onPauseToggle: () => void;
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
  onUsePowerUp,
  onRunFinished,
  hintText,
}: GamePlayViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitGameEngine | null>(null);
  const onRunFinishedRef = useRef(onRunFinished);
  onRunFinishedRef.current = onRunFinished;
  const signalRef = useRef(createSceneSignal());
  const headerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  const lang = save.settings.language;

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
    goal: levelConfig.goal,
    goalLeft: 0,
    goalTotal: 0,
    charge: 0,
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
    }, signalRef.current);
    engineRef.current = engine;
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__orbit = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    const handleResize = () => {
      engine.resizeCanvas();
      engine.setInsets(headerRef.current?.offsetHeight ?? 80, footerRef.current?.offsetHeight ?? 76);
    };
    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (canvasRef.current) observer.observe(canvasRef.current);
    if (headerRef.current) observer.observe(headerRef.current);

    return () => {
      observer.disconnect();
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
      language: save.settings.language,
    });
  }, [
    save.equippedLauncher,
    save.equippedBubbleStyle,
    save.settings.colorblindSymbols,
    save.settings.haptics,
    save.settings.language,
  ]);

  // Yalnızca bölüm değişince ya da yeniden oynanınca başlat. levelConfig kayıtla birlikte
  // yenilendiği için ona bağlanırsa bölüm, sonuç ekranının arkasında sıfırlanır.
  const configRef = useRef(levelConfig);
  configRef.current = levelConfig;
  const hintRef = useRef(hintText);
  hintRef.current = hintText;
  const runKey = `${levelConfig.mode}:${levelConfig.challengeId ?? levelConfig.levelId}:${runNonce}`;
  useEffect(() => {
    engineRef.current?.startLevel(configRef.current);
    setShowHint(Boolean(hintRef.current));
  }, [runKey]);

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

  const [t1, t2, t3] = hud.starThresholds;
  const pct = Math.min(100, (hud.score / Math.max(1, t3)) * 100);
  const goalIcon =
    hud.goal === 'cores' ? <SpecialOrb id="core" className="w-9 h-9" /> : hud.goal === 'boss' ? <img src={artUrl(`boss${levelConfig.worldId}`)} alt="" className="w-10 h-10" /> : <PowerUpOrb id="prism" className="w-9 h-9" />;

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none bg-[#0B0630]">
      <Backdrop world={levelConfig.worldId} dim={0.5} paused={paused} signalRef={signalRef} />

      <div className="relative h-full mx-auto game-column">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          onContextMenu={(e) => e.preventDefault()}
          onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            setShowHint(false);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Pointer capture desteklenmiyorsa yok say
            }
            engineRef.current?.handlePointerDown(e.clientX, e.clientY, e.button);
          }}
          onPointerUp={(e) => engineRef.current?.handlePointerUp(e.clientX, e.clientY, e.button)}
          onPointerCancel={() => engineRef.current?.cancelPointer()}
          className="absolute inset-0 w-full h-full touch-none"
        />

        <header ref={headerRef} className="absolute inset-x-0 top-0 z-20 flex items-start gap-2 pointer-events-none hud-top">
          <button type="button" tabIndex={-1} onClick={onPauseToggle} aria-label={t(lang, 'paused')} className="btn btn-blue btn-icon pointer-events-auto">
            <Pause className="w-5 h-5 fill-white" strokeWidth={1.5} />
          </button>

          <div className="hud-plaque flex-1 min-w-0 px-3.5 pt-1.5 pb-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] font-extrabold text-violet-200 truncate">
                {hud.mode === 'challenge' ? (lang === 'tr' ? hud.levelNameTr : hud.levelName) : `${t(lang, 'level')} ${hud.levelId}`}
              </span>
              <span className="num text-xl leading-none" data-testid="hud-score">
                {hud.score.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')}
              </span>
            </div>
            <div className="relative h-3 mt-1.5 rounded-full bg-black/50 shadow-[inset_0_2px_3px_rgba(0,0,0,.6)]">
              <div className="absolute inset-y-0 left-0 rounded-full star-bar transition-[width] duration-300" style={{ width: `${Math.max(4, pct)}%` }} />
              {[t1, t2, t3].map((v, i) => (
                <span key={i} className="absolute top-1/2 w-6 h-6 -translate-y-1/2 -translate-x-1/2" style={{ left: `${Math.min(97, (v / t3) * 100)}%` }}>
                  <Icon name={hud.score >= v ? 'star' : 'star_off'} className={`w-6 h-6 ${hud.score >= v ? 'animate-pop-in' : ''}`} />
                </span>
              ))}
            </div>
          </div>

          <div className="hud-plaque flex items-center gap-1 pl-1.5 pr-3 h-[54px]" aria-label={t(lang, 'goal')}>
            {goalIcon}
            <span className="num text-xl" data-testid="hud-goal">{hud.goalLeft}</span>
          </div>
        </header>

        {showHint && hintText && (
          <div className="absolute inset-x-6 bottom-[34%] z-10 pointer-events-none flex justify-center">
            <div className="panel animate-modal-pop px-5 py-3 text-[17px] font-extrabold text-white text-center max-w-xs">{hintText}</div>
          </div>
        )}
        {coinNotice && (
          <div className="absolute inset-x-0 bottom-28 z-20 pointer-events-none flex justify-center">
            <div className="pill !bg-[#8A1033]">{coinNotice}</div>
          </div>
        )}

        <footer ref={footerRef} className="absolute inset-x-0 bottom-0 z-20 grid grid-cols-5 gap-2 hud-bottom">
          {POWERUP_LIST.map((pu) => {
            const id = pu.id as Exclude<PowerUpId, 'switch'>;
            const count = save.inventory[id] ?? 0;
            const name = lang === 'tr' ? pu.nameTr : pu.name;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={() => triggerPowerUp(id, pu.costCoins)}
                aria-label={`${name} ${count > 0 ? `×${count}` : pu.costCoins}`}
                className={`booster ${id === 'precision' && hud.activePrecision ? 'booster-on' : ''}`}
              >
                <PowerUpOrb id={id} className="w-12 h-12" />
                {count > 0 ? (
                  <span className="badge !bg-[#17B44B]">{count}</span>
                ) : (
                  <span className="booster-cost">
                    <Icon name="coin" className="w-3.5 h-3.5" />
                    {pu.costCoins}
                  </span>
                )}
              </button>
            );
          })}
        </footer>
      </div>
    </div>
  );
}
