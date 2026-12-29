import { BookOpen, CloudUpload, Layers, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function MigrationModal() {
  const {
    user,
    pendingMigration,
    isMigrating,
    confirmMigration,
    dismissMigration,
  } = useAuth();

  const isOpen = Boolean(user && pendingMigration);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isMigrating) {
          dismissMigration();
        }
      }}
      closeOnBackdrop={!isMigrating}
      title="Gộp dữ liệu từ máy này lên Cloud?"
      description="Phát hiện bạn đang có dữ liệu học tập cục bộ trên trình duyệt này."
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            disabled={isMigrating}
            onClick={dismissMigration}
          >
            Bỏ qua (Chỉ dùng dữ liệu Cloud)
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={isMigrating}
            onClick={() => void confirmMigration()}
          >
            {isMigrating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang đồng bộ lên Cloud...</span>
              </>
            ) : (
              <>
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>Đồng bộ lên Cloud (Gộp dữ liệu)</span>
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Tóm tắt dữ liệu cục bộ */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 p-4 dark:border-[#334155] dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <BookOpen className="h-4 w-4 text-[#4F46E5] dark:text-indigo-400" aria-hidden="true" />
              <span>Bộ từ trên máy</span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
              {pendingMigration?.deckCount ?? 0} bộ
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 p-4 dark:border-[#334155] dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Layers className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
              <span>Tổng số thẻ</span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
              {pendingMigration?.cardCount ?? 0} thẻ
            </p>
          </div>
        </div>

        {/* Chi tiết cơ chế gộp an toàn */}
        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-sm text-slate-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-slate-200">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[#4F46E5] dark:text-indigo-300"
              aria-hidden="true"
            />
            <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
              <p className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Gộp an toàn vào tài khoản {user?.email ?? user?.displayName ?? 'Google của bạn'}:
              </p>
              <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                <li>
                  Giữ nguyên toàn bộ tiến độ <strong>SRS</strong>, cài đặt và chuỗi <strong>Streak</strong>.
                </li>
                <li>
                  Nếu bộ từ hoặc thẻ đã tồn tại trên Cloud, hệ thống tự động chống trùng và bảo toàn tiến độ trên Cloud.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
