export interface TargetCardProps {
  label: string;
}

export function TargetCard({ label }: TargetCardProps) {
  return (
    <div
      aria-label={`Target rule: ${label}`}
      className="flex min-h-[68px] w-full rounded-[var(--md-radius-md)] bg-[var(--md-violet)] p-[3px] shadow-[var(--md-shadow-card)] min-[375px]:min-h-[76px]"
    >
      <div className="flex w-full items-center justify-center rounded-[11px] bg-[var(--md-backdrop)] px-[var(--md-space-2)] py-[var(--md-space-2)] text-center">
        <span className="font-display text-sm leading-tight font-bold text-[var(--md-text)] min-[375px]:text-base sm:text-lg">
          {label}
        </span>
      </div>
    </div>
  );
}
