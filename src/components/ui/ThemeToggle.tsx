import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { cn } from '../../utils/cn';

export interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
      title={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
      className={cn(
        'kf-focus-ring kf-hover-subtle inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm font-medium text-[var(--ink-secondary)] transition-[transform,background-color,color] duration-150 hover:text-[var(--ink-primary)] active:scale-[0.97]',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--warning)]" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--ink-secondary)]" strokeWidth={1.75} aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Chế độ sáng' : 'Chế độ tối'}</span>}
    </button>
  );
}
