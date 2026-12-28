import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingClasses: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  interactive = false,
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-sm transition-all duration-200 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F8FAFC]',
        interactive &&
          'cursor-pointer hover:-translate-y-0.5 hover:border-[#4F46E5]/50 hover:shadow-md dark:hover:border-indigo-400/50',
        paddingClasses[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
