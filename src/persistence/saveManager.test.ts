import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimAchievementReward,
  claimDailyReward,
  createDefaultSave,
  recordRunCompletion,
  sanitizeSaveData,
  unlockOrEquipCosmetic,
} from './saveManager';

test('recordRunCompletion awards stars, unlocks next level, and updates XP', () => {
  const initial = createDefaultSave();
  const { nextSave, fullOutcome } = recordRunCompletion(initial, {
    victory: true,
    mode: 'campaign',
    levelId: 1,
    challengeId: null,
    levelName: 'First Orbit',
    levelNameTr: 'İlk Yörünge',
    score: 2200,
    stars: 3,
    coinsEarned: 95,
    xpEarned: 185,
    maxCombo: 4,
    shotsUsed: 8,
    shotsBonus: 2100,
    bubblesPopped: 24,
    bubblesDropped: 4,
    accuracyPercent: 88,
    extraShotAdUsed: false,
  });

  assert.equal(nextSave.highestUnlockedLevel, 2);
  assert.equal(nextSave.levelProgress[1].stars, 3);
  assert.equal(nextSave.coins, initial.coins + 95);
  assert.equal(fullOutcome.leveledUp, true);
  assert.equal(fullOutcome.newPlayerLevel, 2);
});

test('daily reward claim increments streak and prevents double claim on same day', () => {
  const initial = createDefaultSave();
  const first = claimDailyReward(initial);
  assert.equal(first.claimedDay, 1);
  assert.ok(first.coins > 0);

  const second = claimDailyReward(first.nextSave);
  assert.equal(second.coins, 0);
});

test('cosmetic unlock deducts coins and equips skin', () => {
  const initial = createDefaultSave();
  initial.coins = 500;
  const updated = unlockOrEquipCosmetic(initial, 'nebula_ring');
  assert.ok(updated !== null);
  assert.equal(updated.equippedLauncher, 'nebula_ring');
  assert.ok(updated.coins < 500);
});

test('achievement reward claims cleanly once target is reached', () => {
  const initial = createDefaultSave();
  initial.stats.totalPopped = 120;
  const updated = claimAchievementReward(initial, 'first_pop');
  assert.ok(updated !== null);
  assert.ok(updated.coins > initial.coins);
  assert.equal(claimAchievementReward(updated, 'first_pop'), null);
});

test('default save tracks unanswered privacy consent for store compliance', () => {
  const initial = createDefaultSave();
  assert.equal(initial.settings.privacyConsentAnswered, false);
  assert.equal(initial.settings.personalizedAdsConsent, false);
});

test('sanitizeSaveData recovers cleanly from corrupt, negative, or out-of-range fields', () => {
  const fallback = sanitizeSaveData('corrupt_string');
  assert.equal(fallback.version, 2);
  assert.equal(fallback.highestUnlockedLevel, 1);

  const recovered = sanitizeSaveData({
    coins: -500,
    xp: Number.NaN,
    playerLevel: 0,
    highestUnlockedLevel: 999,
    equippedLauncher: 'nonexistent_skin',
    equippedBubbleStyle: 'nebula_ring', // launcher ID placed in bubble slot
    unlockedCosmetics: ['bogus_item', 'nebula_ring'],
    claimedAchievements: ['first_pop', 'fake_ach', 'first_pop'],
    inventory: { precision: -4, nova: 3 },
    levelProgress: {
      1: { stars: 9, bestScore: 1200, completed: true },
      999: { stars: 3, bestScore: 9999, completed: true },
    },
    settings: { sfxVolume: 4.5, musicVolume: -1, language: 'xx' },
  });

  assert.equal(recovered.coins, 0);
  assert.equal(recovered.xp, 0);
  assert.equal(recovered.playerLevel, 1);
  assert.equal(recovered.highestUnlockedLevel, 100);
  assert.equal(recovered.equippedLauncher, 'apex_pulse');
  assert.equal(recovered.equippedBubbleStyle, 'cosmic_gloss');
  assert.deepEqual(recovered.claimedAchievements, ['first_pop']);
  assert.equal(recovered.inventory.precision, 0);
  assert.equal(recovered.inventory.nova, 3);
  assert.equal(recovered.levelProgress[1].stars, 3);
  assert.equal(recovered.levelProgress[999], undefined);
  assert.equal(recovered.settings.sfxVolume, 1);
  assert.equal(recovered.settings.musicVolume, 0);
  assert.ok(recovered.settings.language === 'en' || recovered.settings.language === 'tr');
});
