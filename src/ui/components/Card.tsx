export interface CardProps {
  value: number;
  exposed?: boolean;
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
          strokeWidth="1.4"
        />
      )}
      {tier === 'gold' && (
        <polygon
          points="6,1.6 10.6,10.2 1.4,10.2"
          fill={fill}
          stroke="var(--md-ink-on-accent)"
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
          stroke="var(--md-ink-on-accent)"
          strokeWidth="1.4"
        />
      )}
    </svg>
  );
}

export function Card({ value, exposed = true, className = '' }: CardProps) {
  const tier = getCardTier(value);
  const styles = TIER_STYLES[tier];
  const shadowClass = exposed
    ? 'shadow-[var(--md-shadow-card-exposed)]'
    : 'shadow-[var(--md-shadow-card)]';

  return (
    <div
      aria-label={`Card ${value}, ${tier} ${styles.shapeLabel}${exposed ? ', exposed' : ', covered'}`}
      className={`relative aspect-[3/4] w-full select-none rounded-[var(--md-radius-md)] bg-[var(--md-card-face)] p-[2px] ${shadowClass} ${className}`}
    >
      <div
        className={`relative flex h-full w-full items-center justify-center rounded-[12px] border-2 ${styles.border}`}
      >
        <span className="absolute top-[2px] left-[4px] font-display text-[11px] leading-none font-bold tabular-nums text-[var(--md-ink-on-accent)] min-[375px]:text-xs">
          {value}
        </span>

        <span
          className={`flex min-w-[60%] items-center justify-center rounded-[var(--md-radius-sm)] px-[4px] py-[2px] font-display text-lg leading-none font-bold tabular-nums text-[var(--md-ink-on-accent)] min-[375px]:text-xl sm:text-2xl ${styles.badgeBg}`}
        >
          {value}
        </span>

        <span className="absolute right-[3px] bottom-[3px]">
          <TierShapeMark tier={tier} />
        </span>
      </div>

      {!exposed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[var(--md-radius-md)] bg-[var(--md-card-dim)]"
        />
      )}
    </div>
  );
}
