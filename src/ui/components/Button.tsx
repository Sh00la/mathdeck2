import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'surface';
  size?: 'lg' | 'md' | 'sm';
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const baseClasses =
    'inline-flex items-center justify-center gap-[var(--md-space-2)] whitespace-nowrap shrink-0 font-display font-semibold tracking-wide select-none rounded-[var(--md-radius-pill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-gold)] transition-[transform,box-shadow,filter,background-color] duration-[90ms] ease-out motion-reduce:transition-none';

  const sizeClasses = {
    lg: 'min-h-[56px] px-[var(--md-space-8)] py-[var(--md-space-4)] text-xl',
    md: 'min-h-[48px] px-[var(--md-space-6)] py-[var(--md-space-3)] text-base',
    sm: 'min-h-[44px] px-[var(--md-space-3)] py-[var(--md-space-2)] text-sm',
  }[size];

  const variantClasses = disabled
    ? 'bg-[var(--md-surface)] text-[var(--md-text-muted)] border border-[var(--md-hairline)] cursor-not-allowed'
    : {
        primary:
          'bg-[var(--md-coral)] text-[var(--md-ink-on-accent)] shadow-[var(--md-shadow-button)] hover:brightness-105 active:scale-[0.96] active:shadow-[var(--md-shadow-button-pressed)] motion-reduce:active:scale-100 cursor-pointer',
        secondary:
          'bg-[var(--md-surface-raised)] text-[var(--md-text)] border border-[var(--md-hairline-strong)] shadow-[var(--md-shadow-card)] hover:brightness-110 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer',
        surface:
          'bg-[var(--md-surface)] text-[var(--md-text)] border border-[var(--md-hairline)] hover:bg-[var(--md-surface-raised)] active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer',
      }[variant];

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
