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
        <div className="rounded-2xl border border-indigo-200 bg-white/95 p-4 shadow-xl backdrop-blur-md dark:border-indigo-500/40 dark:bg-[#1E293B]/95">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Đã có phiên bản KanaFlow mới
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Cập nhật ngay để sử dụng các cải tiến và bản sửa lỗi mới nhất.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Đóng thông báo cập nhật"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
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
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Cập nhật ngay
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md dark:border-green-500/40 dark:bg-[#1E293B]/95">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-[#22C55E] dark:bg-green-500/20 dark:text-green-300">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="min-w-0 flex-1 text-xs font-bold text-[#0F172A] sm:text-sm dark:text-[#F8FAFC]">
            KanaFlow đã sẵn sàng hoạt động ngoại tuyến
          </p>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            aria-label="Đóng thông báo ngoại tuyến"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
