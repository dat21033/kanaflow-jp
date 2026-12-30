import { Info } from 'lucide-react';
import type { StudyMode } from '../../types';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';

export interface ShortcutHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeMode: StudyMode;
}

interface ShortcutItem {
  keys: string[];
  description: string;
}

interface ShortcutSection {
  id: 'global' | 'srs' | 'flashcard' | 'quiz' | 'typing';
  title: string;
  items: ShortcutItem[];
}

const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    id: 'global',
    title: 'Phím tắt chung (khi không nhập liệu)',
    items: [
      { keys: ['R'], description: 'Đọc phát âm từ hiện tại (1.0x)' },
      { keys: ['S'], description: 'Đọc chậm từ hiện tại (0.75x)' },
      { keys: ['F'], description: 'Bật / tắt phiên âm Furigana' },
      { keys: ['O'], description: 'Bật / tắt phiên âm Romaji' },
      { keys: ['E'], description: 'Mở Sửa nhanh thẻ hiện tại' },
      { keys: ['?'], description: 'Mở / đóng bảng tra cứu phím tắt' },
      { keys: ['Esc'], description: 'Đóng hộp thoại đang mở' },
    ],
  },
  {
    id: 'srs',
    title: 'Chế độ Ôn tập SRS',
    items: [
      { keys: ['Space'], description: 'Lật thẻ / Hiện đáp án' },
      { keys: ['1'], description: 'Đánh giá Quên (ôn lại trong phiên)' },
      { keys: ['2'], description: 'Đánh giá Khó' },
      { keys: ['3'], description: 'Đánh giá Tốt' },
      { keys: ['4'], description: 'Đánh giá Dễ' },
    ],
  },
  {
    id: 'flashcard',
    title: 'Chế độ Flashcard',
    items: [
      { keys: ['Space'], description: 'Lật mặt trước / mặt sau thẻ' },
      { keys: ['←'], description: 'Quay lại thẻ trước' },
      { keys: ['→'], description: 'Chuyển sang thẻ tiếp theo' },
    ],
  },
  {
    id: 'quiz',
    title: 'Chế độ Trắc nghiệm',
    items: [
      { keys: ['1', '2', '3', '4'], description: 'Chọn nhanh phương án 1–4' },
      {
        keys: ['Enter', 'Space'],
        description: 'Sang câu tiếp theo sau khi đã chọn',
      },
    ],
  },
  {
    id: 'typing',
    title: 'Chế độ Gõ từ (WanaKana)',
    items: [
      {
        keys: ['Enter'],
        description: 'Kiểm tra đáp án / nhấn lần nữa để sang câu tiếp theo',
      },
      {
        keys: ['Alt', 'H'],
        description: 'Mở gợi ý (Hint) theo từng bước',
      },
    ],
  },
];

export function ShortcutHelpModal({
  isOpen,
  onClose,
  activeMode,
}: ShortcutHelpModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Phím tắt bàn phím"
      description="Thao tác học nhanh trên máy tính mà không cần rời bàn phím."
      size="md"
    >
      <div className="space-y-5">
        {SHORTCUT_SECTIONS.map((section) => {
          const isActiveSection = section.id === activeMode;

          return (
            <section key={section.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                  {section.title}
                </h3>
                {isActiveSection && <Badge variant="primary">Đang dùng</Badge>}
              </div>

              <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55">
                {section.items.map((item) => (
                  <div
                    key={item.description}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <span className="text-[var(--ink-secondary)]">
                      {item.description}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((keyLabel) => (
                        <kbd key={keyLabel} className="kf-kbd">
                          {keyLabel}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--accent)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Khi con trỏ đang nằm trong ô nhập liệu, mọi phím tắt chữ cái đơn
            (R, S, F, O, E, 1–4, Space) tự động tắt để không xung đột với việc
            gõ tiếng Nhật.
          </span>
        </div>
      </div>
    </Modal>
  );
}
