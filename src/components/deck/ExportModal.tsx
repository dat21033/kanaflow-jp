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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/70">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            Số lượng thẻ sẽ xuất
          </span>
          <Badge variant="primary">
            {isLoading ? 'Đang tải...' : `${cards.length} thẻ`}
          </Badge>
        </div>

        {cards.length === 0 && !isLoading ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            Bộ từ này chưa có thẻ nào để xuất file.
          </p>
        ) : (
          <>
            {/* Chọn định dạng */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Chọn định dạng file xuất">
              <button
                type="button"
                role="radio"
                aria-checked={format === 'json'}
                onClick={() => setFormat('json')}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-all',
                  format === 'json'
                    ? 'border-[#4F46E5] bg-indigo-50/80 dark:border-indigo-400 dark:bg-indigo-500/15'
                    : 'border-[#E2E8F0] bg-white hover:border-slate-300 dark:border-[#334155] dark:bg-slate-800/60 dark:hover:border-slate-600',
                )}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300">
                  <FileJson className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    JSON (.json)
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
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
                  'flex cursor-pointer flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-all',
                  format === 'csv'
                    ? 'border-[#4F46E5] bg-indigo-50/80 dark:border-indigo-400 dark:bg-indigo-500/15'
                    : 'border-[#E2E8F0] bg-white hover:border-slate-300 dark:border-[#334155] dark:bg-slate-800/60 dark:hover:border-slate-600',
                )}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-100 text-[#22C55E] dark:bg-green-500/20 dark:text-green-300">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    CSV (.csv)
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Mở bằng Excel / Google Sheets không lỗi font tiếng Việt & Nhật (UTF-8 BOM).
                  </span>
                </div>
              </button>
            </div>

            {/* Tùy chọn kèm SRS cho JSON */}
            {format === 'json' && (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-3.5 dark:border-[#334155] dark:bg-slate-800/50">
                <input
                  type="checkbox"
                  checked={includeSrs}
                  onChange={(event) => setIncludeSrs(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#4F46E5]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Kèm tiến độ học (SRS)
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {includeSrs
                      ? 'Xuất đầy đủ lịch ôn tập và trạng thái thuộc để sao lưu cá nhân.'
                      : 'Xuất dữ liệu từ vựng sạch (không kèm lịch sử học) để dễ gửi bạn bè nhập lại.'}
                  </span>
                </span>
              </label>
            )}

            {format === 'csv' && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50/70 p-3 text-xs text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Tệp CSV tự động thêm ký tự đánh dấu UTF-8 BOM ở đầu tệp theo đúng 10 cột chuẩn để hiển thị trọn vẹn tiếng Việt & tiếng Nhật trên Excel.
                </span>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tên file tải về:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {filename}
              </code>
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
