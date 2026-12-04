import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Home, Leaf } from 'lucide-react';
import { duckMusic, playSfx } from '../../audio';
import { triggerHaptic } from '../haptics';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { Panel } from './Panel';

export interface ZenWinPanelProps {
  open: boolean;
  seedUsed: number;
  presetLabel: string;
  sessionCompleted: number;
  onNext: () => void;
  onReplay: () => void;
  onHome: () => void;
}

export function ZenWinPanel({
  open,
  seedUsed,
  presetLabel,
  sessionCompleted,
  onNext,
  onReplay,
  onHome,
}: ZenWinPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      playSfx('win');
      duckMusic(1.5, 6);
      triggerHaptic('win');
    }
    wasOpenRef.current = open;
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-3)] sm:items-center sm:p-[var(--md-space-4)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zen-win-title"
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
                : { opacity: 0, y: 24, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, y: 0 }
                : { opacity: 0, y: 20, scale: 0.97 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 280, damping: 28 }
            }
            className="relative z-10 max-h-[92dvh] w-full max-w-[420px] overflow-y-auto"
          >
            <Panel className="px-[var(--md-space-5)] py-[var(--md-space-6)] text-center">
              <div className="flex flex-col items-center gap-[var(--md-space-4)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-[var(--md-radius-md)] border border-[var(--md-hairline-strong)] bg-[var(--md-surface-raised)] text-[var(--md-mint)]">
                  <Leaf className="h-6 w-6" aria-hidden="true" />
                </div>

                <div>
                  <p className="text-xs font-semibold tracking-wide text-[var(--md-text-muted)]">
                    Zen · {presetLabel} · Seed #{seedUsed}
                  </p>
                  <h2
                    id="zen-win-title"
                    className="mt-[4px] font-display text-3xl font-bold tracking-tight text-[var(--md-text)]"
                  >
                    Peaceful!
                  </h2>
                </div>

                <Panel
                  raised
                  className="flex w-full items-center justify-between px-[var(--md-space-4)] py-[var(--md-space-3)] text-sm"
                >
                  <span className="font-semibold text-[var(--md-text-muted)]">
                    Levels completed this session
                  </span>
                  <span className="font-display text-lg font-bold tabular-nums text-[var(--md-mint)]">
                    {sessionCompleted}
                  </span>
                </Panel>

                <div className="flex w-full flex-col gap-[var(--md-space-3)] pt-[var(--md-space-1)]">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={onNext}
                    className="w-full"
                  >
                    Next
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
