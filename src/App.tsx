import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine, type Track } from './audio/SoundEngine';
import { AchievementsModal } from './components/AchievementsModal';
import { ChallengeModeModal } from './components/ChallengeModeModal';
import { CosmeticsModal } from './components/CosmeticsModal';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GamePlayView } from './components/GamePlayView';
import { LegalModal } from './components/LegalModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { VictoryDefeatModal } from './components/VictoryDefeatModal';
import { WorldMapModal } from './components/WorldMapModal';
import type { LevelStartConfig } from './game/OrbitGameEngine';
import { getChallengeById, getLevelById } from './levels/campaignLevels';
import { personalizedAdsSupported } from './config/privacy';
import { adManager } from './monetization/AdManager';
import { nativeBridge } from './platform/nativeBridge';
import {
  claimAchievementReward,
  claimDailyReward,
  consumePowerUp,
  loadSaveData,
  purchasePowerUp,
  recordRunCompletion,
  resetSaveData,
  unlockOrEquipCosmetic,
  updateSettings,
} from './persistence/saveManager';
import type {
  BubbleStyleId,
  GameSettings,
  GameState,
  LauncherSkinId,
  PowerUpId,
  RunOutcome,
  SaveDataV2,
  ScreenOverlay,
} from './types/game';

function OrbitPopApp() {
  const [save, setSave] = useState<SaveDataV2>(() => loadSaveData());
  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [overlay, setOverlay] = useState<ScreenOverlay>('none');
  const [activeMode, setActiveMode] = useState<'campaign' | 'challenge'>('campaign');
  const [activeLevelId, setActiveLevelId] = useState<number>(() =>
    loadSaveData().highestUnlockedLevel,
  );
  const [activeChallengeId, setActiveChallengeId] = useState<string>('challenge_precision');
  const [runNonce, setRunNonce] = useState(1);
  const [extraShotsGrantNonce, setExtraShotsGrantNonce] = useState(0);
  const [runOutcome, setRunOutcome] = useState<RunOutcome | null>(null);

  useEffect(() => {
    nativeBridge.configureStatusBar();
  }, []);

  // Sync audio & ad consent settings
  useEffect(() => {
    soundEngine.syncSettings(save.settings);
    adManager.setPersonalizedConsent(save.settings.personalizedAdsConsent);
  }, [save.settings]);

  // Kişiselleştirilmiş reklam desteklenmeyen platformda (iOS v1) uygulama içi onay sorusu sorulmaz.
  useEffect(() => {
    if (!personalizedAdsSupported(nativeBridge.getPlatform()) && !save.settings.privacyConsentAnswered) {
      setSave((prev) =>
        updateSettings(prev, { personalizedAdsConsent: false, privacyConsentAnswered: true }),
      );
    }
  }, [save.settings.privacyConsentAnswered]);

  // Reklam SDK'sı: ilk açılış onayı yanıtlandıktan sonra UMP akışı başlar.
  useEffect(() => {
    if (save.settings.privacyConsentAnswered) {
      void adManager.start();
    }
  }, [save.settings.privacyConsentAnswered]);

  // Native mobile lifecycle & hardware back button handling (Play Store / App Store)
  useEffect(() => {
    return nativeBridge.registerLifecycleHandlers({
      onBackground: () => {
        soundEngine.suspendForBackground();
        setGameState((prev) => (prev === 'playing' ? 'paused' : prev));
      },
      onForeground: () => {
        soundEngine.resumeFromBackground();
      },
      onBackButton: () => {
        if (overlay !== 'none') {
          setOverlay('none');
          return true;
        }
        if (gameState === 'playing') {
          setGameState('paused');
          return true;
        }
        if (gameState === 'paused' || gameState === 'gameover') {
          setRunOutcome(null);
          document.body.dataset.state = 'title';
          setGameState('title');
          return true;
        }
        return false;
      },
    });
  }, [gameState, overlay]);

  const startCampaignLevel = useCallback((levelId: number) => {
    soundEngine.unlock();
    soundEngine.play('click');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveMode('campaign');
    setActiveLevelId(levelId);
    setRunOutcome(null);
    setOverlay('none');
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, []);

  const startChallenge = useCallback((challengeId: string) => {
    soundEngine.unlock();
    soundEngine.play('click');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveMode('challenge');
    setActiveChallengeId(challengeId);
    setRunOutcome(null);
    setOverlay('none');
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, []);

  const levelConfig: LevelStartConfig = useMemo(() => {
    if (activeMode === 'challenge') {
      const ch = getChallengeById(activeChallengeId);
      return {
        mode: 'challenge',
        levelId: ch.index,
        challengeId: ch.id,
        levelName: ch.name,
        levelNameTr: ch.nameTr,
        worldId: ch.worldId,
        shots: ch.shots,
        colors: ch.colors,
        starThresholds: ch.starThresholds,
        bestScore: save.challengeProgress[ch.id]?.bestScore ?? 0,
        layout: ch.layout,
        rewardCoins: ch.rewardCoins,
        goal: 'clear',
      };
    }

    const lvl = getLevelById(activeLevelId);
    return {
      mode: 'campaign',
      levelId: lvl.id,
      challengeId: null,
      levelName: lvl.name,
      levelNameTr: lvl.nameTr,
      worldId: lvl.worldId,
      shots: lvl.shots,
      colors: lvl.colors,
      starThresholds: lvl.starThresholds,
      bestScore: save.levelProgress[lvl.id]?.bestScore ?? 0,
      layout: lvl.layout,
      rewardCoins: 0,
      goal: lvl.goal,
      bossHp: lvl.bossHp,
    };
  }, [
    activeMode,
    activeLevelId,
    activeChallengeId,
    save.levelProgress,
    save.challengeProgress,
  ]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
    if (gameState === 'title') soundEngine.playMusic('title');
    else soundEngine.playMusic(levelConfig.goal === 'boss' ? 'boss' : (`world${levelConfig.worldId}` as Track));
    soundEngine.duck(gameState === 'paused' || gameState === 'gameover');
  }, [gameState, levelConfig.goal, levelConfig.worldId]);

  const hintText = useMemo(() => {
    if (activeMode === 'challenge') {
      const ch = getChallengeById(activeChallengeId);
      return save.settings.language === 'tr' ? ch.ruleSummaryTr : ch.ruleSummary;
    }
    const lvl = getLevelById(activeLevelId);
    return save.settings.language === 'tr' ? lvl.hintTr : lvl.hint;
  }, [activeMode, activeLevelId, activeChallengeId, save.settings.language]);

  // Global keyboard shortcuts for Title / Pause / Mute / Restart
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'KeyM') {
        setSave((prev) => updateSettings(prev, { muted: !prev.settings.muted }));
        return;
      }

      if (gameState === 'title' && overlay === 'none') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startCampaignLevel(save.highestUnlockedLevel);
        }
        return;
      }

      if (overlay !== 'none') {
        if (e.code === 'Escape') {
          setOverlay('none');
        }
        return;
      }

      if (gameState === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setGameState('paused');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          setRunOutcome(null);
          setRunNonce((n) => n + 1);
        }
      } else if (gameState === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setGameState('playing');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, overlay, save.highestUnlockedLevel, startCampaignLevel]);

  const handleUsePowerUp = useCallback(
    (id: Exclude<PowerUpId, 'switch'>, costCoins: number): boolean => {
      let success = false;
      setSave((prev) => {
        if ((prev.inventory[id] ?? 0) > 0) {
          const next = consumePowerUp(prev, id);
          if (next) {
            success = true;
            return next;
          }
          return prev;
        }
        const bought = purchasePowerUp(prev, id, costCoins);
        if (!bought) return prev;
        const consumed = consumePowerUp(bought, id);
        if (consumed) {
          success = true;
          return consumed;
        }
        return prev;
      });
      return success;
    },
    [],
  );

  const handleRunFinished = useCallback(
    (outcome: Omit<RunOutcome, 'leveledUp' | 'newPlayerLevel' | 'bestScore'>) => {
      setSave((prev) => {
        const { nextSave, fullOutcome } = recordRunCompletion(prev, outcome);
        setRunOutcome(fullOutcome);
        return nextSave;
      });
      document.body.dataset.state = 'gameover';
      setGameState('gameover');

    },
    [],
  );

  // Biten bölümden sonraki geçişte (Sonraki / Tekrar / haritadan seçim) geçiş reklamı.
  const interstitialBusyRef = useRef(false);
  const showInterstitialThen = useCallback(async (proceed: () => void) => {
    if (interstitialBusyRef.current) return;
    interstitialBusyRef.current = true;
    soundEngine.suspendForBackground();
    try {
      await adManager.showInterstitialAfterRun();
    } finally {
      soundEngine.resumeFromBackground();
      interstitialBusyRef.current = false;
      proceed();
    }
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSave(fresh);
    setActiveLevelId(1);
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSave((prev) => updateSettings(prev, partial));
  }, []);

  const handleAnswerConsent = useCallback((personalizedAds: boolean) => {
    soundEngine.unlock();
    soundEngine.play('click');
    setSave((prev) =>
      updateSettings(prev, {
        personalizedAdsConsent: personalizedAds,
        privacyConsentAnswered: true,
      }),
    );
  }, []);

  return (
    <div className="h-dvh w-screen overflow-hidden bg-[#0B0630]">
      <OfflineIndicator lang={save.settings.language} />

      {gameState === 'title' ? (
        <TitleScreen
          save={save}
          paused={overlay !== 'none'}
          onStartCampaignLevel={startCampaignLevel}
          onOpenOverlay={(ov) => {
            soundEngine.unlock();
            soundEngine.play('click');
            setOverlay(ov);
          }}
          onAnswerConsent={handleAnswerConsent}
        />
      ) : (
        <GamePlayView
          levelConfig={levelConfig}
          runNonce={runNonce}
          paused={gameState !== 'playing' || overlay !== 'none'}
          extraShotsGrantNonce={extraShotsGrantNonce}
          save={save}
          onPauseToggle={() => {
            soundEngine.play('click');
            setGameState((s) => (s === 'paused' ? 'playing' : 'paused'));
          }}
          onUsePowerUp={handleUsePowerUp}
          onRunFinished={handleRunFinished}
          hintText={hintText}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && overlay === 'none' && (
        <PauseModal
          lang={save.settings.language}
          muted={save.settings.muted}
          onResume={() => {
            soundEngine.play('click');
            setGameState('playing');
          }}
          onRestart={() => {
            soundEngine.play('click');
            setRunOutcome(null);
              setRunNonce((n) => n + 1);
            setGameState('playing');
          }}
          onOpenWorldMap={() => {
            soundEngine.play('click');
            setOverlay('worlds');
          }}
          onReturnTitle={() => {
            soundEngine.play('click');
            setRunOutcome(null);
              document.body.dataset.state = 'title';
            setGameState('title');
          }}
          onToggleMute={() =>
            setSave((prev) => updateSettings(prev, { muted: !prev.settings.muted }))
          }
        />
      )}

      {/* Victory / Game Over Modal */}
      {gameState === 'gameover' && runOutcome && overlay === 'none' && (
        <VictoryDefeatModal
          outcome={runOutcome}
          lang={save.settings.language}
          hasNextLevel={runOutcome.mode === 'campaign' && runOutcome.levelId < 100}
          onNextLevel={() =>
            void showInterstitialThen(() => startCampaignLevel(runOutcome.levelId + 1))
          }
          onReplay={() =>
            void showInterstitialThen(() => {
              soundEngine.play('click');
              setRunOutcome(null);
              setRunNonce((n) => n + 1);
              document.body.dataset.state = 'playing';
              setGameState('playing');
            })
          }
          onOpenWorldMap={() => {
            soundEngine.play('click');
            setOverlay('worlds');
          }}
          onExtraShotsGranted={() => {
            setRunOutcome(null);
            setExtraShotsGrantNonce((n) => n + 1);
            document.body.dataset.state = 'playing';
            setGameState('playing');
          }}
        />
      )}

      {/* Meta Overlays */}
      {overlay === 'worlds' && (
        <WorldMapModal
          save={save}
          onSelectLevel={(id) => {
            if (gameState === 'gameover') void showInterstitialThen(() => startCampaignLevel(id));
            else startCampaignLevel(id);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'challenges' && (
        <ChallengeModeModal
          save={save}
          onSelectChallenge={startChallenge}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'daily' && (
        <DailyRewardsModal
          save={save}
          onClaim={() => {
            soundEngine.play('coin');
            setSave((prev) => claimDailyReward(prev).nextSave);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'cosmetics' && (
        <CosmeticsModal
          save={save}
          onUnlockOrEquip={(itemId: LauncherSkinId | BubbleStyleId) => {
            soundEngine.play('click');
            setSave((prev) => unlockOrEquipCosmetic(prev, itemId) ?? prev);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'achievements' && (
        <AchievementsModal
          save={save}
          onClaimAchievement={(id) => {
            soundEngine.play('coin');
            setSave((prev) => claimAchievementReward(prev, id) ?? prev);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={handleUpdateSettings}
          onOpenLegal={() => setOverlay('legal')}
          onResetSave={handleResetSave}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'legal' && (
        <LegalModal
          lang={save.settings.language}
          onResetSave={handleResetSave}
          onClose={() => setOverlay('none')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrbitPopApp />
    </ErrorBoundary>
  );
}
