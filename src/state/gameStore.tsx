import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { useState } from 'react';
import { playSfx, type PlaySfxOptions, type SfxName } from '../audio';
import { BOOSTER_PRICES } from '../config/economy';
import { triggerHaptic, type HapticPatternName } from '../ui/haptics';
import {
  DIFFICULTY_PRESETS,
  generateLevel,
  type DifficultyId,
} from '../game/level';
import {
  addBonusMoves as addBonusMovesPure,
  calculateStars,
  canParkSelectedCard,
  deselectCard as deselectCardPure,
  drawFromStock as drawFromStockPure,
  getSelectedCards,
  getSelectionStats,
  parkToFreeCell as parkToFreeCellPure,
  rewindMoves as rewindMovesPure,
  selectCard as selectCardPure,
  submitToTarget as submitToTargetPure,
} from '../game/rules';
import {
  detectDeadEnd,
  getOptimalHint,
  type SolverMove,
} from '../game/solver';
import {
  generateDailyLevel,
  getDailyDifficultyConfig,
  getPuzzleNumber,
  getUtcDateKey,
  type DailyActionKind,
} from '../game/daily';
import {
  getQuestDifficultyConfig,
  getQuestLevelSeed,
  isWorldUnlocked,
  LEVELS_PER_WORLD,
  QUEST_WORLDS,
} from '../game/worlds';
import type { Card, GameState } from '../game/types';
import {
  SAVE_CHANGED_EVENT,
  calculateCoinReward,
  consumeProDailyHint,
  getLevelBestKey,
  getProDailyHintsRemaining,
  loadSave,
  recordDailyResult,
  recordLevelWin,
  recordQuestLevelWin,
  recordZenLevelCompleted,
  recordZenLevelPlayed,
  spendCoins,
} from './save';

export interface RejectionFeedback {
  targetIndex: number;
  cardIds: string[];
  nonce: number;
}

export interface FreeCellRejectionFeedback {
  cellIndex: 0 | 1;
  nonce: number;
}

export interface SolverMeta {
  par: number;
  elapsedMs: number;
  nodesVisited: number;
  seedUsed: number;
}

export interface ActiveHint {
  move: SolverMove;
  nonce: number;
}

export interface UnlockedFeedback {
  cardIds: string[];
  nonce: number;
}

export interface ClearFeedback {
  targetIndex: number;
  cards: Card[];
  nonce: number;
}

interface StreakSnapshot {
  consecutiveClears: number;
  bestStreak: number;
}

interface SfxCue {
  name: SfxName;
  options?: PlaySfxOptions;
  delayMs?: number;
  haptic?: HapticPatternName;
}

interface SfxEvent {
  id: number;
  cues: SfxCue[];
}

export interface QuestLevelRef {
  worldIndex: number;
  levelNumber: number;
}

export interface DailyLevelRef {
  dateKey: number;
  isPractice: boolean;
}

export interface ZenTargetRef {
  initialSeed?: number;
  initialPreset?: 'easy' | 'medium';
}

interface ZenUndoSnapshot {
  game: GameState;
  consecutiveClears: number;
  bestStreak: number;
}

export interface LowCoinsPrompt {
  reason: string;
  needed: number;
  nonce: number;
}

interface StoreState {
  seed: number;
  presetId: DifficultyId;
  manualPresetOverride: boolean;
  questLevel: QuestLevelRef | null;
  dailyLevel: DailyLevelRef | null;
  zenMode: boolean;
  zenSessionCompleted: number;
  zenUndoStack: ZenUndoSnapshot[];
  hintsUsedThisLevel: number;
  plusMovesUsedThisLevel: boolean;
  initialGame: GameState;
  game: GameState;
  initialCardCount: number;
  consecutiveClears: number;
  bestStreak: number;
  streakHistory: StreakSnapshot[];
  actionLog: DailyActionKind[];
  levelBestBeforeWin: number | null;
  winNonce: number;
  sfxSeq: number;
  sfxEvent: SfxEvent | null;
  solverMeta: SolverMeta;
  rejection: RejectionFeedback | null;
  freeCellRejection: FreeCellRejectionFeedback | null;
  momentumNoticeNonce: number | null;
  activeHint: ActiveHint | null;
  hintDeadEndNotice: boolean;
  unlockedFeedback: UnlockedFeedback | null;
  clearFeedback: ClearFeedback | null;
  dealNonce: number;
  generationError: string | null;
  wasteFlipKey: number;
}

type GameAction =
  | { type: 'SELECT_CARD'; cardId: string }
  | { type: 'DESELECT_CARD'; cardId: string }
  | { type: 'TOGGLE_CARD'; cardId: string }
  | { type: 'SUBMIT_TO_TARGET'; targetIndex: number }
  | { type: 'DRAW_FROM_STOCK' }
  | { type: 'PARK_TO_FREE_CELL'; cellIndex: 0 | 1 }
  | { type: 'REWIND'; allowExtra?: boolean }
  | { type: 'UNDO_ONE_MOVE' }
  | { type: 'APPLY_HINT'; move: SolverMove; ensurePlayableMove?: boolean }
  | { type: 'SHOW_HINT_DEAD_END' }
  | {
      type: 'ADD_BONUS_MOVES';
      amount: number;
      markPlusMovesUsed: boolean;
    }
  | { type: 'REQUEST_HINT' }
  | { type: 'CLEAR_HINT'; nonce: number }
  | { type: 'CLEAR_UNLOCKED'; nonce: number }
  | { type: 'DISMISS_HINT_DEAD_END' }
  | { type: 'CLEAR_REJECTION'; nonce: number }
  | { type: 'CLEAR_FREE_CELL_REJECTION'; nonce: number }
  | { type: 'CLEAR_MOMENTUM_NOTICE'; nonce: number }
  | { type: 'RESET_LEVEL' }
  | { type: 'SWITCH_TO_DAILY_PRACTICE' }
  | { type: 'NEXT_LEVEL' }
  | { type: 'REGENERATE_LEVEL'; seed: number; presetId: DifficultyId };

const EMPTY_ERROR_GAME_STATE: GameState = {
  levelNumber: 1,
  columns: [[], [], [], [], [], []],
  stock: [],
  waste: null,
  freeCells: [null, null],
  selection: [],
  targets: [],
  movesLeft: 0,
  movesUsed: 0,
  par: 0,
  streak: 0,
  rewindUsed: false,
  history: [],
  status: 'playing',
};

export function countBoardCards(state: GameState): number {
  let count = 0;
  for (const col of state.columns) {
    count += col.length;
  }
  count += state.stock.length;
  if (state.waste) count += 1;
  if (state.freeCells[0]) count += 1;
  if (state.freeCells[1]) count += 1;
  return count;
}

function getPresetForLevel(levelNumber: number): DifficultyId {
  if (levelNumber <= 3) return 'easy';
  if (levelNumber <= 7) return 'medium';
  return 'hard';
}

function readLevelBest(
  presetId: DifficultyId,
  seedUsed: number,
  questLevel: QuestLevelRef | null
): number | null {
  const save = loadSave();
  if (questLevel) {
    const entry = save.quest[questLevel.worldIndex]?.[questLevel.levelNumber];
    return entry && Number.isFinite(entry.bestMoves) ? entry.bestMoves : null;
  }
  const best = save.bestMoves[getLevelBestKey(presetId, seedUsed)];
  return typeof best === 'number' && Number.isFinite(best) ? best : null;
}

const ZEN_UNLIMITED_MOVES = 999;

function pickRandomZenSeed(): { seed: number; presetId: 'easy' | 'medium' } {
  const seed = 1 + Math.floor(Math.random() * 900_000_000);
  const presetId: 'easy' | 'medium' = Math.random() < 0.5 ? 'easy' : 'medium';
  return { seed, presetId };
}

function normalizeZenGameState(game: GameState): GameState {
  return {
    ...game,
    movesLeft: ZEN_UNLIMITED_MOVES,
    status: game.status === 'lost' ? 'playing' : game.status,
  };
}

function createGeneratedStoreState(
  seed: number,
  presetId: DifficultyId,
  levelNumber = 1,
  manualPresetOverride = false,
  prevWinNonce = 0,
  prevSfxSeq = 0,
  dealNonce = 1,
  questLevel: QuestLevelRef | null = null,
  dailyLevel: DailyLevelRef | null = null,
  zenMode = false,
  zenSessionCompleted = 0
): StoreState {
  const difficultyConfig = dailyLevel
    ? getDailyDifficultyConfig(dailyLevel.dateKey)
    : questLevel
      ? getQuestDifficultyConfig(questLevel.worldIndex, questLevel.levelNumber)
      : DIFFICULTY_PRESETS[presetId];
  const resolvedSeed = dailyLevel
    ? dailyLevel.dateKey
    : questLevel
      ? getQuestLevelSeed(questLevel.worldIndex, questLevel.levelNumber)
      : seed;
  const resolvedLevelNumber = dailyLevel
    ? getPuzzleNumber(dailyLevel.dateKey)
    : questLevel
      ? questLevel.levelNumber
      : levelNumber;
  const resolvedPresetId = difficultyConfig.id;

  try {
    const generated = dailyLevel
      ? generateDailyLevel(dailyLevel.dateKey)
      : generateLevel(resolvedSeed, difficultyConfig);
    const baseGame: GameState = {
      ...generated.state,
      levelNumber: resolvedLevelNumber,
    };
    const gameWithLevel = zenMode ? normalizeZenGameState(baseGame) : baseGame;
    return {
      seed: resolvedSeed,
      presetId: resolvedPresetId,
      manualPresetOverride,
      questLevel,
      dailyLevel,
      zenMode,
      zenSessionCompleted,
      zenUndoStack: [],
      hintsUsedThisLevel: 0,
      plusMovesUsedThisLevel: false,
      initialGame: gameWithLevel,
      game: gameWithLevel,
      initialCardCount: countBoardCards(gameWithLevel),
      consecutiveClears: 0,
      bestStreak: 0,
      streakHistory: [],
      actionLog: [],
      levelBestBeforeWin:
        dailyLevel || zenMode
          ? null
          : readLevelBest(resolvedPresetId, generated.seedUsed, questLevel),
      winNonce: prevWinNonce,
      sfxSeq: prevSfxSeq,
      sfxEvent: null,
      solverMeta: {
        par: generated.par,
        elapsedMs: generated.solverResult.elapsedMs,
        nodesVisited: generated.solverResult.nodesVisited,
        seedUsed: generated.seedUsed,
      },
      rejection: null,
      freeCellRejection: null,
      momentumNoticeNonce: null,
      activeHint: null,
      hintDeadEndNotice: false,
      unlockedFeedback: null,
      clearFeedback: null,
      dealNonce,
      generationError: null,
      wasteFlipKey: 0,
    };
  } catch (error) {
    return {
      seed: resolvedSeed,
      presetId: resolvedPresetId,
      manualPresetOverride,
      questLevel,
      dailyLevel,
      zenMode,
      zenSessionCompleted,
      zenUndoStack: [],
      hintsUsedThisLevel: 0,
      plusMovesUsedThisLevel: false,
      initialGame: {
        ...EMPTY_ERROR_GAME_STATE,
        levelNumber: resolvedLevelNumber,
      },
      game: { ...EMPTY_ERROR_GAME_STATE, levelNumber: resolvedLevelNumber },
      initialCardCount: 0,
      consecutiveClears: 0,
      bestStreak: 0,
      streakHistory: [],
      actionLog: [],
      levelBestBeforeWin: null,
      winNonce: prevWinNonce,
      sfxSeq: prevSfxSeq,
      sfxEvent: null,
      solverMeta: {
        par: 0,
        elapsedMs: 0,
        nodesVisited: 0,
        seedUsed: resolvedSeed,
      },
      rejection: null,
      freeCellRejection: null,
      momentumNoticeNonce: null,
      activeHint: null,
      hintDeadEndNotice: false,
      unlockedFeedback: null,
      clearFeedback: null,
      dealNonce,
      generationError:
        error instanceof Error ? error.message : 'Failed to generate level',
      wasteFlipKey: 0,
    };
  }
}

function createInitialStoreState({
  initialGame,
  questTarget,
  dailyTarget,
  zenTarget,
}: {
  initialGame?: GameState;
  questTarget?: QuestLevelRef | null;
  dailyTarget?: DailyLevelRef | null;
  zenTarget?: ZenTargetRef | null;
}): StoreState {
  if (initialGame) {
    const isZen = Boolean(zenTarget);
    const preparedGame = isZen ? normalizeZenGameState(initialGame) : initialGame;
    return {
      seed: zenTarget?.initialSeed ?? 1,
      presetId: zenTarget?.initialPreset ?? 'easy',
      manualPresetOverride: false,
      questLevel: null,
      dailyLevel: null,
      zenMode: isZen,
      zenSessionCompleted: 0,
      zenUndoStack: [],
      hintsUsedThisLevel: 0,
      plusMovesUsedThisLevel: false,
      initialGame: preparedGame,
      game: preparedGame,
      initialCardCount: countBoardCards(preparedGame),
      consecutiveClears: preparedGame.streak,
      bestStreak: preparedGame.streak,
      streakHistory: [],
      actionLog: [],
      levelBestBeforeWin: null,
      winNonce: 0,
      sfxSeq: 0,
      sfxEvent: null,
      solverMeta: {
        par: preparedGame.par,
        elapsedMs: 0,
        nodesVisited: 0,
        seedUsed: zenTarget?.initialSeed ?? 1,
      },
      rejection: null,
      freeCellRejection: null,
      momentumNoticeNonce: null,
      activeHint: null,
      hintDeadEndNotice: false,
      unlockedFeedback: null,
      clearFeedback: null,
      dealNonce: 1,
      generationError: null,
      wasteFlipKey: 0,
    };
  }
  if (zenTarget) {
    const picked =
      zenTarget.initialSeed !== undefined
        ? {
            seed: zenTarget.initialSeed,
            presetId:
              zenTarget.initialPreset ??
              (zenTarget.initialSeed % 2 === 0 ? 'easy' : 'medium'),
          }
        : pickRandomZenSeed();
    return createGeneratedStoreState(
      picked.seed,
      picked.presetId,
      1,
      false,
      0,
      0,
      1,
      null,
      null,
      true,
      0
    );
  }
  if (dailyTarget) {
    return createGeneratedStoreState(
      dailyTarget.dateKey,
      'easy',
      getPuzzleNumber(dailyTarget.dateKey),
      false,
      0,
      0,
      1,
      null,
      dailyTarget,
      false,
      0
    );
  }
  if (questTarget) {
    return createGeneratedStoreState(
      getQuestLevelSeed(questTarget.worldIndex, questTarget.levelNumber),
      'easy',
      questTarget.levelNumber,
      false,
      0,
      0,
      1,
      questTarget,
      null,
      false,
      0
    );
  }
  return createGeneratedStoreState(1, 'easy', 1, false, 0, 0, 1, null, null, false, 0);
}

function selectSfxName(count: number): SfxName {
  if (count <= 1) return 'select1';
  if (count === 2) return 'select2';
  return 'select3';
}

function gameReducer(state: StoreState, action: GameAction): StoreState {
  switch (action.type) {
    case 'SELECT_CARD': {
      const nextGame = selectCardPure(state.game, action.cardId);
      const added = nextGame.selection.length > state.game.selection.length;
      const nextSeq = added ? state.sfxSeq + 1 : state.sfxSeq;
      return {
        ...state,
        game: nextGame,
        sfxSeq: nextSeq,
        sfxEvent: added
          ? {
              id: nextSeq,
              cues: [
                {
                  name: selectSfxName(nextGame.selection.length),
                  haptic: 'select',
                },
              ],
            }
          : state.sfxEvent,
        rejection: null,
        freeCellRejection: null,
      };
    }
    case 'DESELECT_CARD': {
      const nextGame = deselectCardPure(state.game, action.cardId);
      const removed = nextGame.selection.length < state.game.selection.length;
      const nextSeq = removed ? state.sfxSeq + 1 : state.sfxSeq;
      return {
        ...state,
        game: nextGame,
        sfxSeq: nextSeq,
        sfxEvent: removed
          ? { id: nextSeq, cues: [{ name: 'deselect' }] }
          : state.sfxEvent,
        rejection: null,
        freeCellRejection: null,
      };
    }
    case 'TOGGLE_CARD': {
      const wasSelected = state.game.selection.includes(action.cardId);
      const nextGame = wasSelected
        ? deselectCardPure(state.game, action.cardId)
        : selectCardPure(state.game, action.cardId);
      const delta = nextGame.selection.length - state.game.selection.length;
      const nextSeq = delta !== 0 ? state.sfxSeq + 1 : state.sfxSeq;
      const sfxEvent: SfxEvent | null =
        delta > 0
          ? {
              id: nextSeq,
              cues: [
                {
                  name: selectSfxName(nextGame.selection.length),
                  haptic: 'select',
                },
              ],
            }
          : delta < 0
            ? { id: nextSeq, cues: [{ name: 'deselect' }] }
            : state.sfxEvent;
      return {
        ...state,
        game: nextGame,
        sfxSeq: nextSeq,
        sfxEvent,
        rejection: null,
        freeCellRejection: null,
      };
    }
    case 'SUBMIT_TO_TARGET': {
      if (state.game.selection.length === 0) {
        return state;
      }
      const submittedCards = getSelectedCards(state.game);
      const result = submitToTargetPure(state.game, action.targetIndex);
      if (result.accepted) {
        const nextConsecutive = state.consecutiveClears + 1;
        const nextBest = Math.max(state.bestStreak, nextConsecutive);
        const nextStreakHistory = [
          ...state.streakHistory,
          {
            consecutiveClears: state.consecutiveClears,
            bestStreak: state.bestStreak,
          },
        ].slice(-5);
        const justWon =
          state.game.status !== 'won' && result.state.status === 'won';

        const nextSeq = state.sfxSeq + 1;
        const cues: SfxCue[] = [
          { name: 'clear', haptic: 'clear' },
          {
            name: 'streak',
            options: { n: Math.min(8, nextConsecutive) },
            delayMs: 120,
          },
        ];
        if (result.unlockedCardIds.length > 0) {
          cues.push({ name: 'unlock' });
        }
        if (result.momentumTriggered) {
          cues.push({ name: 'momentum', delayMs: 240, haptic: 'momentum' });
        }

        const nextGame = state.zenMode
          ? normalizeZenGameState(result.state)
          : result.state;
        const nextZenUndoStack = state.zenMode
          ? [
              ...state.zenUndoStack,
              {
                game: state.game,
                consecutiveClears: state.consecutiveClears,
                bestStreak: state.bestStreak,
              },
            ]
          : state.zenUndoStack;

        return {
          ...state,
          game: nextGame,
          zenSessionCompleted:
            state.zenMode && justWon
              ? state.zenSessionCompleted + 1
              : state.zenSessionCompleted,
          zenUndoStack: nextZenUndoStack,
          consecutiveClears: nextConsecutive,
          bestStreak: nextBest,
          streakHistory: nextStreakHistory,
          actionLog: [...state.actionLog, 'clear'],
          winNonce: justWon ? state.winNonce + 1 : state.winNonce,
          sfxSeq: nextSeq,
          sfxEvent: { id: nextSeq, cues },
          rejection: null,
          freeCellRejection: null,
          activeHint: null,
          hintDeadEndNotice: false,
          momentumNoticeNonce:
            !state.zenMode && result.momentumTriggered
              ? (state.momentumNoticeNonce ?? 0) + 1
              : state.momentumNoticeNonce,
          unlockedFeedback:
            result.unlockedCardIds.length > 0
              ? {
                  cardIds: result.unlockedCardIds,
                  nonce: (state.unlockedFeedback?.nonce ?? 0) + 1,
                }
              : state.unlockedFeedback,
          clearFeedback: {
            targetIndex: action.targetIndex,
            cards: submittedCards,
            nonce: (state.clearFeedback?.nonce ?? 0) + 1,
          },
        };
      }
      const nextSeq = state.sfxSeq + 1;
      return {
        ...state,
        game: result.state,
        consecutiveClears: 0,
        actionLog: [...state.actionLog, 'reject'],
        sfxSeq: nextSeq,
        sfxEvent: { id: nextSeq, cues: [{ name: 'reject', haptic: 'reject' }] },
        rejection: {
          targetIndex: action.targetIndex,
          cardIds: [...state.game.selection],
          nonce: (state.rejection?.nonce ?? 0) + 1,
        },
        freeCellRejection: null,
      };
    }
    case 'DRAW_FROM_STOCK': {
      const pureNext = drawFromStockPure(state.game);
      const drew = pureNext !== state.game;
      const nextGame = drew && state.zenMode ? normalizeZenGameState(pureNext) : pureNext;
      const nextStreakHistory = drew
        ? [
            ...state.streakHistory,
            {
              consecutiveClears: state.consecutiveClears,
              bestStreak: state.bestStreak,
            },
          ].slice(-5)
        : state.streakHistory;
      const nextZenUndoStack =
        drew && state.zenMode
          ? [
              ...state.zenUndoStack,
              {
                game: state.game,
                consecutiveClears: state.consecutiveClears,
                bestStreak: state.bestStreak,
              },
            ]
          : state.zenUndoStack;
      const nextSeq = drew ? state.sfxSeq + 1 : state.sfxSeq;
      return {
        ...state,
        game: nextGame,
        zenUndoStack: nextZenUndoStack,
        streakHistory: nextStreakHistory,
        actionLog: drew ? [...state.actionLog, 'draw'] : state.actionLog,
        sfxSeq: nextSeq,
        sfxEvent: drew
          ? { id: nextSeq, cues: [{ name: 'draw' }] }
          : state.sfxEvent,
        rejection: null,
        freeCellRejection: null,
        activeHint: drew ? null : state.activeHint,
        hintDeadEndNotice: false,
        wasteFlipKey: drew ? state.wasteFlipKey + 1 : state.wasteFlipKey,
      };
    }
    case 'PARK_TO_FREE_CELL': {
      const { state: pureNext, parked } = parkToFreeCellPure(
        state.game,
        action.cellIndex
      );
      if (parked) {
        const nextGame = state.zenMode ? normalizeZenGameState(pureNext) : pureNext;
        const nextStreakHistory = [
          ...state.streakHistory,
          {
            consecutiveClears: state.consecutiveClears,
            bestStreak: state.bestStreak,
          },
        ].slice(-5);
        const nextZenUndoStack = state.zenMode
          ? [
              ...state.zenUndoStack,
              {
                game: state.game,
                consecutiveClears: state.consecutiveClears,
                bestStreak: state.bestStreak,
              },
            ]
          : state.zenUndoStack;
        const nextSeq = state.sfxSeq + 1;
        return {
          ...state,
          game: nextGame,
          zenUndoStack: nextZenUndoStack,
          streakHistory: nextStreakHistory,
          actionLog: [...state.actionLog, 'park'],
          sfxSeq: nextSeq,
          sfxEvent: { id: nextSeq, cues: [{ name: 'park' }] },
          rejection: null,
          freeCellRejection: null,
          activeHint: null,
          hintDeadEndNotice: false,
        };
      }
      return {
        ...state,
        freeCellRejection: {
          cellIndex: action.cellIndex,
          nonce: (state.freeCellRejection?.nonce ?? 0) + 1,
        },
      };
    }
    case 'REWIND': {
      const rewoundGame = rewindMovesPure(
        state.game,
        5,
        Boolean(action.allowExtra)
      );
      if (rewoundGame === state.game) {
        return state;
      }
      const actualSteps = Math.min(5, state.streakHistory.length);
      const targetIndex = state.streakHistory.length - actualSteps;
      const snap = state.streakHistory[targetIndex];
      const nextSeq = state.sfxSeq + 1;
      return {
        ...state,
        game: rewoundGame,
        consecutiveClears: snap ? snap.consecutiveClears : 0,
        bestStreak: snap ? snap.bestStreak : 0,
        streakHistory: state.streakHistory.slice(0, targetIndex),
        sfxSeq: nextSeq,
        sfxEvent: { id: nextSeq, cues: [{ name: 'rewind' }] },
        rejection: null,
        freeCellRejection: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
        clearFeedback: null,
      };
    }
    case 'UNDO_ONE_MOVE': {
      if (!state.zenMode || state.zenUndoStack.length === 0) {
        return state;
      }
      const snap = state.zenUndoStack[state.zenUndoStack.length - 1];
      const restoredGame: GameState = normalizeZenGameState({
        ...snap.game,
        selection: [],
        rewindUsed: false,
      });
      const nextSeq = state.sfxSeq + 1;
      return {
        ...state,
        game: restoredGame,
        zenUndoStack: state.zenUndoStack.slice(0, -1),
        consecutiveClears: snap.consecutiveClears,
        bestStreak: snap.bestStreak,
        sfxSeq: nextSeq,
        sfxEvent: { id: nextSeq, cues: [{ name: 'rewind' }] },
        rejection: null,
        freeCellRejection: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
        clearFeedback: null,
      };
    }
    case 'APPLY_HINT': {
      const baseGame =
        action.ensurePlayableMove && state.game.movesLeft <= 0
          ? addBonusMovesPure(state.game, 1)
          : state.game;
      const nextSeq = state.sfxSeq + 1;
      return {
        ...state,
        game: baseGame,
        hintsUsedThisLevel: state.hintsUsedThisLevel + 1,
        sfxSeq: nextSeq,
        sfxEvent: { id: nextSeq, cues: [{ name: 'hint' }] },
        activeHint: {
          move: action.move,
          nonce: (state.activeHint?.nonce ?? 0) + 1,
        },
        hintDeadEndNotice: false,
      };
    }
    case 'SHOW_HINT_DEAD_END':
      return {
        ...state,
        activeHint: null,
        hintDeadEndNotice: true,
      };
    case 'ADD_BONUS_MOVES': {
      const nextGame = addBonusMovesPure(state.game, action.amount);
      if (nextGame === state.game) return state;
      const nextSeq = state.sfxSeq + 1;
      return {
        ...state,
        game: nextGame,
        plusMovesUsedThisLevel:
          state.plusMovesUsedThisLevel || action.markPlusMovesUsed,
        sfxSeq: nextSeq,
        sfxEvent: {
          id: nextSeq,
          cues: [{ name: 'momentum', haptic: 'momentum' }],
        },
        rejection: null,
        freeCellRejection: null,
      };
    }
    case 'REQUEST_HINT': {
      if (state.game.status !== 'playing') return state;
      const hint = getOptimalHint(state.game);
      if (hint.found && hint.move) {
        const nextSeq = state.sfxSeq + 1;
        return {
          ...state,
          hintsUsedThisLevel: state.hintsUsedThisLevel + 1,
          sfxSeq: nextSeq,
          sfxEvent: { id: nextSeq, cues: [{ name: 'hint' }] },
          activeHint: {
            move: hint.move,
            nonce: (state.activeHint?.nonce ?? 0) + 1,
          },
          hintDeadEndNotice: false,
        };
      }
      return {
        ...state,
        activeHint: null,
        hintDeadEndNotice: true,
      };
    }
    case 'CLEAR_HINT':
      if (!state.activeHint || state.activeHint.nonce !== action.nonce) {
        return state;
      }
      return {
        ...state,
        activeHint: null,
      };
    case 'CLEAR_UNLOCKED':
      if (
        !state.unlockedFeedback ||
        state.unlockedFeedback.nonce !== action.nonce
      ) {
        return state;
      }
      return {
        ...state,
        unlockedFeedback: null,
      };
    case 'DISMISS_HINT_DEAD_END':
      return {
        ...state,
        hintDeadEndNotice: false,
      };
    case 'CLEAR_REJECTION':
      if (!state.rejection || state.rejection.nonce !== action.nonce) {
        return state;
      }
      return {
        ...state,
        rejection: null,
      };
    case 'CLEAR_FREE_CELL_REJECTION':
      if (
        !state.freeCellRejection ||
        state.freeCellRejection.nonce !== action.nonce
      ) {
        return state;
      }
      return {
        ...state,
        freeCellRejection: null,
      };
    case 'CLEAR_MOMENTUM_NOTICE':
      if (state.momentumNoticeNonce !== action.nonce) {
        return state;
      }
      return {
        ...state,
        momentumNoticeNonce: null,
      };
    case 'RESET_LEVEL':
      return {
        ...state,
        game: state.initialGame,
        zenUndoStack: [],
        hintsUsedThisLevel: 0,
        plusMovesUsedThisLevel: false,
        consecutiveClears: 0,
        bestStreak: 0,
        streakHistory: [],
        actionLog: [],
        levelBestBeforeWin:
          state.dailyLevel || state.zenMode
            ? null
            : readLevelBest(
                state.presetId,
                state.solverMeta.seedUsed,
                state.questLevel
              ),
        sfxEvent: null,
        rejection: null,
        freeCellRejection: null,
        momentumNoticeNonce: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
        clearFeedback: null,
        dealNonce: state.dealNonce + 1,
        wasteFlipKey: 0,
      };
    case 'SWITCH_TO_DAILY_PRACTICE':
      return {
        ...state,
        dailyLevel: state.dailyLevel
          ? { ...state.dailyLevel, isPractice: true }
          : null,
        game: state.initialGame,
        hintsUsedThisLevel: 0,
        plusMovesUsedThisLevel: false,
        consecutiveClears: 0,
        bestStreak: 0,
        streakHistory: [],
        actionLog: [],
        sfxEvent: null,
        rejection: null,
        freeCellRejection: null,
        momentumNoticeNonce: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
        clearFeedback: null,
        dealNonce: state.dealNonce + 1,
        wasteFlipKey: 0,
      };
    case 'NEXT_LEVEL': {
      if (state.zenMode) {
        const picked = pickRandomZenSeed();
        return createGeneratedStoreState(
          picked.seed,
          picked.presetId,
          state.game.levelNumber + 1,
          false,
          state.winNonce,
          state.sfxSeq,
          state.dealNonce + 1,
          null,
          null,
          true,
          state.zenSessionCompleted
        );
      }
      if (state.questLevel) {
        const { worldIndex, levelNumber } = state.questLevel;
        let nextQuest: QuestLevelRef = state.questLevel;
        if (levelNumber < LEVELS_PER_WORLD) {
          nextQuest = { worldIndex, levelNumber: levelNumber + 1 };
        } else if (
          worldIndex < QUEST_WORLDS.length &&
          isWorldUnlocked(loadSave().quest, worldIndex + 1)
        ) {
          nextQuest = { worldIndex: worldIndex + 1, levelNumber: 1 };
        }
        return createGeneratedStoreState(
          getQuestLevelSeed(nextQuest.worldIndex, nextQuest.levelNumber),
          state.presetId,
          nextQuest.levelNumber,
          false,
          state.winNonce,
          state.sfxSeq,
          state.dealNonce + 1,
          nextQuest,
          null,
          false,
          0
        );
      }
      const nextLevelNumber = state.game.levelNumber + 1;
      const nextSeed = state.solverMeta.seedUsed + 1;
      const nextPresetId = state.manualPresetOverride
        ? state.presetId
        : getPresetForLevel(nextLevelNumber);
      return createGeneratedStoreState(
        nextSeed,
        nextPresetId,
        nextLevelNumber,
        state.manualPresetOverride,
        state.winNonce,
        state.sfxSeq,
        state.dealNonce + 1,
        null,
        null,
        false,
        0
      );
    }
    case 'REGENERATE_LEVEL':
      return createGeneratedStoreState(
        action.seed,
        action.presetId,
        state.game.levelNumber,
        !state.zenMode,
        state.winNonce,
        state.sfxSeq,
        state.dealNonce + 1,
        null,
        null,
        state.zenMode,
        state.zenSessionCompleted
      );
  }
}

interface GameContextValue {
  state: GameState;
  seed: number;
  presetId: DifficultyId;
  questLevel: QuestLevelRef | null;
  dailyLevel: DailyLevelRef | null;
  zenMode: boolean;
  tutorialMode: boolean;
  zenSessionCompleted: number;
  canUndoOneMove: boolean;
  hintsUsedThisLevel: number;
  hintCost: number;
  isProDailyHint: boolean;
  extraRewindCost: number;
  plusMovesCost: number;
  plusMovesUsedThisLevel: boolean;
  lowCoinsPrompt: LowCoinsPrompt | null;
  actionLog: DailyActionKind[];
  solverMeta: SolverMeta;
  selectedSum: number;
  selectedWildCount: number;
  canPark: boolean;
  deadEnd: boolean;
  stars: 1 | 2 | 3;
  bestStreak: number;
  cardsRemaining: number;
  cardsCleared: number;
  coinsAwarded: number;
  isNewBest: boolean;
  rejection: RejectionFeedback | null;
  freeCellRejection: FreeCellRejectionFeedback | null;
  showMomentumBonus: boolean;
  momentumNoticeNonce: number | null;
  activeHint: ActiveHint | null;
  hintDeadEndNotice: boolean;
  unlockedCardIds: string[];
  clearFeedback: ClearFeedback | null;
  dealNonce: number;
  generationError: string | null;
  wasteFlipKey: number;
  selectCard: (cardId: string) => void;
  deselectCard: (cardId: string) => void;
  toggleCard: (cardId: string) => void;
  submitToTarget: (targetIndex: number) => void;
  drawFromStock: () => void;
  parkToFreeCell: (cellIndex: 0 | 1) => void;
  rewind: () => void;
  undoOneMove: () => void;
  requestHint: () => void;
  usePlusThreeMoves: () => void;
  grantRewardedBonusMoves: (amount?: number) => void;
  grantRewardedFreeHint: () => void;
  dismissLowCoinsPrompt: () => void;
  dismissHintDeadEnd: () => void;
  resetLevel: () => void;
  switchToDailyPractice: () => void;
  finalizeDailyScoredAttempt: () => void;
  nextLevel: () => void;
  regenerateLevel: (seed: number, presetId: DifficultyId) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({
  children,
  initialGame,
  questTarget,
  dailyTarget,
  zenTarget,
  tutorialMode = false,
  skipSaveRecording = false,
}: {
  children: ReactNode;
  initialGame?: GameState;
  questTarget?: QuestLevelRef | null;
  dailyTarget?: DailyLevelRef | null;
  zenTarget?: ZenTargetRef | null;
  tutorialMode?: boolean;
  skipSaveRecording?: boolean;
}) {
  const [store, dispatch] = useReducer(
    gameReducer,
    { initialGame, questTarget, dailyTarget, zenTarget },
    createInitialStoreState
  );
  const [lowCoinsPrompt, setLowCoinsPrompt] = useState<LowCoinsPrompt | null>(
    null
  );
  const [saveTick, setSaveTick] = useState(0);
  const recordedWinNoncesRef = useRef<Set<number>>(new Set());
  const recordedDailyRef = useRef<boolean>(false);
  const lastSfxEventIdRef = useRef<number>(0);
  const sfxTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const onSaveChanged = () => setSaveTick((t) => t + 1);
    window.addEventListener(SAVE_CHANGED_EVENT, onSaveChanged);
    return () => {
      window.removeEventListener(SAVE_CHANGED_EVENT, onSaveChanged);
      for (const id of sfxTimersRef.current) {
        window.clearTimeout(id);
      }
      sfxTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const evt = store.sfxEvent;
    if (!evt || evt.id <= lastSfxEventIdRef.current) return;
    lastSfxEventIdRef.current = evt.id;

    for (const cue of evt.cues) {
      if (cue.delayMs && cue.delayMs > 0) {
        const timerId = window.setTimeout(() => {
          playSfx(cue.name, cue.options);
          if (cue.haptic) triggerHaptic(cue.haptic);
        }, cue.delayMs);
        sfxTimersRef.current.push(timerId);
      } else {
        playSfx(cue.name, cue.options);
        if (cue.haptic) triggerHaptic(cue.haptic);
      }
    }
  }, [store.sfxEvent]);

  const cardsRemaining = useMemo(
    () => countBoardCards(store.game),
    [store.game]
  );
  const cardsCleared = Math.max(0, store.initialCardCount - cardsRemaining);

  const finalizeDailyScoredAttempt = useCallback(() => {
    if (skipSaveRecording) return;
    if (!store.dailyLevel || store.dailyLevel.isPractice) return;
    if (recordedDailyRef.current) return;
    recordedDailyRef.current = true;

    const won = store.game.status === 'won';
    const earnedStars = won
      ? calculateStars(store.game.movesUsed, store.game.par)
      : 0;
    const reward = won
      ? calculateCoinReward(
          earnedStars as 1 | 2 | 3,
          store.game.movesUsed,
          store.game.par
        )
      : 0;

    recordDailyResult(
      {
        dateKey: store.dailyLevel.dateKey,
        puzzleNumber: getPuzzleNumber(store.dailyLevel.dateKey),
        scoredAttempted: true,
        won,
        stars: earnedStars,
        movesUsed: store.game.movesUsed,
        par: store.game.par,
        bestStreak: store.bestStreak,
        cardsCleared,
        actionLog: store.actionLog,
      },
      reward
    );
  }, [
    skipSaveRecording,
    store.dailyLevel,
    store.game.status,
    store.game.movesUsed,
    store.game.par,
    store.bestStreak,
    cardsCleared,
    store.actionLog,
  ]);

  useEffect(() => {
    if (skipSaveRecording) return;
    if (!store.zenMode || store.generationError) return;
    const zenPreset: 'easy' | 'medium' =
      store.presetId === 'medium' ? 'medium' : 'easy';
    recordZenLevelPlayed(store.solverMeta.seedUsed, zenPreset);
  }, [
    skipSaveRecording,
    store.zenMode,
    store.generationError,
    store.presetId,
    store.solverMeta.seedUsed,
  ]);

  useEffect(() => {
    if (skipSaveRecording) return;
    if (store.dailyLevel) {
      if (store.dailyLevel.isPractice) return;
      if (store.game.status === 'won') {
        finalizeDailyScoredAttempt();
      } else if (
        store.game.status === 'lost' &&
        (store.game.rewindUsed || store.game.history.length === 0)
      ) {
        finalizeDailyScoredAttempt();
      }
      return;
    }

    if (store.winNonce === 0 || store.game.status !== 'won') return;
    if (recordedWinNoncesRef.current.has(store.winNonce)) return;
    recordedWinNoncesRef.current.add(store.winNonce);

    if (store.zenMode) {
      const zenPreset: 'easy' | 'medium' =
        store.presetId === 'medium' ? 'medium' : 'easy';
      recordZenLevelCompleted(store.solverMeta.seedUsed, zenPreset);
      return;
    }

    const earnedStars = calculateStars(store.game.movesUsed, store.game.par);
    const reward = calculateCoinReward(
      earnedStars,
      store.game.movesUsed,
      store.game.par
    );
    if (store.questLevel) {
      recordQuestLevelWin(
        store.questLevel.worldIndex,
        store.questLevel.levelNumber,
        earnedStars,
        store.game.movesUsed,
        reward
      );
    } else {
      const levelKey = getLevelBestKey(
        store.presetId,
        store.solverMeta.seedUsed
      );
      recordLevelWin(levelKey, store.game.movesUsed, reward);
    }
  }, [
    skipSaveRecording,
    store.dailyLevel,
    store.zenMode,
    finalizeDailyScoredAttempt,
    store.winNonce,
    store.game.status,
    store.game.movesUsed,
    store.game.par,
    store.game.rewindUsed,
    store.game.history.length,
    store.presetId,
    store.solverMeta.seedUsed,
    store.questLevel,
  ]);

  useEffect(() => {
    if (!store.rejection) return;
    const nonce = store.rejection.nonce;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_REJECTION', nonce });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [store.rejection]);

  useEffect(() => {
    if (!store.freeCellRejection) return;
    const nonce = store.freeCellRejection.nonce;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_FREE_CELL_REJECTION', nonce });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [store.freeCellRejection]);

  useEffect(() => {
    if (store.momentumNoticeNonce === null) return;
    const nonce = store.momentumNoticeNonce;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_MOMENTUM_NOTICE', nonce });
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [store.momentumNoticeNonce]);

  useEffect(() => {
    if (!store.activeHint) return;
    const nonce = store.activeHint.nonce;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_HINT', nonce });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [store.activeHint]);

  useEffect(() => {
    if (!store.unlockedFeedback) return;
    const nonce = store.unlockedFeedback.nonce;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_UNLOCKED', nonce });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [store.unlockedFeedback]);

  const selectCard = useCallback((cardId: string) => {
    dispatch({ type: 'SELECT_CARD', cardId });
  }, []);

  const deselectCard = useCallback((cardId: string) => {
    dispatch({ type: 'DESELECT_CARD', cardId });
  }, []);

  const toggleCard = useCallback((cardId: string) => {
    dispatch({ type: 'TOGGLE_CARD', cardId });
  }, []);

  const submitToTarget = useCallback((targetIndex: number) => {
    dispatch({ type: 'SUBMIT_TO_TARGET', targetIndex });
  }, []);

  const drawFromStock = useCallback(() => {
    dispatch({ type: 'DRAW_FROM_STOCK' });
  }, []);

  const parkToFreeCell = useCallback((cellIndex: 0 | 1) => {
    dispatch({ type: 'PARK_TO_FREE_CELL', cellIndex });
  }, []);

  const isFreeEconomyMode = store.zenMode || tutorialMode;

  const rewind = useCallback(() => {
    if (store.game.history.length === 0) return;
    if (!store.game.rewindUsed) {
      dispatch({ type: 'REWIND', allowExtra: false });
      return;
    }
    if (isFreeEconomyMode) {
      dispatch({ type: 'REWIND', allowExtra: true });
      return;
    }
    const res = spendCoins(BOOSTER_PRICES.extraRewind, 'extraRewinds');
    if (!res.ok) {
      setLowCoinsPrompt((prev) => ({
        reason: 'Extra Rewind',
        needed: BOOSTER_PRICES.extraRewind,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      return;
    }
    dispatch({ type: 'REWIND', allowExtra: true });
  }, [store.game.history.length, store.game.rewindUsed, isFreeEconomyMode]);

  const undoOneMove = useCallback(() => {
    dispatch({ type: 'UNDO_ONE_MOVE' });
  }, []);

  const requestHint = useCallback(() => {
    if (store.game.status !== 'playing') return;
    const hint = getOptimalHint(store.game);
    if (!hint.found || !hint.move) {
      dispatch({ type: 'SHOW_HINT_DEAD_END' });
      return;
    }
    if (isFreeEconomyMode || store.hintsUsedThisLevel === 0) {
      dispatch({ type: 'APPLY_HINT', move: hint.move });
      return;
    }
    const todayKey = getUtcDateKey();
    if (getProDailyHintsRemaining(loadSave(), todayKey) > 0) {
      consumeProDailyHint(todayKey);
      dispatch({ type: 'APPLY_HINT', move: hint.move });
      return;
    }
    const res = spendCoins(BOOSTER_PRICES.hintExtra, 'hintsPaid');
    if (!res.ok) {
      setLowCoinsPrompt((prev) => ({
        reason: 'Hint',
        needed: BOOSTER_PRICES.hintExtra,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      return;
    }
    dispatch({ type: 'APPLY_HINT', move: hint.move });
  }, [store.game, store.hintsUsedThisLevel, isFreeEconomyMode]);

  const usePlusThreeMoves = useCallback(() => {
    if (store.zenMode || store.plusMovesUsedThisLevel) return;
    if (store.game.status === 'won') return;
    if (!isFreeEconomyMode) {
      const res = spendCoins(BOOSTER_PRICES.plusThreeMoves, 'plusThreeMoves');
      if (!res.ok) {
        setLowCoinsPrompt((prev) => ({
          reason: '+3 Moves',
          needed: BOOSTER_PRICES.plusThreeMoves,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
        return;
      }
    }
    dispatch({ type: 'ADD_BONUS_MOVES', amount: 3, markPlusMovesUsed: true });
  }, [
    store.zenMode,
    store.plusMovesUsedThisLevel,
    store.game.status,
    isFreeEconomyMode,
  ]);

  const grantRewardedBonusMoves = useCallback((amount = 3) => {
    dispatch({
      type: 'ADD_BONUS_MOVES',
      amount,
      markPlusMovesUsed: false,
    });
  }, []);

  const grantRewardedFreeHint = useCallback(() => {
    const playableState =
      store.game.movesLeft <= 0 || store.game.status === 'lost'
        ? addBonusMovesPure(store.game, 1)
        : store.game;
    const hint = getOptimalHint(playableState);
    if (hint.found && hint.move) {
      dispatch({
        type: 'APPLY_HINT',
        move: hint.move,
        ensurePlayableMove: true,
      });
    } else if (store.game.movesLeft <= 0) {
      dispatch({
        type: 'ADD_BONUS_MOVES',
        amount: 1,
        markPlusMovesUsed: false,
      });
    }
  }, [store.game]);

  const dismissLowCoinsPrompt = useCallback(() => {
    setLowCoinsPrompt(null);
  }, []);

  const dismissHintDeadEnd = useCallback(() => {
    dispatch({ type: 'DISMISS_HINT_DEAD_END' });
  }, []);

  const resetLevel = useCallback(() => {
    setLowCoinsPrompt(null);
    dispatch({ type: 'RESET_LEVEL' });
  }, []);

  const switchToDailyPractice = useCallback(() => {
    setLowCoinsPrompt(null);
    finalizeDailyScoredAttempt();
    dispatch({ type: 'SWITCH_TO_DAILY_PRACTICE' });
  }, [finalizeDailyScoredAttempt]);

  const nextLevel = useCallback(() => {
    setLowCoinsPrompt(null);
    dispatch({ type: 'NEXT_LEVEL' });
  }, []);

  const regenerateLevel = useCallback(
    (seed: number, presetId: DifficultyId) => {
      setLowCoinsPrompt(null);
      dispatch({ type: 'REGENERATE_LEVEL', seed, presetId });
    },
    []
  );

  const selectionStats = useMemo(
    () => getSelectionStats(store.game),
    [store.game]
  );
  const selectedSum = selectionStats.fixedSum;
  const selectedWildCount = selectionStats.wildCount;
  const canPark = useMemo(() => canParkSelectedCard(store.game), [store.game]);
  const deadEnd = useMemo(
    () =>
      store.zenMode || store.generationError ? false : detectDeadEnd(store.game),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      store.zenMode,
      store.generationError,
      store.game.columns,
      store.game.stock,
      store.game.waste,
      store.game.freeCells,
      store.game.targets,
      store.game.movesLeft,
      store.game.status,
    ]
  );
  const stars = useMemo(
    () => calculateStars(store.game.movesUsed, store.game.par),
    [store.game.movesUsed, store.game.par]
  );

  const coinsAwarded = useMemo(
    () =>
      store.game.status === 'won' &&
      !store.dailyLevel?.isPractice &&
      !store.zenMode
        ? calculateCoinReward(stars, store.game.movesUsed, store.game.par)
        : 0,
    [
      store.game.status,
      store.dailyLevel?.isPractice,
      store.zenMode,
      stars,
      store.game.movesUsed,
      store.game.par,
    ]
  );

  const isNewBest = useMemo(
    () =>
      store.game.status === 'won' &&
      !store.zenMode &&
      store.levelBestBeforeWin !== null &&
      store.game.movesUsed < store.levelBestBeforeWin,
    [
      store.game.status,
      store.zenMode,
      store.levelBestBeforeWin,
      store.game.movesUsed,
    ]
  );

  const unlockedCardIds = useMemo(
    () => store.unlockedFeedback?.cardIds ?? [],
    [store.unlockedFeedback]
  );

  const canUndoOneMove = store.zenMode && store.zenUndoStack.length > 0;

  const { hintCost, isProDailyHint } = useMemo(() => {
    void saveTick;
    if (isFreeEconomyMode || store.hintsUsedThisLevel === 0) {
      return { hintCost: 0, isProDailyHint: false };
    }
    const proLeft = getProDailyHintsRemaining(loadSave(), getUtcDateKey());
    if (proLeft > 0) {
      return { hintCost: 0, isProDailyHint: true };
    }
    return { hintCost: BOOSTER_PRICES.hintExtra, isProDailyHint: false };
  }, [saveTick, isFreeEconomyMode, store.hintsUsedThisLevel]);

  const extraRewindCost =
    isFreeEconomyMode || !store.game.rewindUsed ? 0 : BOOSTER_PRICES.extraRewind;
  const plusMovesCost = isFreeEconomyMode ? 0 : BOOSTER_PRICES.plusThreeMoves;

  const value = useMemo<GameContextValue>(
    () => ({
      state: store.game,
      seed: store.seed,
      presetId: store.presetId,
      questLevel: store.questLevel,
      dailyLevel: store.dailyLevel,
      zenMode: store.zenMode,
      tutorialMode,
      zenSessionCompleted: store.zenSessionCompleted,
      canUndoOneMove,
      hintsUsedThisLevel: store.hintsUsedThisLevel,
      hintCost,
      isProDailyHint,
      extraRewindCost,
      plusMovesCost,
      plusMovesUsedThisLevel: store.plusMovesUsedThisLevel,
      lowCoinsPrompt,
      actionLog: store.actionLog,
      solverMeta: store.solverMeta,
      selectedSum,
      selectedWildCount,
      canPark,
      deadEnd,
      stars,
      bestStreak: store.bestStreak,
      cardsRemaining,
      cardsCleared,
      coinsAwarded,
      isNewBest,
      rejection: store.rejection,
      freeCellRejection: store.freeCellRejection,
      showMomentumBonus: store.momentumNoticeNonce !== null,
      momentumNoticeNonce: store.momentumNoticeNonce,
      activeHint: store.activeHint,
      hintDeadEndNotice: store.hintDeadEndNotice,
      unlockedCardIds,
      clearFeedback: store.clearFeedback,
      dealNonce: store.dealNonce,
      generationError: store.generationError,
      wasteFlipKey: store.wasteFlipKey,
      selectCard,
      deselectCard,
      toggleCard,
      submitToTarget,
      drawFromStock,
      parkToFreeCell,
      rewind,
      undoOneMove,
      requestHint,
      usePlusThreeMoves,
      grantRewardedBonusMoves,
      grantRewardedFreeHint,
      dismissLowCoinsPrompt,
      dismissHintDeadEnd,
      resetLevel,
      switchToDailyPractice,
      finalizeDailyScoredAttempt,
      nextLevel,
      regenerateLevel,
    }),
    [
      store.game,
      store.seed,
      store.presetId,
      store.questLevel,
      store.dailyLevel,
      store.zenMode,
      tutorialMode,
      store.zenSessionCompleted,
      canUndoOneMove,
      store.hintsUsedThisLevel,
      hintCost,
      isProDailyHint,
      extraRewindCost,
      plusMovesCost,
      store.plusMovesUsedThisLevel,
      lowCoinsPrompt,
      store.actionLog,
      store.solverMeta,
      selectedSum,
      selectedWildCount,
      canPark,
      deadEnd,
      stars,
      store.bestStreak,
      cardsRemaining,
      cardsCleared,
      coinsAwarded,
      isNewBest,
      store.rejection,
      store.freeCellRejection,
      store.momentumNoticeNonce,
      store.activeHint,
      store.hintDeadEndNotice,
      unlockedCardIds,
      store.clearFeedback,
      store.dealNonce,
      store.generationError,
      store.wasteFlipKey,
      selectCard,
      deselectCard,
      toggleCard,
      submitToTarget,
      drawFromStock,
      parkToFreeCell,
      rewind,
      undoOneMove,
      requestHint,
      usePlusThreeMoves,
      grantRewardedBonusMoves,
      grantRewardedFreeHint,
      dismissLowCoinsPrompt,
      dismissHintDeadEnd,
      resetLevel,
      switchToDailyPractice,
      finalizeDailyScoredAttempt,
      nextLevel,
      regenerateLevel,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return ctx;
}
