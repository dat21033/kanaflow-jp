import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  FileUp,
  Sparkles,
  Upload,
} from 'lucide-react';
import { GEMINI_IMPORT_PROMPT } from '../../constants/geminiPrompt';
import { storageService } from '../../services/storage';
import type { Card, Deck } from '../../types';
import { cn } from '../../utils/cn';
import {
  buildOverwriteCardUpdate,
  detectDuplicates,
  parseImportData,
  type ImportFormat,
  type ParseImportResult,
} from '../../utils/importExport';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import {
  ImportPreviewStep,
  type DuplicateResolution,
  type ImportTargetMode,
} from './ImportPreviewStep';

export interface ImportSummary {
  deckId: string;
  deckTitle: string;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}

export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: Deck[];
  defaultDeckId?: string;
  onImported: (summary: ImportSummary) => void;
}

type InputTab = 'paste' | 'file';
type ImportStep = 'input' | 'preview';

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback sang execCommand bên dưới
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ImportModal({
  isOpen,
  onClose,
  decks,
  defaultDeckId,
  onImported,
}: ImportModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<ImportStep>('input');
  const [inputTab, setInputTab] = useState<InputTab>('paste');
  const [rawText, setRawText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [fileFormatHint, setFileFormatHint] = useState<ImportFormat | undefined>(
    undefined,
  );
  const [inputErrors, setInputErrors] = useState<string[]>([]);

  const [promptCopied, setPromptCopied] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);

  const [parsedResult, setParsedResult] = useState<ParseImportResult | null>(
    null,
  );
  const [targetMode, setTargetMode] = useState<ImportTargetMode>('new');
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [newDeckDescription, setNewDeckDescription] = useState('');
  const [selectedDeckId, setSelectedDeckId] = useState('');

  const [existingCards, setExistingCards] = useState<Card[]>([]);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [resolutions, setResolutions] = useState<
    Record<number, DuplicateResolution>
  >({});
  const [isImporting, setIsImporting] = useState(false);

  // Reset state mỗi lần mở modal
  useEffect(() => {
    if (!isOpen) return;
    setStep('input');
    setInputTab('paste');
    setRawText('');
    setUploadedFileName(null);
    setFileFormatHint(undefined);
    setInputErrors([]);
    setPromptCopied(false);
    setShowPromptPreview(false);
    setParsedResult(null);
    setResolutions({});
    setExistingCards([]);
    setIsImporting(false);

    if (defaultDeckId && decks.some((deck) => deck.id === defaultDeckId)) {
      setTargetMode('existing');
      setSelectedDeckId(defaultDeckId);
    } else {
      setTargetMode('new');
      setSelectedDeckId(decks[0]?.id ?? '');
    }
  }, [defaultDeckId, decks, isOpen]);

  // Tải danh sách thẻ của bộ đích khi ở bước preview & chế độ thêm vào bộ có sẵn
  useEffect(() => {
    if (
      !isOpen ||
      step !== 'preview' ||
      targetMode !== 'existing' ||
      !selectedDeckId
    ) {
      setExistingCards([]);
      return;
    }

    let cancelled = false;
    setIsCheckingDuplicates(true);
    void storageService
      .getCardsByDeck(selectedDeckId)
      .then((cards) => {
        if (!cancelled) {
          setExistingCards(cards);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingDuplicates(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedDeckId, step, targetMode]);

  const duplicateCheck = useMemo(() => {
    if (!parsedResult) {
      return { newCards: [], duplicates: [], skippedInternalDuplicates: 0 };
    }
    const existing = targetMode === 'existing' ? existingCards : [];
    return detectDuplicates(existing, parsedResult.cards);
  }, [existingCards, parsedResult, targetMode]);

  // Khởi tạo mặc định 'skip' cho mọi thẻ trùng mới phát hiện
  useEffect(() => {
    if (duplicateCheck.duplicates.length === 0) {
      setResolutions({});
      return;
    }
    setResolutions((prev) => {
      const next: Record<number, DuplicateResolution> = {};
      for (const match of duplicateCheck.duplicates) {
        next[match.incomingIndex] = prev[match.incomingIndex] ?? 'skip';
      }
      return next;
    });
  }, [duplicateCheck.duplicates]);

  const handleCopyPrompt = async () => {
    const ok = await copyTextToClipboard(GEMINI_IMPORT_PROMPT);
    if (ok) {
      setPromptCopied(true);
      showToast('Đã sao chép Prompt chuẩn cho Gemini!', 'success');
      window.setTimeout(() => setPromptCopied(false), 2000);
    } else {
      showToast('Không thể tự động sao chép. Hãy mở xem trước để copy thủ công.', 'warning');
      setShowPromptPreview(true);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const detectedHint: ImportFormat | undefined = lowerName.endsWith('.json')
      ? 'json'
      : lowerName.endsWith('.csv')
        ? 'csv'
        : undefined;

    if (!detectedHint) {
      setInputErrors(['Vui lòng chọn tệp có định dạng .json hoặc .csv.']);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawText(text);
      setUploadedFileName(file.name);
      setFileFormatHint(detectedHint);
      setInputErrors([]);
    };
    reader.onerror = () => {
      setInputErrors(['Không thể đọc tệp đã chọn. Vui lòng thử lại.']);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleAnalyze = () => {
    const hint = inputTab === 'file' ? fileFormatHint : undefined;
    const result = parseImportData(rawText, hint);

    if (result.cards.length === 0) {
      setInputErrors(
        result.errors.length > 0
          ? result.errors
          : ['Không tìm thấy thẻ từ vựng hợp lệ nào để nhập.'],
      );
      return;
    }

    setInputErrors([]);
    setParsedResult(result);

    const fallbackTitle = uploadedFileName
      ? uploadedFileName.replace(/\.(json|csv)$/i, '')
      : 'Bộ từ vựng mới';
    setNewDeckTitle(result.deckTitle || fallbackTitle);
    setNewDeckDescription(result.description || '');
    setStep('preview');
  };

  const handleResolveAll = (resolution: DuplicateResolution) => {
    const next: Record<number, DuplicateResolution> = {};
    for (const match of duplicateCheck.duplicates) {
      next[match.incomingIndex] = resolution;
    }
    setResolutions(next);
  };

  const overwriteMatches = useMemo(() => {
    if (targetMode !== 'existing') return [];
    return duplicateCheck.duplicates.filter(
      (match) => resolutions[match.incomingIndex] === 'overwrite',
    );
  }, [duplicateCheck.duplicates, resolutions, targetMode]);

  const skippedDuplicatesCount =
    targetMode === 'existing'
      ? duplicateCheck.duplicates.length - overwriteMatches.length
      : 0;

  const totalCardsToImport =
    duplicateCheck.newCards.length + overwriteMatches.length;

  const canConfirmImport =
    !isImporting &&
    !isCheckingDuplicates &&
    totalCardsToImport > 0 &&
    (targetMode === 'existing'
      ? Boolean(selectedDeckId)
      : newDeckTitle.trim().length > 0);

  const handleConfirmImport = async () => {
    if (!parsedResult || !canConfirmImport) return;

    setIsImporting(true);
    try {
      if (targetMode === 'new') {
        const createdDeck = await storageService.createDeck({
          title: newDeckTitle.trim(),
          description: newDeckDescription.trim(),
        });
        await storageService.createCards(
          createdDeck.id,
          duplicateCheck.newCards,
        );

        const summary: ImportSummary = {
          deckId: createdDeck.id,
          deckTitle: createdDeck.title,
          createdCount: duplicateCheck.newCards.length,
          updatedCount: 0,
          skippedCount: 0,
        };
        showToast(
          `Đã tạo bộ "${createdDeck.title}" với ${summary.createdCount} thẻ!`,
          'success',
        );
        onImported(summary);
        onClose();
        return;
      }

      const targetDeck = decks.find((deck) => deck.id === selectedDeckId);
      if (!targetDeck) {
        throw new Error('Không tìm thấy bộ từ đích.');
      }

      if (duplicateCheck.newCards.length > 0) {
        await storageService.createCards(targetDeck.id, duplicateCheck.newCards);
      }

      if (overwriteMatches.length > 0) {
        await storageService.updateCards(
          targetDeck.id,
          overwriteMatches.map((match) => ({
            cardId: match.existing.id,
            updates: buildOverwriteCardUpdate(match.incoming),
          })),
        );
      }

      const summary: ImportSummary = {
        deckId: targetDeck.id,
        deckTitle: targetDeck.title,
        createdCount: duplicateCheck.newCards.length,
        updatedCount: overwriteMatches.length,
        skippedCount: skippedDuplicatesCount,
      };

      const parts: string[] = [];
      if (summary.createdCount > 0) parts.push(`thêm ${summary.createdCount} từ mới`);
      if (summary.updatedCount > 0) parts.push(`cập nhật ${summary.updatedCount} từ`);
      if (summary.skippedCount > 0) parts.push(`bỏ qua ${summary.skippedCount} từ trùng`);

      showToast(
        `Nhập thành công vào "${targetDeck.title}": ${parts.join(', ')}.`,
        'success',
      );
      onImported(summary);
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Nhập từ vựng thất bại. Vui lòng thử lại.',
        'error',
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={step === 'input' ? 'Nhập từ vựng (Gemini / JSON / CSV)' : 'Xem trước & Xác nhận nhập'}
      description={
        step === 'input'
          ? 'Sao chép Prompt gửi kèm ảnh cho Gemini, sau đó dán kết quả JSON hoặc tải file .json/.csv.'
          : 'Kiểm tra danh sách thẻ, chọn bộ từ đích và xử lý từ trùng (nếu có).'
      }
      size="xl"
      footer={
        step === 'input' ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleAnalyze}
              disabled={!rawText.trim()}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Phân tích dữ liệu</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStep('input')}
              disabled={isImporting}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại chỉnh sửa</span>
            </Button>

            <Button
              variant="success"
              size="sm"
              onClick={handleConfirmImport}
              disabled={!canConfirmImport}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {isImporting
                  ? 'Đang lưu...'
                  : `Xác nhận nhập (${totalCardsToImport} thẻ)`}
              </span>
            </Button>
          </div>
        )
      }
    >
      {step === 'input' ? (
        <div className="space-y-5">
          {/* Khu vực Copy Prompt chuẩn cho Gemini */}
          <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/75 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-950 dark:text-indigo-100">
                  <Sparkles className="h-4 w-4 text-[#4F46E5] dark:text-indigo-300" aria-hidden="true" />
                  Trích xuất từ ảnh giáo trình bằng Gemini
                </p>
                <p className="text-xs text-indigo-800/90 dark:text-indigo-200/80">
                  Copy prompt chuẩn bên dưới, gửi kèm ảnh bảng từ vựng cho Gemini rồi dán JSON kết quả vào đây.
                </p>
              </div>

              <Button
                variant={promptCopied ? 'success' : 'primary'}
                size="sm"
                onClick={handleCopyPrompt}
                className="shrink-0"
              >
                {promptCopied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Đã sao chép!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy Prompt chuẩn cho Gemini</span>
                  </>
                )}
              </Button>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowPromptPreview((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#4F46E5] hover:underline dark:text-indigo-300"
              >
                {showPromptPreview ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ẩn nội dung prompt</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Xem trước nội dung prompt</span>
                  </>
                )}
              </button>

              {showPromptPreview && (
                <pre className="mt-2 max-h-48 overflow-auto rounded-xl border border-indigo-200/80 bg-white p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-700 dark:border-indigo-500/25 dark:bg-slate-900 dark:text-slate-200">
                  {GEMINI_IMPORT_PROMPT}
                </pre>
              )}
            </div>
          </div>

          {/* 2 Tab nhập liệu */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setInputTab('paste');
                  setInputErrors([]);
                }}
                className={cn(
                  'flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm',
                  inputTab === 'paste'
                    ? 'bg-white text-[#4F46E5] shadow-xs dark:bg-[#1E293B] dark:text-indigo-300'
                    : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white',
                )}
              >
                <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                <span>Dán trực tiếp (JSON / CSV)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInputTab('file');
                  setInputErrors([]);
                }}
                className={cn(
                  'flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-all sm:text-sm',
                  inputTab === 'file'
                    ? 'bg-white text-[#4F46E5] shadow-xs dark:bg-[#1E293B] dark:text-indigo-300'
                    : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white',
                )}
              >
                <FileUp className="h-4 w-4" aria-hidden="true" />
                <span>Tải lên file (.json / .csv)</span>
              </button>
            </div>

            {inputTab === 'paste' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="import-paste-textarea"
                  className="block text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Dán dữ liệu JSON (có thể kèm dấu ```json từ Gemini) hoặc nội dung CSV:
                </label>
                <textarea
                  id="import-paste-textarea"
                  rows={8}
                  value={rawText}
                  onChange={(event) => {
                    setRawText(event.target.value);
                    setUploadedFileName(null);
                    setFileFormatHint(undefined);
                    if (inputErrors.length > 0) setInputErrors([]);
                  }}
                  placeholder={'{\n  "deckTitle": "Minna no Nihongo — Bài 2",\n  "description": "Từ vựng đồ vật hằng ngày",\n  "cards": [\n    { "kanji": "本", "kana": "ほん", "furigana": "本[ほん]", "meaning": "Sách", ... }\n  ]\n}'}
                  className="w-full rounded-2xl border border-[#E2E8F0] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-[#4F46E5] hover:bg-indigo-50/40 dark:border-slate-600 dark:bg-slate-800/40 dark:hover:border-indigo-400 dark:hover:bg-indigo-500/10"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300">
                    <FileUp className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {uploadedFileName
                      ? `Đã chọn: ${uploadedFileName}`
                      : 'Bấm để chọn tệp .json hoặc .csv'}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {uploadedFileName
                      ? 'Bấm lại để đổi tệp khác, hoặc bấm "Phân tích dữ liệu" bên dưới.'
                      : 'Hỗ trợ file JSON xuất từ KanaFlow/Gemini hoặc CSV đủ 10 cột chuẩn.'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {inputErrors.length > 0 && (
            <div
              role="alert"
              className="space-y-1 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-[#EF4444] dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
            >
              {inputErrors.map((err, index) => (
                <p key={`input-err-${index}`}>{err}</p>
              ))}
            </div>
          )}
        </div>
      ) : (
        parsedResult && (
          <ImportPreviewStep
            parsed={parsedResult}
            decks={decks}
            targetMode={targetMode}
            onChangeTargetMode={setTargetMode}
            newDeckTitle={newDeckTitle}
            onChangeNewDeckTitle={setNewDeckTitle}
            newDeckDescription={newDeckDescription}
            onChangeNewDeckDescription={setNewDeckDescription}
            selectedDeckId={selectedDeckId}
            onChangeSelectedDeckId={setSelectedDeckId}
            duplicateCheck={duplicateCheck}
            isCheckingDuplicates={isCheckingDuplicates}
            resolutions={resolutions}
            onChangeResolution={(incomingIndex, resolution) =>
              setResolutions((prev) => ({ ...prev, [incomingIndex]: resolution }))
            }
            onResolveAll={handleResolveAll}
          />
        )
      )}
    </Modal>
  );
}
