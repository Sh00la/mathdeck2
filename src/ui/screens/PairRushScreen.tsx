import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Check, Home, RotateCcw, Trophy, X, Zap } from 'lucide-react';
import { duckMusic, playSfx } from '../../audio';
import {
  PAIR_RUSH_DURATION_MS,
  PAIR_RUSH_TARGET_CHANGE_EVERY,
  createPairRushState,
  selectPairRushTile,
  type PairRushState,
} from '../../game/pairrush';
import { loadSave, recordPairRushScore } from '../../state/save';
import { useSettings } from '../../state/settingsStore';
import { triggerHaptic } from '../haptics';
import {
  Button,
  IconButton,
  Panel,
  ParticleLayer,
  type ParticleLayerHandle,
} from '../components';

export interface PairRushScreenProps {
  onBackHome: () => void;
  initialSeed?: number;
}

type TileTier = 'mint' | 'gold' | 'coral';

function getTileTier(value: number): TileTier {
  if (value <= 4) return 'mint';
  if (value <= 8) return 'gold';
  return 'coral';
}

const TIER_STYLES: Record<
  TileTier,
  { border: string; badgeBg: string; inkVar: string; fillVar: string }
> = {
  mint: {
    border: 'border-[var(--md-mint)]',
    badgeBg: 'bg-[var(--md-mint)]',
    inkVar: 'text-[var(--md-ink-on-mint)]',
    fillVar: 'var(--md-mint)',
  },
  gold: {
    border: 'border-[var(--md-gold)]',
    badgeBg: 'bg-[var(--md-gold)]',
    inkVar: 'text-[var(--md-ink-on-gold)]',
    fillVar: 'var(--md-gold)',
  },
  coral: {
    border: 'border-[var(--md-coral)]',
    badgeBg: 'bg-[var(--md-coral)]',
    inkVar: 'text-[var(--md-ink-on-coral)]',
    fillVar: 'var(--md-coral)',
  },
};

function TierDot({ tier, isHighContrast }: { tier: TileTier; isHighContrast: boolean }) {
  const fill = isHighContrast ? 'var(--md-card-ink)' : TIER_STYLES[tier].fillVar;
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3 w-3">
      {tier === 'mint' && (
        <circle
          cx="6"
          cy="6"
          r="4.2"
          fill={fill}
          stroke="var(--md-card-ink)"
          strokeWidth="1.4"
        />
      )}
      {tier === 'gold' && (
        <polygon
          points="6,1.6 10.6,10.2 1.4,10.2"
          fill={fill}
          stroke="var(--md-card-ink)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {tier === 'coral' && (
        <rect
          x="2"
          y="2"
          width="8"
          height="8"
          rx="1.5"
          fill={fill}
          stroke="var(--md-card-ink)"
          strokeWidth="1.4"
        />
      )}
    </svg>
  );
}

const RING_RADIUS = 23;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function PairRushScreen({
  onBackHome,
  initialSeed,
}: PairRushScreenProps) {
  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const [runKey, setRunKey] = useState(0);
  const [gameState, setGameState] = useState<PairRushState>(() =>
    createPairRushState(initialSeed ?? Date.now())
  );
  const [timeLeftMs, setTimeLeftMs] = useState(PAIR_RUSH_DURATION_MS);
  const [isOver, setIsOver] = useState(false);
  const [personalBest, setPersonalBest] = useState(
    () => loadSave().pairRush.bestScore
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [shakingIndices, setShakingIndices] = useState<number[]>([]);
  const [newTileIds, setNewTileIds] = useState<Set<string>>(
    () => new Set(gameState.tiles.map((t) => t.id))
  );
  const [targetPulseKey, setTargetPulseKey] = useState(0);
  const [floatingNotice, setFloatingNotice] = useState<{
    key: number;
    text: string;
    isTimeBonus: boolean;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<{
    text: string;
    seq: number;
  }>({ text: '', seq: 0 });
  const isHighContrast = settings.colorBlindMode === 'high_contrast';

  const announce = useCallback((text: string) => {
    setLiveAnnouncement((prev) => ({ text, seq: prev.seq + 1 }));
  }, []);

  const particleLayerRef = useRef<ParticleLayerHandle | null>(null);
  const tileElsRef = useRef<Record<number, HTMLElement | null>>({});
  const lastFrameTsRef = useRef<number | null>(null);
  const lastSecondTickedRef = useRef<number>(61);
  const recordedRunRef = useRef<boolean>(false);
  const scoreRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  scoreRef.current = gameState.score;

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  // Countdown RAF loop
  useEffect(() => {
    if (isOver) return;
    lastFrameTsRef.current = null;
    let rafId = 0;

    const step = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const delta = Math.max(0, ts - lastFrameTsRef.current);
      lastFrameTsRef.current = ts;

      setTimeLeftMs((prev) => {
        const next = Math.max(0, prev - delta);
        const wholeSeconds = Math.ceil(next / 1000);
        if (
          wholeSeconds >= 1 &&
          wholeSeconds <= 5 &&
          wholeSeconds < lastSecondTickedRef.current
        ) {
          lastSecondTickedRef.current = wholeSeconds;
          playSfx('tick');
        }
        if (next <= 0) {
          setIsOver(true);
        }
        return next;
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isOver, runKey]);

  // Finalize personal best on game over
  useEffect(() => {
    if (!isOver || recordedRunRef.current) return;
    recordedRunRef.current = true;

    const result = recordPairRushScore(scoreRef.current);
    setPersonalBest(result.save.pairRush.bestScore);
    setIsNewBest(result.isNewBest);
    announce(`Time is up. Score ${scoreRef.current}`);

    if (result.isNewBest) {
      playSfx('win');
      duckMusic(1.5, 6);
      triggerHaptic('win');
    }
  }, [isOver, announce]);

  const handleRetry = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];

    const nextSeed = initialSeed ?? Date.now();
    const fresh = createPairRushState(nextSeed);
    recordedRunRef.current = false;
    lastSecondTickedRef.current = 61;
    setGameState(fresh);
    setTimeLeftMs(PAIR_RUSH_DURATION_MS);
    setIsOver(false);
    setIsNewBest(false);
    setShakingIndices([]);
    setNewTileIds(new Set(fresh.tiles.map((t) => t.id)));
    setFloatingNotice(null);
    setTargetPulseKey((k) => k + 1);
    setRunKey((k) => k + 1);
  }, [initialSeed]);

  const handleTileClick = useCallback(
    (index: number) => {
      if (isOver) return;
      const result = selectPairRushTile(gameState, index);
      if (result.outcome === 'ignored') return;

      setGameState(result.state);

      if (result.outcome === 'selected') {
        playSfx('select1');
        triggerHaptic('select');
        return;
      }

      if (result.outcome === 'deselected') {
        playSfx('deselect');
        return;
      }

      if (result.outcome === 'mismatch') {
        playSfx('reject');
        triggerHaptic('reject');
        announce('Mismatch');
        const rejected = result.rejectedIndices ?? [];
        setShakingIndices(rejected);
        const timer = window.setTimeout(() => {
          setShakingIndices([]);
        }, 300);
        timersRef.current.push(timer);
        return;
      }

      if (result.outcome === 'matched') {
        playSfx('clear');
        triggerHaptic('clear');
        announce(
          result.timeBonusMs > 0
            ? `Matched, plus ${result.pointsAwarded} points, plus 2 seconds`
            : `Matched, plus ${result.pointsAwarded} points`
        );
        const streakNum = Math.min(8, result.newChain);
        const streakTimer = window.setTimeout(() => {
          playSfx('streak', { n: streakNum });
        }, 120);
        timersRef.current.push(streakTimer);

        if (result.newTileIds.length > 0) {
          setNewTileIds(new Set(result.newTileIds));
        }

        if (result.targetChanged) {
          setTargetPulseKey((k) => k + 1);
        }

        if (result.timeBonusMs > 0) {
          setTimeLeftMs((prev) => {
            const boosted = Math.min(
              PAIR_RUSH_DURATION_MS,
              prev + result.timeBonusMs
            );
            lastSecondTickedRef.current = Math.max(
              lastSecondTickedRef.current,
              Math.ceil(boosted / 1000) + 1
            );
            return boosted;
          });
        }

        setFloatingNotice({
          key: Date.now() + result.state.clears,
          text:
            result.timeBonusMs > 0
              ? `+${result.pointsAwarded} · +2s`
              : `+${result.pointsAwarded}`,
          isTimeBonus: result.timeBonusMs > 0,
        });
        const noticeTimer = window.setTimeout(() => {
          setFloatingNotice((curr) =>
            curr && curr.text.includes(`+${result.pointsAwarded}`) ? null : curr
          );
        }, 900);
        timersRef.current.push(noticeTimer);

        if (!reduceMotion && result.matchedIndices) {
          for (const idx of result.matchedIndices) {
            const el = tileElsRef.current[idx];
            if (el) {
              const rect = el.getBoundingClientRect();
              particleLayerRef.current?.burst(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2,
                8
              );
            }
          }
        }
      }
    },
    [gameState, isOver, reduceMotion]
  );

  const secondsLeft = Math.max(0, Math.ceil(timeLeftMs / 1000));
  const progress = Math.max(0, Math.min(1, timeLeftMs / PAIR_RUSH_DURATION_MS));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  const isFinalSeconds = secondsLeft <= 5 && secondsLeft > 0;
  const clearsInCycle = gameState.clears % PAIR_RUSH_TARGET_CHANGE_EVERY;
  const remainingForTargetChange =
    PAIR_RUSH_TARGET_CHANGE_EVERY - clearsInCycle;

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between gap-[var(--md-space-3)] px-[var(--md-space-3)] py-[var(--md-space-4)] min-[375px]:gap-[var(--md-space-4)] min-[375px]:px-[var(--md-space-4)] min-[375px]:py-[var(--md-space-6)]">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement.text
          ? `${liveAnnouncement.text}${liveAnnouncement.seq % 2 === 1 ? '\u00A0' : ''}`
          : ''}
      </div>

      {/* Top Bar: Back | Shrinking Timer Ring | Score */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[var(--md-space-2)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton aria-label="Back to Home" onClick={onBackHome}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <div className="min-w-0">
            <h1 className="font-display text-base leading-tight font-bold break-words text-[var(--md-text)] min-[375px]:text-lg">
              Pair Rush
            </h1>
            <p className="text-[11px] font-semibold tabular-nums text-[var(--md-text-muted)]">
              Best {Math.max(personalBest, gameState.score)}
            </p>
          </div>
        </div>

        {/* 60s Shrinking Timer Ring */}
        <div
          aria-label={`${secondsLeft} seconds remaining`}
          className={`relative flex h-14 w-14 items-center justify-center ${
            isFinalSeconds && !reduceMotion ? 'md-moves-low-pulse' : ''
          }`}
        >
          <svg
            viewBox="0 0 56 56"
            className="h-14 w-14 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--md-hairline-strong)"
              strokeWidth="4.5"
            />
            <circle
              cx="28"
              cy="28"
              r={RING_RADIUS}
              fill="none"
              stroke={isFinalSeconds ? 'var(--md-coral)' : 'var(--md-mint)'}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <span
            className={`absolute font-display text-lg leading-none font-bold tabular-nums ${
              isFinalSeconds ? 'text-[var(--md-coral)]' : 'text-[var(--md-text)]'
            }`}
          >
            {secondsLeft}
          </span>
        </div>

        {/* Score + Multiplier */}
        <div className="flex flex-col items-end text-right">
          <span
            aria-label={`Score ${gameState.score}`}
            className="font-display text-xl leading-none font-bold tabular-nums text-[var(--md-gold)] min-[375px]:text-2xl"
          >
            {gameState.score}
          </span>
          <span className="mt-[2px] font-display text-xs font-bold tabular-nums text-[var(--md-mint)]">
            ×{gameState.multiplier} chain
          </span>
        </div>
      </header>

      {/* Main Play Area: Big Target + 4x3 Grid */}
      <main className="flex flex-1 flex-col justify-center gap-[var(--md-space-4)]">
        <Panel
          key={targetPulseKey}
          raised
          className={`relative flex items-center justify-between gap-[var(--md-space-3)] px-[var(--md-space-4)] py-[var(--md-space-3)] ${
            targetPulseKey > 0 && !reduceMotion ? 'md-target-pulse' : ''
          }`}
        >
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-text-muted)]">
              Pair Target
            </span>
            <p className="mt-[2px] text-xs font-semibold tabular-nums text-[var(--md-text-muted)]">
              Tap 2 tiles · shifts in {remainingForTargetChange}
            </p>
          </div>

          <div className="flex items-center gap-[var(--md-space-3)]">
            {floatingNotice && (
              <span
                key={floatingNotice.key}
                role="status"
                aria-live="polite"
                className={`font-display text-sm font-bold tabular-nums ${
                  floatingNotice.isTimeBonus
                    ? 'text-[var(--md-mint)]'
                    : 'text-[var(--md-gold)]'
                }`}
              >
                {floatingNotice.text}
              </span>
            )}
            <div
              aria-label={`Target sum ${gameState.target}`}
              className="flex min-w-[68px] items-center justify-center rounded-[var(--md-radius-md)] border-2 border-[var(--md-gold)] bg-[var(--md-surface)] px-[var(--md-space-3)] py-[var(--md-space-2)] font-display text-3xl leading-none font-bold tabular-nums text-[var(--md-gold)] shadow-[var(--md-shadow-card)] sm:text-4xl"
            >
              {gameState.target}
            </div>
          </div>
        </Panel>

        {/* 4 x 3 Number Grid */}
        <section
          aria-label="Pair Rush number grid"
          className="grid grid-cols-4 gap-[var(--md-space-2)] sm:gap-[var(--md-space-3)]"
        >
          {gameState.tiles.map((tile, index) => {
            const isSelected = gameState.selectedIndex === index;
            const isShaking = shakingIndices.includes(index);
            const isNew = newTileIds.has(tile.id);
            const tier = getTileTier(tile.value);
            const styles = TIER_STYLES[tier];

            return (
              <button
                key={tile.id}
                ref={(el) => {
                  tileElsRef.current[index] = el;
                }}
                type="button"
                disabled={isOver}
                onClick={() => handleTileClick(index)}
                aria-pressed={isSelected}
                aria-label={`Tile ${tile.value}${isSelected ? ', selected' : ''}`}
                className={`group relative flex aspect-[3/4] min-h-[68px] w-full cursor-pointer select-none items-center justify-center rounded-[var(--md-radius-md)] ${
                  isHighContrast ? 'md-hc-card border-[3px] border-[#000000]' : 'border-2 border-[var(--md-card-outer-border)]'
                } bg-[var(--md-card-face)] p-[3px] transition-transform duration-[180ms] [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] motion-reduce:transition-none ${
                  isNew && !reduceMotion ? 'md-card-deal' : ''
                } ${isShaking ? 'md-shake ring-[3px] ring-[var(--md-danger)]' : ''} ${
                  isSelected
                    ? 'z-10 -translate-y-1.5 scale-[1.04] shadow-[var(--md-shadow-card-exposed)] ring-[3px] ring-[var(--md-gold)] motion-reduce:translate-y-0 motion-reduce:scale-100'
                    : 'shadow-[var(--md-shadow-card)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -left-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--md-ink-on-gold)] bg-[var(--md-gold)] text-[var(--md-ink-on-gold)] shadow-xs"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
                {isShaking && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--md-ink-on-coral)] bg-[var(--md-danger)] text-[var(--md-ink-on-coral)] shadow-xs"
                  >
                    <X className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
                <div
                  className={`relative flex h-full w-full items-center justify-center rounded-[11px] ${
                    isHighContrast
                      ? 'md-hc-card-inner border-[3px] border-[#000000]'
                      : `border-2 ${styles.border}`
                  }`}
                >
                  <span
                    className={`flex min-w-[60%] items-center justify-center rounded-[var(--md-radius-sm)] px-[6px] py-[4px] font-display leading-none font-bold tabular-nums ${
                      settings.largeNumerals
                        ? 'text-[1.95rem] sm:text-[2.45rem]'
                        : 'text-2xl sm:text-3xl'
                    } ${
                      isHighContrast
                        ? 'md-hc-badge bg-[#000000] text-[#FFFFFF]'
                        : `${styles.badgeBg} ${styles.inkVar}`
                    }`}
                  >
                    {tile.value}
                  </span>
                  <span className="absolute right-[4px] bottom-[4px]">
                    <TierDot tier={tier} isHighContrast={isHighContrast} />
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      {/* Bottom Rule Hint */}
      <footer className="pb-[var(--md-space-2)] text-center">
        <p className="text-xs font-semibold text-[var(--md-text-muted)]">
          Every 5th chain adds +2s · Wrong pair resets multiplier
        </p>
      </footer>

      {/* Game Over Modal */}
      <AnimatePresence>
        {isOver && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-3)] sm:items-center sm:p-[var(--md-space-4)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pair-rush-over-title"
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              className="fixed inset-0 bg-[var(--md-backdrop)] backdrop-blur-xs"
            />
            <motion.div
              initial={
                reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 320, damping: 28 }
              }
              className="relative z-10 max-h-[92dvh] w-full max-w-[420px] overflow-y-auto pt-4"
            >
              <Panel className="relative overflow-visible px-[var(--md-space-5)] py-[var(--md-space-6)] text-center">
                {isNewBest && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[var(--md-radius-sm)] border border-[var(--md-ink-on-accent)] bg-[var(--md-gold)] px-[var(--md-space-3)] py-[3px] font-display text-xs font-bold tracking-wide text-[var(--md-ink-on-accent)] shadow-[var(--md-shadow-card)]">
                    New Personal Best!
                  </div>
                )}

                <div className="flex flex-col items-center gap-[var(--md-space-4)]">
                  <div className="flex h-12 w-12 items-center justify-center rounded-[var(--md-radius-md)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] text-[var(--md-gold)]">
                    {isNewBest ? (
                      <Trophy className="h-6 w-6" aria-hidden="true" />
                    ) : (
                      <Zap className="h-6 w-6" aria-hidden="true" />
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[var(--md-text-muted)]">
                      Pair Rush · 60s
                    </p>
                    <h2
                      id="pair-rush-over-title"
                      className="mt-[2px] font-display text-3xl font-bold tracking-tight text-[var(--md-text)]"
                    >
                      Time&apos;s Up!
                    </h2>
                  </div>

                  <Panel
                    raised
                    className="w-full divide-y divide-[var(--md-hairline)] overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                      <span className="font-semibold text-[var(--md-text-muted)]">
                        Score
                      </span>
                      <span className="font-display text-2xl font-bold tabular-nums text-[var(--md-gold)]">
                        {gameState.score}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                      <span className="font-semibold text-[var(--md-text-muted)]">
                        Personal best
                      </span>
                      <span className="font-display text-lg font-bold tabular-nums text-[var(--md-text)]">
                        {personalBest}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                      <span className="font-semibold text-[var(--md-text-muted)]">
                        Pairs cleared / Best chain
                      </span>
                      <span className="font-display text-base font-bold tabular-nums text-[var(--md-mint)]">
                        {gameState.clears} / {gameState.bestChain}
                      </span>
                    </div>
                  </Panel>

                  <div className="flex w-full items-center gap-[var(--md-space-3)] pt-[var(--md-space-1)]">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={handleRetry}
                      className="flex-1"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Retry
                    </Button>
                    <IconButton
                      variant="surface"
                      aria-label="Home"
                      onClick={onBackHome}
                      className="min-h-[48px] min-w-[48px]"
                    >
                      <Home className="h-5 w-5" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              </Panel>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ParticleLayer ref={particleLayerRef} reducedMotion={reduceMotion} />
    </div>
  );
}
