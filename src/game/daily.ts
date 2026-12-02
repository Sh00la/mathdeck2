// Pure UI-free Daily Deck date, difficulty rotation, streak, and share-grid logic

import {
  DIFFICULTY_PRESETS,
  generateLevel,
  type DifficultyConfig,
  type GeneratedLevel,
} from './level';

export const DAILY_EPOCH_DATE_KEY = 20261201;

const MS_PER_DAY = 86_400_000;

export type DailyActionKind = 'clear' | 'draw' | 'park' | 'reject';

export interface DailyDayResult {
  dateKey: number;
  puzzleNumber: number;
  scoredAttempted: boolean;
  won: boolean;
  stars: 0 | 1 | 2 | 3;
  movesUsed: number;
  par: number;
  bestStreak: number;
  cardsCleared: number;
  actionLog: DailyActionKind[];
}

export interface DailySave {
  currentStreak: number;
  longestStreak: number;
  lastCompletedDateKey: number | null;
  streakFreezes: number;
  freezeUsedDates: number[];
  results: Record<string, DailyDayResult>;
}

export interface DailyCalendarDay {
  dateKey: number;
  dayOfMonth: number;
  weekdayShort: string;
  isToday: boolean;
  status: 'won' | 'frozen' | 'attempted' | 'missed' | 'pending';
  stars: 0 | 1 | 2 | 3;
}

export interface DailyUnlockInfo {
  msRemaining: number;
  countdownText: string;
  localUnlockTimeText: string;
  nextDateKey: number;
}

export const DAILY_SUNDAY_CONFIG: DifficultyConfig = {
  id: 'hard',
  label: 'Sunday Mixed',
  columns: 6,
  cardsPerColumnRange: [2, 4],
  stockSize: 6,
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
  allowedCardValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  slack: 3,
  targetTotalCards: 25,
  specialCards: {
    allowWild: true,
    maxWild: 2,
    allowLockedAndKey: true,
    maxLockPairs: 2,
  },
};

export function createDefaultDailySave(): DailySave {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDateKey: null,
    streakFreezes: 0,
    freezeUsedDates: [],
    results: {},
  };
}

export function isValidDateKey(dateKey: number): boolean {
  if (!Number.isInteger(dateKey) || dateKey < 19700101 || dateKey > 29991231) {
    return false;
  }
  const year = Math.floor(dateKey / 10000);
  const month = Math.floor((dateKey % 10000) / 100);
  const day = dateKey % 100;
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function dateKeyToUtcMs(dateKey: number): number {
  const year = Math.floor(dateKey / 10000);
  const month = Math.floor((dateKey % 10000) / 100);
  const day = dateKey % 100;
  return Date.UTC(year, month - 1, day);
}

export function dateKeyToUtcDate(dateKey: number): Date {
  return new Date(dateKeyToUtcMs(dateKey));
}

export function utcDateToKey(date: Date = new Date()): number {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return year * 10000 + month * 100 + day;
}

export function getUtcDateKey(date: Date = new Date()): number {
  return utcDateToKey(date);
}

export function diffDaysUtcKeys(fromKey: number, toKey: number): number {
  return Math.round(
    (dateKeyToUtcMs(toKey) - dateKeyToUtcMs(fromKey)) / MS_PER_DAY
  );
}

export function addDaysUtcKey(dateKey: number, deltaDays: number): number {
  const ms = dateKeyToUtcMs(dateKey) + deltaDays * MS_PER_DAY;
  return utcDateToKey(new Date(ms));
}

export function getPuzzleNumber(dateKey: number): number {
  return Math.max(1, diffDaysUtcKeys(DAILY_EPOCH_DATE_KEY, dateKey) + 1);
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function getDailyWeekdayLabel(dateKey: number): string {
  const day = dateKeyToUtcDate(dateKey).getUTCDay();
  return WEEKDAY_NAMES[day];
}

export function getDailyDifficultyConfig(dateKey: number): DifficultyConfig {
  const utcDay = dateKeyToUtcDate(dateKey).getUTCDay();
  if (utcDay === 1 || utcDay === 2) {
    return DIFFICULTY_PRESETS.easy;
  }
  if (utcDay === 3 || utcDay === 4) {
    return DIFFICULTY_PRESETS.medium;
  }
  if (utcDay === 5 || utcDay === 6) {
    return DIFFICULTY_PRESETS.hard;
  }
  return DAILY_SUNDAY_CONFIG;
}

export function generateDailyLevel(dateKey: number): GeneratedLevel {
  const config = getDailyDifficultyConfig(dateKey);
  const generated = generateLevel(dateKey, config);
  const puzzleNumber = getPuzzleNumber(dateKey);
  return {
    ...generated,
    state: {
      ...generated.state,
      levelNumber: puzzleNumber,
    },
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getNextDailyUnlockInfo(now: Date = new Date()): DailyUnlockInfo {
  const nextUtcMidnightMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  const msRemaining = Math.max(0, nextUtcMidnightMs - now.getTime());
  const totalSeconds = Math.floor(msRemaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const nextDate = new Date(nextUtcMidnightMs);

  let localUnlockTimeText = '';
  try {
    localUnlockTimeText = nextDate.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    localUnlockTimeText = '00:00 UTC';
  }

  return {
    msRemaining,
    countdownText: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
    localUnlockTimeText,
    nextDateKey: utcDateToKey(nextDate),
  };
}

export function getEffectiveStreak(daily: DailySave, todayKey: number): number {
  if (daily.lastCompletedDateKey === null) {
    return 0;
  }
  const gap = diffDaysUtcKeys(daily.lastCompletedDateKey, todayKey);
  if (gap <= 1) {
    return daily.currentStreak;
  }
  const missedDays = gap - 1;
  if (daily.streakFreezes >= missedDays) {
    return daily.currentStreak;
  }
  return 0;
}

export function recordDailyScoredAttempt(
  daily: DailySave,
  result: DailyDayResult
): { nextDaily: DailySave; countedAsFirstScored: boolean } {
  const key = String(result.dateKey);
  const existing = daily.results[key];
  if (existing?.scoredAttempted) {
    return {
      nextDaily: daily,
      countedAsFirstScored: false,
    };
  }

  const normalizedResult: DailyDayResult = {
    ...result,
    scoredAttempted: true,
  };
  const nextResults: Record<string, DailyDayResult> = {
    ...daily.results,
    [key]: normalizedResult,
  };

  if (!normalizedResult.won) {
    return {
      nextDaily: {
        ...daily,
        results: nextResults,
      },
      countedAsFirstScored: true,
    };
  }

  let nextStreak = 1;
  let nextFreezes = daily.streakFreezes;
  let nextFreezeDates = daily.freezeUsedDates;

  if (daily.lastCompletedDateKey !== null) {
    const gap = diffDaysUtcKeys(daily.lastCompletedDateKey, normalizedResult.dateKey);
    if (gap === 0) {
      nextStreak = daily.currentStreak;
    } else if (gap === 1) {
      nextStreak = daily.currentStreak + 1;
    } else if (gap > 1) {
      const missedDays = gap - 1;
      if (daily.streakFreezes >= missedDays) {
        nextFreezes = daily.streakFreezes - missedDays;
        nextStreak = daily.currentStreak + 1;
        const usedSet = new Set(daily.freezeUsedDates);
        for (let offset = 1; offset <= missedDays; offset++) {
          usedSet.add(addDaysUtcKey(daily.lastCompletedDateKey, offset));
        }
        nextFreezeDates = Array.from(usedSet).sort((a, b) => a - b);
      } else {
        nextStreak = 1;
      }
    } else {
      nextStreak = daily.currentStreak;
    }
  }

  const nextLast =
    daily.lastCompletedDateKey === null
      ? normalizedResult.dateKey
      : Math.max(daily.lastCompletedDateKey, normalizedResult.dateKey);

  return {
    nextDaily: {
      currentStreak: nextStreak,
      longestStreak: Math.max(daily.longestStreak, nextStreak),
      lastCompletedDateKey: nextLast,
      streakFreezes: nextFreezes,
      freezeUsedDates: nextFreezeDates,
      results: nextResults,
    },
    countedAsFirstScored: true,
  };
}

export const ACTION_SQUARE_MAP: Record<DailyActionKind, string> = {
  clear: '🟩',
  draw: '⬜',
  park: '🟦',
  reject: '🟥',
};

export function formatDailyShareGrid(actions: readonly DailyActionKind[]): string {
  if (actions.length === 0) return '';
  const squares = actions.map((a) => ACTION_SQUARE_MAP[a]);
  const rows: string[] = [];
  for (let i = 0; i < squares.length; i += 8) {
    rows.push(squares.slice(i, i + 8).join(''));
  }
  return rows.join('\n');
}

export function buildDailyShareText({
  puzzleNumber,
  stars,
  movesUsed,
  par,
  actionLog,
  gameUrl,
}: {
  puzzleNumber: number;
  stars: 0 | 1 | 2 | 3;
  movesUsed: number;
  par: number;
  actionLog: readonly DailyActionKind[];
  gameUrl?: string;
}): string {
  const resolvedUrl =
    gameUrl ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mathdeck.app');
  const starDisplay = stars > 0 ? '⭐'.repeat(stars) : '✖️';
  const grid = formatDailyShareGrid(actionLog);
  const lines = [
    `Mathdeck Daily #${puzzleNumber}`,
    `${starDisplay} ${movesUsed}/${par}`,
  ];
  if (grid.length > 0) {
    lines.push(grid);
  }
  lines.push(resolvedUrl);
  return lines.join('\n');
}

export function getRecentDailyCalendar(
  daily: DailySave,
  todayKey: number,
  days = 14
): DailyCalendarDay[] {
  const freezeSet = new Set(daily.freezeUsedDates);
  const list: DailyCalendarDay[] = [];
  for (let offset = -(days - 1); offset <= 0; offset++) {
    const key = addDaysUtcKey(todayKey, offset);
    const utcDate = dateKeyToUtcDate(key);
    const entry = daily.results[String(key)];
    const isToday = offset === 0;

    let status: DailyCalendarDay['status'] = isToday ? 'pending' : 'missed';
    if (entry?.won) {
      status = 'won';
    } else if (freezeSet.has(key)) {
      status = 'frozen';
    } else if (entry?.scoredAttempted) {
      status = 'attempted';
    }

    list.push({
      dateKey: key,
      dayOfMonth: utcDate.getUTCDate(),
      weekdayShort: WEEKDAY_SHORT[utcDate.getUTCDay()],
      isToday,
      status,
      stars: entry?.stars ?? 0,
    });
  }
  return list;
}
