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

const INPUT_CLASS =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-slate-800 dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-indigo-400';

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
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
        <Badge variant="primary">
          Định dạng {parsed.detectedFormat.toUpperCase()}
        </Badge>
        <Badge variant="success">{parsed.cards.length} thẻ hợp lệ</Badge>
        {duplicateCheck.duplicates.length > 0 && targetMode === 'existing' && (
          <Badge variant="warning">
            {duplicateCheck.duplicates.length} thẻ trùng
          </Badge>
        )}
        {parsed.errors.length > 0 && (
          <Badge variant="danger">{parsed.errors.length} dòng bị bỏ qua</Badge>
        )}
      </div>

      {/* Cảnh báo các dòng lỗi đã bỏ qua */}
      {(parsed.errors.length > 0 ||
        parsed.warnings.length > 0 ||
        duplicateCheck.skippedInternalDuplicates > 0) && (
        <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-bold">Lưu ý khi phân tích dữ liệu:</p>
          <ul className="list-disc space-y-0.5 pl-4">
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
        <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          Chọn nơi lưu từ vựng
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeTargetMode('new')}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all',
              targetMode === 'new'
                ? 'border-[#4F46E5] bg-indigo-50/80 text-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-slate-300 dark:border-[#334155] dark:bg-slate-800/60 dark:text-slate-300',
            )}
          >
            <FolderPlus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-sm font-bold">Tạo bộ từ mới</span>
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
              'flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50',
              targetMode === 'existing'
                ? 'border-[#4F46E5] bg-indigo-50/80 text-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-slate-300 dark:border-[#334155] dark:bg-slate-800/60 dark:text-slate-300',
            )}
          >
            <Layers className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <span className="block text-sm font-bold">Thêm vào bộ có sẵn</span>
              <span className="block text-xs opacity-80">
                {decks.length > 0
                  ? 'Tự động phát hiện từ trùng'
                  : 'Chưa có bộ từ nào'}
              </span>
            </div>
          </button>
        </div>

        {targetMode === 'new' ? (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-4 dark:border-[#334155] dark:bg-slate-800/50">
            <div className="space-y-1">
              <label
                htmlFor="import-new-deck-title"
                className="block text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Tên bộ từ mới <span className="text-[#EF4444]">*</span>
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
                className="block text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]"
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
          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50/70 p-4 dark:border-[#334155] dark:bg-slate-800/50">
            <label
              htmlFor="import-existing-deck-select"
              className="mb-1.5 block text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]"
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
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Đang kiểm tra từ trùng trong bộ từ đích...
        </p>
      )}

      {targetMode === 'existing' &&
        !isCheckingDuplicates &&
        duplicateCheck.duplicates.length > 0 && (
          <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
                    Phát hiện {duplicateCheck.duplicates.length} từ bị trùng
                  </h3>
                  <p className="text-xs text-amber-800 dark:text-amber-300/90">
                    Chọn Bỏ qua hoặc Ghi đè cập nhật nội dung (hệ thống luôn giữ nguyên tiến độ học SRS).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolveAll('skip')}
                  className="cursor-pointer rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-amber-500/40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Bỏ qua tất cả
                </button>
                <button
                  type="button"
                  onClick={() => onResolveAll('overwrite')}
                  className="cursor-pointer rounded-xl border border-amber-500 bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-600"
                >
                  Ghi đè tất cả (giữ tiến độ học)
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
                    className="flex flex-col gap-2 rounded-xl border border-amber-200/80 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/25 dark:bg-[#1E293B]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-jp text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {match.incoming.kanji || match.incoming.kana}
                        </span>
                        {match.incoming.kanji && (
                          <span className="font-jp text-xs text-slate-500 dark:text-slate-400">
                            ({match.incoming.kana})
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-slate-500 line-through dark:text-slate-400">
                          {match.existing.meaning}
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-amber-600"
                          aria-hidden="true"
                        />
                        <span className="font-bold text-[#4F46E5] dark:text-indigo-300">
                          {match.incoming.meaning}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeResolution(match.incomingIndex, 'skip')
                        }
                        className={cn(
                          'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-colors',
                          currentAction === 'skip'
                            ? 'bg-white text-[#0F172A] shadow-xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400',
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
                          'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-colors',
                          currentAction === 'overwrite'
                            ? 'bg-[#4F46E5] text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400',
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
          <h3 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Xem trước danh sách thẻ ({parsed.cards.length})
          </h3>
        </div>

        <div className="max-h-60 overflow-auto rounded-2xl border border-[#E2E8F0] dark:border-[#334155]">
          <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:bg-slate-800 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Từ vựng</th>
                <th className="px-3 py-2.5">Nghĩa</th>
                <th className="px-3 py-2.5 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white dark:divide-[#334155] dark:bg-[#1E293B]">
              {parsed.cards.map((card, index) => {
                const dupMatch =
                  targetMode === 'existing'
                    ? duplicateIndexMap.get(index)
                    : undefined;
                const action = dupMatch ? resolutions[index] ?? 'skip' : 'new';

                return (
                  <tr
                    key={`${card.kana}-${index}`}
                    className={cn(action === 'skip' && 'opacity-50')}
                  >
                    <td className="px-3 py-2 font-semibold text-slate-400 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2">
                      <FuriganaText
                        text={card.furigana || card.kanji || card.kana}
                        showFurigana
                        className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                        rtClassName="text-[0.58em] text-indigo-600 dark:text-indigo-300"
                      />
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">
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
