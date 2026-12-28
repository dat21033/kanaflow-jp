import { Home, Settings, Sparkles } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { ThemeToggle } from '../ui/ThemeToggle';

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/85 backdrop-blur-md transition-colors dark:border-[#334155] dark:bg-[#0F172A]/85">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Kana<span className="text-[#4F46E5] dark:text-indigo-400">Flow</span>
            </span>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]',
                )
              }
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Trang chủ</span>
            </NavLink>

            <NavLink
              to="/settings"
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]',
                )
              }
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Cài đặt</span>
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
