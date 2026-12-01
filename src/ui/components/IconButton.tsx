import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  variant?: 'surface' | 'raised';
  children: ReactNode;
}

export function IconButton({
  variant = 'surface',
  className = '',
  type = 'button',
  disabled = false,
  children,
  ...rest
}: IconButtonProps) {
  const variantClasses =
    variant === 'raised'
      ? 'bg-[var(--md-surface-raised)] hover:brightness-110'
      : 'bg-[var(--md-surface)] hover:bg-[var(--md-surface-raised)]';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--md-radius-pill)] border border-[var(--md-hairline)] text-[var(--md-text)] shadow-[var(--md-shadow-card)] transition-[transform,background-color,filter] duration-[90ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
