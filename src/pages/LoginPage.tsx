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
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { SyncStatusBadge } from '../components/auth/SyncStatusBadge';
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
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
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
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#F8FAFC]">
      {/* Thanh trên gọn gàng */}
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 md:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Về Trang chủ</span>
        </Link>

        <div className="flex items-center gap-2">
          <SyncStatusBadge compactOnMobile />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          {/* Logo & Tiêu đề */}
          <div className="space-y-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-md">
              <Sparkles className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Kana<span className="text-[#4F46E5] dark:text-indigo-400">Flow</span>
              </h1>
              <p className="text-sm text-slate-500 sm:text-base dark:text-slate-400">
                Đăng nhập Google để đồng bộ kho từ vựng tiếng Nhật của bạn lên Cloud
              </p>
            </div>
          </div>

          {/* Nội dung chính */}
          {loading ? (
            <Card className="flex flex-col items-center justify-center gap-3 py-12">
              <Loader2 className="h-7 w-7 animate-spin text-[#4F46E5] dark:text-indigo-400" />
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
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
                    className="h-16 w-16 rounded-full border-2 border-indigo-200 object-cover dark:border-indigo-500/40"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#4F46E5] text-xl font-extrabold text-white">
                    {userInitial}
                  </span>
                )}
                <div className="space-y-1">
                  <p className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {user.displayName || 'Người học KanaFlow'}
                  </p>
                  {user.email && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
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
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={() => void signOut()}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="space-y-5">
              {/* 3 lợi ích khi đăng nhập */}
              <ul className="space-y-3" aria-label="Lợi ích khi đăng nhập Google">
                {BENEFITS.map(({ icon: Icon, title, description }) => (
                  <li
                    key={title}
                    className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-slate-50/75 p-3.5 dark:border-[#334155] dark:bg-slate-800/50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {title}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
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
                  className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-900 sm:text-sm dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  <div className="flex items-start gap-2.5">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <p className="font-bold">
                        Chưa thiết lập cấu hình Firebase (.env.local)
                      </p>
                      <p>
                        Ứng dụng đang hoạt động đầy đủ ở{' '}
                        <strong>Chế độ Khách (Lưu cục bộ)</strong>. Để bật đăng
                        nhập Google và đồng bộ Cloud, hãy sao chép tệp{' '}
                        <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-bold dark:bg-amber-500/20">
                          .env.example
                        </code>{' '}
                        thành{' '}
                        <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-bold dark:bg-amber-500/20">
                          .env.local
                        </code>
                        , điền 6 khóa{' '}
                        <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-bold dark:bg-amber-500/20">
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
                  className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 sm:text-sm dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Nút hành động */}
              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  disabled={!isFirebaseConfigured || isSigningIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] border-b-4 border-b-slate-300 bg-white px-5 py-3.5 text-sm font-extrabold text-[#0F172A] shadow-xs transition-all duration-100 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:mb-[3px] active:translate-y-[3px] active:border-b disabled:pointer-events-none disabled:opacity-50 sm:text-base dark:border-[#334155] dark:border-b-slate-950 dark:bg-slate-800 dark:text-[#F8FAFC] dark:hover:bg-slate-700/80"
                >
                  {isSigningIn ? (
                    <>
                      <Loader2
                        className="h-5 w-5 animate-spin text-[#4F46E5] dark:text-indigo-400"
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
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#334155]" />
                  <span className="px-3 text-xs font-semibold text-slate-400 dark:text-slate-500">
                    hoặc
                  </span>
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#334155]" />
                </div>

                <Button
                  variant="ghost"
                  size="md"
                  fullWidth
                  onClick={() => navigate('/')}
                  className="border border-dashed border-[#E2E8F0] dark:border-[#334155]"
                >
                  <Cloud className="h-4 w-4 text-slate-400" aria-hidden="true" />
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
