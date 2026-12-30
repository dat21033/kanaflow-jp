import { useEffect, useState, type FormEvent } from 'react';
import type { Deck } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DeckFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDeck?: Deck | null;
  onSubmit: (data: { title: string; description: string }) => Promise<void> | void;
}

export function DeckFormModal({
  isOpen,
  onClose,
  initialDeck = null,
  onSubmit,
}: DeckFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isEditing = Boolean(initialDeck);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialDeck?.title ?? '');
    setDescription(initialDeck?.description ?? '');
    setError(null);
    setIsSaving(false);
  }, [initialDeck, isOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Vui lòng nhập tên bộ từ vựng.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: trimmedTitle,
        description: description.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu bộ từ. Vui lòng thử lại.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Chỉnh sửa bộ từ' : 'Tạo bộ từ mới'}
      description={
        isEditing
          ? 'Cập nhật tên gọi hoặc mô tả ngắn cho bộ từ vựng này.'
          : 'Tạo một bộ từ trống để tự thêm từng thẻ hoặc nhập từ vựng sau.'
      }
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSaving}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            form="deck-form"
            variant="primary"
            size="sm"
            disabled={isSaving}
          >
            {isSaving
              ? 'Đang lưu...'
              : isEditing
                ? 'Lưu thay đổi'
                : 'Tạo bộ từ'}
          </Button>
        </div>
      }
    >
      <form id="deck-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="deck-title-input"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Tên bộ từ <span className="text-[var(--danger)]">*</span>
          </label>
          <input
            id="deck-title-input"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Ví dụ: Minna no Nihongo — Bài 2"
            autoFocus
            className="kf-input px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="deck-description-input"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Mô tả ngắn
          </label>
          <textarea
            id="deck-description-input"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Chủ đề, cấp độ JLPT hoặc ghi chú chung cho bộ từ..."
            className="kf-input resize-none px-3.5 py-2.5 text-sm"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-3.5 py-2 text-xs font-medium text-[var(--danger)]"
          >
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
