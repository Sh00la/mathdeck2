// Persistence and state management
import {
  BOOSTER_PRICES,
  PRO_BENEFITS_CONFIG,
  REWARDED_AD_CONFIG,
  getShopProduct,
  type ShopProductId,
} from '../config/economy';
import {
  createDefaultDailySave,
  getUtcDateKey,
  isValidDateKey,
  recordDailyScoredAttempt,
  type DailyActionKind,
  type DailyDayResult,
  type DailySave,
} from '../game/daily';
import type { QuestLevelProgress, QuestSave } from '../game/worlds';
import type { ColorBlindMode, ThemePreference } from '../theme';

export type { ColorBlindMode };

export const SAVE_KEY = 'mathdeck_save_v1';
export const SAVE_CHANGED_EVENT = 'mathdeck:save-changed';

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  theme: ThemePreference;
  colorBlindMode: ColorBlindMode;
  largeNumerals: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.5,
  sfxVolume: 0.8,
  muted: false,
  hapticsEnabled: true,
  reduceMotion: false,
  theme: 'midnight',
  colorBlindMode: 'standard',
  largeNumerals: false,
};

export type CoachMarkMechanic = 'wild' | 'lockedKey' | 'algebra';

export interface LearnProgress {
  tutorialCompleted: boolean;
  completedLessons: number[];
  seenCoachMarks: CoachMarkMechanic[];
}

export const DEFAULT_LEARN_PROGRESS: LearnProgress = {
  tutorialCompleted: false,
  completedLessons: [],
  seenCoachMarks: [],
};

export interface ZenSavedSeed {
  seed: number;
  presetId: 'easy' | 'medium';
}

export interface ZenSave {
  lastSeed: ZenSavedSeed | null;
  recentSeeds: ZenSavedSeed[];
  totalCompleted: number;
}

export interface PairRushSave {
  bestScore: number;
  gamesPlayed: number;
}

export const DEFAULT_ZEN_SAVE: ZenSave = {
  lastSeed: null,
  recentSeeds: [],
  totalCompleted: 0,
};

export const DEFAULT_PAIR_RUSH_SAVE: PairRushSave = {
  bestScore: 0,
  gamesPlayed: 0,
};

export interface EconomyBoostersUsed {
  hintsPaid: number;
  extraRewinds: number;
  plusThreeMoves: number;
  streakFreezesPurchased: number;
}

export interface EconomyInterstitialState {
  lastShownAtMs: number | null;
  levelsCompletedSinceLast: number;
}

export interface EconomySave {
  adsRemoved: boolean;
  starterPackPurchased: boolean;
  starterAdsRemovedUntilMs: number | null;
  proUnlocked: boolean;
  rewardedShopDateKey: number | null;
  rewardedShopCountToday: number;
  proDailyHintsDateKey: number | null;
  proDailyHintsUsedToday: number;
  sessionsStarted: number;
  boostersUsed: EconomyBoostersUsed;
  interstitial: EconomyInterstitialState;
}

export function createDefaultEconomySave(): EconomySave {
  return {
    adsRemoved: false,
    starterPackPurchased: false,
    starterAdsRemovedUntilMs: null,
    proUnlocked: false,
    rewardedShopDateKey: null,
    rewardedShopCountToday: 0,
    proDailyHintsDateKey: null,
    proDailyHintsUsedToday: 0,
    sessionsStarted: 0,
    boostersUsed: {
      hintsPaid: 0,
      extraRewinds: 0,
      plusThreeMoves: 0,
      streakFreezesPurchased: 0,
    },
    interstitial: {
      lastShownAtMs: null,
      levelsCompletedSinceLast: 0,
    },
  };
}

export interface SaveData {
  version: 1;
  soundEnabled: boolean;
  coins: number;
  bestMoves: Record<string, number>;
  settings: GameSettings;
  quest: QuestSave;
  daily: DailySave;
  zen: ZenSave;
  pairRush: PairRushSave;
  stats: Record<string, unknown>;
  learn: LearnProgress;
  economy: EconomySave;
}

function createDefaultSave(): SaveData {
  return {
    version: 1,
    soundEnabled: true,
    coins: 0,
    bestMoves: {},
    settings: { ...DEFAULT_SETTINGS },
    quest: {},
    daily: createDefaultDailySave(),
    zen: { ...DEFAULT_ZEN_SAVE, recentSeeds: [] },
    pairRush: { ...DEFAULT_PAIR_RUSH_SAVE },
    stats: {},
    learn: {
      tutorialCompleted: false,
      completedLessons: [],
      seenCoachMarks: [],
    },
    economy: createDefaultEconomySave(),
  };
}

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function sanitizeSettings(
  raw: unknown,
  legacySoundEnabled?: unknown
): GameSettings {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<GameSettings>)
      : null;

  const fallbackMuted =
    typeof legacySoundEnabled === 'boolean' ? !legacySoundEnabled : false;

  if (!obj) {
    return {
      ...DEFAULT_SETTINGS,
      muted: fallbackMuted,
    };
  }

  const rawTheme = obj.theme;
  const theme: ThemePreference =
    rawTheme === 'midnight' ||
    rawTheme === 'daylight' ||
    rawTheme === 'aurora' ||
    rawTheme === 'ember' ||
    rawTheme === 'auto'
      ? rawTheme
      : DEFAULT_SETTINGS.theme;

  const rawColorMode = obj.colorBlindMode;
  const colorBlindMode: ColorBlindMode =
    rawColorMode === 'standard' ||
    rawColorMode === 'colorblind' ||
    rawColorMode === 'high_contrast'
      ? rawColorMode
      : DEFAULT_SETTINGS.colorBlindMode;

  return {
    musicVolume: clamp01(obj.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(obj.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    muted: typeof obj.muted === 'boolean' ? obj.muted : fallbackMuted,
    hapticsEnabled:
      typeof obj.hapticsEnabled === 'boolean'
        ? obj.hapticsEnabled
        : DEFAULT_SETTINGS.hapticsEnabled,
    reduceMotion:
      typeof obj.reduceMotion === 'boolean'
        ? obj.reduceMotion
        : DEFAULT_SETTINGS.reduceMotion,
    theme,
    colorBlindMode,
    largeNumerals:
      typeof obj.largeNumerals === 'boolean'
        ? obj.largeNumerals
        : DEFAULT_SETTINGS.largeNumerals,
  };
}

function sanitizeBestMoves(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      result[key] = Math.floor(value);
    }
  }
  return result;
}

function sanitizeQuestSave(raw: unknown): QuestSave {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: QuestSave = {};
  for (const [worldKey, worldVal] of Object.entries(
    raw as Record<string, unknown>
  )) {
    const worldIndex = Number(worldKey);
    if (
      !Number.isInteger(worldIndex) ||
      worldIndex < 1 ||
      worldIndex > 10 ||
      !worldVal ||
      typeof worldVal !== 'object' ||
      Array.isArray(worldVal)
    ) {
      continue;
    }

    const levelMap: Record<number, QuestLevelProgress> = {};
    for (const [lvlKey, lvlVal] of Object.entries(
      worldVal as Record<string, unknown>
    )) {
      const levelNumber = Number(lvlKey);
      if (
        !Number.isInteger(levelNumber) ||
        levelNumber < 1 ||
        levelNumber > 30 ||
        !lvlVal ||
        typeof lvlVal !== 'object' ||
        Array.isArray(lvlVal)
      ) {
        continue;
      }
      const entry = lvlVal as Partial<QuestLevelProgress>;
      const rawStars = entry.stars;
      const rawBest = entry.bestMoves;
      if (
        (rawStars === 1 || rawStars === 2 || rawStars === 3) &&
        typeof rawBest === 'number' &&
        Number.isFinite(rawBest) &&
        rawBest > 0
      ) {
        levelMap[levelNumber] = {
          stars: rawStars,
          bestMoves: Math.floor(rawBest),
        };
      }
    }

    if (Object.keys(levelMap).length > 0) {
      result[worldIndex] = levelMap;
    }
  }
  return result;
}

function sanitizeRecordObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return { ...(raw as Record<string, unknown>) };
}

function isDailyActionKind(value: unknown): value is DailyActionKind {
  return (
    value === 'clear' ||
    value === 'draw' ||
    value === 'park' ||
    value === 'reject'
  );
}

function sanitizeDailySave(raw: unknown): DailySave {
  const defaults = createDefaultDailySave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const obj = raw as Partial<DailySave>;

  const currentStreak =
    typeof obj.currentStreak === 'number' &&
    Number.isFinite(obj.currentStreak) &&
    obj.currentStreak >= 0
      ? Math.floor(obj.currentStreak)
      : 0;
  const longestStreak =
    typeof obj.longestStreak === 'number' &&
    Number.isFinite(obj.longestStreak) &&
    obj.longestStreak >= 0
      ? Math.max(currentStreak, Math.floor(obj.longestStreak))
      : currentStreak;
  const lastCompletedDateKey =
    typeof obj.lastCompletedDateKey === 'number' &&
    isValidDateKey(obj.lastCompletedDateKey)
      ? obj.lastCompletedDateKey
      : null;
  const streakFreezes =
    typeof obj.streakFreezes === 'number' &&
    Number.isFinite(obj.streakFreezes) &&
    obj.streakFreezes >= 0
      ? Math.floor(obj.streakFreezes)
      : 0;

  const freezeDatesSet = new Set<number>();
  if (Array.isArray(obj.freezeUsedDates)) {
    for (const item of obj.freezeUsedDates) {
      if (typeof item === 'number' && isValidDateKey(item)) {
        freezeDatesSet.add(item);
      }
    }
  }

  const results: Record<string, DailyDayResult> = {};
  if (obj.results && typeof obj.results === 'object' && !Array.isArray(obj.results)) {
    for (const [key, entryRaw] of Object.entries(
      obj.results as Record<string, unknown>
    )) {
      const dateKey = Number(key);
      if (
        !isValidDateKey(dateKey) ||
        !entryRaw ||
        typeof entryRaw !== 'object' ||
        Array.isArray(entryRaw)
      ) {
        continue;
      }
      const entry = entryRaw as Partial<DailyDayResult>;
      const rawStars = entry.stars;
      const stars: 0 | 1 | 2 | 3 =
        rawStars === 0 || rawStars === 1 || rawStars === 2 || rawStars === 3
          ? rawStars
          : 0;
      const actionLog = Array.isArray(entry.actionLog)
        ? entry.actionLog.filter(isDailyActionKind)
        : [];
      results[String(dateKey)] = {
        dateKey,
        puzzleNumber:
          typeof entry.puzzleNumber === 'number' &&
          Number.isFinite(entry.puzzleNumber) &&
          entry.puzzleNumber >= 1
            ? Math.floor(entry.puzzleNumber)
            : 1,
        scoredAttempted: Boolean(entry.scoredAttempted),
        won: Boolean(entry.won),
        stars,
        movesUsed:
          typeof entry.movesUsed === 'number' &&
          Number.isFinite(entry.movesUsed) &&
          entry.movesUsed >= 0
            ? Math.floor(entry.movesUsed)
            : 0,
        par:
          typeof entry.par === 'number' &&
          Number.isFinite(entry.par) &&
          entry.par >= 0
            ? Math.floor(entry.par)
            : 0,
        bestStreak:
          typeof entry.bestStreak === 'number' &&
          Number.isFinite(entry.bestStreak) &&
          entry.bestStreak >= 0
            ? Math.floor(entry.bestStreak)
            : 0,
        cardsCleared:
          typeof entry.cardsCleared === 'number' &&
          Number.isFinite(entry.cardsCleared) &&
          entry.cardsCleared >= 0
            ? Math.floor(entry.cardsCleared)
            : 0,
        actionLog,
      };
    }
  }

  return {
    currentStreak,
    longestStreak,
    lastCompletedDateKey,
    streakFreezes,
    freezeUsedDates: Array.from(freezeDatesSet).sort((a, b) => a - b),
    results,
  };
}

function sanitizeLearnProgress(raw: unknown): LearnProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      tutorialCompleted: false,
      completedLessons: [],
      seenCoachMarks: [],
    };
  }
  const obj = raw as Partial<LearnProgress>;
  const completedSet = new Set<number>();
  if (Array.isArray(obj.completedLessons)) {
    for (const item of obj.completedLessons) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 5) {
        completedSet.add(item);
      }
    }
  }
  const seenSet = new Set<CoachMarkMechanic>();
  if (Array.isArray(obj.seenCoachMarks)) {
    for (const item of obj.seenCoachMarks) {
      if (item === 'wild' || item === 'lockedKey' || item === 'algebra') {
        seenSet.add(item);
      }
    }
  }
  return {
    tutorialCompleted: Boolean(obj.tutorialCompleted),
    completedLessons: Array.from(completedSet).sort((a, b) => a - b),
    seenCoachMarks: Array.from(seenSet),
  };
}

function sanitizeZenSeed(raw: unknown): ZenSavedSeed | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<ZenSavedSeed>;
  if (
    typeof obj.seed !== 'number' ||
    !Number.isFinite(obj.seed) ||
    obj.seed < 1
  ) {
    return null;
  }
  const presetId: 'easy' | 'medium' =
    obj.presetId === 'medium' ? 'medium' : 'easy';
  return {
    seed: Math.floor(obj.seed),
    presetId,
  };
}

function sanitizeZenSave(raw: unknown): ZenSave {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ZEN_SAVE, recentSeeds: [] };
  }
  const obj = raw as Partial<ZenSave>;
  const lastSeed = sanitizeZenSeed(obj.lastSeed);
  const recentSeeds: ZenSavedSeed[] = [];
  const seenKeys = new Set<string>();
  if (Array.isArray(obj.recentSeeds)) {
    for (const item of obj.recentSeeds) {
      const sanitized = sanitizeZenSeed(item);
      if (!sanitized) continue;
      const key = `${sanitized.presetId}:${sanitized.seed}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        recentSeeds.push(sanitized);
      }
      if (recentSeeds.length >= 20) break;
    }
  }
  const totalCompleted =
    typeof obj.totalCompleted === 'number' &&
    Number.isFinite(obj.totalCompleted) &&
    obj.totalCompleted >= 0
      ? Math.floor(obj.totalCompleted)
      : 0;
  return {
    lastSeed,
    recentSeeds,
    totalCompleted,
  };
}

function sanitizePairRushSave(raw: unknown): PairRushSave {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_PAIR_RUSH_SAVE };
  }
  const obj = raw as Partial<PairRushSave>;
  const bestScore =
    typeof obj.bestScore === 'number' &&
    Number.isFinite(obj.bestScore) &&
    obj.bestScore >= 0
      ? Math.floor(obj.bestScore)
      : 0;
  const gamesPlayed =
    typeof obj.gamesPlayed === 'number' &&
    Number.isFinite(obj.gamesPlayed) &&
    obj.gamesPlayed >= 0
      ? Math.floor(obj.gamesPlayed)
      : 0;
  return {
    bestScore,
    gamesPlayed,
  };
}

function sanitizeNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

function sanitizeEconomySave(raw: unknown): EconomySave {
  const defaults = createDefaultEconomySave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const obj = raw as Partial<EconomySave>;
  const rawBoosters =
    obj.boostersUsed &&
    typeof obj.boostersUsed === 'object' &&
    !Array.isArray(obj.boostersUsed)
      ? (obj.boostersUsed as Partial<EconomyBoostersUsed>)
      : {};
  const rawInterstitial =
    obj.interstitial &&
    typeof obj.interstitial === 'object' &&
    !Array.isArray(obj.interstitial)
      ? (obj.interstitial as Partial<EconomyInterstitialState>)
      : {};

  return {
    adsRemoved: Boolean(obj.adsRemoved),
    starterPackPurchased: Boolean(obj.starterPackPurchased),
    starterAdsRemovedUntilMs:
      typeof obj.starterAdsRemovedUntilMs === 'number' &&
      Number.isFinite(obj.starterAdsRemovedUntilMs) &&
      obj.starterAdsRemovedUntilMs > 0
        ? Math.floor(obj.starterAdsRemovedUntilMs)
        : null,
    proUnlocked: Boolean(obj.proUnlocked),
    rewardedShopDateKey:
      typeof obj.rewardedShopDateKey === 'number' &&
      isValidDateKey(obj.rewardedShopDateKey)
        ? obj.rewardedShopDateKey
        : null,
    rewardedShopCountToday: sanitizeNonNegativeInt(obj.rewardedShopCountToday, 0),
    proDailyHintsDateKey:
      typeof obj.proDailyHintsDateKey === 'number' &&
      isValidDateKey(obj.proDailyHintsDateKey)
        ? obj.proDailyHintsDateKey
        : null,
    proDailyHintsUsedToday: sanitizeNonNegativeInt(obj.proDailyHintsUsedToday, 0),
    sessionsStarted: sanitizeNonNegativeInt(obj.sessionsStarted, 0),
    boostersUsed: {
      hintsPaid: sanitizeNonNegativeInt(rawBoosters.hintsPaid, 0),
      extraRewinds: sanitizeNonNegativeInt(rawBoosters.extraRewinds, 0),
      plusThreeMoves: sanitizeNonNegativeInt(rawBoosters.plusThreeMoves, 0),
      streakFreezesPurchased: sanitizeNonNegativeInt(
        rawBoosters.streakFreezesPurchased,
        0
      ),
    },
    interstitial: {
      lastShownAtMs:
        typeof rawInterstitial.lastShownAtMs === 'number' &&
        Number.isFinite(rawInterstitial.lastShownAtMs) &&
        rawInterstitial.lastShownAtMs >= 0
          ? Math.floor(rawInterstitial.lastShownAtMs)
          : null,
      levelsCompletedSinceLast: sanitizeNonNegativeInt(
        rawInterstitial.levelsCompletedSinceLast,
        0
      ),
    },
  };
}

/**
 * Schema migration hook for persisted saves.
 * Safely normalizes v0/legacy shapes and future schema versions into SaveData v1.
 */
export function migrate(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultSave();
  }

  const record = raw as Record<string, unknown>;
  const settings = sanitizeSettings(record.settings, record.soundEnabled);
  const coins =
    typeof record.coins === 'number' &&
    Number.isFinite(record.coins) &&
    record.coins >= 0
      ? Math.floor(record.coins)
      : 0;

  return {
    version: 1,
    soundEnabled: !settings.muted,
    coins,
    bestMoves: sanitizeBestMoves(record.bestMoves),
    settings,
    quest: sanitizeQuestSave(record.quest),
    daily: sanitizeDailySave(record.daily),
    zen: sanitizeZenSave(record.zen),
    pairRush: sanitizePairRushSave(record.pairRush),
    stats: sanitizeRecordObject(record.stats),
    learn: sanitizeLearnProgress(record.learn),
    economy: sanitizeEconomySave(record.economy),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return createDefaultSave();
    }
    const parsed: unknown = JSON.parse(raw);
    return migrate(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SAVE_CHANGED_EVENT));
    }
  } catch {
    // Ignore storage write errors
  }
}

export function updateSavedSettings(
  patch: Partial<GameSettings>
): GameSettings {
  const current = loadSave();
  const nextSettings = sanitizeSettings({
    ...current.settings,
    ...patch,
  });
  writeSave({
    ...current,
    soundEnabled: !nextSettings.muted,
    settings: nextSettings,
  });
  return nextSettings;
}

export function resetProgress(): SaveData {
  const current = loadSave();
  const cleared: SaveData = {
    version: 1,
    soundEnabled: current.soundEnabled,
    coins: 0,
    bestMoves: {},
    settings: current.settings,
    quest: {},
    daily: createDefaultDailySave(),
    zen: { ...DEFAULT_ZEN_SAVE, recentSeeds: [] },
    pairRush: { ...DEFAULT_PAIR_RUSH_SAVE },
    stats: {},
    learn: {
      tutorialCompleted: false,
      completedLessons: [],
      seenCoachMarks: [],
    },
    economy: createDefaultEconomySave(),
  };
  writeSave(cleared);
  return cleared;
}

export function markTutorialCompleted(): SaveData {
  const current = loadSave();
  const next: SaveData = {
    ...current,
    learn: {
      ...current.learn,
      tutorialCompleted: true,
    },
  };
  writeSave(next);
  return next;
}

export function markLessonCompleted(lessonId: number): SaveData {
  const current = loadSave();
  const completed = new Set(current.learn.completedLessons);
  if (lessonId >= 1 && lessonId <= 5) {
    completed.add(lessonId);
  }
  const next: SaveData = {
    ...current,
    learn: {
      ...current.learn,
      tutorialCompleted:
        current.learn.tutorialCompleted || lessonId === 5 || completed.size >= 5,
      completedLessons: Array.from(completed).sort((a, b) => a - b),
    },
  };
  writeSave(next);
  return next;
}

export function markCoachMarkSeen(mechanic: CoachMarkMechanic): SaveData {
  const current = loadSave();
  const seen = new Set(current.learn.seenCoachMarks);
  seen.add(mechanic);
  const next: SaveData = {
    ...current,
    learn: {
      ...current.learn,
      seenCoachMarks: Array.from(seen),
    },
  };
  writeSave(next);
  return next;
}

export function calculateCoinReward(
  stars: 1 | 2 | 3,
  movesUsed: number,
  par: number
): number {
  const starCoins = stars * 10;
  const parBonus = movesUsed < par ? 5 : 0;
  return starCoins + parBonus;
}

export function getLevelBestKey(presetId: string, seedUsed: number): string {
  return `${presetId}:${seedUsed}`;
}

export interface WinRecordResult {
  save: SaveData;
  isNewBest: boolean;
  previousBest: number | null;
}

export function recordLevelWin(
  levelKey: string,
  movesUsed: number,
  coinsEarned: number
): WinRecordResult {
  const current = loadSave();
  const prevRaw = current.bestMoves[levelKey];
  const previousBest =
    typeof prevRaw === 'number' && Number.isFinite(prevRaw) ? prevRaw : null;
  const isNewBest = previousBest !== null && movesUsed < previousBest;
  const nextBest =
    previousBest === null ? movesUsed : Math.min(previousBest, movesUsed);

  const nextSave: SaveData = {
    ...current,
    coins: current.coins + Math.max(0, Math.floor(coinsEarned)),
    bestMoves: {
      ...current.bestMoves,
      [levelKey]: nextBest,
    },
  };
  writeSave(nextSave);
  return {
    save: nextSave,
    isNewBest,
    previousBest,
  };
}

export function recordQuestLevelWin(
  worldIndex: number,
  levelNumber: number,
  stars: 1 | 2 | 3,
  movesUsed: number,
  coinsEarned: number
): WinRecordResult {
  const current = loadSave();
  const existingWorld = current.quest[worldIndex] ?? {};
  const existingLevel = existingWorld[levelNumber];
  const previousBest = existingLevel ? existingLevel.bestMoves : null;
  const isNewBest = previousBest !== null && movesUsed < previousBest;
  const nextBestMoves =
    previousBest === null ? movesUsed : Math.min(previousBest, movesUsed);
  const nextStars = (
    existingLevel ? Math.max(existingLevel.stars, stars) : stars
  ) as 1 | 2 | 3;

  const questKey = `quest:${worldIndex}:${levelNumber}`;
  const prevWins =
    typeof current.stats.wins === 'number' && Number.isFinite(current.stats.wins)
      ? current.stats.wins
      : 0;

  const nextSave: SaveData = {
    ...current,
    coins: current.coins + Math.max(0, Math.floor(coinsEarned)),
    bestMoves: {
      ...current.bestMoves,
      [questKey]: nextBestMoves,
    },
    quest: {
      ...current.quest,
      [worldIndex]: {
        ...existingWorld,
        [levelNumber]: {
          stars: nextStars,
          bestMoves: nextBestMoves,
        },
      },
    },
    stats: {
      ...current.stats,
      wins: prevWins + 1,
    },
    economy: {
      ...current.economy,
      interstitial: {
        ...current.economy.interstitial,
        levelsCompletedSinceLast:
          current.economy.interstitial.levelsCompletedSinceLast + 1,
      },
    },
  };

  writeSave(nextSave);
  return {
    save: nextSave,
    isNewBest,
    previousBest,
  };
}

export interface DailySaveResult {
  save: SaveData;
  countedAsFirstScored: boolean;
}

export function recordDailyResult(
  result: DailyDayResult,
  coinsEarnedIfWon: number
): DailySaveResult {
  const current = loadSave();
  const { nextDaily, countedAsFirstScored } = recordDailyScoredAttempt(
    current.daily,
    result
  );
  if (!countedAsFirstScored) {
    return {
      save: current,
      countedAsFirstScored: false,
    };
  }

  const coinsToAdd =
    result.won && coinsEarnedIfWon > 0 ? Math.floor(coinsEarnedIfWon) : 0;
  const nextSave: SaveData = {
    ...current,
    coins: current.coins + coinsToAdd,
    daily: nextDaily,
  };
  writeSave(nextSave);
  return {
    save: nextSave,
    countedAsFirstScored: true,
  };
}

export function recordZenLevelPlayed(
  seed: number,
  presetId: 'easy' | 'medium'
): SaveData {
  const current = loadSave();
  const entry: ZenSavedSeed = { seed: Math.max(1, Math.floor(seed)), presetId };
  const key = `${entry.presetId}:${entry.seed}`;
  const filtered = current.zen.recentSeeds.filter(
    (s) => `${s.presetId}:${s.seed}` !== key
  );
  const nextSave: SaveData = {
    ...current,
    zen: {
      ...current.zen,
      lastSeed: entry,
      recentSeeds: [entry, ...filtered].slice(0, 20),
    },
  };
  writeSave(nextSave);
  return nextSave;
}

export function recordZenLevelCompleted(
  seed: number,
  presetId: 'easy' | 'medium'
): SaveData {
  const current = loadSave();
  const entry: ZenSavedSeed = { seed: Math.max(1, Math.floor(seed)), presetId };
  const key = `${entry.presetId}:${entry.seed}`;
  const filtered = current.zen.recentSeeds.filter(
    (s) => `${s.presetId}:${s.seed}` !== key
  );
  const nextSave: SaveData = {
    ...current,
    zen: {
      lastSeed: entry,
      recentSeeds: [entry, ...filtered].slice(0, 20),
      totalCompleted: current.zen.totalCompleted + 1,
    },
  };
  writeSave(nextSave);
  return nextSave;
}

export interface PairRushSaveResult {
  save: SaveData;
  isNewBest: boolean;
  previousBest: number;
}

export function recordPairRushScore(score: number): PairRushSaveResult {
  const current = loadSave();
  const cleanScore = Math.max(0, Math.floor(score));
  const previousBest = current.pairRush.bestScore;
  const isNewBest = cleanScore > 0 && cleanScore > previousBest;
  const nextBest = Math.max(previousBest, cleanScore);

  const nextSave: SaveData = {
    ...current,
    pairRush: {
      bestScore: nextBest,
      gamesPlayed: current.pairRush.gamesPlayed + 1,
    },
  };
  writeSave(nextSave);
  return {
    save: nextSave,
    isNewBest,
    previousBest,
  };
}

export function hasActiveAdsRemoved(
  save: SaveData,
  nowMs: number = Date.now()
): boolean {
  if (save.economy.adsRemoved) return true;
  const until = save.economy.starterAdsRemovedUntilMs;
  return until !== null && nowMs < until;
}

export function grantCoins(amount: number): SaveData {
  const clean = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const current = loadSave();
  if (clean === 0) return current;
  const nextSave: SaveData = {
    ...current,
    coins: current.coins + clean,
  };
  writeSave(nextSave);
  return nextSave;
}

export function spendCoins(
  amount: number,
  boosterKey?: keyof EconomyBoostersUsed
): { ok: boolean; save: SaveData } {
  const clean = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const current = loadSave();
  if (current.coins < clean) {
    return { ok: false, save: current };
  }
  const nextCoins = Math.max(0, current.coins - clean);
  const nextBoosters = boosterKey
    ? {
        ...current.economy.boostersUsed,
        [boosterKey]: current.economy.boostersUsed[boosterKey] + 1,
      }
    : current.economy.boostersUsed;

  const nextSave: SaveData = {
    ...current,
    coins: nextCoins,
    economy: {
      ...current.economy,
      boostersUsed: nextBoosters,
    },
  };
  writeSave(nextSave);
  return { ok: true, save: nextSave };
}

export function purchaseStreakFreeze(): {
  ok: boolean;
  reason?: 'max_stack' | 'insufficient_coins';
  save: SaveData;
} {
  const current = loadSave();
  if (current.daily.streakFreezes >= BOOSTER_PRICES.streakFreezeMaxStack) {
    return { ok: false, reason: 'max_stack', save: current };
  }
  if (current.coins < BOOSTER_PRICES.streakFreeze) {
    return { ok: false, reason: 'insufficient_coins', save: current };
  }
  const nextSave: SaveData = {
    ...current,
    coins: Math.max(0, current.coins - BOOSTER_PRICES.streakFreeze),
    daily: {
      ...current.daily,
      streakFreezes: current.daily.streakFreezes + 1,
    },
    economy: {
      ...current.economy,
      boostersUsed: {
        ...current.economy.boostersUsed,
        streakFreezesPurchased:
          current.economy.boostersUsed.streakFreezesPurchased + 1,
      },
    },
  };
  writeSave(nextSave);
  return { ok: true, save: nextSave };
}

export function getShopRewardedRemainingToday(
  save: SaveData = loadSave(),
  dateKey: number = getUtcDateKey()
): number {
  const used =
    save.economy.rewardedShopDateKey === dateKey
      ? save.economy.rewardedShopCountToday
      : 0;
  return Math.max(0, REWARDED_AD_CONFIG.shopMaxPerDay - used);
}

export function recordShopRewardedWatch(
  dateKey: number = getUtcDateKey()
): {
  ok: boolean;
  remainingToday: number;
  save: SaveData;
} {
  const current = loadSave();
  const usedToday =
    current.economy.rewardedShopDateKey === dateKey
      ? current.economy.rewardedShopCountToday
      : 0;
  if (usedToday >= REWARDED_AD_CONFIG.shopMaxPerDay) {
    return {
      ok: false,
      remainingToday: 0,
      save: current,
    };
  }
  const nextCount = usedToday + 1;
  const nextSave: SaveData = {
    ...current,
    coins: current.coins + REWARDED_AD_CONFIG.shopCoinsAmount,
    economy: {
      ...current.economy,
      rewardedShopDateKey: dateKey,
      rewardedShopCountToday: nextCount,
    },
  };
  writeSave(nextSave);
  return {
    ok: true,
    remainingToday: Math.max(0, REWARDED_AD_CONFIG.shopMaxPerDay - nextCount),
    save: nextSave,
  };
}

export function getProDailyHintsRemaining(
  save: SaveData = loadSave(),
  dateKey: number = getUtcDateKey()
): number {
  if (!save.economy.proUnlocked) return 0;
  const used =
    save.economy.proDailyHintsDateKey === dateKey
      ? save.economy.proDailyHintsUsedToday
      : 0;
  return Math.max(0, PRO_BENEFITS_CONFIG.dailyExtraHintsPerDay - used);
}

export function consumeProDailyHint(
  dateKey: number = getUtcDateKey()
): {
  ok: boolean;
  remaining: number;
  save: SaveData;
} {
  const current = loadSave();
  if (!current.economy.proUnlocked) {
    return { ok: false, remaining: 0, save: current };
  }
  const used =
    current.economy.proDailyHintsDateKey === dateKey
      ? current.economy.proDailyHintsUsedToday
      : 0;
  if (used >= PRO_BENEFITS_CONFIG.dailyExtraHintsPerDay) {
    return { ok: false, remaining: 0, save: current };
  }
  const nextUsed = used + 1;
  const nextSave: SaveData = {
    ...current,
    economy: {
      ...current.economy,
      proDailyHintsDateKey: dateKey,
      proDailyHintsUsedToday: nextUsed,
    },
  };
  writeSave(nextSave);
  return {
    ok: true,
    remaining: Math.max(0, PRO_BENEFITS_CONFIG.dailyExtraHintsPerDay - nextUsed),
    save: nextSave,
  };
}

export function applyShopProductPurchase(
  productId: ShopProductId,
  nowMs: number = Date.now()
): {
  ok: boolean;
  reason?: 'already_purchased';
  save: SaveData;
} {
  const product = getShopProduct(productId);
  const current = loadSave();

  if (product.id === 'starter_pack' && current.economy.starterPackPurchased) {
    return { ok: false, reason: 'already_purchased', save: current };
  }
  if (product.id === 'remove_ads' && current.economy.adsRemoved) {
    return { ok: false, reason: 'already_purchased', save: current };
  }
  if (product.id === 'pro_lifetime' && current.economy.proUnlocked) {
    return { ok: false, reason: 'already_purchased', save: current };
  }

  const coinsToAdd = product.coinsGranted ?? 0;
  const freezesToAdd = product.streakFreezesGranted ?? 0;
  const nextStarterUntil = product.removeAdsDays
    ? Math.max(
        current.economy.starterAdsRemovedUntilMs ?? 0,
        nowMs + product.removeAdsDays * 24 * 60 * 60 * 1000
      )
    : current.economy.starterAdsRemovedUntilMs;

  const nextSave: SaveData = {
    ...current,
    coins: current.coins + coinsToAdd,
    daily: {
      ...current.daily,
      streakFreezes: current.daily.streakFreezes + freezesToAdd,
    },
    economy: {
      ...current.economy,
      adsRemoved:
        current.economy.adsRemoved || Boolean(product.removeAdsPermanent),
      starterPackPurchased:
        current.economy.starterPackPurchased || product.id === 'starter_pack',
      starterAdsRemovedUntilMs: nextStarterUntil,
      proUnlocked: current.economy.proUnlocked || Boolean(product.unlocksPro),
    },
  };

  writeSave(nextSave);
  return { ok: true, save: nextSave };
}

export function recordInterstitialShown(nowMs: number = Date.now()): SaveData {
  const current = loadSave();
  const nextSave: SaveData = {
    ...current,
    economy: {
      ...current.economy,
      interstitial: {
        lastShownAtMs: Math.max(0, Math.floor(nowMs)),
        levelsCompletedSinceLast: 0,
      },
    },
  };
  writeSave(nextSave);
  return nextSave;
}


