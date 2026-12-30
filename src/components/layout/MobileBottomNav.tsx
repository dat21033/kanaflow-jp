import { Home, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-2 px-3">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-1 rounded-[10px] text-[11px] font-medium transition-colors duration-150',
              isActive
                ? 'text-[var(--accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150',
                  isActive && 'bg-[var(--accent-tint)]',
                )}
              >
                <Home className="h-4.5 w-4.5" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
              </span>
              <span>Trang chủ</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-1 rounded-[10px] text-[11px] font-medium transition-colors duration-150',
              isActive
                ? 'text-[var(--accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150',
                  isActive && 'bg-[var(--accent-tint)]',
                )}
              >
                <Settings className="h-4.5 w-4.5" strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
              </span>
              <span>Cài đặt</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
