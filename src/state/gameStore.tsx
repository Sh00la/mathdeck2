import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import {
  DIFFICULTY_PRESETS,
  generateLevel,
  type DifficultyId,
} from '../game/level';
import {
  calculateStars,
  canParkSelectedCard,
  deselectCard as deselectCardPure,
  drawFromStock as drawFromStockPure,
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
import type { GameState } from '../game/types';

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

interface StoreState {
  seed: number;
  presetId: DifficultyId;
  initialGame: GameState;
  game: GameState;
  solverMeta: SolverMeta;
  rejection: RejectionFeedback | null;
  freeCellRejection: FreeCellRejectionFeedback | null;
  momentumNoticeNonce: number | null;
  activeHint: ActiveHint | null;
  hintDeadEndNotice: boolean;
  unlockedFeedback: UnlockedFeedback | null;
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
  | { type: 'REWIND' }
  | { type: 'REQUEST_HINT' }
  | { type: 'CLEAR_HINT'; nonce: number }
  | { type: 'CLEAR_UNLOCKED'; nonce: number }
  | { type: 'DISMISS_HINT_DEAD_END' }
  | { type: 'CLEAR_REJECTION'; nonce: number }
  | { type: 'CLEAR_FREE_CELL_REJECTION'; nonce: number }
  | { type: 'CLEAR_MOMENTUM_NOTICE'; nonce: number }
  | { type: 'RESET_LEVEL' }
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

function createGeneratedStoreState(
  seed: number,
  presetId: DifficultyId
): StoreState {
  try {
    const generated = generateLevel(seed, DIFFICULTY_PRESETS[presetId]);
    return {
      seed,
      presetId,
      initialGame: generated.state,
      game: generated.state,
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
      generationError: null,
      wasteFlipKey: 0,
    };
  } catch (error) {
    return {
      seed,
      presetId,
      initialGame: EMPTY_ERROR_GAME_STATE,
      game: EMPTY_ERROR_GAME_STATE,
      solverMeta: {
        par: 0,
        elapsedMs: 0,
        nodesVisited: 0,
        seedUsed: seed,
      },
      rejection: null,
      freeCellRejection: null,
      momentumNoticeNonce: null,
      activeHint: null,
      hintDeadEndNotice: false,
      unlockedFeedback: null,
      generationError:
        error instanceof Error ? error.message : 'Failed to generate level',
      wasteFlipKey: 0,
    };
  }
}

function createInitialStoreState(initialGame?: GameState): StoreState {
  if (initialGame) {
    return {
      seed: 1,
      presetId: 'easy',
      initialGame,
      game: initialGame,
      solverMeta: {
        par: initialGame.par,
        elapsedMs: 0,
        nodesVisited: 0,
        seedUsed: 1,
      },
      rejection: null,
      freeCellRejection: null,
      momentumNoticeNonce: null,
      activeHint: null,
      hintDeadEndNotice: false,
      unlockedFeedback: null,
      generationError: null,
      wasteFlipKey: 0,
    };
  }
  return createGeneratedStoreState(1, 'easy');
}

function gameReducer(state: StoreState, action: GameAction): StoreState {
  switch (action.type) {
    case 'SELECT_CARD':
      return {
        ...state,
        game: selectCardPure(state.game, action.cardId),
        rejection: null,
        freeCellRejection: null,
      };
    case 'DESELECT_CARD':
      return {
        ...state,
        game: deselectCardPure(state.game, action.cardId),
        rejection: null,
        freeCellRejection: null,
      };
    case 'TOGGLE_CARD':
      return {
        ...state,
        game: state.game.selection.includes(action.cardId)
          ? deselectCardPure(state.game, action.cardId)
          : selectCardPure(state.game, action.cardId),
        rejection: null,
        freeCellRejection: null,
      };
    case 'SUBMIT_TO_TARGET': {
      if (state.game.selection.length === 0) {
        return state;
      }
      const result = submitToTargetPure(state.game, action.targetIndex);
      if (result.accepted) {
        return {
          ...state,
          game: result.state,
          rejection: null,
          freeCellRejection: null,
          activeHint: null,
          hintDeadEndNotice: false,
          momentumNoticeNonce: result.momentumTriggered
            ? (state.momentumNoticeNonce ?? 0) + 1
            : state.momentumNoticeNonce,
          unlockedFeedback:
            result.unlockedCardIds.length > 0
              ? {
                  cardIds: result.unlockedCardIds,
                  nonce: (state.unlockedFeedback?.nonce ?? 0) + 1,
                }
              : state.unlockedFeedback,
        };
      }
      return {
        ...state,
        game: result.state,
        rejection: {
          targetIndex: action.targetIndex,
          cardIds: [...state.game.selection],
          nonce: (state.rejection?.nonce ?? 0) + 1,
        },
        freeCellRejection: null,
      };
    }
    case 'DRAW_FROM_STOCK': {
      const nextGame = drawFromStockPure(state.game);
      const drew = nextGame !== state.game;
      return {
        ...state,
        game: nextGame,
        rejection: null,
        freeCellRejection: null,
        activeHint: drew ? null : state.activeHint,
        hintDeadEndNotice: false,
        wasteFlipKey: drew ? state.wasteFlipKey + 1 : state.wasteFlipKey,
      };
    }
    case 'PARK_TO_FREE_CELL': {
      const { state: nextGame, parked } = parkToFreeCellPure(
        state.game,
        action.cellIndex
      );
      if (parked) {
        return {
          ...state,
          game: nextGame,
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
    case 'REWIND':
      return {
        ...state,
        game: rewindMovesPure(state.game, 5),
        rejection: null,
        freeCellRejection: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
      };
    case 'REQUEST_HINT': {
      if (state.game.status !== 'playing') return state;
      const hint = getOptimalHint(state.game);
      if (hint.found && hint.move) {
        return {
          ...state,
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
        rejection: null,
        freeCellRejection: null,
        momentumNoticeNonce: null,
        activeHint: null,
        hintDeadEndNotice: false,
        unlockedFeedback: null,
        wasteFlipKey: 0,
      };
    case 'REGENERATE_LEVEL':
      return createGeneratedStoreState(action.seed, action.presetId);
  }
}

interface GameContextValue {
  state: GameState;
  seed: number;
  presetId: DifficultyId;
  solverMeta: SolverMeta;
  selectedSum: number;
  selectedWildCount: number;
  canPark: boolean;
  deadEnd: boolean;
  stars: 1 | 2 | 3;
  rejection: RejectionFeedback | null;
  freeCellRejection: FreeCellRejectionFeedback | null;
  showMomentumBonus: boolean;
  momentumNoticeNonce: number | null;
  activeHint: ActiveHint | null;
  hintDeadEndNotice: boolean;
  unlockedCardIds: string[];
  generationError: string | null;
  wasteFlipKey: number;
  selectCard: (cardId: string) => void;
  deselectCard: (cardId: string) => void;
  toggleCard: (cardId: string) => void;
  submitToTarget: (targetIndex: number) => void;
  drawFromStock: () => void;
  parkToFreeCell: (cellIndex: 0 | 1) => void;
  rewind: () => void;
  requestHint: () => void;
  dismissHintDeadEnd: () => void;
  resetLevel: () => void;
  regenerateLevel: (seed: number, presetId: DifficultyId) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({
  children,
  initialGame,
}: {
  children: ReactNode;
  initialGame?: GameState;
}) {
  const [store, dispatch] = useReducer(
    gameReducer,
    initialGame,
    createInitialStoreState
  );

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

  const rewind = useCallback(() => {
    dispatch({ type: 'REWIND' });
  }, []);

  const requestHint = useCallback(() => {
    dispatch({ type: 'REQUEST_HINT' });
  }, []);

  const dismissHintDeadEnd = useCallback(() => {
    dispatch({ type: 'DISMISS_HINT_DEAD_END' });
  }, []);

  const resetLevel = useCallback(() => {
    dispatch({ type: 'RESET_LEVEL' });
  }, []);

  const regenerateLevel = useCallback(
    (seed: number, presetId: DifficultyId) => {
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
    () => (store.generationError ? false : detectDeadEnd(store.game)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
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

  const unlockedCardIds = useMemo(
    () => store.unlockedFeedback?.cardIds ?? [],
    [store.unlockedFeedback]
  );

  const value = useMemo<GameContextValue>(
    () => ({
      state: store.game,
      seed: store.seed,
      presetId: store.presetId,
      solverMeta: store.solverMeta,
      selectedSum,
      selectedWildCount,
      canPark,
      deadEnd,
      stars,
      rejection: store.rejection,
      freeCellRejection: store.freeCellRejection,
      showMomentumBonus: store.momentumNoticeNonce !== null,
      momentumNoticeNonce: store.momentumNoticeNonce,
      activeHint: store.activeHint,
      hintDeadEndNotice: store.hintDeadEndNotice,
      unlockedCardIds,
      generationError: store.generationError,
      wasteFlipKey: store.wasteFlipKey,
      selectCard,
      deselectCard,
      toggleCard,
      submitToTarget,
      drawFromStock,
      parkToFreeCell,
      rewind,
      requestHint,
      dismissHintDeadEnd,
      resetLevel,
      regenerateLevel,
    }),
    [
      store.game,
      store.seed,
      store.presetId,
      store.solverMeta,
      selectedSum,
      selectedWildCount,
      canPark,
      deadEnd,
      stars,
      store.rejection,
      store.freeCellRejection,
      store.momentumNoticeNonce,
      store.activeHint,
      store.hintDeadEndNotice,
      unlockedCardIds,
      store.generationError,
      store.wasteFlipKey,
      selectCard,
      deselectCard,
      toggleCard,
      submitToTarget,
      drawFromStock,
      parkToFreeCell,
      rewind,
      requestHint,
      dismissHintDeadEnd,
      resetLevel,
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
