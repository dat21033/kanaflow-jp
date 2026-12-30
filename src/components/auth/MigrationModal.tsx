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
        <div className="grid grid-cols-2 divide-x divide-[var(--border-hairline)] overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55">
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>Bộ từ trên máy</span>
            </div>
            <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
              {pendingMigration?.deckCount ?? 0} bộ
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--success)]" strokeWidth={1.75} aria-hidden="true" />
              <span>Tổng số thẻ</span>
            </div>
            <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
              {pendingMigration?.cardCount ?? 0} thẻ
            </p>
          </div>
        </div>

        {/* Chi tiết cơ chế gộp an toàn */}
        <div className="rounded-[12px] border border-[var(--accent-border)] bg-[var(--accent-tint)] p-4 text-sm text-[var(--ink-secondary)]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--accent)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
              <p className="font-semibold text-[var(--ink-primary)]">
                Gộp an toàn vào tài khoản {user?.email ?? user?.displayName ?? 'Google của bạn'}:
              </p>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Giữ nguyên toàn bộ tiến độ <strong className="text-[var(--ink-primary)]">SRS</strong>, cài đặt và chuỗi <strong className="text-[var(--ink-primary)]">Streak</strong>.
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
