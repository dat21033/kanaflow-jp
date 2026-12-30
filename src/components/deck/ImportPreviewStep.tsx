import { AlertTriangle, ArrowRight, FolderPlus, Layers } from 'lucide-react';
import type { Deck } from '../../types';
import { cn } from '../../utils/cn';
import type {
  DuplicateDetectionResult,
  ParseImportResult,
} from '../../utils/importExport';
import { FuriganaText } from '../study/FuriganaText';
import { Badge } from '../ui/Badge';

export type DuplicateResolution = 'skip' | 'overwrite';
export type ImportTargetMode = 'new' | 'existing';

export interface ImportPreviewStepProps {
  parsed: ParseImportResult;
  decks: Deck[];
  targetMode: ImportTargetMode;
  onChangeTargetMode: (mode: ImportTargetMode) => void;
  newDeckTitle: string;
  onChangeNewDeckTitle: (value: string) => void;
  newDeckDescription: string;
  onChangeNewDeckDescription: (value: string) => void;
  selectedDeckId: string;
  onChangeSelectedDeckId: (deckId: string) => void;
  duplicateCheck: DuplicateDetectionResult;
  isCheckingDuplicates: boolean;
  resolutions: Record<number, DuplicateResolution>;
  onChangeResolution: (incomingIndex: number, resolution: DuplicateResolution) => void;
  onResolveAll: (resolution: DuplicateResolution) => void;
}

const INPUT_CLASS = 'kf-input px-3.5 py-2.5 text-sm';

export function ImportPreviewStep({
  parsed,
  decks,
  targetMode,
  onChangeTargetMode,
  newDeckTitle,
  onChangeNewDeckTitle,
  newDeckDescription,
  onChangeNewDeckDescription,
  selectedDeckId,
  onChangeSelectedDeckId,
  duplicateCheck,
  isCheckingDuplicates,
  resolutions,
  onChangeResolution,
  onResolveAll,
}: ImportPreviewStepProps) {
  const duplicateIndexMap = new Map(
    duplicateCheck.duplicates.map((item) => [item.incomingIndex, item]),
  );

  return (
    <div className="space-y-5">
      {/* Tổng quan phân tích */}
      <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-3">
        <Badge variant="primary" className="font-mono-num">
          {parsed.detectedFormat.toUpperCase()}
        </Badge>
        <Badge variant="success" className="font-mono-num">
          {parsed.cards.length} thẻ hợp lệ
        </Badge>
        {duplicateCheck.duplicates.length > 0 && targetMode === 'existing' && (
          <Badge variant="warning" className="font-mono-num">
            {duplicateCheck.duplicates.length} thẻ trùng
          </Badge>
        )}
        {parsed.errors.length > 0 && (
          <Badge variant="danger" className="font-mono-num">
            {parsed.errors.length} dòng bị bỏ qua
          </Badge>
        )}
      </div>

      {/* Cảnh báo các dòng lỗi đã bỏ qua */}
      {(parsed.errors.length > 0 ||
        parsed.warnings.length > 0 ||
        duplicateCheck.skippedInternalDuplicates > 0) && (
        <div className="space-y-1.5 rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-tint)] p-3.5 text-xs text-[var(--ink-primary)]">
          <p className="font-semibold text-[var(--warning)]">
            Lưu ý khi phân tích dữ liệu:
          </p>
          <ul className="list-disc space-y-0.5 pl-4 text-[var(--ink-secondary)]">
            {duplicateCheck.skippedInternalDuplicates > 0 && (
              <li>
                Đã tự động gộp bỏ {duplicateCheck.skippedInternalDuplicates} từ bị lặp ngay trong danh sách vừa nhập.
              </li>
            )}
            {parsed.errors.slice(0, 5).map((err, idx) => (
              <li key={`err-${idx}`}>{err}</li>
            ))}
            {parsed.errors.length > 5 && (
              <li>...và {parsed.errors.length - 5} dòng lỗi khác đã bị bỏ qua.</li>
            )}
            {parsed.warnings.slice(0, 3).map((warn, idx) => (
              <li key={`warn-${idx}`}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Chọn đích đến */}
      <div className="space-y-3">
        <p className="font-display text-sm font-semibold text-[var(--ink-primary)]">
          Chọn nơi lưu từ vựng
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeTargetMode('new')}
            className={cn(
              'kf-focus-ring flex cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.985]',
              targetMode === 'new'
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
            )}
          >
            <FolderPlus className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <span className="block text-sm font-semibold">Tạo bộ từ mới</span>
              <span className="block text-xs opacity-80">
                Lưu thành một bộ từ riêng biệt
              </span>
            </div>
          </button>

          <button
            type="button"
            disabled={decks.length === 0}
            onClick={() => onChangeTargetMode('existing')}
            className={cn(
              'kf-focus-ring flex cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45',
              targetMode === 'existing'
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
            )}
          >
            <Layers className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <span className="block text-sm font-semibold">Thêm vào bộ có sẵn</span>
              <span className="block text-xs opacity-80">
                {decks.length > 0
                  ? 'Tự động phát hiện từ trùng'
                  : 'Chưa có bộ từ nào'}
              </span>
            </div>
          </button>
        </div>

        {targetMode === 'new' ? (
          <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4">
            <div className="space-y-1">
              <label
                htmlFor="import-new-deck-title"
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Tên bộ từ mới <span className="text-[var(--danger)]">*</span>
              </label>
              <input
                id="import-new-deck-title"
                type="text"
                value={newDeckTitle}
                onChange={(event) => onChangeNewDeckTitle(event.target.value)}
                placeholder="Ví dụ: Minna no Nihongo — Bài 3"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="import-new-deck-desc"
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Mô tả ngắn
              </label>
              <input
                id="import-new-deck-desc"
                type="text"
                value={newDeckDescription}
                onChange={(event) =>
                  onChangeNewDeckDescription(event.target.value)
                }
                placeholder="Mô tả ngắn gọn về bộ từ..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4">
            <label
              htmlFor="import-existing-deck-select"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]"
            >
              Chọn bộ từ đích
            </label>
            <select
              id="import-existing-deck-select"
              value={selectedDeckId}
              onChange={(event) => onChangeSelectedDeckId(event.target.value)}
              className={INPUT_CLASS}
            >
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.title} ({deck.cardCount} từ)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Khung giải quyết xung đột trùng lặp */}
      {targetMode === 'existing' && isCheckingDuplicates && (
        <p className="text-xs text-[var(--ink-muted)]">
          Đang kiểm tra từ trùng trong bộ từ đích...
        </p>
      )}

      {targetMode === 'existing' &&
        !isCheckingDuplicates &&
        duplicateCheck.duplicates.length > 0 && (
          <div className="space-y-3 rounded-[14px] border border-[var(--warning-border)] bg-[var(--warning-tint)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--warning)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--warning)]">
                    Phát hiện {duplicateCheck.duplicates.length} từ bị trùng
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Chọn Bỏ qua hoặc Ghi đè cập nhật nội dung (hệ thống luôn giữ nguyên tiến độ học SRS).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolveAll('skip')}
                  className="kf-focus-ring cursor-pointer rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  Bỏ qua tất cả
                </button>
                <button
                  type="button"
                  onClick={() => onResolveAll('overwrite')}
                  className="kf-focus-ring cursor-pointer rounded-[8px] bg-[var(--warning)] px-3 py-1.5 text-xs font-medium text-[#FBFBF8] transition-colors hover:bg-[var(--warning-hover)] dark:text-[#141413]"
                >
                  Ghi đè tất cả (giữ tiến độ)
                </button>
              </div>
            </div>

            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {duplicateCheck.duplicates.map((match) => {
                const currentAction =
                  resolutions[match.incomingIndex] ?? 'skip';

                return (
                  <div
                    key={`${match.existing.id}-${match.incomingIndex}`}
                    className="flex flex-col gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-jp text-sm font-medium text-[var(--ink-primary)]">
                          {match.incoming.kanji || match.incoming.kana}
                        </span>
                        {match.incoming.kanji && (
                          <span className="font-jp text-xs text-[var(--ink-muted)]">
                            ({match.incoming.kana})
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-[var(--ink-muted)] line-through">
                          {match.existing.meaning}
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[var(--accent)]">
                          {match.incoming.meaning}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 rounded-[9px] bg-[var(--bg-subtle)] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeResolution(match.incomingIndex, 'skip')
                        }
                        className={cn(
                          'cursor-pointer rounded-[7px] px-2.5 py-1 text-xs font-medium transition-colors',
                          currentAction === 'skip'
                            ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
                        )}
                      >
                        Bỏ qua
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeResolution(match.incomingIndex, 'overwrite')
                        }
                        className={cn(
                          'cursor-pointer rounded-[7px] px-2.5 py-1 text-xs font-medium transition-colors',
                          currentAction === 'overwrite'
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
                        )}
                      >
                        Ghi đè
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Bảng xem trước danh sách thẻ */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
            Xem trước danh sách thẻ{' '}
            <span className="font-mono-num font-normal text-[var(--ink-muted)]">
              ({parsed.cards.length})
            </span>
          </h3>
        </div>

        <div className="max-h-60 overflow-auto rounded-[12px] border border-[var(--border-hairline)]">
          <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[11px] font-medium tracking-wider text-[var(--ink-muted)] uppercase">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Từ vựng</th>
                <th className="px-3 py-2.5">Nghĩa</th>
                <th className="px-3 py-2.5 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {parsed.cards.map((card, index) => {
                const dupMatch =
                  targetMode === 'existing'
                    ? duplicateIndexMap.get(index)
                    : undefined;
                const action = dupMatch ? resolutions[index] ?? 'skip' : 'new';

                return (
                  <tr
                    key={`${card.kana}-${index}`}
                    className={cn(action === 'skip' && 'opacity-45')}
                  >
                    <td className="font-mono-num px-3 py-2 text-[var(--ink-muted)]">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2">
                      <FuriganaText
                        text={card.furigana || card.kanji || card.kana}
                        showFurigana
                        className="text-sm font-medium text-[var(--ink-primary)]"
                        rtClassName="text-[0.56em] text-[var(--accent)]"
                      />
                    </td>
                    <td className="px-3 py-2 text-[var(--ink-secondary)]">
                      {card.meaning}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {action === 'new' && <Badge variant="success">Mới</Badge>}
                      {action === 'overwrite' && (
                        <Badge variant="warning">Ghi đè</Badge>
                      )}
                      {action === 'skip' && (
                        <Badge variant="neutral">Bỏ qua</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
