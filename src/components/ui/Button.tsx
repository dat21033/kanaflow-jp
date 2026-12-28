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
    'bg-[#4F46E5] text-white border-b-4 border-[#3730A3] hover:bg-[#4338CA] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#312E81]',
  success:
    'bg-[#22C55E] text-white border-b-4 border-[#15803D] hover:bg-[#16A34A] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#166534]',
  danger:
    'bg-[#EF4444] text-white border-b-4 border-[#B91C1C] hover:bg-[#DC2626] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#991B1B]',
  amber:
    'bg-[#F59E0B] text-white border-b-4 border-[#B45309] hover:bg-[#D97706] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#92400E]',
  secondary:
    'bg-white text-[#0F172A] border border-[#E2E8F0] border-b-4 border-b-slate-300 hover:bg-slate-50 active:border-b active:translate-y-[3px] active:mb-[3px] dark:bg-[#1E293B] dark:text-[#F8FAFC] dark:border-[#334155] dark:border-b-slate-950 dark:hover:bg-slate-700/80',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-200/70 active:scale-[0.98] dark:text-slate-200 dark:hover:bg-slate-800',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-sm rounded-xl gap-1.5',
  md: 'px-5 py-2.5 text-sm sm:text-base rounded-2xl gap-2',
  lg: 'px-6 py-3.5 text-base rounded-2xl gap-2.5',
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
        'inline-flex cursor-pointer items-center justify-center font-bold select-none transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:pointer-events-none disabled:opacity-50',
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
