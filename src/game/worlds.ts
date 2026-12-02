import type { WorldId } from '../theme';
import type {
  AllowedTargetKind,
  DifficultyConfig,
  DifficultyId,
  SpecialCardConfig,
} from './level';
import type { CardValue } from './types';

export const LEVELS_PER_WORLD = 30;
export const UNLOCK_WORLD_THRESHOLD = 20;

export interface QuestLevelProgress {
  stars: 1 | 2 | 3;
  bestMoves: number;
}

export type QuestSave = Record<number, Record<number, QuestLevelProgress>>;

export type QuestRampMode = 'easy' | 'standard' | 'medium-hard' | 'hard';

export interface QuestWorldDefinition {
  worldIndex: number;
  name: string;
  subtitle: string;
  accentColor: string;
  backdrop: WorldId;
  allowedTargets: AllowedTargetKind[];
  featuredTargets?: AllowedTargetKind[];
  allowedMultiples?: readonly number[];
  allowedCardValues: CardValue[];
  specialCards: Required<SpecialCardConfig>;
  baseTargetCount: number;
  bossTargetCount: number;
  rampMode: QuestRampMode;
}

const VALUES_1_TO_9: CardValue[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const VALUES_1_TO_10: CardValue[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const VALUES_1_TO_12: CardValue[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const VALUES_1_TO_13: CardValue[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export const QUEST_WORLDS: readonly QuestWorldDefinition[] = [
  {
    worldIndex: 1,
    name: 'Warm-Up Valley',
    subtitle: 'Sums, evens & odds',
    accentColor: 'var(--md-mint)',
    backdrop: 'valley',
    allowedTargets: ['SUM_EQ', 'EVEN', 'ODD'],
    featuredTargets: ['SUM_EQ'],
    allowedCardValues: VALUES_1_TO_9,
    specialCards: {
      allowWild: false,
      maxWild: 0,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'easy',
  },
  {
    worldIndex: 2,
    name: 'Multiples Meadow',
    subtitle: 'Adds multiples of 2, 3 & 5',
    accentColor: 'var(--md-gold)',
    backdrop: 'meadow',
    allowedTargets: ['SUM_EQ', 'EVEN', 'ODD', 'MULTIPLE_OF'],
    featuredTargets: ['MULTIPLE_OF'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_10,
    specialCards: {
      allowWild: false,
      maxWild: 0,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 3,
    name: 'Prime Peaks',
    subtitle: 'Adds prime sums',
    accentColor: 'var(--md-violet)',
    backdrop: 'peaks',
    allowedTargets: ['SUM_EQ', 'EVEN', 'ODD', 'MULTIPLE_OF', 'PRIME'],
    featuredTargets: ['PRIME', 'MULTIPLE_OF'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: false,
      maxWild: 0,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 4,
    name: 'Square Harbour',
    subtitle: 'Adds squares & between ranges',
    accentColor: 'var(--md-mint)',
    backdrop: 'valley',
    allowedTargets: [
      'SUM_EQ',
      'EVEN',
      'ODD',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'BETWEEN',
    ],
    featuredTargets: ['SQUARE', 'BETWEEN'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: false,
      maxWild: 0,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 5,
    name: 'Wild Bazaar',
    subtitle: 'Introduces Wild cards',
    accentColor: 'var(--md-violet)',
    backdrop: 'meadow',
    allowedTargets: [
      'SUM_EQ',
      'EVEN',
      'ODD',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'BETWEEN',
    ],
    featuredTargets: ['BETWEEN', 'PRIME'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: true,
      maxWild: 2,
      allowLockedAndKey: false,
      maxLockPairs: 0,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 6,
    name: 'Locksmith Lane',
    subtitle: 'Introduces Locked & Key cards',
    accentColor: 'var(--md-gold)',
    backdrop: 'peaks',
    allowedTargets: [
      'SUM_EQ',
      'EVEN',
      'ODD',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'BETWEEN',
    ],
    featuredTargets: ['SQUARE', 'MULTIPLE_OF'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: true,
      maxWild: 1,
      allowLockedAndKey: true,
      maxLockPairs: 2,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 7,
    name: 'Bridge Town',
    subtitle: 'Adds >, < & divisors',
    accentColor: 'var(--md-coral)',
    backdrop: 'valley',
    allowedTargets: [
      'SUM_EQ',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'BETWEEN',
      'GREATER_THAN',
      'LESS_THAN',
      'DIVISOR_OF',
    ],
    featuredTargets: ['DIVISOR_OF', 'LESS_THAN', 'GREATER_THAN'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: true,
      maxWild: 1,
      allowLockedAndKey: true,
      maxLockPairs: 1,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 8,
    name: 'Algebra Alley',
    subtitle: 'Solve x equations',
    accentColor: 'var(--md-violet)',
    backdrop: 'meadow',
    allowedTargets: [
      'SUM_EQ',
      'MULTIPLE_OF',
      'BETWEEN',
      'DIVISOR_OF',
      'ALGEBRA',
    ],
    featuredTargets: ['ALGEBRA'],
    allowedMultiples: [2, 3, 5],
    allowedCardValues: VALUES_1_TO_12,
    specialCards: {
      allowWild: true,
      maxWild: 1,
      allowLockedAndKey: true,
      maxLockPairs: 1,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'standard',
  },
  {
    worldIndex: 9,
    name: 'Combo Canyon',
    subtitle: 'Every rule & special card',
    accentColor: 'var(--md-coral)',
    backdrop: 'peaks',
    allowedTargets: [
      'SUM_EQ',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'EVEN',
      'ODD',
      'BETWEEN',
      'GREATER_THAN',
      'LESS_THAN',
      'DIVISOR_OF',
      'ALGEBRA',
    ],
    featuredTargets: ['ALGEBRA', 'DIVISOR_OF'],
    allowedMultiples: [2, 3, 4, 5, 6],
    allowedCardValues: VALUES_1_TO_13,
    specialCards: {
      allowWild: true,
      maxWild: 2,
      allowLockedAndKey: true,
      maxLockPairs: 2,
    },
    baseTargetCount: 3,
    bossTargetCount: 4,
    rampMode: 'medium-hard',
  },
  {
    worldIndex: 10,
    name: 'The Grand Mathdeck',
    subtitle: '4 targets · Master boards',
    accentColor: 'var(--md-gold)',
    backdrop: 'peaks',
    allowedTargets: [
      'SUM_EQ',
      'MULTIPLE_OF',
      'PRIME',
      'SQUARE',
      'EVEN',
      'ODD',
      'BETWEEN',
      'GREATER_THAN',
      'LESS_THAN',
      'DIVISOR_OF',
      'ALGEBRA',
    ],
    featuredTargets: ['PRIME', 'SQUARE', 'ALGEBRA', 'DIVISOR_OF'],
    allowedMultiples: [2, 3, 4, 5, 6],
    allowedCardValues: VALUES_1_TO_13,
    specialCards: {
      allowWild: true,
      maxWild: 2,
      allowLockedAndKey: true,
      maxLockPairs: 2,
    },
    baseTargetCount: 4,
    bossTargetCount: 5,
    rampMode: 'hard',
  },
];

export function getQuestWorld(worldIndex: number): QuestWorldDefinition {
  const found = QUEST_WORLDS.find((w) => w.worldIndex === worldIndex);
  return found ?? QUEST_WORLDS[0];
}

export function getQuestLevelSeed(
  worldIndex: number,
  levelNumber: number
): number {
  return worldIndex * 1000 + levelNumber;
}

export function getQuestDifficultyConfig(
  worldIndex: number,
  levelNumber: number
): DifficultyConfig {
  const world = getQuestWorld(worldIndex);
  const clampedLevel = Math.max(1, Math.min(LEVELS_PER_WORLD, levelNumber));
  const isBoss = clampedLevel === LEVELS_PER_WORLD;
  const targetCount = isBoss ? world.bossTargetCount : world.baseTargetCount;

  // Determine difficulty tier from ramp (1-10 Easy-Medium, 11-25 Medium, 26-30 Hard)
  let tierId: DifficultyId;
  let cardsPerColumnRange: [number, number];
  let stockSize: number;
  let targetTotalCards: number;
  let slack: number;

  if (world.rampMode === 'easy') {
    if (clampedLevel <= 10) {
      tierId = 'easy';
      cardsPerColumnRange = [1, 3];
      stockSize = clampedLevel <= 5 ? 2 : 3;
      targetTotalCards = 12 + Math.floor((clampedLevel - 1) * 0.45);
      slack = 4;
    } else if (clampedLevel <= 25) {
      tierId = 'medium';
      cardsPerColumnRange = [2, 3];
      stockSize = 4;
      targetTotalCards = 17 + Math.floor((clampedLevel - 11) * 0.25);
      slack = 3;
    } else if (!isBoss) {
      tierId = 'hard';
      cardsPerColumnRange = [2, 4];
      stockSize = 4;
      targetTotalCards = 21 + (clampedLevel - 26);
      slack = 3;
    } else {
      tierId = 'hard';
      cardsPerColumnRange = [2, 4];
      stockSize = 5;
      targetTotalCards = 25;
      slack = 3;
    }
  } else if (world.rampMode === 'hard') {
    // World 10: Hard mixed, 4 targets, bigger boards (boss: 5 targets, even bigger board)
    tierId = 'hard';
    if (!isBoss) {
      cardsPerColumnRange = [3, 5];
      stockSize = clampedLevel <= 10 ? 6 : 7;
      targetTotalCards = 26 + Math.min(5, Math.floor((clampedLevel - 1) / 6));
      slack = clampedLevel <= 10 ? 3 : 2;
    } else {
      cardsPerColumnRange = [3, 6];
      stockSize = 7;
      targetTotalCards = 33;
      slack = 2;
    }
  } else if (world.rampMode === 'medium-hard') {
    // World 9: Medium-Hard ramp
    if (clampedLevel <= 10) {
      tierId = 'medium';
      cardsPerColumnRange = [2, 4];
      stockSize = 5;
      targetTotalCards = 20 + Math.floor((clampedLevel - 1) * 0.35);
      slack = 3;
    } else if (clampedLevel <= 25) {
      tierId = clampedLevel >= 18 ? 'hard' : 'medium';
      cardsPerColumnRange = [3, 5];
      stockSize = 6;
      targetTotalCards = 24 + Math.floor((clampedLevel - 11) * 0.25);
      slack = 2;
    } else if (!isBoss) {
      tierId = 'hard';
      cardsPerColumnRange = [3, 5];
      stockSize = 6;
      targetTotalCards = 28;
      slack = 2;
    } else {
      tierId = 'hard';
      cardsPerColumnRange = [3, 6];
      stockSize = 7;
      targetTotalCards = 32;
      slack = 2;
    }
  } else {
    // Standard worlds 2..8: 1-10 Easy-Medium, 11-25 Medium, 26-30 Hard (+ boss extra target & bigger board)
    if (clampedLevel <= 10) {
      tierId = clampedLevel <= 4 ? 'easy' : 'medium';
      cardsPerColumnRange = clampedLevel <= 4 ? [1, 3] : [2, 4];
      stockSize = clampedLevel <= 4 ? 3 : 4;
      targetTotalCards = 15 + Math.floor((clampedLevel - 1) * 0.5);
      slack = clampedLevel <= 4 ? 4 : 3;
    } else if (clampedLevel <= 25) {
      tierId = 'medium';
      cardsPerColumnRange = [2, 4];
      stockSize = 5;
      targetTotalCards = 20 + Math.floor((clampedLevel - 11) * 0.28);
      slack = 3;
    } else if (!isBoss) {
      tierId = 'hard';
      cardsPerColumnRange = [3, 5];
      stockSize = 6;
      targetTotalCards = 25 + Math.floor((clampedLevel - 26) * 0.75);
      slack = 2;
    } else {
      tierId = 'hard';
      cardsPerColumnRange = [3, 5];
      stockSize = 7;
      targetTotalCards = 30;
      slack = 2;
    }
  }

  const specialCards: SpecialCardConfig = {
    allowWild: world.specialCards.allowWild,
    maxWild:
      world.specialCards.allowWild && clampedLevel <= 12
        ? Math.min(1, world.specialCards.maxWild)
        : world.specialCards.maxWild,
    allowLockedAndKey: world.specialCards.allowLockedAndKey,
    maxLockPairs:
      world.specialCards.allowLockedAndKey && clampedLevel <= 12
        ? Math.min(1, world.specialCards.maxLockPairs)
        : world.specialCards.maxLockPairs,
  };

  return {
    id: tierId,
    label: isBoss ? `${world.name} Boss` : `${world.name} ${clampedLevel}`,
    columns: 6,
    cardsPerColumnRange,
    stockSize,
    allowedTargets: world.allowedTargets,
    allowedCardValues: world.allowedCardValues,
    slack,
    targetTotalCards,
    specialCards,
    targetCount,
    allowedMultiples: world.allowedMultiples,
    featuredTargets: world.featuredTargets,
  };
}

export function getWorldCompletedCount(
  quest: QuestSave,
  worldIndex: number
): number {
  const worldMap = quest[worldIndex];
  if (!worldMap) return 0;
  let completed = 0;
  for (let lvl = 1; lvl <= LEVELS_PER_WORLD; lvl++) {
    if (worldMap[lvl]) completed++;
  }
  return completed;
}

export function getWorldStars(quest: QuestSave, worldIndex: number): number {
  const worldMap = quest[worldIndex];
  if (!worldMap) return 0;
  let total = 0;
  for (let lvl = 1; lvl <= LEVELS_PER_WORLD; lvl++) {
    const entry = worldMap[lvl];
    if (entry) total += entry.stars;
  }
  return total;
}

export function isWorldUnlocked(quest: QuestSave, worldIndex: number): boolean {
  if (worldIndex <= 1) return true;
  if (worldIndex > QUEST_WORLDS.length) return false;
  return getWorldCompletedCount(quest, worldIndex - 1) >= UNLOCK_WORLD_THRESHOLD;
}

export function isLevelUnlocked(
  quest: QuestSave,
  worldIndex: number,
  levelNumber: number
): boolean {
  if (!isWorldUnlocked(quest, worldIndex)) return false;
  if (levelNumber <= 1) return true;
  if (levelNumber > LEVELS_PER_WORLD) return false;
  return Boolean(quest[worldIndex]?.[levelNumber - 1]);
}

export function getCurrentLevelInWorld(
  quest: QuestSave,
  worldIndex: number
): number {
  const worldMap = quest[worldIndex];
  for (let lvl = 1; lvl <= LEVELS_PER_WORLD; lvl++) {
    if (!worldMap?.[lvl]) return lvl;
  }
  return LEVELS_PER_WORLD;
}

export interface QuestTargetLocation {
  worldIndex: number;
  levelNumber: number;
}

export function getCurrentQuestTarget(quest: QuestSave): QuestTargetLocation {
  // Find the latest unlocked world that still has uncompleted levels,
  // preferring the furthest unlocked world with progress or newly unlocked.
  let highestUnlockedWorld = 1;
  for (let w = 1; w <= QUEST_WORLDS.length; w++) {
    if (isWorldUnlocked(quest, w)) {
      highestUnlockedWorld = w;
    } else {
      break;
    }
  }

  for (let w = highestUnlockedWorld; w >= 1; w--) {
    const worldMap = quest[w];
    for (let lvl = 1; lvl <= LEVELS_PER_WORLD; lvl++) {
      if (!worldMap?.[lvl]) {
        return { worldIndex: w, levelNumber: lvl };
      }
    }
  }

  return {
    worldIndex: QUEST_WORLDS.length,
    levelNumber: LEVELS_PER_WORLD,
  };
}
