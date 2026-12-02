export interface CoinIconProps {
  className?: string;
}

export function CoinIcon({ className = 'h-5 w-5' }: CoinIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        fill="var(--md-gold)"
        stroke="var(--md-ink-on-accent)"
        strokeWidth="1.5"
      />
      <circle
        cx="12"
        cy="12"
        r="7"
        stroke="var(--md-ink-on-accent)"
        strokeOpacity="0.28"
        strokeWidth="1.25"
      />
      <path
        d="M12 7.5v9M10 9.5h4"
        stroke="var(--md-ink-on-accent)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
