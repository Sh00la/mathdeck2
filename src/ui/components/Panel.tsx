import type { HTMLAttributes, ReactNode } from 'react';

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  raised?: boolean;
  children: ReactNode;
}

export function Panel({
  raised = false,
  className = '',
  children,
  ...rest
}: PanelProps) {
  const surfaceClass = raised
    ? 'bg-[var(--md-surface-raised)]'
    : 'bg-[var(--md-surface)]';

  return (
    <div
      className={`${surfaceClass} rounded-[var(--md-radius-lg)] border border-[var(--md-hairline)] text-[var(--md-text)] shadow-[var(--md-shadow-panel)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
