import type {
  ButtonHTMLAttributes,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from 'react';
import { playSfx } from '../../audio';
import { useButtonRipple } from './useButtonRipple';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'surface';
  size?: 'lg' | 'md' | 'sm';
  soundOnClick?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  soundOnClick = true,
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  onPointerDown,
  children,
  ...rest
}: ButtonProps) {
  const { ripples, onPointerDown: handleRipplePointerDown, onKeyboardFallbackClick } =
    useButtonRipple(disabled);

  const baseClasses =
    'relative overflow-hidden inline-flex items-center justify-center gap-[var(--md-space-2)] text-center leading-snug shrink-0 font-display font-semibold tracking-wide select-none rounded-[var(--md-radius-pill)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] transition-[transform,box-shadow,filter,background-color] duration-[90ms] ease-out motion-reduce:transition-none';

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

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    handleRipplePointerDown(event);
    onPointerDown?.(event);
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onKeyboardFallbackClick(event);
    if (!disabled && soundOnClick) {
      playSfx('tap');
    }
    onClick?.(event);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          aria-hidden="true"
          className="md-btn-ripple pointer-events-none absolute rounded-full bg-current"
          style={{
            left: ripple.left,
            top: ripple.top,
            width: ripple.size,
            height: ripple.size,
          }}
        />
      ))}
      {children}
    </button>
  );
}
