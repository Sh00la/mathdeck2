import {
  Check,
  KeyRound,
  Lightbulb,
  Lock,
  LockOpen,
  Star,
  X,
} from 'lucide-react';
import type { CardKind } from '../../game/types';
import { useSettings } from '../../state/settingsStore';

export interface CardProps {
  value: number;
  kind?: CardKind;
  keyId?: string;
  justUnlocked?: boolean;
  exposed?: boolean;
  selected?: boolean;
  shaking?: boolean;
  hinted?: boolean;
  locationLabel?: string;
  largeNumerals?: boolean;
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
  {
    border: string;
    badgeBg: string;
    badgeInk: string;
    fillVar: string;
    shapeLabel: string;
  }
> = {
  mint: {
    border: 'border-[var(--md-mint)]',
    badgeBg: 'bg-[var(--md-mint)]',
    badgeInk: 'text-[var(--md-ink-on-mint)]',
    fillVar: 'var(--md-mint)',
    shapeLabel: 'circle',
  },
  gold: {
    border: 'border-[var(--md-gold)]',
    badgeBg: 'bg-[var(--md-gold)]',
    badgeInk: 'text-[var(--md-ink-on-gold)]',
    fillVar: 'var(--md-gold)',
    shapeLabel: 'triangle',
  },
  coral: {
    border: 'border-[var(--md-coral)]',
    badgeBg: 'bg-[var(--md-coral)]',
    badgeInk: 'text-[var(--md-ink-on-coral)]',
    fillVar: 'var(--md-coral)',
    shapeLabel: 'square',
  },
};

const KEY_GROUP_COLORS: Record<string, string> = {
  gold: 'var(--md-gold)',
  mint: 'var(--md-mint)',
  coral: 'var(--md-coral)',
};

const KEY_GROUP_LETTERS: Record<string, string> = {
  gold: 'A',
  mint: 'B',
  coral: 'C',
};

function getKeyGroupColor(keyId?: string): string {
  if (keyId && KEY_GROUP_COLORS[keyId]) {
    return KEY_GROUP_COLORS[keyId];
  }
  return 'var(--md-gold)';
}

function getKeyGroupLetter(keyId?: string): string {
  if (keyId && KEY_GROUP_LETTERS[keyId]) {
    return KEY_GROUP_LETTERS[keyId];
  }
  return 'A';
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
          stroke="var(--md-card-ink)"
          strokeWidth="1.5"
        />
      )}
      {tier === 'gold' && (
        <polygon
          points="6,1.6 10.6,10.2 1.4,10.2"
          fill={fill}
          stroke="var(--md-card-ink)"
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
          stroke="var(--md-card-ink)"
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
  locationLabel,
  largeNumerals: largeNumeralsProp,
  onClick,
  compactNarrow = false,
  className = '',
}: CardProps) {
  const { settings } = useSettings();
  const large = largeNumeralsProp ?? settings.largeNumerals;
  const isHighContrast = settings.colorBlindMode === 'high_contrast';

  const isWild = kind === 'wild';
  const isLocked = kind === 'locked';
  const isKey = kind === 'key';

  const tier = getCardTier(value);
  const styles = TIER_STYLES[tier];
  const groupColor = getKeyGroupColor(keyId);
  const groupLetter = getKeyGroupLetter(keyId);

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
        ? 'bg-[var(--md-gold)] text-[var(--md-ink-on-gold)]'
        : `${styles.badgeBg} ${styles.badgeInk}`;

  const displayLabel = isWild ? '?' : String(value);

  const cornerSizeClass = large
    ? compactNarrow
      ? 'top-[2px] left-[2px] font-black text-[12px] min-[360px]:left-[3px] min-[360px]:text-[14px] min-[375px]:text-[15px]'
      : 'top-[2px] left-[3px] font-black text-[14px] min-[375px]:text-[15px]'
    : compactNarrow
      ? 'top-[2px] left-[3px] font-bold text-[9px] min-[360px]:left-[4px] min-[360px]:text-[11px] min-[375px]:text-xs'
      : 'top-[2px] left-[4px] font-bold text-[11px] min-[375px]:text-xs';

  const mainSizeClass = large
    ? compactNarrow
      ? 'px-[1px] py-[1px] text-[18px] min-[360px]:px-[2px] min-[360px]:text-[23px] min-[375px]:text-[26px] sm:text-[31px]'
      : 'px-[2px] py-[2px] text-[23px] min-[375px]:text-[26px] sm:text-[31px]'
    : compactNarrow
      ? 'px-[2px] py-[1px] text-sm min-[360px]:px-[4px] min-[360px]:py-[2px] min-[360px]:text-lg min-[375px]:text-xl sm:text-2xl'
      : 'px-[4px] py-[2px] text-lg min-[375px]:text-xl sm:text-2xl';

  const cardBody = (
    <div
      className={`md-hc-card relative aspect-[3/4] w-full select-none rounded-[var(--md-radius-md)] bg-[var(--md-card-face)] p-[2px] ${
        isHighContrast
          ? 'border-[3px] border-[#000000]'
          : 'border-2 border-[var(--md-card-outer-border)]'
      } ${shadowClass} ${errorRingClass} ${hintClass} ${shaking ? 'md-shake' : ''}`}
    >
      <div
        className={`md-hc-card-inner relative flex h-full w-full items-center justify-center ${
          isHighContrast ? 'border-[3px] border-[#000000]' : 'border-2'
        } ${borderClass} ${
          compactNarrow ? 'rounded-[10px] min-[360px]:rounded-[12px]' : 'rounded-[12px]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute leading-none tabular-nums text-[var(--md-card-ink)] font-display ${cornerSizeClass}`}
        >
          {displayLabel}
        </span>

        {isKey && (
          <span
            aria-hidden="true"
            className="absolute top-[2px] right-[2px] flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-[var(--md-card-ink)] px-0.5 font-display text-[9px] leading-none font-black text-[var(--md-ink-on-gold)]"
            style={{ backgroundColor: groupColor }}
          >
            {groupLetter}
          </span>
        )}

        <span
          className={`md-hc-badge flex min-w-[60%] items-center justify-center rounded-[var(--md-radius-sm)] font-display leading-none font-bold tabular-nums ${mainSizeClass} ${badgeBgClass}`}
        >
          {displayLabel}
        </span>

        {/* Selected state non-colour checkmark badge */}
        {selected && !shaking && (
          <span
            aria-hidden="true"
            className="absolute bottom-[2px] left-[2px] flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--md-card-ink)] bg-[var(--md-gold)] text-[var(--md-ink-on-gold)] shadow-xs min-[375px]:h-4 min-[375px]:w-4"
          >
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          </span>
        )}

        {/* Rejected state non-colour X badge */}
        {shaking && (
          <span
            aria-hidden="true"
            className="absolute top-[2px] right-[2px] z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#FFFFFF] bg-[var(--md-danger)] text-[#FFFFFF] shadow-xs min-[375px]:h-4 min-[375px]:w-4"
          >
            <X className="h-2.5 w-2.5 stroke-[3]" />
          </span>
        )}

        {/* Hinted state non-colour lightbulb badge */}
        {hinted && !shaking && !isKey && (
          <span
            aria-hidden="true"
            className="absolute top-[2px] right-[2px] z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[var(--md-card-ink)] bg-[var(--md-mint)] text-[var(--md-ink-on-mint)] shadow-xs min-[375px]:h-4 min-[375px]:w-4"
          >
            <Lightbulb className="h-2.5 w-2.5 stroke-[2.5]" />
          </span>
        )}

        <span className="absolute right-[3px] bottom-[3px]">
          {isWild ? (
            <Star
              aria-hidden="true"
              className="h-3 w-3 fill-[var(--md-violet)] text-[var(--md-card-ink)] min-[375px]:h-3.5 min-[375px]:w-3.5"
            />
          ) : isKey ? (
            <KeyRound
              aria-hidden="true"
              className="h-3 w-3 text-[var(--md-card-ink)] min-[375px]:h-3.5 min-[375px]:w-3.5"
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
          className="pointer-events-none absolute inset-0 flex items-end justify-center pb-[5px]"
        >
          <span
            className="flex items-center gap-0.5 rounded-full border-2 bg-[var(--md-lock-badge-bg)] px-[4px] py-[2px] shadow-[var(--md-shadow-card)]"
            style={{ borderColor: groupColor }}
          >
            <Lock className="h-3 w-3 text-[var(--md-text)] min-[375px]:h-3.5 min-[375px]:w-3.5" />
            <span className="font-display text-[9px] leading-none font-black text-[var(--md-text)]">
              {groupLetter}
            </span>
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

  const locationPart = locationLabel ? `${locationLabel}, ` : '';

  if (exposed && !isLocked && onClick) {
    const selectedTransform = selected
      ? '-translate-y-2 scale-105 motion-reduce:translate-y-0 motion-reduce:scale-100'
      : 'translate-y-0 scale-100 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0';

    const stateWord = selected ? 'selected' : 'selectable';
    const selectableLabel = isWild
      ? `Wild card, ${locationPart}${stateWord}`
      : isKey
        ? `Key card ${value}, group ${groupLetter}, ${locationPart}${stateWord}`
        : `Card ${value}, ${locationPart}${stateWord}`;

    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={selectableLabel}
        className={`md-card-selectable block min-h-[44px] w-full cursor-pointer rounded-[var(--md-radius-md)] transition-transform duration-[220ms] [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] motion-reduce:transition-none ${selectedTransform} ${className}`}
      >
        {cardBody}
      </button>
    );
  }

  const staticLabel = isLocked
    ? `Locked card ${value}, group ${groupLetter}, ${locationPart}locked`
    : isWild
      ? `Wild card, ${locationPart}${exposed ? 'exposed' : 'covered'}`
      : isKey
        ? `Key card ${value}, group ${groupLetter}, ${locationPart}${exposed ? 'exposed' : 'covered'}`
        : `Card ${value}, ${locationPart}${exposed ? 'exposed' : 'covered'}`;

  return (
    <div
      aria-disabled={isLocked || undefined}
      aria-label={staticLabel}
      className={`w-full ${isLocked && exposed ? 'cursor-not-allowed' : ''} ${className}`}
    >
      {cardBody}
    </div>
  );
}
