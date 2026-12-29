import { useEffect, useState } from 'react';
import { Cloud, CloudUpload, Info, Loader2, LogIn, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { SyncStatusBadge } from './SyncStatusBadge';

export function AccountSyncCard() {
  const navigate = useNavigate();
  const {
    user,
    isFirebaseConfigured,
    localDataSummary,
    isMigrating,
    isSigningIn,
    signInWithGoogle,
    signOut,
    triggerManualMigration,
  } = useAuth();

  const [avatarError, setAvatarError] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  const userInitial = (
    user?.displayName?.[0] ||
    user?.email?.[0] ||
    'U'
  ).toUpperCase();

  return (
    <>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Cloud
              className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400"
              aria-hidden="true"
            />
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              Tài khoản & Đồng bộ Cloud
            </h2>
          </div>
          <SyncStatusBadge />
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-slate-50/75 p-4 dark:border-[#334155] dark:bg-slate-800/50">
              {user.photoURL && !avatarError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Ảnh đại diện'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="h-12 w-12 shrink-0 rounded-full border border-indigo-200 object-cover dark:border-indigo-500/40"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-base font-extrabold text-white">
                  {userInitial}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[#0F172A] sm:text-base dark:text-[#F8FAFC]">
                  {user.displayName || 'Người học KanaFlow'}
                </p>
                {user.email && (
                  <p className="truncate text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                    {user.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              {localDataSummary && localDataSummary.deckCount > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isMigrating}
                  onClick={() => void triggerManualMigration()}
                >
                  {isMigrating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang đồng bộ dữ liệu cục bộ...</span>
                    </>
                  ) : (
                    <>
                      <CloudUpload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Đồng bộ dữ liệu cục bộ lên Cloud ({localDataSummary.deckCount} bộ ·{' '}
                        {localDataSummary.cardCount} thẻ)
                      </span>
                    </>
                  )}
                </Button>
              )}

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmSignOutOpen(true)}
              >
                <LogOut className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                <span>Đăng xuất</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Bạn đang học ở <strong>Chế độ Khách</strong> — toàn bộ bộ từ, tiến độ
              SRS và Streak hiện chỉ lưu trên trình duyệt này. Đăng nhập Google để
              đồng bộ giữa máy tính & điện thoại và sao lưu an toàn lên Cloud.
            </p>

            {!isFirebaseConfigured && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]"
                  aria-hidden="true"
                />
                <span>
                  Chưa có file{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono font-bold dark:bg-amber-500/20">
                    .env.local
                  </code>{' '}
                  cấu hình Firebase. Hãy sao chép từ{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono font-bold dark:bg-amber-500/20">
                    .env.example
                  </code>{' '}
                  và điền các biến{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono font-bold dark:bg-amber-500/20">
                    VITE_FIREBASE_*
                  </code>{' '}
                  để kích hoạt đồng bộ Cloud.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {isFirebaseConfigured ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSigningIn}
                  onClick={() => void signInWithGoogle()}
                >
                  {isSigningIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang đăng nhập...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>Đăng nhập Google để đồng bộ Cloud</span>
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/login')}
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập Google để đồng bộ Cloud</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      <ConfirmDialog
        isOpen={confirmSignOutOpen}
        title="Đăng xuất khỏi tài khoản Google?"
        description="Dữ liệu trên Cloud của bạn vẫn được lưu giữ an toàn. Sau khi đăng xuất, ứng dụng sẽ chuyển về Chế độ Khách (lưu cục bộ trên trình duyệt này)."
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="primary"
        onConfirm={() => {
          setConfirmSignOutOpen(false);
          void signOut();
        }}
        onCancel={() => setConfirmSignOutOpen(false)}
      />
    </>
  );
}
