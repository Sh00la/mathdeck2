import type {
  ButtonHTMLAttributes,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from 'react';
import { playSfx } from '../../audio';
import { useButtonRipple } from './useButtonRipple';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  variant?: 'surface' | 'raised';
  soundOnClick?: boolean;
  children: ReactNode;
}

export function IconButton({
  variant = 'surface',
  soundOnClick = true,
  className = '',
  type = 'button',
  disabled = false,
  onClick,
  onPointerDown,
  children,
  ...rest
}: IconButtonProps) {
  const { ripples, onPointerDown: handleRipplePointerDown, onKeyboardFallbackClick } =
    useButtonRipple(disabled);

  const variantClasses =
    variant === 'raised'
      ? 'bg-[var(--md-surface-raised)] hover:brightness-110'
      : 'bg-[var(--md-surface)] hover:bg-[var(--md-surface-raised)]';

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
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className={`relative overflow-hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--md-radius-pill)] border border-[var(--md-hairline)] text-[var(--md-text)] shadow-[var(--md-shadow-card)] transition-[transform,background-color,filter] duration-[90ms] ease-out focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--md-focus-ring)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer ${variantClasses} ${className}`}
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
