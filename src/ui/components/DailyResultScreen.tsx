import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Circle, Home, Share2, Square, Star, X } from 'lucide-react';
import { duckMusic, playSfx, type SfxName } from '../../audio';
import {
  buildDailyShareText,
  type DailyActionKind,
  type DailyDayResult,
} from '../../game/daily';
import { triggerHaptic } from '../haptics';
import { Button } from './Button';
import { CoinIcon } from './CoinIcon';
import { IconButton } from './IconButton';
import { Panel } from './Panel';

export interface DailyResultScreenProps {
  open: boolean;
  result: DailyDayResult | null;
  subtitle?: string;
  coinsAwarded?: number;
  animateReveal?: boolean;
  onPractice?: () => void;
  onClose: () => void;
  onHome?: () => void;
}

const SPARKLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

function getStarSfxName(starIndex: number): SfxName {
  if (starIndex === 1) return 'star1';
  if (starIndex === 2) return 'star2';
  return 'star3';
}

function squareClassForAction(action: DailyActionKind): string {
  switch (action) {
    case 'clear':
      return 'bg-[var(--md-mint)] border-[var(--md-mint)] text-[var(--md-ink-on-mint)]';
    case 'draw':
      return 'bg-[var(--md-card-face)] border-[var(--md-card-outer-border)] text-[var(--md-card-ink)]';
    case 'park':
      return 'bg-[var(--md-violet)] border-[var(--md-violet)] text-[var(--md-ink-on-violet)]';
    case 'reject':
      return 'bg-[var(--md-danger)] border-[var(--md-danger)] text-[var(--md-ink-on-coral)]';
  }
}

function ActionSquareIcon({
  action,
  className = 'h-2.5 w-2.5',
}: {
  action: DailyActionKind;
  className?: string;
}) {
  switch (action) {
    case 'clear':
      return <Check className={className} strokeWidth={3} aria-hidden="true" />;
    case 'draw':
      return <Circle className={className} strokeWidth={2.5} aria-hidden="true" />;
    case 'park':
      return <Square className={className} strokeWidth={2.5} aria-hidden="true" />;
    case 'reject':
      return <X className={className} strokeWidth={3} aria-hidden="true" />;
  }
}

async function copyTextFallback(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function DailyResultScreen({
  open,
  result,
  subtitle,
  coinsAwarded = 0,
  animateReveal = true,
  onPractice,
  onClose,
  onHome,
}: DailyResultScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [revealedStars, setRevealedStars] = useState(0);
  const [copiedToast, setCopiedToast] = useState(false);
  const wasOpenRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && result && !wasOpenRef.current && animateReveal) {
      if (result.won) {
        playSfx('win');
        duckMusic(1.5, 6);
        triggerHaptic('win');
      } else {
        playSfx('lose');
      }
    }
    if (!open) {
      setCopiedToast(false);
    }
    wasOpenRef.current = open;
  }, [open, result, animateReveal]);

  useEffect(() => {
    if (!open || !result) {
      setRevealedStars(0);
      return;
    }

    if (!animateReveal || prefersReducedMotion || result.stars === 0) {
      setRevealedStars(result.stars);
      return;
    }

    setRevealedStars(0);
    const timers: number[] = [];
    for (let i = 1; i <= result.stars; i++) {
      const timer = window.setTimeout(() => {
        setRevealedStars(i);
        playSfx(getStarSfxName(i));
      }, 350 * i);
      timers.push(timer);
    }
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [open, result, animateReveal, prefersReducedMotion]);

  const showCopied = () => {
    setCopiedToast(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCopiedToast(false);
    }, 2200);
  };

  const handleShare = async () => {
    if (!result) return;
    const text = buildDailyShareText({
      puzzleNumber: result.puzzleNumber,
      stars: result.stars,
      movesUsed: result.movesUsed,
      par: result.par,
      actionLog: result.actionLog,
    });

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Mathdeck Daily #${result.puzzleNumber}`,
          text,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    const copied = await copyTextFallback(text);
    if (copied) {
      showCopied();
    }
  };

  const chunkedRows: DailyActionKind[][] = [];
  if (result) {
    for (let i = 0; i < result.actionLog.length; i += 8) {
      chunkedRows.push(result.actionLog.slice(i, i + 8));
    }
  }

  return (
    <AnimatePresence>
      {open && result && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-3)] sm:items-center sm:p-[var(--md-space-4)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-result-title"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            onClick={onClose}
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
            className="relative z-10 max-h-[92dvh] w-full max-w-[448px] overflow-y-auto"
          >
            <Panel className="relative px-[var(--md-space-4)] py-[var(--md-space-6)] min-[375px]:px-[var(--md-space-6)]">
              <div className="flex flex-col items-center gap-[var(--md-space-4)] text-center">
                <div>
                  {subtitle && (
                    <p className="text-xs font-semibold tracking-wide text-[var(--md-text-muted)]">
                      {subtitle}
                    </p>
                  )}
                  <h2
                    id="daily-result-title"
                    className={`mt-[2px] font-display text-2xl font-bold tracking-tight text-[var(--md-text)] sm:text-3xl ${
                      result.won ? 'md-win-title-glow' : ''
                    }`}
                  >
                    Mathdeck Daily #{result.puzzleNumber}
                  </h2>
                </div>

                {/* 3 Star Slots */}
                <div
                  aria-label={`${result.stars} out of 3 stars`}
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
                        <Star
                          aria-hidden="true"
                          className="h-10 w-10 fill-[var(--md-slot-fill)] text-[var(--md-slot-border)]"
                          strokeWidth={2}
                        />
                        {isFilled && (
                          <>
                            {animateReveal && !prefersReducedMotion && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                              >
                                {SPARKLE_ANGLES.map((deg, idx) => {
                                  const rad = (deg * Math.PI) / 180;
                                  const dist = idx % 2 === 0 ? 26 : 20;
                                  return (
                                    <motion.span
                                      key={deg}
                                      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                                      animate={{
                                        x: Math.cos(rad) * dist,
                                        y: Math.sin(rad) * dist,
                                        scale: 0,
                                        opacity: 0,
                                      }}
                                      transition={{
                                        duration: 0.45,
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
                                animateReveal && !prefersReducedMotion
                                  ? { scale: 0.4, opacity: 0 }
                                  : { scale: 1, opacity: 1 }
                              }
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                              className="absolute inset-0 flex items-center justify-center"
                            >
                              <Star
                                aria-hidden="true"
                                className="h-10 w-10 fill-[var(--md-gold)] text-[var(--md-gold)] [filter:drop-shadow(0_0_10px_var(--md-gold-glow))]"
                                strokeWidth={1.75}
                              />
                            </motion.div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Stats */}
                <Panel raised className="w-full divide-y divide-[var(--md-hairline)] overflow-hidden">
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-2)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Moves used / Par
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {result.movesUsed} / {result.par}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-2)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Best streak of clears
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {result.bestStreak}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-2)] text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Cards cleared
                    </span>
                    <span className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                      {result.cardsCleared}
                    </span>
                  </div>
                  {coinsAwarded > 0 && (
                    <div className="flex items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-2)] text-sm">
                      <span className="font-semibold text-[var(--md-text-muted)]">
                        Coins earned
                      </span>
                      <span className="flex items-center gap-[var(--md-space-1)] font-display text-base font-bold tabular-nums text-[var(--md-gold)]">
                        <CoinIcon className="h-4 w-4" />+{coinsAwarded}
                      </span>
                    </div>
                  )}
                </Panel>

                {/* Spoiler-Free Share Grid */}
                <Panel
                  raised
                  aria-label="Spoiler-free action grid"
                  className="flex w-full flex-col items-center gap-[var(--md-space-2)] px-[var(--md-space-4)] py-[var(--md-space-3)]"
                >
                  {chunkedRows.length > 0 ? (
                    <div className="flex flex-col items-center gap-[5px]">
                      {chunkedRows.map((row, rowIdx) => (
                        <div key={rowIdx} className="flex items-center gap-[5px]">
                          {row.map((act, colIdx) => (
                            <span
                              key={`${rowIdx}-${colIdx}`}
                              title={act}
                              aria-label={act}
                              className={`flex h-4 w-4 items-center justify-center rounded-[3px] border ${squareClassForAction(act)}`}
                            >
                              <ActionSquareIcon action={act} />
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[var(--md-text-muted)]">
                      No moves recorded in this attempt.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-x-[var(--md-space-3)] gap-y-1 pt-1 text-[11px] font-semibold text-[var(--md-text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border ${squareClassForAction('clear')}`}
                      >
                        <ActionSquareIcon action="clear" className="h-2 w-2" />
                      </span>
                      Clear
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border ${squareClassForAction('draw')}`}
                      >
                        <ActionSquareIcon action="draw" className="h-2 w-2" />
                      </span>
                      Draw
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border ${squareClassForAction('park')}`}
                      >
                        <ActionSquareIcon action="park" className="h-2 w-2" />
                      </span>
                      Park
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        aria-hidden="true"
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border ${squareClassForAction('reject')}`}
                      >
                        <ActionSquareIcon action="reject" className="h-2 w-2" />
                      </span>
                      Reject
                    </span>
                  </div>
                </Panel>

                {/* Copied Toast */}
                {copiedToast && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-[var(--md-space-1)] rounded-[var(--md-radius-sm)] bg-[var(--md-mint)] px-[var(--md-space-3)] py-[var(--md-space-1)] font-display text-xs font-bold text-[var(--md-ink-on-accent)]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied!
                  </div>
                )}

                {/* Actions */}
                <div className="flex w-full flex-col gap-[var(--md-space-2)]">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleShare}
                    className="w-full"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    Share Result
                  </Button>

                  <div className="flex items-center gap-[var(--md-space-2)]">
                    {onPractice ? (
                      <Button
                        variant="secondary"
                        size="md"
                        onClick={onPractice}
                        className="flex-1"
                      >
                        Practise Board
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="md"
                        onClick={onClose}
                        className="flex-1"
                      >
                        Close
                      </Button>
                    )}

                    {onHome ? (
                      <IconButton
                        variant="surface"
                        aria-label="Home"
                        onClick={onHome}
                        className="min-h-[48px] min-w-[48px]"
                      >
                        <Home className="h-5 w-5" aria-hidden="true" />
                      </IconButton>
                    ) : (
                      <Button
                        variant="surface"
                        size="md"
                        onClick={onClose}
                      >
                        Back
                      </Button>
                    )}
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
