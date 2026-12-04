import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Home, Star } from 'lucide-react';
import { duckMusic, playSfx, type SfxName } from '../../audio';
import { triggerHaptic } from '../haptics';
import { Button } from './Button';
import { CoinIcon } from './CoinIcon';
import { IconButton } from './IconButton';
import { Panel } from './Panel';

export interface WinScreenProps {
  open: boolean;
  levelNumber: number;
  subtitle?: string;
  stars: 1 | 2 | 3;
  movesUsed: number;
  par: number;
  bestStreak: number;
  cardsCleared: number;
  coinsAwarded: number;
  isNewBest: boolean;
  nextLabel?: string;
  onNextLevel: () => void;
  onReplay: () => void;
  onHome: () => void;
}

const SPARKLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

function getStarSfxName(starIndex: number): SfxName {
  if (starIndex === 1) return 'star1';
  if (starIndex === 2) return 'star2';
  return 'star3';
}

function getPerformanceMessage(stars: 1 | 2 | 3): string {
  if (stars === 3) return 'Perfect!';
  if (stars === 2) return 'Nice!';
  return 'You got there!';
}

export function WinScreen({
  open,
  levelNumber,
  subtitle,
  stars,
  movesUsed,
  par,
  bestStreak,
  cardsCleared,
  coinsAwarded,
  isNewBest,
  nextLabel = 'Next Level',
  onNextLevel,
  onReplay,
  onHome,
}: WinScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [revealedStars, setRevealedStars] = useState(0);
  const [displayedCoins, setDisplayedCoins] = useState(0);
  const wasOpenRef = useRef(false);

  // Play win fanfare, duck music by 6 dB for 1.5s, and trigger win haptic once on open
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      playSfx('win');
      duckMusic(1.5, 6);
      triggerHaptic('win');
    }
    wasOpenRef.current = open;
  }, [open]);

  // Staggered star reveal: 350 ms apart per earned star
  useEffect(() => {
    if (!open) {
      setRevealedStars(0);
      return;
    }

    if (prefersReducedMotion) {
      setRevealedStars(stars);
      for (let i = 1; i <= stars; i++) {
        playSfx(getStarSfxName(i));
      }
      return;
    }

    setRevealedStars(0);
    const timers: number[] = [];
    for (let i = 1; i <= stars; i++) {
      const delayMs = 350 * i;
      const timer = window.setTimeout(() => {
        setRevealedStars(i);
        playSfx(getStarSfxName(i));
      }, delayMs);
      timers.push(timer);
    }

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [open, stars, prefersReducedMotion]);

  // Rolling coin counter with coin tick SFX
  useEffect(() => {
    if (!open) {
      setDisplayedCoins(0);
      return;
    }

    if (prefersReducedMotion || coinsAwarded <= 0) {
      setDisplayedCoins(coinsAwarded);
      if (coinsAwarded > 0) {
        playSfx('coin');
      }
      return;
    }

    setDisplayedCoins(0);
    let rafId = 0;
    const durationMs = 720;
    const startDelayMs = 350 * stars + 180;
    let startTs: number | null = null;
    let lastShown = 0;
    let lastTickTs = 0;

    const startDelay = window.setTimeout(() => {
      const step = (ts: number) => {
        if (startTs === null) startTs = ts;
        const progress = Math.min(1, (ts - startTs) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = Math.round(eased * coinsAwarded);

        if (nextVal > lastShown) {
          if (lastTickTs === 0 || ts - lastTickTs >= 120 || progress >= 1) {
            playSfx('coin');
            lastTickTs = ts;
          }
          lastShown = nextVal;
        }

        setDisplayedCoins(nextVal);
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };
      rafId = window.requestAnimationFrame(step);
    }, startDelayMs);

    return () => {
      window.clearTimeout(startDelay);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [open, coinsAwarded, stars, prefersReducedMotion]);

  const parBeaten = movesUsed < par;
  const performanceMessage = getPerformanceMessage(stars);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-3)] sm:items-center sm:p-[var(--md-space-4)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="win-screen-title"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            className="fixed inset-0 bg-[var(--md-backdrop)] backdrop-blur-xs"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: '100%' }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, y: 0 }
                : { opacity: 0, y: '100%' }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 320, damping: 28, mass: 0.9 }
            }
            className="relative z-10 max-h-[92dvh] w-full max-w-[448px] overflow-y-auto pt-4"
          >
            <Panel className="relative overflow-visible px-[var(--md-space-4)] pt-[var(--md-space-6)] pb-[var(--md-space-6)] min-[375px]:px-[var(--md-space-6)]">
              {isNewBest && (
                <div
                  aria-label="New best moves record"
                  className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[var(--md-radius-sm)] border border-[var(--md-ink-on-accent)] bg-[var(--md-mint)] px-[var(--md-space-3)] py-[3px] font-display text-xs font-bold tracking-wide text-[var(--md-ink-on-accent)] shadow-[var(--md-shadow-card)]"
                >
                  New best!
                </div>
              )}

              <div className="flex flex-col items-center gap-[var(--md-space-4)] text-center">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[var(--md-text-muted)]">
                    {subtitle ?? `Level ${levelNumber}`}
                  </p>
                  <h2
                    id="win-screen-title"
                    className="md-win-title-glow mt-[2px] font-display text-3xl font-bold tracking-tight text-[var(--md-text)]"
                  >
                    Level Complete!
                  </h2>
                </div>

                {/* 3 Star Slots */}
                <div
                  aria-label={`${stars} out of 3 stars`}
                  className="flex items-center justify-center gap-[var(--md-space-4)] py-[var(--md-space-1)]"
                >
                  {[1, 2, 3].map((slot) => {
                    const isFilled = slot <= revealedStars;
                    const isCenter = slot === 2;
                    return (
                      <div
                        key={slot}
                        className={`relative flex items-center justify-center ${
                          isCenter ? '-translate-y-1.5 scale-110' : ''
                        }`}
                      >
                        {/* Empty star slot base */}
                        <Star
                          aria-hidden="true"
                          className="h-11 w-11 fill-[var(--md-slot-fill)] text-[var(--md-slot-border)]"
                          strokeWidth={2}
                        />

                        {/* Sparkle burst + gold star scale-pop */}
                        {isFilled && (
                          <>
                            {!prefersReducedMotion && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                              >
                                {SPARKLE_ANGLES.map((deg, idx) => {
                                  const rad = (deg * Math.PI) / 180;
                                  const dist = idx % 2 === 0 ? 28 : 22;
                                  const tx = Math.cos(rad) * dist;
                                  const ty = Math.sin(rad) * dist;
                                  return (
                                    <motion.span
                                      key={deg}
                                      initial={{
                                        x: 0,
                                        y: 0,
                                        scale: 1,
                                        opacity: 1,
                                      }}
                                      animate={{
                                        x: tx,
                                        y: ty,
                                        scale: 0,
                                        opacity: 0,
                                      }}
                                      transition={{
                                        duration: 0.48,
                                        ease: [0.16, 1, 0.3, 1],
                                      }}
                                      className={`absolute h-1.5 w-1.5 rounded-full ${
                                        idx % 2 === 0
                                          ? 'bg-[var(--md-gold)]'
                                          : 'bg-[var(--md-mint)]'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            )}

                            <motion.div
                              initial={
                                prefersReducedMotion
                                  ? { scale: 1, opacity: 1 }
                                  : { scale: 0.35, opacity: 0, rotate: -18 }
                              }
                              animate={
                                prefersReducedMotion
                                  ? { scale: 1, opacity: 1 }
                                  : {
                                      scale: [0.35, 1.32, 1],
                                      opacity: 1,
                                      rotate: 0,
                                    }
                              }
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      duration: 0.42,
                                      times: [0, 0.55, 1],
                                      ease: [0.16, 1, 0.3, 1],
                                    }
                              }
                              className="absolute inset-0 flex items-center justify-center"
                            >
                              <Star
                                aria-hidden="true"
                                className="h-11 w-11 fill-[var(--md-gold)] text-[var(--md-gold)] [filter:drop-shadow(0_0_12px_var(--md-gold-glow))]"
                                strokeWidth={1.75}
                              />
                            </motion.div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <p className="font-display text-lg font-bold text-[var(--md-gold)]">
                  {performanceMessage}
                </p>

                {/* Stats & Coin Reward */}
                <Panel raised className="w-full divide-y divide-[var(--md-hairline)] overflow-hidden">
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Moves used / Par
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {movesUsed} / {par}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Best streak
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {bestStreak}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Cards cleared
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {cardsCleared}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm">
                    <div className="text-left">
                      <span className="font-semibold text-[var(--md-text-muted)]">
                        Coins earned
                      </span>
                      {parBeaten && (
                        <p className="text-xs font-semibold text-[var(--md-mint)]">
                          Includes +5 beat-par bonus
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-[var(--md-space-2)]">
                      <CoinIcon className="h-5 w-5 shrink-0" />
                      <span
                        aria-label={`Coins earned: ${coinsAwarded}`}
                        className="font-display text-xl font-bold tabular-nums text-[var(--md-gold)]"
                      >
                        +{displayedCoins}
                      </span>
                    </div>
                  </div>
                </Panel>

                {/* Actions */}
                <div className="flex w-full flex-col gap-[var(--md-space-3)] pt-[var(--md-space-1)]">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={onNextLevel}
                    className="w-full"
                  >
                    {nextLabel}
                  </Button>
                  <div className="flex items-center gap-[var(--md-space-3)]">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={onReplay}
                      className="flex-1"
                    >
                      Replay
                    </Button>
                    <IconButton
                      variant="surface"
                      aria-label="Home"
                      onClick={onHome}
                      className="min-h-[48px] min-w-[48px]"
                    >
                      <Home className="h-5 w-5" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              </div>
            </Panel>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
