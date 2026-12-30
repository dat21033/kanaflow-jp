import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default:
    'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]',
  primary:
    'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent-border)]',
  success:
    'bg-[var(--success-tint)] text-[var(--success)] border-[var(--success-border)]',
  warning:
    'bg-[var(--warning-tint)] text-[var(--warning)] border-[var(--warning-border)]',
  danger:
    'bg-[var(--danger-tint)] text-[var(--danger)] border-[var(--danger-border)]',
  neutral:
    'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-transparent',
};

export function Badge({
  variant = 'default',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none whitespace-nowrap',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
