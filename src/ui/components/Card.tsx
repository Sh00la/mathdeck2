import { KeyRound, Lock, LockOpen, Star } from 'lucide-react';
import type { CardKind } from '../../game/types';

export interface CardProps {
  value: number;
  kind?: CardKind;
  keyId?: string;
  justUnlocked?: boolean;
  exposed?: boolean;
  selected?: boolean;
  shaking?: boolean;
  hinted?: boolean;
  onClick?: () => void;
  compactNarrow?: boolean;
  className?: string;
}

type CardTier = 'mint' | 'gold' | 'coral';

function getCardTier(value: number): CardTier {
  if (value <= 4) return 'mint';
  if (value <= 8) return 'gold';
  return 'coral';
}

const TIER_STYLES: Record<
  CardTier,
  { border: string; badgeBg: string; fillVar: string; shapeLabel: string }
> = {
  mint: {
    border: 'border-[var(--md-mint)]',
    badgeBg: 'bg-[var(--md-mint)]',
    fillVar: 'var(--md-mint)',
    shapeLabel: 'circle',
  },
  gold: {
    border: 'border-[var(--md-gold)]',
    badgeBg: 'bg-[var(--md-gold)]',
    fillVar: 'var(--md-gold)',
    shapeLabel: 'triangle',
  },
  coral: {
    border: 'border-[var(--md-coral)]',
    badgeBg: 'bg-[var(--md-coral)]',
    fillVar: 'var(--md-coral)',
    shapeLabel: 'square',
  },
};

const KEY_GROUP_COLORS: Record<string, string> = {
  gold: 'var(--md-gold)',
  mint: 'var(--md-mint)',
  coral: 'var(--md-coral)',
};

function getKeyGroupColor(keyId?: string): string {
  if (keyId && KEY_GROUP_COLORS[keyId]) {
    return KEY_GROUP_COLORS[keyId];
  }
  return 'var(--md-gold)';
}

function TierShapeMark({ tier }: { tier: CardTier }) {
  const fill = TIER_STYLES[tier].fillVar;
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="h-2.5 w-2.5 min-[375px]:h-3 min-[375px]:w-3"
    >
      {tier === 'mint' && (
        <circle
          cx="6"
          cy="6"
          r="4.2"
          fill={fill}
          stroke="var(--md-ink-on-accent)"
          strokeWidth="1.5"
        />
      )}
      {tier === 'gold' && (
        <polygon
          points="6,1.6 10.6,10.2 1.4,10.2"
          fill={fill}
          stroke="var(--md-ink-on-accent)"
          strokeWidth="1.5"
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
          stroke="var(--md-ink-on-accent)"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}

export function Card({
  value,
  kind = 'normal',
  keyId,
  justUnlocked = false,
  exposed = true,
  selected = false,
  shaking = false,
  hinted = false,
  onClick,
  compactNarrow = false,
  className = '',
}: CardProps) {
  const isWild = kind === 'wild';
  const isLocked = kind === 'locked';
  const isKey = kind === 'key';

  const tier = getCardTier(value);
  const styles = TIER_STYLES[tier];
  const groupColor = getKeyGroupColor(keyId);

  const shadowClass = selected
    ? 'shadow-[var(--md-shadow-card-exposed)] ring-[3px] ring-[var(--md-gold)]'
    : exposed && !isLocked
      ? 'shadow-[var(--md-shadow-card-exposed)]'
      : 'shadow-[var(--md-shadow-card)]';

  const errorRingClass = shaking ? 'ring-[3px] ring-[var(--md-danger)]' : '';
  const hintClass = hinted && !shaking ? 'md-hint-pulse z-20' : '';

  const borderClass = isWild
    ? 'border-[var(--md-violet)]'
    : isLocked
      ? 'border-[var(--md-text-muted)]'
      : isKey
        ? 'border-[var(--md-gold)]'
        : styles.border;

  const badgeBgClass = isWild
    ? 'bg-[var(--md-violet)] text-[var(--md-ink-on-violet)]'
    : isLocked
      ? 'bg-[var(--md-text-muted)] text-[var(--md-ink-on-accent)]'
      : isKey
        ? 'bg-[var(--md-gold)] text-[var(--md-ink-on-accent)]'
        : `${styles.badgeBg} text-[var(--md-ink-on-accent)]`;

  const displayLabel = isWild ? '?' : String(value);

  const cardBody = (
    <div
      className={`relative aspect-[3/4] w-full select-none rounded-[var(--md-radius-md)] border-2 border-[var(--md-card-outer-border)] bg-[var(--md-card-face)] p-[2px] ${shadowClass} ${errorRingClass} ${hintClass} ${shaking ? 'md-shake' : ''}`}
    >
      <div
        className={`relative flex h-full w-full items-center justify-center border-2 ${borderClass} ${
          compactNarrow ? 'rounded-[10px] min-[360px]:rounded-[12px]' : 'rounded-[12px]'
        }`}
      >
        <span
          className={`absolute leading-none font-bold tabular-nums text-[var(--md-ink-on-accent)] font-display ${
            compactNarrow
              ? 'top-[2px] left-[3px] text-[9px] min-[360px]:left-[4px] min-[360px]:text-[11px] min-[375px]:text-xs'
              : 'top-[2px] left-[4px] text-[11px] min-[375px]:text-xs'
          }`}
        >
          {displayLabel}
        </span>

        {isKey && (
          <span
            aria-hidden="true"
            className="absolute top-[3px] right-[3px] h-2 w-2 rounded-full border border-[var(--md-ink-on-accent)]"
            style={{ backgroundColor: groupColor }}
          />
        )}

        <span
          className={`flex min-w-[60%] items-center justify-center rounded-[var(--md-radius-sm)] font-display leading-none font-bold tabular-nums ${
            compactNarrow
              ? 'px-[2px] py-[1px] text-sm min-[360px]:px-[4px] min-[360px]:py-[2px] min-[360px]:text-lg min-[375px]:text-xl sm:text-2xl'
              : 'px-[4px] py-[2px] text-lg min-[375px]:text-xl sm:text-2xl'
          } ${badgeBgClass}`}
        >
          {displayLabel}
        </span>

        <span className="absolute right-[3px] bottom-[3px]">
          {isWild ? (
            <Star
              aria-hidden="true"
              className="h-3 w-3 fill-[var(--md-violet)] text-[var(--md-ink-on-accent)] min-[375px]:h-3.5 min-[375px]:w-3.5"
            />
          ) : isKey ? (
            <KeyRound
              aria-hidden="true"
              className="h-3 w-3 text-[var(--md-ink-on-accent)] min-[375px]:h-3.5 min-[375px]:w-3.5"
            />
          ) : (
            <TierShapeMark tier={tier} />
          )}
        </span>
      </div>

      {(!exposed || isLocked) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[var(--md-radius-md)] bg-[var(--md-card-dim)]"
        />
      )}

      {isLocked && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-end justify-center pb-[6px]"
        >
          <span
            className="flex items-center justify-center rounded-full border border-[var(--md-ink-on-accent)] bg-[var(--md-lock-badge-bg)] p-[3px] shadow-[var(--md-shadow-card)]"
            style={{ borderColor: groupColor }}
          >
            <Lock className="h-3 w-3 text-[var(--md-text)] min-[375px]:h-3.5 min-[375px]:w-3.5" />
          </span>
        </div>
      )}

      {justUnlocked && !isLocked && (
        <div
          aria-hidden="true"
          className="md-lock-unlock pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <span
            className="flex items-center justify-center rounded-full border-2 bg-[var(--md-lock-badge-bg)] p-[4px] shadow-[var(--md-shadow-card)]"
            style={{ borderColor: groupColor }}
          >
            <LockOpen className="h-4 w-4 text-[var(--md-gold)]" />
          </span>
        </div>
      )}
    </div>
  );

  if (exposed && !isLocked && onClick) {
    const selectedTransform = selected
      ? '-translate-y-2 scale-105 motion-reduce:translate-y-0 motion-reduce:scale-100'
      : 'translate-y-0 scale-100 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0';

    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={
          isWild
            ? `Wild card, star, exposed${selected ? ', selected' : ''}`
            : isKey
              ? `Key card ${value}, ${keyId ?? 'gold'} group, exposed${selected ? ', selected' : ''}`
              : `Card ${value}, ${tier} ${styles.shapeLabel}, exposed${selected ? ', selected' : ''}`
        }
        className={`md-card-selectable block w-full cursor-pointer rounded-[var(--md-radius-md)] transition-transform duration-[220ms] [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] motion-reduce:transition-none ${selectedTransform} ${className}`}
      >
        {cardBody}
      </button>
    );
  }

  return (
    <div
      aria-disabled={isLocked || undefined}
      aria-label={
        isLocked
          ? `Locked card ${value}, ${keyId ?? 'gold'} lock`
          : isWild
            ? `Wild card, star${exposed ? ', exposed' : ', covered'}`
            : isKey
              ? `Key card ${value}, ${keyId ?? 'gold'} group${exposed ? ', exposed' : ', covered'}`
              : `Card ${value}, ${tier} ${styles.shapeLabel}${exposed ? ', exposed' : ', covered'}`
      }
      className={`w-full ${isLocked && exposed ? 'cursor-not-allowed' : ''} ${className}`}
    >
      {cardBody}
    </div>
  );
}
