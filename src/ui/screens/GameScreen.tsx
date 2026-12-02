import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Lightbulb,
  Lock,
  Pause,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_PRESETS, type DifficultyId } from '../../game/level';
import { describeRule } from '../../game/rules';
import {
  getDailyDifficultyConfig,
  getDailyWeekdayLabel,
  getPuzzleNumber,
  type DailyDayResult,
} from '../../game/daily';
import {
  getQuestWorld,
  isWorldUnlocked,
  LEVELS_PER_WORLD,
  QUEST_WORLDS,
} from '../../game/worlds';
import type { TutorialSpotlightTarget } from '../../game/tutorial';
import type { Card as CardData } from '../../game/types';
import {
  GameProvider,
  useGame,
  type DailyLevelRef,
  type QuestLevelRef,
} from '../../state/gameStore';
import {
  loadSave,
  markCoachMarkSeen,
  type CoachMarkMechanic,
} from '../../state/save';
import { useSettings } from '../../state/settingsStore';
import { getWorldForPreset, type WorldId } from '../../theme';
import {
  Button,
  Card,
  CoachMarkModal,
  DailyResultScreen,
  IconButton,
  LoseScreen,
  Modal,
  MovesCounter,
  Panel,
  ParticleLayer,
  SettingsPanelContent,
  TargetCard,
  WinScreen,
  type ParticleLayerHandle,
} from '../components';

export interface GameScreenProps {
  onBack: () => void;
  onHome?: () => void;
  onWorldChange?: (world: WorldId, accentColor?: string) => void;
  questTarget?: QuestLevelRef | null;
  dailyTarget?: DailyLevelRef | null;
}

const NOOP = () => {};

interface FlyingCardEffect {
  key: string;
  card: CardData;
  left: number;
  top: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
}

interface PendingClearSnapshot {
  targetIndex: number;
  rects: Record<string, DOMRect>;
  targetRect: DOMRect | null;
}

function detectBoardMechanics(state: {
  columns: CardData[][];
  stock: CardData[];
  waste: CardData | null;
  freeCells: [CardData | null, CardData | null];
  targets: Array<{ type: string }>;
}): CoachMarkMechanic[] {
  const allCards: CardData[] = [
    ...state.columns.flat(),
    ...state.stock,
    ...(state.waste ? [state.waste] : []),
    ...(state.freeCells[0] ? [state.freeCells[0]] : []),
    ...(state.freeCells[1] ? [state.freeCells[1]] : []),
  ];
  const found: CoachMarkMechanic[] = [];
  if (allCards.some((c) => c.kind === 'wild')) {
    found.push('wild');
  }
  if (allCards.some((c) => c.kind === 'locked' || c.kind === 'key')) {
    found.push('lockedKey');
  }
  if (state.targets.some((t) => t.type === 'ALGEBRA')) {
    found.push('algebra');
  }
  return found;
}

export function GameBoard({
  onBack,
  onHome,
  onWorldChange,
  onRetryGeneration,
  tutorialMode = false,
  spotlightTarget = null,
  onSpotlightRectChange,
}: {
  onBack: () => void;
  onHome?: () => void;
  onWorldChange?: (world: WorldId, accentColor?: string) => void;
  onRetryGeneration?: () => void;
  tutorialMode?: boolean;
  spotlightTarget?: TutorialSpotlightTarget | null;
  onSpotlightRectChange?: (rect: DOMRect | null) => void;
}) {
  const {
    state,
    seed,
    presetId,
    questLevel,
    dailyLevel,
    actionLog,
    solverMeta,
    selectedSum,
    selectedWildCount,
    canPark,
    deadEnd,
    stars,
    bestStreak,
    cardsRemaining,
    cardsCleared,
    coinsAwarded,
    isNewBest,
    rejection,
    freeCellRejection,
    showMomentumBonus,
    momentumNoticeNonce,
    activeHint,
    hintDeadEndNotice,
    unlockedCardIds,
    clearFeedback,
    dealNonce,
    generationError,
    wasteFlipKey,
    toggleCard,
    submitToTarget,
    drawFromStock,
    parkToFreeCell,
    rewind,
    requestHint,
    dismissHintDeadEnd,
    resetLevel,
    switchToDailyPractice,
    finalizeDailyScoredAttempt,
    nextLevel,
    regenerateLevel,
  } = useGame();

  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseView, setPauseView] = useState<'menu' | 'settings'>('menu');
  const [dailyLossResultShown, setDailyLossResultShown] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState<DifficultyId>(presetId);
  const [draftSeed, setDraftSeed] = useState<string>(String(seed));
  const [isDealing, setIsDealing] = useState(true);
  const [newlyExposedIds, setNewlyExposedIds] = useState<string[]>([]);
  const [flyingCards, setFlyingCards] = useState<FlyingCardEffect[]>([]);
  const [pulsingTargetIndex, setPulsingTargetIndex] = useState<number | null>(
    null
  );
  const [momentumDotBurst, setMomentumDotBurst] = useState(false);
  const [coachMarkQueue, setCoachMarkQueue] = useState<CoachMarkMechanic[]>([]);

  const titleTapTimesRef = useRef<number[]>([]);
  const particleLayerRef = useRef<ParticleLayerHandle | null>(null);
  const cardElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const targetElsRef = useRef<Record<number, HTMLElement | null>>({});
  const targetRowElRef = useRef<HTMLElement | null>(null);
  const stockElRef = useRef<HTMLDivElement | null>(null);
  const freeCell0ElRef = useRef<HTMLDivElement | null>(null);
  const momentumElRef = useRef<HTMLDivElement | null>(null);
  const hintBtnElRef = useRef<HTMLDivElement | null>(null);
  const rewindBtnElRef = useRef<HTMLDivElement | null>(null);
  const pendingClearSnapshotRef = useRef<PendingClearSnapshot | null>(null);
  const prevColBottomIdsRef = useRef<{
    dealNonce: number;
    ids: Set<string>;
  } | null>(null);
  const fxTimersRef = useRef<number[]>([]);

  const registerCardEl = useCallback((cardId: string, el: HTMLElement | null) => {
    if (el) {
      cardElsRef.current.set(cardId, el);
    } else {
      cardElsRef.current.delete(cardId);
    }
  }, []);

  const questWorld = questLevel ? getQuestWorld(questLevel.worldIndex) : null;

  useEffect(() => {
    if (questWorld) {
      onWorldChange?.(questWorld.backdrop, questWorld.accentColor);
    } else {
      onWorldChange?.(getWorldForPreset(presetId));
    }
  }, [questWorld, presetId, onWorldChange]);

  // Queue one-time Quest Coach-Marks when Wild, Locked/Key, or Algebra first appear
  useEffect(() => {
    if (tutorialMode || !questLevel || generationError || state.status !== 'playing') {
      setCoachMarkQueue([]);
      return;
    }
    const seen = new Set(loadSave().learn.seenCoachMarks);
    const present = detectBoardMechanics(state);
    const unseen = present.filter((m) => !seen.has(m));
    setCoachMarkQueue(unseen);
  }, [tutorialMode, questLevel, dealNonce, generationError, state.status, state]);

  // Measure Tutorial Spotlight element rect when tutorialMode is active
  useLayoutEffect(() => {
    if (!tutorialMode || !onSpotlightRectChange) return;

    const measure = () => {
      if (!spotlightTarget || spotlightTarget === 'none') {
        onSpotlightRectChange(null);
        return;
      }
      let el: HTMLElement | null = null;
      if (spotlightTarget.startsWith('card:')) {
        const cardId = spotlightTarget.slice(5);
        el = cardElsRef.current.get(cardId) ?? null;
      } else if (spotlightTarget.startsWith('target:')) {
        const idx = Number(spotlightTarget.slice(7));
        el = targetElsRef.current[idx] ?? null;
      } else if (spotlightTarget === 'target-row') {
        el = targetRowElRef.current;
      } else if (spotlightTarget === 'stock') {
        el = stockElRef.current;
      } else if (spotlightTarget === 'free-cell-0') {
        el = freeCell0ElRef.current;
      } else if (spotlightTarget === 'momentum') {
        el = momentumElRef.current;
      } else if (spotlightTarget === 'hint') {
        el = hintBtnElRef.current;
      } else if (spotlightTarget === 'rewind') {
        el = rewindBtnElRef.current;
      }
      onSpotlightRectChange(el ? el.getBoundingClientRect() : null);
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    const postDeal = window.setTimeout(measure, 380);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(postDeal);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [
    tutorialMode,
    spotlightTarget,
    onSpotlightRectChange,
    state.columns,
    state.waste,
    state.freeCells,
    state.selection,
    isDealing,
  ]);

  useEffect(() => {
    return () => {
      for (const id of fxTimersRef.current) {
        window.clearTimeout(id);
      }
      fxTimersRef.current = [];
    };
  }, []);

  // Column-by-column deal window on level start / reset / next level
  useEffect(() => {
    setIsDealing(true);
    setFlyingCards([]);
    setPulsingTargetIndex(null);
    const timer = window.setTimeout(() => {
      setIsDealing(false);
    }, 580);
    return () => window.clearTimeout(timer);
  }, [dealNonce]);

  useEffect(() => {
    if (state.movesUsed > 0 && isDealing) {
      setIsDealing(false);
    }
  }, [state.movesUsed, isDealing]);

  // Smooth rise for newly exposed bottom card in each column
  useLayoutEffect(() => {
    const currentBottomIds = new Set<string>();
    for (const col of state.columns) {
      if (col.length > 0) {
        currentBottomIds.add(col[col.length - 1].id);
      }
    }
    const prev = prevColBottomIdsRef.current;
    if (!prev || prev.dealNonce !== dealNonce) {
      prevColBottomIdsRef.current = { dealNonce, ids: currentBottomIds };
      setNewlyExposedIds([]);
      return;
    }

    const appeared: string[] = [];
    for (const id of currentBottomIds) {
      if (!prev.ids.has(id)) {
        appeared.push(id);
      }
    }
    prevColBottomIdsRef.current = { dealNonce, ids: currentBottomIds };

    if (appeared.length > 0) {
      setNewlyExposedIds(appeared);
      const timer = window.setTimeout(() => {
        setNewlyExposedIds((curr) =>
          curr.filter((id) => !appeared.includes(id))
        );
      }, 240);
      return () => window.clearTimeout(timer);
    }
  }, [state.columns, dealNonce]);

  // Brief burst on the 3 momentum dots when streak hits 3
  useEffect(() => {
    if (momentumNoticeNonce === null) {
      setMomentumDotBurst(false);
      return;
    }
    setMomentumDotBurst(true);
    const timer = window.setTimeout(() => {
      setMomentumDotBurst(false);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [momentumNoticeNonce]);

  // Flying cards arc + confetti burst + Target scale pulse on valid clear
  useEffect(() => {
    if (!clearFeedback) return;
    const snapshot = pendingClearSnapshotRef.current;
    pendingClearSnapshotRef.current = null;

    if (
      reduceMotion ||
      !snapshot ||
      snapshot.targetIndex !== clearFeedback.targetIndex ||
      !snapshot.targetRect ||
      snapshot.targetRect.width <= 0
    ) {
      return;
    }

    const targetRect = snapshot.targetRect;
    const targetCx = targetRect.left + targetRect.width / 2;
    const targetCy = targetRect.top + targetRect.height / 2;

    const batch: FlyingCardEffect[] = [];
    for (const card of clearFeedback.cards) {
      const rect = snapshot.rects[card.id];
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      const cardCx = rect.left + rect.width / 2;
      const cardCy = rect.top + rect.height / 2;
      batch.push({
        key: `${clearFeedback.nonce}-${card.id}`,
        card,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        dx: targetCx - cardCx,
        dy: targetCy - cardCy,
      });
    }

    if (batch.length > 0) {
      setFlyingCards((prev) => [...prev, ...batch]);
      const batchKeys = new Set(batch.map((b) => b.key));
      const cleanupFlyTimer = window.setTimeout(() => {
        setFlyingCards((prev) => prev.filter((item) => !batchKeys.has(item.key)));
      }, 330);
      fxTimersRef.current.push(cleanupFlyTimer);
    }

    const particleCount = 10 + (clearFeedback.nonce % 5);
    const impactTimer = window.setTimeout(() => {
      particleLayerRef.current?.burst(targetCx, targetCy, particleCount);
      setPulsingTargetIndex(clearFeedback.targetIndex);
    }, 250);
    const clearPulseTimer = window.setTimeout(() => {
      setPulsingTargetIndex((curr) =>
        curr === clearFeedback.targetIndex ? null : curr
      );
    }, 510);
    fxTimersRef.current.push(impactTimer, clearPulseTimer);
  }, [clearFeedback, reduceMotion]);

  const handleTargetClick = useCallback(
    (targetIndex: number) => {
      if (state.selection.length > 0) {
        const rects: Record<string, DOMRect> = {};
        for (const id of state.selection) {
          const el = cardElsRef.current.get(id);
          if (el) {
            rects[id] = el.getBoundingClientRect();
          }
        }
        const targetEl = targetElsRef.current[targetIndex];
        pendingClearSnapshotRef.current = {
          targetIndex,
          rects,
          targetRect: targetEl ? targetEl.getBoundingClientRect() : null,
        };
      }
      submitToTarget(targetIndex);
    },
    [state.selection, submitToTarget]
  );

  const handleTitleTap = () => {
    const now = Date.now();
    const recent = titleTapTimesRef.current.filter((t) => now - t < 600);
    recent.push(now);
    if (recent.length >= 3) {
      titleTapTimesRef.current = [];
      setDebugOpen((prev) => !prev);
    } else {
      titleTapTimesRef.current = recent;
    }
  };

  if (generationError) {
    return (
      <LevelPrepErrorPanel
        onRetry={() => {
          if (questLevel && onRetryGeneration) {
            onRetryGeneration();
          } else {
            regenerateLevel(seed + 1, presetId);
          }
        }}
        onBack={onBack}
      />
    );
  }

  const hasSelection = state.selection.length > 0;
  const rejectedCardIds = new Set(rejection?.cardIds ?? []);
  const unlockedCardIdSet = new Set(unlockedCardIds);
  const newlyExposedIdSet = new Set(newlyExposedIds);
  const canRewind = !state.rewindUsed && state.history.length > 0;
  const isHintOnlyDeadEnd = !deadEnd && hintDeadEndNotice;

  const wildLabel = selectedWildCount > 1 ? `${selectedWildCount}×?` : '?';
  const sumDisplay =
    selectedWildCount > 0
      ? selectedSum > 0
        ? `${selectedSum} + ${wildLabel}`
        : wildLabel
      : String(selectedSum);

  const hintedCardIds = new Set<string>(
    activeHint?.move.type === 'clear'
      ? activeHint.move.cardIds
      : activeHint?.move.type === 'park'
        ? [activeHint.move.cardId]
        : []
  );
  const hintedTargetIndex =
    activeHint?.move.type === 'clear' ? activeHint.move.targetIndex : null;
  const hintStock = activeHint?.move.type === 'draw';
  const hintedFreeCellIndex =
    activeHint?.move.type === 'park' ? activeHint.move.cellIndex : null;

  const isDailyScored = Boolean(dailyLevel && !dailyLevel.isPractice);
  const handleExit = useCallback(() => {
    if (isDailyScored && state.status === 'playing' && actionLog.length > 0) {
      finalizeDailyScoredAttempt();
    }
    onBack();
  }, [
    isDailyScored,
    state.status,
    actionLog.length,
    finalizeDailyScoredAttempt,
    onBack,
  ]);

  const handleGoHome = useCallback(() => {
    if (isDailyScored && state.status === 'playing' && actionLog.length > 0) {
      finalizeDailyScoredAttempt();
    }
    (onHome ?? onBack)();
  }, [
    isDailyScored,
    state.status,
    actionLog.length,
    finalizeDailyScoredAttempt,
    onHome,
    onBack,
  ]);

  const headerTitle = dailyLevel
    ? `Daily #${getPuzzleNumber(dailyLevel.dateKey)}`
    : `Level ${state.levelNumber}`;

  return (
    <div className="flex min-h-dvh w-full flex-col justify-between gap-[var(--md-space-3)] px-[var(--md-space-3)] py-[var(--md-space-4)] min-[375px]:gap-[var(--md-space-4)] min-[375px]:px-[var(--md-space-4)] min-[375px]:py-[var(--md-space-6)]">
      {/* Top Bar */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--md-space-2)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton aria-label="Back" onClick={handleExit}>
            <ArrowLeft className="h-5 w-5" />
          </IconButton>
          <button
            type="button"
            onClick={handleTitleTap}
            className="min-w-0 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)]"
          >
            <h1 className="truncate font-display text-base font-bold text-[var(--md-text)] min-[375px]:text-lg">
              {headerTitle}
            </h1>
          </button>
        </div>

        <div className="relative flex flex-col items-center text-center">
          <MovesCounter
            movesLeft={state.movesLeft}
            dealNonce={dealNonce}
            isPlaying={state.status === 'playing'}
          />
          <span className="mt-[2px] text-[11px] leading-none font-semibold tabular-nums text-[var(--md-text-muted)]">
            {dailyLevel?.isPractice ? `Par ${state.par} · Practice` : `Par ${state.par}`}
          </span>
          {showMomentumBonus && (
            <div
              key={momentumNoticeNonce}
              role="status"
              aria-live="polite"
              className="md-momentum-badge pointer-events-none absolute top-0 left-full z-30 ml-[var(--md-space-2)] rounded-[var(--md-radius-pill)] bg-[var(--md-mint)] px-[var(--md-space-2)] py-[2px] font-display text-[11px] leading-tight font-bold whitespace-nowrap text-[var(--md-ink-on-accent)] shadow-[0_0_16px_var(--md-mint)]"
            >
              +1 MOVE
            </div>
          )}
        </div>

        <div className="flex justify-end">
          {!tutorialMode && (
            <IconButton
              aria-label="Pause game"
              onClick={() => {
                setPauseView('menu');
                setPauseOpen(true);
              }}
            >
              <Pause className="h-5 w-5" />
            </IconButton>
          )}
        </div>
      </header>

      {debugOpen && (
        <aside
          aria-label="Debug info"
          className="flex flex-col gap-[var(--md-space-2)] rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-backdrop)] px-[var(--md-space-3)] py-[var(--md-space-2)] font-mono text-xs text-[var(--md-text)]"
        >
          <p>
            movesLeft: {state.movesLeft} | stock: {state.stock.length} | waste:{' '}
            {state.waste ? state.waste.value : 'empty'} | freeCells: [
            {state.freeCells.map((c) => (c ? c.value : 'empty')).join(', ')}] |
            status: {state.status}
          </p>
          <p>
            par: {solverMeta.par} | solverTime:{' '}
            {solverMeta.elapsedMs.toFixed(1)} ms | nodes:{' '}
            {solverMeta.nodesVisited} | seedUsed: {solverMeta.seedUsed}
          </p>
          <div className="flex flex-wrap items-center gap-[var(--md-space-2)] pt-[var(--md-space-1)] font-sans">
            <label className="flex items-center gap-[var(--md-space-1)] text-xs text-[var(--md-text-muted)]">
              <span>Preset</span>
              <select
                value={draftPreset}
                onChange={(e) => setDraftPreset(e.target.value as DifficultyId)}
                className="rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface)] px-[var(--md-space-2)] py-[4px] text-xs font-semibold text-[var(--md-text)]"
              >
                {(Object.keys(DIFFICULTY_PRESETS) as DifficultyId[]).map(
                  (id) => (
                    <option key={id} value={id}>
                      {DIFFICULTY_PRESETS[id].label}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="flex items-center gap-[var(--md-space-1)] text-xs text-[var(--md-text-muted)]">
              <span>Seed</span>
              <input
                type="number"
                value={draftSeed}
                onChange={(e) => setDraftSeed(e.target.value)}
                className="w-20 rounded-[var(--md-radius-sm)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface)] px-[var(--md-space-2)] py-[4px] text-xs font-semibold tabular-nums text-[var(--md-text)]"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                const parsed = Number.parseInt(draftSeed, 10);
                const nextSeed = Number.isFinite(parsed) ? parsed : 1;
                setDraftSeed(String(nextSeed));
                regenerateLevel(nextSeed, draftPreset);
              }}
              className="cursor-pointer rounded-[var(--md-radius-sm)] bg-[var(--md-coral)] px-[var(--md-space-3)] py-[4px] text-xs font-bold text-[var(--md-ink-on-accent)] hover:brightness-105 active:scale-[0.96]"
            >
              Regenerate
            </button>
          </div>
        </aside>
      )}

      {/* Main Play Area: Running Sum Pill + Targets + Momentum Meter + 6 Columns */}
      <main className="flex flex-1 flex-col gap-[var(--md-space-3)] min-[375px]:gap-[var(--md-space-4)]">
        {/* Running Sum Pill */}
        <div className="flex min-h-[32px] items-center justify-center">
          {hasSelection ? (
            <div
              key="sum-pill"
              role="status"
              aria-live="polite"
              className="md-sum-pill-pop inline-flex items-center gap-[var(--md-space-2)] rounded-[var(--md-radius-pill)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] px-[var(--md-space-3)] py-[var(--md-space-1)] shadow-[var(--md-shadow-card)]"
            >
              <span className="text-xs font-semibold text-[var(--md-text)]">
                Sum
              </span>
              <span className="font-display text-base leading-none font-bold tabular-nums text-[var(--md-gold)]">
                {sumDisplay}
              </span>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--md-text-muted)]">
              Select 1–3 cards
            </p>
          )}
        </div>

        {/* Target Row */}
        <section
          ref={targetRowElRef}
          aria-label="Target rules"
          className={
            state.targets.length <= 3
              ? 'grid grid-cols-3 gap-[var(--md-space-2)]'
              : state.targets.length === 4
                ? 'grid grid-cols-2 gap-[var(--md-space-2)] min-[420px]:grid-cols-4'
                : 'flex flex-wrap justify-center gap-[var(--md-space-2)]'
          }
        >
          {state.targets.map((rule, index) => {
            const label = describeRule(rule);
            return (
              <div
                key={`${index}-${label}`}
                ref={(el) => {
                  targetElsRef.current[index] = el;
                }}
                className={
                  state.targets.length >= 5
                    ? 'w-[calc(33.333%-6px)]'
                    : 'w-full'
                }
              >
                <TargetCard
                  label={label}
                  shaking={rejection?.targetIndex === index}
                  hinted={hintedTargetIndex === index}
                  pulsing={pulsingTargetIndex === index}
                  onClick={() => handleTargetClick(index)}
                />
              </div>
            );
          })}
        </section>

        {/* Three-dot Momentum Streak Meter */}
        <div
          ref={momentumElRef}
          aria-label={`Momentum streak ${state.streak} of 3`}
          className="mx-auto flex items-center justify-center gap-[var(--md-space-2)] px-[var(--md-space-2)] py-[var(--md-space-1)]"
        >
          {[0, 1, 2].map((pip) => {
            const isFilled = pip < state.streak;
            const isBursting = momentumDotBurst && state.streak === 0;
            const pipKey = isBursting
              ? `${pip}-burst-${momentumNoticeNonce}`
              : isFilled
                ? `${pip}-on`
                : `${pip}-off`;
            return (
              <span
                key={pipKey}
                aria-hidden="true"
                style={
                  isBursting && !reduceMotion
                    ? { animationDelay: `${pip * 55}ms` }
                    : undefined
                }
                className={`h-2.5 w-2.5 rounded-full border transition-[background-color,border-color,box-shadow] duration-150 ${
                  isBursting
                    ? 'border-[var(--md-mint)] bg-[var(--md-mint)] shadow-[0_0_8px_var(--md-mint)] md-momentum-dot-burst'
                    : isFilled
                      ? 'border-[var(--md-mint)] bg-[var(--md-mint)] shadow-[0_0_8px_var(--md-mint)] md-momentum-dot-pulse'
                      : 'border-[var(--md-hairline-strong)] bg-transparent'
                }`}
              />
            );
          })}
        </div>

        {/* 6-Column Board */}
        <section
          aria-label="Card columns"
          className="grid grid-cols-6 items-start gap-[var(--md-space-1)] pt-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {state.columns.map((column, colIndex) => (
            <div key={colIndex} className="flex flex-col">
              {column.length === 0 ? (
                <div
                  aria-label={`Column ${colIndex + 1}, empty`}
                  className="aspect-[3/4] w-full rounded-[var(--md-radius-md)] border border-dashed border-[var(--md-hairline)]"
                />
              ) : (
                column.map((card, cardIndex) => {
                  const isLast = cardIndex === column.length - 1;
                  const dealStyle =
                    isDealing && !reduceMotion
                      ? { animationDelay: `${colIndex * 35}ms` }
                      : undefined;
                  const dealClass = isDealing ? 'md-card-deal' : '';

                  if (isLast) {
                    const isSelected = state.selection.includes(card.id);
                    const isShaking = rejectedCardIds.has(card.id);
                    const isHinted = hintedCardIds.has(card.id);
                    const isNewlyExposed =
                      !isDealing && newlyExposedIdSet.has(card.id);
                    return (
                      <div
                        key={`${dealNonce}-${card.id}`}
                        ref={(el) => registerCardEl(card.id, el)}
                        style={dealStyle}
                        className={`relative w-full ${isSelected || isHinted ? 'z-20' : 'z-10'} ${dealClass}`}
                      >
                        <div className={isNewlyExposed ? 'md-card-expose' : undefined}>
                          <Card
                            value={card.value}
                            kind={card.kind}
                            keyId={card.keyId}
                            justUnlocked={unlockedCardIdSet.has(card.id)}
                            exposed
                            selected={isSelected}
                            shaking={isShaking}
                            hinted={isHinted}
                            onClick={() => toggleCard(card.id)}
                          />
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`${dealNonce}-${card.id}`}
                      style={dealStyle}
                      className={`relative h-[16px] w-full overflow-visible min-[375px]:h-[18px] ${dealClass}`}
                    >
                      <Card
                        value={card.value}
                        kind={card.kind}
                        keyId={card.keyId}
                        justUnlocked={unlockedCardIdSet.has(card.id)}
                        exposed={false}
                      />
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </section>
      </main>

      {/* Bottom Area: Stock + Waste | Free Cells | Utility Icon Buttons */}
      <footer
        aria-label="Stock, free cells, and tools"
        className="flex flex-nowrap items-center justify-between gap-[var(--md-space-1)] pb-[var(--md-space-2)] min-[375px]:gap-[var(--md-space-2)]"
      >
        {/* Left: Stock Pile & Waste Slot */}
        <div className="flex shrink-0 items-center gap-[3px] min-[360px]:gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]">
          <div ref={stockElRef} className="shrink-0">
            {state.stock.length > 0 ? (
              <button
                type="button"
                onClick={drawFromStock}
                aria-label={`Draw from stock pile (${state.stock.length} cards remaining, costs 1 move)`}
                className={`relative flex aspect-[3/4] w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-[var(--md-radius-md)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] p-[3px] shadow-[var(--md-shadow-card)] transition-transform duration-[90ms] ease-out hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] motion-reduce:transition-none motion-reduce:active:scale-100 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px] ${
                  hintStock ? 'md-hint-pulse z-20' : ''
                }`}
              >
                <div className="flex h-full w-full flex-col items-center justify-center rounded-[10px] border-2 border-[var(--md-hairline)] bg-[var(--md-surface)]">
                  <span className="font-display text-base leading-none font-bold tabular-nums text-[var(--md-text)] min-[375px]:text-lg">
                    {state.stock.length}
                  </span>
                </div>
              </button>
            ) : (
              <div
                aria-label="Stock pile, empty"
                className="flex aspect-[3/4] w-[36px] shrink-0 items-center justify-center rounded-[var(--md-radius-md)] border-2 border-dashed border-[var(--md-slot-border)] bg-[var(--md-slot-fill)] min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]"
              >
                <span className="font-display text-xs font-bold tabular-nums text-[var(--md-text-muted)] min-[375px]:text-sm">
                  0
                </span>
              </div>
            )}
          </div>

          <div className="w-[36px] shrink-0 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]">
            {state.waste ? (
              (() => {
                const wasteCard = state.waste;
                return (
                  <div
                    key={wasteCard.id}
                    ref={(el) => registerCardEl(wasteCard.id, el)}
                  >
                    <div
                      key={wasteFlipKey}
                      className={wasteFlipKey > 0 ? 'md-card-flip' : undefined}
                    >
                      <Card
                        value={wasteCard.value}
                        kind={wasteCard.kind}
                        keyId={wasteCard.keyId}
                        justUnlocked={unlockedCardIdSet.has(wasteCard.id)}
                        exposed
                        compactNarrow
                        selected={state.selection.includes(wasteCard.id)}
                        shaking={rejectedCardIds.has(wasteCard.id)}
                        hinted={hintedCardIds.has(wasteCard.id)}
                        onClick={() => toggleCard(wasteCard.id)}
                      />
                    </div>
                  </div>
                );
              })()
            ) : (
              <div
                aria-label="Waste slot, empty"
                className="aspect-[3/4] w-full rounded-[var(--md-radius-md)] border-2 border-dashed border-[var(--md-slot-border)] bg-[var(--md-slot-fill)]"
              />
            )}
          </div>
        </div>

        {/* Centre: 2 Free Cell Slots */}
        <div
          aria-label="Free cell slots"
          className="flex shrink-0 items-center gap-[3px] min-[360px]:gap-[var(--md-space-1)] min-[375px]:gap-[var(--md-space-2)]"
        >
          {state.freeCells.map((cellCard, index) => {
            const cellIndex = index as 0 | 1;
            const isShaking = freeCellRejection?.cellIndex === cellIndex;
            const isHintedCell = hintedFreeCellIndex === cellIndex;
            return (
              <div
                key={index}
                ref={index === 0 ? freeCell0ElRef : undefined}
                className="w-[36px] shrink-0 min-[360px]:w-[42px] min-[375px]:w-[44px] min-[420px]:w-[50px]"
              >
                {cellCard ? (
                  <div
                    key={cellCard.id}
                    ref={(el) => registerCardEl(cellCard.id, el)}
                  >
                    <Card
                      value={cellCard.value}
                      kind={cellCard.kind}
                      keyId={cellCard.keyId}
                      justUnlocked={unlockedCardIdSet.has(cellCard.id)}
                      exposed
                      compactNarrow
                      selected={state.selection.includes(cellCard.id)}
                      shaking={rejectedCardIds.has(cellCard.id)}
                      hinted={hintedCardIds.has(cellCard.id)}
                      onClick={() => toggleCard(cellCard.id)}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => parkToFreeCell(cellIndex)}
                    aria-label={
                      canPark
                        ? `Park selected card into free cell ${index + 1} (costs 1 move)`
                        : `Free cell ${index + 1}, empty`
                    }
                    className={`flex aspect-[3/4] w-full cursor-pointer items-center justify-center rounded-[var(--md-radius-md)] border-2 border-dashed bg-[var(--md-slot-fill)] transition-[transform,border-color] duration-[90ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                      isShaking
                        ? 'md-shake border-[var(--md-danger)]'
                        : isHintedCell
                          ? 'md-hint-pulse border-[var(--md-mint)]'
                          : canPark
                            ? 'border-[var(--md-mint)]'
                            : 'border-[var(--md-slot-border)]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Hint, Rewind, Boosters */}
        <div className="flex shrink-0 items-center gap-[2px] min-[360px]:gap-[var(--md-space-1)]">
          <div ref={hintBtnElRef} className="shrink-0">
            <IconButton
              aria-label="Hint"
              soundOnClick={false}
              disabled={state.status !== 'playing'}
              onClick={requestHint}
              className={
                state.status === 'playing'
                  ? 'text-[var(--md-gold)]'
                  : 'text-[var(--md-text-muted)] opacity-60'
              }
            >
              <Lightbulb className="h-5 w-5" />
            </IconButton>
          </div>
          <div ref={rewindBtnElRef} className="shrink-0">
            <IconButton
              aria-label={
                canRewind
                  ? 'Rewind last 5 moves (free once per level)'
                  : state.rewindUsed
                    ? 'Rewind locked (already used)'
                    : 'Rewind unavailable'
              }
              soundOnClick={false}
              disabled={!canRewind}
              onClick={rewind}
              className={
                canRewind
                  ? 'text-[var(--md-text)]'
                  : 'text-[var(--md-text-muted)] opacity-60'
              }
            >
              {state.rewindUsed ? (
                <Lock className="h-5 w-5" />
              ) : (
                <RotateCcw className="h-5 w-5" />
              )}
            </IconButton>
          </div>
          <IconButton
            aria-label="Boosters (coming soon)"
            disabled
            className="text-[var(--md-text-muted)]"
          >
            <Zap className="h-5 w-5" />
          </IconButton>
        </div>
      </footer>

      {/* Pause Modal */}
      <Modal
        open={pauseOpen}
        onClose={() => {
          setPauseOpen(false);
          setPauseView('menu');
        }}
        title={pauseView === 'settings' ? 'Settings' : 'Paused'}
      >
        {pauseView === 'settings' ? (
          <SettingsPanelContent onBack={() => setPauseView('menu')} />
        ) : (
          <div className="flex flex-col gap-[var(--md-space-3)]">
            <Button
              variant="primary"
              size="md"
              onClick={() => setPauseOpen(false)}
              className="w-full"
            >
              Resume
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setPauseView('settings')}
              className="w-full"
            >
              Settings
            </Button>
            {isDailyScored ? (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  switchToDailyPractice();
                  setPauseOpen(false);
                }}
                className="w-full"
              >
                Switch to Practice
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  resetLevel();
                  setPauseOpen(false);
                }}
                className="w-full"
              >
                Restart Level
              </Button>
            )}
            <Button
              variant="surface"
              size="md"
              onClick={handleExit}
              className="w-full"
            >
              {dailyLevel
                ? 'Back to Daily'
                : questLevel
                  ? 'Back to Quest'
                  : 'Back to Home'}
            </Button>
          </div>
        )}
      </Modal>

      {/* Dead End Modal (SPEC rule 11) & Hint No-Path Notice */}
      <Modal
        open={
          !tutorialMode &&
          (deadEnd || hintDeadEndNotice) &&
          state.status === 'playing' &&
          !pauseOpen
        }
        dismissible={isHintOnlyDeadEnd}
        onClose={isHintOnlyDeadEnd ? dismissHintDeadEnd : NOOP}
        title="No winning path from here"
      >
        <div className="flex flex-col gap-[var(--md-space-4)]">
          <p className="text-sm leading-relaxed text-[var(--md-text-muted)]">
            {isDailyScored
              ? 'No winning sequence remains from this board. You can rewind up to 5 moves or switch to Practice.'
              : 'No winning sequence remains from this board. You can rewind up to 5 moves or restart the level.'}
          </p>
          <div className="flex flex-col gap-[var(--md-space-2)]">
            <Button
              variant="primary"
              size="md"
              soundOnClick={false}
              disabled={!canRewind}
              onClick={rewind}
              className="w-full"
            >
              {canRewind
                ? 'Rewind (Free)'
                : state.rewindUsed
                  ? 'Rewind (Used)'
                  : 'Rewind Unavailable'}
            </Button>
            {isDailyScored ? (
              <>
                <Button
                  variant={canRewind ? 'secondary' : 'primary'}
                  size="md"
                  onClick={switchToDailyPractice}
                  className="w-full"
                >
                  Practise Board
                </Button>
                <Button
                  variant="surface"
                  size="md"
                  onClick={() => {
                    finalizeDailyScoredAttempt();
                    setDailyLossResultShown(true);
                  }}
                  className="w-full"
                >
                  End & Share Result
                </Button>
              </>
            ) : (
              <Button
                variant={canRewind ? 'secondary' : 'primary'}
                size="md"
                onClick={resetLevel}
                className="w-full"
              >
                Restart
              </Button>
            )}
            {isHintOnlyDeadEnd && (
              <Button
                variant="surface"
                size="md"
                onClick={dismissHintDeadEnd}
                className="w-full"
              >
                Close
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Daily Scored Result Screen */}
      {!tutorialMode &&
        isDailyScored &&
        dailyLevel &&
        (() => {
          const dailyResultOpen =
            state.status === 'won' ||
            (state.status === 'lost' && (!canRewind || dailyLossResultShown)) ||
            dailyLossResultShown;
          const scoredSnapshot: DailyDayResult = {
            dateKey: dailyLevel.dateKey,
            puzzleNumber: getPuzzleNumber(dailyLevel.dateKey),
            scoredAttempted: true,
            won: state.status === 'won',
            stars: state.status === 'won' ? stars : 0,
            movesUsed: state.movesUsed,
            par: state.par,
            bestStreak,
            cardsCleared,
            actionLog,
          };
          const dailySub = `${getDailyWeekdayLabel(dailyLevel.dateKey)} · ${getDailyDifficultyConfig(dailyLevel.dateKey).label}`;
          return (
            <DailyResultScreen
              open={dailyResultOpen}
              result={scoredSnapshot}
              subtitle={dailySub}
              coinsAwarded={coinsAwarded}
              onPractice={() => {
                setDailyLossResultShown(false);
                switchToDailyPractice();
              }}
              onClose={handleExit}
              onHome={handleGoHome}
            />
          );
        })()}

      {/* Win Screen (Quest, Free, or Daily Practice) */}
      {!tutorialMode &&
        !isDailyScored &&
        (() => {
          const canAdvanceQuest =
            !questLevel ||
            questLevel.levelNumber < LEVELS_PER_WORLD ||
            (questLevel.worldIndex < QUEST_WORLDS.length &&
              isWorldUnlocked(loadSave().quest, questLevel.worldIndex + 1));
          const subtitle = dailyLevel
            ? `Daily #${getPuzzleNumber(dailyLevel.dateKey)} · Practice`
            : questWorld
              ? `${questWorld.name} · Level ${state.levelNumber}`
              : undefined;
          const nextLabel = dailyLevel
            ? 'Back to Daily'
            : canAdvanceQuest
              ? 'Next Level'
              : 'Back to Quest';
          return (
            <WinScreen
              open={state.status === 'won'}
              levelNumber={state.levelNumber}
              subtitle={subtitle}
              stars={stars}
              movesUsed={state.movesUsed}
              par={state.par}
              bestStreak={bestStreak}
              cardsCleared={cardsCleared}
              coinsAwarded={coinsAwarded}
              isNewBest={isNewBest}
              nextLabel={nextLabel}
              onNextLevel={dailyLevel ? onBack : canAdvanceQuest ? nextLevel : onBack}
              onReplay={resetLevel}
              onHome={handleGoHome}
            />
          );
        })()}

      {/* Lose Screen (SPEC rules 9, 11 & 18) */}
      <LoseScreen
        open={
          !tutorialMode &&
          state.status === 'lost' &&
          (!isDailyScored || (canRewind && !dailyLossResultShown))
        }
        cardsRemaining={cardsRemaining}
        canRewind={canRewind}
        onRetry={() => {
          if (isDailyScored) {
            setDailyLossResultShown(false);
            switchToDailyPractice();
          } else {
            resetLevel();
          }
        }}
        onRewind={rewind}
        onHome={() => {
          if (isDailyScored) {
            finalizeDailyScoredAttempt();
            setDailyLossResultShown(true);
          } else {
            handleGoHome();
          }
        }}
      />

      {/* One-time Quest Mechanic Coach-Mark */}
      <CoachMarkModal
        mechanic={!tutorialMode && !pauseOpen ? (coachMarkQueue[0] ?? null) : null}
        onDismiss={() => {
          const currentMechanic = coachMarkQueue[0];
          if (!currentMechanic) return;
          markCoachMarkSeen(currentMechanic);
          setCoachMarkQueue((prev) => prev.slice(1));
        }}
      />

      {/* Flying Cleared Cards Overlay */}
      {!reduceMotion && flyingCards.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40"
        >
          {flyingCards.map((item) => (
            <div
              key={item.key}
              className="md-fly-to-target fixed"
              style={
                {
                  left: item.left,
                  top: item.top,
                  width: item.width,
                  height: item.height,
                  '--dx': `${item.dx}px`,
                  '--dy': `${item.dy}px`,
                } as CSSProperties
              }
            >
              <Card
                value={item.card.value}
                kind={item.card.kind}
                keyId={item.card.keyId}
                exposed
                selected
              />
            </div>
          ))}
        </div>
      )}

      {/* Confetti Particle Layer (max 40 particles, RAF, pointer-events: none) */}
      <ParticleLayer ref={particleLayerRef} reducedMotion={reduceMotion} />
    </div>
  );
}

function LevelPrepErrorPanel({
  onRetry,
  onBack,
}: {
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <Panel className="flex w-full max-w-[380px] flex-col items-center gap-[var(--md-space-4)] p-[var(--md-space-6)] text-center">
        <p className="font-display text-lg font-bold text-[var(--md-text)]">
          Could not prepare this level. Try again
        </p>
        <div className="flex w-full flex-col gap-[var(--md-space-2)]">
          <Button variant="primary" size="md" onClick={onRetry} className="w-full">
            Retry
          </Button>
          <Button variant="surface" size="md" onClick={onBack} className="w-full">
            Back to Home
          </Button>
        </div>
      </Panel>
    </div>
  );
}

class LevelGenerationErrorBoundary extends Component<
  { children: ReactNode; onRetry: () => void; onBack: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <LevelPrepErrorPanel
          onRetry={() => {
            this.setState({ hasError: false });
            this.props.onRetry();
          }}
          onBack={this.props.onBack}
        />
      );
    }
    return this.props.children;
  }
}

export function GameScreen({
  onBack,
  onHome,
  onWorldChange,
  questTarget,
  dailyTarget,
}: GameScreenProps) {
  const [attemptKey, setAttemptKey] = useState(0);
  const providerKey = dailyTarget
    ? `daily-${dailyTarget.dateKey}-${dailyTarget.isPractice ? 'p' : 's'}-${attemptKey}`
    : questTarget
      ? `${questTarget.worldIndex}-${questTarget.levelNumber}-${attemptKey}`
      : `free-${attemptKey}`;

  return (
    <LevelGenerationErrorBoundary
      onRetry={() => setAttemptKey((k) => k + 1)}
      onBack={onBack}
    >
      <GameProvider
        key={providerKey}
        questTarget={questTarget}
        dailyTarget={dailyTarget}
      >
        <GameBoard
          onBack={onBack}
          onHome={onHome}
          onWorldChange={onWorldChange}
          onRetryGeneration={() => setAttemptKey((k) => k + 1)}
        />
      </GameProvider>
    </LevelGenerationErrorBoundary>
  );
}
