import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import type { Card, ImportCardInput } from '../../types';
import { FuriganaText } from '../study/FuriganaText';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';

export interface CardEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCard?: Card | null;
  onSave: (input: ImportCardInput) => Promise<void> | void;
  onDelete?: (card: Card) => Promise<void> | void;
}

const EMPTY_FORM: ImportCardInput = {
  kanji: '',
  kana: '',
  furigana: '',
  romaji: '',
  hanViet: '',
  meaning: '',
  partOfSpeech: '',
  exampleJp: '',
  exampleVi: '',
  note: '',
};

const PART_OF_SPEECH_SUGGESTIONS = [
  'Danh từ',
  'Động từ nhóm I',
  'Động từ nhóm II',
  'Động từ nhóm III',
  'Tính từ đuôi -i',
  'Tính từ đuôi -na',
  'Phó từ',
  'Trợ từ',
  'Thán từ',
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-slate-800 dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-indigo-400';

export function CardEditorModal({
  isOpen,
  onClose,
  initialCard = null,
  onSave,
  onDelete,
}: CardEditorModalProps) {
  const [form, setForm] = useState<ImportCardInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isEditing = Boolean(initialCard);

  useEffect(() => {
    if (!isOpen) return;
    if (initialCard) {
      setForm({
        kanji: initialCard.kanji,
        kana: initialCard.kana,
        furigana: initialCard.furigana,
        romaji: initialCard.romaji,
        hanViet: initialCard.hanViet,
        meaning: initialCard.meaning,
        partOfSpeech: initialCard.partOfSpeech,
        exampleJp: initialCard.exampleJp,
        exampleVi: initialCard.exampleVi,
        note: initialCard.note,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError(null);
    setIsSaving(false);
    setConfirmDeleteOpen(false);
    setIsDeleting(false);
  }, [initialCard, isOpen]);

  const updateField = <K extends keyof ImportCardInput>(
    field: K,
    value: ImportCardInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const kana = form.kana.trim();
    const meaning = form.meaning.trim();

    if (!kana) {
      setError('Vui lòng nhập cách đọc Kana (trường bắt buộc).');
      return;
    }
    if (!meaning) {
      setError('Vui lòng nhập nghĩa tiếng Việt (trường bắt buộc).');
      return;
    }

    const kanji = form.kanji.trim();
    const payload: ImportCardInput = {
      kanji,
      kana,
      furigana: form.furigana.trim() || kanji || kana,
      romaji: form.romaji.trim(),
      hanViet: form.hanViet.trim().toUpperCase(),
      meaning,
      partOfSpeech: form.partOfSpeech.trim(),
      exampleJp: form.exampleJp.trim(),
      exampleVi: form.exampleVi.trim(),
      note: form.note.trim(),
    };

    setIsSaving(true);
    setError(null);
    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu thẻ. Vui lòng thử lại.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!initialCard || !onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(initialCard);
      setConfirmDeleteOpen(false);
      onClose();
    } catch (err) {
      setConfirmDeleteOpen(false);
      setError(
        err instanceof Error ? err.message : 'Không thể xóa thẻ. Vui lòng thử lại.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const wordPreviewText =
    form.furigana.trim() || form.kanji.trim() || form.kana.trim();

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isEditing ? 'Chỉnh sửa thẻ từ vựng' : 'Thêm từ vựng mới'}
        description="Hỗ trợ cú pháp Furigana dạng Chữ[đọc], ví dụ 食[た]べる."
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {isEditing && initialCard && onDelete && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={isSaving || isDeleting}
                  className="w-full sm:w-auto"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Xóa thẻ này</span>
                </Button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={isSaving || isDeleting}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                form="card-editor-form"
                variant="primary"
                size="sm"
                disabled={isSaving || isDeleting}
              >
                {isSaving
                  ? 'Đang lưu...'
                  : isEditing
                    ? 'Lưu thay đổi'
                    : 'Thêm thẻ'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="card-editor-form" noValidate onSubmit={handleSubmit} className="space-y-4">
          {/* Hàng 1: Kanji & Kana */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="card-kanji"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Kanji <span className="text-xs font-normal text-slate-400">(để trống nếu thuần Kana)</span>
              </label>
              <input
                id="card-kanji"
                type="text"
                value={form.kanji}
                onChange={(event) => updateField('kanji', event.target.value)}
                placeholder="Ví dụ: 食べる"
                className={`${INPUT_CLASS} font-jp`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="card-kana"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Kana <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="card-kana"
                type="text"
                value={form.kana}
                onChange={(event) => updateField('kana', event.target.value)}
                placeholder="Ví dụ: たべる"
                required
                className={`${INPUT_CLASS} font-jp`}
              />
            </div>
          </div>

          {/* Hàng 2: Furigana + Xem trước trực tiếp */}
          <div className="space-y-2">
            <label
              htmlFor="card-furigana"
              className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Furigana <span className="text-xs font-normal text-slate-400">(tự dùng Kanji/Kana nếu bỏ trống)</span>
            </label>
            <input
              id="card-furigana"
              type="text"
              value={form.furigana}
              onChange={(event) => updateField('furigana', event.target.value)}
              placeholder="Ví dụ: 食[た]べる hoặc 学[がく]生[せい]"
              className={`${INPUT_CLASS} font-jp`}
            />

            {wordPreviewText && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2 dark:border-indigo-500/20 dark:bg-indigo-500/10">
                <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  Xem trước Furigana:
                </span>
                <FuriganaText
                  text={wordPreviewText}
                  showFurigana
                  className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                  rtClassName="text-[0.52em] font-medium text-indigo-600 dark:text-indigo-300"
                />
              </div>
            )}
          </div>

          {/* Hàng 3: Nghĩa tiếng Việt (bắt buộc) */}
          <div className="space-y-1.5">
            <label
              htmlFor="card-meaning"
              className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Nghĩa tiếng Việt <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="card-meaning"
              type="text"
              value={form.meaning}
              onChange={(event) => updateField('meaning', event.target.value)}
              placeholder="Ví dụ: Ăn"
              required
              className={INPUT_CLASS}
            />
          </div>

          {/* Hàng 4: Romaji, Âm Hán Việt, Loại từ */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="card-romaji"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Romaji
              </label>
              <input
                id="card-romaji"
                type="text"
                value={form.romaji}
                onChange={(event) => updateField('romaji', event.target.value)}
                placeholder="taberu"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="card-hanviet"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Âm Hán Việt
              </label>
              <input
                id="card-hanviet"
                type="text"
                value={form.hanViet}
                onChange={(event) => updateField('hanViet', event.target.value)}
                placeholder="THỰC"
                className={`${INPUT_CLASS} uppercase`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="card-pos"
                className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Loại từ
              </label>
              <input
                id="card-pos"
                type="text"
                list="kanaflow-pos-options"
                value={form.partOfSpeech}
                onChange={(event) =>
                  updateField('partOfSpeech', event.target.value)
                }
                placeholder="Động từ nhóm II"
                className={INPUT_CLASS}
              />
              <datalist id="kanaflow-pos-options">
                {PART_OF_SPEECH_SUGGESTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Hàng 5: Câu ví dụ tiếng Nhật + Xem trước Furigana */}
          <div className="space-y-2">
            <label
              htmlFor="card-example-jp"
              className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Câu ví dụ tiếng Nhật
            </label>
            <input
              id="card-example-jp"
              type="text"
              value={form.exampleJp}
              onChange={(event) => updateField('exampleJp', event.target.value)}
              placeholder="Ví dụ: 朝[あさ]ごはんを食[た]べます。"
              className={`${INPUT_CLASS} font-jp`}
            />

            {form.exampleJp.trim() && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-800/70">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Xem trước câu ví dụ:
                </span>
                <FuriganaText
                  text={form.exampleJp.trim()}
                  showFurigana
                  as="p"
                  className="mt-0.5 text-sm font-medium text-[#0F172A] dark:text-slate-100"
                  rtClassName="text-[0.6em] font-normal text-slate-500 dark:text-slate-400"
                />
              </div>
            )}
          </div>

          {/* Hàng 6: Dịch câu ví dụ */}
          <div className="space-y-1.5">
            <label
              htmlFor="card-example-vi"
              className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Dịch nghĩa câu ví dụ
            </label>
            <input
              id="card-example-vi"
              type="text"
              value={form.exampleVi}
              onChange={(event) => updateField('exampleVi', event.target.value)}
              placeholder="Ví dụ: Tôi ăn bữa sáng."
              className={INPUT_CLASS}
            />
          </div>

          {/* Hàng 7: Ghi chú */}
          <div className="space-y-1.5">
            <label
              htmlFor="card-note"
              className="block text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Ghi chú / Mẹo nhớ
            </label>
            <textarea
              id="card-note"
              rows={2}
              value={form.note}
              onChange={(event) => updateField('note', event.target.value)}
              placeholder="Cách chia thể, lưu ý ngữ pháp hoặc phân biệt từ gần nghĩa..."
              className={`${INPUT_CLASS} resize-none`}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#EF4444] dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Xóa thẻ từ vựng này?"
        description={`Thẻ "${initialCard?.kanji || initialCard?.kana || ''}" (${initialCard?.meaning || ''}) sẽ bị xóa vĩnh viễn khỏi bộ từ.`}
        confirmLabel="Xóa thẻ"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
