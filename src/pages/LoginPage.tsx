import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Cloud,
  Info,
  Loader2,
  LogOut,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { SyncStatusBadge } from '../components/auth/SyncStatusBadge';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';

const BENEFITS = [
  {
    icon: Smartphone,
    title: 'Đồng bộ máy tính & điện thoại',
    description:
      'Tạo bộ từ trên máy tính bằng Gemini, rồi mở điện thoại ôn tập mọi lúc mọi nơi.',
  },
  {
    icon: WifiOff,
    title: 'Học mượt ngay cả khi mất mạng (Offline)',
    description:
      'Dữ liệu được lưu đệm thông minh trên thiết bị và tự động đồng bộ lại khi có Internet.',
  },
  {
    icon: ShieldCheck,
    title: 'Sao lưu an toàn tiến độ SRS & Streak',
    description:
      'Không lo mất lịch ôn tập, bộ từ vựng hay chuỗi ngày học khi đổi trình duyệt hoặc máy mới.',
  },
] as const;

function GoogleColorIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const {
    user,
    loading,
    isFirebaseConfigured,
    authError,
    isSigningIn,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const [avatarError, setAvatarError] = useState(false);

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
  };

  const userInitial = (
    user?.displayName?.[0] ||
    user?.email?.[0] ||
    'U'
  ).toUpperCase();

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Thanh trên gọn gàng */}
      <header className="mx-auto flex h-15 w-full max-w-5xl items-center justify-between px-4 md:px-6">
        <Link
          to="/"
          className="kf-focus-ring kf-hover-subtle inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Về Trang chủ</span>
        </Link>

        <div className="flex items-center gap-2">
          <SyncStatusBadge compactOnMobile />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          {/* Logo & Tiêu đề */}
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <BrandLogo size="lg" showWordmark={false} />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
                Kana<span className="font-medium text-[var(--accent)]">Flow</span>
              </h1>
              <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)] sm:text-[15px]">
                Đăng nhập Google để đồng bộ kho từ vựng tiếng Nhật của bạn an toàn trên mọi thiết bị
              </p>
            </div>
          </div>

          {/* Nội dung chính */}
          {loading ? (
            <Card className="flex flex-col items-center justify-center gap-3 py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
              <p className="text-sm text-[var(--ink-secondary)]">
                Đang kiểm tra phiên đăng nhập...
              </p>
            </Card>
          ) : user ? (
            <Card className="space-y-5 text-center">
              <div className="flex flex-col items-center gap-3">
                {user.photoURL && !avatarError ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Ảnh đại diện tài khoản'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-16 w-16 rounded-full border border-[var(--border-strong)] object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)] text-xl font-semibold text-[var(--accent-ink)]">
                    {userInitial}
                  </span>
                )}
                <div className="space-y-0.5">
                  <p className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                    {user.displayName || 'Người học KanaFlow'}
                  </p>
                  {user.email && (
                    <p className="text-sm text-[var(--ink-muted)]">
                      {user.email}
                    </p>
                  )}
                </div>
                <SyncStatusBadge />
              </div>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={() => navigate('/')}
                >
                  <span>Vào học ngay</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={() => void signOut()}
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đăng xuất</span>
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="space-y-6">
              {/* 3 lợi ích phân tách bằng hairline tinh tế */}
              <ul
                className="divide-y divide-[var(--border-subtle)]"
                aria-label="Lợi ích khi đăng nhập Google"
              >
                {BENEFITS.map(({ icon: Icon, title, description }) => (
                  <li
                    key={title}
                    className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-tint)] text-[var(--accent)]">
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {title}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Cảnh báo nếu chưa cấu hình biến môi trường Firebase */}
              {!isFirebaseConfigured && (
                <div
                  role="status"
                  className="rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-tint)] p-4 text-xs leading-relaxed text-[var(--ink-primary)] sm:text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <p className="font-semibold text-[var(--warning)]">
                        Chưa thiết lập cấu hình Firebase (.env.local)
                      </p>
                      <p className="text-[var(--ink-secondary)]">
                        Ứng dụng đang hoạt động đầy đủ ở{' '}
                        <strong className="text-[var(--ink-primary)]">
                          Chế độ Khách (Lưu cục bộ)
                        </strong>
                        . Để bật đăng nhập Google và đồng bộ Cloud, hãy sao chép tệp{' '}
                        <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs">
                          .env.example
                        </code>{' '}
                        thành{' '}
                        <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs">
                          .env.local
                        </code>
                        , điền 6 khóa{' '}
                        <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs">
                          VITE_FIREBASE_*
                        </code>{' '}
                        rồi khởi động lại máy chủ dev.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Thông báo lỗi đăng nhập nếu có */}
              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] p-3.5 text-xs font-medium text-[var(--danger)] sm:text-sm"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{authError}</span>
                </div>
              )}

              {/* Nút hành động */}
              <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                <button
                  type="button"
                  disabled={!isFirebaseConfigured || isSigningIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="kf-focus-ring kf-hover-subtle flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--ink-primary)] shadow-[0_1px_2px_rgba(44,42,38,0.05)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 sm:text-[15px] dark:bg-[var(--bg-elevated)]"
                >
                  {isSigningIn ? (
                    <>
                      <Loader2
                        className="h-5 w-5 animate-spin text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>Đang mở đăng nhập Google...</span>
                    </>
                  ) : (
                    <>
                      <GoogleColorIcon />
                      <span>Đăng nhập với Google</span>
                    </>
                  )}
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-[var(--border-hairline)]" />
                  <span className="px-3 text-xs text-[var(--ink-muted)]">
                    hoặc
                  </span>
                  <div className="flex-1 border-t border-[var(--border-hairline)]" />
                </div>

                <Button
                  variant="ghost"
                  size="md"
                  fullWidth
                  onClick={() => navigate('/')}
                  className="border border-dashed border-[var(--border-strong)]"
                >
                  <Cloud className="h-4 w-4 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tiếp tục ở chế độ Khách (Lưu trên máy này)</span>
                </Button>
              </div>
            </Card>
          )}
        </motion.div>
      </main>
    </div>
  );
}
