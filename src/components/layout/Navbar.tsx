import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, LogIn, LogOut, Settings, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../utils/cn';
import { SyncStatusBadge } from '../auth/SyncStatusBadge';
import { BrandLogo } from '../ui/BrandLogo';
import { ThemeToggle } from '../ui/ThemeToggle';

export function Navbar() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const displayName = user?.displayName?.trim() || 'Tài khoản';
  const shortName = displayName.split(/\s+/)[0] || displayName;
  const userInitial = (
    user?.displayName?.[0] ||
    user?.email?.[0] ||
    'U'
  ).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/88 backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-15 max-w-5xl items-center justify-between gap-2 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          <Link
            to="/"
            className="kf-focus-ring flex shrink-0 items-center rounded-[10px] py-1"
          >
            <BrandLogo size="sm" />
          </Link>

          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 md:flex"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'kf-focus-ring inline-flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'kf-hover-subtle text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )
              }
            >
              <Home className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Trang chủ</span>
            </NavLink>

            <NavLink
              to="/settings"
              className={({ isActive }) =>
                cn(
                  'kf-focus-ring inline-flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'kf-hover-subtle text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )
              }
            >
              <Settings className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Cài đặt</span>
            </NavLink>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <SyncStatusBadge compactOnMobile />

          <ThemeToggle />

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu tài khoản"
                className="kf-focus-ring kf-hover-subtle flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,background-color] duration-150 active:scale-[0.98] sm:px-2.5"
              >
                {user.photoURL && !avatarError ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-ink)]">
                    {userInitial}
                  </span>
                )}
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {shortName}
                </span>
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="surface-popover absolute right-0 mt-2 w-60 origin-top-right rounded-[14px] p-1.5"
                  >
                    <div className="border-b border-[var(--border-hairline)] px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                        {displayName}
                      </p>
                      {user.email && (
                        <p className="truncate text-xs text-[var(--ink-muted)]">
                          {user.email}
                        </p>
                      )}
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/settings');
                        }}
                        className="kf-hover-subtle flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm font-medium text-[var(--ink-primary)] transition-colors"
                      >
                        <User
                          className="h-4 w-4 text-[var(--ink-muted)]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>Tài khoản & Cài đặt</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOut();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-tint)]"
                      >
                        <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/login"
              className="kf-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-xs font-medium text-[var(--accent)] transition-[transform,background-color] duration-150 hover:bg-[var(--accent-tint-hover)] active:scale-[0.98] sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Đăng nhập</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
