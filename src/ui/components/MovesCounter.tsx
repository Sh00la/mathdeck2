import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { AlertTriangle } from 'lucide-react';
import { useSettings } from '../../state/settingsStore';

export interface MovesCounterProps {
  movesLeft: number;
  dealNonce: number;
  isPlaying: boolean;
}

interface RollTransition {
  prev: number;
  next: number;
  direction: 'up' | 'down';
  nonce: number;
}

export function MovesCounter({
  movesLeft,
  dealNonce,
  isPlaying,
}: MovesCounterProps) {
  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const prevRef = useRef<{ value: number; dealNonce: number }>({
    value: movesLeft,
    dealNonce,
  });
  const [roll, setRoll] = useState<RollTransition | null>(null);
  const nonceRef = useRef(0);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev.dealNonce !== dealNonce) {
      prevRef.current = { value: movesLeft, dealNonce };
      setRoll(null);
      return;
    }

    if (prev.value !== movesLeft) {
      const direction: 'up' | 'down' = movesLeft > prev.value ? 'up' : 'down';
      const nonce = ++nonceRef.current;
      prevRef.current = { value: movesLeft, dealNonce };
      setRoll({
        prev: prev.value,
        next: movesLeft,
        direction,
        nonce,
      });

      const timer = window.setTimeout(() => {
        setRoll((current) =>
          current && current.nonce === nonce ? null : current
        );
      }, 220);

      return () => window.clearTimeout(timer);
    }
  }, [movesLeft, dealNonce]);

  const isLowMoves = isPlaying && movesLeft <= 3;
  const colorClass = isLowMoves
    ? `text-[var(--md-coral)] ${reduceMotion ? '' : 'md-moves-low-pulse'}`
    : 'text-[var(--md-text)]';

  const enterClass = reduceMotion
    ? 'md-simple-fade'
    : roll?.direction === 'up'
      ? 'md-roll-in-up'
      : 'md-roll-in-down';

  const exitClass = reduceMotion
    ? 'md-simple-fade-out'
    : roll?.direction === 'up'
      ? 'md-roll-out-up'
      : 'md-roll-out-down';

  return (
    <span
      aria-label={`${movesLeft} moves remaining${isLowMoves ? ', low moves' : ''}`}
      className={`inline-flex items-center gap-1 ${colorClass}`}
    >
      {isLowMoves && (
        <AlertTriangle
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[var(--md-coral)]"
        />
      )}
      <span className="relative inline-grid place-items-center overflow-hidden font-display text-2xl leading-none font-bold tabular-nums min-[375px]:text-3xl">
        {roll && (
          <span
            key={`out-${roll.nonce}`}
            aria-hidden="true"
            className={`col-start-1 row-start-1 ${exitClass}`}
          >
            {roll.prev}
          </span>
        )}
        <span
          key={roll ? `in-${roll.nonce}` : `static-${dealNonce}`}
          className={`col-start-1 row-start-1 ${roll ? enterClass : ''}`}
        >
          {movesLeft}
        </span>
      </span>
    </span>
  );
}
