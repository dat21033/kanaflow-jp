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
          <div className="flex items-center gap-2">
            <Cloud
              className="h-4.5 w-4.5 text-[var(--accent)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              Tài khoản & Đồng bộ Cloud
            </h2>
          </div>
          <SyncStatusBadge />
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3.5 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4">
              {user.photoURL && !avatarError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Ảnh đại diện'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="h-11 w-11 shrink-0 rounded-full border border-[var(--border-strong)] object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)]">
                  {userInitial}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="font-display truncate text-sm font-semibold text-[var(--ink-primary)] sm:text-[15px]">
                  {user.displayName || 'Người học KanaFlow'}
                </p>
                {user.email && (
                  <p className="truncate text-xs text-[var(--ink-muted)] sm:text-sm">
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
                      <CloudUpload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
                <LogOut className="h-4 w-4 text-[var(--danger)]" strokeWidth={1.75} aria-hidden="true" />
                <span>Đăng xuất</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              Bạn đang học ở{' '}
              <strong className="font-medium text-[var(--ink-primary)]">
                Chế độ Khách
              </strong>{' '}
              — toàn bộ bộ từ, tiến độ SRS và Streak hiện chỉ lưu trên trình duyệt này. Đăng nhập Google để đồng bộ giữa máy tính & điện thoại và sao lưu an toàn lên Cloud.
            </p>

            {!isFirebaseConfigured && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-tint)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Chưa có file{' '}
                  <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1 py-0.5 text-[var(--ink-primary)]">
                    .env.local
                  </code>{' '}
                  cấu hình Firebase. Hãy sao chép từ{' '}
                  <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1 py-0.5 text-[var(--ink-primary)]">
                    .env.example
                  </code>{' '}
                  và điền các biến{' '}
                  <code className="font-mono-num rounded bg-[var(--bg-surface)] px-1 py-0.5 text-[var(--ink-primary)]">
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
                      <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
                  <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
