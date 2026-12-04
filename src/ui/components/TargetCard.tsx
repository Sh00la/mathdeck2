import { Check, Lightbulb, X } from 'lucide-react';
import { useSettings } from '../../state/settingsStore';

export interface TargetCardProps {
  label: string;
  shaking?: boolean;
  hinted?: boolean;
  pulsing?: boolean;
  onClick?: () => void;
}

export function TargetCard({
  label,
  shaking = false,
  hinted = false,
  pulsing = false,
  onClick,
}: TargetCardProps) {
  const { settings } = useSettings();
  const isHighContrast = settings.colorBlindMode === 'high_contrast';

  const shakeClasses = shaking ? 'md-shake ring-[3px] ring-[var(--md-danger)]' : '';
  const hintClasses = hinted && !shaking ? 'md-hint-pulse' : '';
  const pulseClasses = pulsing && !shaking ? 'md-target-pulse' : '';

  const content = (
    <div
      className={`relative flex min-h-[68px] w-full rounded-[var(--md-radius-md)] bg-[var(--md-violet)] shadow-[var(--md-shadow-card)] min-[375px]:min-h-[76px] ${
        isHighContrast ? 'p-[4px]' : 'p-[3px]'
      } ${shakeClasses} ${hintClasses} ${pulseClasses}`}
    >
      <div className="flex w-full items-center justify-center rounded-[11px] bg-[var(--md-target-surface)] px-[var(--md-space-2)] py-[var(--md-space-2)] text-center">
        <span className="font-display text-sm leading-tight font-bold text-[var(--md-text)] min-[375px]:text-base sm:text-lg">
          {label}
        </span>
      </div>
      {shaking && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#FFFFFF] bg-[var(--md-danger)] text-[#FFFFFF] shadow-xs"
          >
            <X className="h-3 w-3 stroke-[3]" />
          </span>
          <div
            aria-hidden="true"
            className="md-target-reject-flash pointer-events-none absolute inset-0 rounded-[var(--md-radius-md)]"
          />
        </>
      )}
      {!shaking && pulsing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--md-card-ink)] bg-[var(--md-mint)] text-[var(--md-ink-on-mint)] shadow-xs"
        >
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
      )}
      {!shaking && !pulsing && hinted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--md-card-ink)] bg-[var(--md-mint)] text-[var(--md-ink-on-mint)] shadow-xs"
        >
          <Lightbulb className="h-3 w-3 stroke-[2.5]" />
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Target: ${label}`}
        className="block min-h-[44px] w-full cursor-pointer rounded-[var(--md-radius-md)] transition-transform duration-[90ms] ease-out hover:brightness-110 active:scale-[0.97] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        {content}
      </button>
    );
  }

  return (
    <div aria-label={`Target: ${label}`} className="w-full">
      {content}
    </div>
  );
}
