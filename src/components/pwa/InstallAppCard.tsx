import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  MonitorSmartphone,
  PlusSquare,
  Share,
  Smartphone,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { useToast } from '../ui/Toast';

export function InstallAppCard() {
  const { isStandalone, isIOS, canPromptInstall, promptInstall } =
    usePWAInstall();
  const { showToast } = useToast();
  const [isPrompting, setIsPrompting] = useState(false);

  const handleInstall = async () => {
    setIsPrompting(true);
    try {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        showToast('Đang cài đặt KanaFlow lên thiết bị của bạn!', 'success');
      }
    } finally {
      setIsPrompting(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Smartphone
            className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--accent)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              Cài đặt ứng dụng lên màn hình chính
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Mở KanaFlow toàn màn hình như ứng dụng thật và ôn tập mượt ngay cả khi ngoại tuyến
            </p>
          </div>
        </div>

        {isStandalone && (
          <Badge variant="success">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Đang chạy ở chế độ PWA
          </Badge>
        )}
      </div>

      {isStandalone ? (
        <div className="rounded-[12px] border border-[var(--success-border)] bg-[var(--success-tint)] p-3.5 text-xs leading-relaxed text-[var(--success)]">
          KanaFlow đang chạy ở chế độ ứng dụng độc lập. Bạn có thể mở nhanh từ màn hình chính và tiếp tục ôn tập mọi lúc, kể cả khi không có kết nối mạng.
        </div>
      ) : canPromptInstall ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Trình duyệt hỗ trợ cài đặt một chạm, không cần tải qua kho ứng dụng và không tốn nhiều bộ nhớ.
          </p>
          <Button
            variant="primary"
            size="md"
            disabled={isPrompting}
            onClick={() => void handleInstall()}
            className="shrink-0"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {isPrompting ? 'Đang mở hộp thoại...' : 'Cài đặt ứng dụng'}
          </Button>
        </div>
      ) : isIOS ? (
        <div className="space-y-2.5 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5">
          <p className="text-xs font-semibold text-[var(--ink-primary)]">
            Hướng dẫn cài nhanh trên iOS Safari (2 bước):
          </p>
          <ol className="space-y-2 text-xs text-[var(--ink-secondary)]">
            <li className="flex items-start gap-2.5">
              <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-medium text-[var(--accent-ink)]">
                1
              </span>
              <span className="flex flex-wrap items-center gap-1 leading-relaxed">
                Bấm nút
                <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-medium text-[var(--ink-primary)]">
                  <Share className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
                  Chia sẻ
                </span>
                ở thanh công cụ phía dưới trình duyệt.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-medium text-[var(--accent-ink)]">
                2
              </span>
              <span className="flex flex-wrap items-center gap-1 leading-relaxed">
                Chọn
                <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-medium text-[var(--ink-primary)]">
                  <PlusSquare className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
                  Thêm vào MH chính
                </span>
                rồi bấm <strong className="text-[var(--ink-primary)]">Thêm</strong> ở góc phải.
              </span>
            </li>
          </ol>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <MonitorSmartphone
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p>
            Để cài đặt trên Chrome/Edge, bấm biểu tượng{' '}
            <strong className="font-medium text-[var(--ink-primary)]">
              Cài đặt ứng dụng
            </strong>{' '}
            ở góc phải thanh địa chỉ (hoặc mở menu trình duyệt →{' '}
            <strong className="font-medium text-[var(--ink-primary)]">
              Cài đặt ứng dụng / Thêm vào màn hình chính
            </strong>
            ).
          </p>
        </div>
      )}
    </Card>
  );
}
