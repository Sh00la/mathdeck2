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
  const shakeClasses = shaking ? 'md-shake ring-[3px] ring-[var(--md-danger)]' : '';
  const hintClasses = hinted && !shaking ? 'md-hint-pulse' : '';
  const pulseClasses = pulsing && !shaking ? 'md-target-pulse' : '';

  const content = (
    <div
      className={`relative flex min-h-[68px] w-full rounded-[var(--md-radius-md)] bg-[var(--md-violet)] p-[3px] shadow-[var(--md-shadow-card)] min-[375px]:min-h-[76px] ${shakeClasses} ${hintClasses} ${pulseClasses}`}
    >
      <div className="flex w-full items-center justify-center rounded-[11px] bg-[var(--md-target-surface)] px-[var(--md-space-2)] py-[var(--md-space-2)] text-center">
        <span className="font-display text-sm leading-tight font-bold text-[var(--md-text)] min-[375px]:text-base sm:text-lg">
          {label}
        </span>
      </div>
      {shaking && (
        <div
          aria-hidden="true"
          className="md-target-reject-flash pointer-events-none absolute inset-0 rounded-[var(--md-radius-md)]"
        />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Submit selection to target rule: ${label}`}
        className="block w-full cursor-pointer rounded-[var(--md-radius-md)] transition-transform duration-[90ms] ease-out hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        {content}
      </button>
    );
  }

  return (
    <div aria-label={`Target rule: ${label}`} className="w-full">
      {content}
    </div>
  );
}
