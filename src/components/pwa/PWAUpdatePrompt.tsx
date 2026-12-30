import { useEffect } from 'react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../ui/Button';

export function PWAUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!offlineReady || needRefresh) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setOfflineReady(false);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [offlineReady, needRefresh, setOfflineReady]);

  if (!needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-20 z-50 mb-[env(safe-area-inset-bottom)] sm:left-auto sm:right-5 sm:w-full sm:max-w-sm md:bottom-5"
    >
      {needRefresh ? (
        <div className="surface-popover rounded-[14px] p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-tint)] text-[var(--accent)]">
              <RefreshCw className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-semibold text-[var(--ink-primary)]">
                Đã có phiên bản KanaFlow mới
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Cập nhật ngay để sử dụng các cải tiến và bản sửa lỗi mới nhất.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Đóng thông báo cập nhật"
              className="kf-hover-subtle cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setNeedRefresh(false)}
            >
              Để sau
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void updateServiceWorker(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Cập nhật ngay
            </Button>
          </div>
        </div>
      ) : (
        <div className="surface-popover flex items-center gap-3 rounded-[14px] px-4 py-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--success-tint)] text-[var(--success)]">
            <CheckCircle2 className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <p className="min-w-0 flex-1 text-xs font-medium text-[var(--ink-primary)] sm:text-sm">
            KanaFlow đã sẵn sàng hoạt động ngoại tuyến
          </p>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            aria-label="Đóng thông báo ngoại tuyến"
            className="kf-hover-subtle cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
