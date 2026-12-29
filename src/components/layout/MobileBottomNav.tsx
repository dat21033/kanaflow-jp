import { Home, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-[#334155] dark:bg-[#1E293B]/95"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-2 px-2">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors',
              isActive
                ? 'text-[#4F46E5] dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                  isActive && 'bg-indigo-50 dark:bg-indigo-500/20',
                )}
              >
                <Home className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>Trang chủ</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors',
              isActive
                ? 'text-[#4F46E5] dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                  isActive && 'bg-indigo-50 dark:bg-indigo-500/20',
                )}
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>Cài đặt</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
