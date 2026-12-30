import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'amber'
  | 'ghost';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-ink)] shadow-[0_1px_2px_rgba(44,42,38,0.12)] hover:bg-[var(--accent-hover)]',
  success:
    'bg-[var(--success)] text-[var(--accent-ink)] shadow-[0_1px_2px_rgba(44,42,38,0.12)] hover:bg-[var(--success-hover)]',
  danger:
    'bg-[var(--danger)] text-[#FBFBF8] shadow-[0_1px_2px_rgba(44,42,38,0.12)] hover:bg-[var(--danger-hover)]',
  amber:
    'bg-[var(--warning)] text-[#FBFBF8] dark:text-[#141413] shadow-[0_1px_2px_rgba(44,42,38,0.12)] hover:bg-[var(--warning-hover)]',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] shadow-[0_1px_2px_rgba(44,42,38,0.03)] hover:bg-[var(--bg-subtle)] dark:bg-[var(--bg-elevated)] dark:hover:bg-[#2C2B27]',
  ghost:
    'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-[10px] gap-1.5',
  md: 'h-10 px-4.5 text-sm sm:text-[15px] rounded-[10px] gap-2',
  lg: 'h-11 px-5.5 text-[15px] rounded-[12px] gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center font-medium select-none transition-[transform,background-color,box-shadow,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-45',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
