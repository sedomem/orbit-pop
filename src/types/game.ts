export type BubbleColor = 'ruby' | 'cyan' | 'emerald' | 'amber' | 'violet' | 'pearl';

export type SpecialBubbleType =
  | 'normal'
  | 'nova'
  | 'prism'
  | 'lightning'
  | 'fireball'
  | 'crystal'
  | 'stone'
  /** Yıldız çekirdeği: düşürülünce kurtarılır */
  | 'core'
  /** Buz: komşusu patlayınca çözülür */
  | 'ice'
  /** Her atıştan sonra renk değiştirir */
  | 'shift'
  /** Dünya bekçisinin gövdesi (7 hücre) */
  | 'boss';

/** clear: tahtayı temizle · cores: çekirdekleri kurtar · boss: bekçiyi yen */
export type LevelGoal = 'clear' | 'cores' | 'boss';

export type PowerUpId =
  | 'switch'
  | 'precision'
  | 'nova'
  | 'prism'
  | 'lightning'
  | 'fireball';

export type GameMode = 'campaign' | 'challenge';
export type GameState = 'title' | 'playing' | 'paused' | 'gameover';
export type ScreenOverlay =
  | 'none'
  | 'worlds'
  | 'challenges'
  | 'daily'
  | 'cosmetics'
  | 'achievements'
  | 'settings'
  | 'legal';

export type LanguageCode = 'en' | 'tr';

export type LauncherSkinId =
  | 'apex_pulse'
  | 'nebula_ring'
  | 'solar_forge'
  | 'cryo_prism'
  | 'void_sovereign';

export type BubbleStyleId =
  | 'cosmic_gloss'
  | 'crystal_facet'
  | 'neon_core'
  | 'solar_ember';

export interface GridCell {
  row: number;
  col: number;
  color: BubbleColor;
  special: SpecialBubbleType;
  /** Armor hits remaining (crystal starts at 2, stone is 99, normal is 1) */
  hp: number;
  /** Unique ID for deterministic rendering & animation */
  id: number;
  /** Pop-in animation timer (seconds) */
  spawnAnim?: number;
  /** Hit flash timer (seconds) */
  flashTimer?: number;
  /** Yay fiziği: hücre merkezinden sapma ve hız */
  ox?: number;
  oy?: number;
  vx?: number;
  vy?: number;
}

export type BubbleGrid = (GridCell | null)[][];

export interface WorldDefinition {
  id: number;
  key:
    | 'neon_garden'
    | 'crystal_galaxy'
    | 'volcanic_orbit'
    | 'cryo_nebula'
    | 'quantum_singularity';
  name: string;
  nameTr: string;
  subtitle: string;
  subtitleTr: string;
  accentHex: string;
  secondaryHex: string;
  levelRange: [number, number];
}

export interface LevelDefinition {
  id: number;
  worldId: number;
  name: string;
  nameTr: string;
  shots: number;
  colors: BubbleColor[];
  starThresholds: [number, number, number];
  goal: LevelGoal;
  bossHp?: number;
  /** '.' boş · R C E A V P renkler · küçük harf = kristal zırh (2 vuruş) · 1-6 = buzlu renk ·
   *  S taş · N nova · L yıldırım · * yıldız çekirdeği · ? renk değiştiren · B bekçi merkezi */
  layout: string[];
  hint?: string;
  hintTr?: string;
}

export interface ChallengeDefinition {
  id: string;
  index: number;
  worldId: number;
  name: string;
  nameTr: string;
  ruleSummary: string;
  ruleSummaryTr: string;
  unlockCampaignLevel: number;
  shots: number;
  colors: BubbleColor[];
  starThresholds: [number, number, number];
  rewardCoins: number;
  layout: string[];
}

export interface CosmeticItem {
  id: LauncherSkinId | BubbleStyleId;
  category: 'launcher' | 'bubble';
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
  costCoins: number;
  unlockStars?: number;
  primaryColor: string;
  accentColor: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  titleTr: string;
  description: string;
  descriptionTr: string;
  rewardCoins: number;
  target: number;
  metric:
    | 'totalPopped'
    | 'totalCascades'
    | 'levelsCleared'
    | 'totalStars'
    | 'bestCombo'
    | 'challengesCleared'
    | 'powerUpsUsed';
}

export interface LevelProgress {
  stars: number;
  bestScore: number;
  completed: boolean;
}

export interface PlayerStats {
  totalPopped: number;
  totalCascades: number;
  bestCombo: number;
  shotsFired: number;
  powerUpsUsed: number;
  gamesPlayed: number;
}

export interface GameSettings {
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  haptics: boolean;
  colorblindSymbols: boolean;
  language: LanguageCode;
  personalizedAdsConsent: boolean;
  privacyConsentAnswered: boolean;
}

export interface SaveDataV2 {
  version: 2;
  coins: number;
  xp: number;
  playerLevel: number;
  highestUnlockedLevel: number;
  levelProgress: Record<number, LevelProgress>;
  challengeProgress: Record<string, LevelProgress>;
  inventory: Record<Exclude<PowerUpId, 'switch'>, number>;
  unlockedCosmetics: string[];
  equippedLauncher: LauncherSkinId;
  equippedBubbleStyle: BubbleStyleId;
  claimedAchievements: string[];
  dailyReward: {
    streak: number;
    lastClaimDate: string | null;
  };
  stats: PlayerStats;
  settings: GameSettings;
}

export interface HudSnapshot {
  mode: GameMode;
  levelId: number;
  challengeId: string | null;
  levelName: string;
  levelNameTr: string;
  worldId: number;
  score: number;
  bestScore: number;
  shotsRemaining: number;
  maxShots: number;
  combo: number;
  maxCombo: number;
  bubblesRemaining: number;
  starThresholds: [number, number, number];
  currentBubble: { color: BubbleColor; special: SpecialBubbleType };
  nextBubble: { color: BubbleColor; special: SpecialBubbleType };
  activePrecision: boolean;
  goal: LevelGoal;
  goalLeft: number;
  goalTotal: number;
  charge: number;
  canSwap: boolean;
}

export interface RunOutcome {
  victory: boolean;
  mode: GameMode;
  levelId: number;
  challengeId: string | null;
  levelName: string;
  levelNameTr: string;
  score: number;
  bestScore: number;
  stars: number;
  coinsEarned: number;
  xpEarned: number;
  maxCombo: number;
  shotsUsed: number;
  shotsBonus: number;
  bubblesPopped: number;
  bubblesDropped: number;
  accuracyPercent: number;
  leveledUp: boolean;
  newPlayerLevel: number;
  extraShotAdUsed: boolean;
}
