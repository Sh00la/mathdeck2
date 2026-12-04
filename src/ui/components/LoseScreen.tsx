import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Lightbulb, Tv, Zap } from 'lucide-react';
import { playSfx } from '../../audio';
import { BOOSTER_PRICES } from '../../config/economy';
import { Button } from './Button';
import { CoinIcon } from './CoinIcon';
import { Panel } from './Panel';

export interface LoseScreenProps {
  open: boolean;
  cardsRemaining: number;
  canRewind: boolean;
  canUsePlusThreeMoves?: boolean;
  onUsePlusThreeMoves?: () => void;
  onWatchForPlusMoves?: () => Promise<void> | void;
  onWatchForFreeHint?: () => Promise<void> | void;
  onRetry: () => void;
  onRewind: () => void;
  onHome: () => void;
}

export function LoseScreen({
  open,
  cardsRemaining,
  canRewind,
  canUsePlusThreeMoves = false,
  onUsePlusThreeMoves,
  onWatchForPlusMoves,
  onWatchForFreeHint,
  onRetry,
  onRewind,
  onHome,
}: LoseScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const wasOpenRef = useRef(false);
  const [busyAd, setBusyAd] = useState<'moves' | 'hint' | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      playSfx('lose');
    }
    wasOpenRef.current = open;
  }, [open]);

  const handleWatchMoves = async () => {
    if (!onWatchForPlusMoves || busyAd) return;
    setBusyAd('moves');
    try {
      await onWatchForPlusMoves();
    } finally {
      setBusyAd(null);
    }
  };

  const handleWatchHint = async () => {
    if (!onWatchForFreeHint || busyAd) return;
    setBusyAd('hint');
    try {
      await onWatchForFreeHint();
    } finally {
      setBusyAd(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-3)] sm:items-center sm:p-[var(--md-space-4)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lose-screen-title"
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
                : { opacity: 0, y: 36, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, y: 0 }
                : { opacity: 0, y: 24, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 360, damping: 30, mass: 0.9 }
            }
            className="relative z-10 max-h-[92dvh] w-full max-w-[448px] overflow-y-auto"
          >
            <Panel className="px-[var(--md-space-4)] py-[var(--md-space-6)] min-[375px]:px-[var(--md-space-6)]">
              <div className="flex flex-col items-center gap-[var(--md-space-4)] text-center">
                <div>
                  <h2
                    id="lose-screen-title"
                    className="font-display text-3xl font-bold tracking-tight text-[var(--md-text)]"
                  >
                    So close!
                  </h2>
                  <p className="mt-[var(--md-space-1)] text-sm text-[var(--md-text-muted)]">
                    Out of moves for this attempt. Take another run whenever you are ready.
                  </p>
                </div>

                <Panel raised className="w-full px-[var(--md-space-4)] py-[var(--md-space-3)]">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[var(--md-text-muted)]">
                      Cards remaining
                    </span>
                    <span className="font-display text-lg font-bold tabular-nums text-[var(--md-text)]">
                      {cardsRemaining}
                    </span>
                  </div>
                </Panel>

                <div className="flex w-full flex-col gap-[var(--md-space-2)] pt-[var(--md-space-1)]">
                  {onWatchForPlusMoves && (
                    <Button
                      variant="secondary"
                      size="md"
                      disabled={busyAd !== null}
                      onClick={handleWatchMoves}
                      className="w-full"
                    >
                      <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Watch for +3 moves
                    </Button>
                  )}
                  {onWatchForFreeHint && (
                    <Button
                      variant="secondary"
                      size="md"
                      disabled={busyAd !== null}
                      onClick={handleWatchHint}
                      className="w-full"
                    >
                      <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Watch for a free hint
                    </Button>
                  )}
                  {canUsePlusThreeMoves && onUsePlusThreeMoves && (
                    <Button
                      variant="surface"
                      size="md"
                      disabled={busyAd !== null}
                      onClick={onUsePlusThreeMoves}
                      className="w-full tabular-nums"
                    >
                      <Zap className="h-4 w-4 shrink-0 text-[var(--md-mint)]" aria-hidden="true" />
                      <span>+3 Moves</span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--md-gold)]">
                        <CoinIcon className="h-3.5 w-3.5" />
                        {BOOSTER_PRICES.plusThreeMoves}
                      </span>
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="md"
                    disabled={busyAd !== null}
                    onClick={onRetry}
                    className="w-full"
                  >
                    Retry
                  </Button>
                  {canRewind && (
                    <Button
                      variant="secondary"
                      size="md"
                      soundOnClick={false}
                      disabled={busyAd !== null}
                      onClick={onRewind}
                      className="w-full"
                    >
                      Rewind 5
                    </Button>
                  )}
                  <Button
                    variant="surface"
                    size="md"
                    disabled={busyAd !== null}
                    onClick={onHome}
                    className="w-full"
                  >
                    Home
                  </Button>
                </div>
              </div>
            </Panel>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

