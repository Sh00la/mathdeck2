// Persistence and state management
import {
  createDefaultDailySave,
  isValidDateKey,
  recordDailyScoredAttempt,
  type DailyActionKind,
  type DailyDayResult,
  type DailySave,
} from '../game/daily';
import type { QuestLevelProgress, QuestSave } from '../game/worlds';
import type { ThemePreference } from '../theme';

export const SAVE_KEY = 'mathdeck_save_v1';
export const SAVE_CHANGED_EVENT = 'mathdeck:save-changed';

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  theme: ThemePreference;
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.5,
  sfxVolume: 0.8,
  muted: false,
  hapticsEnabled: true,
  reduceMotion: false,
  theme: 'midnight',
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

export interface SaveData {
  version: 1;
  soundEnabled: boolean;
  coins: number;
  bestMoves: Record<string, number>;
  settings: GameSettings;
  quest: QuestSave;
  daily: DailySave;
  stats: Record<string, unknown>;
  learn: LearnProgress;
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
    stats: {},
    learn: {
      tutorialCompleted: false,
      completedLessons: [],
      seenCoachMarks: [],
    },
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
    rawTheme === 'midnight' || rawTheme === 'daylight' || rawTheme === 'auto'
      ? rawTheme
      : DEFAULT_SETTINGS.theme;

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
    stats: sanitizeRecordObject(record.stats),
    learn: sanitizeLearnProgress(record.learn),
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
    stats: {},
    learn: {
      tutorialCompleted: false,
      completedLessons: [],
      seenCoachMarks: [],
    },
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
