import {
  ACHIEVEMENTS,
  COSMETICS_CATALOG,
  DAILY_REWARDS,
} from '../config/constants';
import { applyXpGain } from '../engine/rules';
import type {
  BubbleStyleId,
  GameSettings,
  LauncherSkinId,
  PowerUpId,
  RunOutcome,
  SaveDataV2,
} from '../types/game';

const STORAGE_KEY = 'orbit_pop_save_v2';

export function createDefaultSave(): SaveDataV2 {
  const defaultLang =
    typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('tr')
      ? 'tr'
      : 'en';

  return {
    version: 2,
    coins: 220,
    xp: 0,
    playerLevel: 1,
    highestUnlockedLevel: 1,
    levelProgress: {},
    challengeProgress: {},
    inventory: {
      precision: 2,
      nova: 2,
      prism: 2,
      lightning: 1,
      fireball: 1,
    },
    unlockedCosmetics: ['apex_pulse', 'cosmic_gloss'],
    equippedLauncher: 'apex_pulse',
    equippedBubbleStyle: 'cosmic_gloss',
    claimedAchievements: [],
    dailyReward: {
      streak: 0,
      lastClaimDate: null,
    },
    stats: {
      totalPopped: 0,
      totalCascades: 0,
      bestCombo: 0,
      shotsFired: 0,
      powerUpsUsed: 0,
      gamesPlayed: 0,
    },
    settings: {
      sfxVolume: 0.85,
      musicVolume: 0.45,
      muted: false,
      haptics: true,
      colorblindSymbols: false,
      language: defaultLang,
      personalizedAdsConsent: false,
      privacyConsentAnswered: false,
    },
  };
}

const VALID_LAUNCHER_IDS = new Set<LauncherSkinId>(
  COSMETICS_CATALOG.filter((c) => c.category === 'launcher').map((c) => c.id as LauncherSkinId),
);
const VALID_BUBBLE_STYLE_IDS = new Set<BubbleStyleId>(
  COSMETICS_CATALOG.filter((c) => c.category === 'bubble').map((c) => c.id as BubbleStyleId),
);
const VALID_COSMETIC_IDS = new Set<string>(COSMETICS_CATALOG.map((c) => c.id));
const VALID_ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map((a) => a.id));

function nonNegInt(value: unknown, fallback: number, max = 1_000_000_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

function clampRange(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeSaveData(raw: unknown): SaveDataV2 {
  const defaults = createDefaultSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const parsed = raw as Partial<SaveDataV2>;
  const rawInv =
    parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : undefined;
  const rawDaily =
    parsed.dailyReward && typeof parsed.dailyReward === 'object' ? parsed.dailyReward : undefined;
  const rawStats = parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : undefined;
  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined;

  const unlockedSet = new Set<string>(['apex_pulse', 'cosmic_gloss']);
  if (Array.isArray(parsed.unlockedCosmetics)) {
    for (const id of parsed.unlockedCosmetics) {
      if (typeof id === 'string' && VALID_COSMETIC_IDS.has(id)) {
        unlockedSet.add(id);
      }
    }
  }

  const equippedLauncher: LauncherSkinId =
    typeof parsed.equippedLauncher === 'string' &&
    VALID_LAUNCHER_IDS.has(parsed.equippedLauncher as LauncherSkinId) &&
    unlockedSet.has(parsed.equippedLauncher)
      ? (parsed.equippedLauncher as LauncherSkinId)
      : defaults.equippedLauncher;

  const equippedBubbleStyle: BubbleStyleId =
    typeof parsed.equippedBubbleStyle === 'string' &&
    VALID_BUBBLE_STYLE_IDS.has(parsed.equippedBubbleStyle as BubbleStyleId) &&
    unlockedSet.has(parsed.equippedBubbleStyle)
      ? (parsed.equippedBubbleStyle as BubbleStyleId)
      : defaults.equippedBubbleStyle;

  const levelProgress: SaveDataV2['levelProgress'] = {};
  if (parsed.levelProgress && typeof parsed.levelProgress === 'object') {
    for (const [key, entry] of Object.entries(parsed.levelProgress)) {
      const lvlId = Number(key);
      if (!Number.isInteger(lvlId) || lvlId < 1 || lvlId > 100) continue;
      if (!entry || typeof entry !== 'object') continue;
      levelProgress[lvlId] = {
        stars: clampRange(Math.floor(Number((entry as { stars?: unknown }).stars ?? 0)), 0, 3, 0),
        bestScore: nonNegInt((entry as { bestScore?: unknown }).bestScore, 0),
        completed: Boolean((entry as { completed?: unknown }).completed),
      };
    }
  }

  const challengeProgress: SaveDataV2['challengeProgress'] = {};
  if (parsed.challengeProgress && typeof parsed.challengeProgress === 'object') {
    for (const [key, entry] of Object.entries(parsed.challengeProgress)) {
      if (typeof key !== 'string' || !key || !entry || typeof entry !== 'object') continue;
      challengeProgress[key] = {
        stars: clampRange(Math.floor(Number((entry as { stars?: unknown }).stars ?? 0)), 0, 3, 0),
        bestScore: nonNegInt((entry as { bestScore?: unknown }).bestScore, 0),
        completed: Boolean((entry as { completed?: unknown }).completed),
      };
    }
  }

  const claimedAchievements = Array.isArray(parsed.claimedAchievements)
    ? Array.from(
        new Set(
          parsed.claimedAchievements.filter(
            (id): id is string => typeof id === 'string' && VALID_ACHIEVEMENT_IDS.has(id),
          ),
        ),
      )
    : [];

  return {
    version: 2,
    coins: nonNegInt(parsed.coins, defaults.coins),
    xp: nonNegInt(parsed.xp, defaults.xp),
    playerLevel: Math.max(1, nonNegInt(parsed.playerLevel, defaults.playerLevel, 999)),
    highestUnlockedLevel: Math.max(
      1,
      Math.min(100, nonNegInt(parsed.highestUnlockedLevel, defaults.highestUnlockedLevel, 100)),
    ),
    levelProgress,
    challengeProgress,
    inventory: {
      precision: nonNegInt(rawInv?.precision, defaults.inventory.precision, 999),
      nova: nonNegInt(rawInv?.nova, defaults.inventory.nova, 999),
      prism: nonNegInt(rawInv?.prism, defaults.inventory.prism, 999),
      lightning: nonNegInt(rawInv?.lightning, defaults.inventory.lightning, 999),
      fireball: nonNegInt(rawInv?.fireball, defaults.inventory.fireball, 999),
    },
    unlockedCosmetics: Array.from(unlockedSet) as SaveDataV2['unlockedCosmetics'],
    equippedLauncher,
    equippedBubbleStyle,
    claimedAchievements,
    dailyReward: {
      streak: nonNegInt(rawDaily?.streak, 0, 10_000),
      lastClaimDate:
        typeof rawDaily?.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDaily.lastClaimDate)
          ? rawDaily.lastClaimDate
          : null,
    },
    stats: {
      totalPopped: nonNegInt(rawStats?.totalPopped, 0),
      totalCascades: nonNegInt(rawStats?.totalCascades, 0),
      bestCombo: nonNegInt(rawStats?.bestCombo, 0, 9999),
      shotsFired: nonNegInt(rawStats?.shotsFired, 0),
      powerUpsUsed: nonNegInt(rawStats?.powerUpsUsed, 0),
      gamesPlayed: nonNegInt(rawStats?.gamesPlayed, 0),
    },
    settings: {
      sfxVolume: clampRange(rawSettings?.sfxVolume, 0, 1, defaults.settings.sfxVolume),
      musicVolume: clampRange(rawSettings?.musicVolume, 0, 1, defaults.settings.musicVolume),
      muted:
        typeof rawSettings?.muted === 'boolean' ? rawSettings.muted : defaults.settings.muted,
      haptics:
        typeof rawSettings?.haptics === 'boolean' ? rawSettings.haptics : defaults.settings.haptics,
      colorblindSymbols:
        typeof rawSettings?.colorblindSymbols === 'boolean'
          ? rawSettings.colorblindSymbols
          : defaults.settings.colorblindSymbols,
      language:
        rawSettings?.language === 'tr' || rawSettings?.language === 'en'
          ? rawSettings.language
          : defaults.settings.language,
      personalizedAdsConsent:
        typeof rawSettings?.personalizedAdsConsent === 'boolean'
          ? rawSettings.personalizedAdsConsent
          : defaults.settings.personalizedAdsConsent,
      privacyConsentAnswered:
        typeof rawSettings?.privacyConsentAnswered === 'boolean'
          ? rawSettings.privacyConsentAnswered
          : defaults.settings.privacyConsentAnswered,
    },
  };
}

export function loadSaveData(): SaveDataV2 {
  if (typeof window === 'undefined') return createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSaveData(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(save: SaveDataV2): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota issues in restricted webviews
  }
}

export function resetSaveData(): SaveDataV2 {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}

export function getTotalStars(save: SaveDataV2): number {
  let total = 0;
  for (const entry of Object.values(save.levelProgress)) {
    total += entry.stars ?? 0;
  }
  return total;
}

export function getClearedLevelsCount(save: SaveDataV2): number {
  return Object.values(save.levelProgress).filter((p) => p.completed).length;
}

export function getClearedChallengesCount(save: SaveDataV2): number {
  return Object.values(save.challengeProgress).filter((p) => p.completed).length;
}

export function getAchievementProgress(save: SaveDataV2, metric: string): number {
  switch (metric) {
    case 'totalPopped':
      return save.stats.totalPopped;
    case 'totalCascades':
      return save.stats.totalCascades;
    case 'bestCombo':
      return save.stats.bestCombo;
    case 'levelsCleared':
      return getClearedLevelsCount(save);
    case 'totalStars':
      return getTotalStars(save);
    case 'challengesCleared':
      return getClearedChallengesCount(save);
    case 'powerUpsUsed':
      return save.stats.powerUpsUsed;
    default:
      return 0;
  }
}

export function getUnclaimedAchievementsCount(save: SaveDataV2): number {
  return ACHIEVEMENTS.filter(
    (ach) =>
      !save.claimedAchievements.includes(ach.id) &&
      getAchievementProgress(save, ach.metric) >= ach.target,
  ).length;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function canClaimDailyReward(save: SaveDataV2): boolean {
  const today = getTodayIsoDate();
  return save.dailyReward.lastClaimDate !== today;
}

export function claimDailyReward(save: SaveDataV2): {
  nextSave: SaveDataV2;
  claimedDay: number;
  coins: number;
} {
  if (!canClaimDailyReward(save)) {
    return { nextSave: save, claimedDay: save.dailyReward.streak, coins: 0 };
  }
  const dayIndex = save.dailyReward.streak % DAILY_REWARDS.length;
  const reward = DAILY_REWARDS[dayIndex];

  const nextSave: SaveDataV2 = {
    ...save,
    coins: save.coins + reward.coins,
    inventory: {
      ...save.inventory,
      [reward.powerUp]: (save.inventory[reward.powerUp] ?? 0) + reward.amount,
    },
    dailyReward: {
      streak: save.dailyReward.streak + 1,
      lastClaimDate: getTodayIsoDate(),
    },
  };
  persistSaveData(nextSave);
  return { nextSave, claimedDay: dayIndex + 1, coins: reward.coins };
}

export function recordRunCompletion(
  save: SaveDataV2,
  outcome: Omit<RunOutcome, 'leveledUp' | 'newPlayerLevel' | 'bestScore'>,
): { nextSave: SaveDataV2; fullOutcome: RunOutcome } {
  let nextCoins = save.coins + outcome.coinsEarned;
  const xpRes = applyXpGain(save.playerLevel, save.xp, outcome.xpEarned);

  const nextLevelProgress = { ...save.levelProgress };
  const nextChallengeProgress = { ...save.challengeProgress };
  let highestUnlocked = save.highestUnlockedLevel;
  let bestScore = outcome.score;

  if (outcome.mode === 'campaign') {
    const prev = nextLevelProgress[outcome.levelId];
    bestScore = Math.max(prev?.bestScore ?? 0, outcome.score);
    if (outcome.victory) {
      nextLevelProgress[outcome.levelId] = {
        stars: Math.max(prev?.stars ?? 0, outcome.stars),
        bestScore,
        completed: true,
      };
      if (outcome.levelId >= highestUnlocked && outcome.levelId < 100) {
        highestUnlocked = outcome.levelId + 1;
      }
    } else if (prev) {
      nextLevelProgress[outcome.levelId] = {
        ...prev,
        bestScore,
      };
    }
  } else if (outcome.challengeId) {
    const prev = nextChallengeProgress[outcome.challengeId];
    bestScore = Math.max(prev?.bestScore ?? 0, outcome.score);
    if (outcome.victory) {
      if (!prev?.completed) {
        // First-time challenge completion bonus coins already factored or added cleanly
        nextCoins += 40;
      }
      nextChallengeProgress[outcome.challengeId] = {
        stars: Math.max(prev?.stars ?? 0, outcome.stars),
        bestScore,
        completed: true,
      };
    }
  }

  const nextSave: SaveDataV2 = {
    ...save,
    coins: nextCoins,
    xp: xpRes.xp,
    playerLevel: xpRes.level,
    highestUnlockedLevel: highestUnlocked,
    levelProgress: nextLevelProgress,
    challengeProgress: nextChallengeProgress,
    stats: {
      ...save.stats,
      totalPopped: save.stats.totalPopped + outcome.bubblesPopped,
      totalCascades: save.stats.totalCascades + outcome.bubblesDropped,
      bestCombo: Math.max(save.stats.bestCombo, outcome.maxCombo),
      shotsFired: save.stats.shotsFired + outcome.shotsUsed,
      gamesPlayed: save.stats.gamesPlayed + 1,
    },
  };

  persistSaveData(nextSave);

  return {
    nextSave,
    fullOutcome: {
      ...outcome,
      bestScore,
      leveledUp: xpRes.leveledUp,
      newPlayerLevel: xpRes.level,
    },
  };
}

export function purchasePowerUp(
  save: SaveDataV2,
  powerUp: Exclude<PowerUpId, 'switch'>,
  cost: number,
): SaveDataV2 | null {
  if (save.coins < cost) return null;
  const nextSave: SaveDataV2 = {
    ...save,
    coins: save.coins - cost,
    inventory: {
      ...save.inventory,
      [powerUp]: (save.inventory[powerUp] ?? 0) + 1,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function consumePowerUp(
  save: SaveDataV2,
  powerUp: Exclude<PowerUpId, 'switch'>,
): SaveDataV2 | null {
  const count = save.inventory[powerUp] ?? 0;
  if (count <= 0) return null;
  const nextSave: SaveDataV2 = {
    ...save,
    inventory: {
      ...save.inventory,
      [powerUp]: count - 1,
    },
    stats: {
      ...save.stats,
      powerUpsUsed: save.stats.powerUpsUsed + 1,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function unlockOrEquipCosmetic(
  save: SaveDataV2,
  itemId: LauncherSkinId | BubbleStyleId,
): SaveDataV2 | null {
  const item = COSMETICS_CATALOG.find((c) => c.id === itemId);
  if (!item) return null;

  const isUnlocked = save.unlockedCosmetics.includes(itemId);
  let nextSave = { ...save };

  if (!isUnlocked) {
    if (item.unlockStars && getTotalStars(save) < item.unlockStars) {
      return null;
    }
    if (save.coins < item.costCoins) {
      return null;
    }
    nextSave = {
      ...nextSave,
      coins: save.coins - item.costCoins,
      unlockedCosmetics: [...save.unlockedCosmetics, itemId],
    };
  }

  if (item.category === 'launcher') {
    nextSave.equippedLauncher = itemId as LauncherSkinId;
  } else {
    nextSave.equippedBubbleStyle = itemId as BubbleStyleId;
  }

  persistSaveData(nextSave);
  return nextSave;
}

export function claimAchievementReward(
  save: SaveDataV2,
  achievementId: string,
): SaveDataV2 | null {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def || save.claimedAchievements.includes(achievementId)) return null;
  if (getAchievementProgress(save, def.metric) < def.target) return null;

  const nextSave: SaveDataV2 = {
    ...save,
    coins: save.coins + def.rewardCoins,
    claimedAchievements: [...save.claimedAchievements, achievementId],
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function updateSettings(
  save: SaveDataV2,
  partial: Partial<GameSettings>,
): SaveDataV2 {
  const nextSave: SaveDataV2 = {
    ...save,
    settings: {
      ...save.settings,
      ...partial,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}
