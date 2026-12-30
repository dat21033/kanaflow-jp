import { useEffect, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { storageService } from '../../services/storage';
import type { Card, Deck } from '../../types';
import { cn } from '../../utils/cn';
import {
  downloadTextFile,
  exportDeckToCsv,
  exportDeckToJson,
  sanitizeFilename,
} from '../../utils/importExport';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

export interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: Deck | null;
  cards?: Card[];
}

type ExportFormat = 'json' | 'csv';

export function ExportModal({
  isOpen,
  onClose,
  deck,
  cards: providedCards,
}: ExportModalProps) {
  const { showToast } = useToast();
  const [format, setFormat] = useState<ExportFormat>('json');
  const [includeSrs, setIncludeSrs] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !deck) return;

    let cancelled = false;
    if (providedCards) {
      setCards(providedCards);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    void storageService
      .getCardsByDeck(deck.id)
      .then((loadedCards) => {
        if (!cancelled) {
          setCards(loadedCards);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [deck, isOpen, providedCards]);

  if (!deck) return null;

  const baseFilename = sanitizeFilename(deck.title);
  const filename =
    format === 'json'
      ? `${baseFilename}${includeSrs ? '-backup-srs' : ''}.json`
      : `${baseFilename}.csv`;

  const handleDownload = () => {
    if (format === 'json') {
      const content = exportDeckToJson(deck, cards, includeSrs);
      downloadTextFile(content, filename, 'application/json;charset=utf-8');
      showToast(`Đã xuất file ${filename} (${cards.length} thẻ).`, 'success');
    } else {
      const content = exportDeckToCsv(cards);
      downloadTextFile(content, filename, 'text/csv;charset=utf-8');
      showToast(`Đã xuất file CSV ${filename} (${cards.length} thẻ).`, 'success');
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Xuất bộ từ vựng"
      description={`Bộ từ: ${deck.title}`}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownload}
            disabled={isLoading || cards.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Tải xuống {format.toUpperCase()}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3.5 py-2.5 text-sm">
          <span className="text-[var(--ink-secondary)]">
            Số lượng thẻ sẽ xuất
          </span>
          <Badge variant="primary" className="font-mono-num">
            {isLoading ? 'Đang tải...' : `${cards.length} thẻ`}
          </Badge>
        </div>

        {cards.length === 0 && !isLoading ? (
          <p className="rounded-[10px] border border-[var(--warning-border)] bg-[var(--warning-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--warning)]">
            Bộ từ này chưa có thẻ nào để xuất file.
          </p>
        ) : (
          <>
            {/* Chọn định dạng */}
            <div
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Chọn định dạng file xuất"
            >
              <button
                type="button"
                role="radio"
                aria-checked={format === 'json'}
                onClick={() => setFormat('json')}
                className={cn(
                  'kf-focus-ring flex cursor-pointer flex-col items-start gap-2.5 rounded-[14px] border p-4 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.985]',
                  format === 'json'
                    ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)]',
                )}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-tint)] text-[var(--accent)]">
                  <FileJson className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-display block text-sm font-semibold text-[var(--ink-primary)]">
                    JSON (.json)
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Chuẩn KanaFlow, giữ nguyên tên bộ & mô tả, dễ chia sẻ hoặc sao lưu.
                  </span>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={format === 'csv'}
                onClick={() => setFormat('csv')}
                className={cn(
                  'kf-focus-ring flex cursor-pointer flex-col items-start gap-2.5 rounded-[14px] border p-4 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.985]',
                  format === 'csv'
                    ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)]',
                )}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--success-tint)] text-[var(--success)]">
                  <FileSpreadsheet className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-display block text-sm font-semibold text-[var(--ink-primary)]">
                    CSV (.csv)
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Mở bằng Excel / Google Sheets không lỗi font tiếng Việt & Nhật (UTF-8 BOM).
                  </span>
                </div>
              </button>
            </div>

            {/* Tùy chọn kèm SRS cho JSON */}
            {format === 'json' && (
              <label className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5">
                <input
                  type="checkbox"
                  checked={includeSrs}
                  onChange={(event) => setIncludeSrs(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--accent)]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-[var(--ink-primary)]">
                    Kèm tiến độ học (SRS)
                  </span>
                  <span className="block text-xs text-[var(--ink-secondary)]">
                    {includeSrs
                      ? 'Xuất đầy đủ lịch ôn tập và trạng thái thuộc để sao lưu cá nhân.'
                      : 'Xuất dữ liệu từ vựng sạch (không kèm lịch sử học) để dễ gửi bạn bè nhập lại.'}
                  </span>
                </span>
              </label>
            )}

            {format === 'csv' && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--success-border)] bg-[var(--success-tint)] p-3 text-xs leading-relaxed text-[var(--success)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Tệp CSV tự động thêm ký tự đánh dấu UTF-8 BOM ở đầu tệp theo đúng 10 cột chuẩn để hiển thị trọn vẹn tiếng Việt & tiếng Nhật trên Excel.
                </span>
              </div>
            )}

            <p className="text-xs text-[var(--ink-muted)]">
              Tên file tải về:{' '}
              <code className="font-mono-num rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-primary)]">
                {filename}
              </code>
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
